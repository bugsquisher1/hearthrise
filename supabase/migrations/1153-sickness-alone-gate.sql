-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1153-sickness-alone-gate.sql — THE HEALER'S DEFAULT GREEN SICKNESS FIRES: ITS MANA GATE 78 -> 40, SO THE ALONE RULE
--   LANDS ON THE BAR A HERO IS GIVEN (lane/talents-ux, the game designer with systems, 2026-12-05; QA pass 18 P2-8).
--
-- STATUS: supabase/migration-notes/1153-sickness-alone-gate.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1150-undertow-cut.sql (the last full replace of the role rules).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- Green Sickness carries the lone Healer's damage (src/data/abilities.js aloneHitPm 2000; Undertow cut, 1150). Its default slot waited for
-- "my mana is at least 78%", which a hero healing itself never reached: Greater Mend keeps a lone Healer's mana between the drink's 30% and
-- about 60%. QA pass 18: a Level 15 Healer alone at Wickstead for 2 h, "Green Sickness used once · 0% of own damage". MEASURED on the real
-- settle (default bar, Steady from the floor step, 6 paired seeds x 2 h), gate 78 -> 40: a lone Healer cast it 0.5 to 6 times an hour and now
-- 177 to 317; Level XP alone +9.3% (Ford L50) to +23.6% (Warrens L40), Wickstead L15 24,670 -> 28,955 (+17.4%); a four +3.7 to +6.0%; net
-- gold up at every ground but the Cellar (-31 g a head an hour); no death; Greater Mend's casts held (src/data/rule-subjects.js, THE MANA GATES).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_hunt_role_rules   ⟦role-rules⟧ full replace from src/data/rule-subjects.js ROLE_RULES (pinned equal by tests/hunt-core/conditions.mjs
--                        sql-rows): 17 rows, 5 roles, every slot and order as 1150's; the Healer's d_green_sickness reads mana at least 40.
-- No function body, grant, signature, table or metric row moves, and NO PLAYER ROW MOVES (CLAUDE.md §2): a saved bar is the player's and keeps
-- its own words. A bar that holds no ability plays and shows the new default (src/core/hunt/conditions.js placeBar; hr_hunt_settings_view).
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- None. One default slot's condition value, inside the range hr_hunt_cond_check already takes. Nothing a client sends changes.
--
-- EDGE: the hr-accrue carrying this lane's src/data/rule-subjects.js right after this file (the engine places the same default set).
-- REVERSIBILITY: re-apply §2 of 1150-undertow-cut.sql. No begin/commit.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_hunt_role_rules') is null or to_regprocedure('public.hr_hunt_slot_check(jsonb)') is null then
    raise exception 'PRECONDITION: hr_hunt_role_rules and hr_hunt_slot_check must exist'; end if;
  if exists (select 1 from public.hr_hunt_role_rules where slot->'action'->>'id' = 'undertow') then
    raise exception 'PRECONDITION: apply 1150-undertow-cut.sql first (the Healer''s default set without Undertow)'; end if;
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
-- (a) the default sets: every slot passes the slot validator, 17 rows, 5 roles, the Healer's four in order.
-- (b) the Healer's Green Sickness waits on the lowest ally at least 70% and mana at least 40, nothing else; every other role's set as 1150
--     left it, slot for slot.
do $$
declare v jsonb; r record;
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
  -- (b)
  v := (select slot->'conditions' from public.hr_hunt_role_rules where role = 'healer' and slot->'action'->>'id' = 'green_sickness');
  if v is distinct from '[{"metric":"ally_hp_pct","op":"gte","value":70,"subject":"lowest"},{"metric":"self_mana_pct","op":"gte","value":40}]'::jsonb then
    raise exception 'VERIFY(b): the Healer''s Green Sickness waits on %', v; end if;
  if (select string_agg(role || ':' || (slot->'action'->>'id'), ',' order by role, ord) from public.hr_hunt_role_rules where role <> 'healer')
     is distinct from 'mage:fireball,mage:frost_lance,mage:arcane_barrier,mage:hoarfrost,melee_dps:power_strike,melee_dps:turning_cut,melee_dps:rend,ranger:hunters_mark,ranger:precision_shot,ranger:raking_shot,ranger:flame_volley,tank:challenge,tank:power_strike' then
    raise exception 'VERIFY(b): another role''s default set moved'; end if;
end $$;
