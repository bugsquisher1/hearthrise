// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/inks.js — THE BOOK'S PENS (?ui=iron): canvases drawn in the page's own tokens, one pixel at a time.
//
//   sheet(doc, w, h)     a canvas, its context and a pen P(ink, x, y, w, h); an ink is a name in INK or a token's own
//   rgbOf(doc, ink)      an ink as [r, g, b], for a picture that is toned pixel by pixel
//   show(cv, scale)      the canvas at a whole-number scale on screen
//   rng(seed)            fixed noise, so a page is the same picture on every draw
// ════════════════════════════════════════════════════════════════════════

import { bytesOf } from '../../../render/true-pixels.js';

/** The book's inks by what they are for, each a token of src/styles/tokens.css. */
export const INK = Object.freeze({
  ink: 'k-map-ink', faint: 'k-map-mark', deep: 'm-ink', soft: 'k-mk-gutter', line: 'k-mk-sack-1', wax: 'k-map-wax', void: 'k-void', dark: 'k-mk-shade-pan',
  paper: 'k-paper', light: 'm-paper-0', bright: 'k-mk-tab-hi', bone: 'k-map-bone', shade: 'k-paper-e1', rule: 'm-paper-4', edge: 'k-mk-page-lo',
  fleck: 'k-mk-fleck', fold: 'k-mk-fold-0', fold2: 'k-mk-fold-1', tan: 'm-paper-2', pale: 'k-paper-e3',
  hide0: 'k-mk-hide-0', hide1: 'm-burn-1', hide3: 'k-mk-hide-3', hide4: 'k-mk-hide-4', hide5: 'k-mk-hide-5', hide6: 'k-mk-hide-6',
  brassLo: 'k-bronze-dd', brass: 'k-bronze-d', brassHi: 'k-bronze', brassTop: 'k-mk-brass', glint: 'k-xp-0',
  ribbon: 'k-mk-ribbon', waxLo: 'k-mk-wax-lo', waxHi: 'k-mk-wax-hot', waxPale: 'k-mk-seal-hi',
  goldInk: 'k-mk-ink-gold', gold0: 'k-mk-coin-1', gold1: 'k-mk-coin-2', gold2: 'k-mk-coin-3', gold3: 'k-mk-coin-4', gold4: 'k-tl-open', gold5: 'k-btn-sel',
});

/* each token's value, read once it is here */
const READ = new Map();
function valueOf(doc, ink) {
  const name = INK[ink] || ink;
  if (!READ.get(name)) READ.set(name, doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--' + name).trim());
  return READ.get(name) || 'transparent';
}

export function sheet(doc, w, h, name = '') {
  const cv = doc.createElement('canvas');
  cv.width = Math.max(1, w); cv.height = Math.max(1, h); cv.className = name;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  return { cv, g, P: penOn(doc, g) };
}

/** A pen on context `g`. */
export const penOn = (doc, g) => (ink, x, y, w = 1, h = 1) => { g.fillStyle = valueOf(doc, ink); g.fillRect(x, y, w, h); };

/** Ink `ink` as the canvas reads it (a hex, an rgb() or a mix), as three bytes. */
const BYTES = new Map();
export function rgbOf(doc, ink) {
  if (!BYTES.has(ink)) {
    const value = valueOf(doc, ink), { g, P } = sheet(doc, 1, 1);
    P(ink, 0, 0);
    BYTES.set(ink, /^#[0-9a-f]{6}$/i.test(value) ? bytesOf(value) : [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)]);
  }
  return BYTES.get(ink);
}

/** Shown at `scale` screen px an art px. */
export function show(cv, scale = 2) {
  cv.style.width = cv.width * scale + 'px';
  cv.style.height = cv.height * scale + 'px';
  return cv;
}

export function copyOf(doc, src) {
  const { cv, g } = sheet(doc, src.width, src.height);
  g.drawImage(src, 0, 0);
  return cv;
}

/** Rows of characters, one px each: `inks` names the ink of each letter. */
export function dots(P, rows, inks, x0 = 0, y0 = 0) {
  rows.forEach((row, y) => [...row].forEach((c, x) => { if (inks[c]) P(inks[c], x0 + x, y0 + y); }));
}

export function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
