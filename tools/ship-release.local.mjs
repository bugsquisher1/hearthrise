#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/ship-release.local.mjs — SERVER AND CLIENT GO LIVE TOGETHER: THE RELEASE, AFTER ITS RUN IS GREEN, IN ONE COMMAND.
//
//   node tools/ship-release.local.mjs X.Y.Z                    dry run (the default): every precondition read, the plan printed, nothing changed
//   node tools/ship-release.local.mjs X.Y.Z --go               the plan, in order, stopping at the first failure
//   node tools/ship-release.local.mjs X.Y.Z --go --from <file> resume after a stop: the release's migrations before <file> are applied
//   node tools/ship-release.local.mjs --selftest               the plan, the stop and the state words on a planted release
//
// ci-step: client-guards | Ship and rollback - the release stops at its first failure and says what production holds
// ci-run: node tools/mutant-gate.mjs node tools/ship-release.local.mjs --selftest
// ci-run: node tools/mutant-gate.mjs node tools/rollback.local.mjs --selftest
// mutant-anchors: none — the selftest takes plan rules out through SHIP_RULES and runs on planted facts and a stubbed world
//
// WHY (lane/release-safety, 2026-12-17, audit finding 4). A release moved production by hand, one tool at a time, in an order
// held in a head: applies, the edge, a push, a wait. A green release run needed production to move first (fixed in
// tests/edge-payload-scope.mjs: release/** reports an undeployed engine), and the gap between the server going new and the site
// following was never measured. Run from the Coordinator's checkout of release/vX.Y.Z after that run is green, it does:
//   1. PRECONDITIONS, all read-only: the version, the branch and a clean tree; origin holds this commit as release/vX.Y.Z and
//      main under it; pages.yml would deploy it (tools/lib/release-proof.mjs deployVerdict, the rule the site's deploy uses);
//      the migrations this release ADDS, in the generated apply order, each STAGED by its note; the token file; the live
//      engine and the live site.
//   2. THE PLAN, in order, each step through the tool that owns it:
//        keep      node tools/deploy-edge.local.mjs --keep-live     the live engine's pack kept for a rollback (local)
//        apply     node tools/apply-migration.mjs <file>            one per file, in order; each saves what it replaces first
//        edge      node tools/deploy-edge.local.mjs --deploy        when the engine moved; it verifies the live hash itself
//        hash      the live payload_sha256 read again               = node tools/pack-edge.mjs hr-accrue --hash
//        back      node tools/step-back.local.mjs back --try      with --try-back only: the way back proven on live, or it stops before the site;
//                                                                  the copy it needs must be kept before anything is applied
//        push      git push origin HEAD:main                        only if main is still where the run saw it
//        site      https://hearthrise.net/src/build-info.js          until it serves X.Y.Z, or pages.yml refuses
//   3. THE GAP: seconds from the first change to production (an apply, else the edge) to the site serving the version.
// It stops at the first failure and prints what production holds: each migration applied or not, the engine live, main and the
// site, with the rollback and resume commands. Every step is recorded in ~/.hearthrise/rollback/ships/vX.Y.Z.json, which
// tools/rollback.local.mjs reads (docs/design/restore-runbook.md, R). --go is refused inside .claude/worktrees: the Coordinator
// ships (CLAUDE.md §3.1), and tools/hooks/bash-guard.mjs denies it to a lane as well.
// After it: the note commit (node tools/migration-note.mjs applied <file> "<evidence>" per file, live-hash-drift --live --write)
// goes through release/vX.Y.Z and main as every note commit does, and the release's Discord note.
// ════════════════════════════════════════════════════════════════════════
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../tests/_is-main.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const REF = 'nezapsylztqbbwuwembx';
const EDGE = `https://${REF}.supabase.co/functions/v1/hr-accrue`;
const SITE = 'https://hearthrise.net/src/build-info.js';
export const SITE_WAIT_MS = 20 * 60000;
export const SITE_POLL_MS = 15000;
export const rollbackDir = (env = process.env) => env.HR_ROLLBACK_DIR || join(homedir(), '.hearthrise', 'rollback');
export const inWorktree = (cwd) => /[\\/]\.claude[\\/]worktrees[\\/]/.test(`${cwd}/`);

/* ── PURE: WHAT MUST HOLD, AND THE PLAN ─────────────────────────────────── */
/* Every rule of the checks and the plan, by name, so --selftest can take each out in turn. */
export const SHIP_RULES = Object.freeze({
  worktreeRefusesGo: true, version: true, branch: true, clean: true, onOrigin: true, mainUnder: true, proof: true,
  stagedOnly: true, unknownRefuses: true, token: true, keepFirst: true, edgeBeforePush: true, mainStill: true, stopAtFirst: true,
  edgeOrder: true, edgePlanRefuses: true, retryLocks: true, backBeforePush: true, keptFirst: true,
});

