-- supabase/current/clan_feast_call__ungated.sql: clan_feast_call__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_feast_call__ungated

CREATE OR REPLACE FUNCTION public.clan_feast_call__ungated(p_clan_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_clan public.clans%rowtype; v_role text;
  v_lv int; v_cap int; v_hours numeric; v_t public.clan_tavern%rowtype;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  select role into v_role from public.clan_members
    where clan_id = p_clan_id and user_id = auth.uid();
  if v_role is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  -- b228 reconcile: this migration re-creates clan_feast_call for the rebased
  -- feast XP, but clan-governance re-created it for the vice-leader gate. Run
  -- bonus-rebase LAST and carry BOTH — the vice permission gate lives here too,
  -- so neither change is lost. Requires clan-governance to have run first
  -- (hr_clan_may_post must exist).
  if not public.hr_clan_may_post(p_clan_id, auth.uid()) then
    return jsonb_build_object('ok', false, 'error', 'not_vice');
  end if;

  perform public.clan_upkeep_settle(p_clan_id);
  select * into v_clan from public.clans where id = p_clan_id;
  if v_clan.upkeep_state = 'dormant' then return jsonb_build_object('ok', false, 'error', 'dormant'); end if;
  v_lv := coalesce(nullif(v_clan.upgrades->>'tavern','')::int, 0);
  if v_lv < 1 then return jsonb_build_object('ok', false, 'error', 'no_tavern'); end if;
  v_cap := 600 + 120 * least(10, v_lv);

  insert into public.clan_tavern (clan_id) values (p_clan_id) on conflict (clan_id) do nothing;
  select * into v_t from public.clan_tavern where clan_id = p_clan_id;
  if v_t.feast_meter < v_cap then
    return jsonb_build_object('ok', false, 'error', 'meter_short', 'meter', v_t.feast_meter, 'cap', v_cap);
  end if;
  if v_t.feast_cd_until is not null and now() < v_t.feast_cd_until then
    return jsonb_build_object('ok', false, 'error', 'cooldown', 'ready_at', v_t.feast_cd_until);
  end if;

  v_hours := case when v_lv >= 10 then 4 when v_lv >= 7 then 3 when v_lv >= 4 then 2 else 1 end;
  -- Strained holds pay for it in ceremony: +50% cooldown. Never in levels.
  update public.clan_tavern
     set feast_meter = 0,
         feast_until = now() + make_interval(secs => v_hours * 3600),
         feast_cd_until = now() + make_interval(secs =>
           20 * 3600 * case when v_clan.upkeep_state = 'strained' then 1.5 else 1 end)
   where clan_id = p_clan_id returning * into v_t;

  insert into public.clan_ledger (clan_id, user_id, kind, qty)
    values (p_clan_id, auth.uid(), 'feast', v_hours);

  return jsonb_build_object('ok', true, 'tavern_level', v_lv, 'hours', v_hours,
    'feast_until', v_t.feast_until, 'feast_cd_until', v_t.feast_cd_until,
    -- b228 rebase: 0.18 / 0.15 / 0.12 / 0.08 → 0.04 / 0.03 / 0.02 / 0.01
    'all_xp', case when v_lv >= 10 then 0.04 when v_lv >= 7 then 0.03
                   when v_lv >= 4 then 0.02 else 0.01 end,
    'last_call_ms', case when v_lv >= 7 then 1800000 else 0 end);
end $function$;
