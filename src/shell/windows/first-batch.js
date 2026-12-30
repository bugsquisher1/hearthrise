// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/first-batch.js — THE TUTORIAL'S MEAL IS ONE SMALL BATCH (reviewed 2026-12-29: Work opened on everything the bag could cook, eight
// minutes of it, and the next step but one asked to stop it). While A Hot Meal is the step, cooking opens on FIRST_BATCH; Max stays one press away.
//
//   mealNow(cs)                         is that the step now
//   firstPick(cs, rows)                 the row the list opens on
//   firstBatch(account, cs, rows, per, done) today's Work counts tries (`per` goods each): its cooking rows ask the server's quote for as few as make that many
// ════════════════════════════════════════════════════════════════════════
import { questsOf } from '../../session/quest-sections.js';
import { pickCount, rowQuoteOf } from '../../session/job-quotes.js';

export const FIRST_BATCH = 20;
/** The tutorial's meal on a computer: Cooked Shrimp, which a new hero's Action Bar holds. The Roast Rat it made before is on nobody's bar, so nobody ate it (played 2026-12-30). */
export const FIRST_MEAL = 'meal_b0';
const ASKED = new WeakMap();

export function mealNow(cs) {
  const quests = questsOf(cs), q = quests && quests.step ? quests.open[0] : null;
  return !!q && q.id === 'meal' && !q.done;
}

/** The job Work's Cooking opens on: the Gnawler's rat meat (seconds) while that is the step, else the list's first. A try of shrimp is four minutes on today's Work,
    and the tutorial's last step then waited for the cook (reviewed 2026-12-29, round 10). */
export const firstPick = (cs, rows) => (mealNow(cs) && rows.find((r) => r.id === 'rat_roast_b0' && r.quote && r.quote.ok)) || rows[0] || null;

export function firstBatch(account, cs, rows, per, done) {
  if (!mealNow(cs)) return;
  const asked = ASKED.get(cs) || new Set();
  ASKED.set(cs, asked);
  for (const r of rows) {
    const n = Math.ceil(FIRST_BATCH / per(r.id));
    if (r.trade !== 'cooking' || asked.has(r.id) || !(rowQuoteOf(cs, r).whole > n)) continue;
    asked.add(r.id);
    pickCount(account, cs, r.id, n, done);
  }
}
