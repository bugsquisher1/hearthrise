-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1794-setup-keeps-gear.sql: A SAVED LOADOUT KEEPS ITS GEAR
--
-- STATUS: supabase/migration-notes/1794-setup-keeps-gear.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1074-setup-pieces.sql, whose hr_setup_gear_write and hr_hunt_preset_apply are restated here.
--
-- WHY. The loadout in use took every equip and unequip as it happened (2026-12-05, 1074), so a player who saved a tank's set as Loadout 1, put a
--   staff on and saved Loadout 2 had two healer's loadouts and no tank's set.
-- WHAT. A loadout's gear is written by Save, and by the hunts its hero plays in it:
--   · hr_setup_gear_write is called when a hunt opens and when it ends (hr_setup_gear_follow, now on hunt_sessions), and when another loadout is
--     put on (hr_hunt_preset_apply). It writes only while the worn set fights as the loadout does (hr_setup_arm: the ability list of its weapon,
--     its shield counted), so upgrades are kept and another role's set never lands on it. A loadout with no weapon takes any set, as before.
--   · an equip in town writes no loadout: the trigger on player_equipment and hr_setup_piece_follow (trait_pieces) are dropped.
--   · Use of the loadout already in use puts its saved gear back on (it was a no-op, as the two were always equal).
-- UNCHANGED: no saved row is touched here, and every loadout in use equals its worn set when this lands. A hunt opens in the worn set: every
--   door switches only to a loadout that is NOT in use (hr_carry_on (4); hunts.js asChosen). hr_hunt_preset_save, hr_hunt_presets_view and
--   the mid-hunt swap of the bar are not restated. A hero with no saved loadout has no row to write.
-- SECURITY: no new verb, argument or grant. A loadout is the caller's own configuration; it names items and pieces, and hr_apply still proves
--   each one (bag, owner, escrow, worn elsewhere, slot, Level) when it goes on, so a loadout naming a piece it no longer has refuses.
-- LOCKS: each write is of the hero's own loadout row, inside a transaction that holds the hero (the enter, the settle's commit, the verb).
-- COST: an equip writes one row fewer an item. A hunt's end and start run one read of the worn set and at most one update. Nothing a settle.
-- EDGE: none. CLIENT: Loadouts says "Unsaved Gear"; an older client reads as before.
-- REVERSIBLE: restate the three bodies from 1074, drop hr_setup_arm and the two triggers here, create 1074's two again.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PINS: each body is 1074's image, or this file's own on a second apply ──
do $mig$
declare v record; v_src text;
begin
  for v in select * from (values
      ('public.hr_setup_gear_write(uuid,integer)',           '43d03c32d25449886e48c2b67eccd256'),
      ('public.hr_setup_gear_follow()',                      '11a25b935d6433516d13b1412db9865c'),
      ('public.hr_hunt_preset_apply(integer,integer,uuid)',  'cc36f5c927c9532cafc12f1959c15a20')) t(sig, was) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(v.sig);
    if v_src is null or (md5(v_src) <> v.was and strpos(v_src, 'SETUP-KEEPS (1794-setup-keeps-gear.sql)') = 0) then
      raise exception 'PIN: % is neither 1074-setup-pieces.sql''s (md5 %) nor this file''s (md5 %): another file moved it; re-derive', v.sig, v.was, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 WHAT A GEAR SNAPSHOT FIGHTS AS ──
create or replace function public.hr_setup_arm(p_gear jsonb)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- SETUP-KEEPS (1794-setup-keeps-gear.sql): the ability list (hr_hunt_weapon_roles.discipline) of the snapshot's own weapon, its shield arm when
  -- a shield is beside it (hr_hunt_weapon_of's rule); null with no weapon. Never the worn set's: hr_setup_fights_as fills a missing slot from it.
  if jsonb_typeof(p_gear->'weapon') is distinct from 'string' then return null; end if;
  return (select coalesce(s.discipline, r.discipline)
            from public.hr_hunt_weapon_roles r
            left join public.hr_hunt_weapon_roles s on s.weapon_type = r.with_shield
                  and exists (select 1 from public.hr_hunt_shields sh where sh.item_id = p_gear->>'shield')
           where r.weapon_type = coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = p_gear->>'weapon'), 'neutral'));
