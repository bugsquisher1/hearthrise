-- supabase/current/hr_tower_section.sql: hr_tower_section AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_tower_section

CREATE OR REPLACE FUNCTION public.hr_tower_section(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  r public.hr_tower_rules%rowtype; m public.hr_session_modes%rowtype; v_best int := 0; v_rec int;
  v_run public.tower_runs%rowtype; v_last public.tower_runs%rowtype; v_run_j jsonb := null; v_last_j jsonb := null;
  v_party uuid; v_party_j jsonb := '[]'::jsonb; v_before int := null; v_field jsonb;
begin
  -- TOWER-SECTION (2027-04-28-tower-section.sql); CATACOMBS (2027-05-08-catacombs.sql): the Tower's ground's rows only
  if not public.hr_feature_on('burning_tower', p_user) then return null; end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return null; end if;
  select * into r from public.hr_tower_rules where id;
  if not found then return null; end if;
  select s.* into m from public.hr_ground_session_modes g join public.hr_session_modes s on s.mode_id = g.mode_id where g.hunt_id = r.hunt_id;
  if not found then return null; end if;
  select p.best_floor into v_best from public.tower_progress p where p.user_id = p_user and p.slot = p_slot and p.hunt_id = r.hunt_id;
  v_best := coalesce(v_best, 0);
  -- the record the door reads its checkpoints from (a hero in a party: the lowest best of its seats)
  v_rec := public.hr_tower_record(p_user, p_slot);
  select * into v_run from public.tower_runs t where t.user_id = p_user and t.slot = p_slot and t.hunt_id = r.hunt_id and t.ended_at is null
   order by t.started_at desc limit 1;
  if v_run.session_id is not null then
    v_run_j := jsonb_build_object('session', v_run.session_id, 'start', v_run.start_floor, 'top', v_run.top_floor, 'floors', v_run.floors,
                                  'floor', public.hr_tower_floor_of(v_run.instance_id));
  end if;
  -- the newest climb STARTED that has ended (a run's end is its session's, the instant the engine stopped, which a late settle can put
  -- before a newer run's; its start is the door's own now()); its keys are the mint's own ledger rows for that session
  select * into v_last from public.tower_runs t where t.user_id = p_user and t.slot = p_slot and t.hunt_id = r.hunt_id and t.ended_at is not null
   order by t.started_at desc limit 1;
  if v_last.session_id is not null then
    -- TOWER-SECTION-A: the best before that climb, read only when that climb holds the record (it reached the hero's best floor)
    if v_last.top_floor is not null and v_last.top_floor >= v_best then
      select coalesce(max(t.top_floor), 0) into v_before from public.tower_runs t
       where t.user_id = p_user and t.slot = p_slot and t.hunt_id = r.hunt_id and t.started_at < v_last.started_at and t.top_floor is not null;
    end if;
    v_last_j := jsonb_build_object('session', v_last.session_id, 'start', v_last.start_floor, 'top', v_last.top_floor, 'floors', v_last.floors,
      'end_reason', v_last.end_reason, 'ended_at', v_last.ended_at, 'best_before', v_before,
      -- the run's own ledger rows, never older than the run (player_ledger is pruned at retain_days: tests/ledger-rollup.mjs (5))
      'keys', coalesce((select jsonb_agg(jsonb_build_object('landing', (l.meta->>'landing')::int, 'key', l.meta->>'key') order by (l.meta->>'landing')::int)
                          from public.player_ledger l
                         where l.session_id = v_last.session_id and l.user_id = p_user and l.slot = p_slot and l.intent = 'tower_key'
                           and l.at >= v_last.started_at), '[]'::jsonb),
      'withheld', (select count(*) from public.player_ledger l
                    where l.session_id = v_last.session_id and l.user_id = p_user and l.slot = p_slot and l.intent = 'tower_key_withheld'
                      and l.at >= v_last.started_at)::int,
      -- TOWER-FIRST-GOLD (1375-tower-first-gold.sql): the gold that climb's first landings paid this hero, 0 with none
      'first_gold', (select coalesce(sum(l.gold), 0) from public.player_ledger l
                      where l.session_id = v_last.session_id and l.user_id = p_user and l.slot = p_slot and l.intent = 'tower_first'
                        and l.at >= v_last.started_at)::bigint,
      -- TOWER-BOARD (2027-04-30-tower-board.sql): that climb's place on the board (rank, heroes passed, the best of them), or null
      'board', public.hr_mode_board_end(m.mode_id, p_user, p_slot, v_last.session_id));
  end if;
  -- TOWER-SECTION-A: the hero's party, every OTHER seat with its own name (as the party shows it), its floor and its worn outfit
  -- TOWER-PARTY-FLOOR (2027-05-29-tower-party-floor.sql): a seat in an open climb stands on its run's floor (hr_tower_floor_of, the rule the
  -- hero's own run.floor reads, so one party's climb reads one floor for every seat); a seat that is not climbing stands at its best floor
  v_party := public.hr_hunt_party_of(p_user, p_slot);
  if v_party is not null then
    select coalesce(jsonb_agg(jsonb_build_object('seat', pm.seat, 'name', public.hr_character_name(pm.user_id, pm.slot),
             'floor', coalesce((select public.hr_tower_floor_of(t.instance_id) from public.tower_runs t
                                 where t.user_id = pm.user_id and t.slot = pm.slot and t.hunt_id = r.hunt_id and t.ended_at is null
                                 order by t.started_at desc limit 1), tp.best_floor, 0),
             'outfit', po.outfit_id) order by pm.seat), '[]'::jsonb)
      into v_party_j
      from public.hunt_party_members pm
      left join public.tower_progress tp on tp.user_id = pm.user_id and tp.slot = pm.slot and tp.hunt_id = r.hunt_id
      left join public.player_outfits po on po.user_id = pm.user_id and po.slot = pm.slot
     where pm.party_id = v_party and not (pm.user_id = p_user and pm.slot = p_slot);
  end if;
  -- TOWER-BOARD (2027-04-30-tower-board.sql): the hero's place and the heroes just above and below; absent (not null) with no board row
  v_field := public.hr_mode_board_field(m.mode_id, p_user, p_slot);
  return jsonb_build_object(
    'hunt', r.hunt_id,
    'rules', jsonb_build_object('room_size', r.room_size, 'landing_every', r.landing_every, 'floor_limit_ms', r.floor_limit_ms,
                                'landing_limit_ms', r.landing_limit_ms, 'floor_top', r.floor_top),
    'pays', jsonb_build_object('xp_pm', m.xp_pm, 'coin', m.coin, 'drops', m.drops, 'bestiary', m.bestiary, 'death_loss_pm', m.death_loss_pm,
                               'blessings', m.blessings, 'stamina', m.stamina),
    'best_floor', v_best,
    -- TOWER-FIRST-ACCOUNT (1591-tower-first-gold-account.sql): the landing this account's first clears have been paid to
    'first_paid', coalesce((select f.landing from public.hr_tower_first_paid f where f.user_id = p_user), 0),
    'record', v_rec,
    'checkpoints', to_jsonb(public.hr_mode_checkpoints(m.mode_id, v_rec)),
    'run', v_run_j,
    'last', v_last_j,
    'party', v_party_j,
    'chest', public.hr_chest_section(p_user, p_slot))
    || case when v_field is null then '{}'::jsonb else jsonb_build_object('field', v_field) end;
end $function$;
