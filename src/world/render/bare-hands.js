// ════════════════════════════════════════════════════════════════════════
// src/world/render/bare-hands.js — A HERO AT A JOB PUTS ITS WEAPON AWAY (Tyler 2026-12-27; src/world/at-work.js puts a tool in its hands).
//
// A hero's sheet is drawn with its weapon in its hand, and there is no second sheet without it: seventy-odd looks by eight ways. So the weapon
// is taken off the frame by its shape. A body is thick and a weapon is thin: a disc BRUSH art px across fits everywhere inside a torso, a cape
// or a shield and nowhere inside a sword, a staff, a bow or a scythe. What the disc can reach is the body; what stands out over it (a plume, a
// horn, a hat) and under it (the legs) belongs to it as long as it is joined on and no wider than the body; the rest is the weapon, and where
// it was cut the outline is closed. A weapon held across the chest stays: it is inside the body's shape, and a tool covers it.
// PURE but for the canvas createBareHands keeps each frame on. In the World's late half (extras.js).
// ════════════════════════════════════════════════════════════════════════
import { PALETTE_RGB } from '../../data/world/palette.js';
import { readsTrue } from '../../render/true-pixels.js';

const BRUSH = 6, OPAQUE = 40, KEEP = 240;
/* how far over the body's own width its head and its legs may stand, art px a side (less: narrower) */
const HEAD_IN = 5, LEGS_IN = 1;
const DISC = [];
for (let y = 0; y < BRUSH; y++) for (let x = 0; x < BRUSH; x++) if (!((x === 0 || x === BRUSH - 1) && (y === 0 || y === BRUSH - 1))) DISC.push([x, y]);
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** The biggest joined piece of `m`, or only what is joined to `from`. */
function joined(m, w, h, from = null) {
  const seen = new Uint8Array(w * h);
  let best = [];
  for (let s = 0; s < w * h; s++) {
    if (!m[s] || seen[s] || (from && !from[s])) continue;
    const piece = [s];
    seen[s] = 1;
    for (let i = 0; i < piece.length; i++) {
      const x = piece[i] % w, y = (piece[i] - x) / w;
      for (const [dx, dy] of NEXT) {
        const nx = x + dx, ny = y + dy, n = ny * w + nx;
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && m[n] && !seen[n]) { seen[n] = 1; piece.push(n); }
      }
    }
    if (from) best = best.concat(piece); else if (piece.length > best.length) best = piece;
  }
  const out = new Uint8Array(w * h);
  for (const p of best) out[p] = 1;
  return out;
}

/** One frame's RGBA with the weapon taken off, in place. PURE. */
export function bareFrame(px, w, h) {
  const ink = new Uint8Array(w * h), core = new Uint8Array(w * h), body = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) ink[i] = px[4 * i + 3] > OPAQUE ? 1 : 0;
  for (let y = 0; y <= h - BRUSH; y++) for (let x = 0; x <= w - BRUSH; x++) core[y * w + x] = DISC.every(([dx, dy]) => ink[(y + dy) * w + x + dx]) ? 1 : 0;
  const thick = joined(core, w, h);
  for (let i = 0; i < w * h; i++) if (thick[i]) for (const [dx, dy] of DISC) body[i + dy * w + dx] = 1;
  let x0 = w, x1 = -1, y0 = h, y1 = -1, l0 = w, l1 = -1;
  for (let i = 0; i < w * h; i++) if (body[i]) { const x = i % w, y = (i - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return px;   // nothing thick in it: left as drawn
  for (let y = Math.max(y0, y1 - BRUSH); y <= y1; y++) for (let x = 0; x < w; x++) if (body[y * w + x]) { l0 = Math.min(l0, x); l1 = Math.max(l1, x); }
  const keep = body.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!ink[i] || body[i]) continue;
    const near = NEXT.some(([dx, dy]) => body[(y + dy) * w + x + dx]), head = y < y0 + BRUSH && x >= x0 + HEAD_IN && x <= x1 - HEAD_IN, legs = y > y1 - BRUSH && x >= l0 + LEGS_IN && x <= l1 - LEGS_IN;
    if (near || head || legs) keep[i] = 1;
  }
  const whole = joined(keep, w, h, body), line = PALETTE_RGB.outline;
  for (let i = 0; i < w * h; i++) {
    if (!ink[i]) continue;
    if (!whole[i]) { px[4 * i + 3] = 0; continue; }
    const x = i % w, y = (i - x) / w;
    if (NEXT.some(([dx, dy]) => { const nx = x + dx, ny = y + dy, n = ny * w + nx; return nx >= 0 && ny >= 0 && nx < w && ny < h && ink[n] && !whole[n]; })) {
      px[4 * i] = line >> 16; px[4 * i + 1] = (line >> 8) & 255; px[4 * i + 2] = line & 255;
    }
  }
  return px;
}

/** @param {{doc: Document}} o */
export function createBareHands({ doc }) {
  let sheets = new WeakMap(), next = 0;
  const kept = new Map();   // sheet|sx|sy -> canvas, oldest first
  const free = (c) => { c.width = c.height = 0; };
  return {
    /** One frame with the weapon put away: { img, sx, sy }, as the backend's own source. */
    of(s, w, h) {
      if (!readsTrue(doc)) return s;   // a browser that hands back made-up pixels keeps the weapon
      let sheet = sheets.get(s.img);
      if (sheet === undefined) sheets.set(s.img, sheet = next++);
      const key = sheet + '|' + s.sx + '|' + s.sy;
      let c = kept.get(key);
      if (c) kept.delete(key);
      else {
        c = doc.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingEnabled = false;
        g.drawImage(s.img, s.sx, s.sy, w, h, 0, 0, w, h);
        const f = g.getImageData(0, 0, w, h);
        bareFrame(f.data, w, h);
        g.putImageData(f, 0, 0);
        if (kept.size >= KEEP) { const old = kept.keys().next().value; free(kept.get(old)); kept.delete(old); }
      }
      kept.set(key, c);
      return { img: c, sx: 0, sy: 0 };
    },
    forget() { for (const c of kept.values()) free(c); kept.clear(); sheets = new WeakMap(); },
  };
}
