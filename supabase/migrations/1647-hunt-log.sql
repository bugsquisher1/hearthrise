-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1647-hunt-log.sql — WHAT AN ACCOUNT HAS KILLED, AND WHAT IT HAS OBTAINED ON EACH GROUND (owner, 2026-12-22: the final Hunts window).
--
-- STATUS: supabase/migration-notes/1647-hunt-log.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-213.
-- ORDER: after 2026-11-17-hunt-density-home.sql (the row it writes) and 1643-hunt-depth-records.sql (its neighbour in the window).
--
-- KILLS need no new write: every settle already counts player_progress `ev:kill_monster:<monster>`, for good. The read says
--   each hero's own: a kill counts for every hero of the party that made it, so a sum over the account would count one monster four times.
-- ITEMS had no lasting record. The settle's own counter (`ev:loot:`) is switched off for its cost (2027-03-30-dead-writes.sql) and a hunt's tally goes with
--   the hunt, the newest 20 a hero. hunt_density.found: the items this hero has obtained on this ground, each id once, in the row the server already keeps
--   a hero and a ground. Ids alone, no counts: the window says obtained or not.
-- THE WRITE. A deferred trigger on the hunt's end (as hr_hunt_best_on_end: the last window's loot is in the tally by then). It writes only when the hunt
--   brought an item the row lacks, so a ground hunted out writes nothing. A hero is in one hunt at a time: no two ends meet on a row.
-- THE READ. hr_hunt_log(): asked as the Hunts window opens, never in the envelope. A running hunt's loot so far counts.
-- WHAT IT CANNOT KNOW: items from hunts older than a hero's newest 20. The first apply reads the tallies that are left.
-- COST: nothing a settle; at a hunt's end one read of its own tally and ground row, and at most one update. EDGE: none.
-- REVERSIBLE: drop the trigger, hr_hunt_found_on_end, hr_hunt_log and the column.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE LIST ──
alter table public.hunt_density add column if not exists found text[] not null default '{}';
alter table public.hunt_density drop constraint if exists hunt_density_found_ck;
alter table public.hunt_density add constraint hunt_density_found_ck check (cardinality(found) <= 256 and array_position(found, null) is null);
comment on column public.hunt_density.found is '1647-hunt-log.sql: the items this hero has obtained on this ground, each id once. Written only by hr_hunt_found_on_end.';

-- ── §2 THE WRITE, at a hunt's end ──
create or replace function public.hr_hunt_found_on_end()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_new text[];
begin
  -- HUNT-LOG (1647-hunt-log.sql): the items of the hunt that ended which this hero's row for the ground lacks.
  select array_agg(l.key order by l.key) into v_new
    from public.hunt_session_tally t cross join lateral jsonb_each(t.loot) l
   where t.session_id = new.id and jsonb_typeof(l.value) = 'number' and l.value::text::numeric > 0
     and exists (select 1 from public.hr_items i where i.item_id = l.key)
     and not exists (select 1 from public.hunt_density d where d.user_id = new.user_id and d.slot = new.slot and d.hunt_id = new.hunt_id and l.key = any (d.found));
  if v_new is null or not exists (select 1 from public.player_state ps where ps.user_id = new.user_id and ps.slot = new.slot) then return null; end if;
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, found, updated_at)
    values (new.user_id, new.slot, new.hunt_id, 0, v_new[1:256], now())
    on conflict (user_id, slot, hunt_id) do update set found = (d.found || excluded.found)[1:256];
  return null;
end $fn$;
drop trigger if exists hr_hunt_found_on_end on public.hunt_sessions;
create constraint trigger hr_hunt_found_on_end after update on public.hunt_sessions
  deferrable initially deferred for each row when (old.ended_at is null and new.ended_at is not null)
  execute function public.hr_hunt_found_on_end();

-- ── §3 THE READ ──
create or replace function public.hr_hunt_log()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return jsonb_build_object('ok', true,
    'kills', coalesce((select jsonb_object_agg(k.slot::text, k.n)
                         from (select pp.slot, jsonb_object_agg(substring(pp.key from 17), pp.value) as n from public.player_progress pp
                                where pp.user_id = v_uid and pp.kind = 'stat' and pp.period_key = '' and pp.value > 0 and pp.key like 'ev:kill\_monster:%'
                                group by pp.slot) k), '{}'::jsonb),
    'found', coalesce((select jsonb_object_agg(g.hunt_id, g.items)
                         from (select x.hunt_id, jsonb_agg(distinct x.item order by x.item) as items
                                 from (select d.hunt_id, f.item from public.hunt_density d cross join lateral unnest(d.found) f(item) where d.user_id = v_uid
                                       union all
                                       select s.hunt_id, l.key from public.hunt_sessions s join public.hunt_session_tally t on t.session_id = s.id
                                         cross join lateral jsonb_each(t.loot) l
                                        where s.user_id = v_uid and s.ended_at is null and jsonb_typeof(l.value) = 'number' and l.value::text::numeric > 0) x
                                group by x.hunt_id) g), '{}'::jsonb));
end $fn$;

do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_hunt_found_on_end()', 'public.hr_hunt_log()'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_hunt_log() to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_hunt_log';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_log', '', 'authenticated', 'added 1647-hunt-log: the caller''s own heroes'' kills a monster and items obtained a ground; a read, on the hunt gate');

