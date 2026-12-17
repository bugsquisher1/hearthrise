// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/bury.js — A STACK BURNED IN THE GREAT HEARTH, AND A RAW FOOD'S WAY TO ITS JOB.
// (The `bury*` names are this module's word for "spend a stack at the Hearth"; they predate the Hearth and name no rite.)
//
// THE FUEL RUNS ARE GONE (lane/cloud-retire-flame-skill, 2026-12-05; 09-crafting 4.13 row 3, 4.17): the old Inner Flame skill and the
// Great Hearth's `fuel_<item>` runs that trained it retired together, so the bag offers no "Burn all" on Bones. Remains feed a
// company's flame by its stoke rule and the Hearth panel's Burn (src/data/inner-flame.js). A NAMED fuel still burns alone, by its own
// call (namedBlock / burnNamed below, src/session/hearth-intents.js).
//
// COOK IS A JOB (09 4.17: no bench). A raw food a Cooking job takes (bag-model.js cookOf, from the job recipes) offers Cook, a link to
// that job's row in the Work window's Jobs list (src/shell/windows/work-jobs.js); the job's quote, fee and hours are the server's there.
// Every number here is the server's envelope; nothing here moves one.
// ════════════════════════════════════════════════════════════════════════
import { hoursWords } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { itemName } from '../../widgets/bits.js';
import { cookOf, namedFuelOf } from '../../bag-model.js';
import { targetOf } from '../../goto.js';
import { heldOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { townActivityWords } from '../../../session/party-sections.js';
import { burnNamedFuel } from '../../../session/hearth-intents.js';
import { busyWords } from '../../training-words.js';
import { openJobOf } from '../../../session/trade-sections.js';
import { serverNowOf } from '../../../session/hunt-sections.js';

/** Where the bag's Cook takes a raw food: its Cooking job's row in the Work window's Jobs list (goto.js), or null when no job cooks it. */
export function cookTarget(id) {
  const j = cookOf(id);
  return j ? targetOf({ kind: 'job', job: j.id }) : null;
}

/** Stop: ONE set_activity idle (a training session the server holds, a resumed one the player never started here); the engine settles first. */
export function stopBury(cs, sc, send) {
  return send(() => cs.edgeIntent('set_activity', { activity: { kind: 'idle' } }), t('work.job_stopping'), () => t('work.job_stopped'));
}

/* ── A NAMED FUEL (src/data/hearth.js NAMED_FUELS): it burns alone, by one call the server decides whole ── */

/** Why the named fuel `id` cannot be burnt now (plain words), or '' when it can. Every number is the server's. */
export function namedBlock(cs, id) {
  const f = namedFuelOf(id);
  if (!f) return '';
  const h = huntOf(cs);
  if (h && !h.ended) return busyWords(cs, t('satchel.great_hearth_is_in_town'));
  if (!(heldOf(cs)[id] > 0)) return t('satchel.no_in_bag', { item: itemName(id) });
  /* (no Inner Flame Level is asked: the old skill's gate retired, 1155-retire-old-flame-regen.sql) */
  return '';
}

/**
 * Burn ONE named fuel (src/session/hearth-intents.js): the server's yes walks the hero to the fire and the square takes
 * its colour. `send(fn, busy, done)` is the window's runIntent; the line says what the server did (the company flame's rise
 * while it is lit, its own words on the Hearth panel).
 */
export function burnNamed(account, cs, id, send) {
  /* a refusal reads through intent-words.js refusalText (the verb's own words, the server's numbers) */
  return send(() => burnNamedFuel(account, cs, id), t('satchel.fueling_the_great_hearth'),
    (r) => (r.burstMpts > 0 ? t('bag.fuel_burned_flame') : t('bag.fuel_burned')));
}

/**
 * The line under the bag, or '' when the hero is free: the job it works, whose Stop and Collect are its row's (jobLinkOf), or any other
 * town activity the server holds (a training session: a resumed one the player never started here) with its Stop, so nothing runs
 * unseen (live v0.2.11).
 */
export function buryLine(cs) {
  const job = openJobOf(cs);
  const now = job ? serverNowOf(cs) : null;
  if (job) {
    return job.due || (Number.isFinite(now) && now >= job.endsAt) ? t('work.doing_due', { name: job.name })
      : t('work.doing', { name: job.name }) + (Number.isFinite(now) ? ' · ' + t('work.away_job_left', { left: hoursWords(job.endsAt - now) }) : '');
  }
  const s = cs && typeof cs.read === 'function' ? cs.read('state') : null;
  const words = townActivityWords(s);
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : '';
}

/** The running job's row in the Work window (its Stop and Collect are there), for the line's press in place of Stop; null with none. */
export function jobLinkOf(cs) {
  const job = openJobOf(cs);
  return job ? targetOf({ kind: 'job', job: job.recipe }) : null;
}
