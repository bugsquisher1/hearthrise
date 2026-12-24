-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1803-market-sale-push.sql — A MARKET SALE REACHES ITS SELLER AT THE MOMENT IT HAPPENS
--
-- STATUS: supabase/migration-notes/1803-market-sale-push.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1457-market-wanted.sql (wanted_id on both sale tables). It restates no body.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-257.
--
-- WHY. The seller is paid inside the buyer's transaction, and an open game learned of it by asking hr_market_mine once a minute (83 ms each on live,
--   2026-12-23), and only on a device that had read a listing: one made on another device sold in silence and the gold stayed old.
-- WHAT. One AFTER INSERT trigger on market_sales and on market_piece_sales, the two tables every sale is written to (the buy, a Wanted met either way,
--   Dispatch). It sends the seller ONE event 'market' on the private inbox every open game already holds (chat:inbox:<uid>):
--     { t:'market', row, gold, gold_v }
--   row     the sale as History says it (hr_market_mine): at, hero, what 'sold', item_id, qty, gold, each, cut, and piece or wanted where it is one.
--           A Wanted's sale carries `via` as its ledger row does: 'list' or 'dispatch' is the seller's own press, which the page has answered already and
--           does not say again; none, and it was the buyer's.
--           (qty is a count here; History writes Dispatch's below zero, as it left the bag, and the page reads both as a count.)
--           `at` is the ledger row's own instant (one transaction), so a player is told of a sale once, whichever read says it first.
--   gold, gold_v   the account's purse after this sale and its version, as hr_state_of says them. The seller's wallet row is locked and written before
--           the sale is, so both are exact. The client keeps the newest version, so a late or repeated message changes nothing.
-- WHAT IT NEVER SAYS: who bought (History doesn't either), and a piece's id, which is the buyer's now.
-- A FAILED SEND NEVER FAILS A SALE: the whole body is in one exception block, and realtime.send is inside the sale's transaction, so a sale that rolls back
--   tells nobody.
-- COST: one row in realtime.messages a sale, one read of the wallet row by its key and, for a Rare, one of the piece by its key (for a Wanted's, one of the ledger by the sale's instant, its key). Nothing a minute, nothing a
--   hero. No look at who is online: that is a read as dear as the send, and a hidden tab still wants the gold.
-- EDGE: none. CLIENT: either order; an older client listens for no such event, a newer one before this file asks every ten minutes.
-- REVERSIBLE: drop the two triggers and the function. No table, column, row, price or player value is touched.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE MESSAGE ──
create or replace function public.hr_market_sale_tell()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_row jsonb; v_gold bigint; v_ver bigint;
begin
  begin
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return null; end if;
    v_row := jsonb_build_object('at', new.at, 'hero', new.seller_slot, 'what', 'sold', 'gold', new.gold_net, 'cut', new.tax);
    -- a Wanted's sale says whose press it was, as its ledger row does (via 'list' or 'dispatch': the seller's own, which its page has just answered)
    if new.wanted_id is not null then
      v_row := v_row || jsonb_build_object('wanted', true) || coalesce((select jsonb_build_object('via', l.meta->'via') from public.player_ledger l
        where l.at = new.at and l.user_id = new.seller_user_id and l.intent like 'market\_sold:%' and l.meta->>'via' is not null limit 1), '{}'::jsonb);
    end if;
    if tg_table_name = 'market_piece_sales' then
      v_row := v_row || jsonb_build_object('item_id', new.base, 'qty', 1, 'each', new.gold_gross, 'piece',
        (select jsonb_build_object('base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits, 'signature', p.signature,
                                   'il', p.item_level, 'ground', p.hunt_id, 'depth', p.depth) from public.trait_pieces p where p.id = new.piece_id));
    else
      v_row := v_row || jsonb_build_object('item_id', new.item_id, 'qty', new.qty, 'each', new.gold_gross / new.qty);
    end if;
    select w.gold, w.version into v_gold, v_ver from public.account_wallet w where w.user_id = new.seller_user_id;
    perform realtime.send(jsonb_build_object('t', 'market', 'row', v_row, 'gold', v_gold, 'gold_v', v_ver), 'market',
                          public.hr_chat_inbox_topic(new.seller_user_id), true);
  exception when others then
    raise warning 'hr_market_sale_tell: a sale was not told to its seller (%)', sqlerrm;
  end;
  return null;
end $fn$;

do $grants$
declare v_role text;
begin
  foreach v_role in array array['public', 'anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when v_role <> 'public' and not exists (select 1 from pg_roles where rolname = v_role);
    execute format('revoke all on function public.hr_market_sale_tell() from %s', v_role);
  end loop;
end $grants$;

drop trigger if exists trg_market_sale_tell on public.market_sales;
create trigger trg_market_sale_tell after insert on public.market_sales for each row execute function public.hr_market_sale_tell();
drop trigger if exists trg_market_sale_tell on public.market_piece_sales;
create trigger trg_market_sale_tell after insert on public.market_piece_sales for each row execute function public.hr_market_sale_tell();

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED through the players' own verbs, every probe rolled back ──
-- S sells, B buys. (a) no role may call the function. (b) a stack bought: one private message to S, none to B; its row is held in the History row
-- hr_market_mine answers, its gold and version are the wallet's, and it names neither account. (c) a listing met by a Wanted, a Wanted met by a listing, and a Rare bought: the
-- same. (d) with the transport down (the replay's probe only) the sale still stands.
do $check$
declare
  v_s constant uuid := '000000c0-0000-4000-a000-000000180301';
  v_b constant uuid := '000000c0-0000-4000-a000-000000180302';
  v_ins constant uuid := '000000c0-0000-4000-a000-000000180310';
  v_rt text := 'absent'; v_role text; v_q uuid; v jsonb; v_m record; v_n int; v_x text; v_each bigint; v_l uuid; v_piece uuid; v_trait text; v_pf bigint;
  v_step text; v_w record;
begin
  foreach v_role in array array['public', 'anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when v_role <> 'public' and not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_market_sale_tell()', 'EXECUTE') then raise exception 'VERIFY(a): % can call hr_market_sale_tell', v_role; end if;
  end loop;
  begin
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
      v_rt := 'probe';
    else
      perform realtime.send(jsonb_build_object('t', 'hr1803-control'), 'hr1803-control', 'hr1803-control:' || v_s, true);
      if (select count(*) from realtime.messages where topic = 'hr1803-control:' || v_s) = 1 then v_rt := 'live'; end if;
    end if;
    if v_rt = 'absent' then raise exception 'VERIFY: realtime.messages does not round-trip from this session'; end if;

    foreach v_q in array array[v_s, v_b] loop
      insert into auth.users (id) values (v_q) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_q, '1803 self-check') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused: %', v; end if;
      perform public.hr_purse_move(v_q, 1000000, 0);
    end loop;
    update public.player_state set level_xp = 100000000 where user_id in (v_s, v_b);   -- the market's Level
    update public.hr_market_config set enabled = true;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select m.item_id, m.floor_each + 5 into v_x, v_each from public.hr_market_items m
     where m.listable and m.floor_each between 2 and 1000 and m.ceiling_each >= m.floor_each + 100
       and not exists (select 1 from public.hr_trade_recipes t where t.face = m.item_id) order by m.item_id limit 1;
    insert into public.account_bank (user_id, item_id, qty) values (v_s, v_x, 20);
    select t.trait_id into v_trait from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    v := jsonb_build_array(jsonb_build_object('id', v_trait, 'rank', 1));
    v_pf := (select b.floor_ask from public.hr_market_piece_band('rare', 60, v) b);
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_s, 0, (select min(b.item_id) from public.hr_item_slots b where b.equip_slot = 'body'), 'body', 60, 'rare', v, null, 'mill_cellar', 0, 3, v_ins, 1,
              floor(extract(epoch from now() - interval '30 minutes') * 1000)::bigint) returning id into v_piece;

    foreach v_step in array array['bought', 'wanted', 'pressed', 'rare', 'down'] loop
      continue when v_step = 'down' and v_rt <> 'probe';   -- the real transport is never replaced
      delete from realtime.messages where topic in (public.hr_chat_inbox_topic(v_s), public.hr_chat_inbox_topic(v_b));
      if v_step = 'down' then
        create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language plpgsql as
          'begin raise exception ''hr1803 probe: transport down''; end';
      end if;
      perform set_config('request.jwt.claim.sub', (case v_step when 'pressed' then v_b else v_s end)::text, true);
      if v_step = 'pressed' then v := public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 3, v_each);
      elsif v_step = 'rare' then v := public.hr_market_piece_list(v_s, 0, gen_random_uuid(), v_piece, v_pf);
      else v := public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 3, v_each); end if;
      v_l := (v->'listed'->>'listing_id')::uuid;
      if v_l is null and (v_step <> 'pressed' or coalesce(v->>'ok', '') <> 'true') then raise exception 'VERIFY(%): the listing answered %', v_step, v - 'state'; end if;
      perform set_config('request.jwt.claim.sub', (case v_step when 'pressed' then v_s else v_b end)::text, true);
      v := case v_step when 'rare' then public.hr_market_piece_buy(v_b, 0, gen_random_uuid(), v_l, v_pf)
                       when 'wanted' then public.hr_market_want_place(v_b, 0, gen_random_uuid(), v_x, 3, v_each)
                       when 'pressed' then public.hr_market_list(v_s, 0, null, gen_random_uuid(), 'storage', v_x, 3, v_each)
                       else public.hr_market_buy(v_b, 0, null, gen_random_uuid(), v_l, 3, v_each, 'storage') end;
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(%): the purchase answered %', v_step, v - 'state'; end if;
      select count(*) into v_n from realtime.messages where topic in (public.hr_chat_inbox_topic(v_s), public.hr_chat_inbox_topic(v_b)) and event = 'market'
        and (v_step <> 'pressed' or payload->'row'->>'what' = 'sold');   -- what its buyer is told is 1804's
      if v_n <> (case v_step when 'down' then 0 else 1 end) then raise exception 'VERIFY(%): % messages were sent', v_step, v_n; end if;
      continue when v_step = 'down';
      select topic, payload, private into v_m from realtime.messages where topic in (public.hr_chat_inbox_topic(v_s), public.hr_chat_inbox_topic(v_b)) and event = 'market'
        and payload->'row'->>'what' = 'sold';
      select gold, version into v_w from public.account_wallet where user_id = v_s;
      if v_m.topic <> public.hr_chat_inbox_topic(v_s) or v_m.private is distinct from true or v_m.payload->>'t' is distinct from 'market'
         or (v_m.payload->>'gold')::bigint is distinct from v_w.gold or (v_m.payload->>'gold_v')::bigint is distinct from v_w.version then
        raise exception 'VERIFY(%): the message reads % (private %, the purse % v%)', v_step, v_m.payload, v_m.private, v_w.gold, v_w.version; end if;
      if v_m.payload::text like '%' || v_b || '%' or v_m.payload::text like '%' || v_s || '%' or v_m.payload::text like '%' || v_piece || '%' then
        raise exception 'VERIFY(%): the message names an account or a piece: %', v_step, v_m.payload; end if;
      perform set_config('request.jwt.claim.sub', v_s::text, true);
      delete from public.hr_rate_counters where user_id in (v_s, v_b);
      v := public.hr_market_mine(v_s, 0);
      if not exists (select 1 from jsonb_array_elements(v->'history') h where h @> ((v_m.payload->'row') - 'via'))   -- History says `via` from 1804 on
         or v_m.payload->'row'->>'via' is distinct from (case v_step when 'pressed' then 'list' end)
         or (v_m.payload->'row'->'piece' is not null) is distinct from (v_step = 'rare')
         or (v_m.payload->'row'->'wanted' is not null) is distinct from (v_step in ('wanted', 'pressed')) then
        raise exception 'VERIFY(%): History holds no row like %', v_step, v_m.payload->'row'; end if;
    end loop;
    raise exception using errcode = 'HRM69', message = '1803 self-check complete - rolling back';
  exception when sqlstate 'HRM69' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $check$;
