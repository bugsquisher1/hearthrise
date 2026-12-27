// ════════════════════════════════════════════════════════════════════════
// tools/world-art/slake-ground.mjs — THE SLAKE'S OWN GROUND (2026-12-26). It was brown mud with stains and shields strewn over it, and a green meadow round it.
//
//   the reeds    straw-gold, dead since autumn, as tall as a man and as thick as a wall: sown clump by clump, bare willows and dead oaks standing out of them
//   the creeks   slack water, green with the copper it drops, a crust of it along every bank
//   the silt     ribbed by the last tide, with the mudlarks' duckboards laid over it from one hard to the next, and their huts on stilts in the reeds
//   the hards    where the silt has dried and will carry a fight (CALM): cracked and gray, or sand, even and quiet
//   the dead     what came down from the Ford, green to the bone, standing in the reeds or lying where it fell
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/the_slake/grid.js) is not touched.
//   node tools/world-art/slake-ground.mjs           writes art/world/slake-floor/the_slake_ground.png (then build.mjs --set slake-floor)
//   node tools/world-art/slake-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../../tests/_is-main.mjs';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { drawing, water, sow, plant } from './woodwork.mjs';
import GRID from '../../src/data/grounds/the_slake/grid.js';

const T = 32, ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;

/* the duckboards: in from the north, over the four crossings, round the barge */
const BOARDS = [[[13.4, -1], [13.8, 3], [15.4, 6.2], [18.6, 9.4], [18.8, 14.4], [20.4, 19]], [[15.4, 6.2], [22, 5.2], [29.4, 4.6], [36, 5], [42.4, 6.2], [42.8, 12], [42.2, 16.4]], [[20.4, 19], [27, 17.6], [35, 17.2], [42.2, 16.4], [48.4, 19.2], [49.4, 25], [49, 30], [45, 33], [40.4, 34.2]], [[20.4, 19], [24.6, 24], [28, 27], [28.2, 32], [34, 34.6], [40.4, 34.2]], [[28.2, 32], [23, 34.4], [18, 34.6], [9.4, 34.2]]];
const SEGS = []; for (const w of BOARDS) { let from = 0; w.slice(1).forEach((b, i) => { const a = w[i], long = Math.hypot(b[0] - a[0], b[1] - a[1]) * T; SEGS.push([a, b, from, long]); from += long; }); }
/** The board under a px: how far along its run, how far across it, or null. */
function board(px, py) {
  let best = null;
  for (const [a, b, from, long] of SEGS) {
    const ux = (b[0] - a[0]) * T / long, uy = (b[1] - a[1]) * T / long, dx = px - a[0] * T, dy = py - a[1] * T, on = dx * ux + dy * uy, off = dx * uy - dy * ux;
    if (on < -4 || on > long + 4 || Math.abs(off) > 22) continue;
    if (!best || Math.abs(off) < Math.abs(best.off)) best = { on: from + on, off, seed: Math.round(a[0] * 7 + a[1] * 13) };
  }
  return best;
}
/* where a party fights: [the middle x, y, half width, half height] in tiles, and its floor */
const CALM = Object.freeze([[15.6, 6.2, 5.2, 3, 'dried'], [42.4, 6.2, 5.4, 3.1, 'sand'], [48.4, 19.4, 5.6, 3.3, 'dried'], [40.4, 34.2, 5.4, 3, 'dried'], [9.6, 34.2, 5, 2.9, 'sand'], [20.4, 19.4, 5.2, 3.3, 'sand']]);
function calm(px, py) {
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.9 + (noise(px, py, 38, 12) - 0.5) * 0.36;
  let k = 0, room = null;
  for (const [x, y, a, b, of] of CALM) { const r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + ragged * Math.min(1, r); if (v > k) { k = v; room = of; } }
  return { k: Math.max(0, Math.min(1, k * 1.6)), room };
}
const ROOMS = Object.freeze({ dried: ['#4f4e52', '#3a3a3e', '#6a6865'], sand: ['#6e4c30', '#553a26', '#8a6440'] });

