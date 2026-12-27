-- 3226-training-in-its-yard.sql (claude/project-thread-vepo0m, 2026-12-26): A HERO IN TRAINING STANDS IN THE TRAINING YARD
--
-- STATUS: supabase/migration-notes/3226-training-in-its-yard.sql.json. ORDER: this name's sequence, after 3225 (its two stations). One
--   transaction, no begin/commit; ends with its self-check.
-- splices: public.hr_town_doing(uuid,integer)
-- splices: public.hr_town_held(text)
-- splices: public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)
-- splices: public.hr_town_note_move()
-- splices: public.hr_town_moves_settle(text,integer,uuid,integer)
-- splices: public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)
-- splices: public.hr_town_here(integer[],text,boolean)
-- splices: public.hr_town_move(integer,text,integer,integer,integer,integer,text)
-- splices: public.hr_town_go(integer,text)
--
-- WHY. Tyler, 2026-12-26: "Training needs to not be at the hunting gate". Training is stored as a hunt session (2027-04-16-combat-training.sql),
--   and the town treated every open session as a hero away: it took the body out of town, refused its player the town's people, and set it
--   down at the hunts' gate when the training ended. The viewed hero, with no stand of its own, was drawn where it last stood: the gate.
-- THE RULE. The town asks 2730-training-in-town.sql's one question, hr_hunt_away: a session is a hunt unless its ground is a training ground.
--   - hr_town_doing, hr_town_held, hr_town_bodies_at: a hero in training reads as kind 'training', which hr_town_work_kind already calls work,
--     so it is placed on its skill's station (hr_town_station_hosts) and stays there with the browser closed, as a hero at a job does.
--   - hr_town_moves_settle, hr_town_view, hr_town_here, hr_town_move, hr_town_go: only a session that is a hunt takes the body out or refuses.
--   - hr_town_note_move: training that ends names no hunt to come back from, so the hero stays where it trained.
-- WHAT A PLAYER NEWLY RECEIVES: heroes in training among the town's walkers, with the fields of any hero at work. A hidden one stays hidden.
-- MONEY SURFACE: none. No session, pay, fee or item is read differently. COST: one probe of a 8-row table for a body whose activity is 'combat'.
-- EDGE-ORDER: either (no engine reads it). CLIENT: after this file; an older page draws the bodies too.
-- REVERSIBLE: replace each new text by the old (the pairs in §1), then `update town_bodies` lets the next read release them.

