-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1562-world-boss.sql — MOSSBACK, THE FIRST WORLD BOSS: ONE POOL THE WHOLE SERVER EMPTIES, FROM EACH PARTY'S OWN ROOM
--   (claude/project-thread-ss455g, 2026-12-22; owner approved 2026-11-22; docs/design/overhaul/review/06-designer-rulings-w1.md section 2,
--   its numbers restated on Danger and Risk: src/data/world-boss.js).
--
-- STATUS: supabase/migration-notes/1562-world-boss.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1557 (his items), 1558 (his room), 1559 (its mode), 1560 (its Danger row and kill_xp_pm) and 1561 (the cloaks' item Levels).
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: before or after this file; an old engine cannot be handed the room (no door opens it while the switch is off).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- THE DOOR (hr_world_boss_enter): the one verb that opens the Mill Pond, for a hero alone or a whole party in town, every hero Level 13 or
--   over, while his window and the switch event_world_boss are open. The hunt is an ordinary one from then on: Risk, Danger, stamina, supplies,
--   a death, a leave and a closed browser are every hunt's own.
-- THE POINTS (hr_world_boss_credit, from hr_hunt_apply_instance): each settle of his room turns the falls it journalled into points on the
--   ACCOUNT's own row: a fall's worth at the step the window opened at (hr_world_boss_points, the twin of tools/balance-program/world-boss-points.mjs), split over
--   the heroes in the room. No settle writes a shared row.
-- THE POOL (hr_world_boss_windows): one row a window, sized when he stands: the larger of 12 party hours and 3 an account active that week,
--   moved by at most a quarter from how long the last one took (aimed at hour 48). A minute's tick adds the accounts' rows up, marks the fall
--   once (the Great Hearth's boss mark and one System line, only when the switch is open to everyone) and sends everyone home at the end.
-- THE MARKS (hr_world_boss_claim): 2, 6 and 12 party hours of the account's own points, once each in a window, before or after he falls, until
--   the next window opens: the Mossback's Mark (+5% damage for the account's heroes, 7 days, 7 more at the third mark) and his Claw the first
--   time; one Mossback Cloak into Storage.
-- A REHEARSAL: while the switch is open to testers or named accounts only, the room is open to them every day, his calendar window's days too,
--   one pool a UTC day of one party hour. It counts points and falls, and pays no mark, no System line and no fire mark. It is how he is played before
--   the switch opens to everyone.
--
-- ── CONTRACT ─────────────────────────────────────────────────────────────────
-- hr_world_boss_enter(p_slot, p_idem) → hr_state_of + { ok, entered, party }. Refusals: not_signed_in, bad_slot, bad_idem, rate_limited,
--   world_boss_closed, no_character, party_hunting, not_leader, not_ready (seats), world_boss_level { need, have },
--   world_boss_party_level { who, need, have }, and every refusal a hunt's own start gives.
-- hr_world_boss_claim(p_slot, p_idem) → hr_state_of + { ok, paid: { marks, items, buff_until } }. Refusals: not_signed_in, bad_slot, bad_idem,
--   rate_limited, world_boss_closed, no_character, nothing_to_claim, storage_full (nothing moves).
-- The section `world_boss` (hr_world_boss_view): null while the switch is off for the account.
--
-- ── CONCURRENCY / IDEMPOTENCY ───────────────────────────────────────────────
-- The door: the key read, the party row, the hero's own door key, the key read again, then every lock a hunt's start takes; one receipt.
-- The credit runs inside the settle's transaction under its instance, character and purse locks (the purse is one an account, so two parties
--   of one account queue there before they reach its points row), rows in user order. A replayed settle never reaches it.
-- The claim: the key, the account's Storage lock (every Storage writer's), the key again, then its points row for update.
-- The tick takes a transaction try-lock: two never run at once. The window row is opened by whoever comes first (on conflict do nothing).
-- A second apply is byte-identical: create if not exists, rows upserted, bodies restated or spliced once (their marker).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- +2 client verbs. Neither takes a number: a slot and a key. Points come from the kills the settle itself bounded and journalled, held here to
--   one fall a respawn, at a step the server proved, so a client value cannot reach the pool or another account. The marks are the account's
--   own, so a second account adds a pool share and its own rewards, never the first one's. The cloak is untradeable by nothing here: it is an
--   item, and its worth is on the Security list (S-173 to S-176).
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- A settle off his room: one text comparison, no statement. In it: one points upsert an account, four reads. The tick with the switch off: one
--   read. With it on: the open sessions of one hunt (hunt_sessions_open_hunt), a sum over the window's accounts. Rows: one an account a window.
--
-- REVERSIBLE: hr_cron_drop('hr-world-boss'), re-apply the five spliced bodies from the files before this one, drop the functions, the section
--   row and the tables. A claimed item stays its account's.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if not exists (select 1 from public.hr_items where item_id = 'mossbacks_claw') then raise exception 'PRECONDITION: 1557 first (his items)'; end if;
  if not exists (select 1 from public.hr_hunt_grounds where hunt_id = 'mill_pond') then raise exception 'PRECONDITION: 1558 first (his room)'; end if;
  if not exists (select 1 from public.hr_ground_session_modes where hunt_id = 'mill_pond' and mode_id = 'world_boss') then raise exception 'PRECONDITION: 1559 first (its mode)'; end if;
  if not exists (select 1 from public.hr_danger_grounds where hunt_id = 'mill_pond' and kill_xp_pm > 1000) then raise exception 'PRECONDITION: 1560 first (its Danger row)'; end if;
  if not exists (select 1 from public.hr_item_levels where item_id = 'mossback_cloak_defense_3') then raise exception 'PRECONDITION: 1561 first (the cloaks'' item Levels)'; end if;
  if not exists (select 1 from public.hr_live_events where event_id = 'mossback') or not exists (select 1 from public.hr_feature_switches where switch_id = 'event_world_boss')
     or to_regprocedure('public.hr_hearth_fire_boss_mark(timestamp with time zone,text)') is null then
    raise exception 'PRECONDITION: 1042 and 1043 first (his event, its switch and the fire''s mark)'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
