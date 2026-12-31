// ════════════════════════════════════════════════════════════════════════
// tools/world-art/vault-ground.mjs — THE UNMARKED CATACOMBS' OWN GROUND (2026-12-27). It was one brown floor with a grey wall round it.
//
//   the Gallery       three high and forty long, a shelf for everyone the town couldn't burn; most of them are in
//   the Bone Room     the ones before them, sorted: skulls in the walls, long bones in a wheel on the floor
//   the Flooded Vault the arches where the river comes in, and the ones who floated off their shelves
//   the Keepers' Room the Keeper in stone over the water, a fire in his hands; ledgers to the roof, and all the wax he ever burned
//   the Yard          the shaft the Carters hoisted them up, with the night coming down it
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/unmarked_catacombs/grid.js) is not touched.
//   node tools/world-art/vault-ground.mjs           writes art/world/vault/unmarked_catacombs_ground.png and the pieces (then build.mjs --set vault)
//   node tools/world-art/vault-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { T, calmOf, cellAt, runPainter, twin } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/unmarked_catacombs/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
const calm = calmOf([[9.4, 9.4, 4, 2.6, 'cut'], [38.4, 6.4, 5, 2, 'gallery'], [50.4, 18.4, 3.6, 2.6, 'bone'], [28.4, 19.4, 4, 2.4, 'flood'], [34.4, 37.4, 4.6, 2.8, 'keepers'], [7.4, 30.4, 3.8, 2.8, 'yard']]);
const DIM = { '#e6dcbc': '#aaa49a', '#c9bfa0': '#8a867d', '#aaa49a': '#6a6865', '#8a867d': '#4f4e52', '#6a6865': '#3a3a3e', '#4f4e52': '#2c2e33', '#3a3a3e': '#231d1f', '#2c2e33': '#17141a', '#231d1f': '#17141a', '#17141a': VOID, '#969aa1': '#4a4d54', '#6e727a': '#4a4d54', '#4a4d54': '#2c2e33', '#8a6440': '#553a26', '#6e4c30': '#3d2a1d', '#553a26': '#3d2a1d', '#3d2a1d': '#2a1c14', '#2a1c14': '#17141a' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };
const mod = (a, n) => ((a % n) + n) % n;
/** Which room a px of floor (or the floor under a px of wall) is in. */
const roomAt = (px, py) => { const x = px / T, y = py / T; return x < 16 && y < 14 ? 'cut' : x < 13 ? 'yard' : y >= 32.9 ? (x < 24 ? 'way' : 'keepers') : y > 13 && x < 38 ? 'flood' : y < 10 || (y < 13 && x > 48 && x < 52) ? 'gallery' : x < 44 ? 'way' : 'bone'; };

