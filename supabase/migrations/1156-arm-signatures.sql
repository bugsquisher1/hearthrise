-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1156-arm-signatures.sql — SIGNATURES ON FOR v0.3.0: the server switch `signatures` lit
--   (lane/cloud-signatures-drop, systems, 2026-12-05; 20-v030-the-roads.md 1.3 the 23, HANDOFFS 2026-12-05 item 5's turn-on order:
--   Imbuements, Traits, Inner Flame, Signatures, each one file).
--
-- STATUS: supabase/migration-notes/1156-arm-signatures.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), LAST of its lane: after 1154-signature-drops-catalogue.generated.sql (what
--   drops), 1155-signature-drops.sql (the land and the read it gates) and 1136-arm-traits.sql (trait_pieces lit: the wear and the sale).
-- EDGE FIRST: deploy the edge that carries this lane BEFORE this apply (src/core/signature-roll.js, hunt-settle.js signatureDropsOf). With
--   the switch off that edge rolls nothing, so deploying first is safe; an older edge over a lit switch would roll nothing either (it reads
--   no signature_drops), so either half alone moves no value.
-- CLIENT: SIGNATURE_RULES.live true rides the same release (the data's twin; the screens read the server's `pieces` section and
--   `hunt_settle.found`, each from the next envelope).
-- MONEY SURFACE: ON THE PRE-EA SECURITY LIST (13-security-list.md S-41). Apply only with that review's GO (CLAUDE.md §2).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- ONE ROW of hr_flags, enabled -> true: signatures (hr_hunt_instance_read hands the instance `signature_drops` true, so the edge builds the
--   roll; hr_trait_pieces_land stops refusing signatures_dark; hr_worn_signature_of hands each member the Signature it wears, so the engine
--   plays it). No table, function, grant, policy, catalogue row or number moves. trait_drops, trait_pieces, inner_flame and personal_loot
--   are NOT touched.
-- What drops: the 20 Signatures of hr_signature_drops, each on its home's kills on its own ground (four on each of Muster Barrows, Hask's
--   Ford, the Slake and the Pyre Field, three on Krell's Hold) and the Hall Fire Wand with Lord Krell's daily prize. The Hearth Chest's
--   three are not in it (their roll is owed).
--
-- ── CONCURRENCY AND IDEMPOTENCY ───────────────────────────────────────────────
-- One UPDATE on one primary key. A read or settle reads hr_flag_on once per call (STABLE): off or on, never half. A window read before the
--   apply and landed after it carries no Signature (its read said off). The UPDATE matches only a row not already on, so a second apply
--   writes nothing: byte-identical. §1 compares every OTHER flag row before and after and refuses if one moved.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- Per settle: each member's worn-Signature read (one indexed probe, as before but lit). A window that finds a Signature writes one row and
--   one journal row (1138's COST: ~8,500 a day at 100x).
--
-- REVERSIBILITY: a later file sets the row back to false. Pieces stay where they are; with the switch off no Signature drops or plays.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS: the switch and every reader it gates are the ones this file was written against ──
do $pre$
declare v_src text;
begin
  if (select count(*) from public.hr_flags where key = 'signatures') <> 1 then
    raise exception 'arm-signatures §0: the signatures row is missing (1071-trait-pieces.sql first)'; end if;
  if to_regclass('public.hr_signature_drops') is null or (select count(*) from public.hr_signature_drops) <> 20 then
    raise exception 'arm-signatures §0: the Signature catalogue is not the 20 settle drops (1154-signature-drops-catalogue.generated.sql first)'; end if;
  if position('hr_flag_on(''signatures'')' in (select prosrc from pg_proc where oid = 'public.hr_worn_signature_of(uuid,integer)'::regprocedure)) = 0
     or position('signatures_dark' in (select prosrc from pg_proc where oid =
          'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)'::regprocedure)) = 0 then
    raise exception 'arm-signatures §0: the worn Signature or the land is not gated on the switch as written (1155-signature-drops.sql first)'; end if;
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure);
  if position('''signature_drops'', public.hr_flag_on(''signatures'')' in v_src) = 0 or position('hr_worn_signature_of' in v_src) = 0 then
    raise exception 'arm-signatures §0: hr_hunt_instance_read does not hand the switch and the worn Signature (1155-signature-drops.sql first)'; end if;
end $pre$;

-- ── §1 THE FLIP (one row; every other flag row compared before and after) ─────
do $mig$
declare v_before text; v_after text;
begin
  v_before := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key <> 'signatures');
  update public.hr_flags set enabled = true where key = 'signatures' and enabled is distinct from true;
  v_after := (select string_agg(key || '=' || enabled::text, ',' order by key) from public.hr_flags where key <> 'signatures');
  if v_before is distinct from v_after then raise exception 'arm-signatures §1: another flag moved (% -> %)', v_before, v_after; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED on the switch as this file leaves it, every probe rolled back ──
-- (a) the row on.
-- (b) THE WORN SIGNATURE, LIT: a hero wearing a Cairn Belt piece on its base plays it.
-- (c) THE LAND, LIT: a good Muster Signature lands once, journalled; a Signature that does not drop is still refused.
-- (d) no probe row leaked.
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000000001139';
  v_ins constant uuid := '000000c0-0000-4000-a000-000000011390';
  v jsonb; v_code text; v_step int; v_d int; v_ok jsonb;
  v_hunt constant text := 'muster_barrows'; v_t0 timestamptz := now() - interval '10 minutes';
begin
  -- (a)
  if not exists (select 1 from public.hr_flags where key = 'signatures' and enabled) then raise exception 'arm-signatures §4(a): signatures is not on'; end if;
  select min(d.step_from) into v_step from public.hr_piece_depths d where d.hunt_id = v_hunt and d.depth = 3;
  v_d := public.hr_piece_depth_of(v_hunt, v_step);
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'arm-signatures §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'arm-signatures §4: hr_create_character refused: %', v; end if;
    -- (b)
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_u, 0, 'belt', 'mithril_belt')
      on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms,
                                     worn_slot, worn_equip_slot, worn_at)
      values (v_u, 0, 'mithril_belt', 'belt', 60, 'signature', 'cairn_belt', v_hunt, v_step, v_d, v_ins, 1, 1, 0, 'belt', now());
    if public.hr_worn_signature_of(v_u, 0) is distinct from 'cairn_belt' then
      raise exception 'arm-signatures §4(b): the worn Cairn Belt plays %', public.hr_worn_signature_of(v_u, 0); end if;
    -- (c)
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'step', v_step, 'top', v_step, 'hi', v_step + 5)::text, true);
    v_ok := jsonb_build_object('rarity', 'signature', 'signature', 'pikemans_gauntlets', 'slot', 'gloves', 'base', 'mithril_gauntlets', 'ground', v_hunt,
                               'mon', 'barrow_pikeman', 'step', v_step, 'depth', v_d, 'il', 60,
                               'at_ms', floor(extract(epoch from now() - interval '1 minute') * 1000)::bigint, 'kill', 77);
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok), 'pity', '{}'::jsonb),
                                     '{"kills": 5, "km": {"barrow_pikeman": 5}}', v_t0, now());
    if jsonb_array_length(v) <> 1 or (select count(*) from public.trait_pieces where user_id = v_u and signature = 'pikemans_gauntlets' and kill_unit = 77) <> 1
       or (select count(*) from public.player_ledger where user_id = v_u and kind = 'trait' and intent = 'signature_piece') <> 1 then
      raise exception 'arm-signatures §4(c): a good Signature landed %', v; end if;
    v_code := null;
    begin
      perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins,
        jsonb_build_object('found', jsonb_build_array(v_ok || '{"kill": 78, "signature": "hearth_masons_cloak", "slot": "cape"}'), 'pity', '{}'::jsonb),
        '{"kills": 5, "km": {"barrow_pikeman": 5}}', v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'piece_signature' then raise exception 'arm-signatures §4(c): a Signature that does not drop answered %', coalesce(v_code, 'ok'); end if;
    perform set_config('hr.danger_window', '', true);
    raise exception using errcode = 'HR139', message = 'arm-signatures §4 complete - rolling back';
  exception when sqlstate 'HR139' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (d)
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u)
     or exists (select 1 from public.player_ledger where user_id = v_u) then
    raise exception 'arm-signatures §4(d): a probe row leaked'; end if;
  raise notice 'arm-signatures: signatures on; a worn Signature plays, a good one lands once, one that does not drop is refused; all green';
end $chk$;
