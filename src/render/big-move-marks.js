// src/render/big-move-marks.js - THE LEAP'S LANDING AND THE GATHER'S FIRE AS HARD PIXELS (2026-12-25), as reap-marks.js draws the scythe's.
//
// PURE, a function of the effect's age alone. What no sprite can hold, since it runs from one tile to another or grows with its age:
//   shade   the shadow a leaping hero leaves on the ground under it
//   slam    where the hammer comes down: a ring of dust running out, cracks in the floor, chips of stone thrown up and falling
//   orb     the Fireball on its way, then hanging: its arms turn slowly inward while the monsters slide in
//   axe     a thrown axe, turning, with the streak it leaves
//   blast   the Fireball going off: puffs thrown out and thinning, one ring
// EASY ON THE EYES (Tyler, 2026-12-25: "would give me a headache"): nothing here fills the screen, blinks or shakes; each starts small and thins out.
// A pixel is { x, y, tone, n }: art px, a --world-chip-* tone (tokens.css), n of 16 of the 4 x 4 order set (the owner's Effects slider and the fade).

export const BIG_MOVE_LOOK = Object.freeze({
  slamMs: 700, blastMs: 620,
  flat: 0.62,        // how flat a circle lies on the ground
  orbUp: 16,         // art px the Fireball rises on its way
  gatherR: 62, blastR: 62,
});
/* hottest first */
export const FIRE = Object.freeze(['flame-hot', 'ember', 'flame', 'flame-deep', 'flame-dark']);
export const HAIL = Object.freeze(['steel-lit', 'frost', 'frost', 'steel', 'steel-dark']);

const { flat } = BIG_MOVE_LOOK;
const TAU = Math.PI * 2;
/* the i-th of a fixed scatter, 0 to 1 */
const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (v) => Math.max(0, Math.min(1, v));

/* `alpha`: the owner's opacity; put(x, y, tone, n) keeps the last pixel put on a spot */
function sheet(alpha, draw) {
  const set = new Map(), a = clamp(alpha);
  draw((x, y, tone, n = 16) => { const k = Math.round(n * a); if (k > 0) { x = Math.round(x); y = Math.round(y); set.set(x + ',' + y, { x, y, tone, n: k }); } });
  return [...set.values()];
}
function disc(put, x, y, r, tone, n) { for (let u = -Math.floor(r); u <= r; u++) for (let v = -Math.floor(r); v <= r; v++) { const d = Math.hypot(u, v); if (d <= r) put(x + u, y + v, typeof tone === 'function' ? tone(d / r) : tone, n); } }
function ring(put, x, y, r, thick, tone, n) { for (let a = 0; a < TAU; a += 0.7 / Math.max(6, r)) for (let j = 0; j < thick; j++) put(x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j) * flat, tone, n); }

/** The shadow under a hero in the air, (x, y) its feet's spot on the ground; `up` 0 to 1 how high it is. */
export const shadePixels = (x, y, up, alpha) => sheet(alpha, (put) => {
  const w = 9 - 3 * clamp(up);
  for (let u = -9; u <= 9; u++) for (let v = -3; v <= 3; v++) if ((u / w) ** 2 + (v / (w / 3)) ** 2 <= 1) put(x + u, y + v, 'steel-edge', 9);
});

/** The landing at `age` ms, round (x, y) on the ground. */
export const slamPixels = (x, y, age, alpha) => sheet(alpha, (put) => {
  const k = age / BIG_MOVE_LOOK.slamMs;
  if (k < 0 || k >= 1) return;
  const r = 12 + 44 * (1 - (1 - k) ** 3), thin = Math.round(16 * clamp((1 - k) * 1.6));
  for (let i = 0; i < 9; i++) {   // the cracks, each its own crooked line
    const a = i * 0.698 + 0.3, len = (24 + 14 * spot(i + 70)) * Math.min(1, age / 110);
    for (let s = 4; s < len; s++) { const cx = x + Math.cos(a) * s + Math.sin(s * 0.5 + i * 2) * 2, cy = y + Math.sin(a) * s * flat; put(cx, cy, 'steel-edge', thin); if (s < len * 0.6) put(cx + 1, cy, 'dust-dark', thin); }
  }
  if (k < 0.75) { const n = Math.round(14 * (1 - k / 0.75)); ring(put, x, y, r, 4 * (1 - k) + 1, 'spark', n); ring(put, x, y, r * 0.82, 2, 'dust', n); }
  for (let i = 0; i < 26; i++) {   // the chips
    const q = age / (420 + spot(i + 7) * 260), a = spot(i) * TAU, far = 18 + spot(i + 50) * 34, up = 14 + spot(i + 99) * 22, big = spot(i + 3) > 0.6 ? 3 : 2;
    if (q >= 1) continue;
    for (let u = 0; u < big; u++) for (let v = 0; v < big; v++) put(x + Math.cos(a) * far * q + u, y + Math.sin(a) * far * q * flat - up * 4 * q * (1 - q) + v, v ? 'dust-dark' : 'dust');
  }
});

