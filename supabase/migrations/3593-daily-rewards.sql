-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3593-daily-rewards.sql — THE PREMIUM DAILY REWARD: 28 IN ORDER, ONE A DAY AN ACCOUNT, NEVER LOST
--
-- STATUS: supabase/migration-notes/3593-daily-rewards.sql.json (STAGED until the Coordinator applies it). SWITCHED OFF on apply.
-- ORDER: after 2026-12-17-beta-premium.sql (hr_premium_active), 2027-03-21-feature-switches.sql, 1322-account-privacy.sql (the account map) and
--   2340-tally-to-storage.sql (the bag, then Storage). One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: after this file.
-- MONEY SURFACE: items into the account that has Premium. No gold and no Crowns move. Needs the Security read before it is switched on.
--
-- WHY (Tyler 2026-10-17 and 2026-12-29, "Premium only"): a small reward for coming back that never punishes a missed day.
-- WHAT:
--   hr_daily_rewards           the catalogue: src/data/daily-rewards.js, held equal by tests/daily-reward.mjs. Server-only.
--   account_daily_rewards      NEW, append-only. One row a reward paid. PRIMARY KEY (account, n) and UNIQUE (account, day): neither a reward nor a day pays twice.
--   hr_feature_switches 'daily_reward'  off: the section reads null and the claim is refused
--   hr_daily_view              the `daily` section: { n, ready, level, last, ends_at }, or null (switched off, or no hero of the account has Premium)
--   hr_daily_claim(slot, n, pick)  THE ONE NEW CLIENT VERB. Answers with the hero's envelope (rule 11)
--
-- THE COUNT IS THE ACCOUNT'S AND ONLY GOES UP: reward n + 1 follows n whenever it is claimed, and after the last the list starts again.
-- WHERE A PAY GOES: into the bag of the hero that claims while it has room and no hunt or training is open, else to the account's Storage. With no room in either nothing is
--   paid and nothing is written (bag_full).
-- EXPLOIT SURFACE: the client names a slot, the number of the reward it saw and, on a training weapon's day, which of four. The server knows the day, the
--   count, Premium, the Level and the goods. Two tabs: the account's Storage key is held while the count is read, and the two keys above refuse the second.
--   The same press again answers with the state (`replayed`). Another account is never touched. LOCKS: the hero, then Storage's key (hr_bank_move's order).
-- THE OLD CLAIM (hr_login_claim, a worthless blade a hero a day, 2026-10-23) is left as it stands: no page calls it, and its cut is its own file.
-- COST: switched off, one read by primary key an envelope; on, the account's newest row, its heroes' Premium and Levels too.
-- REVERSIBLE: switch it off, or delete the hr_state_sections row and revoke the verb. Keep account_daily_rewards.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if to_regclass('public.hr_feature_switches') is null or to_regclass('public.hr_account_data_map') is null or to_regclass('public.hr_state_sections') is null
     or to_regprocedure('public.hr_premium_active(uuid,integer,timestamp with time zone)') is null or to_regprocedure('public.hr_feature_on(text,uuid)') is null
     or to_regprocedure('public.hr_storage_room_fits(uuid,text)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_level_of(uuid,integer)') is null then
    raise exception '3593 PRECONDITION: the feature switches, 1322, 2340 and the Premium files first'; end if;
end $mig$;

