-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3642-work-quests.sql — SIX QUESTS THAT TEACH WORK, IN PLACE OF THREE
--
-- STATUS: supabase/migration-notes/3642-work-quests.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3592-account-quests.sql, whose catalogue and hr_quest_fact it writes again whole; no file between them writes either. EDGE: none. CLIENT: after this file.
-- MONEY SURFACE: starter goods into the account that earned them, through 3592's own claim. No gold moves. Needs the Security read before it is applied.
--
-- WHY (Tyler 2026-12-30): Work was not explained. Three old quests were done the moment a job started, and none said what the goods are for.
-- WHAT:
--   hr_quests, hr_quest_pays   the whole catalogue again (src/data/quests.js; tests/quests.mjs Q-1): fish, mine and craft change, cook, eat and skill are new
--     ord puts the Work quests after the hunt's: 3592 gives a late recruit its missed gear with the first open quest by ord, and Work left alone must not hold it back
--   hr_quest_fact              one fact more, 'worked': the account has p_n XP in Work skill p_arg, or in any one skill. Every other line is 3592's
-- NOTHING ELSE: the claim, the view, the grants, account_quests and who has quests stay 3592's.
-- PAID ONCE: fish, mine and craft keep their ids, and account_quests is keyed by account and quest, so an account paid for the old one is never paid for the new.
--   One that only started an old one goes on with the new: the XP it already earned counts.
-- WHAT A PLAYER CAN FORGE: nothing. company_trade_xp is written by the server alone. The rewards approved by the owner on 2026-12-30 add about 520 gp of goods an account, once in its life.
-- COST: 'worked' reads at most one row a skill by the primary key, as 'trade' does.
-- REVERSIBLE: 3592's catalogue and hr_quest_fact again, after this catalogue is emptied. Keep account_quests.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
begin
  if to_regclass('public.hr_quests') is null or to_regclass('public.hr_quest_pays') is null or to_regclass('public.account_quests') is null
     or to_regprocedure('public.hr_quest_fact(uuid,text,text,integer,integer)') is null or to_regprocedure('public.hr_quest_claim(integer,text)') is null then
    raise exception '3642 PRECONDITION: 3592-account-quests.sql first'; end if;
end $mig$;

-- ── §1 THE FACT ──
create or replace function public.hr_quest_fact(p_user uuid, p_fact text, p_arg text, p_n int, p_level int)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- QUESTS (3592-account-quests.sql; 'worked': 3642-work-quests.sql): each from the server's own rows; an unknown fact is never done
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
    -- the goods are made: a skill's XP is written when they are, never when a job starts; no p_arg: any skill
    when 'worked' then exists (select 1 from public.company_trade_xp x where x.user_id = p_user and (p_arg is null or x.trade_id = p_arg) and x.xp >= p_n)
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

-- ── §2 THE CATALOGUE (src/data/quests.js) ──
alter table public.hr_quests drop constraint if exists hr_quests_fact_check;
alter table public.hr_quests add constraint hr_quests_fact_check check (fact in ('cellar', 'hunted', 'talents', 'task', 'trade', 'worked', 'planted', 'level', 'tower', 'house', 'returned', 'again',
                                          'bought', 'bar', 'risk', 'burned', 'loadout', 'blessed', 'chest', 'temper', 'market', 'imbue', 'friend', 'clan', 'rare'));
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
  ('wickstead', 21, 12, 'hunted', 'wickstead', 1),
  ('training', 22, 13, 'level', null, 13),
  ('loadout', 23, 13, 'loadout', null, 1),
  ('house', 24, 14, 'house', null, 1),
  ('temper', 25, 15, 'temper', null, 1),
  ('market', 26, 15, 'market', null, 1),
  ('mosslight', 27, 16, 'hunted', 'mosslight_glade', 1),
  ('imbue', 28, 16, 'imbue', null, 1),
  ('maze', 29, 18, 'hunted', 'quickthorn_maze', 1),
  ('fish', 30, 6, 'worked', 'fishing', 170),
  ('cook', 31, 6, 'worked', 'cooking', 170),
  ('eat', 32, 6, 'again', 'cook', 1),
  ('mine', 33, 8, 'worked', 'mining', 500),
  ('craft', 34, 10, 'worked', 'runecutting', 500),
  ('skill', 35, 10, 'worked', null, 12418),
  ('friend', 36, 6, 'friend', null, 1),
  ('clan', 37, 15, 'clan', null, 1);
