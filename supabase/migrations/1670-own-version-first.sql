-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1670-own-version-first.sql — A SHOP FOOD OR DRINK SLOT SPENDS THE HERO'S OWN VERSION OF IT FIRST: THE STORAGE DRAW
--   AND THE BAR'S COUNTS (claude/project-thread-exm6eo, 2026-12-23; the owner's pick "Build all of it, in order", 01:04Z).
--
-- STATUS: supabase/migration-notes/1670-own-version-first.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): docs/design/redesign/13-security-list.md S-226 (it moves the account's own Storage into its hunts).
-- ORDER: after 1628-settle-leaf-functions.sql (hr_hunt_settings_view's image) and 1197-party-storage-draw.sql (hr_hunt_draw_claim,
--   hr_hunt_preset_project). All three bodies are RESTATED WHOLE and pinned in §0. One transaction by the apply tool; never begin/commit.
--
-- ── THE BUG (live, 7 players, 663 hunted hero-hours, 2026-12-23) ─────────────
-- Heroes bought about 93,000 Thin Turnip Juice and drank 101 Turnip Juice of their own: 13 of 17 saved bars name only the Shop's drink, and
--   a slot naming a Shop food or drink never looked at the hero's own stock. A rune or an arrow already spends the hero's own first.
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- A slot naming a Shop food or drink spends the hero's own crafted version of it (hr_hunt_basic_supplies.partner: Turnip Juice for Thin
--   Turnip Juice) while the hunt carries any, then buys the Shop's as before. OFF MEANS OFF: a bar that names that version on a slot switched
--   Off keeps it, and the Shop's slot only buys (how a player saves goods to sell). The use itself is the engine's (action-rules.js
--   resolveLine, conditions.js placeBar); here is the rest of it:
--   hr_hunt_draw_claim      such a slot names its own version, so a start (Enter, party Start, Hunt again, Carry on) draws this hero's share
--     of it from Storage (1197's rule, unchanged: the first line of a kind its hunt's worth, a later one its fill mark, split evenly).
--   hr_hunt_settings_view, hr_hunt_preset_project   the slot says how much of its own version the hero can use: `own` { item, count }, counted
--     as an own slot's item is (the hunt's bag; in town the bag and this hero's share of Storage), null when the bar keeps it. `count` stays null, and with the Shop
--     switched off the slot can still fire while `own` is above 0. A hunting hero's bar reads its hunt bag ONCE (it read it once a slot).
-- Nothing else moves: what a use restores, what it costs, the settle's bounds (an own unit is one of hunt_bag's, a bought one is priced and
--   debited), the settle's top-up of a line the hunt has spent from (1176) and every other slot.
-- ── WHAT CROSSES TO ANOTHER PLAYER ───────────────────────────────────────────
-- Nothing. The account's own Storage to its own heroes' hunts, by the doors, locks and journal of 1127, 1176 and 1197. No client value is read.
-- EXPLOIT SURFACE: no verb, argument, grant, table or column. A bar slot can now claim one item more: the partner of the row it names.
-- COST: hunting, one read less a slot on the bar. In town, an account with food or drink in Storage computes its share for a bar that names
--   only Shop rows too, as it did for a bar naming its own (1197's cost note). No row is written that was not before.
-- EDGE-ORDER: either. The engine that spends the own version first plays what the hunt carries; before it, a drawn stack comes home whole.
-- CLIENT: either; `own` is a new field, optional to read.
-- REVERSIBLE: restate the three bodies from the replay before this file (§0's first md5 of each). Drawn goods stay where they lie.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body as this file was written over it, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  for r in select * from (values
    ('public.hr_hunt_draw_claim(uuid,integer,jsonb,text[])', '9696ab9c651a94e5fb8aa48bb3e920f1'),
    ('public.hr_hunt_settings_view(uuid,integer)', 'aee3d969915ddb01761949aadbef4aca'),
    ('public.hr_hunt_preset_project(uuid,integer,integer)', '146bdcbd37a50c64d27862fb9c8b7fa0')) t(fn, pre) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.fn);
    if v_src is null or (md5(v_src) <> r.pre and strpos(v_src, '1670-own-version-first.sql') = 0) then
      raise exception '1670 PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive',
        r.fn, r.pre, md5(v_src); end if;
  end loop;
  if exists (select 1 from public.hr_hunt_basic_supplies b left join public.hr_hunt_supplies q on q.item_id = b.partner and q.kind = b.kind
              where b.kind in ('heal', 'mana') and q.item_id is null) then
    raise exception '1670 PRECONDITION: a Shop food or drink has no crafted version of its kind'; end if;