/* A file that lost a lock race with the running world (deadlock 40P01, lock timeout 55P03) rolled back whole, as every apply is one
   transaction, so it is tried again, at most LOCK_TRIES in all, a little later each time. Any other failure still stops at once. */
export const LOCK_TRIES = 3;
export const LOCK_WAIT_MS = [5000, 15000];
export const lockLost = (out) => /\b40P01\b|\b55P03\b|deadlock detected|lock timeout/i.test(out || '');


/**
 * Which side of the hr-accrue deploy each file applies on, from tools/release-plan.mjs planOf (its one source of truth, never its
 * printed text): Map file -> 'before' | 'after'. edgePlan: { edgeAfter, plan: [{ file, edge }], files: [{ file, edge }] }.
 * A planned file at or above edgeAfter goes before, the rest after (an 'either' file sits where release-plan puts it). With no
 * edgeAfter (release-plan: "the edge deploys first"), the files ahead of the first non-either file go before. A file release-plan
 * does not plan goes by its class: 'after' after, anything else before. No edgePlan: every file before (the edge last). Pure.
 */
export function edgeSides(files, edgePlan) {
  const side = new Map(files.map((x) => [x, 'before']));
  if (!edgePlan) return side;
  const planned = (edgePlan.plan || []).map((x) => x.file);
  const cut = edgePlan.edgeAfter ? planned.indexOf(edgePlan.edgeAfter)
    : (() => { const i = (edgePlan.plan || []).findIndex((x) => x.edge !== 'either'); return (i < 0 ? planned.length : i) - 1; })();
  const cls = new Map([...(edgePlan.files || []), ...(edgePlan.plan || [])].map((x) => [x.file, x.edge]));
  for (const x of files) {
    const i = planned.indexOf(x);
    side.set(x, i >= 0 ? (i <= cut ? 'before' : 'after') : cls.get(x) === 'after' ? 'after' : 'before');
  }
  return side;
}

/**
 * What is wrong with shipping, from facts read (readFacts): [why]. facts: { ver, go, cwd, build, branch, dirty, head, releaseHead,
 * mainSha, mainUnder, proof: { ok, why }, migrations: [{ file, state }], tokenFile, edge: { want, live } }. Pure.
 */
export function problems(f, k = {}) {
  const K = { ...SHIP_RULES, ...k };
  const out = [];
  if (K.worktreeRefusesGo && f.go && inWorktree(f.cwd)) out.push('--go runs from the Coordinator\'s checkout, never a lane worktree (CLAUDE.md §3.1)');
  if (K.version && f.build !== f.ver) out.push(`src/build-info.js says ${f.build || '?'}, not ${f.ver}`);
  if (K.branch && f.branch !== `release/v${f.ver}`) out.push(`on ${f.branch || '?'}, not release/v${f.ver}`);
  if (K.clean && f.dirty) out.push(`the tree has uncommitted changes (${f.dirty.split('\n').length} file(s)): ship a commit, not a tree`);
  if (K.onOrigin && f.releaseHead !== f.head) out.push(`origin's release/v${f.ver} is ${String(f.releaseHead || 'missing').slice(0, 9)}, this checkout is ${String(f.head).slice(0, 9)}: push the branch and let its run judge it`);
  if (K.mainUnder && !f.mainUnder) out.push(`origin's main ${String(f.mainSha || '?').slice(0, 9)} is not under this commit (git fetch origin main, then merge or rebase the release on it)`);
  if (K.proof && !f.proof?.ok) out.push(`pages.yml would not deploy it: ${f.proof?.why || 'unread'}`);
  for (const m of f.migrations || []) {
    if (K.unknownRefuses && m.state === 'unknown') out.push(`${m.file} is added by this release but is in no apply order (node tools/new-migration.mjs names its place)`);
    if (K.stagedOnly && m.state === 'other') out.push(`${m.file}'s note says neither STAGED nor APPLIED: read it before anything is applied`);
  }
  /* a way back needs its copy from before the first server file: taken later it holds the new game */
  if (K.keptFirst && f.tryBack && !(f.kept && !f.kept.back_at && f.kept.release === `v${f.ver}`)) out.push(`--try-back: ${f.kept ? `the kept copy is for ${f.kept.release}${f.kept.back_at ? ', already stepped back' : ''}, not v${f.ver}` : `no copy is kept (${f.keptWhy || 'none on the database'})`}: node tools/step-back.local.mjs keep --release v${f.ver} --from ${String(f.mainSha).slice(0, 12)} --to ${String(f.head).slice(0, 12)} --go`);
  const db = (f.migrations || []).some((m) => m.state === 'STAGED');
  const edge = f.edge?.want && f.edge.want !== f.edge.live;
  if (K.token && (db || edge) && !f.tokenFile) out.push('~/.supabase-token is missing');
  if (edge && !f.edge.live) out.push('the live engine did not answer its hash: it cannot be kept for a rollback');
  /* the edge's place among the applies is release-plan's: a plan it refuses, or a file it cannot class, has no safe edge point */
  if (K.edgePlanRefuses && edge && db) {
    if (!f.edgePlan) out.push('tools/release-plan.mjs gave no plan: the edge has no known place among the applies');
    else {
      for (const r of f.edgePlan.refusals || []) out.push(`release-plan refuses: ${r}`);
      const cls = new Map([...(f.edgePlan.files || []), ...(f.edgePlan.plan || [])].map((x) => [x.file, x.edge]));
      for (const m of (f.migrations || []).filter((x) => x.state === 'STAGED' && !cls.get(x.file))) out.push(`${m.file} has no edge class in release-plan (EDGE-ORDER: before|after|either in its note)`);
    }
  }
  return out;
}

