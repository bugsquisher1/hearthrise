// ════════════════════════════════════════════════════════════════════════
// tools/world-art/gallows-ground.mjs — GALLOWGATE'S OWN GROUND (2026-12-26). It was green grass with a gray path on it.
//
//   the hour     the last of a winter's day: the sun comes in low from the north-west, and lies across the snow in long bars
//   the gibbets  on the banks, each one's shadow thrown right over the open ground with whoever is in the cage
//   the banks    black frozen earth under a lip of snow, cut back by the diggers, and the coffins sticking out of it
//   the trench   the long grave the city filled one winter: the dead in rows in their shrouds, half snowed over
//   the floors   snow, trodden where a party fights; the road, the carts' ruts, the rows of graves; and Crale's crossroads, swept, before his gallows
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/gallowgate/grid.js) is not touched.
//   node tools/world-art/gallows-ground.mjs           writes art/world/gallows/gallowgate_ground.png and the pieces (then build.mjs --set gallows)
//   node tools/world-art/gallows-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { T, alongOf, calmOf, cellAt, keepDry, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/gallowgate/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
const calm = calmOf([[10.4, 31.2, 5.4, 3, 'shaft'], [28.4, 30.2, 5, 2.8, 'rows'], [49.4, 29.2, 5, 3, 'yard'], [29.4, 9.2, 5, 2.8, 'carts'], [48.4, 7.2, 5, 2.8, 'mound'], [15.2, 8.4, 4.8, 2.4, 'court']]);
const DIM = { '#e6dcbc': '#dcae86', '#dcae86': '#b5835f', '#b5835f': '#6e4c30', '#c4ccd2': '#8a9aa8', '#aaa49a': '#6a6865', '#8a867d': '#4f4e52', '#6a6865': '#3a3a3e', '#4f4e52': '#2c2e33', '#3a3a3e': '#231d1f', '#8a9aa8': '#5c6c7a', '#5c6c7a': '#3a4652', '#3a4652': '#1a2c44', '#1a2c44': JOINT, '#969aa1': '#6e727a', '#6e727a': '#4a4d54', '#4a4d54': '#2c2e33', '#2c2e33': '#17141a',
  '#a88457': '#8a6440', '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#3d2a1d': '#2a1c14', '#2a1c14': JOINT, '#2f2723': '#231d1f', '#231d1f': '#17141a', '#17141a': VOID, '#ffd36a': '#f2a03a', '#f2a03a': '#8a6440' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };
const COLD = { [VOID]: '#1a2c44', '#17141a': '#2c2e33', '#231d1f': '#2c2e33', '#2f2723': '#3a3a3e', '#2a1c14': '#3d2a1d' };
/** Snow by how much sun is on it: shadow, shade, sun. [low, middle, the lip of a drift]. */
const SNOW = [['#1a2c44', '#3a4652', '#5c6c7a'], ['#3a4652', '#5c6c7a', '#8a9aa8'], ['#6e727a', '#969aa1', '#dcae86']];

