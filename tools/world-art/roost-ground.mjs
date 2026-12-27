// ════════════════════════════════════════════════════════════════════════
// tools/world-art/roost-ground.mjs — THE WYVERN ROOST'S OWN GROUND (2026-12-27). It was a grey floor with a brown path round it.
//
//   the sky      there is no wall round this place: the rock stops, and the last of the sun is on the tops of the clouds
//   the crag     red rock in bands, straight up out of the road, clawed white where they land
//   the nest     whole pines, a wagon or two, and what was in the wagons, woven round the bowl; the Brood Wyvern sits in it
//   the old one  whatever laid the first egg here died on the crag over it, and nobody has moved her
//   the burn     where they learn to breathe: black glass, and it hasn't gone out
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/wyvern_roost/grid.js) is not touched.
//   node tools/world-art/roost-ground.mjs           writes art/world/roost/wyvern_roost_ground.png and the pieces (then build.mjs --set roost)
//   node tools/world-art/roost-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { log } from './logwork.mjs';
import { T, calmOf, lanesOf, runPainter, twin } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/wyvern_roost/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T;
const calm = calmOf([[12.4, 29.4, 4.4, 2.8, 'scree'], [10.4, 10.4, 4.4, 2.8, 'ledges'], [31.4, 6.4, 4.6, 2.6, 'bull'], [50.4, 11.4, 4.6, 3, 'burnt'], [47.4, 30.4, 4.8, 2.8, 'saddle'], [29.4, 20.4, 5, 2.6, 'nests']]);
const DIM = { '#cfa25c': '#8a6440', '#c49a5c': '#8a6440', '#a88457': '#6e4c30', '#8a6440': '#553a26', '#6e4c30': '#3d2a1d', '#553a26': '#3d2a1d', '#4a2e18': '#2a1c14', '#3d2a1d': '#2a1c14', '#2a1c14': '#17141a', '#6b7a38': '#4a5a2a', '#4a5a2a': '#16241a', '#8a867d': '#4f4e52', '#6a6865': '#3a3a3e', '#4f4e52': '#2c2e33', '#3a3a3e': '#231d1f', '#2c2e33': '#17141a', '#231d1f': '#17141a', '#17141a': VOID, '#8a9aa8': '#5c6c7a', '#5c6c7a': '#3a4652', '#3a4652': '#1a2c44', '#1a2c44': '#17141a' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };
const mod = (a, n) => ((a % n) + n) % n;

/** The rock the edge of the map can reach is not rock: it is where the crag stops. */
const SKY = (() => {
  const out = ROWS.map((r) => new Uint8Array(r.length)), todo = []; const go = (x, y) => { if (x >= 0 && y >= 0 && x < GW && y < GH && !out[y][x] && ROWS[y][x] === '#') { out[y][x] = 1; todo.push([x, y]); } };
  for (let x = 0; x < GW; x++) { go(x, 0); go(x, GH - 1); } for (let y = 0; y < GH; y++) { go(0, y); go(GW - 1, y); }
  while (todo.length) { const [x, y] = todo.pop(); go(x + 1, y); go(x - 1, y); go(x, y + 1); go(x, y - 1); }
  return ROWS.map((r, y) => [...r].map((c, x) => (out[y][x] ? '*' : c)).join(''));
})();

