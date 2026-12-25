-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2060-gm-events.sql — THE EVENTS PAGE: A GAME MASTER SCHEDULES, MOVES AND STOPS A LIVE EVENT.
--
-- STATUS: supabase/migration-notes/2060-gm-events.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1043-hearthrise.sql, 1326-player-reports.sql, 1369-party-guide.sql and
--   1583-ground-weekends.sql, and after the live events' catalogue it runs beside (1915, or a later file of tools/gen-live-events.mjs).
-- APPLY 2070-gm-lock.sql STRAIGHT AFTER THIS FILE, in the same sitting: the two are one step. This file says so when it is applied without it.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check.
-- Tyler 2026-12-24: an event controller on the GM account, "so i dont have to use you / tokens all the time".
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- Three calls, each through hr_gm_open / hr_gm_close (2027-03-13-gm-tools.sql), so anyone but a Game Master is answered `refused` before an
-- argument is read. What a Game Master's call did, or why it was refused, is a row of hr_gm_log. Left out, and changing nothing: a call past the
-- minute's bound, one with no session or no key, and a stranger's past the door's own bound:
--   hr_gm_event_list()                                 what is on, coming and past, the catalogue's own windows, the rules (verb `events`)
--   hr_gm_event_make(type, pm, ground, starts, ends, name, said, decor, check, idem)
--                                                      schedule one; with `check` true it judges the form and writes nothing (`event_check`)
--   hr_gm_event_end(event, ends, idem)                 stop it (ends null), cancel one that has not started, or move its end
-- An event is +10% to +25% Level XP on every hunt, or +10% to +25% Rare Drop Chance on one ground; 1 hour to 14 days; at most one at a time.
--
-- ── ITS OWN TABLE ────────────────────────────────────────────────────────────
-- hr_gm_events, never hr_live_events: a catalogue file deletes and rewrites that table whole, so a page event there would vanish with the next
-- one. Neither can overwrite the other: a page event's id is `gm_<n>`, and hr_live_events now refuses an id that starts so (the generator too).
-- NEVER TWO AT ONCE, held four ways: hr_gm_events_one_at_a_time (an exclusion constraint) between page events; hr_gm_event_clash in both calls
-- against the catalogue; hr_live_events_gm_clash (a deferred trigger) refuses a catalogue file whose rows would run into a page event still to
-- finish, naming it; and hr_live_xp_windows' cap (+25%) stands behind all three. A world boss moves no number, so he may stand beside one.
--
-- ── XP ALREADY PAID NEVER MOVES ──────────────────────────────────────────────
-- The settle pays each kill by the kill's own time from the windows it reads (1043, 1583). So:
--   * a start and an end can only be set to an instant that has not come: the first whole minute at least 40 seconds away, past every kill a
--     settle has paid and every swing a page has been shown (now + 34 s, 1052-settle-flush.sql). hr_gm_event_lock holds it by trigger too.
--   * once an event is over its row never changes and is never deleted, so a hunt settled hours later is paid the bonus for its kills inside
--     the window and nothing for those outside, whatever was extended or stopped since.
-- THE SWITCH IS THE BLUNT WAY: turning event_xp_bonus off drops the bonus from every kill not settled yet. Stop on the page doesn't.
--
-- ── ITS WORDS REACH PLAYERS WITH NO RELEASE ──────────────────────────────────
-- The name and an optional line ({en, pt-BR, pl-PL}; English is required) are the server's row, handed out in the envelope's live_events
-- section (hr_live_events_view). The client's own packs hold the sentences around them. System says the start, a moved end, and the end.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Three new client calls. Worst case: a player reaches one. hr_gm_open is each one's first statement, on auth.uid() alone (no account argument);
-- the wall's door (hr_gm_wall_allow) and the grants stand beside it. The table has no grant and no policy. A Game Master's session in the wrong
-- hands is held to +25%, 14 days, 10 unfinished events and 30 changes a UTC day, pages at the day's bound, and never touches gold, items or a hero.
-- ON THE PRE-EA SECURITY LIST: it moves Level XP (a ranked board) and how often a tradeable Rare drops.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- No statement added to a settle: the two window reads look at one more small table inside the query they already run, after the switch's early out.
-- EDGE: none. The engine reads the same `live_xp` and `live_finds`.
-- REVERSIBLE: stop every event on the page first, then restate the four bodies from 1043 and 1583, drop the trigger on hr_live_events, the
--   functions and the table. Dropping the table while a hunt from inside an event is unsettled drops its bonus.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS: each body this file restates is the one it was written over, or this file's own (a second apply) ──
do $pre$
declare r record; v_md5 text;
begin
  if to_regprocedure('public.hr_gm_open(uuid,text,uuid,integer,text,uuid)') is null
     or to_regprocedure('public.hr_gm_close(uuid,text,uuid,integer,text,uuid,jsonb)') is null
     or to_regclass('public.hr_gm_wall_allow') is null then
    raise exception '2060: the Game Master tools (2027-03-13-gm-tools.sql) are not here'; end if;
  if to_regprocedure('public.hr_chat_clean(text)') is null or to_regprocedure('public.hr_chat_mask(text)') is null
     or to_regprocedure('public.hr_name_blocked(text)') is null or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null
     or to_regprocedure('public.hr_live_event_windows(text,timestamp with time zone,timestamp with time zone)') is null then
    raise exception '2060: chat''s helpers or the live events are missing'; end if;
  if not exists (select 1 from public.hr_live_event_types where type_id = 'xp_bonus' and dial = 'xpPm')
     or not exists (select 1 from public.hr_live_event_types where type_id = 'ground_finds' and dial = 'findPm') then
    raise exception '2060: the live events'' catalogue holds no xp_bonus or no ground_finds'; end if;
  for r in select * from (values
    ('public.hr_live_xp_windows(uuid,text,timestamp with time zone,timestamp with time zone)', 'afb90b544f525653225e254cafe0c033', 'd39743cc914e546e3109d42aca81a750'),
    ('public.hr_live_find_windows(uuid,text,timestamp with time zone,timestamp with time zone)', '5a9d29900c1c9a48dcc84b28dd64b0f9', '999b6500e5c61a0fd7357afca044d7a9'),
    ('public.hr_live_events_view(uuid,integer)', 'c812c1585787d392bc9857ed0653b025', '961bd45643af3ffda5dcb450c309a5b7'),
    ('public.hr_live_events_announce(timestamp with time zone)', '3f51a2515ec8499fe00c475f94818f3c', '716ac0b87e4235b7606a57240d1a77f2')) t(fn, pre, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure(r.fn);
    if v_md5 is null or v_md5 not in (r.pre, r.own) then
      raise exception 'PIN: % is neither the body this file was written over nor its own (md5 %): another file moved it', r.fn, v_md5; end if;
  end loop;
end $pre$;

-- ── §1 THE TABLE: server-only, never deleted ─────────────────────────────────
-- No account id: who did what is hr_gm_log's. A cancelled event has ends_at = starts_at (an empty range: it clashes with nothing, no reader lists it).
create table if not exists public.hr_gm_events (
  id        bigint      generated always as identity primary key,
  event_id  text        generated always as ('gm_' || id::text) stored,
  type_id   text        not null check (type_id in ('xp_bonus', 'ground_finds')),
  pm        int         not null check (pm between 1100 and 1250 and pm % 10 = 0),
  ground    text        check (ground ~ '^[a-z0-9_]{1,64}$'),
  starts_at timestamptz not null check (isfinite(starts_at)),
  ends_at   timestamptz not null check (isfinite(ends_at)),
  planned   timestamptz not null,
  names     jsonb       not null check (jsonb_typeof(names) = 'object' and names ? 'en' and length(names::text) <= 600),
  said      jsonb       not null default '{}'::jsonb check (jsonb_typeof(said) = 'object' and length(said::text) <= 1600),
  decor     text[]      not null default '{}' check (decor <@ array['tree', 'snow'] and cardinality(decor) <= 2),
  made_at   timestamptz not null default now(),
  told_end  timestamptz,
  constraint hr_gm_events_ground_ck check ((type_id = 'ground_finds') = (ground is not null)),
  constraint hr_gm_events_span_ck check (ends_at >= starts_at and ends_at <= starts_at + interval '336 hours'),
  constraint hr_gm_events_one_at_a_time exclude using gist (tstzrange(starts_at, ends_at) with &&)
);
create unique index if not exists hr_gm_events_event_id on public.hr_gm_events (event_id);
alter table public.hr_gm_events enable row level security;
comment on table public.hr_gm_events is
  '2060-gm-events.sql: the live events a Game Master made on the Events page. Server-only; rows are never deleted, so a hunt settled late is paid by the windows that held. told_end: the end System last said.';

-- THE LOCK: what an event was cannot be rewritten, by any path. Its end moves only while it is still to come, and only to an instant to come.
create or replace function public.hr_gm_event_lock()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_now timestamptz := clock_timestamp();
begin
  if tg_op in ('DELETE', 'TRUNCATE') then raise exception 'hr_gm_events: an event is never deleted; a late settle still reads it' using errcode = '55000'; end if;
  if (new.id, new.type_id, new.pm, new.ground, new.starts_at, new.planned, new.names, new.said, new.decor, new.made_at)
     is distinct from (old.id, old.type_id, old.pm, old.ground, old.starts_at, old.planned, old.names, old.said, old.decor, old.made_at) then
    raise exception 'hr_gm_events: only an event''s end moves' using errcode = '55000'; end if;
  if new.ends_at is distinct from old.ends_at then
    if old.ends_at <= v_now then raise exception 'hr_gm_events: % is over', old.event_id using errcode = '55000'; end if;
    if not (new.ends_at > v_now or (new.ends_at = old.starts_at and old.starts_at > v_now)) then
      raise exception 'hr_gm_events: an end can''t move into the past' using errcode = '55000'; end if;
  end if;
  return new;
end $fn$;
drop trigger if exists hr_gm_event_lock on public.hr_gm_events;
create trigger hr_gm_event_lock before update or delete on public.hr_gm_events for each row execute function public.hr_gm_event_lock();
drop trigger if exists hr_gm_event_lock_all on public.hr_gm_events;
create trigger hr_gm_event_lock_all before truncate on public.hr_gm_events for each statement execute function public.hr_gm_event_lock();

-- ── §2 THE CATALOGUE AND THE PAGE KEEP APART ─────────────────────────────────
alter table public.hr_live_events drop constraint if exists hr_live_events_not_gm_ck;
alter table public.hr_live_events add constraint hr_live_events_not_gm_ck check (left(event_id, 3) <> 'gm_');

-- The first catalogue window that moves a number inside [p_from, p_to), or no row. A world boss moves none.
create or replace function public.hr_gm_event_clash(p_from timestamptz, p_to timestamptz)
returns table (name text, starts timestamptz, ends timestamptz) language sql stable security definer set search_path = public, pg_catalog as $fn$
  select e.name, w.starts, w.ends
    from public.hr_live_events e join public.hr_live_event_types t on t.type_id = e.type_id
   cross join lateral public.hr_live_event_windows(e.event_id, p_from, p_to) w
   where t.dial is not null order by w.starts, e.event_id limit 1
$fn$;

-- A catalogue file is judged when it commits, whole: its rows against every page event still to finish.
create or replace function public.hr_live_events_gm_clash()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r record;
begin
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:events', 0));
  select g.event_id, g.names->>'en' as gm, g.starts_at, g.ends_at, c.name, c.starts into r
    from public.hr_gm_events g cross join lateral public.hr_gm_event_clash(greatest(g.starts_at, clock_timestamp()), g.ends_at) c
   where g.ends_at > clock_timestamp() and g.ends_at > g.starts_at order by g.starts_at limit 1;
  if found then
    raise exception 'live events: "%" (%) would start % during "%" (%, % to %), which was made on the Events page. Move one of them.',
      r.name, new.event_id, r.starts, r.gm, r.event_id, r.starts_at, r.ends_at using errcode = '23P01'; end if;
  return null;
end $fn$;
drop trigger if exists hr_live_events_gm_clash on public.hr_live_events;
create constraint trigger hr_live_events_gm_clash after insert or update on public.hr_live_events
  deferrable initially deferred for each row execute function public.hr_live_events_gm_clash();

-- ── §3 THE READERS: the settle's two windows, the envelope's section, the announcer ──
create or replace function public.hr_live_xp_windows(p_user uuid, p_ground text, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_out jsonb;
begin
  -- HEARTHRISE (1043-hearthrise.sql): a fire-sized row pays its window's lit size (hr_hearthrise_pm); every other rule is 2027-03-22's.
  -- GM-EVENTS (2060-gm-events.sql): RESTATED WHOLE. An event the Game Master page made (hr_gm_events) is one more window, paid by the same rules.
  if p_user is null or p_ground is null or p_from is null or p_to is null or p_to <= p_from then return '[]'::jsonb; end if;
  -- the early out: no XP type switched on for this account, nothing to read
  if not exists (select 1 from public.hr_live_event_types t where t.dial = 'xpPm' and public.hr_feature_on(t.switch_id, p_user)) then
    return '[]'::jsonb; end if;
  with ev as (
    select e.event_id, e.pm, e.sized_by, t.hi
      from public.hr_live_events e join public.hr_live_event_types t on t.type_id = e.type_id
     where t.dial = 'xpPm' and (e.scope @> array['world'] or e.scope @> array[p_ground]) and public.hr_feature_on(t.switch_id, p_user)),
  w as (
    select case when ev.sized_by = 'fire' then public.hr_hearthrise_pm(ev.event_id, x.starts) else ev.pm end as pm, ev.hi,
           greatest(x.starts, p_from) as a, least(x.ends, p_to) as b
      from ev cross join lateral public.hr_live_event_windows(ev.event_id, p_from, p_to) x
    union all
    select least(g.pm, t.hi), t.hi, greatest(g.starts_at, p_from), least(g.ends_at, p_to)
      from public.hr_gm_events g join public.hr_live_event_types t on t.type_id = g.type_id
     where t.dial = 'xpPm' and g.ground is null and g.ends_at > g.starts_at and g.starts_at < p_to and g.ends_at > p_from
       and public.hr_feature_on(t.switch_id, p_user)),
  pts as (select a as p from w union select b from w),
  seg as (select p as a, lead(p) over (order by p) as b from pts),
  dial as (
    select s.a, s.b, least(min(w.hi), 1000 + sum(w.pm - 1000))::int as pm
      from seg s join w on w.a <= s.a and w.b >= s.b
     where s.b is not null and s.b > s.a
     group by s.a, s.b)
  select coalesce(jsonb_agg(jsonb_build_array(floor(extract(epoch from d.a) * 1000)::bigint, floor(extract(epoch from d.b) * 1000)::bigint, d.pm)
                            order by d.a), '[]'::jsonb)
    into v_out from dial d where d.pm <> 1000;
  return v_out;
end $fn$;

create or replace function public.hr_live_find_windows(p_user uuid, p_ground text, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- GROUND-WEEKENDS (1583-ground-weekends.sql): hr_live_xp_windows' shape, with nothing to add up (the type never stacks).
  -- GM-EVENTS (2060-gm-events.sql): RESTATED WHOLE. An event the Game Master page made on this ground is one more window.
  if p_user is null or p_ground is null or p_from is null or p_to is null or p_to <= p_from
     or not exists (select 1 from public.hr_live_event_types t where t.dial = 'findPm' and public.hr_feature_on(t.switch_id, p_user)) then
    return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_array(floor(extract(epoch from greatest(x.starts, p_from)) * 1000)::bigint,
                                       floor(extract(epoch from least(x.ends, p_to)) * 1000)::bigint, x.pm)
                     order by x.pm desc, x.starts, x.event_id)
      from (select e.event_id, w.starts, w.ends, least(e.pm, t.hi) as pm
              from public.hr_live_events e
              join public.hr_live_event_types t on t.type_id = e.type_id
             cross join lateral public.hr_live_event_windows(e.event_id, p_from, p_to) w
             where t.dial = 'findPm' and e.pm > 1000 and e.scope @> array[p_ground] and public.hr_feature_on(t.switch_id, p_user)
            union all
            select g.event_id, g.starts_at, g.ends_at, least(g.pm, t.hi)
              from public.hr_gm_events g
              join public.hr_live_event_types t on t.type_id = g.type_id
             where t.dial = 'findPm' and g.ground = p_ground and g.ends_at > g.starts_at and g.starts_at < p_to and g.ends_at > p_from
               and public.hr_feature_on(t.switch_id, p_user)) x), '[]'::jsonb);
