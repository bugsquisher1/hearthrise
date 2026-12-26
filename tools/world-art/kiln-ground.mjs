// ════════════════════════════════════════════════════════════════════════
// tools/world-art/kiln-ground.mjs — THE LIME KILNS' OWN GROUND (2026-12-26). It was one pale brick floor with a gray road through it.
//
//   the scarp    chalk cut back in two steps, bedded, with bands of flint through it, white where it is fresh; black downland on top
//   the mouths   the old kilns' arches in the foot of it, bricked up with the dead inside. Some have been broken open from within, and those are lit
//   the floors   chalk cut away block by block and trodden gray; brick where they stoked; white lime spilled along the carts' way
//   the slake    lime put out in water: two long milky pools with a crust along their shores
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/lime_kilns/grid.js) is not touched.
//   node tools/world-art/kiln-ground.mjs           writes art/world/kilns/lime_kilns_ground.png and the pieces (then build.mjs --set kilns)
//   node tools/world-art/kiln-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { drawing, sow } from './woodwork.mjs';
import { T, calmOf, cellAt, lanesOf, keepDry, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/lime_kilns/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];
const calm = calmOf([[10.4, 31.2, 5.4, 3, 'carts'], [28.4, 30.2, 5, 2.8, 'stoke'], [49.4, 29.2, 5, 3, 'broken'], [29.4, 9.2, 5, 2.8, 'lime'], [48.4, 7.2, 5, 2.8, 'face'], [15.2, 8.4, 4.8, 2.4, 'master']]);
/* the carts' way: in from the west, through the stoking floor and over the yard, and off it to each room */
const WAY = lanesOf([[[-1, 30.4], [6, 30.4], [12, 31], [20, 31.6], [27, 30.6], [36, 31], [44, 30], [50, 29.6]], [[28, 30], [29, 25], [29.4, 20], [29.4, 14], [29, 10]], [[29, 9.4], [22, 8.6], [14, 8.4]], [[29.6, 9.6], [38, 9.2], [48, 7.6]]]);
const DIM = { '#e6dcbc': '#c9bfa0', '#c4ccd2': '#8a9aa8', '#8a9aa8': '#5c6c7a', '#5c6c7a': '#4a4d54', '#4a4d54': '#3a3a3e', '#4f4e52': '#3a3a3e', '#3a4652': '#2c2e33', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#231d1f': JOINT, '#17141a': VOID, '#c9bfa0': '#8a867d',
  '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#3d2a1d': '#2a1c14', '#2a1c14': JOINT, '#a88457': '#6e4c30', '#8a6440': '#553a26' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };

