-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1287-sample-reads-once.sql — THE MINUTE'S CAPACITY SAMPLE READS THE STATEMENT COUNTERS ONCE, WITHOUT THEIR
--   TEXT (lane/town-perf-1217, 2026-12-17).
--
-- STATUS: supabase/migration-notes/1287-sample-reads-once.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). It RESTATES one body whole, hr_ops.capacity_sample (1077-tick-dials.sql's
--   image, PINNED in §0), and adds one column. 1275-1284 are taken on pushed branches; nothing in them touches this body.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. CLIENT: none. No player-facing value, verb or envelope moves.
--
-- ── WHY (MEASURED on production, 2026-12-17, read only) ──────────────────────
-- hr_ops.capacity_sample runs every minute: 39,631 calls at 197 ms mean = 7,799 s, 9.6% of all statement time since 2026-10-31
--   (pg_stat_statements), third after the tick and the hunt settle. Two of its reads open the view pg_stat_statements, which loads the
--   whole query text file (4,827 statements), once to sum the time and once to find the party read by its text. Each cron run is a new
--   backend, so it pays the first-load price:
--                                                        first in a backend    warm (median of 7)
--     sum(total_exec_time), with the text                      40.6 ms              3.9 ms
--     the party read found by text                             72.6 ms             29.0 ms
--     both answers in one pass without the text                                     4.6 ms
-- THIS FILE: the one pass every minute, and the text read once in ten minutes (or at once when hunts are open and the known ids
--   counted nothing new, so an edge deploy that respells the read is seen the same minute, as before).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_ops.capacity_samples.settle_read_ids bigint[]: the query ids of the statements that call the party read, on the samples that
--      read the text (about one in ten); null on the others. It leaves with its row at the 14-day prune.
-- §2 hr_ops.capacity_sample: the same numbers (stmt_ms_total, settle_read_calls, settle_read_total, settle_read_ms, every wall and
--      alarm), one pass. Every other line is 1077's, byte for byte.
-- IDEMPOTENCY: a second apply adds no column and restates the same body (tests/schema-drift.mjs).
-- EXPLOIT SURFACE DELTA: none. An owner-only sampler (hr_ops: no client or engine role holds USAGE).
-- ROWS / BYTES: no new row. 8 bytes an id (56 ids today), one sample in ten: about 65 KB a day, 14 days kept.
-- REVERSIBLE: re-apply 1077-tick-dials.sql's hr_ops.capacity_sample (its §2 restates it whole). The column may stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: 1077-tick-dials.sql's image of the sampler, or this file's own.
do $mig$
declare v_md5 text;
begin
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'hr_ops' and p.proname = 'capacity_sample') <> 1 then
    raise exception 'PRECONDITION: hr_ops.capacity_sample is missing or overloaded'; end if;
  if (select count(*) from information_schema.columns where table_schema = 'hr_ops' and table_name = 'capacity_samples'
       and column_name in ('settle_read_ms', 'settle_read_calls', 'settle_read_total', 'stmt_ms_total')) <> 4 then
    raise exception 'PRECONDITION: hr_ops.capacity_samples lacks a column this file reads (1002, 1046)'; end if;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'hr_ops' and p.proname = 'capacity_sample';
  if v_md5 is distinct from 'b0dc4820391387c415c8ca77ba74718e' and v_md5 is distinct from '019389958e1024a40ee3aa08353fa922' then
    raise exception 'PIN: hr_ops.capacity_sample is neither 1077-tick-dials.sql''s image nor this file''s own: md5 % - re-pin', v_md5; end if;
end $mig$;

-- ── §1 THE IDS THE LAST TEXT READ FOUND ──────────────────────────────────────
alter table hr_ops.capacity_samples add column if not exists settle_read_ids bigint[];

-- ── §2 THE SAMPLE, RESTATED WHOLE ────────────────────────────────────────────
create or replace function hr_ops.capacity_sample(p_prefix text default 'capacity-', p_after interval default null)
returns jsonb language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare
  c hr_ops.capacity_config%rowtype;
  v_prev hr_ops.capacity_samples%rowtype;
  v_stmt double precision; v_ins bigint; v_secs numeric;
  v_cadence numeric; v_flush numeric; v_body int; v_bodies int; v_cap bigint;
  v_open int := 0; v_worst numeric; v_open_inst int;
  v_edge_bodies int := 0; v_edge_max numeric; v_edge_def int := 0; v_edge_err text;
  v_db_ms double precision; v_rows_day numeric;
  v_rd_calls bigint; v_rd_total double precision; v_rd_ms numeric;   -- SETTLE-READ
  v_ids bigint[]; v_ids_read bigint[];                              -- the party read's query ids; not null = read from the text now
  v_obs jsonb; v_walls jsonb; v_firing text[];