end $fn$;

create or replace function public.hr_live_events_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_out jsonb; v_gm jsonb; v_fire public.hr_hearth_fire%rowtype; v_proj int;
begin
  -- HEARTHRISE (1043-hearthrise.sql): one cycle ahead, the next window of each event; a fire row's pm is its lit size, or the size it would
  -- light at now; a type with no dial says dial null and names its boss.
  -- GM-EVENTS (2060-gm-events.sql): RESTATED WHOLE. The Game Master page's events follow, each with its own words in the languages it has
  -- them (names, said) and its decorations. One that ended in the last day stays listed as `over`, so its lines in chat still read.
  if p_user is null or not exists (select 1 from public.hr_live_event_types t where public.hr_feature_on(t.switch_id, p_user)) then return null; end if;
  select * into v_fire from public.hr_hearth_fire where id;
  v_proj := coalesce((public.hr_hearth_fire_size(v_fire.fuel, v_fire.goal, v_fire.boss_marks)->>'pm')::int,
                     (select r.floor_pm from public.hr_hearth_fire_rule r where r.id));
  select jsonb_agg(jsonb_build_object('id', x.event_id, 'type', x.type_id, 'dial', x.dial,
                                      'pm', case when x.sized_by = 'fire' then coalesce(x.lit_pm, v_proj) else x.pm end,
                                      'scope', to_jsonb(x.scope), 'starts', x.starts, 'ends', x.ends, 'live', x.starts <= now(),
                                      'sized', x.sized_by, 'lit', x.lit_pm is not null, 'boss', x.boss)
                   order by x.starts, x.event_id)
    into v_out
    from (select e.event_id, e.type_id, t.dial, e.pm, e.sized_by, e.boss, e.scope, w.starts, w.ends,
                 (select l.pm from public.hr_hearthrise_lit l where l.event_id = e.event_id and l.starts = w.starts) as lit_pm
            from public.hr_live_events e
            join public.hr_live_event_types t on t.type_id = e.type_id
           cross join lateral (select y.starts, y.ends from public.hr_live_event_windows(e.event_id, now(), now() + interval '28 days') y
                                order by y.starts limit 1) w
           where public.hr_feature_on(t.switch_id, p_user)) x;
  select jsonb_agg(jsonb_build_object('id', x.event_id, 'type', x.type_id, 'dial', x.dial, 'pm', least(x.pm, x.hi),
                                      'scope', to_jsonb(array[coalesce(x.ground, 'world')]), 'starts', x.starts_at, 'ends', x.ends_at,
                                      'live', x.starts_at <= now() and x.ends_at > now(), 'sized', null, 'lit', false, 'boss', null,
                                      'names', x.names, 'said', x.said, 'decor', to_jsonb(x.decor), 'over', x.ends_at <= now())
                   order by x.starts_at, x.id)
    into v_gm
    from (select g.*, t.dial, t.hi from public.hr_gm_events g join public.hr_live_event_types t on t.type_id = g.type_id
           where g.ends_at > g.starts_at and g.ends_at > now() - interval '1 day' and g.starts_at < now() + interval '28 days'
             and public.hr_feature_on(t.switch_id, p_user)
           order by g.starts_at desc limit 12) x;
  return case when v_gm is null then v_out else coalesce(v_out, '[]'::jsonb) || v_gm end;