-- ── §1 THE SPLICES: every body is its pinned image, or this file's own; a text that is not there exactly `n` times refuses ──
do $mig$
declare f record; r record; v_def text; v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_away(text)') is null then raise exception 'YARD-BODY: apply 2730-training-in-town.sql first'; end if;
  if (select count(*) from public.hr_town_station_hosts h join public.hr_town_maps m on m.map_id = h.map_id and m.main where h.kind = 'training') < 5 then
    raise exception 'YARD-BODY: apply 3225-training-stands-town-stations.generated.sql first'; end if;
  for f in select * from (values
    ('public.hr_town_doing(uuid,integer)', 'fbe1402354e69dd48beb58197b31593e'),
    ('public.hr_town_held(text)', 'a8cd575060e7adfb5b791df8e5fe46d2'),
    ('public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)', '285ac1f6c7c594bf91bb35da0143675b'),
    ('public.hr_town_note_move()', '0df056487bdb599305db046740d9ed29'),
    ('public.hr_town_moves_settle(text,integer,uuid,integer)', 'ed5b361124ed9a5c83af732ff8b1b28f'),
    ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', 'accc6dc62604626ebd161d628736d247'),
    ('public.hr_town_here(integer[],text,boolean)', 'ac470f94133ed7fa300475c2c136e471'),
    ('public.hr_town_move(integer,text,integer,integer,integer,integer,text)', '9a282e0e5f1ba3065ead4a3db2e16490'),
    ('public.hr_town_go(integer,text)', '631ee6b4e10564a223c71d2056e47371')) q(sig, pre) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = to_regprocedure(f.sig);
    if v_def is null then raise exception 'YARD-BODY: % is missing', f.sig; end if;
    continue when position('3226-training-in-its-yard.sql' in v_def) > 0;   -- in already: a second apply changes nothing
    if v_md5 is distinct from f.pre then raise exception 'YARD-BODY: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_town_doing(uuid,integer)', $q$case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end$q$,
       $q$case when ps.active_kind = 'idle' and j.id is not null then 'trade' when ps.active_kind = 'combat' and ps.active_id is not null and not public.hr_hunt_away(ps.active_id) then 'training' else ps.active_kind end /* YARD-BODY (3226-training-in-its-yard.sql) */$q$, 1),
      ('public.hr_town_held(text)', $q$case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end$q$,
       $q$case when ps.active_kind = 'idle' and j.id is not null then 'trade' when ps.active_kind = 'combat' and ps.active_id is not null and not public.hr_hunt_away(ps.active_id) then 'training' else ps.active_kind end /* YARD-BODY (3226-training-in-its-yard.sql) */$q$, 1),
      ('public.hr_town_bodies_at(text,integer,timestamp with time zone,uuid,integer)', $q$case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end$q$,
       $q$case when ps.active_kind = 'idle' and j.id is not null then 'trade' when ps.active_kind = 'combat' and ps.active_id is not null and not public.hr_hunt_away(ps.active_id) then 'training' else ps.active_kind end /* YARD-BODY (3226-training-in-its-yard.sql) */$q$, 1),
      ('public.hr_town_note_move()', $q$case when tg_op = 'UPDATE' and old.active_kind = 'combat' and$q$,
       $q$case when tg_op = 'UPDATE' and old.active_kind = 'combat' and public.hr_hunt_away(old.active_id) /* YARD-BODY (3226-training-in-its-yard.sql): no gate for the yard */ and$q$, 1),
      ('public.hr_town_held(text)', $q$h.ended_at is null)$q$,
       $q$h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */)$q$, 1),
      ('public.hr_town_moves_settle(text,integer,uuid,integer)', $q$h.ended_at is null)$q$,
       $q$h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */)$q$, 2),
      ('public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', $q$h.ended_at is null)$q$,
       $q$h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */)$q$, 2),
      ('public.hr_town_here(integer[],text,boolean)', $q$h.ended_at is null)$q$,
       $q$h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */)$q$, 1),
      ('public.hr_town_move(integer,text,integer,integer,integer,integer,text)', $q$h.ended_at is null)$q$,
       $q$h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */)$q$, 1),
      ('public.hr_town_go(integer,text)', $q$h.ended_at is null)$q$,
       $q$h.ended_at is null and public.hr_hunt_away(h.hunt_id) /* YARD-BODY (3226-training-in-its-yard.sql) */)$q$, 1)) s(sig, was, now, n) where s.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> r.n * length(r.was) then
        raise exception 'YARD-BODY: % no longer holds a text this file moves % time(s): %', f.sig, r.n, r.was; end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
  end loop;
end $mig$;

-- ── §2 THE HEROES IN TRAINING NOW: noted, so the next town read sets each on its stand ──
insert into public.town_moves (user_id, slot, from_hunt, at)
select h.user_id, h.slot, null, now() from public.hunt_sessions h
 where h.ended_at is null and not public.hr_hunt_away(h.hunt_id)
   and not exists (select 1 from public.town_moves m where m.user_id = h.user_id and m.slot = h.slot)
   and not exists (select 1 from public.town_bodies b where b.user_id = h.user_id and b.slot = h.slot and b.station_id is not null and b.why = 'work');

-- ── §3 SELF-CHECK (CLAUDE.md §4), executed and rolled back: each skill trains on its own station with no page open, another player sees it
--    there, its own player reads the town, it stays when the training ends, and a hunt still takes the body out ──
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000322601'; v_b constant uuid := '000000c0-0000-4000-a000-000000322602';
  v_map text; v_hunt text; v jsonb; r record; b record; v_inst uuid; v_sess uuid;