/* ── the silt ───────────────────────────────────────────────────────── */
/** Tide-ribbed silt at a px: ridge and trough bending round each other, a skin of wet in the troughs, green where the copper has settled. */
function silt(px, py, grain, wet) {
  const bend = (noise(px, py, 70, 21) - 0.5) * 60 + (noise(px, py, 24, 22) - 0.5) * 14, v = py * 1 + px * 0.26 + bend, q = ((v % 9) + 9) % 9, flat = noise(px, py, 34, 23), brown = noise(px, py, 88, 24) + (grain - 0.5) * 0.12 > 0.54;
  const [mid, low, high] = brown ? ['#3d2a1d', '#2a1c14', '#553a26'] : ['#3a3a3e', '#2c2e33', '#4f4e52'];
  let c = mid;
  if (flat > 0.34) c = q < 1.4 ? high : q > 6.4 ? low : mid; else if (grain > 0.8) c = low;
  const green = noise(px, py, 30, 25) + (grain - 0.5) * 0.3 + Math.max(0, 40 - wet) * 0.005;
  if (green > 0.78) c = q > 5.6 ? '#3d6234' : grain > 0.5 ? '#4a5a2a' : c;
  if (hash2(px >> 1, py >> 1, 26) > 0.997) c = hash2(px >> 1, py >> 1, 27) > 0.6 ? '#8a867d' : '#557a3e';
  return c;
}
function groundAt(px, py, reed, wet, shallow) {
  const { k, room } = calm(px, py), grain = noise(px, py, 6, 18), blot = noise(px, py, 15, 17);
  let c = silt(px, py, grain, wet);
  if (hash2(px >> 1, py, 29) > 0.994) c = '#2f2723';   // the bank's black mud, out on the silt too, so a dry foot by the creek never reads as creek
  if (shallow && c !== '#3d6234') c = ({ '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#6e4c30': '#553a26', '#553a26': '#3d2a1d' })[c] || c;
  /* the bank: a crust of copper at the water, black mud above it */
  if (wet < 3.4 + blot * 2) c = grain > 0.5 ? '#557a3e' : '#73944c'; else if (wet < 8 + blot * 6) c = grain > 0.6 ? '#2f2723' : '#231d1f'; else if (wet < 14 + blot * 12) c = grain > 0.4 ? '#3d2a1d' : '#2f2723';
  /* where they fight: silt gone hard */
  const pale = k - 0.34 - (blot - 0.5) * 0.7;
  let hard = false;
  if (pale > -0.16 && room && wet > 10) {
    const [mid, low, high] = ROOMS[room], s = stone(px + (noise(px, py, 20, 40) - 0.5) * 8, py * 1.2, 40, 30, 41, 12);
    if (pale > 0.04) {
      hard = pale > 0.2; c = pale < 0.22 && grain > 0.6 ? low : mid;
      if (room === 'dried') { if (s.edge < 1.2 && noise(px, py, 30, 43) > 0.34) c = low; else if (s.edge < 2.4 && s.lit && noise(px, py, 30, 43) > 0.5) c = high; }
      else { const v = py + px * 0.2 + (noise(px, py, 60, 44) - 0.5) * 50, q = ((v % 13) + 13) % 13, on = noise(px * 0.6, py * 2, 20, 45); if (on > 0.56 && q < 1.2) c = low; else if (on > 0.66 && q < 2.4) c = high; }
      if (hash2(px >> 1, py >> 1, 46) > 0.996) c = high;
    } else if (grain > (pale > -0.06 ? 0.3 : 0.56)) c = low;
  }
  /* the duckboards: gray split planks, a few gone, none laid where the ground is hard */
  const b = hard ? null : board(px, py);
  if (b && !(pale > 0.04 && hash2(Math.floor(b.on / 9), b.seed, 61) > 0.5 - pale)) {
    const n = Math.floor(b.on / 9), at = b.on - n * 9, end = 13 + hash2(n, b.seed, 62) * 6, lean = (hash2(n, b.seed, 63) - 0.5) * 5;
    if (hash2(n, b.seed, 64) > 0.09) {
      if (Math.abs(b.off + lean) < end) {
        const age = hash2(n, b.seed, 65), split = noise(b.off * 0.5 + n * 40, at * 3, 7, 66), worn = age > 0.62 ? ['#6e4c30', '#553a26', '#8a6440'] : age > 0.2 ? ['#6a6865', '#4f4e52', '#8a867d'] : ['#553a26', '#3d2a1d', '#6e4c30'];
        c = at < 1 || Math.abs(b.off + lean) > end - 1 ? '#17141a' : at < 2.2 ? worn[2] : split > 0.76 ? worn[1] : worn[0];
        if (Math.abs(Math.abs(b.off + lean) - 9) < 0.8 && at > 4 && at < 5.4) c = '#231d1f';
      } else if (Math.abs(b.off + lean) < end + 3 && b.off < 0) c = '#231d1f';
    }
  }
  /* the shade under the reeds */
  if (reed < 4 + blot * 9) c = '#17141a'; else if (reed < 11 + blot * 14) c = ({ '#8a6440': '#553a26', '#6e4c30': '#3d2a1d', '#553a26': '#2f2723', '#a88457': '#6e4c30', '#6a6865': '#3a3a3e', '#4f4e52': '#2c2e33', '#8a867d': '#4f4e52', '#3a3a3e': '#231d1f' })[c] || c;
  return c;
}