/* ── the sky ────────────────────────────────────────────────────────── */
const BANK = 58, PUFF = 50;
/** How high a bank of cloud `k` stands at px, and which way it faces there (-1 the sun, 1 away). */
function puff(px, k, big = 1) {
  let high = 0, face = 0; const j0 = Math.floor(px / PUFF);
  for (let j = j0 - 2; j <= j0 + 3; j++) { const r = (14 + hash2(j, k, 11) ** 1.6 * 48) * big, cx = (j + hash2(j, k, 12)) * PUFF, d = px - cx; if (Math.abs(d) < r) { const h = Math.sqrt(r * r - d * d) * 0.8 - 6; if (h > high) { high = h; face = d / r; } } }
  return [high, face];
}
/** Cloud at a px: `far` px from any footing. */
function cloudAt(px, py, far) {
  for (let k = Math.floor(py / BANK) + 2; k > py / BANK - 3; k--) {
    const [high, face] = puff(px, k), top = k * BANK + (hash2(k, 1, 13) - 0.5) * 20 + (noise(px, k * 90, 130, 14) - 0.5) * 60 - high, d = py - top; if (d < 0) continue;
    const g = noise(px, py, 9, 15), open = noise(px, py * 1.5, 250, 16), lump = noise(px, py * 1.4, 44, 17), v = 1.02 - d / 62 - face * 0.07 * Math.max(0, 1 - d / 26) + (g - 0.5) * 0.16 + (lump - 0.5) * 0.7 - Math.max(0, open - 0.54) * 1.7, n = far + (lump - 0.5) * 120 > 190 ? 1 : 0;
    if (d < 1.4 && high > 1) return dim(face < 0.42 ? '#cfa25c' : '#5c6c7a', n); if (d < 3.4 && face < 0.12 && high > 1) return dim('#a88457', n);
    return dim(v > 0.86 ? '#5c6c7a' : v > 0.5 ? '#3a4652' : v > 0.12 ? '#1a2c44' : '#17141a', n);
  }
  return VOID;
}
/* other tops, a long way off: [x, the cloud it stands in (y), half as wide, how tall] in tiles */
const PEAKS = [[2.6, 5.4, 2.2, 4.4], [15.4, 4.2, 1.7, 2.6], [22.6, 2.8, 1.5, 2], [47.6, 3.6, 2, 2.9], [56.6, 5, 1.8, 3.6], [1.6, 25.6, 1.5, 4], [29.6, 36, 2.8, 5.4], [24.4, 38.6, 1.8, 2.8], [35, 38.8, 1.9, 3.4], [57.8, 28.4, 1.4, 3.4]];
function peakAt(px, py) {
  for (const [x, y, hw, tall] of PEAKS) {
    const up = y * T - py, t = up / (tall * T), k = Math.round(x * 7); if (up < 0 || t > 1) continue;
    const u = px - x * T - (noise(1, py, 26, k) - 0.5) * 16, half = hw * T * (1 - t) ** 0.8 * (0.86 + noise(px, py, 16, k + 1) * 0.3); if (Math.abs(u) > half) continue;
    const [mist] = puff(px, 900 + k, 0.7); if (up < mist - 2) return null; const ridge = u + (noise(px, py, 12, k + 2) - 0.5) * 16, g = noise(px * 1.6, py * 0.7, 9, k + 3);
    return Math.abs(u) > half - 1.6 && u < 0 ? '#cfa25c' : ridge < -half * 0.3 ? (g > 0.62 ? '#8a6440' : '#553a26') : ridge < 0 ? (g > 0.6 ? '#553a26' : '#3d2a1d') : g > 0.66 ? '#2a1c14' : '#17141a';
  }
  return null;
}

