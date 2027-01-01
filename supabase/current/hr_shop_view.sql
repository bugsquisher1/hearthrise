-- supabase/current/hr_shop_view.sql: hr_shop_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_shop_view

CREATE OR REPLACE FUNCTION public.hr_shop_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_farm  int;
  v_plot  int;
  v_needs jsonb;
  v_bids  jsonb;
  v_goods jsonb;
  v_used  bigint;
  v_limit bigint;
begin
  -- hr_shop_view restated WHOLE by 1089-shop-seed-gate.sql from 2026-11-25-shop-seeds.sql's SQL image, as plpgsql (tests/settle-budget.mjs SB-3),
  -- and again by STORE-DAY-BUDGET (1288-store-day-budget.sql): `store`, the account's day for town goods.
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  -- SHOP-SEED-GATE (1089-shop-seed-gate.sql): a seed is sold only to a hero hr_farm_plant would let plant it. The same two readers it
  -- judges by (the company's Farming, the account's plot tier), read once; a seed whose gates are all met carries no `needs`.
  v_farm := public.hr_trade_level_of(p_user, 'farming');
  v_plot := public.hr_farm_plot_level(p_user);
  select jsonb_object_agg(c.seed_item, jsonb_strip_nulls(jsonb_build_object(
           'farming',   case when c.req_lv > v_farm then jsonb_build_object('need', c.req_lv, 'have', v_farm) end,
           'plot_tier', case when t.plot_tier > v_plot then jsonb_build_object('need', t.plot_tier, 'have', v_plot) end)))
    into v_needs
    from public.hr_crops c join public.hr_crop_plot_tier t on t.crop_id = c.crop_id
   where c.seed_item is not null and (c.req_lv > v_farm or t.plot_tier > v_plot);
  -- the vendor's bid for each bag item, and which of them the store's day budget binds
  select jsonb_object_agg(pi.item_id, v.unit),
         jsonb_agg(pi.item_id order by pi.item_id) filter (where exists (select 1 from public.hr_trade_recipes r where r.face = pi.item_id))
    into v_bids, v_goods
    from public.player_inventory pi join public.hr_hunt_vendor_value v on v.item_id = pi.item_id
   where pi.user_id = p_user and pi.slot = p_slot and pi.qty > 0;
  -- stated while this bag holds one, and once any hero of the account sold one today: every open window reads the newest
  v_used := public.hr_store_budget_used(p_user);
  if v_goods is not null or v_used > 0 then v_limit := public.hr_store_budget_of(p_user); end if;
  return jsonb_build_object(
    -- the Shop keeps gear, tools and seeds; supplies come from the action bar (Tyler 2026-10-20; outfitter and seed counter, designer 2026-10-22)
    'offers', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('offer', o.offer_id, 'item', o.item_id, 'kind', o.kind, 'price', o.price,
                                                                               'needs', case when o.kind = 'seed' then v_needs -> o.item_id end))
                                         order by o.kind, o.price, o.item_id)
                          from public.hr_shop_supply_offers o where o.kind in ('tool', 'gear', 'seed')), '[]'::jsonb),
    'bids', coalesce(v_bids, '{}'::jsonb))
    -- STORED-BIDS (3265-stored-bids.sql): the Shop's price for each priced stack in Storage, on the account's first hero alone
    || coalesce((select jsonb_build_object('stored', jsonb_object_agg(b.item_id, v.unit))
                   from public.account_bank b join public.hr_hunt_vendor_value v on v.item_id = b.item_id
                  where b.user_id = p_user and b.qty > 0 and p_slot = (select min(ps.slot) from public.player_state ps where ps.user_id = p_user)
                 having count(*) > 0), '{}'::jsonb)
    || case when v_limit is null then '{}'::jsonb else jsonb_build_object('store',
         jsonb_build_object('limit', v_limit, 'left', greatest(0, v_limit - v_used), 'goods', coalesce(v_goods, '[]'::jsonb))) end;
end $function$;