end $fn$;

-- One line to System, as hr_live_events_announce writes one: with no session, so the name trigger stamps nobody's hero.
create or replace function public.hr_gm_event_say(p_body text)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_sub text := current_setting('request.jwt.claim.sub', true); v_claims text := current_setting('request.jwt.claims', true);
begin
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  insert into public.chat_messages (id, channel, from_id, from_name, body) values (gen_random_uuid(), 'system', null, 'Havora', left(p_body, 240));
  perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
end $fn$;

-- The page's events in the hour up to p_at: the start (and its line), an end that moved by more than its last ten minutes, and the end, each once.
create or replace function public.hr_gm_events_announce(p_at timestamptz)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r record; v_name text; v_said text; v_start text; v_on boolean; v_ins int; v_n int := 0;
begin
  for r in select g.*, t.switch_id from public.hr_gm_events g join public.hr_live_event_types t on t.type_id = g.type_id
            where g.ends_at > g.starts_at and g.starts_at <= p_at and g.ends_at > p_at - interval '1 hour' order by g.id loop
    v_on := exists (select 1 from public.hr_feature_switches f where f.switch_id = r.switch_id and f.scope = 'everyone');
    v_name := r.names->>'en';
    v_said := r.said->>'en';
    v_start := v_name || ': +' || ((r.pm - 1000) / 10)::text
      || case when r.ground is null then '% Level XP until ' else '% Rare Drop Chance in [[hunt:' || r.ground || ']] until ' end
      || to_char(r.ends_at at time zone 'UTC', 'FMDay DD FMMonth at HH24:MI "UTC"');
    if r.starts_at > p_at - interval '1 hour' and r.ends_at > p_at then
      insert into public.hr_live_event_notices (event_id, window_start, edge, lines) values (r.event_id, r.starts_at, 'start', case when v_on then 1 else 0 end)
        on conflict do nothing;
      get diagnostics v_ins = row_count;
      if v_ins = 1 and v_on then
        perform public.hr_gm_event_say(v_start);
        v_n := v_n + 1;
        if v_said is not null then perform public.hr_gm_event_say(v_name || ': ' || v_said); v_n := v_n + 1; end if;
        update public.hr_gm_events set told_end = r.ends_at where id = r.id;
        continue;
      end if;
    end if;
    if v_on and r.told_end is not null and r.told_end <> r.ends_at and r.ends_at > p_at + interval '10 minutes' then
      perform public.hr_gm_event_say(v_start);
      update public.hr_gm_events set told_end = r.ends_at where id = r.id;
      v_n := v_n + 1;
    end if;
    if r.ends_at <= p_at then
      insert into public.hr_live_event_notices (event_id, window_start, edge, lines)
        values (r.event_id, r.starts_at, 'end', case when v_on and r.told_end is not null then 1 else 0 end) on conflict do nothing;
      get diagnostics v_ins = row_count;
      if v_ins = 1 and v_on and r.told_end is not null then
        perform public.hr_gm_event_say(v_name || ' ended');
        v_n := v_n + 1;
      end if;
    end if;
  end loop;
  return v_n;
