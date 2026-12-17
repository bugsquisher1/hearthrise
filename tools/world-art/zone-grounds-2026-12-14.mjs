#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/zone-grounds-2026-12-14.mjs — HOBB'S FELL'S AND THE SALTINGS' OWN PAINTED FLOORS (thread "Build the next hunting zones").
//
//   node tools/world-art/zone-grounds-2026-12-14.mjs [hobbs_fell|the_saltings|the_icehouse|ash_gardens]    write art/world/<set>/<ground>.{png,json}
//
// Until now both grounds stood on Hask's Ford's painted floor. Each is painted here from its map's rows (the walk is the Ford's, the pack's
// pockets and spawns unchanged), every cell a VARIETY tile of its material's fill (tools/world-art/variety.mjs, picked as
// src/world/core/ground-variety.js picks), every border between two materials redrawn from their own pixels (tools/world-art/seams.mjs),
// so the pro tilesets' straight edges and their unchained base tiles never show. Every pixel is a kept tile's, on the palette.
//
//   HOBB'S FELL (set fell, the fell family: lane/art-gen-2026-12-14 batch 4, fell-tiles)
//     '.' walked ground  D  pine duff (duff-sawdust lower, 561ea2d8)
//     ':' the sawpit yard S  sawdust (duff-sawdust upper): the felled timber is cut here, the ground's middle. Its fill as rolled is
//                           skin, torch and bone light, the brightest thing on screen (playtest 2026-12-14), so it is DIMMED on the
//                           palette (SAWDUST_DIM: each colour to a darker one of the earth ramp, as the Saltings' dim2 copies were)
//     '#' and '~'        R  the fell's bare rock (duff-rock2 upper, 9fc58670), a raised mass: a fell is a rocky hill, so what the Ford
//                           drew as thicket and river is outcrop, its face toward the walk: a tall face (12 px) and a deep cast shadow
//                           (5 px) so the outcrop stands up off the duff instead of reading as a flat grey floor (playtest 2026-12-14)
//   THE SALTINGS (set saltings, the salt family: batch 5 and r2, the dimmed copies the designer picked)
//     '.' walked ground  C  salt crust (crust-brine2-dim2 lower, f809fce7)
//     ':' the pan walk   P  the bleached plank walk (crust-plank-dim2 upper, 4bc6117b, r2): the boardwalk over the pans' middle
//     '~'                B  standing brine (crust-brine2-dim2 upper), its bank wet
//     '#'                M  the salt marsh's black mud (crust-mud2-dim2 upper, ebbd297f)
//   THE ICEHOUSE (set icehouse, the icehouse family: lane/art-gen-2026-12-14 86baa15, the_icehouse/tiles; sawdust and snow chained on the mud)
//     '.'                M  frozen mud, frosted cold grey-blue in the fix pass (icehouse_a lower, 467c1874): the yard, walked
//     ':'                S  the ochre sawdust path (sawdust-mud lower, 2ac11031): the Ford's paved row, the one warm path
//     '~'                P  dusk-blue pond ice scored in a saw grid (icehouse_a upper, 33321899): what the Ford drew as river is the cutting ponds
//     '#'                W  trodden snow drifts (snow-mud lower, 695e92e8), a raised mass as the Fell's rock
//   THE ASH GARDENS (set gardens, the gardens family: lane/art-gen-2026-12-14 28fef99, ash_gardens/tiles; growth and wall chained on the gravel)
//     '.'                G  the warm grey gravel walk (ash_gardens_a lower, 20392699): the garden paths, walked
//     ':'                B  the pale ash beds (ash_gardens_a upper, 07baf075): the Ford's paved row is the middle beds, walked
//     '~'                W  the old garden wall footing (wall-gravel lower, 38bb6243): what the Ford drew as river is the long garden wall
//     '#'                T  dense grey-green thorn growth (growth-gravel lower, 8db5a31a), a raised mass as the Fell's rock: the beds gone wild
//                          (the wall as the mass read as a dungeon's brick field the size of the map)
//   Those two are `fresh`: no detail decal is drawn in their fills, so the detail slots (j >= VARIETY.micro) would all be the plain tile,
//   30% of the walk (tests/ground-dressing.mjs DR-1); they draw two more shifted copies instead, and half the plain cells a third (reseam paints the plain fill beside every border too).
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { reseam } from './seams.mjs';
import { varietyTiles } from './variety.mjs';
import { VARIETY, varietyIndex, vhash } from '../../src/world/core/ground-variety.js';
import { G14 } from './zone-picks-2026-12-14.mjs';
import FELL from '../../src/data/grounds/hobbs_fell/map.js';
import SALT from '../../src/data/grounds/the_saltings/map.js';
import ICEHOUSE from '../../src/data/grounds/the_icehouse/map.js';
import ASHGARDENS from '../../src/data/grounds/ash_gardens/map.js';
import { isMain } from '../../tests/_is-main.mjs';

