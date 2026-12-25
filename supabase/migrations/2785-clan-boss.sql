-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2785-clan-boss.sql — THE CLAN BOSS: ONE HEALTH BAR A WHOLE CLAN EMPTIES FROM EACH MEMBER'S OWN PARTY, THEN SHARES HIS SPOILS
--   (claude/project-thread-efeqls, 2026-12-24; owner 2026-12-24 "Clan Boss with shared loot"; src/data/clan-boss.js).
--
-- STATUS: supabase/migration-notes/2785-clan-boss.sql.json (STAGED until the Coordinator applies it).
-- RESTATEMENT-DEBT-ACK: each splice is one exact line over an md5-pinned image of the body; hr_hunt_apply_instance pays gold, and restating it here would drop whatever a lane ahead of this one adds to it
-- ORDER: after 1929 and 1947 (the images of three of the bodies it splices), 2781 (his room), 2782 (his mode) and 2783 (his Danger row), 1801 (home_at runs the after-hunt choice) and 2772 (attack counts in a
--   settle); before 2786 (his room joins hr_hunts). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: before or after this file. The engine that reads `broken_attacks` goes before the switch opens.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- THE CALL (hr_clan_boss_call): a leader or officer calls him, one fight a clan a week (hr_clan_week_start), 72 hours.
-- THE DOOR (hr_clan_boss_enter): the caller's hero alone or a party of its account's own heroes, in town, every hero Level 10 or over. An account fights
--   for one clan a week. Its hunt is an ordinary one from then on: Risk, Danger, stamina, supplies, deaths, a closed browser.
-- HIS HEALTH: 3 party hours for each member's party (a smaller party its share of four), in points of the world boss's own kind. A member's share builds up
--   over its first hour of fighting (weigh_minutes), so a party that enters and leaves adds next to nothing.
-- THE CREDIT (hr_clan_boss_credit, from hr_hunt_apply_instance): a settle in his room adds its falls, its time and its countered attacks to the
--   ACCOUNT's own row. No settle writes a shared row. Time is the account's own clock, each moment counted once. Eight hours count, then the hunt is sent home.
-- THE TICK (a minute): adds the rows up; marks an attack Broken once it is countered often enough (hr_hunt_instance_read then hands it to the engine for
--   every party of that clan); marks the fall; sends home who is done; as the 72 hours end lays out the Spoils; 24 hours
--   later resolves the claims.
-- AFTER THE FALL his room stays open to the end of the 72 hours, so a member who plays late earns what the others did: time still counts, points
--   lower no bar and countered attacks do not count, and who joins then adds no Health: the clan's points after the fall pay for its place in the Spoils instead. A claim is two hours (reward_hours) and six falls of him by the member's own party (claim_falls), before the fall or after it.
-- THE SPOILS: two pieces for every three full parties among the members who may claim, a member's first hero counting two and each further one one (a full party is five), counted and laid once, as the room closes on a fallen
--   boss and no fighter's hunt is open in it (15 minutes after the end, an hour at most). Each claims one; a server roll of 1 to 100 decides, plus 20 for each roll lost
--   since the account last won. Who claimed nothing is entered for its best upgrade; who withdrew has passed and is given nothing; a piece nobody claimed goes to a member who has none.
-- THE CACHES (hr_clan_boss_collect): one sealed ground cache for each two hours and six falls of him, win or lose.
--
-- ── CONTRACT ─────────────────────────────────────────────────────────────────
-- Every verb answers hr_state_of + { ok, … } or { ok: false, error }. Shared refusals: not_signed_in, bad_slot, bad_idem, rate_limited, clan_boss_closed,
--   no_character. call: no_clan, clan_boss_rank, clan_boss_open, clan_boss_called. enter: no_clan, clan_boss_none, clan_boss_new_member, clan_boss_other_clan,
--   clan_boss_join_over, clan_boss_hours, clan_boss_one_hunt, clan_boss_own_party, party_hunting, not_ready { seats }, clan_boss_level { need, who? }, and every refusal of a
--   hunt's own start. claim (p_piece null passes): clan_boss_no_claims, clan_boss_short, clan_boss_no_piece. collect: nothing_to_claim, storage_full.
-- The section `clan_boss` (hr_clan_boss_view): null while the switch is off for the account.
--
-- ── CONCURRENCY / IDEMPOTENCY ───────────────────────────────────────────────
-- A verb takes the account's own key first, then reads its receipt, so two presses never both run. The door then takes the party row, every lock a hunt's
--   start takes, and last the fight row. The tick takes a try-lock, sends hunts home first (hero locks) and only then the fight rows: heroes before fights,
--   as the door. A claim takes the fight row for share, so a claim and the resolve never cross. The credit writes the account's row under its purse lock.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- +4 client verbs; the only value a client names is a piece's number, checked against the table. Points come from kills the settle bounded, held to one
--   fall a respawn; counts are held to the attack's own cooldown. An account counts for one clan a week, was in the clan before the call, and is paid
--   once. A clan of one member gets caches and no Spoils. A member removed after fighting keeps its claim. Pieces are drawn from the piece catalogues
--   and hr_signature_drops for the Level of the hero who fought; every one is journalled.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- A settle off his room: one text comparison. In it: two reads and one row write. The tick with no open fight: one read. The section: null after one
--   read while the switch is off; with a fight, reads by primary key and one row of the tick's own board.
--
-- REVERSIBLE: hr_cron_drop('hr-clan-boss'), re-apply the four spliced bodies, drop the functions, the section row and the tables. A paid piece stays.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'hr_hunt_instance_read' and strpos(p.prosrc, 'DEPTH-LIMIT (1929-depth-limit.sql)') > 0) then
    raise exception 'PRECONDITION: 1929 first (Risk and Depth in the bodies this file splices)'; end if;
  if not exists (select 1 from public.hr_ground_session_modes where hunt_id = 'great_drain' and mode_id = 'clan_boss') then raise exception 'PRECONDITION: 2782 first (his mode)'; end if;
  if not exists (select 1 from public.hr_danger_grounds where hunt_id = 'great_drain') then raise exception 'PRECONDITION: 2783 first (his Danger row)'; end if;
  if not exists (select 1 from public.hr_hunt_grounds where hunt_id = 'great_drain') then raise exception 'PRECONDITION: 2781 first (his room)'; end if;
  if to_regclass('public.hr_world_boss_hunts') is null or to_regprocedure('public.hr_clan_notice(uuid,text,text)') is null
     or to_regclass('public.hr_cache_traits') is null or to_regclass('public.hr_signature_drops') is null then
    raise exception 'PRECONDITION: 1438 (ground caches), 1572 (clan lines) and 1796 (home_at) first'; end if;
end $mig$;

