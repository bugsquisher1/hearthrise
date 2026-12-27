// ════════════════════════════════════════════════════════════════════════
// tools/world-art/salt-ground.mjs — THE SALTINGS' OWN GROUND (2026-12-27). It was gray floor with teal squares in it.
//
//   the pans     black and still, and the whole of the night sky lying in them: the stars, the pale road across them, and the moon in the biggest
//   the crust    salt, dried in plates, bright under that moon; raked up into cones where a pan is being cleared
//   the shed     one pan of iron over a bed of the Pyre Field's coals, boiling white
//   the hills    what a hundred winters of it comes to, heaped up all round, with a candle in every hole the priests cut
//   the chapel   Ancel's, carved out of the salt itself at the head of the flat: columns, saints, and a door with a fire behind it
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/the_saltings/grid.js) is not touched.
//   node tools/world-art/salt-ground.mjs           writes art/world/saltings/the_saltings_ground.png and the pieces (then build.mjs --set saltings)
//   node tools/world-art/salt-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { T, calmOf, cellAt, keepDry, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/the_saltings/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
const calm = calmOf([[10.4, 31.2, 5.4, 3, 'cold'], [28.4, 32.8, 5.4, 2.4, 'shed'], [49.4, 31, 5.4, 3, 'crust'], [30.4, 18, 5, 2.6, 'spring'], [50.4, 7.2, 5, 2.8, 'coal'], [19.2, 6.6, 5, 2.4, 'chapel']]);
const DIM = { '#e6dcbc': '#c4ccd2', '#c8e6e0': '#c4ccd2', '#c4ccd2': '#8a9aa8', '#969aa1': '#6e727a', '#6e727a': '#4a4d54', '#4a4d54': '#2c2e33', '#8a9aa8': '#5c6c7a', '#5c6c7a': '#3a4652', '#3a4652': '#2c2e33', '#2c2e33': '#17141a', '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#3a3a3e': '#231d1f', '#231d1f': '#17141a', '#17141a': VOID, '#dcae86': '#b5835f', '#b5835f': '#6e4c30' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };

