// ════════════════════════════════════════════════════════════════════════
// tools/world-art/delving-ground.mjs — THE COBALT DELVINGS' OWN GROUND (2026-12-26). It was a gray stone floor with brown in the cracks.
//
//   the rock     blue-black, cut back by the pick, and through all of it one great seam of cobalt that lights the place by itself
//   the holes    the miners' own adits in the foot of it, timbered. Some are boarded up, and in the others something is looking out
//   the drop     the old workings under these: two great pits with no floor, their gantries going down and down, a lamp left burning on some
//   the tram     rails on their sleepers from the way in to every face
//   the floors   chipped rock, plank stagings, the caps' own white threads, and Nibb's court, laid with ore from one end to the other
//
// Every pixel on hr-world-56-v2, nothing scaled. The walk (src/data/grounds/cobalt_delvings/grid.js) is not touched.
//   node tools/world-art/delving-ground.mjs           writes art/world/delving/cobalt_delvings_ground.png and the pieces (then build.mjs --set delving)
//   node tools/world-art/delving-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { hash2, noise } from './ground-finish.mjs';
import { rgb, stone, VOID, JOINT } from './stonework.mjs';
import { rockMask, farFrom, faces } from './cavework.mjs';
import { T, alongOf, calmOf, cellAt, keepDry, twin, runPainter } from './ground-kit.mjs';
import GRID from '../../src/data/grounds/cobalt_delvings/grid.js';

const ROWS = GRID.rows, GW = ROWS[0].length, GH = ROWS.length, W = GW * T, H = GH * T, cell = cellAt(ROWS);
const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];
const calm = calmOf([[10.4, 31.2, 5.4, 3, 'adit'], [28.4, 30.2, 5, 2.8, 'tram'], [49.4, 29.2, 5, 3, 'props'], [29.4, 9.2, 5, 2.8, 'caps'], [48.4, 7.2, 5, 2.8, 'seam'], [15.2, 8.4, 4.8, 2.4, 'court']]);
const DIM = { '#a8e4ff': '#4fa8e8', '#4fa8e8': '#2b4a6a', '#2b4a6a': '#1a2c44', '#1a2c44': JOINT, '#8a9aa8': '#5c6c7a', '#5c6c7a': '#3a4652', '#3a4652': '#2c2e33', '#4a4d54': '#3a3a3e', '#3a3a3e': '#2c2e33', '#2c2e33': '#17141a', '#17141a': VOID,
  '#8a6440': '#6e4c30', '#6e4c30': '#553a26', '#553a26': '#3d2a1d', '#3d2a1d': '#2a1c14', '#2a1c14': JOINT, '#969aa1': '#6e727a', '#6e727a': '#4a4d54', '#c8e6e0': '#86b4b4', '#86b4b4': '#4f7a80', '#4f7a80': '#2e4a52', '#2e4a52': '#1a2c44' };
const dim = (c, n = 1) => { for (let k = 0; k < n; k++) c = DIM[c] || c; return c; };
/** Cobalt, by how rich it is: 0-1. */
const ore = (v) => (v > 0.88 ? '#a8e4ff' : v > 0.62 ? '#4fa8e8' : v > 0.36 ? '#2b4a6a' : v > 0.1 ? '#1a2c44' : null);
/** The seam: how rich the rock is at a px of the whole place. It runs down from the north-west in three bands and wanders. */
function seamAt(px, py) {
  const w = py + px * 0.34 + (noise(px, py, 170, 31) - 0.5) * 190 + (noise(px, py, 40, 32) - 0.5) * 34, band = 340, k = Math.floor(w / band), off = Math.abs(w - (k + 0.5) * band), wide = 9 + noise(px, py, 90, 33) * 17;
  return off > wide ? 0 : 1 - off / wide;
}
/** Ore in the rock at a px: broken faces of it, a bright one here and there. */
function oreAt(px, py, rich, seed) {
  const s = stone(px, py, 11, 8, seed, 5), p = hash2(s.id, 1, seed + 1); if (p > rich * 1.5) return null;
  return s.edge < 1 ? JOINT : ore((s.lit ? 0.5 : 0.18) + p * 0.24 + rich * 0.34 + (s.lit && s.edge < 2.6 ? 0.2 : 0));
}

