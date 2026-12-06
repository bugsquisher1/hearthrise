-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1173-signature-day-fuse.sql — A HERO'S SETTLES LAND AT MOST day_fuse SIGNATURES A UTC DAY: past it the whole settle is
--   refused and journalled (lane/sec-followups, backend architect, 2026-12-06; Security review 2026-12-06 SIG-FLAME R-3, finding F-4, probe SF-6).
--
-- STATUS: supabase/migration-notes/1173-signature-day-fuse.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1157-signature-drops.sql (the land's restatement, whose image §0 pins)
--   and 1172-signature-day-fuse-catalogue.generated.sql (hr_signature_rules, the dial). Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- The dice, the rate and which monster died are the engine's (N-11, N-13): the database re-proves every property a Signature states, never
--   the roll. A buggy or compromised engine lands up to min(window kills, the home's journalled kills, found_max 32) a WINDOW a hero (SF-6),
--   a window as short as one swing, each a store sale of 15,693 to 21,598 gold. Defence in depth: a hero's day holds at most day_fuse.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_trait_pieces_land   SPLICED (marker SIGNATURE-DAY-FUSE), its Signature branch only: before a Signature is written, the hero's Signatures
--   landed by the settle this UTC day (player_ledger kind 'trait', intent 'signature_piece', meta.instance: the land's own rows, never a
--   Hearth Chest's, which carry `chest` and have their own week; since hr_utc_day_start(now())) plus this window's so far must stay at or
--   under hr_signature_rules.day_fuse; past it hr_reject('signature_day_cap', {day, max, signature}): the whole settle is refused (nothing
--   lands), counted on that seat and journalled in hr_rejections by hr_hunt_settle_refused, as every land refusal is. Every other line verbatim.
--   THE DIAL (tools/gen-signature-drops.mjs DAY_FUSE, 32, with its measurement): the busiest hero measured lands 0.149 an hour; a UTC day of
--   24 hunted hours means 3.6, P(32 or more) ~ 1e-19. tests/signature-drops-db.mjs SD-DB-3 holds the dial over the data's rates.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The land runs under the instance lock and every member's hr_hunt_lock, so a hero's count and its insert serialise with every other settle
--   of that hero; the count is read once a call and carried through the window's pieces. The splice is anchored (exactly once, else it
--   raises); a second apply finds the marker and changes nothing (tests/schema-drift.mjs: byte-identical).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Narrower: a forged engine lands at most day_fuse Signatures a hero a UTC day, then every settle of that hero carrying one is refused (six
--   refusals forfeit the hunt, as for any refused window). No client value reaches the count (the server's ledger, the server's clock).
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No row, no table. A call that lands a Signature (one every ~11 hunted hours a hero) reads one rule row and counts one hero's ledger rows
--   of today on player_ledger_user_idx (user_id, slot, at). Every other call runs no new statement.
--
-- EDGE: none. REVERSIBLE: restate the land from §0's pre image (1157's). WIPE: nothing new to wipe.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_signature_rules') is null or not exists (select 1 from public.hr_signature_rules where id and day_fuse >= 1) then
    raise exception 'PRECONDITION: apply 1172-signature-day-fuse-catalogue.generated.sql first (hr_signature_rules.day_fuse)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc
   where oid = to_regprocedure('public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)');
  if v_md5 is null then raise exception 'PIN: hr_trait_pieces_land is missing'; end if;
  if v_md5 is distinct from '434a4dd5e9d31edabde6238240e5a4b5' and v_md5 is distinct from '366e64ace33b093a4d97fcaff67f3644' then
    raise exception 'PIN: hr_trait_pieces_land is neither the image this file splices (434a4dd5, 1157''s) nor its own (366e64ace33b093a4d97fcaff67f3644): md5 % - another file moved it; re-derive', v_md5;
  end if;
end $mig$;

-- ── §1 THE SPLICE (marker SIGNATURE-DAY-FUSE) ────────────────────────────────
do $mig$
declare
  c_sig constant text := 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)';
  v_def text; v_a text; v_n int; a text[]; r text[];