/* ── the walls, each `up` px over its floor, `tall` px high ─────────── */
/** A course of cut stone. */
function blocks(px, up, w, h, seed) { const k = Math.floor(up / h), x = px + (k & 1 ? w / 2 : 0) + hash2(k, 1, seed) * 9, n = Math.floor(x / w), a = x - n * w, b = up - k * h, p = hash2(n, k, seed + 1), g = noise(px, up, 6, seed + 2); return a < 1.2 || b < 1.2 ? '#17141a' : b > h - 1.6 ? '#6a6865' : a < 2.6 ? '#4f4e52' : p > 0.7 ? (g > 0.4 ? '#4f4e52' : '#3a3a3e') : g > 0.72 ? '#4f4e52' : p > 0.2 ? '#3a3a3e' : '#2c2e33'; }
/** Somebody in a shelf: `a` along it (0..28), `b` up from its floor. */
function laidOut(a, b, p, turned) {
  if (turned) a = 28 - a; const head = Math.hypot((a - 4) / 3.6, (b - 4) / 3.8) < 1, body = a > 6 && a < 27 && b < 7.4 - Math.abs(a - 13) * 0.16 - (a > 23 ? -1.6 : 0); if (!head && !body) return null;
  const tie = body && mod(a - 9, 6) < 1, top = head ? b > 5 : b > 5.6 - Math.abs(a - 13) * 0.16; return tie ? '#553a26' : b < 1.4 ? '#4f4e52' : top ? '#c9bfa0' : p > 0.5 ? (b > 3 ? '#aaa49a' : '#6a6865') : b > 3 ? '#8a867d' : '#4f4e52';
}
const SHELF = 38, HIGH = 26;
function shelves(px, up, tall, seed, full = 1) {
  const n = Math.floor(px / SHELF), a = px - n * SHELF - 4, k = Math.floor((up - 7) / HIGH), b = up - 7 - k * HIGH; if (up < 7 || k > 2 || up > tall - 7 || a < 0 || a > 29) return blocks(px, up, 26, 13, seed);
  const p = hash2(n, k, seed + 5), arch = 13 + Math.sqrt(Math.max(0, 1 - ((a - 14.5) / 15) ** 2)) * 6; if (b > arch + 1.6 || b < 0) return blocks(px, up, 26, 13, seed); if (b > arch || a < 1 || a > 28) return '#6a6865'; if (b < 1) return '#8a867d';
  const lit = p > 0.8 && p < 0.93;   // a candle somebody left with this one
  if (lit) { const x = 9 + Math.floor(hash2(n, k, seed + 6) * 10), q = Math.hypot((a - x) / 1.3, b - 8); if (Math.abs(a - x) < 1.5 && b < 6) return a < x ? '#e6dcbc' : '#c9bfa0'; if (Math.abs(a - x) < 1.4 && b >= 6 && b < 10.6 - Math.abs(a - x) * 1.6) return b < 8 ? '#ffd36a' : '#f2a03a'; const who = laidOut(a - 1, b - 1, p, false); if (who && q > 4) return who; return q < 5 ? '#8a6440' : q < 8.5 ? '#553a26' : q < 13 ? '#3d2a1d' : '#2a1c14'; }
  if (p > 1 - 0.07 * full) return VOID; const who = laidOut(a - 1, b - 1, hash2(n, k, seed + 7), hash2(n, k, seed + 8) > 0.5); return who || (b > arch - 3 ? VOID : '#17141a');
}
/** Skulls and the ends of long bones, a course of each. */
function boneWall(px, up, tall, seed) {
  if (up < 5) return blocks(px, up + 40, 30, 6, seed); const z = up - 5, k = Math.floor(z / 21), b = z - k * 21, low = up < 16 ? 1 : 0;
  if (b < 10) { const x = px + (Math.floor(b / 5) & 1 ? 3 : 0), n = Math.floor(x / 6), a = x - n * 6 - 2.6, c = mod(b, 5) - 2.3, d = Math.hypot(a, c), p = hash2(n, k * 2 + Math.floor(b / 5), seed + 1); return d > 2.6 ? '#17141a' : dim(d < 0.9 ? '#553a26' : a + c * -1 < 0.4 ? (p > 0.3 ? '#c9bfa0' : '#aaa49a') : '#8a867d', low); }
  const n = Math.floor((px + (k & 1 ? 6 : 0)) / 12), a = mod(px + (k & 1 ? 6 : 0), 12) - 5.5, c = b - 10, p = hash2(n, k, seed + 2), wide = c < 3.4 ? 2.6 : 5; if (Math.abs(a) > wide || c > 10.6 - Math.max(0, Math.abs(a) - 2.6) * 1.1 || c < 0.4) return '#17141a';
  if (p > 0.96) return VOID; if ((Math.abs(Math.abs(a) - 2.3) < 1.3 && c > 3.4 && c < 6.4) || (Math.abs(a) < 0.7 && c > 2 && c < 3.6)) return VOID; if (c < 1.8 && mod(a, 2) < 0.8) return '#4f4e52'; return dim(a < -1 && c > 6 ? '#e6dcbc' : a < 2 ? '#c9bfa0' : '#8a867d', low);
}
/** The river's arches: black, and wet a third of the way up. */
function arches(px, up, tall, seed) {
  const n = Math.floor(px / 80), a = Math.abs(px - n * 80 - 40), in_ = a < 24 && up < 40 + Math.sqrt(Math.max(0, 24 * 24 - a * a)), ring = a < 31 && up < 40 + Math.sqrt(Math.max(0, 31 * 31 - a * a)), wet = up < 26 + (noise(px, 1, 13, seed) - 0.5) * 12;
  if (in_) { const run = noise(px * 1.6, up * 0.22, 6, seed + 1); return up < 9 ? (run > 0.62 ? '#86b4b4' : run > 0.44 ? '#4f7a80' : '#2e4a52') : a > 21 ? '#17141a' : up < 14 && run > 0.6 ? '#2e4a52' : VOID; }
  if (ring) { const t = up > 40 ? Math.atan2(up - 40, px - n * 80 - 40) * 31 : up, v = mod(t, 12); return v < 1.2 ? '#17141a' : a > 29.4 && up < 40 ? '#17141a' : wet ? (v < 3 ? '#4f7a80' : '#2e4a52') : v < 3 ? '#8a867d' : '#4f4e52'; }
  const c = blocks(px, up, 34, 15, seed); return wet ? ({ '#6a6865': '#4f7a80', '#4f4e52': '#2e4a52', '#3a3a3e': '#2e4a52', '#2c2e33': '#1f3322' })[c] || c : noise(px, up, 20, seed + 3) > 0.7 ? '#1f3322' : c;
}
/** The names, bound: every winter's. */
const BOUND = [['#3e1216', '#5e1a1f', '#8e1f1f'], ['#2a1c14', '#553a26', '#8a6440'], ['#16241a', '#2c4a2c', '#3d6234'], ['#1a2c44', '#3a4652', '#5c6c7a'], ['#2a1c14', '#6e4c30', '#a88457']];
function ledgers(px, up, tall) {
  if (up < 6 || up > tall - 6) return blocks(px, up, 30, 10, 71); const k = Math.floor((up - 6) / 19), b = up - 6 - k * 19, post = mod(px, 74); if (post < 5) return post < 1 ? VOID : post < 2.4 ? '#8a6440' : '#553a26'; if (b < 3) return b < 1 ? '#17141a' : b > 2 ? '#8a6440' : '#553a26';
  const n = Math.floor(px / 7), a = px - n * 7, p = hash2(n, k, 72), h = 11 + hash2(n, k, 73) * 4.6, tone = BOUND[Math.floor(hash2(n >> 2, k, 74) * 3 + p * 2)]; if (p > 0.93 || b - 3 > h) return b > 17 ? VOID : '#17141a'; return a < 1 ? '#17141a' : a < 2.2 ? tone[2] : (b > 6 && b < 7.6) || (b > 12 && b < 13) ? '#a8743a' : a > 5 ? tone[0] : tone[1];
}
/** Dug, not built: earth, roots, and whoever the picks went through. Propped every few strides. */
function dug(px, up, tall, seed) {
  const post = mod(px - 20, 122), g = noise(px, up, 5, seed), z = up + (noise(px, 1, 70, seed + 1) - 0.5) * 20; if (post < 11 || (up > tall - 15 && up < tall - 4)) { const across = post >= 11, a = across ? tall - 4 - up : post; return a < 1.2 || a > 9.8 ? VOID : a < 3 ? '#8a6440' : noise(across ? px * 0.2 : px * 2, across ? up * 2 : up * 0.2, 5, seed + 2) > 0.6 ? '#3d2a1d' : '#553a26'; }
  const root = Math.abs(mod(px + noise(1, up, 14, seed + 3) * 34, 66) - 20) < 1.3 - (tall - up) * 0.014; if (root) return '#6e4c30';
  const s = stone(px, up, 20, 13, seed + 4, 5), p = hash2(s.id, 1, seed + 5); if (p > 0.86) return s.edge < 1.2 ? '#17141a' : s.lit && s.edge < 3 ? '#8a867d' : '#4f4e52'; if (p < 0.05 && up > 14) return s.edge < 2.4 ? '#17141a' : s.edge < 4 ? '#8a867d' : '#aaa49a';
  return mod(z, 24) < 2 ? '#17141a' : g > 0.68 ? '#553a26' : g > 0.3 ? '#3d2a1d' : '#2a1c14';
}
/** The hoist: a slot in the roof of the Yard with the night at the top of it. Null off it. */
const HOIST = [8.4 * T, 34, 178];
function hoist(px, up) {
  const a = px - HOIST[0], half = HOIST[1]; if (Math.abs(a) > half + 7 || up > HOIST[2] || up < 0) return null; if (Math.abs(a) > half) { const n = Math.floor(up / 16), v = mod(up, 16); return v < 1.4 ? '#17141a' : a < 0 ? '#4a4d54' : hash2(n, a > 0 ? 1 : 0, 75) > 0.5 ? '#6e727a' : '#969aa1'; }
  if (up > HOIST[2] - 9) return up > HOIST[2] - 1.4 ? '#17141a' : up > HOIST[2] - 3 ? '#969aa1' : mod(px, 22) < 1.4 ? '#17141a' : '#4a4d54';
  if (Math.abs(a - 3) < 1.1 && up > 46) return mod(up + a * 2, 5) < 2 ? '#a88457' : '#6e4c30'; const u = a - 3, v = up - 34; if (Math.abs(u) < 11 && v > -9 && v < 12) { const d = laidOut(u * 1.3 + 14, v + 4, 0.7, false); if (d) return d; if (v > 4 && v < 12 && Math.abs(Math.abs(u) - (12 - v)) < 1) return '#a88457'; }
  const beam = 1 - Math.abs(a + (up - 90) * 0.06) / half + (noise(px, up, 11, 76) - 0.5) * 0.3, b = up / HOIST[2]; const s = blocks(px, up, 24, 16, 77); if (up > HOIST[2] - 16) return beam > 0.5 ? '#c4ccd2' : '#8a9aa8'; return beam > 0.62 ? (b > 0.55 ? '#8a9aa8' : '#5c6c7a') : beam > 0.3 ? (s === '#17141a' ? '#1a2c44' : '#3a4652') : s === '#17141a' ? VOID : '#1a2c44';
}
const wallAt = (px, up, tall, foot) => { const room = roomAt(px, foot); return room === 'gallery' ? shelves(px, up, tall, 81) : room === 'way' ? shelves(px, up, tall, 91, 6) : room === 'bone' ? boneWall(px, up, tall, 101) : room === 'flood' ? arches(px, up, tall, 111) : room === 'keepers' ? ledgers(px, up, tall) : dug(px, up, tall, 121); };
/** Inside the hill: more of them, that the maps don't have. */
function hillAt(px, py, edge) {
  if (edge < 4) return edge < 1.2 ? '#17141a' : '#4f4e52'; if (edge < 11) return blocks(px, py, 22, 9, 131) === '#17141a' ? VOID : '#2c2e33'; if (edge < 13) return VOID;
  const n = Math.floor(px / 118), m = Math.floor(py / 58), a = px - n * 118 - 12 - hash2(n, m, 132) * 34, b = py - m * 58 - 8 - hash2(n, m, 133) * 22, p = hash2(n, m, 134); if (p > 0.72 && a > 0 && a < 60 && b > 0 && b < 19 && edge > 20) { if (a < 1.5 || a > 58.5 || b < 1.5 || b > 17.5) return '#2a1c14'; const who = laidOut((a - 8) * 0.64, 15 - b, 0.3, p > 0.86); return who ? dim(who, 3) : VOID; }
  return noise(px, py, 9, 135) > 0.62 ? '#17141a' : VOID;
}

