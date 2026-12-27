// ════════════════════════════════════════════════════════════════════════
// tools/world-art/ox-ground.mjs — THE OX ROAD'S OWN GROUND (2026-12-27). It was a brown stripe across a dark green field.
//
//   the Ox       cut in the hill over the road, white down to the chalk, thirty strides from horn to tail; Gault's men keep a fire in its eye
//   the road     great worn flags, kerbs, and two ruts a hundred years of wagons put in them
//   the coal path  what falls out of the runners' baskets, still alight, all the way down the hill
//   the river    in a cut of its own, loud and white; the bridge is in it, and so is the last wagon
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/ox_road/grid.js) is not touched.
//   node tools/world-art/ox-ground.mjs           writes art/world/oxroad-floor/ox_road_ground.png and the pieces (then build.mjs --set oxroad-floor, --set morrow)
//   node tools/world-art/ox-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { T, calmOf, cellAt, keepDry, stoneFord, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/ox_road/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
const calm = calmOf([[13.4, 29.4, 5, 2.8, 'turnout'], [26.4, 31.4, 5, 2.8, 'yoke'], [38.4, 31.4, 4.4, 2.8, 'line'], [42, 17.4, 4, 2.8, 'bridge'], [31.4, 10.4, 4.6, 2.8, 'coal'], [16.4, 16.4, 5, 2.6, 'lead']]);
const DIM = { '#8a867d': '#4f4e52', '#aaa49a': '#6a6865', '#6e727a': '#4a4d54', '#969aa1': '#6e727a', '#6a6865': '#3a3a3e', '#4f4e52': '#2c2e33', '#4a4d54': '#2c2e33', '#3a3a3e': '#231d1f', '#2c2e33': '#17141a', '#231d1f': '#17141a', '#17141a': VOID, '#6e4c30': '#3d2a1d', '#553a26': '#2a1c14', '#3d2a1d': '#2a1c14', '#2a1c14': '#17141a', '#3d6234': '#1f3322', '#2c4a2c': '#1f3322', '#1f3322': '#16241a', '#16241a': '#17141a' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };
const mod = (a, n) => ((a % n) + n) % n;

/* ── the Ox ─────────────────────────────────────────────────────────── */
/* its strokes, in tiles: [how thick at each end (px), the points it goes through] */
const STROKES = [
  [11, 17, [[8.6, 8.3], [10.4, 7.7], [13.4, 6.1], [16.6, 6.7]]], [17, 13, [[16.6, 6.7], [21.4, 7.7], [25.4, 6.9], [27.2, 8.3]]],              // the hump, the back
  [9, 4, [[27.2, 8.3], [28.8, 9.8], [28.8, 12.4], [28.2, 14.4]]], [4, 11, [[28.2, 14.4], [28.1, 15.2], [27.9, 16]]],                             // the tail
  [12, 9, [[12, 13.7], [15.6, 14.2], [20, 13.8], [23.8, 12.2]]],                                                                             // the belly
  [19, 9, [[12.6, 10.6], [11.7, 13.6], [12.3, 16.2], [11.6, 18.8]]], [16, 8, [[15.2, 14], [15.5, 16.2], [14.8, 18.8]]],                       // the fore legs
  [20, 9, [[26.6, 8.8], [26.8, 11.4], [25.2, 13.8], [26.2, 16], [25.6, 18.8]]], [16, 8, [[23.5, 12.4], [23.5, 14.2], [22.2, 16], [22.6, 18.8]]],   // the hind
  [11, 13, [[8.6, 8.3], [6.7, 9.6], [5, 11.8], [4.3, 13.6]]], [13, 10, [[4.3, 13.6], [5, 14.9], [6.5, 14.5], [8, 12.9], [9.2, 11.9]]],                    // the head, down
  [9, 12, [[9.2, 11.9], [9.7, 13.6], [10.8, 14.6], [12, 13.9]]],                                                                               // the dewlap
  [14, 3, [[8.4, 8.5], [6.2, 7.9], [3.8, 8.7], [1.7, 8.9], [0.9, 7.4]]], [14, 3, [[9, 8], [9.2, 6.6], [10.7, 5.4], [12.5, 4.7], [13.7, 3.3]]],  // the horns
];
const EYE = [7.1, 11.1];
/** The Ox as a depth: how far inside a stroke each px is (0 outside). */
function oxCut() {
  const cut = new Float32Array(W * H), spot = (x, y, r) => { for (let b = Math.floor(y - r); b <= y + r; b++) for (let a = Math.floor(x - r); a <= x + r; a++) { const d = r - Math.hypot(a - x, b - y), i = b * W + a; if (d > cut[i]) cut[i] = d; } };
  for (const [r0, r1, pts] of STROKES) {
    const at = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))], n = pts.length - 1;
    for (let s = 0; s <= n * 70; s++) { const k = Math.min(n - 1, Math.floor(s / 70)), t = s / 70 - k, [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)], c = (d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t); spot(c(0) * T, c(1) * T, r0 + (r1 - r0) * s / (n * 70)); }
  }
  for (let a = 0; a < 6.3; a += 0.03) spot((EYE[0] + Math.cos(a) * 0.8) * T, (EYE[1] + Math.sin(a) * 0.62) * T, 7.4);
  return cut;
}
/** Chalk in its trench: the lip's shadow along the north of it, crumbled, the turf coming back here and there. */
function chalkAt(px, py, deep, above) {
  const ragged = deep + (noise(px, py, 7, 21) - 0.5) * 5, back = noise(px, py, 38, 22) * 0.8 + noise(px, py, 8, 23) * 0.3; if (ragged < 1 || (back > 0.78 && deep < 11)) return null;
  if (ragged < 2.6 || above < 3) return '#231d1f'; if (above < 5.4) return '#4f4e52';
  const s = stone(px, py, 9, 7, 24, 3), p = hash2(s.id, 1, 25); return s.edge < 0.9 ? '#6a6865' : p > 0.84 ? '#c9bfa0' : p > 0.3 ? '#aaa49a' : '#8a867d';
}

