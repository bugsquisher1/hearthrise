// tools/lib/test-verdicts.mjs — A PLAIN TEST'S GREEN, REUSED ONLY WHILE EVERY BYTE IT READ IS THE SAME (lane/guards-for-parallel, 2026-12-07).
//
// tools/guards-for.local.mjs --run runs a lane's touched tests; a lane re-runs them after each fix, and lanes cut from one base run
// the same tests on the same files. A green is a function of what the test read, so it is kept with that list and reused while the list
// still reads the same. Tracing, not a declared list: tools/lib/read-trace.mjs records every file, listing, copy, program and socket the
// test and its node children touched (guards-for's own pick rule is lean by design, and a key built from it would miss an edit two imports
// below a named file).
//
//   THE KEY       sha256 of: this store's version and code (this file + read-trace.mjs); Node's version, platform and arch; the command;
//                 every HR_* switch but the mechanism's own (MECHANISM below); CI, NODE_ENV, TZ, PLAYWRIGHT_BROWSERS_PATH; the lockfile;
//                 and the UTC DATE (a test can read the clock: a green is never reused across a UTC midnight, and GitHub never reads this).
//   THE TRACE     each green is kept with every (kind, path) the run touched and the fingerprint it had when the run ended: a file's bytes,
//                 a listing's names, a tree's bytes, an installed package's name@version. A lookup reuses the newest green whose every
//                 fingerprint still holds; one changed byte anywhere in what it read is a run.
//   NEVER KEPT    a red, a timeout, a crash; a run that started a program this cannot see into (git, esbuild, a shell), opened a socket
//                 off this machine, wrote inside the repo, or read a file that changed while it ran; a run with no trace. Each is named.
//   SHARED        <git-common-dir>/hr-verdicts/tests/, beside tools/verdict-cache.mjs's lane-done verdicts: every worktree on the machine.
//   OFF           --no-cache (run everything, still keep fresh greens); HR_VERDICT_CACHE=0 (no lookup, no keep, no tracing at all).
//
//   node tools/lib/test-verdicts.mjs --selftest    planted stale-cache cases, each must re-run; the never-kept arms; the key's inputs
//
// ci-step: client-guards | Test verdicts - a reused green holds only while every byte the test read holds (guards-for's cache)
// ci-run: node tools/mutant-gate.mjs node tools/lib/test-verdicts.mjs --selftest
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, writeFileSync, renameSync, unlinkSync, rmSync, mkdtempSync, realpathSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cacheDir as verdictDir } from '../verdict-cache.mjs';
import { sha, TRACE_ENV, HOOKS_OK } from './read-trace.mjs';
import { isMain } from '../../tests/_is-main.mjs';

export const STORE_VERSION = 1;
const HERE = dirname(fileURLToPath(import.meta.url));
/* RETENTION: a key holds one UTC day, so yesterday's files can never answer; they are swept on the next keep after 26 h. A key keeps
   its 2 newest greens (a lane flipping between two states of a file). Measured 2026-12-07: ~160 bytes a file read, 3 KB (17 reads) to
   175 KB (1,109 reads) a green; a src/shell lane's 24 greens were 2.0 MB. A day of six lanes is tens of MB, gone the next day. */
const KEEP = 2;
const MAX_AGE_MS = 26 * 3600 * 1000;
/* HR_* switches that change how a run is made, never what it answers */
export const MECHANISM = /^HR_(?:VERDICT_CACHE|READ_TRACE|BROWSER_WS|LANE_BASE|LANE_DONE_LOCK|PGLITE_CACHE|GUARDS_FOR_)/;
const ENV_KEYS = ['CI', 'NODE_ENV', 'TZ', 'PLAYWRIGHT_BROWSERS_PATH'];

export const enabled = (env = process.env) => env.HR_VERDICT_CACHE !== '0';
export const storeDir = (root) => join(verdictDir(root), 'tests');
let CODE = null;
const code = () => (CODE ??= sha(['test-verdicts.mjs', 'read-trace.mjs'].map((f) => sha(readFileSync(join(HERE, f)))).join()));

/** The key a green is kept under. Pure but for the lockfile and this module's own bytes. */
export function verdictKey(argv, { root, env = process.env, now = Date.now() } = {}) {
  const h = createHash('sha256');
  h.update(`hr-test-verdict v${STORE_VERSION}\0${code()}\0${process.version}\0${process.platform}-${process.arch}\0${argv.join(' ')}\0`);
  h.update(`${new Date(now).toISOString().slice(0, 10)}\0`);
  for (const k of Object.keys(env).filter((n) => (n.startsWith('HR_') && !MECHANISM.test(n)) || ENV_KEYS.includes(n)).sort()) h.update(`${k}=${env[k]}\0`);
  let lock = 'none';
  try { lock = sha(readFileSync(join(root, 'package-lock.json'))); } catch { /* no lockfile is part of the key */ }
  h.update(`lock=${lock}\0`);
  return h.digest('hex').slice(0, 32);
}

