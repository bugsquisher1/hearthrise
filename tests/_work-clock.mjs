// ════════════════════════════════════════════════════════════════════════
// tests/_work-clock.mjs — THE RETIRED DAILY LIMIT ON TOWN WORK, AS A TEST FIXTURE (claude/project-thread-xag211, 2027-01-02).
//
// The day of 8 hours of town work (10 with Premium) and the four blocks that bought more left the game on 2027-01-01 (Tyler: "Remove
// it"; 4110 to 4112). What ships is a clock no day can spend (src/data/work-day.js, 48 h) and no `work` row to buy.
//
// THE MACHINERY STAYS INERT until its own retirement: src/core/work-day.js, hr_work_*, the `work_cap` refusal and hr_time_*'s work
// branch. While it is in the tree a settle still reads it, so its tests drive it with the last rows the game held (1059, 1930), planted
// in a REPLAYED test database, never production. What players have is tests/trade-jobs.mjs TJ-NO-LIMIT and tests/work-blocks.mjs WB-GONE.
// ════════════════════════════════════════════════════════════════════════

/** The retired day, in minutes. */
export const OLD_DAY = Object.freeze({ freeMin: 480, premiumExtraMin: 120 });

/** The old day and the block that bought more of it, back in a replayed database. Idempotent. */
export async function plantWorkClock(db) {
  await db.query('update public.hr_work_day set free_min = $1, premium_extra_min = $2', [OLD_DAY.freeMin, OLD_DAY.premiumExtraMin]);
  await db.query(`insert into public.hr_time_blocks (kind, block_min, per_day, growth_num, growth_den, price_hour_pm, earns_pm, lead_min)
    values ('work', 120, 4, 3, 2, 500, 375, 10) on conflict (kind) do nothing`);
}
