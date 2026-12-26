-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3082-tank-starting-bar.sql: SHIELD THROW ON THE TANK'S STARTING BAR
--
-- STATUS: supabase/migration-notes/3082-tank-starting-bar.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 3080 (its condition) and 3081 (the ability). A file that writes
--   hr_hunt_role_rules whole (2860; 3002 when it joins) is followed by this one again.
-- WHAT: hr_hunt_role_rules, the tank's rows alone, ⟦tank-rules⟧ from src/data/rule-subjects.js ROLE_RULES: Shield Throw right under Challenge. It
--   casts from Melee 30, its unlock; until then the engine passes over the slot.
-- NO PLAYER ROW MOVES. A hero with no bar of its own reads these as defaults. REVERSIBLE: re-apply 2860's block. EDGE-ORDER: after (3081 is), and before the client.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if not exists (select 1 from public.hr_hunt_role_rules where role = 'melee_dps' and slot->>'id' = 'd_gash') then
    raise exception 'PRECONDITION: apply 2860-axes-starting-bar.sql first'; end if;
  if not exists (select 1 from public.hr_hunt_abilities where ability_id = 'shield_throw' and disciplines = array['shield']::text[]) then
    raise exception 'PRECONDITION: apply 3081-shield-throw-hunt-sessions-catalogue first'; end if;
  if not exists (select 1 from public.hr_hunt_condition_metrics where metric = 'enemy_attacking') then
    raise exception 'PRECONDITION: apply 3080-enemy-attacking.sql first'; end if;
end $mig$;

delete from public.hr_hunt_role_rules where role = 'tank';
insert into public.hr_hunt_role_rules (role, ord, slot) values
-- ⟦tank-rules⟧
  ('tank', 0, '{"id":"d_challenge","action":{"type":"ability","id":"challenge"},"conditions":[{"metric":"self_hp_pct","op":"gte","value":60}],"join":"and"}'::jsonb),
  ('tank', 1, '{"id":"d_shield_throw","action":{"type":"ability","id":"shield_throw"},"conditions":[{"metric":"enemy_attacking","op":"eq","value":true,"subject":"ranged"}],"join":"and"}'::jsonb),
  ('tank', 2, '{"id":"d_power_strike","action":{"type":"ability","id":"power_strike"},"conditions":[],"join":"and"}'::jsonb),
  ('tank', 3, '{"id":"d_stand_fast","action":{"type":"ability","id":"stand_fast"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}'::jsonb)
-- ⟦/tank-rules⟧
;

-- ── §4 SELF-CHECK (CLAUDE.md §4): every default slot is one a player could save, and the tank's four stand in their order beside everybody else's ──
do $$
declare v jsonb; r record; t text;
begin
  for r in select role, ord, slot from public.hr_hunt_role_rules order by role, ord loop
    v := public.hr_hunt_slot_check(r.slot);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the % default slot % is refused: %', r.role, r.ord, v; end if;
  end loop;
  select string_agg(slot->'action'->>'id', ',' order by ord) into t from public.hr_hunt_role_rules where role = 'tank';
  if t is distinct from 'challenge,shield_throw,power_strike,stand_fast' then raise exception 'VERIFY: the tank''s starting bar is %', t; end if;
  if (select count(distinct role) from public.hr_hunt_role_rules) <> 6 then raise exception 'VERIFY: a role lost its starting bar'; end if;
end $$;
