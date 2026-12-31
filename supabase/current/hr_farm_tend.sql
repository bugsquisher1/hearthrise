-- supabase/current/hr_farm_tend.sql: hr_farm_tend AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_farm_tend

CREATE OR REPLACE FUNCTION public.hr_farm_tend(p_slot integer, p_crop text, p_gold bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- hr_farm_tend (1017-tend-the-field.sql): "Tend the field", one press. The plan under every lock, its gold matched with the
-- bill the player saw, then the farm verbs, UNCHANGED, plot by plot: harvest, the seeds, plant, water. See the file header.
declare
  c_verb constant text := 'farm_tend';
  v_uid    uuid := auth.uid();
  v_cached jsonb;
  v_plan   jsonb;
  v_purse  bigint;                      -- the account purse, as held under its lock (the plan prices against it)
  v_r      jsonb;
  v_i      int;
  r        record;
  v_need   bigint;
  v_have   bigint;
  v_buy    bigint;
  v_offer  text;
  v_pay    jsonb;
  v_gold   bigint := 0;
  v_xp     bigint := 0;
  v_skip   int[] := '{}';               -- plots a refused step leaves alone
  v_sow    jsonb;                       -- the planned plantings whose plot is empty now
  v_harvested jsonb := '[]'::jsonb;
  v_planted   jsonb := '[]'::jsonb;
  v_watered   jsonb := '[]'::jsonb;
  v_bought    jsonb := '[]'::jsonb;
  v_failed    jsonb := '[]'::jsonb;
  v_drop      jsonb;                    -- TERMS-AT-START (1129-terms-at-start.sql): plantings a full bag cannot take the seeds of
  v_out    jsonb;
  v_room   jsonb;                       -- FARM-ROOM (2342-farm-to-storage.sql): where bought seeds land
begin
  if v_uid is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  if p_idem is null or p_slot is null or p_gold is null or p_gold < 0
     or (p_crop is not null and p_crop !~ '^[a-z_]{1,32}$') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  -- IDEMPOTENCY IS PER (KEY, INTENT, SLOT): a stored receipt is the answer, before any gate.
  v_cached := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection(c_verb, p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql): the harvest's own rule, said once for the whole field.
  declare v_settle jsonb := public.hr_settle_first_noted(c_verb, v_uid, p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;
  -- the harvest's own bucket; every inner verb spends its own as it does when pressed by hand
  if not public.hr_rpc_gate('farm_harvest') then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;

  -- THE LOCK ORDER, whole, before the plan: HERO key -> HERO row -> account FARM key -> account DEPOT key -> account PURSE row.
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text || ':' || p_slot::text, 0));
  perform 1 from public.player_state where user_id = v_uid and slot = p_slot for update;
  if not found then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_farm_lock(v_uid);
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_purse := public.hr_purse_lock(v_uid);

  -- THE PLAN, under every lock; its gold must be the bill the player saw.
  v_plan := public.hr_farm_tend_plan(v_uid, p_slot, p_crop, v_purse);
  if coalesce(v_plan ->> 'ok', '') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_plan); end if;
  if jsonb_array_length(v_plan -> 'harvest') + jsonb_array_length(v_plan -> 'plant') + jsonb_array_length(v_plan -> 'water') = 0 then
    return public.hr_note_rejection(c_verb, p_slot,
      jsonb_build_object('ok', false, 'error', 'nothing_to_tend', 'bill', v_plan - 'ok')); end if;
  if (v_plan ->> 'gold')::bigint <> p_gold then
    return public.hr_note_rejection(c_verb, p_slot,
      jsonb_build_object('ok', false, 'error', 'quote_changed', 'gold', (v_plan ->> 'gold')::bigint, 'bill', v_plan - 'ok')); end if;

  -- (1) HARVEST every ready plot: hr_farm_harvest, its gates, roll, perks, budget and journal.
  for v_i in select (e #>> '{}')::int from jsonb_array_elements(v_plan -> 'harvest') e loop
    v_r := public.hr_farm_harvest(p_slot, v_i, md5(p_idem::text || ':farm_tend:harvest:' || v_i::text)::uuid);
    if coalesce(v_r ->> 'ok', '') = 'true' then
      v_harvested := v_harvested || (jsonb_build_object('i', v_i, 'crop', v_r -> 'crop', 'produce', v_r -> 'produce',
        'qty', v_r -> 'qty', 'xp', v_r -> 'xp', 'regrew', v_r -> 'regrew', 'withered', v_r -> 'withered', 'extra', v_r -> 'extra')
        || case when v_r ? 'stored' then jsonb_build_object('stored', v_r -> 'stored') else '{}'::jsonb end);
      v_xp := v_xp + coalesce((v_r ->> 'xp')::bigint, 0);
    else
      v_failed := v_failed || jsonb_build_object('i', v_i, 'step', 'harvest', 'error', coalesce(v_r ->> 'error', 'refused'));
      v_skip := v_skip || v_i;
    end if;
  end loop;

  -- (2) THE SEEDS for the plantings whose plot is empty now, re-derived by the plan's rule (never more than the bill).
  select coalesce(jsonb_agg(p order by (p ->> 'i')::int), '[]'::jsonb) into v_sow
    from jsonb_array_elements(v_plan -> 'plant') p
   where not exists (select 1 from public.account_farm_plots f where f.user_id = v_uid and f.plot_idx = (p ->> 'i')::int);
  for r in select l ->> 'seed' as seed, l ->> 'crop' as crop, (l ->> 'price')::bigint as price, (l ->> 'buy')::bigint as buy
             from jsonb_array_elements(v_plan -> 'seeds') l
            where (l ->> 'buy')::bigint > 0
            order by 1
  loop
    select count(*) into v_need from jsonb_array_elements(v_sow) p
      join public.hr_crops c on c.crop_id = p ->> 'crop' where c.seed_item = r.seed;
    v_have := coalesce((select i.qty from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = r.seed), 0)
            + coalesce((select b.qty from public.account_bank b where b.user_id = v_uid and b.item_id = r.seed), 0);
    v_buy := least(r.buy, greatest(0, v_need - v_have));
    continue when v_buy <= 0;
    -- FARM-ROOM (2342-farm-to-storage.sql): bought seeds land in the bag, or in Storage when the bag has no space. With no room in either
    -- none are bought: the plantings those seeds were for (the last ones of that seed) stay empty, each said once as a plant refused
    -- bag_and_storage_full, and the bill is never more than the plan's.
    v_room := public.hr_room_split(v_uid, p_slot, jsonb_build_object(r.seed, v_buy), 0);
    if v_room is null then
      select coalesce(jsonb_agg(d.p), '[]'::jsonb) into v_drop
        from (select p from jsonb_array_elements(v_sow) p join public.hr_crops c on c.crop_id = p ->> 'crop'
               where c.seed_item = r.seed order by (p ->> 'i')::int desc limit v_buy) d;
      select coalesce(jsonb_agg(p order by (p ->> 'i')::int), '[]'::jsonb) into v_sow
        from jsonb_array_elements(v_sow) p where not (v_drop @> jsonb_build_array(p));
      select v_failed || coalesce(jsonb_agg(jsonb_build_object('i', (p ->> 'i')::int, 'step', 'plant', 'error', 'bag_and_storage_full') order by (p ->> 'i')::int), '[]'::jsonb),
             v_skip || coalesce(array_agg((p ->> 'i')::int), '{}'::int[])
        into v_failed, v_skip from jsonb_array_elements(v_drop) p;
      continue;
    end if;
    select o.offer_id into v_offer from public.hr_shop_supply_offers o
     where o.kind = 'seed' and o.item_id = r.seed order by o.price, o.offer_id limit 1;
    v_pay := public.hr_farm_purse_pay(v_uid, p_slot, v_buy * r.price);
    if coalesce(v_pay ->> 'ok', '') <> 'true' then
      -- the purse is locked and the plan priced it: a refusal here is a broken invariant, never a partial charge
      raise exception 'hr_farm_tend: the locked purse refused % gold the plan priced: %', v_buy * r.price, v_pay; end if;
    if v_room->'storage' <> '{}'::jsonb then
      perform public.hr_storage_put(v_uid, v_room->'storage');
    else
      insert into public.player_inventory as inv (user_id, slot, item_id, qty)
        values (v_uid, p_slot, r.seed, v_buy)
        on conflict (user_id, slot, item_id) do update set qty = inv.qty + excluded.qty;
    end if;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, meta)
      values (v_uid, p_slot, 'shop', 'farm_tend_seed', r.seed, v_buy, -(v_buy * r.price), 0, 0, 0,
              jsonb_build_object('offer', v_offer, 'qty', v_buy, 'unit_gold', r.price, 'crop', r.crop, 'purse', v_pay ->> 'purse')
                || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('to', 'storage') else '{}'::jsonb end);
    v_bought := v_bought || jsonb_build_object('seed', r.seed, 'qty', v_buy, 'gold', v_buy * r.price);
    v_gold := v_gold + v_buy * r.price;
  end loop;

  -- (3) PLANT: hr_farm_plant, its gates, the seed (bag, then Storage), its XP and journal.
  for r in select (p ->> 'i')::int as i, p ->> 'crop' as crop from jsonb_array_elements(v_sow) p order by 1 loop
    v_r := public.hr_farm_plant(p_slot, r.i, r.crop, md5(p_idem::text || ':farm_tend:plant:' || r.i::text)::uuid);
    if coalesce(v_r ->> 'ok', '') = 'true' then
      v_planted := v_planted || jsonb_build_object('i', r.i, 'crop', r.crop);
      v_xp := v_xp + coalesce((v_r ->> 'plant_xp')::bigint, 0);
    else
      v_failed := v_failed || jsonb_build_object('i', r.i, 'step', 'plant', 'error', coalesce(v_r ->> 'error', 'refused'));
      v_skip := v_skip || r.i;
    end if;
  end loop;

  -- (4) WATER: hr_farm_water, its window, cap, XP and journal; never a plot a refused step left alone.
  for v_i in select (e #>> '{}')::int from jsonb_array_elements(v_plan -> 'water') e loop
    continue when v_i = any (v_skip);
    v_r := public.hr_farm_water(p_slot, v_i, md5(p_idem::text || ':farm_tend:water:' || v_i::text)::uuid);
    if coalesce(v_r ->> 'ok', '') = 'true' then
      v_watered := v_watered || to_jsonb(v_i);
      v_xp := v_xp + coalesce((v_r ->> 'water_xp')::bigint, 0);
    else
      v_failed := v_failed || jsonb_build_object('i', v_i, 'step', 'water', 'error', coalesce(v_r ->> 'error', 'refused'));
    end if;
  end loop;

  -- NOTHING MOVED (every step refused by its own verb): that refusal is the answer, and no receipt is stored.
  if jsonb_array_length(v_harvested) + jsonb_array_length(v_planted) + jsonb_array_length(v_watered) + jsonb_array_length(v_bought) = 0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false,
      'error', coalesce(v_failed -> 0 ->> 'error', 'refused'), 'failed', v_failed)); end if;

  v_out := jsonb_build_object('ok', true, 'crop', p_crop, 'harvested', v_harvested, 'planted', v_planted,
    'watered', v_watered, 'bought', v_bought, 'gold', v_gold, 'xp', v_xp, 'empty', v_plan -> 'empty', 'failed', v_failed);
  -- ONE summary row, no value in it (each verb journalled its own): what this press did, for a dispute.
  insert into public.player_ledger (user_id, slot, kind, intent, qty, gold_in, xp_in, qty_in, meta)
    values (v_uid, p_slot, 'farm', 'farm_tend', 0, 0, 0, 0,
            jsonb_build_object('crop', p_crop, 'harvested', jsonb_array_length(v_harvested), 'planted', jsonb_array_length(v_planted),
                               'watered', jsonb_array_length(v_watered), 'gold', v_gold, 'xp', v_xp,
                               'empty', v_plan -> 'empty', 'failed', v_failed, 'field', 'account'));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_out, now())
    on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPE (rule 11): the hero as the press left it, so the client applies it with no second read; the receipt has none.
  return v_out || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;
