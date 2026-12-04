# Pre-EA Security review, Part E: Tamsin's tally, the Game Master, the castle, and the gap sweep

2026-12-04, security-engineer, branch `sec/review-e` at the set `61f5e6017f` (`origin/set/v0.2.144` f90eca6b67 is its ancestor, so the merge is a no-op). CLAUDE.md sections 2 and 3.7.

**What was attacked.** The final bodies on the replayed chain (PGlite, 956 steps through `1128-job-amount.sql`, every public function dumped from `pg_proc`), driven as PostgREST drives them (JWT subject, request path, `set local role authenticated`, the pre-request hook where it matters) and the real edge verb `set_activity` as `hr_engine`. No production access. Probes that carry a finding are committed in `part-e-probes/` and run from the worktree root (`node .claude/coordination/security-review-2026-12-04/part-e-probes/<file>`). Standing guards run here at 61f5e6017f: `tests/gm-tools.mjs` exit 0 (30 arms), `tests/tally-tasks.mjs` exit 0 (16 arms).

## Verdict: GO-WITH-CHANGES

E-1 and E-2 must land first. E-3 to E-6 are Low and recommended; if they do not land they are accepted residual risk as stated in their rows. No player can reach a Game Master power, the tally pays only server-counted, server-priced, once-a-claim work, and no castle verb is reachable by any request role.

