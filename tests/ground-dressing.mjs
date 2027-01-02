#!/usr/bin/env node
// mutant-rule-functions: pure
// ═════════════════════════════════════════════════════════════════
// tests/ground-dressing.mjs — A HUNTING GROUND'S FLOOR IS NOT ONE TILE, AND ITS WEAR AND ITS STORY ARE ROWS (lane/ground-variety;
// Tyler 2026-12-06: "floor textures are noticeably repetitive"; cracks, puddles, drains, bones, wall variations and story props
// so each ground is memorable).
//
//   node tests/ground-dressing.mjs            the rules
//   node tests/ground-dressing.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Ground dressing - no floor repeats one tile, every ground dressed, clustered, on legal cells, never on a step
// ci-run: node tests/ground-dressing.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ground-dressing.mjs --mutate
//
// mutant-anchors: src/data/world/dressing/dress.js src/data/world/dressing/index.js src/data/world/maps/index.js src/world/core/ground-variety.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   DR-1  NO FLOOR IS ONE TILE: on every shipped hunt map, no single floor tile (the painted floor's plain tile, or any variant) is drawn
//         over more than MAX_SHARE of its walkable cells (compose.js groundTiles, the tiles the renderer draws)
//   DR-2  EVERY GROUND IS DRESSED: each shipped hunt map has dressing rows that lay at least MIN_PIECES_PER_100 pieces a hundred walkable
//         cells, of at least MIN_KINDS sprites
//   DR-3  LEGAL AND OPEN: every dressing piece is a real sprite of an open class (a decal lies flat, a hung sprite hangs) on one whole
//         tile, on a floor cell (a hung one on a wall over floor), never on the hero's start, an exit, a spawn tile or the patrol path,
//         never on an authored prop's tile and never two on one tile
//   DR-4  THE SAME MAP EVERY LOAD: the same rows on the same map lay the same pieces, in the same order
//   DR-5  IT GATHERS WHERE LITTER GATHERS (a fixture map): an `edge`, `wallrow`, `shore`, `corner`, `lane`, `open` or `wall` row lays
//         only on cells that are so, a `box` and a `near` row only inside them, and a scatter is CLUSTERED (its pieces' mean nearest
//         neighbour is well under a uniform scatter's)
//   DR-7  OPEN GROUND STAYS BARE AND PROPS GATHER: laid pieces a hundred walkable cells at most MAX_PER_100 (6 outdoors, 12 indoors), at most
//         MAX_ISOLATED of them standing alone, no one sprite over MAX_ONE_KIND of a big ground's pieces, none spaced like a grid (Clark-Evans)
//   DR-8  ONLY THE GROUND IN USE IS LAID: the client's maps arrive (src/world/hunt-maps.js) with none laid, and the first read of one lays it once. All of
//         them at once held the page 70 ms as the town opened (2027-01-01)
//   DR-6  RUNS AND STORIES: a `line` row lays a straight run, an `at` row exactly its tiles, a `beneath` row one piece under each object
// ═════════════════════════════════════════════════════════════════
import { runPureGuard, ROOT } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { openManifest } from '../src/data/world/art-budget.js';

const MAX_SHARE = 0.25;
const MIN_PIECES_PER_100 = 1;
const MAX_PER_100 = { outdoor: 6, indoor: 12 };   /* laid pieces a hundred walkable cells: open ground is left bare */
const MAX_ISOLATED = 0.2;                         /* of the laid pieces, the share with no other piece within 3 tiles */
const MAX_ONE_KIND = 0.4;                         /* of the laid pieces, the share one sprite may be (a field of one prop) */
const MAX_SPACING = 1.15;                         /* Clark-Evans R of the laid pieces: over 1 spreads more evenly than chance */
const BIG = 40;                                   /* the last two rules read grounds with this many pieces or more */
const MIN_KINDS = 3;
const OPEN = ['decal', 'hanging', 'small', 'loot', 'wallcap'];