/* ── the floors ─────────────────────────────────────────────────────── */
/** Blocks in courses: { edge, id, lit, v } of the one under a px. */
function blocks(px, py, w, h, seed) {
  const j = Math.floor(py / h), at = px + hash2(j, 1, seed) * w * 2, cut = (i) => (i + (hash2(i, j, seed + 1) - 0.5) * 0.46) * w;
  let i = Math.floor(at / w); if (at < cut(i)) i--; else if (at >= cut(i + 1)) i++;
  const a = at - cut(i), b = cut(i + 1) - at, v = py - j * h;
  return { edge: Math.min(a, b, v, h - v), id: i * 137 + j, lit: Math.min(a, v) < Math.min(b, h - v), v, h };
}
/** Bedrock with the chalk taken off it a block at a time: `quiet` 0-1 in the middle of a fight. */
function chalkFloor(px, py, quiet, [w, h], seed) {
  const s = blocks(px + (noise(px, py, 16, seed + 7) - 0.5) * 3, py + (noise(px, py, 16, seed + 8) - 0.5) * 3, w, h, seed), p = hash2(s.id, 1, seed + 2), g = noise(px, py, 6, seed + 3), deep = p > 0.86 && quiet < 0.34;
  if (s.edge < 1.3) return quiet > 0.5 ? '#2c2e33' : JOINT;
  if (deep) {   // one has been lifted: its hole, lime washed into the bottom
    if (s.v < 9) return s.v < 7.6 ? (Math.floor(px) % 8 < 1 ? JOINT : '#2c2e33') : VOID;
    return s.edge < 2.8 ? '#5c6c7a' : g > 0.72 ? '#5c6c7a' : g > 0.4 ? '#3a4652' : '#2c2e33';
  }
  if (s.edge < 2.9) return s.lit ? (quiet > 0.5 ? '#5c6c7a' : p > 0.45 ? '#8a9aa8' : '#5c6c7a') : '#3a3a3e';
  if (g > 0.86) return quiet > 0.5 ? '#3a4652' : '#3a3a3e';
  /* the pick's marks */
  if (quiet < 0.4 && p < 0.4 && (px * 0.8 + py * 1.3) % 11 < 1.4 && noise(px, py, 9, seed + 4) > 0.52) return '#3a4652';
  return quiet > 0.34 ? (p > 0.6 ? '#4f4e52' : '#4a4d54') : pick(p / 0.86, ['#4a4d54', '#3a4652', '#4a4d54', '#4f4e52', '#3a3a3e']);
}
/** Brick laid on edge, baked black in places; `cold` where it is the gray clinker they stoke on, a red one here and there. */
function brickFloor(px, py, quiet, seed, cold) {
  const s = blocks(px, py, 17, 8, seed), p = hash2(s.id, 1, seed + 2), burnt = noise(px, py, 46, seed + 3) * 0.7 + noise(px, py, 12, seed + 4) * 0.3;
  if (s.edge < 1) return quiet > 0.4 ? '#2a1c14' : JOINT;
  if (p > 0.95 && quiet < 0.5) return '#231d1f';
  if (cold && p < 0.88) return s.v < 2 ? '#5c6c7a' : burnt > 0.62 ? '#3a3a3e' : quiet > 0.4 ? (p > 0.44 ? '#4a4d54' : '#4f4e52') : pick(p / 0.88, ['#4a4d54', '#3a3a3e', '#4f4e52', '#3a4652']);
  let c = burnt > 0.6 ? (p > 0.5 ? '#3d2a1d' : '#2f2723') : p > 0.8 ? '#6e4c30' : p > 0.28 ? '#553a26' : '#3d2a1d';
  if (quiet > 0.4) c = burnt > 0.6 ? '#3d2a1d' : p > 0.88 ? '#6e4c30' : '#553a26';
  return s.v < 2 && c !== '#2f2723' ? (c === '#6e4c30' ? '#8a6440' : c === '#553a26' ? '#6e4c30' : '#553a26') : c;
}
/* the old round kilns that fell in, only the ring of them left: middle x, y and how wide, in tiles */
const RINGS = [[54, 32, 1.7], [43.6, 25.8, 1.6], [45.4, 34.6, 1.7], [19.6, 28, 1.3], [53.6, 9.6, 1.3], [34.4, 13.8, 1.1], [6, 35, 1.4]];
function ringAt(px, py) {
  for (const [n, [x, y, r]] of RINGS.entries()) {
    const a = px - x * T, b = (py - y * T) * 1.12, d = Math.hypot(a, b), R = r * T; if (d > R + 3) continue;
    const turn = Math.atan2(b, a), many = Math.round(R / 3.4), part = ((turn / Math.PI + 1) * many) % 1, k = Math.floor((turn / Math.PI + 1) * many);
    if (hash2(k, n, 141) > 0.84 && d > R - 13) return null;   // a stone of it carried off
    if (d > R) return VOID;
    if (d > R - 12) return part < 0.09 || d < R - 11 ? JOINT : d > R - 3 && b < 0 ? '#c4ccd2' : d < R - 9 ? '#4a4d54' : pick(hash2(k, n, 142), ['#8a9aa8', '#5c6c7a', '#8a867d', '#5c6c7a']);
    if (b < -R + 24 && d > R - 22) return dim('#4a4d54', 1 + (Math.floor(px) % 7 < 1));
    const g = noise(px, py, 7, 143), live = hash2(px >> 1, py >> 1, 144);
    return live > 0.985 ? '#c23a2a' : g > 0.7 ? '#3a3a3e' : g > 0.36 ? '#231d1f' : JOINT;
  }
  return null;
}
/** Lime where it was spilled: `much` 0-1. White at its thickest, let through in grains where it thins. */
function lime(px, py, much, seed) {
  const v = much - (noise(px, py, 13, seed) * 0.6 + noise(px, py, 4, seed + 1) * 0.4);
  return v > 0.3 ? '#c4ccd2' : v > 0.16 ? '#8a9aa8' : v > 0 && hash2(px, py, seed + 2) > 0.35 ? '#5c6c7a' : null;
}
function floorAt(px, py, foot, ash, blot) {
  const x = px / T, y = py / T, k = cell(px, py), q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0, grain = noise(px, py, 6, 18);
  const stoke = Math.hypot((x - 28.6) / 8.6, (y - 29.6) / 4.6) + (noise(px, py, 40, 21) - 0.5) * 0.3 < 1, court = Math.hypot((x - 15.2) / 5.6, (y - 8.2) / 3) + (noise(px, py, 30, 22) - 0.5) * 0.16;
  let c;
  if (k === ':' || k === '~' || stoke || court < 1) {
    c = brickFloor(px, py, quiet, 31, stoke);
    if (court > 0.93 && court < 1) c = court < 0.94 || court > 0.99 ? VOID : (Math.atan2(y - 8.2, x - 15.2) * 9 + 60) % 1 < 0.06 ? VOID : '#5c6c7a';
  } else if (Math.max(Math.abs(x - 28.6) / 9.6, (y - 7) / 6) + (noise(px, py, 26, 28) - 0.5) * 0.22 < 1 && y < 14) {
    /* the lime yard: raked out in beds to fall to powder */
    const bed = blocks(px, py, 120, 66, 41), rake = (py + Math.sin(px / 23 + bed.id) * 2.6 + (bed.id & 1) * 3) % 7;
    c = bed.edge < 4 ? (bed.edge < 1.2 || bed.edge > 3 ? JOINT : '#553a26') : rake < 1.6 ? (quiet > 0.4 ? '#5c6c7a' : '#8a9aa8') : rake < 3 ? '#3a4652' : grain > 0.8 ? '#4f4e52' : '#4a4d54';
  } else c = chalkFloor(px, py, quiet, y > 20 ? [62, 40] : [86, 46], 51);
  c = ringAt(px, py) || c;
  /* the carts': two ruts, and what shook off the load */
  const way = WAY(px, py) + (noise(px, py, 46, 23) - 0.5) * 12;
  if (Math.abs(way - 15) < 2.6 && quiet < 0.6) c = Math.abs(way - 15) < 1.4 ? dim(c, 2) : dim(c);
  if (way < 30) c = lime(px, py, (0.62 - Math.abs(way - 15) / 34) * (1 - quiet * 0.55) * (0.5 + noise(px, py, 60, 24)), 25) || c;
  /* blown up against the foot of the walls */
  if (quiet < 0.4 && foot < 34) c = lime(px, py, 0.74 - foot / 46 - quiet, 27) || c;
  /* what is raked out of a mouth that is lit */
  if (ash < 1) { const v = ash + (blot - 0.5) * 0.5; if (v < 0.86) { c = v > 0.6 ? (grain > 0.5 ? '#2c2e33' : '#231d1f') : grain > 0.66 ? '#231d1f' : grain > 0.3 ? JOINT : VOID; const live = hash2(px >> 1, py >> 1, 29); if (live > 0.93 + v * 0.07) c = live > 0.985 ? '#ffd36a' : live > 0.96 ? '#f2a03a' : '#c23a2a'; } }
  if (foot < 2.4 + blot * 4) c = VOID; else if (foot < 7 + blot * 7) c = dim(c, 2); else if (foot < 15 + blot * 9) c = dim(c);
  return c;
}

