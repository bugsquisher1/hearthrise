-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2031-flat-rerolls.sql — A REROLL COSTS THE SAME EVERY TIME, AND A VERY RARE'S TWO TRAITS REROLL ONE AT A TIME
--   (claude/flat-rerolls, 2026-12-24; the owner: a flat cost by item Level and Trait rank, choose which Trait to reroll, keep the original or
--   choose between two new Traits, the rank kept; 13-security-list.md S-131; the prices are 2030-flat-rerolls-group-sinks-catalogue).
--
-- STATUS: supabase/migration-notes/2031-flat-rerolls.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2030 (its tables and hr_reroll_fee(item Level, rank)) and 1512 (hr_reroll_refusal's image). One transaction by the apply tool;
--   never begin/commit here. Ends with its self-check. The browser before this file keeps working on Rares: it names no Trait and reads the
--   quote's old fields.
--
-- WHAT CHANGES OVER 1368
--   THE PRICE  hr_reroll_fee(item Level, rank): the count no longer moves it. trait_rerolls.times is kept and still counts, to be watched.
--   WHICH      hr_trait_reroll takes p_trait, one of the piece's own (trait_gone for any other). The offer row already names the Trait it was
--              drawn for (from_trait): the pick replaces that one, in its place and at its rank, and leaves the other.
--   VERY RARE  may be rerolled. The pool of one Trait leaves out both of the piece's Traits and any that may not stand beside the one that
--              stays (the roller's pair rule: hr_piece_traits.key, hr_piece_rules.very_rare_banned), so a reroll never makes a piece no hunt could drop.
--   ONE OFFER  a piece holds one open offer: a paid press on either Trait replaces it, and the press says so.
--   GONE       hr_reroll_terms, hr_reroll_fee with a count, hr_reroll_pool of a piece alone, hr_trait_reroll with four arguments.
-- THE CONTRACT. hr_reroll_quote: 1368's, with `traits` [{ trait, rank, fee, pool, shows }] and `offer_for`. hr_trait_reroll(p_slot, p_piece,
--   p_fee, p_idem, p_trait default null, p_times default null) and hr_reroll_pick: 1368's, and trait_gone, piece_sealed. p_times is the count the
--   player's quote showed: a press from a quote older than another paid press is quote_changed (the price no longer moves, so it cannot say so). very_rare is no longer answered; no_trait is.
--   A sealed Rare (1511) names no Trait: piece_sealed on all three. A pick must still be in the pool of the Trait it replaces.
-- TO WATCH: each paid press is a player_ledger row (kind shop, intent trait_reroll:<piece>[:<trait>], gold, meta il, rarity, rank, from,
--   offer, times, fee), each pick another (reroll_pick, meta from, to).
--
-- EXPLOIT SURFACE DELTA: none wider than S-131. The same three verbs reach the caller's own pieces; p_trait only chooses among the piece's own
--   Traits; the server prices and draws; gold only leaves. A Very Rare's rarity, base, item Level and Store price never move. LOCK ORDER,
--   KEYS and SWITCHES: 1368's, unchanged.
-- COST: off the settle path. EDGE: none. CLIENT: src/session/trait-reroll.js, src/shell/windows/inventory/reroll.js.
-- REVERSIBLE: drop the six-argument verb and the two-argument pool FIRST (1368 re-checks the grants), then re-apply 1934, 1368 and 1512's
--   hr_reroll_refusal.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS ────────────────────────────────────────────────
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.hr_reroll_rules') is null or to_regclass('public.hr_reroll_prices') is null
     or to_regprocedure('public.hr_reroll_fee(integer,integer)') is null then
    raise exception 'PRECONDITION: the catalogue first (2030-flat-rerolls-group-sinks-catalogue.generated.sql)'; end if;
  if to_regclass('public.trait_rerolls') is null then raise exception 'PRECONDITION: 1368-trait-reroll.sql first'; end if;
  for r in select * from (values
    ('public.hr_reroll_refusal(public.trait_pieces,integer)', '7c2b3dddf1aa0d81669ba326597f94d7'),
    ('public.hr_reroll_quote_of(uuid,integer,uuid)', '909312a1f999f3f4729c754a122a2dc9'),
    ('public.hr_reroll_pick(integer,uuid,text,uuid)', 'd5641219a4363dc0bd18260fdd6916c7')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('FLAT-REROLLS (2031-flat-rerolls.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
  -- the verb this file drops and rewrites: gone on a second apply
  v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_trait_reroll(integer,uuid,bigint,uuid)'));
  if v_src is not null and md5(v_src) <> '901e8d1b91959bd2a62d2d1e70a02002' then raise exception 'PIN: hr_trait_reroll is not 1368''s image: md5 %', md5(v_src); end if;
end $mig$;

-- ── §1 THE RULE (internal) ───────────────────────────────────────────────────
create or replace function public.hr_reroll_pool(p_piece public.trait_pieces, p_trait text)
returns text[] language sql stable set search_path = public, pg_catalog as $fn$
  -- FLAT-REROLLS (2031-flat-rerolls.sql): what a reroll of this piece's Trait p_trait may show: the Traits of its slot that roll on an open ground
  -- (hr_piece_grounds holds the open ones), none the piece holds, none its weapon cannot use (hr_reroll_only), none that may not stand
  -- beside a Trait that stays (one key, or a banned pair: what hr_land_piece refuses). Empty when the piece does not hold p_trait.
  select coalesce(array_agg(t.trait_id order by t.trait_id), '{}'::text[]) from public.hr_piece_traits t
   where t.slot = p_piece.slot and exists (select 1 from jsonb_array_elements(p_piece.traits) h where h->>'id' = p_trait)
     and not exists (select 1 from jsonb_array_elements(p_piece.traits) h where h->>'id' = t.trait_id)
     and not exists (select 1 from jsonb_array_elements(p_piece.traits) h join public.hr_piece_traits k on k.trait_id = h->>'id'
                      cross join public.hr_piece_rules r
                      where h->>'id' <> p_trait and r.id
                        and (k.key = t.key or r.very_rare_banned && array[k.trait_id || '+' || t.trait_id, t.trait_id || '+' || k.trait_id]))
     and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = t.source)
     and (not exists (select 1 from public.hr_reroll_only o where o.trait_id = t.trait_id)
          or exists (select 1 from public.hr_reroll_only o join public.hr_hunt_weapons w on w.weapon_type = o.weapon_type
                      where o.trait_id = t.trait_id and w.item_id = p_piece.base));
$fn$;

CREATE OR REPLACE FUNCTION public.hr_reroll_refusal(p_piece trait_pieces, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- TRAIT-REROLL (1368-trait-reroll.sql): what shuts a piece to a reroll by hero p_slot; null for one that may be rerolled.
  -- FLAT-REROLLS (2031-flat-rerolls.sql): a Very Rare may be, one Trait at a time. A Trait with no other to show is its own row's `shows` 0; the piece is shut only when all are
  if p_piece.rarity = 'signature' or p_piece.signature is not null then return jsonb_build_object('ok', false, 'error', 'signature'); end if;
  if p_piece.rarity not in ('rare', 'very_rare') or jsonb_array_length(p_piece.traits) = 0 then return jsonb_build_object('ok', false, 'error', 'no_trait'); end if;
  if p_piece.worn_slot is not null and p_piece.worn_slot is distinct from p_slot then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  -- a sealed one names no Trait before its seal is broken (1511-loot-by-role.sql)
  if p_piece.unopened then return jsonb_build_object('ok', false, 'error', 'piece_sealed'); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out first
  if p_piece.stored then return jsonb_build_object('ok', false, 'error', 'piece_stored'); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  if exists (select 1 from public.hr_piece_fixed f where f.item_id = p_piece.base) then return jsonb_build_object('ok', false, 'error', 'fixed_trait'); end if;
  if not exists (select 1 from jsonb_array_elements(p_piece.traits) x where array_length(public.hr_reroll_pool(p_piece, x->>'id'), 1) is not null) then return jsonb_build_object('ok', false, 'error', 'no_other_trait'); end if;
  return null;
end $function$;

create or replace function public.hr_reroll_quote_of(p_user uuid, p_slot int, p_piece uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_p public.trait_pieces%rowtype; v_o public.trait_rerolls%rowtype; t public.hr_reroll_rules%rowtype; v_rows jsonb; v_at jsonb; v_open boolean;
begin
  -- TRAIT-REROLL (1368-trait-reroll.sql): the one statement of a piece's reroll, for the read and both presses. An offer counts only for the
  -- account it was drawn for and while the piece still carries the Trait it was drawn against.
  -- FLAT-REROLLS (2031-flat-rerolls.sql): `traits` prices each Trait of the piece on its own; trait, rank, fee, pool and shows are the row the open offer is
  -- for, else the first Trait's (the browser before this file reads those).
  select * into v_p from public.trait_pieces p where p.id = p_piece and p.user_id = p_user;
  if v_p.id is null then return jsonb_build_object('ok', false, 'error', 'unknown_piece'); end if;
  if v_p.unopened then return jsonb_build_object('ok', false, 'error', 'piece_sealed'); end if;
  select * into v_o from public.trait_rerolls o where o.piece_id = v_p.id;
  select * into t from public.hr_reroll_rules where id;
  select coalesce(jsonb_agg(jsonb_build_object('trait', x.v->>'id', 'rank', (x.v->>'rank')::int, 'fee', public.hr_reroll_fee(v_p.item_level, (x.v->>'rank')::int),
           'pool', n.pool, 'shows', least(t.offers, n.pool)) order by x.i), '[]'::jsonb) into v_rows
    from jsonb_array_elements(v_p.traits) with ordinality x(v, i)
    cross join lateral (select coalesce(array_length(public.hr_reroll_pool(v_p, x.v->>'id'), 1), 0) as pool) n;
  v_open := coalesce(v_o.user_id = p_user and v_o.offer is not null and exists (select 1 from jsonb_array_elements(v_rows) r where r->>'trait' = v_o.from_trait), false);
  v_at := coalesce((select r from jsonb_array_elements(v_rows) r where v_open and r->>'trait' = v_o.from_trait), v_rows->0, '{}'::jsonb);
  return v_at || jsonb_build_object('ok', true, 'piece', v_p.id, 'why', public.hr_reroll_refusal(v_p, p_slot)->>'error', 'traits', v_rows,
    'times', coalesce(v_o.times, 0), 'offer', case when v_open then to_jsonb(v_o.offer) end, 'offer_for', case when v_open then v_o.from_trait end,
    'day', jsonb_build_object('done', public.hr_reroll_day_done(p_user), 'max', t.day_max));
end $fn$;

-- ── §2 THE TWO PRESSES ───────────────────────────────────────────────────────
drop function if exists public.hr_trait_reroll(integer, uuid, bigint, uuid);
create or replace function public.hr_trait_reroll(p_slot int, p_piece uuid, p_fee bigint, p_idem uuid, p_trait text default null, p_times int default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'trait_reroll';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_q jsonb; v_fee bigint;
  v_offer text[]; v_a jsonb; v_at jsonb; v_trait text;
begin
  -- TRAIT-REROLL (1368-trait-reroll.sql §4): THE PAID PRESS. Contract and error taxonomy: that file's header.
  -- FLAT-REROLLS (2031-flat-rerolls.sql): p_trait is the Trait of the piece to reroll; null means the one the quote is for (the browser before this file names none).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('trait_reroll') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if p_trait is not null and p_trait !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'trait_gone')); end if;
  v_verb := 'trait_reroll:' || p_piece || coalesce(':' || p_trait, '');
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
  v_trait := coalesce(p_trait, v_q->>'trait');
  v_at := (select r from jsonb_array_elements(v_q->'traits') r where r->>'trait' = v_trait);
  if v_at is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'trait_gone', 'quote', v_q)); end if;
  v_fee := (v_at->>'fee')::bigint;
  if v_fee is null or v_fee < 1 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee is distinct from p_fee or p_times is distinct from coalesce((v_q->>'times')::int, 0) and p_times is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', v_q)); end if;
  if (v_q->'day'->>'max') is null or (v_q->'day'->>'done')::int >= (v_q->'day'->>'max')::int then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'reroll_day_cap') || (v_q->'day')); end if;
  -- THE DRAW: distinct, uniform, the server's cryptographic source
  select array_agg(d.t) into v_offer from (select x.t from unnest(public.hr_reroll_pool(v_p, v_trait)) x(t) order by gen_random_uuid() limit (v_at->>'shows')::int) d;
  if v_offer is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_other_trait')); end if;
  /* ALL OR NOTHING: the offer, then the purse through hr_apply. A refused payment takes the offer back and the answer never names it. */
  begin
    insert into public.trait_rerolls as o (piece_id, user_id, times, from_trait, offer, at) values (v_p.id, v_uid, 1, v_trait, v_offer, now())
      on conflict (piece_id) do update set user_id = excluded.user_id, times = o.times + 1, from_trait = excluded.from_trait, offer = excluded.offer, at = excluded.at;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'trait_reroll', 'piece', v_p.id, 'base', v_p.base, 'il', v_p.item_level, 'rarity', v_p.rarity,
                                                                      'rank', (v_at->>'rank')::int, 'from', v_trait, 'offer', to_jsonb(v_offer),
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
  v_own text; v_to text; v_a jsonb; v_rank int;
