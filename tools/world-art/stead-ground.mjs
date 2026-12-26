// ════════════════════════════════════════════════════════════════════════
// tools/world-art/stead-ground.mjs — WICKSTEAD, PAINTED BY RULE: the farm the Turncoats burned, the week the wheat should have come in.
//
//   the wheat    standing uncut between the Rick Yard and the river, a scarecrow in it, the harvest wagon left where the horses were taken out
//   the brook    down the middle of the farm, stone along its banks, breaking over the gravel of the cattle ford
//   the wood     oaks gone rust and gold, birch, hawthorn along every yard, the orchard's old trees in rows
//   the floors   stubble in the Rick Yard, its middle grown green again, the threshing floor at the Granary, husks in its joints, cobbles before the Barn, long grass and windfalls in the Orchard, the house's own
//                flagstones under the ash, wheel ruts at the Cart Shed. Pale and quiet where a party fights (CALM)
//
// The walk grid is src/data/world/maps/wickstead.grid.js and is only read. The buildings, the ricks and the fences are the map row's objects.
//   node tools/world-art/stead-ground.mjs            writes art/world/stead-floor/wickstead_ground.png
//   node tools/world-art/stead-ground.mjs --check    exit 1 unless that file is what this one paints
//   node tools/world-art/build.mjs --set stead-floor then packs it
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { drawing, turf, water, sow, plant } from './woodwork.mjs';
import GRID from '../../src/data/world/maps/wickstead.grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* the lanes: in from the Thicket road, up to the Granary, over the footbridge to the Barn, down through the Orchard to the house, and back over the ford */
const LANES = [[[-1, 20.4], [4, 20.6], [9, 20.2]], [[13.6, 15], [13.5, 11], [13.8, 8], [18, 8.6], [28, 8.6]], [[32, 8.6], [40, 8.4], [47, 9.2], [49.6, 13], [50.4, 17]], [[50.6, 22], [48.6, 25.6], [45.4, 27.6], [45, 30]], [[41, 32], [36, 31.6], [31.8, 31.4]], [[28.2, 31.4], [22, 31.6], [17, 32]], [[11.4, 24], [11.5, 28], [12.4, 31]]];
const SEGS = LANES.flatMap((w) => w.slice(1).map((b, i) => [w[i], b]));
function lane(px, py) {
  let d = 999;
  for (const [[ax, ay], [bx, by]] of SEGS) {
    const dx = (bx - ax) * T, dy = (by - ay) * T, t = Math.max(0, Math.min(1, ((px - ax * T) * dx + (py - ay * T) * dy) / (dx * dx + dy * dy)));
    d = Math.min(d, Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t));
  }
  return d;
}
/* where a party fights: [the middle x, y, half width, half height] in tiles, and its floor */
const CALM = Object.freeze([[14.8, 19.4, 5.4, 3.4, 'rick'], [14.2, 5.4, 5.2, 2.7, 'grain'], [46.3, 6.6, 5.4, 2.9, 'barn'], [48.4, 20.4, 5.2, 3.3, 'orchard'], [45.4, 33.4, 5.6, 3, 'house'], [13.4, 33.4, 5.2, 3, 'cart']]);
function calm(px, py) {
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.9 + (noise(px, py, 38, 12) - 0.5) * 0.36;
  let k = 0, room = null;
  for (const [x, y, a, b, of] of CALM) { const r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + ragged * Math.min(1, r); if (v > k) { k = v; room = of; } }
  return { k: Math.max(0, Math.min(1, k * 1.6)), room };
}
/* each yard's floor: its middle tone, the one under it, the one over it */
const YARDS = Object.freeze({ rick: ['#6b7a38', '#4a5a2a', '#a88457'], grain: ['#6a6865', '#4f4e52', '#8a867d'], barn: ['#6a6865', '#4f4e52', '#8a867d'], orchard: ['#3d6234', '#2c4a2c', '#557a3e'], house: ['#6a6865', '#4f4e52', '#8a867d'], cart: ['#8a6440', '#6e4c30', '#a88457'] });
const GRASS = ['#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38', '#a88457'], LUSH = ['#1f3322', '#2c4a2c', '#3d6234', '#557a3e', '#73944c'];
/* the cut field: all of the Rick Yard but the lane in */
const FIELD = (x, y) => x > 6 && x < 22 && y > 12.6 && y < 26.8;

