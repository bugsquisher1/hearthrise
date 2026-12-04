-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1120-start-food.sql — THE STARTER BAR BUYS THE STORE FOOD OF THE HERO'S LEVEL
--   (lane/pace-20plus, game designer, 2026-12-03; docs/design/redesign/12-targets.md 22.8).
--
-- STATUS: supabase/migration-notes/1120-start-food.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1062-store-step.sql, whose hr_hunt_settings_view it splices.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- The bar a hero never touched bought Salted Shrimp (72 HP) at every Level. Every store food costs the same a point of health, so it is no
-- choice, only a cap on healing: MEASURED on the real settle, a Steady four past Level 20 earned 0.60 to 0.73 of a reference hour on it
-- and 0.71 to 1.07 on its Level's food, and a lone Careful hero netted more gold than a Steady one in 9 of 35 cells, 1 of 35 after.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_start_food(level)   internal: the weakest store food one bite of which heals 250 permille of a Level's bare health (src/data/start-kit.js
--                          START_FOOD_PM), else the strongest: the twin of src/core/store-food.js storeFoodAt (tests/start-food.mjs, every Level);
--                          plpgsql in the plan-cache shape (tests/settle-budget.mjs SB-3: every settle's bar view calls it)
--   hr_hunt_settings_view  one splice after the ⟦starter-bar⟧ block: its `d_food_store` slot names that food at the hero's Level. The engine places
--                          the same bar (conditions.js heroSlots), so the slot a player sees is the one the settle runs.
-- A stored bar is the player's and is untouched. No value moves here: a use is priced, clamped and journalled by hr_hunt_apply_member as before.
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- None new: no argument from a client, no grant, no table. The food is a row the store already sells everyone at the buyer's step.
-- EDGE: the hr-accrue that carries src/core/store-food.js. Either may land first: until both have, the bar shown and the bar run can name
-- different store foods on a hero that never touched its bar, at the same price a point of health.
-- REVERSIBLE: take the START-FOOD lines out of hr_hunt_settings_view and drop hr_start_food. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_max_hp(integer,integer)') is null or to_regprocedure('public.hr_level_of(uuid,integer)') is null
     or to_regclass('public.hr_hunt_basic_supplies') is null then
    raise exception 'PRECONDITION: hr_max_hp, hr_level_of and hr_hunt_basic_supplies must exist'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settings_view(uuid,integer)');
  -- (f97c9df8: 1125-drink-own-first.sql's splice of this file's own, a retry of the staged tail after it; its anchor below is still found)
  if v_md5 is null or v_md5 not in ('5922a5ff5d2ff8a651f9c73d648d0272', 'cf1360caad36867aad50097489e745f0', 'f97c9df84fc5752e1918987e7e6be736') then
    raise exception 'PIN: hr_hunt_settings_view is neither 1062-store-step.sql''s image nor this file''s own: md5 % - another file moved it; re-pin', v_md5; end if;
end $mig$;

-- ── §1 THE STORE FOOD OF A LEVEL (internal) ──────────────────────────────────
-- PLAN-CACHE shape (tools/gen-plan-cache.mjs plpgsqlBody): every settle's view of the bar calls it, and a SET-clause SQL function is
-- re-planned on every call on PostgreSQL 17 (tests/settle-budget.mjs SB-3); the SQL body is verbatim inside.
create or replace function public.hr_start_food(p_level int)
returns text language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
-- PLAN-CACHE (1120-start-food.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- START-FOOD (1120-start-food.sql; src/core/store-food.js storeFoodAt): a food that heals enough comes first, the weakest of those; else the strongest
  select b.basic_id
    from public.hr_hunt_basic_supplies b
    cross join (select public.hr_max_hp(p_level, 0)::bigint * 250 as need offset 0) h
   where b.kind = 'heal'
   order by (b.heals::bigint * 1000 < h.need), case when b.heals::bigint * 1000 < h.need then -b.heals else b.heals end
   limit 1
  ) as hr_q(v) limit 1);
end
$fn$;
revoke execute on function public.hr_start_food(int) from public, anon, authenticated, service_role;

-- ── §2 THE SPLICE (marker START-FOOD) ────────────────────────────────────────
do $mig$
declare
  v_fn   constant text := 'public.hr_hunt_settings_view(uuid,integer)';
  v_find constant text := $a$    -- ⟦/starter-bar⟧
$a$;
  v_repl constant text := $b$    -- ⟦/starter-bar⟧
    -- START-FOOD (1120-start-food.sql): its store slot buys the food of the hero's Level (src/core/store-food.js startBarAt)
    select jsonb_agg(case when x.e->>'id' = 'd_food_store' then jsonb_set(x.e, '{action,id}', to_jsonb(f.food)) else x.e end order by x.n)
      into v_def
      from jsonb_array_elements(v_def) with ordinality x(e, n)
      cross join (select public.hr_start_food(greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1))) as food offset 0) f;