/* ── the reeds, and what stands in them ─────────────────────────────── */
const TS = 'world/townside/', HF = 'world-src/gen-2026-12-26-noon/sheet/hf/';
/* green gone to straw */
const STRAW = (c) => { const [r, g, b] = rgb(c); return g > r && g > b ? (g > 0x80 ? '#c49a5c' : g > 0x68 ? '#a88457' : g > 0x50 ? '#8a6440' : g > 0x40 ? '#6e4c30' : g > 0x2c ? '#553a26' : '#2a1c14') : c; };
/* a willow that never leafed again: what hung green hangs gray */
const WITHERED = (c) => { const [r, g, b] = rgb(c); return g > r && g > b ? (g > 0x80 ? '#8a867d' : g > 0x68 ? '#6a6865' : g > 0x50 ? '#4a5a2a' : g > 0x40 ? '#3a3a3e' : g > 0x2c ? '#2f2723' : '#17141a') : c; };
/* bronze and iron the copper has eaten */
const GREENED = (c) => { const [r, g, b] = rgb(c), l = r * 0.3 + g * 0.59 + b * 0.11; return l > 196 ? '#86b4b4' : l > 128 ? '#4f7a80' : l > 84 ? '#2e4a52' : l > 48 ? '#2c4a2c' : l > 26 ? '#1f3322' : '#0b0a0c'; };
/* gray silt dried on it */
const SILTED = { '#aaa49a': '#8a867d', '#c9bfa0': '#aaa49a', '#e6dcbc': '#c9bfa0', '#8e1f1f': '#4f7a80', '#5e1a1f': '#2e4a52', '#c23a2a': '#4f7a80', '#6e4c30': '#4f4e52', '#553a26': '#3a3a3e', '#3d2a1d': '#2c2e33' };
/** A drawing laid on its side. */
const felled = (p) => ({ w: p.h, h: p.w, at: (x, y) => p.at(y, p.h - 1 - x) });
/** A mudlark's hut at its foot's middle: stilts in the mud, a plank cabin, a reed roof, a lamp in the door. */
function hut({ data, w: SW, h: SH }, x, y, w, seed, solid) {
  const put = (px, py, c) => { if (px >= 0 && py >= 0 && px < SW && py < SH && solid(px, py)) data.set([...rgb(c).slice(0, 3), 255], (py * SW + px) * 4); };
  const legs = 24, wall = 29, roof = 34, hw = w >> 1;
  for (let b = 0; b < legs + 3; b++) for (const l of [-hw + 5, -hw / 3 | 0, hw / 3 | 0, hw - 6]) for (let a = 0; a < 4; a++) put(x + l + a, y - b, a === 0 ? '#17141a' : a === 1 ? '#6e4c30' : a === 2 ? '#553a26' : '#231d1f');
  for (let b = 0; b < 6; b++) for (let a = -hw - 3; a <= hw + 3; a++) put(x + a, y - legs - b, b === 0 || b === 5 || Math.abs(a) === hw + 3 ? '#17141a' : (a + 200) % 9 === 0 ? '#2a1c14' : b === 4 ? '#8a867d' : '#4f4e52');
  for (let b = 0; b < wall; b++) for (let a = -hw + 2; a <= hw - 2; a++) {
    const plank = Math.floor((a + 200) / 6), at = (a + 200) % 6, tone = hash2(plank, seed, 71), door = Math.abs(a + 4) < 7 && b < 21;
    let c = at === 0 ? '#17141a' : tone > 0.7 ? '#6a6865' : tone > 0.3 ? '#4f4e52' : '#553a26';
    if (at === 1 && tone > 0.3) c = tone > 0.7 ? '#8a867d' : '#6a6865';
    if (Math.abs(a) === hw - 2) c = '#17141a'; if (b > wall - 7) c = '#231d1f';
    if (door) c = Math.abs(a + 4) === 6 || b === 20 ? '#17141a' : b > 14 && Math.abs(a + 4) < 2 ? '#f2a03a' : b > 11 && Math.abs(a + 4) < 4 ? '#7a4f26' : '#2a1c14';
    put(x + a, y - legs - 6 - b, c);
  }
  for (let b = 0; b < roof; b++) { const half = hw + 9 - Math.floor(b * 0.42), base = y - legs - 6 - wall + 5; for (let a = -half; a <= half; a++) {
    const row = Math.floor((b + Math.floor(hash2(a >> 1, seed, 72) * 4)) / 7), in7 = (b + Math.floor(hash2(a >> 1, seed, 72) * 4)) % 7, blade = hash2(a, row, seed + 73);
    let c = in7 < 1 ? '#553a26' : blade > 0.72 ? '#c49a5c' : blade > 0.34 ? '#a88457' : '#8a6440';
    if (a > half * 0.45) c = ({ '#c49a5c': '#a88457', '#a88457': '#8a6440', '#8a6440': '#6e4c30' })[c] || c; if (blade < 0.1 && b < roof - 6) c = '#6b7a38';
    if (Math.abs(a) >= half - 1 || b === roof - 1 || (b === 0 && blade > 0.3)) c = '#17141a'; if (b > roof - 5 && b < roof - 1) c = (a + 200) % 12 < 2 ? '#2a1c14' : '#6e4c30';
    put(x + a, base - b, c);
  } }
}
/* [the foot's middle x, y in tiles, width px] */
const HUTS = Object.freeze([[8.4, 19.6, 70], [28.4, 2.85, 62], [9, 23.7, 58], [51, 2.4, 60], [56.6, 7.2, 58], [2.7, 7.6, 62]]);
/* the dead who never lay down, and the ones who did: [x, y in tiles, which, felled] */
const DEAD = Object.freeze([[5.4, 3.4, 0], [24.4, 2.9, 1], [33.6, 2.8, 2], [53.4, 4.6, 0], [11.4, 17.4, 2], [11.8, 21, 0], [57.2, 33.4, 1], [2, 35.6, 2], [46, 38.8, 0], [15.6, 39, 1], [36.8, 39, 2], [31.4, 7.9, 1]]);

