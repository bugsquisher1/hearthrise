-- supabase/current/hr_hunt_risk_set.sql: hr_hunt_risk_set AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_risk_set

CREATE OR REPLACE FUNCTION public.hr_hunt_risk_set(p_slot integer, p_risk text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare c_verb constant text := 'hunt_risk_set'; v_uid uuid := auth.uid(); v_r jsonb; v_party uuid; v_risk text;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): the caller's plan's stance, refused never clamped; the leader's in a party; plays from the next hunt.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_risk is null or (p_risk <> 'none' and not exists (select 1 from public.hr_danger_stances s where s.risk = p_risk)) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_risk')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties where id = v_party for update; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEADER CHOOSES THE HUNT SETTINGS (Tyler 2026-10-20): in a party only the leader's stance is read by the freeze.
  if v_party is not null and not exists (select 1 from public.hunt_parties p where p.id = v_party and p.leader_user = v_uid and p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  v_risk := nullif(p_risk, 'none');
  -- (never updated_at: hr_hero_ground_of reads that clock for the plan's ground)
  insert into public.hero_plans as hp (user_id, slot, risk) values (v_uid, p_slot, v_risk)
    -- ONE-DEPTH-RULE (3600-one-depth-rule.sql)
    on conflict (user_id, slot) do update set risk = v_risk   -- never excluded.risk: the trigger has made that one the safe one
    returning hp.risk into v_risk;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  v_r := jsonb_build_object('ok', true, 'risk', v_risk);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