const T = 32;
const rd = (p) => decodePNG(readFileSync(join(ROOT, p)));
const tile = (dir, terrain) => rd(`${G14}/${dir}/wang_${terrain}.png`);

/* The Fell's sawdust, dimmed on the palette: every colour of the rolled fill to an earth-ramp colour a step or two darker, so the
   yard still reads as pale cut wood against the black duff but no longer outshines the bodies on it. Palette to palette only. */
export const SAWDUST_DIM = Object.freeze({
  '#dcae86': '#a88457', '#cfa25c': '#c49a5c', '#ffd36a': '#c49a5c', '#e6dcbc': '#c49a5c', '#c49a5c': '#8a6440', '#a88457': '#6e4c30',
  '#8a6440': '#6e4c30', '#a8743a': '#8a6440', '#7a4f26': '#553a26',
});
/* The Icehouse's frozen mud: its iron clods to the shadow ramp's brown-black beside them (one step darker, earth under the frost), so the ice
   bodies read 3:1 off it ([ring]) without being lifted until their folds are gone. */
export const MUD_DIM = Object.freeze({ '#2c2e33': '#2f2723', '#0b0a0c': '#0b0a0c', '#1a2c44': '#1a2c44', '#3a4652': '#3a4652', '#8a9aa8': '#8a9aa8' });
/** `img` with each colour of `table` swapped (alpha kept); a colour the table does not name is refused, so a re-rolled fill is read again. */
export function remap(img, table) {
  const out = { width: img.width, height: img.height, data: Uint8Array.from(img.data) };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (let i = 0; i < out.data.length; i += 4) {
    if (out.data[i + 3] === 0) continue;
    const k = '#' + [0, 1, 2].map((c) => out.data[i + c].toString(16).padStart(2, '0')).join('');
    if (!table[k]) throw new Error('remap: ' + k + ' is not in the table');
    const [r, g, b] = rgb(table[k]);
    out.data[i] = r; out.data[i + 1] = g; out.data[i + 2] = b;
  }
  return out;
}

