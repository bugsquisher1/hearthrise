-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1201-defense-yard-rate.sql — THE YARD PAYS EACH SKILL ITS OWN RATE: DEFENSE AT 15% (lane/d-skill-dials, game-designer,
--   2026-12-10; Tyler 2026-11-18: +10 Defense for a night in the yard at Level 24 was "definitely NOT" intended, the fix on the training side).
--
-- STATUS: supabase/migration-notes/1201-defense-yard-rate.sql.json (STAGED until the Coordinator applies it).
-- WHAT: the three bodies that read the yard's rate read the GROUND's (hr_training_grounds.xp_per_hour, 1200-defense-yard-hunt-sessions-catalogue,
--   from src/data/training.js TRAINING_RATE_PM: the weapon skills 30,000 an hour, Defense 4,500), restated from 2027-04-23-training-gear.sql
--   (the last file that wrote them) with no other line moved:
--   hr_training_window   THE TIME BOUND, EXACT: the ground's rate over the window, the item's extra (boost_pm) over the claimed time, the floor
--                        and one for the carry. A Defense window claiming the weapon skills' rate is refused value_over.
--   hr_training_section  each yard quote's xp_h is its ground's rate (the item's while its hours last), and the quote says which (`item`), so
--                        the panel never guesses the item from a number; hours_to_next follows. The item time is read once a skill (it was
--                        read twice). The top `rate` stays the rules' (the weapon skills').
--   hr_training_quote    xp_per_hour is the ground's.
-- WHY (docs/planning/PRIORITY_BOARD.md, 2026-12-10 decisions): Defense acts through the monster's landed chance, so a Defense level moves a blow
--   about three times as far as a weapon-skill level, and a hero's Defense sits near half its Level, so its levels came cheap: a yard night of
--   Defense was worth 3x to 7x a night of the weapon skill an hour, and more a gold piece (its fee follows its lower level), Level 24 to 200,
--   the reference hero. At 15%: 0.6x to 1.6x, the hour and the gold piece together (tests/combat-training.mjs CT-WORTH, the engine's own formulas).
-- ORDER: after 1200 (the column). EDGE FIRST: the hr-accrue carrying the same src/core and src/data (the engine pays the ground's rate:
--   src/core/hunt/training.js trainingTick) deploys BEFORE this file applies (its note: EDGE-ORDER after). The new engine pays Defense 4,500
--   an hour, under the old bound's 30,000, so nothing is refused in between. The other way round, the old engine's Defense 30,000 would be
--   refused (value_over) until the deploy. Idempotent: bodies restated, a second apply is byte-identical.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EXPLOIT SURFACE: none added. No client grant moves (the three are owner-only, §4 a); the bound only tightens (Defense 30,000 -> 4,500 an hour).
-- PRE-EA SECURITY LIST: the yard's skill XP bound per skill (CLAUDE.md §2: XP credit).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_training_grounds') is null or to_regclass('public.hr_training_rules') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_training_grounds' and column_name = 'xp_per_hour')
     or to_regprocedure('public.hr_training_gear_budget(uuid,integer,text)') is null or to_regprocedure('public.hr_reject(text,jsonb)') is null then
    raise exception '1201 PRECONDITION: hr_training_grounds.xp_per_hour (1200) or a helper this file reads is missing'; end if;
end $mig$;