// ── paths: the repo's as '@/<path>' (every worktree reads its own), the rest absolute ─────────────────────────────
const fold = process.platform === 'win32' ? (p) => p.toLowerCase() : (p) => p;
const under = (p, dir) => { const a = fold(p), d = fold(dir.endsWith(sep) ? dir : dir + sep); return a === fold(dir) || a.startsWith(d); };
const realOr = (p) => { try { return realpathSync.native(p); } catch { return p; } };
/** The directories whose contents are never a test's input: temp, the content-addressed caches, Node's own install. */
export function ignoredDirs(root, traceDir) {
  /* never one that holds the repo itself (a checkout under /tmp, the selftests' planted repos): that would ignore every read */
  return [...new Set([tmpdir(), realOr(tmpdir()), process.env.TEMP, process.env.TMP, traceDir, verdictDir(root), dirname(process.execPath)]
    .filter(Boolean).map((d) => resolve(d)))].filter((d) => !under(root, d));
}
const CACHE_SEGMENT = /[\\/]\.pglite-cache(?:[\\/]|$)/;
/** node_modules/<pkg>/… → the package's root (its identity is its package.json's name@version). */
export function packageRoot(abs) {
  const parts = abs.split(/[\\/]/);
  const i = parts.lastIndexOf('node_modules');
  if (i < 0 || i + 1 >= parts.length) return null;
  const n = parts[i + 1].startsWith('@') ? 2 : 1;
  return parts.length > i + n ? parts.slice(0, i + 1 + n).join(sep) : null;
}
export const toStored = (abs, root) => (under(abs, root) ? `@/${relative(root, abs).split(sep).join('/')}` : abs);
export const toAbs = (stored, root) => (stored.startsWith('@/') ? join(root, ...stored.slice(2).split('/')) : stored);

// ── fingerprints ──────────────────────────────────────────────────────────────────────────────
const SKIP_TREE = new Set(['node_modules', '.git']);
function treeHash(abs) {
  const h = createHash('sha256');
  const walk = (d, rel) => {
    let names;
    try { names = readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)); } catch { return; }
    for (const e of names) {
      if (SKIP_TREE.has(e.name)) continue;
      const p = join(d, e.name), r = `${rel}/${e.name}`;
      if (e.isDirectory()) { h.update(`D${r}\0`); walk(p, r); } else { let b = null; try { b = readFileSync(p); } catch { /* gone */ } h.update(`F${r}\0${b ? sha(b) : '-'}\0`); }
    }
  };
  try { if (!statSync(abs).isDirectory()) return fingerprint('f', abs); } catch { return 'missing'; }
  walk(abs, '');
  return h.digest('hex').slice(0, 32);
}
/** What a (kind, path) reads as now. f/s: the bytes (a directory is 'dir'); e: file|dir|missing; d: the names; r: the tree; p: name@version. */
export function fingerprint(kind, abs) {
  switch (kind) {
    case 'f': case 's':
      try { return sha(readFileSync(abs)); } catch (e) { return e.code === 'EISDIR' ? 'dir' : e.code === 'ENOENT' || e.code === 'ENOTDIR' ? 'missing' : `err:${e.code}`; }
    case 'e':
      try { return statSync(abs).isDirectory() ? 'dir' : 'file'; } catch { return 'missing'; }
    case 'd':
      try { return sha(readdirSync(abs, { withFileTypes: true }).map((d) => d.name + (d.isDirectory() ? '/' : '')).sort().join('\n')); }
      catch (e) { return e.code === 'ENOTDIR' ? 'notdir' : 'missing'; }
    case 'r': return treeHash(abs);
    case 'p':
      try { const j = JSON.parse(readFileSync(join(abs, 'package.json'), 'utf8')); return `${j.name}@${j.version}`; } catch { return 'missing'; }
    default: return `?${kind}`;
  }
}

// ── a finished run's trace → its reads, or why it cannot be kept ─────────────────────────────────────
/** Every line of every thread's trace file in `dir`. */
export function readTraceDir(dir) {
  const lines = [];
  let files = [];
  try { files = readdirSync(dir).filter((n) => n.endsWith('.trace')); } catch { /* none */ }
  for (const n of files) for (const l of readFileSync(join(dir, n), 'utf8').split('\n')) if (l) lines.push(l);
  return { lines, threads: files.length };
}

/* git's location queries read no content: where the common dir is decides where a cache lives, never a verdict */
const GIT_WHERE = /^rev-parse(?:\s+--(?:git-common-dir|git-dir|show-toplevel|path-format=\w+|absolute-git-dir|is-inside-work-tree))+$/;
/* programs that read nothing a verdict depends on: taskkill (Playwright closes Chromium on Windows with `taskkill /pid N /T /F`) */
const QUIET = /^"?(?:[^"]*[\\/])?taskkill(?:\.exe)?"?(?:\s|$)/i;

/**
 * A run's trace, judged: { reads: [[kind, stored, fp]], why: null | string, writes: [stored], browser: bool }. `fp(kind, abs)` reads the
 * tree as it is now (the run's end). `entry` is the test's own file (the trace must hold it: a preload that never ran traced nothing).
 */
