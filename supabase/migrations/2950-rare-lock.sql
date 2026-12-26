-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2950-rare-lock.sql — A RARE CAN BE LOCKED, AS A PLAIN ITEM CAN (the owner, 2026-12-25, on a Rare's Item Details: "no lock?")
--
-- STATUS: supabase/migration-notes/2950-rare-lock.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-385.
-- ORDER: after 2672-hearth-molds.sql, and after 2836-signature-own-price.sql where that one ships in the same release (§4 takes the bodies with it
--   and without it). EDGE: none. CLIENT: before the client that shows Lock Item on a Rare.
--
-- WHY. The plain lock (2026-10-25-bag-rules.sql) is by a hero's kind of item, and a Rare is one row of trait_pieces, owned by the account: it had none.
-- THE RULE. The lock is a mark on that row (`locked`), so two Rares of one base are locked apart, and it holds for every hero of the account.
--   REFUSED WHILE LOCKED (`item_locked`, with { item_id, piece }): the store sale, a Market listing, a gift, Break Down, Carry Over, a forging at the
--            Great Hearth, a Trait reroll and a Trait pick: what takes the piece away or changes it.
--   ALLOWED  putting it on, taking it off, saved setups, Storage both ways: it stays the account's, unchanged. The lock stays on it through all of them.
--   WHAT     a Rare, Very Rare, Hearthforged or Signature, free, worn or in Storage. Not a Hearth Mold, which is no gear, and not a sealed one.
--   WHEN     any time, during a hunt too, as the plain lock.
-- A table check keeps the mark off what the Market holds, whichever verb lists it.
--
-- THE VERB (authenticated): hr_piece_lock(p_slot, p_pieces uuid[], p_locked boolean) -> the envelope (rule 11). All or none.
--   refuses: not_signed_in, pieces_dark, bad_slot, bad_pieces (null, none, over 200, one twice), bad_value, rate_limited, no_character, unknown_piece,
--            and to lock, with { piece }: piece_sealed, piece_escrowed (the Market's, or at the Great Hearth). Unlocking is refused by none of these two.
-- LOCKS: the hero (hr_hunt_lock), then the pieces in id order: every piece verb's order. NOT JOURNALLED: no value, item or owner moves.
-- EXPLOIT SURFACE: none added to value: it only ever refuses more. A caller reaches his own rows alone. COST: nothing a settle.
-- REVERSIBLE: drop the verb, the check and the column, and take the lines marked RARE-LOCK out of the six bodies.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_piece_sell(integer,uuid,bigint,uuid)
-- splices: public.hr_piece_give(integer,uuid,uuid,integer,uuid)
-- splices: public.hr_carry_piece_refusal(public.trait_pieces)
-- splices: public.hr_reroll_refusal(public.trait_pieces,integer)
-- splices: public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)
-- splices: public.hr_trait_pieces_view(uuid,integer)

do $mig$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trait_pieces' and column_name = 'stored')
     or to_regclass('public.hearth_forgings') is null then
    raise exception 'PRECONDITION: apply 1512-rare-storage.sql and 2672-hearth-molds.sql first'; end if;
end $mig$;

-- ── §1 THE MARK, never on what the Market holds ──
alter table public.trait_pieces add column if not exists locked boolean not null default false;
comment on column public.trait_pieces.locked is '2950-rare-lock.sql: locked by its account (hr_piece_lock). Nothing sells, lists, gives, breaks down, carries over, forges or rerolls it until it is unlocked.';
alter table public.trait_pieces drop constraint if exists trait_pieces_locked_unlisted;
alter table public.trait_pieces add constraint trait_pieces_locked_unlisted check (not locked or escrow is distinct from 'market');

-- ── §2 THE ONE REFUSAL: a locked piece's, or null ──
create or replace function public.hr_piece_lock_refusal(p_piece public.trait_pieces)
returns jsonb language sql immutable set search_path = public, pg_catalog as $fn$
  -- RARE-LOCK (2950-rare-lock.sql): the plain lock's own code, with the item it names
  select case when p_piece.locked then jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', p_piece.base, 'piece', p_piece.id) end
$fn$;

-- ── §3 THE VERB ──
create or replace function public.hr_piece_lock(p_slot int, p_pieces uuid[], p_locked boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'piece_lock'; c_max constant int := 200; v_uid uuid := auth.uid(); v_p record; v_n int := 0; v_moved int; v_why text;
begin
  -- RARE-LOCK (2950-rare-lock.sql): the caller's own pieces locked or unlocked, all or none. Contract: the header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_locked is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_value')); end if;
  if p_pieces is null or array_ndims(p_pieces) is distinct from 1 or cardinality(p_pieces) > c_max or array_position(p_pieces, null) is not null
     or (select count(distinct x) from unnest(p_pieces) x) <> cardinality(p_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_pieces', 'max', c_max)); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- EVERY PIECE NAMED, locked in id order and proved before any is marked
  for v_p in select id, escrow, unopened from public.trait_pieces where user_id = v_uid and id = any (p_pieces) and rarity <> 'mold' order by id for update loop
    v_n := v_n + 1;
    v_why := case when not p_locked then null when v_p.unopened then 'piece_sealed' when v_p.escrow in ('market', 'forge') then 'piece_escrowed' end;
    if v_why is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_why, 'piece', v_p.id)); end if;
  end loop;
  if v_n <> cardinality(p_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  update public.trait_pieces set locked = p_locked where user_id = v_uid and id = any (p_pieces) and locked is distinct from p_locked;
  get diagnostics v_moved = row_count;
  if v_moved > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $fn$;

-- ── §4 WHAT TAKES A PIECE AWAY OR CHANGES IT ASKS THE LOCK, AND THE SECTION TELLS IT ──
--   `md5`: the body as 2672 left it. `or`: the same with 2836's lines in it. A second apply finds the mark and changes nothing.
do $mig$
declare
  c_mark constant text := 'RARE-LOCK (2950-rare-lock.sql)';
  v_edits constant jsonb := jsonb_build_array(
    jsonb_build_object('f', 'hr_piece_sell(integer,uuid,bigint,uuid)', 'md5', 'bcb49abca98480e83f0bdd5895f55b7d', 'or', '6e8a02f707df6b8a5ee958ff8758964f', 'e', jsonb_build_array(
      $o$  if v_p.stored then return public.hr_note_rejection('piece_sell', p_slot,$o$,
$n$  if v_p.locked then return public.hr_note_rejection('piece_sell', p_slot, public.hr_piece_lock_refusal(v_p)); end if;   -- RARE-LOCK (2950-rare-lock.sql)
  if v_p.stored then return public.hr_note_rejection('piece_sell', p_slot,$n$)),
    jsonb_build_object('f', 'hr_piece_give(integer,uuid,uuid,integer,uuid)', 'md5', '652e5379cc425089a53cd6e4c635a1fd', 'e', jsonb_build_array(
      $o$  if v_p.stored then return public.hr_note_rejection('piece_give', p_slot,$o$,
$n$  if v_p.locked then return public.hr_note_rejection('piece_give', p_slot, public.hr_piece_lock_refusal(v_p)); end if;   -- RARE-LOCK (2950-rare-lock.sql)
  if v_p.stored then return public.hr_note_rejection('piece_give', p_slot,$n$)),
    jsonb_build_object('f', 'hr_carry_piece_refusal(public.trait_pieces)', 'md5', '04f791e6ff20dd5f12ef9eb9d5732d8a', 'e', jsonb_build_array(
      $o$  if p_piece.stored then return jsonb_build_object($o$,
$n$  -- RARE-LOCK (2950-rare-lock.sql): Break Down, Carry Over and the forging all ask here
  if p_piece.locked then return public.hr_piece_lock_refusal(p_piece); end if;
  if p_piece.stored then return jsonb_build_object($n$)),
    jsonb_build_object('f', 'hr_reroll_refusal(public.trait_pieces,integer)', 'md5', 'f17aefbb3eee9a0bff6a3c4bb9963119', 'e', jsonb_build_array(
      $o$  if p_piece.stored then return jsonb_build_object($o$,
$n$  -- RARE-LOCK (2950-rare-lock.sql): a roll and a pick both ask here
  if p_piece.locked then return public.hr_piece_lock_refusal(p_piece); end if;
  if p_piece.stored then return jsonb_build_object($n$)),
    jsonb_build_object('f', 'hr_market_piece_list(uuid,integer,uuid,uuid,bigint)', 'md5', '9b9f1fd61238036050102effc1e041a6', 'or', '18dc00c44aa499ac39df304861b2183f', 'e', jsonb_build_array(
      $o$    if v_p.escrow is not null then perform public.hr_reject('piece_escrowed', jsonb_build_object('escrow', v_p.escrow)); end if;$o$,
$n$    if v_p.escrow is not null then perform public.hr_reject('piece_escrowed', jsonb_build_object('escrow', v_p.escrow)); end if;
    -- RARE-LOCK (2950-rare-lock.sql): before a price, a Wanted or the fee is read
    if v_p.locked then perform public.hr_reject('item_locked', jsonb_build_object('item_id', v_p.base, 'piece', v_p.id)); end if;$n$)),
    jsonb_build_object('f', 'hr_trait_pieces_view(uuid,integer)', 'md5', '955daa5abeada2c356f7de34d4a95c3d', 'or', '0feefb4a576d8c11ea8e6331266de132', 'e', jsonb_build_array(
      $o$ || case when p.stored then jsonb_build_object('stored', true) else '{}'::jsonb end$o$,
$n$ || case when p.stored then jsonb_build_object('stored', true) else '{}'::jsonb end
        /* RARE-LOCK (2950-rare-lock.sql): `locked` true, absent otherwise */ || case when p.locked then jsonb_build_object('locked', true) else '{}'::jsonb end$n$)));
  v_f jsonb; v_oid oid; v_src text; v_def text; v_n int;
begin
  for v_f in select e.value from jsonb_array_elements(v_edits) e loop
    v_oid := to_regprocedure('public.' || (v_f->>'f'));
    if v_oid is null then raise exception 'PIN: % is missing', v_f->>'f'; end if;
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = v_oid);
    continue when position(c_mark in v_src) > 0;
    if md5(v_src) is distinct from v_f->>'md5' and md5(v_src) is distinct from v_f->>'or' then
      raise exception 'PIN: % is not an image this file splices (md5 %): another file moved it; re-derive', v_f->>'f', md5(v_src); end if;
    v_def := replace(pg_get_functiondef(v_oid), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_f->'e'->>0, ''))) / length(v_f->'e'->>0);
    if v_n <> 1 then raise exception 'SPLICE: % holds the line % times: %', v_f->>'f', v_n, left(v_f->'e'->>0, 120); end if;
    execute replace(v_def, v_f->'e'->>0, v_f->'e'->>1);
  end loop;
end $mig$;

-- ── §5 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_piece_lock_refusal(public.trait_pieces)', 'public.hr_piece_lock(integer,uuid[],boolean)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_piece_lock(int, uuid[], boolean) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_piece_lock';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_lock', 'p_slot integer, p_pieces uuid[], p_locked boolean', 'authenticated',
   'added 2950-rare-lock.sql: locks or unlocks the caller''s own Rares; a mark on the row that only refuses more, no gold, item or owner moves');

-- ── §6 THE SELF-CHECK (CLAUDE.md §4), on two throwaway accounts, rolled back ──
--   (a) locked and unlocked keeps the row to the byte, is told in the section, a second press changes nothing, and a worn or stored one can be locked
--   (b) another account's and a held piece refuse, and one refusal marks no other; the check refuses the mark on what the Market holds
--   (c) the sale, the gift, the listing and the two shared refusals say item_locked and name the item; Storage still takes it, lock and all
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000002950001';
  v_o constant uuid := '000000c0-0000-4000-a000-000002950002';
  v_flag boolean; v jsonb; v_a uuid; v_b uuid; v_x uuid; v_q uuid; v_t text; v_hunt text; v_base text; v_row jsonb; v_ver bigint; v_r public.trait_pieces%rowtype;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms) '
    || 'values ($1, 0, $2, ''body'', 60, ''rare'', jsonb_build_array(jsonb_build_object(''id'', $3, ''rank'', 1)), $4, 0, 1, gen_random_uuid(), 1, 1000) returning id';
begin
  select enabled into v_flag from public.hr_flags where key = 'trait_pieces';
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'rare-lock §6 probe'), (v_o, 'rare-lock §6 probe') on conflict (user_id) do nothing;
    foreach v_q in array array[v_o, v_u] loop
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'rare-lock §6: hr_create_character refused: %', v; end if;
    end loop;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select t.trait_id, t.source into v_t, v_hunt from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    select min(b.item_id) into v_base from public.hr_item_slots b where b.equip_slot = 'body';
    execute ins into v_a using v_u, v_base, v_t, v_hunt;
    execute ins into v_b using v_u, v_base, v_t, v_hunt;
    execute ins into v_x using v_o, v_base, v_t, v_hunt;
    -- (a)
    select to_jsonb(p) into v_row from public.trait_pieces p where p.id = v_a;
    v := public.hr_piece_lock(0, array[v_a], true);
    if coalesce(v->>'ok', '') <> 'true' or (select e.value->'locked' from jsonb_array_elements(v->'pieces'->'pieces') e where e.value->>'id' = v_a::text) is distinct from 'true'::jsonb
       or (select count(*) from jsonb_array_elements(v->'pieces'->'pieces') e where e.value ? 'locked') <> 1 then raise exception 'rare-lock §6(a): the lock answered %', coalesce(v->>'error', (v->'pieces')::text); end if;
    select version into v_ver from public.player_state where user_id = v_u and slot = 0;
    v := public.hr_piece_lock(0, array[v_a], true);
    if (select version from public.player_state where user_id = v_u and slot = 0) <> v_ver then raise exception 'rare-lock §6(a): a second press changed something'; end if;
    v := public.hr_piece_lock(0, array[v_a], false);
    if coalesce(v->>'ok', '') <> 'true' or (select to_jsonb(p) from public.trait_pieces p where p.id = v_a) is distinct from v_row then raise exception 'rare-lock §6(a): unlocking changed the piece'; end if;
    update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = v_b;
    v := public.hr_piece_lock(0, array[v_a, v_b], true);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.trait_pieces where user_id = v_u and locked) <> 2 then
      raise exception 'rare-lock §6(a): a worn piece could not be locked'; end if;
    v := public.hr_piece_lock(0, array[v_a, v_b], false);
    -- (b)
    if public.hr_piece_lock(0, array[v_a, v_x], true)->>'error' is distinct from 'unknown_piece' then raise exception 'rare-lock §6(b): another account''s piece was locked'; end if;
    update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, escrow = 'market' where id = v_b;
    if public.hr_piece_lock(0, array[v_a, v_b], true)->>'error' is distinct from 'piece_escrowed' then raise exception 'rare-lock §6(b): a listed piece was locked'; end if;
    if exists (select 1 from public.trait_pieces where user_id in (v_u, v_o) and locked) then raise exception 'rare-lock §6(b): a refused press locked one'; end if;
    begin
      update public.trait_pieces set locked = true where id = v_b;
      raise exception 'rare-lock §6(b): a listed piece took the mark';
    exception when check_violation then null; end;
    if public.hr_piece_lock(0, array[v_a, v_a], true)->>'error' is distinct from 'bad_pieces' or public.hr_piece_lock(0, '{}'::uuid[], true)->>'error' is distinct from 'bad_pieces'
       or public.hr_piece_lock(0, array[v_a], null)->>'error' is distinct from 'bad_value' then raise exception 'rare-lock §6(b): a malformed press was taken'; end if;
    -- (c)
    v := public.hr_piece_lock(0, array[v_a], true);
    select * into v_r from public.trait_pieces where id = v_a;
    v := public.hr_piece_sell(0, v_a, 1, gen_random_uuid());
    if v->>'error' is distinct from 'item_locked' or v->>'item_id' is distinct from v_base then raise exception 'rare-lock §6(c): the store sale answered %', v; end if;
    if public.hr_piece_give(0, v_a, v_o, 0, gen_random_uuid())->>'error' is distinct from 'item_locked' or public.hr_carry_piece_refusal(v_r)->>'error' is distinct from 'item_locked'
       or public.hr_reroll_refusal(v_r, 0)->>'error' is distinct from 'item_locked' or position('RARE-LOCK (2950-rare-lock.sql)' in (select prosrc from pg_proc where oid = 'public.hr_market_piece_list(uuid,integer,uuid,uuid,bigint)'::regprocedure)) = 0
       or (select to_jsonb(p) - 'locked' from public.trait_pieces p where p.id = v_a and p.locked) is distinct from v_row - 'locked' then raise exception 'rare-lock §6(c): a locked piece could be taken away or changed'; end if;
    v := public.hr_piece_store(0, array[v_a], true);
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.trait_pieces where id = v_a and stored and locked) then raise exception 'rare-lock §6(c): Storage answered %', coalesce(v->>'error', 'without the lock'); end if;
    raise exception using errcode = 'HR950', message = 'rare-lock §6 complete - rolling back';
  exception when sqlstate 'HR950' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o))
     or (select enabled from public.hr_flags where key = 'trait_pieces') is distinct from v_flag then raise exception 'rare-lock §6: a probe row or the switch leaked'; end if;
  if (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and position('RARE-LOCK (2950-rare-lock.sql)' in p.prosrc) > 0) <> 8 then raise exception 'rare-lock §6: a body lost its line'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'rare-lock: a locked Rare is not sold, listed, given, broken down, carried over, forged or rerolled; all green';
end $chk$;
