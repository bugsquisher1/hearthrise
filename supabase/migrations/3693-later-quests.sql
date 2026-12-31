-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3693-later-quests.sql — TWELVE QUESTS FROM LEVEL 20 TO 85
--
-- STATUS: supabase/migration-notes/3693-later-quests.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3642-work-quests.sql, whose catalogue and hr_quest_fact it writes again whole, and 3692-quests-for-all.sql, whose view and claim read them; no file between
--   writes either. EDGE: none. CLIENT: after this file.
-- MONEY SURFACE: gear, keys and salts into the account that earned them, through 3692's own claim. No gold moves. Needs the owner's yes and the Security read before it is applied.
--
-- WHY (live, 2026-12-30): the quests ended at Level 18, and six of the twelve accounts that had stopped stood at Level 16 to 19.
-- WHAT:
--   hr_quests, hr_quest_pays   the whole catalogue again (src/data/quests.js; tests/quests.mjs Q-1): twelve new after The Maze, every older row as it was
--     ord puts them before Work, Friend and Clan: a hero recruited late is paid what it missed with the first open quest by ord, and that must be one the party can finish
--   hr_quest_fact              one fact more, 'felled': a hero of the account has beaten creature p_arg p_n times. Every other line is 3642's
-- NOTHING ELSE: the claim, the view, the grants and account_quests stay as they are.
-- ALREADY DONE COUNTS, as 3692 has it: an account that beat a boss long ago claims at once, once in its life.
-- WHAT A PLAYER CAN FORGE: nothing. player_progress is written by the server's settle alone. What the twelve pay an account in its whole life, at full item value: tests/quests.mjs Q-43.
-- COST: 'felled' reads one row a hero by the primary key, and only for quests that are open at the account's Level.
-- REVERSIBLE: 3642's catalogue and hr_quest_fact again, after this catalogue is emptied. Keep account_quests.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
begin
  if to_regclass('public.hr_quests') is null or to_regclass('public.player_progress') is null or to_regprocedure('public.hr_quests_start(uuid)') is null
     or to_regprocedure('public.hr_quest_fact(uuid,text,text,integer,integer)') is null then
    raise exception '3693 PRECONDITION: 3592-account-quests.sql, 3642-work-quests.sql and 3692-quests-for-all.sql first'; end if;
end $mig$;

