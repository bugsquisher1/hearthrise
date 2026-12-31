-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3592-account-quests.sql — A NEW ACCOUNT'S QUESTS: JUDGED AND PAID BY THE SERVER, ONCE EACH
--
-- STATUS: supabase/migration-notes/3592-account-quests.sql.json (STAGED until the Coordinator applies it).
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
-- A HERO RECRUITED LATER (reviewed 2026-12-29: a player who joined a friend before recruiting was paid for one hero of four): `paid` names the slots a quest's gear went to,
--   and the next claim of the first quest on offer also pays every slot it missed. A slot is paid a quest once in its life, so a hero deleted and made again brings nothing.
-- ONE OF SEVERAL (Tyler 2026-12-29: one iron weapon, the player's choice): a 'pick' row is listed for every hero with `pick`, and the claim pays the hero it names, that hero's own.
--   The choice is the slot, so nothing new comes from the client, and no later recruit is owed it.
-- TWO TABS, A DOUBLE PRESS: the insert is `on conflict do nothing` on the primary key, so the second waits for the first one's commit and pays nothing.
-- EXPLOIT SURFACE: the client names a quest and a slot; the server knows the rest. What an account can be paid in its whole life is hr_quest_pays: about 12,000 gp
--   of goods at their full item value, over Levels 1 to 18. Another account is never touched. LOCKS: the heroes paid, by slot, then Storage's key.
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
    raise exception '3592 PRECONDITION: 1038, 1322, 2340 and the home, trade and Storage files first'; end if;
end $mig$;

-- ── §1 THE CATALOGUE (src/data/quests.js) ──
create table if not exists public.hr_quests (
  quest_id text primary key check (quest_id ~ '^[a-z0-9_]{1,32}$'),
  ord      int  not null unique check (ord > 0),
  level    int  not null check (level between 1 and 200),
  fact     text not null check (fact in ('cellar', 'hunted', 'talents', 'task', 'trade', 'planted', 'level', 'tower', 'house', 'returned', 'again',
                                          'bought', 'bar', 'risk', 'burned', 'loadout', 'blessed', 'chest', 'temper', 'market', 'imbue', 'friend', 'clan', 'rare')),
  arg      text,
  n        int  not null check (n > 0)
);
create table if not exists public.hr_quest_pays (
  quest_id text not null references public.hr_quests (quest_id) on delete cascade,
  who      text not null check (who in ('lead', 'each', 'pick')),
  set_id   text not null default '',   -- '' = whatever the hero started as
  item_id  text not null,
  qty      int  not null check (qty between 1 and 1000),
  primary key (quest_id, who, set_id, item_id)
);
comment on table public.hr_quests is '3592-account-quests.sql: a new account''s quests (src/data/quests.js). Server-only.';
comment on table public.hr_quest_pays is '3592-account-quests.sql: what each quest pays, and to whom: the hero that claims (lead) or every hero (each), by its starting set where one is named. Server-only.';
delete from public.hr_quest_pays;
delete from public.hr_quests;
insert into public.hr_quests (quest_id, ord, level, fact, arg, n) values
  ('mill_cellar', 1, 1, 'cellar', null, 1),
  ('bar', 2, 5, 'bar', null, 2),
  ('sewer', 3, 5, 'returned', 'millrace_sewer', 1),
  ('talents', 4, 5, 'talents', null, 1),
  ('task', 5, 5, 'task', null, 1),
  ('meal', 6, 5, 'trade', 'cooking', 1),
  ('gear', 7, 5, 'bought', null, 1),
  ('again', 8, 5, 'again', 'gear', 1),
  ('rare', 9, 6, 'rare', null, 1),
  ('bestiary', 10, 6, 'level', null, 6),
  ('havora', 11, 6, 'level', null, 6),
  ('hearth', 12, 6, 'burned', null, 1),
  ('thicket', 13, 8, 'hunted', 'meadowbrook_thicket', 1),
  ('farm', 14, 8, 'planted', null, 1),
  ('iron', 15, 9, 'level', null, 10),
  ('tower', 16, 10, 'tower', null, 1),
  ('chest', 17, 10, 'chest', null, 1),
  ('risk', 18, 10, 'risk', null, 1),
  ('ratking', 19, 10, 'hunted', 'millrace_sewer_called', 1),
  ('blessing', 20, 11, 'blessed', null, 1),
  ('fish', 21, 11, 'trade', 'fishing', 1),
  ('wickstead', 22, 12, 'hunted', 'wickstead', 1),
  ('mine', 23, 12, 'trade', 'mining', 1),
  ('craft', 24, 12, 'trade', 'smithing', 1),
  ('training', 25, 13, 'level', null, 13),
  ('loadout', 26, 13, 'loadout', null, 1),
  ('house', 27, 14, 'house', null, 1),
  ('temper', 28, 15, 'temper', null, 1),
  ('market', 29, 15, 'market', null, 1),
  ('mosslight', 30, 16, 'hunted', 'mosslight_glade', 1),
  ('imbue', 31, 16, 'imbue', null, 1),
  ('maze', 32, 18, 'hunted', 'quickthorn_maze', 1),
  ('friend', 33, 6, 'friend', null, 1),
  ('clan', 34, 15, 'clan', null, 1);
insert into public.hr_quest_pays (quest_id, who, set_id, item_id, qty) values
  ('mill_cellar', 'each', 'club', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'dual_axes', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'grimoire', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'spirit_blades', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'healer', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'javelin', 'leather_gloves', 1),
  ('mill_cellar', 'each', 'mage', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'ranger', 'leather_gloves', 1),
  ('mill_cellar', 'each', 'scythe', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'tank', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'club', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'dual_axes', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'grimoire', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'spirit_blades', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'healer', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'javelin', 'leather_belt', 1),
  ('mill_cellar', 'each', 'mage', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'ranger', 'leather_belt', 1),
  ('mill_cellar', 'each', 'scythe', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'tank', 'bronze_belt', 1),
  ('sewer', 'each', '', 'traveler_cape', 1),
  ('talents', 'each', '', 'copper_ring', 1),
  ('bar', 'each', 'club', 'bronze_boots', 1),
  ('bar', 'each', 'dual_axes', 'bronze_boots', 1),
  ('bar', 'each', 'grimoire', 'apprentice_boots', 1),
  ('bar', 'each', 'spirit_blades', 'apprentice_boots', 1),
  ('bar', 'each', 'healer', 'apprentice_boots', 1),
  ('bar', 'each', 'javelin', 'leather_boots', 1),
  ('bar', 'each', 'mage', 'apprentice_boots', 1),
  ('bar', 'each', 'ranger', 'leather_boots', 1),
  ('bar', 'each', 'scythe', 'bronze_boots', 1),
  ('bar', 'each', 'tank', 'bronze_boots', 1),
  ('task', 'each', 'club', 'bronze_platebody_fine', 1),
  ('task', 'each', 'dual_axes', 'bronze_platebody_fine', 1),
  ('task', 'each', 'grimoire', 'apprentice_body_fine', 1),
  ('task', 'each', 'spirit_blades', 'apprentice_body_fine', 1),
  ('task', 'each', 'healer', 'apprentice_body_fine', 1),
  ('task', 'each', 'javelin', 'leather_body_fine', 1),
  ('task', 'each', 'mage', 'apprentice_body_fine', 1),
  ('task', 'each', 'ranger', 'leather_body_fine', 1),
  ('task', 'each', 'scythe', 'bronze_platebody_fine', 1),
  ('task', 'each', 'tank', 'bronze_platebody_fine', 1),
  ('meal', 'each', '', 'hunter_necklace', 1),
  ('gear', 'lead', '', 'turnip_juice', 40),
  ('again', 'lead', '', 'cooked_shrimp', 100),
  ('rare', 'each', '', 'copper_ring', 1),
  ('bestiary', 'lead', '', 'cooked_shrimp', 40),
  ('havora', 'lead', '', 'turnip_juice', 60),
  ('hearth', 'lead', '', 'big_bones', 50),
  ('thicket', 'each', '', 'graypelt_cloak', 1),
  ('farm', 'lead', '', 'turnip_seed', 12),
  ('iron', 'pick', 'club', 'iron_warhammer', 1),
  ('iron', 'pick', 'dual_axes', 'iron_hatchets', 1),
  ('iron', 'pick', 'grimoire', 'oak_grimoire', 1),
  ('iron', 'pick', 'spirit_blades', 'iron_spirit_blades', 1),
  ('iron', 'pick', 'healer', 'oak_staff', 1),
  ('iron', 'pick', 'javelin', 'iron_javelin', 1),
  ('iron', 'pick', 'mage', 'oak_wand', 1),
  ('iron', 'pick', 'ranger', 'longbow', 1),
  ('iron', 'pick', 'scythe', 'iron_scythe', 1),
  ('iron', 'pick', 'tank', 'iron_sword', 1),
  ('tower', 'lead', '', 'tower_key_bronze', 1),
  ('chest', 'lead', '', 'tower_key_bronze', 1),
  ('risk', 'each', 'club', 'iron_belt', 1),
  ('risk', 'each', 'dual_axes', 'iron_belt', 1),
  ('risk', 'each', 'grimoire', 'adept_belt', 1),
  ('risk', 'each', 'spirit_blades', 'adept_belt', 1),
  ('risk', 'each', 'healer', 'adept_belt', 1),
  ('risk', 'each', 'javelin', 'studded_belt', 1),
  ('risk', 'each', 'mage', 'adept_belt', 1),
  ('risk', 'each', 'ranger', 'studded_belt', 1),
  ('risk', 'each', 'scythe', 'iron_belt', 1),
  ('risk', 'each', 'tank', 'iron_belt', 1),
  ('ratking', 'each', 'club', 'iron_helm', 1),
  ('ratking', 'each', 'dual_axes', 'iron_helm', 1),
  ('ratking', 'each', 'grimoire', 'adept_helmet', 1),
  ('ratking', 'each', 'spirit_blades', 'adept_helmet', 1),
  ('ratking', 'each', 'healer', 'adept_helmet', 1),
  ('ratking', 'each', 'javelin', 'studded_helmet', 1),
  ('ratking', 'each', 'mage', 'adept_helmet', 1),
  ('ratking', 'each', 'ranger', 'studded_helmet', 1),
  ('ratking', 'each', 'scythe', 'iron_helm', 1),
  ('ratking', 'each', 'tank', 'iron_helm', 1),
  ('blessing', 'each', 'club', 'iron_gauntlets', 1),
  ('blessing', 'each', 'dual_axes', 'iron_gauntlets', 1),
  ('blessing', 'each', 'grimoire', 'adept_gloves', 1),
  ('blessing', 'each', 'spirit_blades', 'adept_gloves', 1),
  ('blessing', 'each', 'healer', 'adept_gloves', 1),
  ('blessing', 'each', 'javelin', 'studded_gloves', 1),
  ('blessing', 'each', 'mage', 'adept_gloves', 1),
  ('blessing', 'each', 'ranger', 'studded_gloves', 1),
  ('blessing', 'each', 'scythe', 'iron_gauntlets', 1),
  ('blessing', 'each', 'tank', 'iron_gauntlets', 1),
  ('fish', 'lead', '', 'cooked_shrimp', 200),
  ('wickstead', 'each', 'club', 'iron_platelegs', 1),
  ('wickstead', 'each', 'dual_axes', 'iron_platelegs', 1),
  ('wickstead', 'each', 'grimoire', 'adept_pants', 1),
  ('wickstead', 'each', 'spirit_blades', 'adept_pants', 1),
  ('wickstead', 'each', 'healer', 'adept_pants', 1),
  ('wickstead', 'each', 'javelin', 'studded_pants', 1),
  ('wickstead', 'each', 'mage', 'adept_pants', 1),
  ('wickstead', 'each', 'ranger', 'studded_pants', 1),
  ('wickstead', 'each', 'scythe', 'iron_platelegs', 1),
  ('wickstead', 'each', 'tank', 'iron_platelegs', 1),
  ('mine', 'lead', '', 'bronze_bar', 20),
  ('craft', 'each', 'club', 'iron_boots', 1),
  ('craft', 'each', 'dual_axes', 'iron_boots', 1),
  ('craft', 'each', 'grimoire', 'adept_boots', 1),
  ('craft', 'each', 'spirit_blades', 'adept_boots', 1),
  ('craft', 'each', 'healer', 'adept_boots', 1),
  ('craft', 'each', 'javelin', 'studded_boots', 1),
  ('craft', 'each', 'mage', 'adept_boots', 1),
  ('craft', 'each', 'ranger', 'studded_boots', 1),
  ('craft', 'each', 'scythe', 'iron_boots', 1),
  ('craft', 'each', 'tank', 'iron_boots', 1),
  ('training', 'lead', 'club', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'dual_axes', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'grimoire', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'spirit_blades', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'healer', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'javelin', 'training_bow_12h_bound', 1),
  ('training', 'lead', 'mage', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'ranger', 'training_bow_12h_bound', 1),
  ('training', 'lead', 'scythe', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'tank', 'training_sword_12h_bound', 1),
  ('loadout', 'lead', '', 'training_shield_12h_bound', 1),
  ('house', 'lead', '', 'tower_key_silver', 1),
  ('temper', 'lead', '', 'temper_salts', 10),
  ('market', 'lead', '', 'tower_key_bronze', 1),
  ('mosslight', 'each', '', 'flint_ring', 1),
  ('imbue', 'lead', '', 'magic_essence', 10),
  ('maze', 'each', '', 'flint_ring', 1),
  ('friend', 'lead', '', 'temper_salts', 10),
  ('clan', 'lead', '', 'tower_key_bronze', 1);
do $mig$
declare v_bad text;
begin
  select string_agg(distinct p.item_id, ', ') into v_bad from public.hr_quest_pays p where not exists (select 1 from public.hr_items i where i.item_id = p.item_id);
  if v_bad is not null then raise exception '3592: no such item: %', v_bad; end if;
  -- a quest that pays by the starting set pays every one of them: a set left out would be marked paid with nothing (Security, 2026-12-29: Spirit Blades)
  select string_agg(q.quest_id || ' ' || s.set_id, ', ') into v_bad
    from (select distinct p.quest_id from public.hr_quest_pays p where p.set_id <> '') q
   cross join (select distinct k.set_id from public.hr_start_kit_lines k where k.kit = 'practice') s
   where not exists (select 1 from public.hr_quest_pays p where p.quest_id = q.quest_id and p.set_id = s.set_id);
  if v_bad is not null then raise exception '3592: a starting set is paid nothing: %', v_bad; end if;
end $mig$;

create table if not exists public.account_quests (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  quest_id   text        not null check (quest_id ~ '^[a-z0-9_]{1,32}$'),
  slot       smallint    not null check (slot between 0 and 5),
  claimed_at timestamptz not null default now(),
  paid       smallint[]  not null default '{}',   -- the slots its `each` goods went to
  primary key (user_id, quest_id)
);
comment on table public.account_quests is
  '3592-account-quests.sql: the quests an account was paid for, once each (the primary key), and the hero slots paid. Written only by hr_quest_claim; a later claim only adds slots to paid.';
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
  ('quests_from', to_jsonb(now()) #>> '{}', '3592-account-quests.sql: an account whose starting kit is older than this has no quests and keeps every window open')
  on conflict (key) do nothing;

-- ── §2 WHOSE QUESTS, AND WHAT IS DONE ──
create or replace function public.hr_quests_for(p_user uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- QUESTS (3592-account-quests.sql): led by quests = its starting kit was paid after the quests came
  -- plpgsql, here and below: PostgreSQL 17 plans a SQL function's body again at every call
  return exists (select 1 from public.account_kits k join public.hr_settings s on s.key = 'quests_from'
                  where k.user_id = p_user and k.grant_key = 'account' and k.granted_at >= s.value::timestamptz);
end $fn$;

create or replace function public.hr_quest_level(p_user uuid)
returns int language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  return (select coalesce(max(public.hr_level_of(ps.user_id, ps.slot)), 0)::int from public.player_state ps where ps.user_id = p_user);
end $fn$;

create or replace function public.hr_quest_fact(p_user uuid, p_fact text, p_arg text, p_n int, p_level int)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- QUESTS (3592-account-quests.sql): each from the server's own rows; an unknown fact is never done
  return case p_fact
    when 'level' then p_level >= p_n
    -- the Mill Cellar ends when The Gnawler falls, and the party comes home at Level 5; a hunt on record is past it
    when 'cellar' then p_level >= 5 or exists (select 1 from public.hunt_bests b where b.user_id = p_user)
    when 'hunted' then exists (select 1 from public.hunt_bests b where b.user_id = p_user and b.hunt_id = p_arg)
                    or exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.hunt_id = p_arg)
    -- home from a hunt on that ground; one still under way counts from half an hour (reviewed 2026-12-29: an hour there had counted for nothing)
    when 'returned' then exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.hunt_id = p_arg and (h.ended_at is not null or h.entered_at < now() - interval '30 minutes'))
    -- a hunt begun, or still under way, after quest p_arg was paid
    when 'again' then exists (select 1 from public.account_quests a join public.hunt_sessions h on h.user_id = a.user_id and (h.ended_at is null or h.entered_at > a.claimed_at)
                                where a.user_id = p_user and a.quest_id = p_arg)
    -- every hero has a point spent (Auto-Allocate counts); one left in town under Level 5, its place taken by a friend, has none to spend
    when 'talents' then exists (select 1 from public.hero_talents t where t.user_id = p_user and (coalesce(t.weapons, '{}'::jsonb) <> '{}'::jsonb or coalesce(t.hearth, '{}'::jsonb) <> '{}'::jsonb))
                     and not exists (select 1 from public.player_state ps left join public.hero_talents t on t.user_id = ps.user_id and t.slot = ps.slot
                                     where ps.user_id = p_user and public.hr_level_of(ps.user_id, ps.slot) >= 5 and coalesce(t.weapons, '{}'::jsonb) = '{}'::jsonb and coalesce(t.hearth, '{}'::jsonb) = '{}'::jsonb)
    when 'task' then exists (select 1 from public.hero_tally_tasks t where t.user_id = p_user) or exists (select 1 from public.hero_tally_claims c where c.user_id = p_user)
    when 'trade' then exists (select 1 from public.company_trade_xp x where x.user_id = p_user and x.trade_id = p_arg and x.xp > 0)
                   or exists (select 1 from public.trade_jobs j where j.user_id = p_user and j.trade = p_arg)   -- a job begun is learned: the catch comes hours later
    when 'planted' then exists (select 1 from public.account_farm_plots f where f.user_id = p_user)
                     or exists (select 1 from public.company_trade_xp x where x.user_id = p_user and x.trade_id = 'farming' and x.xp > 0)
    when 'tower' then exists (select 1 from public.tower_progress w where w.user_id = p_user and w.best_floor >= p_n)
    when 'house' then public.hr_account_property_tier(p_user) >= p_n
    -- one piece of equipment out of the Shop
    when 'bought' then exists (select 1 from public.player_ledger l join public.hr_items i on i.item_id = split_part(split_part(l.intent, ':', 2), '.', 2)
                                 where l.user_id = p_user and l.gold <> 0 and l.kind = 'shop' and l.intent like 'shop\_buy:%' and i.kind in ('weapon', 'armor', 'offhand', 'jewelry'))
    -- p_n abilities on one hero's saved Action Bar; the first hero starts with one (3020)
    when 'bar' then exists (select 1 from public.player_action_sets a where a.user_id = p_user
                             and (select count(distinct e->'action'->>'id') from jsonb_array_elements(a.slots) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') >= p_n)
                    -- or the starter bar is put away (3603) and Auto-Allocate plays the weapon's own full bar
                    or exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = 0 and ps.talent_auto is not null
                                and not exists (select 1 from public.player_action_sets a where a.user_id = p_user and a.slot = 0 and a.preset = 0))
    when 'risk' then exists (select 1 from public.hero_plans r where r.user_id = p_user and r.depth_limit is not null)
    -- a burn pressed by hand: hunts feed the fire by themselves (reviewed 2026-12-29: the quest was finished before the player had burned anything)
    when 'burned' then exists (select 1 from public.player_ledger l where l.user_id = p_user and l.kind = 'shop' and l.intent like 'flame\_burn:%' and coalesce(l.meta->>'by', '') <> 'hunt_start')
    when 'loadout' then exists (select 1 from public.player_hunt_presets h where h.user_id = p_user)
    when 'blessed' then exists (select 1 from public.player_blessings b where b.user_id = p_user)
    when 'chest' then exists (select 1 from public.chest_opens c where c.user_id = p_user)
    when 'temper' then exists (select 1 from public.hero_temper t where t.user_id = p_user and t.rank >= p_n)
    -- one listing, one sale either way, or one Wanted
    when 'market' then exists (select 1 from public.market_listings l where l.user_id = p_user) or exists (select 1 from public.market_wanted w where w.user_id = p_user)
                    or exists (select 1 from public.market_sales s where s.buyer_user_id = p_user) or exists (select 1 from public.market_sales s where s.seller_user_id = p_user)
    when 'imbue' then exists (select 1 from public.hero_worn_imbue w where w.user_id = p_user)
    -- a Rare found by this account's own heroes and worn: trait_pieces_worn_once answers it
    when 'rare' then exists (select 1 from public.trait_pieces w where w.user_id = p_user and w.worn_slot is not null)
    when 'friend' then exists (select 1 from public.friend_links f where f.user_lo = p_user) or exists (select 1 from public.friend_links f where f.user_hi = p_user)
    when 'clan' then exists (select 1 from public.clan_members m where m.user_id = p_user)
    else false end;
end $fn$;

-- what quest p_quest pays this account when hero p_slot claims it (a 'pick' goes to that hero alone; p_slot null: to any): one row a stack; with p_owed, also what quests already paid still owe a hero recruited since
create or replace function public.hr_quest_gives(p_user uuid, p_slot int, p_quest text, p_owed boolean)
returns table (slot int, item_id text, qty int, quest_id text) language plpgsql stable set search_path = public, pg_catalog as $fn$
#variable_conflict use_column
begin
  return query
  select ps.slot::int, p.item_id, p.qty, p.quest_id
    from public.hr_quest_pays p
    join public.player_state ps on ps.user_id = p_user and (p.who = 'each' or ps.slot = p_slot or p.who = 'pick' and p_slot is null)
    left join public.account_kits k on k.user_id = ps.user_id and k.grant_key = 'hero:' || ps.slot
   where p.quest_id = p_quest and (p.set_id = '' or p.set_id = coalesce(k.set_id, 'tank'))
  union all
  select ps.slot::int, p.item_id, p.qty, p.quest_id
    from public.account_quests a
    join public.hr_quest_pays p on p.quest_id = a.quest_id and p.who = 'each'
    join public.player_state ps on ps.user_id = a.user_id and not ps.slot = any (a.paid)
    left join public.account_kits k on k.user_id = ps.user_id and k.grant_key = 'hero:' || ps.slot
   where p_owed and a.user_id = p_user and a.quest_id <> p_quest and (p.set_id = '' or p.set_id = coalesce(k.set_id, 'tank'))
   order by 1, 4, 2;
end $fn$;

create or replace function public.hr_quests_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_claimed text[]; v_lv int; v_open jsonb; v_first text;
begin
  -- QUESTS (3592-account-quests.sql)
  if not public.hr_quests_for(p_user) then return null; end if;
  select coalesce(array_agg(a.quest_id order by a.claimed_at, a.quest_id), '{}') into v_claimed from public.account_quests a where a.user_id = p_user;
  if not exists (select 1 from public.hr_quests q where not q.quest_id = any (v_claimed)) then return null; end if;
  v_lv := public.hr_quest_level(p_user);
  select q.quest_id into v_first from public.hr_quests q where q.level <= v_lv and not q.quest_id = any (v_claimed) order by q.ord limit 1;
  select coalesce(jsonb_agg(jsonb_build_object('id', q.quest_id, 'done', public.hr_quest_fact(p_user, q.fact, q.arg, q.n, v_lv),
           'gives', (select coalesce(jsonb_agg(jsonb_build_object('slot', g.slot, 'item', g.item_id, 'qty', g.qty) || case when k.pick and g.quest_id = q.quest_id then '{"pick": true}'::jsonb else '{}'::jsonb end), '[]'::jsonb)
                       from (select exists (select 1 from public.hr_quest_pays p where p.quest_id = q.quest_id and p.who = 'pick') as pick) k,
                            public.hr_quest_gives(p_user, case when k.pick then null else p_slot end, q.quest_id, q.quest_id = v_first) g)) order by q.ord), '[]'::jsonb)
    into v_open from public.hr_quests q where q.level <= v_lv and not q.quest_id = any (v_claimed);
  return jsonb_build_object('claimed', to_jsonb(v_claimed), 'open', v_open);
end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('quests', 'hr_quests_view', '3592-account-quests.sql: a new account''s quests: { claimed, open: [{ id, done, gives: [{ slot, item, qty, pick? }] }] }; null for an account older than the quests or with every one paid')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §3 THE CLAIM ──
create or replace function public.hr_quest_claim(p_slot int, p_quest text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'quest_claim';
  v_uid uuid := auth.uid(); v_q public.hr_quests%rowtype; v_lv int; v_g record; v_s public.hunt_sessions%rowtype;
  v_away int[] := '{}'; v_bag boolean; v_owed boolean; v_rows jsonb;
begin
  -- QUEST-CLAIM (3592-account-quests.sql): one press, one quest, paid once. Contract: the header.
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
  -- read once, so what is locked, paid and written down as paid are the same rows; the first quest on offer also carries what a later recruit is owed
  v_owed := not exists (select 1 from public.hr_quests q where q.ord < v_q.ord and q.level <= v_lv
                          and not exists (select 1 from public.account_quests a where a.user_id = v_uid and a.quest_id = q.quest_id));
  select coalesce(jsonb_agg(to_jsonb(g)), '[]'::jsonb) into v_rows from public.hr_quest_gives(v_uid, p_slot, p_quest, v_owed) g;
  begin
    -- the heroes paid, by slot, then Storage's key (hr_bank_move's order)
    for v_g in select distinct g.slot from jsonb_to_recordset(v_rows) g(slot int) order by g.slot loop
      v_s := public.hr_hunt_lock(v_uid, v_g.slot);
      if v_s.id is not null then v_away := v_away || v_g.slot; end if;
    end loop;
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
    insert into public.account_quests (user_id, quest_id, slot, paid)
      values (v_uid, p_quest, p_slot, array(select distinct g.slot::smallint from jsonb_to_recordset(v_rows) g(slot int, quest_id text) where g.quest_id = p_quest order by 1)) on conflict (user_id, quest_id) do nothing;
    if not found then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    update public.account_quests a set paid = a.paid || x.slots
      from (select g.quest_id, array_agg(distinct g.slot::smallint) as slots from jsonb_to_recordset(v_rows) g(slot int, quest_id text) where g.quest_id <> p_quest group by g.quest_id) x
     where a.user_id = v_uid and a.quest_id = x.quest_id;
    for v_g in select g.slot, g.item_id, g.qty, g.quest_id from jsonb_to_recordset(v_rows) g(slot int, item_id text, qty int, quest_id text) loop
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
        values (v_uid, v_g.slot, 'quest', 'quest_pay:' || v_g.quest_id, v_g.item_id, v_g.qty, 0, v_g.qty,
                jsonb_build_object('reason', 'quest', 'quest', v_g.quest_id, 'by', p_slot) || case when v_bag then '{}'::jsonb else jsonb_build_object('to', 'storage') end);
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
      'public.hr_quest_gives(uuid,integer,text,boolean)', 'public.hr_quests_view(uuid,integer)', 'public.hr_quest_claim(integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_quest_claim(int, text) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_quest_claim', 'p_slot integer, p_quest text', 'authenticated',
   'added 3592-account-quests.sql: a new account takes a finished quest''s starter goods, once each (primary key = account and quest); the server judges it from its own rows; refuses unknown_quest, quest_level, quest_unfinished, bag_full; moves no gold')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4b THE FIRST HERO'S BAR, SPIRIT BLADES TOO (3020's function whole, one weapon added) ──
