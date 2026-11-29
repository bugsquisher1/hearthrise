-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1090-party-hunting-blocks.sql — A BOUGHT HUNTING BLOCK IS THE PARTY'S: ONE PRESS COVERS EVERY HERO OF THE ACCOUNT
--   SEATED IN THE PARTY, AND THE STANDING RULE BUYS IT FOR ALL OF THEM OR NONE (lane/a29-bought-hours, backend-architect, 2026-11-29;
--   audit 2026-11-29 R-06 (MM-1, BR5, MM-10); Tyler's rulings of 2026-11-22; 04-math-strategy.md section 11; the ruling in
--   .claude/coordination/CONFLICTS.md 2026-11-29 "A HUNTING BLOCK IS THE PARTY'S").
--
-- STATUS: supabase/migration-notes/1090-party-hunting-blocks.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. It restates hr_time_buy and
--   hr_time_blocks_view (1071-work-blocks.sql's images, PINNED in §0) and hr_time_auto_buy (1073-k1-job-slice.sql's image, PINNED).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §6 self-check.
-- EDGE: none. The engine reads each hero's pool at its settle (hr_hunt_member_read, hr_stamina_of at settled_to): a party block raises
--   every covered pool exactly as a hero's own block did, and a settle the edge proposed before it landed is refused once and re-proposed.
-- CLIENT: src/shell/widgets/stamina-buy.js says what one press buys and for whom (src/session/item-sections.js huntBlockOf reads
--   `party`, `heroes`, `skipped`); the answer's `envelopes` are taken by every open hero it names (account-session.js). An older client
--   reads `price` as the one block's price and sends it: the server refuses quote_changed unless it is the party's total, so no sum the
--   player was not shown is ever charged.
--
-- ── WHY (the audit, build 2e65b3199e) ────────────────────────────────────────
--   Bought hunting was per hero. A four's leader pressed "+" twice (83,034 then 55,356 at Level 18: 138k gold), the other three ran out at
--   their own 12 h and went home, and the leader hunted 4 h alone for about 21k. Nothing said the block was his alone, nor why it cost
--   what it did. The standing rule had the same fault in another form: each hero's sweep bought for itself, so a purse near the reserve
--   paid two heroes' blocks and refused the other two, and those two went home.
--
-- ── THE RULING (the designer's call, recorded in CONFLICTS.md) ───────────────
--   A hunting block is bought for the hunt, not the hero. One press on any hero seated in a party buys 2 h for EVERY hero of the
--   account seated there that can take a block, each at its own Level and its own count that day, paid once from the account purse.
--   Each hero's own cap (2 a server day) and ceiling (its cap + 2 blocks) are unchanged, so the pay-to-win bound of Tyler's 2026-11-22
--   cap (at most 14 h a hero, 16 h with Premium) holds hero by hero. Another account's hero is never covered (its time is its owner's to
--   buy: nothing a press sends reaches another player's hero) and is NAMED, as is a hero of the account that cannot take one now (its 2
--   bought, or its bank full). A hero alone, or seated only with other accounts' heroes, buys exactly its own block, as before.
--   The standing rule ("buy up to N a day", 12-targets 9.3) of a hero in such a party buys the party's block the same way: together or
--   not at all, one reserve check on the whole price, so a purse near the reserve never sends half a party home.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_time_party_slots(p_user, p_slot) -> int[], INTERNAL: the account's heroes seated in p_slot's open party (hr_hunt_party_of), slot
--    order; {p_slot} when it sits in none. One party per hero (hunt_party_members_one), so the set is the hero's party's.
-- §2 hr_time_hunt_block(p_user, p_slot) -> jsonb, INTERNAL: the hunting block ONE PRESS buys.
--      a hero in no party (or a party of itself alone): hr_time_quote(p_user, p_slot, 'hunt'), byte for byte
--      a hero seated with others: that same quote of the hero (its own n, bought, per_day, ms, max_ms, ceiling_ms, at, level, auto) with
--        party     true
--        heroes    [{ slot, name, level, price, n, ms, at }]: each of the account's seated heroes whose own quote is available, by seat
--        skipped   [{ name, why: 'other_player' }]                                another account's hero, by seat
--                  [{ slot, name, why: 'block_limit'|'stamina_full', bought, per_day }]  one of the account's that cannot take one
--        price     the sum of the heroes' own prices; null when there are none
--        available some hero can take one; why null, else the hero's own why
--    THE SECTION `time_blocks` (hr_time_blocks_view RESTATED): `hunt` is hr_time_hunt_block; `work` and `offer` are 1071's.
-- §3 hr_time_buy(p_kind, p_slot, p_price, p_idem) RESTATED, MONEY, authenticated, same signature and refusals. `hunt` from a hero
--    seated with other heroes of its account goes to hr_time_party_buy (INTERNAL) after the key's first read and the rate gate:
--      THE LOCKS (the party verbs' order, 1024-carry-on.sql): the party row, then every one of those heroes (hr_hunt_lock, slot order);
--      the purse is taken last, inside hr_apply. The key is read again under them. A hero that left the party before its row was held
--      is quote_changed (the party moved).
--      THE QUOTE under the locks (hr_time_hunt_block); refuses its why, quote_changed when p_price is not its total (carrying the new
--      quote), insufficient_gold when the purse cannot pay the total. The heroes it covers are hr_time_block_heroes (INTERNAL): the
--      quote's `heroes`, or the hero itself when its party moved under the press and it reads as alone (its own block, at its own
--      price, which the total then has to be). Then, for each covered hero in slot order, ONE hr_apply
--      {gold: -its price} journalled kind shop, intent time_buy:hunt:<its price> (the day's count of THAT hero reads it), meta { reason
--      time_buy, kind hunt, n, block_ms, from_ms, level, at, press (the key), by_slot, party, total, heroes }, under the key
--      md5(<key>:party_block:<slot>), and its pool written at its own instant (ms + block_ms). Any refusal rolls every hero back.
--      The press's receipt { ok, kind, gold: -total, added_ms, heroes: [{ slot, name, price, added_ms }] } is kept under the key
--      (intent time_buy:hunt:<total>, the press's own verb); the answer adds version, stamina, time_blocks and `envelope` (the pressing
--      hero, rule 11) and `envelopes` { <slot>: hr_state_of } for every other hero it bought for.
--    A hero alone (or seated only with other accounts' heroes) is 1071's path byte for byte.
-- §4 hr_time_auto_buy(p_user, p_slot, p_kind) RESTATED, INTERNAL: a `hunt` attempt of a hero seated with other heroes of its account is
--    hr_time_auto_party (INTERNAL): the swept hero's own rule, hunt, count and pool decide whether a block is due (1073's checks, on the
--    swept hero); the party's block is then the purchase: its total under the rule's ceiling, the purse keeping the reserve (reserve_hours
--    of the swept hero's wage) after the WHOLE total, else nothing is bought. The party row, each seated hero of the account and the
--    purse are taken never waiting (busy), the checks run again under them, and each covered hero's block is bought under the key that
--    hero's own sweep derives for its block n (md5(time_auto:<user>:<slot>:hunt:<UTC day>:<n>)), so no block n is bought twice by any
--    path. All or nothing. Every other attempt is 1073's body unchanged.
-- ERRORS: no new word. The party path answers the existing ones (block_limit, stamina_full, quote_changed, insufficient_gold,
--   stamina_ahead, intent_mismatch, no_character, catalogue_missing); the sweep's (busy, rule_reserve, rule_price, rule_limit, not_yet,
--   not_hunting, no_rule, replayed). A skip reason is a field (`skipped[].why`: other_player, block_limit, stamina_full), not a refusal.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   One lock order everywhere a party's heroes are held: the party row, the heroes in (user, slot) order, the purse last. The world
--   settle takes the instance row, then every member's hr_hunt_lock in (user_id, slot) order, then the purses (1071-trait-pieces.sql):
--   the heroes this press holds are one account's, in slot order, so neither can wait on the other in a cycle. Party membership moves
--   only under the party row (invite, accept, kick, leave, the away sweep), so the covered set read under it is the set written.
--   The press's key answers its receipt before and under the locks; each hero's write has its own derived key, written only by this
--   press, all inside one subtransaction: a second press with a new key re-prices (each hero's n + 1, x1.5) and is quote_changed.
--   The sweep never waits (try-locks, SKIP LOCKED), so it is never part of a deadlock; a party block it bought raises every covered pool,
--   so each other hero's own attempt that minute reads not_yet.
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────
--   No new client verb, grant, table or column. The money verb's hunting path now writes up to every hero of the CALLER'S OWN account
--   seated in the caller's party: never another account's hero, never a hero outside the party. Each hero's block is exactly the one its
--   own press would buy (its price, its cap, its ceiling, its journal row); the total only REFUSES (quote_changed) and never prices. The
--   per-hero bound (2 blocks a server day, cap + 2 blocks banked) is unchanged, so the most bought hunting an account can hold is the
--   same as before this file. Crowns reach it only as gold bought from players. ON THE PRE-EA SECURITY LIST (with S-23).
--
-- ── COST (rows and bytes at 100x players: 2,000 accounts x 4 heroes) ─────────
--   No new row kind. A party press writes one ledger row and one intent row a covered hero plus the receipt: at most 2 presses a hero a
--   day, so at most the 16,000 block rows a day 1058 already counted, plus one receipt a press (~400 B). Off the settle path: a press
--   computes one hr_state_of a covered hero. The envelope: a hero seated with others of its account reads one hr_time_quote more for each
--   other seated hero and one name a seat (at most 4 quotes, each a few primary-key and index reads), in the `time_blocks` section only;
--   a hero alone reads exactly what it read before. tests/per-player-cost.mjs and tests/settle-budget.mjs measure it.
--
-- ── REVERSIBILITY ───────────────────────────────────────────────────────────
--   Restate hr_time_buy and hr_time_blocks_view from 1071-work-blocks.sql and hr_time_auto_buy from 1073-k1-job-slice.sql (their
--   images, §0's pins); drop hr_time_auto_party, hr_time_party_buy, hr_time_block_heroes, hr_time_hunt_block and hr_time_party_slots.
--   Bought blocks stay bought
--   (the ledger is history; each hero's row counts as its own block either way).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ───────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_time_quote(uuid,integer,text)') is null or to_regprocedure('public.hr_time_offer_of(uuid)') is null
     or to_regprocedure('public.hr_time_auto_sweep(integer)') is null or to_regclass('public.hero_time_rules') is null
     or to_regclass('public.hr_time_standing') is null then
    raise exception 'PRECONDITION: bought time first (1071-work-blocks.sql, 1073-k1-job-slice.sql)'; end if;
  if to_regprocedure('public.hr_hunt_party_of(uuid,integer)') is null or to_regclass('public.hunt_party_members') is null
     or to_regprocedure('public.hr_character_name(uuid,integer)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_apply(uuid,integer,bigint,uuid,jsonb)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_purse_of(uuid)') is null or to_regprocedure('public.hr_stamina_view(uuid,integer)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_wage(integer)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null or to_regclass('public.hr_client_rpc_baseline') is null then
    raise exception 'PRECONDITION: a helper this file calls is missing'; end if;
  -- THE PINS: each body this file restates is the image its file wrote, or this file's own (a second apply)
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_time_buy(text,integer,bigint,uuid)'::regprocedure;
  if v_md5 is null or v_md5 not in ('b3568a3ee0664f0dc4507d987c9a802f', '12344866309991f436b33117ef233d5a') then
    raise exception 'PIN: hr_time_buy is neither 1071''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_time_blocks_view(uuid,integer)'::regprocedure;
  if v_md5 is null or v_md5 not in ('97c7abae801bc2ba611346d49c2749f1', 'cf8c9247a17af4a15def835156f47cd2') then
    raise exception 'PIN: hr_time_blocks_view is neither 1071''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_time_auto_buy(uuid,integer,text)'::regprocedure;
  if v_md5 is null or v_md5 not in ('fc77e75aa2c59592ac2d60ab7a424810', '8b952adac0d3146985429b13f0925e3c') then
    raise exception 'PIN: hr_time_auto_buy is neither 1073''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 WHO A PARTY BLOCK IS FOR ──────────────────────────────────────────────
create or replace function public.hr_time_party_slots(p_user uuid, p_slot integer)
returns integer[] language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_pid uuid; v integer[];
begin
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): the heroes of p_user's account seated in p_slot's open party, slot order (the lock order
  -- of every multi-hero verb); p_slot alone when it sits in none. Another account's hero is never in it.
  v_pid := public.hr_hunt_party_of(p_user, p_slot);
  if v_pid is null then return array[p_slot]; end if;
  select array_agg(m.slot order by m.slot) into v from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_user;
  return case when v is null or not (p_slot = any (v)) then array[p_slot] else v end;
end $fn$;

-- ── §2 THE BLOCK ONE PRESS BUYS, AND THE SECTION ─────────────────────────────
create or replace function public.hr_time_hunt_block(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_self jsonb; v_pid uuid; r record; q jsonb; v_heroes jsonb := '[]'::jsonb; v_skip jsonb := '[]'::jsonb; v_total bigint := 0; v_own int := 0;
begin
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): THE HUNTING BLOCK ONE PRESS BUYS (header §2). A hero alone reads its own quote byte for
  -- byte. A hero seated in a party reads that quote with the party's purchase over it: each of the account's seated heroes that can take
  -- a block (at its own Level and count, its pool at its own instant), each other seat named with why it is not covered, and the total.
  v_self := public.hr_time_quote(p_user, p_slot, 'hunt');
  if v_self is null then return null; end if;
  v_pid := public.hr_hunt_party_of(p_user, p_slot);
  if v_pid is null then return v_self; end if;
  for r in select m.user_id, m.slot from public.hunt_party_members m where m.party_id = v_pid order by m.seat loop
    if r.user_id is distinct from p_user then
      v_skip := v_skip || jsonb_build_array(jsonb_build_object('name', public.hr_character_name(r.user_id, r.slot), 'why', 'other_player'));
      continue;
    end if;
    v_own := v_own + 1;
    q := case when r.slot = p_slot then v_self else public.hr_time_quote(p_user, r.slot, 'hunt') end;
    continue when q is null;
    if (q->>'available')::boolean then
      v_heroes := v_heroes || jsonb_build_array(jsonb_build_object('slot', r.slot, 'name', public.hr_character_name(p_user, r.slot),
                    'level', (q->>'level')::int, 'price', (q->>'price')::bigint, 'n', (q->>'bought')::int + 1, 'ms', (q->>'ms')::bigint, 'at', q->'at'));
      v_total := v_total + (q->>'price')::bigint;
    else
      v_skip := v_skip || jsonb_build_array(jsonb_build_object('slot', r.slot, 'name', public.hr_character_name(p_user, r.slot),
                  'why', q->>'why', 'bought', (q->>'bought')::int, 'per_day', (q->>'per_day')::int));
    end if;
  end loop;
  -- a party of this hero alone (its invites still out): the hero's own block
  if v_own <= 1 and jsonb_array_length(v_skip) = 0 then return v_self; end if;
  return v_self || jsonb_build_object('party', true, 'available', jsonb_array_length(v_heroes) > 0,
           'why', case when jsonb_array_length(v_heroes) = 0 then coalesce(v_self->>'why', 'block_limit') end,
           'price', case when jsonb_array_length(v_heroes) > 0 then v_total end,
           'heroes', v_heroes, 'skipped', v_skip);
end $fn$;

-- the heroes one press's block covers: the party's list, or a hero alone itself (the writers read this, never `heroes` directly)
create or replace function public.hr_time_block_heroes(p_user uuid, p_slot integer, p_q jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): a hero alone has no `heroes` in its quote (hr_time_hunt_block answers its own quote byte
  -- for byte), and a hero whose party moved under a press may read as alone: its block is then its own, when it can take one.
  if p_q is null then return '[]'::jsonb; end if;
  if p_q ? 'heroes' then return coalesce(p_q->'heroes', '[]'::jsonb); end if;
  if not coalesce((p_q->>'available')::boolean, false) then return '[]'::jsonb; end if;
  return jsonb_build_array(jsonb_build_object('slot', p_slot, 'name', public.hr_character_name(p_user, p_slot), 'level', (p_q->>'level')::int,
           'price', (p_q->>'price')::bigint, 'n', (p_q->>'bought')::int + 1, 'ms', (p_q->>'ms')::bigint, 'at', p_q->'at'));
end $fn$;

create or replace function public.hr_time_blocks_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v jsonb := '{}'::jsonb; k text; q jsonb;
begin
  -- THE SECTION `time_blocks` (1058-hunting-blocks.sql; WORK-BLOCKS, 1071-work-blocks.sql): the next block of every kind as the server
  -- prices it (or why there is none), each with the hero's standing rule; and `offer`, the account's block-rule offer while it stands.
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): `hunt` is the block one press buys (hr_time_hunt_block): a hero alone reads its own
  -- quote byte for byte; a hero seated in a party reads its own quote with the party's purchase over it (heroes, skipped, the total).
  for k in select kind from public.hr_time_blocks order by kind loop
    q := case when k = 'hunt' then public.hr_time_hunt_block(p_user, p_slot) else public.hr_time_quote(p_user, p_slot, k) end;
    if q is not null then v := v || jsonb_build_object(k, q); end if;
  end loop;
  q := public.hr_time_offer_of(p_user);
  if q is not null then v := v || jsonb_build_object('offer', q); end if;
  return case when v = '{}'::jsonb then null else v end;
end $fn$;

-- ── §3 THE PRESS: A HERO SEATED WITH OTHERS OF ITS ACCOUNT BUYS THE PARTY'S BLOCK ──
create or replace function public.hr_time_party_buy(p_user uuid, p_slot integer, p_price bigint, p_idem uuid, p_verb text)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare
  v_pid uuid; v_slots integer[]; v_s integer; v_r jsonb; v_q jsonb; h jsonb; v_ver bigint; v_sat timestamptz; v_at timestamptz; v_a jsonb;
  v_block bigint; v_out jsonb := '[]'::jsonb; v_env jsonb; v_msg text;
begin
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): hr_time_buy's party path (header §3). The caller has read the key once and passed the
  -- rate gate. THE LOCKS, the party verbs' order: the party row, then each of the account's heroes seated in it (slot order); the purse
  -- last, inside hr_apply. A hero that left its party before the row was held pressed for a party it is no longer in.
  v_pid := public.hr_hunt_party_of(p_user, p_slot);
  if v_pid is not null then perform 1 from public.hunt_parties where id = v_pid for update; end if;
  if public.hr_hunt_party_of(p_user, p_slot) is distinct from v_pid then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed',
             'time_blocks', jsonb_build_object('hunt', public.hr_time_hunt_block(p_user, p_slot)))); end if;
  v_slots := public.hr_time_party_slots(p_user, p_slot);
  foreach v_s in array v_slots loop perform public.hr_hunt_lock(p_user, v_s); end loop;
  -- THE KEY UNDER THE LOCKS: a second press of this key that waited on them answers the first one's receipt
  v_r := public.hr_intent_replay(p_user, p_slot, p_idem, p_verb);
  if v_r is not null then return public.hr_note_rejection('time_buy', p_slot, v_r); end if;
  if not exists (select 1 from public.player_state where user_id = p_user and slot = p_slot) then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE QUOTE UNDER THE LOCKS: the total the player was shown, or nothing moves
  v_q := public.hr_time_hunt_block(p_user, p_slot);
  if v_q is null then return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'time_blocks', jsonb_build_object('hunt', v_q))); end if;
  if (v_q->>'price')::bigint is distinct from p_price then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'time_blocks', jsonb_build_object('hunt', v_q))); end if;
  if public.hr_purse_of(p_user) < p_price then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'time_blocks', jsonb_build_object('hunt', v_q))); end if;
  v_q := v_q || jsonb_build_object('heroes', public.hr_time_block_heroes(p_user, p_slot, v_q));
  v_block := (v_q->>'block_ms')::bigint;
  -- EVERY COVERED HERO OR NONE: each one's own block (its price, its journal row, its pool at its own instant) under a key of this press
  begin
    for h in select e from jsonb_array_elements(v_q->'heroes') e order by (e->>'slot')::int loop
      v_s := (h->>'slot')::int;
      v_at := (h->>'at')::timestamptz;
      select ps.version, ps.stamina_at into v_ver, v_sat from public.player_state ps where ps.user_id = p_user and ps.slot = v_s;
      if v_sat is not null and v_sat > v_at then raise exception using errcode = 'HRP90', message = 'stamina_ahead'; end if;
      v_a := public.hr_apply(p_user, v_s, v_ver, md5(p_idem::text || ':party_block:' || v_s::text)::uuid, jsonb_build_object(
               'gold', -(h->>'price')::bigint,
               'journal', jsonb_build_object('kind', 'shop', 'intent', 'time_buy:hunt:' || (h->>'price'),
                                             'meta', jsonb_build_object('reason', 'time_buy', 'kind', 'hunt', 'n', (h->>'n')::int,
                                                                        'block_ms', v_block, 'from_ms', (h->>'ms')::bigint,
                                                                        'level', (h->>'level')::int, 'at', v_at, 'press', p_idem,
                                                                        'by_slot', p_slot, 'party', v_pid, 'total', p_price,
                                                                        'heroes', jsonb_array_length(v_q->'heroes')))));
      if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRP90', message = coalesce(v_a->>'error', 'refused'); end if;
      if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRP90', message = 'intent_in_flight'; end if;
      update public.player_state set stamina_ms = (h->>'ms')::bigint + v_block, stamina_at = v_at where user_id = p_user and slot = v_s;
      v_out := v_out || jsonb_build_array(jsonb_build_object('slot', v_s, 'name', h->'name', 'price', (h->>'price')::bigint, 'added_ms', v_block));
    end loop;
  exception when sqlstate 'HRP90' then
    get stacked diagnostics v_msg = message_text;
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', v_msg,
             'time_blocks', jsonb_build_object('hunt', public.hr_time_hunt_block(p_user, p_slot))));
  end;
  v_r := jsonb_build_object('ok', true, 'kind', 'hunt', 'gold', -p_price, 'added_ms', v_block, 'heroes', v_out);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (p_user, p_idem, p_slot, p_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- rule 11 (CLAUDE.md §6): the pressing hero, and every other hero the press bought for, as it left them (each pool written after hr_apply)
  select jsonb_object_agg(e->>'slot', public.hr_state_of(p_user, (e->>'slot')::int)) into v_env
    from jsonb_array_elements(v_out) e where (e->>'slot')::int <> p_slot;
  return v_r || jsonb_build_object('version', (select ps.version from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot),
                                   'stamina', public.hr_stamina_view(p_user, p_slot), 'time_blocks', public.hr_time_blocks_view(p_user, p_slot),
                                   'envelope', public.hr_state_of(p_user, p_slot), 'envelopes', coalesce(v_env, '{}'::jsonb));
end $fn$;

create or replace function public.hr_time_buy(p_kind text, p_slot int, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_q jsonb; v_ver bigint; v_a jsonb; v_sat timestamptz; v_at timestamptz;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql): one press, one block of `hunt` (stamina, 1058) or `work` (today's town work). The quote is the
  -- rule (hr_time_quote); the client's price is only compared with it.
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): a HUNTING block of a hero seated with other heroes of its account is the party's: the
  -- press buys it for every one of them that can take one (hr_time_party_buy: the party row, then each of those heroes in slot order,
  -- the key read again under them, all or nothing). A hero alone, or seated only with other accounts' heroes, is the path below.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_kind is null or p_kind not in ('hunt', 'work') or not exists (select 1 from public.hr_time_blocks b where b.kind = p_kind) then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'bad_kind')); end if;
  if p_price is null or p_price < 1 or p_price > 1000000000000 then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'time_buy:' || p_kind || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('time_buy', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_kind = 'hunt' and cardinality(public.hr_time_party_slots(v_uid, p_slot)) > 1 then
    return public.hr_time_party_buy(v_uid, p_slot, p_price, p_idem, v_verb);
  end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on that lock answers the first one's decision (2027-04-19-key-under-lock.sql): the read above
  -- ran before the first press committed, and past this point hr_apply answers a decided key ok and replayed, charging nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('time_buy', p_slot, v_r); end if;
  select version, stamina_at into v_ver, v_sat from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_q := public.hr_time_quote(v_uid, p_slot, p_kind);
  if v_q is null then return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'time_blocks', jsonb_build_object(p_kind, v_q))); end if;
  if (v_q->>'price')::bigint <> p_price then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'time_blocks', jsonb_build_object(p_kind, v_q))); end if;
  v_at := (v_q->>'at')::timestamptz;
  if p_kind = 'hunt' and v_sat is not null and v_sat > v_at then
    return public.hr_note_rejection('time_buy', p_slot, jsonb_build_object('ok', false, 'error', 'stamina_ahead')); end if;
  v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
           'gold', -p_price,
           'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                         'meta', jsonb_build_object('reason', 'time_buy', 'kind', p_kind, 'n', (v_q->>'bought')::int + 1,
                                                                    'block_ms', (v_q->>'block_ms')::bigint, 'from_ms', coalesce((v_q->>'ms')::bigint, (v_q->>'left_ms')::bigint),
                                                                    'level', (v_q->>'level')::int, 'at', v_at))));
  if coalesce(v_a->>'ok', 'false') <> 'true' then
    return public.hr_note_rejection('time_buy', p_slot, v_a || jsonb_build_object('ok', false)); end if;
  -- A KEY THIS CALL DID NOT DECIDE moves nothing more (never reached while the read above holds under the lock).
  if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', true, 'replayed', true); end if;
  if p_kind = 'work' then
    -- THE SHOP ROW IS THE BLOCK (hr_work_extra_ms counts it): nothing else is written, so hr_apply's answer is the hero as it stands.
    return jsonb_build_object('ok', true, 'version', v_a->'version', 'kind', p_kind, 'gold', -p_price,
                              'added_ms', (v_q->>'block_ms')::bigint, 'time_blocks', public.hr_time_blocks_view(v_uid, p_slot), 'envelope', v_a);
  end if;
  update public.player_state
     set stamina_ms = (v_q->>'ms')::bigint + (v_q->>'block_ms')::bigint, stamina_at = v_at
   where user_id = v_uid and slot = p_slot;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'kind', p_kind, 'gold', -p_price,
                            'added_ms', (v_q->>'block_ms')::bigint, 'stamina', public.hr_stamina_view(v_uid, p_slot),
                            'time_blocks', public.hr_time_blocks_view(v_uid, p_slot),
                            -- rule 11 (CLAUDE.md §6): the hero as the purchase left it (the pool is written after hr_apply's projection)
                            'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §4 THE STANDING RULE: THE PARTY'S BLOCK, TOGETHER OR NOT AT ALL ──────────
create or replace function public.hr_time_auto_party(p_user uuid, p_slot integer)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare
  v_up int; v_max bigint; v_lead bigint; v_own jsonb; v_q jsonb; v_price bigint; v_lv int; v_res bigint; v_pid uuid; v_slots integer[];
  v_s integer; v_n int; h jsonb; v_ver bigint; v_sat timestamptz; v_at timestamptz; v_idem uuid; v_verb text; v_a jsonb; v_block bigint;
  v_msg text; v_bought int := 0; v_day text := ((now() at time zone 'utc')::date)::text;
begin
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): ONE ATTEMPT OF THE SWEPT HERO'S HUNTING RULE WHEN IT SITS WITH OTHERS OF ITS ACCOUNT
  -- (header §4). hr_time_auto_buy has checked auth.uid() is p_user. The swept hero's own rule, hunt, count and pool decide whether a
  -- block is due; the PARTY's block is what is bought, its total under the rule's ceiling and the reserve kept after the whole of it.
  select b.lead_min::bigint * 60000 into v_lead from public.hr_time_blocks b where b.kind = 'hunt';
  if v_lead is null then return jsonb_build_object('ok', false, 'why', 'bad_kind'); end if;
  for v_n in 1 .. 2 loop
    -- (1) DUE? the swept hero's own (read without a lock the first time; again under the locks the second)
    select r.up_to, r.max_price into v_up, v_max from public.hero_time_rules r where r.user_id = p_user and r.slot = p_slot and r.kind = 'hunt';
    if v_up is null then return jsonb_build_object('ok', false, 'why', 'no_rule'); end if;
    if not exists (select 1 from public.hunt_sessions h2 where h2.user_id = p_user and h2.slot = p_slot and h2.ended_at is null) then
      return jsonb_build_object('ok', false, 'why', 'not_hunting'); end if;
    v_own := public.hr_time_quote(p_user, p_slot, 'hunt');
    if v_own is null then return jsonb_build_object('ok', false, 'why', 'catalogue_missing'); end if;
    if (v_own->>'bought')::int >= v_up then return jsonb_build_object('ok', false, 'why', 'rule_limit'); end if;
    if (v_own->>'ms')::bigint >= v_lead then return jsonb_build_object('ok', false, 'why', 'not_yet'); end if;
    if not (v_own->>'available')::boolean then return jsonb_build_object('ok', false, 'why', v_own->>'why'); end if;
    -- the party's block: what one press of this hero would buy
    v_q := public.hr_time_hunt_block(p_user, p_slot);
    if v_q is null or not (v_q->>'available')::boolean then return jsonb_build_object('ok', false, 'why', coalesce(v_q->>'why', 'catalogue_missing')); end if;
    v_price := (v_q->>'price')::bigint;
    if v_max is not null and v_price > v_max then return jsonb_build_object('ok', false, 'why', 'rule_price', 'price', v_price); end if;
    v_lv := greatest(1, coalesce((v_own->>'level')::int, 1));
    v_res := coalesce((select ceil(s.reserve_hours_pm::numeric * public.hr_wage(v_lv) / 1000)::bigint from public.hr_time_standing s where s.id), -1);
    if v_res < 0 then return jsonb_build_object('ok', false, 'why', 'catalogue_missing'); end if;
    -- THE RESERVE ON THE WHOLE PRICE: a purse that can pay some of the party's heroes and not all of them buys none
    if public.hr_purse_of(p_user) - v_price < v_res then return jsonb_build_object('ok', false, 'why', 'rule_reserve', 'price', v_price, 'reserve', v_res); end if;
    exit when v_n = 2;
    -- (2) DUE: the party row, each of the account's heroes seated in it (slot order) and the purse, never waited on; then (1) again
    v_pid := public.hr_hunt_party_of(p_user, p_slot);
    if v_pid is not null then
      perform 1 from public.hunt_parties where id = v_pid for update skip locked;
      if not found then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
    end if;
    v_slots := public.hr_time_party_slots(p_user, p_slot);
    foreach v_s in array v_slots loop
      if not pg_try_advisory_xact_lock(hashtextextended(p_user::text || ':' || v_s::text, 0)) then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
      perform 1 from public.player_state where user_id = p_user and slot = v_s for update skip locked;
      if not found then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
      if exists (select 1 from public.hunt_sessions h2 where h2.user_id = p_user and h2.slot = v_s and h2.ended_at is null) then
        perform 1 from public.hunt_sessions h2 where h2.user_id = p_user and h2.slot = v_s and h2.ended_at is null for update skip locked;
        if not found then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
      end if;
    end loop;
    perform 1 from public.account_wallet w where w.user_id = p_user for update skip locked;
    if not found then
      return jsonb_build_object('ok', false, 'why', case when exists (select 1 from public.account_wallet w where w.user_id = p_user) then 'busy' else 'rule_reserve' end); end if;
  end loop;
  -- the seats under the locks are the seats locked (membership moves only under the party row, held above)
  if public.hr_time_party_slots(p_user, p_slot) is distinct from v_slots then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
  -- (3) EACH COVERED HERO'S OWN BLOCK, under the key that hero's own sweep derives for its block n (no block n is ever bought twice)
  v_q := v_q || jsonb_build_object('heroes', public.hr_time_block_heroes(p_user, p_slot, v_q));
  v_block := (v_q->>'block_ms')::bigint;
  begin
    for h in select e from jsonb_array_elements(v_q->'heroes') e order by (e->>'slot')::int loop
      v_s := (h->>'slot')::int;
      v_idem := md5('time_auto:' || p_user::text || ':' || v_s::text || ':' || 'hunt' || ':' || v_day || ':' || (h->>'n'))::uuid;
      v_verb := 'time_buy:hunt:' || (h->>'price');
      if public.hr_intent_replay(p_user, v_s, v_idem, v_verb) is not null then raise exception using errcode = 'HRP91', message = 'replayed'; end if;
      v_at := (h->>'at')::timestamptz;
      select ps.version, ps.stamina_at into v_ver, v_sat from public.player_state ps where ps.user_id = p_user and ps.slot = v_s;
      if v_sat is not null and v_sat > v_at then raise exception using errcode = 'HRP91', message = 'stamina_ahead'; end if;
      v_a := public.hr_apply(p_user, v_s, v_ver, v_idem, jsonb_build_object(
               'gold', -(h->>'price')::bigint,
               'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                             'meta', jsonb_build_object('reason', 'time_buy', 'kind', 'hunt', 'n', (h->>'n')::int,
                                                                        'block_ms', v_block, 'from_ms', (h->>'ms')::bigint,
                                                                        'level', (h->>'level')::int, 'at', v_at, 'auto', true, 'up_to', v_up,
                                                                        'by_slot', p_slot, 'party', v_pid, 'total', v_price,
                                                                        'heroes', jsonb_array_length(v_q->'heroes')))));
      if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'HRP91', message = coalesce(v_a->>'error', 'refused'); end if;
      if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'HRP91', message = 'replayed'; end if;
      update public.player_state set stamina_ms = (h->>'ms')::bigint + v_block, stamina_at = v_at where user_id = p_user and slot = v_s;
      v_bought := v_bought + 1;
    end loop;
  exception when sqlstate 'HRP91' then
    get stacked diagnostics v_msg = message_text;
    return jsonb_build_object('ok', false, 'why', v_msg);
  end;
  return jsonb_build_object('ok', true, 'kind', 'hunt', 'price', v_price, 'n', (v_own->>'bought')::int + 1, 'heroes', v_bought);
