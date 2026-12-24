-- ════════════════════════════════════════════════════════════════════════
-- 2344-market-to-storage.sql — GOODS BOUGHT FOR A FULL BAG GO TO STORAGE.
--   (the owner, 2026-12-24: "just send it to storage if there's no room")
--
-- STATUS: supabase/migration-notes/2344-market-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-343.
-- ORDER: after 2342. One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: after it (the new refusal's words).
--
-- WHY. The Market can deliver to the bag, and a full one refused the buy.
-- WHAT. hr_market_buy decides where the goods land once, under the buyer's lock, before the listing's; the answer and the journal say where they went.
-- EXPLOIT SURFACE: none new: the price, the caps, the seller and the listing are untouched. The Storage key is taken where a Storage delivery always took it.
-- REVERSIBLE: restate the body the pin names.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_sig constant text := 'public.hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '0c0260d152ddb977e0e47dd79508fb4e' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from '543e98c805a4243078c7f9bc4991d42f' then raise exception 'MARKET-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$  v_route_for uuid;$was$, $now$  v_to text := p_deliver; v_route_item text;   -- MARKET-ROOM (2344-market-to-storage.sql): where the goods land
  v_route_for uuid;$now$),
    (2, $was$select l.user_id, l.ask_each, l.reserved_for into v_route_user, v_route_ask, v_route_for from$was$, $now$select l.user_id, l.ask_each, l.reserved_for, l.item_id into v_route_user, v_route_ask, v_route_for, v_route_item from$now$),
    (3, $was$  if p_deliver = 'storage' then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  end if;
$was$, $now$  -- MARKET-ROOM (2344-market-to-storage.sql; the owner, 2026-12-24): goods bought for a bag with no space for them go to the account's Storage, read
  -- under the hero's lock (its bag moves under no other; a listing's item never changes), the Storage key in its own place in the order.
  if v_to = 'bag'
     and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = v_slot and i.item_id = v_route_item)
     and (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = v_slot) >= coalesce(v_bag_cap, 0) then
    v_to := 'storage';
  end if;
  if v_to = 'storage' then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  end if;
$now$),
    (4, $was$    if p_deliver = 'storage' then
      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then
        perform public.hr_reject('storage_full',$was$, $now$    if v_to = 'storage' then
      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then
        perform public.hr_reject(case when p_deliver = 'bag' then 'bag_and_storage_full' else 'storage_full' end,$now$),
    (5, $was$'qty', p_qty, 'deliver', p_deliver, 'transfer', true)$was$, $now$'qty', p_qty, 'deliver', v_to, 'transfer', true)$now$),
    (6, $was$'cut', v_cut, 'deliver', p_deliver)$was$, $now$'cut', v_cut, 'deliver', v_to)$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'MARKET-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '0c0260d152ddb977e0e47dd79508fb4e' then raise exception 'MARKET-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;


-- ── §4 SELF-CHECK, executed and rolled back: goods bought for a full bag, with Storage full, then with one space ──
do $chk$
declare v_u uuid := gen_random_uuid(); v_s uuid := gen_random_uuid(); v_l uuid := gen_random_uuid(); v jsonb; v_g text; v_cap int; v_ask bigint;
  v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    select m.item_id into v_g from public.hr_market_items m where not exists (select 1 from public.hr_chest_keys k where k.item_id = m.item_id) order by m.item_id limit 1;
    v_ask := 100;
    update public.hr_market_config set enabled = true, min_level = 1, min_skill_level = 1;
    insert into auth.users (id) values (v_u), (v_s);
    insert into public.player_state (user_id, slot, bank_cap) values (v_u, 0, 1), (v_s, 0, 1);
    insert into public.account_wallet (user_id, gold) values (v_u, 1000000), (v_s, 0) on conflict (user_id) do update set gold = excluded.gold;
    insert into public.player_inventory (user_id, slot, item_id, qty) select v_u, 0, i.item_id, 1 from public.hr_items i where i.item_id <> v_g order by i.item_id limit 1;
    insert into public.market_listings (id, user_id, slot, source, item_id, qty, qty_listed, ask_each, fee, expires_at)
      values (v_l, v_s, 0, 'storage', v_g, 5, 5, v_ask, 1, now() + interval '1 day');
    v_cap := public.hr_storage_room_cap(v_u);
    insert into public.account_bank (user_id, item_id, qty) select v_u, i.item_id, 1 from public.hr_items i where i.item_id <> v_g order by i.item_id limit v_cap;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_market_buy(null, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(), v_l, 2, v_ask, 'bag');
    if v->>'error' is distinct from 'bag_and_storage_full' or (select l.qty from public.market_listings l where l.id = v_l) <> 5
       or public.hr_purse_of(v_u) <> 1000000 then
      raise exception 'CHECK: with the bag and Storage full a buy answered % (want bag_and_storage_full, nothing paid)', left(v::text, 300); end if;
    delete from public.account_bank where user_id = v_u and item_id = (select min(b.item_id) from public.account_bank b where b.user_id = v_u);
    v := public.hr_market_buy(null, 0, (select s.version from public.player_state s where s.user_id = v_u and s.slot = 0), gen_random_uuid(), v_l, 2, v_ask, 'bag');
    if v->>'ok' is distinct from 'true' or v->'bought'->>'deliver' is distinct from 'storage'
       or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_g) is distinct from 2
       or exists (select 1 from public.player_inventory i where i.user_id = v_u and i.item_id = v_g) or public.hr_purse_of(v_u) <> 1000000 - 2 * v_ask then
      raise exception 'CHECK: with one space in Storage a buy answered %', left(v::text, 300); end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', v_was, true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