-- ── §1 THE TABLES ────────────────────────────────────────────────────────────
-- THE RULE, one row, and his attacks: src/data/clan-boss.js, foe-attacks.js, danger.js EVENT_GROUNDS, held equal by tests/clan-boss-db.mjs.
create table if not exists public.hr_clan_boss_rule (
  id               boolean primary key default true check (id),
  switch_id        text not null,
  hunt_id          text not null,
  mode_id          text not null,
  monster_id       text not null,
  of_monster       text not null,
  min_level        int not null check (min_level between 1 and 1000),
  hours            int not null check (hours between 1 and 168),
  join_close_hours int not null check (join_close_hours >= 0 and join_close_hours < hours),
  hour_points      int not null check (hour_points between 1 and 1000000),
  fall_points      int not null check (fall_points between 1 and 10000),
  hours_each       int not null check (hours_each >= 1),
  weigh_minutes    int not null check (weigh_minutes >= 1),
  party_full       int not null check (party_full >= 1),
  cap_hours        int not null check (cap_hours >= 1),
  reward_hours     int not null check (reward_hours >= 1),
  claim_falls      int not null check (claim_falls >= 1),
  spoils_of        int not null check (spoils_of >= 1),
  spoils_per       int not null check (spoils_per >= 1),
  hero_first       int not null check (hero_first >= 1),
  hero_next        int not null check (hero_next >= 0 and hero_next <= hero_first),
  claim_hours      int not null check (claim_hours >= 1),
  roll_max         int not null check (roll_max >= 1),
  luck_each        int not null check (luck_each >= 0),
  signature_one_in int not null check (signature_one_in >= 1),
  ref_step         int not null check (ref_step >= 0),
  ref_level        int not null check (ref_level >= 1),
  level_steps      int not null check (level_steps >= 0)
);
create table if not exists public.hr_clan_boss_attacks (
  attack_id  text primary key,
  ord        int  not null unique,
  counter    text not null,
  risk       text not null,
  break_each int  not null check (break_each >= 1),
  every_ms   int  not null check (every_ms >= 1000)
);
create table if not exists public.hr_clan_boss_fights (
  id         uuid primary key default gen_random_uuid(),
  clan_id    uuid references public.clans (id) on delete set null,   -- null: the clan is gone. Its fight stays, or a clan left and founded again would fight twice a week
  week       timestamptz not null,
  starts     timestamptz not null default now(),
  ends       timestamptz not null check (ends > starts),
  size       bigint not null default 0 check (size >= 0),
  dealt      bigint not null default 0 check (dealt >= 0),
  counts     jsonb  not null default '{}',   -- { attack: times countered by the whole clan }
  broken     jsonb  not null default '[]',   -- [{ id, by, at }]
  board      jsonb  not null default '[]',   -- the tick's own read of the fighters, for the page
  told       boolean not null default false, -- the reminder before joining closes
  fell_at    timestamptz,
  claims_end timestamptz,                    -- set as the Spoils are laid; null between the fall and then: his room is open, nothing can be claimed
  closed_at  timestamptz,
  unique (clan_id, week)
);
create unique index if not exists hr_clan_boss_fights_open on public.hr_clan_boss_fights (clan_id) where closed_at is null;
create table if not exists public.hr_clan_boss_fighters (
  fight_id  uuid not null references public.hr_clan_boss_fights (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  week      timestamptz not null,
  slot      int not null,
  level     int not null check (level >= 1),
  heroes    int not null check (heroes >= 1),        -- the most it has brought
  weight    int not null default 0 check (weight >= 0),  -- thousandths of a hero: what it adds to his Health, built up over its first hour
  milli     bigint not null default 0 check (milli >= 0),
  late_milli bigint not null default 0 check (late_milli >= 0),   -- the same after he fell: it lowers no bar, it pays for the pieces of who came late
  fight_ms  bigint not null default 0 check (fight_ms >= 0),
  counted_to timestamptz,                            -- the last moment that is in fight_ms
  falls     int not null default 0 check (falls >= 0),   -- his falls by its own party, before the clan's and after it
  countered jsonb not null default '{}',
  caches    int not null default 0 check (caches >= 0),
  may_claim boolean not null default false,  -- set as the Spoils are laid: reward_hours fought and claim_falls
  joined_at timestamptz not null default now(),
  last_at   timestamptz not null default now(),
  primary key (fight_id, user_id),
  unique (user_id, week)
);
create table if not exists public.hr_clan_boss_spoils (
  fight_id     uuid not null references public.hr_clan_boss_fights (id) on delete cascade,
  n            int  not null check (n >= 1),
  hunt_id      text not null,              -- the ground it is drawn from
  rarity       text not null check (rarity in ('rare', 'very_rare', 'signature')),
  traits       jsonb not null default '[]',
  signature_id text,
  base         text not null,
  slot         text not null,
  item_level   int  not null,
  winner       uuid references auth.users (id) on delete set null,
  winner_name  text,
  won_roll     int,
  primary key (fight_id, n),
  check (jsonb_array_length(traits) = case rarity when 'rare' then 1 when 'very_rare' then 2 else 0 end and (rarity = 'signature') = (signature_id is not null))
);
create table if not exists public.hr_clan_boss_claims (
  fight_id uuid not null,
  user_id  uuid not null references auth.users (id) on delete cascade,
  n        int,                              -- null: it withdrew, and passes on the Spoils
  auto     boolean not null default false,
  roll     int,
  bonus    int,
  at       timestamptz not null default now(),
  primary key (fight_id, user_id),
  foreign key (fight_id, n) references public.hr_clan_boss_spoils (fight_id, n) on delete cascade
);
create table if not exists public.hr_clan_boss_luck (
  user_id uuid primary key references auth.users (id) on delete cascade,
  bonus   int not null default 0 check (bonus >= 0)
);
do $mig$
declare v_t text;
begin
  foreach v_t in array array['hr_clan_boss_rule', 'hr_clan_boss_attacks', 'hr_clan_boss_fights', 'hr_clan_boss_fighters', 'hr_clan_boss_spoils', 'hr_clan_boss_claims', 'hr_clan_boss_luck'] loop
    execute format('alter table public.%I enable row level security', v_t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', v_t);
  end loop;
end $mig$;
comment on table public.hr_clan_boss_rule is '2785-clan-boss.sql: the clan boss''s numbers (src/data/clan-boss.js, danger.js EVENT_GROUNDS). One row. Names no player.';
comment on table public.hr_clan_boss_attacks is '2785-clan-boss.sql: his attacks, each one''s Counter and how often a full party''s share must counter it to Break it (src/data/clan-boss.js, foe-attacks.js). Names no player.';
comment on table public.hr_clan_boss_fights is '2785-clan-boss.sql: one clan''s fight of one week: his Health, what is Broken, when he fell and when the claims end. It outlives the clan, for its members'' one fight a week and their Spoils.';
comment on table public.hr_clan_boss_fighters is '2785-clan-boss.sql: what one account put in to one fight (thousandths of a point), its time, its countered attacks and the caches it took.';
comment on table public.hr_clan_boss_spoils is '2785-clan-boss.sql: the pieces a fall left, and who won each.';
comment on table public.hr_clan_boss_claims is '2785-clan-boss.sql: the one piece an account claimed of a fight, and its roll.';
comment on table public.hr_clan_boss_luck is '2785-clan-boss.sql: what an account adds to its next roll, 20 for each one lost since it last won.';

insert into public.hr_clan_boss_rule (id, switch_id, hunt_id, mode_id, monster_id, of_monster, min_level, hours, join_close_hours, hour_points, fall_points, hours_each, weigh_minutes, party_full,
    cap_hours, reward_hours, claim_falls, spoils_of, spoils_per, hero_first, hero_next, claim_hours, roll_max, luck_each, signature_one_in, ref_step, ref_level, level_steps) values
  (true, 'clan_boss', 'great_drain', 'clan_boss', 'rat_king_clan', 'rat_king', 10, 72, 24, 1050, 22, 3, 60, 4, 8, 2, 6, 2, 3, 2, 1, 24, 100, 20, 4, 160, 41, 1)
  on conflict (id) do update set switch_id = excluded.switch_id, hunt_id = excluded.hunt_id, mode_id = excluded.mode_id, monster_id = excluded.monster_id,
    of_monster = excluded.of_monster, min_level = excluded.min_level, hours = excluded.hours, join_close_hours = excluded.join_close_hours,
    hour_points = excluded.hour_points, fall_points = excluded.fall_points, hours_each = excluded.hours_each, weigh_minutes = excluded.weigh_minutes, claim_falls = excluded.claim_falls, party_full = excluded.party_full,
    cap_hours = excluded.cap_hours, reward_hours = excluded.reward_hours, spoils_of = excluded.spoils_of, spoils_per = excluded.spoils_per, hero_first = excluded.hero_first, hero_next = excluded.hero_next,
    claim_hours = excluded.claim_hours, roll_max = excluded.roll_max, luck_each = excluded.luck_each, signature_one_in = excluded.signature_one_in,
    ref_step = excluded.ref_step, ref_level = excluded.ref_level, level_steps = excluded.level_steps;
delete from public.hr_clan_boss_attacks;
insert into public.hr_clan_boss_attacks (attack_id, ord, counter, risk, break_each, every_ms) values
  ('drain_ambush', 1, 'hunters_mark', 'careful', 150, 25000), ('sewer_fever', 2, 'clear_spring', 'steady', 150, 25000), ('crushing_lash', 3, 'stand_fast', 'bold', 250, 14000);
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('clan_boss', 'off', '2785-clan-boss.sql: who the Clan Boss (the Rat King in the Great Drain, src/data/clan-boss.js) is open to. Off until the owner has played it.')
  on conflict (switch_id) do nothing;

/* What an account's deletion and its data export do with them (1322-account-privacy.sql). */
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_clan_boss_fighters', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_clan_boss_claims', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_clan_boss_luck', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_clan_boss_spoils', 'winner', 'clear', 'own', '{winner_name}', '{}', 'The piece they won. The clan''s row stays without the id or the name.'),
  ('hr_clan_boss_fights', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_boss_fights', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_boss_fighters', 'fight_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_boss_claims', 'fight_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_clan_boss_spoils', 'fight_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE HELPERS (internal) ────────────────────────────────────────────────
/* The step a party whose highest Level is p_level is measured from, and one fall's worth at p_step (tools/balance-program/world-boss-points.mjs). */
create or replace function public.hr_clan_boss_called(p_level int)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select r.ref_step + r.level_steps * (greatest(1, coalesce(p_level, 1)) - r.ref_level) from public.hr_clan_boss_rule r where r.id
$fn$;
create or replace function public.hr_clan_boss_points(p_step int, p_level int)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select greatest(1, round(r.fall_points * power(1 + d.pay_step_xp_ppm / 1000000.0, least(d.gap_max, p_step - public.hr_clan_boss_called(p_level)))))::int
    from public.hr_clan_boss_rule r cross join public.hr_danger_rules d where r.id and d.id
$fn$;
/* A whole number from 1 to p_max, off the server's strong generator. */
create or replace function public.hr_clan_boss_die(p_max int)
returns int language sql volatile set search_path = public, pg_catalog as $fn$
  select 1 + (('x' || substr(md5(gen_random_uuid()::text || gen_random_uuid()::text), 1, 8))::bit(32)::bigint % greatest(1, p_max))::int
$fn$;
/* The sealed cache of the highest ground open to a hero of p_level. */
create or replace function public.hr_clan_boss_cache(p_level int)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  select g.item_id from public.hr_cache_grounds g join public.hr_hunts h on h.hunt_id = g.hunt_id
   where h.band_min <= greatest(p_level, 1) order by h.band_min desc, g.item_id limit 1
$fn$;
/* What the clan of p_user's hunt has Broken: hr_hunt_instance_read hands it to the engine; null for none. */
create or replace function public.hr_clan_boss_broken(p_user uuid)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_agg(e.value->'id' order by e.value->>'id') from (
    select f.broken from public.hr_clan_boss_fighters x join public.hr_clan_boss_fights f on f.id = x.fight_id where x.user_id = p_user order by x.week desc limit 1) q
   cross join lateral jsonb_array_elements(q.broken) e
$fn$;

/* A line in the clan's chat; none once the clan is gone. */
create or replace function public.hr_clan_boss_say(p_clan uuid, p_from text, p_body text)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  if p_clan is not null then perform public.hr_clan_notice(p_clan, p_from, p_body); end if;
end $fn$;

/* One hunt or one fight the tick could not finish: an operator's alert, once a day for each, and the rest goes on. */
create or replace function public.hr_clan_boss_alert(p_what text, p_id uuid, p_state text, p_why text)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
    values ('cron', 'clan-boss:' || p_what || ':' || p_id || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD'), 'critical', 'the Clan Boss tick could not finish a ' || p_what,
            jsonb_build_object('id', p_id, 'sqlstate', p_state, 'why', left(p_why, 300))) on conflict (ref) do nothing;
end $fn$;

/* The sealed caches a time and a number of falls have earned: reward_hours and claim_falls for each. */
create or replace function public.hr_clan_boss_caches(p_ms bigint, p_falls int)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select least(p_ms / (r.reward_hours * 3600000::bigint), p_falls / r.claim_falls)::int from public.hr_clan_boss_rule r where r.id
$fn$;

/* ONE SETTLE'S CREDIT, called by hr_hunt_apply_instance for his room only, after every member landed. A party's falls and countered attacks are on each of
   its heroes' reports alike, so the account takes its heroes' most, never their sum. Past the end or the eighth hour nothing counts; past the fall, the time and the member's own falls, and its points apart (late_milli). */
create or replace function public.hr_clan_boss_credit(p_world text, p_start_step int, p_from timestamptz, p_to timestamptz, p_members jsonb)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_boss_rule%rowtype; x record; v_m record; v_step int; v_ms bigint; v_left bigint; v_to timestamptz; v_max bigint; v_counts jsonb;
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  select * into r from public.hr_clan_boss_rule q where q.id;
  v_step := coalesce((public.hr_danger_world(p_world)->>'step')::int, p_start_step);
  if v_step is null then return; end if;
  v_ms := floor(extract(epoch from (p_to - p_from)) * 1000)::bigint;
  -- one fall a respawn: the room holds one boss
  select v_ms / g.respawn_ms + 2 into v_max from public.hr_hunt_grounds g where g.hunt_id = r.hunt_id;
  for v_m in select (e.value->>'user')::uuid as u, max(public.hr_level_of((e.value->>'user')::uuid, (e.value->>'slot')::int)) as lv, max(k.n)::bigint as falls, count(*)::int as n
               from jsonb_array_elements(p_members) e
              cross join lateral (select case when jsonb_typeof(e.value->'delta'->'journal'->'meta'->'kills') = 'number'
                                              then (e.value->'delta'->'journal'->'meta'->>'kills')::numeric else 0 end as n) k
              group by 1 order by 1 loop
    if v_m.falls > v_max then
      perform public.hr_reject('kills_over', jsonb_build_object('why', 'clan_boss', 'kills', v_m.falls, 'max', v_max)); end if;
    select h.fight_id, h.fight_ms, h.countered, h.counted_to, f.ends, f.fell_at into x
      from public.hr_clan_boss_fighters h join public.hr_clan_boss_fights f on f.id = h.fight_id where h.user_id = v_m.u order by h.week desc limit 1;
    continue when not found or p_from >= x.ends;
    v_to := least(p_to, x.ends);
    v_left := least(floor(extract(epoch from (v_to - greatest(p_from, coalesce(x.counted_to, p_from)))) * 1000)::bigint, r.cap_hours * 3600000::bigint - x.fight_ms);
    continue when v_left <= 0;
    if x.fell_at is not null then
      update public.hr_clan_boss_fighters h set fight_ms = h.fight_ms + v_left, counted_to = v_to, falls = h.falls + (v_m.falls * v_left / v_ms)::int, last_at = now(),
             late_milli = h.late_milli + public.hr_clan_boss_points(v_step, v_m.lv)::bigint * 1000 * v_m.falls * v_left / v_ms where h.fight_id = x.fight_id and h.user_id = v_m.u;
      continue;
    end if;
    select coalesce(jsonb_object_agg(a.attack_id, coalesce((x.countered->>a.attack_id)::bigint, 0) + least(c.n, v_ms / a.every_ms + 2)), '{}'::jsonb) into v_counts
      from public.hr_clan_boss_attacks a
     cross join lateral (select coalesce(max(case when jsonb_typeof(e.value->'analyzer'->'report'->'countered'->a.attack_id) = 'number'
                                                  then (e.value->'analyzer'->'report'->'countered'->>a.attack_id)::numeric end), 0)::bigint as n
                           from jsonb_array_elements(p_members) e where (e.value->>'user')::uuid = v_m.u) c;
    update public.hr_clan_boss_fighters h
       set milli = h.milli + public.hr_clan_boss_points(v_step, v_m.lv)::bigint * 1000 * v_m.falls * v_left / v_ms,
           fight_ms = h.fight_ms + v_left, counted_to = v_to, falls = h.falls + (v_m.falls * v_left / v_ms)::int, countered = v_counts, last_at = now(),
           weight = greatest(h.weight, least(v_m.n * 1000, h.weight + v_m.n * 1000 * (x.fight_ms + v_left) / (r.weigh_minutes * 60000) - v_m.n * 1000 * x.fight_ms / (r.weigh_minutes * 60000)))::int
     where h.fight_id = x.fight_id and h.user_id = v_m.u;
  end loop;
end $fn$;

/* THE SPOILS A FALL LEAVES, laid as the room closes: spoils_of pieces for every spoils_per full parties among the claimers. A member's first hero counts hero_first,
   each further one hero_next. A hero counts for the Health it put in before he fell (weight); one brought later, or by who came later, counts once the clan's points past
   his Health, after the fall too, reach the Health it would have added, first heroes first: a late hero costs what an early one does, and one more never takes a
   piece away. Each piece is drawn for one of the claimers in turn, in a random order: a Very Rare of the highest ground open to its Level (its first Trait and base off that
   ground's cache rows, its second any Trait of the slot that hr_piece_rules lets stand beside it; a weapon or a shield keeps one), or, one in signature_one_in, a
   Signature of a ground open to it. */
create or replace function public.hr_clan_boss_lay(p_fight uuid, p_size bigint)
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_boss_rule%rowtype; v_lv int[]; v_n int; v_i int; v_c record; v_s public.hr_signature_drops%rowtype; v_two text; v_rank int; v_paid bigint; v_in record;
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  select * into r from public.hr_clan_boss_rule q where q.id;
  -- thousandths of a hero: what the points past his Health pay for, and what the claimers brought, first heroes apart
  select greatest(0, coalesce(sum(q.milli + q.late_milli), 0)::bigint / 1000 - p_size) * 1000 * r.party_full / (r.hours_each * r.hour_points) into v_paid from public.hr_clan_boss_fighters q where q.fight_id = p_fight;
  select coalesce(sum(least(q.weight, 1000)), 0)::bigint as one, coalesce(sum(greatest(q.weight - 1000, 0)), 0)::bigint as more,
         coalesce(sum(greatest(0, 1000 - q.weight)), 0)::bigint as late_one, coalesce(sum(greatest(0, q.heroes * 1000 - greatest(q.weight, 1000))), 0)::bigint as late_more
    into v_in from public.hr_clan_boss_fighters q where q.fight_id = p_fight and q.may_claim;
  v_n := ((v_in.one + least(v_in.late_one, v_paid)) * r.hero_first + (v_in.more + least(v_in.late_more, greatest(0, v_paid - v_in.late_one))) * r.hero_next)
         * r.spoils_of / (r.spoils_per * 1000 * (r.hero_first + r.hero_next * (r.party_full - 1)));
  select array_agg(q.level order by gen_random_uuid()) into v_lv from public.hr_clan_boss_fighters q where q.fight_id = p_fight and q.may_claim and (q.weight > 0 or v_paid > 0);
  for v_i in 1..v_n loop
    v_s := null;
    if public.hr_clan_boss_die(r.signature_one_in) = 1 then
      select d.* into v_s from public.hr_signature_drops d join public.hr_hunts h on h.hunt_id = d.hunt_id
       where not d.hall and h.band_min <= v_lv[v_i] and not exists (select 1 from public.hr_clan_boss_spoils s where s.fight_id = p_fight and s.signature_id = d.signature_id)
       order by d.item_level desc, gen_random_uuid() limit 1;
    end if;
    if v_s.signature_id is not null then
      insert into public.hr_clan_boss_spoils (fight_id, n, hunt_id, rarity, signature_id, base, slot, item_level) values (p_fight, v_i, v_s.hunt_id, 'signature', v_s.signature_id, v_s.base, v_s.slot, v_s.item_level);
    else
      select t.trait_id, t.base, t.slot, t.item_level, g.hunt_id, k.key into v_c from public.hr_cache_traits t join public.hr_cache_grounds g on g.item_id = t.cache
        join public.hr_piece_traits k on k.trait_id = t.trait_id where t.cache = public.hr_clan_boss_cache(v_lv[v_i])
       order by exists (select 1 from public.hr_clan_boss_spoils s where s.fight_id = p_fight and s.base = t.base), gen_random_uuid() limit 1;
      select t.trait_id into v_two from public.hr_piece_traits t join public.hr_piece_grounds g on g.hunt_id = t.source cross join public.hr_piece_rules q
       where q.id and v_c.slot not in ('weapon', 'shield') and t.slot = v_c.slot and t.trait_id <> v_c.trait_id and t.key <> v_c.key
         and least(t.trait_id, v_c.trait_id) || '+' || greatest(t.trait_id, v_c.trait_id) <> all (q.very_rare_banned) order by gen_random_uuid() limit 1;
      v_rank := greatest(1, coalesce(public.hr_piece_top_rank(v_c.hunt_id, 1), 1));
      insert into public.hr_clan_boss_spoils (fight_id, n, hunt_id, rarity, traits, base, slot, item_level)
        values (p_fight, v_i, v_c.hunt_id, case when v_two is null then 'rare' else 'very_rare' end,
                jsonb_build_array(jsonb_build_object('id', v_c.trait_id, 'rank', v_rank)) || case when v_two is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('id', v_two, 'rank', v_rank)) end,
                v_c.base, v_c.slot, v_c.item_level);
    end if;
  end loop;
  return v_n;
end $fn$;

/* The piece of a fight's Spoils that lifts one of p_user's heroes most over what it wears in that slot; null for none. Weapons and shields are left to
   the player: a hero's weapon is its role. */
create or replace function public.hr_clan_boss_fit(p_fight uuid, p_user uuid)
returns int language sql stable set search_path = public, pg_catalog as $fn$
  select s.n from public.hr_clan_boss_spoils s
    join public.hr_item_slots i on i.item_id = s.base and i.equip_slot not in ('weapon', 'shield')
    join public.player_state p on p.user_id = p_user and public.hr_item_requirement_unmet(p_user, p.slot, s.base) is null
    left join public.player_equipment e on e.user_id = p_user and e.slot = p.slot and e.equip_slot = i.equip_slot
    left join public.hr_item_levels l on l.item_id = e.item_id
   where s.fight_id = p_fight and s.item_level > coalesce(l.item_level, -1)
   order by s.item_level - coalesce(l.item_level, -1) desc, s.n limit 1
$fn$;

/* THE CLAIMS, RESOLVED: who claimed nothing is entered for its best upgrade; each piece goes to its highest roll; a piece nobody claimed to a random member
   who won none. A roll lost adds luck_each to the account's next, a piece won takes it back to 0. */
create or replace function public.hr_clan_boss_resolve(p_fight uuid)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_boss_rule%rowtype; f public.hr_clan_boss_fights%rowtype; s record; h record; v_w uuid; v_roll int; v_id uuid; v_name text;
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  select * into r from public.hr_clan_boss_rule q where q.id;
  select * into f from public.hr_clan_boss_fights q where q.id = p_fight;
  insert into public.hr_clan_boss_claims (fight_id, user_id, n, auto)
    select p_fight, q.user_id, q.n, true from (select x.user_id, public.hr_clan_boss_fit(p_fight, x.user_id) as n from public.hr_clan_boss_fighters x
      where x.fight_id = p_fight and x.may_claim
        and not exists (select 1 from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.user_id = x.user_id)) q where q.n is not null;
  update public.hr_clan_boss_claims c set roll = public.hr_clan_boss_die(r.roll_max),
         bonus = coalesce((select l.bonus from public.hr_clan_boss_luck l where l.user_id = c.user_id), 0) where c.fight_id = p_fight and c.n is not null and c.roll is null;
  for s in select q.* from public.hr_clan_boss_spoils q where q.fight_id = p_fight and q.winner_name is null
            order by (select count(*) = 0 from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.n = q.n), q.n loop
    select c.user_id, c.roll + c.bonus into v_w, v_roll from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.n = s.n
     order by c.roll + c.bonus desc, c.roll desc, c.at, c.user_id limit 1;
    if v_w is null then
      select x.user_id into v_w from public.hr_clan_boss_fighters x where x.fight_id = p_fight and x.may_claim
         and not exists (select 1 from public.hr_clan_boss_spoils o where o.fight_id = p_fight and o.winner = x.user_id)
         and not exists (select 1 from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.user_id = x.user_id and c.n is null) order by gen_random_uuid() limit 1;
    end if;
    continue when v_w is null;
    select x.slot into h from public.hr_clan_boss_fighters x where x.fight_id = p_fight and x.user_id = v_w;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_w, h.slot, s.base, s.slot, s.item_level, s.rarity, s.traits, s.signature_id, s.hunt_id, 0, 1, p_fight, s.n, floor(extract(epoch from now()) * 1000)::bigint)
      returning id into v_id;
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
      values (v_w, h.slot, 'trait', 'clan_boss_spoils', s.base, jsonb_strip_nulls(jsonb_build_object('reason', 'clan_boss_spoils', 'piece', v_id, 'fight', p_fight, 'n', s.n,
              'rarity', s.rarity, 'traits', s.traits, 'signature', s.signature_id, 'roll', v_roll)));
    v_name := public.hr_social_name(v_w);
    update public.hr_clan_boss_spoils q set winner = v_w, winner_name = v_name, won_roll = v_roll where q.fight_id = p_fight and q.n = s.n;
    perform public.hr_clan_boss_say(f.clan_id, v_name, 'won ' || coalesce((select i.name from public.hr_items i where i.item_id = s.base), 'a piece') || ' from the Rat King'
      || case when v_roll is null then '.' else ' with a roll of ' || v_roll || '.' end);
  end loop;
  -- the luck: every fighter who rolled and won nothing, and every winner
  insert into public.hr_clan_boss_luck as l (user_id, bonus)
    select c.user_id, r.luck_each from public.hr_clan_boss_claims c where c.fight_id = p_fight and c.n is not null
       and not exists (select 1 from public.hr_clan_boss_spoils o where o.fight_id = p_fight and o.winner = c.user_id) order by c.user_id
    on conflict (user_id) do update set bonus = l.bonus + excluded.bonus;
  update public.hr_clan_boss_luck l set bonus = 0 where l.user_id in (select o.winner from public.hr_clan_boss_spoils o where o.fight_id = p_fight);
