-- supabase/current/hr_hunt_enter.sql: hr_hunt_enter AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_enter

CREATE OR REPLACE FUNCTION public.hr_hunt_enter(p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer, p_idem uuid, p_risk text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- PARTY-LEADER-STARTS (2027-02-20-party-leader-starts.sql): a member joins a hunt the party is on; only the leader starts one.
  -- PARTY-PENDING-START (1106-party-pending-start.sql): this Enter is the next start of a hero planned beside another (1051's
  -- hero_plans.party_with), and of a hero in no party that others are planned beside (hr_party_pending_take / _walk).
  c_verb constant text := 'hunt_enter';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_party uuid;
  v_p    public.hunt_parties%rowtype;
  v_take jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- ONE SUBTRANSACTION from the pending seats to the door's answer: a refused Enter writes nothing (PARTY-PENDING-START).
  begin
    v_take := public.hr_party_pending_take(v_uid, p_slot, p_hunt);
    -- PARTY-LEADER-STARTS (2027-02-20-party-leader-starts.sql): a member joins a hunt the party is on; only the leader starts one.
    v_party := public.hr_hunt_party_of(v_uid, p_slot);
    if v_party is not null then
      select * into v_p from public.hunt_parties where id = v_party for update;
      if v_p.closed_at is null and v_p.hunt_id is not distinct from p_hunt
         and not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot)
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_party_leader')); end if;
    end if;
    v_r := public.hr_hunt_enter_for(v_uid, p_slot, p_hunt, p_bag, p_preset, p_hours);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      if coalesce((v_take->>'moved')::boolean, false) then raise exception using errcode = 'HRQ02', message = 'enter_refused'; end if;
      return public.hr_note_rejection(c_verb, p_slot, v_r);
    end if;
    -- RISK-SHOWN (1912-party-told-before-bold.sql): it is in, and holds the hunt's row; on a higher Risk than the page showed this press it comes out again.
    if public.hr_party_risk_above(v_party, v_uid, p_risk) then
      v_r := jsonb_build_object('ok', false, 'error', 'risk_changed', 'risk', public.hr_party_hunt_risk(v_party));
      raise exception using errcode = 'HRQ02', message = 'risk_changed'; end if;
  exception when sqlstate 'HRQ02' then
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end;
  v_r := jsonb_build_object('ok', true, 'session', v_r->'session', 'version', v_r->'version',
                            'below_range', coalesce((v_r->>'below_range')::boolean, false))
      || public.hr_party_pending_walk(v_uid, p_slot, p_hunt, v_take);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
