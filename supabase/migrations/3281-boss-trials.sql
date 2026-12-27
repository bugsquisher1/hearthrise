-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3281-boss-trials.sql — BOSS TRIALS: ONE HERO AGAINST A BOSS THAT KEEPS HITTING HARDER, AND THREE WEEKLY BOARDS
--
-- STATUS: supabase/migration-notes/3281-boss-trials.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): a ranked surface.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- A hero of the account fights the week's boss beside three built-in allies (src/data/trials.js, src/core/arena/trial.js). The engine plays five
-- fights and their mean is the score. Three boards: damage, absorbed, healing. Three tries a board a day, the best of the week stands. An
-- account has one row a board. Its Level group is its HIGHEST hero's, held from its first try of the week, so a veteran's second hero never meets
-- newcomers.
--   hr_trial_bosses   the bosses in their order and their two titles
--   hr_trial_tries    every try: its hero, its dice and its score. A try opened and never closed is played again, never lost
--   hr_trial_best     an account's best of the week on a board, with the read that fought it (for its replay: the owner's alone)
--   hr_trial_weeks    the weeks whose titles have been given
--   hr_trial_open     ENGINE: spends a try and answers the hero as the talent test reads it, with the dice
--   hr_trial_close    ENGINE: the try's score, once; the first title; the board as it stands now
--   hr_trial_saved    ENGINE: the caller's own best on a board, to play it again
--   hr_boss_trials    CLIENT: one board, read
--   hr_trial_turn     CRON, hourly: once a week is over, its first three a board and group hold the better title until the next week is over
--
-- ── SECURITY ─────────────────────────────────────────────────────────────────
-- No client number is read: the wire carries a slot, a board and a key. The week, the day, the group and the dice are this file's; the score is the
-- engine's, which alone may close a try (engine-only grant), once, and only inside the try's own week. A retry of a key answers its try. Nothing of
-- value moves: no gold, XP, item or power; two titles nobody can buy (hr_titles counts kills of a monster that does not exist).
-- WHAT OTHERS SEE: a hero's name, look, weapon and score. No account id, Level, gear or slot. A hidden hero (hr_lb_hidden) is on no board.
-- THE SWITCH boss_trials is off: every door answers feature_off.
-- REVERSIBLE: the switch off; then drop the functions, the cron row and the tables. hr_assert_grant_hygiene goes back to its base's body.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_talents_live_of(uuid,integer)') is null or to_regprocedure('public.hr_worn_imbues_of(uuid,integer)') is null
     or to_regprocedure('public.hr_social_look(uuid,integer)') is null or to_regclass('public.hr_account_data_map') is null or to_regclass('public.hr_lb_hidden') is null then
    raise exception 'PRECONDITION: apply 1946-talent-roads.sql, 1077-worn-imbues.sql and 2633-weapon-looks.sql first'; end if;
  if position('ord < 10000' in (select coalesce(obj_description('public.hr_titles'::regclass), ''))) = 0 then
    raise exception 'PRECONDITION: apply 3280-boss-trial-titles-catalogue.generated.sql first (a refill that keeps these titles)'; end if;
end $mig$;

insert into public.hr_feature_switches (switch_id, scope, note) values
  ('boss_trials', 'off', '3281-boss-trials.sql: Boss Trials (hr-accrue trial_fight, trial_film; hr_boss_trials). Off: every door answers feature_off and the page shows nothing')
  on conflict (switch_id) do nothing;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hr_trial_bosses (
  ord     int primary key check (ord >= 0),
  boss    text not null unique check (boss ~ '^[a-z0-9_]{1,40}$'),
  tried   text not null unique,
  best    text not null unique
);
insert into public.hr_trial_bosses (ord, boss, tried, best) values
  (0, 'chief_coppercap', 'trial_tried_chief_coppercap', 'trial_best_chief_coppercap'),
  (1, 'rat_king', 'trial_tried_rat_king', 'trial_best_rat_king'),
  (2, 'lord_krell', 'trial_tried_lord_krell', 'trial_best_lord_krell')
  on conflict (ord) do update set boss = excluded.boss, tried = excluded.tried, best = excluded.best;
insert into public.hr_titles (title_id, words, price, kills, monsters, ord, slayer) values
  ('trial_tried_chief_coppercap', 'the Kettle-Tested', 0, 1, array['boss_trial']::text[], 10010, true),
  ('trial_best_chief_coppercap', 'the Kettlebreaker', 0, 1, array['boss_trial']::text[], 10011, true),
  ('trial_tried_rat_king', 'the Tail-Lashed', 0, 1, array['boss_trial']::text[], 10012, true),
  ('trial_best_rat_king', 'the Tailcutter', 0, 1, array['boss_trial']::text[], 10013, true),
  ('trial_tried_lord_krell', 'the Coal-Scarred', 0, 1, array['boss_trial']::text[], 10014, true),
  ('trial_best_lord_krell', 'the Coalbreaker', 0, 1, array['boss_trial']::text[], 10015, true)
  on conflict (title_id) do update set words = excluded.words, price = excluded.price, kills = excluded.kills, monsters = excluded.monsters, ord = excluded.ord, slayer = excluded.slayer;

