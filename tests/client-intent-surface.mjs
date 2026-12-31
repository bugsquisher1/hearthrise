#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/client-intent-surface.mjs — WHAT THE CLIENT CAN SAY TO THE SERVER, WHOLE.
//
//   node tests/client-intent-surface.mjs             the guard
//   node tests/client-intent-surface.mjs --selftest  planted shapes must go RED / stay GREEN
//
// mutant-anchors: none — the proof plants into in-memory file maps, never the tree
//
// CLAUDE.md §1: the client sends INTENTS and renders what the server returns.
// The old client's write censuses (gold/gem/inventory sites, farm gestures,
// settle-first callers, per-feature RPC callers) retired with it on 2026-10-17;
// this pins the rebuilt client's WHOLE surface instead, so a new intent is a
// deliberate edit to the list below, never a line that slipped in:
//   IS-1  every RPC the client names (`rpc('<name>'`) is on CLIENT_RPCS;
//   IS-2  the edge is called with the character's slot and nothing else
//         (`accrue({ slot: this.slot })`), or with the hunter's ask src/session/hunt-ask.js
//         builds (the slot and the version held whole, a selector), or — in CharacterSession.edgeIntent
//         only — with the body src/session/edge-intents.js builds; the session's
//         catch-up layer (src/session/catch-up.js, lane/c-tick-span) forwards the
//         body it was handed as it is, or under a new intentId, and nothing else;
//   IS-5  that builder's EDGE_INTENTS is exactly CLIENT_EDGE_INTENTS below
//         (each verb with the only fields it may carry: names and counts), no
//         field is named like a value (price, gold, cost, total, amount, ask),
//         every edgeIntent('<verb>' call names a pinned verb, and every pinned
//         verb is called somewhere (a stale entry is a standing permission);
//         its MARKET_FIELDS (the `market` object's subfields per market verb) is
//         exactly CLIENT_MARKET_FIELDS, and no subfield is named like a value but
//         the ONE declared price (CLIENT_PRICE_DECLARATIONS: the seller's
//         market_list ask_each, bounded by the server; the buyer sends none);
//   IS-3  ONE server link: `fetch(` appears only in src/session/server.js, and no
//         client module reaches PostgREST tables or RPCs through supabase-js
//         (`.from(`, `.rpc(`) — the client's only use of supabase-js is auth and
//         the push channel;
//   IS-4  non-vacuity: the client tree is read, and each allowed RPC is named;
//   IS-6  the link reaches exactly the Edge Functions on CLIENT_FUNCTIONS (the
//         engine, and the bug-report bridge that files a player's report).
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT_DIRS = ['src/app', 'src/session', 'src/shell', 'src/net', 'src/world', 'src/platform', 'src/render', 'src/hunt-view', 'src/social'];
const LINK = 'src/session/server.js';
/* The session's catch-up retry (a settle_first refusal mid-hunt, asked again under a NEW key): a pass-through. */
const CATCH = 'src/session/catch-up.js';
/* THE HUNTER'S ASK (lane/c-watched-settle-cost, 2026-11-10): the slot and, for a hunter, the version its record holds whole
   (have: a selector the server compares with its own row to leave out a copy of the caller's own character; never a value,
   request.js readHave). One builder, pinned to exactly its two shapes; only CharacterSession sends what it builds. */
const ASK = 'src/session/hunt-ask.js';
/* ...and, for the viewed poll of a running prediction, `confirm: true` (lane/c-settle-flush), or `'end'` for one that played a hunt's end
   (lane/qa12-hallend): a selector too (request.js readConfirm, exactly those two) that lets the settle answer the check and save at the flush; it never reaches a value. */
const ASK_BUILDER = 'exportfunctionaskBody(slot,huntOpen,wholeAt,confirm){constb=huntOpen&&Number.isSafeInteger(wholeAt)&&wholeAt>=0?{slot,have:wholeAt}:{slot};returnhuntOpen&&(confirm===true||confirm===\'end\')?{...b,confirm}:b;}';

