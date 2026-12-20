-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1365-tower-first-gold.sql — THE TOWER PAYS A HERO'S FIRST CLEAR OF ITS EARLY LANDINGS
--   (lane/playtest-loop, 2026-12-20; the third blind player wiped on floor 20 at Level 10 with nothing to show, and quit a minute later:
--   docs/playtest-loop/log.md).
--
-- STATUS: supabase/migration-notes/1365-tower-first-gold.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12). Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check. EDGE: none. CLIENT: draws last.first_gold when it is there and reads 0 when it is not.
--
-- WHY. The Tower opens at Level 10 and its first key is Floor 40's. A new party falls between floors 15 and 25, so its first climbs paid nothing.
-- WHAT. The first time a hero clears Floor 10, 20 and 30 of the Burning Tower the account's purse is paid, once a hero a landing, for good:
--   hr_tower_first_gold (the twin of src/data/tower.js TOWER_FIRST_GOLD, tests/tower-chest.mjs TCH-FIRST holds the two equal).
--   THE CLAIM IS THE RECORD: tower_progress.best_landing only ever rises and only hr_tower_write raises it, inside the settle. Each
--   landing between the old best and the new one pays; a landing under the best never does. Nothing is paid for a landing cleared before this file.
--   AT COMMIT, not inside the settle: a deferred constraint trigger (1126-frame-at-commit.sql's shape). The settle proves the window's store
--   bill and a gold_out end against the purse as the engine read it, and a credit in the middle of that would refuse an honest window.
--   One player_ledger row a landing: kind hunt, intent tower_first, the climb's session, the gold minted (gold_in).
-- hr_tower_section(user, slot) RESTATED WHOLE from 2027-05-29-tower-party-floor.sql, pinned in §0: last + first_gold. Nothing else moves.
-- SURFACE: none new. No function here can be called by a player; every figure is the server's.
-- REVERSIBLE: drop the trigger, the function and the table, and re-apply 2027-05-29-tower-party-floor.sql §1.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ──
do $mig$
declare v_def text := pg_get_functiondef('public.hr_tower_section(uuid,integer)'::regprocedure); v_md5 text;
begin
  if to_regclass('public.tower_progress') is null or to_regprocedure('public.hr_purse_move(uuid,bigint,bigint)') is null then
    raise exception 'PRECONDITION: tower_progress or hr_purse_move is absent'; end if;
  v_md5 := md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g'));
  if v_md5 is distinct from 'f45f1abab32a433bf479d1f70bbfbc25' and strpos(v_def, 'TOWER-FIRST-GOLD') = 0 then
    raise exception 'PIN: hr_tower_section is neither 2027-05-29-tower-party-floor.sql''s nor this file''s: md5 %', v_md5; end if;
end $mig$;

-- ── §1 THE ROWS ──
create table if not exists public.hr_tower_first_gold (
  landing int primary key check (landing > 0),
  gold    bigint not null check (gold between 1 and 100000)
);
alter table public.hr_tower_first_gold enable row level security;
revoke all on public.hr_tower_first_gold from public, anon, authenticated, service_role;
comment on table public.hr_tower_first_gold is '1365-tower-first-gold.sql: the gold a hero''s first clear of a Burning Tower landing pays (src/data/tower.js TOWER_FIRST_GOLD). Catalogue; no client reads it.';
insert into public.hr_tower_first_gold (landing, gold) values (10, 1000), (20, 2500), (30, 5000)
  on conflict (landing) do update set gold = excluded.gold;

-- ── §2 THE PAY, AT COMMIT ──
create or replace function public.hr_tower_first_pay()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_from int := 0; v_sid uuid; g record;
begin
  -- TOWER-FIRST-GOLD (1365-tower-first-gold.sql)
  if tg_op = 'UPDATE' then v_from := coalesce(old.best_landing, 0); end if;
  if coalesce(new.best_landing, 0) <= v_from then return null; end if;
  if not exists (select 1 from public.hr_tower_rules r where r.id and r.hunt_id = new.hunt_id) then return null; end if;
  -- a hero deleted in this same transaction is paid nothing
  if not exists (select 1 from public.player_state ps where ps.user_id = new.user_id and ps.slot = new.slot) then return null; end if;
  select t.session_id into v_sid from public.tower_runs t
   where t.user_id = new.user_id and t.slot = new.slot and t.hunt_id = new.hunt_id order by t.started_at desc limit 1;
  for g in select f.landing, f.gold from public.hr_tower_first_gold f
            where f.landing > v_from and f.landing <= new.best_landing order by f.landing loop
    perform public.hr_purse_move(new.user_id, g.gold, 0);
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, session_id, meta)
      values (new.user_id, new.slot, 'hunt', 'tower_first', g.gold, g.gold, 0, 0, v_sid,
              jsonb_build_object('reason', 'tower_first', 'landing', g.landing, 'gold', g.gold, 'session', v_sid));
  end loop;
  return null;
