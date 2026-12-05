-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1091-social-nudge.sql — A FRIEND REQUEST, AN ANSWER OR A REMOVAL REACHES THE OTHER PLAYER'S OPEN SCREEN AT ONCE
--   (lane/a29-social, systems-engineer, 2026-11-29; the audit of 2026-11-29, tools/qa/audit-2026-11-29/RANKED.md R-17, party P-09).
--
-- STATUS: supabase/migration-notes/1091-social-nudge.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on set/v0.2.144. It restates no body: it adds one
--   owner-only sender, one trigger function and two AFTER triggers. hr_chat_inbox_topic is 2026-12-26-chat-broadcast.sql's.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. The client half (src/social/realtime.js `social`, src/social/social-session.js) rides the same release, either order
--   safe: a client without it ignores the new event (it listens for none it does not name) and reads at its 30 s poll, as before;
--   before this apply the new client hears no nudge and reads at its poll, as before.
--
-- ── THE BUG (party persona P-09; C-12 downstream) ──────────────────────────────────────────────────
-- Edrin pressed Add friend on Brenna: "Request sent". Brenna's screen said nothing, and Edrin's "Sent requests" read "Waiting for an
--   answer" on. Played on the local world (two accounts, 2026-11-29): the ask reached the other screen after 28.8 s and the accept came
--   back after 27.4 s, each only at that client's next social poll (CHAT_LIMITS.friendsPollMs, 30 s; 55 s with the page hidden). The
--   friend tables are written by the asker's RPC and read by the other player's poll; nothing tells the other player's open client.
--   A player who looks within a few seconds sees nothing arrive, so a friend outside the party never becomes one and sees nothing.
--
-- ── THE FIX (the contract) ─────────────────────────────────────────────────────────────────────────
-- §1 hr_social_nudge(p_user, p_other), owner-only: ONE { t:'social' } under event 'social' on p_user's private inbox topic
--    (hr_chat_inbox_topic: chat:inbox:<uid>, the topic every open client already holds for its whispers and party lines). It carries NO
--    state: it says "read yourself", and the client answers with one hr_social_state (coalesced, CHAT_LIMITS.friendsNudgeGapMs), so
--    nothing in it can disagree with the server. Sent only when realtime exists, p_user is not the caller (its client re-reads itself:
--    src/social/friends.js _settled), the two accounts are not blocked either way (a block pushes nothing to anyone), and p_user is online
--    (social_presence seen inside 75 s, hr_social_state's c_online). Its whole body is inside one exception block: a push failure never
--    fails the friend verb.
-- §2 AFTER INSERT OR DELETE triggers on friend_requests and friend_links, the one place every path passes (hr_friend_request,
--    hr_friend_answer, hr_friend_remove, hr_block_set, hr_friend_link_redeem, an account purge's cascade, a future verb): each row nudges
--    both accounts it names; §1 spares the caller.
--      ask (request INSERT)                  the asked account: its "X sent a friend request" alert (src/shell/social-watch.js)
--      answer / withdraw (request DELETE)    the other account: the Sent requests row or the alert goes
--      accept / friend link (link INSERT)    the other account: the friend shows
--      remove (link DELETE)                  the other account: the friend goes
-- §3 GRANTS: both functions owner-only.
-- §4 SELF-CHECK, executed and rolled back.
--
-- ── EXPLOIT SURFACE DELTA ──────────────────────────────────────────────────────────────────────────
-- No new client verb, grant, table or column. The inbox's receive-only policy (hr_realtime_policies, hr_chat_receive) already pins
--   chat:inbox:<uid> to its owner by equality; the nudge names nobody and carries nothing. A griefer's asks are rate-gated already
--   (hr_friend_request: social:write 20 a minute, 50 open asks); each buys at most one hr_social_state on the target's open client,
--   coalesced to one per 4 s, inside the target's own social:read limit. A blocked pair gets no push either way, and an ask across a
--   block is refused before any row (hr_friend_request), so a block is never announced by a push.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────────────────────────────
-- realtime.send inserts into realtime.messages inside the verb's transaction: a rolled-back verb sends nothing, and a committed one is
--   read by the client after its commit. No lock beyond the row the trigger fired on. An accept is a request DELETE and a link INSERT
--   (two nudges to the asker in one transaction): the client reads once for both. A second apply: create or replace, drop trigger if exists.
--
-- ── COST AT 100x PLAYERS ───────────────────────────────────────────────────────────────────────────
-- None per tick or per settle. Friend verbs are rare (a player's few a day); each row writes at most two realtime.messages rows, and
--   one primary-key probe of social_presence and one of chat_blocks per account. An account purge sends one per online friend.
--
-- REVERSIBILITY: drop the two triggers, hr_social_nudge_trg() and hr_social_nudge(uuid, uuid). No column, row or player value is touched;
--   the clients read at their poll again.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──────────────────────────────────────────────────────────────────────────────
do $pre$
begin
  if to_regclass('public.friend_requests') is null or to_regclass('public.friend_links') is null or to_regclass('public.social_presence') is null
     or to_regprocedure('public.hr_chat_inbox_topic(uuid)') is null or to_regprocedure('public.hr_social_blocked(uuid,uuid)') is null then
    raise exception '1091-social-nudge §0: the friend tables, social_presence, hr_chat_inbox_topic or hr_social_blocked is missing';
  end if;
end $pre$;

-- ── §1 THE NUDGE ──────────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_social_nudge(p_user uuid, p_other uuid)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- SOCIAL-NUDGE (1091-social-nudge.sql): "read yourself" on p_user's inbox. A push is a courtesy over rows the database already holds:
  -- any failure degrades to "no nudge" (the next poll heals it), never to a refused friend verb.
  begin
    if p_user is null then return; end if;
    -- The acting client re-reads its own account (src/social/friends.js _settled).
    if auth.uid() is not distinct from p_user then return; end if;
    -- A block pushes nothing, either way.
    if p_other is not null and public.hr_social_blocked(p_user, p_other) then return; end if;
    -- Online for its friends: seen inside hr_social_state's c_online. A closed game hears it at its next read.
    if not exists (select 1 from public.social_presence sp
                    where sp.user_id = p_user and sp.seen_at > now() - interval '75 seconds') then return; end if;
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return; end if;
    perform realtime.send(jsonb_build_object('t', 'social'), 'social', public.hr_chat_inbox_topic(p_user), true);
  exception when others then
    raise warning 'hr_social_nudge: not sent to % (%)', p_user, sqlerrm;
  end;
end $fn$;

-- ── §2 THE TRIGGERS ───────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_social_nudge_trg()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_a uuid; v_b uuid;
begin
  -- SOCIAL-NUDGE (1091-social-nudge.sql): both accounts the changed row names; hr_social_nudge spares the caller and a blocked pair.
  if tg_table_name = 'friend_requests' then
    if tg_op = 'DELETE' then v_a := old.from_id; v_b := old.to_id; else v_a := new.from_id; v_b := new.to_id; end if;
  else
    if tg_op = 'DELETE' then v_a := old.user_lo; v_b := old.user_hi; else v_a := new.user_lo; v_b := new.user_hi; end if;
  end if;
  perform public.hr_social_nudge(v_a, v_b);
  perform public.hr_social_nudge(v_b, v_a);
  return null;
end $fn$;

drop trigger if exists hr_social_nudge_request on public.friend_requests;
create trigger hr_social_nudge_request after insert or delete on public.friend_requests
  for each row execute function public.hr_social_nudge_trg();
drop trigger if exists hr_social_nudge_link on public.friend_links;
create trigger hr_social_nudge_link after insert or delete on public.friend_links
  for each row execute function public.hr_social_nudge_trg();

-- ── §3 GRANTS: owner-only ─────────────────────────────────────────────────────────────────────────
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_social_nudge(uuid,uuid)', 'public.hr_social_nudge_trg()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then
        execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────────────────────────────
-- A asks, B (online) and C (online) are asked, D is closed. Each step counts the social nudges on each inbox.
--   n0  grants: no client or engine role may execute either function; hygiene STRICT
--   n1  ★ an ask reaches the asked account's inbox once, as { t:'social' } under event 'social', privately; never the asker's
--   n2  ★ an accept reaches the asker; never the account that answered
--   n3  a withdraw and a removal reach the other account; a decline reaches the asker
--   n4  an account closed in every client (no presence inside 75 s) gets none
--   n5  a block pushes nothing to either account, and the friendship it ends is gone
--   n6  a push failure never fails the friend verb (probe transport only)
do $$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-00001091aa01';
  c_b constant uuid := '000000c0-0000-4000-a000-00001091aa02';
  c_c constant uuid := '000000c0-0000-4000-a000-00001091aa03';
  c_d constant uuid := '000000c0-0000-4000-a000-00001091aa04';
  v_u uuid[] := array['000000c0-0000-4000-a000-00001091aa01', '000000c0-0000-4000-a000-00001091aa02',
                      '000000c0-0000-4000-a000-00001091aa03', '000000c0-0000-4000-a000-00001091aa04']::uuid[];
  v_rt text := 'absent';
  v jsonb; v_i int; v_n int; v_txt text; v_m record;
begin
  begin
    -- ── n0: GRANTS ───────────────────────────────────────────────────────────
    foreach v_txt in array array['public', 'anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      continue when v_txt <> 'public' and not exists (select 1 from pg_roles where rolname = v_txt);
      if has_function_privilege(v_txt, 'public.hr_social_nudge(uuid,uuid)', 'EXECUTE')
         or has_function_privilege(v_txt, 'public.hr_social_nudge_trg()', 'EXECUTE') then
        raise exception 'n0: % can EXECUTE hr_social_nudge or its trigger function', v_txt; end if;
    end loop;
    perform public.hr_assert_grant_hygiene(true);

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
        perform realtime.send(jsonb_build_object('t', 'hr1091-control'), 'hr1091-control', 'hr1091-control:' || c_a::text, true);
        select count(*) into v_n from realtime.messages where topic = 'hr1091-control:' || c_a::text;
      exception when others then v_n := -1; end;
      if v_n = 1 then v_rt := 'live'; end if;
    end if;
    if v_rt = 'absent' then raise exception 'n-transport: realtime.messages does not round-trip from this session'; end if;

    -- ── the probe players: four accounts, each with a hero; A, B and C online, D closed ──
    for v_i in 1 .. 4 loop
      perform set_config('request.jwt.claim.sub', v_u[v_i]::text, true);
      insert into auth.users (id) values (v_u[v_i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u[v_i], 'Probe Nudge ' || chr(64 + v_i))
        on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[v_i], '1091 §4 probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'n-fixture: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.social_presence (user_id, slot, seen_at) select u, 0, now() from unnest(v_u[1:3]) u
      on conflict (user_id) do update set seen_at = now();
    insert into public.social_presence (user_id, slot, seen_at) values (c_d, 0, now() - interval '5 minutes')
      on conflict (user_id) do update set seen_at = excluded.seen_at;
    delete from public.hr_rate_counters where user_id = any (v_u);
    if exists (select 1 from realtime.messages where topic = any (array(select public.hr_chat_inbox_topic(u) from unnest(v_u) u))) then
      raise exception 'n-fixture: a probe inbox carries rows before the first ask'; end if;

    -- ── n1: AN ASK ───────────────────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_friend_request(c_b::text);
    if v->>'state' is distinct from 'requested' then raise exception 'n-fixture: A''s ask answered %', v; end if;
    select count(*) into v_n from realtime.messages where topic = public.hr_chat_inbox_topic(c_b);
    if v_n <> 1 then raise exception 'n1a: an ask reached the asked account''s inbox % time(s), expected once', v_n; end if;
    select event, payload, private into v_m from realtime.messages where topic = public.hr_chat_inbox_topic(c_b);
    if v_m.event is distinct from 'social' or (v_m.payload - 'id') is distinct from '{"t":"social"}'::jsonb or v_m.private is distinct from true then
      raise exception 'n1b: the nudge is not { t:social } under event social, privately: % % %', v_m.event, v_m.payload, v_m.private; end if;
    if exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)) then
      raise exception 'n1c: the asker was nudged for its own ask'; end if;

    -- ── n2: AN ACCEPT ────────────────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_friend_answer(c_a::text, true);
    if v->>'state' is distinct from 'friends' then raise exception 'n-fixture: B''s accept answered %', v; end if;
    if not exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_a) and event = 'social') then
      raise exception 'n2a: an accept never reached the asker (its Sent requests reads Waiting until its poll)'; end if;
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b)) <> 1 then
      raise exception 'n2b: the account that answered was nudged for its own answer'; end if;

    -- ── n3: A REMOVAL, A WITHDRAW, A DECLINE ─────────────────────────────────
    delete from realtime.messages where topic like 'chat:inbox:000000c0-0000-4000-a000-00001091aa0%';
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_friend_remove(c_b::text);
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b)) <> 1
       or exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)) then
      raise exception 'n3a: a removal did not reach the removed friend exactly once, or reached the remover'; end if;
    v := public.hr_friend_request(c_c::text);
    v := public.hr_friend_remove(c_c::text);
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_c)) <> 2 then
      raise exception 'n3b: an ask then its withdraw reached the asked account % time(s), expected twice',
        (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_c)); end if;
    v := public.hr_friend_request(c_c::text);
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    v := public.hr_friend_answer(c_a::text, false);
    if v->>'state' is distinct from 'declined' or not exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_a)) then
      raise exception 'n3c: a decline never reached the asker: %', v; end if;

    -- ── n4: A CLOSED GAME HEARS NOTHING ──────────────────────────────────────
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_friend_request(c_d::text);
    if v->>'state' is distinct from 'requested' then raise exception 'n-fixture: the ask to D answered %', v; end if;
    if exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_d)) then
      raise exception 'n4: an account open in no client was nudged'; end if;

    -- ── n5: A BLOCK PUSHES NOTHING ───────────────────────────────────────────
    v := public.hr_friend_request(c_b::text);
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_friend_answer(c_a::text, true);
    delete from realtime.messages where topic like 'chat:inbox:000000c0-0000-4000-a000-00001091aa0%';
    v := public.hr_block_set(c_a::text, true);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_social_friends(c_a, c_b) then raise exception 'n-fixture: B''s block answered %', v; end if;
    if exists (select 1 from realtime.messages where topic in (public.hr_chat_inbox_topic(c_a), public.hr_chat_inbox_topic(c_b))) then
      raise exception 'n5: a block pushed a nudge (the blocked player''s screen learns of it at once)'; end if;

    -- ── n6: A PUSH FAILURE NEVER FAILS THE VERB (probe transport only) ──────
    if v_rt = 'probe' then
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true)
        returns void language plpgsql as 'begin raise exception ''probe transport down''; end';
      perform set_config('request.jwt.claim.sub', c_c::text, true);
      begin
        v := public.hr_friend_request(c_b::text);
      exception when others then
        raise exception 'n6: a failing push failed the ask itself (%)', sqlerrm;
      end;
      if v->>'state' is distinct from 'requested' or not exists (select 1 from public.friend_requests where from_id = c_c and to_id = c_b) then
        raise exception 'n6: a failing push failed the ask itself: %', v; end if;
    end if;
    perform set_config('request.jwt.claim.sub', '', true);

    raise exception 'hr1091-selfcheck-ok';
  exception when others then
    if sqlerrm <> 'hr1091-selfcheck-ok' then raise; end if;
  end;
  raise notice '1091-social-nudge: self-check passed (transport %), every probe rolled back', v_rt;
end $$;
