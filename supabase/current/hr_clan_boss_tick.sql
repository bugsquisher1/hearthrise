-- supabase/current/hr_clan_boss_tick.sql: hr_clan_boss_tick AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_clan_boss_tick

CREATE OR REPLACE FUNCTION public.hr_clan_boss_tick()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  r public.hr_clan_boss_rule%rowtype; f public.hr_clan_boss_fights%rowtype; s record; a record; v_home int := 0; v_done int := 0; v_sum bigint; v_weight bigint; v_n int;
  v_counts jsonb; v_board jsonb; v_by text; v_left int; v_shut boolean;
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  -- nothing to do is no fight open AND nobody in his room: a fight that closed as it fell short of a piece still has its hunts to send home
  if not exists (select 1 from public.hr_clan_boss_fights q where q.closed_at is null)
     and not exists (select 1 from public.hunt_sessions h where h.hunt_id = (select q.hunt_id from public.hr_clan_boss_rule q where q.id) and h.ended_at is null and h.leave_at is null and h.change_at is null) then
    return jsonb_build_object('ok', true); end if;
  if not pg_try_advisory_xact_lock(hashtext('hr_clan_boss_tick')) then return jsonb_build_object('ok', false, 'busy', true); end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  -- (1) HOME: a hunt in his room whose account has no fight now (the 72 hours are over, its hours are used, it left the clan, the switch closed)
  for s in select h.user_id, h.slot, h.id from public.hunt_sessions h
            where h.hunt_id = r.hunt_id and h.ended_at is null and h.leave_at is null and h.change_at is null
              and (not public.hr_feature_on(r.switch_id, h.user_id)
                or not exists (select 1 from public.hr_clan_boss_fighters x join public.hr_clan_boss_fights q on q.id = x.fight_id
                                 join public.clan_members m on m.clan_id = q.clan_id and m.user_id = x.user_id
                                where x.user_id = h.user_id and q.closed_at is null and q.ends > now() and x.fight_ms < r.cap_hours * 3600000::bigint))
            order by h.user_id, h.slot limit 500 loop
    begin
      perform public.hr_hunt_leave_pending(s.user_id, s.slot);
      insert into public.hr_world_boss_hunts as x (user_id, session_id, home_at) values (s.user_id, s.id, now())
        on conflict (user_id, session_id) do update set home_at = coalesce(x.home_at, excluded.home_at), last_at = now();
      v_home := v_home + 1;
    exception when others then perform public.hr_clan_boss_alert('hunt', s.id, sqlstate, sqlerrm); end;
  end loop;
  -- the names on a fight nobody is shown any more (the section's 14 days) go, so a deleted account's name does not stay on it
  update public.hr_clan_boss_fights q set board = '[]'::jsonb, broken = '[]'::jsonb where q.closed_at < now() - interval '14 days' and (q.board <> '[]'::jsonb or q.broken <> '[]'::jsonb);
  -- (2) THE FIGHTS
  for f in select q.* from public.hr_clan_boss_fights q where q.closed_at is null order by q.id for update loop
   begin   -- one fight's error is its own
    if f.claims_end is not null then
      if f.claims_end <= now() then
        perform public.hr_clan_boss_resolve(f.id);
        update public.hr_clan_boss_fights q set closed_at = now() where q.id = f.id;
        v_done := v_done + 1;
      end if;
      continue;
    end if;
    select coalesce(sum(x.milli), 0) / 1000, greatest(coalesce(sum(x.weight), 0), coalesce(max(x.heroes) filter (where x.fight_ms > 0), 0) * 1000) into v_sum, v_weight from public.hr_clan_boss_fighters x where x.fight_id = f.id;
    -- his Health follows the heroes really fighting him, never under the largest party's, until he falls
    if f.fell_at is null then f.size := v_weight * r.hours_each * r.hour_points / (1000 * r.party_full); end if;
    select coalesce(jsonb_object_agg(k.attack_id, k.n), '{}'::jsonb) into v_counts from (
      select q.attack_id, coalesce(sum((x.countered->>q.attack_id)::bigint), 0) as n from public.hr_clan_boss_attacks q
        left join public.hr_clan_boss_fighters x on x.fight_id = f.id group by 1) k;
    for a in select q.* from public.hr_clan_boss_attacks q order by q.ord loop
      continue when f.fell_at is not null or v_weight = 0 or (v_counts->>a.attack_id)::bigint < ceil(a.break_each::numeric * v_weight / (1000 * r.party_full))
        or f.broken @> jsonb_build_array(jsonb_build_object('id', a.attack_id));
      select public.hr_social_name(x.user_id) into v_by from public.hr_clan_boss_fighters x where x.fight_id = f.id
       order by coalesce((x.countered->>a.attack_id)::bigint, 0) desc, x.user_id limit 1;
      f.broken := f.broken || jsonb_build_array(jsonb_build_object('id', a.attack_id, 'by', v_by, 'at', now()));
      perform public.hr_clan_boss_say(f.clan_id, v_by, 'broke the Rat King''s ' || case a.attack_id when 'drain_ambush' then 'Drain Ambush' when 'sewer_fever' then 'Sewer Fever' else 'Mace Swing' end
        || '. He cannot use it against the clan again this week.');
    end loop;
    select coalesce(jsonb_agg(jsonb_build_object('u', x.user_id, 'name', public.hr_social_name(x.user_id), 'level', x.level, 'heroes', x.heroes, 'ms', x.fight_ms,
             'points', x.milli / 1000) order by x.milli desc, x.joined_at), '[]'::jsonb) into v_board from public.hr_clan_boss_fighters x where x.fight_id = f.id;
    if f.fell_at is null and f.size > 0 and v_sum >= f.size then
      f.fell_at := least(now(), f.ends);
      v_n := ceil(extract(epoch from (f.ends - f.fell_at)) / 3600)::int;
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', 'fell in the Great Drain. The Spoils are shared out in ' || greatest(v_n, 1) || case when v_n > 1 then ' hours.' else ' hour.' end
        || ' Members who fight for ' || r.reward_hours || ' hours by then can claim a piece.');
    end if;
    v_left := case when f.size = 0 then 100 else ceil(100.0 * (f.size - v_sum) / f.size) end;
    -- a hunt's last settle lands after the end: a quarter of an hour, or up to an hour while a fighter's hunt is still open in his room
    v_shut := f.ends < now() - interval '60 minutes' or (f.ends < now() - interval '15 minutes' and not exists (select 1 from public.hunt_sessions h
      join public.hr_clan_boss_fighters x on x.user_id = h.user_id where x.fight_id = f.id and h.hunt_id = r.hunt_id and h.ended_at is null));
    if v_shut and f.fell_at is not null then
      update public.hr_clan_boss_fighters x set may_claim = true where x.fight_id = f.id and x.fight_ms >= r.reward_hours * 3600000::bigint and x.falls >= r.claim_falls;
      v_n := public.hr_clan_boss_lay(f.id, f.size);
      if v_n > 0 then f.claims_end := now() + make_interval(hours => r.claim_hours); else f.closed_at := now(); end if;
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', case when v_n = 0 then 'left no pieces in the Great Drain.' when v_n = 1 then 'left 1 piece in the Great Drain. Claims are open for ' || r.claim_hours || ' hours.'
        else 'left ' || v_n || ' pieces in the Great Drain. Claims are open for ' || r.claim_hours || ' hours.' end);
      v_done := v_done + 1;
    elsif v_shut then
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', 'left the Great Drain with ' || v_left || '% Health.');
      f.closed_at := now(); v_done := v_done + 1;
    elsif not f.told and f.fell_at is null and f.ends - make_interval(hours => r.join_close_hours + 12) <= now() then
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', 'has ' || v_left || '% Health. Members who have not fought can join for 12 more hours.');
      f.told := true;
    end if;
    update public.hr_clan_boss_fights q set size = f.size, dealt = v_sum, counts = v_counts, broken = f.broken, board = v_board, told = f.told, fell_at = f.fell_at, claims_end = f.claims_end, closed_at = f.closed_at
     where q.id = f.id and (q.size, q.dealt, q.counts, q.broken, q.board, q.told, q.fell_at, q.claims_end, q.closed_at) is distinct from (f.size, v_sum, v_counts, f.broken, v_board, f.told, f.fell_at, f.claims_end, f.closed_at);
   exception when others then perform public.hr_clan_boss_alert('fight', f.id, sqlstate, sqlerrm); end;
  end loop;
  return jsonb_build_object('ok', true, 'home', v_home, 'done', v_done);
end $function$;
