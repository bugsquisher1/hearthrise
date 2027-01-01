#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/lever-horizon-sweep.mjs — EVERY CLIENT WRITE A SETTLE READS COUNTS FROM THE SEED HORIZON OR WAITS FOR TOWN
// (pre-EA Security review 2026-12-04, part C finding C-2 and part E finding E-2; 1129-carry-horizon.sql, 1130-lever-sweep.sql)
//
//   node tests/lever-horizon-sweep.mjs              the guard
//   node tests/lever-horizon-sweep.mjs --list       every settle-read column a client verb writes, and how each writer is held
//   node tests/lever-horizon-sweep.mjs --selftest   each planted defect turns it red; the clean chain is green
//
// ci-step: db-replay | Lever sweep - every client write a settle reads is refused in a hunt or held to the seed horizon (C-2, E-2)
// ci-run: node tests/lever-horizon-sweep.mjs
// ci-run: node tools/mutant-gate.mjs node tests/lever-horizon-sweep.mjs --selftest
//
// mutant-anchors: none — --selftest plants each defect as a body restated inside a rolled-back transaction on the replay (the bar's hold
//   trigger loses its horizon; hr_imbue_apply loses its hunt_open refusal; hr_item_rule_put loses its hold; hr_party_leave_together_set writes the
//   column directly; a NEW client verb writes the leader's line unguarded; the commit side: hr_flame_stoke_set loses its hunt_open refusal,
//   a NEW verb raises the company fire, a NEW verb writes the task board, a NEW verb raises a standing take (1203's hero_tally_asks row is
//   scoped by verb)); the play's: a talent press in a hunt holds nothing, or a Reset is taken there (1366, 1810), or the town Health trigger heals a hero in a hunt (2260); no tracked file is patched
//
// ── WHY ────────────────────────────────────────────────────────────────────
// A settle plays its window from the window's START with the inputs it reads as they stand when it runs, and the browser holds the next
// 32 s of combat seeds. So any input a player can change after seeing a death coming, and that a settle reads back to the window start,
// dodges it (CLAUDE.md §6). 1005-lever-horizon.sql made the rule: a client-writable input a settle reads either REFUSES while a hunt is
// open or COUNTS FROM THE SEED HORIZON. Review part C found the carry (C-1) and three more (C-2) breaking it; part E found a second writer
// of the same column (E-2: the company line). Each was found by reading verbs one by one. This guard finds them by what they WRITE.
//
// ── HOW (derived, never a list of verb names) ──────────────────────────────
//   THE SETTLE'S READS  two sides, each the functions the edge's settle names, parsed from hunt-settle.js; for each function, the columns of
//                       each table it reads that its body names. That is the set of (table, column) a settle reads.
//                       THE READ  HUNT_READ_SQL's functions (its rate door aside) and hr_talents_engine_of (the Talents it hands the engine), closed
//                                 over every call: what the engine plays the window from.
//                       THE COMMIT  HUNT_APPLY_SQL's functions, closed over every call AND every trigger their writes fire (the commit's
//                                 writes are real: a landing's triggers, a session a swap opens, a hunt's close), less the ANSWERS below
//                                 (what the commit answers or announces, built after every member landed). Security 2026-12-06 R-5 (F-9):
//                                 rooted at the read alone this guard never saw the company fire the commit's walk reads.
//                       A column the read reads is judged as the read's; one only the commit reads, as the commit's (an ACCEPTED row
//                       with `side: 'apply'` rules a commit-only read and never excuses a read).
//   THE CLIENT WRITES   every verb `authenticated` may call (hr_client_rpc_baseline), closed over its calls and the triggers its writes
//                       fire (an UPDATE trigger only on its own columns); each `update ... set`, `insert (...)`, `on conflict ... set` and
//                       `delete`'s columns.
//   THE VERDICT         each (verb, column) in both is one of:
//     REFUSES  the verb (or a call at most two deep) answers an open hunt: `'error', 'hunt_open'` / `'party_hunting'` /
//              hr_hunt_open_refusal / hr_reject('hunt_open'), the shapes the chain uses;
//     HOLDS    the write is horizon-held: the table carries a BEFORE trigger whose body counts from the horizon (hr_hunt_setup_hold), or the
//              function that writes the column counts from it itself or one call down (hr_hunt_seed_horizon, hr_hunt_lever_at:
//              hr_party_leave_together_put, hr_party_hold_put, hr_hunt_restock), or every caller of it in the verb counts from it first
//              (the talent walks under hr_hunt_talents_hold, 1366; a Leave, a kick and a change are ACCEPTED, S-90);
//     ACCEPTED a column named in ACCEPTED below, with the reason the Security review rules on (13-security-list.md S-58);
//   anything else is RED, named with the verb, the column and the function that writes it. An ACCEPTED row no verb still writes is RED
//   too (stale), so the list cannot outlive its reason.
//
// ── WHAT IT CANNOT SEE ─────────────────────────────────────────────────────
// It does not descend into hr_apply (VALUE_DOORS): a NEW client verb that hands hr_apply a fight-stat delta mid-hunt is not seen here.
// It reads SQL text: a column read through dynamic SQL, or a refusal on a path the verb never takes, is not told apart (each would need a
// play test; tests/hunt-sessions-settle.mjs CARRY-HORIZON and NO-DODGE-LEVERS and tests/party-flow.mjs play the live levers). It judges
// shapes, not instants: hr_hunt_lever_at named in a writer is HOLDS, whatever it does with it (the play tests own the instant).
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { isMain } from './_is-main.mjs';

/* THE ACCEPTED COLUMNS: settle-read columns client verbs write mid-hunt, neither refused nor held, each with the reason it is not a dodge
   of a foreseen death, or the finding that says it is open. A `verbs` list scopes a row to those writers; none = every writer. A `by` list scopes it to the
   functions that write the column: what the row says of one trigger never excuses the same column written by another. */
/* 3641-first-rat-king-rare.sql: its trigger stands on player_progress with a WHEN this guard does not read (it judges an UPDATE by its columns):
   only the Rat King's own kill count (ev:kill_monster:rat_king) fires it. */
const RAT_KING_BY = ['hr_first_rat_king_rare', 'hr_piece_seats_note', 'hr_rare_round_note'];
const RAT_KING_VERBS = ['hr_chest_open', 'hr_farm_harvest', 'hr_farm_harvest_clear', 'hr_farm_harvest_replant', 'hr_farm_plant', 'hr_farm_tend', 'hr_gm_ban', 'hr_gm_return', 'hr_hunt_change', 'hr_hunt_equip',
  'hr_hunt_leave', 'hr_hunt_party_kick', 'hr_hunt_preset_apply', 'hr_hunt_restock', 'hr_hunt_set_preset', 'hr_login_claim', 'hr_mark_seen', 'hr_trait_buy'];
