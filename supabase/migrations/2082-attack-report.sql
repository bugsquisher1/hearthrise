-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2082-attack-report.sql — THE HUNT REPORT COUNTS THE ATTACKS A PARTY MET AND THE ONES IT COUNTERED (owner, 2026-12-23).
--
-- STATUS: supabase/migration-notes/2082-attack-report.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 1057-danger-falls.sql, the last writer of both bodies. BEFORE THE EDGE
-- THAT SENDS THE KEYS: hr_hunt_report_ok refuses a key it does not know, and a refused report refuses the window's settle.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- Two count maps join the report, `attacks` and `countered` ({ attack id: n }, src/core/hunt/report.js), at most 16 ids each:
--   hr_hunt_report_ok   takes them under the rule `heal` is held to (an id, a whole number of at most 12 digits, at most 16 keys)
--   hr_hunt_report_add  adds each key by key, as `heal`: the old keys first, then the new by name
-- Display counters alone: nothing is paid, gated or ranked on them. Each body is spliced on an anchor it holds exactly once; a second apply finds
-- its own mark and changes nothing. No table, grant or signature moves.
-- REVERSIBLE: re-apply §1 and §2 of 1057-danger-falls.sql, after an engine that no longer sends the keys.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_r record; v_def text; v_a text;
begin
  for v_r in select * from (values
    (1, 'public.hr_hunt_report_ok(jsonb)',
      $a$      when 'heal', 'took' then$a$,
      $b$      when 'heal', 'took', 'attacks', 'countered' then  -- ATTACK-REPORT (2082-attack-report.sql): the last two as `heal`$b$),
    (2, 'public.hr_hunt_report_ok(jsonb)',
      $a$        if v_k = 'heal' then v_cap := 16;$a$,
      $b$        if v_k <> 'took' then v_cap := 16;$b$),
    (3, 'public.hr_hunt_report_add(jsonb,jsonb)',
      $a$  v_falls jsonb; v_max int; v_heal jsonb;$a$,
      $b$  v_met jsonb := '{}'::jsonb; v_falls jsonb; v_max int; v_heal jsonb;$b$),
    (4, 'public.hr_hunt_report_add(jsonb,jsonb)',
      $a$  return jsonb_strip_nulls(jsonb_build_object($a$,
      $b$  -- ATTACK-REPORT (2082-attack-report.sql): `attacks` and `countered` added key by key as `heal`, read only when a side has the key
  foreach v_k in array array['attacks', 'countered'] loop
    continue when jsonb_typeof(a->v_k) is distinct from 'object' and jsonb_typeof(b->v_k) is distinct from 'object';
    select jsonb_object_agg(k, v) into v_inner from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->v_k) = 'object' then a->v_k else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->v_k) = 'object' then b->v_k else '{}'::jsonb end)) u
      group by k order by min(o), k limit 16) f;
    v_met := v_met || jsonb_build_object(v_k, coalesce(v_inner, '{}'::jsonb));
  end loop;
  return v_met || jsonb_strip_nulls(jsonb_build_object($b$)) as t(n, fn, find, repl) order by n loop
    v_def := pg_get_functiondef(v_r.fn::regprocedure);
    v_a := replace(v_r.repl, chr(13), '');
    continue when position(v_a in v_def) > 0;
    if (length(v_def) - length(replace(v_def, replace(v_r.find, chr(13), ''), ''))) <> length(replace(v_r.find, chr(13), '')) then
      raise exception '2082 SPLICE: % does not hold anchor % exactly once', v_r.fn, v_r.n; end if;
    execute replace(v_def, replace(v_r.find, chr(13), ''), v_a);
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
-- (a) both keys pass and bad ones are refused, `took` still holds one digit; (b) they add key by key and nothing else moves; (c) a report without them
-- folds as it did; (d) no client runs either body.
do $$
declare v jsonb; r record;
begin
  if not public.hr_hunt_report_ok('{"attacks": {"tail_lash": 3, "roost": 12}, "countered": {"roost": 5}, "heal": {"mend": 9}, "took": {"0": 4}}'::jsonb) then
    raise exception '2082 CHECK(a): a report with both maps was refused'; end if;
  for r in select x.p from (values ('{"attacks": {"Roost!": 1}}'::jsonb), ('{"attacks": {"roost": -1}}'), ('{"countered": {"roost": "1"}}'), ('{"countered": [1]}'),
      ('{"attacks": {"roost": 1.5}}'), ('{"took": {"roost": 1}}'), ('{"attacked": {"roost": 1}}'),
      ((select jsonb_build_object('attacks', jsonb_object_agg('a' || i, 1)) from generate_series(1, 17) i))) x(p) loop
    if public.hr_hunt_report_ok(r.p) then raise exception '2082 CHECK(a): % was accepted', r.p; end if;
  end loop;
  v := public.hr_hunt_report_add('{"attacks": {"roost": 3, "feed": 1}, "close": 2}'::jsonb, '{"attacks": {"roost": 2, "venom": 4}, "countered": {"roost": 1}, "close": 1}'::jsonb);
  if v is distinct from '{"attacks": {"roost": 5, "feed": 1, "venom": 4}, "countered": {"roost": 1}, "close": 3}'::jsonb then raise exception '2082 CHECK(b): the fold is %', v; end if;
  if not public.hr_hunt_report_ok(v) then raise exception '2082 CHECK(b): the fold is no report'; end if;
  v := public.hr_hunt_report_add('{"heal": {"mend": 3}, "close": 2}'::jsonb, '{"heal": {"mend": 2}, "took": {"1": 7}}'::jsonb);
  if v is distinct from '{"heal": {"mend": 5}, "took": {"1": 7}, "close": 2}'::jsonb then raise exception '2082 CHECK(c): a report without them folds as %', v; end if;
  v := public.hr_hunt_report_add('{"attacks": {}, "close": 1}'::jsonb, '{"close": 1}'::jsonb);
  if v is distinct from '{"attacks": {}, "close": 2}'::jsonb then raise exception '2082 CHECK(b): an empty map folds as %', v; end if;
  for r in select x.role, x.fn from (values ('anon', 'public.hr_hunt_report_ok(jsonb)'), ('authenticated', 'public.hr_hunt_report_ok(jsonb)'),
      ('anon', 'public.hr_hunt_report_add(jsonb,jsonb)'), ('authenticated', 'public.hr_hunt_report_add(jsonb,jsonb)')) x(role, fn) loop
    if has_function_privilege(r.role, r.fn, 'execute') then raise exception '2082 CHECK(d): % can run %', r.role, r.fn; end if;
  end loop;
end $$;