/* ── the rock ───────────────────────────────────────────────────────── */
const BEDS = ['#553a26', '#6e4c30', '#4a2e18', '#553a26', '#4f4e52', '#6e4c30', '#3d2a1d', '#553a26'];
/** A face of it, in bands: `down` px from the top, `way` how far down it goes. */
function faceAt(px, down, way, seed) {
  const z = down + (noise(px, down, 60, seed) - 0.5) * 18 + noise(px, 1, 9, seed + 1) * 3, k = Math.floor(z / 15 + hash2(Math.floor(z / 45), 1, seed) * 0.6), y = mod(z, 15), rib = noise(px * 1.4, down * 0.13, 11, seed + 2), g = noise(px, down, 5, seed + 3), low = down / way;
  if (down < 2) return '#cfa25c'; if (rib < 0.24) return low > 0.6 ? VOID : '#17141a'; if (rib < 0.31) return dim(BEDS[mod(k, 8)], 2);
  if (y < 1.4 && rib > 0.4) return low > 0.7 ? '#6e4c30' : '#a88457'; if (y > 13.4) return '#231d1f';
  return dim(BEDS[mod(k, 8)], (rib > 0.66 && g > 0.4 ? -0 : g > 0.72 ? 1 : 0) + (low > 0.72 ? 1 : 0) + (rib > 0.5 ? 0 : 1));
}
/** Three claws, where something this size has landed: `a`, `b` px in its own cell. */
function clawAt(px, py, seed, odds) {
  const n = Math.floor(px / 118), m = Math.floor(py / 84), p = hash2(n, m, seed); if (p > odds) return null; const lean = (hash2(n, m, seed + 1) - 0.5) * 1.4, a = px - n * 118 - 40 - hash2(n, m, seed + 2) * 40, b = py - m * 84 - 14, len = 34 + hash2(n, m, seed + 3) * 16; if (b < 0 || b > len) return null;
  for (let k = 0; k < 3; k++) { const d = Math.abs(a - k * 9 - b * lean - Math.sin(b / len * 3) * 2), half = 2 * Math.sin(b / len * 3.1); if (d < half) return d < half - 1 ? 1 : 2; }
  return null;
}
const TALL = 104;
function topAt(px, py, edge) {
  const far = edge + (noise(px, py, 70, 31) - 0.5) * 60, s = stone(px, py, 64, 42, 32, 12), p = hash2(s.id, 1, 33), g = noise(px, py, 6, 34), n = far > 120 ? 2 : far > 40 ? 1 : 0; if (edge < 1.8) return '#cfa25c';
  const claw = clawAt(px, py, 35, 0.4); if (claw && n < 2) return claw === 1 ? '#a88457' : '#17141a';
  return dim(s.edge < 1.8 ? '#17141a' : s.edge < 4 && s.lit ? '#8a6440' : noise(px, py, 28, 36) > 0.66 ? (g > 0.5 ? '#4a5a2a' : '#3d2a1d') : p > 0.6 ? (g > 0.6 ? '#6e4c30' : '#553a26') : g > 0.66 ? '#553a26' : '#4a2e18', n);
}

