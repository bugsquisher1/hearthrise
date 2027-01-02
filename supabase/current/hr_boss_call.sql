-- supabase/current/hr_boss_call.sql: hr_boss_call AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_boss_call

CREATE OR REPLACE FUNCTION public.hr_boss_call(p_slot integer, p_call text, p_fights integer, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'boss_call';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_q jsonb; v_c public.hr_boss_calls%rowtype; v_party uuid; v_ver bigint; v_a jsonb; v_no jsonb;
  v_room uuid; v_m record; v_fee bigint; v_pm int; v_stam bigint; v_g bigint; v_meta jsonb; v_u uuid;
begin
  -- CALL-SERIES (2027-04-24-boss-call-series.sql): N fights in a row. The count is bounded by the catalogue, the price compared with the
  -- server's quote; every seat pays the first fight, its own stamina and its own fee, or nobody enters.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 0 or p_price > 1000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  select * into v_c from public.hr_boss_calls where call_id = p_call;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'call_unknown')); end if;
  -- THE COUNT: 1 to the catalogue's top, the server's number. A forged N is refused, never clamped.
  if p_fights is null or p_fights < 1 or p_fights > v_c.max_fights then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_fights', 'max_fights', v_c.max_fights)); end if;
  v_verb := 'boss_call:' || p_call || ':' || p_fights || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE LOCKS: the party row (every party verb's first), then this account's key, so a second press on any of its heroes waits. No other path takes this key.
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties p where p.id = v_party for update; end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:boss:' || v_uid::text, 0));
  v_q := public.hr_boss_call_quote(v_uid, p_slot, p_call);
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'boss_call', v_q)); end if;
  if (v_q->>'price')::bigint <> p_price then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'boss_call', v_q)); end if;
  -- EVERY MEMBER OR NONE, AND THE FIRST FIGHT'S CHARGE WITH THEM: a start or a seat that can't pay rolls every seat back out.
  begin
    perform set_config('hr.boss_call', v_c.hunt_id, true);
    if v_party is null then
      -- CALL-OUT-ALONE (2027-04-05-call-out-alone.sql): a hero in no party opens the room for ONE seat, through the start its own enter runs,
      -- on what a party Start gives a seat: its saved bag and its set. No hours limit: a series ends at its count.
      v_r := public.hr_hunt_enter_for(v_uid, p_slot, v_c.hunt_id, public.hr_hunt_saved_bag(v_uid, p_slot), public.hr_hunt_active_set(v_uid, p_slot), null);
      if coalesce(v_r->>'ok', 'false') = 'true' then v_r := jsonb_build_object('ok', true, 'entered', 1, 'party', null); end if;
    elsif exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null)
       or exists (select 1 from public.hunt_party_members m join public.hunt_sessions h on h.user_id = m.user_id and h.slot = m.slot
                   where m.party_id = v_party and h.ended_at is null) then
      -- CALLED-FROM-TOWN (2130-party-start-rules.sql): the party's last room empty and every seat home first
      v_r := jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', v_c.hunt_id);
    else
      -- Its own key: this one is the charge's, and a replay of it must answer the charge (hr_hunt_party_start journals what it was asked under).
      v_r := public.hr_hunt_party_start(p_slot, v_c.hunt_id, md5('boss_call:start:' || p_idem::text)::uuid);
    end if;
    perform set_config('hr.boss_call', '', true);
    -- TOLD-FIRST (1912-party-told-before-bold.sql): the Start told a friend first and opened nothing; nothing is charged yet, and what it told stands.
    if v_r->>'error' = 'party_told' then return v_r; end if;
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise exception using errcode = 'HR879', message = 'call_refused'; end if;
    select h.instance_id into v_room from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.hunt_id = v_c.hunt_id and h.ended_at is null;
    if v_room is null then v_no := jsonb_build_object('ok', false, 'error', 'no_hunt'); raise exception using errcode = 'HR879', message = 'call_refused'; end if;
    -- EVERY SEAT'S ACCOUNT PURSE, locked in user order BEFORE any charge (the settle's own order, hr_hunt_apply_instance: characters, then
    -- purses by user): the caller's charge below would otherwise take the caller's purse ahead of a smaller user id's, and a settle of
    -- another room holding heroes of both accounts could wait on each in turn.
    for v_u in select distinct h.user_id from public.hunt_sessions h
                where h.instance_id = v_room and h.hunt_id = v_c.hunt_id and h.ended_at is null order by 1 loop
      perform public.hr_purse_lock(v_u);
    end loop;
    -- THE CALLER'S FIRST FIGHT: one hr_apply on the caller's key (a replay charges once). A free fight moves no gold and still journals its row.
    select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, (case when p_price > 0 then jsonb_build_object('gold', -p_price) else '{}'::jsonb end) || jsonb_build_object(
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'boss_call', 'call', p_call, 'hunt', v_c.hunt_id, 'fight', 1, 'fights', p_fights,
                                                                      'fee', p_price, 'stamina_ms', v_c.fight_stamina_ms, 'party', v_party,
                                                                      'fee_pm', (v_q->>'fee_pm')::int, 'event', v_q->'event'))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      v_no := v_a || jsonb_build_object('ok', false); raise exception using errcode = 'HR879', message = 'call_refused'; end if;
    -- EVERY SEAT, in (user, slot) order: its stamina off its pool as it stands at its arrival, its fee from its own account (its own dial),
    -- and the series on its session. The start above holds every seat's character; the purses are taken here, in the same order as a settle.
    for v_m in select h.id, h.user_id, h.slot, h.hunt_from from public.hunt_sessions h
                where h.instance_id = v_room and h.hunt_id = v_c.hunt_id and h.ended_at is null order by h.user_id, h.slot loop
      v_stam := public.hr_stamina_of(v_m.user_id, v_m.slot, v_m.hunt_from);
      if coalesce(v_stam, 0) < v_c.fight_stamina_ms then
        v_no := jsonb_build_object('ok', false, 'error', case when v_m.user_id = v_uid and v_m.slot = p_slot then 'call_stamina' else 'party_stamina' end,
                                   'who', public.hr_character_name(v_m.user_id, v_m.slot));
        raise exception using errcode = 'HR879', message = 'call_refused'; end if;
      if v_m.user_id = v_uid and v_m.slot = p_slot then
        v_fee := p_price;
      else
        v_pm := (public.hr_live_fee_of(v_m.user_id, v_c.call_id, now())->>'pm')::int;
        v_fee := (v_c.fight_fee::bigint * v_pm + 999) / 1000;
        if v_fee > 0 then
          v_g := public.hr_purse_move(v_m.user_id, -v_fee, 0);
          if v_g is null then
            v_no := jsonb_build_object('ok', false, 'error', case when v_m.user_id = v_uid then 'insufficient_gold' else 'party_gold' end,
                                       'who', public.hr_character_name(v_m.user_id, v_m.slot));
            raise exception using errcode = 'HR879', message = 'call_refused'; end if;
        else
          v_g := public.hr_purse_of(v_m.user_id);
        end if;
        v_meta := jsonb_build_object('reason', 'boss_call', 'call', p_call, 'hunt', v_c.hunt_id, 'fight', 1, 'fights', p_fights, 'fee', v_fee,
                                     'stamina_ms', v_c.fight_stamina_ms, 'party', v_party, 'session', v_m.id, 'fee_pm', v_pm);
        insert into public.player_ledger (user_id, slot, kind, intent, gold, meta, purse, gold_kind)
          values (v_m.user_id, v_m.slot, 'shop', 'boss_call:' || p_call || ':fight', nullif(-v_fee, 0), v_meta, v_g, 'shop');
      end if;
      update public.player_state set stamina_ms = v_stam - v_c.fight_stamina_ms, stamina_at = v_m.hunt_from, version = version + 1, updated_at = now()
       where user_id = v_m.user_id and slot = v_m.slot;
      update public.hunt_sessions
         set call_fights = p_fights, call_fight = 1, call_won = 0, call_fee = v_fee, call_stamina_ms = v_c.fight_stamina_ms,
             fight_from = hunt_from, hours_limit = null, version = version + 1
       where id = v_m.id;
    end loop;
  exception when sqlstate 'HR879' then
    perform set_config('hr.boss_call', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_no);
  end;
  return jsonb_build_object('ok', true, 'version', (select version from public.player_state where user_id = v_uid and slot = p_slot),
                            'gold', -p_price, 'fights', p_fights, 'entered', v_r->'entered', 'party', v_r->'party',
                            'boss_call', public.hr_boss_call_quote(v_uid, p_slot, p_call))
      || case when v_r ? 'left' then jsonb_build_object('left', v_r->'left') else '{}'::jsonb end;   -- who stayed in town, as the Start names them
end $function$;
