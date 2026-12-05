-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1144-carry-over.sql — CARRY-OVER: AN ARTIFICER MOVES EVERY TRAIT OF A FREE RARE ONTO A PLAIN BASE OF THE SAME SLOT
--   AND THE SAME OR A HIGHER TIER, AND THE OLD BASE IS GONE (lane/carry-over, backend-architect, 2026-12-05;
--   docs/design/redesign/21-flame-temper-imbue-loot.md section 2.3, 02-architecture.md package 2, ruling D-6, 09-crafting.md "Enhancement",
--   20-v030-the-roads.md row CO, 13-security-list.md N-7 and S-73; the catalogue is 1143-carry-over-catalogue.generated.sql).
--
-- STATUS: supabase/migration-notes/1144-carry-over.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 1143-carry-over-catalogue.generated.sql (the rule it reads) and every
--   file on its base (1142-temper-armed.sql the last). It restates NO existing body: every function here is new, so no pin of another file
--   moves. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §6 self-check.
--
-- ── THE SWITCHES ─────────────────────────────────────────────────────────────
-- Two, both read on every call: `trait_pieces` (1071, the piece table's readers; off, both verbs answer pieces_dark, as the wear and the
--   sale do) and `carry_over` (this file's; off, not_open). CARRY-OVER IS LIVE AT APPLY: `carry_over` is inserted true (on conflict do
--   nothing: a re-apply never flips a switch someone moved), and `trait_pieces` is lit on production since 1136-arm-traits.sql, so both
--   verbs answer every account the moment this file commits. That is the Security GO of S-73 (2026-12-05, GO-WITH-CHANGES; its C-1 and R-2
--   are in this file: .claude/coordination/security-review-2026-12-05-carry-over.md). To hold it, flip `carry_over` false in the same apply.
--
-- ── THE RULE (21 section 2.3; D-6; the core is src/core/carry-over.js carryQuote, its twins pinned by the catalogue) ─────────────────
-- WHAT MOVES. Every Trait on the piece, with its rank, and the piece's rarity (one on a Rare, two on a Very Rare). The trait_pieces row
--   IS the piece, so the move rewrites it IN PLACE: base := the new base, item_level := the new base's (hr_item_levels). Its Traits, rarity,
--   id and find line (the ground, depth and kill the Traits came from) stay: the old base, which no bag ever held (a piece is one row,
--   1072), is gone with the rewrite. The new base is ONE plain unit of that item, taken from the pressing hero's bag, then the account's
--   Storage. Nothing rolls: no failure, no reroll (02 package 2).
-- WHERE TO. A base that fits the piece's Trait slot (hr_item_slots x hr_carry_slots: a ring Trait fits either ring), plain (no Signature
--   item, no named piece that always carries a Trait: hr_piece_signatures, hr_piece_fixed), with an item Level (hr_item_levels), whose tier
--   (item Level / tier_steps) less the piece's is at least tier_min (0: the same tier or higher, never down).
-- WHAT IT TAKES. For each Trait, parts_base + rank rare parts of its home ground (hr_carry_need), any mix of that ground's parts
--   (hr_carry_parts), the fullest stack first; the fee hr_carry_fee(steps, the new base's item Level), burned; carryWork (hr_carry_rules
--   work_pm / 1000) work-hours of the PRESSING hero's town-work day, spent at the press (THE WORK, below).
-- REFUSED: a Signature piece (signature), a worn piece (piece_worn: take it off first; a carry of a worn piece would leave its old base in
--   the slot as a plain copy no row stands behind, the b362 class), a piece the market holds (piece_escrowed), another account's
--   (unknown_piece), a base that is no item (unknown_item), fits another slot (wrong_slot), carries a Trait or is a carry part (not_plain), has no item Level
--   (no_item_level), sits a tier lower (lower_tier), none in bag or Storage (no_base), parts short (short_parts), a fee that is not the
--   server's (quote_changed), past the day fuse (carry_day_cap), past the hero's town day (work_cap), the hero hunting (hunt_open, the lever
--   rule: 1130-lever-sweep.sql) or busy in town (busy), the purse short (insufficient_gold, hr_apply's).
-- THE WORK (a call of this lane, named for the designer). 21 prices a carry in "carryWork work-hours of an Artificing hero" and calls it a
--   job; 09-crafting's server plan lists carry-over with Temper and imbue as "one request each ... writes the piece". Built as ONE request:
--   the pressing hero, idle in town with no job open, spends carryWork of today's town work at the press (player_state work_day / work_ms,
--   the job slice's own columns, the same cap hr_work_day_view states: base, Premium, bought blocks), so the hour is paid out of the same
--   day a town job would have used, and the piece changes at once. No Artificing Level gate: every Artificing rung opens at Level 1 in
--   v0.3.0 (hr_trade_recipes) and no carry kind row exists; no Artificing XP is paid (a job's XP comes from its seeded settle).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- INTERNAL (owner only, no grant):
--   hr_carry_piece_refusal(trait_pieces) -> jsonb   signature · piece_worn · piece_escrowed · no_trait, or null
--   hr_carry_target(user, slot, trait_pieces, base) -> jsonb   THE ONE RULE the read and the press both state: the base's checks in the
--     order above, then { ok, base, il, tier, steps, fee, parts [{ ground, need, have }], take { item: qty }, bag, storage }; no_base and
--     short_parts carry the same numbers (short { ground, need, have }) so the screen says what is missing
--   hr_carry_quote_of(user, slot, piece) -> jsonb    the read's body: { ok, piece, why (the piece's own refusal, or null), work { need_ms,
--     left_ms }, day { done, max }, targets [ { base, quote } ] }: every item in the hero's bag or the account's Storage that fits the
--     piece's slot, best item Level first, at most 24
--   hr_carry_day_done(user) -> int                  the account's carries since the UTC day began, from the append-only ledger
-- hr_carry_quotes(p_slot int, p_piece uuid) -> jsonb   NEW, authenticated, read-only but its rate counter: the caller's own hero's quote for
--   one of the account's pieces. 30 a minute an account (hr_rate_ok 'carry_quotes'). Refusals: not_signed_in · pieces_dark · not_open ·
--   bad_slot · bad_piece · rate_limited · no_character · unknown_piece. Ok: hr_carry_quote_of || { at, version }.
-- hr_carry_over(p_slot int, p_piece uuid, p_base text, p_fee bigint, p_idem uuid) -> jsonb   NEW, authenticated, MONEY AND ITEMS (burns
--   gold and parts, consumes a base, rewrites a tradeable piece). p_fee is the fee the player was shown (the quote's `fee`): another is
--   quote_changed and moves nothing. Refusals in the order decided: not_signed_in · pieces_dark · not_open · bad_slot · bad_idem ·
--   bad_piece · bad_base · bad_quote · intent_in_flight / intent_mismatch (the key's) · rate_limited · no_character · hunt_open · busy
--   {doing} · unknown_piece · signature · piece_worn · piece_escrowed · unknown_item · wrong_slot · not_plain · no_item_level · lower_tier
--   · bad_trait · no_base · short_parts · bad_quote (a fee the server cannot state, or of nothing: fail closed) · quote_changed {fee} · carry_day_cap {done, max} · work_cap {left_ms, need_ms} · insufficient_item
--   (hr_materials_take's: a stack that moved under the plan) · insufficient_gold and hr_apply's own. A refusal that a fresh read would
--   answer differently (no_base, short_parts, quote_changed, insufficient_gold) carries `quote`, the target's quote as the server holds it
--   now (THE STALE QUOTE, 1073's rule). Ok: hr_apply's envelope (rule 11): the piece on its new base, the bag and Storage, the purse, the
--   work day.
-- JOURNAL: ONE player_ledger row a carry, through hr_apply: kind shop, intent carry_over:<piece>:<base>, gold -fee, meta { reason
--   carry_over, piece, rarity, traits, from { base, il }, to { base, il }, steps, fee, parts (the take), took (bag and Storage split),
--   work_ms }. The base and the parts leaving ride the same row's meta, as Temper's kits do (1071).
-- CLAMPS: one piece a call; the fee is the catalogue's (hr_carry_fee at the base's item Level), never the client's; parts and the base
--   only from the hero's bag and its own account's Storage (hr_materials_take, all or nothing); a day fuse an account (hr_carry_terms
--   day_max, from the ledger under the account's carry key); the hero's town day; hr_apply's own per-call gold clamp.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- LOCK ORDER: the hero (hr_hunt_lock: its advisory key and player_state row) -> the account's carry key ('carry_over:<user>', so the day
--   count is exact across heroes and two heroes cannot both carry one piece) -> the account depot ('hr:depot:<user>', taken before the
--   plan reads Storage, so the plan and the take see one Storage) -> the piece row (for update) -> the bag and Storage rows
--   (hr_materials_take) -> the purse (hr_apply). The house's order (hr_materials_take's: hero -> depot -> rows -> purse). The depot comes
--   BEFORE the piece because the company's wear (hr_company_wear_apply: heroes -> depot -> hr_apply's equip op, which takes the piece row
--   of a worn piece it frees) holds the depot while it reaches for a piece: a carry holding the piece and waiting on the depot would close a
--   cycle with it. hr_piece_wear and hr_piece_sell (hero -> piece -> bag -> purse) take no depot, so they meet no order here backwards.
-- The key: hr_intent_replay before the gate and again under the hero's lock (1130 holds the key itself for the press: a second press of
--   one key while the first is open answers intent_in_flight); hr_apply claims it on the verb name carry_over:<piece>:<base>, so a key
--   replayed for another piece or base is intent_mismatch, a replayed success answers the envelope and moves nothing, and a key hr_apply
--   reports as already decided rolls the take back (CHC03).
-- The writes are ONE subtransaction: the take, the piece, the work day, then hr_apply (whose envelope then holds them all). Any refusal
--   after the take raises and the block's rollback puts the parts and the base back.
-- A second apply restates the same bodies and the same baseline rows; the switch row is never rewritten: byte-identical (schema-drift).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Two authenticated verbs naming a slot, a piece id, an item id, a gold figure and a key. They reach only the caller's own heroes, pieces,
--   bag and Storage (auth.uid()). The gold figure only refuses, it never sets the price. Nothing is minted: gold, parts and one base are
--   destroyed; a piece's Traits are copied from its own server row, never from the request; its base and item Level are the catalogue's.
--   The one value gain is the design's (a Trait on a higher base), priced by the catalogue. ON THE PRE-EA SECURITY LIST (13-security-list.md
--   S-73, N-7): what the reviewer should try is listed there.
--
-- ── COST (100x: 2,000 accounts x 4 heroes) ───────────────────────────────────
-- Off the settle path: no section, no engine read, no trigger. A carry: the hero lock, one advisory key, one piece row, a few indexed bag
--   and Storage rows, one hr_apply (its one ledger row). "About once a tier a slot" (21 section 4): a handful a hero a week. The read: one
--   piece and at most 24 candidate bases, each a handful of primary-key reads, on the player's ask only.
--
-- EDGE: none. CLIENT: src/session/carry-over.js (the read and the press), src/shell/windows/inventory/carry.js (the Inventory slot line's
--   Carry over under a free piece). REVERSIBLE: drop the six functions, their baseline rows and the switch row. A carry made while lit stays
--   as the ledger says.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_carry_terms') is null or to_regclass('public.hr_carry_slots') is null or to_regclass('public.hr_carry_parts') is null
     or to_regprocedure('public.hr_carry_need(jsonb)') is null or to_regprocedure('public.hr_carry_steps(jsonb)') is null then
    raise exception 'PRECONDITION: the catalogue first (1143-carry-over-catalogue.generated.sql)'; end if;
  if to_regclass('public.hr_carry_rules') is null or to_regprocedure('public.hr_carry_fee(integer,integer)') is null or to_regclass('public.hr_item_levels') is null then
    raise exception 'PRECONDITION: the carry levers and item Levels first (1069-gear-phase-b-flame-temper-catalogue.generated.sql)'; end if;
  if to_regclass('public.trait_pieces') is null or to_regclass('public.hr_piece_signatures') is null or to_regclass('public.hr_piece_fixed') is null then
    raise exception 'PRECONDITION: the piece table first (1071-trait-pieces.sql)'; end if;
  if to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null then
    raise exception 'PRECONDITION: the lever rule first (1130-lever-sweep.sql: hr_hunt_open_refusal)'; end if;
  if to_regprocedure('public.hr_apply(uuid,integer,bigint,uuid,jsonb)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_rpc_gate(text)') is null
     or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null or to_regprocedure('public.hr_flag_on(text)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null
     or to_regprocedure('public.hr_materials_take(uuid,integer,jsonb,boolean)') is null or to_regprocedure('public.hr_work_day_view(uuid,integer)') is null
     or to_regprocedure('public.hr_rate_ok(uuid,text,integer,interval)') is null or to_regprocedure('public.hr_access_check()') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regclass('public.hr_item_slots') is null or to_regclass('public.hr_items') is null or to_regclass('public.player_ledger') is null
     or to_regclass('public.trade_jobs') is null or to_regclass('public.account_bank') is null or to_regclass('public.hr_flags') is null then
    raise exception 'PRECONDITION: a helper or table this file calls is missing'; end if;
end $mig$;

-- ── §1 THE SWITCH (LIVE AT APPLY: trait_pieces is lit; a re-apply never flips it) ──
insert into public.hr_flags (key, enabled, note) values
  ('carry_over', true, '1144-carry-over.sql: carry-over (hr_carry_quotes, hr_carry_over). LIVE AT APPLY: trait_pieces is lit (1136-arm-traits.sql), so both verbs answer every account once this file commits (Security GO, S-73, 2026-12-05). Off holds the verbs at not_open.')
  on conflict (key) do nothing;

-- ── §2 THE RULE (internal) ───────────────────────────────────────────────────
create or replace function public.hr_carry_piece_refusal(p_piece public.trait_pieces)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- CARRY-OVER (1144-carry-over.sql): what shuts a piece itself, whatever the base: a Signature IS its piece (21 section 2.3), a worn piece
  -- comes off first, the market's hold is the market's. null for a piece that may move.
  if p_piece.rarity = 'signature' or p_piece.signature is not null then return jsonb_build_object('ok', false, 'error', 'signature'); end if;
  if p_piece.worn_slot is not null then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  if jsonb_typeof(p_piece.traits) is distinct from 'array' or jsonb_array_length(p_piece.traits) = 0 then return jsonb_build_object('ok', false, 'error', 'no_trait'); end if;
  return null;
end $fn$;

create or replace function public.hr_carry_target(p_user uuid, p_slot int, p_piece public.trait_pieces, p_base text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r public.hr_carry_terms%rowtype; v_il int; v_need jsonb; v_steps int; v_fee bigint; v_bag bigint; v_sto bigint; g record; it record;
  v_left bigint; v_have bigint; v_x bigint; v_take jsonb := '{}'::jsonb; v_parts jsonb := '[]'::jsonb; v_short jsonb; v jsonb;
begin
  -- CARRY-OVER (1144-carry-over.sql): THE ONE RULE for one piece onto one base, as the read and the press both state it. The piece's own
  -- refusal (hr_carry_piece_refusal) is the caller's. The plan reads the hero's bag and the account's Storage as they stand; the press holds
  -- the depot lock while it does, so its plan is what hr_materials_take then takes.
  if p_base is null or p_base !~ '^[a-z0-9_]{1,64}$' or not exists (select 1 from public.hr_items i where i.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_base); end if;
  if not exists (select 1 from public.hr_item_slots s join public.hr_carry_slots c on c.equip_slot = s.equip_slot
                  where s.item_id = p_base and c.trait_slot = p_piece.slot) then
    return jsonb_build_object('ok', false, 'error', 'wrong_slot', 'item_id', p_base, 'slot', p_piece.slot); end if;
  -- not plain: a Signature, a named piece that always carries a Trait, or a carry PART (Security S-73 C-1: a part that is also a base would be
  -- one stack paying both lines; none is today, and a catalogue row that makes one is refused here, never half-charged)
  if exists (select 1 from public.hr_piece_signatures s where s.signature_id = p_base) or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_base)
     or exists (select 1 from public.hr_carry_parts c where c.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'not_plain', 'item_id', p_base); end if;
  select l.item_level into v_il from public.hr_item_levels l where l.item_id = p_base;
  if v_il is null then return jsonb_build_object('ok', false, 'error', 'no_item_level', 'item_id', p_base); end if;
  select * into r from public.hr_carry_terms t where t.id;
  if v_il / r.tier_steps - p_piece.item_level / r.tier_steps < r.tier_min then
    return jsonb_build_object('ok', false, 'error', 'lower_tier', 'item_id', p_base, 'il', v_il, 'tier', v_il / r.tier_steps,
                              'piece_tier', p_piece.item_level / r.tier_steps); end if;
  v_need := public.hr_carry_need(p_piece.traits);
  v_steps := public.hr_carry_steps(p_piece.traits);
  if v_need is null or v_steps is null then return jsonb_build_object('ok', false, 'error', 'bad_trait'); end if;
  v_fee := public.hr_carry_fee(v_steps, v_il);
  select coalesce((select b.qty from public.player_inventory b where b.user_id = p_user and b.slot = p_slot and b.item_id = p_base), 0),
         coalesce((select s.qty from public.account_bank s where s.user_id = p_user and s.item_id = p_base), 0) into v_bag, v_sto;
  -- THE PARTS, any mix of the home's: the fullest stack first, so the rarest part is spent last; a part two homes share (the Catacombs'
  -- wings) is counted once, what an earlier home planned already off it
  for g in select e.key as ground, e.value::bigint as need from jsonb_each_text(v_need) e order by e.key loop
    v_left := g.need; v_have := 0;
    for it in select p.item_id,
                     greatest(0, coalesce((select b.qty from public.player_inventory b where b.user_id = p_user and b.slot = p_slot and b.item_id = p.item_id), 0)
                       + coalesce((select s.qty from public.account_bank s where s.user_id = p_user and s.item_id = p.item_id), 0)
                       - coalesce((v_take->>p.item_id)::bigint, 0)) as have
                from public.hr_carry_parts p where p.hunt_id = g.ground order by 2 desc, p.item_id loop
      v_have := v_have + it.have;
      v_x := least(it.have, v_left);
      if v_x > 0 then
        v_take := v_take || jsonb_build_object(it.item_id, coalesce((v_take->>it.item_id)::bigint, 0) + v_x);
        v_left := v_left - v_x;
      end if;
    end loop;
    v_parts := v_parts || jsonb_build_array(jsonb_build_object('ground', g.ground, 'need', g.need, 'have', v_have));
    if v_left > 0 and v_short is null then v_short := jsonb_build_object('ground', g.ground, 'need', g.need, 'have', v_have); end if;
  end loop;
  v := jsonb_build_object('base', p_base, 'il', v_il, 'tier', v_il / r.tier_steps, 'steps', v_steps, 'fee', v_fee, 'parts', v_parts,
                          'bag', v_bag, 'storage', v_sto);
  if v_bag + v_sto < 1 then return v || jsonb_build_object('ok', false, 'error', 'no_base'); end if;
  if v_short is not null then return v || jsonb_build_object('ok', false, 'error', 'short_parts', 'short', v_short); end if;
  return v || jsonb_build_object('ok', true, 'take', v_take);
