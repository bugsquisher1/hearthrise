-- supabase/current/hr_market_buy.sql: hr_market_buy AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_market_buy

CREATE OR REPLACE FUNCTION public.hr_market_buy(p_user uuid, p_slot integer, p_version bigint, p_intent_id uuid, p_listing_id uuid, p_qty bigint, p_max_each bigint, p_deliver text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_rate constant int := 60;
  v_uid   uuid;
  v_role  text;
  v_slot  int := coalesce(p_slot, 0);
  v_cfg   public.hr_market_config%rowtype;
  v_rule  public.hr_market_items%rowtype;
  v_route_user uuid; v_route_ask bigint;
  v_to text := p_deliver; v_route_item text;   -- MARKET-ROOM (2344-market-to-storage.sql): where the goods land
  v_route_for uuid;   -- MARKET-RESERVED (1091): the one account a reserved listing is for
  v_row   public.market_listings%rowtype;
  v_ver   bigint; v_bag_cap int;
  v_gross_n numeric;
  v_gross bigint; v_cut bigint; v_net bigint;
  v_stacks int;
  v_day0  timestamptz; v_spent bigint; v_recv bigint;
  v_bpurse bigint; v_spurse bigint;
  v_prev  jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out   jsonb;
  v_msg text; v_det text; v_sqlstate text;
begin
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_listing_id is null then return jsonb_build_object('ok', false, 'error', 'gone'); end if;
  -- THE REPLAY PRE-CHECK, FIRST (PRESS-KEY-FIRST, 1123-market-key-first.sql): a decided press answers its decision before the
  -- switch, the settle, the bucket and the routing read can refuse its resend (a buy that took the whole listing deleted it; its retry
  -- is "replayed", never "gone"). Only an already-decided key short-circuits.
  v_intent := 'market_buy:' || p_listing_id::text || ':' || p_qty::text || ':' || p_max_each::text || ':' || p_deliver;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  select * into v_cfg from public.hr_market_config;
  if p_qty is null or p_qty <= 0 or p_qty > v_cfg.max_qty then return jsonb_build_object('ok', false, 'error', 'bad_qty'); end if;
  if p_max_each is null or p_max_each <= 0 or p_max_each > 1000000000 then
    return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;
  if p_deliver is null or p_deliver not in ('storage', 'bag') then
    return jsonb_build_object('ok', false, 'error', 'bad_deliver'); end if;

  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if p_deliver = 'bag' then
    declare v_settle jsonb := public.hr_settle_first_of(v_uid, v_slot);
    begin
      if v_settle is not null then return v_settle; end if;
    end;
  end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- ROUTING READ, unlocked (owner and price are immutable): refusals that need no lock.
  select l.user_id, l.ask_each, l.reserved_for, l.item_id into v_route_user, v_route_ask, v_route_for, v_route_item from public.market_listings l where l.id = p_listing_id;
  if v_route_user is null then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'routing'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  -- THE SAME ACCOUNT, ANY HERO (threat model #5): Storage moves goods between one's own heroes
  -- for free, so a self-buy is only a fake price. Journalled every time: it is the wash signature.
  if v_route_user = v_uid then
    perform public.hr_record_rejection(v_uid, v_slot, 'market_buy', 'own_listing',
      jsonb_build_object('listing', p_listing_id, 'qty', p_qty));
    return jsonb_build_object('ok', false, 'error', 'own_listing');
  end if;
  -- MARKET-RESERVED (1091): a listing reserved for one account does not exist for any other. The same answer as no listing
  -- (nothing about it, not even its price, reaches a stranger); journalled at the routing sample's rate like any gone.
  if v_route_for is not null and v_route_for is distinct from v_uid then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'reserved'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  if v_route_ask > p_max_each then
    return jsonb_build_object('ok', false, 'error', 'price_above_max', 'detail', jsonb_build_object('ask_each', v_route_ask));
  end if;

  -- (1) THE LOCKS, in the file's order: the buying hero; the buyer's Storage lock when the
  --     goods go there; the listing row. The seller's hero is never locked.
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version, bank_cap into v_ver, v_bag_cap from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- MARKET-ROOM (2344-market-to-storage.sql; the owner, 2026-12-24): goods bought for a bag with no space for them go to the account's Storage, read
  -- under the hero's lock (its bag moves under no other; a listing's item never changes), the Storage key in its own place in the order.
  if v_to = 'bag'
     and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = v_slot and i.item_id = v_route_item)
     and (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = v_slot) >= coalesce(v_bag_cap, 0) then
    v_to := 'storage';
  end if;
  if v_to = 'storage' then
    perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  end if;
  select * into v_row from public.market_listings where id = p_listing_id for update;
  if v_row.id is null then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'gone',
        jsonb_build_object('listing', p_listing_id, 'stage', 'locked'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'gone');
  end if;
  if v_row.user_id <> v_route_user or v_row.user_id = v_uid then
    -- Unreachable (the owner column is immutable, trigger + §9): refused and recorded as an incident.
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'listing_moved', jsonb_build_object('listing', p_listing_id));
    return jsonb_build_object('ok', false, 'error', 'listing_moved');
  end if;
  if v_row.reserved_for is distinct from v_route_for then
    -- MARKET-RESERVED (1091): unreachable as above (reserved_for is immutable too), refused and recorded the same way.
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'listing_moved', jsonb_build_object('listing', p_listing_id));
    return jsonb_build_object('ok', false, 'error', 'listing_moved');
  end if;
  if v_row.expires_at <= now() then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'expired', jsonb_build_object('listing', p_listing_id),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'expired');
  end if;
  if v_row.qty < p_qty then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'not_enough',
        jsonb_build_object('listing', p_listing_id, 'available', v_row.qty, 'need', p_qty),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market')));
    end if;
    return jsonb_build_object('ok', false, 'error', 'not_enough', 'detail', jsonb_build_object('available', v_row.qty));
  end if;

  -- (2) THE CLAIM, under the locks.
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    if coalesce(v_prev->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, v_slot) || (v_prev - 'ok') || jsonb_build_object('replayed', true);
    end if;
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_intent_id, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;

  begin
    -- (3) THE VERSION, on the bag delivery only.
    if p_deliver = 'bag' and (p_version is null or p_version <> v_ver) then
      perform public.hr_reject('version_conflict', jsonb_build_object('version', v_ver));
    end if;
    -- (4) THE LISTABLE RULE, re-read under the lock: an item made unlistable since it was
    --     posted is not sold (the expiry sweep returns it), and the price is the LOCKED row's.
    if v_row.ask_each > p_max_each then
      perform public.hr_reject('price_above_max', jsonb_build_object('ask_each', v_row.ask_each));
    end if;
    select * into v_rule from public.hr_market_items where item_id = v_row.item_id;
    if v_rule.item_id is null or not v_rule.listable then
      perform public.hr_reject('not_tradeable', jsonb_build_object('item_id', v_row.item_id, 'why', coalesce(v_rule.why, 'unknown_item')));
    end if;
    -- (5) THE ARITHMETIC, in numeric, bounded before any cast; the cut rounds UP (the sink).
    v_gross_n := p_qty::numeric * v_row.ask_each::numeric;
    if v_gross_n > v_cfg.max_gross::numeric then
      perform public.hr_reject('trade_too_large', jsonb_build_object('gross', v_gross_n, 'max_gross', v_cfg.max_gross));
    end if;
    v_gross := v_gross_n::bigint;
    v_cut   := ceil(v_gross_n * v_cfg.house_tax_bp::numeric / 10000)::bigint;
    v_net   := v_gross - v_cut;
    -- (6) THE DELIVERY, under the lock its destination needs (taken above).
    if v_to = 'storage' then
      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then
        perform public.hr_reject(case when p_deliver = 'bag' then 'bag_and_storage_full' else 'storage_full' end, jsonb_build_object('cap', public.hr_storage_room_cap(v_uid)));
      end if;
      insert into public.account_bank as b (user_id, item_id, qty, updated_at)
        values (v_uid, v_row.item_id, p_qty, now())
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
    else
      if not exists (select 1 from public.player_inventory where user_id = v_uid and slot = v_slot and item_id = v_row.item_id) then
        select count(*) into v_stacks from (
          select 1 from public.player_inventory where user_id = v_uid and slot = v_slot limit v_bag_cap + 1) s;
        if v_stacks >= v_bag_cap then
          perform public.hr_reject('bag_full', jsonb_build_object('cap', v_bag_cap));
        end if;
      end if;
      insert into public.player_inventory as pi (user_id, slot, item_id, qty)
        values (v_uid, v_slot, v_row.item_id, p_qty)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
    end if;
    -- (7) THE PRICE HISTORY ROW for (item, today), before the purses.
    --     MARKET-RESERVED (1091): not for a reserved fill. Two accounts set its price between themselves, and no third
    --     player could take it, so it is no price the book may show; it takes no daily row lock either.
    if v_row.reserved_for is null then
    insert into public.market_item_daily as d (item_id, day, trades, qty, gross, low_each, high_each)
      values (v_row.item_id, (now() at time zone 'UTC')::date, 1, p_qty, v_gross, v_row.ask_each, v_row.ask_each)
      on conflict (item_id, day) do update
        set trades = d.trades + 1, qty = d.qty + excluded.qty, gross = d.gross + excluded.gross,
            low_each = least(d.low_each, excluded.low_each), high_each = greatest(d.high_each, excluded.high_each);
    end if;
    -- (8) BOTH PURSES, IN USER ORDER, LAST (two different accounts by construction).
    perform public.hr_purse_lock(least(v_uid, v_row.user_id));
    perform public.hr_purse_lock(greatest(v_uid, v_row.user_id));
    -- (9) THE PER-ACCOUNT DAILY GOLD CAPS, read under both purse locks (every market gold row
    --     of either account is written under its purse lock), the UTC day served by the gold index.
    v_day0 := public.hr_utc_day_start(now());
    select coalesce(sum(-gold), 0) into v_spent from public.player_ledger
     where user_id = v_uid and gold <> 0 and at >= v_day0 and kind = 'trade' and intent like 'market\_buy:%';
    if v_spent + v_gross > v_cfg.max_spend_per_day then
      perform public.hr_reject('market_spend_daily_cap',
        jsonb_build_object('used', v_spent, 'need', v_gross, 'limit', v_cfg.max_spend_per_day));
    end if;
    select coalesce(sum(gold), 0) into v_recv from public.player_ledger
     where user_id = v_row.user_id and gold <> 0 and at >= v_day0 and kind = 'trade' and intent like 'market\_sold:%';
    if v_recv + v_net > v_cfg.max_proceeds_per_day then
      perform public.hr_reject('market_proceeds_daily_cap', jsonb_build_object('need', v_net, 'limit', v_cfg.max_proceeds_per_day));
    end if;
    -- (10) THE BUYER PAYS, from the account purse; its journal row states the purse after.
    v_bpurse := public.hr_purse_move(v_uid, -v_gross, 0);
    if v_bpurse is null then
      perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_gross));
    end if;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_row.item_id, p_qty, -v_gross, 0, 0, 0, 0,
       case when v_gross <> 0 then v_bpurse end,
       jsonb_build_object('listing', p_listing_id, 'each', v_row.ask_each, 'qty', p_qty, 'deliver', v_to, 'transfer', true)
       || case when v_row.reserved_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    -- (11) THE SELLER IS PAID NOW, into the account purse (online or not, no collect step).
    --      Its row names the listing hero (provenance) and never the buying account.
    v_spurse := public.hr_purse_move(v_row.user_id, v_net, 0);
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_row.user_id, v_row.slot, 'trade', 'market_sold:' || p_listing_id::text || ':' || p_qty::text,
       v_row.item_id, null, v_net, 0, 0, 0, 0,
       case when v_net <> 0 then v_spurse end,
       jsonb_build_object('listing', p_listing_id, 'each', v_row.ask_each, 'qty', p_qty, 'cut', v_cut, 'transfer', true)
       || case when v_row.reserved_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);
    -- (12) THE LISTING IS CONSUMED under the row lock held since (1).
    if v_row.qty = p_qty then
      delete from public.market_listings where id = p_listing_id;
    else
      update public.market_listings set qty = qty - p_qty where id = p_listing_id;
    end if;
    -- (13) THE RECEIPT TABLE: the ONLY place both accounts are named (no client grant).
    insert into public.market_sales
      (listing_id, seller_user_id, seller_slot, buyer_user_id, buyer_slot, item_id, qty, gold_gross, tax, gold_net, reserved)
    values
      (p_listing_id, v_row.user_id, v_row.slot, v_uid, v_slot, v_row.item_id, p_qty, v_gross, v_cut, v_net,
       v_row.reserved_for is not null);   -- MARKET-RESERVED (1091): the stamp that keeps it out of the price history

    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('bought', jsonb_build_object(
                  'listing_id', p_listing_id, 'item_id', v_row.item_id, 'qty', p_qty, 'each', v_row.ask_each,
                  'gold_gross', v_gross, 'cut', v_cut, 'deliver', v_to)
                  || case when v_row.reserved_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end);
  exception
    when sqlstate 'HR000' then
      get stacked diagnostics v_msg = message_text, v_det = pg_exception_detail;
      v_out := jsonb_build_object('ok', false, 'error', v_msg) || coalesce(nullif(v_det, '')::jsonb, '{}'::jsonb);
    when invalid_text_representation or numeric_value_out_of_range
      or check_violation or not_null_violation or foreign_key_violation
      or unique_violation or datatype_mismatch then
      get stacked diagnostics v_sqlstate = returned_sqlstate, v_msg = message_text;
      v_out := jsonb_build_object('ok', false, 'error', 'bad_market_write', 'sqlstate', v_sqlstate, 'detail', v_msg);
  end;

  if v_claimed and coalesce(v_out->>'ok', 'false') <> 'true' and v_out->>'error' = 'version_conflict' then
    delete from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  else
    update public.player_intents
       set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                         then jsonb_build_object('ok', true, 'bought', v_out->'bought') else v_out end
     where user_id = v_uid and intent_id = p_intent_id;
  end if;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $function$;