-- THE RULE, one row: src/data/world-boss.js (WORLD_BOSS, WORLD_BOSS_MARKS) and danger.js EVENT_GROUNDS, held equal by tests/world-boss-db.mjs.
create table if not exists public.hr_world_boss_rule (
  id               boolean primary key default true check (id),
  event_id         text not null,
  switch_id        text not null,
  hunt_id          text not null,
  mode_id          text not null,
  monster_id       text not null,
  min_level        int  not null check (min_level between 1 and 1000),
  fall_points      int  not null check (fall_points between 1 and 10000),
  hour_points      int  not null check (hour_points between 1 and 1000000),
  ref_step         int  not null check (ref_step >= 0),
  ref_level        int  not null check (ref_level >= 1),
  level_steps      int  not null check (level_steps >= 0),
  pool_floor_hours int  not null check (pool_floor_hours >= 1),
  pool_hours_each  int  not null check (pool_hours_each >= 1),
  aim_hour         int  not null check (aim_hour >= 1),
  resize_max_pm    int  not null check (resize_max_pm between 0 and 999),
  rehearsal_hours  int  not null check (rehearsal_hours >= 1),
  trophy_item      text not null
);
create table if not exists public.hr_world_boss_marks (
  mark      int primary key check (mark between 1 and 9),
  hours     int not null unique check (hours >= 1),
  buff_days int not null default 0 check (buff_days between 0 and 28),
  trophy    boolean not null default false,
  cloak     boolean not null default false
);
create table if not exists public.hr_world_boss_cloaks (
  role      text not null,
  min_level int  not null check (min_level >= 1),
  item_id   text not null,
  primary key (role, min_level)
);
-- ONE WINDOW, ONE POOL. points are whole; an account's own are kept in thousandths (four heroes split a fall).
create table if not exists public.hr_world_boss_windows (
  window_start timestamptz primary key,
  ends         timestamptz not null check (ends > window_start),
  rehearsal    boolean not null,
  everyone     boolean not null,
  size         bigint  not null check (size >= 1),
  scale_pm     int     not null check (scale_pm between 250 and 4000),
  actives      int     not null check (actives >= 0),
  dealt        bigint  not null default 0 check (dealt >= 0),
  fell_at      timestamptz,
  opened_at    timestamptz not null default now()
);
create table if not exists public.hr_world_boss_accounts (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  buff_until timestamptz,
  buff_from  timestamptz not null default now(),   -- when the running mark began: a hunt entered before it plays without it
  trophy_at  timestamptz
);
create table if not exists public.hr_world_boss_shares (
  window_start timestamptz not null references public.hr_world_boss_windows (window_start) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  milli        bigint not null default 0 check (milli >= 0),
  hero_falls   bigint not null default 0 check (hero_falls >= 0),
  claimed      int[]  not null default '{}',
  first_at     timestamptz not null default now(),
  last_at      timestamptz not null default now(),
  primary key (window_start, user_id)
);
create index if not exists hr_world_boss_shares_user on public.hr_world_boss_shares (user_id, window_start);
do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_world_boss_rule', 'hr_world_boss_marks', 'hr_world_boss_cloaks', 'hr_world_boss_windows', 'hr_world_boss_accounts', 'hr_world_boss_shares'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;
comment on table public.hr_world_boss_rule is '1562-world-boss.sql: the world boss''s numbers (src/data/world-boss.js, danger.js EVENT_GROUNDS). One row. Names no player.';
comment on table public.hr_world_boss_marks is '1562-world-boss.sql: the marks (src/data/world-boss.js WORLD_BOSS_MARKS), in party hours of the account''s own points. Names no player.';
comment on table public.hr_world_boss_cloaks is '1562-world-boss.sql: the Mossback Cloak a role is paid from each Level (src/data/world-boss.js WORLD_BOSS_CLOAKS). Names no player.';
comment on table public.hr_world_boss_windows is '1562-world-boss.sql: one window of the world boss and its health pool. The world''s; names no player.';
comment on table public.hr_world_boss_accounts is '1562-world-boss.sql: an account''s Mossback''s Mark (until when) and when it took his Claw. Wiped with the account''s heroes.';
comment on table public.hr_world_boss_shares is '1562-world-boss.sql: what one account put in to one window (thousandths of a point) and the marks it has taken. Wiped with the account''s heroes.';

insert into public.hr_world_boss_rule (id, event_id, switch_id, hunt_id, mode_id, monster_id, min_level, fall_points, hour_points, ref_step, ref_level, level_steps,
    pool_floor_hours, pool_hours_each, aim_hour, resize_max_pm, rehearsal_hours, trophy_item) values
  (true, 'mossback', 'event_world_boss', 'mill_pond', 'world_boss', 'mossback', 13, 27, 1000, 160, 41, 1, 12, 3, 48, 250, 1, 'mossbacks_claw')
  on conflict (id) do update set event_id = excluded.event_id, switch_id = excluded.switch_id, hunt_id = excluded.hunt_id, mode_id = excluded.mode_id,
    monster_id = excluded.monster_id, min_level = excluded.min_level, fall_points = excluded.fall_points, hour_points = excluded.hour_points,
    ref_step = excluded.ref_step, ref_level = excluded.ref_level, level_steps = excluded.level_steps, pool_floor_hours = excluded.pool_floor_hours,
    pool_hours_each = excluded.pool_hours_each, aim_hour = excluded.aim_hour, resize_max_pm = excluded.resize_max_pm,
    rehearsal_hours = excluded.rehearsal_hours, trophy_item = excluded.trophy_item;
delete from public.hr_world_boss_marks;
insert into public.hr_world_boss_marks (mark, hours, buff_days, trophy, cloak) values (1, 2, 7, true, false), (2, 6, 0, false, true), (3, 12, 7, false, false);
delete from public.hr_world_boss_cloaks;
insert into public.hr_world_boss_cloaks (role, min_level, item_id)
  select r.role, l.min_level, 'mossback_cloak_' || r.cut || '_' || l.rung
    from (values ('tank', 'defense'), ('melee_dps', 'melee'), ('ranger', 'ranged'), ('mage', 'focus'), ('healer', 'focus')) r(role, cut)
   cross join (values (1, 12), (2, 22), (3, 30)) l(rung, min_level);

