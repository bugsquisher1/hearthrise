// ════════════════════════════════════════════════════════════════════════
// src/world/render/bare-hands.js — A HERO AT A JOB PUTS ITS WEAPON AWAY AND TAKES HOLD OF ITS TOOL (Tyler 2026-12-27; src/world/at-work.js).
//
// A hero's sheet is drawn with its weapon in its hand, and there is no second sheet without it: seventy-odd looks by eight ways. So the weapon
// is taken off the frame by its shape. A body is thick and a weapon is thin: a disc BRUSH art px across fits everywhere inside a torso, a cape
// or a shield and nowhere inside a sword, a staff, a bow or a scythe. What the disc can reach is the body; what stands out over it (a plume, a
// horn, a hat) and under it (the legs) belongs to it as long as it is joined on and no wider than the body; the rest is the weapon, and where
// it was cut the outline is closed. A weapon held across the chest stays: it is inside the body's shape, and a tool covers it.
// THE ARMS (Tyler 2026-12-27: "the pickaxes are not in their hands lol", "all the tools are floating"): the arms on a sheet never leave the
// side, so a hero at a job gets arms of its own, drawn from its shoulder to the very place its tool is held (town/at-work.js GRIPS), bent at
// the elbow and in the color of its own sleeve. What still stuck out in front of the body (the hand that held the weapon) is cut back first.
// PURE but for the canvas createBareHands keeps each frame on. In the World's late half (extras.js).
// ════════════════════════════════════════════════════════════════════════
import { PALETTE_RGB } from '../../data/world/palette.js';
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

/* the shoulder of a hero, art px over its feet; one bone of its arm; rows the front of its hips and of its chest are read at */
const SHOULDER = 21, BONE = 6.5, HIPS = [5, 9], CHEST = [12, 20], DARK = 34;
const luma = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

/** A hero's arms to its tool, in place on a bared frame. `arms`: { hand, far: [across, up] art px from the feet facing right, side: 1|-1,
 *  up: how much taller than the rest it is, back: it is seen from behind }. PURE.
 * @param {Uint8ClampedArray} px @param {number} w @param {number} h @param {number[]} anchor @param {any} arms */
