-- supabase/current/hr_piece_sell.sql: hr_piece_sell AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_piece_sell

CREATE OR REPLACE FUNCTION public.hr_piece_sell(p_slot integer, p_piece uuid, p_gold bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype;
  v_bid bigint; v_max int; v_n int; v_a jsonb;
begin
  -- PIECE-VERBS (1072-piece-verbs.sql): the store buys one free piece of the account at the server's price; the row is deleted and
  -- the gold credited in one transaction (hr_apply { gold }), journalled through hero p_slot with the piece as it was.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_gold is null or p_gold < 0 or p_gold > 1000000000000 then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'piece_sell:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_sell', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_sell', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE ACCOUNT'S SALE KEY: the day's count below is exact across the account's heroes (taken after the hero, before the piece)
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.worn_slot is not null then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn',
      'worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot))); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out before it is sold
  if v_p.locked then return public.hr_note_rejection('piece_sell', p_slot, public.hr_piece_lock_refusal(v_p)); end if;   -- RARE-LOCK (2950-rare-lock.sql)
  if v_p.stored then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_stored')); end if;
  if v_p.escrow is not null then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed')); end if;
  -- HEARTH-MOLDS (2672-hearth-molds.sql): the parts in a mold are never sold with it
  if exists (select 1 from public.hearth_molds m where m.piece_id = v_p.id and m.parts <> '{}'::jsonb) then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'mold_holds_parts')); end if;
  v_bid := public.hr_piece_bid(v_p);   -- SIGNATURE-PRICE (2836-signature-own-price.sql)
  if v_bid is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'not_sellable')); end if;
  if v_bid <> p_gold then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'gold', v_bid)); end if;
  -- THE DAY FUSE: the account's piece sales since the UTC day began, from the append-only ledger (its gold index)
  select r.sell_day into v_max from public.hr_piece_value_rules r where r.id;
  select count(*)::int into v_n from public.player_ledger l
   where l.user_id = v_uid and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%';
  if v_max is null or v_n >= v_max then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'sell_day_cap', 'sold', v_n, 'max', v_max)); end if;
  v_n := coalesce((select t.times from public.trait_rerolls t where t.piece_id = v_p.id), 0);   -- the delete below takes the count with it
  -- THE SALE: the row first (so the envelope hr_apply answers no longer holds it), then the gold; a refused credit undoes the delete
  begin
    delete from public.trait_pieces where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', v_bid,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'piece_sell', 'piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot,
                                                                      'rarity', v_p.rarity, 'traits', v_p.traits, 'signature', v_p.signature,
                                                                      'il', v_p.item_level, 'ground', v_p.hunt_id, 'depth', v_p.depth,
                                                                      'found_by', v_p.found_slot, 'at_ms', v_p.at_ms, 'unit_gold', v_bid,
                                                                      -- STORE-BUYBACK (1992-store-buyback.sql): what a buyback needs beside it
                                                                      'step', v_p.step, 'inst', v_p.instance_id, 'unit', v_p.kill_unit, 'rerolls', v_n))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRP72', message = 'piece_sell: hr_apply refused'; end if;
  exception when sqlstate 'HRP72' then
    return public.hr_note_rejection('piece_sell', p_slot, v_a || jsonb_build_object('ok', false));
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the piece gone, the purse paid
end $function$;
