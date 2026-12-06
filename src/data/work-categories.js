// ════════════════════════════════════════════════════════════════════════
// src/data/work-categories.js — THE WORK WINDOW'S JOB CATEGORIES (lane/work-tab, Tyler 2026-12-06: "The Work tab needs a major overhaul,
//   with categories").
//
// One row a category, in the rail's order: its id, its label and the trades (src/data/trades.js TRADES) whose jobs it lists. Every trade
// sits in exactly one category (validateWorkCategories, tests/work-categories.mjs). A new trade or a regrouping is a row edit here, never
// code. Display only: the server quotes every job the same whichever category shows it.
// PURE ESM. Data and its validation only.
// ════════════════════════════════════════════════════════════════════════
import { TRADES } from './trades.js';

export const WORK_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'gathering', label: 'Gathering', trades: Object.freeze(['mining', 'woodcutting', 'fishing', 'farming']) }),
  Object.freeze({ id: 'cooking', label: 'Cooking', trades: Object.freeze(['cooking']) }),
  Object.freeze({ id: 'smithing', label: 'Smithing', trades: Object.freeze(['smithing']) }),
  Object.freeze({ id: 'crafting', label: 'Crafting', trades: Object.freeze(['woodcrafting', 'artificing', 'alchemy']) }),
  Object.freeze({ id: 'runes', label: 'Runes', trades: Object.freeze(['runecutting']) }),
]);

const BY_TRADE = new Map(WORK_CATEGORIES.flatMap((c) => c.trades.map((t) => [t, c.id])));
/** The category a trade's jobs list under, or the first category for a trade no row names (validate refuses that in data). */
export const workCategoryOf = (trade) => BY_TRADE.get(trade) || WORK_CATEGORIES[0].id;

/** The faults in the rows: [] when every trade sits in exactly one category and every id is unique. */
export function validateWorkCategories(cats = WORK_CATEGORIES, trades = TRADES) {
  const out = [], seen = new Map(), ids = new Set();
  for (const c of cats) {
    if (!/^[a-z]+$/.test(c.id) || ids.has(c.id)) out.push('bad or repeated id ' + c.id);
    ids.add(c.id);
    if (typeof c.label !== 'string' || !c.label) out.push(c.id + ' has no label');
    for (const t of c.trades) {
      if (!trades[t]) out.push(c.id + ' names no trade ' + t);
      if (seen.has(t)) out.push(t + ' sits in ' + seen.get(t) + ' and ' + c.id);
      seen.set(t, c.id);
    }
  }
  for (const t of Object.keys(trades)) if (!seen.has(t)) out.push(t + ' sits in no category');
  return out;
}
