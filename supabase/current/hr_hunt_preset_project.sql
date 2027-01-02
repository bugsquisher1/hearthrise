-- supabase/current/hr_hunt_preset_project.sql: hr_hunt_preset_project AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_preset_project

CREATE OR REPLACE FUNCTION public.hr_hunt_preset_project(p_user uuid, p_slot integer, p_preset integer)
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
    -- IN-TOWN (2730-training-in-town.sql)
    'hunt_open', (public.hr_hunt_away(s.hunt_id) and s.preset = p_preset),
    'locked', public.hr_setup_locked(p_user, p_slot, p_preset) is not null,
    'role', v_role, 'discipline', v_disc, 'weapon_type', v_wtype, 'role_from', v_from,
    'gear', case when hp.user_id is null then null else hp.gear end,
    'target_mode', v_eff->'target_mode', 'stance', v_eff->'stance', 'distance', v_eff->'distance', 'chase', v_eff->'chase',
    -- GOLD-RESERVE (4032-account-gold-reserve.sql): the account's
    'gold_floor', coalesce((select cp.gold_floor from public.company_plans cp where cp.user_id = p_user), public.hr_hunt_limit('gold_floor_default')::bigint, 0),
    'supply_source', v_eff->'supply_source', 'on_empty', v_eff->'on_empty', 'action_set', v_eff->'action_set',
    'gather_share', v_eff->'gather_share',
    'defaults', v_rdef,
    'stop_rules', coalesce(v_opt->'stop_rules', '[]'::jsonb), 'grounds', coalesce(v_opt->'grounds', '[]'::jsonb),
    'slots', v_slots,
    'bar', a.slots, 'options', a.options);
end $function$;