/* ── what stands on the banks ───────────────────────────────────────── */
/* each: [the foot, x and y in tiles, its height in px, which kind, the way its arm goes] */
const GIBBETS = [];
/** An iron cage and whoever is in it: `hx` px off its middle, `cv` px down from its ring, 42 tall. Null off it. */
function cageAt(hx, cv, seed) {
  if (cv <= 0 || cv >= 42) return null;
  const half = cv < 9 ? 2 + cv * 0.9 : cv < 36 ? 10 : 10 - (cv - 36) * 0.9, e = Math.abs(hx); if (e > half + 0.6) return null;
  if (e > half - 1.2 || cv < 1.6 || cv > 40) return hx < 0 || cv < 1.6 ? '#969aa1' : '#4a4d54';
  if (Math.abs(cv - 10) < 1 || Math.abs(cv - 24) < 1 || Math.abs(cv - 36) < 1) return hx < 0 ? '#c4ccd2' : '#4a4d54';
  if (Math.floor(Math.abs(hx + 40)) % 5 === 0) return hx < 0 ? '#6e727a' : '#2c2e33';
  if (hash2(seed, 4, 12) > 0.8) return cv > 34 ? '#4f4e52' : null;   // an empty one
  const skull = Math.hypot(hx - 1, (cv - 13) * 0.9); if (skull < 4) return Math.abs(Math.abs(hx - 1) - 1.8) < 0.9 && Math.abs(cv - 13) < 1 ? VOID : '#c9bfa0';
  if (cv > 17 && cv < 27 && e < 5) return (Math.floor(cv) % 2 && e > 0.6) || e < 1.2 ? '#8a867d' : '#2a1c14';
  if (cv >= 27 && cv < 39 && Math.abs(e - 2.6) < 1.1) return '#6a6865';
  return cv > 16 && cv < 34 && e < 6.4 && noise(hx, cv, 4, seed + 9) > 0.44 ? '#3d2a1d' : null;
}
/** A gibbet's own drawing: `u` px right of its post, `v` px over its foot. Null off it. Kinds: 0 a cage, 1 two cages, 2 a wheel. */
function gibbetAt(u, v, [, , tall, kind, way]) {
  const seed = tall * 7 + kind, a = u * way, lean = (v / tall) * 3, x = a - lean, wood = (e, w) => (e < 1 || e > w - 1 ? VOID : e < 2.4 ? '#8a6440' : noise(e * 3, v * 0.3 + seed, 4, 11) > 0.62 ? '#2a1c14' : e < w * 0.6 ? '#553a26' : '#3d2a1d');
  if (v < -1 || v > tall + 9) return null;
  if (kind === 2) {   // a cartwheel up on a pole
    const d = Math.hypot(a / 1, (v - tall + 2) / 0.42); if (Math.abs(x) < 3 && v < tall - 1) return wood(x + 3, 6);
    if (d < 25 && d > 21) return d > 24 || d < 22 ? VOID : v > tall - 2 ? '#8a9aa8' : '#553a26';
    if (d <= 21 && (d < 4 || Math.abs(Math.sin(Math.atan2((v - tall + 2) / 0.42, a) * 4)) < 2.2 / Math.max(3, d))) return d < 4 ? '#6e4c30' : '#3d2a1d';
    return null;
  }
  if (x >= -4 && x < 4 && v <= tall + 6) return v > tall + 3 ? '#c4ccd2' : wood(way > 0 ? x + 4 : 4 - x, 8);
  const long = 40, arms = kind === 1 ? [1, -1] : [1];
  for (const s of arms) {
    const b = a * s; if (b < 0 || b > long + 20) continue;
    if (b < long && v > tall - 7 && v <= tall + 3) return v > tall ? (noise(a, 1, 5, seed) > 0.24 ? '#c4ccd2' : '#8a9aa8') : v > tall - 1.4 || v < tall - 6 ? VOID : v > tall - 3 ? '#8a6440' : '#553a26';
    const brace = b - 2 - (tall - 7 - v); if (v > tall - 30 && v <= tall - 7 && brace > -26 && Math.abs(b + v - tall + 30) < 3) return Math.abs(b + v - tall + 30) > 1.8 ? VOID : '#553a26';
    const hx = b - (long - 6), hang = tall - 7 - v;
    if (hang > 0 && hang <= 12 && Math.abs(hx) < 1) return Math.floor(hang) % 3 ? '#4a4d54' : VOID;
    const c = hang > 12 ? cageAt(hx, hang - 12, seed) : null; if (c) return c;
  }
  return null;
}
/* the sun is behind them and to their left: how far a shadow runs for each px of a thing's height */
const SUN = [1.05, 0.86];
/* the cages on the great gallows: [px off its middle, how much chain] */
const CAGES = [[-65, 15], [-26, 26], [18, 20], [48, 30], [68, 12]];
/** The shape a gibbet throws: broad, the bars run together. */
function thrownAt(u, v, [, , tall, kind, way]) {
  const a = u * way; if (v < 0 || v > tall + 6) return false;
  if (kind === 2) { const d = Math.hypot(a / 25, (v - tall) / 15); return (Math.abs(a) < 5 && v < tall) || (d < 1.1 && (d > 0.72 || Math.abs(Math.sin(Math.atan2(v - tall, a) * 2)) < 0.3)); }
  if (Math.abs(a) < 6) return true;
  for (const s of kind === 1 ? [1, -1] : [1]) {
    const b = a * s; if (b < 0) continue;
    if (b < 44 && v > tall - 9) return true;
    if (Math.abs(b + v - tall + 32) < 4 && v > tall - 34) return true;
    const hx = b - 34, cv = tall - 19 - v; if (Math.abs(hx) < 2 && cv > -12 && cv < 2) return true;
    if (cv >= 0 && cv < 42) { const half = cv < 9 ? 4 + cv : cv < 36 ? 13 : 13 - (cv - 36) * 1.2, e = Math.abs(hx); if (e < half && (e > half - 3.4 || cv < 3 || Math.abs(cv - 24) < 1.6 || Math.hypot(hx, cv - 12) < 5.4 || (cv > 16 && cv < 28 && e < 6) || (cv >= 28 && Math.abs(e - 3) < 2))) return true; }
  }
  return false;
}
/** Whether a px of open ground lies in the shadow of one of them. A shadow starts at the foot of the bank its gibbet stands on. */
function shadowAt(px, py) {
  for (const g of GIBBETS) {
    const v = (py - g[1] * T - g[5]) / SUN[1], u = px - g[0] * T - v * SUN[0] - g[5] * 0.4; if (v < -4 || v > g[2] + 8 || u < -70 || u > 70) continue;
    if (thrownAt(u, v, g)) return true;
  }
  /* and the one that matters, right across his court */
  const v = (py - FOOT[1] * T - 4) / SUN[1], u = px - FOOT[0] * T - 2 - v * SUN[0]; if (v < 0 || v > 152 || Math.abs(u) > 108) return false;
  return v < 46 ? Math.abs(u) < 70 : (v > 134 && Math.abs(u) < 106) || [-86, 0, 86].some((x) => Math.abs(u - x) < 7 || (v > 108 && Math.abs(Math.abs(u - x) - v + 110) < 4 && Math.abs(u) < 90)) || CAGES.some(([x, long]) => { const h = 138 - v - long, e = Math.abs(u - x); return h < 0 ? e < 2 : h < 42 && e < (h < 9 ? 4 + h : 13) && (e > 9 || h < 3 || Math.abs(h - 24) < 2 || Math.hypot(e, h - 13) < 5 || (h > 17 && e < 5)); });
}
/** A bar of sun: 0 shade, 1 sun, ragged where one meets the other. */
function sunAt(px, py, quiet) {
  const across = py - px * (SUN[1] / SUN[0]), n = noise(across, 700, 74, 21) * 0.62 + noise(px * 0.5, py * 0.5, 120, 22) * 0.46 + (noise(px, py, 11, 23) - 0.5) * 0.07;
  return n + quiet * 0.34 > 0.6;
}