/* ── what is underfoot ──────────────────────────────────────────────── */
/** The shelf: plates of it, and the grass the wind has left. */
function shelfAt(px, py, quiet) {
  const s = stone(px, py, 52, 36, 41, 9), p = hash2(s.id, 1, 42), g = noise(px, py, 5, 43), dry = noise(px, py, 64, 44) * 0.8 + noise(px, py, 12, 45) * 0.3 - quiet * 0.14;
  if (dry > 0.6) {   // bent flat, all one way
    const n = Math.floor(py / 5), x = px + Math.floor(hash2(n, 1, 46) * 17), k = Math.floor(x / 17), a = x - k * 17, blade = a < 7 + hash2(n, k, 47) * 7 && Math.abs(mod(py, 5) - 2 + a * 0.12) < 0.9, q = hash2(n, k, 48);
    return blade && q > 0.24 ? (a < 2 ? '#2a1c14' : q > 0.84 ? '#a88457' : q > 0.6 ? '#6b7a38' : '#4a5a2a') : g > 0.6 ? '#3d2a1d' : '#2a1c14';
  }
  const claw = clawAt(px, py, 49, 0.3 - quiet * 0.2); if (claw) return claw === 1 ? '#231d1f' : '#8a6440';
  if (s.edge < 1.6) return '#17141a'; if (s.edge < 3.4) return s.lit ? '#8a6440' : '#2a1c14';
  return p > 0.7 ? (g > 0.6 ? '#6e4c30' : '#553a26') : p > 0.36 ? (g > 0.34 ? '#553a26' : '#3d2a1d') : g > 0.6 ? '#553a26' : '#4a2e18';
}
const PASS = [[-1, 31.4], [8, 31.2], [11.6, 27.6], [9.2, 21], [8.8, 15], [12.4, 9.6], [22, 7.8], [40, 8.6], [49, 11.6], [53, 17.6], [53.4, 24], [50.4, 29], [54, 32.6], [61, 32.8]], lane = lanesOf([bend(PASS)]);
/** The same way with its corners walked off. */
function bend(way) { const at = (k) => way[Math.max(0, Math.min(way.length - 1, k))], out = []; for (let k = 0; k < way.length - 1; k++) for (let n = 0; n < 6; n++) { const t = n / 6, [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)]; out.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t))); } return [...out, way[way.length - 1]]; }
function roadAt(px, py, quiet) {
  const d = lane(px, py) + (noise(px, py, 46, 51) - 0.5) * 13, rut = Math.abs(d - 13), g = noise(px, py, 5, 52), s = stone(px, py, 12, 9, 53, 4), p = hash2(s.id, 1, 54);
  if (rut < 3.4 + g * 1.6 && noise(px, py, 38, 55) > 0.44) return rut > 2.8 + g * 1.6 ? '#6e4c30' : g > 0.6 ? '#2a1c14' : '#231d1f';
  const claw = clawAt(px, py, 56, 0.44 - quiet * 0.3); if (claw) return claw === 1 ? '#231d1f' : '#8a6440';
  if (p > 0.93 - (d > 40 ? 0.06 : 0)) return s.edge < 1.1 ? '#2a1c14' : s.edge < 2.6 && s.lit ? '#a88457' : p > 0.97 ? '#6a6865' : '#6e4c30';
  return noise(px, py, 36, 57) > 0.6 ? (g > 0.5 ? '#6e4c30' : '#553a26') : g > 0.3 ? '#553a26' : '#3d2a1d';
}
/** Burnt to glass: `in_` px inside the burn. */
function burnAt(px, py, in_, quiet) {
  const s = stone(px, py, 46, 31, 61, 14), t = stone(px, py, 17, 12, 65, 6), p = hash2(s.id, 1, 62), g = noise(px, py, 5, 63), hot = noise(px, py, 52, 64) + Math.min(0, in_ - 30) / 90;
  if (s.edge < 1.7) return hot > 0.56 - (quiet ? 0 : 0.05) ? (hot > 0.7 ? '#ffd36a' : hot > 0.63 ? '#f2a03a' : '#c23a2a') : VOID; if (s.edge < 3.2 && hot > 0.6) return '#5e1a1f';
  if (s.edge < 3.4) return s.lit ? '#6a6865' : '#17141a'; if (t.edge < 0.9 && p > 0.44) return '#17141a'; return p > 0.7 ? (g > 0.5 ? '#3a3a3e' : '#2c2e33') : g > 0.66 ? '#2c2e33' : '#231d1f';
}