end $mig$;

-- ── §1 WHAT ONE HERO CLAIMS OF STORAGE (1197's body; one join more) ──
create or replace function public.hr_hunt_draw_claim(p_uid uuid, p_slot integer, p_bar jsonb, p_items text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): { item: want } of the own food and drink of p_items (the ones Storage holds) that this
-- hero's bar (p_bar placed, else hr_hunt_draw_bar) names in an enabled consume slot (a store row names its own version: OWN-VERSION, below). The TARGET: the first line of each kind in slot order
-- its hunt's worth (hr_hunt_draw_target over its stamina) but never under the line's fill mark (hr_hunt_restock_need), a later line its
-- fill mark; the want is the target less what the bag holds, never a line past 100,000. A line the bag holds none of needs a free bag
-- stack (bank_cap) and a free hunt-bag line (bag_lines past the bag's supply stacks), taken in item order as the door draws.
declare
  c_max   constant bigint := 100000;
  v_lines int := coalesce(public.hr_hunt_limit('bag_lines'), 0);
  v_cap   int;
  v_bar   jsonb;
  v_ms    bigint;
  v_l     record;
  v_t     bigint;
  v_held  bigint;
  v_want  bigint;
  v_stk   int;
  v_lns   int;
  v_out   jsonb := '{}'::jsonb;
begin
  if p_uid is null or p_slot is null or coalesce(cardinality(p_items), 0) = 0 then return v_out; end if;
  select coalesce(ps.bank_cap, 0) into v_cap from public.player_state ps where ps.user_id = p_uid and ps.slot = p_slot;
  if not found then return v_out; end if;
  v_bar := case when jsonb_typeof(p_bar) = 'array' then p_bar else public.hr_hunt_draw_bar(p_uid, p_slot) end;
  v_ms := greatest(coalesce(public.hr_stamina_of(p_uid, p_slot, now()), 0), 0);
  select count(*)::int, least(count(*) filter (where q.item_id is not null and pi.qty > 0), v_lines)::int into v_stk, v_lns
    from public.player_inventory pi left join public.hr_hunt_supplies q on q.item_id = pi.item_id
   where pi.user_id = p_uid and pi.slot = p_slot;
  for v_l in select x.item, bool_or(x.first) as first
               from (select q.item_id as item, row_number() over (partition by q.kind order by s.n) = 1 as first
                       from jsonb_array_elements(case when jsonb_typeof(v_bar) = 'array' then v_bar else '[]'::jsonb end) with ordinality s(e, n)
                       -- OWN-VERSION (1670-own-version-first.sql): a store food's or drink's slot names the hero's own version of it, unless a
                       -- slot of its own is switched Off
                       left join public.hr_hunt_basic_supplies w on w.basic_id = (case when jsonb_typeof(s.e) = 'object' then s.e->'action'->>'id' end)
                                                                and not v_bar @> jsonb_build_array(jsonb_build_object('action', jsonb_build_object('id', w.partner), 'enabled', false))
                       join public.hr_hunt_supplies q on q.item_id = coalesce(w.partner, case when jsonb_typeof(s.e) = 'object' then s.e->'action'->>'id' end)
                                                     and q.kind in ('heal', 'mana')
                      where jsonb_typeof(s.e) = 'object' and s.e->'action'->>'type' = 'consume'
                        and coalesce(s.e->>'enabled', 'true') <> 'false') x
              where x.item = any (p_items)
              group by x.item order by x.item loop
    v_t := coalesce((public.hr_hunt_restock_need(p_uid, p_slot, null, v_l.item, null)->>'fill')::bigint, 0);
    if v_l.first then v_t := greatest(v_t, public.hr_hunt_draw_target(p_uid, p_slot, v_l.item, v_ms)); end if;
    v_held := least(coalesce((select pi.qty from public.player_inventory pi
                                where pi.user_id = p_uid and pi.slot = p_slot and pi.item_id = v_l.item), 0), c_max);
    v_want := least(greatest(v_t - v_held, 0), c_max - v_held);
    continue when v_want <= 0;
    if v_held = 0 then
      continue when v_stk >= v_cap or v_lns >= v_lines;
      v_stk := v_stk + 1; v_lns := v_lns + 1;
    end if;
    v_out := v_out || jsonb_build_object(v_l.item, v_want);
  end loop;
  return v_out;
end $function$;

-- ── §2 THE BAR A HERO PLAYS (1628's image) AND A SAVED SETUP'S (1197's): the slot's own version, counted ──
create or replace function public.hr_hunt_settings_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
  v_share jsonb;   -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): in town, this hero's share of Storage (hr_hunt_draw_share)
  v_twin  text;    -- OWN-VERSION (1670-own-version-first.sql): the hero's own version of the store food or drink a slot names (hr_hunt_basic_supplies.partner)
  v_bag   jsonb;   -- OWN-VERSION (1670-own-version-first.sql): the open hunt's bag, item -> left, read once for the whole bar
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
  -- THE BAR (PREP-BAR-ONE-RULE, 1181-prep-bar-one-rule.sql): placed by the one rule, hr_hunt_place_bar (the stored tablets, the role's
  -- moves on a bar whose ability lane is empty, the start kit's bar on one that holds nothing), with this view's role (the live unit's in
  -- a hunt) and the worn discipline. The Hunt prep builder's read (hr_hunt_preset_project) places its bar by the same call.
  v_list := public.hr_hunt_place_bar(p_user, p_slot, a.slots, v_role, v_disc);
  -- The display fields, THE SERVER'S STRUCK STATE (the browser never counts its own): an ability's
  -- mana and whether it can fire (active, of the discipline, a rune it can cast: RUNE-TRUTH below, or
  -- STORE-BY-SLOT: its slot names the rune's store row and the hero's setting lets the store supply); a food or drink's
  -- count (the open hunt's bag, else the inventory) and why it cannot fire (`why`): a crafted item
  -- with none left is `none_left`, a store item under the hero's "end the hunt" is `store_off`.
  v_on := v_eff->>'supply_source' = 'store' or v_eff->>'on_empty' = 'switch';
  v_share := case when s.id is null then public.hr_hunt_draw_share(p_user, p_slot, v_list) end;
  v_bag := case when s.id is not null then (select coalesce(jsonb_object_agg(b.item_id, b.qty_left), '{}'::jsonb) from public.hunt_bag b where b.session_id = s.id) end;
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
    v_twin := case when v_e->'action'->>'type' = 'consume'
                   then (select q.partner from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') end;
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
    elsif v_twin is not null then
      -- OWN-VERSION (1670-own-version-first.sql): a store food or drink spends the hero's own version of it first (action-rules.js resolveLine), so the slot counts
      -- that stock (`own`: { item, count }, counted as an own slot's item is) and fires on it with the store off. Kept on a slot switched Off, it is null.
      v_n := case when v_list @> jsonb_build_array(jsonb_build_object('action', jsonb_build_object('id', v_twin), 'enabled', false)) then null
                  when s.id is not null then coalesce((v_bag->>v_twin)::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_twin)
                       + coalesce((v_share->>v_twin)::bigint, 0) end;
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on or coalesce(v_n, 0) > 0, 'count', null,
        'own', case when v_n is not null then jsonb_build_object('item', v_twin, 'count', v_n) end, 'why', case when v_on or v_n > 0 then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then coalesce((v_bag->>(v_e->'action'->>'id'))::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id')
                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too, as a start draws it: PARTY-STORAGE-DRAW
                       -- (1197-party-storage-draw.sql) of a food or drink this hero's share (v_share, every door's draw), of any other item all of it
                       + case when v_e->'action'->>'type' = 'consume' then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)
                              else coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end end;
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
                                      (pr.v->>b.basic_id)::bigint as price_at
                                 from public.hr_hunt_basic_supplies b
                                 -- 1628-settle-leaf-functions.sql: the whole list at that step, once
                                 cross join (select public.hr_store_prices(public.hr_store_step(null, p_user, p_slot)) as v offset 0) pr) q), '[]'::jsonb),
    'bar', coalesce(a.slots, '[]'::jsonb), 'options', v_opt);
end $function$;

create or replace function public.hr_hunt_preset_project(p_user uuid, p_slot integer, p_preset integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  s        public.hunt_sessions%rowtype;
  a        public.player_action_sets%rowtype;
  hp       public.player_hunt_presets%rowtype;
  v_opt    jsonb;
  v_wpn    text;     -- the item the setup fights with: its snapshot's, else the worn one
  v_shd    text;
  v_wtype  text;
  v_from   text;
  v_role   text;
  v_disc   text;
  v_party  text[];
  v_rdef   jsonb;
  v_eff    jsonb := '{}'::jsonb;
  v_o      record;
  v_val    jsonb;
  v_list   jsonb := '[]'::jsonb;
  v_slots  jsonb := '[]'::jsonb;
  v_e      jsonb;
  v_ab     public.hr_hunt_abilities%rowtype;
  v_n      bigint;
  v_own    boolean;
  v_on     boolean;
  v_rune   text;
  v_store  text;
  v_can    boolean;
  v_rs     jsonb;    -- RUNE-SUPPLY (2027-03-24-rune-supply.sql): the slot's rune supply (hr_hunt_rune_supply), as the view projects it
  v_share  jsonb;   -- PARTY-STORAGE-DRAW (1197-party-storage-draw.sql): in town, this hero's share of Storage on this Setup's bar
  v_twin  text;    -- OWN-VERSION (1670-own-version-first.sql): the hero's own version of the store food or drink a slot names (hr_hunt_basic_supplies.partner)
  v_bag   jsonb;   -- OWN-VERSION (1670-own-version-first.sql): the open hunt's bag, item -> left, read once for the whole bar
begin
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  select * into s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null
   order by h.entered_at desc limit 1;
  select * into a from public.player_action_sets x where x.user_id = p_user and x.slot = p_slot and x.preset = p_preset;
  select * into hp from public.player_hunt_presets x where x.user_id = p_user and x.slot = p_slot and x.preset = p_preset;
  v_opt := coalesce(a.options, '{}'::jsonb);
  -- THE SETUP'S WEAPON KEY (hr_hunt_weapon_of's rule over the setup's own gear): the snapshot's weapon and shield where it
  -- names them, the worn ones where it does not (hr_hunt_preset_apply wears only the named slots and leaves the rest on).
  v_wpn := coalesce(case when hp.user_id is not null and jsonb_typeof(hp.gear->'weapon') = 'string' then hp.gear->>'weapon' end,
                    (select pe.item_id from public.player_equipment pe where pe.user_id = p_user and pe.slot = p_slot and pe.equip_slot = 'weapon'));
  v_shd := coalesce(case when hp.user_id is not null and jsonb_typeof(hp.gear->'shield') = 'string' then hp.gear->>'shield' end,
                    (select pe.item_id from public.player_equipment pe where pe.user_id = p_user and pe.slot = p_slot and pe.equip_slot = 'shield'));
  v_from := case when hp.user_id is not null and jsonb_typeof(hp.gear->'weapon') = 'string' then 'gear' else 'worn' end;
  v_wtype := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_wpn), 'neutral');
  v_wtype := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                        where r.weapon_type = v_wtype and r.with_shield is not null
                          and exists (select 1 from public.hr_hunt_shields sh where sh.item_id = v_shd)), v_wtype);
  select case when v_opt->>'role' = any (w.roles) then v_opt->>'role' else w.roles[1] end, w.discipline
    into v_role, v_disc
    from public.hr_hunt_weapon_roles w where w.weapon_type = v_wtype;
  -- TOWN-DEFAULTS (2027-01-25-town-defaults.sql): the role default for the hero's party, the view's own rule.
  v_party := case when s.id is not null
                  then array(select public.hr_hunt_role_of(h.user_id, h.slot) from public.hunt_sessions h
                              where h.instance_id = s.instance_id and h.ended_at is null order by h.user_id, h.slot)
                  else array(select public.hr_hunt_role_of(m.user_id, m.slot) from public.hunt_party_members m
                              where m.party_id = public.hr_hunt_party_of(p_user, p_slot) order by m.seat) end;
  v_rdef := coalesce(public.hr_hunt_role_default(v_role, v_party), '{}'::jsonb)
            || jsonb_build_object('gold_floor', public.hr_hunt_limit('gold_floor_default'));
  for v_o in select o.opt, o.dflt from public.hr_hunt_set_options o order by o.opt loop
    v_val := coalesce(nullif(v_opt->v_o.opt, 'null'::jsonb), v_o.dflt, v_rdef->v_o.opt);
    v_eff := v_eff || jsonb_build_object(v_o.opt, v_val);
  end loop;
  -- THE BAR (PREP-BAR-ONE-RULE, 1181-prep-bar-one-rule.sql): the view's own rule, hr_hunt_place_bar, never a copy of it (the copy kept
  -- 2026-11-07's starter bar while the view moved on: 1120, 1125, 1180), with THIS SETUP's role and discipline (its gear snapshot's key).
  v_list := public.hr_hunt_place_bar(p_user, p_slot, a.slots, v_role, v_disc);
  -- THE DISPLAY FIELDS, the server's struck state (the view's rules, verbatim).
  v_on := v_eff->>'supply_source' = 'store' or v_eff->>'on_empty' = 'switch';
  v_share := case when s.id is null then public.hr_hunt_draw_share(p_user, p_slot, v_list) end;
  v_bag := case when s.id is not null then (select coalesce(jsonb_object_agg(b.item_id, b.qty_left), '{}'::jsonb) from public.hunt_bag b where b.session_id = s.id) end;
  for v_e in select value from jsonb_array_elements(v_list) loop
    if jsonb_typeof(v_e) = 'null' then v_slots := v_slots || jsonb_build_array(v_e); continue; end if;
    v_twin := case when v_e->'action'->>'type' = 'consume'
                   then (select q.partner from public.hr_hunt_basic_supplies q where q.basic_id = v_e->'action'->>'id') end;
    if v_e->'action'->>'type' = 'ability' then
      select * into v_ab from public.hr_hunt_abilities ab where ab.ability_id = v_e->'action'->>'id';
      -- RUNE-SUPPLY (the view's four splices, verbatim): only the runes the slot ticked count, the store only when the slot buys on
      -- empty, and a rune spell's slot projects its supply whole (own, onEmpty, store), a default slot's too.
      v_rs := public.hr_hunt_rune_supply(v_e->'action');
      if v_rs is not null then v_e := jsonb_set(v_e, '{action}', (v_e->'action') || jsonb_strip_nulls(jsonb_build_object('own', v_rs->'own', 'onEmpty', v_rs->'onEmpty', 'store', v_rs->'store'))); end if;
      v_rune := case when v_ab.rune is null then 'ready' else public.hr_hunt_rune_state(p_user, p_slot, s.id, v_ab.ability_id, v_rs->'own') end;
      v_store := case when v_rune <> 'ready' and v_on and v_rs->>'onEmpty' = 'store' and v_e->'action' ? 'store'
                      then public.hr_hunt_rune_store_state(p_user, p_slot, v_ab.ability_id, v_e->'action'->>'store') else 'none' end;
      v_can := coalesce(v_ab.active, false) and v_disc = any (v_ab.disciplines) and (v_rune = 'ready' or v_store = 'ready');
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('mana', v_ab.mana, 'usable', v_can,
        'why', case when v_can is false and v_rune = 'none' and v_rs->>'onEmpty' = 'leave' then 'runes_out'
                    when v_can is false and v_store = 'locked' then 'store_level' when v_can is false and v_rune = 'locked' then 'rune_level' end));
    elsif v_twin is not null then
      -- OWN-VERSION (1670-own-version-first.sql): a store food or drink spends the hero's own version of it first (action-rules.js resolveLine), so the slot counts
      -- that stock (`own`: { item, count }, counted as an own slot's item is) and fires on it with the store off. Kept on a slot switched Off, it is null.
      v_n := case when v_list @> jsonb_build_array(jsonb_build_object('action', jsonb_build_object('id', v_twin), 'enabled', false)) then null
                  when s.id is not null then coalesce((v_bag->>v_twin)::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_twin)
                       + coalesce((v_share->>v_twin)::bigint, 0) end;
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', v_on or coalesce(v_n, 0) > 0, 'count', null,
        'own', case when v_n is not null then jsonb_build_object('item', v_twin, 'count', v_n) end, 'why', case when v_on or v_n > 0 then null else 'store_off' end));
    else
      v_n := case when s.id is not null
                  then coalesce((v_bag->>(v_e->'action'->>'id'))::bigint, 0)
                  else (select coalesce(sum(pi.qty), 0) from public.player_inventory pi
                         where pi.user_id = p_user and pi.slot = p_slot and pi.item_id = v_e->'action'->>'id')
                       -- BAR-COUNTS-STORAGE (1195-bar-counts-storage.sql): in town, Storage too, as a start draws it: PARTY-STORAGE-DRAW
                       -- (1197-party-storage-draw.sql) of a food or drink this hero's share (v_share, every door's draw), of any other item all of it
                       + case when v_e->'action'->>'type' = 'consume' then coalesce((v_share->>(v_e->'action'->>'id'))::bigint, 0)
                              else coalesce((select ab.qty from public.account_bank ab where ab.user_id = p_user and ab.item_id = v_e->'action'->>'id'), 0) end end;
      v_own := v_e->'action'->>'type' = 'consume';
      v_slots := v_slots || jsonb_build_array(v_e || jsonb_build_object('usable', not v_own or v_n > 0, 'count', v_n,
        'why', case when v_own and v_n = 0 then 'none_left' end));
    end if;
  end loop;
  return jsonb_build_object(
    'preset', p_preset,
    'saved', (a.user_id is not null or hp.user_id is not null),
    'name', coalesce(hp.name, a.name),
    'in_use', p_preset = public.hr_hunt_active_set(p_user, p_slot),
    'hunt_open', (s.id is not null and s.preset = p_preset),
    'locked', public.hr_setup_locked(p_user, p_slot, p_preset) is not null,
    'role', v_role, 'discipline', v_disc, 'weapon_type', v_wtype, 'role_from', v_from,
    'gear', case when hp.user_id is null then null else hp.gear end,
    'target_mode', v_eff->'target_mode', 'stance', v_eff->'stance', 'distance', v_eff->'distance', 'chase', v_eff->'chase',
    'gold_floor', v_eff->'gold_floor',
    'supply_source', v_eff->'supply_source', 'on_empty', v_eff->'on_empty', 'action_set', v_eff->'action_set',
    'gather_share', v_eff->'gather_share',
    'defaults', v_rdef,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    'bar', a.slots, 'options', a.options);
