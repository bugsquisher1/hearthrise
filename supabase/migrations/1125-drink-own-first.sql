-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1125-drink-own-first.sql — THE STARTER BAR DRINKS THE ACCOUNT'S OWN TURNIP JUICE BEFORE IT BUYS THE STORE'S
--   (lane/qa14-server, backend-architect, 2026-12-04; QA pass 14; the plan lane/qa14-trades left in CONFLICTS.md 2026-12-04 (3)).
--
-- STATUS: supabase/migration-notes/1125-drink-own-first.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1120-start-food.sql, whose hr_hunt_settings_view it splices (PINNED in
--   §0). 1062-store-step.sql and 1120-start-food.sql accept this file's image on a retry of the staged tail (both amended in place, STAGED).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE BUG (QA pass 14) ─────────────────────────────────────────────────────
-- 2,044 Pressed Turnip Juice was made and never drunk. A bar the hero never touched (src/data/start-kit.js START_BAR) eats its own Cooked
-- Shrimp before it buys the store's food, but its only drink slot named the store's Thin Turnip Juice: the hunt bought Thin Turnip Juice
-- while the juice sat in Storage, Before you go said "put it on the bar" for juice in the bag, and the drink line never offered Withdraw
-- for juice in Storage, where the food line did (src/shell/hunt-go.js supplyWords offers it for any slot that names an own item).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- The starter bar gains `d_drink_own` (Turnip Juice, under 30% mana) BEFORE `d_drink` (the store's Thin Turnip Juice): own stock first,
-- the store as the fallback, the food rule for drink. The engine places the same bar (conditions.js heroSlots: START_BAR through
-- store-food.js startBarAt), so the slot the player sees is the slot the settle runs, viewed or closed. A crafted drink comes only from
-- the hero's own hunt bag (action-rules.js resolveLine: none left strikes the slot and the next one fires), a hunt packs the whole bag
-- (hr_hunt_saved_bag), Before you go offers Withdraw for juice Storage holds (one hr_bank_move), and Carry on tops a hunted juice line up
-- from Storage (1051 hr_carry_on_plan_of): every door is the food's, unchanged. A stored bar is the player's and is untouched.
--   hr_hunt_settings_view  ONE splice (marker DRINK-OWN-FIRST): its ⟦starter-bar⟧ literal becomes START_BAR's four slots
--                          (tests/hunt-core/conditions.mjs sql-rows reads the chain end's literal against src/data/start-kit.js).
-- No value moves here: an own use spends the hero's own stock (supply_own, journalled by hr_hunt_apply_member as before); a store use is
-- priced, clamped and journalled as before. No grant, table, client verb, price or clamp.
--
-- ── EXPLOIT SURFACE ─────────────────────────────────────────────────────────
-- None new. The juice is the hero's own item, spent only from its own hunt bag under the settle's locks; the server re-proves every own
-- use against hunt_bag (hr_hunt_apply_member), so no client value reaches it.
-- EDGE: the hr-accrue that carries src/data/start-kit.js (the edge bundle moves). Either may land first: until both have, the bar shown
--   and the bar run differ on a hero that never touched its bar (one drinks its own juice, the other buys the store's).
-- REVERSIBLE: put 1120's literal back (the find and the replace below swapped); md5 cf1360caad36867aad50097489e745f0. No begin/commit.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_start_food(integer)') is null then
    raise exception 'PRECONDITION: 1120-start-food.sql first (its hr_hunt_settings_view is the image this file splices)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settings_view(uuid,integer)');
  if v_md5 is null or v_md5 not in ('cf1360caad36867aad50097489e745f0', 'f97c9df84fc5752e1918987e7e6be736') then
    raise exception 'PIN: hr_hunt_settings_view is neither 1120-start-food.sql''s image nor this file''s own: md5 % - another file moved it; re-pin', v_md5; end if;
end $mig$;

-- ── §1 THE SPLICE (marker DRINK-OWN-FIRST) ───────────────────────────────────
do $mig$
declare
  v_fn   constant text := 'public.hr_hunt_settings_view(uuid,integer)';
  v_find constant text := $a$    -- ⟦starter-bar⟧
    v_def := v_def || '[{"id": "d_food", "action": {"type": "consume", "id": "cooked_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_food_store", "action": {"type": "consume", "id": "salted_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_drink", "action": {"type": "consume", "id": "thin_turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}]'::jsonb;
    -- ⟦/starter-bar⟧
$a$;
  v_repl constant text := $b$    -- DRINK-OWN-FIRST (1125-drink-own-first.sql): its own Turnip Juice before the store's, as its own Cooked Shrimp before the store's food
    -- ⟦starter-bar⟧
    v_def := v_def || '[{"id": "d_food", "action": {"type": "consume", "id": "cooked_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_food_store", "action": {"type": "consume", "id": "salted_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_drink_own", "action": {"type": "consume", "id": "turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}, {"id": "d_drink", "action": {"type": "consume", "id": "thin_turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}]'::jsonb;
    -- ⟦/starter-bar⟧
$b$;
  v_def  text := replace(pg_get_functiondef(v_fn::regprocedure), chr(13), '');
  v_n    int;
begin
  if strpos(v_def, v_repl) > 0 then return; end if;   -- a second apply
  v_n := (length(v_def) - length(replace(v_def, v_find, ''))) / length(v_find);
  if v_n <> 1 then raise exception 'DRINK-OWN-FIRST splice: hr_hunt_settings_view holds its anchor % times, want 1', v_n; end if;
  execute replace(v_def, v_find, v_repl);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- A hero made by the real verb, its bar never touched: (a) the bar shown holds its own Turnip Juice, then the store's Thin Turnip Juice,
-- after both foods, each under 30% mana, at Level 1 and Level 45 (the store food still the Level's); (b) a hero holding pressed juice in
-- Storage reads the same slot, its `count` the bag's (none), so the client's drink line names Storage and offers Withdraw; (c) a stored
-- bar is the player's: no default slot is placed beside it; (d) the landed body is this file's pinned image.
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000011250001';
  v_lv  int;
  v_bar jsonb;
  v_ids text;
begin
  perform set_config('request.jwt.claim.sub', v_u::text, true);
  insert into auth.users (id) values (v_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (v_u, 'drink-own-first §4 probe') on conflict (user_id) do nothing;
  if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'VERIFY(a): CONTROL: the probe hero was refused'; end if;
  -- (a)
  for v_lv in select unnest(array[1, 45]) loop
    if v_lv > 1 then update public.player_state set level_xp = public.hr_char_xp_for_level(v_lv) where user_id = v_u and slot = 0; end if;
    v_bar := public.hr_hunt_settings_view(v_u, 0)->'slots';
    select string_agg(e->>'id' || '=' || (e->'action'->>'id'), ',' order by n) into v_ids
      from jsonb_array_elements(v_bar) with ordinality x(e, n) where e->>'id' in ('d_food', 'd_food_store', 'd_drink_own', 'd_drink');
    if v_ids is distinct from 'd_food=cooked_shrimp,d_food_store=' || public.hr_start_food(v_lv) || ',d_drink_own=turnip_juice,d_drink=thin_turnip_juice' then
      raise exception 'VERIFY(a): a Level % hero''s untouched bar is %', v_lv, v_ids; end if;
    if exists (select 1 from jsonb_array_elements(v_bar) e where e->>'id' in ('d_drink_own', 'd_drink')
                 and e->'conditions' is distinct from '[{"metric": "self_mana_pct", "op": "lt", "value": 30}]'::jsonb) then
      raise exception 'VERIFY(a): a starter drink slot drinks on another condition: %', v_bar; end if;
  end loop;
  -- (b) the juice in Storage: the slot is shown, counting the bag's (none)
  insert into public.account_bank (user_id, item_id, qty) values (v_u, 'turnip_juice', 2044)
    on conflict (user_id, item_id) do update set qty = excluded.qty;
  select e into v_bar from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->>'id' = 'd_drink_own';
  if v_bar is null or coalesce((v_bar->>'count')::int, 0) <> 0 then raise exception 'VERIFY(b): the own drink slot with juice only in Storage reads %', v_bar; end if;
  -- (c)
  insert into public.player_action_sets (user_id, slot, preset, name, slots)
    values (v_u, 0, public.hr_hunt_active_set(v_u, 0), 'Probe', '[{"id": "mine", "action": {"type": "consume", "id": "carrot_juice"}, "conditions": [], "join": "and"}]'::jsonb)
    on conflict (user_id, slot, preset) do update set slots = excluded.slots;
  if exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->>'id' like 'd\_drink%' or e->>'id' like 'd\_food%')
     or not exists (select 1 from jsonb_array_elements(public.hr_hunt_settings_view(v_u, 0)->'slots') e where e->'action'->>'id' = 'carrot_juice') then
    raise exception 'VERIFY(c): a stored bar was moved'; end if;
  -- (d)
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure) is distinct from 'f97c9df84fc5752e1918987e7e6be736' then
    raise exception 'VERIFY(d): hr_hunt_settings_view is not this file''s image (md5 %): re-pin §0 and the two files that accept it',
      (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure); end if;
  raise exception 'DRINK-OWN-FIRST-PROBE-ROLLBACK' using errcode = 'P0001';
exception when raise_exception then
  if sqlerrm <> 'DRINK-OWN-FIRST-PROBE-ROLLBACK' then raise; end if;
end $chk$;
