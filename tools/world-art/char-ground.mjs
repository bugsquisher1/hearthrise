// ════════════════════════════════════════════════════════════════════════
// tools/world-art/char-ground.mjs — THE CHARWOOD'S OWN GROUND (2026-12-26). It was a brown wood floor with a gray path over it.
//
//   the wood     every tree of it charcoal and still standing: black trunks broken off at the top, split down the bark, and red in the splits where the fire never went out
//   the smoke    what comes off the clamps, too heavy to rise: it lies in the two valleys like a river
//   the floors   charcoal, trodden to grit; the round hearths the colliers built their mounds on, each inside its bank of turf; white ash blown up against the wood
//   the roots    the fire goes on under the ground too, and shows where the ground has cracked
//   the cords    the wood by the way in was cut before it burned, and stacked
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/charwood/grid.js) is not touched.
//   node tools/world-art/char-ground.mjs           writes art/world/char/charwood_ground.png and the pieces (then build.mjs --set char)
//   node tools/world-art/char-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom } from './cavework.mjs';
import { T, calmOf, lanesOf, keepDry, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/charwood/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;
const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];
const calm = calmOf([[10.4, 31.2, 5.4, 3, 'cords'], [28.4, 30.2, 5, 2.8, 'edge'], [49.4, 29.2, 5, 3, 'stumps'], [29.4, 9.2, 5, 2.8, 'raked'], [48.4, 7.2, 5, 2.8, 'clamp'], [15.2, 8.4, 4.8, 2.4, 'pit']]);
/* the ash path: in from the west, through the wood and up the yard, and off it to each hearth */
const WAY = lanesOf([[[-1, 30.4], [6, 30.4], [12, 31], [20, 31.6], [27, 30.6], [36, 31], [44, 30], [50, 29.6]], [[28.6, 30], [29.2, 25], [29.4, 20], [29.4, 14], [29, 10]], [[29, 9.4], [22, 8.6], [14, 8.4]], [[29.6, 9.6], [38, 9.2], [48, 7.6]]]);
/* the round hearths: middle x, y and half its width, in tiles */
const HEARTHS = [[10.6, 30.8, 4.6], [48.4, 7.4, 4.5], [49, 28.8, 4.3], [28.4, 21.6, 4.6], [16.6, 8.4, 3.3], [28.4, 30.2, 5, 'laid']];   // the last has its first billets down, laid like spokes
const PIT = [11, 5.1];   // the mound Smolder came out of
const DIM = { '#aaa49a': '#8a867d', '#8a867d': '#6a6865', '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#4a4d54': '#3a3a3e', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#2f2723': '#231d1f', '#231d1f': JOINT, '#17141a': VOID, '#8a6440': '#553a26', '#553a26': '#3d2a1d', '#3d2a1d': '#2a1c14', '#2a1c14': JOINT,
  '#ffd36a': '#f2a03a', '#f2a03a': '#c23a2a', '#c23a2a': '#8e1f1f', '#8e1f1f': '#5e1a1f', '#5e1a1f': '#3e1216', '#3e1216': JOINT };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };
/** How hot a crack is, 0-1, as a color. */
const glow = (v) => (v > 0.86 ? '#ffd36a' : v > 0.62 ? '#f2a03a' : v > 0.38 ? '#c23a2a' : v > 0.18 ? '#8e1f1f' : v > 0.04 ? '#3e1216' : null);