/* What an account's deletion and its data export do with them (1322-account-privacy.sql). */
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_world_boss_accounts', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_world_boss_shares', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE HELPERS (internal) ────────────────────────────────────────────────
/* HIS WINDOW FOR ONE ACCOUNT AT ONE INSTANT, or no row: the calendar's while the switch is open to it; and, while the switch is open to some
   accounts and not to everyone, a rehearsal's (the UTC day, cut at the calendar window it would run into). */
create or replace function public.hr_world_boss_window(p_user uuid, p_at timestamptz)
returns table (starts timestamptz, ends timestamptz, rehearsal boolean)
language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_world_boss_rule%rowtype; w record; v_day timestamptz;
begin
  -- WORLD-BOSS (1562-world-boss.sql)
  select * into r from public.hr_world_boss_rule x where x.id;
  if not found or p_at is null or not public.hr_feature_on(r.switch_id, p_user) then return; end if;
  if exists (select 1 from public.hr_feature_switches f where f.switch_id = r.switch_id and f.scope = 'everyone') then
    select x.starts, x.ends into w from public.hr_live_event_windows(r.event_id, p_at, p_at + interval '1 millisecond') x order by x.starts desc limit 1;
    if found and w.starts <= p_at then starts := w.starts; ends := w.ends; rehearsal := false; return next; end if;
    return;
  end if;
  -- any narrower scope is a rehearsal whatever the calendar says, so no named account is paid by an event the others cannot join
  v_day := date_trunc('day', p_at at time zone 'UTC') at time zone 'UTC';
  starts := v_day; rehearsal := true;
  ends := v_day + interval '1 day';
  return next;
end $fn$;

/* The step a party whose highest Level is p_level is measured from, and the points one fall at p_step is worth to it: tools/balance-program/world-boss-points.mjs. */
create or replace function public.hr_world_boss_called(p_level int)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select r.ref_step + r.level_steps * (greatest(1, coalesce(p_level, 1)) - r.ref_level) from public.hr_world_boss_rule r where r.id
$fn$;
create or replace function public.hr_world_boss_points(p_step int, p_level int)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select greatest(1, round(r.fall_points * power(1 + d.pay_step_xp_ppm / 1000000.0, least(d.gap_max, p_step - public.hr_world_boss_called(p_level)))))::int
    from public.hr_world_boss_rule r cross join public.hr_danger_rules d where r.id and d.id
$fn$;

/* THE POOL ROW, opened once by whoever comes first (the door or the tick). */
create or replace function public.hr_world_boss_open(p_starts timestamptz, p_ends timestamptz, p_rehearsal boolean)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_world_boss_rule%rowtype; l public.hr_world_boss_windows%rowtype; v_every boolean; v_act int; v_scale int := 1000; v_took numeric;
begin
  -- WORLD-BOSS (1562-world-boss.sql)
  if exists (select 1 from public.hr_world_boss_windows w where w.window_start = p_starts) then return; end if;
  select * into r from public.hr_world_boss_rule x where x.id;
  v_every := exists (select 1 from public.hr_feature_switches f where f.switch_id = r.switch_id and f.scope = 'everyone');
  v_act := public.hr_weekly_actives_count();
  -- how long the last window everyone could join took, against the hour aimed at; one nobody fought in moves nothing
  select * into l from public.hr_world_boss_windows w where w.window_start < p_starts and w.everyone and not w.rehearsal order by w.window_start desc limit 1;
  if found then
    v_took := case when l.fell_at is not null then greatest(1, extract(epoch from (l.fell_at - l.window_start)) / 3600)
                   when l.dealt > 0 then extract(epoch from (l.ends - l.window_start)) / 3600 * l.size / l.dealt end;
    v_scale := case when v_took is null then l.scale_pm
                    else greatest(250, least(4000, round(l.scale_pm * greatest(1 - r.resize_max_pm / 1000.0, least(1 + r.resize_max_pm / 1000.0, r.aim_hour / v_took)))))::int end;
  end if;
  insert into public.hr_world_boss_windows (window_start, ends, rehearsal, everyone, size, scale_pm, actives)
    values (p_starts, p_ends, p_rehearsal, v_every and not p_rehearsal,
            case when p_rehearsal then r.rehearsal_hours::bigint * r.hour_points
                 else ceil(greatest(r.pool_floor_hours, r.pool_hours_each::numeric * v_act * v_scale / 1000) * r.hour_points)::bigint end, v_scale, v_act)
    on conflict (window_start) do nothing;
end $fn$;

/* ONE SETTLE'S POINTS, called by hr_hunt_apply_instance for his room only, after every member landed (their kills are bounded and journalled).
   The step is the one the settle opened at: the stored world's, else the one the hunt started at. */