/* ── the floors ─────────────────────────────────────────────────────── */
/** A drift: a long low crescent with the light along its lip and its own shade under it. 2 lip, 1 shade, 0 none. */
function driftAt(px, py, seed, wide = 96, tall = 46) {
  for (let q = 0; q < 2; q++) {
    const gy = Math.floor((py + q * tall / 2) / tall), at = px + q * wide * 0.5 + gy * 37, gx = Math.floor(at / wide), p = hash2(gx, gy + q * 60, seed); if (p < 0.44) continue;
    const u = at - gx * wide - wide / 2 + (hash2(gx, gy, seed + 1) - 0.5) * wide * 0.3, v = py + q * tall / 2 - gy * tall - tall / 2 + (noise(px, py, 16, seed + 2) - 0.5) * 7 - u * 0.12, half = wide * (0.2 + p * 0.2), k = 1 - (u / half) ** 2; if (k <= 0) continue;
    const top = -k * tall * 0.2; if (v >= top && v < top + 1.6) return 2;
    if (v >= top + 1.6 && v < top + 2 + k * tall * 0.17) return 1;
  }
  return 0;
}
/** Snow as the wind left it. */
function snowAt(px, py, light, quiet, seed = 31) {
  const [low, mid, lip] = SNOW[light], d = driftAt(px, py, seed), g = noise(px, py, 5, seed + 3), soft = noise(px * 0.6, py * 1.3, 44, seed + 4);
  if (d === 2) return quiet > 0.7 && g > 0.5 ? mid : lip;
  if (d) return quiet > 0.6 ? (g > 0.5 ? low : mid) : low;
  if (light === 2) return hash2(px >> 1, py >> 1, seed + 5) > 0.988 ? '#e6dcbc' : soft > 0.58 ? (g > 0.24 ? '#aaa49a' : mid) : soft < 0.3 ? (g > 0.7 ? mid : '#8a9aa8') : g > 0.84 && quiet > 0.2 ? '#8a867d' : mid;
  return soft > 0.66 && g > 0.6 ? low : hash2(px >> 1, py >> 1, seed + 5) > 0.99 ? lip : mid;
}
/** Boots, everywhere they trod: a print is a dark heel and sole with a lit edge. */
function printsAt(px, py, light, seed) {
  for (let q = 0; q < 3; q++) {
    const r = [0.36, -0.52, 1.24][q], u = px * Math.cos(r) + py * Math.sin(r), v0 = py * Math.cos(r) - px * Math.sin(r), v = v0 + (noise(u, q * 400, 120, seed) - 0.5) * 80, lane = Math.floor(v / 150), n = Math.floor(u / 15 + hash2(lane, q, seed) * 9), on = u + hash2(lane, q, seed) * 9 * 15 - n * 15, at = v - lane * 150 - 75 - ((n & 1) ? 5 : -5);
    if (hash2(lane, q, seed + 1) < 0.36 || hash2(n, lane + q * 50, seed + 2) > 0.92) continue;
    if (Math.abs(at) < 2.4 && on < 9 && (on < 5.4 || on > 6.4)) return SNOW[light][0];
    if (at >= 2.4 && at < 3.6 && on < 9) return SNOW[light][2];
  }
  return null;
}
const ROADS = [[[-1, 30.5], [6, 30.7], [12, 31.6], [19, 31.6], [27, 30.4], [36, 31], [44, 30.4], [51, 29.4], [58, 29]], [[28.8, 30], [29.3, 25], [29.4, 20], [29.4, 14], [29.3, 10]], [[29.3, 9.4], [24.6, 8.9], [21, 8.7], [15, 8.6], [7.4, 9.4]], [[29.3, 9.4], [34.6, 9.4], [39, 8.9], [48, 7.6], [52, 6.4], [57, 6]]];
const alongRoad = alongOf(ROADS, 46);
/** The carts' road: frozen mud where the wheels went, the ox's feet between them, the snow thrown up either side. Null off it. */
function roadAt(px, py, light, quiet) {
  const b = alongRoad(px, py); if (!b) return null;
  const side = b.side + (noise(b.at, 1, 60, 41) - 0.5) * 9, a = Math.abs(side), rut = Math.abs(a - 14) + (noise(px, py, 7, 42) - 0.5) * 2.4, [low, mid, lip] = SNOW[light], g = noise(px, py, 5, 43);
  if (noise(b.at, side > 0 ? 5 : 0, 34, 47) > 0.7) return rut < 5 && g > 0.5 ? low : null;
  if (rut < 4.6) return rut > 3.4 ? (side > 0 === a > 14 ? lip : low) : light === 2 ? (g > 0.62 ? '#6a6865' : g > 0.3 ? '#4f4e52' : '#6e4c30') : light ? (g > 0.5 ? '#3a3a3e' : '#2f2723') : '#17141a';
  if (rut < 6 && a > 14) return lip;
  if (a < 8) { const n = Math.floor(b.at / 19), v = b.at - n * 19, w = side - (n & 1 ? 3.6 : -3.6), d = Math.hypot(v - 6, w * 1.2); if (d < 4.2 && !(Math.abs(w) < 0.8 && v > 4)) return d > 3.2 && w > 0 ? lip : light === 2 ? '#4f4e52' : low; }
  if (a > 24 && a < 34 + noise(b.at, side > 0 ? 9 : 0, 16, 44) * 8 && quiet < 0.6) { const c = stone(px, py, 11, 8, 45, 5); return c.edge < 1 ? low : c.lit ? lip : hash2(c.id, 1, 46) > 0.7 ? '#4f4e52' : mid; }
  return a < 20 && g > 0.56 ? (light === 2 ? '#6e727a' : low) : null;
}
/** The rows: each grave a sunk oblong with a stake at its head. The ones nobody has got to yet. */
function graveAt(px, py, light, quiet) {
  const gx = Math.floor((px + 7) / 58), gy = Math.floor((py - (gx & 1) * 9) / 88), u = px + 7 - gx * 58 - 29 + (hash2(gx, gy, 51) - 0.5) * 8, v = py - (gx & 1) * 9 - gy * 88 - 44 + (hash2(gx, gy, 52) - 0.5) * 8, p = hash2(gx, gy, 53), a = Math.abs(u), b = Math.abs(v), rag = (noise(px, py, 7, 54) - 0.5) * 3, [low, mid, lip] = SNOW[light];
  if (p > 0.84) return null;
  const e = Math.max(a - 13 - rag, b - 27 - rag); if (e > 3) return null;
  if (e > 0) return u + v > 0 ? lip : low;
  if (p < 0.3 && quiet < 0.1) {   // somebody has, and filled it in after: clods, no snow on them yet
    const q = noise(px, py, 4, 55), lump = noise(px, py - 2, 4, 55); return q > 0.56 ? (lump < 0.56 ? (light === 2 ? '#8a6440' : '#553a26') : light === 2 ? '#553a26' : '#3d2a1d') : q > 0.44 ? '#3d2a1d' : hash2(px >> 1, py >> 1, 57) > 0.93 ? mid : '#3a3a3e';
  }
  if (e > -2) return u + v > 0 ? low : light === 2 ? '#6a6865' : low;
  const c = noise(px, py, 6, 56); return light === 2 ? (c > 0.66 && quiet < 0.5 ? '#6a6865' : c > 0.4 ? '#8a867d' : '#969aa1') : c > 0.62 ? '#2f2723' : low;
}
/** The old wall's foot: great flags, snow in every joint. */
function flagAt(px, py, light, quiet, seed) {
  const s = stone(px, py, 52, 36, seed, 7), p = hash2(s.id, 1, seed + 1), g = noise(px, py, 5, seed + 2), wide = 1 + noise(px, py, 30, seed + 3) * 4, [low, mid, lip] = SNOW[light];
  if (s.edge < wide) return s.edge < 1 && quiet < 0.5 ? mid : light === 2 ? (g > 0.5 ? '#aaa49a' : g < 0.2 ? '#dcae86' : '#969aa1') : g > 0.6 ? lip : mid;
  if (s.edge < wide + 1.4) return light === 2 ? '#4a4d54' : light ? '#2c2e33' : '#17141a';
  if (noise(px * 0.7, py * 1.3, 24, seed + 4) > 0.68 - quiet * 0.06) return light === 2 ? '#969aa1' : mid;
  return light === 2 ? (p > 0.7 ? '#8a9aa8' : g > 0.86 ? '#4f4e52' : p > 0.3 ? '#8a867d' : '#6e727a') : light ? (p > 0.6 ? '#4a4d54' : g > 0.7 ? '#2c2e33' : '#3a4652') : low;
}
/** Crale's crossroads: cobbles swept clean, laid round from the foot of the gallows. */
const FOOT = [11, 6.6];
function courtAt(px, py, light, quiet) {
  const a = px - FOOT[0] * T, b = (py - (FOOT[1] - 1.4) * T) * 1.5, d = Math.hypot(a, b) / T + (noise(px, py, 26, 61) - 0.5) * 0.14, lane = Math.floor(d / 0.46), v = (d / 0.46 - lane) * 0.46 * T, turn = (Math.atan2(b, a) / Math.PI + 1) * (lane * 0.46 + 0.3) * 6.2 + hash2(lane, 1, 62) * 5, k = Math.floor(turn), u = turn - k, p = hash2(k, lane, 63), drift = noise(px * 0.6, py * 1.3, 40, 64), low = SNOW[light][0], lip = SNOW[light][2];
  if (drift > 0.66 && quiet < 0.7) return snowAt(px, py, light, quiet, 65);
  if (v < 1.5 || u < 0.09) return drift > 0.5 ? (light === 2 ? '#aaa49a' : lip) : light === 2 ? '#4a4d54' : JOINT;
  const lit = v < 4 || u < 0.24;
  if (light === 2) return lit ? (p > 0.7 ? '#dcae86' : '#969aa1') : p > 0.6 ? '#8a867d' : p > 0.2 ? '#6e727a' : '#6a6865';
  return lit ? (light ? '#5c6c7a' : low) : light ? (p > 0.6 ? '#4a4d54' : '#3a4652') : p > 0.5 ? '#2c2e33' : '#17141a';
}
function floorAt(px, py, foot, blot) {
  const x = px / T, y = py / T, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0, warp = (noise(px, py, 40, 81) - 0.5) * 2, sun = sunAt(px, py, quiet), light = shadowAt(px, py) ? (sun && quiet > 0.3 ? 1 : 0) : sun ? 2 : 1;
  let c = null;
  if (Math.hypot((x - 14.6) / 7, (y - 8.4) / 4.6) + warp * 0.05 < 1 || (x < 13 && y < 11)) c = courtAt(px, py, light, quiet);
  else {
    if (y > 22.6 && x + warp > 41.6) c = flagAt(px, py, light, quiet, 71);
    else if (cell(px, py) === ':' || (Math.abs(x - 29.4) < 5.4 + warp * 0.4 && y > 17 && y + warp < 25.4)) c = flagAt(px, py, light, 0, 75);
    else if (y > 23 && x > 18.6 && x < 40) c = graveAt(px, py, light, quiet);
    c = roadAt(px, py, light, quiet) || c || printsAt(px, py, light, 85) || snowAt(px, py, light, quiet);
  }
  /* the earth that came down off the bank, and dead grass through the snow */
  if (foot < 26 && quiet < 0.5) { const s = stone(px, py, 9, 6, 82, 4), p = hash2(s.id, 1, 83); if (p > 0.2 + foot / 28) c = s.edge < 1 ? VOID : p > 0.9 ? (s.lit ? '#8a9aa8' : '#5c6c7a') : s.lit ? '#6a6865' : p > 0.6 ? '#2f2723' : '#3d2a1d'; }
  if (foot < 2 + blot * 4) c = VOID; else if (foot < 6 + blot * 6) c = dim(c, 2); else if (foot < 12 + blot * 7) c = dim(c);
  return foot >= 2.4 + blot * 1.3 && foot < 40 && COLD[c] || c;   // and blue in the dark of it: only the trench is black (tools/world-art/crossings.mjs)
}

