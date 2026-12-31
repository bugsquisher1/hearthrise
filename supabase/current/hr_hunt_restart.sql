-- supabase/current/hr_hunt_restart.sql: hr_hunt_restart AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_restart

CREATE OR REPLACE FUNCTION public.hr_hunt_restart(p_slot integer, p_session uuid, p_idem uuid, p_risk text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- CORE-BODIES (2026-10-27-core-bodies.sql): no falls limit.
  -- PARTY-PENDING-START (1106-party-pending-start.sql): this restart is the next start of a hero planned beside another, and of a hero
  -- in no party that others are planned beside (hr_party_pending_take / _walk); a refused restart writes nothing.
  -- START-PACKS-THE-BAG (1107-start-packs-the-bag.sql): the bag is what the hero's own Enter packs, never that session's lines.
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_s public.hunt_sessions%rowtype; v_bag jsonb; v_take jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_session is null then return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_session')); end if;
  v_verb := 'hunt_restart:' || p_session;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_restart', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if public.hr_hunt_party_of(v_uid, p_slot) is not null then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'party_hunt')); end if;
  select * into v_s from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot order by h.entered_at desc, h.id limit 1;
  if v_s.id is distinct from p_session or v_s.ended_at is null then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'not_latest')); end if;
  -- WHAT THE HERO'S OWN ENTER PACKS (START-PACKS-THE-BAG): every hunt supply the bag holds now, the whole stack; the ground and hours stay
  -- that session's, the Setup is the one in use now (WORN-BAR, 2980-hunt-again-worn-bar.sql).
  v_bag := public.hr_hunt_saved_bag(v_uid, p_slot);
  begin
    v_take := public.hr_party_pending_take(v_uid, p_slot, v_s.hunt_id);
    v_r := public.hr_hunt_enter_for(v_uid, p_slot, v_s.hunt_id, v_bag, public.hr_hunt_active_set(v_uid, p_slot), v_s.hours_limit);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      if coalesce((v_take->>'moved')::boolean, false) then raise exception using errcode = 'HRQ02', message = 'restart_refused'; end if;
      return public.hr_note_rejection('hunt_restart', p_slot, v_r);
    end if;
    -- RISK-SHOWN (1912-party-told-before-bold.sql): a hero planned beside its own hero in a friend's party walked into that friend's hunt, as hr_hunt_enter judges it.
    if public.hr_party_risk_above(public.hr_hunt_party_of(v_uid, p_slot), v_uid, p_risk) then
      v_r := jsonb_build_object('ok', false, 'error', 'risk_changed', 'risk', public.hr_party_hunt_risk(public.hr_hunt_party_of(v_uid, p_slot)));
      raise exception using errcode = 'HRQ02', message = 'risk_changed'; end if;
  exception when sqlstate 'HRQ02' then
    return public.hr_note_rejection('hunt_restart', p_slot, v_r);
  end;
  v_r := jsonb_build_object('ok', true, 'session', v_r->'session', 'version', v_r->'version')
      || public.hr_party_pending_walk(v_uid, p_slot, v_s.hunt_id, v_take);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
