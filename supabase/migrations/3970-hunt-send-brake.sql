-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3970-hunt-send-brake.sql: THE HUNT TICK SENDS LESS WHILE SAVES ARE NOT LANDING, AND SPEEDS UP AGAIN BY ITSELF
--
-- STATUS: supabase/migration-notes/3970-hunt-send-brake.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). One transaction, no begin/commit; ends with its §4 self-check.
--
-- WHY. The tick (1700) sent the same number of calls whatever became of them. A save that never landed was simply sent again when its lease ran out.
-- THE RULE. A lease says when a party's save was sent and the hunt's own clock says whether it landed, so nothing new has to report in.
--   LATE: sent over brake_late_s ago and the hunt's clock has not moved, or sent again after such a miss.
--   THE BRAKE IS ON while the late parties come from at least 2 calls and are at least half of what can be judged (late, plus landed out of the last 40 s).
--   While it is on, a call carries ONE party (fewest misses first, then the one tried longest ago, so a hunt that never lands never holds the rest),
--   and a fire sends 1 call when nothing is out, then at most twice the calls that have landed since the last standing miss, less what is still out:
--   1, 2, 6, ... to the usual ceiling. A miss stands until its party is sent again.
--   A save the engine gave back unstarted (hr_hunt_lease_free) is no miss: it clears the lease's clock.
-- WHAT A PLAYER SEES. Nothing: a hunt waits and is then settled in full (the engine is cut-invariant). An open page saves its own hunt as before.
-- MONEY SURFACE: none (when a save runs, never what it pays).
-- CONTRACT.
--   hr_tick_config.brake_late_s int NOT NULL DEFAULT 20, CHECK 0 or 10..25    the dial. OFF SWITCH (no deploy): update ... set brake_late_s = 0 where id.
--   hunt_tick_lease.misses int NOT NULL DEFAULT 0     sends in a row that ran out with the hunt's clock unmoved. Written by the roster alone.
--   hr_ops.hr_tick_hunt_room(p_max int, p_lease_ms int) returns int     NEW. Null: no brake. Else the calls this fire may send, 0..p_max. Reads only.
--   hr_hunt_roster_sharded, hr_hunt_lease_free, hr_tick_cron_run: SPLICED (md5-pinned). A whole fire's log row says "brake" while it is on.
-- CONCURRENCY / IDEMPOTENCY. All of it runs under the tick's advisory lock; leases, compare-and-set and packing are untouched. A second apply finds
--   its own images and leaves them, and leaves a dial an operator moved.
-- GUARDS: tests/hunt-tick-shards.mjs (BRAKE), this self-check.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE DIAL AND THE COUNT ───────────────────────────────────────────
alter table public.hr_tick_config add column if not exists brake_late_s int not null default 20 check (brake_late_s = 0 or brake_late_s between 10 and 25);
comment on column public.hr_tick_config.brake_late_s is '3970-hunt-send-brake.sql: seconds after which a sent hunt save that has not landed is late; when most are, the tick sends less. 0: no brake.';
alter table public.hunt_tick_lease add column if not exists misses int not null default 0;
comment on column public.hunt_tick_lease.misses is '3970-hunt-send-brake.sql: sends in a row whose lease ran out with the hunt''s clock unmoved.';

