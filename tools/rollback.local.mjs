#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/rollback.local.mjs — ONE COMMAND EACH TO PUT THE CLIENT, THE ENGINE OR THE FUNCTION BODIES BACK. DRY RUN UNLESS --go.
//
//   node tools/rollback.local.mjs [--ship vX.Y.Z]                    what each part would do (all three dry runs)
//   node tools/rollback.local.mjs [--ship vX.Y.Z] client [--to <sha>] [--go]
//        pages.yml dispatched with deploy_sha: the site serves the commit main had before the release (its proof judges that
//        commit; the push that comes next deploys main's tip again, so fix forward or revert on main before pushing)
//   node tools/rollback.local.mjs [--ship vX.Y.Z] edge [--to <hash>] [--go]
//        the engine that was live before, redeployed from its kept pack (node tools/deploy-edge.local.mjs --pack <hash> --deploy)
//   node tools/rollback.local.mjs [--ship vX.Y.Z] functions [--go]
//        each apply's saved bodies put back, newest first (node tools/apply-migration.mjs --restore <snapshot> --go)
//   node tools/rollback.local.mjs --selftest
//
// The ship is ~/.hearthrise/rollback/ships/vX.Y.Z.json, written by tools/ship-release.local.mjs as it went (the newest when
// --ship is not given): main before the push, the engine before the deploy, every apply's snapshot. A release shipped by hand
// has no such file: name the targets (--to; for functions, tools/apply-migration.mjs --restore on each snapshot in
// ~/.hearthrise/rollback/functions, newest first). Order: the reverse of the ship (client, engine, functions), and only what broke.
// WHAT NONE OF THIS PUTS BACK: tables, columns, indexes, triggers, policies, cron jobs and rows the release made or changed
// (a dropped column's data is gone), and a function the release created new (left in place, named). docs/design/restore-runbook.md, R.
// --go is refused inside .claude/worktrees (the Coordinator rolls back, CLAUDE.md §3.1; tools/hooks/bash-guard.mjs denies it too).
// ════════════════════════════════════════════════════════════════════════
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from '../tests/_is-main.mjs';
import { rollbackDir, inWorktree, SITE_WAIT_MS, SITE_POLL_MS } from './ship-release.local.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const SHA = /^[0-9a-f]{40}$/;
const HASH = /^[0-9a-f]{64}$/;

/** Every ship record, newest first: [{ version, ... }]. */
export function ships(dir = join(rollbackDir(), 'ships')) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^v\d+\.\d+\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
    .sort((a, b) => Date.parse(b.startedAt || 0) - Date.parse(a.startedAt || 0));
}

/**
 * What each part would do, from a ship record and the overrides: { client, edge, functions }, each { ok, why, target? }. Pure.
 * live: { edge } the engine live now. kept(hash): is that pack kept.
 */
export function targets(ship, { to = {}, live = {}, kept = () => false } = {}) {
  const out = {};
  const prev = to.client || ship?.client?.previous || ship?.mainBefore;
  out.client = !prev ? { ok: false, why: 'no commit to go back to: name one with --to <sha>' }
    : !SHA.test(prev) ? { ok: false, why: `${prev} is not a full commit id` }
      : !ship?.client?.pushed && !to.client ? { ok: false, why: `the ship of v${ship?.version} never pushed main: the site never moved` }
        : { ok: true, target: prev, why: `pages.yml deploys ${prev.slice(0, 9)} (main before v${ship?.version || '?'})` };
  const eng = to.edge || ship?.edge?.previous;
  out.edge = !eng ? { ok: false, why: ship && !ship.edge ? `the ship of v${ship.version} deployed no engine` : 'no engine to go back to: name its hash with --to <hash>' }
    : !HASH.test(eng) ? { ok: false, why: `${eng} is not a full payload hash` }
      : !kept(eng) ? { ok: false, why: `${eng.slice(0, 12)} is not kept (~/.hearthrise/rollback/edge): it cannot be redeployed from here` }
        : live.edge === eng ? { ok: false, why: `${eng.slice(0, 12)} is already live` }
          : { ok: true, target: eng, why: `redeploy the engine ${eng.slice(0, 12)} (live now ${String(live.edge || '?').slice(0, 12)})` };
  const snaps = [...(ship?.snapshots || [])].reverse();
  out.functions = !snaps.length ? { ok: false, why: ship ? `the ship of v${ship.version} applied no migration` : 'no ship record: restore each snapshot with tools/apply-migration.mjs --restore' }
    : { ok: true, target: snaps.map((s) => s.path), why: `restore ${snaps.length} snapshot(s), newest first: ${snaps.map((s) => s.file).join(', ')}` };
  return out;
}

