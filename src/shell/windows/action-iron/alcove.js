// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/action-iron/alcove.js — THE STONE NICHE AN ACTION STANDS IN (Configure Action, ?ui=iron; the owner's leftover screens, 2026-12-22):
// a course of masonry over a step with a few live coals, lit by the action's own element. Painted once a glow.
// ════════════════════════════════════════════════════════════════════════
import { lit, pxCanvas, rn } from '../town-iron/brush.js';

/* the light an element throws ("r,g,b") */
const GLOW = Object.freeze({ fire: '255,120,40', frost: '110,170,255', leaf: '130,210,110', blood: '255,70,48', ember: '255,170,84' });

/** The niche, `w` by `h` art px (iron-action.css .cfa-wall), lit by `glow`, a key of GLOW. */
export function alcove(w, h, glow) {
  return pxCanvas(w, h, (r, x) => {
    const q = rn(41);
    r(0, 0, w, h, '#0b0c0e');
    for (let Y = 0, k = 0; Y < h - 6; Y += 9, k++) {
      for (let X = -(k % 2) * 11; X < w; X += 22) {
        r(X + 1, Y + 1, 21, 8, ['#1b1e22', '#1e2226', '#191c20'][(q() * 3) | 0]);
        r(X + 1, Y + 1, 21, 1, '#2a2e34'); r(X + 1, Y + 8, 21, 1, '#121417');
        if (q() < 0.4) r(X + 4 + (q() * 12 | 0), Y + 3 + (q() * 4 | 0), 2, 1, '#14171a');
      }
    }
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(5,5,6,0)'); g.addColorStop(0.42, 'rgba(5,5,6,.35)'); g.addColorStop(1, 'rgba(5,5,6,.86)');
    r(0, 0, w, h, g);
    lit(x, 24, h / 2, 34, 0.62, GLOW[glow] || GLOW.ember);
    r(0, h - 6, w, 6, '#26292e'); r(0, h - 6, w, 1, '#454b54'); r(0, h - 1, w, 1, '#0b0c0e');
    for (let i = 0; i < 14; i++) r(q() * w | 0, h - 4 + (q() * 2 | 0), 3 + (q() * 7 | 0), 1, '#1d2024');
    for (let i = 0; i < 9; i++) r(6 + (q() * 38 | 0), h - 7, 2, 1, q() < 0.5 ? '#e08a3e' : '#8a3a1a');
    lit(x, 24, h - 4, 22, 0.4, GLOW.ember);
  });
}
