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
// Asked too, plain: a test that lists a folder something changed in (tools/lib/folder-reads.mjs), and every short text check, touched or not.
// Each slot works in a clone of this repository of its own (committed files only, what GitHub judges), so a test that plants a fault in
// a file never meets another. The clones stay in the temp folder and are reused.
//
//   node tools/before-release.local.mjs                      90 minutes here at most, from the last run that judged this work
//   node tools/before-release.local.mjs --remote             the same on 2 to 24 GitHub machines, as many as it needs (the branch must be pushed)
//   ... --list                                               what would run, in order, and what the time has no room for
//   ... [--base <ref>] [--minutes N] [--jobs N] [--shard=K/N]
//   ... --plan <file>                                        write the plan and how many machines it needs; --with <file> plays one
//   ... --measure <run id> [<run id> ...]                    re-measure tools/command-seconds.json from full runs' logs
//   ... --selftest                                           plan, order, shards and slots, each with a planted defect
//
// EXIT 0 every touched check was judged and is green, 1 a red, 2 it could not judge, 3 nothing red but some NOT JUDGED (they are named).
// WHERE IT STARTS (2026-12-28): at the nearest commit below HEAD an earlier look or a full run judged whole, asking what changed since and what
// that run left red, cut off or unasked, and the last nightly's reds (tools/lib/last-look.mjs). With none, or no GitHub, at origin/main.
// NO FULL RUN STARTS WITHOUT IT: smoke.yml's first job refuses a release that must be its own full sweep, and a whole run started by hand on
// a feature branch, until a look at that very commit is green (tools/release-proven.mjs).
//
// It is a look ahead, never the record: the release's own run on GitHub is.
//
// ci-step: client-guards | Before a release - the touched checks of a joined branch, quickest first, each slot in its own clone
// ci-run: node tools/mutant-gate.mjs node tools/before-release.local.mjs --selftest
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flatSteps, parseWorkflow } from '../tests/run-ci-local.mjs';
import { isMain } from '../tests/_is-main.mjs';
import { guardFileOf, guardSources, PROOF_FLAG, unwrapGate } from './lib/guard-deps.mjs';
import { jobKey } from './lib/job-seconds.mjs';
import { needsOf, runNode, runPool } from './lib/test-pool.mjs';
import { jobSeconds, untimedOf } from './lib/job-seconds.mjs';
import { runJobs } from './lib/ci-history.mjs';
import { readHarness } from './lib/harness-deps.mjs';
import { jobClass, jobIfs } from './lib/release-proof.mjs';
import { leftIn, leftOfLook, leftOfSweep, nearLimits, sayLeft, sayOver, startAt, tookOfLook } from './lib/last-look.mjs';
import { listsChanged } from './lib/folder-reads.mjs';
import { NIGHT_RUNS } from './lib/night-proofs.mjs';
import { STILL_SHOWS, stillShows, touchedFor } from './guards-for.local.mjs';
import { theDiff } from './preflight.local.mjs';
import { generatorChecks, pinPlan } from './release-preflight.local.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WORKFLOW = join(ROOT, '.github', 'workflows', 'smoke.yml');
const SECONDS = join(ROOT, 'tools', 'command-seconds.json');
const REPO = 'bugsquisher1/hearthrise';
/* A look takes as many GitHub machines as it needs, so all of it is judged: a release holds about 40 for itself, so never all of them. */
export const MACHINES = Object.freeze({ least: 2, most: 24 });
/* A look is planned to end in 48 minutes and stops at 90: what took longer than its last time still ends (52420464738 cut off 52 of 265 at 55). */
const MINUTES = 90, PLANNED = 48;
/* ...but the machine that measures a whole world alone (JOINED): 65 minutes by the full run's parts, and past 90 on a slow one (53111731108). Its job's limit is 130. */
const WORLD_MINUTES = 120;
/* Three guards share a machine's four cores, and each then takes about this many times its own time (51983041018: 25 of 29 done in 55 min). */
const BESIDE = 1.5;
/* Of those three, two at most drive a browser and two at most replay the database: the pool holds the rest back, whatever stands free. */
const capsAt = (jobs) => ({ browser: Math.ceil(jobs / 2), db: Math.ceil(jobs / 2), pg17: 1 });
/** Minutes `plan` takes with `jobs` at once: the slowest of all of it over the slots and each kind over its own, and what needs a machine to itself.
    52409941797 counted three database tests at once where one ran, and judged 172 of 383. Pure, given `needs`. */
export function minutesFor(plan, jobs, needs = needsFor) {
  const by = {}; let all = 0, own = 0, longest = 0;
  for (const r of plan) {
    const n = needs(r);
    if (n.weight >= jobs) { own += r.s; continue; }
    all += r.s * Math.max(1, n.weight); by[n.kind] = (by[n.kind] || 0) + r.s; longest = Math.max(longest, r.s);
  }
  const caps = capsAt(jobs);
  return (Math.max(all / jobs, longest, ...Object.entries(by).map(([k, s]) => s / (caps[k] || jobs))) * BESIDE + own) / 60;
}
/** The fewest machines whose every part ends in time. */
export function machinesFor(plan, { jobs = 3, minutes = PLANNED, needs = needsFor } = {}) {
  const memo = new Map(); const need = (r) => { if (!memo.has(r)) memo.set(r, needs(r)); return memo.get(r); };
  /* one check longer than that is alone at best, and what must share a machine is together at best */
  const most = (part) => Math.max(minutes, minutesFor(part.filter((r) => r.need), jobs, need), ...part.map((r) => minutesFor([r], jobs, need)));
  for (let n = MACHINES.least; n < MACHINES.most; n++) if (Array.from({ length: n }, (_, i) => shardOf(plan, i + 1, n, need)).every((part) => minutesFor(part, jobs, need) <= most(part))) return n;
  return MACHINES.most;
}
/* Exit 1 until the release's server part is live (exit 2 is a file it cannot read, a red like any other: 3590, 2026-12-28), by design (tests/live-hash-drift.baseline.json is written after the apply): said, not counted. */
export const EXPECTED = Object.freeze({ 'node tests/live-hash-drift.mjs': 'the live-hash list is written after the server part is applied' });
/* A command of smoke.yml that is a run's own plumbing, no test. */
const PLUMBING = /^node tools\/release-proven\.mjs(?! --selftest)/;
/* What a command nobody has timed yet counts as: a text check, or a test and a proof that replay the database or drive a browser. */
const QUICK_S = 10, UNTIMED = Object.freeze({ db: [60, 300], browser: [120, 500] });
const guessOf = (guard, proof) => UNTIMED[existsSync(join(ROOT, guard)) ? needsOf(guard, ROOT).kind : 'plain']?.[proof ? 1 : 0] ?? QUICK_S;
/* A plain test this short, with no page and no database, is asked by every look, touched or not: all 270 of them take five minutes of one
   processor, and what a test reads can't always be told from its text (tests/breakpoint-guard.mjs, v0.3.58). */
