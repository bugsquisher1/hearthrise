-- supabase/current/hr_hunt_place_bar.sql: hr_hunt_place_bar AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_place_bar

CREATE OR REPLACE FUNCTION public.hr_hunt_place_bar(p_user uuid, p_slot integer, p_slots jsonb, p_role text, p_disc text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
    v_d := case when (v_d->>'ok')::boolean then v_d->'slot' else 'null'::jsonb end;
    -- WEAPON-ABILITIES (2026-12-23): a slot naming a move the worn weapon does not hold is READ as the weapon's own that
    -- took over from it (conditions.js placeBar `named`), its place, id and conditions kept, and its rune when that one spends one; the stored slot is never rewritten.
    if v_d->'action'->>'type' = 'ability' then
      v_d := jsonb_set(v_d, '{action,id}', to_jsonb(coalesce(public.hr_hunt_move_of(p_disc, v_d->'action'->>'id'), v_d->'action'->>'id')));
      -- ...and one that spends no rune keeps no rune's words (a Staff's Clear Spring read as a shield's Stand Fast): slot_check refuses them on it.
      if not public.hr_hunt_rune_spells() ? (v_d->'action'->>'id') then
        v_d := jsonb_set(v_d, '{action}', (v_d->'action') - array['own', 'onEmpty', 'store']); end if;
      -- BAR-COUNTS-FIT (2000-bar-counts-fit.sql): a count of monsters the weapon's own ability can hardly meet reads as its suggested one (conditions.js slotAs)
      if v_e->'action'->>'id' is distinct from v_d->'action'->>'id' and jsonb_array_length(coalesce(v_d->'conditions', '[]'::jsonb)) > 0 then
        v_d := jsonb_set(v_d, '{conditions}', (select jsonb_agg(case when c.v->>'metric' = 'enemies_in_aoe' and c.v->>'op' = 'gte' and (c.v->>'value')::numeric >= z.top
                                                                     then jsonb_set(c.v, '{value}', to_jsonb(2)) else c.v end order by c.i)
          from jsonb_array_elements(v_d->'conditions') with ordinality c(v, i)
          cross join (select ('{"arrowfall": 25, "battering_ram": 8, "bleed_them_dry": 8, "bowled_over": 25, "called_home": 8, "caltrops": 9, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 3, "limepot": 9, "living_flame": 9, "nettle_field": 9, "nothing_wasted": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "scarecrow": 25, "short_fuse": 25, "skewer": 3, "spear_volley": 9, "tear_loose": 25, "there_and_back": 3, "turning_cut": 8, "white_out": 25, "wide_orbit": 8, "windrow": 4}'::jsonb ->> (v_d->'action'->>'id'))::int as top) z)); end if;
    end if;
    -- SPIRIT-BLADES-BAR (3575): a move no weapon has holds no place
    if v_d->'action'->>'type' = 'ability' and not exists (select 1 from public.hr_hunt_abilities ab where ab.ability_id = v_d->'action'->>'id') then v_d := 'null'::jsonb; end if;
    v_list := v_list || jsonb_build_array(v_d);
  end loop;
  -- SAVED-BAR-UNTOUCHED (1179-saved-bar-untouched.sql): the role's moves stand only on a bar whose ability lane holds no valid slot of ANY
  -- discipline, as the engine places them. Placed whenever a bar held no move of the worn discipline, they came back in the first empty
  -- slot when a player swapped the last one for another weapon's spell.
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') then
    select coalesce(jsonb_agg(r.slot order by r.ord), '[]'::jsonb) into v_def from public.hr_hunt_role_rules r
     where r.role = p_role
       and exists (select 1 from public.hr_hunt_abilities ab where ab.ability_id = r.slot->'action'->>'id' and p_disc = any (ab.disciplines));
    -- FREE-ULTIMATES-BAR (3504): the Ultimate Ability the hero has learned stands on them, as the engine plays it
    if (select c.live from public.hr_talent_config c where c.id) then
      v_def := public.hr_talent_ultimate_on(v_def, p_disc, public.hr_talent_now(p_user, p_slot)->'weapons'->p_disc->'steps'); end if;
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
end $function$;
