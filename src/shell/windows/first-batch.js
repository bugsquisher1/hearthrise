// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/first-batch.js — THE TUTORIAL'S MEAL IS ONE SMALL BATCH (reviewed 2026-12-29: Work opened on everything the bag could cook, eight
// minutes of it, and the next step but one asked to stop it). While A Hot Meal is the step, cooking opens on FIRST_BATCH; Max stays one press away.
//
//   mealNow(cs)                         is that the step now
//   cookOf(cs, all)                     the hero of `all` who holds its shrimp, where `cs` has none
//   firstPick(cs, rows)                 the row the list opens on
//   firstBatch(account, cs, rows, per, done, led) today's Work counts tries (`per` goods each): its cooking rows ask the server's quote for as few as make that many;
//                                       with a Work quest followed (`led`, its id) that quest's own job asks for what the quest does
// ════════════════════════════════════════════════════════════════════════
import { bagOf, bankOf } from '../../session/item-sections.js';
import { questsOf } from '../../session/quest-sections.js';
import { pickAmount, pickCount, rowOrderOf, rowQuoteOf } from '../../session/job-quotes.js';

export const FIRST_BATCH = 20;
/** The tutorial's meal: Cooked Shrimp, which a new hero's Action Bar holds. The Roast Rat it made before is on nobody's bar, so nobody ate it (played 2026-12-30). */
export const FIRST_MEAL = 'meal_b0';
const ASKED = new WeakMap();

export function mealNow(cs) {
  const quests = questsOf(cs), q = quests && quests.step ? quests.open[0] : null;
  return !!q && q.id === 'meal' && !q.done;
}

/* what the meal is made of: the shrimp the tutorial gives one hero */
const RAW = 'shrimp', holds = (cs) => (bagOf(cs) || []).concat(bankOf(cs) || []).some((r) => r.id === RAW && r.qty >= FIRST_BATCH);
/** The hero who holds the meal's shrimp where `cs` has none, or null: Work opens on them (reviewed 2026-12-31: with another hero on screen it said "Not enough Raw Shrimp to start"). */
export const cookOf = (cs, all) => (mealNow(cs) && !holds(cs) ? all.find((p) => p !== cs && holds(p)) || null : null);

/** The job Work's Cooking opens on: the tutorial's meal while that is the step, on a phone too (its Roast Rat was on nobody's Action Bar), else the list's first. */
export const firstPick = (cs, rows) => (mealNow(cs) && rows.find((r) => r.id === FIRST_MEAL && (!r.quote || r.quote.ok))) || rows[0] || null;

/* what a Work quest followed from the Tasks list asks for: its job and how many of it */
const LED = Object.freeze({ fish: ['fish_b0', 100], cook: ['meal_b0', 100], mine: ['rune_stone_b0', 100], craft: ['cut_stone_b0', 100] });

export function firstBatch(account, cs, rows, per, done, led = null) {
  const meal = mealNow(cs), want = !meal && led && Object.hasOwn(LED, led) ? LED[led] : null;
  if (!meal && !want) return;
  const asked = ASKED.get(cs) || new Set();
  ASKED.set(cs, asked);
  for (const r of rows) {
    /* the meal is less than one batch, so it is asked for by amount; asked again once the hero's record moves on, which drops the pick */
    const o = meal && r.id === FIRST_MEAL ? rowOrderOf(cs, r) : null;
    if (o && o.whole && o.whole.ok && o.whole.max > FIRST_BATCH) {
      const at = 'meal ' + (cs.record && cs.record.version);
      if (!o.picked && !asked.has(at)) { asked.add(at); pickAmount(account, cs, r.id, FIRST_BATCH, done); }
      continue;
    }
    const n = Math.ceil((want ? want[1] : FIRST_BATCH) / per(r.id)), key = (want ? led : 'meal') + ' ' + r.id;
    if ((want ? r.id !== want[0] : r.trade !== 'cooking') || asked.has(key) || !(rowQuoteOf(cs, r).whole > n)) continue;
    asked.add(key);
    pickCount(account, cs, r.id, n, done);
  }
}