create or replace function public.hr_world_boss_credit(p_world text, p_start_step int, p_from timestamptz, p_to timestamptz, p_members jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_world_boss_rule%rowtype; w record; v_m record; v_step int; v_lv int; v_n int; v_max bigint; v_fall int;
begin
  -- WORLD-BOSS (1562-world-boss.sql)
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
    insert into public.hr_world_boss_shares as s (window_start, user_id, milli, hero_falls) values (w.starts, v_m.u, v_fall::bigint * 1000 * v_m.falls / v_n, v_m.falls)
      on conflict (window_start, user_id) do update set milli = s.milli + excluded.milli, hero_falls = s.hero_falls + excluded.hero_falls, last_at = now();
  end loop;
end $fn$;

/* THE MINUTE'S TICK: everyone whose window is over goes home, the window that is open has its row, the pools add up, and a fall is marked once. */
create or replace function public.hr_world_boss_tick()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_sub text := current_setting('request.jwt.claim.sub', true); v_claims text := current_setting('request.jwt.claims', true);
  r public.hr_world_boss_rule%rowtype; w record; s record; v_scope text; v_home int := 0; v_fell int := 0; v_sum bigint;
begin
  -- WORLD-BOSS (1562-world-boss.sql)
  if not pg_try_advisory_xact_lock(hashtext('hr_world_boss_tick')) then return jsonb_build_object('ok', false, 'busy', true); end if;
  select * into r from public.hr_world_boss_rule x where x.id;
  select f.scope into v_scope from public.hr_feature_switches f where f.switch_id = r.switch_id;
  -- (1) HOME: a hunt in his room whose account has no window now (it ended, or the switch closed) leaves as a pressed Leave does
  for s in select h.user_id, h.slot from public.hunt_sessions h
            where h.hunt_id = r.hunt_id and h.ended_at is null and h.leave_at is null and h.change_at is null
              and not exists (select 1 from public.hr_world_boss_window(h.user_id, now()))
            order by h.user_id, h.slot limit 500 loop
    perform public.hr_hunt_leave_pending(s.user_id, s.slot);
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

/* THE WINDOW AN ACCOUNT'S MARKS ARE CLAIMED IN: his latest calendar window that has opened (a rehearsal's never), until the next one opens. */
create or replace function public.hr_world_boss_claim_window()
returns timestamptz language sql stable security definer set search_path = public, pg_catalog as $fn$
  select max(w.window_start) from public.hr_world_boss_windows w where w.window_start <= now() and not w.rehearsal
$fn$;

/* THE CLOAK MARK 2 PAYS: for the hero whose cape is furthest under the Mossback Cloak its Level and role would get (a tie: the tank first, then
   the other roles in hr_role_rank's order, then the slot). Null with no hero at the first cloak's Level. */
create or replace function public.hr_world_boss_cloak_for(p_user uuid)
returns text language sql stable security definer set search_path = public, pg_catalog as $fn$
  select c.item_id
    from (select ps.slot, public.hr_level_of(p_user, ps.slot) as lv, coalesce(public.hr_hunt_role_of(p_user, ps.slot), 'melee_dps') as role,
                 (select l.item_level from public.player_equipment e join public.hr_item_levels l on l.item_id = e.item_id
                   where e.user_id = p_user and e.slot = ps.slot and e.equip_slot = 'cape') as worn
            from public.player_state ps where ps.user_id = p_user) h
   cross join lateral (select k.item_id, l.item_level from public.hr_world_boss_cloaks k join public.hr_item_levels l on l.item_id = k.item_id
                        where k.role = h.role and k.min_level <= h.lv order by k.min_level desc limit 1) c
   order by c.item_level - coalesce(h.worn, -1) desc, public.hr_role_rank(h.role), h.slot limit 1
$fn$;

-- ── §3 THE BODIES OTHER FILES OWN, each spliced once at one exact line, over the exact image this file was written against ──
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (b) WHERE HE OPENS: a margin under the step the party's highest Level calls for, or under the step it last held, whichever is higher
    ('public.hr_danger_freeze()', 'abae5bfc8ce86ede636eeed32e9ea186',
     $o$  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start, room_risk = null where id = new.instance_id;$o$,
     $n$  -- WORLD-BOSS (1562-world-boss.sql): his strength follows the party's Level, so a first hunt opens a margin under what that Level calls for.
  if v_i.session_mode = 'world_boss' then
    v_start := greatest(v_start, coalesce(v_floor, 0), coalesce((select public.hr_world_boss_called(max(public.hr_level_of(s.user_id, s.slot)))
                 from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
                       union select new.user_id, new.slot) s), 0) - coalesce(v_margin, 0));
  end if;
  update public.hunt_instances set risk = v_risk, danger = v_start, danger_top = v_start, room_risk = null where id = new.instance_id;$n$),
    -- (c) WHAT ONE KILL MAY PAY: his room is split over fewer kills an hour than the scale's (hr_danger_grounds.kill_xp_pm, 1000 everywhere else)
    ('public.hr_danger_bound(uuid,uuid,integer,bigint)', '3129b343724046c0d88aa31db8c94923',
     $o$    'coin_pm', v_g.coin_pm_max, 'level_xp_max', v_xp);$o$,
     $n$    'coin_pm', v_g.coin_pm_max, 'level_xp_max', ceil(v_xp * v_g.kill_xp_pm / 1000.0)::bigint);  -- WORLD-BOSS (1562-world-boss.sql): kill_xp_pm$n$),
    -- (d) THE MOSSBACK'S MARK on the perk stack, in the companion's own read (no statement more); the key is there only while it runs
    ('public.hr_perks_of(uuid,integer)', '1f77d7ea9f62aa565eda7f95f03df860',
     $o$  select ps.companion_equipped into v_comp_id
    from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;$o$,
     $n$  -- WORLD-BOSS (1562-world-boss.sql): and whether the account's Mossback's Mark runs (src/core/perks.js worldBossBuff prices it).
  -- A mark claimed mid-hunt waits for the hero's next Enter (lever horizon, tests/lever-horizon-sweep.mjs): a hunt plays the mark it entered with.
  select ps.companion_equipped, exists (select 1 from public.hr_world_boss_accounts b where b.user_id = p_user and b.buff_until > now()
           and b.buff_from <= coalesce((select h.entered_at from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null), now()))
    into v_comp_id, v_boss
    from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;$n$),
    -- (e) THE POINTS, after every member landed, in the settle's own transaction
    ('public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', 'a5ba48d9213bcf925d6bc90d54842ae8',
     $o$    -- (4d) STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE SETTLE'S RESTOCK,$o$,
     $n$    -- WORLD-BOSS (1562-world-boss.sql): his room's falls become the accounts' points. Every other hunt: a comparison, no statement.
    if v_i.session_mode = 'world_boss' then
      v_cur := null;
      perform public.hr_world_boss_credit(v_i.world, v_i.danger, v_i.settled_to, v_to, p_members);
    end if;
    -- (4d) STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE SETTLE'S RESTOCK,$n$)) t(fn, pre, was, now) loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    continue when strpos(v_def, 'WORLD-BOSS (1562-world-boss.sql)') > 0;
    if md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g')) is distinct from v_r.pre then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', v_r.fn, v_r.pre,
        md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g')); end if;
    v_n := (length(v_def) - length(replace(v_def, v_r.was, ''))) / length(v_r.was);
    if v_n <> 1 then raise exception 'SPLICE: % holds its anchor % times', v_r.fn, v_n; end if;
    v_def := replace(v_def, v_r.was, v_r.now);
    if v_r.fn like 'public.hr_perks_of%' then
      v_def := replace(replace(v_def, E'\n  v_comp_xp bigint;\n', E'\n  v_comp_xp bigint;\n  v_boss boolean;\n'),
                       E'      ''companions'', ''derived:player_state.companion_equipped'')\n  );', E'      ''companions'', ''derived:player_state.companion_equipped'')\n  ) || case when v_boss then jsonb_build_object(''worldBossBuff'', true) else ''{}''::jsonb end;');
      if strpos(v_def, 'v_boss boolean') = 0 or strpos(v_def, '''worldBossBuff'', true') = 0 then raise exception 'SPLICE: hr_perks_of did not take the mark'; end if;
    end if;
    execute v_def;
  end loop;
end $mig$;

-- (a) THE ONE DOOR, RESTATED WHOLE (tests/patch-chain-guard.mjs PATCH-1: its chain was 2 deep since 2027-04-24-tower-climb.sql): the
-- ordinary door refuses his room; the event's own door names it for its transaction (hr.world_boss).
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
                where g.hunt_id = p_hunt and g.ends_at_level is not null and public.hr_level_of(p_user, p_slot) >= g.ends_at_level) then
      return jsonb_build_object('ok', false, 'error', 'outgrown', 'hunt', p_hunt,
                                'level', (select g.ends_at_level from public.hr_hunt_grounds g where g.hunt_id = p_hunt));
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

-- ── §4 THE TWO VERBS AND THE SECTION ─────────────────────────────────────────
create or replace function public.hr_world_boss_enter(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'world_boss_enter';
  v_uid uuid := auth.uid(); r public.hr_world_boss_rule%rowtype; w record; v_r jsonb; v_no jsonb; v_out jsonb; v_party uuid; v_who text; v_lv int;
begin
  -- WORLD-BOSS (1562-world-boss.sql §4): THE DOOR. Contract and refusals: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true)
                else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into r from public.hr_world_boss_rule x where x.id;
  select x.* into w from public.hr_world_boss_window(v_uid, now()) x;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'world_boss_closed')); end if;
  -- THE LOCKS: the party row (every party verb's first), then this hero's own key to the door, which only this verb takes; then the key again.
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties p where p.id = v_party for update; end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:world_boss:' || v_uid::text || ':' || p_slot::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true)
                else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not exists (select 1 from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  perform public.hr_world_boss_open(w.starts, w.ends, w.rehearsal);
  -- EVERY SEAT OR NONE: anything refused past here takes every session the start opened back out.
  begin
    perform set_config('hr.world_boss', r.hunt_id, true);
    if v_party is null then
      v_r := public.hr_hunt_enter_for(v_uid, p_slot, r.hunt_id, public.hr_hunt_saved_bag(v_uid, p_slot), public.hr_hunt_active_set(v_uid, p_slot),
                                      (select s.hours_limit from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot order by s.entered_at desc, s.id limit 1));
      if coalesce(v_r->>'ok', 'false') = 'true' then v_r := jsonb_build_object('ok', true, 'entered', 1); end if;
    elsif exists (select 1 from public.hunt_party_members m join public.hunt_sessions h on h.user_id = m.user_id and h.slot = m.slot
                   where m.party_id = v_party and h.ended_at is null) then
      v_r := jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', r.hunt_id);
    else
      v_r := public.hr_hunt_party_start(p_slot, r.hunt_id, md5(c_verb || ':party:' || p_idem::text)::uuid);
    end if;
    perform set_config('hr.world_boss', '', true);
    if coalesce(v_r->>'ok', 'false') <> 'true' then v_no := v_r; raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    if jsonb_typeof(v_r->'left') = 'array' and jsonb_array_length(v_r->'left') > 0 then
      v_no := jsonb_build_object('ok', false, 'error', 'not_ready', 'seats', v_r->'left'); raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    -- THE LEVEL, read under the locks the start took: the hero first, then every other seat in seat order
    v_lv := public.hr_level_of(v_uid, p_slot);
    if v_lv < r.min_level then
      v_no := jsonb_build_object('ok', false, 'error', 'world_boss_level', 'need', r.min_level, 'have', v_lv); raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    select public.hr_character_name(m.user_id, m.slot), l.lv into v_who, v_lv
      from public.hunt_party_members m cross join lateral (select public.hr_level_of(m.user_id, m.slot) as lv) l
     where m.party_id = v_party and l.lv < r.min_level order by m.seat limit 1;
    if found then
      v_no := jsonb_build_object('ok', false, 'error', 'world_boss_party_level', 'who', v_who, 'need', r.min_level, 'have', v_lv); raise exception using errcode = 'HR879', message = 'world_boss_refused'; end if;
    v_out := jsonb_build_object('ok', true, 'entered', v_r->'entered', 'party', v_party);
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, c_verb, v_out, now()) on conflict (user_id, intent_id) do nothing;
  exception when sqlstate 'HR879' then
    perform set_config('hr.world_boss', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_no);
  end;
  return public.hr_state_of(v_uid, p_slot) || v_out;
end $fn$;

create or replace function public.hr_world_boss_claim(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'world_boss_claim';
  v_uid uuid := auth.uid(); r public.hr_world_boss_rule%rowtype; v_r jsonb; v_out jsonb; v_w timestamptz; h public.hr_world_boss_shares%rowtype;
  a public.hr_world_boss_accounts%rowtype; v_due int[]; v_days int; v_items text[] := '{}'; v_i text; v_until timestamptz;
begin
  -- WORLD-BOSS (1562-world-boss.sql §4): THE MARKS, every one earned and not yet taken, in one press. Contract and refusals: this file's header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true)
                else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into r from public.hr_world_boss_rule x where x.id;
  if not public.hr_feature_on(r.switch_id, v_uid) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'world_boss_closed')); end if;
  -- THE ACCOUNT'S STORAGE LOCK, one an account, so two presses under two keys queue here too; then the key again
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true)
                else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  if not exists (select 1 from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_w := public.hr_world_boss_claim_window();
  select * into h from public.hr_world_boss_shares s where s.window_start = v_w and s.user_id = v_uid for update;
  select array_agg(m.mark order by m.mark), coalesce(sum(m.buff_days), 0) into v_due, v_days from public.hr_world_boss_marks m
   where h.user_id is not null and h.milli >= m.hours::bigint * r.hour_points * 1000 and m.mark <> all (h.claimed);
  if v_due is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'nothing_to_claim')); end if;
  insert into public.hr_world_boss_accounts (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into a from public.hr_world_boss_accounts x where x.user_id = v_uid for update;
  if a.trophy_at is null and exists (select 1 from public.hr_world_boss_marks m where m.mark = any (v_due) and m.trophy) then v_items := v_items || r.trophy_item; end if;
  if exists (select 1 from public.hr_world_boss_marks m where m.mark = any (v_due) and m.cloak) then
    v_i := public.hr_world_boss_cloak_for(v_uid);
    if v_i is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'world_boss_level', 'need', r.min_level)); end if;
    v_items := v_items || v_i;
  end if;
  -- ALL OR NOTHING: a piece Storage has no room for takes every mark of this press back
  begin
    foreach v_i in array v_items loop
      if not public.hr_storage_room_fits(v_uid, v_i) then raise exception using errcode = 'HR879', message = 'storage_full'; end if;
      insert into public.account_bank as b (user_id, item_id, qty) values (v_uid, v_i, 1)
        on conflict (user_id, item_id) do update set qty = b.qty + 1, updated_at = now();
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
        values (v_uid, p_slot, 'shop', c_verb, v_i, 1, 0, 0, 0, 1, 0, jsonb_build_object('reason', c_verb, 'to', 'storage', 'window', v_w, 'marks', to_jsonb(v_due), 'milli', h.milli));
    end loop;
    if v_days > 0 then
      v_until := greatest(now(), coalesce(a.buff_until, now())) + make_interval(days => v_days);
      insert into public.player_ledger (user_id, slot, kind, intent, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
        values (v_uid, p_slot, 'shop', c_verb, 0, 0, 0, 0, 0, 0, jsonb_build_object('reason', 'world_boss_mark', 'window', v_w, 'marks', to_jsonb(v_due), 'days', v_days, 'until', v_until, 'milli', h.milli));
    end if;
    update public.hr_world_boss_accounts x set buff_until = coalesce(v_until, x.buff_until),
           buff_from = case when v_until is not null and (x.buff_until is null or x.buff_until <= now()) then now() else x.buff_from end,
           trophy_at = case when r.trophy_item = any (v_items) then now() else x.trophy_at end where x.user_id = v_uid;
    update public.hr_world_boss_shares s set claimed = s.claimed || v_due where s.window_start = v_w and s.user_id = v_uid;
    v_out := jsonb_build_object('ok', true, 'paid', jsonb_build_object('marks', to_jsonb(v_due), 'items', to_jsonb(v_items), 'buff_until', v_until));
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, c_verb, v_out, now()) on conflict (user_id, intent_id) do nothing;
  exception when sqlstate 'HR879' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full'));
  end;
  return public.hr_state_of(v_uid, p_slot) || v_out;
end $fn$;

create or replace function public.hr_world_boss_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_world_boss_rule%rowtype; w record; p public.hr_world_boss_windows%rowtype; h public.hr_world_boss_shares%rowtype; c public.hr_world_boss_shares%rowtype; v_marks jsonb;
begin
  -- WORLD-BOSS (1562-world-boss.sql): null while the switch is off for the account. `points` and `marks` are the live window's, or, with none live,
  -- the window whose marks can still be taken.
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
    'buff_until', (select x.buff_until from public.hr_world_boss_accounts x where x.user_id = p_user and x.buff_until > now()));
end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('world_boss', 'hr_world_boss_view', '1562-world-boss.sql: Mossback at the Mill Pond: his window, the pool, the account''s points and marks, the Mossback''s Mark; null while event_world_boss is off')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §5 THE CRON ROW AND THE GRANTS ───────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'world-boss §5: pg_cron absent here; hr-world-boss is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-world-boss', '* * * * *', 'select public.hr_world_boss_tick()');
end $mig$;
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_world_boss_window(uuid,timestamp with time zone)', 'public.hr_world_boss_called(integer)', 'public.hr_world_boss_points(integer,integer)',
      'public.hr_world_boss_open(timestamp with time zone,timestamp with time zone,boolean)', 'public.hr_world_boss_credit(text,integer,timestamp with time zone,timestamp with time zone,jsonb)',
      'public.hr_world_boss_tick()', 'public.hr_world_boss_claim_window()', 'public.hr_world_boss_cloak_for(uuid)', 'public.hr_world_boss_view(uuid,integer)',
      'public.hr_world_boss_enter(integer,uuid)', 'public.hr_world_boss_claim(integer,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
grant execute on function public.hr_world_boss_enter(int, uuid) to authenticated;
grant execute on function public.hr_world_boss_claim(int, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_world_boss_enter', 'hr_world_boss_claim');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_world_boss_enter', 'p_slot integer, p_idem uuid', 'authenticated',
   'added 1562-world-boss.sql: opens the world boss''s room for the caller''s hero or its whole party in town, in his window and behind event_world_boss; no value moves'),
  ('hr_world_boss_claim', 'p_slot integer, p_idem uuid', 'authenticated',
   'added 1562-world-boss.sql: pays the marks the caller''s own account earned in his latest window, once each: the damage mark, his Claw once, one cloak to Storage; journalled');

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) no client role reaches a table or an internal function; both verbs are the signed-in player's; the section and the cron row stand
-- (b) the catalogue: every cloak and the Claw are items, a role has three rungs, the points of a fall at the called step are the rule's
-- (c) THE SWITCH OFF: no window, no section, the door and the claim refuse, a credit writes nothing, and the ordinary door refuses his room
-- (d) THE DOOR in his window: a Level 1 hero is refused and no session is left; at the Level it opens on his mode, a margin under its called step
-- (e) THE POOL: two accounts' settles add up to it, a kill over the respawn is refused, it falls once with one fire mark and one line, and a
--     second tick moves nothing
-- (f) THE MARKS: paid once (the damage mark, the Claw, one cloak), a second press finds nothing, the same key answers the same, and a full
--     Storage takes nothing; hr_perks_of carries the mark while it runs
-- (g) A REHEARSAL (named accounts only) counts a pool of its own and pays no mark
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-000001562001'; c_b constant uuid := '000000c0-0000-4000-a000-000001562002';
  r public.hr_world_boss_rule%rowtype; v jsonb; v_t text; v_s text; v_start timestamptz; v_key uuid := gen_random_uuid(); v_i int; v_n bigint; v_cap int; v_step int; v_i2 public.hunt_instances%rowtype;
begin
  -- (a)
  foreach v_t in array array['hr_world_boss_rule', 'hr_world_boss_marks', 'hr_world_boss_cloaks', 'hr_world_boss_windows', 'hr_world_boss_accounts', 'hr_world_boss_shares'] loop
    foreach v_s in array array['anon', 'authenticated', 'service_role'] loop
      if has_table_privilege(v_s, ('public.' || v_t)::regclass, 'select,insert,update,delete') then raise exception 'world-boss §6(a): % reaches %', v_s, v_t; end if;
    end loop;
  end loop;
  foreach v_t in array array['public.hr_world_boss_window(uuid,timestamp with time zone)', 'public.hr_world_boss_open(timestamp with time zone,timestamp with time zone,boolean)',
      'public.hr_world_boss_credit(text,integer,timestamp with time zone,timestamp with time zone,jsonb)', 'public.hr_world_boss_tick()', 'public.hr_world_boss_view(uuid,integer)', 'public.hr_world_boss_cloak_for(uuid)'] loop
    foreach v_s in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_s, v_t::regprocedure, 'execute') then raise exception 'world-boss §6(a): % reaches %', v_s, v_t; end if;
    end loop;
  end loop;
  if has_function_privilege('anon', 'public.hr_world_boss_enter(integer,uuid)', 'execute') or has_function_privilege('anon', 'public.hr_world_boss_claim(integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_world_boss_enter(integer,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_world_boss_claim(integer,uuid)', 'execute') then
    raise exception 'world-boss §6(a): the two verbs are not the signed-in player''s alone'; end if;
  if (select fn from public.hr_state_sections where key = 'world_boss') is distinct from 'hr_world_boss_view' then raise exception 'world-boss §6(a): the section is not registered'; end if;
  if to_regclass('cron.job') is not null and not exists (select 1 from cron.job where jobname = 'hr-world-boss' and command = 'select public.hr_world_boss_tick()') then
    raise exception 'world-boss §6(a): the cron row is missing'; end if;
  -- (b)
  select * into r from public.hr_world_boss_rule where id;
  if exists (select 1 from public.hr_world_boss_cloaks c where not exists (select 1 from public.hr_items i where i.item_id = c.item_id) or not exists (select 1 from public.hr_item_levels l where l.item_id = c.item_id))
     or (select count(*) from public.hr_world_boss_cloaks) <> 15 or not exists (select 1 from public.hr_items where item_id = r.trophy_item) then
    raise exception 'world-boss §6(b): a cloak or the Claw is no item'; end if;
  if public.hr_world_boss_points(public.hr_world_boss_called(60), 60) <> r.fall_points or public.hr_world_boss_points(public.hr_world_boss_called(60) + 40, 60) <= r.fall_points then
    raise exception 'world-boss §6(b): the points of a fall do not follow the step'; end if;

  begin
    v_start := date_trunc('minute', now()) - interval '1 hour';
    update public.hr_live_events set first_at = v_start where event_id = r.event_id;
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = r.switch_id;
    for v_i in 0..1 loop
      insert into auth.users (id) values (case v_i when 0 then c_a else c_b end) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (case v_i when 0 then c_a else c_b end, 'world-boss §6 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', (case v_i when 0 then c_a else c_b end)::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'world-boss §6: hr_create_character refused: %', v; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    -- (c)
    v := jsonb_build_array(jsonb_build_object('user', c_a, 'slot', 0, 'delta', jsonb_build_object('journal', jsonb_build_object('meta', jsonb_build_object('kills', 1)))));
    perform public.hr_world_boss_credit(null, public.hr_world_boss_called(1), v_start + interval '1 minute', v_start + interval '2 minutes', v);
    if exists (select 1 from public.hr_world_boss_shares where user_id = c_a) or public.hr_world_boss_view(c_a, 0) is not null
       or public.hr_world_boss_enter(0, gen_random_uuid())->>'error' is distinct from 'world_boss_closed' or public.hr_world_boss_claim(0, gen_random_uuid())->>'error' is distinct from 'world_boss_closed' then
      raise exception 'world-boss §6(c): something is open with the switch off'; end if;
    if public.hr_hunt_admit(c_a, 0, r.hunt_id)->>'error' is distinct from 'world_boss_only' then raise exception 'world-boss §6(c): the ordinary door let a hero in to his room'; end if;
    -- (d)
    update public.hr_feature_switches set scope = 'everyone' where switch_id = r.switch_id;
    v := public.hr_world_boss_enter(0, gen_random_uuid());
    if v->>'error' is distinct from 'world_boss_level' or exists (select 1 from public.hunt_sessions where user_id = c_a and ended_at is null) then
      raise exception 'world-boss §6(d): a Level 1 hero was answered %, or left a session', v; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id in (c_a, c_b);
    v := public.hr_world_boss_enter(0, v_key);
    if coalesce(v->>'ok', '') <> 'true' or not (v ? 'world_boss') then raise exception 'world-boss §6(d): the door refused a Level 60 hero: %', v - 'state'; end if;
    select i.* into v_i2 from public.hunt_instances i join public.hunt_sessions h on h.instance_id = i.id where h.user_id = c_a and h.ended_at is null;
    v_step := public.hr_world_boss_called(60) - (select start_margin from public.hr_danger_rules where id);
    if v_i2.hunt_id is distinct from r.hunt_id or v_i2.session_mode is distinct from r.mode_id or v_i2.danger is distinct from v_step then
      raise exception 'world-boss §6(d): the hunt opened on % at step %, mode %, want step %', v_i2.hunt_id, v_i2.danger, v_i2.session_mode, v_step; end if;
    if not coalesce((public.hr_world_boss_enter(0, v_key)->>'replayed')::boolean, false) then raise exception 'world-boss §6(d): the same key opened twice'; end if;
    -- (e) the probe's pool: exactly what two accounts put in
    delete from public.hr_world_boss_windows where window_start <> v_start and window_start > v_start - interval '60 days';
    update public.hr_world_boss_windows set size = 2 * r.fall_points * 100 where window_start = v_start;
    for v_i in 0..1 loop
      v := jsonb_build_array(jsonb_build_object('user', case v_i when 0 then c_a else c_b end, 'slot', 0, 'delta', jsonb_build_object('journal', jsonb_build_object('meta', jsonb_build_object('kills', 100)))));
      perform public.hr_world_boss_credit(null, public.hr_world_boss_called(60), v_start, v_start + interval '30 minutes', v);
      perform public.hr_world_boss_tick();
      if (select fell_at is not null from public.hr_world_boss_windows where window_start = v_start) <> (v_i = 1) then raise exception 'world-boss §6(e): the pool fell % accounts in', v_i + 1; end if;
    end loop;
    begin
      perform public.hr_world_boss_credit(null, public.hr_world_boss_called(60), v_start, v_start + interval '1 minute', v);
      raise exception 'world-boss §6(e): 100 falls in a minute were credited';
    exception when sqlstate 'HR000' then null; end;
    perform public.hr_world_boss_tick();
    if (select count(*) from public.hr_hearth_fire_boss where window_start = v_start) <> 1
       or (select count(*) from public.chat_messages where from_name = 'Havora' and body like 'Havora drove Mossback off%' and created_at >= now()) <> 1
       or (select left_.n from (select (public.hr_world_boss_view(c_a, 0)->'pool'->>'left')::bigint n) left_) <> 0 then
      raise exception 'world-boss §6(e): the fall is not one mark and one line'; end if;
    -- (f)
    update public.hr_world_boss_shares set milli = 6000 * r.hour_points where window_start = v_start and user_id = c_a;
    select public.hr_storage_room_cap(c_a) into v_cap;
    insert into public.account_bank (user_id, item_id, qty) select c_a, i.item_id, 1 from public.hr_items i where i.item_id not like 'mossback%' order by i.item_id limit v_cap - 1;
    v := public.hr_world_boss_claim(0, gen_random_uuid());
    if v->>'error' is distinct from 'storage_full' or exists (select 1 from public.account_bank where user_id = c_a and item_id like 'mossback%')
       or exists (select 1 from public.hr_world_boss_shares where user_id = c_a and claimed <> '{}') or exists (select 1 from public.hr_world_boss_accounts where user_id = c_a and buff_until is not null) then
      raise exception 'world-boss §6(f): a full Storage answered %, or something moved', v->>'error'; end if;
    delete from public.account_bank where user_id = c_a;
    if (public.hr_world_boss_view(c_a, 0)->>'due')::int <> 2 then raise exception 'world-boss §6(f): the section reads % marks due, want 2', public.hr_world_boss_view(c_a, 0)->>'due'; end if;
    v_key := gen_random_uuid();
    v := public.hr_world_boss_claim(0, v_key);
    if coalesce(v->>'ok', '') <> 'true' or v->'paid'->'marks' <> '[1, 2]'::jsonb or jsonb_array_length(v->'paid'->'items') <> 2 then raise exception 'world-boss §6(f): two marks paid %', v->'paid'; end if;
    if not coalesce((public.hr_world_boss_claim(0, v_key)->>'replayed')::boolean, false) or public.hr_world_boss_claim(0, gen_random_uuid())->>'error' is distinct from 'nothing_to_claim'
       or (select sum(qty) from public.account_bank where user_id = c_a) <> 2 then raise exception 'world-boss §6(f): a mark was paid twice'; end if;
    select count(*) into v_n from public.player_ledger where user_id = c_a and intent = 'world_boss_claim';
    if v_n <> 3 then raise exception 'world-boss §6(f): % journal rows, want 3', v_n; end if;
    -- the mark claimed while c_a's hunt runs waits for its next Enter (lever horizon); a mark that began before the Enter plays
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is null;
    if public.hr_perks_of(c_a, 0) ? 'worldBossBuff' then raise exception 'world-boss §6(f): a mark claimed mid-hunt plays in that hunt'; end if;
    update public.hr_world_boss_accounts set buff_from = (select h.entered_at from public.hunt_sessions h where h.user_id = c_a and h.slot = 0 and h.ended_at is null) where user_id = c_a;
    if public.hr_perks_of(c_a, 0)->'worldBossBuff' is distinct from 'true'::jsonb or public.hr_perks_of(c_b, 0) ? 'worldBossBuff' then raise exception 'world-boss §6(f): the damage mark is not on the account that earned it alone'; end if;
    -- (g) a named account rehearses inside his calendar window as outside it
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_b] where switch_id = r.switch_id;
    if (select x.rehearsal from public.hr_world_boss_window(c_b, now()) x) is distinct from true then raise exception 'world-boss §6(g): a named account is in the event the others cannot join'; end if;
    update public.hr_live_events set first_at = now() + interval '20 days' where event_id = r.event_id;
    -- the probe's own pools and its fire mark go: at 01:00 UTC (v_start is midnight) the rehearsal's day starts where (e)'s window did
    delete from public.hr_world_boss_windows where window_start > v_start - interval '60 days';
    delete from public.hr_hearth_fire_boss where window_start > v_start - interval '60 days';
    v := jsonb_build_array(jsonb_build_object('user', c_b, 'slot', 0, 'delta', jsonb_build_object('journal', jsonb_build_object('meta', jsonb_build_object('kills', 150)))));
    perform public.hr_world_boss_credit(null, public.hr_world_boss_called(60), now(), now() + interval '1 hour', v);
    perform public.hr_world_boss_tick();
    v := public.hr_world_boss_view(c_b, 0);
    if not (v->>'rehearsal')::boolean or not (v->'pool'->>'fell')::boolean or (v->>'due')::int <> 0 or public.hr_world_boss_view(c_a, 0) is not null
       or exists (select 1 from public.hr_hearth_fire_boss where window_start = (v->>'starts')::timestamptz) then raise exception 'world-boss §6(g): a rehearsal reads %', v; end if;
    if (select leave_at from public.hunt_sessions where user_id = c_a and ended_at is null) is null then raise exception 'world-boss §6(g): a hero whose window closed was not sent home'; end if;
    raise exception using errcode = 'HR924', message = 'world-boss §6 complete - rolling back';
  exception when sqlstate 'HR924' then null;
  end;
  if exists (select 1 from public.player_state where user_id in (c_a, c_b)) or exists (select 1 from public.hr_world_boss_shares where user_id in (c_a, c_b))
     or (select scope from public.hr_feature_switches where switch_id = r.switch_id) is null then raise exception 'world-boss §6: LEAKED a probe row'; end if;
  raise notice 'world-boss: one door, points from bounded falls, one pool that falls once, marks paid once, a rehearsal pays nothing';
end $chk$;
