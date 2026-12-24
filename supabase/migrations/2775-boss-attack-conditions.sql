-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2775-boss-attack-conditions.sql — SIX ACTION-BAR CONDITIONS FOR THE LATER BOSSES' ATTACKS (the boss fights after the Rat
-- King's: Rook the Poacher, Chief Coppercap, Captain Hask, Smolder and Lord Krell).
--
-- STATUS: supabase/migration-notes/2775-boss-attack-conditions.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). It runs after 2770 and after any other full replace of the metric rows: re-derive
-- the block from the merged registry (below) when a lane between them changed it.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- hr_hunt_condition_metrics  ⟦metrics⟧ full replace from src/data/condition-metrics.js (`node tests/hunt-core/conditions.mjs --print`, pinned
--   equal by its sql-rows): enemy_charging, enemy_aiming, enemy_calling, enemy_mirror, enemy_raised and party_cursed are new, each a yes/no test.
--   The first five aim a slot and never hold it back, so a stop rule may not use them (slot_only); every other row is what 2770 wrote.
-- No function body, grant, table or player row moves. EXPLOIT SURFACE: none new, a condition only decides when a hero casts, and each is checked
-- by the existing hr_hunt_cond_check. The Action Bar offers none of them until its boss uses his attacks (src/data/foe-attacks.js ATTACK_SWITCH).
-- REVERSIBILITY: re-apply the metric block of 2770-attack-conditions.sql; a bar that saved one of the six then reads that slot empty.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_condition_metrics') is null or to_regprocedure('public.hr_hunt_cond_check(jsonb,boolean)') is null then
    raise exception 'PRECONDITION: hr_hunt_condition_metrics and hr_hunt_cond_check must exist'; end if;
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
  ('enemies_in_aoe', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 25, '{}'::text[], true, '{}'::text[]),
  ('party_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('enemy_casting', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 8, array['self', 'any']::text[], false, '{}'::text[]),
  ('in_fight', 'bool', array['eq']::text[], null, null, '{}'::text[], false, '{}'::text[]),
  ('target_weak', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
  ('target_resists', 'bool', array['eq']::text[], null, null, '{}'::text[], true, '{}'::text[]),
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
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast', 'mend', 'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'lunge', 'kindled_edge', 'cross_cut', 'turning_cut', 'reprisal', 'parry', 'press_on', 'rimed_edge', 'half_moon', 'measured_guard', 'crack_plate', 'dig_in', 'anvil_drop', 'quake_line', 'grudge', 'harrow', 'red_harvest', 'rend', 'gash', 'butchers_cut', 'windrow', 'red_wager', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'bind_wounds', 'barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'caltrops', 'limepot', 'dug_in', 'pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground', 'reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf', 'ink_lash', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'ember_dart', 'hailfall', 'ember_bed', 'hush', 'greater_mend', 'circle_of_renewal', 'clear_spring', 'spring_tide', 'green_sickness', 'protective_ward', 'slow_water', 'thorn_ward', 'nettle_field', 'held_breath']::text[])
-- ⟦/metrics⟧
;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
-- Each new test passes the server's own check as a slot's condition, the five that aim are refused in a stop rule, and each refuses what is not
-- a yes/no; a kept one still passes both.
do $$
declare m text; t text;
begin
  if (select count(*) from public.hr_hunt_condition_metrics) <> 29 then
    raise exception 'VERIFY: % metric rows, want 29', (select count(*) from public.hr_hunt_condition_metrics); end if;
  foreach m in array array['enemy_charging', 'enemy_aiming', 'enemy_calling', 'enemy_mirror', 'enemy_raised', 'party_cursed', 'party_poisoned'] loop
    t := public.hr_hunt_cond_check(jsonb_build_object('metric', m, 'op', 'eq', 'value', true), false);
    if t is not null then raise exception 'VERIFY: % was refused as a slot condition: %', m, t; end if;
    t := public.hr_hunt_cond_check(jsonb_build_object('metric', m, 'op', 'eq', 'value', true), true);
    if (t is null) <> (m in ('party_cursed', 'party_poisoned')) then raise exception 'VERIFY: % in a stop rule answers %', m, t; end if;
    if public.hr_hunt_cond_check(jsonb_build_object('metric', m, 'op', 'eq', 'value', 3), false) is null
       or public.hr_hunt_cond_check(jsonb_build_object('metric', m, 'op', 'gt', 'value', true), false) is null then
      raise exception 'VERIFY: % takes a number or a comparison', m; end if;
  end loop;
end $$;