end $fn$;

create or replace function public.hr_live_events_announce(p_at timestamptz default now())
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_sub text := current_setting('request.jwt.claim.sub', true);
  v_claims text := current_setting('request.jwt.claims', true);
  r record; w record; v_edge text; v_at timestamptz; v_on boolean; v_body text; v_next timestamptz; v_n int := 0; v_ins int; v_pm int;
  utc constant text := 'FMDay at HH24:MI "UTC"';
begin
  -- HEARTHRISE (1043-hearthrise.sql): a fire row's {pct} is its window's lit size; everything else is 2027-03-22's.
  -- GM-EVENTS (2060-gm-events.sql): RESTATED WHOLE. The Game Master page's events are said by hr_gm_events_announce, on the same minute.
  for r in select e.*, t.switch_id, t.dial from public.hr_live_events e join public.hr_live_event_types t on t.type_id = e.type_id order by e.event_id loop
    for w in select * from public.hr_live_event_windows(r.event_id, p_at - interval '1 hour' - make_interval(hours => r.hours), p_at + interval '1 millisecond') loop
      foreach v_edge in array array['start', 'end'] loop
        v_at := case v_edge when 'start' then w.starts else w.ends end;
        continue when v_at > p_at or v_at <= p_at - interval '1 hour';
        v_on := exists (select 1 from public.hr_feature_switches f where f.switch_id = r.switch_id and f.scope = 'everyone');
        insert into public.hr_live_event_notices (event_id, window_start, edge, lines) values (r.event_id, w.starts, v_edge, case when v_on then 1 else 0 end)
          on conflict do nothing;
        get diagnostics v_ins = row_count;
        continue when v_ins = 0 or not v_on;
        v_pm := case when r.sized_by = 'fire' then public.hr_hearthrise_pm(r.event_id, w.starts) else r.pm end;
        v_body := case v_edge when 'start' then r.start_words else r.end_words end;
        v_body := replace(v_body, '{pct}', ((v_pm - 1000) / 10)::text);
        v_body := replace(v_body, '{end}', to_char(w.ends at time zone 'UTC', utc));
        select y.starts into v_next from public.hr_live_event_windows(r.event_id, w.ends, w.ends + make_interval(days => coalesce(r.every_days, 0) + 1)) y
         where y.starts >= w.ends order by y.starts limit 1;
        v_body := case when v_next is null then regexp_replace(v_body, '\s*[^.]*\{next\}[^.]*\.', '')
                       else replace(v_body, '{next}', to_char(v_next at time zone 'UTC', 'FMDay DD FMMonth at HH24:MI "UTC"')) end;
        perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
        insert into public.chat_messages (id, channel, from_id, from_name, body) values (gen_random_uuid(), 'system', null, 'Havora', left(v_body, 240));
        perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
        v_n := v_n + 1;
      end loop;
    end loop;
  end loop;
  return v_n + public.hr_gm_events_announce(p_at);
end $fn$;

-- ── §4 WHAT THE CALLS SHARE ──────────────────────────────────────────────────
-- THE LEAD: the first whole minute at least 40 seconds away. Nothing a page has shown or a settle has paid lies past it.
create or replace function public.hr_gm_event_lead()
returns timestamptz language sql volatile set search_path = public, pg_catalog as $fn$
  select date_trunc('minute', clock_timestamp() + interval '40 seconds') + interval '1 minute'
$fn$;

