// ════════════════════════════════════════════════════════════════════════
// tools/world-art/inn-ground.mjs — CARTER'S REST'S OWN GROUND (2026-12-27). It was brown rooms in dark grass, with every window boarded.
//
//   the inn      three floors of it over the yard, a lamp in nearly every window, and somebody large going past behind the curtains
//   the yard     cobbles after the rain; the whole front of the inn lies upside down in the puddles
//   the taproom  boards and a red carpet, bottles, and a hearth a carter could have slept in
//   the brewhouse  coppers set in brick with a fire under each
//   the cellar, the stable, the roof  casks to the ceiling; straw and stalls; and slates, with the bedrooms' skylights lit under your feet
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/carters_rest/grid.js) is not touched.
//   node tools/world-art/inn-ground.mjs           writes art/world/morrow/carters_rest_ground.png and the pieces (then build.mjs --set morrow)
//   node tools/world-art/inn-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { farFrom } from './cavework.mjs';
import { T, calmOf, cellAt, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/carters_rest/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS), INDOORS = 'yw=rk';
const calm = calmOf([[28.4, 17.4, 5, 2.4, 'yard'], [8, 11.4, 3.6, 3.4, 'stable'], [17, 28.6, 3.2, 3.4, 'roof'], [49.4, 12.4, 4, 3.6, 'brew'], [28.6, 29.4, 4.4, 3, 'tap'], [40.8, 29.4, 3.2, 3, 'cellar']]);
const DIM = { '#ffd36a': '#a8743a', '#f2a03a': '#7a4f26', '#e6dcbc': '#8a867d', '#dcae86': '#8a6440', '#cfa25c': '#7a4f26', '#c49a5c': '#8a6440', '#a88457': '#6e4c30', '#a8743a': '#4a2e18', '#8a6440': '#553a26', '#7a4f26': '#4a2e18', '#6e4c30': '#3d2a1d', '#553a26': '#3d2a1d', '#4a2e18': '#2a1c14', '#3d2a1d': '#2a1c14', '#2a1c14': '#17141a', '#c8e6e0': '#8a9aa8', '#c4ccd2': '#5c6c7a', '#8a9aa8': '#3a4652', '#5c6c7a': '#3a4652', '#3a4652': '#2c2e33', '#8a867d': '#4f4e52', '#6a6865': '#3a3a3e', '#4f4e52': '#3a3a3e', '#4a4d54': '#2c2e33', '#3a3a3e': '#2c2e33', '#2c2e33': '#17141a', '#231d1f': '#17141a', '#17141a': VOID, '#c23a2a': '#5e1a1f', '#8e1f1f': '#3e1216', '#5e1a1f': '#3e1216', '#3e1216': '#17141a' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };
const mod = (a, n) => ((a % n) + n) % n;

