-- 3130-town-work-walks.sql (claude/project-thread-vmvx2y, 2026-12-26): A HERO AT A TOWN JOB IS SENT TO EVERYBODY IN ITS TOWN
--
-- STATUS: supabase/migration-notes/3130-town-work-walks.sql.json. ORDER: this name's sequence. One transaction, no begin/commit; ends with its self-check.
--
-- WHY. The client draws a hero at work carrying its goods past the Great Hearth to Storage now and then (src/world/town-trips.js: a pure
--   function of the hero's stand and the clock, the same in every browser). hr_town_view names only the bodies whose STAND is near what the
--   viewer looks at, so a player at the Hearth was never told of the miner walking by.
-- THE CONTRACT. hr_town_view, two lines SPLICED: a body on its work's stand (why 'work') counts as inside the viewer's area now, and
--   before too while it is outside the area itself; walking up to the stands sends them again, for a viewer that never got them (a full town,
--   a page from before this file). Everything else about who is listed stands: the viewer's own town instance only, held, not hidden, no block either way, admitted,
--   live, at most view_cap (own, party, friends, then nearest). Idle heroes are listed by the area, as before; one that hunts or trains has no body here.
-- WHAT A PLAYER NEWLY RECEIVES: the same fields it is sent of that hero on walking up to its stand, and no more; no new name, key or table. A hero at work that its player
--   steers has its position sent to the whole town, no longer only to who is near.
-- MONEY SURFACE: none. Writes nothing. COST: no new read; tests/town-stands.mjs TS-10 measures the answer with 60 heroes at work.
-- REVERSIBILITY: replace each new line by the old one (the pairs in §1).

-- ── §1 THE SPLICES: a line that is not there exactly once refuses ──
do $mig$
declare r record; v_def text; v_sig constant text := 'public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)';
begin
  v_def := replace(pg_get_functiondef(v_sig::regprocedure), chr(13), '');
  if strpos(v_def, '3130-town-work-walks.sql') > 0 then return; end if;
  for r in select * from (values
    ($o$b.gy between v_cy - v_hh and v_cy + v_hh) as inside,$o$,
     $n$b.gy between v_cy - v_hh and v_cy + v_hh)
                 -- TOWN-WORK-WALKS (3130-town-work-walks.sql): a hero at a job is seen all over its town, its goods go past the Hearth
                 or b.why = 'work' as inside,$n$),
    ($o$b.gy between v_py - v_hh and v_py + v_hh)) as was_inside,$o$,
     $n$b.gy between v_py - v_hh and v_py + v_hh)
                 or (b.why = 'work' and not ((b.x between v_cx - v_hw and v_cx + v_hw and b.y between v_cy - v_hh and v_cy + v_hh) or (b.gx between v_cx - v_hw and v_cx + v_hw and b.gy between v_cy - v_hh and v_cy + v_hh)))) as was_inside,$n$)) q(was, now) loop
    if length(v_def) - length(replace(v_def, r.was, '')) <> length(r.was) then
      raise exception '3130 PIN: hr_town_view no longer holds a line this file moves; re-derive: %', r.was; end if;
    v_def := replace(v_def, r.was, r.now);
  end loop;
  execute v_def;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back: from the far corner of the town a hero at a job is listed, an idle
--    one, a hidden one and a blocked one are not ──
do $chk$
declare
  v_u uuid[] := array(select ('000000c0-0000-4000-a000-00000031300' || i)::uuid from generate_series(1, 5) i);
  v_map text; v jsonb; v_w int; v_h int; v_st record; v_inst int; v_ids text[]; i int;
begin
  if has_function_privilege('anon', 'public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', 'execute') then
    raise exception '3130 §2: the grants moved'; end if;
  begin
    for i in 1..5 loop
      perform set_config('request.jwt.claim.sub', v_u[i]::text, true);
      insert into auth.users (id) values (v_u[i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u[i], 'Walk ' || i) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[i], 'town-work-walks probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '3130: hr_create_character refused: %', v; end if;
    end loop;
    update public.hr_flags set enabled = true where key = 'town_presence' and not enabled;
    select m.map_id, m.w, m.h into v_map, v_w, v_h from public.hr_town_maps m where m.main order by m.map_id limit 1;
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    v := public.hr_town_view(0, v_map, 0, 0, null, null, null);
    if v->>'ok' is distinct from 'true' then raise exception '3130: the viewer reads nothing: %', v; end if;
    v_inst := (v->>'inst')::int;
    -- four others on four free stands of one station, all as far from the viewer's window as the town goes
    delete from public.town_bodies where user_id = any (v_u[2:5]);
    i := 1;
    for v_st in select s.station_id, s.stand_no, s.x, s.y from public.hr_town_stands s
                 where s.map_id = v_map and not exists (select 1 from public.town_bodies b where b.map_id = v_map and b.inst = v_inst and b.station_id = s.station_id and b.stand_no = s.stand_no)
                 order by abs(s.x - v_w) + abs(s.y - v_h) limit 4 loop
      i := i + 1; 
      insert into public.town_bodies (user_id, slot, map_id, inst, station_id, stand_no, why, since, changed_at)
        values (v_u[i], 0, v_map, v_inst, v_st.station_id, v_st.stand_no, case when i = 3 then 'idle' else 'work' end, now(), now());
      insert into public.town_seen as ts (user_id, slot, seen_at) values (v_u[i], 0, now()) on conflict (user_id, slot) do update set seen_at = now();
      update public.player_state set active_kind = case i when 3 then 'idle' else 'artisan' end, active_id = case i when 3 then null else 'cook_shrimp' end, presence_quiet = (i = 4) where user_id = v_u[i] and slot = 0;
    end loop;
    if i <> 5 then raise exception '3130: no four free stands to try'; end if;
    insert into public.chat_blocks (blocker_id, blocked_id) values (v_u[5], v_u[1]);
    delete from public.town_moves where user_id = any (v_u);
    v := public.hr_town_view(0, v_map, 0, 0, null, null, null);
    v_ids := array(select w->>'id' from jsonb_array_elements(v->'walkers') w where (w->>'id')::uuid = any (v_u) order by 1);
    if v_ids is distinct from array[v_u[2]::text] then raise exception '3130 §2: from the far corner the town lists % and not the one hero at a job', v_ids; end if;
    raise exception using errcode = 'HR130', message = '3130 self-check complete - rolling back';
  exception when sqlstate 'HR130' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = any (v_u)) then raise exception '3130: a probe account leaked'; end if;
  raise notice '3130-town-work-walks: a hero at a job is sent to its whole town, everyone else by the area; all green';
end $chk$;
