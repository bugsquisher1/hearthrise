-- 2220-town-plan-cache.generated.sql (claude/project-thread-on6529, 2026-12-24): THE TOWN'S READS KEEP THEIR PLANS  (GENERATED - DO NOT EDIT)
--
--   Written by tools/gen-plan-cache.mjs --pass=3 from the replayed chain. Any hand edit FAILS `node tools/gen-plan-cache.mjs --check`.
--   digest: 45e7dec0653ea2ddcae4cb519fff77d1ecc9565b81c8bf4c73200e660e8abe32
--   18 functions.
--
-- STATUS: supabase/migration-notes/2220-town-plan-cache.generated.sql.json. ORDER: this name's sequence. One transaction, no begin/commit; §2 is its self-check.
--
-- WHY. PostgreSQL 17 plans a LANGUAGE sql body with a SET clause again on every call (2027-02-10-settle-plan-cache.generated.sql,
--   2027-02-11-settle-plan-cache-2.generated.sql: the settle's helpers). The town's were never in a settle, so they kept that cost. With 150 players
--   online on a local copy hr_town_view was the largest single statement of the database, and most of it was planning. The numbers are in the note.
-- THE CONTRACT. Each function keeps its name, arguments, return type, volatility, SECURITY DEFINER, STRICT, PARALLEL, COST, ROWS and SET clauses
--   (owner and grants are kept by CREATE OR REPLACE). Only its LANGUAGE moves, sql to plpgsql, around the SQL pre-image VERBATIM:
--        scalar:          return (select hr_q.v from ( <pre-image> ) as hr_q(v) limit 1);
--        set-returning:   return query <pre-image>;
--   Every function here has a SET clause, so none was ever inlined: no call site loses an inlining, hr_admitted's policies included.
-- §2, EXECUTED: every function is plpgsql with exactly the pinned body and kept properties, and answers exactly what its SQL pre-image answers,
--   as text (a set-returning one: its rows as a sorted multiset), over inputs drawn from the database the file is applied to. The pre-images run
--   as pg_temp copies and roll back with the probe.
-- CONCURRENCY / IDEMPOTENCY. No row moves. CREATE OR REPLACE holds each function for the instant it swaps. A second apply finds every post-image.
-- WHAT A PLAYER SEES. The same answers, sooner.   MONEY SURFACE: none (hr_market_eligible's text is verbatim).   COST: a cached plan a backend.
-- SECURITY SURFACE. None added: who may call each, whose rights it runs with and its search_path are kept.
-- UNDO. Each pre-image is in §2 verbatim: restate it under its own name. No data.
-- GUARDS: tools/gen-plan-cache.mjs --check, tests/town-stands.mjs, this self-check.

-- ── §0 PRECONDITIONS AND PINS — FAIL CLOSED ────────────────────────────────
-- Each function is its measured pre-image (this tool read it) or this file's own post-image (a second apply).
do $pin$
declare r record; v_md5 text; v_lang text;
begin
  for r in select * from (values
    ('public.hr_admitted(uuid)', 'dc45d302dd4a8a6fdc8efa6baa933929', '167ac3fff71a9ec551a137d178a6f1c4'),
    ('public.hr_hearth_fire_size(bigint,bigint,integer)', 'e094fef13fedf392b79e3260552dc494', '86708618f7101f12ae44e571f485d24f'),
    ('public.hr_hearthrise_next(timestamp with time zone)', '0723ede7c99a7ff62ae795f99246ffb6', '63d97f4ede6d62114a82fa21640d8aa9'),
    ('public.hr_market_eligible(uuid)', 'cba0337f134dd5cecf915941713c5d19', '9b724a426fb637d8dc057f97b4e80246'),
    ('public.hr_name_fold(text)', '09e06f0c3576217e2f1a0752441e1ae7', '3232288ce91a87f26cd3491e50d4d733'),
    ('public.hr_town_doing(uuid,integer)', '533fed04355063436f92edf75548f9cc', 'fbe1402354e69dd48beb58197b31593e'),
    ('public.hr_town_extras(text)', 'eab081845387cf6b9cb91a307f4bace5', '38c283500e45bb156aa09413432b05a0'),
    ('public.hr_town_held(text)', 'aaf3b41bd7177d2e61d5dd13a8a3e409', 'a8cd575060e7adfb5b791df8e5fe46d2'),
    ('public.hr_town_live(uuid,integer)', 'b05fd4212cb2edf7be74cb9661e031d6', '7056353838360457d11e2ba8a2069705'),
    ('public.hr_town_live_of(text,timestamp with time zone,boolean)', '74954dbbdb3c2a5990d6a1868f608e22', 'd9110ece8e74ba4d2b35aa0467425af2'),
    ('public.hr_town_look(uuid,integer)', '82e5ab55bbc03aacddc82b78eb27e686', '2db6da687086d2a4a3a5b1901380b4ba'),
    ('public.hr_town_me(uuid,integer)', '851bb1f92a05dedcaabba8dcddfc7f4a', '73084f76da308700aba0f9da88b24ca0'),
    ('public.hr_town_shows_of(text)', 'aaf8c5732256d4c11946e740934d1e67', '65563d5dc817501caa64187a7d3e988c'),
    ('public.hr_town_station_for(text,text,text)', 'c56ec80038c13be486aa91d236c02db3', '62ab6c9d2ed2433c5a905ceb7b75bcdf'),
    ('public.hr_town_work_kind(text)', '46d5b8b1ca0f2505b8b4a20bff3fd077', 'fa434e1164865f2911d5a6f5eb827df2'),
    ('public.hr_town_works_goal(text)', '5c686626cdcbbc6ac260b0346164a44a', '3e1d22a155dc95b25825e0e607f1a054'),
    ('public.hr_town_works_stage(bigint[],bigint)', '1c41842c33674a7eef1435fc774dd1c8', 'a0c536a6691b3800915be9dc10f65097'),
    ('public.hr_town_works_stages(bigint[],bigint)', 'ea0394a2015817816e5c35722d0f795f', 'd936309e69a80ff93fc3726d014e26a6')
  ) as t(sig, pre, post) loop
    if to_regprocedure(r.sig) is null then raise exception 'PRECONDITION: % is absent', r.sig; end if;
    select md5(replace(p.prosrc, chr(13), '')), l.lanname into v_md5, v_lang
      from pg_proc p join pg_language l on l.oid = p.prolang where p.oid = to_regprocedure(r.sig);
    if not ((v_lang = 'sql' and v_md5 = r.pre) or (v_lang = 'plpgsql' and v_md5 = r.post)) then
      raise exception 'PIN: % is neither its pre-image (sql %) nor this file''s post-image (plpgsql %): % % - another file moved it; re-run tools/gen-plan-cache.mjs',
        r.sig, r.pre, r.post, v_lang, v_md5;
    end if;
  end loop;
end $pin$;

-- ── §1 THE SAME BODIES, PLANNED ONCE PER BACKEND ─────────────────────────────
create or replace function public.hr_admitted(p_user uuid)
 returns boolean
 language plpgsql
 volatile
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- GM-TOOLS (2027-03-13-gm-tools.sql): a banned account is admitted nowhere: REST, the engine, realtime, another player's look-up.
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): nor is an account set to be deleted, open game or closed.
  select p_user is not null
     and not exists (select 1 from public.hr_bans b where b.user_id = p_user)
     and not exists (select 1 from public.hr_account_deletions d where d.user_id = p_user)
     and (coalesce((select not f.enabled from public.hr_flags f where f.key = 'closed_mode'), false)
          or exists (select 1 from public.hr_access_allowlist a where a.user_id = p_user))
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_hearth_fire_size(p_fuel bigint, p_goal bigint, p_boss integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select jsonb_build_object('fuel_marks', x.fm, 'marks', x.m, 'pm', r.floor_pm + r.step_pm * x.m)
    from public.hr_hearth_fire_rule r
   cross join lateral (select least(r.marks, floor(r.marks::numeric * greatest(0, coalesce(p_fuel, 0)) / greatest(1, coalesce(p_goal, 1))))::int as fm) f
   cross join lateral (select f.fm, least(r.marks, f.fm + greatest(0, coalesce(p_boss, 0)))::int as m) x
   where r.id
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_hearthrise_next(p_at timestamp with time zone)
 returns TABLE(event_id text, starts timestamp with time zone, ends timestamp with time zone)
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 rows 1000
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return query

  select e.event_id, w.starts, w.ends
    from public.hr_live_events e
   cross join lateral public.hr_live_event_windows(e.event_id, p_at, p_at + interval '91 days') w
   where e.sized_by = 'fire' and w.starts >= p_at
   order by w.starts, e.event_id
   limit 1
  ;
end
$plc$;

create or replace function public.hr_market_eligible(p_user uuid)
 returns boolean
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select exists (select 1 from public.player_state ps cross join public.hr_market_config c
                  where ps.user_id = p_user and public.hr_char_level(ps.level_xp) >= c.min_level)
      -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): the maker's door reads the company's making trades (a trade with a refine or make kind) on 09's table
      or exists (select 1 from public.company_trade_xp x cross join public.hr_market_config c
                  where x.user_id = p_user and public.hr_trade_level(x.xp) >= c.min_skill_level
                    and exists (select 1 from public.hr_trade_kinds k where k.trade = x.trade_id and k.stage <> 'gather'))
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_name_fold(p_text text)
 returns text
 language plpgsql
 immutable
 parallel safe
 cost 100
 set search_path = pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select regexp_replace(
           regexp_replace(
             translate(
               regexp_replace(
                 lower(translate(normalize(coalesce(p_text, ''), NFKD),
                   -- Cyrillic upper, Cyrillic lower, Greek upper, Greek lower → Latin
                   U&'\0410\0412\0415\041A\041C\041D\041E\0420\0421\0422\0423\0425\0406\0408\0405'
                   || U&'\0430\0432\0435\043A\043C\043D\043E\0440\0441\0442\0443\0445\0456\0458\0455\0501\04CF\043F'
                   || U&'\0391\0392\0395\0396\0397\0399\039A\039C\039D\039F\03A1\03A4\03A5\03A7'
                   || U&'\03B1\03B2\03B5\03B9\03BA\03BD\03BF\03C1\03C4\03C5\03C7\03B7\03B3'
                   || U&'\0131',                                  -- Latin dotless i (no decomposition)
                   'abekmhopctyxijs'
                   || 'abekmhopctyxijsdln'
                   || 'abezhikmnoptyx'
                   || 'abeikvoptuxny'
                   || 'i')),
                 U&'[\0300-\036F]', '', 'g'),
               '0134579@$!|+8', 'oieastgasiltb'),
             '[^a-z]', '', 'g'),
           '([a-z])\1\1+', '\1\1', 'g')
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_doing(p_user uuid, p_slot integer)
 returns TABLE(kind text, id text)
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 rows 1000
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return query

  select case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end,
         case when ps.active_kind = 'idle' and j.id is not null then j.trade else ps.active_id end
    from public.player_state ps
    left join public.trade_jobs j on j.user_id = ps.user_id and j.slot = ps.slot and j.settled_at is null
   where ps.user_id = p_user and ps.slot = p_slot
  ;
end
$plc$;

create or replace function public.hr_town_extras(p_map text)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select coalesce(
    (select jsonb_build_object('works', jsonb_object_agg(w.project_id, public.hr_town_works_stage(w.stage_at, t.total)))
       from (select x.project_id, x.map_id, public.hr_town_works_stages(x.stage_at, public.hr_town_works_goal(x.project_id)) as stage_at
               from public.hr_town_works x) w
       left join public.town_works_totals t on t.project_id = w.project_id
      where w.map_id = p_map
     having count(*) > 0),
    '{}'::jsonb)
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_held(p_map text)
 returns TABLE(user_id uuid, slot integer, inst integer, live boolean)
 language plpgsql
 stable
 parallel unsafe
 cost 100
 rows 1000
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return query

  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select b.user_id, b.slot::int, b.inst::int,
         -- JOB-WALK (1358-job-walk.sql): an open job holds its stand
         public.hr_town_live_of(case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end, greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds'),
           exists (select 1 from public.hunt_sessions h where h.user_id = b.user_id and h.slot = b.slot and h.ended_at is null))
    from public.town_bodies b
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.trade_jobs j on j.user_id = b.user_id and j.slot = b.slot and j.settled_at is null
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
   where b.map_id = p_map and b.station_id is not null
  ;
end
$plc$;

create or replace function public.hr_town_live(p_user uuid, p_slot integer)
 returns boolean
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select public.hr_town_live_of(
    -- JOB-WALK (1358-job-walk.sql): an open job holds its stand
    (select d.kind from public.hr_town_doing(p_user, p_slot) d),
    greatest((select ts.seen_at from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot),
             (select tp.at from public.town_positions tp where tp.user_id = p_user and tp.slot = p_slot),
             (select ts.away_until - interval '30 seconds' from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot)),
    exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null))
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_live_of(p_kind text, p_seen timestamp with time zone, p_hunting boolean)
 returns boolean
 language plpgsql
 stable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select not coalesce(p_hunting, false)
     and (public.hr_town_work_kind(p_kind) or coalesce(p_seen > now() - interval '30 seconds', false))
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_look(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select jsonb_build_object(
           'name', left(public.hr_character_name(p_user, p_slot), 24),
           'level', public.hr_level_of(p_user, p_slot),
           'role', public.hr_role_view(p_user, p_slot)->>'id',
           -- THE TITLE the hero wears (a catalogue's words, hr_title_of), null when none
           'title', left(public.hr_title_of(p_user, p_slot), 40),
           -- THE OUTFIT the character chose (player_outfits, written only by hr_outfit_set), null when none or no longer owned
           'outfit', (select case when po.outfit_id is not null and po.outfit_id = any (public.hr_outfit_owned(p_user, p_slot))
                                  then jsonb_build_object('id', po.outfit_id, 'colors', coalesce(po.colors, '{}'::jsonb)) end
                        from public.player_outfits po where po.user_id = p_user and po.slot = p_slot),
           -- THE HERO'S OWN COLORS, across every outfit (player_outfits.base_colors), null when none were chosen
           'colors', (select nullif(po.base_colors, '{}'::jsonb) from public.player_outfits po where po.user_id = p_user and po.slot = p_slot),
           -- WEAPON-GLOW-SEEN (1104-weapon-glow-seen.sql): the glow tier the hero shows, null when none
           'glow', (select g.tier from public.hero_weapon_glow_pick g where g.user_id = p_user and g.slot = p_slot),
           -- MOUNTS-SEEN (1570-mounts-seen.sql): the mount the hero rides while it walks, null when none or while the switch is off
           'mount', case when public.hr_feature_on('mounts', p_user)
                         then (select m.mount from public.hero_mount_pick m where m.user_id = p_user and m.slot = p_slot) end)
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_me(p_user uuid, p_slot integer)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select jsonb_build_object('map', b.map_id, 'inst', b.inst, 'station', t.station_id, 'stand', t.stand_no,
           'x', t.x, 'y', t.y, 'gx', t.gx, 'gy', t.gy, 'dir', t.dir, 'at', jsonb_build_array(t.sx, t.sy),
           'work', t.why = 'work', 'since_ms', floor(extract(epoch from t.since) * 1000)::bigint)
    from public.town_bodies b
    cross join lateral public.hr_town_bodies_at(b.map_id, b.inst, null, b.user_id, b.slot) t
   where b.user_id = p_user and b.slot = p_slot and b.station_id is not null and t.sx is not null
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_shows_of(p_map text)
 returns jsonb
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select jsonb_build_object('round', jsonb_build_object(
           'by', case when coalesce(ps.presence_quiet, false) then null else left(public.hr_character_name(s.user_id, s.slot), 24) end,
           'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint,
           'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint,
           'now_ms', floor(extract(epoch from now()) * 1000)::bigint))
    from public.town_shows s
    left join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot
   where s.map_id = p_map and s.sink_id = 'round' and s.starts_at <= now() and s.ends_at > now()
   order by s.starts_at
   limit 1
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_station_for(p_map text, p_kind text, p_id text)
 returns text
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select coalesce(
    (select h.station_id from public.hr_town_station_hosts h
      where h.map_id = p_map and h.kind = p_kind
        and (h.activity_id = p_id
             or (h.activity_id = '*' and h.skill = '*')
             or (h.activity_id = '*' and h.skill = (select a.req_skill from public.hr_activities a
                                                    where a.kind = p_kind and a.activity_id = p_id)))
      order by case when h.activity_id = p_id then 0 when h.skill <> '*' then 1 else 2 end
      limit 1),
    (select s.station_id from public.hr_town_stations s where s.map_id = p_map and s.role = 'idle' order by s.ord limit 1))
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_work_kind(p_kind text)
 returns boolean
 language plpgsql
 immutable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select coalesce(p_kind in ('gather', 'artisan', 'training', 'trade'), false)
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_works_goal(p_project text)
 returns bigint
 language plpgsql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select case when t.finished_at is not null or coalesce(t.total, 0) >= x.goal then greatest(coalesce(t.total, 0), 1) else x.goal end
    from public.hr_town_works w
    cross join lateral (select case when w.per_active > 0
                                    then greatest(w.stage_at[cardinality(w.stage_at)],
                                                  coalesce((select g.goal from public.hr_town_works_goals g where g.project_id = w.project_id), 0))
                                    else w.stage_at[cardinality(w.stage_at)] end as goal) x
    left join public.town_works_totals t on t.project_id = w.project_id
   where w.project_id = p_project
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_works_stage(p_at bigint[], p_total bigint)
 returns integer
 language plpgsql
 immutable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select count(*)::int - 1 from unnest(p_at) a where a <= greatest(coalesce(p_total, 0), 0)
  ) as hr_q(v) limit 1);