-- ── §1 THE QUOTE ─────────────────────────────────────────────────────────────
create or replace function public.hr_training_quote(p_user uuid, p_slot int, p_skill text, p_place text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_t public.hr_training_grounds%rowtype; v_r public.hr_training_rules%rowtype; v_lv int; v_price bigint; v_why text;
  v_owned boolean := false; v_busy text; v_level int;
begin
  select * into v_t from public.hr_training_grounds where place = p_place and skill = p_skill;
  if not found then return null; end if;
  select * into v_r from public.hr_training_rules where id;
  v_lv := public.hr_skill_level(v_t.skill, coalesce((select ps.xp from public.player_skills ps
                                                      where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = v_t.skill), 0));
  v_price := case when v_t.fee then public.hr_training_fee(v_lv) else 0 end;
  -- TRAINING-GEAR (2027-04-23-training-gear.sql): a hero trains from the rules' Level (the first hour stays a hunting hour).
  v_level := coalesce(public.hr_level_of(p_user, p_slot), 1);
  if v_t.place = 'house' then
    v_owned := exists (select 1 from public.account_house_dummy d where d.user_id = p_user and d.skill = v_t.skill);
    -- ONE HERO ON THE DUMMY: another hero of the account training on any house ground holds it (this hero's own open session is
    -- hr_hunt_enter_for's hunt_open, said there).
    select coalesce(public.hr_character_name(h.user_id, h.slot), 'slot ' || h.slot) into v_busy
      from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id and g.place = 'house'
     where h.user_id = p_user and h.slot <> p_slot and h.ended_at is null
     order by h.slot limit 1;
  end if;
  v_why := case when v_level < v_r.min_level then 'low_level'
                when public.hr_hunt_party_of(p_user, p_slot) is not null then 'in_party'
                when v_t.place = 'house' and public.hr_account_property_tier(p_user) < v_r.house_tier then 'no_home'
                when v_t.place = 'house' and not v_owned then 'not_owned'
                when v_t.place = 'house' and v_busy is not null then 'dummy_busy' end;
  return jsonb_build_object('hunt', v_t.hunt_id, 'place', v_t.place, 'skill', v_t.skill, 'level', v_lv, 'price', v_price,
                            'per_hour', v_t.fee, 'max_hours', v_r.max_hours, 'xp_per_hour', v_t.xp_per_hour,
                            'hero_level', v_level, 'need', v_r.min_level,
                            'available', v_why is null, 'why', v_why, 'busy', v_busy);
end $fn$;

-- ── §2 THE WINDOW ────────────────────────────────────────────────────────────
create or replace function public.hr_training_window(p_user uuid, p_slot int, p_hunt text, p_from timestamptz, p_to timestamptz, p_delta jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_t public.hr_training_grounds%rowtype; v_r public.hr_training_rules%rowtype; v_k text; v_win bigint; v_cap numeric; v_xp numeric;
  v_claim bigint := 0;
begin
  select * into v_t from public.hr_training_grounds where hunt_id = p_hunt;
  if not found then return; end if;
  -- A WINDOW THAT DOESN'T MOVE THE SESSION ON is a replay hr_apply answers, or one hr_hunt_settle_session refuses (bad_window, a raise that
  -- rolls hr_apply back): nothing to check or spend for it.
  if p_from is null or p_to is null or p_to <= p_from then return; end if;
  select * into v_r from public.hr_training_rules where id;
  select k into v_k from jsonb_object_keys(p_delta) k where k not in ('accrued_to', 'hp', 'journal', 'xp', 'xp_frac', 'progress') order by 1 limit 1;
  if v_k is not null then perform public.hr_reject('training_pays', jsonb_build_object('hunt', p_hunt, 'what', v_k)); end if;
  if (p_delta ? 'xp' and jsonb_typeof(p_delta->'xp') <> 'object') or (p_delta ? 'xp_frac' and jsonb_typeof(p_delta->'xp_frac') <> 'object') then
    perform public.hr_reject('training_pays', jsonb_build_object('hunt', p_hunt, 'what', 'xp_shape')); end if;
  select e.key into v_k from jsonb_each(coalesce(p_delta->'xp', '{}'::jsonb)) e
   where e.key <> v_t.skill or jsonb_typeof(e.value) <> 'number' or (e.value #>> '{}')::numeric < 0 order by 1 limit 1;
  if v_k is null then
    select e.key into v_k from jsonb_each(coalesce(p_delta->'xp_frac', '{}'::jsonb)) e where e.key <> v_t.skill order by 1 limit 1;
  end if;
  if v_k is not null then perform public.hr_reject('training_pays', jsonb_build_object('hunt', p_hunt, 'what', 'xp:' || left(v_k, 48))); end if;
  if jsonb_typeof(p_delta->'journal') is distinct from 'object'
     or coalesce(case when jsonb_typeof(p_delta->'journal'->'meta'->'kills') = 'number' then (p_delta->'journal'->'meta'->>'kills')::numeric end, -1) <> 0
     or (p_delta->'journal'->'meta') ? 'km' then
    perform public.hr_reject('training_pays', jsonb_build_object('hunt', p_hunt, 'what', 'kills')); end if;
  if p_delta ? 'progress' and (jsonb_typeof(p_delta->'progress') <> 'array' or jsonb_array_length(p_delta->'progress') > 0) then
    perform public.hr_reject('training_pays', jsonb_build_object('hunt', p_hunt, 'what', 'progress')); end if;
  -- TRAINING-GEAR (2027-04-23-training-gear.sql): THE ITEM TIME the window claims it played (journal.meta.boost_ms), a whole ms inside it.
  v_win := floor(extract(epoch from (p_to - p_from)) * 1000)::bigint;
  if (p_delta->'journal'->'meta') ? 'boost_ms' then
    if jsonb_typeof(p_delta->'journal'->'meta'->'boost_ms') <> 'number' or (p_delta->'journal'->'meta'->>'boost_ms') !~ '^[0-9]{1,12}$' then
      perform public.hr_reject('training_pays', jsonb_build_object('hunt', p_hunt, 'what', 'boost_shape')); end if;
    v_claim := (p_delta->'journal'->'meta'->>'boost_ms')::bigint;
  end if;
  if v_claim > v_win then
    perform public.hr_reject('training_pays', jsonb_build_object('hunt', p_hunt, 'what', 'boost_over', 'boost_ms', v_claim, 'window_ms', v_win)); end if;
  -- THE TIME BOUND, EXACT: the GROUND's rate over the window (1201: each skill its own, Defense 15%), the item's extra over the claimed time,
  -- the floor, and one for the carry.
  v_cap := floor((v_t.xp_per_hour::numeric * v_win + v_t.xp_per_hour::numeric * (v_r.boost_pm - 1000) / 1000 * v_claim) / 3600000) + 1;
  v_xp := coalesce((p_delta->'xp'->>v_t.skill)::numeric, 0);
  if v_cap is null or v_xp > v_cap then
    perform public.hr_reject('value_over', jsonb_build_object('what', 'training', 'skill', v_t.skill, 'xp', v_xp, 'max', v_cap, 'window_ms', v_win,
                                                              'boost_ms', v_claim)); end if;
  if v_claim = 0 then return; end if;
  -- THE CLAIM IS THE SERVER'S TO GIVE: at most the item time it holds now (the switches on, the bank and the sealed items in the bag).
  if v_claim > public.hr_training_gear_budget(p_user, p_slot, v_t.skill) then
    perform public.hr_reject('session_moved', jsonb_build_object('why', 'training_gear', 'boost_ms', v_claim)); end if;
  -- THE SPEND (hr_training_gear_spend): the next sealed item opens itself while the bank can't cover the claim; a bag that runs out first
  -- is refused, and the refusal rolls the spend back.
  if not public.hr_training_gear_spend(p_user, p_slot, v_t.skill, v_claim) then
    perform public.hr_reject('session_moved', jsonb_build_object('why', 'training_gear', 'boost_ms', v_claim)); end if;
end $fn$;

-- ── §3 THE SECTION ───────────────────────────────────────────────────────────
create or replace function public.hr_training_section(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_r public.hr_training_rules%rowtype; v_run jsonb; v_last jsonb; v_quotes jsonb; v_skills jsonb; v_dummy jsonb; v_busy text; v_bought int;
  v_s record; v_on boolean; v_gear jsonb; v_rate jsonb; v_level int; v_today int;
begin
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
         coalesce(jsonb_agg(jsonb_build_object('skill', q.skill, 'level', q.lv, 'fee_h', public.hr_training_fee(q.lv), 'xp_h', q.xp_h, 'item', q.item,
                     'hours_to_next', ceil(greatest(0, public.hr_skill_xp_for_level(q.skill, q.lv + 1) - q.xp)::numeric / q.xp_h)::int)
                   order by q.ord), '[]'::jsonb)
    into v_skills, v_quotes
    from (select g.skill, g.ord, x.xp, public.hr_skill_level(g.skill, x.xp) as lv,
                 b.item, case when b.item then g.xp_per_hour::bigint * v_r.boost_pm / 1000 else g.xp_per_hour::bigint end as xp_h
            from public.hr_training_grounds g
            cross join lateral (select coalesce((select ps.xp from public.player_skills ps
                                                  where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = g.skill), 0) as xp) x
            -- the item time read ONCE a skill (offset 0 keeps it one call: the flag, the rate and hours_to_next all read it)
            cross join lateral (select public.hr_training_gear_budget(p_user, p_slot, g.skill) > 0 as item offset 0) b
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
  select h.id, h.entered_at, h.hunt_from, g.skill, g.place, g.fee into v_s
    from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if found then
    v_run := jsonb_build_object('skill', v_s.skill, 'where', v_s.place, 'since', v_s.hunt_from,
      'fee_h', case when v_s.fee then (select (q->>'fee_h')::bigint from jsonb_array_elements(v_quotes) q where q->>'skill' = v_s.skill) else 0 end,
      'paid', coalesce((select -sum(l.gold) from public.player_ledger l
                         where l.user_id = p_user and l.slot = p_slot and l.at >= v_s.entered_at and l.kind = 'shop'
                           and l.intent like 'training\_%' and l.meta->>'session' = v_s.id::text), 0),
      'boost_ms', public.hr_training_gear_budget(p_user, p_slot, v_s.skill),
      'boosted', public.hr_training_gear_budget(p_user, p_slot, v_s.skill) > 0);
  end if;
  -- THE LAST STOP: its last ended training session, why and when, and what it came to (lane/a-training-words; the designer's coherence
  -- pass 2026-11-15, walk row 5: its end card read "Monsters 0, Level XP 0, Gold 0"): `session` its id (the end card's key), `xp` the
  -- trained skill's XP its tally holds, `paid` the gold its fee rows took (run.paid's sum), `level` the skill's level now and `from` its
  -- level before that XP.
  select jsonb_build_object('reason', h.end_reason, 'skill', g.skill, 'at', h.ended_at, 'session', h.id, 'xp', x.gained,
           'paid', coalesce((select -sum(l.gold) from public.player_ledger l
                              where l.user_id = p_user and l.slot = p_slot and l.at >= h.entered_at and l.kind = 'shop'
                                and l.intent like 'training\_%' and l.meta->>'session' = h.id::text), 0),
           'level', public.hr_skill_level(g.skill, x.now_xp), 'from', public.hr_skill_level(g.skill, greatest(0, x.now_xp - x.gained))) into v_last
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
  return jsonb_build_object('skills', v_skills, 'max_hours', v_r.max_hours, 'quotes', v_quotes, 'run', v_run, 'last_stop', v_last, 'dummy', v_dummy,
    'rate', v_rate, 'gear', v_gear,
    'offers', coalesce((select jsonb_agg(jsonb_build_object('item', t.item_id, 'skill', t.skill, 'hours', t.hours_ms / 3600000, 'price', t.price)
                                         order by g.ord, t.hours_ms)
                          from public.hr_training_gear t join public.hr_training_grounds g on g.skill = t.skill and g.place = 'yard'
                         where not t.bound), '[]'::jsonb),
    'shop', jsonb_build_object('on', v_on, 'today', v_today, 'max', v_r.buy_per_day));
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ───────────────────────────────────
do $$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-0000de1e0a01';
  v jsonb; v_s text; v_q jsonb; v_rate int; v_def int;
begin
  -- (a) THE SHAPE: the three restated bodies stay owner-only.
  foreach v_s in array array['public.hr_training_quote(uuid,integer,text,text)',
                             'public.hr_training_window(uuid,integer,text,timestamp with time zone,timestamp with time zone,jsonb)',
                             'public.hr_training_section(uuid,integer)'] loop
    if has_function_privilege('authenticated', v_s, 'execute') or has_function_privilege('anon', v_s, 'execute') then
      raise exception '1201 §4(a): a client can execute %', v_s; end if;
  end loop;
  -- (b) THE RATES ARE THE DATA'S (training.js TRAINING_RATE_PM): every ground pays at most the rules' rate; the weapon skills the whole of it
  --     and Defense 150 permille of it (4,500), yard and house.
  select xp_per_hour into v_rate from public.hr_training_rules where id;
  v_def := v_rate * 150 / 1000;
  if exists (select 1 from public.hr_training_grounds where xp_per_hour is null or xp_per_hour < 1 or xp_per_hour > v_rate)
     or exists (select 1 from public.hr_training_grounds where skill <> 'defense' and xp_per_hour <> v_rate)
     or (select count(*) from public.hr_training_grounds where skill = 'defense' and xp_per_hour = v_def) <> 2 or v_def <> 4500 then
    raise exception '1201 §4(b): the grounds'' rates are not the rules'' (% an hour) and Defense 4,500 (%)', v_rate, v_def; end if;
  -- (c) THE BOUND IS THE GROUND'S, EXACT: ten seconds pay at most the floor of the rate's share and one for the carry. Defense (4,500 an
  --     hour: 12.5, so 13) is refused 14 and the weapon skills' 84, at the yard and the house; the weapon skills keep theirs (84 lands, 85 not).
  begin
    perform public.hr_training_window(c_a, 0, 'training_yard_defense', now() - interval '10 seconds', now(),
      '{"journal":{"kind":"combat","meta":{"kills":0}},"xp":{"defense":13}}'::jsonb);
    perform public.hr_training_window(c_a, 0, 'training_yard_melee', now() - interval '10 seconds', now(),
      '{"journal":{"kind":"combat","meta":{"kills":0}},"xp":{"melee":84}}'::jsonb);
  exception when sqlstate 'HR000' then raise exception '1201 §4(c): ten seconds at a ground''s own rate were refused: %', sqlerrm; end;
  foreach v_s in array array['training_yard_defense:{"journal":{"meta":{"kills":0}},"xp":{"defense":14}}',
                             'training_house_defense:{"journal":{"meta":{"kills":0}},"xp":{"defense":84}}',
                             'training_yard_melee:{"journal":{"meta":{"kills":0}},"xp":{"melee":85}}'] loop
    begin
      perform public.hr_training_window(c_a, 0, split_part(v_s, ':', 1), now() - interval '10 seconds', now(), substr(v_s, position(':' in v_s) + 1)::jsonb);
      raise exception '1201 §4(c): % passed the bound', v_s;
    exception when sqlstate 'HR000' then
      if sqlerrm <> 'value_over' then raise; end if;
    end;
  end loop;
  -- (d) THE PANEL'S NUMBERS ARE THE GROUND'S: the quote and the section's yard quotes read 4,500 for Defense and the rules' rate for Melee,
  --     neither on an item (no hero holds item time here).
  v := public.hr_training_quote(c_a, 0, 'defense', 'yard');
  if (v->>'xp_per_hour')::int is distinct from v_def then raise exception '1201 §4(d): the Defense quote reads %', v; end if;
  v := public.hr_training_section(c_a, 0);
  select q into v_q from jsonb_array_elements(v->'quotes') q where q->>'skill' = 'defense';
  if (v_q->>'xp_h')::int is distinct from v_def or v_q->'item' is distinct from 'false'::jsonb then
    raise exception '1201 §4(d): the section''s Defense quote reads %', v_q; end if;
  select q into v_q from jsonb_array_elements(v->'quotes') q where q->>'skill' = 'melee';
  if (v_q->>'xp_h')::int is distinct from v_rate or v_q->'item' is distinct from 'false'::jsonb then
    raise exception '1201 §4(d): the section''s Melee quote reads %', v_q; end if;
end $$;
