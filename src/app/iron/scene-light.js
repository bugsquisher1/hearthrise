// ════════════════════════════════════════════════════════════════════════
// src/app/iron/scene-light.js — NIGHT ON THE HEARTH SQUARE: the day picture (assets/ui/iron/door/square.webp, the town's own renderer) graded to
// dusk and lit by its fire and its lamps, on the art's own pixel grid (?ui=iron; owner-approved prototype 2026-12-22).
//
//   lightAt(x, y, h)        the light on one art pixel, h the fire's strength
//   litSquare(doc, img, view, h, field)   the part of the square the view shows, lit: a canvas. Only what is on screen is ever graded
//   lampGlows(doc)          the lamps' soft light, by radius
// Pure but for the canvases it makes. Display only.
// ════════════════════════════════════════════════════════════════════════

import { readsTrue } from '../../render/true-pixels.js';

/** The square's size in art px, and the fire's place in it (the top left of the hearth_fire sprite). */
export const SQUARE = Object.freeze({ w: 1600, h: 900 });
export const FIRE = Object.freeze([752, 525]);
/** An ordered 4 x 4 grain, 0..1: every fall of light is stepped through it, so it lies on the pixel grid. */
export const GRAIN = Object.freeze([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16));
/* every lamp of the square: x, y, how far it reaches, how strong: the two stone figures' bowls, two braziers, the lamp post, four lit windows, the market stall */
export const LAMPS = Object.freeze([[736, 546, 40, 0.42], [863, 546, 40, 0.42], [608, 876, 130, 0.75], [960, 876, 130, 0.75], [288, 634, 90, 0.6], [561, 62, 46, 0.45],
  [685, 62, 46, 0.45], [512, 127, 44, 0.4], [720, 127, 44, 0.4], [660, 215, 95, 0.42]]);
/* the lit windows' panes: x, y, w, h */
const PANES = Object.freeze([[551, 52, 20, 21], [675, 52, 20, 21], [503, 117, 19, 20], [711, 117, 19, 20]]);
/** The night's own light and the fire's, a channel each. */
export const NIGHT = Object.freeze([0.24, 0.27, 0.42]);
export const WARM = Object.freeze([1.12, 0.74, 0.42]);
/** The fire's strengths: three it wanders between while it waits, three once it is lit, and the flare as it catches. */
export const STRENGTHS = Object.freeze([0.57, 0.61, 0.65, 0.7, 0.74, 0.78, 1.12]);

const far = (x, y) => {
  const dx = (x - 800) / 1.15, dy = y < 560 ? (y - 600) * 1.2 : (y - 600) * 0.9;
  return Math.sqrt(dx * dx + dy * dy);
};
const reach = (h) => 300 + 90 * h;
const lamps = (x, y) => {
  let l = 0;
  for (const [a, b, r, s] of LAMPS) {
    const e = Math.hypot(x - a, y - b);
    if (e < r) l += s * Math.pow(1 - e / r, 1.4);
  }
  return l;
};

const fireAt = (x, y, h) => h * 1.18 * Math.pow(Math.max(0, 1 - far(x, y) / reach(h)), 1.35);
/** The light on one art pixel, 0 and up. Pure. */
export const lightAt = (x, y, h) => fireAt(x, y, h) + lamps(x, y);

/** The lamps' share of `view`'s light, once: it is the same at every strength of the fire. */
export function lampField(view) {
  const out = new Float32Array(view.w * view.h);
  let i = 0;
  for (let y = view.y; y < view.y + view.h; y++) for (let x = view.x; x < view.x + view.w; x++) out[i++] = lamps(x, y);
  return out;
}

/**
 * The square as `view` ({ x, y, w, h } in art px) sees it, lit at strength `h`: a canvas of that size.
 * @param {Document} doc
 * @param {CanvasImageSource} img  the day picture
 * @param {Float32Array} field  lampField(view)
 */
export function litSquare(doc, img, view, h, field) {
  const c = doc.createElement('canvas');
  c.width = view.w; c.height = view.h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, -view.x, -view.y);
  const all = g.getImageData(0, 0, view.w, view.h), p = all.data, reads = readsTrue(doc);
  if (!reads) p.fill(255);   // the light alone, on white; the day is laid over it below
  const day = new Uint8ClampedArray(p);
  let i = 0;
  for (let y = view.y; y < view.y + view.h; y++) {
    for (let x = view.x; x < view.x + view.w; x++, i += 4) {
      const r = p[i], gr = p[i + 1], b = p[i + 2];
      if (r > 200 && gr > 120 && b < 130 && r - b > 90) continue;   // coals, lamp panes and flames keep their own light
      const l = Math.floor((fireAt(x, y, h) + field[i >> 2]) * 22 + GRAIN[(y & 3) * 4 + (x & 3)]) / 22;
      p[i] = r * (NIGHT[0] + l * WARM[0]);
      p[i + 1] = gr * (NIGHT[1] + l * WARM[1]);
      p[i + 2] = b * (NIGHT[2] + l * WARM[2]);
    }
  }
  /* the dark glass of a lit window glows */
  for (const [px, py, w, hh] of PANES) {
    for (let y = Math.max(py, view.y); y < Math.min(py + hh, view.y + view.h); y++) {
      for (let x = Math.max(px, view.x); x < Math.min(px + w, view.x + view.w); x++) {
        const j = ((y - view.y) * view.w + x - view.x) * 4;
        if (day[j] + day[j + 1] + day[j + 2] < 150 && Math.abs(day[j] - day[j + 2]) < 34) { p[j] = 214; p[j + 1] = 142; p[j + 2] = 62; }
      }
    }
  }
  g.putImageData(all, 0, 0);
  if (!reads) { g.globalCompositeOperation = 'multiply'; g.drawImage(img, -view.x, -view.y); }
  return c;
}

/** The lamps' stepped warm light, one canvas a radius: Map(radius -> canvas). */
export function lampGlows(doc) {
  const out = new Map();
  for (const [, , r] of LAMPS) {
    if (out.has(r)) continue;
    const c = doc.createElement('canvas');
    c.width = c.height = r * 2;
    const g = c.getContext('2d'), all = g.createImageData(r * 2, r * 2), p = all.data;
    for (let y = 0; y < r * 2; y++) {
      for (let x = 0; x < r * 2; x++) {
        const e = Math.hypot(x - r, y - r) / r;
        if (e >= 1) continue;
        const v = Math.floor(Math.pow(1 - e, 1.6) * 7 + GRAIN[(y & 3) * 4 + (x & 3)]) / 7, i = (y * r * 2 + x) * 4;
        p[i] = 255; p[i + 1] = 150; p[i + 2] = 62; p[i + 3] = v * 190;
      }
    }
    g.putImageData(all, 0, 0);
    out.set(r, c);
  }
  return out;
}
