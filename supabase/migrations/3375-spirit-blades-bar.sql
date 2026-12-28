-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3375-spirit-blades-bar.sql: SPIRIT BLADES ON THE ACTION BAR
--
-- STATUS: supabase/migration-notes/3375-spirit-blades-bar.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), right after 3371 (the abilities) and after any other full replace of the two tables
--   below: re-derive both blocks from the merged code (`node tests/hunt-core/conditions.mjs --print`, pinned equal by its sql-rows). BEFORE the
--   hr-accrue deploy and the client that saves them.
-- hr_hunt_condition_metrics  ⟦metrics⟧ full replace: Blades Home and Blades Away, and the last skill used may be one of Spirit Blades'.
-- hr_hunt_role_rules         ⟦role-rules⟧ full replace: the default moves of a hero with no bar of its own, Spirit Blades' five in the Melee set, the
--   sword alone's out (a sword held without a shield plays Sword and Shield's).
-- hr_hunt_place_bar          one literal replaced (read only): the most each area ability can hit, with Spirit Blades'.
-- No player row moves. EXPLOIT SURFACE: none new, a condition only decides when a hero casts and each is checked by hr_hunt_cond_check.
-- REVERSIBILITY: re-apply 3181's metrics, 2860's and 3082's role rules and 2635's list.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_hunt_cond_check(jsonb,boolean)') is null or to_regprocedure('public.hr_hunt_slot_check(jsonb)') is null then
    raise exception 'PRECONDITION: hr_hunt_cond_check and hr_hunt_slot_check must exist'; end if;
  if not exists (select 1 from public.hr_hunt_abilities where ability_id = 'crossed_blades' and disciplines = array['spirit_blades']::text[]) then
    raise exception 'PRECONDITION: apply 3371-spirit-blades-hunt-sessions-catalogue first'; end if;
end $mig$;