-- Quest 2 asks for a second ability. 3020 is older than Spirit Blades, so that hero had no stored bar and showed all three abilities at once
-- (played 2026-12-29: the ring asked for one it already had). Same trigger, same grants, nothing of value moves.
create or replace function public.hr_first_hero_bar()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_weapon text; v_slot jsonb;
begin
  if new.slot <> 0 or exists (select 1 from public.player_action_sets a where a.user_id = new.user_id and a.slot = 0)
     or exists (select 1 from public.account_kits k where k.user_id = new.user_id and k.grant_key = 'recruits') then return null; end if;
  select e.item_id into v_weapon from public.player_equipment e where e.user_id = new.user_id and e.slot = 0 and e.equip_slot = 'weapon';
  v_slot := case v_weapon
    when 'practice_club' then '{"id":"s1","action":{"type":"ability","id":"crack_plate"},"conditions":[],"join":"and"}'
    when 'practice_hatchets' then '{"id":"s1","action":{"type":"ability","id":"rend","store":"plain_rupture_rune"},"conditions":[],"join":"and"}'
    when 'practice_bow' then '{"id":"s1","action":{"type":"ability","id":"hunters_mark"},"conditions":[],"join":"and"}'
    when 'practice_wand' then '{"id":"s1","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}'
    when 'practice_staff' then '{"id":"s1","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":50,"subject":"lowest"}],"join":"and"}'
    when 'practice_javelin' then '{"id":"s1","action":{"type":"ability","id":"impale"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'
    when 'practice_scythe' then '{"id":"s1","action":{"type":"ability","id":"reap"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'
    when 'practice_spirit_blades' then '{"id":"s1","action":{"type":"ability","id":"there_and_back"},"conditions":[{"metric":"blades_home","op":"gte","value":2}],"join":"and"}'
    when 'practice_grimoire' then '{"id":"s1","action":{"type":"ability","id":"slow_rot","store":"plain_poison_rune"},"conditions":[],"join":"and"}'
    when 'practice_sword' then '{"id":"s1","action":{"type":"ability","id":"flame_strike","store":"plain_fire_rune"},"conditions":[],"join":"and"}'
  end::jsonb;
  if v_slot is null then return null; end if;
  insert into public.player_action_sets (user_id, slot, preset, name, slots, updated_at)
    values (new.user_id, 0, 0, 'Preset 1', jsonb_build_array(v_slot), now()) on conflict do nothing;
  return null;
