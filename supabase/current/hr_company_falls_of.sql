-- supabase/current/hr_company_falls_of.sql: hr_company_falls_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_company_falls_of

CREATE OR REPLACE FUNCTION public.hr_company_falls_of(p_uid uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- plpgsql, not sql: PostgreSQL 17 plans a SET-clause SQL body again on every call, and the `company` section reads this one every
  -- envelope (tests/settle-budget.mjs SB-3). One row always (an aggregate), so the answer is the SQL body's.
  return (select case when bool_and(coalesce(ps.party_leave_together, true)) then 'all_home'
                      when not bool_or(coalesce(ps.party_leave_together, true)) then 'hunt_on' else 'mixed' end
            from public.player_state ps where ps.user_id = p_uid);
end $function$;
