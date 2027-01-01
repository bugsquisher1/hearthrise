-- supabase/current/hr_level_from_xp.sql: hr_level_from_xp AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_level_from_xp

CREATE OR REPLACE FUNCTION public.hr_level_from_xp(p_xp bigint)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
-- PLAN-CACHE (2027-02-10-settle-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select coalesce((select level from public.hr_xp_table
                    where xp <= greatest(0, coalesce(p_xp, 0)) order by xp desc, level desc limit 1), 1)
  ) as hr_q(v) limit 1);
end
$function$;