/* ── the floors ─────────────────────────────────────────────────────── */
const TRAMS = [[[-1, 30.5], [6, 30.7], [12, 31.6], [19, 31.6], [27, 30.4], [36, 31], [44, 30.4], [50, 30]], [[28.8, 30], [29.3, 25], [29.4, 20], [29.4, 14], [29.3, 11.6]], [[24.6, 8.9], [21, 8.7], [19.4, 8.6]], [[34.6, 9.4], [39, 8.9], [48, 7.6], [52, 7.4]]];
const alongTram = alongOf(TRAMS, 30);
/** The tram line: two rails, their chairs, the sleepers under them. Null off it. */
function tramAt(px, py, quiet) {
  const b = alongTram(px, py); if (!b) return null;
  const side = Math.abs(b.side), rail = Math.abs(side - 11), k = Math.floor(b.at / 16), v = b.at - k * 16, long = 20 + hash2(k, 1, 41) * 6, g = noise(b.at * 0.3 + k * 9, b.side, 4, 42);
  if (rail < 2.6) return rail > 1.7 ? VOID : (b.side > 0 ? side < 11.4 : side > 10.6) ? (noise(px, py, 26, 43) > 0.7 ? '#a8743a' : quiet > 0.6 ? '#6e727a' : '#969aa1') : '#4a4d54';
  if (hash2(k, 2, 41) > 0.95 || side > long || v > 8.6) return null;
  if (v < 1 || v > 7.6 || side > long - 1) return VOID;
  return rail < 4.6 && v > 2 && v < 6.6 ? '#3a3a3e' : g > 0.72 ? '#2a1c14' : v < 2.4 ? (quiet > 0.5 ? '#553a26' : '#6e4c30') : v < 5.4 ? (quiet > 0.5 ? '#3d2a1d' : '#553a26') : '#3d2a1d';
}
/** Rock the pick left: chips at the sides, worn flat in the middle. */
function rockAt(px, py, quiet, seed) {
  const s = stone(px, py, 34, 24, seed, 12), p = hash2(s.id, 1, seed + 1), g = noise(px, py, 5, seed + 2), tone = noise(px, py, 80, seed + 3) + (p - 0.5) * 0.4;
  if (s.edge < 1.1) return quiet > 0.5 ? '#2c2e33' : JOINT;
  if (s.edge < 2.6 && s.lit) return quiet > 0.5 ? '#4a4d54' : '#5c6c7a';
  if (quiet < 0.4 && p > 0.86) return s.edge < 3 ? VOID : g > 0.6 ? '#2c2e33' : JOINT;   // prised out
  const chip = stone(px, py, 9, 6, seed + 5, 3); if (hash2(chip.id, 1, seed + 6) > 0.9 + quiet * 0.07) return chip.edge < 1 ? VOID : chip.lit ? '#5c6c7a' : '#2c2e33';
  if (quiet < 0.4 && (px * 0.9 - py * 1.2 + p * 60) % 9 < 1.2 && g > 0.5) return '#2c2e33';
  return tone > 0.62 ? (g > 0.7 && quiet < 0.4 ? '#4a4d54' : '#3a4652') : tone < 0.4 ? (g > 0.6 ? '#2c2e33' : '#1a2c44') : g > 0.76 ? '#2c2e33' : '#3a3a3e';
}
/** A staging of planks: the boards run across, a joist's nails down them. */
function plankAt(px, py, quiet) {
  const j = Math.floor(py / 13), v = py - j * 13, at = px + hash2(j, 1, 51) * 180, i = Math.floor(at / 118), a = at - i * 118, p = hash2(i, j, 52), g = noise(px * 0.16, py * 1.4 + p * 90, 3, 53), nail = (px + 6000) % 39;
  if (p > 0.92 && quiet < 0.5) return v < 1.4 ? '#2a1c14' : v < 4 ? VOID : noise(px, py, 9, 54) > 0.72 ? '#1a2c44' : VOID;   // one gone, and what is under it
  if (v < 1.2 || a < 1.4) return VOID;
  if (Math.abs(nail - 3) < 1 && (Math.floor(v) === 4 || Math.floor(v) === 9)) return JOINT;
  return v < 2.6 ? (quiet > 0.5 ? '#553a26' : '#6e4c30') : g > 0.74 ? '#2a1c14' : p > 0.6 ? '#3d2a1d' : p > 0.3 ? (g > 0.5 ? '#3d2a1d' : '#553a26') : g > 0.4 ? '#2f2723' : '#3d2a1d';
}
/** What the caps send out under them: white threads, branching, thinner as they go. */
const CAPS = [[25.2, 5.6], [33.8, 7.4], [35.6, 12.6], [25.6, 11.6], [31, 14.6]];
function threadAt(px, py, quiet) {
  let near = 99, turn = 0; for (const [x, y] of CAPS) { const a = px - x * T, b = (py - y * T) * 1.2, d = Math.hypot(a, b) / T; if (d < near) { near = d; turn = Math.atan2(b, a); } }
  if (near > 5.4) return null;
  const s = stone(px, py, 26, 20, 61, 15), t = Math.abs(((turn * 3.2 + (noise(px, py, 22, 62) - 0.5) * 2.4) % 1 + 1) % 1 - 0.5) * near * 9, line = Math.min(s.edge * 0.9, t), live = 0.8 - near / 5.4 - quiet * 0.3;
  if (line < 1 && live > 0.06) return live > 0.7 ? '#c8e6e0' : live > 0.52 ? '#86b4b4' : live > 0.26 ? '#4f7a80' : '#2e4a52';
  return line < 2.2 && live > 0.4 ? '#2e4a52' : null;
}
const COURT = [15.4, 8.3], HEAP = [11, 5.6];
/** Nibb's court: ore laid by hand in rings, each stone the size of a fist. */
function courtAt(px, py, quiet) {
  const a = px - HEAP[0] * T, b = (py - HEAP[1] * T) * 1.45, d = Math.hypot(a, b) / T + (noise(px, py, 30, 71) - 0.5) * 0.16, lane = Math.floor(d / 0.52), v = (d / 0.52 - lane) * 0.52 * T, turn = (Math.atan2(b, a) / Math.PI + 1) * (lane * 0.52 + 0.3) * 6.6 + hash2(lane, 1, 72) * 5, k = Math.floor(turn), u = (turn - k), p = hash2(k, lane, 73), blue = lane % 3 === 1;
  if (v < 1.4 || u < 0.08) return quiet > 0.5 ? '#17141a' : VOID;
  if (p > 0.93 && quiet < 0.5) return JOINT;
  const lit = v < 4 || u < 0.22;
  if (blue) return lit ? (d < 5 && p > 0.4 ? '#a8e4ff' : '#4fa8e8') : p > 0.66 && d < 6 ? '#4fa8e8' : quiet > 0.6 && p > 0.3 ? '#1a2c44' : '#2b4a6a';
  return lit ? (quiet > 0.5 ? '#4a4d54' : '#5c6c7a') : p > 0.6 ? '#3a4652' : p > 0.24 ? '#3a3a3e' : '#2c2e33';
}
function floorAt(px, py, foot, blot) {
  const x = px / T, y = py / T, q = calm(px, py), quiet = q.room ? Math.min(1, q.k * 1.4) : 0, warp = (noise(px, py, 40, 81) - 0.5) * 2;
  let c = rockAt(px, py, quiet, 21);
  if (Math.hypot((x - COURT[0]) / 6.6, (y - COURT[1]) / 4.4) + warp * 0.05 < 1 || (x < 13 && y < 11)) c = courtAt(px, py, quiet);
  else {
    const rich = seamAt(px, py) * (quiet > 0.3 ? 0.55 : 1); if (rich > 0) c = oreAt(px, py, rich * (1 - quiet * 0.5), 34) || c;
    if (y > 22.6 && x + warp > 42.4 && x < 57 && y < 34.4) c = plankAt(px, py, quiet);
    else if (cell(px, py) === ':' && Math.abs(x - 29.4) < 4.6 + warp * 0.3) c = plankAt(px, py, quiet);
    if (y < 16.6 && x > 20.6 && x < 39.4) c = threadAt(px, py, quiet) || c;
  }
  c = tramAt(px, py, quiet) || c;
  /* muck against the foot of the wall, a bit of blue in it */
  if (foot < 30 && quiet < 0.5) { const s = stone(px, py, 8, 6, 82, 3), p = hash2(s.id, 1, 83); if (p > 0.24 + foot / 34) c = s.edge < 1 ? VOID : p > 0.93 ? (s.lit ? '#4fa8e8' : '#2b4a6a') : s.lit ? '#4a4d54' : p > 0.6 ? '#2c2e33' : '#3a3a3e'; }
  if (foot < 2.4 + blot * 4) c = VOID; else if (foot < 7 + blot * 7) c = dim(c, 2); else if (foot < 14 + blot * 8) c = dim(c);
  return c;
}

