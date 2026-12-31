-- supabase/current/clan_work_labour__ungated.sql: clan_work_labour__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_work_labour__ungated

CREATE OR REPLACE FUNCTION public.clan_work_labour__ungated(p_clan_id uuid, p_order uuid, p_ticks integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c_call_clamp constant int := 200;
  c_day_cap    constant int := 400;
  v_day  text := public.hr_utc_day_key();
  v_o    public.clan_work_orders%rowtype;
  v_prev int := 0;
  v_new  int;
  v_add  int;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not exists (select 1 from public.clan_members where clan_id = p_clan_id and user_id = auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'not_member');
  end if;
  if p_ticks is null or p_ticks <= 0 then
    return jsonb_build_object('ok', false, 'error', 'bad_ticks');
  end if;
  select * into v_o from public.clan_work_orders where id = p_order and clan_id = p_clan_id;
  if v_o.id is null then return jsonb_build_object('ok', false, 'error', 'no_order'); end if;
  if v_o.phase <> 'labour' then
    return jsonb_build_object('ok', false, 'error', 'wrong_phase', 'phase', v_o.phase);
  end if;

  select ticks into v_prev from public.clan_work_labour
    where clan_id = p_clan_id and user_id = auth.uid() and day_key = v_day;
  v_prev := coalesce(v_prev, 0);
  v_new := least(c_day_cap, v_prev + least(p_ticks, c_call_clamp));
  v_add := v_new - v_prev;

  if v_add <= 0 then
    return jsonb_build_object('ok', true, 'added', 0, 'ticks_today', v_prev, 'capped', true,
      'labour_done', v_o.labour_done, 'labour_target', v_o.labour_target, 'phase', v_o.phase);
  end if;

  insert into public.clan_work_labour (clan_id, user_id, day_key, ticks)
    values (p_clan_id, auth.uid(), v_day, v_new)
    on conflict (clan_id, user_id, day_key) do update set ticks = excluded.ticks;

  update public.clan_work_orders set labour_done = labour_done + v_add
    where id = p_order returning * into v_o;
  update public.clan_members set last_seen = now()
    where clan_id = p_clan_id and user_id = auth.uid();
  insert into public.clan_ledger (clan_id, user_id, kind, item_id, qty)
    values (p_clan_id, auth.uid(), 'labour', v_o.building, v_add);

  return jsonb_build_object('ok', true, 'added', v_add, 'ticks_today', v_new,
    'capped', v_new >= c_day_cap, 'labour_done', v_o.labour_done,
    'labour_target', v_o.labour_target, 'phase', v_o.phase);
end $function$;