| | Closed | Bounded and journalled | Remains (trigger) |
|---|---|---|---|
| Part E | Forged task ids, double and not-done claims, cross-hero tally writes, a player reaching any GM power or the GM tables, GM grants to another account, every castle verb | Tally pay (3 claims a hero a UTC day, the catalogue's gold); GM self-grants (gold 1,000,000 a call and 10,000,000 a day, items 1,000 and 10,000, a Level up to 500 and 50 grants a day; `hr_gm_log` plus `player_ledger`); GM moderation (60 a minute, append-only log) | E-1 a GM account's town fuel job; E-2 a mid-hunt company line; E-3 a tally re-render; E-4 a re-created verb name; E-5 a stolen GM session; E-6 lighting the castle |

## Findings

| # | Sev | Status | Surface | Blast radius | Caught today? |
|---|---|---|---|---|---|
| E-1 | Medium | CONFIRMED | GM-granted fuel reaches the world fire (every hero's Level XP dial) through the edge | Every hero's Level XP while a fire burns, up to one account's share | No |
| E-2 | Medium | CONFIRMED (write), PLAUSIBLE (dodge) | Part C's C-2 class has a second live door, `hr_company_line_set` | Party members' deaths (as C-2) | No |
| E-3 | Low | CONFIRMED | Tally gold is read at the claim, not the take | Gold into purses, once per re-render | No |
| E-4 | Low | CONFIRMED | The GM door's list names a dropped verb | A future verb of that name opens to a GM unreviewed | No |
| E-5 | Low | PLAUSIBLE | A stolen GM session has no second factor and no day cap | Every player's access, reversible | No |
| E-6 | Low | CONFIRMED (dark) | Three castle catalogue rows name cut items; castle tables readable by everyone | None today; the castle on lighting | No |

### E-1. MEDIUM, CONFIRMED. A Game Master's granted fuel feeds the Hearthrise, the world fire that sizes every hero's Level XP

- **Where.** `supabase/migrations/1043-hearthrise.sql:193-212` `hr_hearth_fire_fold` folds every account's fuel rows (`l.kind = 'craft' and l.user_id is not null`) into `hr_hearth_fire.fuel` with no wall predicate; `hr_hearthrise_light` sizes the next fire from it and `hr_live_xp_windows` pays the lit size as the world `xpPm` dial (event `hearthrise`, type `xp_bonus`, scope world, its switch `event_xp_bonus` armed for everyone at the chain end). The door that walls a GM account (`hr_access_check`, `2027-03-13-gm-tools.sql`) guards PostgREST paths only; the edge's `set_activity` reaches a walled account (`hr_engine_closed` checks admission, not the wall). `hr_weekly_actives_count` (`1014-works-goal-sized.sql`) also counts a GM account.
- **Exploit.** (1) The GM grants itself bones (`hr_gm_grant_item`, on the door's list, 1,000 a call, 10,000 a day). (2) Edge `set_activity {kind:'artisan', id:'fuel_bones'}` on its own hero, then collect. (3) The minute cron `hr_hearthrise_tick` folds the craft rows, up to 4 shares (1,452 fuel) a UTC day for the account. (4) The next fire is lit from fuel over goal (goal = 363 x weekly actives x days).
- **Evidence.** `part-e-probes/e1-gm-fire.mjs`: grant 1,000 bones ok; the run collected an hour (bones -1,000, inner_flame +15,600 XP); the fold added **1,000 to the world fire (0 to 1,000)** and wrote the GM's `hr_hearth_fire_day` share 1,000, identical to the player control (1,000).
- **Blast radius.** Every hero's Level XP while the fire burns. The GM alone supplies 4/actives of the goal: at 4 or fewer weekly actives all 5 marks (pm 1,100 to 1,250), at 10 two marks, at 21 or more none. Journalled (admin grant, craft rows, the fire day row) but XP already paid is not reversible. It breaks the wall's invariant that nothing a GM is granted reaches another player (CLAUDE.md section 2).
- **Change.** In `hr_hearth_fire_fold` add `and not exists (select 1 from public.hr_gm_accounts g where g.user_id = l.user_id)`; the same predicate in `hr_weekly_actives_count`. Guard: arm `GM-W-FIRE` in `tests/gm-tools.mjs` (a walled account's fuel run folds 0, a player's folds; mutant: drop the predicate) and `hr_hearth_fire_day` on `GM-W-FUTURE`'s list. This is the only cross-account fold of the ledger on the chain (the boards filter `hr_lb_hidden`, the Works total and the market are row-walled).

### E-2. MEDIUM. C-2's class has a second door: the company line writes the party's "all come home" mid-hunt

- **Where.** `hr_company_line_set` (`1051-company-start.sql:303`, its update restated by `1111-party-home-together.sql:37`) writes `player_state.party_leave_together` for every hero of the account under `hr_hunt_lock` with no `hunt_open` refusal and no horizon. Every settle reads the leader's column through `hr_party_leave_together_of` (`1093-party-rule.sql`). Part C's C-2 names only `hr_party_leave_together_set`. Same class, other writers of settle-read inputs with no refusal: `hr_item_lock`, `hr_item_lock_many` (the member read's sell-to-cover set reads `hr_item_locked`) and `hr_loot_plan_copy` (`hr_hunt_loot_rules`), the Low half of C-2.
- **Evidence.** `part-e-probes/e2-company-line.mjs`: with a hunt open, `hr_company_line_set('if_one_falls','all_home')` answered ok and the column went null to true; `hr_item_lock` and `hr_loot_plan_copy` answered ok. The foreseen-death dodge is C-2's live mechanism (PLAUSIBLE, not re-run here).
- **Change.** C-2's fix covers all four writers (refuse `hunt_open`, or write a horizon-held value), and C-2's proposed `tests/lever-horizon-sweep.mjs` finds writers by the table and column they write, never by verb name, so it lists `hr_company_line_set`. Lands with C-2's live half.

### E-3. LOW, CONFIRMED. A held tally task pays the catalogue's gold at the claim

- **Where.** `2026-12-23-tally-tasks.sql:399` and `:426`: `hr_tally_claim` pays `c.gold` from `hr_tally_tasks` when it pays; `hero_tally_tasks` freezes the count at the take (TL-1) and stores no gold. Part B's B-1 class.
- **Exploit.** Finish tasks and keep them unpaid (stay out of town, or sit on the day cap) across a known re-render, then collect. The staged 1066 is one: Cellar 25 to 420, Thicket 480 to 4,700, Rat King 1,020 to 4,700, Fordsunk 2,560 to 5,500, Barrow Knights 3,400 to 5,700, Gatekeepers 4,290 to 6,600.
- **Evidence.** `e-tally-gm-castle.mjs` T-5: a task finished two days before a x10 re-render paid **4,200** (finished at 420).
- **Change.** `hero_tally_tasks.gold bigint not null`, written by `hr_tally_accept`, `hr_tally_take_on_entry` and the keep re-take; `hr_tally_claim` pays `t.gold`. One arm in `tests/tally-tasks.mjs` (mutant: the claim re-reads the catalogue). Same pass as B-1. Bound if accepted: 3 held tasks a hero, 4 heroes, 3 claims a hero a day, once per re-render.

### E-4. LOW, CONFIRMED. The GM door admits a verb name that no longer exists

- **Where.** `2027-03-13-gm-tools.sql:140` seeds `hr_gm_wall_allow` with `hr_buy_hero_slot` (dropped since). The door admits any RPC by name.
- **Change.** Delete the row; add an `allowlist_names_no_function` list to `hr_assert_grant_hygiene` (or a `GM-DOOR` arm: every allowlisted name is a live client-executable function).

### E-5. LOW, PLAUSIBLE. A stolen GM session moderates every player with no second factor

- **Where.** `hr_gm_open` (`2027-03-13-gm-tools.sql`) checks the `hr_gm_accounts` row only: no MFA level, and ban, mute and stop are held to 60 a minute with no day cap and no alert.
- **Blast radius.** Every player's access (a ban signs heroes out and leaves their hunts); journalled in append-only `hr_gm_log`; unban reverses it, lost hunting time does not come back.
- **Change.** `hr_gm_open` refuses unless `auth.jwt()->>'aal' = 'aal2'` (Supabase MFA on the GM account, Tyler's setting); a day cap on ban, mute and stop; a maintenance alert past N actions an hour.

### E-6. LOW, CONFIRMED (dark). Castle catalogue rows name cut items, and the castle tables are readable by everyone

- **Where.** `hr_castle_items` (`2026-08-08-clan-seat.sql:168-169`) still holds `field_ration` (90), `iron_fitting` (480), `timber_beam` (300), none in `hr_items` after the bench cut; no FK. Only `clan_deposit__ungated` reads the table.
- **Today.** Unreachable (C-1 below).
- **Change before the castle lights.** Delete the three rows or add `references public.hr_items on delete cascade`; give the castle its own review (its verbs are the 2026-08 bodies); scope `clan_stores`, `clan_withdrawals`, `clan_work_*`, `clan_tavern` reads to members (each is `USING true` for every role, anon while closed mode is off: D-5's class).

### Observations (design, not findings)

- A leader's press spends guests' resources: a boss call takes each present seat's stamina for up to 100 fights (`hr_boss_call`; fight fee 0 today), and the hall takes a guest account's unlocked Hall Key (market 560 to 80,000) when the leader holds none (`2027-04-24-hall-key-any-seat.sql:97`, required by `tests/boss-hall-db.mjs` HD-SEAT). Same consent class as Part D's observations; a per-seat opt-in for another account's key would close it.
- `hr_hunt_after_start` (cron) charges the training quote at the hunt's end, a price the player never saw (B-4 class). `hr_login_claim` puts its reward in the bag with no stack fuse (B-2 class).

## Rows cleared

| Row | Attacked | Evidence | Why it holds |
|---|---|---|---|
| Tally forged ids | 7 bad task ids (case, SQL, 41 chars, blank, null, a space), bad weight, slots 9, -1 and 3, no key, 4 bad slot orders, drop and keep of an unheld task | T-1: 14 refusals by name, 0 rows written | Catalogue and regex checks before the hero lock; the order must be a permutation of the config's slots |
| Tally not done | Collect at 14 of 15; client UPDATE, INSERT claim, `hr_tally_claim`, `hr_tally_count`; engine `hr_tally_claim` | T-2: paid [], purse unmoved; all five 42501 | CHECK `(done_at is null) = (kills < target)`; only the settle's `hr_tally_count` (no request-role EXECUTE) counts, its kills by monster held to the window's kills (TT-5b) |
| Tally double claims | Same key, a new key, the inner claim twice in one transaction, keep | T-3: +420 once, one claim and one ledger row; replay answers the first; the second claim pays 0; keep resets to 0/15 | `for update of t` plus delete or reset; `unique (user_id, slot, day, ordinal)`; key replay |
| Tally day boundary | Three claims dated today, three dated yesterday; rewrite of a claim | T-4: the fourth waits `cap`; yesterday's do not count (ordinal 1); UPDATE refused "append-only" even to the owner | The server's UTC day; the cap counts append-only rows per hero |
| Tally races | Settle, collect and carry-on on one hero | Reasoned (PGlite is one backend) | Every caller takes `hr_hunt_lock` for that hero before the claim; the cap count runs after it; the ordinal index fails closed; carry-on's claim rolls back with its sub-block |
| Tally ownership and town | Another account's keep and drop; collect and accept mid-hunt | T-6: not_held, rows unchanged, 0 rows readable; T-7: `tally_pays_in_town`, `tally_in_town` | Every verb acts on `auth.uid()`; own-read RLS; no client write grant |
| GM powers vs a player | All 10 client powers with forged args; the engine stop naming a player as the GM; the inner helpers | G-1: each `{"ok":false,"error":"refused"}`; inner helpers 42501; no gold, Level, ban, mute or GM line moved | `hr_gm_open` needs an `hr_gm_accounts` row for `auth.uid()`; the edge passes the verified subject (`supabase/functions/hr-accrue/index.ts:624`) |
| GM tables | Client and engine writes to `hr_gm_accounts`, `hr_gm_wall_allow`; reads of the log | G-2: 42501 each; a player reads 0 rows, a GM its own; no function inserts a GM row | Only a migration writes the row; `hr_gm_account_guard` refuses an account with a hero and lifting the wall while heroes stand |
| GM grants | Gold, a Level, a replayed key | G-3: GM purse +1,000,000, player +0; replay returns the receipt; ledger `admin gm_grant:*` and `hr_gm_log` ok rows; 0 GM heroes on the boards | Grants name no account; `hr_apply` journals; `hr_lb_hidden` |
| GM wall past the door | Clan found, party invite, Works gift, whisper, crier as the GM with the door bypassed | G-4: `gm_walled` each, no gold moved; `gm-tools` 30 arms exit 0 (market, chat, friends, party, hearth, finds, boards, clans, boss) | Row walls on every shared table's insert; E-1 is the one fold outside them |
| GM window | `src/shell/windows/game-master.js` | Body loads only when the server's `gm` section says so | The RPCs are the authority |
| Castle | 34 castle verbs for anon, authenticated, service_role, hr_engine; a client and engine deposit of a cut item; cron | C-1: EXECUTE on 0; 42501 x3; no cron names a clan or castle verb | Hidden by grants (no switch exists); the stale rows have no reachable reader |
| Paid looks and names | Rename, colors, titles, Town shows, house dummies | Read | Server quote under the hero lock, `quote_changed` echo, keyed, gated, one `hr_apply` journal row, per-day caps; titles need server-counted kills |
| Boss calls, hall, catacombs | Fight count, price, other seats | Read | Catalogue max, quote echo, all seats or none; the key leaves once from the holder's own ledger; catacombs switch off |
| Hearth, login reward, outfits, factions, trait buy, companions, trophies | Item, Premium, standing, ownership | Read | Own bag item spent once, per-day caps, Premium from the server column once a UTC day, standing and kills server-counted, the trait verb sells two legacy traits for Marks only, the trophy moves no value |
| Residue and settings | `hr_put_client_state`, coach, plans | Read | Deny-list of authority keys, 256 KiB cap; no server body reads `client_state` except `hr_state_of` for its owner |
| Sign-up and names | `beta_invite_check` (anon), the sign-up trigger, name verbs | Read | One code, one account under the row lock; the check names one code and nothing else; name rules are Part D's |

## Gap sweep: every request-role entry point, cron job and edge verb at the chain end

1,044 public functions, 633 SECURITY DEFINER; 186 authenticated-executable (= 190 `hr_client_rpc_baseline` rows with the 4 anon), 40 engine, 31 service role; 34 cron jobs; 19 edge verbs. `hr_assert_grant_hygiene(false)` returns all ten lists empty. Each of the 304 entry points sits in exactly one row (generated, none unassigned). Internal SECURITY DEFINER bodies are reachable only through these.

| Family | Entry points | Part |
|---|---|---|
| Clan founding price | hr_clan_found | A+D |
| Crier | hr_crier_send | A+D |
| Glows | hr_weapon_glow_buy, hr_weapon_glow_pick | A |
| Hall works | cron hr-hall-works, hr_hall_work_buy | A |
| Market | cron hr-market-expire, cron hr-market-sales-prune, edge market_browse, market_buy, market_cancel, market_item, market_list, market_mine; engine hr_market_browse, hr_market_buy, hr_market_cancel, hr_market_item, hr_market_list, hr_market_mine | A |
| Offers | hr_offer_decline, hr_offer_send, hr_offer_view | A |
| Press keys | engine hr_press_decided | A |
| Store | edge shop_buy | A |
| Time and work blocks, stamina | cron hr-time-auto, hr_time_auto_set, hr_time_buy, hr_time_offer_answer | A |
| Bench cut | hr_hallmark, hr_jewel_reforge | B |
| Carry on | hr_carry_on, hr_carry_on_plan | B |
| Farm | hr_farm_harvest, hr_farm_harvest_clear, hr_farm_harvest_replant, hr_farm_plant, hr_farm_tend, hr_farm_upgrade_plot, hr_farm_water | B |
| Heroes, kits, recruits | hr_create_character, hr_create_character__as (service), hr_create_hero, hr_recruit_company | B |
| House, plots, NPC sales | edge unlock_buy, edge vendor_sell, edge vendor_sell_many, engine hr_unlock_buy | B |
| Storage and bag moves | hr_account_items, hr_bank_move, hr_bank_move_many, hr_storage_chest_build | B |
| Town Works | hr_town_sinks_view, hr_town_works_give, hr_town_works_view | B |
| Trade jobs | cron hr-trade-jobs, hr_trade_job_count_quote, hr_trade_job_end, hr_trade_job_quotes, hr_trade_job_start | B |
| Training and its gear | hr_training_gear_buy, hr_training_gear_open, hr_training_gear_switch, hr_training_start | B |
| Blessings | hr_blessing_buy | C |
| Engine bodies and engine verbs | cron hr-tick-run, hr-tick-enrol, hr-tick-cron-log-prune, hr-tick-probe-prune, hr-tick-shadow-prune; edge accrue, company_wear, eat, equip, hunt_settle, set_activity, sheet; engine hr_accrue_cap_ms, hr_accrue_read, hr_apply, hr_bestiary_of, hr_character_sheet_inputs, hr_character_sheet_put, hr_collection_of, hr_company_wear_apply, hr_engine_closed, hr_hunt_apply_instance, hr_hunt_instance_read, hr_hunt_lease_free, hr_hunt_open_of, hr_hunt_watch_note, hr_level_from_xp, hr_offline_cap_ms, hr_partied, hr_perks_of, hr_rate_gate, hr_renown_of, hr_seed, hr_state_of, hr_tick_probe_commit, hr_tick_probe_fetch, hr_tick_settle, hr_tick_town_state, hr_total_level, hr_xp_for_level | C |
| Hunt verbs, setups, bar, presets | hr_action_set_copy, _delete, _options, _put, _rename; hr_ground_setup_set; hr_hunt_analyzer, _change, _enter, _leave, _preset_apply, _preset_delete, _preset_read, _preset_rename, _preset_save, _restart, _restock, _risk_set, _room_risk_set, _set_preset, _target_kind_set; hr_mark_seen | C |
| Loot rules, auto-sell, item locks | hr_item_lock, hr_item_lock_many, hr_loot_dispatch, hr_loot_plan_copy, hr_loot_rule_set | C (E-2 adds three writers) |
| Party rule levers | hr_party_lead_set, hr_party_leave_together_set | C |
| Temper, imbuements, Inner Flame, Talents (dark) | hr_flame_burn, hr_flame_stoke_set, hr_imbue_apply, hr_talent_auto_set, _build_save, _reset, _spend, _spend_plan, _spend_suggested, hr_temper_rank, hr_temper_seat | C |
| Tower, key chests, key ring | hr_chest_open, hr_chest_stoke_default, hr_key_ring_store, hr_tower_start | C |
| Trait pieces | hr_piece_sell, hr_piece_wear | C |
| Bug reports | bug_report_submit; triggers bug_reports_insert_guard, bug_reports_triage_sync (service) | D |
| Chat, whispers, Global flush | cron hr-chat-global, hr_chat_history_floor (anon), hr_chat_recent, hr_chat_send, hr_whisper_send, hr_whispers_recent | D |
| Clans | clan_invite_revoke, clan_join, clan_join_policy_set, clan_kick, clan_leave, hr_clan_browser, hr_clan_invite, hr_clan_rank, hr_clan_roster; hr_clan_member_cap_guard, hr_clan_week_start (service) | D |
| Friends and blocks | hr_block_set, hr_friend_answer, hr_friend_link, hr_friend_link_redeem, hr_friend_remove, hr_friend_request | D |
| Gates, grant hygiene, hourly fold | cron hr-grant-hygiene, cron hr-ledger-hours, hr_access_check (anon), hr_admitted | D |
| Parties | cron hr-hunt-party-sweep, cron hr-party-reap, hr_hunt_party_accept, _decline, _disband, _invite, _invite_own, _invite_player, _kick, _leave, _start, _warn, hr_party_hold_set | D |
| Presence and social poll | hr_ground_presence, hr_heartbeat, hr_presence_leave, hr_presence_quiet_set, hr_set_presence_quiet, hr_social_poll, hr_social_state | D |
| Tamsin's tally | hr_tally_accept, hr_tally_collect, hr_tally_drop, hr_tally_set, hr_tally_view | E |
| Game Master powers | edge gm_stop, hr_gm_ban, hr_gm_grant_gold, hr_gm_grant_item, hr_gm_grant_level, hr_gm_hero, hr_gm_mute, hr_gm_online, hr_gm_say, hr_gm_unban, hr_gm_unmute; engine hr_gm_stop_gate, hr_gm_stop_result | E |
| Castle and the old clan economy (closed) | 34 verbs (clan_deposit, clan_vote_*, clan_contribute, clan_create, clan_feast_*, clan_work_*, clan_upkeep_settle, clan_vice_set, clan_seat_read, hr_clan_order_create, hr_clan_vote_settle*, and their __ungated bodies): no request-role EXECUTE | E |
| Boss calls, the hall, catacombs | hr_boss_call, hr_boss_call_view, hr_boss_hall_enter, hr_catacomb_start | E |
| The Great Hearth and Hearthrise | cron hr-hearthrise, hr_hearth_burn | E (E-1) |
| Paid looks and names | hr_hero_colors_set, hr_hero_colors_view, hr_hero_rename, hr_house_dummy_unlock, hr_title_buy, hr_title_wear, hr_town_show | E |
| Premium reward, outfits, factions, trait buy, companions | hr_companion_equip, hr_faction_join, _outfit_claim, _swap_cancel, _swap_finish, _swap_start, hr_login_claim, hr_outfit_bundle_use, hr_outfit_set, hr_trait_buy | E |
| Plans and settings | cron hr-hunt-after, hr_account_coach, hr_company_line_set, hr_hero_plan_set, hr_hunt_after_set, hr_put_client_state | E (E-2) |
| Trophies | edge trophy_claim, engine hr_trophy_claim, hr_trophy_of | E |
| Names, sign-up gate, beta invites | beta_invite_check (anon), claim_display_name, hr_character_name_set, hr_display_name_available; service hr_beta_code_norm, hr_beta_gate_message, hr_beta_gate_on_auth_user, hr_beta_signup_log_immutable, hr_canon_display_name | E |
| Reads | hr_frame_rebase, hr_inspect, hr_leaderboard (anon), hr_load, hr_server_now, hr_town_go, hr_town_here, hr_town_move, hr_town_of, hr_town_view, hr_town_walkers, hr_world_finds_of; service hr_lb_boards, hr_lb_num, hr_lb_skills, hr_lb_unsourced | E |
| Service-role pure helpers | hr_bounty_kill_range, hr_bounty_reward, hr_bounty_unlocked_tier, hr_coach_ids_ok, hr_coach_union, hr_fnv1a, hr_guard_game_save, hr_hunt_band, hr_hunt_band_mul, hr_hunt_share, hr_utc_day_key | E |
| Ops crons and prunes (no value) | cron hr-alert-relay, hr-combat-xp-credit-prune, hr-cron-health, hr-frame-memo-prune, hr-intents-prune, hr-kill-credit-prune, hr-ledger-prune, hr-live-events-announce, hr-ops-capacity, hr-progress-prune, hr-realtime-frame-prune, hr-rejections-prune, hr-slot-health, hr-town-refresh, trim-chat-messages, trim-chat-whispers, trim-game-events | E |

## Not covered

- True races: PGlite is one backend; the tally's settle, collect and carry-on race and a GM's concurrent grants were reasoned, not raced. Run a collect-versus-settle race on the rehearsal copy.
- Production: how many `hr_gm_accounts` rows exist, and which done tally tasks will be held when 1066 applies (E-3).
- Not on the chain, so not reviewable yet: Crowns, the Crowns book, Steam purchases and the EA entitlement, on-call hire. Each needs its own review before it lights.