/* The client's whole RPC surface, each with what it is for. */
export const CLIENT_RPCS = Object.freeze({
  hr_load: 'the full read of one character (CharacterSession.load)',
  /* YOUR ACCOUNT (1322-account-privacy.sql; src/session/account-privacy.js): each keyed on auth.uid(), no account, date or value sent. */
  hr_account_delete_request: 'ask to delete the caller\'s own account: the typed word and a key; the server reads a fresh password sign-in off the token and sets the date',
  hr_account_keep: 'cancel the caller\'s own waiting deletion: a key only',
  hr_account_export: 'the caller\'s own data as the server builds it: no argument',
  hr_boot: 'the page\'s start read and a return\'s read: the roster (every owned slot as hr_load answers it), the open heroes\' push bases (the caller\'s own memo rows) and the social snapshot, in ONE answer; slots only, no value (AccountSession.roster, _back; 1183-boot-one-read.sql)',
  /* THE GAME MASTER (2027-03-13-gm-tools.sql; src/session/gm-intents.js, loaded only once the server says `gm`): each refuses everyone without the server-written row. */
  hr_gm_online: 'who is online or playing; names, ground or job, Level',
  hr_gm_record: 'the Game Master\'s own journal, a page of it: a row to read before, and whether the looks are listed',
  hr_gm_account: 'one account and its heroes, by its id: no email, no address',
  hr_gm_items: 'one account\'s sold, broken down, found and traded items, a page of them',
  hr_gm_return: 'check (writes nothing) or give back one item from its owner\'s own ledger row: the row, the item, a reason and a key; what it is and what is taken back are the server\'s',
  hr_gm_return_undo: 'a return\'s id, a reason and a key',
  hr_gm_switches: 'nothing: the features that can be turned off',
  hr_gm_switch: 'one feature on the server\'s list, on or off, a reason and a key',
  hr_gm_find_state: 'nothing: the rounds of Find the Game Master',
  hr_gm_find_start: 'the Game Master\'s own hero and a key: the length, the winners and the title are the server\'s',
  hr_gm_find_end: 'a round\'s id and a key',
  hr_gm_deaths: 'a number of hours, 1 to 720, and whether the page gives or takes back',
  hr_gm_scroll_give: 'the ids of deaths the server recorded, a reason and a key; whose they were and what each cost are the server\'s',
  hr_gm_scroll_take: 'the same ids, a reason and a key',
  hr_mold_fill: 'the caller\'s own hero slot, one of its molds and how many of each part; the server holds the recipe and takes only what is held and fits',
  hr_mold_empty: 'the caller\'s own hero slot and one of its molds; what comes back is the server\'s record of what went in',
  hr_forge: 'the caller\'s own hero slot, a mold and an item of its own, and the fee it was shown, which must be the server\'s; the Traits are the server\'s to draw',
  hr_forge_pick: 'the caller\'s own hero slot, an item the Hearth holds for it and one of the two Traits the server drew',
  hr_scroll_use: 'the caller\'s own hero slot and one scroll\'s id; what it gives back is the server\'s record of that death',
  hr_scroll_seen: 'the caller\'s own line about new scrolls, closed: a hero slot',
  hr_return_seen: 'the caller\'s own line about a returned item, closed: its hero slot and the line\'s id',
  hr_gm_hero: 'one hero as the server holds it, by a name or an account id and slot',
  hr_gm_mute: 'mute an account\'s chat for a set time, with a reason',
  hr_gm_unmute: 'lift a mute, with a reason',
  hr_gm_ban: 'ban an account, with a reason; hr_admitted reads it',
  hr_gm_unban: 'lift a ban, with a reason',
  hr_gm_say: 'one server-wide line, stamped Game Master by the server',
  hr_gm_grant_gold: 'gold to the caller\'s own walled account, clamped; the slot and a reason, never an account',
  hr_gm_grant_item: 'an item to the caller\'s own walled account, clamped; the slot and a reason, never an account',
  hr_gm_grant_level: 'a Level to the caller\'s own walled account, raise-only; the slot and a reason, never an account',
  /* 1326-player-reports.sql: the reports list, Close with a note, and the forced rename (1275) through the GM's door, each journalled. */
  hr_gm_reports: 'the reports players filed, open ones or all, with the line the server copied',
  hr_gm_report_close: 'close a report with a note; refused on a report the GM is part of',
  /* 2060-gm-events.sql: the Events page (src/shell/windows/game-master-events.js), each through the GM's door. */
  hr_gm_event_list: 'the events set on the page, coming and past, and the built-in ones',
  hr_gm_notice_list: 'nothing: what was announced, answered to an unlocked Game Master alone',
  hr_gm_notice_send: 'check (writes nothing) or say one notice: its kind, words, start and length, which places, the Discord text and a key; the server\'s clock, word check and ping rule judge it',
  hr_gm_notice_move: 'a planned shutdown\'s id, its new start and length, a key',
  hr_gm_notice_end: 'a notice\'s id and a key',
  hr_gm_event_make: 'check (writes nothing) or schedule one event: a type, a size the server clamps, a start and an end, its names and lines, its decorations and a key; the server\'s clock and clash rule judge it',
  hr_gm_event_end: 'stop an event or move its end, never into what the server has paid or shown: an id, an end or none, and a key',
  /* 2181-bug-digest.sql: the Bug Reports page (src/shell/windows/game-master-bugs.js), each through the GM's door. */
  hr_gm_bug_digest: 'the summaries of bug reports, what waits and what was spent',
  hr_gm_bug_digest_run: 'ask for one summary now, under the server\'s spending caps: a key alone',
  hr_gm_bug_digest_set: 'turn the daily summary on or off: a yes or no and a key',
  hr_gm_rename: 'take back one hero\'s name (or the account\'s), with a reason; 50 a day',
  hr_report_player: 'report another player: a slot, the other player\'s id and hero slot, a reason id, a chat or whisper line id, an optional note and a key; never a line\'s text (src/social/player-report.js sendReport)',
  hr_create_hero: 'make the hero in an owned slot with its name, four dye indices and the starter set picked, all or nothing (AccountSession.create)',
  hr_death_facts: 'a read: what a death in one of this account\'s own hunts was made of, for the hunt report\'s button; a session id; writes nothing (src/shell/why-died.js, 2200)',
  hr_death_replay: 'a read: the last half minute before each death of a hunt the caller could read, for Watch Replay on the hunt report; writes nothing (src/shell/death-replay.js, 2700)',
  hr_arena_ranked: 'a read: this account\'s arena rating, rank and record this season, and the fifty highest; writes nothing (src/session/arena.js, 3201)',
  hr_arena: 'a read: this account\'s arena party and last ten practice fights, and three other saved parties to fight; writes nothing (src/session/arena.js, 3200)',
  hr_hunt_log: 'a read: this account\'s kills a monster and items obtained a ground, for the Hunts window; writes nothing (src/session/hunt-records.js, 1647)',
  hr_hunt_records: 'a read: this hero\'s newest hunts on one ground, for the Depth Guide\'s Recent Hunts; writes nothing (src/session/hunt-records.js, 1643)',
  hr_account_coach: 'the account\'s tutorial cards read and taught: card ids added as a bounded union, never a whole list to replace (src/session/account-coach.js)',
  hr_put_client_states: 'the allowlisted display residue of every open hero of the account, one put a burst (src/session/residue-put.js; CharacterSession.flushResidue)',
  hr_frame_rebase: 'the next pushed frame to one of the caller\'s own heroes is whole: a join, or a delta with no copy to build on; one slot, deletes only its own push memo, no value (CharacterSession._rebase; 1076-frame-delta.sql)',
  hr_action_set_options: 'the per-hero hunt settings intent, catalogue-validated and refused not clamped (CharacterSession.setHuntOptions)',
  hr_hunt_target_kind_set: 'the hero’s First target on one hunt ground, a ground id and a monster id or none; the server checks the kind against its catalogue of that ground, refused not clamped, no value (target-intents.js setTargetKind; 2027-04-22-target-kind.sql)',
  hr_action_set_copy:'copy one character\'s hunt settings onto another of the caller\'s characters; moves no value (CharacterSession.copyHuntSettingsTo)',
  hr_hunt_leave: 'leave the running hunt; the server settles and ends it (CharacterSession.leaveHunt)',
  hr_hunt_analyzer: 'a read: the server\'s analyzer of one of this hero\'s own sessions (the slot and a session id), once per page for the hunt a yard took over, so its away card keeps its Gold, Kills and Best find (past-hunt.js askPastHunt); rate-gated, nothing moves',
  /* Trade between players (1092-market-reserved.sql, lane/a29-trade; 13-market.md 2.10): an offer is a Weighhouse listing reserved for one
     player, so every rule is the market's; the take and the seller's cancel are the market's own engine verbs (market_buy, market_cancel). */
  hr_daily_claim: 'claim the account\'s Premium daily reward: the slot, the number of the reward the player saw and, which of that day\'s choices; the server holds the day, the count, Premium and the goods, and pays a number once (daily-reward.js claimDaily; 3593-daily-rewards.sql)',
  hr_offer_send: 'offer a Storage stack to one player: the slot, the item, a count, the seller\'s own price each (bounded between the shop\'s bid and the ceiling) and the name the player typed, which the SERVER resolves; a fresh key (offer-intents.js sendOffer)',
  hr_offer_decline: 'send an offer made to this account back to its maker: the slot and the listing id, with a fresh key; nothing of the caller\'s moves (offer-intents.js declineOffer)',
  hr_offer_view: 'a read: the offers made to this account and the ones it made, the other player named by the server (offer-intents.js readOffers); rate-gated, nothing moves',
  /* Combat training (the designer's 2026-11-13 spec; server half lane/c-combat-training). */
  hr_training_start: 'train one combat skill at the yard or on the house dummy: the slot, a skill id, the place and the hourly fee the player saw, with a fresh key; the server re-quotes on its clock and charges each hour (training-intents.js)',
  hr_house_dummy_unlock: 'unlock one skill on the account\'s house dummy at the price the player saw, with a fresh key; the server gates, prices and debits it (training-intents.js)',
  hr_training_gear_buy: 'buy one training item from the Arms Master: the slot, the item id and the price the player saw, with a fresh key; the server prices it from its catalogue, refuses quote_changed, a bound row and past the account\'s day (training-intents.js buyGear; 2027-04-23-training-gear.sql)',
  hr_training_gear_open: 'open one sealed training item of the hero\'s into its bank for that skill: the slot and the item id, with a fresh key; the server takes it from the bag or Storage (training-intents.js openGear)',
  hr_training_gear_switch: 'the hero\'s own "Use the training item" switch for one skill: the slot, a skill id and on/off, with a fresh key; no value (training-intents.js useGear)',
  hr_job_then_set: 'the combat skill the hero trains when a town job finishes by itself, or null for off: the slot, a skill id the server checks against its training grounds, with a fresh key; no price, count or job is sent and no value moves (job-then-intents.js setJobThen; the start is hr_job_then_start on the server, 1687-job-then-train.sql)',
  hr_job_queue_add: 'line a job up behind the one the hero works: the slot, a recipe id and an amount, with a fresh key; nothing is taken or priced here, and the start asks the server\'s own quote on its clock (job-queue.js queueAdd; 3621-work-queue.sql)',
  hr_job_queue_drop: 'take a lined-up job off the queue again: the slot and the queued row\'s id; only the caller\'s own row goes and no value moves (job-queue.js queueDrop; 3621-work-queue.sql)',
  hr_hunt_after_set: 'what the hero does when a hunt ends on its own: the slot, a choice id the data lists and, for training, a skill id, with a fresh key; no price, count or job is sent and no value moves (hunt-after-intents.js setHuntAfter)',
  /* Tyler's first playtest (10-18): going hunting and the home storage, both live, reviewed server verbs. */
  hr_hunt_enter: 'go hunting with names and counts of own supplies; band, stamina and stock are the server’s (CharacterSession.enterHunt; CharacterSession.huntAgain, the Hunt Again card)',
  hr_bank_move: 'move a stack between the bag and the home storage, value-neutral (CharacterSession.moveStorage)',
  /* The UX flow audit 2026-11-11 (2027-04-13-bank-move-many.sql): ids and a direction, WHOLE stacks at the server’s own count, all or nothing. */
  /* CARRY ON (1024-carry-on.sql, Tyler RULED 27-1): the plan is a read; the press names slots, the gold figure the player was shown and a key */
  hr_carry_on_plan: 'what one Carry on press would do for each of the caller\'s own heroes: the slots, nothing else; a read, nothing moves (carry-on-intents.js carryOnPlan)',
  hr_hero_plan_set: 'this hero\'s plan ground, a ground id or null; the server checks it against its catalogue and edits an own party\'s ground in town (company-intents.js setHeroPlan; 1051-company-start.sql)',
  hr_hunt_depth_limit_set: 'how deep this hero\'s party may go, a whole Depth inside the catalogue\'s bounds; refused not clamped, the party leader\'s only, plays from the next hunt (danger-intents.js setDepthLimit; 1929-depth-limit.sql)',
  hr_hunt_back_cancel: 'Stay in Town: a slain hero waiting to go back to its hunt no longer does; the slot and a key, nothing else, and it moves no value (danger-intents.js stayInTown; 3602-hero-back.sql)',
  hr_ground_setup_set:'this ground points at one of this hero\'s saved Setups: a ground id and a Setup number the server checks against its rows (company-intents.js setGroundSetup)',
  hr_party_lead_set: 'pin (or unpin) the leader of a party of this account\'s own heroes: an own hero\'s slot or null; the server refuses any other party (company-intents.js setPartyLead)',
  hr_party_lead_give: 'the party\'s leader hands the lead to another seat of that party, in town: a seat number the server checks under the party lock (not_leader / bad_seat / party_hunting); moves no value (party-intents.js giveLead; 1207-party-lead-give.sql)',
  hr_hunt_party_join_with: 'a friend\'s party invite answered with this account\'s share of the four: the invite id and own slots in join order; the server seats the share, passes over a hero that cannot come and steps the inviter\'s newest seats out in town; moves no value (party-intents.js joinWith; 1238-party-join-with.sql)',
  hr_hunt_leave_join: 'the same Join pressed on a hero out hunting: the invite id, the bring list and the own slots that come home; the server sends them home and joins once they are, page open or closed; moves no value (party-intents.js leaveThenJoin; 1268-leave-then.sql)',
  hr_hunt_leave_invite: 'an invite pressed on a hero out hunting: the target\'s account id and hero (or a name); the server brings the hero home first only when the invite needs it, then invites; moves no value (party-intents.js leaveThenInvite; 1268-leave-then.sql)',
  hr_company_line_set: 'one plan line for the caller\'s whole company: wear_upgrades on or off, if_one_falls hunt_on or all_home, keep_going on or off (the Carry on press given in advance, 1186-keep-going.sql); a line and a word, no slot, value or price (carry-on-intents.js setCompanyLine; 1051-company-start.sql)',
  hr_carry_on: 'ONE press sends the caller\'s own heroes back to their last hunt through the existing doors: the slots (or none for the account), the Blessings gold the plan showed (it only refuses: quote_changed) and a key; no ground, count, item or price (carry-on-intents.js carryOn)',
  /* Tyler RD-Q6 a (1053-recruits.sql): a GRANT once an account. The Level, XP, jobs, slots, kit and colors are the server's. */
  hr_recruit_company: 'the recruit press, once an account: a name the player typed (or none: the server names that recruit) and a practice set id (or none: the offered job; 1214-recruit-way-pick.sql) for each recruit and a key; no Level, XP, slot or count (recruit-intents.js recruitCompany)',
  hr_bank_wear: 'one unit the account holds in Storage onto its own hero with a full Inventory; what comes off goes to Storage, value-neutral, all or nothing (storage-intents.js wearStored)',
  hr_bank_move_many: 'move many whole stacks between the bag and the home storage in one call, value-neutral, all or nothing (storage-intents.js moveStorageMany)',
  hr_key_ring_store: 'move a count of one chest key off this hero\'s Key Ring into the home storage, value-neutral (storage-intents.js storeRingKey)',
  hr_item_give: 'give a count of one bag stack to another hero of the same account, value-neutral, never across accounts (storage-intents.js giveItem; 1456-item-give.sql)',
  hr_item_give_many: 'give counts of several bag stacks to another hero of the same account in one call, all or none, value-neutral (give-many.js; 1991-item-give-many.sql)',
  /* Tyler 2026-12-23 "yes as long as it's not much work" (1992-store-buyback.sql): a sale's id and an item; count and price are the server's journal's. */
  hr_buyback_view: 'read-only: the account\'s own sales to the store in the last hour, not bought back (buyback-intents.js askSales)',
  hr_store_buyback: 'buy one of those lines back whole, once, at exactly the price the store paid; refuses buyback_gone (buyback-intents.js buyBack)',
  /* Tyler 2026-11-02 "Yes, add a press" (2027-02-21-hunt-carry-in.sql): an item id and a count; catalogue, stock and the open hunt are the server’s. */
  hr_hunt_restock: 'carry a hunt supply from this hero\'s bag into its running hunt, value-neutral, one key moves once (carry-intents.js carryIntoHunt)',
  hr_hunt_equip: 'a hunting hero puts on pieces from its own bag (slot -> item id), armor freely and the weapon only for one of its type; value-neutral, goes on at the seed horizon, one key moves once (hunt-equip.js huntEquip; 1175-hunt-equip.sql)',
  /* The alpha windows (2026-10-18; CONFLICTS.md): staged for the server lane, refused as http_404 until it lands. */
  hr_item_lock: 'lock or unlock an item so no bulk sale can name it (CharacterSession.lockItem)',
  hr_item_lock_many: 'lock or unlock many items in one call, all or nothing; moves no value (storage-intents.js lockItems)',
  hr_loot_rule_set: "an item's loot plan (keep in bag / deposit in storage / sell) or its pickup filter (do not pick up); a name and a word, the server validates it (CharacterSession.setLootRule)",
  /* Tyler 2026-10-25 (2027-01-23-loot-dispatch.sql): a slot and a key; the plans, bag, bid and Storage room are the server’s. */
  hr_loot_plan_copy: "this hero takes the loot plan of another hero of the same account: two slots, no item, count or price; the server reads both heroes under the caller's own account (loot-intents.js copyLootPlan; 2027-04-24-loot-plan-copy.sql)",
  hr_loot_dispatch: "run this hero's loot plans in town: deposit and sell the planned stacks; names no item, count or price (loot-intents.js dispatchLoot)",
  hr_hunt_preset_save: 'snapshot the action set and gear as a setup (CharacterSession.savePreset)',
  hr_hunt_preset_apply: 'put a saved setup back on (CharacterSession.applyPreset)',
  /* Ruling C4 (2026-11-15-preset-names.sql): a slot, a preset number and a name; the server owns the name rule. */
  hr_hunt_preset_rename: 'rename one of this character’s saved setups (preset-intents.js renameSetup)',
  /* The Hunt prep builder (2027-04-13-hunt-preset-read.sql): a slot and a preset number, a read of that setup's bar and options, 60 a minute. */
  hr_hunt_preset_read: 'one saved setup’s bar and options, the hr_hunt_settings_view shape, a read (preset-read.js readPreset)',
  hr_hunt_preset_delete: 'remove one of this character’s saved setups (preset-intents.js deleteSetup)',
  hr_action_set_rename: 'name the action set the bar shows (preset-intents.js renameActionSet)',
  hr_account_items: 'where an item is across this account, a read (AccountSession.findItems)',
  /* The Roll of Honor (2027-02-12-leaderboard-heroes.sql): a board id and a row count; places, names and numbers are the server’s. */
  hr_boss_trials: 'one Boss Trials board of the week, its best heroes, this account\'s own best and tries left: a read (boss-trials.js readTrials, 3281)',
  hr_leaderboard: 'one board of the Roll of Honor: its top heroes and this account\'s own heroes on it, a read (honor-roll.js readBoard)',
  /* The party (S1, 2026-10-23-hunt-party.sql): slot + party id or seat only; no user id crosses. */
  hr_hunt_party_leave: 'leave this character’s party (CharacterSession.leaveParty)',
  hr_hunt_party_kick: 'the leader removes the member in a seat (CharacterSession.kickSeat)',
  /* The party UI's asks (CONFLICTS.md 2026-10-18 party UI): staged, refused as http_404 until the server lands them. */
  hr_hunt_party_invite: 'invite a character by its display name; the server resolves it (CharacterSession.inviteByName)',
  hr_hunt_party_invite_cancel: 'take back an open invitation of this character’s party by its id, sent by this account or while its hero leads (party-intents.js cancelInvite)',
  hr_hunt_party_accept: 'accept an invite to this character by its id (CharacterSession.answerInvite)',
  hr_hunt_party_decline: 'decline an invite to this character by its id (CharacterSession.answerInvite)',
  hr_hunt_party_start: 'the leader picks the ground and starts the party hunt, each member on its own saved setup, all or none (party-intents.js startPartyHunt)',
  /* The one-way party flow (2026-10-28-party-flow.sql): an own character by slot, the leader's disband; slot only, no user id. */
  hr_hunt_party_invite_own: 'seat one of this account’s own characters, by slot, in this character’s party at once (party-intents.js inviteOwn)',
  hr_hunt_party_disband: 'the leader closes its party in town (party-intents.js disbandParty)',
  hr_hunt_party_invite_player: 'invite the player a menu targets by the server account id it carries (+ slot); same checks as the named invite (party-intents.js invitePlayer)',
  /* Call out (2027-03-12-boss-call.sql): a slot, a catalogue id and the price shown; the fee, the count and the party are the server’s. */
  hr_boss_call: 'a series of called fights (the count bounded by the server, bad_fights): every seat pays the first fight, its own stamina and the server\'s fee, and enters the room, every member or none; a stale price is quote_changed (boss-intents.js callOut)',
  hr_boss_call_view: 'the call as the server prices it (one fight\'s stamina and fee, the slider\'s top, each count\'s total), read while the ground\'s page is open (boss-quote.js readCall)',
  hr_boss_hall_enter: 'a hero alone, or a party\'s leader with every member, spends one of the hall\'s keys and enters its room; the server names the key (boss-intents.js openHall)',
  hr_hunt_party_warn: 'the leader, before Start, tells the seats under a ground, or takes it back (no ground: the pick dropped); a catalogue ground or null only, display notices, no value (party-intents.js warnPartyGround, dropPartyPick; 1115-far-pick-taken-back.sql)',
  hr_party_hold_set: 'the leader picks who holds the pack, a seat or null for take turns; the server checks leader, seat and tank (party-intents.js setHoldSeat; 2026-12-08-party-hold.sql)',
  hr_party_leave_together_set: 'this hero\'s own line "If one comes home", a yes/no, which is its party\'s one rule while it leads; no other hero is named (party-intents.js setLeaveTogether; 2026-12-18-party-leave-together.sql, 1093-party-rule.sql)',
  hr_party_fall_together_set: 'the second line, "When a Hero Dies or a Bag Fills": the same shape as the first, a yes/no of this hero\'s own, its party\'s while it leads (party-intents.js setFallTogether; 1913-party-fall-together.sql)',
  hr_hunt_restart: 'go back to the hunt that just ended, on the loadout in use (2980-hunt-again-worn-bar.sql) (CharacterSession.restartHunt)',
  /* Lane S2's Services window: each sends the server’s own QUOTE (refused quote_changed otherwise), never a price of its own. */
  hr_time_buy: 'buy the next 2 h block of bought time at the quoted price: `hunt` (stamina, two a day) or `work` (town work today, four a day, refused day_ending); the server counts the day\'s blocks and prices x1.5 each (CharacterSession.buyTime; 1058-hunting-blocks.sql, 1071-work-blocks.sql)',
  hr_time_auto_set: 'a SETTING: the hero\'s standing rule, buy up to N blocks of a kind a UTC day (0 = off, the default); the server\'s sweep buys them (time-intents.js setTimeRule; 1071-work-blocks.sql)',
  hr_time_offer_answer: 'a SETTING: the account\'s one answer to an offer card, named by its kind: the block rule\'s (a choice sets every hero\'s rule) or the hall\'s works (1 turns on the account\'s works rule, which the server\'s sweep buys by); 0 is Not now (time-intents.js answerTimeOffer; 1071-work-blocks.sql, 1102-hall-works-plan.sql)',
  hr_hall_work_buy: 'MONEY: the next of the hall\'s works at the server\'s quote, once the hall holds every deed and rung; the price the player saw is compared, never charged (hall-works-intents.js buyHallWork; 1099-hall-work-buy.sql, its purchase 1102-hall-works-plan.sql)',
  hr_weapon_glow_buy: "MONEY: a hero's next gold glow tier at the server's quote (that hero's Level); the price the player saw is compared, never charged (weapon-glow-intents.js; 1101-weapon-glow.sql)",
  hr_weapon_glow_pick: 'a SETTING: which owned glow a hero shows, or none; moves no gold (weapon-glow-intents.js; 1101-weapon-glow.sql)',
  hr_mount_buy: 'MONEY: a town mount for the account at the server\'s catalogue price; the price the player saw is compared, never charged (mount-intents.js buyMount; 1569-mounts.sql, dark until `mounts`)',
  hr_mount_pick: 'a SETTING: which owned mount a hero rides in town, or none; moves no gold (mount-intents.js pickMount; 1569-mounts.sql)',
  /* THE KIT TRADES' JOBS (1073-k1-job-slice.sql; src/session/trade-intents.js), dark until `trade_jobs`: the recipe and count the server quoted, its fee echoed */
  hr_trade_job_quotes: 'the Work window\'s quotes for this hero: the slot and nothing else; a read, the server\'s numbers, never a price (job-quotes.js askJobQuotes; 1073-k1-job-slice.sql)',
  hr_trade_job_count_quote: 'a job row\'s Amount: the slot, the recipe and a count; a read, the server clamps the count to the list\'s own and answers its own quote, never a price (job-quotes.js pickCount; 1128-job-amount.sql)',
  hr_trade_job_start: 'MONEY: start a kit-trade job, a catalogue recipe for the count the server quoted (a work day at most), the fee checked; the inputs and the fee leave at the start (trade-intents.js startTradeJob)',
  /* THE ORDER BY AMOUNT (the Work economy lane, 2026-12-22; the new Work screen, src/shell/windows/work-iron/): an amount of the goods, not tries */
  hr_trade_order_quote: 'a job row\'s Amount as goods: the slot, the recipe and an amount; a read, the server brings the amount to a whole lot at most its max and answers its own order, never a price (job-quotes.js pickAmount)',
  hr_trade_order_start: 'MONEY: start a kit-trade job for an amount of its goods as the server\'s order quoted it; the gold the player saw (the fee and the tools) is compared, never charged (trade-intents.js startTradeOrder)',
  hr_bench_buy_shown: 'MONEY: the next tier of a workstation for the account at the server\'s price; the price and the materials the player saw are compared, never charged (trade-intents.js buyBench; 2392-early-goods-orders.sql, dark until `work_benches`)',
  hr_work_fit_set: 'a SETTING: the fitting one trade\'s tool takes from its next start, or none; moves no item and no gold (trade-intents.js setFit; 1693-tool-fittings.sql, dark until `work_benches`)',
  hr_trade_job_land: 'MONEY: a running job\'s finished tries go to Storage, the job left running: the slot and nothing else, the server\'s clock and seed; asked again it lands nothing (trade-intents.js landTradeJob; 1365-job-landing.sql)',
  hr_trade_job_end: 'MONEY: collect a finished kit-trade job (not_due until the server\'s clock says so) or stop one now; the goods from the server\'s seed (trade-intents.js endTradeJob)',
  /* The gold sinks (Tyler 2026-11-04): a slot, a catalogue id and the QUOTE the player saw; the server counts, prices and refuses quote_changed. */
  hr_title_buy: 'claim a catalogue title at the quoted price; the server counts this hero\'s kills (title-intents.js buyTitle; 2027-02-28-titles.sql)',
  hr_hallmark: 'Hallmark one Fine jewelry piece into the catalogue\'s pair at the quoted price; the server checks the piece\'s own bench skill and takes the piece and the gem (hallmark-intents.js hallmarkPiece; 2027-03-14-jewelry-hallmark.sql)',
  hr_jewel_reforge: 'reforge one Hallmarked piece into the next tier\'s catalogue pair at the quoted fee difference; the server checks the new piece\'s bench skill and takes the piece, the bars and the gem (hallmark-intents.js reforgePiece; 2027-05-09-jewel-reforge.sql)',
  hr_title_wear: 'wear a title this hero holds, or null to take it off; moves no value (title-intents.js wearTitle)',
  /* THE TRAIT PIECES (1072-piece-verbs.sql; src/session/piece-intents.js): a piece is a row the server owns, named by its id */
  hr_piece_wear: 'one of the account\'s Trait pieces onto this hero in town; the server re-proves the piece and the slot (piece-intents.js wearPiece)',
  hr_piece_sell_many: 'the store buys several free Trait pieces in one press, all or none, each at the price the section showed; the server re-proves and re-prices each, its day count holds (piece-intents.js sellPieces)',
  hr_piece_sell: 'the store buys one free Trait piece at the price the pieces section showed; refuses quote_changed (piece-intents.js sellPiece)',
  hr_piece_give: 'one free Rare to a friend\'s hero the pieces section names (it sat in the hunt the Rare dropped in); the server re-proves the seat, the friendship, the 48 h, once ever and three a day, and moves no gold (piece-intents.js givePiece; 1267-piece-give.sql)',
  /* IMBUEMENTS (1078-imbue-fee-timer.sql, lit by 1136-imbue-live.sql; src/session/imbue-intents.js): a catalogue id, its kind's slot and the fee
     the `imbues` section showed; the server reads the band, takes the good from the bag then Storage and re-quotes the fee */
  hr_imbue_apply: 'one made imbuement onto this hero\'s slot in town at the fee the imbues section showed; refuses quote_changed, hunt_open, band_locked (imbue-intents.js applyImbue)',
  hr_imbue_extend: 'so many of one boss\'s own piece add hours to the imbuement worn on this hero\'s slot, in town; the client names ids alone (imbue-intents.js extendImbue; 2755-imbue-nine.sql)',
  hr_piece_salvage: 'the account\'s own free Rares destroyed, all or none, for the store\'s price, Break Down\'s parts and a count; the server re-proves, prices and counts each, its day count holds (salvage.js takeRares; 3690-salvage.sql)',
  hr_salvage_raise: 'the count and the fee shown for two Traits drawn once on one free Rare; the server re-prices, refuses quote_changed and salvage_short (salvage.js raisePiece; 3690-salvage.sql)',
  hr_signature_upgrade: 'a weapon the account holds used up in one free Signature weapon at the price shown; the server re-prices, refuses quote_changed (piece-intents.js upgradeSignature; 2833-signature-upgrade.sql)',
  /* UNOPENED RARES AND STORAGE FOR RARES (1510-rare-open.sql, 1512-rare-storage.sql; Security S-143, S-146): ids and a flag, never a value */
  hr_piece_open: 'one of the account\'s sealed Rares opened, or every one (no piece); no gold, item or owner moves (rare-open.js openRare)',
  hr_piece_auto_open: 'the account\'s Auto Open on or off; on also opens what waits; no gold, item or owner moves (rare-open.js setAutoOpen)',
  hr_piece_store: 'the account\'s own free, opened pieces into Storage or out, all or none, in town only; the server re-proves each, no gold moves (piece-intents.js storePieces; 1512-rare-storage.sql)',
  hr_piece_lock: 'the account\'s own Rares locked or unlocked, all or none; ids and a flag, no gold, item or owner moves (piece-intents.js lockPieces; 2950-rare-lock.sql)',
  /* CARRY-OVER (1144-carry-over.sql; src/session/carry-over.js): the read names a piece, the press a piece, a base and the fee the read showed */
  hr_carry_quotes: 'read-only: this hero\'s carry-over quote for one of the account\'s pieces, every base in bag or Storage that fits it (carry-over.js askCarry)',
  hr_carry_over: 'every Trait of a free piece onto a plain base at the fee the read showed; the server re-prices under the lock, refuses quote_changed (carry-over.js carryOver)',
  /* THE TRAIT REROLL (1368-trait-reroll.sql; src/session/trait-reroll.js) and THE PARTY GUIDE (1369-party-guide.sql; src/session/party-guide.js): each quote a
     read, each press ids, a Trait or guide name and the fee the read showed */
  hr_reroll_quote: 'read-only: what rerolling each Trait of one of the account\'s pieces costs now, and the Traits its last reroll drew (trait-reroll.js askReroll)',
  hr_trait_reroll: 'gold for new Traits to pick from at the fee the read showed; the server re-prices under the lock, refuses quote_changed, draws (trait-reroll.js rerollTrait)',
  hr_reroll_pick: 'one Trait of the server\'s own open offer onto the piece, or none to keep it; refuses not_offered (trait-reroll.js pickTrait)',
  /* A GROUND'S CACHE (1438-ground-caches.sql; src/session/ground-caches.js): the read names the slot, each press an item or the server's own offer and the fee the read showed */
  hr_cache_quote: 'read-only: the caches this hero holds, each one\'s fee, the offer the server holds open and the day\'s count (ground-caches.js askCaches)',
  hr_cache_open: 'one cache opened in town at the fee the read showed; the server re-prices, takes the cache and the fee, draws the offer; refuses quote_changed, offer_open, cache_day_cap (ground-caches.js openCache)',
  hr_cache_pick: 'one thing of the server\'s own open offer kept, by its place in the offer; refuses no_offer, not_offered (ground-caches.js pickOffer)',
  hr_cache_open_best: 'a pile of caches opened at the fee the read showed, as many as the purse, the day and one press allow, the server keeping the reward worth the most of each; refuses quote_changed, offer_open, item_locked, cache_day_cap (ground-caches.js openBest)',
  hr_cache_open_many: 'a stack under an open plan opened, as many as the purse, the day and one press allow, each pick the plan\'s; refuses no_plan, quote_changed (ground-caches.js openPlanned)',
  hr_guide_quote: 'read-only: the party\'s guide, its shares and the next share\'s price (party-guide.js askGuide)',
  hr_guide_hire: 'gold for one share of the party\'s guide at the fee the read showed; the server re-prices under the party lock, refuses quote_changed (party-guide.js hireGuide)',
  /* lane/temper-pane: the Temper section under the Shop's Services (21 section 2.6), each at the price the temper_steps section quoted */
  hr_temper_rank: 'the next Temper rank on this hero\'s worn slot in town at the fee the temper_steps section quoted (the band\'s salts from the bag then Storage); refuses quote_changed, hunt_open, kits_owed (temper-intents.js rankTemper)',
  hr_temper_seat: 'a slot\'s Temper ranks re-seated on the worn tier in town at the seat price the temper_steps section quoted; refuses quote_changed, hunt_open (temper-intents.js seatTemper)',
  /* The factions (2027-04-22-faction-standing.sql, behind the `factions` switch 2027-04-23-faction-section.sql): a slot, a side or a piece
     id and a fresh key, never a number; the server reads the Krell count, standing, swap time and cooldown itself. Moves no value. */
  hr_faction_join: 'join a side once, after the server counted this hero\'s Krell kill (faction-intents.js joinFaction)',
  hr_faction_swap_start: 'start a swap to the other side, a cooldown after the last change (faction-intents.js startSwap)',
  hr_faction_swap_finish: 'finish the open swap once the settle credited its hunting time (faction-intents.js finishSwap)',
  hr_faction_swap_cancel: 'cancel the open swap, its swap time lost, the side and the week kept (faction-intents.js cancelSwap; 2027-05-28-faction-swap-cancel.sql)',
  hr_faction_outfit_claim: 'claim a cosmetic piece this hero\'s server standing has earned (faction-intents.js claimPiece)',
  /* The Burning Tower (2027-04-24-tower-climb.sql, 2027-04-27-tower-chest.sql, behind the `burning_tower` switch): a slot, a floor or a
     catalogue id and a count, with a fresh key; never a chance, a warmth, a Cinder count, a weapon or a price. */
  hr_tower_start: 'start a climb after a checkpoint the server lists for this hero (a party: its leader, every seat); refused bad_landing otherwise (tower-intents.js startClimb)',
  /* The Unmarked Catacombs (2027-05-08-catacombs.sql, behind the `unmarked_catacombs` switch): a slot, a wing id and a vault door the server
     lists for that wing, with a fresh key; the same door rules as a climb. */
  hr_catacomb_start: 'start a descent on a wing the server lists, after a vault door it lists for this hero in that wing (a party: its leader, every seat); refused bad_wing / bad_landing otherwise (tower-intents.js startDescent)',
  hr_outfit_bundle_use: 'use one outfit bundle (the Sweep\'s Coat): the slot and the bundle\'s item id, with a fresh key; the server reads the outfit from its catalogue, takes the bundle from the bag or Storage and owns it for this hero (outfit-intents.js useOutfitBundle; 2027-04-30-sweeps-coat.sql)',
  hr_chest_open: 'use keys at the Hearth Chest, stoked with the hero\'s SAVED default (p_stokes null); the server prices the stokes and rolls on its own dice (tower-intents.js openChest)',
  hr_chest_stoke_default: 'the hero\'s own default stoke count for one kind of key; moves no value (tower-intents.js saveStokes)',
  /* THE CROWNS STORE (1263-crowns-book.sql; behind the server's `crowns` switch, off until the store opens): a look's store item and the
     Crowns the `crowns` section showed, with a fresh key; never a balance or an owner (Security S-115) */
  hr_crown_store_buy: 'keep one store look for the account at the Crowns the crowns section showed; the server re-reads its catalogue, price, balance, ownership and day under its locks and refuses crowns_closed / quote_changed (crown-intents.js keepLook)',
  hr_hero_colors_view: 'what a color save costs this hero right now; the read of the Outfit tab, moves nothing (hero-color-intents.js readColorsPrice)',
  hr_hero_colors_set: 'this hero\'s four dye indices at the quoted price; never a color value (hero-color-intents.js saveHeroColors; 2027-03-05-hero-colors.sql)',
  hr_storage_chest_build: 'build the account’s next storage chest at the quoted price; the server gates, prices and debits it (home-intents.js buildChest)',
  hr_storage_chest_put: 'move stored stacks and the account’s Rares into one of its Storage chests, value-neutral, all or nothing (storage-chests.js putInChest; 1540-storage-chests-apart.sql)',
  hr_storage_chest_name: 'name one of the account’s Storage chests, or restore its own name; only the account reads it (storage-chests.js nameChest)',
  hr_quest_claim: 'take a finished starter quest\'s goods, once an account: a slot and a quest id; the server judges the quest and names the goods (quest-intents.js claimQuest; 3592-account-quests.sql)',
  hr_blessing_buy: 'buy one blessing tier at the quoted price, 0 under the free level (CharacterSession.buyBlessing)',
  /* Tyler 2026-10-22 (2026-12-04-hero-rename.sql): the first name is free (hr_create_hero); a change sends the QUOTED price. */
  hr_hero_rename: 'change a named hero’s name at the price the rename section quoted; the server checks the rules, the hunt and the price (CharacterSession.renameHero)',
  /* 1325-mod-force-rename-heroes.sql: a hero a Game Master took the name back from names itself again, free; any other named hero is refused. */
  hr_character_name_set: 'the free name of a hero on a moderator’s placeholder: a slot, a name and a key; the server refuses a named hero already_named (name-intents.js nameHero)',
  /* The Farm window (P1 2026-10-22; 2026-11-26-farm-window.sql): a slot, a plot index, a crop id or the expected tier; never a price or a time. */
  hr_farm_plant: 'plant one own seed of a crop in an empty plot; level, plot tier and the plot cap are the server’s (farm-intents.js plantCrop)',
  hr_farm_water: 'water a growing plot for a 2 h double-speed window; the server refuses an open window (farm-intents.js waterPlot)',
  hr_farm_harvest: 'harvest a ready plot and leave it empty (a regrowing crop stays and grows again); readiness and the roll are the server’s (farm-intents.js harvestPlot)',
  hr_farm_harvest_clear: 'harvest a ready plot, then remove a regrowing plant so the plot is empty; a slot, a plot and a key only (farm-intents.js clearPlot; 2027-01-26-farm-harvest-clear.sql)',
  hr_farm_harvest_replant: 'harvest a ready plot and plant the same crop again, from an own seed or one bought at the listed Shop price (farm-intents.js harvestPlot)',
  hr_farm_upgrade_plot: 'buy the next plot tier the client expects; the server prices it in gold (farm-intents.js upgradePlot)',
  /* Tend the field (1017-tend-the-field.sql): a slot, a crop id or null, the bill's gold AS THE SERVER SENT IT (compared, never charged as given) and a key; never a plot. */
  /* THE TALENTS (1946-talent-roads.sql; src/session/talent-intents.js): a build as it should stand, by the table's ids; never a point count or a
     Level. The two prices are only compared with the server's own (quote_changed); MONEY, on the pre-EA Security list */
  hr_talent_learn: 'the Talents of one weapon type, the Hearth and the Favored Enemy as they should stand; the server counts the points, keeps what is learned (needs_reset) and judges every step against its table (talent-intents.js learnTalents)',
  hr_talent_expertise_set: 'which of the three free bonuses a hero has, by its id, in town only; the server keeps the list (talent-intents.js setExpertise)',
  hr_talent_auto_set: 'auto-spend on one Road of a weapon type, or off; on, the server places every point left and each new one, never a Vow (talent-intents.js setTalentAuto)',
  hr_talent_reset: 'every Talent point back, in town, at the price the section\'s `reset` quote names (0 for a free one): the price only compared under the hero\'s lock, the day\'s cap and the gold the server\'s; journalled (talent-intents.js resetTalents)',
  hr_talent_build_save: 'a saved build: what is learned, a planned one checked whole against the table (it teaches nothing), or a name of up to 24 characters. A pasted share code lands here (talent-intents.js saveBuild, plan-share.js)',
  hr_talent_build_use: 'wear a saved build, in town, by its number, at the price shown (0 for one used before); the server judges the Level, the free ones and the gold (talent-intents.js useBuild)',
  hr_talent_build_delete: 'delete a saved build the hero does not wear, by its number (talent-intents.js deleteBuild)',
  hr_talent_builds: 'the hero\'s own saved builds; a read, when the list opens (talent-intents.js readBuilds)',
  hr_farm_tend: 'harvest every ready plot, plant it again and water the field in one press at the farm_tend bill’s gold; the server plans, compares and refuses quote_changed (farm-tend.js tendField)',
  /* Tamsin's tally (2026-12-23-tally-tasks.sql): catalogue ids only; the server counts the kills, prices the reward and picks the piece. */
  /* What gold buys in town (2027-02-27-town-shows.sql, -town-crier.sql): a catalogue id, the price the player saw and a fresh key; the server re-quotes and charges. */
  hr_town_sinks_view: 'the Havora window\'s read of this account\'s quotes and last choices; a read, while the window is open (town-intents.js readSinks)',
  hr_town_show: 'a Hearth powder or a round by catalogue id, at the price the player saw, with a fresh key; never an amount, a color or a time (town-intents.js)',
  /* The Town Works (2027-03-04-town-works.sql): the gift is the one number; the server refuses it under its own clock, before any charge. */
  hr_town_works_view: 'the Works tab\'s read of the project, today\'s allowance, this account\'s place and the plaque; a read, while the tab is on show (town-intents.js readWorks)',
  hr_town_works_give: 'a gift to a Town Works project: a catalogue id, the amount the player chose and a fresh key; never a total, a stage or a time (town-intents.js giveToWorks)',
  hr_crier_send: 'a paid line to Global, at the price the player saw, with a fresh key; the server names the sender and checks every word first (ChatStore.cry)',
  hr_tally_view: 'Tamsin\'s board for this hero: the tasks, what each pays and her pick now; a read (tally-intents.js tallyBoard)',
  hr_tally_accept: 'take a kill task by id at her board in town, with the armour weight the first time; no count, no price (tally-intents.js takeTask)',
  /* The Great Hearth (2027-01-31-inner-flame.sql): a slot, a catalogue id and a key; the XP, colour, time and clamps are the server’s. */
  hr_hearth_burn: 'burn ONE named fuel from the bag in the Great Hearth by its catalogue id and a fresh key; never an amount, an XP figure or a colour (hearth-intents.js burnNamedFuel)',
  /* THE COMPANY FLAME (1063-flame-temper.sql, 1130-lever-sweep.sql; src/session/flame-intents.js, the Hearth panel): the server prices, rooms and journals every unit */
  hr_flame_burn: 'burn up to a count of one Remains from the bag onto the account fire by its catalogue id and a fresh key; never a height, a worth or a luck (flame-intents.js burnRemains)',
  hr_flame_stoke_set: 'set the stoke rule (Keep Full, Keep 2/3, Off) the server clamps to its catalogue; refused while a hero hunts (flame-intents.js setStoke)',
  hr_tally_drop: 'give up a held kill task by id; its count is lost (tally-intents.js dropTask)',
  hr_tally_set: 'keep a task, the armour weight she picks for or her slot order, ids only (tally-intents.js setTally)',
  hr_tally_collect: 'in town, be paid for done kill tasks; the server decides what is due, its gold and her pick (tally-intents.js collectTally)',
  /* Tamsin's tally in a party (1177-tally-party.sql; Security S-82, lane/sec-tally 2026-12-06): this hero's own card and its own setting.
     Never a task, a count, a party, a leader or another hero: the server reads the task off the card the caller's hero holds. */
  hr_tally_ask_answer: 'Take or No thanks on one of this hero\'s own party tally cards, by the card\'s id, with a fresh key; the task is the card\'s (tally-party.js answerAsk)',
  hr_party_follow_set: 'this hero\'s "Auto-accept the party leader\'s choices" on or off, with a fresh key; only the caller\'s own hero (tally-party.js setFollow)',
  /* The social side (2026-10-25-chat-channels.sql, 2026-10-25-social.sql): a slot, a channel KIND, a body,
     a target (a user id or a claimed name) and a yes/no — never a name, level, zone or role of the sender. */
  hr_chat_send: 'post a line to global / party / clan, one line a key; the server names the sender and the channel, and holds Global’s slow mode (ChatStore.send; 1041-social-clans.sql)',
  hr_chat_recent: 'the chat history and the channels to listen to, a read (ChatStore.refresh)',
  hr_whisper_send: 'a private line to one player, one line a key; refused across a block (WhisperStore.send; 1122-whisper-key.sql)',
  hr_whispers_recent: 'the recent whispers to and from this account, a read (WhisperStore.load)',
  hr_whispers_with: 'one private conversation of this account, 50 lines a page, a read (WhisperStore._page)',
  hr_block_set: 'block or unblock a player (BlockStore.set)',
  hr_friend_request: 'ask a player to be friends (FriendStore.request)',
  hr_friend_answer: 'accept or decline a friend ask made to this account (FriendStore.answer)',
  hr_friend_remove: 'end a friendship or withdraw an ask (FriendStore.remove)',
  hr_social_state: 'friends, asks and blocks, and this account’s presence stamp, a read (SocialSession.reread)',
  hr_inspect: 'another player’s worn items, a read (inspectOf)',
  /* Clans (1041-social-clans.sql, FB-12): an id, a typed name or tag, a policy, a rank and, to found one, the price the server quoted and a fresh key. */
  hr_friend_heroes: 'a friend’s heroes, or the one hero a friend request names, a read when that player is picked in Friends (friends.js askHeroes)',
  hr_friend_mark: 'this account’s own favorite mark and private note on a friend; the answer is the marks as kept (friends.js mark)',
  hr_clan_roster: 'the account’s clan and its members, or the invites waiting for it, a read (clan-intents.js readRoster)',
  hr_clan_browser: 'the clans by name or tag, members first, a read (clan-intents.js browse)',
  hr_clan_found: 'found a clan at the server’s quoted price from the account’s purse; a name, a tag, open or invite only, the slot and a fresh key (clan-intents.js found)',
  hr_clan_name_check: 'a read: the founding’s own refusal for a typed clan name and tag, asked before the price (clan-intents.js foundCheck; 1129-clan-review-d.sql)',
  clan_join: 'join an open clan or one that invited this account, by id (clan-intents.js join)',
  hr_clan_request: 'ask an invite-only clan to let this account in, by the clan’s id (clan-intents.js askJoin; 1572-clan-basics.sql)',
  hr_clan_request_withdraw: 'take that request back, by the clan’s id (clan-intents.js withdrawAsk; 1572-clan-basics.sql)',
  hr_clan_request_answer: 'let the account that asked in, or decline it, by its id (clan-intents.js answerAsk; 1572-clan-basics.sql)',
  hr_clan_claim: 'take the leadership from a leader who stopped playing; no argument (clan-intents.js claim; 1572-clan-basics.sql)',
  hr_clan_map_share: 'show the clan every scrap of the torn map this account holds; no argument (clan-map.js shareScraps; 3902-clan-map.sql)',
  hr_clan_goods: 'read what a member can ask the clan for; no argument (clan-supply.js readGoods; 3903-clan-requests.sql)',
  hr_clan_ask: 'post this account\'s one Supply Request: an item\'s id and a count the server caps by worth (clan-supply.js askSupply; 3903-clan-requests.sql)',
  hr_clan_ask_cancel: 'take this account\'s Supply Request back; no argument (clan-supply.js cancelSupply; 3903-clan-requests.sql)',
  hr_clan_map_dig: 'begin or move this account\'s dig: a creature\'s id, never a count (clan-map.js startDig; 3902-clan-map.sql)',
  hr_clan_invite_decline: 'say no to a clan’s invite, by the clan’s id (clan-intents.js decline; 1129-clan-review-d.sql)',
  clan_leave: 'leave the clan (clan-intents.js leave)',
  hr_clan_invite: 'invite a hero by name, a leader or an officer (clan-intents.js invite)',
  clan_kick: 'remove a member by id, no ban (clan-intents.js kick)',
  clan_invite_revoke: 'withdraw an invite by id (clan-intents.js revoke)',
  hr_clan_rank: 'set a member’s rank or hand the clan on, the leader (clan-intents.js rank)',
  clan_join_policy_set: 'open or invite only (clan-intents.js setPolicy)',
  /* The friend link (1044-friend-link.sql) and presence (1045-ground-presence.sql): a code, a yes/no, a slot and a ground id. */
  hr_friend_link: 'this account’s friend link code, made by the server on first ask (friend-link.js linkOf)',
  hr_friend_link_redeem: 'a new account arriving by a friend’s link becomes that account’s friend, once, nothing else moving (friend-link.js redeem)',
  hr_presence_quiet_set: 'quiet presence for every hero of the account (friend-link.js setQuiet)',
  hr_contact_set: 'who may whisper to the account and who may invite it, each everyone, friends or nobody (friend-link.js setContact)',
  hr_discord_show_set: 'may the Discord bot name this account’s heroes, a yes/no (friend-link.js setDiscordShown)',
  hr_discord_code_new: 'a one-time code to link a Discord account, made by the server; names the slot alone (friend-link.js newDiscordCode)',
  hr_discord_unlink: 'ends this account’s own Discord link (friend-link.js endDiscordLink)',
  hr_ground_presence: 'the other parties hunting a ground, by leader, clan tag and size, a read (ground-presence.js presenceOf)',
  hr_social_poll: 'the social read plus stamping this account’s own open characters present (slots only) and how many characters are playing, of how many accounts, with their lines by activity, counts only, in one request (SocialSession._presence; 2027-02-17-social-poll.sql, 2027-05-05-players-online-by-activity.sql, 1114-players-online-accounts.sql)',
  /* Report #78 (2027-03-26-signout-presence.sql): no argument at all; the server reads the account from the token. */
  hr_presence_leave: 'sign-out says this account’s client is gone, so the players-online count and the friends’ dot drop it at once; names no slot, player or time (AccountSession._leavePresence)',
  /* Town presence (2026-10-25-town-walk.sql): this character's own tile, goal tile and facing, catalogue-bounded; never a user or a time.
     The stands (2027-01-28-town-stands.sql): the SERVER places every body; the client names its slot, a map, a station id,
     a window centre and the last answer's cursor, never a stand, a tile of a parked body, a user or a time. */
  hr_town_move: 'where this character stands and walks to in a town, or a null map to leave; display presence (TownPresence.publish)',
  hr_town_view: 'who stands around this character in its town instance, only what changed since its cursor, and its own server stand, a read (TownPresence.read)',
  hr_town_here: 'the account\'s heroes nothing reads are present in town, no tile, one call for all of them: the server stands each on its stand (src/session/town-here.js; TownPresence.here)',
  hr_town_go: 'send this character’s body to a counter or back to its work: a station id only (TownPresence.go)',
  hr_outfit_set: 'wear an owned outfit; free and it carries no color, the server checks ownership (CharacterSession.saveOutfit)',
  hr_gift_look_pick: 'pick the account\'s one Christmas skin, free and for good: the slot and the look\'s id; the server reads the account\'s age and its catalogue, one row an account (2970-gift-looks.sql, src/session/gift-look.js)',
});

