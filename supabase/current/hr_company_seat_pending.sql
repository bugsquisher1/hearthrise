-- supabase/current/hr_company_seat_pending.sql: hr_company_seat_pending AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_company_seat_pending

CREATE OR REPLACE FUNCTION public.hr_company_seat_pending(p_uid uuid, p_slot integer)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_with int; v_target uuid; v_own uuid; v_max int;
begin
  select hp.party_with into v_with from public.hero_plans hp where hp.user_id = p_uid and hp.slot = p_slot;
  if v_with is null then return null; end if;
  if not exists (select 1 from public.player_state where user_id = p_uid and slot = v_with) then
    update public.hero_plans set party_with = null, updated_at = now() where user_id = p_uid and slot = p_slot;
    return null;
  end if;
  if exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = p_slot and h.ended_at is null) then return 'waits'; end if;
  v_target := public.hr_hunt_party_of(p_uid, v_with);
  v_own := public.hr_hunt_party_of(p_uid, p_slot);
  if v_target is not null and v_target = v_own then
    update public.hero_plans set party_with = null, updated_at = now() where user_id = p_uid and slot = p_slot;
    return 'seated';
  end if;
  -- FRIEND-SEAT (2161-friend-seat-kept.sql): seated with another account's hero since the plan was made: that seat is the newer choice, and the plan goes
  if v_own is not null then
    perform 1 from public.hunt_parties where id = v_own for update;
    if exists (select 1 from public.hunt_party_members m where m.party_id = v_own and m.user_id <> p_uid) then
      update public.hero_plans set party_with = null, updated_at = now() where user_id = p_uid and slot = p_slot;
      return 'kept';
    end if;
  end if;
  if v_target is null then
    if exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = v_with and h.ended_at is null) then return 'waits'; end if;
    v_target := public.hr_party_open(p_uid, v_with);
  end if;
  select max_size into v_max from public.hunt_parties where id = v_target;
  if (select count(*) from public.hunt_party_members m where m.party_id = v_target) >= v_max then return 'full'; end if;
  if v_own is not null then perform public.hr_party_drop(v_own, p_uid, p_slot); end if;
  perform public.hr_party_seat_into(v_target, p_uid, p_slot);
  update public.hero_plans set party_with = null, updated_at = now() where user_id = p_uid and slot = p_slot;
  return 'seated';
end $function$;
