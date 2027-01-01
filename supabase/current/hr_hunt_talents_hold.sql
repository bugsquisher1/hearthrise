-- supabase/current/hr_hunt_talents_hold.sql: hr_hunt_talents_hold AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_talents_hold

CREATE OR REPLACE FUNCTION public.hr_hunt_talents_hold(p_user uuid, p_slot integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_s public.hunt_sessions%rowtype;
begin
  -- TALENTS-IN-HUNT (1366-talents-in-hunt.sql): before a talent press writes, under the hero's lock: what an open hunt plays is held. Nothing in town.
  select * into v_s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  -- CELLAR-TALENT-AT-ONCE (3022): the first hunt waits at a door for the first Talent
  if found and v_s.hunt_id = 'mill_cellar' then return; end if;
  if found then perform public.hr_hunt_setup_hold_put(v_s, public.hr_hunt_seed_horizon(v_s.id)); end if;
end $function$;
