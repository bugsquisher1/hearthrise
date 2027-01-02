-- supabase/current/hr_store_buyback.sql: hr_store_buyback AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_store_buyback

CREATE OR REPLACE FUNCTION public.hr_store_buyback(p_slot integer, p_sale bigint, p_item text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'store_buyback';
  v_uid  uuid := auth.uid();
  v_verb text;
  v_r    jsonb;
  v_hunt public.hunt_sessions%rowtype;
  v_st   public.player_state%rowtype;
  v_line jsonb;
  v_m    jsonb;
  v_a    jsonb;
  v_id   uuid;
  v_why  text;
begin
  -- STORE-BUYBACK (1992-store-buyback.sql). SETTLE-BEFORE-MUTATE (hr_item_give's prelude).
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_sale is null or p_sale < 1 or p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_sale')); end if;
  v_verb := c_verb || ':' || p_sale || ':' || p_item;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'sales', public.hr_store_sales_of(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  v_hunt := public.hr_hunt_lock(v_uid, p_slot);
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_hunt.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_hunt.hunt_id, 'slot', p_slot)); end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;

  -- THE ACCOUNT'S SALE KEY (hr_piece_sell's), then the list as it stands under it: a line bought back by another hero is no longer on it
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  select e into v_line from jsonb_array_elements(public.hr_store_sales_of(v_uid)) e where e ->> 'sale' = p_sale::text and e ->> 'item' = p_item;
  if v_line is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'buyback_gone')); end if;
  -- HEARTH-MOLDS (2672-hearth-molds.sql): a mold is no catalogue item; its line is found on the seller's own sales below
  if p_item is distinct from 'hearth_mold' and not exists (select 1 from public.hr_items i where i.item_id = p_item) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item)); end if;

  begin
    if jsonb_typeof(v_line -> 'piece') = 'object' then
      -- A RARE, from its own sale's row: the piece first (the envelope holds it), then the gold; a refused debit undoes it
      select l.meta into v_m from public.player_ledger l
       where l.user_id = v_uid and l.id = p_sale and l.gold > 0 and l.at > now() - interval '2 hours' and l.intent like 'piece\_sell:%';
      v_id := (v_m ->> 'piece')::uuid;
      perform set_config('hr.buyback', 'on', true);   -- hr_life_rare counts every Signature that lands; this one was counted when it was found (§5)
      insert into public.trait_pieces (id, user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values (v_id, v_uid, (v_m ->> 'found_by')::int, v_m ->> 'base', v_m ->> 'slot', (v_m ->> 'il')::int, v_m ->> 'rarity', v_m -> 'traits', v_m ->> 'signature',
                v_m ->> 'ground', (v_m ->> 'step')::int, (v_m ->> 'depth')::int, (v_m ->> 'inst')::uuid, (v_m ->> 'unit')::int, (v_m ->> 'at_ms')::bigint);
      perform set_config('hr.buyback', 'off', true);
      delete from public.trait_piece_seats where piece_id = v_id;
      if coalesce((v_m ->> 'rerolls')::int, 0) > 0 then
        insert into public.trait_rerolls (piece_id, user_id, times) values (v_id, v_uid, (v_m ->> 'rerolls')::int); end if;
    end if;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_strip_nulls(jsonb_build_object(
             'gold', -(v_line ->> 'gold')::bigint,
             'items', case when v_id is null then jsonb_build_object(p_item, (v_line ->> 'qty')::bigint) end,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', c_verb, 'sale', p_sale, 'item', p_item, 'qty', (v_line ->> 'qty')::bigint, 'piece', v_id)))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRP92', message = 'store_buyback: hr_apply refused'; end if;
  exception when sqlstate 'HRP92' then
    return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
  when unique_violation or foreign_key_violation then
    get stacked diagnostics v_why = constraint_name;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'buyback_gone', 'state', sqlstate, 'constraint', v_why));
  end;
  return v_a || jsonb_build_object('sales', public.hr_store_sales_of(v_uid));   -- hr_apply's envelope (rule 11)
end $function$;
