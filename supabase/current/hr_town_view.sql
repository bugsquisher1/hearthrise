-- supabase/current/hr_town_view.sql: hr_town_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_town_view

CREATE OR REPLACE FUNCTION public.hr_town_view(p_slot integer, p_map text, p_cx integer, p_cy integer, p_cursor bigint, p_pcx integer, p_pcy integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_slack      constant interval := interval '5 seconds';    -- commit order: a write stamped before this read's start
  c_full_after constant interval := interval '60 seconds';   -- an older cursor is answered whole
  c_per_min    constant int := 45;
  c_gone_max   constant int := 240;
  v_uid  uuid := auth.uid();
  v_slot int := coalesce(p_slot, -1);
  v_map  public.hr_town_maps%rowtype;
  v_now  timestamptz := now();
  v_me   jsonb; v_inst int;
  v_cur  timestamptz; v_since timestamptz; v_full boolean;
  v_hw int; v_hh int; v_cx int; v_cy int; v_px int; v_py int;
  v_mates uuid[]; v_friends uuid[]; v_blocked uuid[];
  v_pick jsonb; v_n int; v_walkers jsonb; v_gone jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_flag_on('town_presence') then return jsonb_build_object('ok', true, 'off', true); end if;
  if not public.hr_rate_ok(v_uid, 'town_view', c_per_min, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_map from public.hr_town_maps where map_id = p_map;
  if not found then return jsonb_build_object('ok', false, 'error', 'bad_map'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = v_slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */) then
    return jsonb_build_object('ok', false, 'error', 'hunting'); end if;
  -- THE VIEWER STANDS IN THE TOWN IT VIEWS: present (a read is a keepalive), its own pending changes, then a stand
  -- when it has none (rare: the map lock)
  insert into public.town_seen as ts (user_id, slot, seen_at) values (v_uid, v_slot, now())
    on conflict (user_id, slot) do update set seen_at = excluded.seen_at;
  perform public.hr_town_moves_settle(p_map, 4, v_uid, v_slot);
  if not exists (select 1 from public.town_bodies b where b.user_id = v_uid and b.slot = v_slot and b.map_id = p_map and b.station_id is not null) then
    perform public.hr_town_place_pointer(v_uid, v_slot, p_map);
  else
    perform public.hr_town_merge_party(v_uid, p_map);   -- a party stands together (a viewer joins its leader too)
  end if;
  v_me := public.hr_town_me(v_uid, v_slot);
  v_inst := (v_me->>'inst')::int;
  -- THE WINDOW: the view around the centre the client names (its own tile when it names none), plus the margin
  v_hw := ceil(v_map.view_w / 2.0)::int + v_map.margin;
  v_hh := ceil(v_map.view_h / 2.0)::int + v_map.margin;
  v_cx := least(greatest(coalesce(p_cx, (v_me->>'x')::int, v_map.w / 2), 0), v_map.w - 1);
  v_cy := least(greatest(coalesce(p_cy, (v_me->>'y')::int, v_map.h / 2), 0), v_map.h - 1);
  v_px := case when p_pcx is not null and p_pcy is not null then least(greatest(p_pcx, 0), v_map.w - 1) end;
  v_py := case when p_pcx is not null and p_pcy is not null then least(greatest(p_pcy, 0), v_map.h - 1) end;
  -- THE CURSOR: the last answer's server time; none, an old one or a future one is answered whole
  v_cur := case when p_cursor is null then null else to_timestamp(p_cursor / 1000000.0) end;
  v_full := v_cur is null or v_cur < v_now - c_full_after or v_cur > v_now + interval '1 second';
  v_since := case when v_full then null else v_cur - c_slack end;
  v_mates := array(select distinct m2.user_id from public.hunt_party_members m1
                     join public.hunt_parties p on p.id = m1.party_id and p.closed_at is null
                     join public.hunt_party_members m2 on m2.party_id = m1.party_id
                    where m1.user_id = v_uid and m2.user_id <> v_uid);
  v_friends := array(select case when f.user_lo = v_uid then f.user_hi else f.user_lo end
                       from public.friend_links f where f.user_lo = v_uid or f.user_hi = v_uid);
  -- blocked either way (hr_social_blocked's rule), once for the whole read
  v_blocked := array(select b.blocked_id from public.chat_blocks b where b.blocker_id = v_uid
                     union select b.blocker_id from public.chat_blocks b where b.blocked_id = v_uid);
  if v_inst is not null then
    -- ONE STATEMENT A PASS: the instance's bodies once (t: cheap columns), the CANDIDATES (c: in a whole answer all of
    -- them; in a delta those that changed, entered the area or whose presence ran out since the cursor), whether each
    -- candidate is SHOWN (s: holds its stand, not quiet, not blocked either way, admitted, live), then how many are shown
    -- in the area, the walkers to send (<= cap, own account, party, friends, then nearest) and the gone. A delta with
    -- more than the cap is answered WHOLE (a second pass): nothing is ever dropped from a delta.
    loop
      with t as materialized (
        select b.*,
               -- in the area: where it is OR where it walks to (a body walking in is read before it arrives)
               (b.x between v_cx - v_hw and v_cx + v_hw and b.y between v_cy - v_hh and v_cy + v_hh)
                 or (b.gx between v_cx - v_hw and v_cx + v_hw and b.gy between v_cy - v_hh and v_cy + v_hh)
                 -- TOWN-WORK-WALKS (3130-town-work-walks.sql): a hero at a job is seen all over its town, its goods go past the Hearth
                 or b.why = 'work' as inside,
               v_px is not null and ((b.x between v_px - v_hw and v_px + v_hw and b.y between v_py - v_hh and v_py + v_hh)
                 or (b.gx between v_px - v_hw and v_px + v_hw and b.gy between v_py - v_hh and v_py + v_hh)
                 or (b.why = 'work' and not ((b.x between v_cx - v_hw and v_cx + v_hw and b.y between v_cy - v_hh and v_cy + v_hh) or (b.gx between v_cx - v_hw and v_cx + v_hw and b.gy between v_cy - v_hh and v_cy + v_hh)))) as was_inside,
               case when b.user_id = v_uid then 0 when b.user_id = any (v_mates) then 1 when b.user_id = any (v_friends) then 2 else 3 end as rnk,
               (b.x - v_cx) * (b.x - v_cx) + (b.y - v_cy) * (b.y - v_cy) as d2
          from public.hr_town_bodies_at(p_map, v_inst, v_since) b
         where not (b.user_id = v_uid and b.slot = v_slot)
      ), s as materialized (
        select t.*,
               t.held and not t.quiet and not (t.user_id = any (v_blocked)) and public.hr_admitted(t.user_id)
                 and public.hr_town_live_of(t.kind, t.seen,
                       exists (select 1 from public.hunt_sessions h where h.user_id = t.user_id and h.slot = t.slot and h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */)) as shown
          from t
         where v_since is null or t.changed > v_since or (t.inside and not t.was_inside)
            or (t.seen_until > v_since and t.seen_until <= v_now)
            -- HIDDEN-DOORS (1653-hidden-hero-doors.sql): a hero that began to hide is told once, and its moves after that never
            or (t.quiet and exists (select 1 from public.town_bodies h where h.user_id = t.user_id and h.slot = t.slot and h.hid_at > v_since))
            -- WHO-IS-SHOWN (2124-who-is-shown.sql): so is one on either side of a block made since
            or (t.user_id = any (v_blocked) and exists (select 1 from public.chat_blocks k where k.created_at > v_since
                  and ((k.blocker_id = v_uid and k.blocked_id = t.user_id) or (k.blocker_id = t.user_id and k.blocked_id = v_uid))))
      )
      select (select count(*)::int from s where s.shown and s.inside),
             (select jsonb_agg(jsonb_build_object('id', w.user_id, 'slot', w.slot, 'x', w.x, 'y', w.y, 'gx', w.gx, 'gy', w.gy, 'dir', w.dir,
                                 'age_ms', greatest(0, floor(extract(epoch from (v_now - w.changed)) * 1000))::int,
                                 'station', w.station_id, 'work', w.why = 'work', 'ord', w.n))
                from (select s.*, row_number() over (order by s.rnk, s.d2, s.user_id, s.slot) n from s
                       where s.shown and s.inside order by s.rnk, s.d2, s.user_id, s.slot limit v_map.view_cap) w),
             (select jsonb_agg(jsonb_build_object('id', g.user_id, 'slot', g.slot) order by g.user_id, g.slot)
                from (select s.user_id, s.slot from s
                       where v_since is not null and not (s.shown and s.inside)
                         and (s.user_id <> all (v_blocked) or exists (select 1 from public.chat_blocks k where k.created_at > v_since
                                and ((k.blocker_id = v_uid and k.blocked_id = s.user_id) or (k.blocker_id = s.user_id and k.blocked_id = v_uid))))
                         and case when s.quiet then exists (select 1 from public.town_bodies h where h.user_id = s.user_id and h.slot = s.slot and h.hid_at > v_since)
                                  else s.user_id = any (v_blocked) or s.changed > v_since or (s.seen_until > v_since and s.seen_until <= v_now) end
                       order by s.user_id, s.slot limit c_gone_max) g)
        into v_n, v_pick, v_gone;
      exit when v_since is null or v_n <= v_map.view_cap;
      v_full := true; v_since := null;
    end loop;
  end if;
  -- the others' pending changes, AFTER the read (the map lock is never held across it): seen on the next read
  perform public.hr_town_moves_settle(p_map, 20);
  -- THE LOOKS of the bodies this answer carries, re-read when older than 60 s (the helpers run for those rows only),
  -- then the walkers. Last: body rows are locked after the map lock, never before (§ CONCURRENCY).
  if v_pick is not null then
    -- SKIP LOCKED: two readers refreshing one look never wait on (or deadlock with) each other; the one that skipped
    -- sends the minute-old look, or reads it fresh when it has none
    update public.town_bodies b set look = public.hr_town_look(b.user_id, b.slot), look_at = v_now
     where (b.user_id, b.slot) in (
       select t.user_id, t.slot from public.town_bodies t
         join jsonb_to_recordset(v_pick) p(id uuid, slot int) on t.user_id = p.id and t.slot = p.slot
        where t.look is null or t.look_at < v_now - interval '60 seconds'
        order by t.user_id, t.slot
        for update of t skip locked);
    select jsonb_agg(jsonb_build_object('id', p.id, 'slot', p.slot) || coalesce(b.look, public.hr_town_look(p.id, p.slot))
                     || jsonb_build_object('x', p.x, 'y', p.y, 'gx', p.gx, 'gy', p.gy, 'dir', p.dir,
                                           'age_ms', p.age_ms, 'station', p.station, 'work', p.work) order by p.ord)
      into v_walkers
      from jsonb_to_recordset(v_pick) p(id uuid, slot int, x int, y int, gx int, gy int, dir text, age_ms int, station text, work boolean, ord int)
      join public.town_bodies b on b.user_id = p.id and b.slot = p.slot;
  end if;
  return jsonb_build_object('ok', true, 'map', p_map, 'inst', v_inst, 'cap', v_map.view_cap, 'full', v_full,
    'cursor', floor(extract(epoch from v_now) * 1000000)::bigint,
    'area', jsonb_build_array(greatest(v_cx - v_hw, 0), greatest(v_cy - v_hh, 0), least(v_cx + v_hw, v_map.w - 1), least(v_cy + v_hh, v_map.h - 1)),
    'walkers', coalesce(v_walkers, '[]'::jsonb), 'gone', coalesce(v_gone, '[]'::jsonb), 'me', v_me,
    'hearth', public.hr_hearth_flame_of(p_map),
    'shows', public.hr_town_shows_of(p_map),
    'extras', public.hr_town_extras(p_map));
end $function$;
