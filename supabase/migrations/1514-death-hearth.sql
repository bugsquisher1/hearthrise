-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1514-death-hearth.sql — A HERO WHO DIES COMES BACK TO TOWN AT THE GREAT HEARTH (owner, 2026-12-22: "I think
--   players should log in at the hearth as well. for the first time. as well as land there when they die").
--
-- STATUS: supabase/migration-notes/1514-death-hearth.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1513-hearth-arrivals-town-stations.generated.sql, which puts the idle station's first stands in front of the fire. A new
--   hero already takes the idle station's first free stand (hr_town_place_pointer), so 1513 alone moves the first entry.
--
-- THE RULE. The town's read of a hunt's end (hr_town_moves_settle) set every hero down at its hunt's arrival, the gatehouse for most
--   grounds. A hero whose own hunt ended `died` is now set down on the map's idle station, the Hearth. Every other end keeps the arrival:
--   a party member who came home because another died, one who fell back, one who left, ran out or outgrew the ground.
--   Its Work or training resumes as before, walking in from the Hearth. A stand is one hero's (town_bodies' unique index), so heroes who die
--   together stand side by side, and a full Hearth passes the next to its fallback, the benches.
-- THE CONTRACT
--   hr_town_back_at(p_map text, p_user uuid, p_slot int, p_hunt text) -> station id   NEW, owner-only, stable: where a hero back from
--     p_hunt is set down. It reads how the hero's newest ended session ended. The session's end commits with the pointer's move, so the
--     note is never read before it. No ended session: the arrival.
--   hr_town_moves_settle   RESTATED WHOLE from 1358-job-walk.sql (md5-pinned): its two reads of the arrival ask hr_town_back_at.
-- DISPLAY PRESENCE ONLY. No gold, XP, item, Blessing, stamina, death or party rule is read for a decision or written. No client verb, grant,
--   policy or error is new. Browser open or closed is one path: the note is the settle's, and the town's next read applies it.
-- COST: one index read (hunt_sessions_char_recent) a hunt's end, once. Nothing on a settle, a tick or a poll.
-- EDGE: none. CLIENT: none needed for a death (the World draws the server's stand); either order is safe.
-- REVERSIBLE: restate hr_town_moves_settle from 1358-job-walk.sql, drop hr_town_back_at.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_town_station_for(text,text,text)') is null or to_regprocedure('public.hr_town_doing(uuid,integer)') is null
     or to_regclass('public.hunt_sessions_char_recent') is null then
    raise exception 'PRECONDITION: apply 1358-job-walk.sql (and the chain under it) first'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_town_moves_settle(text,integer,uuid,integer)');
  if v_md5 is null or v_md5 not in ('71948185b89758bbe78082f9a7caff69', '6683affe45a6f358c111670d95dc631d') then
    raise exception 'PIN: hr_town_moves_settle is neither 1358-job-walk.sql''s image nor this file''s (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 WHERE A HERO BACK FROM A HUNT IS SET DOWN ────────────────────────────
create or replace function public.hr_town_back_at(p_map text, p_user uuid, p_slot integer, p_hunt text)
returns text language sql stable security definer set search_path = public, pg_catalog as $fn$
  select case when (select h.end_reason from public.hunt_sessions h
                     where h.user_id = p_user and h.slot = p_slot and h.ended_at is not null
                     order by h.entered_at desc limit 1) = 'died'
              then public.hr_town_station_for(p_map, 'idle', null)
              else public.hr_town_station_for(p_map, 'combat', p_hunt) end
$fn$;
revoke execute on function public.hr_town_back_at(text, uuid, integer, text) from public, anon, authenticated, service_role;

-- ── §2 THE TOWN'S READ OF THE NOTES ─────────────────────────────────────────
create or replace function public.hr_town_moves_settle(p_map text, p_limit int, p_user uuid default null, p_slot int default null)
returns int language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  r record; v_n int := 0; v_kind text; v_id text; v_main text; v_from text; v_go text;
begin
  -- DEATH-HEARTH (1514-death-hearth.sql): a hunt that killed its hero sets it down at the Hearth, any other at its hunt's arrival.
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
      v_from := case when r.from_hunt is not null then public.hr_town_back_at(p_map, r.user_id, r.slot, r.from_hunt) end;
      insert into public.town_seen as ts (user_id, slot, seen_at) values (r.user_id, r.slot, r.errand_at)
        on conflict (user_id, slot) do update set seen_at = greatest(ts.seen_at, excluded.seen_at);
      perform public.hr_town_place(r.user_id, r.slot, p_map, v_go, 'visit', null, v_from);
    elsif r.from_hunt is not null then
      v_from := public.hr_town_back_at(p_map, r.user_id, r.slot, r.from_hunt);
      if public.hr_town_work_kind(v_kind) then
        -- BACK FROM A HUNT, RESUMING: at its activity's station, walking in from the arrival (from the Hearth, killed in it)
        perform public.hr_town_place(r.user_id, r.slot, p_map, public.hr_town_station_for(p_map, v_kind, v_id), 'work', r.at, v_from);
      else
        -- BACK FROM A HUNT, IDLE: set down at its hunt's arrival (at the Hearth, killed in it), in town 30 s from the end (an open browser keeps it)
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
revoke execute on function public.hr_town_moves_settle(text, integer, uuid, integer) from public, anon, authenticated, service_role;

-- ── §3 SELF-CHECK (CLAUDE.md §4; executed, any failure rolls the apply back). On probe heroes: nothing here stays. ──
do $chk$
declare
  c_u constant uuid := '00000000-0000-4000-a000-000000001514';
  v_town text; v_idle text; v_gate text; v_hunt text; v_role text; v_inst uuid; b record; r record;
begin
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = to_regprocedure('public.hr_town_moves_settle(text,integer,uuid,integer)')) <> '6683affe45a6f358c111670d95dc631d' then
    raise exception '1514 §3: hr_town_moves_settle did not land on its image'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_town_back_at(text,uuid,integer,text)', 'execute')
       or has_function_privilege(v_role, 'public.hr_town_moves_settle(text,integer,uuid,integer)', 'execute') then
      raise exception '1514 §3: % reaches a town helper', v_role; end if;
  end loop;
  begin
    select map_id into v_town from public.hr_town_maps where main;
    select station_id into v_idle from public.hr_town_stations where map_id = v_town and role = 'idle';
    select h.hunt_id into v_hunt from public.hr_hunts h where h.hunt_id = 'mill_cellar';
    v_gate := public.hr_town_station_for(v_town, 'combat', v_hunt);
    if v_idle is null or v_hunt is null or v_gate = v_idle then raise exception '1514 §3-harness: no idle station, no Mill Cellar, or its arrival is the Hearth'; end if;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    -- two of one party: slot 0 dies, slot 1 comes home because it did; then each the other way, so the newest end is the one read
    insert into public.player_state (user_id, slot) values (c_u, 0), (c_u, 1);
    for r in select * from (values (0, 'died', 1, true), (1, 'party_member_died', 1, false), (0, 'left', 2, false), (1, 'died', 2, true),
                                   (0, 'fell_back', 3, false)) x(slot, why, n, hearth) order by n, slot loop
      v_inst := gen_random_uuid();
      insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values (v_inst, v_hunt, now(), now());
      insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
        values (gen_random_uuid(), c_u, r.slot, v_hunt, now() - make_interval(hours => 4 - r.n), now() - make_interval(hours => 4 - r.n), now(), now(), v_inst);
      perform public.hr_hunt_point(c_u, r.slot, v_hunt);
      perform public.hr_town_moves_settle(v_town, 8, c_u, r.slot);
      update public.hunt_sessions set ended_at = now(), end_reason = r.why where user_id = c_u and slot = r.slot and ended_at is null;
      perform public.hr_hunt_point(c_u, r.slot, null);
      perform public.hr_town_moves_settle(v_town, 8, c_u, r.slot);
      select * into b from public.town_bodies where user_id = c_u and slot = r.slot;
      if b.why is distinct from 'arrive' or b.station_id is distinct from (case when r.hearth then v_idle else v_gate end) then
        raise exception '1514 §3: a hunt that ended % set its hero down at % (%)', r.why, b.station_id, b.why; end if;
    end loop;
    raise exception using errcode = 'HR512', message = '1514 §3 complete - rolling back';
  exception when sqlstate 'HR512' then null;
  end;
  if exists (select 1 from public.player_state where user_id = c_u) then raise exception '1514 §3: a probe row outlived the check'; end if;
  raise notice '1514: a hero who dies comes back to town at the Hearth';
end $chk$;
