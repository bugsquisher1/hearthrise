-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/4032-account-gold-reserve.sql — ONE GOLD RESERVE FOR THE ACCOUNT
--
-- STATUS: supabase/migration-notes/4032-account-gold-reserve.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md, by this file's name.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. Gold is the account's, and the Gold Reserve (the gold supplies bought during a hunt never touch) was each hero's own, once a loadout: four boxes for one purse.
--   Tyler, 2026-12-31: "gold reserve should just be a single box since it's only one account".
-- HOW. company_plans.gold_floor, null for the default (hr_hunt_limit gold_floor_default). The three readers read it in place of a set's own option: hr_hunt_supply_of (the
--   one formula of the settle, the engine's read and the boss call), hr_hunt_settings_view and hr_hunt_preset_project (what the page shows). No set holds it any more.
-- THE PRESS: hr_company_line_set takes one line more, 'gold_reserve', a whole number of gold within the option's own limits. A page opened before the release still sends
--   the option through hr_action_set_options: it is checked as before and sets the account's.
--   Beside a bar (`slots`) it is a loadout's Save with the number that page last read, and sets nothing: it would undo a reserve set since.
-- FUNCTIONS STATED WHOLE (the rule from 4000 on), never a find and replace on the installed text.
-- A HERO OUT HUNTING plays the reserve that stood until its seed horizon (1005-lever-horizon.sql: a hold), every open hunt of the account, page open or closed.
-- LOCKS: the account's own company_plans row, and new hold rows. No hero, session or instance row is locked: a press that waited on a second hero could be in a ring with
--   its party's settle (4031-account-item-rules.sql LOCKS; tests/gold-reserve-race.mjs). hunt_setup_holds has no foreign key.
-- THE MILL CELLAR takes a press from its last save, unsaved fight included, as its bar does (3022): Levels 1 to 8, the hero's own gold, accepted in the security read.
-- THE MERGE, once: the highest reserve among the loadouts the account's heroes use now, in town or in an open hunt (one that never set it counts as the default), then the option leaves every set.
-- TWO PLAYERS, ONE PARTY: each hero's bill reads its own account's reserve, as before.
-- WHAT A CLIENT CAN DO WITH IT: nothing it could not do with one call a hero. No gold, item or XP moves; no other account is read or written.
-- EDGE: none (the engine takes the figure from hr_hunt_member_read). CLIENT: this file first. REVERSIBLE: put the three readers' lines and the two verbs back; the merge is not undone.
-- ════════════════════════════════════════════════════════════════════════

alter table public.company_plans add column if not exists gold_floor bigint;
alter table public.company_plans drop constraint if exists company_plans_gold_floor_ck;
alter table public.company_plans add constraint company_plans_gold_floor_ck check (gold_floor is null or gold_floor >= 0);
comment on column public.company_plans.gold_floor is '4032-account-gold-reserve.sql: the gold a hunt''s store purchases never touch, for every hero of the account. Null: hr_hunt_limit(gold_floor_default). Written by hr_gold_reserve_put.';

