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
import { partyMembershipOf } from '../session/party-sections.js';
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

/* the ends with a row of their own, `ended_*` */
const ENDS = ['gold_out', 'hours', 'target_level', 'gold_reserve', 'left'];

/** Why the last session ended, as a label ("Training ended (no gold for the next hour)"), or '' when there is none. Never a hunt's words: any other
    end (a quiet stretch, the server's stop) reads "Training ended". */
export function endedWords(last) {
  if (!last) return '';
  /* `hours` with no number sent is the Duration the player picked (there is no longest run since Tyler 2026-12-21) */
  const hours = last.hours || TRAINING_RULES.maxHours, reason = !ENDS.includes(last.reason) ? 'other' : last.reason === 'hours' && !hours ? 'duration' : last.reason;
  return t('training.ended_' + reason, { hours });
}

/**
 * THE YARD IS THE REASON, NOT A HUNT (post-140 audit C7: while a hero trained, Equip upgrades said "Leave the hunt to put these on.", the
 * chest's Use "Not available while hunting", Dispatch loot "works in town"). A training session IS a hunt session on a training ground
 * (src/data/training.js), and the server refuses every town-only press during it as it does in a hunt (hr_hunt_lock's open session: equip,
 * the chest, Storage, Dispatch loot, another hunt's Enter), so the control stays off; what it says is the training, whose press is Stop.
 * `huntWords` while the hero's open session is a hunt (or none), the training row `key` (its values `o`) while it trains. Pure over the server's `hunt`.
 */
export function busyWords(cs, huntWords, key = 'training.busy', o = undefined) {
  const h = huntOf(cs);
  return h && !h.ended && trainedBy(h.huntId) ? t(key, o) : huntWords;
}

/** Does this hero train now, as the server's open session says? Pure. */
export function trainsNow(cs) {
  const h = huntOf(cs);
  return !!h && !h.ended && !!trainedBy(h.huntId);
}

/** The seats of `cs`'s party whose own hero trains now (`selfSeat` alone while it is in none). The server says a seat at the yard as in town, and a lone
    hero there as out hunting, so each own seat is read off its own hero. Another player's is not said. Pure. */
export function trainingSeats(account, cs, selfSeat) {
  const p = partyMembershipOf(cs);
  if (!p) return new Set(trainsNow(cs) ? [selfSeat] : []);
  const own = account && typeof account.characters === 'function' ? account.characters() : [cs];
  return new Set(own.filter(trainsNow).map(partyMembershipOf).filter((q) => q && q.id === p.id).map((q) => q.me));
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
