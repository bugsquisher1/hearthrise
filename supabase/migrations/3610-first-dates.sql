-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3610-first-dates.sql — WHEN A HERO DID IT, AND AT WHAT LEVEL: a creature's first defeat (every boss with them), a ground's deepest
-- Depth and the Burning Tower's best floor (Tyler, 2026-12-29, "no goal to chase": a date nobody saved can never be shown later).
--
-- STATUS: supabase/migration-notes/3610-first-dates.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12), after 1643-hunt-depth-records.sql (hunt_bests.deep) and 2027-04-24-tower-climb.sql.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- FIVE COLUMNS on the row each record already has, so they live and go with it, and no table, verb or grant is new:
--   player_progress.first_at, first_level   a kill counter's first kill (ev:kill_monster:<id>, a called boss's too); null on every other counter
--   hunt_bests.deep_at, deep_level          the hunt that set `deep`; a hunt that only equals it moves neither
--   tower_progress.best_level               beside its best_at, which the Tower and each wing of the Catacombs keep already
-- The server writes them, by trigger, from its own clock and the hero's own Level (hr_level_of). No body is restated and no client value is read.
-- What came before this file: the Depth's date where the hunt that set it is still held, and no Level. A first defeat's stays null: nobody saved it.
-- DISPLAY FACTS ALONE: nothing is paid, gated or ranked on them, and no envelope carries them yet.
-- COST: one row write the first time a hero defeats a creature, one Level read a finished hunt and a new best floor. No statement of the engine's.
-- EDGE: none.
-- REVERSIBLE: drop the three triggers and their functions. Keep the columns: a date dropped is gone.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE COLUMNS ──
alter table public.player_progress add column if not exists first_at timestamptz;
alter table public.player_progress add column if not exists first_level int;
comment on column public.player_progress.first_at is '3610-first-dates.sql: when this hero first defeated the creature this kill counter counts (hr_first_kill_date). Null on any other counter, and on a kill from before that file.';
comment on column public.player_progress.first_level is '3610-first-dates.sql: the hero''s Level at first_at.';
alter table public.hunt_bests add column if not exists deep_at timestamptz;
alter table public.hunt_bests add column if not exists deep_level int;
comment on column public.hunt_bests.deep_at is '3610-first-dates.sql: when the hunt that set `deep` was counted (hr_deep_date). Null where that hunt was over and gone before that file.';
comment on column public.hunt_bests.deep_level is '3610-first-dates.sql: the hero''s Level at deep_at; null before that file.';
alter table public.tower_progress add column if not exists best_level int;
comment on column public.tower_progress.best_level is '3610-first-dates.sql: the hero''s Level at best_at (hr_tower_best_level); null for a best from before that file.';

-- ── §2 THE THREE TRIGGERS ──
-- AFTER INSERT, never BEFORE: the settle upserts its counters, and a BEFORE INSERT fires on every one of those, new or not.
create or replace function public.hr_first_kill_date()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  update public.player_progress p set first_at = now(), first_level = public.hr_level_of(new.user_id, new.slot)
   where p.user_id = new.user_id and p.slot = new.slot and p.kind = new.kind and p.key = new.key and p.period_key = new.period_key and p.first_at is null;
  return null;
end $fn$;
drop trigger if exists hr_first_kill_date on public.player_progress;
create trigger hr_first_kill_date after insert on public.player_progress
  for each row when (new.kind = 'stat' and new.period_key = '' and left(new.key, 16) = 'ev:kill_monster:' and new.value > 0)
  execute function public.hr_first_kill_date();

create or replace function public.hr_deep_date()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if tg_op = 'UPDATE' and new.deep <= coalesce(old.deep, -1) then return new; end if;
  new.deep_at := now();
  new.deep_level := public.hr_level_of(new.user_id, new.slot);
  return new;
end $fn$;
drop trigger if exists hr_deep_date on public.hunt_bests;
create trigger hr_deep_date before insert or update of deep on public.hunt_bests
  for each row when (new.deep is not null)
  execute function public.hr_deep_date();

