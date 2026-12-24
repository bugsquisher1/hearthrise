// ════════════════════════════════════════════════════════════════════════
// src/data/work-day.js — THE COMPANY'S TRADES AND EACH HERO'S WORK DAY (FB-10 slice 1; Tyler's rulings of 2026-11-22,
//   CR-Q1 a and CR-Q3 b; 09-crafting.md sections 2.6 and 5.3; 02-architecture.md package 5).
//
// Tyler 2026-11-22: "Trade Levels are owned by the company, not by each hero" (CR-Q1 a). "Each hero's town work has a
// daily cap, longer with Premium" (CR-Q3 b). More town work is bought in 2 h blocks, x1.5 each, at most 4 a day: the row is
// src/data/time-blocks.js TIME_BLOCKS.work, sold by hr_time_buy and bought by a hero's standing rule (1071-work-blocks.sql),
// and the cap counts it (src/core/work-day.js `extraMs`).
//
// TRADES     a skill is a company trade when its catalogue category is one of TRADE_CATS (src/data/skills.js `cat`):
//            Woodcutting, Mining, Fishing, Farming, Cooking, Crafting, Smithing and Runecrafting today. One XP total for
//            the account (supabase company_trades); every hero reads it. Combat skills stay each hero's own.
// THE DAY    a hero's town work (a pointer of a WORK_KINDS kind: a gathering job or a bench run) is capped each server
//            (UTC) day at freeMin, or freeMin + premiumExtraMin with Premium. The hero stops when the day's work runs
//            out and waits in town; the next UTC day opens a fresh cap. Time a hero is not working costs nothing.
//
// THE NUMBERS ARE LEVERS (tools/balance-program/levers/gear-economy.mjs econ.work-day, econ.work-premium): 09 section 4.7
// `workDay` 8 h (search 6 to 12) and `premiumWorkExtra` 2 h (1 to 2, at most a quarter of the day). The server reads them
// from the generated catalogue hr_work_day (tools/gen-work-day.mjs); nothing types them twice.
//
// PURE ESM. Data only (the rule is src/core/work-day.js).
// ════════════════════════════════════════════════════════════════════════

export const WORK_DAY = Object.freeze({
  /* LEVER (09 `workDay`): minutes of town work a hero may do each UTC day. */
  freeMin: 480,
  /* LEVER (09 `premiumWorkExtra`): minutes Premium adds to that day. */
  premiumExtraMin: 120,
});

/* The skill categories that are company trades (src/data/skills.js `cat`). */
export const TRADE_CATS = Object.freeze(['gather', 'artisan']);

/* The pointer kinds that are town work (player_state.active_kind): a gathering job and a bench run. */
export const WORK_KINDS = Object.freeze(['gather', 'artisan']);
