-- supabase/current/hr_crier_send.sql: hr_crier_send AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_crier_send

CREATE OR REPLACE FUNCTION public.hr_crier_send(p_slot integer, p_body text, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid   uuid := auth.uid();
  v_rule  public.hr_sink_rules%rowtype;
  v_verb  text; v_r jsonb; v_body text; v_fault text; v_ver bigint; v_n int; v_price bigint; v_lv int;
  v_last  timestamptz; v_wait int; v_a jsonb; v_row public.chat_messages%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 1 or p_price > 1000000000 then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'crier:line:' || p_price;
  -- A RETRY of a decided key answers that decision and charges nothing again
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('crier', p_slot, v_r); end if;
  if not public.hr_flag_on('town_crier') then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_off')); end if;
  -- CRIER-MUTED (2027-03-16-crier-muted.sql): a mute is said before the rule, the words or the charge; the row's lock stays the second one
  if public.hr_chat_muted_until(v_uid) is not null then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'muted', 'until', public.hr_chat_muted_until(v_uid))); end if;
  select * into v_rule from public.hr_sink_rules where sink_id = 'crier';
  if not found then return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  -- THE WORDS, before anything else moves
  v_body := public.hr_chat_clean(p_body);
  v_fault := public.hr_chat_body_fault(v_body);
  if v_fault is not null then return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', v_fault)); end if;
  if length(v_body) > v_rule.max_letters then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_long', 'n', length(v_body), 'max', v_rule.max_letters)); end if;
  if (select count(*) from regexp_matches(v_body, '\[\[item:[a-z0-9_]{1,64}\]\]', 'g')) > 1 then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_links')); end if;
  if public.hr_crier_has_link(v_body) then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_link')); end if;
  if public.hr_chat_mask(v_body) is distinct from v_body then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_word')); end if;
  -- ITS OWN BUCKET, AND CHAT'S TWO
  if not public.hr_rate_ok(v_uid, 'crier', v_rule.per_minute, interval '1 minute')
     or not public.hr_rate_ok(v_uid, 'chat:burst', 5, interval '10 seconds')
     or not public.hr_rate_ok(v_uid, 'chat:send', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE HERO: its lock, its row, its Level
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('crier', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_lv := public.hr_level_of(v_uid, p_slot);
  if v_lv < v_rule.min_level then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_level', 'level', v_lv, 'need', v_rule.min_level)); end if;
  -- THE ACCOUNT'S DAY, under its key: two heroes pressing together pay the climb in order
  perform public.hr_sink_lock(v_uid);
  v_n := public.hr_sink_bought_today(v_uid, 'crier');
  -- past the ladder's top is the day's cap: tools/gen-gold-sinks.mjs holds per_day to the ladder's length
  v_price := public.hr_sink_price('crier', v_n);
  if v_price is null then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_limit', 'per_day', v_rule.per_day)); end if;
  if v_price <> p_price then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'price', v_price, 'n', v_n)); end if;
  -- THE SERVER'S ONE LINE AT A TIME, read before the charge so the usual refusal charges nothing at all
  select max(m.created_at) into v_last from public.chat_messages m where m.crier;
  v_wait := ceil(v_rule.gap_s - extract(epoch from (now() - coalesce(v_last, now() - interval '1 day'))))::int;
  if v_wait > 0 then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_busy', 'wait_s', v_wait)); end if;
  begin
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_price,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'town_crier', 'n', v_n + 1))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection('crier', p_slot, v_a || jsonb_build_object('ok', false)); end if;
    -- THE TOWN'S KEY, LAST: a line that lost the race rolls back whole, charge and journal
    perform pg_advisory_xact_lock(hashtextextended('hr:crier', 0));
    select max(m.created_at) into v_last from public.chat_messages m where m.crier;
    v_wait := ceil(v_rule.gap_s - extract(epoch from (now() - coalesce(v_last, now() - interval '1 day'))))::int;
    if v_wait > 0 then raise exception using errcode = 'HR939', message = 'crier_busy'; end if;
    -- from_name and from_title are stamped by hr_chat_name_authority; the placeholder never shows
    insert into public.chat_messages (channel, from_id, from_name, body, from_slot, from_level, from_weapon, from_role, crier)
    values ('global', v_uid, 'Adventurer', v_body, p_slot, v_lv, public.hr_hunt_weapon_of(v_uid, p_slot), public.hr_chat_role_pick(v_uid, p_slot), true)
    returning * into v_row;
    perform public.hr_gold_given_add(v_uid, p_slot, v_price);
  exception when sqlstate 'HR939' then
    return public.hr_note_rejection('crier', p_slot, jsonb_build_object('ok', false, 'error', 'crier_busy', 'wait_s', greatest(v_wait, 1)));
  end;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'price', v_price, 'n', v_n + 1, 'per_day', v_rule.per_day, 'line', public.hr_chat_row(v_row));
end $function$;
