-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1219-one-hunt-road-pick.sql — ONE KIND OF HUNT ON THE ROAD: the pick loses its party size, the road its party columns.
-- (claude/project-thread-2wizpg, 2026-12-12; Tyler 2026-12-12: "Why the fuck are we still splitting up hunts and designing them around
-- solo / group hunting". Every account hunts as a company of four, so no ground is advised or kept back by how many heroes go.)
--
-- src/shell/hunt-list.js recommendation(levels, rows, pays) already reads no size, no groupFit and no soloFrom, and every road row of the
-- catalogue already carried party false / solo_from null. This file makes the server twin say the same in its shape, not only its rows:
--   hr_road_grounds        DROP party, solo_from (dead: nothing reads them once the pick below is restated)
--   hr_road_pick           (integer[], integer, jsonb) DROPPED; (integer[], jsonb) is the JS recommendation step for step: open rows, the best
--                          paid within TIE_PM (higher floor, then name), the next band up when outgrown, else the road by Level (holds the
--                          company, holds its lowest Level, the highest below it, the first open row). The old "any open row" fourth step
--                          read the same rows as the second once there is no fit filter, so it is gone.
--   hr_keep_going_ground   RESTATED (1186's body less v_size): calls the new pick.
--
-- STATUS: supabase/migration-notes/1219-one-hunt-road-pick.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1185 and 1186-keep-going.sql; before 1221-keep-going-one-hunt-catalogue.generated.sql (writes the road with no party column).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. A second apply is byte-identical.
-- No player row, no client grant, no engine change. EDGE: none.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION: Keep going's road is here ──
do $pre$
begin
  if to_regclass('public.hr_road_grounds') is null or to_regclass('public.hr_keep_going_rule') is null
     or to_regprocedure('public.hr_road_next(text,jsonb,integer[],jsonb)') is null then
    raise exception 'PRECONDITION: apply 1185-keep-going-catalogue.generated.sql and 1186-keep-going.sql first'; end if;
end $pre$;

-- ── §1 THE ROAD: no party, no solo_from ──
alter table public.hr_road_grounds drop column if exists party, drop column if exists solo_from;
comment on table public.hr_road_grounds is '1219-one-hunt-road-pick.sql: the grounds the Hunts list recommends from, in its order (src/shell/hunt-list.js huntRows): the band every screen shows and the exit Level. One kind of hunt (the company''s four): no party or solo column.';

-- ── §2 THE PICK: recommendation(levels, huntRows(), pays) -> { hunt, said }, or null where the road has no row. Every step is the JS's, in order.
drop function if exists public.hr_road_pick(integer[], integer, jsonb);
create or replace function public.hr_road_pick(p_levels int[], p_pays jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r       public.hr_keep_going_rule%rowtype;
  v_lo    int; v_top int; v_n int;
  v_pays  jsonb := case when jsonb_typeof(p_pays) = 'object' then p_pays end;
  v_on    text[];
  v_max   bigint; v_best text; v_best_hi int; v_next text; v_row text;
begin
  select * into r from public.hr_keep_going_rule where id;
  select min(x), max(x), count(x) into v_lo, v_top, v_n from unnest(p_levels) x;   -- the whole Levels (a null is no Level)
  if coalesce(v_n, 0) = 0 then
    return (select jsonb_build_object('hunt', g.hunt_id, 'said', false) from public.hr_road_grounds g order by g.ord limit 1);
  end if;
  -- open: not closed to the company (an exit at or under its top Level); on: those, or every row when none is
  select array_agg(g.hunt_id order by g.ord) into v_on from public.hr_road_grounds g where not (g.ends_at is not null and v_top >= g.ends_at);
  if v_on is null then select array_agg(g.hunt_id order by g.ord) into v_on from public.hr_road_grounds g; end if;
  -- can: the rows the server's pays hold a number for; the best of them (bestPaid)
  select max(public.hr_keep_going_int(v_pays -> g.hunt_id)) into v_max from public.hr_road_grounds g where g.hunt_id = any (v_on);
  if v_max is not null then
    select g.hunt_id, g.band_hi into v_best, v_best_hi from public.hr_road_grounds g
     where g.hunt_id = any (v_on) and public.hr_keep_going_int(v_pays -> g.hunt_id) >= v_max - r.tie_pm
     order by g.band_lo desc, public.hr_keep_going_int(v_pays -> g.hunt_id) desc, g.name collate "C" limit 1;
    -- A GROUND OUTGROWN GIVES WAY (NEXT_BAND_PM): past the best's band, the next one up the road that pays enough of the best
    if v_lo > v_best_hi then
      select g.hunt_id into v_next from public.hr_road_grounds g
       where g.hunt_id = any (v_on) and public.hr_keep_going_int(v_pays -> g.hunt_id) is not null and g.band_hi > v_best_hi
         and public.hr_keep_going_int(v_pays -> g.hunt_id) * 1000 >= v_max * r.next_band_pm
       order by g.band_lo desc, public.hr_keep_going_int(v_pays -> g.hunt_id) desc, g.ord limit 1;
    end if;
    return jsonb_build_object('hunt', coalesce(v_next, v_best), 'said', true);
  end if;
  -- WITH NO NUMBER: the road by Level (high(list, edge): that band edge highest, then the higher floor, then the name), first that holds the
  -- company, then its lowest Level, then the highest below it, then the first open row
  select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_on) and g.band_lo <= v_lo and v_top <= g.band_hi
   order by g.band_lo desc, g.name collate "C" limit 1;
  if v_row is null then
    select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_on) and g.band_lo <= v_lo and v_lo <= g.band_hi
     order by g.band_lo desc, g.name collate "C" limit 1;
  end if;
  if v_row is null then
    select g.hunt_id into v_row from public.hr_road_grounds g where g.hunt_id = any (v_on) and g.band_hi < v_lo
     order by g.band_hi desc, g.band_lo desc, g.name collate "C" limit 1;
  end if;
  if v_row is null then v_row := v_on[1]; end if;
  return case when v_row is not null then jsonb_build_object('hunt', v_row, 'said', false) end;
end $fn$;

-- ── §3 HR_KEEP_GOING_GROUND RESTATED (1186's body less its party size v_size): the pick it calls reads no size.
-- THE GROUND THE END CARD'S FORWARD PRESS NAMES for this hero off `p_hunt` (back-in-town.js groundOf: nextGroundFrom(hunt, adviceOf(cs))), from
-- the very sections its envelope carries: `level` (hr_level_block), `party` (hr_hunt_party_view), `gold_estimate` (hr_gold_estimate_view).
-- adviceOf: the advice for its Levels (the party's seats with its own), and where that advice is said and its Level is NEAR_LEVEL_S from
-- the next at the Level XP an hour the server says the advised ground pays (adviceLevel), the advice as if there. Null: stay.
create or replace function public.hr_keep_going_ground(p_uid uuid, p_slot int, p_hunt text)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r       public.hr_keep_going_rule%rowtype;
  v_lb    jsonb; v_level int; v_into bigint; v_need bigint;
  v_pv    jsonb; v_me int; v_seats jsonb; v_party boolean := false;
  v_gr    jsonb; v_pays jsonb; v_e jsonb; v_pick jsonb; v_soon int; v_levels int[];
begin
  select * into r from public.hr_keep_going_rule where id;
  select public.hr_level_block(ps.level_xp) into v_lb from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  -- levelOf (character-sections.js): whole xp, a Level over 0, whole into, a need over 0
  if public.hr_keep_going_int(v_lb->'xp') is null or public.hr_keep_going_int(v_lb->'xp') < 0
     or coalesce(public.hr_keep_going_int(v_lb->'level'), 0) <= 0
     or public.hr_keep_going_int(v_lb->'into') is null or public.hr_keep_going_int(v_lb->'into') < 0
     or coalesce(public.hr_keep_going_int(v_lb->'need'), 0) <= 0 then return null; end if;
  v_level := public.hr_keep_going_int(v_lb->'level'); v_into := public.hr_keep_going_int(v_lb->'into'); v_need := public.hr_keep_going_int(v_lb->'need');
  -- partyMembershipOf (party-sections.js): an id, members (the first 8, a seat 0..7 each, by seat), and its own seat among them
  v_pv := public.hr_hunt_party_view(p_uid, p_slot);
  if jsonb_typeof(v_pv) = 'object' and jsonb_typeof(v_pv->'id') = 'string'
     and v_pv->>'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' and jsonb_typeof(v_pv->'members') = 'array' then
    v_me := case when public.hr_keep_going_int(v_pv->'self_seat') between 0 and 7 then public.hr_keep_going_int(v_pv->'self_seat') end;
    select jsonb_agg(jsonb_build_object('seat', public.hr_keep_going_int(m->'seat'),
                                        'level', case when public.hr_keep_going_int(m->'level') >= 0 then public.hr_keep_going_int(m->'level') end)
                     order by public.hr_keep_going_int(m->'seat'))
      into v_seats from jsonb_array_elements(v_pv->'members') with ordinality x(m, n)
     where n <= 8 and jsonb_typeof(m) = 'object' and public.hr_keep_going_int(m->'seat') between 0 and 7;
    if v_me is not null and exists (select 1 from jsonb_array_elements(coalesce(v_seats, '[]'::jsonb)) s where (s->>'seat')::int = v_me) then
      v_party := true;
    end if;
  end if;
  -- paysOf (gold-estimate-sections.js): every ground's whole pay, or null before the section
  v_gr := public.hr_gold_estimate_view(p_uid, p_slot)->'grounds';
  if jsonb_typeof(v_gr) = 'object' then
    select coalesce(jsonb_object_agg(g.key, public.hr_keep_going_int(g.value->'pay')), '{}'::jsonb) into v_pays
      from jsonb_each(v_gr) g where jsonb_typeof(g.value) = 'object' and public.hr_keep_going_int(g.value->'pay') is not null;
  end if;
  -- adviceLevels(level, party): the seats' Levels with its own, or its own alone
  v_levels := case when v_party then (select array_agg(case when (s->>'seat')::int = v_me then v_level else (s->>'level')::int end order by (s->>'seat')::int)
                                         from jsonb_array_elements(v_seats) s)
                   else array[v_level] end;
  v_pick := public.hr_road_pick(v_levels, v_pays);
  v_soon := v_level;
  if coalesce(v_pick->>'said' = 'true', false) then
    -- adviceLevel(lv, estimateOf(cs, advised)): a whole open, xp and gold; within NEAR_LEVEL_S of the next Level at that Level XP an hour
    v_e := v_gr -> (v_pick->>'hunt');
    if jsonb_typeof(v_e) = 'object' and public.hr_keep_going_int(v_e->'open') >= 0 and public.hr_keep_going_int(v_e->'xp') >= 0
       and public.hr_keep_going_int(v_e->'gold') >= 0 and public.hr_keep_going_int(v_e->'xp') > 0 and v_need - v_into > 0
       and (v_need - v_into) * 3600 <= public.hr_keep_going_int(v_e->'xp') * r.near_level_s then
      v_soon := v_level + 1;
    end if;
  end if;
  if v_soon <> v_level then
    v_levels := case when v_party then (select array_agg(case when (s->>'seat')::int = v_me then v_soon else (s->>'level')::int end order by (s->>'seat')::int)
                                           from jsonb_array_elements(v_seats) s)
                     else array[v_soon] end;
    v_pick := public.hr_road_pick(v_levels, v_pays);
  end if;
  return public.hr_road_next(p_hunt, v_pick, v_levels, v_pays);
end $fn$;

-- ── §3b GRANTS: owner-only, as 1186 left them ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_road_pick(integer[],jsonb)', 'public.hr_keep_going_ground(uuid,integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED ──
-- (a) the shape: the road has no party or solo_from column; the sized pick is gone; the new pick and the restated ground owner-only, the
--     ground's body calls no sized pick
-- (b) the pick off the Mill Cellar: a Level 5 is sent up the road to the Thicket, a Level 3 stays
-- (c) ONE KIND OF HUNT: a company of four at Level 5 reads the very pick of one hero at Level 5, by Level and by pay
do $chk$
declare v_sig text; v_r text; v_pays jsonb;
begin
  -- (a)
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_road_grounds' and column_name in ('party', 'solo_from')) then
    raise exception 'one-hunt-road §4(a): hr_road_grounds still has a party or solo_from column'; end if;
  if to_regprocedure('public.hr_road_pick(integer[],integer,jsonb)') is not null then
    raise exception 'one-hunt-road §4(a): the sized hr_road_pick is still here'; end if;
  if strpos((select prosrc from pg_proc where oid = 'public.hr_keep_going_ground(uuid,integer,text)'::regprocedure), 'v_size') > 0 then
    raise exception 'one-hunt-road §4(a): hr_keep_going_ground still reads a party size'; end if;
  foreach v_sig in array array['public.hr_road_pick(integer[],jsonb)', 'public.hr_keep_going_ground(uuid,integer,text)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_sig, 'execute') then
        raise exception 'one-hunt-road §4(a): % can run %', v_r, v_sig; end if;
    end loop;
  end loop;
  -- (b)
  if public.hr_road_pick(array[5], null)->>'hunt' is distinct from 'meadowbrook_thicket'
     or public.hr_road_next('mill_cellar', public.hr_road_pick(array[5], null), array[5], null) is distinct from 'meadowbrook_thicket'
     or public.hr_road_next('mill_cellar', public.hr_road_pick(array[3], null), array[3], null) is not null then
    raise exception 'one-hunt-road §4(b): the road''s pick off the Mill Cellar reads % / %', public.hr_road_pick(array[5], null),
      public.hr_road_next('mill_cellar', public.hr_road_pick(array[5], null), array[5], null); end if;
  -- (c)
  select jsonb_object_agg(g.hunt_id, 1000 - g.ord) into v_pays from public.hr_road_grounds g;
  if public.hr_road_pick(array[5, 5, 5, 5], null) is distinct from public.hr_road_pick(array[5], null)
     or public.hr_road_pick(array[5, 5, 5, 5], v_pays) is distinct from public.hr_road_pick(array[5], v_pays)
     or public.hr_road_pick(array[5, 5, 5, 5], v_pays)->>'said' is distinct from 'true' then
    raise exception 'one-hunt-road §4(c): a four reads % where one hero reads %', public.hr_road_pick(array[5, 5, 5, 5], v_pays),
      public.hr_road_pick(array[5], v_pays); end if;
end $chk$;