/**
 * The steps, in order: [{ id, kind, label, file? }]. kind is where it acts: local, db, edge, main, site. `from` skips the
 * release's migrations before it (applied by a stopped run). Pure.
 */
export function plan(f, k = {}) {
  const K = { ...SHIP_RULES, ...k };
  const steps = [];
  const edge = f.edge?.want && f.edge.want !== f.edge.live;
  const keep = { id: 'keep', kind: 'local', label: `keep the live engine ${String(f.edge?.live).slice(0, 12)} for a rollback` };
  if (edge && K.keepFirst) steps.push(keep);
  let skipping = !!f.from;
  const applies = [];
  for (const m of f.migrations || []) {
    if (skipping && m.file === f.from) skipping = false;
    if (m.state !== 'STAGED' || skipping) continue;
    applies.push({ id: `apply:${m.file}`, kind: 'db', label: `apply ${m.file}`, file: m.file });
  }
  /* the engine deploys where release-plan puts it: its 'before' files, the edge and its hash, then its 'after' files */
  const side = edgeSides(applies.map((s) => s.file), edge && K.edgeOrder ? f.edgePlan : null);
  const tail = [];
  if (edge) tail.push({ id: 'edge', kind: 'edge', label: `deploy the engine ${f.edge.want.slice(0, 12)} (live ${String(f.edge.live).slice(0, 12)})` },
    { id: 'hash', kind: 'edge', label: 'read the live engine hash again' });
  const push = [{ id: 'push', kind: 'main', label: `push ${String(f.head).slice(0, 9)} to main (now ${String(f.mainSha).slice(0, 9)})` },
    { id: 'site', kind: 'site', label: `wait for the site to serve ${f.ver}` }];
  const server = [...applies.filter((s) => side.get(s.file) === 'before'), ...tail, ...applies.filter((s) => side.get(s.file) === 'after')];
  const back = f.tryBack ? [{ id: 'back', kind: 'edge', label: 'prove the way back on live (step-back back --try: run, checked, rolled back)' }] : [];
  steps.push(...(K.edgeBeforePush ? [...server, ...(K.backBeforePush ? [...back, ...push] : [...push, ...back])] : [...push, ...server, ...back]));
  if (edge && !K.keepFirst) steps.push(keep);
  return steps;
}
export const PLAN_ORDER = ['local', 'db', 'edge', 'main', 'site'];
/** The kinds in order, with the 'after' applies (db again) between the edge and main. */
export const planInOrder = (steps) => { let i = 0; return steps.every((s) => { const at = PLAN_ORDER.indexOf(s.kind); const ok = at >= i || (s.kind === 'db' && i === PLAN_ORDER.indexOf('edge')); if (at > i) i = at; return ok; }); };

/**
 * What production holds after `results` ([{ id, ok, attempted?, out }] of the steps run, the last one the failure if any): lines.
 * live: { edge, site } read after the stop. Pure.
 */
export function stateWords(f, steps, results, live = {}) {
  const res = new Map(results.map((r) => [r.id, r]));
  const lines = [];
  const applies = steps.filter((s) => s.kind === 'db');
  const done = applies.filter((s) => res.get(s.id)?.ok).map((s) => s.file);
  const failed = applies.find((s) => res.has(s.id) && !res.get(s.id).ok);
  const after = applies.filter((s) => !res.has(s.id)).map((s) => s.file);
  const before = f.from ? (f.migrations || []).slice(0, (f.migrations || []).findIndex((m) => m.file === f.from)).filter((m) => m.state === 'STAGED').map((m) => m.file) : [];
  if (before.length) lines.push(`database: applied before this run (--from): ${before.join(', ')}`);
  if (applies.length || before.length) {
    lines.push(`database: applied now: ${done.join(', ') || 'none'}`);
    if (failed) lines.push(res.get(failed.id).attempted
      ? `database: ${failed.file} FAILED as it applied. A file applies as one transaction, so it normally left nothing; confirm with node tools/apply-migration.mjs ${failed.file} --verify-only`
      : `database: ${failed.file} NOT applied (it stopped before the apply: ${String(res.get(failed.id).out || '').trim().split('\n').pop()})`);
    if (after.length) lines.push(`database: not applied: ${after.join(', ')}`);
  } else lines.push('database: this release adds no migration to apply');
  const edgeStep = steps.find((s) => s.id === 'edge');
  if (!edgeStep) lines.push(`engine: unchanged, ${String(live.edge || f.edge?.live || '?').slice(0, 12)} live`);
  else if (!res.has('edge')) lines.push(`engine: NOT deployed, ${String(live.edge || f.edge.live).slice(0, 12)} live (this release wants ${f.edge.want.slice(0, 12)})`);
  else lines.push(`engine: ${res.get('edge').ok ? 'deployed' : 'deploy FAILED'}; live reports ${String(live.edge || '?').slice(0, 12)} (this release ${f.edge.want.slice(0, 12)}, before ${String(f.edge.live).slice(0, 12)})`);
  if (!res.get('push')?.ok) lines.push(`main: NOT pushed (still ${String(f.mainSha).slice(0, 9)}); the site serves ${live.site || '?'}`);
  else lines.push(`main: pushed ${String(f.head).slice(0, 9)}; the site serves ${live.site || '?'}${live.site === f.ver ? '' : ` (not ${f.ver} yet)`}`);
  return lines;
}