/** Stubble: cut in rows, the furrow dark between them, every stalk a pale tick. */
function stubble(px, py, grain) {
  const v = py + (noise(px, py, 120, 31) - 0.5) * 14, j = Math.floor(v / 11), q = v - j * 11, top = 3 + Math.floor(hash2(px, j, 33) * 3);
  if (hash2(px, j, 32) > 0.56 && q > top && q < top + 4.5) return q < top + 1.4 ? '#c49a5c' : hash2(px, 3, 34) > 0.5 ? '#a88457' : '#8a6440';
  return q < 2 ? '#553a26' : grain > 0.62 ? '#8a6440' : '#6e4c30';
}

/* ── the open ground ────────────────────────────────────────────────── */
function groundAt(px, py, wood, wet) {
  const x = px / T, y = py / T, { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17), broad = noise(px, py, 90, 19);
  let c = turf(px, py, broad * 0.7 + blot * 0.3 > 0.52 || y < 11 ? GRASS : LUSH, 21, 0.6);
  if (hash2(px >> 1, py, 29) > 0.996) c = '#c49a5c';   // seed heads
  /* stubble: cut in rows, the furrow dark between them, every stalk a pale tick */
  if (FIELD(x + (blot - 0.5) * 0.9, y + (blot - 0.5) * 0.9)) {
    c = stubble(px, py, grain);
    if (broad > 0.62 && grain > 0.6 && c === '#6e4c30') c = '#4a5a2a';
  }
  /* the lanes, rutted */
  const d = lane(px, py), w = d + (noise(px, py, 60, 16) - 0.45) * 30 + (blot - 0.5) * 14;
  if (w < 24) {
    const rut = Math.abs(d + (noise(px, py, 30, 34) - 0.5) * 10 - 10);
    c = grain > 0.84 ? '#a88457' : grain > 0.24 ? '#8a6440' : '#6e4c30';
    if (rut < 1.6 + grain * 1.4 && blot > 0.4) c = grain > 0.5 ? '#6e4c30' : '#553a26';
    if (w > 18 && grain > 0.5) c = '#6e4c30';
  } else if (w < 30 && grain > 0.45) c = '#6e4c30';
  /* where they fight, and the yard round it */
  const pale = k - 0.36 - (blot - 0.5) * 0.7;
  if (room && pale > -0.24) {
    const [mid, low, high] = YARDS[room];
    if (pale > 0.02) {
      c = pale < 0.2 && grain > 0.6 ? low : mid;
      if (room === 'rick') { const v = py + (noise(px, py, 120, 31) - 0.5) * 14, q = ((v % 11) + 11) % 11; if (q < 1.2 && noise(px, py, 40, 41) > 0.36) c = low; else if (q > 3 && q < 6 && hash2(px >> 1, Math.floor(v / 11), 42) > 0.86 + pale * 0.08) c = high; else if (noise(px * 0.6, py * 1.6, 28, 43) > 0.71) c = '#8a6440'; }
      if (room === 'grain') { const chaff = Math.max(0, 0.5 - pale); {   /* the threshing floor: slabs laid square, husks in every joint */
        const row = Math.floor((py + (noise(px, py, 70, 38) - 0.5) * 5) / 21), at = px + hash2(row, 1, 39) * 40 + (noise(px, py, 50, 37) - 0.5) * 4, col = Math.floor(at / 37), a = at - col * 37, b = py + (noise(px, py, 70, 38) - 0.5) * 5 - row * 21, p = hash2(row, col, 36);
        c = b < 1.3 || a < 1.3 ? (noise(px, py, 11, 35) > 0.52 ? '#a88457' : low) : (b < 2.6 || a < 2.6) && p > 0.3 ? high : p > 0.86 ? low : p < 0.08 ? '#8a6440' : mid;
      }
        if (hash2(px >> 1, py, 43) > 0.988 - chaff * chaff * 2.2) c = hash2(px, py, 44) > 0.4 ? '#c49a5c' : '#a88457'; }
      if (room === 'orchard') { const t = turf(px, py, [low, low, mid, mid, high], 25, 0.2); c = t; if (hash2(px >> 1, py >> 1, 46) > 0.9985) c = '#8e1f1f'; else if (hash2(px >> 1, py >> 1, 47) > 0.998) c = '#a8743a'; }
      if (room === 'cart') { const u = Math.abs(((py + px * 0.16 + (noise(px, py, 60, 48) - 0.5) * 26) % 58) - 29); if (Math.abs(u - 9) < 1.3 + grain && noise(px, py, 50, 49) > 0.34) c = low; else { const s = stone(px, py, 10, 8, 50, 3); if (hash2(s.id, 1, 40) > 0.74 + pale * 0.2) c = s.edge < 1.2 ? low : s.lit && s.edge < 2.4 ? '#8a867d' : '#6a6865'; } }
      if (room === 'barn') {   /* cobbles, laid well and long ago */
        const s = stone(px, py, 12, 9, 51, 3), p = hash2(s.id, 1, 52);
        c = s.edge < 1.1 ? (noise(px, py, 20, 53) > 0.66 ? '#4a5a2a' : low) : s.lit && s.edge < 2.4 && p > 0.45 ? high : p > 0.9 ? low : p < 0.07 ? '#8a6440' : mid;
      }
      if (room === 'house') {  /* the house's own floor: flagstones under the ash, the boards of the far room burned through */
        const s = stone(px, py, 34, 25, 54, 4), ash = noise(px, py, 46, 55) + (grain - 0.5) * 0.3;
        c = ash > 0.56 ? mid : s.edge < 1.4 ? '#3a3a3e' : s.lit && s.edge < 3 ? high : hash2(s.id, 1, 56) > 0.82 ? low : mid;
        if (ash > 0.72 && grain > 0.56) c = high;
        if (hash2(px >> 1, py >> 1, 57) > 0.995) c = '#2c2e33';
      }
    } else if (grain > (pale > -0.1 ? 0.24 : 0.56)) c = room === 'house' ? (blot > 0.5 ? '#2c2e33' : '#17141a') : room === 'orchard' ? c : room === 'barn' ? (blot > 0.5 ? '#6e4c30' : '#8a6440') : room === 'grain' ? (hash2(px >> 1, py, 43) > 0.6 ? '#a88457' : blot > 0.5 ? '#6e4c30' : '#8a6440') : low;
  }
  /* mud and stone down the brook's bank */
  if (wet < 24 + blot * 14) {
    const s = stone(px, py, 9, 7, 58, 3), p = hash2(s.id, 1, 59);
    c = wet < 4 ? '#2a1c14' : grain > 0.6 ? '#553a26' : '#3d2a1d';
    if (p > 0.5 - (wet < 14 ? 0.24 : 0)) c = s.edge < 1 ? '#231d1f' : s.lit && s.edge < 2.4 ? '#8a867d' : p > 0.8 ? '#6a6865' : '#4f4e52';
  }
  /* the hedge's shade along its foot */
  if (wood < 4 + blot * 7) c = grain > 0.5 ? '#1f3322' : '#16241a'; else if (wood < 12 + blot * 12) c = ({ '#a88457': '#6b7a38', '#6b7a38': '#4a5a2a', '#4a5a2a': '#2c4a2c', '#73944c': '#3d6234', '#557a3e': '#2c4a2c', '#3d6234': '#2c4a2c', '#2c4a2c': '#1f3322', '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#c49a5c': '#8a6440', '#6a6865': '#4f4e52', '#8a867d': '#6a6865', '#4f4e52': '#3a3a3e' })[c] || c;
  if (hash2(px >> 1, py, 30) > 0.9966 && (!room || pale < 0)) c = '#16241a';
  return c;
}
/** The cattle ford: the brook over its own gravel, a round stone wherever a beast put its foot. */
function fordAt(px, py, dry) {
  const v = px - py * 0.1, thread = Math.abs(noise(v * 1.1, py * 0.34, 30, 62) - 0.5), s = stone(px, py, 12, 9, 61, 3), p = hash2(s.id, 1, 63), g = noise(px, py, 6, 64);
  if (!dry && thread < 0.03) return g > 0.66 ? '#c4ccd2' : '#4f7a80';
  if (!dry && thread < 0.055) return '#2e4a52';
  if (s.edge < 1.1) return thread < 0.13 ? '#2c2e33' : '#3d2a1d';
  return s.lit && s.edge < 2.6 && p > 0.3 ? '#aaa49a' : p > 0.7 ? '#8a867d' : p > 0.34 ? '#6a6865' : p > 0.16 ? '#8a6440' : '#4f4e52';
}