/* ── the trench ─────────────────────────────────────────────────────── */
/** One of the dead in a shroud, `u` px off the middle, `v` px down from the crown. Null off it. */
function shroudAt(u, v, n) {
  const half = v < 9 ? Math.sqrt(Math.max(0, 25 - (v - 5) ** 2)) : v < 17 ? 4 + (v - 9) * 0.5 : v < 44 ? 8 - (v - 17) * 0.14 : 4.2 - (v - 44) * 0.8, a = Math.abs(u); if (v < 0 || v > 48 || a > half) return null;
  if (a > half - 1.1 || v < 1) return VOID;
  for (const at of [11, 24, 36]) if (Math.abs(v - at - u * 0.1) < 1.1) return hash2(n, at, 101) > 0.2 ? '#6e4c30' : '#17141a';
  const fold = noise(u * 1.2 + n * 30, v * 0.5, 5, 102); return u < -half * 0.3 ? (fold > 0.5 ? '#c4ccd2' : '#969aa1') : u < half * 0.35 ? (fold > 0.64 ? '#4a4d54' : '#969aa1') : fold > 0.4 ? '#6e727a' : '#4a4d54';
}
/** `down` px under the lip it falls from; `lip` px to the nearest edge. */
function trenchAt(px, py, down, lip) {
  const g = noise(px, py, 5, 91), wall = 46 + (noise(px, 1, 60, 92) - 0.5) * 14;
  if (lip < 2) return VOID;
  if (down < 9 + noise(px, 1, 12, 93) * 7) return down < 4 ? '#8a9aa8' : '#5c6c7a';
  if (down < wall) return dim(earthAt(px, wall - down, wall, 94), down > 30 ? 2 : 1);
  if (down < wall + 5) return VOID;
  /* the rows of them */
  const row = Math.floor((py + noise(px, 1, 190, 95) * 34) / 56), v = py + noise(px, 1, 190, 95) * 34 - row * 56, col = Math.floor((px + row * 11) / 21), u = (px + row * 11) - col * 21 - 10.5 + (hash2(col, row, 96) - 0.5) * 3, there = hash2(col, row, 97), n = col * 71 + row, snowed = noise(px * 0.8, py * 1.2, 46, 98) + (noise(px, py, 9, 99) - 0.5) * 0.12;
  let c = null;
  if (snowed > 0.6) c = snowed < 0.62 ? '#969aa1' : driftAt(px, py, 104, 60, 26) === 2 ? '#969aa1' : g > 0.72 ? '#8a867d' : '#6e727a';
  else if (there > 0.14) { c = shroudAt(u, v - 3 - hash2(col, row, 100) * 5, n); if (c && snowed > 0.54 && g > 0.5) c = '#8a9aa8'; }
  else if (Math.abs(u) < 8 && v > 6 && v < 50) c = Math.abs(u) > 7 || v < 7.4 ? '#4f4e52' : v < 14 ? '#2a1c14' : VOID;   // one of them has been had out
  if (!c) c = g > 0.6 ? '#2f2723' : g > 0.36 ? '#231d1f' : JOINT;
  const dark = (lip < 24 ? 1 : 0) + (lip < 10 ? 1 : 0) + (down < wall + 24 ? 1 : 0) + (noise(px, py, 150, 103) > 0.6 ? 1 : 0);
  return dim(c, Math.min(3, 1 + dark * 0.8));
}

