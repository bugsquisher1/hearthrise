#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/zone-grounds-2026-12-14.mjs — HOBB'S FELL'S AND THE SALTINGS' OWN PAINTED FLOORS (thread "Build the next hunting zones").
//
//   node tools/world-art/zone-grounds-2026-12-14.mjs [hobbs_fell|the_saltings]    write art/world/<set>/<ground>.{png,json}
//
// Until now both grounds stood on Hask's Ford's painted floor. Each is painted here from its map's rows (the walk is the Ford's, the pack's
// pockets and spawns unchanged), every cell a VARIETY tile of its material's fill (tools/world-art/variety.mjs, picked as
// src/world/core/ground-variety.js picks), every border between two materials redrawn from their own pixels (tools/world-art/seams.mjs),
// so the pro tilesets' straight edges and their unchained base tiles never show. Every pixel is a kept tile's, on the palette.
//
//   HOBB'S FELL (set fell, the fell family: lane/art-gen-2026-12-14 batch 4, fell-tiles)
//     '.' walked ground  D  pine duff (duff-sawdust lower, 561ea2d8)
//     ':' the sawpit yard S  sawdust (duff-sawdust upper): the felled timber is cut here, the ground's middle
//     '#' and '~'        R  the fell's bare rock (duff-rock2 upper, 9fc58670), a raised mass: a fell is a rocky hill, so what the Ford
//                           drew as thicket and river is outcrop, its face toward the walk
//   THE SALTINGS (set saltings, the salt family: batch 5 and r2, the dimmed copies the designer picked)
//     '.' walked ground  C  salt crust (crust-brine2-dim2 lower, f809fce7)
//     ':' the pan walk   P  the bleached plank walk (crust-plank-dim2 upper, 4bc6117b, r2): the boardwalk over the pans' middle
//     '~'                B  standing brine (crust-brine2-dim2 upper), its bank wet
//     '#'                M  the salt marsh's black mud (crust-mud2-dim2 upper, ebbd297f)
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { reseam } from './seams.mjs';
import { varietyTiles } from './variety.mjs';
import { varietyIndex } from '../../src/world/core/ground-variety.js';
import { G14 } from './zone-picks-2026-12-14.mjs';
import FELL from '../../src/data/grounds/hobbs_fell/map.js';
import SALT from '../../src/data/grounds/the_saltings/map.js';
import { isMain } from '../../tests/_is-main.mjs';

const T = 32;
const rd = (p) => decodePNG(readFileSync(join(ROOT, p)));
const tile = (dir, terrain) => rd(`${G14}/${dir}/wang_${terrain}.png`);

