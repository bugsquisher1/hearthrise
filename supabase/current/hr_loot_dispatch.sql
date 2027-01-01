-- supabase/current/hr_loot_dispatch.sql: hr_loot_dispatch AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_loot_dispatch

CREATE OR REPLACE FUNCTION public.hr_loot_dispatch(p_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- 2027-01-23-loot-dispatch.sql (Tyler 2026-10-25): run the hero's loot plans on its bag, in
-- town. Every planned stack whole: deposit -> the account's Storage while it has room (a kind
-- already there always fits; new kinds in item order), sell -> the vendor's bid through ONE
-- hr_apply. Locked stacks and start-kit items are never moved. The client names nothing.
-- STORE-DAY-BUDGET (1288-store-day-budget.sql): a town good sells its hunted units whole, its other units up to the gold the store's day has left.
declare
  c_verb       constant text   := 'loot_dispatch';
  c_max_kinds  constant int    := 200;        -- hr_apply's c_max_item_kinds: the sale's lines per press
  c_max_units  constant bigint := 1000000;    -- hr_apply's c_max_item_delta: one stack's units per press
  c_max_gold   constant bigint := 50000000;   -- hr_apply's c_max_gold_delta: the sale's gold per press
  v_uid     uuid := auth.uid();
  v_r       jsonb;
  v_s       public.hunt_sessions%rowtype;
  v_version bigint;
  v_row     record;
  v_q       bigint;
  v_stored  jsonb := '{}'::jsonb;  v_stored_n int := 0;  v_stored_u bigint := 0;
  v_unpl    jsonb := '{}'::jsonb;  v_unpl_n int := 0;
  v_sitems  jsonb := '{}'::jsonb;  v_lines jsonb := '{}'::jsonb;  v_sold jsonb := '{}'::jsonb;
  v_sold_n  int := 0;  v_sold_u bigint := 0;  v_gold bigint := 0;  v_canon text := '';
  v_locked  int := 0;  v_kit int := 0;  v_later int := 0;
  v_own     bigint;  v_hunted jsonb := '{}'::jsonb;        -- the units of a town good this hero's hunts landed
  v_left    bigint;  v_cut boolean;  v_short int := 0;     -- the gold the store still pays for town goods today (read when one asks); stacks it cut
  v_a       jsonb;
  v_refused text;
  v_sold_ok boolean := false;
  -- MARKET-WANTED (1457-market-wanted.sql): the players' orders before the shop
  c_max_fills  constant int := 50;            -- fills one press makes
  v_sell    jsonb := '[]'::jsonb;              -- the Sell stacks, item order, priced after the players took theirs
  v_plan    jsonb := '[]'::jsonb;  v_take jsonb;  v_set jsonb;  v_pfills int := 0;
  v_to      jsonb := '{}'::jsonb;  v_to_n int := 0;  v_book jsonb := '{}'::jsonb;  v_bagq bigint;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- IDEMPOTENCY (unlocked pre-check): a decided key answers its stored result.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql): an unpaid town window is priced
  -- at the bag that existed during it, so nothing leaves the bag while one is open.
  v_r := public.hr_settle_first_noted(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('bank_move') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;

  -- (1) THE HERO: its advisory key, its row, its open hunt (hr_hunt_lock) ...
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select version into v_version from public.player_state where user_id = v_uid and slot = p_slot;
  if v_version is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- ... the same key AGAIN, under the lock: a press racing this one on its key has committed by now.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- A hero out hunting is not in town (Storage is at home, the vendor in town).
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunting', 'hunt', v_s.hunt_id)); end if;
  -- (2) THE ACCOUNT'S STORAGE LOCK (hr_bank_move's key), before anything below can take the purse.
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- (3) THE PLAN, read under the locks: every bag stack with a deposit or sell plan, item order.
  for v_row in
    select i.item_id, i.qty, r.loot_rule as plan, r.locked, vv.unit,
           exists (select 1 from public.hr_trade_recipes t where t.face = i.item_id) as town
      from public.player_inventory i
      join public.player_item_rules r on r.user_id = i.user_id and r.slot = i.slot and r.item_id = i.item_id
      left join public.hr_hunt_vendor_value vv on vv.item_id = i.item_id
     where i.user_id = v_uid and i.slot = p_slot and i.qty > 0 and r.loot_rule in ('deposit', 'sell')
     order by i.item_id
       for update of i
  loop
    if v_row.locked then v_locked := v_locked + 1; continue; end if;
    if public.hr_loot_plan_refusal(v_row.item_id, v_row.plan) is not null then v_kit := v_kit + 1; continue; end if;
    if v_row.plan = 'deposit' then
      -- BAG -> STORAGE, the whole stack, while the account has room (hr_bank_move's rule:
      -- the kinds in Storage + the kinds it has listed, under its own cap).
      if not public.hr_storage_room_fits(v_uid, v_row.item_id) then
        v_unpl := v_unpl || jsonb_build_object(v_row.item_id, v_row.qty);
        v_unpl_n := v_unpl_n + 1;
        continue;
      end if;
      delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_row.item_id;
      insert into public.account_bank as b (user_id, item_id, qty, updated_at)
        values (v_uid, v_row.item_id, v_row.qty, now())
        on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
      v_stored := v_stored || jsonb_build_object(v_row.item_id, v_row.qty);
      v_stored_n := v_stored_n + 1;
      v_stored_u := v_stored_u + v_row.qty;
    else
      -- MARKET-WANTED (1457-market-wanted.sql): a Sell stack is priced after the players' orders take what they will (3b, 3c).
      v_sell := v_sell || jsonb_build_array(jsonb_build_object('item_id', v_row.item_id, 'qty', v_row.qty, 'unit', v_row.unit, 'town', v_row.town));
    end if;
  end loop;

  -- MARKET-WANTED (1457-market-wanted.sql): (3b) THE PLAYERS FIRST. Each Sell stack meets the resting item orders of other accounts priced
  -- ABOVE the shop's bid (the highest, then the oldest), at each order's max_each, while the market is open, the item listable and the
  -- account admitted, eligible and not walled: hr_market_wanted_take locks them (item order), one hr_market_wanted_settle pays every fill
  -- (the purses last, ascending; the caps re-read under them). The units leave the bag here. The store's day never reads a player sale.
  if jsonb_array_length(v_sell) > 0 and (select c.enabled from public.hr_market_config c) and public.hr_admitted(v_uid)
     and public.hr_market_eligible(v_uid) and not public.hr_gm_walled(v_uid) then
    for v_row in
      select x.item_id, x.qty, x.unit, m.ceiling_each
        from jsonb_to_recordset(v_sell) as x(item_id text, qty bigint, unit bigint, town boolean)
        join public.hr_market_items m on m.item_id = x.item_id and m.listable
       order by x.item_id
    loop
      exit when v_pfills >= c_max_fills;
      v_take := public.hr_market_wanted_take(v_uid, v_row.item_id, least(v_row.qty, c_max_units), v_row.unit, true, v_row.ceiling_each,
                                             c_max_fills - v_pfills);
      v_plan := v_plan || (v_take -> 'plan');
      v_pfills := v_pfills + jsonb_array_length(v_take -> 'plan');
    end loop;
    if jsonb_array_length(v_plan) > 0 then
      v_set := public.hr_market_wanted_settle(v_uid, p_slot, v_plan, null, 'dispatch');
      for v_row in
        select e.key as item_id, (e.value ->> 'qty')::bigint as qty, (e.value ->> 'net')::bigint as net, x.qty as bag, x.town
          from jsonb_each(v_set -> 'items') e
          join jsonb_to_recordset(v_sell) as x(item_id text, qty bigint, unit bigint, town boolean) on x.item_id = e.key
         order by e.key
      loop
        delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_row.item_id and qty = v_row.qty;
        if not found then
          update public.player_inventory set qty = qty - v_row.qty where user_id = v_uid and slot = p_slot and item_id = v_row.item_id;
        end if;
        v_to := v_to || jsonb_build_object(v_row.item_id, jsonb_build_object('qty', v_row.qty, 'gold', v_row.net));
        v_to_n := v_to_n + 1;
        -- (3c) A TOWN GOOD'S HUNTED UNITS: the players took its other units first, so only what they took beyond those is hunted loot
        --      gone (booked once, as a shop sale books it), and the shop's exemption below reads only the hunted units still in the bag.
        if v_row.town then
          v_bagq := v_row.qty - (v_row.bag - least(v_row.bag, public.hr_hunt_loot_unsold(v_uid, p_slot, v_row.item_id)));
          if v_bagq > 0 then v_book := v_book || jsonb_build_object(v_row.item_id, v_bagq); end if;
        end if;
      end loop;
      if v_book <> '{}'::jsonb then perform public.hr_hunt_loot_book(v_uid, p_slot, v_book); end if;
    end if;
  end if;

  -- (3d) THE SHOP, for what the players left: the stacks' own rule, as before (MARKET-WANTED: the bag's units less the players').
  for v_row in
    select x.item_id, x.qty - coalesce((v_to -> x.item_id ->> 'qty')::bigint, 0) as qty, x.unit, x.town
      from jsonb_to_recordset(v_sell) as x(item_id text, qty bigint, unit bigint, town boolean)
     order by x.item_id
  loop
    continue when v_row.qty <= 0;
      -- SELL: priced by the catalogue's bid alone; one press stays inside hr_apply's clamps
      -- (what does not fit stays in the bag for the next press, counted as `later`).
      v_q := least(v_row.qty, c_max_units);
      -- A TOWN GOOD: this hero's hunted units first, then the store's day for the rest (no lock: a sale that raced this read is hr_apply's to refuse)
      v_own := 0;  v_cut := false;
      if v_row.town then
        v_own := least(v_q, public.hr_hunt_loot_unsold(v_uid, p_slot, v_row.item_id));
        if v_left is null and v_q > v_own then v_left := greatest(0, public.hr_store_budget_of(v_uid) - public.hr_store_budget_used(v_uid)); end if;
        if v_q - v_own > v_left / v_row.unit then v_q := v_own + v_left / v_row.unit; v_cut := true; end if;
      end if;
      if v_q > 0 and (v_sold_n >= c_max_kinds or v_gold + v_q * v_row.unit > c_max_gold) then v_later := v_later + 1; continue; end if;
      if v_cut then v_short := v_short + 1; elsif v_q < v_row.qty then v_later := v_later + 1; end if;
      continue when v_q = 0;
      if v_q > v_own and v_row.town then v_left := v_left - (v_q - v_own) * v_row.unit; end if;
      if v_own > 0 then v_hunted := v_hunted || jsonb_build_object(v_row.item_id, v_own); end if;
      v_sitems := v_sitems || jsonb_build_object(v_row.item_id, -v_q);
      v_lines  := v_lines || jsonb_build_object(v_row.item_id, jsonb_build_array(v_q, v_row.unit));
      v_sold   := v_sold || jsonb_build_object(v_row.item_id, v_q);
      v_canon  := v_canon || v_row.item_id || '*' || v_q || ',';
      v_sold_n := v_sold_n + 1;
      v_sold_u := v_sold_u + v_q;
      v_gold   := v_gold + v_q * v_row.unit;
  end loop;

  -- (4) THE SALE: ONE hr_apply, the vendor_sell_many journal (kind shop, gold_kind vendor_sale,
  -- gold_in stamped, its item_locked refusal and its day budget), the purse locked last.
  if v_sold_n > 0 then
    v_a := public.hr_apply(v_uid, p_slot, v_version, md5(p_idem::text || ':loot_dispatch_sell')::uuid,
             jsonb_build_object('gold', v_gold, 'items', v_sitems,
               'journal', jsonb_build_object('kind', 'shop',
                 'intent', 'vendor_sell_many:' || v_sold_n || ':' || left(md5(v_canon), 16),
                 'meta', jsonb_build_object('lines', v_lines, 'via', c_verb)
                         || case when v_hunted = '{}'::jsonb then '{}'::jsonb else jsonb_build_object('hunted', v_hunted) end)));
    v_sold_ok := coalesce(v_a->>'ok', '') = 'true';
    if not v_sold_ok then v_refused := coalesce(v_a->>'error', 'refused'); end if;
    -- a hunted unit is loot once
    if v_sold_ok and v_hunted <> '{}'::jsonb then perform public.hr_hunt_loot_book(v_uid, p_slot, v_hunted); end if;
  end if;

  -- NOTHING MOVED: a refusal (writes nothing, keeps the key free).
  if v_stored_n = 0 and not v_sold_ok and v_to_n = 0 then   -- MARKET-WANTED: a sale to a player moved something
    if v_refused is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_refused) || coalesce(v_a - 'ok' - 'error', '{}'::jsonb));
    end if;
    if v_unpl_n > 0 then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full',
        'cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid), 'stacks', v_unpl_n));
    end if;
    if v_short > 0 then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'store_budget',
        'limit', public.hr_store_budget_of(v_uid), 'left', v_left, 'stacks', v_short));
    end if;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'nothing_to_dispatch',
      'locked', v_locked, 'kit', v_kit, 'later', v_later));
  end if;

  -- THE DEPOSIT'S JOURNAL: one aggregate row (rule 6 - never per stack). qty is the BAG-side
  -- signed total (negative); meta.items names every stack; the other side is the account's.
  if v_stored_n > 0 then
    insert into public.player_ledger (user_id, slot, kind, intent, qty, meta)
      values (v_uid, p_slot, 'bank', c_verb || ':deposit', -v_stored_u,
              jsonb_build_object('dir', 'deposit', 'depot', 'account', 'items', v_stored, 'stacks', v_stored_n));
  end if;
  -- ONE VERSION STEP per press: hr_apply's when it sold, else this one.
  if v_sold_ok then
    v_version := (v_a->>'version')::bigint;
  else
    v_version := v_version + 1;
    update public.player_state set version = v_version, updated_at = now() where user_id = v_uid and slot = p_slot;
  end if;

  v_r := jsonb_build_object('ok', true, 'version', v_version,
    'stored', jsonb_build_object('stacks', v_stored_n, 'units', v_stored_u, 'items', v_stored),
    'sold', case when v_sold_ok then jsonb_build_object('stacks', v_sold_n, 'units', v_sold_u, 'gold', v_gold, 'items', v_sold)
                 else jsonb_build_object('stacks', 0, 'units', 0, 'gold', 0, 'items', '{}'::jsonb) end,
    'unplaced', jsonb_build_object('stacks', v_unpl_n, 'items', v_unpl,
                  'why', case when v_unpl_n > 0 then 'storage_full' end,
                  'cap', public.hr_storage_room_cap(v_uid), 'used', public.hr_storage_room_used(v_uid)),
    'kept', jsonb_build_object('locked', v_locked, 'kit', v_kit, 'later', v_later, 'store', v_short),
    'store_left', case when v_short > 0 or v_refused = 'store_budget'
                       then greatest(0, public.hr_store_budget_of(v_uid) - public.hr_store_budget_used(v_uid)) end,
    'sell_refused', v_refused,
    'to_players', v_to);   -- MARKET-WANTED (1457-market-wanted.sql): {item_id: {qty, gold}}, gold the net paid in
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $function$;
