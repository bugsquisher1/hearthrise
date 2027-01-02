-- supabase/current/hr_trade_open_of.sql: hr_trade_open_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trade_open_of

CREATE OR REPLACE FUNCTION public.hr_trade_open_of(p_user uuid, p_slot integer, p_recipe text)
 RETURNS TABLE(recipe_id text, lv integer, cap bigint, stop_at timestamp with time zone, refusal jsonb)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare w jsonb; v_cap bigint; v_used bigint; v_stop timestamptz; v_day jsonb; v_lv jsonb; v_band jsonb; v_w jsonb;
begin
  -- K1 (1073-k1-job-slice.sql, lane/bench-cut-quotes): THE GATES of one recipe, or of every recipe (p_recipe null), in the spec's order.
  -- The hero's own reads are made ONCE here (the work day, its stop, each trade's Level, each band's record), then one statement judges
  -- every recipe asked. The items a recipe owes are one anti-join against hr_items, never a search a recipe: that search, scanning the
  -- whole catalogue 129 times, was 17.5 of a new company's 44.9 ms (MEASURED, the header's COST).
  w := public.hr_work_state(p_user, p_slot);
  if w is null then v_day := jsonb_build_object('ok', false, 'error', 'no_character');
  else
    v_cap := (w->>'base_ms')::bigint + (w->>'extra_ms')::bigint;
    v_used := case when w->>'day' = w->>'today' then (w->>'used_ms')::bigint else 0 end;
    v_stop := public.hr_trade_work_stop(p_user, p_slot, now());
    if v_stop <= now() then
      v_day := jsonb_build_object('ok', false, 'error', 'work_cap', 'left_ms', greatest(0, v_cap - v_used), 'cap_ms', v_cap); end if;
  end if;
  select jsonb_object_agg(t.trade, public.hr_trade_level_of(p_user, t.trade)) into v_lv
    from (select distinct x.trade from public.hr_trade_recipes x where p_recipe is null or x.recipe = p_recipe) t;
  select jsonb_object_agg(b.band::text, public.hr_trade_band_open(p_user, b.band)) into v_band
    from (select distinct x.band from public.hr_trade_recipes x where p_recipe is null or x.recipe = p_recipe) b;
  -- WORK-BENCHES (1502-work-benches.sql): the company's benches; null while dark, and then no gate and no pace
  -- WORK-TOOLS (1523-work-tools.sql): lit, the tools' own recipes open too
  v_w := public.hr_work_town_of(p_user);
  return query
  with owed as (
    select n.recipe, min(n.item) as item
      from (select x.recipe, x.face as item from public.hr_trade_recipes x where p_recipe is null or x.recipe = p_recipe
            union all
            select x.recipe, e.key from public.hr_trade_recipes x, jsonb_object_keys(x.inputs) e(key) where p_recipe is null or x.recipe = p_recipe) n
     where not exists (select 1 from public.hr_items i where i.item_id = n.item)
     group by n.recipe),
  -- WORK-LOCK (3317-work-item-lock.sql): a wearable piece the hero has locked is never used up; read from the hero's own locks, a few rows
  kept as (
    select x.recipe, min(e.key) as item
      from public.hr_trade_recipes x cross join lateral jsonb_object_keys(x.inputs) e(key)
      join public.player_item_rules l on l.user_id = p_user and l.slot = p_slot and l.item_id = e.key and l.locked
     where (p_recipe is null or x.recipe = p_recipe)
       and exists (select 1 from public.hr_item_slots s where s.item_id = e.key and s.equip_slot <> 'ammo')
     group by x.recipe),
  g as (
    select r.recipe, r.kind, r.rung, l.lv0, coalesce((v_w->r.trade->>'pace')::int, 1000) as pace,
           case when k.ships is distinct from 'v030' and not (k.ships = 'tools' and v_w is not null) then jsonb_build_object('ok', false, 'error', 'bad_recipe', 'why', 'ships_later')
                when o.item is not null then jsonb_build_object('ok', false, 'error', 'bad_recipe', 'why', 'item_owed', 'item_id', o.item)
                when l.lv0 < r.r_level then jsonb_build_object('ok', false, 'error', 'rung_locked', 'trade', r.trade, 'level', l.lv0, 'need', r.r_level)
                when v_w is not null and coalesce((v_w->r.trade->>'tier')::int, 0) < bn.tier then
                  jsonb_build_object('ok', false, 'error', 'bench_locked', 'trade', r.trade, 'tier', (v_w->r.trade->>'tier')::int, 'need', bn.tier, 'price', bn.price)
                when not (v_band->>(r.band::text))::boolean then jsonb_build_object('ok', false, 'error', 'band_locked', 'band', r.band)
                when kp.item is not null then jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', kp.item)
                else v_day end as shut
      from public.hr_trade_recipes r
      left join public.hr_trade_kinds k on k.kind = r.kind
      left join owed o on o.recipe = r.recipe
      left join kept kp on kp.recipe = r.recipe
      left join lateral (select t.tier, t.price from public.hr_bench_tiers t where v_w is not null and t.trade = r.trade and t.opens <= r.r_level
                          order by t.tier desc limit 1) bn on true
     cross join lateral (select (v_lv->>r.trade)::int as lv0) l
     where p_recipe is null or r.recipe = p_recipe)
  /* ONE WORK DAY OF ATTEMPTS at the company's speed: the bound over the day's whole cap, the count unlimited */
  select g.recipe, g.lv0, a.n, v_stop,
         coalesce(g.shut, case when a.n < 1 then jsonb_build_object('ok', false, 'error', 'count_cap', 'count_cap', a.n) end)
    from g
   cross join lateral (select case when g.shut is null then
                         coalesce((public.hr_trade_job_bound(g.kind, g.rung, g.lv0, false, 0, g.pace, 100000, v_cap)->>'attempts')::bigint, 0) end as n) a;
end $function$;