create or replace function public.hr_gold_reserve_put(p_user uuid, p_value bigint)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- GOLD-RESERVE (4032-account-gold-reserve.sql): the account's reserve (null: the default). Every open hunt keeps the setup it has until its seed horizon first
-- (hr_hunt_setup_hold_put's row, with no hero waited on). The Mill Cellar takes a lever at once, as its bar does (3022).
begin
  if p_value is not distinct from (select c.gold_floor from public.company_plans c where c.user_id = p_user) then return; end if;
  -- the account's own holds no window can start under any more, never waiting for one that is in use
  delete from public.hunt_setup_holds h where (h.session_id, h.until) in
    (select o.session_id, o.until from public.hunt_setup_holds o join public.hunt_sessions x on x.id = o.session_id
      where x.user_id = p_user and (x.ended_at is not null or o.until < x.settled_to) for update of o skip locked);
  insert into public.hunt_setup_holds (session_id, until, setup)
    select s.id, greatest(public.hr_hunt_seed_horizon(s.id), (select max(h.until) from public.hunt_setup_holds h where h.session_id = s.id)),
           public.hr_hunt_setup_live(s.user_id, s.slot, s.preset, s.hunt_id) || jsonb_build_object('talents', public.hr_talents_live_of(s.user_id, s.slot))
      from public.hunt_sessions s where s.user_id = p_user and s.ended_at is null and s.hunt_id <> 'mill_cellar'
    on conflict (session_id, until) do nothing;
  insert into public.company_plans as c (user_id, gold_floor, updated_at) values (p_user, p_value, now())
    on conflict (user_id) do update set gold_floor = excluded.gold_floor, updated_at = now();
end $fn$;
do $mig$
declare v_role text;
begin
  revoke all on function public.hr_gold_reserve_put(uuid, bigint) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_gold_reserve_put(uuid, bigint) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §2 THE MERGE, once, BEFORE the readers move: an open hunt's hold must record the number it plays now, which only the old readers know (security read F1).
-- A loadout in use is the hero's own and the one its open hunt is on (F2). The option leaves the sets last, so a second apply finds none. ──
do $mig$
declare v_x record; v_n int := 0;
begin
  for v_x in
    select u.user_id, (select max(coalesce((a.options->>'gold_floor')::bigint, public.hr_hunt_limit('gold_floor_default')::bigint, 0))
                         from public.player_state ps left join public.player_action_sets a
                           on a.user_id = ps.user_id and a.slot = ps.slot and a.preset in (public.hr_hunt_active_set(ps.user_id, ps.slot),
                             (select h.preset from public.hunt_sessions h where h.user_id = ps.user_id and h.slot = ps.slot and h.ended_at is null))
                        where ps.user_id = u.user_id) as keep
      from (select distinct a.user_id from public.player_action_sets a where a.options ? 'gold_floor') u
     where not exists (select 1 from public.company_plans c where c.user_id = u.user_id and c.gold_floor is not null)
     order by 1 loop
    if v_x.keep is not null then perform public.hr_gold_reserve_put(v_x.user_id, v_x.keep); v_n := v_n + 1; end if;
  end loop;
  update public.player_action_sets set options = options - 'gold_floor' where options ? 'gold_floor';
  raise notice '4032: % accounts keep one reserve', v_n;
end $mig$;

-- ── §3 THE READERS AND THE TWO VERBS, whole: each is the text installed before this file with the lines marked GOLD-RESERVE changed (and hr_company_line_set's
-- `is not true`, so a null line is refused, whatever its value). A body that is neither that text nor this one was changed by a file this one never read: re-derive ──
do $mig$
declare v_f record; v_md5 text;
begin
  for v_f in select * from (values
    ('public.hr_hunt_supply_of(uuid,integer,integer)', '2b4f22e5717a828da1f9b65069177983', 'a3326a93d42a897e2de0c9e8b2398ee6'),
    ('public.hr_hunt_settings_view(uuid,integer)', 'd0ea56c391333192b2129a731c75ab06', 'c06123f82a76c17706ea667d8f5b6a19'),
    ('public.hr_hunt_preset_project(uuid,integer,integer)', 'c2e31e0c4d0fd74e8ed3f75694e500bd', '92afcd537949f9603ffac93abcb4663b'),
    ('public.hr_action_set_options(integer,integer,jsonb,uuid)', '52b9b351ae4b9baa0d7fc7b9f3e268df', '1467d7871858536c7db16f89cec60912'),
    ('public.hr_company_line_set(text,text,uuid)', '9d1287355ce60c9a01d0c785f339f5bf', '35661c973850160be227a3b5313f04c2')) q(sig, base, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_f.sig::regprocedure;
    if v_md5 not in (v_f.base, v_f.own) then raise exception '4032 BASE: % is not the text this file was written from; re-derive', v_f.sig; end if;
  end loop;
end $mig$;

CREATE OR REPLACE FUNCTION public.hr_hunt_supply_of(p_user uuid, p_slot integer, p_preset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select jsonb_build_object(
    'supply_source', coalesce(a.options->>'supply_source', 'mine'),
    'on_empty', coalesce(a.options->>'on_empty', 'switch'),
    -- GOLD-RESERVE (4032-account-gold-reserve.sql): the account's
    'gold_floor', coalesce((select cp.gold_floor from public.company_plans cp where cp.user_id = p_user), public.hr_hunt_limit('gold_floor_default')::bigint, 0))
    from (select 1) one
    left join public.player_action_sets a on a.user_id = p_user and a.slot = p_slot and a.preset = p_preset
  ) as hr_q(v) limit 1);
end
$function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_settings_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  s       public.hunt_sessions%rowtype;
  a       public.player_action_sets%rowtype;
  i       public.hunt_instances%rowtype;
  v_shape public.hr_hunt_world_shape%rowtype;
  v_preset int;
  v_opt   jsonb;
  v_wj    jsonb;
  v_uf    jsonb;
  v_me    jsonb;
  v_unit  jsonb := '{}'::jsonb;
  v_role  text;
  v_disc  text;
  v_list  jsonb := '[]'::jsonb;
  v_slots jsonb := '[]'::jsonb;
  v_e     jsonb;
  v_presets jsonb;
  v_eff   jsonb := '{}'::jsonb;
  v_o     record;
  v_val   jsonb;
  v_ab    public.hr_hunt_abilities%rowtype;
  v_n     bigint;
  v_own   boolean;
  v_on    boolean;
  v_rune  text;
  v_store text;    -- THE RUNE LADDER (2027-03-08-rune-ladder-slots.sql): the state of the store rune the slot names
  v_can   boolean;
  v_rs    jsonb;   -- RUNE-SUPPLY (2027-03-24-rune-supply.sql): the slot's rune supply (hr_hunt_rune_supply)
  v_rdef  jsonb;   -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): the engine's pick for an option the hero never set
  v_party text[];
  v_share jsonb;   -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): in town, this hero's share of Storage (hr_hunt_draw_share)
  v_twin  text;    -- OWN-VERSION (1670-own-version-first.sql): the hero's own version of the store food or drink a slot names (hr_hunt_basic_supplies.partner)
  v_bag   jsonb;   -- OWN-VERSION (1670-own-version-first.sql): the open hunt's bag, item -> left, read once for the whole bar