/* ── what the inn is built of ───────────────────────────────────────── */
/** Slates laid in courses: `along` the eave, `up` it, px. `lit` 0 to 1: how much of the moon that slope gets. */
function slates(along, up, lit, seed) {
  const k = Math.floor(up / 8), v = up - k * 8, off = (k & 1) * 7 + hash2(k, 0, seed) * 3, i = Math.floor((along + off) / 14), a = along + off - i * 14, p = hash2(i, k, seed + 1), old = noise(along, up, 46, seed + 2), g = noise(along, up, 4, seed + 3);
  if (p > 0.985) return v < 5 ? '#17141a' : '#2a1c14';
  if (v < 1.1) return lit > 0.5 ? '#17141a' : VOID;
  if (a < 1.1) return lit > 0.5 ? '#2c2e33' : '#17141a';
  if (v < 2.3) return lit > 0.7 ? (p > 0.4 ? '#8a9aa8' : '#5c6c7a') : lit > 0.4 ? '#5c6c7a' : '#3a4652';
  if (old > 0.68 && g > 0.5) return lit > 0.5 ? '#2e4a52' : '#1f3322';
  if (p > 0.9 && v > 3 && v < 5 && a > 3 && a < 10) return lit > 0.6 ? '#8a9aa8' : '#3a4652';   // wet, and the moon on it
  return lit > 0.7 ? (p > 0.6 ? '#4a4d54' : p > 0.24 ? '#3a4652' : '#3a3a3e') : lit > 0.4 ? (p > 0.6 ? '#3a4652' : p > 0.24 ? '#3a3a3e' : '#2c2e33') : p > 0.55 ? '#2c2e33' : '#231d1f';
}
/** Rough stone laid in a wall. */
function rubble(px, up, seed, warm = 0) {
  const s = stone(px, up * 1.1 + 900, 17, 11, seed, 4), p = hash2(s.id, 1, seed + 1);
  if (s.edge < 1) return '#17141a';
  return s.edge < 2.4 && s.lit ? (warm > 0.5 ? '#8a6440' : '#6a6865') : warm > 0.7 ? (p > 0.5 ? '#6e4c30' : '#553a26') : p > 0.66 ? '#4f4e52' : p > 0.2 ? '#3a3a3e' : '#2c2e33';
}
/** A window `w` px wide and `h` high at its own middle foot, lead across it; somebody may be going past. */
function window(a, h0, w, h, n, { dark = 0.16, arch = false } = {}) {
  const b = Math.abs(a), half = w / 2, top = arch ? h - half : h, inside = h0 >= 0 && (h0 < top ? b < half : arch && Math.hypot(b, h0 - top) < half), out = h0 >= -3 && (h0 < top ? b < half + 3 : arch ? Math.hypot(b, h0 - top) < half + 3 : h0 < h + 3 && b < half + 3);
  if (!inside) return out ? (h0 < 0 ? (h0 > -1.4 ? '#8a867d' : '#3d2a1d') : a < 0 ? '#6e4c30' : '#3d2a1d') : null;
  if (hash2(n, 1, 201) < dark) return mod(h0 + a * 0.5 + hash2(n, 2, 201) * 9, 10) < 5 ? (mod(h0 + a * 0.5 + hash2(n, 2, 201) * 9, 10) < 1 ? '#6e4c30' : '#3d2a1d') : '#17141a';   // boarded up
  if (b < 1 || mod(h0, 9) < 1) return '#2a1c14';
  if (mod(a + 40, 7) < 1 && w > 18) return '#7a4f26';
  if (w > 20 && hash2(n, 3, 201) > 0.66) {   // a troll, on the way to the bar
    const s = hash2(n, 4, 201) > 0.5 ? 1 : -1, x = a * s + 1, head = Math.hypot(x - 3, (h0 - h * 0.62) * 0.9) < w * 0.17, back = Math.hypot(x * 0.8, h0 - h * 0.28) < w * 0.33, ear = Math.abs(x + 1) < 2.4 && Math.abs(h0 - h * 0.7) < 1.4;
    if (head || back || ear) return '#4a2e18';
  }
  const near = 1 - h0 / h + (hash2(n, 5, 201) - 0.5) * 0.3, g = noise(a + n * 9, h0, 6, 202); return near > 0.62 ? '#ffd36a' : near > 0.3 ? (g > 0.4 ? '#ffd36a' : '#f2a03a') : g > 0.66 ? '#ffd36a' : '#f2a03a';
}
/** A timbered wall: `u` px along, `v` px over its sill, a bay every 64, posts and braces, plaster between. */
function timbered(u, v, tall, seed) {
  const bay = Math.floor(u / 64), a = u - bay * 64 - 32, b = Math.abs(a), g = noise(u, v, 5, seed), wood = (e) => (e < 1 ? '#6e4c30' : e < 5 ? '#3d2a1d' : '#2a1c14');
  if (b > 28.5) return wood(a > 0 ? a - 28.5 : a + 34);
  if (v < 5 || v > tall - 5) return wood(v < 5 ? 5 - v : tall - v);
  const brace = Math.abs((b - 28) + (hash2(bay, 1, seed) > 0.5 ? v : tall - v) * 0.62); if (brace < 3.4 && b > 12) return brace < 1 ? '#553a26' : '#2a1c14';
  const wet = noise(u * 1.4, v * 0.24, 9, seed + 1) + v / tall * 0.3; return wet > 0.9 ? '#3a3a3e' : g > 0.72 ? '#8a867d' : wet > 0.62 ? '#4f4e52' : '#6a6865';
}

