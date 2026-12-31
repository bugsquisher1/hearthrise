-- supabase/current/hr_storage_chest_put.sql: hr_storage_chest_put AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_storage_chest_put

CREATE OR REPLACE FUNCTION public.hr_storage_chest_put(p_slot integer, p_chest text, p_items text[], p_pieces uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'storage_chest_put'; c_max constant int := 200;
  v_uid uuid := auth.uid(); v_items text[] := coalesce(p_items, '{}'); v_pieces uuid[] := coalesce(p_pieces, '{}');
  v_s public.hunt_sessions%rowtype; v_to text := nullif(p_chest, 'starter_chest'); v_room int; v_in int; v_item text; v_p record; v_why text;
  v_n int := 0; v_moved int := 0;
begin
  -- CHESTS-APART (1540-storage-chests-apart.sql): the caller's own stored stacks and free Rares into one of its chests, all or none.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if cardinality(v_items) + cardinality(v_pieces) not between 1 and c_max or coalesce(array_ndims(v_items), 1) <> 1 or coalesce(array_ndims(v_pieces), 1) <> 1
     or array_position(v_items, null) is not null or array_position(v_pieces, null) is not null
     or (select count(distinct x) from unnest(v_items) x) <> cardinality(v_items) or (select count(distinct x) from unnest(v_pieces) x) <> cardinality(v_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items', 'max', c_max)); end if;
  if cardinality(v_pieces) > 0 and not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_rpc_gate('bank_move') then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- RARE-STORAGE-TOWN (1627-rare-storage-town.sql): a hero out hunting is not at home, where Storage is (hr_bank_move_many's rule)
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id)); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_room := public.hr_storage_chest_room(v_uid, p_chest);
  if v_room is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_chest')); end if;
  -- EVERY STACK AND EVERY PIECE, locked and proved before any moves
  perform 1 from public.account_bank where user_id = v_uid and item_id = any (v_items) order by item_id for update;
  select x into v_item from unnest(v_items) with ordinality t(x, i)
   where not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = x) order by i limit 1;
  if found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_bank', 'item_id', left(v_item, 64))); end if;
  select count(*)::int into v_in from public.account_bank where user_id = v_uid and item_id = any (v_items) and chest_id is distinct from v_to;
  if v_in > 0 and v_in > v_room then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'chest_full', 'chest', p_chest, 'room', greatest(0, v_room))); end if;
  for v_p in select id, worn_slot, escrow, unopened from public.trait_pieces where user_id = v_uid and id = any (v_pieces) order by id for update loop
    v_n := v_n + 1;
    v_why := case when v_p.worn_slot is not null then 'piece_worn' when v_p.escrow is not null then 'piece_escrowed' when v_p.unopened then 'piece_sealed' end;
    if v_why is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_why, 'piece', v_p.id)); end if;
  end loop;
  if v_n <> cardinality(v_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  update public.account_bank set chest_id = v_to where user_id = v_uid and item_id = any (v_items) and chest_id is distinct from v_to;
  get diagnostics v_moved = row_count;
  update public.trait_pieces set stored = true, chest_id = v_to where user_id = v_uid and id = any (v_pieces) and (not stored or chest_id is distinct from v_to);
  get diagnostics v_n = row_count;
  if v_moved + v_n > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $function$;
