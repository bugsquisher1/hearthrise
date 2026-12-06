-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1169-block-card-again.sql — THE BLOCK CARD COMES BACK: an account that answered Not now or Up to 1 a day is offered
--   it again once its purse doubles, at most once in 7 server days (lane/next-buy, backend-architect, 2026-12-06; 12-targets.md 26.5
--   SG-2, the economy ruling of 2026-12-06, and 22.9 "named, for other lanes" (1); the card is 9.3's, 24.1's offer days).
--
-- STATUS: supabase/migration-notes/1169-block-card-again.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (after 1102-hall-works-plan.sql and
--   1103-works-rule-switch.sql, whose hr_time_offer_of and four-argument hr_time_offer_answer it restates: PINNED in §0).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. CLIENT: none needed (the card reads as it does, src/shell/time-offer-card.js shows whatever the envelope offers); the same
--   release carries the card's header words and tests/time-offer-card.mjs OC-AGAIN.
-- ON THE PRE-EA SECURITY LIST (S-80, docs/design/redesign/13-security-list.md): it offers a STANDING PURCHASE RULE again (the rule spends
--   the account purse on its own heroes' hunting blocks); it moves no gold itself.
--
-- ── THE DESIGN (12-targets 26.5 SG-2, ruled) ──────────────────────────────────────────────────────────────────────────────────
--   "An account that answered Not now or Up to 1 a day is offered the card again when its purse first holds twice what it held at that
--   answer, at most once in 7 server days, never on by default. hr_time_offer_of reads the purse and time of the last answer
--   (account_time_offers keeps both), and hr_time_offer_answer accepts the new answer as the account's rule. The card reads as it does."
--   THE TWO NUMBERS (2x the purse, 7 server days) are the designer's rule, not levers: no balance model reads them, so they live once, in
--   hr_time_offer_of's constants below.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
-- §1 account_time_offers.purse bigint (null on a row written before this file): the account purse (account_wallet.gold) when that answer
--    was accepted. answered_at (1071) is now the time of the LAST answer to that card.
-- §2 hr_time_offer_of(user) RESTATED: the block rule's card while unanswered, exactly as 1102. THE CARD AGAIN: once answered with a count
--    under the card's top choice (Not now is 0), it is offered again ({ kind, choices, threshold, purse, again: true }) while ALL hold:
--      (a) the last answer's server (UTC) day is 7 or more days before today
--      (b) the purse holds twice what it held at that answer, and at least the card's own threshold (offer_days of the company's pay);
--          a row from before §1 (no purse) waits for twice that threshold, the least it can have held when the card stood
--      (c) some hero of the account does not already run the top choice (hero_time_rules), so the card never offers what is set
--    `threshold` is that bar. The card again stands before the hall's works card (one card at a time; the works card is 1102's, unchanged).
-- §3 hr_time_offer_answer(p_slot, p_up_to, p_idem, p_kind) RESTATED, same signature and grants. The block card's answer, once a row
--    exists, is accepted ONLY while §2 offers the card again (read under every hero's lock); otherwise `offer_answered` as before. The
--    accepted answer is the account's rule, exactly as the first: a choice sets that count on every hero, Not now sets nothing (each
--    hero's rule stays). The row is updated (up_to, purse, answered_at), and ONE gold-0 ledger row `time_offer:<kind>:<n|off>` journals it
--    (meta again true, the purse, and the answer it replaced), beside hr_time_rule_write's own row a hero for a choice. Every answer (the
--    first too) now keeps the purse it was accepted at, and a choice keeps each hero's own price ceiling (hero_time_rules.max_price, set
--    in Services) instead of clearing it: the card sets the count, never a looser ceiling.
-- ERRORS: no new words (offer_answered, offer_closed, bad_kind, bad_intent, the rest as 1103).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────────────────────────────────────────────────────
--   The answer takes every hero's lock in slot order (1071's order), then reads its key again, then decides; the card-again test is
--   hr_time_offer_of read under those locks, so two tabs pressing the card again serialise: the first answer's row moves answered_at to
--   today and the second reads no card and is `offer_answered`. A replayed key answers the first decision (hr_intent_replay, before and
--   under the locks). The row update is under the same locks; the purse is read, never written (a setting moves no gold).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────────────────────────────────────────────────────
--   No new verb, no new grant. The block card's answer can now be accepted again, at most once in 7 server days and only past a doubled
--   purse, both read by the server from its own rows and clock (no client value: the client sends only the choice, checked against the
--   catalogue's choices). What the answer authorises is unchanged: the server's sweep buys the account's own heroes' hunting blocks inside
--   the press's rules, the per-day cap (2) and the reserve (1071 §7). A hero's own ceiling is now kept, never loosened, by the card.
--   Nothing crosses to another player.
--
-- ── COST (rows and bytes at 100x players: 10,000 accounts) ────────────────────────────────────────────────────────────────────
--   One bigint column on one row a card an account. An answer again is one row update and one ledger row (plus one rule row a hero on a
--   choice), at most once a week an account. The offer runs in every envelope (hr_time_blocks_view): an account that answered both cards
--   within the week, or at the top choice, still stops at the first read (the answers' one statement); past the week it reads the purse
--   (one PK row) and stops there unless the purse doubled, and only then reads the pay (as an unanswered account always does).
--
-- ── ROLLBACK ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
--   Restate hr_time_offer_of from 1102-hall-works-plan.sql §3 and hr_time_offer_answer from 1103-works-rule-switch.sql §2 (their images
--   are §0's pins). The purse column may stay (nothing else reads it) or be dropped after. Answers stay answered; rules stay set.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text; v_src text;
begin
  if to_regprocedure('public.hr_time_offer_of(uuid)') is null or to_regprocedure('public.hr_time_offer_answer(integer,integer,uuid,text)') is null
     or to_regclass('public.account_time_offers') is null or to_regclass('public.hr_time_standing') is null
     or to_regclass('public.hero_time_rules') is null or to_regclass('public.account_wallet') is null then
    raise exception 'PRECONDITION: apply 1071-work-blocks.sql, 1102-hall-works-plan.sql and 1103-works-rule-switch.sql first'; end if;
  if to_regprocedure('public.hr_time_rule_write(uuid,integer,text,integer,bigint,text)') is null or to_regprocedure('public.hr_wage(integer)') is null
     or to_regprocedure('public.hr_level_of(uuid,integer)') is null or to_regprocedure('public.hr_hunt_limit(text)') is null
     or to_regprocedure('public.hr_hall_missing(uuid)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_sink_lock(uuid)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_time_blocks_view(uuid,integer)') is null or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a helper this file calls is absent'; end if;
  -- THE PINS: each body this file restates is the image its file wrote, or this file's own (a second apply)
  select md5(replace(prosrc, chr(13), '')), prosrc into v_md5, v_src from pg_proc where oid = 'public.hr_time_offer_of(uuid)'::regprocedure;
  if v_md5 <> 'b3900b0cd4fc8a1e8783700136e6143f' and strpos(v_src, 'BLOCK-CARD-AGAIN (1169-block-card-again.sql') = 0 then
    raise exception 'PIN: hr_time_offer_of is neither 1102''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')), prosrc into v_md5, v_src from pg_proc where oid = 'public.hr_time_offer_answer(integer,integer,uuid,text)'::regprocedure;
  if v_md5 <> '996495cd58ed66e90d95770b4dedc2a5' and strpos(v_src, 'BLOCK-CARD-AGAIN (1169-block-card-again.sql') = 0 then
    raise exception 'PIN: hr_time_offer_answer is neither 1103''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE ANSWER KEEPS ITS PURSE ────────────────────────────────────────────────────────────────────────────────────────────
alter table public.account_time_offers add column if not exists purse bigint check (purse is null or purse >= 0);
comment on table public.account_time_offers is
  '1071-work-blocks.sql: the account''s answer to each offer card (12-targets 9.3, 9.5); up_to 0 = Not now. answered_at and purse (1169-block-card-again.sql): the time and the account purse of the LAST answer, read by hr_time_offer_of to offer the block card again (26.5 SG-2). Written only by hr_time_offer_answer.';

-- ── §2 THE OFFER: THE BLOCK CARD AGAIN, THEN THE WORKS CARD ───────────────────────────────────────────────────────────────────
create or replace function public.hr_time_offer_of(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  -- THE CARD AGAIN's two numbers (12-targets 26.5 SG-2, the designer's rule, not levers): the purse doubles, and 7 server days pass
  c_again_x    constant int := 2;
  c_again_days constant int := 7;
  s public.hr_time_standing%rowtype; v_pay numeric; v_need bigint; v_purse bigint; v_block boolean; v_works boolean;
  v_up int; v_was bigint; v_day date; v_top int; v_c int; v_again boolean := false; v_all_top boolean; v_bar bigint;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql; 12-targets 9.3), HALL-WORKS-PLAN (1102-hall-works-plan.sql; 9.5) and
  -- BLOCK-CARD-AGAIN (1169-block-card-again.sql; 26.5 SG-2): THE ONE OFFER the coach card reads. First the block rule's (hr_time_standing.offer_kind)
  -- while the account has not answered it, or AGAIN once its answer was under the top choice, 7 server days have passed since it and the
  -- purse holds twice what it held then; then the hall's works (`works`, one choice: "Save for the next work") while unanswered, a work is
  -- left to build and the hall is whole. Any card shows only while the purse holds offer_days of the company's pay: offer_days x the free
  -- hunting day (hr_hunt_limit stamina_free_min) x the sum of wage(Level) over the account's heroes. Null otherwise.
  select * into s from public.hr_time_standing where id;
  if not found then return null; end if;
  -- the account's two answers in one read, with the block card's own (its count, the purse it was given at, its server day)
  select coalesce(bool_or(o.kind = s.offer_kind), false), coalesce(bool_or(o.kind = 'works'), false),
         max(o.up_to) filter (where o.kind = s.offer_kind), max(o.purse) filter (where o.kind = s.offer_kind),
         max((o.answered_at at time zone 'utc')::date) filter (where o.kind = s.offer_kind)
    into v_block, v_works, v_up, v_was, v_day
    from public.account_time_offers o where o.user_id = p_user and o.kind in (s.offer_kind, 'works');
  if v_block then
    foreach v_c in array s.offer_choices loop v_top := greatest(coalesce(v_top, v_c), v_c); end loop;
    v_again := coalesce(v_up < v_top and (now() at time zone 'utc')::date - v_day >= c_again_days, false);
  end if;
  -- an account that answered both cards (the common case), the block card at its top or inside the week, stops here
  if v_block and v_works and not v_again then return null; end if;
  -- the purse read here, as hr_purse_of reads it: this body runs in every envelope (hr_time_blocks_view), and a SECURITY DEFINER SQL
  -- function with a SET clause is re-planned per call on PostgreSQL 17 (tests/settle-budget.mjs SB-3); a plpgsql statement is planned once
  v_purse := coalesce((select w.gold from public.account_wallet w where w.user_id = p_user), 0)::bigint;
  -- the card again waits for a purse twice the one it was answered at (read before the pay, so a week-old answer costs one PK read more)
  if v_again and v_purse < c_again_x * coalesce(v_was, 0) then
    v_again := false;
    if v_works then return null; end if;
  end if;
  select sum(public.hr_wage(greatest(1, coalesce(public.hr_level_of(ps.user_id, ps.slot), 1)))),
         bool_and(coalesce(r.up_to, 0) >= coalesce(v_top, 0))
    into v_pay, v_all_top
    from public.player_state ps
    left join public.hero_time_rules r on r.user_id = ps.user_id and r.slot = ps.slot and r.kind = s.offer_kind
   where ps.user_id = p_user;
  if v_pay is null then return null; end if;
  v_need := ceil(v_pay * coalesce(public.hr_hunt_limit('stamina_free_min'), 600) / 60 * s.offer_days_pm / 1000)::bigint;
  if v_purse < v_need then return null; end if;
  if not v_block then
    return jsonb_build_object('kind', s.offer_kind, 'choices', to_jsonb(s.offer_choices), 'threshold', v_need, 'purse', v_purse);
  end if;
  -- THE CARD AGAIN: the purse holds twice the answered one (above) and the card's own threshold (above); a row from before 1169 holds no
  -- purse, so it waits for twice the threshold, the least it held while the card stood. Only while some hero does not already run the top
  -- choice. `threshold` is the bar it passed.
  if v_again and not coalesce(v_all_top, false) then
    v_bar := greatest(c_again_x * coalesce(v_was, v_need), v_need);
    if v_was is not null or v_purse >= v_bar then
      return jsonb_build_object('kind', s.offer_kind, 'choices', to_jsonb(s.offer_choices), 'threshold', v_bar, 'purse', v_purse, 'again', true);
    end if;
  end if;
  if v_works then return null; end if;
  -- THE WORKS CARD: a work still to build (the catalogue's count), then the hall whole (hr_hall_missing, the dearer read, last)
  if (select count(*) from public.account_hall_works w where w.user_id = p_user) >= (select count(*) from public.hr_hall_works) then return null; end if;
  if public.hr_hall_missing(p_user) > 0 then return null; end if;
  return jsonb_build_object('kind', 'works', 'choices', jsonb_build_array(1), 'threshold', v_need, 'purse', v_purse);
end $fn$;

-- ── §3 THE ANSWER: THE CARD AGAIN IS THE ACCOUNT'S NEW RULE ───────────────────────────────────────────────────────────────────
create or replace function public.hr_time_offer_answer(p_slot integer, p_up_to integer, p_idem uuid, p_kind text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; s public.hr_time_standing%rowtype; h record; v_n int := 0;
  v_kind text; v_choices int[]; v_was int; v_again boolean := false; v_purse bigint; v_prev jsonb;
begin
  -- WORK-BLOCKS (1071-work-blocks.sql), HALL-WORKS-PLAN (1102-hall-works-plan.sql), WORKS-RULE-SWITCH (1103-works-rule-switch.sql) and
  -- BLOCK-CARD-AGAIN (1169-block-card-again.sql): THE ACCOUNT'S ANSWER to the card p_kind names (null: the block rule's, 1071's card).
  -- The block rule's: [Up to 1 a day] [Up to 2 a day] set the offer kind's rule on every hero of the account; [Not now] (null or 0) sets
  -- nothing. Answered once, it is answered AGAIN only while the server offers it again (hr_time_offer_of `again`: under the top choice,
  -- 7 server days on, the purse doubled), and that answer is the account's rule the same way. The hall's works (`works`): [Save for the
  -- next work] (1) turns on the account's standing works rule, which is this answer's own row; [Not now] (0) leaves it off; once written,
  -- a works answer is the House's SWITCH: it sets the row. Every answer keeps the purse it was accepted at.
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
  v_purse := coalesce((select w.gold from public.account_wallet w where w.user_id = v_uid), 0)::bigint;
  -- THE SWITCH: the works card already answered, the answer sets the account's works rule (the row), journalled when it moves
  if v_kind = 'works' then
    select o.up_to into v_was from public.account_time_offers o where o.user_id = v_uid and o.kind = 'works' for update;
    if found then
      if (v_was >= 1) is distinct from (coalesce(p_up_to, 0) >= 1) then
        update public.account_time_offers set up_to = coalesce(p_up_to, 0) where user_id = v_uid and kind = 'works';
        insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
          values (v_uid, p_slot, 'shop', 'works_rule:' || case when coalesce(p_up_to, 0) >= 1 then 'on' else 'off' end, 0,
                  jsonb_build_object('reason', 'works_rule', 'kind', 'works', 'up_to', coalesce(p_up_to, 0), 'was', v_was));
      end if;
      v_r := jsonb_build_object('ok', true, 'kind', 'works', 'up_to', coalesce(p_up_to, 0), 'heroes', 0, 'rule', coalesce(p_up_to, 0) >= 1);
      insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
        values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
      return v_r || jsonb_build_object('time_blocks', public.hr_time_blocks_view(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
    end if;
  end if;
  if exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = v_kind) then
    -- THE CARD AGAIN (1169): the block rule's card answered once is answered again only while the server offers it again, read here under
    -- every hero's lock (a second tab's press after this one's lands reads no card)
    if v_kind = s.offer_kind and (public.hr_time_offer_of(v_uid)->>'again') is not distinct from 'true' then
      v_again := true;
    else
      return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_answered'));
    end if;
  end if;
  -- THE WORKS CARD STANDS only after the block rule's card is answered (one card at a time), with a work left and the hall whole
  if v_kind = 'works' and (not exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = s.offer_kind)
                           or (select count(*) from public.account_hall_works w where w.user_id = v_uid) >= (select count(*) from public.hr_hall_works)
                           or public.hr_hall_missing(v_uid) > 0) then
    return public.hr_note_rejection('time_offer', p_slot, jsonb_build_object('ok', false, 'error', 'offer_closed')); end if;
  if v_again then
    select jsonb_build_object('up_to', o.up_to, 'purse', o.purse, 'at', o.answered_at) into v_prev
      from public.account_time_offers o where o.user_id = v_uid and o.kind = v_kind for update;
    update public.account_time_offers set up_to = coalesce(p_up_to, 0), purse = v_purse, answered_at = now()
     where user_id = v_uid and kind = v_kind;
  else
    insert into public.account_time_offers (user_id, kind, up_to, purse) values (v_uid, v_kind, coalesce(p_up_to, 0), v_purse);
  end if;
  if v_kind = s.offer_kind and coalesce(p_up_to, 0) <> 0 then
    -- the count on every hero; each hero's own price ceiling (set in Services) is kept, never loosened by the card
    for h in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
      perform public.hr_time_rule_write(v_uid, h.slot, s.offer_kind, p_up_to,
        (select r.max_price from public.hero_time_rules r where r.user_id = v_uid and r.slot = h.slot and r.kind = s.offer_kind),
        case when v_again then 'offer_again' else 'offer' end);
      v_n := v_n + 1;
    end loop;
  end if;
  if v_again or not (v_kind = s.offer_kind and coalesce(p_up_to, 0) <> 0) then
    -- Not now, the works rule (the answer's row above IS it), or the card again: journalled on the hero that saw the card (gold 0), so
    -- "why was I asked again", "why was I never asked again" and "who turned the plan on" read in the ledger
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
      values (v_uid, p_slot, 'shop', v_verb, 0, jsonb_build_object('reason', 'time_offer', 'kind', v_kind, 'up_to', coalesce(p_up_to, 0), 'purse', v_purse)
              || case when v_again then jsonb_build_object('again', true, 'was', v_prev) else '{}'::jsonb end);
  end if;
  v_r := jsonb_build_object('ok', true, 'kind', v_kind, 'up_to', coalesce(p_up_to, 0), 'heroes', v_n)
         || case when v_again then jsonb_build_object('again', true) else '{}'::jsonb end;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('time_blocks', public.hr_time_blocks_view(v_uid, p_slot), 'envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ───────────────────────────────────────────────
-- (a) the answer is still the signed-in client's alone, SECURITY DEFINER with a pinned search_path; the offer is internal; grant hygiene
--     is quiet.
-- (b) a probe account (two heroes): its purse at P offers the block card; Not now keeps P on the row and journals it; the card is gone
--     and stays gone at 3P inside the week; 8 server days on it is offered AGAIN at 3P (threshold 2P) and not at 1.5P; a forged answer
--     while it is not offered is offer_answered; "Up to 1" again sets both heroes to 1, keeps hero 1's own ceiling, moves the row to 3P
--     today and journals again; a second answer is offer_answered; 8 days on the card needs 6P (none at 5P, offered at 6P); "Up to 2"
--     sets the top; 30 days on and a purse of 100P it never comes back.
-- (c) a row from before §1 (purse null) waits for twice the threshold; an account whose every hero already runs the top choice is
--     never offered again.
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000a2116901';
  k    constant text := '000000c0-0000-4000-b000-00a21169';
  c_p  constant bigint := 1000000;
  s    public.hr_time_standing%rowtype;
  v    jsonb; o jsonb; v_txt text := 'public.hr_time_offer_answer(integer,integer,uuid,text)'; v_role text; v_need bigint;
begin
  if not has_function_privilege('authenticated', v_txt, 'execute') then raise exception '1169 §4(a): the signed-in client cannot call the answer'; end if;
  foreach v_role in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, v_txt, 'execute') then
      raise exception '1169 §4(a): % can execute the answer', v_role; end if;
  end loop;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_function_privilege(v_role, 'public.hr_time_offer_of(uuid)', 'execute') then
      raise exception '1169 §4(a): % can execute the internal offer', v_role; end if;
  end loop;
  if not (select p.prosecdef from pg_proc p where p.oid = v_txt::regprocedure)
     or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_txt::regprocedure and c like 'search_path=%')
     or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = 'public.hr_time_offer_of(uuid)'::regprocedure and c like 'search_path=%') then
    raise exception '1169 §4(a): the answer or the offer lost its SECURITY DEFINER or its pinned search_path'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select * into s from public.hr_time_standing where id;
  if s.id is null then raise exception '1169 §4: no standing row to probe with'; end if;
  if (select max(c) from unnest(s.offer_choices) c) <> 2 or not (1 = any (s.offer_choices)) then
    raise exception '1169 §4: the probe reads the card as [1, 2], the catalogue says %', s.offer_choices; end if;

  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '1169 block-card-again probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1169 §4: hr_create_character(0) refused: %', v; end if;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1169 §4: hr_create_character(1) refused: %', v; end if;
    -- (b) the first card, Not now at P
    update public.account_wallet set gold = c_p where user_id = c_u;
    o := public.hr_time_offer_of(c_u);
    if o->>'kind' is distinct from s.offer_kind or o ? 'again' then raise exception '1169 §4(b): a purse of P is offered %', o; end if;
    v_need := (o->>'threshold')::bigint;
    if v_need > c_p or v_need < 1 then raise exception '1169 §4(b): the card''s threshold % does not fit the probe''s purse', v_need; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 0, (k || '0001')::uuid, null);
    if v->>'ok' is distinct from 'true' or v ? 'again'
       or not exists (select 1 from public.account_time_offers where user_id = c_u and kind = s.offer_kind and up_to = 0 and purse = c_p)
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'time_offer:' || s.offer_kind || ':off' and l.gold = 0
             and (l.meta->>'purse')::bigint = c_p) <> 1 then
      raise exception '1169 §4(b): Not now answered % and kept %', v - 'envelope' - 'time_blocks',
        (select to_jsonb(o2) from public.account_time_offers o2 where o2.user_id = c_u and o2.kind = s.offer_kind); end if;
    update public.account_wallet set gold = 3 * c_p where user_id = c_u;
    if (public.hr_time_offer_of(c_u)->>'kind') is not distinct from s.offer_kind then raise exception '1169 §4(b): inside the week the card came back: %', public.hr_time_offer_of(c_u); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 1, (k || '0002')::uuid, null);
    if v->>'error' is distinct from 'offer_answered' then raise exception '1169 §4(b): a forged answer inside the week answered %', v - 'envelope' - 'time_blocks'; end if;
    -- 8 server days on: offered again at 3P (the bar 2P), not at 1.5P
    update public.account_time_offers set answered_at = answered_at - interval '8 days' where user_id = c_u and kind = s.offer_kind;
    o := public.hr_time_offer_of(c_u);
    if o->>'kind' is distinct from s.offer_kind or (o->>'again') is distinct from 'true' or (o->>'threshold')::bigint <> greatest(2 * c_p, v_need) then
      raise exception '1169 §4(b): 8 days on at 3P the offer reads %', o; end if;
    update public.account_wallet set gold = 3 * c_p / 2 where user_id = c_u;
    if (public.hr_time_offer_of(c_u)->>'kind') is not distinct from s.offer_kind then raise exception '1169 §4(b): at 1.5P the card came back: %', public.hr_time_offer_of(c_u); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 1, (k || '0003')::uuid, null);
    if v->>'error' is distinct from 'offer_answered' then raise exception '1169 §4(b): an answer under the doubled purse answered %', v - 'envelope' - 'time_blocks'; end if;
    -- "Up to 1" again: both heroes at 1, hero 1's own ceiling kept, the row at 3P today, journalled again
    update public.account_wallet set gold = 3 * c_p where user_id = c_u;
    perform public.hr_time_rule_write(c_u, 1, s.offer_kind, 1, 777777, 'probe');
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 1, (k || '0004')::uuid, null);
    if v->>'ok' is distinct from 'true' or (v->>'again') is distinct from 'true' or (v->>'heroes')::int <> 2
       or (select count(*) from public.hero_time_rules r where r.user_id = c_u and r.kind = s.offer_kind and r.up_to = 1) <> 2
       or (select r.max_price from public.hero_time_rules r where r.user_id = c_u and r.slot = 1 and r.kind = s.offer_kind) is distinct from 777777::bigint
       or (select r.max_price from public.hero_time_rules r where r.user_id = c_u and r.slot = 0 and r.kind = s.offer_kind) is not null
       or not exists (select 1 from public.account_time_offers where user_id = c_u and kind = s.offer_kind and up_to = 1 and purse = 3 * c_p
                        and (answered_at at time zone 'utc')::date = (now() at time zone 'utc')::date)
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'time_offer:' || s.offer_kind || ':1'
             and (l.meta->>'again')::boolean and (l.meta #>> '{was,up_to}')::int = 0 and (l.meta #>> '{was,purse}')::bigint = c_p) <> 1
       or (select count(*) from public.player_ledger l where l.user_id = c_u and l.meta->>'why' = 'offer_again') <> 2 then
      raise exception '1169 §4(b): "Up to 1" again answered %, rules %', v - 'envelope' - 'time_blocks',
        (select jsonb_agg(to_jsonb(r)) from public.hero_time_rules r where r.user_id = c_u); end if;
    if (public.hr_time_offer_of(c_u)->>'kind') is not distinct from s.offer_kind then raise exception '1169 §4(b): the card stays after its answer again'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 2, (k || '0005')::uuid, null);
    if v->>'error' is distinct from 'offer_answered' then raise exception '1169 §4(b): a second answer again answered %', v - 'envelope' - 'time_blocks'; end if;
    -- 8 days on: it needs 6P now (twice 3P)
    update public.account_time_offers set answered_at = answered_at - interval '8 days' where user_id = c_u and kind = s.offer_kind;
    update public.account_wallet set gold = 5 * c_p where user_id = c_u;
    if (public.hr_time_offer_of(c_u)->>'kind') is not distinct from s.offer_kind then raise exception '1169 §4(b): at 5P after a 3P answer the card came back'; end if;
    update public.account_wallet set gold = 6 * c_p where user_id = c_u;
    if (public.hr_time_offer_of(c_u)->>'again') is distinct from 'true' then raise exception '1169 §4(b): at 6P the card is not offered: %', public.hr_time_offer_of(c_u); end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_time_offer_answer(0, 2, (k || '0006')::uuid, null);
    if v->>'ok' is distinct from 'true' or (select count(*) from public.hero_time_rules r where r.user_id = c_u and r.kind = s.offer_kind and r.up_to = 2) <> 2 then
      raise exception '1169 §4(b): "Up to 2" again answered %', v - 'envelope' - 'time_blocks'; end if;
    -- the top choice: never again
    update public.account_time_offers set answered_at = answered_at - interval '30 days' where user_id = c_u and kind = s.offer_kind;
    update public.account_wallet set gold = 100 * c_p where user_id = c_u;
    if (public.hr_time_offer_of(c_u)->>'kind') is not distinct from s.offer_kind then raise exception '1169 §4(b): the top choice is offered again'; end if;
    -- (c) a row from before §1 waits for twice the threshold; every hero at the top is never offered
    update public.account_time_offers set up_to = 0, purse = null where user_id = c_u and kind = s.offer_kind;
    delete from public.hero_time_rules where user_id = c_u;
    update public.account_wallet set gold = 2 * v_need - 1 where user_id = c_u;
    if (public.hr_time_offer_of(c_u)->>'kind') is not distinct from s.offer_kind then raise exception '1169 §4(c): an unpursed row is offered under twice the threshold'; end if;
    update public.account_wallet set gold = 2 * v_need where user_id = c_u;
    if (public.hr_time_offer_of(c_u)->>'again') is distinct from 'true' then raise exception '1169 §4(c): an unpursed row is not offered at twice the threshold: %', public.hr_time_offer_of(c_u); end if;
    perform public.hr_time_rule_write(c_u, 0, s.offer_kind, 2, null, 'probe');
    perform public.hr_time_rule_write(c_u, 1, s.offer_kind, 2, null, 'probe');
    if (public.hr_time_offer_of(c_u)->>'kind') is not distinct from s.offer_kind then raise exception '1169 §4(c): every hero at the top is offered again'; end if;
    raise exception using errcode = 'HRW69', message = '1169 §4: probe rolled back';
  exception when sqlstate 'HRW69' then null;
  end;
end $chk$;
