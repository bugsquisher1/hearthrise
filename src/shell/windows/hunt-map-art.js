// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-map-art.js — THE HUNTS MAP'S PICTURES (?ui=iron): what ./hunt-map.js lays out, drawn in the page's own tokens.
//
//   mapArt(doc)               the paper and the grounds' drawings, asked for once a page: a promise of { paper, places }
//   landOf(doc, region, z)    one region's land at one size (src/data/hunt-chart.js SHEETS), asked for when it is first shown
//   groundArt(doc, L, a, land) the parchment at the box's size: worn edge, land, ruled frame. `dense` says how much is drawn where, so a
//                              name can look for bare paper
//   placeArt, soak             a hunting ground's drawing: in color once hunted, in the pen alone before; soak lets the color in
//   ringArt, flagArt, sealArt  the picked ground's ring, the next hunt's pennant, the Depth 20 seal
//   keyArt(doc, kind)          the legend's mark for a state, drawn as the map draws it
//
// Fixed noise, so a sheet is the same picture on every draw.
// ════════════════════════════════════════════════════════════════════════
import { EDGE, BLEED, INK_ROW } from '../../data/hunt-chart.js';
import { readsTrue } from '../../render/true-pixels.js';

/* the land stops this far inside the paper's edge, under the ruled frame */
const FRAME = 14;
/* the land is weighed in cells of this many px a side */
export const CELL = 4;

/* the page's tokens by name, each read once it is here */
const INKS = {};
function inkOf(doc, name) {
  if (!INKS[name]) INKS[name] = doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--' + name).trim();
  return INKS[name] || 'transparent';
}

function sheet(doc, w, h, name) {
  const cv = doc.createElement('canvas');
  cv.width = w; cv.height = h; cv.className = name || '';
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  return { cv, g, P: (ink, x, y, W, H) => { g.fillStyle = inkOf(doc, ink); g.fillRect(x, y, W, H); } };
}

/* rows of letters, each letter a token: one px a letter */
function pixels(P, rows, inks, x0 = 0, y0 = 0) {
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (inks[c]) P(inks[c], x0 + x, y0 + y, 1, 1); }));
}

const noise = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

/* ── THE FILES ── */
const VERSION = new URL(import.meta.url).search, FILES = new Map();
function image(doc, name) {
  if (!FILES.has(name)) {
    FILES.set(name, new Promise((ok, no) => {
      const img = doc.createElement('img');
      img.onload = () => ok(img);
      img.onerror = () => { FILES.delete(name); no(new Error('hunt map: ' + name)); };
      img.src = new URL('assets/ui/iron/map/' + name + '.png' + VERSION, doc.baseURI).href;
    }));
  }
  return FILES.get(name);
}
export const mapArt = (doc) => Promise.all([image(doc, 'paper'), image(doc, 'places')]).then(([paper, places]) => ({ paper, places }));
export const landOf = (doc, region, z) => image(doc, region + '-' + z);

/* ── THE PARCHMENT ── */

/* the paper's worn edge: three browns, their depth wandering 0 to 3 px along each side */
function wornEdge(P, W, H) {
  for (let side = 0; side < 4; side++) {
    const down = side % 2 === 1, long = down ? H : W, far = down ? W : H;
    let deep = 1;
    for (let i = 0; i < long; i++) {
      if (i % 3 === 0) deep = Math.max(0, Math.min(3, deep + Math.round(noise(i + side * 999) * 2.4 - 1.2)));
      for (const [ink, thick] of /** @type {[string, number][]} */ ([['m-earth-5', deep + 2], ['k-bronze-d', deep + 1], ['k-mk-page-lo', deep ? 1 : 0]])) {
        const at = side > 1 ? far - thick : 0;
        if (down) P(ink, at, i, thick, 1); else P(ink, i, at, 1, thick);
      }
    }
  }
}