/* The Edge Functions the one link may call, each with what it is for. */
export const CLIENT_FUNCTIONS = Object.freeze({
  'hr-accrue': 'the engine: the character’s settle and its pinned item intents (accrue)',
  'bug-report-bridge': 'a player’s problem report; the bridge names the reporter from the token, stores and rate-limits it (report)',
});

/* The engine's item intents the client may send, each with the ONLY fields it may carry. */
export const CLIENT_EDGE_INTENTS = Object.freeze({
  equip: ['equip'],
  vendor_sell_many: ['lines'],
  /* shown (Security B-4): the unit gold the Buy row showed, a consent echo that can only refuse quote_changed (hr-accrue request.js readShown) */
  shop_buy: ['offer', 'qty', 'shown'],
  eat: ['item'],
  /* the Character window's ask: the slot only; the engine computes the sheet (hr-accrue character-sheet.js) */
  sheet: [],
  /* the Inventory's Bury: an artisan recipe by id, or idle to stop; the engine collects before it switches (hr-accrue set-activity.js) */
  set_activity: ['activity'],
  /* the House window: a property tier or room rung by offer id; hr_unlock_buy prices, gates and debits it (home-intents.js buyHome) */
  unlock_buy: ['offer', 'shown'],   // shown: the gold the window showed, compared under the lock (1130-unlock-shown-price.sql)
  /* the Weighhouse (market lane 2; hr-accrue market.js): one `market` object per ask, its subfields pinned below;
     src/session/market-intents.js sends them for the market window (lane 4) */
  market_list: ['market'],
  market_cancel: ['market'],
  market_buy: ['market'],
  market_browse: ['market'],
  market_item: ['market'],
  market_mine: [],
  /* single pieces (1271-market-pieces.sql; hr-accrue market.js): a Rare listed, bought and browsed as itself, the market window's
     Sell (Rares) and Browse (Rares) through market-intents.js */
  market_piece_list: ['market'],
  market_piece_buy: ['market'],
  market_pieces: ['market'],
  /* Wanted, the buy orders (market release 1; hr-accrue market.js): a Wanted for a stack or a piece, its cancel, and the two demand reads,
     the market window's Wanted forms and the bag and Storage tips (market-intents.js) */
  market_want_place: ['market'],
  market_want_piece_place: ['market'],
  market_want_cancel: ['market'],
  market_wants: ['market'],
  market_piece_wants: ['market'],
  /* the Game Master's stop (hr-accrue gm-stop.js): refused to everyone without the server-written row */
  gm_stop: ['gm'],
  /* "Wear upgrades" at the company's Start (hr-accrue company-wear.js): the heroes going out by slot; the server picks every piece. */
  company_wear: ['slots'],
  /* an arena practice fight (hr-accrue arena.js, 3200-arena.sql): slots, weapon types, targets and an opponent's id; nothing is paid or spent */
  arena_fight: ['arena'],
  trial_fight: ['board'],
  trial_film: ['board'],
});

