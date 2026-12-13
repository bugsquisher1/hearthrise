-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1232-road-pick-never-down.sql — THE ROAD NEVER SENDS A COMPANY DOWN TO A GROUND IT HAS OUTGROWN TOO
-- (lane/ladder-10-30, designer, 2026-12-13; 12-targets C-11, "moving on is never a step down").
--
-- src/shell/hunt-list.js recommendation: past the best-paid ground's band, the next step up the road is a ground whose band's top is over the
-- best's AND (whose floor is not under the best's, OR whose band still holds the company's lowest Level). Before, a four of 20 past
-- Wickstead's band (10-18) was sent back to the Sewer (5-19, outgrown as well) whenever the Glade paid under NEXT_BAND_PM of the best.
--   hr_road_pick(integer[], jsonb)   RESTATED: 1219's body with that one condition in the NEXT_BAND_PM step. Nothing else moves.
-- tests/keep-going.mjs KG-PICK plays this twin against hunt-list.js on 600 drawn companies; tests/hunt-floor-warning.mjs G8 holds the JS.
--
-- STATUS: supabase/migration-notes/1232-road-pick-never-down.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1219-one-hunt-road-pick.sql and every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. A second apply is byte-identical.
-- No player row, no client grant, no engine change. EDGE: none.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION: 1219's pick and the road are here ──
do $pre$
begin
  if to_regclass('public.hr_road_grounds') is null or to_regclass('public.hr_keep_going_rule') is null
     or to_regprocedure('public.hr_road_pick(integer[],jsonb)') is null then
    raise exception 'PRECONDITION: apply 1219-one-hunt-road-pick.sql first'; end if;
end $pre$;

-- ── §1 THE PICK: recommendation(levels, huntRows(), pays) -> { hunt, said }, step for step ──
create or replace function public.hr_road_pick(p_levels int[], p_pays jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r       public.hr_keep_going_rule%rowtype;
  v_lo    int; v_top int; v_n int;
  v_pays  jsonb := case when jsonb_typeof(p_pays) = 'object' then p_pays end;
  v_on    text[];
  v_max   bigint; v_best text; v_best_hi int; v_best_lo int; v_next text; v_row text;
begin
  select * into r from public.hr_keep_going_rule where id;
  select min(x), max(x), count(x) into v_lo, v_top, v_n from unnest(p_levels) x;   -- the whole Levels (a null is no Level)
  if coalesce(v_n, 0) = 0 then
    return (select jsonb_build_object('hunt', g.hunt_id, 'said', false) from public.hr_road_grounds g order by g.ord limit 1);
  end if;
  -- open: not closed to the company (an exit at or under its top Level); on: those, or every row when none is
  select array_agg(g.hunt_id order by g.ord) into v_on from public.hr_road_grounds g where not (g.ends_at is not null and v_top >= g.ends_at);
  if v_on is null then select array_agg(g.hunt_id order by g.ord) into v_on from public.hr_road_grounds g; end if;
  -- can: the rows the server's pays hold a number for; the best of them (bestPaid)
  select max(public.hr_keep_going_int(v_pays -> g.hunt_id)) into v_max from public.hr_road_grounds g where g.hunt_id = any (v_on);
  if v_max is not null then
    select g.hunt_id, g.band_hi, g.band_lo into v_best, v_best_hi, v_best_lo from public.hr_road_grounds g
     where g.hunt_id = any (v_on) and public.hr_keep_going_int(v_pays -> g.hunt_id) >= v_max - r.tie_pm
     order by g.band_lo desc, public.hr_keep_going_int(v_pays -> g.hunt_id) desc, g.name collate "C" limit 1;
    -- A GROUND OUTGROWN GIVES WAY (NEXT_BAND_PM): past the best's band, the next one up the road that pays enough of the best
    if v_lo > v_best_hi then
      select g.hunt_id into v_next from public.hr_road_grounds g
       where g.hunt_id = any (v_on) and public.hr_keep_going_int(v_pays -> g.hunt_id) is not null and g.band_hi > v_best_hi
         and (g.band_lo >= v_best_lo or g.band_hi >= v_lo)   -- never DOWN to a ground outgrown too (1232)
         and public.hr_keep_going_int(v_pays -> g.hunt_id) * 1000 >= v_max * r.next_band_pm
       order by g.band_lo desc, public.hr_keep_going_int(v_pays -> g.hunt_id) desc, g.ord limit 1;
    end if;
    return jsonb_build_object('hunt', coalesce(v_next, v_best), 'said', true);
  end if;
  -- WITH NO NUMBER: the road by Level (high(list, edge): that band edge highest, then the higher floor, then the name), first that holds the
  -- company, then its lowest Level, then the highest below it, then the first open row
  select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_on) and g.band_lo <= v_lo and v_top <= g.band_hi
   order by g.band_lo desc, g.name collate "C" limit 1;
  if v_row is null then
    select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_on) and g.band_lo <= v_lo and v_lo <= g.band_hi
     order by g.band_lo desc, g.name collate "C" limit 1;
  end if;
  if v_row is null then
    select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_on) and g.band_hi < v_lo
     order by g.band_hi desc, g.band_lo desc, g.name collate "C" limit 1;
  end if;
  if v_row is null then v_row := v_on[1]; end if;
  return case when v_row is not null then jsonb_build_object('hunt', v_row, 'said', false) end;