export function judgeTrace({ lines, threads }, { root, traceDir, entry, fp = fingerprint, ignore = ignoredDirs(root, traceDir) }) {
  const skip = (abs) => ignore.some((d) => under(abs, d)) || CACHE_SEGMENT.test(abs);
  const reads = new Map();      // 'kind\tabs' → Set of read-time hashes
  const writes = new Set(), opaque = [], hosts = new Set();
  let browser = false;
  const cpu = new Map();        // pid → its CPU ms so far (the last tick is the most)
  for (const l of lines) {
    const [kind, a, b] = l.split('\t');
    if (kind === 'c') { cpu.set(b, Math.max(cpu.get(b) || 0, Number(a) || 0)); continue; }
    if (kind === 'x') {
      const cmd = `${a} ${b || ''}`.trim();
      const git = /^"?(?:[^"]*[\\/])?git(?:\.exe)?"?\s+(.*)$/i.exec(cmd);
      if (!(git && GIT_WHERE.test(git[1].trim())) && !QUIET.test(cmd)) opaque.push(cmd);
      continue;
    }
    if (kind === 'n') { hosts.add(a); continue; }
    if (kind === 'b') { browser = true; continue; }
    if (!a || skip(a)) continue;
    if (kind === 'w') { writes.add(a); continue; }
    let k = kind, p = a;
    const pkg = packageRoot(a);
    if (pkg) { k = 'p'; p = pkg; }
    const id = `${k}\t${p}`;
    if (!reads.has(id)) reads.set(id, new Set());
    if (b && k !== 'p') reads.get(id).add(b);
  }
  const cpuMs = [...cpu.values()].reduce((s, v) => s + v, 0);
  const out = { reads: [], why: null, writes: [...writes].map((w) => toStored(w, root)).sort(), browser, cpuMs };
  if (!threads) { out.why = 'no trace (the preload never ran)'; return out; }
  /* a program it cannot see into first: on a Node without module.registerHooks that line is the cause of the missing entry below */
  if (opaque.length) { out.why = `started ${opaque[0].slice(0, 80)}${opaque.length > 1 ? ` (+${opaque.length - 1} more)` : ''}: what it reads is not seen`; return out; }
  if (hosts.size) { out.why = `opened a socket to ${[...hosts][0]}`; return out; }
  if (entry && !reads.has(`f\t${resolve(root, entry)}`) && ![...reads.keys()].some((k) => fold(k) === fold(`f\t${resolve(root, entry)}`))) {
    out.why = `the trace never read ${entry} (incomplete)`; return out;
  }
  if (writes.size) { out.why = `wrote ${out.writes[0]}${writes.size > 1 ? ` (+${writes.size - 1} more)` : ''}`; return out; }
  for (const [id, seen] of reads) {
    const [k, abs] = id.split('\t');
    const now = fp(k, abs);
    /* moved while it ran: two different bytes read, or bytes read that are not the file's at the end (always by content) */
    const bytes = seen.size === 1 && (fp === fingerprint ? now : fingerprint('f', abs));
    if (seen.size > 1 || (bytes && !seen.has(bytes))) {
      out.why = `${toStored(abs, root)} changed while it ran`; out.reads = []; return out;
    }
    out.reads.push([k, toStored(abs, root), now]);
  }
  out.reads.sort((x, y) => (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : x[0] < y[0] ? -1 : 1));
  return out;
}

// ── the store ───────────────────────────────────────────────────────────────────────────────
const fileOf = (key, dir) => join(dir, `${key}.json`);
/** A memo of fingerprints for one guards-for run's lookups (the tree does not move between them). */
export const memoFp = () => { const m = new Map(); return (k, abs) => { const id = `${k}\t${abs}`; if (!m.has(id)) m.set(id, fingerprint(k, abs)); return m.get(id); }; };

/** The newest kept green for `key` whose every read still fingerprints the same here, or null. */
export function lookup(key, { root, dir = storeDir(root), fp = fingerprint, env = process.env } = {}) {
  if (!enabled(env)) return null;
  let doc;
  try { doc = JSON.parse(readFileSync(fileOf(key, dir), 'utf8')); } catch { return null; }
  for (const e of doc.entries || []) {
    if (e.status !== 0 || !Array.isArray(e.reads) || !e.reads.length) continue;
    if (e.reads.every(([k, p, f]) => fp(k, toAbs(p, root)) === f)) return { ...e, test: doc.test };
  }
  return null;
}

/** Keeps a GREEN with its reads (newest first, KEEP per key); a red or an unjudged run is never kept. Returns whether it kept it. */
export function record(key, { test, status, ms, reads, where }, { root, dir = storeDir(root), env = process.env, now = Date.now() } = {}) {
  if (!enabled(env) || status !== 0 || !Array.isArray(reads) || !reads.length) return false;
  mkdirSync(dir, { recursive: true });
  let doc = { test, entries: [] };
  try { doc = JSON.parse(readFileSync(fileOf(key, dir), 'utf8')); } catch { /* first */ }
  const same = (e) => e.reads.length === reads.length && e.reads.every((r, i) => r.join('\t') === reads[i].join('\t'));
  doc.entries = [{ status: 0, at: now, ms, where, reads }, ...(doc.entries || []).filter((e) => !same(e))].slice(0, KEEP);
  doc.test = test;
  const tmp = join(dir, `${key}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`);
  writeFileSync(tmp, JSON.stringify(doc));
  renameSync(tmp, fileOf(key, dir));
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    try { if (now - statSync(p).mtimeMs > MAX_AGE_MS && n !== 'profile.json') unlinkSync(p); } catch { /* best effort */ }
  }
  return true;
}

