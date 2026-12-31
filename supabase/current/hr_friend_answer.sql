-- supabase/current/hr_friend_answer.sql: hr_friend_answer AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_friend_answer

CREATE OR REPLACE FUNCTION public.hr_friend_answer(p_target text, p_accept boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_t uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_accept is null then return jsonb_build_object('ok', false, 'error', 'bad_intent'); end if;
  if not public.hr_rate_ok(v_uid, 'social:write', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_t := public.hr_social_resolve(p_target);
  if v_t is null or not exists (select 1 from public.friend_requests where from_id = v_t and to_id = v_uid) then
    return jsonb_build_object('ok', false, 'error', 'no_request'); end if;
  -- FRIEND-KEPT (2160-friend-request-kept.sql): a full list refuses before the request goes, so it can be accepted once there is room
  if p_accept and (select count(*) from public.friend_links where user_lo = v_uid or user_hi = v_uid) >= 200 then
    return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  delete from public.friend_requests where (from_id = v_t and to_id = v_uid) or (from_id = v_uid and to_id = v_t);
  if p_accept then
    if public.hr_social_blocked(v_uid, v_t) then return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
    insert into public.friend_links (user_lo, user_hi) values (least(v_uid, v_t), greatest(v_uid, v_t)) on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'state', case when p_accept then 'friends' else 'declined' end,
                            'person', public.hr_social_person(v_t));
end $function$;