-- One set of words, {en, pt-BR, pl-PL} and nothing else, cleaned as chat is: {words} or {error}. A blank language is left out.
create or replace function public.hr_gm_event_words(p_words jsonb, p_min int, p_max int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare k text; v text; v_out jsonb := '{}'::jsonb;
begin
  if p_words is null then p_words := '{}'::jsonb; end if;
  if jsonb_typeof(p_words) <> 'object' or length(p_words::text) > 4000 then return jsonb_build_object('error', 'bad_words'); end if;
  foreach k in array array['en', 'pt-BR', 'pl-PL'] loop
    continue when not p_words ? k or jsonb_typeof(p_words->k) = 'null';
    if jsonb_typeof(p_words->k) <> 'string' then return jsonb_build_object('error', 'bad_words', 'lang', k); end if;
    v := btrim(public.hr_chat_clean(p_words->>k));
    continue when v = '';
    if length(v) < p_min then return jsonb_build_object('error', 'words_short', 'lang', k, 'min', p_min); end if;
    if length(v) > p_max then return jsonb_build_object('error', 'words_long', 'lang', k, 'max', p_max); end if;
    -- a bracket, brace, bar or number sign is a marker or a slot in the client's sentences; in a name a colon ends it
    if v ~ '[][{}|<>#\\]' or (p_min > 0 and v ~ ':') then return jsonb_build_object('error', 'bad_marks', 'lang', k); end if;
    if public.hr_chat_mask(v) <> v or (p_min > 0 and public.hr_name_blocked(v)) then return jsonb_build_object('error', 'blocked_words', 'lang', k); end if;
    v_out := v_out || jsonb_build_object(k, v);
  end loop;
  if p_min > 0 and not v_out ? 'en' then return jsonb_build_object('error', 'words_short', 'lang', 'en', 'min', p_min); end if;
  return jsonb_build_object('words', v_out);
end $fn$;

create or replace function public.hr_gm_event_row(p_event public.hr_gm_events)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object('id', p_event.event_id, 'type', p_event.type_id, 'pm', p_event.pm, 'ground', p_event.ground, 'starts', p_event.starts_at,
    'ends', p_event.ends_at, 'planned', p_event.planned, 'names', p_event.names, 'said', p_event.said, 'decor', to_jsonb(p_event.decor),
    'state', case when p_event.ends_at = p_event.starts_at then 'cancelled' when p_event.ends_at <= clock_timestamp() then 'over'
                  when p_event.starts_at <= clock_timestamp() then 'on' else 'coming' end)
$fn$;

-- THE DAY'S BOUND: 30 changes a Game Master a UTC day, counted from the append-only log under the lock hr_gm_open took; past it, a page.
create or replace function public.hr_gm_event_day_full(p_actor uuid)
returns boolean language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_day constant int := 30;
begin
  if (select count(*) from public.hr_gm_log l where l.actor = p_actor and l.verb in ('event_make', 'event_move', 'event_end') and l.outcome = 'ok'
         and l.at >= public.hr_utc_day_start(now())) < c_day then return false; end if;
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
  values ('gm', 'gm-day-cap:' || p_actor::text || ':event:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD'), 'critical',
          format('A Game Master reached the day''s bound of %s event changes: refused until 00:00 UTC. If that was not you, sign the GM account out everywhere and change its password.', c_day),
          jsonb_build_object('actor', p_actor, 'verb', 'event', 'per_day', c_day))
  on conflict (ref) do nothing;
  return true;
end $fn$;

-- ── §5 THE THREE CALLS ───────────────────────────────────────────────────────
create or replace function public.hr_gm_event_list()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_mine jsonb; v_past jsonb; v_cal jsonb; v_types jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'events', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select coalesce(jsonb_agg(public.hr_gm_event_row(g) order by g.starts_at), '[]'::jsonb) into v_mine
    from public.hr_gm_events g where g.ends_at > clock_timestamp() and g.ends_at > g.starts_at;
  select coalesce(jsonb_agg(x.j order by x.id desc), '[]'::jsonb) into v_past
    from (select g.id, public.hr_gm_event_row(g) as j from public.hr_gm_events g
           where g.ends_at <= clock_timestamp() or g.ends_at = g.starts_at order by g.id desc limit 50) x;
  select coalesce(jsonb_agg(jsonb_build_object('id', e.event_id, 'type', e.type_id, 'name', e.name, 'pm', case when e.sized_by is null then e.pm end,
                                               'dial', t.dial, 'starts', w.starts, 'ends', w.ends) order by w.starts, e.event_id), '[]'::jsonb) into v_cal
    from public.hr_live_events e join public.hr_live_event_types t on t.type_id = e.type_id
   cross join lateral public.hr_live_event_windows(e.event_id, clock_timestamp(), clock_timestamp() + interval '60 days') w;
  select jsonb_object_agg(t.type_id, exists (select 1 from public.hr_feature_switches f where f.switch_id = t.switch_id and f.scope = 'everyone')) into v_types
    from public.hr_live_event_types t where t.type_id in ('xp_bonus', 'ground_finds');
  return public.hr_gm_close(v_uid, 'events', null, null, null, null, jsonb_build_object('ok', true, 'now', clock_timestamp(), 'on', v_types,
    'events', v_mine, 'past', v_past, 'calendar', v_cal,
    'rules', jsonb_build_object('min_pm', 1100, 'max_pm', 1250, 'min_hours', 1, 'max_hours', 336, 'ahead_days', 90, 'name_max', 40, 'said_max', 160)));
end $fn$;