/* ── the floors ─────────────────────────────────────────────────────── */
/** Charcoal underfoot: lumps of it out at the sides, trodden to grit in the middle. */
function gritAt(px, py, quiet, seed) {
  const s = stone(px, py, 10, 7, seed, 4), p = hash2(s.id, 1, seed + 1), g = noise(px, py, 5, seed + 2), tone = noise(px, py, 74, seed + 3) + (g - 0.5) * 0.3;
  if (quiet < 0.34 && p > 0.3 + noise(px, py, 50, seed + 4) * 0.9) return s.edge < 1 ? VOID : s.lit && s.edge < 2.6 ? '#4f4e52' : p > 0.86 ? '#3a3a3e' : p > 0.7 ? '#17141a' : '#231d1f';
  if (hash2(px >> 1, py, seed + 5) > 0.95) return quiet > 0.4 ? '#2c2e33' : JOINT;
  return tone > 0.6 ? (g > 0.56 ? '#4a4d54' : '#3a3a3e') : tone < 0.4 ? (g > 0.6 ? '#2c2e33' : '#2f2723') : g > 0.68 && quiet < 0.5 ? '#2c2e33' : '#3a3a3e';
}
/** Ash where it has blown: `much` 0-1, white at its thickest, let through in grains where it thins. */
function ashAt(px, py, much, seed) {
  const v = much - (noise(px, py * 1.4, 21, seed) * 0.6 + noise(px, py, 5, seed + 1) * 0.4), lift = noise(px, py, 9, seed + 2) - noise(px - 3, py - 3, 9, seed + 2);
  return v > 0.26 ? (lift > 0.1 ? '#aaa49a' : lift < -0.12 ? '#6a6865' : '#8a867d') : v > 0.12 ? (lift > 0.06 ? '#8a867d' : '#6a6865') : v > 0 && hash2(px, py, seed + 3) > 0.3 ? '#4f4e52' : null;
}
/** The fire in the roots, showing where the ground split: `much` 0-1. */
function splitAt(px, py, much, seed) {
  const s = stone(px, py, 58, 40, seed, 22), live = much - noise(px, py, 48, seed + 5) * 0.8 - s.edge / 8;
  if (s.edge > 6 || much <= 0) return null;
  return s.edge < 1.6 ? glow(live + 0.34) : s.edge < 3 ? glow(live * 0.7) : live > 0 ? '#3e1216' : null;
}
/** How far a px is from the middle of Smolder's pit, in tiles, its rim ragged. */
const pitAt = (px, py) => Math.hypot(px - PIT[0] * T, (py - PIT[1] * T) * 1.5) / T + (noise(px, py, 18, 74) - 0.5) * 0.5;
/** What is in it: a bed of live coals round the foot of the mound, bright in the middle of it. */
function coalsAt(px, py) {
  const d = pitAt(px, py), s = stone(px, py, 9, 6, 76, 4), p = hash2(s.id, 1, 77), v = 1.2 - d / 2.6 + (noise(px, py, 22, 78) - 0.5) * 0.5;
  if (d > 2.3) return d > 2.42 ? VOID : JOINT;
  return s.edge < 1.2 ? glow(v + 0.24) || '#5e1a1f' : p > 0.62 ? (s.lit ? '#3a3a3e' : JOINT) : s.lit ? glow(v * 0.9) || '#3e1216' : glow(v * 0.55) || JOINT;
}
/** A round hearth under a px: its bank of turf, or the rake's rings in it. Null off them. */
function hearthAt(px, py, quiet) {
  for (const [n, [x, y, r, laid]] of HEARTHS.entries()) {
    const a = px - x * T, b = (py - y * T) * 1.42, d = Math.hypot(a, b) / T + (noise(px, py, 30, 41 + n) - 0.5) * 0.24; if (d > r + 0.2) continue;
    const turn = Math.atan2(b, a), part = (turn / Math.PI + 1) * r * 7, k = Math.floor(part), gone = noise(turn * 40 + 200, n * 30, 26, 45) > 0.6;
    if (d > r - 0.36) {   // turfs, laid like bricks; the carts have gone over some
      if (gone) return null;
      const v = (r + 0.2 - d) / 0.56, p = hash2(k, n, 46); return v < 0.1 || v > 0.92 || part - k < 0.12 ? VOID : v < 0.36 ? (p > 0.5 ? '#6e4c30' : '#553a26') : v < 0.7 ? (p > 0.3 ? '#3d2a1d' : '#553a26') : '#2a1c14';
    }
    if (d > r - 0.62) return JOINT;
    if (laid) {
      const lane = Math.floor((d - 0.9) / 1.12), many = 13 + lane * 9, at = (turn / Math.PI + 1) / 2 * many + hash2(lane, 1, 42) * 3, i = Math.floor(at), v = (at - i) * d * T * 6.283 / many, wide = d * T * 6.283 / many, end = d - 0.9 - lane * 1.12, p = hash2(i, lane, 43), thick = 9 + p * 3;
      if (lane < 0 || p > 0.84 || end > 0.98 + p * 0.1 || Math.abs(v - wide / 2) > thick / 2) return null;
      const u = (v - wide / 2) / thick * 2, up = u * Math.cos(turn) < 0, g = noise(px, py, 4, 44); if (Math.abs(u) > 0.84 || end < 0.05 || end > 0.92) return quiet > 0.6 ? '#231d1f' : VOID;
      return Math.abs(u) > 0.4 ? (up ? (quiet > 0.6 ? '#4f4e52' : '#6a6865') : '#2c2e33') : g > 0.7 ? '#2c2e33' : p > 0.5 ? '#3a3a3e' : '#4a4d54';
    }
    const ring = (d * T) % 11; if (ring < 1.8) return quiet > 0.8 ? '#2c2e33' : '#231d1f';
    if (ring < 3 && noise(px, py, 12, 47) > 0.4) return quiet > 0.8 ? '#3a3a3e' : '#4f4e52';
    const lump = stone(px, py, 11, 8, 48, 4); if (hash2(lump.id, 1, 49) > 0.86) return lump.edge < 1.1 ? VOID : lump.lit ? '#4a4d54' : '#231d1f';
    return null;
  }
  return null;
}
function floorAt(px, py, foot, blot) {
  const x = px / T, y = py / T, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0;
  let c = gritAt(px, py, quiet, 51);
  if (y < 14.5 && x > 22.6 && x < 38.4) {   // raked out in rows to cool: black, and the white between
    const row = (py + Math.sin(px / 31) * 4 + noise(px, py, 30, 61) * 6) % 23; if (row < 5 - quiet * 2.4) c = row < 1 ? VOID : quiet > 0.4 ? (row < 2 ? '#6a6865' : '#4f4e52') : row < 3 ? '#8a867d' : '#6a6865'; else if (row > 21) c = JOINT;
  }
  c = hearthAt(px, py, quiet) || c;
  c = splitAt(px, py, (noise(px, py, 120, 71) * 0.5 + 0.42) * (1 - quiet * 1.7) + (x > 40 && y > 20 ? 0.2 : 0), 72) || c;
  /* round Smolder's mound the ground is splitting open */
  const d = pitAt(px, py); if (d < 10 && y < 13) {
    const s = stone(px, py, 40, 27, 73, 18), live = 1.2 - d / 8.4 - quiet * 0.42, v = s.edge < 1.7 ? glow(live) : s.edge < 3.2 ? glow(live * 0.62) : s.edge < 5 && live > 0.4 ? '#3e1216' : null; if (v) c = v;
    if (d < 2.9 && s.edge > 3.2) c = noise(px, py, 7, 79) > 0.5 ? JOINT : '#231d1f';
  }
  /* the way: ash, with the carts' ruts in it */
  const way = WAY(px, py) + (noise(px, py, 46, 23) - 0.5) * 12;
  if (way < 30) c = ashAt(px, py, (0.86 - way / 40) * (1 - quiet * 0.62) * (0.62 + noise(px, py, 60, 24) * 0.7), 25) || c;
  if (Math.abs(way - 13) < 2.4 && quiet < 0.6) c = Math.abs(way - 13) < 1.2 ? dim(c, 2) : dim(c);
  /* and against the foot of the wood */
  if (quiet < 0.5) c = ashAt(px, py, 0.96 - foot / 42 - quiet - (noise(px, py, 90, 28) > 0.56 ? 0.5 : 0), 27) || c;
  if (foot < 2.4 + blot * 4) c = VOID; else if (foot < 6 + blot * 6) c = dim(c, 2); else if (foot < 12 + blot * 7) c = dim(c);
  return c;
}

