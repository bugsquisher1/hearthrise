// ════════════════════════════════════════════════════════════════════════
// tests/_slots.mjs — HERO SLOTS FOR FIXTURES, SINCE AN ACCOUNT STARTS WITH ONE (Tyler 2026-11-09;
// supabase/migrations/2027-03-25-hero-slots-one.sql).
//
// Until that file every account owned slot 1 as a starter, so many fixtures made a second hero there
// unpaid. A fixture that needs more heroes now OWNS the slot the way a buyer does: the account-row flag
// `character_slot:<n>` hr_buy_hero_slot writes (hr_hero_slots_of clause 2). The purchase itself (price,
// ladder, journal) was graded by tests/hero-slots-one.mjs until all four slots were made free from the start (Tyler 2026-11-21,
// 1036-four-starter-slots.sql): at the chain end every slot is a starter and this flag is a no-op; it still owns the slot for a
// fixture that replays to a scope before 1036. The free slots are graded by tests/hero-slot-buy.mjs.
//
// asOldLadder(): an APPLIED file whose own self-check makes a second hero unpaid (it was written against
// the one-free-slot ladder) can only be re-applied over the chain that ladder stood in. A second-apply arm
// runs it with slot 1 a starter again and puts the row back after, so the arm still judges what it is for
// (the file re-applies byte for byte) and nothing of the ladder leaks past it.
// ════════════════════════════════════════════════════════════════════════

/**
 * Mark an account's recruit press as made, so a fixture may make heroes past slot 0 by hand: hr_create_hero asks for it
 * (supabase/migrations/1345-hero-slots-recruits.sql; graded by tests/prelaunch-server.mjs PS-HERO). Nothing on a scope before 1053,
 * whose press writes the mark (a mutant that stops at 1039 has no such grant_key).
 * @param {(sql: string) => Promise<unknown>} query  runs one statement
 */
export async function pressMade(query, uid) {
  if (!/^[0-9a-f-]{36}$/i.test(uid)) throw new Error('pressMade: not a user id: ' + uid);
  await query("do $m$ begin if to_regclass('public.hr_recruit_rules') is not null then "
    + `insert into public.account_kits (user_id, grant_key, slot, set_id) values ('${uid}', 'recruits', 0, null) on conflict do nothing; end if; end $m$`);
}

/**
 * Give an account hero slots 1..`upTo` as bought (the flag row, no gold moved). Its slot-0 hero must exist first
 * (player_progress references player_state). Its recruit press counts as made (pressMade).
 * @param {(sql: string, params?: unknown[]) => Promise<unknown>} query  runs one statement
 */
export async function ownHeroSlots(query, uid, upTo = 1) {
  await pressMade(query, uid);
  for (let n = 1; n <= upTo; n++) {
    await query("insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at) "
      + "values ($1, 0, 'flag', $2, 1, '', null, now()) on conflict do nothing", [uid, 'character_slot:' + n]);
  }
}

/**
 * Run `fn` with slot 1 a starter again (the ladder an older file's self-check was written against), then
 * restore the row exactly. @param {(sql: string) => Promise<unknown>} exec  runs SQL text
 */
export async function asOldLadder(exec, fn) {
  await exec("create temp table if not exists zz_slot_ladder as select * from public.hr_hero_slots where slot_id = 1");
  await exec('update public.hr_hero_slots set starter = true where slot_id = 1');
  try { return await fn(); } finally {
    try {
      await exec('update public.hr_hero_slots h set starter = z.starter, cost_gold = z.cost_gold from zz_slot_ladder z where h.slot_id = z.slot_id');
      await exec('drop table if exists zz_slot_ladder');
    } catch { /* an aborted transaction: the caller's rollback takes the update with it, and fn's own error is the one to see */ }
  }
}
