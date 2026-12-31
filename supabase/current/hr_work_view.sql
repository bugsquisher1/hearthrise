-- supabase/current/hr_work_view.sql: hr_work_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_work_view

CREATE OR REPLACE FUNCTION public.hr_work_view(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_w constant jsonb := public.hr_work_town_of(p_user);
begin
  -- WORK-BENCHES (1502-work-benches.sql §4; its tools 1523; the goods 1676-bench-goods.sql): every price here is priced again by the verb that takes it. Null while dark.
  if v_w is null then return null; end if;
  -- WORK-TOOLS (1523-work-tools.sql): a made tool's life, and each trade's stock of them
  -- TOOL-FITTINGS (1693-tool-fittings.sql): every fitting, what it does, the time left on it and Storage's stock; a bench's own pace is `bench_pace`
  return jsonb_build_object(
    -- TOOLS-WEAR-FROM (1800-tools-wear-from.sql): the Level this company's tools start to wear at, while it is ahead
    'tool', (select jsonb_build_object('wears_from', case when public.hr_faction_top_level(p_user) < t.wears_from then t.wears_from end, 'life_ms', t.life_ms, 'made_life_ms', (select max(m.life_ms) from public.hr_trade_tools m), 'price', public.hr_work_tool_price(public.hr_faction_top_level(p_user))) from public.hr_work_tool t),
    'fits', (select coalesce(jsonb_agg(jsonb_build_object('id', f.fit, 'item', f.item_id, 'life_ms', f.life_ms, 'pace_pm', f.pace_pm, 'yield_pm', f.yield_pm, 'xp_pm', f.xp_pm,
                               'left_ms', greatest(0, coalesce(l.left_ms, 0)), 'stock', coalesce(z.qty, 0)) order by f.seq), '[]'::jsonb)
               from public.hr_work_fits f
               left join public.account_work_fits l on l.user_id = p_user and l.fit = f.fit
               left join public.account_bank z on z.user_id = p_user and z.item_id = f.item_id),
    'trades', v_w,
    'benches', (
      select jsonb_agg(jsonb_build_object('trade', b.trade, 'tier', b.tier, 'top', b.top, 'pace_pm', (v_w->b.trade->>'bench_pace')::int, 'level', b.lv,
               'next', case when n.tier is not null then jsonb_build_object('tier', n.tier, 'opens', n.opens, 'price', n.price, 'goods', n.goods, 'pace_pm', n.pace_pm, 'open', b.lv >= n.opens, 'recipes', u.recipes, 'usable', u.usable, 'band', u.band) end,
               'later', (select coalesce(jsonb_agg(jsonb_build_object('tier', l.tier, 'opens', l.opens, 'price', l.price, 'goods', l.goods, 'pace_pm', l.pace_pm) order by l.tier), '[]'::jsonb)
                           from public.hr_bench_tiers l where l.trade = b.trade and l.tier > b.tier + 1))
               order by b.trade)
        from (select t.trade, max(t.tier) as top, (v_w->t.trade->>'tier')::int as tier, public.hr_trade_level_of(p_user, t.trade) as lv
                from public.hr_bench_tiers t group by t.trade) b
        left join public.hr_bench_tiers n on n.trade = b.trade and n.tier = b.tier + 1
        -- TOOLS-WEAR-FROM (1800-tools-wear-from.sql): what the next tier opens, and how much of it the account's grounds allow today
        left join lateral (select sum(g.n)::int as recipes, coalesce(sum(g.n) filter (where g.ok), 0)::int as usable, min(g.band) filter (where not g.ok) as band
                             from (select r.band, count(*) as n, public.hr_trade_band_open(p_user, r.band) as ok
                                     from public.hr_trade_recipes r join public.hr_trade_kinds k on k.kind = r.kind and k.ships in ('v030', 'tools')
                                    where r.trade = n.trade and r.r_level >= n.opens
                                      and r.r_level < coalesce((select min(m.opens) from public.hr_bench_tiers m where m.trade = n.trade and m.tier > n.tier), 1000)
                                    group by r.band) g) u on true));
end $function$;