end $function$;

-- ── §3 PRIVILEGES, as each body had them ──
revoke all on function public.hr_hunt_draw_claim(uuid, integer, jsonb, text[]) from public, anon, authenticated, service_role;
revoke all on function public.hr_hunt_settings_view(uuid, integer) from public, anon, authenticated, service_role;
revoke all on function public.hr_hunt_preset_project(uuid, integer, integer) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──
-- (a) a bar that names only the Shop's: two heroes in town, 40 Turnip Juice and 10 Cooked Shrimp in Storage; each bar counts its half beside
--     the Shop's row and no `count`, the Setup read the same; a slot switched off claims none; a second slot naming the own item claims it once;
--     the own item on a slot switched Off is kept: no claim, and the Shop's slot reads no `own`
-- (b) hero 0's Enter carries exactly its count and leaves hero 1's as it was; in the hunt the slot counts the hunt's bag
-- (c) the Shop off: the slot fires while the hunt holds its own version and says store_off once it holds none
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001670a1';
  k   constant text := '000000d7-0000-4000-b000-0000001670';
  v jsonb; w jsonb; v_n int; v_s uuid; v_r text; v_f text;
  c_bar constant jsonb := '[{"action": {"type": "consume", "id": "salted_shrimp"}, "conditions": [], "join": "and"}, {"action": {"type": "consume", "id": "thin_turnip_juice"}, "conditions": [], "join": "and"}]';
  c_off constant jsonb := '[{"action": {"type": "consume", "id": "turnip_juice"}, "conditions": [], "join": "and", "enabled": false}]';
