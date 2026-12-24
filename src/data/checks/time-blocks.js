// src/data/checks/time-blocks.js: the row checks of src/data/time-blocks.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { TIME_BLOCKS, RULED, SOLD_KINDS, STANDING_KINDS, STANDING, EARNS_PM } from '../time-blocks.js';

/** Every problem with the table (the shipped one by default), as strings. Empty = valid. */
export function validate(table = TIME_BLOCKS) {
  const out = [];
  for (const [kind, R] of Object.entries(table)) {
    if (!/^[a-z]{1,16}$/.test(kind)) out.push(kind + ': a kind is a lower-case word');
    if (!SOLD_KINDS.includes(kind)) out.push(kind + ': no branch of hr_time_buy sells this kind (it would be refused bad_kind)');
    for (const k of ['blockMin', 'perDay', 'growthNum', 'growthDen', 'priceHourPm']) {
      if (!Number.isInteger(R[k]) || R[k] <= 0) out.push(kind + '.' + k + ' must be a positive integer, got ' + R[k]);
    }
    if (R.growthNum < R.growthDen) out.push(kind + ': a later block never costs less than the one before it');
    /* bought time never prints gold: a block hour costs more than the most an hour of its kind earns back (04 section 11) */
    const earns = Object.prototype.hasOwnProperty.call(EARNS_PM, kind) ? EARNS_PM[kind] : null;
    if (!Number.isInteger(earns) || earns <= 0) out.push(kind + ': no EARNS_PM row says what its hour earns back');
    else if (Number.isInteger(R.priceHourPm) && R.priceHourPm <= earns) {
      out.push(kind + '.priceHourPm ' + R.priceHourPm + ' would sell an hour for no more than it earns back (' + earns + ')');
    }
    const ruled = RULED[kind];
    if (!ruled) out.push(kind + ': no RULED row (its block, cap and growth are Tyler\'s)');
    else for (const [k, v] of Object.entries(ruled)) if (R[k] !== v) out.push(kind + '.' + k + ' is ruled at ' + v + ' (Tyler 2026-11-22), got ' + R[k]);
  }
  for (const k of STANDING_KINDS) {
    if (!Object.prototype.hasOwnProperty.call(table, k)) out.push(k + ': a standing kind with no row');
    const lead = STANDING.leadMin[k];
    if (!Number.isInteger(lead) || lead < 1) out.push(k + ': the standing rule\'s lead must be a whole number of minutes, got ' + lead);
    /* hunting buys when the pool is under the lead: a lead past one block would buy into a full pool (stamina_full) */
    else if (table[k] && lead > table[k].blockMin) out.push(k + ': a lead of ' + lead + ' min is past one block (' + table[k].blockMin + ' min)');
  }
  if (!(Number.isFinite(STANDING.reserveHours) && STANDING.reserveHours >= 0)) out.push('STANDING.reserveHours must be hours of wage, 0 or more');
  if (!(Number.isFinite(STANDING.offerDays) && STANDING.offerDays > 0)) out.push('STANDING.offerDays must be days of pay, more than 0');
  if (!STANDING_KINDS.includes(STANDING.offerKind)) out.push('STANDING.offerKind ' + STANDING.offerKind + ' has no standing rule');
  const per = table[STANDING.offerKind] ? table[STANDING.offerKind].perDay : 0;
  if (!STANDING.offerChoices.length || STANDING.offerChoices.some((n) => !Number.isInteger(n) || n < 1 || n > per)) {
    out.push('STANDING.offerChoices must be block counts from 1 to the kind\'s cap (' + per + ')');
  }
  return out;
}
