-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2833-signature-upgrade.sql — A SIGNATURE WEAPON TAKES A BETTER WEAPON'S LEVEL AND STATS (claude/project-thread-j8kh6k,
--   2026-12-24; Tyler the same day: yes to upgrading every Signature weapon for gold; 13-security-list.md S-375; the rule is
--   src/core/signature-upgrade.js).
--
-- STATUS: supabase/migration-notes/2833-signature-upgrade.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2830 and 2831, BEFORE the hr-accrue deploy; 2834 goes after that deploy, whatever its number says. It restates NO existing
--   body: every function here is new, so no pin of another file moves. The carry's own refusal (hr_carry_piece_refusal) is left alone on
--   purpose: Break Down (1408) and the Hearth Mold (2672) read it to keep a Signature safe. Applied as ONE transaction by the apply tool;
--   never begin/commit here. Ends with its §4 self-check.
--
-- ── THE SWITCHES ─────────────────────────────────────────────────────────────
-- `trait_pieces` (1071; off, pieces_dark) and `signature_upgrade` (this file's; off, not_open), both read on every call. LIVE AT APPLY:
--   inserted true (on conflict do nothing, so a re-apply never flips a switch someone moved).
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- WHAT. One of the account's Signature weapons takes the item and item Level of one plain weapon of its own kind and a HIGHER item Level. That
--   weapon is used up (the hero's bag first, then Storage) and the fee is burned. The Signature's id, name, effect, icon and row stay: only
--   `base` and `item_level` change. A Signature carries no Trait, so none is lost; tempering is the hero's weapon slot's and never the piece's.
-- NOT PLAIN, never used up: another Signature's item, a weapon that always carries a Trait (hr_piece_fixed: the Tower's), a carry part. A Rare,
--   Very Rare or Hearthforged weapon is a piece (trait_pieces), not an item in a bag, so it cannot be named here at all.
-- THE PRICE: hr_signature_upgrade_fee(item Level of the weapon used), the one place it is stated. ITS TWIN: signature-upgrade.js upgradeFee.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- INTERNAL (owner only): hr_signature_upgrade_fee(int) -> bigint · hr_signature_upgrade_refusal(trait_pieces) -> jsonb or null ·
--   hr_signature_upgrade_target(trait_pieces, base) -> jsonb { ok, il, fee } or the weapon's refusal.
-- hr_signature_upgrade(p_slot int, p_piece uuid, p_base text, p_fee bigint, p_idem uuid) -> jsonb   authenticated, BURNS GOLD AND A WEAPON.
--   Refusals: not_signed_in · pieces_dark · not_open · bad_slot · bad_idem · bad_piece · bad_base · bad_quote · rate_limited · intent_in_flight /
--   intent_mismatch · no_character · hunt_open · unknown_piece · not_signature · not_weapon · piece_worn · piece_stored · piece_escrowed ·
--   unknown_item · wrong_kind · not_plain · no_item_level · not_higher · item_locked { item } (the weapon) or { item_id, piece } (the Signature) ·
--   no_base · quote_changed { fee } · hr_apply's own (insufficient_gold).
--   Ok: hr_apply's envelope (rule 11); a replay answers the envelope and moves nothing.
-- JOURNAL: one player_ledger row through hr_apply, kind shop, intent signature_upgrade:<piece>:<base>, meta { reason, piece, signature, from, to,
--   fee, took }.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- LOCK ORDER: the hero (hr_hunt_lock) -> the account's Storage key -> the piece row (for update) -> bag and Storage rows -> the purse in hr_apply:
--   the carry's order. The key: hr_intent_replay before the gate and again under the hero's lock; hr_apply claims it. The weapon, the piece and
--   the gold are ONE subtransaction: a refusal after the take puts all three back.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- One authenticated verb naming a slot, a piece id, an item id, the fee the player saw and a key, reaching only the caller's own heroes, pieces, bag
--   and Storage (auth.uid()). The fee sent is compared and never used. Every upgrade raises the item Level, so a piece takes a bounded number of
--   them. It RAISES A TRADEABLE PIECE'S VALUE: the Store's bid reads item Level, and every rise of that bid is under the gold burned alone
--   (§4 b, and tests/signature-upgrade-db.mjs over every pair). A worn, stored or listed piece never changes, so no Market listing changes under
--   its buyer. ON THE PRE-EA SECURITY LIST (S-375).
-- COST: off the settle path. A press is one hero lock, one Storage key, one piece row and one hr_apply.
-- EDGE: none: the engine already plays a piece on the stats of its `base`. REVERSIBLE: flip `signature_upgrade` false; an upgraded piece stays.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.trait_pieces') is null or to_regclass('public.hr_piece_signatures') is null or to_regclass('public.hr_piece_fixed') is null
     or to_regclass('public.hr_carry_parts') is null or to_regclass('public.hr_item_levels') is null or to_regclass('public.hr_hunt_weapons') is null
     or to_regprocedure('public.hr_carry_fee(integer,integer)') is null or to_regprocedure('public.hr_materials_take(uuid,integer,jsonb,boolean)') is null
     or to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_item_locked(uuid,integer,text)') is null then
    raise exception 'PRECONDITION: the piece table, the carry''s catalogue, the weapon kinds and the lever rule first (1071, 1130, 1143)'; end if;
end $mig$;

insert into public.hr_flags (key, enabled) values ('signature_upgrade', true) on conflict (key) do nothing;

-- ── §1 THE RULE (internal) ───────────────────────────────────────────────────
create or replace function public.hr_signature_upgrade_fee(p_item_level int)
returns bigint language sql stable set search_path = public, pg_catalog as $fn$
  -- SIGNATURE-UPGRADE (2833-signature-upgrade.sql; src/core/signature-upgrade.js upgradeFee is its twin): THE PRICE, the only place the server states it
  select public.hr_carry_fee(40, p_item_level);
$fn$;

create or replace function public.hr_signature_upgrade_refusal(p_piece public.trait_pieces)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- SIGNATURE-UPGRADE (2833-signature-upgrade.sql): what shuts the piece itself, whatever the weapon. null for one that may be upgraded.
  if p_piece.rarity is distinct from 'signature' or p_piece.signature is null then return jsonb_build_object('ok', false, 'error', 'not_signature'); end if;
  if p_piece.slot is distinct from 'weapon' then return jsonb_build_object('ok', false, 'error', 'not_weapon'); end if;
  if p_piece.worn_slot is not null then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  if p_piece.stored then return jsonb_build_object('ok', false, 'error', 'piece_stored'); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  -- A LOCKED SIGNATURE IS NOT CHANGED. The mark is a column 2950-rare-lock.sql adds later, so it is read through the row's json: no column, no lock
  if (to_jsonb(p_piece)->>'locked')::boolean then
    return jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', p_piece.base, 'piece', p_piece.id); end if;
  return null;
end $fn$;

create or replace function public.hr_signature_upgrade_target(p_piece public.trait_pieces, p_base text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_il int; v_kind text; v_fee bigint;
begin
  -- SIGNATURE-UPGRADE (2833-signature-upgrade.sql; signature-upgrade.js upgradeTo is its twin): can this Signature take that weapon, and at what fee
  if p_base is null or not exists (select 1 from public.hr_items i where i.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_base); end if;
  select w.weapon_type into v_kind from public.hr_hunt_weapons w where w.item_id = p_piece.base;
  if v_kind is null or not exists (select 1 from public.hr_hunt_weapons w where w.item_id = p_base and w.weapon_type = v_kind)
     or not exists (select 1 from public.hr_item_slots s where s.item_id = p_base and s.equip_slot = 'weapon') then
    return jsonb_build_object('ok', false, 'error', 'wrong_kind', 'item_id', p_base, 'kind', v_kind); end if;
  if exists (select 1 from public.hr_piece_signatures s where s.signature_id = p_base) or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_base)
     or exists (select 1 from public.hr_carry_parts c where c.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'not_plain', 'item_id', p_base); end if;
  select l.item_level into v_il from public.hr_item_levels l where l.item_id = p_base;
  if v_il is null then return jsonb_build_object('ok', false, 'error', 'no_item_level', 'item_id', p_base); end if;
  if p_piece.item_level is null or v_il <= p_piece.item_level then
    return jsonb_build_object('ok', false, 'error', 'not_higher', 'item_id', p_base, 'il', v_il, 'piece_il', p_piece.item_level); end if;
  v_fee := public.hr_signature_upgrade_fee(v_il);
  -- FAIL CLOSED: an upgrade always burns gold; a fee the server cannot state, or of nothing, upgrades nothing
  if v_fee is null or v_fee < 1 then return jsonb_build_object('ok', false, 'error', 'bad_quote'); end if;
  return jsonb_build_object('ok', true, 'il', v_il, 'fee', v_fee);
end $fn$;

-- ── §2 THE VERB ──────────────────────────────────────────────────────────────
create or replace function public.hr_signature_upgrade(p_slot int, p_piece uuid, p_base text, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'signature_upgrade';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_q jsonb; v_fee bigint;
  v_take jsonb; v_a jsonb;
begin
  -- SIGNATURE-UPGRADE (2833-signature-upgrade.sql §2): one free Signature weapon of the account takes one plain weapon's item and item Level, by
  -- hero p_slot, in town. The contract and the refusals are the file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('signature_upgrade') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_base is null or p_base !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_base')); end if;
  if p_fee is null or p_fee < 1 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := c_verb || ':' || p_piece || ':' || p_base;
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
  -- THE LEVER RULE (1130-lever-sweep.sql): gear and what is done to it change in town
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  v_r := public.hr_signature_upgrade_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PRICE IS THE SERVER'S, HERE, under every lock: what the player saw is compared and never used
  v_q := public.hr_signature_upgrade_target(v_p, p_base);
  if coalesce(v_q->>'ok', 'false') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_q); end if;
  -- A LOCKED WEAPON IS NEVER USED UP: the hero's own lock on the item, in the bag or in Storage, as every sale and deposit reads it
  if public.hr_item_locked(v_uid, p_slot, p_base) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'item_locked', 'item', p_base)); end if;
  v_fee := (v_q->>'fee')::bigint;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee)); end if;
  /* THE UPGRADE, all or nothing: the weapon (the bag, then Storage), the piece, then the purse through hr_apply, whose envelope then holds all
     three. A refusal after the take raises, and the block's rollback undoes it. */
  begin
    v_take := public.hr_materials_take(v_uid, p_slot, jsonb_build_object(p_base, 1), true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'HSU01', message = 'signature_upgrade: the weapon is not held'; end if;
    update public.trait_pieces set base = p_base, item_level = (v_q->>'il')::int where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', c_verb, 'piece', v_p.id, 'signature', v_p.signature,
                                                                      'from', jsonb_build_object('base', v_p.base, 'il', v_p.item_level),
                                                                      'to', jsonb_build_object('base', p_base, 'il', (v_q->>'il')::int),
                                                                      'fee', v_fee, 'took', v_take->'from'))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HSU02', message = 'signature_upgrade: hr_apply refused'; end if;
    -- A KEY THIS CALL DID NOT DECIDE moves nothing (never reached while the read above holds under the lock): the take goes back too.
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HSU03', message = 'signature_upgrade: replayed'; end if;
  exception
    when sqlstate 'HSU01' then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_base', 'item_id', p_base));
    when sqlstate 'HSU02' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'HSU03' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the piece on its new weapon, that weapon gone, the gold spent
