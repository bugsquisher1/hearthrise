-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3505-account-quests.sql — A NEW ACCOUNT'S QUESTS: JUDGED AND PAID BY THE SERVER, ONCE EACH
--
-- STATUS: supabase/migration-notes/3505-account-quests.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1038-start-kits.sql (account_kits, the set each slot started with), 2340-tally-to-storage.sql (the bag, then Storage) and
--   1322-account-privacy.sql (the account map). One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: after this file.
-- MONEY SURFACE: starter goods into the account that earned them. No gold moves. Needs the Security read before it is applied.
--
-- WHY (2026-12-28): a tip paid nothing for what it taught, and a new account had every icon at once.
-- WHAT:
--   hr_quests, hr_quest_pays   the catalogue: src/data/quests.js, held equal by tests/quests.mjs. Server-only.
--   account_quests             NEW. The quests an account was paid for. PRIMARY KEY (account, quest): a second pay cannot exist. No client role reads or writes it.
--   hr_settings 'quests_from'  the instant this file was first applied. An account whose starting kit is older has no quests: nobody who plays today
--                              is paid, and none of their windows close.
--   hr_quest_fact(user, ...)   whether the account has done it, from the server's own rows only
--   hr_quests_view             the `quests` section: { claimed, open: [{ id, done, gives }] }, or null (an older account, or every quest paid)
--   hr_quest_claim(slot, quest)  THE ONE NEW CLIENT VERB. Answers with the hero's envelope (rule 11)
--
-- WHERE A PAY GOES: into the bag of the hero it is for while that hero is in town and has room, else to the account's Storage. With no room in either,
--   nothing is paid and nothing is written (bag_full): never half a pay.
-- TWO TABS, A DOUBLE PRESS: the insert is `on conflict do nothing` on the primary key, so the second waits for the first one's commit and pays nothing.
-- EXPLOIT SURFACE: the client names a quest and a slot; the server knows the rest. What an account can be paid in its whole life is hr_quest_pays, and it sells
--   for less than a party earns in ten minutes at Level 5. Another account is never touched. LOCKS: the heroes paid, by slot, then Storage's key.
-- COST: an older account reads two rows by primary key an envelope; a new one also reads the facts of its open quests, each by an index.
-- REVERSIBLE: delete the hr_state_sections row and revoke the verb. Keep account_quests.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if to_regclass('public.account_kits') is null or to_regclass('public.hr_account_data_map') is null or to_regclass('public.hr_state_sections') is null
     or to_regclass('public.hr_settings') is null or to_regclass('public.company_trade_xp') is null or to_regclass('public.trade_jobs') is null or to_regclass('public.hero_tally_claims') is null
     or to_regprocedure('public.hr_account_property_tier(uuid)') is null or to_regprocedure('public.hr_storage_room_fits(uuid,text)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_level_of(uuid,integer)') is null then
    raise exception '3505 PRECONDITION: 1038, 1322, 2340 and the home, trade and Storage files first'; end if;
end $mig$;

-- ── §1 THE CATALOGUE (src/data/quests.js) ──
create table if not exists public.hr_quests (
  quest_id text primary key check (quest_id ~ '^[a-z0-9_]{1,32}$'),
  ord      int  not null unique check (ord > 0),
  level    int  not null check (level between 1 and 200),
  fact     text not null check (fact in ('cellar', 'hunted', 'talents', 'task', 'trade', 'planted', 'level', 'tower', 'house')),
  arg      text,
  n        int  not null check (n > 0)
);
create table if not exists public.hr_quest_pays (
  quest_id text not null references public.hr_quests (quest_id) on delete cascade,
  who      text not null check (who in ('lead', 'each')),
  set_id   text not null default '',   -- '' = whatever the hero started as
  item_id  text not null,
  qty      int  not null check (qty between 1 and 1000),
  primary key (quest_id, who, set_id, item_id)
);
comment on table public.hr_quests is '3505-account-quests.sql: a new account''s quests (src/data/quests.js). Server-only.';
comment on table public.hr_quest_pays is '3505-account-quests.sql: what each quest pays, and to whom: the hero that claims (lead) or every hero (each), by its starting set where one is named. Server-only.';
delete from public.hr_quest_pays;
delete from public.hr_quests;
insert into public.hr_quests (quest_id, ord, level, fact, arg, n) values
  ('mill_cellar', 1, 1, 'cellar', null, 1),
  ('sewer', 2, 5, 'hunted', 'millrace_sewer', 1),
  ('talents', 3, 6, 'talents', null, 1),
  ('task', 4, 7, 'task', null, 1),
  ('meal', 5, 8, 'trade', 'cooking', 1),
  ('farm', 6, 9, 'planted', null, 1),
  ('iron', 7, 9, 'level', null, 10),
  ('tower', 8, 10, 'tower', null, 1),
  ('hearth', 9, 11, 'level', null, 11),
  ('fish', 10, 11, 'trade', 'fishing', 1),
  ('havora', 11, 12, 'level', null, 12),
  ('training', 12, 13, 'level', null, 13),
  ('house', 13, 14, 'house', null, 1);
