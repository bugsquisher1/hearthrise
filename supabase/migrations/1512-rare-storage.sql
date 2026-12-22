-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1512-rare-storage.sql — A RARE CAN BE PUT IN STORAGE AND TAKEN OUT (owner, 2026-12-22: "yes to the rares going
--   into storage").
--
-- STATUS: supabase/migration-notes/1512-rare-storage.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-146.
-- ORDER: after 1511-rare-sealed.sql (it restates that file's section).
--
-- THE RULE. A Rare is one row of trait_pieces, owned by the account. Storage is a mark on that row (`stored`), never a second copy and never a
-- bank stack: its item, Traits, Level and history are the row's and do not move, so nothing can be lost, doubled or flattened to its base.
--   IN      any free, opened Rare, Very Rare or Signature of the account; one or many in a press, all or none.
--   ROOM    none: a Rare takes no bag space today and no Storage space here.
--   WHEN    any time, during a hunt too: a Rare is the account's and in no hero's bag, so no hero carries it to town.
--   EQUIP   straight from Storage, by any hero, in town, by a saved setup or during a hunt, as from the Inventory. It comes out by itself.
--   MARKET  can be listed straight from Storage, as stacks can. It comes out by itself, and unsold it comes back to the Inventory.
--   KEPT    the store sale, Break Down, a gift, Carry Over and a Trait reroll refuse it (`piece_stored`): it is taken out first.
-- A table check holds the mark apart from worn, held and unopened; the trigger clears it on any use, whichever verb makes the use.
--
-- THE VERB (authenticated): hr_piece_store(p_slot, p_pieces uuid[], p_stored boolean) -> the envelope (rule 11).
--   refuses: not_signed_in, pieces_dark, bad_slot, bad_pieces (null, none, over 200, one twice), bad_value, rate_limited, no_character,
--            unknown_piece, and with { piece }: piece_worn, piece_escrowed, piece_sealed. A piece already where it is asked to be is no change.
-- LOCKS: the hero (hr_hunt_lock), then the pieces in id order: every piece verb's order. NOT JOURNALLED: no value, item or owner moves.
-- COST: nothing a settle. EDGE: none.
-- REVERSIBLE: drop the verb, the trigger, the check and the column, and restate the five bodies from the images §0 names.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'trait_pieces' and column_name = 'unopened') then
    raise exception 'PRECONDITION: apply 1510-rare-open.sql and 1511-rare-sealed.sql first'; end if;
  for r in select * from (values
    ('public.hr_trait_pieces_view(uuid,integer)', 'e6e2cbf0821cf36e98b09bdf92b380b7'),
    ('public.hr_piece_sell(integer,uuid,bigint,uuid)', '4d09ec05f4c4dd8bb00177801b21e746'),
    ('public.hr_piece_give(integer,uuid,uuid,integer,uuid)', '7a373332874fcf977f37a92e18634fdf'),
    ('public.hr_carry_piece_refusal(public.trait_pieces)', 'deb6dce5df002deda701cb6fe8cbfc1b'),
    ('public.hr_reroll_refusal(public.trait_pieces,integer)', '8c1a4805b74b9d2c1bdbbf9bda67726b')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('RARE-STORAGE (1512-rare-storage.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE MARK, held apart from every use, and cleared by one ──
alter table public.trait_pieces add column if not exists stored boolean not null default false;
comment on column public.trait_pieces.stored is '1512-rare-storage.sql: put in Storage by its account (hr_piece_store). The row is the piece: nothing is copied or moved. Worn, held or crossing accounts clears it.';
alter table public.trait_pieces drop constraint if exists trait_pieces_stored_free;
alter table public.trait_pieces add constraint trait_pieces_stored_free check (not stored or (worn_slot is null and escrow is null and not unopened));

create or replace function public.hr_piece_stored_used()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- RARE-STORAGE (1512-rare-storage.sql): a stored piece put on, on its way to a hero in a hunt, listed or changing accounts is out of
  -- Storage (the trigger's WHEN picks the uses).
  new.stored := false;
  return new;
end $fn$;
drop trigger if exists hr_piece_stored_used on public.trait_pieces;
create trigger hr_piece_stored_used before update on public.trait_pieces
  for each row when (old.stored and new.stored and (new.worn_slot is not null or new.escrow is not null or new.user_id is distinct from old.user_id))
  execute function public.hr_piece_stored_used();

-- ── §2 THE VERB ──
create or replace function public.hr_piece_store(p_slot int, p_pieces uuid[], p_stored boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'piece_store'; c_max constant int := 200; v_uid uuid := auth.uid(); v_p record; v_n int := 0; v_moved int; v_why text;
begin
  -- RARE-STORAGE (1512-rare-storage.sql): the caller's own free, opened pieces into Storage or out of it, all or none. Contract: the header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_stored is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_value')); end if;
  if p_pieces is null or array_ndims(p_pieces) is distinct from 1 or cardinality(p_pieces) > c_max or array_position(p_pieces, null) is not null
     or (select count(distinct x) from unnest(p_pieces) x) <> cardinality(p_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_pieces', 'max', c_max)); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- EVERY PIECE NAMED, locked in id order and proved before any moves
  for v_p in select id, worn_slot, worn_equip_slot, escrow, unopened from public.trait_pieces where user_id = v_uid and id = any (p_pieces) order by id for update loop
    v_n := v_n + 1;
    v_why := case when v_p.worn_slot is not null then 'piece_worn' when v_p.escrow is not null then 'piece_escrowed' when v_p.unopened then 'piece_sealed' end;
    if v_why is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_why, 'piece', v_p.id)
        || case when v_why = 'piece_worn' then jsonb_build_object('worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot)) else '{}'::jsonb end); end if;
  end loop;
  if v_n <> cardinality(p_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  update public.trait_pieces set stored = p_stored where user_id = v_uid and id = any (p_pieces) and stored is distinct from p_stored;
  get diagnostics v_moved = row_count;
  if v_moved > 0 then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot; end if;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11
end $fn$;

-- ── §3 THE SECTION `pieces`, RESTATED WHOLE (1511's image; this file's lines: RARE-STORAGE) ──
CREATE OR REPLACE FUNCTION public.hr_trait_pieces_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_left int; v_give_left int; v_give jsonb; v_given jsonb;
begin
  -- THE SECTION `pieces` (1071-trait-pieces.sql): the account's Trait and Signature pieces as the server holds them, newest first. Each
  -- names its session (the return card's line: what that hunt found), where it was found and who wears it. null while trait_pieces is off.
  -- PIECE-VERBS (1072-piece-verbs.sql): RESTATED WHOLE. Each piece also carries `sell`, what the store pays for it now (hr_piece_store_bid,
  -- null where it buys none: the Sell press sends exactly this back), and the section `sell_left`, the sales the account has left today.
  -- PIECE-GIVE (1267-piece-give.sql): RESTATED WHOLE. Each piece also carries `give` { until_ms, to: [{ user, slot, name }] } while it
  -- can be given now (free, a live seat of another account's hero, the piece still the base and item Level it dropped with, no piece of the
  -- same kill on that hero; one hero an account, its
  -- lowest seated slot), else null, and `given` { by, at_ms } on a piece this account received; the section `give_left`, the gives left
  -- today. Friendship is the verb's to check and the client's friend list's to show (friend_links stays off the envelope: rule 11).
  -- RARE-OPEN (1510-rare-open.sql): RESTATED WHOLE. A piece the account has not opened yet carries `unopened` true (absent otherwise), and
  -- the section `auto_open`: true, false, or null while the account has never chosen.
  -- RARE-SEALED (1511-rare-sealed.sql): RESTATED WHOLE. A piece not opened yet is { id, rarity, found_by, session, at_ms, unopened } and no
  -- more: its item, slot, Traits, numbers, ground, price and who may have it are told once it is opened.
  -- RARE-STORAGE (1512-rare-storage.sql): RESTATED WHOLE. A piece in Storage carries `stored` true (absent otherwise) and offers no give.
  if not public.hr_flag_on('trait_pieces') then return null; end if;
  if exists (select 1 from public.trait_pieces p where p.user_id = p_user) then
    v_left := greatest(0, coalesce((select r.sell_day from public.hr_piece_value_rules r where r.id), 0)
      - (select count(*) from public.player_ledger l
          where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%')::int);
    v_give_left := greatest(0, (select r.day_max from public.hr_piece_give_rules() r)
      - (select count(*) from public.trait_piece_gifts g where g.from_user = p_user and g.at >= public.hr_utc_day_start(now()))::int);
    -- WHO EACH PIECE CAN GO TO NOW: the account's live seats (trait_piece_seats_by_finder), no twin on the hero
    select jsonb_object_agg(t.piece_id::text, t.give) into v_give from (
      select x.piece_id, jsonb_build_object(
               'until_ms', floor(extract(epoch from min(x.until_at)) * 1000)::bigint,
               'to', jsonb_agg(jsonb_build_object('user', x.to_user, 'slot', x.to_slot, 'name', public.hr_character_name(x.to_user, x.to_slot))
                               order by x.to_slot, x.to_user)) as give
        from (select distinct on (s.piece_id, s.to_user) s.piece_id, s.to_user, s.to_slot, s.until_at
                from public.trait_piece_seats s
                join public.trait_pieces p on p.id = s.piece_id and p.user_id = p_user and p.base = s.base and p.item_level = s.item_level
               where s.user_id = p_user and s.until_at > now() and p.worn_slot is null and p.escrow is null and not p.stored
                 and not exists (select 1 from public.trait_pieces q
                                  where q.instance_id = p.instance_id and q.user_id = s.to_user and q.found_slot = s.to_slot
                                    and q.at_ms = p.at_ms and q.kill_unit = p.kill_unit)
               order by s.piece_id, s.to_user, s.to_slot) x
       group by x.piece_id) t;
    -- WHO GAVE THIS ACCOUNT A PIECE IT STILL HOLDS (trait_piece_gifts_by_receiver)
    select jsonb_object_agg(g.piece_id::text, jsonb_build_object('by', public.hr_character_name(g.from_user, g.from_slot),
             'at_ms', floor(extract(epoch from g.at) * 1000)::bigint)) into v_given
      from public.trait_piece_gifts g join public.trait_pieces p on p.id = g.piece_id and p.user_id = p_user
     where g.to_user = p_user;
  end if;
  return jsonb_build_object('pieces', coalesce((select jsonb_agg(case when p.unopened then jsonb_build_object('id', p.id, 'rarity', p.rarity,
        'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms, 'unopened', true) else jsonb_build_object(
      'id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits, 'signature', p.signature, 'il', p.item_level,
      'ground', p.hunt_id, 'depth', p.depth, 'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms,
      'worn', case when p.worn_slot is null then null else jsonb_build_object('slot', p.worn_slot, 'equip_slot', p.worn_equip_slot) end,
      'escrow', p.escrow,
      'sell', public.hr_piece_store_bid(p.rarity, p.item_level,
                (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p.traits) t)),
      'give', v_give -> (p.id::text),
      'given', v_given -> (p.id::text)) || case when p.stored then jsonb_build_object('stored', true) else '{}'::jsonb end end order by p.at_ms desc, p.id)
    from public.trait_pieces p where p.user_id = p_user), '[]'::jsonb),
    'sell_left', coalesce(v_left, 0),
    'give_left', coalesce(v_give_left, 0),
    'auto_open', (select c.rares_auto_open from public.company_plans c where c.user_id = p_user));
end $function$;

-- ── §4 WHAT TAKES A PIECE AWAY OR CHANGES IT ASKS FOR IT OUT OF STORAGE FIRST (each its installed image and this file's lines) ──
CREATE OR REPLACE FUNCTION public.hr_piece_sell(p_slot integer, p_piece uuid, p_gold bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype;
  v_bid bigint; v_max int; v_n int; v_a jsonb;
begin
  -- PIECE-VERBS (1072-piece-verbs.sql): the store buys one free piece of the account at the server's price; the row is deleted and
  -- the gold credited in one transaction (hr_apply { gold }), journalled through hero p_slot with the piece as it was.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_gold is null or p_gold < 0 or p_gold > 1000000000000 then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'piece_sell:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_sell', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_sell', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE ACCOUNT'S SALE KEY: the day's count below is exact across the account's heroes (taken after the hero, before the piece)
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.worn_slot is not null then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn',
      'worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot))); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out before it is sold
  if v_p.stored then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_stored')); end if;
  if v_p.escrow is not null then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed')); end if;
  v_bid := public.hr_piece_store_bid(v_p.rarity, v_p.item_level,
             (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(v_p.traits) t));
  if v_bid is null then return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'not_sellable')); end if;
  if v_bid <> p_gold then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'gold', v_bid)); end if;
  -- THE DAY FUSE: the account's piece sales since the UTC day began, from the append-only ledger (its gold index)
  select r.sell_day into v_max from public.hr_piece_value_rules r where r.id;
  select count(*)::int into v_n from public.player_ledger l
   where l.user_id = v_uid and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%';
  if v_max is null or v_n >= v_max then
    return public.hr_note_rejection('piece_sell', p_slot, jsonb_build_object('ok', false, 'error', 'sell_day_cap', 'sold', v_n, 'max', v_max)); end if;
  -- THE SALE: the row first (so the envelope hr_apply answers no longer holds it), then the gold; a refused credit undoes the delete
  begin
    delete from public.trait_pieces where id = v_p.id;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', v_bid,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'piece_sell', 'piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot,
                                                                      'rarity', v_p.rarity, 'traits', v_p.traits, 'signature', v_p.signature,
                                                                      'il', v_p.item_level, 'ground', v_p.hunt_id, 'depth', v_p.depth,
                                                                      'found_by', v_p.found_slot, 'at_ms', v_p.at_ms, 'unit_gold', v_bid))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRP72', message = 'piece_sell: hr_apply refused'; end if;
  exception when sqlstate 'HRP72' then
    return public.hr_note_rejection('piece_sell', p_slot, v_a || jsonb_build_object('ok', false));
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the piece gone, the purse paid
end $function$;

CREATE OR REPLACE FUNCTION public.hr_piece_give(p_slot integer, p_piece uuid, p_to_user uuid, p_to_slot integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_p public.trait_pieces%rowtype; v_seat public.trait_piece_seats%rowtype;
  v_max int; v_n int; v_was jsonb; v_s int;
begin
  -- PIECE-GIVE (1267-piece-give.sql): one free Rare or Very Rare of the caller's account to a friend's hero that sat in the hunt when it
  -- dropped (the seats the trigger recorded then), the piece still as it dropped, within 48 h, once ever, three a day an account (and
  -- three received a day). Nothing is created or priced.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_to_user is null or p_to_user = v_uid or p_to_slot is null or p_to_slot < 0 or p_to_slot > 5 then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'bad_target')); end if;
  v_verb := 'piece_give:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_give', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection('piece_give', p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE ACCOUNT'S GIVE KEY: the day's count below is exact across the account's heroes (taken after the hero, before the piece)
  perform pg_advisory_xact_lock(hashtextextended('piece_give:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  if v_p.rarity not in ('rare', 'very_rare') then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_giftable', 'rarity', v_p.rarity)); end if;
  if v_p.worn_slot is not null then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_worn',
      'worn', jsonb_build_object('slot', v_p.worn_slot, 'equip_slot', v_p.worn_equip_slot))); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out before it is given
  if v_p.stored then return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_stored')); end if;
  if v_p.escrow is not null then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_escrowed')); end if;
  -- ONCE, EVER: a piece given before is never given again, by anyone
  if exists (select 1 from public.trait_piece_gifts g where g.piece_id = v_p.id) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_given')); end if;
  -- THE SEAT: that hero sat in the piece's instance at the drop, and the piece dropped for this account (the trigger's row)
  select * into v_seat from public.trait_piece_seats s
   where s.piece_id = v_p.id and s.to_user = p_to_user and s.to_slot = p_to_slot and s.user_id = v_uid;
  if v_seat.piece_id is null or not exists (select 1 from public.player_state ps where ps.user_id = p_to_user and ps.slot = p_to_slot) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_shared')); end if;
  if v_seat.until_at <= now() then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'give_expired',
      'until_ms', floor(extract(epoch from v_seat.until_at) * 1000)::bigint)); end if;
  -- STILL WHAT DROPPED (Security S-114 C-1): a carry-over rewrites base and item Level in place, onto a base the giver bought or made
  -- and paid to carry; only the piece the hunt found may cross to another account
  if v_p.base is distinct from v_seat.base or v_p.item_level is distinct from v_seat.item_level then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_changed')); end if;
  if not exists (select 1 from public.friend_links f where f.user_lo = least(v_uid, p_to_user) and f.user_hi = greatest(v_uid, p_to_user)) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'not_friend')); end if;
  if exists (select 1 from public.trait_pieces q where q.instance_id = v_p.instance_id and q.user_id = p_to_user and q.found_slot = p_to_slot
                and q.at_ms = v_p.at_ms and q.kill_unit = v_p.kill_unit) then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_twin')); end if;
  -- THE DAY FUSE: the account's gives since the UTC day began, from the append-only gift rows, under the give key
  select r.day_max into v_max from public.hr_piece_give_rules() r;
  select count(*)::int into v_n from public.trait_piece_gifts g where g.from_user = v_uid and g.at >= public.hr_utc_day_start(now());
  if v_max is null or v_n >= v_max then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'give_day_cap', 'given', v_n, 'max', v_max)); end if;
  -- THE RECEIVER'S DAY FUSE: an account takes at most day_max gifts a UTC day from everyone (it caps receiving; one alt can still
  -- roughly double a main's Rares). The receiver's own key, taken after the giver's: 'piece_got:' never nests a 'piece_give:' key, so
  -- two friends giving each other never wait in a ring
  perform pg_advisory_xact_lock(hashtextextended('piece_got:' || p_to_user::text, 0));
  select count(*)::int into v_n from public.trait_piece_gifts g where g.to_user = p_to_user and g.at >= public.hr_utc_day_start(now());
  if v_n >= v_max then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'receive_day_cap', 'got', v_n, 'max', v_max)); end if;
  -- THE GIVE: the row changes owner (the kill index fences a twin the probe above missed), the seats go, the gift and both journals
  v_was := jsonb_build_object('piece', v_p.id, 'base', v_p.base, 'slot', v_p.slot, 'rarity', v_p.rarity, 'traits', v_p.traits, 'il', v_p.item_level,
                              'ground', v_p.hunt_id, 'depth', v_p.depth, 'found_by', v_p.found_slot, 'at_ms', v_p.at_ms, 'instance', v_p.instance_id);
  begin
    update public.trait_pieces set user_id = p_to_user, found_slot = p_to_slot where id = v_p.id;
  exception when unique_violation then
    return public.hr_note_rejection('piece_give', p_slot, jsonb_build_object('ok', false, 'error', 'piece_twin'));
  end;
  delete from public.trait_piece_seats where user_id = v_uid and piece_id = v_p.id;
  insert into public.trait_piece_gifts (piece_id, from_user, from_slot, to_user, to_slot) values (v_p.id, v_uid, p_slot, p_to_user, p_to_slot);
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta) values
    (v_uid, p_slot, 'trait', v_verb, v_p.base,
     v_was || jsonb_build_object('reason', 'piece_give', 'to', jsonb_build_object('user', p_to_user, 'slot', p_to_slot))),
    (p_to_user, p_to_slot, 'trait', 'piece_got:' || v_p.id, v_p.base,
     v_was || jsonb_build_object('reason', 'piece_got', 'from', jsonb_build_object('user', v_uid, 'slot', p_slot)));
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, jsonb_build_object('ok', true, 'piece', v_p.id, 'to', jsonb_build_object('user', p_to_user, 'slot', p_to_slot)), now())
    on conflict (user_id, intent_id) do nothing;
  -- THE RECEIVER'S OPEN SCREENS read themselves (a courtesy: no state in it; a closed one reads the piece at its next load)
  for v_s in select ps.slot from public.player_state ps where ps.user_id = p_to_user order by ps.slot loop
    perform public.hr_hero_nudge(p_to_user, v_s);
  end loop;
  return public.hr_state_of(v_uid, p_slot);   -- rule 11: the giver's hero, the piece gone from its section