end $fn$;

/* THE MINUTE'S TICK. */
create or replace function public.hr_clan_boss_tick()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  r public.hr_clan_boss_rule%rowtype; f public.hr_clan_boss_fights%rowtype; s record; a record; v_home int := 0; v_done int := 0; v_sum bigint; v_weight bigint; v_n int;
  v_counts jsonb; v_board jsonb; v_by text; v_left int; v_shut boolean;
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  -- nothing to do is no fight open AND nobody in his room: a fight that closed as it fell short of a piece still has its hunts to send home
  if not exists (select 1 from public.hr_clan_boss_fights q where q.closed_at is null)
     and not exists (select 1 from public.hunt_sessions h where h.hunt_id = (select q.hunt_id from public.hr_clan_boss_rule q where q.id) and h.ended_at is null and h.leave_at is null and h.change_at is null) then
    return jsonb_build_object('ok', true); end if;
  if not pg_try_advisory_xact_lock(hashtext('hr_clan_boss_tick')) then return jsonb_build_object('ok', false, 'busy', true); end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  -- (1) HOME: a hunt in his room whose account has no fight now (the 72 hours are over, its hours are used, it left the clan, the switch closed)
  for s in select h.user_id, h.slot, h.id from public.hunt_sessions h
            where h.hunt_id = r.hunt_id and h.ended_at is null and h.leave_at is null and h.change_at is null
              and (not public.hr_feature_on(r.switch_id, h.user_id)
                or not exists (select 1 from public.hr_clan_boss_fighters x join public.hr_clan_boss_fights q on q.id = x.fight_id
                                 join public.clan_members m on m.clan_id = q.clan_id and m.user_id = x.user_id
                                where x.user_id = h.user_id and q.closed_at is null and q.ends > now() and x.fight_ms < r.cap_hours * 3600000::bigint))
            order by h.user_id, h.slot limit 500 loop
    begin
      perform public.hr_hunt_leave_pending(s.user_id, s.slot);
      insert into public.hr_world_boss_hunts as x (user_id, session_id, home_at) values (s.user_id, s.id, now())
        on conflict (user_id, session_id) do update set home_at = coalesce(x.home_at, excluded.home_at), last_at = now();
      v_home := v_home + 1;
    exception when others then perform public.hr_clan_boss_alert('hunt', s.id, sqlstate, sqlerrm); end;
  end loop;
  -- the names on a fight nobody is shown any more (the section's 14 days) go, so a deleted account's name does not stay on it
  update public.hr_clan_boss_fights q set board = '[]'::jsonb, broken = '[]'::jsonb where q.closed_at < now() - interval '14 days' and (q.board <> '[]'::jsonb or q.broken <> '[]'::jsonb);
  -- (2) THE FIGHTS
  for f in select q.* from public.hr_clan_boss_fights q where q.closed_at is null order by q.id for update loop
   begin   -- one fight's error is its own
    if f.claims_end is not null then
      if f.claims_end <= now() then
        perform public.hr_clan_boss_resolve(f.id);
        update public.hr_clan_boss_fights q set closed_at = now() where q.id = f.id;
        v_done := v_done + 1;
      end if;
      continue;
    end if;
    select coalesce(sum(x.milli), 0) / 1000, greatest(coalesce(sum(x.weight), 0), coalesce(max(x.heroes) filter (where x.fight_ms > 0), 0) * 1000) into v_sum, v_weight from public.hr_clan_boss_fighters x where x.fight_id = f.id;
    -- his Health follows the heroes really fighting him, never under the largest party's, until he falls
    if f.fell_at is null then f.size := v_weight * r.hours_each * r.hour_points / (1000 * r.party_full); end if;
    select coalesce(jsonb_object_agg(k.attack_id, k.n), '{}'::jsonb) into v_counts from (
      select q.attack_id, coalesce(sum((x.countered->>q.attack_id)::bigint), 0) as n from public.hr_clan_boss_attacks q
        left join public.hr_clan_boss_fighters x on x.fight_id = f.id group by 1) k;
    for a in select q.* from public.hr_clan_boss_attacks q order by q.ord loop
      continue when f.fell_at is not null or v_weight = 0 or (v_counts->>a.attack_id)::bigint < ceil(a.break_each::numeric * v_weight / (1000 * r.party_full))
        or f.broken @> jsonb_build_array(jsonb_build_object('id', a.attack_id));
      select public.hr_social_name(x.user_id) into v_by from public.hr_clan_boss_fighters x where x.fight_id = f.id
       order by coalesce((x.countered->>a.attack_id)::bigint, 0) desc, x.user_id limit 1;
      f.broken := f.broken || jsonb_build_array(jsonb_build_object('id', a.attack_id, 'by', v_by, 'at', now()));
      perform public.hr_clan_boss_say(f.clan_id, v_by, 'broke the Rat King''s ' || case a.attack_id when 'drain_ambush' then 'Drain Ambush' when 'sewer_fever' then 'Sewer Fever' else 'Tail Lash' end
        || '. He cannot use it against the clan again this week.');
    end loop;
    select coalesce(jsonb_agg(jsonb_build_object('u', x.user_id, 'name', public.hr_social_name(x.user_id), 'level', x.level, 'heroes', x.heroes, 'ms', x.fight_ms,
             'points', x.milli / 1000) order by x.milli desc, x.joined_at), '[]'::jsonb) into v_board from public.hr_clan_boss_fighters x where x.fight_id = f.id;
    if f.fell_at is null and f.size > 0 and v_sum >= f.size then
      f.fell_at := least(now(), f.ends);
      v_n := ceil(extract(epoch from (f.ends - f.fell_at)) / 3600)::int;
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', 'fell in the Great Drain. The Spoils are shared out in ' || greatest(v_n, 1) || case when v_n > 1 then ' hours.' else ' hour.' end
        || ' Members who fight for ' || r.reward_hours || ' hours by then can claim a piece.');
    end if;
    v_left := case when f.size = 0 then 100 else ceil(100.0 * (f.size - v_sum) / f.size) end;
    -- a hunt's last settle lands after the end: a quarter of an hour, or up to an hour while a fighter's hunt is still open in his room
    v_shut := f.ends < now() - interval '60 minutes' or (f.ends < now() - interval '15 minutes' and not exists (select 1 from public.hunt_sessions h
      join public.hr_clan_boss_fighters x on x.user_id = h.user_id where x.fight_id = f.id and h.hunt_id = r.hunt_id and h.ended_at is null));
    if v_shut and f.fell_at is not null then
      update public.hr_clan_boss_fighters x set may_claim = true where x.fight_id = f.id and x.fight_ms >= r.reward_hours * 3600000::bigint and x.falls >= r.claim_falls;
      v_n := public.hr_clan_boss_lay(f.id, f.size);
      if v_n > 0 then f.claims_end := now() + make_interval(hours => r.claim_hours); else f.closed_at := now(); end if;
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', case when v_n = 0 then 'left no pieces in the Great Drain.' when v_n = 1 then 'left 1 piece in the Great Drain. Claims are open for ' || r.claim_hours || ' hours.'
        else 'left ' || v_n || ' pieces in the Great Drain. Claims are open for ' || r.claim_hours || ' hours.' end);
      v_done := v_done + 1;
    elsif v_shut then
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', 'left the Great Drain with ' || v_left || '% Health.');
      f.closed_at := now(); v_done := v_done + 1;
    elsif not f.told and f.fell_at is null and f.ends - make_interval(hours => r.join_close_hours + 12) <= now() then
      perform public.hr_clan_boss_say(f.clan_id, 'Rat King', 'has ' || v_left || '% Health. Members who have not fought can join for 12 more hours.');
      f.told := true;
    end if;
    update public.hr_clan_boss_fights q set size = f.size, dealt = v_sum, counts = v_counts, broken = f.broken, board = v_board, told = f.told, fell_at = f.fell_at, claims_end = f.claims_end, closed_at = f.closed_at
     where q.id = f.id and (q.size, q.dealt, q.counts, q.broken, q.board, q.told, q.fell_at, q.claims_end, q.closed_at) is distinct from (f.size, v_sum, v_counts, f.broken, v_board, f.told, f.fell_at, f.claims_end, f.closed_at);
   exception when others then perform public.hr_clan_boss_alert('fight', f.id, sqlstate, sqlerrm); end;
  end loop;
  return jsonb_build_object('ok', true, 'home', v_home, 'done', v_done);
