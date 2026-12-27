// ═══════════════════════════════════════════════════════════
// src/render/true-pixels.js — DOES THIS BROWSER HAND BACK THE PIXELS A PAGE DREW?
//
// A browser that guards against fingerprints does not always: Tor, LibreWolf and Firefox's own "resist fingerprinting" answer getImageData with
// made-up colors for every pixel. Art worked out from such an answer was a colored box round each hero, stripes in the Health orb and a rainbow
// at the map's edge (played in Firefox 162, 2026-12-26). So art that is made from pixels asks here first, and draws its picture as it is when the
// answer is no. A browser that only shifts a few shades (Brave, Safari's private windows) reads true.
//
//   readsTrue(doc)      false when most of a small drawing comes back in other colors
//   bytesOf(hex)        a token's color as [r, g, b], never asked of a canvas
//   urlOf(canvas)       the canvas as a picture's address, '' where it would be a picture of made-up colors
// ═══════════════════════════════════════════════════════════
const PROBE = [[24, 64, 32], [160, 96, 48], [208, 208, 176], [48, 80, 144]], NEAR = 24;   // NEAR: how far a shade may be shifted and still be the one that was drawn

/** @type {WeakMap<Document, boolean>} */
const KNOWN = new WeakMap();

/** @param {Document} doc @returns {boolean} */
export function readsTrue(doc) {
  let known = KNOWN.get(doc);
  if (known === undefined) KNOWN.set(doc, known = probe(doc));
  return known;
}

function probe(doc) {
  const g = doc.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!g || !g.getImageData) return true;
  PROBE.forEach((ink, x) => { g.fillStyle = 'rgb(' + ink.join() + ')'; g.fillRect(x, 0, 1, 1); });   // never one flat color: some browsers hand a flat picture back as it is
  const { data } = g.getImageData(0, 0, PROBE.length, 1) || {};
  /* a canvas with no pixels to read (a test's stub) reads true */
  return !data || data.length < 5 || PROBE.filter((ink, x) => ink.some((v, k) => Math.abs(data[x * 4 + k] - v) > NEAR)).length < 2;
}

/** @param {HTMLCanvasElement} canvas @returns {string} */
export const urlOf = (canvas) => (readsTrue(canvas.ownerDocument) ? canvas.toDataURL() : '');

/** A token's #rrggbb as [r, g, b], 0 to 255; black when it is not one. @param {string} hex @returns {number[]} */
export function bytesOf(hex) {
  const v = parseInt(String(hex).trim().slice(1), 16) || 0;
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
