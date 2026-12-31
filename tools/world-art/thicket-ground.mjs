// ════════════════════════════════════════════════════════════════════════
// tools/world-art/thicket-ground.mjs — THE MEADOWBROOK THICKET, PAINTED BY RULE: an old oak wood the Meadowbrook cuts in two, and the wolves that own it.
//
//   the wood     great oaks over firs and birches, dark to its foot
//   the brook    green and deep under the leaves, stone along its banks, breaking over the gravel of the ford
//   the floors   chips and trodden mold where the woodcutters worked, grass and yellow leaves in Birch Glade, dry grass in Briar Hollow, a carpet of oak leaves in the
//                Oak Stand, clay clawed bare at Grayjaw's Den, moss in Fern Hollow. Quiet where a party fights (calm)
//
// The walk grid is src/data/world/maps/meadowbrook_thicket.grid.js and is only read. The den, the briars and what the woodcutters left are the map row's objects.
//   node tools/world-art/thicket-ground.mjs            writes art/world/forest-floor/meadowbrook_ground.png
//   node tools/world-art/thicket-ground.mjs --check    exit 1 unless that file is what this one paints
//   node tools/world-art/build.mjs --set forest-floor then packs it
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { drawing, turf, water, sow, plant } from './woodwork.mjs';
import { T, lanesOf, calmOf, cellAt, keepDry, stoneFord, runPainter } from './ground-kit.mjs';
import { relight, swapOn } from './relight.mjs';
import GRID from '../../src/data/world/maps/meadowbrook_thicket.grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, W = GW * T, H = ROWS.length * T;

