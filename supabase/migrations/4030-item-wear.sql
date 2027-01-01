-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/4030-item-wear.sql — A PIECE ONE HERO CARRIES GOES ON ANOTHER OF YOUR HEROES IN ONE CALL, ALL OF IT OR NONE
--
-- STATUS: supabase/migration-notes/4030-item-wear.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md, by this file's name.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. Giving a plain piece and equipping it were two calls: a full Inventory refused the give though the hero needs no space in the end, and a second call
--   that failed left the piece in the wrong bag, not worn. Tyler, 2026-12-28: an upgrade should not take eleven presses to reach your own hero.
-- THE CALL. hr_item_wear(p_slot, p_from_slot, p_item, p_ops, p_idem): one unit of p_item from hero p_from_slot's Inventory onto hero p_slot, both the caller's.
--   p_ops is the equip the page would send ({ slot: item or null }, 1 to 3 slots): exactly one slot takes p_item, another may only be emptied (two hands) or be
--   the ammunition slot, loaded from the wearer's own bag. hr_apply judges slot, Level, hands and ownership as for any equip.
-- THE RULE IT KEEPS: the wearer's Inventory ends with no more stacks than its cap, or than it held before. What came off and has no space goes to Storage
--   (hr_bank_move_stack), and with no room there either nothing moves.
--   Two pieces off for one on (a two-handed weapon over weapon and shield) need one free space in the wearer's bag: hr_apply answers bag_full without it.
-- WHO: both heroes in town, training or not (hr_item_give's rule since 2730), and the wearer with no Work job (hr_bank_wear's: an equip stamps the clock a job
--   is paid from). A wearer with a job answers `busy`, and the page then gives and equips in two calls, as before.
-- REFUSALS, nothing moved: settle_first · not_signed_in · bad_slot · same_hero · bad_idem · bad_intent · unknown_item · wrong_slot · intent_mismatch · rate_limited ·
--   no_character · no_target · hunt_open { slot } · busy { slot } · insufficient_item · bag_full · bank_full · hr_apply's own (requirement_not_met, two_handed).
-- ANSWER: the wearer's envelope || { ok, wore, from_slot, off: [what came off], stored: [of those, what went to Storage] }.
-- LOCKS: the two heroes, lower slot first (hr_item_give's order), then the account's Storage key (every verb takes a hero before it).
-- WHAT A CLIENT CAN MOVE: one unit between two heroes of its own account, and worn pieces of the wearer to its bag or the account's Storage. No gold, no new
--   unit, no other account. An item lock does not stop it, as it does not stop hr_item_give or an equip: a lock is against losing an item.
-- EDGE: none. CLIENT: this file first. REVERSIBLE: drop the function and its hr_client_rpc_baseline row.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_item_wear(p_slot integer, p_from_slot integer, p_item text, p_ops jsonb, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
-- ITEM-WEAR (4030-item-wear.sql)
declare
  c_verb constant text := 'item_wear';
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_s public.hunt_sessions%rowtype; v_st public.player_state%rowtype;
  v_x int; v_have bigint; v_before int; v_after int; v_off text[]; v_stored text[] := '{}'::text[]; v_was text; v_eq text;
begin
  v_r := public.hr_settle_first_noted(c_verb, v_uid, p_from_slot);
  if v_r is not null then return v_r; end if;
  v_r := public.hr_settle_first_noted(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or p_from_slot is null or p_from_slot < 0 or p_from_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_slot = p_from_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'same_hero')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_item is null or p_item !~ '^[a-z0-9_]{1,64}$' or p_ops is null or jsonb_typeof(p_ops) <> 'object' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if (select count(*) from jsonb_object_keys(p_ops)) not between 1 and 3
     or (select count(*) from jsonb_each_text(p_ops) o where o.value = p_item) <> 1
     or exists (select 1 from jsonb_each(p_ops) o where jsonb_typeof(o.value) not in ('string', 'null')
                 or (jsonb_typeof(o.value) = 'string' and o.value #>> '{}' <> p_item and o.key <> 'ammo')) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not exists (select 1 from public.hr_items i where i.item_id = p_item) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_item)); end if;
  select o.key into v_eq from jsonb_each_text(p_ops) o where o.value = p_item;
  if v_eq = 'ammo' or not exists (select 1 from public.hr_item_slots i where i.item_id = p_item and i.equip_slot = v_eq) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'wrong_slot')); end if;

  v_verb := c_verb || ':' || p_from_slot || ':' || p_item || ':' || md5(p_ops::text);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return case when v_r->>'ok' = 'true' then public.hr_state_of(v_uid, p_slot) || v_r else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not public.hr_rpc_gate('bank_move') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE LOCKS, lower slot first; the key read again under them
  foreach v_x in array array[least(p_slot, p_from_slot), greatest(p_slot, p_from_slot)] loop
    v_s := public.hr_hunt_lock(v_uid, v_x);
    select * into v_st from public.player_state where user_id = v_uid and slot = v_x for update;
    if v_st.user_id is null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', case when v_x = p_slot then 'no_target' else 'no_character' end)); end if;
    if v_s.id is not null and public.hr_hunt_away(v_s.hunt_id) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_open', 'hunt', v_s.hunt_id, 'slot', v_x)); end if;
    if v_x = p_slot and v_s.id is null and v_st.active_kind is distinct from 'idle' then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'busy', 'slot', v_x)); end if;
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return case when v_r->>'ok' = 'true' then public.hr_state_of(v_uid, p_slot) || v_r else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;

  select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_from_slot and item_id = p_item for update;
  if coalesce(v_have, 0) < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item', 'item_id', p_item, 'have', 0, 'need', 1)); end if;
  select count(*) into v_before from public.player_inventory where user_id = v_uid and slot = p_slot;
  -- what comes off as a stack: never a Rare, which goes back to the account's own (hr_apply)
  select coalesce(array_agg(e.item_id order by e.equip_slot), '{}'::text[]) into v_off from public.player_equipment e
   where e.user_id = v_uid and e.slot = p_slot and e.equip_slot <> 'ammo' and p_ops ? e.equip_slot
     and not exists (select 1 from public.trait_pieces p where p.user_id = v_uid and p.worn_slot = p_slot and p.worn_equip_slot = e.equip_slot and p.base = e.item_id);
  begin
    -- (1) from the giver's bag to the wearer's, one unit, its two journal rows as hr_item_give writes them
    if v_have = 1 then delete from public.player_inventory where user_id = v_uid and slot = p_from_slot and item_id = p_item;
    else update public.player_inventory set qty = qty - 1 where user_id = v_uid and slot = p_from_slot and item_id = p_item; end if;
    insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, p_slot, p_item, 1)
      on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta)
      select v_uid, g.slot, 'bank', g.intent, p_item, g.qty, jsonb_build_object('give', true, 'from_slot', p_from_slot, 'to_slot', p_slot, 'qty', 1)
        from (values (p_from_slot, 'bank_give', -1), (p_slot, 'bank_take', 1)) g(slot, intent, qty);
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_from_slot;
    -- (2) on
    v_r := public.hr_apply(v_uid, p_slot, v_st.version, md5('item_wear:' || p_idem::text)::uuid,
             jsonb_build_object('equip', p_ops, 'journal', jsonb_build_object('kind', 'equip', 'intent', c_verb)));
    if coalesce(v_r->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRW91', message = 'refused'; end if;
    -- (3) what came off and has no space, to Storage
    foreach v_was in array v_off loop
      select count(*) into v_after from public.player_inventory where user_id = v_uid and slot = p_slot;
      exit when v_after <= greatest(v_before, v_st.bank_cap);
      v_r := public.hr_bank_move_stack(v_uid, p_slot, v_was, 1, 'deposit', v_st.bank_cap);
      if v_r is not null then raise exception using errcode = 'HRW91', message = 'refused'; end if;
      v_stored := v_stored || v_was;
    end loop;
    select count(*) into v_after from public.player_inventory where user_id = v_uid and slot = p_slot;
    if v_after > greatest(v_before, v_st.bank_cap) then
      v_r := jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_st.bank_cap); raise exception using errcode = 'HRW91', message = 'refused'; end if;
  exception when sqlstate 'HRW91' then
    -- hr_apply calls a full bag bank_full: said as what it is
    if v_r->>'error' = 'bank_full' and v_r ? 'stacks' then v_r := jsonb_build_object('error', 'bag_full', 'cap', v_st.bank_cap); end if;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_strip_nulls(v_r) || jsonb_build_object('ok', false));
  end;
  v_r := jsonb_build_object('ok', true, 'wore', p_item, 'from_slot', p_from_slot, 'off', to_jsonb(v_off), 'stored', to_jsonb(v_stored));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(v_uid, p_slot) || v_r;
end $fn$;
revoke all on function public.hr_item_wear(integer, integer, text, jsonb, uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_item_wear(integer, integer, text, jsonb, uuid) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_item_wear', 'p_slot integer, p_from_slot integer, p_item text, p_ops jsonb, p_idem uuid', 'authenticated',
   'added 4030-item-wear.sql: one unit in one of the caller''s heroes'' bags onto another of the caller''s heroes, what came off to that hero''s bag or Storage; no gold, no new unit, no other account')
on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4 SELF-CHECK ── (played: tests/item-wear.mjs)
do $check$
begin
  if has_function_privilege('anon', 'public.hr_item_wear(integer,integer,text,jsonb,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_item_wear(integer,integer,text,jsonb,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)', 'execute') then
    raise exception 'ITEM-WEAR §4: the grants are wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $check$;
