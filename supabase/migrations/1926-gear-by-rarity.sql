-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1926-gear-by-rarity.sql: A RARE, A VERY RARE AND A SIGNATURE CARRY MORE STATS
--
-- STATUS: supabase/migration-notes/1926-gear-by-rarity.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1071-tp-im-server.sql and 1562-world-boss.sql (hr_perks_of's image).
--
-- WHY (owner 2026-12-23): rare pieces carry a Trait but also more stats, Very Rares even more, Signatures more still.
-- WHAT. hr_perks_of gains one key, `wornRarity` { equip slot: 'rare' | 'very_rare' | 'signature' }: the rarity of each piece the hero wears.
--   The engine turns it into item Levels (src/core/gear-level.js, src/data/gear-steps.js rarityLevels: +10, +20, +30) in the gear part and
--   both defenses. The size lives in the engine's data; no SQL prices, gates or journals with it.
-- NEW: hr_worn_rarity_of(uuid, int), owner-only. A piece counts by the rule its Traits play by (hr_worn_traits_of): worn by this hero, its base
--   the item the slot holds, in no escrow, while the switch trait_pieces is on; {} otherwise.
-- SECURITY (S-266): read only, no verb, no argument from a client, no grant. The rarity is the settle's own record of the find, so a player
--   cannot name one. It raises combat numbers, so XP and drops an hour move: on the pre-EA list. The kill ceilings are per kill and stay.
-- COST: one index read (trait_pieces_worn_once) inside a call the settle already makes. No row and no statement of the settle is added.
-- EDGE: this file before the engine that reads the key. An older engine ignores it; a newer one without it reads plain gear.
-- REVERSIBLE: re-create hr_perks_of without the two lines §1 splices in, then drop hr_worn_rarity_of. No row is written or lost.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_worn_rarity_of(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- GEAR-RARITY (1926-gear-by-rarity.sql): the rarity of each piece hero (p_user, p_slot) wears, by equip slot. hr_worn_traits_of's rule:
  -- its base is the item the slot holds and no escrow holds it. {} while trait_pieces is off, or with none worn.
  if not public.hr_flag_on('trait_pieces') then return '{}'::jsonb; end if;
  return (select coalesce(jsonb_object_agg(p.worn_equip_slot, p.rarity), '{}'::jsonb)
            from public.trait_pieces p
            join public.player_equipment e on e.user_id = p.user_id and e.slot = p.worn_slot and e.equip_slot = p.worn_equip_slot and e.item_id = p.base
           where p.user_id = p_user and p.worn_slot = p_slot and p.escrow is null);
end $fn$;
revoke all on function public.hr_worn_rarity_of(uuid, integer) from public, anon, authenticated, service_role;
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    execute 'revoke all on function public.hr_worn_rarity_of(uuid, integer) from hr_engine'; end if;
end $mig$;

-- ── hr_perks_of, spliced at two exact lines over 1562-world-boss.sql's image ──
do $mig$
declare
  v_def text; v_md5 text; i int; v_n int;
  a constant text[] := array[
    $o$    'temperSteps', public.hr_temper_steps_of(p_user, p_slot),$o$,
    $o$      'temperSteps', 'hero_temper:seated (switch temper_steps)',$o$];
  b constant text[] := array[
    $n$    'temperSteps', public.hr_temper_steps_of(p_user, p_slot),
    -- GEAR-RARITY (1926-gear-by-rarity.sql): the rarity of each worn piece by slot, {} while its switch is off (src/core/gear-level.js).
    'wornRarity', public.hr_worn_rarity_of(p_user, p_slot),$n$,
    $n$      'temperSteps', 'hero_temper:seated (switch temper_steps)',
      'wornRarity', 'trait_pieces:worn (switch trait_pieces)',$n$];
begin
  v_def := replace(pg_get_functiondef('public.hr_perks_of(uuid,integer)'::regprocedure), chr(13), '');
  if strpos(v_def, 'GEAR-RARITY (1926-gear-by-rarity.sql)') > 0 then return; end if;
  v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  if v_md5 is distinct from 'b633dfc26f9b1cb7f08995af53723d62' then
    raise exception 'PIN: hr_perks_of is neither 1562-world-boss.sql''s image nor this file''s: md5 % - another file moved it; re-derive', v_md5; end if;
  for i in 1 .. 2 loop
    v_n := (length(v_def) - length(replace(v_def, a[i], ''))) / length(a[i]);
    if v_n <> 1 then raise exception 'SPLICE: hr_perks_of holds anchor % % times', i, v_n; end if;
    v_def := replace(v_def, a[i], b[i]);
  end loop;
  execute v_def;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), every probe rolled back ──
-- (a) a hero with no piece reads {}; a worn Rare, Very Rare and Signature read by their slots, and only on the hero that wears them.
-- (b) a base that left its slot, a piece in escrow and the switch off each read as plain gear.
-- (c) no client role and no engine role runs the helper. (d) no probe row leaked.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000001818'; v_ins constant uuid := '000000c0-0000-4000-a000-000000018180';
  v_hunt constant text := 'muster_barrows'; v jsonb; v_wpn text; v_belt text; v_neck text; v_step int; v_d int; v_role text; v_want jsonb;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_worn_rarity_of(uuid,integer)', 'execute') then
      raise exception 'gear-by-rarity §4(c): % runs hr_worn_rarity_of', v_role; end if;
  end loop;
  select min(b.item_id) into v_wpn from public.hr_piece_bases b where b.hunt_id = v_hunt and b.slot = 'weapon';
  select min(b.item_id) into v_belt from public.hr_piece_bases b where b.hunt_id = v_hunt and b.slot = 'belt';
  select min(i.item_id) into v_neck from public.hr_item_slots i where i.equip_slot = 'necklace';
  select min(d.step_from) into v_step from public.hr_piece_depths d where d.hunt_id = v_hunt and d.depth = 3;
  v_d := public.hr_piece_depth_of(v_hunt, v_step);
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'gear-by-rarity §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'gear-by-rarity §4: hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    -- (a)
    if public.hr_perks_of(v_u, 0)->'wornRarity' is distinct from '{}'::jsonb then
      raise exception 'gear-by-rarity §4(a): a hero with no piece reads %', public.hr_perks_of(v_u, 0)->'wornRarity'; end if;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id)
      values (v_u, 0, 'weapon', v_wpn), (v_u, 0, 'belt', v_belt), (v_u, 0, 'necklace', v_neck)
      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms,
                                     worn_slot, worn_equip_slot, worn_at)
      values (v_u, 0, v_wpn, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 1}]', null, v_hunt, v_step, v_d, v_ins, 1, 1, 0, 'weapon', now()),
             (v_u, 0, v_belt, 'belt', 60, 'very_rare', '[{"id": "file_breaker", "rank": 1}, {"id": "snuffed", "rank": 1}]', null, v_hunt, v_step, v_d, v_ins, 2, 2, 0, 'belt', now()),
             (v_u, 0, v_neck, 'necklace', 60, 'signature', '[]', 'lurchers_collar', v_hunt, v_step, v_d, v_ins, 3, 3, 0, 'necklace', now());
    v_want := jsonb_build_object('weapon', 'rare', 'belt', 'very_rare', 'necklace', 'signature');
    if public.hr_perks_of(v_u, 0)->'wornRarity' is distinct from v_want then
      raise exception 'gear-by-rarity §4(a): the worn set reads %, want %', public.hr_perks_of(v_u, 0)->'wornRarity', v_want; end if;
    if public.hr_worn_rarity_of(v_u, 1) <> '{}'::jsonb then raise exception 'gear-by-rarity §4(a): another hero reads the pieces'; end if;
    -- (b)
    update public.player_equipment set item_id = (select min(i.item_id) from public.hr_item_slots i where i.equip_slot = 'weapon' and i.item_id <> v_wpn)
     where user_id = v_u and slot = 0 and equip_slot = 'weapon';
    if public.hr_worn_rarity_of(v_u, 0) ? 'weapon' then raise exception 'gear-by-rarity §4(b): a piece whose base left its slot still counts'; end if;
    update public.hr_flags set enabled = false where key = 'trait_pieces';
    if public.hr_worn_rarity_of(v_u, 0) <> '{}'::jsonb then raise exception 'gear-by-rarity §4(b): the switch off still reads pieces'; end if;
    raise exception using errcode = 'HR818', message = 'gear-by-rarity §4 complete - rolling back';
  exception when sqlstate 'HR818' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u) then
    raise exception 'gear-by-rarity §4(d): a probe row leaked'; end if;
  raise notice 'gear-by-rarity: hr_perks_of names the rarity of each worn piece; nothing else moved';
end $chk$;
