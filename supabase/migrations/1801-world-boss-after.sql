-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1801-world-boss-after.sql — WHEN MOSSBACK'S EVENT CLOSES, THE HERO GOES ON TO WHAT ITS PLAYER PICKED
--   (claude/project-thread-ha7qcs, 2026-12-23, for v0.3.40; the coordinator: "so nobody comes back to an idle hero").
--
-- STATUS: supabase/migration-notes/1801-world-boss-after.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-256 (a job or the yard may take gold and goods with nobody pressing, as S-183's does).
-- ORDER: after 1795-party-stamina-to-work.sql and 1796-world-boss-hunt-points.sql. hr_hunt_resume is written whole on 1795's image, pinned in §0.
--
-- THE GAP (played 2026-12-23). The minute's tick closes a hunt in his room with the statement a pressed Leave runs (1562), so the hunt ends
--   `left`. A pressed Leave runs no "When the hunt ends" choice, on purpose. After a three-day event every hero stood in town until its player
--   came back.
-- THE RULE. A hunt his event sent home follows its hero's own choice, as at an automatic end: back to the job, a training start, or waiting in
--   town. The job is the last town job too (1575 starts it after stamina or hours alone, because after any other end the hero can go back
--   out: here the ground itself has closed).
--   WHO SAYS SO: hr_world_boss_hunts.home_at (1796), one row a hunt, written by hr_world_boss_tick alone and only on a hunt nobody was leaving.
--   A LEAVE PRESSED FIRST STAYS A LEAVE: the tick skips a hunt that is leaving, so it has no home_at and its hero waits in town, as before.
--   A DEATH, a full bag or an empty purse in the seconds before the close stay what they are. A companion's end in those seconds, which brings
--   the others home `party_member_left`, does not: the event was sending them home.
--   KEEP GOING (1186) does not run: neither end is one it lists, and his room is no ground of the road.
--   The gold cap, the goods, the doors and "a player who acts first wins" are 1575's and the itinerary's, untouched.
-- THE JOURNAL. The hunt's `resume` row says `event_over` where it would say `left`.
-- COST. One read by primary key when a hunt ends by a Leave or a companion's end. Nothing while a hunt runs.
-- EDGE: none. CLIENT: either order. REVERSIBLE: re-apply 1795-party-stamina-to-work.sql after adding this file's md5 to its pin, or restate its body.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ───────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_world_boss_hunts') is null then raise exception 'PRECONDITION: apply 1796-world-boss-hunt-points.sql first'; end if;
  if to_regprocedure('public.hr_hunt_after_trade_start(uuid)') is null then raise exception 'PRECONDITION: apply 1575-stamina-to-work.sql first'; end if;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_hunt_resume(uuid,integer,uuid,text,bigint)');
  if v_md5 is null or v_md5 not in ('6c848aa7f5ab67c8f8c3119ffe2bc096', '316a8516d600ed102251b9b1969f5312') then
    raise exception 'PIN: hr_hunt_resume is neither 1795''s image nor this file''s (md5 %): another file moved it; re-derive §1', v_md5; end if;
end $mig$;

-- ── §1 THE END ───────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_hunt_resume(p_user uuid, p_slot integer, p_session uuid, p_end text, p_ev0 bigint)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_lk text; v_li text; v_ll int; v_home timestamptz; v_ok boolean; v_plan jsonb; v_left int; v_why text;
  -- HUNT-ITINERARY: the hunt's frozen choice, what its row runs, and what came of it
  v_def text; v_choice text; v_skill text; v_c public.hr_hunt_after_choices%rowtype; v_done jsonb;
  v_tj jsonb;   -- STAMINA-TO-WORK (1575-stamina-to-work.sql): the last town job, when the stamina or the hours ended this hunt
  v_spent boolean;   -- PARTY-STAMINA (1795-party-stamina-to-work.sql): the hero's own stamina or hours ended it, or a companion's
  v_mate uuid;       -- PARTY-STAMINA: the hunt of a companion this end sent home
  v_event boolean;   -- WORLD-BOSS-AFTER (1801-world-boss-after.sql): the world boss's event closed and sent this hunt home