/* ── what stands round it ───────────────────────────────────────────── */
const TS = 'world/townside/', PO = 'world-src/gen-2026-12-26-polish/wick/';
/* late sun, kept under the light of a fight */
const LATE = { '#a8743a': '#6b7a38', '#7a4f26': '#4a5a2a', '#8a6440': '#4a5a2a', '#cfa25c': '#a88457', '#c49a5c': '#a88457', '#f2a03a': '#a88457' }, PALE = { '#c4ccd2': '#a88457', '#e6dcbc': '#c49a5c', '#aaa49a': '#8a6440', '#8a867d': '#6b7a38', '#6a6865': '#4a5a2a', '#4f4e52': '#2c4a2c', '#3a3a3e': '#1f3322', '#2c2e33': '#1f3322' }, TURNED = { '#73944c': '#a8743a', '#557a3e': '#7a4f26', '#3d6234': '#553a26', '#2c4a2c': '#3d2a1d', '#6b7a38': '#8a6440', '#4a5a2a': '#553a26', '#1f3322': '#2a1c14' };
const RUST = { '#f2a03a': '#a8743a', '#cfa25c': '#a8743a', '#e8c547': '#c49a5c', '#ffd36a': '#c49a5c', '#c49a5c': '#a88457', '#e6dcbc': '#c9bfa0' }, GOLD = { '#ffd36a': '#c49a5c', '#e8c547': '#c49a5c', '#f2a03a': '#cfa25c', '#e6dcbc': '#c49a5c' }, DIM = { '#73944c': '#557a3e', '#557a3e': '#3d6234', '#3d6234': '#2c4a2c', '#6b7a38': '#4a5a2a' };
/* the standing wheat, in tiles: [x0, y0, x1, y1] */
const WHEAT = [22, 12.4, 26.7, 26.8], CUT = [22, 22.6, 26.8, 26.8], CROW = [24.4, 16.6];
const inWheat = (x, y) => x > WHEAT[0] * T && x < WHEAT[2] * T + (noise(x, y, 40, 71) - 0.5) * 22 && y > WHEAT[1] * T && y < WHEAT[3] * T;
/* ...the end of it they had cut when the smoke went up, and the ring trodden round the scarecrow */
const isCut = (x, y) => y > CUT[1] * T + (noise(x, 1, 44, 75) - 0.5) * 40 || (Math.abs(x - CROW[0] * T) < 34 && y > CROW[1] * T - 6 && y < CROW[1] * T + 46);
/* the orchard's old trees in the hedge, by the foot's middle, tiles */
const APPLES = [[42.5, 14.95], [45.5, 14.95], [51.5, 14.95], [54.5, 14.95], [37.3, 16.6], [37.5, 19.9], [36.2, 22.6], [37.3, 25.3]];
/* the great oaks, whole, by the foot: [x, y, turned] */
const OAKS = [[2.2, 14.4, 0], [3.8, 16.8, 1], [2, 26.6, 0], [1.9, 38.6, 1], [33.9, 25.6, 0], [34, 14.8, 1], [25.6, 38.8, 0], [34.2, 38.7, 0], [57.9, 14.6, 1], [58.2, 28.9, 0], [1.9, 3.6, 1], [58, 4.2, 0], [57.9, 38.9, 1], [25.8, 4.4, 1], [53.8, 28.95, 1], [34, 4.4, 0]];