insert into public.hr_quest_pays (quest_id, who, set_id, item_id, qty) values
  ('mill_cellar', 'each', 'club', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'dual_axes', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'grimoire', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'healer', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'javelin', 'leather_gloves', 1),
  ('mill_cellar', 'each', 'mage', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'ranger', 'leather_gloves', 1),
  ('mill_cellar', 'each', 'scythe', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'tank', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'club', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'dual_axes', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'grimoire', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'healer', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'javelin', 'leather_belt', 1),
  ('mill_cellar', 'each', 'mage', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'ranger', 'leather_belt', 1),
  ('mill_cellar', 'each', 'scythe', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'tank', 'bronze_belt', 1),
  ('sewer', 'lead', '', 'turnip_juice', 40),
  ('talents', 'each', '', 'copper_ring', 1),
  ('task', 'each', '', 'hunter_necklace', 1),
  ('meal', 'lead', '', 'cooked_shrimp', 100),
  ('farm', 'lead', '', 'turnip_seed', 12),
  ('iron', 'each', 'club', 'iron_warhammer', 1),
  ('iron', 'each', 'dual_axes', 'iron_hatchets', 1),
  ('iron', 'each', 'grimoire', 'oak_grimoire', 1),
  ('iron', 'each', 'healer', 'oak_staff', 1),
  ('iron', 'each', 'javelin', 'iron_javelin', 1),
  ('iron', 'each', 'mage', 'oak_wand', 1),
  ('iron', 'each', 'ranger', 'longbow', 1),
  ('iron', 'each', 'scythe', 'iron_scythe', 1),
  ('iron', 'each', 'tank', 'iron_sword', 1),
  ('tower', 'lead', '', 'tower_key_bronze', 1),
  ('hearth', 'lead', '', 'big_bones', 50),
  ('fish', 'lead', '', 'cooked_shrimp', 200),
  ('havora', 'lead', '', 'turnip_juice', 60),
  ('training', 'lead', 'club', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'dual_axes', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'grimoire', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'healer', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'javelin', 'training_bow_12h_bound', 1),
  ('training', 'lead', 'mage', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'ranger', 'training_bow_12h_bound', 1),
  ('training', 'lead', 'scythe', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'tank', 'training_sword_12h_bound', 1),
  ('house', 'lead', '', 'carrot_seed', 12);
do $mig$
declare v_bad text;
begin
  select string_agg(distinct p.item_id, ', ') into v_bad from public.hr_quest_pays p where not exists (select 1 from public.hr_items i where i.item_id = p.item_id);
  if v_bad is not null then raise exception '3505: no such item: %', v_bad; end if;
end $mig$;

create table if not exists public.account_quests (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  quest_id   text        not null check (quest_id ~ '^[a-z0-9_]{1,32}$'),
  slot       smallint    not null check (slot between 0 and 5),
  claimed_at timestamptz not null default now(),
  primary key (user_id, quest_id)
);
comment on table public.account_quests is
  '3505-account-quests.sql: the quests an account was paid for, once each (the primary key). Written only by hr_quest_claim; never updated.';
