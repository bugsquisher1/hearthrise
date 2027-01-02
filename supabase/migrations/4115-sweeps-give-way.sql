-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/4115-sweeps-give-way.sql — THE OTHER TIMED STARTS GIVE WAY TO A PRESS
--
-- STATUS: supabase/migration-notes/4115-sweeps-give-way.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 4114-queue-start-locks.sql (hr_rpc_hold), in the same sitting. EDGE: none. CLIENT: none.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): S-480.
--
-- WHY. 4114 did this for the work queue. Four more timed runs start several heroes in one transaction.
-- WHAT, each function restated whole:
--   hr_start_kept_sweep, hr_leave_then_sweep   wait 200 ms at most on a lock, then leave that party for the next run (ten seconds on).
--   hr_hunt_after_sweep, hr_job_then_sweep     (200 ms since 4114) take the press counters of every account they may start for before the first hero, in one
--                                              order. An account whose counter is busy is left for the next minute.
--   What runs outside a run's own per-start block takes only rows nobody holds, so a wait can't end the whole run.
-- EXPLOIT SURFACE: no verb, argument, grant or table. No price, pay, count or limit moves. A start that gives way is rolled back whole and keeps its key.
-- COST: a press of an account with a training start due waits for that minute's run to end.
-- TWICE: the same bytes. REVERSIBLE: the four bodies from the replay to 4114.
-- ════════════════════════════════════════════════════════════════════════

do $pre$
declare r record; v_src text;
begin
  if to_regprocedure('public.hr_rpc_hold(uuid,text)') is null then raise exception 'PRECONDITION: 4114-queue-start-locks.sql first'; end if;
  for r in select * from (values ('public.hr_hunt_after_sweep(integer)', 'e061adb1dbffcdd4919c542bdf1fc8ab'),
    ('public.hr_job_then_sweep(integer,uuid)', 'e2aa0666d46565048f7e631be39d90f3'),
    ('public.hr_start_kept_sweep(integer)', '1e33d57ac0a0493f1ada955eedad7e85'),
    ('public.hr_leave_then_sweep(integer)', 'f47bd6b257595b897f0924f9465d0019')) x(sig, was) loop
    select replace(p.prosrc, chr(13), '') into v_src from pg_proc p where p.oid = to_regprocedure(r.sig);
    if v_src is null or (md5(v_src) <> r.was and strpos(v_src, 'SWEEPS-GIVE-WAY (4115') = 0) then raise exception 'PIN: % is not the body this file restates; re-derive', r.sig; end if;
  end loop;
end $pre$;

CREATE OR REPLACE FUNCTION public.hr_hunt_after_sweep(p_limit integer DEFAULT 50)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
 SET lock_timeout TO '200ms'
