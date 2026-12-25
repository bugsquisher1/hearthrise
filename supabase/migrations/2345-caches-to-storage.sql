-- ════════════════════════════════════════════════════════════════════════
-- 2345-caches-to-storage.sql — A SEALED CACHE PAYS INTO STORAGE WHEN THE BAG IS FULL.
--   (the owner, 2026-12-24: "just send it to storage if there's no room")
--
-- STATUS: supabase/migration-notes/2345-caches-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-343.
-- ORDER: after 2120-cache-room.sql (whose hr_cache_open_many this edits), 2321 (hr_cache_draw) and 2342 (its helpers). One transaction by the apply tool; never begin/commit here.
--   EDGE: none. CLIENT: after it (the new refusal's words).
--
-- WHY. A full bag refused the pick of an open offer, and cut a planned stack to the bag's own spaces.
-- WHAT. hr_cache_pick sends the item to Storage; with no room there either the offer stays open. hr_cache_open_many counts Storage's room with the bag's,
--   and sends what does not fit. With room in neither: bag_and_storage_full, nothing opened, nothing paid. Its fees are counted with the purse held.
--   hr_cache_draw never waits for another hero's row: a hero busy at that instant is passed over.
-- EXPLOIT SURFACE: where an item lands, on one account. LOCKS: hero, the day's row, Storage, purse.
-- REVERSIBLE: restate the bodies the pins name.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_cache_pick(integer,uuid,integer,uuid)
-- splices: public.hr_cache_open_many(integer,text,bigint,uuid)
-- splices: public.hr_cache_draw(uuid,integer,text)

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_sig constant text := 'public.hr_cache_pick(integer,uuid,integer,uuid)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = 'd15616c11dfd8b184b3b1419ba6e1304' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'df63a9c39a15402e5e4a8b97bce0ead0' then raise exception 'CACHE-STORAGE: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$v_one jsonb; v_a jsonb;
begin$was$, $now$v_one jsonb; v_a jsonb;
  v_room jsonb;   -- CACHE-STORAGE (2345-caches-to-storage.sql): where the pick lands, { bag, storage }
begin$now$),
    (2, $was$    v_a := public.hr_apply(v_uid, p_slot, (select s.version$was$, $now$    -- CACHE-STORAGE: an item the bag has no space for goes to the account's Storage; with no room there either the offer stays open
    v_room := case when v_one->>'kind' in ('trait', 'coin') then '{"bag": {}, "storage": {}}'::jsonb
                   else public.hr_room_split(v_uid, p_slot, jsonb_build_object(v_one->>'item', (v_one->>'qty')::bigint), 0) end;
    if v_room is null then raise exception using errcode = 'HRC06', message = 'cache_pick: no room'; end if;
    v_a := public.hr_storage_land(v_uid, p_slot, v_room->'storage', 'shop', v_key, jsonb_build_object('reason', c_verb, 'cache', v_o.item_id, 'offer', v_o.id));
    if v_a is not null then raise exception using errcode = 'HRC01', message = 'cache_pick: hr_storage_land refused'; end if;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version$now$),
    (3, $was$else jsonb_build_object('items', jsonb_build_object(v_one->>'item', (v_one->>'qty')::bigint)) end$was$, $now$else jsonb_build_object('items', v_room->'bag') end$now$),
    (4, $was$  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot), 'took', v_one);$was$, $now$    when sqlstate 'HRC06' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'quote', public.hr_cache_quote_of(v_uid, p_slot)));
  end;
  return v_a || jsonb_build_object('cache', public.hr_cache_quote_of(v_uid, p_slot), 'took', v_one)
    || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_room->'storage') else '{}'::jsonb end;$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'CACHE-STORAGE: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from 'd15616c11dfd8b184b3b1419ba6e1304' then raise exception 'CACHE-STORAGE: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_cache_open_many(integer,text,bigint,uuid)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '0df57ac9229b967985f9a7f9a4c78bcf' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from '07f224a31c1c5f6d5b09bc833f0ea5a9' then raise exception 'CACHE-STORAGE: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$v_room int; v_new int;
begin$was$, $now$v_room int; v_new int;
  v_unheld int; v_put jsonb;   -- CACHE-STORAGE (2345-caches-to-storage.sql): the finds neither the bag nor Storage holds; where the picks land