end $fn$;

create or replace function public.hr_carry_day_done(p_user uuid)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  -- CARRY-OVER (1144-carry-over.sql): the account's carries since the UTC day began, from the append-only ledger (its gold index: a carry
  -- always burns a fee). Read by the press under the account's carry key, so the count is exact across the account's heroes.
  select count(*)::int from public.player_ledger l
   where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'carry\_over:%';
$fn$;

create or replace function public.hr_carry_quote_of(p_user uuid, p_slot int, p_piece uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_p public.trait_pieces%rowtype; v_why jsonb; v_rules public.hr_carry_rules%rowtype; v_terms public.hr_carry_terms%rowtype;
begin
  -- CARRY-OVER (1144-carry-over.sql): THE READ'S BODY for one of the account's pieces as hero p_slot would carry it now: the piece's own
  -- refusal, the work-hour against the hero's town day, the day fuse, and every base in the hero's bag or the account's Storage that fits
  -- the piece's slot with its quote (hr_carry_target), best item Level first.
  select * into v_p from public.trait_pieces p where p.id = p_piece and p.user_id = p_user;
  if v_p.id is null then return jsonb_build_object('ok', false, 'error', 'unknown_piece'); end if;
  v_why := public.hr_carry_piece_refusal(v_p);
  select * into v_rules from public.hr_carry_rules c where c.id = 1;
  select * into v_terms from public.hr_carry_terms t where t.id;
  return jsonb_build_object('ok', true, 'piece', v_p.id, 'why', v_why->>'error',
    'work', jsonb_build_object('need_ms', v_rules.work_pm::bigint * 3600, 'left_ms', coalesce((public.hr_work_day_view(p_user, p_slot)->>'left_ms')::bigint, 0)),
    'day', jsonb_build_object('done', public.hr_carry_day_done(p_user), 'max', v_terms.day_max),
    'targets', coalesce((select jsonb_agg(jsonb_build_object('base', c.item_id, 'quote', public.hr_carry_target(p_user, p_slot, v_p, c.item_id))
                                 order by c.il desc nulls last, c.item_id)
                           from (select x.item_id, (select l.item_level from public.hr_item_levels l where l.item_id = x.item_id) as il
                                   from (select b.item_id from public.player_inventory b where b.user_id = p_user and b.slot = p_slot
                                         union select s.item_id from public.account_bank s where s.user_id = p_user) x
                                  where exists (select 1 from public.hr_item_slots i join public.hr_carry_slots k on k.equip_slot = i.equip_slot
                                                 where i.item_id = x.item_id and k.trait_slot = v_p.slot)
                                  order by 2 desc nulls last, 1 limit 24) c), '[]'::jsonb));
end $fn$;

do $mig$
declare v_sig text;
begin
  foreach v_sig in array array['public.hr_carry_piece_refusal(public.trait_pieces)', 'public.hr_carry_target(uuid,integer,public.trait_pieces,text)',
                               'public.hr_carry_day_done(uuid)', 'public.hr_carry_quote_of(uuid,integer,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
  end loop;
end $mig$;

-- ── §3 THE READ ──────────────────────────────────────────────────────────────
create or replace function public.hr_carry_quotes(p_slot int, p_piece uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_limit constant int := 30; v_uid uuid := auth.uid(); v_ver bigint; v jsonb;
begin
  -- CARRY-OVER (1144-carry-over.sql §3): THE CALLER'S OWN HERO'S QUOTE for one of the account's pieces, read on demand; writes nothing but
  -- its rate counter. A quote answered here is never a price: hr_carry_over prices the carry again under the hero's lock.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('carry_over') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_piece is null then return jsonb_build_object('ok', false, 'error', 'bad_piece'); end if;
  if not public.hr_rate_ok(v_uid, 'carry_quotes', c_limit, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select ps.version into v_ver from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v := public.hr_carry_quote_of(v_uid, p_slot, p_piece);
  if coalesce(v->>'ok', 'false') <> 'true' then return v; end if;
  return v || jsonb_build_object('at', now(), 'version', v_ver);
end $fn$;

-- ── §4 THE PRESS ─────────────────────────────────────────────────────────────
create or replace function public.hr_carry_over(p_slot int, p_piece uuid, p_base text, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'carry_over';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_q jsonb;
  v_fee bigint; v_done int; v_max int; v_need_ms bigint; v_left_ms bigint; v_take jsonb; v_a jsonb; v_day date;
begin
  -- CARRY-OVER (1144-carry-over.sql §4): every Trait of one free piece of the account onto one plain base, by hero p_slot, in town and
  -- idle. The contract and the error taxonomy are this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('carry_over') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_base is null or p_base !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_base')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'carry_over:' || p_piece || ':' || p_base;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on the lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): gear and what is done to it change in town; a hero with a hunt open carries nothing
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  -- IN TOWN AND IDLE: the work-hour is the hero's own, so no town job or work may be running on it (1073's busy rule)
  if v_st.active_kind <> 'idle' or exists (select 1 from public.trade_jobs t where t.user_id = v_uid and t.slot = p_slot and t.settled_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'busy',
             'doing', case when v_st.active_kind <> 'idle' then v_st.active_kind else 'trade_job' end)); end if;
  -- THE ACCOUNT'S CARRY KEY, THE DEPOT, then THE PIECE (hero -> carry key -> depot -> piece -> bag and Storage rows -> purse: the header)
  perform pg_advisory_xact_lock(hashtextextended('carry_over:' || v_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  v_r := public.hr_carry_piece_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PRICE AND THE PLAN ARE THE SERVER'S, HERE, under every lock the take needs: what the player saw is compared and never used
  v_q := public.hr_carry_target(v_uid, p_slot, v_p, p_base);
  if coalesce(v_q->>'ok', 'false') <> 'true' then
    -- what a fresh read would answer differently (the base or the parts in hand) carries the target's quote; a rule of the base is itself
    return public.hr_note_rejection(c_verb, p_slot, case when v_q->>'error' in ('no_base', 'short_parts')
                                                         then jsonb_build_object('ok', false, 'error', v_q->>'error', 'quote', v_q) else v_q end); end if;
  v_fee := (v_q->>'fee')::bigint;
  -- FAIL CLOSED (Security S-73 R-2): a carry always burns a fee, and the day fuse counts carries by the gold they burned; a fee the server
  -- cannot state (no rule row) or of nothing (a dial at 0) carries nothing
  if v_fee is null or v_fee < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', v_q - 'take')); end if;
  -- THE DAY FUSE: the account's carries since the UTC day began, from the append-only ledger, under the carry key
  select t.day_max into v_max from public.hr_carry_terms t where t.id;
  v_done := public.hr_carry_day_done(v_uid);
  if v_max is null or v_done >= v_max then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'carry_day_cap', 'done', v_done, 'max', v_max)); end if;
  -- THE WORK: carryWork of today's town work, the cap hr_work_day_view states (base, Premium, bought blocks)
  select c.work_pm::bigint * 3600 into v_need_ms from public.hr_carry_rules c where c.id = 1;
  v_left_ms := coalesce((public.hr_work_day_view(v_uid, p_slot)->>'left_ms')::bigint, 0);
  if v_need_ms is null or v_left_ms < v_need_ms then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'work_cap', 'left_ms', v_left_ms, 'need_ms', v_need_ms)); end if;
  v_day := (now() at time zone 'utc')::date;
  /* THE CARRY, all or nothing: the parts and the base (the bag, then the account's Storage), the piece, the work day, then the purse
     through hr_apply, whose envelope then holds every one of them. A refusal after the take raises, and the block's rollback undoes it. */
  begin
    -- the base is ADDED to the take, never written over a line of it (Security S-73 C-1: `||` alone kept one of the two)
    v_take := public.hr_materials_take(v_uid, p_slot, (v_q->'take') || jsonb_build_object(p_base, coalesce((v_q->'take'->>p_base)::bigint, 0) + 1), true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHC01', message = 'carry_over: the parts or the base moved'; end if;
    update public.trait_pieces set base = p_base, item_level = (v_q->>'il')::int where id = v_p.id;
    update public.player_state set work_day = v_day, work_ms = (case when work_day = v_day then work_ms else 0 end) + v_need_ms
     where user_id = v_uid and slot = p_slot;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'carry_over', 'piece', v_p.id, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                                                      'from', jsonb_build_object('base', v_p.base, 'il', v_p.item_level),
                                                                      'to', jsonb_build_object('base', p_base, 'il', (v_q->>'il')::int),
                                                                      'steps', (v_q->>'steps')::int, 'fee', v_fee, 'parts', v_q->'take',
                                                                      'took', v_take->'from', 'work_ms', v_need_ms))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHC02', message = 'carry_over: hr_apply refused'; end if;
    -- A KEY THIS CALL DID NOT DECIDE moves nothing (never reached while the read above holds under the lock): the take goes back too.
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'CHC03', message = 'carry_over: replayed'; end if;
  exception
    when sqlstate 'CHC01' then
      return public.hr_note_rejection(c_verb, p_slot, (v_take - 'ok') || jsonb_build_object('ok', false));
    when sqlstate 'CHC02' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then jsonb_build_object('quote', v_q - 'take') else '{}'::jsonb end;
    when sqlstate 'CHC03' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the piece on its new base, the parts and the base gone, the purse and the town day spent