/* ── the inn over the yard ──────────────────────────────────────────── */
const FRONT = { x: 16 * T, foot: 14 * T, wide: 26 * T, eave: 126, ridge: 236 };
/** The front of it: `u` px from its west end, `up` px over the cobbles. */
function frontAt(u, up) {
  const { wide, eave, ridge } = FRONT; if (u < 0 || u >= wide || up < 0) return null;
  const mid = Math.abs(u - wide / 2 + 0.5), bay = Math.floor(u / 64), a = u - bay * 64 - 32;
  if (up > ridge + 6) {   // the stacks
    for (const [x, w, h] of [[118, 34, 62], [416, 46, 78], [716, 34, 58]]) { const c = u - x, t = up - ridge, half = w / 2 + (t > h - 9 ? 4 : t > h - 13 ? 2 : 0); if (Math.abs(c) < half && t < h) { const row = Math.floor(t / 5), i = Math.floor((c + 60 + (row & 1) * 5) / 10); return t > h - 2 ? '#8a9aa8' : mod(t, 5) < 1 || mod(c + 60 + (row & 1) * 5, 10) < 1 ? '#17141a' : c < -half * 0.3 ? (hash2(i, row, 211) > 0.5 ? '#8a6440' : '#6e4c30') : c < half * 0.4 ? (hash2(i, row, 211) > 0.5 ? '#553a26' : '#5e1a1f') : '#3d2a1d'; } }
    return null;
  }
  /* the porch: two posts, a small roof of its own, the double door open under it */
  if (mid < 58 && up < 92) {
    if (up > 66) { const slope = 58 - (up - 66) * 1.5; if (mid < slope) return up < 69 ? '#2a1c14' : mid > slope - 2.4 ? '#8a6440' : slates(u, up - 66, u < wide / 2 ? 0.8 : 0.5, 212); }
    else if (mid > 44 && mid < 51) return mid < 46 ? '#6e4c30' : up < 5 ? '#4f4e52' : '#3d2a1d';
    else if (mid < 26) { if (up < 48 || Math.hypot(mid, up - 34) < 26) { const f = noise(u, up, 9, 213); return mid > 23.4 ? '#6e4c30' : mid > 14 && up < 46 ? (mod(mid, 5) < 1 ? '#2a1c14' : '#553a26') : up < 8 ? '#ffd36a' : f + up / 90 > 0.94 ? '#a8743a' : up < 30 ? '#f2a03a' : '#cfa25c'; } }
    if (up <= 66) return up > 60 ? '#2a1c14' : mid > 26 && up > 12 ? (up < 40 ? '#553a26' : '#3d2a1d') : mid > 26 ? rubble(u, up, 214, 1) : '#3d2a1d';
  }
  if (up < 12) return up < 1.4 ? VOID : rubble(u, up, 215);
  if (up < 64) { const w = window(a, up - 24, 28, 30, bay * 3 + 1); return w || timbered(u, up - 12, 52, 216); }
  if (up < 72) { const n = mod(u, 16); return up < 67 ? (n < 6 ? '#3d2a1d' : '#17141a') : up > 70.6 ? '#8a6440' : n < 1 ? '#2a1c14' : '#553a26'; }
  if (up < eave) { const h = mod(u, 32) - 16, w = window(h, up - 86, 14, 28, Math.floor(u / 32) * 5 + 2, { dark: 0.12 }); return w || timbered(u, up - 72, eave - 72, 217); }
  if (up < eave + 4) return up < eave + 1 ? VOID : up > eave + 2.8 ? '#8a9aa8' : '#2c2e33';
  if (u < 11 || u > wide - 12) return mod(up, 13) < 1.2 ? '#17141a' : u < 3 || (u > wide - 12 && u < wide - 9) ? '#8a867d' : '#4f4e52';   // the coped gables
  /* the dormers */
  for (const x of [208, 416, 624]) {
    const c = u - x, b = Math.abs(c), v = up - eave - 22; if (v < 0 || v > 62 || b > 40) continue;
    if (v < 34 && b < 24) return window(c, v - 5, 22, 25, x, { dark: 0, arch: true }) || (b > 20 ? (c < 0 ? '#6e4c30' : '#2a1c14') : v < 3 ? '#8a867d' : noise(u, up, 5, 218) > 0.6 ? '#8a867d' : '#6a6865');
    const line = 32 - (v - 30) * 1.04; if (v > 28 && b < line) return b > line - 3 ? (c < 0 ? '#c4ccd2' : '#5c6c7a') : b > line - 6 ? '#2a1c14' : v < 36 && b < 22 ? '#6a6865' : slates(u, up, c < 0 ? 0.9 : 0.3, 219);
    if (c > 0 && b < 30 && v < 34) return '#17141a';
  }
  /* where the trolls have had the slates off to throw, and the light comes up between the laths */
  for (const [x, y, r] of [[96, 196, 26], [532, 172, 22], [758, 206, 22]]) { const d = Math.hypot((u - x) * 0.8, up - y) + (noise(u, up, 9, 220) - 0.5) * 16; if (d < r) return mod(up, 8) < 2.4 ? '#6e4c30' : mod(u, 30) < 4 ? '#3d2a1d' : d > r - 3 ? '#17141a' : d < r * 0.6 ? '#f2a03a' : '#a8743a'; }
  if (up > ridge) return mod(u, 18) < 1 ? '#2c2e33' : up > ridge + 4 ? '#c4ccd2' : '#5c6c7a';
  return slates(u, up - eave, 0.84, 221);
}
/** The same in a puddle: `down` px below the wall, the other way up and darker. */
const inWater = (px, down) => { const c = frontAt(px - FRONT.x + (hash2(0, down >> 1, 231) > 0.7 ? (hash2(1, down >> 1, 231) > 0.5 ? 1 : -1) : 0), down * 1.15); return c ? dim(c) : hash2(px >> 1, down >> 1, 232) > 0.992 ? '#8a9aa8' : noise(px * 0.4, down * 1.8, 11, 233) > 0.64 ? '#1a2c44' : '#17141a'; };

/* ── the low fronts: the road's side, the stable's, the brewhouse's ─── */
/** `u` px along (a post in the middle of every other tile, to hang a torch on), `up` px over the ground: stone to the sill, timber over it, a window every other bay. */
function lowFront(u, up, seed) {
  const bay = Math.floor(u / 64), a = u - bay * 64 - 32;
  if (up < 1.4) return VOID; if (up > 47) return up > 49.4 ? '#8a9aa8' : '#17141a';
  return window(a, up - 15, 26, 24, bay * 7 + seed) || (up < 14 ? rubble(u, up, seed + 1) : timbered(u, up - 13, 35, seed + 2));
}