create or replace function public.hr_tower_best_level()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if tg_op = 'UPDATE' then new.best_level := public.hr_level_of(new.user_id, new.slot); return new; end if;
  update public.tower_progress p set best_level = public.hr_level_of(new.user_id, new.slot) where p.user_id = new.user_id and p.slot = new.slot and p.hunt_id = new.hunt_id;
  return null;
end $fn$;
drop trigger if exists hr_tower_best_level_new on public.tower_progress;
create trigger hr_tower_best_level_new after insert on public.tower_progress
  for each row when (new.best_floor > 0) execute function public.hr_tower_best_level();
drop trigger if exists hr_tower_best_level on public.tower_progress;
create trigger hr_tower_best_level before update of best_floor on public.tower_progress
  for each row when (new.best_floor > old.best_floor) execute function public.hr_tower_best_level();

do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_first_kill_date()', 'public.hr_deep_date()', 'public.hr_tower_best_level()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;

-- ── §3 THE HUNTS STILL HELD: a Depth's date where the first hunt that reached it is still there. No Level: it was not kept. A second apply changes nothing. ──
with d as (
  select s.user_id, s.slot, s.hunt_id, f.mode, f.deep, min(s.ended_at) as at
    from public.hunt_sessions s cross join lateral public.hr_hunt_figures(s.id) f
   where s.danger_end is not null and s.ended_at is not null and s.ended_at - s.entered_at >= public.hr_hunt_best_min()
   group by 1, 2, 3, 4, 5)
update public.hunt_bests b set deep_at = d.at from d
 where b.deep_at is null and b.user_id = d.user_id and b.slot = d.slot and b.hunt_id = d.hunt_id and b.mode = d.mode and b.deep = d.deep;