begin
  -- TRAIT-REROLL (1368-trait-reroll.sql §4): THE FREE PRESS: one of the open offer's Traits, at the rank the piece holds, or null to keep
  -- the piece's own. Either closes the offer. FLAT-REROLLS (2031-flat-rerolls.sql): the Trait the offer was drawn for is the one that moves; the piece's
  -- other Trait, its place and both ranks stay.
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
  select * into v_o from public.trait_rerolls o where o.piece_id = v_p.id for update;
  v_own := v_o.from_trait;
  v_rank := (select (x->>'rank')::int from jsonb_array_elements(v_p.traits) x where x->>'id' = v_own);
  if v_o.offer is null or v_o.user_id is distinct from v_uid or v_rank is null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_offer', 'quote', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id))); end if;
  if p_trait is not null and not (p_trait = any (v_o.offer) and p_trait = any (public.hr_reroll_pool(v_p, v_own))) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_offered', 'quote', public.hr_reroll_quote_of(v_uid, p_slot, v_p.id))); end if;
  v_to := coalesce(p_trait, v_own);
  begin
    update public.trait_rerolls set offer = null, from_trait = null, at = now() where piece_id = v_p.id and user_id = v_uid;
    if p_trait is not null then
      update public.trait_pieces set traits = (select jsonb_agg(case when x.v->>'id' = v_own then x.v || jsonb_build_object('id', p_trait) else x.v end order by x.i)
        from jsonb_array_elements(v_p.traits) with ordinality x(v, i)) where id = v_p.id; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'journal', jsonb_build_object('kind', 'equip', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'reroll_pick', 'piece', v_p.id, 'rank', v_rank,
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

-- ── §3 WHAT NOTHING READS ANY MORE, THE GRANTS AND THE CLIENT SURFACE ────────
drop function if exists public.hr_reroll_pool(public.trait_pieces);
drop function if exists public.hr_reroll_fee(integer, integer, integer);
drop table if exists public.hr_reroll_terms;
do $mig$
declare v_role text;
begin
  revoke all on function public.hr_reroll_pool(public.trait_pieces, text) from public, anon, authenticated, service_role;
  revoke execute on function public.hr_trait_reroll(integer, uuid, bigint, uuid, text, integer) from public, anon, service_role;
  grant execute on function public.hr_trait_reroll(integer, uuid, bigint, uuid, text, integer) to authenticated;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_trait_reroll(integer, uuid, bigint, uuid, text, integer) from %I', v_role); end if;
  end loop;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_trait_reroll';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_trait_reroll', 'p_slot integer, p_piece uuid, p_fee bigint, p_idem uuid, p_trait text, p_times integer', 'authenticated',
   '2031-flat-rerolls.sql (S-131): MONEY - burns the server''s fee for one of the piece''s own Traits and draws others of its slot; refuses quote_changed, trait_gone, a day fuse an account');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the price is one price: the same after a reroll and a keep, and each Trait of a Very Rare has its own. (b) a Very Rare's pool holds
