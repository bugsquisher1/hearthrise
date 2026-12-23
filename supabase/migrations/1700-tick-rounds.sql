-- 1700-tick-rounds.sql (claude/project-thread-m4q94d, 2026-12-23): THE TICK CAN START A ROUND OF SAVES EVERY FEW SECONDS, NOT EVERY 10, AND ONE
--   SWITCH SETS THE ROUNDS AND THE COPIES TOGETHER
--
-- STATUS: supabase/migration-notes/1700-tick-rounds.sql.json. ORDER: this name's sequence, after 1640. One transaction, no begin/commit; ends with its self-check.
--
-- WHY. The host gives each function name one worker at a time, and a worker's CPU covers 2 to 4 saves before it is retired. All of a fire's calls land
--   in it together, so one name saves 2 to 4 parties a FIRE, and a fire is 10 s: about 33 parties (measured 2026-12-23 in the host's own program). A
--   retired worker is replaced at once, so a fire every 2 s meets a fresh worker every time. Every call also costs its worker the reading and opening of
--   a request: with two calls a copy, each carrying up to three parties, one name kept up with 100 parties on 115 calls; uncapped it used 1,828.
-- THE CONTRACT.
--   hr_tick_config.save_every_s int NOT NULL DEFAULT 0, CHECK 0 or 2..5   NEW dial. 0: every fire is the whole tick, as today, byte for byte. N: the tick's job
--     runs every N seconds, and a fire inside cadence_seconds of the last WHOLE one is a ROUND: the hunts' half alone. A round counts nobody online,
--     asks no town roster, moves no cursor, and logs only when it posts. The whole fires keep their own cadence (the first run past it), so the town's
--     work, the online count and its log row are paced as before. A whole fire marks its log row `full` (posted or empty); no mark, no round, so a fire
--     that failed is simply tried whole again at the next run. While rounds are on, the copy a round's first call goes to is drawn at random: a
--     copy that is missing or broken costs a hunt its 30 s lease and the next round most likely takes it elsewhere, where 1640 alone would stall the
--     same hunts. (Drawn, not counted: a lease is 15 rounds of 2 s, so with 3, 5 or 15 copies a count would bring the hunt back to the same one.)
--   hr_tick_rounds(p_copies int, p_every_s int) returns jsonb   THE SWITCH, the owner's session only. (0, 0): off, today's values (save_pools 0,
--     hunt_bodies_max 54, the job every cadence_seconds). (N 1..32, S 2..5): save_pools N, hunt_bodies_max 2N, the job every S seconds. One statement,
--     so the three can never disagree. Every copy must be live first (tools/deploy-edge.local.mjs --copies N).
--   hr_ops.hr_tick_calls_waiting(p_url text, p_over int) returns boolean   NEW. Whether pg_net still holds more than p_over calls to p_url. It reads
--     pg_net's queue, so it stands in hr_ops: no routine in an exposed schema reads that table (2026-09-28-tick-harvest-off-rpc-surface.sql, h1).
--   hr_tick_cron_run: SPLICED (md5-pinned).
-- CONCURRENCY / IDEMPOTENCY. The advisory lock is still taken first: two runs never overlap. A round leases as a fire does (30 s, hr_hunt_roster_sharded,
--   untouched), so a party one round posted is not posted by the next. pg_net sends one batch and waits for its slowest call before the next, so rounds
--   never overlap on a worker. A fire that finds more than a round's calls in pg_net's queue posts no hunts, so at most one round waits: without that, a
--   slow round let two or three more pile up into one batch, and its workers spent their CPU opening calls (measured with 16 copies). A second apply
--   finds its own image and leaves it, and leaves a dial an operator moved.
-- WHAT A PLAYER SEES. Nothing new: the engine is cut-invariant. A hunt told to leave is settled by the next round, sooner than today.
-- MONEY SURFACE: none (when a save runs, never what it pays). COST, OFF: one column read a fire. ON: a round with nothing due is the probe and no row.
-- OFF SWITCH (no deploy): select public.hr_tick_rounds(0, 0);
-- GUARDS: tests/hunt-tick-shards.mjs (ROUNDS), this self-check.

do $$
begin
  if to_regprocedure('public.hr_tick_cron_run()') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config' and column_name = 'save_pools') then
    raise exception '1700 PRECONDITION: the tick or 1640''s dial is missing'; end if;
end $$;

-- ── §1 THE DIAL ─────────────────────────────────────────────────────────
alter table public.hr_tick_config add column if not exists save_every_s int not null default 0 check (save_every_s = 0 or save_every_s between 2 and 5);
comment on column public.hr_tick_config.save_every_s is '1700-tick-rounds.sql: the seconds between two rounds of hunt saves; 0: the whole tick every cadence_seconds, as before. Set by hr_tick_rounds, which moves the cron job with it.';

-- ── §1b THE CALLS PG_NET STILL HOLDS ────────────────────────────────────
create or replace function hr_ops.hr_tick_calls_waiting(p_url text, p_over int) returns boolean
language plpgsql stable set search_path to 'public' as $fn$
declare v_over boolean := false;
begin
  if to_regclass('net.http_request_queue') is null then return false; end if;
  execute 'select count(*) > $1 from net.http_request_queue q where starts_with(q.url, $2)' into v_over using p_over, p_url;
  return coalesce(v_over, false);
end $fn$;
revoke all on function hr_ops.hr_tick_calls_waiting(text, int) from public, anon, authenticated, service_role;
do $$ declare r text; begin
  foreach r in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function hr_ops.hr_tick_calls_waiting(text, int) from %I', r); end if; end loop; end $$;

-- ── §2 THE SPLICES ──────────────────────────────────────────────────────
-- The image this file was written over, or this file's own (a second apply leaves it alone). Every anchor exactly once.
do $mig$
declare v_r record; v_def text := pg_get_functiondef('public.hr_tick_cron_run()'::regprocedure);
begin
  if position('1700-tick-rounds.sql' in v_def) > 0 then return; end if;
  if (select md5(p.prosrc) from pg_proc p where p.oid = 'public.hr_tick_cron_run()'::regprocedure) is distinct from '44a31a3a8ea10487105a06937054cb5d' then
    raise exception '1700 PIN: hr_tick_cron_run is neither the image this was written over nor its own - another file moved it; re-derive'; end if;
  for v_r in select * from (values
    (1, $a$  v_owe_h    boolean;
begin$a$,
      $b$  v_owe_h    boolean;
  -- ROUNDS (1700-tick-rounds.sql): the seconds between two rounds of saves (0: none), and whether this fire is a round, the hunts' half alone
  v_every    int := 0;
  v_round    boolean := false;
  v_mark     jsonb;                           -- a whole fire's mark on its own log row, while rounds are on
  v_turn     int;                             -- which copy this round's first call goes to, drawn afresh each round
  v_busy     boolean := false;                -- pg_net still holds more calls than a round posts
begin$b$),
    (2, $a$  -- ── (1b) BY-ACTIVITY$a$,
      $b$  -- ── (1a) ROUNDS (1700-tick-rounds.sql): a fire inside cadence_seconds of the last whole one is a round. The whole one is found by the mark on its
  --         own log row; without one this fire is whole.
  select c.save_every_s, c.save_every_s > 0 and exists (select 1 from public.hr_tick_cron_log l
             where l.at > v_t0 - make_interval(secs => c.cadence_seconds - 1) and (l.detail->>'full')::boolean),
         case when c.save_every_s > 0 then floor(random() * c.save_pools)::int end
    into v_every, v_round, v_turn from public.hr_tick_config c where c.id;
  v_every := coalesce(v_every, 0); v_round := coalesce(v_round, false);

  -- ── (1b) BY-ACTIVITY$b$),
    (3, $a$  begin
    perform public.hr_players_online_refresh();
  exception when others then
    raise warning 'hr_tick_cron_run: the players-online count failed (%): %', sqlstate, sqlerrm;
  end;$a$,
      $b$  if not v_round then
  begin
    perform public.hr_players_online_refresh();
  exception when others then
    raise warning 'hr_tick_cron_run: the players-online count failed (%): %', sqlstate, sqlerrm;
  end;
  end if;$b$),
    (4, $a$  if not coalesce(v_owe_g, true) then$a$,
      $b$  -- ROUNDS: pg_net sends one batch and waits for its slowest call, and a call's row stays in the queue until then. More rows than a round posts
  -- mean one round is out and another waits: a third would land on the same workers as the second, so this fire leaves the hunts to the next.
  if v_every > 0 then v_busy := hr_ops.hr_tick_calls_waiting(v_cfg.edge_url, v_cfg.hunt_bodies_max); end if;
  if v_round then null;   -- ROUNDS: the town's half waits for the whole fire, its cursor where it stood
  elsif not coalesce(v_owe_g, true) then$b$),
    (5, $a$  if coalesce(v_owe_h, true) then$a$,
      $b$  if coalesce(v_owe_h, true) and not v_busy then$b$),
    (6, $a$  if v_n = 0 and v_nh = 0 then$a$,
      $b$  if v_round and v_nh = 0 then return jsonb_build_object('ok', true, 'outcome', case when v_busy then 'busy' else 'empty' end, 'round', true); end if;   -- ROUNDS: no row
  if v_every > 0 then v_mark := jsonb_build_object(case when v_round then 'round' else 'full' end, true) || case when v_busy then '{"busy": true}'::jsonb else '{}'::jsonb end; end if;
  if v_n = 0 and v_nh = 0 then$b$),
    (7, $a$     case when v_adm is null then null else jsonb_build_object('admission', v_adm) end);$a$,
      $b$     case when v_adm is null then v_mark else jsonb_build_object('admission', v_adm) || coalesce(v_mark, '{}'::jsonb) end);$b$),
    (8, $a$'-s' || (v_hb.body % v_cfg.save_pools + 1) else$a$,
      $b$'-s' || ((v_hb.body % v_cfg.save_pools + 1 + coalesce(v_turn, v_cfg.save_pools - 1)) % v_cfg.save_pools + 1) else$b$),
    (9, $a$    || case when v_adm is null then '{}'::jsonb else jsonb_build_object('admission', v_adm) end);
  return$a$,
      $b$    || case when v_adm is null then '{}'::jsonb else jsonb_build_object('admission', v_adm) end || coalesce(v_mark, '{}'::jsonb));
  return$b$)) as t(n, find, repl) order by n loop
    if length(v_def) - length(replace(v_def, replace(v_r.find, chr(13), ''), '')) <> length(replace(v_r.find, chr(13), '')) then
      raise exception '1700 SPLICE: hr_tick_cron_run does not hold anchor % exactly once', v_r.n; end if;
    v_def := replace(v_def, replace(v_r.find, chr(13), ''), replace(v_r.repl, chr(13), ''));
  end loop;
  execute v_def;
