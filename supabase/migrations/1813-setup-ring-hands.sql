-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1813-setup-ring-hands.sql: A LOADOUT'S RINGS FIT EITHER HAND
--
-- STATUS: supabase/migration-notes/1813-setup-ring-hands.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1794-setup-keeps-gear.sql, whose hr_hunt_preset_apply is restated here.
--
-- WHY. An equip puts a ring on the first free hand, so two loadouts end up holding one pair of rings the opposite way round. Equip Loadout then asked
--   the bag for each ring, found neither (both are worn) and refused missing_item; Carry On, which puts the last hunt's loadout on, refused with it.
--   One shared ring on the other hand was enough (played 2026-12-23: a worn Copper Ring and Seam Jasper Band, saved the other way round).
-- WHAT. In town, before the loadout is compared with the worn set, its two rings are read the other way round when that leaves more hands as they are.
--   The worn pair turned is no change; a shared ring stays on and only the other one moves. A tie keeps the saved hands. The saved row is not written.
-- UNCHANGED: every other slot, the mid-hunt swap of the bar (it moves no gear), the refusals and their order. hr_apply still proves every item and
--   piece that moves (bag, owner, escrow, worn elsewhere, slot, Level).
-- SECURITY: no new verb, argument, grant or table. One read of the hero's own two ring rows. It can only make the change asked of hr_apply smaller.
-- EDGE: none. CLIENT: Loadouts reads the pair the same way (loadout-bar.js onHands); an older client only keeps its button off, as before.
-- REVERSIBLE: restate hr_hunt_preset_apply from 1794.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN: 1794's image, or this file's own on a second apply ──
do $mig$
declare v_src text;
begin
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_hunt_preset_apply(integer,integer,uuid)');
  if v_src is null or (md5(v_src) <> 'bd1465fecc17ec8703b554af7a06581c' and strpos(v_src, 'SETUP-RINGS (1813-setup-ring-hands.sql)') = 0) then
    raise exception 'PIN: hr_hunt_preset_apply is neither 1794-setup-keeps-gear.sql''s nor this file''s (md5 %): another file moved it; re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 USE: 1794's body, one passage more ──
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
  -- SETUP-RINGS (1813-setup-ring-hands.sql): a ring fits either hand, so a setup's two rings go on whichever way leaves more of them where they
  -- are. A setup saved with the worn pair the other way round is no change, and a shared ring stays on.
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
  -- THE RINGS (SETUP-RINGS): the saved pair as it is, or the other way round when that leaves more hands as they are; the saved row is untouched.
  select w.gear, w.pieces into v_p.gear, v_p.pieces
    from (values (0, v_p.gear, v_p.pieces),
                 (1, v_p.gear   || jsonb_build_object('ring1', v_p.gear->'ring2',   'ring2', v_p.gear->'ring1'),
                     v_p.pieces || jsonb_build_object('ring1', v_p.pieces->'ring2', 'ring2', v_p.pieces->'ring1'))) w(turned, gear, pieces)
   order by (select count(*) from unnest(array['ring1', 'ring2']) h(hand)
              left join public.player_equipment e on e.user_id = v_uid and e.slot = p_slot and e.equip_slot = h.hand
             where case when jsonb_typeof(w.pieces->h.hand) = 'string'
                        then exists (select 1 from public.trait_pieces tp where tp.user_id = v_uid and tp.worn_slot = p_slot
                                       and tp.worn_equip_slot = h.hand and tp.base = e.item_id and tp.id::text = w.pieces->>h.hand)
                        else (w.gear->>h.hand) is not distinct from e.item_id end) desc, w.turned
   limit 1;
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