begin
  -- AN AUTOMATIC END RESUMES WHAT THE CHARACTER WAS DOING (after the walk home).
  -- WORLD-BOSS-AFTER (1801-world-boss-after.sql): his event closes a hunt with the statement a pressed Leave runs, so it ends `left`. Nobody
  -- pressed it, and hr_world_boss_hunts.home_at (1796), written by the event's own tick alone, says so: the choice runs, as at any automatic end.
  v_event := coalesce(p_end in ('left', 'party_member_left'), false) and exists (
    select 1 from public.hr_world_boss_hunts x where x.user_id = p_user and x.session_id = p_session and x.home_at is not null);
  if p_end is null or not (v_event or coalesce((select r.resumes from public.hr_hunt_end_reasons r where r.reason = p_end), false)) then
    return; end if;
  -- KEEP-GOING (1186-keep-going.sql): the company's switch is on and this end is one it carries on after: the hero comes home and waits for
  -- the press given in advance (hr_keep_going_press, the after-hunt sweep, a minute at most). Nothing starts and nothing resumes inside the
  -- settle; a press that cannot go runs this body again (the hunt then carries `keep`), the switch-off path below, whole.
  if public.hr_keep_going_holds(p_user, p_slot, p_session, p_end) then
    update public.hunt_sessions h
       set after_done = jsonb_build_object('state', 'keep',
                          'at', h.ended_at + make_interval(secs => coalesce((select t.travel_s from public.hr_hunt_travel t where t.hunt_id = h.hunt_id), 0)))
     where h.id = p_session;
    return;
  end if;
  select ps.last_activity_kind, ps.last_activity_id, ps.last_activity_left into v_lk, v_li, v_ll
    from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  select h.ended_at + make_interval(secs => coalesce((select t.travel_s from public.hr_hunt_travel t where t.hunt_id = h.hunt_id), 0)),
         h.after_choice, h.after_skill
    into v_home, v_choice, v_skill from public.hunt_sessions h where h.id = p_session;
  -- HUNT-ITINERARY: a hunt entered before this file, or one whose row is gone, takes the default.
  select r.default_choice into v_def from public.hr_hunt_after_rule r where r.id;
  select * into v_c from public.hr_hunt_after_choices c where c.choice = coalesce(v_choice, v_def);
  if not found then select * into v_c from public.hr_hunt_after_choices c where c.choice = v_def; end if;
  if v_c.runs = 'nothing' then
    -- HUNT-ITINERARY: the player chose to wait in town
    v_why := 'chose_wait';
  elsif v_c.runs = 'training' then
    -- HUNT-ITINERARY: a training session is opened by its ONE door in its own transaction (hr_hunt_after_start), never here
    v_why := 'pending';
  elsif v_lk is null or v_home is null then v_why := 'none';
  elsif not exists (select 1 from public.hr_activities a where a.kind = v_lk and a.activity_id = v_li) then v_why := 'gone';
  elsif exists (select 1 from public.hr_activities a
                 where a.kind = v_lk and a.activity_id = v_li and a.req_skill is not null and a.req_lv is not null
                   and coalesce((select public.hr_skill_level(a.req_skill, sk.xp) from public.player_skills sk
                                  where sk.user_id = p_user and sk.slot = p_slot and sk.skill_id = a.req_skill), 1) < a.req_lv) then
    v_why := 'level';
  else
    -- BENCH-RESUME: the kind's own rule (a bench: the count left at Enter, while one action's inputs are held).
    v_plan := public.hr_resume_plan(p_user, p_slot, v_lk, v_li, v_ll);
    if coalesce(v_plan->>'ok', 'false') <> 'true' then v_why := coalesce(v_plan->>'why', 'refused');
    else v_left := (v_plan->>'left')::int; end if;
  end if;
  -- PARTY-STAMINA (1795-party-stamina-to-work.sql): the end is the party's when a companion's stamina or hours ended at that same instant
  -- WORLD-BOSS-AFTER: ...or the event closed, and his room with it: the hero cannot go back in
  v_spent := v_event or p_end in ('stamina', 'hours')
    or p_end = 'party_member_left' and exists (
         select 1 from public.hunt_sessions h join public.hunt_sessions o on o.instance_id = h.instance_id and o.id <> h.id and o.ended_at = h.ended_at
          where h.id = p_session and o.end_reason in ('stamina', 'hours'));
  if v_why is not null and v_c.runs = 'job' and v_spent and v_home is not null then
    -- STAMINA-TO-WORK: the job starts by its ONE door in its own transaction (hr_hunt_after_trade_start), never here
    v_tj := public.hr_hunt_after_trade(p_user, p_slot);
    if v_tj is not null then v_why := 'pending'; end if;
  end if;
  v_ok := v_why is null;
  if v_ok then
    update public.player_state
       set active_kind = v_lk, active_id = v_li, active_since = v_home, accrued_to = v_home,
           -- BENCH-RESUME: the run's count, or none (as any activity statement without a count leaves it: hr_apply BENCH-COUNT).
           active_left = v_left,
           fight = '{}'::jsonb, version = version + 1, updated_at = now()
     where user_id = p_user and slot = p_slot;
    insert into public.hr_return_anchor (user_id, slot, real_return_at, updated_at)
      values (p_user, p_slot, v_home, now())
      on conflict (user_id, slot) do update
        set real_return_at = greatest(public.hr_return_anchor.real_return_at, excluded.real_return_at), updated_at = now();
  end if;
  -- BENCH-RESUME: the row says the count it restored, and why nothing was resumed.
  -- HUNT-ITINERARY: ...and the choice, when it is not the default (a default hunt's row is byte for byte the old one).
  insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id)
    values (p_user, p_slot, 'hunt', 'resume',
            jsonb_build_object('reason', case when v_event then 'event_over' else p_end end, 'resumed', v_ok, 'kind', case when v_c.runs = 'job' then v_lk end,
                               'id', case when v_c.runs = 'job' then v_li end, 'at', v_home)
              || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end
              || case when v_why is not null then jsonb_build_object('why', v_why) else '{}'::jsonb end
              || case when v_c.choice is distinct from v_def then jsonb_build_object('plan', v_c.choice) || case when v_c.runs = 'training' then jsonb_build_object('skill', v_skill) else '{}'::jsonb end
                      else '{}'::jsonb end, p_session);
  update public.hunt_session_events e
     set data = e.data || jsonb_build_object('resume', case when v_ok then jsonb_build_object('kind', v_lk, 'id', v_li, 'at', v_home)
                            || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end else null end)
   where e.session_id = p_session and e.id > p_ev0 and e.type = 'ended';
  -- HUNT-ITINERARY: what came of the hunt's choice, on the hunt (the envelope's hunt_after.last reads it).
  v_done := case
    when v_ok then jsonb_build_object('state', 'resumed', 'kind', v_lk, 'id', v_li, 'at', v_home)
                   || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end
    when v_c.runs = 'training' then jsonb_build_object('state', 'pending', 'skill', v_skill, 'place', v_c.place, 'at', v_home)
    when v_tj is not null then jsonb_build_object('state', 'pending', 'kind', 'trade_job', 'id', v_tj->>'id', 'left', v_tj->'left', 'at', v_home)
    else jsonb_build_object('state', 'waited', 'why', v_why, 'at', v_home)
           || case when v_c.runs = 'job' and v_lk is not null then jsonb_build_object('kind', v_lk, 'id', v_li) else '{}'::jsonb end end;
  update public.hunt_sessions set after_done = v_done where id = p_session;
  -- PARTY-STAMINA: a settle ends its heroes in seat order, so a companion this end sent home may have been answered before this hunt was closed.
  -- Its row says why it waits; with a town job to go back to, it is marked as this hero's was. The sweep starts it by the same door.
  if p_end in ('stamina', 'hours') then
    for v_mate, v_tj in
        select m.id, public.hr_hunt_after_trade(m.user_id, m.slot)
          from public.hunt_sessions h
          join public.hunt_sessions m on m.instance_id = h.instance_id and m.id <> h.id and m.ended_at = h.ended_at
          join public.hr_hunt_after_choices c on c.choice = coalesce(m.after_choice, v_def) and c.runs = 'job'
         where h.id = p_session and m.end_reason = 'party_member_left' and m.after_done->>'state' = 'waited'
           and m.after_done->>'kind' is distinct from 'trade_job'
         order by m.seat, m.id loop
      continue when v_tj is null;
      update public.hunt_sessions
         set after_done = jsonb_build_object('state', 'pending', 'kind', 'trade_job', 'id', v_tj->>'id', 'left', v_tj->'left', 'at', after_done->'at')
       where id = v_mate;
    end loop;
  end if;
