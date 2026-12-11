// ════════════════════════════════════════════════════════════════════════
// src/shell/cook-next.js — RAW FOOD A JOB WOULD COOK, WHILE THE BAR BUYS THE STORE'S (critic audit 2026-12-11 P1-2: the starting Cooked
// Shrimp ran out, the bar bought Salted Shrimp all night, and 292 Raw Shrimp sat in the bag one 8-minute Cook job away; nothing said so).
//
//   cookNextOf(cs)   { job, raw, n, store } or null: no food of the hero's own on the bar (the bar buys `store`, the store food it names),
//                    no own food idle beside it (the food socket's "put it on the bar" says that one), and the bag plus what a job draws on
//                    (item-sections.js heldOf, the server's `skill_inputs`) holds `n` of `raw`, at least one try of the cooking job `job`.
//                    The job is read off the catalogue (src/core/trades.js jobRecipes: the cooking rows whose good is a food), so a new
//                    fish and its Cook row link themselves. Several: the raw the hero holds most of.
//   cookLink(next)   its press for a line of words and links (goto.js patchParts): "Cook 292 Raw Shrimp", opening Work on that job
// Display only: every count is the server's last envelope; the Work window quotes and starts the job, and the server prices it.
// ════════════════════════════════════════════════════════════════════════
import { jobRecipes } from '../core/trades.js';
import { CONSUMABLES } from '../data/consumables.js';
import { huntBagOf, settingsOf } from '../session/hunt-sections.js';
import { bankOf, carriedOf, heldOf } from '../session/item-sections.js';
import { foodOf, foodStockOf, storeFoodOf } from './widgets/vitals-hub.js';
import { targetOf } from './goto.js';
import { itemNameFor } from './widgets/bits.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';

let COOKS = null;
/* the cooking jobs that turn one raw good into a food the hero eats: { id, raw, per } (per: the raw one try takes) */
const cooks = () => COOKS || (COOKS = jobRecipes().filter((r) => r.trade === 'cooking' && CONSUMABLES[r.face] && CONSUMABLES[r.face].kind === 'food'
  && CONSUMABLES[r.face].source === 'own' && Object.keys(r.inputs).length === 1).map((r) => ({ id: r.id, raw: Object.keys(r.inputs)[0], per: r.inputs[Object.keys(r.inputs)[0]] })));

/** The raw food a Cook job would turn into the hero's own, while the bar buys the store's; null otherwise. Pure over the record. */
export function cookNextOf(cs) {
  const set = settingsOf(cs), store = storeFoodOf(set);
  if (!store) return null;
  /* the server's last counts, never the HUD's prediction (hunt-view-core HUD-3: only the HUD widgets read it) */
  const food = foodOf(huntBagOf(cs) ? carriedOf(cs) : foodStockOf(carriedOf(cs), bankOf(cs), set), set);
  if (food.n > 0 || food.idle) return null;
  const held = heldOf(cs);
  let best = null;
  for (const c of cooks()) {
    const n = held[c.raw] || 0;
    if (n >= c.per && (!best || n > best.n)) best = { job: c.id, raw: c.raw, n, store: store.id };
  }
  return best;
}

/** The press: "Cook 292 Raw Shrimp", a link to Work on the job (goto.js). */
export const cookLink = (next) => ({ words: t('hud.food_cook', { n: whole(next.n), item: itemNameFor(next.raw, next.n) }), target: targetOf({ kind: 'job', job: next.job }) });
