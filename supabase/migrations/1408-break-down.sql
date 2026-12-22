-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1408-break-down.sql — BREAK DOWN: A FREE RARE BECOMES PARTS OF THE GROUND ITS TRAIT CALLS HOME (lane/hunt-drops,
--   2026-12-20; the approved drops redesign; 13-security-list.md S-138; the rule is src/core/break-down.js).
--
-- STATUS: supabase/migration-notes/1408-break-down.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1407-hunt-drops-carry-over-catalogue.generated.sql (the parts of the new Traits' homes).
--   It restates NO existing body: every function here is new, so no pin of another file moves. Applied as ONE transaction by the apply
--   tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE SWITCHES ─────────────────────────────────────────────────────────────
-- `trait_pieces` (1071; off, pieces_dark) and `piece_break` (this file's; off, not_open), both read on every call. LIVE AT APPLY:
--   `piece_break` is inserted true (on conflict do nothing, so a re-apply never flips a switch someone moved).
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- WHAT. One of the account's free pieces is destroyed and the pressing hero's bag gains what carrying it over would spend: for each Trait
--   partsBase + its rank parts of that Trait's home ground (hr_carry_need, the one count both verbs read).
-- WHICH PART. One kind a home: the ground's parts in byte order, the one at (the piece id's last 24 bits) mod their count. The server minted
--   the id when the piece dropped, so nothing the player sends picks the part, and the screen says the exact part before the press.
-- REFUSED (hr_carry_piece_refusal, the carry's own rule): a Signature, a worn piece, one the market holds, one with no Trait. Also a hero out
--   hunting (hunt_open: its bag is the hunt's) and another account's piece (unknown_piece).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- INTERNAL (owner only): hr_piece_break_parts(trait_pieces) -> jsonb { item: qty }, or null for a Trait no catalogue row knows.
-- hr_piece_break(p_slot int, p_piece uuid, p_idem uuid) -> jsonb   authenticated, DESTROYS A PIECE, MINTS PARTS. Refusals: not_signed_in ·
--   pieces_dark · not_open · bad_slot · bad_idem · bad_piece · rate_limited · intent_in_flight / intent_mismatch · no_character · hunt_open ·
--   unknown_piece · signature · piece_worn · piece_escrowed · no_trait · bad_trait · hr_apply's own. Ok: hr_apply's envelope (rule 11) ||
--   { broke: { item: qty } }; a replay answers the envelope and breaks nothing.
-- JOURNAL: one player_ledger row through hr_apply, kind equip, intent piece_break:<piece>, meta { reason, piece, base, slot, il, rarity, traits,
--   ground, parts }.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- LOCK ORDER: the hero (hr_hunt_lock) -> the piece row (for update) -> hr_apply: the sale's, the carry's and the reroll's order. The key:
--   hr_intent_replay before the gate and again under the hero's lock; hr_apply claims it on the verb name piece_break:<piece>. The delete and
--   the credit are ONE subtransaction: a refused credit puts the piece back. Two heroes of the account pressing one piece: the second waits
--   on the row and finds it gone (unknown_piece).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- One authenticated verb naming a slot, a piece id and a key, reaching only the caller's own heroes and pieces (auth.uid()). No gold moves.
--   Parts are minted only by destroying a piece the server rolled, at most once a piece (the row is gone in the same transaction). Their bids sum
--   to under the store's bid for the piece at every item Level and rank (tests/break-down.mjs BD-2), so breaking is never a richer sale that
--   walks round the store's day fuse. A pending reroll offer goes with the piece (trait_rerolls on delete cascade). ON THE PRE-EA SECURITY
--   LIST (S-138).
-- COST: off the settle path. A press is one hero lock, one key, one piece row and one hr_apply.
-- REVERSIBLE: flip `piece_break` false. A piece already broken stays broken; its ledger row holds it whole.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.trait_pieces') is null or to_regclass('public.hr_carry_parts') is null
     or to_regprocedure('public.hr_carry_need(jsonb)') is null or to_regprocedure('public.hr_carry_piece_refusal(public.trait_pieces)') is null
     or to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null then
    raise exception 'PRECONDITION: the piece table, the carry rule and the lever rule first (1071, 1130, 1144)'; end if;
end $mig$;

insert into public.hr_flags (key, enabled) values ('piece_break', true) on conflict (key) do nothing;

-- ── §1 WHAT A PIECE BREAKS INTO ──────────────────────────────────────────────
create or replace function public.hr_piece_break_parts(p_piece public.trait_pieces)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_need jsonb; g record; v_ids text[]; v_bits int; v_it text; v_out jsonb := '{}'::jsonb;
begin
  -- BREAK-DOWN (1408-break-down.sql; src/core/break-down.js breakParts is its twin): hr_carry_need's count a home ground, all of one part, the
  -- ground's parts in byte order at (the id's last 24 bits) mod their count.
  v_need := public.hr_carry_need(p_piece.traits);
  if v_need is null or v_need = '{}'::jsonb then return null; end if;
  v_bits := ('x' || right(replace(p_piece.id::text, '-', ''), 6))::bit(24)::int;
  for g in select e.key as ground, e.value::int as need from jsonb_each_text(v_need) e loop
    select array_agg(p.item_id order by p.item_id collate "C") into v_ids from public.hr_carry_parts p where p.hunt_id = g.ground;
    if v_ids is null or g.need < 1 then return null; end if;
    v_it := v_ids[1 + v_bits % array_length(v_ids, 1)];
    v_out := v_out || jsonb_build_object(v_it, coalesce((v_out->>v_it)::int, 0) + g.need);
  end loop;
  return v_out;
end $fn$;
revoke execute on function public.hr_piece_break_parts(public.trait_pieces) from public, anon, authenticated, service_role;

-- ── §2 THE VERB ──────────────────────────────────────────────────────────────
create or replace function public.hr_piece_break(p_slot int, p_piece uuid, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'piece_break';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_parts jsonb; v_a jsonb;
begin
  -- BREAK-DOWN (1408-break-down.sql §2): one free piece of the account, destroyed for its home ground's parts into hero p_slot's bag.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('piece_break') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  v_verb := 'piece_break:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on the lock answers the first one's decision.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): a hero with a hunt open has its bag in the hunt; nothing is put in it from town
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  v_r := public.hr_carry_piece_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_parts := public.hr_piece_break_parts(v_p);
  if v_parts is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_trait')); end if;
  -- THE BREAK: the row first (so the envelope hr_apply answers no longer holds it), then the parts; a refused credit undoes the delete
  begin
    delete from public.trait_pieces where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'items', v_parts,
             'journal', jsonb_build_object('kind', 'equip', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot,
                                                                      'il', v_p.item_level, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                                                      'ground', v_p.hunt_id, 'depth', v_p.depth, 'found_by', v_p.found_slot,
                                                                      'at_ms', v_p.at_ms, 'parts', v_parts))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRB01', message = 'piece_break: hr_apply refused'; end if;
    -- A KEY THIS CALL DID NOT DECIDE breaks nothing (never reached while the read above holds under the lock): the piece goes back too.
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRB02', message = 'piece_break: replayed'; end if;
  exception
    when sqlstate 'HRB01' then return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HRB02' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a || jsonb_build_object('broke', v_parts);   -- hr_apply's envelope (rule 11): the piece gone, the parts in the bag
end $fn$;

-- ── §3 THE GRANTS AND THE CLIENT SURFACE ─────────────────────────────────────
do $mig$
declare v_role text;
begin
  revoke execute on function public.hr_piece_break(integer, uuid, uuid) from public, anon, service_role;
  grant execute on function public.hr_piece_break(integer, uuid, uuid) to authenticated;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_piece_break(integer, uuid, uuid) from %I', v_role);
      execute format('revoke all on function public.hr_piece_break_parts(public.trait_pieces) from %I', v_role);
    end if;
  end loop;
  if to_regclass('public.hr_gm_wall_allow') is not null then
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_piece_break', 'its own pieces') on conflict (rpc) do update set why = excluded.why;
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_piece_break';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_break', 'p_slot integer, p_piece uuid, p_idem uuid', 'authenticated',
   'added 1408-break-down.sql (lane/hunt-drops): ITEMS - destroys one of the account''s free Trait pieces and mints 2 + rank parts of its Trait''s home ground into the hero''s bag, once a piece; no gold; dark (trait_pieces, piece_break)');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the rule over every Trait the catalogue knows, rank 1 to 3: one part kind, 2 + rank of it, the ground's own. (b) dark answers pieces_dark or