create or replace function public.hr_gm_event_make(p_type text, p_pm int, p_ground text, p_starts timestamptz, p_ends timestamptz, p_name jsonb,
                                                   p_said jsonb, p_decor text[], p_check boolean, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_open constant int := 10;
  v_uid uuid := auth.uid(); v_dry boolean := p_check is not false; v_verb text := case when p_check is not false then 'event_check' else 'event_make' end;
  v_idem uuid := case when p_check is not false then null else p_idem end;
  v_no jsonb; v_name jsonb; v_said jsonb; v_decor text[]; v_from timestamptz; v_to timestamptz; v_lead timestamptz; v_ans jsonb;
  v_row public.hr_gm_events; r record;
begin
  v_no := public.hr_gm_open(v_uid, v_verb, null, null, null, v_idem);
  if v_no is not null then return v_no; end if;
  if not v_dry and p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, case when v_dry then 'gm:read' else 'gm:act' end, case when v_dry then 120 else 60 end, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- one event call at a time, and never beside a catalogue file's commit
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:events', 0));
  v_ans := (select x.a from (select 1) o cross join lateral (select case
    when p_type is null or p_type not in ('xp_bonus', 'ground_finds') then jsonb_build_object('error', 'bad_event_type')
    when p_pm is null or p_pm < 1100 or p_pm > 1250 or p_pm % 10 <> 0 then jsonb_build_object('error', 'bad_event_size')
    when p_type = 'ground_finds' and not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_ground) then jsonb_build_object('error', 'bad_event_ground')
    when not exists (select 1 from public.hr_live_event_types t join public.hr_feature_switches f on f.switch_id = t.switch_id
                      where t.type_id = p_type and f.scope = 'everyone') then jsonb_build_object('error', 'event_off') end as a) x);
  if v_ans is null then
    v_name := public.hr_gm_event_words(p_name, 3, 40);
    v_said := public.hr_gm_event_words(p_said, 0, 160);
    if v_name ? 'error' then v_ans := v_name || jsonb_build_object('part', 'name');
    elsif v_said ? 'error' then v_ans := v_said || jsonb_build_object('part', 'said'); end if;
  end if;
  if v_ans is null then
    select coalesce(array_agg(distinct d order by d desc), '{}') into v_decor from unnest(p_decor) d;
    if not v_decor <@ array['tree', 'snow'] or array_position(v_decor, null) is not null then v_ans := jsonb_build_object('error', 'bad_event_decor'); end if;
  end if;
  if v_ans is null then
    v_lead := public.hr_gm_event_lead();
    -- no start, or one gone by in the last five minutes, is now: the first minute no kill can have reached
    v_from := case when p_starts is null then v_lead when isfinite(p_starts) then date_trunc('minute', p_starts) end;
    v_to := case when isfinite(p_ends) then date_trunc('minute', p_ends) end;
    if v_from < v_lead and v_from >= v_lead - interval '7 minutes' then v_from := v_lead; end if;
    v_ans := case
      when v_from is null or v_from < v_lead then jsonb_build_object('error', 'event_start_past')
      when v_from > v_lead + interval '90 days' then jsonb_build_object('error', 'event_start_far')
      when v_to is null or v_to < v_from + interval '1 hour' then jsonb_build_object('error', 'event_too_short')
      when v_to > v_from + interval '336 hours' then jsonb_build_object('error', 'event_too_long') end;
  end if;
  if v_ans is null then
    select x.* into r from (
      select g.names->>'en' as name, g.starts_at as starts, g.ends_at as ends from public.hr_gm_events g where tstzrange(g.starts_at, g.ends_at) && tstzrange(v_from, v_to)
      union all select c.name, c.starts, c.ends from public.hr_gm_event_clash(v_from, v_to) c) x order by x.starts limit 1;
    if found then v_ans := jsonb_build_object('error', 'event_clash', 'with', jsonb_build_object('name', r.name, 'starts', r.starts, 'ends', r.ends));
    elsif (select count(*) from public.hr_gm_events g where g.ends_at > clock_timestamp() and g.ends_at > g.starts_at) >= c_open then
      v_ans := jsonb_build_object('error', 'too_many_events'); end if;
  end if;
  if v_ans is null and not v_dry and public.hr_gm_event_day_full(v_uid) then v_ans := jsonb_build_object('error', 'day_limit'); end if;
  if v_ans is not null then
    return public.hr_gm_close(v_uid, v_verb, null, null, null, v_idem, jsonb_build_object('ok', false) || v_ans); end if;
  if v_dry then
    return public.hr_gm_close(v_uid, v_verb, null, null, null, null, jsonb_build_object('ok', true, 'check', true, 'event', jsonb_build_object(
      'type', p_type, 'pm', p_pm, 'ground', case when p_type = 'ground_finds' then p_ground end, 'starts', v_from, 'ends', v_to,
      'names', v_name->'words', 'said', v_said->'words', 'decor', to_jsonb(v_decor)))); end if;
  insert into public.hr_gm_events (type_id, pm, ground, starts_at, ends_at, planned, names, said, decor)
  values (p_type, p_pm, case when p_type = 'ground_finds' then p_ground end, v_from, v_to, v_to, v_name->'words', v_said->'words', v_decor) returning * into v_row;
  return public.hr_gm_close(v_uid, v_verb, null, null, left(v_row.names->>'en', 200), v_idem, jsonb_build_object('ok', true, 'event', public.hr_gm_event_row(v_row)));
end $fn$;

create or replace function public.hr_gm_event_end(p_event text, p_ends timestamptz, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_no jsonb; v_row public.hr_gm_events; v_lead timestamptz; v_to timestamptz; v_err text; v_with jsonb; r record;
  -- a stop and a moved end are two verbs: 2070-gm-lock.sql asks a new code of the second alone
  v_verb text := case when p_ends is null then 'event_end' else 'event_move' end;
begin
  v_no := public.hr_gm_open(v_uid, v_verb, null, null, null, p_idem);
  -- a key that already answered for another event stops nothing: it may not read as a yes
  if v_no->>'ok' = 'true' and v_no->'event'->>'id' is distinct from p_event then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:events', 0));
  select * into v_row from public.hr_gm_events g where g.event_id = p_event for update;
  if not found then return public.hr_gm_close(v_uid, v_verb, null, null, null, p_idem, jsonb_build_object('ok', false, 'error', 'no_event')); end if;
  v_lead := public.hr_gm_event_lead();
  if v_row.ends_at <= v_lead or v_row.ends_at = v_row.starts_at then v_err := 'event_over';
  elsif p_ends is null then
    v_to := case when v_row.starts_at >= v_lead then v_row.starts_at else v_lead end;   -- one that has not started is cancelled whole
  elsif not isfinite(p_ends) or date_trunc('minute', p_ends) < v_lead or date_trunc('minute', p_ends) <= v_row.starts_at then v_err := 'event_end_past';
  else
    v_to := date_trunc('minute', p_ends);
    if v_to > v_row.starts_at + interval '336 hours' then v_err := 'event_too_long';
    elsif v_to > v_row.ends_at then
      select x.* into r from (
        select g.names->>'en' as name, g.starts_at as starts, g.ends_at as ends from public.hr_gm_events g
         where g.id <> v_row.id and tstzrange(g.starts_at, g.ends_at) && tstzrange(v_row.ends_at, v_to)
        union all select c.name, c.starts, c.ends from public.hr_gm_event_clash(v_row.ends_at, v_to) c) x order by x.starts limit 1;
      if found then v_err := 'event_clash'; v_with := jsonb_build_object('with', jsonb_build_object('name', r.name, 'starts', r.starts, 'ends', r.ends)); end if;
    end if;
  end if;
  -- a stop is never held by the day's bound: only a moved end is
  if v_err is null and p_ends is not null and public.hr_gm_event_day_full(v_uid) then v_err := 'day_limit'; end if;
  if v_err is not null then
    return public.hr_gm_close(v_uid, v_verb, null, null, left(v_row.names->>'en', 200), p_idem,
                              jsonb_build_object('ok', false, 'error', v_err) || coalesce(v_with, '{}'::jsonb)); end if;
  update public.hr_gm_events set ends_at = v_to where id = v_row.id returning * into v_row;
  return public.hr_gm_close(v_uid, v_verb, null, null, left(v_row.names->>'en', 200), p_idem, jsonb_build_object('ok', true, 'event', public.hr_gm_event_row(v_row)));
end $fn$;

-- ── §6 GRANTS, THE CLIENT BASELINE AND THE WALL ──────────────────────────────
do $grants$
declare v_sig text; v_role text;
begin
  revoke all on public.hr_gm_events from public;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on public.hr_gm_events from %I', v_role);
      execute format('revoke all on sequence public.hr_gm_events_id_seq from %I', v_role);
    end if;
  end loop;
  foreach v_sig in array array['public.hr_gm_event_list()', 'public.hr_gm_event_make(text,integer,text,timestamptz,timestamptz,jsonb,jsonb,text[],boolean,uuid)',
                               'public.hr_gm_event_end(text,timestamptz,uuid)', 'public.hr_gm_event_lock()', 'public.hr_live_events_gm_clash()',
                               'public.hr_gm_event_clash(timestamptz,timestamptz)', 'public.hr_gm_event_say(text)', 'public.hr_gm_events_announce(timestamptz)',
                               'public.hr_gm_event_lead()', 'public.hr_gm_event_words(jsonb,integer,integer)', 'public.hr_gm_event_row(public.hr_gm_events)',
                               'public.hr_gm_event_day_full(uuid)'] loop
    execute format('revoke all on function %s from public', v_sig);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_gm_event_list() to authenticated;
  grant execute on function public.hr_gm_event_make(text, integer, text, timestamptz, timestamptz, jsonb, jsonb, text[], boolean, uuid) to authenticated;
  grant execute on function public.hr_gm_event_end(text, timestamptz, uuid) to authenticated;
end $grants$;
comment on function public.hr_gm_event_make(text, integer, text, timestamptz, timestamptz, jsonb, jsonb, text[], boolean, uuid) is
  '2060-gm-events.sql: a Game Master schedules a live event, or with p_check judges one and writes nothing. Refuses everyone else; journalled; 30 changes a UTC day.';
comment on function public.hr_gm_event_end(text, timestamptz, uuid) is
  '2060-gm-events.sql: a Game Master stops an event (p_ends null) or moves its end, never before the next minute, so paid XP never moves. Refuses everyone else; journalled.';

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_event_list', 'hr_gm_event_make', 'hr_gm_event_end');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_event_list', '', 'authenticated', 'added 2060-gm-events.sql: the Events page''s list; refuses anyone but a walled GM account; journalled'),
  ('hr_gm_event_make', 'p_type text, p_pm integer, p_ground text, p_starts timestamp with time zone, p_ends timestamp with time zone, p_name jsonb, p_said jsonb, p_decor text[], p_check boolean, p_idem uuid', 'authenticated',
   'added 2060-gm-events.sql: XP AND DROPS, schedules a live event of at most +25%, one at a time; refuses anyone but a walled GM account; journalled; 30 a day'),
  ('hr_gm_event_end', 'p_event text, p_ends timestamp with time zone, p_idem uuid', 'authenticated', 'added 2060-gm-events.sql: stops an event or moves its end, never into time already played; refuses anyone but a walled GM account; journalled');
