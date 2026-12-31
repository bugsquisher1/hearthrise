-- supabase/current/hr_hunt_preset_delete.sql: hr_hunt_preset_delete AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_preset_delete

CREATE OR REPLACE FUNCTION public.hr_hunt_preset_delete(p_slot integer, p_preset integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_s public.hunt_sessions%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_preset_delete', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_preset_delete', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_preset is null or p_preset < 0 or p_preset > 7 then
    return public.hr_note_rejection('hunt_preset_delete', p_slot, jsonb_build_object('ok', false, 'error', 'bad_preset')); end if;
  v_verb := 'hunt_preset_delete:' || p_preset;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_preset_delete', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_hunt_presets where user_id = v_uid and slot = p_slot and preset = p_preset) then
    return public.hr_note_rejection('hunt_preset_delete', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_preset')); end if;
  -- The bar the hero is on never vanishes under it: switch to another setup first.
  if p_preset = public.hr_hunt_active_set(v_uid, p_slot) then
    return public.hr_note_rejection('hunt_preset_delete', p_slot, jsonb_build_object('ok', false, 'error', 'setup_in_use')); end if;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) and v_s.preset = p_preset then
    return public.hr_note_rejection('hunt_preset_delete', p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s.id)); end if;
  delete from public.player_hunt_presets where user_id = v_uid and slot = p_slot and preset = p_preset;
  -- The setup's bar goes with it.
  delete from public.player_action_sets where user_id = v_uid and slot = p_slot and preset = p_preset;
  v_r := jsonb_build_object('ok', true, 'hunt_presets', public.hr_hunt_presets_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