/* ── the sky in the pans ────────────────────────────────────────────── */
const MOON = [17.5, 22.7, 47];
/** What lies in still water at a px: the night over the whole flat, the one sky in every pan of it. `lip` px to the pan's edge. */
function skyAt(px, py, lip) {
  const lap = lip < 26 && noise(px * 0.16, py * 1.1, 6, 11) > 0.62 ? 1 : 0, y = py + (noise(px * 0.2, py * 2, 9, 12) > 0.66 ? 1 : 0);
  /* the moon, a little broken where the water moves */
  const mx = px - MOON[0] * T + (hash2(0, y >> 1, 13) > 0.72 ? (hash2(1, y >> 1, 13) > 0.5 ? 2 : -2) : 0), my = y - MOON[1] * T, m = Math.hypot(mx, my), r = MOON[2];
  if (m < r) {
    if (my > r * 0.3 && hash2(2, y >> 1, 14) > 1.16 - my / r * 0.6) return '#2b4a6a';
    const sea = noise(px, py, 26, 15) * 0.7 + noise(px, py, 9, 16) * 0.3, pit = stone(px, py, 15, 13, 17, 5); if (m > r - 1.6) return '#8a9aa8';
    return sea > 0.57 ? (sea > 0.66 ? '#8a9aa8' : '#969aa1') : pit.edge < 1.1 && hash2(pit.id, 1, 18) > 0.7 ? '#969aa1' : mx + my < -r * 0.5 ? '#e6dcbc' : '#c4ccd2';
  }
  if (my > 0 && Math.abs(mx) < r * 0.5 - (my - r) * 0.12 && my < r * 2.6 && hash2(px >> 3, y >> 1, 19) > 0.72) return my < r * 1.7 ? '#8a9aa8' : '#5c6c7a';
  /* the pale road */
  const off = (py - H * 0.5) - (px - W * 0.5) * -0.46 + (noise(px, py, 210, 21) - 0.5) * 150, wide = 170 + noise(px, py, 160, 22) * 90, in0 = 1 - Math.abs(off) / wide, dust = noise(px + py * 0.4, py, 46, 23), g = noise(px, py, 15, 24);
  const v = in0 <= 0 ? 0 : in0 * 1.24 + (g - 0.5) * 0.56 - (dust > 0.6 && Math.abs(off) < wide * 0.3 ? 0.7 : 0), glow = m < r + 40 ? (1 - (m - r) / 40) * 0.8 : 0;
  /* the stars */
  for (const [size, odds, seed] of [[6, 0.1 + Math.max(0, v) * 0.3, 31], [17, 0.34 + Math.max(0, v) * 0.24, 32], [50, 0.5, 33]]) {
    const gx = Math.floor(px / size), gy = Math.floor(y / size), p = hash2(gx, gy, seed); if (p > odds || glow > 0.3) continue;
    const sx = Math.floor(gx * size + 2 + hash2(gx, gy, seed + 10) * (size - 4)), sy = Math.floor(gy * size + 2 + hash2(gx, gy, seed + 20) * (size - 4)), a = Math.abs(px - sx), b = Math.abs(y - sy), hue = hash2(gx, gy, seed + 30);
    const hot = hue > 0.86 ? '#ffd36a' : hue > 0.7 ? '#a8e4ff' : '#c4ccd2';
    if (size === 6) { if (!a && !b) return p < odds * 0.3 ? '#c4ccd2' : '#5c6c7a'; } else if (size === 17) { if (a < 1 && b < 1) return hot; if (a + b === 1) return '#2b4a6a'; } else { if (a + b < 2) return a + b ? hot : '#c8e6e0'; if ((!a && b < 5) || (!b && a < 5)) return a + b < 3 ? '#4f7a80' : '#2b4a6a'; }
  }
  if (lap) return '#2b4a6a';
  const lit = Math.max(v, glow); return lit > 1.12 ? '#2e4a52' : lit > 0.98 ? '#3a4652' : lit > 0.62 ? '#2b4a6a' : lit > 0.3 ? '#1a2c44' : g > 0.72 ? '#1a2c44' : VOID;
}
/* the pans, each as it stands tonight: [x, y, x, y in tiles, how it is] */
const PANS = [[13, 11, 22, 16, 'raked'], [26, 10, 35, 13, 'still'], [39, 11, 47, 16, 'dry'], [51, 12, 55, 17, 'still'], [5, 13, 9, 24, 'dry'], [13, 20, 22, 27, 'still'], [39, 20, 47, 27, 'raked'], [51, 21, 55, 26, 'dry'], [27, 24, 34, 29, 'boil']];
const panOf = (px, py) => { const x = px / T, y = py / T; let best = PANS[0], d = 1e9; for (const p of PANS) { const q = Math.max(p[0] - x, x - p[2], 0) + Math.max(p[1] - y, y - p[3], 0); if (q < d) { d = q; best = p; } } return best; };
/** A cone of raked salt: `u` px off its middle, `up` px over its foot. */
function coneAt(u, up, tall, half, n) {
  const w = half * (1 - up / tall) + 1.4 * Math.sin(up * 0.9 + n), a = Math.abs(u); if (up < 0 || up > tall || a > w) return null;
  if (a > w - 1 && u > 0) return '#3a4652';
  const slip = noise(u + n * 20, up * 1.6, 5, 41); return up > tall - 3 ? '#c8e6e0' : u < -w * 0.24 + (slip - 0.5) * 5 ? (slip > 0.7 ? '#8a9aa8' : '#c4ccd2') : u < w * 0.36 + (slip - 0.5) * 6 ? '#8a9aa8' : '#5c6c7a';
}
/** `down` px from the pan's north edge, `lip` px to the nearest edge. */
function panAt(px, py, down, lip) {
  const [x0, y0, , , how] = panOf(px, py), g = noise(px, py, 5, 51);
  if (down < 9 && how !== 'boil') return down < 2 ? VOID : down > 7 ? '#5c6c7a' : Math.floor(px + hash2(1, y0, 52) * 30) % 34 < 1 ? VOID : down < 4 ? '#3d2a1d' : '#2a1c14';
  if (lip < 1.6) return how === 'boil' ? VOID : '#8a9aa8';
  if (how === 'boil') {   // brine on the boil: froth, and the fire showing up through the seams of it
    const s = stone(px, py, 13, 10, 53, 7), p = hash2(s.id, 1, 54), hot = Math.max(0, 1 - lip / 30);
    if (lip < 5) return lip < 3.4 ? '#3a3a3e' : '#17141a';
    if (s.edge < 1.2) return hot > 0.5 ? '#f2a03a' : hot > 0.24 ? '#b5835f' : '#5c6c7a';
    return s.edge < 3 && s.lit ? (hot > 0.4 ? '#ffd36a' : '#c8e6e0') : p > 0.66 ? (hot > 0.5 ? '#dcae86' : '#c4ccd2') : p > 0.24 ? (hot > 0.6 ? '#dcae86' : '#8a9aa8') : hot > 0.3 ? '#b5835f' : '#5c6c7a';
  }
  if (how === 'raked') {
    const gx = 44, gy = 40, row = Math.floor((py - y0 * T - 14) / gy);
    for (const r of [row, row + 1]) { const cx = Math.floor((px - x0 * T - (r & 1) * 22) / gx), n = cx * 7 + r, u = px - x0 * T - (r & 1) * 22 - cx * gx - gx / 2 + (hash2(cx, r, 55) - 0.5) * 8, foot = y0 * T + 14 + r * gy + 24, tall = 21 + hash2(cx, r, 56) * 6, half = 16 + hash2(cx, r, 57) * 3; if (hash2(cx, r, 58) > 0.86 || lip < 6) continue;
      const c = coneAt(u, foot - py, tall, half, n); if (c) return c;
      const under = py - foot; if (under > 0 && under < tall * 0.8 && Math.abs(u) < half * (1 - under / tall) && hash2(n, py >> 1, 59) > 0.12 + under / tall * 0.7) return under < 3 && u < 2 ? '#3a4652' : u < 0 ? '#2e4a52' : '#1a2c44'; }
  }
  if (how === 'dry') {   // going to crust, from the sides in
    const s = stone(px, py, 24, 17, 61, 9), p = hash2(s.id, 1, 62), dry = 1.12 - lip / 62 + (noise(px, py, 40, 63) - 0.5) * 0.9;
    if (p < dry) return s.edge < 1.1 ? '#1a2c44' : s.edge < 2.6 ? (s.lit ? '#c8e6e0' : '#5c6c7a') : g > 0.74 ? '#c4ccd2' : p > 0.5 ? '#8a9aa8' : '#969aa1';
    if (p < dry + 0.24 && s.edge > 3 && s.edge < 4.2) return '#4f7a80';
  }
  return skyAt(px, py, lip);
}

