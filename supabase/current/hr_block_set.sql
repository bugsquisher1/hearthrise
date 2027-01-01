-- supabase/current/hr_block_set.sql: hr_block_set AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_block_set

CREATE OR REPLACE FUNCTION public.hr_block_set(p_target text, p_on boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_t uuid; v_n record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_on is null then return jsonb_build_object('ok', false, 'error', 'bad_intent'); end if;
  if not public.hr_rate_ok(v_uid, 'social:write', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the block and in the answer
  select * into v_n from public.hr_social_named(v_uid, p_target);
  v_t := v_n.target_user;
  if v_t is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_t = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if p_on then
    if (select count(*) from public.chat_blocks where blocker_id = v_uid) >= 500 then
      return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
    insert into public.chat_blocks as b (blocker_id, blocked_id, hero_slot, named_only) values (v_uid, v_t, v_n.hero_slot, v_n.named_only)
      on conflict (blocker_id, blocked_id) do update set hero_slot = excluded.hero_slot, named_only = false where b.named_only and not excluded.named_only;
    delete from public.friend_links where user_lo = least(v_uid, v_t) and user_hi = greatest(v_uid, v_t);
    delete from public.friend_requests where (from_id = v_uid and to_id = v_t) or (from_id = v_t and to_id = v_uid);
  else
    delete from public.chat_blocks where blocker_id = v_uid and blocked_id = v_t;
  end if;
  return jsonb_build_object('ok', true, 'blocked', p_on, 'person', public.hr_social_person_to(v_uid, v_t, v_n.hero_slot, v_n.named_only));
end $function$;
