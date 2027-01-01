-- ═════════════════════════════════════════════════════════════
-- supabase/migrations/4020-fight-length.sql — THE HUNT REPORT TIMES THE PARTY'S FIGHTS (Tyler, 2026-12-31: "an average fight duration in the Party
-- section of Hunt Analyzer").
--
-- STATUS: supabase/migration-notes/4020-fight-length.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 3591-trait-report.sql, the last writer of both bodies. BEFORE THE EDGE
-- THAT SENDS THE KEY: hr_hunt_report_ok refuses a key it does not know, and a refused report refuses the window's settle.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- One pair joins the report, `fights` (src/core/hunt/report.js): [packs the party cleared, ms those fights took], two whole numbers of at most 12
-- digits, each added window by window. Display counters alone: nothing is paid, gated or ranked on them. Both bodies are restated whole; a
-- second apply writes them again. No table, grant or signature moves.
-- REVERSIBLE: re-apply the two bodies of 3591-trait-report.sql, after an engine that no longer sends the key.
-- ═════════════════════════════════════════════════════════════

-- ── §0 THE BODIES THIS FILE RESTATES are 3591's (or this file's own, on a second apply), by md5: anything newer on them stops the apply, so a
--    key another file added is never dropped: a report with a key the check does not know refuses the hunt's settle ──
do $mig$
declare r record; v_def text; v_md5 text;
begin
  for r in select * from (values ('public.hr_hunt_report_ok(jsonb)', '2b67955d4f68369c4dc5532f9f30263e'), ('public.hr_hunt_report_add(jsonb,jsonb)', '5f8ec991d713c7c2ad60579886a9ba60')) x(sig, pin) loop
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if strpos(v_def, 'FIGHT-LENGTH (4020-fight-length.sql)') > 0 then continue; end if;
    v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
    if v_md5 <> r.pin then raise exception 'PIN: % is neither the image this file was cut from nor its own: md5 % - another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE SHAPE: hr_hunt_report_ok RESTATED WHOLE (3591's, + `fights`) ──