/* ── the rooms' far walls ───────────────────────────────────────────── */
const BRICK = (u, up, warm) => { const k = Math.floor(up / 6), i = Math.floor((u + (k & 1) * 6) / 12), p = hash2(i, k, 241); return mod(up, 6) < 1 || mod(u + (k & 1) * 6, 12) < 1 ? '#17141a' : warm > 0.7 ? (p > 0.5 ? '#a8743a' : '#8a6440') : warm > 0.4 ? (p > 0.5 ? '#6e4c30' : '#8e1f1f') : p > 0.6 ? '#553a26' : '#5e1a1f'; };
const FIRE = (a, h, tall, half, seed) => { const f = noise(a * 1.1, h * 0.5, 8, seed) * 0.8 + (1 - h / tall) * 0.8 - Math.abs(a) / half * 0.42; return f > 0.84 ? '#ffd36a' : f > 0.62 ? '#f2a03a' : f > 0.46 ? '#c23a2a' : f > 0.32 ? '#5e1a1f' : '#17141a'; };
const cask = (a, b, r, n) => { const d = Math.hypot(a, b); if (d > r) return null; if (d > r - 1.2) return '#17141a'; if (d > r - 3.4) return a + b < 0 ? '#6e727a' : '#2c2e33'; if (Math.abs(a) < 1.4 && Math.abs(b + r * 0.4) < 2) return '#cfa25c'; const s = mod(a + 40 + hash2(n, 1, 242) * 5, 6); return s < 1 ? '#2a1c14' : a + b < -r * 0.3 ? '#8a6440' : d < r * 0.5 && hash2(n, 2, 242) > 0.8 ? '#5e1a1f' : '#6e4c30'; };
const panels = (u, up) => { const p = mod(u, 22); return p < 1 ? '#17141a' : p < 2.4 ? '#6e4c30' : up < 9 ? (up > 7.6 ? '#6e4c30' : '#3d2a1d') : noise(u * 1.6, up * 0.2, 5, 243) > 0.62 ? '#3d2a1d' : '#553a26'; };
/** The taproom's: a hearth in the middle of it, bottles either side. */
function hearthWall(u, up) {
  const a = u - 144, b = Math.abs(a);
  if (b < 62) {
    if (up > 58) return up > 66 ? (b < 40 ? BRICK(u, up, 0.5 - b / 200) : null) : up > 63 ? '#a88457' : up < 60 ? '#2a1c14' : '#6e4c30';   // the mantel
    const open = up < 34 ? b < 40 : Math.hypot(b, (up - 34) * 1.7) < 40; if (!open) return b > 58 ? '#17141a' : BRICK(u, up, 0.9 - (b - 40) / 26);
    if (b > 37 || (up > 34 && Math.hypot(b, (up - 34) * 1.7) > 37)) return '#a8743a';
    if (up < 12 && b < 30) { const l = mod(a + up * 0.7, 21); if (Math.hypot(l - 10, up - 6) < 6) return up > 9 ? '#f2a03a' : l < 9 ? '#c23a2a' : '#2a1c14'; }
    if (Math.abs(up - 6) < 1.4 && b < 34) return '#2c2e33';
    return FIRE(a, up, 54, 36, 251);
  }
  if (up > 28 && up < 62) {   // the shelves
    const k = Math.floor((up - 28) / 17), h = up - 28 - k * 17; if (h < 2.4) return h > 1.4 ? '#a88457' : '#553a26';
    const i = Math.floor(u / 8), x = u - i * 8 - 4, p = hash2(i, k, 252), tall = 7 + p * 6; if (p > 0.16) { const w = h < tall * 0.6 + 2 ? 2.6 : 1; if (Math.abs(x) < w && h < tall + 2.4) return Math.abs(x + 1) < 0.9 && h < 8 ? '#c8e6e0' : p > 0.76 ? '#8e1f1f' : p > 0.5 ? '#3d6234' : p > 0.3 ? '#a8743a' : '#2e4a52'; }
    return '#2a1c14';
  }
  return up > 66 ? '#2a1c14' : panels(u, up);
}
/** The brewhouse's: three coppers set in brick. */
function copperWall(u, up) {
  const n = Math.floor(u / 117), a = u - n * 117 - 58, b = Math.abs(a);
  if (up < 30 && b < 46) { if ((up < 14 ? b < 13 : Math.hypot(b, up - 14) < 13)) return b > 11.4 ? '#2c2e33' : FIRE(a, up, 28, 12, 253 + n); return BRICK(u, up, Math.max(0, 1.1 - Math.hypot(b, up - 10) / 30)); }
  const belly = up < 60 ? 38 * Math.sqrt(Math.max(0, 1 - ((up - 40) / 24) ** 2)) : 11 - (up - 60) * 0.5; if (up >= 30 && up < 72 && b < belly) { const e = belly - b; return e < 1.2 ? '#17141a' : mod(up, 13) < 1 ? '#4a2e18' : a < -belly * 0.4 && a > -belly * 0.58 ? '#e6dcbc' : a < -belly * 0.2 ? '#cfa25c' : a < belly * 0.34 ? '#a8743a' : a < belly * 0.7 ? '#7a4f26' : '#4a2e18'; }
  if (up > 62 && up < 67) return up > 65.6 ? '#cfa25c' : up < 63 ? '#4a2e18' : '#a8743a';   // the pipe along
  return rubble(u, up, 254, up < 40 ? Math.max(0, 0.9 - (b - 40) / 20) : 0);
}
/** The cellar's: casks, two high, under a low arch. */
function caskWall(u, up) { const k = up < 30 ? 0 : 1, i = Math.floor((u + k * 15) / 30), c = cask(u + k * 15 - i * 30 - 15, up - (k ? 43 : 15), 14.4, i * 3 + k); return c || (up < 58 ? '#17141a' : rubble(u, up, 255)); }
/** The stable's: stalls, a rack of hay over each. */
function stallWall(u, up) {
  const n = Math.floor(u / 64), a = u - n * 64; if (a < 7) return a < 1 || a > 6 ? '#17141a' : a < 2.6 ? '#8a6440' : '#553a26';
  if (up > 56) return up < 58 ? '#2a1c14' : mod(up, 7) < 1 ? '#17141a' : '#3d2a1d';
  if (up > 26 && up < 48) { const hay = noise(u * 1.8, up * 0.8, 3, 256); if (mod(a, 9) < 1.4) return '#6e4c30'; return up > 44 - noise(u, 1, 9, 257) * 6 ? '#2a1c14' : hay > 0.62 ? '#c49a5c' : hay > 0.36 ? '#8a6440' : '#553a26'; }
  if (up < 24 && up > 20) return up > 22.6 ? '#8a6440' : '#3d2a1d';
  return mod(u, 13) < 1 ? '#17141a' : noise(u, up * 0.2, 5, 258) > 0.6 ? '#3d2a1d' : '#2a1c14';
}
/** The chimney that comes up through the roof they walk on. */
function stackWall(u, up) { return up > 60 ? '#8a9aa8' : up > 54 ? BRICK(u, up, 0.5) : u % 48 < 40 ? BRICK(u, up, up < 14 ? 0 : 0.2) : '#17141a'; }