/* ── the banks ──────────────────────────────────────────────────────── */
const TALL = 88;
/** Frozen earth, `up` px over its foot: clods, stones, roots, and the ends of what is buried in it. */
function earthAt(px, up, tall, seed) {
  const g = noise(px, up, 5, seed), high = up / tall;
  for (let q = 0; q < 2; q++) {
    const lift = q ? 47 : 14, wide = 74, k = Math.floor((px + q * 31 + (hash2(q, 1, seed) * 60)) / wide), u = px + q * 31 + hash2(q, 1, seed) * 60 - k * wide - 37 + (hash2(k, q, seed + 1) - 0.5) * 18, v = up - lift - hash2(k, q, seed + 2) * 7 - u * (hash2(k, q, seed + 3) - 0.5) * 0.24, p = hash2(k, q, seed + 4);
    if (up > tall - 16 || p > 0.66) continue;
    if (p > 0.34) {   // the end of one
      if (Math.abs(u) < 13 - Math.abs(v - 9) * 0.24 && v > 0 && v < 18) {
        const e = Math.min(13 - Math.abs(v - 9) * 0.24 - Math.abs(u), v, 18 - v); if (e < 1.2) return VOID;
        if (p > 0.5) return e < 3 ? (v > 14 || u < -9 ? '#8a6440' : '#553a26') : Math.abs(u) < 1 && v > 4 && v < 15 || Math.abs(v - 11) < 1 && Math.abs(u) < 5 ? '#2a1c14' : noise(px * 0.4, v * 3, 4, seed + 5) > 0.6 ? '#3d2a1d' : '#6e4c30';
        if (e < 3) return v > 14 ? '#6e4c30' : '#3d2a1d';
        const sk = Math.hypot(u, (v - 8) * 1.1); return sk < 4.6 ? (Math.abs(Math.abs(u) - 2) < 1.1 && Math.abs(v - 8.6) < 1.1 || Math.abs(u) < 0.6 && v < 7 && v > 5 ? VOID : u < 0 ? '#c9bfa0' : '#8a867d') : v < 4 ? '#6a6865' : VOID;
      }
    } else if (Math.abs(u) < 31 && v > 0 && v < 16) {   // one lying along it, its side gone
      const e = Math.min(31 - Math.abs(u), v, 16 - v); if (e < 1.2) return VOID;
      if (v > 11.6) return v > 13.4 ? '#8a6440' : noise(px * 0.3, v * 3, 4, seed + 6) > 0.6 ? '#3d2a1d' : '#6e4c30';
      if (e < 3) return '#553a26';
      if (hash2(Math.floor((u + 40) / 12), k, seed + 7) > 0.52) return Math.floor(u + 40) % 12 < 1 ? VOID : v > 8 ? '#553a26' : '#3d2a1d';
      const s = Math.hypot(u + 21, (v - 6.4) * 1.1); if (s < 4) return Math.abs(u + 20) < 1 && v > 6 ? VOID : '#c9bfa0';
      return u > -16 && u < 24 && (Math.abs(v - 6 - Math.sin(u * 0.2)) < 1.1 || (u < 2 && Math.floor(u + 40) % 4 === 0 && v > 3 && v < 10)) ? '#aaa49a' : VOID;
    }
  }
  const s = stone(px, up * 1.1 + 900, 22, 15, seed + 8, 10), p = hash2(s.id, 1, seed + 9);
  if (s.edge < 1.2) return VOID;
  const root = Math.abs(((px + noise(px, up, 22, seed + 10) * 60) % 47 + 47) % 47 - 23); if (root < 1.2 && high > 0.44 && noise(px, up, 40, seed + 11) > 0.44) return '#6e4c30';
  if (p > 0.84) return s.edge < 3 && s.lit ? '#6a6865' : g > 0.5 ? '#4f4e52' : '#3a3a3e';
  if (s.edge < 2.8 && s.lit) return high > 0.4 ? '#553a26' : '#3d2a1d';
  return high < 0.2 ? JOINT : p > 0.5 ? (g > 0.6 ? '#3d2a1d' : '#2a1c14') : g > 0.62 ? '#2f2723' : '#231d1f';
}
/** ...and the snow over the edge of it, hanging down in teeth. */
function faceAt(px, up, tall) {
  if (up < 2) return VOID;
  const from = tall - up, tooth = ((px + noise(px, 2, 30, 111) * 40) % 13 + 13) % 13, ice = noise(px, 1, 26, 112), low = 7 + noise(px, 1, 17, 113) * 11, hang = ice > 0.46 && Math.abs(tooth - 6) < 3 ? (1 - Math.abs(tooth - 6) / 3) * (8 + hash2(Math.floor((px + noise(px, 2, 30, 111) * 40) / 13), 1, 114) * 22) : 0;
  if (from < low) return from < 2.4 ? '#c4ccd2' : from > low - 1.4 ? '#3a4652' : from > low - 4 ? '#5c6c7a' : '#8a9aa8';
  if (from < low + hang) return tooth < 6 ? '#c8e6e0' : '#4f7a80';
  if (from < low + 5) return VOID;
  return earthAt(px, up, tall, 121);
}
/** The top of a bank: more graves, going back out of the light, and railings at the edge of it. */
function topAt(px, py, edge) {
  if (edge < 1.2) return '#c4ccd2';
  const far = Math.min(1, edge / 116), sun = noise(py - px * 0.52, 700, 60, 131) > 0.62 && far < 0.4, g = noise(px, py, 6, 132), gx = Math.floor((px + Math.floor(py / 34) * 17) / 40), gy = Math.floor(py / 34), u = px + gy * 17 - gx * 40 - 20 + (hash2(gx, gy, 133) - 0.5) * 9, v = py - gy * 34 - 20 + (hash2(gx, gy, 134) - 0.5) * 6, p = hash2(gx, gy, 135);
  let c = null;
  if (p < 0.74 && edge > 16) {
    if (Math.abs(u + 13) < 1.6 && v > -17 && v < 1) c = v < -15 ? '#8a9aa8' : u < -13 ? '#553a26' : '#2a1c14';
    else { const d = Math.hypot(u / 15, v / (v < 0 ? 9 : 6)); if (d < 1) c = d > 0.84 && v > 0 ? '#1a2c44' : v < -4 - u * 0.16 ? '#c4ccd2' : v < 1 - u * 0.1 ? '#8a9aa8' : '#3a4652'; }
  }
  if (!c) { const d = driftAt(px, py, 136, 84, 40); c = d === 2 ? '#8a9aa8' : d ? '#3a4652' : g > 0.8 ? '#3a4652' : '#5c6c7a'; }
  if (sun) c = { '#c4ccd2': '#e6dcbc', '#8a9aa8': '#dcae86', '#5c6c7a': '#8a867d' }[c] || c;
  return dim(c, far > 0.9 ? 4 : far > 0.66 ? 3 : far > 0.4 ? 2 : far > 0.14 ? 1 : 0);
}

