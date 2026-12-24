-- ════════════════════════════════════════════════════════════════════════
-- 2342-farm-to-storage.sql — A HARVEST THE BAG HAS NO SPACE FOR GOES TO STORAGE.
--   (the owner, 2026-12-24: "just send it to storage if there's no room")
--
-- STATUS: supabase/migration-notes/2342-farm-to-storage.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-343.
-- ORDER: after 2341. One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: after it (the new refusal's words).
--
-- WHY. A full bag refused a ripe crop, a replant's seed and Tend the Field's seeds.
-- WHAT. hr_room_split, hr_storage_put and hr_storage_land are the one rule 2342 and the files after it share. hr_farm_harvest (and so the replant, the clear and
--   Tend) lands its crops, and a bought seed, in Storage when the bag has no space. With no room in either: bag_and_storage_full, the crop stays ripe.
-- EXPLOIT SURFACE: where an item lands, on one account. No new verb, argument, price or grant; the three helpers are granted to no role.
-- REVERSIBLE: restate the bodies the pins name.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_farm_harvest(integer,integer,uuid)
-- splices: public.hr_farm_harvest_replant(integer,integer,uuid)
-- splices: public.hr_farm_tend(integer,text,bigint,uuid)

-- ── THE SHARED RULE: hr_room_split says where items land, hr_storage_put writes Storage's part, hr_storage_land also journals it ──
create or replace function public.hr_room_split(p_user uuid, p_slot int, p_items jsonb, p_freed int)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_new text[]; v_cap int; v_stacks int; v_free int; v_over text[]; v_used int;
begin
  -- ROOM-SPLIT (2342-farm-to-storage.sql): { bag: {item: qty}, storage: {item: qty} }, each item whole in one of them, or null when the bag and Storage
  -- together lack the room (then nothing is to be written). p_items is the server's own map; p_freed the stacks the caller is about to empty.
  -- THE CALLER HOLDS THE HERO (its key or its player_state row), and no purse: the account's Storage key is taken here, only when the bag falls short,
  -- in its place in the one lock order (hero, farm, Storage, listing, purse).
  v_new := array(select t.key from jsonb_each_text(coalesce(p_items, '{}'::jsonb)) t
                  where t.value::bigint > 0
                    and not exists (select 1 from public.player_inventory i where i.user_id = p_user and i.slot = p_slot and i.item_id = t.key)
                    -- a chest key goes on the hero's Key Ring, never in a slot (hr_key_ring_on_bag)
                    and not (exists (select 1 from public.hr_chest_keys k where k.item_id = t.key) and public.hr_key_ring_owned(p_user, p_slot)));
  if cardinality(v_new) = 0 then return jsonb_build_object('bag', coalesce(p_items, '{}'::jsonb), 'storage', '{}'::jsonb); end if;
  select s.bank_cap into v_cap from public.player_state s where s.user_id = p_user and s.slot = p_slot;
  select count(*)::int into v_stacks from public.player_inventory i where i.user_id = p_user and i.slot = p_slot;
  -- a bag can stand over its cap (a hunt's bag comes home unchecked): a stack the caller empties is a space of its own then too
  v_free := greatest(0, coalesce(v_cap, 0) - v_stacks) + coalesce(p_freed, 0);
  if cardinality(v_new) <= v_free then return jsonb_build_object('bag', p_items, 'storage', '{}'::jsonb); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0));
  -- the bag's slots go to the kinds Storage has no place for yet, so its room lasts longest
  v_over := (array(select n.item from unnest(v_new) n(item)
                    order by exists (select 1 from public.account_bank b where b.user_id = p_user and b.item_id = n.item)
                          or exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = n.item), n.item collate "C"))[v_free + 1 : ];
  v_used := public.hr_storage_room_used(p_user);
  if v_used + (select count(*) from unnest(v_over) x(item)
                where not exists (select 1 from public.account_bank b where b.user_id = p_user and b.item_id = x.item)
                  and not exists (select 1 from public.market_listings l where l.user_id = p_user and l.item_id = x.item))
     > greatest(v_used, public.hr_storage_room_cap(p_user)) then return null; end if;
  return jsonb_build_object('bag', p_items - v_over,
                            'storage', (select jsonb_object_agg(x.item, p_items->x.item) from unnest(v_over) x(item)));
end $fn$;
revoke all on function public.hr_room_split(uuid, int, jsonb, int) from public, anon, authenticated, service_role;

create or replace function public.hr_storage_put(p_user uuid, p_items jsonb)
returns void language sql set search_path = public, pg_catalog as $fn$
  -- ROOM-SPLIT (2342-farm-to-storage.sql): the storage half of hr_room_split's answer, under the Storage key it took. The caller journals it.
  insert into public.account_bank as b (user_id, item_id, qty, updated_at)
    select p_user, t.key, t.value::bigint, now() from jsonb_each_text(p_items) t order by t.key
    on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now() where b.user_id = p_user
