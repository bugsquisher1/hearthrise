// ════════════════════════════════════════════════════════════════════════
// tools/lib/guard-deps.mjs — WHICH GUARDS DOES A DIFF TOUCH (one mapping, two callers).
//
// CLAUDE.md §3.6: "A release runs only the mutation proofs for guards its diff
// touches; the full sweep runs nightly." Two tools answer "which guards does this
// diff touch": tools/guards-for.local.mjs (a lane's local shortlist) and
// tools/mutant-gate.mjs (CI's per-command gate on every --mutate/--selftest step).
// A second copy of the mapping would drift, and a drifted gate skips a proof
// silently, so the mapping lives here and both import it.
//
// THE RULE (moved verbatim from guards-for, plus the helper-import closure):
//   CHANGED   a guard file the diff touches is picked.
//   LOADS     a guard is picked when its source names a changed file (outside
//             tests/ and tools/ .mjs, which reach a guard only by IMPORTS) in a string —
//             an import or a path (`from '../src/core/member.js'`, `'src/core/
//             member.js'`, `join(SRC, 'member.js')`) — the whole file name, and every
//             directory the string spells is the tail of the file's own (namesPath),
//             never on a bare mention.
//   IMPORTS   a picked .mjs under tests/ or tools/ is itself a dependency: every
//             file whose import RESOLVES to it (importsOf, relative to the importer;
//             never a basename: local-world.mjs is not world.mjs) is picked too, transitively (a changed
//             tests/_chrome.mjs re-proves every page guard that boots Chromium).
//   MIGRATION a changed supabase/migrations/*.sql picks the two replay guards and the self-check guard (town-hp-whole was applied before GitHub read it);
//             so does a changed apply note or retirement (supabase/migration-notes/, supabase/migrations-retired/), with the
//             migration-names guard (CLAUDE.md rule 12) — a note's seq or placement IS the order — and the release plan,
//             which reads every note's words as its dependencies (a "folded into" in 1195's note reached GitHub on 12-11).
//   HUB       (opt-in, the CI gate only) a file named by more than `hubAt` guards —
//             play.html is named by ~80 page guards — picks none of them by name; the
//             gate re-proves only the guards whose MUTANTS anchor on a LINE the diff
//             really changed (changedLines: a `?v=`-only edit is not a change).
//
// Pure apart from the readers at the bottom; no network, no database.
// ════════════════════════════════════════════════════════════════════════
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, basename, posix } from 'node:path';

// ── the CI gate's command shape (shared with ci-shape and guard-anchors) ────
const GATE_FILE = 'tools/mutant-gate.mjs';
export const GATE_PREFIX = `node ${GATE_FILE} `;
/** A mutation proof: `--mutate` or `--selftest` as a whole flag (`--mutate --shard=1/3` too). */
export const PROOF_FLAG = /(?:^|\s)--(?:mutate|selftest)(?![\w-])/;

/* Gated = the gate WRAPS a command (`node tools/mutant-gate.mjs node …`); the gate's own plain mode (`--nightly-gate`) wraps nothing. */
export const isGated = (cmd) => typeof cmd === 'string' && cmd.startsWith(GATE_PREFIX) && /^(?:node|bash)\s/.test(cmd.slice(GATE_PREFIX.length).trimStart());
/** The command the gate wraps (or the command itself when it is not gated). */
export const unwrapGate = (cmd) => (isGated(cmd) ? cmd.slice(GATE_PREFIX.length).trimStart() : cmd);
export const isProofCommand = (cmd) => PROOF_FLAG.test(unwrapGate(cmd));
/** `node tests/x.mjs --mutate` -> `tests/x.mjs`; `bash bump-version.sh --selftest` -> `bump-version.sh`. */
export function guardFileOf(cmd) {
  const m = /^(?:node|bash)\s+(\S+)/.exec(unwrapGate(cmd));
  return m ? m[1].replace(/^\.\//, '') : null;
}

// ── the mapping ─────────────────────────────────────────────────────────────
const REFERABLE = /\.(js|mjs|ts|sql|css|html|json|sh)$/;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A string literal ending in `path`'s basename + extension (its whole file name, never a suffix of another's: `local-world.mjs`
    is not `world.mjs`), or null for a stem too short to mean anything. Group 1 is the literal's directory part. */
