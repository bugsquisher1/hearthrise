// ============================================================
// src/core/rare-items.js — IS THIS ITEM A RARE? One answer from the drop rows,
// read by the Inventory (src/shell/bag-model.js), the Hunts pages and what a
// fallen creature shows on the ground (src/hunt-view/ground-loot.js).
//
// PURE ESM. No DOM, no window, no timers, no Math.random.
// ============================================================
import { MONSTERS } from '../data/monsters.js';
import { REVEAL_BANDS } from '../data/loot-bands.js';
import { bandOf } from './drops.js';

/** A Rare row: a revealed band (a Rare or Trophy row), not a server-only surprise. */
export const isRareRow = (d) => !!d && d.lucky !== true && d.salvage !== true && d.ch < 1 && REVEAL_BANDS.includes(bandOf(d));
let RARE_ITEMS = null;
/** Is this item a Rare somewhere (the Hunts page's own test, and the away card's "Best find")? From the rows, built once. */
export function isRareItem(id) {
  if (!RARE_ITEMS) { RARE_ITEMS = new Set(); for (const m of Object.values(MONSTERS)) for (const d of (m && m.drops) || []) if (isRareRow(d)) RARE_ITEMS.add(d.id); }
  return RARE_ITEMS.has(id);
}
