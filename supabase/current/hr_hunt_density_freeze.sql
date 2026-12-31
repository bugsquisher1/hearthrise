-- supabase/current/hr_hunt_density_freeze.sql: hr_hunt_density_freeze AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_density_freeze

CREATE OR REPLACE FUNCTION public.hr_hunt_density_freeze()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- RETIRE-TIER-CHAIN (1072-retire-tier-chain.sql): the instance's first session freezes the pull it opens with, 0: the ground as built (no
  -- tier picks one; on the Danger scale the step sets the pull, hr_danger_freeze). Nothing writes it again.
  if not exists (select 1 from public.hunt_instances where id = new.instance_id and density is null) then return null; end if;
  update public.hunt_instances i set density = 0 where i.id = new.instance_id and i.density is null;
  return null;
end $function$;