end $fn$;

create or replace function public.hr_time_auto_buy(p_user uuid, p_slot integer, p_kind text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_up int; v_max bigint; v_lead bigint; v_q jsonb; v_price bigint; v_lv int; v_res bigint; v_purse bigint; v_ver bigint;
  v_sat timestamptz; v_at timestamptz; v_idem uuid; v_verb text; v_r jsonb; v_a jsonb; v_due boolean; v_n int;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql): ONE ATTEMPT OF ONE HERO'S STANDING RULE (header §7). auth.uid() must be p_user: the sweep names
  -- the hero it acts for (request.jwt.claim.sub), so hr_apply journals it as that hero's own purchase.
  -- ONE-TOWN-WORK (1073-k1-job-slice.sql §5b): a hero is working for the rule when its pointer is town work OR its open job would stop
  -- at the day's cap with sets left (hr_trade_job_wants_block).
  if auth.uid() is distinct from p_user then return jsonb_build_object('ok', false, 'why', 'not_signed_in'); end if;
  -- PARTY-BLOCKS (1090-party-hunting-blocks.sql): a hunting hero seated with other heroes of its account buys the PARTY's block, as its
  -- press would (hr_time_auto_party): every one of them that can take one, together or not at all, the reserve read on the whole price.
  if p_kind = 'hunt' and cardinality(public.hr_time_party_slots(p_user, p_slot)) > 1 then
    return public.hr_time_auto_party(p_user, p_slot);
  end if;
  select b.lead_min::bigint * 60000 into v_lead from public.hr_time_blocks b where b.kind = p_kind and p_kind in ('hunt', 'work');
  if v_lead is null then return jsonb_build_object('ok', false, 'why', 'bad_kind'); end if;
  -- (1) DUE? read without a lock: nothing is locked for a hero whose block is not due
  select r.up_to, r.max_price into v_up, v_max from public.hero_time_rules r where r.user_id = p_user and r.slot = p_slot and r.kind = p_kind;
  if v_up is null then return jsonb_build_object('ok', false, 'why', 'no_rule'); end if;
  for v_n in 1 .. 2 loop
    if p_kind = 'hunt' and not exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null) then
      return jsonb_build_object('ok', false, 'why', 'not_hunting'); end if;
    if p_kind = 'work' and not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot
                                          and ps.active_kind = any (public.hr_work_kinds()))
       and not public.hr_trade_job_wants_block(p_user, p_slot) then
      return jsonb_build_object('ok', false, 'why', 'not_working'); end if;
    v_q := public.hr_time_quote(p_user, p_slot, p_kind);
    if v_q is null then return jsonb_build_object('ok', false, 'why', 'catalogue_missing'); end if;
    if (v_q->>'bought')::int >= v_up then return jsonb_build_object('ok', false, 'why', 'rule_limit'); end if;
    v_due := case when p_kind = 'hunt' then (v_q->>'ms')::bigint < v_lead else (v_q->>'left_ms')::bigint <= v_lead end;
    if not v_due then return jsonb_build_object('ok', false, 'why', 'not_yet'); end if;
    if not (v_q->>'available')::boolean then return jsonb_build_object('ok', false, 'why', v_q->>'why'); end if;
    v_price := (v_q->>'price')::bigint;
    if v_max is not null and v_price > v_max then return jsonb_build_object('ok', false, 'why', 'rule_price', 'price', v_price); end if;
    v_lv := greatest(1, coalesce((v_q->>'level')::int, 1));
    v_res := coalesce((select ceil(s.reserve_hours_pm::numeric * public.hr_wage(v_lv) / 1000)::bigint from public.hr_time_standing s where s.id), -1);
    if v_res < 0 then return jsonb_build_object('ok', false, 'why', 'catalogue_missing'); end if;
    if public.hr_purse_of(p_user) - v_price < v_res then return jsonb_build_object('ok', false, 'why', 'rule_reserve', 'price', v_price, 'reserve', v_res); end if;
    exit when v_n = 2;
    -- (2) DUE: the hero's key and rows and the purse, never waited on (header CONCURRENCY), then (1) again under them
    if not pg_try_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_slot::text, 0)) then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
    perform 1 from public.player_state where user_id = p_user and slot = p_slot for update skip locked;
    if not found then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
    if exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null) then
      perform 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null for update skip locked;
      if not found then return jsonb_build_object('ok', false, 'why', 'busy'); end if;
    end if;
    perform 1 from public.account_wallet w where w.user_id = p_user for update skip locked;
    if not found then
      return jsonb_build_object('ok', false, 'why', case when exists (select 1 from public.account_wallet w where w.user_id = p_user) then 'busy' else 'rule_reserve' end); end if;
    select r.up_to, r.max_price into v_up, v_max from public.hero_time_rules r where r.user_id = p_user and r.slot = p_slot and r.kind = p_kind;
    if v_up is null then return jsonb_build_object('ok', false, 'why', 'no_rule'); end if;
  end loop;
  -- (3) THE PRESS'S OWN WRITE, under a key no second sweep can reuse for another block (hero, kind, UTC day, n)
  v_idem := md5('time_auto:' || p_user::text || ':' || p_slot::text || ':' || p_kind || ':' || ((now() at time zone 'utc')::date)::text
                || ':' || ((v_q->>'bought')::int + 1)::text)::uuid;
  v_verb := 'time_buy:' || p_kind || ':' || v_price;
  v_r := public.hr_intent_replay(p_user, p_slot, v_idem, v_verb);
  if v_r is not null then return jsonb_build_object('ok', false, 'why', 'replayed'); end if;
  select version, stamina_at into v_ver, v_sat from public.player_state where user_id = p_user and slot = p_slot;
  v_at := (v_q->>'at')::timestamptz;
  if p_kind = 'hunt' and v_sat is not null and v_sat > v_at then return jsonb_build_object('ok', false, 'why', 'stamina_ahead'); end if;
  v_a := public.hr_apply(p_user, p_slot, v_ver, v_idem, jsonb_build_object(
           'gold', -v_price,
           'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                         'meta', jsonb_build_object('reason', 'time_buy', 'kind', p_kind, 'n', (v_q->>'bought')::int + 1,
                                                                    'block_ms', (v_q->>'block_ms')::bigint, 'from_ms', coalesce((v_q->>'ms')::bigint, (v_q->>'left_ms')::bigint),
                                                                    'level', (v_q->>'level')::int, 'at', v_at, 'auto', true, 'up_to', v_up))));
  if coalesce(v_a->>'ok', 'false') <> 'true' then return jsonb_build_object('ok', false, 'why', coalesce(v_a->>'error', 'refused')); end if;
  if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', false, 'why', 'replayed'); end if;
  if p_kind = 'hunt' then
    update public.player_state set stamina_ms = (v_q->>'ms')::bigint + (v_q->>'block_ms')::bigint, stamina_at = v_at
     where user_id = p_user and slot = p_slot;
  end if;
  return jsonb_build_object('ok', true, 'kind', p_kind, 'price', v_price, 'n', (v_q->>'bought')::int + 1);
