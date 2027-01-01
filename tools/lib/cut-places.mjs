// ════════════════════════════════════════════════════════════════════════
// tools/lib/cut-places.mjs — EVERY PLACE A CATALOGUE ID RESTS IN A PLAYER'S ROWS, AND WHAT A CUT DOES THERE
//   (lane/cut-sweep-pending, backend-architect, 2026-12-09; docs/design/redesign/13-security-list.md S-92)
//
// A catalogue cut (tools/gen-catalogues.mjs's items catalogue, a full replace of hr_items) removes an item id from the game. Tyler's
// ruling for the goods of a cut item (2026-11-29, "Delete, journalled") was carried out by 1085's held-goods block over seven places. A
// good of a cut item also WAITS in places it has not reached yet, and each delivers it later with no catalogue read: a hunt's carry and
// a piece on its way (hr_hunt_carry_land), a held tally task's frozen material (hr_tally_held_pick), a town job's goods and inputs
// (hr_trade_job_close). This file is the one list of every such place and its disposition; the generator renders the sweep from it and
// tests/cut-sweep.mjs holds the replayed schema to it, so a new table that holds an item or a monster is classified the day it lands.
//
//   held      1085's held-goods block (gen-catalogues.mjs heldGoodsBlock): item_id + qty rows, each deleted, journalled
//   pending   the pending-goods block (gen-catalogues.mjs pendingGoodsBlock): each place's own step, journalled
//   refused   a removal of the catalogue row the column names REFUSES while a player row holds it (a foreign key, no action)
//   exempt    never a source of a credit: a journal, a record, a rule or a setup re-checked at its use. Each with its reason.
//
// THE COLUMNS IT CLASSIFIES: in every public table that holds a player's rows (a user_id, clan_id or session_id column), every text,
// jsonb or array column whose NAME reads as an item, a monster or a task (ID_COLUMN). A name outside that pattern is not seen; that is
// the guard's stated limit (tests/cut-sweep.mjs WHAT IT CANNOT PROVE).
// ════════════════════════════════════════════════════════════════════════

/** A column name that reads as an item, a monster or a task id (or a jsonb of them). */
export const ID_COLUMN = /^(?:item_id|items?|reward_item|face|base|inputs?|monster_id|monster|boss|target|target_id|key_id|weapon|armor|loot|supplies|bought|covered|carry|took|materials|supplied|gear|restock|pieces|piece_id|imbue_id|task_id)$|_items?(?:_id)?$|^items?_|_monster(?:_id)?$/;

/** A table holds a player's rows when it has one of these. */
export const OWNER_COLUMNS = ['user_id', 'clan_id', 'session_id'];

/** 1085's seven places, in its block's order (gen-catalogues.mjs heldGoodsBlock c_tabs; the generator refuses a mismatch). */
export const HELD = ['player_inventory', 'account_bank', 'player_equipment', 'hunt_bag', 'company_stock', 'market_listings', 'clan_stores'];

/** Bases of trait_pieces that are no hr_items row and never were (2672-hearth-molds.sql: a Hearth Mold is a piece row with a base of its
    own): no items list can cut them, so P6 and its checks leave them alone. By name, so a list written before that file reads the same. */
export const OWN_BASES = ['hearth_mold'];
export const OWN_BASES_SQL = `array[${OWN_BASES.map((b) => `'${b}'`).join(', ')}]::text[]`;

/** The pending block's places, in its run order. `pred` names a row holding a cut id, with $1 the kept ids (the census, the §4 and the
    post-replace verify all read it). `step` is the block's marker for the place. */
