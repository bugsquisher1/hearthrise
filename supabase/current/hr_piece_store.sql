-- supabase/current/hr_piece_store.sql: hr_piece_store AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_piece_store

CREATE OR REPLACE FUNCTION public.hr_piece_store(p_slot integer, p_pieces uuid[], p_stored boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare c_verb constant text := 'piece_store'; c_max constant int := 200; v_uid uuid := auth.uid(); v_p record; v_n int := 0; v_moved int; v_why text; v_s public.hunt_sessions%rowtype;
begin
  -- RARE-STORAGE (1512-rare-storage.sql): the caller's own free, opened pieces into Storage or out of it, all or none. Contract: the header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_stored is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_value')); end if;
  if p_pieces is null or array_ndims(p_pieces) is distinct from 1 or cardinality(p_pieces) > c_max or array_position(p_pieces, null) is not null
     or (select count(distinct x) from unnest(p_pieces) x) <> cardinality(p_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_pieces', 'max', c_max)); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- RARE-STORAGE-TOWN (1627-rare-storage-town.sql): Storage is in town, for a Rare as for a stack (hr_bank_move_many's rule)
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id)); end if;
  -- EVERY PIECE NAMED, locked in id order and proved before any moves
  for v_p in select id, worn_slot, worn_equip_slot, escrow, unopened from public.trait_pieces where user_id = v_uid and id = any (p_pieces) order by id for update loop
    v_n := v_n + 1;
    v_why := case when v_p.worn_slot is not null then 'piece_worn' when v_p.escrow is not null then 'piece_escrowed' when v_p.unopened then 'piece_sealed' end;
    if v_why is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_why, 'piece', v_p.id)
        || case when v_why = 'piece_worn' then jsonb_build_object('worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot)) else '{}'::jsonb end); end if;
  end loop;
  if v_n <> cardinality(p_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  update public.trait_pieces set stored = p_stored where user_id = v_uid and id = any (p_pieces) and stored is distinct from p_stored;
  get diagnostics v_moved = row_count;
  if v_moved > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $function$;
