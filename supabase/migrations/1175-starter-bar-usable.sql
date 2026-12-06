-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1175-starter-bar-usable.sql — A FRESH HERO'S BAR NAMES NOTHING IT CANNOT USE: THE TURNIP JUICE SLOT LEAVES THE START BAR
--   (lane/teach-first-hunt, game designer, 2026-12-06; Tyler's playtest note "Why is Turnip juice a default on the bar if it can't be used yet?";
--   CONFLICTS.md 2026-12-06, the designer's ruling).
--
-- STATUS: supabase/migration-notes/1175-starter-bar-usable.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, after 1125-drink-own-first.sql whose
--   ⟦starter-bar⟧ literal it splices back to three slots. Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check.
--
-- ── THE RULING ───────────────────────────────────────────────────────────────
-- 1125 put `d_drink_own` (Turnip Juice) on every untouched bar, and a fresh hero holds none, so the slot sat struck on every new bar.
-- Ruled: the start bar names only what the hero holds or the store sells (its kit's Cooked Shrimp, the Level's store food, the store's Thin
-- Turnip Juice). The own juice gets on the bar the first time the hero carries it, through the juice_slot coach card (hunt-tutorial.js),
-- and the bar the player saves then drinks it before the store's (a stored bar is the player's, unmoved here). The engine places the same
-- bar (src/data/start-kit.js START_BAR, conditions.js placeBar), so what the player sees is what the settle runs, viewed or closed.
--   hr_hunt_settings_view  ONE splice of its ⟦starter-bar⟧ literal (the anchor is found exactly once, so a later restatement of the rest
--                          of the body does not move it).
-- No value moves: no grant, table, verb, price or clamp. Not a money surface.
-- EXPLOIT SURFACE: none (a display default; every own use is still re-proved against hunt_bag by hr_hunt_apply_member).
-- EDGE: the hr-accrue that carries src/data/start-kit.js (the edge bundle moves). Until both land, an untouched bar shown and run differ by
--   the juice slot, which only ever struck (no stock) and fell through to the store's drink: no outcome moves.
-- REVERSIBLE: the find and the replace below swapped.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICE (marker STARTER-BAR-USABLE) ────────────────────────────────
do $mig$
declare
  v_fn   constant text := 'public.hr_hunt_settings_view(uuid,integer)';
  v_find constant text := $a${"id": "d_drink_own", "action": {"type": "consume", "id": "turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}, $a$;
  v_def  text;
  v_n    int;
begin
  if to_regprocedure(v_fn) is null then raise exception 'PRECONDITION: hr_hunt_settings_view is missing'; end if;
  v_def := replace(pg_get_functiondef(v_fn::regprocedure), chr(13), '');
  v_n := (length(v_def) - length(replace(v_def, v_find, ''))) / length(v_find);
  if v_n = 0 then return; end if;   -- a second apply
  if v_n <> 1 then raise exception 'STARTER-BAR-USABLE splice: hr_hunt_settings_view holds the juice slot % times, want 1', v_n; end if;
  execute replace(v_def, v_find, '');
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- A hero made by the real verb, its bar never touched: (a) the bar shown is its kit's Cooked Shrimp, the Level's store food and the store's
-- Thin Turnip Juice, at Level 1 and Level 45; (b) every consume it names is the kit's (Cooked Shrimp) or sold by the store (nothing it cannot use);
-- (c) a stored bar naming the juice is the player's: shown as stored.
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000011750001';
  v_lv  int;
  v_bar jsonb;
  v_ids text;
begin
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  insert into auth.users (id) values (v_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (v_u, 'starter-bar-usable §4 probe') on conflict (user_id) do nothing;
  if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY(a): CONTROL: the probe hero was refused'; end if;
  for v_lv in select unnest(array[1, 45]) loop
    if v_lv > 1 then update public.player_state set level_xp = public.hr_char_xp_for_level(v_lv) where user_id = v_u and slot = 0; end if;
    v_bar := public.hr_hunt_settings_view(v_u, 0)->'slots';
    -- (a)
    select string_agg(e->>'id' || '=' || (e->'action'->>'id'), ',' order by n) into v_ids
      from jsonb_array_elements(v_bar) with ordinality x(e, n) where e->>'id' like 'd\_food%' or e->>'id' like 'd\_drink%';
    if v_ids is distinct from 'd_food=cooked_shrimp,d_food_store=' || public.hr_start_food(v_lv) || ',d_drink=thin_turnip_juice' then
      raise exception 'VERIFY(a): a Level % hero''s untouched bar is %', v_lv, v_ids; end if;
    -- (b)
    if exists (select 1 from jsonb_array_elements(v_bar) e
                where e->'action'->>'type' = 'consume'
                  and e->'action'->>'id' not in ('cooked_shrimp', 'thin_turnip_juice', public.hr_start_food(v_lv))) then
      raise exception 'VERIFY(b): a fresh Level % bar names a supply the hero neither holds nor buys: %', v_lv, v_bar; end if;
  end loop;
  -- (c)
  insert into public.player_action_sets (user_id, slot, preset, name, slots)
    values (v_u, 0, public.hr_hunt_active_set(v_u, 0), 'Probe', '[{"id": "mine", "action": {"type": "consume", "id": "turnip_juice"}, "conditions": [], "join": "and"}]'::jsonb)
    on conflict (user_id, slot, preset) do update set slots = excluded.slots;
  if not exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->'action'->>'id' = 'turnip_juice') then
    raise exception 'VERIFY(c): a stored bar naming the juice was moved'; end if;
  raise exception 'STARTER-BAR-USABLE-PROBE-ROLLBACK' using errcode = 'P0001';
exception when raise_exception then
  if sqlerrm <> 'STARTER-BAR-USABLE-PROBE-ROLLBACK' then raise; end if;
end $chk$;
