-- supabase/current/hr_whisper_send.sql: hr_whisper_send AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_whisper_send

CREATE OR REPLACE FUNCTION public.hr_whisper_send(p_slot integer, p_target text, p_body text, p_idem uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_to uuid; v_to_slot int; v_body text; v_fault text; v_row public.chat_whispers%rowtype; v_until timestamptz;
  v_ids uuid[]; v_named boolean;
begin
  -- SOCIAL-PASS: the 2026-10-27 body; the line is stamped with the sending hero and the hero the target names.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  -- WHISPER-KEY (1122-whisper-key.sql): ONE LINE A KEY. The line this press already made (its answer was lost) is the answer, before
  -- anything can refuse it: its id is this key, this account, this recipient and these words (hr_chat_key_ids, 1041-social-clans.sql).
  v_ids := public.hr_chat_key_ids(v_uid, p_idem, lower(btrim(coalesce(p_target, ''))), public.hr_chat_clean(p_body));
  select * into v_row from public.chat_whispers w where w.id = any (v_ids) and w.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row_to(v_uid, v_row), 'replayed', true); end if;
  -- GM-TOOLS (2027-03-13-gm-tools.sql): a mute says so; hr_whisper_zgm_gate is the second lock. The Game Master reads as unavailable.
  v_until := public.hr_chat_muted_until(v_uid);
  if v_until is not null then return jsonb_build_object('ok', false, 'error', 'muted', 'until', v_until); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  v_body := public.hr_chat_clean(p_body);
  v_fault := public.hr_chat_body_fault(v_body);
  if v_fault is not null then return jsonb_build_object('ok', false, 'error', v_fault); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'whisper:burst', 5, interval '10 seconds') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_rate_ok(v_uid, 'whisper:send', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- WHO-IS-SHOWN (2124-who-is-shown.sql): the hero this target names, kept on the line and in the answer
  select t.target_user, t.hero_slot, t.named_only into v_to, v_to_slot, v_named from public.hr_social_named(v_uid, p_target) t;
  if v_to is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_to = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if public.hr_social_blocked(v_uid, v_to) or not public.hr_admitted(v_to) or public.hr_gm_walled(v_to) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  -- (one press asked twice at once: the second waited on the first's budget row, so it reads that line here)
  select * into v_row from public.chat_whispers w where w.id = any (v_ids) and w.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row_to(v_uid, v_row), 'replayed', true); end if;
  -- WHISPERS-CLOSED (1683-whispers-closed.sql): who the receiver lets whisper to them. Someone they whispered to in the last 24 hours may answer.
  if not public.hr_contact_ok(v_uid, v_to, 'whispers')
     and not exists (select 1 from public.chat_whispers w where w.from_id = v_to and w.to_id = v_uid and w.created_at > now() - interval '24 hours') then
    return jsonb_build_object('ok', false, 'error', 'whispers_closed'); end if;
  -- CHAT-LEVEL (3010-chat-from-level-5.sql): under this Level an account whispers to the players it knows, and answers anyone who wrote first.
  if public.hr_chat_level(v_uid) < public.hr_chat_open_level() and not public.hr_whisper_known(v_uid, v_to, v_to_slot, coalesce(v_named, false)) then
    return jsonb_build_object('ok', false, 'error', 'whisper_level', 'need', public.hr_chat_open_level(), 'level', public.hr_chat_level(v_uid)); end if;
  insert into public.chat_whispers (id, from_id, from_slot, from_name, from_level, from_weapon, from_role, to_id, to_name, body, to_slot, named_only)
  values (coalesce(v_ids[1], gen_random_uuid()), v_uid, p_slot, left(public.hr_character_name(v_uid, p_slot), 24), public.hr_level_of(v_uid, p_slot),
          public.hr_hunt_weapon_of(v_uid, p_slot), public.hr_chat_role_pick(v_uid, p_slot),
          v_to, left(public.hr_character_name(v_to, v_to_slot), 24), v_body, v_to_slot, v_named)
  returning * into v_row;
  return jsonb_build_object('ok', true, 'line', public.hr_whisper_row_to(v_uid, v_row));
end $function$;
