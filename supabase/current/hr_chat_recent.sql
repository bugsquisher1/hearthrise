-- supabase/current/hr_chat_recent.sql: hr_chat_recent AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_chat_recent

CREATE OR REPLACE FUNCTION public.hr_chat_recent(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- CHAT-STREAM-SAFE (2026-11-19): lines at or after hr_chat_history_floor(), every body masked.
declare v_uid uuid := auth.uid(); v_pid uuid; v_party text; v_clan text; v_floor timestamptz;
begin
  -- SOCIAL-CLANS (1041-social-clans.sql): Global, the party, the account's clan (current members only) and System. No zone.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'chat:read', 30, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  v_party := case when v_pid is null then null else 'party:' || v_pid::text end;
  v_clan := (select 'clan:' || m.clan_id::text from public.clan_members m where m.user_id = v_uid);
  v_floor := public.hr_chat_history_floor();
  return jsonb_build_object('ok', true, 'party', v_party, 'clan', v_clan, 'trade', 'trade', 'lines', coalesce((
    select jsonb_agg(public.hr_chat_row(x) || jsonb_build_object('body', public.hr_chat_mask(x.body))
                     order by x.created_at, x.id) from (
      (select * from public.chat_messages m where m.channel = 'global' and m.created_at >= v_floor
        order by m.created_at desc limit 50)
      -- TRADE-CHAT (1639-trade-chat.sql)
      union all (select * from public.chat_messages m where m.channel = 'trade' and m.created_at >= v_floor
        order by m.created_at desc limit 50)
      union all (select * from public.chat_messages m where v_party is not null and m.channel = v_party
                   and v_uid = any (m.audience) and m.created_at >= v_floor order by m.created_at desc limit 50)
      union all (select * from public.chat_messages m where v_clan is not null and m.channel = v_clan
                   and m.created_at >= v_floor order by m.created_at desc limit 50)
      union all (select * from public.chat_messages m where m.channel = 'system' and m.created_at >= v_floor
        order by m.created_at desc limit 20)
    ) x
    where not exists (select 1 from public.chat_blocks b where b.blocker_id = v_uid and b.blocked_id = x.from_id)), '[]'::jsonb));
end $function$;