/* the wolves' trail: in from the west, north by Birch Glade and the log bridge to Briar Hollow, down through the Oak Stand to the den, back over the ford */
const lane = lanesOf([[[-1, 19.6], [5, 19.8], [9, 18.6]], [[12, 16], [11.4, 12], [11.8, 8.6], [14, 6], [20, 5.8], [28, 5.6]], [[33, 5.6], [40, 5.8], [46, 7]], [[49.4, 9], [48.8, 12], [48.4, 16]], [[49, 23.4], [49.6, 27], [48.6, 30]], [[45, 32.6], [38, 32.4], [32.6, 32.4]], [[28, 32.4], [21, 32.6], [15, 32.8]], [[11, 28], [12.4, 24.6]]]);
/* where a party fights: [the middle x, y, half width, half height] in tiles, and its floor */
const calm = calmOf([[14.6, 19, 5.6, 3.6, 'cut'], [16.4, 4.3, 5.6, 2.6, 'birch'], [50, 5.8, 5.2, 3.2, 'briar'], [45.4, 19.8, 5.8, 3.2, 'oak'], [50.4, 33, 5.2, 2.9, 'den'], [10.6, 32.6, 5.4, 2.9, 'fern']]);
/* each clearing's floor: its middle tone, the one under it, the one over it */
const ROOMS = Object.freeze({ cut: ['#8a6440', '#6e4c30', '#a88457'], birch: ['#557a3e', '#3d6234', '#73944c'], briar: ['#6b7a38', '#4a5a2a', '#a88457'], oak: ['#7a4f26', '#553a26', '#a8743a'], den: ['#8a6440', '#6e4c30', '#a88457'], fern: ['#3d6234', '#2c4a2c', '#557a3e'] });
const MOLD = ['#2f2723', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440'], MOSS = ['#16241a', '#1f3322', '#2c4a2c', '#3d6234', '#557a3e'];
const DARKER = { '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#3d2a1d': '#2f2723', '#2f2723': '#231d1f', '#a88457': '#8a6440', '#7a4f26': '#4a2e18', '#a8743a': '#7a4f26', '#73944c': '#3d6234', '#557a3e': '#2c4a2c', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#6b7a38': '#4a5a2a', '#4a5a2a': '#2c4a2c', '#c49a5c': '#8a6440', '#cfa25c': '#a88457' };

/** A fallen leaf at a px, or null: three px and its stalk, one to a cell of `each` px, `share` of the cells. `hues`: light and dark, pairs. */
function leaf(px, py, each, share, hues, seed) {
  const i = Math.floor(px / each), j = Math.floor(py / each);
  if (hash2(i, j, seed) > share) return null;
  const a = px - i * each - Math.floor(hash2(i, j, seed + 1) * (each - 4)), b = py - j * each - Math.floor(hash2(i, j, seed + 2) * (each - 3)), turned = hash2(i, j, seed + 3) > 0.5, [light, dark] = hues[Math.floor(hash2(i, j, seed + 4) * hues.length)];
  const u = turned ? 3 - a : a;
  if (u < 0 || u > 3 || b < 0 || b > 2) return null;
  return b === 0 ? (u === 1 || u === 2 ? light : null) : b === 1 ? (u < 3 ? light : null) : u === 0 || u === 1 ? dark : null;
}
const OAK_LEAF = [['#a8743a', '#553a26'], ['#8a6440', '#3d2a1d'], ['#7a4f26', '#2f2723']], BIRCH_LEAF = [['#c49a5c', '#4a5a2a'], ['#cfa25c', '#2c4a2c'], ['#a88457', '#2c4a2c']];

/* ── the open ground ────────────────────────────────────────────────── */
function groundAt(px, py, wood, wet) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 96, 19), y = py / T, x = px / T;
  /* the wood's floor: leaf mold, moss where a little light falls */
  const green = broad * 0.75 + blot * 0.25 + (x < 23 && y < 9 ? 0.16 : 0) + (x < 22 && y > 26 ? 0.14 : 0) + (x > 34 && y < 12 ? 0.05 : 0), moss = green > 0.55;
  let c = moss ? turf(px, py, MOSS, 21, 0.62) : turf(px, py, MOLD, 23, 0.12);
  if (!moss) c = leaf(px, py, 9, 0.3, OAK_LEAF, 71) || (green > 0.5 && grain > 0.5 ? '#2c4a2c' : c);
  else c = leaf(px, py, 13, 0.16, x < 24 && y < 14 ? BIRCH_LEAF : OAK_LEAF, 75) || c;
  /* the trail */
  const d = lane(px, py), w = d + (noise(px, py, 60, 16) - 0.45) * 26 + (blot - 0.5) * 16;
  if (w < 20) {
    c = grain > 0.86 ? '#a88457' : grain > 0.3 ? '#8a6440' : '#6e4c30';
    if (w > 13 && grain > 0.46) c = '#6e4c30';
    const root = Math.abs(noise(px, py * 0.6, 34, 34) - 0.5);
    if (root < 0.018 && broad > 0.44) c = '#3d2a1d'; else if (root < 0.034 && broad > 0.44) c = '#553a26';
    c = leaf(px, py, 15, 0.14, OAK_LEAF, 77) || c;
  } else if (w < 27 && grain > 0.42) c = '#553a26';
  /* where they fight, and the ground round it */
  const pale = k - 0.36 - (blot - 0.5) * 0.7;
  if (room && pale > -0.26) {
    const [mid, low, high] = ROOMS[room];
    if (pale > 0.02) {
      const deep = Math.min(1, pale * 1.6);
      c = pale < 0.2 && grain > 0.58 ? low : mid;
      if (room === 'cut') {   /* trodden mold, the chips of forty winters */
        const chip = hash2(px >> 1, py, 43);
        if (noise(px * 0.5, py * 1.5, 22, 45) > 0.7) c = low;
        if (chip > 0.992 - (1 - deep) * 0.07) c = hash2(px, py, 44) > 0.4 ? '#c49a5c' : high;
      }
      if (room === 'birch') { c = turf(px, py, [low, low, mid, mid, high], 25, 0.24); c = leaf(px, py, 11, 0.08 + (1 - deep) * 0.5, BIRCH_LEAF, 81) || c; }
      if (room === 'briar') { c = turf(px, py, [low, low, mid, mid, high], 27, 0.3); if (noise(px * 0.6, py * 1.4, 30, 46) > 0.68) c = grain > 0.4 ? '#8a6440' : low; }
      if (room === 'oak') {   /* leaves on leaves */
        c = leaf(px, py, 7, 0.5, [['#8a6440', low], [mid, low], [mid, '#4a2e18']], 83) || leaf(px + 4, py + 3, 8, 0.4, [['#8a6440', low], ['#6e4c30', '#4a2e18']], 87) || (grain > 0.7 ? '#6e4c30' : mid);
        if (hash2(px >> 1, py >> 1, 47) > 0.9975) c = high;
      }
      if (room === 'den') {   /* clay, and the marks of claws: three to a stroke */
        const i = Math.floor(px / 62), j = Math.floor(py / 44), a = px - i * 62 - 14 - hash2(i, j, 48) * 24, b = py - j * 44 - 10 - hash2(i, j, 49) * 14, q = a - b * (hash2(i, j, 50) - 0.5) * 1.4;
        if (noise(px * 0.6, py * 1.3, 26, 51) > 0.7) c = low;
        if (hash2(i, j, 52) > 0.42 && b > 0 && b < 15 && q > -1 && q < 12 && (((q % 5) + 5) % 5) < 1.3) c = '#553a26';
        if (hash2(px >> 1, py >> 1, 53) > 0.9984) c = '#aaa49a';
      }
      if (room === 'fern') { c = turf(px, py, [low, low, mid, mid, high], 29, 0.34); if (noise(px, py, 34, 55) > 0.7) c = c === mid ? high : c; }
    } else if (grain > (pale > -0.1 ? 0.24 : 0.56)) c = room === 'birch' || room === 'fern' || room === 'briar' ? turf(px, py, [low, low, low, mid, mid], 31, 0.5) : room === 'cut' && hash2(px >> 1, py, 43) > 0.9 ? '#a88457' : low;
  }
  /* mud and stone down the brook's bank, moss on the stones */
  if (wet < 24 + blot * 14) {
    const s = stone(px, py, 10, 8, 58, 3), p = hash2(s.id, 1, 59);
    c = wet < 4 ? '#2a1c14' : grain > 0.6 ? '#553a26' : '#3d2a1d';
    if (p > 0.5 - (wet < 14 ? 0.24 : 0)) c = s.edge < 1 ? '#231d1f' : s.lit && s.edge < 2.4 ? (p > 0.8 ? '#6b7a38' : '#8a867d') : p > 0.8 ? '#4a5a2a' : p > 0.66 ? '#6a6865' : '#4f4e52';
  }
  /* the wood's shade along its foot */
  if (wood < 5 + blot * 8) c = grain > 0.5 ? '#1f3322' : '#16241a'; else if (wood < 14 + blot * 15) c = DARKER[c] || c;
  if (hash2(px >> 1, py, 30) > 0.9966 && (!room || pale < 0)) c = '#16241a';
  return c;
}
/** The ford: the brook over its own gravel, a round stone wherever a foot goes. */
function fordAt(px, py, dry) {
  const v = px - py * 0.1, thread = Math.abs(noise(v * 1.1, py * 0.34, 30, 62) - 0.5), s = stone(px, py, 12, 9, 61, 3), p = hash2(s.id, 1, 63), g = noise(px, py, 6, 64);
  if (!dry && thread < 0.03) return g > 0.66 ? '#86b4b4' : '#4f7a80';
  if (!dry && thread < 0.055) return '#2e4a52';
  if (s.edge < 1.1) return thread < 0.13 ? '#2c2e33' : '#3d2a1d';
  return s.lit && s.edge < 2.6 && p > 0.3 ? '#8a867d' : p > 0.7 ? '#6a6865' : p > 0.5 ? '#4a5a2a' : p > 0.16 ? '#4f4e52' : '#6e4c30';
}
/* the brook under the leaves: the same water, greener and deeper */
const DEEP = { '#2b4a6a': '#2e4a52', '#1a2c44': '#1f3322', '#c4ccd2': '#86b4b4', '#c8e6e0': '#86b4b4' };

