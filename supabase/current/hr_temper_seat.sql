-- supabase/current/hr_temper_seat.sql: hr_temper_seat AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_temper_seat

CREATE OR REPLACE FUNCTION public.hr_temper_seat(p_slot integer, p_equip_slot text, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ver bigint; r public.hr_temper_rules%rowtype; t public.hero_temper%rowtype;
  v_il int; v_tier int; v_price bigint; v_a jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('temper_steps') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if not exists (select 1 from public.hr_temper_slots where equip_slot = p_equip_slot) then
    return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'bad_equip_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 0 or p_price > 1000000000000 then return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'temper_seat:' || p_equip_slot || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('temper_seat', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('temper_seat', p_slot, v_r); end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): every settle reads a seat (hr_perks_of): seated in town only.
  v_r := public.hr_hunt_open_refusal('temper_seat', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into r from public.hr_temper_rules where id = 1;
  select * into t from public.hero_temper where user_id = v_uid and slot = p_slot and equip_slot = p_equip_slot;
  if coalesce(t.rank, 0) = 0 then return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'nothing_to_seat')); end if;
  v_il := public.hr_worn_level(v_uid, p_slot, p_equip_slot);
  if v_il is null then return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'no_piece')); end if;
  v_tier := v_il / r.tier_steps;
  if v_tier <= t.seated_tier then return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'already_seated')); end if;
  v_price := public.hr_temper_seat_price(p_equip_slot, t.rank, v_il);
  if v_price <> p_price then
    return public.hr_note_rejection('temper_seat', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'temper_steps', public.hr_temper_steps_view(v_uid, p_slot))); end if;
  v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
           'gold', -v_price,
           'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                         'meta', jsonb_build_object('reason', 'temper_seat', 'equip_slot', p_equip_slot, 'rank', t.rank,
                                                                    'tier_before', t.seated_tier, 'tier_after', v_tier, 'item_level', v_il))));
  if coalesce(v_a->>'ok', 'false') <> 'true' then return public.hr_note_rejection('temper_seat', p_slot, v_a || jsonb_build_object('ok', false)); end if;
  if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', true, 'replayed', true); end if;
  update public.hero_temper set seated_tier = v_tier, updated_at = now() where user_id = v_uid and slot = p_slot and equip_slot = p_equip_slot;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_price, 'tier', v_tier, 'envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
