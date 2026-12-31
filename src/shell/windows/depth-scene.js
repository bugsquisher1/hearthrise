// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/depth-scene.js — HUNTING DEPTH, DRAWN (?ui=iron; the owner-approved Depth Guide, 2026-12-22,
// art/ui-concepts/2026-12-21/depth). Four canvases, one art pixel to `px` screen pixels (two, three on a tall page), in the page's own tokens:
//
//   sceneFit(wide, high)     which of a ground's pictures fits a place (src/data/depth-scenes.js SCENE_SIZES)
//   drawScene(cv, fit, o)    that picture, a ground cut open (tools/make-depth-scenes.mjs): the way in, then its creature at Depths 1, 10 and 20 with
//                            the heap of pay growing. o: { hunt, sprite, pay (three factors), after (called when the picture has come) }
//   drawBar(cv, w, o)        the bar, `of` segments (20, or on Bold to its Depth Limit): lit to `start`, dim to `deep` with a pennant on it, a pin under `last`, a frame on `sel` or
//                            `hover`; `end`: closed by the last Depth's medallion, lit (true) or cold (false); `paper`: in ink
//   drawCurve(cv, w, h, o)   one column a Depth: o { v, on: [a, b], hover, foe }
//   drawLines(cv, w, o)      a Risk's Health bar: under the retreat line, holding, over the advance line
//   drawSpread(cv, w, h)     the open book the guide is written in; answers its page edges in screen px
//
// Fixed noise, so a ground is the same picture on every draw. Nothing here knows a rule: every number is handed in (../depth-math.js).
// ════════════════════════════════════════════════════════════════════════
import { DEPTH_LIGHT, SCENE_SIZES } from '../../data/depth-scenes.js';
import { rng } from './market/iron-art.js';
import { stampSeal } from './hunt-map-art.js';
import { drawCreature } from '../../render/creature-sprite.js';

export const SEGS = 20;
/* the most Depths a bar gives a segment each; a longer one stands several to a segment, and a segment is read as its deepest */
export const WHOLE = 36;
/** How many Depths stand between two marks of a bar of `of`: twenty, and more on a longer one. */
export const markEvery = (of) => (of > 200 ? 100 : of > 100 ? 50 : SEGS);
const perSeg = (of) => (of > WHOLE ? Math.ceil(of / WHOLE) : 1);

/* the page's tokens by name, each read once it is here */
const INKS = {};
function inkOf(cv, name) {
  if (!INKS[name]) INKS[name] = cv.ownerDocument.defaultView.getComputedStyle(cv.ownerDocument.documentElement).getPropertyValue('--' + name).trim();
  return INKS[name] || 'transparent';
}

/* a canvas `w` x `h` art px, shown `px` screen px each, and its two pens: P(token, x, y, w, h) and A(alpha, fn) */
function sheet(cv, w, h, px = 2) {
  cv.width = w; cv.height = h;
  cv.style.width = w * px + 'px'; cv.style.height = h * px + 'px';
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  const P = (ink, x, y, W, H) => { g.fillStyle = inkOf(cv, ink); g.fillRect(Math.round(x), Math.round(y), W || 1, H || 1); };
  const A = (a, fn) => { g.globalAlpha = a; fn(); g.globalAlpha = 1; };
  return { g, P, A };
}

/* ── THE GROUND, CUT OPEN ─────────────────────────────────────────────────── */

/** The picture for a place `wide` x `high` screen px: { size, px }, the widest that fits, else the smallest. `scales`: the screen px an art px may take. Pure. */
export function sceneFit(wide, high, scales = [2]) {
  let best = { size: 's', px: 2 }, most = 0;
  for (const [size, z] of Object.entries(SCENE_SIZES)) {
    for (const px of scales) if (z.w * px <= wide && z.h * px <= high && z.w * px > most) { best = { size, px }; most = z.w * px; }
  }
  return best;
}

/** The way in and the three floors of a picture: each { x, e, f, roof } in art px, its left, right, floor and roof, as tools/make-depth-scenes.mjs drew them. Pure. */
export function floorsOf({ w, h, left }) {
  const cw = (w - left) / 3, step = h >= 80 ? 8 : 4, base = h - 7 - 2 * step;
  return { step, rooms: [0, 1, 2].map((i) => ({ x: Math.round(left + i * cw), e: Math.round(left + (i + 1) * cw) - (i === 2 ? 2 : 4), f: base + i * step, roof: 3 + i * (step - 2) })) };
}

