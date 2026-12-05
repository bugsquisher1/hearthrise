-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1095-offer-nudge.sql — A TRADE OFFER REACHES THE FRIEND'S OPEN SCREEN AT ONCE
--   (lane/offer-alert, backend-architect, 2026-11-29; the designer's ruling, .claude/coordination/CONFLICTS.md 2026-11-29 (9),
--   on audit R-08 and 1092-market-reserved.sql).
--
-- STATUS: supabase/migration-notes/1095-offer-nudge.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1091-social-nudge.sql (the sender it rides) and
--   1092-market-reserved.sql (the column it reads). It restates no body: one owner-only trigger function and two AFTER triggers.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ON THE PRE-EA SECURITY LIST: docs/design/redesign/13-security-list.md S-40 (a push between two accounts of a trade).
-- EDGE: none. The client half (src/shell/offer-watch.js, src/social/social-session.js onNudge, src/session/offer-intents.js) rides
--   the same release, either order safe: before this apply a client with the watch reads offers when a hero opens and on every
--   friend nudge (so it is never worse than today); after it a client without the watch hears a nudge it already answers.
--
-- ── THE RULE (game designer, CONFLICTS.md 2026-11-29 (9)) ──────────────────────────────────────────
--   "Arrival alert: NEEDED before Early Access. A reserved offer the friend never sees is a dead order, and checking the Trade
--    tab by hand every session is a repeated decision. Carry it on the social lane's 1091 inbox nudge (one line, "X offered you
--    N item", opens the Trade tab), no new channel."
--   How it plays: Wren offers Bryn 5 Iron Ore at the Weighhouse. Bryn, playing, sees one line at once, "Wren offered you
--   5 Iron Ore", with Open Trade. A Bryn who was away sees it the next time a hero opens. Nothing else changes.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────────────────────────
-- §1 hr_offer_nudge_trg(), owner-only. Every nudge is 1091's hr_social_nudge(p_user, p_other), UNCHANGED: ONE { t:'social' } under
--    event 'social' on p_user's private inbox (hr_chat_inbox_topic), carrying NO state (it says "read yourself"), never to the
--    caller (auth.uid()), never across a block either way, only to an account seen inside 75 s (social_presence), its failure
--    never failing the verb. No new channel, event, topic or sender: the message the friends' list already answers.
--      a reserved listing ARRIVES (INSERT; hr_offer_send is its one writer)     its recipient: the arrival line
--      a reserved listing LEAVES  (DELETE: a full take, a decline, the seller's
--        cancel, the expiry or unlistable sweep, an account purge's cascade)    both accounts: the line goes, "Your offers" moves
--    A partial take (UPDATE of qty) nudges nobody: the taker re-reads after its own press, and the seller's news of a sale is
--    the Weighhouse's own notice (src/shell/market-watch.js).
-- §2 TWO AFTER ROW triggers on market_listings, each WHEN reserved_for is not null: a row of the open book never calls a function.
-- §3 GRANTS: the trigger function owner-only.
-- §4 SELF-CHECK, executed and rolled back.
--
-- THE CLIENT'S ANSWER (the same release): src/social/social-session.js already answers the nudge with one hr_social_state per
--   burst (CHAT_LIMITS.friendsNudgeGapMs); its onNudge(fn) now hands that same burst to src/shell/offer-watch.js, which makes ONE
--   hr_offer_view (one in flight, at most one queued) and says ONE alert line for the offers it had not seen, in the server's names
--   ("Wren offered you 5 Iron Ore", or "3 trade offers for you"), Open Trade. The line goes once no offer it names is listed.
--   The watch also reads when the first hero opens (an offer made while the game was closed) and after every inbox (re)join.
--
-- ── EXPLOIT SURFACE DELTA ──────────────────────────────────────────────────────────────────────────
-- No new client verb, grant, table, column or player value. The push names nobody and carries no item, count, price or time:
--   whatever the line says is hr_offer_view's (the server's names, the locked row's figures), so nothing a sender types reaches
--   the friend through the push. The inbox's receive-only policy pins chat:inbox:<uid> to its owner. A griefer's offers are
--   already bounded (hr_offer_send: a 1% fee each, 10 open to one player, the book's 50 open and 200 a day, Decline, a block
--   refuses new ones and silences these pushes); each buys at most one coalesced hr_social_state + hr_offer_view on the target's
--   open client per 4 s, inside the target's own read buckets (social:read, market_read 120 a minute).
-- KNOWN SPARE: the take and the cancel are engine verbs (market_buy, market_cancel) where auth.uid() is null, so their own actor
--   is nudged too: one spare coalesced read pair on the actor's own client, which re-reads after its press anyway.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────────────────────────────
-- realtime.send inserts into realtime.messages inside the verb's transaction: a rolled-back offer, take or decline sends nothing,
--   and a committed one is read by the client after its commit. No lock beyond the row the trigger fired on; no read-modify-write.
--   A nudge is idempotent by meaning (a re-read), so a duplicate or a lost one costs a read or waits for the next one, the next
--   (re)join, or the next hero open. A second apply: create or replace (function and triggers).
--
-- ── COST AT 100x PLAYERS ───────────────────────────────────────────────────────────────────────────
-- None per tick or per settle. An offer is a player's few a day: its arrival writes at most one realtime.messages row (one
--   social_presence and one chat_blocks primary-key probe); its leaving at most two. The open book's inserts and deletes evaluate
--   one WHEN predicate and call nothing. The expiry sweep pays the same for each reserved row it sends home.
--
-- REVERSIBILITY: drop the triggers hr_offer_nudge_arrive and hr_offer_nudge_leave, then hr_offer_nudge_trg(). No column, row or
--   player value is touched; the friend sees an offer when a hero opens or the Trade tab is read, as before.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──────────────────────────────────────────────────────────────────────────────
do $pre$
begin
  if to_regprocedure('public.hr_social_nudge(uuid,uuid)') is null or to_regprocedure('public.hr_chat_inbox_topic(uuid)') is null then
    raise exception '1095-offer-nudge §0: hr_social_nudge or hr_chat_inbox_topic is missing (apply 1091-social-nudge.sql first)';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'market_listings' and column_name = 'reserved_for')
     or to_regprocedure('public.hr_offer_send(integer,uuid,text,bigint,bigint,text)') is null
     or to_regprocedure('public.hr_offer_decline(integer,uuid,uuid)') is null then
    raise exception '1095-offer-nudge §0: market_listings.reserved_for or the offer verbs are missing (apply 1092-market-reserved.sql first)';
  end if;