begin
  foreach v_f in array array['public.hr_hunt_draw_claim(uuid,integer,jsonb,text[])', 'public.hr_hunt_settings_view(uuid,integer)', 'public.hr_hunt_preset_project(uuid,integer,integer)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_r, v_f, 'execute') then raise exception '1670 §4: % is executable by %', v_f, v_r; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  begin
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '1670 §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    for v_n in 0..1 loop
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '1670 §4-harness: hero % refused: %', v_n, v; end if;
      insert into public.player_action_sets (user_id, slot, preset, name, slots, options)
        values (c_a, v_n, public.hr_hunt_active_set(c_a, v_n), 'Setup 1', c_bar, '{}'::jsonb)
        on conflict (user_id, slot, preset) do update set slots = excluded.slots, options = excluded.options;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.player_inventory where user_id = c_a and item_id in ('turnip_juice', 'cooked_shrimp');
    delete from public.account_bank where user_id = c_a;
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'turnip_juice', 40, now()), (c_a, 'cooked_shrimp', 10, now());

    -- (a)
    for v_n in 0..1 loop
      v := public.hr_hunt_settings_view(c_a, v_n)->'slots'; w := public.hr_hunt_preset_project(c_a, v_n, public.hr_hunt_active_set(c_a, v_n))->'slots';
      if v->0->'own' is distinct from '{"item": "cooked_shrimp", "count": 5}'::jsonb or v->1->'own' is distinct from '{"item": "turnip_juice", "count": 20}'::jsonb
         or v->0->'count' is distinct from 'null'::jsonb or v->0->>'usable' <> 'true' or (w->0) is distinct from (v->0) or (w->1) is distinct from (v->1) then
        raise exception '1670 §4(a): hero %''s bar counts %, its Setup read %', v_n, v, w; end if;
    end loop;
    if public.hr_hunt_draw_claim(c_a, 0, jsonb_set(c_bar, '{1,enabled}', 'false'), array['turnip_juice', 'cooked_shrimp']) ? 'turnip_juice' then
      raise exception '1670 §4(a): a slot switched off claims its drink'; end if;
    if public.hr_hunt_draw_claim(c_a, 0, c_bar || '[{"action": {"type": "consume", "id": "turnip_juice"}}]'::jsonb, array['turnip_juice', 'cooked_shrimp'])
       is distinct from public.hr_hunt_draw_claim(c_a, 0, c_bar, array['turnip_juice', 'cooked_shrimp']) then
      raise exception '1670 §4(a): two slots of one drink claim it twice'; end if;
    if public.hr_hunt_draw_claim(c_a, 0, c_bar || c_off, array['turnip_juice', 'cooked_shrimp']) ? 'turnip_juice' then
      raise exception '1670 §4(a): a drink kept on a slot switched Off is claimed'; end if;
    update public.player_action_sets set slots = c_bar || c_off where user_id = c_a and slot = 0;
    v := public.hr_hunt_settings_view(c_a, 0)->'slots'; w := public.hr_hunt_preset_project(c_a, 0, public.hr_hunt_active_set(c_a, 0))->'slots';
    if v->1->'own' is distinct from 'null'::jsonb or v->1->>'usable' <> 'true' or v->0->'own'->>'count' is distinct from '5' or (w->1) is distinct from (v->1) then
      raise exception '1670 §4(a): a drink kept on a slot switched Off reads % (its Setup %)', v, w; end if;
    update public.player_action_sets set slots = c_bar where user_id = c_a and slot = 0;

    -- (b)
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, public.hr_hunt_active_set(c_a, 0), null, (k || 'b0')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1670 §4(b): the Enter answered %', v; end if;
    select id into v_s from public.hunt_sessions where user_id = c_a and slot = 0 and ended_at is null;
    select jsonb_object_agg(item_id, qty_loaded) into w from public.hunt_bag where session_id = v_s and item_id in ('turnip_juice', 'cooked_shrimp');
    if w is distinct from '{"turnip_juice": 20, "cooked_shrimp": 5}'::jsonb then raise exception '1670 §4(b): the hunt carries %, its bar said 20 and 5', w; end if;
    if public.hr_hunt_settings_view(c_a, 1)->'slots'->1->'own'->>'count' is distinct from '20' then
      raise exception '1670 §4(b): hero 0''s start moved hero 1''s count to %', public.hr_hunt_settings_view(c_a, 1)->'slots'->1->'own'; end if;
    update public.hunt_bag set qty_left = 7 where session_id = v_s and item_id = 'turnip_juice';
    v := public.hr_hunt_settings_view(c_a, 0)->'slots';
    if v->1->'own'->>'count' is distinct from '7' then raise exception '1670 §4(b): hunting, the slot counts %, its hunt holds 7', v->1->'own'; end if;

    -- (c)
    update public.player_action_sets set options = '{"on_empty": "end", "supply_source": "mine"}'::jsonb where user_id = c_a and slot = 0;
    v := public.hr_hunt_settings_view(c_a, 0)->'slots';
    if v->1->>'usable' <> 'true' or v->1->'why' is distinct from 'null'::jsonb then raise exception '1670 §4(c): the Shop off and 7 left, the slot says %', v->1; end if;
    update public.hunt_bag set qty_left = 0 where session_id = v_s and item_id = 'turnip_juice';
    v := public.hr_hunt_settings_view(c_a, 0)->'slots';
    if v->1->>'usable' <> 'false' or v->1->>'why' is distinct from 'store_off' then raise exception '1670 §4(c): the Shop off and none left, the slot says %', v->1; end if;

    raise exception using errcode = 'HRQ70', message = '1670 §4 complete - rolling back';
  exception when sqlstate 'HRQ70' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.depot_share', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception '1670 §4: LEAKED a probe row'; end if;
  raise notice '1670: a Shop food or drink slot counts and carries the hero''s own version of it; all green';
end $chk$;
