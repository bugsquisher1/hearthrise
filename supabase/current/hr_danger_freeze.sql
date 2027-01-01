-- supabase/current/hr_danger_freeze.sql: hr_danger_freeze AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_danger_freeze

CREATE OR REPLACE FUNCTION public.hr_danger_freeze()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_i public.hunt_instances%rowtype; v_lu uuid; v_ls int; v_room text; v_risk text; v_start int; v_margin int; v_floor int; v_limit int;
begin
  -- DANGER-SCALE (1056-danger-scale.sql): the instance's first session (density still null: hr_hunt_density_freeze fires after this one,
  -- by name) freezes the leader's stance and the start step; nothing writes them again until a restart nulls density.
  select * into v_i from public.hunt_instances where id = new.instance_id;
  if not found then return null; end if;
  if v_i.density is not null then
    -- FULL-PARTY-START (1995-full-party-start.sql): THE LAST SEAT OF THE PARTY IS IN, in the one press that opened the hunt (every open session entered at this
    -- instant, and no window played: no world). The four that held a step together open a margin under it, when that is deeper than the lowest of their own
    -- steps froze. Asked only once every seat stands in the hunt, so a party short of a hero never opens where the whole one held.
    if v_i.risk is not null and v_i.world is null and v_i.danger = v_i.danger_top
       and not exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.ended_at is null and h.entered_at <> new.entered_at)
       and not exists (select 1 from public.hunt_party_members m where m.party_id = new.instance_id
                          and not exists (select 1 from public.hunt_sessions h where h.instance_id = new.instance_id and h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)) then
      -- (DEPTH-LIMIT, 1929: never past what the Risk and limit this hunt froze allow. Held inside the read: least() skips a null, and no shared step must stay null)
      select least(w.step - coalesce((select r.start_margin from public.hr_danger_rules r where r.id), 0), public.hr_danger_deepest(v_i.hunt_id, v_i.risk, v_i.depth_limit))
        into v_start from public.hr_danger_whole(new.instance_id, v_i.hunt_id) w;
      if v_start > v_i.danger then update public.hunt_instances set danger = v_start, danger_top = v_start where id = new.instance_id; end if;
    end if;
    return null;
  end if;
  select p.leader_user, p.leader_slot into v_lu, v_ls from public.hunt_parties p where p.id = new.instance_id and p.closed_at is null;
  -- BOSS-ROOM-RISK (1117-boss-room-risk.sql; 12-targets 15.2 BR-1): a boss room stands on no Danger step, so its Risk is the leader's for that
  -- room (hr_room_risk_of: the pick, else the plan's, else the default), frozen here in the same insert that opens it, and the step stays null.
  -- ONE HUNT, ONE WRITE OF ALL FOUR (QA pass 12): a party's instance outlives its hunts, so the row still holds what the last one froze, and a
  -- ground's Risk and a room's never stand together (hunt_instances_room_risk_ck). Everything is read first, then written at once: a room or a
  -- ground off the scale by the first update, a ground on it by the last. Neither leaves the last hunt's behind for a second write to clear.
  v_room := public.hr_room_risk_of(coalesce(v_lu, new.user_id), coalesce(v_ls, new.slot), v_i.hunt_id);
  select hp.risk, hp.depth_limit into v_risk, v_limit from public.hero_plans hp where hp.user_id = coalesce(v_lu, new.user_id) and hp.slot = coalesce(v_ls, new.slot);
  -- DANGER-FALLS (1057-danger-falls.sql): on a ground the scale opens on, a plan that names no stance plays the catalogue's default
  -- (hr_danger_rules.default_risk, src/data/danger.js DEFAULT_RISK: 02 package 8, the first party ground runs on Steady); no verb first
  if v_risk is null and exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    select r.default_risk into v_risk from public.hr_danger_rules r where r.id;
  end if;
  if v_room is not null or v_risk is null or not exists (select 1 from public.hr_danger_stances s where s.risk = v_risk)
     or not exists (select 1 from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id) then
    if v_i.risk is not null or v_i.room_risk is distinct from v_room then
      update public.hunt_instances set risk = null, danger = null, danger_top = null, depth_limit = null, room_risk = v_room where id = new.instance_id; end if;
    return null;
  end if;
  select r.start_margin into v_margin from public.hr_danger_rules r where r.id;
  -- FIRST-HUNT-FLOOR (1105-first-hunt-floor.sql; 12-targets 3.1 and C-8): a hero who never held a step on this ground opens at the
  -- band's floor (hr_danger_grounds.floor_step), not step 0; a hero who held one opens a margin under it, as before, even under the
  -- floor (its saved depth is kept). The party opens at the lowest of its heroes' starts.
  select g.floor_step into v_floor from public.hr_danger_grounds g where g.hunt_id = v_i.hunt_id;
  select greatest(0, coalesce(min(case when d.danger_held is null then coalesce(v_floor, 0)
                                       else d.danger_held - coalesce(v_margin, 0) end), 0)) into v_start
    from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
          union select new.user_id, new.slot) s
    left join public.hunt_density d on d.user_id = s.user_id and d.slot = s.slot and d.hunt_id = v_i.hunt_id;
  -- WORLD-BOSS (1562-world-boss.sql): his strength follows the party's Level, so a first hunt opens a margin under what that Level calls for.
  if v_i.session_mode = 'world_boss' then
    v_start := greatest(v_start, coalesce(v_floor, 0), coalesce((select public.hr_world_boss_called(max(public.hr_level_of(s.user_id, s.slot)))
                 from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
                       union select new.user_id, new.slot) s), 0) - coalesce(v_margin, 0));
  end if;
  -- CLAN-BOSS (2785-clan-boss.sql): the same for his room.
  if v_i.session_mode = 'clan_boss' then
    v_start := greatest(v_start, coalesce(v_floor, 0), coalesce((select public.hr_clan_boss_called(max(public.hr_level_of(s.user_id, s.slot)))
                 from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
                       union select new.user_id, new.slot) s), 0) - coalesce(v_margin, 0));
  end if;
  -- DEPTH-LIMIT (1929-depth-limit.sql): frozen with the Risk, and a start held from past the ground's top opens there on Bold alone
  v_limit := coalesce(v_limit, (select r.depth_limit_start from public.hr_danger_rules r where r.id));
  v_start := least(v_start, public.hr_danger_deepest(v_i.hunt_id, v_risk, v_limit));
  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start, depth_limit = v_limit, room_risk = null where id = new.instance_id;
  return null;
end $function$;