const VERSION = new URL(import.meta.url).search, PICTURES = new Map();
/* a ground's picture at one size: here (an img), on its way or missing (null). `then` is called once, when it arrives */
export function pictureOf(doc, name, then) {
  let at = PICTURES.get(name);
  if (!at) {
    const img = doc.createElement('img');
    PICTURES.set(name, at = { img: null, waits: [] });
    img.onload = () => { at.img = img; for (const fn of at.waits.splice(0)) fn(); };
    img.onerror = () => PICTURES.delete(name);
    img.src = new URL('assets/ui/iron/depth/' + name + '.png' + VERSION, doc.baseURI).href;
  }
  if (!at.img) at.waits.push(then);
  return at.img;
}

/* a creature with a one-pixel rim in `ink`: the same creature, hotter the deeper it stands */
function rimmed(doc, sprite, ink) {
  const o = doc.createElement('canvas'), dye = doc.createElement('canvas');
  o.width = sprite.width + 2; o.height = sprite.height + 2; dye.width = sprite.width; dye.height = sprite.height;
  const g = o.getContext('2d'), d = dye.getContext('2d');
  d.drawImage(sprite, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = ink; d.fillRect(0, 0, dye.width, dye.height);
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(dye, x, y);
  g.drawImage(sprite, 1, 1);
  return o;
}

/** A creature's idle frame facing `dir` at one bitmap px an art px, or null before its art is here (creature-sprite.js drawCreature). */
export function spriteOf(doc, art, id, dir = 'e') {
  const c = doc.createElement('canvas');
  if (!art || !drawCreature(c, art, id, { dir })) return null;
  const k = Math.max(1, Math.floor((doc.defaultView.devicePixelRatio || 1) + 1e-9));
  if (k === 1) return c;
  const o = doc.createElement('canvas');
  o.width = c.width / k; o.height = c.height / k;
  const g = o.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, o.width, o.height);
  return o;
}

const COINS = Object.freeze(['k-mk-coin-3', 'm-gold', 'm-coal-3']);
export function drawScene(cv, fit, o) {
  const z = SCENE_SIZES[fit.size], doc = cv.ownerDocument, { g, P, A } = sheet(cv, z.w, z.h, fit.px), { step, rooms } = floorsOf(z);
  P('k-void', 0, 0, z.w, z.h);
  const picture = pictureOf(doc, o.hunt + '-' + fit.size, o.after);
  if (!picture) return;
  g.drawImage(picture, 0, 0);
  /* the reward: a heap that grows with what a kill pays there */
  const rnd = rng(77 + o.hunt.length * 31);
  const heap = (x, f, n) => { for (let wd = n, y = f - 1; wd > 0; y--, wd -= wd > 9 ? 3 : 2) { const x0 = x - Math.floor(wd / 2); for (let i = 0; i < wd; i += 2) P(COINS[Math.floor(rnd() * 3)], x0 + i, y, Math.min(2, wd - i), 1); P('m-bronze-1', x0 + wd - 1, y, 1, 1); } };
  rooms.forEach((r, i) => heap(r.e - [4, 7, 11][i], r.f, i ? Math.min(21, Math.round(3 + o.pay[i] * 4.2)) : 4));
  if (!o.sprite) return;
  const light = DEPTH_LIGHT[o.hunt].map((c) => '#' + c.toString(16).padStart(6, '0')), rims = [inkOf(cv, 'k-mk-front-lo'), ...light];
  rooms.forEach((r, i) => {
    const s = rimmed(doc, o.sprite, rims[i]), mid = (r.x + step + r.e - (i ? 12 : 6)) / 2;
    const x = Math.round(Math.max(r.x + 3, mid - s.width / 2)), y = r.f - s.height + 1, top = Math.max(r.roof + 2, y), cut = top - y;
    A(0.45, () => P('k-void', x + 3, r.f - 1, s.width - 6, 2));
    g.drawImage(s, 0, cut, s.width, s.height - cut, x, top, s.width, s.height - cut);
  });
}

/* ── THE BAR, A SEGMENT A DEPTH ───────────────────────────────────────────────────── */

const DARK = Object.freeze({ bg: 'k-void', key: 'k-bronze-d', seg: 'k-mk-iron-1', off: 'k-mk-front-lo', keyTop: 'k-mk-tool', segTop: 'k-mk-shade-0', on: ['m-coal-1', 'k-ember-2', 'm-coal-3'], sel: 'k-value' });
const PAPER = Object.freeze({ bg: 'k-map-ink', key: 'k-mk-sack-0', seg: 'm-paper-4', off: 'm-paper-2', keyTop: 'k-mk-sack-0', segTop: 'm-paper-4', on: ['k-bronze-dd', 'k-mk-sack-1', 'k-fit-above'], sel: 'k-mk-plate-ink' });

