-- supabase/current/hr_hunt_party_leave.sql: hr_hunt_party_leave AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_leave

CREATE OR REPLACE FUNCTION public.hr_hunt_party_leave(p_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'hunt_party_leave';
  v_uid uuid := auth.uid(); v_r jsonb; v_s public.hunt_sessions%rowtype; v_pid uuid; v_p public.hunt_parties%rowtype;
  v_next record; v_m record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  select * into v_p from public.hunt_parties where id = v_pid for update;
  -- PARTY-CLOSED (1707-party-closed-while-waiting.sql): the party closed, or this hero left it, while this waited for its row
  if v_p.closed_at is not null or not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid and m.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if v_s.id is not null and v_s.instance_id = v_pid then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open')); end if;
  -- PARTY-TRUTH (2027-02-18-party-truth.sql): the seats left behind hear who went.
  for v_m in select m.user_id, m.slot from public.hunt_party_members m
              where m.party_id = v_pid and (m.user_id, m.slot) is distinct from (v_uid, p_slot) order by m.seat loop
    perform public.hr_party_notice(v_m.user_id, v_m.slot, 'left', v_uid, p_slot);
  end loop;
  -- PARTY-ALONE (2027-05-11-party-alone.sql): a leave that leaves one seat (or none) and nothing to wait for closes the party
  -- with it, every seat in one statement (each hears it once); else this seat goes alone and the lead passes on.
  if not public.hr_party_close_if_alone(v_pid, true, v_uid, p_slot) then
    delete from public.hunt_party_members where party_id = v_pid and user_id = v_uid and slot = p_slot;
    if v_p.leader_user = v_uid and v_p.leader_slot = p_slot then
      select m.user_id, m.slot into v_next from public.hunt_party_members m where m.party_id = v_pid order by m.seat limit 1;
      update public.hunt_parties set leader_user = v_next.user_id, leader_slot = v_next.slot where id = v_pid;
    end if;
  end if;
  v_r := jsonb_build_object('ok', true, 'party', null);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
