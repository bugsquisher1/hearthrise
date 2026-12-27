// ════════════════════════════════════════════════════════════════════════
// tools/world-art/moss-ground.mjs — THE SALLOW MOSS' OWN GROUND (2026-12-26). It was one flat olive floor with a purple brook.
//
//   the banks    peat cut back by the spade, turf by turf, black and wet at the foot, red bog moss hanging over the edge of it and dead trees on top
//   the company  Krell's dead, whole and tanned where the spade came through them: standing in the cut banks, and lying in files under the black water
//   the road     split logs laid side by side over the soft ground, silver with age; one gone here and there, and the water is in the gap
//   the floors   a different one a room: spade beds, trodden peat, a film of water, the hags' wattle mats, bog oak roots
//   the Stone    the court it stands over is flagged and awash, and every ring that runs out from it is lit
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/sallow_moss/grid.js) is not touched.
//   node tools/world-art/moss-ground.mjs           writes art/world/moss/sallow_moss_ground.png and the pieces (then build.mjs --set moss)
//   node tools/world-art/moss-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { drawing, sow } from './woodwork.mjs';
import { T, alongOf, calmOf, cellAt, keepDry, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/sallow_moss/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];
const calm = calmOf([[10.4, 31.2, 5.4, 3, 'beds'], [28.4, 30.2, 5, 2.8, 'trod'], [49.4, 29.2, 5, 3, 'film'], [29.4, 9.2, 5, 2.8, 'mats'], [48.4, 7.2, 5, 2.8, 'roots'], [15.2, 8.4, 4.8, 2.4, 'court']]);
const DIM = { '#5c6c7a': '#4a4d54', '#6a6865': '#4f4e52', '#4a4d54': '#3a3a3e', '#4f4e52': '#3a3a3e', '#3a4652': '#2c2e33', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#2f2723': '#231d1f', '#231d1f': JOINT, '#17141a': VOID,
  '#8a6440': '#553a26', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#3d2a1d': '#2a1c14', '#2a1c14': JOINT, '#c23a2a': '#8e1f1f', '#8e1f1f': '#5e1a1f', '#5e1a1f': '#3e1216', '#3e1216': JOINT, '#4f7a80': '#2e4a52', '#86b4b4': '#4f7a80', '#c8e6e0': '#86b4b4' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };

/* ── the moss and the water ─────────────────────────────────────────── */
/** How high the bog moss stands at a px, 0-1: soft mounds with a crease between them, and little ones on those. */
const mound = (px, py, seed) => Math.sqrt(Math.abs(noise(px, py * 1.3, 27, seed) - 0.5) * 2) * 0.66 + Math.sqrt(Math.abs(noise(px, py * 1.3, 11, seed + 1) - 0.5) * 2) * 0.34;
/** Bog moss at a px: blood red, rust, and a little green where it dries. `far` 0-1: how deep into the dark. */
function mossAt(px, py, seed, far = 0) {
  const h = mound(px, py, seed), slope = h - mound(px - 3, py - 3, seed), tip = hash2(px >> 1, (py + (px >> 1) % 2) >> 1, seed + 2), v = h * 0.62 + slope * 1.5 + (tip - 0.5) * 0.3 + (noise(px, py, 50, seed + 3) - 0.5) * 0.4 - far;
  const dry = noise(px, py, 64, seed + 4) + (noise(px, py, 9, seed + 5) - 0.5) * 0.24;
  if (dry > 0.69) return v > 0.76 ? '#4a5a2a' : v > 0.56 ? '#2c4a2c' : v > 0.36 ? '#1f3322' : v > 0.14 ? '#16241a' : JOINT;
  if (dry < 0.33) return v > 0.76 ? '#6e4c30' : v > 0.56 ? '#553a26' : v > 0.36 ? '#3d2a1d' : v > 0.14 ? '#2a1c14' : JOINT;
  return v > 0.86 ? '#c23a2a' : v > 0.6 ? '#8e1f1f' : v > 0.38 ? '#5e1a1f' : v > 0.17 ? '#3e1216' : v > 0.02 ? '#231d1f' : JOINT;
}
/* the lanterns still burning under it: [x, y] in tiles, the map's row hangs one of sm_drowned_lantern on each */
const LANTERNS = [[5, 15], [12, 17], [18, 21], [40, 18], [47, 15], [55, 16]];
/** Black water: `bank` px to the shore. */
function waterAt(px, py, bank) {
  const edge = bank + (noise(px, py, 30, 65) - 0.5) * 26, sway = noise(px * 0.32, py * 1.5, 13, 63), sky = noise(px * 0.5, py, 80, 64);
  if (bank < 2.2) return VOID;
  if (bank < 3.6) return sway > 0.46 ? '#4f7a80' : '#2e4a52';
  if (edge < 13 || (edge < 34 && noise(px, py, 22, 66) > 0.6 + edge / 160)) return mossAt(px, py, 67, 0.05);
  let glow = 9; for (const [x, y] of LANTERNS) { const d = Math.hypot(px - x * T - 16, (py - y * T - 18) * 1.35); if (d < glow * 99) glow = Math.min(glow, d / 74); }
  if (glow < 1) {   // the light of a drowned lantern, and the rings over it
    const g = glow + (noise(px * 0.5, py * 1.4, 12, 68) - 0.5) * 0.5, ring = (glow * 74) % 19 < 1.5 && noise(px, py, 15, 70) > 0.4 && glow > 0.2;
    if (ring) return glow < 0.55 ? '#86b4b4' : '#4f7a80';
    if (g < 0.1) return '#86b4b4'; if (g < 0.3) return '#4f7a80'; if (g < 0.62) return '#2e4a52'; if (g < 0.92) return '#1a2c44';
  }
  if (sway > 0.79 && sky > 0.5) return sway > 0.85 ? '#5c6c7a' : '#3a4652';
  return sway > 0.6 ? (sky > 0.46 ? '#1a2c44' : JOINT) : sway > 0.42 ? JOINT : VOID;
}

/* ── the company ────────────────────────────────────────────────────── */
/** One of them, `u` px off his middle and `up` over his heels; `n` which. Null where he is not. About 42 px tall, tanned like a boot, his coat gone nearly black. */
function soldierAt(u, up, n) {
  const bare = hash2(n, 1, 71) > 0.6, turn = hash2(n, 2, 71) > 0.5 ? 1 : -1, limp = hash2(n, 6, 71) > 0.5, a = Math.abs(u), g = noise(u + n * 40, up, 3, 72), x = u * turn;
  if (up < 0 || up > 44) return null;
  if (up > 34) {   // the head, fallen to one side
    const w = x - 1.4 - (up - 34) * 0.22, d = Math.hypot(w / 4.8, (up - 38.4) / 5.4); if (d > 1.1) return null;
    if (d > 0.92) return VOID;
    if (!bare && up > 38.6) return up < 40 ? '#231d1f' : w < -1 ? '#6e727a' : w > 1.6 ? '#2c2e33' : '#4a4d54';
    if (Math.abs(Math.abs(w) - 1.9) < 1 && Math.abs(up - 37.6) < 1.2) return VOID;
    if (up < 36.4 && up > 34.6 && Math.abs(w) < 1.4) return VOID;
    return w < -0.6 ? '#8a6440' : '#553a26';
  }
  if (up > 15) {   // the coat, and his arms
    const half = up > 29 ? 8.2 - (up - 29) * 0.6 : up > 20 ? 7.4 : 6.8 + (20 - up) * 0.3; if (a > half + 1) return null;
    if (a > half) return VOID;
    const arm = limp ? a > half - 2.6 && up < 31 : Math.abs(up - (25 + x * 0.42)) < 1.6 || (x > 0 && Math.abs(up - (22 + x * 0.5)) < 1.4);
    if (arm && a < half - 0.4) return x < 0 ? '#6e4c30' : '#3d2a1d';
    if (up > 20 && up < 21.6) return '#17141a';
    return g > 0.74 ? '#2a1c14' : x < -2.4 && g < 0.56 ? '#8e1f1f' : x > 4 ? '#3e1216' : '#5e1a1f';
  }
  const leg = Math.abs(a - 3.6); if (leg > 3.6) return null;
  if (leg > 2.6) return VOID;
  return up < 6 ? (up < 1.4 ? VOID : u < 0 ? '#3d2a1d' : '#2a1c14') : g > 0.6 ? '#231d1f' : u < 0 ? '#3d2a1d' : '#2a1c14';
}
/* and as he is under the water, and a little of him gone in the murk */
const SUNK = { '#6e727a': '#5c6c7a', '#4a4d54': '#3a4652', '#2c2e33': '#231d1f', '#8a6440': '#86b4b4', '#553a26': '#4f7a80', '#6e4c30': '#4f7a80', '#3d2a1d': '#2e4a52', '#8e1f1f': '#8e1f1f', '#5e1a1f': '#5e1a1f' };

/* ── the road ───────────────────────────────────────────────────────── */
/* in from the west over the spade beds, along the south to the lights' pools; up through the yard to the hags, and off to the oak roots and the Stone */
const ROAD = [[[-1, 30.4], [6, 30.6], [12, 31.4], [19, 31.4], [27, 30.6], [36, 31], [44, 30.2], [50, 29.8]], [[28.6, 30], [29.2, 25], [29.4, 20], [29.4, 14], [29.3, 12.4]], [[24.4, 8.8], [21, 8.6], [18.4, 8.5]], [[35, 9.3], [39, 8.8], [44.6, 8]]];
const alongRoad = alongOf(ROAD, 40);
/** The split logs under a px: a color, or null off the road. */
function roadAt(px, py, quiet) {
  const best = alongRoad(px, py);
  if (!best) return null;
  const wide = 10, k = Math.floor((best.at + noise(px, py, 26, 81) * 5) / wide), v = best.at + noise(px, py, 26, 81) * 5 - k * wide, p = hash2(k, 1, 82), half = 25 + hash2(k, 2 + (best.side < 0), 82) * 9;
  if (best.off > half + 2) return null;
  if (p > 0.93 || (p > 0.86 && best.side > 0)) return best.off > half ? null : v < 2 ? '#2e4a52' : noise(px, py, 7, 83) > 0.6 ? JOINT : VOID;   // that one went down
  if (best.off > half || v < 1.4) return VOID;
  const g = noise(best.at * 1.4 + k * 31, best.side * 0.16, 3, 84), old = noise(px, py, 50, 85), knot = Math.abs(best.side - (hash2(k, 4, 82) - 0.5) * 40) < 2.2 && v > 4 && v < 7.4;
  if (best.off > half - 2.4) return '#6a6865';   // the cut end
  if (knot) return '#2c2e33';
  const c = v < 3.4 ? '#5c6c7a' : v > wide - 1.6 ? '#2c2e33' : g > 0.74 ? '#2c2e33' : g > 0.52 ? '#3a3a3e' : p > 0.44 ? '#4a4d54' : '#4f4e52';
  return old > 0.72 && quiet < 0.4 ? (g > 0.5 ? dim(c) : '#3e1216') : quiet > 0.4 ? (c === '#5c6c7a' ? '#4a4d54' : c) : c;
}

/* ── the floors ─────────────────────────────────────────────────────── */
/** Spade beds: long cuts side by side, a step down from one to the next, and the last of them full. */
function bedsAt(px, py, quiet) {
  const y = py + (noise(px, 1, 90, 151) - 0.5) * 34 + (noise(px, py, 17, 152) - 0.5) * 3, h = 46, j = Math.floor(y / h), b = y - j * h, p = hash2(j, 1, 153), at = px + p * 40, i = Math.floor(at / 11), a = at - i * 11, bite = hash2(i, j, 154), g = noise(px, py, 5, 155), wet = p > 0.45;
  const drop = 9 - quiet * 5 + bite * 2;
  if (b < drop) return b < 1.4 ? (quiet > 0.4 ? '#4f4e52' : '#6e4c30') : a < 1.2 ? VOID : b > drop - 1.6 ? VOID : a < 4 ? (quiet > 0.4 ? '#3a3a3e' : '#553a26') : quiet > 0.4 ? '#2f2723' : '#3d2a1d';   // the step, a spade's width at a time
  if (wet && b < drop + 13 && quiet < 0.35) { const s = noise(px * 0.4, py * 1.6, 11, 156); return b > drop + 11.6 ? '#4f4e52' : s > 0.66 ? '#2e4a52' : s > 0.46 ? '#1a2c44' : VOID; }
  if (b > h - 7 && bite > 0.5 && quiet < 0.5) return b > h - 1.6 || a < 1.2 || a > 10 ? JOINT : g > 0.6 ? '#2f2723' : '#3a3a3e';   // turfs laid along the lip to dry
  if (a < 1.1 && g > 0.42) return quiet > 0.4 ? '#2f2723' : '#231d1f';
  const tone = noise(px, py, 70, 157) + (g - 0.5) * 0.3 + (hash2(i, j, 158) - 0.5) * 0.14;
  return g > 0.78 ? '#2c2e33' : tone > 0.58 ? '#3a4652' : tone < 0.4 ? (quiet > 0.4 ? '#2f2723' : '#3d2a1d') : '#3a3a3e';
}
/** Peat trodden by a company: bootprints, and the water standing in them. */
function trodAt(px, py, quiet, wet, seed) {
  const g = noise(px, py, 7, seed) * 0.5 + noise(px, py, 24, seed + 1) * 0.5, low = noise(px, py * 1.4, 40, seed + 2) + wet * 0.26 - quiet * 0.2;
  if (low > 0.72) { const s = noise(px * 0.4, py * 1.6, 11, seed + 3); return low < 0.735 ? '#4f4e52' : low < 0.75 ? VOID : s > 0.7 ? '#4f7a80' : s > 0.52 ? '#2e4a52' : s > 0.36 ? '#1a2c44' : JOINT; }
  /* a man's two feet at a time, whichever way he went */
  const cx = Math.floor(px / 46), cy = Math.floor(py / 38), way = hash2(cx, cy, seed + 4) * 3.1, ox = px - cx * 46 - 14 - hash2(cx, cy, seed + 5) * 18, oy = py - cy * 38 - 12 - hash2(cx, cy, seed + 10) * 14, ca = Math.cos(way), sa = Math.sin(way), run = ox * ca + oy * 1.3 * sa, across = -ox * sa + oy * 1.3 * ca, print = Math.min(Math.hypot((run + 6) / 5.2, (across + 3.6) / 2.6), Math.hypot((run - 6) / 5.2, (across - 3.6) / 2.6));
  if (print < 1 && hash2(cx, cy, seed + 6) > 0.36) return print > 0.76 && across > 0 ? '#4f4e52' : quiet > 0.4 ? '#2c2e33' : JOINT;
  /* dead sedge, where nobody fights */
  if (quiet < 0.3 && noise(px, py, 44, seed + 7) > 0.6) { const n = Math.floor((px + Math.floor(py / 9) * 4) / 7), a = (px + Math.floor(py / 9) * 4) - n * 7 - 3, b = 9 - (py % 9 + 9) % 9, r = hash2(n, Math.floor(py / 9), seed + 8); if (r > 0.44 && b < 3 + r * 6 && Math.abs(a - (r - 0.7) * b * 0.8) < 0.8) return b > 5 ? '#a88457' : b > 2 ? '#6e4c30' : '#3d2a1d'; }
  const tone = noise(px, py, 90, seed + 9) + (g - 0.5) * 0.36;
  return tone > 0.6 ? (g > 0.62 && quiet < 0.4 ? '#4a4d54' : '#3a4652') : tone < 0.38 ? (g > 0.52 ? '#3d2a1d' : '#2f2723') : g > 0.7 && quiet < 0.4 ? '#4f4e52' : g > 0.34 || quiet > 0.4 ? '#3a3a3e' : '#2c2e33';
}
/** What the hags cut: one trench winding in on itself round the middle of their yard, white pebbles along it. Null off it. */
const YARD = [29.3, 8.6];
function windingAt(px, py, quiet) {
  const a = px - YARD[0] * T, b = (py - YARD[1] * T) * 1.5, d = Math.hypot(a, b) + (noise(px, py, 30, 91) - 0.5) * 7, turn = Math.atan2(b, a) / (Math.PI * 2) + 0.5, lap = 43, v = d / lap - turn, k = Math.floor(v), r = (v - k) * lap, out = (k + turn) * lap;
  if (d > 194 || k < 0 || out < 18) return null;
  if (r < 9) { const s = noise(px * 0.4, py * 1.6, 9, 92); return r < 1.2 || r > 8 ? VOID : r < 2.6 ? '#2e4a52' : s > 0.62 ? (quiet > 0.6 ? '#4f7a80' : '#86b4b4') : s > 0.4 ? '#4f7a80' : '#2e4a52'; }
  const along = (k + turn) * (k + turn) * 9.4, n = Math.floor(along), o = Math.hypot((along - n - 0.5) * 13, (r - 14) * 0.95), big = 2.4 + hash2(n, 1, 93) * 1.8;
  if (o < big + 1 && hash2(n, 2, 93) > 0.34) return o > big ? VOID : along - n < 0.46 ? '#c9bfa0' : '#8a867d';
  return null;
}
/** Bog oak roots lying through the ground: how far a px is from the middle of the nearest, and which side of it. */
const ROOTS = [];
for (const [n, [x, y, turn]] of [[43.4, 6.2, 0.7], [46.4, 4, 1.3], [51.6, 3.6, 1.8], [55.4, 6.4, 3], [55, 10.4, 3.7], [50.4, 11, -1.4], [45, 9.6, -0.5]].entries()) for (let k = 0; k < 4; k++) {
  let px = x * T, py = y * T, a = turn + (k - 1.5) * 0.5, r = 11 - (k & 1) * 4;
  for (let s = 0; s < 16 && r > 1; s++) { const nx = px + Math.cos(a) * 12, ny = py + Math.sin(a) * 9; ROOTS.push([px, py, nx, ny, r]); px = nx; py = ny; a += (hash2(n * 9 + k, s, 101) - 0.5) * 0.9; r *= 0.88; }
}
function rootAt(px, py) {
  let best = null;
  for (const [ax, ay, bx, by, r] of ROOTS) { if (Math.abs(px - ax) > 28 || Math.abs(py - ay) > 28) continue; const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))), x = px - ax - t * dx, y = py - ay - t * dy, d = Math.hypot(x, y) - r; if (d < 1.4 && (!best || d < best.d)) best = { d, y: y / r, x: x / r }; }
  if (!best) return null;
  if (best.d > 0) return VOID;
  const v = best.y * 0.8 + best.x * 0.5, g = noise(px, py, 4, 102);
  return v < -0.42 ? (g > 0.5 ? '#6a6865' : '#5c6c7a') : g > 0.72 ? '#17141a' : v < 0.1 ? '#3a3a3e' : v < 0.5 ? '#2c2e33' : '#231d1f';
}
/* shields the mud has the most of: [x, y] in tiles, and which way each lies */
const SHIELDS = [[24.6, 20.6, 0.4], [34.6, 22, 2.2], [25.2, 34.2, 1], [35.6, 33.4, 0.2], [20.4, 29.3, 2.6], [43.6, 26.8, 0.7], [54.4, 27.2, 1.9], [52.6, 32.2, 0.3], [46.2, 33.6, 1.4], [6.4, 27.6, 1.2], [15.6, 34.4, 2.4], [42.4, 10.2, 0.6], [52.6, 5.4, 2], [23.4, 6.6, 1.3], [35.4, 7.2, 0.2], [33.2, 26.4, 1.7]];
function shieldAt(px, py) {
  for (const [n, [x, y, turn]] of SHIELDS.entries()) {
    const a = px - x * T, b = (py - y * T) * 1.35, d = Math.hypot(a, b); if (d > 14 + (noise(px, py, 6, 103) - 0.4) * 3) continue;
    const u = a * Math.cos(turn) + b * Math.sin(turn), v = -a * Math.sin(turn) + b * Math.cos(turn), g = noise(px, py, 4, 104);
    if (v > 5.5 + (noise(px, py, 7, 105) - 0.5) * 6) return null;   // the mud's half
    if (d > 12.4) return VOID;
    if (d > 10.2) return a + b < 0 ? '#5c6c7a' : '#2c2e33';
    if (d < 3) return d < 2.2 ? (a + b < 0 ? '#8a9aa8' : '#4a4d54') : VOID;
    return Math.abs(u) < 1 ? VOID : g > 0.68 ? '#2a1c14' : u * v > 0 ? (n % 3 ? '#8e1f1f' : '#5e1a1f') : '#3a3a3e';
  }
  return null;
}
/* the Drowned Stone's own middle, the rings run out from it */
const STONE = [11, 6.1];
function courtAt(px, py, quiet) {
  const s = stone(px, py, 46, 30, 111, 10), p = hash2(s.id, 1, 112), g = noise(px, py, 6, 113), d = Math.hypot(px - STONE[0] * T, (py - STONE[1] * T) * 1.5) + (noise(px, py, 50, 114) - 0.5) * 9, n = Math.floor(d / 30), v = d - n * 30, k = d / T;
  if (v < 2.6 - Math.min(1.4, k / 9) && k < 10.4 && noise(px, py, 17, 115 + n) > 0.24 + k * 0.03) return k < 3 ? '#c8e6e0' : k < 5.6 ? (quiet > 0.5 ? '#4f7a80' : '#86b4b4') : quiet > 0.5 ? '#2e4a52' : '#4f7a80';
  if (s.edge < 2.4) return s.edge < 1 ? VOID : '#1a2c44';
  if (s.edge < 4 && s.lit) return quiet > 0.5 ? '#4a4d54' : '#5c6c7a';
  if (p > 0.84 && quiet < 0.4) return g > 0.62 ? '#1a2c44' : JOINT;   // one that has sunk
  return g > 0.78 ? '#2c2e33' : p > 0.5 ? '#3a4652' : '#3a3a3e';
}
function floorAt(px, py, foot, blot) {
  const x = px / T, y = py / T, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0, warp = (noise(px, py, 40, 121) - 0.5) * 2.2;
  let c;
  if (x + warp < 22.4 && y < 14) c = courtAt(px, py, quiet);
  else if (y < 17 && x + warp < 38.5) c = windingAt(px, py, quiet) || trodAt(px, py, quiet, 0.3, 131);
  else if (y < 17) c = trodAt(px, py, quiet, 0.1, 141);
  else if (y > 23.6 && x + warp < 17.4) c = bedsAt(px, py, quiet);
  else if (x + warp > 41) c = trodAt(px, py, quiet, 0.85 - quiet * 0.3, 161);
  else c = trodAt(px, py, quiet, cell(px, py) === ':' ? 0.5 : 0.2, 171);
  c = roadAt(px, py, quiet) || c;
  c = (quiet < 0.62 && (shieldAt(px, py) || rootAt(px, py))) || c;
  /* the moss comes in from the walls */
  const creep = foot + (noise(px, py, 34, 122) - 0.5) * 52 + quiet * 60;
  if (creep < 15) { const m = mossAt(px, py, 123, creep > 11 ? 0.2 : 0.04); if (creep < 12 || m !== JOINT) c = m; }
  if (foot < 2.4 + blot * 4) c = VOID; else if (foot < 7 + blot * 7) c = dim(c, 2); else if (foot < 15 + blot * 9) c = dim(c);
  return c;
}