end $fn$;

-- ── §2 THE ONE WRITER, AND WHEN IT RUNS ──
create or replace function public.hr_setup_gear_write(p_user uuid, p_slot int)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_gear jsonb; v_pcs jsonb;
begin
  -- SETUP-PIECES (1074-setup-pieces.sql): the setup whose gear it is (hr_hunt_gear_set: the one in use, or the one whose gear stayed on when a
  -- mid-hunt Use switched only the bar) takes the worn set: each slot's item, and the Trait piece worn there while the slot holds its base.
  -- Another setup's saved gear is never written.
  -- SETUP-KEEPS (1794-setup-keeps-gear.sql): and only while the worn set fights as the setup does, so a healer's staff never lands on a tank's.
  select coalesce(jsonb_object_agg(e.equip_slot, e.item_id), '{}'::jsonb),
         coalesce(jsonb_object_agg(e.equip_slot, tp.id::text) filter (where tp.id is not null), '{}'::jsonb)
    into v_gear, v_pcs
    from public.player_equipment e
    left join public.trait_pieces tp on tp.user_id = e.user_id and tp.worn_slot = e.slot and tp.worn_equip_slot = e.equip_slot and tp.base = e.item_id
   where e.user_id = p_user and e.slot = p_slot;
  update public.player_hunt_presets p set gear = v_gear, pieces = v_pcs, updated_at = now()
   where p.user_id = p_user and p.slot = p_slot and p.preset = public.hr_hunt_gear_set(p_user, p_slot)
     and (p.gear is distinct from v_gear or p.pieces is distinct from v_pcs)
     and coalesce(public.hr_setup_arm(p.gear) = public.hr_setup_arm(v_gear), public.hr_setup_arm(p.gear) is null);
end $fn$;

drop trigger if exists hr_setup_gear_follow on public.player_equipment;
drop trigger if exists hr_setup_piece_follow on public.trait_pieces;
drop function if exists public.hr_setup_piece_follow();
create or replace function public.hr_setup_gear_follow()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- SETUP-KEEPS (1794-setup-keeps-gear.sql): a hunt opened or ended: the setup its hero wears keeps up with what it hunts in. An end runs after
  -- hr_hunt_carry_land (a BEFORE trigger), so a piece that landed on the way out is counted. No equip in town writes a setup.
  perform public.hr_setup_gear_write(new.user_id, new.slot);
  return null;
end $fn$;
drop trigger if exists hr_setup_gear_open on public.hunt_sessions;
create trigger hr_setup_gear_open after insert on public.hunt_sessions
  for each row when (new.ended_at is null) execute function public.hr_setup_gear_follow();
drop trigger if exists hr_setup_gear_close on public.hunt_sessions;
create trigger hr_setup_gear_close after update of ended_at on public.hunt_sessions
  for each row when (old.ended_at is null and new.ended_at is not null) execute function public.hr_setup_gear_follow();

