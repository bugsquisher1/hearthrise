#!/usr/bin/env node
// tools/world-art/home-maps.mjs — WRITE EACH PROPERTY RUNG'S HOME MAP ROW FROM THE COTTAGE'S (lane/art-gen 2026-12-07).
//
//   node tools/world-art/home-maps.mjs           write src/data/world/maps/home_<tier>.js for every row of HOME_STRETCH
// (The Manor and the Keep are painted homes: their rows are written by hand.)
//
//   node tools/world-art/home-maps.mjs --check   exit 1 when a written row differs from what this would write
//
// The cottage's grid, house rect, door, exit, start, idle stand and every placed thing move with the stretch
// (src/data/world/home-stretch.js homeTile), so each one stands on the same painted cell it stood on in the cottage. What a bigger home
// has that the cottage does not (more furniture in the bigger rooms, the yard's dressing, the trees its bigger grass asks for) is each
// rung's EXTRA list below, in the stretched home's own tiles. The maskHash is the map lint's (tests/world-core.mjs --hashes).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from '../../tests/_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);

const NAMES = { homestead: 'Your Home', farmstead: 'Your Farmstead' };

/* EXTRA per rung, in the stretched home's tiles [id, x, y]: each rung keeps the last rung's extras that still fit and adds its own. */
export const EXTRA = Object.freeze({
  homestead: [
    ['hm_stone_well', 27, 5], ...[24, 25, 26, 28, 29].map((x) => ['hm_picket_fence', x, 9]), ['hm_yard_gate', 27, 9], ['hm_rain_barrel', 18, 8], ['hm_herb_beds', 23, 5],
    ['bookshelf', 8, 4], ['candelabra', 14, 9], ['barrel_planter', 22, 8], ['pine', 0, 5], ['pine', 1, 11], ['pine', 24, 8],
  ],
  farmstead: [
    ['hm_chicken_coop', 32, 5], ['hm_hay_wagon', 34, 8], ['hm_woodshed', 34, 4], ['hm_scarecrow_garden', 27, 5], ['hm_milk_stand', 31, 8], ['hm_water_pump', 25, 9], ['hm_stone_well', 30, 6],
    ['bookshelf', 9, 4], ['bookshelf', 11, 4], ['hay_bale', 30, 10], ['barrel_planter', 27, 10],
    /* IT COMES FURNISHED (playtest loop 8: 270,000 gp for "a bigger empty floor"): a bed and a chest for each of the party, a long table on its rug, plants by the door */
    ['bed', 5, 9], ['chest', 6, 9], ['bed', 7, 9], ['chest', 8, 9], ['bed', 9, 9], ['chest', 10, 9], ['shield_wall', 13, 3],
    ['rug', 5, 10], ['rug', 7, 10], ['rug', 9, 10], ['chair_side', 11, 13], ['table', 12, 13], ['table', 13, 13], ['table', 14, 13], ['candelabra', 12, 8], ['candelabra', 18, 10],
    ['barrel_planter', 14, 4], ['barrel_planter', 20, 8], ['rug', 12, 11],
    ['pine', 0, 5], ['pine', 1, 11], ['oak', 2, 16], ['pine', 28, 8],
  ],
});