end $fn$;

-- ── §3 THE GRANTS AND THE CLIENT SURFACE ─────────────────────────────────────
do $mig$
declare v_role text; v_sig text;
begin
  foreach v_sig in array array['public.hr_signature_upgrade_fee(integer)', 'public.hr_signature_upgrade_refusal(public.trait_pieces)',
                               'public.hr_signature_upgrade_target(public.trait_pieces,text)', 'public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_signature_upgrade(integer, uuid, text, bigint, uuid) to authenticated;
  if to_regclass('public.hr_gm_wall_allow') is not null then
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_signature_upgrade', 'its own pieces') on conflict (rpc) do update set why = excluded.why;
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_signature_upgrade';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_signature_upgrade', 'p_slot integer, p_piece uuid, p_base text, p_fee bigint, p_idem uuid', 'authenticated',
   'added 2833-signature-upgrade.sql: GOLD AND ITEMS - one of the account''s free Signature weapons takes the item Level and stats of a better plain weapon of its kind, which is used up with the server''s fee; dark (trait_pieces, signature_upgrade)');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) every Signature weapon that drops: its item has a kind, and a better plain weapon of that kind exists. (b) no rise of the Store's bid for one
--     reaches the fee it burned. (c) the refusals each keep the weapon, the piece and the gold; the upgrade moves all three once, with one ledger
--     row; its replay moves nothing; the same weapon again is not_higher. (d) the grants, and no row left.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000007142833'; v_o constant uuid := '000000c0-0000-4000-a000-000007142834'; v_k constant uuid := '000000c0-0000-4000-a000-000007142835';
  r record; v jsonb; v_p public.trait_pieces%rowtype; v_id uuid; v_x uuid; v_n int := 0; v_t record; v_lo text; v_other text; v_fee bigint; v_gold bigint;
