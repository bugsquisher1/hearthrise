// src/render/melee-marks.js - A HERO'S MELEE BLOW AS HARD PIXELS (owner 2026-12-26: "the tank's attacks are harder to appreciate in a crowd").
//
// PURE, a function of the blow's age alone. No sprite can hold it: each mark is turned to the way the blow was struck.
//   cut     a blade's arc across the struck body, its bulge away from the hero, drawn from one end to the other, outlined so it reads on snow and on ash
//   thud    a hammer's or a fist's: a ring opening where it lands, a short ray or two past the body
//   sparks  thrown on from the body the way the blow went, never back at the hero
//   dust    kicked up at the struck body's feet by a tank's blow
//   giveOf  how far the struck body gives way, whole art px: at once, then back in steps
// The tank's are the largest: it stands in the thick of the pack. A third of a second and gone, no glow, nothing lit (docs/ART_DIRECTION.md §11).
// A pixel is { x, y, tone, n }: art px, a --world-chip-* tone (tokens.css), n of 16 of the 4 x 4 order set (the Effects slider and the fade).

export const MELEE_LOOK = Object.freeze({
  lifeMs: 340,                   // every mark is gone by then
  drawMs: 60, thinMs: 160, arcMs: 260,   // the arc: drawn by, thinning from, gone at
  tank: Object.freeze({ r: 21, deep: 6, sparks: 10, far: 26, give: 4, dust: 7 }),
  other: Object.freeze({ r: 16, deep: 4, sparks: 6, far: 15, give: 2, dust: 0 }),
  span: 1.15, flat: 0.86,        // half the arc in radians, and how flat it lies
  cone: 0.95,                    // half the sparks' spread in radians
  giveMs: 170, critMore: 1,      // how long a struck body is out of its place; what a critical hit adds to it, art px
});

/* the i-th of a fixed scatter, 0 to 1 */
const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (v) => Math.max(0, Math.min(1, v));

/** How far the struck body stands out of its place `age` ms after a blow of `far` art px, along (dx, dy) (unit length), or null when it is back. */
export function giveOf(age, far, dx, dy) {
  if (!(age >= 0) || age >= MELEE_LOOK.giveMs) return null;
  const k = age / MELEE_LOOK.giveMs, d = Math.ceil(far * (k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65)), x = Math.round(dx * d), y = Math.round(dy * d);
  return x || y ? [x, y] : null;
}

/**
 * The marks of one blow at `age` ms on the body whose chest is at (x, y) and feet at (x, y + low), art px.
 * @param {{ dx: number, dy: number, tank: boolean, mark: 'cut' | 'thud' | null, crit?: boolean, sparks: number, seed: number }} hit  the way it was struck (unit length); no `mark`: the
 *   ability has art of its own and only the sparks and dust show; `sparks`: the share of them the Particles setting leaves, 0 to 1
 */
export function meleePixels(x, y, low, hit, age, alpha) {
  const L = MELEE_LOOK, S = hit.tank ? L.tank : L.other, a0 = Math.atan2(hit.dy, hit.dx), set = new Map(), solid = new Set(), all = clamp(alpha);
  if (!(age >= 0) || age >= L.lifeMs || all <= 0) return [];
  const put = (px, py, tone, n, ink = false) => { const k = Math.round(n * all), key = Math.round(px) + ',' + Math.round(py); if (k <= 0) return; set.set(key, { x: Math.round(px), y: Math.round(py), tone, n: k }); if (ink) solid.add(key); };
  /* the dust, under everything */
  for (let i = 0; i < S.dust && hit.sparks > 0; i++) {
    const k = age / (L.lifeMs * (0.7 + 0.3 * spot(i + hit.seed))), side = i % 2 ? 1 : -1, far = 4 + 11 * k * (0.5 + spot(i + 9)), big = k < 0.5 ? 2 : 1;
    if (k < 1) for (let u = 0; u < big; u++) for (let v = 0; v < big; v++) put(x + side * far + hit.dx * 6 * k + u, y + low - 1 - 5 * k * spot(i + 4) + v, spot(i + 2) > 0.4 ? 'dust' : 'dust-dark', 16 * (1 - k));
  }
  const n = age <= L.thinMs ? 16 : 16 * (1 - (age - L.thinMs) / (L.arcMs - L.thinMs)), r = S.r + (hit.crit ? 3 : 0);
  if (hit.mark === 'cut' && n > 0) {
    /* struck from the right one time and the left the next, as a blade comes back */
    const turn = hit.seed % 2 ? 1 : -1, drawn = Math.min(1, age / L.drawMs) * 2 * L.span, ox = x - hit.dx * (r - 5), oy = y - hit.dy * (r - 5) * L.flat;
    for (let s = 0; s <= drawn; s += 0.6 / r) {
      const w = s / (2 * L.span), deep = Math.max(1, S.deep * Math.sin(Math.PI * Math.min(1, 0.08 + w * 0.92)) ** 0.8), a = a0 + turn * (s - L.span);
      for (let j = 0; j < deep; j += 0.7) put(ox + Math.cos(a) * (r - j), oy + Math.sin(a) * (r - j) * L.flat, j < 1.6 ? 'flame-hot' : j < deep * 0.6 ? 'steel-lit' : 'steel', n, true);
    }
  } else if (hit.mark === 'thud' && n > 0) {
    const open = 1 - (1 - Math.min(1, age / L.arcMs)) ** 2, R = 4 + (r - 6) * open, deep = Math.max(1, S.deep * 0.7 * (1 - open * 0.7));
    for (let a = 0; a < Math.PI * 2; a += 0.6 / R) for (let j = 0; j < deep; j += 0.7) put(x + Math.cos(a) * (R - j), y + Math.sin(a) * (R - j) * L.flat, j < 1.2 ? 'flame-hot' : 'dust', n, true);
    for (const off of [-0.5, 0, 0.5]) for (let s = R + 3; s < R + 3 + 5 * (1 - open) + 2; s += 0.7) put(x + Math.cos(a0 + off) * s, y + Math.sin(a0 + off) * s * L.flat, 'flame-hot', n, true);
  }
  for (const key of solid) {
    const [px, py] = key.split(',').map(Number);
    for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solid.has((px + u) + ',' + (py + v))) put(px + u, py + v, 'steel-edge', n);
  }
  const many = Math.round(S.sparks * (hit.crit ? 1.5 : 1) * clamp(hit.sparks));
  for (let i = 0; i < many; i++) {
    const k = age / (L.lifeMs * (0.6 + 0.4 * spot(i + hit.seed * 3)));
    if (k >= 1) continue;
    const a = a0 + (spot(i + hit.seed * 7) - 0.5) * 2 * L.cone, far = 5 + S.far * (0.45 + 0.55 * spot(i + hit.seed)) * (1 - (1 - k) ** 2), long = k < 0.6 ? 3 : 1;
    for (let s = 0; s < long; s++) {   // the head of a tank's is two wide: it is seen over the bodies round it
      const px = x + Math.cos(a) * (far - s), py = y + Math.sin(a) * (far - s) * L.flat + 5 * k * k, tone = s < 1 ? 'flame-hot' : k < 0.4 ? 'ember' : 'spark';
      put(px, py, tone, 16);
      if (hit.tank && s < 2 && k < 0.6) put(px, py + 1, tone, 16);
    }
  }
  return [...set.values()];
}
