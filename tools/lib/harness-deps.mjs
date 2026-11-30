// ════════════════════════════════════════════════════════════════════════
// tools/lib/harness-deps.mjs — A TEST RUNS WHAT ITS FIXTURE RUNS (lane/guards-for-engine, 2026-11-29).
//
// tools/lib/guard-deps.mjs maps a diff to the tests it touches by what a test NAMES (a path string or an import) and the
// helpers it imports. It reads no fixture (guardSources skips every fixtures/ directory: a fixture is no guard), so a test
// whose engine a fixture loads FOR it was picked by nothing below that fixture. tests/hunt-core/engine-parity.mjs loads
// tests/hunt-core/fixtures/play-ground.mjs by join(ROOT, …); play-ground names supabase/functions/hr-accrue/accrual.js,
// and accrual.js reaches src/core/combat-sim.js, src/core/hunt/danger.js and src/data/danger.js only by imports.
// lane/a29-econ changed danger.js, src/data/danger.js and start-kit.js: guards-for listed 81 tests, not engine-parity,
// and its pins went red first on next (run 46316557986).
//
// THE RULE (a fixture is a harness: what it runs, the test that loads it runs):
//   GRAPH    every module under src/ (vendor aside), supabase/functions/ and any fixtures/ directory of tests/ or tools/,
//            with what it imports (tests/layering.mjs importsOf: the import graph the layering guard reads). A fixture
//            also loads every file its strings name (guard-deps namesPath, the LOADS rule: play-ground's
//            u('src/data/monsters.js'), h1.js's '../../_mutant-batch.mjs').
//   HIT      a fixture is hit when its closure (what it loads, what those import, and on down) holds a changed file
//            or a tests/tools helper guard-deps already picked (`seeds`). A changed fixture is hit itself.
//   PICK     every tests/tools source that imports a hit fixture by its resolved path (`from './fixtures/h1.js'`: h1 is
//            too short a stem for namesPath) or names it in a string (namesPath: engine-parity's join(ROOT,
//            'tests/hunt-core/fixtures/play-ground.mjs')), then every importer of a picked helper (guard-deps importsOf,
//            the IMPORTS rule); a picked helper a fixture loads hits that fixture, until nothing new is hit.
//   LEAN     the closure is followed BELOW A FIXTURE only. A test's own named file stays the one file it names (the
//            LOADS rule): following every test's imports picks 280 to 370 of 530 tests for any edit to src/core or
//            src/data (measured 2026-11-29), where a unit test names the module it tests. A fixture is the shared
//            machinery its tests never name; what it runs is what they run.
//
// guards-for.local.mjs adds these picks to touchedBy's: the PLAIN shortlist (src/ and edge edits too).
//
// THE GUARD'S OWN SIDE (lane/mutant-scope-harness, 2026-11-29): fixtureSide, below, is the same walk started from the diff's tests/
// and tools/ files ALONE, for the two places that ask whether a guard's own side moved: the CI gate's selection (tools/mutant-gate.mjs
// selectGuards, so a release and a lane's `guards-for --run` proofs) and a guard's mutant scope (tools/lib/mutant-scope.mjs HARNESS).
// Both read guard-deps touchedBy, which follows a tests/tools file only by an .mjs import: a fixture loaded by a path string
// (settle-properties, engine-parity: join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')) or by a .js import (boss-hall's
// './hunt-core/fixtures/h1.js') was nobody's harness, so a play-ground.mjs edit re-proved 11 of the 37 proof guards that run it
// (measured 2026-11-29) and the nightly proved the rest. LEAN: a src/ or edge edit a fixture runs is never followed there; it stays
// the nightly's (HR_RELEASE_PROOFS=nightly-only) or a mutant anchor's (tools/guard-anchors.mjs).
// Pure apart from readHarness; no network, no database.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { importsOf as moduleImports } from '../../tests/layering.mjs';
import { namesPath, importsOf as helperImports, stripComments, touchedBy } from './guard-deps.mjs';

/** A file in a fixtures/ directory of tests/ or tools/, at any depth (guard-deps guardSources skips every one). */
export const isFixture = (p) => /^(?:tests|tools)\/(?:[^/]+\/)*fixtures\//.test(p);
const isHelperModule = (p) => /^(tests|tools)\/.+\.mjs$/.test(p);
const MODULE = /\.(m?js|ts)$/;
/* A file name as a string can spell it (the token namesPath then confirms): `accrual.js`, `play-ground.mjs`. */
const NAME_TOKEN = /[\w.@-]+\.(?:m?js|ts)(?![\w.])/g;
const plain = (n) => n.replace(/\.generated(?=\.(?:m?js|ts)$)/, '');

