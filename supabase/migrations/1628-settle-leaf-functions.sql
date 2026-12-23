-- 1628-settle-leaf-functions.sql (claude/project-thread-m4q94d, 2026-12-22): THE SMALL FUNCTIONS A SAVE CALLS OVER AND OVER, THE SAME ANSWERS FOR LESS
--
-- WHY. Measured on PostgreSQL 17 with the shipped engine (tools/perf/hunt-profile.mjs --funcs, a closed Krell four, a save): hr_danger_world parses
--   the whole 45 KB world 9 times to read three of its fields; hr_char_level walks its curve in numeric 70 times; hr_max_hp and hr_max_mana read
--   four limits a call, one function call each, 12 times. A watched save prices the store's 53 rows ten times over (once a hero a read, once
--   for the bar), each row working the same wage out again, and hr_hunt_member_read, plain SQL, is planned anew at every statement.
-- WHAT. The same signatures, volatility, search_path and grants (create or replace keeps them); no answer changes.
--   hr_danger_world   parses only the world's own fields: the text up to its units. Where that text could read otherwise than the whole (a second
--                     copy of a key after the units, an escape there, another spelling) it parses the whole, as before.
--                     A text whose units are not JSON at all is refused by hr_hunt_apply_instance before anything asks this.
--   hr_char_level     searches in float8, then settles the last step in numeric, the arithmetic it always used.
--   hr_max_hp, hr_max_mana   read their four limits in one statement.
--   hr_store_prices   NEW, internal: every hr_store_terms row's hr_store_price at one step, the wage worked out once. The twin is held to
--                     hr_store_price by §2 here and by tests/store-step.mjs SS-PRICE on the whole chain.
--   hr_hunt_member_read, hr_hunt_settings_view   take their prices from it (the first restated whole, the second spliced; pinned); the first is planned once a backend
--                     (2027-02-10-settle-plan-cache.generated.sql's shape).
-- MONEY SURFACE (13-security-list.md S-210): hr_char_level and hr_danger_world are read by the settle's bounds; the prices are what the engine and
--   the bar quote. The bill itself still asks hr_store_price (hr_hunt_apply_member). §2 holds each to the body it replaces.

do $$
begin
  if exists (select 1 from (values ('hr_danger_world', '2a85143bed43ba0ddc0b5c0c3855fdbc'), ('hr_char_level', '8a8091789d80d8949257f7d1cfaa34c0'), ('hr_max_hp', '85cf3ea83d223ab68a068a4b15d02a0f'), ('hr_max_mana', '2183d528fcdadcc27f880239fdd211c1')) x(fn, was)
              where not exists (select 1 from pg_proc p where p.proname = x.fn and p.pronamespace = 'public'::regnamespace
                                   and (md5(p.prosrc) = x.was or position('1628-settle-leaf-functions.sql' in p.prosrc) > 0))) then
    raise exception '1628 PIN: a body is neither the one this was written from nor this file''s: re-derive'; end if;
end $$;

-- The bodies replaced, kept for §2 only (dropped there).
do $$
declare v_f text;
begin
  foreach v_f in array array['public.hr_danger_world(text)', 'public.hr_char_level(bigint)'] loop
    if position('1628-settle-leaf-functions.sql' in (select prosrc from pg_proc where oid = v_f::regprocedure)) = 0 then
      execute replace(pg_get_functiondef(v_f::regprocedure), 'FUNCTION public.hr_', 'FUNCTION pg_temp.was_hr_'); end if;
  end loop;
end $$;

-- ── §1 THE FOUR ─────────────────────────────────────────────────────────
create or replace function public.hr_danger_world(p_world text)
 returns jsonb language plpgsql stable set search_path to 'public', 'pg_catalog'
as $function$
declare v_w jsonb; v_s public.hr_hunt_world_shape%rowtype; v_f jsonb; v_t text := p_world || ''; v_at int; v_head text; v_rest text;   -- v_t: unpacked once, not at every look
begin
  -- DANGER-SCALE (1056-danger-scale.sql); 1628-settle-leaf-functions.sql: the fields asked for stand before the units (world-state.js encode).
  if p_world is null then return null; end if;
  v_at := position('],"u":[' in v_t);
  if v_at > 0 then
    v_head := left(v_t, v_at);
    -- the text past the head (replace: no walk over its characters); a key that opens an object of its own ({"s":"chill",...}, an effect on a
    -- unit) is not one of the world's
    v_rest := replace(replace(v_t, v_head, ''), '{"s":', '');
    if position('\' in v_rest) > 0 or position('"w":' in v_rest) > 0 or position('"v":' in v_rest) > 0 or position('"s":' in v_rest) > 0
       or v_t not like '%}' then v_at := 0; end if;
  end if;
  begin v_w := case when v_at > 0 then v_head || '}' else v_t end::jsonb;
  exception when others then
    if v_at = 0 then return null; end if;
    begin v_w := v_t::jsonb; exception when others then return null; end;
  end;
  select * into v_s from public.hr_hunt_world_shape w where w.id;
  if not found or jsonb_typeof(v_w) <> 'object' or (v_w->>'v') is distinct from v_s.version::text or (v_w->>'s') is distinct from v_s.shape::text
     or jsonb_typeof(v_w->'w') <> 'array' then return null; end if;
  v_f := v_s.fields->'world';
  if not (v_f ? 'risk' and v_f ? 'danger' and v_f ? 'cool') then return null; end if;
  return jsonb_build_object('risk', v_w->'w'->>((v_f->>'risk')::int), 'step', v_w->'w'->((v_f->>'danger')::int), 'cool', v_w->'w'->((v_f->>'cool')::int));
end $function$;

create or replace function public.hr_char_level(p_xp bigint)
 returns integer language plpgsql stable set search_path to 'public', 'pg_catalog'
as $function$
declare
  x    numeric := greatest(0, coalesce(p_xp, 0));
  c    public.hr_level_curve%rowtype;
  nxt  int;
  b float8; f float8; r float8; e float8; y float8;
  lo   float8 := 0;
  hi   float8;
  m    float8;
  n    numeric;
  top  numeric;
begin
  -- 1628-settle-leaf-functions.sql: the search in float8, its answer settled in numeric (the curve's own arithmetic).
  select * into c from public.hr_level_curve k where k.base_xp <= x order by k.from_level desc limit 1;
  if not found then return 1; end if;
  select k.from_level into nxt from public.hr_level_curve k where k.from_level > c.from_level order by k.from_level limit 1;
  y := x - c.base_xp; f := c.first_xp; r := c.rise; e := c.bend;
  if nxt is not null then
    hi := nxt - c.from_level;
  else
    hi := 1;
    while hi < 10000000 and hi * (f + (hi - 1) * (r / 2 + e * (2 * hi - 1) / 6)) <= y loop hi := hi * 2; end loop;
  end if;
  top := case when nxt is not null then hi - 1 end;
  while hi - lo > 1 loop
    m := floor((lo + hi) / 2);
    if m * (f + (m - 1) * (r / 2 + e * (2 * m - 1) / 6)) <= y then lo := m; else hi := m; end if;
  end loop;
  n := lo;
  while n > 0 and c.base_xp + c.first_xp * n + c.rise * div(n * (n - 1), 2) + c.bend * div((n - 1) * n * (2 * n - 1), 6) > x loop n := n - 1; end loop;
  while (top is null or n < top) and c.base_xp + c.first_xp * (n + 1) + c.rise * div((n + 1) * n, 2) + c.bend * div(n * (n + 1) * (2 * n + 1), 6) <= x loop n := n + 1; end loop;
  return c.from_level + n::int;
end $function$;

create or replace function public.hr_max_hp(p_level integer, p_heavy integer)
 returns integer language plpgsql stable set search_path to 'public', 'pg_catalog'
as $function$
declare v_base bigint; v_per bigint; v_pm bigint; v_slots int;
begin
  -- 1628-settle-leaf-functions.sql: the four limits in one read.
  select max(l.value) filter (where l.key = 'hp_base'), max(l.value) filter (where l.key = 'hp_per_level'),
         max(l.value) filter (where l.key = 'heavy_hp_permille'), max(l.value) filter (where l.key = 'armour_slots')
    into v_base, v_per, v_pm, v_slots from public.hr_hunt_limits l where l.key in ('hp_base', 'hp_per_level', 'heavy_hp_permille', 'armour_slots');
  return floor((v_base + v_per * (greatest(1, coalesce(p_level, 1)) - 1)) * (1000 + floor(v_pm * greatest(0, coalesce(p_heavy, 0)) / v_slots)) / 1000)::int;
end $function$;

create or replace function public.hr_max_mana(p_level integer, p_light integer)
 returns integer language plpgsql stable set search_path to 'public', 'pg_catalog'
as $function$
declare v_base bigint; v_per bigint; v_pm bigint; v_slots int;
begin
  -- 1628-settle-leaf-functions.sql: the four limits in one read.
  select max(l.value) filter (where l.key = 'mana_base'), max(l.value) filter (where l.key = 'mana_per_level'),
         max(l.value) filter (where l.key = 'light_mana_permille'), max(l.value) filter (where l.key = 'armour_slots')
    into v_base, v_per, v_pm, v_slots from public.hr_hunt_limits l where l.key in ('mana_base', 'mana_per_level', 'light_mana_permille', 'armour_slots');
  return floor((v_base + v_per * (greatest(1, coalesce(p_level, 1)) - 1)) * (1000 + floor(v_pm * greatest(0, coalesce(p_light, 0)) / v_slots)) / 1000)::int;
end $function$;

-- ONE STEP'S PRICES, every row of the store: hr_store_price's own arithmetic, in its order, on the wage taken once.
create or replace function public.hr_store_prices(p_step integer)
 returns jsonb language plpgsql stable set search_path to 'public', 'pg_catalog'
as $function$
declare v_w float8 := public.hr_wage(p_step)::float8;
begin
  return (select coalesce(jsonb_object_agg(q.basic_id, greatest(q.floor_gold, (floor(q.x) + case when q.x - floor(q.x) >= 0.5::float8 then 1 else 0 end)::bigint)), '{}'::jsonb)
            from (select t.basic_id, t.floor_gold,
                         case when t.line = 'meal' then ((t.coef * v_w) * t.amount::float8) / t.per::float8 else (t.coef * v_w) / t.per::float8 end as x
                    from public.hr_store_terms t) q);
end $function$;
revoke all on function public.hr_store_prices(integer) from public, anon, authenticated, service_role;

-- The hunt's own read, restated whole (its chain of patches was at its limit): one store list a read instead of a price a row, and plpgsql,
-- so it is planned once a backend and not once a statement. Every other line is as it was.
do $pin$
declare v_md5 text := (select md5(prosrc) from pg_proc where oid = 'public.hr_hunt_member_read(public.hunt_sessions)'::regprocedure);
begin
  -- 1667-training-limits.sql adds one line to this file's image (stop_level): a retry finds that body and leaves it alone
  if v_md5 = 'e5c6fcd12d8cb02fc1f3a9e1145126ad' then return; end if;
  if v_md5 not in ('deabd8403b522284568459538b4fc566', 'e8ef960f7e3c622cf979522a7955004b') then
    raise exception '1628 PIN: hr_hunt_member_read is neither the image this was written over nor this file''s own: md5 % - another file moved it; re-derive', v_md5; end if;
  execute $body$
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
                where not public.hr_item_locked(p_s.user_id, p_s.slot, c.item_id)), '{}'::jsonb))
    from (select public.hr_hunt_setup_of(p_s) as v offset 0) st

  ) as hr_q(v) limit 1);