/* ── the drop ───────────────────────────────────────────────────────── */
/* the gantries across it: how far down, which slope, and what it goes by */
/** `down` px under the lip it falls from; `lip` px to the nearest edge. */
function dropAt(px, py, down, lip) {
  if (lip < 2) return VOID;
  if (down > 400 && lip < 5) return '#3a4652';
  const depth = Math.min(1, down / 230), g = noise(px, py, 5, 91);
  let c = null;
  if (down < 118) {   // the wall of it, going down out of the light
    const v = down + (noise(px, 1, 40, 92) - 0.5) * 14 + (noise(px, 1, 9, 93) - 0.5) * 6, j = Math.floor(v / 21), b = v - j * 21, rich = seamAt(px, py + j * 30);
    c = b < 1.6 ? VOID : b < 4 ? '#3a4652' : noise(px, py * 0.4, 9, 94) > 0.66 ? '#1a2c44' : g > 0.6 ? '#2c2e33' : '#3a3a3e';
    if (rich > 0) c = oreAt(px, py, rich, 95) || c;
    c = dim(c, down > 78 ? 2 : down > 38 ? 1 : 0);
    if (down > 98 && g > 0.4) c = VOID;
  }
  /* stagings, each a beam and its boards, with posts going down from it */
  for (let n = 0; n < 4; n++) {
    const at = 30 + n * 36, far = n, y = down - at - Math.sin(px / 210 + n * 2.1) * 9, bay = Math.floor((px + n * 57) / 62), u = (px + n * 57) - bay * 62, there = hash2(bay, n, 96) > 0.3 + n * 0.1;
    if (!there) continue;
    if (y > -1 && y < 6) c = y < 0 || y > 5 ? VOID : dim(y < 2 ? '#8a6440' : y < 4 ? '#553a26' : '#3d2a1d', far);
    else if (u < 5 && y >= 6 && y < 40) c = u < 1 || u > 4 ? VOID : dim(u < 2.4 ? '#6e4c30' : '#3d2a1d', far);
    else if (y >= 6 && y < 32 && Math.abs(u - 5 - (y - 6)) < 1.6) c = dim('#553a26', far + 1);
    const lx = u - 40, ly = y - 9; if (hash2(bay, n, 97) > 0.72) { const d = Math.hypot(lx, ly); if (d < 1.8) c = '#ffd36a'; else if (d < 3.4) c = '#f2a03a'; else if (d < 9 && !(y > -1 && y < 6)) c = hash2(px >> 1, py >> 1, 98) > d / 11 ? '#553a26' : c || '#2a1c14'; }
  }
  if (c) return c;
  /* and right at the bottom, blue */
  const deepest = noise(px * 0.7, py * 1.4, 34, 99) * depth; if (deepest > 0.56) { const s = stone(px, py, 6, 4, 100, 2); return hash2(s.id, 1, 101) > 0.72 ? (deepest > 0.68 ? '#4fa8e8' : '#2b4a6a') : deepest > 0.62 ? '#1a2c44' : JOINT; }
  return g > 0.7 ? JOINT : VOID;
}

