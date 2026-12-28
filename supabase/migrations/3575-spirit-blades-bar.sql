-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3575-spirit-blades-bar.sql: SPIRIT BLADES ON THE ACTION BAR
--
-- STATUS: supabase/migration-notes/3575-spirit-blades-bar.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), right after 3571 (the abilities) and after any other full replace of the two tables
--   below: re-derive both blocks from the merged code (`node tests/hunt-core/conditions.mjs --print`, pinned equal by its sql-rows). AFTER the
--   hr-accrue deploy (3430's rune rows, which an older engine cannot play) and BEFORE the client that saves them.
-- hr_hunt_condition_metrics  ⟦metrics⟧ full replace: Blades Home and Blades Away, and the last skill used may be one of Spirit Blades'.
-- hr_hunt_role_rules         ⟦role-rules⟧ full replace: the default moves of a hero with no bar of its own, Spirit Blades' five in the Melee set, the
--   sword alone's out (a sword held without a shield plays Sword and Shield's).
-- hr_hunt_place_bar          read only: the most each area ability can hit, with Spirit Blades', and a saved slot of a move no weapon has is empty.
-- hr_hunt_ultimates          3504's list restated whole with Every Blade, Dead Center and One for Each. Internal, same signature and grants.
-- No player row moves. EXPLOIT SURFACE: none new, a condition only decides when a hero casts and each is checked by hr_hunt_cond_check.
-- REVERSIBILITY: re-apply 3501's metrics and list, 2860's, 3082's and 3432's role rules and 3504's hr_hunt_ultimates.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('public.hr_hunt_cond_check(jsonb,boolean)') is null or to_regprocedure('public.hr_hunt_slot_check(jsonb)') is null then
    raise exception 'PRECONDITION: hr_hunt_cond_check and hr_hunt_slot_check must exist'; end if;
  if not exists (select 1 from public.hr_hunt_abilities where ability_id = 'crossed_blades' and disciplines = array['spirit_blades']::text[]) then
    raise exception 'PRECONDITION: apply 3571-spirit-blades-hunt-sessions-catalogue first'; end if;
end $mig$;

-- ── §1 THE CONDITION METRICS ─────────────────────────────────────────────────
-- WHOLE-LIST GUARD: hr_hunt_condition_metrics, hr_hunt_role_rules
-- (tools/lib/whole-list.mjs). The keys these lists hold now; the end of the file refuses if one is gone and not named as cut.
create temp table if not exists whole_list_was (list text not null, cols text not null, k text not null);
do $wl$
declare
  v_t text; v_c text;
begin
  if exists (select 1 from pg_temp.whole_list_was) then raise exception 'whole list: this session still holds the keys of another file'; end if;
  foreach v_t in array array['hr_hunt_condition_metrics', 'hr_hunt_role_rules']::text[] loop
    if to_regclass('public.' || v_t) is null then continue; end if;
    select string_agg(format('%I::text', a.attname), ', ' order by k.ord) into v_c
      from pg_index i cross join lateral unnest(i.indkey::int2[]) with ordinality k(attnum, ord)
      join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
     where i.indrelid = to_regclass('public.' || v_t) and i.indisprimary;
    if v_c is null then raise exception 'whole list: public.% has no primary key, so its rows cannot be told apart', v_t; end if;
    execute format('insert into pg_temp.whole_list_was select %L, %L, concat_ws(''/'', %s) from public.%I', v_t, v_c, v_c, v_t);
  end loop;
