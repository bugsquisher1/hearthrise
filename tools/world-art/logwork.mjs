// tools/world-art/logwork.mjs — felled timber drawn by rule: a stump in the ground, a log lying on it, a wall of logs holding a bank up (fell-ground.mjs and the grounds
// after it). Everything on hr-world-56-v2, light from the upper left. Used on rock and wood a step is already blocked by, never on an open tile.
import { hash2, noise } from './ground-finish.mjs';
import { VOID } from './stonework.mjs';

const FRESH = ['#8a6440', '#a88457', '#c49a5c'], OLD = ['#4f4e52', '#6a6865', '#8a867d'];

/** A stump on its foot (px): `r` half the width of its cut, `up` how high it was cut. `put(x, y, color)`; `old`: weathered gray. */
export function stump(put, x, foot, r, up, seed, old = false) {
  const [rim, wood, pale] = old ? OLD : FRESH, ry = Math.max(3, Math.round(r * 0.52)), cy = foot - up, off = (hash2(seed, 1, 91) - 0.5) * r * 0.5;
  for (let b = -ry - 1; b <= up + ry; b++) for (let a = -r - 5; a <= r + 5; a++) {
    const cut = Math.hypot(a / r, b / ry), root = Math.max(0, b - up * 0.45) * 0.5 * (0.6 + noise(x + a * 3, seed * 7, 9, 92)), side = Math.abs(a) - r - root, low = up + ry * Math.sqrt(Math.max(0, 1 - Math.min(1, (Math.abs(a) / (r + root + 0.5)) ** 2)));
    let c = null;
    if (cut <= 1) {
      const ring = Math.hypot((a - off) / r, b / ry) * r;
      c = cut > 0.84 ? (b > 0 ? VOID : rim) : ring < 1.4 ? rim : Math.floor(ring) % 4 === 3 ? wood : hash2(x + a, foot + b, 93) > 0.93 ? wood : pale;
      if (Math.abs(a - off - b * 0.6) < 0.7 && a > off) c = rim;   // the split the frost put in it
    } else if (b > 0 && side < 0 && b < low) {
      const t = (a + r) / (2 * r), bark = noise(x + a * 2.4, foot + b * 0.6, 4, 94);
      c = side > -1.2 || b > low - 1.4 ? VOID : old ? (t < 0.34 ? '#6a6865' : bark > 0.6 ? '#3a3a3e' : t < 0.7 ? '#4f4e52' : '#2f2723') : t < 0.26 ? '#6e4c30' : bark > 0.62 ? '#2a1c14' : t < 0.66 ? '#553a26' : '#3d2a1d';
    } else if (cut < 1.12 && b < 1) c = VOID;
    if (c) put(x + a, foot + b - ry, c);
  }
}

/** A log lying from (x0, y0) to (x1, y1), `r` half its thickness, its cut end at the second. `bark` dark to light; `cut` the end's rim, heart, ring and wood. */
export function log(put, x0, y0, x1, y1, r, seed, { bark = ['#2a1c14', '#3d2a1d', '#553a26', '#6e4c30', '#8a6440'], cut = ['#6e4c30', '#8a6440', '#a88457', '#c49a5c'] } = {}) {
  const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, flip = ux < 0 ? -1 : 1, e = Math.max(2, r * 0.6);
  for (let y = Math.floor(Math.min(y0, y1) - r - 2); y <= Math.max(y0, y1) + r + 2; y++) for (let x = Math.floor(Math.min(x0, x1) - r - 2); x <= Math.max(x0, x1) + r + 2; x++) {
    const t = (x - x0) * ux + (y - y0) * uy, v = (-(x - x0) * uy + (y - y0) * ux) * flip, face = Math.hypot((t - len) / e, v / r);
    let c = null;
    if (face <= 1) c = face > 0.8 ? cut[0] : face < 0.24 ? cut[1] : face > 0.44 && face < 0.6 ? cut[2] : cut[3];
    else if (face < 1.2 && t > len) c = VOID;
    else if (t >= -1 && t <= len && Math.abs(v) <= r + 0.6) {
      const g = noise(t * 0.5, v * 2.6 + seed * 31, 5, 95), s = v / r + (g - 0.5) * 0.5;
      c = Math.abs(v) > r - 0.6 || t < 0.6 ? VOID : g > 0.78 ? bark[0] : s < -0.52 ? bark[4] : s < -0.1 ? bark[3] : s < 0.4 ? bark[2] : bark[1];
    }
    if (c) put(x, y, c);
  }
}

/** A bank held up with logs, seen from the front, at a px of its face: `up` px over the foot. Posts every 44 px. */
export function cribbing(px, up, seed) {
  const post = ((px + 1000) % 44), j = Math.floor(up / 10), v = up - j * 10, tone = hash2(j, Math.floor((px + hash2(j, 2, seed) * 90) / 90), seed);
  if (post < 9) return post === 0 || post === 8 ? VOID : post < 3 ? '#8a6440' : post < 6 ? '#6e4c30' : '#3d2a1d';
  const g = noise(px * 0.4, up * 2, 5, seed + 1);
  return v === 0 ? VOID : v > 7 ? (tone > 0.5 ? '#8a6440' : '#6e4c30') : v > 3 ? (g > 0.7 ? '#3d2a1d' : tone > 0.3 ? '#553a26' : '#6e4c30') : '#3d2a1d';
}
