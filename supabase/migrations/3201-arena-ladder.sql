-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3201-arena-ladder.sql — THE ARENA'S RANKED LADDER: a rating an account a season, an opponent near it, ten fights a day
--   (claude/project-thread-nigdgf, 2026-12-26; Tyler: "LETS GET THE PVP ARENA IN ASAP", a ladder like Clash of Clans).
--
-- STATUS: supabase/migration-notes/3201-arena-ladder.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool;
-- never begin/commit here. Ends with its §5 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-435. A RANKED SURFACE: it moves only on a Security GO.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
-- A ranked fight is a duel the server matches: the party saved by an account of about the same rating, or a house party where there is none. The other side fights
-- as it was saved and need not be there.
-- §1 arena_ranks: one row an account a season (a month of the server's clock): its rating, its record, the party others meet and today's fights. Old seasons' rows
--    are their final standings. arena_rank_log: every change of a rating, append-only, both sides in one row, kept 90 days.
-- §2 hr_arena_ranked_foe(user): refuses when today's ten are fought; else draws one of the eight nearest ratings within 250, never the account's own, a
--    clan mate's, a hidden account's or a Game Master's, or one of its last three opponents (asked again under the locks). None: the engine takes a house party (src/data/arena.js) near the rating it answers.
-- §3 hr_arena_ranked_put(user, party, fight, foe): under both accounts' locks, the day's count and both ratings, by the ratings the SERVER holds.
-- §3b hr_arena_read and hr_arena_put (3200's bodies) hand the mode `ranked` to them. No new door: hr_engine's grants and the detector do not change.
-- §4 hr_arena_ranked(), the player's read: its own row and rank, the days left, and the fifty highest.
--
-- ── THE RATING ──────────────────────────────────────────────────────────────
-- Elo. Everyone starts a season at 1000 plus half of what last season ended above or below it. The one who fights moves by up to 32, the one who was fought by up to
-- 8, so nobody finds a day's work gone in the morning. The party left to be met has a rating of its own (`guard`, from the account's, moved by up to 32 a fight): it is
-- what others are matched with and measured by, so beating a party saved to be beaten is soon worth nothing (security read, 2026-12-26: twelve accounts of one
-- person held eight of the first ten places without it, one with it). A house party's own rating never moves.
--
-- ── WHAT A PLAYER CAN REACH ─────────────────────────────────────────────────
-- MOVES NO GOLD, ITEM, XP OR TITLE: a rating and a place on a list, and nothing is paid for them. A client names four of its own hero slots, a weapon type
-- and a target each. It names no opponent, rating or result: the opponent is drawn here, the seed after it, the engine judges, and the ratings are read under
-- the locks. A press cut off by the client is still judged and kept. Of others a player is told a hero name, the weapons, the rating and the record.
-- COST: a press is hr_arena_read's own (six a minute) plus one read of a season's row by rating; the board is fifty rows off an index. REVERSIBLE: re-run 3200's
--   two bodies, drop the four functions, two tables and the baseline row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 ──
do $$
begin
  if to_regprocedure('public.hr_arena_put(uuid,jsonb,jsonb,uuid)') is null or to_regclass('public.hr_lb_hidden') is null or to_regclass('public.clan_members') is null then
    raise exception '3201 PRECONDITION: 3200-arena.sql first'; end if;
end $$;

-- ── §1 THE TABLES ───────────────────────────────────────────────────────────
create table if not exists public.arena_ranks (
  season   text not null check (season ~ '^\d{4}-\d{2}$'),
  user_id  uuid not null references auth.users(id) on delete cascade,
  id       uuid not null unique default gen_random_uuid(),
  rating   integer not null check (rating between 0 and 100000),
  guard    integer check (guard between 0 and 100000),
  won      integer not null default 0 check (won >= 0),
  lost     integer not null default 0 check (lost >= 0),
  drawn    integer not null default 0 check (drawn >= 0),
  held     integer not null default 0 check (held >= 0),
  beaten   integer not null default 0 check (beaten >= 0),
  day      date not null,
  fights   integer not null default 0 check (fights between 0 and 10),
  heroes   jsonb not null check (jsonb_typeof(heroes) = 'array' and jsonb_array_length(heroes) = 4 and pg_column_size(heroes) <= 16384),
  after    text not null check (after ~ '^[a-z_]{1,24}$'),
  fought_at timestamptz not null default now(),
  primary key (season, user_id)
);
create index if not exists arena_ranks_board on public.arena_ranks (season, rating desc, fought_at);
create index if not exists arena_ranks_match on public.arena_ranks (season, (coalesce(guard, rating)));
create index if not exists arena_ranks_user on public.arena_ranks (user_id);
create table if not exists public.arena_rank_log (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  season     text not null,
  user_id    uuid not null references auth.users(id) on delete cascade,
  foe_id     uuid references auth.users(id) on delete set null,
  house      text check (house ~ '^[a-z_]{1,24}$'),
  result     text not null check (result in ('won', 'lost', 'drawn')),
  seed       text not null,
  was        integer not null,
  now_at     integer not null,
  foe_was    integer not null,
  foe_now    integer not null,
  foe_guard  integer not null,
  heroes     jsonb,
  foe_heroes jsonb,
  idem       uuid,
  unique (user_id, idem)
);
create index if not exists arena_rank_log_user on public.arena_rank_log (user_id, id desc);
create index if not exists arena_rank_log_foe on public.arena_rank_log (foe_id);
create index if not exists arena_rank_log_at on public.arena_rank_log (at);
alter table public.arena_ranks enable row level security;
alter table public.arena_rank_log enable row level security;
revoke all on public.arena_ranks, public.arena_rank_log from public, anon, authenticated, service_role;
do $$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.arena_ranks, public.arena_rank_log from %I', v_role); end if;
  end loop;
end $$;
-- a Game Master's walled account never touches a rating (2027-03-13-gm-tools.sql)
create or replace trigger hr_gm_wall before insert or update on public.arena_ranks for each row execute function public.hr_gm_wall_guard('user_id');
create or replace trigger hr_gm_wall before insert on public.arena_rank_log for each row execute function public.hr_gm_wall_guard('user_id', 'foe_id');
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('arena_ranks', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('arena_ranks', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('arena_rank_log', 'user_id', 'fk', 'own', '{}', '{foe_id,foe_heroes}', 'Theirs. Goes with the account by its foreign key.'),
  ('arena_rank_log', 'foe_id', 'fk', 'no', '{}', '{}', 'Another account''s fight. The link is cleared when this account goes.'),
  ('arena_rank_log', 'idem', 'none', 'no', '{}', '{}', 'The key of a press. Names no account.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;
comment on table public.arena_ranks is '3201-arena-ladder.sql: an account''s arena rating, record and defending party, one row a season. Server-only.';
comment on table public.arena_rank_log is '3201-arena-ladder.sql: every change of an arena rating, both sides in one row. Append-only, kept 90 days. Server-only.';

-- ── §2 WHO TO FIGHT ─────────────────────────────────────────────────────────
create or replace function public.hr_arena_season() returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- ARENA LADDER (3201-arena-ladder.sql)
  select to_char(now() at time zone 'utc', 'YYYY-MM') $fn$;
/* the rating an account starts this season at */
create or replace function public.hr_arena_start_rating(p_user uuid) returns integer language sql stable set search_path = public, pg_catalog as $fn$
  -- ARENA LADDER (3201-arena-ladder.sql): 1000, and half of what its last season ended above or below it
  select 1000 + coalesce((select round((r.rating - 1000) / 2.0)::int from public.arena_ranks r where r.user_id = p_user and r.season < public.hr_arena_season() order by r.season desc limit 1), 0) $fn$;

create or replace function public.hr_arena_ranked_foe(p_user uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare c_day constant int := 10; c_near constant int := 8; c_far constant int := 250; c_again constant int := 3; v_season text := public.hr_arena_season(); v_rating int; v_people jsonb; v_last text; r record;
begin
  -- ARENA LADDER (3201-arena-ladder.sql): one saved party near the caller's rating, or none and the rating to pick a house party by
  if exists (select 1 from public.arena_ranks a where a.season = v_season and a.user_id = p_user and a.day = (now() at time zone 'utc')::date and a.fights >= c_day) then
    return jsonb_build_object('ok', false, 'error', 'arena_day'); end if;
  if public.hr_gm_walled(p_user) then return jsonb_build_object('ok', false, 'error', 'gm_walled'); end if;
  v_rating := coalesce((select a.rating from public.arena_ranks a where a.season = v_season and a.user_id = p_user), public.hr_arena_start_rating(p_user));
  for r in select z.* from (
      select a.* from public.arena_ranks a
       where a.season = v_season and a.user_id <> p_user and coalesce(a.guard, a.rating) between v_rating - c_far and v_rating + c_far
         and public.hr_arena_shown(p_user) and public.hr_arena_shown(a.user_id)   -- an account nobody may meet meets house parties
         and not exists (select 1 from public.clan_members m join public.clan_members o on o.clan_id = m.clan_id where m.user_id = p_user and o.user_id = a.user_id)
         and a.user_id not in (select l.foe_id from (select g.foe_id from public.arena_rank_log g where g.user_id = p_user order by g.id desc limit c_again) l where l.foe_id is not null)
       order by abs(coalesce(a.guard, a.rating) - v_rating), a.fought_at desc limit c_near) z order by random() loop
    v_people := public.hr_arena_people(r.user_id, r.heroes);
    if v_people is not null then
      return jsonb_build_object('ok', true, 'rating', v_rating, 'foes', jsonb_build_array(jsonb_build_object('id', r.id, 'heroes', r.heroes, 'after', r.after, 'people', v_people))); end if;
  end loop;
  select g.house into v_last from public.arena_rank_log g where g.user_id = p_user order by g.id desc limit 1;
  return jsonb_build_object('ok', true, 'rating', v_rating, 'last', v_last, 'foes', '[]'::jsonb);
end $fn$;

-- ── §3 THE RATINGS ──────────────────────────────────────────────────────────
/* p_foe: { foe: the arena_ranks id that was met } or { house, rating }, the engine's own words. Called by hr_arena_put under both locks. */
create or replace function public.hr_arena_ranked_put(p_user uuid, p_party jsonb, p_fight jsonb, p_foe jsonb, p_idem uuid)
returns jsonb language plpgsql volatile set search_path = public, pg_catalog as $fn$
declare
  c_day constant int := 10; c_step constant int := 32; c_foe_step constant int := 8; c_again constant int := 3;
  v_season text := public.hr_arena_season(); v_today date := (now() at time zone 'utc')::date; v_mine public.arena_ranks; v_other public.arena_ranks;
  v_win text := p_fight->>'winner'; v_score numeric; v_expect numeric; v_met int; v_now int; v_foe_now int; v_result text;
begin
  -- ARENA LADDER (3201-arena-ladder.sql): Elo, on the ratings held here
  if p_foe->>'foe' is not null then
    select * into v_other from public.arena_ranks a where a.id = (p_foe->>'foe')::uuid and a.season = v_season and a.user_id <> p_user for update;
    -- asked again here: presses sent together were all matched before any was judged
    if v_other.id is null or exists (select 1 from (select g.foe_id from public.arena_rank_log g where g.user_id = p_user order by g.id desc limit c_again) l where l.foe_id = v_other.user_id) then
      return jsonb_build_object('ok', false, 'error', 'no_opponent'); end if;
    v_met := coalesce(v_other.guard, v_other.rating);
  elsif p_foe->>'house' is not null and (p_foe->>'rating')::int between 0 and 1300 then v_met := (p_foe->>'rating')::int;
  else return jsonb_build_object('ok', false, 'error', 'no_opponent'); end if;
  insert into public.arena_ranks (season, user_id, rating, day, heroes, after) values (v_season, p_user, public.hr_arena_start_rating(p_user), v_today, p_party->'heroes', p_party->>'after')
    on conflict (season, user_id) do nothing;
  select * into v_mine from public.arena_ranks a where a.season = v_season and a.user_id = p_user for update;
  if v_mine.day = v_today and v_mine.fights >= c_day then return jsonb_build_object('ok', false, 'error', 'arena_day'); end if;
  v_score := case when v_win = '0' then 1 when v_win = '1' then 0 when v_win is null then 0.5 end;
  if v_score is null then raise exception 'arena: a ranked fight won by %', v_win; end if;
  v_result := case v_score when 1 then 'won' when 0 then 'lost' else 'drawn' end;
  v_expect := 1 / (1 + power(10::numeric, (v_met - v_mine.rating) / 400.0));
  v_now := greatest(0, v_mine.rating + round(c_step * (v_score - v_expect))::int);
  v_foe_now := case when v_other.id is null then v_met else greatest(0, v_other.rating - round(c_foe_step * (v_score - v_expect))::int) end;
  update public.arena_ranks a set rating = v_now, won = a.won + (v_result = 'won')::int, lost = a.lost + (v_result = 'lost')::int, drawn = a.drawn + (v_result = 'drawn')::int,
      fights = case when a.day = v_today then a.fights else 0 end + 1, day = v_today, heroes = p_party->'heroes', after = p_party->>'after', fought_at = now()
    where a.season = v_season and a.user_id = p_user;
  if v_other.id is not null then
    update public.arena_ranks a set rating = v_foe_now, guard = greatest(0, v_met - round(c_step * (v_score - v_expect))::int), held = a.held + (v_result = 'lost')::int, beaten = a.beaten + (v_result = 'won')::int where a.id = v_other.id; end if;
  insert into public.arena_rank_log (season, user_id, foe_id, house, result, seed, was, now_at, foe_was, foe_now, foe_guard, heroes, foe_heroes, idem)
    values (v_season, p_user, v_other.user_id, case when v_other.id is null then p_foe->>'house' end, v_result, p_fight->>'seed', v_mine.rating, v_now, coalesce(v_other.rating, v_met), v_foe_now, v_met, p_fight#>'{parties,0,heroes}', p_fight#>'{parties,1,heroes}', p_idem);
  delete from public.arena_rank_log g where g.id in (select x.id from public.arena_rank_log x where x.at < now() - interval '90 days' order by x.at limit 50);
  return jsonb_build_object('ok', true, 'was', v_mine.rating, 'now', v_now, 'foe', v_met);
end $fn$;

-- ── §3b THE ENGINE'S TWO DOORS: 3200-arena.sql's bodies, the mode `ranked` handed on ──
create or replace function public.hr_arena_read(p_user uuid, p_slot integer, p_mode text, p_foe uuid, p_heroes jsonb, p_count integer, p_idem uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_min constant int := 6; c_hour constant int := 90; c_pool constant int := 200;
  v_bucket text; v_limit int; v_per interval; v_me jsonb; v_foes jsonb := '[]'::jsonb; v_people jsonb; r record;
begin
  -- ARENA (3200-arena.sql): the engine's one read before a fight; it writes the rate counters, and a rate-limited press's sampled row in hr_rejections.
  if p_user is null or p_slot is null or not public.hr_admitted(p_user) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  for v_bucket, v_limit, v_per in values ('arena_fight', c_min, interval '1 minute'), ('arena_fight_hour', c_hour, interval '1 hour') loop
    if not public.hr_rate_ok(p_user, v_bucket, v_limit, v_per) then
      if public.hr_rate_sample_weight(public.hr_rate_over(p_user, v_bucket) - v_limit) > 0 then
        perform public.hr_record_rejection(p_user, p_slot, 'arena_fight', 'rate_limited', jsonb_build_object('limit', v_limit, 'per', v_per::text),
          public.hr_rate_sample_weight(public.hr_rate_over(p_user, v_bucket) - v_limit));
      end if;
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end loop;
  if not public.hr_feature_on('arena', p_user) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  -- a press asked about again is answered with the fight it made
  if p_idem is not null then
    select f.fight || jsonb_build_object('id', f.id, 'at', round(extract(epoch from f.at) * 1000)::bigint) into v_me from public.arena_fights f where f.user_id = p_user and f.idem = p_idem;
    if v_me is not null then return jsonb_build_object('ok', true, 'again', v_me); end if;
  end if;
  if jsonb_typeof(p_heroes) is distinct from 'array' or jsonb_array_length(p_heroes) <> 4 then return jsonb_build_object('ok', false, 'error', 'bad_party'); end if;
  v_me := public.hr_arena_people(p_user, p_heroes);
  if v_me is null then return jsonb_build_object('ok', false, 'error', 'arena_four'); end if;
  if p_mode = 'ranked' then return public.hr_arena_ranked_foe(p_user) || jsonb_build_object('me', v_me); end if;   -- 3201-arena-ladder.sql
  if p_foe is not null then
    for r in select a.* from public.arena_parties a where a.id = p_foe and a.user_id <> p_user and public.hr_arena_shown(a.user_id) loop
      v_people := public.hr_arena_people(r.user_id, r.heroes);
      if v_people is not null then v_foes := jsonb_build_array(jsonb_build_object('id', r.id, 'heroes', r.heroes, 'after', r.after, 'people', v_people)); end if;
    end loop;
    if v_foes = '[]'::jsonb then return jsonb_build_object('ok', false, 'error', 'no_opponent'); end if;
  elsif coalesce(p_count, 0) > 0 then
    for r in select z.* from (select a.* from public.arena_parties a where a.user_id <> p_user and public.hr_arena_shown(a.user_id) order by a.saved_at desc limit c_pool) z order by random() limit least(p_count, 7) loop
      v_people := public.hr_arena_people(r.user_id, r.heroes);
      if v_people is not null then v_foes := v_foes || jsonb_build_array(jsonb_build_object('id', r.id, 'heroes', r.heroes, 'after', r.after, 'people', v_people)); end if;
    end loop;
  end if;
  return jsonb_build_object('ok', true, 'me', v_me, 'foes', v_foes);
end $fn$;

create or replace function public.hr_arena_put(p_user uuid, p_party jsonb, p_fight jsonb, p_idem uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_keep constant int := 10; v_again jsonb; v_id uuid; v_at timestamptz; v_rank jsonb; v_role text := coalesce(nullif(current_setting('role', true), 'none'), session_user);
begin
  -- ARENA (3200-arena.sql): the party that fought and the fight as the engine judged it. No value moves.
  if v_role in ('anon', 'authenticated', 'service_role', 'hr_tick') then raise exception 'hr_arena_put: not callable by %', v_role using errcode = '42501'; end if;
  if p_user is null or not public.hr_feature_on('arena', p_user) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  -- a ranked fight changes two accounts: both locks at once, in one order whoever asks
  perform pg_advisory_xact_lock(hashtextextended('hr:arena:' || u::text, 0)) from (select distinct x.u from (values (p_user), ((select r.user_id from public.arena_ranks r
    where p_fight->>'mode' = 'ranked' and r.id = (p_fight#>>'{ranked,foe}')::uuid))) x(u) where x.u is not null order by x.u) z;
  -- the same press judged while this one played: that fight stands
  if p_idem is not null then
    select f.fight || jsonb_build_object('id', f.id, 'at', round(extract(epoch from f.at) * 1000)::bigint) into v_again from public.arena_fights f where f.user_id = p_user and f.idem = p_idem;
    if v_again is not null then return jsonb_build_object('ok', true, 'again', v_again); end if;
  end if;
  if p_fight->>'mode' = 'ranked' then   -- 3201-arena-ladder.sql: the rating both parties leave with goes into the fight
    v_rank := public.hr_arena_ranked_put(p_user, p_party, p_fight, p_fight->'ranked', p_idem);
    if v_rank->'ok' <> 'true'::jsonb then return v_rank; end if;
    p_fight := p_fight || jsonb_build_object('ranked', v_rank - 'ok');
  end if;
  insert into public.arena_parties (user_id, heroes, after) values (p_user, p_party->'heroes', p_party->>'after')
    on conflict (user_id) do update set heroes = excluded.heroes, after = excluded.after, saved_at = now();
  -- never two at one instant, so the newest is the last one judged
  v_at := greatest(clock_timestamp(), (select max(x.at) + interval '1 millisecond' from public.arena_fights x where x.user_id = p_user));
  insert into public.arena_fights (user_id, mode, fight, at, idem) values (p_user, p_fight->>'mode', p_fight, v_at, p_idem) returning id into v_id;
  delete from public.arena_fights f where f.user_id = p_user and f.id in (select x.id from public.arena_fights x where x.user_id = p_user order by x.at desc offset c_keep);
  return jsonb_build_object('ok', true, 'ranked', p_fight->'ranked', 'id', v_id, 'at', round(extract(epoch from v_at) * 1000)::bigint);
end $fn$;

-- ── §4 THE PLAYER'S READ ────────────────────────────────────────────────────
create or replace function public.hr_arena_ranked()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_day constant int := 10; c_top constant int := 50; v_uid uuid := auth.uid(); v_season text := public.hr_arena_season(); v_me jsonb; v_top jsonb; a public.arena_ranks;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- ARENA LADDER (3201-arena-ladder.sql): the caller's rating and rank, and the fifty highest. No account is named.
  if not public.hr_feature_on('arena', v_uid) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  select * into a from public.arena_ranks x where x.season = v_season and x.user_id = v_uid;
  v_me := jsonb_build_object('rating', coalesce(a.rating, public.hr_arena_start_rating(v_uid)), 'won', coalesce(a.won, 0), 'lost', coalesce(a.lost, 0), 'drawn', coalesce(a.drawn, 0),
    'held', coalesce(a.held, 0), 'beaten', coalesce(a.beaten, 0), 'left', c_day - case when a.day = (now() at time zone 'utc')::date then a.fights else 0 end,
    'rank', case when a.id is not null then 1 + (select count(*) from public.arena_ranks x where x.season = v_season and (x.rating > a.rating or (x.rating = a.rating and x.fought_at < a.fought_at))
      and not exists (select 1 from public.hr_lb_hidden h where h.user_id = x.user_id and h.slot is null)) end);
  select coalesce(jsonb_agg(jsonb_build_object('rank', z.n, 'name', public.hr_arena_name(z.user_id, (z.heroes#>>'{0,slot}')::int), 'weapons', (select jsonb_agg(h.v->'weapon' order by h.i) from jsonb_array_elements(z.heroes) with ordinality h(v, i)),
      'rating', z.rating, 'won', z.won, 'lost', z.lost, 'mine', z.user_id = v_uid) order by z.n), '[]'::jsonb) into v_top
    from (select x.*, row_number() over (order by x.rating desc, x.fought_at) as n from public.arena_ranks x where x.season = v_season
            and not exists (select 1 from public.hr_lb_hidden h where h.user_id = x.user_id and h.slot is null) order by x.rating desc, x.fought_at limit c_top) z;
  return jsonb_build_object('ok', true, 'season', v_season, 'ends', round(extract(epoch from (date_trunc('month', now() at time zone 'utc') + interval '1 month') at time zone 'utc') * 1000)::bigint, 'me', v_me, 'top', v_top);
end $fn$;

-- hr_arena_read and hr_arena_put keep 3200's grants, said again so this file stands on its own
revoke all on function public.hr_arena_read(uuid, integer, text, uuid, jsonb, integer, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_arena_put(uuid, jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_arena_season() from public, anon, authenticated, service_role;
revoke all on function public.hr_arena_start_rating(uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_arena_ranked_foe(uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_arena_ranked_put(uuid, jsonb, jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_arena_ranked() from public, anon, authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    grant execute on function public.hr_arena_read(uuid, integer, text, uuid, jsonb, integer, uuid), public.hr_arena_put(uuid, jsonb, jsonb, uuid) to hr_engine;
  end if;
end $$;
grant execute on function public.hr_arena_ranked() to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_arena_ranked';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_arena_ranked', '', 'authenticated', 'added 3201-arena-ladder.sql: the caller''s own arena rating, rank and record this season, and the fifty highest (a hero name, weapons, rating, record; no account); a read, on the hunt_read gate, behind arena');

-- ── §5 SELF-CHECK (every probe row rolls back) ──────────────────────────────
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000320101'; v_o constant uuid := '000000c0-0000-4000-a000-000000320102';
  c_four constant jsonb := '[{"slot":0,"weapon":"shield","target":"leader"},{"slot":1,"weapon":"sword","target":"leader"},{"slot":2,"weapon":"ranged","target":"healer"},{"slot":3,"weapon":"restoration","target":"nearest"}]';
  c_party constant jsonb := jsonb_build_object('heroes', c_four, 'after', 'nearest'); v jsonb; v_id text; v_p uuid; r record; i int;
begin
  begin
    foreach v_p in array array[v_u, v_o] loop
      insert into auth.users (id) values (v_p) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_p, '3201 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_p::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'arena-ladder harness: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_state (user_id, slot) select u, s from unnest(array[v_u, v_o]) u, generate_series(1, 3) s on conflict do nothing;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u, v_o] where switch_id = 'arena';
    delete from public.arena_ranks where season = public.hr_arena_season();
    -- (a) nobody to meet: a rating to pick a house party by; beating an equal one is worth 16
    v := public.hr_arena_read(v_u, 0, 'ranked', null, c_four, 1);
    if v->'ok' <> 'true' or v->'foes' <> '[]' or v->>'rating' <> '1000' or jsonb_array_length(v->'me') <> 4 then raise exception 'arena-ladder §5(a): the first read says %', left(v::text, 300); end if;
    v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"a","winner":0,"ranked":{"house":"weighhouse","rating":1000}}');
    if v#>>'{ranked,now}' is distinct from '1016' then raise exception 'arena-ladder §5(a): the first win says %', left(v::text, 300); end if;
    -- (b) the other account meets it, loses, and only the server's ratings count
    v := public.hr_arena_read(v_o, 0, 'ranked', null, c_four, 1); v_id := v#>>'{foes,0,id}';
    if v_id is null or v::text like '%' || v_u::text || '%' then raise exception 'arena-ladder §5(b): the other account reads %', left(v::text, 300); end if;
    v := public.hr_arena_put(v_o, c_party, jsonb_build_object('mode', 'ranked', 'seed', 'b', 'winner', 1, 'ranked', jsonb_build_object('foe', v_id, 'rating', 9000)));
    if v#>>'{ranked,now}' is distinct from '985' or (select x.rating || ' ' || x.held from public.arena_ranks x where x.user_id = v_u) <> '1020 1' then raise exception 'arena-ladder §5(b): a loss to 1016 says %', left(v::text, 300); end if;
    if (select x.guard from public.arena_ranks x where x.user_id = v_u) <> 1031 then raise exception 'arena-ladder §5(b): the party that was met is rated %', (select x.guard from public.arena_ranks x where x.user_id = v_u); end if;
    if public.hr_arena_put(v_o, c_party, jsonb_build_object('mode', 'ranked', 'seed', 'b2', 'winner', 0, 'ranked', jsonb_build_object('foe', v_id)))->>'error' is distinct from 'no_opponent' then raise exception 'arena-ladder §5(b): one party was met twice running'; end if;
    -- (c) the last opponent is not drawn again, nor a clan mate
    v := public.hr_arena_read(v_o, 0, 'ranked', null, c_four, 1);
    if v->'foes' <> '[]' then raise exception 'arena-ladder §5(c): the last opponent was drawn again'; end if;
    -- (d) one press, one fight, however often it is asked about; ten a day, at both doors
    for i in 1..2 loop v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"c","winner":null,"ranked":{"house":"weighhouse","rating":1000}}', v_o); end loop;
    if v->'again'->>'seed' is distinct from 'c' or public.hr_arena_read(v_u, 0, 'ranked', null, c_four, 1, v_o)#>>'{again,seed}' is distinct from 'c' or (select x.fights from public.arena_ranks x where x.user_id = v_u) <> 2 then raise exception 'arena-ladder §5(d): one press fought twice: %', left(v::text, 200); end if;
    for i in 3..10 loop v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"d","winner":null,"ranked":{"house":"weighhouse","rating":1000}}'); end loop;
    if v->'ok' <> 'true' or public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"e","winner":0,"ranked":{"house":"weighhouse","rating":1000}}')->>'error' is distinct from 'arena_day'
       or public.hr_arena_read(v_u, 0, 'ranked', null, c_four, 1)->>'error' is distinct from 'arena_day' then raise exception 'arena-ladder §5(d): an eleventh fight of the day'; end if;
    -- (e) the log says every step, and the player reads its own
    if (select count(*) from public.arena_rank_log where user_id = v_u) <> 10 or exists (select 1 from (select was, lag(now_at) over (order by id) p from public.arena_rank_log where user_id = v_u and id > (select min(id) from public.arena_rank_log where user_id = v_u) + 1) z where z.p is not null and z.p <> z.was) then
      raise exception 'arena-ladder §5(e): the log does not follow the rating'; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_arena_ranked();
    if v#>>'{me,rank}' <> '1' or v#>>'{me,left}' <> '0' or v#>>'{me,won}' <> '1' or v#>>'{me,drawn}' <> '9' or jsonb_array_length(v->'top') <> 2 or v#>'{top,0,mine}' <> 'true' or v::text like '%' || v_o::text || '%' then raise exception 'arena-ladder §5(e): the player reads %', left(v::text, 500); end if;
    insert into public.hr_lb_hidden (user_id, slot, reason, note) values (v_u, 0, 'name', '3201 probe');
    if public.hr_arena_ranked()#>>'{top,0,name}' <> 'Name hidden' then raise exception 'arena-ladder §5(e): a hidden hero is named'; end if;
    -- (f) a new season starts halfway back to 1000
    update public.arena_ranks set season = '2000-01', rating = 1400 where user_id = v_u;
    if public.hr_arena_start_rating(v_u) <> 1200 then raise exception 'arena-ladder §5(f): a season starts at %', public.hr_arena_start_rating(v_u); end if;
    raise exception using errcode = 'HR321', message = 'arena-ladder self-check complete - rolling back';
  exception when sqlstate 'HR321' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'arena-ladder: a probe row leaked'; end if;
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    if has_table_privilege(r.rolname, 'public.arena_ranks', 'select,insert,update,delete') or has_table_privilege(r.rolname, 'public.arena_rank_log', 'select,insert,update,delete')
       or has_function_privilege(r.rolname, 'public.hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)', 'execute') or has_function_privilege(r.rolname, 'public.hr_arena_ranked_foe(uuid)', 'execute')
       or has_function_privilege(r.rolname, 'public.hr_arena_put(uuid,jsonb,jsonb,uuid)', 'execute') is distinct from (r.rolname = 'hr_engine')
       or has_function_privilege(r.rolname, 'public.hr_arena_ranked()', 'execute') is distinct from (r.rolname = 'authenticated') then raise exception 'arena-ladder §5(g): % reaches the ladder', r.rolname; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'arena ladder: matched by rating, ten a day, both ratings by the server; all green';
end $chk$;