/** The whole paint: { width, height, data }. */
export function paintStead() {
  const { mask: wood } = rockMask(ROWS, (c) => c === '#', { soft: 11, stray: 0.4, seed: 361 }), { mask: brook } = rockMask(ROWS, (c) => c === '~' || c === '=', { soft: 13, stray: 0.36, scale: 40, seed: 362 }), { mask: ford } = rockMask(ROWS, (c) => c === ':', { soft: 8, stray: 0.5, scale: 26, seed: 363 });
  const cell = (px, py) => (ROWS[Math.max(0, Math.min(GH - 1, Math.floor(py / T)))] || '')[Math.max(0, Math.min(GW - 1, Math.floor(px / T)))];
  for (let i = 0; i < brook.length; i++) { if (ford[i]) brook[i] = 0; if (brook[i]) wood[i] = 0; }
  /* nobody wades: the brook keeps off the foot of every open tile (tools/world-art/crossings.mjs) */
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (ROWS[y][x] === '.') for (let b = -11; b < 12; b++) for (let a = -15; a < 16; a++) {
    const px = x * T + 16 + a, py = y * T + 28 + b;
    if (py < H && Math.hypot(a / 13, b / 9) + (noise(px, py, 9, 54) - 0.5) * 0.5 < 1) brook[py * W + px] = 0;
  }
  const toWood = farFrom(wood, W, H, 1), toBrook = farFrom(brook, W, H, 1), inBrook = farFrom(brook, W, H, 0);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, blot = noise(px, py, 15, 17), grain = noise(px, py, 6, 18);
    let c;
    if (brook[i]) c = water(py, px, inBrook[i], (noise(px, py, 220, 65) - 0.5) * 0.4, 371, py > 27 * T && py < 36 * T ? 0.8 : 0.34);
    else if (ford[i]) c = fordAt(px, py);
    else if (!wood[i]) c = groundAt(px, py, toWood[i], toBrook[i]);
    else if (toBrook[i] < 20 + blot * 16) { const s = stone(px, py, 11, 8, 66, 3), p = hash2(s.id, 1, 67); c = toBrook[i] < 3 ? VOID : p > 0.42 ? (s.edge < 1 ? VOID : s.lit && s.edge < 2.6 ? '#8a867d' : p > 0.72 ? '#6a6865' : '#4f4e52') : turf(px, py, DIMGRASS, 27, 0.8); }
    else c = inWheat(px, py) ? (isCut(px, py) ? stubble(px, py, grain) : grain > 0.5 ? '#553a26' : '#3d2a1d') : grain > 0.72 ? '#1f3322' : grain > 0.3 ? '#16241a' : '#17141a';
    data.set(rgb(c), i * 4);
  }
  /* ...and where a thread of the ford runs under a foot, a stone stands up through it */
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (ROWS[y][x] === ':') for (let py = y * T + 17; py < Math.min(H, y * T + 41); py++) for (let px = x * T; px < x * T + 33; px++) {
    if (Math.hypot((px - x * T - 16) / 12, (py - y * T - 28) / 7.5) + (noise(px, py, 9, 54) - 0.5) * 0.5 < 1 && !brook[py * W + px]) data.set(rgb(fordAt(px, py, true)), (py * W + px) * 4);
  }
  const solid = (x, y) => cell(x, y) === '#' && wood[y * W + x] === 1;
  /* the wood: oaks and birch behind, hawthorn before them */
  const near = (x, y) => APPLES.some(([a, b]) => Math.abs(x - a * T) < 30 && y > b * T - 60 && y < b * T + 34) || OAKS.some(([a, b]) => Math.abs(x - a * T) < 40 && y > b * T - 76 && y < b * T + 4);
  const oaks = [drawing(PO + 'oak.png', RUST), drawing(PO + 'oak.png', LATE)], birch = drawing(PO + 'birch.png', GOLD), haw = drawing(PO + 'hawthorn.png', PALE), low = drawing(TS + 'town_shrub_low.png', DIM), rusty = drawing(TS + 'town_shrub_low.png', TURNED), pine = drawing('world/common/pine.png', DIM);
  const kinds = [[birch, 1, 46], [pine, 1, 38], [haw, 1.4, 54], [low, 3.4, 24], [rusty, 2, 24]];
  sow(sheet, (x, y) => solid(x, y) && !inWheat(x, y) && !near(x, y) && toBrook[y * W + x] > 18, kinds, { step: 27, seed: 391, wild: 11 });
  for (const [n, [x, y, turned]] of [...OAKS.entries()].sort((a, b) => a[1][1] - b[1][1])) plant(sheet, oaks[n & 1], Math.round(x * T), Math.round(y * T), { turned: !!turned, solid: (a, b) => cell(a, b) === '#', shade: '#0b0a0c' });
  /* the orchard */
  const apple = drawing('world/stead/wk_apple_tree.png');
  for (const [i, [x, y]] of APPLES.entries()) plant(sheet, apple, Math.round(x * T), Math.round(y * T + 26), { turned: (i & 1) === 1, solid: (a, b) => cell(a, b) === '#', shade: '#0b0a0c' });
  /* the wheat, ear over ear, and what was left in it */
  const LIT = { '#17141a': '#2a1c14', '#2a1c14': '#3d2a1d', '#231d1f': '#3d2a1d', '#3d2a1d': '#553a26', '#4a2e18': '#6e4c30', '#553a26': '#7a4f26', '#7a4f26': '#a8743a', '#ffd36a': '#cfa25c', '#e8c547': '#cfa25c', '#f2a03a': '#c49a5c', '#dcae86': '#cfa25c' };
  const ripe = [drawing(PO + 'wheat.png', { ...LIT, '#cfa25c': '#c49a5c' }), drawing(PO + 'wheat.png', LIT), drawing(PO + 'wheat.png', { ...LIT, '#7a4f26': '#8a6440', '#cfa25c': '#a88457', '#c49a5c': '#a88457', '#dcae86': '#c49a5c' })], stands = [];
  for (let y = WHEAT[1] * T + 36, j = 0; y < WHEAT[3] * T; y += 12, j++) for (let x = WHEAT[0] * T + 16; x < WHEAT[2] * T + 20; x += 27) {
    const fx = x + ((j * 17) % 27) - 10 + (hash2(x, j, 72) - 0.5) * 10, fy = y + (hash2(x, j, 73) - 0.5) * 7, sway = noise(fx * 0.7, fy, 58, 76);
    if (!isCut(fx, fy)) stands.push([ripe[sway > 0.6 ? 1 : sway > 0.38 ? 0 : 2], fx, fy, hash2(x, j, 74) > 0.5, (a, b) => cell(a, b) === '#' && a > WHEAT[0] * T + (noise(1, b, 13, 77) - 0.4) * 9 && (inWheat(a, b) || b < y)]);
  }
  stands.push([drawing(PO + 'scarecrow.png'), CROW[0] * T, CROW[1] * T + 26, false, (a, b) => cell(a, b) === '#'], [drawing(PO + 'wagon.png'), 24.5 * T, 26.2 * T, false, (a, b) => cell(a, b) === '#']);
  for (const [p, x, y, turned, on] of stands.sort((a, b) => a[2] - b[2])) plant(sheet, p, Math.round(x), Math.round(y), { turned, solid: on });
  /* the trunk that came down on the orchard hedge, and the rails the cattle went through */
  plant(sheet, drawing(PO + 'fallen.png'), Math.round(17.8 * T), Math.round(12.3 * T), { solid: (a, b) => cell(a, b) === '#' });
  plant(sheet, drawing(PO + 'fence.png'), Math.round(8.2 * T), Math.round(12.5 * T), { solid: (a, b) => cell(a, b) === '#' });
  plant(sheet, drawing(PO + 'fence.png'), Math.round(52.6 * T), Math.round(27.4 * T), { turned: true, solid: (a, b) => cell(a, b) === '#' });
  return { width: W, height: H, data };
}
const DIMGRASS = ['#16241a', '#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38'];