end $pre$;

-- ── §1 THE TRIGGER FUNCTION ───────────────────────────────────────────────────────────────────────
create or replace function public.hr_offer_nudge_trg()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- OFFER-NUDGE (1095-offer-nudge.sql): 1091's "read yourself" to the accounts a reserved listing names. hr_social_nudge spares the
  -- caller, a blocked pair and a closed game, and swallows its own failure, so nothing here can refuse the verb that fired it.
  if tg_op = 'INSERT' then
    perform public.hr_social_nudge(new.reserved_for, new.user_id);
  else
    perform public.hr_social_nudge(old.reserved_for, old.user_id);
    perform public.hr_social_nudge(old.user_id, old.reserved_for);
  end if;
  return null;
end $fn$;

-- ── §2 THE TRIGGERS: a reserved row only (the WHEN keeps the open book free of any call) ──────────────
create or replace trigger hr_offer_nudge_arrive after insert on public.market_listings
  for each row when (new.reserved_for is not null) execute function public.hr_offer_nudge_trg();
create or replace trigger hr_offer_nudge_leave after delete on public.market_listings
  for each row when (old.reserved_for is not null) execute function public.hr_offer_nudge_trg();

-- ── §3 GRANTS: owner-only ─────────────────────────────────────────────────────────────────────────
do $grants$
declare v_role text;
begin
  revoke all on function public.hr_offer_nudge_trg() from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_offer_nudge_trg() from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────────────────────────────