begin
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null
   order by h.entered_at desc limit 1;
  -- SPELL-ROLES (2027-01-13-spell-roles.sql): the abilities the bar may hold are the worn set's ROLE KEY's discipline
  -- (hr_hunt_weapon_roles.discipline over hr_hunt_weapon_of: the weapon and the shield beside it), never the role's;
  -- the role default slots are kept to that discipline (as the engine's heroSlots keeps them); `discipline` is projected.
  -- DENSITY-HOME (2026-11-17-hunt-density-home.sql): no `density` key; the pick per ground is the hunt_density section.
  -- SETS-MODEL (2026-11-15-preset-names.sql): out of a hunt the bar is the hero's CURRENT setup's, not set 0.
  v_preset := coalesce(s.preset, public.hr_hunt_active_set(p_user, p_slot));
  select * into a from public.player_action_sets x where x.user_id = p_user and x.slot = p_slot and x.preset = v_preset;
  v_opt := coalesce(a.options, '{}'::jsonb);
  -- The hunting hero's unit: its role and the settings the engine runs it on.
  if s.id is not null and s.unit_id is not null then
    select * into i from public.hunt_instances where id = s.instance_id;
    select * into v_shape from public.hr_hunt_world_shape where id;
    begin
      v_wj := i.world::jsonb;
    exception when others then
      v_wj := null;
    end;
    if v_wj is not null and jsonb_typeof(v_wj) = 'object' and v_shape.id and jsonb_typeof(v_wj->'u') = 'array'
       and (v_wj->>'v') = v_shape.version::text and (v_wj->>'s') = v_shape.shape::text then
      v_uf := v_shape.fields->'unit';
      select e into v_me from jsonb_array_elements(v_wj->'u') e
       where e->>((v_uf->>'side')::int) = 'hero' and (e->>((v_uf->>'id')::int))::int = s.unit_id limit 1;
      if v_me is not null then
        v_role := v_me->>((v_uf->>'role')::int);
        v_unit := jsonb_build_object('distance', v_me->((v_uf->>'dist')::int), 'chase', v_me->((v_uf->>'chase')::int),
                                     'target_mode', v_me->((v_uf->>'tmode')::int), 'stance', v_me->((v_uf->>'stance')::int));
      end if;
    end if;
  end if;
  -- Not hunting: the role the worn weapon gives (a staff's pick kept when it allows it).
  if v_role is null or v_role = '' then
    select case when v_opt->>'role' = any (w.roles) then v_opt->>'role' else w.roles[1] end into v_role
      from public.hr_hunt_weapon_roles w where w.weapon_type = (select public.hr_hunt_weapon_of(p_user, p_slot));
  end if;
  -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): an option still unset reads what the ENGINE would play (hunt-spawn.js
  -- heroSetup over roles.js defaultSettings: the role's default for this party, hr_hunt_role_default) and the gold to keep
  -- the store bill keeps (gold_floor_default), so the bar is set in town and the browser never keeps its own copy. The
  -- party: in a hunt its instance's open seats; in town the hero's party's seats; else the hero alone.
  v_party := case when s.id is not null
                  then array(select public.hr_hunt_role_of(h.user_id, h.slot) from public.hunt_sessions h
                              where h.instance_id = s.instance_id and h.ended_at is null order by h.user_id, h.slot)
                  else array(select public.hr_hunt_role_of(m.user_id, m.slot) from public.hunt_party_members m
                              where m.party_id = public.hr_hunt_party_of(p_user, p_slot) order by m.seat) end;
  v_rdef := coalesce(public.hr_hunt_role_default(v_role, v_party), '{}'::jsonb)
            || jsonb_build_object('gold_floor', public.hr_hunt_limit('gold_floor_default'));
  for v_o in select o.opt, o.dflt from public.hr_hunt_set_options o order by o.opt loop
    v_val := coalesce(nullif(v_opt->v_o.opt, 'null'::jsonb), v_unit->v_o.opt, v_o.dflt, v_rdef->v_o.opt);
    v_eff := v_eff || jsonb_build_object(v_o.opt, v_val);
  end loop;
  select w.discipline into v_disc from public.hr_hunt_weapon_roles w where w.weapon_type = (select public.hr_hunt_weapon_of(p_user, p_slot));
  -- THE BAR (PREP-BAR-ONE-RULE, 1181-prep-bar-one-rule.sql): placed by the one rule, hr_hunt_place_bar (the stored tablets, the role's
  -- moves on a bar whose ability lane is empty, the start kit's bar on one that holds nothing), with this view's role (the live unit's in
  -- a hunt) and the worn discipline. The Hunt prep builder's read (hr_hunt_preset_project) places its bar by the same call.
  v_list := public.hr_hunt_place_bar(p_user, p_slot, a.slots, v_role, v_disc);
  -- The display fields, THE SERVER'S STRUCK STATE (the browser never counts its own): an ability's
  -- mana and whether it can fire (active, of the discipline, a rune it can cast: RUNE-TRUTH below, or
  -- STORE-BY-SLOT: its slot names the rune's store row and the hero's setting lets the store supply); a food or drink's
  -- count (the open hunt's bag, else the inventory) and why it cannot fire (`why`): a crafted item
  -- with none left is `none_left`, a store item under the hero's "end the hunt" is `store_off`.
  v_on := v_eff->>'supply_source' = 'store' or v_eff->>'on_empty' = 'switch';
  v_share := case when s.id is null then public.hr_hunt_draw_share(p_user, p_slot, v_list) end;
  v_bag := case when s.id is not null then (select coalesce(jsonb_object_agg(b.item_id, b.qty_left), '{}'::jsonb) from public.hunt_bag b where b.session_id = s.id) end;
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
    v_twin := case when v_e->'action'->>'type' = 'consume'
                   then (select q.partner from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') end;
    if v_e->'action'->>'type' = 'ability' then
      select * into v_ab from public.hr_hunt_abilities ab where ab.ability_id = v_e->'action'->>'id';
      -- RUNE-TRUTH (2027-02-21-hunt-carry-in.sql): the rune is read where the engine spends it (abilities.js runeFor), a
      -- hunting hero's hunt bag and never its backpack, in town the backpack Enter packs from; any tier of the spell's
      -- family whose version the hero has unlocked. Held but above its level, the slot says so (`why` rune_level).
      -- RUNE-SUPPLY (2027-03-24-rune-supply.sql, Tyler 2026-11-08): only the runes the slot ticked count, and the store only when the
      -- slot buys on empty (abilities.js runeFor). The slot projects its supply whole, a default slot's too, so the bar reads what the engine runs.
      v_rs := public.hr_hunt_rune_supply(v_e->'action');
      if v_rs is not null then v_e := jsonb_set(v_e, '{action}', (v_e->'action') || jsonb_strip_nulls(jsonb_build_object('own', v_rs->'own', 'onEmpty', v_rs->'onEmpty', 'store', v_rs->'store'))); end if;
      v_rune := case when v_ab.rune is null then 'ready' else public.hr_hunt_rune_state(p_user, p_slot, s.id, v_ab.ability_id, v_rs->'own') end;
      -- THE RUNE LADDER (2027-03-08-rune-ladder-slots.sql): the store rune the slot names, of any tier of the family, asked only when
      -- no carried rune serves (abilities.js runeFor: own first). Named above the hero's level it casts nothing and buys nothing (`why` store_level).
      v_store := case when v_rune <> 'ready' and v_on and v_rs->>'onEmpty' = 'store' and v_e->'action' ? 'store'
                      then public.hr_hunt_rune_store_state(p_user, p_slot, v_ab.ability_id, v_e->'action'->>'store') else 'none' end;
      v_can := coalesce(v_ab.active, false) and v_disc = any (v_ab.disciplines) and (v_rune = 'ready' or v_store = 'ready');
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('mana', v_ab.mana, 'usable', v_can,
        'why', case when v_can is false and v_rune = 'none' and v_rs->>'onEmpty' = 'leave' then 'runes_out'
                    when v_can is false and v_store = 'locked' then 'store_level' when v_can is false and v_rune = 'locked' then 'rune_level' end));
    elsif v_twin is not null then
      -- OWN-VERSION (1670-own-version-first.sql): a store food or drink spends the hero's own version of it first (action-rules.js resolveLine), so the slot counts
      -- that stock (`own`: { item, count }, counted as an own slot's item is) and fires on it with the store off. Kept on a slot switched Off, it is null.
      v_n := case when v_list @> jsonb_build_array(jsonb_build_object('action', jsonb_build_object('id', v_twin), 'enabled', false)) then null
                  when s.id is not null then coalesce((v_bag->>v_twin)::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_twin)
                       + coalesce((v_share->>v_twin)::bigint, 0) end;
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on or coalesce(v_n, 0) > 0, 'count', null,
        'own', case when v_n is not null then jsonb_build_object('item', v_twin, 'count', v_n) end, 'why', case when v_on or v_n > 0 then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then coalesce((v_bag->>(v_e->'action'->>'id'))::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id')
                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too, as a start draws it: PARTY-STORAGE-DRAW
                       -- (1197-party-storage-draw.sql) of a food or drink this hero's share (v_share, every door's draw), of any other item all of it
                       + case when v_e->'action'->>'type' = 'consume' then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)
                              else coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end end;
      v_own := v_e->'action'->>'type' = 'consume';
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', not v_own or v_n > 0, 'count', v_n,
        'why', case when v_own and v_n = 0 then 'none_left' end));
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('preset', x.preset, 'name', coalesce(hp.name, x.name), 'grounds', coalesce(x.options->'grounds', '[]'::jsonb))
           order by x.preset), '[]'::jsonb) into v_presets
    from public.player_action_sets x
    left join public.player_hunt_presets hp on hp.user_id = x.user_id and hp.slot = x.slot and hp.preset = x.preset
   where x.user_id = p_user and x.slot = p_slot;
  if not exists (select 1 from jsonb_array_elements(v_presets) e where (e->>'preset')::int = v_preset) then
    v_presets := v_presets || jsonb_build_array(jsonb_build_object('preset', v_preset, 'name', coalesce((select hp.name from public.player_hunt_presets hp
      where hp.user_id = p_user and hp.slot = p_slot and hp.preset = v_preset), 'Preset ' || (v_preset + 1)), 'grounds', '[]'::jsonb));
  end if;
  return jsonb_build_object(
    'preset', v_preset, 'presets', v_presets, 'role', v_role, 'discipline', v_disc,
    'target_mode', v_eff->'target_mode', 'stance', v_eff->'stance', 'distance', v_eff->'distance', 'chase', v_eff->'chase',
    'food_pct', v_eff->'food_below_pct', 'drink_pct', v_eff->'drink_below_pct',
    'supply_source', v_eff->'supply_source', 'on_empty', v_eff->'on_empty', 'action_set', v_eff->'action_set',
    -- GOLD-RESERVE (4032-account-gold-reserve.sql): the account's
    'gold_floor', coalesce((select cp.gold_floor from public.company_plans cp where cp.user_id = p_user), public.hr_hunt_limit('gold_floor_default')::bigint, 0),
    'gather_share', v_eff->'gather_share', 'gather_inert', true,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    -- THE STORE at the server's price (the Configure action table's numbers: never a client copy).
    'store', coalesce((select jsonb_agg(jsonb_build_object('id', q.basic_id, 'kind', q.kind, 'partner', q.partner,
                                                             'heals', q.heals, 'mana', q.mana, 'price', q.price_at) order by q.kind, q.price_at, q.basic_id)
                         -- STORE-STEP (1062-store-step.sql): each row at what a use costs this hero now (its hunt's depth, else its Level)
                         from (select b.basic_id, b.kind, b.partner, b.heals, b.mana,
                                      (pr.v->>b.basic_id)::bigint as price_at
                                 from public.hr_hunt_basic_supplies b
                                 -- 1628-settle-leaf-functions.sql: the whole list at that step, once
                                 cross join (select public.hr_store_prices(public.hr_store_step(null, p_user, p_slot)) as v offset 0) pr) q), '[]'::jsonb),
    'bar', coalesce(a.slots, '[]'::jsonb), 'options', v_opt);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_hunt_preset_project(p_user uuid, p_slot integer, p_preset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  s        public.hunt_sessions%rowtype;
  a        public.player_action_sets%rowtype;
  hp       public.player_hunt_presets%rowtype;
  v_opt    jsonb;
  v_wpn    text;     -- the item the setup fights with: its snapshot's, else the worn one
  v_shd    text;
  v_wtype  text;
  v_from   text;
  v_role   text;
  v_disc   text;
  v_party  text[];
  v_rdef   jsonb;
  v_eff    jsonb := '{}'::jsonb;
  v_o      record;
  v_val    jsonb;
  v_list   jsonb := '[]'::jsonb;
  v_slots  jsonb := '[]'::jsonb;
  v_e      jsonb;
  v_ab     public.hr_hunt_abilities%rowtype;
  v_n      bigint;
  v_own    boolean;
  v_on     boolean;
  v_rune   text;
  v_store  text;
  v_can    boolean;
  v_rs     jsonb;    -- RUNE-SUPPLY (2027-03-24-rune-supply.sql): the slot's rune supply (hr_hunt_rune_supply), as the view projects it
  v_share  jsonb;   -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): in town, this hero's share of Storage on this Setup's bar
  v_twin  text;    -- OWN-VERSION (1670-own-version-first.sql): the hero's own version of the store food or drink a slot names (hr_hunt_basic_supplies.partner)
  v_bag   jsonb;   -- OWN-VERSION (1670-own-version-first.sql): the open hunt's bag, item -> left, read once for the whole bar
