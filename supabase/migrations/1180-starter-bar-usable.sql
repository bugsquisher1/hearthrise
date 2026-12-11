-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1180-starter-bar-usable.sql — A FRESH HERO'S BAR SHOWS NOTHING IT CANNOT USE: THE STARTER TURNIP JUICE SLOT STANDS
--   ONLY WHILE THE ACCOUNT HOLDS TURNIP JUICE (lane/teach-first-hunt, game designer, 2026-12-06; Tyler's playtest note "Why is Turnip juice a
--   default on the bar if it can't be used yet?"; CONFLICTS.md 2026-12-06, the designer's ruling).
--
-- STATUS: supabase/migration-notes/1180-starter-bar-usable.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Written as 1175; renumbered by lane/release-batch-1206 to run after
--   1179-saved-bar-untouched.sql, which splices the same view first (pinned on 1125-drink-own-first.sql's image). This file RESTATES the view
--   whole over 1179's image (PINNED in §0): the view's anchored chain since its last restatement (2027-03-08-rune-ladder-slots.sql) was
--   already two deep, so a third splice is refused (tests/patch-chain-guard.mjs PATCH-1); the body below is the chain's end, read off the
--   replay, so the function runs byte for byte what the splice produced (§4 asserts the post image).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE RULING ───────────────────────────────────────────────────────────────
-- 1125 put `d_drink_own` (Turnip Juice) on every untouched bar. A fresh hero holds none, so the slot sat struck on every new bar. The slot
-- earns its place the moment there is juice to drink (QA pass 14 and 15: 20,878 juice in Storage while the store sold Thin Turnip Juice;
-- 1127/1132 draw the juice from Storage BECAUSE the shown bar names it). Ruled: the slot stands while the account holds Turnip Juice
-- anywhere (the hero's bag, the open hunt's bag, Storage); with none, the view shows that place EMPTY (a JSON null, an empty tablet the
-- player may fill). The place is kept, not removed, so every slot keeps the number the engine and its events name (the engine still runs
-- START_BAR's four, where an own slot with no stock falls through to the store's drink: conditions.js placeBar, action-rules.js).
--   hr_hunt_settings_view  RESTATED WHOLE: 1179's image plus one block (marker STARTER-BAR-USABLE) after its default placement, before the
--                          display fields. Same signature, same owner-only grants (no client role, no engine role).
-- No value moves: no grant, table, verb, price or clamp. Not a money surface. The Storage draw (1127/1132) reads this view, so with no juice
-- held it draws none, as it drew none before (there was none to draw).
-- EXPLOIT SURFACE: none (a display of the server's own holdings; every own use is still re-proved against hunt_bag by hr_hunt_apply_member).
-- EDGE: none (the engine is unchanged).
-- REVERSIBLE: restate the view from 1179-saved-bar-untouched.sql's image (md5 d359af77), i.e. this body without the STARTER-BAR-USABLE block.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN: hr_hunt_settings_view is 1179's image, or this file's own (a second apply) ───────────────────────────
do $mig$
declare v_md5 text;
begin
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settings_view(uuid,integer)');
  if v_md5 is null or v_md5 not in ('d359af77df1b641b85bf6f5a07e4869c', '210fd297a556f6d03ee7ec70f7b1c59b') then
    raise exception 'PIN: hr_hunt_settings_view is neither 1179-saved-bar-untouched.sql''s image nor this file''s own: md5 % - another file moved it; re-derive this restatement', v_md5;
  end if;
end $mig$;

-- ── §1 THE VIEW, RESTATED WHOLE (marker STARTER-BAR-USABLE) ──────────────────
create or replace function public.hr_hunt_settings_view(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public', 'pg_catalog'
as $function$
declare
  s       public.hunt_sessions%rowtype;
  a       public.player_action_sets%rowtype;
  i       public.hunt_instances%rowtype;
  v_shape public.hr_hunt_world_shape%rowtype;
  v_preset int;
  v_opt   jsonb;
  v_wj    jsonb;
  v_uf    jsonb;
  v_me    jsonb;
  v_unit  jsonb := '{}'::jsonb;
  v_role  text;
  v_disc  text;
  v_list  jsonb := '[]'::jsonb;
  v_def   jsonb;
  v_d     jsonb;
  v_pos   int;
  v_slots jsonb := '[]'::jsonb;
  v_e     jsonb;
  v_presets jsonb;
  v_eff   jsonb := '{}'::jsonb;
  v_o     record;
  v_val   jsonb;
  v_ab    public.hr_hunt_abilities%rowtype;
  v_n     bigint;
  v_own   boolean;
  v_on    boolean;
  v_rune  text;
  v_store text;    -- THE RUNE LADDER (2027-03-08-rune-ladder-slots.sql): the state of the store rune the slot names
  v_can   boolean;
  v_rs    jsonb;   -- RUNE-SUPPLY (2027-03-24-rune-supply.sql): the slot's rune supply (hr_hunt_rune_supply)
  v_rdef  jsonb;   -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): the engine's pick for an option the hero never set
  v_party text[];
begin
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null
   order by h.entered_at desc limit 1;
  -- SPELL-ROLES (2027-01-13-spell-roles.sql): the abilities the bar may hold are the worn set's ROLE KEY's discipline
  -- (hr_hunt_weapon_roles.discipline over hr_hunt_weapon_of: the weapon and the shield beside it), never the role's;
  -- the role default slots are kept to that discipline (as the engine's heroSlots keeps them); `discipline` is projected.
  -- DENSITY-HOME (2026-11-17-hunt-density-home.sql): no `density` key; the pick per ground is the hunt_density section.
  -- SETS-MODEL (2026-11-15-preset-names.sql): out of a hunt the bar is the hero's CURRENT setup's, not set 0.
  v_preset := coalesce(s.preset, public.hr_hunt_active_set(p_user, p_slot));
  select * into a from public.player_action_sets x where x.user_id = p_user and x.slot = p_slot and x.preset = v_preset;
  v_opt := coalesce(a.options, '{}'::jsonb);
  -- The hunting hero's unit: its role and the settings the engine runs it on.
  if s.id is not null and s.unit_id is not null then
    select * into i from public.hunt_instances where id = s.instance_id;
    select * into v_shape from public.hr_hunt_world_shape where id;
    begin
      v_wj := i.world::jsonb;
    exception when others then
      v_wj := null;
    end;
    if v_wj is not null and jsonb_typeof(v_wj) = 'object' and v_shape.id and jsonb_typeof(v_wj->'u') = 'array'
       and (v_wj->>'v') = v_shape.version::text and (v_wj->>'s') = v_shape.shape::text then
      v_uf := v_shape.fields->'unit';
      select e into v_me from jsonb_array_elements(v_wj->'u') e
       where e->>((v_uf->>'side')::int) = 'hero' and (e->>((v_uf->>'id')::int))::int = s.unit_id limit 1;
      if v_me is not null then
        v_role := v_me->>((v_uf->>'role')::int);
        v_unit := jsonb_build_object('distance', v_me->((v_uf->>'dist')::int), 'chase', v_me->((v_uf->>'chase')::int),
                                     'target_mode', v_me->((v_uf->>'tmode')::int), 'stance', v_me->((v_uf->>'stance')::int));
      end if;
    end if;
  end if;
  -- Not hunting: the role the worn weapon gives (a staff's pick kept when it allows it).
  if v_role is null or v_role = '' then
    select case when v_opt->>'role' = any (w.roles) then v_opt->>'role' else w.roles[1] end into v_role
      from public.hr_hunt_weapon_roles w where w.weapon_type = public.hr_hunt_weapon_of(p_user, p_slot);
  end if;
  -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): an option still unset reads what the ENGINE would play (hunt-spawn.js
  -- heroSetup over roles.js defaultSettings: the role's default for this party, hr_hunt_role_default) and the gold to keep
  -- the store bill keeps (gold_floor_default), so the bar is set in town and the browser never keeps its own copy. The
  -- party: in a hunt its instance's open seats; in town the hero's party's seats; else the hero alone.
  v_party := case when s.id is not null
                  then array(select public.hr_hunt_role_of(h.user_id, h.slot) from public.hunt_sessions h
                              where h.instance_id = s.instance_id and h.ended_at is null order by h.user_id, h.slot)
                  else array(select public.hr_hunt_role_of(m.user_id, m.slot) from public.hunt_party_members m
                              where m.party_id = public.hr_hunt_party_of(p_user, p_slot) order by m.seat) end;
  v_rdef := coalesce(public.hr_hunt_role_default(v_role, v_party), '{}'::jsonb)
            || jsonb_build_object('gold_floor', public.hr_hunt_limit('gold_floor_default'));
  for v_o in select o.opt, o.dflt from public.hr_hunt_set_options o order by o.opt loop
    v_val := coalesce(nullif(v_opt->v_o.opt, 'null'::jsonb), v_unit->v_o.opt, v_o.dflt, v_rdef->v_o.opt);
    v_eff := v_eff || jsonb_build_object(v_o.opt, v_val);
  end loop;
  select w.discipline into v_disc from public.hr_hunt_weapon_roles w where w.weapon_type = public.hr_hunt_weapon_of(p_user, p_slot);
  -- THE BAR: the stored slots (an invalid row reads as an empty tablet), then the defaults.
  for v_e in select value from jsonb_array_elements(case when jsonb_typeof(a.slots) = 'array' then a.slots else '[]'::jsonb end) loop
    v_d := public.hr_hunt_slot_check(v_e);
    v_list := v_list || jsonb_build_array(case when (v_d->>'ok')::boolean then v_d->'slot' else 'null'::jsonb end);
  end loop;
  v_def := '[]'::jsonb;
  -- SAVED-BAR-UNTOUCHED (1179-saved-bar-untouched.sql): the role's moves stand only on a bar whose ability lane holds no
  -- valid slot of ANY discipline, as the engine places them (conditions.js placeBar). Placed whenever a bar held no move of the
  -- worn discipline, they came back in the first empty slot when a player swapped the last one for another weapon's spell.
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object' and e->'action'->>'type' = 'ability') then
    select coalesce(jsonb_agg(r.slot order by r.ord), '[]'::jsonb) into v_def from public.hr_hunt_role_rules r
     where r.role = v_role
       and exists (select 1 from public.hr_hunt_abilities ab where ab.ability_id = r.slot->'action'->>'id' and v_disc = any (ab.disciplines));
  end if;
  -- STORE-BY-SLOT (2026-11-04): NO default food or drink (Tyler 2026-10-21: the game never picks a
  -- supply). A NEW hero, whose stored bar holds nothing at all, gets the start kit's bar
  -- (src/data/start-kit.js START_BAR, pinned by tests/hunt-core/conditions.mjs): its own Cooked
  -- Shrimp, then the store's Salted Shrimp, then Thin Turnip Juice.
  if not exists (select 1 from jsonb_array_elements(v_list) e where jsonb_typeof(e) = 'object') then
    -- DRINK-OWN-FIRST (1125-drink-own-first.sql): its own Turnip Juice before the store's, as its own Cooked Shrimp before the store's food
    -- ⟦starter-bar⟧
    v_def := v_def || '[{"id": "d_food", "action": {"type": "consume", "id": "cooked_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_food_store", "action": {"type": "consume", "id": "salted_shrimp"}, "conditions": [{"metric": "self_hp_pct", "op": "lt", "value": 60}], "join": "and"}, {"id": "d_drink_own", "action": {"type": "consume", "id": "turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}, {"id": "d_drink", "action": {"type": "consume", "id": "thin_turnip_juice"}, "conditions": [{"metric": "self_mana_pct", "op": "lt", "value": 30}], "join": "and"}]'::jsonb;
    -- ⟦/starter-bar⟧
    -- START-FOOD (1120-start-food.sql): its store slot buys the food of the hero's Level (src/core/store-food.js startBarAt)
    select jsonb_agg(case when x.e->>'id' = 'd_food_store' then jsonb_set(x.e, '{action,id}', to_jsonb(f.food)) else x.e end order by x.n)
      into v_def
      from jsonb_array_elements(v_def) with ordinality x(e, n)
      cross join (select public.hr_start_food(greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1))) as food offset 0) f;
  end if;
  for v_d in select value from jsonb_array_elements(v_def) loop
    select min(n - 1) into v_pos from jsonb_array_elements(v_list) with ordinality x(e, n) where jsonb_typeof(x.e) = 'null';
    if v_pos is null then v_list := v_list || jsonb_build_array(v_d);
    else v_list := jsonb_set(v_list, array[v_pos::text], v_d); end if;
  end loop;
  -- STARTER-BAR-USABLE (1180-starter-bar-usable.sql): the starter's own Turnip Juice place shows empty while the account holds no Turnip Juice
  -- (the bag, the open hunt's bag, Storage), so a fresh bar shows nothing it cannot use; its place is kept, so every slot keeps its number
  if not exists (select 1 from public.player_inventory sbu_i where sbu_i.user_id = p_user and sbu_i.slot = p_slot and sbu_i.item_id = 'turnip_juice' and sbu_i.qty > 0)
     and not exists (select 1 from public.account_bank sbu_b where sbu_b.user_id = p_user and sbu_b.item_id = 'turnip_juice' and sbu_b.qty > 0)
     and not exists (select 1 from public.hunt_bag hb join public.hunt_sessions hs on hs.id = hb.session_id
                      where hs.user_id = p_user and hs.slot = p_slot and hs.ended_at is null and hb.item_id = 'turnip_juice' and hb.qty_loaded > 0) then
    v_list := (select coalesce(jsonb_agg(case when x.e->>'id' = 'd_drink_own' then 'null'::jsonb else x.e end order by x.n), '[]'::jsonb)
                 from jsonb_array_elements(v_list) with ordinality x(e, n));
  end if;
  -- The display fields, THE SERVER'S STRUCK STATE (the browser never counts its own): an ability's
  -- mana and whether it can fire (active, of the discipline, a rune it can cast: RUNE-TRUTH below, or
  -- STORE-BY-SLOT: its slot names the rune's store row and the hero's setting lets the store supply); a food or drink's
  -- count (the open hunt's bag, else the inventory) and why it cannot fire (`why`): a crafted item
  -- with none left is `none_left`, a store item under the hero's "end the hunt" is `store_off`.
  v_on := v_eff->>'supply_source' = 'store' or v_eff->>'on_empty' = 'switch';
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
    if v_e->'action'->>'type' = 'ability' then
      select * into v_ab from public.hr_hunt_abilities ab where ab.ability_id = v_e->'action'->>'id';
      -- RUNE-TRUTH (2027-02-21-hunt-carry-in.sql): the rune is read where the engine spends it (abilities.js runeFor), a
      -- hunting hero's hunt bag and never its backpack, in town the backpack Enter packs from; any tier of the spell's
      -- family whose version the hero has unlocked. Held but above its level, the slot says so (`why` rune_level).
      -- RUNE-SUPPLY (2027-03-24-rune-supply.sql, Tyler 2026-11-08): only the runes the slot ticked count, and the store only when the
      -- slot buys on empty (abilities.js runeFor). The slot projects its supply whole, a default slot's too, so the bar reads what the engine runs.
      v_rs := public.hr_hunt_rune_supply(v_e->'action');
      if v_rs is not null then v_e := jsonb_set(v_e, '{action}', (v_e->'action') || jsonb_strip_nulls(jsonb_build_object('own', v_rs->'own', 'onEmpty', v_rs->'onEmpty', 'store', v_rs->'store'))); end if;
      v_rune := case when v_ab.rune is null then 'ready' else public.hr_hunt_rune_state(p_user, p_slot, s.id, v_ab.ability_id, v_rs->'own') end;
      -- THE RUNE LADDER (2027-03-08-rune-ladder-slots.sql): the store rune the slot names, of any tier of the family, asked only when
      -- no carried rune serves (abilities.js runeFor: own first). Named above the hero's level it casts nothing and buys nothing (`why` store_level).
      v_store := case when v_rune <> 'ready' and v_on and v_rs->>'onEmpty' = 'store' and v_e->'action' ? 'store'
                      then public.hr_hunt_rune_store_state(p_user, p_slot, v_ab.ability_id, v_e->'action'->>'store') else 'none' end;
      v_can := coalesce(v_ab.active, false) and v_disc = any (v_ab.disciplines) and (v_rune = 'ready' or v_store = 'ready');
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('mana', v_ab.mana, 'usable', v_can,
        'why', case when v_can is false and v_rune = 'none' and v_rs->>'onEmpty' = 'leave' then 'runes_out'
                    when v_can is false and v_store = 'locked' then 'store_level' when v_can is false and v_rune = 'locked' then 'rune_level' end));
    elsif v_e->'action'->>'type' = 'consume'
          and exists (select 1 from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') then
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on, 'count', null,
        'why', case when v_on then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then (select coalesce(sum(b.qty_left), 0) from public.hunt_bag b where b.session_id = s.id and b.item_id = v_e->'action'->>'id')
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id') end;
      v_own := v_e->'action'->>'type' = 'consume';
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', not v_own or v_n > 0, 'count', v_n,
        'why', case when v_own and v_n = 0 then 'none_left' end));
    end if;
  end loop;
  select coalesce(jsonb_agg(jsonb_build_object('preset', x.preset, 'name', coalesce(hp.name, x.name), 'grounds', coalesce(x.options->'grounds', '[]'::jsonb))
           order by x.preset), '[]'::jsonb) into v_presets
    from public.player_action_sets x
    left join public.player_hunt_presets hp on hp.user_id = x.user_id and hp.slot = x.slot and hp.preset = x.preset
   where x.user_id = p_user and x.slot = p_slot;
  if not exists (select 1 from jsonb_array_elements(v_presets) e where (e->>'preset')::int = v_preset) then
    v_presets := v_presets || jsonb_build_array(jsonb_build_object('preset', v_preset, 'name', coalesce((select hp.name from public.player_hunt_presets hp
      where hp.user_id = p_user and hp.slot = p_slot and hp.preset = v_preset), 'Preset ' || (v_preset + 1)), 'grounds', '[]'::jsonb));
  end if;
  return jsonb_build_object(
    'preset', v_preset, 'presets', v_presets, 'role', v_role, 'discipline', v_disc,
    'target_mode', v_eff->'target_mode', 'stance', v_eff->'stance', 'distance', v_eff->'distance', 'chase', v_eff->'chase',
    'food_pct', v_eff->'food_below_pct', 'drink_pct', v_eff->'drink_below_pct',
    'supply_source', v_eff->'supply_source', 'on_empty', v_eff->'on_empty', 'action_set', v_eff->'action_set',
    'gold_floor', v_eff->'gold_floor',
    'gather_share', v_eff->'gather_share', 'gather_inert', true,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    -- THE STORE at the server's price (the Configure action table's numbers: never a client copy).
    'store', coalesce((select jsonb_agg(jsonb_build_object('id', q.basic_id, 'kind', q.kind, 'partner', q.partner,
                                                             'heals', q.heals, 'mana', q.mana, 'price', q.price_at) order by q.kind, q.price_at, q.basic_id)
                         -- STORE-STEP (1062-store-step.sql): each row at what a use costs this hero now (its hunt's depth, else its Level)
                         from (select b.basic_id, b.kind, b.partner, b.heals, b.mana,
                                      public.hr_store_price(b.basic_id, (select public.hr_store_step(null, p_user, p_slot))) as price_at
                                 from public.hr_hunt_basic_supplies b) q), '[]'::jsonb),
    'bar', coalesce(a.slots, '[]'::jsonb), 'options', v_opt);
end $function$;

revoke execute on function public.hr_hunt_settings_view(uuid, int) from public, anon, authenticated, service_role;

do $grants$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_settings_view(uuid, integer) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4a THE IMAGE AND THE GRANTS, ASSERTED ───────────────────────────────────
do $chk$
declare v_md5 text;
begin
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure;
  if v_md5 is distinct from '210fd297a556f6d03ee7ec70f7b1c59b' then
    raise exception 'VERIFY: hr_hunt_settings_view did not land on this file''s image (md5 %, want 210fd297a556f6d03ee7ec70f7b1c59b)', v_md5; end if;
  if exists (select 1 from pg_roles r where r.rolname in ('anon', 'authenticated', 'hr_engine', 'hr_tick')
              and has_function_privilege(r.oid, 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure, 'execute'))
     or exists (select 1 from pg_proc p cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                 where p.oid = 'public.hr_hunt_settings_view(uuid,integer)'::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE') then
    raise exception 'VERIFY: PUBLIC, a client role or an engine role executes hr_hunt_settings_view'; end if;
end $chk$;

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