-- ── §1 THE FACT ──
create or replace function public.hr_quest_fact(p_user uuid, p_fact text, p_arg text, p_n int, p_level int)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- QUESTS (3592-account-quests.sql; 'worked': 3642-work-quests.sql; 'felled': 3693-later-quests.sql): each from the server's own rows; an unknown fact is never done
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
    -- one hero of the account has beaten p_arg p_n times: the kills its hunts were paid for, a hero at a time by the primary key
    when 'felled' then exists (select 1 from public.player_state ps join public.player_progress g on g.user_id = ps.user_id and g.slot = ps.slot and g.kind = 'stat' and g.period_key = '' and g.key = 'ev:kill_monster:' || p_arg
                                where ps.user_id = p_user and g.value >= p_n)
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
                                          'bought', 'bar', 'risk', 'burned', 'loadout', 'blessed', 'chest', 'temper', 'market', 'imbue', 'friend', 'clan', 'rare', 'felled'));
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
  ('floors', 30, 20, 'tower', null, 10),
  ('yew', 31, 22, 'felled', 'sir_yew', 1),
  ('brill', 32, 24, 'felled', 'sergeant_brill', 1),
  ('coppercap', 33, 32, 'felled', 'chief_coppercap', 1),
  ('furnace', 34, 36, 'felled', 'the_old_furnace', 1),
  ('ford', 35, 40, 'felled', 'bannerman', 1),
  ('coldwell', 36, 45, 'felled', 'coldwell', 1),
  ('slake', 37, 50, 'felled', 'color_sergeant', 1),
  ('hask', 38, 55, 'felled', 'captain_hask', 1),
  ('hobb', 39, 62, 'felled', 'foreman_hobb', 1),
  ('provost', 40, 70, 'felled', 'provost', 1),
  ('gatekeeper', 41, 85, 'felled', 'gatekeeper', 1),
  ('fish', 42, 6, 'worked', 'fishing', 170),
  ('cook', 43, 6, 'worked', 'cooking', 170),
  ('eat', 44, 6, 'again', 'cook', 1),
  ('mine', 45, 8, 'worked', 'mining', 500),
  ('craft', 46, 10, 'worked', 'runecutting', 500),
  ('skill', 47, 10, 'worked', null, 12418),
  ('friend', 48, 6, 'friend', null, 1),
  ('clan', 49, 15, 'clan', null, 1);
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
  ('floors', 'lead', '', 'tower_key_silver', 1),
  ('yew', 'each', '', 'houndskin_cloak', 1),
  ('brill', 'lead', '', 'temper_salts', 20),
  ('coppercap', 'pick', 'tank', 'steel_sword_true', 1),
  ('coppercap', 'pick', 'dual_axes', 'steel_hatchets_true', 1),
  ('coppercap', 'pick', 'club', 'steel_warhammer_true', 1),
  ('coppercap', 'pick', 'mage', 'willow_wand_true', 1),
  ('coppercap', 'pick', 'ranger', 'willow_longbow_true', 1),
  ('coppercap', 'pick', 'healer', 'willow_staff_true', 1),
  ('coppercap', 'pick', 'javelin', 'steel_javelin_true', 1),
  ('coppercap', 'pick', 'scythe', 'steel_scythe_true', 1),
  ('coppercap', 'pick', 'grimoire', 'willow_grimoire_true', 1),
  ('coppercap', 'pick', 'spirit_blades', 'steel_spirit_blades_true', 1),
  ('furnace', 'each', 'tank', 'steel_gauntlets_fine', 1),
  ('furnace', 'each', 'dual_axes', 'steel_gauntlets_fine', 1),
  ('furnace', 'each', 'club', 'steel_gauntlets_fine', 1),
  ('furnace', 'each', 'mage', 'scholar_gloves_fine', 1),
  ('furnace', 'each', 'ranger', 'boarhide_gloves_fine', 1),
  ('furnace', 'each', 'javelin', 'boarhide_gloves_fine', 1),
  ('furnace', 'each', 'scythe', 'steel_gauntlets_fine', 1),
  ('furnace', 'each', 'grimoire', 'scholar_gloves_fine', 1),
  ('furnace', 'each', 'spirit_blades', 'scholar_gloves_fine', 1),
  ('furnace', 'each', 'healer', 'scholar_gloves_fine', 1),
  ('ford', 'lead', '', 'tower_key_silver', 2),
  ('coldwell', 'lead', '', 'fine_temper_salts', 20),
  ('slake', 'pick', 'tank', 'mithril_sword_true', 1),
  ('slake', 'pick', 'dual_axes', 'mithril_hatchets_true', 1),
  ('slake', 'pick', 'club', 'mithril_warhammer_true', 1),
  ('slake', 'pick', 'mage', 'maple_wand_true', 1),
  ('slake', 'pick', 'ranger', 'maple_bow_true', 1),
  ('slake', 'pick', 'healer', 'maple_staff_true', 1),
  ('slake', 'pick', 'javelin', 'mithril_javelin_true', 1),
  ('slake', 'pick', 'scythe', 'mithril_scythe_true', 1),
  ('slake', 'pick', 'grimoire', 'maple_grimoire_true', 1),
  ('slake', 'pick', 'spirit_blades', 'mithril_spirit_blades_true', 1),
  ('hask', 'each', 'tank', 'mithril_belt_fine', 1),
  ('hask', 'each', 'dual_axes', 'mithril_belt_fine', 1),
  ('hask', 'each', 'club', 'mithril_belt_fine', 1),
  ('hask', 'each', 'mage', 'warlock_belt_fine', 1),
  ('hask', 'each', 'ranger', 'snakeskin_belt_fine', 1),
  ('hask', 'each', 'javelin', 'snakeskin_belt_fine', 1),
  ('hask', 'each', 'scythe', 'mithril_belt_fine', 1),
  ('hask', 'each', 'grimoire', 'warlock_belt_fine', 1),
  ('hask', 'each', 'spirit_blades', 'warlock_belt_fine', 1),
  ('hask', 'each', 'healer', 'warlock_belt_fine', 1),
  ('hobb', 'lead', '', 'tower_key_gold', 1),
  ('provost', 'pick', 'tank', 'rune_sword_true', 1),
  ('provost', 'pick', 'dual_axes', 'rune_hatchets_true', 1),
  ('provost', 'pick', 'club', 'rune_warhammer_true', 1),
  ('provost', 'pick', 'mage', 'yew_wand_true', 1),
  ('provost', 'pick', 'ranger', 'yew_bow_true', 1),
  ('provost', 'pick', 'healer', 'yew_staff_true', 1),
  ('provost', 'pick', 'javelin', 'rune_javelin_true', 1),
  ('provost', 'pick', 'scythe', 'rune_scythe_true', 1),
  ('provost', 'pick', 'grimoire', 'yew_grimoire_true', 1),
  ('provost', 'pick', 'spirit_blades', 'rune_spirit_blades_true', 1),
  ('gatekeeper', 'lead', '', 'tower_key_gold', 2),
  ('friend', 'lead', '', 'temper_salts', 10),
  ('clan', 'lead', '', 'tower_key_bronze', 1);
