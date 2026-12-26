// ════════════════════════════════════════════════════════════════════════
// tools/world-art/cellar-ground.mjs — THE MILL CELLAR'S OWN ROOM (2026-12-26). It wore the Sewer's floor, weeds and all, and a wall a tile high.
//
//   the floor   worn flags, each its own size and tone, sunk into packed earth where the feet and the rats have been; old boards under the
//               stores along the north wall, so the sacks stay off the wet; flour trodden out from the bin and the sacks
//   the wall    two tiles of fieldstone, a timber sill and top beam and oak posts between them; the side and south walls show their tops
//
// Every pixel by rule on hr-world-56-v2, nothing generated and nothing scaled. The walk (mill_cellar.grid.js) is not touched.
//   node tools/world-art/cellar-ground.mjs           writes art/world/mill/cellar_ground.png (then build.mjs --set mill)
//   node tools/world-art/cellar-ground.mjs --check   the committed paint is this file's
// mutant-anchors: none — an import tool; tests/world-assets.mjs judges what it writes
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePNG, encodePNG } from './png.mjs';
import { ROOT, ART_DIR } from './build.mjs';
import { hash2, noise } from './ground-finish.mjs';
import GRID from '../../src/data/world/maps/mill_cellar.grid.js';

const T = 32, W = GRID.rows[0].length * T, H = GRID.rows.length * T;
/* the room in art px: the floor's box, and the wall's top edge above it */
const X0 = 3 * T, X1 = 22 * T, Y0 = 3 * T, Y1 = 12 * T, WALL = Y0 - 56, CAP = 9;
const rgb = (h) => h.match(/[0-9a-f]{2}/gi).map((v) => parseInt(v, 16));
const VOID = '#0b0a0c', JOINT = '#17141a';
/* one step down, for damp and shade */
const DOWN = { '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#2f2723': '#231d1f', '#231d1f': '#17141a', '#3d2a1d': '#2a1c14', '#553a26': '#3d2a1d',
  '#4a2e18': '#2a1c14', '#6e4c30': '#553a26', '#2a1c14': '#17141a' };

/** The nearest two stones of a jittered lattice: { edge, id, cx, cy, lit } with `lit` true on a stone's upper-left rim. */
function stone(px, py, sw, sh, seed, warp = 6) {
  const wx = px + (noise(px, py, 12, seed) - 0.5) * warp, wy = py + (noise(px, py, 12, seed + 1) - 0.5) * warp;
  const gx = Math.floor(wx / sw), gy = Math.floor(wy / sh);
  let d1 = 1e9, d2 = 1e9, id = 0, cx = 0, cy = 0, ox = 0, oy = 0;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
    const i = gx + a, j = gy + b, sx = (i + (j & 1) * 0.5 + 0.2 + hash2(i, j, seed + 2) * 0.6) * sw, sy = (j + 0.2 + hash2(i, j, seed + 3) * 0.6) * sh;
    const dx = (wx - sx) / sw, dy = (wy - sy) / sh, d = Math.max(Math.abs(dx), Math.abs(dy)) * 0.55 + Math.hypot(dx, dy) * 0.45;
    if (d < d1) { d2 = d1; d1 = d; id = i * 131 + j; cx = sx; cy = sy; ox = dx; oy = dy; } else if (d < d2) d2 = d;
  }
  return { edge: (d2 - d1) * Math.min(sw, sh), id, cx, cy, lit: ox + oy < -0.18 };
}

/** The floor's colour at an art px. */
function floorAt(px, py) {
  const u = (px - X0) / T, v = (py - Y0) / T;
  /* the boards: two bays along the north wall, their front edge broken */
  const boards = (u < 7.6 || (u > 11.4 && u < 18.6)) && v < 1.5 - (hash2(Math.floor((px - X0) / 11), 3, 71) > 0.78 ? 0.22 : 0);
  if (boards) {
    const n = Math.floor((px - X0) / 11), k = (px - X0) % 11, end = Math.floor(py + hash2(n, 0, 72) * 40) % 46, pick = hash2(n, Math.floor((py + hash2(n, 0, 72) * 40) / 46), 73);
    const body = pick < 0.36 ? '#3d2a1d' : pick < 0.72 ? '#4a2e18' : '#2f2723';
    if (k === 0 || end === 0) return VOID;
    if (v > 1.5 - 0.1) return JOINT;                                  // the boards' front edge, a step off the floor
    if (k === 1 && hash2(px, py, 74) > 0.25) return pick < 0.72 ? '#553a26' : '#3d2a1d';
    if ((end === 3 || end === 43) && (k === 3 || k === 8)) return JOINT;   // nails
    return noise(px * 3.2, py * 0.5, 9, 75 + n) > 0.62 ? DOWN[body] : body;
  }
  const s = stone(px, py, 27, 20, 81);
  /* where the flags are gone: a slow field over the stones' middles, and a stone or two on its own */
  const gone = noise(s.cx, s.cy, 88, 84) + (hash2(s.id, 5, 85) - 0.5) * 0.3 > 0.62;
  const damp = noise(px, py, 46, 86) + (hash2(px, py, 87) - 0.5) * 0.05 > 0.64;
  let c;
  if (gone || s.edge < 1.5) {
    const g = hash2(px >> 1, py >> 1, 88), clump = noise(px, py, 7, 89);
    c = !gone ? JOINT : clump > 0.64 ? '#553a26' : clump > 0.5 ? '#4a2e18' : clump < 0.33 ? '#2a1c14' : '#3d2a1d';
    if (gone && g > 0.988 && clump > 0.5) c = '#3a3a3e';              // grit
  } else {
    const p = hash2(s.id, 1, 90);
    c = p < 0.5 ? '#3a3a3e' : p < 0.66 ? '#2c2e33' : p < 0.78 ? '#2f2723' : '#4f4e52';
    if (s.edge < 3 && s.lit) c = { '#3a3a3e': '#4f4e52', '#2c2e33': '#3a3a3e', '#2f2723': '#3a3a3e', '#4f4e52': '#6a6865' }[c];
    else if (s.edge < 2.6) c = DOWN[c];
    else if (noise(px, py, 5, 91) > 0.74) c = DOWN[c];                // pits
    if (hash2(s.id, 2, 92) > 0.88 && Math.abs((px - s.cx) * (hash2(s.id, 3, 95) * 2.4 - 1.2) + (py - s.cy) + (noise(px, py, 6, 93) - 0.5) * 9) < 0.8) c = JOINT;   // a crack
  }
  const earth = gone;
  if (damp) c = earth ? (c === '#553a26' ? '#3d2a1d' : '#2a1c14') : DOWN[c] || c;
  /* the walls' foot: the damp stands there */
  const foot = Math.min(px - X0, X1 - 1 - px, py - Y0 + 4, Y1 - 1 - py);
  if (foot < 5 + noise(px, py, 14, 94) * 9) c = c === '#231d1f' ? c : DOWN[c] || c;
  return c;
}