/** The whole paint: { width, height, data }. */
export function paintSlake() {
  const { mask: reed } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.46, seed: 261 }), { mask: creek } = rockMask(ROWS, (c) => c === '~', { soft: 13, stray: 0.44, scale: 40, seed: 262 }), { mask: shallow } = rockMask(ROWS, (c) => c === ':', { soft: 12, stray: 0.6, scale: 30, seed: 263 });
  const cell = (px, py) => (ROWS[Math.max(0, Math.min(GH - 1, Math.floor(py / T)))] || '')[Math.max(0, Math.min(GW - 1, Math.floor(px / T)))];
  /* nobody wades: the creek keeps off the foot of every open tile (tools/world-art/crossings.mjs) */
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (ROWS[y][x] === '.') for (let b = -11; b < 12; b++) for (let a = -15; a < 16; a++) {
    const px = x * T + 16 + a, py = y * T + 28 + b;
    if (py < H && Math.hypot(a / 13, b / 9) + (noise(px, py, 9, 54) - 0.5) * 0.5 < 1) creek[py * W + px] = 0;
  }
  for (let i = 0; i < creek.length; i++) if (creek[i]) reed[i] = 0;
  const toReed = farFrom(reed, W, H, 1), toCreek = farFrom(creek, W, H, 1), inCreek = farFrom(creek, W, H, 0);
  const data = Buffer.alloc(W * H * 4, 255), sheet = { data, w: W, h: H };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, blot = noise(px, py, 15, 17), grain = noise(px, py, 6, 18);
    let c;
    if (creek[i]) c = water(px, py, inCreek[i], (noise(px, py, 200, 64) - 0.5) * 0.5, 271, 0.06, COPPER);
    else if (!reed[i]) c = groundAt(px, py, toReed[i], toCreek[i], shallow[i]);
    else c = toCreek[i] < 4 ? '#557a3e' : toCreek[i] < 10 + blot * 8 ? '#231d1f' : grain > 0.7 ? '#553a26' : grain > 0.36 ? '#3d2a1d' : '#2a1c14';
    data.set(rgb(c), i * 4);
  }
  const solid = (x, y) => cell(x, y) === '#' && reed[y * W + x] === 1;
  const taken = (x, y) => HUTS.some(([a, b, w]) => Math.abs(x - a * T) < w * 0.56 + 4 && y > b * T - 92 && y < b * T + 6) || DEAD.some(([a, b]) => Math.abs(x - a * T) < 20 && y > b * T - 42 && y < b * T + 2);
  const kinds = [[drawing(TS + 'town_willow.png', WITHERED), 0.5, 190], [drawing(TS + 'town_dead_oak.png', STRAW), 0.9, 150], [drawing(TS + 'town_cattails.png', STRAW), 5, 24], [drawing(HF + 'c05.png', STRAW), 4, 26], [drawing(TS + 'town_reeds.png'), 6, 24]];
  sow(sheet, (x, y) => solid(x, y) && !taken(x, y), kinds, { step: 21, seed: 291, wild: 9, shade: '#17141a' });
  for (const [x, y, w] of HUTS) hut(sheet, Math.round(x * T), Math.round(y * T), w, 80 + Math.round(x), (a, b) => cell(a, b) === '#');
  const men = [drawing('world/slake/greened_pikeman.png', GREENED, [0, 0, 96, 72]), drawing('world-src/gen-2026-12-27-krell/old-krell-still.png', GREENED, [0, 0, 64, 64]), drawing('world/slake/greened_pikeman.png', GREENED, [0, 4 * 72, 96, 72])];
  for (const [x, y, n] of DEAD) plant(sheet, men[n], Math.round(x * T), Math.round(y * T), { solid: (a, b) => cell(a, b) === '#', shade: '#0b0a0c' });
  /* boats that will not float again */
  for (const [x, y, t] of [[6.8, 13.4, 0], [31.8, 13.5, 1], [57.9, 13.2, 1], [41.6, 28.8, 0], [12.8, 28.6, 1]]) plant(sheet, drawing(TS + 'town_rowboat.png', (c) => ({ '#8a6440': '#6a6865', '#6e4c30': '#4f4e52', '#a88457': '#8a867d', '#c49a5c': '#8a867d', '#553a26': '#3a3a3e' })[c] || c), Math.round(x * T), Math.round(y * T), { turned: !!t, solid: (a, b) => cell(a, b) === '~' });
  return { width: W, height: H, data };
}
const COPPER = { '#2b4a6a': '#2e4a52', '#1a2c44': '#1f3322', '#2e4a52': '#4f7a80', '#4f7a80': '#86b4b4', '#86b4b4': '#c8e6e0' };

