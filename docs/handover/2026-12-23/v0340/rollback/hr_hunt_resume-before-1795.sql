-- hr_hunt_resume as v0.3.38 has it live (md5 of the body 098ed47e9ac02704b5047d3ed73218d7). Undoes 1795-party-stamina-to-work.sql.
-- Re-applying 1575 does not: it splices, and would add its block to 1795's text a second time.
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
  if v_why is not null and v_c.runs = 'job' and p_end in ('stamina', 'hours') and v_home is not null then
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
end $function$

;
revoke all on function public.hr_hunt_resume(uuid, integer, uuid, text, bigint) from public, anon, authenticated, service_role;
