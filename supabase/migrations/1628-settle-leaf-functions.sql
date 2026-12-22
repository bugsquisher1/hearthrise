-- 1628-settle-leaf-functions.sql (claude/project-thread-m4q94d, 2026-12-22): FOUR SMALL FUNCTIONS A SAVE CALLS OVER AND OVER, THE SAME ANSWERS FOR LESS
--
-- WHY. Measured on PostgreSQL 17 with the shipped engine (tools/perf/hunt-profile.mjs --funcs, a closed Krell four, a save): hr_danger_world parses
--   the whole 45 KB world 9 times to read three of its fields; hr_char_level walks its curve in numeric 70 times; hr_max_hp and hr_max_mana read
--   four limits a call, one function call each, 12 times.
-- WHAT. The same four signatures, volatility, search_path and grants (create or replace keeps them); no caller changes.
--   hr_danger_world   parses only the world's own fields: the text up to its units. Where that text could read otherwise than the whole (a second
--                     copy of a key after the units, an escape there, another spelling) it parses the whole, as before.
--                     A text whose units are not JSON at all is refused by hr_hunt_apply_instance before anything asks this.
--   hr_char_level     searches in float8, then settles the last step in numeric, the arithmetic it always used.
--   hr_max_hp, hr_max_mana   read their four limits in one statement.
-- MONEY SURFACE: hr_char_level and hr_danger_world are read by the settle's bounds. §2 holds both to the bodies they replace.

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
declare v_w jsonb; v_s public.hr_hunt_world_shape%rowtype; v_f jsonb; v_at int; v_rest text;
begin
  -- DANGER-SCALE (1056-danger-scale.sql); 1628-settle-leaf-functions.sql: the fields asked for stand before the units (world-state.js encode).
  if p_world is null then return null; end if;
  v_at := position('],"u":[' in p_world);
  if v_at > 0 then
    v_rest := substr(p_world, v_at);
    if position('\' in v_rest) > 0 or position('"w":' in v_rest) > 0 or position('"v":' in v_rest) > 0 or position('"s":' in v_rest) > 0
       or right(p_world, 1) <> '}' then v_at := 0; end if;
  end if;
  begin v_w := case when v_at > 0 then left(p_world, v_at) || '}' else p_world end::jsonb;
  exception when others then
    if v_at = 0 then return null; end if;
    begin v_w := p_world::jsonb; exception when others then return null; end;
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
        replace(v_c, '"bold"', '"],"u":["'), left(v_c, 40), replace(v_c, ',"u":', ', "u":'), replace(v_c, '"v":', '"v":9'), replace(v_c, '"p":[]', '"p":[],"s":1'), '[]', '', 'x', '{}'] loop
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
  raise notice '1628 settle-leaf-functions: four functions answer as they did';
end $$;
drop function if exists pg_temp.was_hr_danger_world(text);
drop function if exists pg_temp.was_hr_char_level(bigint);
