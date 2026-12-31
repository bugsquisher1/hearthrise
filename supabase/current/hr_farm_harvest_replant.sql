-- supabase/current/hr_farm_harvest_replant.sql: hr_farm_harvest_replant AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_farm_harvest_replant

CREATE OR REPLACE FUNCTION public.hr_farm_harvest_replant(p_slot integer, p_plot_idx integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- hr_farm_harvest_replant restated WHOLE by 2026-12-14-shared-farm.sql (SHARED-FARM)
-- from the 2026-11-26-farm-window.sql image: the plot is the ACCOUNT's; the remembered
-- crop goes back in from the ACTING hero's seed, else one bought through the farm's
-- one purse (hr_farm_purse_pay); an extra plot is not planted again.
-- SKILLS-FROM-STORAGE (2027-01-24-skills-from-storage.sql): "the hero's seed" is the bag,
-- then the account's Storage; a seed is bought only when neither holds one. The hero's
-- advisory lock is taken first and the account DEPOT lock BEFORE the purse (one lock order).
declare
  c_max_plots constant int := 128;   -- the table's index fuse
  v_uid    uuid := auth.uid();
  v_cached jsonb;
  v_crop   text;
  v_seed   text;
  v_have   bigint;
  v_price  bigint;
  v_offer  text;
  v_purse  jsonb;
  v_bought bigint := 0;
  v_h      jsonb;
  v_rep    jsonb;
  v_out    jsonb;
  v_room   jsonb;   -- FARM-ROOM (2342-farm-to-storage.sql): where a bought seed lands
begin
  if v_uid is null then
    return public.hr_note_rejection('farm_replant', p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_idem is null or p_slot is null or p_plot_idx is null or p_plot_idx < 0 or p_plot_idx >= c_max_plots then
    return public.hr_note_rejection('farm_replant', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  select public.hr_intent_replay(v_uid, p_slot, p_idem, 'farm_replant') into v_cached;
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('farm_replant', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- the harvest's own bucket (closed-mode check first); the inner harvest spends one more
  if not public.hr_rpc_gate('farm_harvest') then
    return public.hr_note_rejection('farm_replant', p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;

  -- THE LOCK ORDER, whole, before the harvest (FARM-ROOM, 2342-farm-to-storage.sql: Tend's own, so the harvest's company XP row is never held while
  -- Storage is waited for, as a farming job's close holds Storage and waits for that row): HERO key -> HERO row -> FARM key -> DEPOT key; the purse
  -- (a bought seed) LAST.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_slot::text, 0));
  perform 1 from public.player_state where user_id = v_uid and slot = p_slot for update;
  perform public.hr_farm_lock(v_uid);
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));

  -- THE PLOT REMEMBERS ITS CROP: read before the harvest clears the row. Unlocked on
  -- purpose: the harvest below re-reads the plot under the hero + farm locks, and a
  -- crop another hero replaced in between cannot be ready (it was just planted).
  select crop_id into v_crop from public.account_farm_plots
   where user_id = v_uid and plot_idx = p_plot_idx;

  -- The harvest, unchanged: its own gates, roll, perks, budget and journal. It takes
  -- the hero lock and the account farm lock; this transaction keeps both.
  v_h := public.hr_farm_harvest(p_slot, p_plot_idx, md5(p_idem::text || ':farm_replant:harvest')::uuid);
  if coalesce(v_h ->> 'ok', '') <> 'true' then return v_h; end if;   -- refused (and noted) by the harvest: nothing moved

  if coalesce(v_h ->> 'regrew', '') = 'true' or v_crop is null then
    v_rep := jsonb_build_object('ok', true, 'kept', true);           -- a regrowing crop is still in the ground
  elsif coalesce(v_h ->> 'extra', '') = 'true' then
    v_rep := jsonb_build_object('ok', false, 'error', 'extra_plot');  -- an extra plot is gone after its harvest
  else
    select seed_item into v_seed from public.hr_crops where crop_id = v_crop;
    -- The account's Storage counts as the hero's own seed: its key is held since before the harvest.
    select coalesce((select qty from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_seed), 0)
         + coalesce((select qty from public.account_bank where user_id = v_uid and item_id = v_seed), 0)
      into v_have;
    if coalesce(v_have, 0) < 1 then
      -- ONE SEED AT THE SHOP'S OWN PRICE: the listed `seed` row shop_buy sells,
      -- paid through the farm's one purse.
      select o.price, o.offer_id into v_price, v_offer from public.hr_shop_supply_offers o
       where o.kind = 'seed' and o.item_id = v_seed order by o.price limit 1;
      if v_price is null or v_price <= 0 then
        v_rep := jsonb_build_object('ok', false, 'error', 'no_seed_for_sale', 'seed', v_seed);
      else
        -- FARM-ROOM (2342-farm-to-storage.sql): the bought seed lands in the bag, or in Storage when the bag has no space (the plant takes either)
        v_room := public.hr_room_split(v_uid, p_slot, jsonb_build_object(v_seed, 1), 0);
      end if;
      if v_rep is null and v_room is null then
        v_rep := jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'seed', v_seed);
      elsif v_rep is null then
        v_purse := public.hr_farm_purse_pay(v_uid, p_slot, v_price);
        if coalesce(v_purse ->> 'ok', '') <> 'true' then
          v_rep := jsonb_build_object('ok', false, 'error', 'cannot_afford', 'seed', v_seed, 'price', v_price,
            'have', (v_purse ->> 'gold')::bigint);
        else
          if v_room->'storage' <> '{}'::jsonb then
            perform public.hr_storage_put(v_uid, v_room->'storage');
          else
          insert into public.player_inventory as inv (user_id, slot, item_id, qty)
            values (v_uid, p_slot, v_seed, 1)
            on conflict (user_id, slot, item_id) do update set qty = inv.qty + 1;
          end if;
          insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, meta)
            values (v_uid, p_slot, 'shop', 'farm_replant_seed', v_seed, 1, -v_price, 0, 0, 0,
                    jsonb_build_object('offer', v_offer, 'qty', 1, 'unit_gold', v_price, 'plot', p_plot_idx, 'crop', v_crop,
                                       'purse', v_purse ->> 'purse') || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('to', 'storage') else '{}'::jsonb end);
          v_bought := v_price;
        end if;
      end if;
    end if;
    if v_rep is null then
      v_rep := public.hr_farm_plant(p_slot, p_plot_idx, v_crop, md5(p_idem::text || ':farm_replant:plant')::uuid)
               || jsonb_build_object('bought', v_bought);
    end if;
  end if;

  v_out := v_h || jsonb_build_object('replant', v_rep);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, 'farm_replant', v_out, now())
    on conflict (user_id, intent_id) do nothing;
  return v_out;
end $function$;