/* ── the smoke ──────────────────────────────────────────────────────── */
const billow = (px, py, seed) => Math.sqrt(Math.abs(noise(px, py * 1.9, 84, seed) - 0.5) * 2) * 0.6 + Math.sqrt(Math.abs(noise(px, py * 1.9, 37, seed + 1) - 0.5) * 2) * 0.3 + noise(px, py * 2.2, 9, seed + 2) * 0.1;
function smokeAt(px, py, bank) {
  const run = px + noise(px, py, 110, 81) * 60 + py * 0.5, h = billow(run, py, 82), lift = h - billow(run - 5, py - 7, 82), thick = Math.min(1, (bank + (noise(px, py, 40, 84) - 0.5) * 34) / 60), v = h * 0.44 + lift * 1.1 + thick * 0.5 - 0.2 + (hash2(px, py, 88) - 0.5) * 0.05;
  if (bank < 3) return VOID;
  if (thick < 0.2) { const s = splitAt(px, py, 0.9, 85); return s || (noise(px, py, 5, 86) > 0.6 ? '#231d1f' : JOINT); }
  if (v < 0.24 && noise(px, py, 70, 87) > 0.6) return v > 0.12 ? '#5e1a1f' : '#3e1216';   // red on the belly of it
  return v > 0.72 ? '#8a9aa8' : v > 0.6 ? '#6e727a' : v > 0.48 ? '#5c6c7a' : v > 0.36 ? '#4a4d54' : v > 0.25 ? '#3a4652' : v > 0.14 ? '#2c2e33' : '#231d1f';
}