end $fn$;

-- ── §3 THE BODIES OTHER FILES OWN, each spliced once at one exact line, over an exact image this file was written against (two for hr_danger_freeze:
-- before and after v0.3.46's 1995; hr_hunt_apply_instance and hr_hunt_instance_read as 2672-hearth-molds.sql left them) ──
do $mig$
declare v_r record; v_def text; v_n int;
begin
  for v_r in select * from (values
    -- (a) HIS ROOM HAS ONE DOOR
    ('public.hr_hunt_admit(uuid,integer,text)', '7de9040226d348c9d73914c30fb7328d',
     $o$  select training into v_training from public.hr_hunt_travel where hunt_id = p_hunt;$o$,
     $n$  -- CLAN-BOSS (2785-clan-boss.sql): the Great Drain has one door, hr_clan_boss_enter, which proves the clan, the fight and every hero's Level.
  if exists (select 1 from public.hr_clan_boss_rule r where r.hunt_id = p_hunt) then
    if current_setting('hr.clan_boss', true) is distinct from p_hunt then
      return jsonb_build_object('ok', false, 'error', 'clan_boss_only', 'hunt', p_hunt); end if;
    return null;
  end if;
  select training into v_training from public.hr_hunt_travel where hunt_id = p_hunt;$n$),
    -- (b) WHERE HE OPENS, as the world boss does
    ('public.hr_danger_freeze()', '368383f481ad488fdd4120ede2ce5eb9 9ee35286d2fdb3698843d82ce3152c56',
     $o$  -- DEPTH-LIMIT (1929-depth-limit.sql): frozen with the Risk,$o$,
     $n$  -- CLAN-BOSS (2785-clan-boss.sql): the same for his room.
  if v_i.session_mode = 'clan_boss' then
    v_start := greatest(v_start, coalesce(v_floor, 0), coalesce((select public.hr_clan_boss_called(max(public.hr_level_of(s.user_id, s.slot)))
                 from (select m.user_id, m.slot from public.hunt_party_members m where m.party_id = new.instance_id
                       union select new.user_id, new.slot) s), 0) - coalesce(v_margin, 0));
  end if;
  -- DEPTH-LIMIT (1929-depth-limit.sql): frozen with the Risk,$n$),
    -- (c) THE CREDIT, after every member landed, in the settle's own transaction
    ('public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)', '7415afeb4e142dd6f65053be18e36fb9',
     $o$    -- (4d) STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE SETTLE'S RESTOCK,$o$,
     $n$    -- CLAN-BOSS (2785-clan-boss.sql): his room's falls, hours and countered attacks go to the account's own row. Every other hunt: a comparison.
    if v_i.session_mode = 'clan_boss' then
      v_cur := null;
      perform public.hr_clan_boss_credit(v_i.world, v_i.danger, v_i.settled_to, v_to, p_members);
    end if;
    -- (4d) STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE SETTLE'S RESTOCK,$n$),
    -- (d) WHAT THE CLAN HAS BROKEN, for the engine and the live view
    ('public.hr_hunt_instance_read(uuid,integer)', 'c62c63d9c854992999355e7814bdcb7e',
     $o$      'tower_floor', public.hr_tower_floor_of(v_i.id),$o$,
     $n$      'tower_floor', public.hr_tower_floor_of(v_i.id),
      -- CLAN-BOSS (2785-clan-boss.sql): the attacks this clan has Broken, null on every other ground: the engine leaves them out.
      'broken_attacks', case when v_i.session_mode = 'clan_boss' then public.hr_clan_boss_broken(p_user) end,$n$)) t(fn, pre, was, now) loop
    v_def := replace(pg_get_functiondef(v_r.fn::regprocedure), chr(13), '');
    continue when strpos(v_def, 'CLAN-BOSS (2785-clan-boss.sql)') > 0;
    if md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g')) <> all (string_to_array(v_r.pre, ' ')) then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', v_r.fn, v_r.pre,
        md5(regexp_replace(v_def, '[[:space:]]+', ' ', 'g')); end if;
    v_n := (length(v_def) - length(replace(v_def, v_r.was, ''))) / length(v_r.was);
    if v_n <> 1 then raise exception 'SPLICE: % holds its anchor % times', v_r.fn, v_n; end if;
    execute replace(v_def, v_r.was, v_r.now);
  end loop;
end $mig$;

-- ── §4 THE FOUR VERBS AND THE SECTION ────────────────────────────────────────
/* WHAT EVERY VERB ASKS FIRST: who, which hero, the account's own key, the receipt, the gate, the switch. Null: go on. */
create or replace function public.hr_clan_boss_begin(p_verb text, p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_r jsonb;
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:clan_boss:' || v_uid::text, 0));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, p_verb);
  if v_r is not null then
    return case when coalesce(v_r->>'ok', 'false') = 'true' then public.hr_state_of(v_uid, p_slot) || v_r || jsonb_build_object('replayed', true)
                else public.hr_note_rejection(p_verb, p_slot, v_r) end; end if;
  if not public.hr_feature_on((select r.switch_id from public.hr_clan_boss_rule r where r.id), v_uid) then
    return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_closed')); end if;
  if not exists (select 1 from public.player_state s where s.user_id = v_uid and s.slot = p_slot) then
    return public.hr_note_rejection(p_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  return null;
end $fn$;
/* ...and what every one that worked leaves: its receipt, and the state it changed. */
create or replace function public.hr_clan_boss_done(p_verb text, p_slot int, p_idem uuid, p_out jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- CLAN-BOSS (2785-clan-boss.sql)
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at) values (auth.uid(), p_idem, p_slot, p_verb, p_out, now()) on conflict (user_id, intent_id) do nothing;
  return public.hr_state_of(auth.uid(), p_slot) || p_out;
end $fn$;

create or replace function public.hr_clan_boss_call(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'clan_boss_call'; v_uid uuid := auth.uid(); v_r jsonb; r public.hr_clan_boss_rule%rowtype; m public.clan_members%rowtype; v_id uuid; v_no text;
begin
  -- CLAN-BOSS (2785-clan-boss.sql §4): one fight a clan a week, by its leader or an officer.
  if auth.uid() is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_clan_boss_begin(c_verb, p_slot, p_idem);
  if v_r is not null then return v_r; end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  select * into m from public.clan_members q where q.user_id = v_uid;
  if m.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_clan')); end if;
  if m.role not in ('leader', 'officer') then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_rank')); end if;
  -- the unique rows decide between two officers who press at once
  insert into public.hr_clan_boss_fights (clan_id, week, ends) values (m.clan_id, public.hr_clan_week_start(now()), now() + make_interval(hours => r.hours))
    on conflict do nothing returning id into v_id;
  if v_id is null then
    v_no := case when exists (select 1 from public.hr_clan_boss_fights f where f.clan_id = m.clan_id and f.closed_at is null) then 'clan_boss_open' else 'clan_boss_called' end;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_no)); end if;
  perform public.hr_clan_notice(m.clan_id, public.hr_social_name(v_uid), 'called the Rat King to the Great Drain. He stays ' || r.hours || ' hours.');
  return public.hr_clan_boss_done(c_verb, p_slot, p_idem, jsonb_build_object('ok', true, 'fight', v_id));
end $fn$;

create or replace function public.hr_clan_boss_enter(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'clan_boss_enter';
  v_uid uuid := auth.uid(); r public.hr_clan_boss_rule%rowtype; m public.clan_members%rowtype; f public.hr_clan_boss_fights%rowtype; x public.hr_clan_boss_fighters%rowtype;
  v_r jsonb; v_no jsonb; v_party uuid; v_who text; v_lv int; v_n int;
begin
  -- CLAN-BOSS (2785-clan-boss.sql §4): THE DOOR. Contract and refusals: this file's header.
  if auth.uid() is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_clan_boss_begin(c_verb, p_slot, p_idem);
  if v_r is not null then return v_r; end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  select * into m from public.clan_members q where q.user_id = v_uid;
  if m.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_clan')); end if;
  select * into f from public.hr_clan_boss_fights q where q.clan_id = m.clan_id and q.closed_at is null and q.ends > now();
  if f.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_none')); end if;
  select * into x from public.hr_clan_boss_fighters q where q.user_id = v_uid and q.week = f.week;
  v_no := case
    when x.user_id is not null and x.fight_id <> f.id then jsonb_build_object('error', 'clan_boss_other_clan')
    when x.user_id is not null and x.fight_ms >= r.cap_hours * 3600000::bigint then jsonb_build_object('error', 'clan_boss_hours')
    when x.user_id is null and m.joined_at > f.starts then jsonb_build_object('error', 'clan_boss_new_member')
    when x.user_id is null and f.fell_at is null and now() > f.ends - make_interval(hours => r.join_close_hours) then jsonb_build_object('error', 'clan_boss_join_over') end;
  if v_no is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false) || v_no); end if;
  -- one hunt an account in his room: its time is one clock, and its Health the heroes of that party
  if exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.hunt_id = r.hunt_id and h.ended_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_one_hunt')); end if;
  v_party := public.hr_hunt_party_of(v_uid, p_slot);
  if v_party is not null then perform 1 from public.hunt_parties p where p.id = v_party for update; end if;
  if exists (select 1 from public.hunt_party_members q where q.party_id = v_party and q.user_id <> v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_own_party')); end if;
  -- EVERY SEAT OR NONE: anything refused past here takes every session the start opened back out.
  begin
    perform set_config('hr.clan_boss', r.hunt_id, true);
    if v_party is null then
      v_r := public.hr_hunt_enter_for(v_uid, p_slot, r.hunt_id, public.hr_hunt_saved_bag(v_uid, p_slot), public.hr_hunt_active_set(v_uid, p_slot),
                                      (select s.hours_limit from public.hunt_sessions s where s.user_id = v_uid and s.slot = p_slot order by s.entered_at desc, s.id limit 1));
      if coalesce(v_r->>'ok', 'false') = 'true' then v_r := jsonb_build_object('ok', true, 'entered', 1); end if;
    elsif exists (select 1 from public.hunt_party_members q join public.hunt_sessions h on h.user_id = q.user_id and h.slot = q.slot
                   where q.party_id = v_party and h.ended_at is null) then
      v_r := jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', r.hunt_id);
    else
      v_r := public.hr_hunt_party_start(p_slot, r.hunt_id, md5(c_verb || ':party:' || p_idem::text)::uuid);
    end if;
    perform set_config('hr.clan_boss', '', true);
    if coalesce(v_r->>'ok', 'false') <> 'true' then v_no := v_r; raise exception using errcode = 'HR879', message = 'clan_boss_refused'; end if;
    if jsonb_typeof(v_r->'left') = 'array' and jsonb_array_length(v_r->'left') > 0 then
      v_no := jsonb_build_object('ok', false, 'error', 'not_ready', 'seats', v_r->'left'); raise exception using errcode = 'HR879', message = 'clan_boss_refused'; end if;
    -- THE HEROES, read under the locks the start took: their Levels, and how many went in
    select count(*), max(public.hr_level_of(h.user_id, h.slot)) into v_n, v_lv from public.hunt_sessions h
     where h.user_id = v_uid and h.hunt_id = r.hunt_id and h.ended_at is null and h.leave_at is null and (h.slot = p_slot or h.instance_id = v_party);
    select public.hr_character_name(h.user_id, h.slot) into v_who from public.hunt_sessions h
     where h.user_id = v_uid and h.hunt_id = r.hunt_id and h.ended_at is null and (h.slot = p_slot or h.instance_id = v_party) and public.hr_level_of(h.user_id, h.slot) < r.min_level
     order by (h.slot = p_slot) desc, h.slot limit 1;
    if found then
      v_no := jsonb_build_object('ok', false, 'error', 'clan_boss_level', 'who', v_who, 'need', r.min_level); raise exception using errcode = 'HR879', message = 'clan_boss_refused'; end if;
    -- the fight's row last, so a room that closed meanwhile lets nobody in. His Health is the tick's, off the time this party really fights
    select * into f from public.hr_clan_boss_fights q where q.id = f.id for share;
    if f.closed_at is not null or f.ends <= now() then
      v_no := jsonb_build_object('ok', false, 'error', 'clan_boss_none'); raise exception using errcode = 'HR879', message = 'clan_boss_refused'; end if;
    insert into public.hr_clan_boss_fighters as h (fight_id, user_id, week, slot, level, heroes) values (f.id, v_uid, f.week, p_slot, v_lv, v_n)
      on conflict (fight_id, user_id) do update set slot = excluded.slot, level = greatest(h.level, excluded.level), heroes = greatest(h.heroes, excluded.heroes);
  exception when sqlstate 'HR879' then
    perform set_config('hr.clan_boss', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_no);
  end;
  return public.hr_clan_boss_done(c_verb, p_slot, p_idem, jsonb_build_object('ok', true, 'entered', v_n));
end $fn$;

create or replace function public.hr_clan_boss_claim(p_slot int, p_piece int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'clan_boss_claim'; v_uid uuid := auth.uid(); v_r jsonb; r public.hr_clan_boss_rule%rowtype; f public.hr_clan_boss_fights%rowtype; x public.hr_clan_boss_fighters%rowtype;
begin
  -- CLAN-BOSS (2785-clan-boss.sql §4): one piece an account, changed, or passed on, until the claims end.
  if auth.uid() is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_clan_boss_begin(c_verb, p_slot, p_idem);
  if v_r is not null then return v_r; end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  select * into x from public.hr_clan_boss_fighters q where q.user_id = v_uid order by q.week desc limit 1;
  select * into f from public.hr_clan_boss_fights q where q.id = x.fight_id for share;
  if f.id is null or f.fell_at is null or f.closed_at is not null or f.claims_end is null or f.claims_end <= now() then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_no_claims')); end if;
  if not x.may_claim then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_short', 'need', r.reward_hours, 'falls', r.claim_falls)); end if;
  if p_piece is null then
    insert into public.hr_clan_boss_claims (fight_id, user_id, n) values (f.id, v_uid, null) on conflict (fight_id, user_id) do update set n = null, at = now();   -- a pass
  else
    if not exists (select 1 from public.hr_clan_boss_spoils s where s.fight_id = f.id and s.n = p_piece) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'clan_boss_no_piece')); end if;
    insert into public.hr_clan_boss_claims (fight_id, user_id, n) values (f.id, v_uid, p_piece) on conflict (fight_id, user_id) do update set n = excluded.n, at = now();
  end if;
  return public.hr_clan_boss_done(c_verb, p_slot, p_idem, jsonb_build_object('ok', true, 'piece', p_piece));
end $fn$;

create or replace function public.hr_clan_boss_collect(p_slot int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_verb constant text := 'clan_boss_collect'; v_uid uuid := auth.uid(); v_r jsonb; r public.hr_clan_boss_rule%rowtype; x public.hr_clan_boss_fighters%rowtype; v_due int; v_item text;
begin
  -- CLAN-BOSS (2785-clan-boss.sql §4): the sealed caches the oldest fight still owes, into Storage, all or none.
  if auth.uid() is not null and not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_clan_boss_begin(c_verb, p_slot, p_idem);
  if v_r is not null then return v_r; end if;
  select * into r from public.hr_clan_boss_rule q where q.id;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  select * into x from public.hr_clan_boss_fighters q where q.user_id = v_uid and public.hr_clan_boss_caches(q.fight_ms, q.falls) > q.caches order by q.week limit 1 for update;
  v_due := coalesce(public.hr_clan_boss_caches(x.fight_ms, x.falls), 0) - coalesce(x.caches, 0);
  v_item := public.hr_clan_boss_cache(x.level);
  if v_due <= 0 or v_item is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'nothing_to_claim')); end if;
  if not public.hr_storage_room_fits(v_uid, v_item) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'storage_full')); end if;
  insert into public.account_bank as b (user_id, item_id, qty) values (v_uid, v_item, v_due) on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
  insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, gold_in, xp_in, qty_in, gems_in, meta)
    values (v_uid, p_slot, 'shop', c_verb, v_item, v_due, 0, 0, 0, v_due, 0, jsonb_build_object('reason', c_verb, 'to', 'storage', 'fight', x.fight_id, 'fight_ms', x.fight_ms, 'falls', x.falls));
  update public.hr_clan_boss_fighters q set caches = q.caches + v_due where q.fight_id = x.fight_id and q.user_id = v_uid;
  return public.hr_clan_boss_done(c_verb, p_slot, p_idem, jsonb_build_object('ok', true, 'paid', jsonb_build_object('item', v_item, 'qty', v_due)));
