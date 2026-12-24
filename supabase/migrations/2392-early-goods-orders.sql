-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2392-early-goods-orders.sql — A REPEATED AMOUNT IN WHOLE LOTS, AND A WORKSTATION BOUGHT FOR THE MATERIALS SHOWN
--   (claude/project-thread-8y1394, 2026-12-24; docs/design/redesign/09-crafting.md section 4.23).
--
-- STATUS: supabase/migration-notes/2392-early-goods-orders.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-350.
-- ORDER: after 1645 and 1676; with 2390 and 2391, which move the recipes and the materials this file answers for. EDGE: none. CLIENT: this file first;
--   a page loaded before the release cannot buy a tier until it is reloaded (its verb has no materials to compare).
--
-- §1 hr_hunt_after_trade_start: a hero that goes back to its last job after a hunt asked for the same amount. A recipe whose lot changed since
--   (Carrot Juice was ordered to the good, now in 12s) refused it with bad_amount and the hero stayed idle. The amount is brought down to a whole
--   lot, and an amount under one lot is one lot. Never more than the row's own max, so nothing the start would not take is asked.
-- §2 hr_bench_buy_shown(slot, trade, tier, price, goods, idem): the door a client buys a tier through. `goods` is the materials the player was shown,
--   { item: count }; compared with the catalogue's, never used. Not the same: quote_changed with the envelope and the benches, nothing taken. The
--   same: hr_bench_buy decides, charges and answers as before. The client loses hr_bench_buy itself.
-- TWICE: the splice is found by its mark; the rest replaces itself.
-- UNDO: grant execute on hr_bench_buy to authenticated with its baseline row, drop hr_bench_buy_shown with its row, and apply 1645 again for §1.
-- Applied as ONE transaction by the apply tool; never begin/commit here.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE REPEATED AMOUNT ──
do $mig$
declare
  c_fn constant regprocedure := 'public.hr_hunt_after_trade_start(uuid)'::regprocedure;
  c_was constant text := $a$      v_q := case when v_amt is null then v_q->'quote' else v_q->'order' end;$a$;
  c_add constant text := $a$      -- EARLY-GOODS (2392-early-goods-orders.sql): in whole lots of the recipe as it is now, at least one
      if v_amt > 0 then v_amt := greatest(v_amt - v_amt % greatest(1, coalesce((v_q #>> '{order,lot}')::bigint, 1)), coalesce((v_q #>> '{order,lot}')::bigint, 1)); end if;
$a$;
  v_def text := replace(pg_get_functiondef(c_fn), chr(13), '');
begin
  if strpos(v_def, 'EARLY-GOODS (2392') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_was, ''))) / length(c_was) <> 1 then
    raise exception 'ANCHOR: hr_hunt_after_trade_start no longer picks its row once; another file moved it, re-derive'; end if;
  execute replace(v_def, c_was, c_add || c_was);
end $mig$;

-- ── §2 THE TIER, FOR THE MATERIALS SHOWN ──
create or replace function public.hr_bench_buy_shown(p_slot int, p_trade text, p_tier int, p_price bigint, p_goods jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'bench_buy'; v_uid uuid := auth.uid(); v_goods jsonb;
begin
  -- EARLY-GOODS (2392-early-goods-orders.sql): the materials the player saw, compared and never used; every other refusal is hr_bench_buy's. A key already
  -- answered keeps its answer. The row is held to commit, so a catalogue applied meanwhile cannot change it between this look and the charge.
  if v_uid is not null and public.hr_flag_on('work_benches') and p_slot between 0 and 5 and p_idem is not null
     and not exists (select 1 from public.player_intents i where i.user_id = v_uid and i.intent_id = p_idem) then
    select t.goods into v_goods from public.hr_bench_tiers t where t.trade = p_trade and t.tier = p_tier for share;
    if found and v_goods is distinct from p_goods then
      if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
      if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
      return public.hr_state_of(v_uid, p_slot) || public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'detail', jsonb_build_object('goods', v_goods)))
             || jsonb_build_object('work', public.hr_work_view(v_uid)); end if;
  end if;
  return public.hr_bench_buy(p_slot, p_trade, p_tier, p_price, p_idem);
end $fn$;

