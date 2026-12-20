-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1363-trait-reroll.sql — A RARE'S TRAIT REROLLED FOR GOLD: PAY, SEE TWO OTHER TRAITS OF ITS SLOT, TAKE ONE OR KEEP
--   YOURS (lane/trait-reroll, 2026-12-19; Tyler the same day: "Can we put a gold sink in to reroll traits on gear maybe?";
--   13-security-list.md S-131; the catalogue is 1362-group-sinks-catalogue.generated.sql).
--
-- STATUS: supabase/migration-notes/1363-trait-reroll.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1362. It restates NO existing body: every function here is new, so no pin of another file
--   moves. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §6 self-check.
--
-- ── THE SWITCHES ─────────────────────────────────────────────────────────────
-- `trait_pieces` (1071; off, pieces_dark) and `trait_reroll` (this file's; off, not_open), both read on every call. LIVE AT APPLY:
--   `trait_reroll` is inserted true (on conflict do nothing, so a re-apply never flips a switch someone moved). To hold it, flip it false in
--   the same apply.
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- WHAT. One of the account's Rares, whose one Trait is replaced by another of the same piece slot AT THE SAME RANK. Two presses: the paid
--   one (hr_trait_reroll) burns the fee and writes the OFFER, `offers` other Traits the server drew; the free one (hr_reroll_pick) takes one
--   of them or keeps the piece as it is, and the offer is gone. The offer is a row, so a reload, a closed tab or a second device shows the
--   same Traits and never draws again. A new paid press replaces an open offer.
-- THE POOL (hr_reroll_pool): every Trait of the piece's slot whose home ground is open (hr_piece_traits beside hr_piece_grounds: a Trait
--   nobody can find is never sold), less the piece's own and the ones its weapon cannot use (hr_reroll_only). Drawn uniformly, distinct,
--   ordered by gen_random_uuid() (the server's cryptographic source, never random()).
-- REFUSED: a Signature (signature), two Traits (very_rare: none drops yet and which of the two would move is a question of its own), a
--   piece the market holds (piece_escrowed), one ANOTHER hero wears (piece_worn: that hero may be hunting in it; the pressing hero's own
--   worn piece is fine, it is in town), a named piece that always carries its Trait (fixed_trait: hr_piece_fixed), a slot with no other
--   open Trait (no_other_trait), another account's (unknown_piece).
-- THE PRICE. hr_reroll_fee(item Level, rank, times): hours of wage by rank, half again for each reroll THIS PIECE ever had. The count
--   (trait_rerolls.times) stays with the piece when it is given or sold, so handing a piece round never resets its price.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- INTERNAL (owner only): hr_reroll_pool(trait_pieces) -> text[] · hr_reroll_refusal(trait_pieces, slot) -> jsonb or null ·
--   hr_reroll_quote_of(user, slot, piece) -> { ok, piece, why, trait, rank, times, fee, pool, shows, offer [trait id] or null, day { done,
--   max } } · hr_reroll_day_done(user) -> int, from the append-only ledger.
-- hr_reroll_quote(p_slot int, p_piece uuid) -> jsonb   authenticated, read-only but its rate counter (30 a minute an account): the quote
--   || { at, version }. Refusals: not_signed_in · pieces_dark · not_open · bad_slot · bad_piece · rate_limited · no_character · unknown_piece
-- hr_trait_reroll(p_slot int, p_piece uuid, p_fee bigint, p_idem uuid) -> jsonb   authenticated, MONEY. p_fee is the fee the player was
--   shown: another is quote_changed and moves nothing. Refusals: the read's, and bad_idem · bad_quote · intent_in_flight / intent_mismatch ·
--   hunt_open · the rule's own · quote_changed · reroll_day_cap · insufficient_gold and hr_apply's own. Ok: hr_apply's envelope (rule 11) ||
--   { reroll: the fresh quote, its offer in it }; a replay answers the envelope and the same offer.
-- hr_reroll_pick(p_slot int, p_piece uuid, p_trait text, p_idem uuid) -> jsonb   authenticated, REWRITES A TRADEABLE PIECE, no gold.
--   p_trait is one of the offer's, or null to keep the piece's own. Refusals: the above, and no_offer (nothing open, or the piece changed
--   hands or Trait since) · not_offered. Ok: hr_apply's envelope || { reroll }.
-- JOURNAL: one player_ledger row a press, through hr_apply. The paid one: kind shop, intent trait_reroll:<piece>, gold -fee, meta { reason,
--   piece, base, il, rank, from, offer, times, fee }. The pick: kind equip, intent reroll_pick:<piece>:<trait or ->, meta { reason, piece,
--   rank, from, to, offer }.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- LOCK ORDER: the hero (hr_hunt_lock) -> the account's reroll key ('trait_reroll:<user>', so the day count is exact across heroes) -> the
--   piece row (for update) -> the purse (hr_apply). hr_carry_over and hr_piece_sell take hero -> piece -> purse: one order. trait_rerolls is
--   read and written only under its piece's row lock.
-- The key: hr_intent_replay before the gate and again under the hero's lock; hr_apply claims it on the verb name trait_reroll:<piece> (or
--   reroll_pick:<piece>:<trait>), so a key replayed for another piece or pick is intent_mismatch. The writes are ONE subtransaction: the
--   offer or the Trait, then hr_apply; a refusal rolls both back, so a refused payment shows no Trait.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Three authenticated verbs naming a slot, a piece id, a Trait id and a gold figure, reaching only the caller's own heroes and pieces
--   (auth.uid()). The gold figure only refuses. Nothing is minted: gold is destroyed, no piece is made, rank and rarity never move, and the
--   Store's bid (hr_piece_store_bid) reads rarity, item Level and rank, so a reroll never sells for more. A Trait may be written only from
--   the server's own offer row. ON THE PRE-EA SECURITY LIST (S-131).
-- COST: off the settle path (no section, no engine read, no trigger). A press is one hero lock, one key, one piece row and one hr_apply.
-- EDGE: none. CLIENT: src/session/trait-reroll.js, src/shell/windows/inventory/reroll.js.
-- REVERSIBLE: drop the seven functions, trait_rerolls, their baseline rows and the switch row. A Trait already taken stays, as the ledger says.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_reroll_terms') is null or to_regclass('public.hr_reroll_only') is null
     or to_regprocedure('public.hr_reroll_fee(integer,integer,integer)') is null then
    raise exception 'PRECONDITION: the catalogue first (1362-group-sinks-catalogue.generated.sql)'; end if;
  if to_regclass('public.trait_pieces') is null or to_regclass('public.hr_piece_traits') is null or to_regclass('public.hr_piece_fixed') is null
     or to_regclass('public.hr_piece_grounds') is null or to_regclass('public.hr_hunt_weapons') is null then
    raise exception 'PRECONDITION: the piece table and its catalogue first (1071-trait-pieces.sql)'; end if;
  if to_regprocedure('public.hr_apply(uuid,integer,bigint,uuid,jsonb)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_rpc_gate(text)') is null
     or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null or to_regprocedure('public.hr_flag_on(text)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null
     or to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null or to_regprocedure('public.hr_rate_ok(uuid,text,integer,interval)') is null
     or to_regprocedure('public.hr_access_check()') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null
     or to_regclass('public.hr_client_rpc_baseline') is null or to_regclass('public.hr_flags') is null then
    raise exception 'PRECONDITION: a helper or table this file calls is missing'; end if;
end $mig$;

-- ── §1 THE SWITCH AND THE TABLE ──────────────────────────────────────────────
insert into public.hr_flags (key, enabled, note) values
  ('trait_reroll', true, '1363-trait-reroll.sql: the Trait reroll (hr_reroll_quote, hr_trait_reroll, hr_reroll_pick). LIVE AT APPLY. Off holds the verbs at not_open.')
  on conflict (key) do nothing;

create table if not exists public.trait_rerolls (
  piece_id   uuid primary key references public.trait_pieces (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  times      int not null default 0 check (times >= 0),
  from_trait text check (from_trait is null or from_trait ~ '^[a-z0-9_]{1,64}$'),
  offer      text[] check (offer is null or array_length(offer, 1) between 1 and 8),
  at         timestamptz not null default now(),
  check ((offer is null) = (from_trait is null))
);
create index if not exists trait_rerolls_user on public.trait_rerolls (user_id);
alter table public.trait_rerolls enable row level security;
revoke all on table public.trait_rerolls from public, anon, authenticated, service_role;
comment on table public.trait_rerolls is '1363-trait-reroll.sql: a piece''s rerolls: how many it ever had (its price; it stays with the piece) and the offer open on it, if any: the Traits drawn for user_id while the piece carried from_trait. Server only.';

-- WHAT AN ACCOUNT'S DELETION AND EXPORT DO WITH THEM (1322-account-privacy.sql: an unlisted uuid column stops every deletion)
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('trait_rerolls', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trait_rerolls', 'user_id', 'fk', 'own', '{}', '{}', 'The rerolls of a piece of theirs. Go with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE RULE (internal) ───────────────────────────────────────────────────
create or replace function public.hr_reroll_pool(p_piece public.trait_pieces)
returns text[] language sql stable set search_path = public, pg_catalog as $fn$
  -- TRAIT-REROLL (1363-trait-reroll.sql): what a reroll of this piece may show: the Traits of its slot that roll on an open ground
  -- (hr_piece_grounds holds the open ones), never the piece's own, never one its weapon cannot use (hr_reroll_only).
  select coalesce(array_agg(t.trait_id order by t.trait_id), '{}'::text[]) from public.hr_piece_traits t
   where t.slot = p_piece.slot and t.trait_id is distinct from p_piece.traits->0->>'id'
     and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)
     and (not exists (select 1 from public.hr_reroll_only o where o.trait_id = t.trait_id)
          or exists (select 1 from public.hr_reroll_only o join public.hr_hunt_weapons w on w.weapon_type = o.weapon_type
                      where o.trait_id = t.trait_id and w.item_id = p_piece.base));
$fn$;

create or replace function public.hr_reroll_refusal(p_piece public.trait_pieces, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TRAIT-REROLL (1363-trait-reroll.sql): what shuts a piece to a reroll by hero p_slot; null for one that may be rerolled.
  if p_piece.rarity = 'signature' or p_piece.signature is not null then return jsonb_build_object('ok', false, 'error', 'signature'); end if;
  if p_piece.rarity <> 'rare' or jsonb_array_length(p_piece.traits) <> 1 then return jsonb_build_object('ok', false, 'error', 'very_rare'); end if;
  if p_piece.worn_slot is not null and p_piece.worn_slot is distinct from p_slot then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  if exists (select 1 from public.hr_piece_fixed f where f.item_id = p_piece.base) then return jsonb_build_object('ok', false, 'error', 'fixed_trait'); end if;
  if array_length(public.hr_reroll_pool(p_piece), 1) is null then return jsonb_build_object('ok', false, 'error', 'no_other_trait'); end if;
  return null;
end $fn$;

create or replace function public.hr_reroll_day_done(p_user uuid)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  -- TRAIT-REROLL (1363-trait-reroll.sql): the account's paid rerolls since the UTC day began, from the append-only ledger (its gold index).
  select count(*)::int from public.player_ledger l
   where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'trait\_reroll:%';
$fn$;

create or replace function public.hr_reroll_quote_of(p_user uuid, p_slot int, p_piece uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_p public.trait_pieces%rowtype; v_o public.trait_rerolls%rowtype; t public.hr_reroll_terms%rowtype; v_n int; v_pool int;
begin
  -- TRAIT-REROLL (1363-trait-reroll.sql): the one statement of a piece's reroll, for the read and both presses. An offer counts only for the
  -- account it was drawn for and while the piece still carries the Trait it was drawn against.
  select * into v_p from public.trait_pieces p where p.id = p_piece and p.user_id = p_user;
  if v_p.id is null then return jsonb_build_object('ok', false, 'error', 'unknown_piece'); end if;
  select * into v_o from public.trait_rerolls o where o.piece_id = v_p.id;
  select * into t from public.hr_reroll_terms where id;
  v_n := coalesce(v_o.times, 0);
  v_pool := coalesce(array_length(public.hr_reroll_pool(v_p), 1), 0);
  return jsonb_build_object('ok', true, 'piece', v_p.id, 'why', public.hr_reroll_refusal(v_p, p_slot)->>'error',
    'trait', v_p.traits->0->>'id', 'rank', (v_p.traits->0->>'rank')::int, 'times', v_n,
    'fee', public.hr_reroll_fee(v_p.item_level, (v_p.traits->0->>'rank')::int, v_n), 'pool', v_pool, 'shows', least(t.offers, v_pool),
    'offer', case when v_o.user_id = p_user and v_o.from_trait = v_p.traits->0->>'id' then to_jsonb(v_o.offer) end,
    'day', jsonb_build_object('done', public.hr_reroll_day_done(p_user), 'max', t.day_max));
end $fn$;

do $mig$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_reroll_pool(public.trait_pieces)', 'public.hr_reroll_refusal(public.trait_pieces,integer)',
                               'public.hr_reroll_day_done(uuid)', 'public.hr_reroll_quote_of(uuid,integer,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
end $mig$;

-- ── §3 THE READ ──────────────────────────────────────────────────────────────
create or replace function public.hr_reroll_quote(p_slot int, p_piece uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_limit constant int := 30; v_uid uuid := auth.uid(); v_ver bigint; v jsonb;
begin
  -- TRAIT-REROLL (1363-trait-reroll.sql §3): the reroll's price and open offer for one of the caller's pieces; writes only its rate counter.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('trait_reroll') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_piece is null then return jsonb_build_object('ok', false, 'error', 'bad_piece'); end if;
  if not public.hr_rate_ok(v_uid, 'reroll_quote', c_limit, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select ps.version into v_ver from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v := public.hr_reroll_quote_of(v_uid, p_slot, p_piece);
  if coalesce(v->>'ok', 'false') <> 'true' then return v; end if;
  return v || jsonb_build_object('at', now(), 'version', v_ver);
end $fn$;

-- ── §4 THE TWO PRESSES ───────────────────────────────────────────────────────
create or replace function public.hr_trait_reroll(p_slot int, p_piece uuid, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'trait_reroll';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_q jsonb; v_fee bigint;
  v_offer text[]; v_a jsonb;
begin
  -- TRAIT-REROLL (1363-trait-reroll.sql §4): THE PAID PRESS. Contract and error taxonomy: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('trait_reroll') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'trait_reroll:' || p_piece;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'reroll', public.hr_reroll_quote_of(v_uid, p_slot, p_piece)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on the lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'reroll', public.hr_reroll_quote_of(v_uid, p_slot, p_piece)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): gear and what is done to it change in town
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  -- THE ACCOUNT'S REROLL KEY, then THE PIECE (hero -> key -> piece -> purse: the header)
  perform pg_advisory_xact_lock(hashtextextended('trait_reroll:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  v_r := public.hr_reroll_refusal(v_p, p_slot);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PRICE IS THE SERVER'S, HERE, under the piece's lock: what the player saw is compared and never used. FAIL CLOSED on a fee the
  -- server cannot state, or of nothing (the day fuse counts rerolls by the gold they burned).
  v_q := public.hr_reroll_quote_of(v_uid, p_slot, v_p.id);
  v_fee := (v_q->>'fee')::bigint;
  if v_fee is null or v_fee < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', v_q)); end if;
  if (v_q->'day'->>'max') is null or (v_q->'day'->>'done')::int >= (v_q->'day'->>'max')::int then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'reroll_day_cap') || (v_q->'day')); end if;
  -- THE DRAW: distinct, uniform, the server's cryptographic source
  select array_agg(d.t) into v_offer from (select x.t from unnest(public.hr_reroll_pool(v_p)) x(t) order by gen_random_uuid() limit (v_q->>'shows')::int) d;
  if v_offer is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_other_trait')); end if;
  /* ALL OR NOTHING: the offer, then the purse through hr_apply. A refused payment takes the offer back and the answer never names it. */
  begin
    insert into public.trait_rerolls as o (piece_id, user_id, times, from_trait, offer, at) values (v_p.id, v_uid, 1, v_p.traits->0->>'id', v_offer, now())
      on conflict (piece_id) do update set user_id = excluded.user_id, times = o.times + 1, from_trait = excluded.from_trait, offer = excluded.offer, at = excluded.at;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'trait_reroll', 'piece', v_p.id, 'base', v_p.base, 'il', v_p.item_level,
                                                                      'rank', (v_p.traits->0->>'rank')::int, 'from', v_p.traits->0->>'id', 'offer', to_jsonb(v_offer),
                                                                      'times', (v_q->>'times')::int + 1, 'fee', v_fee))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHR01', message = 'trait_reroll: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'CHR02', message = 'trait_reroll: replayed'; end if;
  exception
    when sqlstate 'CHR01' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then jsonb_build_object('quote', v_q) else '{}'::jsonb end;
    when sqlstate 'CHR02' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'reroll', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id));
  end;
  return v_a || jsonb_build_object('reroll', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id));
end $fn$;

create or replace function public.hr_reroll_pick(p_slot int, p_piece uuid, p_trait text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'reroll_pick';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_o public.trait_rerolls%rowtype;
  v_own text; v_to text; v_a jsonb;
begin
  -- TRAIT-REROLL (1363-trait-reroll.sql §4): THE FREE PRESS: one of the open offer's Traits, at the rank the piece holds, or null to keep
  -- the piece's own. Either closes the offer.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('trait_reroll') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_trait is not null and p_trait !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered')); end if;
  v_verb := 'reroll_pick:' || p_piece || ':' || coalesce(p_trait, '-');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'reroll', public.hr_reroll_quote_of(v_uid, p_slot, p_piece)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'reroll', public.hr_reroll_quote_of(v_uid, p_slot, p_piece)); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  v_r := public.hr_reroll_refusal(v_p, p_slot);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_own := v_p.traits->0->>'id';
  select * into v_o from public.trait_rerolls o where o.piece_id = v_p.id for update;
  if v_o.offer is null or v_o.user_id is distinct from v_uid or v_o.from_trait is distinct from v_own then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_offer', 'quote', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id))); end if;
  if p_trait is not null and not (p_trait = any (v_o.offer)) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered', 'quote', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id))); end if;
  v_to := coalesce(p_trait, v_own);
  begin
    update public.trait_rerolls set offer = null, from_trait = null, at = now() where piece_id = v_p.id and user_id = v_uid;
    if p_trait is not null then
      update public.trait_pieces set traits = jsonb_build_array((v_p.traits->0) || jsonb_build_object('id', p_trait)) where id = v_p.id; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'journal', jsonb_build_object('kind', 'equip', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'reroll_pick', 'piece', v_p.id, 'rank', (v_p.traits->0->>'rank')::int,
                                                                      'from', v_own, 'to', v_to, 'offer', to_jsonb(v_o.offer)))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHR01', message = 'reroll_pick: hr_apply refused'; end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'CHR02', message = 'reroll_pick: replayed'; end if;
  exception
    when sqlstate 'CHR01' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false));
    when sqlstate 'CHR02' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true, 'reroll', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id));
  end;
  return v_a || jsonb_build_object('reroll', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id));
