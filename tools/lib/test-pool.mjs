// tools/lib/test-pool.mjs — A LANE'S TESTS, N AT A TIME, WITHOUT OVERSUBSCRIBING THE PC (lane/guards-for-parallel, 2026-12-07).
//
// tools/guards-for.local.mjs --run ran a lane's touched tests one at a time (spawnSync), and with six lanes on one PC a 25-test shortlist
// hit the 50-minute caps. This runs them `jobs` at a time (default min(4, cores/4): a quarter of the PC, so four lanes fit), by what each
// test needs:
//   browser  a test that drives Chromium (playwright, tests/_chrome.mjs): at most jobs/2 at once, each a browser and its renderers
//   db       a test that boots PGlite (the replayed chain in WASM, one core and a large heap each): at most jobs/2 at once
//   alone    a test that fans out over the PC's cores itself (cpus().length / availableParallelism workers), or one last seen writing inside
//            the repo (a sibling reading that file would read the plant): it runs with nothing beside it
//   plain    the rest
// What a test needs is read from its source and the static closure of its relative imports, and from what its last traced run did
// (tools/lib/test-verdicts.mjs profile: it started a browser, loaded PGlite, wrote inside the repo). The longest known run starts first.
// A test that outlives its budget is killed with every process under it (Chromium included: spawnSync's timeout killed only node).
//
//   node tools/lib/test-pool.mjs --selftest    the caps, the alone rule, jobs=1 in order, a red never stops the pool, the tree kill
//
// ci-step: client-guards | Test pool - guards-for's lanes run N at a time within their caps, a timed-out test dies with its children
// ci-run: node tools/mutant-gate.mjs node tools/lib/test-pool.mjs --selftest
import { spawn, spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';

export const defaultJobs = (cores = availableParallelism()) => Math.max(1, Math.min(4, Math.floor(cores / 4)));
export const capsFor = (jobs) => ({ browser: Math.max(1, Math.floor(jobs / 2)), db: Math.max(1, Math.floor(jobs / 2)) });

// ── what a test needs ──────────────────────────────────────────────────────────────────────────────
const BROWSER = /from\s*['"]playwright(?:-core)?['"]|import\(\s*['"]playwright(?:-core)?['"]|_chrome\.mjs['"]|\bleaseBrowser\(|\bchromium\.launch/;
const DB = /@electric-sql\/pglite|pglite-template\.mjs|pglite-chain|\bbootReplay\(/;
const WIDE = /\bavailableParallelism\(\)|\bcpus\(\)\.length/;
const REL = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"?]+)(?:\?[^'"]*)?\1/g;
/** The test's own source and the relative imports below it that live in tests/ or tools/ (helpers launch browsers; src/ never does). */
export function helperClosure(test, root, read = (p) => readFileSync(p, 'utf8')) {
  const seen = new Map();
  const visit = (abs) => {
    if (seen.has(abs)) return;
    let text = '';
    try { text = read(abs); } catch { /* gone */ }
    seen.set(abs, text);
    for (const m of text.matchAll(REL)) {
      const next = resolve(dirname(abs), m[2]);
      const rel = relative(root, next).split(sep).join('/');
      if (/^(?:tests|tools)\//.test(rel) && /\.m?js$/.test(rel)) visit(next);
    }
  };
  visit(resolve(root, test));
  return seen;
}
/** { kind: 'browser' | 'db' | 'plain', alone: bool, why } from the closure's text and the profile's last run. */
export function needsOf(test, root, profile = {}, read) {
  const texts = [...helperClosure(test, root, read).values()].join('\n');
  const seen = profile[test] || {};
  const kind = seen.browser || BROWSER.test(texts) ? 'browser' : seen.db || DB.test(texts) ? 'db' : 'plain';
  const wide = WIDE.test(texts);
  const why = wide ? 'fans out over the cores itself' : seen.writesRepo ? `last run wrote inside the repo (${seen.writesRepo})` : '';
  return { kind, alone: Boolean(why), why, ms: Number(seen.ms) || null };
}

/** The order to start in: the alone tests first (each runs by itself, before the pool fills), then the longest known run first, the
    never-measured before the measured (they may be long). Pure. */
export function order(items) {
  const rank = (it) => [it.alone ? 0 : 1, it.ms == null ? 0 : 1, -(it.ms || 0), it.name];
  return [...items].sort((a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
}

/** Whether `it` may start beside `running` (a list of started items). Pure. */
export function fits(it, running, { jobs, caps }) {
  if (running.some((r) => r.alone)) return false;
  if (it.alone) return running.length === 0;
  if (running.length >= jobs) return false;
  const cap = caps[it.kind];
  return cap == null || running.filter((r) => r.kind === it.kind).length < cap;
}

/**
 * Runs `items` (each { name, kind, alone, ms }) through `start(item) → Promise<result>`, at most `jobs` at once within `caps`, in
 * order(); `onDone(item, result)` as each ends. Resolves to Map(name → result). A failed item never stops the pool.
 */
export function runPool(items, { jobs, caps = capsFor(jobs), start, onDone = () => {}, byName = jobs === 1 }) {
  /* jobs=1 is the run before the pool: one at a time, in name order */
  const queue = byName ? [...items].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) : order(items);
  const running = [];
  const results = new Map();
  return new Promise((resolveAll) => {
    const pump = () => {
      for (let i = 0; i < queue.length && running.length < jobs;) {
        const it = queue[i];
        if (fits(it, running, { jobs, caps })) {
          queue.splice(i, 1);
          running.push(it);
          Promise.resolve().then(() => start(it)).catch((e) => ({ status: 1, out: String(e && e.stack || e), ms: 0 })).then((r) => {
            running.splice(running.indexOf(it), 1);
            results.set(it.name, r);
            onDone(it, r);
            pump();
          });
        } else if (it.alone) break;            // an alone test waits for the pool to drain; nothing jumps past it
        else i++;
      }
      if (!queue.length && !running.length) resolveAll(results);
    };
    pump();
  });
}

// ── one test as a process ──────────────────────────────────────────────────────────────────────────
/** Kills a process and every process under it (Windows: taskkill /T; elsewhere its process group). */
export function killTree(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  else { try { process.kill(-child.pid, 'SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch { /* gone */ } } }
}
const TAIL = 256 * 1024;
const live = new Set();
let hooked = false;
/** Runs `node <argv>` in `cwd` with `env`; resolves { status (null on a timeout), timedOut, ms, out (stdout then stderr, their tails) }. */
export function runNode(argv, { cwd, env, timeoutMs = 15 * 60000 } = {}) {
  if (!hooked) {
    hooked = true;
    /* Ctrl-C or a kill of guards-for takes its tests down with it, Chromium included */
    const down = () => { for (const c of live) killTree(c); };
    process.once('exit', down);
    for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(s, () => { down(); process.exit(130); });
  }
  return new Promise((done) => {
    const t0 = Date.now();
    const child = spawn(process.execPath, argv, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
    live.add(child);
    let out = '', err = '', timedOut = false;
    child.stdout.on('data', (d) => { out = (out + d).slice(-TAIL); });
    child.stderr.on('data', (d) => { err = (err + d).slice(-TAIL); });
    const timer = setTimeout(() => { timedOut = true; killTree(child); }, timeoutMs);
    child.on('error', (e) => { err += String(e.message); });
    child.on('close', (code) => {
      clearTimeout(timer);
      live.delete(child);
      done({ status: timedOut ? null : code, timedOut, ms: Date.now() - t0, out: `${out}${err}` });
    });
  });
}

// ── --selftest ─────────────────────────────────────────────────────────────────────────────────────
/* The pool against fake tests (each a timer), recording what ran beside what; then the real runner's tree kill. */
async function simulate(items, opts, impl) {
  const log = [];
  const running = new Set();
  const peak = { all: 0, browser: 0, db: 0, aloneBeside: 0 };
  const results = await impl.runPool(items, { ...opts, start: (it) => new Promise((r) => {
    running.add(it);
    log.push(it.name);
    peak.all = Math.max(peak.all, running.size);
    for (const k of ['browser', 'db']) peak[k] = Math.max(peak[k], [...running].filter((x) => x.kind === k).length);
    if ([...running].some((x) => x.alone) && running.size > 1) peak.aloneBeside++;
    setTimeout(() => { running.delete(it); r({ status: it.red ? 1 : 0, ms: it.dur }); }, it.dur);
  }) });
  return { log, peak, results };
}

async function selftest() {
  const fails = [];
  const ok = (c, m) => { console.log(`  ${c ? 'ok      ' : 'FAILED  '} ${m}`); if (!c) fails.push(m); };
  const mk = (name, kind = 'plain', dur = 5, extra = {}) => ({ name, kind, alone: false, ms: dur, dur, ...extra });
  const MIX = [mk('b1', 'browser', 8), mk('b2', 'browser', 8), mk('b3', 'browser', 8), mk('d1', 'db', 8), mk('d2', 'db', 8), mk('d3', 'db', 8),
    mk('p1'), mk('p2'), mk('p3'), mk('p4'), mk('w1', 'plain', 6, { alone: true, red: true }), mk('w2', 'db', 6, { alone: true })];
  const checks = async (impl) => {
    const four = await simulate(MIX, { jobs: 4, caps: impl.capsFor(4) }, impl);
    const one = await simulate([mk('a', 'plain', 1), mk('b', 'browser', 2), mk('c', 'db', 3)].map((x, i) => ({ ...x, name: `z${i}${x.name}` })), { jobs: 1, caps: impl.capsFor(1) }, impl);
    const lpt = await simulate([mk('s1', 'plain', 2), mk('s2', 'plain', 2), mk('long', 'plain', 9), mk('new', 'plain', 4, { ms: null })], { jobs: 2, caps: impl.capsFor(2) }, impl);
    return [
      [four.peak.all <= 4 && four.peak.all >= 3, `at most jobs (4) at once, and the pool fills (peak ${four.peak.all})`],
      [four.peak.browser <= 2 && four.peak.db <= 2, `at most jobs/2 browsers and jobs/2 PGlite boots at once (peaks ${four.peak.browser}, ${four.peak.db})`],
      [four.peak.aloneBeside === 0 && four.log.slice(0, 2).sort().join() === 'w1,w2', 'an alone test (fans out over the cores, or wrote in the repo) runs with nothing beside it, first'],
      [four.results.size === MIX.length && four.results.get('w1')?.status === 1, 'every test runs once and a red never stops the pool'],
      [one.log.join() === 'z0a,z1b,z2c' && one.peak.all === 1, 'jobs=1 is the old run: one at a time, in name order'],
      [lpt.log[0] === 'new' && lpt.log[1] === 'long', 'the never-measured start first, then the longest known run'],
      [impl.defaultJobs(20) === 4 && impl.defaultJobs(8) === 2 && impl.defaultJobs(2) === 1 && impl.defaultJobs(64) === 4, 'the default is min(4, cores/4), at least 1'],
    ];
  };
  const real = { runPool, capsFor, defaultJobs };
  for (const [c, m] of await checks(real)) ok(c, m);
  /* the needs, read from source */
  const SRC = new Map([['/r/tests/page.mjs', "import { leaseBrowser } from './_x.mjs';\n"], ['/r/tests/_x.mjs', "import { chromium } from 'playwright';\n"],
    ['/r/tests/db.mjs', "import { boot } from '../tools/boot.mjs';\n"], ['/r/tools/boot.mjs', "import { PGlite } from '@electric-sql/pglite';\n"],
    ['/r/tests/fan.mjs', "const W = Math.min(8, cpus().length);\n"], ['/r/tests/plain.mjs', "import { x } from '../src/core/x.js';\n"], ['/r/src/core/x.js', "import 'playwright';\n"]]);
  const rd = (p) => { const k = p.split(sep).join('/').replace(/^[A-Za-z]:/, ''); if (!SRC.has(k)) throw new Error('none'); return SRC.get(k); };
  const R = resolve('/r');
  ok(needsOf('tests/page.mjs', R, {}, rd).kind === 'browser', 'a test whose helper imports playwright is a browser test');
  ok(needsOf('tests/db.mjs', R, {}, rd).kind === 'db', 'a test whose tool boots PGlite is a db test');
  ok(needsOf('tests/fan.mjs', R, {}, rd).alone, 'a test sizing workers by cpus() runs alone');
  ok(needsOf('tests/plain.mjs', R, {}, rd).kind === 'plain', 'src/ is not read for needs (a module is never a browser)');
  ok(needsOf('tests/plain.mjs', R, { 'tests/plain.mjs': { browser: true, writesRepo: '@/src/x.js' } }, rd).kind === 'browser'
    && needsOf('tests/plain.mjs', R, { 'tests/plain.mjs': { writesRepo: '@/src/x.js' } }, rd).alone, 'the profile\'s last run adds what the source does not say');
  /* the tree kill: a test that started a grandchild and hangs; the budget ends both */
  const pidFile = join(process.env.TEMP || process.env.TMPDIR || '/tmp', `hr-pool-selftest-${process.pid}.txt`);
  const code = `const { spawn } = require('node:child_process'); const g = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });`
    + ` require('node:fs').writeFileSync(${JSON.stringify(pidFile)}, String(g.pid)); setInterval(() => {}, 1000);`;
  const t = await runNode(['-e', code], { cwd: process.cwd(), env: process.env, timeoutMs: 1500 });
  let gpid = 0;
  try { gpid = Number(readFileSync(pidFile, 'utf8')); } catch { /* never written */ }
  let alive = false;
  for (let i = 0; i < 20; i++) { try { process.kill(gpid, 0); alive = true; } catch { alive = false; break; } await new Promise((r) => setTimeout(r, 100)); }
  if (alive) try { process.kill(gpid); } catch { /* gone */ }
  ok(t.timedOut && t.status === null && gpid > 0 && !alive, 'a test past its budget is killed with the processes under it (the grandchild is gone)');
  const g = await runNode(['-e', 'console.log("out"); console.error("err"); process.exit(3)'], { cwd: process.cwd(), env: process.env });
  ok(g.status === 3 && !g.timedOut && /out\s*\nerr/.test(g.out), 'a test\'s exit code and its stdout then stderr come back');
  try { if (existsSync(pidFile)) (await import('node:fs')).unlinkSync(pidFile); } catch { /* best effort */ }
  /* mutants of the pool */
  for (const [label, impl] of [
    ['the caps are ignored', { ...real, capsFor: () => ({}) }],
    ['an alone test runs beside others', { ...real, runPool: (i, o) => runPool(i.map((x) => ({ ...x, alone: false })), o) }],
    ['jobs is ignored', { ...real, runPool: (i, o) => runPool(i, { ...o, jobs: 99 }) }],
    ['the longest known run does not start first', { ...real, runPool: (i, o) => runPool(i.map((x) => ({ ...x, ms: 1 })), o) }],
    ['a red stops the pool', { ...real, runPool: (i, o) => { let red = false;
      return runPool(i, { ...o, start: (it) => (red ? { skipped: true } : o.start(it).then((r) => { red ||= r.status !== 0; return r; })) })
        .then((all) => new Map([...all].filter(([, r]) => !r.skipped))); } }],
    ['jobs=1 runs by measured time, not in name order', { ...real, runPool: (i, o) => runPool(i, { ...o, byName: false }) }],
    ['the default is every core', { ...real, defaultJobs: (c) => c }],
  ]) {
    const missed = (await checks(impl)).every(([c]) => c);
    console.log(`  ${missed ? 'MISSED  ' : 'CAUGHT  '} mutant: ${label}`);
    if (missed) fails.push(`mutant missed: ${label}`);
  }
  console.log(fails.length ? `test-pool --selftest FAILED: ${fails.length}` : 'test-pool --selftest: the caps hold, alone runs alone, jobs=1 is the old order, a red never stops the pool, a timeout kills the tree, every mutant caught');
  return fails.length ? 1 : 0;
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) process.exitCode = await selftest();
  else console.log('usage: node tools/lib/test-pool.mjs --selftest   (the pool is used by tools/guards-for.local.mjs --run)');
}
