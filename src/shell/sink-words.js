// ════════════════════════════════════════════════════════════════════════
// src/shell/sink-words.js — WHAT A REFUSED GOLD SINK MEANS, WITH THE SERVER'S OWN NUMBERS.
//
// PURE. The server's refusal (2027-02-27-town-shows.sql, -town-crier.sql, 2027-03-04-town-works.sql) carries the numbers; these are the designer's sentences around them
// (priority board, "2026-11-04 Gold sinks"). A code with no number to say reads from src/data/refusal-words.js. src/shell/intent-words.js is the only caller.
// ════════════════════════════════════════════════════════════════════════
import { whole, dayLeft } from '../render/format.js';
import { TOWN_WORKS } from '../data/town-works.js';
import { t } from '../render/player-text.js';

const num = (v) => Number.isInteger(v);
const SHOW_NOUN = Object.freeze({ town_powder: t('town.noun_powders'), town_round: t('town.noun_rounds') });

/**
 * The sentence for a refused sink, or null when it isn't one or has nothing of its own to say.
 * @param {{error?: string, verb?: string, perDay?: number|null, waitS?: number|null, bookedS?: number|null, n?: number|null, max?: number|null, need?: number|null, level?: number|null, price?: number|null, project?: string, left?: number|null, min?: number|null}} r
 * @param {string|null} heroName
 * @param {number|null} [nowMs]  the server's clock, for how long until its day's limits reset
 */
export function sinkRefusal(r, heroName, nowMs) {
  if (!r || typeof r.verb !== 'string') return null;
  if (r.verb === 'town_powder' || r.verb === 'town_round') {
    /* LABELS, like the table's own rows (Tyler 2026-11-14): "Daily limit: 5 powders per account" */
    if (r.error === 'show_limit' && num(r.perDay)) return t('shell.daily_limit_per_account_resets_at', { perDay: r.perDay, shownoun: SHOW_NOUN[r.verb], left: dayLeft(nowMs) });
    if (r.error === 'show_busy' && r.verb === 'town_powder' && num(r.bookedS)) {
      const n = Math.max(1, Math.ceil(r.bookedS / 60));
      return t('shell.hearth_powders_booked_for_min_not', { n });
    }
    if (r.error === 'show_busy' && r.verb === 'town_round' && num(r.waitS)) return t('shell.round_in_progress_not_charged_retry_in', { x: Math.max(1, r.waitS) });
  }
  if (r.verb === 'crier') {
    if (r.error === 'crier_level' && num(r.need) && num(r.level)) return t('shell.requires_level_level', { need: r.need, heroName: heroName || t('shell.this_hero_2'), level: r.level });
    if (r.error === 'crier_long' && num(r.n)) return t('shell.max_letters_yours', { max: num(r.max) ? r.max : 120, n: r.n });
    if (r.error === 'crier_limit' && num(r.perDay)) return t('shell.daily_limit_crier_lines_per_account', { perDay: r.perDay, left: dayLeft(nowMs) });
    if (r.error === 'crier_busy' && num(r.waitS)) return t('shell.crier_busy_not_charged_retry_in_s', { x: Math.max(1, r.waitS) });
  }
  if (r.verb === 'town_works') {
    const name = (TOWN_WORKS[r.project] && TOWN_WORKS[r.project].name) || t('shell.the_works');
    if (r.error === 'works_limit' && num(r.perDay)) return t('shell.daily_limit_gp_given_per_account', { perDay: whole(r.perDay), left: dayLeft(nowMs) });
    if (r.error === 'works_over' && num(r.left)) return t('shell.max_today_gp_more', { left: whole(r.left) });
    if (r.error === 'works_short' && num(r.left)) return t('shell.needs_only_gp_more', { name, left: whole(r.left) });
    if (r.error === 'works_small' && num(r.min)) return t('shell.minimum_gift_gp', { min: whole(r.min) });
    if (r.error === 'works_done') return t('shell.finished_nothing_else_to_build', { name });
  }
  if (r.error === 'quote_changed' && num(r.price)) return t('shell.price_now_gp_not_charged', { price: whole(r.price) });
  return null;
}