begin
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null
   order by h.entered_at desc limit 1;
  select * into a from public.player_action_sets x where x.user_id = p_user and x.slot = p_slot and x.preset = p_preset;
  select * into hp from public.player_hunt_presets x where x.user_id = p_user and x.slot = p_slot and x.preset = p_preset;
  v_opt := coalesce(a.options, '{}'::jsonb);
  -- THE SETUP'S WEAPON KEY (hr_hunt_weapon_of's rule over the setup's own gear): the snapshot's weapon and shield where it
  -- names them, the worn ones where it does not (hr_hunt_preset_apply wears only the named slots and leaves the rest on).
  v_wpn := coalesce(case when hp.user_id is not null and jsonb_typeof(hp.gear->'weapon') = 'string' then hp.gear->>'weapon' end,
                    (select pe.item_id from public.player_equipment pe where pe.user_id = p_user and pe.slot = p_slot and pe.equip_slot = 'weapon'));
  v_shd := coalesce(case when hp.user_id is not null and jsonb_typeof(hp.gear->'shield') = 'string' then hp.gear->>'shield' end,
                    (select pe.item_id from public.player_equipment pe where pe.user_id = p_user and pe.slot = p_slot and pe.equip_slot = 'shield'));
  v_from := case when hp.user_id is not null and jsonb_typeof(hp.gear->'weapon') = 'string' then 'gear' else 'worn' end;
  v_wtype := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_wpn), 'neutral');
  v_wtype := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                        where r.weapon_type = v_wtype and r.with_shield is not null
                          and exists (select 1 from public.hr_hunt_shields sh where sh.item_id = v_shd)), v_wtype);
  select case when v_opt->>'role' = any (w.roles) then v_opt->>'role' else w.roles[1] end, w.discipline
    into v_role, v_disc
    from public.hr_hunt_weapon_roles w where w.weapon_type = v_wtype;
  -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): the role default for the hero's party, the view's own rule.
  v_party := case when s.id is not null
                  then array(select public.hr_hunt_role_of(h.user_id, h.slot) from public.hunt_sessions h
                              where h.instance_id = s.instance_id and h.ended_at is null order by h.user_id, h.slot)
                  else array(select public.hr_hunt_role_of(m.user_id, m.slot) from public.hunt_party_members m
                              where m.party_id = public.hr_hunt_party_of(p_user, p_slot) order by m.seat) end;
  v_rdef := coalesce(public.hr_hunt_role_default(v_role, v_party), '{}'::jsonb)
            || jsonb_build_object('gold_floor', public.hr_hunt_limit('gold_floor_default'));
  for v_o in select o.opt, o.dflt from public.hr_hunt_set_options o order by o.opt loop
    v_val := coalesce(nullif(v_opt->v_o.opt, 'null'::jsonb), v_o.dflt, v_rdef->v_o.opt);
    v_eff := v_eff || jsonb_build_object(v_o.opt, v_val);
  end loop;
  -- THE BAR (PREP-BAR-ONE-RULE, 1181-prep-bar-one-rule.sql): the view's own rule, hr_hunt_place_bar, never a copy of it (the copy kept
  -- 2026-11-07's starter bar while the view moved on: 1120, 1125, 1180), with THIS SETUP's role and discipline (its gear snapshot's key).
  v_list := public.hr_hunt_place_bar(p_user, p_slot, a.slots, v_role, v_disc);
  -- THE DISPLAY FIELDS, the server's struck state (the view's rules, verbatim).
  v_on := v_eff->>'supply_source' = 'store' or v_eff->>'on_empty' = 'switch';
  v_share := case when s.id is null then public.hr_hunt_draw_share(p_user, p_slot, v_list) end;
  v_bag := case when s.id is not null then (select coalesce(jsonb_object_agg(b.item_id, b.qty_left), '{}'::jsonb) from public.hunt_bag b where b.session_id = s.id) end;
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
    v_twin := case when v_e->'action'->>'type' = 'consume'
                   then (select q.partner from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') end;
    if v_e->'action'->>'type' = 'ability' then
      select * into v_ab from public.hr_hunt_abilities ab where ab.ability_id = v_e->'action'->>'id';
      -- RUNE-SUPPLY (the view's four splices, verbatim): only the runes the slot ticked count, the store only when the slot buys on
      -- empty, and a rune spell's slot projects its supply whole (own, onEmpty, store), a default slot's too.
      v_rs := public.hr_hunt_rune_supply(v_e->'action');
      if v_rs is not null then v_e := jsonb_set(v_e, '{action}', (v_e->'action') || jsonb_strip_nulls(jsonb_build_object('own', v_rs->'own', 'onEmpty', v_rs->'onEmpty', 'store', v_rs->'store'))); end if;
      v_rune := case when v_ab.rune is null then 'ready' else public.hr_hunt_rune_state(p_user, p_slot, s.id, v_ab.ability_id, v_rs->'own') end;
      v_store := case when v_rune <> 'ready' and v_on and v_rs->>'onEmpty' = 'store' and v_e->'action' ? 'store'
                      then public.hr_hunt_rune_store_state(p_user, p_slot, v_ab.ability_id, v_e->'action'->>'store') else 'none' end;
      v_can := coalesce(v_ab.active, false) and v_disc = any (v_ab.disciplines) and (v_rune = 'ready' or v_store = 'ready');
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('mana', v_ab.mana, 'usable', v_can,
        'why', case when v_can is false and v_rune = 'none' and v_rs->>'onEmpty' = 'leave' then 'runes_out'
                    when v_can is false and v_store = 'locked' then 'store_level' when v_can is false and v_rune = 'locked' then 'rune_level' end));
    elsif v_twin is not null then
      -- OWN-VERSION (1670-own-version-first.sql): a store food or drink spends the hero's own version of it first (action-rules.js resolveLine), so the slot counts
      -- that stock (`own`: { item, count }, counted as an own slot's item is) and fires on it with the store off. Kept on a slot switched Off, it is null.
      v_n := case when v_list @> jsonb_build_array(jsonb_build_object('action', jsonb_build_object('id', v_twin), 'enabled', false)) then null
                  when s.id is not null then coalesce((v_bag->>v_twin)::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_twin)
                       + coalesce((v_share->>v_twin)::bigint, 0) end;
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on or coalesce(v_n, 0) > 0, 'count', null,
        'own', case when v_n is not null then jsonb_build_object('item', v_twin, 'count', v_n) end, 'why', case when v_on or v_n > 0 then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then coalesce((v_bag->>(v_e->'action'->>'id'))::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id')
                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too, as a start draws it: PARTY-STORAGE-DRAW
                       -- (1197-party-storage-draw.sql) of a food or drink this hero's share (v_share, every door's draw), of any other item all of it
                       + case when v_e->'action'->>'type' = 'consume' then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)
                              else coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end end;
      v_own := v_e->'action'->>'type' = 'consume';
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', not v_own or v_n > 0, 'count', v_n,
        'why', case when v_own and v_n = 0 then 'none_left' end));
    end if;
  end loop;
  return jsonb_build_object(
    'preset', p_preset,
    'saved', (a.user_id is not null or hp.user_id is not null),
    'name', coalesce(hp.name, a.name),
    'in_use', p_preset = public.hr_hunt_active_set(p_user, p_slot),
    -- IN-TOWN (2730-training-in-town.sql)
    'hunt_open', (public.hr_hunt_away(s.hunt_id) and s.preset = p_preset),
    'locked', public.hr_setup_locked(p_user, p_slot, p_preset) is not null,
    'role', v_role, 'discipline', v_disc, 'weapon_type', v_wtype, 'role_from', v_from,
    'gear', case when hp.user_id is null then null else hp.gear end,
    'target_mode', v_eff->'target_mode', 'stance', v_eff->'stance', 'distance', v_eff->'distance', 'chase', v_eff->'chase',
    -- GOLD-RESERVE (4032-account-gold-reserve.sql): the account's
    'gold_floor', coalesce((select cp.gold_floor from public.company_plans cp where cp.user_id = p_user), public.hr_hunt_limit('gold_floor_default')::bigint, 0),
    'supply_source', v_eff->'supply_source', 'on_empty', v_eff->'on_empty', 'action_set', v_eff->'action_set',
    'gather_share', v_eff->'gather_share',
    'defaults', v_rdef,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    'bar', a.slots, 'options', a.options);