/* ── what is underfoot ──────────────────────────────────────────────── */
/** Flags with names on them: `size` a course, `said` how many have one. */
function graveAt(px, py, seed, said, size = 40) {
  const m = Math.floor(py / size), w = size * 1.7, x = px + hash2(m, 1, seed) * w, n = Math.floor(x / w), a = x - n * w, b = py - m * size, p = hash2(n, m, seed + 1), g = noise(px, py, 6, seed + 2), e = Math.min(a, w - a, b, size - b) + (g - 0.5) * 1.6; if (e < 1.2) return VOID; if (e < 2.6) return a < 5 || b < 5 ? '#4f4e52' : '#17141a';
  const crack = Math.abs(noise(px, py, 27, seed + 3) - 0.5) < 0.012 && p > 0.5; if (crack) return '#17141a';
  if (p < said && a > 9 && a < w - 9 && b > 8 && b < size - 6) { const l = Math.floor((b - 8) / 6), c = b - 8 - l * 6, len = (0.5 + hash2(n * 7 + l, m, seed + 4) * 0.5) * (w - 18), u = a - 9; if (u < len && c < 2.4 && hash2(Math.floor(u / 1.6), l + m * 9 + n * 31, seed + 5) > 0.34 && mod(u, 11) > 2) return '#17141a'; if (u < len && c >= 2.4 && c < 3.2 && mod(u, 11) > 2) return '#4f4e52'; }
  return p > 0.66 ? (g > 0.42 ? '#3a3a3e' : '#2c2e33') : p > 0.26 ? (g > 0.6 ? '#3a3a3e' : '#2c2e33') : g > 0.66 ? '#2c2e33' : '#231d1f';
}
/** The wheel: long bones for its spokes, a skull at the end of each. */
const WHEEL = [50.4 * T, 18.6 * T];
function wheelAt(px, py) {
  const x = px - WHEEL[0], y = (py - WHEEL[1]) / 0.84, r = Math.hypot(x, y), t = Math.atan2(y, x) / Math.PI / 2 + 0.5;
  if (r > 140 && r < 158) { const n = 64, k = Math.floor(t * n), a = (t * n - k - 0.5) * 2 * Math.PI * 149 / n, c = 149 - r; const d = Math.hypot(a / 6, c / 6.6); if (d < 1) return (Math.abs(Math.abs(a) - 2.4) < 1.2 && Math.abs(c + 0.6) < 1.4) || (Math.abs(a) < 0.8 && c < -2 && c > -4) ? VOID : d > 0.84 ? '#4f4e52' : a < 1 ? '#c9bfa0' : '#8a867d'; return '#17141a'; }
  if (r > 104 && r < 138) { const n = 96, k = Math.floor(t * n), a = Math.abs(t * n - k - 0.5) * 2 * Math.PI * r / n, end = Math.min(r - 104, 138 - r), half = end < 5 ? 3 : 1.7; return a < half ? (a < half - 1 && t * n - k < 0.5 ? '#aaa49a' : '#6a6865') : '#17141a'; }
  if ((r > 98 && r < 101) || (r > 161 && r < 164)) return '#7a4f26'; if (r > 95 && r < 167) return '#17141a'; return null;
}
function yardAt(px, py, room) {
  const g = noise(px, py, 5, 141), s = stone(px, py, 14, 10, 142, 4), p = hash2(s.id, 1, 143), way = room === 'yard' ? Math.abs(px - 4.5 * T - (noise(1, py, 90, 144) - 0.5) * 30) : Math.abs(py - 9 * T - (noise(px, 1, 90, 144) - 0.5) * 30), rut = Math.abs(way - 12);
  if (rut < 3.2 + g * 1.4 && noise(px, py, 50, 145) > 0.34) return g > 0.55 ? '#231d1f' : '#17141a'; if (p > 0.92) return s.edge < 1.2 ? '#17141a' : s.edge < 2.6 && s.lit ? '#6a6865' : '#3a3a3e';
  /* the lime they threw over them */
  const lime = noise(px, py, 70, 146) * 0.8 + noise(px, py, 9, 147) * 0.3; if (lime > 0.76) return lime > 0.86 ? '#8a867d' : g > 0.5 ? '#6a6865' : '#4f4e52';
  return g > 0.72 ? '#553a26' : noise(px, py, 38, 148) > 0.5 ? (g > 0.26 ? '#3d2a1d' : '#2a1c14') : g > 0.6 ? '#3d2a1d' : '#2a1c14';
}
/** Wax, where a thousand candles have gone down, round every one the map stands there: [x, y] in tiles, how wide px, how many still burn. */
const WAX = [
  [24.5, 3.72, 27, 3], [27.5, 3.72, 26, 3], [30.5, 3.72, 25, 3], [33.5, 3.72, 24, 3], [36.5, 3.72, 23, 3], [40.5, 3.72, 29, 4], [43.5, 3.72, 28, 4],
  [46.5, 3.72, 27, 4], [52.5, 3.72, 25, 4], [55.5, 3.72, 24, 4], [26.5, 9.72, 27, 5], [30.5, 9.72, 22, 3], [34.5, 9.72, 28, 4], [42.5, 9.72, 29, 3],
  [46.5, 9.72, 24, 4], [54.5, 9.72, 25, 3], [31.5, 21.72, 23, 4], [36.5, 21.72, 25, 3], [31.5, 26.72, 26, 3], [36.5, 26.72, 28, 5], [31.5, 33.72, 28, 4],
  [33.5, 33.72, 20, 3], [35.5, 33.72, 23, 5], [37.5, 33.72, 26, 4], [25.6, 34.72, 44, 9], [43.5, 34.72, 44, 9], [25.6, 40.72, 44, 9], [43.5, 40.72, 44, 9],
  [30.5, 38.4, 30, 0], [38.5, 38.4, 30, 0],
];
function waxAt(px, py) {
  for (const [x, y, r] of WAX) { const dx = px - x * T, dy = (py - y * T) / 0.5; if (Math.abs(dx) > r + 8 || Math.abs(dy) > r + 12) continue; const d = Math.hypot(dx, dy) + (noise(px, py, 9, 151) - 0.5) * 16; if (d < r) return d > r - 2.6 ? (dy > 0 ? '#4f4e52' : '#c9bfa0') : noise(px, py, 6, 152) > 0.66 ? '#c9bfa0' : d > r - 9 ? '#8a867d' : '#aaa49a'; if (d < r + 3) return '#17141a'; if (d < r + 9) return '#553a26'; if (d < r + 16 && noise(px, py, 5, 153) > 0.4) return '#3d2a1d'; }
  return null;
}
function candles(put) {
  for (const [x, y, r, n] of WAX) { const all = []; for (let k = 0; k < n; k++) all.push([x * T + (hash2(k, Math.round(x * 9), 154) - 0.5) * r * 1.5, y * T + (hash2(k, Math.round(y * 9 + x), 155) - 0.5) * r * 0.62, 4 + hash2(k, Math.round(x + y * 3), 156) * 9]); for (const [cx, cy, h] of all.sort((a, b) => a[1] - b[1])) { for (let v = 0; v < h; v++) for (let u = -2; u <= 2; u++) put(cx + u, cy - v, Math.abs(u) === 2 ? '#8a867d' : u < 0 ? '#e6dcbc' : '#c9bfa0'); put(cx, cy - h, '#17141a'); for (let v = 1; v <= 6; v++) for (let u = -1; u <= 1; u++) if (Math.abs(u) < 1 || (v > 1 && v < 4)) put(cx + u, cy - h - v, v < 3 && !u ? '#e6dcbc' : v < 5 ? '#ffd36a' : '#f2a03a'); } }
}
/** Off their shelves: [x, y] in tiles, which way they've swung, how deep. */
const AFLOAT = [[22.4, 15.6, 0.2, 0], [34.6, 15.3, 2.8, 1], [22.2, 22.4, 0.7, 0], [24.8, 25.4, -0.4, 1], [21.8, 28.2, 1.3, 1], [30.6, 29.6, 0.3, 0], [34.6, 29, -0.6, 1], [36.2, 31.4, 0.1, 0]];
/** The water: `bank` px from its edge. */
function waterAt(px, py, bank, under) {
  if (under < 7) return under < 1.4 ? '#8a867d' : under < 3 ? '#4f4e52' : '#17141a'; if (bank < 2) return '#4f7a80'; if (bank < 13 && stone(px, py, 30, 14, 161, 3).edge > 1) return '#2e4a52'; if (bank < 15) return VOID;
  for (const [x0, y0, turn, away] of AFLOAT) {   // face up, all of them
    const dx = px - x0 * T, dy = py - y0 * T; if (Math.abs(dx) > 40 || Math.abs(dy) > 40) continue; const u = dx * Math.cos(turn) + dy * Math.sin(turn), v = -dx * Math.sin(turn) + dy * Math.cos(turn), body = u > -14 && u < 26 && Math.abs(v) < 7.4 - Math.max(0, Math.abs(u - 1) - 9) * 0.24, head = Math.hypot((u + 19) / 5.6, v / 5) < 1;
    if (body || head) { const wave = noise(px * 0.4, py * 2, 6, 164), rim = head ? Math.hypot((u + 19) / 5.6, v / 5) > 0.76 : Math.abs(v) > 6.2 - Math.max(0, Math.abs(u - 1) - 9) * 0.24; return wave > 0.68 ? '#1a2c44' : rim ? '#3a4652' : body && mod(u, 9) < 1.4 ? '#2a1c14' : v + u * 0.1 < 0 ? (away ? '#5c6c7a' : '#8a9aa8') : away ? '#3a4652' : '#5c6c7a'; }
    if (Math.hypot(u / 34, v / 15) < 1) return noise(px * 0.4, py * 2, 6, 164) > 0.7 ? '#1a2c44' : VOID;
  }
  const w = noise(px * 0.34, py * 1.7, 11, 165), far = noise(px, py, 90, 166); return w > 0.74 ? '#2e4a52' : w > 0.62 && far > 0.4 ? '#1a2c44' : VOID;
}
/** The Keeper: hood, sleeves, and a bowl; he stands in the water to his hem. `up` px over the water, `a` px off his middle. */
const KEEPER = [25.5 * T, 32.5 * T];
function keeperAt(a, up) {
  const g = noise(a + 200, up, 7, 171), warm = Math.hypot(a / 1.1, up - 92) < 34 + g * 14, tone = (l) => (warm ? ['#17141a', '#3d2a1d', '#6e4c30', '#a88457', '#cfa25c'] : ['#17141a', '#2c2e33', '#4a4d54', '#6e727a', '#969aa1'])[Math.max(0, Math.min(4, Math.round(l)))], ab = Math.abs(a);
  if (up < 14) { const half = 74 - Math.floor(up / 7) * 7; if (ab > half) return null; const v = mod(up, 7); return ab > half - 1.4 ? VOID : v > 5.4 ? '#969aa1' : v < 1 ? '#17141a' : a < 10 ? '#4a4d54' : '#2c2e33'; }
  /* the bowl, and the hands under it */
  if (up > 66 && up < 86) { const half = 27 - Math.max(0, 80 - up) ** 1.5 * 0.42; if (ab < half) return ab > half - 1.4 ? VOID : up > 82 ? '#cfa25c' : up > 79 ? '#4a2e18' : a < -half * 0.3 ? '#a8743a' : a < half * 0.4 ? '#7a4f26' : '#4a2e18'; if (up < 80 && ab < 34) return ab > 32.4 ? VOID : tone(3.4 - (up < 70 ? 1 : 0) - (mod(ab, 5) < 1.2 ? 2 : 0)); }
  if (up > 52 && up < 98 && ab < 50 && ab > 20) { const fall = 60 + (ab - 20) * 0.1, open = up < fall + 10; if (!open || (up >= fall && ab < 47)) return ab > 48.4 ? VOID : open ? VOID : tone(2.8 + (a < 0 ? 0.6 : -0.7) - (mod(ab + up * 0.3, 9) < 1.6 ? 1.6 : 0)); }
  /* the hood */
  const hx = a / 25, hy = (up - 140) / 33; if (hx * hx + hy * hy < 1 || (up > 112 && up < 140 && ab < 25 + (140 - up) * 0.5)) { const fx = a / 14, fy = (up - 134) / 20, f = fx * fx + fy * fy; if (f < 1) return f > 0.74 && up < 134 ? '#3d2a1d' : VOID; if (f < 1.5) return tone(up < 132 ? 3.6 : 2.6); return hx * hx + hy * hy > 0.9 && up > 140 ? VOID : tone(2.6 + (a < 0 ? 0.8 : -0.9) + (g - 0.5)); }
  /* the robe */
  if (up < 116) { const half = 44 + (116 - up) * 0.2 - (up > 100 ? (up - 100) * 1.1 : 0); if (ab > half) return null; const fold = Math.sin((a + noise(1, up, 40, 172) * 12) * 0.36 * (1 - up * 0.001)); return ab > half - 1.6 ? VOID : tone(1.9 + fold * 1.1 + (a < 0 ? 0.5 : -0.7) + (g - 0.5) * 0.8 - (up < 30 ? 0.5 : 0)); }
  return null;
}