/* ── the rock ───────────────────────────────────────────────────────── */
const TALL = 94;
function faceAt(px, up, tall, py) {
  const s = stone(px, up * 1.1 + 900, 30, 25, 111, 14), p = hash2(s.id, 1, 112), g = noise(px, up, 4, 113), high = up / tall, rich = seamAt(px, py);
  if (up < 2) return VOID;
  if (up > tall - 3) return g > 0.4 ? '#8a9aa8' : '#5c6c7a';
  if (rich > 0) { const c = oreAt(px, py, rich, 114); if (c) return c; }
  if (s.edge < 1.3) return rich > 0.2 ? '#1a2c44' : VOID;
  if (s.edge < 3.2 && s.lit) return high > 0.5 ? '#8a9aa8' : '#5c6c7a';
  if ((px * 0.7 + up * 1.1 + p * 50) % 10 < 1.3 && p > 0.4 && g > 0.42) return high > 0.4 ? '#2c2e33' : JOINT;   // the pick
  return high < 0.22 ? (g > 0.6 ? '#231d1f' : '#2c2e33') : p > 0.68 ? (high > 0.5 && g > 0.5 ? '#5c6c7a' : '#3a4652') : p > 0.34 ? '#3a3a3e' : g > 0.66 ? '#1a2c44' : '#2c2e33';
}
function topAt(px, py, edge) {
  if (edge < 1.4) return VOID;
  if (edge < 4) return '#5c6c7a';
  const s = stone(px, py, 38, 26, 121, 16), p = hash2(s.id, 1, 122), g = noise(px, py, 6, 123), far = Math.min(1, edge / 120), rich = seamAt(px, py);
  if (rich > 0.1) { const c = oreAt(px, py, rich, 124); if (c) return dim(c, far > 0.75 ? 1 : 0); }
  if (s.edge < 1.4) return VOID;
  if (s.edge < 3.4 && s.lit) return far > 0.7 ? '#231d1f' : far > 0.34 ? '#2c2e33' : '#3a4652';
  return far > 0.62 ? (g > 0.6 ? JOINT : VOID) : far > 0.3 ? (p > 0.5 ? '#17141a' : '#231d1f') : p > 0.6 ? '#2c2e33' : g > 0.6 ? '#231d1f' : '#1a2c44';
}
/** The heap Nibb's shrine stands on, in the bay of his court: every good lump they ever dug. Null off it. */
function heapAt(px, py) {
  const d = Math.hypot((px - HEAP[0] * T) / 78, (py - HEAP[1] * T) / 50) + (noise(px, py, 15, 74) - 0.5) * 0.3; if (d > 1 || py < HEAP[1] * T - 40) return null;
  const s = stone(px, py, 17, 12, 75, 6), p = hash2(s.id, 1, 76); return s.edge < 1.2 ? VOID : ore((s.lit ? 0.46 : 0.12) + p * 0.3 + (s.lit && s.edge < 3 ? 0.24 : 0)) || '#1a2c44';
}
/** An adit in the foot of the rock, `u` px off its middle, `up` over its foot. Null outside it. */
const ADIT = { half: 17, tall: 38, post: 7 };
function aditAt(u, up, n) {
  const { half, tall, post } = ADIT, a = Math.abs(u), lean = u < 0 ? 0 : up * 0.03;
  if (up > tall + 9 || a > half + post + 5) return null;
  if (up >= tall) { const v = up - tall; if (a > half + post + 4 - (v > 7 ? 1 : 0)) return null; return v < 1 || v > 8 || a > half + post + 3 ? VOID : v > 5.4 ? '#8a6440' : noise(u + n * 60, v * 3, 5, 131) > 0.68 ? '#2a1c14' : v > 2.6 ? '#6e4c30' : '#3d2a1d'; }
  if (a > half - lean) { const v = a - half + lean; if (v > post) return null; return v < 1 || v > post - 1 ? VOID : (u < 0 ? v > post - 3 : v < 3) ? '#8a6440' : noise(u, up * 0.3 + n * 40, 3, 132) > 0.7 ? '#2a1c14' : '#553a26'; }
  const kind = hash2(n, 1, 133);
  if (kind > 0.8) {   // boarded up, a board or two off
    const j = Math.floor(up / 8), v = up - j * 8 + u * (hash2(j, n, 134) - 0.5) * 0.2; if (hash2(j, n, 135) > 0.2) return v < 1 || v > 7.4 ? VOID : Math.abs(a - 13) < 1 && Math.abs(v - 4) < 1 ? JOINT : v > 5.4 ? '#6e4c30' : noise(u * 0.3, up * 2, 4, 136) > 0.66 ? '#2a1c14' : '#553a26';
    return VOID;
  }
  for (let k = 0; k < (kind > 0.24 ? 1 + Math.floor(hash2(n, 2, 133) * 3) : 0); k++) {   // whoever is in there
    const ex = (hash2(n, 10 + k, 137) - 0.5) * 20, ey = 9 + hash2(n, 20 + k, 137) * 17, du = Math.abs(u - ex), dv = Math.abs(up - ey); if (dv < 1.1 && Math.abs(du - 2.6) < 1.1) return hash2(n, k, 138) > 0.3 ? '#ffd36a' : '#a8e4ff';
    if (Math.hypot((u - ex) / 6.4, (up - ey + 1) / 5.4) < 1 || (Math.abs(du - 4) < 1.6 && up > ey && up < ey + 8 - Math.abs(du - 4) * 2) || (up < ey && du < 5.4)) return JOINT;
  }
  if (kind < 0.24) { const d = Math.hypot(u, (up - 12) * 0.9) + noise(u + n * 30, up, 6, 139) * 8; return d < 9 ? '#4fa8e8' : d < 14 ? '#2b4a6a' : d < 20 ? '#1a2c44' : VOID; }   // the seam goes on, a long way in
  return VOID;
}
/** Cobalt where it has grown out of the rock: a handful of blades on one foot (px). `put(x, y, color)`. */
function blades(put, x, foot, n, big) {
  const many = 3 + Math.floor(hash2(n, 1, 141) * 3); const list = []; for (let k = 0; k < many; k++) list.push([(k - (many - 1) / 2) * big * 0.32, (k - (many - 1) / 2) * 0.24 + (hash2(n, 2 + k, 141) - 0.5) * 0.3, big * (1 - Math.abs(k - (many - 1) / 2) / many * 0.9) * (0.8 + hash2(n, 9 + k, 141) * 0.4), Math.max(2.4, big * 0.13 + hash2(n, 20 + k, 141) * 1.6)]);
  list.sort((a, b) => b[2] - a[2]);
  for (const [dx, lean, long, w] of list) for (let up = -1; up <= long; up++) for (let a = -Math.ceil(w) - 1; a <= w + 1; a++) {
    const tip = long - up, wide = Math.min(w, tip * 0.8 + 0.6), e = wide - Math.abs(a); if (e < -0.4) continue;
    put(Math.round(x + dx + up * lean + a), foot - up, e < 0.6 ? JOINT : a < -wide * 0.3 ? '#a8e4ff' : a < wide * 0.24 ? (up < long * 0.3 ? '#2b4a6a' : '#4fa8e8') : up < long * 0.4 ? '#1a2c44' : '#2b4a6a');
  }
}

