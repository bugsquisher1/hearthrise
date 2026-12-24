-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1984-late-abilities-metrics.sql — THE LAST-ABILITY CONDITION AND ANOTHER WEAPON'S HAND KNOW THE LATE ABILITIES (claude/project-thread-b3aj5x, 2026-12-23).
--
-- STATUS: supabase/migration-notes/1984-late-abilities-metrics.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1982-late-abilities-hunt-sessions-catalogue.generated.sql (the vocabulary).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY: every weapon type gains its late abilities, twenty-nine in all (owner 2026-12-23). "Last Ability" on a slot may name any ability a weapon holds, and
--   the server refuses a value this table doesn't list.
-- WHAT: hr_hunt_condition_metrics, ⟦metrics⟧ full replace: last_move takes the twenty-nine, and the Javelin's, the Grimoire's and the Chain Scythe's own. Every other row is the row it was (tests/hunt-core/conditions.mjs sql-rows).
--   hr_hunt_move_of(p_disc text, p_id text) RESTATED over 1933's (internal, STABLE, no role): the later half of a pair is read as its early one, so a
--     bow's bar with Barbed Arrow shows Siege Bolt in a crossbow's hand, as its Precision Shot would, and Barbed Arrow again on the bow (abilities.js moveOf).
-- NO PLAYER ROW MOVES. No other function, grant, value or price moves. CONCURRENCY: one catalogue table, read by the callers' own statements; a second apply
--   writes the same rows. EXPLOIT SURFACE: none, a condition's vocabulary. REVERSIBLE: re-apply §1 and §3 of 1802. EDGE: either.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if not exists (select 1 from public.hr_hunt_abilities where ability_id = 'ember_dart') then
    raise exception 'PRECONDITION: apply 1982-late-abilities-hunt-sessions-catalogue.generated.sql first'; end if;
end $mig$;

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
  ('target_stacks', 'count', array['lt', 'lte', 'gt', 'gte', 'eq', 'ne']::text[], 0, 5, array['bleed']::text[], false, '{}'::text[]),
  ('last_move', 'move', array['eq', 'ne']::text[], null, null, '{}'::text[], false, array['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast', 'mend', 'shield_bash', 'iron_wall', 'bristle', 'rime_strike', 'lunge', 'kindled_edge', 'cross_cut', 'turning_cut', 'reprisal', 'parry', 'press_on', 'rimed_edge', 'half_moon', 'measured_guard', 'crack_plate', 'dig_in', 'anvil_drop', 'quake_line', 'grudge', 'harrow', 'red_harvest', 'rend', 'gash', 'butchers_cut', 'windrow', 'red_wager', 'stagger', 'hunters_mark', 'flame_volley', 'precision_shot', 'raking_shot', 'bind_wounds', 'barbed_arrow', 'arrowfall', 'rime_volley', 'slip_away', 'siege_bolt', 'skewer', 'firepot', 'take_cover', 'caltrops', 'limepot', 'dug_in', 'pinning_throw', 'impale', 'spear_volley', 'hunters_resolve', 'shield_brace', 'finishing_throw', 'barbed_spear', 'hold_ground', 'reap', 'long_cut', 'full_circle', 'shackle', 'gather_in', 'far_hook', 'harvest_ring', 'tangle', 'last_sheaf', 'ink_lash', 'unwrite', 'slow_rot', 'turn_the_page', 'blood_ledger', 'last_page', 'kindling_page', 'fireball', 'frost_lance', 'hoarfrost', 'arcane_barrier', 'ember_dart', 'hailfall', 'ember_bed', 'hush', 'greater_mend', 'circle_of_renewal', 'clear_spring', 'spring_tide', 'green_sickness', 'protective_ward', 'slow_water', 'thorn_ward', 'nettle_field', 'held_breath']::text[])
-- ⟦/metrics⟧
;

create or replace function public.hr_hunt_move_of(p_disc text, p_id text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- LATE-ABILITIES (2026-12-23), over the weapon abilities' own: src/data/abilities.js moveOf, the one rule. `was`: the shared move the id, or the
  -- early half of its pair, is or took over from; the discipline's own row is the id itself, else the old move while the weapon still holds it, else
  -- the row that took over from it.
  select a.ability_id
    from public.hr_hunt_abilities a
    cross join (select coalesce((select x.takes from public.hr_hunt_abilities x where x.ability_id = b.id), b.id) as id
                  from (select coalesce((select y.pair from public.hr_hunt_abilities y where y.ability_id = p_id), p_id) as id) b) was
   where p_disc = any (a.disciplines) and (a.ability_id in (p_id, was.id) or a.takes = was.id)
   order by (a.ability_id = p_id) desc, (a.ability_id = was.id) desc, a.ord
   limit 1
$fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED: every ability of the catalogue, and each it took over from, is a last ability a slot may name, and no other word is.
do $$
declare t text;
begin
  select string_agg(m.id, ', ') into t from (select ability_id as id from public.hr_hunt_abilities union select takes from public.hr_hunt_abilities where takes is not null) m
   where public.hr_hunt_cond_check(jsonb_build_object('metric', 'last_move', 'op', 'eq', 'value', m.id), false) is not null;
  if t is not null then raise exception 'VERIFY: abilities that are no last ability: %', t; end if;
  -- every ability in its own weapon's hand is itself; a later one in another's is what its early one is there
  select string_agg(a.ability_id, ', ') into t from public.hr_hunt_abilities a where public.hr_hunt_move_of(a.disciplines[1], a.ability_id) is distinct from a.ability_id;
  if t is not null then raise exception 'VERIFY: a weapon''s own ability is read as another: %', t; end if;
  select string_agg(a.ability_id || ' in the hand of ' || d.d, ', ') into t
    from public.hr_hunt_abilities a cross join (select distinct unnest(disciplines) as d from public.hr_hunt_abilities) d
   where a.pair is not null and d.d <> a.disciplines[1] and public.hr_hunt_move_of(d.d, a.ability_id) is distinct from public.hr_hunt_move_of(d.d, a.pair);
  if t is not null then raise exception 'VERIFY: a later ability is read apart from its early one: %', t; end if;
  if public.hr_hunt_move_of('crossbow', 'barbed_arrow') is distinct from 'siege_bolt' or public.hr_hunt_move_of('sword', 'hush') is not null then
    raise exception 'VERIFY: Barbed Arrow in a crossbow''s hand reads %, Hush in a sword''s %', public.hr_hunt_move_of('crossbow', 'barbed_arrow'), public.hr_hunt_move_of('sword', 'hush'); end if;
  if public.hr_hunt_cond_check(jsonb_build_object('metric', 'last_move', 'op', 'eq', 'value', 'no_such_move'), false) is null then
    raise exception 'VERIFY: a word that names no ability is taken'; end if;
end $$;
