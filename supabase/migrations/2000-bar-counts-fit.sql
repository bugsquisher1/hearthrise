-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2000-bar-counts-fit.sql: A SAVED BAR'S "THIS MANY MONSTERS" FITS THE ABILITY THE WORN WEAPON PLAYS THERE
--
-- STATUS: supabase/migration-notes/2000-bar-counts-fit.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1933-weapon-abilities-bar.sql (whose hr_hunt_place_bar this splices).
--
-- WHY (the review, 2026-12-24): a bow's Raking Shot saved at "3 or more monsters" is played by a crossbow as Skewer, which hits 3 at most, so it needed a
--   full line every time: 15 casts an hour where the suggested 2 gives 90.
-- RULE (src/core/hunt/conditions.js slotAs, the same one): only where the ability is another one than the saved, and only an "or more" count at or above the
--   most it can hit: read as 2, ABILITY_RULES.areaMin. A count it can meet stands, and so does one saved on the ability itself. The stored slot is never rewritten.
-- FUNCTIONS: hr_hunt_place_bar (spliced after one line; read only). The sizes are held to the engine's by tests/hunt-core/conditions.mjs sql-rows.
-- EDGE: any order. Between the two the bar's number and the fight's differ, no more. REVERSIBLE: the splice undone. No table, no row.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare
  c_fn   constant regprocedure := 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)';
  c_mark constant text := 'BAR-COUNTS-FIT (2000-bar-counts-fit.sql)';
  c_pin  constant text := '3fb23b44a1b2a092180d9257ed6cda3f';
  c_find constant text := $o$        v_d := jsonb_set(v_d, '{action}', (v_d->'action') - array['own', 'onEmpty', 'store']); end if;
$o$;
  c_new  constant text := $n$      -- BAR-COUNTS-FIT (2000-bar-counts-fit.sql): a count of monsters the weapon's own ability can hardly meet reads as its suggested one (conditions.js slotAs)
      if v_e->'action'->>'id' is distinct from v_d->'action'->>'id' and jsonb_array_length(coalesce(v_d->'conditions', '[]'::jsonb)) > 0 then
        v_d := jsonb_set(v_d, '{conditions}', (select jsonb_agg(case when c.v->>'metric' = 'enemies_in_aoe' and c.v->>'op' = 'gte' and (c.v->>'value')::numeric >= z.top
                                                                     then jsonb_set(c.v, '{value}', to_jsonb(2)) else c.v end order by c.i)
          from jsonb_array_elements(v_d->'conditions') with ordinality c(v, i)
          cross join (select ('{"cross_cut": 3, "fireball": 9, "firepot": 9, "flame_volley": 9, "frost_slam": 8, "gash": 8, "green_sickness": 9, "harrow": 8, "hoarfrost": 9, "lunge": 2, "raking_shot": 4, "red_harvest": 8, "skewer": 3, "turning_cut": 8}'::jsonb ->> (v_d->'action'->>'id'))::int as top) z)); end if;
$n$;
  v_def text := replace(pg_get_functiondef('public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)'::regprocedure), chr(13), ''); v_md5 text; v_n int;
begin
  if strpos(v_def, c_mark) > 0 then return; end if;
  v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  if v_md5 <> c_pin then raise exception 'PIN: % is not the image this file was cut from: md5 % - another file moved it; re-derive', c_fn, v_md5; end if;
  v_n := (length(v_def) - length(replace(v_def, c_find, ''))) / length(c_find);
  if v_n <> 1 then raise exception 'SPLICE: % holds the rune line % times', c_fn, v_n; end if;
  execute replace(v_def, c_find, c_find || c_new);
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4): the counts as each weapon reads them, and no client may call it ──
do $chk$
declare v_got text;
begin
  select string_agg(coalesce(b.s->'action'->>'id', '-') || ' ' || coalesce(b.s->'conditions'->0->>'op', '-') || coalesce(b.s->'conditions'->0->>'value', '-'), ',' order by t.i) into v_got
    from (values (1, 'crossbow', 'raking_shot', 'gte', 3), (2, 'sword', 'turning_cut', 'gte', 6), (3, 'dual_axe', 'turning_cut', 'gte', 5),
                 (4, 'crossbow', 'raking_shot', 'lt', 3), (5, 'crossbow', 'skewer', 'gte', 3), (6, 'ranged', 'raking_shot', 'gte', 3)) t(i, d, a, op, n)
    cross join lateral (select public.hr_hunt_place_bar('00000000-0000-0000-0000-000000000000'::uuid, 0, jsonb_build_array(jsonb_build_object('action', jsonb_build_object('type', 'ability', 'id', t.a),
      'conditions', jsonb_build_array(jsonb_build_object('metric', 'enemies_in_aoe', 'op', t.op, 'value', t.n)), 'join', 'and')), 'ranger', t.d)->0 as s) b;
  if v_got is distinct from 'skewer gte2,cross_cut gte2,harrow gte5,skewer lt3,skewer gte3,raking_shot gte3' then raise exception 'VERIFY: a saved count reads as %', v_got; end if;
  if has_function_privilege('anon', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_place_bar(uuid,integer,jsonb,text,text)', 'execute') then raise exception 'VERIFY: a client may call hr_hunt_place_bar'; end if;
end $chk$;
