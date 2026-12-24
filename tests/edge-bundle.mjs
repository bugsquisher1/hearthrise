#!/usr/bin/env node
// tests/edge-bundle.mjs — THE EDGE PAYLOAD ONLY SHRINKS, AND THE ENGINE READS MAPS THROUGH ITS OWN INDEX
// (architecture audit 2026-11-18, item 4).
//
//   node tests/edge-bundle.mjs                 the guard
//   node tests/edge-bundle.mjs --report        each function's bytes against its ceiling, and its biggest files
//   node tests/edge-bundle.mjs --raise "<why>" pin an unpinned function, or raise an over-ceiling one, to today's bytes
//                                              with the reason (the only way a ceiling goes up)
//   node tests/edge-bundle.mjs --write         lower every ceiling to today's bytes (never raises), drop a gone function's
//   node tests/edge-bundle.mjs --selftest      planted defects must go red, the clean controls green
//
// mutant-anchors: none — every --selftest case is planted into an in-memory payload, baseline or map index, never the tree
//
// WHY. Every hunt settle loads the hr-accrue payload: tools/pack-edge.mjs walks index.ts's imports and ships every module
// they reach. Nothing stopped a convenient import from dragging a client-only table in, and two had: the crew settle,
// dead since 2027-01-18-dead-surfaces-cut.sql, and the renderer's map index with Havora's scenery (about 96 KB together,
// cut 2026-11-18). This measures the bytes the deploy ships, per function, against a ceiling that moves up only with a
// written reason:
//   EB-1 OVER     a function's payload (pack(), after the hash stamp: the deployed bytes) is over its ceiling
//   EB-2 STALE    it is more than SLACK bytes under it: lock the cut in (--write), so the room a cut freed cannot fill
//                 again without a reason
//   EB-3 REASON   every pin and every raise in a ceiling's history states its own reason (at least MIN_WHY characters,
//                 never an earlier row's reason again); every row has bytes and a date
//   EB-4 PINNED   every edge function has a ceiling, and every ceiling names a function that exists
// and the engine's map index (src/data/world/maps/grids.js) against the renderer's (src/data/world/maps/index.js):
//   EB-5 COVERED  every map a ground names (each *_GROUNDS table in src/data/hunt-grounds.js: what groundOfHunt reads)
//                 resolves in the engine index, so no hunt loses its grid (no grid = the hunt cannot be settled)
//   EB-6 SAME     to the very rows, legend and blocks objects the renderer's index holds (===: a copy that agrees today drifts;
//                 the blocks are what the map's props block, held to its drawn mask by lintMap's L-BLOCKS, lane/solid-props)
//   EB-7 TERRAIN  an engine index entry is { id, rows, legend, blocks? } and nothing else
//   EB-8 ONE DOOR no edge payload carries the renderer's index, the packs' map index (src/data/grounds/maps.js) or a map row
//                 (a world map's maps/<id>.js, a pack's map.js): the engine imports a map's grid alone (maps/<id>.grid.js, a
//                 pack's grid.js), so the props, faces, buildings and paths drawn on a ground never ship (lane/props-off-edge
//                 2026-12-05: ~98 KB of map rows had shipped through the packs and grids.js, and one 43-byte landmark went red)
//   EB-9 FLOOR    non-vacuity: at least MIN_GROUND_MAPS ground maps read, the town (training) among them, and hr-accrue
//                 packed with at least MIN_FILES files
//
// BASELINE (tests/edge-bundle.baseline.jsonl): one signed move a line, and a function's ceiling is the sum of its lines. Written
// only by --raise and --write, which append. Until 2026-12-24 each lane appended its own absolute ceiling, and 48 of the 130
// joins that conflicted in a day conflicted there. The payload is a sum of files, so two lanes' growths add up to the merged
// tree's: git keeps both lines (.gitattributes merge=union) and the sum is the ceiling. One line on both sides counts once (its
// id). A merge that grew more than its sides declared is still EB-1; tests/merge-records.mjs plays both.
// Exit: 0 green, 1 red, 2 harness (a function did not pack).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { pack, functionNames } from '../tools/pack-edge.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASELINE = join(ROOT, 'tests', 'edge-bundle.baseline.jsonl');
export const SLACK = 4096;
export const MIN_WHY = 16;
const MIN_GROUND_MAPS = 10;
const MIN_FILES = 100;
const MAIN_FN = 'hr-accrue';
const TOWN_MAP = 'town_common';
/* The renderer's index as pack-edge names it in a payload (src/data/* ships under vendor/data/*). */
export const RENDERER_INDEX = 'vendor/data/world/maps/index.js';
/* Every file of the renderer's maps as pack-edge names it: a module in maps/ other than the engine's index (grids.js) and a
   grid (<id>.grid.js), the packs' map index and a pack's map.js. The renderer's index is one of them. */