/* an axe, its haft along x: from, to, the row, its tone */
const AXE = [[-6, 5, 0, 'dust'], [3, 5, -1, 'steel'], [2, 6, -2, 'steel'], [2, 6, -3, 'steel'], [1, 7, -4, 'steel'], [1, 6, -5, 'steel-lit']].flatMap(([a, b, y, tone]) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, y, y === -4 && (i === 0 || a + i === b) ? 'steel-lit' : tone]));
const AXE_SIZE = 2.6;

/** A thrown axe: `trail` its spots, the newest first, `age` ms in the air; the two spin opposite ways (`side`). The turn is by eighths, so its pixels stay hard. */
export const axePixels = (trail, age, side, alpha) => sheet(alpha, (put) => {
  for (let i = trail.length - 1; i > 0; i--) { const k = 1 - i / trail.length, [x, y] = trail[i]; disc(put, x, y, 2 + 7 * k, (d) => (d > 0.75 ? 'flame-deep' : d > 0.4 ? 'flame' : 'ember'), Math.round(12 * k)); }
  const [px, py] = trail[0], a = (Math.round(age / 70) * Math.PI / 4) * (side ? 1 : -1), c = Math.cos(a), s = Math.sin(a), body = new Map();
  for (const [x, y, tone] of AXE) for (let u = 0; u < 1; u += 0.25) for (let v = 0; v < 1; v += 0.25) { const X = (x + u) * AXE_SIZE, Y = (y + v + 2) * AXE_SIZE, gx = Math.round(px + X * c - Y * s), gy = Math.round(py + X * s + Y * c); body.set(gx + ',' + gy, [gx, gy, tone]); }
  for (const [x, y] of body.values()) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!body.has((x + u) + ',' + (y + v))) put(x + u, y + v, 'steel-edge');
  for (const [x, y, tone] of body.values()) put(x, y, tone);
});

/** The Fireball at `age` ms: `flyMs` from the caster (hx, hy) to its middle (x, y), then `hangMs` over it while it draws the monsters in. */
export const orbPixels = (hx, hy, x, y, age, flyMs, hangMs, tones, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= flyMs + hangMs) return;
  const hot = (d) => tones[d < 0.45 ? 0 : d < 0.72 ? 1 : 2];
  if (age < flyMs) {
    const at = (k) => [hx + (x - hx) * k, hy + (y - hy) * k - Math.sin(k * Math.PI) * BIG_MOVE_LOOK.orbUp], k = age / flyMs;
    for (let i = 9; i >= 0; i--) { const [px, py] = at(Math.max(0, k - i * 0.022)); disc(put, px, py, 5 - i * 0.42, i ? tones[i < 4 ? 2 : i < 7 ? 3 : 4] : hot, i < 6 ? 16 : 9); }
    return;
  }
  const b = age - flyMs, k = b / hangMs, r0 = BIG_MOVE_LOOK.gatherR * Math.min(1, b / 200) * (1 - 0.3 * k);
  for (let arm = 0; arm < 5; arm++) for (let s = 0; s < 1; s += 0.008) {   // five arms, one third of a turn in the whole hang
    if ((s * 40 + b * 0.02 + arm) % 7 < 1.4 && s < 0.55) continue;
    const r = r0 * (1 - s * 0.92), a = arm * (TAU / 5) + s * 3.6 + k * (TAU / 3), w = 1 + 5 * s * (1 - s);
    for (let j = 0; j < w; j++) put(x + Math.cos(a) * (r - j), y + Math.sin(a) * (r - j) * flat, tones[s < 0.25 ? 4 : s < 0.5 ? 3 : s < 0.78 ? 2 : 1], s < 0.3 ? 7 : 13);
  }
  disc(put, x, y, 5 + 5 * k, hot, 16);
});

/** The Fireball going off at `age` ms, round (x, y). */
export const blastPixels = (x, y, age, tones, alpha) => sheet(alpha, (put) => {
  const k = age / BIG_MOVE_LOOK.blastMs;
  if (k < 0 || k >= 1) return;
  const r = 10 + (BIG_MOVE_LOOK.blastR - 10) * (1 - (1 - k) ** 3), n = k > 0.75 ? 6 : k > 0.5 ? 10 : 15;
  if (k < 0.7) ring(put, x, y, r, 3 * (1 - k) + 1, tones[2], Math.round(12 * (1 - k)));
  for (let i = 0; i < 26; i++) {
    const a = spot(i) * TAU, far = r * (0.3 + 0.6 * spot(i + 40)), size = (10 - 8 * k) * (0.6 + 0.6 * spot(i + 11));
    disc(put, x + Math.cos(a) * far, y + Math.sin(a) * far * flat - 18 * k * spot(i + 21), size, (d) => tones[k > 0.6 ? 4 : d < 0.4 - k * 0.5 ? 1 : d < 0.7 ? 2 : 3], n);
  }
});
