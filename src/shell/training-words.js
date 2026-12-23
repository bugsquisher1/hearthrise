// ════════════════════════════════════════════════════════════════════════
// src/shell/training-words.js — COMBAT TRAINING'S LABELS, WITH THE SERVER'S OWN NUMBERS.
//
// PURE. Every line is a row of src/data/text/training.js; this fills it from the `training` section
// (src/session/training-sections.js) or a refusal's figures (src/session/training-intents.js). A refusal with no
// number reads from src/data/refusal-words.js; src/shell/intent-words.js refusalText asks here first.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { whole, gold } from '../render/format.js';
import { SKILLS_DEF } from '../data/skills.js';
import { TRAINING_RULES, trainingOf as trainedBy } from '../data/training.js';
import { huntOf } from '../session/hunt-sections.js';

const MINUTE = 60000;
const num = (v) => Number.isSafeInteger(v);

/** A skill's player name ("Defense"); an id the catalogue doesn't know reads as itself. */
export const skillWord = (id) => (SKILLS_DEF[id] && SKILLS_DEF[id].name) || String(id);

/** "3 hours 20 minutes", "1 hour", "45 minutes", "less than a minute": a span, to the minute (rounded down). */
export function timeWords(ms) {
  const m = Math.floor(Math.max(0, Number(ms) || 0) / MINUTE);
  if (m < 1) return t('training.time_under_minute');
  const h = Math.floor(m / 60), r = m % 60;
  const hours = h ? t('training.time_hours', { count: h }) : '', minutes = r ? t('training.time_minutes', { count: r }) : '';
  return h && r ? t('training.time_both', { hours, minutes }) : hours || minutes;
}

/** Why the last session ended, as a label ("Training ended (no gold for the next hour)"), or '' when there is none. Never a hunt's words: any other
    end (a quiet stretch, the server's stop) reads "Training ended". */
export function endedWords(last) {
  if (!last) return '';
  if (last.reason === 'gold_out') return t('training.ended_gold_out');
  if (last.reason === 'gold_reserve') return t('training.ended_gold_reserve');
  /* a session that reached a longest run; there is none now (Tyler 2026-12-21), so an older one reads as plainly ended */
  if (last.reason === 'hours' && TRAINING_RULES.maxHours) return t('training.ended_hours', { hours: TRAINING_RULES.maxHours });
  if (last.reason === 'left') return t('training.ended_left');
  return t('training.ended_other');
}

/**
 * THE YARD IS THE REASON, NOT A HUNT (post-140 audit C7: while a hero trained, Equip upgrades said "Leave the hunt to put these on.", the
 * chest's Use "Not available while hunting", Dispatch loot "works in town"). A training session IS a hunt session on a training ground
 * (src/data/training.js), and the server refuses every town-only press during it as it does in a hunt (hr_hunt_lock's open session: equip,
 * the chest, Storage, Dispatch loot, another hunt's Enter), so the control stays off; what it says is the training, whose press is Stop.
 * `huntWords` while the hero's open session is a hunt (or none), the training row `key` while it trains. Pure over the server's `hunt`.
 */
export function busyWords(cs, huntWords, key = 'training.busy') {
  const h = huntOf(cs);
  return h && !h.ended && trainedBy(h.huntId) ? t(key) : huntWords;
}

/** Does this hero train now, as the server's open session says? Pure. */
export function trainsNow(cs) {
  const h = huntOf(cs);
  return !!h && !h.ended && !!trainedBy(h.huntId);
}

/** A training refusal that carries the server's numbers, as a label, or null (the shared table then says it). */
export function trainingRefusal(r) {
  if (r && (r.verb === 'training_gear_buy' || r.verb === 'training_gear_open' || r.verb === 'training_gear_switch')) return gearRefusal(r);
  if (!r || (r.verb !== 'training_start' && r.verb !== 'house_dummy')) return null;
  if (r.error === 'insufficient_gold' && num(r.fee) && num(r.purse)) return t('training.short_gold', { fee: whole(r.fee), purse: whole(r.purse) });
  if (r.error === 'insufficient_gold' && num(r.price) && num(r.purse)) return t('training.dummy_short', { price: whole(r.price), purse: gold(r.purse) });
  if (r.error === 'bad_stop' && ['hours', 'level', 'reserve'].includes(r.why) && num(r.min) && num(r.max)) return t('training.bad_' + r.why, { min: whole(r.min), max: whole(r.max) });
  if (r.error === 'dummy_busy' && r.busy) return t('training.dummy_busy', { who: r.busy });
  if (r.error === 'hunt_open') return t('training.hunting');
  if (r.error === 'in_party') return t('training.in_party');
  if (r.error === 'dummy_max') return t('training.dummy_all');
  return null;
}

/* The training items' refusals (2027-04-23-training-gear.sql), with the server's own numbers where it sends them. */
function gearRefusal(r) {
  if (r.error === 'insufficient_gold' && num(r.price) && num(r.purse)) return t('training.gear_short', { price: whole(r.price), purse: whole(r.purse) });
  if (r.error === 'buy_limit' && num(r.max)) return t('training.gear_limit', { max: r.max });
  if (r.error === 'still_open') return t('training.gear_still_open');
  if (r.error === 'none_held') return t('training.gear_none_held');
  if (r.error === 'feature_off' || r.error === 'not_for_sale') return t('training.gear_closed');
  return null;
}