/* the lone trees of the yards: [id, the drawing, its colors, its class, what it is, and each time it is drawn: right, down, turned] */
const PIECES = Object.freeze([['wk_birch', 'birch', GOLD, 'tree', 'two birches from one root, turning gold', [[13, 0, true], [0, 5, false]]], ['wk_hawthorn', 'hawthorn', PALE, 'fixture', 'a hawthorn gone over', [[0, 0, false]]]]);

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'stead-floor', 'wickstead_ground.png'), img = paintStead();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ stead-ground: the committed paint is this file\'s' : '✗ stead-ground: wickstead_ground.png is not what this file paints: run it, then build.mjs --set stead-floor');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  for (const [id, of, tint, kind, what, stems] of PIECES) {
    const p = drawing(PO + of + '.png', tint), w = p.w + Math.max(...stems.map((q) => q[0])), h = p.h + Math.max(...stems.map((q) => q[1])), data = Buffer.alloc(w * h * 4);
    for (const [right, down, turned] of stems) for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = p.at(turned ? p.w - 1 - x : x, y); if (c) data.set([...rgb(c).slice(0, 3), 255], ((y + down) * w + x + right) * 4); }
    writeFileSync(join(ROOT, ART_DIR, 'stead', id + '.png'), encodePNG({ width: w, height: h, data }));
    writeFileSync(join(ROOT, ART_DIR, 'stead', id + '.json'), JSON.stringify({ id, class: kind, style: 's1', drawn: 'tools/world-art/stead-ground.mjs', of: PO + of, material: 'native', source: id + '.png', frame: [w, h], anchor_px: [w >> 1, h - 1], footprint: [1, 1], anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], notes: 'Wickstead: ' + what + ', by tools/world-art/stead-ground.mjs.' }, null, 2) + '\n');
  }
  console.log('stead-ground: ' + W + 'x' + H + ' painted');
}