const ALWAYS_S = 30;
const isText = (guard) => existsSync(join(ROOT, guard)) && needsOf(guard, ROOT).kind === 'plain';
/* A proof longer than this gets its --still-shows twin, which takes about a third of it (iron-centre 90 of 275 s, iron-item-look 152 of 457). */
const LONG_PROOF_S = 120;
const HUNT_CORE = /^tests\/hunt-core\/(?!run-all)[^/]+\.mjs$/, HUNT_FILE_S = 60, HUNT_FILE_LONG = { 'tests/hunt-core/drop-tables.mjs': 450 };
/* Before a command is stopped as stuck: five times its time on GitHub, since it shares the machine here, and a quarter of an hour for one nobody
   timed (52404953789 stopped 30 good ones at 300 s). Eight times and half an hour since 52575138369 stopped two good ones, tests/boss-hall.mjs --mutate at 1,365 s
   and tests/hunt-core/drop-tables.mjs at 900: a longer fight makes a test slower than the day it was timed. */
export const limitOf = (s) => Math.max(1800, s * 8);
/* 95,000 source pictures, a minute and 1.3 GB a clone: linked from the repository, never copied. Tests read them; none plants there. */
const HEAVY = 'art/world-src';
/* pg17: where tools/pg-replay.mjs looks for a server; node26: what tools/qa/local-world.mjs asks for (type stripping) */
const met = (need) => (need === 'parts' ? true : need === 'node26' ? Number(process.versions.node.split('.')[0]) >= 24 : [process.env.HR_PG_BIN, 'C:/Program Files/PostgreSQL/17/bin', '/usr/lib/postgresql/17/bin'].some((p) => p && existsSync(p)));
/* Two needs a machine may not meet. lane-tests.yml gives machine 1 PostgreSQL 17 and machine 2 Node 26, and the checks that need one go there. */
/* A world cut in parts by three jobs of the full run (tests/lineup-v4.mjs) has no parts here: the judge measures all three itself, on a machine of
   its own, and its proof runs there after it. Counted as nothing beside others, it took 80 minutes and 59 checks with it (52493434770). */