end $function$;

CREATE OR REPLACE FUNCTION public.hr_carry_piece_refusal(p_piece trait_pieces)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- CARRY-OVER (1144-carry-over.sql): what shuts a piece itself, whatever the base: a Signature IS its piece (21 section 2.3), a worn piece
  -- comes off first, the market's hold is the market's. null for a piece that may move.
  if p_piece.rarity = 'signature' or p_piece.signature is not null then return jsonb_build_object('ok', false, 'error', 'signature'); end if;
  if p_piece.worn_slot is not null then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out first
  if p_piece.stored then return jsonb_build_object('ok', false, 'error', 'piece_stored'); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  if jsonb_typeof(p_piece.traits) is distinct from 'array' or jsonb_array_length(p_piece.traits) = 0 then return jsonb_build_object('ok', false, 'error', 'no_trait'); end if;
  return null;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_reroll_refusal(p_piece trait_pieces, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- TRAIT-REROLL (1368-trait-reroll.sql): what shuts a piece to a reroll by hero p_slot; null for one that may be rerolled.
  if p_piece.rarity = 'signature' or p_piece.signature is not null then return jsonb_build_object('ok', false, 'error', 'signature'); end if;
  if p_piece.rarity <> 'rare' or jsonb_array_length(p_piece.traits) <> 1 then return jsonb_build_object('ok', false, 'error', 'very_rare'); end if;
  if p_piece.worn_slot is not null and p_piece.worn_slot is distinct from p_slot then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out first
  if p_piece.stored then return jsonb_build_object('ok', false, 'error', 'piece_stored'); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  if exists (select 1 from public.hr_piece_fixed f where f.item_id = p_piece.base) then return jsonb_build_object('ok', false, 'error', 'fixed_trait'); end if;
  if array_length(public.hr_reroll_pool(p_piece), 1) is null then return jsonb_build_object('ok', false, 'error', 'no_other_trait'); end if;
  return null;
end $function$;

-- ── §5 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_piece_stored_used()', 'public.hr_piece_store(integer,uuid[],boolean)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_piece_store(int, uuid[], boolean) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_piece_store';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_store', 'p_slot integer, p_pieces uuid[], p_stored boolean', 'authenticated',
   'added 1512-rare-storage.sql: puts the caller''s own free Rares in Storage or takes them out; a mark on the row, no gold, item or owner moves');