export const PENDING = [
  { table: 'trade_jobs', cols: ['face', 'inputs'], step: 'P1', does: 'an open job naming a cut item stops now through its own settle',
    pred: "h.settled_at is null and (h.face <> all ($1) or exists (select 1 from jsonb_object_keys(h.inputs) k where k <> all ($1)))" },
  { table: 'hunt_bag_pending', cols: ['item_id'], step: 'P2', does: 'a carry on its way into a hunt is deleted',
    pred: 'h.item_id <> all ($1)' },
  { table: 'hunt_equip_pending', cols: ['item_id'], step: 'P3', does: 'a piece on its way to be worn is deleted',
    pred: 'h.item_id <> all ($1)' },
  { table: 'player_key_ring', cols: ['item_id'], step: 'P4', does: 'a cut key on the ring is deleted',
    pred: 'h.item_id <> all ($1)' },
  { table: 'hero_tally_tasks', cols: ['reward_item'], step: 'P5', does: 'a held task keeps its count and gold; its frozen material is cleared',
    pred: 'h.reward_item <> all ($1)' },
  { table: 'trait_pieces', cols: ['base'], step: 'P6', does: 'a Trait piece of a cut base is deleted, worn or free (OWN_BASES stay)',
    pred: `h.base <> all ($1) and h.base <> all (${OWN_BASES_SQL})` },
];

/** A removal the database itself refuses while a hero holds the row: the column, the catalogue it references, and why that holds. */
export const REFUSED = {
  'hero_tally_tasks.task_id': { references: 'hr_tally_tasks', why: 'a held task names its monster through hr_tally_tasks.monster_id; '
    + 'its foreign key (no action) refuses the tally catalogue removing a task a hero holds, loudly, by design (tools/gen-tally-tasks.mjs), '
    + 'so a done task of a cut monster is never dropped unpaid' },
};

