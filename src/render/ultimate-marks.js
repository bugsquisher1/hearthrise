// src/render/ultimate-marks.js - THE NEXT FIVE ULTIMATE ABILITIES AS HARD PIXELS (Tyler, 2026-12-27), beside big-move-marks.js: same tones, same sheet.
//
// PURE, a function of the effect's age alone. All of it lies on the ground, at a unit's feet or runs from one unit to another; only the storm's thin snow blows over the pack.
//   lick    fire standing round a burning enemy's feet, and the coal that jumps to the next (Living Flame)
//   plant   the tank's shield set down in front of a party mate, and the light that stays on the mate while it is covered (Get Behind Me)
//   blood   drops torn out of an enemy, on their way to the axes (Bleed Them Dry)
//   snow    a storm: white ground, snow driven round over it (White Out)
//   vial    saved light turning round the staff, and the ball it leaves as (Nothing Wasted)
import { BIG_MOVE_LOOK, sheet } from './big-move-marks.js';

const { flat } = BIG_MOVE_LOOK, TAU = Math.PI * 2;
const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (v) => Math.max(0, Math.min(1, v));
const dot = (put, x, y, r, tone, n) => { for (let u = -Math.ceil(r); u <= r; u++) for (let v = -Math.ceil(r); v <= r; v++) if (Math.hypot(u, v) <= r) put(x + u, y + v, tone, n); };

/** Fire round the feet of the enemy at (x, y), `age` of `ms`: tongues that rise and narrow, never over its body's middle. */
export const lickPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const grow = Math.min(1, age / 220) * Math.min(1, (ms - age) / 400);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.3, bx = x + Math.cos(a) * 13, by = y + Math.sin(a) * 13 * flat, high = grow * (7 + 7 * spot(i) + 3 * Math.sin(age / 70 + i * 2.1));
    for (let h = 0; h < high; h++) {
      const k = h / high, w = 2.6 * (1 - k) * grow, sway = Math.sin(age / 90 + i * 1.7 + h * 0.35) * 2 * k;
      for (let u = -w; u <= w; u++) put(bx + sway + u, by - h, k < 0.25 && Math.abs(u) < 1.2 ? 'flame-hot' : k < 0.5 ? 'ember' : k < 0.8 ? 'flame' : 'flame-deep');
    }
  }
});
/** The coal on its way, `trail` its spots, the newest first. */
export const coalPixels = (trail, alpha) => sheet(alpha, (put) => {
  for (let i = trail.length - 1; i >= 0; i--) { const k = 1 - i / trail.length; dot(put, trail[i][0], trail[i][1], 1 + 4 * k, i < 1 ? 'flame-hot' : i < 4 ? 'ember' : i < 8 ? 'flame' : 'flame-deep', Math.round(5 + 11 * k)); }
});

/* a kite shield, point down, in its own small grid: edge, plate, the gold boss */
const KITE = ['..eeeeeee..', '.elllssdse.', 'ellllssddse', 'elllgggddde', 'ellggggsdde', 'elllgggddde', '.ellssddde.', '.ellssddde.', '..elsdde...', '...esde....', '....ee.....'];
const KITE_TONE = Object.freeze({ e: 'steel-edge', l: 'steel-lit', s: 'steel', d: 'steel-dark', g: 'ember' });
/** The shield set down at (x, y) at `age` of `ms`: it drops the last bit to the ground, stands, and is taken up again. */
export const plantPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const drop = age < 90 ? (1 - age / 90) * 14 : 0, n = Math.round(16 * clamp((ms - age) / 160)), S = 2;
  KITE.forEach((line, v) => [...line].forEach((c, u) => { if (c !== '.') for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) put(x + (u - 5) * S + i, y - drop + (v - KITE.length) * S + j, KITE_TONE[c], n); }));
});
/** The light on a covered party mate at (x, y): a low half circle of plates before its feet, one going out for each fifth of the time. */
export const coverPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const left = 1 - age / ms;
  for (let i = 0; i < 5; i++) {
    if (i / 5 >= left) continue;
    const a = Math.PI * (0.14 + 0.18 * i), cx = x + Math.cos(a) * 17, cy = y + 2 + Math.sin(a) * 17 * flat, in0 = Math.min(1, age / 120 - i * 0.25);
    if (in0 > 0) for (let u = -3; u <= 3; u++) for (let v = -5; v <= 1; v++) if (Math.abs(u) + Math.max(0, v + 2) <= 4) put(cx + u, cy + v, Math.abs(u) === 3 || v === -5 || Math.abs(u) + Math.max(0, v + 2) === 4 ? 'flame-deep' : u < 0 ? 'ember' : 'flame', Math.round(14 * in0));
  }
});