/* ── the floors ─────────────────────────────────────────────────────── */
/** Cobbles after rain. `pool`: how deep the water stands. */
function cobbles(px, py, seed, sw = 14, sh = 11) {
  const s = stone(px, py, sw, sh, seed, 4), p = hash2(s.id, 1, seed + 1);
  return s.edge < 1.1 ? '#17141a' : s.edge < 2.5 ? (s.lit ? (p > 0.5 ? '#5c6c7a' : '#4a4d54') : '#231d1f') : p > 0.7 ? '#3a4652' : p > 0.3 ? '#3a3a3e' : '#2c2e33';
}
function yardAt(px, py, quiet) {
  const down = py - FRONT.foot, deep = noise(px, py * 1.5, 74, 261) + (noise(px, py, 16, 262) - 0.5) * 0.18 - quiet * 0.1, in0 = down >= 0 && px >= FRONT.x && px < FRONT.x + FRONT.wide && py < 22 * T, line = 0.6;
  if (in0 && deep > line) return deep < line + 0.014 ? '#5c6c7a' : inWater(px, down);
  /* the windows' light, laid out over the stones */
  let c = cobbles(px, py, 263); if (in0 && down < 76) { const a = mod(px - FRONT.x, 64) - 32, dark = hash2(Math.floor((px - FRONT.x) / 64) * 3 + 1, 1, 201) < 0.16, door = Math.abs(px - FRONT.x - FRONT.wide / 2) < 22 + down * 0.3; if ((door && down < 74) || (!dark && Math.abs(a) < 11 + down * 0.14 && down > 8 && down < 46 + noise(px, 1, 7, 264) * 14)) c = { '#5c6c7a': '#c49a5c', '#4a4d54': '#a88457', '#3a4652': '#6e4c30', '#3a3a3e': '#553a26', '#2c2e33': '#3d2a1d', '#231d1f': '#2a1c14' }[c] || c; }
  if (cell(px, py) === 'p') { const s = stone(px, py, 26, 17, 265, 5); c = s.edge < 1.1 ? '#17141a' : s.edge < 2.6 && s.lit ? '#6a6865' : hash2(s.id, 1, 266) > 0.5 ? '#4f4e52' : '#3a3a3e'; }
  return c;
}
function roadAt(px, py) {
  const y = py - 37 * T, sway = (noise(px, 1, 150, 271) - 0.5) * 22, rut = Math.min(Math.abs(y - 44 - sway), Math.abs(y - 86 + sway * 0.6)), g = noise(px, py, 5, 272), wet = noise(px, py * 2, 60, 273), lamp = Math.floor((px + 16) / 64), glow = y < 62 && Math.abs(mod(px + 16, 64) - 32) < 13 + y * 0.1 && px > 11 * T && px < 47 * T && hash2(lamp * 7 + 301, 1, 201) >= 0.16;
  if (rut < 1 + wet * 13) { const e = 1 + wet * 13 - rut; return e < 1.4 ? '#553a26' : wet > 0.56 ? (glow || (hash2(px >> 3, py >> 1, 274) > 0.9 && px > 11 * T && px < 47 * T) ? '#a8743a' : noise(px * 0.3, py * 2, 9, 275) > 0.62 ? '#2b4a6a' : '#1a2c44') : g > 0.6 ? '#2a1c14' : '#17141a'; }
  const s = stone(px, py, 19, 13, 276, 6), p = hash2(s.id, 1, 277);
  if (p > 0.72) return s.edge < 1.2 ? '#17141a' : s.edge < 2.8 && s.lit ? (glow ? '#c49a5c' : '#6a6865') : glow ? '#6e4c30' : p > 0.86 ? '#4f4e52' : '#3a3a3e';
  return glow && g > 0.3 ? '#6e4c30' : g > 0.7 ? '#553a26' : g > 0.3 ? '#3d2a1d' : '#2a1c14';
}
/** Boards, and down the middle of them the red carpet to the hearth. */
function boardsAt(px, py, quiet) {
  const k = Math.floor(py / 11), v = py - k * 11, off = hash2(k, 1, 281) * 90, i = Math.floor((px + off) / 90), p = hash2(i, k, 282), grain = noise(px * 0.14, py * 1.5, 3, 283), heat = Math.hypot((px - 880) * 0.8, py - 800) + noise(px, py, 14, 284) * 24;
  let c = v < 1 || mod(px + off, 90) < 1 ? '#17141a' : mod(px + off, 90) < 4 && v > 4 && v < 7 ? '#17141a' : v < 2.4 ? '#553a26' : grain > 0.72 ? '#2a1c14' : p > 0.7 ? '#4a2e18' : '#3d2a1d';
  const x = px - 27 * T, wide = 3 * T; if (py > 25.5 * T && py < 33.4 * T && x >= 0 && x < wide) {
    const e = Math.min(x, wide - 1 - x, py - 25.5 * T, 33.4 * T - py), f = Math.min(x, wide - 1 - x); if (e < 2) return hash2(px >> 1, py >> 1, 285) > 0.4 ? '#7a4f26' : c;
    if (f > 6 && f < 9) return '#7a4f26'; const m = Math.abs(mod(py, 44) - 22) + Math.abs(x - wide / 2 + 0.5); if (Math.abs(m - 17) < 1.6) return '#7a4f26'; if (m < 5) return '#8a6440';
    c = m < 16 ? '#3e1216' : noise(px, py, 4, 286) > 0.7 ? '#3e1216' : '#5e1a1f'; if (noise(px, py, 26, 287) > 0.76) c = '#3e1216';
  }
  if (heat < 118 && py > 25 * T) c = { '#3d2a1d': heat < 74 ? '#8a6440' : '#6e4c30', '#4a2e18': heat < 74 ? '#8a6440' : '#6e4c30', '#553a26': heat < 74 ? '#c49a5c' : '#8a6440', '#2a1c14': '#553a26', '#5e1a1f': heat < 74 ? '#c23a2a' : '#8e1f1f', '#3e1216': '#8e1f1f', '#7a4f26': '#cfa25c', '#8a6440': '#ffd36a' }[c] || c;
  return c;
}
/** Brick on edge, laid in zigzags, and the drain across it. */
function brewAt(px, py, quiet) {
  const u = px + py, v = px - py + 4000, k = Math.floor(px / 16), a = mod(k & 1 ? u : v, 9), run = mod((k & 1 ? v : u), 32), g = noise(px, py, 5, 291), p = hash2(Math.floor((k & 1 ? u : v) / 9), k, 292), drain = Math.abs(px - 51.5 * T - (noise(1, py, 60, 293) - 0.5) * 10), wet = noise(px, py, 50, 294);
  if (drain < 7) return drain < 4.6 ? (noise(px * 2, py * 0.3, 7, 295) > 0.64 ? '#a8743a' : '#4a2e18') : '#17141a';
  if (a < 1.1 || mod(px, 16) < 1) return '#17141a';
  if (wet > 0.7 && quiet < 0.5) return wet > 0.72 ? (g > 0.7 ? '#7a4f26' : '#4a2e18') : '#8a6440';
  return a < 2.3 ? (p > 0.5 ? '#6e4c30' : '#553a26') : p > 0.7 ? '#4a2e18' : p > 0.3 ? '#5e1a1f' : g > 0.5 ? '#3e1216' : '#3d2a1d';
}
function cellarAt(px, py, quiet) {
  const s = stone(px, py, 31, 23, 301, 5), p = hash2(s.id, 1, 302), g = noise(px, py, 5, 303), ale = noise(px, py * 1.3, 58, 304) - quiet * 0.12;
  if (ale > 0.66) return ale < 0.672 ? '#c49a5c' : noise(px * 0.4, py * 1.8, 8, 305) > 0.66 ? '#7a4f26' : '#4a2e18';
  return s.edge < 1.2 ? '#17141a' : s.edge < 2.8 ? (s.lit ? '#6a6865' : '#231d1f') : p > 0.66 ? (g > 0.8 ? '#4f4e52' : '#3a3a3e') : p > 0.26 ? (g > 0.4 ? '#3a3a3e' : '#2c2e33') : '#2c2e33';
}
function strawAt(px, py, quiet) {
  const g = noise(px, py, 5, 311), thick = noise(px, py, 44, 312) - quiet * 0.14; let c = g > 0.66 ? '#4a2e18' : g > 0.3 ? '#3d2a1d' : '#2a1c14';
  for (let k = 0; k < 3; k++) { const gx = Math.floor((px + k * 5) / 13), gy = Math.floor((py + k * 7) / 9), p = hash2(gx, gy, 313 + k); if (p > 0.3 + thick * 1.1) continue; const a = (hash2(gx, gy, 316 + k) - 0.5) * 2.4, x = px + k * 5 - gx * 13 - 6, y = py + k * 7 - gy * 9 - 4; if (Math.abs(y - a * x * 0.6) < 0.8 && Math.abs(x) < 6) c = p > 0.24 ? '#6e4c30' : p > 0.1 ? '#8a6440' : '#a88457'; }
  return c;
}
/** The roof they walk on: great slates, and the skylights over the bedrooms. */
const SKYLIGHTS = [[14, 25], [18.6, 25], [13.4, 32], [19, 32]];
function roofAt(px, py, quiet) {
  for (const [x, y] of SKYLIGHTS) { const a = px - x * T, b = py - y * T, w = 40, h = 28; if (a > -3 && b > -3 && a < w + 3 && b < h + 3) return a < 0 || b < 0 ? '#8a9aa8' : a >= w || b >= h ? '#17141a' : mod(a, 20) < 1.4 || mod(b, 14) < 1.4 ? '#2a1c14' : mod(a, 20) - mod(b, 14) > 8 ? '#ffd36a' : '#f2a03a'; }
  const up = 34 * T - py, k = Math.floor(up / 17), v = up - k * 17, off = (k & 1) * 14 + hash2(k, 1, 321) * 6, i = Math.floor((px + off) / 28), a = px + off - i * 28, p = hash2(i, k, 322), g = noise(px, py, 5, 323);
  if (p > 0.94 && quiet < 0.4) return mod(up, 8) < 2.6 ? '#553a26' : '#17141a';
  if (v < 1.2) return VOID; if (a < 1.2) return '#17141a'; if (v < 2.8) return quiet > 0.6 ? '#4a4d54' : '#5c6c7a';
  return p > 0.66 ? (g > 0.76 ? '#4a4d54' : '#3a4652') : p > 0.3 ? '#3a3a3e' : g > 0.5 ? '#2c2e33' : '#3a3a3e';
}
function floorAt(px, py, foot) {
  const q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0, k = cell(px, py), y = py / T;
  let c = k === ':' ? roadAt(px, py) : k === '=' ? boardsAt(px, py, quiet) : k === 'w' ? brewAt(px, py, quiet) : k === 'k' ? cellarAt(px, py, quiet) : k === 'y' ? strawAt(px, py, quiet) : k === 'r' ? roofAt(px, py, quiet) : k === '.' || k === 'n' || k === 'p' ? yardAt(px, py, quiet) : '#3a3a3e';
  if (k === 'n' && y > 19 && px < 11 * T) { const g = noise(px, py, 5, 331); c = g > 0.66 ? '#553a26' : g > 0.3 ? '#3d2a1d' : '#2a1c14'; }
  if ((k === '=' && y < 25) || (k === 'k' && y < 25) || (k === 'r' && y < 24)) c = mod(py, 12) < 2 ? '#6a6865' : mod(py, 12) < 3.4 ? '#17141a' : c;   // steps down in
  return foot < 3 ? dim(c, 2) : foot < 8 + noise(px, py, 9, 332) * 5 ? dim(c) : c;
}

