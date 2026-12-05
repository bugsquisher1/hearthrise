-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1145-undertow-cut.sql — UNDERTOW IS CUT: THE HEALER'S DEFAULT SET AND THE LAST-MOVE TEST LOSE IT, AND A BAR THAT
-- STILL NAMES IT READS WITHOUT IT (lane/undertow-road, the game designer with systems, 2026-12-05).
--
-- STATUS: supabase/migration-notes/1145-undertow-cut.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1143-undertow-cut-hunt-sessions-catalogue.generated.sql (hr_hunt_abilities
-- holds no Undertow, which §4 (c) reads) and 1144-undertow-cut-rune-spells.generated.sql (hr_hunt_rune_spells() holds none).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- docs/design/redesign/23-spell-audit.md section 4 and its ruling (Tyler 2026-11-22: "the rest of 23 proceeds", Undertow cut): Undertow cast only
-- while its Healer hunted alone, and every hero has a company from Level 5, so a party never saw it fire, and its road on the Roads was cut with it
-- (17 section 5). Its job, a lone Healer's own damage, moves to the ALONE RULE: Green Sickness's hits land double while no other hero shares the
-- hunt (src/data/abilities.js aloneHitPm 2000, read by the engine at each cast). MEASURED on the real engine (spell-run.mjs plan H1, Muster
-- Barrows, Level 60, Steady, 6 paired seeds x 8 h): a lone Healer with Undertow 129,328 Level XP a hero-hour; with the alone rule and no Undertow
-- 128,439 (-0.7%, inside one standard error of 1,123), its store bill 340 gold an hour lighter; with neither 117,544 (-9.1%). A party plays
-- exactly what it played: Undertow never fired there, and Green Sickness lands as before.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_hunt_role_rules          ⟦role-rules⟧ full replace from src/data/rule-subjects.js ROLE_RULES (pinned by tests/hunt-core/conditions.mjs
--                               sql-rows; 18 -> 17 rows, 5 roles): the Healer's set is Greater Mend, Circle of Renewal, Green Sickness, Spring Tide.
--   hr_hunt_condition_metrics   ⟦metrics⟧ full replace (`node tests/hunt-core/conditions.mjs --print`, pinned equal by sql-rows): last_move's
--                               moves follow the ability table, undertow out. Every other row is 1070-wave3-moves.sql's.
-- No function body, grant, signature or table moves, and NO PLAYER ROW MOVES (CLAUDE.md §2): a stored bar that names Undertow is the player's and
-- is left as it is. It READS WITHOUT IT, by the rules already in place: hr_hunt_slot_check refuses an ability hr_hunt_abilities does not hold
-- (bad_action), so hr_hunt_settings_view and hr_hunt_preset_project show that slot empty (their "an invalid row reads as an empty tablet"), the
-- engine's placeBar drops it (src/core/hunt/conditions.js keep: slotProblem), and the player's next save, built from the shown slots, restates
-- the bar without it. §4 (c) proves each on a probe hero.
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- None new. Default slots and a condition's named values, each checked by the existing hr_hunt_slot_check and hr_hunt_cond_check. A client that
-- sends Undertow is refused bad_action, as for any id the catalogue does not hold.
--
-- REVERSIBILITY: re-apply §2 of 1062-challenge-default-bar.sql and §1 of 1070-wave3-moves.sql (with 1138 and 1069-wave3-moves-rune-spells for the
-- catalogue rows). No begin/commit.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_role_rules') is null or to_regclass('public.hr_hunt_abilities') is null
     or to_regclass('public.hr_hunt_condition_metrics') is null
     or to_regprocedure('public.hr_hunt_slot_check(jsonb)') is null
     or to_regprocedure('public.hr_hunt_conds_check(jsonb,jsonb,boolean)') is null
     or to_regprocedure('public.hr_hunt_cond_check(jsonb,boolean)') is null
     or to_regprocedure('public.hr_hunt_settings_view(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_preset_project(uuid,integer,integer)') is null
     or to_regprocedure('public.hr_action_set_options(integer,integer,jsonb,uuid)') is null then
    raise exception 'PRECONDITION: hr_hunt_role_rules, hr_hunt_abilities, hr_hunt_condition_metrics and the bar''s checks, views and save must exist'; end if;
  if exists (select 1 from public.hr_hunt_abilities where ability_id = 'undertow') then
    raise exception 'PRECONDITION: hr_hunt_abilities still holds Undertow: apply 1143-undertow-cut-hunt-sessions-catalogue.generated.sql first'; end if;
  if public.hr_hunt_rune_spells() ? 'undertow' then
    raise exception 'PRECONDITION: hr_hunt_rune_spells() still names Undertow: apply 1144-undertow-cut-rune-spells.generated.sql first'; end if;
  if not exists (select 1 from public.hr_hunt_condition_metrics where metric = 'target_winding_up') then
    raise exception 'PRECONDITION: apply 1070-wave3-moves.sql first (the last full replace of the metric rows)'; end if;
