-- 1619-hunt-save-every-3-min.sql (claude/project-thread-m4q94d, 2026-12-22): A HUNT NOBODY IS WATCHING IS SAVED EVERY 3 MINUTES, NOT 90 SECONDS
--
-- WHY. A save costs the database about the same whatever window it carries (docs/design/balance-program/48-platform-cost.md section 7, measured
--   again on PostgreSQL 17 by tools/perf/hunt-profile.mjs --save 180: a closed four's database time an hour falls 38 %, its round trips 44 %).
--   The engine is cut-invariant, so no outcome moves: tests/hunt-look.mjs SPAN plays each four both ways and compares every row it owns.
-- WHAT. hr_tick_config.fold_windows 1 -> 2 (catchup_windows with it: hr_tick_config_fold_ck). hr_hunt_roster_sharded and hr_hunt_roster already
--   take an unwatched hunt every flush_seconds x fold_windows (2027-01-01-server-perf.sql); one open in a client stays at 90 s. The town's
--   roster folds armed gather only, a channel no longer armed: town work keeps its 90 s.
--   hr_ops.alert_watch RESTATED from 1276-tick-alarms-see-hunts.sql: a closed hunt stalls past flush x fold, not past flush.
--   A WATCHED HUNT IS LEFT TO ITS OWN PAGE. Both were due at 90 s: the page asks every 16 s and lands the save it has already simulated (1618), the
--   tick fires every 10 s, and in the load test (tools/beta-load.mjs --shape=krell4) the tick took half of them first, simulating the same 90 s again.
--   The tick now takes a watched hunt one poll later, hr_tick_config.watched_grace_s (16): only one whose page stopped asking. Both rosters, spliced.
-- WHAT A PLAYER SEES. A hunt opened after a while away catches up as before, over at most 3 minutes instead of 1.5. A closed hunt that ends is
--   filed at its true end, up to 3 minutes later instead of 1.5. A watched hunt whose page has gone quiet is saved by 116 s instead of 100.
-- EDGE FIRST: hunt-settle.js HUNT_SETTLE_SPAN_MS (3 min) must be deployed before this. Under the old edge (2 min) a closed hunt is saved in two
--   slices, the second at the next fire: correct, and no cheaper.
-- OFF SWITCH (no deploy): update public.hr_tick_config set fold_windows = 1, watched_grace_s = 0 where id;
-- MONEY SURFACE: none. No price, bound or paid function is touched.

do $$
begin
  if to_regprocedure('hr_ops.alert_watch(numeric)') is null then raise exception '1619 PRECONDITION: hr_ops.alert_watch (1276) first'; end if;
  if position('v_fold' in pg_get_functiondef('public.hr_hunt_roster_sharded(text,integer,integer)'::regprocedure)) = 0 then
    raise exception '1619 PRECONDITION: hr_hunt_roster_sharded does not read fold_windows'; end if;
end $$;

-- ── §1 THE DIAL ─────────────────────────────────────────────────────────
update public.hr_tick_config set catchup_windows = greatest(catchup_windows, 2), fold_windows = 2 where id and fold_windows = 1;

alter table public.hr_tick_config add column if not exists watched_grace_s int not null default 16 check (watched_grace_s between 0 and 30);
comment on column public.hr_tick_config.watched_grace_s is '1619-hunt-save-every-3-min.sql: seconds past the flush before the tick takes a hunt open in a client; its page saves it first (config.js huntPollMs). 0: at the flush.';

-- Each body the image this file was written over, or this file's own (a second apply leaves it alone).
do $mig$
declare r record; v_def text; v_src text; v_new text;
begin
  for r in select * from (values ('public.hr_hunt_roster_sharded(text,integer,integer)', 'b2bed3a467cdfe366240540c79a84149'),
                                 ('public.hr_hunt_roster(text,integer,integer)', '0a125d0d36bda0eb46e4bc8d6652a59a')) as t(sig, pre) loop
    select prosrc into v_src from pg_proc where oid = r.sig::regprocedure;
    continue when position('1619-hunt-save-every-3-min.sql' in v_src) > 0;
    if md5(v_src) is distinct from r.pre then
      raise exception '1619 PIN: % is neither the image this was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_new := replace(replace(replace(v_src,
      E'  v_enabled boolean;\n', E'  v_enabled boolean;\n  -- WATCHED-GRACE (1619-hunt-save-every-3-min.sql): the page of a hunt open in a client saves it; the tick takes it one poll later\n'
        || E'  v_grace   interval := make_interval(secs => coalesce((select c.watched_grace_s from public.hr_tick_config c where c.id), 16));\n'),
      'or h.settled_to <= now() - v_flush * (', 'or h.settled_to <= now() - ('),
      'then 1 else v_fold end))', 'then v_flush + v_grace else v_flush * v_fold end))');
    if (length(v_src) - length(replace(v_src, 'v_flush * (', ''))) <> length('v_flush * (') or position('then v_flush + v_grace' in v_new) = 0 or position('v_grace   interval' in v_new) = 0
       or position('now() - v_flush * (' in v_new) > 0 then raise exception '1619 SPLICE: % does not hold its anchors once each', r.sig; end if;
    v_def := pg_get_functiondef(r.sig::regprocedure);
    execute replace(v_def, v_src, v_new);
  end loop;