/* ── the wood ───────────────────────────────────────────────────────── */
const TS = 'world/townside/', PO = 'world-src/gen-2026-12-26-polish/wick/';
const LOW = ['fallen', 'crag', 'briar'], HALF = { '#a8743a': '#557a3e', '#6e4c30': '#3d6234', '#8a6440': '#557a3e' }, LEAFED = { '#a8743a': '#557a3e', '#7a4f26': '#2c4a2c', '#8a6440': '#3d6234', '#cfa25c': '#73944c', '#c49a5c': '#73944c', '#f2a03a': '#73944c', '#ffd36a': '#73944c', '#e8c547': '#73944c' }, UNDER = { '#73944c': '#3d6234', '#557a3e': '#2c4a2c', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#6b7a38': '#4a5a2a' };
/* the great trees, whole, by the foot, in tiles: [drawing, x, y, turned] */
const GREAT = [['oak', 3.2, 16.9, 0], ['oak', 23.8, 15.8, 1], ['oak', 25.8, 25.6, 0], ['oak', 37.2, 16.7, 0], ['oak', 58.8, 17.2, 1], ['oak', 24.6, 41.4, 1], ['fir', 2.2, 29.2, 0], ['fir', 58.2, 29.4, 0], ['fir', 0.6, 39.8, 1], ['spruce', 33.6, 24.4, 0], ['spruce', 26.2, 30, 1], ['spruce', 59.4, 39.4, 0],
  ['old', 14.6, 12.9, 0], ['old', 40.4, 28.9, 1], ['old', 52, 14.8, 0], ['old', 42.6, 14.8, 1], ['old', 34.8, 12.4, 0], ['old', 8, 27.4, 1], ['old', 46, 40.4, 0], ['old', 16, 41, 1], ['old', 35.6, 38.4, 1],
  ['birch', 26, 2.9, 0], ['birch', 24.6, 2.4, 1], ['birch', 34.6, 2.9, 1], ['birch', 1.1, 4.6, 0], ['birch', 1.3, 9.6, 1], ['birch', 16.8, 11.8, 0], ['birch', 18.2, 12.3, 1], ['birch', 21, 12.6, 0], ['birch', 6.6, 13.6, 1], ['birch', 35, 9.8, 0], ['birch', 58.6, 5.6, 0],
  ['fallen', 17.6, 10.6, 0], ['crag', 15.4, 14.6, 0], ['crag', 45.4, 27.2, 1], ['briar', 53.6, 12.95, 0], ['briar', 40.4, 11.9, 1], ['briar', 35.6, 24.7, 0], ['dead', 34, 39.4, 0]];

/* the hour: the sun low in the upper right, coming through the trunks over every clearing in shafts; the wood between them in its own shade.
   A clearing, in tiles: [x, y, reach across, reach down, then its shafts from its middle: where, half its width] */
const CLEARINGS = [
  [49.6, 33, 7.8, 4.4, [[-6.4, 1.5], [-0.2, 2.9], [5.8, 1.5]]], [14.6, 19, 7.6, 4.8, [[-4.6, 2.2], [1.8, 2.6]]], [16.4, 4.6, 7.6, 3.8, [[-5.4, 1.4], [0.6, 2.4], [5.6, 1.6]]],
  [50, 5.8, 7.2, 4.2, [[-2.2, 2.8], [4.6, 1.5]]], [45.4, 19.8, 7.8, 4.4, [[-5.6, 1.6], [0.4, 1.9], [5.2, 2.2]]], [10.6, 32.8, 7.4, 4.2, [[-3.4, 2.7], [3.6, 1.7]]],
];
const HOUR = [[0.46, 0.53, 0.52], [0.58, 0.64, 0.58], [0.72, 0.76, 0.66], [0.86, 0.86, 0.72], [0.98, 0.95, 0.79], [1.1, 1.06, 0.88], [1.24, 1.26, 1.06], [1.38, 1.46, 1.24]];
/** `open`: how far a px is from the wood, px. */
function hourAt(px, py, open) {
  const x = px / T, y = py / T; let best = 0.12 + Math.min(1, open / 44) * 0.16;
  for (const [i, [cx, cy, rx, ry, shafts]] of CLEARINGS.entries()) {
    if (Math.abs(x - cx) > rx * 1.4 || Math.abs(y - cy) > ry * 1.9) continue;
    const room = Math.max(0, 1.34 - Math.hypot((x - cx) / rx, (y - cy) / ry)), s = i * 10;
    /* a shaft's sides are leaves: they wander, and the light dies over a tile and a half, not at a line */
    const u = x - cx + (y - cy) * 0.95 + (noise(px, py, 46, 921 + s) - 0.5) * 2 + (noise(px, py, 17, 922 + s) - 0.5) * 1.1 + (noise(px, py, 6, 924 + s) - 0.5) * 0.5;
    const beam = Math.max(0, ...shafts.map(([m, a], k) => (1 - Math.abs(u - m - (k - 1) * (y - cy) * 0.08) / a) * 1.25)), leaves = noise(px, py, 15, 923 + s) > 0.7 ? 0.66 : 1;
    const falls = Math.min(1, Math.max(0, (y - cy + ry * 1.46) * 0.45)) * Math.min(1, Math.max(0, (cy + ry * 1.27 - y) * 0.42)), lit = Math.min(1, beam) * leaves * falls * Math.min(1, room + 0.42);
    best = Math.max(best, Math.min(0.58, room * 0.8), lit);
  }
  return best;
}

/** The whole paint: { width, height, data }. */
export function paintThicket() {
  const { mask: wood } = rockMask(ROWS, (c) => c === '#', { soft: 13, stray: 0.55, seed: 431 }), { mask: brook } = rockMask(ROWS, (c) => c === '~' || c === '=', { soft: 15, stray: 0.46, scale: 44, seed: 432 }), { mask: ford } = rockMask(ROWS, (c) => c === ':', { soft: 8, stray: 0.5, scale: 26, seed: 433 });
  const cell = cellAt(ROWS);
  for (let i = 0; i < brook.length; i++) { if (ford[i]) brook[i] = 0; if (brook[i]) wood[i] = 0; }
  keepDry(ROWS, brook);
  const toWood = farFrom(wood, W, H, 1), toBrook = farFrom(brook, W, H, 1), inBrook = farFrom(brook, W, H, 0);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, blot = noise(px, py, 15, 17), grain = noise(px, py, 6, 18);
    let c;
    if (brook[i]) c = water(py, px, inBrook[i], (noise(px, py, 220, 65) - 0.5) * 0.5, 471, py > 28 * T && py < 37 * T ? 0.7 : 0.26, DEEP);
    else if (ford[i]) c = fordAt(px, py);
    else if (!wood[i]) c = groundAt(px, py, toWood[i], toBrook[i]);
    else if (toBrook[i] < 20 + blot * 16) { const s = stone(px, py, 12, 9, 66, 3), p = hash2(s.id, 1, 67); c = toBrook[i] < 3 ? VOID : p > 0.42 ? (s.edge < 1 ? VOID : s.lit && s.edge < 2.6 ? (p > 0.74 ? '#6b7a38' : '#8a867d') : p > 0.74 ? '#4a5a2a' : '#4f4e52') : turf(px, py, MOSS, 27, 0.8); }
    else c = grain > 0.76 ? '#1f3322' : grain > 0.34 ? '#16241a' : '#17141a';
    data.set(rgb(c), i * 4);
  }
  stoneFord(ROWS, brook, data, (px, py) => fordAt(px, py, true));
  const bare = Buffer.from(data);
  const inWood = (x, y) => wood[y * W + x] === 1 && cell(x, y) === '#', over = (x, y) => (wood[y * W + x] === 1 || brook[y * W + x] === 1) && '#~'.includes(cell(x, y));
  const of = { oak: drawing(TS + 'town_oak.png'), fir: drawing(TS + 'town_fir.png'), spruce: drawing(TS + 'town_spruce.png'), dead: drawing(TS + 'town_dead_oak.png'), old: drawing(PO + 'oak.png', LEAFED), birch: drawing(PO + 'birch.png', HALF), fallen: drawing(PO + 'fallen-oak.png'), crag: drawing(PO + 'crag.png'), briar: drawing(PO + 'briar.png') };
  const near = (x, y) => GREAT.some(([id, a, b]) => Math.abs(x - a * T) < of[id].w * (LOW.includes(id) ? 0.5 : 0.22) && y > b * T - of[id].h * 0.5 && y < b * T + (LOW.includes(id) ? 30 : 8));
  const young = drawing(TS + 'town_spruce_young.png'), birch = of.birch, pine = drawing('world/common/pine.png', UNDER), low = drawing(TS + 'town_shrub_low.png', UNDER), shrub = drawing(TS + 'town_shrub.png', UNDER), fern = drawing(TS + 'town_fern.png'), bramble = drawing('world/forest/th_bramble.png');
  sow(sheet, (x, y) => inWood(x, y) && !near(x, y) && toBrook[y * W + x] > 16, [[birch, 0.9, 40], [young, 1.2, 56], [pine, 1.5, 34], [low, 4, 22], [shrub, 1.4, 26], [fern, 1.6, 34], [bramble, 0.6, 44]], { step: 26, seed: 491, wild: 11, kindAt: (x, y) => (x < 29 * T && y < 14 * T ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]) });
  for (const [id, x, y, turned] of [...GREAT].sort((a, b) => a[2] - b[2])) plant(sheet, of[id], Math.round(x * T), Math.round(y * T), { turned: !!turned, solid: over, shade: LOW.includes(id) ? undefined : '#0b0a0c' });
  /* the brook keeps the sky in it, not the boughs over it; the slime's green is no grass's */
  relight(sheet, { stages: HOUR, without: ['#7ccf4a'], rag: 0.2, at: (x, y) => (brook[y * W + x] && data.readUInt32LE((y * W + x) * 4) === bare.readUInt32LE((y * W + x) * 4) ? null : hourAt(x, y, Math.min(toWood[y * W + x], 99))) });
  swapOn(sheet, (x, y) => !'#~'.includes(cell(x, y)), { '#0b0a0c': '#17141a' });
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) runPainter({ tool: 'thicket-ground', place: 'The Meadowbrook Thicket', set: 'forest-floor', sheet: 'meadowbrook_ground', paint: paintThicket, pieces: [
  { id: 'th_oak', set: 'forest', of: PO + 'oak', hues: LEAFED, kind: 'crown', what: 'a young oak in leaf' },
  { id: 'th_birch', set: 'forest', of: PO + 'birch', hues: HALF, stems: [[13, 0, true], [0, 5, false]], kind: 'tree', what: 'two birches from one root, still half green' },
] });
