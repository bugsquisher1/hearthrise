-- supabase/current/hr_hunt_member_read.sql: hr_hunt_member_read AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_member_read

CREATE OR REPLACE FUNCTION public.hr_hunt_member_read(p_s hunt_sessions)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- LEVER-HORIZON (1005-lever-horizon.sql): the preset, options, bar, supply setting and First target are the WINDOW'S setup
  -- (hr_hunt_setup_of: a lever pulled inside the seed horizon plays from the first window past it); target_kind is the instance
  -- read's to overlay and drop.
  select jsonb_build_object(
    'id', p_s.id, 'hunt', p_s.hunt_id, 'preset', (st.v->>'preset')::int, 'version', p_s.version,
    -- CALL-SERIES (2027-04-24-boss-call-series.sql): in a called room the engine's hunt starts with the FIGHT in progress (its limit and
    -- its quiet clock are a fight's); the series is the server's and the engine never counts one.
    'hunt_from_ms', ceil(extract(epoch from coalesce(p_s.fight_from, p_s.hunt_from)) * 1000)::bigint,
    'settled_to_ms', ceil(extract(epoch from p_s.settled_to) * 1000)::bigint,
    'next_swing_at_ms', ceil(extract(epoch from p_s.next_swing_at) * 1000)::bigint,
    'swing_index', p_s.swing_index,
    'hours_limit', p_s.hours_limit,
    -- TRAINING-LIMITS (1709-training-limits.sql): the trained skill's level this session ends at (src/core/hunt/training.js trainingReads), or null
    'stop_level', p_s.stop_level,
    'leave_at_ms', case when p_s.leave_at is null then null else ceil(extract(epoch from p_s.leave_at) * 1000)::bigint end,
    'change_at_ms', case when p_s.change_at is null then null else ceil(extract(epoch from p_s.change_at) * 1000)::bigint end,
    'change_to', p_s.change_to,
    -- CARRY-HORIZON (1129-carry-horizon.sql): the instant the session's next mid-hunt carry lands (hunt_sessions.carry_at, the earliest
    -- hunt_bag_pending line); the edge cuts a window there (hunt-settle.js carryStopMs), so it joins at its first swing on both doors.
    'carry_at_ms', case when p_s.carry_at is null then null else ceil(extract(epoch from p_s.carry_at) * 1000)::bigint end,
    'bag', coalesce((select jsonb_object_agg(b.item_id, jsonb_build_object(
                       'loaded', b.qty_loaded, 'left', b.qty_left, 'essential', b.essential))
                     from public.hunt_bag b where b.session_id = p_s.id), '{}'::jsonb),
    'enabled', coalesce((select c.enabled from public.hr_hunt_config c where c.id), false),
    -- THE STAMINA POOL AT THE WINDOW START and the cap it rests to (premium).
    'stamina_ms', public.hr_stamina_of(p_s.user_id, p_s.slot, p_s.settled_to),
    'stamina_max_ms', public.hr_stamina_cap(p_s.user_id, p_s.slot, p_s.settled_to),
    -- TRAINING-GEAR (2027-04-23-training-gear.sql): on a training ground, the item time this window may play (hr_training_gear_budget of
    -- its trained skill); null on any other ground.
    'train_boost_ms', (select public.hr_training_gear_budget(p_s.user_id, p_s.slot, t.skill) from public.hr_training_grounds t where t.hunt_id = p_s.hunt_id),
    -- THE STORE (catalogue). STORE-BY-SLOT (2026-11-04): a bar slot names the ONE item a
    -- use spends (Tyler 2026-10-21); no hunt tier picks one.
    -- STORE-STEP (1062-store-step.sql): each row at the price a use costs THIS hero this window (hr_store_price at hr_store_step,
    -- taken once: the scalar sub-select is an init plan), the price hr_hunt_apply_member charges.
    'basics', coalesce((select jsonb_object_agg(b.basic_id, jsonb_build_object('kind', b.kind,
                          'price', pr.v->b.basic_id,
                          'heals', b.heals, 'mana', b.mana, 'partner', b.partner,
                          -- CHARGE-SHEAF (1097-charge-sheaf.sql): the uses one buy of the row gives
                          'sheaf', b.sheaf))
                          from public.hr_hunt_basic_supplies b
                          -- 1628-settle-leaf-functions.sql: the whole list at that step, once
                          cross join (select public.hr_store_prices(public.hr_store_step(p_s.instance_id, p_s.user_id, p_s.slot)) as v offset 0) pr), '{}'::jsonb),
    -- THE HERO'S SETTINGS (options) and BAR, its supply setting and floor: the window's (LEVER-HORIZON).
    'options', st.v->'options',
    'bar', st.v->'bar',
    'gold_floor', (st.v->>'gold_floor')::bigint,
    'supply_source', st.v->>'supply_source',
    'on_empty', st.v->>'on_empty',
    -- CHARGE-SHEAF (1097-charge-sheaf.sql): THE SHEAF's uses in hand (hunt_session_tally.carry), spent before any buy
    'carry', coalesce((select t.carry from public.hunt_session_tally t where t.session_id = p_s.id), '{}'::jsonb),
    'target_kind', st.v->'target_kind',
    -- WHAT SELL-TO-COVER MAY SELL: this session's own loot of the cover items, still in the bag.
    'cover', coalesce((select jsonb_object_agg(c.item_id, jsonb_build_object('unit', c.unit,
                 'avail', greatest(0, least(
                   coalesce((select pi.qty from public.player_inventory pi
                              where pi.user_id = p_s.user_id and pi.slot = p_s.slot and pi.item_id = c.item_id), 0),
                   coalesce((t.loot->>c.item_id)::numeric, 0)::bigint - coalesce((t.covered->>c.item_id)::bigint, 0)))))
                 from public.hr_hunt_cover_items c
                 left join public.hunt_session_tally t on t.session_id = p_s.id
                -- NEVER A LOCKED ITEM (hook: hr_item_locked, 2026-10-25-bag-rules.sql).
                where not public.hr_item_locked_hunt(p_s.user_id, p_s.slot, c.item_id)), '{}'::jsonb))
    from (select public.hr_hunt_setup_of(p_s) as v offset 0) st

  ) as hr_q(v) limit 1);
end
$function$;
