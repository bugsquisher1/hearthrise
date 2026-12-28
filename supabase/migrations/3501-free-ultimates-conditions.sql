-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3501-free-ultimates-conditions.sql: THE BAR'S CONDITIONS FOR THE GOLD BUTTONS
--
-- STATUS: supabase/migration-notes/3501-free-ultimates-conditions.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). It runs after 3500 (the abilities it names) and after any other full replace of the metric rows: re-derive
-- the block from the merged registry (below) when a lane between them changed it. AFTER the hr-accrue deploy (3500 carries
-- 3430's rune rows, which the older engine can't play) and BEFORE the client that saves it.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- hr_hunt_condition_metrics  ⟦metrics⟧ full replace from src/data/condition-metrics.js (`node tests/hunt-core/conditions.mjs --print`, pinned equal by its
--   sql-rows): four new ones, enemy_strong, strong_fallen, target_cursed and enemies_shooting, and last_move may name every Ultimate Ability.
-- hr_hunt_place_bar  the list of the most each area ability can hit gains the nine Ultimate Abilities that strike an area (Impale's own rises to 3 with it), so a saved
--   "at least this many" still fits when a slot plays it. Read only.
-- No other function, grant, table or player row moves. EXPLOIT SURFACE: none new, a condition only decides when a hero casts, and each is checked
-- by the existing hr_hunt_cond_check.
-- REVERSIBILITY: re-apply the metric block of 3181-tree-abilities-conditions.sql; a slot that saved one of these is then refused at its next save.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_condition_metrics') is null or to_regprocedure('public.hr_hunt_cond_check(jsonb,boolean)') is null then
    raise exception 'PRECONDITION: hr_hunt_condition_metrics and hr_hunt_cond_check must exist'; end if;
  if not exists (select 1 from public.hr_hunt_abilities where ability_id = 'loose_binding') then
    raise exception 'PRECONDITION: apply 3500-free-ultimates-hunt-sessions-catalogue.generated.sql first'; end if;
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
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast', 'mend', 'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'shield_throw', 'battering_ram', 'give_it_back', 'get_behind_me', 'lunge', 'kindled_edge', 'cross_cut', 'turning_cut', 'reprisal', 'parry', 'press_on', 'rimed_edge', 'half_moon', 'measured_guard', 'crack_plate', 'dig_in', 'anvil_drop', 'quake_line', 'grudge', 'twice_the_size', 'topple', 'hammerfall', 'harrow', 'red_harvest', 'rend', 'gash', 'butchers_cut', 'windrow', 'bleed_them_dry', 'let_fly', 'not_yet', 'red_wager', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'bind_wounds', 'barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'straight_through', 'short_fuse', 'sentry_turret', 'powder_keg', 'bowled_over', 'all_together', 'caltrops', 'limepot', 'dug_in', 'pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground', 'dont_let_go', 'tear_loose', 'thrown_back', 'reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf', 'dead_weight', 'scarecrow', 'harvest_supper', 'ink_lash', 'crossed_out', 'back_from_the_page', 'loose_binding', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'ember_dart', 'hailfall', 'ember_bed', 'white_out', 'hush', 'reflection', 'living_flame', 'greater_mend', 'circle_of_renewal', 'clear_spring', 'spring_tide', 'green_sickness', 'protective_ward', 'slow_water', 'thorn_ward', 'nothing_wasted', 'turned_to_a_toad', 'breaking_wave', 'nettle_field', 'held_breath']::text[])
-- ⟦/metrics⟧
;

-- ── §1b THE AREA SIZES A SAVED COUNT IS FITTED TO ────────────────────────────
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure), chr(13), '');
  c_was constant text := $o$'{"arrowfall": 25, "caltrops": 9, "cross_cut": 3, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "half_moon": 8, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 2, "limepot": 9, "lunge": 2, "nettle_field": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "skewer": 3, "spear_volley": 9, "turning_cut": 8, "windrow": 4}'::jsonb$o$;
  c_now constant text := $n$'{"arrowfall": 25, "battering_ram": 8, "bleed_them_dry": 8, "bowled_over": 25, "caltrops": 9, "cross_cut": 3, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "half_moon": 8, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 3, "limepot": 9, "living_flame": 9, "lunge": 2, "nettle_field": 9, "nothing_wasted": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "scarecrow": 25, "short_fuse": 25, "skewer": 3, "spear_volley": 9, "tear_loose": 25, "turning_cut": 8, "white_out": 25, "windrow": 4}'::jsonb$n$;
begin
  if strpos(v_def, c_now) > 0 or strpos(v_def, 'SPIRIT-BLADES-BAR (3575)') > 0 then return; end if;   -- 3575 holds this list and more
  if (length(v_def) - length(replace(v_def, c_was, ''))) <> length(c_was) then
    raise exception 'PRECONDITION: hr_hunt_place_bar does not hold 2635-late-area-counts.sql''s list once: apply it first, or re-derive this file'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
do $$
declare t text; w text;
begin
  if (select count(*) from public.hr_hunt_condition_metrics) <> 36 then
    raise exception 'VERIFY: % metric rows, want 36', (select count(*) from public.hr_hunt_condition_metrics); end if;
  foreach w in array array['hammerfall', 'let_fly', 'short_fuse', 'breaking_wave', 'living_flame', 'harvest_supper', 'bowled_over', 'tear_loose', 'loose_binding', 'scarecrow', 'powder_keg', 'dont_let_go', 'thrown_back', 'crossed_out', 'back_from_the_page', 'turned_to_a_toad', 'twice_the_size', 'reflection', 'dead_weight', 'battering_ram', 'straight_through', 'sentry_turret', 'not_yet', 'white_out', 'topple'] loop
    t := public.hr_hunt_cond_check(jsonb_build_object('metric', 'last_move', 'op', 'eq', 'value', w), false);
    if t is not null then raise exception 'VERIFY: % as the last skill used was refused: %', w, t; end if;
  end loop;
  if public.hr_hunt_cond_check('{"metric":"last_move","op":"eq","value":"meteor"}'::jsonb, false) is null then
    raise exception 'VERIFY: a skill nobody has was taken'; end if;
  foreach w in array array['enemy_strong', 'strong_fallen', 'target_cursed'] loop
    t := public.hr_hunt_cond_check(jsonb_build_object('metric', w, 'op', 'eq', 'value', true), false);
    if t is not null then raise exception 'VERIFY: the condition % was refused: %', w, t; end if;
  end loop;
  t := public.hr_hunt_cond_check('{"metric":"enemies_shooting","op":"gte","value":2}'::jsonb, false);
  if t is not null then raise exception 'VERIFY: enemies shooting was refused: %', t; end if;
  -- the last full replace's own still stand
  t := public.hr_hunt_cond_check('{"metric":"enemy_attacking","op":"eq","value":true,"subject":"ranged"}'::jsonb, false);
  if t is not null then raise exception 'VERIFY: an enemy attacking a ranged hero was refused: %', t; end if;
end $$;