export const ACCEPTED = Object.freeze([
  { col: 'account_kits.*', side: 'apply', verbs: ['hr_create_character', 'hr_create_hero', 'hr_recruit_company'],
    why: 'the mark of a gift given once an account: the commit reads its first_rat_king and return: rows (3641, 3603), and these verbs write the starter\'s and the recruits\' own. A mark picks whether a gift lands after the fight, never a fight, an end or a pay' },
  { col: 'hr_clan_boss_fights.*', verbs: ['hr_clan_boss_call'],
    why: 'the Call only makes a new fight (2785-clan-boss.sql: one insert, on conflict do nothing, never an update): a settle reads a fight through the account\'s own fighter row of it, which only Enter writes, and Enter refuses an open hunt. No running window reads the new row, and an older fight\'s week and end never move' },
  { col: 'hr_gm_events.*', verbs: ['hr_gm_event_make', 'hr_gm_event_end'],
    why: 'a live event the Game Master schedules (2060-gm-events.sql): a start or an end is only ever set to an instant that has not come (hr_gm_event_lead, past every kill a settle has paid), and hr_gm_event_lock holds it by trigger, so a paid kill never moves (tests/gm-events.mjs GE-VIEWED, GE-CLOSED). A bonus of XP or drops: it moves no fight and no end' },
  { col: 'trait_pieces.*', verbs: ['hr_gm_return', 'hr_gm_return_undo'],
    why: 'a settle reads only worn pieces: a returned piece lands in Storage, unworn (2073-gm-return.sql), and an undo takes back only one that lies there still (stored, worn_slot and escrow null), so no window plays either' },
  { col: 'player_progress.*', verbs: ['hr_gm_return'],
    why: 'the lifetime counter life:rares (hr_life_rare, S-158) and the one taken back off it: a settle reads only the deaths stat rows (kind stat, key deaths)' },
  { col: 'trait_piece_seats.*', side: 'apply', verbs: ['hr_gm_return'],
    why: 'who may receive a Rare: the seats trigger as the returned piece lands, as for a Chest\'s (hr_chest_open below), on a new piece\'s own key' },
  { col: 'rare_rounds.*', verbs: ['hr_chest_open', 'hr_gm_return'],
    why: 'which finds of a ground come next (2320-rare-rounds.sql): the trigger notes only a Rare a hunt found (its WHEN: session_id is not null), and neither a Chest\'s Signature nor a returned piece carries a session' },
  { col: 'hr_flags.enabled', verbs: ['hr_gm_switch'],
    why: 'the Game Master\'s Switches (2074-gm-switches.sql): only a flag on hr_gm_switch_list moves, and no flag of money, of the running hunts or of the envelope is on it (2074 §4, tests/gm-switches.mjs)' },
  { col: 'party_guides.*', verbs: ['hr_guide_hire'], side: 'apply',
    why: 'the guide a party has hired (1369-party-guide.sql, 2123-guide-hire.sql): read once, by hr_guide_freeze as a hunt session begins, and frozen on that session (hunt_guides), which is all a settle reads of it. A hire is refused party_hunting while the party hunts, and no running window reads it' },
  { col: 'player_state.version', why: 'the hero\'s concurrency token: a settle reads it to key its CAS and its intent; a bump moves no fight' },
  { col: 'player_ledger.*', why: 'the journal: a settle reads only rows stamped with its own session (hr.hunt_session), which no client verb writes; a client row is another session\'s or none' },
  { col: 'account_wallet.*', why: 'the account purse, read as the window\'s store budget. Every economy verb of every hero of the account moves it, so it cannot wait for town. Listed under S-58' },
  { col: 'player_inventory.*', why: 'the bag, read for its room (bag_full) and the sell-to-cover stock. Listed under S-58' },
  { col: 'player_state.bank_cap', why: 'the bag\'s room only ever grows (a bought or earned upgrade): it can delay a bag_full end, never bring one forward' },
  { col: 'player_state.stamina_ms', verbs: ['hr_time_buy'], why: 'bought hunting time (Tyler 2026-11-22, a priced, clamped, journalled block) only lengthens a hunt: it can delay a stamina end, never bring an end forward' },
  { col: 'player_state.stamina_at', verbs: ['hr_time_buy'], why: 'the stamp beside the bought time (above)' },
  { col: 'player_progress.*', verbs: ['hr_farm_harvest', 'hr_farm_harvest_clear', 'hr_farm_harvest_replant', 'hr_farm_plant', 'hr_farm_tend', 'hr_login_claim', 'hr_trait_buy'],
    why: 'a settle reads only the deaths stat rows (kind stat, key deaths); these verbs write farm, login and trait rows' },
  { col: 'player_progress.*', verbs: ['hr_chest_open', 'hr_gm_ban', 'hr_hunt_change', 'hr_hunt_equip', 'hr_hunt_leave', 'hr_hunt_party_kick', 'hr_hunt_preset_apply', 'hr_hunt_restock',
    'hr_hunt_set_preset', 'hr_mark_seen'],
    why: 'the lifetime counters (1533-lifetime-hunting.sql, S-158): triggers add to life:hunts and life:hunt_ms as a session ends and to life:rares as a Chest\'s Signature lands. A settle reads only the deaths stat rows (kind stat, key deaths) and nothing in it reads a life: row, so no fight, end or pay moves' },
  { col: 'hero_plans.*', verbs: ['hr_hunt_risk_set', 'hr_hunt_party_invite_own'],
    why: 'the plan, not the hunt: hr_danger_freeze freezes the stance and start step on the instance at its first session (Security part C cleared S-17, S-50, H-4)' },
  { col: 'hero_plans.*', verbs: ['hr_hunt_depth_limit_set'],
    why: 'the plan, not the hunt (1929-depth-limit.sql, S-266): hr_danger_freeze copies the limit onto the instance with its Risk, and the settle bounds a step by the instance\'s own copy, so a limit moved in a hunt plays from the next one' },
  { col: 'hunt_parties.*', verbs: ['hr_hunt_party_invite_own', 'hr_hunt_party_kick'],
    why: 'a seat added or a party opened changes no open session (a hero joins a hunt only by entering: hr_hunt_enter_check refuses an open one); a kick closes the kicked session at the horizon (hr_hunt_close_at) and its read flag only stops the kicked end sending anyone home, which can bring no end forward' },
  { col: 'hunt_party_members.*', verbs: ['hr_hunt_party_invite_own', 'hr_hunt_party_kick'], why: 'the seats, as hunt_parties above' },
  ...['hunt_parties.closed_at', 'hunt_party_members.*'].map((col) => ({ col, verbs: ['hr_hunt_party_invite_cancel'],
    why: 'it closes a party only through hr_party_close_if_alone, whose test (hr_party_alone) answers no while any hunt is open in that party: at one seat with no hunt open, no settle reads the party, its seat or its close (1706, S-247)' })),
  { col: 'player_item_rules.*', verbs: ['hr_hunt_preset_apply'],
    why: 'a setup writes each rule\'s restock count only: locked and loot_rule pass through hr_item_rule_put as the row holds them' },
  { col: 'trait_pieces.*', verbs: ['hr_chest_open', 'hr_piece_sell', 'hr_piece_sell_many'],
    why: 'a settle reads only worn pieces (hr_worn_traits_of): a sale refuses a worn piece (piece_worn), one or many of them (hr_piece_sell_one, 3266), and a Chest\'s Signature lands unworn (1163, worn_slot null); wearing it is hr_piece_wear, which answers hunt_open, or in a hunt hr_hunt_equip, which lands at the seed horizon (1490-hunt-equip-pieces.sql)' },
  { col: 'trait_pieces.user_id', verbs: ['hr_piece_give'],
    why: 'every settle read of trait_pieces is of a WORN piece (the read: hr_worn_traits_of, hr_worn_signature_of; the commit: hr_hunt_carry_land, hr_setup_gear_write, hr_apply\'s equip op, each on worn_slot): a give moves only a FREE piece, refused piece_worn once it holds the row (for update), and lands it unworn, so no window before or after the give reads it and the commit\'s worn-piece locks never wait on it (its row is unworn in every snapshot). Wearing it is hr_piece_wear, which answers hunt_open, or in a hunt hr_hunt_equip, which lands at the seed horizon (1267-piece-give.sql, Security S-114)' },
  { col: 'trait_pieces.*', verbs: ['hr_piece_salvage'],
    why: 'a settle reads only worn pieces (hr_worn_traits_of): a salvage refuses a worn piece (piece_worn, hr_carry_piece_refusal) once it holds the row, and deletes free ones alone, as hr_piece_sell does; hr_salvage_raise is a hero in town (3690-salvage.sql, S-460)' },
  { col: 'player_training_gear.*', verbs: ['hr_training_gear_open', 'hr_training_gear_switch'],
    why: 'training gear plays only on a yard, where nobody dies (hr_hunt_close_at closes a yard at the press); its item hours are server-banked and spent once' },
  { col: 'hero_talents.*', verbs: ['hr_gm_grant_level', 'hr_recruit_company'], why: 'the grant works on the caller\'s own test account alone, takes the hunt lock first (hr_gm_hero_idle) and answers hero_busy for a hero that plays; a recruited hero is new, with no hunt' },
  { col: 'player_state.level_xp', verbs: ['hr_gm_grant_level', 'hr_recruit_company'], why: 'as hero_talents above' },
  { col: 'player_state.talent_auto', verbs: ['hr_gm_grant_level'], why: 'as hero_talents above, never under an open hunt: the grant can carry a first hero past Level 9, where 3603-first-return.sql readies it' },
  /* 3603-first-return.sql: hr_first_hero_make_ready runs in the commit too (a first hero reaches Level 9, or a swap opens its second hunt). What it reads decides whether that
     hero's own waiting points and empty bar slots are filled after the window, once an account */
  { col: 'hero_talent_log.*', side: 'apply', verbs: ['hr_talent_build_save', 'hr_talent_build_delete', 'hr_gm_grant_level', 'hr_recruit_company'], by: ['hr_talent_build_save', 'hr_talent_build_delete', 'hr_talent_standing', 'hr_first_hero_make_ready'],
    why: 'the Talent journal: the commit asks it one thing, is there an auto or a reset line of the first hero (hr_first_hero_make_ready), and these write build_save, build_delete and standing lines alone, so the answer never moves. Never a fight, an end or a pay' },
  { col: 'account_kits.*', side: 'apply', verbs: ['hr_gm_grant_level'], by: ['hr_first_hero_make_ready'],
    why: 'the ready: marks, written once an account: the grant is on the caller\'s own test account alone and never under an open hunt (hr_gm_hero_idle), as hero_talents above' },
  { col: 'account_quests.*', side: 'apply', verbs: ['hr_quest_claim'],
    why: 'which First Steps are claimed, read by the commit in hr_first_hero_make_ready alone: with talents or bar claimed, the first hero\'s waiting points and empty slots are filled at its Level 9, once an account (account_kits ready:). The window played was rolled before it: no end, roll or pay of it moves. KNOWN AND ACCEPTED (Security 2026-12-31): the points are not held to the seed horizon, so the seconds already shown can go better than shown, as they do with no claim at all for a hero that never answered Auto-Allocate. A hero dies only past Depth 25 (3600-one-depth-rule.sql), so the most it can be worth is one death of one hero, once ever. A hold to now() + 34 s would keep the points from every hour of a hunt left on overnight that is still to be settled, the hero this file is for' },
  { col: 'player_state.hp', verbs: ['hr_gm_grant_level', 'hr_talent_auto_set', 'hr_talent_build_save'],
    why: 'the town Health a Talent change leaves (2260-town-health-talents.sql, trigger hr_town_hp_talents): hr_town_hp_whole writes nothing for a hero with an open hunt, and the verbs hold the hero\'s lock, so no hunt can open between its look and its write (2260 §4(e) plays it)' },
  { col: 'hero_talents.active', verbs: ['hr_talent_build_save', 'hr_talent_build_delete'],
    why: 'which saved build the hero wears (1946-talent-roads.sql), carried over by the commit when it places a Level\'s points (hr_talent_standing): the read hands the engine no such field (hr_talents_live_of), so no fight plays it. Since 2260 the read reaches it through hr_vitals_of too (hr_talent_hp_bp asks hr_talent_now for the weapons and the Hearth, never active), and the engine takes no maximum Health from there: member.js works its own out' },
  ...['user_id', 'slot'].map((c) => ({ col: 'hero_talents.' + c, verbs: ['hr_talent_build_save'],
    why: 'the key of the row that says which saved build the hero wears (above): the verb writes no learned Talent, and a row it makes holds none' })),
  ...['player_state.*', 'player_equipment.*', 'player_skills.*'].map((col) => ({ col, verbs: ['hr_create_character', 'hr_create_hero', 'hr_recruit_company'],
    why: 'a hero these verbs create is new: it has no hunt open, so no settle reads it yet' })),
  { col: 'player_item_rules.*', verbs: ['hr_create_character', 'hr_create_hero', 'hr_recruit_company'],
    why: 'the account\'s locks and loot rules a new hero starts with (4031-account-item-rules.sql hr_item_rules_inherit, AFTER INSERT on player_state): only a hero whose row was just made, so no hunt is open for it, and ON CONFLICT DO NOTHING never moves a rule already there' },
  { col: 'hero_pity.*', verbs: ['hr_create_character', 'hr_create_hero', 'hr_recruit_company'],
    why: 'the first Rare\'s seed (1409-first-rare-hours.sql hr_first_rare_pity, AFTER INSERT on player_state): only a hero whose row was just made, so no hunt is open for it, and ON CONFLICT DO NOTHING never moves a pity row already there' },
  /* ── THE COMMIT'S READS (side 'apply', Security 2026-12-06 R-5): columns only hr_hunt_apply_instance's closure reads. None is played by the
     engine: the window was rolled by the read, so a write here can move what the commit LANDS or does after the fight, never the fight. ── */
  { col: 'company_stock.*', side: 'apply', verbs: ['hr_trade_job_end', 'hr_trade_job_land'],
    why: 'the account\'s Fine and Master imbuements, read by the commit\'s refill only (2755-imbue-nine.sql hr_imbue_restock): the window was rolled on the worn hours the read handed it, and a refill adds hours after it, for a LATER window. A job landing one mid-hunt can keep an imbuement on from the next window, by spending that good; it moves no window played, no end and no roll' },
  { col: 'company_flame.*', side: 'apply', verbs: ['hr_flame_burn', 'hr_hearth_burn'],
    why: 'the company fire, read by the commit\'s walk only (hr_flame_settle: where the window\'s Remains burn; a fuller fire burns fewer) and by a session a swap opens, which freezes its own luck at its insert as an Enter does (hr_flame_session_freeze). Luck is read from hunt_flame alone, frozen per hunt: a hand burn or a named burst mid-hunt moves the fire, never the running hunt\'s luck, an end or a roll (Security 2026-12-06 SF-3). The stoke rule answers hunt_open (hr_flame_stoke_set)' },
  ...['user_id', 'buff_until', 'buff_from'].map((c) => ({ col: 'hr_world_boss_accounts.' + c, verbs: ['hr_world_boss_claim'],
    why: 'Mossback\'s Mark (1562-world-boss.sql), read by hr_perks_of as a hunt\'s damage perk. It is FROZEN AT ENTER: the perk is on only when the mark began (buff_from, set as a claim turns it on) at or before the open session\'s entered_at, so a mark claimed mid-hunt plays from the hero\'s next Enter, never in the window the browser has seen; a claim that extends a running mark keeps its buff_from and moves no fight. Named by column: another column from this verb is red' })),
  ...['hero_tally', 'hero_tally_tasks', 'hero_tally_claims', 'hero_tally_given'].map((t) => ({ col: t + '.*', side: 'apply',
    verbs: ['hr_tally_accept', 'hr_tally_set', 'hr_tally_collect', 'hr_tally_drop', 'hr_tally_ask_answer'],
    why: 'the task board: hr_tally_count credits the window\'s kills (meta.km) to the tasks open on that ground as they stand at the commit, and hr_tally_claim pays a finished one under its day cap. A task taken mid-window counts at most that window\'s kills from its start (one settle window, about 2 min); it pays only on completion, journalled. Nothing the engine plays reads it. A party card\'s Take (hr_tally_ask_answer, 1177) and a follow take for another hero are hr_tally_take, which answers tally_in_town while that hero hunts (Security S-82)' })),
  /* 1203-tally-own-take.sql (S-94) made the commit read the party cards and standing takes: hr_tally_claim, which the commit calls only for a
     member whose hunt this settle ENDED, lands the hero's standing takes in a place its pay or let-go freed (hr_tally_own_land) */
  { col: 'hero_tally_asks.*', side: 'apply', verbs: ['hr_tally_accept', 'hr_tally_ask_answer', 'hr_tally_collect', 'hr_tally_drop'],
    why: 'a party tally card or a standing take (1177, 1182, 1203; S-82, S-84, S-94), read by the commit only in hr_tally_claim, which hr_hunt_apply_instance calls for a member whose hunt this settle ENDED, after hr_tally_count has credited the window: a paid task\'s own standing row goes, and a place the pay or a let-go freed lands the hero\'s standing takes (hr_tally_own_land through hr_tally_take, which answers tally_in_town while the hero hunts, so a running hunt\'s commit lands none). A write mid-window (a party take raising a card or a standing take, a No thanks, an abandon\'s own row) changes only which task the hero holds once home: a task landed there starts at 0 kills, after the window\'s count, and pays only on completion (hr_tally_claim, day-capped, journalled). Nothing the engine plays reads it and no end comes forward (Security 2026-12-11 v0.3.8 review, lever horizon: a standing take never lands mid-hunt, V8-7)' },
  { col: 'company_plans.user_id', verbs: ['hr_piece_auto_open'],
    why: 'the key the account\'s Gold Reserve is read by (4032-account-gold-reserve.sql). This verb\'s insert makes the account\'s own row where there is none, with gold_floor null, and hr_hunt_supply_of answers a null and a missing row with the same default: what the settle reads never moves. gold_floor itself has no row here: it is held to the horizon (hr_gold_reserve_put, tests/gold-reserve.mjs)' },
  ...['rares_auto_open'].map((c) => ({ col: 'company_plans.' + c, side: 'apply', verbs: ['hr_piece_auto_open'],
    why: 'Auto Open (1510-rare-open.sql, S-143), read by the commit only in hr_piece_unopened as the land writes a Rare: it picks whether that piece lands marked not opened yet, never whether, what or to whom it drops. The verb\'s insert keys the account\'s own row (user_id) with keep_going at its default, false, which is what hr_keep_going_holds answers where there is no row. No fight, end or pay reads either. Named by column: keep_going from this verb is red' })),
  { col: 'hr_faction_companies.*', side: 'apply', verbs: ['hr_faction_join', 'hr_faction_swap_cancel', 'hr_faction_swap_finish', 'hr_faction_swap_start'],
    why: 'the company\'s side, read by hr_faction_credit to file the window\'s standing time: a join or swap mid-window files at most that window\'s minutes to the new side, under the hero\'s day cap and the swap\'s room. Standing time, never a fight input' },
  { col: 'account_bank.*',
    why: 'Storage\'s room, read with the bag\'s to see whether a hunt\'s loot still has a place (2580-hunt-loot-to-storage.sql, S-345). It moves no fight, drop or pay, only when a hunt with a FULL bag ends bag_full: at a drop of a kind neither place holds, once Storage has no space for it. Listed with the account purse (S-58). At the commit it is read only for what follows the fight: the yard\'s training gear hours (hr_training_gear_take; a yard, where nobody dies), the Tower key mint\'s family cap (hr_chest_family_held), a town job\'s count (hr_bench_makes) and a delta\'s take (hr_materials_take, which no settle delta carries). The bag\'s class (S-58 R2)' },
  { col: 'player_key_ring.*', side: 'apply',
    why: 'the key ring, read only by the Tower key mint\'s family cap (hr_tower_key_mint -> hr_chest_family_held): a key moved or opened mid-climb decides only whether a landing\'s key mints, never the climb' },
  ...['account_play_net', 'hero_play_net'].map((t) => ({ col: t + '.*', side: 'apply', verbs: ['hr_create_character', 'hr_create_hero', 'hr_load', 'hr_boot', 'hr_recruit_company'],
    why: 'the network play cap, read (hr_play_cap_guard) only when the commit moves a hero off idle (the after-hunt plan\'s yard); its writers stamp the network a start is counted against. Never a fight input' })),
  { col: 'hunt_rule_holds.*', verbs: ['hr_item_lock', 'hr_item_lock_many', 'hr_loot_rule_set', 'hr_loot_plan_copy'],
    why: 'hr_item_holds_prune (4031-account-item-rules.sql) only takes away a hold no window can start under any more (its hunt over, or settled past it), once a press; a hold is written by hr_item_rule_put alone, at the seed horizon (tests/account-item-rules.mjs R3)' },
  { col: 'player_hunt_active.*', side: 'apply', verbs: ['hr_hunt_preset_apply'],
    why: 'the active setup\'s gear set, read only when the commit ENDS a hunt (hr_setup_gear_follow, 1794-setup-keeps-gear.sql): it names which of the hero\'s own saved setups takes the worn set. Never a fight, an end or a pay; the setup a hunt plays is held at the horizon (hr_hunt_setup_hold)' },
  { col: 'trait_piece_seats.*', side: 'apply', verbs: ['hr_chest_open', 'hr_piece_give'],
    why: 'who may receive a Rare (1267-piece-give.sql), read at the commit only by the seats trigger hr_piece_seats_note as the land writes a Rare: its prune deletes the finder\'s seats past their time (user_id, until_at) FOR UPDATE SKIP LOCKED, so it never waits on a row a give or a Chest holds, and its insert keys a NEW piece (piece_id, to_user, to_slot; base and item_level are only written). No fight, end, landing or pay reads a seat: a give empties its own live piece\'s rows; a Chest\'s piece seats nobody (no session in its instance) and prunes only its account\'s expired rows' },
  /* 1970-supplies-home-to-storage.sql (S-290): the commit moves an ENDED hunt's leftover food and drink to Storage, and may start a line on its way to a running one */
  ...['user_id', 'item_id', 'id', 'slot'].map((c) => ({ col: 'market_listings.' + c, verbs: ['hr_offer_decline', 'hr_offer_send'],
    why: 'Storage\'s room counts the kinds listed: account_bank\'s reason above. At the commit it also decides whether an ENDED hunt\'s leftovers go to Storage or stay in the bag, after the fight' })),
  /* 2340-tally-to-storage.sql: the commit pays a finished Tally task, to the bag or, with no slot left there, to Storage */
  ...['qty'].map((c) => ({ col: 'market_listings.' + c, side: 'apply', verbs: ['hr_offer_decline', 'hr_offer_send'],
    why: 'a listing is read by its owner and its item alone, to see which kinds of a Tally pay Storage already counts: it decides whether that pay goes to the bag, to Storage or waits, after the fight, never a fight, an end, the gold or the item\'s quantity' })),
  ...['user_id', 'chest_id'].map((c) => ({ col: 'account_storage_chests.' + c, verbs: ['hr_storage_chest_build'],
    why: 'Storage\'s room, account_bank\'s reason above (a chest built only adds to it), and which chest a new kind goes into, for an ENDED hunt\'s leftovers, as market_listings above' })),
  { col: 'player_hunt_presets.name', side: 'apply', verbs: ['hr_action_set_rename', 'hr_hunt_preset_rename'],
    why: 'the bar\'s name, in the bar the commit reads (hr_hunt_settings_view) to see which supplies a running hunt lacks: a name picks no supply, and a line opened lands at the seed horizon as every top-up does' },
  { col: 'player_intents.*', side: 'apply',
    why: 'idempotency keys: the commit reads only its own members\' intent ids and the prize\'s key; a client verb\'s row is its own key, another id' },
  ...['after_choice', 'after_skill'].map((c) => ({ col: 'player_state.' + c, side: 'apply', verbs: ['hr_hunt_after_set'],
    why: 'the hero\'s pick for its NEXT hunt: the running hunt\'s choice is frozen on its session at Enter (hr_hunt_after_freeze; a change of ground carries the old session\'s), and hr_hunt_resume reads the session\'s' })),
  ...['work_day', 'work_ms'].map((c) => ({ col: 'player_state.' + c, side: 'apply', verbs: ['hr_trade_job_end'],
    why: 'the town work day, folded by hr_apply for a town accrual; its writer is a job\'s close, and a hunting hero holds no job (hr_trade_job_busy keeps a hero with a job out of a hunt, hr_trade_job_start answers busy while it hunts)' })),
  { col: 'player_state.updated_at', side: 'apply', why: 'the row\'s stamp: the commit\'s bodies set it (updated_at = now()) and the word matches other tables\'; no decision reads it' },
  { col: 'trade_jobs.*', side: 'apply', verbs: ['hr_trade_job_start', 'hr_trade_order_start', 'hr_trade_job_end'],
    why: 'read only by the guard hr_trade_job_busy when the commit moves a hero off idle (the after-hunt plan): a hero holding a job is kept out of a new activity, after the fight' },
  { col: 'hr_lb_hidden.*', side: 'apply', verbs: ['hr_gm_unban', 'hr_gm_ban'], why: 'a ranking\'s hidden flag, read when a Tower run ends (its board line), written only by a GM verb (the ban read HOLDS through its hunt stop\'s close until 1191-leave-one-hero.sql made that close an exit window, not a horizon)' },
  { col: 'hr_lb_hidden.*', side: 'apply', verbs: ['hr_account_keep'],
    why: 'the boards\' "leaving" line of an account set to be deleted (1322-account-privacy.sql): Keep deletes the line its request wrote. The commit reads the hidden lines only when a Tower or Catacombs run ends, to count the visible runs a finished one passed and to rank it (hr_tower_board_run_end, hr_mode_board_rank): the read feeds a board line, never a fight, an end or a landing (Security 2026-12-17)' },
  ...[['trait_pieces.*'], ['rare_rounds.*'], ['trait_piece_seats.*', 'apply'], ['account_kits.*', 'apply'], ['hunt_session_events.*', 'apply']].map(([col, side]) => ({ col, side, verbs: RAT_KING_VERBS, by: RAT_KING_BY,
    why: 'the first Rat King\'s Rare (3641-first-rat-king-rare.sql): these verbs write farm, login, trait and life: rows of player_progress, never a kill count, and the trigger fires on ev:kill_monster:rat_king alone, which only a settle\'s own commit raises. The piece it lands is unworn, and a settle reads only worn pieces' })),
]);