-- ── §1 THE CONDITION METRICS ─────────────────────────────────────────────────
delete from public.hr_hunt_condition_metrics;
insert into public.hr_hunt_condition_metrics (metric, kind, ops, lo, hi, subjects, slot_only, vals) values
-- ⟦metrics⟧
  ('self_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('self_mana_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('ally_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, array['lowest', 'self', 'tank', 'melee_dps', 'ranger', 'skirmisher', 'mage', 'healer']::text[], false, '{}'::text[]),
  ('ally_mana_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, array['lowest', 'self', 'tank', 'melee_dps', 'ranger', 'skirmisher', 'mage', 'healer']::text[], false, '{}'::text[]),
  ('allies_below', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 5, array['under_50', 'under_60', 'under_70', 'under_80', 'under_90']::text[], false, '{}'::text[]),
  ('enemies_in_range', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 25, '{}'::text[], true, '{}'::text[]),
  ('enemies_in_aoe', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 25, '{}'::text[], true, '{}'::text[]),
  ('party_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('enemy_casting', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 8, array['self', 'any']::text[], false, '{}'::text[]),
  ('enemy_attacking', 'bool', array['eq']::text[], null, null, array['ranged', 'self', 'melee_dps', 'ranger', 'mage', 'healer']::text[], true, '{}'::text[]),
  ('in_fight', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('target_weak', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('target_resists', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('target_resists_party', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('target_is_boss', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('item_qty', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100000, array['item', 'food', 'drink', 'ammo']::text[], false, '{}'::text[]),
  ('effect_missing', 'effect', array['has_effect', 'lacks_effect']::text[], null, null, array['target', 'self', 'ally']::text[], false, array['bleed', 'sickness', 'parried', 'chill', 'armor_break', 'weakened', 'silenced', 'sapped']::text[]),
  ('target_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('target_marked', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('target_winding_up', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('enemy_hiding', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('enemy_in_shell', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('enemy_healing', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('enemy_charging', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('enemy_aiming', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('enemy_calling', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('enemy_mirror', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('enemy_raised', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('party_cursed', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('party_poisoned', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('target_stacks', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 5, array['bleed']::text[], false, '{}'::text[]),
  ('blades_home', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 3, '{}'::text[], false, '{}'::text[]),
  ('blades_away', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 3, '{}'::text[], false, '{}'::text[]),
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast', 'mend', 'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'shield_throw', 'give_it_back', 'turning_cut', 'crack_plate', 'dig_in', 'anvil_drop', 'quake_line', 'grudge', 'topple', 'harrow', 'red_harvest', 'rend', 'gash', 'butchers_cut', 'windrow', 'red_wager', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'bind_wounds', 'barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'all_together', 'caltrops', 'limepot', 'dug_in', 'pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground', 'reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf', 'ink_lash', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'ember_dart', 'hailfall', 'ember_bed', 'hush', 'greater_mend', 'circle_of_renewal', 'clear_spring', 'spring_tide', 'green_sickness', 'protective_ward', 'slow_water', 'thorn_ward', 'nettle_field', 'held_breath', 'there_and_back', 'burning_blades', 'called_home', 'wide_orbit', 'crossed_blades', 'parry', 'stuck_fast', 'frozen_blades', 'three_ways', 'closed_circle', 'every_blade', 'dead_center', 'one_for_each']::text[])
-- ⟦/metrics⟧
;

-- ── §2 THE DEFAULT MOVES ─────────────────────────────────────────────────────
delete from public.hr_hunt_role_rules;
insert into public.hr_hunt_role_rules (role, ord, slot) values
-- ⟦role-rules⟧
  ('healer', 0, '{"id":"d_greater_mend","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":70,"subject":"lowest"}],"join":"and"}'::jsonb),
  ('healer', 1, '{"id":"d_circle_of_renewal","action":{"type":"ability","id":"circle_of_renewal","store":"plain_water_rune"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"}],"join":"and"}'::jsonb),
  ('healer', 2, '{"id":"d_green_sickness","action":{"type":"ability","id":"green_sickness","store":"plain_poison_rune"},"conditions":[{"metric":"ally_hp_pct","op":"gte","value":70,"subject":"lowest"},{"metric":"self_mana_pct","op":"gte","value":40}],"join":"and"}'::jsonb),
  ('healer', 3, '{"id":"d_spring_tide","action":{"type":"ability","id":"spring_tide","store":"plain_water_rune"},"conditions":[{"metric":"party_hp_pct","op":"lt","value":85},{"metric":"in_fight","op":"eq","value":true},{"metric":"self_mana_pct","op":"gte","value":50}],"join":"and"}'::jsonb),
  ('healer', 4, '{"id":"d_clear_spring","action":{"type":"ability","id":"clear_spring","store":"plain_water_rune"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"}],"join":"and"}'::jsonb),
  ('mage', 0, '{"id":"d_fireball","action":{"type":"ability","id":"fireball","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('mage', 1, '{"id":"d_frost_lance","action":{"type":"ability","id":"frost_lance","store":"plain_ice_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('mage', 2, '{"id":"d_arcane_barrier","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}'::jsonb),
  ('mage', 3, '{"id":"d_hoarfrost","action":{"type":"ability","id":"hoarfrost","store":"plain_ice_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('mage', 4, '{"id":"d_ink_lash","action":{"type":"ability","id":"ink_lash"},"conditions":[],"join":"and"}'::jsonb),
  ('mage', 5, '{"id":"d_slow_rot","action":{"type":"ability","id":"slow_rot","store":"plain_poison_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('mage', 6, '{"id":"d_turn_the_page","action":{"type":"ability","id":"turn_the_page"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('mage', 7, '{"id":"d_last_page","action":{"type":"ability","id":"last_page"},"conditions":[],"join":"and"}'::jsonb),
  ('mage', 8, '{"id":"d_blood_ledger","action":{"type":"ability","id":"blood_ledger"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":75}],"join":"and"}'::jsonb),
  ('mage', 9, '{"id":"d_unwrite","action":{"type":"ability","id":"unwrite"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 0, '{"id":"d_power_strike","action":{"type":"ability","id":"power_strike"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 1, '{"id":"d_crack_plate","action":{"type":"ability","id":"crack_plate"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 2, '{"id":"d_shield_throw","action":{"type":"ability","id":"shield_throw"},"conditions":[{"metric":"enemy_attacking","op":"eq","value":true,"subject":"ranged"}],"join":"and"}'::jsonb),
  ('melee_dps', 3, '{"id":"d_turning_cut","action":{"type":"ability","id":"turning_cut"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 4, '{"id":"d_harrow","action":{"type":"ability","id":"harrow"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 5, '{"id":"d_rend","action":{"type":"ability","id":"rend","store":"plain_rupture_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 6, '{"id":"d_gash","action":{"type":"ability","id":"gash","store":"plain_rupture_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 7, '{"id":"d_stand_fast","action":{"type":"ability","id":"stand_fast"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}'::jsonb),
  ('melee_dps', 8, '{"id":"d_long_cut","action":{"type":"ability","id":"long_cut"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 9, '{"id":"d_full_circle","action":{"type":"ability","id":"full_circle"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 10, '{"id":"d_shackle","action":{"type":"ability","id":"shackle"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 11, '{"id":"d_gather_in","action":{"type":"ability","id":"gather_in"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 12, '{"id":"d_reap","action":{"type":"ability","id":"reap"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 13, '{"id":"d_crossed_blades","action":{"type":"ability","id":"crossed_blades"},"conditions":[{"metric":"target_winding_up","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 14, '{"id":"d_called_home","action":{"type":"ability","id":"called_home"},"conditions":[{"metric":"blades_away","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 15, '{"id":"d_wide_orbit","action":{"type":"ability","id":"wide_orbit"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":4}],"join":"and"}'::jsonb),
  ('melee_dps', 16, '{"id":"d_burning_blades","action":{"type":"ability","id":"burning_blades","store":"plain_fire_rune"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 17, '{"id":"d_there_and_back","action":{"type":"ability","id":"there_and_back"},"conditions":[{"metric":"blades_home","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('ranger', 0, '{"id":"d_hunters_mark","action":{"type":"ability","id":"hunters_mark"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 1, '{"id":"d_precision_shot","action":{"type":"ability","id":"precision_shot"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 2, '{"id":"d_raking_shot","action":{"type":"ability","id":"raking_shot"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}'::jsonb),
  ('ranger', 3, '{"id":"d_flame_volley","action":{"type":"ability","id":"flame_volley","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('ranger', 4, '{"id":"d_siege_bolt","action":{"type":"ability","id":"siege_bolt"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 5, '{"id":"d_skewer","action":{"type":"ability","id":"skewer"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('ranger', 6, '{"id":"d_firepot","action":{"type":"ability","id":"firepot","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('skirmisher', 0, '{"id":"d_pinning_throw","action":{"type":"ability","id":"pinning_throw"},"conditions":[],"join":"and"}'::jsonb),
  ('skirmisher', 1, '{"id":"d_impale","action":{"type":"ability","id":"impale"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('skirmisher', 2, '{"id":"d_spear_volley","action":{"type":"ability","id":"spear_volley"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('skirmisher', 3, '{"id":"d_hunters_resolve","action":{"type":"ability","id":"hunters_resolve"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":70}],"join":"and"}'::jsonb),
  ('skirmisher', 4, '{"id":"d_shield_brace","action":{"type":"ability","id":"shield_brace"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":75}],"join":"and"}'::jsonb),
  ('skirmisher', 5, '{"id":"d_finishing_throw","action":{"type":"ability","id":"finishing_throw"},"conditions":[{"metric":"target_hp_pct","op":"lt","value":35}],"join":"and"}'::jsonb),
  ('tank', 0, '{"id":"d_challenge","action":{"type":"ability","id":"challenge"},"conditions":[{"metric":"self_hp_pct","op":"gte","value":60}],"join":"and"}'::jsonb),
  ('tank', 1, '{"id":"d_shield_throw","action":{"type":"ability","id":"shield_throw"},"conditions":[{"metric":"enemy_attacking","op":"eq","value":true,"subject":"ranged"}],"join":"and"}'::jsonb),
  ('tank', 2, '{"id":"d_power_strike","action":{"type":"ability","id":"power_strike"},"conditions":[],"join":"and"}'::jsonb),
  ('tank', 3, '{"id":"d_stand_fast","action":{"type":"ability","id":"stand_fast"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}'::jsonb)
-- ⟦/role-rules⟧
;

-- ── §3 THE MOST EACH AREA ABILITY CAN HIT ────────────────────────────────────
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure), chr(13), '');
  c_was constant text := $o$'{"arrowfall": 25, "caltrops": 9, "cross_cut": 3, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "half_moon": 8, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 2, "limepot": 9, "lunge": 2, "nettle_field": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "skewer": 3, "spear_volley": 9, "turning_cut": 8, "windrow": 4}'::jsonb$o$;
  c_now constant text := $n$'{"arrowfall": 25, "called_home": 8, "caltrops": 9, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 2, "limepot": 9, "nettle_field": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "skewer": 3, "spear_volley": 9, "there_and_back": 3, "turning_cut": 8, "wide_orbit": 8, "windrow": 4}'::jsonb$n$;
begin
  if strpos(v_def, c_now) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) <> length(c_was) then
    raise exception 'PRECONDITION: hr_hunt_place_bar does not hold the last list once: re-derive this file'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
do $$
declare v jsonb; r record; t text; w text;
begin
  foreach w in array array['blades_home', 'blades_away'] loop
    t := public.hr_hunt_cond_check(jsonb_build_object('metric', w, 'op', 'gte', 'value', 2), false);
    if t is not null then raise exception 'VERIFY: % at 2 or more was refused: %', w, t; end if;
    if public.hr_hunt_cond_check(jsonb_build_object('metric', w, 'op', 'gte', 'value', 9), false) is null then raise exception 'VERIFY: nine of % were taken', w; end if;
  end loop;
  if public.hr_hunt_cond_check('{"metric":"last_move","op":"eq","value":"called_home"}'::jsonb, false) is not null then raise exception 'VERIFY: Called Home as the last skill used was refused'; end if;
  if public.hr_hunt_cond_check('{"metric":"last_move","op":"eq","value":"meteor"}'::jsonb, false) is null then raise exception 'VERIFY: a skill nobody has was taken'; end if;
  for r in select role, ord, slot from public.hr_hunt_role_rules order by role, ord loop
    v := public.hr_hunt_slot_check(r.slot);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the % default slot % is refused: %', r.role, r.ord, v; end if;
  end loop;
  select string_agg(distinct x.weapon_type, ', ') into t from public.hr_hunt_weapon_roles x
   where x.discipline is not null
     and not exists (select 1 from public.hr_hunt_role_rules q join public.hr_hunt_abilities ab on ab.ability_id = q.slot->'action'->>'id'
                      where q.role = x.roles[1] and x.discipline = any (ab.disciplines));
  if t is not null then raise exception 'VERIFY: no default move for the weapon type(s) %', t; end if;
  if exists (select 1 from public.hr_hunt_weapon_roles where discipline = 'sword') then raise exception 'VERIFY: a hero can still fight as the sword alone'; end if;
  if has_function_privilege('anon', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute') then raise exception 'VERIFY: a client may call hr_hunt_place_bar'; end if;
end $$;