export function refPattern(path) {
  if (!REFERABLE.test(path)) return null;
  const stem = basename(path).replace(/\.(generated\.)?(js|mjs|ts|sql|css|html|json|sh)$/, '');
  if (stem.length < 4) return null;
  /* An import or a path string of the file, not any mention: `from '../src/core/member.js'`, `'src/core/member.js'`. */
  /* The name starts the literal or follows a non-name character (`/`, `}` of a template, `(`): never `-`, `_`, `.` or a letter. */
  return new RegExp(`['"\`]([^'"\`\\n]*?)(?<![\\w.-])${esc(stem)}\\.(?:generated\\.)?(?:js|mjs|ts|sql|css|html|json|sh)`, 'g');
}

/** The directory a literal names, as path segments a real path must end with: `../src/core/` -> ['src', 'core'];
    `${SRC}/core/` -> ['core'], a route glob's `src/` after its stars -> ['src'], `http://127.0.0.1:8080/` -> [] (only the
    trailing run of plain segments binds: a template's fill, a glob, a host or a sentence before them is unknown). */
function literalDirs(dir) {
  if (!dir.endsWith('/')) return [];                          // `${D}tick.js`, `(boot.js`: no directory spelled
  const segs = dir.split('/');
  const out = [];
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i];
    if (s === '' && i === segs.length - 1) continue;          // the trailing slash
    if (!/^[\w.@-]+$/.test(s) || s === '.' || s === '..') break;
    out.unshift(s);
  }
  return out;
}

/**
 * LOADS by the real path (2026-11-23, lane/ci-reds-orphans): `src` holds a string literal naming `path` — its own file name,
 * and every directory the literal spells is the tail of `path`'s own (`'../src/core/member.js'` and `join(SRC, 'member.js')`
 * name src/core/member.js; `'tools/qa/local-world.mjs'` does not name tools/balance-program/levers/world.mjs).
 */
export function namesPath(src, path) {
  const re = refPattern(path);
  if (!re) return false;
  const own = path.split('/').slice(0, -1);
  for (const m of src.matchAll(re)) {
    const dirs = literalDirs(m[1]);
    if (dirs.length <= own.length && dirs.every((d, i) => own[own.length - dirs.length + i] === d)) return true;
  }
  return false;
}

/* A static (`from '…'`, `import '…'`) or dynamic (`import('…')`) import of a relative .mjs specifier. */
const IMPORT_SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"`])(\.{1,2}\/[^'"`\n]*?\.mjs)\1/g;

/** The repo paths `importer`'s source imports, each specifier resolved against the importer's own directory; a `./` one also
    against the repo root (a probe string evaluated from the root: `import('./tests/activity-seam.mjs')` in artisan-accrual). */
export function importsOf(importer, src) {
  const out = new Set();
  for (const m of src.matchAll(IMPORT_SPEC)) {
    out.add(posix.normalize(posix.join(posix.dirname(importer), m[2])));
    if (m[2].startsWith('./')) out.add(posix.normalize(m[2]));
  }
  return out;
}

const isHelperModule = (p) => /^(tests|tools)\/.+\.mjs$/.test(p);
/* The apply order's own files (tools/lib/apply-order.mjs): every migration's sidecar and the chain config. */
const isChainRegistry = (f) => f.startsWith('supabase/migration-notes/');
const isChainFile = (f) => f.startsWith('supabase/migrations/') || f.startsWith('supabase/migrations-retired/') || isChainRegistry(f);

/**
 * Every file in `sources` the diff touches, with the reason.
 * @param {string[]} changed   repo-relative, forward slashes
 * @param {Map<string,string>} sources  repo-relative path -> source text (the candidates)
 * @param {{hubAt?: number, hubs?: string[]}} o  a changed file named by more than `hubAt` sources
 *        is a hub: it picks nothing here and is pushed onto `hubs` (the CI gate judges a hub by
 *        the mutants that anchor on it; a lane's plain shortlist keeps the default, no hubs)
 * @returns {Map<string,string>} picked path -> why
 */
export function touchedBy(changed, sources, { hubAt = Infinity, hubs = [], names = namesPath, imports = importsOf } = {}) {
  const pick = new Map();
  const queue = [];
  const add = (t, why) => { if (pick.has(t)) return; pick.set(t, why); if (isHelperModule(t)) queue.push(t); };
  for (const f of changed) if (sources.has(f)) add(f, 'changed');
  for (const f of changed) {
    /* A changed tests/tools module reaches others only by being IMPORTED (below): a
       guard that names another guard in a message string does not load it. */
    if (isHelperModule(f)) { if (!sources.has(f)) queue.push(f); continue; }
    /* The chain's order files (the sidecars) are read by the replay harness every chain guard imports;
       a new one is a new migration, judged by the MIGRATION rule and guard-anchors' per-object
       migration scope — not by re-proving all ~85 replay guards. */
    if (isChainRegistry(f)) continue;
    if (!refPattern(f)) continue;
    const hits = [...sources].filter(([t, s]) => t !== f && names(s, f)).map(([t]) => t);
    /* A HUB (play.html, named by every page guard) — the caller judges it another way. */
    if (hits.length > hubAt) { hubs.push(f); continue; }
    for (const t of hits) add(t, `loads ${basename(f)}`);
  }
  /* IMPORTS: a picked helper module carries its importers with it. */
  /* By the real path the import resolves to (2026-11-23): a basename match pulled every tests/*-world.mjs (they import
     tools/qa/local-world.mjs) into a diff that touched tools/balance-program/levers/world.mjs. */
  const importsBy = new Map();
  const importsOfT = (t, s) => { if (!importsBy.has(t)) importsBy.set(t, imports(t, s)); return importsBy.get(t); };
  for (let i = 0; i < queue.length; i++) {
    const h = queue[i];
    for (const [t, s] of sources) if (t !== h && importsOfT(t, s).has(h)) add(t, `imports ${basename(h)} (${pick.get(h)})`);
  }
  if (changed.some(isChainFile)) {
    for (const t of ['tests/schema-drift.mjs', 'tests/apply-order-honesty.mjs', 'tests/selfcheck-no-global-dml.mjs', 'tests/migration-names.mjs', 'tests/release-plan.mjs', 'tests/patch-chain-guard.mjs']) if (sources.has(t)) add(t, 'migration changed');
  }
  return pick;
}

// ── readers ─────────────────────────────────────────────────────────────────
const SKIP_DIRS = new Set(['fixtures', 'node_modules', '.git', '.pglite-cache', '.ci-local']);

/* Prose is not a dependency: a header that NAMES a file does not load it, and an apostrophe
   in a comment ("one job's budget ... ci-shape.baseline.json") reads as an opening quote.
   Only comments that START a line are dropped — whole-line `//` and line-leading block
   comments — so no code or string (`'src/**' + '/*.js'`) is ever cut. */