begin
  a := array[
$a$  v_rar   text; v_before bigint; v_after bigint; v_pstep bigint;
$a$,
$a$      -- WRITE IT, ONCE A KILL (the unique key is the kill that made it, a Trait's or a Signature's)
$a$];
  r := array[
$a$  v_rar   text; v_before bigint; v_after bigint; v_pstep bigint;
  v_fuse  int; v_day bigint;  -- SIGNATURE-DAY-FUSE (1173-signature-day-fuse.sql)
$a$,
$a$      -- SIGNATURE-DAY-FUSE (1173-signature-day-fuse.sql; Security 2026-12-06 R-3): this hero's Signatures the settle landed this UTC day
      -- (the land's own journal rows, meta.instance; a Hearth Chest's carry `chest`) and this window's so far, at most day_fuse; past it the
      -- whole settle is refused (an engine bug or compromise, never honest play)
      if v_fuse is null then
        select rl.day_fuse into v_fuse from public.hr_signature_rules rl where rl.id;
        if v_fuse is null then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_signature_rules')); end if;
        select count(*) into v_day from public.player_ledger l
         where l.user_id = p_user and l.slot = p_slot and l.at >= public.hr_utc_day_start(now())
           and l.kind = 'trait' and l.intent = 'signature_piece' and l.meta ? 'instance';
      end if;
      v_day := v_day + 1;
      if v_day > v_fuse then
        perform public.hr_reject('signature_day_cap', jsonb_build_object('day', v_day - 1, 'max', v_fuse, 'signature', s.signature_id)); end if;
      -- WRITE IT, ONCE A KILL (the unique key is the kill that made it, a Trait's or a Signature's)
$a$];
  v_def := replace(pg_get_functiondef(c_sig::regprocedure), chr(13), '');
  if position('SIGNATURE-DAY-FUSE' in v_def) = 0 then
    for i in 1 .. array_length(a, 1) loop
      v_a := replace(a[i], chr(13), '');
      v_n := (length(v_def) - length(replace(v_def, v_a, ''))) / length(v_a);
      if v_n <> 1 then raise exception 'hr_trait_pieces_land: SIGNATURE-DAY-FUSE anchor % matched % times (need 1): the body moved; re-derive', i, v_n; end if;
      v_def := replace(v_def, v_a, replace(r[i], chr(13), ''));
    end loop;
    execute v_def;
  end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the body is this file's post image, and still no client role reaches it;
-- (c) CONTROL: day_fuse of the land's rows dated yesterday, and day_fuse Hearth Chest rows today, count nothing: a good Muster Signature lands,
--     journalled once;
-- (d) THE WINDOW COUNTS ITS OWN: at day_fuse - 1 today, a window of two Signatures is refused, one lands;
-- (b) THE FUSE: the hero's day at day_fuse: the next Signature is refused signature_day_cap, nothing lands;
-- (e) no probe row leaked.
do $chk$
declare
  c_sig constant text := 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)';
  v_u   constant uuid := '000000c0-0000-4000-a000-000000001173';
  v_ins constant uuid := '000000c0-0000-4000-a000-000000011730';
  v_hunt constant text := 'muster_barrows';
  v jsonb; v_code text; v_step int; v_d int; v_ok jsonb; v_fuse int; v_flag boolean; v_t0 timestamptz := now() - interval '10 minutes';
  v_meta constant jsonb := '{"kills": 5, "km": {"barrow_pikeman": 5}}';
