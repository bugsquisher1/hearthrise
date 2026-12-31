-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3265-stored-bids.sql — WHAT THE SHOP PAYS FOR A STACK IN STORAGE
--
-- STATUS: supabase/migration-notes/3265-stored-bids.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- splices: public.hr_shop_view(uuid,integer)
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. A party of Level 55 with 7.2 million gold stood two days in town: its bags and its 100 of 100 Storage were full, much of it spare gear 19 and 20 of a kind,
--   and the page could sell a stored stack only one at a time, for it had no price for any (week audit 132, 2026-12-27).
-- THE RULE. The `shop` section gains `stored` { item: gold each }: hr_hunt_vendor_value's unit for each priced stack in the account's Storage, on the account's first hero
--   alone, so an account of four carries it once. Absent with nothing priced there.
-- A PRICE TO READ, NEVER A SALE: a stored stack is still withdrawn to a hero in town (hr_bank_move_many), then sold by vendor_sell_many at the server's own price.
-- SECURITY: no verb, grant or table; the section is the caller's own, as `bids` is.
-- COST: one expression in the same return statement: a primary-key probe, and on the first hero alone its Storage's rows.
-- EDGE: none. CLIENT: src/shell/windows/all-heroes/sell.js storedSale.
-- REVERSIBLE: put hr_shop_view back (1288-store-day-budget.sql).
-- ════════════════════════════════════════════════════════════════════════
do $mig$
declare v_def text; v_md5 text; v_was text;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_shop_view(uuid,integer)');
  if v_def is null then raise exception 'STORED-BIDS: hr_shop_view is missing'; end if;
  if position('(3265-stored-bids.sql)' in v_def) > 0 then return; end if;   -- in already: a second apply changes nothing
  if v_md5 is distinct from 'b57fbc66aa8bc2a5a5a59ddb52fe02ac' then raise exception 'STORED-BIDS: hr_shop_view is not the body this file edits (md5 %); re-derive', v_md5; end if;
  v_was := '    ''bids'', coalesce(v_bids, ''{}''::jsonb))' || chr(10);
  if (length(v_def) - length(replace(v_def, v_was, ''))) <> length(v_was) then raise exception 'STORED-BIDS: hr_shop_view does not state its bids once'; end if;
  execute replace(v_def, v_was, v_was
    || '    -- STORED-BIDS (3265-stored-bids.sql): the Shop''s price for each priced stack in Storage, on the account''s first hero alone' || chr(10)
    || '    || coalesce((select jsonb_build_object(''stored'', jsonb_object_agg(b.item_id, v.unit))' || chr(10)
    || '                   from public.account_bank b join public.hr_hunt_vendor_value v on v.item_id = b.item_id' || chr(10)
    || '                  where b.user_id = p_user and b.qty > 0 and p_slot = (select min(ps.slot) from public.player_state ps where ps.user_id = p_user)' || chr(10)
    || '                 having count(*) > 0), ''{}''::jsonb)' || chr(10));
end $mig$;

-- ── §4 SELF-CHECK, EXECUTED, every probe rolled back ──
do $check$
declare v_uid constant uuid := '000000c0-0000-4000-a000-000032650001'; v jsonb; v_item text; v_unit bigint; v_r text;
begin
  foreach v_r in array array['public', 'anon', 'authenticated', 'service_role'] loop
    if (v_r = 'public' or to_regrole(v_r) is not null) and has_function_privilege(v_r, 'public.hr_shop_view(uuid,integer)', 'execute') then raise exception 'STORED-BIDS §4: % can run hr_shop_view', v_r; end if;
  end loop;
  begin
    insert into auth.users (id) values (v_uid) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_uid, 'stored-bids §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_uid::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'STORED-BIDS §4: no probe hero: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    delete from public.account_bank where user_id = v_uid;
    if public.hr_shop_view(v_uid, 0) ? 'stored' then raise exception 'STORED-BIDS §4: an empty Storage states prices'; end if;
    select item_id, unit into v_item, v_unit from public.hr_hunt_vendor_value where unit > 0 order by item_id limit 1;
    insert into public.account_bank (user_id, item_id, qty) values (v_uid, v_item, 3);
    v := public.hr_shop_view(v_uid, 0);
    if v->'stored' is distinct from jsonb_build_object(v_item, v_unit) or v->'bids' ? v_item then raise exception 'STORED-BIDS §4: % in Storage at % reads %', v_item, v_unit, v->'stored'; end if;
    raise exception using errcode = 'HR887', message = 'stored-bids §4 complete - rolling back';
  exception when sqlstate 'HR887' then null;
  end;
  if exists (select 1 from public.player_state where user_id = v_uid) then raise exception 'STORED-BIDS §4: a probe row was left behind'; end if;
end $check$;
