// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/depth-scene.js — HUNTING DEPTH, DRAWN (?ui=iron; the owner-approved Depth Guide, 2026-12-22,
// art/ui-concepts/2026-12-21/depth). Four canvases, one art pixel to `px` screen pixels (two, three on a tall page), in the page's own tokens:
//
//   drawScene(cv, w, h, o)   a ground cut open: the way in, then its creature at Depths 1, 10 and 20, each floor lower than the last, the light
//                            going out and the heap of pay growing. o: { hunt, left (art px of the way in), sprite, pay (three factors) }
//   drawBar(cv, w, o)        the 20-segment bar: lit to `start`, dim to `deep` with a pennant on it, a pin under `last`, a frame on `sel` or
//                            `hover`; `paper`: in ink
//   drawCurve(cv, w, h, o)   one column a Depth: o { v, on: [a, b], hover, foe }
//   drawLines(cv, w, o)      a Risk's Health bar: under the retreat line, holding, over the advance line
//   drawSpread(cv, w, h)     the open book the guide is written in; answers its page edges in screen px
//
// Fixed noise, so a ground is the same picture on every draw. Nothing here knows a rule: every number is handed in (../depth-math.js).
// ════════════════════════════════════════════════════════════════════════
import { rng } from './market/iron-art.js';
import { drawCreature } from '../../render/creature-sprite.js';

export const SEGS = 20;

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

/* what a ground is dug from: its rock, the rock in light, in shade and at an edge */
const ROCK = Object.freeze({
  brick: ['m-hover', 'k-mk-shade-2', 'k-body', 'k-mk-slab-0'], earth: ['m-ink', 'k-mk-brass-lo', 'k-mk-shade-pan', 'k-mk-gutter'],
  stone: ['k-mk-rule', 'k-mk-shade-3', 'k-tip-head', 'k-groove'], ash: ['m-hover', 'k-mk-shade-2', 'm-body', 'k-mk-gutter'],
});
/* what it turns into on the way down: the light at Depths 10 and 20, and what grows, hangs or lies there */
const THEMES = Object.freeze({
  sewer: { mid: 'm-leaf-4', deep: 'k-dp-slime', rock: 'brick' }, cellar: { mid: 'k-mk-coin-1', deep: 'k-ember-2', rock: 'brick' },
  wood: { mid: 'm-bronze-1', deep: 'm-torch-0', rock: 'earth', kit: 'roots' }, mine: { mid: 'k-dp-ice-lo', deep: 'k-dp-ice', rock: 'stone', kit: 'mine' },
  copper: { mid: 'm-bronze-1', deep: 'k-fire-glow', rock: 'earth', kit: 'mine' }, ash: { mid: 'k-mk-wax-hot', deep: 'k-fire-glow-2', rock: 'ash' },
});
const THEME_OF = Object.freeze({ mill_cellar: 'cellar', millrace_sewer: 'sewer', meadowbrook_thicket: 'wood', wickstead: 'cellar', mosslight_glade: 'wood',
  coppercap_warrens: 'copper', pyre_field: 'ash', ash_gardens: 'ash', lime_kilns: 'ash', the_tanyards: 'sewer', krells_hold: 'ash', charwood: 'ash', sallow_moss: 'wood' });

/* a creature with a one-pixel rim in `ink`: the same creature, hotter the deeper it stands */
function rimmed(cv, sprite, ink) {
  if (!ink) return sprite;
  const doc = cv.ownerDocument, o = doc.createElement('canvas'), dye = doc.createElement('canvas');
  o.width = sprite.width + 2; o.height = sprite.height + 2; dye.width = sprite.width; dye.height = sprite.height;
  const g = o.getContext('2d'), d = dye.getContext('2d');
  d.drawImage(sprite, 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = inkOf(cv, ink); d.fillRect(0, 0, dye.width, dye.height);
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) g.drawImage(dye, x, y);
  g.drawImage(sprite, 1, 1);
  return o;
}

/** A creature's idle frame at one bitmap px an art px, or null before its art is here (creature-sprite.js drawCreature). */
export function spriteOf(doc, art, id) {
  const c = doc.createElement('canvas');
  if (!art || !drawCreature(c, art, id, { dir: 'e' })) return null;
  const k = Math.max(1, Math.floor((doc.defaultView.devicePixelRatio || 1) + 1e-9));
  if (k === 1) return c;
  const o = doc.createElement('canvas');
  o.width = c.width / k; o.height = c.height / k;
  const g = o.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, o.width, o.height);
  return o;
}

