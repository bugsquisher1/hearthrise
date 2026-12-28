// src/render/lasting-ultimate-marks.js - THE ULTIMATE ABILITIES THAT GO ON AFTER THE CAST AS HARD PIXELS (Tyler, 2026-12-28), beside big-move-marks.js: same tones,
// same sheet. PURE, a function of the effect's age alone.
//   crack   ground broken open round a landing, glowing at first, its slabs tipped up for as long as it stays broken (Hammerfall)
//   wick    the spark on a lit arrow: quicker and hotter as its time runs out (Short Fuse)
//   mantle  fire standing up behind a burning hero's shoulders (Living Flame)
import { BIG_MOVE_LOOK, sheet } from './big-move-marks.js';

const { flat } = BIG_MOVE_LOOK, TAU = Math.PI * 2;
const spot = (i) => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); };
const clamp = (v) => Math.max(0, Math.min(1, v));

const CRACKS = 11, SLABS = 16, GLOW_MS = 2600, OPEN_MS = 160, SHUT_MS = 900;
/** The broken ground round (x, y), `wide` art px across from its middle, at `age` of `ms`. */
export const crackPixels = (x, y, wide, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const open = clamp(age / OPEN_MS), show = clamp((ms - age) / SHUT_MS), n = Math.round(16 * show), hot = clamp(1 - age / GLOW_MS);
  for (let i = 0; i < CRACKS; i++) {
    const a = (i / CRACKS) * TAU + 0.4 * spot(i), len = wide * (0.7 + 0.3 * spot(i + 30)) * open;
    const line = (from, to, turn, thick) => {
      for (let s = from; s < to; s++) {
        const k = s / wide, bend = Math.sin(s * 0.33 + i * 2.3) * 3 * k, b = a + turn * (s - from) / wide, cx = x + Math.cos(b) * s - Math.sin(b) * bend, cy = y + (Math.sin(b) * s + Math.cos(b) * bend) * flat, w = Math.max(1, Math.round(thick * (1 - k)));
        for (let j = 0; j < w; j++) put(cx, cy + j, 'steel-edge', n);
        put(cx, cy - 1, 'dust-dark', Math.round(n * 0.8)); put(cx, cy + w, 'dust', Math.round(n * 0.6));
        if (hot > 0.05 && k < 0.75) put(cx, cy + (w >> 1), hot > 0.7 && k < 0.35 ? 'flame-hot' : hot > 0.4 ? 'flame' : 'flame-deep', Math.round(16 * hot * show));
      }
    };
    line(5, len, 0, 5);
    if (len > wide * 0.5) line(len * 0.45, len * 0.85, i % 2 ? 0.9 : -0.9, 3);
  }
  for (let i = 0; i < SLABS; i++) {   // slabs of ground tipped up between them
    const a = spot(i + 60) * TAU, d = wide * (0.25 + 0.65 * spot(i + 80)) * open, cx = Math.round(x + Math.cos(a) * d), cy = Math.round(y + Math.sin(a) * d * flat), w = 3 + Math.round(4 * spot(i + 100)), up = 2 + Math.round(3 * spot(i + 120));
    for (let u = -w; u <= w; u++) { const top = Math.round(up * (1 - (u + w) / (2 * w + 1) * 0.7)); for (let v = 0; v <= top; v++) put(cx + u, cy - v, v === top ? 'dust' : Math.abs(u) === w ? 'steel-edge' : 'dust-dark', n); put(cx + u, cy + 1, 'steel-edge', n); }
  }
});

/** The lit end of an arrow at (x, y), `age` of `ms`. */
export const wickPixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  const k = clamp(age / ms), beat = Math.sin(age / (90 - 60 * k)) > -0.3, r = 2 + 2.5 * k;
  if (beat) for (let u = -5; u <= 5; u++) for (let v = -5; v <= 5; v++) { const d = Math.hypot(u, v) / r; if (d <= 1) put(x + u, y + v, d < 0.5 ? 'flame-hot' : 'ember'); }
  for (let i = 0; i < 6; i++) { const q = (age / 260 + i / 6) % 1, a = -Math.PI / 2 + (spot(i + Math.floor(age / 260 + i / 6) * 7) - 0.5) * 2.4, far = 3 + 11 * q; put(x + Math.cos(a) * far, y + Math.sin(a) * far + 6 * q * q, q < 0.5 ? 'spark' : 'flame', Math.round(16 * (1 - q * 0.7))); }
});

/** Fire at the back of the hero whose feet are at (x, y): tongues that rise past its shoulders on both sides, its face left clear. */
export const mantlePixels = (x, y, age, ms, alpha) => sheet(alpha, (put) => {
  if (age < 0 || age >= ms) return;
  const grow = clamp(age / 260) * clamp((ms - age) / 500);
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1, out = 9 + 3 * (i >> 1), base = y - 4 - 4 * (i >> 1), high = grow * (20 - 3 * (i >> 1) + 7 * spot(i) + 5 * Math.sin(age / 85 + i * 1.9));
    for (let h = 0; h < high; h++) {
      const k = h / high, w = 3.4 * (1 - k) * grow, sway = Math.sin(age / 100 + i * 1.3 + h * 0.22) * 3 * k;
      for (let u = -w; u <= w; u++) put(x + side * out + sway + u, base - h, k < 0.25 && Math.abs(u) < 1.4 ? 'flame-hot' : k < 0.5 ? 'ember' : k < 0.8 ? 'flame' : 'flame-deep', Math.round(16 * (1 - k * 0.35)));
    }
  }
  for (let i = 0; i < 7; i++) { const q = (age / 900 + i / 7) % 1; put(x + (spot(i + 40) - 0.5) * 34 + Math.sin(age / 160 + i) * 3, y - 14 - 44 * q, q < 0.5 ? 'spark' : 'flame', Math.round(14 * grow * (1 - q))); }
});