export const MAP_ROW = /^vendor\/data\/(world\/maps\/(?!grids\.js$)(?![^/]*\.grid\.js$)[^/]+\.js|grounds\/maps\.js|grounds\/[a-z0-9_]+\/map\.js)$/;

/** Each edge function's payload: { fn: { bytes, files: [{ name, bytes }] } }, or { problems } when one does not pack. */
export async function measure() {
  const out = {};
  const problems = [];
  for (const fn of (await functionNames()).sort()) {
    const r = await pack(fn);
    if (r.problems.length) { problems.push(...r.problems.map((p) => `[${fn}] ${p}`)); continue; }
    const files = r.files.map((f) => ({ name: f.name, bytes: Buffer.byteLength(f.content) }));
    out[fn] = { bytes: files.reduce((s, f) => s + f.bytes, 0), files };
  }
  return { measured: out, problems };
}

/** The maps every ground names, and the two indexes' rows for them. */
export async function readMaps() {
  const HG = await import('../src/data/hunt-grounds.js');
  const { gridMapOf } = await import('../src/data/world/maps/grids.js');
  const { mapRowOf } = await import('../src/data/world/maps/index.js');
  const ids = new Set();
  for (const [name, table] of Object.entries(HG)) {
    if (!/_GROUNDS$/.test(name) || !table || typeof table !== 'object') continue;
    for (const g of Object.values(table)) if (g && typeof g.map === 'string') ids.add(g.map);
  }
  return { groundMapIds: [...ids].sort(), engineOf: gridMapOf, rendererOf: mapRowOf };
}

/** The baseline's lines: { id, on, fn, bytes, why, line } each, or { line, bad } for one the tool would not write. Pure. */
export function readMoves(text) {
  const out = [];
  const seen = new Map();
  String(text).split('\n').forEach((raw, i) => {
    const t = raw.trim();
    const line = i + 1;
    if (!t || t.startsWith('#')) return;
    let e;
    try { e = JSON.parse(t); } catch { out.push({ line, bad: 'it is not JSON' }); return; }
    if (!e || typeof e !== 'object' || !/^[0-9a-f]{8}$/.test(String(e.id)) || typeof e.fn !== 'string' || !e.fn) { out.push({ line, bad: 'it has no id or function' }); return; }
    if (!Number.isInteger(e.bytes) || e.bytes === 0) { out.push({ line, bad: 'its bytes are not a whole number other than 0' }); return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.on || ''))) { out.push({ line, bad: 'it has no date (on: YYYY-MM-DD)' }); return; }
    const was = seen.get(e.id);
    if (was) { if (was.text !== t) out.push({ line, bad: `its id ${e.id} is line ${was.line}'s, with another move or reason` }); return; }
    seen.set(e.id, { text: t, line });
    out.push({ id: e.id, on: e.on, fn: e.fn, bytes: e.bytes, why: typeof e.why === 'string' ? e.why.trim() : '', line });
  });
  return out;
}