-- ── §1 THE CATALOGUE (src/data/daily-rewards.js) ──
create table if not exists public.hr_daily_rewards (
  day     int  not null check (day between 1 and 366),
  pick    text not null default '' check (pick ~ '^[a-z]{0,16}$'),   -- a training weapon's skill, the player's choice; '' = no choice
  step    int  not null default 0 check (step between 0 and 99),     -- the account's highest Level, ten a step: the last step at or under it pays
  item_id text not null,
  qty     int  not null check (qty between 1 and 1000),
  primary key (day, pick, step)
);
comment on table public.hr_daily_rewards is '3593-daily-rewards.sql: what each day of the Premium daily reward pays (src/data/daily-rewards.js). Server-only.';
delete from public.hr_daily_rewards;
insert into public.hr_daily_rewards (day, pick, step, item_id, qty) values
  (1, 'melee', 0, 'training_sword_12h_bound', 1), (1, 'ranged', 0, 'training_bow_12h_bound', 1), (1, 'magic', 0, 'training_wand_12h_bound', 1), (1, 'defense', 0, 'training_shield_12h_bound', 1),
  (2, '', 0, 'cooked_shrimp', 100), (2, '', 1, 'cooked_trout', 100), (2, '', 2, 'cooked_pikeperch', 100), (2, '', 3, 'cooked_goldgill', 100), (2, '', 4, 'cooked_lobster', 100), (2, '', 5, 'cooked_swordfish', 100), (2, '', 6, 'cooked_frostfin', 100), (2, '', 7, 'cooked_shark', 100), (2, '', 8, 'cooked_moonfish', 100),
  (3, '', 0, 'turnip_juice', 50), (3, '', 1, 'carrot_juice', 50), (3, '', 2, 'tomato_juice', 50), (3, '', 3, 'pumpkin_cider', 50), (3, '', 4, 'goldenroot_tea', 50), (3, '', 5, 'emberfruit_cordial', 50),
  (4, '', 0, 'tower_key_bronze', 1),
  (5, '', 0, 'temper_salts', 10), (5, '', 1, 'temper_salts', 10), (5, '', 2, 'fine_temper_salts', 10), (5, '', 3, 'mithril_temper_salts', 10), (5, '', 4, 'rune_temper_salts', 10), (5, '', 5, 'ember_temper_salts', 10), (5, '', 6, 'dawn_temper_salts', 10), (5, '', 7, 'cobalt_temper_salts', 10), (5, '', 8, 'wolfram_temper_salts', 10),
  (6, '', 0, 'magic_essence', 10),
  (7, '', 0, 'tower_cinders', 50),
  (8, 'melee', 0, 'training_sword_12h_bound', 1), (8, 'ranged', 0, 'training_bow_12h_bound', 1), (8, 'magic', 0, 'training_wand_12h_bound', 1), (8, 'defense', 0, 'training_shield_12h_bound', 1),
  (9, '', 0, 'cooked_shrimp', 150), (9, '', 1, 'cooked_trout', 150), (9, '', 2, 'cooked_pikeperch', 150), (9, '', 3, 'cooked_goldgill', 150), (9, '', 4, 'cooked_lobster', 150), (9, '', 5, 'cooked_swordfish', 150), (9, '', 6, 'cooked_frostfin', 150), (9, '', 7, 'cooked_shark', 150), (9, '', 8, 'cooked_moonfish', 150),
  (10, '', 0, 'turnip_juice', 75), (10, '', 1, 'carrot_juice', 75), (10, '', 2, 'tomato_juice', 75), (10, '', 3, 'pumpkin_cider', 75), (10, '', 4, 'goldenroot_tea', 75), (10, '', 5, 'emberfruit_cordial', 75),
  (11, '', 0, 'tower_key_bronze', 1),
  (12, '', 0, 'temper_salts', 15), (12, '', 1, 'temper_salts', 15), (12, '', 2, 'fine_temper_salts', 15), (12, '', 3, 'mithril_temper_salts', 15), (12, '', 4, 'rune_temper_salts', 15), (12, '', 5, 'ember_temper_salts', 15), (12, '', 6, 'dawn_temper_salts', 15), (12, '', 7, 'cobalt_temper_salts', 15), (12, '', 8, 'wolfram_temper_salts', 15),
  (13, '', 0, 'magic_essence', 15),
  (14, '', 0, 'tower_cinders', 75),
  (15, 'melee', 0, 'training_sword_12h_bound', 1), (15, 'ranged', 0, 'training_bow_12h_bound', 1), (15, 'magic', 0, 'training_wand_12h_bound', 1), (15, 'defense', 0, 'training_shield_12h_bound', 1),
  (16, '', 0, 'cooked_shrimp', 200), (16, '', 1, 'cooked_trout', 200), (16, '', 2, 'cooked_pikeperch', 200), (16, '', 3, 'cooked_goldgill', 200), (16, '', 4, 'cooked_lobster', 200), (16, '', 5, 'cooked_swordfish', 200), (16, '', 6, 'cooked_frostfin', 200), (16, '', 7, 'cooked_shark', 200), (16, '', 8, 'cooked_moonfish', 200),
  (17, '', 0, 'turnip_juice', 100), (17, '', 1, 'carrot_juice', 100), (17, '', 2, 'tomato_juice', 100), (17, '', 3, 'pumpkin_cider', 100), (17, '', 4, 'goldenroot_tea', 100), (17, '', 5, 'emberfruit_cordial', 100),
  (18, '', 0, 'tower_key_bronze', 1),
  (19, '', 0, 'temper_salts', 20), (19, '', 1, 'temper_salts', 20), (19, '', 2, 'fine_temper_salts', 20), (19, '', 3, 'mithril_temper_salts', 20), (19, '', 4, 'rune_temper_salts', 20), (19, '', 5, 'ember_temper_salts', 20), (19, '', 6, 'dawn_temper_salts', 20), (19, '', 7, 'cobalt_temper_salts', 20), (19, '', 8, 'wolfram_temper_salts', 20),
  (20, '', 0, 'magic_essence', 20),
  (21, '', 0, 'tower_cinders', 100),
  (22, 'melee', 0, 'training_sword_12h_bound', 1), (22, 'ranged', 0, 'training_bow_12h_bound', 1), (22, 'magic', 0, 'training_wand_12h_bound', 1), (22, 'defense', 0, 'training_shield_12h_bound', 1),
  (23, '', 0, 'cooked_shrimp', 250), (23, '', 1, 'cooked_trout', 250), (23, '', 2, 'cooked_pikeperch', 250), (23, '', 3, 'cooked_goldgill', 250), (23, '', 4, 'cooked_lobster', 250), (23, '', 5, 'cooked_swordfish', 250), (23, '', 6, 'cooked_frostfin', 250), (23, '', 7, 'cooked_shark', 250), (23, '', 8, 'cooked_moonfish', 250),
  (24, '', 0, 'turnip_juice', 125), (24, '', 1, 'carrot_juice', 125), (24, '', 2, 'tomato_juice', 125), (24, '', 3, 'pumpkin_cider', 125), (24, '', 4, 'goldenroot_tea', 125), (24, '', 5, 'emberfruit_cordial', 125),
  (25, '', 0, 'tower_key_bronze', 1),
  (26, '', 0, 'temper_salts', 25), (26, '', 1, 'temper_salts', 25), (26, '', 2, 'fine_temper_salts', 25), (26, '', 3, 'mithril_temper_salts', 25), (26, '', 4, 'rune_temper_salts', 25), (26, '', 5, 'ember_temper_salts', 25), (26, '', 6, 'dawn_temper_salts', 25), (26, '', 7, 'cobalt_temper_salts', 25), (26, '', 8, 'wolfram_temper_salts', 25),
  (27, '', 0, 'magic_essence', 25),
  (28, '', 0, 'tower_key_silver', 1);
