-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3780-outside-watch.sql — WHAT THE OUTSIDE WATCH MAY READ ONCE A MINUTE, AND WHO NOTICES IF THE WATCH ITSELF STOPS.
--
-- STATUS: supabase/migration-notes/3780-outside-watch.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. The outside watch (services/outside-watch) runs without this file; with it, it also sees requests stuck
--   behind others, late jobs, hunts behind and database load, and an incident's evidence is kept here too.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: none. CLIENT: none.
--
-- §1 hr_ops.outside_watch: one row: the sha256 of the watch's key (none = everybody is refused), and when it last asked. hr_ops.outside_evidence: the
--    last 20 incidents, 1.5 MB each at most.
-- §2 public.hr_outside_watch(key, detail, since, evidence): machine-room numbers only. No player's name, id, email, gold or item is in any answer: a
--    statement's quoted values and numbers are blanked before 160 characters of it leave. Refused without the key, then 30 a minute at most.
-- §3 hr_ops.outside_seen(): every 5 minutes. Once a key is set, 10 minutes without a word from the watch files one critical alert, which the
--    relay posts. Each side now says when the other is gone.
-- COST: one call a minute: the newest 1,500 job runs by primary key (4 ms on live), the session list, one capacity row. One row updated a minute.
-- EXPLOIT SURFACE DELTA: one function anon may call. Without the key it reads one row and hashes the argument. The key is 256 random bits, made on the
--   Coordinator's PC and never stored here. It writes nothing a player owns.
-- REVERSIBLE: select public.hr_cron_drop('hr-outside-seen'); drop function public.hr_outside_watch(text,boolean,timestamptz,jsonb), hr_ops.outside_seen();
--   drop table hr_ops.outside_watch, hr_ops.outside_evidence; delete from public.hr_client_rpc_baseline where proname = 'hr_outside_watch';
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regnamespace('hr_ops') is null or to_regprocedure('hr_ops.alert_note(text,boolean,interval,text,jsonb)') is null
     or to_regclass('hr_ops.capacity_samples') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regprocedure('public.hr_rate_ok(uuid,text,integer,interval)') is null then
    raise exception 'PRECONDITION: an object this file reads is missing'; end if;
end $mig$;

-- ── §1 ───────────────────────────────────────────────────────────────────────
create table if not exists hr_ops.outside_watch (
  id      boolean primary key default true check (id),
  sha256  text check (sha256 ~ '^[0-9a-f]{64}$'),
  seen_at timestamptz
);
insert into hr_ops.outside_watch (id) values (true) on conflict (id) do nothing;
create table if not exists hr_ops.outside_evidence (
  id   bigserial primary key,
  at   timestamptz not null default now(),
  body jsonb not null check (pg_column_size(body) < 1600000)
);
alter table hr_ops.outside_watch enable row level security;
alter table hr_ops.outside_evidence enable row level security;
revoke all on table hr_ops.outside_watch, hr_ops.outside_evidence from public;
revoke all on sequence hr_ops.outside_evidence_id_seq from public;

-- ── §2 ───────────────────────────────────────────────────────────────────────
create or replace function public.hr_outside_watch(p_key text, p_detail boolean default false, p_since timestamptz default null, p_evidence jsonb default null)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public as $fn$
declare
  v jsonb := '{}'::jsonb; v_jobs jsonb; v_cap record;
  v_to timestamptz := now() - interval '70 seconds';               -- a job that can't start is marked a while after its time: count up to here, each once
  v_from timestamptz := greatest(coalesce(p_since, now() - interval '130 seconds'), now() - interval '15 minutes');