/* ── Crale's gallows ────────────────────────────────────────────────── */
/** The last gallows Havora built: a deck on posts with its traps hanging open, and four in their cages over it. `u` px off its middle, `up` px over its foot. Null off it. */
function gallowsAt(u, up) {
  const wide = 92, board = 66, deck = 44, beam = 138, a = Math.abs(u), grain = (x, y, s) => noise(x, y, 4, 140 + s) > 0.64, plank = (lit, c, d) => (lit ? '#8a6440' : c ? d : '#553a26');
  /* the beam, snow along it, and three kings' posts */
  if (up > beam && up < beam + 14 && a < wide + 14) { const v = up - beam; return v > 9 + noise(u, 1, 9, 141) * 3 ? (v > 12 ? null : '#c4ccd2') : v > 8 ? '#8a9aa8' : v < 1 || a > wide + 13 ? VOID : v > 5.6 ? '#a88457' : grain(u * 0.2, up * 3, 1) ? '#3d2a1d' : v > 2.4 ? '#6e4c30' : '#3d2a1d'; }
  for (const x of [-wide + 6, 0, wide - 6]) {
    const e = u - x + 5.5; if (e >= 0 && e < 11 && up > deck && up <= beam) return e < 1 || e > 10 ? VOID : e < 3.4 ? '#a88457' : grain(e * 3, up * 0.2, 2) ? '#2a1c14' : e < 7 ? '#6e4c30' : '#3d2a1d';
    for (const s of [-1, 1]) { const b = (u - x) * s - 5, r = b - (up - beam + 27); if (b > 0 && b < 27 && up > beam - 28 && up <= beam && Math.abs(r) < 3.4 && !(a > wide)) return Math.abs(r) > 2.3 ? VOID : r > 0 ? '#3d2a1d' : '#8a6440'; }
  }
  /* four cages on their chains, and the ropes left over */
  const h = beam - up;
  for (const [n, [x, long]] of CAGES.entries()) { if (h >= 0 && h < long && Math.abs(u - x) < 1.4) return Math.floor(h) % 3 ? '#969aa1' : VOID; const c = h >= long ? cageAt(u - x, h - long, 200 + n * 3) : null; if (c) return c; }
  for (const [x, long] of [[-45, 34], [-14, 22], [30, 40]]) if (h >= 0 && h < long && Math.abs(u - x + (h / 40) * 3) < 1.4) return Math.floor(h) % 3 ? '#c49a5c' : '#6e4c30';
  /* the deck, from a little over it: its boards, the traps, its front edge */
  if (up > deck - 20 && up <= deck && a < board + 6) {
    const v = deck - up, trap = Math.abs(((u + 200) % 34) - 20) < 9 && a < 58 && a > 9 && v > 4 && v < 12; if (v > 14) return v > 19 || v < 15 || a > board + 5 ? VOID : v < 16.4 ? '#a88457' : grain(u * 0.2, v * 3, 3) ? '#3d2a1d' : '#6e4c30';
    if (trap) return v < 6 ? '#2a1c14' : VOID;
    const snow = noise(u, v * 2, 12, 143); return a > board + 5 ? VOID : snow > 0.6 ? (snow > 0.7 ? '#c4ccd2' : '#8a9aa8') : Math.floor(u + 300) % 9 < 1 ? '#2a1c14' : grain(u, v, 4) ? '#553a26' : '#8a6440';
  }
  if (up > deck - 20) return null;
  /* under it: posts, braces, a trap hanging in each gap, and the coffins waiting */
  if (up < 0 || a > board + 4) return null;
  for (const x of [-board, -34, 0, 32, board - 8]) { const e = u - x; if (e >= 0 && e < 8) return e < 1 || e > 7 ? VOID : e < 3 ? '#8a6440' : grain(e * 3, up * 0.3, 5) ? '#2a1c14' : '#553a26'; }
  for (const x of [-50, 14]) if (u > x && u < x + 40 && up < 15) { const e = Math.min(u - x, x + 40 - u, 15 - up); return e < 1.2 || up < 1 ? VOID : up > 11 ? '#8a6440' : Math.floor(up) % 5 ? '#6e4c30' : '#3d2a1d'; }
  const t = ((u + 200) % 34) - 20; if (Math.abs(t) < 8 && a < 58 && a > 9 && up > 8) return Math.abs(t) > 7 ? VOID : Math.floor(t + 30) % 5 ? '#3d2a1d' : '#17141a';
  return VOID;
}
/** A crow, sitting: its feet at x, y. */
const CROW = ['..##....', '.#o##...', '#####...', '..#####.', '..######', '...####.', '....#.##'];
function crow(put, x, y, turned) { for (let j = 0; j < CROW.length; j++) for (let i = 0; i < 8; i++) { const c = CROW[j][turned ? 7 - i : i]; if (c !== '.') put(x + i - 4, y - CROW.length + j + 1, c === 'o' ? '#c49a5c' : j < 4 && CROW[j - 1]?.[turned ? 7 - i : i] === '.' ? '#3a4652' : VOID); } }

