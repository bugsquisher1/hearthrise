-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2940-targets-in-range.sql: "TARGETS IN RANGE" AND "TARGETS HIT" ARE TWO ACTION-BAR CONDITIONS, AND ONE FOR UNWRITE
--
-- STATUS: supabase/migration-notes/2940-targets-in-range.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). It runs after 2775 and after any other full replace of the metric rows: re-derive
-- the block from the merged registry (below) when a lane between them changed it. Before the client that saves them; the engine reads none of these rows.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY (owner 2026-12-25): the window called enemies_in_aoe "Targets in Range", and it counts what one cast would hit: 1 on a single-target
--   ability, so "at least 3" on Unwrite was never used.
-- hr_hunt_condition_metrics  ⟦metrics⟧ full replace from src/data/condition-metrics.js (`node tests/hunt-core/conditions.mjs --print`, pinned
--   equal by its sql-rows): enemies_in_range (a count, 0 to 25) and target_resists_party (yes or no) are new, both a slot's own (slot_only); every
--   other row is what 2775 wrote. enemies_in_aoe stays: it is "Targets Hit".
-- SAVED BARS: none is rewritten. The engine and the page read enemies_in_aoe on an action that hits one as enemies_in_range
--   (src/core/hunt/conditions.js, src/session/played-slot.js), and the player's next Save writes it so.
-- No function body, grant, table or player row moves. EXPLOIT SURFACE: none new, a condition only decides when a hero casts, and each is checked
-- by the existing hr_hunt_cond_check.
-- REVERSIBILITY: re-apply the metric block of 2775-boss-attack-conditions.sql; a slot that saved one of the two is then refused at its next save.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_condition_metrics') is null or to_regprocedure('public.hr_hunt_cond_check(jsonb,boolean)') is null then
    raise exception 'PRECONDITION: hr_hunt_condition_metrics and hr_hunt_cond_check must exist'; end if;
  if not exists (select 1 from public.hr_hunt_condition_metrics where metric = 'party_cursed') then
    raise exception 'PRECONDITION: apply 2775-boss-attack-conditions.sql first'; end if;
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
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast', 'mend', 'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'lunge', 'kindled_edge', 'cross_cut', 'turning_cut', 'reprisal', 'parry', 'press_on', 'rimed_edge', 'half_moon', 'measured_guard', 'crack_plate', 'dig_in', 'anvil_drop', 'quake_line', 'grudge', 'harrow', 'red_harvest', 'rend', 'gash', 'butchers_cut', 'windrow', 'red_wager', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'bind_wounds', 'barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'caltrops', 'limepot', 'dug_in', 'pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground', 'reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf', 'ink_lash', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'ember_dart', 'hailfall', 'ember_bed', 'hush', 'greater_mend', 'circle_of_renewal', 'clear_spring', 'spring_tide', 'green_sickness', 'protective_ward', 'slow_water', 'thorn_ward', 'nettle_field', 'held_breath']::text[])
-- ⟦/metrics⟧
;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
do $$
declare t text;
begin
  if (select count(*) from public.hr_hunt_condition_metrics) <> 31 then
    raise exception 'VERIFY: % metric rows, want 31', (select count(*) from public.hr_hunt_condition_metrics); end if;
  -- each new test passes as a slot's condition and is refused in a stop rule, which has no slot to read
  t := public.hr_hunt_cond_check('{"metric":"enemies_in_range","op":"gte","value":3}'::jsonb, false);
  if t is not null then raise exception 'VERIFY: 3 targets in range was refused: %', t; end if;
  t := public.hr_hunt_cond_check('{"metric":"target_resists_party","op":"eq","value":true}'::jsonb, false);
  if t is not null then raise exception 'VERIFY: target_resists_party was refused: %', t; end if;
  if public.hr_hunt_cond_check('{"metric":"enemies_in_range","op":"gte","value":3}'::jsonb, true) is null
     or public.hr_hunt_cond_check('{"metric":"target_resists_party","op":"eq","value":true}'::jsonb, true) is null then
    raise exception 'VERIFY: a stop rule took a test that reads a slot'; end if;
  -- out of range, or the wrong kind of value
  if public.hr_hunt_cond_check('{"metric":"enemies_in_range","op":"gte","value":26}'::jsonb, false) is null
     or public.hr_hunt_cond_check('{"metric":"enemies_in_range","op":"eq","value":true}'::jsonb, false) is null
     or public.hr_hunt_cond_check('{"metric":"target_resists_party","op":"eq","value":3}'::jsonb, false) is null then
    raise exception 'VERIFY: a bad value was taken'; end if;
  -- the kept one still stands
  t := public.hr_hunt_cond_check('{"metric":"enemies_in_aoe","op":"gte","value":2}'::jsonb, false);
  if t is not null then raise exception 'VERIFY: 2 targets hit was refused: %', t; end if;
end $$;