end $fn$;

-- ── §2 GRANTS: owner-only, as 1219 left them ──
do $grants$
declare v_role text;
begin
  execute 'revoke all on function public.hr_road_pick(integer[],jsonb) from public, anon, authenticated, service_role';
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_road_pick(integer[],jsonb) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ──
-- (a) owner-only
-- (b) NEVER DOWN: a four of 20, Wickstead best, the Sewer (outgrown, a lower floor) over NEXT_BAND_PM, the Glade under it: it stays on Wickstead
-- (c) STILL FORWARD: a Level 54 past both Wickstead and the Glade, the Glade over NEXT_BAND_PM: it is sent on to the Glade (a higher floor)
-- (d) STILL HELD: a four of 19 past Wickstead, the Sewer (holds 19) over NEXT_BAND_PM, the Glade under: the Sewer, as before
do $chk$
declare v_r text;
begin
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, 'public.hr_road_pick(integer[],jsonb)', 'execute') then
      raise exception 'road-pick-never-down §4(a): % can run hr_road_pick', v_r; end if;
  end loop;
  if public.hr_road_pick(array[20, 20, 20, 20], '{"wickstead":1000,"millrace_sewer":900,"mosslight_glade":700,"meadowbrook_thicket":600}'::jsonb)->>'hunt'
     is distinct from 'wickstead' then
    raise exception 'road-pick-never-down §4(b): a four of 20 is sent to %', public.hr_road_pick(array[20, 20, 20, 20],
      '{"wickstead":1000,"millrace_sewer":900,"mosslight_glade":700,"meadowbrook_thicket":600}'::jsonb); end if;
  if public.hr_road_pick(array[54], '{"wickstead":1580,"mosslight_glade":1281,"meadowbrook_thicket":417}'::jsonb)->>'hunt' is distinct from 'mosslight_glade' then
    raise exception 'road-pick-never-down §4(c): a Level 54 is sent to %', public.hr_road_pick(array[54], '{"wickstead":1580,"mosslight_glade":1281,"meadowbrook_thicket":417}'::jsonb); end if;
  if public.hr_road_pick(array[19, 19, 19, 19], '{"wickstead":1000,"millrace_sewer":900,"mosslight_glade":700}'::jsonb)->>'hunt' is distinct from 'millrace_sewer' then
    raise exception 'road-pick-never-down §4(d): a four of 19 is sent to %', public.hr_road_pick(array[19, 19, 19, 19], '{"wickstead":1000,"millrace_sewer":900,"mosslight_glade":700}'::jsonb); end if;
end $chk$;
