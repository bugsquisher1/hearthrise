// src/render/power-marks.js - A STRONG ABILITY'S LANDING AS HARD PIXELS (owner 2026-12-26: "slightly more visual impact on powerful abilities").
//
// PURE, a function of the landing's age alone, in the ability's own tones (big-move-marks.js FIRE, HAIL, GRIT and VENOM below).
//   crownPixels  one crown a landing: tongues of fire, ice, thorn or grit break out of the ground round the first body struck and run outward, dark at the rim
//                so they read on snow and on ash. Never a closed ring: that is a target's or a danger mark's shape
//   burstPixels  every body it strikes throws shards up and out from its chest
// It starts at once, thins out and is gone in about half a second: nothing fills the screen, blinks or shakes, nothing is lit.
// A pixel is { x, y, tone, n }: art px, a --world-chip-* tone (tokens.css), n of 16 of the 4 x 4 order set (the Effects slider and the fade).
import { clamp, FIRE, GRIT, HAIL, sheet, spot } from './big-move-marks.js';

export const POWER_LOOK = Object.freeze({
  lifeMs: 560,
  from: 7, flat: 0.6,                                  // the crown's first radius, and how flat it lies
  strong: Object.freeze({ r: 25, tongues: 11, tall: 16, shards: 8 }),   // an ability used every 10 seconds or more
  long: Object.freeze({ r: 34, tongues: 15, tall: 21, shards: 12 }),    // every 18 or more
  reach: 17, rise: 15,                                 // how far out and up a shard flies
});
const VENOM = Object.freeze(['steel-lit', 'venom', 'venom', 'dust-dark', 'steel-edge']);
/** An ability's tones by its element, hottest first. */
export const POWER_TONES = Object.freeze({ ember: FIRE, frost: HAIL, poison: VENOM, none: GRIT });

/** The crown at `age` ms, round (x, y) on the ground: its tongues run outward and stand tallest a third of the way. */
export function crownPixels(x, y, age, tones, long, alpha) {
  const L = POWER_LOOK, S = long ? L.long : L.strong, k = age / L.lifeMs;
  if (!(k >= 0) || k >= 1) return [];
  return sheet(alpha, (put) => {
  const r = L.from + (S.r - L.from) * (1 - (1 - k) ** 3), stand = k < 0.3 ? 0.45 + 0.55 * (k / 0.3) : 1 - (k - 0.3) / 0.7;
  const spikes = Array.from({ length: S.tongues }, (_, i) => {
    const a = ((i + 0.6 * spot(i + 5)) / S.tongues) * Math.PI * 2, far = r * (0.8 + 0.25 * spot(i + 17));
    return { x: x + Math.cos(a) * far, y: y + Math.sin(a) * far * L.flat, lean: Math.cos(a) * 0.45, h: S.tall * (0.55 + 0.45 * spot(i + 40)) * stand };
  }).sort((p, q) => p.y - q.y);
  for (const q of spikes) for (const rim of [true, false]) for (let v = 0; v <= q.h; v++) {   // wide at its foot, one pixel at its tip, a dark rim under it
    const half = 3.4 * (1 - v / (q.h + 1)) * (0.5 + 0.5 * stand), up = v / Math.max(1, q.h), cx = q.x + q.lean * v;
    for (let u = -Math.ceil(half); u <= Math.ceil(half); u++) {
      if (Math.abs(u) > half) continue;
      if (rim) { put(cx + u - 1, q.y - v, 'steel-edge', 16); put(cx + u + 1, q.y - v, 'steel-edge', 16); put(cx + u, q.y - v - 1, 'steel-edge', 16); } else put(cx + u, q.y - v, tones[Math.abs(u) < half * 0.45 && up < 0.6 ? 0 : up < 0.7 ? 1 : 2], 16);
    }
  }
  });
}

/** The shards off one struck body at `age` ms, its chest at (x, y); `share` of them flies (the Particles setting, 0 to 1). */
export function burstPixels(x, y, age, tones, long, share, seed, alpha) {
  const L = POWER_LOOK, many = Math.round((long ? L.long : L.strong).shards * clamp(share));
  if (!(age >= 0) || age >= L.lifeMs) return [];
  return sheet(alpha, (put) => {
  for (let i = 0; i < many; i++) {
    const k = age / (L.lifeMs * (0.65 + 0.35 * spot(i + seed)));
    if (k >= 1) continue;
    const a = ((i + spot(i + seed * 3)) / many) * Math.PI * 2, far = 5 + L.reach * (0.6 + 0.4 * spot(i + 31)) * (1 - (1 - k) ** 2), up = L.rise * (0.5 + 0.5 * spot(i + 12)) * 4 * k * (1 - k);
    const big = k < 0.55 ? 2 : 1, px = x + Math.cos(a) * far, py = y + Math.sin(a) * far * L.flat - up;
    for (let u = 0; u < big; u++) for (let v = 0; v < big; v++) put(px + u, py + v, tones[k < 0.3 ? 0 : k < 0.7 ? 1 : 2], 16);
  }
  });
}
