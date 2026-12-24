-- ════════════════════════════════════════════════════════════════════════
-- 2343-chests-to-storage.sql — A HEARTH CHEST PAYS INTO STORAGE WHEN THE BAG IS FULL.
--   (the owner, 2026-12-24: "just send it to storage if there's no room")
--
-- STATUS: supabase/migration-notes/2343-chests-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-343.
-- ORDER: after 2342 (its helpers). One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: after it (the new refusal's words).
--
-- WHY. A full bag refused the press, for a key the hero already held.
-- WHAT. hr_chest_open checks the worst case of the press against the bag and Storage together, before any roll as before. Storage's rows are written
--   before hr_apply takes the purse, inside the same day's item budget.
-- EXPLOIT SURFACE: as 2342. A refusal still says nothing of a roll: it comes before one.
-- REVERSIBLE: restate the bodies the pins name.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_chest_open(integer,text,text,integer,integer,uuid)

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_sig constant text := 'public.hr_chest_open(integer,text,text,integer,integer,uuid)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '7cb1f5d7c111d631c7143d1274bae2cd' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from '0c613f06b63c2ca6b7286ab09b8d4b64' then raise exception 'CHEST-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$  v_sig_on boolean; v_sroll int;$was$, $now$  v_room jsonb; v_over int; v_lost int;  -- CHEST-ROOM (2343-chests-to-storage.sql)
  v_sig_on boolean; v_sroll int;$now$),
    (2, $was$  -- THE BAG, BEFORE ANY ROLL: the worst case$was$, $now$  -- CHEST-ROOM (2343-chests-to-storage.sql; the owner, 2026-12-24): what the bag has no space for goes to the account's Storage, so the
  -- press is refused only when the bag and Storage together lack the room (hr_room_split sends the kinds Storage holds there first, so only a kind
  -- neither holds needs a space).
  -- THE ROOM, BEFORE ANY ROLL: the worst case$now$),
    (3, $was$             where not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = h.item))::int
$was$, $now$             where not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = h.item)
               and not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = h.item))::int
$now$),
    (4, $was$                              and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = o.item_id))::int)
           - case when (v_keys->>'bag')::bigint between 1 and v_rest then 1 else 0 end;
  if v_new > 0 and v_stacks + v_new > v_cap then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'stacks', v_stacks, 'cap', v_cap, 'need', v_new)); end if;
$was$, $now$                              and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = o.item_id)
                              and not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = o.item_id))::int);
  v_lost := case when (v_keys->>'bag')::bigint between 1 and v_rest then 1 else 0 end;   -- the key's stack, emptied by the press
  v_over := v_new - greatest(0, coalesce(v_cap, 0) - (v_stacks - v_lost));
  if v_over > 0 and public.hr_storage_room_used(v_uid) + v_over > public.hr_storage_room_cap(v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'stacks', v_stacks, 'cap', v_cap, 'need', v_new)); end if;
  -- and the day's item limit (hr_apply's), for the most these keys could hold
  v_a := public.hr_day_budget_check(v_uid, p_slot, 0, 0, p_count * (v_k.cinders + v_k.salts_qty + v_k.food_qty + 2)::bigint, 0);
  if v_a is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'daily_budget', 'detail', v_a)); end if;
$now$),
    (5, $was$    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'items', v_haul,
$was$, $now$    -- CHEST-ROOM: the split, Storage's part written and journalled here (inside the day's budget), the bag's part through hr_apply
    v_room := public.hr_room_split(v_uid, p_slot, v_haul, 0);
    if v_room is null then
      raise exception using errcode = 'HR001', message = jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'cap', v_cap)::text; end if;
    v_a := public.hr_storage_land(v_uid, p_slot, v_room->'storage', 'hunt', v_verb, jsonb_build_object('reason', c_verb, 'chest', p_chest, 'key', v_k.key_id));
    if v_a is not null then raise exception using errcode = 'HR001', message = v_a::text; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'items', v_room->'bag',
$now$),
    (6, $was$                                'opens_total', v_l.opens + p_count);
$was$, $now$                                'opens_total', v_l.opens + p_count)
             || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_room->'storage') else '{}'::jsonb end;
$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'CHEST-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '7cb1f5d7c111d631c7143d1274bae2cd' then raise exception 'CHEST-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;


-- ── §4 SELF-CHECK: the room is judged before any roll, and what does not fit is written to Storage. tests/tower-chest.mjs plays it. ──
do $chk$
declare v_src text := (select prosrc from pg_proc where oid = 'public.hr_chest_open(integer,text,text,integer,integer,uuid)'::regprocedure);
begin
  if not (position('bag_and_storage_full' in v_src) between 1 and position('CHEST-ROOM: the split' in v_src)
          and position('hr_storage_land(' in v_src) between 1 and position('hr_apply(v_uid' in v_src)) then
    raise exception 'CHECK: the chest''s room is not judged first, or Storage is written after the purse'; end if;
  if has_function_privilege('anon', 'public.hr_chest_open(integer,text,text,integer,integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_chest_open(integer,text,text,integer,integer,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_storage_land(uuid,integer,jsonb,text,text,jsonb)', 'execute') then
    raise exception 'CHECK: a grant moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