do $mig$
declare v_bad text;
begin
  select string_agg(distinct r.item_id, ', ') into v_bad from public.hr_daily_rewards r where not exists (select 1 from public.hr_items i where i.item_id = r.item_id);
  if v_bad is not null then raise exception '3593: no such item: %', v_bad; end if;
  if (select max(r.day) from public.hr_daily_rewards r) <> (select count(distinct r.day) from public.hr_daily_rewards r where r.step = 0) then raise exception '3593: a day has no reward'; end if;
end $mig$;

create table if not exists public.account_daily_rewards (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  n          int         not null check (n > 0),
  day        date        not null,
  slot       smallint    not null check (slot between 0 and 5),
  item_id    text        not null,
  qty        int         not null check (qty > 0),
  claimed_at timestamptz not null default now(),
  primary key (user_id, n),
  unique (user_id, day)
);
comment on table public.account_daily_rewards is
  '3593-daily-rewards.sql: the Premium daily rewards an account was paid, one a reward and one a UTC day (the two keys). Written only by hr_daily_claim; never updated.';
do $mig$
declare v_t text; v_role text;
begin
  foreach v_t in array array['hr_daily_rewards', 'account_daily_rewards'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.%I from %I', v_t, v_role); end if;
    end loop;
  end loop;
end $mig$;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_daily_rewards', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;
-- a first apply leaves the switch off, whatever this file says; a second never moves it
do $mig$
declare v_scope text;
begin
  insert into public.hr_feature_switches (switch_id, scope, note) values
    ('daily_reward', 'off', '3593-daily-rewards.sql: the Premium daily reward. On only after the owner''s yes to the rewards and the Security read')
    on conflict (switch_id) do nothing returning scope into v_scope;
  if v_scope <> 'off' then raise exception '3593: the switch starts at %', v_scope; end if;
end $mig$;

-- ── §2 WHAT IT STANDS AT ──
create or replace function public.hr_daily_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_a public.account_daily_rewards%rowtype; v_today date := (now() at time zone 'utc')::date; v_lv int;
begin
  -- DAILY-REWARD (3593-daily-rewards.sql)
  if not public.hr_feature_on('daily_reward', p_user) then return null; end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and public.hr_premium_active(p_user, ps.slot, now())) then return null; end if;
  select * into v_a from public.account_daily_rewards a where a.user_id = p_user order by a.n desc limit 1;
  select greatest(1, coalesce(max(public.hr_level_of(ps.user_id, ps.slot)), 1)) into v_lv from public.player_state ps where ps.user_id = p_user;
  return jsonb_build_object('n', coalesce(v_a.n, 0) + 1, 'ready', v_a.day is null or v_a.day < v_today, 'level', v_lv,
                            'last', case when v_a.n is null then null else jsonb_build_object('item', v_a.item_id, 'qty', v_a.qty) end,
                            'ends_at', to_jsonb((v_today + 1)::timestamp at time zone 'utc'));