/** The whole paint: { width, height, data }. */
export function paintVaults() {
  const { mask: hewn } = rockMask(ROWS, (c) => c === '#', { soft: 2, stray: 0.1, seed: 11 }), { mask: rough } = rockMask(ROWS, (c) => c === '#', { soft: 9, stray: 0.5, seed: 12 }), { mask: water } = rockMask(ROWS, (c) => c === '~' || c === '=', { soft: 3, stray: 0.16, seed: 13 }), rock = hewn;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) if (px < (py < 15 * T ? 15.7 : 12.7) * T) rock[py * W + px] = rough[py * W + px]; for (let i = 0; i < water.length; i++) if (rock[i]) water[i] = 0;
  const f = faces(rock, W, H), deep = farFrom(rock, W, H, 0), toRock = farFrom(rock, W, H, 1), bank = farFrom(water, W, H, 0), data = Buffer.alloc(W * H * 4, 255), run = new Uint16Array(W);
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < W && y < H) data.set(rgb(c), (y * W + x) * 4); };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0; let c; run[px] = water[i] ? run[px] + 1 : 0;
    if (rock[i]) {
      const rise = f.rise[i], foot = py + rise, room = rise ? roomAt(px, foot) : '', pillar = f.deep[i] < 40, tall = !rise ? 0 : pillar ? 24 : Math.min(room === 'flood' ? 112 : room === 'yard' || room === 'cut' ? 84 : 92, f.deep[i] - 6); c = null;
      if (rise && room === 'yard' && foot < 23 * T) c = hoist(px, rise); if (!c) c = tall && rise <= tall ? (rise < 2 ? VOID : pillar ? (room === 'bone' ? boneWall(px, rise + 5, 40, 101) : rise > 20 ? '#8a867d' : blocks(px, rise, 16, 10, 181)) : wallAt(px, rise, tall, foot)) : pillar && rise ? (rise > 31 || rise < 26 ? '#6a6865' : '#4f4e52') : hillAt(px, py, tall ? Math.min(deep[i], rise - tall) : deep[i]);
    } else if (water[i]) c = waterAt(px, py, bank[i], run[px]);
    else {
      const room = roomAt(px, py), foot = toRock[i], blot = noise(px, py, 15, 14);
      c = room === 'cut' || room === 'yard' ? yardAt(px, py, room) : room === 'keepers' ? graveAt(px, py, 191, 0.85, 34) : room === 'flood' ? graveAt(px, py, 201, 0.16, 36) : room === 'bone' ? wheelAt(px, py) || graveAt(px, py, 211, 0.1, 30) : graveAt(px, py, 221, 0.6 - quiet * 0.2);
      if (room === 'flood') { const pool = noise(px, py, 58, 202) * 0.8 + noise(px, py, 12, 203) * 0.26; if (pool > 0.62) c = pool < 0.635 ? '#4f7a80' : noise(px * 0.5, py * 2, 9, 204) > 0.7 ? '#4f7a80' : c === VOID ? '#17141a' : '#2e4a52'; else if (noise(px, py, 30, 205) > 0.68 && (c === VOID || c === '#17141a')) c = '#1f3322'; }
      if (room === 'keepers') { const x = px - 34.4 * T, y = (py - 37.3 * T) / 0.8, r = Math.hypot(x, y); if ((r > 118 && r < 122) || (r > 138 && r < 141)) c = '#7a4f26'; else if (r >= 122 && r <= 138) { const t = (Math.atan2(y, x) + Math.PI) * 130, n = Math.floor(t / 6), up = r - 126; c = up > 0 && up < 8 && hash2(n, Math.floor(up / 2.4), 192) > 0.42 && mod(t, 6) < 4.4 && hash2(n, 9, 192) > 0.14 ? '#a8743a' : '#17141a'; } }
      if (room === 'yard') { const d = Math.hypot((px - 8.4 * T + (py - 22 * T) * 0.1) / 48, (py - 23.4 * T) / 66) + (blot - 0.5) * 0.2; if (d < 1 && py > 21.4 * T) c = { '#17141a': '#1a2c44', '#2a1c14': '#3a3a3e', '#3d2a1d': '#4a4d54', '#553a26': '#5c6c7a', '#231d1f': '#1a2c44', '#8a867d': '#c4ccd2', '#6a6865': '#8a9aa8', '#4f4e52': '#8a9aa8', '#3a3a3e': '#5c6c7a' }[c] || c; }
      c = waxAt(px, py) || c;
      if (foot < 2) c = VOID; else if (foot < 5 + blot * 5) c = dim(c, 2); else if (foot < 11 + blot * 8) c = dim(c);
    }
    data.set(rgb(c), i * 4);
  }
  for (let up = 0; up < 176; up++) for (let a = -78; a <= 78; a++) { const c = keeperAt(a, up), x = Math.round(KEEPER[0] + a), y = Math.round(KEEPER[1] - up); if (c && cell(x, y) === '~') put(x, y, c); }
  for (let a = -76; a <= 76; a++) for (let b = 1; b < 12; b++) { const x = KEEPER[0] + a, y = KEEPER[1] + b; if (cell(x, y) === '~' && noise(x * 0.4, y * 2, 6, 173) > 0.5 + b * 0.02) put(x, y, Math.abs(a) < 26 ? '#7a4f26' : '#2e4a52'); }
  candles((x, y, c) => { x = Math.round(x); y = Math.round(y); if (!rock[y * W + x] || true) put(x, y, c); });
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) twin({ tool: 'vault-ground', place: 'Unmarked Catacombs', set: 'vault', id: 'uc_keeper_fire', of: 'hearth/hearth_fire_grate', kind: 'decal', what: 'the fire in the stone Keeper\'s hands, which somebody still feeds' });
  runPainter({ tool: 'vault-ground', place: 'Unmarked Catacombs', set: 'vault', sheet: 'unmarked_catacombs_ground', paint: paintVaults });
}
