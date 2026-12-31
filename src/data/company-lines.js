// ════════════════════════════════════════════════════════════════════════
// src/data/company-lines.js — THE COMPANY PLAN'S STANDING LINES AND THE VALUES EACH TAKES (1051-company-start.sql hr_company_line_set).
//
// One home for the line catalogue: src/session/carry-on-intents.js setCompanyLine checks a press against it and src/core/plan-code.js
// checks a pasted share code against it. The server holds its own copy in hr_company_line_set and refuses anything else (bad_line);
// tests/keep-going.mjs KG-LINES holds the two copies equal.
// The Gold Reserve is a line too (4000-account-gold-reserve.sql): any whole number of gold within GOLD_FLOOR, so it is lineTakes' and no list.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { GOLD_FLOOR } from './hunt-sessions.js';

export const COMPANY_LINES = Object.freeze({
  wear_upgrades: Object.freeze(['on', 'off']),
  if_one_falls: Object.freeze(['hunt_on', 'all_home']),
  /* KEEP GOING (Tyler 2026-12-07; src/data/keep-going.js): off for a new account; the Carry on press given in advance */
  keep_going: Object.freeze(['on', 'off']),
});

/** Does the line take this value (a string, as the call sends it)? */
export function lineTakes(line, value) {
  if (line === 'gold_reserve') return typeof value === 'string' && /^(0|[1-9][0-9]{0,8})$/.test(value) && Number(value) >= GOLD_FLOOR.min && Number(value) <= GOLD_FLOOR.max;
  return Object.hasOwn(COMPANY_LINES, line) && COMPANY_LINES[line].includes(value);
}