-- ── §4 WHAT IS LEFT OF THE PAST: the tallies still kept, once (a second apply finds nothing new) ──
with had as (
  select s.user_id, s.slot, s.hunt_id, array_agg(distinct l.key order by l.key) as items
    from public.hunt_sessions s join public.hunt_session_tally t on t.session_id = s.id cross join lateral jsonb_each(t.loot) l
    join public.hr_items i on i.item_id = l.key
    join public.player_state ps on ps.user_id = s.user_id and ps.slot = s.slot
   where s.ended_at is not null and jsonb_typeof(l.value) = 'number' and l.value::text::numeric > 0
   group by s.user_id, s.slot, s.hunt_id)
insert into public.hunt_density as d (user_id, slot, hunt_id, density, found, updated_at)
select h.user_id, h.slot, h.hunt_id, 0, h.items[1:256], now() from had h
on conflict (user_id, slot, hunt_id) do update set found = (d.found || array(select e from unnest(excluded.found) e where e <> all (d.found) order by e))[1:256]
  where not (d.found @> excluded.found);

-- ── §5 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a hunt's end keeps its items once, and a second hunt adds only what is new; a zero, an unknown id and a running hunt write nothing; (b) the items outlive the
-- hunt's row; (c) the read says each hero's own kills, counts a running hunt's loot, and says nothing of another account's; (d) who may run what.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000016471'; v_o constant uuid := '000000c0-0000-4000-a000-000000016472';
  v jsonb; v_g text; v_a text; v_b text; v_c text; v_id uuid; v_ver timestamptz; i int; r record; v_loot jsonb;
begin
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Log'), (v_o, 'Probe Log Other') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'hunt-log probe'), (v_o, 'hunt-log probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-log: hr_create_character refused: %', v; end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-log: hr_create_character refused: %', v; end if;
    select g.hunt_id into v_g from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1;
    select x[1], x[2], x[3] into v_a, v_b, v_c from (select array_agg(q.item_id order by q.item_id) as x from (select item_id from public.hr_items order by item_id limit 3) q) z;
    for i in 1 .. 4 loop
      v_loot := case i when 1 then jsonb_build_object(v_a, 3, v_b, 0, 'no_such_item_1647', 5) when 2 then jsonb_build_object(v_a, 1, v_b, 2)
                       when 3 then jsonb_build_object(v_b, 9) else jsonb_build_object(v_c, 1) end;
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
        select v_u, 0, v_g, t.at, t.at, t.at, t.at from (select now() - make_interval(hours => 9 - i) as at) t returning id into v_id;
      insert into public.hunt_session_tally (session_id, user_id, slot, loot) values (v_id, v_u, 0, v_loot)
        on conflict (session_id) do update set loot = excluded.loot;
      if i < 4 then
        update public.hunt_sessions set ended_at = entered_at + interval '20 minutes', end_reason = 'left' where id = v_id;
        set constraints public.hr_hunt_found_on_end immediate;
        set constraints public.hr_hunt_found_on_end deferred;
      end if;
      if (select d.found from public.hunt_density d where d.user_id = v_u and d.slot = 0 and d.hunt_id = v_g)
         is distinct from (case when i = 1 then array[v_a] else array[v_a, v_b] end) then
        raise exception 'hunt-log §5(a): after hunt % the row holds %', i, (select d.found from public.hunt_density d where d.user_id = v_u and d.hunt_id = v_g); end if;
    end loop;
    insert into public.player_progress (user_id, slot, kind, key, period_key, value, state, updated_at)
      values (v_u, 0, 'stat', 'ev:kill_monster:probe_rat', '', 7, 'active', now()), (v_o, 0, 'stat', 'ev:kill_monster:probe_rat', '', 100, 'active', now())
      on conflict (user_id, slot, kind, key, period_key) do update set value = excluded.value;
    v := public.hr_hunt_log();
    if coalesce(v->>'ok', '') <> 'true' or v->'kills' is distinct from '{"0": {"probe_rat": 7}}'::jsonb or v->'found' is distinct from jsonb_build_object(v_g, jsonb_build_array(v_a, v_b, v_c)) then
      raise exception 'hunt-log §5(c): the read says %', v; end if;
    delete from public.hunt_sessions where user_id = v_u;
    if public.hr_hunt_log()->'found' is distinct from jsonb_build_object(v_g, jsonb_build_array(v_a, v_b)) then
      raise exception 'hunt-log §5(b): with its hunts gone the read says %', public.hr_hunt_log()->'found'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    v := public.hr_hunt_log();
    if v->'found' is distinct from '{}'::jsonb or v->'kills' is distinct from '{"0": {"probe_rat": 100}}'::jsonb then raise exception 'hunt-log §5(c): another player reads %', v; end if;
    perform set_config('request.jwt.claim.sub', '', true);
    if public.hr_hunt_log()->>'error' is distinct from 'not_signed_in' then raise exception 'hunt-log §5(d): a signed-out caller was answered'; end if;
    raise exception using errcode = 'HR647', message = 'hunt-log self-check complete - rolling back';
  exception when sqlstate 'HR647' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'hunt-log: a probe account leaked'; end if;
  for r in select x.role, x.fn from (values ('anon', 'public.hr_hunt_log()'), ('service_role', 'public.hr_hunt_log()'),
                                            ('authenticated', 'public.hr_hunt_found_on_end()'), ('anon', 'public.hr_hunt_found_on_end()')) x(role, fn) loop
    if has_function_privilege(r.role, r.fn, 'execute') then raise exception 'hunt-log §5(d): % can run %', r.role, r.fn; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_log()', 'execute') then raise exception 'hunt-log §5(d): a player cannot read it'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'hunt-log: a hunt''s end keeps its new items once, they outlive the hunt, and the read is the caller''s own; all green';
end $chk$;