do $grants$
declare v_role text;
begin
  revoke all on function public.hr_bench_buy_shown(int, text, int, bigint, jsonb, uuid) from public, anon, authenticated, service_role;
  revoke all on function public.hr_bench_buy(int, text, int, bigint, uuid) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_bench_buy_shown(int, text, int, bigint, jsonb, uuid) from %I', v_role); end if;
  end loop;
  grant execute on function public.hr_bench_buy_shown(int, text, int, bigint, jsonb, uuid) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where proname = 'hr_bench_buy' and grantee = 'authenticated';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_bench_buy_shown', 'p_slot integer, p_trade text, p_tier integer, p_price bigint, p_goods jsonb, p_idem uuid', 'authenticated',
   'added 2392-early-goods-orders.sql: MONEY - the next tier of a workstation; the price and the materials the player saw are compared, never charged; not_open while hr_flags work_benches is off')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ──
-- (a) the grants: the client holds the new door alone. (b) other materials, or none: quote_changed, and no gold or good moved. (c) the tier's own: bought at
-- the price, the materials gone; the key again takes nothing. (d) §1's lines are in the body once.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000023920001';
  k   constant text := '000000c1-0000-4000-b000-00002392';
  n public.hr_bench_tiers%rowtype; v jsonb; v_seen jsonb; v_i int := 0;
begin
  if has_function_privilege('anon', 'public.hr_bench_buy_shown(integer,text,integer,bigint,jsonb,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_bench_buy_shown(integer,text,integer,bigint,jsonb,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_bench_buy(integer,text,integer,bigint,uuid)', 'execute') then raise exception 'VERIFY(a): a client role holds a wrong grant'; end if;
  perform public.hr_assert_grant_hygiene(true);
  update public.hr_flags set enabled = true where key = 'work_benches';
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '2392 §3 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  select * into n from public.hr_bench_tiers where trade = 'smithing' and tier = 2;
  insert into public.company_trade_xp (user_id, trade_id, xp) values (c_u, 'smithing', (select l.xp from public.hr_trade_xp l where l.level = n.opens))
    on conflict (user_id, trade_id) do update set xp = excluded.xp;
  insert into public.account_wallet as w (user_id, gold) values (c_u, n.price) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1;
  delete from public.player_inventory where user_id = c_u; delete from public.account_bank where user_id = c_u;
  insert into public.account_bank (user_id, item_id, qty) select c_u, g.key, g.value::bigint from jsonb_each_text(n.goods) g;
  foreach v_seen in array array[n.goods || '{"iron_bar": 1}', n.goods - 'bronze_bar', '{}'::jsonb, null] loop
    v_i := v_i + 1;
    v := public.hr_bench_buy_shown(0, 'smithing', 2, n.price, v_seen, (k || '000' || v_i)::uuid);
    if v->>'error' is distinct from 'quote_changed' or v->'work' is null or public.hr_purse_of(c_u) <> n.price
       or (select sum(qty) from public.account_bank where user_id = c_u) <> (select sum(g.value::bigint) from jsonb_each_text(n.goods) g) then
      raise exception 'VERIFY(b): the materials % answered %', v_seen, v->'error'; end if;
  end loop;
  for v_i in 1..2 loop
    v := public.hr_bench_buy_shown(0, 'smithing', 2, n.price, n.goods, (k || '0009')::uuid);
    if coalesce(v->>'ok', 'false') = 'false' or public.hr_purse_of(c_u) <> 0 or coalesce((select sum(qty) from public.account_bank where user_id = c_u and n.goods ? item_id), 0) <> 0
       or (select tier from public.account_work_benches where user_id = c_u and trade = 'smithing') is distinct from 2 then
      raise exception 'VERIFY(c): press % answered %', v_i, v->'error'; end if;
  end loop;
  if (length((select prosrc from pg_proc where oid = 'public.hr_hunt_after_trade_start(uuid)'::regprocedure))
      - length(replace((select prosrc from pg_proc where oid = 'public.hr_hunt_after_trade_start(uuid)'::regprocedure), 'EARLY-GOODS (2392', ''))) <> length('EARLY-GOODS (2392') then
    raise exception 'VERIFY(d): the repeated amount is not brought to a whole lot'; end if;
  raise exception 'EARLY-GOODS-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'EARLY-GOODS-PROBE-ROLLBACK' then raise; end if;
end $chk$;