create table if not exists public.hr_trial_tries (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null,
  slot      int not null,
  week      int not null,
  day       date not null,
  board     text not null check (board in ('damage', 'absorbed', 'healing')),
  grp       text not null check (grp in ('low', 'mid', 'high')),
  idem      uuid not null,
  seed      text not null,
  opened_at timestamptz not null default now(),
  score     bigint check (score between 0 and 1000000000),
  fights    jsonb,
  member    jsonb,   -- the hero its finished fights were fought with, while the try is open
  closed_at timestamptz,
  unique (user_id, idem),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
create index if not exists hr_trial_tries_day on public.hr_trial_tries (user_id, day, board);
create index if not exists hr_trial_tries_hero on public.hr_trial_tries (user_id, slot);
create table if not exists public.hr_trial_best (
  week    int not null,
  board   text not null check (board in ('damage', 'absorbed', 'healing')),
  user_id uuid not null,
  slot    int not null,
  grp     text not null check (grp in ('low', 'mid', 'high')),
  score   bigint not null check (score > 0),
  at      timestamptz not null default now(),
  seed    text not null,
  member  jsonb,
  primary key (week, board, user_id),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
create index if not exists hr_trial_best_rank on public.hr_trial_best (week, board, grp, score desc, at);
create index if not exists hr_trial_best_hero on public.hr_trial_best (user_id, slot);
create table if not exists public.hr_trial_weeks (week int primary key, turned_at timestamptz not null default now());
do $mig$
declare v_t text; v_role text;
begin
  foreach v_t in array array['hr_trial_bosses', 'hr_trial_tries', 'hr_trial_best', 'hr_trial_weeks'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.%I from %I', v_t, v_role); end if;
    end loop;
  end loop;
end $mig$;
comment on table public.hr_trial_tries is '3281-boss-trials.sql: every Boss Trials try, its dice and its score. Kept eight weeks.';
comment on table public.hr_trial_best is '3281-boss-trials.sql: an account''s best of the week on a board; member: the read that fought it, for its owner''s replay; when the week is over it is kept a week for the first three alone.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_trial_tries', 'user_id', 'fk', 'own', '{}', '{seed,fights,member}', 'Boss Trials tries and scores. Goes with the hero by its foreign key.'),
  ('hr_trial_best', 'user_id', 'fk', 'own', '{}', '{seed,member}', 'The best score of a week on each Boss Trials board. Goes with the hero by its foreign key.'),
  ('hr_trial_tries', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_trial_tries', 'idem', 'none', 'no', '{}', '{}', 'The key of a press. Names no account.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE CLOCK AND THE GROUP ───────────────────────────────────────────────
-- A week runs from Monday 00:00 UTC; week 0 began on 1970-01-05 (src/data/trials.js trialWeekOf).
create or replace function public.hr_trial_week(p_at timestamptz)
returns integer language sql immutable set search_path = public, pg_catalog as $fn$
  select floor((extract(epoch from p_at) - 345600) / 604800)::int
$fn$;
create or replace function public.hr_trial_boss(p_week integer)
returns public.hr_trial_bosses language sql stable set search_path = public, pg_catalog as $fn$
  select b from public.hr_trial_bosses b where b.ord = p_week % (select count(*)::int from public.hr_trial_bosses)
$fn$;
create or replace function public.hr_trial_group(p_user uuid, p_week integer)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  select coalesce((select t.grp from public.hr_trial_tries t where t.user_id = p_user and t.week = p_week order by t.opened_at limit 1),
    -- a Level lost to a death never drops an account under a group it has fought in
    (select case when x.lv >= 40 or x.high then 'high' when x.lv >= 25 or x.mid then 'mid' else 'low' end
       from (select coalesce((select max(public.hr_char_level(ps.level_xp)) from public.player_state ps where ps.user_id = p_user), 1) as lv,
                    exists (select 1 from public.hr_trial_tries t where t.user_id = p_user and t.grp = 'high') as high,
                    exists (select 1 from public.hr_trial_tries t where t.user_id = p_user and t.grp = 'mid') as mid) x))
$fn$;

-- ── §3 A BOARD, AS ANYONE ON IT SEES IT ──────────────────────────────────────
create or replace function public.hr_trial_view(p_user uuid, p_board text, p_group text)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare c_tries constant int := 3; c_top constant int := 25; v_week int := public.hr_trial_week(now()); v_grp text := coalesce(p_group, public.hr_trial_group(p_user, v_week)); v_top jsonb; v_all int; v_me jsonb;
begin
  -- BOSS-TRIALS (3281-boss-trials.sql)
  with r as (
    select b.*, row_number() over (order by b.score desc, b.at, b.user_id) as n, rank() over (order by b.score desc) as place
      from public.hr_trial_best b
     where b.week = v_week and b.board = p_board and b.grp = v_grp
       and not exists (select 1 from public.hr_lb_hidden h where h.user_id = b.user_id and (h.slot is null or h.slot = b.slot)))
  select count(*)::int,
         jsonb_agg(jsonb_build_object('place', r.place, 'name', case when public.hr_name_blocked(public.hr_character_name(r.user_id, r.slot)) then 'Name hidden' else left(public.hr_character_name(r.user_id, r.slot), 24) end, 'score', r.score, 'look', public.hr_social_look(r.user_id, r.slot),
                     'mine', r.user_id = p_user) order by r.n) filter (where r.n <= c_top or r.user_id = p_user)
    into v_all, v_top from r;
  select jsonb_object_agg(q.board, jsonb_build_object('left', greatest(0, c_tries - (select count(*) from public.hr_trial_tries t where t.user_id = p_user and t.day = (now() at time zone 'utc')::date and t.board = q.board and t.score is not null)),
           'best', b.score, 'slot', b.slot, 'grp', b.grp,
           'place', case when b.score is not null then 1 + (select count(*) from public.hr_trial_best o where o.week = v_week and o.board = q.board and o.grp = b.grp and o.score > b.score
              and not exists (select 1 from public.hr_lb_hidden h where h.user_id = o.user_id and (h.slot is null or h.slot = o.slot))) end))
    into v_me from (values ('damage'), ('absorbed'), ('healing')) q(board)
    left join public.hr_trial_best b on b.week = v_week and b.board = q.board and b.user_id = p_user;
  return jsonb_build_object('ok', true, 'board', p_board, 'group', v_grp, 'my_group', public.hr_trial_group(p_user, v_week), 'boss', (public.hr_trial_boss(v_week)).boss, 'next', (public.hr_trial_boss(v_week + 1)).boss,
    'week', v_week, 'ends_at', to_timestamp(345600 + (v_week + 1)::bigint * 604800), 'day_ends_at', date_trunc('day', now() at time zone 'utc') at time zone 'utc' + interval '1 day',
    'total', coalesce(v_all, 0), 'top', coalesce(v_top, '[]'::jsonb), 'mine', v_me);
end $fn$;

create or replace function public.hr_boss_trials(p_board text, p_group text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_feature_on('boss_trials', v_uid) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  if p_board is null or p_board not in ('damage', 'absorbed', 'healing') or (p_group is not null and p_group not in ('low', 'mid', 'high')) then return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  return public.hr_trial_view(v_uid, p_board, p_group);
end $fn$;

-- ── §4 THE ENGINE'S THREE ────────────────────────────────────────────────────
create or replace function public.hr_trial_open(p_user uuid, p_slot integer, p_board text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_tries constant int := 3; c_min constant int := 12; c_hour constant int := 60;   -- a try may take a few calls (hr-accrue trial.js, a busy worker)
  v_week int := public.hr_trial_week(now()); v_day date := (now() at time zone 'utc')::date; v_t public.hr_trial_tries%rowtype; v_s public.hunt_sessions%rowtype; v_m jsonb; v_over int;
begin
  -- BOSS-TRIALS (3281-boss-trials.sql): spends one of the day's tries on a board and answers the hero it is fought with.
  if p_user is null or p_slot is null or not public.hr_admitted(p_user) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_feature_on('boss_trials', p_user) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  if p_board is null or p_board not in ('damage', 'absorbed', 'healing') or p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  if not public.hr_rate_ok(p_user, 'boss_trial', c_min, interval '1 minute') or not public.hr_rate_ok(p_user, 'boss_trial_hour', c_hour, interval '1 hour') then
    v_over := greatest(public.hr_rate_over(p_user, 'boss_trial') - c_min, public.hr_rate_over(p_user, 'boss_trial_hour') - c_hour);
    if public.hr_rate_sample_weight(v_over) > 0 then
      perform public.hr_record_rejection(p_user, p_slot, 'boss_trial', 'rate_limited', jsonb_build_object('limit', c_min, 'hour', c_hour), public.hr_rate_sample_weight(v_over)); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('boss_trial:' || p_user::text, 0));
  if not exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot) then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;

  select * into v_t from public.hr_trial_tries t where t.user_id = p_user and t.idem = p_idem;
  if found and v_t.score is not null then return jsonb_build_object('ok', true, 'done', true, 'score', v_t.score, 'fights', v_t.fights, 'view', public.hr_trial_view(p_user, v_t.board, null)); end if;
  -- a try that was opened and never scored is played before a new one is spent: the same dice, so nothing is won by dropping one
  if v_t.id is null then
    select * into v_t from public.hr_trial_tries t where t.user_id = p_user and t.week = v_week and t.day = v_day and t.board = p_board and t.score is null order by t.opened_at limit 1; end if;
  -- ...and only on its own day (a press at midnight has ten minutes), so tries can't be saved up
  if v_t.id is not null and (v_t.week <> v_week or (v_t.day <> v_day and v_t.opened_at < now() - interval '10 minutes')) then return jsonb_build_object('ok', false, 'error', 'trial_over'); end if;
  if v_t.id is null then
    if (select count(*) from public.hr_trial_tries t where t.user_id = p_user and t.day = v_day and t.board = p_board) >= c_tries then return jsonb_build_object('ok', false, 'error', 'no_tries'); end if;
    insert into public.hr_trial_tries (user_id, slot, week, day, board, grp, idem, seed)
      values (p_user, p_slot, v_week, v_day, p_board, public.hr_trial_group(p_user, v_week), p_idem, replace(gen_random_uuid()::text, '-', '')) returning * into v_t;
  elsif v_t.slot <> p_slot then
    update public.hr_trial_tries set slot = p_slot, fights = null, member = null where id = v_t.id returning * into v_t;   -- another hero starts it over, on the same dice
  end if;

  -- a try part played goes on with the hero its first fights were fought with
  if v_t.member is not null then v_m := v_t.member; else

  -- THE HERO, as hr_talent_test_read answers one: a session that is never stored, by the hunt read's own functions
  v_s := null;
  v_s.id := gen_random_uuid(); v_s.instance_id := gen_random_uuid(); v_s.user_id := p_user; v_s.slot := p_slot; v_s.hunt_id := (select g.hunt_id from public.hr_danger_grounds g order by g.hunt_id limit 1);
  v_s.version := 0; v_s.swing_index := 0; v_s.hunt_from := now(); v_s.settled_to := now(); v_s.next_swing_at := now(); v_s.entered_at := now();
  v_s.preset := coalesce((select h.preset from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot order by h.entered_at desc, h.id limit 1),
                         (select min(a.preset) from public.player_action_sets a where a.user_id = p_user and a.slot = p_slot), 0);
  v_m := jsonb_build_object('user', p_user, 'slot', p_slot, 'seat', 0, 'session', public.hr_hunt_member_read(v_s), 'perks', public.hr_perks_of(p_user, p_slot),
    'state', public.hr_hunt_member_state(p_user, p_slot) || jsonb_build_object('talents', public.hr_talents_live_of(p_user, p_slot)),
    'worn_traits', public.hr_worn_traits_of(p_user, p_slot), 'worn_signature', public.hr_worn_signature_of(p_user, p_slot), 'worn_imbues', public.hr_worn_imbues_of(p_user, p_slot));
  end if;
  return jsonb_build_object('ok', true, 'try', v_t.id, 'week', v_week, 'boss', (public.hr_trial_boss(v_week)).boss, 'board', v_t.board, 'group', v_t.grp, 'seed', v_t.seed, 'fights', coalesce(v_t.fights, '[]'::jsonb), 'member', v_m);
end $fn$;

create or replace function public.hr_trial_close(p_user uuid, p_try uuid, p_score bigint, p_fights jsonb, p_member jsonb)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_t public.hr_trial_tries%rowtype; v_was bigint; v_boss public.hr_trial_bosses; v_title text;
begin
  -- BOSS-TRIALS (3281-boss-trials.sql): the engine's score for a try it opened, once. No score: the fights played so far, for the next call to go on from.
  if p_score < 0 or p_score > 1000000000 or jsonb_typeof(p_fights) is distinct from 'array' or jsonb_array_length(p_fights) > 20 or length(p_member::text) > 200000 then
    return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  perform pg_advisory_xact_lock(hashtextextended('boss_trial:' || p_user::text, 0));
  select * into v_t from public.hr_trial_tries t where t.id = p_try and t.user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  if v_t.score is not null then return jsonb_build_object('ok', true, 'score', v_t.score, 'fights', v_t.fights, 'view', public.hr_trial_view(p_user, v_t.board, null)); end if;
  if v_t.week <> public.hr_trial_week(now()) then return jsonb_build_object('ok', false, 'error', 'trial_over'); end if;
  if p_score is null then
    update public.hr_trial_tries t set fights = p_fights, member = p_member where t.id = v_t.id and t.slot = (p_member->>'slot')::int and jsonb_array_length(p_fights) > coalesce(jsonb_array_length(t.fights), 0);
    return jsonb_build_object('ok', true, 'score', null); end if;
  v_t.slot := coalesce((p_member->>'slot')::int, v_t.slot);   -- the hero that fought it, whichever one a later press moved the open try to
  update public.hr_trial_tries set slot = v_t.slot, score = p_score, fights = p_fights, member = null, closed_at = now() where id = v_t.id;
  select b.score into v_was from public.hr_trial_best b where b.week = v_t.week and b.board = v_t.board and b.user_id = p_user;
  if p_score > coalesce(v_was, 0) then
    insert into public.hr_trial_best as b (week, board, user_id, slot, grp, score, seed, member) values (v_t.week, v_t.board, p_user, v_t.slot, v_t.grp, p_score, v_t.seed, p_member)
      on conflict (week, board, user_id) do update set slot = excluded.slot, score = excluded.score, at = now(), seed = excluded.seed, member = excluded.member;
  end if;
  if p_score > 0 then
    v_boss := public.hr_trial_boss(v_t.week);
    insert into public.player_titles (user_id, slot, title_id, paid) values (p_user, v_t.slot, v_boss.tried, 0) on conflict do nothing;
    if found then v_title := (select t.words from public.hr_titles t where t.title_id = v_boss.tried); end if;
  end if;
  return jsonb_build_object('ok', true, 'score', p_score, 'fights', p_fights, 'was', v_was, 'title', v_title, 'view', public.hr_trial_view(p_user, v_t.board, null));
end $fn$;

create or replace function public.hr_trial_saved(p_user uuid, p_board text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_min constant int := 6; c_hour constant int := 40; v_b public.hr_trial_best%rowtype; v_over int;
begin
  -- BOSS-TRIALS (3281-boss-trials.sql): the caller's own best of this week, to be played again. Never another account's.
  if p_user is null or not public.hr_admitted(p_user) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_feature_on('boss_trials', p_user) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  if not public.hr_rate_ok(p_user, 'boss_trial_film', c_min, interval '1 minute') or not public.hr_rate_ok(p_user, 'boss_trial_film_hour', c_hour, interval '1 hour') then
    v_over := greatest(public.hr_rate_over(p_user, 'boss_trial_film') - c_min, public.hr_rate_over(p_user, 'boss_trial_film_hour') - c_hour);
    if public.hr_rate_sample_weight(v_over) > 0 then
      perform public.hr_record_rejection(p_user, 0, 'boss_trial_film', 'rate_limited', jsonb_build_object('limit', c_min, 'hour', c_hour), public.hr_rate_sample_weight(v_over)); end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  select * into v_b from public.hr_trial_best b where b.week = public.hr_trial_week(now()) and b.board = p_board and b.user_id = p_user and b.member is not null;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_replay'); end if;
  return jsonb_build_object('ok', true, 'week', v_b.week, 'boss', (public.hr_trial_boss(v_b.week)).boss, 'board', v_b.board, 'group', v_b.grp, 'seed', v_b.seed, 'score', v_b.score, 'member', v_b.member,
    'fights', (select t.fights from public.hr_trial_tries t where t.user_id = p_user and t.week = v_b.week and t.seed = v_b.seed),
    'name', left(public.hr_character_name(p_user, v_b.slot), 24), 'look', public.hr_social_look(p_user, v_b.slot));
end $fn$;

-- ── §5 THE WEEK TURNS ────────────────────────────────────────────────────────
create or replace function public.hr_trial_turn()
returns integer language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_week int := public.hr_trial_week(now()) - 1; v_best text; v_n int := 0;
begin
  -- BOSS-TRIALS (3281-boss-trials.sql): the week just over gives its title to the first three of every board and group, and takes the last one back.
  -- every hour: an account taken off the boards since does not keep the title
  delete from public.player_titles p using public.hr_trial_bosses b, public.hr_lb_hidden h where p.title_id = b.best and h.user_id = p.user_id and (h.slot is null or h.slot = p.slot);
  insert into public.hr_trial_weeks (week) values (v_week) on conflict do nothing;
  if not found then return 0; end if;
  delete from public.player_titles p using public.hr_trial_bosses b where p.title_id = b.best;
  v_best := (public.hr_trial_boss(v_week)).best;
  insert into public.player_titles (user_id, slot, title_id, paid)
    select distinct r.user_id, r.slot, v_best, 0
      from (select b.user_id, b.slot, rank() over (partition by b.board, b.grp order by b.score desc) as place from public.hr_trial_best b
             where b.week = v_week and not exists (select 1 from public.hr_lb_hidden h where h.user_id = b.user_id and (h.slot is null or h.slot = b.slot))) r
     where r.place <= 3 and exists (select 1 from public.hr_feature_switches f where f.switch_id = 'boss_trials' and f.scope <> 'off')
    on conflict do nothing;
  get diagnostics v_n = row_count;
  -- a placed hero's read is kept one more week, so a score that looks wrong can be fought again
  update public.hr_trial_best b set member = null where b.week <= v_week and b.member is not null
     and (b.week < v_week or 3 <= (select count(*) from public.hr_trial_best o where o.week = b.week and o.board = b.board and o.grp = b.grp and o.score > b.score));
  delete from public.hr_trial_tries where week < v_week - 7;
  delete from public.hr_trial_best where week < v_week - 7;
  delete from public.hr_trial_weeks where week < v_week - 7;
  return v_n;
end $fn$;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '3281 §5: pg_cron absent here; hr-boss-trials is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-boss-trials', '1 * * * *', 'select public.hr_trial_turn()');
end $mig$;

-- ── §6 THE GRANTS ────────────────────────────────────────────────────────────
revoke all on function public.hr_trial_week(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.hr_trial_boss(integer) from public, anon, authenticated, service_role;
revoke all on function public.hr_trial_group(uuid, integer) from public, anon, authenticated, service_role;
revoke all on function public.hr_trial_view(uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_boss_trials(text, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_trial_open(uuid, integer, text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_trial_close(uuid, uuid, bigint, jsonb, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.hr_trial_saved(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.hr_trial_turn() from public, anon, authenticated, service_role;
do $grants$
declare v_role text; v_fn text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      foreach v_fn in array array['public.hr_trial_week(timestamptz)', 'public.hr_trial_boss(integer)', 'public.hr_trial_group(uuid, integer)', 'public.hr_trial_view(uuid, text, text)', 'public.hr_boss_trials(text, text)', 'public.hr_trial_open(uuid, integer, text, uuid)', 'public.hr_trial_close(uuid, uuid, bigint, jsonb, jsonb)', 'public.hr_trial_saved(uuid, text)', 'public.hr_trial_turn()'] loop
        execute format('revoke all on function %s from %I', v_fn, v_role); end loop;
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    grant execute on function public.hr_trial_open(uuid, integer, text, uuid), public.hr_trial_close(uuid, uuid, bigint, jsonb, jsonb), public.hr_trial_saved(uuid, text) to hr_engine;
  end if;
end $grants$;
grant execute on function public.hr_boss_trials(text, text) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_boss_trials';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_boss_trials', 'p_board text, p_group text', 'authenticated', 'added 3281-boss-trials: one Boss Trials board, its week, and the caller''s own tries and best; a read, on the hunt_read gate, behind boss_trials');

-- ── §7 THE DETECTOR: tools/derive-grant-hygiene.mjs extracts the last link's body and INSERTS the engine's three doors at the head of its allowlist. ──
revoke execute on function public.hr_assert_grant_hygiene(boolean) from public, anon, authenticated;
-- ⟦DERIVED hr_assert_grant_hygiene — tools/derive-grant-hygiene.mjs, do not hand-edit⟧
create or replace function public.hr_assert_grant_hygiene(p_strict boolean default true)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  v_public_exec   jsonb;   -- D1 + D3: PUBLIC holds EXECUTE (functions AND procedures)
  v_unapproved    jsonb;   -- D2: client-executable but not in the baseline
  v_lost          jsonb;   -- baseline rows whose function is gone (reported)
  v_client_trunc  jsonb;   -- TRUNCATE/REFERENCES/TRIGGER on any relation
  v_defacl_open   jsonb;   -- D4: owners with no fail-closed GLOBAL default ACL
  v_platform      jsonb;   -- residual, reported only
  v_engine_extra  jsonb;   -- S9: hr_engine EXECUTE outside its allowlist
  v_engine_tables jsonb;   -- S9: hr_engine holding any table privilege
  v_ungated       jsonb;   -- A9: client-callable SECURITY DEFINER with no rate gate
  v_ops_reach     jsonb;   -- T-5: the pg_net sink hr_ops reachable by a client/engine role
  v_gm_door       jsonb;   -- E-4: names on the Game Master's door list no client can call
  v_report jsonb;

  -- ══════════════════════════════════════════════════════════════════════
  -- S9 — THE hr_engine CAPABILITY PIN, MOVED HERE (Security, 2026-08-11)
  -- ──────────────────────────────────────────────────────────────────────
  -- It used to live in 2026-08-11-market-v2.sql §9(i), which is three defects
  -- at once and the reason it is now here:
  --
  --   1. IT DOES NOT RUN. market-v2 is UNAPPLIED and cannot be applied until
  --      the server owns gold and inventory. A pin inside an unapplied
  --      migration is a comment. hr_assert_grant_hygiene runs at every apply
  --      AND nightly via pg_cron, and its failures surface as maintenance_alerts.
  --   2. IT MATCHED ON `proname`. `p.proname <> all (array[...])` accepts ANY
  --      overload of an approved name — `hr_seed(text)` added next to
  --      `hr_seed(uuid,int,text)` would pass silently. Keyed on
  --      `p.oid::regprocedure::text` an overload is a different string and is
  --      therefore a finding, which is the correct answer.
  --   3. IT FILTERED `prokind = 'f'`. A PROCEDURE was invisible to it — exactly
  --      defect D1 that this file's own rewrite was written to fix, reproduced
  --      one section later.
  --
  -- ⚠ EVERY ENTRY CARRIES A ONE-LINE JUSTIFICATION. In the old list only entry
  --   8 did, which meant the first seven were "bounded and fine" by tradition.
  --   Adding an entry is a CLAIM: read-only or self-validating, and it accepts
  --   no target the caller is not already authorised for. Re-derive that for
  --   the whole list every time it changes.
  c_engine_allow constant text[] := array[
    -- ── ADDED 2026-12-26 — BOSS-TRIALS (3281-boss-trials.sql) ────────────
    -- At the HEAD, an INSERTION. NO VALUE MOVES. SELF-VALIDATING: the first
    -- spends the named account's own try and answers its own hero, the second
    -- scores a try that account opened, once, inside its week, and the third
    -- answers that account's own best. A score and two titles, never gold,
    -- XP, an item or power.
    'hr_trial_open(uuid,integer,text,uuid)',
    'hr_trial_close(uuid,uuid,bigint,jsonb,jsonb)',
    'hr_trial_saved(uuid,text)',
    -- ── ADDED 2026-12-26 — ARENA (3200-arena.sql) ─────────────────────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES. The first answers the
    -- named account's own heroes' looks and other saved parties by an opaque id
    -- (hero names and looks, no account); it writes that account's rate counters.
    -- The second stores that account's party and a fight the engine just judged,
    -- its newest ten.
    'hr_arena_read(uuid,integer,text,uuid,jsonb,integer,uuid)',
    'hr_arena_put(uuid,jsonb,jsonb,uuid)',
    -- ── ADDED 2026-12-24 — DEATH-REPLAY (2700-death-replay.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES: a clip of blows and
    -- tiles for a hunt instance the engine just settled, bounded in size, count
    -- and age; no reader but the read that proves the caller hunted there.
    'hr_death_replay_put(uuid,jsonb)',
    -- ── ADDED 2026-12-24 — CLAUDE-SPEND (2180-claude-spend.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES and no account is named:
    -- the first sets a call's dearest cost aside under the owner's caps, the
    -- second replaces it by the tokens used, priced by the server's own table.
    'hr_ai_reserve(text,text,integer,integer)',
    'hr_ai_settle(bigint,text,integer,integer,text)',
    -- (2181-bug-digest.sql) SELF-VALIDATING: a waiting summary's id. The first
    -- answers its reports once, scrubbed, with no account or name; the second
    -- stores the checked summary for the Game Master page and nothing else.
    'hr_bug_digest_take(bigint)',
    'hr_bug_digest_put(bigint,text,bigint,jsonb)',
    -- ── ADDED 2026-12-22 — HUNT-LOOK (1618-hunt-look-ahead.sql) ──────────
    -- At the HEAD, an INSERTION. The ask moves value only by handing a save the
    -- engine itself stored to hr_hunt_apply_instance, which proves it as it proves
    -- every save; the store writes the one disposable row an instance has.
    'hr_hunt_look(uuid,integer,text,bigint)',
    'hr_hunt_look_put(uuid,bigint,text,text,bigint,jsonb,jsonb,text)',
    -- ── ADDED 2026-12-22 — TALENT-TEST (1565-talent-test.sql) ────────────
    -- At the HEAD, an INSERTION. NO VALUE MOVES: it answers the named account's
    -- own heroes to the engine; it writes that account's rate counters and a
    -- rate-limited press's sampled refusal row.
    'hr_talent_test_read(uuid,integer,jsonb)',
    -- ── ADDED 2026-12-20 — MARKET-WANTED (1457-market-wanted.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 29's declared
    -- removals are EMPTY. Each claim:
    --
    -- SELF-VALIDATING, a cross-account transfer: an item, a quantity and a MAX
    -- price. The item's band (the shop's bid to its ceiling) and every cap are
    -- the server's; the gold left resting is debited from the caller's OWN purse
    -- with a burned fee; what fills on arrival takes the LOCKED listings' asks
    -- (other accounts only, never a reserved one), both purses locked in account
    -- order LAST, the day's spend and proceeds caps read under them, conserved
    -- and journalled both sides. NO NEW TARGET: every seller is read off a
    -- locked row, never named by the caller.
    'hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
    -- SELF-VALIDATING, the same for one piece: a slot, Traits and a rank the
    -- server's piece catalogue knows, a rarity and a MAX between the store's bid
    -- and the day's caps. A fill takes a LOCKED listing's piece at its ask
    -- (another account's, held for that listing, inside its own band, never a
    -- twin of the caller's hero's); else the max rests, held from the purse.
    'hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
    -- SELF-VALIDATING, it moves only the caller's own gold home: an order id
    -- the caller's account owns; the delete is the arbiter; exactly the held
    -- gold returns to that account's purse (the fee stays burned), journalled.
    'hr_market_want_cancel(uuid,integer,uuid,uuid)',
    -- READ-ONLY, anonymous: at most 50 item ids; the best price, units and
    -- count of OTHER accounts' open orders. No id, account or name.
    'hr_market_wants(uuid,integer,text[])',
    -- READ-ONLY: at most 50 piece ids, answered only for the caller's OWN
    -- pieces (the best order max inside each piece's band, and a count).
    'hr_market_piece_wants(uuid,integer,uuid[])',
    -- ── ADDED 2026-12-17 — HUNT-ENGINE-FAULT (1275-hunt-engine-fault.sql) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 28's declared
    -- removals are EMPTY. The claim:
    --
    -- SELF-VALIDATING, it moves no value: the caller names an instance, the
    -- committed point its failed read saw (settled_to, world_swing), a short
    -- code and its door. A report whose point is not the instance's own under
    -- its lock is not counted; one count per 25 s per instance; held while many
    -- instances fail at once. Only 20 counts over 15 min with no commit act,
    -- and then the world restarts (world = null at the unmoved point) or the
    -- hunt ends through hr_hunt_forfeit at its last commit (gold 0). No new
    -- target: every seat it can end is one of the named instance's own.
    'hr_hunt_engine_fault(uuid,bigint,bigint,text,text)',
    -- ── ADDED 2026-12-15 — MARKET-PIECES (1271-market-pieces.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 27's declared
    -- removals are EMPTY. Each claim re-derived (S-118):
    --
    -- SELF-VALIDATING: the caller names a slot, a key, a PIECE id and an ASK.
    -- The piece must be a free Rare, Very Rare or Signature row of the caller's
    -- OWN account (trait_pieces, locked FOR UPDATE), not worn, not escrowed. The
    -- floor is the store's bid and the ceiling the config's multiple of the
    -- generated book value, both read under the lock; the fee, the TTL and the
    -- list caps are server config, read under the account's Storage lock. The
    -- piece's own row is escrowed in place, never copied.
    'hr_market_piece_list(uuid,integer,uuid,uuid,bigint)',
    -- SELF-VALIDATING, a cross-account transfer: a listing id and a MAX price.
    -- The price comes off the LOCKED listing; the same account is refused; both
    -- purses lock in user order, LAST; the per-account spend and proceeds caps
    -- are read under those locks; conserved (buyer -ask, seller +ask-cut, cut
    -- burned) and journalled both sides. The piece's row moves to the buyer
    -- unworn and unescrowed. NO NEW TARGET: p_user and p_slot are the hr_apply
    -- pair; the seller is read off the locked row, never named by the caller.
    'hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)',
    -- read-only in value (it spends a read counter): open piece listings by
    -- slot and rarity, cheapest first, <= 50 a call, no account id or name.
    -- RESTATED 2026-12-22 (1550-market-trait-filter.sql): two more filters, a
    -- Trait id and a lowest rank. The same rows, narrowed: nothing more is told.
    'hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)',
    -- ── ADDED 2026-12-04 — UNLOCK_BUY AT THE SHOWN PRICE (lane/sec-fix-b, Security B-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1130-unlock-shown-price.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: the same caller-supplied surface as the
    -- five-argument hr_unlock_buy below (p_user the engine's VERIFIED subject,
    -- a slot it owns, a version, a key, an OFFER ID) plus p_price, the gold the
    -- player was SHOWN, which can only REFUSE: it is compared with the offer
    -- row's gold under the hero's lock and the row's FOR SHARE lock, and an
    -- equal price hands the call to the five-argument verb unchanged. It moves
    -- no value of its own and charges nothing a client names.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)',
    -- ── ADDED 2026-12-03 — A REFUSED PRESS'S DECISION (lane/qa13-server2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1121-press-key-first.sql's.
    -- READ-ONLY, the strongest form an entry here can take: stable sql, one
    -- primary-key read of player_intents, no row written, so it cannot be
    -- replayed into a gain. NO NEW TARGET: p_user and p_slot are the engine's
    -- VERIFIED subject (the pair it passes to hr_apply), p_idem the request's
    -- own key, and it answers only that account's stored decision for that
    -- hero and that very request name (an account not admitted reads null).
    'hr_press_decided(uuid,integer,uuid,text)',
    -- ── ADDED 2026-11-22 — THE WATCHED STAMP (lane/watched-stamp, AR-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1060-watched-stamp.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_user and p_slot are the engine's VERIFIED
    -- subject (the viewed ask's own), the same pair it already passes to
    -- hr_hunt_instance_read. It writes ONE row, that hero's own hunt_watch mark,
    -- from that hero's own server rows (Level XP, the open session's tally, a
    -- trained skill) and the server clock, and refuses every client role and
    -- hr_tick by its body. It moves no value: the mark is display only, the
    -- away card's baseline, and can only make that hero's own card say less.
    'hr_hunt_watch_note(uuid,integer)',
    -- ── ADDED 2026-11-22 — "WEAR UPGRADES", THE SERVER'S PICK (lane/c-company FB-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1051-company-start.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_uid is the engine's VERIFIED subject, the
    -- same parameter it already passes to hr_apply, and every line names one of
    -- that account's own heroes. Each hero's lines go on as ONE hr_apply equip
    -- delta (ownership, slot, requirement, two hands, under the hero's lock),
    -- only in town and idle; a pass between two of the account's own idle heroes
    -- goes through its Storage (hr_bank_move_stack, journalled). It mints
    -- nothing: a piece only moves from one own bag to an own body.
    'hr_company_wear_apply(uuid,integer[],jsonb,uuid)',
    -- ── ADDED 2026-11-21 — THE NARROW TOWN READ (lane/c-settle-cost FB-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1048-narrow-town-read.sql's.
    --
    -- READ-ONLY: a STABLE projection of ONE character the caller names, each field
    -- by hr_state_of's own definition (which hr_engine already reads whole for the
    -- same character): the town engine's inputs, the pointer and the version. It
    -- writes nothing and refuses every client role and hr_tick by its body too.
    'hr_tick_town_state(uuid,integer)',
    -- ── ADDED 2026-11-19 — THE DEFERRED LEASE (lane/c-server-cost) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING, and it moves no value: it only ENDS leases (lease_until just
    -- before now()) of the hunt body whose holder it derives server-side from p_body, of
    -- the sessions named (at most 500), still live. A lease only keeps a second body
    -- off an instance while one may be settling it; hr_hunt_apply_instance's swing
    -- and version CAS decide whether any settle lands, so a lease freed too early
    -- (even by a compromised engine) costs a refused race, never a double credit.
    'hr_hunt_lease_free(integer,uuid[])',
    -- ── ADDED 2027-03-05 — THE GAME MASTER'S STOP (lane/c-gm-tools) ───────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING: p_gm is the engine's VERIFIED subject, and both refuse unless
    -- it holds a row of hr_gm_accounts, which only a migration writes. The gate ends a
    -- hunt by the statement hr_hunt_leave runs and journals; it moves no value. The
    -- result journals one row. A town job's stop is then the player's own
    -- runSetActivity on that hero: collect, then switch.
    'hr_gm_stop_gate(uuid,uuid,integer,text,uuid)',
    'hr_gm_stop_result(uuid,uuid,integer,text)',
    -- ── ADDED 2027-02-10 — THE ACCRUE READ (lane/c-settle-cost-2) ─────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- READ-ONLY: index.ts's accrue read for the VERIFIED subject's own hero (the
    -- slot is a row the caller owns). With no open hunt it is hr_state_of, the
    -- envelope the engine already reads; with one, seven of that envelope's own
    -- scalars (the pointer, the version, the clock, the rested bank). It writes
    -- nothing, takes no value, names no other player.
    'hr_accrue_read(uuid,integer)',
    -- ── ADDED 2027-01-12 — THE ACCOUNT MARKET (lane c-market-account) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. The v2 entries below keep their
    -- stale TEXT (their functions are dropped). Each claim re-derived:
    --
    -- SELF-VALIDATING, the v2 claim on the account: the caller names a slot, a
    -- key, a version, a source (bag|storage), an item, a count and an ASK about
    -- its OWN goods. Listable comes from the generated catalogues (hr_market_items),
    -- the floor is the shop's bid, the ceiling the config's; the fee, the TTL and
    -- every cap are server config; the per-account caps are read under the
    -- account's Storage lock. Moves the account's own goods into escrow and burns
    -- a fee through hr_purse_move. Target (p_user, p_slot), the hr_apply pair.
    'hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)',
    -- SELF-VALIDATING: a listing id of the caller's OWN account (refused
    -- not_yours otherwise); the delete is the arbiter and the units return to the
    -- account's Storage. No price, no count, no target beyond (p_user, p_slot).
    'hr_market_cancel(uuid,integer,uuid,uuid)',
    -- SELF-VALIDATING, the one cross-account transfer: a listing id, a count, a
    -- MAX price and a destination. The price comes off the LOCKED row; the same
    -- account (any hero) is refused; both purses lock in user order, LAST; the
    -- buyer's spend and the seller's proceeds are capped per ACCOUNT per day under
    -- those locks; conserved (buyer -gross, seller +net, cut burned), journalled
    -- with no counterparty in any client-readable row (market_sales holds both).
    -- A compromised engine names both sides only inside those caps.
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
    -- read-only in value (it spends a rate counter): per-item summaries of open
    -- asks and sales, no account id or name; <= 50 items a call; switch-gated.
    'hr_market_browse(uuid,integer,text[],text,integer)',
    -- read-only in value: one item's cheapest 50 asks (listing ids only; "mine"
    -- marks the caller's own account), its daily line and its last 10 sales.
    'hr_market_item(uuid,integer,text)',
    -- read-only in value: the caller's OWN account's listings, 30-day market
    -- history from its own ledger rows and today's cap usage.
    'hr_market_mine(uuid,integer)',
    -- ── ADDED 2026-10-25 — THE CHARACTER SHEET (lane character-window) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the md5 of the character's skill levels, worn set,
    -- combat style, active buffs and hr_perks_of — values hr_state_of and
    -- hr_perks_of already answer the engine. Target (p_user, p_slot), the
    -- hr_state_of pair.
    'hr_character_sheet_inputs(uuid,integer)',
    -- SELF-VALIDATING: writes ONE display row (hr_character_sheets) for the
    -- (p_user, p_slot) the engine already reads, only when the fingerprint it
    -- is handed equals the current one, stamped with the calling engine's
    -- payload hash, bounded (an object, <= 2 KB). No fight,
    -- price, gate or other player reads the row; it moves no value. Answers
    -- hr_state_of, which the engine already holds.
    'hr_character_sheet_put(uuid,integer,text,text,jsonb)',
    -- ── ADDED 2026-10-23 — THE INSTANCE SETTLE (lane S1, HUNT_SCREEN_SPEC §1.3) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the instance the caller's OPEN session hunts in — its
    -- clock, world, the keyed-seed secret hr_seed(null, 0, 'hunt:' || instance)
    -- — and every OPEN member's session and hr_state_of. Its target argument is
    -- (p_user, p_slot), the hr_state_of pair; the members it adds are characters
    -- the engine already reads and settles (it holds hr_state_of / hr_apply).
    'hr_hunt_instance_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: under the instance lock and its
    -- world_swing CAS, with the member set held to the instance's open sessions,
    -- it CALLS hr_apply (every invariant of each member's value half, under that
    -- member's character lock) and the session applier (swing CAS, window, bag,
    -- per-lane use caps, falls journalled, every end re-proved), plus the kill
    -- bound, the value bound, the store's catalogue prices, the stamina bound
    -- and the world's shape and byte bound — in ONE subtransaction; a refusal
    -- anywhere rolls every member back. It pays nothing hr_apply would refuse.
    'hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    -- ── ADDED 2026-10-22 — THE HUNT SETTLE (ruling HR-2026-10-14, lane C2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only: the id of the character's OPEN session or null. Same target
    -- argument as hr_state_of (p_user, p_slot), one indexed row.
    'hr_hunt_open_of(uuid,integer)',
    -- read-only (STABLE): one open session — clock, bag, action bar — and the
    -- session secret hr_seed(user, slot, 'hunt:' || id), i.e. a value the
    -- engine could already ask hr_seed for. Accepts no target the engine is
    -- not already authorised for (the hr_apply/hr_state_of pair).
    'hr_hunt_engine_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: it CALLS hr_apply (which re-checks
    -- every invariant of the value half under its own version CAS) and
    -- hr_hunt_settle_session (swing CAS, window, bag, use caps, presses only
    -- shrink, falls journalled, every end re-proved), in ONE subtransaction —
    -- a refusal in either half rolls both back. Its own writes are the press
    -- (validated as hr_hunt_use validates one) and a buff queue admitted only
    -- when this window's bag uses paid for every new segment. It pays nothing
    -- hr_apply would refuse.
    'hr_hunt_apply(uuid,integer,uuid,bigint,uuid,jsonb,jsonb,jsonb,jsonb,boolean)',
    -- NOT READ-ONLY, bounded: the CLOSED-MODE answer for a refused edge call
    -- (Security, closed-mode review item 4). Asked only after hr_rate_gate
    -- refused (p_user, p_slot) — the pair the engine already passes it. It
    -- reads hr_admitted for that user and, when not admitted, writes ONE
    -- hr_rejections aggregate upsert (code 'closed') for that user; it moves
    -- no value and names no other target.
    'hr_engine_closed(uuid,integer,text)',
    -- ── ADDED 2026-10-10 — THE PRESENCE HORIZON (Game Designer ruling on B1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING: the caller names
    -- only (p_user, p_slot), the pair it already passes to hr_state_of. The
    -- answer is hr_offline_cap_ms bounded by the character's own
    -- hr_return_anchor; its ONE write is a forfeit of an absence whose horizon
    -- is spent and past, made THROUGH hr_apply (version CAS, journalled
    -- intent horizon_forfeit, key derived from the anchor) and moving only
    -- accrued_to forward to now(). It can pay nothing: no gold, no item, no XP.
    'hr_accrue_cap_ms(uuid,integer)',
    -- ── ADDED 2026-10-06 — THE SHADOW PARITY PROBE (Security ruling 1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- READ-ONLY (STABLE): the fetch returns ONE open probe row of ONE
    -- character, and only to the holder the ROSTER leased that character to,
    -- inside the lease. Its payload is a snapshot the engine itself built from
    -- hr_state_of, which hr_engine already reads for any character it names.
    -- NO NEW TARGET: (p_user, p_slot) is the pair the engine already passes to
    -- hr_state_of and hr_tick_settle.
    'hr_tick_probe_fetch(text,uuid,integer,text)',
    -- NOT READ-ONLY, and the claim rests on its WRITE TARGET: its only write
    -- is the operator table the probe owns (RLS forced, no policy, no client
    -- or engine grant, classified operational + player_value_exempt). It
    -- writes no player_state, no ledger, no inventory, no hr_tick_ownership
    -- (it takes no row lock either), no shadow row and no frame — proved by
    -- execution over EVERY user table's transaction tuple counters in its
    -- migration's p3. SELF-VALIDATING: the caller names a holder, a character
    -- and a window, and the window must be the character's journalled SHADOW
    -- CHAIN HEAD under a lease the roster stamped — so it can only measure a
    -- span the fence actually tiled, never invent one, and an armed channel
    -- cannot reach it at all. Nothing reads its rows to decide a number a
    -- player can spend, rank or trade. NO NEW TARGET.
    'hr_tick_probe_commit(text,uuid,integer,text,timestamp with time zone,timestamp with time zone,text,bigint,jsonb,jsonb)',
    -- ── ADDED 2026-09-23 — THE PARTY FENCE AND ITS PREDICATE (M8 S2) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ hr_party_tick_settle IS NOT READ-ONLY, and the claim rests on
    -- SELF-VALIDATING, re-derived rather than carried across from
    -- hr_tick_settle's entry. It is the world tick's ONE door to player value
    -- for a PARTY, and its whole caller-supplied surface is a holder name, a
    -- party id, a window [from,to), an idempotency uuid and an array of 1..4
    -- member objects — every one of which is CHECKED AGAINST THE DATABASE
    -- before a value moves:
    --   * THE LEASE, at party grain. The caller must name a party the ROSTER
    --     handed it, in its own holder name, inside the lease window.
    --     hr_party_roster is executable by `hr_tick` and by NOTHING ELSE, and
    --     hr_engine is asserted NOT to hold it, so a settling role
    --     structurally cannot stamp its own lease.
    --   * THE PARTY LOCK, taken FIRST, which is what serialises a settle
    --     against a join, a leave and a kick.
    --   * THE WATERMARK CAS, the PARTY's, computed once under that lock and
    --     byte-identical in every term to hr_tick_settle's own.
    --   * INVARIANT 8, PER MEMBER: `player_state.accrued_to` must EQUAL the
    --     party watermark. An inequality either way is a broken invariant and
    --     the whole call is refused — there is no branch that reconciles.
    --   * THE LIVE MEMBER SET, re-counted UNDER THE LOCK and asserted equal to
    --     the declared set with no member named twice. A subset is a partial
    --     settle, which pays some members a split computed from all of them —
    --     a mint, and the one defect that cannot be recovered after the fact.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE per member
    --     (`delta->>'accrued_to' = p_window_to`), and the delta's top-level
    --     key set is asserted to be a solo combat settle's, so attribution
    --     cannot ride in the delta and no unknown key can reach hr_apply.
    --   * AND THEN hr_apply RE-VALIDATES EVERY INVARIANT regardless of caller.
    --     It is the only money writer; this function computes and fences and
    --     never moves a value except through it, once per member, inside ONE
    --     transaction whose savepoint rolls the whole fan-out back if any
    --     member cannot be paid.
    -- NO NEW TARGET: the members it names are (user, slot) pairs the engine
    -- already passes to hr_apply and hr_state_of. The holder of hr_apply can
    -- already WRITE any character it names; this is strictly NARROWER.
    --
    -- ⚠ hr_partied IS READ-ONLY, which is the strongest form an entry here can
    -- take: `stable sql`, one EXISTS over party_member joined to party_hunt,
    -- no row written, so it cannot be replayed into a gain. NO NEW TARGET —
    -- (p_user, p_slot), the same pair again. WHY THE ENGINE NEEDS IT: it is
    -- invariant 8's fence at the intent door. A partied character's own
    -- `accrue` is refused `party_settle_required` and every other
    -- collectsFirst verb `party_hunt_running`, because the timing of an
    -- ordinary client intent would otherwise re-price a window three other
    -- players are paid from — CLAUDE.md §1's target property failing by timing
    -- rather than by number. No client role holds it: a client-callable
    -- membership predicate is an oracle it can sweep.
    'hr_party_tick_settle(text,uuid,timestamp with time zone,timestamp with time zone,uuid,jsonb)',
    'hr_partied(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE HUNT'S TWO READS (M6) ───────────────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ BOTH ARE READ-ONLY, WHICH IS THE WHOLE CLAIM, and it is the strongest
    -- form an entry on this list can take: neither writes a row, so neither can
    -- be replayed into a gain, and a forged call returns another shape of data
    -- the caller can already reach. Both are asserted STABLE and both are
    -- asserted free of INSERT/UPDATE/DELETE by their own migrations' section-4
    -- gates, which run at apply time and refuse to install a body that grew a
    -- write.
    --
    -- NO NEW TARGET. Each takes (p_user, p_slot) — the SAME pair the engine
    -- already passes to hr_state_of and hr_apply, both of which it already
    -- holds. The holder of hr_apply can already WRITE any character it names;
    -- these are strictly NARROWER than what it already has, and they exist so
    -- the ONE envelope the client renders carries the hunt readout rather than
    -- the browser growing a second read of its own (HUNT_ANALYZER_UI.md §6).
    --
    -- WHY THE ENGINE NEEDS THEM: hr_state_of calls both, and hr_state_of is
    -- itself engine-only. They are granted to hr_engine ONLY — no client role
    -- holds either, which tests/hunt-analyzer.mjs A5 and the vigour guard both
    -- assert by executing has_function_privilege rather than by reading a grant
    -- line.
    'hr_hunt_analyzer(uuid,integer)',
    'hr_vigour_of(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE BESTIARY TROPHY PAIR ─────────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- read-only (STABLE) projection of the CLAIMED trophy rows for ONE
    -- character: kind='collection', period_key='', key like 'trophy:%'. It
    -- writes nothing and calls nothing that writes. SELF-VALIDATING: the row
    -- set is bounded STRUCTURALLY by the key prefix and by (user, slot) — there
    -- is no parameter through which a caller can widen it. WHY THE ENGINE NEEDS
    -- IT: 2026-09-22-state-of-trophy-prefix.sql removed the trophy population
    -- from hr_state_of's generic envelope (it would breach the 1000-row cap and
    -- silently truncate a player's quest state), so this is now the ONLY door
    -- to it — the same position hr_bestiary_of and hr_collection_of are in.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of.
    'hr_trophy_of(uuid,integer)',
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a MONSTER ID
    -- (validated against hr_activities kind='combat', the generated,
    -- client-unwritable catalogue), a STAGE (bounded 1..4 against the server's
    -- own ladder) and an idempotency uuid. THERE IS NO KILL-COUNT PARAMETER —
    -- the threshold is judged against a counter the function reads itself from
    -- player_progress, under the SAME advisory lock hr_apply takes — so a
    -- forged count is not refused, it is unrepresentable.
    -- ⚠ AND IT MINTS NOTHING: no gold, no gems, no items, no XP, no multiplier.
    -- It writes ONE flag row (value 1, on conflict do nothing, so a replay is a
    -- refusal) and ONE zero-valued ledger row. The trophy's power is DERIVED
    -- from the kill counters on every read (src/core/trophies.js) and is
    -- already on before this is called, so there is no value here for a forged
    -- or replayed call to move — which is why the CLAUDE.md §1 target property
    -- holds by construction rather than by a clamp. Measured, not asserted:
    -- the migration's §5(e) compares gold/gems/xp/inventory AND accrued_to
    -- across a real claim. NO NEW TARGET: p_user again.
    'hr_trophy_claim(uuid,integer,text,integer,text)',
    -- ── ADDED 2026-09-21 — THE WORLD TICK'S ONE DOOR ───────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived.
    -- hr_tick_settle is the FENCE in front of hr_apply for the world tick, and
    -- it is the ONLY route the tick has to player value: the roster WITHDREW
    -- the tick's raw hr_apply grant and this function replaced it. Its whole
    -- caller-supplied surface is a holder name, a (user, slot, channel), a
    -- version, a window [from,to), an idempotency uuid and a delta — and every
    -- one of those is CHECKED AGAINST THE DATABASE before a value moves:
    --   * THE LEASE. The caller must name a character the ROSTER handed it, in
    --     its own holder name, inside the lease window. hr_tick_roster is
    --     executable by `hr_tick` and by NOTHING ELSE, and hr_engine is
    --     asserted NOT to hold it (fence e19), so a settling role structurally
    --     cannot stamp its own lease. "Choose whose world ticks" is closed one
    --     level deeper than a grant.
    --   * THE WATERMARK CAS, under `select ... for update` on player_state
    --     taken BEFORE any comparison: a window at or after the settled mark is
    --     accepted, a window behind it is refused whatever its version and
    --     whatever its key. This holds against a client accrue, a client
    --     collect, a second tick process and a replay of the same call.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE
    --     (`p_delta->>'accrued_to' = p_window_to`), so a caller cannot name
    --     ten seconds and hand over an hour.
    --   * THE VERSION, and then hr_apply re-validates every invariant regardless
    --     of caller — ONE call site, after every check, no tick-specific clamp
    --     and no fast path.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this is strictly NARROWER than what it already has.
    -- WHY THE ENGINE NEEDS IT: hr_apply's impersonation seam tests
    -- `v_role = 'hr_engine'` literally, so the tick cannot reach hr_apply as
    -- `hr_tick` at all (S-1, proved by execution); the edge arrives as
    -- hr_engine and this is the door it knocks on. Granted to hr_engine ONLY —
    -- fence e18c asserts `hr_tick` does NOT hold it, because that would be
    -- a door that cannot open and would journal a forgery alert every fire.
    -- ── RESTATED 2026-09-23 — THE TENTH ARGUMENT (M3 shadow-state chain) ─
    -- A REPLACEMENT, not an insertion: this chain's first, and the removed
    -- line is declared in tests/run-sql-tests.mjs PART 1f-ii. The entry is
    -- keyed on `regprocedure`, so a signature change is a DIFFERENT string
    -- and the old one now names a function that does not exist — reported
    -- under `lost` while the real door raises
    -- `engine_execute_outside_allowlist` on the nightly cron every night.
    --
    -- ⚠ THE CLAIM IS UNCHANGED, AND IT IS RE-DERIVED RATHER THAN CARRIED.
    -- The tenth argument is `p_shadow_state jsonb`, and it is the ONLY
    -- caller-supplied value on this function that is neither checked against
    -- the database nor handed to hr_apply. It does not need to be, because it
    -- cannot reach player value at all:
    --   * IT IS WRITTEN ONLY ON THE SHADOW BRANCH, the branch with no
    --     hr_apply call in it, under the same row lock as the watermark it
    --     chains. On the ARMED branch a non-null one is REFUSED
    --     (`shadow_state_while_armed`) before hr_apply is reached — never
    --     ignored, because a carrier silently dropped on the branch that pays
    --     is how a stale proposal would be believed.
    --   * IT IS STORED VERBATIM AND READ BACK BY THE SAME ROLE that wrote it,
    --     into `hr_tick_ownership.shadow_state` — a column on an operator
    --     table that no client role can read or write, bounded by its own
    --     CHECK constraint, and CLEARED together with `shadow_accrued_to`
    --     the moment an armed settle succeeds.
    --   * NOTHING READS IT TO DECIDE A NUMBER A PLAYER CAN SPEND. Its only
    --     consumer is the next SHADOW window, whose entire output is
    --     `hr_tick_shadow` — classified `operational` +
    --     `player_value_exempt` in tests/restore-census.baseline.json on
    --     exactly the basis that losing every row of it costs a measurement
    --     and not a progression.
    -- NO NEW TARGET: p_user is still the parameter the engine already passes
    -- to hr_apply and hr_state_of, and every other check of the fence — the
    -- lease, the watermark CAS under `for update`, the declared-window
    -- binding, the version — is untouched and runs in the same order.
    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb,jsonb)',
    -- (hr_quartermaster_buy and hr_dungeon_settle left this list 2026-11-20 with the old dungeons and the scrip, plan L10:
    --  the approved cuts (lane/c-approved-cuts) drop both, so either re-created and granted to hr_engine reads
    --  engine_execute_outside_allowlist.)
    -- ── ADDED 2026-09-10 — THE ATTENDED KILL LEDGER PROJECTION ──────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2, 5 and
    -- 6: it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- READ-ONLY: `language sql`, `stable` — three CTEs over hr_kill_credit_log
    -- and player_state and a jsonb_build_object. No PL/pgSQL body through which a
    -- later edit could smuggle a write without the language keyword changing,
    -- which is the same strongest-available shape the three link-6 projections
    -- carry. The authoring migration's GATE(b) asserts that shape rather than
    -- describing it.
    -- SELF-VALIDATING: fixed output, its own per-target and per-key ceilings, and
    -- it sums `credit` (what hr_bounty_kill_cap allowed) and never `claimed`
    -- (what the client sent). GATE(e2) executes that distinction.
    -- NO NEW TARGET: (p_user, p_slot) — the exact pair the engine already hands
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this lets it READ one integer per monster for one of
    -- them, out of a table hr_engine holds no privilege on (GATE(c)). The third
    -- argument, p_upto, is the engine's own hr_state_of now() and is CLAMPED with
    -- least(p_upto, now()), so it can only ever SHRINK the projected window —
    -- Security condition C6, executed by that migration's GATE(e6).
    -- WHY THE ENGINE NEEDS IT: the settle is the ONE writer of loot and gold, and
    -- it priced attended windows by re-simulating them as unattended — measured
    -- 9 kills against 15 the server had already accepted, i.e. 38% of a session's
    -- drops confiscated. See docs/design/attended-loot-credit.md.
    'hr_attended_kills(uuid,integer,timestamp with time zone)',
    -- ── ADDED 2026-08-20 — THE THREE LIVE-PROGRESS READ PROJECTIONS ─────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2 and 5:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- All three are READ-ONLY (`stable sql`) dedicated projections for ONE
    -- character, added by 2026-08-20-bestiary.sql / 2026-08-21-collection.sql /
    -- 2026-08-20-renown.sql. hr_state_of stopped serving the ev:kill_monster:%
    -- and ev:loot:% populations (2026-08-21-streak-state.sql) because together
    -- they approach its 1000-row envelope cap, so the engine reads them through
    -- these instead. SELF-VALIDATING and NO NEW TARGET, the same claim
    -- hr_state_of / hr_perks_of make: each takes (p_user, p_slot) — the exact
    -- pair the engine already passes to hr_apply and hr_state_of — reads a
    -- STRICT SUBSET of what hr_state_of's envelope used to carry, writes nothing,
    -- calls nothing that writes, and exposes no target the holder of hr_apply
    -- could not already reach.
    'hr_bestiary_of(uuid,integer)',
    'hr_collection_of(uuid,integer)',
    'hr_renown_of(uuid,integer)',
    -- ── ADDED 2026-08-17 — THE THREE MARKET WRITERS ─────────────────────
    -- At the HEAD, an insertion, for the same reason as links 1 and 2: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ THE LARGEST SINGLE WIDENING SINCE hr_apply: three writers at once, and
    -- ONE OF THEM MOVES VALUE BETWEEN TWO PLAYERS. The c_engine_allow claim is
    -- "read-only or SELF-VALIDATING, and it accepts no target the caller is not
    -- already authorised for". None of these is read-only, so the whole claim
    -- rests on the other two clauses, re-derived rather than asserted:
    --
    --   SELF-VALIDATING. The entire caller-supplied surface of the three is a
    --   character slot, an idempotency uuid, a version, and then: an ITEM ID +
    --   COUNT + ASK (list), a LISTING ID (cancel), a LISTING ID + COUNT (buy).
    --   No price crosses on a buy — ask_each is read off the listing row under
    --   its own lock — no timestamp, no name, no fee rate, no counterparty. The
    --   item must be `tradeable` in the generated, client-unwritable hr_items;
    --   the tax rate and every ceiling come from hr_market_config; the seller
    --   name is derived from profiles; every clock is now(). Each function
    --   re-reads its listing FOR UPDATE and re-validates under hr_apply's own
    --   advisory lock, refuses a stale version, and is clamped per call (a gross
    --   ceiling) AND per DAY (list churn; gold sent; gold received) from the
    --   append-only ledger — the dimension a rate limit does not bound.
    --
    --   THE TARGET CLAUSE, STATED HONESTLY (Security M2). The earlier draft
    --   claimed "the engine cannot select a victim". That is FALSE and is the
    --   correction: the engine holds hr_market_list(p_user, …) for ANY user, so a
    --   compromised engine can open a listing FOR a victim it names and then
    --   settle it to itself with hr_market_buy — it can choose both sides of a
    --   trade. What admits these three is therefore NOT "no victim" but BOUNDED
    --   BLAST RADIUS: every path is a CONSERVED transfer of TRADEABLE items
    --   (buyer -gross, seller +net, tax burned — nothing minted, nothing an
    --   honest player did not already own), the item must be `tradeable` in the
    --   client-unwritable hr_items, BOTH SIDES ARE JOURNALLED (transfer +
    --   self_trade in meta), and the flows are CLAMPED PER DAY off the
    --   append-only ledger on three dimensions the engine cannot widen: escrowed
    --   item quantity (list), gold sent (buy) and gold received (buy).
    --   ⚠ THOSE CLAMPS ARE THE MARKET'S OWN, NOT hr_day_budget_check. A market
    --   transfer is conserved, so it is deliberately absent from the mint
    --   budget's qty dimension — charging a sale to the seller's daily inflow
    --   would let a stranger drain their accrual (the griefing vector in
    --   hr_market_buy's header). So the item-drain and gold-move ceilings live
    --   here and only here. p_user is the parameter the engine already passes to
    --   hr_apply.
    --
    --   WHY THE ENGINE NEEDS THEM: hr_apply is single-character by construction
    --   — one lock, one version, one journal target — so a delta shape that
    --   could move a second player's gold would be the most dangerous key in the
    --   engine's vocabulary. Without these three, the only writer of a
    --   cross-player transfer is the client, which is the hole this whole
    --   program was opened to close.
    'hr_market_list(uuid,integer,bigint,uuid,text,bigint,bigint)',
    'hr_market_cancel(uuid,integer,bigint,uuid,uuid)',
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint)',
    -- ── ADDED 2026-08-16 — THE FIRST WRITER ADDED SINCE hr_apply ────────
    -- At the HEAD again, and for the same reason as the link above: an
    -- insertion removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim is made on the OTHER clause. It writes
    -- one player_progress unlock row, one player_state gold/version update and
    -- one player_ledger row. SELF-VALIDATING is what admits it, and concretely:
    -- its whole caller-supplied surface is ONE OFFER ID (a primary key in the
    -- generated, client-unwritable hr_unlock_offers) — no price, no quantity,
    -- no item, no rung, no timestamp; every number it writes comes from that
    -- table or from the character's own row read under the SAME advisory lock
    -- hr_apply takes; the row it writes is independently policed by the
    -- player_progress_unlock_guard trigger, which refuses an off-ladder rung, a
    -- regression and a mis-filed kind whatever this function proposes; and it
    -- is clamped per call (one rung) and per DAY (20 unlocks, counted from the
    -- append-only ledger), which is the dimension a rate limit does not bound.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT: hr_apply structurally
    -- cannot write a level ('unlock' is deliberately absent from its delta
    -- allowlist), so without this the only writer of a permanent capability is
    -- the client.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text)',
    -- ── ADDED 2026-08-16 — TWO REVIEWED ENGINE READS ────────────────────
    -- At the HEAD, not appended: this array is DERIVED from
    -- 2026-08-11-grant-hygiene.sql by tools/derive-grant-hygiene.mjs, and an
    -- append would have to rewrite the previous last entry to add a comma —
    -- a MODIFIED line. An insertion removes nothing, which is why this chain's
    -- declared-removals list in PART 1f-ii is empty. Position carries no
    -- meaning here: check (7) tests membership with `<> all (...)`.
    --
    -- read-only (STABLE, and 2026-08-16-claim-reward.sql §4 asserts the
    -- declaration rather than trusting it) claim lookup for ONE character.
    -- SELF-VALIDATING in the dimension that matters: the period keys it reads
    -- are the server's own hr_utc_day_key(now()), never an argument, so the
    -- row set is structurally bounded to '' + today + yesterday and no call
    -- can widen it into a history scan. It adds NO TARGET the engine could
    -- not already reach — the engine already holds hr_apply(uuid,…) and
    -- hr_state_of(uuid,int), both of which take the same p_user — so this is
    -- strictly a narrower read of data hr_state_of's envelope is the peer of.
    'hr_claim_lookup(uuid,integer,text,text)',
    -- read-only permanent-capability read for one character: rooms, plots,
    -- property tier and unlocked recipes. Writes nothing and calls nothing
    -- that writes. On the list for the same reason hr_offline_cap_ms is —
    -- a perk multiplies a whole night's grant, so the engine must be TOLD its
    -- capabilities rather than compute them. Same target argument as above:
    -- p_user is a parameter the engine already passes to hr_apply.
    'hr_perks_of(uuid,integer)',
    -- the only writer; bounded by its own re-validation, which is the design
    'hr_apply(uuid,integer,bigint,uuid,jsonb)',
    -- returns the post-write envelope for one character the engine was told to act for
    'hr_state_of(uuid,integer)',
    -- the accrual PRNG seed; returns a hash, never the 256-bit server secret
    'hr_seed(uuid,integer,text)',
    -- derived leaderboard value; read-only, one character
    'hr_total_level(uuid,integer)',
    -- pure function of its argument
    'hr_level_from_xp(bigint)',
    -- pure function of its argument
    'hr_xp_for_level(integer)',
    -- read-only, one integer, bounded at 24h by its own ceiling; on the list because
    -- capMs multiplies a whole night's grant, so the engine must not own its own cap
    'hr_offline_cap_ms(uuid,integer)',
    -- writes one UNLOGGED counter row for the user it was handed; on the list because
    -- the alternative, granting hr_rate_ok, lets the caller name its own limit
    'hr_rate_gate(uuid,integer,text)'
  ];
begin
  -- (1) PUBLIC=EXECUTE, asked directly.
  --     `proacl is null` is NOT "no grants" — it means the ACL is the hardwired
  --     acldefault('f', owner), which contains PUBLIC=X. That is the exact
  --     state a `create function` with no revoke lands in, so it is the single
  --     most important row of this whole function.
  select coalesce(jsonb_agg(format('%s(%s)', p.proname,
                                   pg_get_function_identity_arguments(p.oid))
                            order by p.proname), '[]'::jsonb)
    into v_public_exec
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p')
     and (p.proacl is null or p.proacl::text ~ '(\{|,)=[a-zA-Z*]*X');

  -- (2) Client-executable and NOT approved. Covers anon and authenticated, and
  --     covers procedures, and covers a new overload of an approved name.
  select coalesce(jsonb_agg(format('%s(%s) → %s', x.proname, x.identity_args, x.grantee)
                            order by x.proname, x.grantee), '[]'::jsonb)
    into v_unapproved
    from (
      select p.proname, pg_get_function_identity_arguments(p.oid) as identity_args, g.grantee
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('anon'),('authenticated')) g(grantee)
       where n.nspname = 'public' and p.prokind in ('f','p')
         and has_function_privilege(g.grantee, p.oid, 'execute')
    ) x
   where not exists (select 1 from public.hr_client_rpc_baseline b
                      where b.proname = x.proname and b.identity_args = x.identity_args
                        and b.grantee = x.grantee);

  -- (3) An approved RPC that is no longer reachable. Not a security failure —
  --     a BROKEN FEATURE — so it is reported, loudly, and never fatal.
  select coalesce(jsonb_agg(format('%s(%s) → %s', b.proname, b.identity_args, b.grantee)
                            order by b.proname), '[]'::jsonb)
    into v_lost
    from public.hr_client_rpc_baseline b
   where not exists (
     select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = b.proname
        and pg_get_function_identity_arguments(p.oid) = b.identity_args
        and has_function_privilege(b.grantee, p.oid, 'execute'));

  -- (4) TRUNCATE bypasses row-level security entirely, so RLS is not a backstop
  --     for it. No client ever needs TRUNCATE, REFERENCES or TRIGGER.
  --     b354 (Security C3) — WIDENED, and the second half is the interesting
  --     one. A client WRITE grant on a table that has RLS ON and NO WRITE
  --     POLICY AT ALL is a grant nothing intends to use: the only thing between
  --     it and the table is row-level security, and one `create policy` — or
  --     one `alter table ... disable row level security` typed during an
  --     incident — turns it into a client-writable table. Security found six of
  --     them live (hr_castle_*, hr_hunt_*): pure content catalogues carrying
  --     anon/authenticated INSERT/UPDATE/DELETE.
  --     WHY IT IS A BASELINE AND NOT A BAN: 21 further tables were in this class
  --     when the check was written (clan_*, world_event_*, raid_*, maintenance_*,
  --     display_names, leaderboard_meta) — all written only by SECURITY DEFINER
  --     RPCs, all dead grants, and none of them safe to sweep in the same change
  --     that introduced the detector. They are RECORDED in
  --     hr_client_write_baseline, which makes each one a claim somebody has to
  --     justify, and makes anything NEW fatal.
  --     service_role is deliberately NOT in the grantee list: Supabase's platform
  --     default grants it every privilege on every table in public, so including
  --     it would report all 40-odd tables and the check could never be strict.
  --     That is a platform posture and a separate program; stated here so its
  --     absence is a decision rather than an oversight.
  --     b350 (Security batch 5) — THE DETECTOR TAKEOVER. This query no longer
  --     reads information_schema.role_table_grants, which reports SQL-standard
  --     privileges ONLY: it cannot see MAINTAIN (the PG17 VACUUM/ANALYZE/CLUSTER/
  --     REINDEX/REFRESH privilege) and it OMITS materialized views entirely. Both
  --     are exactly where dead client write grants hid — 28 MAINTAIN pairs and the
  --     leaderboard_ranked matview were invisible to every nightly run.
  --     has_table_privilege over pg_class sees the full PG17 vocabulary AND every
  --     relkind. Two arms, the same meaning check (4) has always had:
  --       ARM 1 — a verb NO CLIENT EVER NEEDS, on ANY relation (table, partition
  --               or MATVIEW): TRUNCATE, REFERENCES, TRIGGER, and now MAINTAIN. A
  --               write policy is no defence against any of these, so the grant is
  --               a finding wherever it lives.
  --       ARM 2 — INSERT/UPDATE/DELETE on a table with RLS ON and NO write policy,
  --               minus hr_client_write_baseline. Unchanged. Matviews carry no RLS
  --               and cannot be written through any path, so an i/u/d bit on one is
  --               inert and deliberately NOT arm 2's business.
  --     PUBLIC is not enumerated separately: a grant to PUBLIC makes
  --     has_table_privilege true for anon AND authenticated, so it surfaces under
  --     both without a third grantee.
  select coalesce(jsonb_agg(distinct x.g order by x.g), '[]'::jsonb) into v_client_trunc from (
    select c.relname || ':' || gg || ':' || pv as g
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','m')
       and has_table_privilege(gg, c.oid, pv)
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and c.relrowsecurity
       and has_table_privilege(gg, c.oid, pv)
       and not exists (select 1 from pg_policies pp
                        where pp.schemaname = 'public' and pp.tablename = c.relname
                          and pp.cmd in ('INSERT','UPDATE','DELETE','ALL'))
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
    -- ARM 3 (1003-dead-client-writes.sql, 2026-11-19) — THE LIVE CLIENT WRITE SET. Any
    --       INSERT/UPDATE/DELETE an anon or authenticated client holds on a table, WHATEVER ITS
    --       POLICIES SAY, unless it is one of the live pairs below or recorded in
    --       hr_client_write_baseline. Arm 2 exempts a table with any write policy, and the
    --       closed-mode RESTRICTIVE "for all" policy counted as one, so a regrant on game_events,
    --       session_claims or clan_members (or a re-applied old file carrying its permissive
    --       policy) was invisible to it. The live set is a CLAIM: a client writes the table
    --       directly, under a policy written for that, and no RPC could do it instead.
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and has_table_privilege(gg, c.oid, pv)
       and (c.relname || ':' || gg || ':' || pv) <> all (array[
             -- EMPTY since 1032-approved-cuts.sql (Security part D, D-1): the bug report form's direct insert is closed, and
             -- bug_report_submit (SECURITY DEFINER) is the table's only writer, so no client write on any table is live
             ]::text[])
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
  ) x;

  -- (5) D4 — THE POSITIVE ASSERTION. For every role that owns a function in
  --     public there must be a GLOBAL default-ACL row (defaclnamespace = 0)
  --     for functions, and it must grant EXECUTE to none of PUBLIC / anon /
  --     authenticated. Only a GLOBAL row replaces acldefault(); a schema-scoped
  --     one can only ADD to it, which is why the 2026-08-10 attempt at this
  --     changed nothing. Absence of the row IS the finding.
  select coalesce(jsonb_agg(r.rolname order by r.rolname), '[]'::jsonb)
    into v_defacl_open
    from (select distinct p.proowner from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind in ('f','p')) o
    join pg_roles r on r.oid = o.proowner
   where not exists (
     select 1 from pg_default_acl d
      where d.defaclrole = o.proowner
        and d.defaclnamespace = 0
        and d.defaclobjtype = 'f'
        and not exists (
          select 1 from aclexplode(d.defaclacl) a
          left join pg_roles rr on rr.oid = a.grantee   -- grantee 0 = PUBLIC
           where a.privilege_type = 'EXECUTE'
             and (a.grantee = 0 or rr.rolname in ('anon','authenticated'))));

  -- (6) Residual: platform-owned SCHEMA default ACLs we genuinely cannot edit
  --     (supabase_admin). Reported so the residual stays visible. This is the
  --     check revision 1 mistook for the real one — kept, demoted, labelled.
  select coalesce(jsonb_agg(d.defaclrole::regrole::text || ':' || n.nspname
                            order by d.defaclrole::regrole::text), '[]'::jsonb)
    into v_platform
    from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
   where n.nspname = 'public' and d.defaclobjtype = 'f'
     and d.defaclacl::text ~ '(anon|authenticated)=[a-zA-Z*]*X';

  -- (7) S9 — hr_engine's EXECUTE surface, keyed on the FULL SIGNATURE and with
  --     no prokind filter, so an overload and a procedure are both visible.
  --     Skipped silently if the role does not exist: this file must stand alone
  --     on a database that has not had the server-authority bundle applied.
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
      into v_engine_extra
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f','p')
       and has_function_privilege('hr_engine', p.oid, 'execute')
       and p.oid::regprocedure::text <> all (c_engine_allow);
    -- "Zero table privileges" is the other half of the capability claim, and
    -- column grants are invisible to role_table_grants, so both are asked.
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_engine_tables from (
      select table_name || ':' || privilege_type as g
        from information_schema.role_table_grants
       where table_schema = 'public' and grantee = 'hr_engine'
      union all
      select table_name || '.' || column_name || ':' || privilege_type
        from information_schema.role_column_grants
       where table_schema = 'public' and grantee = 'hr_engine') x;
  else
    v_engine_extra  := '[]'::jsonb;
    v_engine_tables := '[]'::jsonb;
  end if;

  -- (8) A9 — every client-callable SECURITY DEFINER function must reference a
  --     rate gate. This is the RUNTIME twin of the static lint in
  --     tests/run-sql-tests.mjs, and it exists for one specific reason: the A9
  --     retrofit in 2026-08-11-authenticated-surface-lockdown.sql installs thin
  --     wrappers over renamed `__ungated` bodies, so RE-APPLYING an older
  --     migration that `create or replace`s a wrapped name would silently
  --     replace the wrapper with the ungated body and delete the gate. A repo
  --     lint cannot see that; this can, within a day.
  --     Matching on prosrc is deliberately crude — it proves the gate is
  --     MENTIONED, not that it is reached. It catches the whole class this is
  --     written for (a body that has never heard of a gate) and nothing subtler.
  select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
    into v_ungated
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p') and p.prosecdef
     and (has_function_privilege('anon', p.oid, 'execute')
       or has_function_privilege('authenticated', p.oid, 'execute'))
     and p.prosrc !~ 'hr_rpc_gate|hr_rate_gate|hr_rate_ok';

  -- (9) T-5 — hr_ops STAYS A SINK (2026-09-28). hr_ops holds the operator-only
  --     routines that read net._http_response, a table PUBLIC can read and our
  --     roles cannot revoke. Keeping hr_ops out of PostgREST's exposed list is
  --     half the property; the other half is that no client or engine role can
  --     USE the schema, CREATE in it, or EXECUTE anything in it — reachability
  --     is the arming condition. tests/pg-net-queue-unreachable.mjs Q-5 guards
  --     the repo; this asks the CATALOGUE, so a grant typed in the dashboard, by
  --     support or by a platform migration is a finding by the next nightly run.
  --     The roles are the six the sink was built against — PUBLIC, anon,
  --     authenticated, service_role, hr_engine, hr_tick — and the two LOGIN
  --     roles those are reached through before SET ROLE: authenticator
  --     (PostgREST) and hr_engine_login (the edge); both are NOINHERIT, so only
  --     a DIRECT grant to them reads here (Security, 2026-09-28). Superusers
  --     and pg_read_all_data (USAGE on every schema, no EXECUTE) are the owner
  --     class and are out of scope by construction. A role that does not
  --     exist is skipped (this file must stand alone), and so is a database
  --     with no hr_ops at all: no sink, nothing to reach. prokind is NOT
  --     filtered — a procedure or an aggregate in hr_ops is reachable too.
  if exists (select 1 from pg_namespace where nspname = 'hr_ops') then
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_ops_reach from (
      select 'schema:' || r.role || ':' || pv as g
        from (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
        cross join unnest(array['USAGE','CREATE']) pv
       where (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_schema_privilege(r.role, 'hr_ops', pv)
      union all
      select p.oid::regprocedure::text || ':' || r.role
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
       where n.nspname = 'hr_ops'
         and (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_function_privilege(r.role, p.oid, 'execute')) x;
  else
    v_ops_reach := '[]'::jsonb;
  end if;

  -- (10) E-4 — THE GAME MASTER'S DOOR NAMES ONLY LIVE CLIENT VERBS (Security
  --      review part E, 2026-12-04). hr_access_check admits a walled account to
  --      an RPC BY NAME from hr_gm_wall_allow, so a name whose function was
  --      dropped is a standing pre-approval of whatever a later file re-creates
  --      under it, unreviewed (hr_buy_hero_slot sat there after 1036 dropped
  --      it). Every listed name must be a public function some overload of
  --      which `authenticated` can execute: a file that drops or closes a
  --      listed verb deletes its row in the same file. A database with no GM
  --      tools has no door, so nothing to read.
  if to_regclass('public.hr_gm_wall_allow') is not null then
    select coalesce(jsonb_agg(a.rpc order by a.rpc), '[]'::jsonb) into v_gm_door
      from public.hr_gm_wall_allow a
     where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                        where n.nspname = 'public' and p.proname = a.rpc
                          and has_function_privilege('authenticated', p.oid, 'execute'));
  else
    v_gm_door := '[]'::jsonb;
  end if;

  v_report := jsonb_build_object(
    'public_execute_functions',        v_public_exec,
    'unapproved_client_rpcs',          v_unapproved,
    'baseline_rows_no_longer_live',    v_lost,
    'client_truncate_grants',          v_client_trunc,
    'owners_without_failclosed_defacl',v_defacl_open,
    'platform_schema_defacls_open',    v_platform,
    'engine_execute_outside_allowlist',v_engine_extra,
    'engine_table_privileges',         v_engine_tables,
    'hr_ops_reachable',                v_ops_reach,
    'gm_door_dead_names',              v_gm_door,
    'ungated_client_rpcs',             v_ungated);

  if jsonb_array_length(v_lost) > 0 then
    raise warning 'GRANT HYGIENE: % approved client RPC(s) are no longer reachable — %',
      jsonb_array_length(v_lost), v_lost::text;
  end if;

  if p_strict and (jsonb_array_length(v_public_exec) > 0
                or jsonb_array_length(v_unapproved) > 0
                or jsonb_array_length(v_client_trunc) > 0
                or jsonb_array_length(v_defacl_open) > 0
                or jsonb_array_length(v_engine_extra) > 0
                or jsonb_array_length(v_engine_tables) > 0
                or jsonb_array_length(v_ops_reach) > 0
                or jsonb_array_length(v_gm_door) > 0
                or jsonb_array_length(v_ungated) > 0) then
    raise exception 'GRANT HYGIENE FAILED: %', v_report::text;
  end if;
  return v_report;
end $$;
-- ⟦/DERIVED hr_assert_grant_hygiene⟧

-- ── §8 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────
-- (a) no client role reaches a table or an engine door; the read is `authenticated`'s alone. (b) off, every door answers feature_off. (c) a try answers
-- the caller's own hero; the same key is the same try; an unscored try is played before another is spent; the fourth of a day is refused; no gold,
-- XP or item moves. (d) the best stands, a lower score leaves it, a second score for one try is refused; another account sees a name, a look and
-- a score, never an account, a slot or a hero. (e) an account's group is its highest hero's and holds for the week. (f) the week's turn reads every
-- account, so it is played by tests/boss-trials-server.mjs TS-WEEK and never here. (g) a try of another week is not scored. (h) nobody else scores or replays it.
do $chk$
declare
  c_top constant bigint := 999999937;   -- first on any board
  c_a constant uuid := '000000c0-0000-4000-a000-000003231001'; c_b constant uuid := '000000c0-0000-4000-a000-000003231002';
  v jsonb; w jsonb; v_t text; v_s text; v_u uuid; v_was text; v_try uuid; v_k uuid := gen_random_uuid(); v_week int := public.hr_trial_week(now()); i int;
begin
  foreach v_s in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_t in array array['hr_trial_bosses', 'hr_trial_tries', 'hr_trial_best', 'hr_trial_weeks'] loop
      if has_table_privilege(v_s, ('public.' || v_t)::regclass, 'select,insert,update,delete') then raise exception '3281 (a): % reaches %', v_s, v_t; end if; end loop;
    foreach v_t in array array['public.hr_trial_open(uuid,integer,text,uuid)', 'public.hr_trial_close(uuid,uuid,bigint,jsonb,jsonb)', 'public.hr_trial_saved(uuid,text)', 'public.hr_trial_turn()', 'public.hr_trial_view(uuid,text,text)'] loop
      if has_function_privilege(v_s, v_t::regprocedure, 'execute') then raise exception '3281 (a): % runs %', v_s, v_t; end if; end loop;
  end loop;
  if has_function_privilege('anon', 'public.hr_boss_trials(text,text)', 'execute') or not has_function_privilege('authenticated', 'public.hr_boss_trials(text,text)', 'execute') then raise exception '3281 (a): the read is not the signed-in player''s alone'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if public.hr_trial_week('2026-12-28 00:00+00') <> public.hr_trial_week('2026-12-27 23:59:59+00') + 1 then raise exception '3281 (a): the week does not turn on Monday'; end if;
  begin
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, '3281 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '3281 harness: hr_create_character refused: %', v - 'envelope'; end if;
    end loop;
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = 'boss_trials';
    if public.hr_trial_open(c_a, 0, 'damage', v_k)->>'error' is distinct from 'feature_off' or public.hr_trial_saved(c_a, 'damage')->>'error' is distinct from 'feature_off'
       or public.hr_boss_trials('damage')->>'error' is distinct from 'feature_off' or exists (select 1 from public.hr_trial_tries where user_id in (c_a, c_b)) then raise exception '3281 (b): a door is open with the switch off'; end if;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_a, c_b] where switch_id = 'boss_trials';
    update public.player_state set level_xp = public.hr_char_xp_for_level(30) where user_id = c_a and slot = 0;

    -- (c)
    select md5(coalesce((select w.gold from public.account_wallet w where w.user_id = c_a), 0)::text || ps.level_xp::text || (select count(*) from public.player_ledger l where l.user_id = c_a)::text) into v_was from public.player_state ps where ps.user_id = c_a and ps.slot = 0;
    v := public.hr_trial_open(c_a, 0, 'damage', v_k);
    if v->>'ok' is distinct from 'true' or v->'member'->>'user' <> c_a::text or v->'member'->'state'->>'ok' <> 'true' or v->>'group' <> 'mid' or v->>'boss' <> (public.hr_trial_boss(v_week)).boss then raise exception '3281 (c): a try answered %', left(v::text, 400); end if;
    v_try := (v->>'try')::uuid;
    if (public.hr_trial_open(c_a, 0, 'damage', v_k)->>'try')::uuid <> v_try or (public.hr_trial_open(c_a, 0, 'damage', gen_random_uuid())->>'try')::uuid <> v_try then raise exception '3281 (c): an unscored try was dropped'; end if;
    -- (h)
    if public.hr_trial_close(c_b, v_try, 5, '[]', '{}')->>'ok' = 'true' then raise exception '3281 (h): another account scored it'; end if;
    -- (d)
    v := public.hr_trial_close(c_a, v_try, c_top, '[{"score": 999999937}]', v->'member');
    if v->>'ok' is distinct from 'true' or v->>'title' is null or v->'view'->'mine'->'damage'->>'best' <> c_top::text or v->'view'->'mine'->'damage'->>'left' <> '2' or v->'view'->'mine'->'damage'->>'place' <> '1' then raise exception '3281 (d): a score answered %', left(v::text, 600); end if;
    if public.hr_trial_close(c_a, v_try, 900, '[]', '{}')->>'score' <> c_top::text or public.hr_trial_open(c_a, 0, 'damage', v_k)->>'done' is distinct from 'true' then raise exception '3281 (d): a try was scored twice'; end if;
    for i in 1..2 loop
      delete from public.hr_rate_counters where user_id = c_a;
      v := public.hr_trial_open(c_a, 0, 'damage', gen_random_uuid());
      w := public.hr_trial_close(c_a, (v->>'try')::uuid, 100 * i, '[]', '{}');
    end loop;
    if w->'view'->'mine'->'damage'->>'best' <> c_top::text or w->>'title' is not null then raise exception '3281 (d): a lower score moved the best'; end if;
    if public.hr_trial_open(c_a, 0, 'damage', gen_random_uuid())->>'error' is distinct from 'no_tries' then raise exception '3281 (c): a fourth try'; end if;
    if v_was is distinct from (select md5(coalesce((select w.gold from public.account_wallet w where w.user_id = c_a), 0)::text || ps.level_xp::text || (select count(*) from public.player_ledger l where l.user_id = c_a)::text) from public.player_state ps where ps.user_id = c_a and ps.slot = 0) then raise exception '3281 (c): a trial moved value'; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_boss_trials('damage', 'mid');
    if v->'top'->0->>'score' <> c_top::text or v->'top'->0->>'mine' <> 'false' or v->>'my_group' <> 'low' or position(c_a::text in v::text) > 0 or v->'top'->0 ? 'slot' or v::text ~ 'member|seed' then raise exception '3281 (d): another account reads %', left(v::text, 500); end if;
    if public.hr_trial_saved(c_b, 'damage')->>'error' is distinct from 'no_replay' then raise exception '3281 (h): another account replays it'; end if;
    -- (e)
    update public.player_state set level_xp = public.hr_char_xp_for_level(45) where user_id = c_a and slot = 0;
    if public.hr_trial_group(c_a, v_week) <> 'mid' or public.hr_trial_group(c_a, v_week + 1) <> 'high' then raise exception '3281 (e): the group moved inside the week'; end if;
    -- (g)
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_trial_open(c_a, 0, 'healing', gen_random_uuid());
    update public.hr_trial_tries set week = v_week - 1 where id = (v->>'try')::uuid;
    if public.hr_trial_close(c_a, (v->>'try')::uuid, 50, '[]', '{}')->>'error' is distinct from 'trial_over' then raise exception '3281 (g): last week''s try was scored'; end if;
    raise exception 'BOSS-TRIALS-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'BOSS-TRIALS-PROBE-ROLLBACK' then raise; end if;
  end;
  raise notice '3281: a try is spent once, scored once and seen as a name, a look and a score; all green';
end $chk$;
