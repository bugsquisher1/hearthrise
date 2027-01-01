-- supabase/current/hr_piece_give.sql: hr_piece_give AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_piece_give

CREATE OR REPLACE FUNCTION public.hr_piece_give(p_slot integer, p_piece uuid, p_to_user uuid, p_to_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_p public.trait_pieces%rowtype; v_seat public.trait_piece_seats%rowtype;
  v_max int; v_n int; v_was jsonb; v_s int;
begin
  -- PIECE-GIVE (1267-piece-give.sql): one free Rare or Very Rare of the caller's account to a friend's hero that sat in the hunt when it
  -- dropped (the seats the trigger recorded then), the piece still as it dropped, within 48 h, once ever, three a day an account (and
  -- three received a day). Nothing is created or priced.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_to_user is null or p_to_user = v_uid or p_to_slot is null or p_to_slot < 0 or p_to_slot > 5 then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_target')); end if;
  v_verb := 'piece_give:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_give', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_give', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE ACCOUNT'S GIVE KEY: the day's count below is exact across the account's heroes (taken after the hero, before the piece)
  perform pg_advisory_xact_lock(hashtextextended('piece_give:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.rarity not in ('rare', 'very_rare', 'mold') then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_giftable', 'rarity', v_p.rarity)); end if;
  -- HEARTH-MOLDS (2672-hearth-molds.sql): an empty mold is given as a Rare is; one with parts in it is not
  if exists (select 1 from public.hearth_molds m where m.piece_id = v_p.id and m.parts <> '{}'::jsonb) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'mold_holds_parts')); end if;
  if v_p.worn_slot is not null then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn',
      'worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot))); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out before it is given
  if v_p.locked then return public.hr_note_rejection('piece_give', p_slot, public.hr_piece_lock_refusal(v_p)); end if;   -- RARE-LOCK (2950-rare-lock.sql)
  if v_p.stored then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_stored')); end if;
  if v_p.escrow is not null then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed')); end if;
  -- ONCE, EVER: a piece given before is never given again, by anyone
  if exists (select 1 from public.trait_piece_gifts g where g.piece_id = v_p.id) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_given')); end if;
  -- THE SEAT: that hero sat in the piece's instance at the drop, and the piece dropped for this account (the trigger's row)
  select * into v_seat from public.trait_piece_seats s
   where s.piece_id = v_p.id and s.to_user = p_to_user and s.to_slot = p_to_slot and s.user_id = v_uid;
  if v_seat.piece_id is null or not exists (select 1 from public.player_state ps where ps.user_id = p_to_user and ps.slot = p_to_slot) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_shared')); end if;
  if v_seat.until_at <= now() then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'give_expired',
      'until_ms', floor(extract(epoch from v_seat.until_at) * 1000)::bigint)); end if;
  -- STILL WHAT DROPPED (Security S-114 C-1): a carry-over rewrites base and item Level in place, onto a base the giver bought or made
  -- and paid to carry; only the piece the hunt found may cross to another account
  if v_p.base is distinct from v_seat.base or v_p.item_level is distinct from v_seat.item_level then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_changed')); end if;
  if not exists (select 1 from public.friend_links f where f.user_lo = least(v_uid, p_to_user) and f.user_hi = greatest(v_uid, p_to_user)) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_friend')); end if;
  if exists (select 1 from public.trait_pieces q where q.instance_id = v_p.instance_id and q.user_id = p_to_user and q.found_slot = p_to_slot
                and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_twin')); end if;
  -- THE DAY FUSE: the account's gives since the UTC day began, from the append-only gift rows, under the give key
  select r.day_max into v_max from public.hr_piece_give_rules() r;
  select count(*)::int into v_n from public.trait_piece_gifts g where g.from_user = v_uid and g.at >= public.hr_utc_day_start(now());
  if v_max is null or v_n >= v_max then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'give_day_cap', 'given', v_n, 'max', v_max)); end if;
  -- THE RECEIVER'S DAY FUSE: an account takes at most day_max gifts a UTC day from everyone (it caps receiving; one alt can still
  -- roughly double a main's Rares). The receiver's own key, taken after the giver's: 'piece_got:' never nests a 'piece_give:' key, so
  -- two friends giving each other never wait in a ring
  perform pg_advisory_xact_lock(hashtextextended('piece_got:' || p_to_user::text, 0));
  select count(*)::int into v_n from public.trait_piece_gifts g where g.to_user = p_to_user and g.at >= public.hr_utc_day_start(now());
  if v_n >= v_max then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'receive_day_cap', 'got', v_n, 'max', v_max)); end if;
  -- THE GIVE: the row changes owner (the kill index fences a twin the probe above missed), the seats go, the gift and both journals
  v_was := jsonb_build_object('piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity, 'traits', v_p.traits, 'il', v_p.item_level,
                              'ground', v_p.hunt_id, 'depth', v_p.depth, 'found_by', v_p.found_slot, 'at_ms', v_p.at_ms, 'instance', v_p.instance_id);
  begin
    update public.trait_pieces set user_id = p_to_user, found_slot = p_to_slot where id = v_p.id;
  exception when unique_violation then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_twin'));
  end;
  delete from public.trait_piece_seats where user_id = v_uid and piece_id = v_p.id;
  insert into public.trait_piece_gifts (piece_id, from_user, from_slot, to_user, to_slot) values (v_p.id, v_uid, p_slot, p_to_user, p_to_slot);
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta) values
    (v_uid, p_slot, 'trait', v_verb, v_p.base,
     v_was || jsonb_build_object('reason', 'piece_give', 'to', jsonb_build_object('user', p_to_user, 'slot', p_to_slot))),
    (p_to_user, p_to_slot, 'trait', 'piece_got:' || v_p.id, v_p.base,
     v_was || jsonb_build_object('reason', 'piece_got', 'from', jsonb_build_object('user', v_uid, 'slot', p_slot)));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true, 'piece', v_p.id, 'to', jsonb_build_object('user', p_to_user, 'slot', p_to_slot)), now())
    on conflict (user_id, intent_id) do nothing;
  -- THE RECEIVER'S OPEN SCREENS read themselves (a courtesy: no state in it; a closed one reads the piece at its next load)
  for v_s in select ps.slot from public.player_state ps where ps.user_id = p_to_user order by ps.slot loop
    perform public.hr_hero_nudge(p_to_user, v_s);
  end loop;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11: the giver's hero, the piece gone from its section
end $function$;