insert into public.hr_gm_wall_allow (rpc, why) values
  ('hr_gm_event_list', 'the powers'), ('hr_gm_event_make', 'the powers'), ('hr_gm_event_end', 'the powers')
on conflict (rpc) do update set why = excluded.why;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) no request or engine role reaches the table or a helper; the three calls are `authenticated`'s alone, on the wall's list and the baseline
-- (b) an ordinary account and no account are refused by all three, and nothing is written
-- (c) a Game Master: a check writes nothing; +26%, a clash with the catalogue, a second at once and a blocked mark are refused; one is made
-- (d) its window pays its pm inside and nothing outside; the view lists it with its words
-- (e) stop: the end moves to a minute still to come; an event that is over never changes; none is deleted
-- (f) a catalogue row that would run into it is refused; an id that starts gm_ is refused
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000206001';
  c_p  constant uuid := '000000c9-0000-4000-a000-000000206002';
  f text; v_role text; v jsonb; v_n int; v_id text; v_s timestamptz; v_e timestamptz; v_ok boolean;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_table_privilege(v_role, 'public.hr_gm_events', 'select,insert,update,delete,truncate,references,trigger') then
      raise exception '2060 §7(a): % holds a privilege on hr_gm_events', v_role; end if;
    foreach f in array array['hr_gm_event_lock()', 'hr_live_events_gm_clash()', 'hr_gm_event_clash(timestamptz,timestamptz)', 'hr_gm_event_say(text)',
                             'hr_gm_events_announce(timestamptz)', 'hr_gm_event_lead()', 'hr_gm_event_words(jsonb,integer,integer)',
                             'hr_gm_event_row(public.hr_gm_events)', 'hr_gm_event_day_full(uuid)',
                             'hr_live_xp_windows(uuid,text,timestamptz,timestamptz)', 'hr_live_find_windows(uuid,text,timestamptz,timestamptz)',
                             'hr_live_events_announce(timestamptz)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') then raise exception '2060 §7(a): % may call %', v_role, f; end if;
    end loop;
    foreach f in array array['hr_gm_event_list()', 'hr_gm_event_make(text,integer,text,timestamptz,timestamptz,jsonb,jsonb,text[],boolean,uuid)', 'hr_gm_event_end(text,timestamptz,uuid)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2060 §7(a): % and % are wrong', v_role, f; end if;
    end loop;
  end loop;
  if not (select relrowsecurity from pg_class where oid = 'public.hr_gm_events'::regclass)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hr_gm_events') then raise exception '2060 §7(a): hr_gm_events'' row security is wrong'; end if;
  if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_event_list', 'hr_gm_event_make', 'hr_gm_event_end')) <> 3
     or (select count(*) from public.hr_gm_wall_allow where rpc in ('hr_gm_event_list', 'hr_gm_event_make', 'hr_gm_event_end')) <> 3 then
    raise exception '2060 §7(a): the baseline or the wall''s list is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2060 §7 probe'), (c_p, '2060 §7 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2060 §7 probe') on conflict do nothing;
    update public.hr_feature_switches set scope = 'everyone' where switch_id in ('event_xp_bonus', 'event_ground_finds');
    -- applied again, after 2070-gm-lock.sql: the probe's sign-in is an unlocked one, asked for no code
    if to_regclass('public.hr_gm_unlocks') is not null then
      execute 'delete from public.hr_gm_risky_verbs';
      execute 'insert into auth.sessions (id, user_id, aal, factor_id) values ($1, $2, ''aal2'', $1)' using c_p, c_gm;
      execute 'update public.hr_gm_lock set tools_on = true, factors = array[$1] where id' using c_p;
      execute 'insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values ($1, $2, clock_timestamp() + interval ''15 minutes'', 0)' using c_gm, c_p;
    end if;
    -- a stretch the calendar leaves free, a page event too
    select t into v_s from generate_series(date_trunc('minute', clock_timestamp()) + interval '1 day', clock_timestamp() + interval '80 days', interval '6 hours') t
     where not exists (select 1 from public.hr_gm_event_clash(t - interval '1 hour', t + interval '3 hours'))
       and not exists (select 1 from public.hr_gm_events g where tstzrange(g.starts_at, g.ends_at) && tstzrange(t - interval '1 hour', t + interval '3 hours')) order by t limit 1;
    if v_s is null then raise exception '2060 §7: the calendar has no free stretch'; end if;
    v_e := v_s + interval '2 hours';
    perform set_config('request.path', '/rpc/hr_gm_event_make', true);
    -- (b)
    foreach f in array array[c_p::text, ''] loop
      perform set_config('request.jwt.claim.sub', f, true), set_config('request.jwt.claims', case when f = '' then '' else json_build_object('sub', f, 'role', 'authenticated')::text end, true);
      select count(*) into v_n from public.hr_gm_events;
      if public.hr_gm_event_list()->>'error' is distinct from 'refused'
         or public.hr_gm_event_make('xp_bonus', 1250, null, v_s, v_e, '{"en":"Probe Event"}', null, null, false, gen_random_uuid())->>'error' is distinct from 'refused'
         or public.hr_gm_event_make('xp_bonus', 1250, null, v_s, v_e, '{"en":"Probe Event"}', null, null, true, null)->>'error' is distinct from 'refused'
         or public.hr_gm_event_end('gm_1', null, gen_random_uuid())->>'error' is distinct from 'refused'
         or (select count(*) from public.hr_gm_events) <> v_n then
        raise exception '2060 §7(b): an account that is no Game Master got through (%)', f; end if;
    end loop;
    -- (c)
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_p)::text, true);
    select count(*) into v_n from public.hr_gm_events;
    v := public.hr_gm_event_make('xp_bonus', 1250, null, v_s, v_e, '{"en":"Probe Event"}', null, array['tree'], true, null);
    if v->>'ok' <> 'true' or (select count(*) from public.hr_gm_events) <> v_n then raise exception '2060 §7(c): a check answered % or wrote', v; end if;
    if public.hr_gm_event_make('xp_bonus', 1260, null, v_s, v_e, '{"en":"Probe Event"}', null, null, false, gen_random_uuid())->>'error' <> 'bad_event_size' then raise exception '2060 §7(c): +26%% was taken'; end if;
    if public.hr_gm_event_make('xp_bonus', 1250, null, v_s, v_e, '{"en":"Probe {pct}"}', null, null, false, gen_random_uuid())->>'error' <> 'bad_marks' then raise exception '2060 §7(c): a marker was taken in a name'; end if;
    v := public.hr_gm_event_make('xp_bonus', 1250, null, v_s, v_e, '{"en":"Probe Event","pl-PL":"Wydarzenie"}', '{"en":"Thank you for playing."}', array['snow', 'tree', 'snow'], false, gen_random_uuid());
    v_id := v->'event'->>'id';
    if v->>'ok' <> 'true' or v_id is null or v->'event'->'decor' <> '["tree", "snow"]'::jsonb then raise exception '2060 §7(c): an event was not made: %', v; end if;
    v := public.hr_gm_event_make('ground_finds', 1100, (select min(hunt_id) from public.hr_hunt_grounds), v_e - interval '1 minute', v_e + interval '1 hour', '{"en":"Second Event"}', null, null, false, gen_random_uuid());
    if v->>'error' is distinct from 'event_clash' then raise exception '2060 §7(c): a second at once was answered %', v; end if;
    -- (d)
    v := public.hr_live_xp_windows(c_p, 'mill_cellar', v_s - interval '1 hour', v_e + interval '1 hour');
    if v <> jsonb_build_array(jsonb_build_array(floor(extract(epoch from v_s) * 1000)::bigint, floor(extract(epoch from v_e) * 1000)::bigint, 1250)) then
      raise exception '2060 §7(d): the settle''s windows read %', v; end if;
    if public.hr_live_xp_windows(c_p, 'mill_cellar', v_e, v_e + interval '30 minutes') <> '[]'::jsonb then raise exception '2060 §7(d): XP is paid past the end'; end if;
    -- (e)
    v := public.hr_gm_event_end(v_id, v_s + interval '1 hour', gen_random_uuid());
    if v->>'ok' <> 'true' or (v->'event'->>'ends')::timestamptz <> v_s + interval '1 hour' then raise exception '2060 §7(e): the end did not move: %', v; end if;
    v_ok := false;
    begin delete from public.hr_gm_events where event_id = v_id; exception when object_not_in_prerequisite_state then v_ok := true; end;
    if not v_ok then raise exception '2060 §7(e): an event was deleted'; end if;
    v_ok := false;
    begin update public.hr_gm_events set ends_at = clock_timestamp() - interval '1 minute' where event_id = v_id;
    exception when object_not_in_prerequisite_state or check_violation then v_ok := true; end;
    if not v_ok then raise exception '2060 §7(e): an end moved into the past'; end if;
    -- (f)
    v_ok := false;
    begin
      insert into public.hr_live_events (event_id, type_id, pm, scope, first_at, hours, every_days, until_at, name, start_words, end_words)
      values ('probe_2060', 'xp_bonus', 1100, array['world'], v_s, 1, null, null, 'Probe', 'Probe', 'Probe');
      set constraints public.hr_live_events_gm_clash immediate;
    exception when exclusion_violation then v_ok := true; end;
    if not v_ok then raise exception '2060 §7(f): the catalogue ran into a page event'; end if;
    v_ok := false;
    begin
      insert into public.hr_live_events (event_id, type_id, pm, scope, first_at, hours, every_days, until_at, name, start_words, end_words)
      values ('gm_probe', 'xp_bonus', 1100, array['world'], v_s + interval '300 days', 1, null, null, 'Probe', 'Probe', 'Probe');
    exception when check_violation then v_ok := true; end;
    if not v_ok then raise exception '2060 §7(f): the catalogue took an id of the page''s'; end if;
    v := public.hr_gm_event_end(v_id, null, gen_random_uuid());
    if v->'event'->>'state' <> 'cancelled' or public.hr_live_xp_windows(c_p, 'mill_cellar', v_s, v_e) <> '[]'::jsonb then raise exception '2060 §7(e): a cancelled event answers %', v; end if;
    raise exception using errcode = 'HRM60', message = '2060 §7 complete - rolling back';
  exception when sqlstate 'HRM60' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) or exists (select 1 from public.hr_live_events where event_id = 'probe_2060') then
    raise exception '2060 §7: a probe row stayed'; end if;
end $chk$;
do $next$
begin
  if to_regprocedure('public.hr_gm_unlock()') is null then raise warning '2060: NOT FINISHED. Apply 2070-gm-lock.sql now, before anything else.'; end if;
end $next$;