end $mig$;

-- ── §3 THE SWITCH ───────────────────────────────────────────────────────
create or replace function public.hr_tick_rounds(p_copies int, p_every_s int) returns jsonb
language plpgsql set search_path to 'public' as $fn$
declare v_cad int; v_bodies int; v_sched text; v_job bigint;
begin
  if p_copies is null or p_every_s is null or p_copies not between 0 and 32 or (p_every_s <> 0 and p_every_s not between 2 and 5) then
    raise exception 'hr_tick_rounds: copies 0 to 32, a round every 2 to 5 seconds (0: none)' using errcode = '22023'; end if;
  -- rounds on the name the pages use would put every open page behind a stream of saves
  if p_every_s > 0 and p_copies = 0 then
    raise exception 'hr_tick_rounds: rounds need at least one copy (tools/deploy-edge.local.mjs --copies)' using errcode = '22023'; end if;
  select c.cadence_seconds into v_cad from public.hr_tick_config c where c.id;
  -- a worker saves two or three parties a round: two calls a copy, each carrying up to three (hunt_body_heroes), and no more
  v_bodies := case when p_every_s > 0 then 2 * p_copies else 54 end;
  update public.hr_tick_config set save_pools = p_copies, save_every_s = p_every_s, hunt_bodies_max = v_bodies, updated_at = now() where id;
  v_sched := (case when p_every_s > 0 then p_every_s else least(v_cad, 59) end) || ' seconds';
  if to_regclass('cron.job') is not null then
    execute 'select j.jobid from cron.job j where j.jobname = $1' into v_job using 'hr-tick-run';
    if v_job is null then raise exception 'hr_tick_rounds: the tick''s job (hr-tick-run) is missing'; end if;
    execute 'select cron.alter_job(job_id := $1, schedule := $2)' using v_job, v_sched;
  end if;
  return jsonb_build_object('copies', p_copies, 'every_s', p_every_s, 'calls_a_round', v_bodies, 'schedule', case when v_job is not null then v_sched end);