-- ── §3 USE: THE SETUP BEING LEFT KEEPS ITS UPGRADES (1074's body, two passages) ──
create or replace function public.hr_hunt_preset_apply(p_slot integer, p_preset integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): GEAR FOLLOWS THE SETUP. Use switches the setup in use
  -- FIRST, then makes the worn set exactly the setup's gear (every catalogued slot: the named item, or nothing), all
  -- or nothing.
  -- SETUP-SWAP (2027-05-04-setup-swap-mid-hunt.sql; Tyler 2026-11-17 "Bar only, keep gear"): WITH A HUNT OPEN, Use switches the BAR
  -- only (the session's set: slots, conditions, fight options) and the setup in use, for a setup that fights as the worn set's
  -- discipline, on a hunt settled to within c_slack_ms; the worn gear stays on and stays its owner's (player_hunt_active.gear_set).
  -- SETUP-PIECES (1074-setup-pieces.sql): in town a slot the setup saved a Trait piece for asks for THAT piece (hr_apply's op {piece}),
  -- never a plain copy of its base; a saved piece no longer the account's refuses the switch by slot (piece_gone) before anything moves.
  -- SETUP-KEEPS (1794-setup-keeps-gear.sql): the setup's saved gear is what its last Save or hunt left (hr_setup_gear_write), so in town
  -- Use of the setup in use puts that gear back on; the setup being left takes the worn set first, under that writer's rule.
  c_slack_ms constant bigint := 20000;
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_p public.player_hunt_presets%rowtype;
  v_s public.hunt_sessions%rowtype; v_st public.player_state%rowtype;
  v_delta jsonb := '{}'::jsonb; v_miss record; v_a jsonb; v_k text; v_row record;
  v_needs text; v_wears text; v_gone record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_preset is null or p_preset < 0 or p_preset > 7 then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'bad_preset')); end if;
  v_verb := 'hunt_preset_apply:' || p_preset;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_preset_apply', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into v_p from public.player_hunt_presets where user_id = v_uid and slot = p_slot and preset = p_preset;
  if not found then return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_preset')); end if;
  if v_s.id is not null then
    -- THE BAR ONLY, MID-HUNT. A pending Leave or ground change keeps its bar (hr_hunt_set_preset's rule).
    if v_s.leave_at is not null or v_s.change_at is not null then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'hunt_leaving', 'session', v_s.id)); end if;
    if v_p.action_set <> 0 and not exists (select 1 from public.player_action_sets a
                                            where a.user_id = v_uid and a.slot = p_slot and a.preset = v_p.action_set) then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_action_set', 'action_set', v_p.action_set)); end if;
    -- ONLY A SETUP THAT FIGHTS AS THE WORN SET: the same ability list (discipline); any other changes in town, where its gear goes on.
    v_needs := public.hr_setup_fights_as(v_uid, p_slot, v_p.gear);
    v_wears := public.hr_hunt_weapon_of(v_uid, p_slot);
    if (select r.discipline from public.hr_hunt_weapon_roles r where r.weapon_type = v_needs)
       is distinct from (select r.discipline from public.hr_hunt_weapon_roles r where r.weapon_type = v_wears) then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'setup_needs_weapon',
        'needs', v_needs, 'wears', v_wears, 'session', v_s.id)); end if;
    -- SETTLED FIRST: the new bar plays from the hunt's settled point, never over a long unsettled past.
    if public.hr_hunt_gap_ms(v_s) > c_slack_ms then
      return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'settle_first',
        'unsettled_ms', public.hr_hunt_gap_ms(v_s))); end if;
    if v_s.preset is distinct from v_p.action_set then
      update public.hunt_sessions set preset = v_p.action_set, version = version + 1 where id = v_s.id;
    end if;
    -- THE SETUP IN USE, AND THE GEAR'S OWNER: whoever owned the worn gear keeps it (no row: set 0 did); switching back to it clears it.
    insert into public.player_hunt_active as a (user_id, slot, action_set, gear_set, updated_at)
      values (v_uid, p_slot, v_p.action_set, nullif(0, v_p.action_set), now())
      on conflict (user_id, slot) do update
        set gear_set = nullif(coalesce(a.gear_set, a.action_set), excluded.action_set), action_set = excluded.action_set, updated_at = now();
    v_r := jsonb_build_object('ok', true, 'bar_only', true, 'worn', '{}'::jsonb, 'action_set', v_p.action_set,
                              'session', public.hr_hunt_view(v_s.id));
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
    return v_r;
  end if;
  if v_st.active_kind <> 'idle' then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'activity_running', 'active_kind', v_st.active_kind)); end if;
  if v_p.action_set <> 0 and not exists (select 1 from public.player_action_sets a
                                          where a.user_id = v_uid and a.slot = p_slot and a.preset = v_p.action_set) then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_action_set', 'action_set', v_p.action_set)); end if;
  -- A SAVED PIECE THAT IS GONE (sold to the store: the row is deleted) is refused BY SLOT before anything moves: the setup never wears a
  -- plain copy of its base in its place.
  select s.equip_slot, v_p.gear->>s.equip_slot as item into v_gone
    from public.hr_equip_slots s
   where jsonb_typeof(v_p.pieces->s.equip_slot) = 'string'
     and not exists (select 1 from public.trait_pieces tp where tp.id = (v_p.pieces->>s.equip_slot)::uuid and tp.user_id = v_uid)
   order by s.equip_slot limit 1;
  if v_gone.equip_slot is not null then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'piece_gone',
      'equip_slot', v_gone.equip_slot, 'item', v_gone.item)); end if;
  -- THE GEAR: every catalogued equip slot whose worn unit is not the setup's: its saved piece ({piece}, no op while that piece is worn there
  -- on its base), else its item (JSON null = take it off).
  select coalesce(jsonb_object_agg(x.equip_slot, x.want), '{}'::jsonb) into v_delta
    from (select s.equip_slot,
                 case when jsonb_typeof(v_p.pieces->s.equip_slot) = 'string' then jsonb_build_object('piece', v_p.pieces->>s.equip_slot)
                      when jsonb_typeof(v_p.gear->s.equip_slot) = 'string' then v_p.gear->s.equip_slot else 'null'::jsonb end as want,
                 e.item_id as worn,
                 (select tp.id::text from public.trait_pieces tp
                   where tp.user_id = v_uid and tp.worn_slot = p_slot and tp.worn_equip_slot = s.equip_slot and tp.base = e.item_id) as worn_piece
            from public.hr_equip_slots s
            left join public.player_equipment e on e.user_id = v_uid and e.slot = p_slot and e.equip_slot = s.equip_slot) x
   where case when jsonb_typeof(x.want) = 'object' then x.worn_piece is distinct from (x.want->>'piece')
              else (x.want #>> '{}') is distinct from x.worn end;
  -- A missing item is refused BY NAME before anything moves (hr_apply re-proves it). A piece needs no bag stack.
  select n.item, n.need, coalesce(pi.qty, 0) as have into v_miss
    from (select d.value #>> '{}' as item, count(*) as need from jsonb_each(v_delta) d
           where jsonb_typeof(d.value) = 'string' group by 1) n
    left join public.player_inventory pi on pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = n.item
   where coalesce(pi.qty, 0) < n.need order by n.item limit 1;
  if v_miss.item is not null then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, jsonb_build_object('ok', false, 'error', 'missing_item',
      'item', v_miss.item, 'have', v_miss.have, 'need', v_miss.need)); end if;
  -- THE SWITCH, THEN THE GEAR, AS ONE: the setup being left takes its upgrades (SETUP-KEEPS), this one is in use and its own gear's owner
  -- again (gear_set null); a refused equip (a piece worn by another hero, listed, or the switch dark) rolls all of it back.
  begin
    if p_preset <> public.hr_hunt_gear_set(v_uid, p_slot) then perform public.hr_setup_gear_write(v_uid, p_slot); end if;
    insert into public.player_hunt_active as a (user_id, slot, action_set, gear_set, updated_at) values (v_uid, p_slot, v_p.action_set, null, now())
      on conflict (user_id, slot) do update set action_set = excluded.action_set, gear_set = null, updated_at = now();
    if v_delta <> '{}'::jsonb then
      v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem,
               jsonb_build_object('equip', v_delta, 'journal', jsonb_build_object('kind', 'equip', 'intent', v_verb)));
      if coalesce(v_a->>'ok', 'false') <> 'true' then
        raise exception using errcode = 'HR895', message = 'setup_gear_refused'; end if;
    end if;
  exception when sqlstate 'HR895' then
    return public.hr_note_rejection('hunt_preset_apply', p_slot, v_a || jsonb_build_object('ok', false));
  end;
  -- THE RESTOCK TARGETS (only items a supply offer still sells).
  for v_row in select r.item_id, r.locked, r.loot_rule from public.player_item_rules r
                where r.user_id = v_uid and r.slot = p_slot and r.restock > 0 and not (v_p.restock ? r.item_id) for update loop
    perform public.hr_item_rule_put(v_uid, p_slot, v_row.item_id, v_row.locked, v_row.loot_rule, 0);
  end loop;
  for v_k in select x.key from jsonb_each(v_p.restock) x
              where jsonb_typeof(x.value) = 'number' and (x.value #>> '{}')::numeric between 1 and 1000
                and exists (select 1 from public.hr_shop_supply_offers o where o.item_id = x.key and o.kind <> 'tool') order by x.key loop
    select r.locked, r.loot_rule into v_row from public.player_item_rules r where r.user_id = v_uid and r.slot = p_slot and r.item_id = v_k;
    perform public.hr_item_rule_put(v_uid, p_slot, v_k, v_row.locked, v_row.loot_rule, (v_p.restock->>v_k)::numeric::int);
  end loop;
  v_r := jsonb_build_object('ok', true, 'worn', v_delta, 'action_set', v_p.action_set,
                            'bag_rules', public.hr_bag_rules_view(v_uid, p_slot));
  if v_delta = '{}'::jsonb then
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  end if;
  return v_r;
end $fn$;

-- ── §4 GRANTS: every helper and trigger function is the owner's alone; the verb stays a signed-in client's ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_setup_arm(jsonb)', 'public.hr_setup_gear_write(uuid,integer)', 'public.hr_setup_gear_follow()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
revoke execute on function public.hr_hunt_preset_apply(int, int, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_preset_apply(int, int, uuid) to authenticated;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──
-- (a) the lost set: Tank saved in sword and shield, the staff put on, Healer saved: Tank still names the sword and the shield
-- (b) Use of Tank wears them again and leaves Healer the staff; a pair of boots put on in town writes no loadout until the hunt opens in it
-- (c) boots off in a hunt's town and Use of Tank, in use: its saved boots go back on
-- (d) the staff on and a hunt opened on Tank: the hero hunts with the staff, and Tank keeps its set at the open and at the end
-- (e) boots off, then Healer put on: Tank, the loadout being left, takes the change
-- (f) the triggers, the grants, nothing leaked
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001794a01';
  v jsonb; v_tank jsonb; v_heal jsonb; v_step record; v_role text; v_sig text;
  sword constant text := 'practice_sword'; shield constant text := 'practice_shield'; staff constant text := 'practice_staff'; boots constant text := 'leather_boots';
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'setup-keeps-gear §5 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'setup-keeps §5-harness: hr_create_character refused: %', v; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) select v_u, 0, i, 1 from unnest(array[sword, shield, staff, boots]) i
      on conflict (user_id, slot, item_id) do update set qty = public.player_inventory.qty + 1;
    /* each step: gear put on or off (equip), a loadout saved or put on, or a hunt opened or ended; then what the two loadouts and the hero hold */
    for v_step in select * from (values
        (1, 'equip', jsonb_build_object('weapon', sword, 'shield', shield, 'boots', null), null, null, null, null),
        (2, 'save',  '{"n": 0, "name": "Tank"}'::jsonb,                                          sword, shield, null, null),
        (3, 'equip', jsonb_build_object('weapon', staff, 'shield', null),                        sword, shield, null, null),
        (4, 'save',  '{"n": 1, "name": "Healer"}'::jsonb,                                        sword, shield, null, staff),
        (5, 'use',   '{"n": 0}'::jsonb,                                                          sword, shield, null, staff),
        (6, 'equip', jsonb_build_object('boots', boots),                                         sword, shield, null, staff),
        (7, 'open',  '{}'::jsonb,                                                                sword, shield, boots, staff),
        (8, 'end',   '{}'::jsonb,                                                                sword, shield, boots, staff),
        (9, 'equip', '{"boots": null}'::jsonb,                                                   sword, shield, boots, staff),
        (10, 'use',  '{"n": 0}'::jsonb,                                                          sword, shield, boots, staff),
        (11, 'equip', jsonb_build_object('weapon', staff, 'shield', null),                       sword, shield, boots, staff),
        (12, 'open', '{}'::jsonb,                                                                sword, shield, boots, staff),
        (13, 'end',  '{}'::jsonb,                                                                sword, shield, boots, staff),
        (14, 'use',  '{"n": 0}'::jsonb,                                                          sword, shield, boots, staff),
        (15, 'equip', '{"boots": null}'::jsonb,                                                  sword, shield, boots, staff),
        (16, 'use',  '{"n": 1}'::jsonb,                                                          sword, shield, null, staff)
      ) q(n, act, arg, t_weapon, t_shield, t_boots, h_weapon) order by n loop
      delete from public.hr_rate_counters where user_id = v_u;
      v := case v_step.act
        when 'equip' then public.hr_apply(v_u, 0, (select version from public.player_state where user_id = v_u and slot = 0), gen_random_uuid(),
          jsonb_build_object('equip', (select coalesce(jsonb_object_agg(d.key, d.value), '{}'::jsonb) from jsonb_each(v_step.arg) d
             where (d.value #>> '{}') is distinct from (select e.item_id from public.player_equipment e where e.user_id = v_u and e.slot = 0 and e.equip_slot = d.key)),
            'journal', '{"kind": "equip", "intent": "equip:setup_keeps"}'::jsonb))
        when 'save' then public.hr_hunt_preset_save(0, (v_step.arg->>'n')::int, v_step.arg->>'name', gen_random_uuid())
        when 'use' then public.hr_hunt_preset_apply(0, (v_step.arg->>'n')::int, gen_random_uuid())
        when 'open' then public.hr_hunt_enter(0, 'mill_cellar', '[]'::jsonb, public.hr_hunt_active_set(v_u, 0), null, gen_random_uuid())
        else '{"ok": true}'::jsonb end;
      if v_step.act = 'end' then
        update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = v_u and ended_at is null;
        update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u;
      end if;
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'setup-keeps §5-harness: step % (%) answered %', v_step.n, v_step.act, v; end if;
      select gear into v_tank from public.player_hunt_presets where user_id = v_u and slot = 0 and preset = 0;
      select gear into v_heal from public.player_hunt_presets where user_id = v_u and slot = 0 and preset = 1;
      if (v_tank->>'weapon', v_tank->>'shield', v_tank->>'boots', v_heal->>'weapon') is distinct from (v_step.t_weapon, v_step.t_shield, v_step.t_boots, v_step.h_weapon) then
        raise exception 'setup-keeps §5: after step % (% %) Tank holds % and Healer %', v_step.n, v_step.act, v_step.arg, v_tank, v_heal; end if;
      if v_step.act = 'use' and (select jsonb_object_agg(e.equip_slot, e.item_id) from public.player_equipment e where e.user_id = v_u and e.slot = 0)
           is distinct from (case when v_step.arg->>'n' = '0' then v_tank else v_heal end) then
        raise exception 'setup-keeps §5: step % put on another set than the loadout''s', v_step.n; end if;
      if v_step.n = 12 and (select item_id from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'weapon') is distinct from staff then
        raise exception 'setup-keeps §5(d): the hunt did not open in the worn set'; end if;
    end loop;
    raise exception using errcode = 'HRKG4', message = 'setup-keeps §5 complete - rolling back';
  exception when sqlstate 'HRKG4' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (f)
  if exists (select 1 from pg_trigger where not tgisinternal and tgname in ('hr_setup_gear_follow', 'hr_setup_piece_follow'))
     or (select count(*) from pg_trigger where tgrelid = 'public.hunt_sessions'::regclass and tgname in ('hr_setup_gear_open', 'hr_setup_gear_close')) <> 2 then
    raise exception 'setup-keeps §5(f): the triggers are not this file''s'; end if;
  foreach v_sig in array array['public.hr_setup_arm(jsonb)', 'public.hr_setup_gear_write(uuid,integer)', 'public.hr_setup_gear_follow()'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_sig, 'execute') then
        raise exception 'setup-keeps §5(f): % is executable by %', v_sig, v_role; end if;
    end loop;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_preset_apply(integer,integer,uuid)', 'execute') then
    raise exception 'setup-keeps §5(f): a signed-in client lost Use'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.player_hunt_presets where user_id = v_u) then
    raise exception 'setup-keeps §5(f): a probe row leaked'; end if;
  raise notice 'setup-keeps-gear: a loadout is written by Save and by the hunts played in it, never by another role''s set; all green';
end $chk$;
