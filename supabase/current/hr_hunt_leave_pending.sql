-- supabase/current/hr_hunt_leave_pending.sql: hr_hunt_leave_pending AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_leave_pending

CREATE OR REPLACE FUNCTION public.hr_hunt_leave_pending(p_user uuid, p_slot integer)
 RETURNS hunt_sessions
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_s public.hunt_sessions%rowtype;
begin
  v_s := public.hr_hunt_lock(p_user, p_slot);
  if v_s.id is null then return v_s; end if;
  -- ALWAYS PENDING: never at once. LEAVE-ONE-HERO (1191-leave-one-hero.sql; Tyler 2026-12-08): the settle walks to leave_at,
  -- the press plus the exit window (hr_hunt_close_at), so a death inside it still lands: the hunt ends `left` after it, or `died`
  -- at it. A TRAINING SESSION closes at the press (2027-05-20-yard-stop.sql): nobody dies at the yard.
  if v_s.leave_at is null and v_s.change_at is null then
    update public.hunt_sessions set leave_at = public.hr_hunt_close_at(v_s.id), version = version + 1 where id = v_s.id;
  end if;
  return v_s;
end $function$;
