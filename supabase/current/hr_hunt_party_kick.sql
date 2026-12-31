-- supabase/current/hr_hunt_party_kick.sql: hr_hunt_party_kick AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_kick

CREATE OR REPLACE FUNCTION public.hr_hunt_party_kick(p_slot integer, p_seat integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- PARTY-SECURITY (2026-10-29-party-security.sql): a kicked hunter leaves at the one close, exactly as its own
  -- Leave (hr_hunt_close_at, 1191-leave-one-hero.sql: the exit window).
  c_verb constant text := 'hunt_party_kick';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype; v_t record;
  v_s public.hunt_sessions%rowtype; v_leaving boolean := false;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_seat is null or p_seat < 0 or p_seat > 4 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid for update;
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  select m.user_id, m.slot into v_t from public.hunt_party_members m where m.party_id = v_pid and m.seat = p_seat;
  if v_t.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat')); end if;
  if v_t.user_id = v_uid and v_t.slot = p_slot then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_seat', 'why', 'self')); end if;
  -- A HUNTER OF THIS PARTY leaves its hunt at leave_at, exactly as its own Leave; out of the member set from then on.
  v_s := public.hr_hunt_lock(v_t.user_id, v_t.slot);
  if v_s.id is not null and v_s.instance_id = v_pid then
    v_leaving := true;
    -- ALWAYS PENDING: as its own Leave, at the one close (LEAVE-ONE-HERO, 1191-leave-one-hero.sql).
    if v_s.leave_at is null and v_s.change_at is null then
      -- REMOVED-BY (1124-removed-by.sql): the leave this kick schedules says who scheduled it, the leader's hero; the end stays `left`.
      update public.hunt_sessions set leave_at = public.hr_hunt_close_at(v_s.id), version = version + 1,
             removed_by_user = v_uid, removed_by_slot = p_slot where id = v_s.id;
    end if;
  end if;
  delete from public.hunt_party_members where party_id = v_pid and user_id = v_t.user_id and slot = v_t.slot;
  -- SMALL-RULES (2125-small-rules.sql): the invitations this seat made go with it
  delete from public.hunt_party_invites where party_id = v_pid and from_user = v_t.user_id and from_slot = v_t.slot;
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the removed hero hears who removed it.
  perform public.hr_party_notice(v_t.user_id, v_t.slot, 'removed', v_uid, p_slot);
  -- PARTY-ALONE (2027-05-11-party-alone.sql): a leader the kick left alone, with nothing to wait for, is in no party before its
  -- answer reads its party (its own client re-reads it: no push).
  perform public.hr_party_close_if_alone(v_pid);
  v_r := jsonb_build_object('ok', true, 'leaving', v_leaving, 'party', public.hr_hunt_party_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
