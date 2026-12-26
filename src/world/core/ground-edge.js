// src/world/core/ground-edge.js — WHERE THE PAINTED GROUND'S EDGES RUN: its noise, and how deep a pixel lies in a kind of tile, corners rounded off.
// Read by the painter (ground-paint.js) and by what must lie on its shore (ambient.js). PURE.

/** A lattice of random values, the same for the same seed, read smoothly at any (x, y): 0..1. */
export function hash(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 2147483647 / 7 | 0);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const ease = (t) => t * t * (3 - 2 * t);
export function noise(x, y, size, seed) {
  const gx = x / size, gy = y / size, ix = Math.floor(gx), iy = Math.floor(gy), fx = ease(gx - ix), fy = ease(gy - iy);
  const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed), c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** An edge the map draws in tiles, rounded: how much of a ground (`is`) lies in the 3 x 3 tiles round each tile, 0..1. */
export function rounded(is, w, h) {
  const soft = new Float32Array(w * h), across = new Uint8Array(w * h);
  /* each tile asked about once, then summed 1-2-1 along its row and down its column: asked nine times a tile, a whole town held a frame 40 ms */
  for (let y = 0; y < h; y++) {
    let left = is(0, y) ? 1 : 0, here = left;
    for (let x = 0; x < w; x++) { const next = x + 1 < w ? (is(x + 1, y) ? 1 : 0) : here; across[y * w + x] = left + 2 * here + next; left = here; here = next; }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) soft[y * w + x] = (across[Math.max(0, y - 1) * w + x] + 2 * across[y * w + x] + across[Math.min(h - 1, y + 1) * w + x]) / 16;
  return soft;
}
/** ...read at any px (x, y). */
export function softAt(soft, w, h, T, x, y) {
  const gx = Math.max(0, Math.min(w - 1.001, x / T - 0.5)), gy = Math.max(0, Math.min(h - 1.001, y / T - 0.5)), ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, i = iy * w + ix;
  const a = soft[i], b = soft[i + 1], c = soft[i + w] ?? a, d = soft[i + w + 1] ?? b;
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
/** How far inside the painted water a px lies, px (negative on land): the painter's own edge, for what moves along it too (core/ambient.js). */
export function waterDepth(is, w, h, T = 32) {
  const soft = rounded(is, w, h);
  return (x, y) => (softAt(soft, w, h, T, x, y) - 0.5) * 2.1 * T + (noise(x, y, 46, 3) - 0.5) * 16;
}
