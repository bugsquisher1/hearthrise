-- supabase/current/hr_hunt_after_job.sql: hr_hunt_after_job AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_after_job

CREATE OR REPLACE FUNCTION public.hr_hunt_after_job(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_st public.player_state%rowtype; v_k text; v_i text; v_left int; v_counted boolean;
begin
  select * into v_st from public.player_state where user_id = p_user and slot = p_slot;
  if not found then return null; end if;
  if v_st.active_kind = 'combat' then
    -- in a hunt: what Enter remembered
    v_k := v_st.last_activity_kind; v_i := v_st.last_activity_id; v_left := v_st.last_activity_left;
  elsif v_st.active_id is not null and v_st.active_kind = v_st.last_activity_kind and v_st.active_id = v_st.last_activity_id then
    -- in town, on the job
    v_k := v_st.active_kind; v_i := v_st.active_id;
    v_left := public.hr_activity_left(p_user, p_slot, v_k, v_i, v_st.active_left);
  elsif v_st.last_activity_stopped_at is not null
        and v_st.last_activity_stopped_at >= now() - make_interval(secs => (select r.job_grace_s from public.hr_hunt_after_rule r where r.id)) then
    -- in town, the player's Stop a moment ago
    v_k := v_st.last_activity_kind; v_i := v_st.last_activity_id;
    v_left := public.hr_activity_left(p_user, p_slot, v_k, v_i, v_st.last_activity_left);
  else
    -- in town, idle: a remembered job with no count (gathering) is still the job; a bench stopped on purpose is not
    v_k := v_st.last_activity_kind; v_i := v_st.last_activity_id; v_left := null;
  end if;
  -- STAMINA-TO-WORK (1575-stamina-to-work.sql): the last town job, where there is no old one to go back to
  if v_k is null or not exists (select 1 from public.hr_activities a where a.kind = v_k and a.activity_id = v_i) then return public.hr_hunt_after_trade(p_user, p_slot) - 'fee'; end if;
  -- the by-kind plan is the judge of whether a count is needed (a bench with none left is no job to go back to)
  v_counted := coalesce((public.hr_resume_plan(p_user, p_slot, v_k, v_i, null)->>'ok')::boolean, false) is false;
  if v_counted and v_left is null then return public.hr_hunt_after_trade(p_user, p_slot) - 'fee'; end if;
  return jsonb_build_object('kind', v_k, 'id', v_i) || case when v_left is not null then jsonb_build_object('left', v_left) else '{}'::jsonb end;
end $function$;
