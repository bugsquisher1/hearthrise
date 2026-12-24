-- ════════════════════════════════════════════════════════════════════════
-- 2346-shop-to-storage.sql — WHAT A SHOP PURCHASE OR A BUY-BACK CAN'T FIT IN THE BAG GOES TO STORAGE.
--   (the owner, 2026-12-24: "just send it to storage if there's no room")
--
-- STATUS: supabase/migration-notes/2346-shop-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-344.
-- ORDER: after 2342 (its hr_room_split and hr_storage_land). One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: after it.
--
-- WHY. A full bag refused a Shop purchase and a sale bought back.
-- WHAT. hr_apply, for those two intents only, lands in Storage what the bag has no space for, inside its own protected block, so the replay, the
--   version, the day's item limit, the item clamp and the purse are the ones it always had; the answer says what was `stored`.
-- EXPLOIT SURFACE: the two names are the server's own (shop-buy.js intentNameOf, hr_store_buyback), and hr_apply is the engine's alone. The price and
--   the count are untouched. Storage's key is taken after the hero's row and before the purse, the order every Storage delivery keeps.
-- REVERSIBLE: restate the body the pin names.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_apply(uuid,integer,bigint,uuid,jsonb)

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_sig constant text := 'public.hr_apply(uuid,integer,bigint,uuid,jsonb)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 in ('bd9da6aa99f735445f88205a013b01e0', '7e92f2a3537dc7f313a58182b042006d') then return; end if;   -- a second apply changes nothing, 2580's edit on top or not
  if v_md5 is distinct from '0dbd98d2b2e8441f760facf8df885cfa' then raise exception 'SHOP-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$  v_stacks_before int;$was$, $now$  v_stacks_before int;
  v_room jsonb; v_land jsonb;   -- SHOP-ROOM (2346-shop-to-storage.sql): where a purchase lands, { bag, storage }; Storage's refusal$now$),
    (2, $was$    -- BAG-OVER-CAP (2027-02-11-bag-over-cap.sql): counted before ANY write to the bag (the bench take below is the first).
$was$, $now$    -- SHOP-ROOM (2346-shop-to-storage.sql; the owner, 2026-12-24): a Shop purchase or a buy-back the bag has no space for goes to the account's
    -- Storage, and only with Storage full too is it refused. The intent's name is the server's (shop-buy.js, hr_store_buyback). Storage's part is
    -- written and journalled here, before the purse (the one lock order) and inside this block, so a refusal below undoes it with the rest; the delta
    -- keeps the bag's part. Every other delta stops at the cap as before (BAG-FULL-ENDS-HUNT).
    if v_this_intent ~ '^(shop_buy|store_buyback):' and jsonb_typeof(p_delta->'items') = 'object' then
      -- the items block's own refusals, asked here of the whole delta: below it holds the bag's part only
      if (select count(*) from jsonb_object_keys(p_delta->'items')) > c_max_item_kinds then perform public.hr_reject('too_many_item_kinds'); end if;
      v_room := public.hr_room_split(v_uid, v_slot, p_delta->'items', 0);
      if v_room is null then perform public.hr_reject('bag_and_storage_full', jsonb_build_object('cap', v_st.bank_cap)); end if;
      if exists (select 1 from public.hr_hearthfind_items h where v_room->'storage' ? h.item_id) then
        perform public.hr_reject('bad_hearthfind', jsonb_build_object('why', 'a hearthfind trophy cannot be minted through items')); end if;
      if v_room->'storage' <> '{}'::jsonb then
        if exists (select 1 from jsonb_each_text(v_room->'storage') t where t.value::bigint > c_max_item_delta) then
          perform public.hr_reject('item_clamp'); end if;
        v_land := public.hr_storage_land(v_uid, v_slot, v_room->'storage', p_delta #>> '{journal,kind}', v_this_intent, p_delta #> '{journal,meta}');
        if v_land is not null then perform public.hr_reject(v_land->>'error', v_land - 'ok' - 'error'); end if;
        p_delta := jsonb_set(p_delta, '{items}', v_room->'bag');
      end if;
    end if;

    -- BAG-OVER-CAP (2027-02-11-bag-over-cap.sql): counted before ANY write to the bag (the bench take below is the first).
$now$),
    (3, $was$    if v_hf_out is not null then
      v_out := jsonb_set$was$, $now$    if v_room->'storage' <> '{}'::jsonb then   -- SHOP-ROOM: what went to Storage, for the receipt
      v_out := v_out || jsonb_build_object('stored', v_room->'storage');
    end if;
    if v_hf_out is not null then
      v_out := jsonb_set$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'SHOP-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from 'bd9da6aa99f735445f88205a013b01e0' then raise exception 'SHOP-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;


-- ── §4 SELF-CHECK, executed and rolled back: a purchase for a full bag, with Storage full, with one space, and one no purse can pay ──
do $chk$
declare v_u uuid := gen_random_uuid(); v jsonb; v_g text; v_cap int; v_d jsonb;
  v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    select i.item_id into v_g from public.hr_items i where not exists (select 1 from public.hr_chest_keys k where k.item_id = i.item_id) order by i.item_id limit 1;
    v_d := jsonb_build_object('gold', -100, 'items', jsonb_build_object(v_g, 3), 'journal', jsonb_build_object('kind', 'shop', 'intent', 'shop_buy:chk:3'));
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot, bank_cap) values (v_u, 0, 1);
    insert into public.account_wallet (user_id, gold) values (v_u, 150) on conflict (user_id) do update set gold = excluded.gold;
    insert into public.player_inventory (user_id, slot, item_id, qty) select v_u, 0, i.item_id, 1 from public.hr_items i where i.item_id <> v_g order by i.item_id limit 1;
    v_cap := public.hr_storage_room_cap(v_u);
    insert into public.account_bank (user_id, item_id, qty) select v_u, i.item_id, 1 from public.hr_items i where i.item_id <> v_g order by i.item_id limit v_cap;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_apply(v_u, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(), v_d);
    if v->>'error' is distinct from 'bag_and_storage_full' or public.hr_purse_of(v_u) <> 150 then
      raise exception 'CHECK: with the bag and Storage full a purchase answered % (want bag_and_storage_full, nothing paid)', left(v::text, 300); end if;
    delete from public.account_bank where user_id = v_u and item_id = (select min(b.item_id) from public.account_bank b where b.user_id = v_u);
    v := public.hr_apply(v_u, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(), v_d);
    if v->>'ok' is distinct from 'true' or v->'stored' is distinct from jsonb_build_object(v_g, 3) or public.hr_purse_of(v_u) <> 50
       or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_g) is distinct from 3
       or exists (select 1 from public.player_inventory i where i.user_id = v_u and i.item_id = v_g) then
      raise exception 'CHECK: with one space in Storage a purchase answered %', left(v::text, 300); end if;
    v := public.hr_apply(v_u, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(), v_d);
    if v->>'error' is distinct from 'insufficient_gold' or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_g) <> 3 then
      raise exception 'CHECK: a purchase the purse can''t pay left goods in Storage: %', left(v::text, 300); end if;
    v := public.hr_apply(v_u, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(),
           jsonb_build_object('items', jsonb_build_object(v_g, 1), 'journal', jsonb_build_object('kind', 'admin', 'intent', 'chk')));
    if v->>'error' is distinct from 'bank_full' then raise exception 'CHECK: any other delta past the cap answered % (want bank_full)', left(v::text, 300); end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', v_was, true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
