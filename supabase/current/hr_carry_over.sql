-- supabase/current/hr_carry_over.sql: hr_carry_over AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_carry_over

CREATE OR REPLACE FUNCTION public.hr_carry_over(p_slot integer, p_piece uuid, p_base text, p_fee bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'carry_over';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_q jsonb;
  v_fee bigint; v_done int; v_max int; v_need_ms bigint; v_left_ms bigint; v_take jsonb; v_a jsonb; v_day date;
begin
  -- CARRY-OVER (1144-carry-over.sql §4): every Trait of one free piece of the account onto one plain base, by hero p_slot, in town and
  -- idle. The contract and the error taxonomy are 1144's header. The Traits land at the ranks the new base holds (1379-carry-ranks.sql).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('carry_over') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_base is null or p_base !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_base')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'carry_over:' || p_piece || ':' || p_base;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on the lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): gear and what is done to it change in town; a hero with a hunt open carries nothing
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  -- IN TOWN AND IDLE: the work-hour is the hero's own, so no town job or work may be running on it (1073's busy rule)
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if (v_st.active_kind <> 'idle' and not public.hr_trains(v_uid, p_slot)) or exists (select 1 from public.trade_jobs t where t.user_id = v_uid and t.slot = p_slot and t.settled_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'busy',
             'doing', case when v_st.active_kind <> 'idle' then v_st.active_kind else 'trade_job' end)); end if;
  -- THE ACCOUNT'S CARRY KEY, THE DEPOT, then THE PIECE (hero -> carry key -> depot -> piece -> bag and Storage rows -> purse: the header)
  perform pg_advisory_xact_lock(hashtextextended('carry_over:' || v_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  v_r := public.hr_carry_piece_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PRICE AND THE PLAN ARE THE SERVER'S, HERE, under every lock the take needs: what the player saw is compared and never used
  v_q := public.hr_carry_target(v_uid, p_slot, v_p, p_base);
  if coalesce(v_q->>'ok', 'false') <> 'true' then
    -- what a fresh read would answer differently (the base or the parts in hand) carries the target's quote; a rule of the base is itself
    return public.hr_note_rejection(c_verb, p_slot, case when v_q->>'error' in ('no_base', 'short_parts')
                                                         then jsonb_build_object('ok', false, 'error', v_q->>'error', 'quote', v_q) else v_q end); end if;
  v_fee := (v_q->>'fee')::bigint;
  -- FAIL CLOSED (Security S-73 R-2): a carry always burns a fee, and the day fuse counts carries by the gold they burned; a fee the server
  -- cannot state (no rule row) or of nothing (a dial at 0) carries nothing
  if v_fee is null or v_fee < 1 or jsonb_typeof(v_q->'traits') is distinct from 'array' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', v_q - 'take')); end if;
  -- THE DAY FUSE: the account's carries since the UTC day began, from the append-only ledger, under the carry key
  select t.day_max into v_max from public.hr_carry_terms t where t.id;
  v_done := public.hr_carry_day_done(v_uid);
  if v_max is null or v_done >= v_max then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'carry_day_cap', 'done', v_done, 'max', v_max)); end if;
  -- THE WORK: carryWork of today's town work, the cap hr_work_day_view states (base, Premium, bought blocks)
  select c.work_pm::bigint * 3600 into v_need_ms from public.hr_carry_rules c where c.id = 1;
  v_left_ms := coalesce((public.hr_work_day_view(v_uid, p_slot)->>'left_ms')::bigint, 0);
  if v_need_ms is null or v_left_ms < v_need_ms then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'work_cap', 'left_ms', v_left_ms, 'need_ms', v_need_ms)); end if;
  v_day := (now() at time zone 'utc')::date;
  /* THE CARRY, all or nothing: the parts and the base (the bag, then the account's Storage), the piece, the work day, then the purse
     through hr_apply, whose envelope then holds every one of them. A refusal after the take raises, and the block's rollback undoes it. */
  begin
    -- the base is ADDED to the take, never written over a line of it (Security S-73 C-1: `||` alone kept one of the two)
    v_take := public.hr_materials_take(v_uid, p_slot, (v_q->'take') || jsonb_build_object(p_base, coalesce((v_q->'take'->>p_base)::bigint, 0) + 1), true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHC01', message = 'carry_over: the parts or the base moved'; end if;
    update public.trait_pieces set base = p_base, item_level = (v_q->>'il')::int, traits = v_q->'traits' where id = v_p.id;
    update public.player_state set work_day = v_day, work_ms = (case when work_day = v_day then work_ms else 0 end) + v_need_ms
     where user_id = v_uid and slot = p_slot;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'carry_over', 'piece', v_p.id, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                                                      'traits_to', v_q->'traits', 'gained', (v_q->>'gained')::int,
                                                                      'from', jsonb_build_object('base', v_p.base, 'il', v_p.item_level),
                                                                      'to', jsonb_build_object('base', p_base, 'il', (v_q->>'il')::int),
                                                                      'steps', (v_q->>'steps')::int, 'fee', v_fee, 'parts', v_q->'take',
                                                                      'took', v_take->'from', 'work_ms', v_need_ms))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHC02', message = 'carry_over: hr_apply refused'; end if;
    -- A KEY THIS CALL DID NOT DECIDE moves nothing (never reached while the read above holds under the lock): the take goes back too.
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'CHC03', message = 'carry_over: replayed'; end if;
  exception
    when sqlstate 'CHC01' then
      return public.hr_note_rejection(c_verb, p_slot, (v_take - 'ok') || jsonb_build_object('ok', false));
    when sqlstate 'CHC02' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then jsonb_build_object('quote', v_q - 'take') else '{}'::jsonb end;
    when sqlstate 'CHC03' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the piece on its new base, the parts and the base gone, the purse and the town day spent
end $function$;
