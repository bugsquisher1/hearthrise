-- supabase/current/hr_town_doing.sql: hr_town_doing AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_doing

CREATE OR REPLACE FUNCTION public.hr_town_doing(p_user uuid, p_slot integer)
 RETURNS TABLE(kind text, id text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return query

  select case when ps.active_kind = 'idle' and j.id is not null then 'trade' when ps.active_kind = 'combat' and ps.active_id is not null and not public.hr_hunt_away(ps.active_id) then 'training' else ps.active_kind end /* YARD-BODY (3226-training-in-its-yard.sql) */,
         case when ps.active_kind = 'idle' and j.id is not null then j.trade else ps.active_id end
    from public.player_state ps
    left join public.trade_jobs j on j.user_id = ps.user_id and j.slot = ps.slot and j.settled_at is null
   where ps.user_id = p_user and ps.slot = p_slot
  ;
end
$function$;