/* ── the hill ───────────────────────────────────────────────────────── */
/** Bracken, gone over: each plant a fan of fronds off one root, a dark under it; the ones in front over the ones behind. */
function brackenAt(px, py, quiet) {
  const PX = 17, PY = 11, n0 = Math.floor(px / PX), m0 = Math.floor(py / PY); let under = null;
  for (let m = m0 + 2; m >= m0 - 1; m--) for (let n = n0 - 1; n <= n0 + 1; n++) {
    const x = (n + hash2(n, m, 181)) * PX, y = (m + hash2(n, m, 182)) * PY; if (noise(x, y, 62, 34) * 0.8 + noise(x, y, 13, 35) * 0.26 - quiet * 0.14 < 0.66) continue;
    const a = px - x, b = y - py, r = Math.hypot(a, b * 1.1), p = hash2(n, m, 183), size = 9 + p * 5; if (r > size + 2) continue; if (b < -3) continue; const t = Math.atan2(b + r * r * 0.03, a), k = t / Math.PI * 7, off = Math.abs(k - Math.round(k)) * Math.PI / 7 * r;
    if (b > -1 && r < size && off < 1.7 - r * 0.07 && r > 1) return r > size - 3 ? (p > 0.7 ? '#8a6440' : '#6e4c30') : off < 0.7 ? (p > 0.55 ? '#6e4c30' : '#553a26') : mod(r, 3) < 1.4 ? '#553a26' : '#3d2a1d'; if (r < size * 0.8) under = '#17141a';
  }
  return under;
}
function turfAt(px, py, quiet) {
  const g = noise(px, py, 5, 31), lit = noise(px * 0.8 + py * 0.4, py, 190, 32) + (noise(px, py, 30, 33) - 0.5) * 0.3 > 0.5, fern = noise(px, py, 62, 34) * 0.8 + noise(px, py, 13, 35) * 0.26 - quiet * 0.12;
  /* the sheep have gone round this hill at one height since before the road */
  const z = noise(px, py, 260, 36) * 2 + py / 104 + noise(px, py, 34, 37) * 0.16, broken = noise(px, py, 80, 45) > 0.46, step = z - Math.floor(z); if (broken && step < 0.03 && quiet < 0.5) return g > 0.6 ? '#553a26' : '#3d2a1d'; if (broken && step < 0.062 && quiet < 0.5) return '#17141a'; if (broken && step > 0.972 && noise(px, py, 80, 45) > 0.52) return lit ? '#3d6234' : '#2c4a2c';
  if (fern > 0.5) { const c = brackenAt(px, py, quiet); if (c) return c; }
  const n = Math.floor(px / 5), y = py + Math.floor(hash2(n, 2, 39) * 15), k = Math.floor(y / 15), blade = y - k * 15 < 3 + hash2(n, k, 40) * 5 && Math.abs(mod(px, 5) - 2) < 0.8 && hash2(n, k, 41) > 0.5 + quiet * 0.3;
  if (blade) return lit ? (g > 0.5 && quiet < 0.6 ? '#3d6234' : '#2c4a2c') : '#2c4a2c';
  return lit ? (g > 0.4 ? '#2c4a2c' : '#1f3322') : g > 0.72 ? '#2c4a2c' : g > 0.26 ? '#1f3322' : '#16241a';
}
/** The old fold round the Yoke: one course of it left, fallen flat in the grass; the gate looks at the road. `px` to its line, null off it. */
const FOLD = [26.4 * T, 31.6 * T, 6.6 * T, 4 * T];
function foldAt(px, py) {
  const dx = (px - FOLD[0]) / FOLD[2], dy = (py - FOLD[1]) / FOLD[3], r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), off = Math.abs(r - 1) * (Math.abs(dx) > 0.7 ? FOLD[2] : FOLD[3]) + (noise(px, py, 20, 46) - 0.5) * 9; if (off > 17 || (a > -1.95 && a < -1.3)) return null;
  const s = stone(px, py, 15, 11, 47, 4), p = hash2(s.id, 1, 48), gap = noise(px, py, 60, 49) > 0.66 ? 0.5 : 0; if (p < (off > 10 ? 0.62 : off > 6 ? 0.2 : 0.04) + gap) return off < 13 && p > 0.3 ? '#16241a' : null;
  return s.edge < 1.2 ? '#17141a' : s.edge < 2.8 && s.lit ? '#969aa1' : p > 0.86 ? '#2c4a2c' : p > 0.5 ? '#6e727a' : '#4a4d54';
}
/** Where the teams were walked, from the turnout to the fold: mud, and their feet in it. */
const DROVE = [[13.4, 26.2], [17, 27.4], [20, 28.2], [23, 27.4], [25.6, 27.8], [26.4, 29.6]];
function droveAt(px, py) {
  let d = 1e9; for (let k = 0; k < DROVE.length - 1; k++) { const [ax, ay] = DROVE[k], [bx, by] = DROVE[k + 1], u = bx - ax, v = by - ay, t = Math.max(0, Math.min(1, ((px / T - ax) * u + (py / T - ay) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(px / T - ax - u * t, py / T - ay - v * t) * T); }
  const e = d + (noise(px, py, 19, 67) - 0.5) * 22; if (e > 21) return null; if (e > 18) return '#1f3322';
  const n = Math.floor(px / 13), m = Math.floor(py / 10), a = px - n * 13 - 3 - hash2(n, m, 68) * 6, b = py - m * 10 - 2 - hash2(n, m, 69) * 4, foot = hash2(n, m, 70) > 0.45 && Math.hypot(a / 1.1, b) < 3.4; if (foot) return Math.abs(a) < 0.8 ? '#553a26' : b < -1 ? '#17141a' : '#2a1c14';
  return noise(px, py, 6, 71) > 0.6 ? '#553a26' : '#3d2a1d';
}
/** Cinders with what is still alight in them: `heat` 0 to 1, how many. */
function cinderAt(px, py, heat, bare) {
  const s = stone(px, py, 9, 7, 42, 3), p = hash2(s.id, 1, 43), g = noise(px, py, 5, 44); if (p > 1 - heat * 0.3) return s.edge < 1 ? '#5e1a1f' : s.edge < 2.2 && s.lit ? '#ffd36a' : p > 1 - heat * 0.15 ? '#f2a03a' : '#c23a2a';
  if (p > 1 - heat * 0.44 && s.edge > 1) return '#8e1f1f';
  return p < bare ? null : s.edge < 1 ? '#17141a' : s.edge < 2.2 && s.lit ? '#3a3a3e' : g > 0.6 ? '#2c2e33' : '#231d1f';
}

/* ── the road ───────────────────────────────────────────────────────── */
const WAGONS = [[10, 22.6], [15, 22.6], [22, 22.6], [28, 22.6], [38, 22.6], [9, 25.6]];
function roadAt(px, py, edge) {
  const y = py - 20 * T, sway = (noise(px, 1, 170, 51) - 0.5) * 16, rut = Math.min(Math.abs(y - 48 - sway), Math.abs(y - 92 - sway)), g = noise(px, py, 5, 52), mud = py > 24 * T ? 1 : noise(px, py, 70, 53);
  if (rut < 4.6 + g * 2 && mud < 1) { const wet = noise(px, py * 2, 54, 54); return rut > 3.8 + g * 2 ? '#17141a' : wet > 0.5 ? (hash2(px >> 1, py, 55) > 0.97 ? '#c4ccd2' : noise(px * 0.3, py * 2, 8, 56) > 0.52 ? '#3a4652' : '#2c2e33') : g > 0.6 ? '#2c2e33' : '#231d1f'; }
  /* ore, where a wagon let go of it */
  for (const [wx, wy] of WAGONS) { const d = Math.hypot((px - wx * T) * 0.7, py - wy * T); if (d < 46) { const s = stone(px, py, 10, 8, 57, 3), p = hash2(s.id, 1, 58); if (p > 0.34 + d / 62) return s.edge < 1 ? '#17141a' : s.edge < 2.4 && s.lit ? (p > 0.93 ? '#cfa25c' : '#6e727a') : p > 0.7 ? '#4a4d54' : '#2c2e33'; } }
  if (edge < 9 && mud < 1) { const k = Math.floor((px + (py < 22 * T ? 7 : 0)) / 22), a = mod(px + (py < 22 * T ? 7 : 0), 22), p = hash2(k, py < 22 * T ? 1 : 2, 59); if (p > 0.14) return a < 1.4 || edge < 1 ? '#17141a' : edge > 7 ? '#231d1f' : edge < 3 ? '#8a867d' : p > 0.5 ? '#6a6865' : '#4f4e52'; }
  const s = stone(px, py, 44, 29, 60, 6), p = hash2(s.id, 1, 61);
  if (mud > 0.68 || p > 0.9) {   // the flags are gone here
    const b = stone(px, py, 15, 11, 62, 4), q = hash2(b.id, 1, 63); return q > 0.76 ? (b.edge < 1.2 ? '#17141a' : b.edge < 2.6 && b.lit ? '#6a6865' : '#3a3a3e') : g > 0.68 ? '#553a26' : g > 0.3 ? '#3d2a1d' : '#2a1c14';
  }
  if (s.edge < 1.6) return g > 0.62 ? '#1f3322' : '#17141a'; if (s.edge < 3.2) return s.lit ? '#8a867d' : '#3a3a3e';
  const small = stone(px, py, 18, 13, 64, 5); if (small.edge < 0.8 && p > 0.5) return '#3a3a3e';
  return rut < 11 ? '#3a3a3e' : p > 0.6 ? (g > 0.3 ? '#4f4e52' : '#3a3a3e') : p > 0.3 ? (g > 0.7 ? '#6a6865' : '#4f4e52') : g > 0.5 ? '#4a4d54' : '#3a3a3e';
}
/** What is left of the bridge's deck: boards across, bolted down, a rail either side. */
function deckAt(px, py) { const a = mod(px, 9), y = py - 21 * T, p = hash2(Math.floor(px / 9), 1, 65), g = noise(px * 1.6, py * 0.15, 4, 66); return y < 5 || y > 91 ? (y < 1.4 || y > 94.6 ? VOID : y < 3 || (y > 91 && y < 93) ? '#8a6440' : '#553a26') : a < 1 ? VOID : a < 2.4 ? '#6e4c30' : (y > 12 && y < 15) || (y > 81 && y < 84) ? (a > 4 && a < 7 ? '#2c2e33' : '#3d2a1d') : p > 0.7 ? (g > 0.6 ? '#553a26' : '#3d2a1d') : g > 0.66 ? '#2a1c14' : '#3d2a1d'; }

/* ── the river ──────────────────────────────────────────────────────── */
/** `left`, `right`: px to each bank along the row. */
function riverAt(px, py, left, right, lip, shallow) {
  const g = noise(px, py, 5, 71);
  if (!shallow) {   // the cut it runs in: its west side in the dark, its east side in the moon
    if (left < 15 + noise(1, py, 14, 72) * 8) { const s = stone(px, py, 13, 17, 73, 5); return left < 1.6 ? VOID : s.edge < 1.2 ? VOID : s.lit && s.edge < 2.4 ? '#2c2e33' : '#17141a'; }
    if (right < 12 + noise(2, py, 14, 72) * 8) { const s = stone(px, py, 13, 17, 74, 5), p = hash2(s.id, 1, 75); return right < 1.6 ? '#969aa1' : s.edge < 1.2 ? '#17141a' : s.edge < 2.6 && s.lit ? '#969aa1' : p > 0.5 ? '#6e727a' : '#4a4d54'; }
  }
  const bend = noise(1, py, 90, 76) * 40, run = noise((px + bend) * 1.5, py * 0.17, 9, 77), rush = noise((px + bend) * 0.9, py * 0.3, 22, 78) + (shallow ? 0.16 : 0) + Math.max(0, 1 - lip / 34) * 0.16;
  if (rush > 0.68) return run > 0.58 ? '#c8e6e0' : run > 0.42 ? '#86b4b4' : '#4f7a80';
  if (rush > 0.52) return run > 0.72 ? '#86b4b4' : run > 0.5 ? '#4f7a80' : '#2e4a52';
  return run > 0.78 ? '#4f7a80' : run > 0.56 ? '#2e4a52' : g > 0.3 ? '#1a2c44' : VOID;
}

/* ── the tors ───────────────────────────────────────────────────────── */
const TALL = 96;
function faceAt(px, up, tall) {
  const s = stone(px, up * 0.9 + 700, 40, 30, 81, 9), p = hash2(s.id, 1, 82), b = stone(px, up + 300, 15, 12, 83, 5), high = up / tall, g = noise(px, up, 5, 84);
  if (up < 2) return VOID; if (up > tall - 3) return '#969aa1'; if (s.edge < 1.8) return VOID;
  if (s.edge < 4 && s.lit) return high > 0.3 ? '#969aa1' : '#6e727a';
  if (b.edge < 0.9 && p > 0.4) return '#2c2e33'; if (noise(px, up, 26, 85) > 0.68 && g > 0.5 && high > 0.3) return '#2c4a2c';
  return high < 0.18 ? (g > 0.5 ? '#2c2e33' : '#17141a') : p > 0.66 ? (high > 0.5 ? '#6e727a' : '#4a4d54') : p > 0.3 ? '#4a4d54' : g > 0.6 ? '#4a4d54' : '#2c2e33';
}
function topAt(px, py, edge) {
  const far = edge + (noise(px, py, 74, 86) - 0.5) * 70, g = noise(px, py, 6, 87), s = stone(px, py, 58, 40, 88, 12); if (edge < 1.6) return '#969aa1';
  if (far > 128) return VOID; const n = far > 92 ? 3 : far > 58 ? 2 : far > 26 ? 1 : 0;
  return dim(s.edge < 2 ? '#17141a' : s.edge < 5 && s.lit ? '#969aa1' : hash2(s.id, 1, 89) > 0.6 ? (g > 0.6 ? '#2c4a2c' : '#1f3322') : g > 0.7 ? '#6e727a' : '#4a4d54', n);
}

/** The whole paint: { width, height, data }. */
export function paintOx() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.5, seed: 91 }), { mask: pool } = rockMask(ROWS, (c) => c === '~' || c === 'o', { soft: 8, stray: 0.3, seed: 92 }), { mask: road } = rockMask(ROWS, (c) => c === ':' || c === '=', { soft: 7, stray: 0.24, seed: 93 }), { mask: path } = rockMask(ROWS, (c) => c === 'j', { soft: 8, stray: 0.2, seed: 94 });
  const dry = ROWS.map((r) => r.replace(/[,:j=]/g, '.')); keepDry(dry, pool); for (let i = 0; i < pool.length; i++) if (rock[i]) pool[i] = 0;
  const f = faces(rock, W, H), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), lip = farFrom(pool, W, H, 0), toPool = farFrom(pool, W, H, 1), edge = farFrom(road, W, H, 0), toPath = farFrom(path, W, H, 1), cut = oxCut(), data = Buffer.alloc(W * H * 4, 255);
  const high = (i) => (f.rise[i] ? Math.round(Math.min(TALL, f.deep[i] * 0.62)) : 0), burnt = (px, py) => Math.hypot((px - 31.4 * T) / 1.3, py - 10.4 * T) + (noise(px, py, 30, 95) - 0.5) * 60;
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < W && y < H) data.set(rgb(c), (y * W + x) * 4); };
  for (let py = 0; py < H; py++) {
    const left = new Int16Array(W), right = new Int16Array(W); for (let px = 0, k = 0; px < W; px++) left[px] = k = pool[py * W + px] ? k + 1 : 0; for (let px = W - 1, k = 0; px >= 0; px--) right[px] = k = pool[py * W + px] ? k + 1 : 0;
    for (let px = 0; px < W; px++) {
      const i = py * W + px, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0; let c;
      if (rock[i]) { const tall = high(i), over = f.rise[i] ? f.rise[i] - tall : 999; c = tall && over <= 0 ? faceAt(px, f.rise[i], tall) : topAt(px, py, Math.min(deep[i], over > 0 ? over : 999)); }
      else if (cell(px, py) === '=') c = deckAt(px, py);
      else if (pool[i]) c = riverAt(px, py, left[px], right[px], lip[i], cell(px, py) === 'o');
      else {
        const foot = toRock[i], blot = noise(px, py, 15, 96); c = turfAt(px, py, quiet);
        if (cut[i] > 0) { let above = 0; while (above < 7 && cut[i - (above + 1) * W] > 1.4) above++; c = chalkAt(px, py, cut[i], above) || c; }
        { const e = Math.hypot((px - EYE[0] * T) / 1.25, py - EYE[1] * T); if (e < 13 && !(cut[i] > 3)) c = cinderAt(px, py, 1.5 - e / 18, 0) || c; }
        c = foldAt(px, py) || droveAt(px, py) || c;
        const b = burnt(px, py); if (b < 126) c = cinderAt(px, py, b > 78 ? 0.3 * (1 - (b - 78) / 60) : 0.03, b > 104 ? 0.6 : b > 88 ? 0.24 : 0) || c;
        if (toPath[i] < 22) c = (toPath[i] < 1 ? cinderAt(px, py, quiet > 0.5 ? 0.12 : 0.3, 0) : cinderAt(px, py, 0.16, 0.36 + toPath[i] / 26)) || c;
        if (road[i] && (py < 24 * T || edge[i] > blot * 24 - 6)) c = roadAt(px, py, edge[i]);
        /* the river's banks: turf lip, broken stone */
        if (toPool[i] < 13 + blot * 9) { const s = stone(px, py, 12, 9, 97, 4), p = hash2(s.id, 1, 98); if (toPool[i] < 2) c = VOID; else if (p > toPool[i] / 24) c = s.edge < 1.1 ? '#17141a' : s.edge < 2.5 && s.lit ? '#6e727a' : p > 0.6 ? '#4a4d54' : '#2c2e33'; }
        if (foot < 26 && quiet < 0.5 && !road[i]) { const s = stone(px, py, 13, 10, 99, 4), p = hash2(s.id, 1, 100); if (p > 0.24 + foot / 30) c = s.edge < 1 ? '#17141a' : s.lit && s.edge < 3 ? '#6e727a' : p > 0.6 ? '#4a4d54' : '#2c2e33'; }
        if (foot < 2.4) c = VOID; else if (foot < 6 + blot * 6) c = dim(c, 2); else if (foot < 12 + blot * 7) c = dim(c);
      }
      data.set(rgb(c === VOID && !'#~'.includes(cell(px, py)) ? '#17141a' : c), i * 4);   // the river's black stays the river's: nobody stands on what looks like water
    }
  }
  stoneFord(ROWS.map((r) => r.replace(/o/g, ':').replace(/[^:]/g, (c) => (c === ':' ? ':' : '.'))).map((r, y) => [...r].map((c, x) => (ROWS[y][x] === 'o' ? ':' : '.')).join('')), new Uint8Array(W * H), data, (px, py) => { const s = stone(px, py, 26, 17, 101, 5); return s.edge < 1.2 ? '#17141a' : s.edge < 2.8 && s.lit ? '#969aa1' : hash2(s.id, 1, 102) > 0.5 ? '#6e727a' : '#4a4d54'; });
  wreck((x, y, c) => { const i = Math.round(y) * W + Math.round(x); if (pool[i] && cell(x, y) === '~') put(x, y, c); });
  return { width: W, height: H, data };
}
/** The bridge, and the wagon that took it down. */
function wreck(put) {
  const x0 = 46 * T, foam = (x, y, r) => { for (let a = -r; a <= r; a++) for (let b = -3; b < 10; b++) if (hash2(x + a, y + b, 111) > 0.35 + Math.abs(a) / r * 0.3 + Math.max(0, b) * 0.05) put(x + a, y + b, hash2(x + a, y + b, 112) > 0.4 ? '#c8e6e0' : '#86b4b4'); };
  /* the pier, standing yet */
  for (let y = 21.2 * T; y < 24.4 * T; y++) for (let a = -20; a < 20; a++) { const up = y - 21.2 * T, s = stone(a + 400, y, 15, 11, 113, 4), top = up < 36 - Math.abs(a) * 0.2 + noise(a, 1, 7, 114) * 8, half = top ? 17 : 19; if (Math.abs(a) > half) continue; put(x0 + 48 + a, y, Math.abs(a) > half - 1.4 ? VOID : top ? (s.edge < 1 ? '#17141a' : s.edge < 2.6 && s.lit ? '#969aa1' : '#6e727a') : s.edge < 1.2 ? VOID : a < 2 ? '#4a4d54' : '#2c2e33'); }
  foam(x0 + 48, Math.round(24.4 * T), 24);
  /* what is left of the beams, either side */
  for (const [x, y, dx, dy, n] of [[0, 21.5, 0.94, 0.5, 44], [0, 22.4, 0.98, 0.2, 26], [0, 23.4, 0.8, 0.8, 38], [95, 21.7, -0.9, 0.56, 30], [95, 23.2, -0.96, 0.3, 36]]) for (let k = 0; k < n; k++) for (let b = -3; b < 4; b++) put(x0 + x + dx * k, y * T + dy * k + b, b < -2 || b > 2 || k > n - 2 ? VOID : b < 0 ? '#6e4c30' : '#3d2a1d');
  /* the last wagon: on its side against the pier, a wheel up, its ore in the river */
  const cx = x0 + 52, cy = 26.3 * T, tilt = -0.32, c = Math.cos(tilt), s = Math.sin(tilt), piece = (u, v, col) => put(cx + u * c - v * s, cy + u * s + v * c, col);
  for (let u = -34; u <= 34; u += 0.5) for (let v = -15; v <= 13; v += 0.5) { const plank = mod(v + 15, 7); piece(u, v, u < -32.6 || u > 32.6 || v < -13.6 || v > 11.6 ? VOID : plank < 1 ? '#17141a' : plank < 2.4 ? '#8a6440' : Math.abs(u - 12) < 2 || Math.abs(u + 16) < 2 ? '#2c2e33' : '#553a26'); }
  for (const [wx, wy, r] of [[-20, -19, 13], [19, -20, 12]]) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const d = Math.hypot(a, b), spoke = mod(Math.atan2(b, a) * 8 / Math.PI / 2 + 8, 1); if (d > r) continue; if (d > r - 1.2) piece(wx + a, wy + b, VOID); else if (d > r - 4) piece(wx + a, wy + b, a + b < 0 ? '#8a6440' : '#553a26'); else if (d < 3) piece(wx + a, wy + b, '#6e727a'); else if (spoke < 0.2) piece(wx + a, wy + b, '#6e4c30'); }
  foam(cx - 10, Math.round(cy + 26), 30); foam(cx + 22, Math.round(cy + 6), 18);
  for (let k = 0; k < 16; k++) { const x = cx - 26 + hash2(k, 1, 115) * 54, y = cy + 30 + hash2(k, 2, 115) * 40, r = 2 + hash2(k, 3, 115) * 3; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.hypot(a, b) <= r) put(x + a, y + b, a + b < -r * 0.4 ? '#969aa1' : a + b > r * 0.8 ? VOID : '#4a4d54'); }
}

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'ox-ground', place: 'The Ox Road', set: 'morrow' };
    twin({ ...mine, id: 'ox_live_coals', of: 'pyre/pf_ember_pile', what: 'what falls out of the runners\' baskets' });
  }
  runPainter({ tool: 'ox-ground', place: 'The Ox Road', set: 'oxroad-floor', sheet: 'ox_road_ground', paint: paintOx });
}
