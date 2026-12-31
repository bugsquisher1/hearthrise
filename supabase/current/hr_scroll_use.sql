-- supabase/current/hr_scroll_use.sql: hr_scroll_use AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_scroll_use

CREATE OR REPLACE FUNCTION public.hr_scroll_use(p_slot integer, p_id bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_no jsonb; s public.hr_death_scrolls%rowtype; k record; v_blessed boolean := false;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'scroll_use', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  select * into s from public.hr_death_scrolls d where d.id = p_id and d.user_id = v_uid and d.slot = p_slot for update;
  if s.id is null or s.taken_at is not null then return public.hr_note_rejection('scroll_use', p_slot, jsonb_build_object('ok', false, 'error', 'no_scroll')); end if;
  if s.used_at is not null then return public.hr_state_of(v_uid, p_slot); end if;
  -- a hunt's numbers were drawn from the hero as it set out
  v_no := public.hr_hunt_open_refusal('scroll_use', v_uid, p_slot);
  if v_no is not null then return v_no; end if;
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_playing(v_uid, p_slot) and not public.hr_trains(v_uid, p_slot) then return public.hr_note_rejection('scroll_use', p_slot, jsonb_build_object('ok', false, 'error', 'hero_busy')); end if;
  if s.blessing then
    insert into public.player_blessings (user_id, slot, tier, paid, bought_at) values (v_uid, p_slot, 1, 0, now()) on conflict (user_id, slot, tier) do nothing;
    v_blessed := found;
  end if;
  -- its XP was given before and the hero still holds a Blessing: there is nothing to give yet
  if s.xp_at is not null and not v_blessed then return public.hr_state_of(v_uid, p_slot); end if;
  update public.hr_death_scrolls d set xp_at = coalesce(d.xp_at, clock_timestamp()), seen_at = coalesce(d.seen_at, clock_timestamp()),
         used_at = case when v_blessed or not d.blessing then clock_timestamp() end where d.id = s.id;
  if s.xp_at is null then
    update public.player_state h set level_xp = h.level_xp + coalesce((s.xp->>'level')::bigint, 0) where h.user_id = v_uid and h.slot = p_slot;
    for k in select e.key as skill, e.value::bigint as n from jsonb_each_text(s.xp) e where e.key <> 'level' order by 1 loop
      update public.player_skills p set xp = p.xp + k.n where p.user_id = v_uid and p.slot = p_slot and p.skill_id = k.skill;
      if not found then raise exception '2380: the hero has no skill %', k.skill; end if;
    end loop;
  end if;
  update public.player_state h set version = h.version + 1 where h.user_id = v_uid and h.slot = p_slot;
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values (v_uid, p_slot, 'admin', 'death_scroll:' || s.id, 0, 0, 0, 0, 0,
            jsonb_build_object('reason', 'death_scroll', 'scroll', s.id, 'death', s.event_id, 'died_at', s.died_at, 'xp', case when s.xp_at is null then s.xp else '{}'::jsonb end,
                               'blessing', case when v_blessed then 'given' when s.blessing then 'kept' else 'none' end));
  perform public.hr_hero_nudge(h.user_id, h.slot) from public.player_state h where h.user_id = v_uid and h.slot <> p_slot;
  return public.hr_state_of(v_uid, p_slot);
end $function$;
