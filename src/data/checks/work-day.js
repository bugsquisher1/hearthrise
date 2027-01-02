// src/data/checks/work-day.js: the row checks of src/data/work-day.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { WORK_DAY, TRADE_CATS, WORK_KINDS } from '../work-day.js';

/** Every problem with the table (the shipped one by default), as strings. Empty = valid. */
export function validate(day = WORK_DAY, cats = TRADE_CATS, kinds = WORK_KINDS) {
  const out = [];
  for (const k of ['freeMin', 'premiumExtraMin']) {
    if (!Number.isInteger(day[k]) || day[k] < 0) out.push(k + ' must be a whole number of minutes, got ' + day[k]);
  }
  /* no daily limit (Tyler 2027-01-01): a whole day of work and a whole day of Carry Overs stay under it, so nobody meets it */
  if (!(day.freeMin >= 2880)) out.push('freeMin ' + day.freeMin + ' could stop a hero working round the clock');
  /* one job still ends: at most three days of it are ordered, paid for and held at once */
  if (day.freeMin > 4320) out.push('freeMin ' + day.freeMin + ' lets one job run past three days');
  if (day.premiumExtraMin !== 0) out.push('premiumExtraMin: Premium sells no town work');
  if (!cats.length || cats.some((c) => !/^[a-z]{1,16}$/.test(c))) out.push('a trade category is not a lower-case word');
  if (cats.includes('combat')) out.push('combat skills are each hero\'s own, never a company trade');
  if (!kinds.length || kinds.some((c) => !/^[a-z]{1,16}$/.test(c))) out.push('a work kind is not a lower-case word');
  if (kinds.includes('combat')) out.push('a hunt is not town work');
  return out;
}