// ── the profile: what each test was last seen to need (the pool's hints; never a verdict) ───────────────────
export function readProfile(root, dir = storeDir(root)) {
  try { return JSON.parse(readFileSync(join(dir, 'profile.json'), 'utf8')); } catch { return {}; }
}
export function writeProfile(updates, root, dir = storeDir(root)) {
  if (!enabled() || !Object.keys(updates).length) return;
  mkdirSync(dir, { recursive: true });
  const doc = { ...readProfile(root, dir), ...updates };
  const tmp = join(dir, `profile.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(doc));
  renameSync(tmp, join(dir, 'profile.json'));
}

// ── --selftest: the stale-cache cases, planted in a throwaway repo ─────────────────────────────────────
/* Each planted test is tiny and real: it runs traced exactly as guards-for runs one, its trace is judged and its green kept; then ONE input
   changes and the kept green must not answer. The repo lives in a temp base, so the judge's ignore list here is the trace and scratch
   directories only (the real list ignores all of tmpdir). */
const PLANT = {
  'package-lock.json': '{}\n',
  'src/core/rule.js': 'export const LIMIT = 3;\n',
  'src/core/deep.js': "import { LIMIT } from './rule.js';\nexport const twice = LIMIT * 2;\n",
  'src/data/rows.json': '[1,2,3]\n',
  'src/data/more/a.js': 'export const a = 1;\n',
  'tests/t-import.mjs': "import { twice } from '../src/core/deep.js';\nif (twice !== 6) process.exit(1);\n",
  'tests/t-path.mjs': "import { readFileSync } from 'node:fs';\nif (JSON.parse(readFileSync(new URL('../src/data/rows.json', import.meta.url), 'utf8')).length !== 3) process.exit(1);\n",
  'tests/t-dir.mjs': "import { readdirSync } from 'node:fs';\nif (readdirSync(new URL('../src/data/more', import.meta.url)).length !== 1) process.exit(1);\n",
  'tests/t-tree.mjs': "import { cpSync, readdirSync } from 'node:fs';\nimport { join } from 'node:path';\nconst d = join(process.env.TV_SCRATCH, 'copy-' + process.pid);\n"
    + "cpSync(new URL('../src', import.meta.url), d, { recursive: true });\nif (!readdirSync(d).includes('core')) process.exit(1);\n",
  'tests/t-child.mjs': "import { spawnSync } from 'node:child_process';\nimport { fileURLToPath } from 'node:url';\n"
    + "const r = spawnSync(process.execPath, [fileURLToPath(new URL('./child.mjs', import.meta.url))], { env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } });\nprocess.exit(r.status);\n",
  'tests/child.mjs': "import { readFileSync } from 'node:fs';\nif (!readFileSync(new URL('../src/core/rule.js', import.meta.url), 'utf8').includes('3')) process.exit(1);\n",
  'tests/t-exists.mjs': "import { existsSync } from 'node:fs';\nif (existsSync(new URL('../src/data/flag.txt', import.meta.url))) process.exit(1);\n",
  'tests/t-git.mjs': "import { spawnSync } from 'node:child_process';\nspawnSync('git', ['--version']);\n",
  'tests/t-write.mjs': "import { writeFileSync } from 'node:fs';\nwriteFileSync(new URL('../src/data/out.txt', import.meta.url), 'x');\n",
  'tests/t-red.mjs': 'process.exit(1);\n',
  /* a worker pool's shape: a busy child working in chunks (a job, then the event loop), ended with kill() */
  'tests/t-killed.mjs': "import { spawn } from 'node:child_process';\n"
    + "const c = spawn(process.execPath, ['-e', 'const burn = () => { const t = Date.now(); while (Date.now() - t < 200); setImmediate(burn); }; burn();'], { stdio: 'ignore' });\n"
    + 'setTimeout(() => { c.kill(); }, 4000);\n',
  'tests/t-optional.mjs': "import { readFile } from 'node:fs/promises';\ntry { await readFile(new URL('../src/data/opt.json', import.meta.url)); process.exit(1); } catch { /* absent is the green */ }\n",
  /* reads rows.json, says so, and waits for the go: the selftest plays a sibling test that rewrote rows.json around that read */
  'tests/t-wait.mjs': "import { readFileSync, writeFileSync, existsSync } from 'node:fs';\nimport { join } from 'node:path';\n"
    + "readFileSync(new URL('../src/data/rows.json', import.meta.url));\nwriteFileSync(join(process.env.TV_SCRATCH, 'read'), '1');\n"
    + "const t = Date.now();\nwhile (!existsSync(join(process.env.TV_SCRATCH, 'go')) && Date.now() - t < 20000) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);\n",
};
/* the stale cases: [the test that keeps a green, the one input then changed, what the change says] */
const STALE = {
  import: ['tests/t-import.mjs', 'src/core/rule.js', 'export const LIMIT = 4;\n', 'a byte in an IMPORTED source two levels down (deep.js > rule.js)'],
  path: ['tests/t-path.mjs', 'src/data/rows.json', '[1,2,4]\n', 'a byte in a file read by a PATH string (no import)'],
  dir: ['tests/t-dir.mjs', 'src/data/more/b.js', '', 'a new file in a directory the test LISTED'],
  tree: ['tests/t-tree.mjs', 'src/data/more/a.js', 'export const a = 2;\n', 'a byte deep in a tree the test COPIED (cpSync src/)'],
  child: ['tests/t-child.mjs', 'src/core/rule.js', 'export const LIMIT = 5;\n', 'a byte only a node CHILD read (started with an env of its own)'],
  exists: ['tests/t-exists.mjs', 'src/data/flag.txt', '1', 'a file appearing where the test probed for absence'],
  optional: ['tests/t-optional.mjs', 'src/data/opt.json', '{}', 'a file the test tried to read and did not find, appearing'],
};
/* the tracer's arms, each removed in a copy of read-trace.mjs: [label, its text, the replacement, the case that must then let a stale green through] */
const TRACER_MUTANTS = [
  ['a node child started with its own env is not traced', 'rest[i] = { ...rest[i], env: tracedEnv(rest[i].env || process.env, dir) };', 'rest[i] = { ...rest[i] };', 'child'],
  ['readFileSync is not traced', "wrap(fs, 'readFileSync', (orig) =>", "void (fs, 'readFileSync', (orig) =>", 'path'],
  ['directory listings are not traced', "for (const n of ['readdirSync', 'opendirSync', 'readdir', 'opendir']) wrap(fs, n, touch('d'));", '', 'dir'],
  ['a copied tree is not traced', "for (const n of ['cpSync', 'cp']) wrap(fs, n, copier('r'));", '', 'tree'],
  ['existence probes are not traced', "for (const n of ['existsSync', 'accessSync', 'realpathSync', 'exists', 'access', 'realpath']) wrap(fs, n, touch('e'));", '', 'exists'],
  ['writes are not traced', "for (const n of W) { wrap(fs, `${n}Sync`, touch('w')); wrap(fs, n, touch('w')); wrap(fs.promises, n, touch('w')); }", '', 'write'],
  ['a program that is not node is not named', "else if (kind === 'opaque') put(", "else if (kind === 'none') put(", 'git'],
  ['a read that failed is not traced', "buf = await orig.call(this, p, { ...rest, encoding: null }); } catch (e) { mark('f', p); throw e; }",
    'buf = await orig.call(this, p, { ...rest, encoding: null }); } catch (e) { throw e; }', 'optional'],
  ['read-time hashes are not kept', "const hashOf = (data) => { try { return sha(data); } catch { return ''; } };", "const hashOf = () => '';", 'moved'],
];

/* The arms that need no tracer (every Node, CI's 20 included): the key, the judge over planted traces, the store's fingerprints over
   planted greens, and their mutants. */
function pure({ ok, caught, root, traces, ignore, STORE, ENV, edit, base }) {
  const k0 = verdictKey(['tests/t-import.mjs'], { root, env: ENV });
  ok(verdictKey(['tests/t-import.mjs', '--mutate'], { root, env: ENV }) !== k0, 'KEY: a different command is a different key');
  ok(verdictKey(['tests/t-import.mjs'], { root, env: { HR_SOME_SWITCH: '1' } }) !== k0, 'KEY: an HR_* switch is part of the key');
  ok(verdictKey(['tests/t-import.mjs'], { root, env: { HR_BROWSER_WS: 'ws://x', [TRACE_ENV]: 'y', HR_VERDICT_CACHE: '1', HR_PGLITE_CACHE_DIR: 'z' } }) === k0,
    'KEY: the mechanism\'s own switches are not (trace dir, shared browser, cache dirs)');
  ok(verdictKey(['tests/t-import.mjs'], { root, env: ENV, now: Date.now() + 864e5 }) !== k0, 'KEY: tomorrow (UTC) is another key: no green outlives its date');
  ok(edit('package-lock.json', '{"x":1}\n', () => verdictKey(['tests/t-import.mjs'], { root, env: ENV }) !== k0), 'KEY: the lockfile is part of the key');
  ok(record('k', { test: 't', status: 1, ms: 1, reads: [['f', '@/x', 'y']] }, { root, dir: STORE, env: ENV }) === false
    && record('k', { test: 't', status: 0, ms: 1, reads: [] }, { root, dir: STORE, env: ENV }) === false, 'NEVER KEPT: record() refuses a red, and a green with no reads');
  /* the judge, over planted traces */
  const entry = `f\t${join(root, 'tests', 'x.mjs')}`;
  const T = (lines, o = {}) => judgeTrace({ lines: [entry, ...lines], threads: 1 }, { root, traceDir: traces, entry: 'tests/x.mjs', fp: () => 'z', ignore, ...o });
  ok(judgeTrace({ lines: [], threads: 0 }, { root, traceDir: traces, entry: 'tests/x.mjs', ignore }).why === 'no trace (the preload never ran)', 'NEVER KEPT: no trace at all');
  ok(/incomplete/.test(judgeTrace({ lines: [`f\t${join(root, 'src/core/rule.js')}`], threads: 1 }, { root, traceDir: traces, entry: 'tests/x.mjs', ignore }).why || ''),
    'NEVER KEPT: a trace that never read the test itself');
  ok(/socket/.test(T(['n\texample.com']).why || ''), 'NEVER KEPT: a socket off this machine');
  ok(!T(['x\tgit\trev-parse --git-common-dir']).why && !T(['x\tgit rev-parse --path-format=absolute --git-common-dir\t']).why && /^started/.test(T(['x\tgit\trev-parse HEAD']).why || ''),
    'git\'s location queries (rev-parse --git-common-dir) read no content and are kept; rev-parse HEAD is not');
  ok(!T(['x\ttaskkill\t/pid 41052 /T /F']).why && !T(['x\tC:\\Windows\\System32\\taskkill.exe\t/pid 7 /T /F']).why && /^started/.test(T(['x\ttaskkiller.exe\t/x']).why || ''),
    'taskkill (how Playwright closes Chromium on Windows) reads nothing and is kept; a program merely named like it is not');
  ok(T([`f\t${join(root, 'node_modules', '@scope', 'pkg', 'lib', 'x.js')}\tabc`]).reads.some(([k, p]) => k === 'p' && p === '@/node_modules/@scope/pkg'),
    'a file inside an installed package reads as that package\'s name@version');
  ok(T(['c\t300\t1', 'c\t900\t1', 'c\t200\t2']).cpuMs === 1100, 'a process\'s CPU is its last (largest) tick; the processes\' are summed');
  /* the judge's arms: a planted write, a planted program, a planted read whose bytes are not the file's at the end */
  const WRITE = [`w\t${join(root, 'src', 'data', 'out.txt')}`], PROG = ['x\tgit\tlog -1 --format=%cs'];
  const MOVED = [`f\t${join(root, 'src', 'data', 'rows.json')}\t${'0'.repeat(32)}`];
  ok(/^wrote @\/src\/data\/out\.txt/.test(T(WRITE).why || '') && /^started git log/.test(T(PROG).why || '')
    && /rows\.json changed while it ran/.test(T(MOVED, { fp: fingerprint }).why || ''), 'NEVER KEPT (planted traces): a repo write, a program it cannot see into, bytes that moved');
  for (const [label, judge, lines, o] of [
    ['a write inside the repo is ignored', (t, x) => judgeTrace({ ...t, lines: t.lines.filter((l) => !l.startsWith('w\t')) }, x), WRITE, {}],
    ['a program that is not node is ignored', (t, x) => judgeTrace({ ...t, lines: t.lines.filter((l) => !l.startsWith('x\t')) }, x), PROG, {}],
    ['a read-time hash is not compared with the file at the end', (t, x) => judgeTrace({ ...t, lines: t.lines.map((l) => l.split('\t').slice(0, 2).join('\t')) }, x), MOVED, { fp: fingerprint }],
  ]) caught(!judge({ lines: [entry, ...lines], threads: 1 }, { root, traceDir: traces, entry: 'tests/x.mjs', fp: () => 'z', ignore, ...o }).why, label);
  /* the store's fingerprints, over planted greens: keep one that read [kind, rel], change `edit`, ask again */
  let n = 0;
  const staleBy = (fp, kind, rel, [er, text]) => {
    const dir = join(base, `fp-${++n}`), key = `fp${n}`;
    const reads = [['f', '@/tests/t-import.mjs', fp('f', join(root, 'tests', 't-import.mjs'))], [kind, `@/${rel}`, fp(kind, join(root, ...rel.split('/')))]];
    record(key, { test: 't', status: 0, ms: 1, reads, where: 's' }, { root, dir, env: ENV });
    const before = lookup(key, { root, dir, fp, env: ENV }) !== null;
    return before && edit(er, text, () => lookup(key, { root, dir, fp, env: ENV }) !== null);
  };
  const FP = [
    ['a listing is not fingerprinted', 'd', 'src/data/more', ['src/data/more/b.js', ''], (k, p) => (k === 'd' ? 'same' : fingerprint(k, p))],
    ['a copied tree is fingerprinted by its top listing only', 'r', 'src', ['src/data/more/a.js', 'export const a = 2;\n'], (k, p) => (k === 'r' ? fingerprint('d', p) : fingerprint(k, p))],
    ['existence is not fingerprinted', 'e', 'src/data/flag.txt', ['src/data/flag.txt', '1'], (k, p) => (k === 'e' ? 'same' : fingerprint(k, p))],
    ['a file is fingerprinted by its size', 'f', 'src/data/rows.json', ['src/data/rows.json', '[1,2,4]\n'],
      (k, p) => (k === 'f' ? (() => { try { return String(statSync(p).size); } catch { return 'missing'; } })() : fingerprint(k, p))],
  ];
  ok(FP.every(([, kind, rel, e]) => !staleBy(fingerprint, kind, rel, e)), 'STALE (planted greens): a new name in a listing, a byte deep in a tree, a file appearing, a same-size edit: each a miss');
  for (const [label, kind, rel, e, fp] of FP) caught(staleBy(fp, kind, rel, e), label);
  const dir = join(base, 'off');
  record('off', { test: 't', status: 0, ms: 1, reads: [['f', '@/src/core/rule.js', fingerprint('f', join(root, 'src', 'core', 'rule.js'))]], where: 's' }, { root, dir, env: ENV });
  ok(lookup('off', { root, dir, env: ENV }) !== null && lookup('off', { root, dir, env: { HR_VERDICT_CACHE: '0' } }) === null, 'HR_VERDICT_CACHE=0 never answers from the store');
}

async function selftest() {
  const fails = [];
  const ok = (c, m) => { console.log(`  ${c ? 'ok      ' : 'FAILED  '} ${m}`); if (!c) fails.push(m); };
  const caught = (c, m) => { console.log(`  ${c ? 'CAUGHT  ' : 'MISSED  '} mutant: ${m}`); if (!c) fails.push(`mutant missed: ${m}`); };
  const base = mkdtempSync(join(tmpdir(), 'hr-test-verdicts-'));
  const root = join(base, 'repo'), scratch = join(base, 'scratch'), traces = join(base, 'traces'), STORE = join(base, 'store');
  const ENV = {};                                        // the store's own switch, never the caller's HR_VERDICT_CACHE
  const ignore = [traces, scratch];
  for (const d of [scratch, traces]) mkdirSync(d, { recursive: true });
  for (const [rel, text] of Object.entries(PLANT)) { mkdirSync(dirname(join(root, rel)), { recursive: true }); writeFileSync(join(root, rel), text); }
  const REAL = join(HERE, 'read-trace.mjs');
  const tracerSrc = readFileSync(REAL, 'utf8');
  /* NODE_OPTIONS with only `preload` as the tracer (this selftest may itself run traced, under guards-for) */
  const envFor = (td, preload) => ({ ...process.env, TV_SCRATCH: scratch, [TRACE_ENV]: td,
    NODE_OPTIONS: `${(process.env.NODE_OPTIONS || '').split(/\s+/).filter((o) => o && !o.includes('read-trace')).join(' ')} --import=${pathToFileURL(preload).href}`.trim() });
  let tick = 0;
  const judged = (test, td, judge = judgeTrace, fp = fingerprint) => judge(readTraceDir(td), { root, traceDir: td, entry: test, fp, ignore });
  /* one run, traced as guards-for traces one, judged, and kept when it may be */
  const run = (test, { preload = REAL, judge = judgeTrace, fp = fingerprint, dir = STORE } = {}) => {
    const td = join(traces, String(++tick)); mkdirSync(td);
    const r = spawnSync(process.execPath, [test], { cwd: root, env: envFor(td, preload), encoding: 'utf8' });
    const j = judged(test, td, judge, fp);
    const kept = !j.why && record(verdictKey([test], { root, env: ENV }), { test, status: r.status, ms: 1, reads: j.reads, where: 'selftest' }, { root, dir, env: ENV });
    return { status: r.status, why: j.why, kept, reads: j.reads, cpuMs: j.cpuMs, td };
  };
  const hit = (test, { dir = STORE, fp = fingerprint } = {}) => lookup(verdictKey([test], { root, env: ENV }), { root, dir, fp, env: ENV }) !== null;
  const edit = (rel, text, fn) => {
    const p = join(root, rel), was = existsSync(p) ? readFileSync(p) : null;
    writeFileSync(p, text);
    try { return fn(); } finally { if (was === null) unlinkSync(p); else writeFileSync(p, was); }
  };
  /* a stale case: keep the test's green (under `o`), change its one input, and answer whether the kept green (wrongly) still answered */
  const stale = (name, o = {}) => { const [test, rel, text] = STALE[name]; return !!run(test, o).kept && edit(rel, text, () => hit(test, o)); };
  /* the sibling case: rows.json is a mutant when t-wait reads it, and the original again before t-wait ends */
  const sibling = async (preload = REAL, judge = judgeTrace) => {
    const td = join(traces, String(++tick)); mkdirSync(td);
    for (const f of ['read', 'go']) rmSync(join(scratch, f), { force: true });
    const rows = join(root, 'src/data/rows.json'), was = readFileSync(rows);
    writeFileSync(rows, '[9]\n');
    const child = spawn(process.execPath, ['tests/t-wait.mjs'], { cwd: root, env: envFor(td, preload), stdio: 'ignore' });
    const done = new Promise((r) => child.on('exit', r));
    for (let t = Date.now(); !existsSync(join(scratch, 'read')) && Date.now() - t < 20000;) await new Promise((r) => setTimeout(r, 20));
    writeFileSync(rows, was);
    writeFileSync(join(scratch, 'go'), '1');
    const status = await done;
    return { status, ...judged('tests/t-wait.mjs', td, judge) };
  };
  try {
    pure({ ok, caught, root, traces, ignore, STORE, ENV, edit, base });
    if (!HOOKS_OK) {
      /* CI's Node 20: no module.registerHooks, so an import is never seen. The tracer says so and nothing is kept; the arms below run on
         the PCs that run guards-for (Node 26), where tools/guards-for.local.mjs --run proves this file as a release does. */
      const f = run('tests/t-import.mjs');
      ok(f.status === 0 && !f.kept && /without module\.registerHooks/.test(f.why || ''), `FAIL-SAFE: on ${process.version} a traced green is never kept (${f.why})`);
      console.log(`  skipped  the traced arms and the tracer's mutants: they need module.registerHooks (Node 22.15+), and this is ${process.version}`);
      return finish();
    }
    const a = run('tests/t-import.mjs');
    ok(a.status === 0 && a.kept && hit('tests/t-import.mjs'), 'a green is kept and found while nothing it read changed');
    ok(a.reads.some(([k, p]) => k === 'f' && p === '@/src/core/rule.js'), 'the trace holds a file two imports below the test (deep.js > rule.js)');
    const kid = run('tests/t-child.mjs');
    ok(new Set(readTraceDir(kid.td).lines.filter((l) => /^c\t\d+\t\d+$/.test(l)).map((l) => l.split('\t')[2])).size === 2 && kid.cpuMs > 0,
      'each node process (the test and its child) leaves its CPU time; the judge sums them (the pool\'s measure of the cores a test keeps busy)');
    const busy = (preload) => run('tests/t-killed.mjs', { preload, dir: join(base, `cpu-${++tick}`) }).cpuMs;
    ok(busy(REAL) >= 1000, 'a child its test KILLS (a worker pool\'s kill(): no exit handler runs) still leaves the CPU it spent, each second');
    for (const [name, [, , , said]] of Object.entries(STALE)) {
      rmSync(STORE, { recursive: true, force: true });
      ok(!stale(name), `STALE: ${said} is a run, never the kept green`);
    }
    run('tests/t-import.mjs');
    ok(edit('tests/t-import.mjs', `${PLANT['tests/t-import.mjs']}// x\n`, () => !hit('tests/t-import.mjs')) && hit('tests/t-import.mjs'),
      'STALE: a byte in the test itself is a run, and the green answers again once the bytes are back');
    /* never kept */
    const g = run('tests/t-git.mjs');
    ok(!g.kept && /^started .*git/.test(g.why || ''), `NEVER KEPT: a run that started git, whose reads are not seen (${g.why})`);
    const w = run('tests/t-write.mjs');
    rmSync(join(root, 'src/data/out.txt'), { force: true });
    ok(!w.kept && /^wrote @\/src\/data\/out\.txt/.test(w.why || ''), `NEVER KEPT: a run that wrote inside the repo (${w.why})`);
    const r = run('tests/t-red.mjs');
    ok(r.status === 1 && !r.kept && !hit('tests/t-red.mjs'), 'NEVER KEPT: a red');
    const s = await sibling();
    ok(s.status === 0 && /rows\.json changed while it ran/.test(s.why || ''), `NEVER KEPT: a green that read a file a sibling test was rewriting (${s.why})`);

    /* MUTANTS. The tracer's arms, each removed in a copy of read-trace.mjs: the named case must then let a stale green (or an unseen run) through. */
    for (const [label, from, to, name] of TRACER_MUTANTS) {
      const n = tracerSrc.split(from).length - 1;
      if (n !== 1) { ok(false, `mutant anchor for "${label}" matches ${n} times in read-trace.mjs (want 1)`); continue; }
      const mdir = join(base, `mut-${++tick}`); mkdirSync(mdir);
      const preload = join(mdir, 'read-trace.mjs');
      writeFileSync(preload, tracerSrc.replace(from, to));
      const dir = join(mdir, 'store');
      let through;
      if (name === 'git' || name === 'write') { through = run(`tests/t-${name}.mjs`, { preload, dir }).kept; rmSync(join(root, 'src/data/out.txt'), { force: true }); }
      else if (name === 'moved') { const m = await sibling(preload); through = m.status === 0 && !m.why; }
      else through = stale(name, { preload, dir });
      caught(through, `${label} (the ${name} case lets it through)`);
    }
    /* the CPU tick: with only the exit line, a killed child's CPU is lost (the pool would run held-four's 8 workers in one slot) */
    {
      const from = 'setInterval(tick, 1000).unref();';
      const n = tracerSrc.split(from).length - 1;
      const mdir = join(base, `mut-${++tick}`); mkdirSync(mdir);
      const preload = join(mdir, 'read-trace.mjs');
      writeFileSync(preload, tracerSrc.replace(from, ''));
      caught(n === 1 && busy(preload) < 1000, 'the CPU is read only at exit (a killed child\'s is lost)');
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
  return finish();
  function finish() {
    console.log(fails.length ? `test-verdicts --selftest FAILED: ${fails.length}` : `test-verdicts --selftest: every planted stale input re-runs, nothing unseen is kept, every mutant caught${HOOKS_OK ? '' : ' (the arms this Node can run)'}`);
    return fails.length ? 1 : 0;
  }
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) process.exitCode = await selftest();
  else console.log('usage: node tools/lib/test-verdicts.mjs --selftest   (the store is used by tools/guards-for.local.mjs --run)');
}