-- ── §4 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a first defeat is dated once, with the hero's Level, and a later kill moves neither; a called boss is dated; another counter is not; (b) a deeper hunt
-- dates the best, an equal or shallower one does not; (c) a floor's Level moves with the best floor alone; (d) nobody but the server can press any of it.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000036101'; v jsonb; r record; v_role text; v_sig text; v_l0 int; v_l1 int; v_g text; v_t text;
begin
  begin
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Dates') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'first-dates probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'first-dates: hr_create_character refused: %', v; end if;
    v_l0 := public.hr_level_of(v_u, 0);
    insert into public.player_progress (user_id, slot, kind, key, value) values (v_u, 0, 'stat', 'ev:kill_monster:probe_boss', 1), (v_u, 0, 'stat', 'ev:kill_monster:probe_called', 1), (v_u, 0, 'stat', 'ev:probe', 5);
    if (select count(*) from public.player_progress p where p.user_id = v_u and p.key like 'ev:kill_monster:probe%' and p.first_at = now() and p.first_level = v_l0) <> 2 then
      raise exception 'first-dates §4(a): a first defeat is not dated'; end if;
    if (select p.first_at from public.player_progress p where p.user_id = v_u and p.key = 'ev:probe') is not null then raise exception 'first-dates §4(a): a counter of no kill is dated'; end if;
    insert into public.hunt_bests (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session, deep) select v_u, 0, h.hunt_id, 'solo', 1, gen_random_uuid(), 1, gen_random_uuid(), 40 from public.hr_hunts h order by h.hunt_id limit 1 returning hunt_id into v_g;
    insert into public.tower_progress (user_id, slot, hunt_id, best_floor, best_landing) select v_u, 0, w.hunt_id, 3, 0 from public.hr_tower_rules w where w.id returning hunt_id into v_t;
    if (select b.deep_level from public.hunt_bests b where b.user_id = v_u) is distinct from v_l0 or (select t.best_level from public.tower_progress t where t.user_id = v_u and t.hunt_id = v_t) is distinct from v_l0 then
      raise exception 'first-dates §4(b,c): a first record has no Level'; end if;
    -- the hero grows, and every date is set back a day: what moves now is what a new record moves
    update public.player_state set level_xp = public.hr_char_xp_for_level(30) where user_id = v_u and slot = 0;
    v_l1 := public.hr_level_of(v_u, 0);
    if v_l1 = v_l0 then raise exception 'first-dates §4: the probe did not grow'; end if;
    update public.player_progress set first_at = now() - interval '1 day' where user_id = v_u and first_at is not null;
    update public.hunt_bests set deep_at = now() - interval '1 day' where user_id = v_u;
    insert into public.player_progress as p (user_id, slot, kind, key, value) values (v_u, 0, 'stat', 'ev:kill_monster:probe_boss', 1)
      on conflict (user_id, slot, kind, key, period_key) do update set value = p.value + excluded.value;
    select p.value, p.first_at, p.first_level into r from public.player_progress p where p.user_id = v_u and p.key = 'ev:kill_monster:probe_boss';
    if r.value <> 2 or r.first_at = now() or r.first_level <> v_l0 then raise exception 'first-dates §4(a): a second kill moved the first: %', r; end if;
    update public.hunt_bests set deep = 40 where user_id = v_u;
    if (select b.deep_level from public.hunt_bests b where b.user_id = v_u) <> v_l0 then raise exception 'first-dates §4(b): an equal Depth moved the date'; end if;
    insert into public.hunt_bests as b (user_id, slot, hunt_id, mode, xp_h, xp_session, balance_h, balance_session, deep) values (v_u, 0, v_g, 'solo', 1, gen_random_uuid(), 1, gen_random_uuid(), 60)
      on conflict (user_id, slot, hunt_id, mode) do update set deep = greatest(b.deep, excluded.deep);
    select b.deep, b.deep_at, b.deep_level into r from public.hunt_bests b where b.user_id = v_u;
    if r.deep <> 60 or r.deep_at <> now() or r.deep_level <> v_l1 then raise exception 'first-dates §4(b): a deeper hunt is not dated: %', r; end if;
    insert into public.tower_progress (user_id, slot, hunt_id, best_floor, best_landing) select v_u, 0, h.hunt_id, 2, 0 from public.hr_hunts h where h.hunt_id <> v_t order by h.hunt_id limit 1;   -- a wing of the Catacombs has its own row
    if (select array_agg(t.best_level order by t.best_floor) from public.tower_progress t where t.user_id = v_u) is distinct from array[v_l1, v_l0] then raise exception 'first-dates §4(c): a wing''s first record moved the Tower''s Level'; end if;
    update public.tower_progress set best_floor = 3, updated_at = now() where user_id = v_u and hunt_id = v_t;
    if (select t.best_level from public.tower_progress t where t.user_id = v_u and t.hunt_id = v_t) <> v_l0 then raise exception 'first-dates §4(c): the same floor moved the Level'; end if;
    update public.tower_progress set best_floor = 4 where user_id = v_u and hunt_id = v_t;
    if (select t.best_level from public.tower_progress t where t.user_id = v_u and t.hunt_id = v_t) <> v_l1 then raise exception 'first-dates §4(c): a new best floor has the old Level'; end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      foreach v_sig in array array['public.hr_first_kill_date()', 'public.hr_deep_date()', 'public.hr_tower_best_level()'] loop
        if has_function_privilege(v_role, v_sig, 'execute') then raise exception 'first-dates §4(d): % may run %', v_role, v_sig; end if;
      end loop;
      if v_role <> 'service_role' and (has_table_privilege(v_role, 'public.player_progress', 'update') or has_table_privilege(v_role, 'public.hunt_bests', 'update') or has_table_privilege(v_role, 'public.tower_progress', 'update')) then
        raise exception 'first-dates §4(d): % may write a record', v_role; end if;
    end loop;
    raise exception 'first-dates: ok';
  exception when others then
    if sqlerrm <> 'first-dates: ok' then raise; end if;
  end;
end $chk$;