-- ── §6 THE SELF-CHECK, on two throwaway accounts, rolled back ──
--   (a) in and out keeps the row to the byte, is told in the section, and a second press changes nothing
--   (b) another account's, a worn, a held and a sealed piece refuse, and one refusal keeps every other piece where it was
--   (c) worn, held or crossing accounts takes it out; the check refuses the mark beside a use
--   (d) the sale and the shared refusals say piece_stored
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001512001';
  v_o constant uuid := '000000c0-0000-4000-a000-000001512002';
  v_flag boolean; v jsonb; v_a uuid; v_b uuid; v_x uuid; v_q uuid; v_t text; v_hunt text; v_base text; v_row jsonb; v_ver bigint; v_r public.trait_pieces%rowtype; i int;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms) '
    || 'values ($1, 0, $2, ''body'', 60, ''rare'', jsonb_build_array(jsonb_build_object(''id'', $3, ''rank'', 1)), $4, 0, 1, gen_random_uuid(), 1, 1000) returning id';
begin
  select enabled into v_flag from public.hr_flags where key = 'trait_pieces';
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'rare-storage §6 probe'), (v_o, 'rare-storage §6 probe') on conflict (user_id) do nothing;
    foreach v_q in array array[v_o, v_u] loop
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'rare-storage §6: hr_create_character refused: %', v; end if;
    end loop;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select t.trait_id, t.source into v_t, v_hunt from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    select min(b.item_id) into v_base from public.hr_item_slots b where b.equip_slot = 'body';
    execute ins into v_a using v_u, v_base, v_t, v_hunt;
    execute ins into v_b using v_u, v_base, v_t, v_hunt;
    execute ins into v_x using v_o, v_base, v_t, v_hunt;
    -- (a)
    select to_jsonb(p) - 'stored' into v_row from public.trait_pieces p where p.id = v_a;
    v := public.hr_piece_store(0, array[v_a], true);
    if coalesce(v->>'ok', '') <> 'true' or (select e.value->'stored' from jsonb_array_elements(v->'pieces'->'pieces') e where e.value->>'id' = v_a::text) is distinct from 'true'::jsonb
       or (select count(*) from jsonb_array_elements(v->'pieces'->'pieces') e where e.value ? 'stored') <> 1 then raise exception 'rare-storage §6(a): the deposit answered %', coalesce(v->>'error', (v->'pieces')::text); end if;
    select version into v_ver from public.player_state where user_id = v_u and slot = 0;
    v := public.hr_piece_store(0, array[v_a], true);
    if (select version from public.player_state where user_id = v_u and slot = 0) <> v_ver then raise exception 'rare-storage §6(a): a second press changed something'; end if;
    v := public.hr_piece_store(0, array[v_a], false);
    if coalesce(v->>'ok', '') <> 'true' or (select to_jsonb(p) - 'stored' from public.trait_pieces p where p.id = v_a and not p.stored) is distinct from v_row
       or (select count(*) from public.trait_pieces where user_id = v_u) <> 2 then raise exception 'rare-storage §6(a): the way out changed the piece'; end if;
    -- (b)
    if public.hr_piece_store(0, array[v_a, v_x], true)->>'error' is distinct from 'unknown_piece' then raise exception 'rare-storage §6(b): another account''s piece was taken'; end if;
    for i in 1 .. 3 loop
      if i = 1 then update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = v_b;
      elsif i = 2 then update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, escrow = 'market' where id = v_b;
      else update public.trait_pieces set escrow = null, unopened = true where id = v_b; end if;
      v := public.hr_piece_store(0, array[v_a, v_b], true);
      if v->>'error' is distinct from (array['piece_worn', 'piece_escrowed', 'piece_sealed'])[i] then raise exception 'rare-storage §6(b): case % answered %', i, v->>'error'; end if;
    end loop;
    if exists (select 1 from public.trait_pieces where user_id in (v_u, v_o) and stored) then raise exception 'rare-storage §6(b): a refused press stored one'; end if;
    if public.hr_piece_store(0, array[v_a, v_a], true)->>'error' is distinct from 'bad_pieces' or public.hr_piece_store(0, '{}'::uuid[], true)->>'error' is distinct from 'bad_pieces'
       or public.hr_piece_store(0, array[v_a], null)->>'error' is distinct from 'bad_value' then raise exception 'rare-storage §6(b): a malformed press was taken'; end if;
    -- (c)
    begin
      update public.trait_pieces set stored = true where id = v_b;
      raise exception 'rare-storage §6(c): a sealed piece took the mark';
    exception when check_violation then null; end;
    update public.trait_pieces set unopened = false where id = v_b;
    for i in 1 .. 3 loop
      update public.trait_pieces set stored = true where id = v_b;
      if i = 1 then update public.trait_pieces set worn_slot = 0, worn_equip_slot = 'body', worn_at = now() where id = v_b;
      elsif i = 2 then update public.trait_pieces set escrow = 'market' where id = v_b;
      else update public.trait_pieces set user_id = v_o where id = v_b; end if;
      if (select stored from public.trait_pieces where id = v_b) then raise exception 'rare-storage §6(c): use % left it in Storage', i; end if;
      update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, escrow = null where id = v_b;
    end loop;
    -- (d)
    v := public.hr_piece_store(0, array[v_a], true);
    select * into v_r from public.trait_pieces where id = v_a;
    if public.hr_piece_sell(0, v_a, 1, gen_random_uuid())->>'error' is distinct from 'piece_stored' or public.hr_piece_give(0, v_a, v_o, 0, gen_random_uuid())->>'error' is distinct from 'piece_stored'
       or public.hr_carry_piece_refusal(v_r)->>'error' is distinct from 'piece_stored' or public.hr_reroll_refusal(v_r, 0)->>'error' is distinct from 'piece_stored'
       or not exists (select 1 from public.trait_pieces where id = v_a and stored and user_id = v_u) then raise exception 'rare-storage §6(d): a stored piece could be taken away'; end if;
    raise exception using errcode = 'HR512', message = 'rare-storage §6 complete - rolling back';
  exception when sqlstate 'HR512' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o))
     or (select enabled from public.hr_flags where key = 'trait_pieces') is distinct from v_flag then raise exception 'rare-storage §6: a probe row or the switch leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'rare-storage: in and out keep the row, any use takes it out, nothing sells, gives, breaks or changes it from Storage; all green';
end $chk$;