$fn$;
revoke all on function public.hr_storage_put(uuid, jsonb) from public, anon, authenticated, service_role;

create or replace function public.hr_storage_land(p_user uuid, p_slot int, p_items jsonb, p_kind text, p_intent text, p_meta jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_qty bigint; v_bud jsonb;
begin
  -- ROOM-SPLIT (2342-farm-to-storage.sql): hr_storage_put for a verb whose bag half goes through hr_apply: the same day's item budget, counted on these
  -- rows (qty_in) before hr_apply counts its own, one row an item. null when it landed, else the refusal to answer (the caller rolls back).
  if coalesce(p_items, '{}'::jsonb) = '{}'::jsonb then return null; end if;
  -- hr_apply's own rule for the bag's half: an id the catalogue lacks lands nowhere
  if exists (select 1 from jsonb_object_keys(p_items) k(item) where not exists (select 1 from public.hr_items i where i.item_id = k.item)) then
    return jsonb_build_object('ok', false, 'error', 'unknown_item'); end if;
  v_qty := (select sum(t.value::bigint) from jsonb_each_text(p_items) t);
  v_bud := public.hr_day_budget_check(p_user, p_slot, 0, 0, v_qty, 0);
  if v_bud is not null then return jsonb_build_object('ok', false, 'error', 'daily_budget', 'detail', v_bud); end if;
  perform public.hr_storage_put(p_user, p_items);
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold_in, xp_in, qty_in, meta)
    select p_user, p_slot, p_kind, p_intent, t.key, t.value::bigint, 0, 0, t.value::bigint, coalesce(p_meta, '{}'::jsonb) || jsonb_build_object('to', 'storage')
      from jsonb_each_text(p_items) t order by t.key;
  return null;
end $fn$;
revoke all on function public.hr_storage_land(uuid, int, jsonb, text, text, jsonb) from public, anon, authenticated, service_role;

-- ── THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_sig constant text := 'public.hr_farm_harvest(integer,integer,uuid)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '87e4f4bb5647aa660430ed657cd2d88a' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'fafbe9c94386a55812af8010ca9da778' then raise exception 'FARM-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$  v_budget jsonb;
$was$, $now$  v_budget jsonb;
  v_room jsonb;   -- FARM-ROOM (2342-farm-to-storage.sql): where the crops land, { bag, storage }
$now$),
    (2, $was$  -- TERMS-AT-START (1129-terms-at-start.sql; Security B-2): THE BAG'S ROOM, hr_apply's own fuse. A crop the bag does not hold takes a
  -- space, and a bag at its cap has none: refused, the crop stays ripe on its plot and nothing moves.
  if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = v_crop.prod_item)
     and (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot) >= v_state.bank_cap then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'cap', v_state.bank_cap,
      'item', v_crop.prod_item));
  end if;
  insert into public.player_inventory as inv (user_id, slot, item_id, qty)
    values (v_uid, p_slot, v_crop.prod_item, v_qty)
    on conflict (user_id, slot, item_id) do update set qty = inv.qty + excluded.qty;
$was$, $now$  -- FARM-ROOM (2342-farm-to-storage.sql; the owner, 2026-12-24): a crop the bag has no space for goes to the account's Storage (its key after the
  -- farm's). Only with Storage full too is it refused: the crop stays ripe on its plot and nothing moves.
  v_room := public.hr_room_split(v_uid, p_slot, jsonb_build_object(v_crop.prod_item, v_qty), 0);
  if v_room is null then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'cap', v_state.bank_cap,
      'item', v_crop.prod_item));
  end if;
  if v_room->'storage' <> '{}'::jsonb then
    perform public.hr_storage_put(v_uid, v_room->'storage');
  else
    insert into public.player_inventory as inv (user_id, slot, item_id, qty)
      values (v_uid, p_slot, v_crop.prod_item, v_qty)
      on conflict (user_id, slot, item_id) do update set qty = inv.qty + excluded.qty;
  end if;