end $fn$;

create or replace function public.hr_clan_boss_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare r public.hr_clan_boss_rule%rowtype; m public.clan_members%rowtype; f public.hr_clan_boss_fights%rowtype; x public.hr_clan_boss_fighters%rowtype; v_heroes numeric; v_mine boolean;
begin
  -- CLAN-BOSS (2785-clan-boss.sql): null while the switch is off for the account. The fight shown: the clan's open one, else the last one the account fought
  -- in, else the clan's last. An attack's Counter is named only once the clan has Broken it or the account has learned it (hr_boss_lore's own rows).
  select * into r from public.hr_clan_boss_rule q where q.id and public.hr_feature_on(q.switch_id, p_user);
  if not found then return null; end if;
  select * into m from public.clan_members q where q.user_id = p_user;
  select * into f from public.hr_clan_boss_fights q where q.clan_id = m.clan_id and q.closed_at is null;
  if f.id is null then
    select q.* into f from public.hr_clan_boss_fighters h join public.hr_clan_boss_fights q on q.id = h.fight_id where h.user_id = p_user and q.starts > now() - interval '14 days' order by h.week desc limit 1; end if;
  if f.id is null then select * into f from public.hr_clan_boss_fights q where q.clan_id = m.clan_id and q.starts > now() - interval '14 days' order by q.week desc limit 1; end if;
  select * into x from public.hr_clan_boss_fighters q where q.fight_id = f.id and q.user_id = p_user;
  v_mine := x.user_id is not null;
  v_heroes := f.size::numeric * r.party_full / (r.hours_each * r.hour_points);   -- the heroes in it as he fell
  return jsonb_build_object('hunt', r.hunt_id, 'monster', r.monster_id, 'min_level', r.min_level, 'hours', r.hours, 'clan', m.clan_id is not null,
    'can_call', coalesce(m.role in ('leader', 'officer'), false) and not exists (select 1 from public.hr_clan_boss_fights q where q.clan_id = m.clan_id and (q.closed_at is null or q.week = public.hr_clan_week_start(now()))),
    'next_call', case when exists (select 1 from public.hr_clan_boss_fights q where q.clan_id = m.clan_id and q.week = public.hr_clan_week_start(now())) then public.hr_clan_week_start(now()) + interval '7 days' end,
    'fight', case when f.id is not null then jsonb_build_object('id', f.id, 'live', f.closed_at is null and f.fell_at is null and f.ends > now(), 'open', f.closed_at is null and f.claims_end is null and f.ends > now(), 'starts', f.starts, 'ends', f.ends,
      'join_until', case when f.fell_at is null then f.ends - make_interval(hours => r.join_close_hours) else f.ends end, 'size', f.size, 'left', greatest(0, f.size - f.dealt), 'fell', f.fell_at, 'claims_end', f.claims_end,
      'claims_from', case when f.fell_at is not null and f.claims_end is null and f.closed_at is null then f.ends + interval '15 minutes' end, 'closed', f.closed_at is not null,
      'attacks', (select jsonb_agg(jsonb_build_object('id', a.attack_id, 'n', coalesce((f.counts->>a.attack_id)::bigint, 0), 'need', ceil(a.break_each * greatest(v_heroes, 1) / r.party_full),
          'by', (select b.value->>'by' from jsonb_array_elements(f.broken) b where b.value->>'id' = a.attack_id),
          'counter', case when f.broken @> jsonb_build_array(jsonb_build_object('id', a.attack_id)) or exists (select 1 from public.player_progress p
             where p.user_id = p_user and p.key = 'ev:boss_win:' || a.risk || ':' || r.of_monster) then a.counter end) order by a.ord) from public.hr_clan_boss_attacks a),
      'members', (select coalesce(jsonb_agg((b.value - 'u') || jsonb_build_object('me', b.value->>'u' = p_user::text) order by b.ordinality), '[]'::jsonb) from jsonb_array_elements(f.board) with ordinality b),
      'spoils', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('n', s.n, 'base', s.base, 'slot', s.slot, 'il', s.item_level, 'rarity', s.rarity, 'traits', s.traits, 'signature', s.signature_id,
          'winner', s.winner_name, 'roll', s.won_roll, 'claims', (select jsonb_agg(public.hr_social_name(c.user_id) order by c.at) from public.hr_clan_boss_claims c where c.fight_id = f.id and c.n = s.n))) order by s.n), '[]'::jsonb)
          from public.hr_clan_boss_spoils s where s.fight_id = f.id)) end,
    'mine', case when v_mine then jsonb_build_object('ms', x.fight_ms, 'points', x.milli / 1000, 'heroes', x.heroes, 'falls', x.falls, 'passed', exists (select 1 from public.hr_clan_boss_claims c where c.fight_id = f.id and c.user_id = p_user and c.n is null), 'may_claim', f.fell_at is not null and f.closed_at is null and f.claims_end > now() and x.may_claim,
      'piece', (select c.n from public.hr_clan_boss_claims c where c.fight_id = f.id and c.user_id = p_user)) end,
    'owed', (select jsonb_build_object('item', public.hr_clan_boss_cache(q.level), 'qty', public.hr_clan_boss_caches(q.fight_ms, q.falls) - q.caches) from public.hr_clan_boss_fighters q
              where q.user_id = p_user and public.hr_clan_boss_caches(q.fight_ms, q.falls) > q.caches order by q.week limit 1),
    'cap_ms', r.cap_hours * 3600000::bigint, 'reward_ms', r.reward_hours * 3600000::bigint, 'claim_falls', r.claim_falls, 'luck', coalesce((select l.bonus from public.hr_clan_boss_luck l where l.user_id = p_user), 0),
    'last', (select jsonb_build_object('session', l.id, 'home', h.home_at)
               from (select s.id, s.hunt_id from public.hunt_sessions s where s.user_id = p_user and s.slot = p_slot order by s.entered_at desc limit 1) l
               left join public.hr_world_boss_hunts h on h.user_id = p_user and h.session_id = l.id where l.hunt_id = r.hunt_id));
