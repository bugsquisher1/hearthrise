-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1946-talent-roads.sql — THE NEW TALENTS ON THE SERVER: THE ROADS OF EVERY WEAPON TYPE AND THE HEARTH
--   (claude/project-thread-yk2wwe, 2026-12-23; owner 2026-12-23 04:09Z: "you're making a real choice per character / build", "a baseline tree
--   for every character"; the whole plan approved 13:47Z).
--
-- STATUS: supabase/migration-notes/1946-talent-roads.sql.json (STAGED until the Coordinator applies it).
-- ORDER: right after 1945-talent-roads-catalogue.generated.sql (the rows every check reads). One transaction by the apply tool; never begin/commit
--   here. EDGE: the hr-accrue that reads `weapons` and `hearth` goes out right after. In the minutes between, an open hunt plays with no Talents.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- A hero has Road Points, the same count for each weapon type, and Hearth Points, once. A weapon type has three Roads of twelve steps. hero_talents
-- holds what is learned: { weapons: { type: { steps, picks, both, bonus, follow } }, hearth, favored }. The rules are src/core/roads.js's
-- (buildProblems, autoSpend, pointsAt), restated here as hr_talent_problem, hr_talent_walk and the three point counts; tests/talent-roads.mjs
-- plays both on the same builds and compares.
--   EVERY POINT COMES BACK. No learned talent of the old map carries over. A hero whose points were spent for it stays on auto-spend, along the
--   first Road of the weapon type in hand. A hero that spent its own is asked again. One hero_talent_log row a hero says how many came back.
--   WHAT COSTS WHAT (approved table): new points are free; switching between the two Talents of a pick and going back to a build used before
--   are free in town; using a new build is free under Level 40 and for the first three of each weapon type, then costs a reset; a reset is free
--   under Level 40, the first after that is free, then today's price.
--   IN A HUNT a hero may learn new points and set auto-spend (both only add; auto-spend itself adds there), as today: the engine plays them from
--   the seed horizon (1366's hold). A reset, a switch and another build are made in town (hunt_open): this ends 1491's reset in a hunt.
--   A DEATH that takes a Level takes no learned Talent back; no new point comes until the Level returns.
--
-- ── CONTRACT ─────────────────────────────────────────────────────────────────
-- hr_talent_learn(p_slot, p_weapon, p_build jsonb, p_hearth jsonb, p_favored, p_idem)   the hero's Talents as they should stand: more of what is
--     learned, a switched pick, another Favored Enemy. Less of anything answers needs_reset.
-- hr_talent_auto_set(p_slot, p_weapon, p_road, p_idem)       follow a Road (null: auto-spend off)
-- hr_talent_reset(p_slot, p_price, p_idem)                   every point back (signature unchanged)
-- hr_talent_build_save(p_slot, p_id, p_name, p_weapon, p_build jsonb, p_hearth jsonb, p_idem)   save the learned build (p_build null), save a planned one, or name one (p_id)
-- hr_talent_build_use(p_slot, p_id, p_price, p_idem)         wear a saved build, at the price the server quotes
-- hr_talent_build_delete(p_slot, p_id, p_idem)
-- hr_talent_builds(p_slot)                                   a read: the saved builds (the envelope carries their count alone)
-- Every write is keyed, gated, settled first, under the hero's lock, and answers { ok, talents, envelope } or { ok: false, error }.
-- ERRORS new here: needs_reset, one_road, both_level, hearth_full, favored_level, no_build, build_active, bad_name, build_empty.
-- DROPPED: hr_talent_spend, hr_talent_spend_plan, hr_talent_spend_suggested, the old map's five tables and its internal functions.
--
-- ── EXPLOIT SURFACE (pre-EA Security list) ───────────────────────────────────
-- The client sends a whole build. It is rebuilt key by key from the catalogue (hr_talent_build_of: an unknown Road, Talent or key, or a count that is
-- no whole number, refuses it) and judged against the points of the server's own Level. A price is only compared. Gold moves only out, through
-- hr_apply, once a key. No value crosses to another player and nothing is paid out.
-- BOUNDED, ACCEPTED: a build saved with few points and grown later was never paid for as a new build. A hero has at most 32 saved builds, each of
-- them grows once, and all it saves is its own reset gold.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- A settle that credits a Level writes one hero_talents row and one journal row, as before. The envelope's section is smaller than the old one
-- (no node list, no saved build). Saved builds: at most 32 rows of about 400 bytes a hero, read when their list is opened.
-- REVERSIBLE: hero_talent_log's `refund` rows hold what each hero had learned (meta.nodes) and its plan (meta.plan); the old files put the map back.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS ────────────────────────────────────────────────
do $mig$
declare v_md5 text; r record;
begin
  if to_regclass('public.hr_talent_roads') is null or to_regclass('public.hr_talent_config') is null then
    raise exception 'PRECONDITION: apply 1945-talent-roads-catalogue.generated.sql first'; end if;
  if to_regprocedure('public.hr_hunt_talents_hold(uuid,integer)') is null or to_regprocedure('public.hr_talent_reset_quote(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_open_refusal(text,uuid,integer)') is null or to_regprocedure('public.hr_talent_test_read(uuid,integer,jsonb)') is null then
    raise exception 'PRECONDITION: apply 1130-lever-sweep.sql, 1366-talents-in-hunt.sql, 1473-talent-reset-free.sql and 1565-talent-test.sql first'; end if;
  for r in select * from (values
      ('public.hr_create_character__as(integer,text)', '462900251b843ff4c0cefca9858c04f1', 'd59d6cf9a844b275822db5c20548cce7'),
      ('public.hr_talent_reset(integer,bigint,uuid)', 'b09e5c694c6f57474ec8045cea6b4d43', 'b4c8319bac91d6e9d8f43ee035464280'),
      ('public.hr_talent_spent(jsonb)', '9c550a3f4ce3a7ba67d36c16801bdef0', '7d155df754c8b85634d0148ba57633b8'),
      ('public.hr_talent_standing()', '1adbeb68ade033f47075f328d950a9be', '9c954a1a671303145bbc31eb6684875b'),
      ('public.hr_talent_test_read(uuid,integer,jsonb)', 'c2487f16d2f0a686740266674d2d5686', 'a17e82d867db56c84df67479ce0427a9'),
      ('public.hr_talents_live_of(uuid,integer)', '94916d0e97c23f6d7c2b14c517a09398', '4e2439b1dc56dce804108574dc5cb38e'),
      ('public.hr_talents_view(uuid,integer)', '178ec683fc7d727834007fda0da3cca6', '348c49d5b3574a0731f3a3998d4a25c8')
      ) x(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null or v_md5 not in (r.pre, r.post) then
      raise exception 'PIN: % is neither the image this file was written against nor its own (md5 %): another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE TABLES: every point back, one journal row a hero ──────────────────
drop trigger if exists hr_talent_standing on public.player_state;
alter table public.hero_talent_log drop constraint if exists hero_talent_log_verb_check;
alter table public.hero_talent_log add constraint hero_talent_log_verb_check check (verb = any (array[
  'spend', 'suggested', 'build_save', 'build_delete', 'reset', 'auto', 'plan',      -- (the old map's; an append-only journal keeps them)
  'refund', 'learn', 'standing', 'build_use']));
do $mig$
declare v_heroes int := 0;
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hero_talents' and column_name = 'nodes') then
    execute $q$
      insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
      select ps.user_id, ps.slot, 'refund', coalesce(t.spent, 0), public.hr_char_level(ps.level_xp),
             jsonb_strip_nulls(jsonb_build_object('nodes', t.nodes, 'auto', ps.talent_auto,
               'plan', (select b.nodes from public.hero_talent_builds b where b.user_id = ps.user_id and b.slot = ps.slot order by b.saved_at desc limit 1)))
        from public.player_state ps left join public.hero_talents t on t.user_id = ps.user_id and t.slot = ps.slot
       where t.spent > 0 or exists (select 1 from public.hero_talent_builds b where b.user_id = ps.user_id and b.slot = ps.slot) $q$;
    get diagnostics v_heroes = row_count;
    delete from public.hero_talents;
    alter table public.hero_talents drop column nodes, drop column spent;
    alter table public.hero_talents
      add column weapons jsonb not null default '{}'::jsonb check (jsonb_typeof(weapons) = 'object'),
      add column hearth  jsonb not null default '{}'::jsonb check (jsonb_typeof(hearth) = 'object'),
      add column favored text,
      add column made    jsonb not null default '{}'::jsonb check (jsonb_typeof(made) = 'object'),
      add column active  int;
    drop table public.hero_talent_builds;
    -- the first reset after the free Levels is free: a reset made under them no longer counts as it
    update public.player_talent_resets r
       set resets = (select count(*) from public.hero_talent_log l where l.user_id = r.user_id and l.slot = r.slot and l.verb = 'reset' and l.meta ? 'price'
                        and l.level >= (select c.reset_free_until from public.hr_level_costs c where c.id));
    -- an open hunt's held setup reads the hero's row, not the old map
    update public.hunt_setup_holds set setup = setup - 'talents' where setup ? 'talents';
  end if;
  -- AUTO-SPEND, one setting a hero: on, off, or not chosen yet (null: the client asks). A hero that walked its own plan is asked again
  if (select data_type from information_schema.columns where table_schema = 'public' and table_name = 'player_state' and column_name = 'talent_auto') = 'text' then
    alter table public.player_state drop constraint if exists player_state_talent_auto_ck;
    alter table public.player_state alter column talent_auto drop default;
    alter table public.player_state alter column talent_auto type boolean using (case when talent_auto in ('party', 'solo') then true end);
    alter table public.player_state alter column talent_auto set default true;
  end if;
  raise notice '1946: the points of % heroes came back', v_heroes;
end $mig$;
comment on table public.hero_talents is '1946-talent-roads.sql: what a hero has learned. weapons: { type: { steps, picks, both, bonus, follow } }; hearth: { attribute: ranks }; made: new builds used from Level 40, a weapon type; active: the saved build it wears.';
create table if not exists public.hero_talent_builds (
  user_id  uuid not null,
  slot     int not null,
  id       int not null check (id >= 1),
  name     text check (name ~ '^[^[:cntrl:]]{1,24}$'),
  weapon   text not null,
  build    jsonb not null check (jsonb_typeof(build) = 'object'),
  hearth   jsonb not null check (jsonb_typeof(hearth) = 'object'),
  used     boolean not null,
  learned  boolean not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, slot, id),
  foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade
);
alter table public.hero_talent_builds enable row level security;
revoke all on public.hero_talent_builds from public, anon, authenticated, service_role;
comment on table public.hero_talent_builds is '1946-talent-roads.sql: a hero''s saved builds: one weapon type''s Roads and the Hearth. learned: the hero has worn it, so it grows with what the hero learns. used: worn with its points spent, so the hero goes back to it free while it leaves few points unspent (hr_talent_use_free).';

-- the old map: its verbs, its helpers and its rows
drop function if exists public.hr_talent_spend(integer, text, text, uuid);
drop function if exists public.hr_talent_spend_plan(integer, text, uuid);
drop function if exists public.hr_talent_spend_suggested(integer, text, uuid);
drop function if exists public.hr_talent_auto_set(integer, text, uuid);
drop function if exists public.hr_talent_build_save(integer, text, jsonb, uuid);
drop function if exists public.hr_talent_build_problem(jsonb);
drop function if exists public.hr_talent_spend_problem(jsonb, text, text, integer);
drop function if exists public.hr_talent_plan_walk(uuid, integer, boolean);
drop function if exists public.hr_talent_plan_steps(jsonb, jsonb, integer, boolean);
drop function if exists public.hr_talent_plan_ground(uuid, integer);
drop function if exists public.hr_talent_walk_draft(uuid, integer);
drop function if exists public.hr_talent_walk(uuid, integer, text);
drop function if exists public.hr_talent_asks(uuid, integer);
drop function if exists public.hr_talent_points(integer);
drop function if exists public.hr_talent_spent(jsonb);
drop function if exists public.hr_talent_test_read(uuid, integer, jsonb);
drop table if exists public.hr_talent_suggest, public.hr_talent_open, public.hr_talent_options, public.hr_talent_nodes, public.hr_talent_rules;

-- ── §2 THE RULES (src/core/roads.js) ─────────────────────────────────────────
create or replace function public.hr_talent_road_points(p_level integer)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_l int := greatest(1, coalesce(p_level, 1));
begin
  -- TALENT-ROADS (1946; src/core/roads.js pointsAt): every even Level to 52, every tenth from 60 to 200, every fiftieth after
  return least((select c.road_points from public.hr_talent_config c where c.id), v_l / 2) + greatest(0, (least(v_l, 200) - 50) / 10) + greatest(0, (v_l - 200) / 50);
end $fn$;

create or replace function public.hr_talent_hearth_points(p_level integer)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_l int := greatest(1, coalesce(p_level, 1));
begin
  -- TALENT-ROADS (1946; src/core/roads.js pointsAt): every odd Level from 3 to 61, then between the Road Points
  return least((select c.hearth_points from public.hr_talent_config c where c.id), greatest(0, (v_l + 1) / 2 - 1)) + greatest(0, (least(v_l, 199) - 55) / 10) + greatest(0, (v_l - 175) / 50);
end $fn$;

create or replace function public.hr_talent_both_points(p_level integer)
returns integer language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TALENT-ROADS (1946; src/core/roads.js bothAt): the picks that may keep both Talents
  return (select case when p_level < c.both_from then 0 else least(c.both_max, 1 + (p_level - c.both_from) / c.both_every) end from public.hr_talent_config c where c.id);
end $fn$;

create or replace function public.hr_talent_whole(p_v jsonb)
returns integer language plpgsql immutable set search_path = public, pg_catalog as $fn$
begin
  -- TALENT-ROADS (1946): a whole count of 0 to 99999, 0 for none, -1 for anything else
  if p_v is null then return 0; end if;
  return case when jsonb_typeof(p_v) = 'number' and p_v::text ~ '^[0-9]{1,5}$' then (p_v::text)::int else -1 end;
end $fn$;

create or replace function public.hr_talent_spent(p_build jsonb)
returns integer language plpgsql immutable set search_path = public, pg_catalog as $fn$
begin
  -- TALENT-ROADS (1946): the Road Points in a weapon type's build
  return coalesce((select sum(e.value::int) from jsonb_each_text(p_build->'steps') e), 0) + coalesce((select sum(e.value::int) from jsonb_each_text(p_build->'bonus') e), 0);
end $fn$;

create or replace function public.hr_talent_hearth_spent(p_hearth jsonb, p_most integer default null)
returns integer language plpgsql immutable set search_path = public, pg_catalog as $fn$
begin
  -- TALENT-ROADS (1946): the Hearth Points placed; with p_most, those that are no Bonus Rank
  return coalesce((select sum(least(e.value::int, p_most)) from jsonb_each_text(p_hearth) e), 0);
end $fn$;

create or replace function public.hr_talent_build_of(p_weapon text, p_build jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  c public.hr_talent_config%rowtype; r public.hr_talent_roads%rowtype; v_known text[] := '{}'; v_keys text[] := '{}'; v_n int; v_b int; v_at int; v_key text; v_id text;
  v_steps jsonb := '{}'::jsonb; v_picks jsonb := '{}'::jsonb; v_both jsonb := '[]'::jsonb; v_bonus jsonb := '{}'::jsonb;
begin
  -- TALENT-ROADS (1946): a build as only what the rows know (src/core/roads.js cleanBuild), or null for one that holds anything else.
  if p_build is null or jsonb_typeof(p_build) <> 'object' or length(p_build::text) > 4000
     or exists (select 1 from jsonb_object_keys(p_build) k where k not in ('steps', 'picks', 'both', 'bonus'))
     or coalesce(jsonb_typeof(p_build->'steps'), 'object') <> 'object' or coalesce(jsonb_typeof(p_build->'picks'), 'object') <> 'object'
     or coalesce(jsonb_typeof(p_build->'bonus'), 'object') <> 'object' or coalesce(jsonb_typeof(p_build->'both'), 'array') <> 'array' then return null; end if;
  select * into c from public.hr_talent_config where id;
  for r in select * from public.hr_talent_roads x where x.weapon = p_weapon order by x.ord loop
    v_known := v_known || r.id;
    v_n := public.hr_talent_whole(p_build->'steps'->r.id);
    v_b := public.hr_talent_whole(p_build->'bonus'->r.id);
    -- a Bonus Rank follows the nine ranks: every step but the Vow
    if v_n < 0 or v_n > c.steps or v_b < 0 or (v_b > 0 and v_n < c.steps - 1) then return null; end if;
    if v_n > 0 then v_steps := v_steps || jsonb_build_object(r.id, v_n); end if;
    if v_b > 0 then v_bonus := v_bonus || jsonb_build_object(r.id, v_b); end if;
    -- the two picks are the fourth and the eighth step
    for v_at in 1..2 loop
      if v_n < v_at * 4 then continue; end if;
      v_key := r.id || '.c' || v_at;
      v_id := p_build->'picks'->>v_key;
      if v_id is null or not (v_id = any (case v_at when 1 then r.c1 else r.c2 end)) then return null; end if;
      v_keys := v_keys || v_key;
      v_picks := v_picks || jsonb_build_object(v_key, v_id);
      if coalesce(p_build->'both', '[]'::jsonb) ? v_key then v_both := v_both || to_jsonb(v_key); end if;
    end loop;
  end loop;
  if cardinality(v_known) = 0
     or exists (select 1 from jsonb_object_keys(coalesce(p_build->'steps', '{}'::jsonb)) k where not (k = any (v_known)))
     or exists (select 1 from jsonb_object_keys(coalesce(p_build->'bonus', '{}'::jsonb)) k where not (k = any (v_known)))
     or exists (select 1 from jsonb_object_keys(coalesce(p_build->'picks', '{}'::jsonb)) k where not (k = any (v_keys)))
     or jsonb_array_length(coalesce(p_build->'both', '[]'::jsonb)) <> jsonb_array_length(v_both) then return null; end if;
  return jsonb_build_object('steps', v_steps, 'picks', v_picks, 'both', v_both, 'bonus', v_bonus);
end $fn$;

create or replace function public.hr_talent_hearth_of(p_hearth jsonb)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare e record; v_n int; v_out jsonb := '{}'::jsonb; v_all text[] := (select c.attributes from public.hr_talent_config c where c.id);
begin
  -- TALENT-ROADS (1946): the Hearth as only the attributes the rows know, or null
  if p_hearth is null or jsonb_typeof(p_hearth) <> 'object' or length(p_hearth::text) > 1000 then return null; end if;
  for e in select key, value from jsonb_each(p_hearth) loop
    v_n := public.hr_talent_whole(e.value);
    if v_n < 0 or not (e.key = any (v_all)) then return null; end if;
    if v_n > 0 then v_out := v_out || jsonb_build_object(e.key, v_n); end if;
  end loop;
  return v_out;
end $fn$;

create or replace function public.hr_talent_problem(p_build jsonb, p_hearth jsonb, p_level integer, p_was jsonb default null, p_hearth_was jsonb default null)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
declare c public.hr_talent_config%rowtype; v_far int; v_vows int;
begin
  -- TALENT-ROADS (1946; src/core/roads.js buildProblems): why a hero of Level p_level could not have learned this, or null. With what it has
  -- learned beside it (p_was, p_hearth_was) only a part that differs is judged: a death that took a Level leaves its Talents alone.
  select * into c from public.hr_talent_config where id;
  if p_was is null or p_build->'steps' is distinct from p_was->'steps' or p_build->'bonus' is distinct from p_was->'bonus' then
    if public.hr_talent_spent(p_build) > public.hr_talent_road_points(p_level) then return 'no_points'; end if;
    select count(*) filter (where e.value::int > c.half), count(*) filter (where e.value::int = c.steps) into v_far, v_vows from jsonb_each_text(p_build->'steps') e;
    if v_far > 2 or (v_far = 2 and p_level < c.second_road_level) then return 'one_road'; end if;
    if (v_vows > 0 and p_level < c.vow_level) or (v_vows > 1 and p_level < c.second_vow_level) then return 'vow_level'; end if;
  end if;
  if (p_was is null or p_build->'both' is distinct from p_was->'both') and jsonb_array_length(p_build->'both') > public.hr_talent_both_points(p_level) then return 'both_level'; end if;
  if p_hearth_was is null or p_hearth is distinct from p_hearth_was then
    if public.hr_talent_hearth_spent(p_hearth) > public.hr_talent_hearth_points(p_level) then return 'no_points'; end if;
    if public.hr_talent_hearth_spent(p_hearth, c.hearth_max) > c.hearth_points then return 'hearth_full'; end if;
  end if;
  return null;
end $fn$;

create or replace function public.hr_talent_follow(p_weapon text, p_mine jsonb)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- TALENT-ROADS (1946; src/core/roads.js followOf): the Road auto-spend walks for a weapon type: the one the player chose, else the one walked
  -- furthest, else the first offered
  return (select r.id from public.hr_talent_roads r where r.weapon = p_weapon
           order by (r.id = p_mine->>'follow') desc nulls last, coalesce((p_mine->'steps'->>r.id)::int, 0) desc, r.first_offer desc, r.ord limit 1);
end $fn$;

create or replace function public.hr_talent_walk(p_weapon text, p_mine jsonb, p_hearth jsonb, p_level integer, p_with_hearth boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  c public.hr_talent_config%rowtype; m public.hr_talent_roads%rowtype; r public.hr_talent_roads%rowtype;
  v_steps jsonb := coalesce(p_mine->'steps', '{}'::jsonb); v_picks jsonb := coalesce(p_mine->'picks', '{}'::jsonb);
  v_both jsonb := coalesce(p_mine->'both', '[]'::jsonb); v_bonus jsonb := coalesce(p_mine->'bonus', '{}'::jsonb); v_h jsonb := coalesce(p_hearth, '{}'::jsonb);
  v_left int; v_n int; v_far int; v_waits int; v_k int; v_id text; v_key text; v_placed int := 0;
begin
  -- TALENT-ROADS (1946; src/core/roads.js autoSpend): every point left, along the Road p_mine follows and the three attributes beside it. Never a
  -- Vow: from its Level one point waits for it.
  select * into c from public.hr_talent_config where id;
  select * into m from public.hr_talent_roads x where x.id = public.hr_talent_follow(p_weapon, p_mine);
  if not found then return jsonb_build_object('mine', p_mine, 'hearth', v_h, 'placed', 0); end if;
  v_left := public.hr_talent_road_points(p_level) - public.hr_talent_spent(p_mine);
  if v_left > 0 then
    for r in select * from public.hr_talent_roads x where x.weapon = p_weapon order by (x.id <> m.id), x.ord loop
      v_n := coalesce((v_steps->>r.id)::int, 0);
      loop
        v_waits := case when r.id <> m.id and coalesce((v_steps->>m.id)::int, 0) = c.steps - 1 and p_level >= c.vow_level then 1 else 0 end;
        exit when v_left <= v_waits or v_n >= c.steps - 1;
        if v_n = c.half then
          select count(*) into v_far from jsonb_each_text(v_steps) e where e.value::int > c.half;
          exit when v_far > 1 or (v_far = 1 and p_level < c.second_road_level);
        end if;
        if v_n = 3 then v_picks := v_picks || jsonb_build_object(r.id || '.c1', r.c1[1 + case when r.id = m.id then r.picks[1] else 0 end]); end if;
        if v_n = 7 then v_picks := v_picks || jsonb_build_object(r.id || '.c2', r.c2[1 + case when r.id = m.id then r.picks[2] else 0 end]); end if;
        v_n := v_n + 1; v_left := v_left - 1; v_placed := v_placed + 1;
        v_steps := v_steps || jsonb_build_object(r.id, v_n);
      end loop;
    end loop;
    v_n := coalesce((v_steps->>m.id)::int, 0);
    v_k := v_left - case when v_n = c.steps - 1 and p_level >= c.vow_level then 1 else 0 end;
    if v_n >= c.steps - 1 and v_k > 0 then
      v_bonus := v_bonus || jsonb_build_object(m.id, coalesce((v_bonus->>m.id)::int, 0) + v_k);
      v_placed := v_placed + v_k;
    end if;
  end if;
  if p_with_hearth then
    v_left := public.hr_talent_hearth_points(p_level) - public.hr_talent_hearth_spent(v_h);
    foreach v_id in array m.hearth loop
      v_n := coalesce((v_h->>v_id)::int, 0);
      v_k := least(v_left, c.hearth_max - v_n, c.hearth_points - public.hr_talent_hearth_spent(v_h, c.hearth_max));
      if v_k > 0 then v_h := v_h || jsonb_build_object(v_id, v_n + v_k); v_left := v_left - v_k; v_placed := v_placed + v_k; end if;
    end loop;
    while v_left > 0 loop
      -- past the thirty: Bonus Ranks, one full attribute after another
      select e.key into v_id from jsonb_each_text(v_h) e where e.value::int >= c.hearth_max order by e.value::int, array_position(c.attributes, e.key) limit 1;
      exit when not found;
      v_h := v_h || jsonb_build_object(v_id, (v_h->>v_id)::int + 1); v_left := v_left - 1; v_placed := v_placed + 1;
    end loop;
  end if;
  v_k := public.hr_talent_both_points(p_level) - jsonb_array_length(v_both);
  if v_k > 0 then
    for v_key in select x.id || '.' || p.c from public.hr_talent_roads x, (values ('c1'), ('c2')) p(c) where x.weapon = p_weapon order by (x.id <> m.id), x.ord, p.c loop
      exit when v_k <= 0;
      if v_picks ? v_key and not v_both ? v_key then v_both := v_both || to_jsonb(v_key); v_k := v_k - 1; v_placed := v_placed + 1; end if;
    end loop;
  end if;
  return jsonb_build_object('mine', coalesce(p_mine, '{}'::jsonb) || jsonb_build_object('steps', v_steps, 'picks', v_picks, 'both', v_both, 'bonus', v_bonus), 'hearth', v_h, 'placed', v_placed);
end $fn$;

-- ── §3 A HERO'S TALENTS: read, kept and shown ────────────────────────────────
create or replace function public.hr_talent_now(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare t public.hero_talents%rowtype; v_auto boolean; v_lv int; v_hand text; v_weapons jsonb; v_h jsonb; v_w text; r jsonb; v_placed int := 0;
begin
  -- TALENT-ROADS (1946): what the hero has learned, with auto-spend's points placed for its Level (no write); null for no hero.
  select ps.talent_auto into v_auto from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  select * into t from public.hero_talents x where x.user_id = p_user and x.slot = p_slot;
  v_lv := greatest(1, coalesce(public.hr_level_of(p_user, p_slot), 1));
  select d.discipline into v_hand from public.hr_talent_disciplines d where d.role_key = public.hr_hunt_weapon_of(p_user, p_slot);
  v_weapons := coalesce(t.weapons, '{}'::jsonb); v_h := coalesce(t.hearth, '{}'::jsonb);
  if v_auto then
    for v_w in select k from jsonb_object_keys(v_weapons) k union select v_hand where v_hand is not null loop
      r := public.hr_talent_walk(v_w, coalesce(v_weapons->v_w, '{}'::jsonb), v_h, v_lv, v_w = v_hand);
      if (r->>'placed')::int > 0 then
        v_weapons := v_weapons || jsonb_build_object(v_w, r->'mine'); v_h := r->'hearth'; v_placed := v_placed + (r->>'placed')::int;
      end if;
    end loop;
  end if;
  return jsonb_build_object('auto', v_auto, 'level', v_lv, 'hand', v_hand, 'weapons', v_weapons, 'hearth', v_h, 'favored', t.favored,
    'made', coalesce(t.made, '{}'::jsonb), 'active', t.active, 'placed', v_placed);
end $fn$;

create or replace function public.hr_talent_put(p_user uuid, p_slot integer, p_s jsonb)
returns void language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- TALENT-ROADS (1946): THE ONE WRITER of what a hero has learned, from hr_talent_now's shape (the saved build it wears is also set by a save)
  insert into public.hero_talents as t (user_id, slot, weapons, hearth, favored, made, active, updated_at)
    values (p_user, p_slot, p_s->'weapons', p_s->'hearth', p_s->>'favored', p_s->'made', (p_s->>'active')::int, now())
    on conflict (user_id, slot) do update set weapons = excluded.weapons, hearth = excluded.hearth, favored = excluded.favored, made = excluded.made,
      active = excluded.active, updated_at = excluded.updated_at;
end $fn$;

create or replace function public.hr_talent_standing()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare s jsonb; v_from int; v_to int; v_state text; v_msg text;
begin
  -- TALENT-ROADS (1946; 1069's standing rule): a hero's Level rose with auto-spend on (the trigger's WHEN), so its new points are placed. It never
  -- fails the write it rides (a settle): a fault is recorded and the Level lands with its points unspent.
  if not coalesce((select c.live from public.hr_talent_config c where c.id), false) then return null; end if;
  v_from := public.hr_char_level(old.level_xp);
  v_to := public.hr_char_level(new.level_xp);
  if v_to <= v_from then return null; end if;
  begin
    s := public.hr_talent_now(new.user_id, new.slot);
    if (s->>'placed')::int > 0 then
      perform public.hr_talent_put(new.user_id, new.slot, s);
      insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
        values (new.user_id, new.slot, 'standing', (s->>'placed')::int, (s->>'level')::int, jsonb_build_object('weapon', s->>'hand', 'from_level', v_from));
    end if;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    perform public.hr_record_rejection(new.user_id, new.slot, 'talent_standing', 'walk_failed',
      jsonb_build_object('sqlstate', v_state, 'message', left(v_msg, 200), 'from_level', v_from, 'to_level', v_to), 1);
  end;
  return null;
end $fn$;
create trigger hr_talent_standing after update of level_xp on public.player_state for each row
  when (new.talent_auto and new.level_xp > old.level_xp) execute function public.hr_talent_standing();

create or replace function public.hr_talents_live_of(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_auto boolean; t public.hero_talents%rowtype;
begin
  -- TALENT-ROADS (1946; 1366's live rows): the hero's Talents as the engine reads them (hunt-settle.js memberInput). It places auto-spend's
  -- points itself at the swing a Level arrives (src/core/roads.js standingBuild). Null while the switch is off, or for no hero.
  if not coalesce((select c.live from public.hr_talent_config c where c.id), false) then return null; end if;
  select ps.talent_auto into v_auto from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return null; end if;
  select * into t from public.hero_talents x where x.user_id = p_user and x.slot = p_slot;
  return jsonb_build_object('live', true, 'auto', coalesce(v_auto, false), 'weapons', coalesce(t.weapons, '{}'::jsonb), 'hearth', coalesce(t.hearth, '{}'::jsonb), 'favored', t.favored);
end $fn$;

create or replace function public.hr_talents_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare s jsonb; v_lv int;
begin
  -- TALENT-ROADS (1946): the envelope section `talents`; null while the switch is off, or for no hero. `asks`: auto-spend was never chosen, so
  -- the client asks at the first point, with `refunded`, the points this file gave back. `made`: the free new builds used, a weapon type. The saved builds themselves are hr_talent_builds.
  if not coalesce((select c.live from public.hr_talent_config c where c.id), false) then return null; end if;
  s := public.hr_talent_now(p_user, p_slot);
  if s is null then return null; end if;
  v_lv := (s->>'level')::int;
  return jsonb_build_object('live', true, 'level', v_lv, 'hand', s->'hand', 'auto', coalesce((s->>'auto')::boolean, false), 'asks', s->>'auto' is null and v_lv >= 2,
    'refunded', case when s->>'auto' is null then coalesce((select l.n from public.hero_talent_log l where l.user_id = p_user and l.slot = p_slot and l.verb = 'refund' limit 1), 0) else 0 end,
    'points', jsonb_build_object('road', public.hr_talent_road_points(v_lv), 'hearth', public.hr_talent_hearth_points(v_lv), 'both', public.hr_talent_both_points(v_lv)),
    'weapons', s->'weapons', 'hearth', s->'hearth', 'favored', s->'favored', 'made', s->'made', 'active', s->'active',
    'builds', (select count(*) from public.hero_talent_builds b where b.user_id = p_user and b.slot = p_slot), 'reset', public.hr_talent_reset_quote(p_user, p_slot));
end $fn$;

create or replace function public.hr_talent_grown(p_from jsonb, p_to jsonb)
returns boolean language plpgsql immutable set search_path = public, pg_catalog as $fn$
begin
  -- TALENT-ROADS (1946): p_to holds at least every count of p_from ({ id: whole })
  return not exists (select 1 from jsonb_each_text(coalesce(p_from, '{}'::jsonb)) e where e.value::int > coalesce((p_to->>e.key)::int, 0));
end $fn$;

create or replace function public.hr_talent_unspent(p_build jsonb, p_hearth jsonb, p_level integer, p_vow boolean)
returns integer language sql stable set search_path = public, pg_catalog as $fn$
  -- TALENT-ROADS (1946): the points a hero of p_level would have left wearing this build. p_vow: one Road Point in hand is not counted (auto-spend keeps the Vow's)
  select greatest(0, public.hr_talent_road_points(p_level) - coalesce(public.hr_talent_spent(p_build), 0) - case when p_vow then 1 else 0 end)
       + greatest(0, public.hr_talent_hearth_points(p_level) - coalesce(public.hr_talent_hearth_spent(p_hearth), 0));
$fn$;

create or replace function public.hr_talent_copied(p_user uuid, p_slot integer, p_id integer, p_weapon text, p_build jsonb, p_hearth jsonb)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- TALENT-ROADS (1946): another saved build that keeps a free return holds these same Talents. One build under many names has one free return, not one a name
  select exists (select 1 from public.hero_talent_builds b where b.user_id = p_user and b.slot = p_slot and b.id is distinct from p_id and b.weapon = p_weapon and b.used
                    and b.build - 'follow' @> p_build - 'follow' and b.build - 'follow' <@ p_build - 'follow' and b.hearth @> p_hearth and b.hearth <@ p_hearth);
$fn$;

create or replace function public.hr_talent_keep(p_user uuid, p_slot integer, p_s jsonb, p_weapon text, p_name text, p_except integer, p_write boolean)
returns integer language plpgsql set search_path = public, pg_catalog as $fn$
declare v_mine jsonb := p_s->'weapons'->p_weapon; v_id int; v_full boolean;
begin
  -- TALENT-ROADS (1946): the learned build of one weapon type, with the Hearth, kept as a saved build the hero has learned: the one it wears, else the
  -- learned one with the same Roads and picks it grew out of (never p_except), else a new one (0 with p_write false: it would need one). ANOTHER PICK
  -- IS ANOTHER BUILD, and so is another name: a saved build is only written over by more of itself. Null when no Road Point is spent on the type.
  if coalesce(public.hr_talent_spent(v_mine), 0) = 0 then return null; end if;
  v_mine := '{"steps": {}, "picks": {}, "both": [], "bonus": {}}'::jsonb || v_mine;
  -- A COPY WITH POINTS LEFT TO SPEND IS NO BUILD THE HERO HAS USED: worn free again and again, it would be a Reset for nothing. One Road Point may
  -- stay in hand (auto-spend keeps the Vow's). Such a build becomes a used one when the last point goes in
  v_full := public.hr_talent_unspent(v_mine, p_s->'hearth', (p_s->>'level')::int, true) = 0;
  select b.id into v_id from public.hero_talent_builds b
   where b.user_id = p_user and b.slot = p_slot and b.weapon = p_weapon and b.id is distinct from p_except
     and v_mine->'picks' @> (b.build->'picks') and v_mine->'both' @> (b.build->'both') and (p_name is null or b.name is null or b.name = p_name)
     and (b.id = (p_s->>'active')::int
          or (b.learned and b.build->'picks' @> (v_mine->'picks') and b.build->'both' @> (v_mine->'both')
              and not exists (select 1 from jsonb_object_keys(v_mine->'steps') k where not (b.build->'steps' ? k))
              and public.hr_talent_grown(b.build->'steps', v_mine->'steps') and public.hr_talent_grown(b.build->'bonus', v_mine->'bonus') and public.hr_talent_grown(b.hearth, p_s->'hearth')))
   order by (b.id = (p_s->>'active')::int) desc nulls last, public.hr_talent_spent(b.build) desc, b.id limit 1;
  if not p_write then return coalesce(v_id, 0); end if;
  if v_id is null then
    v_id := coalesce((select max(b.id) from public.hero_talent_builds b where b.user_id = p_user and b.slot = p_slot), 0) + 1;
    insert into public.hero_talent_builds (user_id, slot, id, name, weapon, build, hearth, used, learned) values (p_user, p_slot, v_id, p_name, p_weapon, v_mine, p_s->'hearth', v_full and not public.hr_talent_copied(p_user, p_slot, null, p_weapon, v_mine, p_s->'hearth'), true);
  else
    update public.hero_talent_builds b set build = v_mine, hearth = p_s->'hearth', name = coalesce(p_name, b.name), used = b.used or (v_full and not public.hr_talent_copied(p_user, p_slot, v_id, p_weapon, v_mine, p_s->'hearth')), saved_at = now()
     where b.user_id = p_user and b.slot = p_slot and b.id = v_id;
  end if;
  return v_id;
end $fn$;

create or replace function public.hr_talent_use_free(p_used boolean, p_learned boolean, p_build jsonb, p_hearth jsonb, p_level integer)
returns boolean language sql stable set search_path = public, pg_catalog as $fn$
  -- TALENT-ROADS (1946): a build the hero has worn and that is whole now has nothing to choose again: free, a copy too. One that keeps a free return
  -- (`used`) is free to go back to while the hero has not outgrown it by more than return_unspent points. Judged at the hero's
  -- Level NOW, never at the Level it was saved: a one-point build is whole at Level 2, and worn at Level 60 it would give every point back
  select (p_learned and public.hr_talent_unspent(p_build, p_hearth, p_level, true) = 0)
      or (p_used and public.hr_talent_unspent(p_build, p_hearth, p_level, true) <= (select c.return_unspent from public.hr_talent_config c where c.id));
$fn$;

create or replace function public.hr_talent_builds_of(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare s jsonb := public.hr_talent_now(p_user, p_slot);
begin
  -- TALENT-ROADS (1946): every saved build; the one the hero wears reads as it stands now. `used`: free to go back to at the hero's Level (hr_talent_use_free)
  return coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'weapon', b.weapon, 'used', public.hr_talent_use_free(b.used, b.learned, b.build, b.hearth, (s->>'level')::int), 'learned', b.learned,
             'unspent', public.hr_talent_unspent(b.build, b.hearth, (s->>'level')::int, false), 'active', b.id is not distinct from (s->>'active')::int,
             'build', case when b.id = (s->>'active')::int then s->'weapons'->b.weapon else b.build end,
             'hearth', case when b.id = (s->>'active')::int then s->'hearth' else b.hearth end) order by b.id)
           from public.hero_talent_builds b where b.user_id = p_user and b.slot = p_slot), '[]'::jsonb);
end $fn$;

create or replace function public.hr_talent_use_quote(p_user uuid, p_slot integer, p_weapon text, p_used boolean)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_q jsonb;
begin
  -- TALENT-ROADS (1946, the approved table): a finished one is free to go back to ('used', hr_talent_use_free); a new one is free under the free Levels ('level') and for the
  -- first of each weapon type ('new'); then it costs what a reset costs, and counts as one.
  if p_used then return jsonb_build_object('available', true, 'price', 0, 'free', 'used'); end if;
  v_q := public.hr_talent_reset_quote(p_user, p_slot);
  if v_q->>'free' = 'level' then return v_q; end if;
  if coalesce((select (t.made->>p_weapon)::int from public.hero_talents t where t.user_id = p_user and t.slot = p_slot), 0) < (select c.new_builds_free from public.hr_talent_config c where c.id) then
    return v_q || jsonb_build_object('available', true, 'why', null, 'price', 0, 'free', 'new'); end if;
  return v_q;
end $fn$;

create or replace function public.hr_talent_charge(p_user uuid, p_slot integer, p_idem uuid, p_verb text, p_q jsonb, p_reason text)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
declare v_a jsonb; v_price bigint := (p_q->>'price')::bigint;
begin
  -- TALENT-ROADS (1946; 1063's reset charge): the quote taken once. Null: charged, or free and journalled. Else the answer the press gives.
  if v_price > 0 then
    v_a := public.hr_apply(p_user, p_slot, (select ps.version from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot), p_idem,
             jsonb_build_object('gold', -v_price, 'journal', jsonb_build_object('kind', 'shop', 'intent', p_verb,
               'meta', jsonb_build_object('reason', p_reason, 'n', (p_q->>'paid_today')::int + 1, 'level', (p_q->>'level')::int))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then return v_a || jsonb_build_object('ok', false); end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', true, 'replayed', true); end if;
  else
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
      values (p_user, p_slot, 'shop', 'talent_reset:free', 0, jsonb_build_object('reason', p_reason, 'free', p_q->>'free', 'level', (p_q->>'level')::int));
  end if;
  -- a reset under the free Levels is not the one free reset after them
  if p_q->>'free' is distinct from 'level' then
    insert into public.player_talent_resets as r (user_id, slot, resets, last_at) values (p_user, p_slot, 1, now())
      on conflict (user_id, slot) do update set resets = r.resets + 1, last_at = excluded.last_at;
  end if;
  return null;
end $fn$;

-- ── §4 THE PRESSES ───────────────────────────────────────────────────────────
create or replace function public.hr_talent_learn(p_slot integer, p_weapon text, p_build jsonb, p_hearth jsonb, p_favored text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; s jsonb; v_to jsonb; v_h jsonb; v_was jsonb; v_hw jsonb; v_why text; v_n int; v_lv int; v_other boolean; v_worn text; c public.hr_talent_config%rowtype;
begin
  -- TALENT-ROADS (1946-talent-roads.sql): the hero's Talents on one weapon type, the Hearth and the Favored Enemy, as they should stand. New points
  -- are free, any time. A switched pick or another Favored Enemy is free in town. Nothing learned is given back here.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  select * into c from public.hr_talent_config where id;
  if not coalesce(c.live, false) then return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  v_to := public.hr_talent_build_of(p_weapon, p_build);
  v_h := public.hr_talent_hearth_of(p_hearth);
  if v_to is null or v_h is null or (p_favored is not null and not (p_favored = any (c.favored))) then
    return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'talent_learn:' || md5(p_weapon || v_to::text || v_h::text || coalesce(p_favored, ''));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_settle_first_noted('talent_learn', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  s := public.hr_talent_now(v_uid, p_slot);
  if s is null then return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_lv := (s->>'level')::int;
  v_hw := s->'hearth';
  v_was := jsonb_build_object('steps', '{}'::jsonb, 'picks', '{}'::jsonb, 'both', '[]'::jsonb, 'bonus', '{}'::jsonb) || (coalesce(s->'weapons'->p_weapon, '{}'::jsonb) - 'follow');
  if not (public.hr_talent_grown(v_was->'steps', v_to->'steps') and public.hr_talent_grown(v_was->'bonus', v_to->'bonus') and public.hr_talent_grown(v_hw, v_h)) then
    return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', 'needs_reset')); end if;
  if p_favored is not null and p_favored is distinct from s->>'favored' and v_lv < c.favored_level then
    return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', 'favored_level')); end if;
  v_other := not (v_to->'picks' @> (v_was->'picks')) or not (v_to->'both' @> (v_was->'both'));
  if v_other or p_favored is distinct from s->>'favored' then
    v_r := public.hr_hunt_open_refusal('talent_learn', v_uid, p_slot);
    if v_r is not null then return v_r; end if;
  end if;
  v_why := public.hr_talent_problem(v_to, v_h, v_lv, v_was, v_hw);
  if v_why is not null then return public.hr_note_rejection('talent_learn', p_slot, jsonb_build_object('ok', false, 'error', v_why)); end if;
  v_n := public.hr_talent_spent(v_to) - public.hr_talent_spent(v_was) + public.hr_talent_hearth_spent(v_h) - public.hr_talent_hearth_spent(v_hw);
  -- in a hunt the engine plays it from the first window past the seeds shown (1366-talents-in-hunt.sql)
  perform public.hr_hunt_talents_hold(v_uid, p_slot);
  -- another pick is another build: the saved one worn until now is written back as it stood, and the hero wears it no more (or the one it is now)
  if v_other then
    select b.weapon into v_worn from public.hero_talent_builds b where b.user_id = v_uid and b.slot = p_slot and b.id = (s->>'active')::int;
    if v_worn = p_weapon then perform public.hr_talent_keep(v_uid, p_slot, s, p_weapon, null, null, true); end if;
  end if;
  s := s || jsonb_build_object('hearth', v_h, 'favored', p_favored, 'weapons', (s->'weapons') || jsonb_build_object(p_weapon, coalesce(s->'weapons'->p_weapon, '{}'::jsonb) || v_to));
  if v_other and coalesce(v_worn, p_weapon) = p_weapon then
    s := s || jsonb_build_object('active', nullif(public.hr_talent_keep(v_uid, p_slot, s || '{"active": null}'::jsonb, p_weapon, null, null, false), 0)); end if;
  perform public.hr_talent_put(v_uid, p_slot, s);
  -- a hero that learns by hand before it chose has chosen
  update public.player_state set talent_auto = false where user_id = v_uid and slot = p_slot and talent_auto is null;
  insert into public.hero_talent_log (user_id, slot, verb, node, n, level, meta)
    values (v_uid, p_slot, 'learn', p_weapon, v_n, v_lv, jsonb_build_object('build', v_to, 'hearth', v_h, 'favored', p_favored));
  v_r := jsonb_build_object('ok', true, 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- the answer carries the hero as the press left it (rule 11, tests/write-answers-state.mjs); the stored receipt a retry answers carries none
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_talent_auto_set(p_slot integer, p_weapon text, p_road text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_r jsonb; v_verb text; s jsonb; v_was boolean; v_far int; c public.hr_talent_config%rowtype; v_n int;
begin
  -- TALENT-ROADS (1946-talent-roads.sql): auto-spend, any time. A Road: every point left is placed now along it, every new one as its Level comes,
  -- never a Vow. Null: off, and what it placed stays learned.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  select * into c from public.hr_talent_config where id;
  if not coalesce(c.live, false) then return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  if p_road is not null and not exists (select 1 from public.hr_talent_roads r where r.id = p_road and r.weapon = p_weapon) then
    return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  -- the journal below stores the weapon type said: with no Road it is null (what the game sends) or a real one, never a caller's own text
  if p_weapon is not null and not exists (select 1 from public.hr_talent_roads r where r.weapon = p_weapon) then
    return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'talent_auto:' || coalesce(p_road, 'off');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_settle_first_noted('talent_auto', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  s := public.hr_talent_now(v_uid, p_slot);
  if s is null then return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if p_road is not null then
    -- a hero already past the seventh step of as many Roads as its Level allows cannot follow another
    select count(*) into v_far from jsonb_each_text(s->'weapons'->p_weapon->'steps') e where e.value::int > c.half and e.key <> p_road;
    if coalesce((s->'weapons'->p_weapon->'steps'->>p_road)::int, 0) <= c.half and v_far >= (case when (s->>'level')::int < c.second_road_level then 1 else 2 end) then
      return public.hr_note_rejection('talent_auto', p_slot, jsonb_build_object('ok', false, 'error', 'one_road')); end if;
  end if;
  perform public.hr_hunt_talents_hold(v_uid, p_slot);
  select ps.talent_auto into v_was from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
  if p_road is not null then
    s := s || jsonb_build_object('weapons', (s->'weapons') || jsonb_build_object(p_weapon, coalesce(s->'weapons'->p_weapon, '{}'::jsonb) || jsonb_build_object('follow', p_road))); end if;
  perform public.hr_talent_put(v_uid, p_slot, s);
  update public.player_state set talent_auto = (p_road is not null) where user_id = v_uid and slot = p_slot and talent_auto is distinct from (p_road is not null);
  v_n := (s->>'placed')::int;
  s := public.hr_talent_now(v_uid, p_slot);
  if (s->>'placed')::int > 0 then perform public.hr_talent_put(v_uid, p_slot, s); v_n := v_n + (s->>'placed')::int; end if;
  insert into public.hero_talent_log (user_id, slot, verb, node, pick, n, level, meta)
    values (v_uid, p_slot, 'auto', p_weapon, p_road, v_n, (s->>'level')::int, jsonb_build_object('was', v_was));
  v_r := jsonb_build_object('ok', true, 'spent', v_n, 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_talent_reset(p_slot integer, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_q jsonb; s jsonb; v_back int;
begin
  -- TALENT-ROADS (1946-talent-roads.sql; 1063's price, 1473's free Levels): every point back, on every weapon type and in the Hearth, in town, at
  -- the server's quote under the hero's lock. Auto-spend goes off, or it would place them again at once. The saved build it wore keeps what was learned.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 0 or p_price > 1000000000000000 then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_config where id), false) then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  v_verb := case when p_price = 0 then 'talent_reset:free' else 'talent_reset:paid:' || p_price end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_reset', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_settle_first_noted('talent_reset', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_reset', p_slot, v_r); end if;
  v_r := public.hr_hunt_open_refusal('talent_reset', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  s := public.hr_talent_now(v_uid, p_slot);
  if s is null then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_q := public.hr_talent_reset_quote(v_uid, p_slot);
  if v_q is null then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not (v_q->>'available')::boolean then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'talent_reset', v_q)); end if;
  if (v_q->>'price')::bigint <> p_price then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'talent_reset', v_q)); end if;
  v_back := (select coalesce(sum(public.hr_talent_spent(e.value)), 0) from jsonb_each(s->'weapons') e) + public.hr_talent_hearth_spent(s->'hearth');
  if v_back = 0 then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'build_empty')); end if;
  v_r := public.hr_talent_charge(v_uid, p_slot, p_idem, v_verb, v_q, 'talent_reset');
  if v_r is not null then return public.hr_note_rejection('talent_reset', p_slot, v_r); end if;
  perform public.hr_talent_keep(v_uid, p_slot, s, b.weapon, null, null, true) from public.hero_talent_builds b
    where b.user_id = v_uid and b.slot = p_slot and b.id = (s->>'active')::int;
  perform public.hr_talent_put(v_uid, p_slot, s || jsonb_build_object('weapons', '{}'::jsonb, 'hearth', '{}'::jsonb, 'active', null));
  update public.player_state set talent_auto = false where user_id = v_uid and slot = p_slot and talent_auto is distinct from false;
  insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
    values (v_uid, p_slot, 'reset', v_back, (v_q->>'level')::int, jsonb_build_object('price', p_price, 'free', v_q->>'free', 'weapons', s->'weapons', 'hearth', s->'hearth'));
  v_r := jsonb_build_object('ok', true, 'gold', -p_price, 'free', v_q->>'free', 'talent_reset', public.hr_talent_reset_quote(v_uid, p_slot), 'talents', public.hr_talents_view(v_uid, p_slot));
  if p_price = 0 then
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  end if;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_talent_build_save(p_slot integer, p_id integer, p_name text, p_weapon text, p_build jsonb, p_hearth jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_name text := nullif(btrim(p_name), ''); s jsonb; v_b jsonb; v_h jsonb; v_id int; v_max int; v_why text;
begin
  -- TALENT-ROADS (1946-talent-roads.sql): p_id: that saved build gets p_name. Else p_build null: the learned build of p_weapon is saved, with the
  -- Hearth. Else a planned one, legal at some Level, worn later (hr_talent_build_use). Nothing here moves a learned Talent, so it is free, any time.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if v_name is not null and v_name !~ '^[^[:cntrl:]]{1,24}$' then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_name')); end if;
  if not coalesce((select live from public.hr_talent_config where id), false) then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  if p_id is null then
    if not exists (select 1 from public.hr_talent_roads r where r.weapon = p_weapon) then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
    if p_build is not null then
      v_b := public.hr_talent_build_of(p_weapon, p_build);
      v_h := public.hr_talent_hearth_of(p_hearth);
      if v_b is null or v_h is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
      if public.hr_talent_spent(v_b) = 0 then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'build_empty')); end if;
      v_why := public.hr_talent_problem(v_b, v_h, 1000);
      if v_why is not null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', v_why)); end if;
    end if;
  end if;
  -- a rename says no weapon type (what the game sends) or a real one: the journal below stores it, never a caller's own text
  if p_id is not null and p_weapon is not null and not exists (select 1 from public.hr_talent_roads r where r.weapon = p_weapon) then
    return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'talent_build:' || md5(coalesce(p_id::text, '') || ':' || coalesce(v_name, '') || ':' || coalesce(p_weapon, '') || ':' || coalesce(v_b::text, '') || ':' || coalesce(v_h::text, ''));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  s := public.hr_talent_now(v_uid, p_slot);
  if s is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select saved_builds_max into v_max from public.hr_talent_config where id;
  if p_id is not null then
    update public.hero_talent_builds set name = v_name where user_id = v_uid and slot = p_slot and id = p_id returning id into v_id;
    if v_id is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'no_build')); end if;
  else
    if v_b is null then
      v_id := public.hr_talent_keep(v_uid, p_slot, s, p_weapon, v_name, null, false);
      if v_id is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'build_empty')); end if;
    end if;
    -- a planned build with no name that is already saved is not saved twice (a share code used again)
    if v_b is not null and v_name is null then
      select min(b.id) into v_id from public.hero_talent_builds b where b.user_id = v_uid and b.slot = p_slot and b.weapon = p_weapon and b.build = v_b and b.hearth = v_h; end if;
    if coalesce(v_id, 0) = 0 and (select count(*) from public.hero_talent_builds b where b.user_id = v_uid and b.slot = p_slot) >= v_max then
      return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'too_many_builds')); end if;
    if v_b is null then
      -- the build it wore until now (another weapon type, or another name) is written back before the hero wears this one
      perform public.hr_talent_keep(v_uid, p_slot, s, b.weapon, null, null, true) from public.hero_talent_builds b
        where b.user_id = v_uid and b.slot = p_slot and b.id = (s->>'active')::int;
      v_id := public.hr_talent_keep(v_uid, p_slot, s, p_weapon, v_name, null, true);
      insert into public.hero_talents as t (user_id, slot, active) values (v_uid, p_slot, v_id) on conflict (user_id, slot) do update set active = excluded.active;
    elsif v_id is null then
      v_id := coalesce((select max(b.id) from public.hero_talent_builds b where b.user_id = v_uid and b.slot = p_slot), 0) + 1;
      insert into public.hero_talent_builds (user_id, slot, id, name, weapon, build, hearth, used, learned) values (v_uid, p_slot, v_id, v_name, p_weapon, v_b, v_h, false, false);
    end if;
  end if;
  insert into public.hero_talent_log (user_id, slot, verb, node, n, level, meta)
    values (v_uid, p_slot, 'build_save', p_weapon, v_id, (s->>'level')::int, jsonb_strip_nulls(jsonb_build_object('name', v_name, 'build', v_b, 'hearth', v_h)));
  v_r := jsonb_build_object('ok', true, 'id', v_id, 'builds', public.hr_talent_builds_of(v_uid, p_slot), 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r - 'builds', now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_talent_build_use(p_slot integer, p_id integer, p_price bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; s jsonb; b public.hero_talent_builds%rowtype; v_q jsonb; v_why text; v_lost text[]; v_new int; v_w text; v_free text;
begin
  -- TALENT-ROADS (1946-talent-roads.sql): the hero wears a saved build, in town, at the server's quote (hr_talent_use_quote). What it wore is
  -- kept as a saved build first, so no build is lost by going to another.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_id is null or p_price is null or p_price < 0 or p_price > 1000000000000000 then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_config where id), false) then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  -- (a paid one counts with the day's paid resets: hr_talent_reset_quote reads this prefix)
  v_verb := case when p_price = 0 then 'talent_use:' || p_id else 'talent_reset:paid:' || p_price || ':build:' || p_id end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_use', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_settle_first_noted('talent_use', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_use', p_slot, v_r); end if;
  v_r := public.hr_hunt_open_refusal('talent_use', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  s := public.hr_talent_now(v_uid, p_slot);
  if s is null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  select * into b from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot and x.id = p_id for update;
  if not found then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'no_build')); end if;
  if p_id = (s->>'active')::int then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'build_active')); end if;
  if not b.used then
    v_why := public.hr_talent_problem(b.build, b.hearth, (s->>'level')::int);
    if v_why is not null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', v_why)); end if;
  end if;
  v_q := public.hr_talent_use_quote(v_uid, p_slot, b.weapon, public.hr_talent_use_free(b.used, b.learned, b.build, b.hearth, (s->>'level')::int));
  if v_q is null then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not (v_q->>'available')::boolean then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'talent_reset', v_q)); end if;
  if (v_q->>'price')::bigint <> p_price then return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'talent_reset', v_q)); end if;
  v_free := v_q->>'free';
  -- what this replaces: the weapon type's Roads, and the Hearth beside the build worn now (none saved: the weapon in hand's)
  v_lost := array(select distinct w from unnest(array[b.weapon, coalesce((select x.weapon from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot and x.id = (s->>'active')::int), s->>'hand')]) w where w is not null);
  select count(*) into v_new from unnest(v_lost) w where public.hr_talent_keep(v_uid, p_slot, s, w, null, p_id, false) = 0;
  if v_new > 0 and v_new + (select count(*) from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot) > (select saved_builds_max from public.hr_talent_config where id) then
    return public.hr_note_rejection('talent_use', p_slot, jsonb_build_object('ok', false, 'error', 'too_many_builds')); end if;
  if v_free is null or v_free in ('first', 'premium') then
    v_r := public.hr_talent_charge(v_uid, p_slot, p_idem, v_verb, v_q, 'talent_build');
    if v_r is not null then return public.hr_note_rejection('talent_use', p_slot, v_r); end if;
  end if;
  foreach v_w in array v_lost loop perform public.hr_talent_keep(v_uid, p_slot, s, v_w, null, p_id, true); end loop;
  -- WORN, NOT FINISHED: a build with points left keeps no free return (hr_talent_keep gives it back when the last point goes in), so its unspent points are
  -- chosen again for nothing once at most, whatever it was: planned, outgrown or a copy
  update public.hero_talent_builds x set used = public.hr_talent_unspent(x.build, x.hearth, (s->>'level')::int, true) = 0 and not public.hr_talent_copied(v_uid, p_slot, p_id, x.weapon, x.build, x.hearth), learned = true where x.user_id = v_uid and x.slot = p_slot and x.id = p_id;
  perform public.hr_talent_put(v_uid, p_slot, s || jsonb_build_object('weapons', (s->'weapons') || jsonb_build_object(b.weapon, b.build), 'hearth', b.hearth, 'active', p_id,
    'made', case when v_free = 'new' then (s->'made') || jsonb_build_object(b.weapon, coalesce((s->'made'->>b.weapon)::int, 0) + 1) else s->'made' end));
  -- with auto-spend on, the points it has gathered since are placed at once
  s := public.hr_talent_now(v_uid, p_slot);
  if (s->>'placed')::int > 0 then perform public.hr_talent_put(v_uid, p_slot, s); end if;
  insert into public.hero_talent_log (user_id, slot, verb, node, n, level, meta)
    values (v_uid, p_slot, 'build_use', b.weapon, p_id, (s->>'level')::int, jsonb_build_object('price', p_price, 'free', v_free));
  v_r := jsonb_build_object('ok', true, 'gold', -p_price, 'free', v_free, 'builds', public.hr_talent_builds_of(v_uid, p_slot), 'talents', public.hr_talents_view(v_uid, p_slot));
  if p_price = 0 then
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r - 'builds', now()) on conflict (user_id, intent_id) do nothing;
  end if;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_talent_build_delete(p_slot integer, p_id integer, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_r jsonb; v_verb text; b public.hero_talent_builds%rowtype;
begin
  -- TALENT-ROADS (1946-talent-roads.sql): a saved build off the list. The hero keeps what it has learned, also when it wears this one.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_id is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_verb := 'talent_build_delete:' || p_id;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return v_r; end if;
  delete from public.hero_talent_builds x where x.user_id = v_uid and x.slot = p_slot and x.id = p_id returning * into b;
  if b.id is null then return public.hr_note_rejection('talent_build', p_slot, jsonb_build_object('ok', false, 'error', 'no_build')); end if;
  update public.hero_talents t set active = null where t.user_id = v_uid and t.slot = p_slot and t.active = p_id;
  insert into public.hero_talent_log (user_id, slot, verb, node, n, meta)
    values (v_uid, p_slot, 'build_delete', b.weapon, p_id, jsonb_build_object('name', b.name, 'build', b.build, 'hearth', b.hearth, 'used', b.used));
  v_r := jsonb_build_object('ok', true, 'builds', public.hr_talent_builds_of(v_uid, p_slot), 'talents', public.hr_talents_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r - 'builds', now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $fn$;

create or replace function public.hr_talent_builds(p_slot integer)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  -- TALENT-ROADS (1946-talent-roads.sql): a read of the hero's saved builds, asked for when their list is opened
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return jsonb_build_object('ok', true, 'builds', public.hr_talent_builds_of(v_uid, p_slot));
end $fn$;

-- ── §5 A BUILD TRIED BEFORE ITS POINTS ARE SPENT (1565-talent-test.sql's read, for the new draft) ──
create or replace function public.hr_talent_test_read(p_user uuid, p_slot integer, p_draft jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_min constant int := 6; c_hour constant int := 60; c_heroes constant int := 4;
  v_why text; v_draft jsonb; v_lv int; v_hunt text; v_risk text; v_step int; v_floor int; v_s public.hunt_sessions%rowtype; v_members jsonb := '[]'::jsonb;
  v_party uuid; v_m jsonb; r record;
begin
  -- TALENT-TEST (1565-talent-test.sql): the engine's one read for a build test; it writes the rate counter, and a rate-limited press's sampled row in hr_rejections.
  if p_user is null or p_slot is null or not public.hr_admitted(p_user) then return jsonb_build_object('ok', false, 'error', 'closed'); end if;
  if not public.hr_feature_on('talent_test', p_user) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  if not public.hr_rate_ok(p_user, 'talent_test', c_min, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test') - c_min) > 0 then
      perform public.hr_record_rejection(p_user, p_slot, 'talent_test', 'rate_limited', jsonb_build_object('limit', c_min, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test') - c_min));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  if not public.hr_rate_ok(p_user, 'talent_test_hour', c_hour, interval '1 hour') then
    if public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test_hour') - c_hour) > 0 then
      perform public.hr_record_rejection(p_user, p_slot, 'talent_test', 'rate_limited', jsonb_build_object('limit', c_hour, 'per', '1 hour'),
        public.hr_rate_sample_weight(public.hr_rate_over(p_user, 'talent_test_hour') - c_hour));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;
  if not coalesce((select t.live from public.hr_talent_config t where t.id), false) then return jsonb_build_object('ok', false, 'error', 'talents_closed'); end if;
  select public.hr_char_level(ps.level_xp) into v_lv from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_character'); end if;

  -- THE DRAFT (1946-talent-roads.sql): { weapon, build, hearth }: only what the rows know, and no more than this hero could have learned today
  v_draft := public.hr_talent_build_of(p_draft->>'weapon', p_draft->'build');
  v_why := case when v_draft is null or public.hr_talent_hearth_of(p_draft->'hearth') is null then 'bad_intent'
                else public.hr_talent_problem(v_draft, public.hr_talent_hearth_of(p_draft->'hearth'), v_lv) end;
  if v_why is not null then return jsonb_build_object('ok', false, 'error', v_why); end if;

  -- THE GROUND: where the hero hunts or goes next, if it stands on the Danger scale; else the scale's ground it last held a step on; else the last
  -- one its Level opens
  select g.hunt_id, g.floor_step into v_hunt, v_floor from public.hr_danger_grounds g
    left join public.hunt_density d on d.user_id = p_user and d.slot = p_slot and d.hunt_id = g.hunt_id
    left join public.hr_hunts h on h.hunt_id = g.hunt_id
   order by (g.hunt_id = public.hr_hero_ground_of(p_user, p_slot)) desc nulls last, (d.danger_held is not null) desc, d.updated_at desc nulls last,
            (coalesce(h.band_min, 1) <= v_lv) desc, case when coalesce(h.band_min, 1) <= v_lv then h.band_min else -h.band_min end desc nulls last, g.hunt_id limit 1;
  select coalesce((select hp.risk from public.hero_plans hp where hp.user_id = p_user and hp.slot = p_slot), (select x.default_risk from public.hr_danger_rules x where x.id)) into v_risk;

  -- THE COMPANY: the asking hero, then the account's heroes in its party, then the rest, up to a four
  v_party := public.hr_hunt_party_of(p_user, p_slot);
  for r in select z.slot, d.danger_held, row_number() over (order by z.slot) - 1 as seat from (
             select ps.slot from public.player_state ps
              where ps.user_id = p_user
              order by (ps.slot = p_slot) desc, (v_party is not null and public.hr_hunt_party_of(p_user, ps.slot) is not distinct from v_party) desc, ps.slot limit c_heroes) z
             left join public.hunt_density d on d.user_id = p_user and d.slot = z.slot and d.hunt_id = v_hunt order by z.slot loop
    v_step := least(v_step, coalesce(r.danger_held, v_floor, 0));
    -- a session that is never stored: hr_hunt_member_read answers the hero's set, options and store for it as for a real one
    v_s := null;
    v_s.id := gen_random_uuid(); v_s.instance_id := gen_random_uuid(); v_s.user_id := p_user; v_s.slot := r.slot; v_s.hunt_id := v_hunt;
    v_s.version := 0; v_s.swing_index := 0; v_s.hunt_from := now(); v_s.settled_to := now(); v_s.next_swing_at := now(); v_s.entered_at := now();
    v_s.preset := coalesce((select h.preset from public.hunt_sessions h where h.user_id = p_user and h.slot = r.slot order by h.entered_at desc, h.id limit 1),
                           (select min(a.preset) from public.player_action_sets a where a.user_id = p_user and a.slot = r.slot), 0);
    v_m := public.hr_hunt_member_read(v_s);
    v_members := v_members || jsonb_build_array(jsonb_build_object(
      'user', p_user, 'slot', r.slot, 'seat', r.seat, 'session', v_m, 'perks', public.hr_perks_of(p_user, r.slot),
      -- the talents each hero holds now, not a hunt window's: the build the window shows beside the draft
      'state', public.hr_hunt_member_state(p_user, r.slot) || jsonb_build_object('talents', public.hr_talents_live_of(p_user, r.slot)),
      'worn_traits', public.hr_worn_traits_of(p_user, r.slot), 'worn_signature', public.hr_worn_signature_of(p_user, r.slot),
      'worn_imbues', public.hr_worn_imbues_of(p_user, r.slot)));
  end loop;
  return jsonb_build_object('ok', true, 'hunt', v_hunt, 'risk', v_risk, 'step', v_step, 'level', v_lv, 'members', v_members);
end $function$
;

-- ── §6 A NEW ACCOUNT'S FIRST HERO HAS NOT CHOSEN (1360's line, for the yes-or-no setting) ──
do $mig$
declare
  v_def text; v_n int;
  c_find constant text := $a$case when exists (select 1 from public.player_state o where o.user_id = v_uid) then 'party' end);$a$;
  c_repl constant text := $b$case when exists (select 1 from public.player_state o where o.user_id = v_uid) then true end);$b$;
begin
  v_def := replace(pg_get_functiondef('public.hr_create_character__as(integer,text)'::regprocedure), chr(13), '');
  if strpos(v_def, c_repl) = 0 then
    v_n := (length(v_def) - length(replace(v_def, c_find, ''))) / length(c_find);
    if v_n <> 1 then raise exception 'SPLICE: hr_create_character__as holds its anchor % times, want 1: another file moved it; re-read', v_n; end if;
    execute replace(v_def, c_find, c_repl);
  end if;
end $mig$;

-- ── §7 GRANTS, THE CLIENT'S CALLS AND THE ENVELOPE'S SECTION ─────────────────
do $mig$
declare v_fn text;
begin
  foreach v_fn in array array[
    'hr_talent_road_points(integer)', 'hr_talent_hearth_points(integer)', 'hr_talent_both_points(integer)', 'hr_talent_whole(jsonb)', 'hr_talent_spent(jsonb)',
    'hr_talent_hearth_spent(jsonb,integer)', 'hr_talent_build_of(text,jsonb)', 'hr_talent_hearth_of(jsonb)', 'hr_talent_problem(jsonb,jsonb,integer,jsonb,jsonb)',
    'hr_talent_follow(text,jsonb)', 'hr_talent_walk(text,jsonb,jsonb,integer,boolean)', 'hr_talent_now(uuid,integer)', 'hr_talent_put(uuid,integer,jsonb)', 'hr_talent_standing()',
    'hr_talents_live_of(uuid,integer)', 'hr_talents_view(uuid,integer)', 'hr_talent_grown(jsonb,jsonb)', 'hr_talent_unspent(jsonb,jsonb,integer,boolean)', 'hr_talent_copied(uuid,integer,integer,text,jsonb,jsonb)', 'hr_talent_use_free(boolean,boolean,jsonb,jsonb,integer)', 'hr_talent_keep(uuid,integer,jsonb,text,text,integer,boolean)',
    'hr_talent_builds_of(uuid,integer)', 'hr_talent_use_quote(uuid,integer,text,boolean)', 'hr_talent_charge(uuid,integer,uuid,text,jsonb,text)', 'hr_talent_test_read(uuid,integer,jsonb)',
    'hr_talent_learn(integer,text,jsonb,jsonb,text,uuid)', 'hr_talent_auto_set(integer,text,text,uuid)', 'hr_talent_reset(integer,bigint,uuid)',
    'hr_talent_build_save(integer,integer,text,text,jsonb,jsonb,uuid)', 'hr_talent_build_use(integer,integer,bigint,uuid)', 'hr_talent_build_delete(integer,integer,uuid)', 'hr_talent_builds(integer)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated, service_role', v_fn);
  end loop;
end $mig$;
grant execute on function public.hr_talent_learn(integer, text, jsonb, jsonb, text, uuid) to authenticated;
grant execute on function public.hr_talent_auto_set(integer, text, text, uuid) to authenticated;
grant execute on function public.hr_talent_reset(integer, bigint, uuid) to authenticated;
grant execute on function public.hr_talent_build_save(integer, integer, text, text, jsonb, jsonb, uuid) to authenticated;
grant execute on function public.hr_talent_build_use(integer, integer, bigint, uuid) to authenticated;
grant execute on function public.hr_talent_build_delete(integer, integer, uuid) to authenticated;
grant execute on function public.hr_talent_builds(integer) to authenticated;
do $mig$
begin
  -- the Edge engine reads the Talent test through this one (1565-talent-test.sql)
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    grant execute on function public.hr_talent_test_read(uuid, integer, jsonb) to hr_engine; end if;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated'
   and proname in ('hr_talent_spend', 'hr_talent_spend_suggested', 'hr_talent_spend_plan', 'hr_talent_auto_set', 'hr_talent_build_save');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_talent_learn', 'p_slot integer, p_weapon text, p_build jsonb, p_hearth jsonb, p_favored text, p_idem uuid', 'authenticated',
   'added 1946-talent-roads.sql (claude/project-thread-yk2wwe): a hero''s Talents on one weapon type, the Hearth and the Favored Enemy as they should stand; rebuilt from the catalogue and judged by the server''s Level; only adds, a switched pick in town; free'),
  ('hr_talent_auto_set', 'p_slot integer, p_weapon text, p_road text, p_idem uuid', 'authenticated',
   'added 1946-talent-roads.sql (claude/project-thread-yk2wwe): auto-spend on along one catalogue Road, or off (null); places the points left, never a Vow; free'),
  ('hr_talent_build_save', 'p_slot integer, p_id integer, p_name text, p_weapon text, p_build jsonb, p_hearth jsonb, p_idem uuid', 'authenticated',
   'added 1946-talent-roads.sql (claude/project-thread-yk2wwe): a saved build kept, planned or named, at most saved_builds_max a hero; moves no learned Talent; free'),
  ('hr_talent_build_use', 'p_slot integer, p_id integer, p_price bigint, p_idem uuid', 'authenticated',
   'added 1946-talent-roads.sql (claude/project-thread-yk2wwe): a hero wears one of its saved builds, in town; p_price only compared with the server''s quote; gold only out, through hr_apply once a key'),
  ('hr_talent_build_delete', 'p_slot integer, p_id integer, p_idem uuid', 'authenticated',
   'added 1946-talent-roads.sql (claude/project-thread-yk2wwe): a saved build off the hero''s list; moves no learned Talent'),
  ('hr_talent_builds', 'p_slot integer', 'authenticated',
   'added 1946-talent-roads.sql (claude/project-thread-yk2wwe): a read of the hero''s own saved builds')
on conflict (proname, identity_args, grantee) do update set note = excluded.note;
update public.hr_client_rpc_baseline
   set note = '1064-roads-sample.sql, restated 1946-talent-roads.sql: the priced Talent reset, every weapon type and the Hearth, in town; p_price only compared with the server''s quote; gold only out, through hr_apply once a key'
 where proname = 'hr_talent_reset' and grantee = 'authenticated';
update public.hr_state_sections
   set note = '1946-talent-roads.sql: the hero''s Talents (Roads a weapon type, the Hearth, the Favored Enemy, points, auto-spend, the reset quote, how many builds are saved); null while the switch is off'
 where key = 'talents';

-- ── §8 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the internals are nobody's, the seven calls the signed-in client's; the old map is gone; every hero_talents row stands on catalogue rows.
-- (b) THE FIRST HERO is asked; points by hand: what a Level 10 hero has is learned, and one more point, an unknown key, a step back, a second Road
--     past seven, a Vow, a Favored Enemy and an eleventh rank out of its Level each answer their own word and write nothing; a retry spends nothing.
-- (c) A PICK switched in town is free; in a hunt it answers hunt_open, a new point and auto-spend do not, and the fight shown keeps its Talents
--     (1366); a reset and a saved build in a hunt answer hunt_open.
-- (d) AUTO-SPEND: Level 40 to 60 places every point but the Vow's; the Vow by hand is kept.
-- (e) SAVED BUILDS: three new ones free, the fourth the first free reset, the fifth the price quoted, a wrong price quote_changed, a finished one free to go back to, one with points left not
--     again; the one left is kept with what was learned since; a name, a delete, the count; another pick is another saved build.
-- (f) RESET: under 40 free and counted as none; after it the first free, then the price, and the gold is what moved.
do $chk$
declare
  c_u constant uuid := '000000c1-0000-4000-a000-000018100001';
  k   constant text := '000000c1-0000-4000-b000-00001810';
  v jsonb; s jsonb; b jsonb; v_fn text; v_hand text; r1 public.hr_talent_roads%rowtype; r2 public.hr_talent_roads%rowtype; v_h jsonb; v_hunt text; v_sid uuid; v_was jsonb; v_p bigint; v_gold bigint; v_near int; i int; v_ids int[] := '{}';
begin
  -- (a)
  for v_fn in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\_talent%' loop
    if has_function_privilege('anon', v_fn, 'execute')
       or has_function_privilege('authenticated', v_fn, 'execute') <> (split_part(replace(v_fn, 'public.', ''), '(', 1) in
            ('hr_talent_learn', 'hr_talent_auto_set', 'hr_talent_reset', 'hr_talent_build_save', 'hr_talent_build_use', 'hr_talent_build_delete', 'hr_talent_builds')) then
      raise exception 'VERIFY(a): % has the wrong client grants', v_fn; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  if to_regclass('public.hr_talent_nodes') is not null or to_regprocedure('public.hr_talent_spend(integer,text,text,uuid)') is not null then raise exception 'VERIFY(a): the old map is still here'; end if;
  if exists (select 1 from public.hero_talents t, jsonb_each(t.weapons) e where public.hr_talent_build_of(e.key, e.value - 'follow') is null) then raise exception 'VERIFY(a): a hero holds a build the rows do not know'; end if;

  update public.hr_talent_config set live = true where id;
  update public.hr_hunt_config set enabled = true where id;
  update public.hr_flags set enabled = false where key = 'beta_premium';
  insert into auth.users (id) values (c_u) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_u, '1946 §8 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_u::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character refused: %', v - 'envelope'; end if;
  update public.player_state set level_xp = public.hr_char_xp_for_level(10), premium_until = null where user_id = c_u and slot = 0;
  v := public.hr_talents_view(c_u, 0);
  v_hand := v->>'hand';
  if not (v->>'asks')::boolean or (v->>'auto')::boolean or v->'points' is distinct from '{"road": 5, "hearth": 4, "both": 0}'::jsonb or v_hand is null then raise exception 'VERIFY(b): a first hero at Level 10 is shown %', v; end if;
  select * into r1 from public.hr_talent_roads where weapon = v_hand order by ord limit 1;
  select * into r2 from public.hr_talent_roads where weapon = v_hand order by ord offset 1 limit 1;
  v_h := jsonb_build_object(r1.hearth[1], 4);

  -- (b)
  b := jsonb_build_object('steps', jsonb_build_object(r1.id, 5), 'picks', jsonb_build_object(r1.id || '.c1', r1.c1[1]));
  v := public.hr_talent_learn(0, v_hand, b, v_h, null, (k || '0001')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (v->'talents'->'weapons'->v_hand->'steps'->>r1.id)::int <> 5 or v->'talents'->'hearth' is distinct from v_h or (v->'talents'->>'asks')::boolean then
    raise exception 'VERIFY(b): five steps at Level 10 answered %', v - 'envelope'; end if;
  v_was := public.hr_talents_live_of(c_u, 0);
  for i in 1..9 loop
    delete from public.hr_rate_counters where user_id = c_u;
    s := case i
      when 1 then jsonb_build_object('w', 'no_points',     'b', jsonb_build_object('steps', jsonb_build_object(r1.id, 6), 'picks', b->'picks'), 'h', v_h)
      when 2 then jsonb_build_object('w', 'no_points',     'b', b, 'h', jsonb_build_object(r1.hearth[1], 5))
      when 3 then jsonb_build_object('w', 'bad_intent',    'b', b || '{"free": 1}'::jsonb, 'h', v_h)
      when 4 then jsonb_build_object('w', 'bad_intent',    'b', jsonb_build_object('steps', jsonb_build_object(r1.id, 5)), 'h', v_h)
      when 5 then jsonb_build_object('w', 'bad_intent',    'b', jsonb_build_object('steps', jsonb_build_object(r1.id, 4.5), 'picks', b->'picks'), 'h', v_h)
      when 6 then jsonb_build_object('w', 'needs_reset',   'b', jsonb_build_object('steps', jsonb_build_object(r1.id, 4), 'picks', b->'picks'), 'h', v_h)
      when 7 then jsonb_build_object('w', 'needs_reset',   'b', b, 'h', '{}'::jsonb)
      when 8 then jsonb_build_object('w', 'favored_level', 'b', b, 'h', v_h, 'f', (select favored[1] from public.hr_talent_config where id))
      else        jsonb_build_object('w', 'both_level',    'b', b || jsonb_build_object('both', jsonb_build_array(r1.id || '.c1')), 'h', v_h) end;
    v := public.hr_talent_learn(0, v_hand, s->'b', s->'h', s->>'f', (k || lpad((10 + i)::text, 4, '0'))::uuid);
    if v->>'error' is distinct from s->>'w' then raise exception 'VERIFY(b): press % should answer % and answered %', i, s->>'w', v - 'envelope'; end if;
  end loop;
  v := public.hr_talent_learn(0, v_hand, b, v_h, null, (k || '0001')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or public.hr_talents_live_of(c_u, 0) is distinct from v_was or (select count(*) from public.hero_talent_log where user_id = c_u and verb = 'learn') <> 1 then
    raise exception 'VERIFY(b): a retry or a refusal wrote something: %', v; end if;

  -- (c)
  delete from public.hr_rate_counters where user_id = c_u;
  b := jsonb_set(b, array['picks', r1.id || '.c1'], to_jsonb(r1.c1[2]));
  v := public.hr_talent_learn(0, v_hand, b, v_h, null, (k || '0021')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->'talents'->'weapons'->v_hand->'picks'->>(r1.id || '.c1') is distinct from r1.c1[2] then raise exception 'VERIFY(c): a pick switched in town answered %', v - 'envelope'; end if;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by coalesce(h.band_min, 0), g.hunt_id limit 1;
  -- entered at Level 1, levelled after: a Level 10 hero has outgrown the first ground
  update public.player_state set level_xp = 0 where user_id = c_u and slot = 0;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0022')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: enter refused: %', v - 'envelope'; end if;
  v_sid := (v->'session'->>'id')::uuid;
  update public.player_state set level_xp = public.hr_char_xp_for_level(12) where user_id = c_u and slot = 0;
  v_was := public.hr_talents_engine_of(c_u, 0);
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_learn(0, v_hand, jsonb_set(b, array['picks', r1.id || '.c1'], to_jsonb(r1.c1[1])), v_h, null, (k || '0023')::uuid);
  if v->>'error' is distinct from 'hunt_open' then raise exception 'VERIFY(c): a pick switched in a hunt answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  b := jsonb_set(b, array['steps', r1.id], '6');
  v := public.hr_talent_learn(0, v_hand, b, v_h, null, (k || '0024')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): a point learned in a hunt answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_auto_set(0, v_hand, r1.id, (k || '0025')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or not (v->'talents'->>'auto')::boolean or public.hr_talent_hearth_spent(v->'talents'->'hearth') <> 5 then raise exception 'VERIFY(c): auto-spend turned on in a hunt answered %', v - 'envelope'; end if;
  if public.hr_talents_engine_of(c_u, 0) is distinct from v_was then raise exception 'VERIFY(c): a press in a hunt moved the fight already shown: %', public.hr_talents_engine_of(c_u, 0); end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(0, 0, (k || '0026')::uuid);
  if v->>'error' is distinct from 'hunt_open' then raise exception 'VERIFY(c): a reset in a hunt answered %', v - 'envelope'; end if;
  v := public.hr_talent_build_use(0, 1, 0, (k || '0027')::uuid);
  if v->>'error' is distinct from 'hunt_open' then raise exception 'VERIFY(c): a saved build used in a hunt answered %', v - 'envelope'; end if;
  update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sid;

  -- (f), the free Levels
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_reset(0, 0, (k || '0031')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'level' or v->'talents'->'weapons' <> '{}'::jsonb or v->'talents'->'hearth' <> '{}'::jsonb or (v->'talents'->>'auto')::boolean
     or exists (select 1 from public.player_talent_resets where user_id = c_u) then raise exception 'VERIFY(f): a reset at Level 12 answered %', v - 'envelope'; end if;

  -- (d)
  update public.player_state set level_xp = public.hr_char_xp_for_level(40) where user_id = c_u and slot = 0;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_auto_set(0, v_hand, r2.id, (k || '0041')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (v->'talents'->'weapons'->v_hand->'steps'->>r2.id)::int <> 11 or public.hr_talent_spent(v->'talents'->'weapons'->v_hand) <> 19 then
    raise exception 'VERIFY(d): the second Road followed at Level 40 answered %', v - 'envelope'; end if;
  update public.player_state set level_xp = public.hr_char_xp_for_level(60) where user_id = c_u and slot = 0;
  s := public.hr_talents_live_of(c_u, 0);
  if public.hr_talent_spent(s->'weapons'->v_hand) <> public.hr_talent_road_points(60) - 1 or (s->'weapons'->v_hand->'steps'->>r2.id)::int <> 11 or public.hr_talent_hearth_spent(s->'hearth') <> public.hr_talent_hearth_points(60) then
    raise exception 'VERIFY(d): twenty Levels with auto-spend on left %', s; end if;
  b := (s->'weapons'->v_hand) - 'follow';
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_learn(0, v_hand, jsonb_set(b, array['steps', r2.id], '12'), s->'hearth', null, (k || '0042')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or not (v->'talents'->>'auto')::boolean then raise exception 'VERIFY(d): the Vow by hand answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_auto_set(0, v_hand, r1.id, (k || '0043')::uuid);
  if v->>'error' is distinct from 'one_road' then raise exception 'VERIFY(d): another Road followed past the first answered %', v - 'envelope'; end if;

  -- (e) at Level 60, a purse of a million, no Premium
  insert into public.account_wallet as w (user_id, gold) values (c_u, 1000000) on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_build_save(0, null, 'Kept', v_hand, null, null, (k || '0051')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (v->>'id')::int <> 1 or (v->'talents'->>'active')::int <> 1 or jsonb_array_length(v->'builds') <> 1 then raise exception 'VERIFY(e): the learned build saved answered %', v - 'envelope'; end if;
  b := jsonb_build_object('steps', jsonb_build_object(r1.id, 3));
  for i in 2..6 loop
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_talent_build_save(0, null, null, v_hand, b, jsonb_build_object(r1.hearth[1], i), (k || lpad((50 + i)::text, 4, '0'))::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'id')::int <> i then raise exception 'VERIFY(e): a planned build saved answered %', v - 'envelope'; end if;
  end loop;
  v_p := public.hr_talent_reset_price(60, 0);
  update public.player_state set talent_auto = false where user_id = c_u and slot = 0;
  for i in 2..6 loop
    delete from public.hr_rate_counters where user_id = c_u;
    if i = 6 then
      v := public.hr_talent_build_use(0, i, 0, (k || '0060')::uuid);
      if v->>'error' is distinct from 'quote_changed' or (v->'talent_reset'->>'price')::bigint <> v_p then raise exception 'VERIFY(e): a wrong price answered %', v - 'envelope'; end if;
    end if;
    v := public.hr_talent_build_use(0, i, case when i = 6 then v_p else 0 end, (k || lpad((60 + i)::text, 4, '0'))::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from (case when i < 5 then 'new' when i = 5 then 'first' end) or (v->'talents'->>'active')::int <> i
       or (v->'talents'->'weapons'->v_hand->'steps') is distinct from b->'steps' then raise exception 'VERIFY(e): new build % answered %', i, v - 'envelope'; end if;
  end loop;
  select w.gold into v_gold from public.account_wallet w where w.user_id = c_u;
  if v_gold <> 1000000 - v_p or v_p <= 0 or (select count(*) from public.player_ledger where user_id = c_u and intent like 'talent\_reset:paid:%') <> 1 then raise exception 'VERIFY(e): one paid build of % left % gold', v_p, v_gold; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_build_use(0, 6, v_p, (k || '0066')::uuid);
  if (select w.gold from public.account_wallet w where w.user_id = c_u) <> v_gold then raise exception 'VERIFY(e): a retry charged again: %', v; end if;
  -- it learns on, goes back to the first, and comes again to what it had learned
  b := jsonb_build_object('steps', jsonb_build_object(r1.id, 5), 'picks', jsonb_build_object(r1.id || '.c1', r1.c1[1]));
  v := public.hr_talent_learn(0, v_hand, b, jsonb_build_object(r1.hearth[1], 6), null, (k || '0071')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(e): more points on a saved build answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_build_use(0, 1, 0, (k || '0072')::uuid);
  if v->>'free' is distinct from 'used' or (v->'talents'->'weapons'->v_hand->'steps'->>r2.id)::int <> 12 then raise exception 'VERIFY(e): back to the first build answered %', v - 'envelope'; end if;
  v := public.hr_talent_build_use(0, 6, 0, (k || '0077')::uuid);
  if v->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(e): a build with most points left was free to go back to: %', v - 'envelope'; end if;
  -- (the same build as if finished, and near enough: free)
  update public.hero_talent_builds set used = true where user_id = c_u and slot = 0 and id = 6;
  select return_unspent into v_near from public.hr_talent_config where id;
  update public.hr_talent_config set return_unspent = 100 where id;
  v := public.hr_talent_build_use(0, 6, 0, (k || '0073')::uuid);
  update public.hr_talent_config set return_unspent = v_near where id;
  if (select used from public.hero_talent_builds where user_id = c_u and slot = 0 and id = 6) then raise exception 'VERIFY(e): a build with points left kept its free return'; end if;
  if v->>'free' is distinct from 'used' or (v->'talents'->'weapons'->v_hand->'steps'->>r1.id)::int <> 5 or jsonb_array_length(v->'builds') <> 6 then raise exception 'VERIFY(e): the build grown since answered %', v - 'envelope'; end if;
  v := public.hr_talent_build_save(0, 6, 'Long Night', null, null, null, (k || '0074')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or not (v->'builds' @> '[{"id": 6, "name": "Long Night"}]'::jsonb) then raise exception 'VERIFY(e): a name answered %', v - 'envelope'; end if;
  v := public.hr_talent_build_save(0, 6, repeat('x', 25), null, null, null, (k || '0075')::uuid);
  if v->>'error' is distinct from 'bad_name' then raise exception 'VERIFY(e): a name of 25 answered %', v - 'envelope'; end if;
  v := jsonb_build_array(public.hr_talent_build_save(0, 6, 'Long Night', 'my own text', null, null, (k || '0091')::uuid)->'error', public.hr_talent_auto_set(0, 'my own text', null, (k || '0092')::uuid)->'error');
  if v is distinct from '["bad_intent", "bad_intent"]'::jsonb or exists (select 1 from public.hero_talent_log l where l.user_id = c_u and l.node = 'my own text') then
    raise exception 'VERIFY(e): a weapon type that is no weapon answered % and may stand in the journal', v; end if;
  v := public.hr_talent_build_delete(0, 6, (k || '0076')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->'talents'->>'active' is not null or (v->'talents'->>'builds')::int <> 5 or (v->'talents'->'weapons'->v_hand->'steps'->>r1.id)::int <> 5 then
    raise exception 'VERIFY(e): a delete of the build worn answered %', v - 'envelope'; end if;
  -- the same points and another pick are ANOTHER saved build: the first keeps its name and its pick, a switch in town or a new name alike
  delete from public.hr_rate_counters where user_id = c_u;
  v := public.hr_talent_build_save(0, null, 'Tank', v_hand, null, null, (k || '0077')::uuid);
  v_ids := array[(v->>'id')::int];
  v := public.hr_talent_learn(0, v_hand, jsonb_set(b, array['picks', r1.id || '.c1'], to_jsonb(r1.c1[2])), jsonb_build_object(r1.hearth[1], 6), null, (k || '0078')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->'talents'->>'active' is not null then raise exception 'VERIFY(e): another pick on a saved build answered %', v - 'envelope'; end if;
  v := public.hr_talent_build_save(0, null, 'Healer', v_hand, null, null, (k || '0079')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (v->>'id')::int = v_ids[1] or (v->'talents'->>'active')::int <> (v->>'id')::int or not (v->'builds' @> jsonb_build_array(
       jsonb_build_object('id', v_ids[1], 'name', 'Tank', 'build', jsonb_build_object('picks', jsonb_build_object(r1.id || '.c1', r1.c1[1]))),
       jsonb_build_object('name', 'Healer', 'build', jsonb_build_object('picks', jsonb_build_object(r1.id || '.c1', r1.c1[2]))))) then
    raise exception 'VERIFY(e): a build saved with another pick answered %', v - 'envelope'; end if;

  -- (f), past the free Levels: the free one is used, the day's paid one counted
  delete from public.hr_rate_counters where user_id = c_u;
  v_p := (public.hr_talent_reset_quote(c_u, 0)->>'price')::bigint;
  v := public.hr_talent_reset(0, v_p, (k || '0081')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v_p <> public.hr_talent_reset_price(60, 1) or (select w.gold from public.account_wallet w where w.user_id = c_u) <> v_gold - v_p or v->'talents'->'weapons' <> '{}'::jsonb then
    raise exception 'VERIFY(f): a second paid press of the day at % answered %', v_p, v - 'envelope'; end if;
  v := public.hr_talent_reset(0, 0, (k || '0082')::uuid);
  if v->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(f): a free price past the free one answered %', v - 'envelope'; end if;
  raise exception 'TALENT-ROADS-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TALENT-ROADS-PROBE-ROLLBACK' then raise; end if;
end $chk$;
