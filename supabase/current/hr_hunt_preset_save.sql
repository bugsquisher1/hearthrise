-- supabase/current/hr_hunt_preset_save.sql: hr_hunt_preset_save AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_preset_save

CREATE OR REPLACE FUNCTION public.hr_hunt_preset_save(p_slot integer, p_preset integer, p_name text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_name text; v_from int;
  v_s public.hunt_sessions%rowtype; v_set public.player_action_sets%rowtype;
begin
  -- SETUP-PIECES (1074-setup-pieces.sql): 2027-02-28-setup-slots.sql's body; the saved setup keeps the Trait pieces worn (`pieces`) beside
  -- the gear's names, so Use puts the piece back on, never a plain copy of its base.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_preset_save', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_preset_save', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- A setup owns the set of its number, so setups and sets share one range.
  if p_preset is null or p_preset < 0 or p_preset >= public.hr_hunt_limit('presets') then
    return public.hr_note_rejection('hunt_preset_save', p_slot, jsonb_build_object('ok', false, 'error', 'bad_preset')); end if;
  v_name := public.hr_setup_name(p_name);
  if v_name is null then
    return public.hr_note_rejection('hunt_preset_save', p_slot, jsonb_build_object('ok', false, 'error', 'bad_preset_name')); end if;
  v_verb := 'hunt_preset_save:' || p_preset;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_preset_save', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('hunt_preset_save', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- Setups change in town (as Use does): a hunt runs on the set it entered with.
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection('hunt_preset_save', p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'session', v_s.id)); end if;
  -- SETUP-SLOTS (2027-02-28-setup-slots.sql): a new number at or past this hero's count. A setup already saved is never refused.
  v_r := public.hr_setup_locked(v_uid, p_slot, p_preset);
  if v_r is not null then return public.hr_note_rejection('hunt_preset_save', p_slot, v_r); end if;
  -- THE BAR: set N becomes the current bar (a copy when the hero is on another set; its grounds claim stays behind).
  v_from := public.hr_hunt_active_set(v_uid, p_slot);
  if v_from <> p_preset then
    select * into v_set from public.player_action_sets x where x.user_id = v_uid and x.slot = p_slot and x.preset = v_from;
    insert into public.player_action_sets as a (user_id, slot, preset, name, slots, options, updated_at)
      values (v_uid, p_slot, p_preset, v_name, coalesce(v_set.slots, '[]'::jsonb), coalesce(v_set.options, '{}'::jsonb) - 'grounds', now())
      on conflict (user_id, slot, preset) do update set name = excluded.name, slots = excluded.slots, options = excluded.options, updated_at = now();
  else
    insert into public.player_action_sets as a (user_id, slot, preset, name, slots, options, updated_at)
      values (v_uid, p_slot, p_preset, v_name, '[]'::jsonb, '{}'::jsonb, now())
      on conflict (user_id, slot, preset) do update set name = excluded.name, updated_at = now();
  end if;
  insert into public.player_hunt_presets as p (user_id, slot, preset, name, action_set, gear, pieces, restock, updated_at)
  values (v_uid, p_slot, p_preset, v_name, p_preset,
          coalesce((select jsonb_object_agg(e.equip_slot, e.item_id) from public.player_equipment e
                     where e.user_id = v_uid and e.slot = p_slot), '{}'::jsonb),
          coalesce((select jsonb_object_agg(e.equip_slot, tp.id::text) from public.player_equipment e
                      join public.trait_pieces tp on tp.user_id = e.user_id and tp.worn_slot = e.slot and tp.worn_equip_slot = e.equip_slot and tp.base = e.item_id
                     where e.user_id = v_uid and e.slot = p_slot), '{}'::jsonb),
          coalesce((select jsonb_object_agg(r.item_id, r.restock) from public.player_item_rules r
                     where r.user_id = v_uid and r.slot = p_slot and r.restock > 0), '{}'::jsonb),
          now())
  on conflict (user_id, slot, preset) do update
    set name = excluded.name, action_set = excluded.action_set, gear = excluded.gear, pieces = excluded.pieces, restock = excluded.restock, updated_at = now();
  insert into public.player_hunt_active as h (user_id, slot, action_set, updated_at) values (v_uid, p_slot, p_preset, now())
    on conflict (user_id, slot) do update set action_set = excluded.action_set, updated_at = now();
  v_r := jsonb_build_object('ok', true, 'preset', p_preset, 'hunt_presets', public.hr_hunt_presets_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