/** The Depth of a bar of `of` under screen x (from the canvas's left edge), from 1. Pure. */
export const segAt = (cv, x, of = SEGS) => { const k = perSeg(of), n = Math.ceil(of / k); return Math.min(of, k * Math.max(1, Math.min(n, 1 + Math.floor(x / 2 / (cv.width / n))))); };

export function drawBar(cv, w, o) {
  const all = o.of || SEGS, k = perSeg(all), seg = (d) => (d ? Math.ceil(d / k) : d), n = seg(all);
  if (k > 1) o = { ...o, start: seg(o.start), deep: seg(o.deep), last: seg(o.last), sel: seg(o.sel), hover: seg(o.hover) };
  const s = Math.floor(w / n), top = o.deep ? 8 : 'end' in o ? 3 : 1, K = o.paper ? PAPER : DARK, { P } = sheet(cv, s * n, top + 9 + (o.last ? 6 : 1));
  for (let i = 0; i < n; i++) {
    const x = i * s, d = i + 1, key = d === 1 || d === n || (k > 1 ? (d * k) % markEvery(all) < k : d === 10 || d === SEGS);
    P(K.bg, x, top, s, 9); P(key ? K.key : K.seg, x, top + 8, s - 1, 1); P(key ? K.keyTop : K.segTop, x, top, s - 1, 1); P(K.off, x + 1, top + 1, s - 3, 6);
    if (o.start && d <= o.start) {
      P(K.on[0], x + 1, top + 1, s - 3, 6); P(K.on[1], x + 1, top + 1, s - 3, 3); P(K.on[2], x + 1, top + 1, s - 3, 1);
      if (d === o.start && !o.paper) { P('m-coal-3', x + 1, top + 1, s - 3, 6); P('k-mk-glint', x + 1, top + 1, s - 3, 2); }
    } else if (o.deep && d <= o.deep) { P('m-bronze-0', x + 1, top + 1, s - 3, 6); P('k-mk-hide-6', x + 1, top + 1, s - 3, 1); }
    if (o.hover === d || o.sel === d) { P(K.sel, x, top, s - 1, 1); P(K.sel, x, top + 8, s - 1, 1); P(K.sel, x, top, 1, 9); P(K.sel, x + s - 2, top, 1, 9); }
  }
  const mid = (d) => (d - 1) * s + Math.floor(s / 2) - 1;
  if (o.deep) { const x = mid(o.deep); P('k-mk-brass', x, 0, 1, 9); P('k-mk-wax-hot', x + 1, 1, 5, 4); P('k-mk-seal-hi', x + 1, 1, 5, 1); P('k-void', x + 5, 2, 1, 2); }
  /* the bar ends in its last Depth's medallion, framed while its Depth is the one read */
  if ('end' in o) stampSeal(P, s * n - 12, top - 3, o.end, o.hover === n || o.sel === n ? K.sel : null);
  if (o.last) { const x = mid(o.last), y = top + 10; P('k-btn', x, y); P('k-btn', x - 1, y + 1, 3); P('k-btn', x - 2, y + 2, 5, 2); P('k-meta', x - 2, y + 4, 5); }
}

/** The three readings' marks: the pin under the last hunt's Depth, the pennant on the deepest, the lit segment the next hunt starts at. */
export function drawMark(cv, kind) {
  const { P } = sheet(cv, 6, 8);
  if (kind === 'last') { P('k-btn', 2, 2); P('k-btn', 1, 3, 3); P('k-btn', 0, 4, 5, 2); P('k-meta', 0, 6, 5); }
  else if (kind === 'deep') { P('k-mk-brass', 0, 0, 1, 8); P('k-mk-wax-hot', 1, 1, 5, 4); P('k-mk-seal-hi', 1, 1, 5, 1); P('k-void', 5, 2, 1, 2); }
  else { P('k-void', 0, 1, 6, 7); P('m-coal-3', 1, 2, 4, 5); P('k-mk-glint', 1, 2, 4, 2); }
}

/* ── THE GUIDE'S OWN DRAWINGS, IN INK ─────────────────────────────────────── */

export const CURVE_TOP = 9;
/** The top of a column (art px from the canvas's top) `share` of the tallest high, on a chart `h` tall. Pure. */
export const columnTop = (h, share) => CURVE_TOP + h - Math.max(2, Math.round(share * (h - 2)));

