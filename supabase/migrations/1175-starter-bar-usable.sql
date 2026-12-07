-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1175-starter-bar-usable.sql — A FRESH HERO'S BAR SHOWS NOTHING IT CANNOT USE: THE STARTER TURNIP JUICE SLOT STANDS
--   ONLY WHILE THE ACCOUNT HOLDS TURNIP JUICE (lane/teach-first-hunt, game designer, 2026-12-06; Tyler's playtest note "Why is Turnip juice a
--   default on the bar if it can't be used yet?"; CONFLICTS.md 2026-12-06, the designer's ruling).
--
-- STATUS: supabase/migration-notes/1175-starter-bar-usable.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base. Applied as ONE transaction by the apply tool;
--   never begin/commit here. Ends with its §4 self-check.
--
-- ── THE RULING ───────────────────────────────────────────────────────────────
-- 1125 put `d_drink_own` (Turnip Juice) on every untouched bar. A fresh hero holds none, so the slot sat struck on every new bar. The slot
-- earns its place the moment there is juice to drink (QA pass 14 and 15: 20,878 juice in Storage while the store sold Thin Turnip Juice;
-- 1127/1132 draw the juice from Storage BECAUSE the shown bar names it). Ruled: the slot stands while the account holds Turnip Juice
-- anywhere (the hero's bag, the open hunt's bag, Storage); with none, the view shows that place EMPTY (a JSON null, an empty tablet the
-- player may fill). The place is kept, not removed, so every slot keeps the number the engine and its events name (the engine still runs
-- START_BAR's four, where an own slot with no stock falls through to the store's drink: conditions.js placeBar, action-rules.js).
--   hr_hunt_settings_view  ONE splice (marker STARTER-BAR-USABLE) after its default placement, before the display fields.
-- No value moves: no grant, table, verb, price or clamp. Not a money surface. The Storage draw (1127/1132) reads this view, so with no juice
-- held it draws none, as it drew none before (there was none to draw).
-- EXPLOIT SURFACE: none (a display of the server's own holdings; every own use is still re-proved against hunt_bag by hr_hunt_apply_member).
-- EDGE: none (the engine is unchanged).
-- REVERSIBLE: drop the spliced block.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE SPLICE (marker STARTER-BAR-USABLE) ────────────────────────────────
do $mig$
declare
  v_fn   constant text := 'public.hr_hunt_settings_view(uuid,integer)';
  v_find constant text := $a$  end loop;
  -- The display fields, THE SERVER'S STRUCK STATE$a$;
  v_repl constant text := $b$  end loop;
  -- STARTER-BAR-USABLE (1175-starter-bar-usable.sql): the starter's own Turnip Juice place shows empty while the account holds no Turnip Juice
  -- (the bag, the open hunt's bag, Storage), so a fresh bar shows nothing it cannot use; its place is kept, so every slot keeps its number
  if not exists (select 1 from public.player_inventory sbu_i where sbu_i.user_id = p_user and sbu_i.slot = p_slot and sbu_i.item_id = 'turnip_juice' and sbu_i.qty > 0)
     and not exists (select 1 from public.account_bank sbu_b where sbu_b.user_id = p_user and sbu_b.item_id = 'turnip_juice' and sbu_b.qty > 0)
     and not exists (select 1 from public.hunt_bag hb join public.hunt_sessions hs on hs.id = hb.session_id
                      where hs.user_id = p_user and hs.slot = p_slot and hs.ended_at is null and hb.item_id = 'turnip_juice' and hb.qty_loaded > 0) then
    v_list := (select coalesce(jsonb_agg(case when x.e->>'id' = 'd_drink_own' then 'null'::jsonb else x.e end order by x.n), '[]'::jsonb)
                 from jsonb_array_elements(v_list) with ordinality x(e, n));
  end if;
  -- The display fields, THE SERVER'S STRUCK STATE$b$;
  v_def  text;
  v_n    int;
begin
  if to_regprocedure(v_fn) is null then raise exception 'PRECONDITION: hr_hunt_settings_view is missing'; end if;
  v_def := replace(pg_get_functiondef(v_fn::regprocedure), chr(13), '');
  if strpos(v_def, 'STARTER-BAR-USABLE') > 0 then return; end if;   -- a second apply
  v_n := (length(v_def) - length(replace(v_def, v_find, ''))) / length(v_find);
  if v_n <> 1 then raise exception 'STARTER-BAR-USABLE splice: hr_hunt_settings_view holds its anchor % times, want 1', v_n; end if;
  execute replace(v_def, v_find, v_repl);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- A hero made by the real verb, its bar never touched: (a) with no juice held the bar shows the kit's Cooked Shrimp, the Level's store food and
-- the store's Thin Turnip Juice, and the juice's place is empty with the store drink still on the number the engine gives it; (b) every
-- consume it shows is the kit's or the store's (nothing it cannot use); (c) juice in Storage brings the slot back (the Storage draw reads it);
-- (d) a stored bar is the player's and is shown as stored.
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000011750001';
  v_bar jsonb;
  v_ids text;
  v_at  int;
begin
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  insert into auth.users (id) values (v_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (v_u, 'starter-bar-usable §4 probe') on conflict (user_id) do nothing;
  if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY(a): CONTROL: the probe hero was refused'; end if;
  delete from public.player_inventory where user_id = v_u and item_id = 'turnip_juice';
  delete from public.account_bank where user_id = v_u and item_id = 'turnip_juice';
  v_bar := public.hr_hunt_settings_view(v_u, 0)->'slots';
  -- (a)
  select string_agg(e->>'id' || '=' || (e->'action'->>'id'), ',' order by n) into v_ids
    from jsonb_array_elements(v_bar) with ordinality x(e, n) where jsonb_typeof(e) = 'object' and (e->>'id' like 'd\_food%' or e->>'id' like 'd\_drink%');
  if v_ids is distinct from 'd_food=cooked_shrimp,d_food_store=' || public.hr_start_food(1) || ',d_drink=thin_turnip_juice' then
    raise exception 'VERIFY(a): a fresh hero''s untouched bar is %', v_ids; end if;
  select n - 1 into v_at from jsonb_array_elements(v_bar) with ordinality x(e, n) where e->>'id' = 'd_drink';
  if v_at is null or jsonb_typeof(v_bar->(v_at - 1)) <> 'null' then raise exception 'VERIFY(a): the juice''s place is not kept empty before the store drink: %', v_bar; end if;
  -- (b)
  if exists (select 1 from jsonb_array_elements(v_bar) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'consume'
               and e->'action'->>'id' not in ('cooked_shrimp', 'thin_turnip_juice', public.hr_start_food(1))) then
    raise exception 'VERIFY(b): a fresh bar shows a supply the hero neither holds nor buys: %', v_bar; end if;
  -- (c)
  insert into public.account_bank (user_id, item_id, qty) values (v_u, 'turnip_juice', 20) on conflict (user_id, item_id) do update set qty = excluded.qty;
  if not exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->>'id' = 'd_drink_own') then
    raise exception 'VERIFY(c): juice in Storage does not bring the own drink slot back'; end if;
  -- (d)
  insert into public.player_action_sets (user_id, slot, preset, name, slots)
    values (v_u, 0, public.hr_hunt_active_set(v_u, 0), 'Probe', '[{"id": "mine", "action": {"type": "consume", "id": "carrot_juice"}, "conditions": [], "join": "and"}]'::jsonb)
    on conflict (user_id, slot, preset) do update set slots = excluded.slots;
  if not exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->'action'->>'id' = 'carrot_juice') then
    raise exception 'VERIFY(d): a stored bar was moved'; end if;
  raise exception 'STARTER-BAR-USABLE-PROBE-ROLLBACK' using errcode = 'P0001';
exception when raise_exception then
  if sqlerrm <> 'STARTER-BAR-USABLE-PROBE-ROLLBACK' then raise; end if;
end $chk$;
