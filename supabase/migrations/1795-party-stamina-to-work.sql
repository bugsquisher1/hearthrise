-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1795-party-stamina-to-work.sql — WHEN ONE HERO'S STAMINA BRINGS THE PARTY HOME, THE WHOLE PARTY GOES TO WORK
--
-- STATUS: supabase/migration-notes/1795-party-stamina-to-work.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-250 (a job may take gold and goods with nobody pressing, as S-183's does).
-- ORDER: after 1575-stamina-to-work.sql. hr_hunt_resume is written whole on 1575's image, pinned in §0.
--
-- THE GAP (live since v0.3.38, found by playing it, 2026-12-23). 1575 sends a hero back to its last town job when ITS stamina or hours end the
-- hunt. A party comes home together, so the other three end `party_member_left`, and those three waited in town: 8 h 32 min, 9 h 39 min and
-- 13 h 46 min in three replayed nights. In the ten days before, that was the most common end nobody pressed (50, against 37 on stamina).
-- THE RULE. The party came home because a companion's stamina or hours were spent: each hero follows its own choice, as if they were its own.
--   The cause is the server's own rows: a session of the same instance that ended at the same instant on `stamina` or `hours`.
--   ANY OTHER CAUSE stays as it was: a companion's death, a full bag, gold or supplies gone, a stop rule. The heroes can hunt again, and a job
--   would be in the way. A Leave sends nobody else home.
--   The choice, the gold cap, the goods, the door and "a player who acts first wins" are 1575's, untouched (hr_hunt_after_trade_start).
-- THE ORDER INSIDE A SETTLE. hr_hunt_apply_instance ends its members in seat order, each answered before the next is closed. So a hero closed
--   BEFORE the one whose stamina ended finds no cause yet and is written down as waiting; that hero's own turn then marks it.
-- A COMPANION OF ANOTHER ACCOUNT counts too. Its stamina can start this account's hero on the job that hero's own player left as its choice, at
--   most at that job's last fee: nothing a companion sends is read.
-- LOCKS. The marked rows are the instance's own, held since the settle locked its members; a waiting row is never one the sweep holds.
-- COST. Nothing while a hunt runs. At a party end one read by instance (hunt_sessions_instance_idx) a hero, at a stamina end one more.
-- EDGE: none. CLIENT: none. REVERSIBLE: put back the body §0 names (md5 098ed47e), saved before the apply. Running 1575 again does not do it: that file
--   splices, and on this body it would add its block a second time.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN ───────────────────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_hunt_resume(uuid,integer,uuid,text,bigint)');
  if to_regprocedure('public.hr_hunt_after_trade_start(uuid)') is null then raise exception 'PRECONDITION: apply 1575-stamina-to-work.sql first'; end if;
  -- ...or 1801-world-boss-after.sql's (this file's plus its event end): a retry restates this file's, and 1801's retry splices again
  if v_md5 is null or v_md5 not in ('098ed47e9ac02704b5047d3ed73218d7', '6c848aa7f5ab67c8f8c3119ffe2bc096', '316a8516d600ed102251b9b1969f5312') then
    raise exception 'PIN: hr_hunt_resume is neither 1575''s image nor this file''s (md5 %): another file moved it; re-derive §1', v_md5; end if;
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
begin
  -- AN AUTOMATIC END RESUMES WHAT THE CHARACTER WAS DOING (after the walk home).
  if p_end is null or not coalesce((select r.resumes from public.hr_hunt_end_reasons r where r.reason = p_end), false) then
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
  v_spent := p_end in ('stamina', 'hours')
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
            jsonb_build_object('reason', p_end, 'resumed', v_ok, 'kind', case when v_c.runs = 'job' then v_lk end,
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

-- ── §2 SELF-CHECK, rolled back whole: two heroes of one hunt, in both seat orders ──
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-00000017950a';
  c_b constant uuid := '000000c0-0000-4000-a000-00000017950b';
  c_hunt constant text := 'mill_cellar';
  v_from constant timestamptz := now() - interval '3 hours';
  v jsonb; v_u uuid; v_role text; v_rec text; v_n int; v_sa uuid; v_sb uuid; v_a jsonb; v_b jsonb; v_why text; v_first text; v_raised boolean := false;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) and has_function_privilege(v_role, 'public.hr_hunt_resume(uuid,integer,uuid,text,bigint)', 'execute') then
      raise exception 'party-stamina §2(a): % can execute hr_hunt_resume', v_role; end if;
  end loop;
  begin
    update public.hr_flags set enabled = true where key = 'trade_jobs';
    -- each hero has worked a gathering job, and enters the same ground
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-stamina §2 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-stamina §2-harness: no hero: %', v; end if;
      select e->>'id', least(3, (e->'quote'->>'count')::int) into v_rec, v_n
        from jsonb_array_elements(public.hr_trade_quotes_of(v_u, 0, null)) e where e->'quote'->>'ok' = 'true' and e->'inputs' = '{}'::jsonb order by e->>'id' limit 1;
      if v_rec is null then raise exception 'party-stamina §2-harness: a new hero can start no gathering job'; end if;
      v := public.hr_trade_job_quote(v_u, 0, v_rec, v_n);
      v := public.hr_trade_job_start(0, v_rec, v_n, coalesce((v #>> '{work,gold}')::bigint, (v->>'fee')::bigint), gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-stamina §2-harness: the first job refused: %', v; end if;
      update public.trade_jobs set started_at = v_from - interval '1 hour', ends_at = v_from - interval '30 minutes', settled_at = v_from - interval '30 minutes', end_reason = 'done', result = '{}'::jsonb
       where user_id = v_u;
      v := public.hr_hunt_enter(0, c_hunt, '[]'::jsonb, 0, null, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-stamina §2-harness: entering refused: %', v; end if;
      update public.hunt_sessions set entered_at = v_from, hunt_from = v_from where user_id = v_u and ended_at is null;
    end loop;
    select h.id into v_sa from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    select h.id into v_sb from public.hunt_sessions h where h.user_id = c_b and h.ended_at is null;
    perform public.hr_hunt_close(v_sa, 'stamina', v_from + interval '1 hour', true);
    perform public.hr_hunt_close(v_sb, 'party_member_left', v_from + interval '1 hour', true);
    update public.hunt_sessions set instance_id = (select h.instance_id from public.hunt_sessions h where h.id = v_sa) where id = v_sb;
    -- (b) what ended A's hunt, and whether the hero it sent home goes to work: the companion answered first, then last
    for v_why, v_first in select w.why, f.first from (values ('stamina'), ('hours'), ('gold_out'), ('bag_full'), ('died')) w(why) cross join (values ('b'), ('a')) f(first) loop
      update public.hunt_sessions set end_reason = case when id = v_sa then v_why else 'party_member_left' end, after_done = null where id in (v_sa, v_sb);
      if v_first = 'b' then perform public.hr_hunt_resume(c_b, 0, v_sb, 'party_member_left', 0); end if;
      perform public.hr_hunt_resume(c_a, 0, v_sa, v_why, 0);
      if v_first = 'a' then perform public.hr_hunt_resume(c_b, 0, v_sb, 'party_member_left', 0); end if;
      select h.after_done into v_a from public.hunt_sessions h where h.id = v_sa;
      select h.after_done into v_b from public.hunt_sessions h where h.id = v_sb;
      if v_b->>'state' is distinct from (case when v_why in ('stamina', 'hours') then 'pending' else 'waited' end) or v_a->>'state' is distinct from v_b->>'state' then
        raise exception 'party-stamina §2(b): the end % (% answered first) left % and its companion %', v_why, v_first, v_a, v_b; end if;
      if v_b->>'state' = 'pending' and (v_b->>'kind' is distinct from 'trade_job' or v_b->>'id' is distinct from v_rec or v_b->>'at' is null) then
        raise exception 'party-stamina §2(b): the companion''s mark is %', v_b; end if;
    end loop;
    -- (c) an end at another instant is no cause, and a companion set to wait waits
    update public.hunt_sessions set end_reason = 'stamina', ended_at = ended_at - interval '1 second', after_done = null where id = v_sa;
    update public.hunt_sessions set after_done = null where id = v_sb;
    perform public.hr_hunt_resume(c_b, 0, v_sb, 'party_member_left', 0), public.hr_hunt_resume(c_a, 0, v_sa, 'stamina', 0);
    if (select h.after_done->>'state' from public.hunt_sessions h where h.id = v_sb) is distinct from 'waited' then raise exception 'party-stamina §2(c): an end at another instant sent the companion to work'; end if;
    update public.hunt_sessions set ended_at = ended_at + interval '1 second', after_done = null where id = v_sa;
    update public.hunt_sessions set after_choice = (select c.choice from public.hr_hunt_after_choices c where c.runs = 'nothing' limit 1), after_done = null where id = v_sb;
    perform public.hr_hunt_resume(c_b, 0, v_sb, 'party_member_left', 0), public.hr_hunt_resume(c_a, 0, v_sa, 'stamina', 0);
    if (select h.after_done->>'why' from public.hunt_sessions h where h.id = v_sb) is distinct from 'chose_wait' then raise exception 'party-stamina §2(c): a companion set to wait was sent to work'; end if;
    raise exception 'HR_PROBE_ROLLBACK';
  exception when others then
    if sqlerrm <> 'HR_PROBE_ROLLBACK' then raise; end if;
    v_raised := true;
  end;
  if not v_raised then raise exception 'party-stamina §2: the probe did not roll back'; end if;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
end $chk$;