/* The `market` object's subfields per verb (edge-intents.js MARKET_FIELDS = hr-accrue request.js readMarket). */
export const CLIENT_MARKET_FIELDS = Object.freeze({
  market_list: ['source', 'item', 'qty', 'ask_each'],
  market_cancel: ['listing'],
  market_buy: ['listing', 'qty', 'max_each', 'deliver'],
  market_browse: ['items', 'after', 'limit'],
  market_item: ['item'],
  market_piece_list: ['piece', 'ask'],
  market_piece_buy: ['listing', 'max'],
  market_pieces: ['slot', 'rarity', 'after', 'limit', 'trait', 'min_rank'],
  market_want_place: ['item', 'qty', 'max_each'],
  market_want_piece_place: ['slot', 'traits', 'min_rank', 'rarity', 'max'],
  market_want_cancel: ['wanted'],
  market_wants: ['items'],
  market_piece_wants: ['pieces'],
});
/* THE ONE PRICE A CLIENT MAY SEND: the seller's own ask for their own goods. hr_market_list bounds it between
   the shop's bid and the ceiling; the buyer is charged the server’s listing row, and market_buy carries no
   ask (its max_each can only refuse). Any other value-named subfield is IS-5 red. A single piece's list
   (1271-market-pieces.sql) is the same price for one piece, bounded by the piece's band; its buy's `max` only refuses. */