/** The north wall's face, `h` px above the floor's edge. */
function wallAt(px, py) {
  const h = Y0 - 10 - py, wide = px - X0;                             // the face stands on the skirting, 10 px over the walkable row
  if (h < 0) return h > -3 ? VOID : floorAt(px, py);
  if (py < WALL + CAP) return py < WALL + 2 ? '#3a3a3e' : py === WALL + CAP - 1 ? VOID : noise(px, py, 9, 101) > 0.55 ? '#2f2723' : '#231d1f';
  /* oak: posts every five tiles, a top beam, a sill */
  const post = (wide + 5) % (T * 5), beam = py - WALL - CAP;
  const wood = (k, n, along) => (k === 0 ? VOID : k === 1 ? '#6e4c30' : k === n - 1 ? VOID : noise(along * 0.5, k * 4, 9, 102) > 0.6 ? '#3d2a1d' : '#553a26');
  if (post < 11) return wood(post, 11, py);
  if (beam < 8) return wood(beam, 8, px);
  if (post < 14 || beam < 11) return JOINT;                           // their shade on the stone
  const s = stone(px, py, 17, 11, 103, 3);
  if (s.edge < 1.3) return JOINT;
  const p = hash2(s.id, 1, 104);
  let c = p < 0.4 ? '#3a3a3e' : p < 0.75 ? '#2f2723' : p < 0.9 ? '#4f4e52' : '#3d2a1d';
  if (s.edge < 2.8 && s.lit) c = { '#3a3a3e': '#4f4e52', '#2f2723': '#4f4e52', '#4f4e52': '#6a6865', '#3d2a1d': '#553a26' }[c];
  if (h < 9 + noise(px, 0, 20, 105) * 9) c = DOWN[c] || c;
  return c;
}

/** The whole paint: { width, height, data }. */
export function paintCellar() {
  const data = Buffer.alloc(W * H * 4, 255);
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    let c = VOID;
    if (px >= X0 && px < X1 && py >= Y0 && py < Y1) c = floorAt(px, py);
    else if (px >= X0 && px < X1 && py >= WALL && py < Y0) c = wallAt(px, py);
    else {
      /* the side and south walls from above: a course of stone round the room, its inner edge dark */
      const out = Math.max(X0 - 1 - px, px - X1, py - Y1, WALL - py);
      if (out < 9 && py >= WALL - 2) {
        const s = stone(px, py, 12, 12, 106, 2);
        c = out === 0 || out === 8 ? VOID : s.edge < 1.2 ? JOINT : s.lit ? '#3a3a3e' : hash2(s.id, 1, 107) > 0.5 ? '#2f2723' : '#231d1f';
      }
    }
    data.set(rgb(c), (py * W + px) * 4);
  }
  /* flour: trodden out from the bin (south) and the sacks (north), thinning as it goes */
  for (const [cx, cy, r] of [[10.6, 10.7, 1.9], [16.7, 4.6, 1.7], [5.2, 5, 1.5]]) {
    for (let py = Math.round((cy - r) * T); py < Math.min(Y1, (cy + r) * T); py++) for (let px = Math.round((cx - r) * T); px < (cx + r) * T; px++) {
      if (py < Y0) continue;
      const d = Math.hypot((px / T - cx) / r, (py / T - cy) / (r * 0.62)), k = 1 - d;
      if (k > 0 && hash2(px, py, 111) < k * 1.5 * Math.max(0, noise(px, py, 13, 112) - 0.4) * 3) data.set(rgb(hash2(px >> 1, py, 113) < k * 0.7 ? '#8a867d' : '#6a6865'), (py * W + px) * 4);
    }
  }
  return { width: W, height: H, data };
}

if (process.argv[1] && process.argv[1].endsWith('cellar-ground.mjs')) {
  const file = join(ROOT, ART_DIR, 'mill', 'cellar_ground.png'), img = paintCellar();
  if (process.argv.includes('--check')) {
    const same = Buffer.compare(Buffer.from(decodePNG(readFileSync(file)).data), img.data) === 0;
    console.log(same ? '✓ cellar-ground: the committed paint is this file\'s' : '✗ cellar-ground: cellar_ground.png is not what this file paints: run it, then build.mjs --set mill');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, encodePNG(img));
  console.log('cellar-ground: ' + W + 'x' + H + ' painted');
}
