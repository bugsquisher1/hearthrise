// ════════════════════════════════════════════════════════════════════════
// src/render/boss-fall-marks.js — A BOSS'S LAST MOMENT, IN PIXELS (when: src/hunt-view/fight-feel.js FF-3). Whole art px in the palette's own tones, no gradient
// and no wash over the screen: rays burst out of him as the last blow lands, and sparks leave the body while he lies. Pure.
//   (x, y)   the ground under his feet, art px        age   ms since it began
// ════════════════════════════════════════════════════════════════════════
import { BOSS_DOWN, BOSS_MEET } from '../data/fight-feel.js';
import { sheet, spot } from './big-move-marks.js';

const TAU = Math.PI * 2, CHEST = 34, RAYS = 13, MOTES = 30;

export const lastBlowPixels = (x, y, age, alpha) => sheet(alpha, (put) => {
  const k = age / BOSS_DOWN.blowMs;
  if (k < 0 || k >= 1) return;
  const cy = y - CHEST, out = 1 - (1 - k) ** 3;
  for (let i = 0; i < RAYS; i++) {   // each ray flies out, its tail catching up until nothing is left of it
    const a = (i / RAYS) * TAU + spot(i) * 0.35, far = 58 + 44 * spot(i + 20), head = 14 + far * out, tail = 14 + far * Math.min(1, k * 1.15) ** 2;
    for (let r = tail; r < head; r++) {
      const q = (r - tail) / Math.max(1, head - tail), wide = i % 3 === 0 && q > 0.25 && q < 0.8;
      const px = x + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.8;
      put(px, py, q > 0.6 ? 'flame-hot' : q > 0.3 ? 'ember' : 'flame');
      if (wide) put(px + (Math.abs(Math.sin(a)) > 0.7 ? 1 : 0), py + (Math.abs(Math.sin(a)) > 0.7 ? 0 : 1), 'ember');
    }
  }
});

export const motePixels = (x, y, age, alpha) => sheet(alpha, (put) => {
  for (let i = 0; i < MOTES; i++) {
    const born = spot(i + 5) * BOSS_DOWN.motesMs * 0.55, life = 700 + spot(i + 31) * 450, q = (age - born) / life;
    if (q < 0 || q >= 1) continue;
    const px = x + (spot(i) - 0.5) * 62 + Math.sin(q * 5 + i) * 3, py = y - 2 - spot(i + 60) * 14 - 44 * q, tone = q < 0.3 ? 'flame-hot' : q < 0.65 ? 'ember' : 'flame-deep';
    put(px, py, tone); if (q < 0.6) put(px, py + 1, tone); if (q < 0.35 && i % 2) put(px + 1, py, 'ember');
  }
});

export const roarPixels = (x, y, age, alpha) => sheet(alpha, (put) => {
  for (let i = 0; i < 3; i++) {   // three rings, one behind the other, broken where the floor is rough
    const k = (age - i * 130) / (BOSS_MEET.roarMs - 260);
    if (k < 0 || k >= 1) continue;
    const r = 16 + 74 * (1 - (1 - k) ** 2), n = Math.round(16 * Math.min(1, (1 - k) * 1.5));
    for (let a = 0; a < TAU; a += 0.8 / r) {
      if (spot(Math.floor(a * 7) + i * 40) < 0.22) continue;
      const px = x + Math.cos(a) * r, py = y - 4 + Math.sin(a) * r * 0.55;
      put(px, py, i ? 'dust' : 'flame-hot', n); put(px, py + 1, i ? 'dust-dark' : 'ember', n);
    }
  }
});