/** Blood torn from (x0, y0) and drawn to (x1, y1), `k` 0 to 1 through the whole: each drop on its own arc, the first of them early. */
export const bloodPixels = (x0, y0, x1, y1, k, seed, alpha) => sheet(alpha, (put) => {
  if (k < 0 || k >= 1) return;
  for (let i = 0; i < 12; i++) {
    const q = (k - 0.3 * spot(seed + i)) / 0.7;
    if (q <= 0 || q >= 1) continue;
    const e = q * q * (3 - 2 * q), a = spot(seed + i + 40) * TAU, out = Math.sin(q * Math.PI) * (7 + 9 * spot(seed + i + 80)), r = 1.6 + 1.4 * spot(seed + i + 9);
    for (let j = 3; j >= 0; j--) { const b = Math.max(0, e - j * 0.035); dot(put, x0 + (x1 - x0) * b + Math.cos(a) * out, y0 + (y1 - y0) * b + Math.sin(a) * out * 0.7 - out * 0.4, Math.max(0.6, r - j * 0.6), j ? 'blood' : 'flame-deep', 16 - j * 3); }
  }
});

/** The storm round (x, y) at `age` of `ms`: snow settles on the ground, and long gusts drive round and round over it, the near side brighter than the far. */
export const snowPixels = (x, y, wide, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const open = 1 - (1 - Math.min(1, age / 420)) ** 3, show = Math.min(1, age / 200) * Math.min(1, (ms - age) / 700), R = wide * open;
  for (let i = 0; i < 120; i++) {   // what has fallen: short flat streaks on the ground
    const a = i * 2.399, d = Math.sqrt(spot(i + 5)) * 1.02, cx = x + Math.cos(a) * d * R, cy = y + Math.sin(a) * d * R * 0.85, w = Math.round((3 + 6 * spot(i + 17)) * Math.min(1, age / 700));
    for (let u = 0; u < w; u++) { put(cx + u, cy, 'steel-lit', Math.round(11 * show)); if (u > 0 && u < w - 1 && i % 2) put(cx + u, cy - 1, 'steel-lit', Math.round(8 * show)); }
  }
  for (let i = 0; i < 64; i++) {   // the gusts
    const d = 0.35 + 0.7 * spot(i + 200), a = spot(i + 400) * TAU + (age / 1000) * (4.6 - 2 * d), high = 2 + 36 * spot(i + 500) ** 1.3, L = Math.round((0.5 + 0.7 * spot(i + 700)) * d * R), n0 = show * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(a)));
    for (let u = 0; u < L; u++) {
      const b = a - u / (d * R + 1), k = u / L, px = x + Math.cos(b) * d * R, py = y + Math.sin(b) * d * R * 0.62 - high - 3 * k + 5;
      put(px, py, k < 0.4 ? 'snow' : 'steel-lit', Math.round(16 * n0 * (1 - k * k))); if (k > 0.1 && k < 0.6) put(px, py + 1, k < 0.35 ? 'steel-lit' : 'frost', Math.round(14 * n0 * (1 - k)));
    }
  }
  for (let i = 0; i < 110; i++) {   // and flakes, big ones, between them
    const d = 0.15 + 0.9 * spot(i + 900), a = spot(i + 950) * TAU + (age / 1000) * (3.8 - 1.6 * d), fx = x + Math.cos(a) * d * R, fy = y + Math.sin(a) * d * R * 0.7 - 40 * spot(i + 990) + 3 * Math.sin(age / 130 + i), n = Math.round(16 * show);
    for (let j = 0; j < (i % 3 ? 4 : 1); j++) put(fx + (j & 1), fy + (j >> 1), 'snow', n);
  }
});

/** What was saved, drawn in round the head of the staff at (x, y): `k` 0 to 1 as it fills, `much` 0 to 1 how much there is. */
export const vialPixels = (x, y, k, much, alpha) => sheet(alpha, (put) => {
  if (k < 0 || k >= 1) return;
  const n = 6 + Math.round(12 * much);
  for (let i = 0; i < n; i++) { const a = i * 2.4 + k * 5, far = (30 + 10 * spot(i)) * (1 - k) + 3; dot(put, x + Math.cos(a) * far, y + Math.sin(a) * far * 0.8, 1.2, i % 3 ? 'venom' : 'flame-hot', Math.round(6 + 10 * k)); }
  dot(put, x, y, (3 + 6 * much) * k, 'venom', 16); dot(put, x, y, (1.5 + 3.5 * much) * k, 'flame-hot', 16);
});
/** The ball on its way, `trail` its spots, the newest first. */
export const ballPixels = (trail, much, alpha) => sheet(alpha, (put) => {
  const R = 4 + 6 * much;
  for (let i = trail.length - 1; i > 0; i--) { const k = 1 - i / trail.length; dot(put, trail[i][0], trail[i][1], R * k * 0.8, i < 4 ? 'snow' : 'venom', Math.round(12 * k)); }
  dot(put, trail[0][0], trail[0][1], R, 'venom'); dot(put, trail[0][0], trail[0][1], R * 0.6, 'flame-hot');
});
/* what it goes off in: healing's own green, white at its heart */
export const GLOW = Object.freeze(['flame-hot', 'flame-hot', 'venom', 'venom', 'steel-dark']);
