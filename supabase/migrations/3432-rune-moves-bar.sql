-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3432-rune-moves-bar.sql: FULL CIRCLE AND IMPALE ON THE SHOP'S RUPTURE RUNE
--
-- STATUS: supabase/migration-notes/3432-rune-moves-bar.sql.json (STAGED until the Coordinator applies it).
-- WHAT: hr_hunt_role_rules, the Chain Scythe's Full Circle and the Javelin's Impale rows alone: they name the Shop's Plain Rupture Rune, as every default rune slot does.
-- NO PLAYER ROW MOVES. A saved Full Circle, Harvest Ring, Impale or Barbed Spear names no rune: it spends the hero's own, best first, and else buys the same Plain one
--   (src/core/hunt/conditions.js runeSupplyOf), so it goes on casting. With no gold it waits and the hunt goes on.
-- ORDER: after 3431 (its runes) and 2860 (the rows). EDGE: after the engine. REVERSIBLE: the engine back first, then 2860's rows.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if (select count(*) from public.hr_hunt_abilities where ability_id in ('full_circle', 'harvest_ring', 'impale', 'barbed_spear') and rune = 'chalked_rupture_rune') <> 4 then
    raise exception 'PRECONDITION: apply 3430-rune-moves-hunt-sessions-catalogue.generated.sql first'; end if;
  if not (public.hr_hunt_rune_spells() ?& array['full_circle', 'harvest_ring', 'impale', 'barbed_spear']) then
    raise exception 'PRECONDITION: apply 3431-rune-moves-rune-spells.generated.sql first'; end if;
  if (select count(*) from public.hr_hunt_role_rules where (role, slot->>'id') in (('melee_dps', 'd_full_circle'), ('skirmisher', 'd_impale'))) <> 2 then
    raise exception 'PRECONDITION: apply 2860-axes-starting-bar.sql first'; end if;
end $mig$;

update public.hr_hunt_role_rules r set slot = q.slot from (values
-- ⟦rune-moves⟧
  ('melee_dps', 9, '{"id":"d_full_circle","action":{"type":"ability","id":"full_circle","store":"plain_rupture_rune"},"conditions":[{"metric":"enemies_in_aoe","op":"gte","value":2}],"join":"and"}'::jsonb),
  ('skirmisher', 1, '{"id":"d_impale","action":{"type":"ability","id":"impale","store":"plain_rupture_rune"},"conditions":[{"metric":"in_fight","op":"eq","value":true}],"join":"and"}'::jsonb)
-- ⟦/rune-moves⟧
) q(role, ord, slot) where r.role = q.role and r.ord = q.ord and r.slot->>'id' = q.slot->>'id';

-- ── §4 SELF-CHECK: every default slot is one a player could save, a default rune slot names its Shop rune, and a bar saved before still passes ──
do $$
declare v jsonb; r record; t text;
begin
  -- (run again after 3575: the two rune skills of Spirit Blades are in 3573's list, which follows, and 3575 checks its own default slots)
  for r in select role, ord, slot from public.hr_hunt_role_rules where slot->'action'->>'id' is distinct from 'burning_blades' and slot->'action'->>'id' is distinct from 'frozen_blades' order by role, ord loop
    v := public.hr_hunt_slot_check(r.slot);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the % default slot % is refused: %', r.role, r.ord, v; end if;
  end loop;
  select string_agg(q.slot->'action'->>'id', ', ') into t from public.hr_hunt_role_rules q join public.hr_hunt_abilities ab on ab.ability_id = q.slot->'action'->>'id'
   where (ab.rune is not null) <> (q.slot->'action' ? 'store');
  if t is not null then raise exception 'VERIFY: a default slot and its rune disagree: %', t; end if;
  foreach t in array array['full_circle', 'harvest_ring', 'impale', 'barbed_spear'] loop
    v := public.hr_hunt_slot_check(jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', t), 'conditions', '[]'::jsonb, 'join', 'and'));
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: a % saved before is refused: %', t, v; end if;
    v := public.hr_hunt_slot_check(jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', t, 'store', 'plain_fire_rune'), 'conditions', '[]'::jsonb, 'join', 'and'));
    if v->>'error' is distinct from 'bad_store' then raise exception 'VERIFY: % takes a Fire Rune: %', t, v; end if;
  end loop;
end $$;
