-- supabase/current/hr_training_section.sql: hr_training_section AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_training_section

CREATE OR REPLACE FUNCTION public.hr_training_section(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_r public.hr_training_rules%rowtype; v_run jsonb; v_last jsonb; v_quotes jsonb; v_skills jsonb; v_dummy jsonb; v_busy text; v_bought int;
  v_s record; v_on boolean; v_gear jsonb; v_rate jsonb; v_level int; v_today int;
begin
  -- TRAINING-LIMITS (1709-training-limits.sql): RESTATED WHOLE (1201-defense-yard-rate.sql's image). limits: this server takes a start's own limits, stop_hours_max its longest
  -- time limit; run.stop and last_stop.stop are the session's { hours, level, reserve }, each null when not set.
  select * into v_r from public.hr_training_rules where id;
  if not found then return null; end if;
  -- TRAINING-GEAR (2027-04-23-training-gear.sql): THE RULES' RATE and the item's while its hours last; each skill's own is its quote's (1201).
  v_on := public.hr_feature_on('training_gear', p_user);
  v_level := coalesce(public.hr_level_of(p_user, p_slot), 1);
  v_rate := jsonb_build_object('xp_h', v_r.xp_per_hour, 'xp_h_item', v_r.xp_per_hour::bigint * v_r.boost_pm / 1000, 'boost_pm', v_r.boost_pm,
                               'min_level', v_r.min_level, 'level', v_level);
  -- THE YARD'S QUOTES, in the data's order: the fee at the hero's level now, the rate it trains that skill at now (the item's while the
  -- item time this hero holds for it lasts) and the hours that rate takes to the skill's next level.
  select coalesce(jsonb_agg(q.skill order by q.ord), '[]'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object('skill', q.skill, 'level', q.lv, 'fee_h', public.hr_training_fee(q.lv), 'xp_h', q.xp_h,
                     -- GOLD-RESERVE (1790-training-gold-reserve.sql): the reserve a start now would keep with no reserve named, at the purse read once
                     'reserve', public.hr_training_reserve_default(q.purse, public.hr_training_fee(q.lv)), 'item', q.item,
                     'hours_to_next', ceil(greatest(0, public.hr_skill_xp_for_level(q.skill, q.lv + 1) - q.xp)::numeric / q.xp_h)::int)
                   order by q.ord), '[]'::jsonb)
    into v_skills, v_quotes
    from (select g.skill, g.ord, x.xp, public.hr_skill_level(g.skill, x.xp) as lv,
                 b.item, pp.purse, case when b.item then g.xp_per_hour::bigint * v_r.boost_pm / 1000 else g.xp_per_hour::bigint end as xp_h
            from public.hr_training_grounds g
            cross join lateral (select coalesce((select ps.xp from public.player_skills ps
                                                  where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = g.skill), 0) as xp) x
            -- the item time read ONCE a skill (offset 0 keeps it one call: the flag, the rate and hours_to_next all read it)
            cross join lateral (select public.hr_training_gear_budget(p_user, p_slot, g.skill) > 0 as item offset 0) b
            -- GOLD-RESERVE (1790-training-gold-reserve.sql): the account's purse (hr_purse_of's read, inline: a SQL function is re-planned at
            -- every call on PostgreSQL 17, tests/settle-budget.mjs SB-3), read ONCE for every quote
            cross join (select coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0)::bigint as purse offset 0) pp
           where g.place = 'yard') q;
  -- THE ITEMS THIS HERO HOLDS, a skill each in the data's order: its bank and switch, the sealed ones in its bag and in the account's Storage.
  select coalesce(jsonb_agg(jsonb_build_object('skill', g.skill, 'banked_ms', coalesce(b.banked_ms, 0), 'on', coalesce(b.use_on, true),
           'bag', coalesce((select jsonb_agg(jsonb_build_object('item', t.item_id, 'hours', t.hours_ms / 3600000, 'bound', t.bound, 'qty', i.qty)
                                             order by t.bound desc, t.hours_ms, t.item_id)
                              from public.hr_training_gear t join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = t.item_id
                             where t.skill = g.skill and i.qty > 0), '[]'::jsonb),
           'stored', coalesce((select jsonb_agg(jsonb_build_object('item', t.item_id, 'hours', t.hours_ms / 3600000, 'bound', t.bound, 'qty', a.qty)
                                                order by t.bound desc, t.hours_ms, t.item_id)
                                 from public.hr_training_gear t join public.account_bank a on a.user_id = p_user and a.item_id = t.item_id
                                where t.skill = g.skill and a.qty > 0), '[]'::jsonb))
           order by g.ord), '[]'::jsonb)
    into v_gear
    from public.hr_training_grounds g
    left join public.player_training_gear b on b.user_id = p_user and b.slot = p_slot and b.skill = g.skill
   where g.place = 'yard';
  -- THE ARMS MASTER'S DAY: the account's buys since the UTC day began (only read while the switch is on). A buy moves gold, so the
  -- account's gold rows of today are the range read (player_ledger_gold_idx: user, at, where gold <> 0).
  v_today := case when v_on then (select count(*) from public.player_ledger l
                                   where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now())
                                     and l.kind = 'shop' and l.intent like 'training\_gear\_buy:%')::int else 0 end;
  -- THE RUN: this hero's open training session, its hourly price now and the gold its fee rows took (the session named in their meta).
  select h.id, h.entered_at, h.hunt_from, g.skill, g.place, g.fee,
         jsonb_build_object('hours', h.stop_hours, 'level', h.stop_level, 'reserve', h.stop_reserve) as stop into v_s
    from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if found then
    v_run := jsonb_build_object('skill', v_s.skill, 'where', v_s.place, 'since', v_s.hunt_from,
      'fee_h', case when v_s.fee then (select (q->>'fee_h')::bigint from jsonb_array_elements(v_quotes) q where q->>'skill' = v_s.skill) else 0 end,
      'paid', coalesce((select -sum(l.gold) from public.player_ledger l
                         where l.user_id = p_user and l.slot = p_slot and l.at >= v_s.entered_at and l.kind = 'shop'
                           and l.intent like 'training\_%' and l.meta->>'session' = v_s.id::text), 0),
      'boost_ms', public.hr_training_gear_budget(p_user, p_slot, v_s.skill),
      'boosted', public.hr_training_gear_budget(p_user, p_slot, v_s.skill) > 0,
      'stop', v_s.stop);
  end if;
  -- THE LAST STOP: its last ended training session, why and when, and what it came to (lane/a-training-words; the designer's coherence
  -- pass 2026-11-15, walk row 5: its end card read "Monsters 0, Level XP 0, Gold 0"): `session` its id (the end card's key), `xp` the
  -- trained skill's XP its tally holds, `paid` the gold its fee rows took (run.paid's sum), `level` the skill's level now and `from` its
  -- level before that XP.
  select jsonb_build_object('reason', h.end_reason, 'skill', g.skill, 'at', h.ended_at, 'session', h.id, 'xp', x.gained,
           'paid', coalesce((select -sum(l.gold) from public.player_ledger l
                              where l.user_id = p_user and l.slot = p_slot and l.at >= h.entered_at and l.kind = 'shop'
                                and l.intent like 'training\_%' and l.meta->>'session' = h.id::text), 0),
           'level', public.hr_skill_level(g.skill, x.now_xp), 'from', public.hr_skill_level(g.skill, greatest(0, x.now_xp - x.gained)),
           'stop', jsonb_build_object('hours', h.stop_hours, 'level', h.stop_level, 'reserve', h.stop_reserve)) into v_last
    from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id
    cross join lateral (select coalesce((select floor((t.xp->>g.skill)::numeric)::bigint from public.hunt_session_tally t where t.session_id = h.id), 0) as gained,
                               coalesce((select ps.xp from public.player_skills ps
                                          where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = g.skill), 0)::bigint as now_xp) x
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is not null
   order by h.ended_at desc limit 1;
  -- THE ACCOUNT'S DUMMY: the home it needs, the skills bought in order, the ladder and the next rung, and the hero on it now, by name.
  select coalesce(public.hr_character_name(h.user_id, h.slot), 'slot ' || h.slot) into v_busy
    from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id and g.place = 'house'
   where h.user_id = p_user and h.ended_at is null order by h.slot limit 1;
  v_bought := (select count(*) from public.account_house_dummy d where d.user_id = p_user)::int;
  v_dummy := jsonb_build_object('needs', v_r.house_tier_id,
    'has_home', public.hr_account_property_tier(p_user) >= v_r.house_tier,
    'owned', coalesce((select jsonb_agg(d.skill order by d.bought_at, d.price) from public.account_house_dummy d where d.user_id = p_user), '[]'::jsonb),
    'ladder', coalesce(to_jsonb((select s.prices from public.hr_sink_rules s where s.sink_id = 'house_dummy')), '[]'::jsonb),
    'next_price', public.hr_sink_price('house_dummy', v_bought),
    'busy', v_busy);
  return jsonb_build_object('skills', v_skills, 'max_hours', v_r.max_hours,
    'limits', true, 'stop_hours_max', coalesce(v_r.max_hours, public.hr_hunt_limit('training_stop_hours_max')),
    -- GOLD-RESERVE (1790-training-gold-reserve.sql): the account's OTHER open yard sessions and their fees an hour now (one purse pays them all)
    'others', (select jsonb_build_object('n', count(*), 'fee_h', coalesce(sum(public.hr_training_fee(public.hr_skill_level(g.skill,
                        coalesce((select ps.xp from public.player_skills ps where ps.user_id = h.user_id and ps.slot = h.slot and ps.skill_id = g.skill), 0)))), 0))
                 from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id and g.fee
                where h.user_id = p_user and h.slot <> p_slot and h.ended_at is null),
    'quotes', v_quotes, 'run', v_run, 'last_stop', v_last, 'dummy', v_dummy,
    'rate', v_rate, 'gear', v_gear,
    'offers', coalesce((select jsonb_agg(jsonb_build_object('item', t.item_id, 'skill', t.skill, 'hours', t.hours_ms / 3600000, 'price', t.price)
                                         order by g.ord, t.hours_ms)
                          from public.hr_training_gear t join public.hr_training_grounds g on g.skill = t.skill and g.place = 'yard'
                         where not t.bound), '[]'::jsonb),
    'shop', jsonb_build_object('on', v_on, 'today', v_today, 'max', v_r.buy_per_day));
end $function$;