end $fn$;
revoke all on function public.hr_tower_first_pay() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    execute format('revoke all on function public.hr_tower_first_pay() from %I', v_role);
    execute format('revoke all on table public.hr_tower_first_gold from %I', v_role);
  end loop;
  if not exists (select 1 from pg_trigger where tgrelid = 'public.tower_progress'::regclass and tgname = 'hr_tower_first_pay' and not tgisinternal) then
    create constraint trigger hr_tower_first_pay
      after insert or update on public.tower_progress
      deferrable initially deferred
      for each row execute function public.hr_tower_first_pay();
  end if;
end $mig$;

-- ── §3 THE SECTION (RESTATED WHOLE: the image with the TOWER-FIRST-GOLD key) ──
create or replace function public.hr_tower_section(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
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
      -- TOWER-FIRST-GOLD (1365-tower-first-gold.sql): the gold that climb's first landings paid this hero, 0 with none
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
    'record', v_rec,
    'checkpoints', to_jsonb(public.hr_mode_checkpoints(m.mode_id, v_rec)),
    'run', v_run_j,
    'last', v_last_j,
    'party', v_party_j,
    'chest', public.hr_chest_section(p_user, p_slot))
    || case when v_field is null then '{}'::jsonb else jsonb_build_object('field', v_field) end;
end $fn$;
revoke all on function public.hr_tower_section(uuid, integer) from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000001365001';
  v_s constant uuid := '000000c0-0000-4000-b000-000001365011';
  v_hunt text; v jsonb; v_g0 bigint; v_g bigint; v_n int;
begin
  select r.hunt_id into v_hunt from public.hr_tower_rules r where r.id;
  if v_hunt is null then raise exception 'tower-first-gold §4: the Tower''s rules are not there to probe with'; end if;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'tower-first-gold §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'tower-first-gold §4: hr_create_character refused: %', v; end if;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u] where switch_id = 'burning_tower';
    v_g0 := public.hr_purse_lock(v_u);
    insert into public.tower_runs (session_id, user_id, slot, instance_id, start_floor, top_floor, floors, party, hunt_id)
      values (v_s, v_u, 0, v_s, 1, null, 0, 1, v_hunt);
    -- (a) NOT BEFORE THE COMMIT, then floors 1 to 20 pay 10's and 20's once
    insert into public.tower_progress (user_id, slot, hunt_id, best_floor, best_landing) values (v_u, 0, v_hunt, 20, 20);
    if public.hr_purse_lock(v_u) <> v_g0 then raise exception 'tower-first-gold §4(a): the purse moved inside the settle'; end if;
    set constraints public.hr_tower_first_pay immediate;
    v_g := public.hr_purse_lock(v_u) - v_g0;
    if v_g <> 3500 then raise exception 'tower-first-gold §4(a): floors 10 and 20 paid %', v_g; end if;
    -- (b) the same landing again, a floor past it and a lower one pay nothing; 30 pays its own; 40 is a key's and pays no gold
    update public.tower_progress set best_floor = 24, updated_at = now() where user_id = v_u and hunt_id = v_hunt;
    if public.hr_purse_lock(v_u) - v_g0 <> 3500 then raise exception 'tower-first-gold §4(b): a landing paid twice'; end if;
    update public.tower_progress set best_floor = 41, best_landing = 40 where user_id = v_u and hunt_id = v_hunt;
    if public.hr_purse_lock(v_u) - v_g0 <> 8500 then raise exception 'tower-first-gold §4(b): to floor 41 paid %', public.hr_purse_lock(v_u) - v_g0; end if;
    select count(*) into v_n from public.player_ledger where user_id = v_u and intent = 'tower_first' and session_id = v_s and gold = gold_in and purse is not null;
    if v_n <> 3 then raise exception 'tower-first-gold §4(b): % ledger rows, want 3', v_n; end if;
    -- (c) the climb's end card reads it
    update public.tower_runs set ended_at = now(), end_reason = 'died', top_floor = 41, floors = 41 where session_id = v_s;
    if (public.hr_tower_section(v_u, 0)->'last'->>'first_gold')::bigint is distinct from 8500 then
      raise exception 'tower-first-gold §4(c): the section reads %', public.hr_tower_section(v_u, 0)->'last'; end if;
    -- (d) another run ground pays nothing
    select r.hunt_id into v_hunt from public.hr_tower_rules r where not coalesce(r.id, false) limit 1;
    if v_hunt is not null then
      insert into public.tower_progress (user_id, slot, hunt_id, best_floor, best_landing) values (v_u, 0, v_hunt, 30, 30);
      if public.hr_purse_lock(v_u) - v_g0 <> 8500 then raise exception 'tower-first-gold §4(d): a Catacomb wing paid the Tower''s gold'; end if;
    end if;
    raise exception using errcode = 'HRF65', message = 'tower-first-gold §4 complete - rolling back';
  exception when sqlstate 'HRF65' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  set constraints public.hr_tower_first_pay deferred;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_tower_first_pay()', 'execute') or has_table_privilege(g.r, 'public.hr_tower_first_gold', 'select')) then
    raise exception 'tower-first-gold §4: a client role may read the rows or run the pay'; end if;
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.tower_progress where user_id = v_u)
     or exists (select 1 from auth.users where id = v_u) then raise exception 'tower-first-gold §4: a probe row leaked'; end if;
end $chk$;