end $wl$;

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
  ('enemy_strong', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('target_cursed', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('strong_fallen', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('enemies_shooting', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 25, '{}'::text[], false, '{}'::text[]),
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
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast', 'mend', 'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'shield_throw', 'battering_ram', 'give_it_back', 'get_behind_me', 'turning_cut', 'crack_plate', 'dig_in', 'anvil_drop', 'quake_line', 'grudge', 'twice_the_size', 'topple', 'hammerfall', 'harrow', 'red_harvest', 'rend', 'gash', 'butchers_cut', 'windrow', 'bleed_them_dry', 'let_fly', 'not_yet', 'red_wager', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'bind_wounds', 'barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'straight_through', 'short_fuse', 'sentry_turret', 'powder_keg', 'bowled_over', 'all_together', 'caltrops', 'limepot', 'dug_in', 'pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground', 'dont_let_go', 'tear_loose', 'thrown_back', 'reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf', 'dead_weight', 'scarecrow', 'harvest_supper', 'ink_lash', 'crossed_out', 'back_from_the_page', 'loose_binding', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'ember_dart', 'hailfall', 'ember_bed', 'white_out', 'hush', 'reflection', 'living_flame', 'greater_mend', 'circle_of_renewal', 'clear_spring', 'spring_tide', 'green_sickness', 'protective_ward', 'slow_water', 'thorn_ward', 'nothing_wasted', 'turned_to_a_toad', 'breaking_wave', 'nettle_field', 'held_breath', 'there_and_back', 'burning_blades', 'called_home', 'wide_orbit', 'crossed_blades', 'parry', 'stuck_fast', 'frozen_blades', 'three_ways', 'closed_circle', 'every_blade', 'dead_center', 'one_for_each']::text[])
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
  ('melee_dps', 9, '{"id":"d_full_circle","action":{"type":"ability","id":"full_circle","store":"plain_rupture_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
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
  ('skirmisher', 1, '{"id":"d_impale","action":{"type":"ability","id":"impale","store":"plain_rupture_rune"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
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
  c_was constant text := $o$'{"arrowfall": 25, "battering_ram": 8, "bleed_them_dry": 8, "bowled_over": 25, "caltrops": 9, "cross_cut": 3, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "half_moon": 8, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 3, "limepot": 9, "living_flame": 9, "lunge": 2, "nettle_field": 9, "nothing_wasted": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "scarecrow": 25, "short_fuse": 25, "skewer": 3, "spear_volley": 9, "tear_loose": 25, "turning_cut": 8, "white_out": 25, "windrow": 4}'::jsonb$o$;
  c_now constant text := $n$'{"arrowfall": 25, "battering_ram": 8, "bleed_them_dry": 8, "bowled_over": 25, "called_home": 8, "caltrops": 9, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 3, "limepot": 9, "living_flame": 9, "nettle_field": 9, "nothing_wasted": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "scarecrow": 25, "short_fuse": 25, "skewer": 3, "spear_volley": 9, "tear_loose": 25, "there_and_back": 3, "turning_cut": 8, "white_out": 25, "wide_orbit": 8, "windrow": 4}'::jsonb$n$;
begin
  if strpos(v_def, c_now) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) <> length(c_was) then
    raise exception 'PRECONDITION: hr_hunt_place_bar does not hold the last list once: re-derive this file'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- A saved slot of an ability no weapon has (the sword alone's Parry) plays nothing, so it holds no place: the default moves stand there, as the
-- engine plays them (src/core/hunt/conditions.js placeBar). Without this the page showed a dead Parry while the fight played the default moves.
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure), chr(13), '');
  c_was constant text := $o$    v_list := v_list || jsonb_build_array(v_d);
  end loop;$o$;
  c_now constant text := $n$    -- SPIRIT-BLADES-BAR (3575): a move no weapon has holds no place
    if v_d->'action'->>'type' = 'ability' and not exists (select 1 from public.hr_hunt_abilities ab where ab.ability_id = v_d->'action'->>'id') then v_d := 'null'::jsonb; end if;
$n$ || c_was;
begin
  if strpos(v_def, 'SPIRIT-BLADES-BAR (3575)') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) <> length(c_was) then
    raise exception 'PRECONDITION: hr_hunt_place_bar does not place a saved slot as 1933-weapon-abilities-bar.sql wrote it: re-derive this file'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- ── §3b THE THREE ULTIMATE ABILITIES A BAR SHOWS (3504's list, whole: pinned equal by tests/start-food.mjs SF-ULT) ──
create or replace function public.hr_hunt_ultimates()
returns jsonb language sql immutable set search_path = public, pg_catalog as $fn$
  select $j$[
{"id":"battering_ram","tree":"vanguard","disc":["shield"],"blocks":["power_strike","shield_bash","give_it_back","get_behind_me"],"slot":{"id":"d_battering_ram","action":{"type":"ability","id":"battering_ram"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"give_it_back","tree":"gatehouse","disc":["shield"],"blocks":["flame_strike","rime_strike","battering_ram","get_behind_me"],"slot":{"id":"d_give_it_back","action":{"type":"ability","id":"give_it_back"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"get_behind_me","tree":"shieldwall","disc":["shield"],"blocks":["shelter","iron_wall","battering_ram","give_it_back"],"slot":{"id":"d_get_behind_me","action":{"type":"ability","id":"get_behind_me"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":70,"subject":"lowest"}],"join":"and"}},
{"id":"twice_the_size","tree":"anvil","disc":["club"],"blocks":["turning_cut","quake_line","topple","hammerfall"],"slot":{"id":"d_twice_the_size","action":{"type":"ability","id":"twice_the_size"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"topple","tree":"siege","disc":["club"],"blocks":["turning_cut","quake_line","twice_the_size","hammerfall"],"slot":{"id":"d_topple","action":{"type":"ability","id":"topple"},"conditions":[{"metric":"enemy_strong","op":"eq","value":true}],"join":"and"}},
{"id":"hammerfall","tree":"landslide","disc":["club"],"blocks":["turning_cut","quake_line","twice_the_size","topple"],"slot":{"id":"d_hammerfall","action":{"type":"ability","id":"hammerfall"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"bleed_them_dry","tree":"bloodletting","disc":["dual_axe"],"blocks":["harrow","windrow","let_fly","not_yet"],"slot":{"id":"d_bleed_them_dry","action":{"type":"ability","id":"bleed_them_dry"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3},{"metric":"target_stacks","op":"gte","value":2,"subject":"bleed"}],"join":"and"}},
{"id":"let_fly","tree":"thresher","disc":["dual_axe"],"blocks":["harrow","windrow","bleed_them_dry","not_yet"],"slot":{"id":"d_let_fly","action":{"type":"ability","id":"let_fly"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"not_yet","tree":"old_scars","disc":["dual_axe"],"blocks":["red_harvest","bleed_them_dry","let_fly","red_wager"],"slot":{"id":"d_not_yet","action":{"type":"ability","id":"not_yet"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":25}],"join":"and"}},
{"id":"straight_through","tree":"long_shot","disc":["ranged"],"blocks":["raking_shot","arrowfall","short_fuse","all_together"],"slot":{"id":"d_straight_through","action":{"type":"ability","id":"straight_through"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}},
{"id":"short_fuse","tree":"arrow_storm","disc":["ranged"],"blocks":["raking_shot","arrowfall","straight_through","all_together"],"slot":{"id":"d_short_fuse","action":{"type":"ability","id":"short_fuse"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"sentry_turret","tree":"long_watch","disc":["crossbow"],"blocks":["skewer","powder_keg","bowled_over","caltrops"],"slot":{"id":"d_sentry_turret","action":{"type":"ability","id":"sentry_turret"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"powder_keg","tree":"breach","disc":["crossbow"],"blocks":["skewer","sentry_turret","bowled_over","caltrops"],"slot":{"id":"d_powder_keg","action":{"type":"ability","id":"powder_keg"},"conditions":[{"metric":"target_hp_pct","op":"gte","value":60},{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"bowled_over","tree":"firing_line","disc":["crossbow"],"blocks":["skewer","sentry_turret","powder_keg","caltrops"],"slot":{"id":"d_bowled_over","action":{"type":"ability","id":"bowled_over"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"all_together","tree":"pathfinder","disc":["ranged"],"blocks":["flame_volley","rime_volley","straight_through","short_fuse"],"slot":{"id":"d_all_together","action":{"type":"ability","id":"all_together"},"conditions":[{"metric":"enemy_strong","op":"eq","value":true}],"join":"and"}},
{"id":"dont_let_go","tree":"long_throw","disc":["javelin"],"blocks":["impale","barbed_spear","tear_loose","thrown_back"],"slot":{"id":"d_dont_let_go","action":{"type":"ability","id":"dont_let_go"},"conditions":[{"metric":"enemy_attacking","op":"eq","value":true,"subject":"ranged"}],"join":"and"}},
{"id":"tear_loose","tree":"pinned_down","disc":["javelin"],"blocks":["spear_volley","dont_let_go","thrown_back"],"slot":{"id":"d_tear_loose","action":{"type":"ability","id":"tear_loose"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"thrown_back","tree":"rear_guard","disc":["javelin"],"blocks":["shield_brace","hold_ground","dont_let_go","tear_loose"],"slot":{"id":"d_thrown_back","action":{"type":"ability","id":"thrown_back"},"conditions":[{"metric":"enemies_shooting","op":"gte","value":2}],"join":"and"}},
{"id":"dead_weight","tree":"short_chain","disc":["scythe"],"blocks":["long_cut","far_hook","scarecrow","harvest_supper"],"slot":{"id":"d_dead_weight","action":{"type":"ability","id":"dead_weight"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"scarecrow","tree":"harvest","disc":["scythe"],"blocks":["full_circle","harvest_ring","dead_weight","harvest_supper"],"slot":{"id":"d_scarecrow","action":{"type":"ability","id":"scarecrow"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"harvest_supper","tree":"full_barn","disc":["scythe"],"blocks":["gather_in","last_sheaf","dead_weight","scarecrow"],"slot":{"id":"d_harvest_supper","action":{"type":"ability","id":"harvest_supper"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"crossed_out","tree":"broken_seals","disc":["grimoire"],"blocks":["ink_lash","back_from_the_page","loose_binding"],"slot":{"id":"d_crossed_out","action":{"type":"ability","id":"crossed_out"},"conditions":[{"metric":"target_hp_pct","op":"lt","value":50}],"join":"and"}},
{"id":"back_from_the_page","tree":"red_ledger","disc":["grimoire"],"blocks":["crossed_out","loose_binding","turn_the_page"],"slot":{"id":"d_back_from_the_page","action":{"type":"ability","id":"back_from_the_page"},"conditions":[{"metric":"strong_fallen","op":"eq","value":true}],"join":"and"}},
{"id":"loose_binding","tree":"spreading_ink","disc":["grimoire"],"blocks":["crossed_out","back_from_the_page","turn_the_page"],"slot":{"id":"d_loose_binding","action":{"type":"ability","id":"loose_binding"},"conditions":[{"metric":"target_cursed","op":"eq","value":true},{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"white_out","tree":"deep_frost","disc":["destruction"],"blocks":["hoarfrost","ember_bed","reflection","living_flame"],"slot":{"id":"d_white_out","action":{"type":"ability","id":"white_out"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}},
{"id":"reflection","tree":"still_water","disc":["destruction"],"blocks":["hoarfrost","ember_bed","white_out","living_flame"],"slot":{"id":"d_reflection","action":{"type":"ability","id":"reflection"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"living_flame","tree":"wildfire","disc":["destruction"],"blocks":["hoarfrost","ember_bed","white_out","reflection"],"slot":{"id":"d_living_flame","action":{"type":"ability","id":"living_flame"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}},
{"id":"nothing_wasted","tree":"reckoning","disc":["restoration"],"blocks":["green_sickness","turned_to_a_toad","breaking_wave","nettle_field"],"slot":{"id":"d_nothing_wasted","action":{"type":"ability","id":"nothing_wasted"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}},
{"id":"turned_to_a_toad","tree":"withering","disc":["restoration"],"blocks":["protective_ward","thorn_ward","nothing_wasted","breaking_wave"],"slot":{"id":"d_turned_to_a_toad","action":{"type":"ability","id":"turned_to_a_toad"},"conditions":[{"metric":"enemy_casting","op":"gte","value":1,"subject":"any"}],"join":"and"}},
{"id":"breaking_wave","tree":"hearthkeeper","disc":["restoration"],"blocks":["protective_ward","thorn_ward","nothing_wasted","turned_to_a_toad"],"slot":{"id":"d_breaking_wave","action":{"type":"ability","id":"breaking_wave"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"},{"metric":"enemies_in_range","op":"gte","value":2}],"join":"and"}},
{"id":"every_blade","tree":"pinwheel","disc":["spirit_blades"],"blocks":["wide_orbit","three_ways","dead_center","one_for_each"],"slot":{"id":"d_every_blade","action":{"type":"ability","id":"every_blade"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}},
{"id":"dead_center","tree":"true_flight","disc":["spirit_blades"],"blocks":["there_and_back","stuck_fast","every_blade","one_for_each"],"slot":{"id":"d_dead_center","action":{"type":"ability","id":"dead_center"},"conditions":[{"metric":"enemy_strong","op":"eq","value":true}],"join":"and"}},
{"id":"one_for_each","tree":"near_at_hand","disc":["spirit_blades"],"blocks":["burning_blades","frozen_blades","every_blade","dead_center"],"slot":{"id":"d_one_for_each","action":{"type":"ability","id":"one_for_each"},"conditions":[{"metric":"enemies_in_range","op":"gte","value":3}],"join":"and"}}
]$j$::jsonb
$fn$;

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
  if jsonb_array_length(public.hr_hunt_ultimates()) <> 33 then raise exception 'VERIFY: % Ultimate Abilities, want 33', jsonb_array_length(public.hr_hunt_ultimates()); end if;
  for v in select value from jsonb_array_elements(public.hr_hunt_ultimates()) where value->'disc' ? 'spirit_blades' loop
    if not (public.hr_hunt_slot_check(v->'slot')->>'ok')::boolean then raise exception 'VERIFY: the slot of % is refused: %', v->>'id', public.hr_hunt_slot_check(v->'slot'); end if;
    if public.hr_talent_ultimate_on('[]'::jsonb, 'spirit_blades', jsonb_build_object(v->>'tree', 8))->0->'action'->>'id' is distinct from v->>'id' then raise exception 'VERIFY: % is not shown on the bar of its tree', v->>'id'; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_hunt_ultimates()', 'execute') or has_function_privilege('authenticated', 'public.hr_hunt_ultimates()', 'execute') then raise exception 'VERIFY: a client may call hr_hunt_ultimates'; end if;
  if has_function_privilege('anon', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute') then raise exception 'VERIFY: a client may call hr_hunt_place_bar'; end if;
end $$;

-- WHOLE-LIST GUARD, the end: every key the lists held is still there, or named here as cut.
do $wl$
declare
  r record; v_gone text[]; v_bad text := '';
begin
  for r in select distinct list, cols from pg_temp.whole_list_was order by list loop
    execute format('select array_agg(w.k order by w.k) from pg_temp.whole_list_was w where w.list = %L
        and not exists (select 1 from public.%I t where concat_ws(''/'', %s) = w.k)
        and (w.list, w.k) not in (%s)', r.list, r.list, r.cols, $cuts$select null::text, null::text where false$cuts$) into v_gone;
    if v_gone is not null then
      v_bad := v_bad || format(' %s: %s row(s) (%s)', r.list, cardinality(v_gone), array_to_string(v_gone[1:8], ', '));
    end if;
  end loop;
  if v_bad <> '' then
    raise exception 'whole list: this file would erase rows it does not know.%', v_bad
      using hint = 'Another branch added them. Merge it and write the list again, or name a key you cut in the sidecar (tools/lib/whole-list.mjs).';
  end if;
end $wl$;
drop table pg_temp.whole_list_was;