/* ── the nest, and the one over it ──────────────────────────────────── */
const NEST = [29.4 * T, 20.3 * T, 6.5 * T, 3.5 * T], nest = (px, py) => Math.hypot((px - NEST[0]) / NEST[2], (py - NEST[1]) / NEST[3]);
function liningAt(px, py) {
  const n = Math.floor(py / 6), x = px + Math.floor(hash2(n, 1, 71) * 29), k = Math.floor(x / 29), a = x - k * 29, q = hash2(n, k, 72), up = mod(py, 6) - 3 + (a - 14) * (q - 0.5) * 0.3, g = noise(px, py, 5, 73);
  return a > 3 && a < 12 + q * 14 && Math.abs(up) < 0.8 ? (q > 0.8 ? '#a88457' : q > 0.5 ? '#8a6440' : '#6e4c30') : g > 0.55 ? '#3d2a1d' : '#2a1c14';
}
const BARKS = [{ bark: ['#17141a', '#2a1c14', '#3d2a1d', '#553a26', '#8a6440'] }, { bark: ['#17141a', '#2a1c14', '#553a26', '#6e4c30', '#a88457'] }, { bark: ['#17141a', '#231d1f', '#3a3a3e', '#4f4e52', '#8a867d'] }];
function weave(put) {
  const rods = []; for (let k = 0; k < 190; k++) { const a = hash2(k, 1, 81) * Math.PI * 2, south = Math.sin(a); if (south > 0.45 && hash2(k, 2, 81) > 0.5) continue; const r = 0.92 + hash2(k, 3, 81) * 0.24, x = NEST[0] + Math.cos(a) * NEST[2] * r, y = NEST[1] + Math.sin(a) * NEST[3] * r, t = Math.atan2(Math.cos(a) * NEST[3], -Math.sin(a) * NEST[2]) + (hash2(k, 4, 81) - 0.5) * 0.9, half = 20 + hash2(k, 5, 81) * 36; rods.push([y + hash2(k, 6, 81) * 14, x - Math.cos(t) * half, y - Math.sin(t) * half * 0.8, x + Math.cos(t) * half, y + Math.sin(t) * half * 0.8, 2.2 + hash2(k, 7, 81) ** 2 * 4.4, k]); }
  for (const [, x0, y0, x1, y1, r, k] of rods.sort((a, b) => a[0] - b[0])) { for (let s = 0; s <= 40; s++) for (let b = 0; b < 4; b++) put(x0 + (x1 - x0) * s / 40, y0 + (y1 - y0) * s / 40 + r + b, '#17141a'); log(put, x0, y0, x1, y1, r, k, BARKS[k % 7 === 0 ? 2 : k % 3 ? 0 : 1]); }
}
function egg(put, x, y, r, seed) { for (let a = -r - 1; a <= r + 1; a++) for (let b = -r * 1.4 - 1; b <= r * 1.2 + 1; b++) { const d = Math.hypot(a / r, b / (b < 0 ? r * 1.4 : r * 1.15)); if (d > 1.12) continue; put(x + a, y + b, d > 0.96 ? VOID : a + b * 0.6 < -r * 0.5 ? '#e6dcbc' : a + b * 0.5 > r * 0.6 ? '#8a867d' : hash2((x + a) >> 1, (y + b) >> 1, seed) > 0.84 ? '#8a6440' : '#c9bfa0'); } }
/** A bone from one place to another, thick at the ends. */
function bone(put, x0, y0, x1, y1, r) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)), nx = -(y1 - y0) / n, ny = (x1 - x0) / n, sun = nx + ny * 1.2 < 0 ? 1 : -1;
  for (const pass of [0, 1]) for (let s = 0; s <= n * 2; s++) { const t = s / n / 2, half = r * (0.72 + 0.5 * Math.abs(t - 0.5) ** 1.5 * 2.4) + (pass ? 0 : 1.3); for (let b = -half; b <= half; b += 0.5) { const l = b * sun / half; put(x0 + (x1 - x0) * t + nx * b, y0 + (y1 - y0) * t + ny * b + (pass ? 0 : 0.6), pass ? (l > 0.3 ? '#e6dcbc' : l > -0.4 ? '#c9bfa0' : '#8a867d') : '#17141a'); } }
}
function chain(put, pts, r0, r1, step) {   // a run of small bones: a neck, a tail
  let left = 0, all = 0; for (let k = 0; k < pts.length - 1; k++) all += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); let gone = 0;
  for (let k = 0; k < pts.length - 1; k++) { const [ax, ay] = pts[k], [bx, by] = pts[k + 1], n = Math.hypot(bx - ax, by - ay); for (; left < n; left += step) { const t = left / n, r = r0 + (r1 - r0) * (gone + left) / all, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, u = (bx - ax) / n, v = (by - ay) / n; bone(put, x + v * r * 1.5, y - u * r * 1.5, x - v * r * 1.5, y + u * r * 1.5, Math.max(1, r * 0.42)); bone(put, x - u * step * 0.4, y - v * step * 0.4, x + u * step * 0.4, y + v * step * 0.4, r * 0.7); } left -= n; gone += n; }
}
function oldMother(put) {
  const P = (x, y) => [x * T, y * T], b = (a, c, r) => bone(put, a[0], a[1], c[0], c[1], r), hip = P(14.8, 18.5), chest = P(18.5, 16);
  chain(put, [hip, P(13.6, 19.5), P(12, 19.9), P(10.7, 19.3), P(10.5, 18.2), P(11.6, 17.6)], 5.6, 1.5, 10);   // her tail
  /* a wing thrown up the rock, and one under her */
  const e1 = P(18.4, 13.2), w1 = P(21.6, 12); b(chest, e1, 5); b(e1, w1, 4.2); for (const q of [P(26.4, 11.9), P(24.6, 12.9), P(22.8, 14.4), P(20.2, 14.6)]) b(w1, q, 2.6);
  const e2 = P(16, 15.9), w2 = P(14.6, 16.6); b(P(17.6, 16.3), e2, 4.4); b(e2, w2, 3.6); for (const q of [P(11.8, 17.2), P(12.2, 18.4), P(13.4, 18.4)]) b(w2, q, 2.2);
  for (let k = 0; k < 8; k++) { const t = k / 7, x = hip[0] + (chest[0] - hip[0]) * (0.2 + t * 0.78), y = hip[1] + (chest[1] - hip[1]) * (0.2 + t * 0.78), l = 34 + Math.sin(t * 2.6) * 26; bone(put, x, y, x + 15, y + l * 0.56, 2.3); bone(put, x + 15, y + l * 0.56, x + 8, y + l, 1.9); bone(put, x, y, x - 6, y - l * 0.3, 2); }
  chain(put, [hip, P(16.6, 17), chest], 6.4, 6.4, 11); b(hip, P(16.4, 20), 4); b(P(16.4, 20), P(15.4, 21), 3);
  chain(put, [chest, P(19.9, 15.5), P(21, 16.1), P(21.3, 17.3)], 5.8, 4.2, 10);                      // and her neck, down over the edge
  /* the skull, looking at the nest */
  const [sx, sy] = P(21.5, 18.5), c = Math.cos(0.36), s = Math.sin(0.36), at = (u, v, col) => put(sx + (u * c - v * s) * 1.3, sy + (u * s + v * c) * 1.3, col);
  for (const [v0, k] of [[-9, 1], [-5, 0.8]]) for (const pass of [0, 1]) for (let t = 0; t <= 1; t += 0.01) { const u = -14 - t * 30, v = v0 - Math.sin(t * 1.9) * 15 * k, r = 4.2 * (1 - t) + 1; for (let a = -r - 1; a <= r + 1; a += 0.5) for (let q = -r - 1; q <= r + 1; q += 0.5) { const d = Math.hypot(a, q); if (d <= r + 1 - pass) at(u + a, v + q, !pass ? '#17141a' : q < -r * 0.2 ? '#c9bfa0' : '#8a867d'); } }
  for (let u = -20; u <= 38; u += 0.5) { const half = u < 4 ? 14 * Math.sqrt(Math.max(0, 1 - ((u - 4) / 25) ** 2)) : 14 - (u - 4) * 0.26 - (u > 32 ? (u - 32) * 0.7 : 0); for (let v = -half; v <= half; v += 0.5) { const e = half - Math.abs(v), k = v / half; at(u, v, e < 1.2 || u > 37 ? '#17141a' : Math.abs(k - 0.34) < 0.07 && u > 0 ? '#17141a' : k > 0.42 && u > 2 && mod(u, 6) < 2 ? '#17141a' : k < -0.4 ? '#e6dcbc' : k < 0.3 ? '#c9bfa0' : '#aaa49a'); } }
  for (let u = -5; u <= 7; u += 0.5) for (let v = -8; v <= 1; v += 0.5) if (Math.hypot((u - 1) / 6, (v + 3.4) / 4.4) < 1) at(u, v, Math.hypot((u - 1) / 6, (v + 3.4) / 4.4) > 0.8 ? '#6a6865' : VOID); for (let u = 27; u <= 32; u++) for (let v = -5; v <= -2; v++) at(u, v, '#17141a');
}

