-- supabase/current/hr_friend_remove.sql: hr_friend_remove AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_friend_remove

CREATE OR REPLACE FUNCTION public.hr_friend_remove(p_target text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_t uuid;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'social:write', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_t := public.hr_social_resolve(p_target);
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  delete from public.friend_links where user_lo = least(v_uid, v_t) and user_hi = greatest(v_uid, v_t);
  delete from public.friend_requests where (from_id = v_t and to_id = v_uid) or (from_id = v_uid and to_id = v_t);
  return jsonb_build_object('ok', true, 'state', 'none', 'person', (select public.hr_social_person_to(v_uid, v_t, n.hero_slot, n.named_only) from public.hr_social_named(v_uid, p_target) n));
end $function$;
