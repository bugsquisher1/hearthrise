-- supabase/current/clan_seat_read__ungated.sql: clan_seat_read__ungated AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> clan_seat_read__ungated

CREATE OR REPLACE FUNCTION public.clan_seat_read__ungated(p_clan_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_clan public.clans%rowtype; v_next public.hr_castle_tiers%rowtype;
        v_cp bigint; v_stores jsonb; v_orders jsonb; v_t public.clan_tavern%rowtype;
        v_role text; v_charge text; v_lab int; v_members int; v_cap int; v_contrib int;
begin
  select role, charge into v_role, v_charge from public.clan_members
   where clan_id = p_clan_id and user_id = auth.uid();
  if v_role is null then
    return jsonb_build_object('ok', false, 'error', 'not_member');
  end if;
  perform public.clan_upkeep_settle(p_clan_id);
  v_cp := public.hr_clan_decay_cp(p_clan_id, auth.uid());
  update public.clan_members set last_seen = now()
    where clan_id = p_clan_id and user_id = auth.uid();

  select * into v_clan from public.clans where id = p_clan_id;
  select * into v_next from public.hr_castle_tiers where tier = v_clan.castle_tier + 1;
  select coalesce(jsonb_object_agg(item_id, qty), '{}'::jsonb) into v_stores
    from public.clan_stores where clan_id = p_clan_id and qty > 0;
  select coalesce(jsonb_agg(to_jsonb(o)), '[]'::jsonb) into v_orders
    from public.clan_work_orders o where o.clan_id = p_clan_id and o.phase in ('supply','labour');
  select * into v_t from public.clan_tavern where clan_id = p_clan_id;
  select coalesce(ticks, 0) into v_lab from public.clan_work_labour
   where clan_id = p_clan_id and user_id = auth.uid() and day_key = public.hr_utc_day_key();
  select count(*) into v_members from public.clan_members where clan_id = p_clan_id;
  select member_cap into v_cap from public.hr_castle_tiers where tier = v_clan.castle_tier;
  -- Exactly the query clan_tier_up gates on. Two copies of a rule drift; this
  -- one is a copy on purpose and the smoke suite pins the sentence it feeds.
  select count(distinct l.user_id) into v_contrib
    from public.clan_ledger l
    join public.clan_members m on m.clan_id = l.clan_id and m.user_id = l.user_id
   where l.clan_id = p_clan_id and l.kind = 'deposit'
     and m.joined_at < now() - interval '72 hours';

  return jsonb_build_object('ok', true,
    'castle_tier', v_clan.castle_tier,
    'standing', v_clan.standing,
    'treasury', v_clan.treasury,
    'upgrades', coalesce(v_clan.upgrades, '{}'::jsonb),
    'upkeep_state', v_clan.upkeep_state,
    'next_tier', case when v_next.tier is null then null else to_jsonb(v_next) end,
    'my_cp', v_cp,
    'my_role', v_role,
    'my_charge', v_charge,
    'my_labour_today', coalesce(v_lab, 0),
    'members', v_members,
    'member_cap', coalesce(v_cap, 10),
    'tier_contributors', coalesce(v_contrib, 0),
    'stores', v_stores,
    'orders', v_orders,
    'build_slots', 1 + floor(greatest(1, v_clan.castle_tier) / 3),
    'building_cap', v_clan.castle_tier * 2,
    'feast_meter', coalesce(v_t.feast_meter, 0),
    'feast_until', v_t.feast_until,
    'feast_cd_until', v_t.feast_cd_until);
end $function$;
