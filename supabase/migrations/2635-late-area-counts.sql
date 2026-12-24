-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2635-late-area-counts.sql: THE LATE AND NEW WEAPONS' AREA ABILITIES FIT A SAVED BAR'S "THIS MANY MONSTERS" TOO
--
-- STATUS: supabase/migration-notes/2635-late-area-counts.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 2000-bar-counts-fit.sql, whose list of sizes this widens, and 2622 (the abilities).
--
-- WHY: 2000 names the most each area ability can hit, for the abilities of its day. The late abilities, the javelin's, the grimoire's and the scythe's came after
--   it, so a crossbow's Siege Bolt saved at "3 or more" and played by a javelin as Impale, which hits 2 at most, would never be cast.
-- RULE: 2000's, unchanged (src/core/hunt/conditions.js slotAs). Only the list grows; tests/hunt-core/conditions.mjs sql-rows holds the last one to the engine's.
-- FUNCTIONS: hr_hunt_place_bar (one literal replaced; read only). EDGE: any order. REVERSIBLE: the literal put back. No table, no row.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure), chr(13), '');
  c_was constant text := $o$'{"cross_cut": 3, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "gash": 8, "green_sickness": 9, "harrow": 8, "hoarfrost": 9, "lunge": 2, "raking_shot": 4, "red_harvest": 8, "skewer": 3, "turning_cut": 8}'::jsonb$o$;
  c_now constant text := $n$'{"arrowfall": 25, "caltrops": 9, "cross_cut": 3, "ember_bed": 9, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "full_circle": 8, "gash": 8, "green_sickness": 9, "hailfall": 25, "half_moon": 8, "harrow": 8, "harvest_ring": 8, "hoarfrost": 9, "hush": 25, "impale": 2, "limepot": 9, "lunge": 2, "nettle_field": 9, "quake_line": 4, "raking_shot": 4, "red_harvest": 8, "rime_volley": 9, "skewer": 3, "spear_volley": 9, "turning_cut": 8, "windrow": 4}'::jsonb$n$;
begin
  if strpos(v_def, c_now) > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) <> length(c_was) then
    raise exception 'PRECONDITION: hr_hunt_place_bar does not hold 2000-bar-counts-fit.sql''s list once: apply it first, or re-derive this file'; end if;
  execute replace(v_def, c_was, c_now);
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4): 2000's six reads stand, the new weapons' own fit, and no client may call it ──
do $chk$
declare v_got text;
begin
  select string_agg(coalesce(b.s->'action'->>'id', '-') || ' ' || coalesce(b.s->'conditions'->0->>'op', '-') || coalesce(b.s->'conditions'->0->>'value', '-'), ',' order by t.i) into v_got
    from (values (1, 'crossbow', 'raking_shot', 'gte', 3), (2, 'sword', 'turning_cut', 'gte', 6), (3, 'dual_axe', 'turning_cut', 'gte', 5),
                 (4, 'crossbow', 'raking_shot', 'lt', 3), (5, 'crossbow', 'skewer', 'gte', 3), (6, 'ranged', 'raking_shot', 'gte', 3),
                 (7, 'javelin', 'skewer', 'gte', 9), (8, 'javelin', 'skewer', 'gte', 3), (9, 'javelin', 'siege_bolt', 'gte', 3), (10, 'scythe', 'turning_cut', 'gte', 8)) t(i, d, a, op, n)
    cross join lateral (select public.hr_hunt_place_bar('00000000-0000-0000-0000-000000000000'::uuid, 0, jsonb_build_array(jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', t.a),
      'conditions', jsonb_build_array(jsonb_build_object('metric', 'enemies_in_aoe', 'op', t.op, 'value', t.n)), 'join', 'and')), 'ranger', t.d)->0 as s) b;
  if v_got is distinct from 'skewer gte2,cross_cut gte2,harrow gte5,skewer lt3,skewer gte3,raking_shot gte3,spear_volley gte2,spear_volley gte3,impale gte2,full_circle gte2' then raise exception 'VERIFY: a saved count reads as %', v_got; end if;
  if has_function_privilege('anon', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute') then raise exception 'VERIFY: a client may call hr_hunt_place_bar'; end if;
end $chk$;
