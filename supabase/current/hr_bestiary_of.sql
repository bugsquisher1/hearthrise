-- supabase/current/hr_bestiary_of.sql: hr_bestiary_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_bestiary_of

CREATE OR REPLACE FUNCTION public.hr_bestiary_of(p_user uuid, p_slot integer)
 RETURNS TABLE(monster_id text, kills bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- PLAN-CACHE (2027-02-11-settle-plan-cache-2.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return query

  select substring(pp.key from 17) as monster_id,
         pp.value                  as kills
    from public.player_progress pp
   where pp.user_id    = p_user
     and pp.slot       = coalesce(p_slot, 0)
     and pp.kind       = 'stat'
     and pp.period_key = ''
     and pp.value      > 0
     and pp.key like 'ev:kill_monster:%'
     and pp.key not like '%\_called' -- CALL-OUT (2027-03-12-boss-call.sql): a called boss is no Bestiary entry
  ;
end
$function$;
