-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1094-no-kills.sql — A HUNT THAT LANDS BLOWS BUT NEVER KILLS ENDS ITSELF: THE SETTLE PROVES `no_kills`
--   (lane/no-kills, systems-engineer, 2026-11-29; the game designer's B-08 ruling, .claude/coordination/CONFLICTS.md 2026-11-29:
--   "a hero on Careful far under a ground's floor swings, falls back before every kill, and spends supplies and gold for nothing").
--
-- STATUS: supabase/migration-notes/1094-no-kills.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, so after
--   1069-gear-phase-b-hunt-sessions-catalogue.generated.sql (END_ORDER's no_kills in hr_hunt_end_reasons and the end_reason CHECK, its span
--   in hr_hunt_limits.no_kill_min, the world's killAt in hr_hunt_world_shape; §0 refuses without them) and 1062-store-step.sql (the settle
--   body's last splice, whose post image §0 pins). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4
--   self-check.
--
-- ── THE NUMBER IS DATA (never a literal in a body here) ─────────────────────
-- src/data/hunt-sessions.js NO_KILL_END_MIN -> hr_hunt_limits.no_kill_min (tools/gen-hunt-sessions.mjs, the one writer of that table:
--   it rewrites it whole, so the row lives in the catalogue, never in a file like this one).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- The ENGINE decides the end (src/core/action-rules.js `no_kills`: the world's last monster death, `killAt`, stored with the world by
--   src/core/hunt/pull-cycle.js fallen, floored at the hero's own hunt start; one path, viewed or with the browser closed, the same
--   boundary however the windows are cut). One kill by anyone in the party keeps every member in. No end on a training ground.
-- hr_hunt_settle_session(p_user, p_slot, p_session, p_delta) -> jsonb   ONE ANCHORED SPLICE (marker NO-KILLS) in its end proof, beside
--   no_fight's arm and in its shape: a `no_kills` end is proven when the session has hunted at least no_kill_min minutes and this window
--   journals no kill. A settle window is at most HUNT_SETTLE_SPAN_MS (2 min, hunt-settle.js), far under the span, so an honest end's
--   window never holds a kill. Like `rule` and `no_fight`, the end can only stop value, never mint it. Every other line verbatim.
--   The chain since its 1025 restatement: 1062's one splice, now this one (depth 2; the next lane that edits the body restates it whole).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The proof reads the session and its ledger inside the settle's own lock (hr_hunt_lock), as no_fight's does. A second apply finds the
--   post image (§0), splices nothing, and §4 rolls back its probes: byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No client verb, grant, column or write path. One end reason more, proven from server rows (the session's own hunt_from, its window's
--   ledger). A forged `no_kills` end from a compromised engine ends that hero's own hunt early, after the span, with nothing killed in its
--   window; it pays what the window journalled and resumes the hero's last town activity, which the player could start by leaving.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No table, no row, no journal row. A settle that proposes `no_kills` (once a hunt, at its end) reads one limit and probes its own window's
--   ledger rows by session (the index no_fight's arm reads). Every other settle runs no new statement.
--
-- EDGE: src/data/hunt-sessions.js and src/core/{action-rules,combat-sim}.js and src/core/hunt/pull-cycle.js ride the hr-accrue bundle, so
--   pack-edge --hash moves. Edge first: the release's one deploy goes after 1054 (tools/release-plan.mjs), so this file applies after it.
--   1069's world shape (killAt) holds every settle world_shape_pending until 1069 applies; from then until this file applies, an engine end
--   no_kills is refused end_not_proven, and a hunt that already sat the span with no kill ends `server` at its sixth refusal (its last
--   window, which killed nothing, unpaid). The apply runs the files back to back, so that gap is minutes.
-- CLIENT: the end card's label (src/data/text/summary.js end_no_kills, src/hunt-view/summary-model.js END_WORDS), a friend's end in a party
--   (src/data/party-words.js). Until it ships an old client's card reads the plain "Hunt ended".
-- GUARDS: tests/hunt-core/no-kills.mjs (the engine, browser closed: two Careful Level 1 tanks far under Krell's Hold, the party that kills,
--   the late joiner, a restarted world, the yard, every open ground's kill gaps at its floor in each stance), tests/hunt-live.mjs LV-NOKILLS
--   (viewed and closed), tests/hunt-sessions-settle.mjs NO-KILLS (this proof's two refusals on the replayed chain; a mutant on each clause)
--   and VALUE (a no_kills end two minutes in). The dial's evidence: tools/balance-program/redesign/kill-gaps.mjs.
-- REVERSIBLE: take the NO-KILLS block out of hr_hunt_settle_session (§0's pre image is 1062's post); the end reason, its row and the world
--   field are the catalogue's.
-- WIPE: nothing new to wipe.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- The body is the image this file splices (the replayed chain's after 1062-store-step.sql) or this file's own (a second apply): md5 of
-- prosrc with carriage returns removed.
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from public.hr_hunt_end_reasons where reason = 'no_kills' and resumes)
     or public.hr_hunt_limit('no_kill_min') is null
     or not coalesce((select (fields->'world') ? 'killAt' from public.hr_hunt_world_shape where id), false) then
    raise exception 'PRECONDITION: apply 1069-gear-phase-b-hunt-sessions-catalogue.generated.sql as lane/no-kills regenerated it first (END_ORDER''s no_kills, hr_hunt_limits.no_kill_min, the world''s killAt)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)');
  if v_md5 is null then raise exception 'PIN: hr_hunt_settle_session is missing'; end if;
  if v_md5 is distinct from 'a2991dfe16b083693b702f7a910ede1e' and v_md5 is distinct from 'ac46e6cd96b5ce7ebcc5f5d5db516851' then
    raise exception 'PIN: hr_hunt_settle_session is neither the image this file splices (a2991dfe) nor its own (ac46e6cd): md5 % - another file moved it; re-pin', v_md5;
  end if;
end $mig$;

-- ── §1 THE PROOF (hr_hunt_settle_session, one splice; a second apply finds the post image) ─
do $mig$
declare v_def text; v_old text; v_new text; v_n int;
begin
  v_def := replace(pg_get_functiondef('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure), chr(13), '');
  if strpos(v_def, 'NO-KILLS') = 0 then
    v_old := $a$      -- CALL-OUT (2027-03-12-boss-call.sql): the room's ends, on a room only.$a$;
    v_new := $a$      -- NO-KILLS (1094-no-kills.sql): no monster in the instance died for the limit's minutes (the engine's reading of its
      -- world, floored at the hero's own hunt start). Provable as no_fight's is: hunting that long, and no kill in this window (a window is
      -- at most the settle's 2 min span, far under the limit). It can only stop value.
      when 'no_kills' then v_end_at >= v_s.hunt_from + make_interval(mins => public.hr_hunt_limit('no_kill_min'))
                           and not exists (select 1 from public.player_ledger l
                                            where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from
                                              and jsonb_typeof(l.meta->'kills') = 'number' and (l.meta->>'kills')::numeric > 0)
$a$ || v_old;
    v_n := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
    if v_n <> 1 then raise exception 'hr_hunt_settle_session: NO-KILLS anchor matched % times (need 1): the body moved', v_n; end if;
    execute replace(v_def, v_old, v_new);
  end if;
end $mig$;

-- ── §4 THE SELF-CHECK, BY EXECUTING IT (rolled back) ─────────────────────────
-- Through hr_hunt_apply_instance itself as the engine proposes it, one solo probe hero: (a) a no_kills end one swing before the limit's
-- minutes is refused end_not_proven and moves nothing; (b) past them with a kill in the window, refused too; (c) past them with no kill,
-- the session ends no_kills at the engine's instant, an automatic end; (d) the splice once, the body §0's post pin, grants unchanged.
do $$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-00000e0c1001';
  k   text := '000000c0-0000-4000-a000-0000';
  v jsonb; v_g text; v_s uuid; v_at timestamptz; v_t bigint; v_min int;
begin
  begin
    execute $f$
      create function pg_temp.hr_nk_settle(p_inst uuid, p_swings bigint, p_kills int, p_reason text) returns jsonb
      language plpgsql set search_path = public, pg_catalog as $b$
      -- One instance window of p_swings swings, as the engine proposes it: its one member's p_kills, ending p_reason.
      declare v_i public.hunt_instances%rowtype; v_s public.hunt_sessions%rowtype; v_t bigint; v_to timestamptz;
              v_eat timestamptz; v_mto timestamptz; v_ver bigint; v_s0 bigint; v_e jsonb;
      begin
        perform set_config('request.jwt.claim.sub', '', true);
        select * into v_i from public.hunt_instances where id = p_inst;
        select * into v_s from public.hunt_sessions where instance_id = p_inst and ended_at is null;
        v_t := public.hr_hunt_limit('swing_interval_ms');
        v_eat := v_s.settled_to + make_interval(secs => p_swings * v_t / 1000.0);
        v_mto := v_eat + interval '1 millisecond';
        v_to := v_i.settled_to + make_interval(secs => p_swings * v_t / 1000.0);
        v_s0 := public.hr_stamina_of(v_s.user_id, v_s.slot, v_s.settled_to);
        select version into v_ver from public.player_state where user_id = v_s.user_id and slot = v_s.slot;
        execute 'set local role hr_engine';
        v_e := public.hr_hunt_apply_instance(p_inst, v_i.world_swing,
          jsonb_build_object('to', v_to, 'world_swing', v_i.world_swing + p_swings, 'world', null),
          jsonb_build_array(jsonb_build_object('user', v_s.user_id, 'slot', v_s.slot, 'session', v_s.id,
            'version', v_ver, 'intent', gen_random_uuid(),
            'delta', jsonb_build_object('accrued_to', v_mto, 'level_xp', p_kills,
              'journal', jsonb_build_object('kind', 'combat', 'intent', 'accrue',
                'meta', jsonb_build_object('ms', p_swings * v_t, 'ticks', p_swings, 'kills', p_kills, 'mon', v_s.hunt_id, 'from', v_s.settled_to, 'to', v_mto))),
            'hunt', jsonb_build_object('swing_from', v_s.swing_index, 'swing_to', v_s.swing_index + p_swings, 'to', v_mto,
              'next_swing_at', v_mto, 'uses', '{}'::jsonb, 'paid_ms', p_swings * v_t, 'raw_xp', '{}'::jsonb,
              'hints', jsonb_build_object('slot_dry', '{}'::jsonb, 'rare_drop', '[]'::jsonb, 'death', '[]'::jsonb),
              'ended', jsonb_build_object('reason', p_reason, 'at', v_eat), 'buys', '{}'::jsonb, 'cover', '{}'::jsonb,
              'stamina', greatest(0, v_s0 - p_swings * v_t), 'death_xp', '[]'::jsonb, 'unit_id', null, 'tick_ms', v_t),
            'analyzer', null)), null, null);
        execute 'reset role';
        return v_e;
      end $b$ $f$;
    -- a hunting ground of the Danger scale with no exit Level, the first by its floor (1072-retire-tier-chain.sql's pick)
    select g.hunt_id into v_g from public.hr_danger_grounds g join public.hr_hunt_grounds h on h.hunt_id = g.hunt_id join public.hr_hunts u on u.hunt_id = g.hunt_id
     where h.ends_at_level is null order by u.band_min, g.hunt_id limit 1;
    if v_g is null then raise exception 'VERIFY CANNOT RUN: no ground on the Danger scale without an exit Level'; end if;
    update public.hr_hunt_config set enabled = true where id;
    v_t := public.hr_hunt_limit('swing_interval_ms');
    v_min := public.hr_hunt_limit('no_kill_min');
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    insert into auth.users (id) values (v_a) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_a, 'Probe No Kills') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_a, 'no-kills §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = v_a and slot = 0;
    insert into public.social_presence (user_id, slot, seen_at) values (v_a, 0, now()) on conflict (user_id) do update set seen_at = now();
    v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, (k || '0e0c1100')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the enter on % answered %', v_g, v; end if;
    select id into v_s from public.hunt_sessions where user_id = v_a and slot = 0 and ended_at is null;
    v_at := date_trunc('second', now() - make_interval(mins => v_min * 2));
    update public.hunt_sessions set entered_at = v_at - interval '1 minute', hunt_from = v_at, settled_to = v_at, next_swing_at = v_at where id = v_s;
    update public.hunt_instances set settled_to = v_at, next_swing_at = v_at
     where id = (select instance_id from public.hunt_sessions where id = v_s);

    -- (a) ONE SWING BEFORE THE LIMIT'S MINUTES: not proven, nothing moves.
    v := pg_temp.hr_nk_settle((select instance_id from public.hunt_sessions where id = v_s), (v_min * 60000 / v_t) - 1, 0, 'no_kills');
    if v->>'error' is distinct from 'end_not_proven' or (select ended_at from public.hunt_sessions where id = v_s) is not null
       or (select settled_to from public.hunt_sessions where id = v_s) <> v_at then
      raise exception 'VERIFY(a): a no_kills end one swing before % minutes answered %', v_min, v; end if;
    -- (b) PAST THEM, A KILL IN THE WINDOW: not proven, nothing moves.
    v := pg_temp.hr_nk_settle((select instance_id from public.hunt_sessions where id = v_s), v_min * 60000 / v_t, 1, 'no_kills');
    if v->>'error' is distinct from 'end_not_proven' or (select ended_at from public.hunt_sessions where id = v_s) is not null
       or (select settled_to from public.hunt_sessions where id = v_s) <> v_at then
      raise exception 'VERIFY(b): a no_kills end with a kill in its window answered %', v; end if;
    -- (c) THE HONEST END: at the limit's minutes, no kill in the window.
    v := pg_temp.hr_nk_settle((select instance_id from public.hunt_sessions where id = v_s), v_min * 60000 / v_t, 0, 'no_kills');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the honest no_kills end answered %', v; end if;
    if (select end_reason from public.hunt_sessions where id = v_s) is distinct from 'no_kills'
       or (select ended_at from public.hunt_sessions where id = v_s) is distinct from v_at + make_interval(mins => v_min) then
      raise exception 'VERIFY(c): the session ended % at %', (select end_reason from public.hunt_sessions where id = v_s),
        (select ended_at from public.hunt_sessions where id = v_s); end if;
    if not coalesce((select resumes from public.hr_hunt_end_reasons where reason = 'no_kills'), false)
       or (select ord from public.hr_hunt_end_reasons where reason = 'no_kills') is distinct from (select ord + 1 from public.hr_hunt_end_reasons where reason = 'no_fight') then
      raise exception 'VERIFY(c): no_kills is not an automatic end right after no_fight'; end if;
    raise exception using errcode = 'HRNKS', message = 'no-kills §4 complete - rolling back';
  exception when sqlstate 'HRNKS' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_a) or to_regprocedure('pg_temp.hr_nk_settle(uuid,bigint,integer,text)') is not null then
    raise exception 'VERIFY: §4 LEAKED a probe row or function'; end if;
  -- (d) THE SPLICE ONCE, THE BODY §0's POST PIN (so a second apply passes §0 and moves no body), NO CLIENT ROLE ON IT.
  if (select (length(prosrc) - length(replace(prosrc, 'NO-KILLS', ''))) / length('NO-KILLS')
        from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure) <> 1 then
    raise exception 'VERIFY(d): hr_hunt_settle_session carries the NO-KILLS splice other than once'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure)
     is distinct from 'ac46e6cd96b5ce7ebcc5f5d5db516851' then
    raise exception 'VERIFY(d): hr_hunt_settle_session landed as md5 %, not §0''s post pin',
      (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure); end if;
  if has_function_privilege('anon', 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'execute') then
    raise exception 'VERIFY(d): a client role executes hr_hunt_settle_session'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'no-kills: a no_kills end is proven by % hunted minutes and a window with no kill; refused otherwise', public.hr_hunt_limit('no_kill_min');
end $$;