-- ── §2 THE ROOM ─────────────────────────────────────────────────────────
create or replace function hr_ops.hr_tick_hunt_room(p_max int, p_lease_ms int) returns int
language sql stable set search_path to 'public' as $fn$
  with c as (
    -- a lease taken at t runs to t + the lease: `late` and `fresh` are the lease_until of one sent brake_late_s and 40 s ago
    select c.brake_late_s > 0 as armed, now() + make_interval(secs => p_lease_ms / 1000.0 - c.brake_late_s) as late,
           now() + make_interval(secs => p_lease_ms / 1000.0 - 40) as fresh
      from public.hr_tick_config c where c.id
  ), party as (
    select max(l.lease_until) as till, bool_and(h.settled_to > l.settled_to) as landed, max(l.misses) as misses, max(l.holder) as holder
      from public.hunt_tick_lease l join public.hunt_sessions h on h.id = l.session_id
     where h.ended_at is null and l.settled_to is not null
     group by h.instance_id
  ), miss as (
    select max(p.till) as last from party p, c where not p.landed and p.till <= c.late
  ), n as (
    select count(*) filter (where not p.landed and (p.till <= c.late or p.misses > 0)) as late,
           count(distinct (p.holder, p.till)) filter (where not p.landed and (p.till <= c.late or p.misses > 0)) as calls,
           count(*) filter (where p.landed and p.till > c.fresh) as landed,
           count(*) filter (where not p.landed and p.till > now()) as sent,
           count(*) filter (where p.landed and p.till > c.fresh and p.till > coalesce(m.last, '-infinity')) as since
      from party p cross join c cross join miss m
     where c.armed
  )
  select case when n.calls >= 2 and n.late >= n.landed then least(greatest(greatest(1, 2 * n.since) - n.sent, 0), p_max)::int end from n
$fn$;
revoke all on function hr_ops.hr_tick_hunt_room(int, int) from public, anon, authenticated, service_role;
do $$ declare r text; begin
  foreach r in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function hr_ops.hr_tick_hunt_room(int, int) from %I', r); end if; end loop; end $$;

-- ── §3 THE SPLICES ──────────────────────────────────────────────────────
-- Each over the image this file was written on, or its own (a second apply leaves it alone). Every anchor exactly once.
do $mig$
declare v_f record; v_r record; v_def text;
begin
  for v_f in select * from (values
    ('public.hr_hunt_roster_sharded(text,integer,integer)', '788089c848482d591083f7f35632ae76'),
    ('public.hr_hunt_lease_free(integer,uuid[])', 'f4ca364d138f23d987a04f8b4875c1e5'),
    ('public.hr_tick_cron_run()', '2a9ae6a056d2e142dbc36e187f63393f')) as t(fn, pin) loop
    v_def := pg_get_functiondef(v_f.fn::regprocedure);
    continue when position('3970-hunt-send-brake.sql' in v_def) > 0;
    if (select md5(p.prosrc) from pg_proc p where p.oid = v_f.fn::regprocedure) is distinct from v_f.pin then
      raise exception '3970 PIN: % is neither the image this was written over nor its own - another file moved it; re-derive', v_f.fn; end if;
    for v_r in select * from (values
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 1, $a$  v_enabled boolean;
  -- WATCHED-GRACE$a$, $b$  v_enabled boolean;
  -- SEND-BRAKE (3970-hunt-send-brake.sql): the calls this fire may send while saves are not landing; null: no brake
  v_room    int;
  -- WATCHED-GRACE$b$),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 2, $a$  v_enabled := coalesce((select c.enabled from public.hr_hunt_config c where c.id), false);
$a$, $b$  v_enabled := coalesce((select c.enabled from public.hr_hunt_config c where c.id), false);
  -- SEND-BRAKE: one party a call, as many calls as have room
  v_room := hr_ops.hr_tick_hunt_room(c_bodies, (extract(epoch from v_lease) * 1000)::int);
  if v_room = 0 then return; end if;
  if v_room is not null then v_per := 1; c_bodies := v_room; end if;
