-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2841-slow-job-alarm.sql — AN HOURLY OR DAILY JOB THAT FAILS OR STOPS REACHES A PERSON
--
-- STATUS: supabase/migration-notes/2841-slow-job-alarm.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2027-02-22-alert-relay.sql, whose alert_run it restates.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. hr_ops.alert_watch's cron-failing asks for 3 failures in 15 minutes, which only a job that runs every 5 minutes or faster can give. A job
--   that runs every 10 minutes, hourly or daily could fail for ever: hr_cron_health files it as 'warn', and the relay posts only 'critical'
--   (the outside audit, 2026-12-25).
-- THE RULE (hr_ops.alert_jobs), for every active job that runs less often than every 5 minutes. One critical alert a job when
--     it is FAILING: its last 3 finished runs all failed; one is enough when it runs twice a day or less, or
--     it has STOPPED: no success for 3 of its intervals (2 and an hour when it runs twice a day or less), read twice, an hour apart, so an
--       outage that delayed every job does not file them all.
--   It clears, and says so, at the next success. A job with no run in the history (pg_cron's is pruned after 3 days) is left as it was: a new job
--   is not late, and a stopped one does not clear because its last run was pruned. A job unscheduled or switched off clears.
--   SILENT FOR: a job stuck "running" with no finished run in the history. Only failed and succeeded runs are read, so it reads as a new one.
-- hr_ops.cron_every(schedule): how often a schedule runs, from its text. One it cannot read counts as daily.
-- hr_ops.alert_run (the minute job) RESTATED: one step more, at minute 52 of the hour, in its own handler like the two it had, so a broken step
--   is told and holds the dead-man's ping.
-- COST: one read of pg_cron's run history an hour (about 175,000 rows at 3 days, no index by job), beside hr_cron_health's.
-- EXPLOIT SURFACE: none. No client or engine role can reach hr_ops; nothing here takes a value from a player.
-- OFF SWITCH: re-apply hr_ops.alert_run from 2027-02-22-alert-relay.sql §6.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_src text;
begin
  if to_regprocedure('hr_ops.alert_run()') is null or to_regprocedure('hr_ops.alert_note(text,boolean,interval,text,jsonb)') is null then
    raise exception '2841 PRECONDITION: 2027-02-22-alert-relay.sql first'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'hr_ops.alert_run()'::regprocedure;
  if position('2841-slow-job-alarm.sql' in v_src) = 0 and md5(v_src) is distinct from 'f678e864e853b004344cb3a046074e12' then
    raise exception '2841 PIN: hr_ops.alert_run is neither the body this was written over nor its own: md5 % - another file moved it; re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 HOW OFTEN A SCHEDULE RUNS ────────────────────────────────────────
create or replace function hr_ops.cron_every(p_schedule text)
returns interval language plpgsql immutable set search_path = pg_catalog as $fn$
declare f text[] := regexp_split_to_array(lower(btrim(coalesce(p_schedule, ''))), '\s+'); v_n int;
begin
  if array_length(f, 1) = 2 and f[1] ~ '^[0-9]+$' and f[2] ~ '^seconds?$' then return make_interval(secs => f[1]::int); end if;
  if array_length(f, 1) is distinct from 5 then return interval '1 day'; end if;
  if f[3] <> '*' or f[4] <> '*' or f[5] <> '*' then return interval '7 days'; end if;
  -- The hour field decides unless every hour is meant: a job that repeats inside some hours only is as slow as its longest gap.
  if f[2] = '*' then
    if f[1] = '*' then return interval '1 minute'; end if;
    v_n := coalesce(substring(f[1] from '/([0-9]+)$')::int, 60 / (1 + length(f[1]) - length(replace(f[1], ',', ''))));
    return make_interval(mins => greatest(1, v_n));
  end if;
  v_n := coalesce(substring(f[2] from '/([0-9]+)$')::int, 24 / (1 + length(f[2]) - length(replace(f[2], ',', ''))));
  return make_interval(hours => greatest(1, v_n));
end $fn$;

-- ── §2 THE SLOW JOBS ────────────────────────────────────────────────────
-- p_runs, p_jobs: pg_cron's own two tables, always; arguments only so §4 can prove the rule on probe tables.
create or replace function hr_ops.alert_jobs(p_runs regclass default to_regclass('cron.job_run_details'), p_jobs regclass default to_regclass('cron.job'))
returns integer language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare r record; v_seen text[] := '{}'; v_failing boolean; v_late boolean; v_n int := 0; v_rare boolean;
begin
  if p_runs is null or p_jobs is null then return 0; end if;
  for r in execute format($q$
      with slow as (select j.jobid, j.jobname::text as jobname, hr_ops.cron_every(j.schedule) as every from %1$s j where j.active and j.jobname is not null),
           runs as (select d.jobid, d.status, d.start_time, left(d.return_message, 160) as msg,
                           row_number() over (partition by d.jobid order by d.runid desc) as rn
                      from %2$s d join slow s on s.jobid = d.jobid and s.every > interval '5 minutes'
                     where d.status in ('failed', 'succeeded'))
      select s.jobname, s.every, count(u.jobid) as seen,
             count(*) filter (where u.rn <= 3 and u.status = 'failed') as bad3, bool_or(u.rn = 1 and u.status = 'failed') as bad1,
             max(u.msg) filter (where u.rn = 1 and u.status = 'failed') as msg,
             max(u.start_time) filter (where u.status = 'succeeded') as good, min(u.start_time) as first
        from slow s left join runs u on u.jobid = s.jobid
       where s.every > interval '5 minutes'
       group by s.jobname, s.every order by s.jobname $q$, p_jobs, p_runs)
  loop
    v_seen := v_seen || ('job:' || r.jobname);
    continue when r.seen = 0;
    v_rare := r.every >= interval '12 hours';
    v_failing := coalesce(r.bad3 >= 3 or (v_rare and r.bad1), false);
    v_late := coalesce(r.good, r.first) < now() - case when v_rare then 2 * r.every + interval '1 hour' else 3 * r.every end;
    if v_failing or v_late then v_n := v_n + 1; end if;
    perform hr_ops.alert_note('job:' || r.jobname, v_failing or v_late, case when v_failing then interval '0 seconds' else interval '50 minutes' end,
      case when v_failing then format('Scheduled job %s keeps failing (it runs every %s). The last: %s', r.jobname, r.every, coalesce(r.msg, 'no message'))
           else format('Scheduled job %s has stopped: it runs every %s and last succeeded %s.', r.jobname, r.every, coalesce(to_char(r.good at time zone 'UTC', 'YYYY-MM-DD HH24:MI "UTC"'), 'never')) end,
      jsonb_build_object('job', r.jobname, 'failing', v_failing, 'last_success', r.good));
  end loop;
  -- A job no longer scheduled is no longer late.
  for r in select w.code from hr_ops.watch_state w where w.code like 'job:%' and not w.code = any (v_seen) loop
    perform hr_ops.alert_note(r.code, false, interval '0 seconds', '', '{}'::jsonb);
  end loop;
  return v_n;
end $fn$;

-- ── §3 THE MINUTE RUN, ONE STEP MORE ────────────────────────────────────
create or replace function hr_ops.alert_run()
returns boolean language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare v_ok boolean := true; v_state text;
begin
  begin
    perform hr_ops.alert_watch();
  exception when others then
    v_ok := false;
    get stacked diagnostics v_state = returned_sqlstate;
    insert into public.maintenance_alerts (source, ref, severity, message, detail)
      values ('watch', 'watch-broken:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
              'The game watch itself failed (sqlstate ' || v_state || '): the conditions it covers are not being read.',
              jsonb_build_object('sqlstate', v_state))
      on conflict (ref) do nothing;
  end;
  -- SLOW JOBS (2841-slow-job-alarm.sql): once an hour, before the relay below tells what it filed. Its own handler: a fault here undoes nothing above.
  if extract(minute from now())::int = 52 then
    begin
      perform hr_ops.alert_jobs();
    exception when others then
      v_ok := false;
      get stacked diagnostics v_state = returned_sqlstate;
      insert into public.maintenance_alerts (source, ref, severity, message, detail)
        values ('watch', 'watch-jobs-broken:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
                'The slow-job watch failed (sqlstate ' || v_state || '): hourly and daily jobs are not being read.',
                jsonb_build_object('sqlstate', v_state))
        on conflict (ref) do nothing;
    end;
  end if;
  begin
    perform hr_ops.alert_relay(false);
  exception when others then
    v_ok := false;
  end;
  if v_ok then perform hr_ops.alert_deadman(); end if;
  return v_ok;
end $fn$;

revoke all on function hr_ops.cron_every(text), hr_ops.alert_jobs(regclass, regclass), hr_ops.alert_run() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function hr_ops.cron_every(text), hr_ops.alert_jobs(regclass, regclass), hr_ops.alert_run() from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED on probe tables, every row rolled back ─
do $chk$
declare v text; r record;
begin
  for r in select * from (values ('* * * * *', interval '1 minute'), ('10 seconds', interval '10 seconds'), ('*/5 * * * *', interval '5 minutes'), ('4-54/10 * * * *', interval '10 minutes'),
                                 ('7 * * * *', interval '1 hour'), ('0,30 * * * *', interval '30 minutes'), ('41 4 * * *', interval '1 day'), ('0 */6 * * *', interval '6 hours'),
                                 ('0 3 * * 1', interval '7 days'), ('odd', interval '1 day')) t(s, want) loop
    if hr_ops.cron_every(r.s) is distinct from r.want then raise exception '2841 §4: % reads as %, not %', r.s, hr_ops.cron_every(r.s), r.want; end if;
  end loop;
  foreach v in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v, 'hr_ops.alert_jobs(regclass,regclass)', 'execute') or has_function_privilege(v, 'hr_ops.alert_run()', 'execute') then
      raise exception '2841 §4: % can run the slow-job watch', v; end if;
  end loop;
  begin
    create temp table p2841_job (jobid bigint, jobname text, schedule text, active boolean) on commit drop;
    create temp table p2841_run (runid bigserial, jobid bigint, status text, return_message text, start_time timestamptz) on commit drop;
    insert into p2841_job values (1, 'p2841-hourly-bad', '7 * * * *', true), (2, 'p2841-daily-bad', '41 4 * * *', true), (3, 'p2841-stopped', '7 * * * *', true),
                                 (4, 'p2841-well', '7 * * * *', true), (5, 'p2841-minute', '* * * * *', true), (6, 'p2841-new', '7 * * * *', true);
    insert into p2841_run (jobid, status, return_message, start_time)
      select 1, 'failed', 'boom', now() - make_interval(hours => 3 - g) from generate_series(1, 3) g
      union all select 2, 'failed', 'boom', now() - interval '1 hour'
      union all select 3, 'succeeded', null, now() - interval '4 hours'
      union all select 4, s, 'once', now() - make_interval(mins => m) from (values ('failed', 125), ('failed', 65), ('succeeded', 5)) t(s, m)
      union all select 5, 'failed', 'boom', now() - make_interval(mins => g) from generate_series(1, 5) g;
    if hr_ops.alert_jobs('p2841_run'::regclass, 'p2841_job'::regclass) <> 3 then raise exception '2841 §4: the failing hourly, the failing daily and the stopped job are not the three found'; end if;
    select string_agg(split_part(a.ref, ':', 3), ',' order by a.ref) into v from public.maintenance_alerts a where a.ref like 'watch:job:p2841-%' and a.severity = 'critical';
    if v is distinct from 'p2841-daily-bad,p2841-hourly-bad' then raise exception '2841 §4: filed %, not the two that fail', v; end if;
    raise exception 'SENTINEL_2841';
  exception when others then
    if sqlerrm is distinct from 'SENTINEL_2841' then raise; end if;
  end;
  raise notice '2841 slow-job-alarm: hourly and daily jobs are read at minute 52';
end $chk$;