end $mig$;

-- ── §2 THE WATCH ────────────────────────────────────────────────────────
create or replace function hr_ops.alert_watch(p_conn_crit numeric default 0.85)
returns jsonb language plpgsql volatile set search_path = pg_catalog, public as $fn$
declare
  c_conn       constant numeric := least(0.85, greatest(0.000000001, coalesce(p_conn_crit, 0.85)));
  c_poll       constant numeric := 16;     -- src/session/config.js huntPollMs; tools/lib/hunt-lag.mjs POLL_S
  c_stall_slack constant numeric := 15;    -- tools/lib/hunt-lag.mjs STALL_SLACK_S
  c_worst      constant numeric := 240;    -- past 125-130 s (a deferred selector, normal running), and past another flush
  v_flush numeric := 90; v_cadence numeric := 10; v_stall numeric; v_freeze numeric;
  v_fold numeric := 1; v_closed numeric;   -- SAVE-3-MIN (1619-hunt-save-every-3-min.sql): a hunt nobody watches is saved every flush x fold_windows
  v_last timestamptz; v_fires3 int; v_good3 int; v_bad text;
  v_posted int; v_answers bigint; v_refused bigint; v_settled bigint; v_top text;
  v_open int; v_worst numeric; v_stalled int; v_watched int; v_freezing int;
  v_jobs jsonb; v_h jsonb; v_conns int; v_max int;
  v_silent numeric; v_on boolean;
  v_firing text[] := '{}';
begin
  select coalesce(c.flush_seconds, 90), coalesce(c.cadence_seconds, 10), coalesce(c.fold_windows, 1) into v_flush, v_cadence, v_fold
    from public.hr_tick_config c where c.id;
  v_flush := coalesce(v_flush, 90); v_cadence := coalesce(v_cadence, 10); v_fold := coalesce(v_fold, 1);
  v_stall := v_flush + 2 * v_cadence + c_stall_slack;
  v_closed := v_flush * v_fold + 2 * v_cadence + c_stall_slack;   -- tools/lib/hunt-lag.mjs lagVerdict STALLED, unwatched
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
  select count(*), max(o.lag), count(*) filter (where o.lag > case when o.watched then v_stall else v_closed end), count(*) filter (where o.watched),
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

  v_on := coalesce(v_worst, 0) > greatest(c_worst, v_closed + v_flush) or v_stalled > greatest(1, 0.1 * v_open);
  if v_on then v_firing := v_firing || 'hunts-stalled'::text; end if;
  perform hr_ops.alert_note('hunts-stalled', v_on, interval '2 minutes',
    format('Hunts stopped settling: %s of %s open hunts past %s s, worst %s s (last tick fire %s s ago, top tick reason %s).',
           v_stalled, v_open, v_closed, round(coalesce(v_worst, 0)), coalesce(round(v_silent)::text, '?'), coalesce(v_top, 'none')),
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
do $$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function hr_ops.alert_watch(numeric) from %I', v_role); end if;
  end loop;
end $$;

-- ── §3 SELF-CHECK ───────────────────────────────────────────────────────
do $$
declare v_src text := (select prosrc from pg_proc where oid = 'hr_ops.alert_watch(numeric)'::regprocedure);
begin
  if (select fold_windows from public.hr_tick_config where id) < 2 then raise exception '1619 §3: a closed hunt is still due every flush'; end if;
  if exists (select 1 from unnest(array['public.hr_hunt_roster_sharded(text,integer,integer)', 'public.hr_hunt_roster(text,integer,integer)']) f(sig)
              where position('then v_flush + v_grace else v_flush * v_fold end' in (select prosrc from pg_proc where oid = f.sig::regprocedure)) = 0
                 or has_function_privilege('authenticated', f.sig, 'execute') or has_function_privilege('anon', f.sig, 'execute')) then
    raise exception '1619 §3: a roster still takes a watched hunt at the flush, or a client may call it'; end if;
  if position('v_freeze := v_flush + c_poll + c_stall_slack;' in v_src) = 0 or position('else v_closed end' in v_src) = 0 then
    raise exception '1619 §3: alert_watch is not this file''s'; end if;
  if has_function_privilege('anon', 'hr_ops.alert_watch(numeric)', 'execute') or has_function_privilege('authenticated', 'hr_ops.alert_watch(numeric)', 'execute')
     or has_function_privilege('service_role', 'hr_ops.alert_watch(numeric)', 'execute') then raise exception '1619 §3: alert_watch is executable by a client role'; end if;
  raise notice '1619 hunt-save-every-3-min: a hunt nobody watches is saved every % s', (select flush_seconds * fold_windows from public.hr_tick_config where id);
end $$;
