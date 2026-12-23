// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/fitting-room.js — THE WARDROBE'S FITTING ROOM (?ui=iron; the owner's leftover screens, 2026-12-22): a panelled wall, boards,
// a mat, and a standing mirror in a bronze frame. ../shop-iron/wardrobe.js stands the figure and its reflection in it.
// ════════════════════════════════════════════════════════════════════════
import { lit, pxCanvas, rn } from './brush.js';

/* the mirror's glass in the room, art px (iron-shop.css .sp-glass stands on it) */
const MIRROR = Object.freeze({ x: 104, y: 6, w: 70 });
const ROOM_W = 186;

/** The room's picture, `h` art px high. */
export function fittingRoom(h) {
  return pxCanvas(ROOM_W, h, (r, x) => {
    const n = rn(61), w = ROOM_W, floor = h - 30, { x: mx, y: my, w: mw } = MIRROR, mh = floor + 12 - my;
    r(0, 0, w, h, '#0c0806');
    for (let X = 1; X < w - 1; X += 23) {
      r(X, 1, 22, floor - 1, '#2b1c12'); r(X + 1, 2, 20, floor - 3, '#33231a'); r(X + 1, 2, 1, floor - 3, '#412d1f');
      for (let i = 0; i < 7; i++) r(X + 3 + (n() * 14 | 0), 4 + (n() * (floor - 10) | 0), 1, 3 + (n() * 9 | 0), n() < 0.5 ? '#291b12' : '#3b2a1e');
    }
    r(1, floor - 9, w - 2, 8, '#3b281a'); r(1, floor - 9, w - 2, 1, '#5a3f28'); r(1, floor - 2, w - 2, 1, '#1a100a');
    for (let y = floor; y < h - 1; y += 8) {
      r(1, y, w - 2, 7, '#3a2718'); r(1, y, w - 2, 1, '#4e3521');
      for (let i = 0; i < 8; i++) r(2 + (n() * (w - 14) | 0), y + 2 + (n() * 4 | 0), 5 + (n() * 12 | 0), 1, n() < 0.5 ? '#2f1f13' : '#442e1d');
    }
    for (let y = 0; y < 16; y++) {
      const k = Math.round(Math.abs(y - 7.5) * 0.9);
      r(12 + k, floor + 9 + y, 80 - 2 * k, 1, y === 0 || y === 15 ? '#1c0a08' : y === 1 || y === 14 ? '#8f7445' : y > 4 && y < 11 ? '#5e1a1f' : '#6d2323');
    }
    for (const [out, color] of /** @type {[number, string][]} */ ([[6, '#0a0705'], [5, '#5e4a2c'], [4, '#8f7445']])) r(mx - out, my - out, mw + 2 * out, mh + 2 * out, color);
    r(mx - 4, my - 4, mw + 8, 1, '#d8b46c'); r(mx - 4, my - 4, 1, mh + 8, '#b59658');
    r(mx - 2, my - 2, mw + 4, mh + 4, '#3a2c18'); r(mx - 1, my - 1, mw + 2, mh + 2, '#0a0705');
    for (const X of [mx - 6, mx + mw - 1]) for (const Y of [my - 6, my + mh - 1]) {
      r(X, Y, 7, 7, '#0a0705'); r(X + 1, Y + 1, 5, 5, '#b59658'); r(X + 2, Y + 2, 3, 3, '#5e4a2c'); r(X + 3, Y + 3, 1, 1, '#ffd994');
    }
    const g = x.createLinearGradient(mx, my, mx + mw, my + mh);
    g.addColorStop(0, '#1d2226'); g.addColorStop(0.5, '#14171b'); g.addColorStop(1, '#1a1512');
    x.fillStyle = g; x.fillRect(mx, my, mw, mh);
    r(mx, my + mh - 22, mw, 22, '#231810'); r(mx, my + mh - 22, mw, 1, '#2f2015');
    lit(x, 18, 16, 90, 0.34, '255,190,104');
  });
}
