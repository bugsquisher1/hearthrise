-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1676-bench-goods.sql — A WORKSTATION TIER COSTS GOODS AS WELL AS GOLD (docs/design/redesign/09-crafting.md section 4.19).
--   The owner, 2026-12-23: "Build all of it, in order".
--
-- STATUS: supabase/migration-notes/1676-bench-goods.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-227.
-- ORDER: after 1675-bench-goods-catalogue.generated.sql (hr_bench_tiers.goods), and before hr_flags work_benches is lit.
--
-- WHY. The House rooms held off sale took most of the demand for bars and planks with them. A tier now takes some, and a part found on a hunt.
-- WHAT. Restated whole (1502-work-benches.sql, the read with 1523-work-tools.sql's lines), their signatures and grants as they were:
--   hr_work_view(user)   each bench's `next` gains `goods` {item: qty}, the catalogue's
--                        and `later`, the tiers after it with their Level, price and goods (the new Work window draws every tier)
--   hr_bench_buy(...)    takes those goods in the transaction that takes the gold: the pressing hero's bag first, the rest from Storage
--                        (hr_materials_take, the House's own). Short of one: insufficient_item, its detail the item_id, have and need, nothing moved.
--                        A hero with an unpaid stretch of hunt is refused settle_first, as at the House. The ledger row names the goods.
-- A replayed key takes nothing again. The free tier of 1662-bench-gift.sql takes no goods.
-- EDGE: none. CLIENT: both Work windows show each good as Required, Owned and Missing.
-- REVERSIBLE: 1502's hr_bench_buy, and 1523's hr_work_view.
-- ════════════════════════════════════════════════════════════════════════

do $pre$
declare v_src text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_bench_tiers' and column_name = 'goods') then
    raise exception 'BENCH-GOODS: hr_bench_tiers.goods is missing (1675)'; end if;
  -- the bodies restated are 1502's and 1523's, or this file's own: another file's change is never overwritten blind
  for v_src in select p.proname || ' ' || md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid in ('public.hr_work_view(uuid)'::regprocedure, 'public.hr_bench_buy(integer,text,integer,bigint,uuid)'::regprocedure) loop
    if v_src <> all (array['hr_work_view 5122f47271f68a03c7800f93e01feed3', 'hr_work_view b51b98cc66cf8aba55f391c67ad5160d', 'hr_bench_buy ce00fbb2a11c8a086d1a3b75dd124362', 'hr_bench_buy 7b7659059f9fde6441b5d63f493f08d2']) then raise exception 'BENCH-GOODS: % is not the body this file restates', v_src; end if;
  end loop;
end $pre$;

-- ── §1 THE READ ──
create or replace function public.hr_work_view(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_w constant jsonb := public.hr_work_town_of(p_user);
begin
  -- WORK-BENCHES (1502-work-benches.sql §4; its tools 1523; the goods 1676-bench-goods.sql): every price here is priced again by the verb that takes it. Null while dark.
  if v_w is null then return null; end if;
  -- WORK-TOOLS (1523-work-tools.sql): a made tool's life, and each trade's stock of them
  return jsonb_build_object(
    'tool', (select jsonb_build_object('life_ms', t.life_ms, 'made_life_ms', (select max(m.life_ms) from public.hr_trade_tools m), 'price', public.hr_work_tool_price(public.hr_faction_top_level(p_user))) from public.hr_work_tool t),
    'trades', v_w,
    'benches', (
      select jsonb_agg(jsonb_build_object('trade', b.trade, 'tier', b.tier, 'top', b.top, 'pace_pm', (v_w->b.trade->>'pace')::int, 'level', b.lv,
               'next', case when n.tier is not null then jsonb_build_object('tier', n.tier, 'opens', n.opens, 'price', n.price, 'goods', n.goods, 'pace_pm', n.pace_pm, 'open', b.lv >= n.opens) end,
               'later', (select coalesce(jsonb_agg(jsonb_build_object('tier', l.tier, 'opens', l.opens, 'price', l.price, 'goods', l.goods, 'pace_pm', l.pace_pm) order by l.tier), '[]'::jsonb)
                           from public.hr_bench_tiers l where l.trade = b.trade and l.tier > b.tier + 1))
               order by b.trade)
        from (select t.trade, max(t.tier) as top, (v_w->t.trade->>'tier')::int as tier, public.hr_trade_level_of(p_user, t.trade) as lv
                from public.hr_bench_tiers t group by t.trade) b
        left join public.hr_bench_tiers n on n.trade = b.trade and n.tier = b.tier + 1));
end $fn$;

-- ── §2 THE BENCH, BOUGHT: 1502 §5 with the goods ──
create or replace function public.hr_bench_buy(p_slot int, p_trade text, p_tier int, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'bench_buy';
  v_uid uuid := auth.uid(); v_verb text; v_r jsonb; v_b jsonb; v_tier int; v_level int; v_purse bigint; v_take jsonb; n public.hr_bench_tiers%rowtype;
begin
  -- WORK-BENCHES (1502-work-benches.sql §5): one press, one tier, the next one, at the server's price, from the account purse, and
  -- its goods (1676-bench-goods.sql) from the hero's bag, then Storage.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('work_benches') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_trade is null or not exists (select 1 from public.hr_bench_tiers t where t.trade = p_trade) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_trade')); end if;
  if p_tier is null or p_tier < 2 or p_tier > 99 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_tier')); end if;
  if p_price is null or p_price < 1 or p_price > 9007199254740991 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE KEY names the trade, the tier and the price, so a key never buys a second tier or a price the player was not shown.
  v_verb := 'work_bench:' || p_trade || ':' || p_tier || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'work', public.hr_work_view(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- SETTLE BEFORE MUTATE (2026-09-28-settle-before-mutate.sql): the bag feeds an open hunt, so an unpaid stretch of one is paid first.
  v_r := public.hr_settle_first_of(v_uid, p_slot);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_sink_lock(v_uid);
  -- A SECOND PRESS OF ONE KEY that waited on those locks answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'work', public.hr_work_view(v_uid)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE DECISION, under the locks. A refusal a reload would answer differently carries the envelope and the benches.
  select b.tier into v_tier from public.account_work_benches b where b.user_id = v_uid and b.trade = p_trade;
  v_tier := coalesce(v_tier, 1);
  select * into n from public.hr_bench_tiers t where t.trade = p_trade and t.tier = v_tier + 1;
  v_level := public.hr_trade_level_of(v_uid, p_trade);
  v_b := case when n.tier is null then jsonb_build_object('error', 'bench_complete')
              when p_tier <> n.tier then jsonb_build_object('error', 'bench_out_of_order', 'detail', jsonb_build_object('next', n.tier, 'sent', p_tier))
              when v_level < n.opens then jsonb_build_object('error', 'rung_locked', 'trade', p_trade, 'level', v_level, 'need', n.opens)
              when p_price <> n.price then jsonb_build_object('error', 'quote_changed', 'detail', jsonb_build_object('price', n.price, 'sent', p_price)) end;
  if v_b is not null then
    return public.hr_state_of(v_uid, p_slot) || public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false) || v_b)
           || jsonb_build_object('work', public.hr_work_view(v_uid)); end if;
  -- THE CLAIM before the purse moves; the purse last, its row lock held to commit.
  insert into public.player_intents (user_id, intent_id, slot, intent, result) values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true))
    on conflict (user_id, intent_id) do nothing;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'intent_in_flight')); end if;
  -- THE GOODS FIRST, THE PURSE LAST (hr_materials_take's lock order), in one block: a refusal of either puts both back.
  begin
    v_take := public.hr_materials_take(v_uid, p_slot, n.goods, true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then
      v_take := jsonb_build_object('ok', false, 'error', v_take->>'error', 'detail', v_take - 'ok' - 'error');
      raise exception using errcode = 'HRJ16', message = 'work bench: goods'; end if;
    v_purse := public.hr_purse_move(v_uid, -n.price, 0);
    if v_purse is null then
      v_take := jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'detail', jsonb_build_object('price', n.price, 'purse', public.hr_purse_of(v_uid)));
      raise exception using errcode = 'HRJ16', message = 'work bench: gold'; end if;
  exception when sqlstate 'HRJ16' then
    delete from public.player_intents where user_id = v_uid and intent_id = p_idem;
    return public.hr_state_of(v_uid, p_slot) || public.hr_note_rejection(c_verb, p_slot, v_take) || jsonb_build_object('work', public.hr_work_view(v_uid));
  end;
  insert into public.account_work_benches as b (user_id, trade, tier) values (v_uid, p_trade, n.tier)
    on conflict (user_id, trade) do update set tier = excluded.tier, updated_at = now();
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)
  values (v_uid, p_slot, 'shop', v_verb, -n.price, 0, 0, 0, v_purse, 'town_work',
          jsonb_build_object('reason', 'work_bench', 'trade', p_trade, 'tier', n.tier, 'level', v_level, 'hours_pm', n.hours_pm, 'items', n.goods, 'from', v_take->'from'));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  return public.hr_state_of(v_uid, p_slot)
         || jsonb_build_object('charged', jsonb_build_object('trade', p_trade, 'tier', n.tier, 'gold', n.price, 'items', n.goods, 'from', v_take->'from'), 'work', public.hr_work_view(v_uid));