/** Why the push must not go: main moved since the checks read it (the run judged a release over another main). null = push. Pure. */
export function mainMoved(f, now, k = {}) {
  if (!{ ...SHIP_RULES, ...k }.mainStill || now === f.mainSha) return null;
  return `main moved to ${String(now || '?').slice(0, 9)} since the checks (was ${String(f.mainSha).slice(0, 9)}): merge it into the release and let its run judge it`;
}

/** Run the steps in order through io.step; stop at the first that fails. [{ id, ok, attempted, out, ms }]. */
export async function runSteps(steps, io, k = {}) {
  const K = { ...SHIP_RULES, ...k };
  const results = [];
  for (const s of steps) {
    const t = io.now();
    let r;
    for (let n = 1; ; n++) {
      try { r = await io.step(s); } catch (e) { r = { ok: false, out: String(e?.message || e) }; }
      if (r.ok || s.kind !== 'db' || !K.retryLocks || !lockLost(r.out) || n >= LOCK_TRIES) break;
      console.log(`      ${s.file} lost a lock race (try ${n} of ${LOCK_TRIES}): it rolled back whole, trying again`);
      await (io.sleep || ((ms) => new Promise((ok) => setTimeout(ok, ms))))(LOCK_WAIT_MS[n - 1] ?? 30000);
    }
    results.push({ id: s.id, ok: !!r.ok, attempted: !!r.attempted, out: r.out || '', ms: io.now() - t, at: t });
    io.record?.(results);
    if (!r.ok && K.stopAtFirst) break;
  }
  return results;
}

/** Seconds from the first change to production to the site serving the version, or null. Pure. */
export function gapSeconds(steps, results) {
  const kinds = new Map(steps.map((s) => [s.id, s.kind]));
  const first = results.find((r) => ['db', 'edge', 'main'].includes(kinds.get(r.id)));
  const site = results.find((r) => r.id === 'site' && r.ok);
  return first && site ? Math.round((site.at + site.ms - first.at) / 1000) : null;
}

