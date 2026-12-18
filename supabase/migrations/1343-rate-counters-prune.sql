-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1343-rate-counters-prune.sql — A RATE COUNTER NOBODY IS COUNTING WITH IS DELETED
--   (lane/prelaunch-server, backend-architect, 2026-12-18; EA Security list S-128).
--
-- STATUS: supabase/migration-notes/1343-rate-counters-prune.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). NEW function and job; nothing restated. Applied as ONE transaction by the
--   apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE PROBLEM. hr_rate_counters holds one row per caller and bucket and nothing deleted any: about 45 rows an account for ever, and one a
--   signed-out address (1,428 of production's 1,715 rows on 2026-12-18).
-- THE RULE. A row whose window opened over TWO DAYS ago goes, 20,000 a run, hourly. hr_rate_ok restarts a row whose window has passed at 1,
--   which is what a missing row starts at, so deleting it changes no answer. THE LONGEST WINDOW ANY GATE READS IS ONE DAY (the sign-up log's
--   budget, hr_signup_gate; next the one-hour ones), so a live window is never two days old. tests/prelaunch-server.mjs PS-PRUNE reads every
--   hr_rate_ok caller on the chain and goes red if a window ever passes one day.
-- CONCURRENCY: `for update skip locked`: a row a request holds is left for the next run, and the age is read again under the lock.
-- COST: one scan of a small table an hour. No index on window_start on purpose: every counted call writes that column.
-- SURFACE: none (owner-only). EDGE, CLIENT: none. REVERSIBLE: select cron.unschedule('hr-rate-counters-prune'); drop the function.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_rate_counters_prune(p_limit int default 20000)
returns integer language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_keep constant interval := interval '2 days'; v_n int;
begin
  with old as materialized (
    select user_id, bucket from public.hr_rate_counters
     where window_start < now() - c_keep
     limit greatest(0, least(coalesce(p_limit, 20000), 100000))
       for update skip locked)
  delete from public.hr_rate_counters rc
   using old
   where rc.user_id = old.user_id and rc.bucket = old.bucket and rc.window_start < now() - c_keep;
  get diagnostics v_n = row_count;
  return v_n;
end $fn$;

do $mig$
declare v_role text;
begin
  revoke all on function public.hr_rate_counters_prune(int) from public;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_rate_counters_prune(int) from %I', v_role); end if;
  end loop;
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '1343: pg_cron absent here; hr-rate-counters-prune is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-rate-counters-prune', '19 * * * *', 'select public.hr_rate_counters_prune(20000)');
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back ──
do $chk$
declare c_u constant uuid := md5('rate-counters-prune probe')::uuid; v_left text; v_role text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_rate_counters_prune(integer)', 'execute') then
      raise exception 'rate-counters-prune §4: % can run the prune', v_role; end if;
  end loop;
  begin
    insert into public.hr_rate_counters (user_id, bucket, window_start, n)
      values (c_u, 'old', now() - interval '49 hours', 9), (c_u, 'day', now() - interval '25 hours', 9), (c_u, 'live', now(), 9);
    perform public.hr_rate_counters_prune(100000);
    select string_agg(bucket, ',' order by bucket) into v_left from public.hr_rate_counters where user_id = c_u;
    if v_left is distinct from 'day,live' then raise exception 'rate-counters-prune §4: the prune left %', v_left; end if;
    raise exception 'probe_done' using errcode = 'HR001';
  exception when sqlstate 'HR001' then null;
  end;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'rate-counters-prune: a counter two days past goes, a live one stays';
end $chk$;