end $fn$;

-- ── §5 THE GRANTS AND THE CLIENT SURFACE ─────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_carry_quotes(integer,uuid)', 'public.hr_carry_over(integer,uuid,text,bigint,uuid)'] loop
    execute format('revoke execute on function %s from public, anon, service_role', v_sig);
    execute format('grant execute on function %s to authenticated', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  if to_regclass('public.hr_gm_wall_allow') is not null then
    insert into public.hr_gm_wall_allow (rpc, why) values ('hr_carry_quotes', 'its own pieces'), ('hr_carry_over', 'its own pieces')
      on conflict (rpc) do update set why = excluded.why;
  end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_carry_quotes', 'hr_carry_over');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_carry_quotes', 'p_slot integer, p_piece uuid', 'authenticated',
   'added 1144-carry-over.sql (lane/carry-over): read-only - the caller''s own hero''s carry-over quote for one of the account''s pieces, 30 a minute; dark (trait_pieces, carry_over)'),
  ('hr_carry_over', 'p_slot integer, p_piece uuid, p_base text, p_fee bigint, p_idem uuid', 'authenticated',
   'added 1144-carry-over.sql (lane/carry-over): MONEY AND ITEMS - every Trait of a free piece onto a plain base of the same slot and tier or higher, parts, a base and the fee burned, a town work-hour spent; refuses quote_changed, a day fuse an account; dark (trait_pieces, carry_over)');

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) DARK: with trait_pieces off both verbs answer pieces_dark; with carry_over off, not_open; nothing moves.
-- (b) THE CARRY, lit: a Rare weapon (File Breaker I, item Level 60) onto a plain weapon of a higher item Level from the bag: the read
--     quotes it at hr_carry_fee and 3 Muster parts; the press with that fee rewrites the row (base, item Level; Traits, rarity, id and find
--     line kept), takes one base and three parts, burns the fee, spends the work-hour, journals ONE shop row, answers the envelope with the
--     piece on its new base; the key pressed again moves nothing; a Very Rare moves both Traits at both Traits' parts.
-- (c) THE REFUSALS: a wrong fee (quote_changed, its fresh quote, nothing moved), a lower tier, a base of another slot, a base that is no
--     item, no base in hand, parts short (its quote), a worn piece, an escrowed one, another account's, a busy hero, the day fuse, the
--     town day spent; each moves nothing.
-- (d) THE BODIES AND THE GRANTS: both verbs the client's and no other role's, the rule no client's; the baseline names both; grant
--     hygiene is quiet; no probe row leaked; the switch row is armed.
do $$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000000113601';
  v_o   constant uuid := '000000c0-0000-4000-a000-000000113602';
  v_ins constant uuid := '000000c0-0000-4000-a000-000000113603';
  v_key constant uuid := '000000c0-0000-4000-a000-000000113604';
  v jsonb; v_q jsonb; v_p uuid; v_vr uuid; v_w uuid; v_e uuid; v_x uuid; v_hi text; v_lo text; v_body text; v_fee bigint; v_g0 bigint;
  v_n bigint; v_ver bigint; v_ms bigint; v_cap bigint; v_hunt text := 'muster_barrows'; v_parts jsonb;
  bag constant text := 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)';
  parts_of constant text := 'select coalesce(sum(b.qty), 0) from public.player_inventory b join public.hr_carry_parts p on p.item_id = b.item_id where b.user_id = $1 and b.slot = 0 and p.hunt_id = $2';
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'carry-over §6 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = v_u and slot = 0;
    insert into public.account_wallet as w (user_id, gold) values (v_u, 100000000) on conflict (user_id) do update set gold = excluded.gold;
    -- two plain weapon bases with item Levels, one under the piece's tier (lo) and one at or over it (hi), neither a named or Signature item
    select min(s.item_id) filter (where l.item_level >= 80), min(s.item_id) filter (where l.item_level < 60) into v_hi, v_lo
      from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
     where s.equip_slot = 'weapon' and not exists (select 1 from public.hr_piece_fixed f where f.item_id = s.item_id)
       and not exists (select 1 from public.hr_piece_signatures g where g.signature_id = s.item_id);
    select min(s.item_id) into v_body from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
     where s.equip_slot = 'body' and l.item_level >= 80 and not exists (select 1 from public.hr_piece_fixed f where f.item_id = s.item_id);
    if v_hi is null or v_lo is null or v_body is null then raise exception 'VERIFY(b): no plain weapon over and under item Level 60, or no body'; end if;
    delete from public.player_inventory where user_id = v_u and slot = 0 and item_id in (select item_id from public.hr_carry_parts);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_hi, 2), (v_u, 0, v_lo, 1), (v_u, 0, v_body, 1), (v_u, 0, 'coffin_nail', 2), (v_u, 0, 'urn_shard', 9)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_lo, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 1}]', v_hunt, 0, 1, v_ins, 1, 1) returning id into v_p;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_lo, 'weapon', 60, 'very_rare', '[{"id": "file_breaker", "rank": 1}, {"id": "worrier", "rank": 2}]', v_hunt, 0, 1, v_ins, 2, 2) returning id into v_vr;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow)
      values (v_u, 0, v_lo, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 1}]', v_hunt, 0, 1, v_ins, 3, 3, 'market') returning id into v_e;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
      values (v_u, 0, v_lo, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 1}]', v_hunt, 0, 1, v_ins, 4, 4, 0, 'weapon', now()) returning id into v_w;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_o, 0, v_lo, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 1}]', v_hunt, 0, 1, v_ins, 5, 5) returning id into v_x;

    -- (a) dark
    update public.hr_flags set enabled = false where key = 'trait_pieces';
    if public.hr_carry_over(0, v_p, v_hi, 1, gen_random_uuid())->>'error' is distinct from 'pieces_dark'
       or public.hr_carry_quotes(0, v_p)->>'error' is distinct from 'pieces_dark' then raise exception 'VERIFY(a): a dark verb answered something else'; end if;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    update public.hr_flags set enabled = false where key = 'carry_over';
    if public.hr_carry_over(0, v_p, v_hi, 1, gen_random_uuid())->>'error' is distinct from 'not_open'
       or public.hr_carry_quotes(0, v_p)->>'error' is distinct from 'not_open' then raise exception 'VERIFY(a): a closed carry answered something else'; end if;
    update public.hr_flags set enabled = true where key = 'carry_over';

    -- (b) the read, then the carry
    v := public.hr_carry_quotes(0, v_p);
    select t->'quote' into v_q from jsonb_array_elements(v->'targets') t where t->>'base' = v_hi;
    if coalesce(v->>'ok', '') <> 'true' or v->>'why' is not null or v_q is null or coalesce(v_q->>'ok', '') <> 'true'
       or (v_q->>'fee')::bigint <> public.hr_carry_fee(4, (select item_level from public.hr_item_levels where item_id = v_hi))
       or v_q->'parts' <> jsonb_build_array(jsonb_build_object('ground', v_hunt, 'need', 3, 'have', 11))
       or (v->'work'->>'need_ms')::bigint <> 3600000 then
      raise exception 'VERIFY(b): the read quotes %', v; end if;
    if not exists (select 1 from jsonb_array_elements(v->'targets') t where t->>'base' = v_lo and t->'quote'->>'error' = 'lower_tier')
       or exists (select 1 from jsonb_array_elements(v->'targets') t where t->>'base' = v_body) then
      raise exception 'VERIFY(b): the read lists a lower tier as carryable, or a base of another slot: %', v->'targets'; end if;
    v_fee := (v_q->>'fee')::bigint;
    v_g0 := public.hr_purse_of(v_u);
    select version into v_ver from public.player_state where user_id = v_u and slot = 0;
    v := public.hr_carry_over(0, v_p, v_hi, v_fee, v_key);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): the carry refused %', v; end if;
    if (select base || ':' || item_level || ':' || rarity || ':' || traits::text from public.trait_pieces where id = v_p)
         is distinct from v_hi || ':' || (select item_level from public.hr_item_levels where item_id = v_hi) || ':rare:' || '[{"id": "file_breaker", "rank": 1}]' then
      raise exception 'VERIFY(b): the piece reads % after the carry', (select to_jsonb(p) from public.trait_pieces p where id = v_p); end if;
    execute bag into v_n using v_u, v_hi;
    if v_n <> 1 or public.hr_purse_of(v_u) <> v_g0 - v_fee then raise exception 'VERIFY(b): the base (% left) or the purse (% -> %) is wrong', v_n, v_g0, public.hr_purse_of(v_u); end if;
    execute parts_of into v_n using v_u, v_hunt;
    if v_n <> 8 then raise exception 'VERIFY(b): % Muster parts left, 8 expected', v_n; end if;
    if (select work_ms from public.player_state where user_id = v_u and slot = 0) <> 3600000 then raise exception 'VERIFY(b): the work-hour was not spent'; end if;
    if (select count(*) from public.player_ledger where user_id = v_u and kind = 'shop' and intent = 'carry_over:' || v_p || ':' || v_hi and gold = -v_fee
          and meta->>'piece' = v_p::text and meta->'from'->>'base' = v_lo and meta->'to'->>'base' = v_hi) <> 1 then
      raise exception 'VERIFY(b): the journal does not hold one carry row'; end if;
    if not exists (select 1 from jsonb_array_elements(v->'pieces'->'pieces') x where x->>'id' = v_p::text and x->>'base' = v_hi) then
      raise exception 'VERIFY(b): the envelope does not show the piece on its new base'; end if;
    v := public.hr_carry_over(0, v_p, v_hi, v_fee, v_key);
    if coalesce(v->>'replayed', '') <> 'true' or public.hr_purse_of(v_u) <> v_g0 - v_fee then raise exception 'VERIFY(b): a replayed carry moved something: %', v - 'pieces'; end if;
    -- a Very Rare moves both Traits, at both Traits' parts (File Breaker I is Muster's: 3; Worrier II the Pyre Field's: 4)
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, 'coffin_nail', 7), (v_u, 0, 'rake_tine', 4)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    v_q := public.hr_carry_target(v_u, 0, (select p from public.trait_pieces p where id = v_vr), v_hi);
    if coalesce(v_q->>'ok', '') <> 'true' or (v_q->>'steps')::int <> 11 or (select jsonb_object_agg(x->>'ground', (x->>'need')::int) from jsonb_array_elements(v_q->'parts') x)
         <> jsonb_build_object('muster_barrows', 3, 'pyre_field', 4) then raise exception 'VERIFY(b): a Very Rare quotes %', v_q; end if;
    v := public.hr_carry_over(0, v_vr, v_hi, (v_q->>'fee')::bigint, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select traits from public.trait_pieces where id = v_vr) <> '[{"id": "file_breaker", "rank": 1}, {"id": "worrier", "rank": 2}]'::jsonb
       or (select rarity from public.trait_pieces where id = v_vr) <> 'very_rare' or (select base from public.trait_pieces where id = v_vr) <> v_hi then
      raise exception 'VERIFY(b): the Very Rare carry answered %', v - 'pieces'; end if;

    -- (c) the refusals (each moves nothing: the purse and the parts are read around them)
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_hi, 3), (v_u, 0, 'coffin_nail', 9) on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    update public.player_state set work_ms = 0 where user_id = v_u and slot = 0;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_lo, 'weapon', 60, 'rare', '[{"id": "file_breaker", "rank": 1}]', v_hunt, 0, 1, v_ins, 6, 6) returning id into v_p;
    v_g0 := public.hr_purse_of(v_u);
    v := public.hr_carry_over(0, v_p, v_hi, v_fee + 1, gen_random_uuid());
    if v->>'error' is distinct from 'quote_changed' or (v->>'fee')::bigint <> v_fee or (v->'quote'->>'fee')::bigint <> v_fee then raise exception 'VERIFY(c): a wrong fee answered %', v; end if;
    if public.hr_carry_over(0, v_p, v_lo, 1, gen_random_uuid())->>'error' is distinct from 'lower_tier'
       or public.hr_carry_over(0, v_p, v_body, 1, gen_random_uuid())->>'error' is distinct from 'wrong_slot'
       or public.hr_carry_over(0, v_p, 'no_such_item_here', 1, gen_random_uuid())->>'error' is distinct from 'unknown_item'
       or public.hr_carry_over(0, v_p, 'NOT A NAME', 1, gen_random_uuid())->>'error' is distinct from 'bad_base'
       or public.hr_carry_over(0, v_w, v_hi, v_fee, gen_random_uuid())->>'error' is distinct from 'piece_worn'
       or public.hr_carry_over(0, v_e, v_hi, v_fee, gen_random_uuid())->>'error' is distinct from 'piece_escrowed'
       or public.hr_carry_over(0, v_x, v_hi, v_fee, gen_random_uuid())->>'error' is distinct from 'unknown_piece' then
      raise exception 'VERIFY(c): a refusal of the base or the piece answered otherwise'; end if;
    -- a carry part made a weapon base (a catalogue overlap, S-73 C-1) is no plain base: refused, never one stack for both lines
    insert into public.hr_item_slots (item_id, equip_slot) values ('urn_shard', 'weapon') on conflict do nothing;
    insert into public.hr_item_levels (item_id, item_level) values ('urn_shard', 80) on conflict (item_id) do update set item_level = excluded.item_level;
    if public.hr_carry_over(0, v_p, 'urn_shard', v_fee, gen_random_uuid())->>'error' is distinct from 'not_plain' then
      raise exception 'VERIFY(c): a carry part offered as a base was not refused not_plain'; end if;
    update public.player_inventory set qty = 1 where user_id = v_u and slot = 0 and item_id = 'coffin_nail';
    update public.player_inventory set qty = 1 where user_id = v_u and slot = 0 and item_id = 'urn_shard';
    v := public.hr_carry_over(0, v_p, v_hi, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'short_parts' or v->'quote'->'short'->>'ground' <> v_hunt or (v->'quote'->'short'->>'have')::int <> 2 then
      raise exception 'VERIFY(c): parts short answered %', v; end if;
    update public.player_inventory set qty = 9 where user_id = v_u and slot = 0 and item_id = 'coffin_nail';
    delete from public.player_inventory where user_id = v_u and slot = 0 and item_id = v_hi;
    if public.hr_carry_over(0, v_p, v_hi, v_fee, gen_random_uuid())->>'error' is distinct from 'no_base' then raise exception 'VERIFY(c): no base in hand was let through'; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_hi, 1) on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    update public.player_state set active_kind = 'gather', active_id = 'copper_ore' where user_id = v_u and slot = 0;
    if public.hr_carry_over(0, v_p, v_hi, v_fee, gen_random_uuid())->>'error' is distinct from 'busy' then raise exception 'VERIFY(c): a busy hero carried'; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u and slot = 0;
    v_cap := (public.hr_work_day_view(v_u, 0)->>'cap_ms')::bigint;
    update public.player_state set work_day = (now() at time zone 'utc')::date, work_ms = v_cap - 60000 where user_id = v_u and slot = 0;
    v := public.hr_carry_over(0, v_p, v_hi, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'work_cap' or (v->>'need_ms')::bigint <> 3600000 or (v->>'left_ms')::bigint <> 60000 then raise exception 'VERIFY(c): the town day spent answered %', v; end if;
    update public.player_state set work_ms = 0 where user_id = v_u and slot = 0;
    update public.hr_carry_terms set day_max = 2 where id;
    v := public.hr_carry_over(0, v_p, v_hi, v_fee, gen_random_uuid());
    if v->>'error' is distinct from 'carry_day_cap' or (v->>'done')::int <> 2 then raise exception 'VERIFY(c): the day fuse answered %', v; end if;
    if public.hr_purse_of(v_u) <> v_g0 or (select base from public.trait_pieces where id = v_p) <> v_lo then raise exception 'VERIFY(c): a refusal moved the purse or the piece'; end if;
    raise exception using errcode = 'HRT36', message = 'carry-over §6 complete - rolling back';
  exception when sqlstate 'HRT36' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (d) the bodies, the grants, nothing leaked, the switch armed
  if exists (select 1 from unnest(array['anon', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_carry_quotes(integer,uuid)', 'execute')
                 or has_function_privilege(g.r, 'public.hr_carry_over(integer,uuid,text,bigint,uuid)', 'execute'))
     or not has_function_privilege('authenticated', 'public.hr_carry_quotes(integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_carry_over(integer,uuid,text,bigint,uuid)', 'execute')
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
                 where has_function_privilege(g.r, 'public.hr_carry_target(uuid,integer,public.trait_pieces,text)', 'execute')
                    or has_function_privilege(g.r, 'public.hr_carry_quote_of(uuid,integer,uuid)', 'execute')
                    or has_function_privilege(g.r, 'public.hr_carry_piece_refusal(public.trait_pieces)', 'execute')
                    or has_function_privilege(g.r, 'public.hr_carry_day_done(uuid)', 'execute')) then
    raise exception 'VERIFY(d): a verb or a helper is reachable by the wrong role'; end if;
  if exists (select 1 from pg_roles where rolname = 'hr_engine')
     and (has_function_privilege('hr_engine', 'public.hr_carry_quotes(integer,uuid)', 'execute')
          or has_function_privilege('hr_engine', 'public.hr_carry_over(integer,uuid,text,bigint,uuid)', 'execute')) then
    raise exception 'VERIFY(d): the engine reaches a client verb'; end if;
  if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_carry_quotes', 'hr_carry_over')) <> 2 then
    raise exception 'VERIFY(d): the client surface does not name both verbs'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id in (v_u, v_o)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o))
     or exists (select 1 from public.player_ledger where user_id in (v_u, v_o)) then
    raise exception 'VERIFY(d): §6 LEAKED a probe row'; end if;
  if not exists (select 1 from public.hr_flags where key = 'carry_over') then raise exception 'VERIFY(d): the switch row is missing'; end if;
  raise notice 'carry-over: every Trait moves onto a plain base of the slot at the same or a higher tier, the old base gone, parts, a base and the fee burned, a town work-hour spent, journalled, replay-safe; all green';
end $$;