/* ── the slake ──────────────────────────────────────────────────────── */
function slakeAt(px, py, bank) {
  const s = stone(px, py, 30, 17, 61, 9), swirl = noise(px * 0.5 + noise(px, py, 50, 62) * 60, py * 1.5, 26, 63) * 0.7 + noise(px * 0.6, py * 1.6, 9, 64) * 0.3, edge = bank + (noise(px, py, 38, 65) - 0.5) * 34;
  if (bank < 2.4) return VOID;
  if (edge < 19) return s.edge < 1.6 ? '#4f7a80' : s.lit && s.edge < 3.4 ? '#c8e6e0' : hash2(s.id, 1, 66) > 0.5 ? '#c4ccd2' : '#8a9aa8';   // the crust along the shore
  if (edge < 40 && hash2(s.id, 1, 67) > (edge - 14) / 30) return s.edge < 2.6 ? '#4f7a80' : s.lit && s.edge < 4 ? '#c8e6e0' : '#8a9aa8';   // plates of it afloat
  if (swirl > 0.72) return '#c8e6e0';
  if (swirl > 0.6) return '#86b4b4';
  if (swirl > 0.56 || swirl < 0.3) return '#2e4a52';
  return '#4f7a80';
}

/* ── the scarp ──────────────────────────────────────────────────────── */
const TALL = 92;
/** The face of the chalk, `up` px over its foot of `tall`: beds, two bands of flint, cracks, and lime run down it. */
function faceAt(px, up, tall, out) {
  const bend = (noise(px, 1, 70, 71 + out) - 0.5) * 14 + (noise(px, 1, 18, 72 + out) - 0.5) * 4, v = up + bend, j = Math.floor(v / 13), b = v - j * 13, g = noise(px, up, 5, 73);
  if (up < 2) return VOID;
  if (up > tall - 3) return g > 0.36 ? '#c4ccd2' : '#8a9aa8';
  const crack = Math.abs(noise(px, up * 0.35, 21, 74 + out) - 0.5) < 0.014, side = noise(px, up * 0.3, 30, 75 + out);
  if (crack) return '#2c2e33';
  /* flint: one band of it, a nodule here and three there */
  if (j === 3) { const n = Math.floor(px / 17), a = px - n * 17 - 8 + (hash2(n, 1, 76) - 0.5) * 8, r = Math.hypot(a / (3 + hash2(n, 2, 76) * 5), (b - 5 - hash2(n, 3, 76) * 3) / (2 + hash2(n, 4, 76) * 2)); if (hash2(n >> 1, 5, 77) > 0.5 && r < 1) return r > 0.7 ? VOID : a < 0 ? '#5c6c7a' : '#231d1f'; }
  if (b < 1.2) return '#3a4652';
  if (up < 16) return b > 10.6 ? '#5c6c7a' : g > 0.6 ? '#3a4652' : '#4a4d54';
  if (b > 10.6) return side > 0.42 ? '#c4ccd2' : '#8a9aa8';
  if (noise(px, 3, 8, 78) > 0.74 && up > tall * 0.3) return '#c4ccd2';
  return side > 0.66 ? (g > 0.7 ? '#8a9aa8' : '#c4ccd2') : side > 0.36 ? (g > 0.78 ? '#5c6c7a' : '#8a9aa8') : g > 0.66 ? '#8a9aa8' : '#5c6c7a';
}
/** The top of it, `edge` px in from the drop: a white lip, the bench they stood on to cut, a second step, and the down. */
function topAt(px, py, edge, sunny) {
  const e = edge + (noise(px, py, 44, 81) - 0.5) * 12, g = noise(px, py, 6, 82);
  if (edge < 1.4) return VOID;
  if (edge < 4.4) return sunny ? '#c4ccd2' : '#8a9aa8';
  if (e < 30) { const s = stone(px, py, 23, 15, 83, 5), p = hash2(s.id, 1, 84); return s.edge < 1.3 ? '#2c2e33' : s.lit && s.edge < 3 ? '#8a9aa8' : e > 25 ? '#3a3a3e' : pick(p, ['#5c6c7a', '#4a4d54', '#5c6c7a', '#3a4652']); }
  if (e < 47) return e < 31.4 ? VOID : e > 44.6 ? (sunny ? '#c4ccd2' : '#8a9aa8') : Math.floor(e) % 6 === 0 ? '#2c2e33' : g > 0.66 ? '#5c6c7a' : g > 0.3 ? '#4a4d54' : '#3a4652';
  const worn = noise(px, py, 30, 85) - (e - 47) / 90;
  if (worn > 0.52) return g > 0.6 ? '#5c6c7a' : '#3a4652';
  const far = Math.min(1, (e - 47) / 150), v = noise(px, py, 26, 86) * 0.6 + noise(px * 1.6, py * 0.7, 5, 87) * 0.4 - far * 0.2;
  return v > 0.62 ? '#2c4a2c' : v > 0.48 ? '#1f3322' : v > 0.3 ? '#16241a' : JOINT;
}
/** A mouth in the foot of the scarp, `u` px off its middle and `up` over its foot. 'lit' | 'shut' (bricked) | 'burst' (bricked, and broken out of). Null outside it. */
const MOUTH = { half: 24, spring: 27, ring: 8 };
function mouthAt(u, up, kind, n) {
  const { half, spring, ring } = MOUTH, d = up < spring ? Math.abs(u) : Math.hypot(u, (up - spring) * 1.02);
  if (d > half + ring || up < 0) return null;
  if (d > half) {
    const turn = up < spring ? up / 9 : spring / 9 + (Math.atan2(up - spring, u) + 0.2) * (half + 4) / 9, part = ((turn % 1) + 1) % 1;
    return d > half + ring - 1.3 || d < half + 1.2 || part < 0.13 ? VOID : d > half + ring - 3 ? '#c9bfa0' : hash2(Math.floor(turn), n + (u < 0 ? 9 : 0), 91) > 0.5 ? '#8a867d' : '#6a6865';
  }
  const hole = kind === 'lit' ? -1 : kind === 'shut' ? 99 : Math.hypot(u * 0.92 + Math.sin(n) * 4, (up - 20) * 0.94) / 18 + (noise(u + n * 50, up, 7, 92) - 0.5) * 0.5;
  if (hole > 1) {
    const j = Math.floor(up / 6), b = up - j * 6, a = ((u + (j & 1) * 7 + n * 3) % 14 + 14) % 14;
    if (hole < 1.16) return VOID;
    return b < 1 || a < 1 ? '#8a867d' : d > half - 3 ? '#2a1c14' : hash2(Math.floor((u + (j & 1) * 7 + n * 3) / 14), j, 93) > 0.5 ? '#553a26' : b > 4.6 ? '#6e4c30' : '#3d2a1d';
  }
  /* the fire: white at the bottom of it, black under the crown */
  const heat = 1.1 - up / (spring + half) * 0.95 - Math.pow(Math.abs(u) / half, 2) * 0.4 + (noise(u * 1.4 + n * 40, up * 0.6, 7, 94) - 0.5) * 0.7 - (kind === 'burst' ? 0.34 : 0.4);   // the fire itself hangs in front of an open one
  return heat > 0.86 ? '#ffe9b0' : heat > 0.66 ? '#ffd36a' : heat > 0.44 ? '#f2a03a' : heat > 0.24 ? '#c23a2a' : heat > 0.08 ? '#8e1f1f' : heat > -0.1 ? '#3e1216' : VOID;
}
/* the mouths with a fire in them: the tile each one's fire hangs on in the map's row (lk_kiln_fire) */
const FIRES = [[7, 4], [15, 4], [24, 3], [47, 2], [50, 2], [5, 24], [7, 24], [51, 22], [53, 22], [24, 18], [34, 18]];
/* the kilns that stand clear of the scarp are drawn ones in the map's row, no mouth cut behind them: the middle of each one's foot, in tiles */
const DRAWN = [[11.5, 7], [19, 6], [32, 6], [18, 29], [38, 29], [47, 26]];

