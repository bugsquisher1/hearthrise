-- supabase/current/hr_item_give_many.sql: hr_item_give_many AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_item_give_many

CREATE OR REPLACE FUNCTION public.hr_item_give_many(p_slot integer, p_to_slot integer, p_items jsonb, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_max_move  constant bigint := 1000000;   -- hr_item_give's per-stack blast radius
  c_max_items constant int := 200;
  c_verb      constant text := 'item_give_many';
  v_uid    uuid := auth.uid();
  v_lo     int;
  v_hi     int;
  v_s      public.hunt_sessions%rowtype;
  v_from   public.player_state%rowtype;
  v_to     public.player_state%rowtype;
  v_cached jsonb;
  v_intent text;
  v_bad    record;
  v_stacks int;
  v_n      int;
begin
  -- ITEM-GIVE-MANY (1991-item-give-many.sql). SETTLE-BEFORE-MUTATE for each hero (hr_item_give's prelude).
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

  -- INPUT VALIDATION: a list of {item, qty}, nothing else, no item twice, every count a whole number.
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  if jsonb_array_length(p_items) > c_max_items then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many_items', 'max', c_max_items)); end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
              where jsonb_typeof(e) <> 'object'
                 or coalesce(jsonb_typeof(e -> 'item'), '') <> 'string' or (e ->> 'item') !~ '^[a-z0-9_]{1,64}$'
                 or coalesce(jsonb_typeof(e -> 'qty'), '') <> 'number' or (e ->> 'qty') !~ '^[1-9][0-9]{0,8}$'
                 or (e - 'item' - 'qty') <> '{}'::jsonb)
     or (select count(distinct e ->> 'item') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  select e ->> 'item' as item into v_bad from jsonb_array_elements(p_items) e where (e ->> 'qty')::bigint > c_max_move limit 1;
  if found then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'qty_clamp', 'item_id', v_bad.item, 'limit', c_max_move)); end if;

  -- IDEMPOTENCY: the intent names the taker and the canonical list; another ask under the same key is intent_mismatch.
  v_intent := c_verb || ':' || p_to_slot || ':' || md5(p_items::text);
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_intent);
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return public.hr_state_of(v_uid, p_slot) || (v_cached - 'version' - 'to_version') || jsonb_build_object('replayed', true); end if;

  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  select e ->> 'item' as item into v_bad from jsonb_array_elements(p_items) e
   where not exists (select 1 from public.hr_items i where i.item_id = e ->> 'item') order by 1 limit 1;
  if found then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_bad.item)); end if;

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

  -- THE GIVER'S ROWS, locked in item order, then the first line it cannot fill
  perform 1 from public.player_inventory pi where pi.user_id = v_uid and pi.slot = p_slot
    and pi.item_id in (select e ->> 'item' from jsonb_array_elements(p_items) e) order by pi.item_id for update;
  select e ->> 'item' as item into v_bad from jsonb_array_elements(p_items) e where public.hr_item_locked(v_uid, p_slot, e ->> 'item') order by 1 limit 1;
  if found then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', v_bad.item)); end if;
  select e ->> 'item' as item, (e ->> 'qty')::bigint as need, coalesce(pi.qty, 0) as have into v_bad
    from jsonb_array_elements(p_items) e
    left join public.player_inventory pi on pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = e ->> 'item'
   where coalesce(pi.qty, 0) < (e ->> 'qty')::bigint order by 1 limit 1;
  if found then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item', 'item_id', v_bad.item, 'have', v_bad.have, 'need', v_bad.need)); end if;

  -- THE TAKER'S BAG FUSE (hr_item_give's rule, for all of them at once): only the NEW stacks count
  select count(*) into v_n from jsonb_array_elements(p_items) e
   where not exists (select 1 from public.player_inventory pi where pi.user_id = v_uid and pi.slot = p_to_slot and pi.item_id = e ->> 'item');
  if v_n > 0 then
    select count(*) into v_stacks from (
      select 1 from public.player_inventory where user_id = v_uid and slot = p_to_slot limit v_to.bank_cap + 1) s;
    if v_stacks + v_n > v_to.bank_cap then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_to.bank_cap)); end if;
  end if;

  -- THE MOVE: nothing can refuse from here. The taker first: the giver's rows are still whole to read.
  insert into public.player_inventory as pi (user_id, slot, item_id, qty)
    select v_uid, p_to_slot, e ->> 'item', (e ->> 'qty')::bigint from jsonb_array_elements(p_items) e order by 3
    on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
  delete from public.player_inventory pi using jsonb_array_elements(p_items) e
   where pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = e ->> 'item' and pi.qty = (e ->> 'qty')::bigint;
  update public.player_inventory pi set qty = pi.qty - (e ->> 'qty')::bigint from jsonb_array_elements(p_items) e
   where pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = e ->> 'item' and pi.qty > (e ->> 'qty')::bigint;
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
    select v_uid, w.slot, 'bank', w.intent, e ->> 'item', w.sign * (e ->> 'qty')::bigint,
           jsonb_build_object('give', true, 'many', true, 'from_slot', p_slot, 'to_slot', p_to_slot, 'qty', (e ->> 'qty')::bigint)
      from jsonb_array_elements(p_items) e cross join (values (p_slot, 'bank_give', -1), (p_to_slot, 'bank_take', 1)) as w(slot, intent, sign);

  -- BOTH HEROES' VERSIONS (each client reconciles on its own clock)
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot in (p_slot, p_to_slot);
  v_cached := jsonb_build_object('ok', true, 'count', jsonb_array_length(p_items), 'to_slot', p_to_slot,
    'version', v_from.version + 1, 'to_version', v_to.version + 1);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_intent, v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(v_uid, p_slot) || v_cached;
end $function$;