end $function$;

CREATE OR REPLACE FUNCTION public.hr_action_set_options(p_slot integer, p_preset integer, p_opts jsonb, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'action_set_options';
  c_slack_ms constant bigint := 20000;
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_s    public.hunt_sessions%rowtype;
  v_k    text;
  v_v    jsonb;
  v_o    public.hr_hunt_set_options%rowtype;
  v_set  jsonb := '{}'::jsonb;
  v_del  text[] := '{}';
  v_bar  jsonb := null;
  v_lock jsonb;
begin
  -- DENSITY-HOME (2026-11-17-hunt-density-home.sql): density is no option (hunt_density, hr_hunt_density_set);
  -- a `density` key is refused as bad_option by the catalogue like any unknown key.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_preset is null or p_preset < 0 or p_preset >= public.hr_hunt_limit('presets') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_preset')); end if;
  if p_opts is null or jsonb_typeof(p_opts) <> 'object' or p_opts = '{}'::jsonb then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_options')); end if;
  for v_k in select jsonb_object_keys(p_opts) loop
    v_v := p_opts->v_k;
    -- THE THREE KEYS THAT ARE NOT OPTION ROWS, each through its own check.
    if v_k = 'slots' then
      v_r := public.hr_hunt_bar_check(case when jsonb_typeof(v_v) = 'null' then '[]'::jsonb else v_v end);
      if not (v_r->>'ok')::boolean then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
      v_bar := v_r->'slots';
      continue;
    elsif v_k = 'stop_rules' or v_k = 'grounds' then
      if jsonb_typeof(v_v) = 'null' then v_del := v_del || v_k; continue; end if;
      v_r := case v_k when 'stop_rules' then public.hr_hunt_stop_rules_check(v_v) else public.hr_hunt_grounds_check(v_v) end;
      if not (v_r->>'ok')::boolean then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
      v_set := v_set || jsonb_build_object(v_k, case v_k when 'stop_rules' then v_r->'rules' else v_r->'grounds' end);
      continue;
    end if;
    select * into v_o from public.hr_hunt_set_options o where o.opt = v_k;
    if not found then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_option',
        'option', left(v_k, 64))); end if;
    if jsonb_typeof(v_v) = 'null' then v_del := v_del || v_k; continue; end if;
    if v_o.kind = 'target' then
      if jsonb_typeof(v_v) <> 'string' or not exists (select 1 from public.hr_hunt_target_modes m where m.mode = v_v #>> '{}') then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_target_mode')); end if;
    elsif v_o.kind = 'limit' then
      if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}')::numeric <> trunc((v_v #>> '{}')::numeric)
         or (v_v #>> '{}')::numeric < public.hr_hunt_limit(v_o.limit_key || '_min')
         or (v_v #>> '{}')::numeric > public.hr_hunt_limit(v_o.limit_key || '_max') then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_' || v_k,
          'min', public.hr_hunt_limit(v_o.limit_key || '_min'), 'max', public.hr_hunt_limit(v_o.limit_key || '_max'))); end if;
      v_v := to_jsonb((v_v #>> '{}')::numeric::bigint);
    elsif v_o.kind = 'bool' then
      if jsonb_typeof(v_v) <> 'boolean' then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_' || v_k)); end if;
    else
      if jsonb_typeof(v_v) <> 'string' or not ((v_v #>> '{}') = any (v_o.vals)) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_' || v_k,
          'allowed', to_jsonb(v_o.vals))); end if;
    end if;
    v_set := v_set || jsonb_build_object(v_k, v_v);
  end loop;
  if octet_length(v_set::text) > 2048 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_options', 'why', 'too_large')); end if;

  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- SETUP-SLOTS (2027-02-28-setup-slots.sql): a bar on a new number past the count would make that number free to save.
  v_lock := public.hr_setup_locked(v_uid, p_slot, p_preset);
  if v_lock is not null then return public.hr_note_rejection(c_verb, p_slot, v_lock); end if;
  if v_s.id is not null and v_s.preset = p_preset and public.hr_hunt_gap_ms(v_s) > c_slack_ms then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'settle_first',
      'unsettled_ms', public.hr_hunt_gap_ms(v_s))); end if;
  -- GOLD-RESERVE (4032-account-gold-reserve.sql): the reserve is the account's, never a set's; a page opened before the release still names it here
  -- (its Gold Reserve box sends it alone). A loadout's Save sends the number that page last read beside the bar: that is no press, and sets nothing.
  if p_opts ? 'gold_floor' then
    if not p_opts ? 'slots' then perform public.hr_gold_reserve_put(v_uid, (v_set->>'gold_floor')::bigint); end if;
    v_set := v_set - 'gold_floor';
  end if;
  insert into public.player_action_sets as a (user_id, slot, preset, name, slots, options, updated_at)
    values (v_uid, p_slot, p_preset, 'Preset ' || (p_preset + 1), coalesce(v_bar, '[]'::jsonb), (v_set - v_del), now())
    on conflict (user_id, slot, preset) do update
      set options = (a.options - v_del) || v_set, slots = coalesce(v_bar, a.slots), updated_at = now();
  select jsonb_build_object('ok', true, 'preset', p_preset, 'options', a.options, 'slots', a.slots) into v_r
    from public.player_action_sets a where a.user_id = v_uid and a.slot = p_slot and a.preset = p_preset;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_company_line_set(p_line text, p_value text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare c_verb constant text := 'company_line_set'; v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_slot int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- KEEP-GOING (1186-keep-going.sql): + keep_going, on or off (src/data/company-lines.js COMPANY_LINES; tests/keep-going.mjs KG-LINES).
  if ((p_line = 'wear_upgrades' and p_value in ('on', 'off')) or (p_line = 'if_one_falls' and p_value in ('hunt_on', 'all_home'))
          or (p_line = 'keep_going' and p_value in ('on', 'off'))
          -- GOLD-RESERVE (4032-account-gold-reserve.sql): whole gold, within the option's own limits
          or (p_line = 'gold_reserve' and case when p_value ~ '^(0|[1-9][0-9]{0,8})$' then p_value::bigint between public.hr_hunt_limit('gold_floor_min') and public.hr_hunt_limit('gold_floor_max') else false end)) is not true then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_line')); end if;
  v_verb := c_verb || ':' || p_line || ':' || p_value;
  v_r := public.hr_intent_replay(v_uid, null, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_line = 'wear_upgrades' then
    insert into public.company_plans as c (user_id, wear_upgrades, updated_at) values (v_uid, p_value = 'on', now())
      on conflict (user_id) do update set wear_upgrades = excluded.wear_upgrades, updated_at = now();
  elsif p_line = 'gold_reserve' then
    perform public.hr_gold_reserve_put(v_uid, p_value::bigint);
  elsif p_line = 'keep_going' then
    -- KEEP-GOING: the account's one switch; read by hr_hunt_resume at a hunt's end (hr_keep_going_holds), so it holds from the next end on.
    insert into public.company_plans as c (user_id, keep_going, updated_at) values (v_uid, p_value = 'on', now())
      on conflict (user_id) do update set keep_going = excluded.keep_going, updated_at = now();
  else
    -- Every hero of the account, in slot order (the lock order of every hero verb); each envelope's version moves with its box.
    -- LEVER-SWEEP (1130-lever-sweep.sql): each box through hr_party_leave_together_put (a party hunting plays it from its seed horizon).
    for v_slot in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
      perform public.hr_hunt_lock(v_uid, v_slot);
      if (select ps.party_leave_together from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) is distinct from (p_value = 'all_home') then
        perform public.hr_party_leave_together_put(v_uid, v_slot, p_value = 'all_home');
        update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
      end if;
    end loop;
  end if;
  v_r := jsonb_build_object('ok', true, 'line', p_line, 'value', p_value);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, 0, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every hero of the account, by slot, as the line left them; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', (select jsonb_object_agg(ps.slot::text, public.hr_state_of(v_uid, ps.slot))
                                                   from public.player_state ps where ps.user_id = v_uid));
