-- supabase/current/hr_town_bodies_at.sql: hr_town_bodies_at AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_bodies_at

CREATE OR REPLACE FUNCTION public.hr_town_bodies_at(p_map text, p_inst integer, p_since timestamp with time zone, p_user uuid DEFAULT NULL::uuid, p_slot integer DEFAULT NULL::integer)
 RETURNS TABLE(user_id uuid, slot integer, station_id text, stand_no integer, why text, since timestamp with time zone, x integer, y integer, gx integer, gy integer, dir text, sx integer, sy integer, held boolean, kind text, quiet boolean, seen timestamp with time zone, changed timestamp with time zone, seen_until timestamp with time zone)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
 SET plan_cache_mode TO 'force_generic_plan'
AS $function$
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
         case when ps.active_kind = 'idle' and j.id is not null then 'trade' when ps.active_kind = 'combat' and ps.active_id is not null and not public.hr_hunt_away(ps.active_id) then 'training' else ps.active_kind end /* YARD-BODY (3226-training-in-its-yard.sql) */, coalesce(ps.presence_quiet, false),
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