/* ── the wood ───────────────────────────────────────────────────────── */
/** One burnt trunk stood on its foot (px): `hw` half its width, `tall` how high it broke off, `n` which, `far` how many steps into the dark. */
function trunk(put, x, foot, hw, tall, n, far) {
  const lean = (hash2(n, 1, 91) - 0.5) * 0.16, hot = hash2(n, 2, 91), from = 0.1 + hash2(n, 3, 91) * 0.5;
  for (let up = -2; up <= tall; up++) {
    const mid = up * lean + (noise(n * 47, up, 19, 92) - 0.5) * 5, w = hw * (1.12 - up / Math.max(60, tall) * 0.42) + Math.max(0, 7 - up) * 0.55 * (0.6 + noise(n * 9, 1, 3, 93));
    for (let a = -Math.ceil(w) - 1; a <= w + 1; a++) {
      const edge = w - Math.abs(a), top = tall - noise(a * 1.1 + n * 31, 2, 3, 94) * Math.min(18, tall * 0.4) - Math.abs(a) * 0.3; if (edge < 0 || up > top) continue;
      const t = a / w, s = stone(a + n * 60 + 400, up + n * 13, 6, 9, 95, 3), g = noise(a + n * 20, up, 4, 96), heat = (hot > 0.7 && !far ? 1 : hot > 0.4 ? 0.42 : 0.06) * (1 - Math.abs(up / tall - from) * 1.6) - g * 0.36 - Math.abs(t) * 0.24;
      let c;
      if (edge < 1.1 || up > top - 1.2) c = up > top - 1.2 && t < 0.2 && edge > 1.1 ? '#4f4e52' : VOID;
      else if (s.edge < 1.1) c = glow(heat + 0.06) || VOID;
      else if (s.edge < 2 && heat > 0.42) c = '#8e1f1f';
      else c = t < -0.52 ? (g > 0.5 ? '#6a6865' : '#4f4e52') : t < -0.12 ? (g > 0.62 ? '#4f4e52' : '#3a3a3e') : t < 0.34 ? (g > 0.7 ? '#3a3a3e' : '#2c2e33') : g > 0.6 ? '#231d1f' : JOINT;
      put(Math.round(x + mid + a), foot - up, dim(c, far));
    }
  }
  /* a stub or two of what it had for branches */
  if (tall > 54) for (let k = 0; k < 3; k++) {
    if (hash2(n, 10 + k, 97) < 0.4) continue;
    const at = tall * (0.45 + hash2(n, 20 + k, 97) * 0.4), side = hash2(n, 30 + k, 97) > 0.5 ? 1 : -1, long = 9 + hash2(n, 40 + k, 97) * 16;
    for (let s = 0; s < long; s++) { const r = 2.6 * (1 - s / long) + 0.6, cx = x + at * lean + side * (hw * 0.7 + s), cy = foot - at - s * (0.5 + hash2(n, 50 + k, 97) * 0.7) - Math.sin(s / 4 + k) * 1.4; for (let v = -Math.ceil(r) - 1; v <= r + 1; v++) put(Math.round(cx), Math.round(cy + v), dim(Math.abs(v) > r ? VOID : v < 0 ? '#4f4e52' : '#2c2e33', far)); }
  }
}
/** The ground the wood stands on, `edge` px in from its rim. */
function underWood(px, py, edge) {
  if (edge < 1.4) return VOID;
  const g = noise(px, py, 6, 101), v = 0.9 - edge / 44; if (v > 0) { const c = ashAt(px, py, v, 102); if (c) return dim(c, edge < 4 ? 0 : 1); }
  return splitAt(px, py, 0.96 - edge / 150, 103) || (g > 0.72 ? '#231d1f' : g > 0.4 ? JOINT : VOID);
}
/** The cut wood by the way in, end on: a px of the stack, `up` over its foot. */
function cordAt(px, up, tall, n) {
  const r = 6.4, j = Math.floor(up / 11), i = Math.floor((px + (j & 1) * 6.5) / 13), a = px + (j & 1) * 6.5 - i * 13 - 6.5, b = up - j * 11 - 5.5, size = r - hash2(i, j, 111 + n) * 1.4, d = Math.hypot(a, b), p = hash2(i, j, 112 + n), post = ((px + 4000) % 78);
  if (post < 7) return post < 1 || post > 5.8 ? VOID : post < 3 ? '#8a6440' : post < 4.6 ? '#553a26' : '#3d2a1d';
  if (up > tall - 4) return VOID;
  if (d > size) return VOID;
  if (d > size - 1.4) return a + b * -1 < 0 ? '#553a26' : '#2a1c14';
  if (p > 0.84) return d < 2 ? '#c23a2a' : d < 3.4 ? '#3e1216' : JOINT;   // one that caught
  if (Math.abs(d - 2.6) < 0.5) return '#6e4c30';
  return a - b < -2 ? '#a88457' : p > 0.5 ? '#8a6440' : '#6e4c30';
}