/* THE COMMIT'S ANSWERS: functions the commit reaches that only build what it answers or announces once every member has landed. Their reads
   cannot shape the window, so the commit side does not descend into them (each with why). */
export const ANSWERS = Object.freeze({
  hr_state_of: 'the envelope the commit answers with (rule 11), built after the landing',
  hr_hunt_view: 'the session section of the answer',
  hr_frame_send: 'the frames pushed to each member\'s viewer from the committed state (a push failure never fails the settle)',
  hr_frame_glance: 'a member no screen shows gets a glance of the committed state in place of its whole frame (1184-frame-slim.sql): it reads presence, the frame memo and the Storage only to choose what to push, after every member landed; a failure sends the whole frame',
  hr_world_notice_rare: 'a world chat line for a rare drop already landed (a trigger on hunt_session_events)',
  hr_bot_first_boss: 'a line for the Discord feed about a boss\'s first kill (2241-discord-feed.sql, a trigger on player_progress), written after the kill landed; a failure is swallowed',
  hr_boss_call_felled: 'a system chat line for a boss already felled (a trigger on hunt_sessions)',
  hr_frame_wanted: 'is the hero open in a client (a frame or a nudge goes only then): whom to tell, never what lands',
  hr_hero_nudge: '"read yourself" pushed to a hero\'s other screens after a write landed (a hunt\'s close, a party seat\'s gear); a courtesy whose failure is no nudge',
  hr_rate_over: 'the rate door\'s rejection-log sampler (hr_apply\'s rate_limited path weighs a sampled log row), never a window\'s input',
});

