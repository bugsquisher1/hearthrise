-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2380-death-scrolls.sql — THE SCROLL OF WRONGFUL DEATH: WHAT ONE DEATH COST A HERO, GIVEN BACK WHEN ITS OWNER USES IT.
--
-- STATUS: supabase/migration-notes/2380-death-scrolls.sql.json (STAGED until the Coordinator applies it). ON THE PRE-EA SECURITY LIST.
-- ORDER: the sequence in this file's name: after 2070-gm-lock.sql, 2072-gm-record.sql (hr_gm_powers) and 2073-gm-return.sql (hr_gm_own_account, and the
--   hr_notices_view this restates).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
--
-- WHO SAID SO: the owner, 2026-12-24: when the game caused a death, "give them a scroll to use to give them everything lost on that death", and a Game Master
--   tool to "Give to all players who died in the last 24 hours".
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_gm_deaths(hours, taking)            the deaths of the last so many hours that cost something, each with what it cost and its scroll: first those a press can
--                                          still name (no scroll yet; when `taking`, an unused one), newest first, and how many of these the page leaves out
--   hr_gm_scroll_give(deaths, reason, idem)   one scroll for each of the deaths named. Verb `scroll_give`.
--   hr_gm_scroll_take(deaths, reason, idem)   the unused scrolls of the deaths named, taken back. Verb `scroll_take`.
--   hr_scroll_use(slot, id)                the PLAYER uses its hero's scroll: the Level XP, the skill XP and the Blessing that death took. Answers the envelope.
--   hr_scroll_seen(slot)                   the PLAYER closes the line that told of new scrolls. Answers the envelope.
--
-- ── THE BOUNDS ───────────────────────────────────────────────────────────────
-- - No amount is typed in or sent: a scroll is the server's own death event and the ledger row of the Blessing that death used, copied when it is given.
-- - One death makes one scroll, ever (a unique key), and a scroll is used once. One taken back unused can be given again.
-- - It is a row, never an item: nothing can trade, sell, store or drop it. Only the hero that died can use it, and not while it hunts or trains.
-- - A death of the last 30 days that cost something. 500 a press, 20 presses a UTC day, a new code and a reason each. The caller names the deaths it was
--   shown, so what is given is what was read.
-- - Never to a Game Master account, nor to a player account of the same person (hr_gm_own_account).
-- - A hero holds one Blessing. Used while it holds one, a scroll gives its XP and stays, with its own Blessing in it, until the hero can take that one.
--   No gold moves, ever.
--
-- ── CONCURRENCY ──────────────────────────────────────────────────────────────
-- A use takes the hero's own lock (hr_hunt_lock), then its scroll: the order of a hunt's start and of hr_blessing_buy. Two presses wait on
-- the first, and the second reads the scroll used and answers the same envelope. A use and a take back wait on the scroll's row.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Three calls for one account, behind the lock. Two calls for every player that read no value from it: a hero's slot, and which of its own scrolls.
-- COST: one partial index entry a death. The envelope's `notices` reads one more partial index, empty but for the scrolls not yet used.
-- REVERSIBLE: drop the functions, the index and the table, restate 2073's hr_notices_view.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $pre$
declare v_md5 text;
begin
  if to_regclass('public.hr_gm_powers') is null or to_regprocedure('public.hr_gm_own_account(uuid)') is null then
    raise exception '2380: apply 2072-gm-record.sql and 2073-gm-return.sql first'; end if;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_notices_view(uuid,integer)');
  if v_md5 is null or v_md5 not in ('44ebb83afd9c71e91bbaf1b44b39211d', 'c48d505a2f596ea87f0deff6eb78bfe3') then
    raise exception 'PIN: hr_notices_view is neither 2073''s body nor this file''s (md5 %): another file moved it', v_md5; end if;
end $pre$;

