// src/render/reap-marks.js - THE CHAIN SCYTHE'S PULL AND SWEEP AS HARD PIXELS (2026-12-24).
//
// PURE. Two effects no sprite can hold, since one is as long as the pull and the other turns with its age:
//   chain   from the hero's hand to the monster on the hook, link by link, with the blade's crescent at the monster's end. It shortens as the
//           monster slides in (timeline.js pull) and thins out once it is there
//   sweep   a full circle: the blade runs round the hero once, a bright edge with a long tail behind it, wide enough to pass over the eight
//           tiles beside the hero, and outlined, so it reads on snow and on ash (owner's clip 2026-12-24: "easier to see")
// A pixel is { x, y, tone, n }: art px, a --world-chip-* tone (tokens.css), n of 16 of the 4 x 4 order set (the owner's Effects slider and the fade).
import { PULL_SLIDE_MS } from '../data/world/motion.js';

export const REAP_LOOK = Object.freeze({
  slideMs: PULL_SLIDE_MS,       // the pull itself (live-engine.js times the monster's step by it)
  chainMs: 560,                 // the chain: the slide, then this much less holding and thinning out
  sweepMs: 620, turnShare: 0.7, // one sweep, and the share of it the blade is turning in; the rest thins out
  sweepR: 42, squash: 0.68, thick: 9, tail: 1.6,   // art px out from the hero, how flat the circle lies, the blade's depth, the tail in radians
  hand: 10, hookR: 9,
});
const LINKS = ['steel-lit', 'steel', 'steel-dark'];

/* the set's pixels, a dark one on every empty side first */
function drawn(set, n) {
  const out = [], edge = new Set();
  for (const k of set.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const e = (x + a) + ',' + (y + b); if (!set.has(e) && !edge.has(e)) { edge.add(e); out.push({ x: x + a, y: y + b, tone: 'steel-edge', n }); } }
  }
  for (const [k, tone] of set) { const [x, y] = k.split(',').map(Number); out.push({ x, y, tone, n }); }
  return out;
}
const strength = (alpha, left) => Math.round(16 * Math.max(0, Math.min(1, alpha)) * Math.max(0, Math.min(1, left)));

/** The chain at `age` ms, from the hero's middle (hx, hy) to the monster's (mx, my), art px. */
export function chainPixels(hx, hy, mx, my, age, alpha) {
  const L = REAP_LOOK, n = strength(alpha, age <= L.slideMs ? 1 : 1 - (age - L.slideMs) / (L.chainMs - L.slideMs));
  if (n <= 0 || age < 0) return [];
  const ang = Math.atan2(my - hy, mx - hx), dx = Math.cos(ang), dy = Math.sin(ang), set = new Map();
  const ax = hx + dx * L.hand, ay = hy + dy * L.hand * 0.5, steps = Math.max(1, Math.round(Math.max(Math.abs(mx - ax), Math.abs(my - ay))));
  for (let i = 0; i <= steps; i++) set.set(Math.round(ax + ((mx - ax) * i) / steps) + ',' + Math.round(ay + ((my - ay) * i) / steps), LINKS[i % 3]);
  for (let y = -L.hookR; y <= L.hookR; y++) for (let x = -L.hookR; x <= L.hookR; x++) {   // the blade, its hollow toward the hero
    const u = x * dx + y * dy, v = -x * dy + y * dx, r = Math.hypot(u, v), q = Math.hypot(u + 4, v);
    if (r <= L.hookR && q > L.hookR + 0.6) set.set(Math.round(mx + x) + ',' + Math.round(my + y), q < L.hookR + 1.6 ? 'steel-lit' : 'steel');
  }
  return drawn(set, n);
}

/** The sweep at `age` ms round (cx, cy), art px. */
export function sweepPixels(cx, cy, age, alpha) {
  const L = REAP_LOOK, turn = L.sweepMs * L.turnShare, k = Math.min(1, age / turn);
  const n = strength(alpha, age <= turn ? 1 : 1 - (age - turn) / (L.sweepMs - turn));
  if (n <= 0 || age < 0) return [];
  const head = -Math.PI / 2 + k * 2 * Math.PI, tail = Math.min(L.tail + k * 3, k * 2 * Math.PI), set = new Map();
  for (let a = 0; a <= tail; a += 0.012) {
    const near = 1 - a / Math.max(0.01, tail), deep = Math.max(1, L.thick * near);
    for (let j = 0; j < deep; j++) {
      const key = Math.round(cx + Math.cos(head - a) * (L.sweepR - j)) + ',' + Math.round(cy + Math.sin(head - a) * (L.sweepR - j) * L.squash);
      if (!set.has(key)) set.set(key, j < 2 && near > 0.35 ? 'steel-lit' : near > 0.6 ? 'steel-lit' : near > 0.25 ? 'steel' : 'steel-dark');
    }
  }
  return drawn(set, n);
}
