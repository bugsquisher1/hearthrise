-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1573-tick-spread.sql — A QUIET WORLD TICK GIVES EACH FOUR-HERO PARTY ITS OWN SERVER CALL, AND PACKS PARTIES
--   TOGETHER ONLY AS MORE ARE DUE (lane/tick-spread, 2026-12-20; the Edge CPU alarm of that morning).
--
-- STATUS: supabase/migration-notes/1573-tick-spread.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §3 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- The edge's CPU limit is a CALL's, and the tick's engine time is the heroes one call settles. 1077 packs up to 12 heroes (three
--   fours) a call so that a full fire holds 648 heroes, but it packs that tightly with five parties open too, when 50 of the fire's
--   54 calls go unused: on 2026-12-20, with 16 to 28 heroes hunting, the heaviest call of a minute read 70 to 170% of its 800 ms
--   engine budget. One call a party is the cheapest body there is, and while calls are free it costs only calls.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_tick_config.hunt_body_spread int NOT NULL DEFAULT 4, CHECK 1..64   NEW dial: the heroes a hunt call carries while calls are free.
-- hr_hunt_roster_sharded(p_prefix, p_body_max, p_lease_ms)   RESTATED WHOLE from 1004's image (§0 pins it), signature and grants
--   unchanged. One rule moves: a body closes at `per` heroes, not at hunt_body_heroes:
--     per = least(hunt_body_heroes, greatest(hunt_body_spread, ceil(the fire's heroes / (hunt_bodies_max / 2))))
--   At 4 / 12 / 54: up to 108 due heroes a fire ride 4 a call; past that the calls fill, and from 298 due heroes they carry 12 as
--   before. Below 12 a fire uses at most half its calls; at 12 it is 1077's packing, so a body number stays under
--   hunt_bodies_max. What a fire TAKES (its ceiling, most behind first), the instance cap, whole parties, leases and the in-body
--   order are byte for byte.
-- REFUSAL CODES: none.
--
-- ── CONCURRENCY / IDEMPOTENCY / EXPLOIT SURFACE ──────────────────────────────
-- Locks and leases are 1004's. A second apply restates the same body; the column and CHECK are guarded: byte-identical, and a dial
--   an operator moved stays. No client or engine surface; no value moves; which call a hunt rides never moves its outcome (the
--   engine is cut-invariant: tests/hunt-sessions-settle.mjs).
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Rows, bytes and statements a settle: unchanged. Server calls: up to three times as many for the same fours while a fire is quiet,
--   never over 27 a fire from spreading. Total CPU rises a little (more calls start cold). A full world's fires pack as today.
--
-- OFF SWITCH (no deploy): update public.hr_tick_config set hunt_body_spread = 64 where id;   -- 1077's packing exactly
-- REVERSIBLE: re-apply 1004's hr_hunt_roster_sharded; drop the column.
-- GUARDS: tests/hunt-tick-shards.mjs (SPREAD, DIALS, PACK-HEROES), this §3.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_tick_config' and column_name = 'hunt_body_heroes') then
    raise exception 'PRECONDITION: the tick config or its heroes dial (1004) is missing'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_roster_sharded(text,integer,integer)');
  if v_md5 is distinct from 'b8b1612f063bc6db4cb0a9f8afdc1e3f' and v_md5 is distinct from 'b2bed3a467cdfe366240540c79a84149' then
    raise exception 'PIN: hr_hunt_roster_sharded is neither 1004''s image nor this file''s own: md5 % - re-pin', v_md5; end if;
end $mig$;

-- ── §1 THE DIAL ──────────────────────────────────────────────────────────────
alter table public.hr_tick_config add column if not exists hunt_body_spread int not null default 4;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conname = 'hr_tick_config_hunt_body_spread_ck') then
    alter table public.hr_tick_config add constraint hr_tick_config_hunt_body_spread_ck check (hunt_body_spread between 1 and 64); end if;
end $mig$;
comment on column public.hr_tick_config.hunt_body_spread is
  'added 1573-tick-spread.sql: the heroes one world-tick hunt body carries while a fire has calls free (at most half of hunt_bodies_max used); it packs up to hunt_body_heroes as more are due. 64 = off.';

-- ── §2 THE PACKER (RESTATED WHOLE) ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_hunt_roster_sharded(p_prefix text, p_body_max integer, p_lease_ms integer DEFAULT 30000)
 RETURNS TABLE(user_id uuid, slot integer, session_id uuid, body integer, ord integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
#variable_conflict use_column
declare
  -- THE FAN-OUT CEILING: hunt bodies a fire — hr_tick_config.hunt_bodies_max (2027-02-03-tick-capacity.sql; was the
  -- literal 16), clamped 1..64 (pg_net batch 200; the 58 + ':h' + two digits holder name).
  c_bodies  int;
  -- TICK-PACK (1004-tick-pack-heroes.sql): the HEROES one body carries, hr_tick_config.hunt_body_heroes, clamped 1..64.
  c_heroes  int;
  -- TICK-SPREAD (1573-tick-spread.sql): the heroes a body carries while calls are free, hr_tick_config.hunt_body_spread, clamped 1..64.
  c_spread  int;
  v_role    text;
  v_per     int;
  v_lease   interval;
  v_prefix  text;
  v_flush   interval;
  v_fold    int;
  v_enabled boolean;
begin
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') then
    raise exception 'hr_hunt_roster_sharded: not callable by %', v_role using errcode = '42501';
  end if;
  v_per    := least(greatest(coalesce(p_body_max, 12), 1), 50);
  v_lease  := make_interval(secs => least(greatest(coalesce(p_lease_ms, 30000), 5000), 300000) / 1000.0);
  -- 58 + ':h' + two digits <= 62: a body's holder always fits, never truncates into another's.
  v_prefix := left(coalesce(nullif(p_prefix, ''), 'unnamed'), 58);
  select make_interval(secs => c.flush_seconds), c.fold_windows, c.hunt_bodies_max, c.hunt_body_heroes, c.hunt_body_spread
    into v_flush, v_fold, c_bodies, c_heroes, c_spread
    from public.hr_tick_config c where c.id;
  v_flush := coalesce(v_flush, interval '90 seconds');
  v_fold  := least(greatest(coalesce(v_fold, 1), 1), 8);
  c_bodies := least(greatest(coalesce(c_bodies, 16), 1), 64);
  c_heroes := least(greatest(coalesce(c_heroes, 16), 1), 64);
  c_spread := least(greatest(coalesce(c_spread, 64), 1), 64);
  v_enabled := coalesce((select c.enabled from public.hr_hunt_config c where c.id), false);
  return query
  with due0 as (
    -- hr_hunt_roster's due predicate, byte for byte, except the lease: a live
    -- lease is never re-claimed (§0 of the header, concurrency (b)) — unless it is SPENT
    -- (2027-02-04-tick-span.sql): the session's clock moved past the one it was leased at, so the
    -- settle it was leased for has LANDED and the next slice of a behind hunt is this fire's.
    select h.id, h.instance_id as inst, h.settled_to
      from public.hunt_sessions h
      join public.player_state ps on ps.user_id = h.user_id and ps.slot = h.slot
      left join public.hunt_tick_lease l on l.session_id = h.id
     where h.ended_at is null
       and h.settled_to <= now()                                  -- not walking, not ahead
       and (l.session_id is null or l.lease_until < now()
            or (l.settled_to is not null and h.settled_to > l.settled_to))
       and (h.leave_at is not null or h.change_at is not null or not v_enabled
            or h.settled_to <= now() - v_flush * (
                 -- SERVER-PERF (2027-01-01-server-perf.sql): WATCHED = OPEN IN A CLIENT, the stamp the rebuilt
                 -- client writes (character_presence; hr_frame_wanted's 75 s window, never the future).
                 case when exists (select 1 from public.character_presence cp
                                    where cp.user_id = h.user_id and cp.slot = h.slot
                                      and cp.seen_at >  now() - interval '75 seconds'
                                      and cp.seen_at <= now() + interval '60 seconds')
                      then 1 else v_fold end))
  ), inst as (
    -- TICK-PACK: each due instance, its due heroes, numbered most behind first with the heroes up to and including it.
    select d.inst, count(*)::int as n,
           (row_number() over (order by min(d.settled_to), d.inst))::int as k,
           (sum(count(*)) over (order by min(d.settled_to), d.inst))::int as cum
      from due0 d
     group by d.inst
  ), pick as (
    -- THE INSTANCES THIS FIRE TAKES: the most behind first, as many as the fan-out's bodies hold (TICK-PACK: in instances
    -- AND in heroes; an instance is taken whole or waits for the next fire).
    select i.inst
      from inst i
     where i.k <= v_per * c_bodies
       and i.cum <= c_heroes * c_bodies
  ), due as (
    -- Locked; re-checked open and not ahead under the lock (READ COMMITTED
    -- re-evaluates these on a row another transaction moved).
    select h.id, h.instance_id as inst, h.user_id as uid, h.slot as sl, h.settled_to as st
      from public.hunt_sessions h
     where h.id in (select d.id from due0 d join pick p on p.inst = d.inst)
       and h.ended_at is null
       and h.settled_to <= now()
     for update skip locked
  ), sized as (
    -- TICK-PACK: the packing order (md5 of the instance, a pure function of the due set), each instance's heroes and the
    -- heroes before it.
    select d.inst, count(*)::int as n,
           (dense_rank() over (order by md5(d.inst::text), d.inst))::int as r,
           (sum(count(*)) over (order by md5(d.inst::text), d.inst))::int - count(*)::int as before,
            -- TICK-SPREAD: the heroes a body of THIS fire carries: hunt_body_spread while the fire's heroes then ride at most half
            -- its calls, more as more are due, never past hunt_body_heroes (the fire's ceiling above is unchanged).
            least(c_heroes, greatest(c_spread, ceil(sum(count(*)) over () / greatest(c_bodies / 2, 1))::int)) as per
      from due d
     group by d.inst
  ), packed as (
    -- THE PACKING: a pure function of the due set. Every member of an instance
    -- shares the instance's body: TICK-PACK, the later of its body by instances (v_per a body) and by heroes (TICK-SPREAD: `per` a
    -- body), so a body closes at whichever comes first. `inst_from`: the instance's clock, the
    -- body's order (most behind first: the edge's engine budget defers the tail, never
    -- the same instance every fire).
    select d.id, d.inst, d.uid, d.sl, d.st,
           min(d.st) over (partition by d.inst) as inst_from,
           greatest((z.r - 1) / v_per, z.before / z.per) as b
      from due d join sized z on z.inst = d.inst
  ), leased as (
    insert into public.hunt_tick_lease as t (session_id, holder, lease_until, settled_to)
    select p.id, v_prefix || ':h' || p.b, now() + v_lease, p.st from packed p
    on conflict (session_id) do update set holder = excluded.holder, lease_until = excluded.lease_until,
                                           settled_to = excluded.settled_to
    returning t.session_id
  )
  select p.uid, p.sl, p.id, p.b,
         (row_number() over (order by p.b, p.inst_from, md5(p.inst::text), p.inst, p.id))::int
    from packed p join leased x on x.session_id = p.id
   order by 5;
end $function$;

-- ── §3 SELF-CHECK — EXECUTED AND ROLLED BACK (CLAUDE.md §4) ─────────────────
--   k0  the dial's CHECK refuses 0 and 65
--   p1  six due fours: at 4 / 12 / 54 six bodies of one four; at 8 bodies (half is 4, 6 heroes each) four bodies; at 4 bodies (half is
--       2) two bodies of three fours; switched off (64) two bodies of three; every session once, every party whole
--   kg  no request or engine role packs
do $chk$
declare
  v_users uuid[] := '{}';
  v_insts uuid[] := '{}';
  v_hunt  text;
  v_rows  jsonb;
  v_sizes text;
  v_case  record;
  i       int;
begin
  begin
    begin
      update public.hr_tick_config set hunt_body_spread = 0 where id;
      raise exception 'k0: hunt_body_spread = 0 was accepted';
    exception when check_violation then null;
    end;
    begin
      update public.hr_tick_config set hunt_body_spread = 65 where id;
      raise exception 'k0: hunt_body_spread = 65 was accepted';
    exception when check_violation then null;
    end;

    update public.hr_hunt_config set enabled = true where id;
    update public.hr_tick_config set flush_seconds = 90, fold_windows = 1 where id;
    -- no other open session may be due during the check (a live database has hunters); rolled back. The lease's clock is cleared
    -- too: a lease whose hunt has moved past it is SPENT (2027-02-04-tick-span.sql), so its hunt was due again and rode the bodies below.
    insert into public.hunt_tick_lease (session_id, holder, lease_until)
    select h.id, 'selfcheck:other', now() + interval '1 hour' from public.hunt_sessions h where h.ended_at is null
    on conflict (session_id) do update set holder = excluded.holder, lease_until = excluded.lease_until, settled_to = null;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g order by g.hunt_id limit 1;
    if v_hunt is null then raise exception 'k-fixture: no hunting ground on this chain'; end if;
    for i in 1 .. 6 loop
      v_users := v_users || ('00000000-0000-4000-8000-00000137000' || i)::uuid;
      v_insts := v_insts || ('00000000-0000-4000-8000-00000137001' || i)::uuid;
    end loop;
    insert into auth.users (id) select unnest(v_users) on conflict do nothing;
    insert into public.player_state (user_id, slot) select u, s from unnest(v_users) u, generate_series(0, 3) s on conflict do nothing;
    delete from public.character_presence where user_id = any (v_users);
    insert into public.hunt_instances (id, hunt_id, kind) select x, v_hunt, 'party' from unnest(v_insts) x;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
    select v_users[k], s, v_hunt, now() - interval '30 minutes', now() - interval '25 minutes', now() - interval '20 minutes',
           now() - interval '20 minutes', v_insts[k]
      from generate_series(1, 6) k, generate_series(0, 3) s;

    for v_case in select * from (values (4, 54, '4,4,4,4,4,4'), (4, 8, '4,4,8,8'), (4, 4, '12,12'), (64, 54, '12,12')) c(spread, bodies, want) loop
      begin
        update public.hr_tick_config set hunt_body_max = 16, hunt_body_heroes = 12, hunt_bodies_max = v_case.bodies, hunt_body_spread = v_case.spread where id;
        select jsonb_agg(jsonb_build_object('s', r.session_id, 'b', r.body, 'u', r.user_id)) into v_rows
          from public.hr_hunt_roster_sharded('selfcheck:spread', 16, 30000) r where r.user_id = any (v_users);
        select string_agg(n::text, ',' order by n) into v_sizes from (select count(*) n from jsonb_array_elements(v_rows) e group by e->>'b') x;
        if v_sizes is distinct from v_case.want or (select count(distinct e->>'s') from jsonb_array_elements(v_rows) e) <> 24 then
          raise exception 'p1: at spread % and % bodies six fours rode bodies of % (want %)', v_case.spread, v_case.bodies, v_sizes, v_case.want; end if;
        if exists (select 1 from jsonb_array_elements(v_rows) e group by e->>'u' having count(distinct e->>'b') <> 1) then
          raise exception 'p1: a party rode more than one body'; end if;
        if exists (select 1 from jsonb_array_elements(v_rows) e where (e->>'b')::int >= v_case.bodies) then
          raise exception 'p1: a body number past hunt_bodies_max'; end if;
        raise exception 'TSP_SUB_OK';
      exception when others then
        if sqlerrm <> 'TSP_SUB_OK' then raise; end if;
      end;
    end loop;

    -- ── kg
    if has_function_privilege('anon', 'public.hr_hunt_roster_sharded(text,integer,integer)', 'execute')
       or has_function_privilege('authenticated', 'public.hr_hunt_roster_sharded(text,integer,integer)', 'execute')
       or has_function_privilege('service_role', 'public.hr_hunt_roster_sharded(text,integer,integer)', 'execute')
       or has_function_privilege('hr_engine', 'public.hr_hunt_roster_sharded(text,integer,integer)', 'execute') then
      raise exception 'kg: a request or engine role can execute the packer'; end if;
    raise exception 'TSP_OK';
  exception when others then
    if sqlerrm <> 'TSP_OK' then raise; end if;
  end;
end $chk$;