insert into public.hr_quest_pays (quest_id, who, set_id, item_id, qty) values
  ('mill_cellar', 'each', 'tank', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'dual_axes', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'club', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'mage', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'ranger', 'leather_gloves', 1),
  ('mill_cellar', 'each', 'javelin', 'leather_gloves', 1),
  ('mill_cellar', 'each', 'scythe', 'bronze_gauntlets', 1),
  ('mill_cellar', 'each', 'grimoire', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'spirit_blades', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'healer', 'apprentice_gloves', 1),
  ('mill_cellar', 'each', 'tank', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'dual_axes', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'club', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'mage', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'ranger', 'leather_belt', 1),
  ('mill_cellar', 'each', 'javelin', 'leather_belt', 1),
  ('mill_cellar', 'each', 'scythe', 'bronze_belt', 1),
  ('mill_cellar', 'each', 'grimoire', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'spirit_blades', 'apprentice_belt', 1),
  ('mill_cellar', 'each', 'healer', 'apprentice_belt', 1),
  ('bar', 'each', 'tank', 'bronze_boots', 1),
  ('bar', 'each', 'dual_axes', 'bronze_boots', 1),
  ('bar', 'each', 'club', 'bronze_boots', 1),
  ('bar', 'each', 'mage', 'apprentice_boots', 1),
  ('bar', 'each', 'ranger', 'leather_boots', 1),
  ('bar', 'each', 'javelin', 'leather_boots', 1),
  ('bar', 'each', 'scythe', 'bronze_boots', 1),
  ('bar', 'each', 'grimoire', 'apprentice_boots', 1),
  ('bar', 'each', 'spirit_blades', 'apprentice_boots', 1),
  ('bar', 'each', 'healer', 'apprentice_boots', 1),
  ('sewer', 'each', '', 'traveler_cape', 1),
  ('talents', 'each', '', 'copper_ring', 1),
  ('task', 'each', 'tank', 'bronze_platebody_fine', 1),
  ('task', 'each', 'dual_axes', 'bronze_platebody_fine', 1),
  ('task', 'each', 'club', 'bronze_platebody_fine', 1),
  ('task', 'each', 'mage', 'apprentice_body_fine', 1),
  ('task', 'each', 'ranger', 'leather_body_fine', 1),
  ('task', 'each', 'javelin', 'leather_body_fine', 1),
  ('task', 'each', 'scythe', 'bronze_platebody_fine', 1),
  ('task', 'each', 'grimoire', 'apprentice_body_fine', 1),
  ('task', 'each', 'spirit_blades', 'apprentice_body_fine', 1),
  ('task', 'each', 'healer', 'apprentice_body_fine', 1),
  ('meal', 'each', '', 'hunter_necklace', 1),
  ('gear', 'lead', '', 'turnip_juice', 40),
  ('again', 'lead', '', 'cooked_shrimp', 100),
  ('rare', 'each', '', 'copper_ring', 1),
  ('bestiary', 'lead', '', 'cooked_shrimp', 40),
  ('havora', 'lead', '', 'turnip_juice', 60),
  ('hearth', 'lead', '', 'big_bones', 50),
  ('fish', 'lead', '', 'turnip_juice', 40),
  ('cook', 'lead', '', 'turnip_juice', 60),
  ('eat', 'lead', '', 'cooked_shrimp', 200),
  ('mine', 'lead', '', 'rune_essence', 100),
  ('mine', 'lead', '', 'bones', 10),
  ('craft', 'each', 'tank', 'iron_boots', 1),
  ('craft', 'each', 'dual_axes', 'iron_boots', 1),
  ('craft', 'each', 'club', 'iron_boots', 1),
  ('craft', 'each', 'mage', 'adept_boots', 1),
  ('craft', 'each', 'ranger', 'studded_boots', 1),
  ('craft', 'each', 'javelin', 'studded_boots', 1),
  ('craft', 'each', 'scythe', 'iron_boots', 1),
  ('craft', 'each', 'grimoire', 'adept_boots', 1),
  ('craft', 'each', 'spirit_blades', 'adept_boots', 1),
  ('craft', 'each', 'healer', 'adept_boots', 1),
  ('skill', 'lead', '', 'marking_brush', 1),
  ('thicket', 'each', '', 'graypelt_cloak', 1),
  ('farm', 'lead', '', 'turnip_seed', 12),
  ('iron', 'pick', 'tank', 'iron_sword', 1),
  ('iron', 'pick', 'dual_axes', 'iron_hatchets', 1),
  ('iron', 'pick', 'club', 'iron_warhammer', 1),
  ('iron', 'pick', 'mage', 'oak_wand', 1),
  ('iron', 'pick', 'ranger', 'longbow', 1),
  ('iron', 'pick', 'healer', 'oak_staff', 1),
  ('iron', 'pick', 'javelin', 'iron_javelin', 1),
  ('iron', 'pick', 'scythe', 'iron_scythe', 1),
  ('iron', 'pick', 'grimoire', 'oak_grimoire', 1),
  ('iron', 'pick', 'spirit_blades', 'iron_spirit_blades', 1),
  ('tower', 'lead', '', 'tower_key_bronze', 1),
  ('chest', 'lead', '', 'tower_key_bronze', 1),
  ('risk', 'each', 'tank', 'iron_belt', 1),
  ('risk', 'each', 'dual_axes', 'iron_belt', 1),
  ('risk', 'each', 'club', 'iron_belt', 1),
  ('risk', 'each', 'mage', 'adept_belt', 1),
  ('risk', 'each', 'ranger', 'studded_belt', 1),
  ('risk', 'each', 'javelin', 'studded_belt', 1),
  ('risk', 'each', 'scythe', 'iron_belt', 1),
  ('risk', 'each', 'grimoire', 'adept_belt', 1),
  ('risk', 'each', 'spirit_blades', 'adept_belt', 1),
  ('risk', 'each', 'healer', 'adept_belt', 1),
  ('ratking', 'each', 'tank', 'iron_helm', 1),
  ('ratking', 'each', 'dual_axes', 'iron_helm', 1),
  ('ratking', 'each', 'club', 'iron_helm', 1),
  ('ratking', 'each', 'mage', 'adept_helmet', 1),
  ('ratking', 'each', 'ranger', 'studded_helmet', 1),
  ('ratking', 'each', 'javelin', 'studded_helmet', 1),
  ('ratking', 'each', 'scythe', 'iron_helm', 1),
  ('ratking', 'each', 'grimoire', 'adept_helmet', 1),
  ('ratking', 'each', 'spirit_blades', 'adept_helmet', 1),
  ('ratking', 'each', 'healer', 'adept_helmet', 1),
  ('blessing', 'each', 'tank', 'iron_gauntlets', 1),
  ('blessing', 'each', 'dual_axes', 'iron_gauntlets', 1),
  ('blessing', 'each', 'club', 'iron_gauntlets', 1),
  ('blessing', 'each', 'mage', 'adept_gloves', 1),
  ('blessing', 'each', 'ranger', 'studded_gloves', 1),
  ('blessing', 'each', 'javelin', 'studded_gloves', 1),
  ('blessing', 'each', 'scythe', 'iron_gauntlets', 1),
  ('blessing', 'each', 'grimoire', 'adept_gloves', 1),
  ('blessing', 'each', 'spirit_blades', 'adept_gloves', 1),
  ('blessing', 'each', 'healer', 'adept_gloves', 1),
  ('wickstead', 'each', 'tank', 'iron_platelegs', 1),
  ('wickstead', 'each', 'dual_axes', 'iron_platelegs', 1),
  ('wickstead', 'each', 'club', 'iron_platelegs', 1),
  ('wickstead', 'each', 'mage', 'adept_pants', 1),
  ('wickstead', 'each', 'ranger', 'studded_pants', 1),
  ('wickstead', 'each', 'javelin', 'studded_pants', 1),
  ('wickstead', 'each', 'scythe', 'iron_platelegs', 1),
  ('wickstead', 'each', 'grimoire', 'adept_pants', 1),
  ('wickstead', 'each', 'spirit_blades', 'adept_pants', 1),
  ('wickstead', 'each', 'healer', 'adept_pants', 1),
  ('training', 'lead', 'tank', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'dual_axes', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'club', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'scythe', 'training_sword_12h_bound', 1),
  ('training', 'lead', 'ranger', 'training_bow_12h_bound', 1),
  ('training', 'lead', 'javelin', 'training_bow_12h_bound', 1),
  ('training', 'lead', 'mage', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'healer', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'grimoire', 'training_wand_12h_bound', 1),
  ('training', 'lead', 'spirit_blades', 'training_wand_12h_bound', 1),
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
  if v_bad is not null then raise exception '3642: no such item: %', v_bad; end if;
  select string_agg(q.quest_id || ' ' || s.set_id, ', ') into v_bad
    from (select distinct p.quest_id from public.hr_quest_pays p where p.set_id <> '') q
   cross join (select distinct k.set_id from public.hr_start_kit_lines k where k.kit = 'practice') s
   where not exists (select 1 from public.hr_quest_pays p where p.quest_id = q.quest_id and p.set_id = s.set_id);
  if v_bad is not null then raise exception '3642: a starting set is paid nothing: %', v_bad; end if;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
