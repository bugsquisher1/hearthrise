-- supabase/current/hr_guide_hire.sql: hr_guide_hire AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_guide_hire

CREATE OR REPLACE FUNCTION public.hr_guide_hire(p_slot integer, p_guide text, p_fee bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'party_guide';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_pid uuid; v_p public.hunt_parties%rowtype; v_st public.player_state%rowtype; v_q jsonb; v_fee bigint;
  v_a jsonb; v_m record; v_priced jsonb;
begin
  -- PARTY-GUIDE (1369-party-guide.sql §5): ONE SHARE of the party's guide, paid by hero p_slot's account. Contract: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('party_guide') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_guide is null or not exists (select 1 from public.hr_guides g where g.guide = p_guide) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_guide')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  v_verb := 'party_guide:' || coalesce(v_pid::text, '-') || ':' || p_guide;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'guide', public.hr_guide_quote_of(v_uid, p_slot)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  -- THE PARTY, then THE HERO (the house's order), and the seat read again under them
  select * into v_p from public.hunt_parties where id = v_pid for update;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'guide', public.hr_guide_quote_of(v_uid, p_slot)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if v_p.closed_at is not null or public.hr_hunt_party_of(v_uid, p_slot) is distinct from v_pid then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  perform 1 from public.party_guides where party_id = v_pid for update;
  -- THE SHARE AND ITS PRICE ARE THE SERVER'S, HERE: what the player saw is compared and never used
  v_q := public.hr_guide_quote_of(v_uid, p_slot);
  if v_q->>'why' is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'quote', v_q)); end if;
  if v_q->>'state' = 'waiting' and v_q->>'guide' <> p_guide then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'guide_locked', 'quote', v_q)); end if;
  v_fee := (v_q->>'fee')::bigint;
  -- FAIL CLOSED: a fee the server cannot state, or of nothing, hires nobody
  if v_fee is null or v_fee < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', v_q)); end if;
  -- GUIDE-HIRE (2123-guide-hire.sql): the Level this share is priced at and the seats that price counted (hr_guide_freeze reads them)
  select jsonb_build_object('level', (v_q->>'level')::int, 'seats', coalesce(jsonb_object_agg(m.seat::text, ((extract(epoch from m.joined_at) * 1000000)::bigint)::text)
           filter (where public.hr_level_of(m.user_id, m.slot) <= (v_q->>'level')::int), '{}'::jsonb))
    into v_priced from public.hunt_party_members m where m.party_id = v_pid;
  begin
    if v_q->>'state' = 'waiting' then
      update public.party_guides g set shares = g.shares + 1, priced = g.priced || v_priced where g.party_id = v_pid;
    else
      insert into public.party_guides as g (party_id, guide, shares, hired_at, started_at, priced) values (v_pid, p_guide, 1, now(), null, jsonb_build_array(v_priced))
        on conflict (party_id) do update set guide = excluded.guide, shares = 1, hired_at = excluded.hired_at, started_at = null, priced = excluded.priced;
      delete from public.party_guide_shares where party_id = v_pid;
    end if;
    insert into public.party_guide_shares as x (party_id, user_id, slot, n) values (v_pid, v_uid, p_slot, 1) on conflict (party_id, user_id, slot) do update set n = x.n + 1;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'party_guide', 'party', v_pid, 'guide', p_guide, 'share', (v_q->>'shares')::int + 1,
                                                                      'level', (v_q->>'level')::int, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHG01', message = 'party_guide: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'CHG02', message = 'party_guide: replayed'; end if;
  exception
    when sqlstate 'CHG01' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then jsonb_build_object('quote', v_q) else '{}'::jsonb end;
    when sqlstate 'CHG02' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'guide', public.hr_guide_quote_of(v_uid, p_slot));
  end;
  -- the rest of the party reads the new share
  for v_m in select m.user_id, m.slot from public.hunt_party_members m where m.party_id = v_pid and (m.user_id, m.slot) is distinct from (v_uid, p_slot) order by m.seat loop
    perform public.hr_party_nudge(v_m.user_id, v_m.slot);
  end loop;
  return v_a || jsonb_build_object('guide', public.hr_guide_quote_of(v_uid, p_slot));
end $function$;
