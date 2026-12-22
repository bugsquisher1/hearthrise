-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1574-edge-alarm-limit.sql — THE EDGE CPU ALARM READS THE HOST'S REAL LIMIT, AND COUNTS THE CALLS THE HOST STOPPED.
--   (claude/project-thread-e3fh32, reliability, 2026-12-22; the "Capacity: Edge CPU" alerts of 2026-12-20 to 12-22)
--
-- STATUS: supabase/migration-notes/1574-edge-alarm-limit.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Independent of 1573; either may land first.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. CLIENT: none. Owner-only operator functions; no player row is read for value or written.
--
-- ── WHY (MEASURED on production, read only, 2026-12-22) ──────────────────────
-- The edge wall was a call's engine time over the engine's own 800 ms budget. That budget only decides whether a call STARTS another
--   party; it is not a limit. One party's save reads 521 ms at the median and 706 at the 90th percentile (758 saves), 65 to 88% of 800,
--   so four or five parties hunting is enough to page, with nothing wrong. What does harm is the host's limit, 2,000 ms of CPU: past it
--   the call is stopped (HTTP 546, WORKER_RESOURCE_LIMIT) and its saves run again about 30 s later. 14 workers were stopped in the
--   24 h to 12:00Z and no alarm counted them.
-- The CPU a call spends outside the engine: a worker that served one one-party call used 763 ms at the median against 521 of engine, 1,033
--   against 706 at the 90th percentile. So 300 ms is added to the engine's time.
-- REPLAYED ON THE RECORD: 70% of 2,000 is 1,100 ms of engine for ten minutes running; no such stretch in the last 60 h. Five stops in an
--   hour happened once in the four days read (2026-12-20 06:00-07:59Z, 9 and 5), the one spell worth a page.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_ops.capacity_config: edge_budget_ms is RENAMED edge_limit_ms, default and value 2000 (hunt-settle.js EDGE_CPU_MS;
--      tests/per-player-cost.mjs BUDGET-PIN holds it there). NEW edge_start_ms 300, edge_stops_hour 5.
-- §2 hr_ops.capacity_walls: edge = (the largest engine time + edge_start_ms) / edge_limit_ms; 100 when edge_stops >= edge_stops_hour.
--    hr_ops.capacity_alarm: the edge line's words. hr_ops.capacity_sample: counts the last hour's 546 answers (detail.edge_stops).
--      Each restated whole from its live image (§0 pins it); every other line is as there. The 70% line and ten minutes are unchanged.
-- COST: one count over pg_net's held answers a minute (about 850 rows, six hours kept). No new row.
-- IDEMPOTENCY: a second apply renames nothing, keeps an operator's dials and restates the same bodies.
-- EXPLOIT SURFACE DELTA: none.
-- REVERSIBLE: rename the column back at 800, drop the two new ones, re-apply 1002's capacity_walls and capacity_alarm and 1287's
--   capacity_sample.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare r record; v_md5 text;
begin
  if to_regclass('hr_ops.capacity_config') is null or to_regclass('hr_ops.capacity_samples') is null then
    raise exception 'PRECONDITION: the capacity sampler (1002) is missing'; end if;
  for r in select * from (values
      ('capacity_walls',  '0dc92f53fba8024a0712c12710269f68', '8c4694051cd5b179b9dfac13231aaa8a'),
      ('capacity_alarm',  '737dc69749708ce7e114746940236e80', 'ce79af25566777f19157df92e04a4367'),
      ('capacity_sample', '019389958e1024a40ee3aa08353fa922', '0dc4184a1ad6f15c84fff6fab867fa87')) x(fn, was, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'hr_ops' and p.proname = r.fn;
    if v_md5 is distinct from r.was and v_md5 is distinct from r.own then
      raise exception 'PIN: hr_ops.% is neither the image this file was written against nor its own: md5 % - re-pin', r.fn, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE DIALS ─────────────────────────────────────────────────────────────
do $mig$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'hr_ops' and table_name = 'capacity_config' and column_name = 'edge_budget_ms') then
    alter table hr_ops.capacity_config rename column edge_budget_ms to edge_limit_ms;
    alter table hr_ops.capacity_config alter column edge_limit_ms set default 2000;
    update hr_ops.capacity_config set edge_limit_ms = 2000 where id;
  end if;
end $mig$;
alter table hr_ops.capacity_config add column if not exists edge_start_ms int not null default 300 check (edge_start_ms between 0 and 2000);
alter table hr_ops.capacity_config add column if not exists edge_stops_hour int not null default 5 check (edge_stops_hour > 0);