/* ── over the walls ─────────────────────────────────────────────────── */
/* the inn's roofs, in tiles [x, y, x, y], each a hipped roof with rooms cut out of it; the moon stands north-west */
const ROOFS = [[1, 3, 16, 19], [42, 3, 57, 21], [11, 21, 47, 37]];
function moorAt(px, py, far) {
  const d = far + (noise(px, py, 70, 341) - 0.5) * 60; if (d > 118) return VOID;
  const g = noise(px, py, 5, 342), clump = noise(px, py, 30, 343), n = Math.floor(px / 5), y = py + Math.floor(hash2(n, 2, 344) * 15), k = Math.floor(y / 15), blade = y - k * 15 < 3 + hash2(n, k, 346) * 5 && Math.abs(mod(px, 5) - 2) < 0.8 && hash2(n, k, 345) > 0.6;
  if (d > 84) return g > 0.7 ? '#16241a' : VOID;
  if (blade) return clump > 0.62 ? (g > 0.5 ? '#8e1f1f' : '#5e1a1f') : d < 44 && g > 0.4 ? '#2c4a2c' : '#1f3322';
  return clump > 0.62 ? (g > 0.5 ? '#3e1216' : '#17141a') : g > 0.6 ? '#1f3322' : '#16241a';
}
/** A pine on the moor, black against black but for the side the moon has. */
function pine(put, x, foot, tall, n) {
  for (let up = 0; up < 7; up++) for (let u = -2; u <= 2; u++) put(x + u, foot - up, u < 0 ? '#3d2a1d' : '#17141a');
  for (let up = 5; up < tall; up++) { const t = (up - 5) / (tall - 5), tier = 1 - mod(up - 5, 13) / 13, w = (1 - t) * tall * 0.3 * (0.66 + tier * 0.4) + noise(up, n, 3, 347) * 2.4;
    for (let u = -Math.ceil(w); u <= w; u++) { if (Math.abs(u) > w) continue; const g = noise(x + u, up, 4, 348 + n % 7); put(x + u, foot - up, Math.abs(u) > w - 1.2 ? (u < 0 && tier < 0.5 ? '#3d6234' : VOID) : tier > 0.86 ? VOID : u < -w * 0.3 ? (g > 0.5 ? '#2c4a2c' : '#1f3322') : u < w * 0.3 ? (g > 0.6 ? '#1f3322' : '#16241a') : g > 0.6 ? '#16241a' : '#17141a'); } }
}
function massAt(px, py, near) {
  /* a wall's top, seen from over it, round every room */
  const [l, r, u] = near, e = Math.min(l, r, u); if (e < 11) return e < 1.2 ? VOID : e < 3 ? '#8a6440' : e < 8 ? (mod(e === u ? px : py, 40) < 1 ? '#17141a' : '#553a26') : e < 9.4 ? '#3d2a1d' : '#17141a';
  for (const [x0, y0, x1, y1] of ROOFS) {
    const a = px - x0 * T, b = x1 * T - 1 - px, c = py - y0 * T, d = y1 * T - 1 - py; if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    const m = Math.min(a, b, c, d), side = m === c ? 'n' : m === a ? 'w' : m === d ? 's' : 'e', next = [a, b, c, d].sort((p, q) => p - q)[1];
    if (m < 4) return m < 1.4 ? VOID : m < 2.6 ? '#2c2e33' : side === 'n' || side === 'w' ? '#8a9aa8' : '#3a4652';
    if (next - m < 2.4) return side === 'n' || side === 'w' ? '#8a9aa8' : '#5c6c7a';
    return slates(side === 'n' || side === 's' ? px : py, m, { n: 0.9, w: 0.75, s: 0.45, e: 0.2 }[side], 351);
  }
  return null;
}