/** Each function's ceiling, the sum of its moves: { fn: bytes }. A function whose moves sum to 0 was dropped. Pure. */
export function ceilingsOf(moves) {
  const out = {};
  for (const m of moves) if (!m.bad) out[m.fn] = (out[m.fn] || 0) + m.bytes;
  for (const [fn, n] of Object.entries(out)) if (n === 0) delete out[fn];
  return out;
}

export const readBaseline = () => readMoves(existsSync(BASELINE) ? readFileSync(BASELINE, 'utf8') : '');

const kb = (n) => (n / 1024).toFixed(1) + ' KB';

/** Every problem with `measured` against the baseline's `moves` and the two map indexes. Pure. */
export function verdict({ measured, moves, maps }) {
  const problems = [];
  const ceilings = ceilingsOf(moves);

  const seen = new Set();
  for (const m of moves) {
    if (m.bad) { problems.push(`EB-3 tests/edge-bundle.baseline.jsonl line ${m.line} is not a line the tool writes (${m.bad})`); continue; }
    const why = m.why.toLowerCase();
    if (m.bytes > 0 && why.length < MIN_WHY) {
      problems.push(`EB-3 line ${m.line} raises ${m.fn}'s ceiling by ${m.bytes} with no reason `
        + `(at least ${MIN_WHY} characters): raise only with node tests/edge-bundle.mjs --raise "<what grew and why>"`);
    } else if (m.bytes > 0 && seen.has(m.fn + ' ' + why)) {
      problems.push(`EB-3 line ${m.line} raises ${m.fn}'s ceiling on an earlier line's reason ("${m.why.slice(0, 80)}"): each raise names its own`);
    }
    if (why) seen.add(m.fn + ' ' + why);
  }
  for (const [fn, n] of Object.entries(ceilings)) {
    if (!measured[fn]) problems.push(`EB-4 ${fn} has a ceiling but no edge function: run node tests/edge-bundle.mjs --write to drop it`);
    else if (n < 0) problems.push(`EB-3 ${fn}'s lines sum to ${n}: a line is missing`);
  }

  for (const [fn, m] of Object.entries(measured)) {
    const ceiling = ceilings[fn] ?? null;
    if (ceiling === null) {
      problems.push(`EB-4 ${fn} (${m.bytes} bytes) has no ceiling: pin it with node tests/edge-bundle.mjs --raise "<why>"`);
      continue;
    }
    if (m.bytes > ceiling) {
      problems.push(`EB-1 ${fn} ships ${m.bytes} bytes, ${m.bytes - ceiling} over its ceiling of ${ceiling} (${kb(ceiling)}). `
        + 'Find what the edge newly reaches (node tests/edge-bundle.mjs --report; node tools/pack-edge.mjs ' + fn + ' --check). '
        + 'If it belongs there, raise it with node tests/edge-bundle.mjs --raise "<what grew and why>".');
    } else if (m.bytes < ceiling - SLACK) {
      problems.push(`EB-2 ${fn} ships ${m.bytes} bytes, ${ceiling - m.bytes} under its ceiling of ${ceiling} (slack ${SLACK}): `
        + 'lock the cut in with node tests/edge-bundle.mjs --write');
    }
    if (m.files.some((f) => f.name === RENDERER_INDEX)) {
      problems.push(`EB-8 ${fn} ships ${RENDERER_INDEX}, the renderer's map index with every map's scenery. The engine reads `
        + 'maps through src/data/world/maps/grids.js (src/core/hunt-ground.js); find the import that reaches index.js and point it there.');
    }
    const rows = m.files.filter((f) => f.name !== RENDERER_INDEX && MAP_ROW.test(f.name)).map((f) => f.name);
    if (rows.length) {
      problems.push(`EB-8 ${fn} ships ${rows.length} map row file(s) (${rows.slice(0, 3).join(', ')}${rows.length > 3 ? ', ...' : ''}): the props, `
        + 'faces and paths drawn on a ground. The engine imports a map\'s grid alone (maps/<id>.grid.js, a pack\'s grid.js); find the import '
        + 'that reaches the map row (a pack\'s `map` is its ./grid.js) and point it at the grid.');
    }
  }
  const main = measured[MAIN_FN];
  if (!main || main.files.length < MIN_FILES) {
    problems.push(`EB-9 ${MAIN_FN} packed ${main ? main.files.length : 0} file(s), under ${MIN_FILES}: the measure is reading the wrong tree`);
  }

  const { groundMapIds, engineOf, rendererOf } = maps;
  if (groundMapIds.length < MIN_GROUND_MAPS || !groundMapIds.includes(TOWN_MAP)) {
    problems.push(`EB-9 only ${groundMapIds.length} ground map(s) read${groundMapIds.includes(TOWN_MAP) ? '' : `, ${TOWN_MAP} not among them`}: `
      + 'the *_GROUNDS tables of src/data/hunt-grounds.js are not being read');
  }
  for (const id of groundMapIds) {
    const e = engineOf(id);
    const r = rendererOf(id);
    if (!e) {
      problems.push(`EB-5 a ground is fought on map ${id}, which src/data/world/maps/grids.js does not hold: its hunt has no grid `
        + 'and settles nothing. Add its row there.');
      continue;
    }
    const keys = Object.keys(e).sort().join(',');
    if ((keys !== 'id,legend,rows' && keys !== 'blocks,id,legend,rows') || e.id !== id) {
      problems.push(`EB-7 the engine index's ${id} carries {${keys}}${e.id !== id ? ` as id ${e.id}` : ''}: an entry is { id, rows, legend, blocks? } and nothing else`);
    }
    if (!r) {
      problems.push(`EB-6 the renderer's index has no map ${id}: nothing draws the ground a hunt is fought on`);
    } else if (e.rows !== r.rows || e.legend !== r.legend || e.blocks !== r.blocks) {
      problems.push(`EB-6 the engine index's ${id} ${e.rows !== r.rows ? 'rows are' : e.legend !== r.legend ? 'legend is' : 'blocks are'} not the renderer's own: the grid `
        + 'the server walks and the ground the client draws can drift. Take each from the map\'s one source (a map row\'s blocks: grid.blocks).');
    }
  }
  return problems;
}