/* ── the floors ─────────────────────────────────────────────────────── */
/** Salt as it dries: wide plates, a ridge pushed up where two of them meet, and now and then one that is still wet. The moon is on some of it, and cloud on the rest. */
function crustAt(px, py, quiet, seed) {
  const s = stone(px, py, 50, 34, seed, 13), p = hash2(s.id, 1, seed + 1), g = noise(px, py, 5, seed + 2), high = 0.9 + noise(px, py, 22, seed + 4) * 2, shade = noise(px * 0.7 + py * 0.5, py, 210, seed + 8) + (noise(px, py, 34, seed + 9) - 0.5) * 0.34 + (p - 0.5) * 0.1 - quiet * 0.42 > 0.5, soft = noise(px, py, 60, seed + 3) + (p - 0.5) * 0.3;
  if (p > 0.9 && quiet < 0.2 && s.edge > high) {   // water standing in one, a star or two in that
    if (s.edge < high + 1.6) return '#c8e6e0'; if (s.edge < high + 3) return '#2c2e33';
    return hash2(px >> 1, py >> 1, seed + 7) > 0.98 ? '#c8e6e0' : noise(px * 0.3, py * 1.6, 9, seed + 10) > 0.6 ? '#4a4d54' : '#3a4652';
  }
  if (s.edge < high) return shade ? (s.lit ? '#5c6c7a' : '#8a9aa8') : quiet > 0.6 ? (s.lit ? '#969aa1' : '#c4ccd2') : '#c4ccd2';
  if (s.edge < high + 1.7) return shade ? '#3a4652' : quiet > 0.6 ? '#8a9aa8' : '#5c6c7a';
  const small = stone(px, py, 17, 12, seed + 5, 6); if (small.edge < 0.8 && noise(px, py, 34, seed + 6) > 0.54 + quiet * 0.14) return shade ? '#3a4652' : '#5c6c7a';
  if (hash2(px >> 1, py >> 1, seed + 7) > 0.99) return shade ? '#8a9aa8' : '#c8e6e0';
  if (shade) return soft > 0.6 && g > 0.4 ? '#6e727a' : '#5c6c7a';
  return soft > 0.66 ? (g > 0.3 ? '#969aa1' : '#8a9aa8') : soft < 0.36 && g > 0.66 && quiet < 0.6 ? '#5c6c7a' : '#8a9aa8';
}
/** The walks between the pans: boards the salt has turned gray, white where they meet the crust. */
function walkAt(px, py) {
  const y = py / T, x = px / T, across = y > 15.6 && y < 19.4 && x > 8.4 && x < 51.4, a = across ? py - 16 * T : px - (x > 30 ? 35 : y < 17 ? 22 : 23) * T, b = across ? px : py, wide = 96, k = Math.floor(b / 12), v = b - k * 12, p = hash2(k, across ? 1 : 2, 71), slip = (p - 0.5) * 9, g = noise(across ? px * 1.4 : px * 0.16, across ? py * 0.16 : py * 1.4, 3, 72);
  if (a < 2 + slip || a > wide - 2 + slip) return null;
  const crusted = noise(px, py, 20, 73) + Math.max(0, 1 - Math.min(a, wide - a) / 22) * 0.4; if (crusted > 0.8) return crusted > 0.86 ? '#c4ccd2' : '#8a9aa8';
  if (v < 1.2) return '#2c2e33';
  if (p > 0.95) return v < 3 ? '#231d1f' : '#2c2e33';
  if ((Math.abs(a - 16) < 1.2 || Math.abs(a - wide + 16) < 1.2) && v > 4 && v < 7) return '#2c2e33';
  if (a < 4 + slip || a > wide - 4 + slip) return '#4f4e52';
  return v < 2.8 ? '#aaa49a' : g > 0.72 ? '#4f4e52' : p > 0.66 ? '#8a867d' : p > 0.3 ? (g > 0.5 ? '#6a6865' : '#8a867d') : g > 0.4 ? '#7a4f26' : '#6a6865';
}
/** Before the chapel: slabs sawn out of the salt, laid corner to corner, and a round one with the Hold's mark at the middle. */
function slabAt(px, py, quiet) {
  const cx = 19 * T, cy = 7.2 * T, d = Math.hypot((px - cx) / 1.3, py - cy); if (d < 74 && d > 66) return d > 72.6 || d < 67.4 ? '#5c6c7a' : (Math.floor((Math.atan2(py - cy, (px - cx) / 1.3) + 4) * 9) & 1) ? '#c4ccd2' : '#969aa1';
  const u = (px - cx) / 1.34 + (py - cy), v = (px - cx) / 1.34 - (py - cy), size = 34, i = Math.floor(u / size), j = Math.floor(v / size), a = u - i * size, b = v - j * size, p = hash2(i, j, 75), g = noise(px, py, 6, 76), e = Math.min(a, b, size - a, size - b);
  if (e < 1.2) return quiet > 0.6 ? '#5c6c7a' : '#3a4652';
  if (p > 0.92 && quiet < 0.5) return crustAt(px, py, quiet, 77);
  if (e < 3 && (a < 3 || b > size - 3)) return '#c4ccd2';
  return (i + j) & 1 ? (g > 0.7 ? '#8a9aa8' : '#969aa1') : g > 0.76 && quiet < 0.5 ? '#5c6c7a' : '#8a9aa8';
}
/* the chapel's door, its steps, and what falls out of its windows across the slabs */
const DOOR = 14.5 * T, BAY = 2 * T, FOOT = 3 * T + 3, atDoor = (px, py) => Math.abs(px - DOOR) < 24 && py < FOOT + 22;
function doorStep(px, py) {
  const v = py - FOOT, k = Math.floor(v / 7), a = Math.abs(px - DOOR); if (v < 0 || v > 20 || a > 17 + k * 2.4) return null;
  return a > 16 + k * 2.4 ? '#3a4652' : v % 7 < 1 ? '#5e1a1f' : v % 7 < 3 ? (a < 12 ? '#ffd36a' : '#dcae86') : v % 7 < 5 ? (a < 11 ? '#f2a03a' : '#b5835f') : a < 11 ? '#b5835f' : '#8a867d';
}
const WARM = { '#c8e6e0': '#e6dcbc', '#c4ccd2': '#e6dcbc', '#969aa1': '#dcae86', '#8a9aa8': '#dcae86', '#5c6c7a': '#b5835f', '#3a4652': '#6e4c30' };
function windowLight(px, py, c) {
  const down = py - FOOT; if (down < 0 || down > 92) return c;
  const bay = Math.round((px - DOOR - down * 0.3) / BAY), a = Math.round(px - DOOR - down * 0.3 - bay * BAY), wide = 13 + down * 0.07; if (bay < 0 || bay & 1 || bay > 6) return c;
  const long = bay ? 62 : 90, end = down - long + 12 + (a * a) / 14; if (Math.abs(a) > wide || end > 12 || down < (bay ? 10 : 18)) return c;
  if (bay && ((a + 32) % 8 < 1 || (down + 4) % 12 < 1.4)) return c;   // the bars of it
  return (Math.abs(a) > wide - 2 || end > 4) && hash2(px >> 1, py >> 1, 95) > 0.5 ? c : WARM[c] || c;
}
function floorAt(px, py, foot, wet, blot) {
  const x = px / T, y = py / T, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0, warp = (noise(px, py, 40, 81) - 0.5) * 2, g = noise(px, py, 5, 82);
  let c = crustAt(px, py, quiet, 91);
  if (y < 10.4 && x < 28.6 + warp * 0.6) c = slabAt(px, py, quiet);
  const coal = x > 38 && y < 11.4 ? 1 : 0, dust = coal ? noise(px, py, 44, 83) * 0.8 + noise(px, py, 11, 84) * 0.3 - quiet * 0.1 : 0;
  if (dust > 0.62) c = dust > 0.76 ? (g > 0.5 ? '#4a4d54' : '#3a3a3e') : g > 0.44 ? '#6e727a' : c;
  if (cell(px, py) === ':' && y > 10.4) c = walkAt(px, py) || c;
  if (y < 7 && x > 11.6 && x < 29) c = windowLight(px, py, c);
  /* round a pan: its boards, and the salt that has grown over them. Round the iron one: the coals it stands on */
  const how = wet < 26 ? panOf(px, py)[4] : '';
  if (how === 'boil') {
    const s = stone(px, py, 8, 6, 85, 3), p = hash2(s.id, 1, 86);
    if (wet < 3) c = wet < 1.4 ? '#6a6865' : '#3a3a3e'; else if (wet < 16 + blot * 6) c = s.edge < 1 ? (wet < 12 ? '#8e1f1f' : '#2c2e33') : p > 0.3 + wet / 26 ? (s.lit ? '#ffd36a' : '#f2a03a') : p > wet / 22 ? '#c23a2a' : p > 0.4 ? '#5e1a1f' : '#3a3a3e'; else if (wet < 24) c = g > 0.5 ? '#4f4e52' : '#2c2e33';
  } else if (how && cell(px, py) !== ':') {
    const at = Math.floor((px + py) / 46), over = noise(px, py, 17, 87) + noise(px, py, 5, 88) * 0.24;
    if (wet < 9) c = over > 0.7 ? (over > 0.78 ? '#c8e6e0' : '#c4ccd2') : wet < 1.4 || wet > 7.8 ? '#2c2e33' : (px + py) - at * 46 < 1.4 ? '#2a1c14' : wet > 5.6 ? '#8a867d' : wet > 3 ? '#6a6865' : '#4f4e52';
    else if (wet < 13) c = over > 0.6 ? '#c4ccd2' : '#5c6c7a';
  }
  /* against the hills: broken salt, or by the stack, coal */
  if (foot < 30 && quiet < 0.5 && cell(px, py) !== ':' && !atDoor(px, py)) { const s = stone(px, py, 11, 8, 89, 4), p = hash2(s.id, 1, 90); if (p > 0.16 + foot / 34) c = coal ? (s.edge < 1 ? '#2c2e33' : p > 0.9 ? (s.lit ? '#f2a03a' : '#c23a2a') : s.lit ? '#5c6c7a' : p > 0.6 ? '#3a3a3e' : '#2c2e33') : s.edge < 1 ? '#3a4652' : s.lit ? '#c4ccd2' : p > 0.5 ? '#8a9aa8' : '#5c6c7a'; }
  if (atDoor(px, py)) c = doorStep(px, py) || c; else if (foot < 2.4) c = '#2c2e33'; else if (foot < 6 + blot * 6) c = dim(c, 2); else if (foot < 12 + blot * 7) c = dim(c);
  return c;
}

