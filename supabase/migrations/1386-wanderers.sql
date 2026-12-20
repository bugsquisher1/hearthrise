-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1386-wanderers.sql — WANDERERS: MADE-UP PARTIES THAT MAKE A SMALL WORLD LOOK LIVED IN (lane/wanderers, 2026-12-20;
--   Tyler 2026-12-20: "can we randomize some players online in live without making a bunch of accounts?").
--
-- STATUS: supabase/migration-notes/1386-wanderers.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after every file on its base. It patches TWO live bodies by their lines,
--   hr_players_online_refresh (1114-players-online-accounts.sql) and hr_ground_presence (1045-ground-presence.sql); §0 pins both.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_wanderers           twenty made-up players: a name, a Level that climbs a little each day, how many heroes they play, how keen they
--                        are, and whether they play late. No account, no auth row, no player_state, no hunt, no ledger: a wanderer is
--                        a row of display text and nothing else. Server-only (RLS on, no grant).
-- hr_wanderers_now(at)   who of them is on at `at`, and doing what: one row each { id, name, level, heroes, kind, hunt_id }. Pure over
--                        the table and the clock (md5 of the id and the time block), so every caller in one block reads the same world.
--                        A wanderer stays on for a 90-minute block (each starts at its own offset, so they never flip together), how
--                        likely by the hour in Chicago; within a block it changes job every 30 minutes, and hunts ONE ground a block,
--                        a ground its Level fits (band_min..band_max; no Tower, training, unmarked or called ground). Owner-only.
--                        Nothing when hr_flags.wanderers is off.
-- THE ONLINE COUNT       hr_players_online_refresh adds them to the one row the poll reads: their accounts to `players`, their heroes
--                        to `n` and to the line of what they do, so the hover still adds up. The real numbers stay readable: the new
--                        columns wanderer_players and wanderer_heroes hold what was added (real = players - wanderer_players).
-- THE PRESENCE STRIP     hr_ground_presence lists the wanderers hunting p_hunt beside the real parties (leader name, Level, party size,
--                        no clan tag, never a friend or clan mate), in the same order and under the same cap of 6; `total` counts them.
--                        The strip's names carry no player menu (src/shell/presence-strip.js), so there is nothing to press on one.
-- NOT HERE, ON PURPOSE: leaderboards (Tyler/coordinator 2026-12-20: kept off), chat, friends, parties, town bodies, Inspect.
--
-- ── SECURITY ─────────────────────────────────────────────────────────────────
-- No new client verb, argument or grant. Nothing a wanderer is can be spent, traded, ranked or sent to another player's economy: it is
-- display text in two read-only answers. The table and the generator are revoked from every client role.
-- COST: twenty rows read once a tick fire (the refresh) and once a strip read; no index, no lock, no write but the one cache row.
-- REVERSIBLE: update public.hr_flags set enabled = false where key = 'wanderers' (both readers then add nothing); to remove it, restate the
--   two bodies from 1114 and 1045 and drop the table, the function and the two columns.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_players_online_counts(uuid[])') is null or to_regclass('public.hr_hunts') is null
     or to_regclass('public.hr_hunt_grounds') is null or to_regclass('public.hr_training_grounds') is null then
    raise exception 'PRECONDITION: apply 1114-players-online-accounts.sql and the hunt catalogues first'; end if;
  v_md5 := md5(regexp_replace(replace(pg_get_functiondef('public.hr_ground_presence(integer,text)'::regprocedure), chr(13), ''), '[[:space:]]+', ' ', 'g'));
  if v_md5 is distinct from '63b8b94192407e1e4c2d55b66c68ad69' and strpos(pg_get_functiondef('public.hr_ground_presence(integer,text)'::regprocedure), 'WANDERERS') = 0 then
    raise exception 'PIN: hr_ground_presence is neither 1045''s image nor this file''s: md5 % - another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE WANDERERS ─────────────────────────────────────────────────────────
