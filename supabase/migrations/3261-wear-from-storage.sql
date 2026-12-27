-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3261-wear-from-storage.sql — EQUIP FROM STORAGE WITH A FULL INVENTORY: THE OLD PIECE TAKES THE SQUARE THE NEW ONE LEFT
--
-- STATUS: supabase/migration-notes/3261-wear-from-storage.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md, by this file's name.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. Heroes equips a stored piece in two presses of the server: out of Storage into the Inventory, then on. With every Inventory space taken the first is refused `bag_full`, though the hero
--   needs no space at all in the end: one piece goes on and one comes off (the second party audit, 2026-12-27, number 51). With Storage full too there was no order of presses that worked.
-- THE CALL. hr_bank_wear(p_slot, p_item, p_equip_slot, p_idem): one plain item, one unit, from the account's Storage onto the caller's own hero, in one transaction:
--   out of Storage (hr_bank_move_stack, the one body of a Storage move, let one stack past the cap for the length of this transaction), on (hr_apply's own equip: slot, Level, two hands), and what
--   came off goes to Storage only if the Inventory would otherwise end with more stacks than it had. All of it or none: a refusal of any part takes the others back.
-- THE RULE IT KEEPS: the Inventory ends with no more stacks than the hero's cap, or than it held before; Storage's own room is asked by hr_bank_move_stack as for any deposit.
-- WHO: a hero in town with no hunt and no job, or training (hr_company_wear_apply's rule: an equip stamps the clock a job is paid from). Any other hero answers `bag_full`, the answer it had before.
-- WHAT A CLIENT CAN MOVE: one unit it owns from its Storage to its own hero, and one worn piece of that hero to its Storage. No gold, no new unit, no other account. Three journal rows as today's
--   three presses write. A Rare is not a stack and is not read here.
-- EDGE: none. CLIENT: this file first; the page asks for it only where it was refused before.
-- REVERSIBLE: drop the function and its hr_client_rpc_baseline row.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_bank_wear(p_slot integer, p_item text, p_equip_slot text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
-- WEAR-FROM-STORAGE (3261-wear-from-storage.sql)
declare
  c_verb constant text := 'bank_wear';
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_s public.hunt_sessions%rowtype; v_st public.player_state%rowtype;
  v_was text; v_before int; v_after int;
begin
  if v_uid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not exists (select 1 from public.hr_item_slots i where i.item_id = p_item and i.equip_slot = p_equip_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'wrong_slot')); end if;
  v_verb := c_verb || ':' || p_item || ':' || p_equip_slot;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return case when v_r->>'ok' = 'true' then public.hr_state_of(v_uid, p_slot) || v_r else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not public.hr_rpc_gate('bank_move') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE LOCKS: the hero, then the account's Storage (hr_bank_move's order); the key read again under them.
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if v_st.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return case when v_r->>'ok' = 'true' then public.hr_state_of(v_uid, p_slot) || v_r else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if (case when v_s.id is null then v_st.active_kind is distinct from 'idle' else public.hr_hunt_away(v_s.hunt_id) end) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_st.bank_cap)); end if;

  select count(*) into v_before from public.player_inventory where user_id = v_uid and slot = p_slot;
  -- what comes off as a stack: never a Rare, which goes back to the account's own (hr_apply)
  select e.item_id into v_was from public.player_equipment e where e.user_id = v_uid and e.slot = p_slot and e.equip_slot = p_equip_slot
    and not exists (select 1 from public.trait_pieces p where p.user_id = v_uid and p.worn_slot = p_slot and p.worn_equip_slot = p_equip_slot and p.base = e.item_id);
  begin
    v_r := public.hr_bank_move_stack(v_uid, p_slot, p_item, 1, 'withdraw', greatest(v_before, v_st.bank_cap) + 1);
    if v_r is not null then raise exception using errcode = 'HRK61', message = 'refused'; end if;
    v_r := public.hr_apply(v_uid, p_slot, v_st.version, md5('bank_wear:' || p_idem::text)::uuid, jsonb_build_object('equip', jsonb_build_object(p_equip_slot, p_item),
             'journal', jsonb_build_object('kind', 'equip', 'intent', c_verb)));
    if coalesce(v_r->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRK61', message = 'refused'; end if;
    select count(*) into v_after from public.player_inventory where user_id = v_uid and slot = p_slot;
    if v_after > greatest(v_before, v_st.bank_cap) and v_was is not null then
      v_r := public.hr_bank_move_stack(v_uid, p_slot, v_was, 1, 'deposit', v_st.bank_cap);
      if v_r is not null then raise exception using errcode = 'HRK61', message = 'refused'; end if;
      select count(*) into v_after from public.player_inventory where user_id = v_uid and slot = p_slot;
    end if;
    if v_after > greatest(v_before, v_st.bank_cap) then
      v_r := jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_st.bank_cap); raise exception using errcode = 'HRK61', message = 'refused'; end if;
  exception when sqlstate 'HRK61' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_strip_nulls(v_r) || jsonb_build_object('ok', false));
  end;
  v_r := jsonb_strip_nulls(jsonb_build_object('ok', true, 'wore', p_item, 'off', v_was));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(v_uid, p_slot) || v_r;
end $fn$;
revoke all on function public.hr_bank_wear(integer, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_bank_wear(integer, text, text, uuid) to authenticated;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_bank_wear', 'p_slot integer, p_item text, p_equip_slot text, p_idem uuid', 'authenticated',
   'added 3261-wear-from-storage.sql: one unit the account holds in Storage onto the caller''s own hero, what came off to Storage when the Inventory has no space; no gold, no new unit')
on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4 SELF-CHECK ── (played: tests/wear-from-storage.mjs)
do $check$
begin
  if has_function_privilege('anon', 'public.hr_bank_wear(integer,text,text,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_bank_wear(integer,text,text,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_bank_move_stack(uuid,integer,text,bigint,text,integer)', 'execute') then raise exception 'WEAR-FROM-STORAGE §4: the grants are wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $check$;