/* ── the hills ──────────────────────────────────────────────────────── */
const TALL = 80;
/** The cut side of a hill: beds of salt, a dirty line between two winters, a niche with a candle here and there. */
function faceAt(px, up, tall, lean) {
  const g = noise(px, up, 5, 111), bed = up + noise(px, 1, 70, 112) * 16, k = Math.floor(bed / 25), v = bed - k * 25, s = stone(px, up * 1.2 + 700, 27, 20, 113, 9), p = hash2(s.id, 1, 114), high = up / tall;
  if (up < 2) return VOID;
  if (up > tall - 3) return '#c8e6e0';
  const n = Math.floor((px + 40) / 88), u = px + 40 - n * 88 - 44 + (hash2(n, 1, 115) - 0.5) * 40, h = up - 22 - hash2(n, 2, 115) * 14;
  if (tall > 60 && hash2(n, lean, 116) > 0.4) {
    const a = Math.abs(u), arch = h < 14 ? a < 7 : Math.hypot(a, h - 14) < 7, near = Math.hypot(u, h - 9);
    if (arch && h >= 0) { if (a < 1.4 && h < 7) return h < 1 ? '#8a867d' : '#e6dcbc'; if (a < 1.6 && h < 11) return h > 9.6 ? '#f2a03a' : '#ffd36a'; return Math.hypot(u, h - 9) < 5.4 ? '#7a4f26' : '#2a1c14'; }
    if (h < 0 && h > -3 && a < 9) return h > -1.4 ? '#e6dcbc' : '#b5835f';
    if (near < 25 && s.edge > 1) return near < 15 ? (s.edge < 3 && s.lit ? '#e6dcbc' : '#dcae86') : hash2(px >> 1, up >> 1, 117) > (near - 15) / 11 ? '#b5835f' : '#8a867d';
  }
  if (v < 1.6) return high > 0.3 ? '#6a6865' : '#3a3a3e';
  if (s.edge < 1.1) return high > 0.4 ? '#3a4652' : '#1a2c44';
  if (s.edge < 3 && s.lit) return high > 0.36 ? '#c4ccd2' : '#8a9aa8';
  return high < 0.2 ? (g > 0.5 ? '#3a4652' : '#1a2c44') : p > 0.66 ? (high > 0.5 ? '#8a9aa8' : '#5c6c7a') : p > 0.3 ? '#5c6c7a' : g > 0.6 ? '#5c6c7a' : '#3a4652';
}
/** The top of a hill, `edge` px in from where it falls: bright where the moon has it, and gone into the dark by the time the map is. */
function topAt(px, py, edge) {
  const far = edge + (noise(px, py, 74, 123) - 0.5) * 70 + (noise(px, py, 13, 124) - 0.5) * 22, g = noise(px, py, 6, 122);
  if (edge < 1.4) return '#c4ccd2';
  if (edge < 9 + noise(px, py, 20, 121) * 14) return g > 0.74 ? '#5c6c7a' : '#8a9aa8';
  return far < 34 ? (g > 0.6 ? '#3a4652' : '#5c6c7a') : far < 84 ? (g > 0.66 ? '#1a2c44' : '#3a4652') : far < 118 ? (g > 0.62 ? VOID : '#1a2c44') : VOID;
}
/** One of the great heaps up there, the moon on its left side. */
function heap(put, x, foot, tall, half, n, dark) {
  const lap = Math.round(half * 0.26);
  for (let up = -lap; up <= tall; up++) { const w = up < 0 ? half * Math.sqrt(1 - (up / lap) ** 2) : half * Math.pow(1 - up / tall, 0.86) + Math.sin(up * 0.5 + n) * 1.6;
    for (let u = -Math.ceil(w); u <= w; u++) {
      const slip = noise(u + n * 40, up * 1.5, 11, 131), run = Math.abs(((u + up * 0.5 + slip * 26) % 13 + 13) % 13 - 6) < 0.8, e = w - Math.abs(u); if (e < 0) continue;
      put(x + u, foot - up, dim(e < 1.2 ? (u < 0 ? '#c8e6e0' : '#3a4652') : up > tall - 4 ? '#c8e6e0' : u < -w * 0.2 + (slip - 0.5) * 18 ? (run ? '#8a9aa8' : '#c4ccd2') : u < w * 0.3 + (slip - 0.5) * 18 ? (run ? '#5c6c7a' : '#8a9aa8') : run ? '#3a4652' : '#5c6c7a', dark));
    } }
}