do $mig$
declare v_t text; v_role text;
begin
  foreach v_t in array array['hr_quests', 'hr_quest_pays', 'account_quests'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.%I from %I', v_t, v_role); end if;
    end loop;
  end loop;
end $mig$;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('account_quests', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;
-- the first apply's instant; a second apply keeps it
insert into public.hr_settings (key, value, note) values
  ('quests_from', to_jsonb(now()) #>> '{}', '3505-account-quests.sql: an account whose starting kit is older than this has no quests and keeps every window open')
  on conflict (key) do nothing;

-- ── §2 WHOSE QUESTS, AND WHAT IS DONE ──
create or replace function public.hr_quests_for(p_user uuid)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- QUESTS (3505-account-quests.sql): led by quests = its starting kit was paid after the quests came
  select exists (select 1 from public.account_kits k join public.hr_settings s on s.key = 'quests_from'
                  where k.user_id = p_user and k.grant_key = 'account' and k.granted_at >= s.value::timestamptz)
$fn$;

create or replace function public.hr_quest_level(p_user uuid)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select coalesce(max(public.hr_level_of(ps.user_id, ps.slot)), 0)::int from public.player_state ps where ps.user_id = p_user
$fn$;

create or replace function public.hr_quest_fact(p_user uuid, p_fact text, p_arg text, p_n int, p_level int)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- QUESTS (3505-account-quests.sql): each from the server's own rows; an unknown fact is never done
  return case p_fact
    when 'level' then p_level >= p_n
    -- the Mill Cellar ends when The Gnawler falls, and the party comes home at Level 5; a hunt on record is past it
    when 'cellar' then p_level >= 5 or exists (select 1 from public.hunt_bests b where b.user_id = p_user)
    when 'hunted' then exists (select 1 from public.hunt_bests b where b.user_id = p_user and b.hunt_id = p_arg)
                    or exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.hunt_id = p_arg)
    -- every hero has a point spent (Auto-Allocate counts)
    when 'talents' then not exists (select 1 from public.player_state ps left join public.hero_talents t on t.user_id = ps.user_id and t.slot = ps.slot
                                     where ps.user_id = p_user and coalesce(t.weapons, '{}'::jsonb) = '{}'::jsonb and coalesce(t.hearth, '{}'::jsonb) = '{}'::jsonb)
    when 'task' then exists (select 1 from public.hero_tally_tasks t where t.user_id = p_user) or exists (select 1 from public.hero_tally_claims c where c.user_id = p_user)
    when 'trade' then exists (select 1 from public.company_trade_xp x where x.user_id = p_user and x.trade_id = p_arg and x.xp > 0)
                   or exists (select 1 from public.trade_jobs j where j.user_id = p_user and j.trade = p_arg)   -- a job begun is learned: the catch comes hours later
    when 'planted' then exists (select 1 from public.account_farm_plots f where f.user_id = p_user)
                     or exists (select 1 from public.company_trade_xp x where x.user_id = p_user and x.trade_id = 'farming' and x.xp > 0)
    when 'tower' then exists (select 1 from public.tower_progress w where w.user_id = p_user and w.best_floor >= p_n)
    when 'house' then public.hr_account_property_tier(p_user) >= p_n
    else false end;
end $fn$;

-- what quest p_quest pays this account when hero p_slot claims it: one row a stack
create or replace function public.hr_quest_gives(p_user uuid, p_slot int, p_quest text)
returns table (slot int, item_id text, qty int) language sql stable set search_path = public, pg_catalog as $fn$
  select ps.slot, p.item_id, p.qty
    from public.hr_quest_pays p
    join public.player_state ps on ps.user_id = p_user and (p.who = 'each' or ps.slot = p_slot)
    left join public.account_kits k on k.user_id = ps.user_id and k.grant_key = 'hero:' || ps.slot
   where p.quest_id = p_quest and (p.set_id = '' or p.set_id = coalesce(k.set_id, 'tank'))
   order by ps.slot, p.item_id
$fn$;

create or replace function public.hr_quests_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_claimed text[]; v_lv int; v_open jsonb;
begin
  -- QUESTS (3505-account-quests.sql)
  if not public.hr_quests_for(p_user) then return null; end if;
  select coalesce(array_agg(a.quest_id order by a.claimed_at, a.quest_id), '{}') into v_claimed from public.account_quests a where a.user_id = p_user;
  if not exists (select 1 from public.hr_quests q where not q.quest_id = any (v_claimed)) then return null; end if;
  v_lv := public.hr_quest_level(p_user);
  select coalesce(jsonb_agg(jsonb_build_object('id', q.quest_id, 'done', public.hr_quest_fact(p_user, q.fact, q.arg, q.n, v_lv),
           'gives', (select coalesce(jsonb_agg(jsonb_build_object('slot', g.slot, 'item', g.item_id, 'qty', g.qty)), '[]'::jsonb)
                       from public.hr_quest_gives(p_user, p_slot, q.quest_id) g)) order by q.ord), '[]'::jsonb)
    into v_open from public.hr_quests q where q.level <= v_lv and not q.quest_id = any (v_claimed);
  return jsonb_build_object('claimed', to_jsonb(v_claimed), 'open', v_open);
end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('quests', 'hr_quests_view', '3505-account-quests.sql: a new account''s quests: { claimed, open: [{ id, done, gives: [{ slot, item, qty }] }] }; null for an account older than the quests or with every one paid')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §3 THE CLAIM ──
create or replace function public.hr_quest_claim(p_slot int, p_quest text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'quest_claim';
  v_uid uuid := auth.uid(); v_q public.hr_quests%rowtype; v_lv int; v_g record; v_s public.hunt_sessions%rowtype;
  v_away int[] := '{}'; v_bag boolean;
begin
  -- QUEST-CLAIM (3505-account-quests.sql): one press, one quest, paid once. Contract: the header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_quest is null or p_quest !~ '^[a-z0-9_]{1,32}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_quest')); end if;
  if not public.hr_rpc_gate('hr_claim_quest') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_q from public.hr_quests q where q.quest_id = p_quest;
  if v_q.quest_id is null or not public.hr_quests_for(v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_quest')); end if;
  if exists (select 1 from public.account_quests a where a.user_id = v_uid and a.quest_id = p_quest) then
    return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
  v_lv := public.hr_quest_level(v_uid);
  if v_lv < v_q.level then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quest_level', 'level', v_q.level)); end if;
  if not public.hr_quest_fact(v_uid, v_q.fact, v_q.arg, v_q.n, v_lv) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quest_unfinished')); end if;
  begin
    -- the heroes paid, by slot, then Storage's key (hr_bank_move's order)
    for v_g in select distinct g.slot from public.hr_quest_gives(v_uid, p_slot, p_quest) g order by g.slot loop
      v_s := public.hr_hunt_lock(v_uid, v_g.slot);
      if v_s.id is not null then v_away := v_away || v_g.slot; end if;
    end loop;
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
    insert into public.account_quests (user_id, quest_id, slot) values (v_uid, p_quest, p_slot) on conflict (user_id, quest_id) do nothing;
    if not found then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    for v_g in select g.slot, g.item_id, g.qty from public.hr_quest_gives(v_uid, p_slot, p_quest) g loop
      -- a hero out hunting carries the hunt's own bag: its pay waits in Storage
      v_bag := not v_g.slot = any (v_away)
        and (exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = v_g.slot and i.item_id = v_g.item_id)
             or (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = v_g.slot)
                < (select ps.bank_cap from public.player_state ps where ps.user_id = v_uid and ps.slot = v_g.slot));
      if v_bag then
        insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, v_g.slot, v_g.item_id, v_g.qty)
          on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
      elsif public.hr_storage_room_fits(v_uid, v_g.item_id) then
        insert into public.account_bank as b (user_id, item_id, qty, updated_at) values (v_uid, v_g.item_id, v_g.qty, now())
          on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
      else raise exception using errcode = 'HRQ05', message = 'quest_claim: no room'; end if;
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, qty_in, meta)
        values (v_uid, v_g.slot, 'quest', 'quest_pay:' || p_quest, v_g.item_id, v_g.qty, 0, v_g.qty,
                jsonb_build_object('reason', 'quest', 'quest', p_quest, 'by', p_slot) || case when v_bag then '{}'::jsonb else jsonb_build_object('to', 'storage') end);
      update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_g.slot;
    end loop;
  exception when sqlstate 'HRQ05' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full'));
  end;
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- ── §4 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_quests_for(uuid)', 'public.hr_quest_level(uuid)', 'public.hr_quest_fact(uuid,text,text,integer,integer)',
      'public.hr_quest_gives(uuid,integer,text)', 'public.hr_quests_view(uuid,integer)', 'public.hr_quest_claim(integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_quest_claim(int, text) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_quest_claim', 'p_slot integer, p_quest text', 'authenticated',
   'added 3505-account-quests.sql: a new account takes a finished quest''s starter goods, once each (primary key = account and quest); the server judges it from its own rows; refuses unknown_quest, quest_level, quest_unfinished, bag_full; moves no gold')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