const SPECIAL = { pg17: 1, node26: 2, parts: 3 };
const JOINED = /--joined=(\d+)/;
function partsTogether(rows, seconds) {
  for (const j of rows.filter((r) => JOINED.test(r.cmd))) {
    const n = +JOINED.exec(j.cmd)[1]; const part = (k) => `node ${j.guard} --measure --shard=${k}/${n}`;
    const all = Array.from({ length: n }, (_, k) => part(k + 1));
    j.need = 'parts'; j.s = Math.max(j.s, all.reduce((a, c) => a + (seconds[c] || 0), 0));
    rows = rows.filter((r) => !all.includes(r.cmd));
    for (const r of rows) if (r.guard === j.guard && r.cmd.includes('--reuse-world')) r.need = 'parts';
  }
  return rows;
}
const needOf = (block) => (/uses: \S*postgres-17/.test(block) ? 'pg17' : /node-version: '?2[4-9]/.test(block) ? 'node26' : null);
/* These judge the machine's own speed, so nothing runs beside them. */
const TIMED = /^node (?:tools\/beta-load\.mjs --(?!selftest)|tests\/perf-budget\.mjs)/;
/* each guard and its imports are read from disk once: a plan of 1,288 checks took over ten minutes, and takes 22 s so */
const needsRead = new Map();
const needsOnce = (guard) => { if (!needsRead.has(guard)) needsRead.set(guard, needsOf(guard, ROOT)); return needsRead.get(guard); };
/** What a check needs of the pool. The PostgreSQL 17 tests share one scratch server's port and folder, so one runs at a time. Pure but for the file read. */
/* It replays the whole database once a control and grows past 8 GB (its own header): beside two others one was ended on a 16 GB machine (52478760514). */
const GREEDY = /\btests\/(?:mutant-control\.mjs\b|hunt-scene-live\.mjs --mutate)/;   // the second runs three at once (batchesFor)
const needsFor = (r) => ({ ...(r.guard ? needsOnce(r.guard) : { kind: 'plain', weight: 1 }), ...(r.need === 'pg17' ? { kind: 'pg17' } : {}), ...(TIMED.test(r.cmd) || GREEDY.test(r.cmd) ? { weight: Infinity } : {}) });

/**
 * The commands to run, quickest first. Pure.
 * @param text smoke.yml; touched: a Set of guard files; seconds: command -> seconds on GitHub; twins: Set of guards with --still-shows
 *        lists: Set of guards that list a folder something changed in, asked plain; text: is this guard a text check, asked plain while it is short
 * @returns {{ cmd, guard, proof, s, need, why }[]}
 */
export function planOf(text, { touched, seconds = {}, pins = [], twins = new Set(), left = [], lists = new Set(), text: isShort = () => false, exists = () => true }) {
  const jobs = parseWorkflow(text);
  const block = (name) => text.split(new RegExp(`^  ${name}:\\s*$`, 'm'))[1]?.split(/^ {2}\S/m)[0] || '';
  const need = new Map(jobs.map((j) => [j.name, needOf(block(j.name))]));
  const out = new Map(); const needs = new Map(); const owed = new Set(left);
  const add = (r) => { if (!out.has(r.cmd)) out.set(r.cmd, { need: null, ...r, s: seconds[r.cmd] ?? r.s ?? guessOf(r.guard, r.proof) }); };
  for (const p of pins) add({ cmd: p.cmd, guard: guardFileOf(p.cmd), proof: false, why: 'pin' });
  for (const step of flatSteps(jobs)) {
    for (const c of step.run) {
      const cmd = unwrapGate(c).split(' #')[0].trim();
      const guard = guardFileOf(cmd);
      if (!guard || PLUMBING.test(cmd)) continue;
      needs.set(guard, needs.get(guard) || need.get(step.job));
      const proof = PROOF_FLAG.test(cmd);
      const plain = !proof && !Object.hasOwn(NIGHT_RUNS, cmd);
      const also = plain && lists.has(guard) ? 'lists a changed folder' : plain && isShort(guard) && (seconds[cmd] ?? 0) <= ALWAYS_S ? 'short, always asked' : '';
      if (!touched.has(guard) && !owed.has(cmd) && !also) continue;
      add({ cmd, guard, proof, need: need.get(step.job), why: owed.has(cmd) ? `left from the last run, ${step.job}` : touched.has(guard) ? step.job : `${step.job}, ${also}` });
      if (proof && twins.has(guard) && (seconds[cmd] ?? 0) > LONG_PROOF_S) add({ cmd: `node ${guard} ${STILL_SHOWS.join(' ')}`, guard, proof, need: need.get(step.job), s: Math.round(seconds[cmd] / 3), why: `${step.job}, its layout faults only` });
    }
  }
  /* tests/hunt-core/run-all.mjs is the one command smoke.yml names for that folder: a file of it plays alone, its cases and its planted faults */
  for (const g of touched) if (HUNT_CORE.test(g)) add({ cmd: `node ${g}`, guard: g, proof: true, why: 'a file of hunt-core', s: HUNT_FILE_LONG[g] || HUNT_FILE_S });
  for (const cmd of owed) { const guard = guardFileOf(cmd); if (guard && exists(guard) && !PLUMBING.test(cmd)) add({ cmd, guard, proof: PROOF_FLAG.test(cmd), need: needs.get(guard) || null, why: 'left from the last run' }); }
  return partsTogether([...out.values()], seconds).sort((a, b) => a.s - b.s || (a.cmd < b.cmd ? -1 : 1));
}

/** The tests that replay the server's files, when one of those changed: a census of every function, table or column (tests/ledger-rollup.mjs,
    tests/cut-sweep.mjs) names no file, and the full run went red on both (52673167539). Their plain runs are about 2 hours, 4 minutes shared out. Pure. */
export function chainRead(changed, sources) {
  return changed.some((f) => /^supabase\/migrations\/.+\.sql$/.test(f)) ? [...sources].filter(([t, s]) => /^tests\//.test(t) && /schema-replay\.mjs/.test(s)).map(([t]) => t) : [];
}

/** Machine k of n's part, in the plan's order: what has a special need goes to its machine, and the rest, longest first, to whichever has least. Pure. */
export function shardOf(plan, k, n, needs = needsFor) {
  /* what keeps a machine to itself takes all its slots */
  const cost = (r) => r.s * (needs(r).weight >= 3 ? 2 : 1);
  const sum = Array(n).fill(0); const on = new Map();
  for (const r of [...plan.filter((x) => x.need), ...plan.filter((x) => !x.need).reverse()]) {
    const i = r.need ? Math.min(SPECIAL[r.need], n) - 1 : sum.indexOf(Math.min(...sum));
    sum[i] += cost(r); on.set(r, i + 1);
  }
  return plan.filter((r) => on.get(r) === k);
}
/** The longest first in one slot, the quickest in the others, so the longest has the whole time (hunt-core's middle part takes 41 minutes). Pure. */
export function mixed(plan, jobs) {
  const q = [...plan], out = [];
  while (q.length) out.push(out.length % jobs === 0 ? q.pop() : q.shift());
  return out;
}

/** How many of `plan`, from its start, fit in `minutes` with `slots` at work. Pure. */
export function fitsIn(plan, slots, minutes, needs = needsFor) {
  let n = plan.length;
  while (n && minutesFor(plan.slice(0, n), slots, needs) > minutes) n--;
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
  await runPool(items, { jobs, caps: capsAt(jobs), byName: true, start: async ({ r }) => {
    const left = end - clock();
    if (left <= 0) return { notRun: true };
    const dir = free.pop();
    try { return await run(r, dir, Math.min(left, limitOf(r.s) * 1000)); } finally { free.push(dir); }
  }, onDone: (it, res) => { const one = { ...it.r, ...res }; results.push(one); onDone(one); } });
  return results;
}
export function verdictOf(results) {
  const unjudged = results.filter((r) => r.notRun || r.timedOut);
  const bad = results.filter((r) => !r.notRun && !r.timedOut && r.status !== 0);
  const wait = bad.filter((r) => r.status === 1 && Object.hasOwn(EXPECTED, r.cmd)), red = bad.filter((r) => !wait.includes(r));
  return { red, unjudged, wait, left: [...bad, ...unjudged].map((r) => r.cmd), green: results.length - bad.length - unjudged.length, exit: red.length ? 1 : unjudged.length ? 3 : 0 };
}

/** { command: seconds } of what ran. One stopped past its time took longer than that: twice is said. One the clock cut short says nothing,
    nor does a red one, which may have ended early (live-hash-drift --mutate, 1,339 s, was then stopped at 900: 52429897754). Pure. */
export const tookIn = (results) => Object.fromEntries(results.filter((r) => !r.notRun && (r.timedOut ? r.ms > r.s * 1000 : r.status === 0)).map((r) => [r.cmd, Math.round(r.ms * (r.timedOut ? 2 : 1) / 1000)]));

/* A proof this long fills a machine alone, and its own job runs it three at a time (client-guards-7). One at a time, hunt-scene-live --mutate was
   stopped at 80 minutes in four looks running, so nobody had judged it (52536719418). Three at a time it took 70 minutes once and passed 80 the next time (52760642758): four, and 90. Pure. */
const BATCHED_S = 1800;
export const batchesFor = (r) => (r.proof && r.s >= BATCHED_S ? { HR_MUTANT_BATCHES: '4' } : {});

async function runOne(r, dir, timeoutMs) {
  const [file, ...args] = r.cmd.split(/\s+/);
  const env = { ...noGitDir(process.env), HR_VERDICT_CACHE: '0' };
  /* these two prove the cache itself, so they need it on */
  if (/^node tools\/(?:verdict-cache|guards-for\.local)\.mjs --selftest/.test(r.cmd)) delete env.HR_VERDICT_CACHE;
  /* a gate on the machine would narrow what a proof plants; here each plants all it has */
  for (const k of Object.keys(env)) if (/^(HR_MUTANT_|HR_RELEASE_|HR_OWN_|GITHUB_)/.test(k)) delete env[k];
  Object.assign(env, batchesFor(r));
  /* the engine deploys with the release, so what runs live differs here as it does on `next`: said by the test, not failed (tests/edge-payload-scope.mjs) */
  if (r.cmd === 'node tests/run-smoke.mjs') Object.assign(env, { GITHUB_ACTIONS: 'true', GITHUB_REF_NAME: 'next' });
  const res = await runNode(args, { cwd: dir, env, timeoutMs, file: file === 'node' ? process.execPath : file });
  tidy(dir);
  return res;
}

// ── the plan ───────────────────────────────────────────────────────────────
const SMOKE = '.github/workflows/smoke.yml';
const jsonGet = (path) => JSON.parse(ghApi([`repos/${REPO}${path}`]));
/* a log that can't be read starts nothing, and says so: 52408801524 passed over the last full run in silence and asked four times too much */
const logOf = (id) => { try { return ghApi([`repos/${REPO}/actions/jobs/${id}/logs`]); } catch (e) { console.log(`before-release: the log of job ${id} can't be read (${String(e.message).slice(0, 200)})`); return ''; } };
/** The looks and full sweeps GitHub holds, newest first, their jobs and logs read only when asked; `night` is the last one on main. */
export function judgedRuns({ get = jsonGet, log = logOf, steps, nightJobs }) {
  const memo = new Map(); const jobs = (id) => { if (!memo.has(id)) memo.set(id, runJobs(get, id)); return memo.get(id); };
  const rows = (q) => (get(`/actions/workflows/${q}`).workflow_runs || []).filter((r) => r.status === 'completed' && r.head_repository?.full_name === REPO);
  const row = (kind, left) => (r) => { let was; return { id: r.id, sha: r.head_sha, kind, at: r.created_at, end: r.updated_at, event: r.event, branch: r.head_branch, jobs: () => jobs(r.id), took: () => (kind === 'look' ? tookOfLook(jobs(r.id), log) : {}), left: () => (was === undefined ? (was = left(r)) : was) }; };
  const looks = rows('lane-tests.yml/runs?event=workflow_dispatch&per_page=100').map(row('look', (r) => leftOfLook(jobs(r.id), log)));
  /* a release's run is a full sweep only when the jobs that wait for one ran */
  const whole = (r) => r.event === 'schedule' || jobs(r.id).some((j) => nightJobs.has(j.name) && j.conclusion !== 'skipped');
  const sweeps = [...rows('smoke.yml/runs?event=schedule&per_page=10'), ...rows('smoke.yml/runs?event=push&per_page=60').filter((r) => /^release\//.test(r.head_branch)), ...rows('smoke.yml/runs?event=workflow_dispatch&per_page=30')]
    .map(row('sweep', (r) => (whole(r) ? leftOfSweep(jobs(r.id), steps) : null)));
  const night = sweeps.filter((r) => r.event === 'schedule' && r.branch === 'main').sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).find((r) => r.left());
  return { runs: [...looks, ...sweeps], night };
}
/** Everything this look asks: { head, from, whole, plan, says, bad }. `named`: a base given by hand, which asks only that diff. */
function makePlan(named) {
  const text = readFileSync(WORKFLOW, 'utf8'); const jobs = parseWorkflow(text); const steps = flatSteps(jobs); const seconds = readSeconds();
  const says = []; const left = new Set(); let from = named || 'origin/main'; let bad = 0;
  if (!named) {
    try {
      const { runs, night } = judgedRuns({ steps, nightJobs: new Set([...jobIfs(text)].filter(([j, c]) => jobClass(c, j) === 'sweep').map(([j]) => j)) });
      const quiet = (args) => { const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 }); return r.status === 0 ? r.stdout : null; };
      /* one list of what HEAD stands on, not a question a run: a fresh clone answers each in seconds (52408249343) */
      const below = new Set((quiet(['rev-list', 'HEAD']) || '').split('\n')); const count = new Map();
      const moved = (sha) => { if (!below.has(sha)) return null; if (!count.has(sha)) count.set(sha, quiet(['diff', '--no-renames', '--name-only', sha, 'HEAD']).split('\n').filter(Boolean).length); return count.get(sha); };
      const start = startAt(runs, { moved });
      if (start) { from = start.sha; for (const c of start.left) left.add(c); says.push(`starts at ${start.sha.slice(0, 9)}, judged by ${start.why}, which left ${start.left.length} check(s)`); }
      else says.push('no earlier look or full run of this work to start from: everything since origin/main');
      /* what the last looks took themselves, beside others, says best what this one will */
      for (const r of runs.filter((x) => x.kind === 'look' && moved(x.sha) !== null).slice(0, 3).reverse()) for (const [c, s] of Object.entries(r.took())) seconds[c] = Math.max(1, Math.round(s / BESIDE));
      if (night && !(start && Date.parse(start.at) > Date.parse(night.end))) { const l = night.left(); for (const c of l) left.add(c); says.push(`the last nightly ${night.id} left ${l.length} check(s), asked here too`); }
      const last = runs.filter((r) => r.kind === 'sweep').sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).find((r) => r.left());
      if (last) {
        const old = quiet(['show', `${last.sha}:${SMOKE}`]); const lf = (t) => t.replace(/\r\n/g, '\n');
        const near = nearLimits(last.jobs(), new Map(jobs.map((j) => [j.name, j.timeoutMinutes])), old ? { was: jobSeconds(lf(old), parseWorkflow(old), seconds), now: jobSeconds(lf(text), jobs, seconds), known: jobSeconds(lf(text), jobs, seconds, NaN) } : {});
        for (const j of near.near) says.push(`WARNING ${j.job} took about ${j.took} of its ${j.limit} minutes in full run ${last.id}`);
        for (const j of near.over) { bad++; says.push(sayOver(j, last.id, untimedOf(jobs.find((x) => x.name === j.job), seconds))); }
      }
    } catch (e) { says.push(`GitHub could not be read (${String(e.message).split('\n')[0].slice(0, 160)}): everything since origin/main`); from = 'origin/main'; left.clear(); }
  }
  const d = theDiff(from);
  const sources = guardSources(ROOT);
  const touched = new Set(touchedFor(d.files, sources, readHarness(ROOT, sources)).keys());
  const pins = pinPlan(text, { extra: generatorChecks() });
  if (pins.errors.length) throw new Error(pins.errors.join('; '));
  const twins = new Set(stillShows(d.files, [...touched], sources).map(([g]) => g));
  const plan = planOf(text, { touched, seconds, pins: pins.run, twins, left: [...left], lists: new Set([...listsChanged(d.files, sources), ...chainRead(d.files, sources)]), text: isText, exists: (g) => existsSync(join(ROOT, g)) });
  return { head: d.head, dirty: !!d.dirty, from: d.sha, files: d.files.length, whole: !named, plan, says, bad };
}