end
$function$
  $body$;
end $pin$;

-- The settings view: the image this file was written over, or this file's own (a second apply leaves it alone).
do $mig$
declare r record; v_src text; v_new text; v_def text;
begin
  for r in select * from (values
    ('public.hr_hunt_settings_view(uuid,integer)', '7ce1334ea2c4d5de9cdc8cdfe5901be5',
     $a$public.hr_store_price(b.basic_id, (select public.hr_store_step(null, p_user, p_slot))) as price_at$a$,
     $b$(pr.v->>b.basic_id)::bigint as price_at$b$,
     $a$from public.hr_hunt_basic_supplies b) q)$a$,
     $b$from public.hr_hunt_basic_supplies b
                                 -- 1628-settle-leaf-functions.sql: the whole list at that step, once
                                 cross join (select public.hr_store_prices(public.hr_store_step(null, p_user, p_slot)) as v offset 0) pr) q)$b$)
    ) as t(sig, pre, was1, now1, was2, now2)
  loop
    select prosrc into v_src from pg_proc where oid = r.sig::regprocedure;
    continue when position('1628-settle-leaf-functions.sql' in v_src) > 0;
    if md5(v_src) is distinct from r.pre then
      raise exception '1628 PIN: % is neither the image this was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_new := replace(replace(v_src, r.was1, r.now1), r.was2, r.now2);
    if length(v_new) - length(v_src) <> length(r.now1) - length(r.was1) + length(r.now2) - length(r.was2) then raise exception '1628 SPLICE: % does not hold its anchors once each', r.sig; end if;
    v_def := pg_get_functiondef(r.sig::regprocedure);
    execute replace(v_def, v_src, v_new);
  end loop;
