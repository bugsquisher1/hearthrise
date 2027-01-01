-- supabase/current/hr_carry_on_friend_stays.sql: hr_carry_on_friend_stays AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_carry_on_friend_stays

CREATE OR REPLACE FUNCTION public.hr_carry_on_friend_stays(p_uid uuid, p_party uuid, p_user uuid, p_slot integer, p_joined timestamp with time zone, p_hunt text, p_risk text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  -- CARRY-FRIENDS (1588-carry-on-with-friends.sql)
  select case
    when public.hr_social_blocked(p_uid, p_user) then 'stays'
    when exists (select 1 from (select h.end_reason, h.ended_at, h.removed_by_user from public.hunt_sessions h
                                 where h.user_id = p_user and h.slot = p_slot and h.instance_id = p_party order by h.entered_at desc, h.id limit 1) x
                  where x.end_reason in ('left', 'changed') and x.removed_by_user is null and x.ended_at >= p_joined) then 'stays'
    when exists (select 1 from public.hr_danger_stances s where s.risk = p_risk and not s.break_off)
     and (not exists (select 1 from public.hr_danger_stances s where s.risk = public.hr_hero_risk_for(p_user, p_slot, p_hunt) and not s.break_off)
          -- OWN-PRESS (2130-party-start-rules.sql): a death on another player's press waits for its own player's, a hunt nobody dies in since or not
          or public.hr_own_press_due(p_user, p_slot, p_joined) is not null
          or (select h.end_reason from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot order by h.entered_at desc, h.id limit 1) = 'died')
      then 'bold_own' end
$function$;