-- ── §2 GRANTS: as they were ──
revoke execute on function public.hr_hunt_preset_apply(int, int, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_preset_apply(int, int, uuid) to authenticated;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──
-- One hero at Level 30, its rings and the loadout Pair's written for each case, then Pair used: what the server moved, and the hands after.
--   (a) the worn pair saved the other way round: nothing moves     (b) one shared ring on the other hand: it stays, the bag's goes on the free one
--   (c) one ring, saved on the other hand: nothing moves           (d) nothing shared, or one shared where it was saved: the saved hands
--   (e) the new ring is in no bag: missing_item by name, nothing moved     (f) a Rare saved on the other hand: nothing moves
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001813a01';
  v jsonb; v_c record; v_piece uuid; v_pcs jsonb; v_after text[];
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'setup-ring-hands §3 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'setup-rings §3-harness: hr_create_character refused: %', v; end if;
    update public.player_state set level_xp = 100000000 where user_id = v_u and slot = 0;
    v := public.hr_hunt_preset_save(0, 0, 'Pair', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'setup-rings §3-harness: hr_hunt_preset_save refused: %', v; end if;
    for v_c in select * from (values
        ('a', 'copper_ring', 'seam_jasper_band', 'seam_jasper_band', 'copper_ring',   null,                                '{}',                                              'copper_ring',   'seam_jasper_band'),
        ('b', 'copper_ring', 'seam_jasper_band', 'seam_jasper_band', 'banded_signet', array['banded_signet'],               '{"ring1": "banded_signet"}',                      'banded_signet', 'seam_jasper_band'),
        ('c', 'copper_ring', null,               null,               'copper_ring',   null,                                '{}',                                              'copper_ring',   null),
        ('d', 'copper_ring', 'seam_jasper_band', 'banded_signet',    'flint_ring',    array['banded_signet', 'flint_ring'], '{"ring1": "banded_signet", "ring2": "flint_ring"}', 'banded_signet', 'flint_ring'),
        ('d', 'copper_ring', 'seam_jasper_band', 'copper_ring',      'banded_signet', array['banded_signet'],               '{"ring2": "banded_signet"}',                      'copper_ring',   'banded_signet'),
        ('d', 'copper_ring', 'copper_ring',      'banded_signet',    'copper_ring',   array['banded_signet'],               '{"ring1": "banded_signet"}',                      'banded_signet', 'copper_ring'),
        ('e', 'copper_ring', 'seam_jasper_band', 'seam_jasper_band', 'banded_signet', null,                                null,                                              'copper_ring',   'seam_jasper_band'),
        ('f', 'copper_ring', 'seam_jasper_band', 'seam_jasper_band', 'copper_ring',   null,                                '{}',                                              'copper_ring',   'seam_jasper_band')
      ) q(id, worn1, worn2, saved1, saved2, bag, moved, after1, after2) loop
      delete from public.hr_rate_counters where user_id = v_u;
      delete from public.player_equipment where user_id = v_u and equip_slot in ('ring1', 'ring2');
      delete from public.player_inventory where user_id = v_u and item_id in ('copper_ring', 'seam_jasper_band', 'banded_signet', 'flint_ring');
      insert into public.player_equipment (user_id, slot, equip_slot, item_id)
        select v_u, 0, w.hand, w.item from (values ('ring1', v_c.worn1), ('ring2', v_c.worn2)) w(hand, item) where w.item is not null;
      insert into public.player_inventory (user_id, slot, item_id, qty) select v_u, 0, i, 1 from unnest(v_c.bag) i;
      v_pcs := '{}'::jsonb;
      if v_c.id = 'f' then
        insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
          values (v_u, 0, 'seam_jasper_band', 'ring', 30, 'rare', (select jsonb_build_array(jsonb_build_object('id', min(t.trait_id), 'rank', 1)) from public.hr_piece_traits t where t.slot = 'ring'), 'mill_cellar', 1, 1, gen_random_uuid(), 1, 1000, 0, 'ring2', now()) returning id into v_piece;
        v_pcs := jsonb_build_object('ring1', v_piece::text);
      end if;
      update public.player_hunt_presets set pieces = v_pcs, gear = (select coalesce(jsonb_object_agg(e.equip_slot, e.item_id) filter (where e.equip_slot not in ('ring1', 'ring2')), '{}'::jsonb)
             from public.player_equipment e where e.user_id = v_u and e.slot = 0)
           || jsonb_strip_nulls(jsonb_build_object('ring1', v_c.saved1, 'ring2', v_c.saved2)) where user_id = v_u and slot = 0 and preset = 0;
      v := public.hr_hunt_preset_apply(0, 0, gen_random_uuid());
      if v_c.moved is null then
        if v->>'error' is distinct from 'missing_item' or v->>'item' is distinct from v_c.saved2 then raise exception 'setup-rings §3(%): a ring in no bag answered %', v_c.id, v; end if;
      elsif coalesce(v->>'ok', '') <> 'true' or v->'worn' is distinct from v_c.moved::jsonb then
        raise exception 'setup-rings §3(%): worn % and %, saved % and %: answered %, wanted %', v_c.id, v_c.worn1, v_c.worn2, v_c.saved1, v_c.saved2, v, v_c.moved; end if;
      v_after := array[(select item_id from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'ring1'),
                       (select item_id from public.player_equipment where user_id = v_u and slot = 0 and equip_slot = 'ring2')];
      if v_after is distinct from array[v_c.after1, v_c.after2] then raise exception 'setup-rings §3(%): the hands after are %', v_c.id, v_after; end if;
      if v_c.id = 'f' and not exists (select 1 from public.trait_pieces where id = v_piece and worn_slot = 0 and worn_equip_slot = 'ring2') then
        raise exception 'setup-rings §3(f): the Rare left its hand'; end if;
    end loop;
    raise exception using errcode = 'HRRH3', message = 'setup-rings §3 complete - rolling back';
  exception when sqlstate 'HRRH3' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if not has_function_privilege('authenticated', 'public.hr_hunt_preset_apply(integer,integer,uuid)', 'execute') then
    raise exception 'setup-rings §3: a signed-in client lost Use'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u) then
    raise exception 'setup-rings §3: a probe row leaked'; end if;
  raise notice 'setup-ring-hands: a loadout''s rings go on whichever way leaves more of them where they are; all green';
end $chk$;
