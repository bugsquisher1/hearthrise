// ════════════════════════════════════════════════════════════════════════
// src/data/work-day.js — THE COMPANY'S TRADES AND THE LONGEST ONE TOWN JOB RUNS (Tyler 2026-11-22 CR-Q1 a; 2027-01-01).
//
// Tyler 2026-11-22: "Trade Levels are owned by the company, not by each hero" (CR-Q1 a). Tyler 2027-01-01: no daily limit on
// town work. A job runs until it is done or the player stops it, nothing counts it down and nothing sells more of it.
//
// TRADES     a skill is a company trade when its catalogue category is one of TRADE_CATS (src/data/skills.js `cat`):
//            Woodcutting, Mining, Fishing, Farming, Cooking, Crafting, Smithing and Runecrafting today. One XP total for
//            the account (supabase company_trades); every hero reads it. Combat skills stay each hero's own.
// THE FUSE   the server's clock for town work still takes a number of minutes a UTC day (src/core/work-day.js). A day has 1,440,
//            so at 2,880 no day's work can reach it, a Carry Over's hour included. All it does is end one job: nothing ordered
//            at once runs past two days after the midnight that follows its start, and a lined-up job starts after it. Premium
//            adds nothing. No screen shows it.
//
// The server reads these rows from the generated catalogue hr_work_day (tools/gen-work-day.mjs); nothing types them twice.
//
// PURE ESM. Data only (the rule is src/core/work-day.js).
// ════════════════════════════════════════════════════════════════════════

export const WORK_DAY = Object.freeze({
  /* Minutes of town work a UTC day may hold: two days' worth, so no hero meets it (THE FUSE above). */
  freeMin: 2880,
  /* Premium sells no town work (Tyler 2027-01-01). */
  premiumExtraMin: 0,
});

/* The skill categories that are company trades (src/data/skills.js `cat`). */
export const TRADE_CATS = Object.freeze(['gather', 'artisan']);

/* The pointer kinds that are town work (player_state.active_kind): a gathering job and a bench run. */
export const WORK_KINDS = Object.freeze(['gather', 'artisan']);