end $fn$;
do $mig$
declare v_miss text;
begin
  select string_agg(l.item_id, ', ') into v_miss from public.hr_start_kit_lines l
   where l.kit = 'practice' and l.worn and l.equip_slot = 'weapon' and position('''' || l.item_id || '''' in pg_get_functiondef('public.hr_first_hero_bar()'::regprocedure)) = 0;
  if v_miss is not null then raise exception '3592 §4b: a first hero with no bar of its own: %', v_miss; end if;
  if has_function_privilege('authenticated', 'public.hr_first_hero_bar()', 'execute') then raise exception '3592 §4b: a client may call the first bar'; end if;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
--   (a) no client role reaches a helper or a table; the verb is the signed-in client's alone
--   (b) a new account: the first quest is open and unfinished and refuses; a later one refuses on its Level; one that is no quest refuses
--   (c) finished: paid once, the right goods by the set the hero started with, one journal row a stack; the same press again pays nothing
--   (f) a hero recruited after a quest was paid gets that quest's gear with the next claim, once
--   (g) a pick is listed for every hero and paid to the one named, once
--   (d) a full bag pays into Storage, and no quest with a fact of its own is done on a new account; (e) an account older than the quests sees none and is refused
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003505001';
  v jsonb; v_role text; v_sig text; v_n int; v_cap int;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_quests_for(uuid)', 'public.hr_quest_level(uuid)', 'public.hr_quest_fact(uuid,text,text,integer,integer)',
        'public.hr_quest_gives(uuid,integer,text,boolean)', 'public.hr_quests_view(uuid,integer)'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3592 §5(a): % can execute %', v_role, v_sig; end if;
    end loop;
    foreach v_sig in array array['public.account_quests', 'public.hr_quests', 'public.hr_quest_pays'] loop
      if has_table_privilege(v_role, v_sig, 'select, insert, update, delete, truncate') then raise exception '3592 §5(a): % can touch %', v_role, v_sig; end if;
    end loop;
    if has_function_privilege(v_role, 'public.hr_quest_claim(integer,text)', 'execute') <> (v_role = 'authenticated') then raise exception '3592 §5(a): % and the claim', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.hr_account_unmapped() u where u.tbl = 'account_quests') then raise exception '3592 §5(a): account_quests is off the account map'; end if;
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3592 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3592 §5: hr_create_character refused: %', v->>'error'; end if;
    -- (b)
    v := public.hr_quests_view(c_u, 0);
    if v->'open'->0->>'id' is distinct from 'mill_cellar' or jsonb_array_length(v->'open') <> 1 or v->'open'->0->>'done' is distinct from 'false' then raise exception '3592 §5(b): the first quest reads %', v; end if;
    if public.hr_quest_claim(0, 'mill_cellar')->>'error' is distinct from 'quest_unfinished' then raise exception '3592 §5(b): an unfinished quest paid'; end if;
    if public.hr_quest_claim(0, 'hearth')->>'error' is distinct from 'quest_level' then raise exception '3592 §5(b): a quest paid before its Level'; end if;
    if public.hr_quest_claim(0, 'no_such')->>'error' is distinct from 'unknown_quest' then raise exception '3592 §5(b): a quest that is none'; end if;
    -- (c) a hunt on record finishes the first
    insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session) values (c_u, 0, 'mill_cellar', 'party', 1, gen_random_uuid(), 0, gen_random_uuid());
    foreach v_sig in array array['the claim', 'the same press again'] loop
      v := public.hr_quest_claim(0, 'mill_cellar');
      if coalesce(v->>'ok', '') <> 'true' or not coalesce(v->'quests'->'claimed' ? 'mill_cellar', false) then raise exception '3592 §5(c): %: %', v_sig, coalesce(v->>'error', (v->'quests')::text); end if;
      select count(*) into v_n from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:mill_cellar';
      if v_n <> 2 or (select coalesce(sum(i.qty), 0) from public.player_inventory i where i.user_id = c_u and i.item_id in ('bronze_gauntlets', 'bronze_belt')) <> 2 then
        raise exception '3592 §5(c): %: % journal rows', v_sig, v_n; end if;
    end loop;
    -- (d)
    insert into public.hr_quests (quest_id, ord, level, fact, arg, n) values ('zz_probe', 9999, 1, 'level', null, 1);
    insert into public.hr_quest_pays (quest_id, who, item_id, qty) values ('zz_probe', 'lead', 'dragon_bones', 3);
    select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = c_u and ps.slot = 0;
    update public.player_state set bank_cap = (select greatest(1, count(*)) from public.player_inventory i where i.user_id = c_u and i.slot = 0) where user_id = c_u and slot = 0;
    -- (f)
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3592 §5(f): a second hero refused: %', v->>'error'; end if;
    if (select count(*) from public.hr_quest_gives(c_u, 0, 'zz_probe', true) g where g.slot = 1 and g.quest_id = 'mill_cellar') <> 2
       or exists (select 1 from public.hr_quest_gives(c_u, 0, 'zz_probe', false) g where g.quest_id <> 'zz_probe') then raise exception '3592 §5(f): what a later recruit is owed'; end if;
    v := public.hr_quest_claim(0, 'zz_probe');
    if (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:mill_cellar' and l.slot = 1) <> 2
       or (select a.paid from public.account_quests a where a.user_id = c_u and a.quest_id = 'mill_cellar') is distinct from '{0,1}'::smallint[]
       or exists (select 1 from public.hr_quest_gives(c_u, 0, 'zz_other', true)) then raise exception '3592 §5(f): a later recruit was not paid once'; end if;
    if coalesce(v->>'ok', '') <> 'true' or (select b.qty from public.account_bank b where b.user_id = c_u and b.item_id = 'dragon_bones') is distinct from 3 then
      raise exception '3592 §5(d): a full bag: %', coalesce(v->>'error', 'not in Storage'); end if;
    select string_agg(q.quest_id, ',' order by q.ord) into v_sig from public.hr_quests q
     where q.fact not in ('level', 'cellar', 'trade') and public.hr_quest_fact(c_u, q.fact, q.arg, q.n, 5);
    if v_sig is not null then raise exception '3592 §5(d): done on a new account: %', v_sig; end if;
    -- (g) a pick: listed for both heroes, paid to the one named, once, and owed to nobody
    insert into public.hr_quests (quest_id, ord, level, fact, arg, n) values ('zz_pick', 10000, 1, 'level', null, 1);
    insert into public.hr_quest_pays (quest_id, who, item_id, qty) values ('zz_pick', 'pick', 'dragon_bones', 1);
    if (select count(*) from jsonb_array_elements(public.hr_quests_view(c_u, 0)->'open') o, jsonb_array_elements(o->'gives') g where o->>'id' = 'zz_pick' and g->>'pick' = 'true') <> 2 then
      raise exception '3592 §5(g): the choices of a pick: %', public.hr_quests_view(c_u, 0)->'open'; end if;
    perform public.hr_quest_claim(1, 'zz_pick'); perform public.hr_quest_claim(0, 'zz_pick');
    if (select string_agg(l.slot::text, ',') from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:zz_pick') is distinct from '1'
       or exists (select 1 from public.hr_quest_gives(c_u, 0, 'zz_other', true)) then raise exception '3592 §5(g): a pick paid more or less than the hero named'; end if;
    -- (e)
    update public.account_kits set granted_at = (select s.value::timestamptz - interval '1 second' from public.hr_settings s where s.key = 'quests_from') where user_id = c_u and grant_key = 'account';
    if public.hr_quests_view(c_u, 0) is not null or public.hr_quest_claim(0, 'sewer')->>'error' is distinct from 'unknown_quest' then raise exception '3592 §5(e): an older account has quests'; end if;
    raise exception using errcode = 'HR505', message = '3592 complete - rolling back';
  exception when sqlstate 'HR505' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.hr_quests where quest_id = 'zz_probe') then raise exception '3592 §5: LEAKED a probe row'; end if;
  raise notice '3592-account-quests: each quest judged by the server and paid once, a full bag to Storage, no older account in it; all green';
end $chk$;