end $fn$;

-- ── §5 THE GRANTS AND THE CLIENT SURFACE ─────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_reroll_quote(integer,uuid)', 'public.hr_trait_reroll(integer,uuid,bigint,uuid)', 'public.hr_reroll_pick(integer,uuid,text,uuid)'] loop
    execute format('revoke execute on function %s from public, anon, service_role', v_sig);
    execute format('grant execute on function %s to authenticated', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  if to_regclass('public.hr_gm_wall_allow') is not null then
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_reroll_quote', 'its own pieces'), ('hr_trait_reroll', 'its own pieces'), ('hr_reroll_pick', 'its own pieces')
      on conflict (rpc) do update set why = excluded.why;
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_reroll_quote', 'hr_trait_reroll', 'hr_reroll_pick');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_reroll_quote', 'p_slot integer, p_piece uuid', 'authenticated',
   'added 1363-trait-reroll.sql (lane/trait-reroll): read-only - what the next reroll of one of the account''s pieces costs and the offer open on it, 30 a minute'),
  ('hr_trait_reroll', 'p_slot integer, p_piece uuid, p_fee bigint, p_idem uuid', 'authenticated',
   'added 1363-trait-reroll.sql (lane/trait-reroll): MONEY - burns the server''s fee and draws other Traits of the piece''s slot; refuses quote_changed, a day fuse an account'),
  ('hr_reroll_pick', 'p_slot integer, p_piece uuid, p_trait text, p_idem uuid', 'authenticated',
   'added 1363-trait-reroll.sql (lane/trait-reroll): REWRITES A PIECE - one of the server''s own drawn Traits at the piece''s rank, or null to keep its own; no gold');

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the pool: every offer's home is open, no piece's own Trait, no bow's Trait on a sword, and a bow does get it.
-- (b) the paid press: the fee leaves once, the offer is written, the Trait is untouched; the key replayed shows the same offer and burns
--     nothing; another fee, an empty purse, a named piece, another hero's worn piece, the market's, another account's, past the day fuse:
--     refused, nothing moved.
-- (c) the pick: a Trait not offered refused; one offered lands at the same rank; the offer is gone; the price grew; keeping burns nothing; a
--     piece handed on keeps its count and loses the offer. (d) the dark switch, the grants, nothing leaked.
do $$
declare
  v_u uuid := gen_random_uuid(); v_o uuid := gen_random_uuid(); v_p uuid; v jsonb; v_g bigint; v_fee bigint; v_k uuid := gen_random_uuid(); v_k2 uuid := gen_random_uuid();
  v_sword text; v_bow text; v_t text; v_hunt text; v_fixed text; v_on boolean; v_row public.trait_pieces%rowtype;
