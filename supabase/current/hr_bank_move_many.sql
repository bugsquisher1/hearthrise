-- supabase/current/hr_bank_move_many.sql: hr_bank_move_many AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_bank_move_many

CREATE OR REPLACE FUNCTION public.hr_bank_move_many(p_slot integer, p_items jsonb, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_max_move  constant bigint := 1000000;   -- the single verb's per-call blast radius, a stack
  c_max_items constant int := 1000;         -- the depot fuse: more stacks than any bag or Storage holds
  c_verb      constant text := 'bank_move_many';
  v_uid    uuid := auth.uid();
  v_state  public.player_state%rowtype;
  v_s      public.hunt_sessions%rowtype;
  v_cached jsonb;
  v_verb   text;
  v_item   text;
  v_dir    text;
  v_qty    bigint;
  v_r      jsonb;
  v_n      int := 0;
  v_detail text;
  v_new_version bigint;
  v_chest  text;
  v_room   int;
  v_place  boolean;
  v_in     jsonb := '{}'::jsonb;   -- item -> units into Storage, and out of it
  v_out    jsonb := '{}'::jsonb;
begin
  -- CHESTS-APART (1540-storage-chests-apart.sql): RESTATED WHOLE. A deposit line may also name a chest: a NEW kind goes into it while it has room, else into the
  -- first chest with room (a bulk press spills, it never stops for one full chest). A kind already stored joins its own stack.
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;

  -- INPUT VALIDATION: a list of {item, dir, chest?}, nothing else, no item twice. The client value is only a request.
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;
  if jsonb_array_length(p_items) > c_max_items then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'too_many_items', 'max', c_max_items)); end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
              where jsonb_typeof(e) <> 'object'
                 or jsonb_typeof(e -> 'item') <> 'string' or (e ->> 'item') !~ '^[a-z0-9_]{1,64}$'
                 or jsonb_typeof(e -> 'dir') <> 'string' or (e ->> 'dir') not in ('deposit', 'withdraw')
                 or (e ? 'chest' and (jsonb_typeof(e -> 'chest') <> 'string' or e ->> 'dir' <> 'deposit'))
                 or (e - 'item' - 'dir' - 'chest') <> '{}'::jsonb)
     or (select count(distinct e ->> 'item') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_items')); end if;

  -- IDEMPOTENCY: the intent names its canonical list (jsonb text is canonical); a replayed key returns the first
  -- answer and moves nothing; a different list under the same key is intent_mismatch.
  v_verb := c_verb || ':' || left(md5(p_items::text), 16);
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;

  -- ONE token of the single verb's bucket for the whole call.
  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;

  -- Unknown ids refused against the SERVER catalogue, the first named.
  select e.v ->> 'item' into v_item
    from jsonb_array_elements(p_items) with ordinality as e(v, i)
   where not exists (select 1 from public.hr_items where item_id = e.v ->> 'item')
   order by e.i limit 1;
  if v_item is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_item)); end if;

  -- THE CHARACTER LOCK: its advisory key, its row, its open hunt (hr_hunt_lock) ...
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select * into v_state from public.player_state where user_id = v_uid and slot = p_slot for update;
  if v_state.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- A hero out hunting is not at home: Storage is (the Dispatch rule; CONFLICTS.md 2026-10-18 item 1).
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id)); end if;
  -- ... THEN THE ACCOUNT DEPOT LOCK (hr_bank_move's key, the same order: character -> depot -> rows).
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- KEY-UNDER-LOCK (1129-press-keys-hold.sql; Security review 2026-12-04 Part A F3): the key read again under the hero's lock and the
  -- depot's key. A resend that raced the first press waited here: it answers that press's decision (not the empty stack it would find).
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_cached is not null then
    return case when v_cached ->> 'error' = 'intent_mismatch' then public.hr_note_rejection(c_verb, p_slot, v_cached) else v_cached end; end if;

  -- THE STACKS, in list order, each seeing the state the ones before it left: exactly N single calls, in one
  -- subtransaction, so the first refusal unwinds every earlier stack and nothing is kept.
  begin
    perform set_config('hr.bank_press', 'on', true);   -- BANK-JOURNAL (2122-bank-journal.sql): this press writes one row for all its stacks, below
    for v_item, v_dir, v_chest in
      select e.v ->> 'item', e.v ->> 'dir', e.v ->> 'chest' from jsonb_array_elements(p_items) with ordinality as e(v, i) order by e.i
    loop
      if v_dir = 'deposit' then
        -- A lock keeps a stack in the bag: nothing bulk takes it (the vendor, the market, the loot filter, and this).
        if public.hr_item_locked(v_uid, p_slot, v_item) then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', v_item, 'index', v_n)::text; end if;
        select qty into v_qty from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item for update;
        if coalesce(v_qty, 0) < 1 then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'insufficient_item', 'item_id', v_item, 'have', 0, 'need', 1, 'index', v_n)::text; end if;
      else
        select qty into v_qty from public.account_bank where user_id = v_uid and item_id = v_item for update;
        if coalesce(v_qty, 0) < 1 then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'insufficient_bank', 'item_id', v_item, 'have', 0, 'need', 1, 'index', v_n)::text; end if;
      end if;
      -- THE WHOLE STACK, the server's own count, inside the single verb's blast radius.
      if v_qty > c_max_move then
        raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
          detail = jsonb_build_object('ok', false, 'error', 'qty_clamp', 'item_id', v_item, 'limit', c_max_move, 'index', v_n)::text; end if;
      v_place := v_chest is not null and not exists (select 1 from public.account_bank where user_id = v_uid and item_id = v_item);
      if v_chest is not null then
        v_room := public.hr_storage_chest_room(v_uid, v_chest);
        if v_room is null then
          raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
            detail = jsonb_build_object('ok', false, 'error', 'unknown_chest', 'item_id', v_item, 'index', v_n)::text; end if;
      end if;
      v_r := public.hr_bank_move_stack(v_uid, p_slot, v_item, v_qty, v_dir, v_state.bank_cap);
      if v_r is not null then
        raise exception using errcode = 'HR881', message = 'bank_move_many: refused',
          detail = (v_r || jsonb_build_object('item_id', v_item, 'index', v_n))::text; end if;
      if v_place and v_room > 0 then
        update public.account_bank set chest_id = nullif(v_chest, 'starter_chest') where user_id = v_uid and item_id = v_item; end if;
      v_n := v_n + 1;
      if v_dir = 'deposit' then v_in := v_in || jsonb_build_object(v_item, v_qty); else v_out := v_out || jsonb_build_object(v_item, v_qty); end if;
    end loop;
    perform set_config('hr.bank_press', '', true);
    -- THE JOURNAL (BANK-JOURNAL, 2122-bank-journal.sql): the press's one row a direction, every item and its count in it. qty is the units moved as the bag sees them.
    insert into public.player_ledger (user_id, slot, kind, intent, qty, meta)
      select v_uid, p_slot, 'bank', 'bank_' || d.dir, d.sign * (select sum(e.value::bigint) from jsonb_each_text(d.items) e)::bigint,
             jsonb_build_object('dir', d.dir, 'depot', 'account', 'items', d.items, 'stacks', (select count(*) from jsonb_object_keys(d.items)))
        from (values ('deposit', -1, v_in), ('withdraw', 1, v_out)) d(dir, sign, items) where d.items <> '{}'::jsonb;
  exception when sqlstate 'HR881' then
    -- Every stack above is unwound; the refusal names the one that stopped it. The key stays free.
    get stacked diagnostics v_detail = pg_exception_detail;
    return public.hr_note_rejection(c_verb, p_slot, v_detail::jsonb);
  end;

  -- VERSION BUMP of the ACTING character, once for the whole press.
  v_new_version := v_state.version + 1;
  update public.player_state set version = v_new_version, updated_at = now()
    where user_id = v_uid and slot = p_slot;

  v_cached := jsonb_build_object('ok', true, 'count', v_n, 'version', v_new_version);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return v_cached;
end $function$;