/** The whole paint: { width, height, data, adits }. */
export function paintDelving() {
  const { mask: rock } = rockMask(ROWS, (c) => c === '#', { soft: 12, stray: 0.6, seed: 91 }), { mask: pool } = rockMask(ROWS, (c) => c === '~', { soft: 12, stray: 0.5, seed: 97 });
  for (let i = 0; i < pool.length; i++) if (rock[i]) pool[i] = 0;
  keepDry(ROWS, pool);
  const f = faces(rock, W, H), toRock = farFrom(rock, W, H, 1), deep = farFrom(rock, W, H, 0), lip = farFrom(pool, W, H, 0), data = Buffer.alloc(W * H * 4, 255);
  const high = (i) => (f.rise[i] ? Math.round(Math.min(TALL, f.deep[i] * 0.62)) : 0), down = new Uint16Array(W * H);
  for (let px = 0; px < W; px++) for (let py = 0, k = 0; py < H; py++) { const i = py * W + px; k = pool[i] ? k + 1 : 0; down[i] = k; }
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const i = py * W + px; let c;
    if (pool[i]) c = dropAt(px, py, down[i], lip[i]);
    else if (!rock[i]) c = floorAt(px, py, toRock[i], noise(px, py, 15, 17));
    else { const tall = high(i), over = f.rise[i] ? f.rise[i] - tall : 999; c = tall && over <= 0 ? faceAt(px, f.rise[i], tall, py) : topAt(px, py, Math.min(deep[i], over > 0 ? over : 999)); }
    data.set(rgb(c), i * 4);
  }
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H && rock[y * W + x]) data.set(rgb(c), (y * W + x) * 4); };
  for (let py = 3 * T; py < 8 * T; py++) for (let px = 7 * T; px < 15 * T; px++) { const c = heapAt(px, py); if (c) put(px, py, c); }
  /* the holes: wherever the foot of the rock runs level for the width of one */
  const adits = [], reach = ADIT.half + ADIT.post + 3, footOf = (px, row) => { for (let py = (row + 1) * T + 14; py >= row * T - 14; py--) if (py >= 0 && py < H - 1 && rock[py * W + px] && !rock[(py + 1) * W + px]) return py; return -1; };
  for (let row = 1; row < GH - 1; row++) for (let x = 2; x < GW - 2; x++) {
    const px = x * T + 16, y = footOf(px, row); if (y < 0 || pool[(y + 3) * W + px] || (x > 8 && x < 14 && row < 8) || HOOKS.some(([a, b]) => Math.abs(a * T + 16 - px) < 44 && Math.abs((b + 1) * T - y) < 50)) continue;
    let ok = true; for (let a = -reach; a <= reach && ok; a += 4) { const at = footOf(px + a, row); ok = at > 0 && Math.abs(at - y) < 17 && high(at * W + px + a) > 60; }
    if (!ok || adits.some(([a, b]) => Math.abs(a - px) < 90 && Math.abs(b - y) < 60)) continue;
    adits.push([px, y, adits.length + 1]);
  }
  for (const [x, y, n] of adits) for (let up = -8; up < 52; up++) for (let u = -reach - 3; u <= reach + 3; u++) { const c = aditAt(u, Math.max(0, up), n); if (c) put(x + u, y - up, c); }
  /* blades of it along the seam, on the faces and over them */
  for (let j = 0; j < H / 26; j++) for (let k = 0; k < W / 26; k++) { const x = Math.round((k + hash2(k, j, 151)) * 26), y = Math.round((j + hash2(k, j, 152)) * 26); if (x < W && y < H && rock[y * W + x] && seamAt(x, y) > 0.3 && hash2(k, j, 153) > 0.34 && !adits.some(([a, b]) => Math.abs(a - x) < 34 && y > b - 58 && y < b + 6)) blades(put, x, y, k * 91 + j, 12 + hash2(k, j, 154) * 20); }
  /* and all round the heap in Nibb's court */
  for (const [k, [x, y, big]] of [[8.9, 5.7, 26], [9.1, 4.7, 38], [13, 4.7, 40], [13.2, 5.8, 24], [11.2, 3.3, 40], [12.3, 3.7, 32], [9.8, 3.7, 34]].entries()) blades(put, Math.round(x * T), Math.round(y * T), 900 + k, big);
  return { width: W, height: H, data, adits };
}
/* the lamps on the walls: the tile each hangs on in the map's row (cd_wall_lamp) */
const HOOKS = [[7, 24], [17, 6], [26, 3], [36, 6], [47, 2], [52, 22], [24, 18], [34, 18], [18, 28], [39, 28]];

if (isMain(import.meta.url)) {
  if (!process.argv.includes('--check')) {
    const mine = { tool: 'delving-ground', place: 'The Cobalt Delvings', set: 'delving' };
    twin({ ...mine, id: 'cd_wall_lamp', of: 'hold/kh_wall_torch', what: 'a torch the miners left in the rock, and the kobolds keep lit' });
    twin({ ...mine, id: 'cd_cap_cluster', of: 'delving/cd_blue_caps', turned: true, kind: 'decal', what: 'blue caps coming up through the floor' });
  }
  runPainter({ tool: 'delving-ground', place: 'The Cobalt Delvings', set: 'delving', sheet: 'cobalt_delvings_ground', paint: paintDelving });
}