end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('daily', 'hr_daily_view', '3593-daily-rewards.sql: the Premium daily reward: { n: the next reward, ready: it can be claimed today, level: the Level its goods are read at, last: { item, qty } the newest one paid, ends_at: when the day ends }; null while it is off or the account has no Premium')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §3 THE CLAIM ──
create or replace function public.hr_daily_claim(p_slot int, p_n int, p_pick text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'daily_claim';
  v_uid uuid := auth.uid(); v_s public.hunt_sessions%rowtype; v_n int; v_last date; v_today date; v_lv int; v_days int; v_r public.hr_daily_rewards%rowtype; v_bag boolean;
begin
  -- DAILY-CLAIM (3593-daily-rewards.sql): one press, one reward, once a UTC day. Contract: the header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_n is null or p_n < 1 or coalesce(p_pick, '') !~ '^[a-z]{0,16}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_reward')); end if;
  if not public.hr_rpc_gate('hr_claim_daily') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_feature_on('daily_reward', v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'feature_off')); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and public.hr_premium_active(v_uid, ps.slot, now())) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'premium_required')); end if;
  -- the hero, then Storage's key: every claim of the account waits here, so the count and the day are read once each
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_today := (clock_timestamp() at time zone 'utc')::date;
  select a.n, a.day into v_n, v_last from public.account_daily_rewards a where a.user_id = v_uid order by a.n desc limit 1;
  if p_n = v_n then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
  if p_n <> coalesce(v_n, 0) + 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_reward')); end if;
  if v_last >= v_today then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'already_claimed')); end if;
  -- THE REWARD: the catalogue's row for this number, this pick and the account's own step
  select max(r.day) into v_days from public.hr_daily_rewards r;
  select max(public.hr_level_of(ps.user_id, ps.slot)) into v_lv from public.player_state ps where ps.user_id = v_uid;
  select * into v_r from public.hr_daily_rewards r
   where r.day = (p_n - 1) % v_days + 1 and r.pick = coalesce(p_pick, '') and r.step <= (greatest(1, coalesce(v_lv, 1)) - 1) / 10
   order by r.step desc limit 1;
  if v_r.item_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_reward')); end if;
  -- a hero out hunting carries the hunt's own bag: its reward waits in Storage
  v_bag := v_s.id is null
    and (exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = v_r.item_id)
         or (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot)
            < (select ps.bank_cap from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot));
  if not v_bag and not public.hr_storage_room_fits(v_uid, v_r.item_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full')); end if;
  insert into public.account_daily_rewards (user_id, n, day, slot, item_id, qty) values (v_uid, p_n, v_today, p_slot, v_r.item_id, v_r.qty);
  if v_bag then
    insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, p_slot, v_r.item_id, v_r.qty)
      on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
  else
    insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (v_uid, v_r.item_id, v_r.qty, now())
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  end if;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
    values (v_uid, p_slot, 'quest', 'daily_reward', v_r.item_id, v_r.qty, 0, v_r.qty,
            jsonb_build_object('reason', 'daily_reward', 'n', p_n, 'day', v_today) || case when v_bag then '{}'::jsonb else jsonb_build_object('to', 'storage') end);
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- ── §4 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_daily_view(uuid,integer)', 'public.hr_daily_claim(integer,integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_daily_claim(int, int, text) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_daily_claim', 'p_slot integer, p_n integer, p_pick text', 'authenticated',
   'added 3593-daily-rewards.sql: an account with Premium takes the next of 28 daily rewards, one a UTC day (primary key = account and number, unique = account and day); goods, day, count and Level are the server''s; refuses feature_off, premium_required, already_claimed, bad_reward, bag_full; moves no gold')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