/* what each theme grows, hangs and leaves lying, more of it a floor: fn(i, r, t, k) draws chamber i (1 to 3), r its box, t its roof, k the pens */
const KITS = {
  sewer(i, r, t, { P, rnd, ri, T, step, web }) {
    const x = r.x + step + 2, drip = (X, y, n, ink) => { for (let q = 0; q < n; q += 1 + ri(3)) P(ink, X, y + q, 1, 1); };
    if (i === 1) { P('k-groove', r.e - 20, t + 6, 14, 1); for (let q = 0; q < 5; q++) P('m-stone-2', r.e - 19 + q * 3, t + 7, 1, 8); P('k-groove', r.e - 20, t + 15, 14, 1); }
    if (i === 2) {
      P('k-mk-shade-3', r.e - 22, t + 8, 12, 9); P('k-tip-head', r.e - 20, t + 10, 8, 6); P(T.mid, r.e - 17, t + 16, 3, r.f - t - 17); drip(r.e - 16, t + 16, r.f - t - 17, T.deep);
      web(r.x + 5, t + 3, 1);
      for (let q = 0; q < 6; q++) P('m-leaf-3', x + rnd() * (r.e - x), r.f - 1 - ri(2), 2, 1);
    }
    if (i === 3) {
      P('k-dp-moss', x, r.f - 3, r.e - x, 3);
      for (let q = 0; q < 13; q++) P(q % 3 ? 'm-leaf-4' : T.deep, x + rnd() * (r.e - x - 5), r.f - 3 + ri(3), 2 + ri(5), 1);
      for (const q of [0.3, 0.86]) drip(r.x + (r.e - r.x) * q, t + 3, r.f - t - 7, 'm-leaf-4');
      for (let q = 0; q < 16; q++) P(q % 2 ? 'm-leaf-3' : 'k-dp-moss', r.x + 5 + rnd() * (r.e - r.x - 8), t + 2 + rnd() * rnd() * 14, 1 + ri(3), 2 + ri(4));
    }
  },
  cellar(i, r, t, { P, rnd, ri, step, web, dark }) {
    if (i === 1) { const x = r.e - 13; P('k-mk-sack-0', x, r.f - 13, 10, 13); P('k-mk-sack-1', x + 1, r.f - 13, 3, 13); P('m-stone-3', x, r.f - 10, 10, 1); P('m-stone-3', x, r.f - 4, 10, 1); return; }
    web(r.x + 5, t + 3, 1); web(r.e - 3, t + 3, -1);
    if (i === 2) {
      P('k-map-ink', r.e - 15, r.f - 6, 12, 6); P('k-mk-sack-0', r.e - 15, r.f - 6, 12, 1); P('k-btn-off', r.e - 13, r.f - 3, 8, 1);
      for (let q = 0; q < 5; q++) P('k-map-ink', r.x + 20 + rnd() * 30, r.f - 2, 3 + ri(4), 2);
    } else {
      for (let q = 0; q < r.e - r.x - 18; q += 2) P(q % 4 ? 'k-bronze-dd' : 'k-map-ink', r.x + step + 6 + q, r.f - 1 - ri(4), 3, 3);
      for (let q = 0; q < 7; q++) P(dark, r.x + 12 + rnd() * (r.e - r.x - 24), t + 5 + rnd() * 18, 1, 3 + ri(6));
    }
  },
  roots(i, r, t, { P, rnd, ri, T, step }) {
    const long = [0, 7, 16, 30][i];
    for (let n = [0, 4, 8, 13][i]; n; n--) {
      let x = r.x + 5 + rnd() * (r.e - r.x - 10);
      for (let q = 0, L = 3 + rnd() * Math.min(long, r.f - t - 22); q < L; q++) { if (rnd() < 0.35) x += rnd() < 0.5 ? -1 : 1; P(q < L * 0.6 ? 'k-mk-gutter' : 'k-map-ink', x, t + q, q < L * 0.5 ? 2 : 1, 1); }
    }
    if (i === 1) for (let q = 0; q < 14; q++) P(q % 2 ? 'm-leaf-4' : 'm-leaf-3', r.x + step + 2 + rnd() * (r.e - r.x - step - 4), r.f - 1 - ri(3), 1, 1 + ri(3));
    const cap = (q, ink) => { const x = r.x + (r.e - r.x) * q; P('m-bone-0', x + 1, r.f - 3, 1, 3); P(ink, x, r.f - 4, 3, 1); P(ink, x + 1, r.f - 5, 1, 1); };
    if (i === 2) [0.32, 0.9].forEach((q) => cap(q, 'k-bronze-d'));
    if (i === 3) {
      [0.2, 0.27, 0.8, 0.93].forEach((q) => cap(q, T.deep));
      for (const x of [r.x + 7, r.e - 7]) for (let y = t; y < r.f; y++) { const X = x - 2 + (Math.sin(y / 5) > 0 ? 1 : 0); P('m-ink', X, y, 5, 1); P('k-mk-gutter', X, y, 1, 1); }
    }
  },
  mine(i, r, t, { P, rnd, ri, T, step, wall }) {
    const post = (x) => { P('k-mk-sack-0', x, t + 4, 3, r.f - t - 4); P('k-mk-sack-1', x, t + 4, 1, r.f - t - 4); };
    if (i < 3) {
      post(r.x + step + 4); post(r.e - 6);
      P('k-bronze-dd', r.x + step + 2, t + 3, r.e - r.x - step - 6, 3); P('k-mk-coin-1', r.x + step + 2, t + 3, r.e - r.x - step - 6, 1);
      if (i === 2) { P(wall, r.e - 6, t + 18, 3, 4); P('k-mk-sack-0', r.e - 9, t + 22, 3, 2); P('k-tip-head', (r.x + r.e) / 2, t + 3, 2, 3); }
    }
    for (let q = [0, 3, 9, 20][i]; q; q--) {
      const x = r.x + 8 + rnd() * (r.e - r.x - 14), y = t + 8 + rnd() * (r.f - t - 18);
      P(i === 3 ? T.deep : T.mid, x, y, 2, 1);
      if (i === 3) P('k-mk-glint', x, y, 1, 1);
    }
    if (i === 3) for (let q = 0; q < 9; q++) { const x = r.x + step + 4 + rnd() * (r.e - r.x - step - 9), n = 2 + ri(5); P('k-mk-front-hi', x, r.f - n, n + 2, n); P('m-iron-1', x, r.f - n, n + 1, 1); }
  },
  ash(i, r, t, { P, rnd, ri, T, step }) {
    for (let q = [0, 4, 10, 16][i]; q; q--) P(i > 1 ? 'k-mk-hide-5' : 'k-mk-shade-3', r.x + step + 2 + rnd() * (r.e - r.x - step - 8), r.f - 1 - ri(2), 3 + ri(5), 2);
    for (let q = [0, 0, 7, 20][i]; q; q--) P(q % 2 ? T.deep : T.mid, r.x + 6 + rnd() * (r.e - r.x - 10), r.f - 4 - rnd() * (r.f - t - 12), 1, 1);
    if (i === 3) for (let q = 0; q < 9; q++) { let x = r.x + 6 + rnd() * (r.e - r.x - 12), y = r.f - 1; for (let n = 4 + ri(9); n; n--) { P(q % 2 ? T.deep : T.mid, x, y--, 1, 1); if (rnd() < 0.5) x += rnd() < 0.5 ? -1 : 1; } }
  },
};