/** A string of `src` names `path` (namesPath), checked only when its stem (refPattern's: `.generated` and the extension off) appears. */
const named = (src, path) => src.includes(basename(path).replace(/\.(generated\.)?(js|mjs|ts|sql|css|html|json|sh)$/, '')) && namesPath(src, path);

/**
 * THE GRAPH. `files`: module path -> raw text (src/, supabase/functions/, fixtures); `sources`: guard-deps guardSources.
 * @param {{ imports?: (rel: string, text: string) => string[], harness?: (p: string) => boolean }} [o]
 *        `imports` reads a module's imports (layering's); `harness` says which files are harnesses (default: the fixtures)
 * @returns {{ sources: Map<string,string>, rev: Map<string,Set<string>>, harnesses: Map<string,string>,
 *   loaders: Map<string,Set<string>>, namers: Map<string,Set<string>>, importers: Map<string,Set<string>> }}
 *   `rev` module -> what loads it; `loaders` harness -> the sources importing it by its resolved path; `namers` harness -> the
 *   sources naming it in a path string; `importers` helper -> its importers (guard-deps importsOf)
 */
export function harnessGraph(files, sources, { imports = moduleImports, harness = isFixture } = {}) {
  const rev = new Map();
  const into = (m, k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  const edge = (from, to) => into(rev, to, from);
  const harnesses = new Map();
  for (const [p, text] of files) if (harness(p)) harnesses.set(p, stripComments(text));
  for (const [p, s] of sources) if (harness(p) && !harnesses.has(p)) harnesses.set(p, s);
  /* every module a harness may name, by file name: the graph's own and every tests/tools source */
  const byName = new Map();
  for (const p of new Set([...files.keys(), ...sources.keys()])) {
    const n = plain(basename(p));
    if (!byName.has(n)) byName.set(n, []);
    byName.get(n).push(p);
  }
  for (const [p, text] of files) for (const t of imports(p, text)) if (t !== p) edge(p, t);
  for (const [h, s] of harnesses) {
    if (!files.has(h)) for (const t of imports(h, s)) if (t !== h) edge(h, t);
    for (const m of new Set(s.match(NAME_TOKEN) || [])) for (const p of byName.get(plain(m)) || []) if (p !== h && namesPath(s, p)) edge(h, p);
  }
  /* A source importing a harness by its resolved path: `from './fixtures/h1.js'` (namesPath reads no stem under four letters,
     so h1.js has no name to be found by). A relative path into a harness's directory from outside it spells that directory
     (`fixtures/`), so only a source that does is parsed (13 ms, not 860 ms, on 1,001 sources). */
  const dirs = [...new Set([...harnesses.keys()].map((h) => `${basename(h.slice(0, h.lastIndexOf('/')))}/`))];
  const loaders = new Map();
  for (const [t, s] of sources) {
    if (dirs.some((d) => s.includes(d))) for (const h of imports(t, s)) if (h !== t && harnesses.has(h)) into(loaders, h, t);
  }
  /* A source naming a harness in a path string: engine-parity's join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs'). Read once
     here, not per diff. */
  const namers = new Map();
  for (const h of harnesses.keys()) for (const [t, s] of sources) if (t !== h && named(s, h)) into(namers, h, t);
  const importers = new Map();
  for (const [t, s] of sources) for (const h of helperImports(t, s)) into(importers, h, t);
  return { sources, rev, harnesses, loaders, namers, importers };
}

/**
 * The graph of the tree at `root` (the files harnessGraph reads), over guard-deps' `sources` of the same tree. `engine: false` reads
 * the fixtures alone, not src/ or the edge: all fixtureSide walks (no src/ or edge module loads a tests/tools file).
 */
export function readHarness(root, sources, { engine = true } = {}) {
  const files = new Map();
  const SKIP = new Set(['node_modules', '.git', '.pglite-cache', '.ci-local']);
  const walk = (rel, keep) => {
    let ents;
    try { ents = readdirSync(join(root, rel), { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const r = `${rel}/${e.name}`;
      if (e.isDirectory()) { if (!e.name.startsWith('.') && !SKIP.has(e.name) && r !== 'src/vendor') walk(r, keep || e.name === 'fixtures'); }
      else if (keep && MODULE.test(e.name)) files.set(r, readFileSync(join(root, r), 'utf8'));
    }
  };
  if (engine) for (const d of ['src', 'supabase/functions']) if (existsSync(join(root, d))) walk(d, true);
  for (const d of ['tests', 'tools']) if (existsSync(join(root, d))) walk(d, false);
  return harnessGraph(files, sources);
}

/* A guard's own side: what mutant-gate's GUARD_SIDE keeps, less .github/ (no fixture loads a workflow). */
const OWN_SIDE = /^(?:tests|tools)\//;

/**
 * THE GUARD'S OWN SIDE, THROUGH A FIXTURE: every tests/tools source a diff's own tests/ and tools/ files reach through a fixture
 * (a moved fixture, or a helper a fixture loads), with why. harnessPicks over those files alone, seeded by what touchedBy picks of
 * them; a src/ or edge file in `changed` starts nothing (LEAN, the header).
 * @param {string[]} changed
 * @param {{ graph: ReturnType<typeof harnessGraph> }} o  readHarness(root, sources, { engine: false }) holds all it walks
 * @returns {Map<string,string>}
 */
export function fixtureSide(changed, { graph }) {
  const own = changed.filter((p) => OWN_SIDE.test(p));
  if (!own.length || !graph.harnesses.size) return new Map();
  return harnessPicks(own, { graph, seeds: touchedBy(own, graph.sources).keys() });
}

/**
 * Every tests/tools source a diff reaches THROUGH A FIXTURE, with why ("loads play-ground.mjs (play-ground.mjs > accrual.js > …
 * > danger.js)"). `seeds`: what guard-deps touchedBy already picked (its helpers count: a fixture importing one is hit).
 * @param {string[]} changed
 * @param {{ graph: ReturnType<typeof harnessGraph>, seeds?: Iterable<string> }} o
 * @param {{ loads?: (t: string, src: string, fixture: string) => boolean }} [how]  does source `t` name the fixture in a path
 *        string (default: the graph's `namers`, read by namesPath); an import of its resolved path is the graph's `loaders`
 * @returns {Map<string,string>}
 */
export function harnessPicks(changed, { graph, seeds = [] }, { loads = null } = {}) {
  const namersOf = (h) => (loads ? [...graph.sources].filter(([t, s]) => t !== h && loads(t, s, h)).map(([t]) => t) : graph.namers.get(h) || []);
  const out = new Map();
  const next = (p) => graph.rev.get(p) || [];
  const via = new Map();                                   // node -> the node it loads on the way to the diff
  const seen = new Set();
  const hits = [];
  let fresh = [];
  const add = (t, why) => { if (out.has(t)) return; out.set(t, why); if (isHelperModule(t)) fresh.push(t); };
  const reach = (starts) => {
    const q = [];
    for (const s of starts) if (!seen.has(s)) { seen.add(s); q.push(s); }
    for (let i = 0; i < q.length; i++) {
      if (graph.harnesses.has(q[i])) hits.push(q[i]);
      for (const n of next(q[i])) if (!seen.has(n)) { seen.add(n); via.set(n, q[i]); q.push(n); }
    }
  };
  const chain = (h) => { const c = [h]; for (let n = via.get(h); n && c.length < 12; n = via.get(n)) c.push(n); return c.map((p) => basename(p)).join(' > '); };
  /* a changed file no module imports that a harness names (a .json it reads): the harness starts there, one step from it */
  const direct = [];
  for (const [h, s] of graph.harnesses) {
    const c = changed.find((f) => !MODULE.test(f) && named(s, f));
    if (c && !changed.includes(h)) { via.set(h, c); direct.push(h); }
  }
  reach([...changed, ...[...seeds].filter(isHelperModule), ...direct]);
  for (let done = 0; done < hits.length;) {
    fresh = [];
    for (; done < hits.length; done++) {
      const h = hits[done];
      const why = `loads ${basename(h)} (${chain(h)})`;
      /* a harness that is a source itself (only when `harness` says so: a fixture is none) is picked as what it runs */
      if (graph.sources.has(h)) add(h, `runs ${chain(h)}`);
      for (const t of graph.loaders.get(h) || []) add(t, why);
      for (const t of namersOf(h)) add(t, why);
    }
    for (let i = 0; i < fresh.length; i++) for (const t of graph.importers.get(fresh[i]) || []) add(t, `imports ${basename(fresh[i])} (${out.get(fresh[i])})`);
    /* a helper picked here that another fixture loads: that fixture runs it too */
    reach(fresh);
  }
  return out;
}
