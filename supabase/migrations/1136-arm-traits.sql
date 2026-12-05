-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1136-arm-traits.sql — TRAITS ON FOR v0.3.0: the server switches `trait_drops` and `trait_pieces` lit
--   (lane/traits-live, game designer and systems engineer, 2026-12-05; 20-v030-the-roads.md 1.1 "Traits dropping: yes, on open grounds",
--   12-targets.md 8.12 the ruling and V7's reading).
--
-- STATUS: supabase/migration-notes/1136-arm-traits.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (1071-trait-pieces.sql made both
--   switches, OFF; 1072-piece-verbs.sql the wear and the sale; 1074-inner-flame-luck.sql and 1077-worn-imbues.sql restated the read).
-- EDGE FIRST: deploy the edge that carries this lane BEFORE this apply. That edge rolls Rares only (src/data/drop-hours.js DROP_HOURS.rolls
--   ['rare']; the edge live before it rolls ['very_rare', 'rare']), and with the switch off it rolls nothing at all, so deploying it first
--   is safe and no settle between the apply and the deploy can roll a Very Rare on a lit switch (Very Rare is the next patch, 20 1.1).
-- CLIENT: GEAR_STEPS.traitsLive true rides the same release (the data's twin; the screens already read the server's `pieces` section and
--   `hunt_settle.found`, each from the next envelope).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- TWO ROWS of hr_flags, enabled -> true: trait_drops (the settle's Trait roll: hr_hunt_instance_read hands each member its pity and luck
--   and the instance `trait_drops` true, so the edge builds the roll, hunt-settle.js traitDropsOf; hr_trait_pieces_land stops refusing
--   traits_dark) and trait_pieces (the account's `pieces` section, the worn Traits the engine plays, hr_worn_traits_of, a named piece's fixed
--   Trait among them, and the wear and sale verbs, which stop answering pieces_dark). No table, function, grant, policy, catalogue row or
--   number moves. signatures, inner_flame and personal_loot are NOT touched (each has its own turn-on, HANDOFFS 2026-12-05).
-- What rolls: a Rare (one Trait) on the five open grounds with a rollable cell (Muster Barrows, Hask's Ford, the Slake, the Pyre Field,
--   Krell's Hold: 15 Traits), at the ground's rank ceiling (hr_piece_grounds); the staged grounds roll nothing, being closed.
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- One UPDATE on two primary keys. A read, settle or verb reads hr_flag_on once per call (STABLE): off or on, never half. A settle window
--   read before the apply and landed after it carries no `traits` (its read said off) and lands as before; hr_trait_pieces_land is reached
--   only for a member whose commit carries them. The UPDATE matches only a row not already on, so a second apply writes nothing: the second
--   apply is byte-identical. §1 compares every OTHER flag row before and after and refuses if one moved.
--
-- ── EXPLOIT SURFACE DELTA (on the pre-EA Security list with 1071 and 1072, whose S-24 and S-26 cleared the roll and the verbs) ──
-- The land re-proves every piece the engine proposes against the server's catalogues (ground cell, base, item Level, rarity's Trait count,
--   pair rule, rank at the server's depth, the step under the window's ceiling, the instant in the window, one piece a journalled kill, the
--   pity bounded by kills x the ground's step); the wear locks and re-proves owner, escrow, slot and Level; the sale pays the server's price
--   at most sell_day times an account a day, journalled. All proved lit by tests/trait-pieces-db.mjs and tests/piece-verbs-db.mjs.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- Per envelope: the `pieces` section (one indexed read of the account's pieces; empty for most). Per settle: each member's pity read
--   (hero_pity by key) and worn read; a window that finds a piece writes one row, one journal row and the pity row
--   (tests/per-player-cost.mjs --lit measured this inside the shipped baseline, 20 section 5 gate 10).
--
-- REVERSIBILITY: a later file sets both rows back to false. Pieces and pity stay where they are; with the switches off the section reads
--   null, the verbs answer pieces_dark and no worn Trait plays. No begin/commit (CLAUDE.md §2).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: the switches and every reader they gate are the ones this file was written against ──
do $pre$
declare v_src text;
begin
  if (select count(*) from public.hr_flags where key in ('trait_drops', 'trait_pieces')) <> 2 then
    raise exception 'arm-traits §0: the trait_drops / trait_pieces rows are missing (1071-trait-pieces.sql first)'; end if;
  if to_regprocedure('public.hr_trait_drops_of(uuid,integer)') is null or to_regprocedure('public.hr_worn_traits_of(uuid,integer)') is null
     or to_regprocedure('public.hr_trait_pieces_view(uuid,integer)') is null or to_regprocedure('public.hr_piece_wear(integer,uuid,text,uuid)') is null
     or to_regprocedure('public.hr_piece_sell(integer,uuid,bigint,uuid)') is null
     or to_regprocedure('public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)') is null then
    raise exception 'arm-traits §0: a Trait piece reader or verb is missing (1071, 1072 first)'; end if;
  if position('hr_flag_on(''trait_drops'')' in (select prosrc from pg_proc where oid = 'public.hr_trait_drops_of(uuid,integer)'::regprocedure)) = 0
     or position('hr_flag_on(''trait_pieces'')' in (select prosrc from pg_proc where oid = 'public.hr_worn_traits_of(uuid,integer)'::regprocedure)) = 0
     or position('hr_flag_on(''trait_pieces'')' in (select prosrc from pg_proc where oid = 'public.hr_trait_pieces_view(uuid,integer)'::regprocedure)) = 0
     or position('hr_flag_on(''trait_pieces'')' in (select prosrc from pg_proc where oid = 'public.hr_piece_wear(integer,uuid,text,uuid)'::regprocedure)) = 0
     or position('hr_flag_on(''trait_pieces'')' in (select prosrc from pg_proc where oid = 'public.hr_piece_sell(integer,uuid,bigint,uuid)'::regprocedure)) = 0
     or position('traits_dark' in (select prosrc from pg_proc where oid =
          'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)'::regprocedure)) = 0 then
    raise exception 'arm-traits §0: a reader or verb is not gated on its switch as written'; end if;
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure);
  if position('''trait_drops'', public.hr_flag_on(''trait_drops'')' in v_src) = 0 or position('hr_worn_traits_of' in v_src) = 0
     or position('hr_trait_drops_of' in v_src) = 0 then
    raise exception 'arm-traits §0: hr_hunt_instance_read does not hand the switch, the worn Traits and the roll''s inputs'; end if;
  if (select count(*) from public.hr_piece_grounds where hunt_id in ('muster_barrows', 'hasks_ford', 'the_slake', 'pyre_field', 'krells_hold')
        and max_rank >= 1 and pity_step_rare > 0) <> 5 then
    raise exception 'arm-traits §0: the five open Trait grounds are not in the server''s piece catalogue (1071-trait-pieces-catalogue.generated.sql)'; end if;
end $pre$;

-- ── §1 THE FLIP (two rows; every other flag row compared before and after) ─────
do $mig$
declare v_before text; v_after text;
begin
  v_before := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key not in ('trait_drops', 'trait_pieces'));
  update public.hr_flags set enabled = true where key in ('trait_drops', 'trait_pieces') and enabled is distinct from true;
  v_after := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key not in ('trait_drops', 'trait_pieces'));
  if v_before is distinct from v_after then raise exception 'arm-traits §1: another flag moved (% -> %)', v_before, v_after; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED on the switches as this file leaves them, every probe rolled back ──
-- (a) both rows on.
-- (b) THE READERS, LIT: a fresh hero's roll inputs are its pity (none yet) and no luck while the flame is dark; its section is an empty
--     list with the day's sales; a Rare it wears plays its Trait while its base sits in the slot, and no Signature plays (still dark).
-- (c) THE VERBS, LIT: the wear and the sale answer past their switch (an unknown piece, a worn piece), never pieces_dark.
-- (d) THE LAND, LIT: a good Rare of Muster's weapon cell lands once, journalled; a piece off the scale is still refused traits_ground.
-- (e) no probe row leaked.
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000000001136';
  v_ins constant uuid := '000000c0-0000-4000-a000-000000011360';
  v jsonb; v_code text; v_wpn text; v_step int; v_d int; v_p uuid; v_ok jsonb;
  v_hunt constant text := 'muster_barrows'; v_t0 timestamptz := now() - interval '10 minutes';
begin
  -- (a)
  if (select count(*) from public.hr_flags where key in ('trait_drops', 'trait_pieces') and enabled) <> 2 then
    raise exception 'arm-traits §4(a): a Trait switch is not on'; end if;
  select min(b.item_id) into v_wpn from public.hr_piece_bases b where b.hunt_id = v_hunt and b.slot = 'weapon';
  select min(d.step_from) into v_step from public.hr_piece_depths d where d.hunt_id = v_hunt and d.depth = 3;
  if v_wpn is null or v_step is null then raise exception 'arm-traits §4: Muster has no weapon base or no depth 3 in the catalogue'; end if;
  v_d := public.hr_piece_depth_of(v_hunt, v_step);
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'arm-traits §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'arm-traits §4(b): hr_create_character refused: %', v; end if;
    -- (b) the readers
    v := public.hr_trait_drops_of(v_u, 0);
    if v is null or v->'pity' is distinct from '{"rare": 0, "very_rare": 0}'::jsonb
       or (v->>'luck_pm')::int is distinct from (case when public.hr_flag_on('inner_flame') then (v->>'luck_pm')::int else 0 end) then
      raise exception 'arm-traits §4(b): a fresh hero''s roll reads %', v; end if;
    v := public.hr_trait_pieces_view(v_u, 0);
    if v is null or v->'pieces' is distinct from '[]'::jsonb or jsonb_typeof(v->'sell_left') <> 'number' then
      raise exception 'arm-traits §4(b): a fresh account''s section reads %', v; end if;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'weapon', v_wpn)
      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms,
                                     worn_slot, worn_equip_slot, worn_at)
      values (v_u, 0, v_wpn, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 1}]', v_hunt, v_step, v_d, v_ins, 1, 1, 0, 'weapon', now())
      returning id into v_p;
    if public.hr_worn_traits_of(v_u, 0) is distinct from '[{"id": "file_breaker", "rank": 1}]'::jsonb then
      raise exception 'arm-traits §4(b): the worn Rare plays %', public.hr_worn_traits_of(v_u, 0); end if;
    if jsonb_array_length(public.hr_trait_pieces_view(v_u, 0)->'pieces') <> 1 then
      raise exception 'arm-traits §4(b): the section does not list the piece: %', public.hr_trait_pieces_view(v_u, 0); end if;
    if public.hr_worn_signature_of(v_u, 0) is not null and not public.hr_flag_on('signatures') then
      raise exception 'arm-traits §4(b): a Signature plays while signatures is dark'; end if;
    -- (c) the verbs answer past their switch
    v := public.hr_piece_wear(0, '000000c0-0000-4000-a000-000000011361', null, gen_random_uuid());
    if v->>'error' is distinct from 'unknown_piece' then raise exception 'arm-traits §4(c): the wear of an unknown piece answered %', v; end if;
    v := public.hr_piece_sell(0, v_p, 1, gen_random_uuid());
    if v->>'error' is distinct from 'piece_worn' then raise exception 'arm-traits §4(c): the sale of a worn piece answered %', v; end if;
    -- (d) the land
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'step', v_step, 'top', v_step, 'hi', v_step + 5)::text, true);
    v_ok := jsonb_build_object('rarity', 'rare', 'slot', 'weapon', 'base', v_wpn, 'traits', '[{"id": "file_breaker", "rank": 1}]'::jsonb, 'ground', v_hunt,
                               'step', v_step, 'depth', v_d, 'il', 60, 'at_ms', floor(extract(epoch from now() - interval '1 minute') * 1000)::bigint, 'kill', 77);
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok), 'pity', '{"rare": 0}'::jsonb),
                                     '{"kills": 5}', v_t0, now());
    if jsonb_array_length(v) <> 1 or (select count(*) from public.trait_pieces where user_id = v_u and kill_unit = 77) <> 1
       or (select count(*) from public.player_ledger where user_id = v_u and kind = 'trait' and intent = 'trait_piece') <> 1 then
      raise exception 'arm-traits §4(d): a good Rare landed %', v; end if;
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'tier', true)::text, true);
    v_code := null;
    begin
      perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok || '{"kill": 90}'), 'pity', '{}'::jsonb),
                                          '{"kills": 5}', v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'traits_ground' then raise exception 'arm-traits §4(d): a piece off the scale answered %', coalesce(v_code, 'ok'); end if;
    perform set_config('hr.danger_window', '', true);
    raise exception using errcode = 'HR136', message = 'arm-traits §4 complete - rolling back';
  exception when sqlstate 'HR136' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (e)
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u)
     or exists (select 1 from public.hero_pity where user_id = v_u) then
    raise exception 'arm-traits §4(e): a probe row leaked'; end if;
  raise notice 'arm-traits: trait_drops and trait_pieces on; the roll''s inputs, the section, a worn Rare, the wear, the sale and the land answer lit; all green';
end $chk$;
