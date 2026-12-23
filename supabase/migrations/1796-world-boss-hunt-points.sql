-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1796-world-boss-hunt-points.sql — WHAT ONE HUNT AGAINST MOSSBACK EARNED, AND THAT THE EVENT SENT IT HOME
--   (played 2026-12-23: the Hunt Report named no Event Points, and a hunt his leaving ended read "Left the hunt").
--
-- STATUS: supabase/migration-notes/1796-world-boss-hunt-points.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1562-world-boss.sql. EDGE: none. CLIENT: either order (today's client reads no `last`; the new one shows nothing without it).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHAT: hr_world_boss_hunts, one row a hero's session in his room: the points its account earned while that hero hunted, and when the minute's
--   tick sent it home. By session, never by instance: a party keeps its instance from one hunt to the next (tests/world-boss-db.mjs WB-REPORT).
--   Written where 1562 already writes: hr_world_boss_credit (the amount it adds to the account's share) and hr_world_boss_tick (the hunts it sends home). Read by hr_world_boss_view, which gains one key, `last`.
-- EXPLOIT SURFACE: none new. No verb, argument or grant. The rows are display: no mark, claim, pool or price reads them (§4 proves the share
--   and the pool are what they were). The amounts are the credit's own, bounded as before.
-- CONCURRENCY: a hunt's row is written under its heroes' hunt lock, by the settle and by the tick alike (hr_hunt_leave_pending takes it first).
-- WHAT GOES: an account's rows of an earlier event, on its first settle of the next one (its own rows alone: no statement here reaches another account's).
--   An account that never fights him again keeps its last event's, one a hunt, until it is deleted.
-- COST: a settle in his room, three more statements an account: a read by primary key, an indexed read, and a row write a hero; every other settle, nothing. The section, while the switch
--   is on, one indexed read (hunt_sessions_char_recent) and one by primary key.
-- REVERSIBLE: re-apply 1562's three bodies; drop the table.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS: each body is 1562's image, or this file's own (a second apply) ──
do $mig$
declare v_r record; v_src text;
begin
  if to_regclass('public.hr_world_boss_shares') is null then raise exception 'PRECONDITION: 1562-world-boss.sql first'; end if;
  for v_r in select * from (values
    ('public.hr_world_boss_credit(text,integer,timestamp with time zone,timestamp with time zone,jsonb)', '2996f9e8d62063fc80cf81b74db36ed3'),
    ('public.hr_world_boss_tick()', 'a551da1dcbc457c5b6ff01687771793e'),
    ('public.hr_world_boss_view(uuid,integer)', 'f0a4bddd4430ac5483b46405207c6564')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(v_r.sig));
    if v_src is null then raise exception 'PIN: % is missing', v_r.sig; end if;
    if md5(v_src) is distinct from v_r.pre and position('WORLD-BOSS-HUNT-POINTS (1796-world-boss-hunt-points.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither 1562''s image nor this file''s own: md5 %; re-derive', v_r.sig, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE TABLE ──
create table if not exists public.hr_world_boss_hunts (
  user_id    uuid   not null references auth.users (id) on delete cascade,
  session_id uuid   not null,
  milli      bigint not null default 0 check (milli >= 0),
  home_at    timestamptz,
  last_at    timestamptz not null default now(),
  primary key (user_id, session_id)
);
alter table public.hr_world_boss_hunts enable row level security;
revoke all on public.hr_world_boss_hunts from public, anon, authenticated, service_role;
comment on table public.hr_world_boss_hunts is '1796-world-boss-hunt-points.sql: what an account earned in the world boss''s room while one of its heroes hunted there (thousandths of a point, one row a session) and when the event sent it home. Display only; his marks and pool never read it.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_world_boss_hunts', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_world_boss_hunts', 'session_id', 'none', 'no', '{}', '{}', 'Not an account id: the hunt session the points came from. The row goes with the account by its user_id.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE THREE BODIES, 1562's restated whole ──
create or replace function public.hr_world_boss_credit(p_world text, p_start_step int, p_from timestamptz, p_to timestamptz, p_members jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_world_boss_rule%rowtype; w record; v_m record; v_step int; v_lv int; v_n int; v_max bigint; v_fall int; v_add bigint; v_ses uuid;
begin
  -- WORLD-BOSS (1562-world-boss.sql)
  -- WORLD-BOSS-HUNT-POINTS (1796-world-boss-hunt-points.sql): and what this one hunt has earned the account, for its Hunt Report.
  select * into r from public.hr_world_boss_rule x where x.id;
  v_step := coalesce((public.hr_danger_world(p_world)->>'step')::int, p_start_step);
  if v_step is null then return; end if;
  v_n := jsonb_array_length(p_members);
  select max(public.hr_level_of((e.value->>'user')::uuid, (e.value->>'slot')::int)) into v_lv from jsonb_array_elements(p_members) e;
  v_fall := public.hr_world_boss_points(v_step, v_lv);
  -- ONE FALL A RESPAWN, each hero: the room holds one boss (the kill bound before this counts his poachers' places too)
  select floor(extract(epoch from (p_to - p_from)) * 1000 / g.respawn_ms)::bigint + 2 into v_max from public.hr_hunt_grounds g where g.hunt_id = r.hunt_id;
  for v_m in select (e.value->>'user')::uuid as u, sum(k.n)::bigint as falls, max(k.n)::bigint as most
               from jsonb_array_elements(p_members) e
              cross join lateral (select case when jsonb_typeof(e.value->'delta'->'journal'->'meta'->'kills') = 'number'
                                              then (e.value->'delta'->'journal'->'meta'->>'kills')::numeric else 0 end as n) k
              group by 1 having sum(k.n) > 0 order by 1 loop
    if v_m.most > v_max then
      perform public.hr_reject('kills_over', jsonb_build_object('why', 'world_boss', 'kills', v_m.most, 'max', v_max)); end if;
    select x.starts, x.ends, x.rehearsal into w from public.hr_world_boss_window(v_m.u, p_from) x;
    continue when not found;
    perform public.hr_world_boss_open(w.starts, w.ends, w.rehearsal);
    v_add := v_fall::bigint * 1000 * v_m.falls / v_n;
    -- the account's first settle of this event: its hunts of the one before go, with the marks it did not claim; a hunt still running stays (a test
    -- event is a new window each day, and a hunt may cross midnight)
    if not exists (select 1 from public.hr_world_boss_shares s where s.window_start = w.starts and s.user_id = v_m.u) then
      delete from public.hr_world_boss_hunts x where x.user_id = v_m.u and x.last_at < w.starts
         and not exists (select 1 from public.hunt_sessions h where h.id = x.session_id and h.ended_at is null); end if;
    insert into public.hr_world_boss_shares as s (window_start, user_id, milli, hero_falls) values (w.starts, v_m.u, v_add, v_m.falls)
      on conflict (window_start, user_id) do update set milli = s.milli + excluded.milli, hero_falls = s.hero_falls + excluded.hero_falls, last_at = now();
    -- each of the account's heroes here: its session in his room, the latest it has (this settle may have ended it)
    for v_ses in select l.id from jsonb_array_elements(p_members) e
       cross join lateral (select h.id from public.hunt_sessions h where h.user_id = v_m.u and h.slot = (e.value->>'slot')::int and h.hunt_id = r.hunt_id order by h.entered_at desc limit 1) l
       where (e.value->>'user')::uuid = v_m.u order by l.id loop
      insert into public.hr_world_boss_hunts as x (user_id, session_id, milli) values (v_m.u, v_ses, v_add)
        on conflict (user_id, session_id) do update set milli = x.milli + excluded.milli, last_at = now();
    end loop;
  end loop;
end $fn$;

create or replace function public.hr_world_boss_tick()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_sub text := current_setting('request.jwt.claim.sub', true); v_claims text := current_setting('request.jwt.claims', true);
  r public.hr_world_boss_rule%rowtype; w record; s record; v_scope text; v_home int := 0; v_fell int := 0; v_sum bigint;
begin
  -- WORLD-BOSS (1562-world-boss.sql)
  -- WORLD-BOSS-HUNT-POINTS (1796-world-boss-hunt-points.sql): a hunt the event sent home says when, so its report can say why it ended.
  if not pg_try_advisory_xact_lock(hashtext('hr_world_boss_tick')) then return jsonb_build_object('ok', false, 'busy', true); end if;
  select * into r from public.hr_world_boss_rule x where x.id;
  select f.scope into v_scope from public.hr_feature_switches f where f.switch_id = r.switch_id;
  -- (1) HOME: a hunt in his room whose account has no window now (it ended, or the switch closed) leaves as a pressed Leave does
  for s in select h.user_id, h.slot, h.id from public.hunt_sessions h
            where h.hunt_id = r.hunt_id and h.ended_at is null and h.leave_at is null and h.change_at is null
              and not exists (select 1 from public.hr_world_boss_window(h.user_id, now()))
            order by h.user_id, h.slot limit 500 loop
    perform public.hr_hunt_leave_pending(s.user_id, s.slot);
    insert into public.hr_world_boss_hunts as x (user_id, session_id, home_at) values (s.user_id, s.id, now())
      on conflict (user_id, session_id) do update set home_at = coalesce(x.home_at, excluded.home_at), last_at = now();
    v_home := v_home + 1;
  end loop;
  -- (2) THE OPEN WINDOW HAS ITS ROW, sized when he stands
  if v_scope = 'everyone' then
    for w in select x.starts, x.ends from public.hr_live_event_windows(r.event_id, now(), now() + interval '1 millisecond') x where x.starts <= now() loop
      perform public.hr_world_boss_open(w.starts, w.ends, false);
      update public.hr_world_boss_windows x set everyone = true where x.window_start = w.starts and not x.everyone;
    end loop;
  end if;
  -- (3) THE POOLS: every window open now or ended within the day (a closed hunt's last settle lands after the end)
  for w in select x.* from public.hr_world_boss_windows x where x.ends > now() - interval '1 day' order by x.window_start for update loop
    select coalesce(sum(h.milli), 0) / 1000 into v_sum from public.hr_world_boss_shares h where h.window_start = w.window_start;
    if v_sum = w.dealt then continue; end if;
    update public.hr_world_boss_windows x set dealt = v_sum, fell_at = case when x.fell_at is null and v_sum >= x.size then least(now(), x.ends) else x.fell_at end
     where x.window_start = w.window_start;
    if w.fell_at is null and v_sum >= w.size then
      v_fell := v_fell + 1;
      if w.everyone and public.hr_hearth_fire_boss_mark(w.window_start, r.monster_id) then
        perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
        insert into public.chat_messages (id, channel, from_id, from_name, body)
          values (gen_random_uuid(), 'system', null, 'Havora', 'Havora drove Mossback off. The Great Hearth''s fire grew one mark.');
        perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
      end if;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'home', v_home, 'fell', v_fell);
end $fn$;

create or replace function public.hr_world_boss_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_world_boss_rule%rowtype; w record; p public.hr_world_boss_windows%rowtype; h public.hr_world_boss_shares%rowtype; c public.hr_world_boss_shares%rowtype; v_marks jsonb;
begin
  -- WORLD-BOSS (1562-world-boss.sql): null while the switch is off for the account. `points` and `marks` are the live window's, or, with none live,
  -- the window whose marks can still be taken.
  -- WORLD-BOSS-HUNT-POINTS (1796-world-boss-hunt-points.sql): `last`, this hero's latest hunt when it was in his room: its session, the
  -- account's points while it hunted, and when the event sent it home; null when its latest hunt was elsewhere.
  select * into r from public.hr_world_boss_rule x where x.id and public.hr_feature_on(x.switch_id, p_user);
  if not found then return null; end if;
  select x.starts, x.ends, x.rehearsal into w from public.hr_world_boss_window(p_user, now()) x;
  select * into c from public.hr_world_boss_shares s where s.window_start = public.hr_world_boss_claim_window() and s.user_id = p_user;
  if w.starts is null then h := c; else select * into h from public.hr_world_boss_shares s where s.window_start = w.starts and s.user_id = p_user; end if;
  select * into p from public.hr_world_boss_windows x where x.window_start = coalesce(w.starts, public.hr_world_boss_claim_window());
  select jsonb_agg(jsonb_build_object('mark', m.mark, 'points', m.hours * r.hour_points, 'claimed', m.mark = any (coalesce(h.claimed, '{}'))) order by m.mark) into v_marks from public.hr_world_boss_marks m;
  return jsonb_build_object('hunt', r.hunt_id, 'min_level', r.min_level, 'live', w.starts is not null, 'rehearsal', coalesce(w.rehearsal, false),
    'starts', w.starts, 'ends', w.ends, 'next', (select min(x.starts) from public.hr_live_event_windows(r.event_id, now(), now() + interval '28 days') x where x.starts > now()),
    'pool', case when p.window_start is not null then jsonb_build_object('size', p.size, 'left', greatest(0, p.size - p.dealt), 'fell', p.fell_at is not null) end,
    'points', coalesce(h.milli, 0) / 1000, 'marks', v_marks,
    'due', (select count(*) from public.hr_world_boss_marks m where c.user_id is not null and c.milli >= m.hours::bigint * r.hour_points * 1000 and m.mark <> all (c.claimed)),
    'buff_until', (select x.buff_until from public.hr_world_boss_accounts x where x.user_id = p_user and x.buff_until > now()),
    'last', (select jsonb_build_object('session', l.id, 'points', coalesce(x.milli, 0) / 1000, 'home', x.home_at)
               from (select s.id, s.hunt_id from public.hunt_sessions s where s.user_id = p_user and s.slot = p_slot order by s.entered_at desc limit 1) l
               left join public.hr_world_boss_hunts x on x.user_id = p_user and x.session_id = l.id where l.hunt_id = r.hunt_id));
end $fn$;

-- ── §3 GRANTS: internal, as 1562 left them ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_world_boss_credit(text,integer,timestamp with time zone,timestamp with time zone,jsonb)', 'public.hr_world_boss_tick()', 'public.hr_world_boss_view(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §4 SELF-CHECK, executed and rolled back ──
-- (a) no client role reaches the table  (b) a hunt's points are its account's share and the pool takes them once  (c) an open hunt was not sent
-- home, and the tick that closes his event says when it was, once  (d) a hero whose latest hunt is elsewhere has no `last`
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-000001796001';
  r public.hr_world_boss_rule%rowtype; v jsonb; v_s text; v_start timestamptz; v_ses uuid; v_home timestamptz;
begin
  foreach v_s in array array['anon', 'authenticated', 'service_role'] loop
    if has_table_privilege(v_s, 'public.hr_world_boss_hunts'::regclass, 'select,insert,update,delete') then raise exception 'CHECK (a): % reaches the table', v_s; end if;
  end loop;
  select * into r from public.hr_world_boss_rule where id;
  begin
    v_start := date_trunc('minute', now()) - interval '1 hour';
    update public.hr_live_events set first_at = v_start where event_id = r.event_id;
    update public.hr_feature_switches set scope = 'everyone', accounts = '{}' where switch_id = r.switch_id;
    insert into auth.users (id) values (c_a);
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '1796 §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'CHECK: hr_create_character refused: %', v; end if;
    if public.hr_world_boss_view(c_a, 0)->'last' <> 'null'::jsonb then raise exception 'CHECK (d): a hero that never hunted him has a last hunt'; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = c_a;
    v := public.hr_world_boss_enter(0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'CHECK: the door refused: %', v - 'state'; end if;
    select id into v_ses from public.hunt_sessions where user_id = c_a and ended_at is null;
    v := jsonb_build_array(jsonb_build_object('user', c_a, 'slot', 0, 'delta', jsonb_build_object('journal', jsonb_build_object('meta', jsonb_build_object('kills', 10)))));
    perform public.hr_world_boss_credit(null, public.hr_world_boss_called(60), v_start, v_start + interval '30 minutes', v);
    perform public.hr_world_boss_credit(null, public.hr_world_boss_called(60), v_start, v_start + interval '30 minutes', v);
    perform public.hr_world_boss_tick();
    v := public.hr_world_boss_view(c_a, 0);
    if v->'last' is distinct from jsonb_build_object('session', v_ses, 'points', 20 * r.fall_points, 'home', null) or (v->>'points')::int <> 20 * r.fall_points
       or (select dealt from public.hr_world_boss_windows where window_start = v_start) <> 20 * r.fall_points then
      raise exception 'CHECK (b): two settles of ten falls read %, %', v->'last', v->>'points'; end if;
    -- (c) his event closes: the tick sends it home and says when, and a second tick leaves that as it was
    update public.hr_live_events set first_at = now() + interval '20 days' where event_id = r.event_id;
    perform public.hr_world_boss_tick();
    select home_at into v_home from public.hr_world_boss_hunts where user_id = c_a;
    if v_home is null or (public.hr_world_boss_view(c_a, 0)->'last'->>'points')::int <> 20 * r.fall_points then raise exception 'CHECK (c): the hunt he left does not say so'; end if;
    update public.hr_world_boss_hunts set home_at = v_home - interval '1 minute' where user_id = c_a;
    perform public.hr_world_boss_tick();
    if (select home_at from public.hr_world_boss_hunts where user_id = c_a) <> v_home - interval '1 minute' then raise exception 'CHECK (c): a second tick moved when it was sent home'; end if;
    raise exception using errcode = 'HR924', message = '1796 §4 complete - rolling back';
  exception when sqlstate 'HR924' then null;
  end;
  if exists (select 1 from public.player_state where user_id = c_a) or exists (select 1 from public.hr_world_boss_hunts where user_id = c_a) then raise exception 'CHECK: LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
