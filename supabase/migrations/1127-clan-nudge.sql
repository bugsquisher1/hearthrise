-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1127-clan-nudge.sql — A CLAN INVITE AND A REMOVAL REACH THE OTHER PLAYER'S OPEN SCREEN AT ONCE
--   (lane/qa15-social, systems-engineer, 2026-12-04; QA pass 15 player B: a clan invite showed no toast, chat line or badge (2 of 2), and a
--   removed member got no word, its Clan chat tab stood until a reload and a line sent there answered "Not in a clan" (1 of 1)).
--
-- STATUS: supabase/migration-notes/1127-clan-nudge.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base. It restates no body: one owner-only sender,
--   one trigger function and two AFTER triggers. hr_chat_inbox_topic is 2026-12-26-chat-broadcast.sql's, hr_social_name and
--   hr_social_blocked are the social pass's, the online window is 1091-social-nudge.sql's (75 s, hr_social_state's c_online).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none. The client half (src/social/realtime.js `clan`, src/social/social-session.js onClan, src/shell/clan-watch.js) rides the same
--   release, either order safe: a client without it ignores the new event (realtime.js listens for none it does not name); before this
--   apply the new client hears none and still heals a stale Clan tab on a not_in_clan answer (chat-store.js).
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────────────────────────────
-- §1 hr_clan_nudge(p_user, p_other, p_payload), owner-only: ONE event 'clan' on p_user's private inbox topic (chat:inbox:<uid>, the topic
--    every open client already holds). The payload is server-written words, never state anything can spend:
--      { t:'clan', kind:'invite', clan, tag, clan_id, by }    an invite stands for p_user (its Accept is the client's ordinary join verb,
--                                                             which the server decides afresh)
--      { t:'clan', kind:'removed', clan, tag, by }            p_user was removed from that clan by `by`
--    Names are read at push time (hr_social_name, the clans row), never a client string. Sent only when realtime exists, p_user is not the
--    caller, the two accounts are not blocked either way, and p_user is online (social_presence inside 75 s). Its whole body is inside one
--    exception block: a push failure never fails the clan verb.
-- §2 THE TRIGGERS, the one place every path passes:
--      clan_invites AFTER INSERT OR UPDATE   a live invite (not accepted, not revoked) that is new or renewed (created_at moved: hr_clan_invite
--                                            upserts a standing invite): the invited account, from the inviter. A RENEWAL tells again
--                                            only when the invite it renews is 10 minutes old or more (Security part D, D-3: an officer's
--                                            loop pushed every renewal); hr_clan_invite_decline (1129-clan-review-d.sql) is the invited's no
--      clan_members AFTER DELETE             a member row gone by ANOTHER account's act (clan_kick): the removed account, from the remover.
--                                            Its own Leave is the caller (§1 spares it); a cascade from a deleted clan names no live clan
--                                            and sends nothing.
-- §3 GRANTS: both functions owner-only.
-- §4 SELF-CHECK, executed and rolled back.
--
-- ── EXPLOIT SURFACE DELTA ──────────────────────────────────────────────────────────────────────────
-- No new client verb, grant, table or column. The inbox's receive-only policy pins chat:inbox:<uid> to its owner. An invite is rate-gated
--   already (hr_rpc_gate clan_invite) and refused across a block before any row; a block pushes nothing either way here too. The payload
--   names a clan and a hero the invitee could already read on hr_clan_roster.
--
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────────────────────────────
-- realtime.send inserts into realtime.messages inside the verb's transaction: a rolled-back verb sends nothing. No lock beyond the row the
--   trigger fired on. A second apply: create or replace, drop trigger if exists.
--
-- ── COST AT 100x PLAYERS ───────────────────────────────────────────────────────────────────────────
-- None per tick or per settle. Invites and removals are rare; each writes at most one realtime.messages row after two primary-key probes.
--
-- REVERSIBILITY: drop the two triggers, hr_clan_nudge_trg() and hr_clan_nudge(uuid, uuid, jsonb). No column, row or player value is touched.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──────────────────────────────────────────────────────────────────────────────
do $pre$
begin
  if to_regclass('public.clan_invites') is null or to_regclass('public.clan_members') is null or to_regclass('public.clans') is null
     or to_regclass('public.social_presence') is null or to_regprocedure('public.hr_chat_inbox_topic(uuid)') is null
     or to_regprocedure('public.hr_social_blocked(uuid,uuid)') is null or to_regprocedure('public.hr_social_name(uuid)') is null
     or to_regprocedure('public.hr_clan_invite(text)') is null or to_regprocedure('public.clan_kick(uuid,integer)') is null then
    raise exception '1127-clan-nudge §0: the clan tables, social_presence or the social helpers are missing';
  end if;
