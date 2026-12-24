// ════════════════════════════════════════════════════════════════════════
// src/world/look-door.js — THE LOOK EXAMPLES' SWITCHES: ?look=edges,light,evening,weather,spells in the address (or ?look=all).
//
// Display only, for Tyler to compare: no control in the game names them and no player meets one. Without ?look= nothing is fetched and
// the World paints exactly as it did (tests/world-look.mjs). Loaded on its own, so the town's boot weighs what it weighed.
// ════════════════════════════════════════════════════════════════════════
import { SWITCHES } from '../data/world/look.js';
import { createLook } from './render/look-paint.js';

/** The switches `search` names, as a Set. PURE. */
export function lookOf(search) {
  let v = null;
  try { v = new URLSearchParams(String(search || '')).get('look'); } catch (e) { v = null; }
  const want = String(v || '').split(','), all = want.includes('all');
  return new Set(SWITCHES.filter((s) => (all && s !== 'night') || want.includes(s)));
}

/** Give `backend` the look its page's address asks for. */
export function openLook({ doc, search, backend, images, tables, tone }) {
  const on = lookOf(search);
  if (on.size) backend.setLook((kit) => createLook(Object.assign({ doc, on, images, tables, tone }, kit)));
  return on;
}
