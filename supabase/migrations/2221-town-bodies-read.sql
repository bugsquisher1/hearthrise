-- 2221-town-bodies-read.sql (claude/project-thread-on6529, 2026-12-24): THE TOWN'S BODIES ARE READ ON A PLAN THAT IS KEPT
--
-- STATUS: supabase/migration-notes/2221-town-bodies-read.sql.json. ORDER: this name's sequence, after 2220. One transaction, no begin/commit; ends with
--   its self-check.
--
-- WHY. Every town read, publish and placement asks hr_town_bodies_at where bodies stand: once for the reader's own hero, once for its whole town.
--   PostgreSQL 17 planned that six-table SQL body again on every call. 2220's way (the text verbatim in plpgsql) does not help it: one text served the
--   one hero and the whole town, so the planner found a plan drawn for the call's own values cheaper each time and drew it again.
-- THE CONTRACT.
--   hr_town_bodies_at(map, inst, since, user, slot)   the same name, arguments, columns, volatility, rights and rows. The bodies are picked first, by one
--     of two plain reads (the one hero, or the town's standing bodies and those released since the cursor, each on its own index), and the rest is
--     looked up for exactly those. The function plans for no particular values (plan_cache_mode, its own setting), so its plans are kept.
-- CONCURRENCY / IDEMPOTENCY. Reads only, one snapshot (STABLE), as before. A second apply finds its own image, to the byte; a later file's is refused.
-- WHAT A PLAYER SEES. The same town, sooner.   MONEY SURFACE: none.   SECURITY SURFACE: none added (still no browser role may call it).
-- COST. A town read and a placement: the note has the measure.
-- UNDO. Restate 1358-job-walk.sql's body as it stood.
-- GUARDS: tests/town-stands.mjs (TS-8 holds the two images to one answer), this self-check.

do $$
declare v_md5 text;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5
    from pg_proc p where p.oid = to_regprocedure('public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)');
  if v_md5 is null then raise exception '2221 PRECONDITION: hr_town_bodies_at is missing'; end if;
  if v_md5 not in ('9c0bfe2355b5f038456d5cc04ea07b84', '285ac1f6c7c594bf91bb35da0143675b') then
    raise exception '2221 PIN: hr_town_bodies_at is neither the image this was written over nor its own (%) - another file moved it; re-derive', v_md5; end if;
end $$;

create or replace function public.hr_town_bodies_at(p_map text, p_inst int, p_since timestamptz, p_user uuid default null, p_slot int default null)
returns table(user_id uuid, slot int, station_id text, stand_no int, why text, since timestamptz, x int, y int, gx int, gy int, dir text, sx int, sy int,
              held boolean, kind text, quiet boolean, seen timestamptz, changed timestamptz, seen_until timestamptz)
language plpgsql stable set search_path to 'public', 'pg_catalog' set plan_cache_mode to 'force_generic_plan' as $function$
-- TOWN-BODIES-READ (2221-town-bodies-read.sql): the bodies first, then what is looked up for each, on plans kept for the backend.
#variable_conflict use_column
declare v_bodies public.town_bodies[];
begin
  if p_user is not null then
    select array_agg(t) into v_bodies from public.town_bodies t where t.user_id = p_user and t.slot = p_slot;
  else
    -- two reads, not one `or`: each has its own partial index, and a released body's row stays for as long as its hero does
    select array_agg(q.t) into v_bodies from (
      select t from public.town_bodies t where t.map_id = p_map and t.inst = p_inst and t.station_id is not null
      union all
      select t from public.town_bodies t where t.map_id = p_map and t.inst = p_inst and t.station_id is null and t.changed_at > p_since) q;
  end if;
  return query
  select b.user_id, b.slot::int, b.station_id, b.stand_no::int, b.why, b.since,
         (case when q.steered then tp.x when q.walking then b.from_x else s.x end)::int,
         (case when q.steered then tp.y when q.walking then b.from_y else s.y end)::int,
         (case when q.steered then tp.gx else s.x end)::int,
         (case when q.steered then tp.gy else s.y end)::int,
         case when q.steered then tp.dir else s.dir end,
         s.x::int, s.y::int,
         b.station_id is not null and s.x is not null,
         -- JOB-WALK (1358-job-walk.sql): an open job is this hero's town work
         case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end, coalesce(ps.presence_quiet, false),
         q.seen,
         greatest(b.changed_at, case when q.steered then tp.moved_at end),
         q.seen + interval '30 seconds'
    from unnest(v_bodies) b
    left join public.hr_town_stands s on s.map_id = b.map_id and s.station_id = b.station_id and s.stand_no = b.stand_no
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.trade_jobs j on j.user_id = b.user_id and j.slot = b.slot and j.settled_at is null
    cross join lateral (select
        -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold (away_until) counts as a stamp 30 s before it
        greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds') as seen,
        (tp.user_id is not null and tp.map_id = b.map_id
         and greatest(tp.at, ts.away_until - interval '30 seconds') > now() - interval '30 seconds'
         and tp.moved_at is not null and tp.moved_at > b.since) as steered,
        (b.from_x is not null and s.x is not null
         and now() < b.since + make_interval(secs => sqrt(power(s.x - b.from_x, 2) + power(s.y - b.from_y, 2)) / 3.2 + 1)) as walking) q;
end $function$;

-- ── SELF-CHECK ──────────────────────────────────────────────────────────
do $check$
declare r record; v_n int; f text := 'public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)';
begin
  if not exists (select 1 from pg_proc p join pg_language l on l.oid = p.prolang
                  where p.oid = f::regprocedure and l.lanname = 'plpgsql' and p.provolatile = 's' and not p.prosecdef and p.proretset
                    and p.proconfig @> array['plan_cache_mode=force_generic_plan']) then
    raise exception '2221: hr_town_bodies_at is not the kept-plan read'; end if;
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = f::regprocedure) <> '285ac1f6c7c594bf91bb35da0143675b' then
    raise exception '2221: hr_town_bodies_at is not the image this file pins as its own'; end if;
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated') loop
    if has_function_privilege(r.rolname, f, 'execute') then raise exception '2221: % may call %', r.rolname, f; end if; end loop;
  -- the image before (1358-job-walk.sql's, verbatim). Every town there is, whole and since three cursors, and every hero with a body: the same rows as the image before
  execute $pre$create or replace function pg_temp.hr_town_bodies_before(p_map text, p_inst int, p_since timestamptz, p_user uuid, p_slot int)
 returns table(user_id uuid, slot int, station_id text, stand_no int, why text, since timestamptz, x int, y int, gx int, gy int, dir text, sx int, sy int,
               held boolean, kind text, quiet boolean, seen timestamptz, changed timestamptz, seen_until timestamptz)
 language sql stable set search_path = public, pg_catalog as $sqlpre$
  select b.user_id, b.slot::int, b.station_id, b.stand_no::int, b.why, b.since,
         (case when q.steered then tp.x when q.walking then b.from_x else s.x end)::int,
         (case when q.steered then tp.y when q.walking then b.from_y else s.y end)::int,
         (case when q.steered then tp.gx else s.x end)::int,
         (case when q.steered then tp.gy else s.y end)::int,
         case when q.steered then tp.dir else s.dir end,
         s.x::int, s.y::int,
         b.station_id is not null and s.x is not null,
         -- JOB-WALK (1358-job-walk.sql): an open job is this hero's town work
         case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end, coalesce(ps.presence_quiet, false),
         q.seen,
         greatest(b.changed_at, case when q.steered then tp.moved_at end),
         q.seen + interval '30 seconds'
    from (select t.* from public.town_bodies t
           where p_user is null and t.map_id = p_map and t.inst = p_inst and t.station_id is not null
          union all
          select t.* from public.town_bodies t
           where p_user is null and p_since is not null and t.map_id = p_map and t.inst = p_inst
             and t.station_id is null and t.changed_at > p_since
          union all
          select t.* from public.town_bodies t
           where p_user is not null and t.user_id = p_user and t.slot = p_slot) b
    left join public.hr_town_stands s on s.map_id = b.map_id and s.station_id = b.station_id and s.stand_no = b.stand_no
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.trade_jobs j on j.user_id = b.user_id and j.slot = b.slot and j.settled_at is null
    cross join lateral (select
        -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold (away_until) counts as a stamp 30 s before it
        greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds') as seen,
        (tp.user_id is not null and tp.map_id = b.map_id
         and greatest(tp.at, ts.away_until - interval '30 seconds') > now() - interval '30 seconds'
         and tp.moved_at is not null and tp.moved_at > b.since) as steered,
        (b.from_x is not null and s.x is not null
         and now() < b.since + make_interval(secs => sqrt(power(s.x - b.from_x, 2) + power(s.y - b.from_y, 2)) / 3.2 + 1)) as walking) q
$sqlpre$$pre$;
  execute $q$
    select count(*)::int from (
      select t.map_id, t.inst, c.since from (select distinct map_id, inst from public.town_bodies union select 'nope', 1) t
       cross join (values (null::timestamptz), (now() - interval '10 seconds'), (now() - interval '1 day'), ('-infinity'::timestamptz)) c(since)) a
     where (select coalesce(array_agg(x::text order by x::text), '{}') from public.hr_town_bodies_at(a.map_id, a.inst, a.since) x)
        is distinct from (select coalesce(array_agg(x::text order by x::text), '{}') from pg_temp.hr_town_bodies_before(a.map_id, a.inst, a.since, null, null) x) $q$ into v_n;
  if v_n <> 0 then raise exception '2221: % town reads answer differently', v_n; end if;
  execute $q$
    select count(*)::int from (select user_id, slot::int, map_id, inst from public.town_bodies union all select '00000000-0000-0000-0000-000000000000'::uuid, 0, 'nope', 1) a(u, s, m, i)
     where (select array_agg(x::text) from public.hr_town_bodies_at(a.m, a.i, null, a.u, a.s) x)
        is distinct from (select array_agg(x::text) from pg_temp.hr_town_bodies_before(a.m, a.i, null, a.u, a.s) x) $q$ into v_n;
  if v_n <> 0 then raise exception '2221: % heroes stand elsewhere', v_n; end if;
  drop function pg_temp.hr_town_bodies_before(text, int, timestamptz, uuid, int);
  raise notice '2221 town-bodies-read: the same bodies on a kept plan';
end $check$;