async function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  if (argv.includes('--measure')) return measure(argv.slice(argv.indexOf('--measure') + 1));
  const at = (f) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : null);
  if (argv.includes('--remote')) return remote(at('--base'));
  const jobs = Number(at('--jobs')) || Math.min(6, Math.max(2, Math.floor(availableParallelism() / 2)));
  const [, k, n] = /^--shard=(\d+)\/(\d+)$/.exec(argv.find((x) => x.startsWith('--shard=')) || '--shard=1/1') || [];
  if (!k || +k < 1 || +k > +n) { console.error('before-release: want --shard=K/N with 1 <= K <= N'); return 2; }
  let p;
  try { p = at('--with') ? JSON.parse(readFileSync(at('--with'), 'utf8')) : makePlan(at('--base')); } catch (e) { console.error(`  HARNESS  ${e.message}`); return 2; }
  const whole = p.plan;
  if (at('--with') && p.head !== git(ROOT, ['rev-parse', 'HEAD'])) { console.error('  HARNESS  that plan is another commit\'s'); return 2; }
  for (const l of p.says) console.log(`before-release: ${l}`);
  if (at('--plan')) {
    const m = machinesFor(whole);
    writeFileSync(at('--plan'), JSON.stringify({ ...p, says: [], bad: 0 }));
    console.log(`before-release: ${p.files} changed file(s) since ${p.from.slice(0, 9)}; ${whole.length} checks (${whole.filter((r) => r.proof).length} of them proofs), ${Math.round(whole.reduce((a, r) => a + r.s, 0) / 60)} machine-minutes, on ${m} machines`);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `machines=${JSON.stringify(Array.from({ length: m }, (_, i) => i + 1))}\ncount=${m}\n`);
    return p.bad ? 1 : 0;
  }
  const mine = shardOf(whole, +k, +n), minutes = Number(at('--minutes')) || (mine.some((r) => r.need === 'parts') ? WORLD_MINUTES : MINUTES);
  const cannot = mine.filter((r) => r.need && !met(r.need));
  const fit = mine.filter((r) => !cannot.includes(r));
  const room = fitsIn(fit, jobs, minutes);
  const order = room === fit.length ? mixed(fit, jobs) : fit;
  const plan = [...order.filter((r) => JOINED.test(r.cmd)), ...order.filter((r) => !JOINED.test(r.cmd))];   // its proof reads the world it leaves
  console.log(`before-release: ${p.files} changed file(s) since ${p.from.slice(0, 9)}; ${whole.length} checks to ask (${whole.filter((r) => r.proof).length} of them proofs), ${plan.length} for this machine (${k}/${n}); about ${room} fit in ${minutes} min, ${jobs} at a time`);
  if (p.dirty) console.log('before-release: UNCOMMITTED changes here are NOT looked at: the slots hold the commit');
  if (cannot.length) console.log(`before-release: NOT JUDGED here, this machine lacks what they need:\n${cannot.map((r) => `  ${r.need}  ${r.cmd}`).join('\n')}`);
  if (argv.includes('--list')) {
    plan.forEach((r, i) => console.log(`  ${i < room ? 'run ' : 'late'}  ${String(r.s).padStart(5)} s  ${r.cmd}   (${r.why})`));
    return p.bad ? 1 : 0;
  }
  const t0 = Date.now();
  const dirs = Array.from({ length: jobs }, (_, i) => slotClone(ROOT, p.head, i + 1));
  console.log(`before-release: ${jobs} clones ready in ${Math.round((Date.now() - t0) / 1000)} s`);
  let done = 0;
  const results = await play(plan, { jobs, minutes: minutes - (Date.now() - t0) / 60000, dirs, run: runOne, needs: needsFor, onDone: (r) => {
    done++;
    if (r.notRun || r.status === 0) { if (!r.notRun && done % 50 === 0) console.log(`  ${done} of ${plan.length} done, ${Math.round((Date.now() - t0) / 60000)} min`); return; }
    if (r.timedOut) { console.log(`  NOT JUDGED  ${r.cmd}  (stopped at ${Math.round(r.ms / 1000)} s), its last lines:\n${String(r.out || '').trim().split('\n').slice(-4).map((l) => `       ${l.slice(0, 220)}`).join('\n')}`); return; }
    /* a proof's red line can stand far above its last ones; a crash says what threw in its last thirty */
    const lines = r.out.trim().split('\n');
    const say = lines.filter((l) => /✗|ESCAPED|HARNESS|MISSED|\bMISS\b|FAIL|stayed GREEN|NOT caught|Error:/.test(l) && !/^\s*(?:caught|ok)\b|✓/.test(l)).slice(0, 8);
    console.log(`\n  RED  ${r.cmd}  (exit ${r.status}, ${Math.round(r.ms / 1000)} s, ${r.why})\n${[...say, ...lines.slice(/^Node\.js v/.test(lines.at(-1)) ? -30 : -4)].map((l) => `       ${l.slice(0, 220)}`).join('\n')}`);
  } });
  const v = verdictOf(results);
  const never = results.filter((r) => r.notRun);
  if (never.length) console.log(`\nNOT JUDGED, the ${minutes} minutes were up (the next look asks them):\n${never.map((r) => `  ${String(r.s).padStart(5)} s  ${r.cmd}`).join('\n')}`);
  console.log(`\nbefore-release: ${v.green} green, ${v.red.length} red, ${v.unjudged.length} not judged of ${results.length}, ${Math.round((Date.now() - t0) / 60000)} min`);
  for (const r of v.red) console.log(`  RED  ${r.cmd}`);
  for (const r of v.wait) console.log(`  RED AS EXPECTED until the release is live, not counted  ${r.cmd}: ${EXPECTED[r.cmd]}`);
  console.log(sayLeft([...v.left, ...cannot.map((r) => r.cmd)], p.whole, tookIn(results)));
  return v.exit || (cannot.length ? 3 : 0) || (p.bad ? 1 : 0);
}