begin
  if p_key is null or length(p_key) > 200 or not exists (
       select 1 from hr_ops.outside_watch w where w.id and w.sha256 = encode(sha256(convert_to(p_key, 'UTF8')), 'hex')) then
    return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  if not public.hr_rate_ok('00000000-0000-0000-0000-000000000000', 'outside_watch', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  update hr_ops.outside_watch set seen_at = now() where id;

  if p_evidence is not null then
    insert into hr_ops.outside_evidence (body) values (p_evidence);
    delete from hr_ops.outside_evidence where id <= (select max(e.id) from hr_ops.outside_evidence e) - 20;
    return jsonb_build_object('ok', true, 'kept', true);
  end if;

  select jsonb_build_object(
      'conns', count(*), 'active', count(*) filter (where a.state = 'active'), 'idle', count(*) filter (where a.state = 'idle'),
      'idle_in_tx', count(*) filter (where a.state like 'idle in transaction%'),
      'blocked', count(*) filter (where a.wait_event_type = 'Lock'),
      'blocked_s', coalesce(round(max(extract(epoch from clock_timestamp() - a.query_start)) filter (where a.wait_event_type = 'Lock'), 1), 0),
      'on_disk', count(*) filter (where a.state = 'active' and a.wait_event_type = 'IO'),
      'longest_s', coalesce(round(max(extract(epoch from clock_timestamp() - a.query_start)) filter (where a.state = 'active'), 1), 0),
      'oldest_conn_h', coalesce(round(max(extract(epoch from now() - a.backend_start)) / 3600, 1), 0))
    into v from pg_stat_activity a where a.backend_type = 'client backend' and a.pid <> pg_backend_pid();
  v := v || (select jsonb_build_object('temp_bytes', d.temp_bytes, 'deadlocks', d.deadlocks, 'rollbacks', d.xact_rollback) from pg_stat_database d where d.datname = current_database())
         || jsonb_build_object('wal_bytes', pg_wal_lsn_diff(pg_current_wal_lsn(), '0/0'), 'jobs_to', v_to);

  if to_regclass('cron.job_run_details') is not null then
    execute $q$
      with r as materialized (select r.start_time s, r.end_time e, r.status, r.return_message m from cron.job_run_details r order by r.runid desc limit 1500),
           t as (select x.at, lag(x.at) over (order by x.at) prev from (select s as at from r where s is not null union all select e from r where e is not null union all select clock_timestamp()) x
                  where x.at > $1 - interval '30 seconds')
      select jsonb_build_object('job_gap_s', (select coalesce(round(max(extract(epoch from t.at - t.prev)), 1), 0) from t),
               'jobs_no_start', (select count(*) from r where r.status = 'failed' and r.m ilike '%startup timeout%' and r.s > $1 and r.s <= $2),
               'jobs_failed', (select count(*) from r where r.status = 'failed' and r.s > $1 and r.s <= $2)) $q$ into v_jobs using v_from, v_to;
    v := v || v_jobs;
  end if;

  select c.at, c.db_pct, c.detail into v_cap from hr_ops.capacity_samples c order by c.at desc limit 1;
  if found then
    v := v || jsonb_build_object('load_pct', v_cap.db_pct, 'hunt_lag_s', (v_cap.detail->>'tick_worst_lag_s')::numeric, 'heroes', (v_cap.detail->>'tick_open')::int,
      'hunts', (v_cap.detail->>'tick_open_instances')::int, 'deferred', (v_cap.detail->>'edge_deferred')::int, 'sample_age_s', round(extract(epoch from now() - v_cap.at)));
  end if;

  if p_detail then
    v := v || jsonb_build_object('sessions', (select coalesce(jsonb_agg(x.j), '[]'::jsonb) from (
      select jsonb_strip_nulls(jsonb_build_object('pid', a.pid, 'kind', a.backend_type, 'role', a.usename, 'state', a.state, 'wait', a.wait_event_type || ':' || a.wait_event,
               'since_s', round(extract(epoch from clock_timestamp() - a.query_start), 1), 'open_h', round(extract(epoch from now() - a.backend_start) / 3600, 1),
               'behind', case when a.wait_event_type = 'Lock' then to_jsonb(pg_blocking_pids(a.pid)) end, 'query_id', a.query_id::text,
               'query', left(regexp_replace(regexp_replace(regexp_replace(a.query, '''[^'']*(''|$)', '?', 'g'), '[0-9]{4,}', '?', 'g'), '\s+', ' ', 'g'), 160))) j
        from pg_stat_activity a where a.pid <> pg_backend_pid() order by (a.wait_event_type = 'Lock') desc nulls last, (a.state = 'active') desc nulls last, a.query_start limit 80) x));
  end if;
  return v || jsonb_build_object('ok', true);
end $fn$;

-- ── §3 ───────────────────────────────────────────────────────────────────────
create or replace function hr_ops.outside_seen()
returns boolean language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare v_at timestamptz; v_on boolean;
begin
  select w.sha256 is not null and w.seen_at is not null, w.seen_at into v_on, v_at from hr_ops.outside_watch w where w.id;
  return hr_ops.alert_note('outside-watch', coalesce(v_on and v_at < now() - interval '10 minutes', false), interval '0',
    'The outside watch has gone quiet: nobody is checking from outside whether the database answers.', jsonb_build_object('seen_at', v_at));
end $fn$;

revoke all on function hr_ops.outside_seen() from public;
revoke all on function public.hr_outside_watch(text, boolean, timestamptz, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.hr_outside_watch(text, boolean, timestamptz, jsonb) to anon;
delete from public.hr_client_rpc_baseline where proname = 'hr_outside_watch';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_outside_watch', 'p_key text, p_detail boolean, p_since timestamp with time zone, p_evidence jsonb', 'anon',
   '3780-outside-watch.sql: the outside watch''s minute. Refused without its key (hr_ops.outside_watch); numbers about the database only, no player data');

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '3780: pg_cron absent here; hr-outside-seen is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-outside-seen', '3-58/5 * * * *', 'select hr_ops.outside_seen()');
end $mig$;

-- ── §4 SELF-CHECK, every probe rolled back ───────────────────────────────────
do $chk$
declare v jsonb; v_role text;
begin
  foreach v_role in array array['authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_outside_watch(text,boolean,timestamptz,jsonb)', 'execute') then raise exception '3780 §4: % may call the watch', v_role; end if;
  end loop;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_role, 'hr_ops.outside_watch', 'select, update') or has_table_privilege(v_role, 'hr_ops.outside_evidence', 'select, insert') then raise exception '3780 §4: % reaches a table', v_role; end if;
  end loop;
  begin
    update hr_ops.outside_watch set sha256 = null, seen_at = null where id;
    if public.hr_outside_watch('') ->> 'error' is distinct from 'refused' then raise exception '3780 §4: no key is set and somebody got in'; end if;
    if hr_ops.outside_seen() then raise exception '3780 §4: a watch that was never on is missed'; end if;
    update hr_ops.outside_watch set sha256 = encode(sha256(convert_to('probe', 'UTF8')), 'hex') where id;
    if public.hr_outside_watch('prob', true) <> '{"ok": false, "error": "refused"}'::jsonb then raise exception '3780 §4: a wrong key was answered'; end if;
    v := public.hr_outside_watch('probe', true);
    if v->>'ok' is distinct from 'true' or v->'blocked_s' is null or jsonb_typeof(v->'sessions') is distinct from 'array' then raise exception '3780 §4: the answer is short: %', v; end if;
    update hr_ops.outside_watch set seen_at = now() - interval '11 minutes' where id;
    if hr_ops.outside_seen() is not true then raise exception '3780 §4: a quiet watch was not missed'; end if;
    raise exception using errcode = 'HRB80', message = '3780 §4 complete - rolling back';
  exception when sqlstate 'HRB80' then null;
  end;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '3780: the outside watch may ask, with its key only';
end $chk$;
