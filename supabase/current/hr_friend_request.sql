-- supabase/current/hr_friend_request.sql: hr_friend_request AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_friend_request

CREATE OR REPLACE FUNCTION public.hr_friend_request(p_target text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_t uuid; v_n record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'social:write', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the request and in the answer
  select * into v_n from public.hr_social_named(v_uid, p_target);
  v_t := v_n.target_user;
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_t = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if public.hr_social_blocked(v_uid, v_t) or not public.hr_admitted(v_t) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  if public.hr_social_friends(v_uid, v_t) then return jsonb_build_object('ok', false, 'error', 'already_friends'); end if;
  if exists (select 1 from public.friend_requests where from_id = v_t and to_id = v_uid) then
    if (select count(*) from public.friend_links where user_lo = v_uid or user_hi = v_uid) >= 200 then
      return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
    delete from public.friend_requests where (from_id = v_t and to_id = v_uid) or (from_id = v_uid and to_id = v_t);
    insert into public.friend_links (user_lo, user_hi) values (least(v_uid, v_t), greatest(v_uid, v_t)) on conflict do nothing;
    return jsonb_build_object('ok', true, 'state', 'friends', 'person', public.hr_social_person_to(v_uid, v_t, v_n.hero_slot, v_n.named_only));
  end if;
  if (select count(*) from public.friend_requests where from_id = v_uid) >= 50 then
    return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  insert into public.friend_requests as q (from_id, to_id, hero_slot, named_only) values (v_uid, v_t, v_n.hero_slot, v_n.named_only)
    on conflict (from_id, to_id) do update set hero_slot = excluded.hero_slot, named_only = false where q.named_only and not excluded.named_only;
  return jsonb_build_object('ok', true, 'state', 'requested', 'person', public.hr_social_person_to(v_uid, v_t, v_n.hero_slot, v_n.named_only));
end $function$;