/* ── the banks ──────────────────────────────────────────────────────── */
const TALL = 80;
/** The cut face, `up` px over its foot of `tall`: turfs in courses, each with the spade's slice down it, and the moss hanging over. */
function faceAt(px, up, tall) {
  const lap = 5 + noise(px, 1, 9, 201) * 15 + noise(px, 2, 3, 202) * 5, bend = (noise(px, 1, 80, 203) - 0.5) * 12, v = up + bend, h = 25, j = Math.floor(v / h), b = v - j * h, at = px + hash2(j, 1, 204) * 40 + b * 0.12 + (noise(px, 7, 24, 210) - 0.5) * 12, i = Math.floor(at / 10), a = at - i * 10, p = hash2(i, j, 205), g = noise(px, up, 4, 206), high = up / tall;
  if (up < 2) return VOID;
  if (up > tall - lap) {   // moss, and the drip of it
    const t = (tall - up) / lap; return t > 0.86 ? VOID : g > 0.7 && t < 0.6 ? '#8e1f1f' : t > 0.46 ? '#3e1216' : '#5e1a1f';
  }
  if (noise(px, 5, 5, 207) > 0.8 && up > tall * 0.42 + hash2(px >> 1, 1, 208) * 20) return '#6e4c30';   // a root let down
  if (up < 12 && noise(px * 0.4, up, 6, 209) > 0.62) return up < 5 ? '#4f7a80' : '#2e4a52';   // wet at the foot
  /* a tier is one spade deep: tall slices side by side, a ledge where the next begins */
  const foot = 1.4 + p * 2.4;
  if (b < foot) return VOID;
  if (b > h - 3) return b > h - 1.2 ? (high > 0.4 ? '#8a6440' : '#553a26') : '#2a1c14';
  if (a < 1.1) return VOID;
  if (p > 0.92 && b < h * 0.8) return a < 2.2 ? '#231d1f' : VOID;   // one drawn out of the wall
  const shine = b / h + (g - 0.5) * 0.3;
  if (a < 3.2) return high > 0.44 ? (shine > 0.4 ? '#8a6440' : '#6e4c30') : shine > 0.5 ? '#553a26' : '#3d2a1d';
  if (a > 8.4) return high > 0.4 ? '#2a1c14' : '#231d1f';
  return high < 0.26 ? (g > 0.6 ? '#231d1f' : '#2a1c14') : shine > 0.72 ? (high > 0.5 ? '#553a26' : '#3d2a1d') : g > 0.7 ? '#2a1c14' : p > 0.55 ? '#3d2a1d' : '#2f2723';
}
/** The top of it, `edge` px in from the drop. */
function topAt(px, py, edge) {
  if (edge < 1.4) return VOID;
  if (edge < 3.2) return noise(px, py, 5, 211) > 0.66 ? '#c23a2a' : '#8e1f1f';
  const far = Math.max(0, Math.min(1, (edge - 20) / 90)), pond = noise(px, py * 1.3, 58, 212) - (edge < 40 ? 0.4 : 0);
  if (pond > 0.64) return pond < 0.655 ? '#2e4a52' : noise(px * 0.4, py * 1.5, 11, 213) > 0.66 ? '#1a2c44' : VOID;
  const tuft = hash2(px >> 1, py >> 1, 214); if (tuft > 0.994 && far < 0.7) return '#c9bfa0';
  return mossAt(px, py, 215, far * 0.5);
}

