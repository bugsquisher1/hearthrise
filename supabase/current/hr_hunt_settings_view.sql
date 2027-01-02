-- supabase/current/hr_hunt_settings_view.sql: hr_hunt_settings_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_settings_view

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
