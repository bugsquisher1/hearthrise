// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/loadout-rack.js — THE BOARDS THE LOADOUTS STAND ON (?ui=iron; the owner's leftover screens, 2026-12-22): a plank wall with a
// weapon rail, and a step with one stand a loadout. ../hunt-prep/loadouts.js puts a hero on each and writes the names on the step's front.
// ════════════════════════════════════════════════════════════════════════
import { lit, pxCanvas, rn } from './brush.js';

/** One stand's width and the step's front, art px (iron-loadouts.css .ld-stand). */
export const STAND_W = 45;
export const STEP = 12;
const ACROSS = 360;
const midOf = (i) => i * STAND_W + 22;

/** The boards, `h` art px high: `picked` the stand lit, `kits` how many hold a loadout, `spare` whether the next one waits for a new one, of `stands`. */
export function loadoutRack(h, { picked, kits, spare, stands }) {
  return pxCanvas(ACROSS, h, (r, x) => {
    const q = rn(83), w = ACROSS, floor = h - STEP;
    r(0, 0, w, h, '#0c0806');
    for (let X = 0; X < w; X += 19) {
      r(X + 1, 3, 18, floor - 3, '#22160e'); r(X + 1, 3, 1, floor - 3, '#33231a');
      for (let i = 0; i < 6; i++) r(X + 3 + (q() * 13 | 0), 5 + (q() * (floor - 12) | 0), 1, 3 + (q() * 8 | 0), q() < 0.5 ? '#1b110b' : '#2c1d13');
    }
    r(0, 0, w, 4, '#2e1d12'); r(0, 0, w, 1, '#5a3a23'); r(0, 3, w, 1, '#120b07');
    r(0, 17, w, 3, '#1a100a'); r(0, 17, w, 1, '#4a3020');
    for (let X = 9; X < w; X += 28) { r(X, 16, 2, 6, '#8f7445'); r(X, 16, 2, 1, '#d8b46c'); r(X, 21, 3, 1, '#5e4a2c'); }
    const shade = x.createLinearGradient(0, 0, 0, floor);
    shade.addColorStop(0, 'rgba(5,4,3,.72)'); shade.addColorStop(0.6, 'rgba(5,4,3,.18)'); shade.addColorStop(1, 'rgba(5,4,3,.5)');
    r(0, 4, w, floor - 4, shade);
    r(0, floor - 6, w, 6, '#2b1b11'); r(0, floor - 6, w, 1, '#4e3521');
    r(0, floor, w, STEP, '#3a2718'); r(0, floor, w, 1, '#7a5433'); r(0, floor + 1, w, 1, '#543722'); r(0, h - 1, w, 1, '#0c0806');
    for (let i = 0; i < 40; i++) r(q() * w | 0, floor + 3 + (q() * (STEP - 5) | 0), 4 + (q() * 9 | 0), 1, q() < 0.5 ? '#2f1f13' : '#442e1d');
    for (let i = 0; i < stands; i++) {
      const X = midOf(i), on = i === picked;
      r(X - 17, floor - 4, 34, 2, '#0a0705'); r(X - 16, floor - 5, 32, 2, on ? '#8f7445' : '#4b4f55'); r(X - 16, floor - 5, 32, 1, on ? '#ffd994' : '#6d7279');
      if (i < kits) continue;
      /* a stand with nothing on it: a dressed wooden one for the next loadout, a bare peg for the rest */
      if (i === kits && spare) {
        r(X - 1, 14, 3, floor - 19, '#5a3a23'); r(X - 1, 14, 1, floor - 19, '#8a6039'); r(X - 10, 19, 21, 3, '#5a3a23'); r(X - 10, 19, 21, 1, '#8a6039');
        r(X - 2, 9, 5, 6, '#714b2d'); r(X - 2, 9, 5, 1, '#a4794c'); r(X - 6, floor - 8, 13, 3, '#442b1a'); r(X - 6, floor - 8, 13, 1, '#714b2d');
      } else { r(X - 1, 16, 2, floor - 21, '#2e1d12'); r(X - 9, 20, 18, 2, '#2e1d12'); }
    }
    if (picked >= 0) { lit(x, midOf(picked), floor - 14, 40, 0.5, '255,170,84'); r(midOf(picked) - 20, h - 2, 40, 1, '#f0a04a'); }
  });
}