export function drawScene(cv, w, h, o, px = 2) {
  const { g, P, A } = sheet(cv, w, h, px), name = THEME_OF[o.hunt] || 'mine', T = THEMES[name], [rock, lit, dark, edge] = ROCK[T.rock];
  const brick = T.rock === 'brick', rnd = rng(77 + o.hunt.length * 31), ri = (n) => Math.floor(rnd() * n);
  P('k-void', 0, 0, w, h); P(rock, 1, 1, w - 2, h - 2);
  for (let y = 1, i = 0; y < h - 1; y += 5, i++) {
    for (let x = 1 - (i % 2) * 6; x < w - 1; x += 12) {
      if (brick) {
        const xx = Math.max(1, x), ww = Math.min(11, w - 1 - xx, x + 11 - xx);
        if (ww <= 0) continue;
        P(rnd() < 0.25 ? lit : rock, xx, y, ww, 4); P(dark, xx, y + 4, Math.min(12, w - 1 - xx), 1);
        if (x + 11 < w - 1 && x + 11 > 0) P(dark, x + 11, y, 1, 4);
      } else {
        const n = rnd();
        if (n < 0.6) P(n < 0.3 ? lit : dark, 1 + rnd() * (w - 9), 1 + rnd() * (h - 3), 2 + ri(6), 1);
        if (n < 0.12) P(edge, 1 + rnd() * (w - 4), 1 + rnd() * (h - 3), 2, 1);
      }
    }
  }
  /* four floors: the way in, then Depths 1, 10 and 20 over the three columns of the table under it, each lower than the last */
  const left = o.left, cw = (w - left) / 3, step = h >= 80 ? 8 : 4, base = h - 7 - 2 * step;
  const R = [{ x: 2, e: left - 3, f: base - step }, ...[0, 1, 2].map((i) => ({ x: Math.round(left + i * cw), e: Math.round(left + (i + 1) * cw) - (i === 2 ? 3 : 4), f: base + i * step }))];
  const walls = [['k-rule-dark', 'k-mk-shade-2'], ['m-raised', 'm-hover'], ['k-body', 'k-mk-front'], ['m-void', 'k-mk-front-lo']], roof = (i) => (i ? 3 + (i - 1) * (step - 2) : 3);
  R.forEach((r, i) => {
    for (let x = r.x; x <= r.e; x++) {
      const m = Math.min(x - r.x, r.e - x), a = roof(i) + (i ? [6, 4, 3, 2, 1, 1][m] || 0 : 0) + (brick ? 0 : ri(2));
      P(walls[i][0], x, a, 1, r.f - a); P(edge, x, a - 1, 1, 1); P(dark, x, a, 1, 1);
    }
    for (let k = 0; k < (r.e - r.x) * (r.f - roof(i)) / 46; k++) P(walls[i][1], r.x + 3 + rnd() * (r.e - r.x - 9), roof(i) + 7 + rnd() * (r.f - roof(i) - 12), brick ? 5 : 2 + ri(4), brick ? 2 : 1);
  });
  /* the doorways and the steps down between them */
  for (let i = 0; i < 3; i++) {
    const a = R[i], b = R[i + 1];
    P(walls[i + 1][0], a.e - 1, a.f - 26, b.x - a.e + 4, 26); P(edge, a.e + 1, a.f - 27, b.x - a.e - 1, 1); P(rock, a.e + 1, a.f, b.x - a.e - 1, h - 1 - a.f);
    for (let k = 0; k < step / 2; k++) { const x = b.x + k * 2 - 1, y = a.f + k * 2; P(rock, x, y, 2, b.f - y); P(edge, x, y, 2, 1); P(dark, x + 1, y + 1, 1, b.f - y - 1); }
    P(edge, a.e - 1, a.f, b.x - a.e + 1, 1);
  }
  R.forEach((r, i) => { const s = i ? r.x + step - 1 : r.x; P(edge, s, r.f, r.e - s + 1, 1); P(lit, s, r.f + 1, r.e - s + 1, 1); });
  const inside = (i, fn) => { const r = R[i], d = i ? 4 : 0; g.save(); g.beginPath(); g.rect(r.x - d, roof(i) + 2, r.e - r.x + 1 + d, r.f - roof(i) - 2); g.clip(); fn(r, roof(i) + 2); g.restore(); };
  /* light: day at the way in, a lantern at Depth 1, a thin light at 10, and the ground's own at 20 */
  const glow = (x, y, rad, ink, a) => { g.fillStyle = inkOf(cv, ink); g.globalAlpha = a / 2.4; for (let k = 4; k; k--) { const q = rad * k / 4; for (let v = -Math.floor(q); v <= q; v++) { const n = Math.round(Math.sqrt(Math.max(0, q * q - v * v))); g.fillRect(Math.round(x - n), Math.round(y + v), n * 2, 1); } } g.globalAlpha = 1; };
  inside(0, (r, t) => glow(r.x + 4, t + 4, 34, 'k-dp-day', 0.12));
  inside(1, (r, t) => { glow(r.x + 12, t + 11, 46, 'k-mk-brass', 0.10); glow(r.x + 12, t + 11, 22, 'm-coal-3', 0.13); });
  inside(2, (r) => glow(r.e - 4, r.f, 26, T.mid, 0.16));
  inside(3, (r) => { glow((r.x + r.e) / 2 + 6, r.f + 2, 40, T.deep, 0.20); glow((r.x + r.e) / 2 + 10, r.f + 2, 20, T.deep, 0.18); });
  const web = (x, t, d) => { for (let k = 0; k < 9; k++) { P('k-mk-slab-1', x + d * k, t + Math.round((9 - k) * 0.9), 1, 1); if (k % 3 === 0) for (let q = 0; q < 9 - k; q++) P('k-mk-shade-3', x + d * k, t + q, 1, 1); } };
  const kit = KITS[T.kit || name];
  for (const i of [1, 2, 3]) inside(i, (r, t) => kit(i, r, t, { P, rnd, ri, T, step, web, dark, wall: walls[i][0] }));
  { const x = R[1].x + 11, y = roof(1) + 12; P('k-bronze-dd', x + 1, y - 6, 1, 4); P('k-bronze-d', x, y - 2, 3, 1); P('m-coal-3', x, y - 1, 3, 3); P('k-mk-glint', x + 1, y, 1, 1); P('k-bronze-d', x, y + 2, 3, 1); }
  const eyes = (x, y) => { P(T.deep, x, y, 1, 1); P(T.deep, x + 3, y, 1, 1); };
  inside(3, (r, t) => { for (const [q, y] of [[0.17, 11], [0.5, 8], [0.88, 15]]) eyes(r.x + (r.e - r.x) * q, t + y); });
  inside(2, (r, t) => eyes(r.x + (r.e - r.x) * 0.62, t + 10));
  const bones = (x, y) => { P('k-tab-n', x, y - 1, 6, 1); P('k-mk-stitch', x - 1, y - 2, 2, 1); P('k-mk-stitch', x + 5, y - 2, 2, 1); P('k-mk-stitch', x + 8, y - 4, 4, 3); P('m-stone-3', x + 8, y - 1, 3, 1); P('k-tip-head', x + 9, y - 3, 1, 1); P('k-tip-head', x + 11, y - 3, 1, 1); };
  bones(R[2].x + step + 3, R[2].f); bones(R[3].x + step + 5, R[3].f);
  if (cw > 84) bones(R[3].x + step + 20, R[3].f);
  /* the way in: a mouth of daylight and a trodden stair */
  { const r = R[0], n = Math.min(7, Math.floor((r.f - 12) / 4));
    for (let k = 0; k < n; k++) { const x = r.x + k * 4, y = r.f - (n - k) * 4 + 1; P(rock, x, y, 4, r.f - y); P(edge, x, y, 4, 1); P(lit, x, y + 1, 3, 1); }
    P('k-mk-iron-5', r.x, roof(0) + 1, 4, r.f - n * 4 - roof(0)); P('k-label', r.x, roof(0) + 1, 2, r.f - n * 4 - roof(0));
    A(0.10, () => { for (let k = 0; k < 26; k++) P('k-value', r.x + 4 + k, roof(0) + 3 + k, 2, 8); }); }
  /* the reward: a heap that grows with what a kill pays there */
  const coins = ['k-mk-coin-3', 'm-gold', 'm-coal-3'];
  const heap = (x, f, n) => { for (let wd = n, y = f - 1; wd > 0; y--, wd -= wd > 9 ? 3 : 2) { const x0 = x - Math.floor(wd / 2); for (let i = 0; i < wd; i += 2) P(coins[ri(3)], x0 + i, y, Math.min(2, wd - i), 1); P('m-bronze-1', x0 + wd - 1, y, 1, 1); } };
  [1, 2, 3].forEach((i) => heap(R[i].e - [0, 4, 7, 11][i], R[i].f, i === 1 ? 4 : Math.min(21, Math.round(3 + o.pay[i - 1] * 4.2))));
  if (!o.sprite) return;
  [1, 2, 3].forEach((i) => {
    const r = R[i], s = rimmed(cv, o.sprite, [null, null, T.mid, T.deep][i]), mid = (r.x + step + r.e - (i === 1 ? 6 : 12)) / 2;
    const x = Math.round(Math.max(r.x + 3, mid - s.width / 2)), y = r.f - s.height + (i > 1 ? 1 : 0), top = Math.max(roof(i) + 2, y), cut = top - y;
    A(0.45, () => P('k-void', x + 3, r.f - 1, s.width - 6, 2));
    g.drawImage(s, 0, cut, s.width, s.height - cut, x, top, s.width, s.height - cut);
  });
}

