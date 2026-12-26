// tools/world-art/groundwork.mjs — what the grounds that share Hask's Ford's walk are laid out with (ash-ground.mjs, tanyard-ground.mjs): the way through, the six rooms a
// party fights in, sawn courses, and a drawing's colors moved by how light they are. Everything on hr-world-56-v2, nothing scaled.
import { hash2, noise } from './ground-finish.mjs';
import { rgb } from './stonework.mjs';

const T = 32;
export const clamp = (v) => Math.max(0, Math.min(1, v));
export const pick = (p, list) => list[Math.min(list.length - 1, Math.floor(p * list.length))];

/* in tiles: in from the west, along the south rooms; over the crossing and up to both north ends */
const WALK = [[[-1, 30], [5, 30.2], [11, 31.4], [18, 31.4], [26, 30.4], [34, 30.6], [40, 31.2], [46, 30], [49.4, 29.4]], [[27.6, 30], [28.4, 25], [29, 21], [29.2, 16], [29.4, 11.4], [27.4, 8.6], [20, 8.2], [13, 7.8]], [[29.4, 11.4], [34, 9.8], [40, 8.6], [44, 7.6], [47.4, 7.4]]];
const SEGS = WALK.flatMap((w) => { let s = 0; return w.slice(1).map((b, i) => { const a = w[i], at = s; s += Math.hypot(b[0] - a[0], b[1] - a[1]) * T; return [a, b, at]; }); });
/** How far a px is from the middle of the way through, and how far along it. */
export function way(px, py) {
  let d = 999, along = 0;
  for (const [[ax, ay], [bx, by], at] of SEGS) {
    const dx = (bx - ax) * T, dy = (by - ay) * T, n = dx * dx + dy * dy, t = clamp(((px - ax * T) * dx + (py - ay * T) * dy) / n), q = Math.hypot(px - ax * T - dx * t, py - ay * T - dy * t);
    if (q < d) { d = q; along = at + t * Math.sqrt(n); }
  }
  return { d, along };
}
/* where a party fights, first room to last: the middle x, y and half sizes in tiles */
const ROOMS = [[10.4, 31.4, 5.4, 3.2], [28.4, 30.4, 5.2, 3.2], [49.4, 29.4, 5, 3.2], [29.4, 9.3, 5, 3], [48.4, 7.4, 5.4, 3], [15.4, 8.2, 5, 2.8]];
/** How calm the floor is at a px (0-1, 1 in the middle of a fight) and which room it belongs to, 0-5. */
export function calm(px, py) {
  const ragged = (noise(px, py, 104, 11) - 0.5) * 0.8 + (noise(px, py, 38, 12) - 0.5) * 0.34;
  let k = 0, room = null;
  ROOMS.forEach(([x, y, a, b], i) => { const r = Math.hypot((px / T - x) / a, (py / T - y) / b), v = 1.36 - r + ragged * Math.min(1, r); if (v > k) { k = v; room = i; } });
  return { k: clamp(k * 1.6), room };
}
/** The room a px is nearest. */
export const nearest = (px, py) => ROOMS.reduce((best, [x, y], i) => { const d = Math.hypot(px / T - x, (py / T - y) * 1.4); return d < best[0] ? [d, i] : best; }, [999, 0])[1];

/** Stone or brick in courses: { edge: px to the nearest joint, id, lit: on its upper or left rim, u, v }. */
export function sawn(px, py, w, h, seed) {
  const j = Math.floor(py / h), at = px + hash2(j, 1, seed) * w, i0 = Math.floor(at / w), cut = (i) => (i + (hash2(i, j, seed + 1) - 0.5) * 0.5) * w;
  let i = i0; if (at < cut(i)) i--; else if (at >= cut(i + 1)) i++;
  const a = at - cut(i), b = cut(i + 1) - at, v = py - j * h, c = h - v;
  return { edge: Math.min(a, b, v, c), id: i * 137 + j, lit: Math.min(a, v) < Math.min(b, c), u: a, v };
}
/** A drawing's colors moved onto `tones`, dark to light, by how light each is. */
export const cast = (tones, dark = 14, light = 190) => (c) => { const [r, g, b] = rgb(c), l = r * 0.3 + g * 0.59 + b * 0.11; return tones[Math.max(0, Math.min(tones.length - 1, Math.floor(((l - dark) / (light - dark)) * tones.length)))]; };
/** What a px of the sheet is in the walk's own grid. */
export const cellOf = (rows) => (px, py) => rows[Math.max(0, Math.min(rows.length - 1, Math.floor(py / T)))][Math.max(0, Math.min(rows[0].length - 1, Math.floor(px / T)))];
/** The walk's edges as they were built: straight, a px or two of wear. Two masks, `solid` and `sunk`. */
export function builtMasks(rows, { step = 4, seed = 1 } = {}) {
  const w = rows[0].length * T, h = rows.length * T, cell = cellOf(rows), solid = new Uint8Array(w * h), sunk = new Uint8Array(w * h);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const wear = Math.round((noise(px, py, 11, seed + 4) - 0.5) * 3), bx = Math.floor(px / 70), by = Math.floor(py / 52);
    const c = cell(px + Math.round((hash2(by, bx, seed) - 0.5) * 2 * step) + wear, py + Math.round((hash2(bx, by, seed + 1) - 0.5) * 2 * step) + wear);
    if (c === '#') solid[py * w + px] = 1; else if (c === '~') sunk[py * w + px] = 1;
  }
  return { solid, sunk, w, h };
}
/** The px of the drawn foot of a wall over tile row `y` at tile `x`. */
export function footAt(solid, w, x, y) {
  const px = Math.round(x * T), y0 = Math.round(y * T);
  for (let k = 0; k < 44; k++) for (const v of [y0 + k, y0 - k]) if (solid[v * w + px] && !solid[(v + 1) * w + px]) return v;
  throw new Error('groundwork: no wall over tile ' + x + ',' + y);
}