async function pure(base) {
  const out = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  /* DR-8, before anything else here reads a map: every row made with its own `laid` reader is watched */
  const define = Object.defineProperties, read = [];
  let lazy = 0;
  Object.defineProperties = (o, props) => {
    if (props.laid && props.laid.get && o.rows) { lazy++; const of = props.objects.get; props = { ...props, objects: { ...props.objects, get: () => { read.push(o.id); return of(); } } }; }
    return define(o, props);
  };
  try { await imp('src/world/hunt-maps.js'); } finally { Object.defineProperties = define; }
  if (!lazy) out.push('DR-8 every ground is laid as the maps load: none waits to be read');
  if (read.length) out.push('DR-8 laid as the maps load, with no hero on it: ' + [...new Set(read)].join(', '));
  const [bookm, maps, terrain, compose, mapc, sets, dress, dressing] = await Promise.all(['src/world/core/book.js', 'src/data/world/maps/index.js',
    'src/data/world/drawn.js', 'src/world/core/compose.js', 'src/world/core/map-compile.js', 'src/data/world/atlas-sets.js',
    'src/data/world/dressing/dress.js', 'src/data/world/dressing/index.js'].map(imp));
  const manifests = {};
  for (const set of sets.LOADED_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  const book = bookm.createBook(manifests);
  const tables = { materials: terrain.MATERIALS, sprites: book.sprites, openClasses: terrain.OPEN_CLASSES, treeClasses: terrain.TREE_CLASSES, lights: terrain.LIGHTS, terrains: book.terrains };
  /* a staged ground is read from the day it has dressing rows, so its opening finds nothing new (Quickthorn Maze, 2026-12-23) */
  const hunts = [...maps.WORLD_MAPS, ...maps.STAGED_MAPS.filter((m) => dressing.DRESSING[m.id]).map(dressing.dressed)].filter((m) => m.kind === 'hunt');

  /* an arena's swept sand is bare on purpose, painted whole (tools/world-art/arena-ground.mjs): nothing lies where two parties fight */
  const ARENAS = new Set(Object.values((await imp('src/data/arena.js')).ARENA_FIELDS).map((f) => f.map));
  for (const row of hunts) {
    const m = mapc.compileMap(row, tables);
    const walk = new Set();
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const mat = terrain.MATERIALS[m.ground[y * m.w + x]]; if (mat && !mat.solid) walk.add(x + ',' + y); }
    /* DR-1 */
    const cnt = new Map();
    for (const t of compose.groundTiles(m, book, tables, 32).tiles) {
      if (t.set === undefined || !walk.has(t.x / 32 + ',' + t.y / 32)) continue;
      const k = t.set + ':' + t.sx + ':' + t.sy;
      cnt.set(k, (cnt.get(k) || 0) + 1);
    }
    const top = Math.max(0, ...cnt.values());
    if (top / walk.size > MAX_SHARE) out.push('DR-1 ' + row.id + ': one floor tile is drawn on ' + (100 * top / walk.size).toFixed(1) + '% of its ' + walk.size + ' walkable cells (at most ' + 100 * MAX_SHARE + '%)');
    /* DR-2 */
    const rules = dressing.DRESSING[row.id];
    const laid = row.laid || [];
    const authoredRow = { ...row, objects: row.objects.filter((o) => !laid.includes(o)) };
    const own = laid;
    const per100 = (100 * own.length) / walk.size;
    if (!rules && ARENAS.has(row.id)) continue;
    if (!rules) out.push('DR-2 ' + row.id + ' has no dressing rows');
    else if (per100 < MIN_PIECES_PER_100 || new Set(own.map((o) => o.id)).size < MIN_KINDS) {
      out.push('DR-2 ' + row.id + ': ' + own.length + ' pieces of ' + new Set(own.map((o) => o.id)).size + ' kinds on ' + walk.size + ' walkable cells (want ' + MIN_PIECES_PER_100 + ' a hundred, ' + MIN_KINDS + '+ kinds)');
    }
    /* DR-7 */
    if (laid.length) {
      const dens = laid.length / walk.size, cap = row.outdoor ? MAX_PER_100.outdoor : MAX_PER_100.indoor;
      if (100 * dens > cap) out.push('DR-7 ' + row.id + ': ' + (100 * dens).toFixed(1) + ' laid pieces a hundred walkable cells (at most ' + cap + ': leave the open ground bare)');
      const near3 = (a) => laid.some((b) => b !== a && Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 3);
      const iso = laid.filter((a) => !near3(a)).length / laid.length;
      if (iso > MAX_ISOLATED) out.push('DR-7 ' + row.id + ': ' + (100 * iso).toFixed(0) + '% of its laid pieces stand alone (at most ' + 100 * MAX_ISOLATED + '%: props gather in clusters)');
      if (laid.length >= BIG) {
        const kinds = {}; for (const o of laid) kinds[o.id] = (kinds[o.id] || 0) + 1;
        const top = Math.max(...Object.values(kinds)) / laid.length;
        if (top > MAX_ONE_KIND) out.push('DR-7 ' + row.id + ': one sprite is ' + (100 * top).toFixed(0) + '% of its laid pieces (at most ' + 100 * MAX_ONE_KIND + '%: no field of one prop)');
        const nn = laid.map((a) => Math.min(...laid.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y)))).reduce((a, b) => a + b, 0) / laid.length;
        const R = nn / (0.5 / Math.sqrt(dens));
        if (R > MAX_SPACING) out.push('DR-7 ' + row.id + ': its laid pieces are spaced like a grid, R ' + R.toFixed(2) + ' (at most ' + MAX_SPACING + ')');
      }
    }
    /* DR-3 (the row shown is the dressed one: every piece of it, authored or laid, is checked for the laid ones only) */
    const authored = new Set(authoredRow.objects.map((o) => o.x + ',' + o.y));
    const kept = new Set([...(row.spawns || []).map(([x, y]) => x + ',' + y), ...(row.exits || []).map((e) => e.x + ',' + e.y), row.start ? row.start[0] + ',' + row.start[1] : '',
      ...(row.path || []).map(([x, y]) => x + ',' + y)]);
    const seen = new Set();
    for (const o of laid) {
      const k = o.x + ',' + o.y, s = tables.sprites[o.id];
      const why = !s ? 'is no sprite in any atlas' : !OPEN.includes(s.class) ? 'is class ' + s.class + ' (a laid piece must never block a step)' : (s.footprint || [1, 1]).join() !== '1,1' ? 'is not one tile'
        : kept.has(k) ? 'stands on the start, an exit, a spawn tile or the path' : authored.has(k) ? 'stands on an authored prop\'s tile' : seen.has(k) ? 'shares a tile with another piece'
          : s.class === 'hanging' ? (!terrain.MATERIALS[row.legend[row.rows[o.y][o.x]]].solid ? 'hangs over floor, not on a wall' : '') : (terrain.MATERIALS[row.legend[row.rows[o.y][o.x]]].solid ? 'lies on a wall or water' : '');
      if (why) out.push('DR-3 ' + row.id + ': ' + o.id + ' at ' + k + ' ' + why);
      seen.add(k);
    }
    /* DR-8 */
    if (row.objects !== row.objects) out.push('DR-8 ' + row.id + ' is laid again on every read');
    /* DR-4 */
    if (rules && JSON.stringify(dress.dressObjects(authoredRow, rules)) !== JSON.stringify(laid)) out.push('DR-4 ' + row.id + ': the same rows laid different pieces the second time');
  }

  /* DR-1 on a bare floor of 40 x 40 as well: since every ground was painted (2026-12-27) no map lays enough of a varied floor to show a stuck pick */
  const vary = await imp('src/world/core/ground-variety.js'), picks = new Map();
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const i = vary.varietyIndex(0, x, y, 7); picks.set(i, (picks.get(i) || 0) + 1); }
  const most = Math.max(...picks.values()) / 1600;
  if (most > MAX_SHARE) out.push('DR-1 a varied floor draws one tile on ' + (100 * most).toFixed(1) + '% of its cells (at most ' + 100 * MAX_SHARE + '%)');

  /* DR-5, DR-6: a fixture map: a 40 x 30 hall with a wall block, a water pool and a one-tile lane */
  const rowsF = [];
  for (let y = 0; y < 30; y++) {
    let r = '';
    for (let x = 0; x < 40; x++) {
      const wall = x === 0 || y === 0 || x === 39 || y === 29 || (x >= 15 && x <= 22 && y >= 8 && y <= 12);
      const water = x >= 26 && x <= 31 && y >= 16 && y <= 21;
      const lane = y >= 24 && y <= 28 && x >= 10 && x <= 30 && !(y === 26);
      r += wall || lane ? '#' : water ? '~' : '.';
    }
    rowsF.push(r);
  }
  const fx = { rows: rowsF, legend: { '#': 'rock', '.': 'flagstone', '~': 'sewage' }, objects: [{ id: 'barrels', x: 5, y: 5 }], spawns: [[3, 3]], start: [1, 14], exits: [{ x: 1, y: 20 }], path: [[8, 14], [12, 14]] };
  const at = (x, y) => rowsF[y][x];
  const solid = (x, y) => (x < 0 || y < 0 || x > 39 || y > 29) || at(x, y) === '#' || at(x, y) === '~';
  const wallish = (x, y) => x < 0 || y < 0 || x > 39 || y > 29 || at(x, y) === '#';
  const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const preds = {
    edge: (x, y) => !solid(x, y) && N4.some(([dx, dy]) => wallish(x + dx, y + dy)),
    wallrow: (x, y) => !solid(x, y) && wallish(x, y - 1),
    shore: (x, y) => !solid(x, y) && N4.some(([dx, dy]) => at(x + dx, y + dy) === '~'),
    open: (x, y) => !solid(x, y) && [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]].every(([dx, dy]) => !solid(x + dx, y + dy)),
    lane: (x, y) => !solid(x, y) && ((solid(x, y - 1) && solid(x, y + 1)) || (solid(x - 1, y) && solid(x + 1, y))),
    corner: (x, y) => !solid(x, y) && [[0, -1, -1, 0], [0, -1, 1, 0], [0, 1, -1, 0], [0, 1, 1, 0]].some(([ax, ay, bx, by]) => solid(x + ax, y + ay) && solid(x + bx, y + by)),
    wall: (x, y) => wallish(x, y) && !solid(x, y + 1),
  };
  for (const [where, pred] of Object.entries(preds)) {
    const got = dress.dressObjects(fx, [{ id: 'a', where, clusters: 5, per: [2, 3], spread: 2, gap: 4, seed: 3 }]);
    const bad = got.filter((o) => !pred(o.x, o.y));
    if (!got.length) out.push('DR-5 a `' + where + '` row laid nothing on the fixture');
    else if (bad.length) out.push('DR-5 a `' + where + '` row laid ' + bad.length + ' of ' + got.length + ' pieces off its cells (first ' + bad[0].x + ',' + bad[0].y + ')');
  }
  const all = dress.dressObjects(fx, [{ id: 'a', where: 'floor', clusters: 6, per: [3, 4], spread: 2, gap: 7, seed: 5 }]);
  const nn = all.map((p) => Math.min(...all.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.y - q.y)))).reduce((a, b) => a + b, 0) / Math.max(1, all.length);
  if (all.length < 10 || nn > 2.4) out.push('DR-5 a cluster row\'s pieces are ' + nn.toFixed(2) + ' tiles from their nearest neighbour on average over ' + all.length + ' pieces (clustered is under 2.4: this reads as uniform noise)');
  const boxed = dress.dressObjects(fx, [{ id: 'a', where: 'floor', box: [3, 3, 10, 10], clusters: 4, per: [2, 3], spread: 2, gap: 2, seed: 1 }]);
  if (!boxed.length || boxed.some((o) => o.x < 3 || o.y < 3 || o.x > 10 || o.y > 10)) out.push('DR-5 a `box` row laid outside its box');
  const nearRow = dress.dressObjects(fx, [{ id: 'a', where: 'floor', near: { id: 'barrels', r: 3 }, clusters: 3, per: [1, 2], spread: 1, gap: 2, seed: 1 }]);
  if (!nearRow.length || nearRow.some((o) => Math.max(Math.abs(o.x - 5), Math.abs(o.y - 5)) > 3)) out.push('DR-5 a `near` row laid outside its radius');
  const guarded = dress.dressObjects(fx, [{ id: 'a', where: 'floor', clusters: 60, per: [3, 4], spread: 3, gap: 1, seed: 2 }]);
  const keptF = new Set(['3,3', '1,14', '1,20', '8,14', '9,14', '10,14', '11,14', '12,14', '5,5']);
  const hit = guarded.find((o) => keptF.has(o.x + ',' + o.y));
  if (hit) out.push('DR-5 a scatter laid on ' + hit.x + ',' + hit.y + ' (the start, an exit, a spawn tile, the path or a prop)');
  if (new Set(guarded.map((o) => o.x + ',' + o.y)).size !== guarded.length) out.push('DR-5 a scatter laid two pieces on one tile');

  const run = dress.dressObjects(fx, [{ id: 'g', line: [3, 25, 3, 28] }]);
  if (run.length !== 4 || run.some((o, i) => o.x !== 3 || o.y !== 25 + i)) out.push('DR-6 a `line` row did not lay its straight run (got ' + JSON.stringify(run) + ')');
  const diag = dress.dressObjects(fx, [{ id: 'g', line: [3, 14, 7, 18], every: 2 }]);
  if (diag.length !== 3 || diag.some((o) => o.x - 3 !== o.y - 14)) out.push('DR-6 a diagonal `line` row with `every` 2 did not lay three pieces on its diagonal');
  const story = dress.dressObjects(fx, [{ id: 's', at: [[6, 6], [9, 9]] }]);
  if (story.length !== 2 || story[0].x !== 6 || story[1].y !== 9) out.push('DR-6 an `at` row did not lay exactly its tiles');
  const under = dress.dressObjects({ ...fx, objects: [{ id: 'pipe', x: 6, y: 1 }, { id: 'pipe', x: 9, y: 1 }] }, [{ id: 'p', beneath: 'pipe', dy: 2 }]);
  if (under.length !== 2 || under.some((o) => o.y !== 3)) out.push('DR-6 a `beneath` row did not lay one piece two tiles under each object');
  return out;
}