function report(measured, moves) {
  const ceilings = ceilingsOf(moves);
  for (const [fn, m] of Object.entries(measured)) {
    const ceiling = ceilings[fn] ?? null;
    console.log(`${fn}: ${m.bytes} bytes (${kb(m.bytes)}), ${m.files.length} files; ceiling ${ceiling ?? 'none'}`
      + (ceiling === null ? '' : ` (${m.bytes - ceiling >= 0 ? '+' : ''}${m.bytes - ceiling})`));
    for (const f of [...m.files].sort((a, b) => b.bytes - a.bytes).slice(0, 15)) console.log(`  ${String(f.bytes).padStart(8)}  ${f.name}`);
  }
}

const today = () => new Date().toISOString().slice(0, 10);

/** --raise and --write. Returns the moves to append; never raises without `why`, never lowers on --raise. Pure but for the ids. */
export function rewrite(measured, moves, { raiseWhy = null, on = today() } = {}) {
  const ceilings = ceilingsOf(moves);
  const add = [];
  const notes = [];
  const move = (fn, bytes, why, note) => { add.push({ on, fn, bytes, why }); notes.push(`${fn}: ${note}`); };
  for (const [fn, n] of Object.entries(ceilings)) {
    if (!measured[fn] && raiseWhy === null) move(fn, -n, 'dropped (no such function)', 'dropped (no such function)');
  }
  for (const [fn, m] of Object.entries(measured)) {
    const ceiling = ceilings[fn] ?? null;
    if (raiseWhy !== null && (ceiling === null || m.bytes > ceiling)) {
      move(fn, m.bytes - (ceiling || 0), raiseWhy, `${ceiling === null ? 'pinned' : 'raised'} to ${m.bytes}${ceiling === null ? '' : ` (+${m.bytes - ceiling})`}`);
    } else if (raiseWhy === null && ceiling !== null && m.bytes < ceiling) {
      move(fn, m.bytes - ceiling, `cut locked in (${ceiling - m.bytes} bytes)`, `lowered to ${m.bytes} (-${ceiling - m.bytes})`);
    }
  }
  /* the id is the move's own and its place's: two lanes' lines never share one, and one line cherry-picked to both sides counts once */
  const taken = moves.map((m) => m.id).join();
  return { add: add.map((m) => ({ id: createHash('sha256').update(JSON.stringify([taken, m])).digest('hex').slice(0, 8), ...m })), notes };
}