/* ── Ancel's chapel ─────────────────────────────────────────────────── */
/** The wall of it, carved: `u` px off the door's middle, `up` px over the ground. Bays of two tiles, so a column stands in the middle of a tile and can carry a torch: the door, a saint, a window, a saint. */
function chapelAt(u, up) {
  const bay = Math.round(u / BAY), a = u - bay * BAY, b = Math.abs(a), g = noise(u, up, 5, 141), kind = bay === 0 ? 'door' : bay & 1 ? 'saint' : 'window', stoneOf = (e) => (e > 0.74 ? '#c8e6e0' : e > 0.48 ? '#c4ccd2' : e > 0.24 ? '#8a9aa8' : '#5c6c7a');
  if (up < 2) return VOID;
  if (up > 84) return up > 90 ? '#c8e6e0' : (Math.floor(u / 6) & 1) && up > 87 ? '#3a4652' : up > 86 ? '#c4ccd2' : '#5c6c7a';
  if (up > 74) return up > 82 || up < 76 ? (up < 75.4 ? '#1a2c44' : '#c4ccd2') : Math.abs(((u + 960) % 12) - 6) + Math.abs(up - 79) < 3.4 ? '#c4ccd2' : '#3a4652';
  if (b > 22) {   // a column between two bays, twisted
    const x = a > 0 ? a - 22 : a + 42, turn = ((x + up * 0.8) % 10 + 10) % 10; if (up < 9 || up > 65) return up === 9 || up === 65 || up === 5 ? '#1a2c44' : stoneOf(1 - x / 22);
    if (x < 3 || x > 17) return x < 2 || x > 18 ? '#5c6c7a' : '#1a2c44';
    return turn < 1.5 ? '#3a4652' : stoneOf(1.06 - (x - 3) / 15 - (turn > 7 ? 0.2 : 0));
  }
  const top = 46, arch = up < top ? b : Math.hypot(b, up - top);
  if (arch > 21) return g > 0.7 ? '#5c6c7a' : '#8a9aa8';
  if (arch > 17.6) return arch > 19 && arch < 19.8 ? '#5c6c7a' : a < 0 || up > top + 5 ? '#c8e6e0' : '#8a9aa8';
  if (arch > 16.4) return '#1a2c44';
  if (kind === 'door') {   // open, and a fire in there
    if (up < 5) return up < 3 ? '#5c6c7a' : '#c4ccd2';
    if ((b < 1.4 && up > 18 && up < 46) || (Math.abs(up - 38) < 1.4 && b < 8)) return '#17141a';
    if ((b === 9 || b === 13) && up > 5 && up < 24) return up > 21 ? '#ffd36a' : '#17141a';
    const f = noise(a * 0.9, up * 0.5, 8, 142) * 0.7 + (1 - up / 62) * 0.7 - b * 0.014; return f > 0.86 ? '#ffd36a' : f > 0.66 ? '#f2a03a' : f > 0.48 ? '#c23a2a' : f > 0.3 ? '#5e1a1f' : '#2a1c14';
  }
  if (kind === 'window') {
    if (up < 16) return up > 14 ? '#c4ccd2' : up > 13 ? '#3a4652' : g > 0.6 ? '#5c6c7a' : '#8a9aa8';
    const pane = Math.floor((a + 32) / 8), row = Math.floor((up - 16) / 9), rose = Math.hypot(a, up - top); if (rose < 10 && rose > 8.6) return '#1a2c44'; if (rose <= 8.6) return rose < 2.4 ? '#ffd36a' : (Math.floor((Math.atan2(up - top, a) + 4) * 1.91) & 1) ? '#c23a2a' : '#f2a03a';
    if ((a + 32) % 8 < 1 || (up - 16) % 9 < 1) return '#1a2c44';
    const p = hash2(pane, row + bay * 9, 143); return p > 0.66 ? '#ffd36a' : p > 0.26 ? '#f2a03a' : p > 0.12 ? '#c23a2a' : '#dcae86';
  }
  /* a saint, hands together, a candle at the feet */
  if (up < 9) return b < 1.4 && up > 3 ? (up > 6.4 ? '#ffd36a' : '#e6dcbc') : up > 7 ? '#c4ccd2' : up > 5 ? '#8a9aa8' : '#5c6c7a';
  const v = up - 9, half = v < 30 ? 9.4 - v * 0.1 : v < 34 ? 6 - (v - 30) * 0.6 : v < 44 ? Math.sqrt(Math.max(0, 23 - (v - 39) ** 2)) : 0;
  if (b < half) { if (b > half - 1) return '#1a2c44'; if (v > 35 && v < 42 && b < 2.6) return '#3a4652'; if (v > 18 && v < 25 && b < 3) return '#c8e6e0'; const fold = Math.abs(((a * 1.2 + noise(a, v * 0.2, 5, 144 + bay) * 6) % 5 + 5) % 5 - 2.5) < 0.7; return fold && v < 28 ? '#5c6c7a' : a < half * 0.1 ? '#c4ccd2' : '#8a9aa8'; }
  if (v > 32 && v < 49 && Math.abs(Math.hypot(a, v - 39) - 8) < 0.9) return '#dcae86';
  return Math.hypot(a, up - 7) < 13 ? '#7a4f26' : Math.hypot(a, up - 7) < 20 ? '#2a1c14' : '#1a2c44';
}