/** The whole paint: { width, height, data }. */
export function paintRoost() {
  const { mask: sky } = rockMask(SKY, (c) => c === '*', { soft: 10, stray: 0.4, seed: 21 }), { mask: rock } = rockMask(SKY, (c) => c === '#', { soft: 10, stray: 0.44, seed: 22 }), { mask: road } = rockMask(ROWS, (c) => c === ':', { soft: 14, stray: 0.6, seed: 23 }), { mask: burn } = rockMask(ROWS, (c) => c === ',', { soft: 16, stray: 0.6, seed: 24 });
  for (let i = 0; i < sky.length; i++) if (rock[i]) sky[i] = 0;
  const f = faces(rock, W, H), inSky = farFrom(sky, W, H, 0), toSky = farFrom(sky, W, H, 1), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), inBurn = farFrom(burn, W, H, 0), toBurn = farFrom(burn, W, H, 1), data = Buffer.alloc(W * H * 4, 255), drop = new Uint16Array(W);
  const high = (i) => (f.rise[i] ? Math.round(Math.min(TALL, f.deep[i] * 0.6)) : 0), put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < W && y < H) data.set(rgb(c), (y * W + x) * 4); };
  drop.fill(999);
  for (let py = 0; py < H; py++) {
    let east = 999;
    for (let px = 0; px < W; px++) {
      const i = py * W + px, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0; let c; east = rock[i] ? 0 : east + 1; drop[px] = sky[i] ? Math.min(999, drop[px] + 1) : 0;
      if (sky[i]) {
        const d = drop[px], [mist, face] = puff(px, 700, 1.1), way = 96 + (noise(px, 1, 90, 25) - 0.5) * 50 - mist;
        if (d < way) c = faceAt(px, d, 118, 26); else if (d < way + 2 && d < 200) c = face < 0.42 ? '#cfa25c' : '#5c6c7a'; else if (d < way + 16 - Math.abs(face) * 8 && d < 200) c = face < 0 ? '#5c6c7a' : '#3a4652';
        else c = inSky[i] < 2.4 ? '#17141a' : peakAt(px, py) || cloudAt(px, py, inSky[i]);
      } else if (rock[i]) { const tall = high(i), over = f.rise[i] ? f.rise[i] - tall : 999; if (tall && over <= 0) { c = faceAt(px, tall - f.rise[i], tall, 27); const claw = clawAt(px, py, 28, 0.5); if (claw && f.rise[i] < tall - 5 && f.rise[i] > 16) c = claw === 1 ? '#c49a5c' : '#17141a'; if (f.rise[i] < 2.4) c = VOID; } else c = topAt(px, py, Math.min(deep[i], over > 0 ? over : 999)); }
      else {
        const foot = toRock[i], blot = noise(px, py, 15, 29), lip = toSky[i]; c = shelfAt(px, py, quiet); if (road[i]) c = roadAt(px, py, quiet); if (burn[i]) c = burnAt(px, py, inBurn[i], quiet > 0.4); else { const soot = toBurn[i] + (noise(px, py, 34, 66) - 0.5) * 60; c = dim(c, soot < 8 ? 2 : soot < 26 ? 1 : 0); }
        const n = nest(px, py) + (noise(px, py, 22, 30) - 0.5) * 0.14; if (n < 1.12) c = liningAt(px, py);
        /* it breaks off at the edge */
        if (lip < 12 + blot * 10) { const s = stone(px, py, 17, 12, 37, 5), p = hash2(s.id, 1, 38); if (lip < 2) c = '#cfa25c'; else if (p > lip / 26) c = s.edge < 1.2 ? '#17141a' : s.edge < 3 && s.lit ? '#a88457' : p > 0.5 ? '#6e4c30' : '#553a26'; }
        if (foot < 30 && quiet < 0.5) { const s = stone(px, py, 13, 10, 39, 4), p = hash2(s.id, 1, 40); if (p > 0.3 + foot / 34) c = s.edge < 1 ? '#17141a' : s.lit && s.edge < 3 ? '#a88457' : p > 0.7 ? '#6e4c30' : '#3d2a1d'; }
        if (foot < 2.4) c = VOID; else if (foot < 6 + blot * 6) c = dim(c, 2); else if (east < 78 + (noise(px, py, 40, 74) - 0.5) * 40 || foot < 12 + blot * 7) c = dim(c);   // the crag's shadow lies east
      }
      data.set(rgb(c), i * 4);
    }
  }
  oldMother((x, y, c) => { if (rock[Math.round(y) * W + Math.round(x)]) put(x, y, c); });
  weave((x, y, c) => { const i = Math.round(y) * W + Math.round(x); if (!rock[i] && !sky[i]) put(x, y, c); });
  for (const [x, y, r, k] of [[24.9, 18.9, 8, 1], [25.7, 19.5, 9, 2], [24.6, 19.9, 8, 3], [33.7, 21.4, 8, 4], [34.3, 20.7, 7, 5]]) { for (let a = -r - 4; a < r + 5; a++) for (let b = 2; b < r + 5; b++) if (Math.hypot(a / (r + 4), (b - 3) / (r + 1)) < 1) put(x * T + a, y * T + b, '#17141a'); egg(put, x * T, y * T, r, k); }
  return { width: W, height: H, data };
}

