-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1620-mage-gates-out.sql — THE MAGE'S DEFAULT FROST LANCE AND HOARFROST STOP WAITING FOR 70% MANA
--   (claude/project-thread-djrvqr, 2026-12-22; the decision audit; docs/design/redesign/13-security-list.md S-201).
--
-- STATUS: supabase/migration-notes/1620-mage-gates-out.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- Both slots waited for "my mana is at least 70%", which a four's Mage rarely has, so it stood on basics. MEASURED on the real settle (a four,
-- Steady, 4 paired seeds x 2 h), the two gates out: Level XP +12.9% (Thicket L12), +17.0% (Glade L22), +15.2% (Warrens L41), +13.9% (Muster
-- L60), net gold up as much, no death (src/data/rule-subjects.js). Hoarfrost keeps its "2 monsters in reach".
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_hunt_role_rules   ⟦role-rules⟧ full replace from src/data/rule-subjects.js ROLE_RULES (pinned equal by tests/hunt-core/conditions.mjs
--                        sql-rows): 17 rows, 5 roles, every slot and order as 1153's; the Mage's d_frost_lance and d_hoarfrost lose their mana gate.
-- No function body, grant, signature, table or metric row moves, and NO PLAYER ROW MOVES (CLAUDE.md §2): a saved bar keeps its own words.
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- None. Two default slots' conditions. Nothing a client sends changes. Kills an hour rise, so each ground's pay is cut in the same release.
--
-- EDGE: the hr-accrue carrying this lane's src/data/rule-subjects.js right after this file (the engine places the same default set).
-- REVERSIBILITY: re-apply §1 of 1153-sickness-alone-gate.sql. No begin/commit.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_role_rules') is null or to_regprocedure('public.hr_hunt_slot_check(jsonb)') is null then
    raise exception 'PRECONDITION: hr_hunt_role_rules and hr_hunt_slot_check must exist'; end if;
end $mig$;

-- ── §1 THE ROLE DEFAULT SLOTS ────────────────────────────────────────────────
delete from public.hr_hunt_role_rules;
insert into public.hr_hunt_role_rules (role, ord, slot) values
-- ⟦role-rules⟧
  ('healer', 0, '{"id":"d_greater_mend","action":{"type":"ability","id":"greater_mend","store":"plain_water_rune"},"conditions":[{"metric":"ally_hp_pct","op":"lt","value":70,"subject":"lowest"}],"join":"and"}'::jsonb),
  ('healer', 1, '{"id":"d_circle_of_renewal","action":{"type":"ability","id":"circle_of_renewal","store":"plain_water_rune"},"conditions":[{"metric":"allies_below","op":"gte","value":2,"subject":"under_80"}],"join":"and"}'::jsonb),
  ('healer', 2, '{"id":"d_green_sickness","action":{"type":"ability","id":"green_sickness","store":"plain_poison_rune"},"conditions":[{"metric":"ally_hp_pct","op":"gte","value":70,"subject":"lowest"},{"metric":"self_mana_pct","op":"gte","value":40}],"join":"and"}'::jsonb),
  ('healer', 3, '{"id":"d_spring_tide","action":{"type":"ability","id":"spring_tide","store":"plain_water_rune"},"conditions":[{"metric":"party_hp_pct","op":"lt","value":85},{"metric":"in_fight","op":"eq","value":true},{"metric":"self_mana_pct","op":"gte","value":50}],"join":"and"}'::jsonb),
  ('mage', 0, '{"id":"d_fireball","action":{"type":"ability","id":"fireball","store":"plain_fire_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('mage', 1, '{"id":"d_frost_lance","action":{"type":"ability","id":"frost_lance","store":"plain_ice_rune"},"conditions":[],"join":"and"}'::jsonb),
  ('mage', 2, '{"id":"d_arcane_barrier","action":{"type":"ability","id":"arcane_barrier","store":"plain_earth_rune"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":85}],"join":"and"}'::jsonb),
  ('mage', 3, '{"id":"d_hoarfrost","action":{"type":"ability","id":"hoarfrost","store":"plain_ice_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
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
-- (a) every slot passes the slot validator; 17 rows, 5 roles, every set's moves in 1153's order.
-- (b) no Mage slot reads mana, and Hoarfrost still waits for 2 monsters; the Healer's Green Sickness keeps its gate.
do $$
declare v jsonb; r record;
begin
  for r in select role, ord, slot from public.hr_hunt_role_rules order by role, ord loop
    v := public.hr_hunt_slot_check(r.slot);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(a): the % default slot % is refused: %', r.role, r.ord, v; end if;
  end loop;
  if (select string_agg(role || ':' || (slot->'action'->>'id'), ',' order by role, ord) from public.hr_hunt_role_rules)
     is distinct from 'healer:greater_mend,healer:circle_of_renewal,healer:green_sickness,healer:spring_tide,mage:fireball,mage:frost_lance,mage:arcane_barrier,mage:hoarfrost,melee_dps:power_strike,melee_dps:turning_cut,melee_dps:rend,ranger:hunters_mark,ranger:precision_shot,ranger:raking_shot,ranger:flame_volley,tank:challenge,tank:power_strike' then
    raise exception 'VERIFY(a): a default set''s moves moved'; end if;
  if exists (select 1 from public.hr_hunt_role_rules, jsonb_array_elements(slot->'conditions') c where role = 'mage' and c->>'metric' = 'self_mana_pct') then
    raise exception 'VERIFY(b): a Mage default still waits for mana'; end if;
  if (select slot->'conditions' from public.hr_hunt_role_rules where role = 'mage' and slot->'action'->>'id' = 'hoarfrost')
     is distinct from '[{"metric":"enemies_in_aoe","op":"gte","value":2}]'::jsonb then raise exception 'VERIFY(b): Hoarfrost''s own trigger moved'; end if;
  if not exists (select 1 from public.hr_hunt_role_rules, jsonb_array_elements(slot->'conditions') c
                  where role = 'healer' and slot->'action'->>'id' = 'green_sickness' and c->>'metric' = 'self_mana_pct') then
    raise exception 'VERIFY(b): the Healer''s Green Sickness lost its mana gate'; end if;
end $$;