-- ── §2 THE WALLS, THE ALARM'S WORDS AND THE SAMPLE, RESTATED WHOLE ───────────
create or replace function hr_ops.capacity_walls(p jsonb)
returns jsonb language sql immutable set search_path = pg_catalog as $fn$
  select jsonb_build_object(
    'db', case when (p->>'db_exec_ms') is null or coalesce((p->>'db_secs')::numeric, 0) <= 0
                    or coalesce((p->>'db_cores')::numeric, 0) <= 0 then null
               else round(100 * (p->>'db_exec_ms')::numeric / ((p->>'db_secs')::numeric * 1000 * (p->>'db_cores')::numeric), 1) end,
    'tick', case when coalesce((p->>'tick_capacity')::numeric, 0) <= 0 then null
                 else round(100 * coalesce((p->>'tick_open')::numeric, 0) / (p->>'tick_capacity')::numeric, 1) end,
    'edge', case when (p->>'edge_stops')::int >= (p->>'edge_stops_hour')::int then 100
                 when coalesce((p->>'edge_limit_ms')::numeric, 0) <= 0 or (p->>'edge_bodies') is null then null
                 when (p->>'edge_bodies')::int = 0 then 0
                 else round(100 * (coalesce((p->>'edge_max_ms')::numeric, 0) + coalesce((p->>'edge_start_ms')::numeric, 0))
                            / (p->>'edge_limit_ms')::numeric, 1) end,
    'ledger', case when (p->>'ledger_rows_day') is null or coalesce((p->>'ledger_prune_rows_day')::numeric, 0) <= 0 then null
                   else round(100 * (p->>'ledger_rows_day')::numeric / (p->>'ledger_prune_rows_day')::numeric, 1) end)
$fn$;

create or replace function hr_ops.capacity_alarm(p_walls jsonb, p_prefix text default 'capacity-', p_after interval default null)
returns text[] language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare
  c hr_ops.capacity_config%rowtype;
  w record; v_pct numeric; v_on boolean; v_firing text[] := '{}';
begin
  select * into c from hr_ops.capacity_config where id;
  for w in select * from (values
    ('db',     'Database load', 'the statements keep the database cores busy: buy compute, or cut per-hero cost (rule 10)'),
    ('tick',   'Tick fan-out',  'open hunts near what the roster can lease a window: raise hunt_bodies_max or shards before hunts lag'),
    ('edge',   'Edge CPU',      'hunt saves run close to the host''s CPU limit, or it stopped several in the last hour (each is run again): fewer heroes a call (hr_tick_config.hunt_body_spread, hunt_body_heroes) or a lighter settle'),
    ('ledger', 'Ledger prune',  'the journal grows faster than the hourly prune deletes: raise the prune before the 90 days outgrow it')
  ) x(code, label, act) loop
    v_pct := (p_walls->>w.code)::numeric;
    v_on := v_pct is not null and v_pct >= c.alarm_pct;
    if v_on then v_firing := v_firing || w.code; end if;
    perform hr_ops.alert_note(coalesce(p_prefix, 'capacity-') || w.code, v_on, coalesce(p_after, c.alarm_after),
      format('Capacity: %s at %s%% of its ceiling (alarm at %s%% for %s): %s.', w.label, v_pct, c.alarm_pct,
             coalesce(p_after, c.alarm_after), w.act),
      jsonb_build_object('wall', w.code, 'pct', v_pct, 'alarm_pct', c.alarm_pct));
  end loop;
  return v_firing;
end $fn$;