/** Never a source of a credit after a cut. Each reason says why a cut id there reaches no player. */
export const EXEMPT = {
  'hr_death_scrolls.monster': 'the creature that caused the death a Scroll of Wrongful Death answers (2380-death-scrolls.sql), a record: the scroll returns XP and a Blessing, never an item',
  'hr_gm_returns.item_id': 'an item the Game Master returned (2073-gm-return.sql), a record: a return of a cut item is refused (item_retired), and an undo only takes the item back out of Storage',
  'hr_death_scrolls.monster': 'who brought the hero down, in the words of a scroll already given (2380-death-scrolls.sql): the XP was paid by hero and skill, never by the monster',
  'account_daily_rewards.item_id': 'the daily reward an account was paid (3593-daily-rewards.sql), a record: written in the same call as the credit and never read to make one',
  'player_ledger.item_id': 'the journal: a record of a move, never read to make one',
  'clan_ledger.item_id': 'the clan journal: a record of a move, never read to make one',
  'hr_faction_ledger.piece_id': 'the faction journal (a faction outfit piece, not an item)',
  'hr_faction_company_claims.piece_id': 'a faction outfit piece (hr_faction_outfits), not an hr_items id',
  'hero_tally_claims.item_id': 'a paid claim\'s record (the day\'s count reads it), never a credit',
  'hero_tally_claims.task_id': 'a paid claim\'s record, never a credit',
  'hero_tally_claims.stored_items': 'a paid claim\'s record of which of its goods went to Storage (2340-tally-to-storage.sql), written after they landed there, never a credit',
  'hero_tally_claims.cache_item': 'a paid claim\'s record of its sealed cache (one a hero a day is counted from it), never a credit',
  'hero_tally_claims.stored_items': 'a paid claim\'s record of what went to Storage (2340-tally-to-storage.sql), never a credit',
  'hero_tally_tasks.cache_item': 'the sealed cache a held task pays (1555-tally-daily-board.sql): the claim reads it through hr_items, so a cache cut '
    + 'since the take is never paid and the task still pays its gold and pick (tests/cut-sweep.mjs CS-TALLY)',
  'hero_tally_given.item_id': 'the pieces a hero was given, read only to skip them in the next pick: a cut id there skips nothing',
  'hero_tally_given.task_id': 'the given piece\'s task, a record',
  'hero_tally_asks.task_id': 'an ask names a task; its answer takes it through hr_tally_take, whose hr_tally_blocker refuses a task the catalogue no longer has (unknown_task)',
  'hearthfind_log.item_id': 'a find\'s record (its ordinal), never a credit',
  'world_finds.item_id': 'a find\'s record, never a credit',
  'hr_world_notices.item_id': 'a broadcast of a find, display only',
  'chest_opens.key_id': 'an open\'s record (the luck it read), never a credit',
  'chest_opens.weapon': 'an open\'s record, never a credit',
  'hero_talent_builds.weapon': 'a weapon type (sword, bow), not an hr_items id: the build is a saved set of Talents (1946-talent-roads.sql)',
  'chest_opens.armor': 'an open\'s record, never a credit',
  'hearth_flames.item_id': 'the good a flame burned, consumed at the burn: the row is the flame on the map and is never handed back',
  'hero_worn_imbue.imbue_id': 'an imbuement consumed at its apply: the row is its timed effect, read through the imbue catalogue',
  'company_imbue_hours.imbue_id': 'the unused hours of an imbuement a hero took off: a time by its catalogue id, never an item. They go back on only through '
    + 'hr_imbue_rules, so a cut imbuement\'s hours reach no player',
  'player_item_rules.item_id': 'a hero\'s rule for an item (lock, loot rule, restock): it moves only goods the hero holds, re-read at each move',
  'hunt_rule_holds.item_id': 'the lock and loot rule an open hunt still plays for an item until its horizon (4031-account-item-rules.sql): a setting, never the item, gone with the hunt',
  'player_hunt_presets.gear': 'a saved setup: applying it moves only goods the hero holds, re-checked at the apply',
  'player_hunt_presets.restock': 'a saved setup: a restock draws only what Storage holds',
  'player_hunt_presets.pieces': 'a saved setup naming Trait pieces by id: a gone piece (sold, or cut by P6) is skipped at the apply',
  'trait_piece_seats.base': 'a give\'s record of its piece\'s base as it dropped (1267-piece-give.sql), compared at the give, never a credit: '
    + 'the piece is the good (trait_pieces, P6), and its seats go with it (on delete cascade)',
  'account_looks.item': 'a Crowns purchase\'s record (1263-crowns-book.sql): the store item id (hr_crown_store_items, "look_<id>"), not an '
    + 'hr_items id; the kept look is read by its look column (hr_outfit_owned), never by this',
  'hunt_session_tally.loot': 'the session report of what moved; each credit went through hr_apply, which refuses an unknown item',
  'hunt_session_tally.supplies': 'the session report of what was used',
  'hunt_session_tally.bought': 'the session report of what was bought',
  'hunt_session_tally.covered': 'the session report of what was covered',
  'hunt_session_tally.carry': 'the charge sheaf (the engine\'s counters between windows), not goods',
  'trade_jobs.landed': 'a running job\'s totals already in Storage, counts with no item id, never a credit',
  'trade_jobs.took': 'the start\'s record of where its inputs came from (the bag, Storage), never a credit',
  'clan_work_orders.materials': 'a build\'s requirement, copied from its catalogue; never handed out',
  'clan_work_orders.supplied': 'the goods consumed into a build; no verb hands them back',
  'active_bounty.target': 'a monster; no verb progresses or pays a bounty (only hr_state_of reads the table)',
  'player_boss_loot_day.boss': 'a monster; the day\'s mark of a prize taken, never a credit',
  'player_workers.target_id': 'an activity (the crew\'s node), not an item; its goods come through hr_apply, which refuses an unknown item',
  'hr_kill_credit_log.target': 'a monster; the kill credit\'s audit log, never a credit',
  'hr_tick_shadow.would_items': 'a shadow settle\'s would-be numbers, never applied',
  'hr_tick_probe.input': 'a probe\'s recorded input, never applied',
  'cache_offers.item_id': 'the sealed cache an open consumed (1438-ground-caches.sql): read only for the pick\'s journal and its Trait piece\'s '
    + 'ground, never credited; the offer a pick takes goes through hr_apply, which refuses an unknown item',
  'cache_steered.item_id': 'gear a cache already showed a hero (2321-cache-steer-once.sql): read only to show the others first, never a credit',
  'market_wanted.item_id': 'a Wanted order names the item it buys (1457-market-wanted.sql): a fill moves only goods a seller holds (a cut item\'s '
    + 'are deleted by the held block), and hr_market_expire refunds the held gold of an item order whose item is no longer listable',
};

/** Every classified column, `table.column` -> disposition. */
export function classified() {
  const out = new Map();
  for (const t of HELD) out.set(t + '.item_id', 'held');
  for (const p of PENDING) for (const c of p.cols) out.set(p.table + '.' + c, 'pending');
  for (const k of Object.keys(REFUSED)) out.set(k, 'refused');
  for (const k of Object.keys(EXEMPT)) out.set(k, 'exempt');
  return out;
}
