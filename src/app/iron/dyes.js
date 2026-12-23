// src/app/iron/dyes.js — THE TOKENS' OWN COLORS (src/styles/tokens.css) for what the first screens paint themselves, each read once a page.
const HELD = new WeakMap();

/** The color of the token `name`, or null. */
export function tokenOf(doc, name) {
  let all = HELD.get(doc);
  if (!all) HELD.set(doc, all = new Map());
  if (!all.has(name)) all.set(name, doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue(name).trim() || null);
  return all.get(name);
}
/** Dye `n` as '#rrggbb', or null. */
export const colorOf = (doc, n) => tokenOf(doc, '--dye-' + n);