end $pre$;

-- ── §1 THE NUDGE ──────────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_clan_nudge(p_user uuid, p_other uuid, p_payload jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- CLAN-NUDGE (1127-clan-nudge.sql): the clan's word on p_user's inbox. A courtesy over rows the database already holds: any failure
  -- degrades to "no word" (the Clan window's read still says it), never to a refused clan verb.
  begin
    if p_user is null or p_payload is null then return; end if;
    if auth.uid() is not distinct from p_user then return; end if;
    if p_other is not null and public.hr_social_blocked(p_user, p_other) then return; end if;
    if not exists (select 1 from public.social_presence sp
                    where sp.user_id = p_user and sp.seen_at > now() - interval '75 seconds') then return; end if;
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return; end if;
    perform realtime.send(p_payload || jsonb_build_object('t', 'clan'), 'clan', public.hr_chat_inbox_topic(p_user), true);
  exception when others then
    raise warning 'hr_clan_nudge: not sent to % (%)', p_user, sqlerrm;
  end;
end $fn$;

-- ── §2 THE TRIGGERS ───────────────────────────────────────────────────────────────────────────────
create or replace function public.hr_clan_nudge_trg()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  -- A RENEWAL'S COOLDOWN (pre-EA Security review part D, D-3, lane/sec-fix-d 2026-12-04): an officer looping hr_clan_invite renewed the
  -- standing invite 12 times a minute and each renewal pushed an alert with Accept. A renewal tells again only once the invite it renews
  -- is this old; the invited account says no with hr_clan_invite_decline (1129-clan-review-d.sql).
  c_renew constant interval := interval '10 minutes';
  v_c public.clans%rowtype; v_by uuid;
begin
  -- CLAN-NUDGE (1127-clan-nudge.sql): an invite new or renewed tells the invited; a member removed by another tells the removed.
  if tg_table_name = 'clan_invites' then
    if new.accepted_at is not null or new.revoked_at is not null then return null; end if;
    if tg_op = 'UPDATE' and (old.created_at is not distinct from new.created_at or old.created_at > now() - c_renew) then return null; end if;
    select * into v_c from public.clans where id = new.clan_id;
    if v_c.id is null then return null; end if;
    perform public.hr_clan_nudge(new.user_id, new.invited_by, jsonb_build_object('kind', 'invite', 'clan', v_c.name, 'tag', v_c.tag,
      'clan_id', v_c.id, 'by', public.hr_social_name(new.invited_by)));
  else
    v_by := auth.uid();
    if v_by is null or v_by = old.user_id then return null; end if;
    select * into v_c from public.clans where id = old.clan_id;
    if v_c.id is null then return null; end if;
    perform public.hr_clan_nudge(old.user_id, v_by, jsonb_build_object('kind', 'removed', 'clan', v_c.name, 'tag', v_c.tag,
      'by', public.hr_social_name(v_by)));
  end if;
  return null;
end $fn$;

drop trigger if exists hr_clan_nudge_invite on public.clan_invites;
create trigger hr_clan_nudge_invite after insert or update on public.clan_invites
  for each row execute function public.hr_clan_nudge_trg();
drop trigger if exists hr_clan_nudge_removed on public.clan_members;
create trigger hr_clan_nudge_removed after delete on public.clan_members
  for each row execute function public.hr_clan_nudge_trg();

-- ── §3 GRANTS: owner-only ─────────────────────────────────────────────────────────────────────────
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_clan_nudge(uuid,uuid,jsonb)', 'public.hr_clan_nudge_trg()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then
        execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────────────────────────────
-- A founds and leads a clan; B (online) and D (closed) are invited; B joins and A removes B.
--   k0  grants: no client or engine role may execute either function; hygiene STRICT
--   k1  ★ an invite reaches the invited account's inbox once, as { t:'clan', kind:'invite' } under event 'clan', privately, naming the clan
--       and the inviter; never the inviter's
--   k2  renewals inside the cooldown tell nothing, one after it tells once (amended for Security D-3: k2a required every renewal to
--       push); an account closed in every client gets none
--   k3  ★ a removal reaches the removed account, naming the clan and the remover; a member's own Leave tells nobody
--   k4  a push failure never fails the clan verb (probe transport only)
do $$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-00001127aa01';
  c_b constant uuid := '000000c0-0000-4000-a000-00001127aa02';
  c_d constant uuid := '000000c0-0000-4000-a000-00001127aa04';
  v_u uuid[] := array['000000c0-0000-4000-a000-00001127aa01', '000000c0-0000-4000-a000-00001127aa02',
                      '000000c0-0000-4000-a000-00001127aa04']::uuid[];
  v_rt text := 'absent';
  v jsonb; v_i int; v_n int; v_txt text; v_m record; v_clan uuid; v_price bigint;
begin
  begin
    -- ── k0: GRANTS ───────────────────────────────────────────────────────────
    foreach v_txt in array array['public', 'anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      continue when v_txt <> 'public' and not exists (select 1 from pg_roles where rolname = v_txt);
      if has_function_privilege(v_txt, 'public.hr_clan_nudge(uuid,uuid,jsonb)', 'EXECUTE')
         or has_function_privilege(v_txt, 'public.hr_clan_nudge_trg()', 'EXECUTE') then
        raise exception 'k0: % can EXECUTE hr_clan_nudge or its trigger function', v_txt; end if;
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
        perform realtime.send(jsonb_build_object('t', 'hr1127-control'), 'hr1127-control', 'hr1127-control:' || c_a::text, true);
        select count(*) into v_n from realtime.messages where topic = 'hr1127-control:' || c_a::text;
      exception when others then v_n := -1; end;
      if v_n = 1 then v_rt := 'live'; end if;
    end if;
    if v_rt = 'absent' then raise exception 'k-transport: realtime.messages does not round-trip from this session'; end if;

    -- ── the probe players: three accounts, each with a hero; A and B online, D closed ──
    for v_i in 1 .. 3 loop
      perform set_config('request.jwt.claim.sub', v_u[v_i]::text, true);
      insert into auth.users (id) values (v_u[v_i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u[v_i], 'Probe Clan ' || chr(64 + v_i))
        on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[v_i], '1127 §4 probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'k-fixture: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.social_presence (user_id, slot, seen_at) values (c_a, 0, now()), (c_b, 0, now()), (c_d, 0, now() - interval '5 minutes')
      on conflict (user_id) do update set seen_at = excluded.seen_at;
    delete from public.hr_rate_counters where user_id = any (v_u);
    -- A's clan, written as the owner (the founding verb's money path is 1041's own check)
    insert into public.clans (name, tag, created_by, join_policy) values ('Zq Nudge Hall', 'ZQN', c_a, 'invite') returning id into v_clan;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, c_a, 'leader');

    -- ── k1: AN INVITE ────────────────────────────────────────────────────────
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_clan_invite(c_b::text);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'k-fixture: A''s invite answered %', v; end if;
    select count(*) into v_n from realtime.messages where topic = public.hr_chat_inbox_topic(c_b) and event = 'clan';
    if v_n <> 1 then raise exception 'k1a: an invite reached the invited account''s inbox % time(s), expected once', v_n; end if;
    select event, payload, private into v_m from realtime.messages where topic = public.hr_chat_inbox_topic(c_b) and event = 'clan';
    if v_m.payload->>'t' is distinct from 'clan' or v_m.payload->>'kind' is distinct from 'invite' or v_m.payload->>'clan' is distinct from 'Zq Nudge Hall'
       or v_m.payload->>'tag' is distinct from 'ZQN' or v_m.payload->>'clan_id' is distinct from v_clan::text
       or v_m.payload->>'by' is distinct from public.hr_social_name(c_a) or v_m.private is distinct from true then
      raise exception 'k1b: the invite''s word reads % (private %)', v_m.payload, v_m.private; end if;
    if exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_a) and event = 'clan') then
      raise exception 'k1c: the inviter was told of its own invite'; end if;

    -- ── k2: A RENEWED INVITE, AND A CLOSED GAME ───────────────────────────────
    -- k2a (Security part D, D-3): a renewal inside the cooldown pushes nothing, however often; one after it pushes once.
    --     now() is one instant inside this transaction, so each renewal first steps the standing invite back a second (an update of
    --     created_at, which the trigger reads as a renewal too): without the cooldown every step and every renewal pushes.
    delete from realtime.messages where topic = public.hr_chat_inbox_topic(c_b);
    delete from public.hr_rate_counters where user_id = any (v_u);
    for v_i in 1 .. 5 loop
      update public.clan_invites set created_at = created_at - interval '1 second' where user_id = c_b and clan_id = v_clan
         and accepted_at is null and revoked_at is null;
      v := public.hr_clan_invite(c_b::text);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'k-fixture: A''s renewal answered %', v; end if;
    end loop;
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b) and event = 'clan') <> 0 then
      raise exception 'k2a: % renewals inside the cooldown pushed % time(s), want none (part-d D-3: an officer''s loop alerted every renewal)', 5,
        (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b) and event = 'clan'); end if;
    update public.clan_invites set created_at = now() - interval '1 hour' where user_id = c_b and clan_id = v_clan
       and accepted_at is null and revoked_at is null;   -- an older invite stands
    v := public.hr_clan_invite(c_b::text);
    update public.clan_invites set created_at = created_at - interval '1 second' where user_id = c_b and clan_id = v_clan
       and accepted_at is null and revoked_at is null;   -- and one more renewal at once, a new instant
    v := public.hr_clan_invite(c_b::text);
    if (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b) and event = 'clan') <> 1 then
      raise exception 'k2a: a renewal after the cooldown (and one more at once) pushed % time(s), want once',
        (select count(*) from realtime.messages where topic = public.hr_chat_inbox_topic(c_b) and event = 'clan'); end if;
    v := public.hr_clan_invite(c_d::text);
    if exists (select 1 from realtime.messages where topic = public.hr_chat_inbox_topic(c_d)) then
      raise exception 'k2b: an account closed in every client was pushed to'; end if;

    -- ── k3: A REMOVAL, AND A LEAVE ───────────────────────────────────────────
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, c_b, 'member');
    update public.clan_invites set accepted_at = now() where user_id = c_b and clan_id = v_clan;
    delete from realtime.messages where topic = public.hr_chat_inbox_topic(c_b);
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = any (v_u);
    v := public.clan_kick(c_b, 0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'k-fixture: A''s removal of B answered %', v; end if;
    select payload into v_m from realtime.messages where topic = public.hr_chat_inbox_topic(c_b) and event = 'clan';
    if v_m.payload is null or v_m.payload->>'kind' is distinct from 'removed' or v_m.payload->>'clan' is distinct from 'Zq Nudge Hall'
       or v_m.payload->>'by' is distinct from public.hr_social_name(c_a) then
      raise exception 'k3a: the removed member was told %', v_m.payload; end if;
    insert into public.clan_members (clan_id, user_id, role) values (v_clan, c_b, 'member');
    delete from realtime.messages where topic = public.hr_chat_inbox_topic(c_b);
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.clan_members where user_id = c_b;   -- B's own Leave, as clan_leave writes it
    if exists (select 1 from realtime.messages where event = 'clan' and topic in (public.hr_chat_inbox_topic(c_a), public.hr_chat_inbox_topic(c_b))) then
      raise exception 'k3b: a member''s own Leave told someone'; end if;

    -- ── k4: A PUSH FAILURE NEVER FAILS THE VERB (probe transport only) ─────────
    if v_rt = 'probe' then
      create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true)
        returns void language plpgsql as 'begin raise exception ''hr1127 probe: transport down''; end';
      perform set_config('request.jwt.claim.sub', c_a::text, true);
      delete from public.hr_rate_counters where user_id = any (v_u);
      update public.clan_invites set revoked_at = now() where user_id = c_b and clan_id = v_clan and accepted_at is null and revoked_at is null;
      v := public.hr_clan_invite(c_b::text);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'k4: a push failure failed the invite: %', v; end if;
    end if;

    raise exception 'hr1127-selfcheck-ok';
  exception when others then
    if sqlerrm <> 'hr1127-selfcheck-ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
end $$;