begin$now$),
    (2, $was$    if v_n < 1 then raise exception using errcode = 'HRC04', message = 'cache_open_many: the day is spent'; end if;
$was$, $now$    if v_n < 1 then raise exception using errcode = 'HRC04', message = 'cache_open_many: the day is spent'; end if;
    -- CACHE-STORAGE: the locks in the account's own order (hero, day, Storage, purse), held to the end, and the fees counted from what the purse holds
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
    v_n := least(v_n, public.hr_purse_lock(v_uid) / v_fee);
    if v_n < 1 then raise exception using errcode = 'HRC07', message = 'cache_open_many: the gold went while it waited'; end if;
$now$),
    (3, $was$    when sqlstate 'HRC04' then return$was$, $now$    when sqlstate 'HRC07' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_gold'));
    when sqlstate 'HRC04' then return$now$),
    (4, $was$    if least(v_n, v_new) - (case when v_n = v_have then 1 else 0 end) > v_room then v_n := v_room; end if;
$was$, $now$    -- CACHE-STORAGE (2345-caches-to-storage.sql; the owner, 2026-12-24): what the bag has no space for goes to the account's Storage, so its room (its key
    -- is held) counts too; hr_room_split sends the kinds Storage holds there first, so only a find neither holds needs a space
    if least(v_n, v_new) - (case when v_n = v_have then 1 else 0 end) > v_room then
      v_room := v_room + greatest(0, public.hr_storage_room_cap(v_uid) - public.hr_storage_room_used(v_uid));
      select count(distinct c.item_id)::int into v_unheld from public.hr_cache_rows c where c.cache = p_item
        and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = c.item_id)
        and not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = c.item_id);
      if least(v_n, v_unheld) - (case when v_n = v_have then 1 else 0 end) > v_room then v_n := v_room; end if;
    end if;
$now$),
    (5, $was$    v_a := public.hr_apply(v_uid, p_slot, (select s.version$was$, $now$    -- CACHE-STORAGE: the split, Storage's part written and journalled here (inside the day's budget), the bag's part through hr_apply
    v_put := public.hr_room_split(v_uid, p_slot, v_items, case when v_n = v_have then 1 else 0 end);
    if v_put is null then raise exception using errcode = 'HRC05', message = 'cache_open_many: the room counted above is gone'; end if;
    v_a := public.hr_storage_land(v_uid, p_slot, v_put->'storage', 'shop', v_key, jsonb_build_object('reason', c_verb, 'cache', p_item, 'opening', v_id));
    if v_a is not null then raise exception using errcode = 'HRC01', message = 'cache_open_many: hr_storage_land refused'; end if;
    v_a := public.hr_apply(v_uid, p_slot, (select s.version$now$),
    (6, $was$'items', v_items || jsonb_build_object(p_item, -v_n),$was$, $now$'items', (v_put->'bag') || jsonb_build_object(p_item, -v_n),$now$),
    (7, $was$jsonb_build_object('ok', false, 'error', 'bag_full'));$was$, $now$jsonb_build_object('ok', false, 'error', 'bag_and_storage_full'));$now$),
    (8, $was$'pieces', v_pieces, 'left', v_have - v_n));$was$, $now$'pieces', v_pieces, 'left', v_have - v_n)
      || case when v_put->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_put->'storage') else '{}'::jsonb end);$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'CACHE-STORAGE: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '0df57ac9229b967985f9a7f9a4c78bcf' then raise exception 'CACHE-STORAGE: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_cache_draw(uuid,integer,text)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '2b0c6d64767fd69f97f7aa832d1caaee' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from '17560ae3fc00aa01bf2f08fa8e80535d' then raise exception 'CACHE-STORAGE: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$   where u.hero is not null order by (u.hero = p_slot) desc, gen_random_uuid() limit 1;
$was$, $now$   where u.hero is not null order by (u.hero = p_slot) desc, gen_random_uuid() limit 1;
  -- CACHE-STORAGE (2345-caches-to-storage.sql): what a cache led to is written against that hero's own row: a hero busy this instant is passed over
  if v_hero is distinct from p_slot then
    perform 1 from public.player_state h where h.user_id = p_user and h.slot = v_hero for key share skip locked;
    if not found then v_up := null; end if;
  end if;
$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'CACHE-STORAGE: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '2b0c6d64767fd69f97f7aa832d1caaee' then raise exception 'CACHE-STORAGE: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;


