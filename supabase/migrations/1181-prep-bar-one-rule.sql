-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1181-prep-bar-one-rule.sql — HUNT PREP SHOWS THE BAR THE ENVELOPE SHOWS: THE BAR IS PLACED BY ONE SERVER RULE,
--   hr_hunt_place_bar, READ BY THE SETTINGS VIEW AND THE PRESET READ ALIKE (lane/prep-bar-tally, backend-architect, 2026-12-07).
--
-- STATUS: supabase/migration-notes/1181-prep-bar-one-rule.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (1175-1180 applied). It RESTATES
--   hr_hunt_settings_view over 1180-starter-bar-usable.sql's image and hr_hunt_preset_project over 1179-saved-bar-untouched.sql's (both
--   PINNED in §0; each body below is its pinned image with the bar block replaced by one call).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG ──────────────────────────────────────────────────────────────────
-- hr_hunt_preset_project (2027-04-13-hunt-preset-read.sql, the Hunt prep builder's read) MIRRORED the view's bar rules as a second copy.
-- 1179 had to splice the copy by hand; 1120 (the Level's store food), 1125 (the own Turnip Juice slot) and 1180 (that slot shown empty
-- while the account holds none) never reached it. A hero who never edited its bar saw, in Hunt prep, the 3-slot starter bar of 2026-11-07
-- (Salted Shrimp at every Level, no own drink) and, in the envelope's hunt_settings, the 4-slot one at its Level: two bars for one setup.
--   Repro on the replayed chain (tests/hunt-preset-read.mjs HPR-9): a new hero, no saved bar. Level 1 with no juice held: the view shows
--   d_food, d_food_store, an empty place, d_drink; the read shows d_food, d_food_store, d_drink (every slot after it one place early).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_hunt_place_bar(p_user uuid, p_slot integer, p_slots jsonb, p_role text, p_disc text) -> jsonb   (NEW, internal; STABLE; no role)
--   THE BAR AS THE ENGINE PLACES IT (src/core/hunt/conditions.js placeBar), before any display field: the stored tablets (an invalid row
--   reads as an empty tablet, hr_hunt_slot_check), the role's moves of the discipline on a bar whose ability lane is empty
--   (SAVED-BAR-UNTOUCHED, 1179), the start kit's bar on a bar that holds nothing (⟦starter-bar⟧ = src/data/start-kit.js START_BAR,
--   pinned by tests/hunt-core/conditions.mjs sql-rows; DRINK-OWN-FIRST 1125; START-FOOD 1120), each default in the first empty place else
--   on the end (placeDefaults), and the starter's own Turnip Juice place shown empty while the account holds none (STARTER-BAR-USABLE 1180).
--   p_user / p_slot name the hero (its Level, its holdings); p_slots is the stored array (null = none); p_role / p_disc are the caller's.
-- hr_hunt_settings_view   RESTATED WHOLE: 1180's image, its bar block replaced by `v_list := hr_hunt_place_bar(...)` with the view's own
--                         role (the live unit's in a hunt) and discipline. Same signature, same owner-only grants. Byte-identical answers.
-- hr_hunt_preset_project  RESTATED WHOLE: 1179's image, its mirrored bar block replaced by the same call with the SETUP's role and
--                         discipline (its gear snapshot's weapon key). Same signature, same owner-only grants; hr_hunt_preset_read
--                         (the client door) is not touched.
-- The display fields (mana / usable / why, count) stay in each body: the view's struck state, mirrored verbatim, held by HPR-2's parity.
-- REFUSAL CODES: none new. No table, column, client verb, grant to a client, value, price or clamp moves.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Reads only, inside the callers' own statements: no lock, no key, no journal. A second apply restates the three bodies byte-identical
-- (§0 accepts this file's own images) and §4 rolls its probes back.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None. The helper is SECURITY INVOKER, revoked from PUBLIC and every client and engine role, so only the two owner-run bodies reach it;
-- it reads the hero's own rows the callers already read. hr_hunt_preset_read still names no uuid. NOT on the pre-EA Security list: no
-- value, price, purchase, drop, ranking or other player moves.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- One plpgsql call per view and per read, running the statements the two bodies ran inline. No table, no row: nothing grows at 100x.
--
-- EDGE: none (the engine's placeBar is unchanged). CLIENT: none (Hunt prep renders the read's `slots`, now the envelope's bar).
-- REVERSIBLE: re-run §1 of 1180-starter-bar-usable.sql (the view, md5 210fd297) and restate hr_hunt_preset_project from the replay of
--   1179 (md5 c8ab2748), then drop hr_hunt_place_bar. No begin/commit. No cron.* write.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_start_food(integer)') is null or to_regprocedure('public.hr_level_of(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_slot_check(jsonb)') is null or to_regclass('public.hr_hunt_role_rules') is null
     or to_regclass('public.hr_hunt_abilities') is null or to_regclass('public.account_bank') is null or to_regclass('public.hunt_bag') is null then
    raise exception 'PRECONDITION: hr_start_food, hr_level_of, hr_hunt_slot_check, hr_hunt_role_rules, hr_hunt_abilities, account_bank and hunt_bag must exist'; end if;
  -- 1180-starter-bar-usable.sql's image of the view, or this file's own (a second apply)
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settings_view(uuid,integer)');
  if v_md5 is null or v_md5 not in ('210fd297a556f6d03ee7ec70f7b1c59b', '3cdfcfa5a21009f732b7850cd4005b27') then
    raise exception 'PIN: hr_hunt_settings_view is neither 1180-starter-bar-usable.sql''s image nor this file''s own: md5 % - another file moved it; re-derive this restatement', v_md5;
  end if;
  -- 1179-saved-bar-untouched.sql's image of the preset read's projector (2027-04-13's body and 1179's mirror splice), or this file's own
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_preset_project(uuid,integer,integer)');
  if v_md5 is null or v_md5 not in ('c8ab27481e6d8f90e52ecd6f5c8e313d', '5ec96bfb7f3c76dcc4fe6355b63224f5') then
    raise exception 'PIN: hr_hunt_preset_project is neither 1179-saved-bar-untouched.sql''s image nor this file''s own: md5 % - another file moved it; re-derive this restatement', v_md5;
  end if;
end $mig$;

-- ── §1 THE ONE RULE (marker PREP-BAR-ONE-RULE) ───────────────────────────────
create or replace function public.hr_hunt_place_bar(p_user uuid, p_slot integer, p_slots jsonb, p_role text, p_disc text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_list jsonb := '[]'::jsonb;
  v_def  jsonb := '[]'::jsonb;
  v_d    jsonb;
  v_e    jsonb;
  v_pos  int;
begin
  -- PREP-BAR-ONE-RULE (1181-prep-bar-one-rule.sql): the bar as the engine places it (src/core/hunt/conditions.js placeBar), ONE rule for the
  -- envelope's hunt_settings (hr_hunt_settings_view) and the Hunt prep builder's read (hr_hunt_preset_project), which kept a second copy
  -- that 1120, 1125 and 1180 never reached. The caller passes the stored array and the role and discipline it fights as.
  -- THE STORED TABLETS: an invalid row reads as an empty tablet.
  for v_e in select value from jsonb_array_elements(case when jsonb_typeof(p_slots) = 'array' then p_slots else '[]'::jsonb end) loop
    v_d := public.hr_hunt_slot_check(v_e);
    v_list := v_list || jsonb_build_array(case when (v_d->>'ok')::boolean then v_d->'slot' else 'null'::jsonb end);
  end loop;
  -- SAVED-BAR-UNTOUCHED (1179-saved-bar-untouched.sql): the role's moves stand only on a bar whose ability lane holds no valid slot of ANY
  -- discipline, as the engine places them. Placed whenever a bar held no move of the worn discipline, they came back in the first empty
  -- slot when a player swapped the last one for another weapon's spell.
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') then
    select coalesce(jsonb_agg(r.slot order by r.ord), '[]'::jsonb) into v_def from public.hr_hunt_role_rules r
     where r.role = p_role
       and exists (select 1 from public.hr_hunt_abilities ab where ab.ability_id = r.slot->'action'->>'id' and p_disc = any (ab.disciplines));
  end if;
  -- STORE-BY-SLOT (2026-11-04): NO default food or drink (Tyler 2026-10-21: the game never picks a supply). A NEW hero, whose stored bar
  -- holds nothing at all, gets the start kit's bar (src/data/start-kit.js START_BAR, pinned by tests/hunt-core/conditions.mjs sql-rows).
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object') then
    -- DRINK-OWN-FIRST (1125-drink-own-first.sql): its own Turnip Juice before the store's, as its own Cooked Shrimp before the store's food
    -- ⟦starter-bar⟧
    v_def := v_def || '[{"id": "d_food", "action": {"type": "consume", "id": "cooked_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_food_store", "action": {"type": "consume", "id": "salted_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_drink_own", "action": {"type": "consume", "id": "turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}, {"id": "d_drink", "action": {"type": "consume", "id": "thin_turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}]'::jsonb;
    -- ⟦/starter-bar⟧
    -- START-FOOD (1120-start-food.sql): its store slot buys the food of the hero's Level (src/core/store-food.js startBarAt)
    select jsonb_agg(case when x.e->>'id' = 'd_food_store' then jsonb_set(x.e, '{action,id}', to_jsonb(f.food)) else x.e end order by x.n)
      into v_def
      from jsonb_array_elements(v_def) with ordinality x(e, n)
      cross join (select public.hr_start_food(greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1))) as food offset 0) f;
  end if;
  -- WHERE A DEFAULT STANDS (conditions.js placeDefaults): the first empty place, else the end.
  for v_d in select value from jsonb_array_elements(v_def) loop
    select min(n - 1) into v_pos from jsonb_array_elements(v_list) with ordinality x(e, n) where jsonb_typeof(x.e) = 'null';
    if v_pos is null then v_list := v_list || jsonb_build_array(v_d);
    else v_list := jsonb_set(v_list, array[v_pos::text], v_d); end if;
  end loop;
  -- STARTER-BAR-USABLE (1180-starter-bar-usable.sql): the starter's own Turnip Juice place shows empty while the account holds no Turnip Juice
  -- (the bag, the open hunt's bag, Storage), so a fresh bar shows nothing it cannot use; its place is kept, so every slot keeps its number
  if not exists (select 1 from public.player_inventory sbu_i where sbu_i.user_id = p_user and sbu_i.slot = p_slot and sbu_i.item_id = 'turnip_juice' and sbu_i.qty > 0)
     and not exists (select 1 from public.account_bank sbu_b where sbu_b.user_id = p_user and sbu_b.item_id = 'turnip_juice' and sbu_b.qty > 0)
     and not exists (select 1 from public.hunt_bag hb join public.hunt_sessions hs on hs.id = hb.session_id
                      where hs.user_id = p_user and hs.slot = p_slot and hs.ended_at is null and hb.item_id = 'turnip_juice' and hb.qty_loaded > 0) then
    v_list := (select coalesce(jsonb_agg(case when x.e->>'id' = 'd_drink_own' then 'null'::jsonb else x.e end order by x.n), '[]'::jsonb)
                 from jsonb_array_elements(v_list) with ordinality x(e, n));
  end if;
  return v_list;
end $fn$;

-- ── §2 THE VIEW, RESTATED WHOLE (1180's image; its bar is the one rule's) ─────
create or replace function public.hr_hunt_settings_view(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_catalog'
as $function$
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
      from public.hr_hunt_weapon_roles w where w.weapon_type = public.hr_hunt_weapon_of(p_user, p_slot);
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
  select w.discipline into v_disc from public.hr_hunt_weapon_roles w where w.weapon_type = public.hr_hunt_weapon_of(p_user, p_slot);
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
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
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
    elsif v_e->'action'->>'type' = 'consume'
          and exists (select 1 from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') then
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on, 'count', null,
        'why', case when v_on then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then (select coalesce(sum(b.qty_left), 0) from public.hunt_bag b where b.session_id = s.id and b.item_id = v_e->'action'->>'id')
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id') end;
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
    'gold_floor', v_eff->'gold_floor',
    'gather_share', v_eff->'gather_share', 'gather_inert', true,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    -- THE STORE at the server's price (the Configure action table's numbers: never a client copy).
    'store', coalesce((select jsonb_agg(jsonb_build_object('id', q.basic_id, 'kind', q.kind, 'partner', q.partner,
                                                             'heals', q.heals, 'mana', q.mana, 'price', q.price_at) order by q.kind, q.price_at, q.basic_id)
                         -- STORE-STEP (1062-store-step.sql): each row at what a use costs this hero now (its hunt's depth, else its Level)
                         from (select b.basic_id, b.kind, b.partner, b.heals, b.mana,
                                      public.hr_store_price(b.basic_id, (select public.hr_store_step(null, p_user, p_slot))) as price_at
                                 from public.hr_hunt_basic_supplies b) q), '[]'::jsonb),
    'bar', coalesce(a.slots, '[]'::jsonb), 'options', v_opt);
end $function$;

-- ── §3 THE PRESET READ'S PROJECTOR, RESTATED WHOLE (1179's image; its bar is the one rule's) ──
create or replace function public.hr_hunt_preset_project(p_user uuid, p_slot integer, p_preset integer)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_catalog'
as $function$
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
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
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
    elsif v_e->'action'->>'type' = 'consume'
          and exists (select 1 from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') then
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on, 'count', null,
        'why', case when v_on then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then (select coalesce(sum(b.qty_left), 0) from public.hunt_bag b where b.session_id = s.id and b.item_id = v_e->'action'->>'id')
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id') end;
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
    'hunt_open', (s.id is not null and s.preset = p_preset),
    'locked', public.hr_setup_locked(p_user, p_slot, p_preset) is not null,
    'role', v_role, 'discipline', v_disc, 'weapon_type', v_wtype, 'role_from', v_from,
    'gear', case when hp.user_id is null then null else hp.gear end,
    'target_mode', v_eff->'target_mode', 'stance', v_eff->'stance', 'distance', v_eff->'distance', 'chase', v_eff->'chase',
    'gold_floor', v_eff->'gold_floor',
    'supply_source', v_eff->'supply_source', 'on_empty', v_eff->'on_empty', 'action_set', v_eff->'action_set',
    'gather_share', v_eff->'gather_share',
    'defaults', v_rdef,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    'bar', a.slots, 'options', a.options);
end $function$;

-- ── §3b THE GRANTS: all three bodies run for no client and no engine role ─────
revoke all on function public.hr_hunt_place_bar(uuid, integer, jsonb, text, text) from public, anon, authenticated, service_role;
revoke execute on function public.hr_hunt_settings_view(uuid, int) from public, anon, authenticated, service_role;
revoke execute on function public.hr_hunt_preset_project(uuid, int, int) from public, anon, authenticated, service_role;
do $grants$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_place_bar(uuid, integer, jsonb, text, text) from %I', v_role);
      execute format('revoke all on function public.hr_hunt_settings_view(uuid, integer) from %I', v_role);
      execute format('revoke all on function public.hr_hunt_preset_project(uuid, integer, integer) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4a THE IMAGES AND THE GRANTS, ASSERTED ──────────────────────────────────
do $chk$
declare v_fn text; v_src text;
begin
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure) is distinct from '3cdfcfa5a21009f732b7850cd4005b27' then
    raise exception 'VERIFY: hr_hunt_settings_view did not land on this file''s image (want 3cdfcfa5a21009f732b7850cd4005b27)'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_preset_project(uuid,integer,integer)'::regprocedure) is distinct from '5ec96bfb7f3c76dcc4fe6355b63224f5' then
    raise exception 'VERIFY: hr_hunt_preset_project did not land on this file''s image (want 5ec96bfb7f3c76dcc4fe6355b63224f5)'; end if;
  -- ONE RULE: neither body keeps a copy of the starter bar or the role's defaults; both place the bar through the helper
  foreach v_fn in array array['public.hr_hunt_settings_view(uuid,integer)', 'public.hr_hunt_preset_project(uuid,integer,integer)'] loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = v_fn::regprocedure;
    if strpos(v_src, 'public.hr_hunt_place_bar(p_user, p_slot, a.slots, v_role, v_disc)') = 0 or strpos(v_src, 'd_food_store') > 0
       or strpos(v_src, 'hr_hunt_role_rules') > 0 or strpos(v_src, 'hr_start_food') > 0 or strpos(v_src, 'turnip_juice') > 0 then
      raise exception 'VERIFY: % keeps its own copy of the bar rule, or does not call hr_hunt_place_bar', v_fn; end if;
  end loop;
  foreach v_fn in array array['public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'public.hr_hunt_settings_view(uuid,integer)',
                               'public.hr_hunt_preset_project(uuid,integer,integer)'] loop
    if exists (select 1 from pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick')
                and has_function_privilege(r.oid, v_fn::regprocedure, 'execute'))
       or exists (select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                   where p.oid = v_fn::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
      raise exception 'VERIFY: PUBLIC, a client role or an engine role executes %', v_fn; end if;
  end loop;
  if (select p.prosecdef from pg_proc p where p.oid = 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure) then
    raise exception 'VERIFY: hr_hunt_place_bar is SECURITY DEFINER (it runs as its owner-run callers, never as its own)'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- A hero made by the real verb, its bar never saved: (a) at Level 1 holding no Turnip Juice, the preset read's bar for the setup in use is the
-- view's, slot for slot: the kit's Cooked Shrimp, the Level's store food, the juice's place kept empty, the store's Thin Turnip Juice;
-- (b) at Level 45, the Level's store food in both; (c) juice in Storage brings the own drink slot back in both; (d) a number nobody saved
-- reads that same untouched bar; (e) a saved bar of another weapon's spell reads exactly as saved in both (1179's rule, still one).
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000011810001';
  v_set int;
  v_lv  int;
  v_vw  jsonb;
  v_pj  jsonb;
  v_ids text;
  v_at  int;
begin
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  insert into auth.users (id) values (v_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (v_u, 'prep-bar-one-rule §4 probe') on conflict (user_id) do nothing;
  if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY(a): CONTROL: the probe hero was refused'; end if;
  perform set_config('request.jwt.claim.sub', '', true);
  delete from public.player_action_sets where user_id = v_u and slot = 0;
  delete from public.player_inventory where user_id = v_u and item_id = 'turnip_juice';
  delete from public.account_bank where user_id = v_u and item_id = 'turnip_juice';
  v_set := public.hr_hunt_active_set(v_u, 0);
  -- (a) and (b)
  for v_lv in select unnest(array[1, 45]) loop
    if v_lv > 1 then update public.player_state set level_xp = public.hr_char_xp_for_level(v_lv) where user_id = v_u and slot = 0; end if;
    v_vw := public.hr_hunt_settings_view(v_u, 0)->'slots';
    v_pj := public.hr_hunt_preset_project(v_u, 0, v_set)->'slots';
    if v_pj is distinct from v_vw then
      raise exception 'VERIFY(a): at Level % the untouched bar reads % through Hunt prep and % through the envelope', v_lv, v_pj, v_vw; end if;
    select string_agg(e->>'id' || '=' || (e->'action'->>'id'), ',' order by n) into v_ids
      from jsonb_array_elements(v_pj) with ordinality x(e, n) where jsonb_typeof(e) = 'object' and (e->>'id' like 'd\_food%' or e->>'id' like 'd\_drink%');
    if v_ids is distinct from 'd_food=cooked_shrimp,d_food_store=' || public.hr_start_food(v_lv) || ',d_drink=thin_turnip_juice' then
      raise exception 'VERIFY(a): a Level % hero''s untouched bar is %', v_lv, v_ids; end if;
    select n - 1 into v_at from jsonb_array_elements(v_pj) with ordinality x(e, n) where e->>'id' = 'd_drink';
    if v_at is null or jsonb_typeof(v_pj->(v_at - 1)) <> 'null' then raise exception 'VERIFY(a): the juice''s place is not kept empty: %', v_pj; end if;
  end loop;
  -- (c)
  insert into public.account_bank (user_id, item_id, qty) values (v_u, 'turnip_juice', 20) on conflict (user_id, item_id) do update set qty = excluded.qty;
  v_vw := public.hr_hunt_settings_view(v_u, 0)->'slots';
  v_pj := public.hr_hunt_preset_project(v_u, 0, v_set)->'slots';
  if v_pj is distinct from v_vw or not exists (select 1 from jsonb_array_elements(v_pj) e where e->>'id' = 'd_drink_own') then
    raise exception 'VERIFY(c): with juice in Storage Hunt prep reads % and the envelope %', v_pj, v_vw; end if;
  -- (d) a number nobody saved, not in use: the same untouched bar (no gear snapshot, so the worn set's role)
  if (public.hr_hunt_preset_project(v_u, 0, (v_set + 1) % public.hr_hunt_limit('presets'))->'slots') is distinct from v_vw then
    raise exception 'VERIFY(d): an unsaved number reads %, the untouched bar is %',
      public.hr_hunt_preset_project(v_u, 0, (v_set + 1) % public.hr_hunt_limit('presets'))->'slots', v_vw; end if;
  -- (e)
  insert into public.player_action_sets (user_id, slot, preset, name, slots, options) values (v_u, 0, v_set, 'Probe', jsonb_build_array(
      jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', 'fireball', 'store', 'plain_fire_rune'), 'conditions', '[]'::jsonb, 'join', 'and'),
      null,
      jsonb_build_object('action', jsonb_build_object('type', 'consume', 'id', 'salted_shrimp'), 'conditions', '[]'::jsonb, 'join', 'and')), '{}'::jsonb)
    on conflict (user_id, slot, preset) do update set slots = excluded.slots;
  v_vw := public.hr_hunt_settings_view(v_u, 0)->'slots';
  select string_agg(coalesce(e->'action'->>'id', '-'), ',' order by n) into v_ids from jsonb_array_elements(v_vw) with ordinality x(e, n);
  if v_ids is distinct from 'fireball,-,salted_shrimp' or (public.hr_hunt_preset_project(v_u, 0, v_set)->'slots') is distinct from v_vw then
    raise exception 'VERIFY(e): a saved bar reads % in the envelope and % in Hunt prep', v_vw, public.hr_hunt_preset_project(v_u, 0, v_set)->'slots'; end if;
  raise exception 'PREP-BAR-ONE-RULE-PROBE-ROLLBACK' using errcode = 'P0001';
exception when raise_exception then
  if sqlerrm <> 'PREP-BAR-ONE-RULE-PROBE-ROLLBACK' then raise; end if;
end $chk$;