$b$),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 3, $a$    select h.id, h.instance_id as inst, h.settled_to
      from public.hunt_sessions h
      join$a$, $b$    select h.id, h.instance_id as inst, h.settled_to,
           case when v_room is not null then l.lease_until end as tried,   -- SEND-BRAKE: the party with the fewest misses goes first, then the one tried longest ago
           case when v_room is not null and not coalesce(h.settled_to > l.settled_to, true) then l.misses else 0 end as misses
      from public.hunt_sessions h
      join$b$),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 4, $a$           (row_number() over (order by min(d.settled_to), d.inst))::int as k,
           (sum(count(*)) over (order by min(d.settled_to), d.inst))::int as cum$a$,
       $b$           (row_number() over (order by max(d.misses), max(d.tried) nulls first, min(d.settled_to), d.inst))::int as k,
           (sum(count(*)) over (order by max(d.misses), max(d.tried) nulls first, min(d.settled_to), d.inst))::int as cum$b$),
      ('public.hr_hunt_roster_sharded(text,integer,integer)', 5, $a$                                           settled_to = excluded.settled_to
$a$, $b$                                           settled_to = excluded.settled_to,
                                           misses = case when excluded.settled_to = t.settled_to then t.misses + 1 else 0 end   -- SEND-BRAKE
$b$),
      ('public.hr_hunt_lease_free(integer,uuid[])', 1, $a$set lease_until = now() - interval '1 millisecond'   -- ended$a$,
       $b$set lease_until = now() - interval '1 millisecond', settled_to = null   -- no miss: nothing was tried (3970-hunt-send-brake.sql); ended$b$),
      ('public.hr_tick_cron_run()', 1, $a$  v_hprefix := left('cron:' || coalesce(current_database(), 'db'), 58);
$a$, $b$  v_hprefix := left('cron:' || coalesce(current_database(), 'db'), 58);
  -- SEND-BRAKE (3970-hunt-send-brake.sql): the roster holds back by itself; a whole fire's row says so, read before this fire's leases
  v_brake := not v_round and hr_ops.hr_tick_hunt_room(v_cfg.hunt_bodies_max, v_cfg.lease_ms) is not null;
$b$),
      ('public.hr_tick_cron_run()', 2, $a$  v_busy     boolean := false; $a$, $b$  v_brake    boolean := false;                -- SEND-BRAKE: hunt saves are not landing
  v_busy     boolean := false; $b$),
      ('public.hr_tick_cron_run()', 3, $a$  if v_n = 0 and v_nh = 0 then$a$, $b$  if v_brake then v_mark := coalesce(v_mark, '{}'::jsonb) || '{"brake": true}'::jsonb; end if;   -- SEND-BRAKE
  if v_n = 0 and v_nh = 0 then$b$)) as t(fn, n, find, repl) where t.fn = v_f.fn order by t.n loop
      if length(v_def) - length(replace(v_def, replace(v_r.find, chr(13), ''), '')) <> length(replace(v_r.find, chr(13), '')) then
        raise exception '3970 SPLICE: % does not hold anchor % exactly once', v_f.fn, v_r.n; end if;
      v_def := replace(v_def, replace(v_r.find, chr(13), ''), replace(v_r.repl, chr(13), ''));
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK ───────────────────────────────────────────────────────
do $$
declare v_ros text := (select prosrc from pg_proc where oid = 'public.hr_hunt_roster_sharded(text,integer,integer)'::regprocedure);
  v_run text := (select prosrc from pg_proc where oid = 'public.hr_tick_cron_run()'::regprocedure); r record; v_late int;
begin
  if position('if v_room = 0 then return; end if;' in v_ros) = 0 or position('max(d.misses), max(d.tried) nulls first' in v_ros) = 0 or position('t.misses + 1' in v_ros) = 0
     or position('"brake": true' in v_run) = 0
     or position('settled_to = null' in (select prosrc from pg_proc where oid = 'public.hr_hunt_lease_free(integer,uuid[])'::regprocedure)) = 0 then
    raise exception '3970 §4: the tick does not hold back'; end if;
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    if has_function_privilege(r.rolname, 'hr_ops.hr_tick_hunt_room(integer,integer)', 'execute') then raise exception '3970 §4: hr_tick_hunt_room is executable by %', r.rolname; end if; end loop;
  select brake_late_s into v_late from public.hr_tick_config where id;
  begin
    update public.hr_tick_config set brake_late_s = 0 where id;
    if hr_ops.hr_tick_hunt_room(16, 30000) is not null then raise exception '3970 §4: the brake holds while switched off'; end if;
    update public.hr_tick_config set brake_late_s = 30 where id;
    raise exception '3970 §4: the dial took a save late only once its lease is over';
  exception when check_violation then null; end;
  if (select brake_late_s from public.hr_tick_config where id) is distinct from v_late then raise exception '3970 §4: the check moved the dial'; end if;
  raise notice '3970 hunt-send-brake: a save is late after % s', v_late;
end $$;