end $fn$;

-- ── §5 GRANTS (revoke before grant), THE BASELINE ────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_time_party_slots(uuid,integer)', 'public.hr_time_hunt_block(uuid,integer)',
                               'public.hr_time_block_heroes(uuid,integer,jsonb)',
                               'public.hr_time_party_buy(uuid,integer,bigint,uuid,text)', 'public.hr_time_auto_party(uuid,integer)',
                               'public.hr_time_blocks_view(uuid,integer)', 'public.hr_time_auto_buy(uuid,integer,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  revoke execute on function public.hr_time_buy(text, integer, bigint, uuid) from public, anon, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function public.hr_time_buy(text, integer, bigint, uuid) from %I', v_role); end if;
  end loop;
  grant execute on function public.hr_time_buy(text, integer, bigint, uuid) to authenticated;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_time_buy', 'p_kind text, p_slot integer, p_price bigint, p_idem uuid', 'authenticated',
   'added 1058-hunting-blocks.sql (lane/r8-hunting-day), work kind 1071-work-blocks.sql (lane B1), the party''s block 1090-party-hunting-blocks.sql (lane/a29-bought-hours): MONEY (a gold sink) - a 2 h hunting block (2 a day a hero; from a hero seated with others of its account, one for each of them that can take one, at the party''s total) or town-work block (4 a day, refused day_ending), x1.5 each that UTC day, priced by the server; refuses quote_changed')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE QUOTE: a hero alone reads hr_time_quote byte for byte; two heroes of one account seated together each read the party's block:
--     both named, each at its own count (one had bought a block alone first, so its price is the day's second), the total their sum.
-- (b) THE PRESS from the seated hero that is NOT the leader, at that total: both pools +2 h, one shop row each at its own price (meta.press
--     the key, by_slot 1), the purse down by exactly the total, the receipt under the key, `envelopes` naming the other; the third hero
--     (alone) untouched. The same key again answers the receipt and moves nothing; a total other than the quote is quote_changed and
--     moves nothing.
-- (c) A HERO THAT CANNOT TAKE ONE is skipped by name (block_limit) and the press buys the rest: here the leader alone, pressed from the
--     hero at its cap; then nothing is left (block_limit).
-- (d) ANOTHER ACCOUNT'S HERO seated with a hero is named other_player and never touched; that press is the hero's own block.
-- (e) THE STANDING RULE of a hunting hero seated with another of its account (the other has no rule): a purse that can pay one hero's
--     block but not both above the reserve buys NONE (rule_reserve); a full purse buys both at once, journalled auto, under each hero's
--     own sweep key; the next attempt is rule_limit.
-- (f) THE SURFACE: the four new functions are owner-only; hr_time_buy is exactly the signed-in client's; grant hygiene is quiet.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-0000a2910901';
  v_b constant uuid := '000000c0-0000-4000-a000-0000a2910902';
  v_c constant uuid := '000000c0-0000-4000-a000-0000a2910903';
  k constant text := '000000c0-0000-4000-a000-0000a291';
  v jsonb; q jsonb; v_g bigint; v_p1 bigint; v_p2 bigint; v_ms0 bigint; v_ms1 bigint; v_ms2 bigint; v_pid uuid; v_hunt text; v_res bigint;
  v_rows int; v_sig text; v_role text; v_st timestamptz; v_u uuid; v_s int;
begin
  begin
    update public.hr_flags set enabled = false where key = 'beta_premium';
    update public.hr_hunt_config set enabled = true where id;
    foreach v_u in array array[v_a, v_b, v_c] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe Party Blocks ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-hunting-blocks §6 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      for v_s in 0 .. case v_u when v_a then 2 when v_b then 0 else 1 end loop
        if v_s > 0 then
          insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
            values (v_u, 0, 'flag', 'character_slot:' || v_s, 1, '', null, now()) on conflict do nothing;
        end if;
        v := public.hr_create_character(v_s);
        if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'VERIFY(harness): hero % of % refused: %', v_s, v_u, v; end if;
      end loop;
      update public.player_state set premium_until = null, active_kind = 'idle', active_id = null where user_id = v_u;
      insert into public.account_wallet as w (user_id, gold) values (v_u, 1000000000)
        on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
    end loop;
    v_p1 := public.hr_time_block_price('hunt', greatest(1, coalesce(public.hr_level_of(v_a, 0), 1)), 1);
    v_p2 := public.hr_time_block_price('hunt', greatest(1, coalesce(public.hr_level_of(v_a, 0), 1)), 2);
    if v_p1 is null or v_p2 is null or v_p2 <= v_p1 or public.hr_level_of(v_a, 1) is distinct from public.hr_level_of(v_a, 0) then
      raise exception 'VERIFY(harness): the probe heroes'' prices % / %', v_p1, v_p2; end if;

    -- (a) a hero alone reads its own quote; hero 1 buys its first block ALONE (1071's path), then joins hero 0's party
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_a, 'role', 'authenticated')::text, true);
    if public.hr_state_of(v_a, 2)->'time_blocks'->'hunt' is distinct from public.hr_time_quote(v_a, 2, 'hunt') then
      raise exception 'VERIFY(a): a hero alone reads % not its own quote', public.hr_state_of(v_a, 2)->'time_blocks'->'hunt'; end if;
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_time_buy('hunt', 1, v_p1, (k || '0101')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v ? 'envelopes' then raise exception 'VERIFY(a): hero 1''s own block answered %', v; end if;
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_hunt_party_invite_own(0, 1, (k || '0102')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(harness): the own invite answered %', v; end if;
    v_pid := public.hr_hunt_party_of(v_a, 0);
    if v_pid is null or public.hr_hunt_party_of(v_a, 1) is distinct from v_pid or public.hr_time_party_slots(v_a, 1) <> array[0, 1] then
      raise exception 'VERIFY(harness): heroes 0 and 1 are not seated together (%)', public.hr_time_party_slots(v_a, 1); end if;
    q := public.hr_state_of(v_a, 1)->'time_blocks'->'hunt';
    if q->>'party' is distinct from 'true' or (q->>'available')::boolean is not true or (q->>'price')::bigint <> v_p1 + v_p2
       or jsonb_array_length(q->'heroes') <> 2 or jsonb_array_length(q->'skipped') <> 0
       or (select (e->>'price')::bigint from jsonb_array_elements(q->'heroes') e where (e->>'slot')::int = 0) <> v_p1
       or (select (e->>'price')::bigint from jsonb_array_elements(q->'heroes') e where (e->>'slot')::int = 1) <> v_p2
       or (q->>'bought')::int <> 1 then
      raise exception 'VERIFY(a): the seated hero reads % (want both heroes, % + %)', q, v_p1, v_p2; end if;
    if public.hr_time_hunt_block(v_a, 0)->'price' is distinct from q->'price' then raise exception 'VERIFY(a): the two seats read two totals'; end if;

    -- (b) the press from hero 1 at the total
    v_g := public.hr_purse_of(v_a);
    v_ms0 := public.hr_stamina_of(v_a, 0, now()); v_ms1 := public.hr_stamina_of(v_a, 1, now()); v_ms2 := public.hr_stamina_of(v_a, 2, now());
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_time_buy('hunt', 1, v_p1 + v_p2 + 1, (k || '0103')::uuid);
    if v->>'error' is distinct from 'quote_changed' or public.hr_purse_of(v_a) <> v_g
       or (v->'time_blocks'->'hunt'->>'price')::bigint <> v_p1 + v_p2 then raise exception 'VERIFY(b): a total other than the quote answered %', v; end if;
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_time_buy('hunt', 1, v_p1 + v_p2, (k || '0104')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'gold')::bigint <> -(v_p1 + v_p2) or jsonb_array_length(v->'heroes') <> 2
       or v->'envelope' is null or not (v->'envelopes' ? '0') or v->'envelopes' ? '1' then
      raise exception 'VERIFY(b): the party press answered %', v; end if;
    if public.hr_purse_of(v_a) <> v_g - v_p1 - v_p2 then raise exception 'VERIFY(b): the purse moved % -> %, want -%', v_g, public.hr_purse_of(v_a), v_p1 + v_p2; end if;
    if public.hr_stamina_of(v_a, 0, now()) - v_ms0 not between 7200000 and 7260000 or public.hr_stamina_of(v_a, 1, now()) - v_ms1 not between 7200000 and 7260000
       or public.hr_stamina_of(v_a, 2, now()) - v_ms2 > 60000 then
      raise exception 'VERIFY(b): the pools moved % / % / %, want +2 h, +2 h and none', public.hr_stamina_of(v_a, 0, now()) - v_ms0,
        public.hr_stamina_of(v_a, 1, now()) - v_ms1, public.hr_stamina_of(v_a, 2, now()) - v_ms2; end if;
    if (select count(*) from public.player_ledger l where l.user_id = v_a and l.slot = 0 and l.kind = 'shop' and l.intent = 'time_buy:hunt:' || v_p1
          and l.meta->>'press' = k || '0104' and (l.meta->>'by_slot')::int = 1) <> 1
       or (select count(*) from public.player_ledger l where l.user_id = v_a and l.slot = 1 and l.kind = 'shop' and l.intent = 'time_buy:hunt:' || v_p2
          and l.meta->>'press' = k || '0104') <> 1
       or exists (select 1 from public.player_ledger l where l.user_id = v_a and l.slot = 2 and l.intent like 'time\_buy:%')
       or public.hr_time_bought(v_a, 0, 'hunt') <> 1 or public.hr_time_bought(v_a, 1, 'hunt') <> 2 then
      raise exception 'VERIFY(b): the journal reads %', (select jsonb_agg(jsonb_build_array(l.slot, l.intent, l.gold, l.meta)) from public.player_ledger l
        where l.user_id = v_a and l.intent like 'time\_buy:%'); end if;
    if not exists (select 1 from public.player_intents i where i.user_id = v_a and i.intent_id = (k || '0104')::uuid
                    and i.intent = 'time_buy:hunt:' || (v_p1 + v_p2) and i.result->>'ok' = 'true') then
      raise exception 'VERIFY(b): no receipt under the press''s key'; end if;
    v_g := public.hr_purse_of(v_a); v_rows := (select count(*) from public.player_ledger where user_id = v_a and intent like 'time\_buy:%');
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_time_buy('hunt', 1, v_p1 + v_p2, (k || '0104')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_purse_of(v_a) <> v_g
       or (select count(*) from public.player_ledger where user_id = v_a and intent like 'time\_buy:%') <> v_rows then
      raise exception 'VERIFY(b): the press''s key again answered % and moved the purse or the journal', v; end if;

    -- (c) hero 1 has its 2: skipped by name; the press from it buys the leader's second alone; then nothing is left
    q := public.hr_time_hunt_block(v_a, 1);
    if (q->>'price')::bigint <> v_p2 or jsonb_array_length(q->'heroes') <> 1 or (q->'heroes'->0->>'slot')::int <> 0
       or jsonb_array_length(q->'skipped') <> 1 or q->'skipped'->0->>'why' is distinct from 'block_limit' or (q->'skipped'->0->>'slot')::int <> 1 then
      raise exception 'VERIFY(c): with hero 1 at its cap the block reads %', q; end if;
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_time_buy('hunt', 1, v_p2, (k || '0105')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_purse_of(v_a) <> v_g - v_p2 or public.hr_time_bought(v_a, 0, 'hunt') <> 2
       or public.hr_time_bought(v_a, 1, 'hunt') <> 2 then raise exception 'VERIFY(c): the press for the leader alone answered %', v; end if;
    q := public.hr_time_hunt_block(v_a, 0);
    if (q->>'available')::boolean or q->>'why' is distinct from 'block_limit' or q->'price' <> 'null'::jsonb then
      raise exception 'VERIFY(c): with both at their cap the block reads %', q; end if;
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_time_buy('hunt', 0, v_p2, (k || '0106')::uuid);
    if v->>'error' is distinct from 'block_limit' then raise exception 'VERIFY(c): a press past both caps answered %', v; end if;

    -- (d) another account's hero seated with hero 2 (one seat each, as an accepted invite leaves them)
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts hh on hh.hunt_id = g.hunt_id order by coalesce(hh.band_min, 0), g.hunt_id limit 1;
    insert into public.hunt_parties (hunt_id, leader_user, leader_slot, max_size) values (v_hunt, v_a, 2, 4) returning id into v_pid;
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_pid, v_a, 2, 0), (v_pid, v_b, 0, 1);
    q := public.hr_time_hunt_block(v_a, 2);
    if q->>'party' is distinct from 'true' or (q->>'price')::bigint <> v_p1 or jsonb_array_length(q->'heroes') <> 1
       or jsonb_array_length(q->'skipped') <> 1 or q->'skipped'->0->>'why' is distinct from 'other_player' or q->'skipped'->0 ? 'slot'
       or public.hr_time_party_slots(v_a, 2) <> array[2] then
      raise exception 'VERIFY(d): a hero seated with another account''s reads %', q; end if;
    v_g := public.hr_purse_of(v_b); v_ms0 := public.hr_stamina_of(v_b, 0, now());
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_time_buy('hunt', 2, v_p1, (k || '0107')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v ? 'envelopes' or public.hr_purse_of(v_b) <> v_g or public.hr_stamina_of(v_b, 0, now()) - v_ms0 > 60000
       or exists (select 1 from public.player_ledger where user_id = v_b and intent like 'time\_buy:%') or public.hr_time_bought(v_a, 2, 'hunt') <> 1 then
      raise exception 'VERIFY(d): the press beside another account''s hero answered % (that hero''s purse % -> %)', v, v_g, public.hr_purse_of(v_b); end if;

    -- (e) the standing rule: two heroes of one account hunting in one party, the rule on hero 0 only, both pools an hour from empty
    perform set_config('request.jwt.claim.sub', v_c::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_c, 'role', 'authenticated')::text, true);
    insert into public.social_presence (user_id, slot, seen_at) values (v_c, 0, now()) on conflict (user_id) do update set seen_at = now();
    insert into public.character_presence (user_id, slot, seen_at) values (v_c, 0, now()), (v_c, 1, now())
      on conflict (user_id, slot) do update set seen_at = now();
    delete from public.hr_rate_counters where user_id = v_c;
    v := public.hr_hunt_party_invite_own(0, 1, (k || '0110')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(harness): the rule account''s invite answered %', v; end if;
    delete from public.hr_rate_counters where user_id = v_c;
    v := public.hr_hunt_party_start(0, v_hunt, (k || '0111')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(harness): the party start answered %', v; end if;
    if (select count(*) from public.hunt_sessions h where h.user_id = v_c and h.ended_at is null) <> 2 then
      raise exception 'VERIFY(harness): the two heroes are not both hunting'; end if;
    for v_s in 0 .. 1 loop
      select h.settled_to into v_st from public.hunt_sessions h where h.user_id = v_c and h.slot = v_s and h.ended_at is null;
      update public.player_state set stamina_ms = 3600000, stamina_at = v_st where user_id = v_c and slot = v_s;
    end loop;
    insert into public.hero_time_rules (user_id, slot, kind, up_to, max_price) values (v_c, 0, 'hunt', 1, null);
    q := public.hr_time_hunt_block(v_c, 0);
    if (q->>'available')::boolean is not true or jsonb_array_length(q->'heroes') <> 2 then raise exception 'VERIFY(e): the hunting party''s block reads %', q; end if;
    v_res := (select ceil(s.reserve_hours_pm::numeric * public.hr_wage(greatest(1, coalesce(public.hr_level_of(v_c, 0), 1))) / 1000)::bigint
                from public.hr_time_standing s where s.id);
    -- one hero's block and the reserve, not two
    update public.account_wallet set gold = (q->'heroes'->0->>'price')::bigint + v_res where user_id = v_c;
    v_g := public.hr_purse_of(v_c);
    v := public.hr_time_auto_buy(v_c, 0, 'hunt');
    if v->>'why' is distinct from 'rule_reserve' or public.hr_purse_of(v_c) <> v_g
       or exists (select 1 from public.player_ledger where user_id = v_c and intent like 'time\_buy:%') then
      raise exception 'VERIFY(e): a purse for one hero''s block answered % and moved %', v, v_g - public.hr_purse_of(v_c); end if;
    update public.account_wallet set gold = 1000000000 where user_id = v_c;
    v := public.hr_time_auto_buy(v_c, 0, 'hunt');
    if coalesce(v->>'ok', '') <> 'true' or (v->>'heroes')::int <> 2 or public.hr_purse_of(v_c) <> 1000000000 - (q->>'price')::bigint
       or (select count(*) from public.player_ledger l where l.user_id = v_c and l.kind = 'shop' and l.intent like 'time\_buy:hunt:%'
             and l.meta->>'auto' = 'true' and (l.meta->>'by_slot')::int = 0) <> 2
       or not exists (select 1 from public.player_intents i where i.user_id = v_c and i.slot = 1
                       and i.intent_id = md5('time_auto:' || v_c::text || ':1:hunt:' || ((now() at time zone 'utc')::date)::text || ':1')::uuid) then
      raise exception 'VERIFY(e): the due rule answered % (purse %)', v, public.hr_purse_of(v_c); end if;
    for v_s in 0 .. 1 loop
      if (select ps.stamina_ms from public.player_state ps where ps.user_id = v_c and ps.slot = v_s) <> 3600000 + 7200000 then
        raise exception 'VERIFY(e): hero % holds % ms, want 3 h', v_s, (select ps.stamina_ms from public.player_state ps where ps.user_id = v_c and ps.slot = v_s); end if;
    end loop;
    v := public.hr_time_auto_buy(v_c, 0, 'hunt');
    if v->>'why' is distinct from 'rule_limit' then raise exception 'VERIFY(e): the next attempt answered %', v; end if;
    v := public.hr_time_auto_buy(v_c, 1, 'hunt');
    if v->>'why' is distinct from 'no_rule' then raise exception 'VERIFY(e): the hero with no rule answered %', v; end if;
    raise exception using errcode = 'HR890', message = 'party-hunting-blocks §6 complete - rolling back';
  exception when sqlstate 'HR890' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from public.player_state where user_id in (v_a, v_b, v_c)) then raise exception 'VERIFY(f): §6 LEAKED a probe row'; end if;
  -- (f) the surface
  foreach v_sig in array array['public.hr_time_party_slots(uuid,integer)', 'public.hr_time_hunt_block(uuid,integer)',
                               'public.hr_time_block_heroes(uuid,integer,jsonb)',
                               'public.hr_time_party_buy(uuid,integer,bigint,uuid,text)', 'public.hr_time_auto_party(uuid,integer)',
                               'public.hr_time_blocks_view(uuid,integer)', 'public.hr_time_auto_buy(uuid,integer,text)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception 'VERIFY(f): % reaches %', v_role, v_sig; end if;
    end loop;
  end loop;
  if has_function_privilege('anon', 'public.hr_time_buy(text,integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_time_buy(text,integer,bigint,uuid)', 'execute') then
    raise exception 'VERIFY(f): hr_time_buy is not exactly the signed-in client''s'; end if;
  if not exists (select 1 from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_time_buy'
                  and identity_args = 'p_kind text, p_slot integer, p_price bigint, p_idem uuid') then
    raise exception 'VERIFY(f): the client baseline does not name hr_time_buy'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'party-hunting-blocks: a hunting block is the party''s (every hero of the account seated there that can take one, each at its own price and cap, another account''s hero named and untouched), the standing rule buys it together or not at all; all green';
end $chk$;
