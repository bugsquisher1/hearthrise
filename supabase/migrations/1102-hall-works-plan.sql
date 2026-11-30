-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1102-hall-works-plan.sql — THE HALL'S WORKS PLAN: "SAVE FOR THE NEXT WORK", OFFERED ONCE, BOUGHT BY THE SERVER
--   (lane/sw4-works-plan, backend-architect, 2026-11-30; docs/design/redesign/12-targets.md sections 9.3 and 9.5, 11-build-audit.md SW-3
--   server half; .claude/coordination/HANDOFFS.md 2026-11-30 sw3).
--
-- STATUS: supabase/migration-notes/1102-hall-works-plan.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1099-hall-work-buy.sql (hr_hall_work_buy, hr_hall_work_quote,
--   hr_hall_missing, account_hall_works, PINNED in §0), 1071-work-blocks.sql (hr_time_offer_of and the three-argument
--   hr_time_offer_answer, PINNED) and 1072-work-blocks-catalogue.generated.sql (hr_time_standing: the reserve and the offer's days).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check.
-- EDGE: none. CLIENT: src/session/time-intents.js answerTimeOffer names the card's kind (p_kind) and src/shell/time-offer-card.js passes
--   the kind it shows. The SAME release, client with server: the verb keeps its name, and p_kind null names the block rule's card
--   (1071's), but a call that omits p_kind finds no verb (nothing of either is live; production is on v0.2.143).
-- ON THE PRE-EA SECURITY LIST (S-43, docs/design/redesign/13-security-list.md): MONEY, a standing rule that spends the account purse.
--
-- ── THE DESIGN (12-targets 9.5, ruled; the card pattern of 9.3) ──────────────────────────────────────────────────────────────
--   "You pick 'Save for the next work' once, and the plan buys each work when the purse can spare it, keeping its reserve." The card is
--   offered ONCE, when the hall holds every deed and rung and the purse first holds 3 days of the company's pay (the block rule's
--   offer_days), and only after the block rule's card has been answered (one card at a time). [Save for the next work] is the account's
--   standing works rule; [Not now] leaves it off. Either way the card never comes back. The plan then buys the next work while the purse
--   keeps the plan's reserve after the price: hr_time_standing.reserve_hours_pm (20 h) of the wage at the company's top hero's Level,
--   the Level the work itself is priced at (sinks/ledger.mjs: `purse - price >= reserveH x wage(top)`). It buys with the browser closed.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- §1 hr_hall_work_take(p_user, p_slot, p_work, p_price, p_idem, p_floor, p_auto) -> jsonb   NEW, INTERNAL: THE ONE PURCHASE of a work,
--    the press's and the plan's (pricing and journal stay one path). The CALLER holds the hero's lock (p_slot) and the account sink key
--    and has read its key. Under them: the quote (hr_hall_work_quote), the order, the price compared when one is sent, the key claimed,
--    hr_purse_move(-price, p_floor) (the purse keeps p_floor: 0 for a press, the reserve for the plan), the work row, ONE player_ledger row
--    (shop, hall_work:<n>:<price>, gold_kind house, the purse after; meta.auto and the reserve kept when the plan bought), the hero's version.
--    Answers { ok, work, gold, level, purse } or { ok:false, error, detail?, quoted? } (quoted: a refusal a reload answers differently).
-- §2 hr_hall_work_buy(p_slot, p_work, p_price, p_idem) RESTATED, same signature, same refusals, same answers: the key, the gate and the
--    locks as 1099 took them, then hr_hall_work_take with p_floor 0.
-- §3 hr_time_offer_of(user) RESTATED: the block rule's offer exactly as 1071 (while unanswered); once it is answered, kind `works`,
--    choices [1], while the account has not answered the works card, a work is left to build and the hall is whole
--    (hr_hall_missing = 0); either only while the purse holds the threshold. { kind, choices, threshold, purse } or null.
-- §4 hr_time_offer_answer(p_slot, p_up_to, p_idem, p_kind text) REPLACES the three-argument verb (dropped here; 1071's, never
--    applied): p_kind names the card (null: the block rule's, hr_time_standing.offer_kind; `works`: the hall's works). A press always
--    answers the card it names, so a stale tab's block-rule press can never answer the works card. The block rule's answer is 1071's,
--    unchanged. The works answer: refused `offer_closed` while the block rule's card is unanswered (one card at a time) or the works are
--    not open (the hall not whole, every work built), `offer_answered` on a second answer, `bad_intent` past its one choice; it writes
--    account_time_offers (user, `works`, 1 | 0) — THAT ROW IS THE ACCOUNT'S STANDING WORKS RULE (up_to 1: on) — and one ledger row
--    (shop, time_offer:works:1|off, gold 0). Answers { ok, kind, up_to, heroes } with time_blocks and the envelope (rule 11).
-- §5 THE PLAN BUYS. hr_hall_works_auto_buy(user) -> jsonb, INTERNAL: one attempt for one account: the rule on, the quote available, the
--    purse keeping the reserve after the price (read without a lock), then the account's first hero's key, row and open hunt, the account
--    sink key and the purse row, each by try-lock / SKIP LOCKED (it never waits), the same reads again under them, then
--    hr_hall_work_take(p_floor = the reserve, p_auto) under the key md5(hall_work_auto, account, work), so no work is ever bought twice.
--    The purchase is filed on the account's lowest hero. A GM-walled account is never bought for (its press is walled).
--    hr_hall_works_sweep(p_limit, p_user default null) -> { seen, bought, busy, errors }, cron 'hr-hall-works' every 10 minutes: each
--    account whose rule is on and whose purse holds the next work over its reserve (one set-based read) gets one attempt, in its own
--    subtransaction. p_user scopes it to one account (the self-check and the tests).
-- ERRORS (new words): bad_kind on the answer (a card that is not offered on this server). The answer's existing words: not_signed_in,
--   bad_slot, bad_idem, bad_intent, rate_limited, no_character, offer_closed, offer_answered, intent_mismatch. The sweep's words (its answer
--   and hr_rejections 'hall_works_auto'): no_rule, rule_reserve, busy, walled, replayed, and the quote's why.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────────────────────────────────────────────────────
--   Lock order, every writer of the works: hero -> account sink key (hr:sink:<uid>) -> purse row. The press waits for them (1099); THE
--   SWEEP NEVER WAITS (1071's rule): it reads first and only for a due account takes the same three by pg_try_advisory_xact_lock and
--   FOR UPDATE SKIP LOCKED, answering `busy` and retrying next run when a settle, a party settle or a press holds any of them, so it can
--   never be part of a deadlock. Its keys are the press's own (§7 asserts hr_hunt_lock's and hr_sink_lock's key expressions). The quote,
--   the rule and the reserve are read again under the locks; the reserve is ALSO the floor of the purse move, so a purse that fell between
--   the read and the debit refuses inside the purse's row lock. The sweep's key md5(hall_work_auto, account, work) makes a second sweep's
--   claim for one work `intent_in_flight` (answered `replayed`), and account_hall_works' pk (user, ordinal) holds the rest.
--   The works answer takes every hero of the account in slot order (1071's order), then the sink key, then reads its key again.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────────────────────────────────────────────────────
--   No new client verb. hr_time_offer_answer gains p_kind (a closed set: the block rule's kind or `works`) and a SETTING: the account
--   authorises the server to spend its OWN purse on its OWN hall's next work, gold out only, nothing crossing to another player, only at
--   the press's own price, order, hall and day cap (5 a UTC day, 1099), and never under the reserve. It is never on by default; only the
--   signed-in account's own answer turns it on. Three new internals, owner-only. A forged p_kind is bad_kind; a works answer before its
--   card stands is offer_closed. KNOWN: the rule cannot be turned off after "Save" (no setting verb yet; the reserve bounds it); handed off.
--
-- ── COST (rows and bytes at 100x players: 10,000 accounts) ────────────────────────────────────────────────────────────────────
--   One account_time_offers row and one ledger row an account ever for the answer. A plan's buy is the press's rows: one work row, one
--   ledger row, one intent row (a work every few weeks an account). The sweep, every 10 minutes: ONE read over the accounts whose rule is
--   on (at most 10,000 small rows, each its top Level over <= 4 heroes, its works count on the pk and its wallet row), then one attempt per
--   account that can afford its next work (a handful a run). No per-run journal row; a refusal it keeps meeting is one aggregated
--   hr_rejections row a code a day. The offer: every envelope (hr_time_blocks_view) reads the account's two answers in ONE statement and
--   stops there once both are answered; before that it reads the pay and the purse as 1071 did, and only an account with a full purse and
--   the block card answered reads its works count and the hall (hr_hall_missing).
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
--   Unschedule 'hr-hall-works'; drop hr_hall_works_sweep, hr_hall_works_auto_buy; restate hr_hall_work_buy from 1099 and hr_time_offer_of
--   from 1071 (their images are §0's pins); drop the four-argument hr_time_offer_answer and restate 1071's three-argument one with its
--   baseline row; drop hr_hall_work_take. account_time_offers rows of kind `works` stay (an answer is history). Works bought stay bought.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text; v_src text;
begin
  if to_regprocedure('public.hr_hall_work_buy(integer,integer,bigint,uuid)') is null or to_regprocedure('public.hr_hall_work_quote(uuid)') is null
     or to_regprocedure('public.hr_hall_missing(uuid)') is null or to_regclass('public.account_hall_works') is null
     or to_regprocedure('public.hr_hall_work_price(integer,integer)') is null or to_regclass('public.hr_hall_works') is null then
    raise exception 'PRECONDITION: apply 1099-hall-work-buy.sql first (the works, the quote, the press)'; end if;
  if to_regprocedure('public.hr_time_offer_of(uuid)') is null or to_regclass('public.account_time_offers') is null
     or to_regclass('public.hr_time_standing') is null or to_regprocedure('public.hr_time_rule_write(uuid,integer,text,integer,bigint,text)') is null
     or to_regprocedure('public.hr_time_blocks_view(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1071-work-blocks.sql and 1072-work-blocks-catalogue.generated.sql first (the offer and its standing row)'; end if;
  if to_regprocedure('public.hr_wage(integer)') is null or to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null
     or to_regprocedure('public.hr_purse_of(uuid)') is null or to_regprocedure('public.hr_sink_lock(uuid)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_record_rejection(uuid,integer,text,text,jsonb,bigint)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null
     or to_regprocedure('public.hr_faction_top_level(uuid)') is null or to_regprocedure('public.hr_hunt_limit(text)') is null
     or to_regprocedure('public.hr_level_of(uuid,integer)') is null or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a helper this file calls is absent'; end if;
  if to_regclass('public.hr_gm_accounts') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or to_regclass('public.player_intents') is null or to_regclass('public.player_ledger') is null or to_regclass('public.account_wallet') is null then
    raise exception 'PRECONDITION: a table this file reads or writes is absent'; end if;
  -- THE PINS: each body this file restates is the image its file wrote, or this file's own (a second apply)
  select md5(replace(prosrc, chr(13), '')), prosrc into v_md5, v_src from pg_proc where oid = 'public.hr_hall_work_buy(integer,integer,bigint,uuid)'::regprocedure;
  if v_md5 <> '60e628270b3bd167023e50dd7770b1fb' and strpos(v_src, 'HALL-WORKS-PLAN (1102-hall-works-plan.sql') = 0 then
    raise exception 'PIN: hr_hall_work_buy is neither 1099''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')), prosrc into v_md5, v_src from pg_proc where oid = 'public.hr_time_offer_of(uuid)'::regprocedure;
  if v_md5 <> 'f07eb2c0d40922860f79ed417d1a8c5d' and strpos(v_src, 'HALL-WORKS-PLAN (1102-hall-works-plan.sql') = 0 then
    raise exception 'PIN: hr_time_offer_of is neither 1071''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
  if to_regprocedure('public.hr_time_offer_answer(integer,integer,uuid)') is not null then
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = 'public.hr_time_offer_answer(integer,integer,uuid)'::regprocedure;
    if v_md5 <> '79035cbe643dce67d13a93a0b2358b4b' then
      raise exception 'PIN: the three-argument hr_time_offer_answer is not 1071''s image (md5 %): another file moved it; re-derive', v_md5; end if;
  end if;
  -- THE LOCK KEYS the sweep's try-locks spell (§5): the hero's (hr_hunt_lock) and the account sink's (hr_sink_lock)
  if strpos((select prosrc from pg_proc where oid = 'public.hr_hunt_lock(uuid,integer)'::regprocedure), 'hashtextextended(p_user::text || '':'' || p_slot::text, 0)') = 0
     or strpos((select prosrc from pg_proc where oid = 'public.hr_sink_lock(uuid)'::regprocedure), 'hashtextextended(''hr:sink:'' || p_user::text, 0)') = 0 then
    raise exception 'PIN: hr_hunt_lock or hr_sink_lock no longer takes the key the sweep''s try-locks take; re-derive §5'; end if;
end $mig$;

-- ── §1 THE ONE PURCHASE ──────────────────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_hall_work_take(p_user uuid, p_slot int, p_work int, p_price bigint, p_idem uuid, p_floor bigint, p_auto boolean)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_q jsonb; v_price bigint; v_level int; v_purse bigint; v_keep bigint := greatest(0, coalesce(p_floor, 0)); v_verb text;
begin
  -- HALL-WORKS-PLAN (1102-hall-works-plan.sql): THE ONE PURCHASE of a work, the press's (hr_hall_work_buy) and the plan's
  -- (hr_hall_works_auto_buy). The CALLER holds the hero's lock (p_slot) and the account sink key and has read its key; the purse's row
  -- lock is taken here, last. The quote is the server's, read under those locks; p_price, when sent, is only compared with it. The purse
  -- keeps p_floor after the debit. A refusal claims nothing and moves nothing. `quoted`: a refusal a reload would answer differently.
  v_q := public.hr_hall_work_quote(p_user);
  if v_q is null then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not (v_q->>'available')::boolean then return jsonb_build_object('ok', false, 'error', v_q->>'why', 'quoted', true); end if;
  if (v_q #>> '{next,work}')::int is distinct from p_work then
    return jsonb_build_object('ok', false, 'error', 'work_out_of_order', 'quoted', true,
                              'detail', jsonb_build_object('next', v_q #> '{next,work}', 'sent', p_work)); end if;
  v_price := (v_q #>> '{next,price}')::bigint;
  v_level := (v_q->>'level')::int;
  if v_price is null or v_price < 1 then return jsonb_build_object('ok', false, 'error', 'catalogue_missing'); end if;
  if p_price is not null and v_price <> p_price then
    return jsonb_build_object('ok', false, 'error', 'quote_changed', 'quoted', true, 'detail', jsonb_build_object('price', v_price, 'sent', p_price)); end if;
  -- THE KEY names the work and the price (the press's verb), so a key can never buy a second work or a price nobody quoted.
  v_verb := 'hall_work:' || p_work || ':' || v_price;
  -- THE CLAIM, in this transaction, before the purse moves.
  insert into public.player_intents (user_id, intent_id, slot, intent, result)
  values (p_user, p_idem, p_slot, v_verb, jsonb_build_object('ok', true))
  on conflict (user_id, intent_id) do nothing;
  if not found then return jsonb_build_object('ok', false, 'error', 'intent_in_flight'); end if;
  -- THE PURSE, LAST: its row lock held to commit; the debit lands only when the purse keeps the floor (never below 0).
  v_purse := public.hr_purse_move(p_user, -v_price, v_keep);
  if v_purse is null then
    delete from public.player_intents where user_id = p_user and intent_id = p_idem;
    return jsonb_build_object('ok', false, 'error', 'insufficient_gold', 'quoted', true,
                              'detail', jsonb_build_object('price', v_price, 'purse', public.hr_purse_of(p_user), 'keep', v_keep));
  end if;
  insert into public.account_hall_works (user_id, ordinal, price, level, slot) values (p_user, p_work, v_price, v_level, p_slot);
  -- THE JOURNAL: one row, the value that moved, the purse after it (the account's gold chain), filed as the house's.
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)
  values (p_user, p_slot, 'shop', v_verb, -v_price, 0, 0, 0, v_purse, 'house',
          jsonb_build_object('reason', 'hall_work', 'work', p_work, 'level', v_level, 'hours_pm', (v_q #>> '{next,hours_pm}')::bigint)
          || case when coalesce(p_auto, false) then jsonb_build_object('auto', true, 'keep', v_keep) else '{}'::jsonb end);
  update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_slot;
  return jsonb_build_object('ok', true, 'work', p_work, 'gold', v_price, 'level', v_level, 'purse', v_purse);
end $fn$;

-- ── §2 THE PRESS, THROUGH THE ONE PURCHASE ────────────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_hall_work_buy(p_slot int, p_work int, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb  constant text := 'hall_work_buy';
  v_uid   uuid := auth.uid();
  v_verb  text;
  v_r     jsonb;
  v_t     jsonb;
begin
  -- HALL-WORK-BUY (1099-hall-work-buy.sql), restated by HALL-WORKS-PLAN (1102-hall-works-plan.sql): one press, one work, the next in
  -- order, at the server's quote, from the account purse. The key, the gate and the locks are the press's; the purchase is
  -- hr_hall_work_take, the plan's own path.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_work is null or p_work < 0 or p_work > 9999 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_work')); end if;
  -- a safe integer: the number the client shows and the server's bigint agree to the gold
  if p_price is null or p_price < 1 or p_price > 9007199254740991 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  -- THE KEY names the work and the price, so a key can never buy a second work or a price the player was not shown.
  v_verb := 'hall_work:' || p_work || ':' || p_price;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE LOCKS: the hero, then the account's sink key (every account sink verb's; the purse comes last, in hr_hall_work_take).
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_sink_lock(v_uid);
  -- A SECOND PRESS OF ONE KEY that waited on those locks answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  -- THE PURCHASE, under the locks: the quote, the claim, the purse (never below 0), the work, the journal, the version.
  v_t := public.hr_hall_work_take(v_uid, p_slot, p_work, p_price, p_idem, 0, false);
  if coalesce(v_t->>'ok', 'false') <> 'true' then
    -- a refusal a reload would answer differently (the quote, the order, the hall, the day, the purse) carries the envelope
    return public.hr_note_rejection(c_verb, p_slot, case when coalesce((v_t->>'quoted')::boolean, false)
                                                         then public.hr_state_of(v_uid, p_slot) || (v_t - 'quoted') else v_t - 'quoted' end);
  end if;
  -- rule 11 (CLAUDE.md §6): the hero as the purchase left it, and what the server charged.
  return public.hr_state_of(v_uid, p_slot)
         || jsonb_build_object('charged', jsonb_build_object('work', p_work, 'gold', (v_t->>'gold')::bigint, 'level', (v_t->>'level')::int));
end $fn$;

-- ── §3 THE OFFER: ONE CARD AT A TIME ─────────────────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_time_offer_of(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare s public.hr_time_standing%rowtype; v_pay numeric; v_need bigint; v_purse bigint; v_block boolean; v_works boolean;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql; 12-targets 9.3) and HALL-WORKS-PLAN (1102-hall-works-plan.sql; 9.5): THE ONE OFFER the coach card
  -- reads. First the block rule's (hr_time_standing.offer_kind) while the account has not answered it; once it is answered, the hall's
  -- works (`works`, one choice: "Save for the next work") while unanswered, a work is left to build and the hall is whole. Either shows
  -- only while the purse holds offer_days of the company's pay: offer_days x the free hunting day (hr_hunt_limit stamina_free_min) x
  -- the sum of wage(Level) over the account's heroes. Null otherwise (and before 1072 writes the rule's row).
  select * into s from public.hr_time_standing where id;
  if not found then return null; end if;
  -- the account's two answers in one read: an account that answered both (the common case) stops here
  select coalesce(bool_or(o.kind = s.offer_kind), false), coalesce(bool_or(o.kind = 'works'), false) into v_block, v_works
    from public.account_time_offers o where o.user_id = p_user and o.kind in (s.offer_kind, 'works');
  if v_block and v_works then return null; end if;
  select sum(public.hr_wage(greatest(1, coalesce(public.hr_level_of(ps.user_id, ps.slot), 1)))) into v_pay
    from public.player_state ps where ps.user_id = p_user;
  if v_pay is null then return null; end if;
  v_need := ceil(v_pay * coalesce(public.hr_hunt_limit('stamina_free_min'), 600) / 60 * s.offer_days_pm / 1000)::bigint;
  -- the purse read here, as hr_purse_of reads it: this body runs in every envelope (hr_time_blocks_view), and a SECURITY DEFINER SQL
  -- function with a SET clause is re-planned per call on PostgreSQL 17 (tests/settle-budget.mjs SB-3); a plpgsql statement is planned once
  v_purse := coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0)::bigint;
  if v_purse < v_need then return null; end if;
  if not v_block then
    return jsonb_build_object('kind', s.offer_kind, 'choices', to_jsonb(s.offer_choices), 'threshold', v_need, 'purse', v_purse);
  end if;
  -- THE WORKS CARD: a work still to build (the catalogue's count), then the hall whole (hr_hall_missing, the dearer read, last)
  if (select count(*) from public.account_hall_works w where w.user_id = p_user) >= (select count(*) from public.hr_hall_works) then return null; end if;
  if public.hr_hall_missing(p_user) > 0 then return null; end if;
  return jsonb_build_object('kind', 'works', 'choices', jsonb_build_array(1), 'threshold', v_need, 'purse', v_purse);
end $fn$;

-- ── §4 THE ANSWER NAMES ITS CARD ──────────────────────────────────────────────────────────────────────────────────────────────
-- The three-argument verb (1071, staged with this release, never applied) answered the only card there was. With two cards a press must
-- name the one it answers, or a stale tab's block-rule press would answer the works card that replaced it.
drop function if exists public.hr_time_offer_answer(integer, integer, uuid);
delete from public.hr_client_rpc_baseline
 where proname = 'hr_time_offer_answer' and grantee = 'authenticated' and identity_args = 'p_slot integer, p_up_to integer, p_idem uuid';

-- p_kind has NO default on purpose: a retried 1071 recreates its three-argument verb before this file drops it again, and a default here
-- would make 1071's own three-argument call ambiguous between the two. The client always sends the key (null names the block card).
create or replace function public.hr_time_offer_answer(p_slot integer, p_up_to integer, p_idem uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; s public.hr_time_standing%rowtype; h record; v_n int := 0;
  v_kind text; v_choices int[];
begin
  -- WORK-BLOCKS (1071-work-blocks.sql) and HALL-WORKS-PLAN (1102-hall-works-plan.sql): THE ACCOUNT'S ONE ANSWER to the card p_kind names
  -- (null: the block rule's, 1071's card). The block rule's: [Up to 1 a day] [Up to 2 a day] set the offer kind's rule on every hero of
  -- the account; [Not now] (null or 0) sets nothing. The hall's works (`works`): [Save for the next work] (1) turns on the account's
  -- standing works rule, which is this answer's own row; [Not now] (0) leaves it off. Either way that card is never shown again.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  select * into s from public.hr_time_standing where id;
  if not found then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_closed')); end if;
  v_kind := coalesce(p_kind, s.offer_kind);
  v_choices := case when v_kind = s.offer_kind then s.offer_choices when v_kind = 'works' then array[1] end;
  if v_choices is null then return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_kind')); end if;
  if coalesce(p_up_to, 0) <> 0 and not (p_up_to = any (v_choices)) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent', 'choices', to_jsonb(v_choices))); end if;
  v_verb := 'time_offer:' || v_kind || ':' || coalesce(nullif(p_up_to, 0)::text, 'off');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- EVERY HERO'S LOCK, IN SLOT ORDER (the order every multi-hero locker takes); the works rule also the account sink key the plan's
  -- purchase reads it under; then the key read again under them
  for h in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
    perform public.hr_hunt_lock(v_uid, h.slot);
  end loop;
  if v_kind = 'works' then perform public.hr_sink_lock(v_uid); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = v_kind) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_answered')); end if;
  -- THE WORKS CARD STANDS only after the block rule's card is answered (one card at a time), with a work left and the hall whole
  if v_kind = 'works' and (not exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = s.offer_kind)
                           or (select count(*) from public.account_hall_works w where w.user_id = v_uid) >= (select count(*) from public.hr_hall_works)
                           or public.hr_hall_missing(v_uid) > 0) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_closed')); end if;
  insert into public.account_time_offers (user_id, kind, up_to) values (v_uid, v_kind, coalesce(p_up_to, 0));
  if v_kind = s.offer_kind and coalesce(p_up_to, 0) <> 0 then
    for h in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
      perform public.hr_time_rule_write(v_uid, h.slot, s.offer_kind, p_up_to, null, 'offer');
      v_n := v_n + 1;
    end loop;
  else
    -- Not now, or the works rule (the answer's row above IS it): journalled on the hero that saw the card (gold 0), so "why was I never
    -- asked again" and "who turned the plan on" read in the ledger
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
      values (v_uid, p_slot, 'shop', v_verb, 0, jsonb_build_object('reason', 'time_offer', 'kind', v_kind, 'up_to', coalesce(p_up_to, 0)));
  end if;
  v_r := jsonb_build_object('ok', true, 'kind', v_kind, 'up_to', coalesce(p_up_to, 0), 'heroes', v_n);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('time_blocks', public.hr_time_blocks_view(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §5 THE PLAN BUYS: ONE ATTEMPT, AND THE SWEEP ─────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_hall_works_auto_buy(p_user uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_res_pm int; v_slot int; v_q jsonb; v_work int; v_price bigint; v_lv int; v_keep bigint; v_n int; v_t jsonb;
begin
  -- HALL-WORKS-PLAN (1102-hall-works-plan.sql): ONE ATTEMPT OF ONE ACCOUNT'S WORKS RULE (header §5). Read first without a lock; only a
  -- due account is locked, by try-lock and SKIP LOCKED (never waited on), read again under the locks, and bought through the press's
  -- own purchase with the reserve as the purse's floor. Filed on the account's lowest hero.
  if exists (select 1 from public.hr_gm_accounts g where g.user_id = p_user) then return jsonb_build_object('ok', false, 'why', 'walled'); end if;
  select s.reserve_hours_pm into v_res_pm from public.hr_time_standing s where s.id;
  if v_res_pm is null then return jsonb_build_object('ok', false, 'why', 'catalogue_missing'); end if;
  select min(ps.slot) into v_slot from public.player_state ps where ps.user_id = p_user;
  if v_slot is null then return jsonb_build_object('ok', false, 'why', 'no_character'); end if;
  for v_n in 1 .. 2 loop
    -- (1) DUE? the rule on, the next work for sale, the purse keeping the reserve after its price (pass 2: the same, under the locks)
    if not exists (select 1 from public.account_time_offers o where o.user_id = p_user and o.kind = 'works' and o.up_to >= 1) then
      return jsonb_build_object('ok', false, 'why', 'no_rule', 'slot', v_slot); end if;
    v_q := public.hr_hall_work_quote(p_user);
    if v_q is null then return jsonb_build_object('ok', false, 'why', 'no_character', 'slot', v_slot); end if;
    if not (v_q->>'available')::boolean then return jsonb_build_object('ok', false, 'why', v_q->>'why', 'slot', v_slot); end if;
    v_work := (v_q #>> '{next,work}')::int;
    v_price := (v_q #>> '{next,price}')::bigint;
    v_lv := greatest(1, coalesce((v_q->>'level')::int, 1));
    if v_price is null or v_price < 1 then return jsonb_build_object('ok', false, 'why', 'catalogue_missing', 'slot', v_slot); end if;
    -- THE RESERVE: the plan's hours of wage at the top hero's Level, the Level the work is priced at
    v_keep := ceil(v_res_pm::numeric * public.hr_wage(v_lv) / 1000)::bigint;
    if public.hr_purse_of(p_user) - v_price < v_keep then
      return jsonb_build_object('ok', false, 'why', 'rule_reserve', 'slot', v_slot, 'price', v_price, 'reserve', v_keep); end if;
    exit when v_n = 2;
    -- (2) DUE: the hero's key, row and open hunt, the account sink key, the purse row; never waited on (header CONCURRENCY)
    if not pg_try_advisory_xact_lock(hashtextextended(p_user::text || ':' || v_slot::text, 0)) then
      return jsonb_build_object('ok', false, 'why', 'busy', 'slot', v_slot); end if;
    perform 1 from public.player_state where user_id = p_user and slot = v_slot for update skip locked;
    if not found then return jsonb_build_object('ok', false, 'why', 'busy', 'slot', v_slot); end if;
    if exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = v_slot and h.ended_at is null) then
      perform 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = v_slot and h.ended_at is null for update skip locked;
      if not found then return jsonb_build_object('ok', false, 'why', 'busy', 'slot', v_slot); end if;
    end if;
    if not pg_try_advisory_xact_lock(hashtextextended('hr:sink:' || p_user::text, 0)) then
      return jsonb_build_object('ok', false, 'why', 'busy', 'slot', v_slot); end if;
    perform 1 from public.account_wallet w where w.user_id = p_user for update skip locked;
    if not found then return jsonb_build_object('ok', false, 'why', 'busy', 'slot', v_slot); end if;
  end loop;
  -- (3) THE PRESS'S OWN PURCHASE, under a key no second sweep can reuse for another work (the account, the work)
  v_t := public.hr_hall_work_take(p_user, v_slot, v_work, v_price, md5('hall_work_auto:' || p_user::text || ':' || v_work::text)::uuid, v_keep, true);
  if coalesce(v_t->>'ok', 'false') <> 'true' then
    return jsonb_build_object('ok', false, 'slot', v_slot,
                              'why', case v_t->>'error' when 'insufficient_gold' then 'rule_reserve' when 'intent_in_flight' then 'replayed'
                                                        else coalesce(v_t->>'error', 'refused') end);
  end if;
  return jsonb_build_object('ok', true, 'slot', v_slot, 'work', v_work, 'price', (v_t->>'gold')::bigint, 'level', (v_t->>'level')::int, 'reserve', v_keep);
end $fn$;

create or replace function public.hr_hall_works_sweep(p_limit integer default 500, p_user uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c record; v jsonb; v_seen int := 0; v_bought int := 0; v_busy int := 0; v_err int := 0; v_msg text; v_res_pm int; v_count int;
begin
  -- HALL-WORKS-PLAN (1102-hall-works-plan.sql): THE WORKS RULE, EVERY 10 MINUTES (cron 'hr-hall-works'), the browser open or closed. One
  -- set-based read finds every account whose rule is on, a work is left and its purse holds the next work's price over the reserve (the
  -- prices the attempt reads again, under its locks); each gets one attempt in its own subtransaction (one fault never stops the rest).
  -- Past p_limit the order is a fresh permutation each run. p_user scopes the sweep to one account.
  select s.reserve_hours_pm into v_res_pm from public.hr_time_standing s where s.id;
  select count(*)::int into v_count from public.hr_hall_works;
  if v_res_pm is null or v_count = 0 then return jsonb_build_object('seen', 0, 'bought', 0, 'busy', 0, 'errors', 0); end if;
  for c in
    with r as (
      select o.user_id, public.hr_faction_top_level(o.user_id) as lv,
             (select count(*)::int from public.account_hall_works w where w.user_id = o.user_id) as owned
        from public.account_time_offers o
       where o.kind = 'works' and o.up_to >= 1 and (p_user is null or o.user_id = p_user)
         and not exists (select 1 from public.hr_gm_accounts g where g.user_id = o.user_id))
    select r.user_id from r join public.account_wallet w on w.user_id = r.user_id
     where r.owned < v_count
       and w.gold >= public.hr_hall_work_price(r.owned, r.lv) + ceil(v_res_pm::numeric * public.hr_wage(r.lv) / 1000)::bigint
     order by md5(r.user_id::text || ':' || date_trunc('minute', now())::text)
     limit greatest(1, least(coalesce(p_limit, 500), 5000))
  loop
    v_seen := v_seen + 1;
    begin
      v := public.hr_hall_works_auto_buy(c.user_id);
      if coalesce(v->>'ok', '') = 'true' then v_bought := v_bought + 1;
      elsif v->>'why' = 'busy' then v_busy := v_busy + 1;
      elsif coalesce(v->>'why', '') not in ('no_rule', 'rule_reserve', 'works_complete', 'hall_incomplete', 'work_daily_cap', 'replayed', 'walled', 'no_character') then
        perform public.hr_record_rejection(c.user_id, coalesce((v->>'slot')::int, 0), 'hall_works_auto', coalesce(v->>'why', 'refused'), v, 1);
      end if;
    exception when others then
      get stacked diagnostics v_msg = message_text;
      v_err := v_err + 1;
      perform public.hr_record_rejection(c.user_id, 0, 'hall_works_auto', 'sweep_fault', jsonb_build_object('error', left(v_msg, 200)), 1);
    end;
  end loop;
  return jsonb_build_object('seen', v_seen, 'bought', v_bought, 'busy', v_busy, 'errors', v_err);
end $fn$;

-- ── §6 GRANTS (revoke before grant), THE BASELINE, THE CRON, THE ANSWER'S TABLE ───────────────────────────────────────────────
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_hall_work_take(uuid,integer,integer,bigint,uuid,bigint,boolean)', 'public.hr_hall_works_auto_buy(uuid)',
                               'public.hr_hall_works_sweep(integer,uuid)', 'public.hr_time_offer_of(uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  foreach v_sig in array array['public.hr_hall_work_buy(integer,integer,bigint,uuid)', 'public.hr_time_offer_answer(integer,integer,uuid,text)'] loop
    execute format('revoke all on function %s from public, anon, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
    execute format('grant execute on function %s to authenticated', v_sig);
  end loop;
end $mig$;
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_time_offer_answer', 'p_slot integer, p_up_to integer, p_idem uuid, p_kind text', 'authenticated',
   'added 1071-work-blocks.sql (lane B1), its card named by p_kind 1102-hall-works-plan.sql (lane/sw4-works-plan): a SETTING - the account''s one answer to an offer card: the block rule''s (12-targets 9.3, a choice sets every hero''s rule) or the hall''s works (9.5, Save turns on the account''s works rule, which the plan''s sweep buys by); Not now sets none; offer_answered on a second; pre-EA Security list S-23 and S-43')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;
comment on table public.account_time_offers is
  '1071-work-blocks.sql: the account''s one answer to each offer card (12-targets 9.3), up_to 0 = Not now. For kind `works` '
  '(1102-hall-works-plan.sql, 9.5) the row IS the account''s standing works rule: up_to 1 saves for the next work (hr_hall_works_sweep '
  'buys it over the reserve). Written only by hr_time_offer_answer.';
do $mig$ begin perform public.hr_cron_ensure('hr-hall-works', '4-54/10 * * * *', 'select public.hr_hall_works_sweep(500)'); end $mig$;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ───────────────────────────────────────────────
-- (a) THE SURFACE: the four-argument answer is exactly the signed-in client's, SECURITY DEFINER with a pinned search_path, on the
--     baseline with its exact identity, and the three-argument one is gone (function and baseline row); the press is still the client's;
--     the three internals and the offer are owner-only; the cron is scheduled; grant hygiene is quiet.
-- (b) ONE CARD AT A TIME: a probe account of two heroes: an empty purse is offered nothing; a full one the block rule's card; a works
--     answer then is offer_closed and a card no server offers bad_kind; the block card answered (no kind named), a hall short of whole
--     shows no card and refuses the works answer offer_closed; the hall whole shows the works card [1]; a stale block-rule press is
--     offer_answered and leaves the works card standing; a choice past [1] is bad_intent.
-- (c) THE RULE OFF: before the answer an attempt is no_rule and the sweep visits nobody; nothing is bought.
-- (d) THE ANSWER: "Save" writes the rule row (works, 1) and one ledger row, answers the envelope with the card gone; a second answer
--     is offer_answered.
-- (e) THE RULE ON, THE RESERVE: one gold under price + reserve buys nothing and the sweep visits nobody; exactly price + reserve and the
--     sweep buys ONE work through the press's purchase (the work row on the lowest hero, the purse left at the reserve, one ledger row
--     shop / house / the purse after / meta.auto, the key claimed), `last` stamped for the return card on every hero; the next run visits
--     nobody (the purse at its reserve).
-- (f) THE PRESS, THROUGH THE SAME PURCHASE: the bought work is work_out_of_order, a forged price quote_changed with the envelope, the
--     right press charges and journals with no `auto`. (g) THE TOP HERO: a second hero raised above prices the next work AND the reserve.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2110001';
  k    constant text := '000000c0-0000-4000-b000-00a21100';
  s    public.hr_time_standing%rowtype;
  v    jsonb; v_q jsonb; v_price bigint; v_keep bigint; v_lv int; v_n int; v_txt text; v_role text; v_top text; v_ver bigint;
begin
  -- (a) THE SURFACE
  if to_regprocedure('public.hr_time_offer_answer(integer,integer,uuid)') is not null
     or exists (select 1 from public.hr_client_rpc_baseline b where b.proname = 'hr_time_offer_answer' and b.identity_args = 'p_slot integer, p_up_to integer, p_idem uuid') then
    raise exception '1102 §7(a): the three-argument hr_time_offer_answer (or its baseline row) survived'; end if;
  foreach v_txt in array array['public.hr_time_offer_answer(integer,integer,uuid,text)', 'public.hr_hall_work_buy(integer,integer,bigint,uuid)'] loop
    if not has_function_privilege('authenticated', v_txt, 'execute') then raise exception '1102 §7(a): the signed-in client cannot call %', v_txt; end if;
    foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
        raise exception '1102 §7(a): % can execute %', v_role, v_txt; end if;
    end loop;
    if not exists (select 1 from public.hr_client_rpc_baseline b where b.grantee = 'authenticated' and b.proname = split_part(split_part(v_txt, '.', 2), '(', 1)
                    and b.identity_args = pg_get_function_identity_arguments(v_txt::regprocedure)) then
      raise exception '1102 §7(a): % is not on the client baseline with its exact identity', v_txt; end if;
    if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
       or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%') then
      raise exception '1102 §7(a): % is not SECURITY DEFINER with a pinned search_path', v_txt; end if;
  end loop;
  foreach v_txt in array array['public.hr_hall_work_take(uuid,integer,integer,bigint,uuid,bigint,boolean)', 'public.hr_hall_works_auto_buy(uuid)',
                               'public.hr_hall_works_sweep(integer,uuid)', 'public.hr_time_offer_of(uuid)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
        raise exception '1102 §7(a): % can execute %', v_role, v_txt; end if;
    end loop;
  end loop;
  if to_regclass('cron.job') is not null and not exists (select 1 from cron.job j where j.jobname = 'hr-hall-works' and j.command like '%hr_hall_works_sweep(%') then
    raise exception '1102 §7(a): the cron hr-hall-works is not scheduled'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select * into s from public.hr_time_standing where id;
  select o.unlock_id into v_top from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
   where o.refusal is null and u.namespace = 'property' order by o.value desc limit 1;
  if s.id is null or v_top is null or (select count(*) from public.hr_hall_works) < 3 then
    raise exception '1102 §7: no standing row, no sellable deed or too few works to probe with'; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1102 hall-works-plan probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1102 §7: hr_create_character(0) refused: %', v; end if;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1102 §7: hr_create_character(1) refused: %', v; end if;

    -- (b) ONE CARD AT A TIME
    update public.account_wallet set gold = 0 where user_id = c_u;
    if public.hr_time_offer_of(c_u) is not null then raise exception '1102 §7(b): an empty purse is offered %', public.hr_time_offer_of(c_u); end if;
    update public.account_wallet set gold = 9000000000000000 where user_id = c_u;
    if public.hr_time_offer_of(c_u)->>'kind' is distinct from s.offer_kind then raise exception '1102 §7(b): a full purse is offered %', public.hr_time_offer_of(c_u); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 1, (k || '0001')::uuid, 'works');
    if v->>'error' is distinct from 'offer_closed' or exists (select 1 from public.account_time_offers where user_id = c_u) then
      raise exception '1102 §7(b): a works answer before the block card answered %', v - 'envelope' - 'time_blocks'; end if;
    v := public.hr_time_offer_answer(0, 1, (k || '0002')::uuid, 'rest');
    if v->>'error' is distinct from 'bad_kind' then raise exception '1102 §7(b): a card no server offers answered %', v; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, s.offer_choices[1], (k || '0003')::uuid, null);
    if v->>'ok' is distinct from 'true' or v->>'kind' is distinct from s.offer_kind
       or (select count(*) from public.hero_time_rules r where r.user_id = c_u and r.kind = s.offer_kind) <> 2 then
      raise exception '1102 §7(b): the block card answered with no kind named answered %', v - 'envelope' - 'time_blocks'; end if;
    if public.hr_time_offer_of(c_u) is not null then raise exception '1102 §7(b): a hall short of whole is offered %', public.hr_time_offer_of(c_u); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 1, (k || '0004')::uuid, 'works');
    if v->>'error' is distinct from 'offer_closed' then raise exception '1102 §7(b): a works answer before the hall is whole answered %', v - 'envelope' - 'time_blocks'; end if;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key)
    select c_u, 0, u.progress_kind, o.unlock_id, max(o.value), ''
      from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
     where o.refusal is null and u.namespace in ('room', 'property')
     group by u.progress_kind, o.unlock_id
    on conflict (user_id, slot, kind, key, period_key) do update set value = greatest(player_progress.value, excluded.value);
    v_q := public.hr_time_offer_of(c_u);
    if v_q->>'kind' is distinct from 'works' or v_q->'choices' is distinct from '[1]'::jsonb or (v_q->>'threshold')::bigint < 1 then
      raise exception '1102 §7(b): a whole hall is offered %', v_q; end if;
    if (public.hr_state_of(c_u, 1) #>> '{time_blocks,offer,kind}') is distinct from 'works' then
      raise exception '1102 §7(b): the envelope does not carry the works card'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, s.offer_choices[1], (k || '0005')::uuid, s.offer_kind);
    if v->>'error' is distinct from 'offer_answered' or exists (select 1 from public.account_time_offers where user_id = c_u and kind = 'works') then
      raise exception '1102 §7(b): a stale block-rule press answered % (and must leave the works card)', v - 'envelope' - 'time_blocks'; end if;
    v := public.hr_time_offer_answer(0, 2, (k || '0006')::uuid, 'works');
    if v->>'error' is distinct from 'bad_intent' then raise exception '1102 §7(b): a works choice of 2 answered %', v; end if;

    -- (c) THE RULE OFF
    v := public.hr_hall_works_auto_buy(c_u);
    if v->>'why' is distinct from 'no_rule' then raise exception '1102 §7(c): an attempt with no rule answered %', v; end if;
    v := public.hr_hall_works_sweep(10, c_u);
    if (v->>'seen')::int <> 0 or exists (select 1 from public.account_hall_works where user_id = c_u) then
      raise exception '1102 §7(c): the sweep with no rule answered % and bought', v; end if;

    -- (d) THE ANSWER
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(1, 1, (k || '0007')::uuid, 'works');
    if v->>'ok' is distinct from 'true' or v->>'kind' is distinct from 'works' or not (v ? 'envelope')
       or (v #>> '{envelope,time_blocks,offer}') is not null or public.hr_time_offer_of(c_u) is not null
       or not exists (select 1 from public.account_time_offers where user_id = c_u and kind = 'works' and up_to = 1)
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.slot = 1 and l.intent = 'time_offer:works:1' and l.gold = 0) <> 1 then
      raise exception '1102 §7(d): "Save for the next work" answered %', v - 'envelope' - 'time_blocks'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 0, (k || '0008')::uuid, 'works');
    if v->>'error' is distinct from 'offer_answered' then raise exception '1102 §7(d): a second works answer answered %', v - 'envelope' - 'time_blocks'; end if;

    -- (e) THE RULE ON, THE RESERVE
    v_q := public.hr_hall_work_quote(c_u);
    v_price := (v_q #>> '{next,price}')::bigint;
    v_lv := (v_q->>'level')::int;
    v_keep := ceil(s.reserve_hours_pm::numeric * public.hr_wage(v_lv) / 1000)::bigint;
    if v_price is null or v_keep < 1 or (v_q #>> '{next,work}')::int <> 0 then raise exception '1102 §7(e): the quote reads %', v_q; end if;
    update public.account_wallet set gold = v_price + v_keep - 1 where user_id = c_u;
    v := public.hr_hall_works_auto_buy(c_u);
    if v->>'why' is distinct from 'rule_reserve' or (v->>'reserve')::bigint <> v_keep then raise exception '1102 §7(e): one gold under the reserve answered %', v; end if;
    v := public.hr_hall_works_sweep(10, c_u);
    if (v->>'seen')::int <> 0 or exists (select 1 from public.account_hall_works where user_id = c_u) or public.hr_purse_of(c_u) <> v_price + v_keep - 1 then
      raise exception '1102 §7(e): the sweep one gold under the reserve answered % and moved something', v; end if;
    update public.account_wallet set gold = v_price + v_keep where user_id = c_u;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v := public.hr_hall_works_sweep(10, c_u);
    if (v->>'bought')::int <> 1 or (v->>'seen')::int <> 1 or public.hr_purse_of(c_u) <> v_keep
       or (select count(*) from public.account_hall_works w where w.user_id = c_u and w.ordinal = 0 and w.price = v_price and w.slot = 0) <> 1
       or (select version from public.player_state where user_id = c_u and slot = 0) <> v_ver + 1 then
      raise exception '1102 §7(e): the sweep at exactly price + reserve answered %, purse %', v, public.hr_purse_of(c_u); end if;
    if (select count(*) from public.player_ledger l where l.user_id = c_u and l.slot = 0 and l.kind = 'shop' and l.intent = 'hall_work:0:' || v_price
          and l.gold = -v_price and l.purse = v_keep and l.gold_kind = 'house' and l.meta->>'reason' = 'hall_work' and l.meta->>'auto' = 'true') <> 1
       or not exists (select 1 from public.player_intents i where i.user_id = c_u and i.intent_id = md5('hall_work_auto:' || c_u::text || ':0')::uuid) then
      raise exception '1102 §7(e): the plan''s buy is not the press''s journal row and key'; end if;
    if (public.hr_state_of(c_u, 1) #>> '{hall_works,last,work}')::int is distinct from 0
       or (public.hr_state_of(c_u, 0) #>> '{hall_works,last,at}')::timestamptz is distinct from now() then
      raise exception '1102 §7(e): the return card''s `last` is not stamped: %', public.hr_state_of(c_u, 1)->'hall_works'; end if;
    v := public.hr_hall_works_sweep(10, c_u);
    if (v->>'seen')::int <> 0 or (select count(*) from public.account_hall_works where user_id = c_u) <> 1 then
      raise exception '1102 §7(e): the next run at the reserve answered %', v; end if;

    -- (f) THE PRESS, THROUGH THE SAME PURCHASE
    update public.account_wallet set gold = 9000000000000000 where user_id = c_u;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hall_work_buy(0, 0, v_price, (k || '0009')::uuid);
    if v->>'error' is distinct from 'work_out_of_order' or not (v ? 'state') then raise exception '1102 §7(f): the bought work pressed answered %', v - 'state'; end if;
    v_price := (public.hr_hall_work_quote(c_u) #>> '{next,price}')::bigint;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hall_work_buy(0, 1, v_price + 1, (k || '000a')::uuid);
    if v->>'error' is distinct from 'quote_changed' or (v #>> '{detail,price}')::bigint <> v_price or not (v ? 'state') then
      raise exception '1102 §7(f): a forged price answered %', v - 'state'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hall_work_buy(0, 1, v_price, (k || '000b')::uuid);
    if v->>'ok' <> 'true' or (v #>> '{charged,gold}')::bigint <> v_price or (v #>> '{hall_works,owned}')::int <> 2
       or public.hr_purse_of(c_u) <> 9000000000000000 - v_price
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'hall_work:1:' || v_price and l.gold_kind = 'house'
             and l.gold = -v_price and not (l.meta ? 'auto')) <> 1 then
      raise exception '1102 §7(f): the press answered %', v - 'state'; end if;

    -- (g) THE TOP HERO prices the next work and the reserve
    update public.player_state set level_xp = public.hr_char_xp_for_level(public.hr_faction_top_level(c_u) + 40) where user_id = c_u and slot = 1;
    v_q := public.hr_hall_work_quote(c_u);
    v_lv := public.hr_level_of(c_u, 1);
    v_price := (v_q #>> '{next,price}')::bigint;
    v_keep := ceil(s.reserve_hours_pm::numeric * public.hr_wage(v_lv) / 1000)::bigint;
    if (v_q->>'level')::int <> v_lv or v_price is distinct from public.hr_hall_work_price(2, v_lv) then
      raise exception '1102 §7(g): the raised hero''s quote reads %', v_q; end if;
    update public.account_wallet set gold = v_price + v_keep - 1 where user_id = c_u;
    v := public.hr_hall_works_auto_buy(c_u);
    if v->>'why' is distinct from 'rule_reserve' or (v->>'reserve')::bigint <> v_keep then
      raise exception '1102 §7(g): one gold under the top hero''s reserve answered %', v; end if;
    update public.account_wallet set gold = v_price + v_keep where user_id = c_u;
    v := public.hr_hall_works_auto_buy(c_u);
    if v->>'ok' <> 'true' or (v->>'work')::int <> 2 or public.hr_purse_of(c_u) <> v_keep then
      raise exception '1102 §7(g): exactly the top hero''s price and reserve answered %', v; end if;
    raise exception using errcode = 'HRW00', message = '1102 §7: probe rolled back';
  exception when sqlstate 'HRW00' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.account_hall_works where user_id = c_u) or exists (select 1 from public.account_time_offers where user_id = c_u)
     or exists (select 1 from public.player_ledger where user_id = c_u) then
    raise exception '1102 §7: LEAKED a probe row'; end if;
end $chk$;
