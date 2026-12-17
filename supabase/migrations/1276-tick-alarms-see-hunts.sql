-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1276-tick-alarms-see-hunts.sql — THE TICK'S ALARMS SEE HUNTS, AND A WATCHED HUNT'S FREEZE LIMIT FOLLOWS
--   ITS 90 s SAVE (lane/hunt-recovery, systems-engineer, 2026-12-17; engine audit 2026-12-17 findings 3 and 4).
--
-- STATUS: supabase/migration-notes/1276-tick-alarms-see-hunts.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1275-hunt-engine-fault.sql, after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §3 self-check.
-- EDGE: hr-accrue's tick.js answers `hunts.refusals` (the hunts' refusals by reason) from this lane on. Either order is safe:
--   §1 reads it only when present, and the hunts' two counts were in every hunt body's answer already.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- The tick's `tick-refusing` alarm summed only the town's counts (hr_tick_edge_summary read `processed` / `refused`), so it
--   could not see hunts, the only real workload: a deploy that made every hunt settle refuse paged nobody. Its top reason read
--   the town's reasons only. The harvest read 32 answers a note while a fire posts up to hunt_bodies_max (54) hunt bodies.
-- `hunts-freezing` still paged past the 32 s look-ahead although a watched hunt is saved at the 90 s flush by design
--   (1052-settle-flush.sql: its lag is a sawtooth to flush + cadence), so it would page on healthy play as soon as testers play.
--   tools/lib/hunt-lag.mjs lagVerdict (the operator's tools) already drew the line at flush + one poll + slack.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_ops.hr_tick_edge_summary RESTATED (from 2026-09-28-tick-harvest-off-rpc-surface.sql): + hunts_settled, hunts_refused
--    (the answer's `hunts`), and the top reason across the town's reasons and the hunts' REFUSALS (tick.js hunts.refusals;
--    `hunts.reasons` also counts the by-design `nothing` answers, so it is not read; a uuid in a reason reads `<id>`).
--    hr_ops.hr_tick_edge_harvest RESTATED: sums both, and reads up to 2 x (shards + hunt_bodies_max) answers a note (the fixed
--    32 fell behind a fire of 54 hunt bodies), never fewer than 32.
-- §2 hr_ops.alert_watch RESTATED (from 2027-02-22-alert-relay.sql §5): `tick-refusing` sums town + hunts (refused, settled);
--    `hunts-freezing` fires past flush + one poll + slack (v_flush + c_poll + c_stall_slack: 121 s at the chain's 90 s, the
--    same as tools/lib/hunt-lag.mjs lagVerdict, whose POLL_S / STALL_SLACK_S tests/alert-relay.mjs WT-LAG-ONE holds equal to
--    these constants and to src/session/config.js huntPollMs); `hunts-stalled` names the latest top tick reason.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None. Three hr_ops bodies restated with their ACLs (owner-only, every client role and the engine roles revoked); no grant.
--
-- ── REVERSIBILITY ────────────────────────────────────────────────────────────
-- Re-apply 2026-09-28-tick-harvest-off-rpc-surface.sql's summary and harvest and 2027-02-22-alert-relay.sql's §5 watch.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- The summary: two more integers an answer. The harvest: up to 2 x (shards + bodies) answers a note instead of 32 (each a
--   small JSON body). alert_watch: as before, one indexed read of the tick log a minute.
-- A second apply is byte-identical: create or replace, the revokes restated, the self-check rolled back.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('hr_ops.alert_note(text,boolean,interval,text,jsonb)') is null
     or to_regprocedure('hr_ops.hr_tick_edge_summary(text)') is null
     or to_regprocedure('hr_ops.hr_tick_edge_harvest()') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config' and column_name = 'hunt_bodies_max')
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config' and column_name = 'shards') then
    raise exception '1276 PRECONDITION: the alert relay, the tick harvest and hr_tick_config.hunt_bodies_max / shards first';
  end if;
end $mig$;

-- ── §1 THE TICK'S ANSWERS SEE HUNTS ──────────────────────────────────────────
-- From 2026-09-28-tick-harvest-off-rpc-surface.sql: + hunts_settled / hunts_refused, the top reason over the hunts' refusals too.
create or replace function hr_ops.hr_tick_edge_summary(p_body text)
returns jsonb language plpgsql immutable set search_path = public as $fn$
declare
  v_b      jsonb;
  v_h      jsonb;
  v_top    text;
  v_top_n  bigint;
begin
  if p_body is null or length(p_body) > 65536 then return null; end if;
  begin
    v_b := p_body::jsonb;
  exception when others then
    return null;
  end;
  if jsonb_typeof(v_b) <> 'object' or coalesce(v_b->>'op', '') <> 'tick' then return null; end if;
  v_h := case when jsonb_typeof(v_b->'hunts') = 'object' then v_b->'hunts' else '{}'::jsonb end;
  -- THE TOP REASON across the town's reasons (below_flush is the flush by design, never the top) and the hunts' REFUSALS
  -- (tick.js hunts.refusals: hunts.reasons also counts the by-design `nothing` answers, so it is not read here).
  select x.key, sum(x.n)::bigint into v_top, v_top_n
    from (select r.key, (r.value)::bigint as n
            from jsonb_each_text(case when jsonb_typeof(v_b->'reasons') = 'object' then v_b->'reasons' else '{}'::jsonb end) r
           where r.key <> 'below_flush' and r.value ~ '^[0-9]{1,12}$'
          union all
          select h.key, (h.value)::bigint
            from jsonb_each_text(case when jsonb_typeof(v_h->'refusals') = 'object' then v_h->'refusals' else '{}'::jsonb end) h
           where h.value ~ '^[0-9]{1,12}$') x
   group by x.key
   order by 2 desc, 1 asc
   limit 1;
  return jsonb_build_object(
    'settled',  case when (v_b->>'processed') ~ '^[0-9]{1,9}$' then (v_b->>'processed')::int else 0 end,
    'shadowed', case when (v_b->>'shadowed')  ~ '^[0-9]{1,9}$' then (v_b->>'shadowed')::int  else 0 end,
    'skipped',  case when (v_b->>'skipped')   ~ '^[0-9]{1,9}$' then (v_b->>'skipped')::int   else 0 end,
    'refused',  case when (v_b->>'refused')   ~ '^[0-9]{1,9}$' then (v_b->>'refused')::int   else 0 end,
    'below_flush', case when (v_b#>>'{reasons,below_flush}') ~ '^[0-9]{1,9}$'
                        then (v_b#>>'{reasons,below_flush}')::int else 0 end,
    'disabled', coalesce((v_b->>'disabled') = 'true', false),
    'hunts_settled', case when (v_h->>'settled') ~ '^[0-9]{1,9}$' then (v_h->>'settled')::int else 0 end,
    'hunts_refused', case when (v_h->>'refused') ~ '^[0-9]{1,9}$' then (v_h->>'refused')::int else 0 end,
    'top_reason', case when v_top is null then null
                       else left(regexp_replace(regexp_replace(v_top,
                              '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '<id>', 'g'),
                              '[0-9a-fA-F]{32,}', '<hex>', 'g'), 64) end,
    'top_n', coalesce(v_top_n, 0));
end $fn$;

-- From 2026-09-28-tick-harvest-off-rpc-surface.sql: sums the hunts' two counts, and reads a fire's answers whole.
create or replace function hr_ops.hr_tick_edge_harvest()
returns jsonb language plpgsql volatile security definer set search_path = public as $fn$
declare
  v_last   bigint;
  v_rows   jsonb;
  v_out    jsonb;
  v_limit  int;
begin
  if to_regclass('net._http_response') is null then return null; end if;

  select max((l.detail#>>'{edge,last_id}')::bigint) into v_last
    from public.hr_tick_cron_log l
   where l.at > now() - interval '6 hours'
     and l.outcome = 'posted'
     and (l.detail#>>'{edge,last_id}') ~ '^[0-9]{1,18}$';
  -- TWO FIRES' ANSWERS A NOTE: a fire posts up to `shards` town bodies and `hunt_bodies_max` hunt bodies (1077-tick-dials.sql:
  -- 54 today, 64 at most), so the fixed 32 fell behind at scale (engine audit 2026-12-17 finding 3). Never fewer than 32.
  select greatest(32, 2 * (coalesce(c.shards, 1) + coalesce(c.hunt_bodies_max, 16))) into v_limit
    from public.hr_tick_config c where c.id;
  v_limit := coalesce(v_limit, 32);

  execute $q$
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', r.id, 'status', r.status_code, 'timed_out', coalesce(r.timed_out, false),
             's', hr_ops.hr_tick_edge_summary(r.content)) order by r.id), '[]'::jsonb)
      from (select id, status_code, timed_out, content
              from net._http_response
             where id > coalesce($1, 0)
               and created > now() - interval '10 minutes'
               and (content like '%"op":"tick"%' or content like '%"op": "tick"%'
                    or status_code is distinct from 200)
             order by id
             limit $2) r
  $q$ into v_rows using v_last, v_limit;

  if jsonb_array_length(v_rows) = 0 then return null; end if;

  select jsonb_build_object(
           'responses',   count(*),
           'non_tick',    count(*) filter (where e->'s' is null or jsonb_typeof(e->'s') = 'null'),
           'last_status', (array_agg((e->>'status') order by (e->>'id')::bigint desc))[1],
           'timed_out',   count(*) filter (where (e->>'timed_out')::boolean),
           'settled',     coalesce(sum((e#>>'{s,settled}')::int), 0),
           'shadowed',    coalesce(sum((e#>>'{s,shadowed}')::int), 0),
           'skipped',     coalesce(sum((e#>>'{s,skipped}')::int), 0),
           'refused',     coalesce(sum((e#>>'{s,refused}')::int), 0),
           'below_flush', coalesce(sum((e#>>'{s,below_flush}')::int), 0),
           'hunts_settled', coalesce(sum((e#>>'{s,hunts_settled}')::int), 0),
           'hunts_refused', coalesce(sum((e#>>'{s,hunts_refused}')::int), 0),
           'last_id',     max((e->>'id')::bigint))
    into v_out
    from jsonb_array_elements(v_rows) e;

  -- The top reason ACROSS the folded responses, by summed count.
  return v_out || coalesce((
    select jsonb_build_object('top_reason', t.reason, 'top_n', t.n)
      from (select e#>>'{s,top_reason}' as reason, sum((e#>>'{s,top_n}')::bigint) as n
              from jsonb_array_elements(v_rows) e
             where (e#>>'{s,top_reason}') is not null
             group by 1
             order by 2 desc, 1 asc
             limit 1) t), '{}'::jsonb);
end $fn$;

revoke execute on function hr_ops.hr_tick_edge_summary(text) from public;
revoke execute on function hr_ops.hr_tick_edge_summary(text) from anon, authenticated, service_role;
revoke execute on function hr_ops.hr_tick_edge_harvest() from public;
revoke execute on function hr_ops.hr_tick_edge_harvest() from anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke execute on function hr_ops.hr_tick_edge_summary(text) from %I', v_role);
      execute format('revoke execute on function hr_ops.hr_tick_edge_harvest() from %I', v_role);
    end if;
  end loop;
end $mig$;

-- ── §2 THE WATCH ─────────────────────────────────────────────────────────────
-- From 2027-02-22-alert-relay.sql §5: tick-refusing over town + hunts; hunts-freezing past flush + one poll + slack.
create or replace function hr_ops.alert_watch(p_conn_crit numeric default 0.85)
returns jsonb language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare
  c_conn       constant numeric := least(0.85, greatest(0.000000001, coalesce(p_conn_crit, 0.85)));
  c_poll       constant numeric := 16;     -- src/session/config.js huntPollMs; tools/lib/hunt-lag.mjs POLL_S
  c_stall_slack constant numeric := 15;    -- tools/lib/hunt-lag.mjs STALL_SLACK_S
  c_worst      constant numeric := 240;    -- past 125-130 s (a deferred selector, normal running), and past another flush
  v_flush numeric := 90; v_cadence numeric := 10; v_stall numeric; v_freeze numeric;
  v_last timestamptz; v_fires3 int; v_good3 int; v_bad text;
  v_posted int; v_answers bigint; v_refused bigint; v_settled bigint; v_top text;
  v_open int; v_worst numeric; v_stalled int; v_watched int; v_freezing int;
  v_jobs jsonb; v_h jsonb; v_conns int; v_max int;
  v_silent numeric; v_on boolean;
  v_firing text[] := '{}';
begin
  select coalesce(c.flush_seconds, 90), coalesce(c.cadence_seconds, 10) into v_flush, v_cadence
    from public.hr_tick_config c where c.id;
  v_flush := coalesce(v_flush, 90); v_cadence := coalesce(v_cadence, 10);
  v_stall := v_flush + 2 * v_cadence + c_stall_slack;
  -- A WATCHED hunt is saved at the flush like any other (1052-settle-flush.sql): its lag is the 0 -> flush sawtooth. It freezes
  -- only once the flush passed by more than a poll (tools/lib/hunt-lag.mjs lagVerdict FREEZING).
  v_freeze := v_flush + c_poll + c_stall_slack;

  -- THE TICK. Its own log, the last quarter hour (the at index). Refused and settled count the town's AND the hunts' answers.
  select max(l.at),
         count(*) filter (where l.at > now() - interval '3 minutes'),
         count(*) filter (where l.at > now() - interval '3 minutes' and l.outcome in ('empty', 'posted', 'locked')),
         count(*) filter (where l.at > now() - interval '5 minutes' and l.outcome = 'posted'),
         coalesce(sum(coalesce((l.detail#>>'{edge,responses}')::bigint, 0) - coalesce((l.detail#>>'{edge,non_tick}')::bigint, 0))
                  filter (where l.at > now() - interval '5 minutes' and l.outcome = 'posted'), 0),
         coalesce(sum(coalesce((l.detail#>>'{edge,refused}')::bigint, 0) + coalesce((l.detail#>>'{edge,hunts_refused}')::bigint, 0))
                  filter (where l.at > now() - interval '5 minutes' and l.outcome = 'posted'), 0),
         coalesce(sum(coalesce((l.detail#>>'{edge,settled}')::bigint, 0) + coalesce((l.detail#>>'{edge,hunts_settled}')::bigint, 0))
                  filter (where l.at > now() - interval '5 minutes' and l.outcome = 'posted'), 0)
    into v_last, v_fires3, v_good3, v_posted, v_answers, v_refused, v_settled
    from public.hr_tick_cron_log l
   where l.at > now() - interval '15 minutes';
  v_silent := extract(epoch from now() - v_last);
  select l.detail#>>'{edge,top_reason}' into v_top from public.hr_tick_cron_log l
   where l.at > now() - interval '5 minutes' and l.detail#>>'{edge,top_reason}' is not null order by l.at desc limit 1;

  v_on := v_last is null or v_silent > 60;
  if v_on then v_firing := v_firing || 'tick-silent'::text; end if;
  perform hr_ops.alert_note('tick-silent', v_on, interval '60 seconds',
    format('World tick silent: last fire %s (it fires every %s s). Unwatched hunts and town work stop settling.',
           case when v_last is null then 'over 15 min ago' else round(v_silent) || ' s ago' end, v_cadence),
    jsonb_build_object('last', v_last));

  v_on := v_fires3 > 0 and v_good3 = 0;
  if v_on then
    select l.outcome into v_bad from public.hr_tick_cron_log l where l.at > now() - interval '15 minutes' order by l.at desc limit 1;
    v_firing := v_firing || 'tick-broken'::text;
  end if;
  perform hr_ops.alert_note('tick-broken', v_on, interval '60 seconds',
    format('World tick fires but cannot post: last outcome %s, %s fires in 3 min.', v_bad, v_fires3),
    jsonb_build_object('outcome', v_bad, 'fires', v_fires3));

  v_on := v_posted >= 3 and v_answers <= 0;
  if v_on then v_firing := v_firing || 'tick-unanswered'::text; end if;
  perform hr_ops.alert_note('tick-unanswered', v_on, interval '60 seconds',
    format('World tick posted %s times in 5 min and no tick answer came back: the edge is down, or pg_net is not delivering.', v_posted),
    jsonb_build_object('posted', v_posted));

  v_on := v_posted >= 3 and v_refused > 0 and v_settled = 0;
  if v_on then v_firing := v_firing || 'tick-refusing'::text; end if;
  perform hr_ops.alert_note('tick-refusing', v_on, interval '30 minutes',
    format('World tick is refused and settles nothing: %s refused in 5 min, 0 settled (top reason %s). Their time stays owed.', v_refused, coalesce(v_top, 'unknown')),
    jsonb_build_object('refused', v_refused, 'top_reason', v_top));

  -- THE HUNTS, in hunt-health's terms (tools/hunt-health.local.mjs, tools/lib/hunt-lag.mjs). WATCHED = a browser asked the
  -- accrue bucket for one of the instance's heroes in the last 2 minutes.
  select count(*), max(o.lag), count(*) filter (where o.lag > v_stall), count(*) filter (where o.watched),
         count(*) filter (where o.watched and o.lag > v_freeze)
    into v_open, v_worst, v_stalled, v_watched, v_freezing
    from (select i.id, extract(epoch from now() - i.settled_to) as lag,
                 bool_or(exists (select 1 from public.hr_rate_counters rc
                                  where rc.user_id = s.user_id
                                    and rc.bucket in ('accrue', 'accrue:' || s.slot)
                                    and rc.window_start > now() - interval '2 minutes')) as watched
            from public.hunt_sessions s
            join public.hunt_instances i on i.id = s.instance_id
           where s.ended_at is null
           group by i.id) o;

  v_on := coalesce(v_worst, 0) > c_worst or v_stalled > greatest(1, 0.1 * v_open);
  if v_on then v_firing := v_firing || 'hunts-stalled'::text; end if;
  perform hr_ops.alert_note('hunts-stalled', v_on, interval '2 minutes',
    format('Hunts stopped settling: %s of %s open hunts past %s s, worst %s s (last tick fire %s s ago, top tick reason %s).',
           v_stalled, v_open, v_stall, round(coalesce(v_worst, 0)), coalesce(round(v_silent)::text, '?'), coalesce(v_top, 'none')),
    jsonb_build_object('open', v_open, 'stalled', v_stalled, 'worst_s', round(coalesce(v_worst, 0)), 'top_reason', v_top));

  v_on := v_freezing >= 2 and v_freezing >= 0.3 * v_watched;
  if v_on then v_firing := v_firing || 'hunts-freezing'::text; end if;
  perform hr_ops.alert_note('hunts-freezing', v_on, interval '3 minutes',
    format('Viewed hunts freezing: %s of %s watched hunts past %s s (the %s s save, one poll and slack), worst %s s. Players'' screens are stalling.',
           v_freezing, v_watched, v_freeze, v_flush, round(coalesce(v_worst, 0))),
    jsonb_build_object('watched', v_watched, 'freezing', v_freezing, 'worst_s', round(coalesce(v_worst, 0))));

  -- CRON. pg_cron's only index is runid; ~10 rows a minute, so 600 rows covers the 15 minutes.
  if to_regclass('cron.job_run_details') is not null then
    execute $q$
      select coalesce(jsonb_agg(jsonb_build_object('job', x.jobname, 'fails', x.fails, 'msg', x.msg) order by x.fails desc), '[]'::jsonb)
        from (select j.jobname, count(*) filter (where d.status = 'failed') as fails,
                     (array_agg(d.status order by d.runid desc) filter (where d.status in ('failed', 'succeeded')))[1] as latest,
                     (array_agg(left(d.return_message, 160) order by d.runid desc) filter (where d.status = 'failed'))[1] as msg
                from cron.job_run_details d
                join cron.job j on j.jobid = d.jobid
               where d.runid > (select coalesce(max(m.runid), 0) - 600 from cron.job_run_details m)
                 and d.start_time > now() - interval '15 minutes'
               group by j.jobname) x
       where x.fails >= 3 and x.latest = 'failed'
    $q$ into v_jobs;
  end if;
  v_on := jsonb_array_length(coalesce(v_jobs, '[]'::jsonb)) > 0;
  if v_on then v_firing := v_firing || 'cron-failing'::text; end if;
  perform hr_ops.alert_note('cron-failing', v_on, interval '0 seconds',
    format('Cron still failing: %s in 15 min, the last: %s',
           (select string_agg(j->>'job' || ' ' || (j->>'fails') || 'x', ', ') from jsonb_array_elements(coalesce(v_jobs, '[]'::jsonb)) j),
           v_jobs #>> '{0,msg}'),
    jsonb_build_object('jobs', v_jobs));

  -- CONNECTIONS, the hourly arm's own count and its 85 %, at minute cadence.
  select count(*)::int into v_conns from pg_stat_activity;
  select s.setting::int into v_max from pg_settings s where s.name = 'max_connections';
  v_on := v_max > 0 and v_conns::numeric / v_max::numeric > c_conn;
  if v_on then v_firing := v_firing || 'connections'::text; end if;
  perform hr_ops.alert_note('connections', v_on, interval '2 minutes',
    format('%s of %s database connections in use: new players and the tick are next to be refused.', v_conns, v_max),
    jsonb_build_object('used', v_conns, 'max', v_max));

  -- REALTIME: someone is here and nothing is decoding (the judge's rule; idle is not an alarm any more).
  v_h := public.hr_slot_health();
  v_on := exists (select 1 from jsonb_array_elements(coalesce(v_h->'alarms', '[]'::jsonb)) e where e->>'code' = 'no_pgoutput_slot');
  if v_on then v_firing := v_firing || 'realtime-no-slot'::text; end if;
  perform hr_ops.alert_note('realtime-no-slot', v_on, interval '4 minutes',
    'Realtime is not decoding: players are online and there is no replication slot. Live frames stop, screens fall back to the 16 s poll, chat stops arriving.',
    jsonb_build_object('slots', v_h->'slots'));

  return jsonb_build_object('firing', to_jsonb(v_firing), 'open_hunts', v_open, 'worst_lag_s', round(coalesce(v_worst, 0)));
end $fn$;
revoke all on function hr_ops.alert_watch(numeric) from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function hr_ops.alert_watch(numeric) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, nothing written ──────────────────
-- (a) THE SHAPE: the three bodies are this file's (the watch's freeze limit and the hunts' counts, the harvest's limit), and no
--     client or engine role can execute them.
-- (b) THE SUMMARY counts the hunts and names a hunt refusal as the top reason (a uuid in it scrubbed); a town body's top reason
--     is as before; a hunts body with no refusals has no hunt reason.
-- The tests: tests/alert-relay.mjs WT-REFUSE / WT-FREEZE / WT-LAG-ONE, tests/world-tick-stall-guard.mjs G6.
do $$
declare
  v     jsonb;
  v_src text;
  v_fn  text;
begin
  -- (a)
  v_src := (select prosrc from pg_proc where oid = 'hr_ops.alert_watch(numeric)'::regprocedure);
  if position('v_freeze := v_flush + c_poll + c_stall_slack;' in v_src) = 0 or position('c_look_ahead' in v_src) > 0
     or position('{edge,hunts_refused}' in v_src) = 0 or position('{edge,hunts_settled}' in v_src) = 0 then
    raise exception '1276 §3(a): alert_watch is not this file''s (the freeze limit or the hunts'' counts are missing)'; end if;
  v_src := (select prosrc from pg_proc where oid = 'hr_ops.hr_tick_edge_harvest()'::regprocedure);
  if position('hunts_refused' in v_src) = 0 or position('limit $2' in v_src) = 0 then
    raise exception '1276 §3(a): hr_tick_edge_harvest is not this file''s'; end if;
  foreach v_fn in array array['hr_ops.alert_watch(numeric)', 'hr_ops.hr_tick_edge_summary(text)', 'hr_ops.hr_tick_edge_harvest()'] loop
    if has_function_privilege('anon', v_fn, 'execute') or has_function_privilege('authenticated', v_fn, 'execute')
       or has_function_privilege('service_role', v_fn, 'execute')
       or (exists (select 1 from pg_roles where rolname = 'hr_engine') and has_function_privilege('hr_engine', v_fn, 'execute'))
       or (exists (select 1 from pg_roles where rolname = 'hr_tick') and has_function_privilege('hr_tick', v_fn, 'execute')) then
      raise exception '1276 §3(a): % is executable by a client or engine role', v_fn; end if;
  end loop;
  -- (b)
  v := hr_ops.hr_tick_edge_summary('{"op":"tick","processed":0,"refused":0,"reasons":{"below_flush":4},'
    || '"hunts":{"settled":3,"refused":2,"refusals":{"error:x 000000d7-0000-4000-a000-0000fa175001":2},"reasons":{"not_due":9}}}');
  if (v->>'hunts_settled')::int <> 3 or (v->>'hunts_refused')::int <> 2 or v->>'top_reason' is distinct from 'error:x <id>' or (v->>'top_n')::int <> 2 then
    raise exception '1276 §3(b): the summary of a hunt body is %', v; end if;
  v := hr_ops.hr_tick_edge_summary('{"op":"tick","processed":5,"refused":1,"reasons":{"below_flush":4,"cap":1},"hunts":{"settled":2,"refused":0,"reasons":{"not_due":9}}}');
  if (v->>'hunts_settled')::int <> 2 or (v->>'hunts_refused')::int <> 0 or v->>'top_reason' is distinct from 'cap' then
    raise exception '1276 §3(b): the summary of a town body with healthy hunts is %', v; end if;
  raise notice '1276 tick-alarms-see-hunts: the refusing alarm counts hunts, the freezing alarm pages past flush + poll + slack; all green';
end $$;