/* the surveyor's frame: two ruled lines with the pen lifting here and there, and degree marks between them */
function ruledFrame(P, W, H) {
  for (const [k, ink] of /** @type {[number, string][]} */ ([[8, 'k-mk-page-lo'], [12, 'k-bronze-d']])) {
    for (let i = 0; i < W - 2 * k; i++) {
      if (noise(i + k) > 0.03) P(ink, k + i, k, 1, 1);
      if (noise(i + k * 9) > 0.03) P(ink, k + i, H - 1 - k, 1, 1);
    }
    for (let i = 0; i < H - 2 * k; i++) {
      if (noise(i + k * 5) > 0.03) P(ink, k, k + i, 1, 1);
      if (noise(i + k * 7) > 0.03) P(ink, W - 1 - k, k + i, 1, 1);
    }
  }
  for (let i = 13; i < W - 13; i += 40) { const n = Math.min(20, W - 13 - i); P('k-bronze-d', i, 10, n, 1); P('k-bronze-d', i, H - 11, n, 1); }
  for (let i = 13; i < H - 13; i += 40) { const n = Math.min(20, H - 13 - i); P('k-bronze-d', 10, i, 1, n); P('k-bronze-d', W - 11, i, 1, n); }
}

/** `L`: { W, H, x0, y0 } (./hunt-map.js lay). Answers { cv, dense }: `dense` an ImageData of one px a CELL, or null where it can't be read. */
export function groundArt(doc, L, art, land) {
  const { W, H } = L, { cv, g, P } = sheet(doc, W, H, 'hmap-art'), x = L.x0 - EDGE - BLEED, y = L.y0 - EDGE - BLEED;
  for (let X = 0; X < W; X += art.paper.width) for (let Y = 0; Y < H; Y += art.paper.height) g.drawImage(art.paper, X, Y);
  g.save(); g.beginPath(); g.rect(FRAME, FRAME, W - 2 * FRAME, H - 2 * FRAME); g.clip(); g.drawImage(land, x, y); g.restore();
  wornEdge(P, W, H);
  ruledFrame(P, W, H);
  const small = doc.createElement('canvas');
  small.width = Math.ceil(W / CELL); small.height = Math.ceil(H / CELL);
  const s = small.getContext('2d', { willReadFrequently: true });
  s.drawImage(land, x / CELL, y / CELL, land.width / CELL, land.height / CELL);
  return { cv, dense: readsTrue(doc) ? s.getImageData(0, 0, small.width, small.height) : null };
}

/* ── A HUNTING GROUND ── */

/** `pin`: its row (src/data/hunt-chart.js). */
export function placeArt(doc, art, pin, seen) {
  const [x, y, w, h] = pin.art, { cv, g } = sheet(doc, w, h, 'hmap-place');
  g.drawImage(art.places, x, y + (seen ? 0 : INK_ROW), w, h, 0, 0, w, h);
  return cv;
}

/** The first hunt there: the color spreads through the drawing from the ground up. */
export function soak(cv, doc, art, pin) {
  const w = cv.width, h = cv.height, done = placeArt(doc, art, pin, true);
  if (!readsTrue(doc)) { cv.getContext('2d').drawImage(done, 0, 0); return; }
  const full = done.getContext('2d').getImageData(0, 0, w, h);
  const g = cv.getContext('2d'), now = g.getImageData(0, 0, w, h);
  let k = 0;
  const step = () => {
    k += 0.07;
    for (let i = 0; i < w * h; i++) {
      const far = Math.hypot(i % w - w / 2, Math.floor(i / w) - h * 0.7) / w * 0.8 + noise(i) * 0.3;
      if (far < k) now.data.set(full.data.subarray(i * 4, i * 4 + 4), i * 4);
    }
    g.putImageData(now, 0, 0);
    if (k < 1.15 && cv.isConnected) setTimeout(step, 60);
  };
  step();
}

/** The picked ground's ring, by hand in red ink: the stroke starts and ends a little apart and swells on the turn. */
export function ringArt(doc) {
  const { cv, P } = sheet(doc, 72, 56, 'hmap-ring');
  for (let a = -2.2; a < 4.35; a += 0.008) {
    const along = (a + 2.2) / 6.55, k = 1 + (along - 0.5) * 0.07 + Math.sin(a * 3) * 0.012, w = 1 + Math.round(0.5 + 0.55 * Math.sin(a * 1.5 + 0.6));
    P(w > 1 ? 'k-map-wax' : 'k-mk-wax-hot', Math.round(36 + Math.cos(a) * 32.5 * k), Math.round(28 + Math.sin(a) * 24.5 * k), w, w);
  }
  return cv;
}

