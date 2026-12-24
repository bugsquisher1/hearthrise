// src/data/checks/work-day.js: the row checks of src/data/work-day.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { TIME_BLOCKS } from '../time-blocks.js';
import { WORK_DAY, TRADE_CATS, WORK_KINDS } from '../work-day.js';

/** Every problem with the table (the shipped one by default), as strings. Empty = valid. */
export function validate(day = WORK_DAY, cats = TRADE_CATS, kinds = WORK_KINDS) {
  const out = [];
  for (const k of ['freeMin', 'premiumExtraMin']) {
    if (!Number.isInteger(day[k]) || day[k] < 0) out.push(k + ' must be a whole number of minutes, got ' + day[k]);
  }
  if (!(day.freeMin >= 60)) out.push('freeMin is under an hour');
  /* 09 section 5.3: Premium's extra never more than a quarter of the free day */
  if (day.premiumExtraMin * 4 > day.freeMin) out.push('premiumExtraMin is more than a quarter of freeMin');
  /* the longest day (Premium and every block) stays under 24 h: src/core/work-day.js crosses at most one midnight a stop */
  /* a bought work block (src/data/time-blocks.js TIME_BLOCKS.work: Tyler's 2 h, at most 4 a day) */
  const W = TIME_BLOCKS.work;
  const longest = day.freeMin + day.premiumExtraMin + W.blockMin * W.perDay;
  if (!(longest < 1440)) out.push('the longest work day (' + longest + ' min) is not under 24h');
  if (!cats.length || cats.some((c) => !/^[a-z]{1,16}$/.test(c))) out.push('a trade category is not a lower-case word');
  if (cats.includes('combat')) out.push('combat skills are each hero\'s own, never a company trade');
  if (!kinds.length || kinds.some((c) => !/^[a-z]{1,16}$/.test(c))) out.push('a work kind is not a lower-case word');
  if (kinds.includes('combat')) out.push('a hunt is not town work');
  return out;
}
