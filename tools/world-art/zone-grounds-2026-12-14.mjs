#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/zone-grounds-2026-12-14.mjs — HOBB'S FELL'S AND THE SALTINGS' OWN PAINTED FLOORS (thread "Build the next hunting zones").
//
//   node tools/world-art/zone-grounds-2026-12-14.mjs [hobbs_fell|the_saltings|the_tanyards|lime_kilns|sallow_moss|cobalt_delvings|gallowgate|charwood|the_icehouse|ash_gardens|wyvern_roost|quickthorn_maze|greenfire_smelter]    write art/world/<set>/<ground>.{png,json}
//
// Until now both grounds stood on Hask's Ford's painted floor. Each is painted here from its map's rows (the Fell's
// and the Saltings' own walks since 2026-12-23, the Ford's on the others until each has its own), every cell a VARIETY tile of its material's fill (tools/world-art/variety.mjs, picked as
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
//   THE TANYARDS (set tanyards, the tan family: lane/art-gen-2026-12-14 dc33893, the_tanyards/tiles, each fill a tileset's whole tile)
//     '.' ':'            C  wet cobble (tanyard_a lower, 7d0bb45c): the yard, walked
//     '~'                L  tan liquor (tanyard_liquor-cobble lower, 6bc8e1a2): what the Ford drew as river is the run of tanning pits
//     '#'                M  trodden mud (tanyard_a upper), a raised bank as the Fell's rock: the yard is cut down into the mud
//   LIME KILNS (set kilns, the kiln family: lane/art-gen-2026-12-14 a7aac9c, lime_kilns/tiles)
//     '.' ':'            R  chalk rubble (kiln_a lower, c3c7bc5a): the burners' yard, walked
//     '~'                A  ash (kiln_a upper): what the Ford drew as river is the kilns' ash beds
//     '#'                S  the chalk scarp's cracked slabs (kiln_scarp-rubble lower, 9d58075b), a raised mass as the Fell's rock (the
//                           blocks fill is left out: its repeat shows as a checker)
//   SALLOW MOSS (set moss, the moss family: lane/art-gen-2026-12-14 88b4d50, sallow_moss/tiles)
//     '.' ':'            G  sphagnum (moss_a lower, 6f30dec2), its rust TURNED toward olive (turnHue MOSS_TURN) so the bog reads as moss
//     '~'                W  black bog water (moss_water-sphagnum lower, 39fb4c4c): the Ford's river is the drowned ground
//     '#'                P  cut peat (moss_a upper), a raised bank as the Fell's rock: the turf cut down to the moss
//   COBALT DELVINGS (set delving, the delving family: lane/art-gen-2026-12-14 3df0f4b, cobalt_delvings/tiles; the chained sets' floor is the
//   base floor's own pixels, so the pairs run on without a seam)
//     '.'                G  blue-grey mine grit (delving_a lower, c3e52b95): the workings' floor, walked
//     ':'                G  the grit too: the plank walk (plank-floor lower, 55d13f51) read as brickwork over a whole pocket, so it waits
//                           for the Delvings' own map, where it can be a narrow tram line
//     '~'                O  the cobalt ore spill (delving_a upper, b3f1f963): what the Ford drew as river is the spill under the face
//     '#'                C  the crag's cracked blue-grey rock (crag-floor lower, 914eae50), a raised mass as the Fell's rock
//   GALLOWGATE (set gallows, the gallows family: lane/art-gen-2026-12-14 8577fac, gallowgate/tiles; one winter grass re-textured into every set)
//     '.'                G  dead winter grass (gallows_a lower, 6693496d): the field outside the north gate, walked
//     ':'                R  the packed crossroads road (gallows_a upper, e9bb857f): the Ford's paved row is the crossroads
//     '~'                E  dug grave earth (grave-grass lower, 9e3396fc): what the Ford drew as river is the robbed graves
//     '#'                W  the old town wall's foot (wall-grass lower, 36e870b8), a raised mass as the Fell's rock
//   THE CHARWOOD (set char, the char family: lane/art-gen-2026-12-14 3200944, charwood/tiles; the turf and leaf sets chained on the char earth)
//     '.'                C  near-black char earth (charwood_a lower, 6d4fe05d): the burned wood floor, walked
//     ':'                A  the grey wood-ash path (charwood_a upper, 4e23e7ae, a step darker in the lane's ash pass): the Ford's paved row
//     '~'                L  dead oak leaf litter (leaves-char lower, ff2313ce): what the Ford drew as river is the last unburned hollows
//     '#'                T  burned clamp turf with orange cracks (turf-char lower, d940d105), a raised mass as the Fell's rock: the mounds.
//                          (Leaves as the raised mass read as a brown field the size of Sallow Moss's bog; the turf keeps the wood black and cracked)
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
//   THE WYVERN ROOST (set roost, the roost family: lane/art-gen-2026-12-05 d6-c roost-grass2, the r2 of d3-b50's roost-floor, whose grass
//   came out grey-beige)
//     '.' ':' '='        G  wind-flattened olive and brown crag grass (roost-grass2 upper, ca9ebfee): the shelves the wyverns hunt on
//     '#' and '~'        R  the crag's cracked grey slabs (roost-grass2 lower, 033b6df1), a raised mass as the Fell's rock: what
//                           Wickstead drew as thicket and brook is the crag and its ravine; the plank and ford rows are grass saddles
//   QUICKTHORN MAZE (set maze, the meadow family: Havora's own path earth and grass, common/havora_grass_earth; 2026-12-23)
//     '.'                E  the packed earth walks        ':'  G  the mown grass along every hedge
//     '#'                H  the clipped hedges, a raised mass with dead-straight edges: the hedge prop's own pixels (quickthorn-maze-2026-12-23.mjs)
//   Those two are `fresh`: no detail decal is drawn in their fills, so the detail slots (j >= VARIETY.micro) would all be the plain tile,
//   30% of the walk (tests/ground-dressing.mjs DR-1); they draw two more shifted copies instead, and half the plain cells a third (reseam paints the plain fill beside every border too).
//   THE GREENFIRE SMELTER (set smelter; every fill already drawn: the Tanyards', the Charwood's and the Fell's; 2026-12-23)
//     '.'                M  the Tanyards' red-brown mud: earth the copper has stained        ':'  C  the Tanyards' cobbles, round the furnaces and over the runs
//     '~'                L  hot slag: the Charwood's cracked ember ground, its cracks green (greenfire-smelter-2026-12-23.mjs)
//     '#'                A  the Fell's rock burnt to clinker (the same tool), a raised mass as the Fell's: the slag heaps
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG, createImage, blit } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { reseam } from './seams.mjs';
import { varietyTiles } from './variety.mjs';
import { varietyIndex, vhash, VARIETY } from '../../src/world/core/ground-variety.js';
import { G14 } from './zone-picks-2026-12-14.mjs';
import FELL from '../../src/data/grounds/hobbs_fell/map.js';
import SALT from '../../src/data/grounds/the_saltings/map.js';
import ROOST from '../../src/data/grounds/wyvern_roost/map.js';
import TANYARDS from '../../src/data/grounds/the_tanyards/map.js';
import KILNS from '../../src/data/grounds/lime_kilns/map.js';
import MOSS from '../../src/data/grounds/sallow_moss/map.js';
import DELVE from '../../src/data/grounds/cobalt_delvings/map.js';
import GALLOWS from '../../src/data/grounds/gallowgate/map.js';
import CHARWOOD from '../../src/data/grounds/charwood/map.js';
import ICEHOUSE from '../../src/data/grounds/the_icehouse/map.js';
import ASHGARDENS from '../../src/data/grounds/ash_gardens/map.js';
import MAZE from '../../src/data/grounds/quickthorn_maze/map.js';
import SMELTER from '../../src/data/grounds/greenfire_smelter/map.js';
import { hedgeFill, hedgeFace } from './quickthorn-maze-2026-12-23.mjs';
import { slagFill, clinkerFill } from './greenfire-smelter-2026-12-23.mjs';
import { nearest } from './lock.mjs';
import { PALETTE } from './palette.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const T = 32;
const rd = (p) => decodePNG(readFileSync(join(ROOT, p)));
const tile = (dir, terrain, root = G14) => rd(`${root}/${dir}/wang_${terrain}.png`);
const G05 = 'art/world-src/gen-2026-12-05';
/* one 32 px tile of a shipped sheet, `col` tiles across its first row */
const cut = (p, col) => { const out = createImage(T, T); blit(out, rd(p), col * T, 0, T, T, 0, 0); return out; };