const node = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  process.stdout.write(`${r.stdout || ''}${r.stderr || ''}`.split('\n').filter(Boolean).map((l) => `    ${l}`).join('\n') + '\n');
  return r.status === 0;
};
const ghBin = () => (process.platform === 'win32' && existsSync('C:\\Program Files\\GitHub CLI\\gh.exe') ? 'C:\\Program Files\\GitHub CLI\\gh.exe' : 'gh');

async function liveEdge() {
  const key = (readFileSync(join(ROOT, 'src/net/supabase-bootstrap.js'), 'utf8').match(/sb_publishable_[A-Za-z0-9_-]+/) || [])[0] || '';
  try { return (await (await fetch('https://nezapsylztqbbwuwembx.supabase.co/functions/v1/hr-accrue', { headers: { Authorization: `Bearer ${key}`, apikey: key }, signal: AbortSignal.timeout(15000) })).json()).payload_sha256 || ''; } catch { return ''; }
}
async function liveSite() {
  try { return ((await (await fetch(`https://hearthrise.net/src/build-info.js?n=${Date.now()}`, { signal: AbortSignal.timeout(15000) })).text()).match(/version:\s*'([^']+)'/) || [])[1] || '?'; } catch { return 'unreachable'; }
}
const keptPack = (h) => { try { return readFileSync(join(rollbackDir(), 'edge', h, 'supabase', 'functions', 'hr-accrue', 'payload-hash.js'), 'utf8').includes(h); } catch { return false; } };

async function client(t, go) {
  const ver = (() => { try { return (execFileSync('git', ['show', `${t.target}:src/build-info.js`], { cwd: ROOT, encoding: 'utf8' }).match(/version:\s*'([^']+)'/) || [])[1]; } catch { return null; } })();
  console.log(`  ${ghBin().includes(' ') ? '"gh"' : 'gh'} workflow run pages.yml --ref main -f deploy_sha=${t.target}   (that commit holds v${ver || '?'}; the site serves ${await liveSite()})`);
  if (!go) return true;
  const at = Date.now();
  const r = spawnSync(ghBin(), ['workflow', 'run', 'pages.yml', '--ref', 'main', '-f', `deploy_sha=${t.target}`], { encoding: 'utf8' });
  if (r.status !== 0) { console.log(`  the dispatch failed: ${(r.stderr || '').trim()}`); return false; }
  const { githubGet } = await import('./lib/nightly-health.mjs');
  while (Date.now() - at < SITE_WAIT_MS) {
    await new Promise((res) => setTimeout(res, SITE_POLL_MS));
    let run;
    try { run = (githubGet('/actions/workflows/pages.yml/runs?event=workflow_dispatch&per_page=5').workflow_runs || []).find((x) => Date.parse(x.created_at) >= at - 60000); } catch { continue; }
    if (run?.status === 'completed') {
      const v = await liveSite();
      console.log(`  pages run ${run.id} ended ${run.conclusion}; the site serves ${v}`);
      return run.conclusion === 'success';
    }
  }
  console.log(`  no pages run finished in ${SITE_WAIT_MS / 60000} min; the site serves ${await liveSite()}`);
  return false;
}

async function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const go = argv.includes('--go');
  const part = ['client', 'edge', 'functions'].find((p) => argv.includes(p));
  if (go && !part) { console.error('--go rolls back one part at a time: client, edge or functions'); return 2; }
  if (go && inWorktree(process.cwd())) { console.error('--go runs from the Coordinator\'s checkout, never a lane worktree (CLAUDE.md §3.1)'); return 2; }
  const want = argv.includes('--ship') ? argv[argv.indexOf('--ship') + 1].replace(/^v/, '') : null;
  const all = ships();
  const ship = want ? all.find((s) => s.version === want) : all[0];
  if (want && !ship) { console.error(`no ship record for v${want} in ${join(rollbackDir(), 'ships')}`); return 2; }
  const to = argv.includes('--to') ? { [part]: argv[argv.indexOf('--to') + 1] } : {};
  const t = targets(ship, { to, live: { edge: await liveEdge() }, kept: keptPack });
  console.log(ship ? `ship v${ship.version} (${ship.startedAt}, ${String(ship.head).slice(0, 9)})` : 'no ship record: every part needs --to');
  for (const p of part ? [part] : ['client', 'edge', 'functions']) {
    const x = t[p];
    console.log(`${p}: ${x.ok ? '' : 'NOTHING TO DO: '}${x.why}`);
    if (!x.ok) { if (part) return 1; continue; }
    let ok = true;
    if (p === 'client') ok = await client(x, go);
    if (p === 'edge') ok = node(['tools/deploy-edge.local.mjs', '--pack', x.target, ...(go ? ['--deploy'] : [])]);
    if (p === 'functions') for (const path of x.target) { console.log(`  ${path}`); if (!(ok = node(['tools/apply-migration.mjs', '--restore', path, ...(go ? ['--go'] : [])]))) break; }
    if (!ok) { console.log(`${p}: STOPPED (above: what is restored and what is not)`); return 1; }
  }
  if (!go) console.log('Dry run. Add the part and --go to roll it back (reverse order: client, edge, functions; only what broke).');
  return 0;
}

/* ── SELFTEST: PLANTED SHIP RECORDS ─────────────────────────────────────── */
export const ROLLBACK_PLANTS = Object.freeze({ shipped: { version: '9.9.9', head: 'a'.repeat(40), mainBefore: 'b'.repeat(40), startedAt: '2026-12-17T00:00:00Z',
  client: { previous: 'b'.repeat(40), pushed: 'a'.repeat(40) }, edge: { previous: 'd'.repeat(64), deployed: 'e'.repeat(64) },
  snapshots: [{ file: '1300-one.sql', path: '/s/1' }, { file: '1301-two.sql', path: '/s/2' }] } });
export function rollbackChecks(pick = targets) {
  const fails = [];
  const want = (c, m) => { if (!c) fails.push(m); };
  const s = ROLLBACK_PLANTS.shipped;
  const t = pick(s, { live: { edge: 'e'.repeat(64) }, kept: (h) => h === 'd'.repeat(64) });
  want(t.client.ok && t.client.target === 'b'.repeat(40), 'the client does not go back to main before the release');
  want(t.edge.ok && t.edge.target === 'd'.repeat(64), 'the engine does not go back to the one live before');
  want(t.functions.ok && t.functions.target.join(',') === '/s/2,/s/1', 'the snapshots are not restored newest first');
  want(!pick(s, { live: { edge: 'e'.repeat(64) }, kept: () => false }).edge.ok, 'an engine that is not kept is redeployed');
  want(!pick(s, { live: { edge: 'd'.repeat(64) }, kept: () => true }).edge.ok, 'an engine already live is redeployed');
  want(!pick({ ...s, client: null }, {}).client.ok, 'a ship that never pushed main rolls the site back');
  want(!pick({ ...s, edge: null }, { kept: () => true }).edge.ok, 'a ship that deployed no engine redeploys one');
  want(!pick({ ...s, snapshots: [] }, {}).functions.ok, 'a ship with no apply restores something');
  want(!pick(s, { to: { client: 'main' } }).client.ok, 'a client target that is not a commit id is dispatched');
  want(inWorktree('R:/g/.claude/worktrees/lane') && !inWorktree('R:/the game/the game'), 'a lane worktree is not told from the main checkout');
  return fails;
}
function selftest() {
  const clean = rollbackChecks();
  if (clean.length) { console.log(`rollback --selftest: the real targets fail:\n  ${clean.join('\n  ')}`); return 1; }
  const MUTANTS = [
    ['the client goes back to the release itself', (s, o) => { const t = targets(s, o); if (t.client.ok) t.client.target = s.head; return t; }],
    ['the engine goes back to the one this release deployed', (s, o) => targets({ ...s, edge: s.edge && { ...s.edge, previous: s.edge.deployed } }, o)],
    ['snapshots oldest first', (s, o) => { const t = targets(s, o); if (t.functions.ok) t.functions.target = [...t.functions.target].reverse(); return t; }],
    ['an unkept engine counts as kept', (s, o) => targets(s, { ...o, kept: () => true })],
    ['a ship that never pushed still rolls the client', (s, o) => targets({ ...s, client: s.client || { previous: s.mainBefore, pushed: s.head } }, o)],
  ];
  let missed = 0;
  for (const [label, pick] of MUTANTS) {
    const r = rollbackChecks(pick);
    console.log(`  ${r.length ? 'CAUGHT' : 'MISSED'} ${label}${r.length ? ` (${r[0]})` : ''}`);
    if (!r.length) missed++;
  }
  console.log(missed ? `rollback --selftest: ${missed} mutant(s) missed` : `rollback --selftest: the planted ship rolls back right, ${MUTANTS.length}/${MUTANTS.length} mutants caught`);
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