/* ── THE 20-SEGMENT BAR ───────────────────────────────────────────────────── */

const DARK = Object.freeze({ bg: 'k-void', key: 'k-bronze-d', seg: 'k-mk-iron-1', off: 'k-mk-front-lo', keyTop: 'k-mk-tool', segTop: 'k-mk-shade-0', on: ['m-coal-1', 'k-ember-2', 'm-coal-3'], sel: 'k-value' });
const PAPER = Object.freeze({ bg: 'k-map-ink', key: 'k-mk-sack-0', seg: 'm-paper-4', off: 'm-paper-2', keyTop: 'k-mk-sack-0', segTop: 'm-paper-4', on: ['k-bronze-dd', 'k-mk-sack-1', 'k-fit-above'], sel: 'k-mk-plate-ink' });

/** The bar's segment under screen x (from the canvas's left edge), 1 to 20. Pure. */
export const segAt = (cv, x) => Math.max(1, Math.min(SEGS, 1 + Math.floor(x / 2 / (cv.width / SEGS))));

export function drawBar(cv, w, o) {
  const s = Math.floor(w / SEGS), top = o.deep ? 8 : 1, K = o.paper ? PAPER : DARK, { P } = sheet(cv, s * SEGS, top + 9 + (o.last ? 6 : 1));
  for (let i = 0; i < SEGS; i++) {
    const x = i * s, d = i + 1, key = d === 1 || d === 10 || d === SEGS;
    P(K.bg, x, top, s, 9); P(key ? K.key : K.seg, x, top + 8, s - 1, 1); P(key ? K.keyTop : K.segTop, x, top, s - 1, 1); P(K.off, x + 1, top + 1, s - 3, 6);
    if (o.start && d <= o.start) {
      P(K.on[0], x + 1, top + 1, s - 3, 6); P(K.on[1], x + 1, top + 1, s - 3, 3); P(K.on[2], x + 1, top + 1, s - 3, 1);
      if (d === o.start && !o.paper) { P('m-coal-3', x + 1, top + 1, s - 3, 6); P('k-mk-glint', x + 1, top + 1, s - 3, 2); }
    } else if (o.deep && d <= o.deep) { P('m-bronze-0', x + 1, top + 1, s - 3, 6); P('k-mk-hide-6', x + 1, top + 1, s - 3, 1); }
    if (o.hover === d || o.sel === d) { P(K.sel, x, top, s - 1, 1); P(K.sel, x, top + 8, s - 1, 1); P(K.sel, x, top, 1, 9); P(K.sel, x + s - 2, top, 1, 9); }
  }
  const mid = (d) => (d - 1) * s + Math.floor(s / 2) - 1;
  if (o.deep) { const x = mid(o.deep); P('k-mk-brass', x, 0, 1, 9); P('k-mk-wax-hot', x + 1, 1, 5, 4); P('k-mk-seal-hi', x + 1, 1, 5, 1); P('k-void', x + 5, 2, 1, 2); }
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

export function drawCurve(cv, w, h, o) {
  const s = Math.floor(w / SEGS), { P } = sheet(cv, s * SEGS, h + CURVE_TOP + 1), most = Math.max(...o.v), hue = o.foe ? ['k-map-wax', 'k-mk-seal-hi'] : ['m-leaf-3', 'm-leaf-5'];
  o.v.forEach((v, i) => {
    const y = columnTop(h, v / most), H = CURVE_TOP + h - y, x = i * s, on = o.on.includes(i + 1);
    P('k-map-ink', x, y - 1, s - 1, H + 1); P(on ? hue[0] : o.hover === i + 1 ? 'k-mk-sack-1' : 'k-paper-e1', x + 1, y, s - 3, H); P(on ? hue[1] : 'k-mk-fleck', x + 1, y, s - 3, 1);
  });
  P('k-map-ink', 0, CURVE_TOP + h, s * SEGS, 1);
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