/* The Fell's sawdust, dimmed on the palette: every colour of the rolled fill to an earth-ramp colour a step or two darker, so the
   yard still reads as pale cut wood against the black duff but no longer outshines the bodies on it. Palette to palette only. */
export const SAWDUST_DIM = Object.freeze({
  '#dcae86': '#a88457', '#cfa25c': '#c49a5c', '#ffd36a': '#c49a5c', '#e6dcbc': '#c49a5c', '#c49a5c': '#8a6440', '#a88457': '#6e4c30',
  '#8a6440': '#6e4c30', '#a8743a': '#8a6440', '#7a4f26': '#553a26',
});
/* The Charwood's leaf litter off the earth ramp it shared with the ember crust beside it: the two blocked floors now read apart. */
export const LITTER_TURN = Object.freeze({ '#2a1c14': '#4a2e18', '#3d2a1d': '#4a2e18', '#553a26': '#4a5a2a', '#6e4c30': '#7a4f26', '#7a4f26': '#7a4f26' });
/* The Icehouse's frozen mud: its iron clods to the shadow ramp's brown-black beside them (one step darker, earth under the frost), so the ice
   bodies read 3:1 off it ([ring]) without being lifted until their folds are gone. */
export const MUD_DIM = Object.freeze({ '#2c2e33': '#2f2723', '#0b0a0c': '#0b0a0c', '#1a2c44': '#1a2c44', '#3a4652': '#3a4652', '#8a9aa8': '#8a9aa8' });
/* The Lime Kilns' scarp slabs: their palest chalk locks to the bone ramp, which no shade reaches, so one bright lump stood in every tile and the
   scarp read as rows of boulders. It takes the slab's own grey. */