--   (a) no client role reaches a helper or a table; the verb is the signed-in client's alone
--   (b) a new account: the first quest is open and unfinished and refuses; a later one refuses on its Level; one that is no quest refuses
--   (c) finished: paid once, the right goods by the set the hero started with, one journal row a stack; the same press again pays nothing
--   (d) a full bag pays into Storage; (e) an account older than the quests sees none and is refused
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003505001';
  v jsonb; v_role text; v_sig text; v_n int; v_cap int;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_quests_for(uuid)', 'public.hr_quest_level(uuid)', 'public.hr_quest_fact(uuid,text,text,integer,integer)',
        'public.hr_quest_gives(uuid,integer,text)', 'public.hr_quests_view(uuid,integer)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3505 §5(a): % can execute %', v_role, v_sig; end if;
    end loop;
    foreach v_sig in array array['public.account_quests', 'public.hr_quests', 'public.hr_quest_pays'] loop
      if has_table_privilege(v_role, v_sig, 'select, insert, update, delete, truncate') then raise exception '3505 §5(a): % can touch %', v_role, v_sig; end if;
    end loop;
    if has_function_privilege(v_role, 'public.hr_quest_claim(integer,text)', 'execute') <> (v_role = 'authenticated') then raise exception '3505 §5(a): % and the claim', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.hr_account_unmapped() u where u.tbl = 'account_quests') then raise exception '3505 §5(a): account_quests is off the account map'; end if;
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3505 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3505 §5: hr_create_character refused: %', v->>'error'; end if;
    -- (b)
    v := public.hr_quests_view(c_u, 0);
    if v->'open'->0->>'id' is distinct from 'mill_cellar' or jsonb_array_length(v->'open') <> 1 or v->'open'->0->>'done' is distinct from 'false' then raise exception '3505 §5(b): the first quest reads %', v; end if;
    if public.hr_quest_claim(0, 'mill_cellar')->>'error' is distinct from 'quest_unfinished' then raise exception '3505 §5(b): an unfinished quest paid'; end if;
    if public.hr_quest_claim(0, 'hearth')->>'error' is distinct from 'quest_level' then raise exception '3505 §5(b): a quest paid before its Level'; end if;
    if public.hr_quest_claim(0, 'no_such')->>'error' is distinct from 'unknown_quest' then raise exception '3505 §5(b): a quest that is none'; end if;
    -- (c) a hunt on record finishes the first
    insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session) values (c_u, 0, 'mill_cellar', 'party', 1, gen_random_uuid(), 0, gen_random_uuid());
    foreach v_sig in array array['the claim', 'the same press again'] loop
      v := public.hr_quest_claim(0, 'mill_cellar');
      if coalesce(v->>'ok', '') <> 'true' or not coalesce(v->'quests'->'claimed' ? 'mill_cellar', false) then raise exception '3505 §5(c): %: %', v_sig, coalesce(v->>'error', (v->'quests')::text); end if;
      select count(*) into v_n from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:mill_cellar';
      if v_n <> 2 or (select coalesce(sum(i.qty), 0) from public.player_inventory i where i.user_id = c_u and i.item_id in ('bronze_gauntlets', 'bronze_belt')) <> 2 then
        raise exception '3505 §5(c): %: % journal rows', v_sig, v_n; end if;
    end loop;
    -- (d)
    insert into public.hr_quests (quest_id, ord, level, fact, arg, n) values ('zz_probe', 9999, 1, 'level', null, 1);
    insert into public.hr_quest_pays (quest_id, who, item_id, qty) values ('zz_probe', 'lead', 'dragon_bones', 3);
    select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = c_u and ps.slot = 0;
    update public.player_state set bank_cap = (select greatest(1, count(*)) from public.player_inventory i where i.user_id = c_u and i.slot = 0) where user_id = c_u and slot = 0;
    v := public.hr_quest_claim(0, 'zz_probe');
    if coalesce(v->>'ok', '') <> 'true' or (select b.qty from public.account_bank b where b.user_id = c_u and b.item_id = 'dragon_bones') is distinct from 3 then
      raise exception '3505 §5(d): a full bag: %', coalesce(v->>'error', 'not in Storage'); end if;
    -- (e)
    update public.account_kits set granted_at = (select s.value::timestamptz - interval '1 second' from public.hr_settings s where s.key = 'quests_from') where user_id = c_u and grant_key = 'account';
    if public.hr_quests_view(c_u, 0) is not null or public.hr_quest_claim(0, 'sewer')->>'error' is distinct from 'unknown_quest' then raise exception '3505 §5(e): an older account has quests'; end if;
    raise exception using errcode = 'HR505', message = '3505 complete - rolling back';
  exception when sqlstate 'HR505' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.hr_quests where quest_id = 'zz_probe') then raise exception '3505 §5: LEAKED a probe row'; end if;
  raise notice '3505-account-quests: each quest judged by the server and paid once, a full bag to Storage, no older account in it; all green';
end $chk$;