end $mig$;

-- ── §2 SELF-CHECK: each answer against the body it replaces (first apply), or against the curve and the limits (every apply) ─────────
do $$
declare
  v_s public.hr_hunt_world_shape%rowtype; v_n int; v_w text; v_c text; v_bad bigint; v_was boolean := to_regprocedure('pg_temp.was_hr_char_level(bigint)') is not null;
begin
  -- every Level's first xp and the one before it, to Level 400; each bracket's edges; far xp
  select count(*) into v_bad from (select t.lv, public.hr_char_xp_for_level(t.lv) as x from generate_series(2, 400) t(lv)) k
   where public.hr_char_level(k.x) <> k.lv or public.hr_char_level(k.x - 1) <> k.lv - 1;
  if v_bad > 0 then raise exception '1628 §2: hr_char_level and hr_char_xp_for_level part at % of 399 Levels', v_bad; end if;
  if public.hr_char_level(null) <> 1 or public.hr_char_level(-5) <> 1 or public.hr_char_level(0) <> 1 then raise exception '1628 §2: a hero with no xp is not Level 1'; end if;
  if v_was then
    execute $q$select count(*) from (select (power(10, 1 + 17.0 * g / 3000))::bigint + g % 7 as x from generate_series(1, 3000) g) k
               where public.hr_char_level(k.x) is distinct from pg_temp.was_hr_char_level(k.x)$q$ into v_bad;
    if v_bad > 0 then raise exception '1628 §2: hr_char_level parts from the body it replaces at % of 3000', v_bad; end if;
  end if;
  -- the world: whole, off its shape, a key said twice, an escape, a bracket inside a word, cut short, another spelling
  select * into v_s from public.hr_hunt_world_shape where id;
  select '[' || string_agg(case when g = (v_s.fields->'world'->>'risk')::int then '"bold"' when g = (v_s.fields->'world'->>'danger')::int then '7' else '0' end, ',' order by g) || ']'
    into v_w from generate_series(0, (select max((value #>> '{}')::int) from jsonb_each(v_s.fields->'world'))) g;
  v_c := format('{"v":%s,"s":%s,"w":%s,"u":[[1,"a"]],"p":[]}', v_s.version, v_s.shape, v_w);
  if public.hr_danger_world(v_c) is distinct from jsonb_build_object('risk', 'bold', 'step', 7, 'cool', 0) then
    raise exception '1628 §2: hr_danger_world answers % for a plain world', public.hr_danger_world(v_c); end if;
  if public.hr_danger_world(replace(v_c, '"p":[]', '"p":[],"w":[]')) is not distinct from public.hr_danger_world(v_c) then
    raise exception '1628 §2: a second list of fields after the units was not read'; end if;
  if v_was then
    foreach v_w in array array[v_c, replace(v_c, '"p":[]', '"p":[],"w":[]'), replace(v_c, '"p":[]', '"p":[],"\u0077":[]'), replace(v_c, '"bold"', '"],\"u\":["'),
        replace(v_c, '"bold"', '"],"u":["'), left(v_c, 40), replace(v_c, ',"u":', ', "u":'), replace(v_c, '"v":', '"v":9'), replace(v_c, '"p":[]', '"p":[],"s":1'), replace(v_c, '[1,"a"]', '[1,[{"s":"chill","n":2}]]'),
        replace(v_c, '[1,"a"]', '[1,{"n":2,"s":"chill"}]'), replace(v_c, '"p":[]', '"p":[{"s":1}],"s":1'), '[]', '', 'x', '{}'] loop
      execute 'select count(*) where public.hr_danger_world($1) is distinct from pg_temp.was_hr_danger_world($1)' into v_n using v_w;
      if v_n > 0 then raise exception '1628 §2: hr_danger_world parts from the body it replaces on %', left(v_w, 200); end if;
    end loop;
  end if;
  select count(*) into v_bad from generate_series(0, 120, 7) lv, generate_series(-1, 8) h
   where public.hr_max_hp(lv, h) is distinct from floor((public.hr_hunt_limit('hp_base')::bigint + public.hr_hunt_limit('hp_per_level')::bigint * (greatest(1, lv) - 1))
           * (1000 + floor(public.hr_hunt_limit('heavy_hp_permille')::bigint * greatest(0, h) / public.hr_hunt_limit('armour_slots'))) / 1000)::int
      or public.hr_max_mana(lv, h) is distinct from floor((public.hr_hunt_limit('mana_base')::bigint + public.hr_hunt_limit('mana_per_level')::bigint * (greatest(1, lv) - 1))
           * (1000 + floor(public.hr_hunt_limit('light_mana_permille')::bigint * greatest(0, h) / public.hr_hunt_limit('armour_slots'))) / 1000)::int;
  if v_bad > 0 then raise exception '1628 §2: a hero''s maxima moved at % of 180', v_bad; end if;
  -- the list of prices: every row at every step the wage tells apart in play, and past both its ends
  select count(*) into v_bad from (select g as step, public.hr_store_prices(g) as v from (select generate_series(-1, 400) as g union all select generate_series(401, 4100, 97)) x) k
    cross join public.hr_store_terms t where (k.v->>t.basic_id)::bigint is distinct from public.hr_store_price(t.basic_id, k.step);
  if v_bad > 0 then raise exception '1628 §2: hr_store_prices parts from hr_store_price on % prices', v_bad; end if;
  if not exists (select 1 from public.hr_store_terms) then raise exception '1628 §2: no store row was compared'; end if;
  if (select l.lanname from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.hr_hunt_member_read(public.hunt_sessions)'::regprocedure) <> 'plpgsql'
     or has_function_privilege('authenticated', 'public.hr_hunt_member_read(public.hunt_sessions)', 'execute') or has_function_privilege('authenticated', 'public.hr_store_prices(integer)', 'execute') then
    raise exception '1628 §2: a read is planned each time, or a client may call it'; end if;
  raise notice '1628 settle-leaf-functions: each answers as it did';
end $$;
drop function if exists pg_temp.was_hr_danger_world(text);
drop function if exists pg_temp.was_hr_char_level(bigint);