$now$),
    (3, $was$                                            'field', 'account'));

  v_cached := jsonb_build_object($was$, $now$                                            'field', 'account')
              || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('to', 'storage') else '{}'::jsonb end);

  v_cached := jsonb_build_object($now$),
    (4, $was$                         else null end);
  insert into public.player_intents$was$, $now$                         else null end)
    || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_room->'storage') else '{}'::jsonb end;
  insert into public.player_intents$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'FARM-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '87e4f4bb5647aa660430ed657cd2d88a' then raise exception 'FARM-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_farm_harvest_replant(integer,integer,uuid)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '0a95db830f049a8351e76bdb7b5bbf7d' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'be9014739a71773f3340604ae820fc56' then raise exception 'FARM-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$    -- The account's Storage counts as the hero's own seed: its key BEFORE any purse.
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
$was$, $now$    -- The account's Storage counts as the hero's own seed: its key is held since before the harvest.
$now$),
    (2, $was$  -- THE LOCK ORDER: the acting HERO's advisory key FIRST (the harvest then takes its row and
  -- the account farm key, the plant re-takes all three), the account DEPOT key after the
  -- harvest, the purse (a bought seed) LAST.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_slot::text, 0));
$was$, $now$  -- THE LOCK ORDER, whole, before the harvest (FARM-ROOM, 2342-farm-to-storage.sql: Tend's own, so the harvest's company XP row is never held while
  -- Storage is waited for, as a farming job's close holds Storage and waits for that row): HERO key -> HERO row -> FARM key -> DEPOT key; the purse
  -- (a bought seed) LAST.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_slot::text, 0));
  perform 1 from public.player_state where user_id = v_uid and slot = p_slot for update;
  perform public.hr_farm_lock(v_uid);
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
$now$),
    (3, $was$'crop', v_crop,
                                       'purse', v_purse ->> 'purse'));$was$, $now$'crop', v_crop,
                                       'purse', v_purse ->> 'purse') || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('to', 'storage') else '{}'::jsonb end);$now$),
    (4, $was$  v_out    jsonb;
begin$was$, $now$  v_out    jsonb;
  v_room   jsonb;   -- FARM-ROOM (2342-farm-to-storage.sql): where a bought seed lands
begin$now$),
    (5, $was$      -- TERMS-AT-START (1129-terms-at-start.sql; Security B-2): the bought seed lands in the bag; neither the bag nor Storage holds one here,
      -- so it needs a space, and a bag at its cap buys none
      elsif (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot)
            >= (select s.bank_cap from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
        v_rep := jsonb_build_object('ok', false, 'error', 'bag_full', 'seed', v_seed);
      else
$was$, $now$      else
        -- FARM-ROOM (2342-farm-to-storage.sql): the bought seed lands in the bag, or in Storage when the bag has no space (the plant takes either)
        v_room := public.hr_room_split(v_uid, p_slot, jsonb_build_object(v_seed, 1), 0);
      end if;
      if v_rep is null and v_room is null then
        v_rep := jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'seed', v_seed);
      elsif v_rep is null then
$now$),
    (6, $was$          insert into public.player_inventory as inv (user_id, slot, item_id, qty)
            values (v_uid, p_slot, v_seed, 1)
            on conflict (user_id, slot, item_id) do update set qty = inv.qty + 1;
$was$, $now$          if v_room->'storage' <> '{}'::jsonb then
            perform public.hr_storage_put(v_uid, v_room->'storage');
          else
          insert into public.player_inventory as inv (user_id, slot, item_id, qty)
            values (v_uid, p_slot, v_seed, 1)
            on conflict (user_id, slot, item_id) do update set qty = inv.qty + 1;
          end if;
$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'FARM-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '0a95db830f049a8351e76bdb7b5bbf7d' then raise exception 'FARM-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;

do $mig$
declare
  v_sig constant text := 'public.hr_farm_tend(integer,text,bigint,uuid)';
  v_def text := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = v_sig::regprocedure);
  e record;
