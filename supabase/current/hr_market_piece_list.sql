-- supabase/current/hr_market_piece_list.sql: hr_market_piece_list AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_market_piece_list

CREATE OR REPLACE FUNCTION public.hr_market_piece_list(p_user uuid, p_slot integer, p_intent_id uuid, p_piece uuid, p_ask bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_rate constant int := 60;     -- the market's own write bucket, per account per minute (the stacks' 'market' bucket)
  v_uid  uuid;
  v_role text;
  v_slot int := coalesce(p_slot, 0);
  v_cfg  public.hr_market_config%rowtype;
  v_p    public.trait_pieces%rowtype;
  v_ver  bigint;
  v_floor bigint; v_ceil bigint;
  v_open int; v_today int;
  v_fee  bigint; v_purse bigint;
  v_id   uuid; v_exp timestamptz;
  v_prev jsonb; v_prev_intent text; v_prev_slot int;
  v_claimed boolean := false;
  v_intent text;
  v_out  jsonb;
  v_msg text; v_det text; v_sqlstate text;
  -- MARKET-WANTED (1457-market-wanted.sql): a resting piece order this piece meets
  v_w record; v_fill jsonb; v_spend numeric; v_recv numeric; v_day0 timestamptz := public.hr_utc_day_start(now());
begin
  -- MARKET-PIECES (1271-market-pieces.sql): one free Rare, Very Rare or Signature of the account goes on the Weighhouse at its owner's
  -- ask, held on its own row; the stacks' fee, caps, gates and journal.
  -- (0) THE IDENTITY SEAM (hr_market_buy's): the engine names its verified subject; any other caller is auth.uid() and nobody else.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role = 'hr_engine' then
    v_uid := coalesce(p_user, auth.uid());
  else
    v_uid := auth.uid();
    if p_user is not null and p_user is distinct from v_uid then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_list', 'forbidden_impersonation',
        jsonb_build_object('claimed_user', p_user, 'role', v_role));
      return jsonb_build_object('ok', false, 'error', 'forbidden_impersonation');
    end if;
  end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_intent_id is null then return jsonb_build_object('ok', false, 'error', 'missing_intent_id'); end if;
  if v_slot < 0 or v_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_piece is null then return jsonb_build_object('ok', false, 'error', 'bad_request', 'detail', jsonb_build_object('field', 'piece')); end if;
  if p_ask is null or p_ask <= 0 or p_ask > 1000000000 then return jsonb_build_object('ok', false, 'error', 'bad_price'); end if;

  -- (1) THE REPLAY PRE-CHECK, unlocked, FIRST (1123's press-key-first): a decided press answers its decision before the switch, closed
  --     mode and the bucket can refuse its resend. The key is a market list key whose source is 'piece'.
  v_intent := 'market_list:piece:' || p_piece::text || ':' || p_ask::text;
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

  -- (2) THE GATES: the switch, closed mode, the pieces' switch, the bucket. No settle: a piece is the account's, never an engine input
  --     while it is free (a worn piece is refused below).
  select * into v_cfg from public.hr_market_config;
  if not v_cfg.enabled then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  if not public.hr_admitted(v_uid) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_rate_ok(v_uid, 'market', c_rate, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'market_list', 'rate_limited',
        jsonb_build_object('limit', c_rate, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'market') - c_rate));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- (3) THE LOCKS, the header's order: the acting hero, then the account's Storage lock (every list of the account, stacks and pieces,
  --     takes it, so the open and daily counts below are one count).
  perform public.hr_hunt_lock(v_uid, v_slot);
  select version into v_ver from public.player_state where user_id = v_uid and slot = v_slot;
  if v_ver is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (4) THE CLAIM, under the locks.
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

  -- ══ THE PROTECTED BLOCK ═══════════════════════════════════════════════
  begin
    -- (a) THE PIECE, under its row lock: the account's own, not worn, not held.
    select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
    if v_p.id is null then perform public.hr_reject('unknown_piece', jsonb_build_object('piece', p_piece)); end if;
    if v_p.worn_slot is not null then
      perform public.hr_reject('piece_worn', jsonb_build_object('worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot)));
    end if;
    if v_p.escrow is not null then perform public.hr_reject('piece_escrowed', jsonb_build_object('escrow', v_p.escrow)); end if;
    -- RARE-LOCK (2950-rare-lock.sql): before a price, a Wanted or the fee is read
    if v_p.locked then perform public.hr_reject('item_locked', jsonb_build_object('item_id', v_p.base, 'piece', v_p.id)); end if;
    -- (b) THE BAND, from the server's catalogue, never the request: the store's price to the ceiling on the piece's book value.
    select b.floor_ask, b.ceiling_ask into v_floor, v_ceil from public.hr_market_piece_band(v_p.rarity, v_p.item_level, v_p.traits) b;
    -- SIGNATURE-PRICE (2836-signature-own-price.sql): a Signature's lowest price is what the store pays for that Signature
    if v_floor is not null and v_p.signature is not null then v_floor := public.hr_piece_bid(v_p); end if;
    if v_floor is null then perform public.hr_reject('not_tradeable', jsonb_build_object('why', 'no_price')); end if;
    if p_ask < v_floor then perform public.hr_reject('price_below_shop', jsonb_build_object('floor', v_floor)); end if;
    if p_ask > v_ceil then perform public.hr_reject('price_above_cap', jsonb_build_object('ceiling', v_ceil)); end if;
    if p_ask > v_cfg.max_gross then perform public.hr_reject('listing_too_large', jsonb_build_object('max_gross', v_cfg.max_gross)); end if;
    -- THE LISTING FEE, burned: the stacks' rule on a count of one (1% of the ask, rounded UP, never under the minimum).
    v_fee := greatest(v_cfg.list_fee_min, ceil(p_ask::numeric * v_cfg.list_fee_bp::numeric / 10000)::bigint);
    -- MARKET-WANTED (1457-market-wanted.sql): (b2) A RESTING PIECE ORDER IT MEETS buys it now, at the order's max (no listing, no fee):
    --     the highest max, then the oldest, of another account, the max inside this piece's own band. An order whose buyer is not eligible,
    --     not admitted, walled or gone, or whose hero holds a piece of this kill, is passed over; the day's caps (read unlocked here, re-read
    --     by the fill under the purses) pass over what cannot fill. The first that passes is the one: the fill takes the purses.
    if public.hr_market_eligible(v_uid) and not public.hr_gm_walled(v_uid) then
      for v_w in
        select w.id, w.user_id, w.slot, w.max_each, w.crit from public.market_wanted w
         where w.kind = 'piece' and (w.crit ->> 'slot') = v_p.slot and w.user_id <> v_uid and w.expires_at > now()
           and w.max_each >= p_ask and w.max_each >= v_floor and w.max_each <= v_ceil
         order by w.max_each desc, w.posted_at, w.id
         limit 20
           for update
      loop
        continue when not public.hr_market_piece_meets(v_w.crit, v_p.slot, v_p.rarity, v_p.traits);
        continue when not public.hr_market_eligible(v_w.user_id) or not public.hr_admitted(v_w.user_id) or public.hr_gm_walled(v_w.user_id);
        continue when not exists (select 1 from public.player_state ps where ps.user_id = v_w.user_id and ps.slot = v_w.slot);
        continue when exists (select 1 from public.trait_pieces q where q.instance_id = v_p.instance_id and q.user_id = v_w.user_id
                                and q.found_slot = v_w.slot and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit);
        v_spend := v_cfg.max_spend_per_day - (select coalesce(sum(-l.gold), 0) from public.player_ledger l where l.user_id = v_w.user_id
                     and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_buy:%');
        continue when v_spend < v_w.max_each;
        v_recv := v_cfg.max_proceeds_per_day - (select coalesce(sum(l.gold), 0) from public.player_ledger l where l.user_id = v_uid
                    and l.gold <> 0 and l.at >= v_day0 and l.kind = 'trade' and l.intent like 'market\_sold:%');
        continue when v_recv < v_w.max_each - ceil(v_w.max_each::numeric * v_cfg.house_tax_bp / 10000);
        v_fill := public.hr_market_piece_fill(v_uid, v_slot, v_w.user_id, v_w.slot, v_p.id, v_w.max_each, null, v_w.id, 'list');
        exit;
      end loop;
    end if;
    if coalesce(v_fill ->> 'ok', 'false') = 'true' then
      -- SOLD ON ARRIVAL: one market_list:piece row with no gold (no listing, no fee: no listing for the day's count), the version, the answer.
      update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
      insert into public.player_ledger
        (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
      values
        (v_uid, v_slot, 'trade', v_intent, v_p.base, null, 0, 0, 0, 0, 0,
         jsonb_build_object('listing', null, 'source', 'piece', 'ask_each', p_ask, 'qty', 1, 'fee', 0, 'escrow', false,
           'sold_now', jsonb_build_object('qty', 1, 'gross', (v_fill ->> 'gross')::bigint, 'cut', (v_fill ->> 'cut')::bigint, 'net', (v_fill ->> 'net')::bigint),
           'piece', v_fill -> 'piece'));
      v_out := public.hr_state_of(v_uid, v_slot)
               || jsonb_build_object('listed', jsonb_build_object('listing_id', null, 'piece', v_p.id, 'ask', p_ask, 'fee', 0, 'expires_at', null),
                    'sold_now', jsonb_build_object('qty', 1, 'gross', (v_fill ->> 'gross')::bigint, 'cut', (v_fill ->> 'cut')::bigint,
                                                   'net', (v_fill ->> 'net')::bigint));
    else
    -- (c) THE ACCOUNT'S CAPS, read under its Storage lock: open listings (stacks and pieces, ONE count) and new listings today (the
    --     ledger's market_list rows, a piece's among them).
    select count(*) into v_open from (
      select 1 from public.market_listings where user_id = v_uid
      union all
      select 1 from public.market_piece_listings where user_id = v_uid
      limit v_cfg.max_listings) s;
    if v_open >= v_cfg.max_listings then
      perform public.hr_reject('too_many_listings', jsonb_build_object('limit', v_cfg.max_listings));
    end if;
    select count(*) into v_today from public.player_ledger
     where user_id = v_uid and gold <> 0 and at >= public.hr_utc_day_start(now())
       and kind = 'trade' and (intent like 'market\_list:%' or intent like 'market\_want:%');   -- MARKET-WANTED: one count of posts
    if v_today >= v_cfg.max_lists_per_day then
      perform public.hr_reject('list_daily_cap', jsonb_build_object('used', v_today, 'limit', v_cfg.max_lists_per_day));
    end if;
    -- (d) THE ESCROW: the row itself is held, never copied; the listing names it (its eligibility gate and the wall fire on the insert).
    update public.trait_pieces set escrow = 'market' where id = v_p.id;
    insert into public.market_piece_listings (piece_id, user_id, slot, piece_slot, rarity, ask, fee, expires_at)
    values (v_p.id, v_uid, v_slot, v_p.slot, v_p.rarity, p_ask, v_fee, now() + make_interval(hours => v_cfg.listing_ttl_h))
    returning id, expires_at into v_id, v_exp;
    -- (e) THE FEE, BURNED, from the account purse: the purse is the last lock taken.
    v_purse := public.hr_purse_move(v_uid, -v_fee, 0);
    if v_purse is null then
      perform public.hr_reject('insufficient_gold', jsonb_build_object('have', public.hr_purse_of(v_uid), 'need', v_fee));
    end if;
    -- (f) THE VERSION AND THE JOURNAL: one row, a market listing whose source is 'piece'. No stack quantity (a piece is no stack unit);
    --     the piece as it was listed in meta. It names no other account.
    update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot;
    insert into public.player_ledger
      (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, purse, meta)
    values
      (v_uid, v_slot, 'trade', v_intent, v_p.base, null, -v_fee, 0, 0, 0, 0, v_purse,
       jsonb_build_object('listing', v_id, 'source', 'piece', 'ask_each', p_ask, 'qty', 1, 'fee', v_fee, 'escrow', true,
         'piece', jsonb_build_object('id', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                     'signature', v_p.signature, 'il', v_p.item_level, 'ground', v_p.hunt_id, 'depth', v_p.depth)));
    v_out := public.hr_state_of(v_uid, v_slot)
             || jsonb_build_object('listed', jsonb_build_object(
                  'listing_id', v_id, 'piece', v_p.id, 'ask', p_ask, 'fee', v_fee, 'expires_at', v_exp));
    end if;   -- MARKET-WANTED: the listing path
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

  -- (5) RECORD THE DECISION. No hero version is read, so no answer releases its key: every decision is final.
  update public.player_intents
     set result = case when coalesce(v_out->>'ok', 'false') = 'true'
                       then jsonb_build_object('ok', true, 'listed', v_out->'listed')
                            || case when v_out ? 'sold_now' then jsonb_build_object('sold_now', v_out->'sold_now') else '{}'::jsonb end
                       else v_out end
   where user_id = v_uid and intent_id = p_intent_id;
  if coalesce(v_out->>'ok', 'false') <> 'true' then
    perform public.hr_record_rejection(v_uid, v_slot, v_intent, v_out->>'error', v_out - 'ok' - 'error');
  end if;
  return v_out;
end $function$;