/* ── the pieces that stand on it: the drawings above, in the Slake's own colors ── */
/* [id, class, the drawing it is, its colors, one frame of it or none, footprint, what it is] */
const PIECES = Object.freeze([
  ['sl_straw_reeds', 'fixture', 'townside/town_cattails', TS + 'town_cattails.png', STRAW, null, [1, 1], 'cattails gone to straw'],
  ['sl_straw_reeds_low', 'decal', 'townside/town_reeds', TS + 'town_reeds.png', STRAW, null, [1, 1], 'reeds gone to straw'],
  ['sl_mud_dead', 'decal', 'ford/hf_mud_dead', 'world/ford/hf_mud_dead.png', SILTED, null, [1, 1], 'one of the company, where the river left him'],
  ['sl_mud_dead_sword', 'decal', 'ford/hf_mud_dead_sword', 'world/ford/hf_mud_dead_sword.png', SILTED, null, [1, 1], 'another, his sword by him'],
]);
function pieces() {
  const huts = [['sl_mudlark_hut', 74, 96]].map(([id, w, seed]) => {
    const img = { w: w + 20, h: 92, data: Buffer.alloc((w + 20) * 92 * 4) };
    hut(img, img.w >> 1, img.h - 1, w, seed, () => true);
    return { id, png: encodePNG({ width: img.w, height: img.h, data: img.data }), car: { id, class: 'tree', style: 's1', drawn: 'tools/world-art/slake-ground.mjs', of: 'slake/sl_rotten_jetty', material: 'native', source: id + '.png', frame: [img.w, img.h], anchor_px: [img.w >> 1, img.h - 1], footprint: [2, 2],
      anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], notes: "The Slake: a mudlark's hut on its stilts, the ones in the reeds stood on the silt. Drawn whole by tools/world-art/slake-ground.mjs, beside sl_rotten_jetty's own planks." } };
  });
  return huts.concat(PIECES.map(([id, cls, of, file, hues, box, foot, what]) => {
    const p = drawing(file, hues, box || undefined), data = Buffer.alloc(p.w * p.h * 4);
    for (let b = 0; b < p.h; b++) for (let a = 0; a < p.w; a++) { const c = p.at(a, b); if (c) data.set([...rgb(c), 255], (b * p.w + a) * 4); }
    return { id, png: encodePNG({ width: p.w, height: p.h, data }), car: { id, class: cls, style: 's1', drawn: 'tools/world-art/slake-ground.mjs', of, material: 'native', source: id + '.png', frame: [p.w, p.h], anchor_px: [p.w >> 1, p.h - 1], footprint: foot,
      anims: [{ name: 'idle', fps: 0, loop: false, dirs: { s: 1 } }], notes: 'The Slake: ' + what + '. ' + of.split('/')[1] + "'s own drawing in the Slake's colors, by tools/world-art/slake-ground.mjs." } };
  }));
}

if (isMain(import.meta.url)) {
  const file = join(ROOT, ART_DIR, 'slake-floor', 'the_slake_ground.png'), img = paintSlake();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ slake-ground: the committed paint is this file\'s' : '✗ slake-ground: the_slake_ground.png is not what this file paints: run it, then build.mjs --set slake-floor');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  for (const { id, png, car } of pieces()) { writeFileSync(join(ROOT, ART_DIR, 'slake-floor', id + '.png'), png); writeFileSync(join(ROOT, ART_DIR, 'slake-floor', id + '.json'), JSON.stringify(car, null, 2) + '\n'); }
  console.log('slake-ground: ' + W + 'x' + H + ' painted');
}