begin
  if v_md5 = '17c8bc02d1f71a877632d92f8fcb6191' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'abe878f95b28b8c5f06d0c0df3815f01' then raise exception 'FARM-ROOM: % is not the body this file edits (md5 %); re-derive', v_sig, v_md5; end if;
  for e in select * from (values
    (1, $was$'crop', r.crop, 'purse', v_pay ->> 'purse'));$was$, $now$'crop', r.crop, 'purse', v_pay ->> 'purse')
                || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('to', 'storage') else '{}'::jsonb end);$now$),
    (2, $was$  v_out    jsonb;
begin$was$, $now$  v_out    jsonb;
  v_room   jsonb;                       -- FARM-ROOM (2342-farm-to-storage.sql): where bought seeds land
begin$now$),
    (3, $was$      v_harvested := v_harvested || jsonb_build_object('i', v_i,$was$, $now$      v_harvested := v_harvested || (jsonb_build_object('i', v_i,$now$),
    (4, $was$'regrew', v_r -> 'regrew', 'withered', v_r -> 'withered', 'extra', v_r -> 'extra');
$was$, $now$'regrew', v_r -> 'regrew', 'withered', v_r -> 'withered', 'extra', v_r -> 'extra')
        || case when v_r ? 'stored' then jsonb_build_object('stored', v_r -> 'stored') else '{}'::jsonb end);
$now$),
    (5, $was$    -- TERMS-AT-START (1129-terms-at-start.sql; Security B-2): bought seeds land in the bag, so a seed it does not hold needs a space. A bag
    -- at its cap buys none: the plantings$was$, $now$    -- FARM-ROOM (2342-farm-to-storage.sql): bought seeds land in the bag, or in Storage when the bag has no space. With no room in either
    -- none are bought: the plantings$now$),
    (6, $was$each said once as a plant refused
    -- bag_full, and$was$, $now$each said once as a plant refused
    -- bag_and_storage_full, and$now$),
    (7, $was$    if not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = r.seed)
       and (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot)
           >= (select s.bank_cap from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
$was$, $now$    v_room := public.hr_room_split(v_uid, p_slot, jsonb_build_object(r.seed, v_buy), 0);
    if v_room is null then
$now$),
    (8, $was$'step', 'plant', 'error', 'bag_full')$was$, $now$'step', 'plant', 'error', 'bag_and_storage_full')$now$),
    (9, $was$    insert into public.player_inventory as inv (user_id, slot, item_id, qty)
      values (v_uid, p_slot, r.seed, v_buy)
      on conflict (user_id, slot, item_id) do update set qty = inv.qty + excluded.qty;
$was$, $now$    if v_room->'storage' <> '{}'::jsonb then
      perform public.hr_storage_put(v_uid, v_room->'storage');
    else
      insert into public.player_inventory as inv (user_id, slot, item_id, qty)
        values (v_uid, p_slot, r.seed, v_buy)
        on conflict (user_id, slot, item_id) do update set qty = inv.qty + excluded.qty;
    end if;
$now$)) x(n, was, now) order by n loop
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'FARM-ROOM: % does not hold edit % exactly once', v_sig, e.n; end if;
    v_def := replace(v_def, e.was, e.now);
  end loop;
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = v_sig::regprocedure;
  if v_md5 is distinct from '17c8bc02d1f71a877632d92f8fcb6191' then raise exception 'FARM-ROOM: % came out as %, not the body reviewed', v_sig, v_md5; end if;
end $mig$;


-- ── §4 SELF-CHECK, executed and rolled back: a harvest into a full bag, with Storage full, then with one space ──
do $chk$
declare v_u uuid := gen_random_uuid(); v jsonb; v_crop text; v_item text; v_cap int; v_was text := coalesce(current_setting('request.jwt.claim.sub', true), '');
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot, bank_cap) values (v_u, 0, 1);
    v_cap := public.hr_storage_room_cap(v_u);
    v_crop := 'turnip'; v_item := 'turnip';
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select v_u, 0, i.item_id, 1 from public.hr_items i where i.item_id <> v_item and i.item_id not like 'cache\_%'
         and not exists (select 1 from public.hr_chest_keys k where k.item_id = i.item_id) order by i.item_id limit 1;
    insert into public.account_bank (user_id, item_id, qty)
      select v_u, i.item_id, 1 from public.hr_items i where i.item_id <> v_item order by i.item_id limit v_cap;
    insert into public.account_farm_plots (user_id, plot_idx, crop_id, planted_at, planted_by) values (v_u, 0, v_crop, now() - interval '60 days', 0);
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_farm_harvest(0, 0, gen_random_uuid());
    if v->>'error' is distinct from 'bag_and_storage_full' or not exists (select 1 from public.account_farm_plots where user_id = v_u)
       or exists (select 1 from public.player_ledger where user_id = v_u) then
      raise exception 'CHECK: with the bag and Storage full a harvest answered % (want bag_and_storage_full, the crop on its plot)', left(v::text, 300); end if;
    if public.hr_room_split(v_u, 0, jsonb_build_object(v_item, 1), 1) is distinct from jsonb_build_object('bag', jsonb_build_object(v_item, 1), 'storage', '{}'::jsonb) then
      raise exception 'CHECK: an item was sent past the space the caller frees'; end if;
    delete from public.account_bank where user_id = v_u and item_id = (select min(b.item_id) from public.account_bank b where b.user_id = v_u);
    v := public.hr_farm_harvest(0, 0, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or coalesce((v->'stored'->>v_item)::bigint, 0) < 1
       or (select b.qty from public.account_bank b where b.user_id = v_u and b.item_id = v_item) is distinct from (v->'stored'->>v_item)::bigint
       or (select count(*) from public.player_inventory i where i.user_id = v_u) <> 1
       or not exists (select 1 from public.player_ledger l where l.user_id = v_u and l.meta->>'to' = 'storage') then
      raise exception 'CHECK: with one space in Storage a harvest answered %', left(v::text, 300); end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', v_was, true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
