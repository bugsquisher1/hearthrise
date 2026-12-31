-- supabase/current/hr_farm_tend_plan.sql: hr_farm_tend_plan AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_farm_tend_plan

CREATE OR REPLACE FUNCTION public.hr_farm_tend_plan(p_user uuid, p_slot integer, p_crop text, p_purse bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- hr_farm_tend_plan (1017-tend-the-field.sql): what "Tend the field" does on p_user's field for hero p_slot NOW, by the
-- server clock, read only. Every rule is the farm verbs' own: readiness and watering are hr_farm_harvest's and
-- hr_farm_water's tests, a regrow is the harvest's rule, the gates are hr_farm_plant's, the seed comes from the bag, then
-- Storage, then the Shop's lowest `seed` row while the account purse covers it. See the file header for the answer.
declare
  c_window_s      constant numeric := 2 * 3600;   -- hr_farm_water's window
  c_max_waterings constant int := 8;              -- hr_farm_water's cap
  v_cap     int;
  v_plot_lv int;
  v_farm_lv int;
  v_left    bigint;                 -- the account purse, less what this plan has priced so far
  v_pick    public.hr_crops%rowtype;
  v_c       public.hr_crops%rowtype;
  v_tier    int;
  r         record;
  k         int;
  v_harvest int[] := '{}';
  v_water   int[] := '{}';
  v_sow_i   int[] := '{}';
  v_sow_c   text[] := '{}';
  v_plant   jsonb := '[]'::jsonb;
  v_empty   jsonb := '[]'::jsonb;
  v_lines   jsonb := '{}'::jsonb;   -- seed -> its line, made on first use
  v_l       jsonb;
  v_price   bigint;
  v_most    text := (select f.crop_id from public.account_farm_plots f where f.user_id = p_user group by f.crop_id order by count(*) desc, min(f.plot_idx) limit 1);
begin
  if p_user is null or p_slot is null then return jsonb_build_object('ok', false, 'error', 'bad_args'); end if;
  if not exists (select 1 from public.player_state where user_id = p_user and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_cap     := public.hr_farm_plot_cap(p_user);
  v_plot_lv := public.hr_farm_plot_level(p_user);
  v_farm_lv := public.hr_trade_level_of(p_user, 'farming');   -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): the company's Farming on 09's table
  v_left    := coalesce(p_purse, 0);      -- the purse as the caller read it (§1)

  -- THE PLAYER'S CHOSEN CROP: a catalogue crop this hero can plant now, or the plan refuses whole.
  if p_crop is not null then
    select * into v_pick from public.hr_crops where crop_id = p_crop;
    if v_pick.crop_id is null then return jsonb_build_object('ok', false, 'error', 'unknown_crop'); end if;
    if v_farm_lv < v_pick.req_lv then
      return jsonb_build_object('ok', false, 'error', 'level_too_low', 'req_lv', v_pick.req_lv); end if;
    select t.plot_tier into v_tier from public.hr_crop_plot_tier t where t.crop_id = p_crop;
    if v_tier is null then return jsonb_build_object('ok', false, 'error', 'crop_untiered'); end if;
    if v_tier > v_plot_lv then
      return jsonb_build_object('ok', false, 'error', 'plot_tier_locked', 'need_plot_level', v_tier, 'have_plot_level', v_plot_lv); end if;
  end if;

  -- (1) EVERY PLANTED PLOT, in index order.
  for r in
    select f.plot_idx as i, f.crop_id as crop, f.regrow_count, c.regrows, c.regrow_limit,
           c.base_hours - public.hr_farm_growth_hours(f.planted_at, f.waterings, now()) as rem_h,
           coalesce(array_length(f.waterings, 1), 0) as n_w,
           (select max(w) from unnest(f.waterings) w) as last_w
      from public.account_farm_plots f
      join public.hr_crops c on c.crop_id = f.crop_id
     where f.user_id = p_user
     order by f.plot_idx
  loop
    if r.rem_h <= 0 then
      v_harvest := v_harvest || r.i;
      if r.i >= v_cap then
        null;                                     -- an extra plot is gone after its harvest
      elsif r.regrows and (r.regrow_limit = 0 or r.regrow_count + 1 <= r.regrow_limit) then
        v_water := v_water || r.i;                -- the vine stays: the harvest set it growing again, dry
      else
        v_sow_i := v_sow_i || r.i;                -- emptied by the harvest (a vine on its last harvest withers)
        v_sow_c := v_sow_c || coalesce(p_crop, r.crop);
      end if;
    elsif r.n_w < c_max_waterings and (r.last_w is null or r.last_w + make_interval(secs => c_window_s) <= now()) then
      v_water := v_water || r.i;
    end if;
  end loop;

  -- (2) EVERY EMPTY PLOT INSIDE THE FIELD: the chosen crop goes in; with none chosen there is nothing to remember.
  for k in select g from generate_series(0, v_cap - 1) g
            where not exists (select 1 from public.account_farm_plots f where f.user_id = p_user and f.plot_idx = g)
            order by g
  loop
    -- TEND-NEW-PLOTS (1377-tend-new-plots.sql): with no crop picked, the crop most of the field grows (a tie: the lowest plot's)
    if coalesce(p_crop, v_most) is not null then
      v_sow_i := v_sow_i || k; v_sow_c := v_sow_c || coalesce(p_crop, v_most);
    else
      v_empty := v_empty || jsonb_build_object('i', k, 'crop', null, 'why', 'unplanted');
    end if;
  end loop;

  -- (3) EACH PLOT TO PLANT, in index order: the hero's gates, then one seed (bag, Storage, then bought while the purse covers it).
  for r in select s.i, s.crop from unnest(v_sow_i, v_sow_c) as s(i, crop) order by s.i loop
    select * into v_c from public.hr_crops where crop_id = r.crop;
    select t.plot_tier into v_tier from public.hr_crop_plot_tier t where t.crop_id = r.crop;
    if v_farm_lv < v_c.req_lv then
      v_empty := v_empty || jsonb_build_object('i', r.i, 'crop', r.crop, 'why', 'level_too_low', 'need', v_c.req_lv);
      continue; end if;
    if v_tier is null or v_tier > v_plot_lv then
      v_empty := v_empty || jsonb_build_object('i', r.i, 'crop', r.crop, 'why', 'plot_tier_locked', 'need', v_tier);
      continue; end if;
    v_l := v_lines -> v_c.seed_item;
    if v_l is null then
      v_l := jsonb_build_object('seed', v_c.seed_item, 'crop', r.crop, 'use', 0, 'bag', 0, 'storage', 0, 'buy', 0, 'gold', 0,
        'price', (select o.price from public.hr_shop_supply_offers o
                   where o.kind = 'seed' and o.item_id = v_c.seed_item order by o.price, o.offer_id limit 1),
        'bag_held', coalesce((select i.qty from public.player_inventory i
                               where i.user_id = p_user and i.slot = p_slot and i.item_id = v_c.seed_item), 0),
        'storage_held', coalesce((select b.qty from public.account_bank b
                                   where b.user_id = p_user and b.item_id = v_c.seed_item), 0));
    end if;
    v_price := (v_l ->> 'price')::bigint;
    if (v_l ->> 'bag')::bigint < (v_l ->> 'bag_held')::bigint then
      v_l := v_l || jsonb_build_object('bag', (v_l ->> 'bag')::bigint + 1);
    elsif (v_l ->> 'storage')::bigint < (v_l ->> 'storage_held')::bigint then
      v_l := v_l || jsonb_build_object('storage', (v_l ->> 'storage')::bigint + 1);
    elsif coalesce(v_price, 0) <= 0 then
      v_empty := v_empty || jsonb_build_object('i', r.i, 'crop', r.crop, 'why', 'no_seed_for_sale', 'seed', v_c.seed_item);
      v_lines := v_lines || jsonb_build_object(v_c.seed_item, v_l);
      continue;
    elsif v_left >= v_price then
      v_l := v_l || jsonb_build_object('buy', (v_l ->> 'buy')::bigint + 1, 'gold', (v_l ->> 'gold')::bigint + v_price);
      v_left := v_left - v_price;
    else
      v_empty := v_empty || jsonb_build_object('i', r.i, 'crop', r.crop, 'why', 'cannot_afford', 'seed', v_c.seed_item, 'price', v_price);
      v_lines := v_lines || jsonb_build_object(v_c.seed_item, v_l);
      continue;
    end if;
    v_l := v_l || jsonb_build_object('use', (v_l ->> 'use')::bigint + 1);
    v_lines := v_lines || jsonb_build_object(v_c.seed_item, v_l);
    v_plant := v_plant || jsonb_build_object('i', r.i, 'crop', r.crop);
    v_water := v_water || r.i;                    -- a fresh planting is dry
  end loop;

  return jsonb_build_object('ok', true, 'crop', p_crop,
    'harvest', to_jsonb(v_harvest),
    'plant', v_plant,
    'water', (select coalesce(jsonb_agg(w order by w), '[]'::jsonb) from unnest(v_water) w),
    'empty', (select coalesce(jsonb_agg(e order by (e ->> 'i')::int), '[]'::jsonb) from jsonb_array_elements(v_empty) e),
    'seeds', (select coalesce(jsonb_agg(x.l - 'bag_held' - 'storage_held' order by x.k), '[]'::jsonb)
                from jsonb_each(v_lines) as x(k, l) where (x.l ->> 'use')::int > 0),
    'gold', (select coalesce(sum((x.l ->> 'gold')::bigint), 0) from jsonb_each(v_lines) as x(k, l)));
end $function$;
