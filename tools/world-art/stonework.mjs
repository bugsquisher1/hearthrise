// tools/world-art/stonework.mjs — what the grounds painted by rule are laid with (cellar-ground.mjs, sewer-ground.mjs): stones of a jittered lattice and the
// tones they step through, on hr-world-56-v2. PURE.
import { hash2, noise } from './ground-finish.mjs';

export const VOID = '#0b0a0c', JOINT = '#17141a';
export const rgb = (h) => h.match(/[0-9a-f]{2}/gi).map((v) => parseInt(v, 16));
/** One step down, for damp and shade. */
export const DOWN = Object.freeze({ '#6a6865': '#4f4e52', '#4f4e52': '#3a3a3e', '#3a3a3e': '#2c2e33', '#2c2e33': '#231d1f', '#2f2723': '#231d1f', '#231d1f': '#17141a', '#3d2a1d': '#2a1c14', '#553a26': '#3d2a1d',
  '#4a2e18': '#2a1c14', '#6e4c30': '#553a26', '#2a1c14': '#17141a' });
/** The field, where a party fights: a stone's own colour drawn in to one middle grey and its joint one step under it, so dark armor reads. */
export const FIELD = Object.freeze({ '#17141a': '#3a3a3e', '#231d1f': '#3a3a3e', '#2c2e33': '#4f4e52', '#2f2723': '#4f4e52', '#3a3a3e': '#4f4e52', '#6a6865': '#4f4e52', '#553a26': '#3d2a1d', '#4a2e18': '#3d2a1d' });

/** The nearest two stones of a jittered lattice: { edge, id, cx, cy, lit } with `lit` true on a stone's upper-left rim. */
export function stone(px, py, sw, sh, seed, warp = 6) {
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
