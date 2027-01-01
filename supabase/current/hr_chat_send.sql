-- supabase/current/hr_chat_send.sql: hr_chat_send AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_chat_send

CREATE OR REPLACE FUNCTION public.hr_chat_send(p_slot integer, p_kind text, p_body text, p_idem uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_body text; v_fault text; v_channel text; v_pid uuid; v_aud uuid[]; v_ids uuid[];
  v_row public.chat_messages%rowtype; v_until timestamptz; v_clan uuid; v_rate int; v_gap int; v_last timestamptz;
begin
  -- SOCIAL-CLANS (1041-social-clans.sql): global | party | clan; no Local (GR-69); Global's slow mode (31-1). The rest is 2027-03-13's.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  -- ONE LINE A KEY: the line this press already made (its answer was lost) is the answer, before anything can refuse it
  v_ids := public.hr_chat_key_ids(v_uid, p_idem, p_kind, public.hr_chat_clean(p_body));
  select * into v_row from public.chat_messages m where m.id = any (v_ids) and m.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_chat_row(v_row), 'replayed', true); end if;
  -- GM-TOOLS (2027-03-13-gm-tools.sql): a mute says so; hr_chat_zgm_gate is the second lock.
  v_until := public.hr_chat_muted_until(v_uid);
  if v_until is not null then return jsonb_build_object('ok', false, 'error', 'muted', 'until', v_until); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  -- TRADE-CHAT (1639-trade-chat.sql): Trade is a public room as Global is; each room's slow mode reads that room alone.
  if p_kind is null or p_kind not in ('global', 'trade', 'party', 'clan') then return jsonb_build_object('ok', false, 'error', 'bad_channel'); end if;
  v_body := public.hr_chat_clean(p_body);
  v_fault := public.hr_chat_body_fault(v_body);
  if v_fault is not null then return jsonb_build_object('ok', false, 'error', v_fault); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'chat:burst', 5, interval '10 seconds') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_rate_ok(v_uid, 'chat:send', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_kind in ('global', 'trade') then
    v_channel := p_kind;
    -- CHAT-LEVEL (3010-chat-from-level-5.sql): the public rooms open when the account's highest hero reaches this Level.
    if public.hr_chat_level(v_uid) < public.hr_chat_open_level() then
      return jsonb_build_object('ok', false, 'error', 'chat_level', 'need', public.hr_chat_open_level(), 'level', public.hr_chat_level(v_uid)); end if;
    -- THE SLOW MODE: the room's lines in the last minute pick the step; an account inside its gap waits.
    select count(*)::int into v_rate from public.chat_messages m where m.channel = v_channel and m.created_at > now() - interval '1 minute';
    select s.gap_s into v_gap from public.hr_chat_slow_mode s where s.lines_per_min <= v_rate order by s.lines_per_min desc limit 1;
    if v_gap is not null then
      select max(m.created_at) into v_last from public.chat_messages m
       where m.channel = v_channel and m.created_at > now() - make_interval(secs => v_gap) and m.from_id = v_uid;
      if v_last is not null then
        return jsonb_build_object('ok', false, 'error', 'slow_mode',
          'wait_s', greatest(1, ceil(extract(epoch from (v_last + make_interval(secs => v_gap) - now()))))::int); end if;
    end if;
  elsif p_kind = 'clan' then
    select m.clan_id into v_clan from public.clan_members m where m.user_id = v_uid;
    if v_clan is null then return jsonb_build_object('ok', false, 'error', 'not_in_clan'); end if;
    v_channel := 'clan:' || v_clan::text;
  else
    v_pid := public.hr_hunt_party_of(v_uid, p_slot);
    if v_pid is null then return jsonb_build_object('ok', false, 'error', 'not_in_party'); end if;
    v_channel := 'party:' || v_pid::text;
    select array_agg(distinct m.user_id) into v_aud from public.hunt_party_members m where m.party_id = v_pid;
  end if;
  -- from_id and from_name are overwritten by hr_chat_name_authority from the session and profiles.
  -- (one press asked twice at once: the second waited on the first's budget row, so it reads that line here)
  select * into v_row from public.chat_messages m where m.id = any (v_ids) and m.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_chat_row(v_row), 'replayed', true); end if;
  insert into public.chat_messages (id, channel, from_id, from_name, body, from_slot, from_level, from_weapon, from_role, audience)
  values (coalesce(v_ids[1], gen_random_uuid()), v_channel, v_uid, 'Adventurer', v_body, p_slot,
          public.hr_level_of(v_uid, p_slot), public.hr_hunt_weapon_of(v_uid, p_slot),
          public.hr_chat_role_pick(v_uid, p_slot), v_aud)
  returning * into v_row;
  return jsonb_build_object('ok', true, 'line', public.hr_chat_row(v_row));
end $function$;
