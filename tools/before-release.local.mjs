#!/usr/bin/env node
// tools/before-release.local.mjs — EVERY CHECK A JOINED BRANCH TOUCHES, THE QUICKEST FIRST, BEFORE ITS FIRST FULL RUN (2026-12-24).
//
// WHY. v0.3.44 and v0.3.45 took three full runs each, and nearly every red was in a test, not in the game: 47 commands went red, 28 of
// them proofs whose planted fault no longer showed or no longer applied. They came one run at a time, because (1) release-preflight runs
// no proof outside client-guards and no page test, (2) a release run that is not its own full sweep skips the proofs nobody edited, so
// they went red a run later, and (3) a step stops at its first red, so a red plain test hides its own proof.
//
// WHAT RUNS, read from smoke.yml so nothing is listed twice: release-preflight's pins, then every plain test and every proof this branch
// touches, in every job, each a command of its own. Quickest first by its last time on GitHub (tools/command-seconds.json), until the
// minutes run out. A page suite whose proof is long also plants just its layout faults (--still-shows), a third of the time.
// Each slot works in a clone of this repository of its own (committed files only, what GitHub judges), so a test that plants a fault in
// a file never meets another. The clones stay in the temp folder and are reused.
//
//   node tools/before-release.local.mjs                      55 minutes here, against origin/main
//   node tools/before-release.local.mjs --remote             the same on 12 GitHub machines, off this PC (the branch must be pushed)
//   ... --list                                               what would run, in order, and what the time has no room for
//   ... [--base <ref>] [--minutes N] [--jobs N] [--shard=K/N]
//   ... --measure <run id> [<run id> ...]                    re-measure tools/command-seconds.json from full runs' logs
//   ... --selftest                                           plan, order, shards and slots, each with a planted defect
//
// EXIT 0 every touched check was judged and is green, 1 a red, 2 it could not judge, 3 nothing red but some NOT JUDGED (they are named).
// It is a look ahead, never the record: the release's own run on GitHub is.
//
// ci-step: client-guards | Before a release - the touched checks of a joined branch, quickest first, each slot in its own clone
// ci-run: node tools/mutant-gate.mjs node tools/before-release.local.mjs --selftest
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flatSteps, parseWorkflow } from '../tests/run-ci-local.mjs';
import { isMain } from '../tests/_is-main.mjs';
import { guardFileOf, guardSources, PROOF_FLAG, touchedBy, unwrapGate } from './lib/guard-deps.mjs';
import { jobKey } from './lib/job-seconds.mjs';
import { capsFor, needsOf, runNode, runPool } from './lib/test-pool.mjs';
import { STILL_SHOWS, stillShows } from './guards-for.local.mjs';
import { theDiff } from './preflight.local.mjs';
import { generatorChecks, pinPlan } from './release-preflight.local.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = join(ROOT, '.github', 'workflows', 'smoke.yml');
const SECONDS = join(ROOT, 'tools', 'command-seconds.json');
const REPO = 'bugsquisher1/hearthrise';
export const MACHINES = 12;          // lane-tests.yml's `before` matrix; the selftest holds the two together
const MINUTES = 55;
/* What a command nobody has timed yet counts as. */
const QUICK_S = 10;
/* A proof longer than this gets its --still-shows twin, which takes about a third of it (iron-centre 90 of 275 s, iron-item-look 152 of 457). */
const LONG_PROOF_S = 120;
/* Three to four times its time on GitHub before a command is stopped: it shares the machine here. */
const limitOf = (s) => Math.max(300, s * 3.5);
/* 95,000 source pictures, a minute and 1.3 GB a clone: linked from the repository, never copied. Tests read them; none plants there. */
const HEAVY = 'art/world-src';
/* pg17: where tools/pg-replay.mjs looks for a server; node26: what tools/qa/local-world.mjs asks for (type stripping) */
const met = (need) => (need === 'node26' ? Number(process.versions.node.split('.')[0]) >= 24 : [process.env.HR_PG_BIN, 'C:/Program Files/PostgreSQL/17/bin', '/usr/lib/postgresql/17/bin'].some((p) => p && existsSync(p)));
/* Two needs a machine may not meet. lane-tests.yml gives machine 1 PostgreSQL 17 and machine 2 Node 26, and the checks that need one go there. */
const SPECIAL = { pg17: 1, node26: 2 };
const needOf = (block) => (/uses: \S*postgres-17/.test(block) ? 'pg17' : /node-version: '?2[4-9]/.test(block) ? 'node26' : null);
/* These judge the machine's own speed, so nothing runs beside them. */
const TIMED = /^node (?:tools\/beta-load\.mjs --(?!selftest)|tests\/perf-budget\.mjs)/;
/** What a check needs of the pool. The PostgreSQL 17 tests share one scratch server's port and folder, so one runs at a time. Pure but for the file read. */
const needsFor = (r) => ({ ...(r.guard ? needsOf(r.guard, ROOT) : { kind: 'plain', weight: 1 }), ...(r.need === 'pg17' ? { kind: 'pg17' } : {}), ...(TIMED.test(r.cmd) ? { weight: Infinity } : {}) });

/**
 * The commands to run, quickest first. Pure.
 * @param text smoke.yml; touched: a Set of guard files; seconds: command -> seconds on GitHub; twins: Set of guards with --still-shows
 * @returns {{ cmd, guard, proof, s, need, why }[]}
 */
export function planOf(text, { touched, seconds = {}, pins = [], twins = new Set() }) {
  const jobs = parseWorkflow(text);
  const block = (name) => text.split(new RegExp(`^  ${name}:\\s*$`, 'm'))[1]?.split(/^ {2}\S/m)[0] || '';
  const need = new Map(jobs.map((j) => [j.name, needOf(block(j.name))]));
  const out = new Map();
  const add = (r) => { if (!out.has(r.cmd)) out.set(r.cmd, { need: null, ...r, s: seconds[r.cmd] ?? r.s ?? QUICK_S }); };
  for (const p of pins) add({ cmd: p.cmd, guard: guardFileOf(p.cmd), proof: false, why: 'pin' });
  for (const step of flatSteps(jobs)) {
    for (const c of step.run) {
      const cmd = unwrapGate(c).split(' #')[0].trim();
      const guard = guardFileOf(cmd);
      if (!guard || !touched.has(guard)) continue;
      const proof = PROOF_FLAG.test(cmd);
      add({ cmd, guard, proof, need: need.get(step.job), why: step.job });
      if (proof && twins.has(guard) && (seconds[cmd] ?? 0) > LONG_PROOF_S) add({ cmd: `node ${guard} ${STILL_SHOWS.join(' ')}`, guard, proof, need: need.get(step.job), s: Math.round(seconds[cmd] / 3), why: `${step.job}, its layout faults only` });
    }
  }
  return [...out.values()].sort((a, b) => a.s - b.s || (a.cmd < b.cmd ? -1 : 1));
}

/** Machine k of n's part: every n-th of the ordered list, so each has the same mix; what has a special need goes to its machine. Pure. */
export function shardOf(plan, k, n) {
  const rest = plan.filter((r) => !r.need);
  return plan.filter((r) => (r.need ? Math.min(SPECIAL[r.need], n) === k : rest.indexOf(r) % n === k - 1));
}

/** How many of `plan` fit in `minutes` with `slots` at work, by their GitHub times. Pure. */
export function fitsIn(plan, slots, minutes) {
  let room = slots * minutes * 60;
  let n = 0;
  for (const r of plan) { room -= r.s; if (room < 0) break; n++; }
  return n;
}

/** `node tools/command-seconds.json` as an object, {} when it is gone (the order is then smoke.yml's). */
const readSeconds = () => (existsSync(SECONDS) ? JSON.parse(readFileSync(SECONDS, 'utf8')) : {});

// ── the slots ──────────────────────────────────────────────────────────────
/* A git hook's GIT_DIR points every git command at the repository it runs in, whatever its folder: never into a slot, or a test in one. */
const noGitDir = (env) => Object.fromEntries(Object.entries(env).filter(([k]) => !/^GIT_(?:DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|PREFIX)$/.test(k)));
const git = (cwd, args) => {
  const r = spawnSync('git', args, { cwd, env: noGitDir(process.env), encoding: 'utf8', maxBuffer: 1e8 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${(r.stderr || '').trim().split('\n').pop()}`);
  return r.stdout.trim();
};
const LINKS = ['node_modules', 'tests/.pglite-cache', HEAVY];
/** Every planted or left file of the last command gone; the links are never walked. */
const tidy = (dir) => { git(dir, ['reset', '-q', '--hard']); git(dir, ['clean', '-fdq', ...LINKS.flatMap((l) => ['-e', `/${l}`])]); };
/** Slot i's clone of `root` at `sha`: git's objects are shared, so it costs the files alone. Made once, then moved to the new commit. */
export function slotClone(root, sha, i, { home = join(tmpdir(), 'hr-before-release') } = {}) {
  const dir = join(home, createHash('sha256').update(root).digest('hex').slice(0, 8), String(i));
  if (!existsSync(join(dir, '.git'))) {
    mkdirSync(dirname(dir), { recursive: true });
    git(root, ['clone', '-q', '--shared', '--no-checkout', root, dir]);
    git(dir, ['config', 'core.longpaths', 'true']);
    git(dir, ['sparse-checkout', 'set', '--no-cone', '/*', `!/${HEAVY}/`]);
  }
  /* the refs a test asks for by name (origin/main) are this repository's own, not its branches */
  git(dir, ['fetch', '-q', '--no-tags', 'origin', '+refs/remotes/origin/*:refs/remotes/origin/*', sha]);
  git(dir, ['checkout', '-q', '-f', '--detach', sha]);
  for (const l of LINKS) {
    mkdirSync(join(root, l), { recursive: true });
    mkdirSync(dirname(join(dir, l)), { recursive: true });
    if (!existsSync(join(dir, l))) symlinkSync(join(root, l), join(dir, l), 'junction');
  }
  tidy(dir);
  return dir;
}

// ── the run ────────────────────────────────────────────────────────────────
/** Runs `plan` in order, `jobs` at once, until `minutes` have passed. `run(item, dir, limitMs)` -> { status, ms, out, timedOut }. */
export async function play(plan, { jobs, minutes, dirs, run, needs = () => ({ kind: 'plain', weight: 1 }), onDone = () => {}, clock = Date.now }) {
  const end = clock() + minutes * 60000;
  const free = [...dirs];
  const results = [];
  const items = plan.map((r, i) => ({ ...needs(r), alone: false, ms: r.s * 1000, r, name: String(i).padStart(5, '0') }));
  await runPool(items, { jobs, caps: { ...capsFor(jobs), pg17: 1 }, byName: true, start: async ({ r }) => {
    const left = end - clock();
    if (left <= 0) return { notRun: true };
    const dir = free.pop();
    try { return await run(r, dir, Math.min(left, limitOf(r.s) * 1000)); } finally { free.push(dir); }
  }, onDone: (it, res) => { const one = { ...it.r, ...res }; results.push(one); onDone(one); } });
  return results;
}
export function verdictOf(results) {
  const unjudged = results.filter((r) => r.notRun || r.timedOut);
  const red = results.filter((r) => !r.notRun && !r.timedOut && r.status !== 0);
  return { red, unjudged, green: results.length - red.length - unjudged.length, exit: red.length ? 1 : unjudged.length ? 3 : 0 };
}

async function runOne(r, dir, timeoutMs) {
  const [file, ...args] = r.cmd.split(/\s+/);
  const env = { ...noGitDir(process.env), HR_VERDICT_CACHE: '0' };
  /* a gate on the machine would narrow what a proof plants; here each plants all it has */
  for (const k of Object.keys(env)) if (/^(HR_MUTANT_|HR_RELEASE_|HR_OWN_|GITHUB_)/.test(k)) delete env[k];
  const res = await runNode(args, { cwd: dir, env, timeoutMs, file: file === 'node' ? process.execPath : file });
  tidy(dir);
  return res;
}

async function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  if (argv.includes('--measure')) return measure(argv.slice(argv.indexOf('--measure') + 1));
  const at = (f) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : null);
  const base = at('--base') || 'origin/main';
  if (argv.includes('--remote')) return remote(at('--base'));
  const minutes = Number(at('--minutes')) || MINUTES;
  const jobs = Number(at('--jobs')) || Math.min(6, Math.max(2, Math.floor(availableParallelism() / 2)));
  const [, k, n] = /^--shard=(\d+)\/(\d+)$/.exec(argv.find((x) => x.startsWith('--shard=')) || '--shard=1/1') || [];
  if (!k || +k < 1 || +k > +n) { console.error('before-release: want --shard=K/N with 1 <= K <= N'); return 2; }
  const text = readFileSync(WORKFLOW, 'utf8');
  const d = theDiff(base);
  if (!d.files.length) { console.error(`before-release: HARNESS: nothing changed since ${base}, so there is nothing to look at`); return 2; }
  const sources = guardSources(ROOT);
  const touched = new Set(touchedBy(d.files, sources).keys());
  const pins = pinPlan(text, { extra: generatorChecks() });
  if (pins.errors.length) { for (const e of pins.errors) console.error(`  HARNESS  ${e}`); return 2; }
  const twins = new Set(stillShows(d.files, [...touched], sources).map(([g]) => g));
  const whole = planOf(text, { touched, seconds: readSeconds(), pins: pins.run, twins });
  const mine = shardOf(whole, +k, +n);
  const cannot = mine.filter((r) => r.need && !met(r.need));
  const plan = mine.filter((r) => !cannot.includes(r));
  const room = fitsIn(plan, jobs, minutes);
  console.log(`before-release: ${d.files.length} changed file(s) since ${d.sha.slice(0, 9)} (${base}); ${whole.length} checks touched (${whole.filter((r) => r.proof).length} of them proofs), ${plan.length} for this machine (${k}/${n}); about ${room} fit in ${minutes} min, ${jobs} at a time`);
  if (d.dirty) console.log('before-release: UNCOMMITTED changes here are NOT looked at: the slots hold the commit');
  if (cannot.length) console.log(`before-release: NOT JUDGED here, this machine lacks what they need:\n${cannot.map((r) => `  ${r.need}  ${r.cmd}`).join('\n')}`);
  if (argv.includes('--list')) {
    plan.forEach((r, i) => console.log(`  ${i < room ? 'run ' : 'late'}  ${String(r.s).padStart(5)} s  ${r.cmd}   (${r.why})`));
    return 0;
  }
  const t0 = Date.now();
  const dirs = Array.from({ length: jobs }, (_, i) => slotClone(ROOT, d.head, i + 1));
  console.log(`before-release: ${jobs} clones ready in ${Math.round((Date.now() - t0) / 1000)} s`);
  let done = 0;
  const results = await play(plan, { jobs, minutes: minutes - (Date.now() - t0) / 60000, dirs, run: runOne, needs: needsFor, onDone: (r) => {
    done++;
    if (r.notRun || r.status === 0) { if (!r.notRun && done % 50 === 0) console.log(`  ${done} of ${plan.length} done, ${Math.round((Date.now() - t0) / 60000)} min`); return; }
    if (r.timedOut) { console.log(`  NOT JUDGED  ${r.cmd}  (stopped at ${Math.round(r.ms / 1000)} s)`); return; }
    /* a proof's red line can stand far above its last ones */
    const lines = r.out.trim().split('\n');
    const say = lines.filter((l) => /✗|ESCAPED|HARNESS|MISSED|\bMISS\b|FAIL|stayed GREEN|NOT caught|Error:/.test(l) && !/^\s*(?:caught|ok)\b|✓/.test(l)).slice(0, 8);
    console.log(`\n  RED  ${r.cmd}  (exit ${r.status}, ${Math.round(r.ms / 1000)} s, ${r.why})\n${[...say, ...lines.slice(-4)].map((l) => `       ${l.slice(0, 220)}`).join('\n')}`);
  } });
  const v = verdictOf(results);
  const never = results.filter((r) => r.notRun);
  if (never.length) console.log(`\nNOT JUDGED, the ${minutes} minutes were up (GitHub's full run judges them):\n${never.map((r) => `  ${String(r.s).padStart(5)} s  ${r.cmd}`).join('\n')}`);
  console.log(`\nbefore-release: ${v.green} green, ${v.red.length} red, ${v.unjudged.length} not judged of ${results.length}, ${Math.round((Date.now() - t0) / 60000)} min`);
  for (const r of v.red) console.log(`  RED  ${r.cmd}`);
  return v.exit || (cannot.length ? 3 : 0);
}

// ── --remote and --measure: gh, by its REST calls alone ────────────────────
const ghApi = (args) => {
  const r = spawnSync(process.env.HR_GH || 'gh', ['api', ...args], { encoding: 'utf8', maxBuffer: 1e9 });
  if (r.status !== 0) throw new Error(`gh api ${args[0]}: ${(r.stderr || r.error?.message || '').trim().split('\n')[0]}`);
  return r.stdout;
};
function remote(base) {
  const branch = git(ROOT, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const head = git(ROOT, ['rev-parse', 'HEAD']);
  const there = branch === 'HEAD' ? '' : git(ROOT, ['ls-remote', 'origin', `refs/heads/${branch}`]).split(/\s+/)[0];
  if (there !== head) { console.error(`before-release --remote: push ${branch} first: GitHub runs what origin holds (${there ? there.slice(0, 9) : 'nothing'}), and HEAD is ${head.slice(0, 9)}`); return 2; }
  const args = ['-X', 'POST', `repos/${REPO}/actions/workflows/lane-tests.yml/dispatches`, '-f', `ref=${branch}`, '-f', 'inputs[before_release]=yes'];
  if (base) args.push('-f', `inputs[base]=${base.replace(/^origin\//, '')}`);
  ghApi(args);
  console.log(`before-release --remote: started on ${MACHINES} machines for ${branch} at ${head.slice(0, 9)}, about an hour. Its reds: https://github.com/${REPO}/actions/workflows/lane-tests.yml`);
  return 0;
}

const stamp = (l) => Date.parse(l.slice(0, 28));
/** { command: seconds } of one job's log. Pure. */
export function secondsIn(log) {
  // eslint-disable-next-line no-control-regex
  const lines = log.replace(/\uFEFF|\x1b\[[0-9;]*m/g, '').split('\n').filter((l) => /^20\d\d-/.test(l));
  /* guards side by side share the machine, so their times are not a guard's own */
  if (lines.some((l) => l.includes('tools/ci-slot.sh'))) return {};
  const out = {};
  const starts = lines.flatMap((l, i) => (l.includes('##[group]Run ') ? [i] : []));
  starts.forEach((a, x) => {
    const body = lines.slice(a, (starts[x + 1] ?? lines.length - 1) + 1);
    const cmds = [];
    for (const l of body.slice(1)) {
      const c = l.slice(l.indexOf(' ') + 1).trim();
      if (c.startsWith('shell:')) break;
      if (/^(?:node|bash) /.test(c)) cmds.push(c.split(' #')[0].trim());
    }
    if (!cmds.length) return;
    /* the gate stamps each proof as it starts; plain commands stamp nothing, so they share the time up to the next stamp */
    const marks = body.flatMap((l) => { const m = /mutant-gate: (RUN|SKIP)\s+(.*?) — /.exec(l); return m ? [{ at: stamp(l), ran: m[1] === 'RUN' }] : []; });
    const spans = [{ at: stamp(body[0]), cmds: [] }];
    for (const c of cmds) {
      if (unwrapGate(c) === c) { spans.at(-1).cmds.push(c); continue; }
      const m = marks.shift();
      if (!m) break;
      spans.push({ at: m.at, cmds: m.ran ? [unwrapGate(c)] : [] });
    }
    spans.forEach(({ at, cmds: mine }, i) => {
      const each = Math.round(((spans[i + 1]?.at ?? stamp(body.at(-1))) - at) / 1000 / mine.length);
      for (const c of mine) out[c] = Math.max(out[c] || 0, each);
    });
  });
  return out;
}
function measure(ids) {
  if (!ids.length || ids.some((x) => !/^\d+$/.test(x))) { console.error('before-release --measure: name the full runs to read, by id'); return 2; }
  const all = {};
  for (const id of ids) {
    for (let page = 1; ; page++) {
      const { jobs } = JSON.parse(ghApi([`repos/${REPO}/actions/runs/${id}/jobs?per_page=100&page=${page}`]));
      for (const j of jobs.filter((x) => ['success', 'failure'].includes(x.conclusion))) {
        const log = ghApi([`repos/${REPO}/actions/jobs/${j.id}/logs`]);
        for (const [c, s] of Object.entries(secondsIn(log))) all[c] = Math.max(all[c] || 0, s);
        /* the whole job's time, for a job whose guards run side by side (tools/lib/job-seconds.mjs) */
        const took = Math.round((Date.parse(j.completed_at) - Date.parse(j.started_at)) / 1000);
        if (log.includes('tools/ci-slot.sh')) all[jobKey(j.name)] = Math.max(all[jobKey(j.name)] || 0, took);
      }
      if (jobs.length < 100) break;
    }
  }
  /* a command these runs did not play keeps its old time, while smoke.yml still runs it */
  const jobs = parseWorkflow(readFileSync(WORKFLOW, 'utf8'));
  const live = new Set([...jobs.map((j) => jobKey(j.name)), ...flatSteps(jobs).flatMap((s) => s.run.map((c) => unwrapGate(c).split(' #')[0].trim()))]);
  writeSeconds({ ...Object.fromEntries(Object.entries(readSeconds()).filter(([c]) => live.has(c))), ...all });
  return 0;
}
function writeSeconds(all) {
  /* the quick ones too: a command missing here is one nobody has timed (tools/lib/job-seconds.mjs) */
  const kept = Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1));
  writeFileSync(SECONDS, `{\n${kept.map(([c, s]) => `${JSON.stringify(c)}: ${s}`).join(',\n')}\n}\n`);
  console.log(`before-release: ${kept.length} times written to tools/command-seconds.json`);
}

// ── --selftest ─────────────────────────────────────────────────────────────
const FIXTURE = `name: smoke
jobs:
  in-page-1:
    runs-on: ubuntu-latest
    steps:
      - uses: ./.github/actions/playwright-chromium
      - name: A page
        run: |
          node tests/page.mjs
          node tools/mutant-gate.mjs node tests/page.mjs --mutate
  db-1:
    runs-on: ubuntu-latest
    steps:
      - uses: ./.github/actions/postgres-17
      - name: A race
        run: node tests/race.mjs
  in-page-2:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/setup-node@v4
        with:
          node-version: '26'
      - name: A walk
        run: node tests/walk.mjs
  client-guards:
    runs-on: ubuntu-latest
    steps:
      - name: Small ones
        run: |
          node tests/small.mjs
          node tools/mutant-gate.mjs node tests/small.mjs --selftest
          node tests/far.mjs
`;
async function selftest() {
  const fails = [];
  const ok = (c, m) => { console.log(`  ${c ? 'ok      ' : 'FAILED  '} ${m}`); if (!c) fails.push(m); };
  const tmp = mkdtempSync(join(tmpdir(), 'hr-before-release-test-'));
  const opts = { touched: new Set(['tests/page.mjs', 'tests/race.mjs', 'tests/walk.mjs', 'tests/small.mjs']), seconds: { 'node tests/page.mjs --mutate': 300, 'node tests/page.mjs': 40, 'node tests/race.mjs': 90 }, pins: [{ cmd: 'node tools/gen-a.mjs --check' }], twins: new Set(['tests/page.mjs']) };
  try {
    /* a repository of its own for the slots: one file, planted in by the commands */
    const repo = join(tmp, 'repo');
    mkdirSync(repo);
    git(repo, ['init', '-q']);
    writeFileSync(join(repo, 'a.txt'), 'clean');
    writeFileSync(join(repo, '.gitignore'), 'node_modules\ntests/.pglite-cache\n');
    git(repo, ['add', '.']);
    git(repo, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'one']);
    const sha = git(repo, ['rev-parse', 'HEAD']);
    mkdirSync(join(repo, 'node_modules', 'kept'), { recursive: true });
    const checks = async (impl, tag) => {
      const p = impl.planOf(FIXTURE, opts);
      const cmds = p.map((r) => r.cmd);
      const parts = [1, 2, 3].map((k) => impl.shardOf(p, k, 3));
      const home = join(tmp, tag);
      const dirs = [1, 2].map((i) => impl.slotClone(repo, sha, i, { home }));
      const seen = [];
      const two = [1, 2, 3, 4].map((i) => ({ cmd: `c${i}`, s: i }));
      let now = 0;
      const played = await impl.play(two, { jobs: 2, minutes: 1, dirs, clock: () => now, run: async (r, dir) => {
        seen.push(readFileSync(join(dir, 'a.txt'), 'utf8'));
        writeFileSync(join(dir, 'a.txt'), r.cmd);
        writeFileSync(join(dir, 'left.txt'), 'x');
        await new Promise((f) => { setTimeout(f, 5); });
        impl.tidy(dir);
        if (existsSync(join(dir, 'left.txt'))) seen.push('left');
        now += 35000;
        return { status: r.cmd === 'c1' ? 1 : 0, ms: 1 };
      } });
      const v = impl.verdictOf(played);
      const beside = { pg: 0, timed: 0 };
      const on = new Set();
      await impl.play([{ cmd: 'node a', need: 'pg17', s: 1 }, { cmd: 'node b', need: 'pg17', s: 1 }, { cmd: 'node c', s: 1 }, { cmd: 'node tests/perf-budget.mjs', s: 1 }, { cmd: 'node d', s: 1 }], { jobs: 2, minutes: 1, dirs, needs: impl.needsFor, run: async (r) => {
        on.add(r);
        if ([...on].filter((x) => x.need).length > 1) beside.pg++;
        if (on.size > 1 && [...on].some((x) => /perf-budget/.test(x.cmd))) beside.timed++;
        await new Promise((f) => { setTimeout(f, 5); });
        on.delete(r);
        return { status: 0, ms: 1 };
      } });
      const log = ['2026-12-24T10:00:00.0000000Z ##[group]Run node tests/a.mjs', '2026-12-24T10:00:00.1000000Z node tests/a.mjs', '2026-12-24T10:00:00.1000000Z node tests/b.mjs', '2026-12-24T10:00:00.1000000Z node tools/mutant-gate.mjs node tests/a.mjs --mutate',
        '2026-12-24T10:00:00.2000000Z shell: bash', '2026-12-24T10:00:20.0000000Z mutant-gate: RUN   node tests/a.mjs --mutate — touched', '2026-12-24T10:01:20.0000000Z ##[group]Run actions/upload'].join('\n');
      const s = impl.secondsIn(log);
      return [
        [cmds.includes('node tests/page.mjs') && cmds.includes('node tests/page.mjs --mutate') && cmds.includes('node tests/small.mjs --selftest'), 'a touched test runs plain AND as its proof, each a command of its own, in a page job too'],
        [!cmds.includes('node tests/far.mjs') && cmds.includes('node tools/gen-a.mjs --check'), 'a test the branch does not touch stays out; a pin always runs'],
        [p.every((r, i) => !i || p[i - 1].s <= r.s) && p.at(-1).cmd === 'node tests/page.mjs --mutate', 'the quickest first'],
        [cmds.includes('node tests/page.mjs --mutate --still-shows') && !cmds.includes('node tests/small.mjs --mutate --still-shows'), 'a long page proof has its layout-faults twin before it'],
        [parts.flat().length === p.length && new Set(parts.flat()).size === p.length && parts.every((x, i) => x.every((r) => !r.need || SPECIAL[r.need] === i + 1)) && p.filter((r) => r.need).map((r) => `${r.need} ${r.cmd}`).sort().join() === 'node26 node tests/walk.mjs,pg17 node tests/race.mjs', 'every check is on exactly one machine, PostgreSQL 17\'s on machine 1 and Node 26\'s on machine 2'],
        [impl.fitsIn([{ s: 60 }, { s: 60 }, { s: 60 }], 2, 1) === 2, 'what fits is counted over the slots'],
        [seen.every((x) => x === 'clean') && seen.length >= 2, 'a slot\'s file is clean at every start, whatever the one before planted or left'],
        [readFileSync(join(repo, 'a.txt'), 'utf8') === 'clean' && existsSync(join(repo, 'node_modules', 'kept')) && existsSync(join(dirs[0], 'node_modules', 'kept')), 'the repository itself is never written, and its packages are linked, not copied or cleaned away'],
        [beside.pg === 0 && beside.timed === 0, 'one PostgreSQL 17 test at a time, and nothing beside a test that measures speed'],
        [v.red.length === 1 && v.unjudged.length >= 1 && v.exit === 1 && impl.verdictOf([{ status: 0 }, { notRun: true }]).exit === 3 && impl.verdictOf([{ status: null, timedOut: true }]).exit === 3 && impl.verdictOf([{ status: 0 }]).exit === 0, 'a red is exit 1 and the rest still runs; out of time or stopped is NOT JUDGED (3), never green'],
        [s['node tests/a.mjs'] === 10 && s['node tests/b.mjs'] === 10 && s['node tests/a.mjs --mutate'] === 60, 'a log gives a proof its own seconds, and two plain runs before it half each'],
      ];
    };
    const real = { planOf, shardOf, fitsIn, slotClone, play, verdictOf, secondsIn, tidy, needsFor };
    for (const [c, m] of await checks(real, 'real')) ok(c, m);
    const matrix = /machine: \[([\d, ]+)\]/.exec(readFileSync(join(ROOT, '.github', 'workflows', 'lane-tests.yml'), 'utf8'));
    const wf = readFileSync(join(ROOT, '.github', 'workflows', 'lane-tests.yml'), 'utf8');
    ok(wf.includes(`if: \${{ matrix.machine == ${SPECIAL.pg17} }}`) && wf.includes(`matrix.machine == ${SPECIAL.node26} && '26' || '20'`), 'lane-tests.yml gives those two machines PostgreSQL 17 and Node 26');
    ok(matrix && matrix[1].split(',').length === MACHINES, `lane-tests.yml starts ${MACHINES} machines, the number each is told`);
    const broken = [
      ['the proofs are left out', { planOf: (t, o) => planOf(t, o).filter((r) => !r.proof) }],
      ['every test runs, touched or not', { planOf: (t, o) => planOf(t, { ...o, touched: new Set([...o.touched, 'tests/far.mjs']) }) }],
      ['the longest first', { planOf: (t, o) => planOf(t, o).reverse() }],
      ['no layout-faults twin', { planOf: (t, o) => planOf(t, { ...o, twins: new Set() }) }],
      ['a check falls between the machines', { shardOf: (p, k, n) => shardOf(p, k, n).slice(1) }],
      ['PostgreSQL 17 on any machine', { shardOf: (p, k, n) => p.filter((r, i) => i % n === k - 1) }],
      ['what fits forgets the slots', { fitsIn: (p, s, m) => fitsIn(p, 1, m) }],
      ['a slot keeps the last plant', { tidy: () => {} }],
      ['the slots are the repository itself', { slotClone: () => repo, tidy: () => {} }],
      ['two tests on one PostgreSQL port', { needsFor: (r) => ({ ...needsFor(r), kind: 'plain' }) }],
      ['a speed test beside others', { needsFor: (r) => ({ ...needsFor(r), weight: 1 }) }],
      ['a stopped command is green', { verdictOf: (r) => verdictOf(r.filter((x) => !x.timedOut && !x.notRun)) }],
      ['a proof\'s time goes to the plain run', { secondsIn: (l) => ({ 'node tests/a.mjs': secondsIn(l)['node tests/a.mjs'] + 60 }) }],
    ];
    for (const [i, [name, over]] of broken.entries()) {
      const r = await checks({ ...real, ...over }, `m${i}`);
      ok(r.some(([c]) => !c), `caught: ${name}`);
      writeFileSync(join(repo, 'a.txt'), 'clean');
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log(fails.length ? `before-release --selftest FAILED: ${fails.length}` : 'before-release --selftest: every touched check once, quickest first, in a clean clone; what was not judged is never green; 13 planted defects caught');
  return fails.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  /* never process.exit: it cuts what a pipe has not read yet, and the list is long */
  main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(`before-release: harness error: ${e.message}`); process.exitCode = 2; });
}