begin
  if has_function_privilege('anon', 'public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_town_view(integer,text,integer,integer,bigint,integer,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_town_moves_settle(text,integer,uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_town_doing(uuid,integer)', 'execute') then raise exception '3226 §3: the grants moved'; end if;
  begin
    for r in select * from (values (v_a), (v_b)) u(id) loop
      perform set_config('request.jwt.claim.sub', r.id::text, true);
      insert into auth.users (id) values (r.id) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (r.id, 'Yard ' || right(r.id::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (r.id, 'training-in-its-yard probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '3226: hr_create_character refused: %', v; end if;
    end loop;
    update public.hr_flags set enabled = true where key = 'town_presence' and not enabled;
    select m.map_id into v_map from public.hr_town_maps m where m.main order by m.map_id limit 1;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g where public.hr_hunt_away(g.hunt_id) order by g.hunt_id limit 1;
    for r in select g.hunt_id, case g.skill when 'ranged' then 'training_range' when 'magic' then 'training_runes' else 'training_yard' end as station
               from public.hr_training_grounds g order by g.hunt_id loop
      v_inst := gen_random_uuid(); v_sess := gen_random_uuid();
      insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values (v_inst, r.hunt_id, now(), now());
      insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
        values (v_sess, v_a, 0, r.hunt_id, now(), now(), now(), now(), v_inst);
      perform public.hr_hunt_point(v_a, 0, r.hunt_id);
      delete from public.town_seen where user_id = v_a;
      perform public.hr_town_moves_settle(v_map, 50);
      select * into b from public.town_bodies where user_id = v_a and slot = 0;
      if b.station_id is distinct from r.station or b.why is distinct from 'work' then
        raise exception '3226 §3: a hero on % stands at % (%), not at % at work', r.hunt_id, b.station_id, b.why, r.station; end if;
      delete from public.hr_rate_counters where user_id in (v_a, v_b);
      perform set_config('request.jwt.claim.sub', v_b::text, true);
      v := public.hr_town_view(0, v_map, null, null, null, null, null);
      if not exists (select 1 from jsonb_array_elements(v->'walkers') w where w->>'id' = v_a::text and w->>'station' = r.station and (w->>'work')::boolean) then
        raise exception '3226 §3: another player is not sent the hero on %', r.hunt_id; end if;
      perform set_config('request.jwt.claim.sub', v_a::text, true);
      v := public.hr_town_view(0, v_map, null, null, null, null, null);
      if v->>'ok' is distinct from 'true' or v->'me'->>'station' is distinct from r.station then
        raise exception '3226 §3: a hero on % reads its town as %', r.hunt_id, coalesce(v->>'error', v->'me'->>'station'); end if;
      update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sess;
      perform public.hr_hunt_point(v_a, 0, null);
      perform public.hr_town_moves_settle(v_map, 50);
      select * into b from public.town_bodies where user_id = v_a and slot = 0;
      if b.station_id is distinct from r.station or b.why is distinct from 'idle' then
        raise exception '3226 §3: training that ended left its hero at % (%)', b.station_id, b.why; end if;
    end loop;
    v_inst := gen_random_uuid();
    insert into public.hunt_instances (id, hunt_id, settled_to, next_swing_at) values (v_inst, v_hunt, now(), now());
    insert into public.hunt_sessions (id, user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (gen_random_uuid(), v_a, 0, v_hunt, now(), now(), now(), now(), v_inst);
    perform public.hr_hunt_point(v_a, 0, v_hunt);
    perform public.hr_town_moves_settle(v_map, 50);
    delete from public.hr_rate_counters where user_id = v_a;
    if exists (select 1 from public.town_bodies where user_id = v_a and station_id is not null)
       or public.hr_town_view(0, v_map, null, null, null, null, null)->>'error' is distinct from 'hunting' then
      raise exception '3226 §3: a hero out hunting is still in town'; end if;
    raise exception using errcode = 'HR326', message = '3226 self-check complete - rolling back';
  exception when sqlstate 'HR326' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) then raise exception '3226: a probe account leaked'; end if;
  raise notice '3226-training-in-its-yard: every training stands its hero in the yard, a hunt takes it out; all green';
end $chk$;