end $function$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), the played half is tests/gold-reserve.mjs ──
--   (a) no client role reaches the writer; both verbs stay the signed-in client's
--   (b) no set holds the option, and no body reads it off one
--   (c) the line refuses what is not whole gold within the limits
do $chk$
declare v_role text; v_bad text; v jsonb; v_try text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_gold_reserve_put(uuid,bigint)', 'execute') then raise exception '4032 §4a: % can write a reserve', v_role; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_company_line_set(text,text,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_company_line_set(text,text,uuid)', 'execute') then
    raise exception '4032 §4a: the line''s grants moved'; end if;
  if exists (select 1 from public.player_action_sets where options ? 'gold_floor') then raise exception '4032 §4b: a set still holds a reserve'; end if;
  select string_agg(p.proname, ', ') into v_bad from pg_proc p where p.pronamespace = 'public'::regnamespace
    and (p.prosrc like '%options->>''gold_floor''%' or p.prosrc like '%v_eff->''gold_floor''%');
  if v_bad is not null then raise exception '4032 §4b: % reads a set''s reserve', v_bad; end if;
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', '000000c0-0000-4000-a000-000004000001', 'role', 'authenticated')::text, true);
    perform set_config('request.jwt.claim.sub', '000000c0-0000-4000-a000-000004000001', true);
    foreach v_try in array array['-1', '1.5', null, '', ' 5', '007', '1e3', 'on', '100001', '999999999999999999999'] loop
      v := public.hr_company_line_set('gold_reserve', v_try, gen_random_uuid());
      if v->>'error' is distinct from 'bad_line' then raise exception '4032 §4c: "%" answered %', v_try, v; end if;
    end loop;
    raise exception 'HR_4000_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_4000_ROLLBACK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
