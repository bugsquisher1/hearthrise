-- supabase/current/hr_hunt_admit.sql: hr_hunt_admit AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_admit

CREATE OR REPLACE FUNCTION public.hr_hunt_admit(p_user uuid, p_slot integer, p_hunt text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_training boolean;
begin
  -- CALL-OUT (2027-03-12-boss-call.sql): a called room has one door, hr_boss_call, which names the room for its own transaction.
  if exists (select 1 from public.hr_boss_calls c where c.hunt_id = p_hunt)
     and current_setting('hr.boss_call', true) is distinct from p_hunt then
    return jsonb_build_object('ok', false, 'error', 'call_only', 'hunt', p_hunt); end if;
  -- BOSS-HALL (2027-04-20-boss-hall.sql): a keyed hall has one door, hr_boss_hall_enter, which spends its key and names the room for its own
  -- transaction. Past it the hall is entered like any ground (the gate below).
  if exists (select 1 from public.hr_boss_halls h where h.hunt_id = p_hunt)
     and current_setting('hr.boss_hall', true) is distinct from p_hunt then
    return jsonb_build_object('ok', false, 'error', 'hall_only', 'hunt', p_hunt); end if;
  -- TRAINING (2027-04-16-combat-training.sql): a training ground has one door, hr_training_start, which names the ground for its own
  -- transaction. It asks no Level gate: a dummy keeps pace with its hero.
  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt) then
    if current_setting('hr.training', true) is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'training_only', 'hunt', p_hunt); end if;
    return null;
  end if;
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): the Burning Tower has one door, hr_tower_start (behind its switch), which proves the start floor
  -- and names the ground for its own transaction. It asks no Level gate: the floor is the dial (Tyler 2026-11-04: nothing refuses a Level).
  if exists (select 1 from public.hr_tower_rules r where r.hunt_id = p_hunt) then
    if current_setting('hr.tower', true) is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'tower_only', 'hunt', p_hunt); end if;
    return null;
  end if;
  -- WORLD-BOSS (1562-world-boss.sql): the Mill Pond has one door, hr_world_boss_enter, which proves the window, the switch and every hero's Level.
  if exists (select 1 from public.hr_world_boss_rule r where r.hunt_id = p_hunt) then
    if current_setting('hr.world_boss', true) is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'world_boss_only', 'hunt', p_hunt); end if;
    return null;
  end if;
  -- CLAN-BOSS (2785-clan-boss.sql): the Great Drain has one door, hr_clan_boss_enter, which proves the clan, the fight and every hero's Level.
  if exists (select 1 from public.hr_clan_boss_rule r where r.hunt_id = p_hunt) then
    if current_setting('hr.clan_boss', true) is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'clan_boss_only', 'hunt', p_hunt); end if;
    return null;
  end if;
  select training into v_training from public.hr_hunt_travel where hunt_id = p_hunt;
  if v_training is null then
    return jsonb_build_object('ok', false, 'error', 'unknown_hunt', 'hunt', p_hunt); end if;
  if not v_training then
    begin
      perform public.hr_hunt_gate(p_user, p_slot, p_hunt);
    exception when sqlstate 'HR000' then
      return jsonb_build_object('ok', false, 'error', sqlerrm, 'hunt', p_hunt);
    end;
    -- OUTGROWN (2027-05-28-cellar-outgrown.sql; the board's 2026-11-19 complete balance look, change 1): a ground whose hunt ends at a Level
    -- (hr_hunt_grounds.ends_at_level, hunt-grounds.js endsAtLevel: the Mill Cellar's 5) is refused to a hero already at it or over
    -- (RETIRE-TIER-CHAIN, 1072: no scaled hunt lets one in). The engine ends a hunt the moment its hero reaches the Level (END_ORDER's
    -- outgrown), so a hunt let in here would end at its first swing.
    if exists (select 1 from public.hr_hunt_grounds g
                where g.hunt_id = p_hunt and g.ends_at_level is not null and public.hr_level_of(p_user, p_slot) >= public.hr_party_cellar_level(p_user, p_slot, p_hunt)) then
      return jsonb_build_object('ok', false, 'error', 'outgrown', 'hunt', p_hunt,
                                'level', public.hr_party_cellar_level(p_user, p_slot, p_hunt));
    end if;
    return null;
  end if;
  if exists (select 1 from public.hr_activities a
              where a.kind = 'combat' and a.activity_id = p_hunt
                and (a.is_boss
                     or (a.req_skill is not null and a.req_lv is not null
                         and coalesce((select public.hr_level_from_xp(ps.xp) from public.player_skills ps
                                        where ps.user_id = p_user and ps.slot = p_slot
                                          and ps.skill_id = a.req_skill), 1) < a.req_lv)))
     or not exists (select 1 from public.hr_activities a where a.kind = 'combat' and a.activity_id = p_hunt) then
    return jsonb_build_object('ok', false, 'error', 'activity_locked', 'hunt', p_hunt);
  end if;
  return null;
end $function$;
