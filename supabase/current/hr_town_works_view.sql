-- supabase/current/hr_town_works_view.sql: hr_town_works_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_works_view

CREATE OR REPLACE FUNCTION public.hr_town_works_view(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_p   public.hr_town_works%rowtype;
  v_g   public.town_works_gifts%rowtype;
  v_total bigint; v_finished timestamptz; v_goal bigint; v_given bigint; v_left bigint; v_day_left bigint; v_floor bigint; v_place int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'town_works_view', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- TODAY'S GOAL (1014-works-goal-sized.sql): the first read of a UTC day sizes it; a failed sizing keeps yesterday's goal
  begin
    perform public.hr_town_works_size();
  exception when others then
    raise warning 'hr_town_works_view: sizing the goal failed, yesterday''s stands: %', sqlerrm;
  end;
  -- THE PROJECT ON SHOW: the first still being built, else the last that finished
  select w.* into v_p from public.hr_town_works w
    left join public.town_works_totals t on t.project_id = w.project_id
   order by coalesce(t.total, 0) >= public.hr_town_works_goal(w.project_id),
            case when coalesce(t.total, 0) >= public.hr_town_works_goal(w.project_id) then -w.ord else w.ord end
   limit 1;
  if not found then return jsonb_build_object('ok', false, 'error', 'catalogue_missing'); end if;
  select t.total, t.finished_at into v_total, v_finished from public.town_works_totals t where t.project_id = v_p.project_id;
  v_total := coalesce(v_total, 0);
  v_goal := public.hr_town_works_goal(v_p.project_id);
  v_p.stage_at := public.hr_town_works_stages(v_p.stage_at, v_goal);
  v_left := greatest(v_goal - v_total, 0);
  v_given := public.hr_town_works_given_today(v_uid);
  v_day_left := greatest(v_p.per_day - v_given, 0);
  v_floor := least(v_p.min_gift, greatest(v_left, 1));
  select * into v_g from public.town_works_gifts g where g.project_id = v_p.project_id and g.user_id = v_uid;
  -- THIS ACCOUNT'S PLACE: an account with no hero left to show holds none
  if v_g.user_id is not null and public.hr_town_works_lead(v_uid, v_g.by_slot) is not null then
    select 1 + count(*)::int into v_place from public.town_works_gifts o
     where o.project_id = v_p.project_id
       and (o.gold > v_g.gold or (o.gold = v_g.gold and (o.last_at, o.user_id) < (v_g.last_at, v_g.user_id)))
       and public.hr_town_works_lead(o.user_id, o.by_slot) is not null;
  end if;
  return jsonb_build_object('ok', true, 'project', v_p.project_id, 'name', v_p.name, 'total', v_total, 'goal', v_goal, 'left', v_left, 'stage_at', to_jsonb(v_p.stage_at),
    'stage', public.hr_town_works_stage(v_p.stage_at, v_total), 'finished', v_left = 0,
    -- HAVORA-REMEMBERS (1626-havora-remembers.sql): the day it was finished
    'finished_ms', case when v_left = 0 then floor(extract(epoch from v_finished) * 1000)::bigint end,
    'min_gift', v_floor, 'per_day', v_p.per_day, 'given_today', v_given, 'left_today', v_day_left,
    -- the most this account can give right now, 0 when what's left today is under the smallest gift
    'max_gift', case when v_left > 0 and least(v_day_left, v_left) >= v_floor then least(v_day_left, v_left) else 0 end,
    'last_gift', v_g.last_gift, 'gold', coalesce(v_g.gold, 0), 'place', v_place,
    'plaque', public.hr_town_works_plaque(v_p.project_id, v_uid, v_p.plaque_top));
end $function$;
