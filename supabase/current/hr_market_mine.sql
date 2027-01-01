-- supabase/current/hr_market_mine.sql: hr_market_mine AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_market_mine

CREATE OR REPLACE FUNCTION public.hr_market_mine(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_g jsonb; v_uid uuid; v_list jsonb; v_hist jsonb; v_day0 timestamptz := public.hr_utc_day_start(now()); v_today jsonb;
  v_pieces jsonb;   -- MARKET-PIECES (1271-market-pieces.sql)
  v_wanted jsonb;   -- MARKET-WANTED (1457-market-wanted.sql)
  v_totals jsonb;   -- MARKET-TRAIT-FILTER (1550-market-trait-filter.sql)
begin
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_mine');
  if v_g is not null then return v_g; end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'item_id', l.item_id, 'qty', l.qty, 'qty_listed', l.qty_listed,
                  'ask_each', l.ask_each, 'fee', l.fee, 'source', l.source, 'listed_by', l.slot,
                  'posted_at', l.posted_at, 'expires_at', l.expires_at,
                  'received', coalesce((select sum(x.gold_net) from public.market_sales x where x.listing_id = l.id), 0),
                  -- MARKET-RESERVED (1091): who the seller reserved it for, by the server's name for that player
                  'for', case when l.reserved_for is null then null else case when l.for_slot is null then '{"name":"Adventurer"}'::jsonb else public.hr_social_person_to(v_uid, l.reserved_for, l.for_slot, true) end->>'name' end)
                  order by l.posted_at desc), '[]'::jsonb)
    into v_list
    from (select * from public.market_listings where user_id = v_uid order by posted_at desc limit 100) l;
  -- MARKET-PIECES (1271-market-pieces.sql): the account's own piece listings, beside the stacks, each with its piece (it is the account's
  -- own: its id is shown here and nowhere a buyer reads).
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'ask', l.ask, 'fee', l.fee, 'listed_by', l.slot,
                  'posted_at', l.posted_at, 'expires_at', l.expires_at,
                  'piece', jsonb_build_object('id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits,
                                              'signature', p.signature, 'il', p.item_level, 'ground', p.hunt_id, 'depth', p.depth)
                    -- HEARTH-MOLDS (2672-hearth-molds.sql)
                    || case when p.rarity = 'mold' then jsonb_build_object('mold', public.hr_mold_recipe(p.id)) else '{}'::jsonb end)
                  order by l.posted_at desc), '[]'::jsonb)
    into v_pieces
    from (select * from public.market_piece_listings where user_id = v_uid order by posted_at desc limit 100) l
    join public.trait_pieces p on p.id = l.piece_id;
  -- MARKET-WANTED (1457-market-wanted.sql): the account's own open orders (its own: their ids are shown here and nowhere else).
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'kind', w.kind, 'item_id', w.item_id, 'crit', w.crit, 'qty_wanted', w.qty_wanted,
                  'qty_left', w.qty_left, 'max_each', w.max_each, 'held', w.held, 'fee', w.fee, 'placed_by', w.slot,
                  'posted_at', w.posted_at, 'expires_at', w.expires_at) order by w.posted_at desc), '[]'::jsonb)
    into v_wanted
    from (select * from public.market_wanted where user_id = v_uid order by posted_at desc limit 100) w;
  select coalesce(jsonb_agg(jsonb_build_object('at', h.at, 'hero', h.slot,
                  'what', case split_part(h.intent, ':', 1) when 'market_list' then 'listed' when 'market_buy' then 'bought'
                                when 'market_sold' then 'sold' when 'market_cancel' then 'cancelled' when 'market_expire' then 'returned'
                                when 'market_declined' then 'declined'   -- MARKET-RESERVED (1091)
                                when 'market_want' then 'wanted' when 'market_want_cancel' then 'cancelled'   -- MARKET-WANTED (1457)
                                when 'market_want_expire' then 'returned' end,
                  'item_id', h.item_id, 'qty', coalesce(h.qty, (h.meta->>'qty')::bigint), 'gold', coalesce(h.gold, 0),
                  'each', coalesce(h.meta->'each', h.meta->'ask_each'), 'fee', h.meta->'fee', 'cut', h.meta->'cut',
                  'deliver', h.meta->'deliver', 'source', h.meta->'source', 'reason', h.meta->'reason',
                  'reserved', h.meta->'reserved',   -- MARKET-RESERVED (1091)
                  'piece', h.meta->'piece',
                  -- MARKET-WANTED (1457-market-wanted.sql): an order's own rows (placed, refunded) and whether a row was one
                  'wanted', h.meta->'wanted', 'crit', h.meta->'crit', 'max_each', h.meta->'max_each', 'held', h.meta->'held',
                  'refunded', h.meta->'refunded', 'via', h.meta->'via') order by h.at desc), '[]'::jsonb)   -- MARKET-PIECES (1271-market-pieces.sql): the piece a row moved, or null
    into v_hist
    from (select at, slot, intent, item_id, qty, gold, meta from public.player_ledger
           where user_id = v_uid and kind = 'trade' and at >= now() - interval '30 days' and intent like 'market\_%'
             and intent not like 'market\_want\_fill:%'   -- MARKET-WANTED: an order's escrow back through the purse is half of its buy row
           order by at desc limit 200) h;
  select jsonb_build_object(
           'open', (select count(*) from public.market_listings where user_id = v_uid)
                   + (select count(*) from public.market_piece_listings where user_id = v_uid),   -- MARKET-PIECES (1271-market-pieces.sql)
           'listed', (select count(*) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_list:%'),
           'spent', (select coalesce(sum(-gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_buy:%'),
           'received', (select coalesce(sum(gold), 0) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_sold:%'),
           -- MARKET-WANTED (1457-market-wanted.sql): open orders, and orders placed today (they share max_lists_per_day with listed)
           'orders', (select count(*) from public.market_wanted where user_id = v_uid),
           'wanted', (select count(*) from public.player_ledger where user_id = v_uid and gold <> 0 and at >= v_day0
                        and kind = 'trade' and intent like 'market\_want:%'))
    into v_today;
  -- MARKET-TRAIT-FILTER (1550-market-trait-filter.sql): the same 30 days in two sums, over every row and not only the 200 History shows.
  -- Spent is what left for good: goods bought (a Wanted's fills too) and the fees of listing and posting. The gold an open Wanted holds is
  -- in neither sum: it is the account's until it buys. Received is what sales paid after the cut.
  select jsonb_build_object(
           'spent', coalesce(sum(case when intent like 'market\_buy:%' or intent like 'market\_list:%' then greatest(0, -gold)
                                      when intent like 'market\_want:%' then greatest(0, coalesce((meta->>'fee')::bigint, 0)) else 0 end), 0),
           'received', coalesce(sum(case when intent like 'market\_sold:%' then greatest(0, gold) else 0 end), 0))
    into v_totals
    from public.player_ledger
   where user_id = v_uid and kind = 'trade' and at >= now() - interval '30 days' and intent like 'market\_%'   -- player_ledger_market_idx's words (1352)
     and gold <> 0
     and (intent like 'market\_buy:%' or intent like 'market\_list:%' or intent like 'market\_want:%' or intent like 'market\_sold:%');
  return jsonb_build_object('ok', true, 'listings', v_list, 'pieces', v_pieces, 'history', v_hist, 'today', v_today, 'rules', public.hr_market_rules(),
                            'locked', not public.hr_market_eligible(v_uid),
                            'totals', v_totals,   -- MARKET-TRAIT-FILTER (1550)
                            'wanted', v_wanted, 'max_wanted', (select c.max_wanted from public.hr_market_config c));   -- MARKET-WANTED (1457)
end $function$;
