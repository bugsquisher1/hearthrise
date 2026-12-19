-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1358-job-walk.sql — A HERO AT A JOB STANDS AT ITS TRADE'S STATION (lane/job-walk, 2026-12-19; Tyler:
--   "so the characters don't walk to the stations when gathering/cooking/smithing etc anymore?")
--
-- STATUS: supabase/migration-notes/1358-job-walk.sql.json (STAGED until the Coordinator applies it).
--
-- WHY. The bench cut (09-crafting.md 4.17, live with v0.3.0 on 2026-12-05) made every trade a trade_jobs row and left the activity
--   pointer idle, and the town reads the pointer alone, so a hero at work stood where it was. The stations and their stands never left.
--
-- THE CONTRACT
-- hr_town_doing(p_user uuid, p_slot int) -> (kind, id)   NEW, owner-only: what the hero is at for the town: the activity pointer, or
--   ('trade', <trade>) while the pointer is idle and the hero holds an open job (trade_jobs.settled_at is null). No hero, no row.
-- THE NOTE: trade_jobs' start and settle each insert ONE town_moves row (hr_town_note_job), as the pointer's trigger does: an insert,
--   no lock, no town read, so a job never waits on the town. The town's next read moves the body.
-- The seven town bodies that read the pointer read hr_town_doing's rule instead, restated whole from the live images §0 pins. A job's
--   hero walks to its station when the job starts (from where it stands, or in from its hunt's arrival), is drawn there for everyone
--   with no page open, returns there after a counter, and stays put when the job ends, all as a Training hero always has.
--   hr_hunt_lock's rules are untouched: a hero at a job still cannot hunt (hr_trade_job_busy).
-- EXPLOIT: display presence only. No gold, XP, item, fee, quality or time is read or written. The job row is the server's own. A
--   player learns of another hero only what the town showed before the cut: where it stands.
-- CONCURRENCY: at most one open job a hero (trade_jobs_open_one), so each join finds at most one row and no body is doubled.
-- COST: one unique-index probe a body a read. The note is one row a start and one a settle, folded and deleted by the next town read.
-- ORDER: after 1357-job-walk-town-stations.generated.sql (the trades' stations). EDGE: none. CLIENT: none needed (the stand is the
--   server's). After apply: live-hash-drift --live --write, the schema-drift baseline.
-- REVERSIBLE: drop the two triggers and the two functions, restate the seven from the files §0's first pins name.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ───────────────────────────────────────────
-- Each restated body is the live image (its md5, carriage returns removed), or already this file's (a second apply).
do $mig$
declare v_md5 text; r record;
begin
  if to_regclass('public.trade_jobs') is null or to_regclass('public.town_moves') is null then
    raise exception 'PRECONDITION: trade_jobs and town_moves must exist'; end if;
  if not exists (select 1 from public.hr_town_station_hosts where kind = 'trade') then
    raise exception 'PRECONDITION: apply 1357-job-walk-town-stations.generated.sql first (the trades'' stations)'; end if;
  for r in select * from (values
      ('public.hr_town_work_kind(text)', '9483288aa3f801d7d0ad2d69296e45f1', '46d5b8b1ca0f2505b8b4a20bff3fd077'),
      ('public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)', '260fd9d0c6e57ace18e7be0c0c719d85', '9c0bfe2355b5f038456d5cc04ea07b84'),
      ('public.hr_town_held(text)', 'aef0a2798b4022e33577149bcd5d8e40', 'aaf3b41bd7177d2e61d5dd13a8a3e409'),
      ('public.hr_town_live(uuid,integer)', 'ee5539ecffb07a7a24e695af6ab447fb', 'b05fd4212cb2edf7be74cb9661e031d6'),
      ('public.hr_town_place_pointer(uuid,integer,text)', '79f94a377d00e61adfb4a6170a9008b1', '885f9d011bdbb151736454130c43e6ae'),
      ('public.hr_town_moves_settle(text,integer,uuid,integer)', '130f96f8aaff393332a921643106af8c', '71948185b89758bbe78082f9a7caff69'),
      ('public.hr_town_move(integer,text,integer,integer,integer,integer,text)', 'c5715b65ee2d42155543f9fe88ca0343', '9a282e0e5f1ba3065ead4a3db2e16490')) x(sig, pre, post) loop
    if to_regprocedure(r.sig) is null then raise exception 'PRECONDITION: % is missing', r.sig; end if;
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 not in (r.pre, r.post) then
      raise exception 'PIN: % is neither the live image nor this file''s (md5 %): another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 WHAT A HERO IS AT, FOR THE TOWN ──────────────────────────────────────
create or replace function public.hr_town_doing(p_user uuid, p_slot integer)
returns table (kind text, id text) language sql stable security definer set search_path = public, pg_catalog as $fn$
  select case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end,
         case when ps.active_kind = 'idle' and j.id is not null then j.trade else ps.active_id end
    from public.player_state ps
    left join public.trade_jobs j on j.user_id = ps.user_id and j.slot = ps.slot and j.settled_at is null
   where ps.user_id = p_user and ps.slot = p_slot
$fn$;
revoke execute on function public.hr_town_doing(uuid, integer) from public, anon, authenticated, service_role;

-- ── §2 THE NOTE ─────────────────────────────────────────────────────────────
create or replace function public.hr_town_note_job()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- JOB-WALK (1358-job-walk.sql): note THAT a job opened or settled; the town's next read moves the body. An insert, nothing else.
begin
  insert into public.town_moves (user_id, slot, from_hunt, at) values (new.user_id, new.slot, null, now());
  return null;
end $fn$;
revoke execute on function public.hr_town_note_job() from public, anon, authenticated, service_role;
create or replace trigger hr_town_note_job_ins
  after insert on public.trade_jobs
  for each row when (new.settled_at is null)
  execute function public.hr_town_note_job();
create or replace trigger hr_town_note_job_upd
  after update of settled_at on public.trade_jobs
  for each row when (old.settled_at is null and new.settled_at is not null)
  execute function public.hr_town_note_job();

-- ── §3 THE SEVEN TOWN BODIES, RESTATED ON §1's RULE ─────────────────────────
create or replace function public.hr_town_work_kind(p_kind text)
returns boolean language sql immutable set search_path = public, pg_catalog as $fn$
  select coalesce(p_kind in ('gather', 'artisan', 'training', 'trade'), false)
$fn$;

create or replace function public.hr_town_bodies_at(p_map text, p_inst integer, p_since timestamp with time zone, p_user uuid default null::uuid, p_slot integer default null::integer)
returns table(user_id uuid, slot integer, station_id text, stand_no integer, why text, since timestamp with time zone, x integer, y integer, gx integer, gy integer, dir text, sx integer, sy integer, held boolean, kind text, quiet boolean, seen timestamp with time zone, changed timestamp with time zone, seen_until timestamp with time zone)
language sql stable set search_path = public, pg_catalog as $function$
  select b.user_id, b.slot::int, b.station_id, b.stand_no::int, b.why, b.since,
         (case when q.steered then tp.x when q.walking then b.from_x else s.x end)::int,
         (case when q.steered then tp.y when q.walking then b.from_y else s.y end)::int,
         (case when q.steered then tp.gx else s.x end)::int,
         (case when q.steered then tp.gy else s.y end)::int,
         case when q.steered then tp.dir else s.dir end,
         s.x::int, s.y::int,
         b.station_id is not null and s.x is not null,
         -- JOB-WALK (1358-job-walk.sql): an open job is this hero's town work
         case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end, coalesce(ps.presence_quiet, false),
         q.seen,
         greatest(b.changed_at, case when q.steered then tp.moved_at end),
         q.seen + interval '30 seconds'
    from (select t.* from public.town_bodies t
           where p_user is null and t.map_id = p_map and t.inst = p_inst and t.station_id is not null
          union all
          select t.* from public.town_bodies t
           where p_user is null and p_since is not null and t.map_id = p_map and t.inst = p_inst
             and t.station_id is null and t.changed_at > p_since
          union all
          select t.* from public.town_bodies t
           where p_user is not null and t.user_id = p_user and t.slot = p_slot) b
    left join public.hr_town_stands s on s.map_id = b.map_id and s.station_id = b.station_id and s.stand_no = b.stand_no
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.trade_jobs j on j.user_id = b.user_id and j.slot = b.slot and j.settled_at is null
    cross join lateral (select
        -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold (away_until) counts as a stamp 30 s before it
        greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds') as seen,
        (tp.user_id is not null and tp.map_id = b.map_id
         and greatest(tp.at, ts.away_until - interval '30 seconds') > now() - interval '30 seconds'
         and tp.moved_at is not null and tp.moved_at > b.since) as steered,
        (b.from_x is not null and s.x is not null
         and now() < b.since + make_interval(secs => sqrt(power(s.x - b.from_x, 2) + power(s.y - b.from_y, 2)) / 3.2 + 1)) as walking) q
$function$;

create or replace function public.hr_town_held(p_map text)
returns table(user_id uuid, slot integer, inst integer, live boolean)
language sql stable set search_path = public, pg_catalog as $function$
  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select b.user_id, b.slot::int, b.inst::int,
         -- JOB-WALK (1358-job-walk.sql): an open job holds its stand
         public.hr_town_live_of(case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end, greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds'),
           exists (select 1 from public.hunt_sessions h where h.user_id = b.user_id and h.slot = b.slot and h.ended_at is null))
    from public.town_bodies b
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.trade_jobs j on j.user_id = b.user_id and j.slot = b.slot and j.settled_at is null
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
   where b.map_id = p_map and b.station_id is not null
$function$;

create or replace function public.hr_town_live(p_user uuid, p_slot integer)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $function$
  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select public.hr_town_live_of(
    -- JOB-WALK (1358-job-walk.sql): an open job holds its stand
    (select d.kind from public.hr_town_doing(p_user, p_slot) d),
    greatest((select ts.seen_at from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot),
             (select tp.at from public.town_positions tp where tp.user_id = p_user and tp.slot = p_slot),
             (select ts.away_until - interval '30 seconds' from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot)),
    exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null))
$function$;

create or replace function public.hr_town_place_pointer(p_user uuid, p_slot int, p_map text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_kind text; v_id text;
begin
  -- JOB-WALK (1358-job-walk.sql): the activity, or the open job's trade
  select d.kind, d.id into v_kind, v_id from public.hr_town_doing(p_user, p_slot) d;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if public.hr_town_work_kind(v_kind) then
    return public.hr_town_place(p_user, p_slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work');
  end if;
  return public.hr_town_place(p_user, p_slot, p_map, public.hr_town_station_for(p_map, 'idle', null), 'idle');
end $fn$;

create or replace function public.hr_town_moves_settle(p_map text, p_limit int, p_user uuid default null, p_slot int default null)
returns int language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  r record; v_n int := 0; v_kind text; v_id text; v_main text; v_from text; v_go text;
begin
  -- TOWN-VISIT (2027-03-23-town-visit-hold.sql): a visit holds its body until it ends; the reads end it.
  -- HEARTH-ERRAND (2027-04-27-hearth-errand.sql): a note naming an errand sends the body on its visit, however soon the run ended.
  if not exists (select 1 from public.town_moves m
                  where (p_user is null or (m.user_id = p_user and m.slot = p_slot)))
     and not exists (select 1 from public.town_bodies b
                      where b.map_id = p_map and b.why = 'visit' and b.visit_until <= now()
                        and (p_user is null or (b.user_id = p_user and b.slot = p_slot))) then return 0; end if;
  select map_id into v_main from public.hr_town_maps where main;
  perform public.hr_town_lock(p_map);
  for r in
    with chars as (
      select m2.user_id, m2.slot from public.town_moves m2
        left join public.town_bodies b on b.user_id = m2.user_id and b.slot = m2.slot
       where coalesce(b.map_id, v_main) = p_map
         and (p_user is null or (m2.user_id = p_user and m2.slot = p_slot))
       group by m2.user_id, m2.slot
       order by min(m2.id) limit p_limit
    ), picked as (
      delete from public.town_moves m using chars c
       where m.user_id = c.user_id and m.slot = c.slot
      returning m.user_id, m.slot, m.from_hunt, m.at, m.id, m.errand)
    select p.user_id, p.slot, (array_agg(p.from_hunt order by p.id desc) filter (where p.from_hunt is not null))[1] as from_hunt,
           max(p.at) as at, max(p.at) filter (where p.from_hunt is not null) as ended_at,
           (array_agg(p.errand order by p.id desc) filter (where p.errand is not null))[1] as errand,
           max(p.at) filter (where p.errand is not null) as errand_at
      from picked p group by p.user_id, p.slot
      order by min(p.id)
  loop
    -- JOB-WALK (1358-job-walk.sql): the activity, or the open job's trade
    select d.kind, d.id into v_kind, v_id from public.hr_town_doing(r.user_id, r.slot) d;
    if not found then continue; end if;
    -- HEARTH-ERRAND: the errand's station, while its visit can still be under way (a later read finds it over)
    v_go := case when r.errand is not null then public.hr_town_station_for(p_map, 'artisan', r.errand) end;
    if v_go is not null and r.errand_at + public.hr_town_visit_span(p_map, v_go) <= now() then v_go := null; end if;
    if v_kind = 'combat' or exists (select 1 from public.hunt_sessions h where h.user_id = r.user_id and h.slot = r.slot and h.ended_at is null) then
      -- A HUNTER IS NOT IN TOWN
      perform public.hr_town_release(r.user_id, r.slot);
      delete from public.town_seen where user_id = r.user_id and slot = r.slot;
    elsif v_go is not null then
      -- HEARTH-ERRAND: THE ERRAND'S VISIT: the walk to the fire (from the hunt's arrival, back from one) and the throw, held by
      -- TOWN-VISIT; its end sets the body down at the job the pointer went back to (THE ENDED VISITS, below). In town from the press.
      v_from := case when r.from_hunt is not null then public.hr_town_station_for(p_map, 'combat', r.from_hunt) end;
      insert into public.town_seen as ts (user_id, slot, seen_at) values (r.user_id, r.slot, r.errand_at)
        on conflict (user_id, slot) do update set seen_at = greatest(ts.seen_at, excluded.seen_at);
      perform public.hr_town_place(r.user_id, r.slot, p_map, v_go, 'visit', null, v_from);
    elsif r.from_hunt is not null then
      v_from := public.hr_town_station_for(p_map, 'combat', r.from_hunt);
      if public.hr_town_work_kind(v_kind) then
        -- BACK FROM A HUNT, RESUMING: at its activity's station, walking in from the arrival
        perform public.hr_town_place(r.user_id, r.slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work', r.at, v_from);
      else
        -- BACK FROM A HUNT, IDLE: set down at its hunt's arrival, in town 30 s from the end (an open browser keeps it)
        insert into public.town_seen as ts (user_id, slot, seen_at) values (r.user_id, r.slot, r.ended_at)
          on conflict (user_id, slot) do update set seen_at = greatest(ts.seen_at, excluded.seen_at);
        perform public.hr_town_place(r.user_id, r.slot, p_map, v_from, 'arrive', r.ended_at);
      end if;
    elsif public.hr_town_work_kind(v_kind) then
      -- A VISIT HOLDS: the throw first; its end (below, on a later read) sets the body down at this job's station
      if not exists (select 1 from public.town_bodies b where b.user_id = r.user_id and b.slot = r.slot and b.map_id = p_map
                       and b.why = 'visit' and b.visit_until > now()) then
        perform public.hr_town_place(r.user_id, r.slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work', r.at);
      end if;
    else
      -- IT STOPPED: it stays where it stands (it never walks on its own); only its pose changes
      update public.town_bodies set why = 'idle', changed_at = now()
       where user_id = r.user_id and slot = r.slot and station_id is not null and why = 'work';
    end if;
    v_n := v_n + 1;
  end loop;
  -- THE ENDED VISITS: a hero working a town job walks back to its job's station from where it stands; any other stays put
  for r in
    select b.user_id, b.slot from public.town_bodies b
     where b.map_id = p_map and b.why = 'visit' and b.visit_until <= now() and b.station_id is not null
       and (p_user is null or (b.user_id = p_user and b.slot = p_slot))
     order by b.visit_until, b.user_id, b.slot limit p_limit
  loop
    -- JOB-WALK (1358-job-walk.sql): the activity, or the open job's trade
    select d.kind, d.id into v_kind, v_id from public.hr_town_doing(r.user_id, r.slot) d;
    if found and public.hr_town_work_kind(v_kind)
       and not exists (select 1 from public.hunt_sessions h where h.user_id = r.user_id and h.slot = r.slot and h.ended_at is null) then
      perform public.hr_town_place(r.user_id, r.slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work');
    end if;
    -- placed elsewhere its hold is already gone; kept (or refused a stand) it stands where it is, its visit over
    update public.town_bodies set visit_until = null where user_id = r.user_id and slot = r.slot and why = 'visit';
    v_n := v_n + 1;
  end loop;
  return v_n;
end $fn$;

create or replace function public.hr_town_move(p_slot int, p_map text, p_x int, p_y int, p_gx int, p_gy int, p_dir text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $$
declare
  -- The floor: a write inside this of the last is answered and not made. The
  -- client publishes at most once a second (src/data/town-presence.js).
  c_floor   constant interval := interval '250 milliseconds';
  c_per_min constant int := 90;
  v_uid  uuid := auth.uid();
  v_slot int := coalesce(p_slot, -1);
  v_map  public.hr_town_maps%rowtype;
  v_last timestamptz;
begin
  -- TOWN-STANDS (2027-01-28-town-stands.sql): a body is placed on the first publish; moved_at is a real move only.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('town_presence') then return jsonb_build_object('ok', true, 'off', true); end if;
  if not public.hr_rate_ok(v_uid, 'town_move', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- LEAVING: this character's body goes (another character of the account keeps its own); a hero working a town
  -- activity stays at its station (the server plays it, viewed or not).
  if p_map is null then
    delete from public.town_positions where user_id = v_uid and slot = v_slot;
    delete from public.town_seen where user_id = v_uid and slot = v_slot;
    -- JOB-WALK (1358-job-walk.sql): a hero at a job stays at its station too
    if not exists (select 1 from public.hr_town_doing(v_uid, v_slot) d where public.hr_town_work_kind(d.kind)) then
      perform public.hr_town_release(v_uid, v_slot);
    end if;
    return jsonb_build_object('ok', true, 'left', true);
  end if;
  select * into v_map from public.hr_town_maps where map_id = p_map;
  if not found then return jsonb_build_object('ok', false, 'error', 'bad_map'); end if;
  if p_x is null or p_y is null or p_gx is null or p_gy is null
     or p_x < 0 or p_x >= v_map.w or p_y < 0 or p_y >= v_map.h
     or p_gx < 0 or p_gx >= v_map.w or p_gy < 0 or p_gy >= v_map.h
     or p_dir is null or p_dir not in ('n', 's', 'e', 'w') then
    return jsonb_build_object('ok', false, 'error', 'bad_position'); end if;
  -- A HUNTER IS NOT IN TOWN: an open hunt session refuses, and takes the body out.
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = v_slot and h.ended_at is null) then
    delete from public.town_positions where user_id = v_uid and slot = v_slot;
    return jsonb_build_object('ok', false, 'error', 'hunting'); end if;
  select at into v_last from public.town_positions where user_id = v_uid and slot = v_slot;
  if v_last is not null and now() - v_last < c_floor then
    return jsonb_build_object('ok', true, 'stamped', false); end if;
  insert into public.town_positions as tp (user_id, slot, map_id, x, y, gx, gy, dir, at, moved_at)
    values (v_uid, v_slot, p_map, p_x, p_y, p_gx, p_gy, p_dir, now(), now())
  on conflict (user_id, slot) do update
    set map_id = excluded.map_id, x = excluded.x, y = excluded.y,
        gx = excluded.gx, gy = excluded.gy, dir = excluded.dir, at = excluded.at,
        moved_at = case when (tp.map_id, tp.x, tp.y, tp.gx, tp.gy, tp.dir)
                             is distinct from (excluded.map_id, excluded.x, excluded.y, excluded.gx, excluded.gy, excluded.dir)
                        then excluded.at else tp.moved_at end;
  -- the first publish stands the body on the server's stand (a walk then starts from there)
  if not exists (select 1 from public.town_bodies b where b.user_id = v_uid and b.slot = v_slot and b.map_id = p_map and b.station_id is not null) then
    perform public.hr_town_place_pointer(v_uid, v_slot, p_map);
  end if;
  return jsonb_build_object('ok', true, 'stamped', true);
end $$;

-- Every hero already at a job is noted once, so the next read walks it to its station.
insert into public.town_moves (user_id, slot, from_hunt, at)
  select j.user_id, j.slot, null, now() from public.trade_jobs j
   where j.settled_at is null
     and not exists (select 1 from public.town_moves m where m.user_id = j.user_id and m.slot = j.slot);

-- ── §4 SELF-CHECK (CLAUDE.md §4; executed, any failure rolls the apply back). On a probe hero: nothing here stays. ──
do $chk$
declare
  c_u constant uuid := '00000000-0000-4000-a000-000000001358';
  v_town text; v_idle text; v_trade text; v_want text; v_txt text; v_role text; f text; b record; r record;
begin
  for r in select * from (values
      ('public.hr_town_work_kind(text)', '9483288aa3f801d7d0ad2d69296e45f1', '46d5b8b1ca0f2505b8b4a20bff3fd077'),
      ('public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)', '260fd9d0c6e57ace18e7be0c0c719d85', '9c0bfe2355b5f038456d5cc04ea07b84'),
      ('public.hr_town_held(text)', 'aef0a2798b4022e33577149bcd5d8e40', 'aaf3b41bd7177d2e61d5dd13a8a3e409'),
      ('public.hr_town_live(uuid,integer)', 'ee5539ecffb07a7a24e695af6ab447fb', 'b05fd4212cb2edf7be74cb9661e031d6'),
      ('public.hr_town_place_pointer(uuid,integer,text)', '79f94a377d00e61adfb4a6170a9008b1', '885f9d011bdbb151736454130c43e6ae'),
      ('public.hr_town_moves_settle(text,integer,uuid,integer)', '130f96f8aaff393332a921643106af8c', '71948185b89758bbe78082f9a7caff69'),
      ('public.hr_town_move(integer,text,integer,integer,integer,integer,text)', 'c5715b65ee2d42155543f9fe88ca0343', '9a282e0e5f1ba3065ead4a3db2e16490')) x(sig, pre, post) loop
    if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure(r.sig)) is distinct from r.post then
      raise exception '1358 §4: % did not land on its image', r.sig; end if;
  end loop;
  foreach f in array array['public.hr_town_doing(uuid,integer)', 'public.hr_town_note_job()', 'public.hr_town_place_pointer(uuid,integer,text)',
                           'public.hr_town_moves_settle(text,integer,uuid,integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, f, 'execute') then raise exception '1358 §4: % reaches %', v_role, f; end if;
    end loop;
  end loop;
  -- the note is an insert and nothing else: a job never waits on the town
  select regexp_replace(prosrc, '--[^\n]*', '', 'g') into v_txt from pg_proc where oid = 'public.hr_town_note_job()'::regprocedure;
  if v_txt ~* '(lock|for update|town_bodies|town_seen|town_positions|hr_town_place|select |update |delete )' then
    raise exception '1358 §4: the job trigger does more than note the change'; end if;
  begin
    select map_id into v_town from public.hr_town_maps where main;
    select station_id into v_idle from public.hr_town_stations where map_id = v_town and role = 'idle';
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.player_state (user_id, slot) values (c_u, 0);
    if public.hr_town_place_pointer(c_u, 0, v_town)->'me'->>'station' is distinct from v_idle then
      raise exception '1358 §4-harness: an idle hero does not stand on the square'; end if;
    for r in select distinct on (t.trade) t.* from public.hr_trade_recipes t
              join public.hr_town_station_hosts h on h.map_id = v_town and h.kind = 'trade' and h.activity_id = t.trade
              order by t.trade, t.recipe loop
      v_want := public.hr_town_station_for(v_town, 'trade', r.trade);
      insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
        values (c_u, 0, gen_random_uuid(), r.recipe, r.kind, r.trade, r.face, r.band, r.rung, 1, 1, 0, r.inputs, '{}'::jsonb, 1, now(), now() + interval '1 hour');
      perform public.hr_town_moves_settle(v_town, 4, c_u, 0);
      select * into b from public.town_bodies where user_id = c_u and slot = 0;
      if b.station_id is distinct from v_want or b.why is distinct from 'work' or v_want = v_idle or not public.hr_town_live(c_u, 0) then
        raise exception '1358 §4: a % job stands its hero at % (%), not working at %', r.trade, b.station_id, b.why, v_want; end if;
      update public.trade_jobs set settled_at = now(), end_reason = 'done', result = '{}'::jsonb where user_id = c_u and settled_at is null;
      perform public.hr_town_moves_settle(v_town, 4, c_u, 0);
      select * into b from public.town_bodies where user_id = c_u and slot = 0;
      if b.station_id is distinct from v_want or b.why is distinct from 'idle' or public.hr_town_live(c_u, 0) then
        raise exception '1358 §4: a settled % job still holds its hero at work (%, %)', r.trade, b.station_id, b.why; end if;
      v_trade := r.trade;
    end loop;
    if v_trade is null then raise exception '1358 §4: no trade was walked'; end if;
    raise exception using errcode = 'HR358', message = '1358 §4 complete - rolling back';
  exception when sqlstate 'HR358' then null;
  end;
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.trade_jobs where user_id = c_u) then
    raise exception '1358 §4: a probe row outlived the check'; end if;
  raise notice '1358: a hero at a job stands at its trade''s station';
end $chk$;