/** The whole paint: { width, height, data }. */
export function paintGallows() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.5, seed: 61 }), { mask: pool } = rockMask(ROWS, (c) => c === '~', { soft: 12, stray: 0.4, seed: 67 });
  for (let i = 0; i < pool.length; i++) if (rock[i]) pool[i] = 0;
  keepDry(ROWS, pool);
  const f = faces(rock, W, H), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), lip = farFrom(pool, W, H, 0), data = Buffer.alloc(W * H * 4, 255);
  const high = (i) => (f.rise[i] ? Math.round(Math.min(TALL, f.deep[i] * 0.6)) : 0), down = new Uint16Array(W * H);
  for (let px = 0; px < W; px++) for (let py = 0, k = 0; py < H; py++) { const i = py * W + px; k = pool[i] ? k + 1 : 0; down[i] = k; }
  /* where a gibbet can stand: on a bank, a face under it, room for all of it, and open ground for its shadow */
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && rock[y * W + x];
  const spots = []; GIBBETS.length = 0;
  for (let y = 80; y < H - 60; y += 6) for (let x = 60; x < W - 60; x += 6) {
    const i = y * W + x; if (!solid(x, y) || !f.rise[i] || f.rise[i] < high(i) + 5 || f.rise[i] > high(i) + 16) continue;
    if (Math.hypot(x - FOOT[0] * T, y - FOOT[1] * T) < 190) continue;
    let room = true; for (let v = 0; v < 112 && room; v += 8) for (let u = -52; u <= 52; u += 13) if (!solid(x + u, y - v)) { room = false; break; }
    let open = 0; for (let v = 20; v < 120; v += 10) { const sx = Math.round(x + v * SUN[0] + f.rise[i] * 0.4), sy = Math.round(y + f.rise[i] + v * SUN[1]); if (sx < W && sy < H && !rock[sy * W + sx] && !pool[sy * W + sx]) open++; }
    if (open > 2) spots.push([open + (room ? 3 : 0) + hash2(x, y, 151) * 2, x, y, f.rise[i], room]);
  }
  spots.sort((a, b) => b[0] - a[0]);
  for (const [, x, y, drop, room] of spots) {
    if (GIBBETS.some((g) => Math.hypot(g[0] * T - x, (g[1] * T - y) * 1.3) < (room ? 118 : 150))) continue;
    const n = GIBBETS.length, tall = room ? 92 + Math.round(hash2(n, 1, 152) * 16) : 56, kind = room ? [0, 1, 0, 1, 2, 0, 1][n % 7] : 2; GIBBETS.push([x / T, y / T, tall, kind, hash2(n, 2, 152) > 0.4 ? 1 : -1, drop]);
  }
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; let c;
    if (pool[i]) c = trenchAt(px, py, down[i], lip[i]);
    else if (!rock[i]) c = floorAt(px, py, toRock[i], noise(px, py, 15, 17));
    else { const tall = high(i), over = f.rise[i] ? f.rise[i] - tall : 999; c = tall && over <= 0 ? faceAt(px, f.rise[i], tall) : topAt(px, py, Math.min(deep[i], over > 0 ? over : 999)); }
    data.set(rgb(c), i * 4);
  }
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (solid(x, y)) data.set(rgb(c), (y * W + x) * 4); };
  /* the gibbets, furthest first */
  for (const g of [...GIBBETS].sort((a, b) => a[1] - b[1])) {
    const x = Math.round(g[0] * T), y = Math.round(g[1] * T);
    for (let v = -1; v < g[2] + 9; v++) for (let u = -64; u <= 64; u++) { const c = gibbetAt(u, v, g); if (c) put(x + u, y - v, c); }
    for (let u = -13; u < 14; u++) for (let v = 0; v < 7; v++) if (Math.hypot(u / 13, (v - 1) / 5) + (noise(u, v + g[2], 5, 153) - 0.5) * 0.4 < 1) put(x + u, y + 3 - v, v > 4 ? '#c4ccd2' : v > 2 ? '#8a9aa8' : '#5c6c7a');
    for (let k = 0; k < 2; k++) if (g[3] !== 2 && hash2(g[2], k, 154) > 0.36) crow(put, x + g[4] * (6 + k * 15 + hash2(g[2], k, 155) * 8), y - g[2] - 4, hash2(g[2], k, 156) > 0.5);
  }
  /* and his */
  const gx = FOOT[0] * T + 2, gy = FOOT[1] * T + 4;
  for (let up = 0; up < 152; up++) for (let u = -108; u <= 108; u++) { const c = gallowsAt(u, up); if (c) put(gx + u, gy - up, c); }
  for (const [u, t] of [[-88, 0], [-61, 1], [-30, 0], [12, 1], [48, 1], [84, 0]]) crow(put, gx + u, gy - 150, t);
  return { width: W, height: H, data };
}


if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'gallows-ground', place: 'Gallowgate', set: 'gallows' }, snowed = (c) => { const [r, g, b] = rgb(c); return g > r && g > b ? (g > 0x60 ? '#c4ccd2' : g > 0x44 ? '#8a9aa8' : '#5c6c7a') : null; };
    twin({ ...mine, id: 'gg_winter_gibbets', of: 'gallows/gg_gibbet_row', hues: snowed, what: 'the gibbets on their mound, the grass on it under snow' });
    twin({ ...mine, id: 'gg_bank_torch', of: 'hold/kh_wall_torch', what: 'a torch the body-takers dig by' });
  }
  runPainter({ tool: 'gallows-ground', place: 'Gallowgate', set: 'gallows', sheet: 'gallowgate_ground', paint: paintGallows });
}
