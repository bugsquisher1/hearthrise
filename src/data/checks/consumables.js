// src/data/checks/consumables.js: the row checks of src/data/consumables.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { HUNT_TUNING } from '../hunt-tuning.js';
import { CONSUMABLE_RULES, CONSUMABLE_KINDS, CONSUMABLES } from '../consumables.js';

/** Every problem with the table, as strings. Empty = valid. */
export function validate() {
  const out = [];
  const R = CONSUMABLE_RULES;
  for (const [k, v] of Object.entries(R)) if (!Number.isInteger(v) || v <= 0) out.push(k + ' must be a positive integer, got ' + v);
  if (R.instantPct > 100) out.push('instantPct is over 100');
  if (R.overTimeMs % R.overTimeTickMs !== 0) out.push('overTimeMs is not a whole number of ticks');
  for (const k of ['overTimeTickMs', 'laneMs']) {
    if (R[k] % HUNT_TUNING.stepMs !== 0) out.push(k + ' is not a whole number of ' + HUNT_TUNING.stepMs + ' ms sub-steps');
  }
  for (const k of ['drinkBelowPct', 'foodBelowPct']) if (R[k] > 100) out.push(k + ' is over 100');
  for (const r of Object.values(CONSUMABLES)) {
    if (!CONSUMABLE_KINDS[r.kind]) out.push(r.id + ': kind ' + r.kind + ' is neither food nor drink (no potions)');
    if (!Number.isInteger(r.amount) || r.amount <= 0) out.push(r.id + ': restores ' + r.amount + ', not a positive integer');
    if (r.source === 'store' ? !(Number.isInteger(r.price) && r.price > 0) : r.price !== 0) out.push(r.id + ': price ' + r.price + ' does not fit its source ' + r.source);
    const t = CONSUMABLES[r.twin];
    if (r.source === 'store' ? !(t && t.source === 'own' && t.kind === r.kind && t.amount > r.amount) : r.twin !== null) out.push(r.id + ': twin ' + r.twin + ' is not a stronger crafted ' + r.kind);
  }
  return out;
}