/* A Wanted is the buyer's own price for what they want, the seller's ask mirrored: the server holds it and bounds it by its band. */
export const CLIENT_PRICE_DECLARATIONS = Object.freeze({ market_list: ['ask_each'], market_piece_list: ['ask'], market_want_place: ['max_each'], market_want_piece_place: ['max'] });
const EDGE = 'src/session/edge-intents.js';
const VALUE_FIELD = /price|gold|cost|total|amount|ask/i;

/* MARKET_FIELDS as the builder spells it: one `verb: Object.freeze([...])` line per market verb. */
function marketTable(text) {
  const block = (text || '').match(/export const MARKET_FIELDS = Object\.freeze\(\{([\s\S]*?)\}\);/);
  if (!block) return null;
  const out = {};
  for (const m of block[1].matchAll(/^\s*([a-z_]+): Object\.freeze\(\[([^\]]*)\]\),?\s*$/gm)) {
    out[m[1]] = m[2].split(',').map((x) => x.trim().replace(/^'|'$/g, '')).filter(Boolean);
  }
  return out;
}

/* EDGE_INTENTS as the builder spells it: one `verb: Object.freeze([...])` line per verb. */
function edgeTable(text) {
  const block = (text || '').match(/export const EDGE_INTENTS = Object\.freeze\(\{([\s\S]*?)\}\);/);
  if (!block) return null;
  const out = {};
  for (const m of block[1].matchAll(/^\s*([a-z_]+): Object\.freeze\(\[([^\]]*)\]\),?\s*$/gm)) {
    out[m[1]] = m[2].split(',').map((x) => x.trim().replace(/^'|'$/g, '')).filter(Boolean);
  }
  return out;
}

