-- supabase/current/hr_setup_gear_follow.sql: hr_setup_gear_follow AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_setup_gear_follow

CREATE OR REPLACE FUNCTION public.hr_setup_gear_follow()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- SETUP-KEEPS (1794-setup-keeps-gear.sql): a hunt opened or ended: the setup its hero wears keeps up with what it hunts in. An end runs after
  -- hr_hunt_carry_land (a BEFORE trigger), so a piece that landed on the way out is counted. No equip in town writes a setup.
  -- IN-TOWN (2730-training-in-town.sql): a training hero changes gear as one in town does, and no equip in town writes a setup
  if not public.hr_hunt_away(new.hunt_id) then return null; end if;
  perform public.hr_setup_gear_write(new.user_id, new.slot);
  return null;
end $function$;
