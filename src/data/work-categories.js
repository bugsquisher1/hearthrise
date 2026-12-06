// ════════════════════════════════════════════════════════════════════════
// src/data/work-categories.js — THE WORK WINDOW'S JOB CATEGORIES (lane/work-tab, Tyler 2026-12-06: "The Work tab needs a major overhaul,
//   with categories").
//
// One row a category, in the rail's order: its id, its label and the trades (src/data/trades.js TRADES) whose jobs it lists. Every trade
// sits in exactly one category (tests/job-whys.mjs JW-WORDS). A new trade or a regrouping is a row edit here, never
// code. Display only: the server quotes every job the same whichever category shows it.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
export const WORK_CATEGORIES = Object.freeze([
  Object.freeze({ id: 'gathering', label: 'Gathering', trades: Object.freeze(['mining', 'woodcutting', 'fishing', 'farming']) }),
  Object.freeze({ id: 'cooking', label: 'Cooking', trades: Object.freeze(['cooking']) }),
  Object.freeze({ id: 'smithing', label: 'Smithing', trades: Object.freeze(['smithing']) }),
  Object.freeze({ id: 'crafting', label: 'Crafting', trades: Object.freeze(['woodcrafting', 'artificing', 'alchemy']) }),
  Object.freeze({ id: 'runes', label: 'Runes', trades: Object.freeze(['runecutting']) }),
]);

const BY_TRADE = new Map(WORK_CATEGORIES.flatMap((c) => c.trades.map((t) => [t, c.id])));
/** The category a trade's jobs list under, or the first category for a trade no row names (JW-WORDS refuses that in data). */
export const workCategoryOf = (trade) => BY_TRADE.get(trade) || WORK_CATEGORIES[0].id;