AS $function$
declare v_id uuid; v_n int := 0; v_u uuid; v_busy uuid[] := '{}';
begin
  -- SWEEPS-GIVE-WAY (4115-sweeps-give-way.sql): every account this run may start for, its press counters first, in one order: a press of that account then waits
  -- with nothing in hand. An account whose counter is busy is left for the next minute
  for v_u in select distinct x.user_id from (
      (select s.user_id from public.hunt_sessions s where (s.after_done->>'state') = 'pending' and s.ended_at is not null order by s.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)))
      union all (select s.user_id from public.hunt_sessions s where (s.after_done->>'state') = 'keep' and s.ended_at is not null group by s.user_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500)))
      union all (select b.user_id from public.hunt_sessions b where (b.after_done->>'state') = 'back' and b.ended_at is not null and b.instance_id in (
        select s.instance_id from public.hunt_sessions s where (s.after_done->>'state') = 'back' and s.ended_at is not null and (s.after_done->>'at')::timestamptz <= now()
         group by s.instance_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500))))) x order by 1 loop
    begin
      perform public.hr_rpc_hold(v_u, 'hunt'), public.hr_rpc_hold(v_u, 'bank_move');
    exception when lock_not_available or deadlock_detected then v_busy := v_busy || v_u; end;
  end loop;
  for v_id in select s.id from public.hunt_sessions s
               where (s.after_done->>'state') = 'pending' and s.ended_at is not null and s.user_id <> all (v_busy)
               order by s.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if public.hr_hunt_after_start(v_id) is not null then v_n := v_n + 1; end if;
    exception when others then
      -- one hero's start can never stop the others': the hunt stays pending and the next minute tries again
      raise warning 'hr_hunt_after_sweep: % for hunt %', sqlerrm, v_id;
    end;
  end loop;
  -- KEEP-GOING (1186-keep-going.sql): the press given in advance, one an account with a hunt waiting on it (hunt_sessions_after_keep)
  for v_u in select s.user_id from public.hunt_sessions s
              where (s.after_done->>'state') = 'keep' and s.ended_at is not null and s.user_id <> all (v_busy)
              group by s.user_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if coalesce((public.hr_keep_going_press(v_u)->>'went')::int, 0) > 0 then v_n := v_n + 1; end if;
    exception when others then
      -- one account's press can never stop the others': its hunts stay waiting, and ten minutes on they fall back without one
      raise warning 'hr_hunt_after_sweep: keep going % for account %', sqlerrm, v_u;
    end;
  end loop;
  -- HERO-BACK (3602-hero-back.sql): the heroes that fell and are due, one hunt at a time (hunt_sessions_after_back)
  for v_id in select s.instance_id from public.hunt_sessions s
               where (s.after_done->>'state') = 'back' and s.ended_at is not null and (s.after_done->>'at')::timestamptz <= now()
                 and not exists (select 1 from public.hunt_sessions b where b.instance_id = s.instance_id and (b.after_done->>'state') = 'back' and b.user_id = any (v_busy))
               group by s.instance_id order by min(s.ended_at) limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if coalesce(public.hr_hunt_back_press(v_id), 0) > 0 then v_n := v_n + 1; end if;
    exception when others then
      -- one hunt's return can never stop the others': its heroes stay waiting, and an hour on they do without one
      raise warning 'hr_hunt_after_sweep: hero back % for hunt %', sqlerrm, v_id;
    end;
  end loop;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_job_then_sweep(p_limit integer DEFAULT 50, p_user uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
 SET lock_timeout TO '200ms'
AS $function$
declare v_id uuid; v_n int := 0; v_u uuid; v_busy uuid[] := '{}';
begin
  -- SWEEPS-GIVE-WAY (4115-sweeps-give-way.sql): every account this run may start for, its press counters first, in one order: a press of that account then waits
  -- with nothing in hand. An account whose counter is busy is left for the next minute
  for v_u in select distinct x.user_id from (
      select t.user_id from public.trade_job_then t where t.state = 'pending' and (p_user is null or t.user_id = p_user) order by t.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500))) x order by 1 loop
    begin
      perform public.hr_rpc_hold(v_u, 'hunt'), public.hr_rpc_hold(v_u, 'bank_move');
    exception when lock_not_available or deadlock_detected then v_busy := v_busy || v_u; end;
  end loop;
  for v_id in select t.job_id from public.trade_job_then t where t.state = 'pending' and (p_user is null or t.user_id = p_user) and t.user_id <> all (v_busy)
               order by t.ended_at limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      if public.hr_job_then_start(v_id) is not null then v_n := v_n + 1; end if;
    exception when others then
      -- one hero's start can never stop the others': the row stays pending and the next minute tries again
      raise warning 'hr_job_then_sweep: % for job %', sqlerrm, v_id;
    end;
  end loop;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_start_kept_sweep(p_limit integer DEFAULT 20)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
 SET lock_timeout TO '200ms'
AS $function$
-- START-KEPT (3260-start-kept.sql): each kept Start whose wait is over and that no page took, as its leader's own press. Answers how many hunts it started.
declare v_k record; v_r jsonb; v_pid uuid; v_n int := 0; v_sub text; v_claims text; v_sl int;
begin
  for v_k in select * from public.hunt_start_kept k where k.due_at <= now() order by k.due_at, k.user_id, k.slot limit greatest(1, least(coalesce(p_limit, 20), 200)) loop
    begin
      v_pid := public.hr_hunt_party_of(v_k.user_id, v_k.slot);
      if v_k.pressed_at < now() - interval '2 minutes'
         or not exists (select 1 from public.party_notices n where n.kind = 'ground_warn' and n.actor_user = v_k.user_id and n.actor_slot = v_k.slot
                           and n.hunt_id = v_k.hunt_id and n.risk = v_k.risk and n.at > now() - interval '2 minutes'
                           and exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = n.user_id and m.slot = n.slot))
         or coalesce(public.hr_party_hunt_risk(v_pid), public.hr_hero_risk_for(v_k.user_id, v_k.slot, v_k.hunt_id)) is distinct from v_k.risk then
        delete from public.hunt_start_kept k where k.user_id = v_k.user_id and k.slot = v_k.slot and k.pressed_at = v_k.pressed_at;
        continue;
      end if;
      -- AS THE LEADER'S OWN ACCOUNT for this one call, then put back (1268-leave-then.sql's pattern). A call that raises rolls these settings back with it.
      v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
      perform set_config('request.jwt.claim.sub', v_k.user_id::text, true),
              set_config('request.jwt.claims', jsonb_build_object('sub', v_k.user_id, 'role', 'authenticated')::text, true),
              set_config('hr.start_kept', (v_k.tries + 1)::text, true);
      v_r := public.hr_hunt_party_start(v_k.slot, v_k.hunt_id, md5('start_kept:' || v_k.user_id || ':' || v_k.slot || ':' || v_k.pressed_at)::uuid);
      perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true), set_config('hr.start_kept', '', true);
      if v_r->>'error' in ('rate_limited', 'intent_in_flight') then
        update public.hunt_start_kept k set due_at = now() + interval '10 seconds' where k.user_id = v_k.user_id and k.slot = v_k.slot and k.pressed_at = v_k.pressed_at;
      elsif v_r->>'error' is distinct from 'party_told' then
        delete from public.hunt_start_kept k where k.user_id = v_k.user_id and k.slot = v_k.slot and k.pressed_at = v_k.pressed_at;
      end if;
      if coalesce(v_r->>'ok', 'false') = 'true' then
        v_n := v_n + 1;
        -- a page that is open again sees its heroes go (hr_frame_send sends only to one, and never fails its caller)
        for v_sl in select m.slot from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_k.user_id order by m.seat loop
          perform public.hr_frame_send(v_k.user_id, v_sl, null);
        end loop;
      end if;
    exception when others then
      -- one kept press never stops the others'; two minutes bound it
      raise warning 'hr_start_kept_sweep: % for %/%', sqlerrm, v_k.user_id, v_k.slot;
      -- SWEEPS-GIVE-WAY (4115-sweeps-give-way.sql): a press that met a busy row is due at the next run, behind the others. Outside the block a wait would end the
      -- whole run, so the row only if no one holds it
      update public.hunt_start_kept k set due_at = now() + case when sqlstate in ('55P03', '40P01') then interval '0' else interval '10 seconds' end
       where (k.user_id, k.slot) = (select h.user_id, h.slot from public.hunt_start_kept h where h.user_id = v_k.user_id and h.slot = v_k.slot and h.pressed_at = v_k.pressed_at for update skip locked);
    end;
  end loop;
  return v_n;