/* the lights that stand where the spade broke through to one of them: the tile each one hangs on in the map's row (sm_corpse_light) */
const LIGHTS = [[4, 24], [8, 24], [18, 6], [25, 3], [31, 5], [47, 2], [52, 3], [52, 22], [24, 18], [34, 18], [16, 28], [39, 28]];
/** The whole paint: { width, height, data, bodies }. */
export function paintMoss() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 14, stray: 0.6, seed: 71 }), { mask: pool } = rockMask(ROWS, (c) => c === '~', { soft: 14, stray: 0.6, seed: 77 });
  /* the bay the Stone stands in is water, not bank */
  for (let py = 3 * T; py < 7.4 * T; py++) for (let px = 7 * T; px < 15 * T; px++) { const i = py * W + px; if (rock[i] && Math.hypot((px - STONE[0] * T) / 74, (py - 5.4 * T) / 54) + (noise(px, py, 22, 221) - 0.5) * 0.3 < 1) { rock[i] = 0; pool[i] = 1; } }
  for (let i = 0; i < pool.length; i++) if (rock[i]) pool[i] = 0;
  keepDry(ROWS, pool);
  const f = faces(rock, W, H), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), bank = farFrom(pool, W, H, 0), data = Buffer.alloc(W * H * 4, 255);
  const high = (i) => (f.rise[i] ? Math.round(Math.min(TALL, f.deep[i] * 0.62)) : 0), put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) data.set(rgb(c), (y * W + x) * 4); };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; let c;
    if (pool[i]) c = py < 9 * T && px < 20 * T ? courtAt(px, py, 0) && bayAt(px, py, bank[i]) : waterAt(px, py, bank[i]);
    else if (!rock[i]) c = floorAt(px, py, toRock[i], noise(px, py, 15, 17));
    else { const tall = high(i), over = f.rise[i] ? f.rise[i] - tall : 999; c = tall && over <= 0 ? faceAt(px, f.rise[i], tall) : topAt(px, py, Math.min(deep[i], over > 0 ? over : 999)); }
    data.set(rgb(c), i * 4);
  }
  /* the company in the banks: wherever the foot runs level a man's width there may be one, and by every light there are two */
  const footOf = (px, row) => { for (let py = (row + 2) * T - 1; py >= row * T; py--) if (rock[py * W + px] && !rock[(py + 1) * W + px]) return py; return -1; }, bodies = [];
  const buried = (px, row, n) => {
    const y = footOf(px, row); if (y < 0 || high(y * W + px) < 50) return false;
    for (const a of [-14, 14]) { const o = footOf(px + a, row); if (o < 0 || Math.abs(o - y) > 16 || high(o * W + px + a) < 46) return false; }
    if (bodies.some((b) => Math.abs(b[0] - px) < 21 && Math.abs(b[1] - y) < 60)) return false;
    const lift = 7 + Math.floor(hash2(n, 3, 231) * 6), lean = (hash2(n, 4, 231) - 0.5) * 0.3, to = hash2(n, 5, 231) > 0.6 ? 17 : 0; bodies.push([px, y]);
    for (let up = to - 3; up < 49; up++) for (let u = -15; u <= 15; u++) {
      const at = u - up * lean, hole = Math.hypot(at / 12.5, (up - 23 - to * 0.4) / (26 - to * 0.55)) + (noise(px + u, up, 6, 232) - 0.5) * 0.5, c = up >= to + (noise(px + u, 3, 5, 235) - 0.5) * 7 ? soldierAt(at, up, n) : null;
      if (hole > 1) continue;
      put(px + u, y - lift - up, c || (hole > 0.9 ? (u < 0 || up > 34 ? VOID : '#553a26') : hole > 0.76 ? '#17141a' : VOID));
    }
    return true;
  };
  let n = 1;
  for (const [x, row] of LIGHTS) for (const a of [-22, 22]) buried(x * T + 16 + a, row, n++);
  for (let row = 1; row < GH - 1; row++) for (let x = 1; x < GW - 1; x++) if (hash2(x, row, 233) > 0.88) buried(x * T + Math.floor(hash2(x, row, 234) * 30), row, n++);
  /* and in the water, in the files they marched in */
  for (const [k, [x, y, turn, many]] of [[3, 14, 0.5, 7], [6, 15.6, 0.5, 6], [12, 15.4, 0.44, 7], [15, 18.6, 0.5, 5], [40, 20.6, -0.3, 5], [42, 17, -0.42, 7], [47, 17.4, -0.3, 6], [50, 14.4, -0.1, 6], [54, 18, -0.16, 4]].entries()) for (let s = 0; s < many; s++) {
    const cx = (x + s * 1.02 * Math.cos(turn)) * T + (hash2(k, s, 241) - 0.5) * 12, cy = (y + s * 1.02 * Math.sin(turn)) * T + (hash2(k, s, 242) - 0.5) * 12, a = turn + 1.35 + (hash2(k, s, 243) - 0.5) * 0.7, ca = Math.cos(a), sa = Math.sin(a);
    if (hash2(k, s, 244) > 0.86) continue;
    for (let b = -30; b <= 30; b++) for (let c = -30; c <= 30; c++) {
      const px = Math.round(cx + c), py = Math.round(cy + b), i = py * W + px; if (px < 0 || py < 0 || px >= W || py >= H || !pool[i] || bank[i] < 22) continue;
      const m = soldierAt(-c * sa + b * ca, 22 - (c * ca + b * sa), k * 20 + s); if (!m || noise(px * 0.5, py * 1.6, 8, 245) > 0.64) continue;
      if (m !== VOID) put(px, py, SUNK[m] || m);
    }
  }
  const snag = drawing('world-src/gen-2026-12-26-polish/ash/deadtree.png', { '#aaa49a': '#8a9aa8', '#8a867d': '#8a9aa8', '#f2a03a': '#4f4e52', '#c23a2a': '#4f4e52', '#6e4c30': '#6a6865', '#a88457': '#6a6865', '#8a6440': '#6a6865' });
  sow({ data, w: W, h: H }, (x, y) => rock[y * W + x] === 1 && deep[y * W + x] > 34, [[snag, 1, 104]], { step: 92, seed: 251, wild: 40 });
  return { width: W, height: H, data, bodies };
}
/** The bay under the Stone: black, and the rings on it bright. */
function bayAt(px, py, bank) {
  const d = Math.hypot(px - STONE[0] * T, (py - STONE[1] * T) * 1.5) + (noise(px, py, 50, 114) - 0.5) * 9, v = d % 30, sway = noise(px * 0.4, py * 1.5, 11, 261);
  if (bank < 2) return VOID;
  if (v < 2.8) return d < 100 ? '#c8e6e0' : '#86b4b4';
  if (bank < 9 && noise(px, py, 14, 262) > 0.4) return mossAt(px, py, 263, 0.1);
  return v < 6 ? '#2e4a52' : sway > 0.66 ? '#2e4a52' : sway > 0.46 ? '#1a2c44' : JOINT;
}