/* ── IMPURE: READING THE WORLD, RUNNING THE TOOLS ───────────────────────── */
const git = (args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).trim();
const tryGit = (args) => { try { return git(args); } catch { return null; } };
async function liveEdge() {
  const key = (readFileSync(join(ROOT, 'src/net/supabase-bootstrap.js'), 'utf8').match(/sb_publishable_[A-Za-z0-9_-]+/) || [])[0] || '';
  try { return (await (await fetch(EDGE, { headers: { Authorization: `Bearer ${key}`, apikey: key }, signal: AbortSignal.timeout(15000) })).json()).payload_sha256 || ''; } catch { return ''; }
}
async function liveSite() {
  try { return ((await (await fetch(`${SITE}?n=${Date.now()}`, { signal: AbortSignal.timeout(15000) })).text()).match(/version:\s*'([^']+)'/) || [])[1] || '?'; } catch { return 'unreachable'; }
}

/** Every fact the checks and the plan need, read-only. */
export async function readFacts(ver, { go = false, from = null, tryBack = false } = {}) {
  const f = { ver, go, from, tryBack, cwd: process.cwd() };
  f.build = (readFileSync(join(ROOT, 'src/build-info.js'), 'utf8').match(/version:\s*'([^']+)'/) || [])[1];
  f.branch = tryGit(['rev-parse', '--abbrev-ref', 'HEAD']);
  f.head = tryGit(['rev-parse', 'HEAD']);
  f.dirty = tryGit(['status', '--porcelain', '--untracked-files=no']) || '';
  const remote = tryGit(['ls-remote', 'origin', 'refs/heads/main', `refs/heads/release/v${ver}`]) || '';
  const at = (ref) => (remote.split('\n').find((l) => l.endsWith(`\t${ref}`)) || '').split('\t')[0] || null;
  f.mainSha = at('refs/heads/main');
  f.releaseHead = at(`refs/heads/release/v${ver}`);
  f.mainUnder = !!f.mainSha && spawnSync('git', ['merge-base', '--is-ancestor', f.mainSha, 'HEAD'], { cwd: ROOT }).status === 0;
  const { deployVerdict, servedBy } = await import('./lib/release-proof.mjs');
  const { githubGet, REPO } = await import('./lib/nightly-health.mjs');
  const { PUBLISH } = await import('./build-site.mjs');
  /* GitHub judges only a commit it holds: an unpushed one would read as "could not be read" */
  f.proof = f.releaseHead !== f.head ? { ok: false, why: 'not judged: origin does not hold this commit as the release branch' } : deployVerdict({ env: { GITHUB_REF: 'refs/heads/main', GITHUB_SHA: f.head, GITHUB_EVENT_NAME: 'push', GITHUB_REPOSITORY: REPO }, get: githubGet, served: servedBy(PUBLISH), tries: 1 });
  /* the migrations this release adds, in the generated apply order */
  const { loadApplyOrder } = await import('./lib/apply-order.mjs');
  const added = f.mainSha && f.mainUnder ? (tryGit(['diff', '--name-only', '--diff-filter=A', f.mainSha, 'HEAD', '--', 'supabase/migrations']) || '').split('\n').filter(Boolean).map((p) => p.split('/').pop()) : [];
  const m = loadApplyOrder(ROOT);
  const notes = { ...m._order_notes, ...m.excluded };
  const order = m.order.filter((x) => added.includes(x));
  f.migrations = [
    ...order.map((file) => { const n = String(notes[file] || ''); return { file, state: /^\s*STAGED\b/i.test(n) ? 'STAGED' : /^\s*APPLIED\b/i.test(n) ? 'APPLIED' : 'other' }; }),
    ...added.filter((x) => !m.order.includes(x)).map((file) => ({ file, state: m.excluded[file] !== undefined ? 'excluded' : 'unknown' })),
  ];
  /* the edge's place among them: tools/release-plan.mjs planOf, the plan its own print renders */
  try {
    const { planOf, realInput } = await import('./release-plan.mjs');
    const p = planOf(realInput(ROOT));
    f.edgePlan = { edgeAfter: p.edgeAfter, refusals: p.refusals, plan: p.plan.map((x) => ({ file: x.file, edge: x.edge })), files: p.files.map((x) => ({ file: x.file, edge: x.edge })) };
  } catch (e) { f.edgePlan = null; f.edgePlanError = String(e?.message || e); }
  f.tokenFile = existsSync(join(homedir(), '.supabase-token'));
  if (tryBack) {
    const r = spawnSync(process.execPath, ['tools/step-back.local.mjs', 'status'], { cwd: ROOT, encoding: 'utf8' });
    const at = (r.stdout || '').match(/^kept: (\{.*\})$/m);
    f.kept = at ? JSON.parse(at[1]) : null;
    if (r.status !== 0) f.keptWhy = `unread: ${(r.stderr || '').trim().split('\n').pop()}`;
  }
  const want = (execFileSync('node', ['tools/pack-edge.mjs', 'hr-accrue', '--hash'], { cwd: ROOT, encoding: 'utf8' }).match(/[0-9a-f]{64}/) || [])[0] || '';
  f.edge = { want, live: await liveEdge() };
  f.site = await liveSite();
  return f;
}

const node = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  const out = `${r.stdout || ''}${r.stderr || ''}`;
  process.stdout.write(out.split('\n').filter(Boolean).map((l) => `      ${l}`).join('\n') + (out.trim() ? '\n' : ''));
  return { ok: r.status === 0, out };
};