create or replace function public.hr_hunt_report_ok(p jsonb)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_k text; v_v jsonb; v_e jsonb; v_smax int; v_fmax int; v_max int; v_cap int; v_key text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  -- DANGER-FALLS (1057-danger-falls.sql): the scale's bounds, read only when the report carries its keys (a tier hunt's never does); the
  -- deepest step proved first, so each fall is read against it
  if p ? 'deep' or p ? 'falls' or p ? 'held' or p ? 'died' then
    select r.step_max into v_smax from public.hr_danger_rules r where r.id;
    select max(s.fall_pm) into v_fmax from public.hr_danger_stances s;
    v_max := public.hr_hunt_limit('report_falls_max');
    if v_smax is null or v_fmax is null or v_max is null then return false; end if;
    if not p ? 'deep' or jsonb_typeof(p->'deep') <> 'number' or (p->>'deep') !~ '^[0-9]{1,4}$' then return false; end if;
    if (p->>'deep')::int > v_smax then return false; end if;
  end if;
  for v_k, v_v in select key, value from jsonb_each(p) loop
    case v_k
      when 'low' then
        -- (each type is proved by its own statement before anything reads inside it: an OR's order is the planner's, never ours)
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) <> 4
           or jsonb_typeof(v_v->'pm') is distinct from 'number' or (v_v->>'pm') !~ '^[0-9]{1,4}$'
           or jsonb_typeof(v_v->'by') is distinct from 'string' or (v_v->>'by') !~ '^[a-z0-9_]{1,64}$'
           or jsonb_typeof(v_v->'blow') is distinct from 'string' or (v_v->>'blow') !~ '^[a-z0-9_]{1,64}$'
           or jsonb_typeof(v_v->'at') is distinct from 'number' or (v_v->>'at') !~ '^[0-9]{1,15}$' then return false; end if;
        -- (a whole number by now: the cast cannot raise)
        if (v_v->>'pm')::int > 1000 then return false; end if;
      when 'close' then
        if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,9}$' then return false; end if;
      when 'fired' then
        -- { rule id (conditions.js RULE_ID): uses }, at most 32 rules
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 32
           or exists (select 1 from jsonb_each(v_v) f where f.key !~ '^[a-z0-9_]{1,24}$' or jsonb_typeof(f.value) <> 'number'
                        or (f.value #>> '{}') !~ '^[0-9]{1,9}$') then return false; end if;
      when 'waits' then
        -- { rule id: { why (events.js rule_wait): n } }, at most 32 rules and 8 reasons a rule
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 32
           or exists (select 1 from jsonb_each(v_v) w where w.key !~ '^[a-z0-9_]{1,24}$' or jsonb_typeof(w.value) <> 'object') then return false; end if;
        if exists (select 1 from jsonb_each(v_v) w where (select count(*) from jsonb_object_keys(w.value)) > 8
                      or exists (select 1 from jsonb_each(w.value) x where x.key !~ '^[a-z_]{1,16}$' or jsonb_typeof(x.value) <> 'number'
                                   or (x.value #>> '{}') !~ '^[0-9]{1,9}$')) then return false; end if;
      when 'bar' then
        if jsonb_typeof(v_v) <> 'array' then return false; end if;
        if jsonb_array_length(v_v) > 16 then return false; end if;
        for v_e in select value from jsonb_array_elements(v_v) loop
          if jsonb_typeof(v_e) <> 'array' then return false; end if;
          if jsonb_array_length(v_e) <> 3
             or jsonb_typeof(v_e->0) <> 'string' or (v_e->>0) !~ '^[a-z0-9_]{1,24}$'
             or jsonb_typeof(v_e->1) <> 'string' or (v_e->>1) !~ '^[a-z0-9_]{1,64}$'
             or jsonb_typeof(v_e->2) <> 'number' or (v_e->>2) !~ '^[0-9]{1,3}$' then return false; end if;
        end loop;
      when 'gear' then
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) <> 3
           or exists (select 1 from jsonb_each(v_v) g where g.key not in ('w', 'a', 'n') or jsonb_typeof(g.value) <> 'number'
                        or (g.value #>> '{}') !~ '^[0-9]{1,4}$') then return false; end if;
      when 'imb' then
        -- IMBUE-NINE (2755-imbue-nine.sql): what each worn imbuement did { imbue id: whole number }, at most 6
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 6
           or exists (select 1 from jsonb_each(v_v) h where h.key !~ '^[a-z0-9_]{1,64}$'
                        or jsonb_typeof(h.value) <> 'number' or (h.value #>> '{}') !~ '^[0-9]{1,12}$') then return false; end if;
      when 'fights' then
        -- FIGHT-LENGTH (4020-fight-length.sql): [packs cleared, ms those fights took], whole numbers of at most 12 digits
        if jsonb_typeof(v_v) <> 'array' then return false; end if;
        if jsonb_array_length(v_v) <> 2 then return false; end if;
        if exists (select 1 from jsonb_array_elements(v_v) f where jsonb_typeof(f.value) <> 'number' or (f.value #>> '{}') !~ '^[0-9]{1,12}$') then return false; end if;
      when 'deep' then
        null;  -- DANGER-FALLS: proved above
      when 'held' then
        -- DEPTH-LIMIT (1929-depth-limit.sql): the deepest step held, at or under the deepest reached
        if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,4}$' then return false; end if;
        if (v_v #>> '{}')::int > (p->>'deep')::int then return false; end if;
      when 'died' then
        -- DEPTH-LIMIT: the last death, { at, from }, at or under the deepest reached
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) <> 2
           or jsonb_typeof(v_v->'at') is distinct from 'number' or (v_v->>'at') !~ '^[0-9]{1,14}$'
           or jsonb_typeof(v_v->'from') is distinct from 'number' or (v_v->>'from') !~ '^[0-9]{1,4}$' then return false; end if;
        if (v_v->>'from')::int > (p->>'deep')::int then return false; end if;
      when 'heal', 'took', 'attacks', 'countered', 'tr' then  -- ATTACK-REPORT (2772-attack-report.sql): the two as `heal`; TRAIT-REPORT (3591-trait-report.sql): `tr` too, at most 80 keys
        -- THE LEDGER (19-power-ledger L7, folded in while staged): the company's healing by source { id: n } (at most 16) and damage taken by
        -- seat { one digit: n } (at most 10), whole numbers of at most 12 digits
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        -- (the cap and the key pattern set first: a SQL CASE inside an IF would end the condition at its own THEN)
        v_cap := 10; v_key := '^[0-9]$';
        if v_k <> 'took' then v_cap := 16; v_key := '^[a-z0-9_]{1,64}$'; end if;
        if v_k = 'tr' then v_cap := 80; v_key := '^[a-z0-9_]{1,32}$'; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > v_cap
           or exists (select 1 from jsonb_each(v_v) h where h.key !~ v_key
                        or jsonb_typeof(h.value) <> 'number' or (h.value #>> '{}') !~ '^[0-9]{1,12}$') then return false; end if;
      when 'sup' then
        -- THE LEDGER: the hero's store bill and time by step bucket { step: [gold, ms] } (at most 32, each a step of the scale)
        if jsonb_typeof(v_v) <> 'object' then return false; end if;
        if (select count(*) from jsonb_object_keys(v_v)) > 32
           or exists (select 1 from jsonb_each(v_v) u where u.key !~ '^[0-9]{1,4}$' or jsonb_typeof(u.value) <> 'array') then return false; end if;
        if exists (select 1 from jsonb_each(v_v) u where jsonb_array_length(u.value) <> 2
                     or jsonb_typeof(u.value->0) is distinct from 'number' or (u.value->>0) !~ '^[0-9]{1,12}$'
                     or jsonb_typeof(u.value->1) is distinct from 'number' or (u.value->>1) !~ '^[0-9]{1,12}$') then return false; end if;
        -- (keys are whole numbers by now: the cast cannot raise)
        if exists (select 1 from jsonb_object_keys(v_v) k where k::int > coalesce((select r.step_max from public.hr_danger_rules r where r.id), -1)) then
          return false; end if;
      when 'falls' then
        -- DANGER-FALLS (1057-danger-falls.sql): [{ at, from, to, hero?, pm, monster }], 1..report_falls_max of them
        if jsonb_typeof(v_v) <> 'array' then return false; end if;
        if jsonb_array_length(v_v) < 1 or jsonb_array_length(v_v) > v_max then return false; end if;
        for v_e in select value from jsonb_array_elements(v_v) loop
          if jsonb_typeof(v_e) <> 'object' then return false; end if;
          if exists (select 1 from jsonb_object_keys(v_e) k where k not in ('at', 'from', 'to', 'hero', 'pm', 'monster'))
             or jsonb_typeof(v_e->'at') is distinct from 'number' or (v_e->>'at') !~ '^[0-9]{1,15}$'
             or jsonb_typeof(v_e->'from') is distinct from 'number' or (v_e->>'from') !~ '^[0-9]{1,4}$'
             or jsonb_typeof(v_e->'to') is distinct from 'number' or (v_e->>'to') !~ '^[0-9]{1,4}$'
             or jsonb_typeof(v_e->'pm') is distinct from 'number' or (v_e->>'pm') !~ '^[0-9]{1,4}$'
             or (v_e ? 'hero' and (jsonb_typeof(v_e->'hero') is distinct from 'number' or (v_e->>'hero') !~ '^[0-9]$'))
             or jsonb_typeof(v_e->'monster') is distinct from 'string' or (v_e->>'monster') !~ '^[a-z0-9_]{1,64}$' then return false; end if;
          -- (whole numbers by now) a fall never climbs, never starts past the deepest step, and reads under a stance's trigger (0: a death)
          if (v_e->>'to')::int > (v_e->>'from')::int or (v_e->>'from')::int > (p->>'deep')::int or (v_e->>'pm')::int >= v_fmax then
            return false; end if;
        end loop;
      else return false;
    end case;
  end loop;
  return true;
end $fn$;
revoke execute on function public.hr_hunt_report_ok(jsonb) from public, anon, authenticated, service_role;

-- ── §2 THE FOLD: hr_hunt_report_add RESTATED WHOLE (3591's, + `fights` added) ──
create or replace function public.hr_hunt_report_add(p_a jsonb, p_b jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  a jsonb := case when jsonb_typeof(p_a) = 'object' then p_a else '{}'::jsonb end;
  b jsonb := case when jsonb_typeof(p_b) = 'object' then p_b else '{}'::jsonb end;
  v_low jsonb; v_fired jsonb; v_waits jsonb; v_dry jsonb; v_inner jsonb; v_k text; v_av jsonb; v_bv jsonb;
  v_met jsonb := '{}'::jsonb; v_falls jsonb; v_max int; v_heal jsonb; v_took jsonb; v_sup jsonb;
begin
  v_low := case when jsonb_typeof(b->'low') is distinct from 'object' then a->'low'
                when jsonb_typeof(a->'low') is distinct from 'object' then b->'low'
                when (b->'low'->>'pm')::int < (a->'low'->>'pm')::int
                  or ((b->'low'->>'pm')::int = (a->'low'->>'pm')::int and (b->'low'->>'at')::bigint < (a->'low'->>'at')::bigint) then b->'low'
                else a->'low' end;
  select jsonb_object_agg(k, v) into v_fired from (
    select k, sum(n) as v from (
      select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'fired') = 'object' then a->'fired' else '{}'::jsonb end)
      union all
      select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'fired') = 'object' then b->'fired' else '{}'::jsonb end)) u
    group by k order by min(o), k limit 48) f;
  for v_k, v_av, v_bv in
    select k, (array_agg(v) filter (where o = 0))[1], (array_agg(v) filter (where o = 1))[1]
      from (select key as k, value as v, 0 as o from jsonb_each(case when jsonb_typeof(a->'waits') = 'object' then a->'waits' else '{}'::jsonb end)
            union all
            select key, value, 1 from jsonb_each(case when jsonb_typeof(b->'waits') = 'object' then b->'waits' else '{}'::jsonb end)) u
     group by k order by min(o), k limit 48
  loop
    select jsonb_object_agg(why, v) into v_inner from (
      select why, sum(n) as v from (
        select key as why, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(v_av) = 'object' then v_av else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(v_bv) = 'object' then v_bv else '{}'::jsonb end)) r
      group by why order by min(o), why limit 8) s;
    v_waits := coalesce(v_waits, '{}'::jsonb) || jsonb_build_object(v_k, coalesce(v_inner, '{}'::jsonb));
  end loop;
  select jsonb_object_agg(k, v) into v_dry from (
    select k, min(at) as v from (
      select key as k, (value #>> '{}')::bigint as at, 0 as o from jsonb_each(case when jsonb_typeof(a->'dry') = 'object' then a->'dry' else '{}'::jsonb end)
      union all
      select key, (value #>> '{}')::bigint, 1 from jsonb_each(case when jsonb_typeof(b->'dry') = 'object' then b->'dry' else '{}'::jsonb end)) u
    group by k order by min(o), k limit 32) d;
  -- DANGER-FALLS (1057-danger-falls.sql): the falls of both, read only when a side has any (a settle off the scale reads nothing more)
  if jsonb_typeof(a->'falls') = 'array' or jsonb_typeof(b->'falls') = 'array' then
    v_max := greatest(0, coalesce(public.hr_hunt_limit('report_falls_max'), 0));
    select jsonb_agg(k.e order by k.at) into v_falls from (
      select d.e, d.at from (
        select distinct on (u.at) u.e, u.at from (
          select value as e, (value->>'at')::bigint as at, 0 as o
            from jsonb_array_elements(case when jsonb_typeof(a->'falls') = 'array' then a->'falls' else '[]'::jsonb end)
          union all
          select value, (value->>'at')::bigint, 1
            from jsonb_array_elements(case when jsonb_typeof(b->'falls') = 'array' then b->'falls' else '[]'::jsonb end)) u
        order by u.at, u.o) d
      order by d.at desc limit v_max) k;
  end if;
  -- THE LEDGER (19-power-ledger L7, folded in while staged): `heal` and `took` added key by key (old keys first, then new by name, up to
  -- 16 and 10), `sup` each bucket's [gold, ms] added (up to 32); read only when a side has the key
  if jsonb_typeof(a->'heal') = 'object' or jsonb_typeof(b->'heal') = 'object' then
    select jsonb_object_agg(k, v) into v_heal from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'heal') = 'object' then a->'heal' else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'heal') = 'object' then b->'heal' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 16) f;
  end if;
  if jsonb_typeof(a->'took') = 'object' or jsonb_typeof(b->'took') = 'object' then
    select jsonb_object_agg(k, v) into v_took from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'took') = 'object' then a->'took' else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'took') = 'object' then b->'took' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 10) f;
  end if;
  if jsonb_typeof(a->'sup') = 'object' or jsonb_typeof(b->'sup') = 'object' then
    select jsonb_object_agg(k, jsonb_build_array(g, ms)) into v_sup from (
      select k, sum(g) as g, sum(ms) as ms from (
        select key as k, (value->>0)::numeric as g, (value->>1)::numeric as ms, 0 as o
          from jsonb_each(case when jsonb_typeof(a->'sup') = 'object' then a->'sup' else '{}'::jsonb end)
        union all
        select key, (value->>0)::numeric, (value->>1)::numeric, 1
          from jsonb_each(case when jsonb_typeof(b->'sup') = 'object' then b->'sup' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 32) f;
  end if;
  -- ATTACK-REPORT (2772-attack-report.sql): `attacks` and `countered` added key by key as `heal`, read only when a side has the key;
  -- TRAIT-REPORT (3591-trait-report.sql): `tr` the same, up to 80
  foreach v_k in array array['attacks', 'countered', 'tr'] loop
    continue when jsonb_typeof(a->v_k) is distinct from 'object' and jsonb_typeof(b->v_k) is distinct from 'object';
    select jsonb_object_agg(k, v) into v_inner from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->v_k) = 'object' then a->v_k else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->v_k) = 'object' then b->v_k else '{}'::jsonb end)) u
      group by k order by min(o), k limit (case v_k when 'tr' then 80 else 16 end)) f;
    v_met := v_met || jsonb_build_object(v_k, coalesce(v_inner, '{}'::jsonb));
  end loop;
  return v_met || jsonb_strip_nulls(jsonb_build_object(
    'low', v_low,
    'close', nullif(coalesce((a->>'close')::bigint, 0) + coalesce((b->>'close')::bigint, 0), 0),
    'fired', v_fired, 'waits', v_waits,
    'bar', coalesce(b->'bar', a->'bar'), 'gear', coalesce(b->'gear', a->'gear'),
    'dry', v_dry,
    'deep', greatest((a->>'deep')::bigint, (b->>'deep')::bigint), 'falls', v_falls,
    -- DEPTH-LIMIT (1929-depth-limit.sql): the deepest step held, and the later of the two deaths (the first of one instant)
    'held', greatest((a->>'held')::bigint, (b->>'held')::bigint),
    'died', case when coalesce((b->'died'->>'at')::bigint, -1) > coalesce((a->'died'->>'at')::bigint, -1) then b->'died' else a->'died' end,
    'heal', v_heal, 'took', v_took, 'sup', v_sup,
    -- FIGHT-LENGTH (4020-fight-length.sql): packs and ms each added, read only when a side has the key
    'fights', case when jsonb_typeof(a->'fights') = 'array' or jsonb_typeof(b->'fights') = 'array' then jsonb_build_array(
      coalesce((a->'fights'->>0)::numeric, 0) + coalesce((b->'fights'->>0)::numeric, 0),
      coalesce((a->'fights'->>1)::numeric, 0) + coalesce((b->'fights'->>1)::numeric, 0)) end,
    -- IMBUE-NINE (2755-imbue-nine.sql): each imbuement's count added, old keys first, up to 6
    'imb', case when jsonb_typeof(a->'imb') = 'object' or jsonb_typeof(b->'imb') = 'object' then (select jsonb_object_agg(k, v) from (
      select k, sum(n) as v from (
        select key as k, (value #>> '{}')::numeric as n, 0 as o from jsonb_each(case when jsonb_typeof(a->'imb') = 'object' then a->'imb' else '{}'::jsonb end)
        union all
        select key, (value #>> '{}')::numeric, 1 from jsonb_each(case when jsonb_typeof(b->'imb') = 'object' then b->'imb' else '{}'::jsonb end)) u
      group by k order by min(o), k limit 6) f) end));
end $fn$;
revoke execute on function public.hr_hunt_report_add(jsonb, jsonb) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
-- (a) the pair passes and bad ones are refused; (b) it adds, from either side alone too; (c) a report without it folds as it did; (d) no client
-- runs either body; (e) the widest report the fold can keep fits the column's 32 KB CHECK (1053), as 3591 proves it, with this pair.
do $$
declare v jsonb; r record; w jsonb; v_max int; v_smax int; v_fmax int;
begin
  if not public.hr_hunt_report_ok('{"fights": [12, 288000], "took": {"0": 4}}'::jsonb) or not public.hr_hunt_report_ok('{"fights": [0, 999999999999]}'::jsonb) then
    raise exception '4020 CHECK(a): a report with the pair was refused'; end if;
  for r in select x.p from (values ('{"fights": 3}'::jsonb), ('{"fights": {"n": 1}}'), ('{"fights": [1]}'), ('{"fights": [1, 2, 3]}'), ('{"fights": [-1, 2]}'), ('{"fights": [1.5, 2]}'),
      ('{"fights": ["1", 2]}'), ('{"fights": [1, null]}'), ('{"fights": [1, 1234567890123]}'), ('{"fight": [1, 2]}')) x(p) loop
    if public.hr_hunt_report_ok(r.p) then raise exception '4020 CHECK(a): % was accepted', r.p; end if;
  end loop;
  v := public.hr_hunt_report_add('{"fights": [3, 70000], "close": 2}'::jsonb, '{"fights": [1, 20000], "close": 1}'::jsonb);
  if v is distinct from '{"fights": [4, 90000], "close": 3}'::jsonb or not public.hr_hunt_report_ok(v) then raise exception '4020 CHECK(b): the fold is %', v; end if;
  if public.hr_hunt_report_add('{}'::jsonb, '{"fights": [1, 20000]}'::jsonb) is distinct from '{"fights": [1, 20000]}'::jsonb
     or public.hr_hunt_report_add('{"fights": [1, 20000]}'::jsonb, '{"close": 1}'::jsonb) is distinct from '{"fights": [1, 20000], "close": 1}'::jsonb then
    raise exception '4020 CHECK(b): one side alone does not fold'; end if;
  v := public.hr_hunt_report_add('{"tr": {"a": 1}, "attacks": {"roost": 3}, "close": 2}'::jsonb, '{"tr": {"a": 3}, "attacks": {"roost": 2}}'::jsonb);
  if v is distinct from '{"tr": {"a": 4}, "attacks": {"roost": 5}, "close": 2}'::jsonb then raise exception '4020 CHECK(c): a report without it folds as %', v; end if;
  v_max := public.hr_hunt_limit('report_falls_max');
  select step_max into v_smax from public.hr_danger_rules where id;
  select max(fall_pm) into v_fmax from public.hr_danger_stances;
  v := '{}'::jsonb;
  for i in 1..4 loop
    w := (select jsonb_build_object(
      'low', jsonb_build_object('pm', 0, 'by', repeat('m', 64), 'blow', repeat('b', 64), 'at', 999999999999999), 'close', 999999999,
      'fired', jsonb_object_agg(lpad(i::text || g::text, 24, 'r'), 999999999),
      'waits', jsonb_object_agg(lpad(i::text || g::text, 24, 'w'), (select jsonb_object_agg(lpad(chr(96 + h), 16, 'y'), 999999999) from generate_series(1, 8) h)),
      'bar', (select jsonb_agg(jsonb_build_array(lpad(k::text, 24, 'r'), repeat('u', 64), 999)) from generate_series(1, 16) k),
      'gear', jsonb_build_object('w', 9999, 'a', 9999, 'n', 9999), 'deep', v_smax,
      'falls', (select jsonb_agg(jsonb_build_object('at', 999999999999000 + i * 100 + f, 'from', v_smax, 'to', v_smax, 'hero', 9, 'pm', v_fmax - 1, 'monster', repeat('z', 64))) from generate_series(1, v_max) f),
      'heal', (select jsonb_object_agg(lpad(i::text || h::text, 64, 'h'), 999999999999) from generate_series(1, 16) h),
      'attacks', (select jsonb_object_agg(lpad(i::text || h::text, 64, 'a'), 999999999999) from generate_series(1, 16) h),
      'countered', (select jsonb_object_agg(lpad(i::text || h::text, 64, 'c'), 999999999999) from generate_series(1, 16) h),
      'tr', (select jsonb_object_agg(lpad(i::text || h::text, 32, 't'), 999999999999) from generate_series(1, 80) h),
      'fights', '[999999999999, 999999999999]'::jsonb,
      'took', (select jsonb_object_agg(s::text, 999999999999) from generate_series(0, 9) s),
      'sup', (select jsonb_object_agg((v_smax - i * 100 - b)::text, jsonb_build_array(999999999999, 999999999999)) from generate_series(1, 32) b))
      from generate_series(1, 32) g);
    if not public.hr_hunt_report_ok(w) then raise exception '4020 CHECK(e): the widest good window was refused'; end if;
    v := public.hr_hunt_report_add(v, w || jsonb_build_object('dry', (select jsonb_object_agg(lpad(i::text || d::text, 64, 'd'), 999999999999999) from generate_series(1, 40) d)));
  end loop;
  if octet_length(v::text) > 32768 then raise exception '4020 CHECK(e): the widest folded report is % bytes, past its 32 KB CHECK', octet_length(v::text); end if;
  for r in select x.role, x.fn from (values ('anon', 'public.hr_hunt_report_ok(jsonb)'), ('authenticated', 'public.hr_hunt_report_ok(jsonb)'),
      ('anon', 'public.hr_hunt_report_add(jsonb,jsonb)'), ('authenticated', 'public.hr_hunt_report_add(jsonb,jsonb)')) x(role, fn) loop
    if has_function_privilege(r.role, r.fn, 'execute') then raise exception '4020 CHECK(d): % can run %', r.role, r.fn; end if;
  end loop;
end $$;