begin
  -- (a)
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = c_sig::regprocedure) is distinct from '366e64ace33b093a4d97fcaff67f3644' then
    raise exception '1173 §4(a): hr_trait_pieces_land is not this file''s post image (md5 %)', (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = c_sig::regprocedure); end if;
  if has_function_privilege('anon', c_sig, 'execute') or has_function_privilege('authenticated', c_sig, 'execute') then
    raise exception '1173 §4(a): a client role reaches hr_trait_pieces_land'; end if;
  select day_fuse into v_fuse from public.hr_signature_rules where id;
  select f.enabled into v_flag from public.hr_flags f where f.key = 'signatures';
  select min(d.step_from) into v_step from public.hr_piece_depths d where d.hunt_id = v_hunt and d.depth = 3;
  v_d := public.hr_piece_depth_of(v_hunt, v_step);
  begin
    update public.hr_flags set enabled = true where key = 'signatures';
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '1173 §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1173 §4-harness: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'step', v_step, 'top', v_step, 'hi', v_step + 5)::text, true);
    v_ok := jsonb_build_object('rarity', 'signature', 'signature', 'pikemans_gauntlets', 'slot', 'gloves', 'base', 'mithril_gauntlets', 'ground', v_hunt,
                               'mon', 'barrow_pikeman', 'step', v_step, 'depth', v_d, 'il', 60,
                               'at_ms', floor(extract(epoch from now() - interval '1 minute') * 1000)::bigint, 'kill', 77);
    -- (c) CONTROL first (the journal is append-only, so the day only fills): day_fuse of the land's rows YESTERDAY and day_fuse of a Hearth
    --     Chest's rows today count nothing
    insert into public.player_ledger (at, user_id, slot, kind, intent, item_id, meta)
      select now() - interval '1 day', v_u, 0, 'trait', 'signature_piece', 'mithril_gauntlets', jsonb_build_object('reason', 'signature_piece', 'instance', v_ins, 'probe', g)
        from generate_series(1, v_fuse) g;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
      select v_u, 0, 'trait', 'signature_piece', 'ember_necklace', jsonb_build_object('reason', 'signature_piece', 'chest', 'gold', 'probe', g)
        from generate_series(1, v_fuse) g;
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    if jsonb_array_length(v) <> 1 or (select count(*) from public.trait_pieces where user_id = v_u and kill_unit = 77) <> 1
       or (select count(*) from public.player_ledger where user_id = v_u and kind = 'trait' and intent = 'signature_piece' and not (meta ? 'probe')) <> 1 then
      raise exception '1173 §4(c): with yesterday''s rows and a Chest''s, a good Signature landed %', v; end if;
    -- (d) today at day_fuse - 1 (the piece just landed and day_fuse - 2 more): two in one window are refused, one lands
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
      select v_u, 0, 'trait', 'signature_piece', 'mithril_gauntlets', jsonb_build_object('reason', 'signature_piece', 'instance', v_ins, 'probe', -g)
        from generate_series(1, v_fuse - 2) g;
    v_code := null;
    begin
      perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins,
        jsonb_build_object('found', jsonb_build_array(v_ok || '{"kill": 78}', v_ok || '{"kill": 79}'), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'signature_day_cap' then raise exception '1173 §4(d): two Signatures past the day''s last answered %', coalesce(v_code, 'ok'); end if;
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok || '{"kill": 80}'), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    if jsonb_array_length(v) <> 1 then raise exception '1173 §4(d): the day''s last Signature answered %', v; end if;
    -- (b) THE FUSE: the hero's day now holds day_fuse of the land's rows: the next Signature is refused, nothing lands
    v_code := null;
    begin
      perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok || '{"kill": 81}'), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'signature_day_cap' then raise exception '1173 §4(b): the %th Signature of a hero''s day answered %', v_fuse + 1, coalesce(v_code, 'ok'); end if;
    if exists (select 1 from public.trait_pieces where user_id = v_u and kill_unit = 81) then raise exception '1173 §4(b): a refused land wrote a piece'; end if;
    perform set_config('hr.danger_window', '', true);
    raise exception using errcode = 'HR173', message = '1173 §4 complete - rolling back';
  exception when sqlstate 'HR173' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.danger_window', '', true);
  -- (e)
  if (select f.enabled from public.hr_flags f where f.key = 'signatures') is distinct from v_flag then
    raise exception '1173 §4(e): the probe left the signatures switch moved'; end if;
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u)
     or exists (select 1 from public.player_ledger where user_id = v_u) then
    raise exception '1173 §4(e): a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1173-signature-day-fuse: a hero''s settles land at most % Signatures a UTC day (the land''s own rows), the next refused; all green', v_fuse;
end $chk$;