-- ── §4 SELF-CHECK, executed and rolled back: an open offer picked, then a planned stack, with the bag full: Storage full, then not ──
do $chk$
declare v_u uuid := gen_random_uuid(); v_o uuid := gen_random_uuid(); v jsonb; v_c text; v_fee bigint; v_cap int; v_g text := 'bronze_bar';
  v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    select g.item_id, g.fee into v_c, v_fee from public.hr_cache_grounds g order by g.item_id limit 1;
    update public.hr_flags set enabled = true where key = 'ground_caches';
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot, bank_cap) values (v_u, 0, 1);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_c, 3);
    v_cap := public.hr_storage_room_cap(v_u);
    insert into public.account_bank (user_id, item_id, qty)
      select v_u, i.item_id, 1 from public.hr_items i where i.item_id not in (v_g, v_c) order by i.item_id limit v_cap;
    insert into public.cache_offers (user_id, slot, id, item_id, offers)
      values (v_u, 0, v_o, v_c, jsonb_build_array(jsonb_build_object('kind', 'goods', 'item', v_g, 'qty', 2)));
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_cache_pick(0, v_o, 0, gen_random_uuid());
    if v->>'error' is distinct from 'bag_and_storage_full' or not exists (select 1 from public.cache_offers where id = v_o)
       or exists (select 1 from public.player_ledger where user_id = v_u) then
      raise exception 'CHECK: with the bag and Storage full a pick answered % (want bag_and_storage_full, the offer open)', left(v::text, 300); end if;
    delete from public.account_bank where user_id = v_u and item_id = (select min(b.item_id) from public.account_bank b where b.user_id = v_u);
    v := public.hr_cache_pick(0, v_o, 0, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or v->'stored' is distinct from jsonb_build_object(v_g, 2)
       or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_g) is distinct from 2
       or exists (select 1 from public.player_inventory i where i.user_id = v_u and i.item_id = v_g) then
      raise exception 'CHECK: with one space in Storage a pick answered %', left(v::text, 300); end if;
    -- the plan: with one more space in Storage and two caches held it opens one; with none, none
    update public.player_inventory set qty = 2 where user_id = v_u and item_id = v_c;
    insert into public.account_wallet (user_id, gold) values (v_u, 40 * v_fee) on conflict (user_id) do update set gold = excluded.gold;
    v := public.hr_loot_rule_set(0, v_c, 'open_parts', gen_random_uuid());
    if v->>'ok' is distinct from 'true' then raise exception 'CHECK: the plan was refused: %', left(v::text, 200); end if;
    delete from public.account_bank b where b.user_id = v_u and b.item_id in (select r.item_id from public.hr_cache_rows r where r.cache = v_c);
    insert into public.account_bank (user_id, item_id, qty)
      select v_u, i.item_id, 1 from public.hr_items i where i.item_id <> v_c and not exists (select 1 from public.hr_cache_rows r where r.cache = v_c and r.item_id = i.item_id)
         and not exists (select 1 from public.account_bank b where b.user_id = v_u and b.item_id = i.item_id)
       order by i.item_id limit v_cap - (select count(*) from public.account_bank b where b.user_id = v_u);
    v := public.hr_cache_open_many(0, v_c, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'bag_and_storage_full' or (select i.qty from public.player_inventory i where i.user_id = v_u and i.item_id = v_c) <> 2
       or public.hr_purse_of(v_u) <> 40 * v_fee then
      raise exception 'CHECK: with no room anywhere a planned stack answered %', left(v::text, 300); end if;
    delete from public.account_bank where user_id = v_u and item_id = (select min(b.item_id) from public.account_bank b where b.user_id = v_u);
    v := public.hr_cache_open_many(0, v_c, v_fee, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or (v #>> '{opened,left}')::int not in (0, 1) or public.hr_storage_room_used(v_u) > v_cap
       -- one kind in the bag, or none when every find was a Trait piece, which takes no space (1 press in 225)
       or (select count(*) from public.player_inventory i where i.user_id = v_u) <> (case when v #> '{opened,items}' = '{}' and (v #>> '{opened,left}')::int = 0 then 0 else 1 end) then
      raise exception 'CHECK: with one space in Storage a planned stack answered %', left(v::text, 300); end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', v_was, true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