end $function$;

-- not client-callable, as before
do $grants$
declare v_role text;
begin
  revoke all on function public.hr_hunt_resume(uuid, integer, uuid, text, bigint) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_resume(uuid, integer, uuid, text, bigint) from %I', v_role); end if;
  end loop;
end $grants$;

-- ── §2 SELF-CHECK, rolled back whole: one hero of his room, ended by the event and by its player, under each choice ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-00000018010a';
  r public.hr_world_boss_rule%rowtype; t record; v jsonb; v_role text; v_rec text; v_n int; v_fee bigint; v_sid uuid; v_done jsonb; v_g0 bigint;
  v_led int; v_raised boolean := false; v_from timestamptz := now() - interval '3 hours';
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', 'execute') then
      raise exception 'world-boss-after §2(a): % can execute hr_hunt_resume', v_role; end if;
  end loop;
  select * into r from public.hr_world_boss_rule where id;
  begin
    update public.hr_live_events set first_at = date_trunc('minute', now()) - interval '1 hour' where event_id = r.event_id;
    update public.hr_feature_switches set scope = 'everyone', accounts = '{}' where switch_id = r.switch_id;
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'world-boss-after §2 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'world-boss-after §2-harness: no hero: %', v; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = c_u;
    -- a gathering job this hero can start, worked and done
    select e->>'id', least(3, (e->'quote'->>'count')::int) into v_rec, v_n
      from jsonb_array_elements(public.hr_trade_quotes_of(c_u, 0, null)) e where e->'quote'->>'ok' = 'true' and e->'inputs' = '{}'::jsonb order by e->>'id' limit 1;
    if v_rec is null then raise exception 'world-boss-after §2-harness: the hero can start no gathering job'; end if;
    v := public.hr_trade_job_quote(c_u, 0, v_rec, v_n);
    v_fee := coalesce((v #>> '{work,gold}')::bigint, (v->>'fee')::bigint);
    v := public.hr_trade_job_start(0, v_rec, v_n, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'world-boss-after §2-harness: the first job refused: %', v; end if;
    update public.trade_jobs set started_at = v_from - interval '1 hour', ends_at = v_from - interval '30 minutes', settled_at = v_from - interval '30 minutes', end_reason = 'done', result = '{}'::jsonb
     where user_id = c_u;
    v := public.hr_world_boss_enter(0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'world-boss-after §2-harness: the door refused: %', v - 'state'; end if;
    select h.id into v_sid from public.hunt_sessions h where h.user_id = c_u and h.ended_at is null;
    update public.hunt_sessions set entered_at = v_from, hunt_from = v_from where id = v_sid;
    -- (b) his event closes: the tick sends the hunt home, and says so on its own row
    update public.hr_live_events set first_at = now() + interval '20 days' where event_id = r.event_id;
    perform public.hr_world_boss_tick();
    if (select x.home_at from public.hr_world_boss_hunts x where x.session_id = v_sid) is null then raise exception 'world-boss-after §2(b): the tick did not send the hunt home'; end if;
    perform public.hr_hunt_close(v_sid, 'left', v_from + interval '1 hour', true);
    -- (c) each choice after each end, with the event's mark and without it (a pressed Leave): what the settle writes on the hunt, null for nothing
    for t in select * from (values
        ('the event, back to the job',      'job',   null,    'left',              true,  'pending'),
        ('the event, never picked',         null,    null,    'left',              true,  'pending'),
        ('the event, by a companion''s end', 'job',  null,    'party_member_left', true,  'pending'),
        ('the event, wait in town',         'wait',  null,    'left',              true,  'waited'),
        ('the event, the yard',             'train', 'melee', 'left',              true,  'pending'),
        ('a pressed Leave',                 'job',   null,    'left',              false, null),
        ('a companion''s end',              'job',   null,    'party_member_left', false, 'waited'),
        ('a full bag as he left',           'job',   null,    'bag_full',          true,  'waited'),
        ('a death as he left',              'job',   null,    'died',              true,  'waited')) c(tag, choice, skill, why, sent, want) loop
      update public.hr_world_boss_hunts set home_at = case when t.sent then now() end where session_id = v_sid;
      update public.hunt_sessions set end_reason = t.why, after_choice = t.choice, after_skill = t.skill, after_done = null where id = v_sid;
      select count(*) into v_led from public.player_ledger l where l.user_id = c_u and l.intent = 'resume';
      perform public.hr_hunt_resume(c_u, 0, v_sid, t.why, 0);
      select h.after_done into v_done from public.hunt_sessions h where h.id = v_sid;
      if v_done->>'state' is distinct from t.want then raise exception 'world-boss-after §2(c) %: the end left %, want %', t.tag, v_done, t.want; end if;
      if t.want = 'pending' and coalesce(v_done->>'id', v_done->>'skill') is distinct from coalesce(t.skill, v_rec) then
        raise exception 'world-boss-after §2(c) %: the hero is sent to %', t.tag, v_done; end if;
      if (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'resume') - v_led <> (case when t.want is null then 0 else 1 end) then
        raise exception 'world-boss-after §2(c) %: the journal gained % rows', t.tag, (select count(*) from public.player_ledger l where l.user_id = c_u and l.intent = 'resume') - v_led; end if;
      if t.want is not null and (select l.meta->>'reason' from public.player_ledger l where l.user_id = c_u and l.intent = 'resume' order by l.id desc limit 1)
           is distinct from (case when t.sent and t.why in ('left', 'party_member_left') then 'event_over' else t.why end) then
        raise exception 'world-boss-after §2(c) %: the journal says %', t.tag, (select l.meta from public.player_ledger l where l.user_id = c_u and l.intent = 'resume' order by l.id desc limit 1); end if;
    end loop;
    -- (d) the sweep starts the job by its one door, once, for no more than last time
    update public.hr_world_boss_hunts set home_at = now() where session_id = v_sid;
    update public.hunt_sessions set end_reason = 'left', after_choice = 'job', after_skill = null, after_done = null where id = v_sid;
    perform public.hr_hunt_resume(c_u, 0, v_sid, 'left', 0);
    v_g0 := public.hr_purse_of(c_u);
    v_done := public.hr_hunt_after_start(v_sid);
    if v_done->>'state' is distinct from 'started' or (select count(*) from public.trade_jobs j where j.user_id = c_u and j.settled_at is null and j.recipe = v_rec and j.count <= v_n) <> 1
       or v_g0 - public.hr_purse_of(c_u) > v_fee then raise exception 'world-boss-after §2(d): the sweep did %, gold % to %', v_done, v_g0, public.hr_purse_of(c_u); end if;
    if public.hr_hunt_after_start(v_sid) is not null then raise exception 'world-boss-after §2(d): a second sweep started it again'; end if;
    raise exception 'HR_PROBE_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_PROBE_ROLLBACK' then raise; end if;
    v_raised := true;
  end;
  if not v_raised then raise exception 'world-boss-after §2: the probe did not roll back'; end if;
  if exists (select 1 from public.player_state where user_id = c_u) then raise exception 'world-boss-after §2: LEAKED a probe row'; end if;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