--   (a) the fact is still no client's to call
--   (b) one XP short refuses and pays nothing; the XP reached pays once, and the same press again pays nothing
--   (c) one skill's XP finishes no other skill's quest, and two half-trained skills are not one
--   (d) an account paid for the old Made by Hand is not paid for the new one
--   (e) no Work quest stands before a quest of the hunt, so none holds back a late recruit's gear
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003642001';
  v jsonb; v_role text; v_n int; v_try text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_quest_fact(uuid,text,text,integer,integer)', 'execute') then raise exception '3642 §3(a): % can execute the fact', v_role; end if;
  end loop;
  if exists (select 1 from public.hr_quests w join public.hr_quests h on h.ord > w.ord and h.quest_id not in ('fish', 'cook', 'eat', 'mine', 'craft', 'skill', 'friend', 'clan')
              where w.quest_id in ('fish', 'cook', 'eat', 'mine', 'craft', 'skill')) then raise exception '3642 §3(e): a Work quest holds back a recruit''s gear'; end if;
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3642 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3642 §3: hr_create_character refused: %', v->>'error'; end if;
    -- the claim's Level gate is 3592's: these six stand at Level 1 for the probe
    update public.hr_quests set level = 1 where quest_id in ('fish', 'cook', 'eat', 'mine', 'craft', 'skill');
    -- (b)
    insert into public.company_trade_xp (user_id, trade_id, xp) values (c_u, 'fishing', 169);
    if public.hr_quest_claim(0, 'fish')->>'error' is distinct from 'quest_unfinished' then raise exception '3642 §3(b): paid one XP short'; end if;
    update public.company_trade_xp set xp = 170 where user_id = c_u and trade_id = 'fishing';
    foreach v_try in array array['the claim', 'the same press again'] loop
      v := public.hr_quest_claim(0, 'fish');
      select count(*) into v_n from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:fish' and l.item_id = 'turnip_juice' and l.qty = 40;
      if coalesce(v->>'ok', '') <> 'true' or v_n <> 1 then raise exception '3642 §3(b): %: % rows, %', v_try, v_n, v->>'error'; end if;
    end loop;
    -- (c)
    if public.hr_quest_claim(0, 'cook')->>'error' is distinct from 'quest_unfinished' then raise exception '3642 §3(c): Fishing cooked a meal'; end if;
    if public.hr_quest_claim(0, 'eat')->>'error' is distinct from 'quest_unfinished' then raise exception '3642 §3(c): a hunt before the meal'; end if;
    update public.company_trade_xp set xp = 12417 where user_id = c_u and trade_id = 'fishing';
    insert into public.company_trade_xp (user_id, trade_id, xp) values (c_u, 'mining', 12417);
    if public.hr_quest_claim(0, 'skill')->>'error' is distinct from 'quest_unfinished' then raise exception '3642 §3(c): two skills count as one'; end if;
    update public.company_trade_xp set xp = 12418 where user_id = c_u and trade_id = 'mining';
    if coalesce(public.hr_quest_claim(0, 'skill')->>'ok', '') <> 'true' then raise exception '3642 §3(c): Level 11 in one skill pays nothing'; end if;
    -- (d)
    insert into public.account_quests (user_id, quest_id, slot, paid) values (c_u, 'craft', 0, '{0}');
    insert into public.company_trade_xp (user_id, trade_id, xp) values (c_u, 'runecutting', 5000);
    v := public.hr_quest_claim(0, 'craft');
    if coalesce(v->>'replayed', '') <> 'true' or exists (select 1 from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:craft') then raise exception '3642 §3(d): paid for the old quest and the new'; end if;
    raise exception using errcode = 'HR642', message = '3642 complete - rolling back';
  exception when sqlstate 'HR642' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.hr_quests where quest_id = 'skill' and level = 1) then raise exception '3642 §3: LEAKED a probe row'; end if;
  raise notice '3642-work-quests: goods made finish a Work quest, a job started does not, each paid once; all green';
end $chk$;
