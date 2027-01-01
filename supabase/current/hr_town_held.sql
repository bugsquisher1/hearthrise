-- supabase/current/hr_town_held.sql: hr_town_held AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_held

CREATE OR REPLACE FUNCTION public.hr_town_held(p_map text)
 RETURNS TABLE(user_id uuid, slot integer, inst integer, live boolean)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return query

  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select b.user_id, b.slot::int, b.inst::int,
         -- JOB-WALK (1358-job-walk.sql): an open job holds its stand
         public.hr_town_live_of(case when ps.active_kind = 'idle' and j.id is not null then 'trade' when ps.active_kind = 'combat' and ps.active_id is not null and not public.hr_hunt_away(ps.active_id) then 'training' else ps.active_kind end /* YARD-BODY (3226-training-in-its-yard.sql) */, greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds'),
           exists (select 1 from public.hunt_sessions h where h.user_id = b.user_id and h.slot = b.slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */))
    from public.town_bodies b
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.trade_jobs j on j.user_id = b.user_id and j.slot = b.slot and j.settled_at is null
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
   where b.map_id = p_map and b.station_id is not null
  ;
end
$function$;