/** The whole paint: { width, height, data }. */
export function paintKilns() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 14, stray: 0.5, seed: 61 }), { mask: pool } = rockMask(ROWS, (c) => c === '~', { soft: 14, stray: 0.5, seed: 67 });
  for (let i = 0; i < pool.length; i++) if (rock[i]) pool[i] = 0;
  keepDry(ROWS, pool);
  const f = faces(rock, W, H), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), bank = farFrom(pool, W, H, 0), data = Buffer.alloc(W * H * 4, 255);
  const high = (i) => (f.rise[i] ? Math.round(Math.min(TALL, f.deep[i] * 0.62)) : 0);
  /* where the scarp's foot runs level for the width of a mouth, there is one */
  const footOf = new Int16Array(W * GH).fill(-1), mouths = [];
  for (let px = 0; px < W; px++) for (let py = 0; py < H - 1; py++) if (rock[py * W + px] && !rock[(py + 1) * W + px]) footOf[Math.floor(py / T) * W + px] = py + 1;
  const reach = MOUTH.half + MOUTH.ring + 2;
  for (const [x, row] of FIRES) mouths.push({ x: x * T + 16, y: (row + 1) * T, kind: 'lit', n: mouths.length + 1 });
  for (let row = 0; row < GH; row++) for (let x = 1; x < GW - 1; x++) {
    const px = x * T + 16, y = footOf[row * W + px]; if (y < 0 || pool[(y + 1) * W + px]) continue;
    let ok = true; for (let a = -reach; a <= reach && ok; a += 3) { let near = -1; for (const r of [row, row - 1, row + 1]) { const at = r >= 0 && r < GH ? footOf[r * W + px + a] : -1; if (at > 0 && Math.abs(at - y) < 21) near = at; } ok = near > 0 && high((near - 1) * W + px + a) > 56; }
    if (!ok || mouths.some((m) => Math.abs(m.x - px) < 72 && Math.abs(m.y - y) < 60) || DRAWN.some(([a, b]) => Math.abs(a * T - px) < 92 && Math.abs(b * T - y) < 70)) continue;
    mouths.push({ x: px, y, kind: hash2(x, row, 97) > 0.6 ? 'burst' : 'shut', n: mouths.length + 1 });
  }
  const hot = [...mouths.filter((m) => m.kind !== 'shut').map((m) => [m.x, m.y, m.kind === 'lit' ? 34 : 22]), ...DRAWN.map(([x, y]) => [x * T, y * T + 6, 44])];
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; let c;
    if (pool[i]) c = slakeAt(px, py, bank[i]);
    else if (!rock[i]) {
      let ash = 9; for (const [x, y, r] of hot) if (Math.abs(px - x) < r * 2 && Math.abs(py - y) < r * 2) ash = Math.min(ash, Math.hypot((px - x) / r, (py - y) / (r * 0.8)));
      c = floorAt(px, py, toRock[i], ash, noise(px, py, 15, 17));
    } else {
      const tall = high(i), over = f.rise[i] ? f.rise[i] - tall : 999;
      if (tall && over <= 0) c = faceAt(px, f.rise[i], tall, 0);
      else { const edge = Math.min(deep[i], over > 0 ? over : 999); c = topAt(px, py, edge, over <= edge || (py > 3 && deep[i - 3 * W] > deep[i])); }
    }
    data.set(rgb(c), i * 4);
  }
  for (const m of mouths) for (let up = 0; up < 56; up++) for (let u = -reach; u <= reach; u++) {
    const x = m.x + u, y = m.y - 1 - up; if (x < 0 || x >= W || y < 0) continue;
    const c = mouthAt(u, up, m.kind, m.n);
    if (c) data.set(rgb(c), (y * W + x) * 4);
    else if (m.kind !== 'shut' && up > 40 && Math.abs(u) < 14 && noise(x, y, 6, 98) > 0.4) data.set(rgb('#2c2e33'), (y * W + x) * 4);   // soot over a lit one
  }
  const thorn = drawing('world-src/gen-2026-12-26-polish/ash/deadtree.png', { '#4f4e52': '#3a3a3e', '#6a6865': '#4f4e52', '#8a867d': '#5c6c7a', '#aaa49a': '#8a9aa8' });
  sow({ data, w: W, h: H }, (x, y) => rock[y * W + x] === 1 && deep[y * W + x] > 62, [[thorn, 1, 80]], { step: 74, seed: 101, wild: 22 });
  return { width: W, height: H, data, mouths };
}

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'kiln-ground', place: 'The Lime Kilns', set: 'kilns' };
    twin({ ...mine, id: 'lk_burners_kiln', of: 'kilns/lk_draw_kiln', turned: true, footprint: [3, 2], what: 'another of the row, so no two side by side are alike' });
    twin({ ...mine, id: 'lk_kiln_fire', of: 'hearth/hearth_fire_grate', kind: 'hanging', what: 'the fire in a kiln\'s open mouth' });
    twin({ ...mine, id: 'lk_kiln_fire_turned', of: 'hearth/hearth_fire_grate', kind: 'hanging', turned: true, what: 'the fire in the next one along' });
    twin({ ...mine, id: 'lk_coal_basket', of: 'hold/kh_brazier', what: 'a basket of live coals the burners warm their hands at' });
  }
  runPainter({ tool: 'kiln-ground', place: 'The Lime Kilns', set: 'kilns', sheet: 'lime_kilns_ground', paint: paintKilns });
}
