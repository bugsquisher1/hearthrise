-- supabase/current/hr_training_start.sql: hr_training_start AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_training_start

CREATE OR REPLACE FUNCTION public.hr_training_start(p_slot integer, p_skill text, p_where text, p_fee_seen bigint, p_idem uuid, p_stop jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'training_start';
  v_uid uuid := auth.uid(); v_t public.hr_training_grounds%rowtype; v_r jsonb; v_verb text; v_q jsonb; v_no jsonb; v_ver bigint; v_a jsonb;
  v_price bigint; v_sid uuid;
  v_stop jsonb; v_has boolean; v_hours bigint; v_level bigint; v_reserve bigint; v_max bigint;  -- TRAINING-LIMITS (1709-training-limits.sql)
begin
  -- TRAINING-LIMITS (1709-training-limits.sql): RESTATED WHOLE (2027-04-16-combat-training.sql's image). The start may carry the player's own limits, p_stop { hours, level,
  -- reserve }, each a whole number or null; the first one reached ends the session. None given: every line is the image's.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_fee_seen is null or p_fee_seen < 0 or p_fee_seen > 1000000000 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  select * into v_t from public.hr_training_grounds where place = p_where and skill = p_skill;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_skill')); end if;
  -- THE LIMITS' SHAPE before the key: they are part of what the key names, so a replay with other limits is intent_mismatch.
  v_stop := public.hr_training_stop_read(p_stop);
  if v_stop ? 'error' then return public.hr_note_rejection(c_verb, p_slot, v_stop); end if;
  v_hours := (v_stop->>'hours')::bigint; v_level := (v_stop->>'level')::bigint; v_reserve := (v_stop->>'reserve')::bigint;
  v_has := v_hours is not null or v_level is not null or v_reserve is not null;
  v_verb := c_verb || ':' || v_t.hunt_id || ':' || p_fee_seen
            || case when v_has then ':stop:' || coalesce(v_hours::text, '-') || ':' || coalesce(v_level::text, '-') || ':' || coalesce(v_reserve::text, '-') else '' end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE ACCOUNT'S TRAINING KEY, first: a second start on any hero of this account waits here, then counts this one (dummy_busy).
  perform pg_advisory_xact_lock(hashtextextended('hr:train:' || v_uid::text, 0));
  v_q := public.hr_training_quote(v_uid, p_slot, p_skill, p_where);
  v_price := (v_q->>'price')::bigint;
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'fee', v_price, 'busy', v_q->'busy')); end if;
  if v_price <> p_fee_seen then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_price)); end if;
  -- THE HOURS: up to the longest session, or with none the server's cap on a time limit.
  v_max := coalesce((v_q->>'max_hours')::bigint, public.hr_hunt_limit('training_stop_hours_max'));
  if v_hours < 1 or v_hours > v_max then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'hours', 'min', 1, 'max', v_max)); end if;
  -- THE SESSION AND THE CHARGE TOGETHER: a start that can't pay rolls the session back out.
  begin
    perform set_config('hr.training', v_t.hunt_id, true);
    v_r := public.hr_hunt_enter_for(v_uid, p_slot, v_t.hunt_id, public.hr_hunt_saved_bag(v_uid, p_slot), public.hr_hunt_active_set(v_uid, p_slot),
                                    case when v_t.fee then 1 else (v_q->>'max_hours')::int end);
    perform set_config('hr.training', '', true);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise exception using errcode = 'HR879', message = 'training_refused'; end if;
    v_sid := (v_r->>'session_id')::uuid;
    -- THE LEVEL, over the hero's own now, read under the hero's lock (hr_hunt_enter_for holds it), and no higher than a skill goes.
    if v_level is not null then
      v_max := public.hr_skill_level(v_t.skill, coalesce((select ps.xp from public.player_skills ps
                                                           where ps.user_id = v_uid and ps.slot = p_slot and ps.skill_id = v_t.skill), 0));
      if v_level <= v_max or v_level > (select max(c.level) from public.hr_skill_curve c) then
        v_no := jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'level', 'min', v_max + 1, 'max', (select max(c.level) from public.hr_skill_curve c));
        raise exception using errcode = 'HR879', message = 'training_refused'; end if;
    end if;
    -- THE LIMITS STAND FOR THE SESSION: written here and nowhere else. The house bills no hour, so it keeps no reserve, and its time limit
    -- is the session's hours_limit; the yard's hours_limit counts the hours it has paid, so its time limit is read at each hour's edge.
    -- GOLD-RESERVE (1790-training-gold-reserve.sql): a yard start that names no reserve keeps the default, read at the purse before
    -- this start's charge under the account's training key (hr_training_reserve_default: half the purse, or 12 hours of the fee if more)
    if v_t.fee and v_reserve is null then
      v_reserve := public.hr_training_reserve_default(public.hr_purse_of(v_uid), v_price);
      v_stop := v_stop || jsonb_build_object('reserve', v_reserve, 'reserve_default', true);
      v_has := true;
    end if;
    if v_has then
      update public.hunt_sessions h
         set stop_hours = v_hours, stop_level = v_level, stop_reserve = case when v_t.fee then v_reserve end,
             hours_limit = case when v_t.fee then h.hours_limit else coalesce(v_hours::int, h.hours_limit) end
       where h.id = v_sid;
    end if;
    select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
    -- ONE apply on the caller's key: the first hour's fee (the house: no gold, the row still journals the key).
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, (case when v_price > 0 then jsonb_build_object('gold', -v_price) else '{}'::jsonb end) || jsonb_build_object(
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', case when v_t.fee then 'training_fee' else 'training_start' end,
                                                                      'hunt', v_t.hunt_id, 'skill', v_t.skill, 'place', v_t.place,
                                                                      'level', (v_q->>'level')::int, 'hour', 1, 'fee', v_price, 'session', v_sid)
                                                   || case when v_has then jsonb_build_object('stop', v_stop) else '{}'::jsonb end)));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      v_no := v_a || jsonb_build_object('ok', false, 'fee', v_price, 'purse', public.hr_purse_of(v_uid)); raise exception using errcode = 'HR879', message = 'training_refused'; end if;
    -- THE RESERVE, read after the charge (the purse's row is this transaction's from there): the first hour never breaks it either, and a
    -- start that would is rolled back with its session and its charge.
    if v_t.fee and v_reserve > public.hr_purse_of(v_uid) then
      v_no := jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'reserve', 'min', 0, 'max', public.hr_purse_of(v_uid), 'fee', v_price);
      raise exception using errcode = 'HR879', message = 'training_refused'; end if;
  exception when sqlstate 'HR879' then
    perform set_config('hr.training', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_no);
  end;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_price, 'session_id', v_sid,
                            'session', case when v_has then public.hr_hunt_view(v_sid) else v_r->'session' end);
end $function$;