begin
  begin
    for r in select d.signature_id, d.base, d.item_level, d.hunt_id from public.hr_signature_drops d where d.slot = 'weapon' loop
      v_p := null; v_p.rarity := 'signature'; v_p.signature := r.signature_id; v_p.slot := 'weapon'; v_p.stored := false; v_p.base := r.base; v_p.item_level := r.item_level;
      if public.hr_signature_upgrade_refusal(v_p) is not null then raise exception 'VERIFY(a): % is refused as it drops', r.signature_id; end if;
      if not exists (select 1 from public.hr_hunt_weapons w where public.hr_signature_upgrade_target(v_p, w.item_id)->>'ok' = 'true') then
        raise exception 'VERIFY(a): % has no better weapon of its kind', r.signature_id; end if;
      v_n := v_n + 1;
    end loop;
    if v_n < 2 then raise exception 'VERIFY(a): % Signature weapons drop', v_n; end if;
    if exists (select 1 from (select distinct l.item_level il from public.hr_item_levels l join public.hr_hunt_weapons w on w.item_id = l.item_id) a
                 join (select distinct l.item_level il from public.hr_item_levels l join public.hr_hunt_weapons w on w.item_id = l.item_id) b on b.il > a.il
                where public.hr_piece_store_bid('signature', b.il, null) - public.hr_piece_store_bid('signature', a.il, null) >= public.hr_signature_upgrade_fee(b.il)) then
      raise exception 'VERIFY(b): an upgrade raises the Store''s bid by its own fee or more'; end if;

    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.player_state (user_id, slot) values (v_o, 0);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'signature-upgrade §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): hr_create_character refused: %', v; end if;
    select d.signature_id, d.base, d.item_level, d.hunt_id, w.weapon_type into r from public.hr_signature_drops d join public.hr_hunt_weapons w on w.item_id = d.base
     where d.slot = 'weapon' order by d.item_level, d.signature_id limit 1;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, r.base, 'weapon', r.item_level, 'signature', '[]'::jsonb, r.signature_id, r.hunt_id, 0, 1, v_k, 1, 1) returning id into v_id;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_o, 0, r.base, 'weapon', r.item_level, 'signature', '[]'::jsonb, r.signature_id, r.hunt_id, 0, 1, v_k, 2, 2) returning id into v_x;
    select * into v_p from public.trait_pieces where id = v_id;
    select w.item_id, (q.j->>'il')::int as il, (q.j->>'fee')::bigint as fee into v_t from public.hr_hunt_weapons w cross join lateral (select public.hr_signature_upgrade_target(v_p, w.item_id) j) q
     where q.j->>'ok' = 'true' order by 2, 1 limit 1;
    select w.item_id into v_lo from public.hr_hunt_weapons w join public.hr_item_levels l on l.item_id = w.item_id
     where w.weapon_type = r.weapon_type and l.item_level <= r.item_level and not exists (select 1 from public.hr_piece_signatures s where s.signature_id = w.item_id)
       and not exists (select 1 from public.hr_piece_fixed f where f.item_id = w.item_id) order by 1 limit 1;
    select w.item_id into v_other from public.hr_hunt_weapons w join public.hr_item_levels l on l.item_id = w.item_id where w.weapon_type <> r.weapon_type and l.item_level > r.item_level order by 1 limit 1;
    v_fee := v_t.fee;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'no_base' then raise exception 'VERIFY(c): upgraded with a weapon nobody holds'; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_t.item_id, 1), (v_u, 0, v_other, 1) on conflict (user_id, slot, item_id) do update set qty = 1;
    if public.hr_signature_upgrade(0, v_id, v_other, v_fee, gen_random_uuid())->>'error' is distinct from 'wrong_kind' then raise exception 'VERIFY(c): another kind of weapon went in'; end if;
    if v_lo is not null and public.hr_signature_upgrade(0, v_id, v_lo, v_fee, gen_random_uuid())->>'error' is distinct from 'not_higher' then raise exception 'VERIFY(c): a weapon no better went in'; end if;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee - 1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(c): a price of the player''s own was taken'; end if;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 0, v_t.item_id, true) on conflict (user_id, slot, item_id) do update set locked = true;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'item_locked' then raise exception 'VERIFY(c): a locked weapon went in'; end if;
    delete from public.player_item_rules where user_id = v_u;
    if public.hr_signature_upgrade(0, v_x, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'unknown_piece' then raise exception 'VERIFY(c): another account''s piece'; end if;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'insufficient_gold' then raise exception 'VERIFY(c): an empty purse paid'; end if;
    if (select b.qty from public.player_inventory b where b.user_id = v_u and b.slot = 0 and b.item_id = v_t.item_id) is distinct from 1
       or (select p.base from public.trait_pieces p where p.id = v_id) <> r.base then raise exception 'VERIFY(c): a refused press kept the weapon or moved the piece'; end if;
    update public.trait_pieces set escrow = 'market' where id = v_id;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'piece_escrowed' then raise exception 'VERIFY(c): a listed Signature changed'; end if;
    update public.trait_pieces set escrow = null, worn_slot = 0, worn_equip_slot = 'weapon', worn_at = now() where id = v_id;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'piece_worn' then raise exception 'VERIFY(c): a worn Signature changed'; end if;
    update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, rarity = 'rare', signature = null, traits = (select jsonb_build_array(jsonb_build_object('id', t.trait_id, 'rank', 1)) from public.hr_piece_traits t order by 1 limit 1) where id = v_id;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'not_signature' then raise exception 'VERIFY(c): a Rare was upgraded'; end if;
    update public.trait_pieces set rarity = 'signature', signature = r.signature_id, traits = '[]'::jsonb where id = v_id;
    update public.hr_flags set enabled = false where key = 'signature_upgrade';
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'not_open' then raise exception 'VERIFY(c): the dark verb answered'; end if;
    update public.hr_flags set enabled = true where key = 'signature_upgrade';
    perform public.hr_purse_move(v_u, v_fee + 7 - public.hr_purse_of(v_u), 0);
    v := public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, v_k);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the upgrade answered %', left(v::text, 300); end if;
    if not exists (select 1 from public.trait_pieces p where p.id = v_id and p.base = v_t.item_id and p.item_level = v_t.il and p.signature = r.signature_id and p.rarity = 'signature') then
      raise exception 'VERIFY(c): the piece did not take the weapon, or lost what it is'; end if;
    if exists (select 1 from public.player_inventory b where b.user_id = v_u and b.slot = 0 and b.item_id = v_t.item_id and b.qty > 0) then raise exception 'VERIFY(c): the weapon was kept'; end if;
    if public.hr_purse_of(v_u) is distinct from 7 then raise exception 'VERIFY(c): the purse holds %, not 7', public.hr_purse_of(v_u); end if;
    if (select count(*) from public.player_ledger l where l.user_id = v_u and l.intent = 'signature_upgrade:' || v_id || ':' || v_t.item_id and l.gold = -v_fee) <> 1 then
      raise exception 'VERIFY(c): the ledger does not hold the upgrade once'; end if;
    if coalesce(public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, v_k)->>'replayed', '') <> 'true' or public.hr_purse_of(v_u) <> 7 then raise exception 'VERIFY(c): the replay moved something'; end if;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_fee, gen_random_uuid())->>'error' is distinct from 'not_higher' then raise exception 'VERIFY(c): the same weapon went in twice'; end if;
    raise exception using errcode = 'HRP08', message = 'probe done';
  exception when sqlstate 'HRP08' then null;
  end;
  if exists (select 1 from public.trait_pieces where user_id in (v_u, v_o)) or exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY(d): a probe row leaked'; end if;
  if not has_function_privilege('authenticated', 'public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)', 'execute')
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(who), unnest(array['public.hr_signature_upgrade_fee(integer)',
                 'public.hr_signature_upgrade_refusal(public.trait_pieces)', 'public.hr_signature_upgrade_target(public.trait_pieces,text)']) f(sig) where has_function_privilege(g.who, f.sig, 'execute')) then
    raise exception 'VERIFY(d): the grants are wrong'; end if;
  raise notice 'signature-upgrade: % Signature weapons, the refused, upgraded and replayed presses all green', v_n;
end $$;