/* the trees with the sun going off them, and the stones in the crag's own red */
const LEAF = ['#17141a', '#16241a', '#1f3322', '#2c4a2c', '#4a5a2a', '#6b7a38'], RED = ['#17141a', '#2a1c14', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440', '#a88457', '#c49a5c'], lightness = (h) => { const [r, g, b] = rgb(h); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
const late = (h) => { const [r, g] = rgb(h), l = lightness(h); return l < 0.06 ? VOID : g > r ? LEAF[Math.min(5, Math.floor(l * 11))] : RED[Math.min(5, 1 + Math.floor(l * 10))]; }, red = (h) => (lightness(h) < 0.06 ? VOID : RED[Math.min(7, Math.floor(lightness(h) * 9.6))]);

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'roost-ground', place: 'Wyvern Roost', set: 'roost' };
    twin({ ...mine, id: 'wr_wind_pine', of: 'townside/town_bent_pine', hues: { '#4a5a2a': '#2c4a2c', '#1f3322': '#16241a', '#2c4a2c': '#1f3322', '#6b7a38': '#4a5a2a' }, what: 'a pine at the edge, leaning the way the wind goes' });
    twin({ ...mine, id: 'wr_crag_pine', of: 'common/pine', material: 'native', hues: late, what: 'the pines in the lee of the crag' });
    twin({ ...mine, id: 'wr_snag', of: 'char/cw_black_stump', hues: { '#231d1f': '#2a1c14', '#2c2e33': '#3d2a1d', '#3a3a3e': '#6e4c30', '#4f4e52': '#a88457', '#4a4d54': '#8a6440' }, what: 'what is left of the pines the nest is made of' });
    twin({ ...mine, id: 'wr_red_boulder', of: 'roost/wr_boulder', hues: red, what: 'rock that came down off the crag' });
    twin({ ...mine, id: 'wr_hot_glass', of: 'pyre/pf_ember_pile', what: 'where the last breath landed, not out yet' });
  }
  runPainter({ tool: 'roost-ground', place: 'Wyvern Roost', set: 'roost', sheet: 'wyvern_roost_ground', paint: paintRoost });
}