--   (a) no client role reaches the view or a table; the verb is the signed-in client's alone; the switch is off on a first apply
--   (b) switched off: no section, and the claim is refused; on, without Premium: the same
--   (c) with Premium: reward 1 asks for a pick, pays it once with one journal row; the same press again pays nothing; the next waits for tomorrow, and a number
--       ahead is refused
--   (d) nine days missed: reward 2 is next, at the account's own step (Level 35: Goldgill Steak); a full bag pays into Storage; the 29th is the first again
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003593001';
  v jsonb; v_role text; v_t text; v_n int; v_was text; v_beta record;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_daily_view(uuid,integer)', 'execute') then raise exception '3593 §5(a): % can execute the view', v_role; end if;
    foreach v_t in array array['public.account_daily_rewards', 'public.hr_daily_rewards'] loop
      if has_table_privilege(v_role, v_t, 'select, insert, update, delete, truncate') then raise exception '3593 §5(a): % can touch %', v_role, v_t; end if;
    end loop;
    if has_function_privilege(v_role, 'public.hr_daily_claim(integer,integer,text)', 'execute') <> (v_role = 'authenticated') then raise exception '3593 §5(a): % and the claim', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.hr_account_unmapped() u where u.tbl = 'account_daily_rewards') then raise exception '3593 §5(a): account_daily_rewards is off the account map'; end if;
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3593 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3593 §5: hr_create_character refused: %', v->>'error'; end if;
    -- (b)
    update public.hr_flags set enabled = false where key = 'beta_premium';
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'daily_reward';
    if public.hr_daily_view(c_u, 0) is not null or public.hr_daily_claim(0, 1, 'melee')->>'error' is distinct from 'feature_off' then raise exception '3593 §5(b): switched off, it answers'; end if;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_u] where switch_id = 'daily_reward';
    if public.hr_daily_view(c_u, 0) is not null or public.hr_daily_claim(0, 1, 'melee')->>'error' is distinct from 'premium_required' then raise exception '3593 §5(b): without Premium: %', public.hr_daily_view(c_u, 0); end if;
    -- (c)
    update public.player_state set premium_until = now() + interval '1 day' where user_id = c_u and slot = 0;
    v := public.hr_daily_view(c_u, 0);
    if v->>'n' is distinct from '1' or v->>'ready' is distinct from 'true' then raise exception '3593 §5(c): the first reads %', v; end if;
    if public.hr_daily_claim(0, 1, '')->>'error' is distinct from 'bad_reward' or public.hr_daily_claim(0, 1, 'gold')->>'error' is distinct from 'bad_reward' then raise exception '3593 §5(c): paid without a pick'; end if;
    if public.hr_daily_claim(0, 2, '')->>'error' is distinct from 'bad_reward' then raise exception '3593 §5(c): paid a number ahead'; end if;
    foreach v_t in array array['the claim', 'the same press again'] loop
      v := public.hr_daily_claim(0, 1, 'melee');
      if coalesce(v->>'ok', '') <> 'true' or v->'daily'->>'n' is distinct from '2' or v->'daily'->>'ready' is distinct from 'false' or v->'daily'->'last'->>'item' is distinct from 'training_sword_12h_bound' then raise exception '3593 §5(c): %: %', v_t, coalesce(v->>'error', (v->'daily')::text); end if;
      select count(*) into v_n from public.player_ledger l where l.user_id = c_u and l.intent = 'daily_reward';
      if v_n <> 1 or (select i.qty from public.player_inventory i where i.user_id = c_u and i.slot = 0 and i.item_id = 'training_sword_12h_bound') is distinct from 1 then raise exception '3593 §5(c): %: % journal rows', v_t, v_n; end if;
    end loop;
    if public.hr_daily_claim(0, 2, '')->>'error' is distinct from 'already_claimed' then raise exception '3593 §5(c): two in one day'; end if;
    -- (d)
    update public.account_daily_rewards set day = day - 10 where user_id = c_u;
    update public.player_state set level_xp = public.hr_char_xp_for_level(35) where user_id = c_u and slot = 0;
    update public.player_state set bank_cap = (select greatest(1, count(*)) from public.player_inventory i where i.user_id = c_u and i.slot = 0) where user_id = c_u and slot = 0;
    v := public.hr_daily_claim(0, 2, '');
    if coalesce(v->>'ok', '') <> 'true' or (select b.qty from public.account_bank b where b.user_id = c_u and b.item_id = 'cooked_goldgill') is distinct from 100 then
      raise exception '3593 §5(d): after nine missed days: %', coalesce(v->>'error', (select string_agg(b.item_id, ',') from public.account_bank b where b.user_id = c_u), 'nothing in Storage'); end if;
    update public.account_daily_rewards set n = 28, day = day - 1 where user_id = c_u and n = 2;
    v := public.hr_daily_claim(0, 29, 'defense');
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.account_bank b where b.user_id = c_u and b.item_id = 'training_shield_12h_bound') then raise exception '3593 §5(d): the 29th: %', v->>'error'; end if;
    raise exception using errcode = 'HR593', message = '3593 complete - rolling back';
  exception when sqlstate 'HR593' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) then raise exception '3593 §5: LEAKED a probe row'; end if;
  raise notice '3593-daily-rewards: Premium only, one a day an account, a missed day waits, a full bag to Storage; all green';
end $chk$;