/* the pennant: its pole, then the cloth, lit on its first two rows */
const FLAG = Object.freeze(['.ppddddddddd', '.bprrrrrrrrrd', '.bprrrrrrrrrr', '.bpwwwwwwwwwd', '.bpwwwwwwwd', '.bpwwwwwwwwwd', '.bpwwwwwwwwww', '.bpwwwwwwwwwd', '.bpddddddddd', '.bp', '.bp', '.bp', '.bp', '.bp', '.bp', '.bp', '.pp']);
const FLAG_INK = Object.freeze({ p: 'm-ink', b: 'k-bronze', d: 'k-mk-hide-3', r: 'm-coal-1', w: 'k-map-wax' });
export function flagArt(doc, name = 'hmap-flag') { const { cv, P } = sheet(doc, 13, 17, name); pixels(P, FLAG, FLAG_INK); return cv; }

/* Depth 20 Reached: a gold seal round a flame */
const SEAL = Object.freeze(['...ooooo...', '..oGGGGGo..', '.oGkkFkkgo.', 'oGkkFFkkkgo', 'oGkkFYFkkgo', 'oGkFYYFFkgo', 'oGkFYWYFkgo', 'ogkkFWFkkdo', '.ogkkkkkdo.', '..oggdddo..', '...oodoo...', '....odo....', '.....o.....']);
/* the same seal before it is earned: cold iron, no flame */
const SEAL_COLD = Object.freeze({ o: 'k-void', G: 'k-mk-iron-4', g: 'k-mk-slab-3', d: 'k-mk-shade-3', k: 'k-mk-front-lo', F: 'k-body', Y: 'k-body', W: 'k-body' });
const SEAL_INK = Object.freeze({ o: 'k-mk-plate-ink', G: 'k-mk-coin-4', g: 'k-bronze', d: 'm-bronze-1', k: 'k-mk-shade-pan', F: 'k-hp-0', Y: 'k-ember-3', W: 'k-mk-glint' });
export function sealArt(doc, name = 'hmap-seal') { const { cv, P } = sheet(doc, 11, 13, name); pixels(P, SEAL, SEAL_INK); return cv; }
/** The seal stamped with another canvas's pen at x, y: lit or cold, with an edge of `frame` (a token) round it. */
export function stampSeal(P, x, y, lit, frame = null) {
  if (frame) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pixels(P, SEAL, Object.fromEntries(Object.keys(SEAL_INK).map((c) => [c, frame])), x + dx, y + dy);
  pixels(P, SEAL, lit ? SEAL_INK : SEAL_COLD, x, y);
}

/* ── THE LEGEND ── */
const TREE = Object.freeze(['', '', '....ooooo...', '...ollllmo..', '..ollllmmmo.', '.olllmmmmmmo', '.ollmmmmmmmo', '..ommmmmmmo.', '...ooomooo..', '.....oo.....', '.....oo.....', '.....oo.....', '....oooo....']);
const HUNTED = Object.freeze({ o: 'm-ink', m: 'm-leaf-4', l: 'm-leaf-5' }), UNHUNTED = Object.freeze({ o: 'm-ink-2', m: 'k-paper', l: 'k-mk-stitch' });
const RED_TYPE = Object.freeze(['..#.....', '.#.#.##.', '.###.#.#', '.#.#.#.#', '.#.#.##.']);
/** `kind`: 'seen', 'unseen', 'above', 'next' or 'crowned'. */
export function keyArt(doc, kind) {
  if (kind === 'crowned') return sealArt(doc, 'hmap-key-art');
  if (kind === 'next') return flagArt(doc, 'hmap-key-art');
  const { cv, P } = sheet(doc, kind === 'above' ? 18 : 14, 14, 'hmap-key-art');
  P('k-paper', 0, 0, cv.width, 14);
  if (kind === 'above') RED_TYPE.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') P('k-hp-1', x * 2, 3 + y * 2, 2, 2); }));
  else pixels(P, TREE, kind === 'seen' ? HUNTED : UNHUNTED);
  return cv;
}