create or replace function hr_ops.capacity_sample(p_prefix text default 'capacity-', p_after interval default null)
returns jsonb language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare
  c hr_ops.capacity_config%rowtype;
  v_prev hr_ops.capacity_samples%rowtype;
  v_stmt double precision; v_ins bigint; v_secs numeric;
  v_cadence numeric; v_flush numeric; v_body int; v_bodies int; v_cap bigint;
  v_open int := 0; v_worst numeric; v_open_inst int;
  v_edge_bodies int := 0; v_edge_max numeric; v_edge_def int := 0; v_edge_err text;
  v_stops int;   -- EDGE-LIMIT: calls the host stopped at its CPU limit in the last hour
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
    -- EDGE-LIMIT (1574-edge-alarm-limit.sql): a stopped call answers 546 and no summary, so it is counted by its status.
    begin execute $q$ select count(*)::int from net._http_response r where r.created > now() - interval '1 hour' and r.status_code = 546 $q$ into v_stops;
    exception when others then v_edge_err := coalesce(v_edge_err, sqlstate); end;
  end if;

  v_obs := jsonb_build_object(
    'db_exec_ms', v_db_ms, 'db_secs', case when v_db_ms is not null then v_secs end, 'db_cores', c.db_cores,
    'tick_open', v_open, 'tick_capacity', v_cap, 'tick_unit', 'heroes', 'tick_open_instances', v_open_inst,
    'edge_bodies', v_edge_bodies, 'edge_max_ms', v_edge_max, 'edge_limit_ms', c.edge_limit_ms,
    'edge_start_ms', c.edge_start_ms, 'edge_stops', v_stops, 'edge_stops_hour', c.edge_stops_hour,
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
-- (CREATE OR REPLACE keeps each function's ACL: 1002's and 1046's revokes stand; §4 (d) reads them.)

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED; every probe row is rolled back ───
-- a  the wall on planted numbers: one ordinary party (521 ms) is under the line, 1,100 ms is on it, five stops read 100 with no answer in
--    the minute, four do not, and unreadable answers are null (never a false 0)
-- b  five 546 answers in the hour are counted by a real sample, an older one is not (where pg_net is)
-- c  the three functions are this file's images; d  no client, engine or tick role can run them
do $chk$
declare v jsonb; v_n int; r record; v_md5 text;
  c_lim constant jsonb := '{"edge_limit_ms": 2000, "edge_start_ms": 300, "edge_stops_hour": 5}';
begin
  for r in select * from (values
      ('one ordinary party',  '{"edge_bodies": 3, "edge_max_ms": 521, "edge_stops": 0}'::jsonb,  41.1),
      ('at the line',         '{"edge_bodies": 1, "edge_max_ms": 1100, "edge_stops": 4}'::jsonb, 70.0),
      ('no call this minute', '{"edge_bodies": 0, "edge_stops": 0}'::jsonb,                      0.0),
      ('five stops an hour',  '{"edge_bodies": 0, "edge_stops": 5}'::jsonb,                      100.0),
      ('unreadable answers',  '{}'::jsonb,                                                       null)) x(what, obs, want) loop
    v := hr_ops.capacity_walls(c_lim || r.obs);
    if (v->>'edge')::numeric is distinct from r.want then
      raise exception 'edge-alarm-limit §4(a): % reads %, want %', r.what, v->>'edge', r.want; end if;
  end loop;

  if to_regclass('net._http_response') is not null then
    begin
      execute 'delete from net._http_response where status_code = 546';
      execute 'insert into net._http_response (id, status_code, content, timed_out, created)
                 select -157400 - g, 546, ''{"code":"WORKER_RESOURCE_LIMIT"}'', false, now() - case when g = 6 then interval ''61 minutes'' else interval ''20 minutes'' end
                   from generate_series(1, 6) g';
      v := hr_ops.capacity_sample('selfcheck-1574-', interval '1 hour');
      select (s.detail->>'edge_stops')::int into v_n from hr_ops.capacity_samples s order by s.id desc limit 1;
      if v_n is distinct from 5 or (v->>'edge')::numeric is distinct from 100 then
        raise exception 'edge-alarm-limit §4(b): five stopped calls in the hour read as % (edge %)', v_n, v->>'edge'; end if;
      raise exception 'HR1574_ROLLBACK_OK';
    exception when others then
      if sqlerrm <> 'HR1574_ROLLBACK_OK' then raise; end if;
    end;
  end if;

  for r in select * from (values ('capacity_walls', '8c4694051cd5b179b9dfac13231aaa8a'), ('capacity_alarm', 'ce79af25566777f19157df92e04a4367'),
                                 ('capacity_sample', '0dc4184a1ad6f15c84fff6fab867fa87')) x(fn, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'hr_ops' and p.proname = r.fn;
    if v_md5 is distinct from r.own then
      raise exception 'edge-alarm-limit §4(c): hr_ops.% is not this file''s image: md5 %', r.fn, v_md5; end if;
  end loop;

  if exists (select 1 from (values ('anon'), ('authenticated'), ('service_role'), ('hr_engine'), ('hr_tick')) x(role),
                           (values ('hr_ops.capacity_walls(jsonb)'), ('hr_ops.capacity_alarm(jsonb,text,interval)'), ('hr_ops.capacity_sample(text,interval)')) f(sig)
              where exists (select 1 from pg_roles where rolname = x.role) and has_function_privilege(x.role, f.sig, 'execute')) then
    raise exception 'edge-alarm-limit §4(d): a request, engine or tick role can run the capacity sampler'; end if;
end $chk$;