begin
  select w.item_id into v_sword from public.hr_hunt_weapons w join public.hr_item_slots b on b.item_id = w.item_id
    where w.weapon_type = 'sword' and not exists (select 1 from public.hr_piece_fixed f where f.item_id = w.item_id) order by w.item_id limit 1;
  select w.item_id into v_bow from public.hr_hunt_weapons w join public.hr_item_slots b on b.item_id = w.item_id
    where w.weapon_type = 'ranged' and not exists (select 1 from public.hr_piece_fixed f where f.item_id = w.item_id) order by w.item_id limit 1;
  select f.item_id into v_fixed from public.hr_piece_fixed f order by f.item_id limit 1;
  select g.hunt_id into v_hunt from public.hr_piece_grounds g order by g.hunt_id limit 1;
  select f.enabled into v_on from public.hr_flags f where f.key = 'trait_reroll';
  begin
    insert into auth.users (id) values (v_u), (v_o);
    insert into public.player_state (user_id, slot) values (v_u, 0), (v_u, 1), (v_o, 0);
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'trait_reroll');
    insert into public.account_wallet (user_id, gold) values (v_u, 5000000), (v_o, 5000000) on conflict (user_id) do update set gold = excluded.gold;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_sword, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 2}]', v_hunt, 60, 1, gen_random_uuid(), 1, 1) returning id into v_p;
    -- (a)
    select * into v_row from public.trait_pieces where id = v_p;
    if 'file_breaker' = any (public.hr_reroll_pool(v_row)) or 'long_draw' = any (public.hr_reroll_pool(v_row)) or 'damped_down' = any (public.hr_reroll_pool(v_row)) then
      raise exception 'VERIFY(a): a sword''s pool holds its own Trait, a bow''s or a healer''s: %', public.hr_reroll_pool(v_row); end if;
    v_row.base := v_bow;
    if not ('long_draw' = any (public.hr_reroll_pool(v_row))) then raise exception 'VERIFY(a): a bow''s pool misses its own Trait'; end if;
    if exists (select 1 from unnest(public.hr_reroll_pool(v_row)) x(t) join public.hr_piece_traits pt on pt.trait_id = x.t
                where pt.slot <> 'weapon' or not exists (select 1 from public.hr_piece_grounds g where g.hunt_id = pt.source)) then
      raise exception 'VERIFY(a): a Trait of another slot or a shut ground is offered'; end if;
    -- (b)
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_reroll_quote(0, v_p);
    v_fee := (v->>'fee')::bigint;
    if coalesce(v->>'ok', 'false') <> 'true' or v->>'why' is not null or v_fee is distinct from public.hr_reroll_fee(60, 2, 0) or v->>'offer' is not null
       or (v->>'shows')::int <> (select t.offers from public.hr_reroll_terms t where t.id) then
      raise exception 'VERIFY(b): the quote answered %', v; end if;
    if public.hr_trait_reroll(0, v_p, v_fee - 1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(b): another price was taken'; end if;
    v := public.hr_trait_reroll(0, v_p, v_fee, v_k);
    if coalesce(v->>'ok', 'false') <> 'true' or jsonb_array_length(v->'reroll'->'offer') <> (v->'reroll'->>'shows')::int or v->'reroll'->'offer' ? 'file_breaker' then
      raise exception 'VERIFY(b): the press answered % (%)', v->'reroll', v->>'error'; end if;
    if public.hr_purse_of(v_u) <> 5000000 - v_fee or (select traits->0->>'id' from public.trait_pieces where id = v_p) <> 'file_breaker' then
      raise exception 'VERIFY(b): the fee or the piece moved otherwise'; end if;
    if public.hr_trait_reroll(0, v_p, v_fee, v_k)->'reroll'->'offer' is distinct from v->'reroll'->'offer' or public.hr_purse_of(v_u) <> 5000000 - v_fee
       or (select times from public.trait_rerolls where piece_id = v_p) <> 1 then raise exception 'VERIFY(b): a replayed key drew or charged again'; end if;
    -- (c)
    if public.hr_reroll_pick(0, v_p, 'numbed', gen_random_uuid())->>'error' is distinct from 'not_offered' then raise exception 'VERIFY(c): a Trait not offered was taken'; end if;
    v_t := v->'reroll'->'offer'->>0;
    v := public.hr_reroll_pick(0, v_p, v_t, v_k2);
    if coalesce(v->>'ok', 'false') <> 'true' or (select traits from public.trait_pieces where id = v_p) <> jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 2))
       or v->'reroll'->>'offer' is not null or (v->'reroll'->>'fee')::bigint is distinct from public.hr_reroll_fee(60, 2, 1) or (v->'reroll'->>'fee')::bigint <= v_fee then
      raise exception 'VERIFY(c): the pick answered % (%)', v->'reroll', v->>'error'; end if;
    if public.hr_reroll_pick(0, v_p, v_t, v_k2)->>'replayed' is distinct from 'true' or public.hr_reroll_pick(0, v_p, null, gen_random_uuid())->>'error' is distinct from 'no_offer' then
      raise exception 'VERIFY(c): a closed offer was picked again'; end if;
    v_g := public.hr_purse_of(v_u) - public.hr_reroll_fee(60, 2, 1);
    v := public.hr_trait_reroll(0, v_p, public.hr_reroll_fee(60, 2, 1), gen_random_uuid());
    if coalesce(public.hr_reroll_pick(0, v_p, null, gen_random_uuid())->>'ok', 'false') <> 'true' or (select traits->0->>'id' from public.trait_pieces where id = v_p) <> v_t
       or public.hr_purse_of(v_u) <> v_g then raise exception 'VERIFY(c): keeping the Trait moved something'; end if;
    -- an offer is its account's: the piece handed on carries its count, never the offer
    v := public.hr_trait_reroll(0, v_p, public.hr_reroll_fee(60, 2, 2), gen_random_uuid());
    update public.trait_pieces set user_id = v_o, found_slot = 0 where id = v_p;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_reroll_quote(0, v_p);
    if v->>'offer' is not null or (v->>'times')::int <> 3 or public.hr_reroll_pick(0, v_p, null, gen_random_uuid())->>'error' is distinct from 'no_offer' then
      raise exception 'VERIFY(c): a given piece kept another account''s offer or lost its count: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    if public.hr_trait_reroll(0, v_p, 1, gen_random_uuid())->>'error' is distinct from 'unknown_piece' then raise exception 'VERIFY(b): another account''s piece was rerolled'; end if;
    update public.trait_pieces set user_id = v_u where id = v_p;
    -- (b) the piece's own refusals
    update public.trait_pieces set worn_slot = 1, worn_equip_slot = 'weapon', worn_at = now() where id = v_p;
    if public.hr_trait_reroll(0, v_p, 1, gen_random_uuid())->>'error' is distinct from 'piece_worn' or public.hr_reroll_quote(1, v_p)->>'why' is not null then
      raise exception 'VERIFY(b): the worn rule answered otherwise'; end if;
    update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null, escrow = 'market' where id = v_p;
    if public.hr_trait_reroll(0, v_p, 1, gen_random_uuid())->>'error' is distinct from 'piece_escrowed' then raise exception 'VERIFY(b): the market''s piece was rerolled'; end if;
    update public.trait_pieces set escrow = null, base = v_fixed where id = v_p;
    if public.hr_trait_reroll(0, v_p, 1, gen_random_uuid())->>'error' is distinct from 'fixed_trait' then raise exception 'VERIFY(b): a named piece was rerolled'; end if;
    update public.trait_pieces set base = v_sword where id = v_p;
    update public.account_wallet set gold = 10 where user_id = v_u;
    v := public.hr_trait_reroll(0, v_p, public.hr_reroll_fee(60, 2, 3), gen_random_uuid());
    if v->>'error' is distinct from 'insufficient_gold' or v ? 'reroll' or public.hr_purse_of(v_u) <> 10
       or (select times from public.trait_rerolls where piece_id = v_p) <> 3 then raise exception 'VERIFY(b): an empty purse drew: %', v; end if;
    update public.account_wallet set gold = 40000000 where user_id = v_u;
    update public.hr_reroll_terms set day_max = 3 where id;
    if public.hr_trait_reroll(0, v_p, public.hr_reroll_fee(60, 2, 3), gen_random_uuid())->>'error' is distinct from 'reroll_day_cap' then raise exception 'VERIFY(b): the day fuse let one past'; end if;
    -- (d) dark
    update public.hr_flags set enabled = false where key = 'trait_reroll';
    if public.hr_reroll_quote(0, v_p)->>'error' is distinct from 'not_open' or public.hr_trait_reroll(0, v_p, 1, gen_random_uuid())->>'error' is distinct from 'not_open'
       or public.hr_reroll_pick(0, v_p, null, gen_random_uuid())->>'error' is distinct from 'not_open' then raise exception 'VERIFY(d): a dark verb answered'; end if;
    raise exception using errcode = 'HRT62', message = 'trait-reroll §6 complete - rolling back';
  exception when sqlstate 'HRT62' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from unnest(array['anon', 'service_role']) g(r), unnest(array['public.hr_reroll_quote(integer,uuid)', 'public.hr_trait_reroll(integer,uuid,bigint,uuid)', 'public.hr_reroll_pick(integer,uuid,text,uuid)']) f(s)
              where has_function_privilege(g.r, f.s, 'execute'))
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(array['public.hr_reroll_pool(public.trait_pieces)', 'public.hr_reroll_refusal(public.trait_pieces,integer)', 'public.hr_reroll_day_done(uuid)', 'public.hr_reroll_quote_of(uuid,integer,uuid)']) f(s)
                 where has_function_privilege(g.r, f.s, 'execute'))
     or has_table_privilege('authenticated', 'public.trait_rerolls', 'select') then
    raise exception 'VERIFY(d): a verb, a helper or the table is reachable by the wrong role'; end if;
  if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_reroll_quote', 'hr_trait_reroll', 'hr_reroll_pick')) <> 3 then
    raise exception 'VERIFY(d): the client surface does not name the three verbs'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id in (v_u, v_o)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o))
     or exists (select 1 from public.player_ledger where user_id in (v_u, v_o)) or exists (select 1 from public.trait_rerolls where user_id in (v_u, v_o)) then
    raise exception 'VERIFY(d): §6 LEAKED a probe row'; end if;
  if (select f.enabled from public.hr_flags f where f.key = 'trait_reroll') is distinct from v_on then raise exception 'VERIFY(d): the switch moved'; end if;
  raise notice 'trait-reroll: the fee leaves once, the server draws, one offered Trait lands at the same rank or none, refusals move nothing; all green';
end $$;