/** A flame gone cold: what burns in a drawing, in the drowned lanterns' light. */
function cold(hex) {
  const [r, g, b] = rgb(hex), lum = r * 0.3 + g * 0.6 + b * 0.1; if (r < 90 || b > r * 0.62) return null;
  return lum > 190 ? '#c8e6e0' : lum > 130 ? '#86b4b4' : lum > 76 ? '#4f7a80' : '#2e4a52';
}
if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'moss-ground', place: 'The Sallow Moss', set: 'moss' };
    twin({ ...mine, id: 'sm_cold_torch', of: 'hold/kh_wall_torch', hues: cold, what: 'one of the company\'s torches, stuck in the bank by a man the peat has, and burning cold' });
    twin({ ...mine, id: 'sm_cold_brazier', of: 'morrow/mh_vigil_brazier', hues: cold, what: 'one of the company\'s braziers, alight with the same cold fire' });
    twin({ ...mine, id: 'sm_drowned_lantern', of: 'sewer/drowned_lantern', hues: (c) => cold(c) || { '#31362f': '#2e4a52', '#262a29': '#1a2c44', '#474c41': '#4f7a80', '#3e2f2b': '#2e4a52', '#563c31': '#4f7a80' }[c], what: 'a lantern still burning under the water' });
    twin({ ...mine, id: 'sm_turf_ricks', of: 'moss/sm_turf_stacks', turned: true, what: 'the second of the turf stacks in the yard' });
    twin({ ...mine, id: 'sm_oak_root', of: 'moss/sm_bog_oak', turned: true, hues: { '#17141a': '#2c2e33', '#231d1f': '#3a3a3e', '#2c2e33': '#4f4e52', '#16241a': '#3a3a3e', '#1f3322': '#4f4e52', '#2c4a2c': '#6a6865' }, what: 'a stump of bog oak, gone silver where the air reached it' });
  }
  runPainter({ tool: 'moss-ground', place: 'The Sallow Moss', set: 'moss', sheet: 'sallow_moss_ground', paint: paintMoss });
}
