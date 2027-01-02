-- supabase/current/hr_leave_then_run.sql: hr_leave_then_run AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_leave_then_run

CREATE OR REPLACE FUNCTION public.hr_leave_then_run(p_plan uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- LEAVE-THEN (1268-leave-then.sql)
declare
  v_p public.hunt_leave_plans%rowtype; v_r jsonb; v_why text; v_res jsonb; v_sub text; v_claims text; v_sl int;
  v_key uuid;
begin
  select * into v_p from public.hunt_leave_plans where id = p_plan and state = 'waiting' for update skip locked;
  if not found then return null; end if;
  if not public.hr_leave_then_key(v_p.user_id, false) then return null; end if;
  if v_p.created_at <= now() - interval '30 minutes' then
    v_why := 'plan_expired';
  elsif exists (select 1 from public.hunt_sessions h where h.id = any (v_p.waits) and h.ended_at is null) then
    return null;
  elsif exists (select 1 from public.hunt_sessions h where h.user_id = v_p.user_id and h.slot = v_p.slot and h.entered_at > v_p.created_at) then
    -- THE PLAYER SENT THE HERO OUT AGAIN since the press: their own choice stands.
    v_why := 'moved_on';
  else
    v_key := md5('leave_then:' || v_p.id::text)::uuid;
    -- AS THE PLAN'S OWN PLAYER: the JWT subject for this one call, then put back (2027-04-25-hunt-itinerary.sql's pattern). A call that
    -- raises rolls the caller's subtransaction back, these settings with it.
    v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
    perform set_config('request.jwt.claim.sub', v_p.user_id::text, true),
            set_config('request.jwt.claims', jsonb_build_object('sub', v_p.user_id, 'role', 'authenticated')::text, true);
    if v_p.kind = 'join' then
      v_r := public.hr_hunt_party_join_with(v_p.slot, (v_p.args->>'invite')::uuid,
               array(select x.v::int from jsonb_array_elements_text(v_p.args->'bring') with ordinality x(v, n) order by x.n), v_key);
    else
      v_r := public.hr_party_invite_known(v_p.slot, (v_p.args->>'user')::uuid, (v_p.args->>'slot')::int, v_key);
    end if;
    perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
    if coalesce(v_r->>'ok', 'false') = 'true' then
      v_res := case when v_p.kind = 'join'
                    then jsonb_build_object('joined', coalesce(v_r->'joined', '[]'::jsonb), 'stepped_out', coalesce(v_r->'stepped_out', '[]'::jsonb),
                                            'passed', coalesce(v_r->'passed', '[]'::jsonb))
                    else jsonb_build_object('invited', v_r->'invited') end;
    elsif v_r->>'error' in ('rate_limited', 'intent_in_flight') then
      -- the next sweep asks again (bounded by plan_expired), behind every plan not tried since (Security S-113 C-1)
      update public.hunt_leave_plans set tried_at = now() where id = v_p.id and state = 'waiting';
      return jsonb_build_object('state', 'waiting', 'why', v_r->>'error');
    else
      v_why := left(regexp_replace(lower(coalesce(v_r->>'error', 'refused')), '[^a-z_]', '_', 'g'), 48);
    end if;
  end if;
  update public.hunt_leave_plans set state = case when v_why is null then 'done' else 'dropped' end, why = v_why, result = v_res, done_at = now()
   where id = v_p.id and state = 'waiting';
  -- A COPY TO AN OPEN PAGE: each hero of the plan, only where a client has it open (hr_frame_send never fails its caller).
  foreach v_sl in array v_p.slots loop perform public.hr_frame_send(v_p.user_id, v_sl, null); end loop;
  return jsonb_build_object('state', case when v_why is null then 'done' else 'dropped' end, 'why', v_why);
end $function$;