-- A offers, B (online) and C (closed) are offered to. Each step counts the nudges on each probe inbox.
--   o0  the function executes for no client or engine role; hygiene STRICT; exactly two triggers call it, AFTER, one per event,
--       FOR EACH ROW, each WHEN reserved_for is not null
--   o1  ★ an offer reaches its recipient's inbox once, as 1091's { t:'social' } under event 'social', privately, nothing else in
--       it; never the seller's
--   o2  a listing on the open book, and its cancel, nudge nobody
--   o3  an offer to an account closed in every client (no presence inside 75 s) sends nothing
--   o4  ★ a decline reaches the seller, never the account that declined
--   o5  the seller's cancel reaches the recipient, never the seller
--   o6  the expiry sweep (no caller) reaches both accounts
--   o7  a push failure never fails the offer (probe transport only)
--   o8  a block silences it: a cancel across a block reaches neither account
do $$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-00001095aa01';   -- the seller, online
  c_b constant uuid := '000000c0-0000-4000-a000-00001095aa02';   -- the friend, online
  c_c constant uuid := '000000c0-0000-4000-a000-00001095aa03';   -- a friend whose game is closed
  c_k constant text := '000000c0-0000-4000-b000-00001095';
  c_probe constant text := 'chat:inbox:000000c0-0000-4000-a000-00001095aa0%';
  v_u uuid[] := array['000000c0-0000-4000-a000-00001095aa01', '000000c0-0000-4000-a000-00001095aa02',
                      '000000c0-0000-4000-a000-00001095aa03']::uuid[];
  v_rt text := 'absent';
  v jsonb; v_i int; v_n int; v_txt text; v_m record; v_item text; v_floor bigint; v_lid uuid;