export const SLAB_DIM = Object.freeze({ '#c1bbaa': '#a7a095', '#bcb2a3': '#bcb2a3', '#a7a095': '#a7a095', '#918c85': '#918c85', '#767470': '#767470',
  '#626160': '#626160', '#545251': '#545251' });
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

/** `img` with every colour's hue turned `deg` degrees (saturation and value kept), snapped to the palette: Sallow Moss's sphagnum came out rust
    orange, so it is turned toward olive, palette to palette. */
export function turnHue(img, deg) {
  const PAL = PALETTE.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  const out = { width: img.width, height: img.height, data: Uint8Array.from(img.data) }, memo = new Map();
  const turn = ([r, g, b]) => {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = d === 0 ? 0 : mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = ((h * 60 + deg) % 360 + 360) % 360;
    const c = d, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = mn;
    const [a, bb, cc] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return PAL[nearest(Math.round(a + m), Math.round(bb + m), Math.round(cc + m))];
  };
  for (let i = 0; i < out.data.length; i += 4) {
    if (out.data[i + 3] === 0) continue;
    const k = (out.data[i] << 16) | (out.data[i + 1] << 8) | out.data[i + 2];
    if (!memo.has(k)) memo.set(k, turn([out.data[i], out.data[i + 1], out.data[i + 2]]));
    [out.data[i], out.data[i + 1], out.data[i + 2]] = memo.get(k);
  }
  return out;
}
export const MOSS_TURN = 18;