export function armFrame(px, w, h, [ax, ay], { hand, far, side, up = 0, back = false }) {
  const line = PALETTE_RGB.outline, INK = [line >> 16, (line >> 8) & 255, line & 255], at = (x, u) => (ay - u) * w + ax + side * x, inside = (x, u) => ax + side * x >= 0 && ax + side * x < w && ay - u >= 0 && ay - u < h;
  const front = (u) => { for (let x = side > 0 ? w - 1 - ax : ax; x > -w && inside(x, u); x--) if (px[4 * at(x, u) + 3] > OPAQUE) return x; return null; };
  const middle = (rows) => { const [a, b] = rows; const list = []; for (let u = a; u <= b; u++) { const x = front(u); if (x !== null) list.push(x); } return list.length ? list.sort((p, q) => p - q)[list.length >> 1] : 6; };
  const paint = (i, c) => { px[4 * i] = c[0]; px[4 * i + 1] = c[1]; px[4 * i + 2] = c[2]; px[4 * i + 3] = 255; };
  /* the hand that held the weapon goes */
  const lim = Math.max(5, middle(HIPS)) + 1 + (up ? 2 : 0);
  for (let u = HIPS[1]; u < CHEST[1] + up; u++) {
    const x1 = front(u);
    if (x1 === null || x1 <= lim) continue;
    for (let x = lim + 1; x <= x1; x++) px[4 * at(x, u) + 3] = 0;
    paint(at(lim, u), INK);
  }
  const edge = middle([CHEST[0] + up, CHEST[1] + up]), sx = back ? edge - 3 : Math.min(1, edge - 5), su = SHOULDER + up - (back ? 0 : 1);
  /* its sleeve: the three colors there is most of round the shoulder */
  const seen = new Map();
  for (let u = su - 6; u <= su + 1; u++) for (let x = sx - 3; x <= sx + 2; x++) {
    if (!inside(x, u)) continue;
    const i = 4 * at(x, u), c = [px[i], px[i + 1], px[i + 2]], k = (c[0] << 16) | (c[1] << 8) | c[2];
    if (px[i + 3] > OPAQUE && luma(c) >= DARK) seen.set(k, { c, n: (seen.get(k) || { n: 0 }).n + 1 });
  }
  const [lit, mid = lit, dark = mid] = [...seen.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.c).sort((a, b) => luma(b) - luma(a));
  const sleeve = lit ? [lit, mid, dark] : [INK, INK, INK], was = px.slice();
  const limb = (from, to, tones, over) => {
    const dx = to[0] - from[0], du = to[1] - from[1], d = Math.hypot(dx, du) || 1, bone = Math.max(BONE, d / 2), drop = Math.sqrt(Math.max(0, bone * bone - (d * d) / 4));
    const elbow = [(from[0] + to[0]) / 2 + (drop * du) / d, (from[1] + to[1]) / 2 - (drop * dx) / d], arm = new Map();
    for (const [p, q] of [[from, elbow], [elbow, to]]) for (let t = 0; t <= 20; t++) {
      const x = Math.round(p[0] + ((q[0] - p[0]) * t) / 20), u = Math.round(p[1] + ((q[1] - p[1]) * t) / 20);
      for (const [a, b] of [[0, 1], [-1, 0], [1, 0], [0, -1], [0, 0]]) if (inside(x + a, u + b)) { const i = at(x + a, u + b); if (b === 0 || !arm.has(i)) arm.set(i, tones[1 - b]); }
    }
    const free = (i) => i >= 0 && i < w * h && (over || was[4 * i + 3] <= OPAQUE);
    for (const i of arm.keys()) for (const o of [1, -1, w, -w]) if (!arm.has(i + o) && free(i + o)) paint(i + o, INK);
    for (const [i, c] of arm) if (free(i)) paint(i, c);
  };
  if (far) limb([sx - (back ? 1 : -1), su + 1], far, [sleeve[1], sleeve[2], sleeve[2]], false);   // the far arm, behind the body
  limb([sx, su], hand, sleeve, true);
  return px;
}

/** @param {{doc: Document}} o */
export function createBareHands({ doc }) {
  let sheets = new WeakMap(), next = 0;
  const kept = new Map();   // sheet|sx|sy -> canvas, oldest first
  const free = (c) => { c.width = c.height = 0; };
  return {
    /** One frame with the weapon put away: { img, sx, sy }, as the backend's own source. */
    of(s, w, h, arms, anchor) {
      if (!readsTrue(doc)) return s;   // a browser that hands back made-up pixels keeps the weapon
      let sheet = sheets.get(s.img);
      if (sheet === undefined) sheets.set(s.img, sheet = next++);
      const key = sheet + '|' + s.sx + '|' + s.sy + (arms && arms.hand ? '|' + arms.hand + '|' + arms.far + '|' + arms.side + (arms.back ? 'b' : '') + (arms.over ? 'o' : '') : '');
      let c = kept.get(key);
      if (c) kept.delete(key);
      else {
        c = doc.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingEnabled = false;
        if (arms && arms.over) g.setTransform(-1, 0, 0, 1, 2 * anchor[0] + 1, 0);   // the frame of the other side, turned over its feet
        g.drawImage(s.img, s.sx, s.sy, w, h, 0, 0, w, h);
        const f = g.getImageData(0, 0, w, h);
        bareFrame(f.data, w, h);
        if (arms && arms.hand) armFrame(f.data, w, h, anchor, arms);
        g.putImageData(f, 0, 0);
        if (kept.size >= KEEP) { const old = kept.keys().next().value; free(kept.get(old)); kept.delete(old); }
      }
      kept.set(key, c);
      return { img: c, sx: 0, sy: 0 };
    },
    forget() { for (const c of kept.values()) free(c); kept.clear(); sheets = new WeakMap(); },
  };
}
