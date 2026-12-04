-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1126-frame-at-commit.sql — A PUSHED FRAME CARRIES ONLY COMMITTED STATE: A WRITER'S FRAME LEAVES AT ITS COMMIT,
--   BUILT FROM WHAT THE TRANSACTION LEFT, NEVER FROM THE MIDDLE OF A VERB (lane/qa14-server, backend-architect, 2026-12-04; QA pass 14).
--
-- STATUS: supabase/migration-notes/1126-frame-at-commit.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1076-frame-delta.sql, whose hr_frame_send it restates (PINNED in §0),
--   and after every file on its base. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
-- EDGE: none. CLIENT: none (a frame is the same message, sent later in the same transaction, carrying the state the client would
--   otherwise read on its next load).
--
-- ── THE BUG (QA pass 14) ─────────────────────────────────────────────────────
-- A dropped +2 h press on a party showed "Brannoc 82,044, Oswin 54,696" with stamina unchanged. hr_time_buy's party path (1090) calls
-- hr_apply for each hero, then writes that hero's pool. hr_apply pushed the hero's frame at its own end (2026-09-23's call site), so
-- Brannoc's frame carried the purse after HIS price only and his pool before the block, Oswin's the purse after both prices and her pool
-- before it. Realtime delivers a message only once its transaction commits, but its payload is fixed when realtime.send runs: two
-- half-written states, delivered as truth. The answer carried the whole state; with the answer lost, the frames were all the screen had
-- (CLAUDE.md §6: the browser never says one thing while the server says another).
--
-- ── THE CLASS, SWEPT ──────────────────────────────────────────────────────────
-- A state frame is sent by hr_frame_send, called from exactly two places (catalog, §5(f)): hr_apply's call site and the instance settle's
-- commit point (hr_hunt_apply_instance, after its member loop and the instance row: a settle's own last write). Every other realtime.send
-- carries no hero state (the nudges, {t:'nudge'} / {t:'social'}, and chat lines). hr_apply is called by 42 functions on the chain end
-- (measured on the replay), and a verb that writes after it (the party block and a lone block's pool, the carry-on's Storage draw, the
-- company start, the party verbs ...) or calls it for several heroes pushed a half state. Fixing them verb by verb would leave the next
-- verb to repeat it, so the fix is where the frame is built: hr_apply's frame waits for the COMMIT, and is built then.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_frame_mark (TRIGGER, immediate, AFTER UPDATE ON player_state, WHEN the version moved and no instance member loop is running
--      (hr.frame_defer unset)): the transaction's hr.frame_due records the hero AT the version it moved to (',<user>:<slot>=<v>,...',
--      transaction-local, the hero's newest bump replacing its older one).
-- §2 hr_frame_commit (CONSTRAINT TRIGGER, DEFERRABLE INITIALLY DEFERRED, same event and WHEN): at COMMIT, after the transaction's last
--      statement, a hero its writer asked a frame for (hr.frame_asked) and not yet framed this transaction (hr.frame_sent) gets ONE frame,
--      hr_frame_send(user, slot, null): a fresh hr_state_of of the committed state, frame = its version. The whole body is inside an
--      exception block: a push failure never fails a COMMIT.
-- §3 hr_frame_send RESTATED (1076's body, one gate added after the defer): an envelope handed in AT the version hr_frame_mark recorded for
--      that hero is hr_apply's own answer from the middle of its transaction (hr_apply bumps the version, projects, and hands the
--      projection here): the hero is ASKED (hr.frame_asked) and left for the commit. Every other call sends as before: the instance's
--      commit point (its members' writes ran under hr.frame_defer, so none is recorded; its asker's projection is past any recorded
--      version), the commit hook (no envelope) and a direct call (no envelope).
-- So the set of frames is the set hr_apply's call site and the instance sent before; only WHEN and FROM WHAT the hr_apply ones are built
-- moved. A version bump nobody asked a frame for (a direct `version = version + 1`) still sends none, as before.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The commit hook runs inside the writer's transaction, before its locks go: the hero's player_state row (every hook fires on an UPDATE
--   of it) and whatever the verb held. hr_frame_delta's memo row lock is taken by a writer holding that hero's row, so two commits can
--   never contend for one memo; a rebase deletes one row. A sub-transaction that rolls back takes its marks (GUC nest levels) and its
--   queued events (after-trigger events of an aborted sub-transaction are discarded) with it: a refused write asks no frame.
-- Replays: a replayed key writes no version, so it marks nothing and sends nothing (unchanged).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None. No client verb, grant, table, column or policy. Two trigger functions revoked from every role (a trigger needs none); the frame
--   is still a copy of committed state on the hero's own private topic, gated by hr_frame_wanted as before. hr.frame_* GUCs are set by
--   server code only (a client cannot set a GUC through PostgREST); a forged mark could at most move a frame of the caller's own hero
--   to its commit or drop it, never send anything to another topic. Not a value path: on the pre-EA Security list only as a delivery
--   surface (as 1076).
--
-- ── COST (bytes and rows at 100x) ───────────────────────────────────────────
-- Rows: none (the marks are GUCs, the events in memory). Messages: one frame a framed hero a transaction, never more (a verb that called
--   hr_apply three times on one hero pushed three). Projection: a framed hero's frame is a fresh hr_state_of at commit instead of hr_apply's
--   mid-verb v_out, one per watched hero (hr_frame_wanted: open in a client, not the engine's own echo) per accepted non-settle write. The
--   settle path (instance commit point) and the closed-browser path (no presence, nothing projected) are unchanged, and the replay counts
--   (tests/per-player-cost.mjs) do not move: there is no realtime there, so no frame is built.
--
-- ── REVERSIBILITY ───────────────────────────────────────────────────────────
-- drop trigger hr_frame_at_commit, hr_frame_mark on public.player_state; drop function hr_frame_commit(), hr_frame_mark(); re-apply
-- 1076-frame-delta.sql §3's hr_frame_send (md5 3a88402dcc7c0ef51875b733130d710a). Nothing a player owns moves.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ────────────────────────────────────────────
-- LOCKS: the two triggers take player_state's trigger lock (CREATE TRIGGER: SHARE ROW EXCLUSIVE), held to this file's commit through
-- §5. A writer in flight makes the apply wait, and every player write queues behind a waiting DDL, so the wait is capped (as
-- 2026-09-23-frame-emit-from-apply.sql): a 55P03 means nothing landed; re-run in a quieter minute. Neither trigger is dropped and made
-- again on a second apply (each is made only when absent), so a retry takes no ACCESS EXCLUSIVE lock.
set local lock_timeout = '3s';
do $mig$
declare v_src text;
begin
  if to_regprocedure('public.hr_frame_send(uuid,integer,jsonb)') is null or to_regprocedure('public.hr_frame_delta(uuid,integer,jsonb)') is null
     or to_regprocedure('public.hr_frame_wanted(uuid,integer)') is null or to_regprocedure('public.hr_frame_payload(jsonb)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null or to_regclass('public.hr_frame_memo') is null
     or to_regprocedure('public.hr_frame_topic(uuid,integer)') is null then
    raise exception 'PRECONDITION: the push channel (2026-12-25-frame-push-revive.sql) and its delta (1076-frame-delta.sql) first'; end if;
  -- hr_frame_send is 1076's image (pre) or this file's own (post: a second apply); anything else means another file moved it.
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_frame_send(uuid,integer,jsonb)'::regprocedure;
  if md5(v_src) is distinct from '3a88402dcc7c0ef51875b733130d710a' and strpos(v_src, 'FRAME-AT-COMMIT (1126') = 0 then
    raise exception 'PIN: hr_frame_send is neither 1076-frame-delta.sql''s image (3a88402d) nor this file''s (md5 %): re-derive', md5(v_src); end if;
end $mig$;

-- ── §1 THE MARK: THIS HERO WAS WRITTEN, ITS FRAME WAITS FOR THE COMMIT ───────
create or replace function public.hr_frame_mark()
returns trigger language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_key text := new.user_id::text || ':' || new.slot::text || '=';
  v_due text := coalesce(nullif(current_setting('hr.frame_due', true), ''), ',');
begin
  -- FRAME-AT-COMMIT (1126-frame-at-commit.sql): a version moved outside an instance settle's member loop. The hero is recorded AT that
  -- version (its older record dropped), so hr_frame_send knows hr_apply's own answer from the middle of this transaction and leaves its
  -- frame for the commit (hr_frame_commit), never built from the middle of the verb that wrote it.
  v_due := regexp_replace(v_due, ',' || v_key || '[0-9]+,', ',');
  perform set_config('hr.frame_due', v_due || v_key || new.version::text || ',', true);
  return null;
end $fn$;
revoke all on function public.hr_frame_mark() from public, anon, authenticated, service_role;

-- ── §2 THE COMMIT HOOK: ONE FRAME A HERO, OF THE STATE THE TRANSACTION LEFT ──
create or replace function public.hr_frame_commit()
returns trigger language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_key text := ',' || new.user_id::text || ':' || new.slot::text || ',';
begin
  -- FRAME-AT-COMMIT (1126-frame-at-commit.sql): fires at COMMIT, after the transaction's last write. A push failure never fails a COMMIT.
  begin
    if strpos(coalesce(current_setting('hr.frame_asked', true), ''), v_key) = 0 then return null; end if;   -- no writer asked a frame
    if strpos(coalesce(current_setting('hr.frame_sent', true), ''), v_key) > 0 then return null; end if;    -- framed this transaction
    perform set_config('hr.frame_sent', coalesce(nullif(current_setting('hr.frame_sent', true), ''), ',') || substr(v_key, 2), true);
    perform public.hr_frame_send(new.user_id, new.slot, null);   -- no envelope: a fresh read of what the transaction left
  exception when others then
    raise warning 'hr_frame_commit: frame for %/% not sent at commit (%) - the write is committed anyway', new.user_id, new.slot, sqlerrm;
  end;
  return null;
end $fn$;
revoke all on function public.hr_frame_commit() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    execute format('revoke all on function public.hr_frame_mark() from %I', v_role);
    execute format('revoke all on function public.hr_frame_commit() from %I', v_role);
  end loop;
end $mig$;

-- The two triggers. ONE event, ONE condition: a version that moved outside an instance member loop (inside it hr.frame_defer is
-- 'instance' and the instance's commit point frames its members itself). A constraint trigger's WHEN is read at the UPDATE, not at the
-- commit, so a member write inside the loop queues nothing.
do $mig$
begin
  if not exists (select 1 from pg_trigger where tgrelid = 'public.player_state'::regclass and tgname = 'hr_frame_mark' and not tgisinternal) then
    create trigger hr_frame_mark
      after update on public.player_state
      for each row
      when (new.version is distinct from old.version and coalesce(current_setting('hr.frame_defer', true), '') = '')
      execute function public.hr_frame_mark();
  end if;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.player_state'::regclass and tgname = 'hr_frame_at_commit' and not tgisinternal) then
    create constraint trigger hr_frame_at_commit
      after update on public.player_state
      deferrable initially deferred
      for each row
      when (new.version is distinct from old.version and coalesce(current_setting('hr.frame_defer', true), '') = '')
      execute function public.hr_frame_commit();
  end if;
end $mig$;

-- ── §3 THE EMITTER, RESTATED (1076's body; one gate after the defer) ─────────
create or replace function public.hr_frame_send(p_user uuid, p_slot int, p_env jsonb)
returns void language plpgsql volatile security definer set search_path = public as $fn$
declare
  -- The smallest broadcast payload ceiling Supabase sells (Free: 256 KB); a bigger frame is not sent, the poll heals it.
  c_max_bytes constant int := 250000;
  v_on  boolean;
  v_env jsonb;
  v_msg jsonb;
  v_d   record;
  v_key text := ',' || p_user::text || ':' || p_slot::text || ',';
begin
  /* ⚠ THE WHOLE BODY IS INSIDE ONE exception BLOCK, AND THAT IS THE POINT. The value is computed, clamped, written
     and journalled before this runs; a frame is a COPY of a fact the database already holds. Realtime absent, a
     payload over the limit, a permission change, a projection that throws: each degrades to "no frame", which the
     next frame and the client's rebase both heal. It may never degrade to a rolled-back payment. The block is a
     sub-transaction: a send that raises takes the memo it wrote back with it. */
  begin
    -- FAIL CLOSED. A missing row, an unreadable table or a NULL reads as "off".
    select c.frame_push into v_on from public.hr_tick_config c where c.id;
    if not coalesce(v_on, false) then return; end if;

    -- NO REALTIME, NO FRAME. Absent in the repo's PGlite replay and possibly on a restored database.
    if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then return; end if;

    -- FRAME-PUSH (2026-12-25-frame-push-revive.sql): DEFERRED inside an instance settle. hr_hunt_apply_instance
    -- sets hr.frame_defer around its member loop, where hr_apply's own call site would otherwise push a state the
    -- settle has not finished writing; the instance sends every member's frame itself at its commit point.
    if coalesce(current_setting('hr.frame_defer', true), '') <> '' then return; end if;

    -- FRAME-AT-COMMIT (1126-frame-at-commit.sql): an envelope AT the version hr_frame_mark recorded for this hero is hr_apply's own
    -- answer, built in the middle of a transaction that may write on (a pool, the next hero, a Storage draw). It is framed at the
    -- COMMIT, from what the transaction left (hr_frame_commit): asked here, sent there. Never the middle of a verb.
    if p_env is not null and strpos(coalesce(current_setting('hr.frame_due', true), ''),
         ',' || p_user::text || ':' || p_slot::text || '=' || coalesce(p_env->>'version', '-') || ',') > 0 then
      if strpos(coalesce(current_setting('hr.frame_asked', true), ''), v_key) = 0 then
        perform set_config('hr.frame_asked', coalesce(nullif(current_setting('hr.frame_asked', true), ''), ',') || substr(v_key, 2), true);
      end if;
      return;
    end if;

    -- NOBODY WATCHING, NO FRAME; AND NEVER THE REQUESTER'S OWN ECHO (hr_frame_wanted). Read before any projection.
    if not public.hr_frame_wanted(p_user, p_slot) then return; end if;

    -- THE PAYLOAD IS THE PROJECTION THE CLIENT ALREADY APPLIES: the caller's when it built one (the instance's commit point,
    -- after its last write), else one fresh read of the committed row, made only now that someone is watching.
    v_env := coalesce(p_env, public.hr_state_of(p_user, p_slot));
    v_msg := public.hr_frame_payload(v_env);
    if v_msg is null then return; end if;
    -- FRAME-DELTA (1076-frame-delta.sql): only the sections that moved since this topic's last frame (hr_frame_delta),
    -- whole when there is no such frame to build on.
    select * into v_d from public.hr_frame_delta(p_user, p_slot, v_msg);
    v_msg := v_d.msg;
    if octet_length(v_msg::text) > c_max_bytes then
      raise warning 'hr_frame_send: frame % for %/% is % bytes (ceiling %): not sent, the poll heals it',
        v_msg->>'frame', p_user, p_slot, octet_length(v_msg::text), c_max_bytes;
      return;
    end if;
    -- The copy the client now holds: the next frame's base (hr_frame_memo). Written only for a frame that goes.
    insert into public.hr_frame_memo as m (user_id, slot, version, keys, sums, at)
    values (p_user, p_slot, v_d.version, v_d.keys, v_d.sums, now())
    on conflict (user_id, slot) do update
      set version = excluded.version, keys = excluded.keys, sums = excluded.sums, at = excluded.at;

    perform realtime.send(v_msg, 'frame', public.hr_frame_topic(p_user, p_slot), true);
  exception when others then
    raise warning 'hr_frame_send: frame % for %/% not sent (%) — the write is committed anyway',
      coalesce(p_env->>'version', '?'), p_user, p_slot, sqlerrm;
  end;
end $fn$;
revoke execute on function public.hr_frame_send(uuid, integer, jsonb) from public;
revoke execute on function public.hr_frame_send(uuid, integer, jsonb) from anon, authenticated, service_role;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- One account, heroes A0 and A1 seated in one own party, both open in a client, a stand-in transport when Realtime is absent (the
-- replay). (a) ★ THE PARTY BLOCK: one hr_time_buy from A1 covers both; before the commit NOTHING is on either topic (no half state can
-- leave); at the commit (SET CONSTRAINTS ... IMMEDIATE runs the deferred hook now) each topic holds exactly ONE frame, whole, and it IS
-- hr_state_of of the state the press left: the purse after BOTH prices, each pool after its block, the final version. (b) a lone
-- hero's own block: one frame, its pool written. (c) hr_apply under the instance defer marks nothing; the instance's commit point (a
-- hero not due) still sends at once. (d) a version moved with no frame asked sends none at the commit. (e) frames off: nothing. (f) THE
-- SWEEP, catalog: hr_frame_send is called only by hr_apply, hr_hunt_apply_instance and the commit hook; every other realtime.send sender
-- builds no state (calls neither hr_state_of nor hr_frame_payload). (g) the two triggers, the hook deferred; no role runs either function.
do $chk$
declare
  c_a constant uuid := '000000db-0000-4000-a000-000011260001';
  k   constant text := '000000db-0000-4000-a000-0000';
  v jsonb; v_t0 text; v_t1 text; v_q jsonb; v_role text; v_n int; v_f record; v_g0 bigint; v_p0 bigint; v_p1 bigint; v_ver bigint;
begin
  begin
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    end if;
    update public.hr_tick_config set frame_push = true where id;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_a, 'Probe Frame Commit') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'frame-at-commit §5 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'frame-at-commit §5: CONTROL: hr_create_character(0) refused: %', v; end if;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values (c_a, 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'frame-at-commit §5: CONTROL: hr_create_character(1) refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null, stamina_ms = 0, stamina_at = now() where user_id = c_a;
    update public.account_wallet set gold = 50000000 where user_id = c_a;
    insert into public.character_presence (user_id, slot, seen_at) values (c_a, 0, now()), (c_a, 1, now()) on conflict (user_id, slot) do update set seen_at = now();
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_invite_own(0, 1, (k || '11260101')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_hunt_party_of(c_a, 1) is null then raise exception 'frame-at-commit §5: CONTROL: the own invite answered %', v; end if;
    -- the invite's own writes are committed history here: their frames and nudges leave at this point of the probe
    set constraints public.hr_frame_at_commit immediate;
    set constraints public.hr_frame_at_commit deferred;
    perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);
    delete from public.hr_frame_memo where user_id = c_a;
    v_t0 := public.hr_frame_topic(c_a, 0); v_t1 := public.hr_frame_topic(c_a, 1);
    delete from realtime.messages where topic in (v_t0, v_t1);

    -- (a) THE PARTY BLOCK
    delete from public.hr_rate_counters where user_id = c_a;
    v_q := public.hr_time_hunt_block(c_a, 1);
    if coalesce((v_q->>'party')::boolean, false) is not true or jsonb_array_length(coalesce(v_q->'heroes', '[]'::jsonb)) <> 2 then
      raise exception 'frame-at-commit §5(a): CONTROL: the party block quote covers % (want both heroes)', v_q; end if;
    v_g0 := public.hr_purse_of(c_a);
    v := public.hr_time_buy('hunt', 1, (v_q->>'price')::bigint, (k || '11260102')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'frame-at-commit §5(a): CONTROL: the party block answered %', v; end if;
    if public.hr_purse_of(c_a) <> v_g0 - (v_q->>'price')::bigint then raise exception 'frame-at-commit §5(a): CONTROL: the purse moved % (want -%)', public.hr_purse_of(c_a) - v_g0, v_q->>'price'; end if;
    select count(*) into v_n from realtime.messages where topic in (v_t0, v_t1) and payload->>'t' <> 'nudge';
    if v_n <> 0 then raise exception 'frame-at-commit §5(a): % state frame(s) left in the middle of the press, before its commit (the half state)', v_n; end if;
    set constraints public.hr_frame_at_commit immediate;    -- the commit's hook, now
    set constraints public.hr_frame_at_commit deferred;
    foreach v_role in array array['0', '1'] loop
      select count(*) into v_n from realtime.messages where topic = public.hr_frame_topic(c_a, v_role::int) and payload->>'t' <> 'nudge';
      if v_n <> 1 then raise exception 'frame-at-commit §5(a): A% has % frames for one press (want ONE)', v_role, v_n; end if;
      select m.payload into v from realtime.messages m where m.topic = public.hr_frame_topic(c_a, v_role::int) and m.payload->>'t' <> 'nudge';
      if v->>'t' <> 'state' or v->'env' is distinct from public.hr_state_of(c_a, v_role::int)
         or (v->>'frame')::bigint <> (select ps.version from public.player_state ps where ps.user_id = c_a and ps.slot = v_role::int) then
        raise exception 'frame-at-commit §5(a): A%''s frame is not the state the press left (frame %, gold %, version now %)', v_role, v->>'frame',
          v->'env'->'state'->>'gold', (select ps.version from public.player_state ps where ps.user_id = c_a and ps.slot = v_role::int); end if;
      if (v->'env'->'state'->>'gold')::bigint is distinct from public.hr_purse_of(c_a) then
        raise exception 'frame-at-commit §5(a): A%''s frame says gold % (the purse after both prices is %)', v_role, v->'env'->'state'->>'gold', public.hr_purse_of(c_a); end if;
    end loop;
    select ps.stamina_ms into v_p0 from public.player_state ps where ps.user_id = c_a and ps.slot = 0;
    select ps.stamina_ms into v_p1 from public.player_state ps where ps.user_id = c_a and ps.slot = 1;
    if v_p0 < 2 * 3600000 - 60000 or v_p1 < 2 * 3600000 - 60000 then
      raise exception 'frame-at-commit §5(a): CONTROL: the pools are % and % ms (the block did not land on both)', v_p0, v_p1; end if;

    -- (a2) one hero written twice in one transaction (two hr_apply): ONE frame at the commit, of the second write's state
    perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);
    delete from realtime.messages where topic in (v_t0, v_t1);
    delete from public.hr_frame_memo where user_id = c_a;
    select ps.version into v_ver from public.player_state ps where ps.user_id = c_a and ps.slot = 1;
    v := public.hr_apply(c_a, 1, v_ver, gen_random_uuid(), jsonb_build_object('gold', 1, 'journal', jsonb_build_object('kind', 'admin', 'intent', 'frame_commit_probe')));
    v := public.hr_apply(c_a, 1, v_ver + 1, gen_random_uuid(), jsonb_build_object('gold', 1, 'journal', jsonb_build_object('kind', 'admin', 'intent', 'frame_commit_probe')));
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from realtime.messages where topic = v_t1) then
      raise exception 'frame-at-commit §5(a2): CONTROL: the two writes answered % or framed before the commit', v; end if;
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    if (select count(*) from realtime.messages where topic = v_t1) <> 1
       or (select (payload->>'frame')::bigint from realtime.messages where topic = v_t1 limit 1) <> v_ver + 2 then
      raise exception 'frame-at-commit §5(a2): one hero written twice has % frames at the commit (want ONE, at version %)',
        (select count(*) from realtime.messages where topic = v_t1), v_ver + 2; end if;

    -- (b) a lone hero's own block (A0 leaves the party first): ONE frame, built after its pool was written
    v := public.hr_hunt_party_leave(0, (k || '11260103')::uuid);
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);
    delete from realtime.messages where topic in (v_t0, v_t1);
    delete from public.hr_frame_memo where user_id = c_a;      -- the next frame whole (1076), so it reads as the state itself
    delete from public.hr_rate_counters where user_id = c_a;
    v_q := public.hr_time_hunt_block(c_a, 0);
    if coalesce((v_q->>'party')::boolean, false) then raise exception 'frame-at-commit §5(b): CONTROL: A0 still reads a party block: %', v_q; end if;
    v := public.hr_time_buy('hunt', 0, (v_q->>'price')::bigint, (k || '11260104')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'frame-at-commit §5(b): CONTROL: the lone block answered %', v; end if;
    if exists (select 1 from realtime.messages where topic = v_t0 and payload->>'t' <> 'nudge') then
      raise exception 'frame-at-commit §5(b): a lone block''s frame left before its commit'; end if;
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    select m.payload into v from realtime.messages m where m.topic = v_t0 and m.payload->>'t' <> 'nudge';
    if (select count(*) from realtime.messages where topic = v_t0 and payload->>'t' <> 'nudge') <> 1 or v->>'t' <> 'state'
       or v->'env' is distinct from public.hr_state_of(c_a, 0) then
      raise exception 'frame-at-commit §5(b): the lone block''s frame is not the state it left (% frames)', (select count(*) from realtime.messages where topic = v_t0 and payload->>'t' <> 'nudge'); end if;

    -- (c) the instance defer: hr_apply inside a member loop marks nothing; a hero not due is sent at once (the instance's commit point)
    perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);
    delete from realtime.messages where topic in (v_t0, v_t1);
    delete from public.hr_frame_memo where user_id = c_a;
    select ps.version into v_ver from public.player_state ps where ps.user_id = c_a and ps.slot = 1;
    perform set_config('hr.frame_defer', 'instance', true);
    v := public.hr_apply(c_a, 1, v_ver, gen_random_uuid(), jsonb_build_object('gold', 1, 'journal', jsonb_build_object('kind', 'admin', 'intent', 'frame_commit_probe')));
    perform set_config('hr.frame_defer', '', true);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'frame-at-commit §5(c): CONTROL: hr_apply under the defer answered %', v; end if;
    if strpos(coalesce(current_setting('hr.frame_due', true), ''), c_a::text || ':1=') > 0 then
      raise exception 'frame-at-commit §5(c): a member write inside an instance settle was marked due (the commit point frames it)'; end if;
    perform public.hr_frame_send(c_a, 1, public.hr_state_of(c_a, 1));   -- the commit point, its asker's projection handed in
    if (select count(*) from realtime.messages where topic = v_t1) <> 1 then
      raise exception 'frame-at-commit §5(c): the instance commit point''s frame of a hero not due did not leave at once'; end if;
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    if (select count(*) from realtime.messages where topic = v_t1) <> 1 then
      raise exception 'frame-at-commit §5(c): the commit framed a member write the instance had already framed'; end if;

    -- (d) a version moved with no frame asked: none at the commit
    delete from realtime.messages where topic in (v_t0, v_t1);
    update public.player_state set version = version + 1 where user_id = c_a and slot = 0;
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    if exists (select 1 from realtime.messages where topic = v_t0) then raise exception 'frame-at-commit §5(d): a write nobody asked a frame for was framed'; end if;

    -- (e) frames off: an asked hero is not framed
    perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);
    update public.hr_tick_config set frame_push = false where id;
    select ps.version into v_ver from public.player_state ps where ps.user_id = c_a and ps.slot = 0;
    v := public.hr_apply(c_a, 0, v_ver, gen_random_uuid(), jsonb_build_object('gold', 1, 'journal', jsonb_build_object('kind', 'admin', 'intent', 'frame_commit_probe')));
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    if exists (select 1 from realtime.messages where topic = v_t0) then raise exception 'frame-at-commit §5(e): a frame left with frames off'; end if;
    raise exception using errcode = 'HRF26', message = 'frame-at-commit §5 complete - rolling back';
  exception when sqlstate 'HRF26' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);

  -- (f) THE SWEEP
  for v_f in select p.proname as sig, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.prosrc like '%hr_frame_send(%' and p.proname <> 'hr_frame_send' loop
    if v_f.sig not in ('hr_apply', 'hr_hunt_apply_instance', 'hr_frame_commit') then
      raise exception 'frame-at-commit §5(f): % sends a state frame: only hr_apply (at the commit), the instance''s commit point and the hook may', v_f.sig; end if;
  end loop;
  for v_f in select n.nspname || '.' || p.proname as f, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where p.prosrc like '%realtime.send(%' and not (n.nspname = 'public' and p.proname = 'hr_frame_send') and n.nspname <> 'realtime' loop
    if v_f.prosrc like '%hr_state_of(%' or v_f.prosrc like '%hr_frame_payload(%' then
      raise exception 'frame-at-commit §5(f): % sends a hero''s state outside hr_frame_send (a frame no commit rule covers)', v_f.f; end if;
  end loop;
  -- (g) the triggers and the grants
  if (select count(*) from pg_trigger where tgrelid = 'public.player_state'::regclass and tgname = 'hr_frame_at_commit'
         and tgdeferrable and tginitdeferred and not tgisinternal) <> 1
     or (select count(*) from pg_trigger where tgrelid = 'public.player_state'::regclass and tgname = 'hr_frame_mark' and not tgdeferrable and not tgisinternal) <> 1 then
    raise exception 'frame-at-commit §5(g): the hook is not one deferrable, initially deferred trigger beside one immediate mark'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_frame_mark()', 'execute') or has_function_privilege(v_role, 'public.hr_frame_commit()', 'execute')
       or has_function_privilege(v_role, 'public.hr_frame_send(uuid,integer,jsonb)', 'execute') then
      raise exception 'frame-at-commit §5(g): % runs a frame function', v_role; end if;
  end loop;
  if exists (select 1 from auth.users where id = c_a) or exists (select 1 from public.player_state where user_id = c_a) then raise exception 'frame-at-commit §5: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'frame-at-commit §5 OK: a writer''s frame leaves at its commit, one a hero, the state it left; the settle''s commit point unchanged';
end $chk$;