end $function$;

CREATE OR REPLACE FUNCTION public.hr_leave_then_sweep(p_limit integer DEFAULT 50)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
 SET lock_timeout TO '200ms'
AS $function$
-- LEAVE-THEN (1268-leave-then.sql)
declare v_id uuid; v_n int := 0; v_r jsonb;
begin
  for v_id in select p.id from public.hunt_leave_plans p
               where p.state = 'waiting'
                 and (p.created_at <= now() - interval '30 minutes'
                      or not exists (select 1 from public.hunt_sessions h where h.id = any (p.waits) and h.ended_at is null))
               order by coalesce(p.tried_at, p.created_at), p.id
               limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      v_r := public.hr_leave_then_run(v_id);
      if v_r is not null and v_r->>'state' <> 'waiting' then v_n := v_n + 1; end if;
    exception when others then
      -- one plan can never stop the others': it stays waiting, the next sweep tries again behind every plan not tried since (tried_at;
      -- the row only if no one holds it), plan_expired bounds it
      raise warning 'hr_leave_then_sweep: % for plan %', sqlerrm, v_id;
      update public.hunt_leave_plans set tried_at = now()
       where id = (select q.id from public.hunt_leave_plans q where q.id = v_id and q.state = 'waiting' for update skip locked);
    end;
  end loop;
  -- RETENTION: the section reads a finished plan for ten minutes; the row is kept two days (what came of a press), then deleted.
  delete from public.hunt_leave_plans p
   where p.id in (select q.id from public.hunt_leave_plans q where q.state <> 'waiting' and q.done_at < now() - interval '2 days'
                   order by q.done_at limit 500 for update skip locked);   -- SWEEPS-GIVE-WAY (4115-sweeps-give-way.sql): never waited on
  return v_n;
end $function$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED ──────────────────────────────────────
do $chk$
declare r record; v_role text; v_n int;
begin
  select count(*) into v_n from pg_proc p where p.proconfig @> array['lock_timeout=200ms'] and p.prosecdef and p.pronamespace = 'public'::regnamespace
    and p.proname in ('hr_job_queue_sweep', 'hr_hunt_after_sweep', 'hr_job_then_sweep', 'hr_start_kept_sweep', 'hr_leave_then_sweep');
  if v_n <> 5 then raise exception 'VERIFY(a): % of 5 runs keep the 200 ms', v_n; end if;
  for r in select p.oid, p.proname, p.prosrc from pg_proc p where p.pronamespace = 'public'::regnamespace
             and p.proname in ('hr_hunt_after_sweep', 'hr_job_then_sweep', 'hr_start_kept_sweep', 'hr_leave_then_sweep') loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, r.oid, 'execute') then raise exception 'VERIFY(b): % can execute %', v_role, r.proname; end if;
    end loop;
    if r.proname in ('hr_hunt_after_sweep', 'hr_job_then_sweep') and (strpos(r.prosrc, 'public.hr_rpc_hold(') = 0
       or strpos(r.prosrc, 'public.hr_rpc_hold(') > strpos(r.prosrc, case r.proname when 'hr_hunt_after_sweep' then 'public.hr_hunt_after_start(' else 'public.hr_job_then_start(' end)) then
      raise exception 'VERIFY(c): % starts a hero before it holds the counters', r.proname; end if;
  end loop;
  raise notice '4115-sweeps-give-way: five runs give way in 200 ms, the two training runs hold counters first; all green';
end $chk$;