begin
  begin
    -- ── o0: GRANTS AND THE TRIGGERS' SHAPE ───────────────────────────────────
    foreach v_txt in array array['public', 'anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      continue when v_txt <> 'public' and not exists (select 1 from pg_roles where rolname = v_txt);
      if has_function_privilege(v_txt, 'public.hr_offer_nudge_trg()', 'EXECUTE') then
        raise exception 'o0a: % can EXECUTE hr_offer_nudge_trg', v_txt; end if;
    end loop;
    perform public.hr_assert_grant_hygiene(true);
    -- tgtype: 1 = ROW, 2 = BEFORE, 4 = INSERT, 8 = DELETE, 16 = UPDATE, 64 = INSTEAD. Arrive is ROW|INSERT, leave ROW|DELETE.
    select count(*) into v_n from pg_trigger t
     where t.tgrelid = 'public.market_listings'::regclass and not t.tgisinternal and t.tgfoid = 'public.hr_offer_nudge_trg()'::regprocedure;
    if v_n <> 2 then raise exception 'o0b: % trigger(s) on market_listings call hr_offer_nudge_trg, want 2', v_n; end if;
    for v_m in select t.tgname, t.tgtype, pg_get_triggerdef(t.oid) as def from pg_trigger t
                where t.tgrelid = 'public.market_listings'::regclass and t.tgfoid = 'public.hr_offer_nudge_trg()'::regprocedure loop
      if (v_m.tgname = 'hr_offer_nudge_arrive' and (v_m.tgtype <> 5 or v_m.def !~* 'WHEN \(\(new\.reserved_for IS NOT NULL\)\)'))
         or (v_m.tgname = 'hr_offer_nudge_leave' and (v_m.tgtype <> 9 or v_m.def !~* 'WHEN \(\(old\.reserved_for IS NOT NULL\)\)'))
         or v_m.tgname not in ('hr_offer_nudge_arrive', 'hr_offer_nudge_leave') then
        raise exception 'o0c: trigger % is not AFTER, one event, FOR EACH ROW, WHEN reserved_for is not null: %', v_m.tgname, v_m.def; end if;
    end loop;

    -- ── THE TRANSPORT: a probe where realtime is absent (the replay), the real one after a control send ──
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (
        id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
        returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
      v_rt := 'probe';
    elsif to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null and to_regclass('realtime.messages') is not null then
      begin
        perform realtime.send(jsonb_build_object('t', 'hr1095-control'), 'hr1095-control', 'hr1095-control:' || c_a::text, true);
        select count(*) into v_n from realtime.messages where topic = 'hr1095-control:' || c_a::text;
      exception when others then v_n := -1; end;
      if v_n = 1 then v_rt := 'live'; end if;
    end if;
    if v_rt = 'absent' then raise exception 'o-transport: realtime.messages does not round-trip from this session'; end if;

    -- ── the probe players: three accounts, each with a hero; A and B online, C closed; A's Storage holds a tradeable good ──
    select m.item_id, m.floor_each into v_item, v_floor from public.hr_market_items m
     where m.listable and m.floor_each > 1 and m.ceiling_each < 1000000000
       and m.item_id not in (select item_id from public.hr_item_slots) order by m.item_id limit 1;
    if v_item is null then raise exception 'o-fixture: no listable stackable good in the catalogue to offer'; end if;
    update public.hr_market_config set enabled = true, min_level = 1 where only_row;
    for v_i in 1 .. 3 loop
      perform set_config('request.jwt.claim.sub', v_u[v_i]::text, true);
      insert into auth.users (id) values (v_u[v_i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u[v_i], 'Probe Offer ' || chr(64 + v_i))
        on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[v_i], '1095 §4 probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.account_wallet as w (user_id, gold) values (c_a, 1000000)
      on conflict (user_id) do update set gold = excluded.gold;
    insert into public.account_bank (user_id, item_id, qty) values (c_a, v_item, 40)
      on conflict (user_id, item_id) do update set qty = 40;
    insert into public.social_presence (user_id, slot, seen_at) values (c_a, 0, now()), (c_b, 0, now())
      on conflict (user_id) do update set seen_at = now();
    insert into public.social_presence (user_id, slot, seen_at) values (c_c, 0, now() - interval '5 minutes')
      on conflict (user_id) do update set seen_at = excluded.seen_at;
    delete from public.hr_rate_counters where user_id = any (v_u);
    if exists (select 1 from realtime.messages where topic like c_probe) then
      raise exception 'o-fixture: a probe inbox carries rows before the first offer'; end if;

    -- ── o1: AN OFFER ARRIVES ─────────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_offer_send(0, (c_k || '0001')::uuid, v_item, 2, v_floor, c_b::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s offer to B answered %', left(v::text, 300); end if;
    v_lid := (v->'listed'->>'listing_id')::uuid;
    select count(*) into v_n from realtime.messages where topic = public.hr_chat_inbox_topic(c_b);
    if v_n <> 1 then raise exception 'o1a: an offer reached its recipient''s inbox % time(s), want once', v_n; end if;
    select event, payload, private into v_m from realtime.messages where topic = public.hr_chat_inbox_topic(c_b);
    if v_m.event is distinct from 'social' or (v_m.payload - 'id') is distinct from '{"t":"social"}'::jsonb or v_m.private is distinct from true then
      raise exception 'o1b: the offer''s nudge is not 1091''s bare { t:social } under event social, privately: % % %',
        v_m.event, v_m.payload, v_m.private; end if;
    if exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)) then
      raise exception 'o1c: the seller was nudged for its own offer'; end if;

    -- ── o2: THE OPEN BOOK NUDGES NOBODY ──────────────────────────────────────
    delete from realtime.messages where topic like c_probe;
    v := public.hr_market_list(c_a, 0, null, (c_k || '0002')::uuid, 'storage', v_item, 1, v_floor);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s open listing answered %', left(v::text, 300); end if;
    v := public.hr_market_cancel(c_a, 0, (c_k || '0003')::uuid, (v->'listed'->>'listing_id')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s cancel of its open listing answered %', left(v::text, 300); end if;
    if exists (select 1 from realtime.messages where topic like c_probe) then
      raise exception 'o2: a listing on the open book, or its cancel, nudged an account'; end if;

    -- ── o3: A CLOSED GAME HEARS NOTHING ──────────────────────────────────────
    v := public.hr_offer_send(0, (c_k || '0004')::uuid, v_item, 1, v_floor, c_c::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s offer to C answered %', left(v::text, 300); end if;
    if exists (select 1 from realtime.messages where topic like c_probe) then
      raise exception 'o3: an offer to an account open in no client sent a nudge'; end if;

    -- ── o4: A DECLINE REACHES THE SELLER ─────────────────────────────────────
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_offer_decline(0, (c_k || '0005')::uuid, v_lid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: B''s decline answered %', left(v::text, 300); end if;
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)) <> 1 then
      raise exception 'o4a: a decline reached the seller % time(s), want once',
        (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)); end if;
    if exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_b)) then
      raise exception 'o4b: the account that declined was nudged for its own decline'; end if;

    -- ── o5: THE SELLER'S CANCEL REACHES THE RECIPIENT ────────────────────────
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_offer_send(0, (c_k || '0006')::uuid, v_item, 1, v_floor, c_b::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s second offer answered %', left(v::text, 300); end if;
    v_lid := (v->'listed'->>'listing_id')::uuid;
    delete from realtime.messages where topic like c_probe;
    v := public.hr_market_cancel(c_a, 0, (c_k || '0007')::uuid, v_lid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s cancel of its offer answered %', left(v::text, 300); end if;
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b)) <> 1
       or exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)) then
      raise exception 'o5: a cancel did not reach the recipient exactly once, or reached the seller that cancelled'; end if;

    -- ── o6: THE SWEEP, WITH NO CALLER, REACHES BOTH ──────────────────────────
    v := public.hr_offer_send(0, (c_k || '0008')::uuid, v_item, 1, v_floor, c_b::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s third offer answered %', left(v::text, 300); end if;
    v_lid := (v->'listed'->>'listing_id')::uuid;
    delete from realtime.messages where topic like c_probe;
    update public.market_listings set expires_at = now() - interval '1 second' where id = v_lid;
    perform set_config('request.jwt.claim.sub', '', true);
    v_n := public.hr_market_expire(200, c_a);   -- scoped to the probe seller: a self-check never sweeps a real listing
    if v_n < 1 or exists (select 1 from public.market_listings where id = v_lid) then
      raise exception 'o-fixture: the sweep did not send the expired offer home (% returned)', v_n; end if;
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)) <> 1
       or (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b)) <> 1 then
      raise exception 'o6: an expired offer did not reach both accounts once each'; end if;

    -- ── o7: A PUSH FAILURE NEVER FAILS THE OFFER (probe transport only) ─────
    if v_rt = 'probe' then
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true)
        returns void language plpgsql as 'begin raise exception ''probe transport down''; end';
      perform set_config('request.jwt.claim.sub', c_a::text, true);
      begin
        v := public.hr_offer_send(0, (c_k || '0009')::uuid, v_item, 1, v_floor, c_b::text);
      exception when others then
        raise exception 'o7: a failing push failed the offer itself (%)', sqlerrm;
      end;
      if coalesce(v->>'ok', '') <> 'true'
         or not exists (select 1 from public.market_listings where id = (v->'listed'->>'listing_id')::uuid and reserved_for = c_b) then
        raise exception 'o7: a failing push failed the offer itself: %', left(v::text, 300); end if;
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true)
        returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    end if;

    -- ── o8: A BLOCK SILENCES IT ──────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_offer_send(0, (c_k || '0010')::uuid, v_item, 1, v_floor, c_b::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s offer before the block answered %', left(v::text, 300); end if;
    v_lid := (v->'listed'->>'listing_id')::uuid;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_block_set(c_a::text, true);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: B''s block answered %', v; end if;
    delete from realtime.messages where topic like c_probe;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_market_cancel(c_a, 0, (c_k || '0011')::uuid, v_lid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'o-fixture: A''s cancel across the block answered %', left(v::text, 300); end if;
    if exists (select 1 from realtime.messages where topic like c_probe) then
      raise exception 'o8: a cancel across a block nudged an account (the blocked player''s screen learns of it at once)'; end if;
    perform set_config('request.jwt.claim.sub', '', true);

    raise exception 'hr1095-selfcheck-ok';
  exception when others then
    if sqlerrm <> 'hr1095-selfcheck-ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = any (v_u))
     or exists (select 1 from public.market_listings where user_id = any (v_u) or reserved_for = any (v_u)) then
    raise exception 'o-leak: §4 left a probe row behind'; end if;
  raise notice '1095-offer-nudge: self-check passed (transport %), every probe rolled back', v_rt;
end $$;
