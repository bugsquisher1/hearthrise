-- supabase/current/hr_hunt_accrue_fence.sql: hr_hunt_accrue_fence AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_accrue_fence

CREATE OR REPLACE FUNCTION public.hr_hunt_accrue_fence()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_s uuid; v_g text := coalesce(current_setting('hr.hunt_session', true), '');
begin
  if new.folded is not null then return new; end if;   -- HOURLY-JOURNAL (1047): an hour row is the fold's, never a settle
  select h.id into v_s from public.hunt_sessions h
   where h.user_id = new.user_id and h.slot = new.slot and h.ended_at is null;
  if v_s is not null and v_g <> v_s::text then
    perform public.hr_reject('hunt_open', jsonb_build_object('session', v_s));
  end if;
  return new;
end $function$;