/** The whole paint: { width, height, data }. */
export function paintInn() {
  const rock = new Uint8Array(W * H), data = Buffer.alloc(W * H * 4, 255); for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) rock[py * W + px] = ROWS[py / T | 0][px / T | 0] === '#' ? 1 : 0;
  const wild = rock.slice(); for (const [x0, y0, x1, y1] of [...ROOFS, [16, 6.4, 42, 14]]) for (let py = y0 * T | 0; py < y1 * T; py++) wild.fill(0, py * W + x0 * T, py * W + x1 * T);
  const toRock = farFrom(rock, W, H, 1), deep = farFrom(wild, W, H, 0), inside = (x, y) => INDOORS.includes(cell(x, y));
  const reach = (px, py, dx, dy) => { for (let k = 1; k < 12; k++) if (!rock[Math.min(H - 1, Math.max(0, py + dy * k)) * W + Math.min(W - 1, Math.max(0, px + dx * k))]) return inside(px + dx * k, py + dy * k) ? k : 99; return 99; };
  const set = (px, py, c) => data.set(rgb(c), (py * W + px) * 4), put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < W && y < H && rock[y * W + x]) set(x, y, c); };
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) { const i = py * W + px; set(px, py, rock[i] ? massAt(px, py, [reach(px, py, -1, 0), reach(px, py, 1, 0), reach(px, py, 0, -1)]) || moorAt(px, py, deep[i]) : floorAt(px, py, toRock[i])); }
  /* the pines, the far ones first, clear of the roofs */
  const pines = []; for (let j = 0; j < H / 34; j++) for (let k = 0; k < W / 40; k++) { const x = Math.round((k + hash2(k, j, 371)) * 40), y = Math.round((j + hash2(k, j, 372)) * 34), i = Math.min(H - 1, y) * W + Math.min(W - 1, x), d = deep[i]; if (wild[i] && d > 26 && d < 240 && hash2(k, j, 373) > (d > 60 ? 0.2 : 0.72)) pines.push([x, y, 52 + hash2(k, j, 374) * 44, k * 13 + j]); }
  for (const [x, y, tall, n] of pines.sort((a, b) => a[1] - b[1])) pine((a, b, c) => { if (a >= 0 && b >= 0 && a < W && b < H && wild[b * W + a]) set(a, b, c); }, x, y, tall, n);
  /* the far walls: [from, to (tiles), the row it stands on, its height, what it is] */
  for (const [x0, x1, row, tall, wall] of [[3, 13, 6, 66, stallWall], [13, 16, 14, 54, (u, up) => rubble(u, up, 361)], [44, 55, 6, 74, copperWall], [42, 44, 14, 54, (u, up) => rubble(u, up, 362, 0.6)], [13, 15, 24, 58, stackWall], [18, 21, 24, 58, stackWall], [23, 32, 25, 78, hearthWall], [37, 39, 25, 66, caskWall], [42, 45, 25, 66, caskWall]])
    for (let up = 0; up < tall + 4; up++) for (let u = 0; u < (x1 - x0) * T; u++) put(x0 * T + u, row * T - 1 - up, up >= tall ? (up > tall + 2.4 ? '#8a6440' : '#2a1c14') : up < 1.4 ? VOID : wall(u, up) || '#2a1c14');
  /* the low fronts */
  for (const [x0, x1, row, seed] of [[1, 16, 19, 101], [42, 57, 21, 201], [11, 23, 37, 301], [37, 47, 37, 301], [23, 28, 36, 401], [30, 37, 36, 501]]) for (let up = 0; up < 51; up++) for (let px = x0 * T; px < x1 * T; px++) put(px, row * T - 1 - up, lowFront(px + 16, up, seed));
  /* and the inn itself over the yard, from the stacks down */
  for (let up = FRONT.ridge + 84; up >= 0; up--) for (let u = 0; u < FRONT.wide; u++) put(FRONT.x + u, FRONT.foot - 1 - up, frontAt(u, up));
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'inn-ground', place: "Carter's Rest", set: 'morrow' };
    twin({ ...mine, id: 'cr_wall_torch', of: 'hold/kh_wall_torch', what: 'the torches by the inn\'s doors, which the trolls have kept lit' });
    twin({ ...mine, id: 'cr_hearth_logs', of: 'char/cw_wood_fire', kind: 'hanging', what: 'what is burning in the taproom\'s hearth' });
  }
  runPainter({ tool: 'inn-ground', place: "Carter's Rest", set: 'morrow', sheet: 'carters_rest_ground', paint: paintInn });
}