const MUTANTS = [
  ['Pyre Field strewn like confetti', 'src/data/world/dressing/pyre_field.js', 'export default Object.freeze([', "export default Object.freeze([\n  { ids: ['bones', 'skull'], where: 'floor', clusters: 150, per: [1, 1], spread: 1, gap: 4, seed: 99 },"],
  /* the ground's own rows set aside, so its growth cannot hide the strays (12 added to art-gen-1210b's 45 pieces stood alone 12.5%);
     30 lone pieces, under BIG, so the stand-alone share is the one rule that reads them */
  ['Pyre Field props scattered one by one', 'src/data/world/dressing/pyre_field.js', 'export default Object.freeze([', "export default Object.freeze([\n  { ids: ['bones', 'skull', 'bone_pile'], where: 'floor', clusters: 30, per: [1, 1], spread: 1, gap: 6, seed: 98 },\n]);\nconst SET_ASIDE = Object.freeze(["],
  ['an edge row lays anywhere', 'src/data/world/dressing/dress.js', "edge: (x, y) => floor(x, y) && N4.some(([dx, dy]) => wallish(x + dx, y + dy)),", 'edge: (x, y) => floor(x, y),'],
  ['a shore row lays away from the water', 'src/data/world/dressing/dress.js', 'shore: (x, y) => floor(x, y) && N4.some(([dx, dy]) => flat(x + dx, y + dy)),', 'shore: (x, y) => floor(x, y),'],
  ['a lane row lays in the open', 'src/data/world/dressing/dress.js', 'lane: (x, y) => floor(x, y) &&', 'lane: (x, y) => floor(x, y) || false &&'],
  ['a wall row lays on the floor', 'src/data/world/dressing/dress.js', 'wall: (x, y) => wallish(x, y) && !solid(x, y + 1) && floor(x, y + 1),', 'wall: (x, y) => floor(x, y),'],
  ['the start, exits, spawns and path are laid on', 'src/data/world/dressing/dress.js', '&& !taken.has(x + \',\' + y) && !kept.has(x + \',\' + y);', '&& !taken.has(x + \',\' + y);'],
  ['a piece lands on a prop or a piece', 'src/data/world/dressing/dress.js', 'WHERE[where](x, y) && !taken.has(x + \',\' + y) &&', 'WHERE[where](x, y) &&'],
  ['clusters ignore their spread', 'src/data/world/dressing/dress.js', 'const x = sx + (hh % (2 * spread + 1)) - spread, y = sy + ((hh >>> 8) % (2 * spread + 1)) - spread;', 'const x = hh % W, y = (hh >>> 8) % H;'],
  ['a box row ignores its box', 'src/data/world/dressing/dress.js', 'const inBox = (x, y) => !r.box ||', 'const inBox = (x, y) => true ||'],
  ['a near row ignores its radius', 'src/data/world/dressing/dress.js', 'const nearOk = (x, y) => !anchors ||', 'const nearOk = (x, y) => true ||'],
  ['a different map every load', 'src/data/world/dressing/dress.js', 'function h32(x, y, seed) {\n', 'function h32(x, y, seed) {\n  if (y > 20) return (Math.random() * 4294967296) >>> 0;\n'],
  ['a line row skips its steps', 'src/data/world/dressing/dress.js', 'for (let i = 0; i <= n; i += every) {', 'for (let i = 0; i <= n; i += every + 1) {'],
  ['a beneath row lays one tile too high', 'src/data/world/dressing/dress.js', 'const dy = (r.dy || 1), x = o.x, y = o.y + dy;', 'const dy = (r.dy || 1), x = o.x, y = o.y + dy - 1;'],
  ['the map index shows the undressed maps', 'src/data/world/maps/index.js', 'Object.freeze(AUTHORED_MAPS.map(dressed))', 'Object.freeze(AUTHORED_MAPS)'],
  /* the line carries the Saltings since its dressing joined (lane/v0312-grounds), the Ox Road and Quickthorn Maze since theirs (383c9f3abf, dc26189f06) */
  ['a ground loses its dressing', 'src/data/world/dressing/index.js', '  meadowbrook_thicket, mill_cellar, millrace_sewer, mosslight_glade, muster_barrows, ox_road, pyre_field, quickthorn_maze, sallow_moss, the_icehouse, the_saltings,\n', '  meadowbrook_thicket, mill_cellar, millrace_sewer, mosslight_glade, ox_road, pyre_field, quickthorn_maze, sallow_moss, the_icehouse, the_saltings,\n'],
  ['every ground is laid as the maps load (DR-8)', 'src/data/world/dressing/index.js', '  return Object.freeze(Object.defineProperties({ ...row }, {', '  lay(); return Object.freeze(Object.assign({ ...row }, lay()));\n  return Object.freeze(Object.defineProperties({ ...row }, {'],
  ['a ground is laid again on every read (DR-8)', 'src/data/world/dressing/index.js', 'if (!all) {', 'if (all || !all) {'],
  ['a look lays its ground as the maps load (DR-8)', 'src/data/world/ground-looks.js', '    ...Object.getOwnPropertyDescriptors(row), look:', '    ...Object.getOwnPropertyDescriptors({ ...row }), look:'],
  ['the floor picks its plain tile for every cell', 'src/world/core/ground-variety.js', '  return h % VARIETY.micro;', '  return 0;'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/ground-dressing.mjs', pure, mutants: MUTANTS,
  green: 'no floor is one tile, every ground is dressed, clustered, on legal cells, never on a step' });