/* THE VALUE DOOR: hr_apply applies whatever delta its caller builds (gold, items, XP, gear, buffs, the journal), so its writes are its
   caller's, not its own: the sweep does not descend into it (every column it can write would read as written by all of its ~80 callers).
   What a client verb's delta may carry mid-hunt is the rest of the rule: a fight stat (gear, a buff, health) is refused in a hunt upstream
   (the edge's eat and equip, hr_piece_wear); a client delta's gold and items are the purse and the bag (ACCEPTED, open). See WHAT IT
   CANNOT SEE. */
const VALUE_DOORS = ['hr_apply'];
/* the read's door, not its input: the rate gate (HUNT_READ_SQL's first term) can refuse an ask, never shape a window */
const DOOR = ['hr_rate_gate'];
/* hr_hunt_close_at is no horizon since 1191-leave-one-hero.sql (Tyler 2026-12-08): a Leave, a kick and a change land in a 4 to 6 s exit window,
   so what they write is judged on its own ACCEPTED rows (S-90), never as held */
const HORIZON = /\bhr_hunt_(?:seed_horizon|lever_at)\s*\(/;
/* a helper whose horizon is one table's own: a caller's other writes are not held by it (4031: a hunt preset writes its locks through it; 4032: hr_company_line_set also writes the party's lines) */
const HOLDS_ONLY = { hr_item_rule_put: ['player_item_rules', 'hunt_rule_holds'], hr_gold_reserve_put: ['company_plans', 'hunt_setup_holds'] };
const REFUSAL = /'error'\s*,\s*'(?:hunt_open|party_hunting)'|\bhr_hunt_open_refusal\s*\(|\bhr_reject\s*\(\s*'hunt_open'/;
const strip = (s) => String(s).replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
const sqlFns = (s) => [...String(s).matchAll(/public\.(hr_[a-z0-9_]+)\s*\(/g)].map((m) => m[1]);

/** The model of the chain: every public function's body, its calls, its reads and writes by column, the triggers. */
export async function modelOf(db, root) {
  const q = async (s, p) => (await db.query(s, p)).rows;
  const HS = await import(pathToFileURL(join(root, 'supabase', 'functions', 'hr-accrue', 'hunt-settle.js')).href);
  const cols = new Map();
  for (const r of await q(`select table_name t, column_name c from information_schema.columns where table_schema = 'public'`)) {
    if (!cols.has(r.t)) cols.set(r.t, new Set());
    cols.get(r.t).add(r.c);
  }
  const src = new Map();
  for (const f of await q(`select p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'`)) {
    src.set(f.proname, (src.get(f.proname) || '') + '\n' + strip(f.prosrc));
  }
  const calls = new Map(), reads = new Map(), writes = new Map();
  const word = (c) => new RegExp('\\b' + c + '\\b');
  for (const [n, s] of src) {
    calls.set(n, new Set([...s.matchAll(/\b(hr_[a-z0-9_]+)\s*\(/g)].map((m) => m[1]).filter((x) => x !== n && src.has(x))));
    const rd = new Map();
    for (const m of s.matchAll(/\b(?:from|join)\s+(?:public\.)?([a-z_][a-z0-9_]*)\b/gi)) {
      const t = m[1].toLowerCase();
      if (cols.has(t) && !rd.has(t)) rd.set(t, new Set([...cols.get(t)].filter((c) => word(c).test(s))));
    }
    reads.set(n, rd);
    const w = [];
    const add = (t, op, cs) => { t = t.toLowerCase(); if (cols.has(t)) w.push({ t, op, cols: new Set(cs.map((c) => c.trim().toLowerCase()).filter((c) => cols.get(t).has(c))) }); };
    for (const m of s.matchAll(/\bupdate\s+(?:public\.)?([a-z_][a-z0-9_]*)(?:\s+(?:as\s+)?[a-z_][a-z0-9_]*)?\s+set\s+([\s\S]*?)(?=\bwhere\b|\breturning\b|\bfrom\b|;|$)/gi)) {
      add(m[1], 'update', [...m[2].matchAll(/(?:^|,)\s*([a-z_][a-z0-9_]*)\s*=/gi)].map((x) => x[1]));
    }
    for (const m of s.matchAll(/\binsert\s+into\s+(?:public\.)?([a-z_][a-z0-9_]*)(?:\s+as\s+[a-z_]+)?\s*\(([^)]*)\)([\s\S]*?)(?=;|$)/gi)) {
      add(m[1], 'insert', m[2].split(','));
      const up = /\bdo\s+update\s+set\s+([\s\S]*?)(?=\bwhere\b|\breturning\b|$)/i.exec(m[3]);
      if (up) add(m[1], 'update', [...up[1].matchAll(/(?:^|,)\s*([a-z_][a-z0-9_]*)\s*=/gi)].map((x) => x[1]));
    }
    for (const m of s.matchAll(/\bdelete\s+from\s+(?:public\.)?([a-z_][a-z0-9_]*)/gi)) if (cols.has(m[1].toLowerCase())) add(m[1], 'delete', [...cols.get(m[1].toLowerCase())]);
    writes.set(n, w);
  }
  /* triggers: table -> [{ fn, before, ins, upd, del, cols (update of; empty = any) }] */
  const trg = new Map();
  for (const t of await q(`select c.relname tbl, p.proname fn, t.tgtype::int tt,
                                  coalesce((select array_agg(a.attname::text) from pg_attribute a where a.attrelid = t.tgrelid and a.attnum = any (t.tgattr)), '{}') as ucols
                             from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
                             join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal`)) {
    if (!trg.has(t.tbl)) trg.set(t.tbl, []);
    trg.get(t.tbl).push({ fn: t.fn, before: (t.tt & 2) !== 0, ins: (t.tt & 4) !== 0, del: (t.tt & 8) !== 0, upd: (t.tt & 16) !== 0, ucols: new Set(t.ucols) });
  }
  const fires = (w) => (trg.get(w.t) || []).filter((g) => (w.op === 'insert' && g.ins) || (w.op === 'delete' && g.del)
    || (w.op === 'update' && g.upd && (!g.ucols.size || [...w.cols].some((c) => g.ucols.has(c)))));
  /* the closure of `roots` over calls and fired triggers; `edges` notes how each function was reached */
  const closure = (roots, viaTriggers = true, leaves = []) => {
    const seen = new Set(); const st = [...roots];
    while (st.length) {
      const f = st.pop();
      if (seen.has(f) || !src.has(f)) continue;
      seen.add(f);
      if (leaves.includes(f)) continue;
      for (const c of calls.get(f) || []) st.push(c);
      if (viaTriggers) for (const w of writes.get(f) || []) for (const g of fires(w)) st.push(g.fn);
    }
    return seen;
  };
  const roots = [...new Set([...sqlFns(HS.HUNT_READ_SQL).filter((f) => !DOOR.includes(f)), 'hr_talents_engine_of'])];
  const settleFns = closure(roots, false);
  const readsOf = (fns) => {
    const out = new Map();
    for (const f of fns) for (const [t, cs] of reads.get(f)) {
      if (!out.has(t)) out.set(t, new Set());
      for (const c of cs) out.get(t).add(c);
    }
    return out;
  };
  const R = readsOf(settleFns);
  /* THE COMMIT (R-5): every call and fired trigger, the answers left out (not descended, not read) */
  const applyRoots = [...new Set(sqlFns(HS.HUNT_APPLY_SQL))];
  if (!applyRoots.length) throw new Error('lever-horizon-sweep: HUNT_APPLY_SQL names no public function (the commit side has no root)');
  const applyFns = new Set([...closure(applyRoots, true, Object.keys(ANSWERS))].filter((f) => !Object.hasOwn(ANSWERS, f)));
  const A = new Map();
  for (const [t, cs] of readsOf(applyFns)) {
    const only = [...cs].filter((c) => !(R.get(t) && R.get(t).has(c)));
    if (only.length) A.set(t, new Set(only));
  }
  return { src, calls, reads, writes, trg, fires, closure, roots, settleFns, R, applyRoots, applyFns, A, cols };
}

const acceptedFor = (verb, t, c, side, f) => ACCEPTED.find((a) => (a.col === t + '.' + c || a.col === t + '.*') && (!a.verbs || a.verbs.includes(verb)) && (!a.by || a.by.includes(f))
  && (!a.side || a.side === side));

/** The verdict over the chain in `db`: { rows: [{ verb, col, by, how }], red: [strings], stale: [cols] }. */
export async function sweep(db, root) {
  const M = await modelOf(db, root);
  const verbs = (await db.query(`select distinct proname from public.hr_client_rpc_baseline where grantee = 'authenticated' order by 1`)).rows.map((r) => r.proname);
  const near = (f, depth) => { const out = new Set([f]); let edge = [f]; for (let d = 0; d < depth; d++) { const nx = []; for (const x of edge) for (const c of M.calls.get(x) || []) if (!out.has(c)) { out.add(c); nx.push(c); } edge = nx; } return out; };
  const refuses = (verb) => [...near(verb, 2)].some((f) => REFUSAL.test(M.src.get(f) || ''));
  const heldTable = (t) => (M.trg.get(t) || []).some((g) => g.before && HORIZON.test(M.src.get(g.fn) || ''));
  const heldWriter = (f, t) => [...near(f, 1)].some((x) => HORIZON.test(M.src.get(x) || '') && (!HOLDS_ONLY[x] || HOLDS_ONLY[x].includes(t)));
  /* A HELPER HELD BY ITS CALLERS (1366-talents-in-hunt.sql: the walks, the hold's own row): every caller of `f` inside the verb's closure counts from
     the horizon, itself or through a call that does, BEFORE its first call of `f`. One caller that does not, or does it after, is no hold. */
  const heldBefore = (g, f) => {
    const s = M.src.get(g) || '', at = s.search(new RegExp('\\b' + f + '\\s*\\('));
    return at >= 0 && (HORIZON.test(s.slice(0, at)) || new RegExp(HORIZON.source).test(s.slice(at, at + 200).split(';')[0])
      || [...s.slice(0, at).matchAll(/\b(hr_[a-z0-9_]+)\s*\(/g)].some((m) => HORIZON.test(M.src.get(m[1]) || '')));
  };
  const heldByCallers = (f, fns) => { const by = [...fns].filter((g) => g !== f && (M.calls.get(g) || new Set()).has(f)); return by.length > 0 && by.every((g) => heldBefore(g, f)); };
  const rows = [], red = [], used = new Set();
  for (const verb of verbs) {
    const fns = M.closure([verb], true, VALUE_DOORS);
    for (const f of fns) for (const w of (VALUE_DOORS.includes(f) ? [] : M.writes.get(f) || [])) {
      const rc = M.R.get(w.t), ac = M.A.get(w.t);
      if (!rc && !ac) continue;
      for (const c of w.cols) {
        const side = rc && rc.has(c) ? 'read' : ac && ac.has(c) ? 'apply' : null;
        if (!side) continue;
        let how = null;
        if (refuses(verb)) how = 'REFUSES';
        else if (heldTable(w.t) || heldWriter(f, w.t) || heldByCallers(f, fns)) how = 'HOLDS';
        else { const a = acceptedFor(verb, w.t, c, side, f); if (a) { how = 'ACCEPTED'; used.add(a); } }
        rows.push({ verb, col: w.t + '.' + c, by: f, how, side });
        if (!how) red.push(`${verb} writes ${w.t}.${c} (in ${f}), which a settle reads (${side === 'read' ? 'the read' : 'the commit'}), with no hunt refusal, no horizon hold and no ACCEPTED reason`);
      }
    }
  }
  const stale = ACCEPTED.filter((a) => !used.has(a)).map((a) => a.col + (a.side ? ' (' + a.side + ')' : ''));
  return { rows, red: [...new Set(red)], stale, model: M };
}

/* THE PLAY (C-2, C-4, E-2, every verb 1130-lever-sweep.sql refuses, called the way a client calls it): a hero with its hunt open (the
   switches lit inside the rolled-back transaction) asks each verb that answers hunt_open, and each answers hunt_open and moves nothing; the
   same hero in town is not refused it (control). C-4: two stoke rules under two keys, then the FIRST key again: it answers its stored
   answer and the newer rule stands. Returns the problems. */
export async function play(db) {
  const problems = [];
  const one = async (s, p) => { const r = (await db.query(s, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
  const U = '000000c1-0000-4000-a000-00001130a001';
  const key = () => crypto.randomUUID();
  await db.query('begin');
  try {
    await db.query("update public.hr_flags set enabled = true where key in ('temper_steps', 'inner_flame')");
    await db.query('update public.hr_talent_config set live = true where id');
    await db.query('update public.hr_hunt_config set enabled = true where id');
    await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [U]);
    await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'lever-horizon-sweep play') on conflict (user_id) do nothing`, [U]);
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [U]);
    const c = await one('select public.hr_create_character(0)');
    if (!c || !(c.ok === true || c.created === true)) return [`HARNESS: hr_create_character answered ${JSON.stringify(c)}`];
    const item = await one('select item_id from public.hr_items order by item_id limit 1');
    const eslot = await one('select equip_slot from public.hr_temper_slots order by equip_slot limit 1');
    /* not the first ground, the tutorial's: a bar or Talent change there plays at once by design (3022-cellar-bar-at-once.sql) */
    const ground = 'millrace_sewer';
    const ASK = [
      ['hr_temper_rank', 'select public.hr_temper_rank(0, $1, 0, $2::uuid)', () => [eslot, key()]],
      ['hr_temper_seat', 'select public.hr_temper_seat(0, $1, 0, $2::uuid)', () => [eslot, key()]],
      /* a Reset and another build are made in town (1946-talent-roads.sql, the approved table; 1491 held the Reset) */
      ['hr_talent_reset', 'select public.hr_talent_reset(0, 0, $1::uuid)', () => [key()]],
      ['hr_talent_build_use', 'select public.hr_talent_build_use(0, 1, 0, $1::uuid)', () => [key()]],
      ['hr_companion_equip', 'select public.hr_companion_equip(0, null, true)', () => []],
      ['hr_flame_stoke_set', `select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, $1::uuid)`, () => [key()]],
    ];
    const ask = async (sql, args) => { await db.query('delete from public.hr_rate_counters where user_id = $1', [U]); return one(sql, args); };
    /* CONTROL, in town: none of them answers hunt_open (each may refuse for its own reasons: a quote, a node, a source) */
    await db.query('savepoint town');
    for (const [verb, sql, args] of ASK) {
      const r = await ask(sql, args());
      if (r && r.error === 'hunt_open') problems.push(`${verb}: CONTROL: answered hunt_open in town`);
    }
    await db.query('rollback to savepoint town');
    /* C-4: one key, one rule (in town) */
    const k1 = key();
    const r1 = await ask(`select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, $1::uuid)`, [k1]);
    const r2 = await ask(`select public.hr_flame_stoke_set('{"keep": "full"}'::jsonb, 0, $1::uuid)`, [key()]);
    const r3 = await ask(`select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 0, $1::uuid)`, [k1]);
    const kept = await one('select stoke->>\'keep\' from public.company_flame where user_id = $1', [U]);
    if (!r1 || r1.ok !== true || !r2 || r2.ok !== true) problems.push(`C-4: CONTROL: the two stoke rules answered ${JSON.stringify(r1)} / ${JSON.stringify(r2)}`);
    else if (kept !== 'full' || !r3 || r3.ok !== true || (r3.stoke && r3.stoke.keep) !== 'off') {
      problems.push(`C-4: a late retry of the first stoke key answered ${JSON.stringify(r3).slice(0, 160)} and left the rule ${kept}, want its stored answer and the newer rule (full) standing`);
    }
    /* the hunt open: every one answers hunt_open, and its table is unmoved */
    const e = await ask('select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [ground, '[]', key()]);
    if (!e || e.ok !== true) return [...problems, `HARNESS: hr_hunt_enter answered ${JSON.stringify(e).slice(0, 200)}`];
    const image = () => one(`select md5(concat_ws('|', (select jsonb_agg(t order by t.equip_slot) from public.hero_temper t where t.user_id = $1),
        (select jsonb_agg(t) from public.hero_talents t where t.user_id = $1), (select talent_auto from public.player_state where user_id = $1 and slot = 0),
        (select jsonb_agg(b order by b.id) from public.hero_talent_builds b where b.user_id = $1),
        (select jsonb_agg(r order by r.item_id) from public.player_item_rules r where r.user_id = $1),
        (select companion_equipped from public.player_state where user_id = $1 and slot = 0), (select stoke::text from public.company_flame where user_id = $1)))`, [U]);
    /* HELD, NOT REFUSED (1366-talents-in-hunt.sql, 1946-talent-roads.sql): the presses that only add answer in a hunt, and what the engine reads
       stays as the hunt was shown until the horizon (hr_talents_engine_of answers the hold) */
    await db.query("update public.player_state set level_xp = public.hr_char_xp_for_level(20) where user_id = $1 and slot = 0", [U]);
    const reads = () => one('select public.hr_talents_engine_of($1::uuid, 0)::text', [U]);
    const hand = await one('select d.discipline from public.hr_talent_disciplines d where d.role_key = public.hr_hunt_weapon_of($1::uuid, 0)', [U]);
    const road = await one('select id from public.hr_talent_roads where weapon = $1 order by ord limit 1', [hand]);
    for (const [verb, sql, args] of [
      ['hr_talent_learn', "select public.hr_talent_learn(0, $1, jsonb_build_object('steps', jsonb_build_object($2::text, 3)), '{}'::jsonb, null, $3::uuid)", () => [hand, road, key()]],
      ['hr_talent_auto_set', 'select public.hr_talent_auto_set(0, $1, $2, $3::uuid)', () => [hand, road, key()]]]) {
      await db.query('savepoint held');
      await db.query('delete from public.hunt_setup_holds');
      const shown = await reads();
      await db.query('update public.player_state set hp = 7 where user_id = $1 and slot = 0', [U]);
      const r = await ask(sql, args());
      if (await one('select hp from public.player_state where user_id = $1 and slot = 0', [U]) !== 7) problems.push(`${verb}: pressed in a hunt it moved the hero's Health (2260: a hero in a hunt is left alone)`);
      if (!r || r.ok !== true) problems.push(`${verb}: with the hero's hunt open it answered ${JSON.stringify(r).slice(0, 200)}, not ok`);
      if (await reads() !== shown) problems.push(`${verb}: pressed in a hunt it moved the build the engine plays before the horizon`);
      if (await one('select public.hr_talents_live_of($1::uuid, 0)::text', [U]) === shown) problems.push(`${verb}: CONTROL: the press changed nothing`);
      await db.query('rollback to savepoint held');
    }
    /* the locks and loot rules (4031-account-item-rules.sql, 1130's E-2 before it): the press is saved and shown at once, and the hunt reads the old
       one until the horizon. A copied plan writes through the same hand (hr_item_rule_put; tests/account-item-rules.mjs R3 plays all four). */
    for (const [verb, sql, args] of [
      ['hr_item_lock', 'select public.hr_item_lock(0, $1, true, $2::uuid)', () => [item, key()]],
      ['hr_item_lock_many', 'select public.hr_item_lock_many(0, $1::jsonb, true, $2::uuid)', () => [JSON.stringify([item]), key()]],
      ['hr_loot_rule_set', `select public.hr_loot_rule_set(0, $1, 'ignore', $2::uuid)`, () => [item, key()]]]) {
      await db.query('savepoint held');
      const hunt = () => one('select row_to_json(h)::text from public.hr_item_rule_hunt($1::uuid, 0, $2) h', [U, item]);
      const town = () => one('select concat(locked, loot_rule) from public.player_item_rules where user_id = $1 and slot = 0 and item_id = $2', [U, item]);
      const shown = await hunt(), was = await town();
      const r = await ask(sql, args());
      if (!r || r.ok !== true) problems.push(`${verb}: with the hero's hunt open it answered ${JSON.stringify(r).slice(0, 200)}, not ok`);
      if (await hunt() !== shown) problems.push(`${verb}: pressed in a hunt it moved the rule the hunt plays before the horizon`);
      if (await town() === was) problems.push(`${verb}: CONTROL: the press changed nothing`);
      await db.query('rollback to savepoint held');
    }
    const before = await image();
    for (const [verb, sql, args] of ASK) {
      const r = await ask(sql, args());
      if (!r || r.error !== 'hunt_open') problems.push(`${verb}: with the hero's hunt open it answered ${JSON.stringify(r).slice(0, 200)}, not hunt_open`);
    }
    if (await image() !== before) problems.push('a verb refused hunt_open moved what a settle reads');
  } finally {
    await db.query('rollback');
    await db.query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
  return problems;
}

const PLAY_VERBS = 6;
/* the play's plants (each restated over the whole chain, put back after) */
const PLAY_PLANTS = [
  { name: 'hr_talent_learn holds nothing (1366: a point learned in a hunt plays in the fight already shown)',
    fn: 'public.hr_talent_learn(integer,text,jsonb,jsonb,text,uuid)', find: '  perform public.hr_hunt_talents_hold(v_uid, p_slot);\n', replace: '' },
  { name: 'hr_talent_auto_set holds nothing (1366)',
    fn: 'public.hr_talent_auto_set(integer,text,text,uuid)', find: '  perform public.hr_hunt_talents_hold(v_uid, p_slot);\n', replace: '' },
  { name: 'the town Health trigger asks for no open hunt (2260: a Talent learned in a hunt heals the hero)', fn: 'public.hr_town_hp_whole()',
    find: '  if exists (select 1 from public.hunt_sessions h where h.user_id = v_user and h.slot = v_slot and h.ended_at is null) then\n    return null;\n  end if;\n', replace: '' },
  { name: 'hr_talent_reset is taken in a hunt (1810, the approved table: in town)',
    fn: 'public.hr_talent_reset(integer,bigint,uuid)', find: "  v_r := public.hr_hunt_open_refusal('talent_reset', v_uid, p_slot);\n", replace: '' },
  { name: 'hr_temper_rank answers an open hunt again (C-2, dark)', fn: 'public.hr_temper_rank(integer,text,bigint,uuid)',
    find: '  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);\n  if v_r is not null then return v_r; end if;\n', replace: '' },
  { name: 'hr_flame_stoke_set records its key no more (C-4: a late retry overwrites the newer rule)', fn: 'public.hr_flame_stoke_set(jsonb,integer,uuid)',
    find: '  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)\n    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;\n', replace: '' },
];
/* --selftest: each plant is one body restated (or one verb added) in a rolled-back transaction; each must turn the sweep red */
const PLANTS = [
  { name: 'the bar\'s hold trigger loses its horizon (hr_hunt_setup_hold: the setup held to now, so a bar change plays at once)',
    fn: 'public.hr_hunt_setup_hold()', find: 'hr_hunt_setup_hold_put(v_s, public.hr_hunt_seed_horizon(v_s.id))', replace: 'hr_hunt_setup_hold_put(v_s, now())' },
  { name: 'hr_imbue_apply loses its hunt_open refusal', fn: 'public.hr_imbue_apply(integer,text,text,bigint,uuid)',
    find: "'error', 'hunt_open'", replace: "'error', 'busy'" },
  { name: 'the account\'s one hand on locks and loot rules holds nothing (4031: a press plays in the fight already shown, E-2)', fn: 'public.hr_item_rule_put(uuid,integer,text,boolean,text,integer)',
    find: 'public.hr_hunt_seed_horizon(s.id)', replace: 'now()' },
  { name: 'hr_party_leave_together_set writes the leader\'s line directly again (C-2)', fn: 'public.hr_party_leave_together_set(integer,boolean,uuid)',
    find: '  perform public.hr_party_leave_together_put(v_uid, p_slot, p_on);', replace: '  update public.player_state set party_leave_together = p_on where user_id = v_uid and slot = p_slot;' },
  { name: 'hr_party_fall_together_set writes the second line directly (1913)', fn: 'public.hr_party_fall_together_set(integer,boolean,uuid)',
    find: '  perform public.hr_party_fall_together_put(v_uid, p_slot, p_on);', replace: '  update public.player_state set party_fall_together = p_on where user_id = v_uid and slot = p_slot;' },
  { name: 'hr_company_line_set writes every hero\'s line directly again (E-2)', fn: 'public.hr_company_line_set(text,text,uuid)',
    find: "        perform public.hr_party_leave_together_put(v_uid, v_slot, p_value = 'all_home');",
    replace: "        update public.player_state set party_leave_together = (p_value = 'all_home') where user_id = v_uid and slot = v_slot;" },
  { name: 'hr_companion_equip loses its hunt_open refusal (the companion\'s perk)', fn: 'public.hr_companion_equip(integer,text,boolean)',
    find: "    return public.hr_hunt_open_refusal('companion_equip', v_uid, p_slot); end if;", replace: '    return null; end if;' },
  { name: 'a NEW client verb writes the leader\'s line with no refusal and no hold (found by its column, not its name)', sql: `
      create function public.hr_zz_sweep_probe_line(p_slot int, p_on boolean) returns jsonb language plpgsql security definer
        set search_path = public, pg_catalog as $f$ begin
        update public.player_state set party_leave_together = p_on where user_id = auth.uid() and slot = p_slot;
        return jsonb_build_object('ok', true); end $f$;
      grant execute on function public.hr_zz_sweep_probe_line(int, boolean) to authenticated;
      insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values ('hr_zz_sweep_probe_line', 'p_slot integer, p_on boolean', 'authenticated', 'lever-horizon-sweep --selftest plant');` },
  /* THE COMMIT'S READS (Security 2026-12-06 R-5): each is read only by hr_hunt_apply_instance's closure, so the read-rooted sweep stayed green
     on it; `side: 'apply'` requires every red line to name the commit */
  { side: 'apply', name: 'hr_flame_stoke_set loses its hunt_open refusal (the stoke rule the commit\'s walk reads, S-74)', fn: 'public.hr_flame_stoke_set(jsonb,integer,uuid)',
    find: "  if v_s is not null then\n    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s)); end if;\n", replace: '' },
  { side: 'apply', name: 'a NEW client verb raises the company fire with no refusal (found by the commit\'s read of company_flame, not its name)', sql: `
      create function public.hr_zz_sweep_probe_fire(p_slot int) returns jsonb language plpgsql security definer
        set search_path = public, pg_catalog as $f$ begin
        update public.company_flame set height_mpts = height_mpts + 1000 where user_id = auth.uid();
        return jsonb_build_object('ok', true); end $f$;
      grant execute on function public.hr_zz_sweep_probe_fire(int) to authenticated;
      insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values ('hr_zz_sweep_probe_fire', 'p_slot integer', 'authenticated', 'lever-horizon-sweep --selftest plant');` },
  { side: 'apply', name: 'the task board\'s accept goes to a verb no ACCEPTED row names (a renamed hr_tally_accept: the rows are scoped by verb)', sql: `
      create function public.hr_zz_sweep_probe_task(p_slot int, p_task text) returns jsonb language plpgsql security definer
        set search_path = public, pg_catalog as $f$ begin
        update public.hero_tally_tasks set kills = 0 where user_id = auth.uid() and slot = p_slot and task_id = p_task;
        return jsonb_build_object('ok', true); end $f$;
      grant execute on function public.hr_zz_sweep_probe_task(int, text) to authenticated;
      insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values ('hr_zz_sweep_probe_task', 'p_slot integer, p_task text', 'authenticated', 'lever-horizon-sweep --selftest plant');` },
  /* lane/set-reds-1211e: the hero_tally_asks row (1203, S-94) is scoped by verb too: a NEW verb that raises a standing take is red */
  { side: 'apply', name: 'a NEW client verb raises a standing take no ACCEPTED row names (the commit lands hero_tally_asks: the row is scoped by verb)', sql: `
      create function public.hr_zz_sweep_probe_ask(p_slot int, p_task text) returns jsonb language plpgsql security definer
        set search_path = public, pg_catalog as $f$ begin
        update public.hero_tally_asks set from_user = user_id, from_slot = slot, declined_at = null where user_id = auth.uid() and slot = p_slot and task_id = p_task;
        return jsonb_build_object('ok', true); end $f$;
      grant execute on function public.hr_zz_sweep_probe_ask(int, text) to authenticated;
      insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values ('hr_zz_sweep_probe_ask', 'p_slot integer, p_task text', 'authenticated', 'lever-horizon-sweep --selftest plant');` },
  { side: 'apply', name: 'hr_piece_auto_open also turns Keep Going on (1510: its rows name user_id and rares_auto_open alone)', fn: 'public.hr_piece_auto_open(integer,boolean)',
    find: 'do update set rares_auto_open = excluded.rares_auto_open,', replace: 'do update set rares_auto_open = excluded.rares_auto_open, keep_going = true,' },
  { name: 'hr_piece_store marks a Rare mid-hunt again (1627-rare-storage-town.sql: Storage is in town, its hunt_open refusal gone)', fn: 'public.hr_piece_store(integer,uuid[],boolean)',
    find: "'error', 'hunt_open', 'hunt', v_s.hunt_id", replace: "'error', 'busy', 'hunt', v_s.hunt_id" },
  { name: 'a Tavern round\'s hours count from now in a hunt (1629-round-bonus.sql: hr_town_show loses its seed-horizon hold)', fn: 'public.hr_town_show(integer,text,bigint,uuid)',
    find: 'greatest(now(), coalesce(max(h.until_at), now()),\n                                (select max(public.hr_hunt_seed_horizon(o.id)) from public.hunt_sessions o where o.user_id = v_uid and o.ended_at is null)) as at',
    replace: 'greatest(now(), coalesce(max(h.until_at), now())) as at' },
  { name: 'a NEW client verb turns Mossback\'s Mark on (the hr_world_boss_accounts rows are scoped by verb)', sql: `
      create function public.hr_zz_sweep_probe_mark(p_slot int) returns jsonb language plpgsql security definer
        set search_path = public, pg_catalog as $f$ begin
        update public.hr_world_boss_accounts set buff_until = now() + interval '1 day' where user_id = auth.uid();
        return jsonb_build_object('ok', true); end $f$;
      grant execute on function public.hr_zz_sweep_probe_mark(int) to authenticated;
      insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values ('hr_zz_sweep_probe_mark', 'p_slot integer', 'authenticated', 'lever-horizon-sweep --selftest plant');` },
];

async function main() {
  const { bootReplay, closeReplays, ROOT } = await import('./schema-replay.mjs');
  let db;
  try { ({ db } = await bootReplay({})); } catch (e) { console.error(`✗ HARNESS: the chain would not replay: ${String(e.message).slice(0, 400)}`); process.exit(2); }
  const one = async (s, p) => { const r = (await db.query(s, p)).rows[0]; return r ? Object.values(r)[0] : undefined; };
  try {
    if (process.argv.includes('--selftest')) {
      let bad = 0;
      const clean = await sweep(db, ROOT);
      if (clean.red.length || clean.stale.length) { console.error(`✗ CONTROL: the clean chain is red: ${clean.red.length + clean.stale.length}`); bad++; }
      else console.log(`✓ CONTROL: the clean chain is green (${clean.rows.length} settle-read writes judged)`);
      for (const p of PLANTS) {
        await db.query('begin');
        try {
          if (p.sql) await db.exec(p.sql);
          else {
            const def = String(await one('select pg_get_functiondef($1::regprocedure)', [p.fn])).split('\r').join('');
            if (def.split(p.find).length !== 2) { console.error(`✗ plant "${p.name}": its anchor is not in ${p.fn} exactly once`); bad++; continue; }
            await db.exec(def.replace(p.find, () => p.replace));
          }
          const v = await sweep(db, ROOT);
          if (p.side === 'apply' && (!v.red.length || v.red.some((r) => !r.includes('(the commit)')))) {
            console.error(`✗ plant "${p.name}": want red on the commit's reads alone, got ${v.red.length} red: ${(v.red.find((r) => !r.includes('(the commit)')) || 'none').slice(0, 200)}`); bad++;
          } else if (v.red.length || v.stale.length) console.log(`✓ red on: ${p.name}\n    ${(v.red[0] || 'stale ' + v.stale[0]).slice(0, 220)}`);
          else { console.error(`✗ stayed GREEN on: ${p.name}`); bad++; }
        } finally { await db.query('rollback'); }
      }
      const cleanPlay = await play(db);
      if (cleanPlay.length) { console.error(`✗ CONTROL: the play is red on the clean chain: ${cleanPlay[0]}`); bad++; }
      for (const p of PLAY_PLANTS) {
        const def = String(await one('select pg_get_functiondef($1::regprocedure)', [p.fn])).split('\r').join('');
        if (def.split(p.find).length !== 2) { console.error(`✗ plant "${p.name}": its anchor is not in ${p.fn} exactly once`); bad++; continue; }
        await db.exec(def.replace(p.find, () => p.replace));
        try {
          const pr = await play(db);
          if (pr.length) console.log(`✓ the play is red on: ${p.name}\n    ${pr[0].slice(0, 220)}`);
          else { console.error(`✗ the play stayed GREEN on: ${p.name}`); bad++; }
        } finally { await db.exec(def); }
      }
      const n = PLANTS.length + PLAY_PLANTS.length;
      console.log(bad ? `lever-horizon-sweep --selftest: ${bad} plant(s) survived` : `lever-horizon-sweep --selftest: all ${n} plants caught`);
      process.exit(bad ? 1 : 0);
    }
    const v = await sweep(db, ROOT);
    if (process.argv.includes('--list')) {
      const by = new Map();
      for (const r of v.rows) { const k = r.col + '  ' + (r.how || 'RED'); if (!by.has(k)) by.set(k, new Set()); by.get(k).add(r.verb); }
      for (const [k, vs] of [...by].sort()) console.log(k.padEnd(60), [...vs].sort().join(' '));
      console.log(`read roots: ${v.model.roots.join(' ')}; ${v.model.settleFns.size} settle functions`);
      console.log(`commit roots: ${v.model.applyRoots.join(' ')}; ${v.model.applyFns.size} functions (answers not descended: ${Object.keys(ANSWERS).join(' ')})`);
    }
    for (const r of v.red) console.error('✗ ' + r);
    for (const c of v.stale) console.error(`✗ ACCEPTED row ${c} is stale: no client verb writes it any more (drop the row)`);
    const n = new Set(v.rows.map((r) => r.verb)).size;
    const pr = await play(db);
    for (const p of pr) console.error('✗ PLAY: ' + p);
    if (v.red.length || v.stale.length || pr.length) { console.error(`lever-horizon-sweep: ${v.red.length + v.stale.length + pr.length} problem(s)`); process.exit(1); }
    console.log(`✓ the play: ${PLAY_VERBS} verbs answer hunt_open with the hero's hunt open, none in town; a stoke key replays its answer (C-4)`);
    console.log(`✓ lever-horizon-sweep: ${v.rows.length} settle-read writes by ${n} client verbs, each refused in a hunt, held to the horizon or ACCEPTED`);
    process.exit(0);
  } finally { await db.close?.(); await closeReplays?.(); }
}

if (isMain(import.meta.url)) main();