end $fn$;
insert into public.hr_state_sections (key, fn, note) values
  ('clan_boss', 'hr_clan_boss_view', '2785-clan-boss.sql: the clan''s Rat King: his Health, what is Broken, who fought, the Spoils and the account''s claim; null while clan_boss is off')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §5 THE CRON ROW AND THE GRANTS ───────────────────────────────────────────
do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'clan-boss §5: pg_cron absent here; hr-clan-boss is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-clan-boss', '* * * * *', 'select public.hr_clan_boss_tick()');
end $mig$;
do $grants$
declare v_sig text; v_role text;
begin
  for v_sig in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\_clan\_boss\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
grant execute on function public.hr_clan_boss_call(int, uuid) to authenticated;
grant execute on function public.hr_clan_boss_enter(int, uuid) to authenticated;
grant execute on function public.hr_clan_boss_claim(int, int, uuid) to authenticated;
grant execute on function public.hr_clan_boss_collect(int, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname like 'hr\_clan\_boss\_%';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_clan_boss_call', 'p_slot integer, p_idem uuid', 'authenticated', 'added 2785-clan-boss.sql: a leader or officer opens the clan''s one fight of the week, behind clan_boss; no value moves'),
  ('hr_clan_boss_enter', 'p_slot integer, p_idem uuid', 'authenticated', 'added 2785-clan-boss.sql: sends the caller''s own heroes to the clan''s open fight; no value moves'),
  ('hr_clan_boss_claim', 'p_slot integer, p_piece integer, p_idem uuid', 'authenticated', 'added 2785-clan-boss.sql: claims, changes or withdraws one piece of a fallen boss''s Spoils; the tick rolls and pays'),
  ('hr_clan_boss_collect', 'p_slot integer, p_idem uuid', 'authenticated', 'added 2785-clan-boss.sql: pays the sealed caches the caller''s own hours earned, once each, to Storage; journalled');

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) no client role reaches a table or an internal function; the four verbs are the signed-in player's; the section stands and the switch is off
-- (b) THE SWITCH OFF: no section, every verb refuses, the ordinary door refuses his room
-- (c) THE CALL: a member may not, the leader may, once a week, one clan line
-- (d) THE DOOR: a Level 1 hero is refused with no session left; at the Level it opens on his mode at its called step, and his Health waits for the fighting; a second hunt of one account is refused;
--     a member who joined after the call is refused
-- (e) THE CREDIT: falls, time and countered attacks land on the account's row; no more than the cooldown allows; nothing past the eighth hour; an
--     impossible count of falls is refused; every other clan's hunt is untouched
-- (f) THE TICK: an attack breaks once and the engine's read names it; the fall is one, keeps the room open and lays nothing;
--     past it time counts and points do not, and a new party adds no Health; the end lays 2 pieces for 3 fighters, once, and sends the hunts home
-- (g) THE CLAIMS: a member who may not is refused, one whose two hours came after the fall may; the higher total wins the piece, who withdrew is given nothing, the
--     loser's luck grows by 20 and the winners' is 0, a second resolve moves nothing
-- (h) THE CACHES: one for each two hours, once; a full Storage takes nothing
do $chk$
declare
  c_u constant uuid[] := array['000000c0-0000-4000-a000-000002285001', '000000c0-0000-4000-a000-000002285002', '000000c0-0000-4000-a000-000002285003', '000000c0-0000-4000-a000-000002285004']::uuid[];
  r public.hr_clan_boss_rule%rowtype; f public.hr_clan_boss_fights%rowtype; v jsonb; v_t text; v_s text; v_clan uuid; v_i int; v_n int; v_step int; v_key uuid := gen_random_uuid(); v_from timestamptz; v_w uuid; v_cap int; i record;