end $fn$;
revoke all on function public.hr_tick_rounds(int, int) from public, anon, authenticated, service_role;
do $$ declare r text; begin
  foreach r in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function public.hr_tick_rounds(int, int) from %I', r); end if; end loop; end $$;

-- ── §4 SELF-CHECK ───────────────────────────────────────────────────────
do $$
declare v_run text := (select prosrc from pg_proc where oid = 'public.hr_tick_cron_run()'::regprocedure); v_c public.hr_tick_config%rowtype; r record; f text;
begin
  if position('if v_round then null;' in v_run) = 0 or position('if not v_round then' in v_run) = 0 or position('if v_round and v_nh = 0 then return' in v_run) = 0
     or position('make_interval(secs => c.cadence_seconds - 1)' in v_run) = 0 or position('if coalesce(v_owe_h, true) and not v_busy then' in v_run) = 0 then
    raise exception '1700 §4: a round is not the hunts'' half alone'; end if;
  if v_run ~* 'net[.]http_request_queue' then raise exception '1700 §4: the tick reads pg_net''s queue from an exposed schema'; end if;
  if hr_ops.hr_tick_calls_waiting('https://no.such.host/', 0) is distinct from false then raise exception '1700 §4: calls to nobody are waiting'; end if;
  foreach f in array array['public.hr_tick_cron_run()', 'public.hr_tick_rounds(integer,integer)', 'hr_ops.hr_tick_calls_waiting(text,integer)'] loop
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      if has_function_privilege(r.rolname, f, 'execute') then raise exception '1700 §4: % is executable by %', f, r.rolname; end if; end loop; end loop;
  select * into v_c from public.hr_tick_config where id;
  for r in select * from (values (0, 2), (1, 1), (1, 6), (33, 2), (-1, 0), (null, 2)) as t(n, s) loop
    begin
      perform public.hr_tick_rounds(r.n, r.s);
      raise exception '1700 §4: the switch took % copies every % s', r.n, r.s;
    exception when invalid_parameter_value then null; end;
  end loop;
  if (select c from public.hr_tick_config c where c.id) is distinct from v_c then raise exception '1700 §4: a refused switch moved a dial'; end if;
  begin
    update public.hr_tick_config set save_every_s = 1 where id;
    raise exception '1700 §4: the dial took a round a second';
  exception when check_violation then null; end;
  raise notice '1700 tick-rounds: a round of saves every % s over % copies (0: the whole tick alone, as before)', v_c.save_every_s, v_c.save_pools;
end $$;