/** The whole paint: { width, height, data }. */
export function paintSalt() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.5, seed: 77 }), { mask: pool } = rockMask(ROWS, (c) => c === '~', { soft: 3, stray: 0.14, seed: 79 });
  for (let i = 0; i < pool.length; i++) if (rock[i]) pool[i] = 0;
  keepDry(ROWS, pool);
  const f = faces(rock, W, H), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), lip = farFrom(pool, W, H, 0), toPool = farFrom(pool, W, H, 1), data = Buffer.alloc(W * H * 4, 255);
  const high = (i) => (f.rise[i] ? Math.round(Math.min(TALL, f.deep[i] * 0.6)) : 0), down = new Uint16Array(W * H);
  for (let px = 0; px < W; px++) for (let py = 0, k = 0; py < H; py++) { const i = py * W + px; k = pool[i] ? k + 1 : 0; down[i] = k; }
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; let c;
    if (pool[i]) c = panAt(px, py, down[i], lip[i]);
    else if (!rock[i]) c = floorAt(px, py, toRock[i], toPool[i], noise(px, py, 15, 17));
    else { const tall = high(i), over = f.rise[i] ? f.rise[i] - tall : 999; c = tall && over <= 0 ? faceAt(px, f.rise[i], tall, (py - f.rise[i]) >> 5) : topAt(px, py, Math.min(deep[i], over > 0 ? over : 999)); }
    data.set(rgb(c), i * 4);
  }
  const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H && rock[y * W + x]) data.set(rgb(c), (y * W + x) * 4); };
  /* the heaps, the far ones first: on a hill's top, never over its cut side */
  const onTop = (x, y) => { const i = y * W + x; return x >= 0 && x < W && y >= 0 && y < H && rock[i] && (!f.rise[i] || f.rise[i] > high(i) + 3); }, heaps = [];
  for (let j = 0; j < H / 40; j++) for (let k = 0; k < W / 62; k++) { const x = Math.round((k + 0.2 + hash2(k, j, 151) * 0.6) * 62), y = Math.round((j + hash2(k, j, 152)) * 40); if (onTop(x, y) && onTop(x, Math.min(H - 1, y + 5)) && hash2(k, j, 153) > 0.2) heaps.push([x, y, k * 31 + j]); }
  for (const [x, y, n] of heaps.sort((a, b) => a[1] - b[1])) { const d = Math.min(deep[y * W + x], f.rise[y * W + x] ? f.rise[y * W + x] - high(y * W + x) : 999), size = 0.6 + hash2(n, 1, 154) * 0.6; if (d < 170) heap((a, b, c) => { if (onTop(Math.round(a), Math.round(b))) put(a, b, c); }, x, y, 40 * size, 36 * size, n, d > 120 ? 4 : d > 84 ? 3 : d > 50 ? 2 : 1); }
  /* and the chapel, right along the wall at the head of the flat */
  const cx = DOOR, foot = FOOT;
  for (let up = 0; up < 94; up++) for (let u = -BAY * 1.5 - 10; u <= BAY * 6.5 + 10; u++) { const c = chapelAt(u, up); if (c) put(cx + u, foot - up, c); }
  return { width: W, height: H, data };
}

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'salt-ground', place: 'The Saltings', set: 'saltings' }, dry = (c) => { const [r, g, b] = rgb(c); return g > r && g > b && r < 0xb0 ? (g > 0x60 ? '#8a9aa8' : '#5c6c7a') : null; };
    twin({ ...mine, id: 'salt_heap', of: 'saltings/salt_cone', hues: dry, what: 'raked salt with the shovel left in it, on the crust and not on grass' });
    twin({ ...mine, id: 'salt_wall_torch', of: 'hold/kh_wall_torch', what: 'the torches the priests keep on the chapel and down the cut side of the hills' });
  }
  runPainter({ tool: 'salt-ground', place: 'The Saltings', set: 'saltings', sheet: 'the_saltings_ground', paint: paintSalt });
}