// ── --remote and --measure: gh, by its REST calls alone ────────────────────
/* A log holds colors. GitHub's own gh prints one only when told it may, and an older gh knows no such flag: asked again with it (52419900649 read no
   log at all, so it started over from the last full run). */
export const COLORS = '--allow-escape-sequences';
export function ghApi(args, spawn = spawnSync) {
  const ask = (a) => spawn(process.env.HR_GH || 'gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1e9 });
  let r = ask(args);
  if (r.status !== 0 && (r.stderr || '').includes(COLORS)) r = ask([...args, COLORS]);
  if (r.status !== 0) throw new Error(`gh api ${args[0]}: ${(r.stderr || r.error?.message || '').trim().split('\n')[0]}`);
  return r.stdout;
}
function remote(base) {
  const branch = git(ROOT, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const head = git(ROOT, ['rev-parse', 'HEAD']);
  const there = branch === 'HEAD' ? '' : git(ROOT, ['ls-remote', 'origin', `refs/heads/${branch}`]).split(/\s+/)[0];
  if (there !== head) { console.error(`before-release --remote: push ${branch} first: GitHub runs what origin holds (${there ? there.slice(0, 9) : 'nothing'}), and HEAD is ${head.slice(0, 9)}`); return 2; }
  const args = ['-X', 'POST', `repos/${REPO}/actions/workflows/lane-tests.yml/dispatches`, '-f', `ref=${branch}`, '-f', 'inputs[before_release]=yes'];
  if (base) args.push('-f', `inputs[base]=${base.replace(/^origin\//, '')}`);
  ghApi(args);
  console.log(`before-release --remote: started for ${branch} at ${head.slice(0, 9)}: up to an hour, less when little changed since the last run. Green, it opens the full run of this commit. Its reds: https://github.com/${REPO}/actions/workflows/lane-tests.yml`);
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
          node tests/sheets.mjs
          node tools/mutant-gate.mjs node tests/sheets.mjs --selftest
          node tests/brief.mjs
          node tools/mutant-gate.mjs node tests/brief.mjs --selftest
          node tests/slow.mjs
          node tests/lineup-v4.mjs --joined=3 --keep-world
`;
async function selftest() {
  const fails = [];
  const ok = (c, m) => { console.log(`  ${c ? 'ok      ' : 'FAILED  '} ${m}`); if (!c) fails.push(m); };
  const tmp = mkdtempSync(join(tmpdir(), 'hr-before-release-test-'));
  const opts = { touched: new Set(['tests/page.mjs', 'tests/race.mjs', 'tests/walk.mjs', 'tests/small.mjs']), seconds: { 'node tests/page.mjs --mutate': 300, 'node tests/page.mjs': 40, 'node tests/race.mjs': 90 }, pins: [{ cmd: 'node tools/gen-a.mjs --check' }], twins: new Set(['tests/page.mjs']) };
  const OWED = ['node tests/far.mjs', 'node tests/gone.mjs --mutate', 'node tests/race.mjs --mutate', 'node tests/page.mjs --mutate --still-shows'];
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
      const world = impl.planOf(FIXTURE, { ...opts, touched: new Set(['tests/lineup-v4.mjs']), left: [], seconds: { 'node tests/lineup-v4.mjs --measure --shard=1/3': 20, 'node tests/lineup-v4.mjs --measure --shard=2/3': 40 } }).filter((r) => r.guard === 'tests/lineup-v4.mjs').map((r) => `${r.cmd} ${r.s} ${r.need}`);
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
      await impl.play([{ cmd: 'node a', need: 'pg17', s: 1 }, { cmd: 'node b', need: 'pg17', s: 1 }, { cmd: 'node c', s: 1 }, { cmd: 'node tests/perf-budget.mjs', s: 1 }, { cmd: 'node tests/mutant-control.mjs', s: 1 }, { cmd: 'node d', s: 1 }], { jobs: 2, minutes: 1, dirs, needs: impl.needsFor, run: async (r) => {
        on.add(r);
        if ([...on].filter((x) => x.need).length > 1) beside.pg++;
        if (on.size > 1 && [...on].some((x) => /perf-budget|mutant-control/.test(x.cmd))) beside.timed++;
        await new Promise((f) => { setTimeout(f, 5); });
        on.delete(r);
        return { status: 0, ms: 1 };
      } });
      const log = ['2026-12-24T10:00:00.0000000Z ##[group]Run node tests/a.mjs', '2026-12-24T10:00:00.1000000Z node tests/a.mjs', '2026-12-24T10:00:00.1000000Z node tests/b.mjs', '2026-12-24T10:00:00.1000000Z node tools/mutant-gate.mjs node tests/a.mjs --mutate',
        '2026-12-24T10:00:00.2000000Z shell: bash', '2026-12-24T10:00:20.0000000Z mutant-gate: RUN   node tests/a.mjs --mutate — touched', '2026-12-24T10:01:20.0000000Z ##[group]Run actions/upload'].join('\n');
      const s = impl.secondsIn(log);
      const owed = impl.planOf(FIXTURE, { ...opts, touched: new Set([...opts.touched, 'tests/hunt-core/danger.mjs']), left: OWED, exists: (g) => g !== 'tests/gone.mjs' });
      const has = (c) => owed.find((r) => r.cmd === c);
      /* six files' worth of history: a look at B, a full run at B after it that went red, and a nightly at A */
      const T = (h) => `2026-12-28T${h}:00:00Z`;
      const J = (name, conclusion, steps = []) => ({ id: name, name, conclusion, steps, started_at: T('10'), completed_at: T('11') });
      const logs = { 'before (1)': `x ${sayLeft(['node tests/a.mjs'], true)}`, 'before (2)': `x ${sayLeft([], true)}`, half: `x ${sayLeft([], false)}`, timed: `x ${sayLeft([], true, { 'node tests/a.mjs': 90 })}`, dead: 'the machine died' };
      const machines = (...l) => [J('plan', 'success'), ...l.map((x, i) => ({ ...J(`before (${i + 1})`, 'success'), id: x }))];
      const lookLeft = (...l) => impl.leftOfLook(machines(...l), (id) => logs[id]);
      const many = (n, s) => Array.from({ length: n }, (_, i) => ({ cmd: `m${i}`, s }));
      const STEPS = [{ job: 'a', name: 'One', run: ['node tests/one.mjs', 'node tools/mutant-gate.mjs node tests/one.mjs --mutate'] }, { job: 'a', name: 'Two', run: ['node tests/two.mjs'] }, { job: 'b', name: 'Moved', run: ['node tests/moved.mjs'] }];
      const sweep = impl.leftOfSweep([J('a', 'cancelled', [{ name: 'One', conclusion: 'failure' }, { name: 'Two', conclusion: null }, { name: 'Post Run', conclusion: null }]), ...Array.from({ length: 9 }, (_, i) => J(`g${i}`, 'success')), J('gate', 'failure')], STEPS);
      const renamed = impl.leftOfSweep([J('a', 'failure', [{ name: 'Old name', conclusion: 'failure' }]), J('b', 'success')], STEPS);
      const moved = (sha) => ({ A: 40, B: 5 })[sha] ?? null;
      const run = (id, sha, kind, at, end, left) => ({ id, sha, kind, at: T(at), end: T(end), left: () => left });
      const start = (...l) => impl.startAt(l, { moved });
      const both = start(run(1, 'A', 'sweep', '01', '03', ['x']), run(2, 'B', 'look', '04', '05', []), run(3, 'B', 'sweep', '06', '08', ['red']), run(4, 'C', 'look', '09', '10', []));
      const after = start(run(3, 'B', 'sweep', '06', '08', ['red']), run(5, 'B', 'look', '09', '10', ['still']));
      const unread = start(run(1, 'A', 'sweep', '01', '03', ['x']), run(2, 'B', 'look', '04', '05', null));
      const hist = (night) => impl.judgedRuns({ steps: STEPS, nightJobs: new Set(['n1']), log: () => '', get: (q) => (/\/jobs/.test(q) ? { total_count: 3, jobs: [J('a', 'success'), J('b', 'success'), J('n1', night)] }
        : { workflow_runs: /event=push/.test(q) ? [{ id: 9, head_sha: 'B', head_branch: 'release/v1', event: 'push', status: 'completed', created_at: T('01'), updated_at: T('02'), head_repository: { full_name: REPO } }] : [] }) }).runs[0]?.left();
      const lim = impl.nearLimits([J('full', 'success'), J('eased', 'cancelled'), J('close', 'success'), J('fine', 'success'), J('cut', 'cancelled'), J('guess', 'cancelled')], new Map([['full', 60], ['eased', 62], ['close', 70], ['fine', 120], ['cut', 75], ['guess', 75]]), { was: new Map([['eased', 100], ['cut', 100], ['guess', 100]]), now: new Map([['eased', 50], ['cut', 300], ['guess', 300]]), known: new Map([['cut', 1800], ['guess', NaN]]) });
      const over = { job: 'pg17', took: 39, limit: 30 };
      const guessed = impl.untimedOf({ steps: [{ name: 'Install it', run: ['npm ci'] }, { name: 'Races', run: ['node tests/old.mjs', 'node tools/mutant-gate.mjs node tests/new.mjs'] }] }, { 'node tests/old.mjs': 9 });
      const live = impl.verdictOf([{ status: 1, cmd: 'node tests/live-hash-drift.mjs' }, { status: 0, cmd: 'x' }]);
      const wide = new Set(impl.planOf(FIXTURE, { ...opts, lists: new Set(['tests/sheets.mjs']), text: (g) => /brief|slow|lineup/.test(g), seconds: { ...opts.seconds, 'node tests/slow.mjs': 31 } }).map((r) => r.cmd));
      const census = (files) => impl.chainRead(files, new Map([...['ledger-rollup', 'cut-sweep'].map((t) => [`tests/${t}.mjs`, readFileSync(join(ROOT, 'tests', `${t}.mjs`), 'utf8')]), ['tests/page.mjs', 'x']]));
      const picked = impl.listsChanged(['src/styles/early.css'], new Map([['tests/breakpoint-guard.mjs', readFileSync(join(ROOT, 'tests', 'breakpoint-guard.mjs'), 'utf8')],
        ['tests/token.mjs', "readdirSync(join(ROOT, 'src', 'core'))"], ['tests/blind.mjs', 'readdirSync(dir)'], ['tests/names.mjs', "read('src/styles')"]]));
      return [
        [cmds.includes('node tests/page.mjs') && cmds.includes('node tests/page.mjs --mutate') && cmds.includes('node tests/small.mjs --selftest'), 'a touched test runs plain AND as its proof, each a command of its own, in a page job too'],
        [!cmds.includes('node tests/far.mjs') && cmds.includes('node tools/gen-a.mjs --check'), 'a test the branch does not touch stays out; a pin always runs'],
        [has('node tests/far.mjs') && !has('node tests/gone.mjs --mutate') && has('node tests/race.mjs --mutate')?.need === 'pg17' && has('node tests/page.mjs --mutate --still-shows'), 'what the last run left is asked whether or not it was touched, on a machine that can, and never a test that is gone'],
        [wide.has('node tests/sheets.mjs') && !wide.has('node tests/sheets.mjs --selftest') && !cmds.includes('node tests/sheets.mjs'), 'a test that lists a changed folder is asked plain'],
        [wide.has('node tests/brief.mjs') && !wide.has('node tests/brief.mjs --selftest') && !wide.has('node tests/slow.mjs') && !wide.has('node tests/lineup-v4.mjs --joined=3 --keep-world'), 'a short text check is always asked plain; a long one, and the nightly\'s, only when touched'],
        [census(['supabase/migrations/3592-account-quests.sql']).includes('tests/ledger-rollup.mjs') && census(['supabase/migrations/3592-account-quests.sql']).includes('tests/cut-sweep.mjs') && !census(['src/x.js', 'supabase/migrations/README.md']).length, 'BY THE REAL FILES: a new server file asks every test that replays them, the two the full run went red on among them'],
        [picked.has('tests/breakpoint-guard.mjs') && !picked.has('tests/token.mjs') && picked.has('tests/blind.mjs') && !picked.has('tests/names.mjs'), 'BY THE REAL FILE: a new @media size in src/styles/early.css asks tests/breakpoint-guard.mjs, which never names it'],
        [has('node tests/hunt-core/danger.mjs')?.proof === true, 'a touched file of hunt-core plays alone, though smoke.yml names only its runner'],
        [lookLeft('before (1)', 'before (2)')?.join() === 'node tests/a.mjs' && lookLeft('before (1)', 'dead') === null && lookLeft('half') === null, 'a look left what its machines said; one that died, or asked less than the whole, starts nothing'],
        [sweep?.join('|') === 'node tests/one.mjs|node tests/one.mjs --mutate|node tests/two.mjs' && renamed?.length === 3, 'a full run left every command of a red step and of one it never reached; a red step under a name that is gone is its whole job'],
        [both?.sha === 'B' && both.left.join() === 'red' && after?.left.join() === 'still' && unread?.sha === 'A' && start(run(4, 'C', 'look', '09', '10', [])) === null, 'it starts at the nearest judged commit below HEAD, with the reds of the full run a green look came before, and only what a later look left'],
        [Array.isArray(hist('success')) && hist('skipped') === null, 'a release\'s run starts a look only when it was a full sweep: the jobs that wait for one ran'],
        [lim.over.map((r) => r.job).sort().join() === 'full,guess' && lim.near.map((r) => r.job).join() === 'close', 'a job that took its whole limit is red and one near it is named, and work moved out of it counts, by its own time where all of it is timed'],
        [guessed.join() === 'node tests/new.mjs' && /GUESSED at 39 of its 30.*node tests\/new\.mjs/.test(impl.sayOver(over, 7, guessed)) && /^RED pg17 took about 39/.test(impl.sayOver(over, 7, [])), 'a job over its limit only by tests nobody has timed is red as a guess, and names them, never as minutes it took'],
        [live.exit === 0 && live.wait.length === 1 && live.left.length === 1 && impl.verdictOf([{ status: 2, cmd: 'node tests/live-hash-drift.mjs' }]).exit === 1, 'the live-hash list is red as expected: said, owed, not counted'],
        [impl.machinesFor([{ s: 60 }]) === MACHINES.least && impl.machinesFor(many(60, 600)) > 5 && impl.machinesFor(many(9000, 600)) === MACHINES.most && impl.machinesFor([{ s: 1e7 }]) === MACHINES.least, 'as many machines as the work needs, within bounds'],
        [impl.ghApi(['x/logs'], (c, a) => (a.includes(COLORS) ? { status: 0, stdout: 'log' } : { status: 1, stderr: `pass ${COLORS} to output it` })) === 'log', 'a log with colors in it is read all the same'],
        [impl.minutesFor(many(12, 600), 3, () => ({ kind: 'db', weight: 1 })) === impl.minutesFor(many(12, 600), 3) * 1.5 && impl.minutesFor(many(2, 600), 3, () => ({ kind: 'plain', weight: Infinity })) === 20, 'two database tests at once, not three, and what needs the machine to itself is counted alone'],
        [impl.tookOfLook(machines('timed'), (id) => logs[id])['node tests/a.mjs'] === 90 && impl.leftIn(logs.timed).left.length === 0 && JSON.stringify(impl.tookIn([{ cmd: 'a', s: 5, ms: 9000, status: 0 }, { cmd: 'e', s: 5, ms: 9000, status: 1 }, { cmd: 'b', s: 5, ms: 9000, timedOut: true }, { cmd: 'c', s: 50, ms: 9000, timedOut: true }, { cmd: 'd', notRun: true }])) === '{"a":9,"b":18}', 'a look says what each check took'],
        [impl.mixed([1, 2, 3, 4, 5, 6], 3).join() === '6,1,2,5,3,4', 'with room for all, the longest starts first'],
        [p.every((r, i) => !i || p[i - 1].s <= r.s) && p.at(-1).cmd === 'node tests/page.mjs --mutate', 'the quickest first'],
        [cmds.includes('node tests/page.mjs --mutate --still-shows') && !cmds.includes('node tests/small.mjs --mutate --still-shows'), 'a long page proof has its layout-faults twin before it'],
        [parts.flat().length === p.length && new Set(parts.flat()).size === p.length && parts.every((x, i) => x.every((r) => !r.need || SPECIAL[r.need] === i + 1)) && p.filter((r) => r.need).map((r) => `${r.need} ${r.cmd}`).sort().join() === 'node26 node tests/walk.mjs,pg17 node tests/race.mjs', 'every check is on exactly one machine, PostgreSQL 17\'s on machine 1 and Node 26\'s on machine 2'],
        [world.join('|') === 'node tests/lineup-v4.mjs --joined=3 --keep-world 60 parts' && impl.shardOf([{ s: 30, cmd: 'd' }, { s: 50, cmd: 'b' }, { s: 50, cmd: 'c' }, { s: 60, cmd: 'w' }], 1, 2, (r) => ({ weight: r.cmd === 'w' ? 9 : 1 })).length === 1, 'a world cut in parts is measured by its judge alone, for what the parts take, and what fills a machine counts for all of it'],
        [impl.fitsIn([{ s: 40 }, { s: 40 }, { s: 40 }], 2, 1) === 2, 'what fits is counted over the slots'],
        [seen.every((x) => x === 'clean') && seen.length >= 2, 'a slot\'s file is clean at every start, whatever the one before planted or left'],
        [readFileSync(join(repo, 'a.txt'), 'utf8') === 'clean' && existsSync(join(repo, 'node_modules', 'kept')) && existsSync(join(dirs[0], 'node_modules', 'kept')), 'the repository itself is never written, and its packages are linked, not copied or cleaned away'],
        [beside.pg === 0 && beside.timed === 0, 'one PostgreSQL 17 test at a time, and nothing beside a test that measures speed'],
        [impl.batchesFor({ proof: true, s: 2422 }).HR_MUTANT_BATCHES === '4' && !Object.keys({ ...impl.batchesFor({ proof: true, s: 600 }), ...impl.batchesFor({ proof: false, s: 2422 }) }).length, 'a proof that fills a machine runs three at a time, as its own job does'],
        [v.red.length === 1 && v.unjudged.length >= 1 && v.exit === 1 && impl.verdictOf([{ status: 0 }, { notRun: true }]).exit === 3 && impl.verdictOf([{ status: null, timedOut: true }]).exit === 3 && impl.verdictOf([{ status: 0 }]).exit === 0, 'a red is exit 1 and the rest still runs; out of time or stopped is NOT JUDGED (3), never green'],
        [s['node tests/a.mjs'] === 10 && s['node tests/b.mjs'] === 10 && s['node tests/a.mjs --mutate'] === 60, 'a log gives a proof its own seconds, and two plain runs before it half each'],
      ];
    };
    const real = { chainRead, listsChanged, ghApi, judgedRuns, minutesFor, tookIn, leftIn, tookOfLook, leftOfLook, leftOfSweep, startAt, nearLimits, sayOver, untimedOf, machinesFor, mixed, planOf, shardOf, fitsIn, slotClone, play, verdictOf, secondsIn, tidy, needsFor, batchesFor };
    for (const [c, m] of await checks(real, 'real')) ok(c, m);
    const wf = readFileSync(join(ROOT, '.github', 'workflows', 'lane-tests.yml'), 'utf8');
    ok(wf.includes(`if: \${{ matrix.machine == ${SPECIAL.pg17} }}`) && new RegExp(`if: \\$\\{\\{ matrix\\.machine == ${SPECIAL.node26} \\}\\}\\s+with:\\s+node-version: '26'`).test(wf), 'lane-tests.yml gives those two machines PostgreSQL 17 and Node 26');
    /* the shared database is found by the package-lock.json Node 20's npm leaves, as main saved it: restored before that npm, no machine had it (52556306245) */
    const npmFirst = (text) => text.split('./.github/actions/db-cache').slice(0, -1).every((part) => part.slice(part.lastIndexOf('actions/checkout@')).includes('./.github/actions/playwright-chromium') && !part.slice(part.lastIndexOf('actions/checkout@')).includes("node-version: '26'"));
    ok(wf.includes('./.github/actions/db-cache') && npmFirst(wf) && !npmFirst(wf.replaceAll('./.github/actions/playwright-chromium', '')), 'every machine asks for the shared database after Node 20 has installed');
    ok(wf.includes('machine: ${{ fromJSON(needs.plan.outputs.machines) }}') && wf.includes('--shard=${{ matrix.machine }}/${{ needs.plan.outputs.count }}') && wf.includes("name: ${{ inputs.base != '' && 'plan against a named base' || 'plan' }}") && !/rc" = 3/.test(wf), 'lane-tests.yml starts the machines the plan asks for, tells each how many, names a hand-made base, and is not green on what nobody judged');
    const broken = [
      ['the proofs are left out', { planOf: (t, o) => planOf(t, o).filter((r) => !r.proof) }],
      ['every test runs, touched or not', { planOf: (t, o) => planOf(t, { ...o, touched: new Set([...o.touched, 'tests/far.mjs']) }) }],
      ['a test that lists a changed folder is not asked (v0.3.58, breakpoint-guard)', { planOf: (t, o) => planOf(t, { ...o, lists: new Set() }) }],
      ['a test that replays the server files waits to be named (52673167539, ledger-rollup)', { chainRead: () => [] }],
      ['a folder counts only when the file is named', { listsChanged: (c, s) => new Set([...s].filter(([, x]) => c.some((f) => x.includes(f))).map(([t]) => t)) }],
      ['a folder in pieces is not read', { listsChanged: (c, s) => listsChanged(c, new Map([...s].map(([t, x]) => [t, x.replace(/'src'\s*,\s*'styles'|'src'|'src\/styles'/g, "'art'")]))) }],
      ['a short text check waits to be touched', { planOf: (t, o) => planOf(t, { ...o, text: () => false }) }],
      ['the longest first', { planOf: (t, o) => planOf(t, o).reverse() }],
      ['no layout-faults twin', { planOf: (t, o) => planOf(t, { ...o, twins: new Set() }) }],
      ['what the last run left is not asked', { planOf: (t, o) => planOf(t, { ...o, left: [] }) }],
      ['a hunt-core file is dropped', { planOf: (t, o) => planOf(t, o).filter((r) => !/hunt-core/.test(r.cmd)) }],
      ['a dead machine left nothing', { leftOfLook: (j, l) => leftOfLook(j, (id) => (/LEFT/.test(l(id)) ? l(id) : sayLeft([], true))) }],
      ['only the red step\'s own name counts', { leftOfSweep: (j, st) => leftOfSweep(j.map((x) => ({ ...x, steps: x.steps.filter((y) => y.conclusion === 'failure') })), st) }],
      ['a green look hides the full run\'s reds', { startAt: (r, o) => startAt(r.filter((x) => x.kind === 'look' || !r.some((y) => y.kind === 'look' && y.sha === x.sha)), o) }],
      ['every release run is a full sweep', { judgedRuns: (o) => judgedRuns({ ...o, nightJobs: { has: () => true } }) }],
      ['a moved job is guessed at', { nearLimits: (j, l, o) => nearLimits(j, l, { ...o, known: new Map() }) }],
      ['a job at its limit passes', { nearLimits: (...a) => ({ ...nearLimits(...a), over: [] }) }],
      ['a guess is told as minutes the job took', { sayOver: (j, id) => sayOver(j, id) }],
      ['a test nobody timed is not named', { untimedOf: () => [] }],
      ['a log with colors is given up on', { ghApi: () => '' }],
      ['always two machines', { machinesFor: () => 2 }],
      ['three database tests at once are counted on', { minutesFor: (p, j) => minutesFor(p, j, () => ({ kind: 'plain', weight: 1 })) }],
      ['a look keeps its times to itself', { tookOfLook: () => ({}) }],
      ['a red run\'s short time counts', { tookIn: (l) => tookIn(l.map((x) => (x.status ? { ...x, status: 0 } : x))) }],
      ['the longest wait for the end', { mixed: (p) => p }],
      ['a check falls between the machines', { shardOf: (p, k, n) => shardOf(p, k, n).slice(1) }],
      ['the parts count as nothing', { planOf: (t, o) => planOf(t, { ...o, seconds: Object.fromEntries(Object.entries(o.seconds).filter(([c]) => !/--measure/.test(c))) }) }],
      ['a test that fills a machine counts once', { shardOf: (p, k, n) => shardOf(p, k, n, () => ({ weight: 1 })) }],
      ['PostgreSQL 17 on any machine', { shardOf: (p, k, n) => p.filter((r, i) => i % n === k - 1) }],
      ['what fits forgets the slots', { fitsIn: (p, s, m) => fitsIn(p, 1, m) }],
      ['a slot keeps the last plant', { tidy: () => {} }],
      ['the slots are the repository itself', { slotClone: () => repo, tidy: () => {} }],
      ['two tests on one PostgreSQL port', { needsFor: (r) => ({ ...needsFor(r), kind: 'plain' }) }],
      ['a speed test beside others', { needsFor: (r) => ({ ...needsFor(r), weight: 1 }) }],
      ['any red of the live-hash list is expected', { verdictOf: (l) => verdictOf(l.map((x) => (/live-hash/.test(x.cmd || '') ? { ...x, status: 1 } : x))) }],
      ['the longest proof runs one at a time', { batchesFor: () => ({}) }],
      ['a stopped command is green', { verdictOf: (r) => verdictOf(r.filter((x) => !x.timedOut && !x.notRun)) }],
      ['a proof\'s time goes to the plain run', { secondsIn: (l) => ({ 'node tests/a.mjs': secondsIn(l)['node tests/a.mjs'] + 60 }) }],
    ];
    for (const [i, [name, over]] of broken.entries()) {
      const r = await checks({ ...real, ...over }, `m${i}`);
      ok(r.some(([c]) => !c), `caught: ${name}`);
      writeFileSync(join(repo, 'a.txt'), 'clean');
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log(fails.length ? `before-release --selftest FAILED: ${fails.length}` : 'before-release --selftest: every touched check and all the last run left, once, in a clean clone; what was not judged is never green; every planted defect caught');
  return fails.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  /* never process.exit: it cuts what a pipe has not read yet, and the list is long */
  main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(`before-release: harness error: ${e.message}`); process.exitCode = 2; });
}