end $mig$;

-- ── §1 THE CONDITION METRICS ─────────────────────────────────────────────────
delete from public.hr_hunt_condition_metrics;
insert into public.hr_hunt_condition_metrics (metric, kind, ops, lo, hi, subjects, slot_only, vals) values
-- ⟦metrics⟧
  ('self_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('self_mana_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, '{}'::text[], false, '{}'::text[]),
  ('ally_hp_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, array['lowest', 'self', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']::text[], false, '{}'::text[]),
  ('ally_mana_pct', 'pct', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 100, array['lowest', 'self', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']::text[], false, '{}'::text[]),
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
  ('target_stacks', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 5, array['bleed']::text[], false, '{}'::text[]),
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'parry', 'turning_cut', 'rend', 'gash', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'greater_mend', 'circle_of_renewal', 'spring_tide', 'green_sickness', 'protective_ward', 'mend']::text[])
-- ⟦/metrics⟧
;

-- ── §2 THE ROLE DEFAULT SLOTS ────────────────────────────────────────────────
delete from public.hr_hunt_role_rules;
insert into public.hr_hunt_role_rules (role, ord, slot) values
-- ⟦role-rules⟧
  ('healer', 0, '{"id":"d_greater_mend","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":70,"subject":"lowest"}],"join":"and"}'::jsonb),
  ('healer', 1, '{"id":"d_circle_of_renewal","action":{"type":"ability","id":"circle_of_renewal","store":"plain_water_rune"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"}],"join":"and"}'::jsonb),
  ('healer', 2, '{"id":"d_green_sickness","action":{"type":"ability","id":"green_sickness","store":"plain_poison_rune"},"conditions":[{"metric":"ally_hp_pct","op":"gte","value":70,"subject":"lowest"},{"metric":"self_mana_pct","op":"gte","value":78}],"join":"and"}'::jsonb),
  ('healer', 3, '{"id":"d_spring_tide","action":{"type":"ability","id":"spring_tide","store":"plain_water_rune"},"conditions":[{"metric":"party_hp_pct","op":"lt","value":85},{"metric":"in_fight","op":"eq","value":true},{"metric":"self_mana_pct","op":"gte","value":50}],"join":"and"}'::jsonb),
  ('mage', 0, '{"id":"d_fireball","action":{"type":"ability","id":"fireball","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('mage', 1, '{"id":"d_frost_lance","action":{"type":"ability","id":"frost_lance","store":"plain_ice_rune"},"conditions":[{"metric":"self_mana_pct","op":"gte","value":70}],"join":"and"}'::jsonb),
  ('mage', 2, '{"id":"d_arcane_barrier","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}'::jsonb),
  ('mage', 3, '{"id":"d_hoarfrost","action":{"type":"ability","id":"hoarfrost","store":"plain_ice_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2},{"metric":"self_mana_pct","op":"gte","value":70}],"join":"and"}'::jsonb),
  ('melee_dps', 0, '{"id":"d_power_strike","action":{"type":"ability","id":"power_strike"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 1, '{"id":"d_turning_cut","action":{"type":"ability","id":"turning_cut"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 2, '{"id":"d_rend","action":{"type":"ability","id":"rend","store":"plain_rupture_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 0, '{"id":"d_hunters_mark","action":{"type":"ability","id":"hunters_mark"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 1, '{"id":"d_precision_shot","action":{"type":"ability","id":"precision_shot"},"conditions":[],"join":"and"}'::jsonb),
  ('ranger', 2, '{"id":"d_raking_shot","action":{"type":"ability","id":"raking_shot"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":3}],"join":"and"}'::jsonb),
  ('ranger', 3, '{"id":"d_flame_volley","action":{"type":"ability","id":"flame_volley","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('tank', 0, '{"id":"d_challenge","action":{"type":"ability","id":"challenge"},"conditions":[{"metric":"self_hp_pct","op":"gte","value":60}],"join":"and"}'::jsonb),
  ('tank', 1, '{"id":"d_power_strike","action":{"type":"ability","id":"power_strike"},"conditions":[],"join":"and"}'::jsonb)
-- ⟦/role-rules⟧
;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
-- (a) the default sets: every slot passes the slot validator, 17 rows, 5 roles, the Healer's four in order, no set names Undertow.
-- (b) the last-move test: 19 rows, every catalogue move a last move, Undertow refused as one.
do $$
declare v jsonb; r record; t text;
begin
  for r in select role, ord, slot from public.hr_hunt_role_rules order by role, ord loop
    v := public.hr_hunt_slot_check(r.slot);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(a): the % default slot % is refused: %', r.role, r.ord, v; end if;
  end loop;
  if (select count(*) from public.hr_hunt_role_rules) <> 17 then
    raise exception 'VERIFY(a): % default slots, wanted 17', (select count(*) from public.hr_hunt_role_rules); end if;
  if (select count(distinct role) from public.hr_hunt_role_rules) <> 5 then raise exception 'VERIFY(a): a role lost its default set'; end if;
  if (select string_agg(slot->'action'->>'id', ',' order by ord) from public.hr_hunt_role_rules where role = 'healer')
     is distinct from 'greater_mend,circle_of_renewal,green_sickness,spring_tide' then
    raise exception 'VERIFY(a): the Healer''s set is %', (select string_agg(slot->'action'->>'id', ',' order by ord) from public.hr_hunt_role_rules where role = 'healer'); end if;
  if exists (select 1 from public.hr_hunt_role_rules where slot->'action'->>'id' = 'undertow') then
    raise exception 'VERIFY(a): a default set still names Undertow'; end if;
  -- (b)
  if (select count(*) from public.hr_hunt_condition_metrics) <> 19 then
    raise exception 'VERIFY(b): % metric rows, want 19', (select count(*) from public.hr_hunt_condition_metrics); end if;
  select string_agg(a.ability_id, ', ') into t from public.hr_hunt_abilities a
   where not (a.ability_id = any ((select m.vals from public.hr_hunt_condition_metrics m where m.metric = 'last_move')::text[]));
  if t is not null then raise exception 'VERIFY(b): catalogue moves that are no last move: %', t; end if;
  t := public.hr_hunt_cond_check('{"metric":"last_move","op":"eq","value":"undertow"}'::jsonb, false);
  if t is distinct from 'bad_value' then raise exception 'VERIFY(b): Undertow, cut, still answered % as a last move', t; end if;
  v := public.hr_hunt_conds_check('[{"metric":"last_move","op":"ne","value":"green_sickness"},{"metric":"target_winding_up","op":"eq","value":true}]'::jsonb, '"and"'::jsonb, false);
  if v is not null then raise exception 'VERIFY(b): a kept condition was refused: %', v; end if;
end $$;

-- (c) A BAR THAT STILL NAMES UNDERTOW READS WITHOUT IT, every probe rolled back. A probe hero made by the real verb stores the bar a Healer saved
-- from the old default set (its Mend, then the old default Undertow slot word for word, then a meal): the slot check refuses Undertow; the
-- settings view and the preset view show that slot empty and the others as stored, place no default beside them, and name no Undertow; the
-- stored row is untouched (no player row is rewritten here); the save built from the shown slots stores the bar without it; a save that names
-- Undertow is refused bad_action.
do $chk$
declare
  v_u    constant uuid := '000000c0-0000-4000-a000-000011450001';
  v_old  constant jsonb := '{"id":"d_undertow","action":{"type":"ability","id":"undertow","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"gte","value":70,"subject":"lowest"}],"join":"and"}';
  v_bar  jsonb;
  v_set  int;
  v_view jsonb;
  v_wire jsonb;
  v_r    jsonb;
begin
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  insert into auth.users (id) values (v_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (v_u, 'undertow-cut §4 probe') on conflict (user_id) do nothing;
  if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY(c): CONTROL: the probe hero was refused'; end if;
  v_set := public.hr_hunt_active_set(v_u, 0);
  v_bar := jsonb_build_array(
    '{"id":"mine_mend","action":{"type":"ability","id":"mend"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":50}],"join":"and"}'::jsonb,
    v_old,
    '{"id":"mine_food","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}'::jsonb);
  insert into public.player_action_sets (user_id, slot, preset, name, slots) values (v_u, 0, v_set, 'Probe', v_bar)
    on conflict (user_id, slot, preset) do update set slots = excluded.slots;
  -- the slot check: Undertow is no action; CONTROL: the slots beside it are
  if coalesce(public.hr_hunt_slot_check(v_old)->>'error', '') <> 'bad_action' then
    raise exception 'VERIFY(c): the old Undertow slot answered %', public.hr_hunt_slot_check(v_old); end if;
  if coalesce(public.hr_hunt_slot_check(v_bar->0)->>'ok', '') <> 'true' or coalesce(public.hr_hunt_slot_check(v_bar->2)->>'ok', '') <> 'true' then
    raise exception 'VERIFY(c): CONTROL: a kept probe slot was refused'; end if;
  -- the settings view: [Mend, empty, the meal], no default placed, no Undertow named; the stored row untouched
  v_view := public.hr_hunt_settings_view(v_u, 0);
  if jsonb_typeof(v_view->'slots') <> 'array' or jsonb_array_length(v_view->'slots') <> 3
     or v_view->'slots'->0->'action'->>'id' is distinct from 'mend' or jsonb_typeof(v_view->'slots'->1) <> 'null'
     or v_view->'slots'->2->'action'->>'id' is distinct from 'cooked_shrimp' then
    raise exception 'VERIFY(c): the settings view reads %', v_view->'slots'; end if;
  if position('undertow' in (v_view->'slots')::text) > 0 then raise exception 'VERIFY(c): the settings view names Undertow: %', v_view->'slots'; end if;
  if (select a.slots from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = v_set) is distinct from v_bar then
    raise exception 'VERIFY(c): reading the bar rewrote the stored row'; end if;
  -- the preset view, the same reading
  v_view := public.hr_hunt_preset_project(v_u, 0, v_set);
  if jsonb_typeof(v_view->'slots') <> 'array' or jsonb_array_length(v_view->'slots') <> 3 or jsonb_typeof(v_view->'slots'->1) <> 'null'
     or position('undertow' in (v_view->'slots')::text) > 0 then
    raise exception 'VERIFY(c): the preset view reads %', v_view->'slots'; end if;
  -- a save naming Undertow is refused
  v_r := public.hr_action_set_options(0, v_set, jsonb_build_object('slots', v_bar), '000000c0-0000-4000-a000-0000114500a1');
  if coalesce(v_r->>'error', '') <> 'bad_action' then raise exception 'VERIFY(c): a save naming Undertow answered %', v_r; end if;
  -- the save the client builds from the shown slots (each its rule: the display fields off) stores the bar without it
  select jsonb_agg(case when jsonb_typeof(e) = 'null' then e
                        else (select jsonb_object_agg(k.key, k.value) from jsonb_each(e) k where k.key in ('id', 'action', 'conditions', 'join', 'enabled', 'ignore')) end
                   order by n)
    into v_wire from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') with ordinality x(e, n);
  v_r := public.hr_action_set_options(0, v_set, jsonb_build_object('slots', v_wire), '000000c0-0000-4000-a000-0000114500a2');
  if coalesce(v_r->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the save of the shown bar answered %', v_r; end if;
  v_bar := (select a.slots from public.player_action_sets a where a.user_id = v_u and a.slot = 0 and a.preset = v_set);
  if position('undertow' in v_bar::text) > 0 or jsonb_array_length(v_bar) <> 3 or jsonb_typeof(v_bar->1) <> 'null'
     or v_bar->0->'action'->>'id' is distinct from 'mend' or v_bar->2->'action'->>'id' is distinct from 'cooked_shrimp' then
    raise exception 'VERIFY(c): the saved bar is %', v_bar; end if;
  raise exception 'UNDERTOW-CUT-PROBE-ROLLBACK' using errcode = 'P0001';
exception when raise_exception then
  if sqlerrm <> 'UNDERTOW-CUT-PROBE-ROLLBACK' then raise; end if;
end $chk$;