$b$;
  v_def  text := replace(pg_get_functiondef(v_fn::regprocedure), chr(13), '');
  v_n    int;
begin
  if strpos(v_def, v_repl) > 0 then return; end if;   -- a second apply
  v_n := (length(v_def) - length(replace(v_def, v_find, ''))) / length(v_find);
  if v_n <> 1 then raise exception 'START-FOOD splice: hr_hunt_settings_view holds its anchor % times, want 1', v_n; end if;
  execute replace(v_def, v_find, v_repl);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-00005707f001';
  v_lv  int;
  v_bar jsonb;
  v_def jsonb;
begin
  -- (a) the grant: no client role runs it
  if has_function_privilege('anon', 'public.hr_start_food(integer)', 'execute') or has_function_privilege('authenticated', 'public.hr_start_food(integer)', 'execute')
     or has_function_privilege('service_role', 'public.hr_start_food(integer)', 'execute') then raise exception 'VERIFY(a): a client role executes hr_start_food'; end if;
  if (select l.lanname from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = 'public.hr_start_food(integer)'::regprocedure) <> 'plpgsql' then
    raise exception 'VERIFY(a): hr_start_food is not plpgsql (a SQL copy is re-planned per call on PostgreSQL 17)'; end if;
  -- (b) the rule, on the store's own rows at every Level to 400: it heals the share and nothing weaker does, or it is the strongest there is
  for v_lv in 1..400 loop
    if not exists (select 1 from public.hr_hunt_basic_supplies b where b.kind = 'heal' and b.basic_id = public.hr_start_food(v_lv)
                    and ((b.heals::bigint * 1000 >= public.hr_max_hp(v_lv, 0)::bigint * 250
                          and not exists (select 1 from public.hr_hunt_basic_supplies w where w.kind = 'heal' and w.heals < b.heals and w.heals::bigint * 1000 >= public.hr_max_hp(v_lv, 0)::bigint * 250))
                         or (b.heals::bigint * 1000 < public.hr_max_hp(v_lv, 0)::bigint * 250
                             and not exists (select 1 from public.hr_hunt_basic_supplies s where s.kind = 'heal' and s.heals > b.heals)))) then
      raise exception 'VERIFY(b): Level % buys %', v_lv, public.hr_start_food(v_lv); end if;
  end loop;
  -- (c) a hero made by the real verb, its bar never touched, then at Level 45: the slot shown is the rule's at both, the other two slots unmoved
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  insert into auth.users (id) values (v_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (v_u, 'start-food §4 probe') on conflict (user_id) do nothing;
  if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the probe hero was refused'; end if;
  for v_lv in select unnest(array[1, 45]) loop
    if v_lv > 1 then update public.player_state set level_xp = public.hr_char_xp_for_level(v_lv) where user_id = v_u and slot = 0; end if;
    v_bar := public.hr_hunt_settings_view(v_u, 0)->'slots';
    select e into v_def from jsonb_array_elements(v_bar) e where e->>'id' = 'd_food_store';
    if public.hr_level_of(v_u, 0) is distinct from v_lv or v_def->'action'->>'id' is distinct from public.hr_start_food(v_lv) then
      raise exception 'VERIFY(c): a Level % hero''s untouched bar buys %, want %', v_lv, v_def->'action'->>'id', public.hr_start_food(v_lv); end if;
    if not exists (select 1 from jsonb_array_elements(v_bar) e where e->>'id' = 'd_food' and e->'action'->>'id' = 'cooked_shrimp')
       or not exists (select 1 from jsonb_array_elements(v_bar) e where e->>'id' = 'd_drink' and e->'action'->>'id' = 'thin_turnip_juice') then
      raise exception 'VERIFY(c): the starter bar''s own food or drink moved: %', v_bar; end if;
  end loop;
  -- (d) a stored bar is the player's: it keeps the food it names
  insert into public.player_action_sets (user_id, slot, preset, name, slots)
    values (v_u, 0, public.hr_hunt_active_set(v_u, 0), 'Probe', '[{"id": "mine", "action": {"type": "consume", "id": "salted_shrimp"}, "conditions": [], "join": "and"}]'::jsonb)
    on conflict (user_id, slot, preset) do update set slots = excluded.slots;
  if exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->>'id' = 'd_food_store')
     or not exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->'action'->>'id' = 'salted_shrimp') then
    raise exception 'VERIFY(d): a stored bar was moved'; end if;
  raise exception 'START-FOOD-PROBE-ROLLBACK' using errcode = 'P0001';
exception when raise_exception then
  if sqlerrm <> 'START-FOOD-PROBE-ROLLBACK' then raise; end if;
end $chk$;
