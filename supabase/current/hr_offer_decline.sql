-- supabase/current/hr_offer_decline.sql: hr_offer_decline AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_offer_decline

CREATE OR REPLACE FUNCTION public.hr_offer_decline(p_slot integer, p_idem uuid, p_listing uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_rate constant int := 60;    -- the market's write bucket (hr_market_cancel's)
  v_uid  uuid := auth.uid();
  v_slot int  := coalesce(p_slot, 0);
  v_owner uuid; v_for uuid;
  v_row  public.market_listings%rowtype;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_listing is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  -- Like a cancel, a decline runs whatever the switch says: it only sends goods home.
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- THE REPLAY PRE-CHECK precedes the routing read: a decline deletes the row, so its retry is replayed, not gone.
  -- PRESS-KEY-FIRST (1121-press-key-first.sql): and the bucket. The state is the bucket's token: without one, the decision alone.
  v_intent := 'offer_decline:' || p_listing::text;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_idem;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return case when public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then public.hr_state_of(v_uid, v_slot) else '{}'::jsonb end
             || v_prev || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- ROUTING READ, unlocked (owner and reservation are immutable): a row not reserved for the caller does not exist for it.
  select l.user_id, l.reserved_for into v_owner, v_for from public.market_listings l where l.id = p_listing;
  if v_owner is null or v_for is distinct from v_uid then return jsonb_build_object('ok', false, 'error', 'gone'); end if;

  -- THE LOCK: the OWNER's Storage lock (the units go back there).
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_owner::text, 0));

  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_idem;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || v_prev || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_idem, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;

  begin
    -- THE ARBITER: the delete is the read. A take of the last unit, the sweep, the owner's cancel or a racing decline
    -- answers here with zero rows, and nothing goes home twice.
    delete from public.market_listings where id = p_listing and reserved_for = v_uid returning * into v_row;
    if not found then perform public.hr_reject('gone'); end if;
    -- THE RETURN, to the owner's Storage, never refused: its kind was kept free while it was listed.
    insert into public.account_bank as b (user_id, item_id, qty, updated_at)
      values (v_row.user_id, v_row.item_id, v_row.qty, now())
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    -- THE JOURNAL: one row, on the OWNER (the only account whose goods moved), under the listing hero. It names no other
    -- account; the decliner's own record is its intent row.
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values
      (v_row.user_id, v_row.slot, 'trade', 'market_declined:' || p_listing::text, v_row.item_id, v_row.qty, 0, 0, 0, 0, 0,
       jsonb_build_object('listing', p_listing, 'returned', 'storage', 'reason', 'declined', 'reserved', true,
                          'listed_by', v_row.slot, 'fee_kept', v_row.fee));
    v_out := jsonb_build_object('ok', true, 'declined', jsonb_build_object(
               'listing_id', p_listing, 'item_id', v_row.item_id, 'qty', v_row.qty));
  exception
    when sqlstate 'HR000' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_out := jsonb_build_object('ok', false, 'error', v_msg) || coalesce(nullif(v_det, '')::jsonb, '{}'::jsonb);
    when invalid_text_representation or numeric_value_out_of_range
      or check_violation or not_null_violation or foreign_key_violation
      or unique_violation or datatype_mismatch then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_msg = message_text;
      v_out := jsonb_build_object('ok', false, 'error', 'bad_market_write', 'sqlstate', v_sqlstate, 'detail', v_msg);
  end;

  update public.player_intents set result = v_out where user_id = v_uid and intent_id = p_idem;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
    return v_out;
  end if;
  -- Rule 11: the answer carries the caller's envelope, so the client never re-reads.
  return public.hr_state_of(v_uid, v_slot) || v_out;
end $function$;