export function stripComments(src) {
  return src.replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, '').replace(/^[ \t]*\/\/.*$/gm, '');
}

/** tests/**\/*.mjs and tools/**\/*.mjs (fixtures excluded), as path -> code with comments stripped. */
export function guardSources(root, dirs = ['tests', 'tools']) {
  const out = new Map();
  const walk = (rel) => {
    for (const f of readdirSync(join(root, rel))) {
      const p = `${rel}/${f}`;
      const st = statSync(join(root, p));
      if (st.isDirectory()) { if (!SKIP_DIRS.has(f)) walk(p); continue; }
      if (f.endsWith('.mjs')) out.set(p, stripComments(readFileSync(join(root, p), 'utf8')));
    }
  };
  for (const d of dirs) if (existsSync(join(root, d))) walk(d);
  return out;
}

function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).trim();
}

/**
 * One line with the release cache-buster (CLAUDE.md §5) taken out: every `?v=0.2.22`
 * reads `?v=`, and src/build-info.js's `version:`/`cache:`/`date:` values read ''.
 */
function unbust(path, line) {
  const t = line.replace(/\?v=[0-9A-Za-z._-]+/g, '?v=');
  return path === 'src/build-info.js' ? t.replace(/^(\s*(?:version|cache|date):\s*)'[0-9.-]+'/, "$1''") : t;
}

/* A hunk's removed x added lines are paired by a longest common subsequence; past this many
   cells the whole hunk counts as changed (the safe direction — a proof runs, never skips). */
const LCS_CELLS = 4e6;

/** Which of a hunk's removed (a) and added (b) lines survive pairing by equal unbust()ed text. */
function unpaired(a, b) {
  const n = a.length; const m = b.length;
  if (!n || !m || n * m > LCS_CELLS) return { a: a.map((_, i) => i), b: b.map((_, j) => j) };
  const w = m + 1;
  const L = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i * w + j] = a[i] === b[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
    }
  }
  const out = { a: [], b: [] };
  let i = 0; let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; } else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) out.a.push(i++); else out.b.push(j++);
  }
  while (i < n) out.a.push(i++);
  while (j < m) out.b.push(j++);
  return out;
}

/** [1,2,3,7] -> [[1,3],[7,7]] */
const toRanges = (ns) => ns.reduce((r, x) => {
  const last = r[r.length - 1];
  if (last && last[1] === x - 1) last[1] = x; else r.push([x, x]);
  return r;
}, []);