/* a clipped hedge: a dead-straight raised edge, the hedge prop's own front for its face */
const CLIPPED = Object.freeze({ style: 'rise', sweep: 1, warp: 1, face: 14, drop: 4, side: 2, faceTex: hedgeFace() });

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
  the_tanyards: Object.freeze({
    set: 'tanyards', id: 'the_tanyards_ground', map: TANYARDS, seed: 95, extra: true, shade: 1,
    legend: { '.': 'C', ':': 'C', '~': 'L', '#': 'M' },
    fills: () => ({ C: rd(`${G14}/the_tanyards/tiles/7d0bb45c-751f-47de-992c-a04ea89e39cb/wang_0000.png`), M: rd(`${G14}/the_tanyards/tiles/7d0bb45c-751f-47de-992c-a04ea89e39cb/wang_1111.png`),
      L: rd(`${G14}/the_tanyards/tiles/6bc8e1a2-c915-4496-878d-67d1d1fb168a/wang_0000.png`) }),
    mats: { L: { z: 0 }, C: { z: 1 }, M: { z: 2 } },
    pairs: [{ a: 'L', b: 'C', style: 'bank', sweep: 6, warp: 5 }, { a: 'L', b: 'M', style: 'bank', sweep: 8, warp: 7 },
      { a: 'C', b: 'M', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 10, drop: 4 }],
    tilesets: ['7d0bb45c-751f-47de-992c-a04ea89e39cb', '6bc8e1a2-c915-4496-878d-67d1d1fb168a'],
  }),
  lime_kilns: Object.freeze({
    set: 'kilns', id: 'lime_kilns_ground', map: KILNS, seed: 104, extra: true, shade: 3,
    legend: { '.': 'R', ':': 'R', '~': 'A', '#': 'S' },
    fills: () => ({ R: rd(`${G14}/lime_kilns/tiles/c3c7bc5a-703f-4ff6-9d35-df11be57e78a/wang_0000.png`), A: rd(`${G14}/lime_kilns/tiles/c3c7bc5a-703f-4ff6-9d35-df11be57e78a/wang_1111.png`),
      S: remap(rd(`${G14}/lime_kilns/tiles/9d58075b-95d3-44c9-baa3-63042dc8bbd8/wang_0000.png`), SLAB_DIM) }),
    mats: { A: { z: 0 }, R: { z: 1 }, S: { z: 2 } },
    pairs: [{ a: 'A', b: 'R', style: 'bank', sweep: 8, warp: 7 }, { a: 'A', b: 'S', style: 'bank', sweep: 8, warp: 7 },
      { a: 'R', b: 'S', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
    tilesets: ['c3c7bc5a-703f-4ff6-9d35-df11be57e78a', '9d58075b-95d3-44c9-baa3-63042dc8bbd8'],
  }),
  sallow_moss: Object.freeze({
    set: 'moss', id: 'sallow_moss_ground', map: MOSS, seed: 118, extra: true, shade: 3,
    legend: { '.': 'G', ':': 'G', '~': 'W', '#': 'P' },
    fills: () => ({ G: turnHue(rd(`${G14}/sallow_moss/tiles/6f30dec2-34df-4f9b-bc48-dc2354d57a0e/wang_0000.png`), MOSS_TURN),
      P: rd(`${G14}/sallow_moss/tiles/6f30dec2-34df-4f9b-bc48-dc2354d57a0e/wang_1111.png`), W: rd(`${G14}/sallow_moss/tiles/39fb4c4c-b881-4462-9c35-07622ec3de03/wang_0000.png`) }),
    mats: { W: { z: 0 }, G: { z: 1 }, P: { z: 2 } },
    pairs: [{ a: 'W', b: 'G', style: 'bank', sweep: 8, warp: 7 }, { a: 'W', b: 'P', style: 'bank', sweep: 8, warp: 7 },
      { a: 'G', b: 'P', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 10, drop: 4 }],
    tilesets: ['6f30dec2-34df-4f9b-bc48-dc2354d57a0e', '39fb4c4c-b881-4462-9c35-07622ec3de03'],
  }),
  cobalt_delvings: Object.freeze({
    set: 'delving', id: 'cobalt_delvings_ground', map: DELVE, seed: 136, extra: true, shade: 1,
    legend: { '.': 'G', ':': 'G', '~': 'O', '#': 'C' },
    fills: () => ({ G: rd(`${G14}/cobalt_delvings/tiles/d5798fb5-5c54-42f3-b722-4514a425f7b4/wang_0000.png`),
      O: rd(`${G14}/cobalt_delvings/tiles/d5798fb5-5c54-42f3-b722-4514a425f7b4/wang_1111.png`),
      K: rd(`${G14}/cobalt_delvings/tiles/56c7c824-65cc-4824-b878-900eb21e5c42/wang_0000.png`),
      C: rd(`${G14}/cobalt_delvings/tiles/b86e671b-ef6e-4f91-aa75-ddb725b568cb/wang_0000.png`) }),
    mats: { O: { z: 0 }, G: { z: 1 }, K: { z: 1 }, C: { z: 2 } },
    pairs: [{ a: 'O', b: 'G', style: 'bank', sweep: 8, warp: 7 }, { a: 'O', b: 'K', style: 'bank', sweep: 8, warp: 7 }, { a: 'O', b: 'C', style: 'bank', sweep: 8, warp: 7 },
      { a: 'G', b: 'K', style: 'ragged', sweep: 6, warp: 6 }, { a: 'G', b: 'C', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 },
      { a: 'K', b: 'C', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
    tilesets: ['d5798fb5-5c54-42f3-b722-4514a425f7b4', '56c7c824-65cc-4824-b878-900eb21e5c42', 'b86e671b-ef6e-4f91-aa75-ddb725b568cb'],
  }),
  gallowgate: Object.freeze({
    set: 'gallows', id: 'gallowgate_ground', map: GALLOWS, seed: 157, extra: true,
    legend: { '.': 'G', ':': 'R', '~': 'E', '#': 'W' },
    fills: () => ({ G: rd(`${G14}/gallowgate/tiles/14fdfd41-8eb7-41f4-8207-d060125ab87c/wang_0000.png`),
      R: rd(`${G14}/gallowgate/tiles/14fdfd41-8eb7-41f4-8207-d060125ab87c/wang_1111.png`),
      E: rd(`${G14}/gallowgate/tiles/3308b7e3-f2d9-42f2-9d6a-926c790fc58d/wang_0000.png`),
      W: rd(`${G14}/gallowgate/tiles/59f854b6-8b54-45ea-9de6-298bbb5d0a82/wang_0000.png`) }),
    mats: { E: { z: 0 }, G: { z: 1 }, R: { z: 1 }, W: { z: 2 } },
    pairs: [{ a: 'E', b: 'G', style: 'ragged', sweep: 8, warp: 7 }, { a: 'E', b: 'R', style: 'ragged', sweep: 6, warp: 6 }, { a: 'E', b: 'W', style: 'bank', sweep: 8, warp: 7 },
      { a: 'G', b: 'R', style: 'ragged', sweep: 6, warp: 6 }, { a: 'G', b: 'W', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 },
      { a: 'R', b: 'W', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
    tilesets: ['14fdfd41-8eb7-41f4-8207-d060125ab87c', '3308b7e3-f2d9-42f2-9d6a-926c790fc58d', '59f854b6-8b54-45ea-9de6-298bbb5d0a82'],
  }),
  charwood: Object.freeze({
    set: 'char', id: 'charwood_ground', map: CHARWOOD, seed: 136, extra: true,
    legend: { '.': 'C', ':': 'A', '~': 'L', '#': 'T' },
    fills: () => ({ C: rd(`${G14}/charwood/tiles/69ad0e95-1948-4d44-892f-53ccb58f5127/wang_0000.png`),
      A: rd(`${G14}/charwood/tiles/69ad0e95-1948-4d44-892f-53ccb58f5127/wang_1111.png`),
      T: rd(`${G14}/charwood/tiles/8c4a7375-f427-45f9-88dc-6e2bef3b1cf0/wang_0000.png`),
      L: remap(rd(`${G14}/charwood/tiles/9910ea52-b129-4625-bc41-cc4b4dbf0717/wang_0000.png`), LITTER_TURN) }),
    mats: { L: { z: 0 }, C: { z: 1 }, A: { z: 1 }, T: { z: 2 } },
    pairs: [{ a: 'L', b: 'C', style: 'ragged', sweep: 8, warp: 7 }, { a: 'L', b: 'A', style: 'ragged', sweep: 6, warp: 6 }, { a: 'L', b: 'T', style: 'bank', sweep: 8, warp: 7 },
      { a: 'C', b: 'A', style: 'ragged', sweep: 6, warp: 6 }, { a: 'C', b: 'T', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 },
      { a: 'A', b: 'T', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
    tilesets: ['69ad0e95-1948-4d44-892f-53ccb58f5127', '8c4a7375-f427-45f9-88dc-6e2bef3b1cf0', '9910ea52-b129-4625-bc41-cc4b4dbf0717'],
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
  }),
  ash_gardens: Object.freeze({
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
  }),
  wyvern_roost: Object.freeze({
    set: 'roost', id: 'wyvern_roost_ground', map: ROOST, seed: 128, extra: true,
    /* the pass road is the Tanyards' earth, the burnt crag the Charwood's char: floors already owned (2026-12-23) */
    legend: { '.': 'G', ':': 'E', ',': 'B', '#': 'R' },
    fills: () => ({ G: tile('d6-c/roost-grass2', 'ca9ebfee-b6ae-4cd5-9932-e67c5c5ed184', G05), R: tile('d6-c/roost-grass2', '033b6df1-6b69-46fb-9a6f-450de0c1469a', G05),
      E: rd(`${G14}/the_tanyards/tiles/7d0bb45c-751f-47de-992c-a04ea89e39cb/wang_1111.png`), B: rd(`${G14}/charwood/tiles/69ad0e95-1948-4d44-892f-53ccb58f5127/wang_1111.png`) }),
    mats: { E: { z: 0 }, B: { z: 1 }, G: { z: 1 }, R: { z: 2 } },
    pairs: [{ a: 'E', b: 'G', style: 'ragged', sweep: 8, warp: 7 }, { a: 'E', b: 'B', style: 'ragged', sweep: 8, warp: 7 }, { a: 'B', b: 'G', style: 'ragged', sweep: 10, warp: 9, scale: 24, mid: 3 },
      { a: 'G', b: 'R', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }, { a: 'E', b: 'R', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 },
      { a: 'B', b: 'R', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 12, drop: 5 }],
    tilesets: ['788f9e39-6b89-481e-9c54-985b0f837de0', '7d0bb45c-751f-47de-992c-a04ea89e39cb', '69ad0e95-1948-4d44-892f-53ccb58f5127'],
  }),
  quickthorn_maze: Object.freeze({
    set: 'maze', id: 'quickthorn_maze_ground', map: MAZE, seed: 18, extra: true,
    legend: { '.': 'E', ':': 'G', '#': 'H' },
    fills: () => ({ E: cut('art/world/common/havora_grass_earth.png', 15), G: cut('art/world/common/havora_grass_earth.png', 0), H: hedgeFill() }),
    mats: { E: { z: 0 }, G: { z: 1 }, H: { z: 2 } },
    pairs: [{ a: 'E', b: 'G', style: 'ragged', sweep: 2, warp: 2 }, { a: 'E', b: 'H', ...CLIPPED }, { a: 'G', b: 'H', ...CLIPPED }],
    tilesets: ['c9c1dd5d-e97b-4b81-98d3-bf275c76abbb'],
  }),
  greenfire_smelter: Object.freeze({
    set: 'smelter', id: 'greenfire_smelter_ground', map: SMELTER, seed: 36, extra: true,
    legend: { '.': 'M', ':': 'C', '~': 'L', '#': 'A' },
    fills: () => ({ M: rd(`${G14}/the_tanyards/tiles/7d0bb45c-751f-47de-992c-a04ea89e39cb/wang_1111.png`), C: rd(`${G14}/the_tanyards/tiles/7d0bb45c-751f-47de-992c-a04ea89e39cb/wang_0000.png`),
      L: slagFill(rd(`${G14}/charwood/tiles/8c4a7375-f427-45f9-88dc-6e2bef3b1cf0/wang_0000.png`)), A: clinkerFill(tile('fell-tiles/duff-rock2', '651a18d4-b529-45c5-94b0-60d08be1e1a7')) }),
    mats: { L: { z: 0 }, M: { z: 1 }, C: { z: 1 }, A: { z: 2 } },
    /* the walked floors hold the slag off a hero's feet (bias: [wet]) */
    pairs: [{ a: 'L', b: 'M', style: 'bank', bias: { M: 0.25 }, sweep: 7, warp: 6 }, { a: 'L', b: 'C', style: 'bank', bias: { C: 0.25 }, sweep: 4, warp: 3 }, { a: 'L', b: 'A', style: 'bank', sweep: 8, warp: 7 },
      { a: 'M', b: 'C', style: 'ragged', sweep: 6, warp: 6 }, { a: 'M', b: 'A', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 11, drop: 5 },
      { a: 'C', b: 'A', style: 'rise', sweep: 8, warp: 8, scale: 28, face: 11, drop: 5 }],
    tilesets: ['7d0bb45c-751f-47de-992c-a04ea89e39cb', '8c4a7375-f427-45f9-88dc-6e2bef3b1cf0', '9fc58670-9a4a-47ac-9a5e-f89783ee38b9'],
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
  /* `extra`: a fill with no detail decals held four tiles, and the picker gave one of them a third of the walk (tests/ground-dressing.mjs DR-1,
     at most 25%). Two more shifted tiles of the same fill join them, and a cell's own hash picks one of
     the five shifted ones: the seams lay the plain tile beside every border, so the plain one is drawn there already */
  const ex = g.extra ? Object.fromEntries(Object.entries(fills).map(([ch, f]) => [ch, varietyTiles(f, { seed: g.seed + 1000 + ch.charCodeAt(0), shift: true }).slice(1, 3)])) : null;
  /* fresh: the detail slots and half the plain cells take micro tiles of a second seed, so the plain tile never leads */
  const more = g.fresh ? Object.fromEntries(Object.entries(fills).map(([ch, f]) => [ch, varietyTiles(f, { seed: g.seed + 500 + ch.charCodeAt(0), shift: true })])) : null;
  const img = createImage(w * T, h * T);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[y][x], v = vs[ch];
    const sd = g.seed + ch.charCodeAt(0), i = ex ? 1 + ((vhash(x, y, sd + 977) >>> 7) % (VARIETY.sub - 1)) : varietyIndex(0, x, y, sd);
    const u = i % v.length, second = !more ? 0 : u >= VARIETY.micro ? u - VARIETY.micro + 1 : u === 0 && vhash(x, y, g.seed + 909) % 2 ? 3 : 0;
    blit(img, second ? more[ch][second] : ex && i >= VARIETY.micro ? ex[ch][i - VARIETY.micro] : v[u], 0, 0, T, T, x * T, y * T);
  }
  const out = reseam(img, { rows, fills, mats: g.mats, pairs: g.pairs, seed: g.seed }).img;
  const dir = join(ROOT, ART_DIR, g.set);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, g.id + '.png'), encodePNG(out));
  const cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cells.push([x, y]);
  const sc = { id: g.id, class: 'terrain', kind: 'fill', painted: true, style: 's1', material: 'native', source: g.id + '.png', ...(g.shade ? { shade: g.shade } : {}), lower: 'painted', upper: 'painted',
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
