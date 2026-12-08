-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1190-leave-one-hero.sql — A LEAVE LANDS IN ABOUT 5 S, AND ONLY THE HERO WHO LEFT GOES HOME
--   (lane/leave-one-hero, systems-engineer, 2026-12-08; Tyler 2026-12-08 "a leave lands in about 5 s, like Huntera", replacing the 11-22
--   ~34 s; the work-discovery lane: one hero's Leave to cook or go Home sent its whole party home).
--
-- STATUS: supabase/migration-notes/1190-leave-one-hero.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (after 2027-05-20-yard-stop.sql, whose
--   hr_hunt_close_at it restates, 1124-removed-by.sql, whose hr_hunt_party_kick it splices, and 1052-settle-flush.sql, whose
--   hr_hunt_live_horizon_at it drops). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- A Leave closed the hunt at the live horizon: the last combat swing the viewer's seeds could show, now() + 2 s + 32 s under the flush, so
--   a player pressed Leave and watched the hero fight on for about 34 s. Tyler 2026-12-08: a leave lands in about 5 s, without breaking the
--   one engine and the server settle. The second half of the lane is the engine's (src/data/hunt-sessions.js LEAVES_ALONE,
--   src/core/combat-sim.js cascadeFrom): a Leave pulls out only that hero, and the rest hunt on until the last one leaves.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- hr_hunt_close_at(p_session) -> timestamptz   RESTATED (2027-05-20-yard-stop.sql's): THE ONE CLOSE. On a hunt: the instance's first
--   swing boundary at or past now() + the exit window (4 s, src/data/hunt-sessions.js LEAVE_EXIT_MS; the swing 2 s, src/core/combat.js
--   tickMs), never before a step already settled (the session's clock or its instance's): 4 to 6 s after the press, and exactly the
--   instant the engine ends the hunt `left` (it ends a hunt at a swing boundary), so the hunt bar's countdown reaches 0 as the hero goes.
--   A training yard: the press, as before.
-- hr_hunt_party_kick   ONE ANCHORED SPLICE: a kicked hunter's leave_at is hr_hunt_close_at (was hr_hunt_live_horizon_at), "exactly as its
--   own Leave", which its own comment already promised.
-- hr_hunt_leave_pending, hr_hunt_change   ONE ANCHORED SPLICE EACH, comments only: each said its close waits out the live horizon.
-- hr_hunt_live_horizon_at   DROPPED: the kick was its last caller.
-- Unchanged: hr_hunt_leave (the verb: rate gate, replay, answer), the settle's proof of `left` (end_at >= leave_at), the engine's end
--   check (action-rules.js `left`), the client (it counts down to the server's leave_at and asks the closing settle just past it).
--
-- ── THE ANTI-DODGE RULE, AS IT NOW STANDS ───────────────────────────────────
-- The engine plays every swing from the saved point to leave_at, so a death inside the exit window still lands: the hunt ends `died`
--   there, the same death row and price as with no Leave (tests/hunt-sessions-settle.mjs LEAVE-FIVE, both paths). What moves: the
--   viewer's browser holds 16 combat seeds (32 s), so a modified client can read a death 6 to 32 s ahead and leave before it; a player
--   reading the health bar can do the same by eye, which is the Huntera rule Tyler chose. Named for the EA Security review
--   (13-security-list.md S-90): closing it means a look-ahead no longer than the exit window (a confirm about every 4 s, about 4x the
--   viewed hunt's edge calls) or a leave held to the seed horizon (the 34 s this file removes).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Every caller reads hr_hunt_close_at under the character lock (hr_hunt_lock), as before; it is STABLE and reads the instance row once.
--   A second apply restates the same close, finds each splice at its post text and the horizon already gone: byte-identical
--   (tests/schema-drift.mjs). §0 pins each body's pre and post image.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No verb, grant, table or write path. A pending leave can be set once a session (leave_at is null), and a session ends at it, so a press
--   cannot be repeated to settle past the 15 s floor (hunt-settle.js askOf lets a due leave through once). The death dodge above is the delta.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- None added: no settle, row or statement. The leave's closing settle is the one there was (the client's ask just past leave_at, the
--   tick's roster that takes every pending leave each fire); a leave pending 4 to 6 s in place of 34 s holds the flush's "pending saves
--   at once" (hunt-settle.js flushDue) and the tick's every-fire pick for a sixth of the time.
--
-- EDGE: the engine half (LEAVES_ALONE) rides the hr-accrue deploy; either order is safe (each half alone is its own rule).
-- CLIENT: none (src/data/text/party.js rule_tip names the Leave beside the death and the full bag).
-- GUARDS: tests/hunt-sessions-settle.mjs LEAVE-FIVE and LEAVE-ALONE (both paths), tests/party-flow.mjs PF-KICK-HUNT, tests/gm-tools.mjs
--   GM-STOP-HUNT, tests/combat-training-db.mjs TD-STOP.
-- REVERSIBLE: restate hr_hunt_close_at and hr_hunt_live_horizon_at from 2027-05-20-yard-stop.sql and 1052-settle-flush.sql and the
--   three splices backwards.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (the replayed chain on set/v0.3.6), or its own.
do $mig$
declare v_r record; v_md5 text;
begin
  if to_regclass('public.hr_training_grounds') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 2027-05-20-yard-stop.sql and the hunt sessions first'; end if;
  for v_r in select * from (values
    ('public.hr_hunt_close_at(uuid)', '7393cc308db77d8189d41e37f9c224c0', '4c0babc4e758b1f8f9786d8aee6da9c5'),
    ('public.hr_hunt_leave_pending(uuid,integer)', '6e8467b6df64bb3126893c119aa3167e', '983b9470d9832521ec66dc7b6c7eb203'),
    ('public.hr_hunt_change(integer,text,uuid)', '4a257d71280b9b36405adac17f27eb3c', '0fd0c9a24e599413df6a37196d65dda6'),
    ('public.hr_hunt_party_kick(integer,integer,uuid)', '1ecd6ab6a8d332ee3bc60059314cad6b', 'cf9092a87f1f6c87b17b91a7cccd2ad8')) t(fn, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(v_r.fn);
    if v_md5 is null then raise exception 'PIN: % is missing', v_r.fn; end if;
    if v_md5 is distinct from v_r.pre and v_md5 is distinct from v_r.post then
      raise exception 'PIN: % is neither the image this file was written against (%) nor its own (%): md5 % - another file moved it; re-pin', v_r.fn, v_r.pre, v_r.post, v_md5;
    end if;
  end loop;
end $mig$;

-- ── §1 THE ONE CLOSE ──────────────────────────────────────────────────────────
create or replace function public.hr_hunt_close_at(p_session uuid)
returns timestamptz language sql stable set search_path = public, pg_catalog as $fn$
  -- LEAVE-ONE-HERO (1190-leave-one-hero.sql; Tyler 2026-12-08, "a leave lands in about 5 s, like Huntera"): THE ONE INSTANT A LEAVE, A
  -- KICK, A CHANGE OF GROUND AND THE GM'S STOP CLOSE A HUNT. The exit window: the hero stays in the fight 4 s past the press
  -- (src/data/hunt-sessions.js LEAVE_EXIT_MS), to the instance's next swing boundary (every 2 s, src/core/combat.js tickMs), where the engine
  -- ends the hunt `left`: 4 to 6 s after the press. Every swing of it is played, so a death inside it still lands (`died`). Never before
  -- a step already settled (the session's clock or its instance's). A TRAINING SESSION closes at the press (2027-05-20-yard-stop.sql):
  -- nobody dies at the yard.
  select case when exists (select 1 from public.hr_training_grounds g where g.hunt_id = s.hunt_id)
              then greatest(now(), s.settled_to, coalesce(i.settled_to, s.settled_to))
              else greatest(s.settled_to, coalesce(i.settled_to, s.settled_to),
                            b.at + make_interval(secs => (2000 / 1000.0)
                              * ceil(greatest(0, extract(epoch from now() + make_interval(secs => 4000 / 1000.0) - b.at)) / (2000 / 1000.0))))
              end
    from public.hunt_sessions s left join public.hunt_instances i on i.id = s.instance_id
         cross join lateral (select coalesce(i.next_swing_at, s.next_swing_at, s.settled_to) as at) b
   where s.id = p_session
$fn$;
revoke execute on function public.hr_hunt_close_at(uuid) from public, anon, authenticated, service_role;

-- ── §2 THE THREE SPLICES (each anchor must match exactly once, or 0 with its post text present: a re-apply) ──
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    ('public.hr_hunt_party_kick(integer,integer,uuid)',
     $a$  -- PARTY-SECURITY (2026-10-29-party-security.sql): a kicked hunter leaves at the next settle
  -- past the live horizon (2026-10-31-live-horizon.sql).$a$,
     $a$  -- PARTY-SECURITY (2026-10-29-party-security.sql): a kicked hunter leaves at the one close, exactly as its own
  -- Leave (hr_hunt_close_at, 1190-leave-one-hero.sql: the exit window).$a$),
    ('public.hr_hunt_party_kick(integer,integer,uuid)',
     $a$    -- ALWAYS PENDING (live-horizon, 2026-10-31): as its own Leave, never before the last swing shown.$a$,
     $a$    -- ALWAYS PENDING: as its own Leave, at the one close (LEAVE-ONE-HERO, 1190-leave-one-hero.sql).$a$),
    ('public.hr_hunt_party_kick(integer,integer,uuid)',
     $a$set leave_at = public.hr_hunt_live_horizon_at(v_s.settled_to), version = version + 1,$a$,
     $a$set leave_at = public.hr_hunt_close_at(v_s.id), version = version + 1,$a$),
    ('public.hr_hunt_leave_pending(uuid,integer)',
     $a$  -- ALWAYS PENDING (live-horizon, 2026-10-31): never at once. The settle walks to leave_at, no earlier
  -- than the last combat swing the viewer was shown (hr_hunt_live_horizon_at), so a death the browser
  -- foresaw in its seeds cannot be stepped around: the hunt ends `left` only after it, or `died` at it.
  -- A TRAINING SESSION closes at the press (hr_hunt_close_at, 2027-05-20-yard-stop.sql): nobody dies at the yard.$a$,
     $a$  -- ALWAYS PENDING: never at once. LEAVE-ONE-HERO (1190-leave-one-hero.sql; Tyler 2026-12-08): the settle walks to leave_at,
  -- the press plus the exit window (hr_hunt_close_at), so a death inside it still lands: the hunt ends `left` after it, or `died`
  -- at it. A TRAINING SESSION closes at the press (2027-05-20-yard-stop.sql): nobody dies at the yard.$a$),
    ('public.hr_hunt_change(integer,text,uuid)',
     $a$  -- ALWAYS PENDING (live-horizon, 2026-10-31): the swap lands no earlier than the last combat swing
  -- the viewer was shown (hr_hunt_live_horizon_at); never an at-once swap around a foreseen death.
  -- A TRAINING SESSION swaps at the press (hr_hunt_close_at, 2027-05-20-yard-stop.sql): nobody dies at the yard.$a$,
     $a$  -- ALWAYS PENDING: the swap lands at the one close, the press plus the exit window (hr_hunt_close_at; LEAVE-ONE-HERO,
  -- 1190-leave-one-hero.sql), so a death inside it still lands. A TRAINING SESSION swaps at the press: nobody dies at the yard.$a$)
  ) as t(fn, pre, post) loop
    if to_regprocedure(v_r.fn) is null then raise exception 'PRECONDITION: % is missing', v_r.fn; end if;
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    v_n := (length(v_def) - length(replace(v_def, v_r.pre, ''))) / length(v_r.pre);
    if v_n = 1 then
      execute replace(v_def, v_r.pre, v_r.post);
    elsif v_n = 0 and strpos(v_def, v_r.post) > 0 then
      null;  -- a re-apply: already this file's
    else
      raise exception 'SPLICE: % anchor matched % times (want 1, or 0 with the post text present)', v_r.fn, v_n;
    end if;
  end loop;
end $mig$;

-- ── §3 THE LIVE HORIZON, ITS LAST CALLER GONE ─────────────────────────────────
drop function if exists public.hr_hunt_live_horizon_at(timestamptz);

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) a hunt's Leave closes at the instance's first swing boundary at or past now() + 4 s: 4 to 6 s out, on the swing grid, pending;
-- (b) never before a step already settled (an instance a swing ahead of the clock); (c) a change of ground reads the same close;
-- (d) a training yard still closes at the press; (e) every splice landed once, no body names the dropped horizon, and the bodies stand on
-- their post pins; (f) the helper stays owner-only, the verbs keep their grants, hr_assert_grant_hygiene.
do $chk$
declare
  v_uid  constant uuid := '000000c0-0000-4000-a000-00001190ea01';
  v      jsonb;
  v_hid  uuid;
  v_sid  uuid;
  v_s    public.hunt_sessions%rowtype;
  v_anc  timestamptz;
  v_want timestamptz;
  v_role text;
  v_fn   text;
  v_r    record;
begin
  begin
    insert into auth.users (id) values (v_uid) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_uid, 'leave-one-hero §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_uid::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(0): hr_create_character refused: %', v; end if;

    -- (a) A HUNT'S LEAVE: the instance's swing grid anchored 4.7 s back, so now() + 4 s is 8.7 s past it: the close is the anchor + 10 s.
    v_hid := public.hr_hunt_new_session(v_uid, 0, 'mill_cellar', null, 0, null);
    v_anc := date_trunc('milliseconds', now()) - interval '4.7 seconds';
    update public.hunt_sessions set entered_at = now() - interval '1 minute', hunt_from = now() - interval '1 minute',
      settled_to = v_anc, next_swing_at = v_anc where id = v_hid;
    update public.hunt_instances set settled_to = v_anc, next_swing_at = v_anc where id = (select instance_id from public.hunt_sessions where id = v_hid);
    v_want := v_anc + interval '10 seconds';
    if public.hr_hunt_close_at(v_hid) is distinct from v_want then
      raise exception 'VERIFY(a): hr_hunt_close_at on a hunt reads % (want %, anchor %, now %)', public.hr_hunt_close_at(v_hid), v_want, v_anc, now(); end if;
    v := public.hr_hunt_leave(0, gen_random_uuid());
    select * into v_s from public.hunt_sessions where id = v_hid;
    if coalesce(v->>'ok', '') <> 'true' or coalesce(v->>'pending', '') <> 'true' or v_s.leave_at is distinct from v_want or v_s.ended_at is not null
       or v_s.leave_at < now() + interval '4 seconds' or v_s.leave_at >= now() + interval '6 seconds' then
      raise exception 'VERIFY(a): a hunt''s Leave answered % with leave_at % (want %, now %)', v, v_s.leave_at, v_want, now(); end if;
    -- ...set once: a second press moves nothing
    v := public.hr_hunt_leave(0, gen_random_uuid());
    if (select leave_at from public.hunt_sessions where id = v_hid) is distinct from v_want then
      raise exception 'VERIFY(a): a second Leave moved leave_at to %', (select leave_at from public.hunt_sessions where id = v_hid); end if;

    -- (b) NEVER BEFORE A SETTLED STEP: the instance settled 9 s ahead of the clock (a commit lands on the boundary past its instant)
    update public.hunt_instances set settled_to = v_anc + interval '14 seconds', next_swing_at = v_anc + interval '14 seconds'
     where id = (select instance_id from public.hunt_sessions where id = v_hid);
    if public.hr_hunt_close_at(v_hid) is distinct from v_anc + interval '14 seconds' then
      raise exception 'VERIFY(b): with the instance settled to % the close reads %', v_anc + interval '14 seconds', public.hr_hunt_close_at(v_hid); end if;

    -- (c) A CHANGE OF GROUND reads the one close (hr_hunt_change writes change_at = hr_hunt_close_at, the splice of its comment only)
    if strpos(pg_get_functiondef('public.hr_hunt_change(integer,text,uuid)'::regprocedure), 'change_at = public.hr_hunt_close_at(v_s.id)') = 0 then
      raise exception 'VERIFY(c): hr_hunt_change no longer writes the one close'; end if;

    -- (d) A TRAINING YARD closes at the press, as before (the hunt clock is whole milliseconds)
    perform public.hr_hunt_close(v_hid, 'left', now(), true);
    v_sid := public.hr_hunt_new_session(v_uid, 0, 'training_yard_melee', null, 0, null);
    update public.hunt_sessions set entered_at = now() - interval '30 minutes', hunt_from = now() - interval '30 minutes',
      settled_to = now() - interval '5 seconds', hours_limit = 1 where id = v_sid;
    update public.hunt_instances set settled_to = now() - interval '5 seconds' where id = (select instance_id from public.hunt_sessions where id = v_sid);
    v := public.hr_hunt_leave(0, gen_random_uuid());
    if (select leave_at from public.hunt_sessions where id = v_sid) is distinct from date_trunc('milliseconds', now()) then
      raise exception 'VERIFY(d): a yard''s Leave set leave_at % (now %)', (select leave_at from public.hunt_sessions where id = v_sid), now(); end if;

    raise exception using errcode = 'HR119', message = 'leave-one-hero §4 complete - rolling back';
  exception when sqlstate 'HR119' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_uid) or exists (select 1 from auth.users where id = v_uid) then
    raise exception 'VERIFY(e): §4 LEAKED a probe row'; end if;

  -- (e) THE SPLICES AND THE DROP
  if to_regprocedure('public.hr_hunt_live_horizon_at(timestamp with time zone)') is not null then
    raise exception 'VERIFY(e): hr_hunt_live_horizon_at still stands'; end if;
  select string_agg(p.oid::regprocedure::text, ', ') into v_fn from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where ns.nspname = 'public' and p.prosrc like '%hr\_hunt\_live\_horizon\_at%';
  if v_fn is not null then raise exception 'VERIFY(e): % still name the dropped horizon', v_fn; end if;
  if strpos(pg_get_functiondef('public.hr_hunt_party_kick(integer,integer,uuid)'::regprocedure), 'set leave_at = public.hr_hunt_close_at(v_s.id), version = version + 1,') = 0 then
    raise exception 'VERIFY(e): the kick does not close at the one close'; end if;
  for v_r in select * from (values
    ('public.hr_hunt_close_at(uuid)', '4c0babc4e758b1f8f9786d8aee6da9c5'),
    ('public.hr_hunt_leave_pending(uuid,integer)', '983b9470d9832521ec66dc7b6c7eb203'),
    ('public.hr_hunt_change(integer,text,uuid)', '0fd0c9a24e599413df6a37196d65dda6'),
    ('public.hr_hunt_party_kick(integer,integer,uuid)', 'cf9092a87f1f6c87b17b91a7cccd2ad8')) t(fn, post) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure(v_r.fn)) is distinct from v_r.post then
      raise exception 'VERIFY(e): % is not on its post pin %', v_r.fn, v_r.post; end if;
  end loop;

  -- (f) THE GRANTS
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_function_privilege(v_role, 'public.hr_hunt_close_at(uuid)', 'execute') then
      raise exception 'VERIFY(f): % reaches hr_hunt_close_at', v_role; end if;
  end loop;
  if has_function_privilege('anon', 'public.hr_hunt_leave(integer,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_hunt_leave(integer,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_change(integer,text,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_hunt_change(integer,text,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_party_kick(integer,integer,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_hunt_party_kick(integer,integer,uuid)', 'execute') then
    raise exception 'VERIFY(f): the Leave, change or kick verb''s grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'leave-one-hero: a hunt''s Leave closes 4 to 6 s out on the swing grid, never before a settled step; the yard at the press; the kick at the same close; the live horizon gone';
end $chk$;
