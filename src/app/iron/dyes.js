// src/app/iron/dyes.js — THE DYES AS THE FIRST SCREENS NEED THEM: a --dye-N token's own color (src/styles/tokens.css), read once a page.
const HELD = new WeakMap();

/** Dye `n` as '#rrggbb', or null. */
export function colorOf(doc, n) {
  let all = HELD.get(doc);
  if (!all) HELD.set(doc, all = new Map());
  if (!all.has(n)) all.set(n, doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--dye-' + n).trim() || null);
  return all.get(n);
}
