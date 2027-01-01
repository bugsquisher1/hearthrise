-- supabase/current/hr_farm_harvest.sql: hr_farm_harvest AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_farm_harvest

CREATE OR REPLACE FUNCTION public.hr_farm_harvest(p_slot integer, p_plot_idx integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- hr_farm_harvest restated WHOLE by 2026-12-14-shared-farm.sql (SHARED-FARM) from the
-- 2026-12-03-daily-claims-cut.sql image: the plot is the ACCOUNT's; the crop, the XP
-- and the day budget are the acting hero's; the roll is the PLANT's; an extra plot
-- (index >= the account's cap) is gone after its harvest.
-- restated WHOLE again by 2027-03-22-dead-plot-deed.sql: the Scarecrow's term leaves the
-- farmYield perk (the plot buildings are cut: nothing could ever grant one, and its
-- catalogue row is gone). The Garden and the companion terms are unchanged.
declare
  v_uid    uuid := auth.uid();
  v_plot   public.account_farm_plots%rowtype;
  v_crop   public.hr_crops%rowtype;
  v_state  public.player_state%rowtype;
  v_grown_h numeric;
  v_seed   bigint;
  v_span   int;
  v_base   bigint;
  v_bonus  bigint;
  v_qty    bigint;
  v_xp     bigint;
  v_tries  bigint;   -- FARM-PRESS-TRIES (1123-farm-press-tries.sql): the Press tries this harvest grew
  v_per_try bigint;  -- and the crops one try is (the Farming job's set of this crop)
  v_withered boolean := false;
  v_regrew   boolean := false;
  v_extra    boolean;
  v_new_count int;
  v_garden_lv int;
  v_cached jsonb;
  v_budget jsonb;
  v_room jsonb;   -- FARM-ROOM (2342-farm-to-storage.sql): where the crops land, { bag, storage }
  -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): THE DAY'S FUSE ON THE COMPANY'S FARMING, an account's UTC day. NOT balance: the honest
  -- most is 278,460 (17 plots of the fastest crop at its best yield, watered without a break for 24 h, one harvest left ripe from the day
  -- before: MEASURED 2026-11-28, the fuse is 3.59x it), and tests/farm-company.mjs FC-FUSE measures it again from the catalogue each run and
  -- fails outside 2x to 10x. A company level 99 is 3,600,000.
  c_day_trade_xp constant bigint := 1000000;
  v_day_xp bigint;
begin
  if v_uid is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'not_signed_in')); end if;
  -- IDEMPOTENCY IS PER (KEY, INTENT, SLOT), NOT PER KEY (hr_intent_replay).
  select public.hr_intent_replay(v_uid, p_slot, p_idem, 'farm_harvest') into v_cached;
  if v_cached ->> 'error' = 'intent_mismatch' then return public.hr_note_rejection('farm_harvest', p_slot, v_cached); end if;
  if v_cached is not null then return v_cached; end if;
  -- SETTLE-BEFORE-MUTATE (2026-09-28-settle-before-mutate.sql, Security F2), behind the key (PRESS-KEY-FIRST, 1121-press-key-first.sql):
  -- a press already decided answers; nothing new lands while a window is unpaid. It writes nothing to the character.
  declare v_settle jsonb := public.hr_settle_first_noted('farm_harvest', auth.uid(), p_slot);
  begin
    if v_settle is not null then return v_settle; end if;
  end;

  if not public.hr_rpc_gate('farm_harvest') then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'rate_limited'));
  end if;

  -- THE ACTING HERO'S ROW LOCK, THEN THE ACCOUNT FARM LOCK: two heroes harvesting one
  -- plot serialise here, and the second reads the plot after the first emptied it.
  select * into v_state from public.player_state
    where user_id = v_uid and slot = p_slot for update;
  if v_state.user_id is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_farm_lock(v_uid);

  select * into v_plot from public.account_farm_plots
    where user_id = v_uid and plot_idx = p_plot_idx;
  if v_plot.crop_id is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'empty_plot')); end if;
  select * into v_crop from public.hr_crops where crop_id = v_plot.crop_id;
  if v_crop.crop_id is null then return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_crop')); end if;

  -- READINESS: server clock, WATERED growth model. Effective growth can never
  -- exceed 2x elapsed, so watering accelerates but cannot mint.
  v_grown_h := public.hr_farm_growth_hours(v_plot.planted_at, v_plot.waterings, now());
  if v_grown_h < v_crop.base_hours then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'not_ready',
      'ready_at', now() + make_interval(secs => (v_crop.base_hours - v_grown_h) * 3600)));
  end if;

  -- SEEDED base yield roll, tied to this PLANT (its planter, its plot, its plant
  -- instant): which hero harvests cannot re-roll it, a regrow is a fresh roll, a
  -- harvest replay is identical. NOT Math.random.
  v_span := greatest(1, v_crop.yield_max - v_crop.yield_min + 1);
  v_seed := public.hr_seed(v_uid, v_plot.planted_by,
    'farm_harvest:' || p_plot_idx::text || ':' || (extract(epoch from v_plot.planted_at))::bigint::text);
  v_base := v_crop.yield_min + ((v_seed % v_span) + v_span) % v_span;

  -- FLAT farmYield PERK from the SERVER-owned stack: Garden rung (the account's) +
  -- the acting hero's equipped companion, priced from hr_farm_yield_perk. Whole
  -- crops; under-pay only.
  select coalesce(max(level) filter (where unlock_id = 'room:garden'), 0)::int
    into v_garden_lv from public.hr_unlock_levels(v_uid, p_slot);
  v_bonus :=
      coalesce((select farm_yield from public.hr_farm_yield_perk
                 where perk_key = 'garden:' || greatest(0, v_garden_lv)::text), 0)
    + coalesce((select farm_yield from public.hr_farm_yield_perk
                 where v_state.companion_equipped is not null
                   and perk_key = 'companion:' || v_state.companion_equipped), 0);

  -- FARM-PRESS-TRIES (1123-farm-press-tries.sql; the designer's one good in, a handful out, TRADE_LEVERS.perInput): a plot grows Press
  -- TRIES. The roll and the perk count tries; a try is the crops one Press try spends, the Farming job's set of this crop (the generated
  -- hr_trade_recipes row whose face it is: 146 Turnips), one crop where no job presses it.
  v_tries := v_base + greatest(0, v_bonus);
  -- TERMS-AT-START (1129-terms-at-start.sql; Security B-1): the crops a try are the PLANTING's, frozen on the plot when its seed went in
  -- (hr_farm_plot_terms), never the catalogue at the harvest
  v_per_try := v_plot.per_try;
  v_qty := v_tries * v_per_try;
  -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): Farming is the company's trade on 09's table: one raw unit of work a TRY harvested (hr_trade_levers.crop_xp,
  -- src/core/trades.js cropXp; a Pull try's own work, so the XP an hour is the crop's of old), credited to company_trade_xp. It is no
  -- hero's XP, so the day budget counts none of it.
  v_xp  := (select l.crop_xp from public.hr_trade_levers l where l.id)::bigint * v_tries;

  -- Daily economy ceiling (NULL = within budget), the acting hero's. Perk is inside the clamp.
  v_budget := public.hr_day_budget_check(v_uid, p_slot, 0, 0, v_qty, 0);
  if v_budget is not null then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'day_budget', 'detail', v_budget));
  end if;
  -- A per-day clamp on anything rankable (CLAUDE.md 1). The old Farming was a hero's XP and answered to the budget above; the company's is
  -- no hero's, so it answers here: the account's own harvest rows of this UTC day (player_ledger_farm_harvest_idx), read under the account
  -- farm lock, so two heroes' harvests count each other. Refused, the crop stays ripe on its plot.
  select coalesce(sum((l.meta ->> 'trade_xp')::bigint), 0) into v_day_xp from public.player_ledger l
   where l.user_id = v_uid and l.kind = 'farm' and l.intent = 'farm_harvest' and l.at >= public.hr_utc_day_start(now());
  if v_day_xp + v_xp > c_day_trade_xp then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'day_budget', 'detail',
      jsonb_build_object('dim', 'trade_xp', 'used', v_day_xp, 'add', v_xp, 'limit', c_day_trade_xp, 'day', public.hr_utc_day_key(now()))));
  end if;

  -- FARM-ROOM (2342-farm-to-storage.sql; the owner, 2026-12-24): a crop the bag has no space for goes to the account's Storage (its key after the
  -- farm's). Only with Storage full too is it refused: the crop stays ripe on its plot and nothing moves.
  v_room := public.hr_room_split(v_uid, p_slot, jsonb_build_object(v_crop.prod_item, v_qty), 0);
  if v_room is null then
    return public.hr_note_rejection('farm_harvest', p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'cap', v_state.bank_cap,
      'item', v_crop.prod_item));
  end if;
  if v_room->'storage' <> '{}'::jsonb then
    perform public.hr_storage_put(v_uid, v_room->'storage');
  else
    insert into public.player_inventory as inv (user_id, slot, item_id, qty)
      values (v_uid, p_slot, v_crop.prod_item, v_qty)
      on conflict (user_id, slot, item_id) do update set qty = inv.qty + excluded.qty;
  end if;
  -- the company's XP row last (1073's lock order: ... the purse -> company_trade_xp rows), never read-modify-write
  insert into public.company_trade_xp as x (user_id, trade_id, xp) values (v_uid, 'farming', v_xp)
    on conflict (user_id, trade_id) do update set xp = x.xp + excluded.xp;

  -- AN EXTRA PLOT (past the account's cap: the 2026-12-14 fold kept every crop) is
  -- gone after its harvest. Otherwise the FINITE-PERENNIAL rule: regrow_limit =
  -- regrows one seed buys, regrow_limit+1 total harvests, 0 = no limit.
  v_extra := p_plot_idx >= public.hr_farm_plot_cap(v_uid);
  if v_extra then
    delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;
  elsif v_crop.regrows then
    v_new_count := v_plot.regrow_count + 1;
    if v_crop.regrow_limit > 0 and v_new_count > v_crop.regrow_limit then
      delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;
      v_withered := true;
    else
      update public.account_farm_plots
        set planted_at = now(), waterings = '{}', regrow_count = v_new_count
        where user_id = v_uid and plot_idx = p_plot_idx;
      v_regrew := true;
    end if;
  else
    delete from public.account_farm_plots where user_id = v_uid and plot_idx = p_plot_idx;
  end if;

  -- THE LIFETIME HARVEST COUNT, the acting hero's.
  insert into public.player_progress (user_id, slot, kind, key, value, period_key, state)
    values (v_uid, p_slot, 'stat', 'ev:harvest', v_qty, '', 'active')
    on conflict (user_id, slot, kind, key, period_key)
      do update set value = public.player_progress.value + excluded.value,
                    state = 'active', updated_at = now();

  update public.player_state set version = version + 1, updated_at = now()
    where user_id = v_uid and slot = p_slot;

  insert into public.player_ledger
    (user_id, slot, kind, intent, item_id, qty, skill_id, xp, qty_in, xp_in, meta)
    values (v_uid, p_slot, 'farm', 'farm_harvest', v_crop.prod_item, v_qty, null, null,
            v_qty, null, jsonb_build_object('crop', v_plot.crop_id, 'plot', p_plot_idx, 'trade', 'farming', 'trade_xp', v_xp,
                                            'base', v_base, 'perk', v_bonus, 'tries', v_tries, 'per_try', v_per_try,
                                            'regrew', v_regrew, 'withered', v_withered,
                                            'regrow_count', v_plot.regrow_count,
                                            'planted_by', v_plot.planted_by, 'extra', v_extra,
                                            'field', 'account')
              || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('to', 'storage') else '{}'::jsonb end);

  v_cached := jsonb_build_object('ok', true, 'plot', p_plot_idx, 'crop', v_plot.crop_id,
    'produce', v_crop.prod_item, 'qty', v_qty, 'tries', v_tries, 'base', v_base, 'perk', v_bonus, 'xp', v_xp,
    'regrew', v_regrew, 'withered', v_withered, 'planted_by', v_plot.planted_by, 'extra', v_extra,
    'regrows_left', case when v_crop.regrows and v_crop.regrow_limit > 0 and not v_extra
                         then greatest(0, v_crop.regrow_limit - (v_plot.regrow_count + 1))
                         else null end)
    || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_room->'storage') else '{}'::jsonb end;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, 'farm_harvest', v_cached, now())
    on conflict (user_id, intent_id) do nothing;
  return v_cached;
end $function$;