do $mig$
declare v_bad text;
begin
  select string_agg(distinct p.item_id, ', ') into v_bad from public.hr_quest_pays p where not exists (select 1 from public.hr_items i where i.item_id = p.item_id);
  if v_bad is not null then raise exception '3693: no such item: %', v_bad; end if;
  select string_agg(q.quest_id || ' ' || s.set_id, ', ') into v_bad
    from (select distinct p.quest_id from public.hr_quest_pays p where p.set_id <> '') q
   cross join (select distinct k.set_id from public.hr_start_kit_lines k where k.kit = 'practice') s
   where not exists (select 1 from public.hr_quest_pays p where p.quest_id = q.quest_id and p.set_id = s.set_id);
  if v_bad is not null then raise exception '3693: a starting set is paid nothing: %', v_bad; end if;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
--   (a) the fact is still no client's to call
--   (b) another creature's kills pay nothing; the boss beaten pays once, and the same press again pays nothing
--   (c) a weapon that is one of several goes to the hero that claims, one weapon only
--   (d) under its Level a quest is refused though the boss is beaten
--   (e) nothing here pays gold, and no quest of the hunt stands behind a Work quest or one that needs another player
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000003693001';
  v jsonb; v_role text; v_n int; v_try text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_quest_fact(uuid,text,text,integer,integer)', 'execute') then raise exception '3693 §3(a): % can execute the fact', v_role; end if;
  end loop;
  if exists (select 1 from public.hr_quests w join public.hr_quests h on h.ord > w.ord and h.quest_id not in ('fish', 'cook', 'eat', 'mine', 'craft', 'skill', 'friend', 'clan')
              where w.quest_id in ('fish', 'cook', 'eat', 'mine', 'craft', 'skill', 'friend', 'clan')) then raise exception '3693 §3(e): a quest of the hunt waits behind Work or another player'; end if;
  begin
    insert into auth.users (id) values (c_u);
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3693 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '3693 §3: hr_create_character refused: %', v->>'error'; end if;
    -- (d)
    insert into public.player_progress (user_id, slot, kind, key, value) values (c_u, 0, 'stat', 'ev:kill_monster:sergeant_brill', 1), (c_u, 0, 'stat', 'ev:kill_monster:chief_coppercap', 0);
    if public.hr_quest_claim(0, 'brill')->>'error' is distinct from 'quest_level' then raise exception '3693 §3(d): paid under its Level'; end if;
    -- the claim's Level gate is 3692's: these two stand at Level 1 for the probe
    update public.hr_quests set level = 1 where quest_id in ('brill', 'coppercap');
    -- (b)
    if public.hr_quest_claim(0, 'coppercap')->>'error' is distinct from 'quest_unfinished' then raise exception '3693 §3(b): another creature''s kill finished it'; end if;
    foreach v_try in array array['the claim', 'the same press again'] loop
      v := public.hr_quest_claim(0, 'brill');
      select count(*) into v_n from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:brill' and l.item_id = 'temper_salts' and l.qty = 20;
      if coalesce(v->>'ok', '') <> 'true' or v_n <> 1 then raise exception '3693 §3(b): %: % rows, %', v_try, v_n, v->>'error'; end if;
    end loop;
    -- (c)
    update public.player_progress set value = 1 where user_id = c_u and key = 'ev:kill_monster:chief_coppercap';
    v := public.hr_quest_claim(0, 'coppercap');
    select count(*) into v_n from public.player_ledger l where l.user_id = c_u and l.intent = 'quest_pay:coppercap' and l.qty = 1 and l.item_id like '%\_true';
    if coalesce(v->>'ok', '') <> 'true' or v_n <> 1 then raise exception '3693 §3(c): % weapons, %', v_n, v->>'error'; end if;
    if exists (select 1 from public.player_ledger l where l.user_id = c_u and l.intent like 'quest\_pay:%' and l.gold <> 0) then raise exception '3693 §3(e): a quest paid gold'; end if;
    raise exception using errcode = 'HR693', message = '3693 complete - rolling back';
  exception when sqlstate 'HR693' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.hr_quests where quest_id = 'brill' and level = 1) then raise exception '3693 §3: LEAKED a probe row'; end if;
  raise notice '3693-later-quests: a boss beaten finishes its quest, paid once, no gold; all green';
end $chk$;