-- ── §1 THE SCROLLS ───────────────────────────────────────────────────────────
create table if not exists public.hr_death_scrolls (
  id         bigint      generated always as identity primary key,
  user_id    uuid        not null,
  slot       int         not null,
  event_id   bigint      not null unique,
  died_at    timestamptz not null,
  hunt_id    text        not null,
  monster    text,
  xp         jsonb       not null default '{}'::jsonb check (jsonb_typeof(xp) = 'object'),
  blessing   boolean     not null default false,
  level_from int,
  level_to   int,
  given_at   timestamptz not null default clock_timestamp(),
  seen_at    timestamptz,
  xp_at      timestamptz,
  used_at    timestamptz,
  taken_at   timestamptz,
  check (used_at is null or (taken_at is null and xp_at is not null)),
  constraint hr_death_scrolls_hero_fk foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
create index if not exists hr_death_scrolls_held on public.hr_death_scrolls (user_id, slot) where used_at is null and taken_at is null;
create index if not exists hunt_session_events_deaths on public.hunt_session_events (at) where type = 'death';
alter table public.hr_death_scrolls enable row level security;
comment on table public.hr_death_scrolls is '2380-death-scrolls.sql: one row a death the Game Master gave a scroll for, with what that death cost. Written by hr_gm_scroll_give and hr_gm_scroll_take; xp_at (its XP given), used_at (all of it given) and seen_at by its owner (hr_scroll_use, hr_scroll_seen).';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_death_scrolls', 'user_id', 'fk', 'withheld', '{}', '{}', 'What a hero''s deaths cost, held for giving back. The ledger, which is exported, carries the same movement. Goes with the hero by its foreign key.')
on conflict do nothing;
insert into public.hr_gm_risky_verbs (verb, why) values ('scroll_give', 'gives players the XP their deaths cost'), ('scroll_take', 'takes unused scrolls back from players')
on conflict (verb) do update set why = excluded.why;
insert into public.hr_gm_powers (power, verbs, per_day, ord) values ('scroll', '{scroll_give}', 20, 9)
on conflict (power) do update set verbs = excluded.verbs, per_day = excluded.per_day, ord = excluded.ord;

-- WHAT A PLAYER READS. RESTATED WHOLE from 2073: the same notices, and after them this account's own scrolls until they are used. A page that does not know
-- the kind leaves it out, and reads the notices before it as it did.
create or replace function public.hr_notices_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return (select jsonb_agg(y.j order by y.kind desc, y.id desc) from (
    (select n.kind, n.id, jsonb_build_object('id', n.id, 'kind', n.kind, 'state', n.state, 'words', n.words, 'starts', n.starts_at,
                                      'until', n.starts_at + make_interval(mins => n.minutes), 'changed', n.changed_at) as j
      from (select * from public.hr_gm_notices x
           where x.in_game and x.changed_at > now() - interval '16 days'
             and case when x.state = 'on' and x.kind = 'notice' then x.starts_at + make_interval(mins => x.minutes) > now()
                      when x.state = 'on' then x.starts_at < now() + interval '7 days' and x.starts_at + make_interval(mins => x.minutes) > now() - interval '6 hours'
                      else x.kind = 'shutdown' and x.changed_at > now() - interval '10 minutes' end
           order by x.id desc limit 4) n)
    union all
    -- GM-RETURN (2073-gm-return.sql)
    (select 'returned', r.id, jsonb_build_object('id', r.id, 'kind', 'returned', 'state', case when r.undone_at is null then 'on' else 'canceled' end, 'item', r.item_id, 'qty', r.qty,
                                      'gold', r.gold, 'changed', coalesce(r.undone_at, r.at))
      from public.hr_gm_returns r where r.user_id = p_user and r.seen_at is null order by r.id desc limit 3)
    union all
    -- DEATH-SCROLLS (2380-death-scrolls.sql): '' sorts after every other kind
    (select '', s.id, jsonb_build_object('id', s.id, 'kind', 'scroll', 'slot', s.slot, 'name', public.hr_character_name(s.user_id, s.slot), 'died', s.died_at, 'hunt', s.hunt_id, 'monster', s.monster,
                                      'xp', case when s.xp_at is null then s.xp else '{}'::jsonb end, 'blessing', s.blessing, 'level_from', s.level_from, 'level_to', s.level_to, 'seen', s.seen_at is not null, 'changed', s.given_at)
      from public.hr_death_scrolls s where s.user_id = p_user and s.used_at is null and s.taken_at is null order by s.id limit 60)) y);
end $fn$;

-- ── §2 THE DEATHS ────────────────────────────────────────────────────────────
-- One death as the server recorded it: what it took from the hero, and whether a Blessing went with it. No row for one that cost nothing, one older than
-- 30 days (the ledger's own window) or an event that is no death.
create or replace function public.hr_death_cost(p_event bigint)
returns table (user_id uuid, slot int, died_at timestamptz, hunt_id text, monster text, xp jsonb, blessing boolean, level_from int, level_to int)
language sql stable security definer set search_path = public, pg_catalog as $fn$
  select d.* from (
    select h.user_id, h.slot, e.at, h.hunt_id, nullif(e.data->>'monster', ''),
           (select coalesce(jsonb_object_agg(x.key, (x.value #>> '{}')::bigint), '{}'::jsonb) from jsonb_each(case when jsonb_typeof(e.data->'xp_lost') = 'object' then e.data->'xp_lost' else '{}'::jsonb end) x
             where x.value #>> '{}' ~ '^[1-9][0-9]{0,14}$' and x.key ~ '^[a-z_]{1,32}$') as xp,
           exists (select 1 from public.player_ledger l where l.session_id = h.id and l.user_id = h.user_id and l.slot = h.slot and l.intent = 'blessing_used'
                    and l.at >= e.at and l.at < e.at + interval '2 days') as blessing,
           case when jsonb_typeof(e.data->'level_from') = 'number' then (e.data->>'level_from')::int end, case when jsonb_typeof(e.data->'level_to') = 'number' then (e.data->>'level_to')::int end
      from public.hunt_session_events e join public.hunt_sessions h on h.id = e.session_id
     where e.id = p_event and e.type = 'death' and e.at > now() - interval '30 days') d
   where d.xp <> '{}'::jsonb or d.blessing
$fn$;

create or replace function public.hr_gm_deaths(p_hours int, p_taking boolean)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_page constant int := 500; c_want constant text := case when p_taking then 'given' else 'new' end; v_uid uuid := auth.uid(); v_no jsonb; v_rows jsonb; v_rest int;
begin
  v_no := public.hr_gm_open(v_uid, 'deaths', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_hours is null or p_hours < 1 or p_hours > 720 then
    return public.hr_gm_close(v_uid, 'deaths', null, null, null, null, jsonb_build_object('ok', false, 'error', 'bad_time')); end if;
  with died as materialized (
    select e.id, c.* from public.hunt_session_events e cross join lateral public.hr_death_cost(e.id) c
     where e.type = 'death' and e.at > now() - make_interval(hours => p_hours)),
  own as (select u.user_id, public.hr_gm_own_account(u.user_id) as own from (select distinct d.user_id from died d) u),
  told as (select d.*, case when s.used_at is not null then 'used' when s.id is not null and s.taken_at is null then 'given' when o.own then 'own' else 'new' end as state
             from died d join own o on o.user_id = d.user_id left join public.hr_death_scrolls s on s.event_id = d.id),
  -- the ones a press can still name stand first: with more than a page of them, the next page is there once these are done
  put as (select t.*, row_number() over (order by (t.state = c_want) desc, t.died_at desc, t.id desc) as n from told t)
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'at', p.died_at, 'player', p.user_id, 'hero', public.hr_character_name(p.user_id, p.slot), 'hunt', p.hunt_id, 'monster', p.monster,
           'xp', p.xp, 'blessing', p.blessing, 'level_from', p.level_from, 'level_to', p.level_to, 'state', p.state) order by p.n) filter (where p.n <= c_page), '[]'::jsonb),
         count(*) filter (where p.n > c_page and p.state = c_want)
    into v_rows, v_rest from put p;
  return public.hr_gm_close(v_uid, 'deaths', null, null, null, null, jsonb_build_object('ok', true, 'rest', v_rest, 'rows', v_rows));
end $fn$;

-- ── §3 GIVE, TAKE BACK, USE ──────────────────────────────────────────────────
-- What a press names, in one order and once each; null for a list the page could not have sent. The print of it tells one press from another.
create or replace function public.hr_gm_scroll_asked(p_deaths bigint[])
returns bigint[] language sql immutable set search_path = public, pg_catalog as $fn$
  select case when cardinality(p_deaths) between 1 and 500 then (select array_agg(distinct x order by x) from unnest(p_deaths) x where x is not null) end
$fn$;

create or replace function public.hr_gm_scroll_give(p_deaths bigint[], p_reason text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_day constant int := 20; c_verb constant text := 'scroll_give';
  v_uid uuid := auth.uid(); v_no jsonb; v_reason text := public.hr_gm_reason(p_reason); v_ids bigint[] := public.hr_gm_scroll_asked(p_deaths); v_for text := md5(v_ids::text); v_err text; v_more jsonb := '{}'::jsonb;
  v_given int; v_players int; v_all jsonb;
begin
  v_no := public.hr_gm_open(v_uid, c_verb, null, null, p_reason, p_idem);
  -- a key that already answered for other deaths gives nothing: it may not read as a yes
  if v_no->>'ok' = 'true' and v_no->>'for' is distinct from v_for then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_ids is null then v_err := 'no_deaths';
  elsif v_reason is null then v_err := 'needs_reason';
  elsif (select count(*) from public.hr_gm_log g where g.actor = v_uid and g.verb = c_verb and g.outcome = 'ok' and g.at >= public.hr_utc_day_start(now())) >= c_day then
    v_err := 'day_limit'; v_more := jsonb_build_object('per_day', c_day);
  end if;
  if v_err is null then
    with cost as (select i.id as event_id, c.* from unnest(v_ids) i(id) cross join lateral public.hr_death_cost(i.id) c),
    may as (select u.user_id from (select distinct c.user_id from cost c) u where not public.hr_gm_own_account(u.user_id)),
    put as (
      insert into public.hr_death_scrolls as s (user_id, slot, event_id, died_at, hunt_id, monster, xp, blessing, level_from, level_to)
        select c.user_id, c.slot, c.event_id, c.died_at, c.hunt_id, c.monster, c.xp, c.blessing, c.level_from, c.level_to from cost c join may m on m.user_id = c.user_id order by c.event_id
      on conflict (event_id) do update set taken_at = null, seen_at = null, given_at = clock_timestamp() where s.taken_at is not null and s.used_at is null
      returning s.user_id, s.slot)
    select count(*), count(distinct p.user_id), coalesce(jsonb_agg(distinct jsonb_build_array(p.user_id, p.slot)), '[]'::jsonb) into v_given, v_players, v_all from put p;
    if v_given = 0 then v_err := 'no_deaths'; end if;
  end if;
  if v_err is not null then return public.hr_gm_close(v_uid, c_verb, null, null, v_reason, p_idem, jsonb_build_object('ok', false, 'error', v_err) || v_more); end if;
  -- every hero of those accounts open on a screen reads itself: the line and the scroll are in its next answer
  perform public.hr_hero_nudge(h.user_id, h.slot) from public.player_state h where h.user_id in (select (e->>0)::uuid from jsonb_array_elements(v_all) e);
  return public.hr_gm_close(v_uid, c_verb, null, null, v_reason, p_idem, jsonb_build_object('ok', true, 'for', v_for, 'given', v_given, 'players', v_players, 'left', cardinality(v_ids) - v_given));
end $fn$;

create or replace function public.hr_gm_scroll_take(p_deaths bigint[], p_reason text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'scroll_take';
  v_uid uuid := auth.uid(); v_no jsonb; v_reason text := public.hr_gm_reason(p_reason); v_ids bigint[] := public.hr_gm_scroll_asked(p_deaths); v_for text := md5(v_ids::text); v_err text; v_taken int; v_users uuid[];
begin
  v_no := public.hr_gm_open(v_uid, c_verb, null, null, p_reason, p_idem);
  if v_no->>'ok' = 'true' and v_no->>'for' is distinct from v_for then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_ids is null then v_err := 'no_scrolls';
  elsif v_reason is null then v_err := 'needs_reason';
  else
    with gone as (update public.hr_death_scrolls s set taken_at = clock_timestamp() where s.event_id = any (v_ids) and s.used_at is null and s.taken_at is null returning s.user_id)
    select count(*), array_agg(distinct g.user_id) into v_taken, v_users from gone g;
    if v_taken = 0 then v_err := 'no_scrolls'; end if;
  end if;
  if v_err is not null then return public.hr_gm_close(v_uid, c_verb, null, null, v_reason, p_idem, jsonb_build_object('ok', false, 'error', v_err)); end if;
  perform public.hr_hero_nudge(h.user_id, h.slot) from public.player_state h where h.user_id = any (v_users);
  return public.hr_gm_close(v_uid, c_verb, null, null, v_reason, p_idem, jsonb_build_object('ok', true, 'for', v_for, 'taken', v_taken));
end $fn$;

-- THE PLAYER uses it. While the hero holds a Blessing the scroll gives its XP and keeps its own Blessing for a later press. A repeat of a press whose answer was lost finds the scroll used and answers the same envelope: nothing moves twice.
create or replace function public.hr_scroll_use(p_slot int, p_id bigint)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; s public.hr_death_scrolls%rowtype; k record; v_blessed boolean := false;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'scroll_use', 30, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  select * into s from public.hr_death_scrolls d where d.id = p_id and d.user_id = v_uid and d.slot = p_slot for update;
  if s.id is null or s.taken_at is not null then return public.hr_note_rejection('scroll_use', p_slot, jsonb_build_object('ok', false, 'error', 'no_scroll')); end if;
  if s.used_at is not null then return public.hr_state_of(v_uid, p_slot); end if;
  -- a hunt's numbers were drawn from the hero as it set out
  v_no := public.hr_hunt_open_refusal('scroll_use', v_uid, p_slot);
  if v_no is not null then return v_no; end if;
  if public.hr_playing(v_uid, p_slot) then return public.hr_note_rejection('scroll_use', p_slot, jsonb_build_object('ok', false, 'error', 'hero_busy')); end if;
  if s.blessing then
    insert into public.player_blessings (user_id, slot, tier, paid, bought_at) values (v_uid, p_slot, 1, 0, now()) on conflict (user_id, slot, tier) do nothing;
    v_blessed := found;
  end if;
  -- its XP was given before and the hero still holds a Blessing: there is nothing to give yet
  if s.xp_at is not null and not v_blessed then return public.hr_state_of(v_uid, p_slot); end if;
  update public.hr_death_scrolls d set xp_at = coalesce(d.xp_at, clock_timestamp()), seen_at = coalesce(d.seen_at, clock_timestamp()),
         used_at = case when v_blessed or not d.blessing then clock_timestamp() end where d.id = s.id;
  if s.xp_at is null then
    update public.player_state h set level_xp = h.level_xp + coalesce((s.xp->>'level')::bigint, 0) where h.user_id = v_uid and h.slot = p_slot;
    for k in select e.key as skill, e.value::bigint as n from jsonb_each_text(s.xp) e where e.key <> 'level' order by 1 loop
      update public.player_skills p set xp = p.xp + k.n where p.user_id = v_uid and p.slot = p_slot and p.skill_id = k.skill;
      if not found then raise exception '2380: the hero has no skill %', k.skill; end if;
    end loop;
  end if;
  update public.player_state h set version = h.version + 1 where h.user_id = v_uid and h.slot = p_slot;
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values (v_uid, p_slot, 'admin', 'death_scroll:' || s.id, 0, 0, 0, 0, 0,
            jsonb_build_object('reason', 'death_scroll', 'scroll', s.id, 'death', s.event_id, 'died_at', s.died_at, 'xp', case when s.xp_at is null then s.xp else '{}'::jsonb end,
                               'blessing', case when v_blessed then 'given' when s.blessing then 'kept' else 'none' end));
  perform public.hr_hero_nudge(h.user_id, h.slot) from public.player_state h where h.user_id = v_uid and h.slot <> p_slot;
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- THE PLAYER closes the line. Its own account alone; the scrolls stay.
create or replace function public.hr_scroll_seen(p_slot int)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'scroll_seen', 20, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  update public.hr_death_scrolls d set seen_at = clock_timestamp() where d.user_id = v_uid and d.seen_at is null and d.used_at is null and d.taken_at is null;
  return public.hr_state_of(v_uid, p_slot);
end $fn$;

-- ── §4 GRANTS, THE CLIENT BASELINE AND THE WALL ──────────────────────────────
do $grants$
declare r record; f text;
begin
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    execute format('revoke all on public.hr_death_scrolls from %I', r.rolname);
    execute format('revoke all on sequence public.hr_death_scrolls_id_seq from %I', r.rolname);
  end loop;
  foreach f in array array['public.hr_notices_view(uuid,integer)', 'public.hr_death_cost(bigint)', 'public.hr_gm_scroll_asked(bigint[])', 'public.hr_gm_deaths(integer,boolean)', 'public.hr_gm_scroll_give(bigint[],text,uuid)',
                           'public.hr_gm_scroll_take(bigint[],text,uuid)', 'public.hr_scroll_use(integer,bigint)', 'public.hr_scroll_seen(integer)'] loop
    execute 'revoke execute on function ' || f || ' from public';
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      execute format('revoke execute on function %s from %I', f, r.rolname);
    end loop;
  end loop;
  grant execute on function public.hr_gm_deaths(int, boolean) to authenticated;
  grant execute on function public.hr_gm_scroll_give(bigint[], text, uuid) to authenticated;
  grant execute on function public.hr_gm_scroll_take(bigint[], text, uuid) to authenticated;
  grant execute on function public.hr_scroll_use(int, bigint) to authenticated;
  grant execute on function public.hr_scroll_seen(int) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_deaths', 'hr_gm_scroll_give', 'hr_gm_scroll_take', 'hr_scroll_use', 'hr_scroll_seen');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_deaths', 'p_hours integer, p_taking boolean', 'authenticated', 'added 2380-death-scrolls.sql: the deaths of the last so many hours and what each cost; refuses anyone but an unlocked GM account; journalled'),
  ('hr_gm_scroll_give', 'p_deaths bigint[], p_reason text, p_idem uuid', 'authenticated',
   'added 2380-death-scrolls.sql: XP - one scroll for each recorded death named, once a death; refuses anyone but an unlocked GM account with a new code; twenty presses a day; never to the GM''s own accounts'),
  ('hr_gm_scroll_take', 'p_deaths bigint[], p_reason text, p_idem uuid', 'authenticated', 'added 2380-death-scrolls.sql: unused scrolls taken back; refuses anyone but an unlocked GM account with a new code'),
  ('hr_scroll_use', 'p_slot integer, p_id bigint', 'authenticated', 'added 2380-death-scrolls.sql: XP and MONEY - the caller''s own scroll, once: the XP and Blessing one recorded death took from that hero; no amount is sent; refused while it plays; answers the envelope'),
  ('hr_scroll_seen', 'p_slot integer', 'authenticated', 'added 2380-death-scrolls.sql: the caller closes the line about its own new scrolls; moves no value; answers the envelope');
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_gm_deaths', 'the powers'), ('hr_gm_scroll_give', 'the powers'), ('hr_gm_scroll_take', 'the powers')
on conflict (rpc) do update set why = excluded.why;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the grants are exact. (b) a stranger is refused, and uses nobody else's scroll. (c) one death makes one scroll, and a use gives back exactly what the
-- death took, once. (d) the line is its owner's.
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000238001'; c_p constant uuid := '000000c9-0000-4000-a000-000000238002'; c_s constant uuid := '000000c9-0000-4000-a000-000000238003'; c_q constant uuid := '000000c9-0000-4000-a000-000000238004';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; f text; v_role text; v jsonb; v_h uuid; v_e bigint; v_id bigint; v_gm jsonb; v_skill text; v_xp0 bigint;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_table_privilege(v_role, 'public.hr_death_scrolls', 'select,insert,update,delete,truncate') then raise exception '2380 §5(a): % reaches hr_death_scrolls', v_role; end if;
    foreach f in array array['hr_gm_deaths(integer,boolean)', 'hr_gm_scroll_give(bigint[],text,uuid)', 'hr_gm_scroll_take(bigint[],text,uuid)', 'hr_scroll_use(integer,bigint)', 'hr_scroll_seen(integer)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2380 §5(a): % and % are wrong', v_role, f; end if;
    end loop;
    foreach f in array array['hr_death_cost(bigint)', 'hr_gm_scroll_asked(bigint[])', 'hr_notices_view(uuid,integer)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') then raise exception '2380 §5(a): % may call %', v_role, f; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_gm), (c_p), (c_q) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2380 §5 probe'), (c_p, '2380 §5 probe'), (c_q, '2380 §5 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2380 §5 probe') on conflict do nothing;
    insert into public.player_state (user_id, slot, level_xp) values (c_p, 0, 5000), (c_q, 0, 5000);
    select min(d.skill_id) into v_skill from public.hr_skills d;
    insert into public.player_skills (user_id, slot, skill_id, xp) values (c_p, 0, v_skill, 700) on conflict (user_id, slot, skill_id) do update set xp = 700;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
      values (c_p, 0, 'mosslight_glade', now() - interval '2 hours', now() - interval '2 hours', now(), now(), now(), 'died') returning id into v_h;
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (v_h, c_p, 0, 'death', now() - interval '1 hour', jsonb_build_object('monster', 'probe', 'xp_lost', jsonb_build_object('level', 300, v_skill, 40), 'level_from', 9, 'level_to', 9)) returning id into v_e;
    insert into public.player_ledger (user_id, slot, kind, intent, meta, session_id) values (c_p, 0, 'hunt', 'blessing_used', '{"tiers":[1]}', v_h);
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_s);
    update public.hr_gm_lock set tools_on = true, factors = array[c_s] where id;
    perform set_config('request.path', '/rpc/hr_gm_scroll_give', true);
    v_gm := json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s, 'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)));
    -- (b)
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated')::text, true);
    if public.hr_gm_scroll_give(array[v_e], 'mine', gen_random_uuid())->>'error' is distinct from 'refused' or public.hr_gm_deaths(24, false)->>'error' is distinct from 'refused'
       or public.hr_gm_scroll_take(array[v_e], 'mine', gen_random_uuid())->>'error' is distinct from 'refused' then raise exception '2380 §5(b): a stranger got through'; end if;
    -- (c)
    insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_s, clock_timestamp() + interval '10 minutes', 0);
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', v_gm::text, true);
    v := public.hr_gm_scroll_give(array[v_e, v_e], 'a fault in the game', gen_random_uuid());
    if v->>'ok' is distinct from 'true' or v->>'given' <> '1' then raise exception '2380 §5(c): a give was answered %', v; end if;
    update public.hr_gm_unlocks set spent_at = 0 where user_id = c_gm;
    if public.hr_gm_scroll_give(array[v_e], 'again', gen_random_uuid())->>'error' is distinct from 'no_deaths' then raise exception '2380 §5(c): one death made two scrolls'; end if;
    v := public.hr_notices_view(c_p, 0);
    if v->-1->>'kind' is distinct from 'scroll' or public.hr_notices_view(c_q, 0) @> '[{"kind":"scroll"}]'::jsonb then raise exception '2380 §5(d): the line reads %', v; end if;
    v_id := (v->-1->>'id')::bigint;
    perform set_config('request.jwt.claim.sub', c_q::text, true), set_config('request.jwt.claims', json_build_object('sub', c_q, 'role', 'authenticated')::text, true);
    if public.hr_scroll_use(0, v_id)->>'error' is distinct from 'no_scroll' then raise exception '2380 §5(b): another player used it'; end if;
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated')::text, true);
    perform public.hr_scroll_use(0, v_id), public.hr_scroll_use(0, v_id);
    select h.level_xp into v_xp0 from public.player_state h where h.user_id = c_p;
    if v_xp0 <> 5300 or (select p.xp from public.player_skills p where p.user_id = c_p and p.skill_id = v_skill) <> 740 or (select count(*) from public.player_blessings b where b.user_id = c_p) <> 1 then
      raise exception '2380 §5(c): a use left Level XP at %', v_xp0; end if;
    if public.hr_notices_view(c_p, 0) @> '[{"kind":"scroll"}]'::jsonb then raise exception '2380 §5(d): a used scroll stays'; end if;
    raise exception using errcode = 'HRM80', message = '2380 §5 complete - rolling back';
  exception when sqlstate 'HRM80' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2380 §5: a probe row stayed'; end if;
end $chk$;