export async function homeRow(spec, cottage) {
  const { homeTile, stretchAxis, stretched } = await imp('src/data/world/home-stretch.js');
  const t = (x, y) => homeTile(spec, x, y);
  const W = stretchAxis(cottage.rows[0].length, spec.cols), H = stretchAxis(cottage.rows.length, spec.rows);
  const b0 = cottage.buildings[0].rect, inRect = (c, r) => c >= b0[0] && c < b0[0] + b0[2] && r >= b0[1] && r < b0[1] + b0[3];
  /* the house's floor is planks, not grass: cobble (walked the same) so the tree rule does not ask for a tree indoors */
  const rows = H.map((r) => W.map((c) => (inRect(c, r) ? ':' : cottage.rows[r][c])).join(''));
  /* the neighbour's cottage is the cottage's lane: a bigger home owns its grounds, so it is not carried over */
  const objs = cottage.objects.filter((o) => o.id !== 'neighbour_cottage').map((o) => { const [x, y] = t(o.x, o.y); return { id: o.id, x, y }; })
    .concat(EXTRA[spec.tier].map(([id, x, y]) => ({ id, x, y })));
  const b = cottage.buildings[0];
  const [bx, by] = t(b.rect[0], b.rect[1]), bx2 = stretched(b.rect[0] + b.rect[2] - 1, spec.cols), by2 = stretched(b.rect[1] + b.rect[3] - 1, spec.rows);
  const doors = b.doors.map(([x, y]) => t(x, y));
  return { id: 'home_' + spec.tier, rows, objs, rect: [bx, by, bx2 - bx + 1, by2 - by + 1], doors,
    exit: { ...cottage.exits[0], ...Object.fromEntries(['x', 'y'].map((k, i) => [k, t(cottage.exits[0].x, cottage.exits[0].y)[i]])) },
    start: t(...cottage.start), idle: t(...cottage.stations.idle) };
}

function source(r, spec, hash) {
  const o = r.objs.map((x) => `{ id: '${x.id}', x: ${x.x}, y: ${x.y} }`);
  const lines = [];
  for (let i = 0; i < o.length; i += 4) lines.push('    ' + o.slice(i, i + 4).join(', ') + ',');
  return `// src/data/world/maps/${r.id}.js — the home of the property rung '${spec.tier}': the cottage grown (src/data/world/home-stretch.js).
// WRITTEN by tools/world-art/home-maps.mjs (edit its EXTRA list and re-run, never this file). Row shape and lint: src/world/core/map-compile.js.
// Painted like the cottage (art/world/homes/${r.id}_ground, tools/world-art/home-grounds.mjs); what the rooms add comes from
// src/data/world/house-layouts.js.
export default Object.freeze({
  id: '${r.id}',
  name: '${NAMES[spec.tier]}',
  kind: 'home',
  hunts: Object.freeze([]),
  outdoor: true,
  light: 'indoor',
  ground: '${r.id}_ground',
  legend: Object.freeze({ '.': 'grass', ':': 'cobble' }),
  rows: Object.freeze([
${r.rows.map((x) => "    '" + x + "',").join('\n')}
  ]),
  faces: Object.freeze([]),
  objects: Object.freeze([
${lines.join('\n')}
  ]),
  buildings: Object.freeze([
    { id: 'cottage', rect: [${r.rect.join(', ')}], wall: null, floor: null, doors: [${r.doors.map((d) => '[' + d.join(', ') + ']').join(', ')}], windows: [], chimney: null, painted: true },
  ]),
  path: Object.freeze([]),
  spawns: Object.freeze([]),
  stations: Object.freeze({ idle: [${r.idle.join(', ')}] }),
  exits: Object.freeze([{ x: ${r.exit.x}, y: ${r.exit.y}, to: '${r.exit.to}' }]),
  start: Object.freeze([${r.start.join(', ')}]),
  maskHash: '${hash}',
});
`;
}

if (isMain(import.meta.url)) {
  const check = process.argv.includes('--check');
  const { HOME_STRETCH } = await imp('src/data/world/home-stretch.js');
  const cottage = (await imp('src/data/world/maps/home_cottage.js')).default;
  let bad = 0;
  for (const spec of HOME_STRETCH) {
    const r = await homeRow(spec, cottage);
    const f = join(ROOT, 'src/data/world/maps', r.id + '.js');
    const old = existsSync(f) ? readFileSync(f, 'utf8').replace(/\r/g, '') : '';
    const hash = (old.match(/maskHash: '([0-9a-f]+)'/) || [])[1] || '00000000';
    const text = source(r, spec, hash);
    if (check) { if (old !== text) { bad++; console.error('  ✗ ' + r.id + ' differs from what home-maps writes'); } }
    else { writeFileSync(f, text); console.log('  ✓ ' + r.id + ' ' + r.rows[0].length + 'x' + r.rows.length); }
  }
  if (check) { if (bad) process.exit(1); console.log('home-maps --check: ' + HOME_STRETCH.length + ' rows match'); }
}