export const ZONE_GROUNDS = Object.freeze({
  hobbs_fell: Object.freeze({
    set: 'fell', id: 'hobbs_fell_ground', map: FELL, seed: 62,
    legend: { '.': 'D', ':': 'S', '#': 'R', '~': 'R' },
    fills: () => ({ D: tile('fell-tiles/duff-sawdust', '76ca9885-18ba-4cf8-beb1-48477735b548'), S: remap(tile('fell-tiles/duff-sawdust', 'b050359d-ed20-4ecd-b8da-7187670f30e3'), SAWDUST_DIM),
      R: tile('fell-tiles/duff-rock2', '651a18d4-b529-45c5-94b0-60d08be1e1a7') }),
    mats: { D: { z: 0 }, S: { z: 1 }, R: { z: 2 } },
    pairs: [{ a: 'D', b: 'S', style: 'ragged', sweep: 12, warp: 10, scale: 24, mid: 3 }, { a: 'D', b: 'R', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 },
      { a: 'S', b: 'R', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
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
  the_icehouse: Object.freeze({
    set: 'icehouse', id: 'the_icehouse_ground', map: ICEHOUSE, seed: 45, fresh: true,
    legend: { '.': 'M', ':': 'S', '~': 'P', '#': 'W' },
    fills: () => ({ M: remap(rd(`${G14}/the_icehouse/tiles/8b1a09d4-dacd-4ff6-8dcc-d06d032ec8a8/wang_0000.png`), MUD_DIM),
      P: rd(`${G14}/the_icehouse/tiles/8b1a09d4-dacd-4ff6-8dcc-d06d032ec8a8/wang_1111.png`),
      S: rd(`${G14}/the_icehouse/tiles/babfbe66-46a9-4d1e-9426-31e08f532846/wang_0000.png`),
      W: rd(`${G14}/the_icehouse/tiles/18b02ae6-f6e7-4774-a492-551f08c2b1c3/wang_0000.png`) }),
    mats: { P: { z: 0 }, M: { z: 1 }, S: { z: 1 }, W: { z: 2 } },
    pairs: [{ a: 'P', b: 'M', style: 'bank', sweep: 6, warp: 5 }, { a: 'P', b: 'S', style: 'bank', sweep: 6, warp: 5 }, { a: 'P', b: 'W', style: 'bank', sweep: 8, warp: 7 },
      { a: 'M', b: 'S', style: 'ragged', sweep: 6, warp: 6 }, { a: 'M', b: 'W', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 },
      { a: 'S', b: 'W', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
    tilesets: ['8b1a09d4-dacd-4ff6-8dcc-d06d032ec8a8', 'babfbe66-46a9-4d1e-9426-31e08f532846', '18b02ae6-f6e7-4774-a492-551f08c2b1c3'],
  }),  ash_gardens: Object.freeze({
    set: 'gardens', id: 'ash_gardens_ground', map: ASHGARDENS, seed: 90, fresh: true,
    legend: { '.': 'G', ':': 'B', '~': 'W', '#': 'T' },
    fills: () => ({ G: rd(`${G14}/ash_gardens/tiles/7a9940ff-5a11-4fcb-9532-e6be417b936e/wang_0000.png`),
      B: rd(`${G14}/ash_gardens/tiles/7a9940ff-5a11-4fcb-9532-e6be417b936e/wang_1111.png`),
      T: rd(`${G14}/ash_gardens/tiles/09880361-b5a4-430c-81d6-1a1991f74c9d/wang_0000.png`),
      W: rd(`${G14}/ash_gardens/tiles/abea304a-06b7-48e4-98de-0ef150a03f79/wang_0000.png`) }),
    mats: { W: { z: 0 }, G: { z: 1 }, B: { z: 1 }, T: { z: 2 } },
    pairs: [{ a: 'W', b: 'G', style: 'bank', sweep: 6, warp: 5 }, { a: 'W', b: 'B', style: 'bank', sweep: 6, warp: 5 }, { a: 'W', b: 'T', style: 'bank', sweep: 8, warp: 7 },
      { a: 'G', b: 'B', style: 'ragged', sweep: 6, warp: 6 }, { a: 'G', b: 'T', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 },
      { a: 'B', b: 'T', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
    tilesets: ['7a9940ff-5a11-4fcb-9532-e6be417b936e', '09880361-b5a4-430c-81d6-1a1991f74c9d', 'abea304a-06b7-48e4-98de-0ef150a03f79'],
  }),});

/** The paint rows: each map cell's material. */
export function paintRows(g) {
  return g.map.rows.map((row) => [...row].map((ch) => { const m = g.legend[ch]; if (!m) throw new Error(g.id + ': no paint for map char ' + ch); return m; }).join(''));
}

export function paintZone(key) {
  const g = ZONE_GROUNDS[key];
  const rows = paintRows(g), fills = g.fills(), h = rows.length, w = rows[0].length;
  const vs = Object.fromEntries(Object.entries(fills).map(([ch, f]) => [ch, varietyTiles(f, { seed: g.seed + ch.charCodeAt(0), shift: true })]));
  /* fresh: the detail slots and half the plain cells take micro tiles of a second seed, so the plain tile never leads */
  const more = g.fresh ? Object.fromEntries(Object.entries(fills).map(([ch, f]) => [ch, varietyTiles(f, { seed: g.seed + 500 + ch.charCodeAt(0), shift: true })])) : null;
  const img = createImage(w * T, h * T);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[y][x], v = vs[ch];
    const i = varietyIndex(0, x, y, g.seed + ch.charCodeAt(0)) % v.length;
    const second = !more ? 0 : i >= VARIETY.micro ? i - VARIETY.micro + 1 : i === 0 && vhash(x, y, g.seed + 909) % 2 ? 3 : 0;
    blit(img, second ? more[ch][second] : v[i], 0, 0, T, T, x * T, y * T);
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
