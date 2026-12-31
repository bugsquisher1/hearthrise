-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3902-clan-map.sql — THE TORN MAP: A CLAN'S TREASURE MAP, ONE SCRAP A MEMBER
--
-- STATUS: supabase/migration-notes/3902-clan-map.sql.json (STAGED until the Coordinator applies it). BEHIND THE SWITCH clan_map, OFF.
-- ORDER: the sequence in this file's name. After 3900 (hr_clan_hunted, hr_clan_roster_more) and 3901 (the rule, the creatures, their facts).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────
-- A clan with two members who hunted lately finds a torn map while one of them hunts. It leads to one creature of the clan's four highest grounds. It is
-- torn in four to six scraps, dealt in turn to those members; each says one thing the Bestiary states of the creature and is seen by its holder alone
-- until shared. All the scraps leave one creature; no two do. A member picks a creature and digs: that many of it defeated in ordinary hunts from then on,
-- by any one of its heroes. The right one ends the map: a chest (sealed caches of the member's own Level) for every member who shared a scrap or finished
-- a dig. A wrong one says whether the ground was right, and rules out what it proves. A map nobody solves shows its answer when it runs out.
-- ── CONTRACT ─────────────────────────────────────────────────────────────
--   hr_clan_map_share()                    every scrap the caller holds, shared with the clan                  → { ok, map }
--   hr_clan_map_dig(p_monster text)        begins the caller's dig, or moves an unfinished one                  → { ok, map }
--   hr_clan_map_collect(p_slot, p_idem)    the oldest chest owed, whole, to Storage; journalled                 → the envelope (rule 11), paid
--   hr_clan_roster's `map`                 the page (hr_clan_map_view). The creature is never in it before the map ends; a scrap nobody shared says who holds
--                                          it and no more
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────
-- A share and a dig lock the clan's open map; the tick locks each map it closes (skip locked). A chest is a row (map, account) with `paid_at`: made once by
-- the map's one closing, paid once under the account's Storage lock. Repeats of a share or a dig change nothing.
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────
-- ITEMS minted: caches, once an account a map, and at most one chest an account in chest_hours whatever clans it was in. Every fact of a dig is the
-- server's own kill counter against a count taken at the press. Three client verbs that carry a creature's id, a slot and a key. A list in
-- docs/design/redesign/13-security-list.md.
-- ── COST ─────────────────────────────────────────────────────────────────
-- One cron row, every five minutes: the open maps' digs (one index read a dig), and the clans with a hunt open now and no map. No envelope section, no poll:
-- the page rides the roster's own read.
-- REVERSIBLE: hr_cron_drop('hr-clan-map'), re-apply hr_clan_roster_more (3900), drop the functions and the four tables. A paid cache stays.
-- ════════════════════════════════════════════════════════════════════════
do $mig$
begin
  if to_regprocedure('public.hr_clan_roster_more(uuid,uuid)') is null or to_regclass('public.hr_clan_map_facts') is null then raise exception 'CLAN-MAP: 3900 and 3901 come first'; end if;
  if to_regprocedure('public.hr_clan_boss_cache(integer)') is null then raise exception 'CLAN-MAP: hr_clan_boss_cache (2785) is missing'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
create table if not exists public.hr_clan_maps (
  id          uuid primary key default gen_random_uuid(),
  clan_id     uuid references public.clans (id) on delete set null,   -- a map outlives its clan: the chests, the digs and each account's hours between chests hang from it
  monster_id  text not null,
  foes        text[] not null,
  found_by    uuid references auth.users (id) on delete set null,
  found_name  text,
  found_hunt  text not null,
  starts      timestamptz not null default now(),
  ends        timestamptz not null,
  closed_at   timestamptz,
  won_by      uuid references auth.users (id) on delete set null,
  won_name    text,
  won         boolean not null default false,
  check (monster_id = any (foes)), check (ends > starts)
);
create unique index if not exists hr_clan_maps_open on public.hr_clan_maps (clan_id) where closed_at is null;
create index if not exists hr_clan_maps_clan on public.hr_clan_maps (clan_id, starts desc);
create table if not exists public.hr_clan_map_scraps (
  map_id     uuid not null references public.hr_clan_maps (id) on delete cascade,
  n          int  not null check (n between 1 and 6),
  fact       text not null,
  value      text not null,
  user_id    uuid references auth.users (id) on delete set null,
  name       text,
  shared_at  timestamptz,
  by_holder  boolean not null default false,
  primary key (map_id, n)
);
create table if not exists public.hr_clan_map_digs (
  id          bigint generated always as identity primary key,
  map_id      uuid not null references public.hr_clan_maps (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  monster_id  text not null,
  kills       int  not null check (kills > 0),
  base        jsonb not null,
  started     timestamptz not null default now(),
  done_at     timestamptz,
  verdict     text check (verdict in ('found', 'ground', 'cold')),
  check ((done_at is null) = (verdict is null))
);
create unique index if not exists hr_clan_map_digs_open on public.hr_clan_map_digs (map_id, user_id) where done_at is null;
create index if not exists hr_clan_map_digs_user on public.hr_clan_map_digs (user_id, done_at desc);
create table if not exists public.hr_clan_map_chests (
  map_id   uuid not null references public.hr_clan_maps (id) on delete cascade,
  user_id  uuid not null references auth.users (id) on delete cascade,
  item_id  text not null,
  qty      int  not null check (qty > 0),
  made_at  timestamptz not null default now(),
  paid_at  timestamptz,
  primary key (map_id, user_id)
);
create index if not exists hr_clan_map_chests_user on public.hr_clan_map_chests (user_id, made_at desc);
do $mig$
declare v_t text; v_r text;
begin
  foreach v_t in array array['hr_clan_maps', 'hr_clan_map_scraps', 'hr_clan_map_digs', 'hr_clan_map_chests'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
    foreach v_r in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) then execute format('revoke all on public.%I from %I', v_t, v_r); end if;
    end loop;
    execute format('comment on table public.%I is %L', v_t, '3902-clan-map.sql: the Torn Map (src/data/clan-map.js). Server-only.');
  end loop;
end $mig$;
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('clan_map', 'off', '3902-clan-map.sql: who the Torn Map (src/data/clan-map.js) is open to. Off until the owner has played it.')
  on conflict (switch_id) do nothing;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_clan_maps', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_maps', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_maps', 'found_by', 'clear', 'own', '{found_name}', '{monster_id}', 'The map they found, never the creature it leads to. The clan''s row stays without the id or the name.'),
  ('hr_clan_maps', 'won_by', 'clear', 'own', '{won_name}', '{}', 'The map they solved. The clan''s row stays without the id or the name.'),
  ('hr_clan_map_scraps', 'map_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_map_scraps', 'user_id', 'clear', 'own', '{name}', '{}', 'The scrap they hold. The clan''s row stays without the id or the name.'),
  ('hr_clan_map_digs', 'map_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_map_digs', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_clan_map_chests', 'map_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_map_chests', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE HELPERS (internal) ────────────────────────────────────────────────
/* everything true of every creature, its Level and Health against the rule's marks included */
create or replace function public.hr_clan_map_says()
returns table (monster_id text, fact text, value text) language sql stable security definer set search_path = public, pg_catalog as $fn$
  select x.monster_id, x.fact, x.value from public.hr_clan_map_facts x
  union all select f.monster_id, case when f.foe_level >= n then 'over' else 'under' end, n::text from public.hr_clan_map_foes f cross join public.hr_clan_map_rule r cross join unnest(r.level_marks) n where r.id
  union all select f.monster_id, case when f.health >= n then 'tough' else 'frail' end, n::text from public.hr_clan_map_foes f cross join public.hr_clan_map_rule r cross join unnest(r.health_marks) n where r.id
$fn$;
create or replace function public.hr_clan_map_level(p_user uuid)
returns int language sql stable security definer set search_path = public, pg_catalog as $fn$
  select coalesce(max(public.hr_level_of(s.user_id, s.slot)), 1)::int from public.player_state s where s.user_id = p_user
$fn$;
/* the clan's members a map counts: on the switch, and hunting lately */
create or replace function public.hr_clan_map_members(p_clan uuid)
returns table (user_id uuid, level int) language sql stable security definer set search_path = public, pg_catalog as $fn$
  select m.user_id, public.hr_clan_map_level(m.user_id) from public.clan_members m, public.hr_clan_map_rule r
   where r.id and m.clan_id = p_clan and public.hr_feature_on(r.switch_id, m.user_id) and public.hr_clan_hunted(m.user_id, r.active_days)
$fn$;
/* the creatures a map can lead to: the highest grounds two of its members can both hunt. Null under three grounds. */
create or replace function public.hr_clan_map_pool(p_level int)
returns text[] language sql stable security definer set search_path = public, pg_catalog as $fn$
  with g as (select distinct f.hunt_id, f.level from public.hr_clan_map_foes f where f.level <= p_level order by f.level desc, f.hunt_id limit (select r.grounds from public.hr_clan_map_rule r where r.id))
  select case when (select count(*) from g) >= 3 then (select array_agg(f.monster_id order by f.level, f.hunt_id, f.monster_id) from public.hr_clan_map_foes f where f.hunt_id in (select g.hunt_id from g)) end
$fn$;
/* what a dig has: the most any one hero of the account has defeated since */
create or replace function public.hr_clan_map_have(p_user uuid, p_monster text, p_base jsonb)
returns int language sql stable security definer set search_path = public, pg_catalog as $fn$
  select greatest(0, coalesce(max(p.value - coalesce((p_base->>(p.slot::text))::bigint, 0)), 0))::int from public.player_progress p
   where p.user_id = p_user and p.kind = 'stat' and p.key = 'ev:kill_monster:' || p_monster and p.period_key = ''
$fn$;
/* is a creature proved wrong: dug itself, or on a ground a dig found cold, or off the ground a dig found right */
create or replace function public.hr_clan_map_out(p_map uuid, p_monster text)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $fn$
  select exists (select 1 from public.hr_clan_map_digs d join public.hr_clan_map_foes a on a.monster_id = d.monster_id join public.hr_clan_map_foes b on b.monster_id = p_monster
                  where d.map_id = p_map and d.verdict in ('ground', 'cold') and (d.monster_id = p_monster or (d.verdict = 'cold') = (a.hunt_id = b.hunt_id)))
$fn$;
create or replace function public.hr_clan_map_tell(p_clan uuid, p_by uuid, p_kind text, p_name text)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_u uuid; v_c public.clans%rowtype;
begin
  -- CLAN-MAP (3902-clan-map.sql): one word to each member online but the one it is about
  select * into v_c from public.clans where id = p_clan;
  for v_u in select m.user_id from public.clan_members m where m.clan_id = p_clan and m.user_id is distinct from p_by loop
    perform public.hr_clan_nudge(v_u, p_by, jsonb_build_object('kind', p_kind, 'clan', v_c.name, 'tag', v_c.tag, 'by', p_name));
  end loop;
end $fn$;

create or replace function public.hr_clan_map_make(p_clan uuid, p_finder uuid)
returns uuid language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_map_rule%rowtype; v_who uuid[]; v_level int; v_pool text[]; v_sets jsonb; v_foe text; v_keys text[]; v_n int; v_k int; v_id uuid; v_last text; v_ok boolean := false; i int; v_name text;
begin
  -- CLAN-MAP (3902-clan-map.sql)
  select * into r from public.hr_clan_map_rule q where q.id;
  select array_agg(m.user_id order by random()), (array_agg(m.level order by m.level desc))[2] into v_who, v_level from public.hr_clan_map_members(p_clan) m;
  if coalesce(array_length(v_who, 1), 0) < r.members then return null; end if;
  v_pool := public.hr_clan_map_pool(v_level); v_n := array_length(v_pool, 1);
  if v_pool is null then return null; end if;
  v_k := least(r.scraps_max, greatest(r.scraps_min, array_length(v_who, 1)));
  select jsonb_object_agg(x.key, x.who) into v_sets from (
    select s.fact || ':' || s.value as key, jsonb_agg(s.monster_id) as who from public.hr_clan_map_says() s where s.monster_id = any (v_pool)
     group by 1 having count(*) between r.alone and v_n - 1) x;
  select m.monster_id into v_last from public.hr_clan_maps m where m.clan_id = p_clan order by m.starts desc limit 1;
  for i in 1 .. 300 loop
    v_foe := v_pool[1 + floor(random() * v_n)::int];
    continue when v_foe is not distinct from v_last;
    select array_agg(z.key order by random()) into v_keys from (
      select y.key from (select distinct on (split_part(e.key, ':', 1)) e.key from jsonb_each(v_sets) e where e.value ? v_foe order by split_part(e.key, ':', 1), random()) y order by random() limit v_k) z;
    continue when coalesce(array_length(v_keys, 1), 0) < v_k;
    -- all of them leave one creature, and no two do
    v_ok := (select count(*) from unnest(v_pool) f where not exists (select 1 from unnest(v_keys) k where not v_sets->k ? f)) = 1
        and not exists (select 1 from unnest(v_keys) a, unnest(v_keys) b where a < b and (select count(*) from unnest(v_pool) f where v_sets->a ? f and v_sets->b ? f) < 2);
    exit when v_ok;
  end loop;
  if not v_ok then return null; end if;
  v_name := public.hr_social_name(p_finder);
  insert into public.hr_clan_maps (clan_id, monster_id, foes, found_by, found_name, found_hunt, ends)
    values (p_clan, v_foe, v_pool, p_finder, v_name,
            coalesce((select h.hunt_id from public.hunt_sessions h where h.user_id = p_finder and h.ended_at is null and h.hunt_id not like 'training\_%' order by h.slot limit 1), 'millrace_sewer'), now() + make_interval(days => r.days))
    on conflict do nothing returning id into v_id;
  if v_id is null then return null; end if;
  insert into public.hr_clan_map_scraps (map_id, n, fact, value, user_id, name)
    select v_id, k.n, split_part(k.key, ':', 1), split_part(k.key, ':', 2), v_who[1 + (k.n - 1) % array_length(v_who, 1)], public.hr_social_name(v_who[1 + (k.n - 1) % array_length(v_who, 1)])
      from unnest(v_keys) with ordinality k(key, n);
  perform public.hr_clan_notice(p_clan, v_name, 'found a torn map.');
  perform public.hr_clan_map_tell(p_clan, null, 'map', v_name);
  return v_id;
end $fn$;

/* the end of a map: solved by `p_by`, or run out */
create or replace function public.hr_clan_map_close(p_map uuid, p_by uuid)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_map_rule%rowtype; m public.hr_clan_maps%rowtype;
begin
  -- CLAN-MAP (3902-clan-map.sql): the one place a chest is made
  select * into r from public.hr_clan_map_rule q where q.id;
  update public.hr_clan_maps q set closed_at = now(), won = p_by is not null, won_by = p_by, won_name = case when p_by is not null then public.hr_social_name(p_by) end
   where q.id = p_map and q.closed_at is null returning * into m;
  if m.id is null then return; end if;
  delete from public.hr_clan_map_digs d where d.map_id = p_map and d.done_at is null;
  if p_by is null then return; end if;
  insert into public.hr_clan_map_chests (map_id, user_id, item_id, qty)
    select p_map, w.user_id, c.item, r.caches from (
        select s.user_id from public.hr_clan_map_scraps s where s.map_id = p_map and s.by_holder and s.user_id is not null
        union select d.user_id from public.hr_clan_map_digs d where d.map_id = p_map and d.done_at is not null) w
      join public.clan_members cm on cm.clan_id = m.clan_id and cm.user_id = w.user_id
      cross join lateral (select public.hr_clan_boss_cache(public.hr_clan_map_level(w.user_id)) as item) c
     where c.item is not null and not exists (select 1 from public.hr_clan_map_chests h where h.user_id = w.user_id and h.made_at > now() - make_interval(hours => r.chest_hours))
    on conflict do nothing;
  perform public.hr_clan_notice(m.clan_id, m.won_name, 'dug up the clan''s treasure.');
  perform public.hr_clan_map_tell(m.clan_id, null, 'mapfound', m.won_name);
end $fn$;

create or replace function public.hr_clan_map_tick()
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_map_rule%rowtype; m public.hr_clan_maps%rowtype; d public.hr_clan_map_digs%rowtype; v_n int := 0; v_c record; v_verdict text;
begin
  -- CLAN-MAP (3902-clan-map.sql): cron, every five minutes
  if not pg_try_advisory_xact_lock(hashtext('hr_clan_map_tick')) then return 0; end if;
  select * into r from public.hr_clan_map_rule q where q.id;
  if (select s.scope from public.hr_feature_switches s where s.switch_id = r.switch_id) = 'off' then return 0; end if;
  for m in select * from public.hr_clan_maps q where q.closed_at is null for update skip locked loop
    update public.hr_clan_map_scraps s set shared_at = now() where s.map_id = m.id and s.shared_at is null
       and (m.starts < now() - make_interval(hours => r.share_hours) or not exists (select 1 from public.clan_members c where c.clan_id = m.clan_id and c.user_id = s.user_id));
    for d in select * from public.hr_clan_map_digs q where q.map_id = m.id and q.done_at is null order by q.started, q.id loop
      if not exists (select 1 from public.clan_members c where c.clan_id = m.clan_id and c.user_id = d.user_id) then delete from public.hr_clan_map_digs q where q.id = d.id; continue; end if;
      continue when public.hr_clan_map_have(d.user_id, d.monster_id, d.base) < d.kills;
      v_verdict := case when d.monster_id = m.monster_id then 'found'
                        when (select f.hunt_id from public.hr_clan_map_foes f where f.monster_id = d.monster_id) = (select f.hunt_id from public.hr_clan_map_foes f where f.monster_id = m.monster_id) then 'ground' else 'cold' end;
      update public.hr_clan_map_digs q set done_at = now(), verdict = v_verdict where q.id = d.id;
      v_n := v_n + 1;
      if v_verdict = 'found' then perform public.hr_clan_map_close(m.id, d.user_id); exit; end if;
      perform public.hr_clan_notice(m.clan_id, d.name, 'dug in the wrong place.');
      perform public.hr_clan_map_tell(m.clan_id, null, 'mapdug', d.name);
    end loop;
    if m.ends <= now() then perform public.hr_clan_map_close(m.id, null); end if;   -- nothing, if a dig just closed it
  end loop;
  for v_c in select c.clan_id, (array_agg(c.user_id order by random()))[1] as finder from public.hunt_sessions h join public.clan_members c on c.user_id = h.user_id
              where h.ended_at is null and h.hunt_id not like 'training\_%' and public.hr_feature_on(r.switch_id, c.user_id)
                and not exists (select 1 from public.hr_clan_maps q where q.clan_id = c.clan_id and (q.closed_at is null or q.closed_at > now() - make_interval(hours => r.gap_hours)))
              group by c.clan_id having (select count(*) from public.clan_members a where a.clan_id = c.clan_id) >= r.members limit 50 loop
    if public.hr_clan_map_make(v_c.clan_id, v_c.finder) is not null then v_n := v_n + 1; end if;
  end loop;
  delete from public.hr_clan_maps q where q.closed_at < now() - interval '60 days' and not exists (select 1 from public.hr_clan_map_chests h where h.map_id = q.id and h.paid_at is null);
  return v_n;
end $fn$;

-- ── §3 THE PAGE AND THE THREE VERBS ──────────────────────────────────────────
create or replace function public.hr_clan_map_view(p_user uuid, p_clan uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_map_rule%rowtype; m public.hr_clan_maps%rowtype; v_out jsonb; v_at timestamptz; v_active int; v_level int;
begin
  -- CLAN-MAP (3902-clan-map.sql): null while the switch is off for the reader
  select * into r from public.hr_clan_map_rule q where q.id;
  if not coalesce(public.hr_feature_on(r.switch_id, p_user), false) then return null; end if;
  select jsonb_build_object('item', h.item_id, 'qty', h.qty) into v_out from public.hr_clan_map_chests h where h.user_id = p_user and h.paid_at is null order by h.made_at limit 1;
  v_out := jsonb_build_object('owed', v_out, 'caches', r.caches, 'cache', public.hr_clan_boss_cache(public.hr_clan_map_level(p_user)), 'members', r.members, 'now_ms', floor(extract(epoch from now()) * 1000)::bigint);
  if p_clan is null then return case when v_out->'owed' = 'null'::jsonb then null else v_out end; end if;
  select max(q.done_at) + make_interval(hours => r.dig_hours) into v_at from public.hr_clan_map_digs q where q.user_id = p_user and q.done_at > now() - make_interval(hours => r.dig_hours);
  v_out := v_out || jsonb_build_object('dig_at_ms', floor(extract(epoch from v_at) * 1000)::bigint);
  select * into m from public.hr_clan_maps q where q.clan_id = p_clan order by q.starts desc limit 1;
  if m.id is null or m.closed_at is not null then
    select count(*), (array_agg(a.level order by a.level desc))[2] into v_active, v_level from public.hr_clan_map_members(p_clan) a;
    v_out := v_out || jsonb_build_object('active', v_active, 'low', v_active >= r.members and public.hr_clan_map_pool(v_level) is null,
      'level', (select max(x.level) from (select distinct f.level from public.hr_clan_map_foes f order by f.level limit 3) x),
      'next_ms', case when m.closed_at + make_interval(hours => r.gap_hours) > now() then floor(extract(epoch from m.closed_at + make_interval(hours => r.gap_hours)) * 1000)::bigint end);
  end if;
  if m.id is null then return v_out; end if;
  return v_out || jsonb_build_object('map', jsonb_build_object('id', m.id, 'found_by', m.found_name, 'found_hunt', m.found_hunt, 'ends_ms', floor(extract(epoch from m.ends) * 1000)::bigint,
    'open', m.closed_at is null, 'won', m.won, 'won_by', m.won_name, 'answer', case when m.closed_at is not null then m.monster_id end,
    'shares_ms', case when m.closed_at is null and exists (select 1 from public.hr_clan_map_scraps s where s.map_id = m.id and s.shared_at is null) then floor(extract(epoch from m.starts + make_interval(hours => r.share_hours)) * 1000)::bigint end,
    'scraps', (select jsonb_agg(jsonb_build_object('n', s.n, 'name', s.name, 'me', s.user_id is not distinct from p_user, 'shared', s.shared_at is not null)
                 || case when s.shared_at is not null or s.user_id is not distinct from p_user or m.closed_at is not null then jsonb_build_object('fact', s.fact, 'value', s.value) else '{}'::jsonb end order by s.n)
                 from public.hr_clan_map_scraps s where s.map_id = m.id),
    'foes', (select jsonb_agg(jsonb_build_object('id', f.monster_id, 'hunt', f.hunt_id, 'kills', f.kills, 'level', f.foe_level, 'health', f.health, 'out', public.hr_clan_map_out(m.id, f.monster_id)) order by f.level desc, f.hunt_id, f.foe_level, f.monster_id)
               from public.hr_clan_map_foes f where f.monster_id = any (m.foes)),
    'digs', coalesce((select jsonb_agg(jsonb_build_object('name', d.name, 'me', d.user_id = p_user, 'foe', d.monster_id, 'kills', d.kills, 'verdict', d.verdict,
                 'have', case when d.done_at is null then least(d.kills, public.hr_clan_map_have(d.user_id, d.monster_id, d.base)) else d.kills end) order by d.done_at desc nulls first, d.id)
               from public.hr_clan_map_digs d where d.map_id = m.id), '[]'::jsonb)));
end $fn$;
create or replace function public.hr_clan_roster_more(p_user uuid, p_clan uuid)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  -- CLAN-DOORS (3900-clan-doors.sql): keys other files add to hr_clan_roster's answer. Never null. CLAN-MAP (3902-clan-map.sql): `map`.
  select case when p_clan is null then jsonb_build_object('open_clans', (
           select count(*)::int from public.clans c where c.join_policy = 'open'
              and (select count(*) from public.clan_members m where m.clan_id = c.id) < public.hr_clan_cap()
              and exists (select 1 from public.clan_members m where m.clan_id = c.id and public.hr_clan_hunted(m.user_id, 3))))
         else '{}'::jsonb end
      || jsonb_strip_nulls(jsonb_build_object('map', public.hr_clan_map_view(p_user, p_clan)))
$fn$;

/* the checks every press shares: the caller's clan and its open map, locked; or a refusal */
create or replace function public.hr_clan_map_begin(out v_no jsonb, out v_clan uuid, out v_map uuid)
returns record language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  -- CLAN-MAP (3902-clan-map.sql); the presses ask hr_access_check and the rate gate themselves
  if v_uid is null then v_no := jsonb_build_object('ok', false, 'error', 'not_signed_in'); return; end if;
  if not public.hr_feature_on((select q.switch_id from public.hr_clan_map_rule q where q.id), v_uid) then v_no := jsonb_build_object('ok', false, 'error', 'clan_map_closed'); return; end if;
  select m.clan_id into v_clan from public.clan_members m where m.user_id = v_uid;
  if v_clan is null then v_no := jsonb_build_object('ok', false, 'error', 'not_member'); return; end if;
  select q.id into v_map from public.hr_clan_maps q where q.clan_id = v_clan and q.closed_at is null and q.ends > now() for update;
  if v_map is null then v_no := jsonb_build_object('ok', false, 'error', 'clan_map_none'); end if;
end $fn$;
create or replace function public.hr_clan_map_share()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare b record; v_n int;
begin
  perform public.hr_access_check();
  if auth.uid() is not null and not public.hr_rate_ok(auth.uid(), 'clan:map', 20, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- CLAN-MAP (3902-clan-map.sql)
  b := public.hr_clan_map_begin();
  if b.v_no is not null then return b.v_no; end if;
  update public.hr_clan_map_scraps s set shared_at = now(), by_holder = true where s.map_id = b.v_map and s.user_id = auth.uid() and s.shared_at is null;
  get diagnostics v_n = row_count;
  if v_n > 0 then
    perform public.hr_clan_notice(b.v_clan, public.hr_social_name(auth.uid()), 'shared a piece of the torn map.');
    perform public.hr_clan_map_tell(b.v_clan, auth.uid(), 'mapshare', public.hr_social_name(auth.uid()));
  elsif not exists (select 1 from public.hr_clan_map_scraps s where s.map_id = b.v_map and s.user_id = auth.uid()) then return jsonb_build_object('ok', false, 'error', 'clan_map_no_scrap');
  end if;
  return jsonb_build_object('ok', true, 'map', public.hr_clan_map_view(auth.uid(), b.v_clan));
end $fn$;
create or replace function public.hr_clan_map_dig(p_monster text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare b record; v_uid uuid := auth.uid(); f public.hr_clan_map_foes%rowtype; r public.hr_clan_map_rule%rowtype; v_base jsonb;
begin
  perform public.hr_access_check();
  if auth.uid() is not null and not public.hr_rate_ok(auth.uid(), 'clan:map', 20, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- CLAN-MAP (3902-clan-map.sql): the count is taken here, so nothing defeated before the press is in it
  b := public.hr_clan_map_begin();
  if b.v_no is not null then return b.v_no; end if;
  select * into r from public.hr_clan_map_rule q where q.id;
  select x.* into f from public.hr_clan_map_foes x join public.hr_clan_maps m on m.id = b.v_map and x.monster_id = any (m.foes) where x.monster_id = p_monster;
  if f.monster_id is null then return jsonb_build_object('ok', false, 'error', 'clan_map_no_foe'); end if;
  if public.hr_clan_map_out(b.v_map, f.monster_id) then return jsonb_build_object('ok', false, 'error', 'clan_map_ruled_out'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:clan_map:' || v_uid::text, 0));
  if exists (select 1 from public.hr_clan_map_digs d where d.user_id = v_uid and d.done_at > now() - make_interval(hours => r.dig_hours)) then return jsonb_build_object('ok', false, 'error', 'clan_map_dig_wait'); end if;
  if not exists (select 1 from public.hr_clan_map_digs d where d.map_id = b.v_map and d.user_id = v_uid and d.done_at is null and d.monster_id = f.monster_id) then
    delete from public.hr_clan_map_digs d where d.user_id = v_uid and d.done_at is null;   -- one dig an account, here or in a clan it left
    select coalesce(jsonb_object_agg(p.slot::text, p.value), '{}'::jsonb) into v_base from public.player_progress p
     where p.user_id = v_uid and p.kind = 'stat' and p.key = 'ev:kill_monster:' || f.monster_id and p.period_key = '';
    insert into public.hr_clan_map_digs (map_id, user_id, name, monster_id, kills, base) values (b.v_map, v_uid, public.hr_social_name(v_uid), f.monster_id, f.kills, v_base);
  end if;
  return jsonb_build_object('ok', true, 'map', public.hr_clan_map_view(v_uid, b.v_clan));
end $fn$;
create or replace function public.hr_clan_map_collect(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'clan_map_collect'; v_uid uuid := auth.uid(); v_r jsonb; h public.hr_clan_map_chests%rowtype; v_out jsonb;
begin
  -- CLAN-MAP (3902-clan-map.sql): the oldest chest owed, whole, into Storage. Owed to who left the clan since, and with the switch closed again.
  if v_uid is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 or not exists (select 1 from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true) else public.hr_note_rejection(c_verb, p_slot, v_r) end; end if;
  select * into h from public.hr_clan_map_chests q where q.user_id = v_uid and q.paid_at is null order by q.made_at limit 1 for update;
  if h.map_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'nothing_to_claim')); end if;
  if not public.hr_storage_room_fits(v_uid, h.item_id) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full')); end if;
  update public.hr_clan_map_chests q set paid_at = now() where q.map_id = h.map_id and q.user_id = v_uid;
  insert into public.account_bank as b (user_id, item_id, qty) values (v_uid, h.item_id, h.qty) on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values (v_uid, p_slot, 'shop', c_verb, h.item_id, h.qty, 0, 0, 0, h.qty, 0, jsonb_build_object('reason', c_verb, 'to', 'storage', 'map', h.map_id));
  v_out := jsonb_build_object('ok', true, 'paid', jsonb_build_object('item', h.item_id, 'qty', h.qty));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (v_uid, p_idem, p_slot, c_verb, v_out, now()) on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(v_uid, p_slot) || v_out;
end $fn$;

-- ── §4 THE CRON ROW AND THE GRANTS ───────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'clan-map §4: pg_cron absent here; hr-clan-map is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-clan-map', '2-59/5 * * * *', 'select public.hr_clan_map_tick()');
end $mig$;
do $grants$
declare v_sig text; v_role text;
begin
  for v_sig in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'hr\_clan\_map\_%' or p.proname = 'hr_clan_roster_more') loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
grant execute on function public.hr_clan_map_share(), public.hr_clan_map_dig(text), public.hr_clan_map_collect(int, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname like 'hr\_clan\_map\_%';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_clan_map_share', '', 'authenticated', 'added 3902-clan-map.sql: shows the clan the scraps the caller holds, behind clan_map; no value moves; 20/min'),
  ('hr_clan_map_dig', 'p_monster text', 'authenticated', 'added 3902-clan-map.sql: begins or moves the caller''s one dig on the clan''s open map; the kills are the server''s; no value moves; 20/min'),
  ('hr_clan_map_collect', 'p_slot integer, p_idem uuid', 'authenticated', 'added 3902-clan-map.sql: pays the oldest chest owed to the caller, once, to Storage; journalled');

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) no client role reaches a table or an internal function; the three verbs are the signed-in player's; the switch ships off and off means nothing
-- (b) a map: four scraps, two each; the reader's own say what they say and the mate's do not; the answer is nowhere in the page; the clan is told once
-- (c) a share shows both and is once; a dig counts only what is defeated after it, by one hero; moved free while unfinished
-- (d) a wrong dig rules out what it proves and holds the next one; the right one makes one chest each for the two who took part and none for the one who did not
-- (e) the chest is paid once, whole, journalled; nothing the second time
-- (f) an unsolved map runs out, pays nothing and shows its answer; none is found again inside the gap
do $chk$
declare
  c_u constant uuid[] := array['000000c0-0000-4000-a000-000003902001', '000000c0-0000-4000-a000-000003902002', '000000c0-0000-4000-a000-000003902003']::uuid[];
  r public.hr_clan_map_rule%rowtype; m public.hr_clan_maps%rowtype; v jsonb; v_t text; v_s text; v_i int; v_clan uuid; v_map uuid; v_wrong text; v_key uuid := gen_random_uuid(); v_n int; v_was bigint;
begin
  perform public.hr_assert_grant_hygiene(true);   -- both presses and the chest carry their gates in their own bodies
  foreach v_s in array array['anon', 'authenticated', 'service_role'] loop
    for v_t in select c.oid::regclass::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'hr\_clan\_map%' loop
      if has_table_privilege(v_s, v_t::regclass, 'select,insert,update,delete') then raise exception 'clan-map §5(a): % reaches %', v_s, v_t; end if;
    end loop;
    for v_t in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\_clan\_map\_%' loop
      if has_function_privilege(v_s, v_t::regprocedure, 'execute') <> (v_s = 'authenticated' and v_t ~ 'hr_clan_map_(share|dig|collect)\(') then raise exception 'clan-map §5(a): % and %', v_s, v_t; end if;
    end loop;
  end loop;
  select * into r from public.hr_clan_map_rule where id;
  -- THE TICK WALKS EVERY OPEN MAP, so (b) to (f) play only where no clan has had one (always so on the first apply); the lock holds it so, and the switch opens
  -- for the probe's own three, so no live clan finds a map in here
  lock table public.hr_clan_maps in share row exclusive mode;
  if exists (select 1 from public.hr_clan_maps) then raise notice 'clan-map §5: a clan has had a map here, so (b) to (f) were not played'; return; end if;
  begin
    for v_i in 1 .. 3 loop
      insert into auth.users (id) values (c_u[v_i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (c_u[v_i], 'clan-map §5 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u[v_i]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[v_i], 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-map §5 harness: hr_create_character refused: %', v; end if;
      update public.player_state set level_xp = public.hr_char_xp_for_level(25) where user_id = c_u[v_i];
      if v_i = 1 then insert into public.clans (name, tag, created_by) values ('Zq Map Hall', 'ZQM', c_u[1]) returning id into v_clan; end if;
      insert into public.clan_members (clan_id, user_id, role) values (v_clan, c_u[v_i], case v_i when 1 then 'leader' else 'member' end);
      if v_i < 3 then insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, ended_at, end_reason)
        values (c_u[v_i], 0, 'millrace_sewer', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day', now() - interval '1 day', now() - interval '20 hours', 'left'); end if;
    end loop;
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = r.switch_id;
    if public.hr_clan_map_view(c_u[1], v_clan) is not null or public.hr_clan_map_share()->>'error' is distinct from 'clan_map_closed' or public.hr_clan_map_dig('slagling')->>'error' is distinct from 'clan_map_closed' then
      raise exception 'clan-map §5(a): something is open with the switch off'; end if;
    update public.hr_feature_switches set scope = 'accounts', accounts = c_u where switch_id = r.switch_id;
    -- (b)
    v_map := public.hr_clan_map_make(v_clan, c_u[1]);
    if v_map is null or public.hr_clan_map_make(v_clan, c_u[1]) is not null then raise exception 'clan-map §5(b): two members who hunt found %, or a second beside it', v_map; end if;
    select * into m from public.hr_clan_maps where id = v_map;
    if (select count(*) from public.hr_clan_map_scraps where map_id = v_map) <> r.scraps_min or exists (select 1 from public.hr_clan_map_scraps where map_id = v_map and user_id = c_u[3])
       or (select count(distinct q.n) from (select count(*) n from public.hr_clan_map_scraps where map_id = v_map group by user_id) q) <> 1 then raise exception 'clan-map §5(b): the scraps are dealt wrong'; end if;
    if (select count(*) from unnest(m.foes) f where not exists (select 1 from public.hr_clan_map_scraps s where s.map_id = v_map and not exists (select 1 from public.hr_clan_map_says() x where x.monster_id = f and x.fact = s.fact and x.value = s.value))) <> 1 then
      raise exception 'clan-map §5(b): the scraps do not leave one creature'; end if;
    v := public.hr_clan_map_view(c_u[1], v_clan);
    if (select count(*) from jsonb_array_elements(v->'map'->'scraps') s where s ? 'fact') <> 2 or (select bool_or((s->>'me')::boolean <> (s ? 'fact')) from jsonb_array_elements(v->'map'->'scraps') s) or v->'map'->'answer' <> 'null'::jsonb then
      raise exception 'clan-map §5(b): a member reads %', v->'map'->'scraps'; end if;
    if (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.body = 'found a torn map.') <> 1 then raise exception 'clan-map §5(b): the clan was not told once'; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', c_u[2]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[2], 'role', 'authenticated')::text, true);
    v := public.hr_clan_map_share(); perform public.hr_clan_map_share();
    if v->>'ok' is distinct from 'true' or (select count(*) from jsonb_array_elements(public.hr_clan_map_view(c_u[1], v_clan)->'map'->'scraps') s where s ? 'fact') <> r.scraps_min
       or (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.body = 'shared a piece of the torn map.') <> 1 then raise exception 'clan-map §5(c): the share answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_u[3]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[3], 'role', 'authenticated')::text, true);
    if public.hr_clan_map_share()->>'error' is distinct from 'clan_map_no_scrap' then raise exception 'clan-map §5(c): a member with no scrap shared one'; end if;
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[1], 'role', 'authenticated')::text, true);
    select f.monster_id into v_wrong from public.hr_clan_map_foes f where f.monster_id = any (m.foes) and f.hunt_id = (select x.hunt_id from public.hr_clan_map_foes x where x.monster_id = m.monster_id) and f.monster_id <> m.monster_id limit 1;
    insert into public.player_progress (user_id, slot, kind, key, period_key, value) select c_u[g], 0, 'stat', 'ev:kill_monster:' || k, '', 5000 from unnest(array[v_wrong, m.monster_id]) k, generate_series(1, 2) g
      on conflict (user_id, slot, kind, key, period_key) do update set value = 5000;
    if public.hr_clan_map_dig('slime')->>'error' is distinct from 'clan_map_no_foe' or public.hr_clan_map_dig(m.monster_id)->>'ok' is distinct from 'true' then raise exception 'clan-map §5(c): a dig was refused'; end if;
    v := public.hr_clan_map_dig(v_wrong);
    if (select count(*) from public.hr_clan_map_digs where user_id = c_u[1]) <> 1 or (v->'map'->'map'->'digs'->0->>'have')::int <> 0 then raise exception 'clan-map §5(c): the dig reads %', v->'map'->'map'->'digs'; end if;
    perform public.hr_clan_map_tick();
    if (select done_at from public.hr_clan_map_digs where user_id = c_u[1]) is not null then raise exception 'clan-map §5(c): kills from before the press finished a dig'; end if;
    -- (d)
    update public.player_progress set value = value + 1000 where user_id = c_u[1] and key = 'ev:kill_monster:' || v_wrong;
    perform public.hr_clan_map_tick();
    if (select verdict from public.hr_clan_map_digs where user_id = c_u[1]) is distinct from 'ground' or not public.hr_clan_map_out(v_map, v_wrong) or public.hr_clan_map_out(v_map, m.monster_id)
       or (select count(*) from unnest(m.foes) f where not public.hr_clan_map_out(v_map, f)) <> (select count(*) - 1 from public.hr_clan_map_foes f where f.hunt_id = (select x.hunt_id from public.hr_clan_map_foes x where x.monster_id = m.monster_id)) then
      raise exception 'clan-map §5(d): a wrong creature on the right ground proved the wrong things'; end if;
    if public.hr_clan_map_dig(m.monster_id)->>'error' is distinct from 'clan_map_dig_wait' then raise exception 'clan-map §5(d): a second dig in the hour after the first'; end if;
    perform set_config('request.jwt.claim.sub', c_u[2]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[2], 'role', 'authenticated')::text, true);
    if public.hr_clan_map_dig(v_wrong)->>'error' is distinct from 'clan_map_ruled_out' or public.hr_clan_map_dig(m.monster_id)->>'ok' is distinct from 'true' then raise exception 'clan-map §5(d): the mate could not dig'; end if;
    update public.player_progress set value = value + 1000 where user_id = c_u[2] and key = 'ev:kill_monster:' || m.monster_id;
    perform public.hr_clan_map_tick(); perform public.hr_clan_map_tick();
    select * into m from public.hr_clan_maps where id = v_map;
    if not m.won or m.won_by is distinct from c_u[2] or (select array_agg(h.user_id order by h.user_id) from public.hr_clan_map_chests h where h.map_id = v_map) is distinct from c_u[1:2] then raise exception 'clan-map §5(d): the end is %', to_jsonb(m); end if;
    -- (e)
    v := public.hr_clan_map_view(c_u[2], v_clan)->'owed';
    if (v->>'qty')::int is distinct from r.caches then raise exception 'clan-map §5(e): the chest owed is %', v; end if;
    v_was := coalesce((select b.qty from public.account_bank b where b.user_id = c_u[2] and b.item_id = v->>'item'), 0); v_t := v->>'item';
    v := public.hr_clan_map_collect(0, v_key);
    if v->>'ok' is distinct from 'true' or public.hr_clan_map_collect(0, v_key)->>'replayed' is distinct from 'true' or public.hr_clan_map_collect(0, gen_random_uuid())->>'error' is distinct from 'nothing_to_claim'
       or (select b.qty from public.account_bank b where b.user_id = c_u[2] and b.item_id = v_t) <> v_was + r.caches or (select count(*) from public.player_ledger l where l.user_id = c_u[2] and l.intent = 'clan_map_collect') <> 1 then
      raise exception 'clan-map §5(e): the chest answered %', v->'error'; end if;
    -- (f)
    if exists (select 1 from public.hr_clan_maps where clan_id = v_clan and closed_at is null) then raise exception 'clan-map §5(f): a map inside the gap'; end if;
    update public.hr_clan_maps set closed_at = now() - interval '30 days', starts = now() - interval '31 days' where id = v_map;
    v_map := public.hr_clan_map_make(v_clan, c_u[1]);
    if (select monster_id from public.hr_clan_maps where id = v_map) = m.monster_id then raise exception 'clan-map §5(f): the same creature twice in a row'; end if;
    update public.hr_clan_maps set starts = now() - interval '8 days', ends = now() - interval '1 minute' where id = v_map;
    perform public.hr_clan_map_tick();
    v := public.hr_clan_map_view(c_u[1], v_clan)->'map';
    if (v->>'open')::boolean or (v->>'won')::boolean or v->>'answer' is null or exists (select 1 from public.hr_clan_map_chests where map_id = v_map) then raise exception 'clan-map §5(f): it ran out as %', v; end if;
    raise exception 'hr3902-selfcheck-ok';
  exception when others then
    if sqlerrm <> 'hr3902-selfcheck-ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
end $chk$;
