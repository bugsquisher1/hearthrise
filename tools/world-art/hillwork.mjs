// tools/world-art/hillwork.mjs — land with height, for a ground painted by rule (muster-ground.mjs and the ones after it): every blocked cell a hill, barrows and knolls raised on
// it, lit from the upper left, standing stones, and the stone mouths let into it. Everything on hr-world-56-v2, nothing scaled.
import { hash2, noise } from './ground-finish.mjs';
import { rgb, VOID } from './stonework.mjs';

/** A picture of numbers, softened: three box blurs of `r` px each way, the edge carried on past the picture. */
function soften(a, w, h, r) {
  let from = a, to = new Float32Array(w * h);
  for (let pass = 0; pass < 3; pass++) for (const [len, lines, step, jump] of [[w, h, 1, w], [h, w, w, 1]]) {
    for (let l = 0; l < lines; l++) {
      const o = l * jump, at = (i) => from[o + Math.max(0, Math.min(len - 1, i)) * step];
      let sum = 0; for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < len; i++) { to[o + i * step] = sum / (r * 2 + 1); sum += at(i + r + 1) - at(i - r); }
    }
    [from, to] = [to, from === a ? new Float32Array(w * h) : from];
  }
  return from;
}

/** The height of the land, in px: `mask` 1 where it is hill. `rise` how high a hill stands, `soft` how far its flank runs; `domes` [{ x, y, a, b, h }] in px, the knolls raised on it. */
export function relief(mask, w, h, { rise = 40, soft = 16, domes = [], seed = 1 } = {}) {
  const base = soften(Float32Array.from(mask), w, h, soft), out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, base[i] - 0.34) * 1.52 * rise;
  for (const d of domes) for (let y = Math.max(0, Math.floor(d.y - d.b)); y < Math.min(h, d.y + d.b); y++) for (let x = Math.max(0, Math.floor(d.x - d.a)); x < Math.min(w, d.x + d.a); x++) {
    const i = y * w + x; if (!mask[i]) continue;
    const r = Math.hypot((x - d.x) / d.a, (y - d.y) / d.b) + (noise(x, y, 46, seed) - 0.5) * 0.16;
    if (r < 1) out[i] = Math.max(out[i], rise * 0.7 + d.h * Math.sqrt(1 - r * r) ** 1.3);
  }
  return soften(out, w, h, 2);
}
/** How the light lies on it at a px, -1 to 1: 0 flat, over 0 where the ground faces up and left. */
export function lightOn(z, w, h, x, y, reach = 3) {
  const at = (a, b) => z[Math.max(0, Math.min(h - 1, b)) * w + Math.max(0, Math.min(w - 1, a))];
  const gx = (at(x + reach, y) - at(x - reach, y)) / (reach * 2), gy = (at(x, y + reach) - at(x, y - reach)) / (reach * 2);
  return Math.max(-1, Math.min(1, gx * 0.62 + gy * 0.9));
}

/** A rough stone set on end, drawn by `put(x, y, color)`: its foot, half width, height and number; `glow` -1 or 1, the side a cold light falls on; the stone's own colors, light to dark, and its moss. */
export function slab(put, cx, foot, hw, up, n, glow = 0, [hot, lit, mid, low, dark, moss] = ['#aaa49a', '#8a867d', '#6a6865', '#4f4e52', '#3a3a3e', '#4a5a2a']) {
  const lean = (hash2(n, 1, 41) - 0.5) * 0.24;
  for (let b = -up; b <= 2; b++) for (let a = -hw - 6; a <= hw + 6; a++) {
    const t = -b / up, x = a - (glow ? 0 : -b * lean), wide = hw * (glow ? 1 : 1.06 - t * 0.2) - (t > 0.76 ? ((t - 0.76) * 4.2) ** 2 * hw * 0.7 : 0) + (noise(cx + a * 0.2, b, 9, n) - 0.5) * 3, edge = wide - Math.abs(x), tex = noise(cx + a, b * 0.8, 5, n + 9);
    if (edge < 0) continue;
    const c = edge < 1.2 || b === -up || b > 1 ? VOID : x < -hw * 0.45 ? (tex > 0.62 ? hot : lit) : x > hw * 0.5 ? (tex > 0.5 ? low : dark) : tex > 0.7 ? low : tex > 0.2 ? mid : lit;
    put(cx + a, foot + b, noise(cx + a, b, 6, n + 20) > 0.78 && edge > 1.2 && b > -up * 0.5 ? moss : glow && edge >= 1.2 && a * glow > hw * 0.45 ? '#4f7a80' : c);
  }
}

/** The stone mouth of a barrow, as a piece of its own: { width, height, data }. `half` px from its middle to an upright, `tall` its opening; `cold` the light that stands in it. */
export function mouth({ half = 15, tall = 34, seed = 1, wings = 2, cold = ['#0b0a0c', '#1a2c44', '#2e4a52', '#4f7a80', '#86b4b4'], tones = ['#aaa49a', '#8a867d', '#6a6865', '#4f4e52', '#3a3a3e', '#4a5a2a'] } = {}) {
  const post = Math.round(half * 0.62) + 3, lint = Math.round(tall * 0.3) + 3, wing = 13, W = (half + post + wings * wing + 4) * 2 + 1, H = tall + lint + 7, mid = W >> 1, foot = H - 4, data = Buffer.alloc(W * H * 4);
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) data.set([...rgb(c), 255], (y * W + x) * 4); };
  for (let k = wings; k > 0; k--) for (const s of [-1, 1]) slab(put, Math.round(mid + s * (half + post + (k - 0.45) * wing)), foot, 7, Math.round(tall * (0.78 - k * 0.17)), seed + 30 + k * 2 + (s > 0 ? 1 : 0), 0, tones);
  /* the dark in it, and what stands in the dark */
  for (let b = -tall; b <= 1; b++) for (let a = -half; a <= half; a++) {
    const r = Math.hypot(a / (half * 0.95), (b + tall * 0.1) / (tall * 0.86)) + (noise(mid + a, b, 7, seed + 3) - 0.5) * 0.34, t = r < 0.3 ? 4 : r < 0.5 ? 3 : r < 0.72 ? 2 : r < 0.94 ? 1 : 0;
    put(mid + a, foot + b, b > -1 ? '#17141a' : cold[t]);
  }
  for (const s of [-1, 1]) slab(put, mid + s * (half + (post >> 1)), foot, post >> 1, tall + 1, seed + (s > 0 ? 2 : 1), -s, tones);
  /* the lintel */
  const lw = half + post + 5;
  for (let b = 0; b < lint; b++) for (let a = -lw; a <= lw; a++) {
    const edge = Math.min(b, lint - 1 - b, lw - Math.abs(a) - Math.abs(b - lint / 2) * 0.2 + (noise(a, b, 8, seed + 5) - 0.5) * 3), tex = noise(mid + a, b, 6, seed + 6);
    if (edge < 0) continue;
    put(mid + a, b + 1, edge < 1.1 ? VOID : b < lint * 0.34 ? (tex > 0.55 ? tones[0] : tones[1]) : b > lint * 0.72 ? tones[3] : tex > 0.72 ? tones[5] : tex > 0.3 ? tones[2] : tones[3]);
  }
  return { width: W, height: H, data };
}