/** The numbers of each segment: its deepest Depth's. */
export const segsOf = (v) => { const k = perSeg(v.length); return Array.from({ length: Math.ceil(v.length / k) }, (_, i) => v[Math.min(v.length, (i + 1) * k) - 1]); };

export function drawCurve(cv, w, h, o) {
  const k = perSeg(o.v.length), v = k > 1 ? segsOf(o.v) : o.v, on = o.on.map((d) => Math.ceil(d / k)), over = Math.ceil(o.hover / k);
  const n = v.length, s = Math.floor(w / n), { P } = sheet(cv, s * n, h + CURVE_TOP + 1), most = Math.max(...v), hue = o.foe ? ['k-map-wax', 'k-mk-seal-hi'] : ['m-leaf-3', 'm-leaf-5'];
  v.forEach((v, i) => {
    const y = columnTop(h, v / most), H = CURVE_TOP + h - y, x = i * s, lit = on.includes(i + 1);
    P('k-map-ink', x, y - 1, s - 1, H + 1); P(lit ? hue[0] : over === i + 1 ? 'k-mk-sack-1' : 'k-paper-e1', x + 1, y, s - 3, H); P(lit ? hue[1] : 'k-mk-fleck', x + 1, y, s - 3, 1);
  });
  P('k-map-ink', 0, CURVE_TOP + h, s * n, 1);
}

/** Where `pct` of a hero's Health falls on the bar, in art px. Pure. */
export const lineX = (w, pct) => Math.round((w - 2) * pct / 100) + 1;

export function drawLines(cv, w, o) {
  const { P } = sheet(cv, w, 11), a = lineX(w, o.retreat), b = lineX(w, o.advance);
  P('k-map-ink', 0, 0, w, 11);
  /** @type {[number, number, string, string][]} */
  const parts = [[1, a, 'k-hp-2', 'k-mk-wax-hot'], [a, b, 'k-mk-coin-1', 'k-bronze'], [b, w - 1, 'm-leaf-3', 'm-leaf-5']];
  for (const [from, to, ink, top] of parts) { P(ink, from, 1, to - from, 9); P(top, from, 1, to - from, 2); }
  P('k-value', a, 0, 1, 11); P('k-value', b, 0, 1, 11);
}