--     neither of its Traits and none kept apart from the one that stays; rerolling the second Trait leaves the first, both places and both
--     ranks; the offer of one is never taken for the other. (c) a Trait the piece lacks is trait_gone, no Trait named is the first, and
--     nothing moved on a refusal. (d) the old forms are gone, the grants, nothing leaked.
do $$
declare
  v_u uuid := gen_random_uuid(); v_p uuid; v_r uuid; v jsonb; v_g bigint; v_f1 bigint; v_f2 bigint; v_t text; v_a text; v_b text; v_x text; v_hunt text; v_base text;
  v_row public.trait_pieces%rowtype;
begin
  select g.hunt_id into v_hunt from public.hr_piece_grounds g order by g.hunt_id limit 1;
  /* two Traits of one slot that may stand together, the first of them kept apart from a third (v_x) that is open: the pair rule has something to refuse */
  select a.trait_id, t.trait_id, x.trait_id, a.slot into v_a, v_b, v_x, v_t from public.hr_piece_rules r
    cross join public.hr_piece_traits a join public.hr_piece_traits x on x.slot = a.slot join public.hr_piece_traits t on t.slot = a.slot
   where r.id and a.slot <> 'weapon' and a.key <> t.key and t.trait_id <> x.trait_id
     and (a.trait_id || '+' || x.trait_id = any (r.very_rare_banned) or x.trait_id || '+' || a.trait_id = any (r.very_rare_banned))
     and not r.very_rare_banned && array[a.trait_id || '+' || t.trait_id, t.trait_id || '+' || a.trait_id]
     and exists (select 1 from public.hr_piece_grounds g where g.hunt_id = x.source)
   order by 1, 2, 3 limit 1;
  select s.item_id into v_base from public.hr_piece_bases s where s.slot = v_t and not exists (select 1 from public.hr_piece_fixed f where f.item_id = s.item_id) order by s.item_id limit 1;
  if v_a is null or v_base is null then raise exception 'VERIFY: no pair of Traits to probe with'; end if;
  begin
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot) values (v_u, 0);
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'trait_reroll');
    insert into public.account_wallet (user_id, gold) values (v_u, 5000000) on conflict (user_id) do update set gold = excluded.gold;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_base, v_t, 80, 'very_rare', jsonb_build_array(jsonb_build_object('id', v_a, 'rank', 3), jsonb_build_object('id', v_b, 'rank', 2)), v_hunt, 60, 1, gen_random_uuid(), 1, 1)
      returning id into v_p;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_base, v_t, 20, 'rare', jsonb_build_array(jsonb_build_object('id', v_a, 'rank', 1)), v_hunt, 60, 1, gen_random_uuid(), 2, 1) returning id into v_r;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v_f1 := public.hr_reroll_fee(80, 3); v_f2 := public.hr_reroll_fee(80, 2);
    -- (a)
    v := public.hr_reroll_quote(0, v_p);
    if coalesce(v->>'ok', 'false') <> 'true' or v->>'why' is not null or jsonb_array_length(v->'traits') <> 2 or v_f1 = v_f2
       or (v->'traits'->0->>'fee')::bigint is distinct from v_f1 or (v->'traits'->1->>'fee')::bigint is distinct from v_f2 or v->>'trait' is distinct from v_a then
      raise exception 'VERIFY(a): a Very Rare''s quote answered %', v; end if;
    -- (b)
    select * into v_row from public.trait_pieces where id = v_p;
    if public.hr_reroll_pool(v_row, v_b) && array[v_a, v_b, v_x]
       or public.hr_reroll_pool(v_row, v_x) <> '{}'::text[] then raise exception 'VERIFY(b): the pool beside % is %', v_a, public.hr_reroll_pool(v_row, v_b); end if;
    v := public.hr_trait_reroll(0, v_p, v_f2, gen_random_uuid(), v_b);
    if coalesce(v->>'ok', 'false') <> 'true' or v->'reroll'->>'offer_for' is distinct from v_b or (v->'reroll'->>'fee')::bigint is distinct from v_f2
       or public.hr_purse_of(v_u) <> 5000000 - v_f2 then raise exception 'VERIFY(b): the paid press answered % (%)', v->'reroll', v->>'error'; end if;
    if public.hr_trait_reroll(0, v_p, v_f2, gen_random_uuid(), v_b, 0)->>'error' is distinct from 'quote_changed' or public.hr_purse_of(v_u) <> 5000000 - v_f2 then
      raise exception 'VERIFY(b): a press from a quote older than the paid one was taken'; end if;
    v_x := v->'reroll'->'offer'->>0;
    v := public.hr_reroll_pick(0, v_p, v_x, gen_random_uuid());
    if coalesce(v->>'ok', 'false') <> 'true' or (select traits from public.trait_pieces where id = v_p) is distinct from
         jsonb_build_array(jsonb_build_object('id', v_a, 'rank', 3), jsonb_build_object('id', v_x, 'rank', 2)) then
      raise exception 'VERIFY(b): the pick wrote % (%)', (select traits from public.trait_pieces where id = v_p), v->>'error'; end if;
    -- (a) one price, however often
    if (v->'reroll'->'traits'->1->>'fee')::bigint is distinct from v_f2 or (v->'reroll'->>'times')::int <> 1 then raise exception 'VERIFY(a): the price moved with the count: %', v->'reroll'; end if;
    -- (c)
    v_g := public.hr_purse_of(v_u);
    if public.hr_trait_reroll(0, v_p, v_f2, gen_random_uuid(), v_b)->>'error' is distinct from 'trait_gone' or public.hr_trait_reroll(0, v_p, v_f2, gen_random_uuid(), v_a)->>'error' is distinct from 'quote_changed'
       or public.hr_purse_of(v_u) <> v_g then raise exception 'VERIFY(c): a Trait the piece lacks, or the other one''s price, was taken'; end if;
    v := public.hr_trait_reroll(0, v_r, public.hr_reroll_fee(20, 1), gen_random_uuid());
    if coalesce(v->>'ok', 'false') <> 'true' or v->'reroll'->>'offer_for' is distinct from v_a or v->'reroll'->>'trait' is distinct from v_a then
      raise exception 'VERIFY(c): a press that names no Trait answered %', v; end if;
    raise exception using errcode = 'HRT62', message = 'flat-rerolls §4 complete - rolling back';
  exception when sqlstate 'HRT62' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (d)
  if to_regprocedure('public.hr_reroll_fee(integer,integer,integer)') is not null or to_regprocedure('public.hr_reroll_pool(public.trait_pieces)') is not null
     or to_regprocedure('public.hr_trait_reroll(integer,uuid,bigint,uuid)') is not null or to_regclass('public.hr_reroll_terms') is not null then
    raise exception 'VERIFY(d): an old form still stands'; end if;
  if has_function_privilege('anon', 'public.hr_trait_reroll(integer,uuid,bigint,uuid,text,integer)', 'execute') or not has_function_privilege('authenticated', 'public.hr_trait_reroll(integer,uuid,bigint,uuid,text,integer)', 'execute')
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r), unnest(array['public.hr_reroll_pool(public.trait_pieces,text)', 'public.hr_reroll_refusal(public.trait_pieces,integer)', 'public.hr_reroll_quote_of(uuid,integer,uuid)']) f(s)
                 where has_function_privilege(g.r, f.s, 'execute')) then raise exception 'VERIFY(d): a verb or a helper is reachable by the wrong role'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u) then raise exception 'VERIFY(d): the probe LEAKED a row'; end if;
  raise notice 'flat-rerolls: one price a Trait however often, a Very Rare rerolls one Trait and keeps the other, no pair the roller would refuse; all green';
end $$;
