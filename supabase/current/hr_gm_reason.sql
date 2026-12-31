-- supabase/current/hr_gm_reason.sql: hr_gm_reason AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_gm_reason

CREATE OR REPLACE FUNCTION public.hr_gm_reason(p_reason text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  -- TEXT-COST (2121-text-cost.sql): cleaned once (`offset 0` keeps the planner from writing the call out twice)
  select case when length(r.v) between 3 and 200 then r.v end from (select public.hr_chat_clean(p_reason) as v offset 0) r
$function$;