end
$plc$;

create or replace function public.hr_town_works_stages(p_at bigint[], p_goal bigint)
 returns bigint[]
 language plpgsql
 immutable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $plc$
-- PLAN-CACHE (2220-town-plan-cache.generated.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (

  select case
    when coalesce(cardinality(p_at), 0) < 2 or p_at[cardinality(p_at)] <= 0 or p_goal is null or p_goal <= p_at[cardinality(p_at)] then p_at
    else (select array_agg(case when i = cardinality(p_at) then p_goal else floor(p_at[i]::numeric * p_goal / p_at[cardinality(p_at)])::bigint end order by i)
            from generate_subscripts(p_at, 1) i)
  end
  ) as hr_q(v) limit 1);
end
$plc$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED; the probe hero and the pg_temp pre-images roll back ──────────
-- Fails on the pre-image (every function still sql) and on any body, property or answer that moved.
do $check$
declare
  c_probe constant uuid := '000000d6-0000-4000-a000-00005e77c0e0';
  r record; v jsonb; v_n int; v_ex text; v_total int := 0;
begin
  -- (a) THE SHAPE: plpgsql, the pinned body, every kept property (a set-returning one stays set-returning).
  for r in select * from (values
    ('public.hr_admitted(uuid)', '167ac3fff71a9ec551a137d178a6f1c4', 'v', false, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_hearth_fire_size(bigint,bigint,integer)', '86708618f7101f12ae44e571f485d24f', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_hearthrise_next(timestamp with time zone)', '63d97f4ede6d62114a82fa21640d8aa9', 's', true, false, 'u', '["search_path=public, pg_catalog"]', true),
    ('public.hr_market_eligible(uuid)', '9b724a426fb637d8dc057f97b4e80246', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_name_fold(text)', '3232288ce91a87f26cd3491e50d4d733', 'i', false, false, 's', '["search_path=pg_catalog"]', false),
    ('public.hr_town_doing(uuid,integer)', 'fbe1402354e69dd48beb58197b31593e', 's', true, false, 'u', '["search_path=public, pg_catalog"]', true),
    ('public.hr_town_extras(text)', '38c283500e45bb156aa09413432b05a0', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_held(text)', 'a8cd575060e7adfb5b791df8e5fe46d2', 's', false, false, 'u', '["search_path=public, pg_catalog"]', true),
    ('public.hr_town_live(uuid,integer)', '7056353838360457d11e2ba8a2069705', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_live_of(text,timestamp with time zone,boolean)', 'd9110ece8e74ba4d2b35aa0467425af2', 's', false, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_look(uuid,integer)', '2db6da687086d2a4a3a5b1901380b4ba', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_me(uuid,integer)', '73084f76da308700aba0f9da88b24ca0', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_shows_of(text)', '65563d5dc817501caa64187a7d3e988c', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_station_for(text,text,text)', '62ab6c9d2ed2433c5a905ceb7b75bcdf', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_work_kind(text)', 'fa434e1164865f2911d5a6f5eb827df2', 'i', false, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_works_goal(text)', '3e1d22a155dc95b25825e0e607f1a054', 's', true, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_works_stage(bigint[],bigint)', 'a0c536a6691b3800915be9dc10f65097', 'i', false, false, 'u', '["search_path=public, pg_catalog"]', false),
    ('public.hr_town_works_stages(bigint[],bigint)', 'd936309e69a80ff93fc3726d014e26a6', 'i', false, false, 'u', '["search_path=public, pg_catalog"]', false)
  ) as t(sig, post, vol, secdef, isstrict, par, cfg, retset) loop
    if not exists (select 1 from pg_proc p join pg_language l on l.oid = p.prolang
                    where p.oid = to_regprocedure(r.sig) and l.lanname = 'plpgsql' and md5(replace(p.prosrc, chr(13), '')) = r.post
                      and p.provolatile = r.vol and p.prosecdef = r.secdef and p.proisstrict = r.isstrict and p.proparallel = r.par
                      and coalesce(to_jsonb(p.proconfig)::text, 'null') = coalesce(r.cfg::jsonb::text, 'null') and p.proretset = r.retset) then
      raise exception '2220 §2(a): % is not this file''s plpgsql image with its properties kept', r.sig;
    end if;
  end loop;

  begin
    -- A PROBE HERO, so the replay (no characters yet) exercises every (uuid, integer) body; production adds its own.
    insert into auth.users (id) values (c_probe) on conflict (id) do nothing;
    if to_regclass('public.hr_access_allowlist') is not null then
      insert into public.hr_access_allowlist (user_id, note) values (c_probe, '2220 §2 probe') on conflict (user_id) do nothing;
    end if;
    perform set_config('request.jwt.claim.sub', c_probe::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '2220 §2-harness: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);

    -- (b) THE ANSWERS: each function against its SQL pre-image (a pg_temp copy), as text, over the probe inputs.

    execute $pre$create or replace function pg_temp.hrpc_hr_admitted(p_user uuid)
 returns boolean
 language sql
 volatile
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  -- GM-TOOLS (2027-03-13-gm-tools.sql): a banned account is admitted nowhere: REST, the engine, realtime, another player's look-up.
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): nor is an account set to be deleted, open game or closed.
  select p_user is not null
     and not exists (select 1 from public.hr_bans b where b.user_id = p_user)
     and not exists (select 1 from public.hr_account_deletions d where d.user_id = p_user)
     and (coalesce((select not f.enabled from public.hr_flags f where f.key = 'closed_mode'), false)
          or exists (select 1 from public.hr_access_allowlist a where a.user_id = p_user));
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select id from auth.users union select user_id from public.player_state union select user_id from public.hr_bans
           union select user_id from public.hr_account_deletions union select unnest(array[null, '00000000-0000-0000-0000-000000000000'::uuid])) t(x)) p0(x)
           where public.hr_admitted(p0.x)::text is distinct from pg_temp.hrpc_hr_admitted(p0.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_admitted answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_hearth_fire_size(p_fuel bigint, p_goal bigint, p_boss integer)
 returns jsonb
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select jsonb_build_object('fuel_marks', x.fm, 'marks', x.m, 'pm', r.floor_pm + r.step_pm * x.m)
    from public.hr_hearth_fire_rule r
   cross join lateral (select least(r.marks, floor(r.marks::numeric * greatest(0, coalesce(p_fuel, 0)) / greatest(1, coalesce(p_goal, 1))))::int as fm) f
   cross join lateral (select f.fm, least(r.marks, f.fm + greatest(0, coalesce(p_boss, 0)))::int as m) x
   where r.id
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'), coalesce(p1.x::text, 'null'), coalesce(p2.x::text, 'null'))) as example
            from (select x from (select unnest(array[null, -5, 0, 1, 50, 83, 100, 1000, 5000, 13363, 123456, 1210421, 13034431, 200000000]::bigint[])
           union select level_xp from public.player_state) t(x)) p0(x) cross join (select x from (select unnest(array[null, -5, 0, 1, 50, 83, 100, 1000, 5000, 13363, 123456, 1210421, 13034431, 200000000]::bigint[])
           union select level_xp from public.player_state) t(x)) p1(x) cross join (select x from unnest(array[null, -1, 0, 1, 2, 3, 4, 5, 9, 10, 15, 20, 30, 45, 50, 60, 75, 99, 100, 120, 150, 1000]::int[]) x) p2(x)
           where public.hr_hearth_fire_size(p0.x, p1.x, p2.x)::text is distinct from pg_temp.hrpc_hr_hearth_fire_size(p0.x, p1.x, p2.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_hearth_fire_size answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_hearthrise_next(p_at timestamp with time zone)
 returns TABLE(event_id text, starts timestamp with time zone, ends timestamp with time zone)
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 rows 1000
 set search_path = public, pg_catalog
as $sqlpre$
  select e.event_id, w.starts, w.ends
    from public.hr_live_events e
   cross join lateral public.hr_live_event_windows(e.event_id, p_at, p_at + interval '91 days') w
   where e.sized_by = 'fire' and w.starts >= p_at
   order by w.starts, e.event_id
   limit 1
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from unnest(array[now(), now() - interval '1 day', now() + interval '1 day', null]::timestamptz[]) x) p0(x)
           where (select coalesce(array_agg(r::text order by r::text), '{}') from public.hr_hearthrise_next(p0.x) r) is distinct from (select coalesce(array_agg(r::text order by r::text), '{}') from pg_temp.hrpc_hr_hearthrise_next(p0.x) r)$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_hearthrise_next answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_market_eligible(p_user uuid)
 returns boolean
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select exists (select 1 from public.player_state ps cross join public.hr_market_config c
                  where ps.user_id = p_user and public.hr_char_level(ps.level_xp) >= c.min_level)
      -- ONE-TOWN-WORK-CUT (1079-one-town-work-cut.sql): the maker's door reads the company's making trades (a trade with a refine or make kind) on 09's table
      or exists (select 1 from public.company_trade_xp x cross join public.hr_market_config c
                  where x.user_id = p_user and public.hr_trade_level(x.xp) >= c.min_skill_level
                    and exists (select 1 from public.hr_trade_kinds k where k.trade = x.trade_id and k.stage <> 'gather'))
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select user_id from public.player_state union select id from (select id from public.hunt_sessions order by entered_at desc limit 200) s
           union select '00000000-0000-0000-0000-000000000000'::uuid) t(x)) p0(x)
           where public.hr_market_eligible(p0.x)::text is distinct from pg_temp.hrpc_hr_market_eligible(p0.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_market_eligible answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_name_fold(p_text text)
 returns text
 language sql
 immutable
 parallel safe
 cost 100
 set search_path = pg_catalog
as $sqlpre$
  select regexp_replace(
           regexp_replace(
             translate(
               regexp_replace(
                 lower(translate(normalize(coalesce(p_text, ''), NFKD),
                   -- Cyrillic upper, Cyrillic lower, Greek upper, Greek lower → Latin
                   U&'\0410\0412\0415\041A\041C\041D\041E\0420\0421\0422\0423\0425\0406\0408\0405'
                   || U&'\0430\0432\0435\043A\043C\043D\043E\0440\0441\0442\0443\0445\0456\0458\0455\0501\04CF\043F'
                   || U&'\0391\0392\0395\0396\0397\0399\039A\039C\039D\039F\03A1\03A4\03A5\03A7'
                   || U&'\03B1\03B2\03B5\03B9\03BA\03BD\03BF\03C1\03C4\03C5\03C7\03B7\03B3'
                   || U&'\0131',                                  -- Latin dotless i (no decomposition)
                   'abekmhopctyxijs'
                   || 'abekmhopctyxijsdln'
                   || 'abezhikmnoptyx'
                   || 'abeikvoptuxny'
                   || 'i')),
                 U&'[\0300-\036F]', '', 'g'),
               '0134579@$!|+8', 'oieastgasiltb'),
             '[^a-z]', '', 'g'),
           '([a-z])\1\1+', '\1\1', 'g')
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select name from public.character_names union select display_name from public.profiles
           union select unnest(array[null, '', 'Aldric', 'АВС', 'aaaa', 'B0b 4 Prez!', 'Ünïcode', 'a b-c_d'])) t(x)) p0(x)
           where public.hr_name_fold(p0.x)::text is distinct from pg_temp.hrpc_hr_name_fold(p0.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_name_fold answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_doing(p_user uuid, p_slot integer)
 returns TABLE(kind text, id text)
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 rows 1000
 set search_path = public, pg_catalog
as $sqlpre$
  select case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end,
         case when ps.active_kind = 'idle' and j.id is not null then j.trade else ps.active_id end
    from public.player_state ps
    left join public.trade_jobs j on j.user_id = ps.user_id and j.slot = ps.slot and j.settled_at is null
   where ps.user_id = p_user and ps.slot = p_slot
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(w.a1::text, 'null'), coalesce(w.a2::text, 'null'))) as example
            from (select user_id, slot from public.player_state union all select '00000000-0000-0000-0000-000000000000'::uuid, 0) w(a1, a2)
           where (select coalesce(array_agg(r::text order by r::text), '{}') from public.hr_town_doing(w.a1, w.a2) r) is distinct from (select coalesce(array_agg(r::text order by r::text), '{}') from pg_temp.hrpc_hr_town_doing(w.a1, w.a2) r)$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_doing answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_extras(p_map text)
 returns jsonb
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select coalesce(
    (select jsonb_build_object('works', jsonb_object_agg(w.project_id, public.hr_town_works_stage(w.stage_at, t.total)))
       from (select x.project_id, x.map_id, public.hr_town_works_stages(x.stage_at, public.hr_town_works_goal(x.project_id)) as stage_at
               from public.hr_town_works x) w
       left join public.town_works_totals t on t.project_id = w.project_id
      where w.map_id = p_map
     having count(*) > 0),
    '{}'::jsonb)
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select map_id from public.hr_town_maps union select unnest(array[null, 'nope'])) t(x)) p0(x)
           where public.hr_town_extras(p0.x)::text is distinct from pg_temp.hrpc_hr_town_extras(p0.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_extras answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_held(p_map text)
 returns TABLE(user_id uuid, slot integer, inst integer, live boolean)
 language sql
 stable
 parallel unsafe
 cost 100
 rows 1000
 set search_path = public, pg_catalog
as $sqlpre$
  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select b.user_id, b.slot::int, b.inst::int,
         -- JOB-WALK (1358-job-walk.sql): an open job holds its stand
         public.hr_town_live_of(case when ps.active_kind = 'idle' and j.id is not null then 'trade' else ps.active_kind end, greatest(ts.seen_at, tp.at, ts.away_until - interval '30 seconds'),
           exists (select 1 from public.hunt_sessions h where h.user_id = b.user_id and h.slot = b.slot and h.ended_at is null))
    from public.town_bodies b
    left join public.player_state ps on ps.user_id = b.user_id and ps.slot = b.slot
    left join public.trade_jobs j on j.user_id = b.user_id and j.slot = b.slot and j.settled_at is null
    left join public.town_seen ts on ts.user_id = b.user_id and ts.slot = b.slot
    left join public.town_positions tp on tp.user_id = b.user_id and tp.slot = b.slot
   where b.map_id = p_map and b.station_id is not null
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select map_id from public.hr_town_maps union select unnest(array[null, 'nope'])) t(x)) p0(x)
           where (select coalesce(array_agg(r::text order by r::text), '{}') from public.hr_town_held(p0.x) r) is distinct from (select coalesce(array_agg(r::text order by r::text), '{}') from pg_temp.hrpc_hr_town_held(p0.x) r)$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_held answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_live(p_user uuid, p_slot integer)
 returns boolean
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  -- PRESENCE-BATCH (1183-presence-batch.sql): a hidden page's hold counts as a stamp 30 s before it
  select public.hr_town_live_of(
    -- JOB-WALK (1358-job-walk.sql): an open job holds its stand
    (select d.kind from public.hr_town_doing(p_user, p_slot) d),
    greatest((select ts.seen_at from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot),
             (select tp.at from public.town_positions tp where tp.user_id = p_user and tp.slot = p_slot),
             (select ts.away_until - interval '30 seconds' from public.town_seen ts where ts.user_id = p_user and ts.slot = p_slot)),
    exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null))
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(w.a1::text, 'null'), coalesce(w.a2::text, 'null'))) as example
            from (select user_id, slot from public.player_state union all select '00000000-0000-0000-0000-000000000000'::uuid, 0) w(a1, a2)
           where public.hr_town_live(w.a1, w.a2)::text is distinct from pg_temp.hrpc_hr_town_live(w.a1, w.a2)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_live answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_live_of(p_kind text, p_seen timestamp with time zone, p_hunting boolean)
 returns boolean
 language sql
 stable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select not coalesce(p_hunting, false)
     and (public.hr_town_work_kind(p_kind) or coalesce(p_seen > now() - interval '30 seconds', false))
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'), coalesce(p1.x::text, 'null'), coalesce(p2.x::text, 'null'))) as example
            from (select x from (select distinct kind from public.hr_activities union select unnest(array[null, 'idle', 'trade', 'combat', 'nope'])) t(x)) p0(x) cross join (select x from unnest(array[now(), now() - interval '1 day', now() + interval '1 day', null]::timestamptz[]) x) p1(x) cross join (select x from unnest(array[true, false, null]) x) p2(x)
           where public.hr_town_live_of(p0.x, p1.x, p2.x)::text is distinct from pg_temp.hrpc_hr_town_live_of(p0.x, p1.x, p2.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_live_of answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_look(p_user uuid, p_slot integer)
 returns jsonb
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select jsonb_build_object(
           'name', left(public.hr_character_name(p_user, p_slot), 24),
           'level', public.hr_level_of(p_user, p_slot),
           'role', public.hr_role_view(p_user, p_slot)->>'id',
           -- THE TITLE the hero wears (a catalogue's words, hr_title_of), null when none
           'title', left(public.hr_title_of(p_user, p_slot), 40),
           -- THE OUTFIT the character chose (player_outfits, written only by hr_outfit_set), null when none or no longer owned
           'outfit', (select case when po.outfit_id is not null and po.outfit_id = any (public.hr_outfit_owned(p_user, p_slot))
                                  then jsonb_build_object('id', po.outfit_id, 'colors', coalesce(po.colors, '{}'::jsonb)) end
                        from public.player_outfits po where po.user_id = p_user and po.slot = p_slot),
           -- THE HERO'S OWN COLORS, across every outfit (player_outfits.base_colors), null when none were chosen
           'colors', (select nullif(po.base_colors, '{}'::jsonb) from public.player_outfits po where po.user_id = p_user and po.slot = p_slot),
           -- WEAPON-GLOW-SEEN (1104-weapon-glow-seen.sql): the glow tier the hero shows, null when none
           'glow', (select g.tier from public.hero_weapon_glow_pick g where g.user_id = p_user and g.slot = p_slot),
           -- MOUNTS-SEEN (1570-mounts-seen.sql): the mount the hero rides while it walks, null when none or while the switch is off
           'mount', case when public.hr_feature_on('mounts', p_user)
                         then (select m.mount from public.hero_mount_pick m where m.user_id = p_user and m.slot = p_slot) end)
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(w.a1::text, 'null'), coalesce(w.a2::text, 'null'))) as example
            from (select user_id, slot from public.player_state union all select '00000000-0000-0000-0000-000000000000'::uuid, 0) w(a1, a2)
           where public.hr_town_look(w.a1, w.a2)::text is distinct from pg_temp.hrpc_hr_town_look(w.a1, w.a2)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_look answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_me(p_user uuid, p_slot integer)
 returns jsonb
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select jsonb_build_object('map', b.map_id, 'inst', b.inst, 'station', t.station_id, 'stand', t.stand_no,
           'x', t.x, 'y', t.y, 'gx', t.gx, 'gy', t.gy, 'dir', t.dir, 'at', jsonb_build_array(t.sx, t.sy),
           'work', t.why = 'work', 'since_ms', floor(extract(epoch from t.since) * 1000)::bigint)
    from public.town_bodies b
    cross join lateral public.hr_town_bodies_at(b.map_id, b.inst, null, b.user_id, b.slot) t
   where b.user_id = p_user and b.slot = p_slot and b.station_id is not null and t.sx is not null
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(w.a1::text, 'null'), coalesce(w.a2::text, 'null'))) as example
            from (select user_id, slot from public.player_state union all select '00000000-0000-0000-0000-000000000000'::uuid, 0) w(a1, a2)
           where public.hr_town_me(w.a1, w.a2)::text is distinct from pg_temp.hrpc_hr_town_me(w.a1, w.a2)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_me answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_shows_of(p_map text)
 returns jsonb
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select jsonb_build_object('round', jsonb_build_object(
           'by', case when coalesce(ps.presence_quiet, false) then null else left(public.hr_character_name(s.user_id, s.slot), 24) end,
           'from_ms', floor(extract(epoch from s.starts_at) * 1000)::bigint,
           'until_ms', floor(extract(epoch from s.ends_at) * 1000)::bigint,
           'now_ms', floor(extract(epoch from now()) * 1000)::bigint))
    from public.town_shows s
    left join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot
   where s.map_id = p_map and s.sink_id = 'round' and s.starts_at <= now() and s.ends_at > now()
   order by s.starts_at
   limit 1
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select map_id from public.hr_town_maps union select unnest(array[null, 'nope'])) t(x)) p0(x)
           where public.hr_town_shows_of(p0.x)::text is distinct from pg_temp.hrpc_hr_town_shows_of(p0.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_shows_of answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_station_for(p_map text, p_kind text, p_id text)
 returns text
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select coalesce(
    (select h.station_id from public.hr_town_station_hosts h
      where h.map_id = p_map and h.kind = p_kind
        and (h.activity_id = p_id
             or (h.activity_id = '*' and h.skill = '*')
             or (h.activity_id = '*' and h.skill = (select a.req_skill from public.hr_activities a
                                                    where a.kind = p_kind and a.activity_id = p_id)))
      order by case when h.activity_id = p_id then 0 when h.skill <> '*' then 1 else 2 end
      limit 1),
    (select s.station_id from public.hr_town_stations s where s.map_id = p_map and s.role = 'idle' order by s.ord limit 1))
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'), coalesce(p1.x::text, 'null'), coalesce(p2.x::text, 'null'))) as example
            from (select x from (select map_id from public.hr_town_maps union select unnest(array[null, 'nope'])) t(x)) p0(x) cross join (select x from (select distinct kind from public.hr_activities union select unnest(array[null, 'idle', 'trade', 'combat', 'nope'])) t(x)) p1(x) cross join (select x from (select activity_id from public.hr_activities where kind <> 'combat' union select unnest(array[null, 'nope'])) t(x)) p2(x)
           where public.hr_town_station_for(p0.x, p1.x, p2.x)::text is distinct from pg_temp.hrpc_hr_town_station_for(p0.x, p1.x, p2.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_station_for answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_work_kind(p_kind text)
 returns boolean
 language sql
 immutable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select coalesce(p_kind in ('gather', 'artisan', 'training', 'trade'), false)
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select distinct kind from public.hr_activities union select unnest(array[null, 'idle', 'trade', 'combat', 'nope'])) t(x)) p0(x)
           where public.hr_town_work_kind(p0.x)::text is distinct from pg_temp.hrpc_hr_town_work_kind(p0.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_work_kind answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_works_goal(p_project text)
 returns bigint
 language sql
 stable
 security definer
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select case when t.finished_at is not null or coalesce(t.total, 0) >= x.goal then greatest(coalesce(t.total, 0), 1) else x.goal end
    from public.hr_town_works w
    cross join lateral (select case when w.per_active > 0
                                    then greatest(w.stage_at[cardinality(w.stage_at)],
                                                  coalesce((select g.goal from public.hr_town_works_goals g where g.project_id = w.project_id), 0))
                                    else w.stage_at[cardinality(w.stage_at)] end as goal) x
    left join public.town_works_totals t on t.project_id = w.project_id
   where w.project_id = p_project
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'))) as example
            from (select x from (select project_id from public.hr_town_works union select unnest(array[null, 'nope'])) t(x)) p0(x)
           where public.hr_town_works_goal(p0.x)::text is distinct from pg_temp.hrpc_hr_town_works_goal(p0.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_works_goal answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_works_stage(p_at bigint[], p_total bigint)
 returns integer
 language sql
 immutable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select count(*)::int - 1 from unnest(p_at) a where a <= greatest(coalesce(p_total, 0), 0)
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'), coalesce(p1.x::text, 'null'))) as example
            from (select x from (select stage_at from public.hr_town_works union select unnest(array[null, '{}'::bigint[]::text, '{0}', '{0,10}', '{0,7,100}', '{0,0}'])::bigint[]) t(x)) p0(x) cross join (select x from (select unnest(array[null, -5, 0, 1, 50, 83, 100, 1000, 5000, 13363, 123456, 1210421, 13034431, 200000000]::bigint[])
           union select level_xp from public.player_state) t(x)) p1(x)
           where public.hr_town_works_stage(p0.x, p1.x)::text is distinct from pg_temp.hrpc_hr_town_works_stage(p0.x, p1.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_works_stage answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    execute $pre$create or replace function pg_temp.hrpc_hr_town_works_stages(p_at bigint[], p_goal bigint)
 returns bigint[]
 language sql
 immutable
 parallel unsafe
 cost 100
 set search_path = public, pg_catalog
as $sqlpre$
  select case
    when coalesce(cardinality(p_at), 0) < 2 or p_at[cardinality(p_at)] <= 0 or p_goal is null or p_goal <= p_at[cardinality(p_at)] then p_at
    else (select array_agg(case when i = cardinality(p_at) then p_goal else floor(p_at[i]::numeric * p_goal / p_at[cardinality(p_at)])::bigint end order by i)
            from generate_subscripts(p_at, 1) i)
  end
$sqlpre$$pre$;
    execute $probe$select count(*)::int as n, min(concat_ws(' / ', coalesce(p0.x::text, 'null'), coalesce(p1.x::text, 'null'))) as example
            from (select x from (select stage_at from public.hr_town_works union select unnest(array[null, '{}'::bigint[]::text, '{0}', '{0,10}', '{0,7,100}', '{0,0}'])::bigint[]) t(x)) p0(x) cross join (select x from (select unnest(array[null, -5, 0, 1, 50, 83, 100, 1000, 5000, 13363, 123456, 1210421, 13034431, 200000000]::bigint[])
           union select level_xp from public.player_state) t(x)) p1(x)
           where public.hr_town_works_stages(p0.x, p1.x)::text is distinct from pg_temp.hrpc_hr_town_works_stages(p0.x, p1.x)::text$probe$ into v_n, v_ex;
    if v_n <> 0 then raise exception '2220 §2(b): hr_town_works_stages answers differently from its SQL pre-image on % input(s), e.g. (%)', v_n, v_ex; end if;
    v_total := v_total + 1;

    if v_total <> 18 then raise exception '2220 §2(b)-harness: % of 18 functions probed', v_total; end if;
    raise exception '2220 §2: ok' using errcode = 'P0001';
  exception when sqlstate 'P0001' then
    if sqlerrm <> '2220 §2: ok' then raise; end if;
  end;
end $check$;