function selftest(measured, maps) {
  /* moves as the tool writes them, read back by its own reader */
  let nth = 0;
  const line = (fn, bytes, why, on = '2026-11-18') => JSON.stringify({ id: (++nth).toString(16).padStart(8, '0'), on, fn, bytes, why });
  const PIN = 'the first pin of this function';
  const main = measured[MAIN_FN];
  const pins = Object.fromEntries(Object.entries(measured).map(([fn, m]) => [fn, [line(fn, m.bytes, PIN)]]));
  const fileOf = (rows) => readMoves(Object.values(rows).flat().join('\n'));
  const atCeiling = fileOf(pins);
  const withBytes = (fn, bytes) => ({ ...measured, [fn]: { ...measured[fn], bytes } });
  const withRows = (fn, rows) => fileOf({ ...pins, [fn]: rows });
  const realFile = (p) => readFileSync(join(ROOT, p), 'utf8');
  /* the renderer's index pulled back into the payload, with Havora's scenery: the real bytes of the files it would bring */
  const back = ['src/data/world/maps/index.js', 'src/data/world/maps/town_common.js', 'src/data/world/town/sites.js', 'src/data/world/stations.js'];
  const extra = back.map((p) => ({ name: 'vendor/' + p.slice(4), bytes: Buffer.byteLength(realFile(p)) }));
  const pulledBack = { ...measured, [MAIN_FN]: { files: [...main.files, ...extra], bytes: main.bytes + extra.reduce((s, f) => s + f.bytes, 0) } };
  /* one map row back in the payload (a pack pointing its `map` at ./map.js again, grids.js importing a world map's row), at its
     real bytes, the ceiling raised to carry them so EB-8 alone must see it */
  const withRow = (p) => {
    const f = { name: 'vendor/' + p.slice(4), bytes: Buffer.byteLength(realFile(p)) };
    return { measured: { ...measured, [MAIN_FN]: { files: [...main.files, f], bytes: main.bytes } }, moves: atCeiling, maps };
  };
  const engineWith = (id, entry) => (x) => (x === id ? entry : maps.engineOf(x));
  const slake = maps.engineOf('the_slake');
  const wick = maps.engineOf('wickstead');
  const town = maps.engineOf(TOWN_MAP);
  const cellarWhole = maps.rendererOf('mill_cellar');
  const rowWith = (id, row) => (x) => (x === id ? row : maps.rendererOf(x));
  const cases = [
    ['clean: every function at its ceiling', { measured, moves: atCeiling, maps }, null],
    ['one byte over the ceiling', { measured: withBytes(MAIN_FN, main.bytes + 1), moves: atCeiling, maps }, 'EB-1'],
    ['a cut inside the slack is allowed', { measured: withBytes(MAIN_FN, main.bytes - SLACK), moves: atCeiling, maps }, null],
    ['a cut past the slack, not locked in', { measured: withBytes(MAIN_FN, main.bytes - SLACK - 1), moves: atCeiling, maps }, 'EB-2'],
    ['a raise with no reason', { measured, moves: withRows(MAIN_FN, [line(MAIN_FN, main.bytes - 100, PIN), line(MAIN_FN, 100, '')]), maps }, 'EB-3'],
    ['a raise on an earlier reason', { measured, moves: withRows(MAIN_FN, [line(MAIN_FN, main.bytes - 100, PIN), line(MAIN_FN, 100, PIN)]), maps }, 'EB-3'],
    ['a lowering row needs no new reason', { measured, moves: withRows(MAIN_FN, [line(MAIN_FN, main.bytes + 100, PIN), line(MAIN_FN, -100, 'cut locked in')]), maps }, null],
    ['a function with no ceiling', { measured, moves: withRows(MAIN_FN, []), maps }, 'EB-4'],
    ['a line edited by hand, its bytes a word', { measured, moves: withRows(MAIN_FN, [pins[MAIN_FN][0], '{"id":"0000ffff","on":"2026-11-19","fn":"hr-accrue","bytes":"lots","why":"a planted line of no use"}']), maps }, 'EB-3'],
    ['one id on two different lines', { measured, moves: withRows(MAIN_FN, [line(MAIN_FN, main.bytes - 100, PIN), line(MAIN_FN, 100, 'a planted growth to raise').replace(/"id":"[0-9a-f]+"/, '"id":"' + JSON.parse(pins[MAIN_FN][0]).id + '"'), pins[MAIN_FN][0]]), maps }, 'EB-3'],
    ['one line on both sides of a merge counts once', { measured, moves: withRows(MAIN_FN, [pins[MAIN_FN][0], pins[MAIN_FN][0]]), maps }, null],
    ['a ceiling for a function that is gone', { measured, moves: withRows('hr-gone', [line('hr-gone', 5000, PIN)]), maps }, 'EB-4'],
    ["the renderer's map index back in the payload", { measured: pulledBack, moves: atCeiling, maps }, 'EB-8'],
    ['... and its bytes over the ceiling', { measured: pulledBack, moves: atCeiling, maps }, 'EB-1'],
    ["a pack's map row in the payload (its props)", withRow('src/data/grounds/krells_hold/map.js'), 'EB-8'],
    ["a world map's row in the payload", withRow('src/data/world/maps/mosslight_glade.js'), 'EB-8'],
    ["the packs' map index in the payload", withRow('src/data/grounds/maps.js'), 'EB-8'],
    ['a grid in the payload is the engine\'s own', withRow('src/data/world/maps/mosslight_glade.grid.js'), null],
    ["a ground's map missing from the engine index", { measured, moves: atCeiling, maps: { ...maps, engineOf: engineWith('the_slake', null) } }, 'EB-5'],
    ['the engine index holds a copy of the town legend', { measured, moves: atCeiling, maps: { ...maps, engineOf: engineWith(TOWN_MAP, { ...town, legend: { ...town.legend } }) } }, 'EB-6'],
    ['the engine index holds a copy of a ground pack\'s rows', { measured, moves: atCeiling, maps: { ...maps, engineOf: engineWith('the_slake', { ...slake, rows: [...slake.rows] }) } }, 'EB-6'],
    ['the engine index carries a map whole', { measured, moves: atCeiling, maps: { ...maps, engineOf: engineWith('mill_cellar', cellarWhole) } }, 'EB-7'],
    /* lane/solid-props: the server walks what the props block only while the grid's blocks are the map row's own */
    ['the engine index holds a copy of a ground\'s blocks', { measured, moves: atCeiling, maps: { ...maps, engineOf: engineWith('wickstead', { ...wick, blocks: [...wick.blocks] }) } }, 'EB-6'],
    ['a map row that does not take its grid\'s blocks', { measured, moves: atCeiling, maps: { ...maps, rendererOf: rowWith('wickstead', (({ blocks: _b, ...r }) => r)(maps.rendererOf('wickstead'))) } }, 'EB-6'],
    ['the engine index carries blocks and one key more', { measured, moves: atCeiling, maps: { ...maps, engineOf: engineWith('wickstead', { ...wick, objects: [] }) } }, 'EB-7'],
    ['the ground tables not read', { measured, moves: atCeiling, maps: { ...maps, groundMapIds: maps.groundMapIds.filter((id) => id !== TOWN_MAP).slice(0, 3) } }, 'EB-9'],
    ['hr-accrue barely packed', { measured: { ...measured, [MAIN_FN]: { files: main.files.slice(0, 3), bytes: main.bytes } }, moves: atCeiling, maps }, 'EB-9'],
  ];
  let bad = 0;
  for (const [name, input, want] of cases) {
    const got = verdict(input);
    const ok = want === null ? got.length === 0 : got.some((g) => g.startsWith(want));
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${name} → ${got[0] ? got[0].slice(0, 110) : 'GREEN'} (want ${want || 'GREEN'})`);
  }
  /* the writer: --raise never lowers, --write never raises, and neither moves without the other's condition */
  const up = withBytes(MAIN_FN, main.bytes + 10);
  const down = withBytes(MAIN_FN, main.bytes - 10);
  const after = (m, opts) => [...atCeiling, ...rewrite(m, atCeiling, opts).add];
  const why = 'a planted growth to raise';
  const writes = [
    ['--write does not raise', after(up), (b) => ceilingsOf(b)[MAIN_FN] === main.bytes],
    ['--write lowers', after(down), (b) => ceilingsOf(b)[MAIN_FN] === main.bytes - 10],
    ['--raise raises with its reason', after(up, { raiseWhy: why }),
      (b) => ceilingsOf(b)[MAIN_FN] === main.bytes + 10 && verdict({ measured: up, moves: b, maps }).length === 0],
    ['--raise does not lower', after(down, { raiseWhy: why }), (b) => ceilingsOf(b)[MAIN_FN] === main.bytes],
    ['--write drops a gone function', [...withRows('hr-gone', [line('hr-gone', 5000, PIN)]), ...rewrite(measured, withRows('hr-gone', [line('hr-gone', 5000, PIN)])).add],
      (b) => !('hr-gone' in ceilingsOf(b))],
  ];
  for (const [name, b, test] of writes) {
    const ok = test(b);
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${name}`);
  }
  const total = cases.length + writes.length;
  if (bad) { console.error(`✗ edge-bundle --selftest: ${bad} of ${total} case(s) wrong`); return 1; }
  console.log(`✓ edge-bundle --selftest: all ${total} cases behave`);
  return 0;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const { measured, problems: packProblems } = await measure();
  if (packProblems.length) {
    for (const p of packProblems) console.error('✗ HARNESS ' + p);
    console.error('✗ edge-bundle: a function did not pack (node tools/pack-edge.mjs --check names it)');
    process.exit(2);
  }
  const maps = await readMaps();
  if (args.includes('--selftest')) process.exit(selftest(measured, maps));
  const raiseAt = args.indexOf('--raise');
  if (raiseAt >= 0 || args.includes('--write')) {
    const raiseWhy = raiseAt >= 0 ? String(args[raiseAt + 1] || '').trim() : null;
    if (raiseWhy !== null && raiseWhy.length < MIN_WHY) {
      console.error(`✗ --raise needs its reason: node tests/edge-bundle.mjs --raise "<what grew and why, at least ${MIN_WHY} characters>"`);
      process.exit(1);
    }
    const { add, notes } = rewrite(measured, readBaseline(), { raiseWhy });
    const was = existsSync(BASELINE) ? readFileSync(BASELINE, 'utf8') : '';
    if (add.length) writeFileSync(BASELINE, was + (was && !was.endsWith('\n') ? '\n' : '') + add.map((m) => JSON.stringify(m)).join('\n') + '\n');
    console.log(notes.length ? notes.join('\n') : 'edge-bundle: no ceiling moved');
  }
  if (args.includes('--report')) report(measured, readBaseline());
  const problems = verdict({ measured, moves: readBaseline(), maps });
  for (const p of problems) console.error('✗ ' + p);
  if (problems.length) process.exit(1);
  const ceilings = ceilingsOf(readBaseline());
  console.log(`✓ edge-bundle: ${Object.entries(measured).map(([fn, m]) => `${fn} ${m.bytes} of ${ceilings[fn]} bytes`).join(', ')}; `
    + `${maps.groundMapIds.length} ground maps read through the engine's own index`);
}