/**
 * THE REAL CHANGES, LINE BY LINE, from one `git diff -U0`: path -> { whole, base, head }, where
 * `base`/`head` are the 1-based line ranges of the base/HEAD side that changed once the
 * cache-buster is taken out (unbust). A line whose only change is its `?v=` is paired with its
 * twin and is not a change, so a release that bumps every `?v=` in play.html AND adds one
 * modulepreload line has changed exactly that one line. `whole` = added, deleted or binary
 * (no line view). Every release rewrites every ESM import under src/**: without this, every
 * release "touches" every module and re-proves ~190 of ~200 guards.
 */
export function changedLines(diffText) {
  const files = new Map();
  let cur = null;
  const flush = () => {
    if (!cur || !cur.hunk) return;
    const u = unpaired(cur.minus.map((x) => x[1]), cur.plus.map((x) => x[1]));
    for (const i of u.a) cur.baseLines.push(cur.minus[i][0]);
    for (const j of u.b) cur.headLines.push(cur.plus[j][0]);
    cur.minus = []; cur.plus = [];
  };
  for (const l of diffText.split('\n')) {
    if (l.startsWith('diff --git ')) {
      flush();
      const m = / b\/(.+)$/.exec(l);
      cur = { path: m ? m[1] : null, minus: [], plus: [], baseLines: [], headLines: [], whole: false, hunk: false, b: 0, h: 0 };
      if (cur.path) files.set(cur.path, cur);
      continue;
    }
    if (!cur) continue;
    /* Before the first @@ a file's header lines (`--- a/x`, `new file mode`); after it, content
       (a removed SQL comment `-- x` reads `--- x` and is content, not a header). */
    const at = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(l);
    if (at) { flush(); cur.hunk = true; cur.b = Number(at[1]); cur.h = Number(at[2]); continue; }
    if (!cur.hunk) { if (/^(new|deleted) file mode|^Binary files |^GIT binary patch/.test(l)) cur.whole = true; continue; }
    if (l.startsWith('\\')) continue;                                  // "\ No newline at end of file"
    if (l[0] === '-') cur.minus.push([cur.b++, unbust(cur.path, l.slice(1))]);
    else if (l[0] === '+') cur.plus.push([cur.h++, unbust(cur.path, l.slice(1))]);
  }
  flush();
  const out = new Map();
  for (const f of files.values()) {
    /* A mode-only change has no hunk and no lines: it is a change, judged whole. */
    const whole = f.whole || !f.hunk;
    out.set(f.path, { whole, base: whole ? [] : toRanges(f.baseLines), head: whole ? [] : toRanges(f.headLines) });
  }
  return out;
}

/** The files whose ONLY change is the release cache-buster (`?v=0.2.22` -> `?v=0.2.23`). */
export function cacheBusterOnly(diffText) {
  const out = new Set();
  for (const [p, r] of changedLines(diffText)) if (!r.whole && !r.base.length && !r.head.length) out.add(p);
  return out;
}

const listLines = (s) => s.split('\n').map((x) => x.trim().replace(/\\/g, '/')).filter(Boolean);

/**
 * A committed range's files (the cache-buster-only ones dropped) and its real changed
 * lines (changedLines) — one `git diff -U0`, one `--name-only`.
 */
export function committedDiff(root, range) {
  const regions = changedLines(git(root, ['diff', '-U0', '--no-color', '--no-ext-diff', '--no-renames', range]));
  const bumpOnly = new Set([...regions].filter(([, r]) => !r.whole && !r.base.length && !r.head.length).map(([p]) => p));
  const files = listLines(git(root, ['diff', '--name-only', '--no-renames', range])).filter((f) => !bumpOnly.has(f)).sort();
  return { files, regions };
}

/**
 * The diff's files. `range` is `base...HEAD`-style (three dots = from the merge
 * base) or `base..HEAD`. `worktree` adds staged, unstaged and untracked paths (a
 * lane's local view); CI passes false so a tree a mutant dirtied cannot move it.
 */
export function changedFiles(root, range, { worktree = true } = {}) {
  const out = new Set(committedDiff(root, range).files);
  if (worktree) {
    for (const f of listLines(git(root, ['diff', '--name-only']))) out.add(f);
    for (const f of listLines(git(root, ['diff', '--name-only', '--cached']))) out.add(f);
    for (const f of listLines(git(root, ['ls-files', '--others', '--exclude-standard']))) out.add(f);
  }
  return [...out].sort();
}
