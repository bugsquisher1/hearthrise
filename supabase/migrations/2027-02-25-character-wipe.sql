-- ════════════════════════════════════════════════════════════════════════
-- 2027-02-25-character-wipe.sql — A DECLARED WIPE: EVERY HERO AND EVERYTHING A HERO OR ACCOUNT HAS EARNED GOES, ONCE.
--   ACCOUNTS, THE ALLOWLIST, THE FRIEND GRAPH, CATALOGUES AND OPERATOR ROWS STAY (lane/c-char-wipe, backend-architect, 2026-11-04).
--
-- STATUS: STAGED. ⚠ APPLY ONLY ON TYLER'S WORD, AS PART OF THE WHOLE PROCEDURE. It is in tests/schema-apply-order.json
-- `excluded`, never replayed. tools/apply-migration.mjs, one file per call, never inside begin/commit. IRREVERSIBLE except by the
-- daily backup taken before it. EDGE: no deploy. CLIENT: no change has to land first (below).
--
-- ── THE PROCEDURE, IN THIS ORDER ─────────────────────────────────────────────
--   0. the Wipe Announced switch on since the day it was announced (below), closed_mode ON (it is), and a pre-wipe backup exists (dashboard: Database, Backups).
--   1. 2027-02-14-market-off.sql            list and buy answer market_closed.
--   2. 2027-02-20-market-wipe.sql           the market's three tables empty, the expiry sweep unscheduled.
--   3. THIS FILE                            refuses unless 0-2 hold.
--   4. 2027-02-20-market-wipe-resume.sql    the sweep scheduled again.
--   5. 2027-02-14-market-on.sql             the market opens; it refuses until step 4 ran.
--   Then, 30 s later, read: select count(*) from public.player_state;   (players may have started again: heroes they made are theirs)
--
-- ── WHAT GOES, WHAT STAYS ────────────────────────────────────────────────────
--   GOES (c_wipe, 134 tables): heroes and every row keyed on one; the company's plans; the account's gold, Storage, house and land; names; parties;
--     hunts and their instances, worlds and leases; the ledger and its rollup; chat lines, whispers and world notices (a line names a
--     hero); presence, town bodies and the play cap's claims; the rate counters, refusal aggregates and intent journal; the tick's
--     per-character rows; clans; the town snapshot (its own 25 s cron rebuilds it); bought hero slots (flag rows in player_progress);
--     the gold sinks' records (shows, gold given, titles held, the Town Works' totals and gifts: made of gold this file deletes, naming
--     heroes who no longer exist). The sink lanes' tables are on these lists from the first edit; a name whose table doesn't exist yet
--     is skipped (tests/char-wipe.mjs CW-SINKS), so the lanes can land in any order.
--   STAYS (c_keep): auth.*, profiles (reset to a fresh signup's shape), hr_access_allowlist (untouched: closed mode still decides who
--     plays), friend_links, friend_requests, chat_blocks (a player's social choices), bug_reports (the team's triage), beta_invites and
--     beta_signup_log (the signup record), hr_lb_hidden (who the boards leave out), hr_tick_config and hr_tick_shard_cursor (their
--     cursors nulled), hr_name_holds (owner cleared: a name a moderator pulled stays pulled; every other name is free again),
--     hr_gm_accounts and hr_gm_log (the Game Master and his journal; his walled heroes follow the wipe like anyone's), hr_bans and hr_chat_mutes
--     (a character wipe doesn't forgive a ban), the friend link's two tables (the friend graph), the three Steam sign-in tables (an
--     account's way in), Global's batch cursor, and the Great
--     Hearth's fire row (its fuel and boss marks reset to an unlit count: they were earned by heroes the wipe clears) and its lit windows.
--   THE STEAM DEMO'S ACCOUNTS KEEP THEIR HEROES (Tyler, 2026-12-24: demo heroes carry over to the full game). An account the demo made
--     (steam_links.made_by_demo, 2520-steam-sign-in.sql), bought since or not, keeps every row of its own on the tables above: heroes, names,
--     bags, gold, Storage, house, journal and finished hunts. Its rows are set aside, the tables truncated for everyone, and its rows put
--     back as they were (no trigger runs on them, every key is checked). A NEW TABLE with a user_id is kept for them unless it is on
--     c_shared: what belongs to a group or to the moment (clans, parties, chat, presence, the town's gifts, the tick's rows), which goes
--     for them too. Refused while one of them hunts, or has goods or gold on the Market: neither can be put back whole.
--     WHAT THEY ARE OWED IS PAID FIRST (§1): world boss marks reached and not taken, to Storage, full or not; and a clan withdrawal still
--     waiting, to the purse, as far as the clan's treasury holds it. What a member gave a clan is the clan's, and goes with it.
--     HELD UNTIL THEN: hr_flags 'wipe_announced' (2521-steam-demo.sql) holds those accounts from trade and gifts from the day the demo opens.
--     This file refuses while the demo is open, or while one of them exists and the switch is off, and turns it off at the end.
--   MUST ALREADY BE EMPTY (c_market): market_listings is the escrow, so its own file empties it first; this file refuses otherwise.
--   NAMES NO PLAYER (c_no_player): catalogues, config, baselines, operator logs. Counted before and after.
--   ALSO: every row of leaderboard_ranked (a refresh), private frames in realtime.messages (no page can read them back).
--
-- ── AN UNKNOWN TABLE STOPS THE WIPE ─────────────────────────────────────────
--   The lists were generated from the replayed catalog, and §0 re-reads the live one: every public base table must be on exactly one
--   list, and no table on c_no_player may hold a person column (a uuid not named as something else, or a foreign key to auth.users,
--   profiles or a wiped table). A table added since refuses the file by name. Add it to a list, re-run tests/char-wipe.mjs.
--
-- ── OPEN HUNTS ───────────────────────────────────────────────────────────────
--   Dropped, not settled: no window is paid and no hero comes home, because the bag, the hero and the purse go in the same statement.
--   TRUNCATE waits for a settle in flight (lock_timeout 10 s, then the file fails whole and can be run again). A settle whose engine
--   read before the commit lands after it on a missing instance: refused, no row (tests/char-wipe.mjs CW-STALE). The tick finds no
--   due session and posts nothing. A window the engine had computed for a hero that no longer exists has nothing to pay.
--
-- ── THE BROWSER ──────────────────────────────────────────────────────────────
--   NO CLIENT CHANGE MUST LAND FIRST. All residue is server-side (`player_state.client_state`: coach progress, seen deaths, summaries,
--   away stamps, HUD), so it goes with the row. A device keeps only its sign-in and the tab's list of open heroes; a hero the server no
--   longer holds doesn't load, and the characters screen is drawn (played: tests/char-wipe-world.mjs). A TAB LEFT OPEN through the wipe
--   on a build before this lane's stands still until it reloads, and until then can put a pending residue field into a hero made in
--   that slot elsewhere; the build with this lane's client half lets the hero go and draws the characters screen (session-core ACC-5).
--
-- ── THE ONE-SHOT FENCE ───────────────────────────────────────────────────────
--   hr_wipe_log row 'character-wipe-2026-11', written in the same transaction. A re-apply is a NO-OP that says so. The next declared
--   wipe (each beta is wiped) is a new file with a new key.
--
-- REVERSIBILITY: restore the pre-apply daily backup. Nothing else.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare
  c_key  constant text := 'character-wipe-2026-11';
  c_wipe constant text[] := array[
    'account_bank', 'account_farm', 'account_farm_plots', 'account_gem_grants', 'account_play_net', 'account_storage_chests', 'account_wallet',
    /* combat training (2027-04-16-combat-training.sql): the skills an account unlocked on its house dummy */
    'account_house_dummy',
    /* the first hour (FB-5): the kits an account was paid (1038-start-kits.sql), so a wiped account is paid them again as new, and what
       the coach taught it (1039-account-coach.sql), so it walks the first hour again */
    'account_kits', 'account_coach',
    'active_bounty', 'character_names', 'character_presence', 'chat_messages', 'chat_whispers',
    'clan_bans', 'clan_invites', 'clan_ledger', 'clan_members', 'clan_order_ballots', 'clan_order_votes', 'clan_requests', 'clan_stores', 'clan_tavern',
    'clan_withdrawals', 'clan_work_labour', 'clan_work_orders', 'clans',
    'display_names', 'game_events', 'game_saves', 'hearth_flames', 'hearthfind_log', 'hearthfind_ordinal', 'hero_play_net',
    'hero_tally', 'hero_tally_claims', 'hero_tally_given', 'hero_tally_tasks',
    /* Tamsin's tally in a party (1177-tally-party.sql): each hero's "Auto-accept the party leader's choices" and the cards its party
       offered it (a card names the hero that took the task); both key on player_state, so they go in the same TRUNCATE */
    'hero_party_follow', 'hero_tally_asks',
    'hr_character_sheets', 'hr_combat_xp_credit_log', 'hr_discord_gift_claims', 'hr_import_marker', 'hr_kill_credit_log',
    'hr_rate_counters', 'hr_rejections', 'hr_return_anchor',
    /* the data download's per-day count (1322-account-privacy.sql): a rate counter like the others */
    'hr_account_export_log',
    'hr_tick_enrolment', 'hr_tick_horizon_log', 'hr_tick_ownership', 'hr_tick_probe', 'hr_tick_shadow', 'hr_world_notices',
    /* a carry waiting for its horizon (1129-carry-horizon.sql, Security C-1): a wiped hero's pending carries go with its bag */
    'hunt_bag_pending',
    /* a piece put on in a hunt, waiting for its horizon (1175-hunt-equip.sql): a wiped hero's pending pieces go with its bag */
    'hunt_equip_pending',
    /* a Join or an Invite pressed from a hunt, waiting for its heroes to come home (1268-leave-then.sql): keys on player_state, a wiped
       hero's plan goes with its hunts */
    'hunt_leave_plans',
    /* what was told in Discord of the heroes the wipe clears, and the records it was told against (2241-discord-feed.sql) */
    'hr_bot_feed', 'hr_bot_level', 'hr_bot_record',
    'hunt_bag', 'hunt_bests', 'hunt_density', 'hunt_instance_faults', 'hunt_instances', 'hunt_parties', 'hunt_party_invites', 'hunt_party_members',
    'hunt_session_events', 'hunt_session_tally', 'hunt_sessions', 'hunt_tick_lease',
    /* the last viewed ask's numbers of a hero's hunt (1060-watched-stamp.sql): its away card's baseline, gone with the hunts it marks */
    'hunt_watch',
    /* what the engine foresees of a watched hunt until its next save (1618-hunt-look-ahead.sql): goes with the instance it plays */
    'hunt_look',
    /* what each open hero's push topic was last sent (1076-frame-delta.sql): a wiped hero's next frame is whole, as a new one's */
    'hr_frame_memo',
    /* an open hunt session's held setup to its seed horizon (1005-lever-horizon.sql): goes with the sessions it holds for */
    'hunt_setup_holds',
    /* an open hunt instance's held scale to its seed horizon (1053-lever-gates.sql): goes with the instances it holds for */
    'hunt_scale_holds',
    'account_gold_given', 'account_round_hours', 'player_titles', 'town_shows', 'town_works_gifts', 'town_works_totals',
    /* the Works' day's goals, sized from the accounts the wipe clears (1014-works-goal-sized.sql): the first read after re-sizes them */
    'hr_town_works_goals',
    /* scaled hunts' banked hours (2027-03-21-scaled-hunts.sql): a hero's, bought with gold the wipe also clears */
    'player_scaled_hours',
    /* a hero's training-item hours (2027-04-23-training-gear.sql): bought with gold or Crowns the wipe also clears */
    'player_training_gear',
    /* a keyed hall's daily prize, the days each hero made its roll (2027-04-25-boss-daily.sql): a hero's, gone with it */
    'player_boss_loot_day',
    /* the live-event announcer's record of the window edges it passed (2027-03-22-live-events.sql), with the System lines the wipe clears */
    'hr_live_event_notices',
    /* a hero's side, its standing, its days, its claims and the journal of them (2027-04-22-faction-standing.sql) */
    'hr_faction_members', 'hr_faction_standing', 'hr_faction_days', 'hr_faction_claims', 'hr_faction_ledger',
    /* a company's side, its standing per side and the pieces it claimed or bought (1068-faction-company.sql) */
    'hr_faction_companies', 'hr_faction_company_standing', 'hr_faction_company_claims',
    /* a hero's Burning Tower best and its climbs (2027-04-24-tower-climb.sql), and its place on the mode boards (2027-04-30-tower-board.sql) */
    'tower_progress', 'tower_runs', 'hr_mode_board', 'hr_mode_board_last',
    /* the highest Tower landing an account's first clear was paid to (1591-tower-first-gold-account.sql): a wiped account climbs again as new */
    'hr_tower_first_paid',
    /* a hero's Hearth Chest warmth, key count and default stokes, the journal of its keys used, and its Key Ring (2027-04-27-tower-chest.sql) */
    'chest_luck', 'chest_opens', 'player_key_ring',
    /* a hero's Hearth warmth for each key family (2027-05-08-catacombs.sql) */
    'chest_warmth',
    /* the Hearth Chest's green window on the square, naming the hero who opened it (2027-05-05-hearth-moods.sql) */
    'hearth_bursts',
    /* the hourly journal's fold cursor, naming the hero it reached (1047-hourly-journal.sql): its next run recreates it at the wipe's hour */
    'hr_ledger_hours_state',
    /* the company's plan lines and each hero's plan (1051-company-start.sql): no row is the defaults, which a wiped account starts on;
       hero_plans keys on player_state, so it goes in the same TRUNCATE */
    'company_plans', 'hero_plans',
    /* each company's trade XP (1059-company-trades.sql): the one copy every hero's trade rows project; it goes with player_skills */
    'company_trades',
    /* the Great Hearth's fire (1043-hearthrise.sql): an account's fuel a day and the world boss falls that marked it, earned by heroes
       the wipe clears (the fire's one row stays and is reset below; a lit window's size stays) */
    'hr_hearth_fire_day', 'hr_hearth_fire_boss',
    /* the world boss (1562-world-boss.sql): his windows' pools, an account's points in them, its marks and their damage buff, all earned by heroes the wipe clears;
       and the points each hunt in his room earned (1796-world-boss-hunt-points.sql), which go with the hunts */
    'hr_world_boss_windows', 'hr_world_boss_accounts', 'hr_world_boss_shares', 'hr_world_boss_hunts',
    'party', 'party_hunt', 'party_hunt_roster_log', 'party_hunt_tally', 'party_invite', 'party_member', 'party_notices', 'party_seekers',
    'party_settle_boundary', 'party_tick_lease',
    'player_action_sets', 'player_blessings', 'player_cosmetics', 'player_equipment', 'player_hunt_active', 'player_hunt_presets',
    'player_intents', 'player_inventory', 'player_item_rules', 'player_ledger', 'player_ledger_rollup', 'player_outfits', 'player_progress',
    'player_skills', 'player_state', 'player_workers',
    /* a hero's lifetime count of Talent resets (1063-level-costs.sql): its first reset is free once ever, a wiped hero starts at none */
    'player_talent_resets',
    /* the company's flame, each hero's Temper ranks, worn imbuements and loot pity (1063-flame-temper.sql): an account's and its heroes',
       earned by heroes the wipe clears; a wiped account lights its flame again from Level 1 and its heroes start with no Temper or pity */
    'company_flame', 'hero_temper', 'hero_worn_imbue', 'hero_pity',
    /* the account's Trait and Signature pieces (1071-trait-pieces.sql): found by heroes the wipe clears; a wiped account starts with none */
    'trait_pieces', 'rare_rounds',
    /* who may be given each Rare and the gives made (1267-piece-give.sql): of pieces the wipe clears; both key on trait_pieces' rows or
       their finders, so they go in the same TRUNCATE */
    'trait_piece_seats', 'trait_piece_gifts',
    /* a piece's rerolls (1368-trait-reroll.sql), and the guide a party hired, who paid and the hunt he is on (1369-party-guide.sql): of
       pieces, parties and hunts the wipe clears, each keyed on one of them */
    'trait_rerolls', 'party_guides', 'party_guide_shares', 'hunt_guides',
    /* a paid cache opening's finds not picked yet, and the caches each account opened a day (1438-ground-caches.sql): of heroes the wipe
       clears; a wiped account starts with none open and its day's cap whole */
    'cache_offers', 'cache_days', 'cache_steered',
    /* a piece on the Weighhouse and its receipts (1271-market-pieces.sql): the listing keys on trait_pieces' row, so it goes in the same
       TRUNCATE (unlike a stack's, a piece listing is never the only copy: the piece is its row, held in place); the receipts name both
       accounts of a sale of a piece the wipe clears */
    'market_piece_listings', 'market_piece_sales',
    /* a Wanted order (1457-market-wanted.sql): the row IS gold held out of a purse this file empties, so it goes in the same TRUNCATE (a
       cancel or the sweep after it would hand pre-wipe gold to a post-wipe account, threat model #12) */
    'market_wanted',
    /* each hunt's frozen flame luck and the Remains its settles burned (1074-inner-flame-luck.sql): a hunt of heroes the wipe clears;
       hunt_flame keys on hunt_sessions, so it goes in the same TRUNCATE */
    'hunt_flame',
    /* each hero's Roads build, its saved builds per hunt and their journal (1064-roads-sample.sql): earned by heroes the wipe clears */
    'hero_talents', 'hero_talent_builds', 'hero_talent_log',
    /* each hero's standing "buy up to N blocks a day" rule and the account's one answer to its offer (1071-work-blocks.sql): a wiped
       account starts with every rule off and is offered it again; hero_time_rules keys on player_state, so it goes in the same TRUNCATE */
    'hero_time_rules', 'account_time_offers',
    /* the company's kit-trade jobs, its trade XP on the jobs' table and its Fine and Master goods (1073-k1-job-slice.sql): earned by heroes
       the wipe clears; trade_jobs keys on player_state, so it goes in the same TRUNCATE */
    'trade_jobs', 'company_trade_xp', 'company_stock',
    /* what a hero's finished job handed over to training (1687-job-then-train.sql): of jobs the wipe clears */
    'trade_job_then',
    /* the hall's works an account bought (1099-hall-work-buy.sql): paid with gold the wipe also clears; a wiped account's hall starts bare */
    'account_hall_works',
    /* the workbench tiers bought and the tools worn (1502-work-benches.sql): gold and work the wipe also clears */
    'account_work_benches', 'account_work_tools', 'account_work_fits', 'account_chest_names',
    /* each hero's weapon glows and the one it shows (1101-weapon-glow.sql): paid with gold the wipe also clears; both key on player_state,
       so they go in the same TRUNCATE */
    'hero_weapon_glows', 'hero_weapon_glow_pick',
    /* the town mounts an account bought and the one each hero rides (1569-mounts.sql): paid with gold the wipe also clears */
    'account_mounts', 'hero_mount_pick',
    'session_claims', 'social_presence', 'town_bodies', 'town_moves', 'town_positions', 'town_seen', 'town_snapshot', 'world_finds',
    /* what a Game Master gave back (2073-gm-return.sql), which reads as rows of the journal cleared here, the scrolls of deaths it clears (2380-death-scrolls.sql), and the rounds of Find
       the Game Master (2075-gm-find.sql) */
    'hr_gm_returns', 'hr_death_scrolls', 'hr_gm_finds', 'hr_gm_finders'];
  /* On c_wipe with a user_id, and gone for the Steam demo's accounts too: shared with others, or true only of the moment. */
  c_shared constant text[] := array[
    'account_play_net', 'character_presence', 'chat_messages', 'chat_whispers',
    'clan_bans', 'clan_invites', 'clan_ledger', 'clan_members', 'clan_order_ballots', 'clan_requests', 'clan_withdrawals', 'clan_work_labour',
    'hearth_bursts', 'hearth_flames', 'hearthfind_log', 'hero_play_net', 'hero_tally_asks', 'hr_account_export_log', 'hr_bot_feed', 'hr_frame_memo',
    'hr_gm_finders', 'hr_hearth_fire_day', 'hr_rate_counters', 'hr_rejections', 'hr_tick_enrolment', 'hr_tick_horizon_log', 'hr_tick_ownership',
    'hr_tick_probe', 'hr_tick_shadow', 'hr_world_boss_hunts', 'hr_world_boss_shares', 'hr_world_notices', 'hunt_guides', 'hunt_leave_plans',
    'hunt_party_members', 'hunt_watch', 'party_guide_shares', 'party_hunt_roster_log', 'party_hunt_tally', 'party_invite', 'party_member',
    'party_notices', 'party_seekers', 'party_settle_boundary', 'session_claims', 'social_presence', 'town_bodies', 'town_moves', 'town_positions',
    'town_seen', 'town_shows', 'town_works_gifts', 'world_finds'];
  -- hr_account_deletions is lane/c-account-delete's, if it lands first: a waiting deletion belongs to the account, which stays.
  c_keep constant text[] := array[
    'beta_invites', 'beta_signup_log', 'bug_reports', 'chat_blocks', 'friend_links', 'friend_requests', 'profiles', 'hr_access_allowlist',
    'hr_lb_hidden', 'hr_name_holds', 'hr_tick_config', 'hr_tick_shard_cursor', 'hr_account_deletions',
    'hr_gm_accounts', 'hr_gm_log', 'hr_bans', 'hr_chat_mutes',
    /* account deletion (1322-account-privacy.sql): the record that a deletion was done, under a stand-in only, and the ban marks a
       deleted banned account leaves (a character wipe forgives no ban) */
    'hr_account_deletion_log', 'hr_ban_marks',
    /* player reports (1326-player-reports.sql): moderation about accounts, not progress; kept by their own retention */
    'hr_player_reports',
    /* the server feature switches (2027-03-21-feature-switches.sql): config naming tester accounts, which outlive a character wipe */
    'hr_feature_switches',
    /* the friend link (1044-friend-link.sql): an account's link and the link it arrived by, part of the friend graph, which stays */
    'friend_link_codes', 'friend_link_redeemed',
    /* an account's own favorites and notes on its friends (1650-friend-marks.sql): part of the friend graph, which stays */
    'friend_marks',
    /* who may whisper to an account and who may invite it (1682-contact-picks.sql): a player's social choice, as its blocks are, never progress */
    'account_contact',
    /* the Discord account a player linked, its one-time code and the server roles still to be taken off (2240, 2242-discord-link.sql): the account's, not progress */
    'hr_discord_link', 'hr_discord_code', 'hr_discord_strip',
    /* the Discord bot's key, its switch and its list of bosses (2240, 2241-discord-feed.sql): config naming nobody */
    'hr_bot_key', 'hr_bot_feed_state', 'hr_bot_boss',
    /* Global's batch cursor (1041-social-clans.sql): names nobody, and stays true once the lines it passed are gone */
    'hr_chat_flush',
    /* the Crowns book, its journal and the looks an account bought (1263-crowns-book.sql): bought with real money, never progress, so a
       character wipe keeps them (a refund is a decision of its own, never a side effect of a wipe) */
    'account_crowns', 'crowns_journal', 'account_looks',
    /* signing in with Steam (2520-steam-sign-in.sql): which Steam account signs in as which account, its append-only record and the
       door's counter. The account stays, so its way in does: a Steam-only account has no other */
    'steam_links', 'steam_sign_ins', 'steam_door_rate',
    /* the Great Hearth (1043-hearthrise.sql): the fire's one row, its count reset below, and each lit window's size, the world's calendar */
    'hr_hearth_fire', 'hr_hearthrise_lit',
    /* the events a Game Master made (2060-gm-events.sql): no account id, and never deleted */
    'hr_gm_events',
    /* the Game Master's lock, its open sign-ins and its notices (2070-gm-lock.sql, 2071-gm-notices.sql): the owner's, never progress */
    'hr_gm_lock', 'hr_gm_unlocks', 'hr_gm_notices', 'hr_gm_notice_posts',
    /* the Claude API's call log (2180-claude-spend.sql) and the bug report summaries (2181-bug-digest.sql): the team's, as bug_reports is */
    'hr_ai_calls', 'hr_bug_digests', 'hr_bug_groups', 'hr_bug_sorted'];
  c_market constant text[] := array['market_listings', 'market_sales', 'market_item_daily'];
  c_no_player constant text[] := array[
    /* where each account id lives (1322-account-privacy.sql): table and column names, no person */
    'hr_account_data_map',
    'hr_activities', 'hr_bench_tax_rates', 'hr_blessing_rule', 'hr_blessing_tiers', 'hr_bounty_board_monsters', 'hr_bounty_monsters',
    'hr_castle_buildings', 'hr_castle_items', 'hr_castle_tiers', 'hr_catalogue_meta', 'hr_character_sheet_engine', 'hr_chat_config',
    'hr_client_rpc_baseline', 'hr_client_write_baseline', 'hr_companion_grants', 'hr_crop_plot_tier', 'hr_crops', 'hr_danger_grounds', 'hr_danger_rules', 'hr_danger_stances', 'hr_db_samples', 'hr_depot_config',
    'hr_dungeon_loot', 'hr_dungeons', 'hr_equip_slots', 'hr_farm_yield_perk', 'hr_feast_foods', 'hr_flags', 'hr_gem_unlocks', 'hr_gm_wall_allow',
    'hr_ground_session_modes', 'hr_ground_tiers', 'hr_time_blocks', 'hr_time_standing', 'hr_level_costs', 'hr_hall_works', 'hr_bench_tiers', 'hr_work_tool', 'hr_work_fits', 'hr_trade_tools', 'hr_weapon_glows', 'hr_mounts', 'hr_crown_store_items', 'hr_crown_store_rule','hr_talent_config', 'hr_talent_roads', 'hr_talent_disciplines', 'hr_work_day', 'hr_store_terms', 'hr_store_grounds', 'hr_trade_kinds', 'hr_trade_levers', 'hr_trade_xp', 'hr_trade_recipes', 'hr_trade_ground_bands','hr_hearth_named', 'hr_hearth_rule', 'hr_hearthfind_items', 'hr_hearthfind_meta', 'hr_hearthfind_sources', 'hr_hero_rename_rule', 'hr_hero_slots',
    'hr_hunt_abilities', 'hr_hunt_action_ids', 'hr_hunt_basic_supplies', 'hr_hunt_condition_limits', 'hr_hunt_condition_metrics', 'hr_hunt_config',
    'hr_hunt_cover_items', 'hr_hunt_end_reasons', 'hr_hunt_ground_spawns', 'hr_hunt_grounds', 'hr_hunt_kill_bounds', 'hr_hunt_lanes', 'hr_hunt_limits',
    'hr_hunt_resumable_kinds', 'hr_hunt_role_rules', 'hr_hunt_roles', 'hr_hunt_roster', 'hr_hunt_set_options', 'hr_hunt_shields', 'hr_hunt_spawns',
    'hr_hunt_stances', 'hr_hunt_supplies', 'hr_hunt_target_modes', 'hr_hunt_travel', 'hr_hunt_vendor_value', 'hr_hunt_weapon_roles', 'hr_hunt_weapons',
    'hr_hunt_world_shape', 'hr_hunts', 'hr_item_buffs', 'hr_item_cuts', 'hr_item_slots', 'hr_items', 'hr_ledger_config', 'hr_level_curve', 'hr_market_config',
    'hr_market_premium_items', 'hr_name_blocklist', 'hr_outfit_dyes', 'hr_outfits', 'hr_players_online_cache', 'hr_plot_tier', 'hr_premium_login_reward',
    'hr_qm_offers', 'hr_recruit_jobs', 'hr_recruit_names', 'hr_recruit_rules', 'hr_room_perks', 'hr_runes', 'hr_server_secrets', 'hr_session_modes', 'hr_settings', 'hr_shop_supply_offers', 'hr_skill_curve', 'hr_flame_skill_curve', 'hr_skills',
    'hr_stamina_refill_rule', 'hr_start_equipment', 'hr_start_inventory', 'hr_start_kit', 'hr_start_kit_lines', 'hr_start_body', 'hr_start_skill_xp', 'hr_state_sections', 'hr_storage_chests',
    'hr_tally_config', 'hr_tally_materials', 'hr_tally_pieces', 'hr_tally_tasks', 'hr_tick_cohort', 'hr_tick_cron_log',
    /* Tamsin's tier book (2027-04-08-tally-worn.generated.sql): the gear tier of every item worn in her slots, a catalogue */
    'hr_tally_tiers',
    'hr_town_maps', 'hr_town_stands', 'hr_town_station_hosts', 'hr_town_stations', 'hr_traits', 'hr_unlock_offers', 'hr_unlocks', 'hr_wipe_log',
    'hr_world_notice_rules', 'hr_xp_table', 'hunt_world_shape_move', 'leaderboard_meta', 'maintenance_alerts', 'maintenance_log', 'piece_depth_move',
    'hr_account_deletion_log', 'hr_sink_rules', 'hr_titles', 'hr_town_works', 'hr_boss_calls',
    /* crafted jewelry's catalogues (2027-03-14-jewelry-catalogue.generated.sql): the Hallmark step, its day limit, the graded rows' ceilings */
    'hr_hallmark_offers', 'hr_hallmark_rule', 'hr_market_ceilings',
    /* the jewel reforge's catalogue (2027-05-09-jewelry-sample-catalogue.generated.sql) */
    'hr_jewel_reforge_offers',
    /* scaled hunts' catalogues (2027-03-21-scaled-hunts-catalogue.generated.sql): the rule, the grounds, the scaled kill bounds */
    'hr_scaled_hunt_rule', 'hr_scaled_grounds', 'hr_scaled_kill_bounds',
    /* the live events' catalogues (2027-03-22-live-events-catalogue.generated.sql): the types and the schedule */
    'hr_live_event_types', 'hr_live_events',
    /* the Claude API's prices and caps (2180-claude-spend.sql): no account id */
    'hr_ai_models', 'hr_ai_features', 'hr_ai_budget',
    /* the Steam demo's one rule (2521-steam-demo.sql): no account id */
    'hr_demo_rule',
    /* the Game Master tools' catalogues (2070-gm-lock.sql, 2072-gm-record.sql, 2074-gm-switches.sql) */
    'hr_gm_risky_verbs', 'hr_gm_powers', 'hr_gm_switch_list',
    /* combat training's catalogues (2027-04-16-combat-training-hunt-sessions-catalogue.generated.sql): the rules and the grounds */
    'hr_training_rules', 'hr_training_grounds',
    /* the training items' catalogue (2027-04-23-training-gear-hunt-sessions-catalogue.generated.sql): skill, hours, bound, price */
    'hr_training_gear',
    /* the Burning Tower's catalogue (2027-04-24-tower-climb-catalogue.generated.sql): its rules and each floor's bound */
    'hr_tower_rules', 'hr_tower_floors',
    /* the gold a hero's first clear of a landing pays (1375-tower-first-gold.sql) */
    'hr_tower_first_gold',
    /* what each house size takes off a hunting block (1596-house-hunting-blocks.sql): the rows stand, the houses go */
    'hr_property_perks',
    /* the Hearth Chest's catalogue (2027-04-27-tower-chest-catalogue.generated.sql): the chest, its key families, keys, stokes, luck and weapons */
    'hr_chests', 'hr_chest_key_families', 'hr_chest_keys', 'hr_chest_stokes', 'hr_chest_luck', 'hr_chest_families', 'hr_chest_weapons', 'hr_chest_weapon_families',
    'hr_chest_outfits',
    /* the Catacomb keys' armor (2027-05-08-catacombs-chest-catalogue.generated.sql): each key's piece a slot and weight */
    'hr_chest_armor',
    /* the keyed halls' catalogue (2027-04-20-boss-hall-hunt-sessions-catalogue.generated.sql): the halls, their keys and limits */
    'hr_boss_halls',
    /* the factions' catalogues (2027-04-22-faction-catalogue.generated.sql): the sides, the rule, the paying grounds, the pieces */
    'hr_factions', 'hr_faction_rule', 'hr_faction_grounds', 'hr_faction_outfits', 'hr_faction_stock',
    /* when the hunt ends (2027-04-25-hunt-after-catalogue.generated.sql): the choices and the rule */
    'hr_hunt_after_choices', 'hr_hunt_after_rule',
    /* the social catalogue (1040-social-catalogue.generated.sql): the clan rules, Global's batch and slow mode, the friend link's window */
    'hr_clan_rules', 'hr_chat_global_rule', 'hr_chat_slow_mode', 'hr_friend_link_rule',
    /* the Great Hearth's rule (1042-hearthrise-live-events-catalogue.generated.sql) */
    'hr_hearth_fire_rule',
    /* the world boss's numbers, marks and cloaks (1562-world-boss.sql) */
    'hr_world_boss_rule', 'hr_world_boss_marks', 'hr_world_boss_cloaks',
    /* the Temper kit a band (1069-gear-phase-b-flame-temper-catalogue.generated.sql, lane/tp-server-1): one item a band, no player in it */
    'hr_temper_kits',
    /* the flame, Temper, imbuement, loot-pity and carry-over catalogues (1063-flame-temper-catalogue.generated.sql) */
    'hr_flame_rules', 'hr_flame_levels', 'hr_flame_fuel', 'hr_temper_rules', 'hr_temper_slots', 'hr_item_levels', 'hr_imbue_rules',
    'hr_imbue_levers', 'hr_loot_rules', 'hr_carry_rules',
    /* the Trait-piece catalogue (1071-trait-pieces-catalogue.generated.sql): the rules, the Traits, each ground's ranks, depths and bases */
    'hr_piece_rules', 'hr_piece_traits', 'hr_piece_fixed', 'hr_piece_grounds', 'hr_piece_depths', 'hr_piece_bases', 'hr_piece_signatures',
    /* the store's price for a Trait piece (1072-piece-verbs-catalogue.generated.sql) */
    'hr_piece_value_rules', 'hr_piece_value_hours',
    /* carry-over's tier rule, slots and each home ground's parts (1143-carry-over-catalogue.generated.sql) */
    'hr_carry_terms', 'hr_carry_slots', 'hr_carry_parts',
    /* the rank a carried Trait takes from Item Level (1378-carry-ranks-carry-over-catalogue.generated.sql) */
    'hr_carry_ranks', 'hr_carry_tops',
    /* the Signatures that drop, their homes and bases (1156-signature-drops-catalogue.generated.sql), and the Hearth Chest's by lock
       (1161-chest-signatures-catalogue.generated.sql), and the day fuse on the land (1172-signature-day-fuse-catalogue.generated.sql) */
    'hr_signature_drops', 'hr_signature_chest_drops', 'hr_signature_rules',
    /* Keep going's ends and floor, and the road the Hunts list recommends from (1185-keep-going-catalogue.generated.sql) */
    'hr_keep_going_ends', 'hr_keep_going_rule', 'hr_road_grounds', 'hr_talent_health',
    /* the armor weight each hunt role suits, a tally take's last step (1202-tally-role-weights.generated.sql) */
    'hr_role_weights',
    /* what a reroll and a guide cost and give (1367-group-sinks-catalogue.generated.sql, 2030-flat-rerolls-group-sinks-catalogue.generated.sql) */
    'hr_reroll_terms', 'hr_reroll_rules', 'hr_reroll_prices', 'hr_reroll_only', 'hr_guides', 'hr_guide_terms',
    /* each ground's sealed cache, what it may offer, its Traits, the open plans and the terms (1437-ground-caches-catalogue.generated.sql) */
    'hr_cache_grounds', 'hr_cache_rows', 'hr_cache_traits', 'hr_cache_plans', 'hr_cache_terms'];
  c_probe constant uuid := '000000c0-0000-4000-a000-0000c4a2e101';
  c_stranger constant uuid := '000000c0-0000-4000-a000-0000c4a2e102';
  v_present text[] := '{}';
  v_removed jsonb := '{}';
  v_kept    jsonb := '{}';
  v_after   jsonb := '{}';
  v_bad     text;
  v_n       bigint;
  v_con     record;
  v_users   bigint;
  v_allow   bigint;
  v_slots   jsonb;
  v         jsonb;
  v_hunt    text;
  v_item    text;
  v_ok      boolean;
  v_colors  jsonb;
  v_demo    uuid[] := '{}';   -- the accounts the Steam demo made
  v_aside   text[] := '{}';   -- the tables whose rows of theirs are set aside
  v_wait    text[];
  v_owed    record;           -- what one of them is paid before the tables go
  v_cols    text;
  v_where   text;
  v_want    text;
  v_got     text;
  t         text;
begin
  -- THE FENCE FIRST: a re-apply answers before any precondition, so it stays a no-op with the market back on.
  if to_regclass('public.hr_wipe_log') is null then
    raise exception 'PRECONDITION: hr_wipe_log (2026-10-21-closed-rebuild-wipe.sql) is absent'; end if;
  if exists (select 1 from public.hr_wipe_log where wipe_key = c_key) then
    raise notice 'character wipe already ran at % — no-op', (select wiped_at from public.hr_wipe_log where wipe_key = c_key);
    return;
  end if;

  -- ── §0 PRECONDITIONS — FAIL CLOSED ─────────────────────────────────────────
  if not coalesce((select enabled from public.hr_flags where key = 'closed_mode'), false) then
    raise exception 'PRECONDITION: closed_mode is not ON: wiping an open game lets players re-create state during the wipe'; end if;
  if (select enabled from public.hr_market_config) is distinct from false then
    raise exception 'PRECONDITION: the market is ON: apply 2027-02-14-market-off.sql first'; end if;
  foreach t in array c_market loop
    if to_regclass('public.' || t) is null then raise exception 'PRECONDITION: public.% is absent', t; end if;
    execute format('select count(*) from public.%I', t) into v_n;
    if v_n <> 0 then raise exception 'PRECONDITION: public.% holds % rows: apply 2027-02-20-market-wipe.sql first (a listing is the only copy of its goods)', t, v_n; end if;
  end loop;
  if exists (select 1 from cron.job where jobname = 'hr-market-expire') then
    raise exception 'PRECONDITION: the expiry sweep is scheduled: apply 2027-02-20-market-wipe.sql first'; end if;
  if (to_regprocedure('public.hr_create_hero(integer,text,jsonb,uuid)') is null and to_regprocedure('public.hr_create_hero(integer,text,jsonb,uuid,text)') is null)
     or to_regprocedure('public.hr_hero_slots_of(uuid)') is null or to_regclass('public.hr_hero_slots') is null then
    -- (an account always owns slot 0; the four-argument create took the starter set as a fifth, defaulted, in 1038-start-kits.sql)
    raise exception 'PRECONDITION: hero creation or the hero slot catalogue is missing: after this file an account would have no way back in'; end if;

  -- AN UNKNOWN TABLE STOPS THE WIPE: every public base table is on exactly one list...
  select string_agg(c.relname, ', ' order by c.relname) into v_bad
    from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relispartition
     and c.relname <> all (c_wipe) and c.relname <> all (c_keep) and c.relname <> all (c_market) and c.relname <> all (c_no_player);
  if v_bad is not null then
    raise exception 'wipe §0: table(s) on no list: % — decide each (goes, stays, or names no player), then apply', v_bad; end if;
  select string_agg(x, ', ') into v_bad from unnest(c_wipe) x
   where x = any (c_keep) or x = any (c_market) or x = any (c_no_player);
  if v_bad is not null then raise exception 'wipe §0: on two lists: %', v_bad; end if;
  -- ...and nothing on the no-player list names one: a uuid column not named as something else, or a key to an account or a wiped table.
  select string_agg(distinct c.relname, ', ') into v_bad
    from pg_class c
    left join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.atttypid in ('uuid'::regtype, 'uuid[]'::regtype)
         and a.attname <> all (array['id', 'session_id', 'instance_id', 'party_id', 'clan_id', 'hunt_id', 'listing_id', 'vote_id', 'order_id',
                                     'message_id', 'claim_id', 'intent_id', 'prev_session_id', 'xp_session', 'balance_session', 'stand_in'])
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and c.relname = any (c_no_player)
     and (a.attname is not null
          or exists (select 1 from pg_constraint k where k.conrelid = c.oid and k.contype = 'f'
                       and (k.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
                            or k.confrelid in (select w.oid from pg_class w where w.relnamespace = 'public'::regnamespace and w.relname = any (c_wipe)))));
  if v_bad is not null then raise exception 'wipe §0: on the no-player list but naming a player: %', v_bad; end if;

  select string_agg(x, ', ') into v_bad from unnest(c_shared) x where x <> all (c_wipe);
  if v_bad is not null then raise exception 'wipe §0: on c_shared but not on c_wipe: %', v_bad; end if;

  -- THE STEAM DEMO'S ACCOUNTS (header). The game is closed, so none is made from here on.
  if to_regclass('public.steam_links') is not null then
    execute 'select coalesce(array_agg(user_id), ''{}'') from public.steam_links where made_by_demo' into v_demo; end if;
  if cardinality(v_demo) > 0 and not coalesce((select enabled from public.hr_flags where key = 'wipe_announced'), false) then
    raise exception 'PRECONDITION: wipe_announced is not ON: the Steam demo''s accounts keep what they own, so they are held from trade until it is done'; end if;
  if coalesce((select enabled from public.hr_flags where key = 'steam_demo'), false) then
    raise exception 'PRECONDITION: steam_demo is ON: close the Steam demo first (the switch that holds its accounts from trade stays on while it is open)'; end if;

  -- ── §1 THE SNAPSHOT AND THE WIPE ───────────────────────────────────────────
  set local lock_timeout = '10s';
  foreach t in array c_wipe loop
    if to_regclass('public.' || t) is not null then
      v_present := v_present || t;
      execute format('select count(*) from public.%I', t) into v_n;
      v_removed := v_removed || jsonb_build_object(t, v_n);
    end if;
  end loop;
  foreach t in array c_keep || c_no_player loop
    if to_regclass('public.' || t) is not null then
      execute format('select count(*) from public.%I', t) into v_n;
      v_kept := v_kept || jsonb_build_object(t, v_n);
    end if;
  end loop;
  select count(*) into v_users from auth.users;
  select count(*) into v_allow from public.hr_access_allowlist;

  -- A settle takes a party, then an instance, then a hero, then the purse: taken here in that order it finishes first and the next one waits,
  -- rather than meeting this file halfway through the alphabet. A deadlock or a held lock fails the file whole, and it can be run again.
  lock table public.hunt_parties, public.hunt_instances, public.hunt_sessions, public.player_state, public.account_wallet, public.account_bank, public.player_ledger in access exclusive mode;
  -- SET ASIDE: every row of a demo account's own. Read under the locks above, so no settle moves one after.
  if cardinality(v_demo) > 0 then
    if exists (select 1 from public.hunt_sessions where user_id = any (v_demo) and ended_at is null) then
      raise exception 'PRECONDITION: a Steam demo account is hunting: a hunt under way cannot be kept whole, so wait until it ends'; end if;
    foreach t in array array['hunt_bag_pending', 'hunt_equip_pending', 'market_piece_listings', 'market_wanted'] loop
      if to_regclass('public.' || t) is not null then
        execute format('select count(*) from public.%I where user_id = any ($1)', t) into v_n using v_demo;
        if v_n > 0 then raise exception 'PRECONDITION: public.% holds % row(s) of a Steam demo account: wait until they are settled or returned', t, v_n; end if;
      end if;
    end loop;
    -- PAID FIRST: what one of them has earned that sits on a table that goes for everyone. The marks are hr_world_boss_claim's own rule, but a
    -- full Storage does not stop them here: there is no later press.
    if to_regclass('public.hr_world_boss_shares') is not null then
      for v_owed in
        select h.user_id, h.window_start, h.milli, min(ps.slot) as slot, d.marks, d.days, d.trophy, d.cloak, r.trophy_item
          from public.hr_world_boss_shares h
          join public.player_state ps on ps.user_id = h.user_id
          join public.hr_world_boss_rule r on r.id
         cross join lateral (select array_agg(m.mark order by m.mark) as marks, coalesce(sum(m.buff_days), 0)::int as days, bool_or(m.trophy) as trophy, bool_or(m.cloak) as cloak
                               from public.hr_world_boss_marks m where h.milli >= m.hours::bigint * r.hour_points * 1000 and m.mark <> all (h.claimed)) d
         where h.user_id = any (v_demo) and h.window_start = public.hr_world_boss_claim_window() and d.marks is not null
         group by h.user_id, h.window_start, h.milli, d.marks, d.days, d.trophy, d.cloak, r.trophy_item order by h.user_id
      loop
        insert into public.hr_world_boss_accounts (user_id) values (v_owed.user_id) on conflict (user_id) do nothing;
        for t in select i.item from (values (1, case when v_owed.trophy and exists (select 1 from public.hr_world_boss_accounts a where a.user_id = v_owed.user_id and a.trophy_at is null) then v_owed.trophy_item end),
                                            (2, case when v_owed.cloak then public.hr_world_boss_cloak_for(v_owed.user_id) end)) i(n, item) where i.item is not null order by i.n loop
          insert into public.account_bank as b (user_id, item_id, qty) values (v_owed.user_id, t, 1)
            on conflict (user_id, item_id) do update set qty = b.qty + 1, updated_at = now();
          insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
            values (v_owed.user_id, v_owed.slot, 'shop', 'world_boss_claim', t, 1, 0, 0, 0, 1, 0,
                    jsonb_build_object('reason', 'world_boss_claim', 'to', 'storage', 'window', v_owed.window_start, 'marks', to_jsonb(v_owed.marks), 'milli', v_owed.milli, 'via', c_key));
        end loop;
        update public.hr_world_boss_accounts a
           set trophy_at = case when v_owed.trophy then coalesce(a.trophy_at, now()) else a.trophy_at end,
               buff_from = case when v_owed.days > 0 and (a.buff_until is null or a.buff_until <= now()) then now() else a.buff_from end,
               buff_until = case when v_owed.days > 0 then greatest(now(), coalesce(a.buff_until, now())) + make_interval(days => v_owed.days) else a.buff_until end
         where a.user_id = v_owed.user_id;
        update public.hr_world_boss_shares s set claimed = s.claimed || v_owed.marks where s.window_start = v_owed.window_start and s.user_id = v_owed.user_id;
      end loop;
    end if;
    for v_owed in select w.id, w.user_id, w.clan_id, w.amount, (select min(ps.slot) from public.player_state ps where ps.user_id = w.user_id) as slot
                    from public.clan_withdrawals w where w.user_id = any (v_demo) and w.settled_at is null and w.cancelled_at is null order by w.requested_at, w.id loop
      select least(v_owed.amount, c.treasury) into v_n from public.clans c where c.id = v_owed.clan_id for update;
      if v_owed.slot is null or coalesce(v_n, 0) <= 0 then continue; end if;
      update public.clans set treasury = treasury - v_n where id = v_owed.clan_id;
      update public.clan_withdrawals set settled_at = now() where id = v_owed.id;
      insert into public.player_ledger (user_id, slot, kind, intent, gold, purse, meta)
        values (v_owed.user_id, v_owed.slot, 'clan', 'clan_withdraw:' || v_owed.id::text, v_n, public.hr_purse_move(v_owed.user_id, v_n, 0),
                jsonb_build_object('clan_id', v_owed.clan_id, 'transfer', true, 'via', c_key));
    end loop;
    foreach t in array v_present loop
      v_where := case
        when t = any (c_shared) then null
        when t = 'hunt_instances' then 'x.id in (select s.instance_id from public.hunt_sessions s where s.user_id = any ($1))'
        when t in ('trait_piece_seats', 'trait_rerolls') then 'x.piece_id in (select p.id from public.trait_pieces p where p.user_id = any ($1))'
        when t = 'trait_piece_gifts' then 'x.from_user = any ($1) or x.to_user = any ($1)'
        when t = 'hr_ledger_hours_state' then 'cardinality($1) > 0'   -- where the journal's fold is: their journal stays, so it does
        when exists (select 1 from pg_attribute a where a.attrelid = to_regclass('public.' || t) and a.attname = 'user_id' and not a.attisdropped) then 'x.user_id = any ($1)'
      end;
      if v_where is not null then
        execute format('create temp table %I on commit drop as select x.* from public.%I x where %s', 'aside_' || t, t, v_where) using v_demo;
        v_aside := v_aside || t;
      end if;
    end loop;
  end if;
  -- A TRUNCATE refuses a table with pending trigger events, and a deferred constraint trigger on a wiped table (1126-frame-at-commit.sql's
  -- commit hook on player_state, 2026-11-04-hunt-bests.sql's on hunt_sessions) holds one for any row written earlier in this transaction: each
  -- runs now, on the rows about to go, and waits for the commit again after.
  for v_con in select n.nspname, c.conname from pg_constraint c join pg_namespace n on n.oid = c.connamespace
                where c.contype = 't' and c.condeferrable and c.condeferred
                  and c.conrelid in (select to_regclass('public.' || x) from unnest(v_present) x) loop
    execute format('set constraints %I.%I immediate', v_con.nspname, v_con.conname);
    execute format('set constraints %I.%I deferred', v_con.nspname, v_con.conname);
  end loop;
  -- One statement; RESTRICT, so a kept table that still referenced a wiped one refuses rather than cascades. The ledger's guard is lifted for it alone.
  alter table public.player_ledger disable trigger hr_ledger_no_truncate;
  execute 'truncate table ' || (select string_agg(format('public.%I', x), ', ') from unnest(v_present) x) || ' continue identity restrict';
  alter table public.player_ledger enable trigger hr_ledger_no_truncate;

  -- PUT BACK, a table after the ones its keys name. A trigger would stamp, pay, tell or refuse an old row as if it were new, so each that is on is
  -- off for its table's one insert; the keys' own checks are not the user's triggers and stay on, so a row that points at a wiped one stops the file.
  v_wait := v_aside;
  while cardinality(v_wait) > 0 loop
    select x into t from unnest(v_wait) x
     where not exists (select 1 from pg_constraint k where k.contype = 'f' and k.conrelid = to_regclass('public.' || x) and k.confrelid <> k.conrelid
                         and k.confrelid in (select to_regclass('public.' || y) from unnest(v_wait) y))
     order by x limit 1;
    if t is null then raise exception 'wipe §1: the kept rows name each other in a circle: %', v_wait; end if;
    select string_agg(quote_ident(a.attname), ', ' order by a.attnum) into v_cols
      from pg_attribute a where a.attrelid = to_regclass('public.' || t) and a.attnum > 0 and not a.attisdropped and a.attgenerated = '';
    v_wait := array_remove(v_wait, t);
    select coalesce(jsonb_agg(g.tgname), '[]') into v from pg_trigger g
     where g.tgrelid = to_regclass('public.' || t) and not g.tgisinternal and g.tgenabled = 'O';
    for v_bad in select jsonb_array_elements_text(v) loop execute format('alter table public.%I disable trigger %I', t, v_bad); end loop;
    execute format('insert into public.%I (%s) overriding system value select %s from pg_temp.%I', t, v_cols, v_cols, 'aside_' || t);
    for v_bad in select jsonb_array_elements_text(v) loop execute format('alter table public.%I enable trigger %I', t, v_bad); end loop;
  end loop;

  -- A fresh signup's shape: no name, no clan.
  update public.profiles
     set display_name = null, clan_id = null, name_state = 'ok', must_rename = false, updated_at = now()
   where id <> all (v_demo) and (display_name is not null or clan_id is not null or name_state <> 'ok' or must_rename);
  -- A demo account keeps its name; its clan is gone with the rest.
  update public.profiles set clan_id = null, updated_at = now() where id = any (v_demo) and clan_id is not null;
  -- The tick's cursors pointed at characters that no longer exist.
  update public.hr_tick_shard_cursor set cursor_user = null, cursor_slot = null, cursor_at = null
   where cursor_user is not null or cursor_slot is not null or cursor_at is not null;
  update public.hr_tick_config set cursor_user = null, cursor_slot = null, cursor_at = null
   where cursor_user is not null or cursor_slot is not null or cursor_at is not null;
  -- A name a moderator pulled stays pulled, tied to nobody.
  update public.hr_name_holds set user_id = null where user_id is not null;
  -- The Great Hearth's fire (1043-hearthrise.sql) counted fuel and boss marks from heroes who no longer exist: it starts again from now, as a
  -- lighting resets it. The row stays (its fold reads it); the journal it folds is empty, so its watermark stands.
  if to_regclass('public.hr_hearth_fire') is not null then
    update public.hr_hearth_fire set fuel = 0, boss_marks = 0, since = now(), folded_to = greatest(folded_to, now()) where id;
  end if;
  -- Frames and chat pushes queued for hidden heroes. No page can read one back; they would only age out in an hour.
  if to_regclass('realtime.messages') is not null then
    begin
      execute 'delete from realtime.messages where private is true';
    exception when insufficient_privilege then
      raise notice 'character wipe: realtime.messages kept (no privilege here); its frames age out in an hour';
    end;
  end if;
  -- The wipe is done: the kept accounts trade again.
  perform set_config('hr.char_wipe', 'done', true);   -- 2521-steam-demo.sql hr_demo_hold_stays: nobody else may turn it off while they stand
  update public.hr_flags set enabled = false where key = 'wipe_announced' and enabled;
  perform set_config('hr.char_wipe', '', true);
  -- The boards read the wiped tables through a materialized view.
  refresh materialized view public.leaderboard_ranked;
  update public.leaderboard_meta set refreshed_at = now() where id = 1;

  insert into public.hr_wipe_log (wipe_key, removed, kept) values (c_key, v_removed, v_kept || jsonb_build_object('auth.users', v_users));

  -- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED ─────────────────────────────────
  -- k1 every wiped table is empty, but for the rows a demo account had, each as it was.
  foreach t in array v_present loop
    if t = any (v_aside) then
      execute format('select count(*) || '' '' || coalesce(sum(hashtextextended(x::text, 0)::numeric), 0) from pg_temp.%I x', 'aside_' || t) into v_want;
      execute format('select count(*) || '' '' || coalesce(sum(hashtextextended(x::text, 0)::numeric), 0) from public.%I x', t) into v_got;
      if v_got is distinct from v_want then raise exception 'wipe k1: public.% does not hold the demo accounts'' rows as they were (% against %)', t, v_got, v_want; end if;
      continue;
    end if;
    execute format('select count(*) from public.%I', t) into v_n;
    if v_n <> 0 then raise exception 'wipe k1: public.% still holds % row(s)', t, v_n; end if;
  end loop;
  -- k2 nothing else lost a row.
  for t in select key from jsonb_each(v_kept) loop
    execute format('select count(*) from public.%I', t) into v_n;
    v_after := v_after || jsonb_build_object(t, v_n);
  end loop;
  select string_agg(format('%s %s→%s', k.key, k.value, v_after -> k.key), ', ') into v_bad
    from jsonb_each(v_kept) k where (v_after ->> k.key)::bigint < (k.value #>> '{}')::bigint;
  if v_bad is not null then raise exception 'wipe k2: a kept table lost rows: %', v_bad; end if;
  -- k3 accounts and access survive, unmoved; every profile is a fresh signup's.
  if (select count(*) from auth.users) <> v_users then raise exception 'wipe k3: auth.users moved'; end if;
  if (select count(*) from public.hr_access_allowlist) <> v_allow then raise exception 'wipe k3: the allowlist moved'; end if;
  if exists (select 1 from public.profiles where clan_id is not null or (id <> all (v_demo) and (display_name is not null or name_state <> 'ok' or must_rename))) then
    raise exception 'wipe k3: a profile still carries an old name or clan'; end if;
  if not coalesce((select enabled from public.hr_flags where key = 'closed_mode'), false) then raise exception 'wipe k3: closed_mode moved'; end if;
  -- k4 the ledger keeps both of its locks.
  if (select count(*) from pg_trigger where tgrelid = 'public.player_ledger'::regclass and not tgisinternal and tgenabled = 'O'
       and tgname in ('hr_ledger_immutable', 'hr_ledger_no_truncate')) <> 2 then
    raise exception 'wipe k4: a player_ledger immutability trigger is missing or disabled'; end if;
  -- k5 the boards and the cursors describe nobody; no hold has an owner.
  if exists (select 1 from public.leaderboard_ranked where user_id <> all (v_demo)) then raise exception 'wipe k5: leaderboard_ranked still ranks someone'; end if;
  if exists (select 1 from public.hr_tick_shard_cursor where cursor_user is not null) or exists (select 1 from public.hr_tick_config where cursor_user is not null) then
    raise exception 'wipe k5: a tick cursor still names a character'; end if;
  if to_regclass('public.hr_hearth_fire') is not null then
    if exists (select 1 from public.hr_hearth_fire where fuel <> 0 or boss_marks <> 0) then
      raise exception 'wipe k5: the Great Hearth''s fire still counts fuel or boss marks from before'; end if;
  end if;
  if exists (select 1 from public.hr_name_holds where user_id is not null) then raise exception 'wipe k5: a name hold still names its owner'; end if;
  -- k6 EVERY ACCOUNT OWNS THE CATALOGUE'S STARTERS, NOTHING BOUGHT SURVIVES (but a demo account's).
  select jsonb_agg(s order by s) into v_slots from (select 0 as s union select slot_id from public.hr_hero_slots where starter) q;
  select string_agg(u.id::text, ', ') into v_bad from auth.users u where u.id <> all (v_demo) and public.hr_hero_slots_of(u.id) is distinct from v_slots;
  if v_bad is not null then raise exception 'wipe k6: account(s) own other than %: %', v_slots, v_bad; end if;

  -- k7 THE WAY BACK IN, AND THE DOOR STILL SHUT, ON A PROBE THAT ROLLS BACK: a new hero makes it to a hunt, and every job a tick runs
  --    answers on the empty world. Inside this transaction nobody else can see any of it.
  begin
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    perform public.hr_tick_enrol(200);
    perform public.hr_tick_cron_run();
    perform public.hr_town_refresh();
    perform public.hr_hunt_party_sweep(200);
    perform public.hr_party_reap_stale(200);
    insert into auth.users (id) values (c_probe), (c_stranger) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_probe, 'character-wipe §2 probe');
    perform set_config('request.headers', '{"cf-connecting-ip":"198.51.100.62"}', true);
    perform set_config('request.jwt.claim.sub', c_probe::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_probe, 'role', 'authenticated')::text, true);
    if public.hr_hero_slots_of(c_probe) is distinct from v_slots then raise exception 'wipe k7: a new account owns %', public.hr_hero_slots_of(c_probe); end if;
    select jsonb_build_object('head', min(d.idx), 'body', min(d.idx), 'legs', min(d.idx), 'feet', min(d.idx)) into v_colors from public.hr_outfit_dyes d;
    execute 'set local role authenticated';
    v := public.hr_create_hero(0, 'Wipeprobe', v_colors, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'wipe k7: hr_create_hero answered %', v; end if;
    v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'wipe k7: hr_hunt_enter answered %', v; end if;
    execute 'reset role';
    if public.hr_level_of(c_probe, 0) <> 1 then raise exception 'wipe k7: a new hero is not Level 1'; end if;
    perform public.hr_tick_enrol(200);
    perform public.hr_tick_cron_run();
    -- The closed notice's door: an account on no list is refused hr_closed.
    perform set_config('request.jwt.claim.sub', c_stranger::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_stranger, 'role', 'authenticated')::text, true);
    v_ok := false;
    begin
      perform public.hr_access_check();
    exception when sqlstate 'PGRST' then
      v_ok := position('hr_closed' in sqlerrm) > 0;
    end;
    if not v_ok then raise exception 'wipe k7: an account on no allowlist was not refused hr_closed'; end if;
    raise exception using errcode = 'HR877', message = 'character-wipe k7 complete - rolling back';
  exception when sqlstate 'HR877' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', '', true);
  -- k8 the probe left nothing, and the fence stands.
  if exists (select 1 from public.player_state where user_id <> all (v_demo)) or exists (select 1 from public.hunt_sessions where user_id <> all (v_demo)) or exists (select 1 from auth.users where id in (c_probe, c_stranger)) then
    raise exception 'wipe k8: the probe leaked a row'; end if;
  if not exists (select 1 from public.hr_wipe_log where wipe_key = c_key) then raise exception 'wipe k8: the one-shot fence was not written'; end if;
  raise notice 'character wipe: % Steam demo account(s) kept their heroes', cardinality(v_demo);
  raise notice 'character wipe: % tables emptied, % rows removed; apply 2027-02-20-market-wipe-resume.sql next',
    cardinality(v_present), (select sum(value::bigint) from jsonb_each_text(v_removed));
end $mig$;