end $fn$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ────────────
-- (a) the grants stand. (b) Level 21 Smithing with the gold and one plank short: insufficient_item, and neither a good nor gold moved. (c) With the
-- goods split over the bag and Storage: the tier, exactly the goods and the gold gone, one journal row; its key again takes nothing. (d) The goods
-- and one gold short: insufficient_gold and no good moved.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000016760001';
  k   constant text := '000000c1-0000-4000-b000-00001676';
  n public.hr_bench_tiers%rowtype; v jsonb; r record; v_left bigint;
begin
  if has_function_privilege('anon', 'public.hr_bench_buy(integer,text,integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_bench_buy(integer,text,integer,bigint,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_work_view(uuid)', 'execute') then raise exception 'VERIFY(a): a client role holds a wrong grant'; end if;
  perform public.hr_assert_grant_hygiene(true);
  update public.hr_flags set enabled = true where key = 'work_benches';
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1676 §3 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  select * into n from public.hr_bench_tiers where trade = 'smithing' and tier = 2;
  if n.goods = '{}'::jsonb then raise exception 'VERIFY-harness: the tier takes no goods'; end if;
  insert into public.company_trade_xp (user_id, trade_id, xp) values (c_u, 'smithing', (select l.xp from public.hr_trade_xp l where l.level = n.opens))
    on conflict (user_id, trade_id) do update set xp = excluded.xp;
  insert into public.account_wallet as w (user_id, gold) values (c_u, n.price) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1;
  delete from public.player_inventory where user_id = c_u; delete from public.account_bank where user_id = c_u;
  -- one of each in the bag, the rest in Storage, the planks one short
  insert into public.player_inventory (user_id, slot, item_id, qty) select c_u, 0, g.key, 1 from jsonb_each_text(n.goods) g;
  insert into public.account_bank (user_id, item_id, qty) select c_u, g.key, g.value::bigint - 1 - (g.key = 'oak_plank')::int from jsonb_each_text(n.goods) g;
  v := public.hr_bench_buy(0, 'smithing', 2, n.price, (k || '0001')::uuid);
  if v->>'error' is distinct from 'insufficient_item' or v->'detail'->>'item_id' is distinct from 'oak_plank' or public.hr_purse_of(c_u) <> n.price
     or (select count(*) from public.player_inventory where user_id = c_u) <> 3 then
    raise exception 'VERIFY(b): one plank short answered %', v - 'envelope' - 'state'; end if;
  update public.account_bank set qty = qty + 1 where user_id = c_u and item_id = 'oak_plank';
  update public.account_wallet set gold = n.price - 1, version = version + 1 where user_id = c_u;
  v := public.hr_bench_buy(0, 'smithing', 2, n.price, (k || '0002')::uuid);
  if v->>'error' is distinct from 'insufficient_gold' or (select count(*) from public.player_inventory where user_id = c_u) <> 3 then
    raise exception 'VERIFY(d): one gold short answered % or took a good', v->>'error'; end if;
  update public.account_wallet set gold = n.price, version = version + 1 where user_id = c_u;
  for r in select 1 from generate_series(1, 2) loop
    v := public.hr_bench_buy(0, 'smithing', 2, n.price, (k || '0003')::uuid);
    select coalesce(sum(x.qty), 0) into v_left from (select qty from public.player_inventory where user_id = c_u union all select qty from public.account_bank where user_id = c_u) x;
    if coalesce(v->>'ok', '') <> 'true' or v_left <> 0 or public.hr_purse_of(c_u) <> 0
       or (select count(*) from public.player_ledger where user_id = c_u and intent like 'work\_bench:%' and meta->'items' = n.goods) <> 1
       or (select tier from public.account_work_benches where user_id = c_u and trade = 'smithing') is distinct from 2 then
      raise exception 'VERIFY(c): the buy answered %, % goods left', v->>'error', v_left; end if;
  end loop;
  raise exception 'BENCH-GOODS-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'BENCH-GOODS-PROBE-ROLLBACK' then raise; end if;
end $chk$;