create table if not exists public.hr_wanderers (
  id       smallint primary key check (id between 1 and 999),
  name     text not null unique check (name ~ '^[A-Za-z0-9][A-Za-z0-9 .''-]{1,18}[A-Za-z0-9]$'),
  level0   integer not null check (level0 between 1 and 200),       -- the Level on 2026-12-20
  per_day  numeric(4,2) not null check (per_day between 0 and 3),   -- Levels a day after that
  level_cap integer not null check (level_cap between 1 and 200),
  heroes   smallint not null check (heroes between 1 and 4),         -- the heroes it plays, all in one party
  keen     numeric(3,2) not null check (keen between 0 and 1),       -- how much it plays (0.5 an average player)
  late     boolean not null default false                            -- plays about five hours later in the day
);
alter table public.hr_wanderers enable row level security;
revoke all on public.hr_wanderers from public, anon, authenticated, service_role;
comment on table public.hr_wanderers is
  '1386-wanderers.sql: made-up players shown in the online count and on a ground''s presence strip (hr_wanderers_now). Display text only: no account, hero, hunt or value. Off with hr_flags.wanderers.';

-- Names in the style the beta's own players pick (handles and plain names); none is a live hero's name on 2026-12-20.
insert into public.hr_wanderers (id, name, level0, per_day, level_cap, heroes, keen, late) values
  ( 1, 'Mudlark',        14, 0.70, 60, 3, 0.60, false),
  ( 2, 'Ser Wobbles',     9, 1.00, 45, 2, 0.45, true),
  ( 3, 'Kestrel',        22, 0.50, 70, 4, 0.75, false),
  ( 4, 'Gravytrain',      6, 1.20, 40, 1, 0.35, true),
  ( 5, 'Odo Fennick',    17, 0.60, 55, 3, 0.55, false),
  ( 6, 'Nettle',         11, 0.80, 50, 2, 0.50, false),
  ( 7, 'Moggs',           4, 1.30, 35, 1, 0.30, false),
  ( 8, 'Captain Cutlet', 27, 0.45, 75, 4, 0.70, true),
  ( 9, 'Aldwyn',         19, 0.55, 60, 2, 0.50, false),
  (10, 'Sockthief',       8, 1.00, 40, 3, 0.40, true),
  (11, 'Elspeth',        13, 0.70, 55, 4, 0.55, false),
  (12, 'Big Toast',       5, 1.20, 35, 2, 0.35, true),
  (13, 'Corwin Pike',    31, 0.40, 80, 4, 0.80, false),
  (14, 'Wren Hollis',    16, 0.60, 55, 1, 0.45, false),
  (15, 'Turnip Lord',    10, 0.90, 45, 2, 0.40, true),
  (16, 'Mirela',         24, 0.50, 65, 3, 0.60, false),
  (17, 'Grubnuk',         7, 1.10, 40, 2, 0.35, true),
  (18, 'Sir Loin',       12, 0.80, 50, 3, 0.50, false),
  (19, 'Thessaly',       35, 0.35, 85, 4, 0.85, true),
  (20, 'Hobb',           18, 0.60, 60, 1, 0.45, false)
on conflict (id) do nothing;

insert into public.hr_flags (key, enabled, note) values
  ('wanderers', true, '1386-wanderers.sql: made-up parties in the online count and on the presence strip (hr_wanderers_now). Off: update public.hr_flags set enabled = false where key = ''wanderers''.')
  on conflict (key) do nothing;

create or replace function public.hr_wanderers_now(p_at timestamptz default now())
returns table (id smallint, name text, level integer, heroes integer, kind text, hunt_id text)
language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare
  -- WANDERERS (1386-wanderers.sql): who of the made-up players is on at p_at, and doing what. Same clock in, same world out.
  c_block constant int := 5400;   -- a sitting: 90 minutes
  c_job   constant int := 1800;   -- a job within it: 30 minutes
  -- how likely an average player (keen 0.5) is on, by the hour in Chicago, midnight first
  c_hour  constant numeric[] := array[.21,.15,.10,.07,.05,.05,.07,.10,.13,.15,.17,.20,.22,.22,.22,.24,.27,.31,.35,.38,.38,.36,.31,.27];
  c_day0  constant date := date '2026-12-20';
  v_epoch bigint := floor(extract(epoch from p_at))::bigint;
  v_local timestamp := p_at at time zone 'America/Chicago';
  r record; v_off bigint; v_blk bigint; v_job bigint; v_h int; v_lv int; v_roll numeric; v_kind text; v_hunt text;