const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');

function walk(dir, out = {}) {
  if (!existsSync(join(ROOT, dir))) return out;
  for (const n of readdirSync(join(ROOT, dir)).sort()) {
    const p = dir + '/' + n;
    if (statSync(join(ROOT, p)).isDirectory()) walk(p, out);
    else if (p.endsWith('.js')) out[p] = readFileSync(join(ROOT, p), 'utf8');
  }
  return out;
}

export function check(files) {
  const problems = [];
  const named = new Set();
  const edgeCalled = new Set();
  for (const [f, raw] of Object.entries(files)) {
    const code = strip(raw);
    for (const m of code.matchAll(/\brpc\(\s*'([a-z0-9_]+)'/g)) {
      named.add(m[1]);
      if (!Object.prototype.hasOwnProperty.call(CLIENT_RPCS, m[1])) problems.push(`IS-1 ${f} calls ${m[1]}, which is not on CLIENT_RPCS — a new intent is a reviewed edit to this list`);
    }
    for (const m of code.matchAll(/\.accrue\(([^)]*)\)/g)) {
      if (f === LINK) continue;
      const arg = m[1].replace(/\s+/g, '');
      const built = arg === 'body' && f === 'src/session/character-session.js'
        && /constbody=edgeBody\(this\.slot,verb,fields,intentId\|\|newIdem\(\)\);if\(!body\)return/.test(code.replace(/\s+/g, ''));
      const forwarded = f === CATCH && (arg === 'body'
        || (arg === 'next' && /constnext=\{\.\.\.body,intentId:newIdem\(\)\};returnserver\.accrue\(next\)/.test(code.replace(/\s+/g, ''))));
      const asked = arg === 'askBody(this.slot,this._huntOpen(' && f === 'src/session/character-session.js'
        && code.replace(/\s+/g, '').includes('this._server.accrue(askBody(this.slot,this._huntOpen(),this._wholeAt,confirm))')
        && strip(files[ASK] || '').replace(/\s+/g, '').includes(ASK_BUILDER);
      if (arg !== '{slot:this.slot}' && !built && !forwarded && !asked) problems.push(`IS-2 ${f} sends the edge ${m[1].trim()} — the client may name its slot, or an edgeBody-built item intent, and nothing else`);
    }
    for (const m of code.matchAll(/\bedgeIntent\(\s*'([a-z_]+)'/g)) {
      edgeCalled.add(m[1]);
      if (!Object.prototype.hasOwnProperty.call(CLIENT_EDGE_INTENTS, m[1])) problems.push(`IS-5 ${f} sends the engine intent ${m[1]}, which is not on CLIENT_EDGE_INTENTS`);
    }
    if (f !== LINK && /\bfetch\s*\(/.test(code)) problems.push(`IS-3 ${f} calls fetch — the client has ONE server link (${LINK})`);
    if (/\.from\(\s*['"`]/.test(code)) problems.push(`IS-3 ${f} reads or writes a table through supabase-js (.from) — every value comes from an RPC answer`);
    if (/\.\s*rpc\s*\(\s*['"`]/.test(code.replace(/\bserver\.rpc\(|this\._server\.rpc\(/g, '('))) problems.push(`IS-3 ${f} calls an RPC through supabase-js — RPCs go through ${LINK}`);
  }
  const fns = new Set([...strip(files[LINK] || '').matchAll(/\/functions\/v1\/([a-z0-9-]+)/g)].map((m) => m[1]));
  for (const f of fns) if (!Object.prototype.hasOwnProperty.call(CLIENT_FUNCTIONS, f)) problems.push(`IS-6 ${LINK} calls the Edge Function ${f}, which is not on CLIENT_FUNCTIONS`);
  for (const f of Object.keys(CLIENT_FUNCTIONS)) if (!fns.has(f)) problems.push(`IS-6 CLIENT_FUNCTIONS lists ${f} and the link never calls it — a stale entry is a standing permission`);
  const n = Object.keys(files).length;
  if (n < 10 || !files[LINK]) problems.push(`IS-4 only ${n} client module(s) read — the scan is reading the wrong tree`);
  for (const r of Object.keys(CLIENT_RPCS)) if (!named.has(r)) problems.push(`IS-4 CLIENT_RPCS lists ${r} and no client module calls it — a stale entry is a standing permission`);
  const table = edgeTable(files[EDGE]);
  if (!table) problems.push(`IS-5 ${EDGE} has no readable EDGE_INTENTS table`);
  else {
    if (JSON.stringify(table) !== JSON.stringify(CLIENT_EDGE_INTENTS)) problems.push(`IS-5 ${EDGE} EDGE_INTENTS ${JSON.stringify(table)} is not the pinned ${JSON.stringify(CLIENT_EDGE_INTENTS)} — a new verb or field is a reviewed edit here too`);
    for (const [v, fields] of Object.entries(table)) for (const k of fields) if (VALUE_FIELD.test(k)) problems.push(`IS-5 the engine intent ${v} carries ${k}, a value field — the client sends names and counts only`);
  }
  const mkt = marketTable(files[EDGE]);
  if (!mkt) problems.push(`IS-5 ${EDGE} has no readable MARKET_FIELDS table`);
  else {
    if (JSON.stringify(mkt) !== JSON.stringify(CLIENT_MARKET_FIELDS)) problems.push(`IS-5 ${EDGE} MARKET_FIELDS ${JSON.stringify(mkt)} is not the pinned ${JSON.stringify(CLIENT_MARKET_FIELDS)} — a new market subfield is a reviewed edit here too`);
    for (const [v, fields] of Object.entries(mkt)) {
      for (const k of fields) {
        const declared = Object.prototype.hasOwnProperty.call(CLIENT_PRICE_DECLARATIONS, v) && CLIENT_PRICE_DECLARATIONS[v].includes(k);
        if (VALUE_FIELD.test(k) && !declared) problems.push(`IS-5 the market intent ${v} carries ${k}, a value field — the seller's market_list ask_each is the ONE price a client may send`);
      }
      if (table && !(table[v] || []).includes('market')) problems.push(`IS-5 MARKET_FIELDS names ${v}, whose EDGE_INTENTS row carries no market object`);
    }
  }
  for (const v of Object.keys(CLIENT_EDGE_INTENTS)) if (!edgeCalled.has(v)) problems.push(`IS-5 CLIENT_EDGE_INTENTS lists ${v} and no client module sends it — a stale entry is a standing permission`);
  return problems;
}

const files = () => CLIENT_DIRS.reduce((acc, d) => walk(d, acc), {});

if (process.argv.includes('--selftest')) {
  const real = files();
  const plant = (f, extra) => ({ ...real, [f]: (real[f] || '') + '\n' + extra + '\n' });
  const cases = [
    ['clean tree', real, null],
    ['a new RPC the list does not name', plant('src/app/boot.js', "server.rpc('hr_vendor_sell', { p_item: 'ore', p_qty: 9 });"), 'IS-1'],
    ['the edge sent an amount', plant('src/session/character-session.js', 'this._server.accrue({ slot: this.slot, gold: 500 });'), 'IS-2'],
    ['the edge sent a hand-built body outside the builder', plant('src/app/boot.js', 'server.accrue(body);'), 'IS-2'],
    ["the hunter's ask grew a value", { ...real, [ASK]: real[ASK].replace('{ slot, have: wholeAt }', '{ slot, have: wholeAt, gold: 500 }') }, 'IS-2'],
    ['the confirm carries a value', { ...real, [ASK]: real[ASK].replace('{ ...b, confirm }', '{ ...b, confirm: wholeAt }') }, 'IS-2'],
    ['the confirm carries any word', { ...real, [ASK]: real[ASK].replace("(confirm === true || confirm === 'end')", 'confirm') }, 'IS-2'],
    ['the confirm rides an ask with no hunt', { ...real, [ASK]: real[ASK].replace('huntOpen && (confirm', '(confirm') }, 'IS-2'],
    ["the hunter's ask built from another argument", plant('src/session/character-session.js', 'this._server.accrue(askBody(this.slot, true, 500));'), 'IS-2'],
    ["the hunter's ask sent from outside the session", plant('src/app/boot.js', 'server.accrue(askBody(this.slot, this._huntOpen(), this._wholeAt, confirm));'), 'IS-2'],
    ['the catch-up layer adds a field to the body it forwards', { ...real, [CATCH]: real[CATCH].replace('const next = { ...body, intentId: newIdem() };', 'const next = { ...body, intentId: newIdem(), gold: 500 };') }, 'IS-2'],
    ['a body forwarded under a new key outside the catch-up layer', plant('src/app/boot.js', 'const next = { ...body, intentId: newIdem() }; server.accrue(next);'), 'IS-2'],
    ['an engine intent the pin does not name', plant('src/shell/windows/inventory/actions.js', "cs.edgeIntent('grant_gold', { qty: 5 });"), 'IS-5'],
    ['the builder grew a price field', { ...real, [EDGE]: real[EDGE].replace("shop_buy: Object.freeze(['offer', 'qty', 'shown']),", "shop_buy: Object.freeze(['offer', 'qty', 'shown', 'price']),") }, 'IS-5'],
    ['the builder grew a verb', { ...real, [EDGE]: real[EDGE].replace("eat: Object.freeze(['item']),", "eat: Object.freeze(['item']),\n  grant_gold: Object.freeze(['qty']),") }, 'IS-5'],
    ['the buyer\'s market wire grew an ask', { ...real, [EDGE]: real[EDGE].replace("market_buy: Object.freeze(['listing', 'qty', 'max_each', 'deliver']),", "market_buy: Object.freeze(['listing', 'qty', 'max_each', 'deliver', 'ask_each']),") }, 'IS-5'],
    ['a market subfield named like a value, pinned too', { ...real, [EDGE]: real[EDGE].replace("market_cancel: Object.freeze(['listing']),", "market_cancel: Object.freeze(['listing', 'refund_gold']),") }, 'IS-5'],
    ['the market subfield table unreadable', { ...real, [EDGE]: real[EDGE].replace('export const MARKET_FIELDS = Object.freeze({', 'export const MARKET_FIELDZ = Object.freeze({') }, 'IS-5'],
    ['a pinned engine intent nobody sends', { ...real, 'src/shell/windows/inventory/actions.js': real['src/shell/windows/inventory/actions.js'].split("edgeIntent('eat'").join("edgeIntentX('eat'") }, 'IS-5'],
    ['the link calls an Edge Function the pin does not name', plant(LINK, "const x = () => post('/functions/v1/grant-gold', {});"), 'IS-6'],
    ['a second fetch', plant('src/app/world-pane.js', "fetch('/rest/v1/rpc/hr_load');"), 'IS-3'],
    ['a table read through supabase-js', plant('src/app/boot.js', "client.from('player_state').select('*');"), 'IS-3'],
    ['an RPC through supabase-js', plant('src/app/boot.js', "client.rpc('hr_load', { p_slot: 0 });"), 'IS-3'],
    ['a stale allow entry (the reader of hr_create_hero gone)', { ...real, 'src/session/account-session.js': real['src/session/account-session.js'].split("'hr_create_hero'").join("'hr_create_heroX'") }, 'IS-'],
    ['negative control: an RPC named in a comment', plant('src/app/boot.js', "// server.rpc('hr_vendor_sell')"), null],
  ];
  let bad = 0;
  for (const [name, f, want] of cases) {
    const got = check(f);
    const ok = want === null ? got.length === 0 : got.some((g) => g.startsWith(want));
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${name} → ${got[0] || 'GREEN'} (want ${want || 'GREEN'})`);
  }
  if (bad) { console.error(`✗ client-intent-surface --selftest: ${bad} case(s) wrong`); process.exit(1); }
  console.log('✓ client-intent-surface --selftest: all ' + cases.length + ' cases behave');
  process.exit(0);
}
const problems = check(files());
for (const p of problems) console.error('✗ ' + p);
if (problems.length) process.exit(1);
console.log(`✓ client-intent-surface: the client names ${Object.keys(CLIENT_RPCS).length} RPCs (${Object.keys(CLIENT_RPCS).join(', ')}), sends the edge its slot or ${Object.keys(CLIENT_EDGE_INTENTS).length} pinned item intents (names and counts), through one link`);
