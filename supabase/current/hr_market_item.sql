-- supabase/current/hr_market_item.sql: hr_market_item AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_market_item

CREATE OR REPLACE FUNCTION public.hr_market_item(p_user uuid, p_slot integer, p_item_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_g jsonb; v_uid uuid; v_sum jsonb; v_asks jsonb; v_hist jsonb; v_recent jsonb;
  v_bids jsonb;   -- MARKET-WANTED (1457-market-wanted.sql)
begin
  v_g := public.hr_market_read_gate(p_user, p_slot, 'market_item');
  if v_g is not null then return v_g; end if;
  if not (select enabled from public.hr_market_config) then return jsonb_build_object('ok', false, 'error', 'market_closed'); end if;
  v_uid := case when coalesce(nullif(current_setting('role', true), 'none'), session_user) = 'hr_engine'
                then coalesce(p_user, auth.uid()) else auth.uid() end;
  v_sum := public.hr_market_item_summary(p_item_id);
  if v_sum is null then return jsonb_build_object('ok', false, 'error', 'unknown_item'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('each', g.ask_each, 'qty', g.qty, 'listings', g.ls) order by g.ask_each), '[]'::jsonb)
    into v_asks
    from (select c.ask_each, sum(c.qty) as qty,
                 jsonb_agg(jsonb_build_object('id', c.id, 'qty', c.qty, 'mine', c.user_id = v_uid) order by c.posted_at) as ls
            from (select l.id, l.user_id, l.qty, l.ask_each, l.posted_at from public.market_listings l
                   where l.item_id = p_item_id and l.expires_at > now()
                     and l.reserved_for is null   -- MARKET-RESERVED (1091): nobody sees, so nobody presses, another's offer
                   order by l.ask_each, l.posted_at limit 50) c
           group by c.ask_each) g;
  select coalesce(jsonb_agg(jsonb_build_object('day', y.day, 'trades', y.trades, 'qty', y.qty,
                            'avg_each', round(y.gross::numeric / y.qty), 'low', y.low_each, 'high', y.high_each) order by y.day), '[]'::jsonb)
    into v_hist
    from public.market_item_daily y
   where y.item_id = p_item_id and y.day >= (now() at time zone 'UTC')::date - 29;
  select coalesce(jsonb_agg(jsonb_build_object('qty', s.qty, 'each', s.gold_gross / s.qty, 'at', s.at) order by s.at desc), '[]'::jsonb)
    into v_recent
    from (select x.qty, x.gold_gross, x.at from public.market_sales x
           where x.item_id = p_item_id and not x.same_network
             and not x.reserved   -- MARKET-RESERVED (1091)
           order by x.at desc limit 10) s;
  -- MARKET-WANTED (1457-market-wanted.sql): the open orders of OTHER accounts for it, summed: anonymous (no id, no account, no name).
  select jsonb_build_object('orders', count(*), 'qty', coalesce(sum(w.qty_left), 0), 'best_each', max(w.max_each),
         'best_qty', coalesce(sum(w.qty_left) filter (where w.top), 0))   -- WANTED-TOP (1705): how many are wanted at best_each itself
    into v_bids
    from (select x.*, x.max_each = max(x.max_each) over () as top from public.market_wanted x
           where x.kind = 'item' and x.item_id = p_item_id and x.expires_at > now() and x.user_id <> v_uid) w;
  return jsonb_build_object('ok', true, 'item', v_sum, 'asks', v_asks, 'history', v_hist, 'recent', v_recent,
                            'rules', public.hr_market_rules(), 'bids', v_bids);
end $function$;
