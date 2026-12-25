-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3002-rune-moves-bar.sql — FULL CIRCLE AND IMPALE ON THE SHOP'S RUPTURE RUNE
--
-- STATUS: supabase/migration-notes/3002-rune-moves-bar.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 3000 (the abilities) and 3001 (their runes), and after 2630, whose block this
--        replaces whole. A set that also carries 2860-axes-starting-bar prints the block again (node tests/hunt-core/conditions.mjs --print): Gash stays.
-- WHAT: hr_hunt_role_rules, ⟦role-rules⟧ full replace: the Chain Scythe's Full Circle and the Javelin's Impale name the Shop's Plain Rupture Rune, as every
--       default rune slot does. Every other row is the row it was (tests/hunt-core/conditions.mjs sql-rows).
-- NO PLAYER ROW MOVES. A saved Full Circle, Harvest Ring, Impale or Barbed Spear names no rune: it spends the hero's own, best first, and else buys the
--       same Plain one (src/core/hunt/conditions.js runeSupplyOf), so it goes on casting. REVERSIBLE: the engine back first, then 2630's block. EDGE: after the engine.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if (select count(*) from public.hr_hunt_abilities where ability_id in ('full_circle', 'harvest_ring', 'impale', 'barbed_spear') and rune = 'chalked_rupture_rune') <> 4 then
    raise exception 'PRECONDITION: apply 3000-rune-moves-hunt-sessions-catalogue.generated.sql first'; end if;
  if not (public.hr_hunt_rune_spells() ?& array['full_circle', 'harvest_ring', 'impale', 'barbed_spear']) then
    raise exception 'PRECONDITION: apply 3001-rune-moves-rune-spells.generated.sql first'; end if;
end $mig$;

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
  ('melee_dps', 0, '{"id":"d_lunge","action":{"type":"ability","id":"lunge"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 1, '{"id":"d_crack_plate","action":{"type":"ability","id":"crack_plate"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 2, '{"id":"d_cross_cut","action":{"type":"ability","id":"cross_cut"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 3, '{"id":"d_turning_cut","action":{"type":"ability","id":"turning_cut"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 4, '{"id":"d_harrow","action":{"type":"ability","id":"harrow"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 5, '{"id":"d_rend","action":{"type":"ability","id":"rend","store":"plain_rupture_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 6, '{"id":"d_parry","action":{"type":"ability","id":"parry"},"conditions":[{"metric":"target_winding_up","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 7, '{"id":"d_long_cut","action":{"type":"ability","id":"long_cut"},"conditions":[],"join":"and"}'::jsonb),
  ('melee_dps', 8, '{"id":"d_full_circle","action":{"type":"ability","id":"full_circle","store":"plain_rupture_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('melee_dps', 9, '{"id":"d_shackle","action":{"type":"ability","id":"shackle"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 10, '{"id":"d_gather_in","action":{"type":"ability","id":"gather_in"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
  ('melee_dps', 11, '{"id":"d_reap","action":{"type":"ability","id":"reap"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb),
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
  ('tank', 1, '{"id":"d_power_strike","action":{"type":"ability","id":"power_strike"},"conditions":[],"join":"and"}'::jsonb),
  ('tank', 2, '{"id":"d_stand_fast","action":{"type":"ability","id":"stand_fast"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}'::jsonb)
-- ⟦/role-rules⟧
;

-- ── §4 SELF-CHECK (CLAUDE.md §4): every default slot is one a player could save, every weapon type's default bar has a move of its own, a rune slot names its Shop
--    rune, and a bar saved before still passes ──
do $$
declare v jsonb; r record; t text;
begin
  for r in select role, ord, slot from public.hr_hunt_role_rules order by role, ord loop
    v := public.hr_hunt_slot_check(r.slot);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the % default slot % is refused: %', r.role, r.ord, v; end if;
  end loop;
  if (select count(*) from public.hr_hunt_role_rules) <> 43 or (select count(distinct role) from public.hr_hunt_role_rules) <> 6 then
    raise exception 'VERIFY: % default slots of % roles', (select count(*) from public.hr_hunt_role_rules), (select count(distinct role) from public.hr_hunt_role_rules); end if;
  select string_agg(q.slot->'action'->>'id', ', ') into t from public.hr_hunt_role_rules q join public.hr_hunt_abilities ab on ab.ability_id = q.slot->'action'->>'id'
   where (ab.rune is not null) <> (q.slot->'action' ? 'store');
  if t is not null then raise exception 'VERIFY: a default slot and its rune disagree: %', t; end if;
  select string_agg(distinct w.weapon_type, ', ') into t from public.hr_hunt_weapon_roles w
   where w.discipline is not null
     and not exists (select 1 from public.hr_hunt_role_rules q join public.hr_hunt_abilities ab on ab.ability_id = q.slot->'action'->>'id'
                      where q.role = w.roles[1] and w.discipline = any (ab.disciplines));
  if t is not null then raise exception 'VERIFY: no default move for the weapon type(s) %', t; end if;
  foreach t in array array['full_circle', 'harvest_ring', 'impale', 'barbed_spear'] loop
    v := public.hr_hunt_slot_check(jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', t), 'conditions', '[]'::jsonb, 'join', 'and'));
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: a % saved before is refused: %', t, v; end if;
    v := public.hr_hunt_slot_check(jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', t, 'store', 'plain_fire_rune'), 'conditions', '[]'::jsonb, 'join', 'and'));
    if v->>'error' is distinct from 'bad_store' then raise exception 'VERIFY: % takes a Fire Rune: %', t, v; end if;
  end loop;
end $$;
