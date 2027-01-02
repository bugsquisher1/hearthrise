-- supabase/current/hr_temper_rank.sql: hr_temper_rank AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_temper_rank

CREATE OR REPLACE FUNCTION public.hr_temper_rank(p_slot integer, p_equip_slot text, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'temper_rank';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ver bigint; r public.hr_temper_rules%rowtype; t public.hero_temper%rowtype;
  v_il int; v_tier int; v_next int; v_q jsonb; v_fee bigint; v_kits bigint; v_kit text; v_take jsonb; v_a jsonb; v_lv int;
begin
  -- TEMPER, THE NEXT RANK ON A SLOT (1063-flame-temper.sql; restated by 1071-tp-im-server.sql for the kit a band, D-14). The contract and
  -- the error taxonomy are this file's header, §2.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('temper_steps') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if not exists (select 1 from public.hr_temper_slots where equip_slot = p_equip_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_equip_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 0 or p_price > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'temper:' || p_equip_slot || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on the lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 C-2): every settle reads a rank (hr_perks_of): ranked in town only.
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into r from public.hr_temper_rules where id = 1;
  select * into t from public.hero_temper where user_id = v_uid and slot = p_slot and equip_slot = p_equip_slot;
  v_il := public.hr_worn_level(v_uid, p_slot, p_equip_slot);
  if v_il is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_piece')); end if;
  v_tier := v_il / r.tier_steps;
  if coalesce(t.rank, 0) > 0 and v_tier > t.seated_tier then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_seated', 'temper_steps', public.hr_temper_steps_view(v_uid, p_slot))); end if;
  if coalesce(t.rank, 0) >= r.ranks then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rank_max', 'rank', t.rank)); end if;
  v_lv := public.hr_level_of(v_uid, p_slot);
  v_next := coalesce(t.rank, 0) + 1;
  if v_next > public.hr_temper_rank_cap(v_lv) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rank_locked', 'next_at', v_next * r.rank_every)); end if;
  -- THE KIT IS THE WORN BAND'S (D-14): no row, or no item yet, is kits_owed. Never a rank for gold alone, never another band's kit.
  v_kit := public.hr_temper_kit_at(v_il);
  if v_kit is null or not exists (select 1 from public.hr_items where item_id = v_kit) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'kits_owed', 'band', v_tier)); end if;
  v_q := public.hr_temper_rank_quote(p_equip_slot, v_next, v_il);
  v_fee := (v_q->>'fee')::bigint; v_kits := (v_q->>'kits')::bigint;
  if v_fee <> p_price then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'temper_steps', public.hr_temper_steps_view(v_uid, p_slot))); end if;
  /* THE CHARGE, all or nothing: the kits (the bag, then the account's Storage), then the purse. A refusal after the take raises, and the
     block's rollback puts the kits back. */
  begin
    v_take := public.hr_materials_take(v_uid, p_slot, jsonb_build_object(v_kit, v_kits), true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRT71', message = 'temper: kits short'; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'temper', 'equip_slot', p_equip_slot, 'rank_before', coalesce(t.rank, 0),
                                                                      'rank_after', v_next, 'item_level', v_il, 'band', v_tier, 'level', v_lv,
                                                                      'kit', v_kit, 'kits', v_kits, 'took', v_take->'from'))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRT72', message = 'temper: hr_apply refused'; end if;
    -- A KEY THIS CALL DID NOT DECIDE moves nothing (never reached while the read above holds under the lock): the take goes back too.
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRT73', message = 'temper: replayed'; end if;
  exception
    when sqlstate 'HRT71' then return public.hr_note_rejection(c_verb, p_slot, v_take || jsonb_build_object('ok', false));
    when sqlstate 'HRT72' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRT73' then return jsonb_build_object('ok', true, 'replayed', true);
  end;
  insert into public.hero_temper as h (user_id, slot, equip_slot, rank, seated_tier) values (v_uid, p_slot, p_equip_slot, v_next, v_tier)
    on conflict (user_id, slot, equip_slot) do update
      set rank = excluded.rank, seated_tier = case when h.rank = 0 then excluded.seated_tier else h.seated_tier end, updated_at = now();
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_fee, 'rank', v_next, 'kit', v_kit, 'kits', v_kits,
                            'envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
