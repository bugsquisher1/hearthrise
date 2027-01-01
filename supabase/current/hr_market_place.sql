-- supabase/current/hr_market_place.sql: hr_market_place AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_market_place

CREATE OR REPLACE FUNCTION public.hr_market_place(p_uid uuid, p_slot integer, p_version bigint, p_intent_id uuid, p_source text, p_item_id text, p_qty bigint, p_ask_each bigint, p_for uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_rate constant int := 60;     -- the market's own write bucket, per account per minute
  -- MARKET-RESERVED (1091): open listings reserved by one account for one other, a guard rail on offers, not a balance lever
  c_pair_max constant int := 10;
  v_uid  uuid := p_uid;
  v_slot int := coalesce(p_slot, 0);
  v_cfg  public.hr_market_config%rowtype;
  v_rule public.hr_market_items%rowtype;
  v_ver  bigint;
  v_have bigint;
  v_open int; v_today int; v_pair int;
  v_fee  bigint; v_purse bigint;
  v_id   uuid; v_exp timestamptz;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
  -- MARKET-WANTED (1457-market-wanted.sql): an open-book listing first fills the resting Wanted orders it meets, at each order's max_each
  -- (hr_market_wanted_take, then hr_market_wanted_settle); only the rest is listed and pays the fee. The refusals only a RESTING listing
  -- needs (the open and daily list caps, the Storage room its return keeps) wait until the fills say something rests.
  c_max_fills constant int := 50;
  v_may_fill boolean := false;
  v_refuse jsonb;
  v_take jsonb;
  v_set  jsonb := jsonb_build_object('qty', 0, 'gross', 0, 'cut', 0, 'net', 0);
  v_rest bigint;
  v_sold jsonb;
begin
  -- (0) THE ACCOUNT IS THE CALLER'S, RESOLVED BY IT (hr_market_list's seam, hr_offer_send's auth.uid()).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  -- MARKET-RESERVED (1091): never for oneself (the table's check says it too, as a write error).
  if p_for is not null and p_for = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;

  -- (0b) THE REPLAY PRE-CHECK, unlocked, FIRST (PRESS-KEY-FIRST, 1123-market-key-first.sql): a decided press answers its decision
  --      before the catalogue, the switch, the settle and the bucket can refuse its resend. Only an already-decided key short-circuits.
  v_intent := 'market_list:' || p_source || ':' || p_item_id || ':' || p_qty::text || ':' || p_ask_each::text
    -- MARKET-RESERVED (1091): the account a reserved listing is for is part of what the key decided
    || case when p_for is null then '' else ':for:' || p_for::text end;
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    -- the stored decision, as it was answered (its caller adds the envelope to an ok one)
    return v_prev || jsonb_build_object('replayed', true);
  end if;

  -- (1) SHAPE, CATALOGUE AND PRICE, BEFORE ANY LOCK: facts about the request.
  select * into v_cfg from public.hr_market_config;
  if p_source is null or p_source not in ('bag', 'storage') then
    return jsonb_build_object('ok', false, 'error', 'bad_source'); end if;
  if p_qty is null or p_qty <= 0 or p_qty > v_cfg.max_qty then
    return jsonb_build_object('ok', false, 'error', 'bad_qty', 'detail', jsonb_build_object('max', v_cfg.max_qty)); end if;
  if p_ask_each is null or p_ask_each <= 0 or p_ask_each > 1000000000 then
    return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;
  select * into v_rule from public.hr_market_items where item_id = p_item_id;
  if v_rule.item_id is null or not v_rule.listable then
    return jsonb_build_object('ok', false, 'error', 'not_tradeable',
             'detail', jsonb_build_object('item_id', p_item_id, 'why', coalesce(v_rule.why, 'unknown_item')));
  end if;
  if p_ask_each < v_rule.floor_each then
    return jsonb_build_object('ok', false, 'error', 'price_below_shop', 'detail', jsonb_build_object('floor', v_rule.floor_each)); end if;
  if p_ask_each > v_rule.ceiling_each then
    return jsonb_build_object('ok', false, 'error', 'price_above_cap', 'detail', jsonb_build_object('ceiling', v_rule.ceiling_each)); end if;
  if p_qty::numeric * p_ask_each::numeric > v_cfg.max_gross::numeric then
    return jsonb_build_object('ok', false, 'error', 'listing_too_large', 'detail', jsonb_build_object('max_gross', v_cfg.max_gross)); end if;
  -- THE LISTING FEE, burned: 1% of the whole ask, rounded UP, never under the minimum.
  v_fee := greatest(v_cfg.list_fee_min, ceil(p_qty::numeric * p_ask_each::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);

  -- (2) THE GATES: the switch, closed mode, settle-first (the BAG verb only), the bucket.
  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if p_source = 'bag' then
    declare v_settle jsonb := public.hr_settle_first_of(v_uid, v_slot);
    begin
      if v_settle is not null then return v_settle; end if;
    end;
  end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_list', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- (4) THE LOCKS, in the file's order: the hero, then the account's Storage lock.
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (5) THE CLAIM, under the locks.
  select result, intent, slot into v_prev, v_prev_intent, v_prev_slot
    from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  if found then
    if v_prev_intent is distinct from v_intent or v_prev_slot is distinct from v_slot then
      perform public.hr_record_rejection(v_uid, v_slot, v_intent, 'intent_mismatch',
        jsonb_build_object('stored', v_prev_intent, 'sent', v_intent, 'stored_slot', v_prev_slot, 'sent_slot', v_slot));
      return jsonb_build_object('ok', false, 'error', 'intent_mismatch');
    end if;
    if v_prev is null then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
    -- the stored decision, as it was answered (its caller adds the envelope to an ok one)
    return v_prev || jsonb_build_object('replayed', true);
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent)
    values (v_uid, p_intent_id, v_slot, v_intent)
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  v_claimed := true;
  -- MARKET-WANTED (1457-market-wanted.sql): may this listing fill a resting order? An unlocked probe that decides only WHEN a resting
  -- listing's refusals are raised (now, or once the fills say something rests); what fills is decided under the locks.
  v_may_fill := p_for is null and exists (select 1 from public.market_wanted w
                  where w.kind = 'item' and w.item_id = p_item_id and w.user_id <> v_uid and w.expires_at > now()
                    and w.max_each >= p_ask_each and w.max_each <= v_rule.ceiling_each);

  -- ══ THE PROTECTED BLOCK ═══════════════════════════════════════════════
  begin
    -- (a) THE VERSION, on the bag verb: a delta computed against an older bag is refused.
    if p_source = 'bag' and (p_version is null or p_version <> v_ver) then
      perform public.hr_reject('version_conflict', jsonb_build_object('version', v_ver));
    end if;
    -- (b) THE PER-ACCOUNT CAPS, read under the Storage lock (every list of this account
    --     inserts under it), so four heroes listing at once see one count.
    --     MARKET-PIECES (1271-market-pieces.sql): open listings are ONE count across the stacks and the pieces (both lists take this lock).
    select count(*) into v_open from (
      select 1 from public.market_listings where user_id = v_uid
      union all
      select 1 from public.market_piece_listings where user_id = v_uid
      limit v_cfg.max_listings) s;
    if v_open >= v_cfg.max_listings then
      if v_may_fill then v_refuse := coalesce(v_refuse, jsonb_build_object('error', 'too_many_listings', 'detail', jsonb_build_object('limit', v_cfg.max_listings)));
      else perform public.hr_reject('too_many_listings', jsonb_build_object('limit', v_cfg.max_listings)); end if;
    end if;
    select count(*) into v_today from public.player_ledger
     where user_id = v_uid and gold <> 0 and at >= public.hr_utc_day_start(now())
       and kind = 'trade' and (intent like 'market\_list:%' or intent like 'market\_want:%');   -- MARKET-WANTED: one count of posts
    if v_today >= v_cfg.max_lists_per_day then
      if v_may_fill then v_refuse := coalesce(v_refuse, jsonb_build_object('error', 'list_daily_cap', 'detail', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day)));
      else perform public.hr_reject('list_daily_cap', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day)); end if;
    end if;
    -- MARKET-RESERVED (1091): offers from this account to that one, read under the same lock as the caps above.
    if p_for is not null then
      select count(*) into v_pair from (
        select 1 from public.market_listings where user_id = v_uid and reserved_for = p_for limit c_pair_max) s;
      if v_pair >= c_pair_max then
        perform public.hr_reject('too_many_offers', jsonb_build_object('limit', c_pair_max));
      end if;
    end if;
    -- (c) THE HERO'S LOCK ON THE ITEM (the bag's "Locked" rule): never listed.
    if exists (select 1 from public.player_item_rules
                where user_id = v_uid and slot = v_slot and item_id = p_item_id and locked) then
      perform public.hr_reject('item_locked', jsonb_build_object('item_id', p_item_id));
    end if;
    -- (d) THE ROOM ITS RETURN NEEDS: a listing keeps its kind free in Storage.
    if not public.hr_storage_room_fits(v_uid, p_item_id) then
      if v_may_fill then v_refuse := coalesce(v_refuse, jsonb_build_object('error', 'storage_no_room',
        'detail', jsonb_build_object('cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid))));
      else perform public.hr_reject('storage_no_room',
        jsonb_build_object('cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid))); end if;
    end if;
    -- (e) THE ESCROW: the debit IS the possession check, under the source's lock.
    if p_source = 'bag' then
      select qty into v_have from public.player_inventory
       where user_id = v_uid and slot = v_slot and item_id = p_item_id for update;
      v_have := coalesce(v_have, 0);
      if v_have < p_qty then
        perform public.hr_reject('insufficient_item', jsonb_build_object('item_id', p_item_id, 'have', v_have, 'need', p_qty));
      end if;
      if v_have = p_qty then
        delete from public.player_inventory where user_id = v_uid and slot = v_slot and item_id = p_item_id;
      else
        update public.player_inventory set qty = v_have - p_qty
         where user_id = v_uid and slot = v_slot and item_id = p_item_id;
      end if;
    else
      select qty into v_have from public.account_bank
       where user_id = v_uid and item_id = p_item_id for update;
      v_have := coalesce(v_have, 0);
      if v_have < p_qty then
        perform public.hr_reject('insufficient_item', jsonb_build_object('item_id', p_item_id, 'have', v_have, 'need', p_qty));
      end if;
      if v_have = p_qty then
        delete from public.account_bank where user_id = v_uid and item_id = p_item_id;
      else
        update public.account_bank set qty = v_have - p_qty, updated_at = now()
         where user_id = v_uid and item_id = p_item_id;
      end if;
    end if;
    -- MARKET-WANTED (1457-market-wanted.sql): (e2) THE FILLS. The seller's own doors first (when nothing rests no listing row is written to
    -- fire them), then the resting orders it meets, locked in the book's order, and their fills. v_id is minted now: the receipts name the
    -- listing that rests (or would have). A refusal held back above is raised only when something rests.
    v_id := gen_random_uuid();
    if v_may_fill then
      if not public.hr_market_eligible(v_uid) then
        perform public.hr_reject('market_locked', jsonb_build_object('min_level', v_cfg.min_level, 'min_skill_level', v_cfg.min_skill_level));
      end if;
      if public.hr_gm_walled(v_uid) then perform public.hr_reject('gm_walled'); end if;
      v_take := public.hr_market_wanted_take(v_uid, p_item_id, p_qty, p_ask_each, false, v_rule.ceiling_each, c_max_fills);
      v_set := public.hr_market_wanted_settle(v_uid, v_slot, v_take -> 'plan', v_id, 'list');
    end if;
    v_rest := p_qty - (v_set ->> 'qty')::bigint;
    if v_rest > 0 and v_refuse is not null then perform public.hr_reject(v_refuse ->> 'error', v_refuse -> 'detail'); end if;
    if v_rest < p_qty then
      v_sold := jsonb_build_object('qty', p_qty - v_rest, 'gross', (v_set ->> 'gross')::bigint, 'cut', (v_set ->> 'cut')::bigint,
                                   'net', (v_set ->> 'net')::bigint);
    end if;
    -- (f) THE LISTING: the account owns it, the hero is provenance, the clock is the server's.
    --     MARKET-RESERVED (1091): and, for a reserved listing, the one account that may buy it.
    --     MARKET-WANTED: only what rests, and its fee on what rests; a listing that sold whole writes no row and pays no fee.
    if v_rest > 0 then
    v_fee := greatest(v_cfg.list_fee_min, ceil(v_rest::numeric * p_ask_each::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);
    insert into public.market_listings (id, user_id, slot, source, item_id, qty, qty_listed, ask_each, fee, expires_at, reserved_for)
    values (v_id, v_uid, v_slot, p_source, p_item_id, v_rest, p_qty, p_ask_each, v_fee,
            now() + make_interval(hours => v_cfg.listing_ttl_h), p_for)
    returning id, expires_at into v_id, v_exp;
    else
      v_fee := 0;
    end if;
    -- (g) THE FEE, BURNED, from the account purse — the purse is the last lock taken.
    v_purse := public.hr_purse_move(v_uid, -v_fee, 0);
    if v_purse is null then
      perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_fee));
    end if;
    -- (h) THE VERSION AND THE JOURNAL: one row; qty is the units that went into escrow, gold
    --     the fee. It names no other account, now or later.
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', split_part(v_intent, ':for:', 1) /* OFFER-NAMES (3110-offer-names.sql): what was listed */, p_item_id, -p_qty, -v_fee, 0, 0, 0, 0, v_purse,
       jsonb_build_object('listing', v_id, 'source', p_source, 'ask_each', p_ask_each, 'fee', v_fee, 'escrow', true)
       -- MARKET-RESERVED (1091): that it was reserved, never for whom (no other account in a ledger row, threat model #1)
       || case when p_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end
       -- MARKET-WANTED: what sold on arrival and what rests
       || case when v_sold is null then '{}'::jsonb else jsonb_build_object('sold_now', v_sold, 'rest', v_rest) end);

    -- THE DECISION (its caller adds the envelope).
    v_out := jsonb_build_object('ok', true, 'listed', jsonb_build_object(
                  'listing_id', case when v_rest > 0 then v_id end, 'item_id', p_item_id, 'qty', v_rest, 'ask_each', p_ask_each,
                  'fee', v_fee, 'source', p_source, 'expires_at', v_exp)
                  || case when p_for is null then '{}'::jsonb else jsonb_build_object('reserved', true) end)
             || case when v_sold is null then '{}'::jsonb else jsonb_build_object('sold_now', v_sold) end;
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

  -- (6) RECORD THE DECISION; RELEASE THE KEY ON A VERSION CONFLICT (b346).
  if v_claimed and coalesce(v_out->>'ok', 'false') <> 'true' and v_out->>'error' = 'version_conflict' then
    delete from public.player_intents where user_id = v_uid and intent_id = p_intent_id;
  else
    update public.player_intents
       set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                         then jsonb_build_object('ok', true, 'listed', v_out->'listed')
                              || case when v_out ? 'sold_now' then jsonb_build_object('sold_now', v_out->'sold_now') else '{}'::jsonb end
                         else v_out end
     where user_id = v_uid and intent_id = p_intent_id;
  end if;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $function$;
