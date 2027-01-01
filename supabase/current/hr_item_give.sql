-- supabase/current/hr_item_give.sql: hr_item_give AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_item_give

CREATE OR REPLACE FUNCTION public.hr_item_give(p_slot integer, p_to_slot integer, p_item text, p_qty bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_max_move constant bigint := 1000000;   -- hr_bank_move's per-call blast radius
  c_verb     constant text := 'item_give';
  v_uid    uuid := auth.uid();
  v_lo     int;
  v_hi     int;
  v_s      public.hunt_sessions%rowtype;
  v_from   public.player_state%rowtype;
  v_to     public.player_state%rowtype;
  v_cached jsonb;
  v_intent text;
  v_have   bigint;
  v_stacks int;
begin
  -- ITEM-GIVE (1456-item-give.sql). SETTLE-BEFORE-MUTATE for each hero (the bank verb's prelude).
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_to_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or p_to_slot is null or p_to_slot < 0 or p_to_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_slot = p_to_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'same_hero')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_qty is null or p_qty < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_qty')); end if;
  if p_qty > c_max_move then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'qty_clamp', 'limit', c_max_move)); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item)); end if;

  -- IDEMPOTENCY: the intent names the taker, the item and the count; another ask under the same key is intent_mismatch.
  v_intent := c_verb || ':' || p_to_slot || ':' || p_item || ':' || p_qty;
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_intent);
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return public.hr_state_of(v_uid, p_slot) || (v_cached - 'version' - 'to_version') || jsonb_build_object('replayed', true); end if;

  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  if not exists (select 1 from public.hr_items where item_id = p_item) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item)); end if;

  -- THE TWO HEROES, LOWER SLOT FIRST: each its advisory key, its row and its open hunt (hr_hunt_lock), then the row FOR UPDATE.
  v_lo := least(p_slot, p_to_slot);
  v_hi := greatest(p_slot, p_to_slot);
  v_s := public.hr_hunt_lock(v_uid, v_lo);
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id, 'slot', v_lo)); end if;
  v_s := public.hr_hunt_lock(v_uid, v_hi);
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id, 'slot', v_hi)); end if;
  perform 1 from public.player_state where user_id = v_uid and slot in (v_lo, v_hi) order by slot for update;
  select * into v_from from public.player_state where user_id = v_uid and slot = p_slot;
  if v_from.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_to from public.player_state where user_id = v_uid and slot = p_to_slot;
  if v_to.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_target')); end if;

  -- THE GIVER'S ROW (this select-for-update IS the ownership check)
  select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item for update;
  if coalesce(v_have, 0) < p_qty then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item', 'item_id', p_item,
      'have', coalesce(v_have, 0), 'need', p_qty)); end if;
  -- THE TAKER'S BAG FUSE (hr_bank_move_stack's withdraw rule): only when this opens a NEW stack
  if not exists (select 1 from public.player_inventory where user_id = v_uid and slot = p_to_slot and item_id = p_item) then
    select count(*) into v_stacks from (
      select 1 from public.player_inventory where user_id = v_uid and slot = p_to_slot limit v_to.bank_cap + 1) s;
    if v_stacks >= v_to.bank_cap then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_to.bank_cap)); end if;
  end if;

  -- THE MOVE: nothing can refuse from here
  if v_have = p_qty then
    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = p_item;
  else
    update public.player_inventory set qty = qty - p_qty where user_id = v_uid and slot = p_slot and item_id = p_item;
  end if;
  insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, p_to_slot, p_item, p_qty)
    on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta) values
    (v_uid, p_slot, 'bank', 'bank_give', p_item, -p_qty, jsonb_build_object('give', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', p_qty)),
    (v_uid, p_to_slot, 'bank', 'bank_take', p_item, p_qty, jsonb_build_object('give', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', p_qty));

  -- BOTH HEROES' VERSIONS (each client reconciles on its own clock)
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot in (p_slot, p_to_slot);
  v_cached := jsonb_build_object('ok', true, 'item', p_item, 'qty', p_qty, 'to_slot', p_to_slot,
    'version', v_from.version + 1, 'to_version', v_to.version + 1);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_intent, v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(v_uid, p_slot) || v_cached;
end $function$;