begin
  -- (a)
  foreach v_s in array array['anon', 'authenticated', 'service_role'] loop
    for v_t in select c.oid::regclass::text from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname like 'hr\_clan\_boss\_%' loop
      if has_table_privilege(v_s, v_t::regclass, 'select,insert,update,delete') then raise exception 'clan-boss §6(a): % reaches %', v_s, v_t; end if;
    end loop;
    for v_t in select p.oid::regprocedure::text from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\_clan\_boss\_%' loop
      if has_function_privilege(v_s, v_t::regprocedure, 'execute') <> (v_s = 'authenticated' and v_t ~ 'hr_clan_boss_(call|enter|claim|collect)\(') then
        raise exception 'clan-boss §6(a): % and %', v_s, v_t; end if;
    end loop;
  end loop;
  if (select fn from public.hr_state_sections where key = 'clan_boss') is distinct from 'hr_clan_boss_view' then raise exception 'clan-boss §6(a): the section is not registered'; end if;
  if to_regclass('cron.job') is not null and not exists (select 1 from cron.job where jobname = 'hr-clan-boss') then raise exception 'clan-boss §6(a): the cron row is missing'; end if;
  select * into r from public.hr_clan_boss_rule where id;
  if public.hr_clan_boss_points(public.hr_clan_boss_called(60), 60) <> r.fall_points or public.hr_clan_boss_points(public.hr_clan_boss_called(60) + 40, 60) <= r.fall_points then
    raise exception 'clan-boss §6(a): the points of a fall do not follow the step'; end if;

  -- THE TICK WALKS EVERY FIGHT, so (b) to (h) play only where no clan has one and nobody is in his room (always so on the first apply); the lock holds it so
  lock table public.hr_clan_boss_fights in share row exclusive mode;
  if exists (select 1 from public.hr_clan_boss_fights) or exists (select 1 from public.hunt_sessions where hunt_id = r.hunt_id and ended_at is null) then
    raise notice 'clan-boss §6: a clan has fought him here, so (b) to (h) were not played'; return; end if;

  begin
    update public.hr_feature_switches set scope = 'off', accounts = '{}' where switch_id = r.switch_id;
    for v_i in 1..4 loop
      insert into auth.users (id) values (c_u[v_i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (c_u[v_i], 'clan-boss §6 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u[v_i]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[v_i], 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-boss §6-harness: hr_create_character refused: %', v; end if;
      if v_i = 1 then insert into public.clans (id, name, created_by) values (gen_random_uuid(), 'Drainprobe', c_u[1]) returning id into v_clan; end if;
      insert into public.clan_members (clan_id, user_id, role, joined_at) values (v_clan, c_u[v_i], case v_i when 1 then 'leader' else 'member' end, now() + case v_i when 4 then interval '1 hour' else interval '-1 day' end);
    end loop;
    -- (b)
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[1], 'role', 'authenticated')::text, true);
    if public.hr_clan_boss_view(c_u[1], 0) is not null or public.hr_clan_boss_call(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_closed'
       or public.hr_clan_boss_enter(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_closed' or public.hr_clan_boss_claim(0, 1, gen_random_uuid())->>'error' is distinct from 'clan_boss_closed'
       or public.hr_clan_boss_collect(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_closed' or public.hr_hunt_admit(c_u[1], 0, r.hunt_id)->>'error' is distinct from 'clan_boss_only' then
      raise exception 'clan-boss §6(b): something is open with the switch off'; end if;
    update public.hr_feature_switches set scope = 'everyone' where switch_id = r.switch_id;
    -- (c)
    if public.hr_clan_boss_enter(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_none' then raise exception 'clan-boss §6(c): his room is open with no fight called'; end if;
    v := public.hr_clan_boss_call(0, v_key);
    if coalesce(v->>'ok', '') <> 'true' or not (v ? 'clan_boss') or not coalesce((public.hr_clan_boss_call(0, v_key)->>'replayed')::boolean, false)
       or public.hr_clan_boss_call(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_open'
       or (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.body like 'called the Rat King%') <> 1 then raise exception 'clan-boss §6(c): the call answered %', v - 'state'; end if;
    -- (d)
    v := public.hr_clan_boss_enter(0, gen_random_uuid());
    if v->>'error' is distinct from 'clan_boss_level' or exists (select 1 from public.hunt_sessions where user_id = c_u[1] and ended_at is null) or exists (select 1 from public.hr_clan_boss_fighters where user_id = c_u[1]) then
      raise exception 'clan-boss §6(d): a Level 1 hero was answered %, or left a session', v - 'state'; end if;
    for v_i in 1..4 loop update public.player_state set level_xp = public.hr_char_xp_for_level(45) where user_id = c_u[v_i]; end loop;
    for v_i in 1..4 loop
      perform set_config('request.jwt.claim.sub', c_u[v_i]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[v_i], 'role', 'authenticated')::text, true);
      if v_i = 2 and public.hr_clan_boss_call(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_rank' then raise exception 'clan-boss §6(c): a member called him'; end if;
      v := public.hr_clan_boss_enter(0, gen_random_uuid());
      if v_i = 4 then
        if v->>'error' is distinct from 'clan_boss_new_member' then raise exception 'clan-boss §6(d): a member who joined after the call was answered %', v - 'state'; end if;
      elsif coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-boss §6(d): the door refused a Level 45 hero: %', v - 'state'; end if;
    end loop;
    select * into f from public.hr_clan_boss_fights where clan_id = v_clan;
    if f.size <> 0 or (select count(*) from public.hr_clan_boss_fighters where fight_id = f.id) <> 3 then raise exception 'clan-boss §6(d): three heroes at the door made his Health %', f.size; end if;
    if public.hr_clan_boss_enter(0, gen_random_uuid())->>'ok' = 'true' then raise exception 'clan-boss §6(d): the fourth got in'; end if;
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[1], 'role', 'authenticated')::text, true);
    if public.hr_clan_boss_enter(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_one_hunt' then raise exception 'clan-boss §6(d): a second hunt of one account'; end if;
    select q.hunt_id, q.session_mode, q.danger into i from public.hunt_instances q join public.hunt_sessions h on h.instance_id = q.id where h.user_id = c_u[1] and h.ended_at is null;
    v_step := public.hr_clan_boss_called(45);
    if i.hunt_id is distinct from r.hunt_id or i.session_mode is distinct from r.mode_id or i.danger is distinct from v_step - (select start_margin from public.hr_danger_rules where id) then
      raise exception 'clan-boss §6(d): the hunt opened on % at step %, mode %', i.hunt_id, i.danger, i.session_mode; end if;
    -- (e)
    v_from := now() + interval '1 minute';
    v := jsonb_build_object('slot', 0, 'delta', jsonb_build_object('journal', jsonb_build_object('meta', jsonb_build_object('kills', 20))),
           'analyzer', jsonb_build_object('report', jsonb_build_object('countered', jsonb_build_object('drain_ambush', 5000, 'sewer_fever', 3))));
    -- the same hour twice is one hour
    for v_n in 1..2 loop perform public.hr_clan_boss_credit(null, v_step, v_from, v_from + interval '1 hour', jsonb_build_array(v || jsonb_build_object('user', c_u[1]))); end loop;
    if not exists (select 1 from public.hr_clan_boss_fighters where user_id = c_u[1] and milli = 20000 * r.fall_points and fight_ms = 3600000 and falls = 20 and weight = 1000 and (countered->>'sewer_fever')::int = 3 and (countered->>'drain_ambush')::int = 146) then
      raise exception 'clan-boss §6(e): an hour credited %', (select to_jsonb(q) from public.hr_clan_boss_fighters q where q.user_id = c_u[1]); end if;
    begin
      perform public.hr_clan_boss_credit(null, v_step, v_from, v_from + interval '1 minute', jsonb_build_array(v || jsonb_build_object('user', c_u[1])));
      raise exception 'clan-boss §6(e): 20 falls in a minute were credited';
    exception when sqlstate 'HR000' then null; end;
    update public.hr_clan_boss_fighters set fight_ms = r.cap_hours * 3600000::bigint - 1800000 where user_id = c_u[1];
    for v_n in 1..2 loop perform public.hr_clan_boss_credit(null, v_step, v_from + make_interval(hours => v_n), v_from + make_interval(hours => v_n + 1), jsonb_build_array(v || jsonb_build_object('user', c_u[1]))); end loop;
    if not exists (select 1 from public.hr_clan_boss_fighters where user_id = c_u[1] and milli = 30000 * r.fall_points and fight_ms = r.cap_hours * 3600000::bigint) then
      raise exception 'clan-boss §6(e): the hours past the eighth counted'; end if;
    -- (f)
    perform public.hr_clan_boss_tick();
    if public.hr_clan_boss_broken(c_u[2]) is distinct from '["drain_ambush"]'::jsonb or (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.body like 'broke %') <> 1 then
      raise exception 'clan-boss §6(f): Broken reads %', public.hr_clan_boss_broken(c_u[2]); end if;
    if not exists (select 1 from public.hr_world_boss_hunts where user_id = c_u[1] and home_at is not null) or exists (select 1 from public.hr_world_boss_hunts where user_id = c_u[2]) then
      raise exception 'clan-boss §6(f): the eighth hour did not send its hunt home, or another''s went'; end if;
    if (select size from public.hr_clan_boss_fights where id = f.id) <> r.hours_each * r.hour_points / r.party_full then raise exception 'clan-boss §6(f): one hero an hour in made his Health %', (select size from public.hr_clan_boss_fights where id = f.id); end if;
    update public.hr_clan_boss_fighters set fight_ms = 2 * 3600000, falls = r.claim_falls, milli = 100000000 where user_id = c_u[2];
    update public.hr_clan_boss_fighters set fight_ms = 60000, milli = 1000 where user_id = c_u[3];   -- a minute in as he falls, its two hours after
    perform public.hr_clan_boss_tick(); perform public.hr_clan_boss_tick();
    select * into f from public.hr_clan_boss_fights where id = f.id;
    if f.fell_at is null or f.closed_at is not null or f.claims_end is not null or exists (select 1 from public.hr_clan_boss_spoils where fight_id = f.id)
       or (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.body like 'fell in%') <> 1
       or (select count(*) from public.hr_world_boss_hunts where user_id = any (c_u) and home_at is not null) <> 1 then raise exception 'clan-boss §6(f): the fall is not one fall in a room that stays open: %', to_jsonb(f); end if;
    if public.hr_clan_boss_claim(0, 1, gen_random_uuid())->>'error' is distinct from 'clan_boss_no_claims' then raise exception 'clan-boss §6(f): a claim before the Spoils are laid'; end if;
    for v_n in 1..2 loop perform public.hr_clan_boss_credit(null, v_step, v_from + make_interval(hours => v_n), v_from + make_interval(hours => v_n + 1), jsonb_build_array(v || jsonb_build_object('user', c_u[3]))); end loop;
    if not exists (select 1 from public.hr_clan_boss_fighters where user_id = c_u[3] and fight_ms = 7260000 and late_milli = 40000 * r.fall_points and milli = 1000 and falls = 40 and weight = 0 and countered = '{}'::jsonb) then
      raise exception 'clan-boss §6(f): two hours after the fall read %', (select to_jsonb(q) from public.hr_clan_boss_fighters q where q.user_id = c_u[3]); end if;
    update public.hr_clan_boss_fights set starts = now() - interval '73 hours', ends = now() - interval '16 minutes' where id = f.id;
    perform public.hr_clan_boss_tick();
    if (select claims_end from public.hr_clan_boss_fights where id = f.id) is not null then raise exception 'clan-boss §6(f): the claims opened under a hunt still open in his room'; end if;
    update public.hr_clan_boss_fighters set heroes = 4 where user_id = any (c_u);   -- three full parties, their Health long dealt: 2 pieces
    update public.hr_clan_boss_fights set ends = now() - interval '61 minutes' where id = f.id;
    perform public.hr_clan_boss_tick(); perform public.hr_clan_boss_tick();
    select * into f from public.hr_clan_boss_fights where id = f.id;
    if f.claims_end is null or f.closed_at is not null or (select count(*) from public.hr_clan_boss_spoils where fight_id = f.id) <> 2
       or (select count(*) from public.chat_messages c where c.channel = 'clan:' || v_clan and c.body like 'left 2 pieces%') <> 1
       or (select count(*) from public.hr_world_boss_hunts where user_id = any (c_u) and home_at is not null) <> 3 then raise exception 'clan-boss §6(f): the end is not 2 pieces, once, and 3 hunts sent home: %', to_jsonb(f); end if;
    -- (g)
    perform set_config('request.jwt.claim.sub', c_u[4]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[4], 'role', 'authenticated')::text, true);
    if public.hr_clan_boss_claim(0, 1, gen_random_uuid())->>'error' is distinct from 'clan_boss_no_claims' then raise exception 'clan-boss §6(g): a member who did not fight claimed'; end if;
    for v_i in 1..3 loop
      perform set_config('request.jwt.claim.sub', c_u[v_i]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[v_i], 'role', 'authenticated')::text, true);
      if v_i = 1 then
        update public.hr_clan_boss_fighters set may_claim = false where user_id = c_u[1];
        if public.hr_clan_boss_claim(0, 1, gen_random_uuid())->>'error' is distinct from 'clan_boss_short' then raise exception 'clan-boss §6(g): a member who may not claimed'; end if;
        update public.hr_clan_boss_fighters set may_claim = true where user_id = c_u[1];
        if public.hr_clan_boss_claim(0, 9, gen_random_uuid())->>'error' is distinct from 'clan_boss_no_piece' then raise exception 'clan-boss §6(g): a piece that is not there was claimed'; end if;
      end if;
      v := public.hr_clan_boss_claim(0, 1, gen_random_uuid());
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'clan-boss §6(g): a claim answered %', v - 'state'; end if;
      if v_i = 3 then v := public.hr_clan_boss_claim(0, null, gen_random_uuid()); if v->'clan_boss'->'mine' ? 'piece' and v->'clan_boss'->'mine'->>'piece' is not null then raise exception 'clan-boss §6(g): a withdrawn claim stands'; end if; end if;
    end loop;
    insert into public.hr_clan_boss_luck (user_id, bonus) values (c_u[2], 200);
    update public.hr_clan_boss_fights set claims_end = now() where id = f.id;
    perform public.hr_clan_boss_tick(); perform public.hr_clan_boss_tick();
    select winner into v_w from public.hr_clan_boss_spoils where fight_id = f.id and n = 1;
    if v_w is distinct from c_u[2] or (select count(*) from public.trait_pieces where user_id = any (c_u) and instance_id = f.id) <> 2
       or (select count(distinct winner) from public.hr_clan_boss_spoils where fight_id = f.id) <> 2 or not exists (select 1 from public.hr_clan_boss_fights where id = f.id and closed_at is not null) then
      raise exception 'clan-boss §6(g): the pieces went to %', (select jsonb_agg(to_jsonb(s)) from public.hr_clan_boss_spoils s where s.fight_id = f.id); end if;
    if coalesce((select bonus from public.hr_clan_boss_luck where user_id = c_u[2]), -1) <> 0
       or exists (select 1 from public.hr_clan_boss_claims c left join public.hr_clan_boss_luck l on l.user_id = c.user_id where c.fight_id = f.id and c.n is not null
                   and not exists (select 1 from public.hr_clan_boss_spoils s where s.fight_id = f.id and s.winner = c.user_id) and l.bonus is distinct from r.luck_each)
       or exists (select 1 from public.hr_clan_boss_luck where user_id = c_u[3]) or exists (select 1 from public.hr_clan_boss_spoils where fight_id = f.id and winner = c_u[3]) then
      raise exception 'clan-boss §6(g): the luck is wrong'; end if;
    -- (h)
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true), set_config('request.jwt.claims', jsonb_build_object('sub', c_u[1], 'role', 'authenticated')::text, true);
    delete from public.account_bank where user_id = c_u[1];
    select public.hr_storage_room_cap(c_u[1]) into v_cap;
    insert into public.account_bank (user_id, item_id, qty) select c_u[1], q.item_id, 1 from public.hr_items q where q.item_id not like 'cache%' order by q.item_id limit v_cap;
    if public.hr_clan_boss_collect(0, gen_random_uuid())->>'error' is distinct from 'storage_full' then raise exception 'clan-boss §6(h): a full Storage took a cache'; end if;
    delete from public.account_bank where user_id = c_u[1];
    v := public.hr_clan_boss_collect(0, v_key);
    if v->>'error' is not null then v := public.hr_clan_boss_collect(0, gen_random_uuid()); end if;
    if (v->'paid'->>'qty')::int is distinct from r.cap_hours / r.reward_hours or (select sum(qty) from public.account_bank where user_id = c_u[1] and item_id = v->'paid'->>'item') <> r.cap_hours / r.reward_hours
       or public.hr_clan_boss_collect(0, gen_random_uuid())->>'error' is distinct from 'nothing_to_claim' then raise exception 'clan-boss §6(h): eight hours paid %', v->'paid'; end if;
    -- the same week holds no second fight
    if public.hr_clan_boss_call(0, gen_random_uuid())->>'error' is distinct from 'clan_boss_called' then raise exception 'clan-boss §6(c): a second fight in one week'; end if;
    raise exception using errcode = 'HR999', message = 'rollback';
  exception when sqlstate 'HR999' then null;
  end;
  if exists (select 1 from public.hr_clan_boss_fights where clan_id = v_clan) then raise exception 'clan-boss §6: a probe row was left'; end if;
  raise notice 'clan-boss §6: all green';
end $chk$;
