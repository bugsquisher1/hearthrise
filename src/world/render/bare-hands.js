// ════════════════════════════════════════════════════════════════════════
// src/world/render/bare-hands.js — A HERO AT A JOB PUTS ITS WEAPON AWAY AND TAKES HOLD OF ITS TOOL (Tyler 2026-12-27; src/world/at-work.js).
//
// A hero's sheet is drawn with its weapon in its hand, and there is no second sheet without it: seventy-odd looks by eight ways. So the weapon
// is taken off the frame by its shape. A body is thick and a weapon is thin: a disc BRUSH art px across fits everywhere inside a torso, a cape
// or a shield and nowhere inside a sword, a staff, a bow or a scythe. What the disc can reach is the body; what stands out over it (a plume, a
// horn, a hat) and under it (the legs) belongs to it as long as it is joined on and no wider than the body; the rest is the weapon, and where
// it was cut the outline is closed. A weapon held across the chest stays: it is inside the body's shape, and a tool covers it.
// AT ITS WORK (Tyler 2026-12-27: "the pickaxes are not in their hands lol", "The arms look fake af hahaha"): the whole body swings. It is a
// frame of the look's own attack clip, its weapon rubbed out by the look's own row (town/work-bodies.js), leaning from the waist.
// PURE but for the canvas createBareHands keeps each frame on. In the World's late half (extras.js).
// ════════════════════════════════════════════════════════════════════════
import { PALETTE_RGB } from '../../data/world/palette.js';
import { sway, FEET } from '../../data/world/town/work-bodies.js';
import { readsTrue } from '../../render/true-pixels.js';

const BRUSH = 6, OPAQUE = 40, KEEP = 480;
/* how far over the body's own width its head and its legs may stand, art px a side (less: narrower) */
const HEAD_IN = 5, LEGS_IN = 1;
/* a plume, a horn or a crown stands at most this far over the head: what goes higher, or is tall and thin, is a blade held up before it */
const CREST = 9;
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
  const over = new Uint8Array(w * h);
  for (let i = 0; i < y0 * w; i++) over[i] = keep[i];
  for (let i = 0; i < y0 * w; i++) if (over[i]) {
    const from = new Uint8Array(w * h);
    from[i] = 1;
    const piece = joined(over, w, h, from), at = [];
    for (let k = i; k < y0 * w; k++) if (piece[k]) { at.push(k % w); over[k] = 0; }
    const tall = y0 - Math.floor(i / w), wide = Math.max(...at) - Math.min(...at) + 1;
    if (tall > CREST || (tall >= BRUSH && wide < BRUSH)) for (let k = i; k < y0 * w; k++) if (piece[k]) keep[k] = 0;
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

/** A frame of an attack clip, facing east, as the body of a hero at its work, in place: `part` is its row (town/work-bodies.js), `side` -1
 *  turns it over its feet. PURE.
 * @param {Uint8ClampedArray} px @param {number} w @param {number} h @param {number[]} anchor @param {{part: any, lean: number, down: number, side: number}} o */
export function workFrame(px, w, h, [ax, ay], { part, lean, down, side }) {
  const was = px.slice(), dx = ax - FEET[0], dy = ay - FEET[1], line = PALETTE_RGB.outline, at = (x, y) => (y + dy) * w + x + dx, has = (x, y) => x + dx >= 0 && y + dy >= 0 && x + dx < w && y + dy < h;
  const box = ([x0, y0, x1, y1], f) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (has(x, y) && was[4 * at(x, y) + 3] > OPAQUE) f(x, y); };
  const slant = ([x0, y0, x1, y1, wide], f) => {
    const lx = x1 - x0, ly = y1 - y0, n = Math.hypot(lx, ly), m = Math.ceil(wide);
    box([Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m], (x, y) => {
      const t = ((x - x0) * lx + (y - y0) * ly) / (n * n);
      if (t >= 0 && t <= 1 && Math.abs((x - x0) * ly - (y - y0) * lx) / n <= wide) f(x, y);
    });
  };
  const from = (mx, my) => (x, y) => { if (has(x + mx, y + my) && was[4 * at(x + mx, y + my) + 3] > OPAQUE) for (let k = 0; k < 4; k++) px[4 * at(x, y) + k] = was[4 * at(x + mx, y + my) + k]; };
  for (const m of part.mend || []) box(m, from(m[4], m[5]));
  for (const m of part.mendLine || []) slant(m, from(m[5], m[6]));
  const gone = new Set(), rub = (x, y) => { if (!(part.keep || []).some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1)) gone.add(at(x, y)); };
  for (const c of part.cut || []) box(c, rub);
  for (const c of part.cutLine || []) slant(c, rub);
  for (const i of gone) px[4 * i + 3] = 0;
  for (const i of gone) for (const [nx, ny] of NEXT) {
    const x = (i % w) + nx, y = Math.floor(i / w) + ny, n = 4 * (y * w + x);
    if (x >= 0 && y >= 0 && x < w && y < h && px[n + 3] > OPAQUE) { px[n] = line >> 16; px[n + 1] = (line >> 8) & 255; px[n + 2] = line & 255; }
  }
  /* from the feet up, so a body that dips folds over its own waist */
  const body = px.slice();
  px.fill(0);
  for (let y = h - 1; y >= 0; y--) {
    const [mx, my] = sway(y - dy, lean, down);
    for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x), to = side < 0 ? 2 * ax - x - mx : x + mx;
      if (body[i + 3] <= OPAQUE || to < 0 || to >= w || y + my >= h) continue;
      for (let k = 0; k < 4; k++) px[4 * ((y + my) * w + to) + k] = body[i + k];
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
    /** One frame with the weapon put away, as the backend's own source: { img, sx, sy }. `bare`: true, or the body of a hero at its work (workFrame). */
    of(s, w, h, bare, anchor) {
      if (!readsTrue(doc)) return s;   // a browser that hands back made-up pixels keeps the weapon
      let sheet = sheets.get(s.img);
      if (sheet === undefined) sheets.set(s.img, sheet = next++);
      const key = sheet + '|' + s.sx + '|' + s.sy + (bare.part ? '|' + bare.lean + '|' + bare.down + '|' + bare.side : '');
      let c = kept.get(key);
      if (c) kept.delete(key);
      else {
        c = doc.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingEnabled = false;
        g.drawImage(s.img, s.sx, s.sy, w, h, 0, 0, w, h);
        const f = g.getImageData(0, 0, w, h);
        if (bare.part) workFrame(f.data, w, h, anchor, bare); else bareFrame(f.data, w, h);
        g.putImageData(f, 0, 0);
        if (kept.size >= KEEP) { const old = kept.keys().next().value; free(kept.get(old)); kept.delete(old); }
      }
      kept.set(key, c);
      return { img: c, sx: 0, sy: 0 };
    },
    forget() { for (const c of kept.values()) free(c); kept.clear(); sheets = new WeakMap(); },
  };
}