/** The open book: leather boards, uneven leaves under two pages, brass corners, a sewn gutter and a ribbon. Answers { x0, x1, y0, y1, mid } in screen px. */
export function drawSpread(cv, W, H) {
  const w = W >> 1, h = H >> 1, m = w >> 1, { P } = sheet(cv, w, h), rnd = rng(4177), ri = (n) => Math.floor(rnd() * n);
  P('k-void', 0, 1, w, h - 1); P('k-void', 1, 0, w - 2, h); P('k-mk-hide-3', 1, 1, w - 2, h - 2);
  P('k-mk-hide-6', 1, 1, w - 2, 1); P('k-mk-hide-5', 1, 1, 1, h - 2); P('k-mk-hide-0', 1, h - 2, w - 2, 1); P('k-mk-hide-0', w - 2, 1, 1, h - 2);
  for (let i = 0; i < w; i++) P(rnd() < 0.5 ? 'm-bronze-0' : 'm-burn-1', 1 + ri(w - 2), rnd() < 0.5 ? 2 + ri(3) : h - 5 + ri(3), 1 + ri(2), 1);
  P('m-burn-1', m - 7, 1, 14, h - 2); P('k-mk-hide-5', m - 7, 1, 1, h - 2); P('k-mk-hide-0', m + 6, 1, 1, h - 2);
  const x0 = 12, x1 = w - 12, y0 = 5, y1 = h - 12, leaf = ['k-paper-e1', 'k-paper-e3', 'm-paper-4', 'k-paper-e2', 'k-paper', 'm-paper-4', 'k-mk-fold-0', 'k-mk-page-lo'];
  /* the leaves under this one, cut a little unevenly */
  for (let i = 7; i >= 0; i--) {
    const c = leaf[i], o = i + 1, lift = (i * 5) % 3, drop = (i * 7) % 3, a = (i * 3) % 4;
    P(c, x0 - o, y0 + o - (i > 5 ? 1 : 0) + lift, 1, y1 - y0 - lift); P(c, x1 - 1 + o, y0 + o + drop, 1, y1 - y0 - drop);
    P(c, x0 - o + a, y1 - 1 + o, m - x0 - a + o - 6 - i, 1); P(c, m + 6 + i, y1 - 1 + o, x1 - m - 6 - i + o - ((i * 5) % 4), 1);
  }
  for (let i = 0; i < 26; i++) { const k = 1 + ri(7); P(rnd() < 0.5 ? 'k-mk-page-lo' : 'k-mk-tab-hi', rnd() < 0.5 ? x0 - k : x1 - 1 + k, y0 + 10 + ri(y1 - y0 - 30), 1, 3 + ri(14)); }
  P('k-void', x0 - 9, y0 + 8, 1, y1 - y0); P('k-void', x1 + 8, y0 + 8, 1, y1 - y0); P('k-void', x0 - 9, y1 + 8, x1 - x0 + 18, 1);
  /* the pages */
  P('k-paper', x0, y0, x1 - x0, y1 - y0); P('k-mk-tab-hi', x0, y0, x1 - x0, 1); P('k-paper-e1', x0, y1 - 1, x1 - x0, 1);
  for (let i = 0; i < (x1 - x0) * (y1 - y0) / 26; i++) { const k = rnd(); P(k < 0.55 ? 'k-mk-fleck' : k < 0.85 ? 'm-paper-0' : 'm-paper-2', x0 + ri(x1 - x0 - 2), y0 + 1 + ri(y1 - y0 - 3), k > 0.96 ? 2 : 1, 1); }
  ['k-paper-e1', 'm-paper-2', 'k-mk-fold-1', 'k-paper-e3'].forEach((c, i) => { P(c, x0 + i, y0 + i, 1, y1 - y0 - 2 * i); P(c, x1 - 1 - i, y0 + i, 1, y1 - y0 - 2 * i); P(c, x0 + i, y1 - 1 - i, x1 - x0 - 2 * i, 1); });
  for (const [cx, cy] of [[x0 + 5, y1 - 6], [x1 - 6, y0 + 5], [x1 - 9, y1 - 8]]) {
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.3, d = rnd() * rnd() * 18, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d); if (x > x0 && x < x1 && y > y0 && y < y1) P('k-mk-fold-0', x, y); }
  }
  /* the gutter: a soft shadow and the sewn thread */
  /** @type {[string, number, number][]} */
  const fold = [['k-mk-page-lo', 0, 1], ['m-paper-4', 1, 2], ['m-earth-5', 3, 2], ['k-mk-fold-0', 5, 3], ['k-paper-e2', 8, 4], ['k-paper-e3', 12, 5]];
  fold.forEach(([c, at, n]) => { P(c, m - at - n, y0, n, y1 - y0); P(c, m + at, y0, n, y1 - y0); });
  P('m-ink', m - 1, y0, 2, y1 - y0);
  for (let i = 13; i < 34; i++) for (let y = y0 + (i % 2); y < y1; y += 2) if (i > 16 || (i + y) % 4) { const c = i < 22 ? 'm-paper-2' : 'k-mk-fleck'; P(c, m - 1 - i, y); P(c, m + i, y); }
  for (let y = y0 + 14; y < y1 - 10; y += 26) { P('k-map-bone', m - 1, y, 2, 9); P('m-paper-4', m - 1, y + 4, 2, 1); }
  for (const [X, Y, sx, sy] of [[0, 0, 1, 1], [w - 1, 0, -1, 1], [0, h - 1, 1, -1], [w - 1, h - 1, -1, -1]]) {
    for (let i = 0; i < 9; i++) { const L = 9 - i; P('k-bronze-d', sx > 0 ? X : X - L + 1, Y + sy * i, L, 1); P('k-void', sx > 0 ? X + L : X - L, Y + sy * i); }
    P(sy > 0 ? 'k-mk-brass' : 'k-bronze-dd', sx > 0 ? X : X - 8, Y, 9, 1); P(sx > 0 ? 'k-bronze' : 'k-bronze-dd', X, sy > 0 ? Y : Y - 8, 1, 9);
    P('k-xp-0', sx > 0 ? X + 2 : X - 3, sy > 0 ? Y + 2 : Y - 3, 2, 2); P('k-bronze-dd', sx > 0 ? X + 3 : X - 2, sy > 0 ? Y + 3 : Y - 2);
  }
  const rb = m + 5;
  P('k-mk-ribbon', rb, 0, 5, h - 1); P('k-mk-wax-hot', rb, 0, 1, h - 1); P('k-mk-wax-lo', rb + 4, 0, 1, h - 1); P('m-earth-5', rb + 5, y0, 1, y1 - y0);
  for (let y = 2; y < h; y += 3) P('k-map-wax', rb + 2, y);
  P('k-void', rb, h - 1); P('m-burn-1', rb + 2, h - 2, 1, 2);
  return { x0: x0 * 2, x1: x1 * 2, y0: y0 * 2, y1: y1 * 2, mid: m * 2 };
}