function realIo(f, manifest) {
  return {
    now: () => Date.now(),
    record: (results) => { manifest.steps = results; writeFileSync(manifest.path, `${JSON.stringify({ ...manifest, path: undefined }, null, 2)}\n`); },
    async step(s) {
      console.log(`  ${s.label}`);
      if (s.id === 'keep') return node(['tools/deploy-edge.local.mjs', '--keep-live']);
      if (s.kind === 'db') {
        const r = node(['tools/apply-migration.mjs', s.file]);
        const snap = (r.out.match(/^rollback snapshot: (.+?) \(/m) || [])[1];
        if (snap) manifest.snapshots.push({ file: s.file, path: snap });
        return { ...r, attempted: !!snap };
      }
      if (s.id === 'edge') { manifest.edge = { previous: f.edge.live, deployed: f.edge.want }; return node(['tools/deploy-edge.local.mjs', '--deploy']); }
      if (s.id === 'back') return node(['tools/step-back.local.mjs', 'back', '--try']);
      if (s.id === 'hash') { const live = await liveEdge(); return { ok: live === f.edge.want, out: `live ${live.slice(0, 12) || '?'}, want ${f.edge.want.slice(0, 12)}` }; }
      if (s.id === 'push') {
        const now = (tryGit(['ls-remote', 'origin', 'refs/heads/main']) || '').split('\t')[0];
        const moved = mainMoved(f, now);
        if (moved) return { ok: false, out: moved };
        manifest.client = { previous: f.mainSha, pushed: f.head };
        const r = spawnSync('git', ['push', 'origin', 'HEAD:main'], { cwd: ROOT, encoding: 'utf8' });
        return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
      }
      if (s.id === 'site') {
        const { githubGet } = await import('./lib/nightly-health.mjs');
        const end = Date.now() + SITE_WAIT_MS;
        while (Date.now() < end) {
          const v = await liveSite();
          if (v === f.ver) return { ok: true, out: `serving ${v}` };
          try {
            const runs = githubGet(`/actions/workflows/pages.yml/runs?head_sha=${f.head}&per_page=5`).workflow_runs || [];
            const red = runs.find((r) => r.status === 'completed' && r.conclusion !== 'success');
            if (red) return { ok: false, out: `pages.yml run ${red.id} ended ${red.conclusion} (its proof job's log says why): the site still serves ${v}` };
          } catch { /* GitHub unread: keep waiting on the site itself */ }
          await new Promise((r) => setTimeout(r, SITE_POLL_MS));
        }
        return { ok: false, out: `the site still serves ${await liveSite()} after ${SITE_WAIT_MS / 60000} min` };
      }
      return { ok: false, out: `no such step ${s.id}` };
    },
  };
}

async function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const ver = String(argv[0] || '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+$/.test(ver)) { console.error('usage: node tools/ship-release.local.mjs X.Y.Z [--go] [--from <file>] [--try-back] | --selftest'); return 2; }
  const go = argv.includes('--go');
  const from = argv.includes('--from') ? argv[argv.indexOf('--from') + 1] : null;
  const f = await readFacts(ver, { go, from, tryBack: argv.includes('--try-back') });
  console.log(`ship v${ver}: ${String(f.head).slice(0, 9)} on ${f.branch}; main ${String(f.mainSha).slice(0, 9)}; site ${f.site}; engine live ${f.edge.live.slice(0, 12) || '?'}, this ${f.edge.want.slice(0, 12)}`);
  console.log(`  proof: ${f.proof.why}`);
  for (const m of f.migrations) console.log(`  migration ${m.file}: ${m.state}${m.state === 'excluded' ? ' (not applied: excluded from the chain)' : m.state === 'APPLIED' ? ' (its note says applied: skipped)' : ''}`);
  console.log(`  edge point (release-plan): ${f.edgePlan ? (f.edgePlan.edgeAfter ? `right after ${f.edgePlan.edgeAfter}` : 'first') : `unread (${f.edgePlanError || '?'})`}`);
  if (from && !f.migrations.some((m) => m.file === from)) { console.error(`--from ${from} is not a migration this release adds`); return 2; }
  const bad = problems(f);
  const steps = plan(f);
  console.log('plan:');
  for (const [i, s] of steps.entries()) console.log(`  ${i + 1}. ${s.label}`);
  if (bad.length) { console.log('NOT READY:'); for (const b of bad) console.log(`  ${b}`); return 1; }
  if (!go) { console.log('Dry run: every precondition holds. Add --go to ship (from the Coordinator\'s checkout).'); return 0; }
  const dir = join(rollbackDir(), 'ships');
  mkdirSync(dir, { recursive: true });
  const manifest = { path: join(dir, `v${ver}.json`), version: ver, head: f.head, mainBefore: f.mainSha, startedAt: new Date().toISOString(), snapshots: [], edge: null, client: null, steps: [] };
  if (existsSync(manifest.path)) {
    const old = JSON.parse(readFileSync(manifest.path, 'utf8'));
    manifest.snapshots = old.snapshots || []; manifest.edge = old.edge || null; manifest.mainBefore = old.mainBefore || f.mainSha;
  }
  const results = await runSteps(steps, realIo(f, manifest));
  const failed = results.find((r) => !r.ok);
  const lines = stateWords(f, steps, results, { edge: await liveEdge(), site: await liveSite() });
  console.log(failed ? `STOPPED at "${steps.find((s) => s.id === failed.id).label}": ${failed.out.trim().split('\n').pop()}` : `SHIPPED v${ver}.`);
  console.log('production now:');
  for (const l of lines) console.log(`  ${l}`);
  const gap = gapSeconds(steps, results);
  if (gap != null) console.log(`gap: ${gap} s from the first change to production to the site serving ${ver}`);
  manifest.gapS = gap; manifest.finishedAt = new Date().toISOString();
  writeFileSync(manifest.path, `${JSON.stringify({ ...manifest, path: undefined }, null, 2)}\n`);
  if (failed) {
    const next = steps[steps.findIndex((s) => s.id === failed.id)];
    if (next.kind === 'db') console.log(`resume once it is fixed: node tools/ship-release.local.mjs ${ver} --go --from ${next.file}`);
    console.log(`go back: node tools/rollback.local.mjs --ship v${ver} (each part dry-run first; docs/design/restore-runbook.md, R)`);
    return 1;
  }
  console.log(`next: the note commit (node tools/migration-note.mjs applied <file> "<evidence>" for ${f.migrations.filter((m) => m.state === 'STAGED').map((m) => m.file).join(', ') || 'no file'}; live-hash-drift --live --write), then the Discord note`);
  return 0;
}

/* ── SELFTEST: A PLANTED RELEASE ─────────────────────────────────────────── */
const H = (c) => c.repeat(40);
export function plantedFacts(o = {}) {
  return { ver: '9.9.9', go: true, cwd: 'C:/main', build: '9.9.9', branch: 'release/v9.9.9', dirty: '', head: H('a'), releaseHead: H('a'), mainSha: H('b'), mainUnder: true,
    proof: { ok: true, why: 'run 1 proved it' }, tokenFile: true, edge: { want: 'e'.repeat(64), live: 'd'.repeat(64) },
    edgePlan: { edgeAfter: null, refusals: [], plan: ['1300-one.sql', '1301-two.sql', '1303-three.sql'].map((file) => ({ file, edge: 'either' })), files: [] },
    migrations: [{ file: '1300-one.sql', state: 'STAGED' }, { file: '1301-two.sql', state: 'STAGED' }, { file: '1302-done.sql', state: 'APPLIED' }, { file: '1303-three.sql', state: 'STAGED' }], ...o };
}
function stubIo(failAt, { attempted = true, out = 'planted failure', times = Infinity } = {}) {
  let t = 1000;
  const ran = [];
  return { ran, now: () => (t += 10000), sleep: async () => {}, async step(s) { ran.push(s.id); return s.id === failAt && times-- > 0 ? { ok: false, attempted, out } : { ok: true, attempted: true, out: 'ok' }; } };
}
export async function shipChecks(k = {}) {
  const fails = [];
  const want = (c, m) => { if (!c) fails.push(m); };
  const f = plantedFacts();
  /* the checks */
  want(problems(f, k).length === 0, 'a ready release is refused');
  for (const [o, what] of [[{ cwd: 'R:/g/.claude/worktrees/lane', go: true }, 'worktree'], [{ build: '9.9.8' }, 'version'], [{ branch: 'next' }, 'branch'], [{ dirty: ' M x.js' }, 'dirty tree'],
    [{ releaseHead: H('c') }, 'release not on origin'], [{ mainUnder: false }, 'main not under'], [{ proof: { ok: false, why: 'REFUSED: no green run' } }, 'unproven'],
    [{ migrations: [{ file: '1300-x.sql', state: 'unknown' }] }, 'unknown migration'], [{ migrations: [{ file: '1300-x.sql', state: 'other' }] }, 'odd note'], [{ tokenFile: false }, 'no token']]) {
    want(problems(plantedFacts(o), k).length > 0, `a release with ${what} is shipped`);
  }
  const kept = { release: 'v9.9.9', kept_at: '2026-12-24', back_at: null };
  want(problems(plantedFacts({ tryBack: true, kept }), k).length === 0, 'a release with its copy kept is refused');
  for (const [o, what] of [[null, 'no copy kept'], [{ ...kept, release: 'v9.9.8' }, 'another release\'s copy'], [{ ...kept, back_at: '2026-12-24' }, 'a copy already used']])
    want(problems(plantedFacts({ tryBack: true, kept: o }), k).length > 0, `--try-back ships with ${what}`);
  /* the plan */
  const steps = plan(f, k);
  const ids = steps.map((s) => s.id);
  want(ids.join(',') === 'keep,apply:1300-one.sql,apply:1301-two.sql,apply:1303-three.sql,edge,hash,push,site', `the plan is ${ids.join(',')}`);
  const kinds = steps.map((s) => PLAN_ORDER.indexOf(s.kind));
  want(kinds.every((x, i) => i === 0 || x >= kinds[i - 1]), 'the plan pushes main before the server is live');
  /* the edge where release-plan puts it (v0.3.36: right after 1458, 1459-1462 after it), never after every apply */
  const split = plantedFacts({ edgePlan: { edgeAfter: '1301-two.sql', refusals: [], files: [],
    plan: [{ file: '1300-one.sql', edge: 'either' }, { file: '1301-two.sql', edge: 'before' }, { file: '1303-three.sql', edge: 'after' }] } });
  const sIds = plan(split, k).map((s) => s.id).join(',');
  want(sIds === 'keep,apply:1300-one.sql,apply:1301-two.sql,edge,hash,apply:1303-three.sql,push,site', `with release-plan's edge right after 1301 the plan is ${sIds}`);
  want(planInOrder(plan(split, k)), 'an after-file apply between the edge and main reads as out of order');
  want(problems(plantedFacts({ edgePlan: { ...split.edgePlan, refusals: ['EDGE COLLISION: planted'] } }), k).length > 0, 'a plan release-plan refuses is shipped');
  want(plan({ ...split, tryBack: true }, k).map((s) => s.id).join(',') === 'keep,apply:1300-one.sql,apply:1301-two.sql,edge,hash,apply:1303-three.sql,back,push,site' && planInOrder(plan({ ...split, tryBack: true }, k)),
    'the way back is not proven between the server and the site');
  const refused = stubIo('back');
  await runSteps(plan({ ...split, tryBack: true }, k), refused, k);
  want(!refused.ran.includes('push') && !refused.ran.includes('site'), 'the site goes out over a way back that was refused');
  want(plan(plantedFacts({ from: '1301-two.sql' }), k).filter((s) => s.kind === 'db').map((s) => s.file).join(',') === '1301-two.sql,1303-three.sql', '--from does not resume at its file');
  want(!plan(plantedFacts({ edge: { want: 'e'.repeat(64), live: 'e'.repeat(64) } }), k).some((s) => s.kind === 'edge' || s.id === 'keep'), 'an unchanged engine is deployed');
  want(mainMoved(f, H('c'), k) && !mainMoved(f, f.mainSha, k), 'a push over a main that moved since the checks goes ahead');
  /* the stop and the words */
  const io = stubIo('apply:1301-two.sql');
  const results = await runSteps(steps, io, k);
  want(io.ran.join(',') === 'keep,apply:1300-one.sql,apply:1301-two.sql', `after a failed apply it ran ${io.ran.join(',')}`);
  const words = stateWords(f, steps, results, { edge: 'd'.repeat(64), site: '9.9.8' }).join('\n');
  want(/applied now: 1300-one\.sql\n/.test(words), 'the state hides what was applied');
  want(/1301-two\.sql FAILED as it applied/.test(words), 'the state hides the failed apply');
  want(/not applied: 1303-three\.sql/.test(words), 'the state hides what was not applied');
  want(/engine: NOT deployed/.test(words) && /main: NOT pushed/.test(words), 'the state hides that the engine and main did not move');
  const early = stateWords(f, steps, await runSteps(steps, stubIo('apply:1300-one.sql', { attempted: false }), k), {}).join('\n');
  want(/1300-one\.sql NOT applied \(it stopped before the apply/.test(early), 'a failed snapshot reads as a failed apply');
  const pushFail = stubIo('push');
  const r2 = await runSteps(steps, pushFail, k);
  const w2 = stateWords(f, steps, r2, { edge: 'e'.repeat(64), site: '9.9.8' }).join('\n');
  want(!pushFail.ran.includes('site') && /engine: deployed/.test(w2) && /main: NOT pushed/.test(w2), 'a refused push reads as shipped');
  /* a lost lock race is tried again; a real failure, or a race that never clears, still stops */
  const dead = 'FAILED: HTTP 400: {"message":"ERROR:  40P01: deadlock detected"}';
  const once = stubIo('apply:1301-two.sql', { out: dead, times: 1 });
  const rOnce = await runSteps(steps, once, k);
  want(rOnce.every((x) => x.ok) && once.ran.filter((x) => x === 'apply:1301-two.sql').length === 2, `a file that lost one deadlock is not tried again (ran ${once.ran.join(',')})`);
  const lockT = stubIo('apply:1300-one.sql', { out: 'ERROR: 55P03: canceling statement due to lock timeout', times: 1 });
  want((await runSteps(steps, lockT, k)).every((x) => x.ok), 'a file that hit a lock timeout once is not tried again');
  const stuck = stubIo('apply:1301-two.sql', { out: dead });
  await runSteps(steps, stuck, k);
  want(stuck.ran.filter((x) => x === 'apply:1301-two.sql').length === LOCK_TRIES && !stuck.ran.includes('apply:1303-three.sql'), `a deadlock that never clears is tried ${stuck.ran.filter((x) => x === 'apply:1301-two.sql').length} times or goes on`);
  want(io.ran.filter((x) => x === 'apply:1301-two.sql').length === 1, 'a planted failure that is no lock race is tried again');
  const all = await runSteps(steps, stubIo('none'), k);
  want(gapSeconds(steps, all) === 130, `the gap of a full ship reads ${gapSeconds(steps, all)} s, not the 130 s from the first apply starting to the site serving`);
  return fails;
}

async function selftest() {
  const clean = await shipChecks();
  if (clean.length) { console.log(`ship-release --selftest: the clean rules fail:\n  ${clean.join('\n  ')}`); return 1; }
  let missed = 0;
  const flips = Object.keys(SHIP_RULES);
  for (const rule of flips) {
    const r = await shipChecks({ [rule]: false });
    console.log(`  ${r.length ? 'CAUGHT' : 'MISSED'} ${rule} taken out${r.length ? ` (${r[0]})` : ''}`);
    if (!r.length) missed++;
  }
  console.log(missed ? `ship-release --selftest: ${missed} rule(s) taken out and nothing went red` : `ship-release --selftest: the planted release is clean, ${flips.length}/${flips.length} rules each caught when taken out`);
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