/* the trees still burning at the foot: the tile each one's fire hangs on in the map's row (cw_wood_fire) */
const FIRES = [[14, 4], [18, 6], [25, 3], [36, 6], [46, 2], [51, 3], [50, 22], [54, 24], [24, 18], [34, 18], [18, 28], [39, 28]];
/** The whole paint: { width, height, data }. */
export function paintChar() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 14, stray: 0.7, seed: 81 }), { mask: pool } = rockMask(ROWS, (c) => c === '~', { soft: 14, stray: 0.7, seed: 87 });
  /* the pit is open, wood and all */
  const pit = new Uint8Array(W * H); for (let py = 2 * T; py < 8 * T; py++) for (let px = 7 * T; px < 15 * T; px++) { const i = py * W + px; if (rock[i] && pitAt(px, py) < 2.5) { rock[i] = 0; pit[i] = 1; } }
  for (let i = 0; i < pool.length; i++) if (rock[i]) pool[i] = 0;
  keepDry(ROWS, pool);
  const toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), bank = farFrom(pool, W, H, 0), data = Buffer.alloc(W * H * 4, 255);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px;
    data.set(rgb(pit[i] ? coalsAt(px, py) : pool[i] ? smokeAt(px, py, bank[i]) : rock[i] ? underWood(px, py, deep[i]) : floorAt(px, py, toRock[i], noise(px, py, 15, 17))), i * 4);
  }
  /* how much of the wood stands over each px: a trunk on it may be that tall */
  const room = new Uint16Array(W * H); for (let px = 0; px < W; px++) for (let py = 0, k = 0; py < H; py++) { const i = py * W + px; k = rock[i] ? k + 1 : 0; room[i] = py < 130 && k === py + 1 ? 400 : k; }
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H && rock[y * W + x]) data.set(rgb(c), (y * W + x) * 4); }, sites = [];
  const site = (x, y, hw, front, n) => { let clear = 400; for (let a = -hw; a <= hw; a += 2) { const q = x + a; if (q < 0 || q >= W) continue; const i = y * W + q; if (!rock[i]) return; clear = Math.min(clear, room[i]); } sites.push({ x, y, hw, front, n, tall: Math.min(front ? 74 + hash2(n, 5, 121) * 40 : 58 + hash2(n, 5, 121) * 62, clear - 4) }); };
  /* the front rank, shoulder to shoulder wherever the wood has open ground below it */
  let n = 1;
  for (let px = 4; px < W; px++) for (let py = 1; py < H - 1; py++) {
    const i = py * W + px; if (!rock[i] || rock[i + W]) continue;
    const slot = px + Math.floor(hash2(px >> 4, py >> 6, 122) * 7); if (slot % 15) continue;
    site(px, py - 2 - Math.floor(hash2(px, 3, 123) * 4), 5 + Math.floor(hash2(px, py >> 5, 124) * 4), true, n++);
  }
  /* and the rest of it, thinner */
  for (let j = 0; j < H / 21; j++) for (let k = 0; k < W / 30; k++) { const x = Math.round((k + 0.5 * (j & 1) + hash2(k, j, 125) * 0.8) * 30), y = Math.round((j + hash2(k, j, 126) * 0.8) * 21); if (x < W && y < H && rock[y * W + x] && deep[y * W + x] > 12) site(x, y, 4 + Math.floor(hash2(k, j, 127) * 5), false, n++); }
  sites.sort((a, b) => a.y - b.y);
  const cords = (x, y) => x > 2 * T && x < 20.6 * T && y > 22 * T && y < 30 * T;
  for (const s of sites) {
    if (s.tall < 7) continue;
    if (s.front && cords(s.x, s.y)) continue;
    trunk(put, s.x, s.y, s.hw, s.tall, s.n, s.front ? 0 : Math.min(2, Math.floor(deep[s.y * W + s.x] / 46)));
  }
  for (let px = 2 * T; px < 20.6 * T; px++) for (let py = 22 * T; py < 30 * T; py++) { const i = py * W + px; if (!rock[i] || rock[i + W]) continue; const tall = Math.min(56 + Math.floor(hash2(Math.floor(px / 78), 1, 131) * 3) * 11, room[i] - 3); for (let up = 0; up < tall; up++) put(px, py - up, cordAt(px, up, tall, Math.floor(px / 78))); }
  return { width: W, height: H, data, fires: FIRES };
}

/** A redder fire than the hearth's: it burns wood that has burned already. */
const RED = { '#fdefb4': '#ffd36a', '#feeea0': '#ffd36a', '#e8c547': '#f2a03a', '#ffd36a': '#f2a03a', '#f2a03a': '#c23a2a', '#f67b09': '#c23a2a', '#f56003': '#c23a2a', '#eb3b04': '#8e1f1f', '#da5f0c': '#8e1f1f', '#c4560e': '#8e1f1f', '#c23a2a': '#8e1f1f', '#993a0d': '#5e1a1f', '#833510': '#5e1a1f', '#712b0e': '#3e1216' };
if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'char-ground', place: 'The Charwood', set: 'char' };
    twin({ ...mine, id: 'cw_wood_fire', of: 'hearth/hearth_fire_grate', kind: 'hanging', hues: RED, what: 'the fire at the foot of a tree that is charcoal and burns on' });
    twin({ ...mine, id: 'cw_wood_fire_turned', of: 'hearth/hearth_fire_grate', kind: 'hanging', hues: RED, turned: true, what: 'the fire in the next one along' });
  }
  runPainter({ tool: 'char-ground', place: 'The Charwood', set: 'char', sheet: 'charwood_ground', paint: paintChar });
}