export const ZONE_GROUNDS = Object.freeze({
  hobbs_fell: Object.freeze({
    set: 'fell', id: 'hobbs_fell_ground', map: FELL, seed: 62,
    legend: { '.': 'D', ':': 'S', '#': 'R', '~': 'R' },
    fills: () => ({ D: tile('fell-tiles/duff-sawdust', '76ca9885-18ba-4cf8-beb1-48477735b548'), S: tile('fell-tiles/duff-sawdust', 'b050359d-ed20-4ecd-b8da-7187670f30e3'),
      R: tile('fell-tiles/duff-rock2', '651a18d4-b529-45c5-94b0-60d08be1e1a7') }),
    mats: { D: { z: 0 }, S: { z: 1 }, R: { z: 2 } },
    pairs: [{ a: 'D', b: 'S', style: 'ragged', sweep: 12, warp: 10, scale: 24, mid: 3 }, { a: 'D', b: 'R', style: 'rise', sweep: 8, warp: 8, scale: 28 },
      { a: 'S', b: 'R', style: 'rise', sweep: 8, warp: 8, scale: 28 }],
    tilesets: ['561ea2d8-0ca9-4f59-9116-86bfeffe706b', '9fc58670-9a4a-47ac-9a5e-f89783ee38b9'],
  }),
  the_saltings: Object.freeze({
    set: 'saltings', id: 'the_saltings_ground', map: SALT, seed: 77,
    legend: { '.': 'C', ':': 'P', '~': 'B', '#': 'M' },
    fills: () => ({ C: tile('salt-tiles/crust-brine2-dim2', '9d25367a-2f6e-4441-bafa-e0315e0612b8'), B: tile('salt-tiles/crust-brine2-dim2', 'cdb90af6-d433-4fe4-9d88-6c0b699a2c9e'),
      M: tile('salt-tiles/crust-mud2-dim2', 'b8d9c2a0-03d7-4353-83ef-18a9e3b33ad4'), P: tile('salt-r2/tiles-pick/crust-plank-dim2', 'a0269c29-d3f5-4c32-ae31-d441f53f462a') }),
    mats: { B: { z: 0 }, M: { z: 1 }, C: { z: 2 }, P: { z: 3 } },
    pairs: [{ a: 'B', b: 'C', style: 'bank', sweep: 10, warp: 9 }, { a: 'B', b: 'M', style: 'bank', sweep: 10, warp: 9 },
      { a: 'C', b: 'M', style: 'ragged', sweep: 12, warp: 10, scale: 26, mid: 3 }, { a: 'C', b: 'P', style: 'ragged', sweep: 4, warp: 4 },
      { a: 'M', b: 'P', style: 'ragged', sweep: 4, warp: 4 }, { a: 'B', b: 'P', style: 'bank', sweep: 6, warp: 5 }],
    tilesets: ['f809fce7-da15-4d7d-9d1f-7bcccbbcc056', 'ebbd297f-f2a2-4f53-9087-955e7c691b99', '4bc6117b-a1f8-4159-b2af-5206c58d7463'],
  }),
});

/** The paint rows: each map cell's material. */
export function paintRows(g) {
  return g.map.rows.map((row) => [...row].map((ch) => { const m = g.legend[ch]; if (!m) throw new Error(g.id + ': no paint for map char ' + ch); return m; }).join(''));
}

export function paintZone(key) {
  const g = ZONE_GROUNDS[key];
  const rows = paintRows(g), fills = g.fills(), h = rows.length, w = rows[0].length;
  const vs = Object.fromEntries(Object.entries(fills).map(([ch, f]) => [ch, varietyTiles(f, { seed: g.seed + ch.charCodeAt(0), shift: true })]));
  const img = createImage(w * T, h * T);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[y][x], v = vs[ch];
    blit(img, v[varietyIndex(0, x, y, g.seed + ch.charCodeAt(0)) % v.length], 0, 0, T, T, x * T, y * T);
  }
  const out = reseam(img, { rows, fills, mats: g.mats, pairs: g.pairs, seed: g.seed }).img;
  const dir = join(ROOT, ART_DIR, g.set);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, g.id + '.png'), encodePNG(out));
  const cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push([x, y]);
  const sc = { id: g.id, class: 'terrain', kind: 'fill', painted: true, style: 's1', material: 'native', source: g.id + '.png', lower: 'painted', upper: 'painted',
    cycle: [w, h], tiles: { 1111: cells }, pixellab: { tool: 'create-tileset (pro), fills painted by cell, borders by seams.mjs', tileset: g.tilesets.join(',') },
    notes: 'Painted from src/data/grounds/' + key + '/map.js rows by tools/world-art/zone-grounds-2026-12-14.mjs: each cell a variety tile of its material\'s fill (' +
      Object.keys(fills).join(', ') + '), each border redrawn from the two fills\' own pixels (seams.mjs); pixels unscaled, nothing drawn.' };
  writeFileSync(join(dir, g.id + '.json'), JSON.stringify(sc, null, 2) + '\n');
  console.log('  ✓ ' + g.set + '/' + g.id + ': painted ' + w + 'x' + h);
}

if (isMain(import.meta.url)) {
  const which = process.argv[2] ? [process.argv[2]] : Object.keys(ZONE_GROUNDS);
  try { for (const k of which) paintZone(k); } catch (e) { console.error('zone-grounds: ' + (e && e.stack || e)); process.exit(2); }
}