begin
  select * into c from hr_ops.capacity_config where id;
  select * into v_prev from hr_ops.capacity_samples order by at desc, id desc limit 1;
  v_secs := extract(epoch from now() - v_prev.at);

  -- db (1287-sample-reads-once.sql): ONE pass over the counters without their text (pg_stat_statements(false)); it answers the sum and
  -- the party read together. The extension may be absent (a replay) or unreadable; either is null, never a failed sample.
  -- SETTLE-READ: every statement that calls the party read (hunt-settle.js HUNT_READ_SQL, either spelling), cumulative. Their
  -- query ids are kept on the sample that read the text and used for ten minutes. The text is read again at once when hunts are
  -- open and the known ids counted nothing new (a deploy spelled the read another way).
  if to_regprocedure('extensions.pg_stat_statements(boolean)') is not null then
    select s.settle_read_ids into v_ids from hr_ops.capacity_samples s
     where s.at > now() - interval '570 seconds' and s.settle_read_ids is not null order by s.at desc, s.id desc limit 1;
    for v_pass in 1 .. 2 loop
      if v_ids is null then
        begin execute 'select coalesce(array_agg(distinct s.queryid), ''{}''::bigint[]) from extensions.pg_stat_statements(true) s
                        where s.query like ''%hr_hunt_instance_read(%''' into v_ids;
        exception when others then v_ids := null; end;
        v_ids_read := v_ids;
      end if;
      begin execute 'select sum(s.total_exec_time), (sum(s.calls) filter (where s.queryid = any ($1)))::bigint,
                            sum(s.total_exec_time) filter (where s.queryid = any ($1)) from extensions.pg_stat_statements(false) s'
              into v_stmt, v_rd_calls, v_rd_total using v_ids;
      exception when others then v_stmt := null; v_rd_calls := null; v_rd_total := null; end;
      exit when v_ids_read is not null or v_rd_calls > v_prev.settle_read_calls
             or not exists (select 1 from public.hunt_sessions h where h.ended_at is null);
      v_ids := null;
    end loop;
  end if;
  -- A delta needs a previous sample between 30 s and 15 min old, and no stats reset between (a negative delta).
  if v_stmt is not null and v_prev.stmt_ms_total is not null and v_secs between 30 and 900 and v_stmt >= v_prev.stmt_ms_total then
    v_db_ms := v_stmt - v_prev.stmt_ms_total;
  end if;
  -- SETTLE-READ: the mean of the reads made since the previous sample; none made (or a reset) is null, never 0.
  if v_rd_calls is not null and v_prev.settle_read_calls is not null and v_secs between 30 and 900
     and v_rd_calls > v_prev.settle_read_calls and v_rd_total >= v_prev.settle_read_total then
    v_rd_ms := round(((v_rd_total - v_prev.settle_read_total) / (v_rd_calls - v_prev.settle_read_calls))::numeric, 1);
  end if;

  -- ledger: cumulative inserts on the journal and any partition of it; no scan of the table.
  select sum(s.n_tup_ins)::bigint into v_ins from pg_stat_user_tables s
   where s.relid = 'public.player_ledger'::regclass
      or s.relid in (select i.inhrelid from pg_inherits i where i.inhparent = 'public.player_ledger'::regclass);
  if v_ins is not null and v_prev.ledger_ins_total is not null and v_secs between 30 and 900 and v_ins >= v_prev.ledger_ins_total then
    v_rows_day := round((v_ins - v_prev.ledger_ins_total) * 86400 / v_secs);
  end if;

  -- tick (1077-tick-dials.sql): the HEROES the roster can lease in one settle window (a body's heroes are the smaller dial: a lone-hunt body closes at hunt_body_max instances), and the heroes open.
  select coalesce(t.cadence_seconds, 10), coalesce(t.flush_seconds, 90), least(coalesce(t.hunt_body_max, 1), coalesce(t.hunt_body_heroes, 1)), coalesce(t.hunt_bodies_max, 1)
    into v_cadence, v_flush, v_body, v_bodies from public.hr_tick_config t where t.id;
  v_cap := floor((coalesce(v_flush, 90) + coalesce(v_cadence, 10)) / greatest(coalesce(v_cadence, 10), 1))::bigint
           * coalesce(v_bodies, 1) * coalesce(v_body, 1);
  -- From the OPEN sessions (the partial index hunt_sessions_one_open holds exactly them), never a scan of every instance ever.
  select count(*)::int, max(extract(epoch from now() - i.settled_to)), count(distinct s.instance_id)::int into v_open, v_worst, v_open_inst
    from public.hunt_sessions s join public.hunt_instances i on i.id = s.instance_id
   where s.ended_at is null;

  -- edge: the tick answers pg_net holds from the last minute (an unreadable answer is skipped, never a failed sample).
  if to_regclass('net._http_response') is not null then
    begin
      execute $q$
        select count(*)::int, max(e.ms), coalesce(sum(e.def), 0)::int
          from (select case when (b#>>'{hunts,engine_ms}') ~ '^[0-9]{1,9}$' then (b#>>'{hunts,engine_ms}')::numeric end as ms,
                       case when (b#>>'{hunts,deferred}') ~ '^[0-9]{1,9}$' then (b#>>'{hunts,deferred}')::int else 0 end as def
                  from (select r.content::jsonb as b from net._http_response r
                         where r.created > now() - interval '1 minute' and length(r.content) < 65536
                           and r.content like '{%' and r.content like '%"op":"tick"%') x
                 where b ? 'hunts') e $q$
        into v_edge_bodies, v_edge_max, v_edge_def;
    exception when others then v_edge_err := sqlstate; v_edge_bodies := null;   -- unreadable: null, never a false 0%
    end;
  end if;

  v_obs := jsonb_build_object(
    'db_exec_ms', v_db_ms, 'db_secs', case when v_db_ms is not null then v_secs end, 'db_cores', c.db_cores,
    'tick_open', v_open, 'tick_capacity', v_cap, 'tick_unit', 'heroes', 'tick_open_instances', v_open_inst,
    'edge_bodies', v_edge_bodies, 'edge_max_ms', v_edge_max, 'edge_budget_ms', c.edge_budget_ms,
    'ledger_rows_day', v_rows_day, 'ledger_prune_rows_day', c.ledger_prune_rows_day);
  v_walls := hr_ops.capacity_walls(v_obs);

  insert into hr_ops.capacity_samples (db_pct, tick_pct, edge_pct, ledger_pct, stmt_ms_total, ledger_ins_total,
                                       settle_read_ms, settle_read_calls, settle_read_total, settle_read_ids, detail)
  values ((v_walls->>'db')::numeric, (v_walls->>'tick')::numeric, (v_walls->>'edge')::numeric, (v_walls->>'ledger')::numeric,
          v_stmt, v_ins, v_rd_ms, v_rd_calls, v_rd_total, v_ids_read,
          v_obs || jsonb_build_object('tick_worst_lag_s', round(v_worst), 'edge_deferred', v_edge_def,
                                      'edge_error', v_edge_err, 'active_backends',
                                      (select count(*) from pg_stat_activity where state = 'active' and backend_type = 'client backend')));

  v_firing := hr_ops.capacity_alarm(v_walls, p_prefix, p_after);
  if hr_ops.settle_read_alarm(v_rd_ms, p_prefix, p_after) then v_firing := v_firing || 'settle_read'::text; end if;   -- SETTLE-READ

  -- RETENTION, in the same file as the table (bounded a run).
  delete from hr_ops.capacity_samples d
   where d.id in (select o.id from hr_ops.capacity_samples o where o.at < now() - c.keep order by o.id limit 5000);

  return v_walls || jsonb_build_object('settle_read_ms', v_rd_ms, 'firing', to_jsonb(v_firing));
end $fn$;
-- (CREATE OR REPLACE keeps the function's ACL: 1046's revokes stand; §4 (kg) reads them.)

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED; every probe row is this block's own and is rolled back ──
-- WHERE THE EXTENSION IS LIVE (production):
-- r1  two samples, one that reads the text and one that may not: each number lies between the old body's two reads taken before and
--     after both samples (the counters only grow), and the first sample's ids are the ones the text names
-- WHERE IT IS ABSENT (the replay), on a stand-in of the same name that counts the reads of its text:
-- k1  the first sample reads the text once and finds both spellings: calls, total and the sum are exact
-- k2  a minute later: the new calls' own mean, and the text is not read
-- k3  nothing moved and no hunt is open: the text is not read
-- k4  a third spelling appears while a hunt is open and the known ids are still: the same sample finds it
-- k5  ids older than ten minutes: the text is read again
-- k6  the extension gone: the sample lands with nulls
-- EVERYWHERE:
-- sp  the sampler is this file's image; kg no client, engine or tick role can execute it or read the samples
do $chk$
declare
  v_live boolean := to_regprocedure('extensions.pg_stat_statements(boolean)') is not null;
  v_was  record; v_now record; r hr_ops.capacity_samples%rowtype; r2 hr_ops.capacity_samples%rowtype;
  v_ids  bigint[]; v_n int; v_md5 text; v_hunt text; v_busy boolean;
  v_u    constant uuid := '00000000-0000-4000-8000-000001285001';
  v_i    constant uuid := '00000000-0000-4000-8000-000001285002';
  c_old  constant text := $q$
    select (select sum(total_exec_time) from extensions.pg_stat_statements(true)) as stmt,
           sum(calls)::bigint as calls, sum(total_exec_time) as total, coalesce(array_agg(distinct queryid), '{}'::bigint[]) as ids
      from extensions.pg_stat_statements(true) where query like '%hr_hunt_instance_read(%' $q$;
begin
  begin
    if v_live then
      -- ── r1. An hour back, so the first sample finds no ids of its own making on a second apply.
      update hr_ops.capacity_samples set settle_read_ids = null where settle_read_ids is not null;
      execute c_old into v_was;
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r from hr_ops.capacity_samples order by id desc limit 1;
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r2 from hr_ops.capacity_samples order by id desc limit 1;
      execute c_old into v_now;
      if r.settle_read_ids is null or not (r.settle_read_ids @> v_was.ids and v_now.ids @> r.settle_read_ids) then
        raise exception 'r1: the first sample kept % ids; the text names % before it and % after', coalesce(cardinality(r.settle_read_ids), -1), cardinality(v_was.ids), cardinality(v_now.ids); end if;
      if r.stmt_ms_total is null or r2.stmt_ms_total is null
         or r.stmt_ms_total < v_was.stmt - 0.01 or r2.stmt_ms_total < r.stmt_ms_total - 0.01 or r2.stmt_ms_total > v_now.stmt + 0.01 then
        raise exception 'r1: the sum reads %, % outside the old body''s % .. %', r.stmt_ms_total, r2.stmt_ms_total, v_was.stmt, v_now.stmt; end if;
      if coalesce(r.settle_read_calls, 0) < coalesce(v_was.calls, 0) or coalesce(r2.settle_read_calls, 0) < coalesce(r.settle_read_calls, 0)
         or coalesce(r2.settle_read_calls, 0) > coalesce(v_now.calls, 0)
         or coalesce(r.settle_read_total, 0) < coalesce(v_was.total, 0) - 0.01 or coalesce(r2.settle_read_total, 0) > coalesce(v_now.total, 0) + 0.01 then
        raise exception 'r1: the party read counts %, % calls (% ms) outside the old body''s % .. % (% ms)',
          r.settle_read_calls, r2.settle_read_calls, r2.settle_read_total, v_was.calls, v_now.calls, v_now.total; end if;
    else
      v_busy := exists (select 1 from public.hunt_sessions where ended_at is null);   -- a populated replay: k3's idle minute cannot be made there
      create schema if not exists extensions;
      create table extensions.sc1285_rows (queryid bigint primary key, query text, calls bigint, ms double precision);
      create table extensions.sc1285_reads (texts int);
      insert into extensions.sc1285_reads values (0);
      insert into extensions.sc1285_rows values
        (11, 'select public.hr_hunt_instance_read($1::uuid, $2::int)', 100, 500),
        (12, 'with r as (select hr_hunt_instance_read($1) as x) select x from r', 50, 250),
        (13, 'select $1', 10, 1000);
      create function extensions.pg_stat_statements(showtext boolean)
        returns table (queryid bigint, query text, calls bigint, total_exec_time double precision) language plpgsql volatile as $f$
      begin
        if showtext then update extensions.sc1285_reads set texts = texts + 1; end if;
        return query select t.queryid, case when showtext then t.query end, t.calls, t.ms from extensions.sc1285_rows t;
      end $f$;

      -- ── k1
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r from hr_ops.capacity_samples order by id desc limit 1;
      select array_agg(x order by x) into v_ids from unnest(r.settle_read_ids) x;
      select texts into v_n from extensions.sc1285_reads;
      if v_ids is distinct from array[11, 12]::bigint[] or r.settle_read_calls is distinct from 150 or r.settle_read_total is distinct from 750
         or r.stmt_ms_total is distinct from 1750 or v_n <> 1 then
        raise exception 'k1: ids %, % calls, % ms, sum %, the text read % times', v_ids, r.settle_read_calls, r.settle_read_total, r.stmt_ms_total, v_n; end if;

      -- ── k2
      update hr_ops.capacity_samples set at = at - interval '60 seconds';
      update extensions.sc1285_rows set calls = calls + 10, ms = ms + 60 where queryid = 11;
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r from hr_ops.capacity_samples order by id desc limit 1;
      select texts into v_n from extensions.sc1285_reads;
      if r.settle_read_ids is not null or r.settle_read_calls is distinct from 160 or r.settle_read_ms is distinct from 6.0
         or (r.detail->>'db_exec_ms')::numeric is distinct from 60 or v_n <> 1 then
        raise exception 'k2: % calls at % ms, % ms of statements, the text read % times', r.settle_read_calls, r.settle_read_ms, r.detail->>'db_exec_ms', v_n; end if;

      -- ── k3 (a populated replay with a hunt open has no idle minute; every clean replay runs it)
      if not v_busy then
      update hr_ops.capacity_samples set at = at - interval '60 seconds';
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r from hr_ops.capacity_samples order by id desc limit 1;
      select texts into v_n from extensions.sc1285_reads;
      if r.settle_read_calls is distinct from 160 or r.settle_read_ms is not null or v_n <> 1 then
        raise exception 'k3: an idle minute reads % calls at % ms and the text % times', r.settle_read_calls, r.settle_read_ms, v_n; end if;
      end if;

      -- ── k4
      select g.hunt_id into v_hunt from public.hr_hunt_grounds g order by g.hunt_id limit 1;
      insert into auth.users (id) values (v_u) on conflict do nothing;
      insert into public.player_state (user_id, slot) values (v_u, 0) on conflict do nothing;
      insert into public.hunt_instances (id, hunt_id, kind) values (v_i, v_hunt, 'solo');
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
        values (v_u, 0, v_hunt, now() - interval '3 minutes', now() - interval '3 minutes', now() - interval '1 minute', now() - interval '1 minute', v_i);
      update hr_ops.capacity_samples set at = at - interval '60 seconds';
      insert into extensions.sc1285_rows values (14, 'select public.hr_hunt_instance_read($1::uuid, $2::int, $3)', 5, 40);
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r from hr_ops.capacity_samples order by id desc limit 1;
      select array_agg(x order by x) into v_ids from unnest(r.settle_read_ids) x;
      select texts into v_n from extensions.sc1285_reads;
      if v_ids is distinct from array[11, 12, 14]::bigint[] or r.settle_read_calls is distinct from 165 or r.settle_read_ms is distinct from 8.0 or v_n <> 2 then
        raise exception 'k4: a new spelling under an open hunt: ids %, % calls at % ms, the text read % times', v_ids, r.settle_read_calls, r.settle_read_ms, v_n; end if;

      -- ── k5 (the known ids moved, so only their age can ask for the text)
      update hr_ops.capacity_samples set at = at - interval '10 minutes';
      update extensions.sc1285_rows set calls = calls + 1, ms = ms + 4 where queryid = 14;
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r from hr_ops.capacity_samples order by id desc limit 1;
      select texts into v_n from extensions.sc1285_reads;
      if r.settle_read_ids is null or r.settle_read_calls is distinct from 166 or v_n <> 3 then
        raise exception 'k5: ids ten minutes old were trusted: % calls, the text read % times', r.settle_read_calls, v_n; end if;

      -- ── k6
      alter function extensions.pg_stat_statements(boolean) rename to sc1285_gone;
      perform hr_ops.capacity_sample('selfcheck-1287-', interval '1 hour');
      select * into r2 from hr_ops.capacity_samples order by id desc limit 1;
      if r2.id <= r.id or r2.stmt_ms_total is not null or r2.settle_read_calls is not null or r2.tick_pct is null then
        raise exception 'k6: without the extension the sample is % (sum %, calls %)', r2.id, r2.stmt_ms_total, r2.settle_read_calls; end if;
    end if;
    raise exception 'HR1285_ROLLBACK_OK';
  exception when others then
    if sqlerrm <> 'HR1285_ROLLBACK_OK' then raise; end if;
  end;

  -- ── sp
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'hr_ops' and p.proname = 'capacity_sample';
  if v_md5 is distinct from '019389958e1024a40ee3aa08353fa922' then
    raise exception 'sp: hr_ops.capacity_sample is not this file''s image: md5 % - re-pin §0 and this line', v_md5; end if;
  -- ── kg
  if exists (select 1 from (values ('anon'), ('authenticated'), ('service_role'), ('hr_engine'), ('hr_tick')) x(role)
              where exists (select 1 from pg_roles where rolname = x.role)
                and (has_function_privilege(x.role, 'hr_ops.capacity_sample(text,interval)', 'execute')
                     or has_table_privilege(x.role, 'hr_ops.capacity_samples', 'select,insert,update,delete'))) then
    raise exception 'kg: a request, engine or tick role holds the sampler or its samples'; end if;
end $chk$;