--     not_open and keeps the piece. (c) lit: a worn, a listed and another account's piece refused; a free one gone, its parts in the bag, one ledger
--     row; the replay moves nothing; a second key finds no piece. (d) the grants.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000007141408'; v_o constant uuid := '000000c0-0000-4000-a000-000007141409';
  v_k constant uuid := '000000c0-0000-4000-a000-000007141410';
  v jsonb; v_rows int := 0; r record; v_p public.trait_pieces%rowtype; v_id uuid; v_x uuid; v_need jsonb; v_parts jsonb; v_t text; v_g text; v_b text; v_n bigint;
begin
  begin
    for r in select t.trait_id, t.source, k.rank from public.hr_piece_traits t cross join generate_series(1, 3) as k(rank) loop
      v_p := null; v_p.id := gen_random_uuid();
      v_p.traits := jsonb_build_array(jsonb_build_object('id', r.trait_id, 'rank', r.rank));
      v_need := public.hr_carry_need(v_p.traits); v_parts := public.hr_piece_break_parts(v_p);
      if v_parts is null or (select count(*) from jsonb_object_keys(v_parts)) <> 1
         or (select sum(e.value::int) from jsonb_each_text(v_parts) e) is distinct from (v_need->>r.source)::int
         or not exists (select 1 from jsonb_object_keys(v_parts) i(id) join public.hr_carry_parts c on c.item_id = i.id and c.hunt_id = r.source) then
        raise exception 'VERIFY(a): % rank % breaks into %, its carry needs %', r.trait_id, r.rank, v_parts, v_need; end if;
      v_rows := v_rows + 1;
    end loop;
    if v_rows < 3 then raise exception 'VERIFY(a): no Trait in the catalogue'; end if;

    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'break-down §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): hr_create_character refused: %', v; end if;
    select t.trait_id, t.source into v_t, v_g from public.hr_piece_traits t order by t.trait_id limit 1;
    select min(s.item_id) into v_b from public.hr_item_slots s where s.equip_slot = 'weapon';
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_b, 'weapon', 60, 'rare', jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1)), v_g, 0, 1, v_k, 1, 1) returning id into v_id;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_o, 0, v_b, 'weapon', 60, 'rare', jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1)), v_g, 0, 1, v_k, 2, 2) returning id into v_x;
    update public.hr_flags set enabled = false where key = 'trait_pieces';
    if public.hr_piece_break(0, v_id, gen_random_uuid())->>'error' is distinct from 'pieces_dark' then raise exception 'VERIFY(b): dark pieces broke'; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    update public.hr_flags set enabled = false where key = 'piece_break';
    if public.hr_piece_break(0, v_id, gen_random_uuid())->>'error' is distinct from 'not_open' then raise exception 'VERIFY(b): the dark verb answered'; end if;
    update public.hr_flags set enabled = true where key = 'piece_break';
    if not exists (select 1 from public.trait_pieces where id = v_id) then raise exception 'VERIFY(b): a dark break took the piece'; end if;

    if public.hr_piece_break(0, v_x, gen_random_uuid())->>'error' is distinct from 'unknown_piece' then raise exception 'VERIFY(c): another account''s piece'; end if;
    update public.trait_pieces set escrow = 'market' where id = v_id;
    if public.hr_piece_break(0, v_id, gen_random_uuid())->>'error' is distinct from 'piece_escrowed' then raise exception 'VERIFY(c): a listed piece broke'; end if;
    update public.trait_pieces set escrow = null, worn_slot = 0, worn_equip_slot = 'weapon', worn_at = now() where id = v_id;
    if public.hr_piece_break(0, v_id, gen_random_uuid())->>'error' is distinct from 'piece_worn' then raise exception 'VERIFY(c): a worn piece broke'; end if;
    update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = v_id;
    select * into v_p from public.trait_pieces where id = v_id;
    v_parts := public.hr_piece_break_parts(v_p);
    v := public.hr_piece_break(0, v_id, v_k);
    if coalesce(v->>'ok', '') <> 'true' or v->'broke' is distinct from v_parts then raise exception 'VERIFY(c): the break answered %', left(v::text, 300); end if;
    if exists (select 1 from public.trait_pieces where id = v_id) then raise exception 'VERIFY(c): the broken piece is still held'; end if;
    select coalesce(sum(b.qty), 0) into v_n from public.player_inventory b join jsonb_object_keys(v_parts) i(id) on i.id = b.item_id where b.user_id = v_u and b.slot = 0;
    if v_n <> 3 then raise exception 'VERIFY(c): rank 1 gave % parts, not 3', v_n; end if;
    if (select count(*) from public.player_ledger where user_id = v_u and intent = 'piece_break:' || v_id and meta->'parts' = v_parts) <> 1 then
      raise exception 'VERIFY(c): the ledger does not hold the break once'; end if;
    v := public.hr_piece_break(0, v_id, v_k);
    if coalesce(v->>'replayed', '') <> 'true' then raise exception 'VERIFY(c): the replay answered %', left(v::text, 200); end if;
    if public.hr_piece_break(0, v_id, gen_random_uuid())->>'error' is distinct from 'unknown_piece' then raise exception 'VERIFY(c): broken twice'; end if;
    if (select sum(b.qty) from public.player_inventory b join jsonb_object_keys(v_parts) i(id) on i.id = b.item_id where b.user_id = v_u and b.slot = 0) <> 3 then
      raise exception 'VERIFY(c): a replay minted parts'; end if;
    raise exception using errcode = 'HRP08', message = 'probe done';
  exception when sqlstate 'HRP08' then null;
  end;
  if exists (select 1 from public.trait_pieces where user_id in (v_u, v_o)) or exists (select 1 from auth.users where id = v_u) then
    raise exception 'VERIFY(d): a probe row leaked'; end if;
  if not has_function_privilege('authenticated', 'public.hr_piece_break(integer,uuid,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_piece_break(integer,uuid,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_piece_break_parts(public.trait_pieces)', 'execute') then
    raise exception 'VERIFY(d): the grants are wrong'; end if;
  raise notice 'break-down: % Trait and rank pairs, the dark, refused, broken and replayed presses all green', v_rows;
end $$;
