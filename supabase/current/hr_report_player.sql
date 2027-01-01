-- supabase/current/hr_report_player.sql: hr_report_player AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_report_player

CREATE OR REPLACE FUNCTION public.hr_report_player(p_slot integer, p_target uuid, p_target_slot integer, p_reason text, p_line_kind text, p_line uuid, p_note text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_per_day constant int := 10;
  c_before  constant int := 4;
  c_after   constant int := 2;
  v_uid   uuid := auth.uid();
  v_note  text := public.hr_chat_clean(p_note);
  v_floor timestamptz;
  v_m     public.chat_messages%rowtype;
  v_w     public.chat_whispers%rowtype;
  v_slot  int := p_target_slot;
  v_ev    jsonb;
  v_n     int;
  c_none  constant jsonb := jsonb_build_object('ok', false, 'error', 'no_player');
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if p_reason is null or p_reason not in ('harassment', 'hate', 'threat', 'name', 'spam', 'cheating', 'other') then
    return jsonb_build_object('ok', false, 'error', 'bad_reason'); end if;
  if length(v_note) > 200 then return jsonb_build_object('ok', false, 'error', 'bad_note'); end if;
  if (p_line is null) <> (p_line_kind is null) or (p_line_kind is not null and p_line_kind not in ('chat', 'whisper')) then
    return jsonb_build_object('ok', false, 'error', 'bad_line'); end if;
  if not public.hr_rate_ok(v_uid, 'report', 6, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:report:' || v_uid::text, 0));
  -- The same press, or a line this account reported already: filed once, the same answer.
  if exists (select 1 from public.hr_player_reports r where r.reporter = v_uid and (r.idem = p_idem or (p_line is not null and r.line_id = p_line))) then
    return jsonb_build_object('ok', true); end if;
  select count(*) into v_n from public.hr_player_reports r where r.reporter = v_uid and r.at >= public.hr_utc_day_start(now());
  if v_n >= c_per_day then return jsonb_build_object('ok', false, 'error', 'day_limit', 'per_day', c_per_day); end if;

  -- WHO: another player's hero. Self, a Game Master account and no such hero answer the same.
  if p_target is null or p_target = v_uid or public.hr_gm_walled(p_target) then return c_none; end if;
  v_floor := public.hr_chat_history_floor();
  if p_line_kind = 'chat' then
    -- A line the reporter could read, written by the player it names: one answer for every other case.
    select m.* into v_m from public.chat_messages m
     where m.id = p_line and m.from_id = p_target and m.created_at >= v_floor
       and (m.channel in ('global', 'trade')   -- TRADE-CHAT (1639-trade-chat.sql)
            or (m.channel like 'party:%' and v_uid = any (m.audience))
            or (m.channel like 'clan:%' and exists (select 1 from public.clan_members cm where cm.user_id = v_uid and 'clan:' || cm.clan_id::text = m.channel)));
    if not found then return c_none; end if;
    v_slot := v_m.from_slot;
    if v_slot not between 0 and 5 then return c_none; end if;
    select jsonb_build_object('kind', 'chat', 'channel', split_part(v_m.channel, ':', 1), 'lines', coalesce(jsonb_agg(x.j order by x.created_at, x.id), '[]'::jsonb))
      into v_ev from (
        select c.created_at, c.id, jsonb_build_object('at', c.created_at, 'name', public.hr_character_name(c.from_id, c.from_slot::int), 'body', c.body,
                                                      'subject', c.from_id = p_target, 'reported', c.id = p_line) as j
          from ((select * from public.chat_messages b where b.channel = v_m.channel and b.created_at >= v_floor and b.from_id is not null
                    and (b.channel not like 'party:%' or v_uid = any (b.audience)) and (b.created_at, b.id) < (v_m.created_at, v_m.id)
                  order by b.created_at desc, b.id desc limit c_before)
                union all (select v_m.*)
                union all (select * from public.chat_messages a where a.channel = v_m.channel and a.from_id is not null
                    and (a.channel not like 'party:%' or v_uid = any (a.audience)) and (a.created_at, a.id) > (v_m.created_at, v_m.id)
                  order by a.created_at, a.id limit c_after)) c) x;
  elsif p_line_kind = 'whisper' then
    v_floor := public.hr_whisper_history_floor();   -- PRIVATE-KEPT (1797-private-messages-kept.sql)
    -- A whisper the player it names sent TO the reporter.
    select w.* into v_w from public.chat_whispers w where w.id = p_line and w.from_id = p_target and w.to_id = v_uid and w.created_at >= v_floor;
    if not found then return c_none; end if;
    v_slot := v_w.from_slot;
    if v_slot not between 0 and 5 then return c_none; end if;
    select jsonb_build_object('kind', 'whisper', 'lines', coalesce(jsonb_agg(x.j order by x.created_at, x.id), '[]'::jsonb))
      into v_ev from (
        select c.created_at, c.id, jsonb_build_object('at', c.created_at, 'name', public.hr_character_name(c.from_id, c.from_slot::int), 'body', c.body,
                                                      'subject', c.from_id = p_target, 'reported', c.id = p_line) as j
          from ((select * from public.chat_whispers b where b.created_at >= v_floor
                    and ((b.from_id = v_uid and b.to_id = p_target) or (b.from_id = p_target and b.to_id = v_uid))
                    and (b.created_at, b.id) < (v_w.created_at, v_w.id)
                  order by b.created_at desc, b.id desc limit c_before)
                union all (select v_w.*)
                union all (select * from public.chat_whispers a
                    where ((a.from_id = v_uid and a.to_id = p_target) or (a.from_id = p_target and a.to_id = v_uid))
                      and (a.created_at, a.id) > (v_w.created_at, v_w.id)
                  order by a.created_at, a.id limit c_after)) c) x;
  else
    -- No line (the player menu on a name in town, a list or a party): the hero as other players see it now.
    if v_slot is not null and (v_slot < 0 or v_slot > 5) then return c_none; end if;
    if not exists (select 1 from public.player_state ps where ps.user_id = p_target and (v_slot is null or ps.slot = v_slot)) then return c_none; end if;
    v_ev := jsonb_build_object('kind', 'player');
  end if;
  v_ev := v_ev || jsonb_build_object('name', case when v_slot is null then public.hr_social_name(p_target) else public.hr_character_name(p_target, v_slot) end);

  insert into public.hr_player_reports (reporter, reporter_slot, target_user, target_slot, reason, note, line_kind, line_id, evidence, idem)
  values (v_uid, p_slot, p_target, v_slot, p_reason, nullif(v_note, ''), p_line_kind, p_line, v_ev, p_idem);
  -- A person hears of it: one row an hour at most, no name, no chat text.
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
  values ('report', 'player-report:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
          'A player report is waiting in the Game Master window.', '{}'::jsonb)
  on conflict (ref) do nothing;
  return jsonb_build_object('ok', true);
end $function$;