begin
  if not public.hr_flag_on('wanderers') then return; end if;
  for r in select w.* from public.hr_wanderers w order by w.id loop
    v_off := (r.id::bigint * 1373) % c_block;
    v_blk := (v_epoch + v_off) / c_block;
    -- the hour this sitting started, in Chicago (a late player's day runs five hours behind)
    v_h := (extract(hour from v_local - make_interval(secs => ((v_epoch + v_off) % c_block)::int)) ::int + case when r.late then 19 else 0 end) % 24;
    if public.hr_wanderer_roll('on', r.id, v_blk) >= least(0.9, c_hour[v_h + 1] * (0.5 + r.keen)) then continue; end if;
    v_lv := least(r.level_cap, r.level0 + floor(greatest(0, (v_local::date - c_day0)) * r.per_day)::int);
    v_job := (v_epoch + v_off) / c_job;
    v_roll := public.hr_wanderer_roll('do', r.id, v_job);
    v_kind := case when v_roll < 0.64 then 'hunting' when v_roll < 0.76 then 'gathering' when v_roll < 0.86 then 'crafting'
                   when v_roll < 0.92 then 'training' when v_roll < 0.95 then 'hearth' else 'town' end;
    v_hunt := null;
    if v_kind = 'hunting' then
      -- one ground a sitting, one its Level fits
      select g.hunt_id into v_hunt from (
        select h.hunt_id, row_number() over (order by h.hunt_id) - 1 as k, count(*) over () as n
          from public.hr_hunts h join public.hr_hunt_grounds hg on hg.hunt_id = h.hunt_id
         where v_lv between h.band_min and h.band_max and hg.seats >= 2
           and h.hunt_id <> 'the_burning_tower' and h.hunt_id !~ '^unmarked_' and h.hunt_id !~ '_called$'
           and not exists (select 1 from public.hr_training_grounds t where t.hunt_id = h.hunt_id)) g
       where g.k = floor(public.hr_wanderer_roll('at', r.id, v_blk) * g.n);
      if v_hunt is null then v_kind := 'town'; end if;
    end if;
    id := r.id; name := r.name; level := v_lv; heroes := r.heroes; kind := v_kind; hunt_id := v_hunt;
    return next;
  end loop;
end $fn$;

-- a number in [0, 1) from md5 of what is rolled, the wanderer and the block: the same everywhere for one block
create or replace function public.hr_wanderer_roll(p_what text, p_id smallint, p_blk bigint)
returns numeric language sql immutable set search_path = public, pg_catalog as $fn$
  select (('x' || substr(md5('wanderer:' || p_what || ':' || p_id || ':' || p_blk), 1, 8))::bit(32)::bigint)::numeric / 4294967296
$fn$;

revoke all on function public.hr_wanderers_now(timestamptz) from public, anon, authenticated, service_role;
revoke all on function public.hr_wanderer_roll(text, smallint, bigint) from public, anon, authenticated, service_role;

-- ── §2 THE ONLINE COUNT ──────────────────────────────────────────────────────
alter table public.hr_players_online_cache add column if not exists wanderer_players integer not null default 0 check (wanderer_players >= 0);
alter table public.hr_players_online_cache add column if not exists wanderer_heroes  integer not null default 0 check (wanderer_heroes >= 0);

-- the count plus whoever of the wanderers is on now, on the line of what each does; the wanderers' own share under w_players and w_heroes
create or replace function public.hr_wanderers_add(p_counts jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  -- WANDERERS (1386-wanderers.sql): what the refresh writes, the real count first
  v jsonb := p_counts; w record;
begin
  v := v || jsonb_build_object('w_players', 0, 'w_heroes', 0);
  for w in select * from public.hr_wanderers_now(now()) loop
    v := v || jsonb_build_object('n', (v->>'n')::int + w.heroes, 'players', (v->>'players')::int + 1,
                                 w.kind, (v->>w.kind)::int + w.heroes,
                                 'w_players', (v->>'w_players')::int + 1, 'w_heroes', (v->>'w_heroes')::int + w.heroes);
  end loop;
  return v;
end $fn$;
revoke all on function public.hr_wanderers_add(jsonb) from public, anon, authenticated, service_role;

do $mig$
declare
  c_old  constant text := $o$  v := public.hr_players_online_counts(null);$o$;
  c_new  constant text := $n$  v := public.hr_players_online_counts(null);
  -- WANDERERS (1386-wanderers.sql): and the made-up players on now, their share kept beside it
  v := public.hr_wanderers_add(v);$n$;
  c_set  constant text := $o$         at = now()$o$;
  c_set2 constant text := $n$         wanderer_players = (v->>'w_players')::int, wanderer_heroes = (v->>'w_heroes')::int,
         at = now()$n$;
  v_def text;
begin
  v_def := replace(pg_get_functiondef('public.hr_players_online_refresh()'::regprocedure), chr(13), '');
  if strpos(v_def, 'WANDERERS') > 0 then return; end if;
  if (length(v_def) - length(replace(v_def, c_old, ''))) <> length(c_old) or (length(v_def) - length(replace(v_def, c_set, ''))) <> length(c_set) then
    raise exception 'PIN: hr_players_online_refresh no longer holds the two lines this file moves; re-derive'; end if;
  execute replace(replace(v_def, c_old, c_new), c_set, c_set2);
end $mig$;

-- ── §3 THE PRESENCE STRIP ────────────────────────────────────────────────────
create or replace function public.hr_ground_presence(p_slot int, p_hunt text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_cap constant int := 6;
  v_uid uuid := auth.uid(); v_lv int; v_clan uuid; v_friends uuid[]; v_blocked uuid[]; v_total int; v_list jsonb;
begin
  -- GROUND-PRESENCE (1045-ground-presence.sql): MM-20. Seen, never fought beside.
  -- WANDERERS (1386-wanderers.sql): the made-up parties hunting here are listed beside the real ones, and counted.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_hunt is null or p_hunt !~ '^[a-z0-9_]{1,64}$' then return jsonb_build_object('ok', false, 'error', 'bad_hunt'); end if;
  if not public.hr_rate_ok(v_uid, 'presence:ground', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_lv := coalesce(public.hr_level_of(v_uid, p_slot), 1);
  v_clan := (select m.clan_id from public.clan_members m where m.user_id = v_uid);
  v_friends := array(select case when f.user_lo = v_uid then f.user_hi else f.user_lo end from public.friend_links f where f.user_lo = v_uid or f.user_hi = v_uid);
  v_blocked := array(select b.blocked_id from public.chat_blocks b where b.blocker_id = v_uid
                     union select b.blocker_id from public.chat_blocks b where b.blocked_id = v_uid);
  with s as (
    select h.user_id, h.slot, coalesce(h.instance_id, h.id) as g
      from public.hunt_sessions h where h.hunt_id = p_hunt and h.ended_at is null),
  grp as (
    select s.g, count(*)::int as size,
           bool_or(coalesce(ps.presence_quiet, false)) as quiet,
           bool_or(s.user_id = v_uid) as mine,
           bool_or(s.user_id = any (v_blocked)) as blocked,
           bool_or(not public.hr_admitted(s.user_id)) as hidden,
           bool_or(s.user_id = any (v_friends)) as friend,
           bool_or(v_clan is not null and exists (select 1 from public.clan_members m where m.user_id = s.user_id and m.clan_id = v_clan)) as mate,
           (array_agg(s.user_id order by s.user_id, s.slot))[1] as u0,
           (array_agg(s.slot order by s.user_id, s.slot))[1] as s0
      from s left join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot
     group by s.g),
  shown as (
    select g.*, coalesce(p.leader_user, g.u0) as lu, coalesce(p.leader_slot, g.s0) as ls
      from grp g
      left join lateral (select pa.leader_user, pa.leader_slot from public.hunt_party_members m
                           join public.hunt_parties pa on pa.id = m.party_id and pa.closed_at is null
                          where m.user_id = g.u0 and m.slot = g.s0 limit 1) p on true
     where not g.mine and not g.quiet and not g.blocked and not g.hidden),
  ranked as (
    select sh.g::text as k, sh.lu, sh.ls, null::text as wname, sh.size, sh.friend, sh.mate, coalesce(public.hr_level_of(sh.lu, sh.ls), 1) as lv from shown sh
    union all
    select 'w' || w.id, null, null, w.name, w.heroes, false, false, w.level from public.hr_wanderers_now(now()) w
     where w.kind = 'hunting' and w.hunt_id = p_hunt)
  select (select count(*)::int from ranked),
         (select coalesce(jsonb_agg(jsonb_build_object('name', coalesce(r.wname, left(public.hr_character_name(r.lu, r.ls), 24)),
                                    'tag', case when r.lu is not null then (select c.tag from public.clan_members m join public.clans c on c.id = m.clan_id where m.user_id = r.lu) end,
                                    'size', r.size, 'level', r.lv, 'friend', r.friend, 'clan', r.mate)
                         order by (r.friend or r.mate) desc, abs(r.lv - v_lv), r.lv desc, r.k), '[]'::jsonb)
            from (select * from ranked order by (friend or mate) desc, abs(lv - v_lv), lv desc, k limit c_cap) r)
    into v_total, v_list;
  return jsonb_build_object('ok', true, 'hunt', p_hunt, 'total', v_total, 'parties', v_list);
end $fn$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) no client role reaches the table or the three helpers; the flag is on; twenty wanderers
-- (b) THE WORLD: one block reads the same twice; an evening in Chicago has more on than a small hour; every hunter is on a ground its Level
--     fits and is no Tower, training, unmarked or called ground; the flag off empties it
-- (c) THE COUNT: one refresh writes the real count plus the wanderers, and their share, and the lines still add up
-- (d) THE STRIP: a wanderer hunting a ground is on that ground's strip and in its total, by its name, Level and heroes, with no tag
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000a2e51386';
  v_sig text; v jsonb; c jsonb; v_eve int := 0; v_night int := 0; d int; w record; v_hunt text; v_name text; v_t timestamptz;
begin
  -- (a)
  foreach v_sig in array array['public.hr_wanderers_now(timestamp with time zone)', 'public.hr_wanderers_add(jsonb)', 'public.hr_wanderer_roll(text,smallint,bigint)'] loop
    if has_function_privilege('anon', v_sig::regprocedure, 'execute') or has_function_privilege('authenticated', v_sig::regprocedure, 'execute') then
      raise exception 'wanderers §4(a): a client role runs %', v_sig; end if;
  end loop;
  if has_table_privilege('authenticated', 'public.hr_wanderers', 'select') or has_table_privilege('anon', 'public.hr_wanderers', 'select') then
    raise exception 'wanderers §4(a): a client role reads the wanderers'; end if;
  if (select count(*) from public.hr_wanderers) <> 20 then raise exception 'wanderers §4(a): % wanderers, want 20', (select count(*) from public.hr_wanderers); end if;
  begin
    update public.hr_flags set enabled = true where key = 'wanderers';
    -- (b) a week of evenings (8 PM Chicago) and small hours (5 AM)
    for d in 0 .. 6 loop
      v_t := (timestamp '2026-12-21 20:00' + make_interval(days => d)) at time zone 'America/Chicago';
      v_eve := v_eve + (select count(*) from public.hr_wanderers_now(v_t))::int;
      v_night := v_night + (select count(*) from public.hr_wanderers_now(v_t - interval '15 hours'))::int;
      for w in select * from public.hr_wanderers_now(v_t) loop
        if w.kind = 'hunting' and not exists (
             select 1 from public.hr_hunts h join public.hr_hunt_grounds g on g.hunt_id = h.hunt_id
              where h.hunt_id = w.hunt_id and w.level between h.band_min and h.band_max and h.hunt_id <> 'the_burning_tower'
                and h.hunt_id !~ '^unmarked_' and h.hunt_id !~ '_called$'
                and not exists (select 1 from public.hr_training_grounds t where t.hunt_id = h.hunt_id)) then
          raise exception 'wanderers §4(b): % (Level %) hunts %, a ground it does not fit', w.name, w.level, w.hunt_id; end if;
        if w.kind not in ('hunting', 'gathering', 'crafting', 'training', 'hearth', 'town') or (w.kind = 'hunting') <> (w.hunt_id is not null) then
          raise exception 'wanderers §4(b): % reads %/%', w.name, w.kind, w.hunt_id; end if;
      end loop;
    end loop;
    if (select jsonb_agg(to_jsonb(x) order by x.id) from public.hr_wanderers_now(timestamptz '2026-12-22 02:10Z') x)
       is distinct from (select jsonb_agg(to_jsonb(x) order by x.id) from public.hr_wanderers_now(timestamptz '2026-12-22 02:10Z') x) then
      raise exception 'wanderers §4(b): one moment read two worlds'; end if;
    if v_eve < 25 or v_eve > 110 or v_night >= v_eve / 2 then
      raise exception 'wanderers §4(b): a week of evenings had % on and of small hours %; want 25..110 and under half', v_eve, v_night; end if;
    -- (c)
    update public.hr_flags set enabled = false where key = 'wanderers';
    if exists (select 1 from public.hr_wanderers_now(now())) then raise exception 'wanderers §4(b): the flag off still reads wanderers'; end if;
    perform public.hr_players_online_refresh();
    c := (select to_jsonb(x) from public.hr_players_online_cache x where x.id);
    if (c->>'wanderer_players')::int <> 0 or (c->>'wanderer_heroes')::int <> 0 then raise exception 'wanderers §4(c): the flag off still adds %', c; end if;
    update public.hr_flags set enabled = true where key = 'wanderers';
    v := public.hr_wanderers_add(public.hr_players_online_counts(null));
    perform public.hr_players_online_refresh();
    c := (select to_jsonb(x) from public.hr_players_online_cache x where x.id);
    if (c->>'wanderer_heroes')::int <> (select coalesce(sum(x.heroes), 0) from public.hr_wanderers_now(now()) x)
       or (c->>'wanderer_players')::int <> (select count(*) from public.hr_wanderers_now(now()))
       or (c->>'n')::int <> (public.hr_players_online_counts(null)->>'n')::int + (c->>'wanderer_heroes')::int
       or (c->>'players')::int <> (public.hr_players_online_counts(null)->>'players')::int + (c->>'wanderer_players')::int
       or (c->>'n')::int <> (c->>'hunting')::int + (c->>'tower')::int + (c->>'gathering')::int + (c->>'crafting')::int
                            + (c->>'training')::int + (c->>'hearth')::int + (c->>'town')::int
       or (c->>'n')::int <> (v->>'n')::int then
      raise exception 'wanderers §4(c): the refresh wrote %, the count plus the wanderers is %', c, v; end if;
    -- (d) every wanderer as keen as can be, so some party is out at any hour (a morning with none, about 1 in 20, names (d) skipped)
    update public.hr_wanderers set keen = 1, late = extract(hour from now() at time zone 'America/Chicago') between 0 and 6;
    select x.hunt_id, x.name into v_hunt, v_name from public.hr_wanderers_now(now()) x where x.kind = 'hunting' order by x.id limit 1;
    if v_hunt is null then raise notice 'wanderers §4(d): nobody hunting at this moment - the strip arm skipped'; end if;
    if v_hunt is not null then
      insert into auth.users (id) values (c_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (c_u, 'wanderers §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u::text, true);
      v := public.hr_ground_presence(0, v_hunt);
      if coalesce(v->>'ok', '') <> 'true' or (v->>'total')::int < (select count(*) from public.hr_wanderers_now(now()) x where x.kind = 'hunting' and x.hunt_id = v_hunt)
         or (not exists (select 1 from jsonb_array_elements(v->'parties') p where p->>'name' = v_name and p->'tag' = 'null'::jsonb
                           and (p->>'size')::int = (select x.heroes from public.hr_wanderers_now(now()) x where x.name = v_name)
                           and (p->>'level')::int = (select x.level from public.hr_wanderers_now(now()) x where x.name = v_name))
             and jsonb_array_length(v->'parties') < 6) then
        raise exception 'wanderers §4(d): % hunts % and the strip read %', v_name, v_hunt, v; end if;
      update public.hr_flags set enabled = false where key = 'wanderers';
      v := public.hr_ground_presence(0, v_hunt);
      if exists (select 1 from jsonb_array_elements(v->'parties') p where p->>'name' = v_name) then
        raise exception 'wanderers §4(d): the flag off still lists %', v_name; end if;
      perform set_config('request.jwt.claim.sub', '', true);
    end if;
    raise exception using errcode = 'HR9A9', message = '1386-wanderers §4 complete - rolling back';
  exception when sqlstate 'HR9A9' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if not (select enabled from public.hr_flags where key = 'wanderers') or (select keen from public.hr_wanderers where id = 19) <> 0.85 then
    raise exception 'wanderers §4: a probe change leaked'; end if;
  raise notice 'wanderers: twenty made-up players, on by the hour in Chicago, in the online count and on the presence strip';
end $chk$;
