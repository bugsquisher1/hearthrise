-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1533-lifetime-hunting.sql — HUNTS, HUNTING TIME AND RARE DROPS, COUNTED FOR LIFE (owner, 2026-12-22; the Character window's Hunting Statistics).
--
-- STATUS: supabase/migration-notes/1533-lifetime-hunting.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-158.
-- ORDER: after 1438-ground-caches.sql (what a cache's piece looks like).
--
-- THE GAP. The server keeps a hero's last 20 hunts, a Rare's row goes when it is sold and the journal is pruned, so none of the three could be said for
-- a hero's whole life. Kills (the bestiary's counters), Deaths and the records (hunt_bests) already can.
-- THE ROWS. player_progress, the hero's own counters, no new table: kind `stat`, no period, keys
--   life:hunts     hunts that reached their ground and ended. The Training Yard is not a hunt.
--   life:hunt_ms   the time between reaching the ground and the end, milliseconds.
--   life:rares     Rares, Very Rares and Signatures found on a kill or in a boss's chest. A cache's Rare is a purchase, a gift is somebody else's find.
-- They ride the envelope's `progress` list, which every hero already gets, and are written by two triggers: nothing a client sends reaches them.
-- WHAT IT CANNOT KNOW. The hunts a hero ended before this file and beyond its last 20 are gone. The first apply counts what is left of them; the Rares
-- come from the journal. A second apply counts nothing again (a row that exists is left alone).
-- COST: one upsert of two rows when a hunt ends, one when a Rare drops; nothing on any other settle. Three short rows an envelope, about 230 bytes before compression.
-- EDGE: none.
-- REVERSIBLE: drop the two triggers and functions, delete the `life:` rows.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE COUNTERS ──
create or replace function public.hr_life_hunt()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- LIFETIME (1533-lifetime-hunting.sql): a hunt that reached its ground has ended. The trigger's WHEN fires it once a session, at the end.
  if exists (select 1 from public.hr_training_grounds g where g.hunt_id = new.hunt_id) then return null; end if;
  insert into public.player_progress as pp (user_id, slot, kind, key, period_key, value, state, updated_at)
    values (new.user_id, new.slot, 'stat', 'life:hunts', '', 1, 'active', now()),
           (new.user_id, new.slot, 'stat', 'life:hunt_ms', '', floor(extract(epoch from (new.ended_at - new.hunt_from)) * 1000)::bigint, 'active', now())
    on conflict (user_id, slot, kind, key, period_key) do update set value = pp.value + excluded.value, updated_at = now();
  return null;
end $fn$;
drop trigger if exists hr_life_hunt on public.hunt_sessions;
create trigger hr_life_hunt after update on public.hunt_sessions
  for each row when (old.ended_at is null and new.ended_at is not null and new.ended_at > new.hunt_from)
  execute function public.hr_life_hunt();

create or replace function public.hr_life_rare()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- LIFETIME (1533-lifetime-hunting.sql): a piece found on a kill (its session) or in a boss's chest (always a Signature), by the hero that found it.
  insert into public.player_progress as pp (user_id, slot, kind, key, period_key, value, state, updated_at)
    values (new.user_id, new.found_slot, 'stat', 'life:rares', '', 1, 'active', now())
    on conflict (user_id, slot, kind, key, period_key) do update set value = pp.value + 1, updated_at = now();
  return null;
end $fn$;
drop trigger if exists hr_life_rare on public.trait_pieces;
create trigger hr_life_rare after insert on public.trait_pieces
  for each row when (new.session_id is not null or new.rarity = 'signature')
  execute function public.hr_life_rare();
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_life_hunt()', 'public.hr_life_rare()'] loop
    execute format('revoke execute on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;

-- ── §2 WHAT IS LEFT OF THE PAST, once: a hero with a row is left alone ──
insert into public.player_progress (user_id, slot, kind, key, period_key, value, state, updated_at)
select q.user_id, q.slot, 'stat', q.key, '', q.n, 'active', now()
  from (select h.user_id, h.slot, k.key, case when k.key = 'life:hunts' then count(*) else sum(floor(extract(epoch from (h.ended_at - h.hunt_from)) * 1000))::bigint end as n
          from public.hunt_sessions h cross join (values ('life:hunts'), ('life:hunt_ms')) k(key)
         where h.ended_at > h.hunt_from and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)
         group by h.user_id, h.slot, k.key
        union all
        select l.user_id, l.slot, 'life:rares', count(*) from public.player_ledger l
         where l.kind = 'trait' and l.intent in ('trait_piece', 'signature_piece') group by l.user_id, l.slot) q
  join public.player_state ps on ps.user_id = q.user_id and ps.slot = q.slot
on conflict (user_id, slot, kind, key, period_key) do nothing;

-- ── §3 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) a hunt counts once, at its end, with its time on the ground; one given up on the way there and the Training Yard count nothing; (b) a kill's Rare and a
-- chest's Signature count for the hero that found them, a cache's Rare does not, and selling one takes nothing back; (c) the envelope's `progress` says all three.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000015331'; v jsonb; v_g text; v_y text; v_id uuid; i int; t0 constant timestamptz := date_trunc('second', now()) - interval '5 hours';
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Lifetime') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'lifetime probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'lifetime: hr_create_character refused: %', v; end if;
    select g.hunt_id into v_g from public.hr_hunt_grounds g join public.hr_hunts h using (hunt_id) order by h.band_min, g.hunt_id limit 1;
    select g.hunt_id into v_y from public.hr_training_grounds g order by g.ord limit 1;
    for i in 1 .. 4 loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
        values (v_u, 0, case when i = 4 then v_y else v_g end, t0 + make_interval(hours => i), t0 + make_interval(hours => i, mins => 1),
                t0 + make_interval(hours => i, mins => 1), t0 + make_interval(hours => i, mins => 1)) returning id into v_id;
      update public.hunt_sessions set ended_at = case when i = 3 then entered_at + interval '30 seconds' else hunt_from + interval '20 minutes' end, end_reason = 'left' where id = v_id;
      update public.hunt_sessions set version = version + 1 where id = v_id;
    end loop;
    if (select jsonb_object_agg(key, value) from public.player_progress where user_id = v_u and key like 'life:%') is distinct from '{"life:hunts": 2, "life:hunt_ms": 2400000}'::jsonb then
      raise exception 'lifetime §3(a): the hunts read %', (select jsonb_object_agg(key, value) from public.player_progress where user_id = v_u and key like 'life:%'); end if;
    for i in 1 .. 3 loop
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
        values (v_u, 0, 'probe_base', 'body', 1, case when i = 2 then 'signature' else 'rare' end, case when i = 2 then '[]' else '[{"id": "probe", "rank": 1}]' end::jsonb,
                case when i = 2 then 'probe_sig' end, v_g, 0, 1, gen_random_uuid(), case when i = 1 then v_id end, 1, 1);
    end loop;
    delete from public.trait_pieces where user_id = v_u;
    v := (select jsonb_object_agg(e->>'key', e->'value') from jsonb_array_elements(public.hr_state_of(v_u, 0)->'progress') e where e->>'key' like 'life:%');
    if v is distinct from '{"life:hunts": 2, "life:hunt_ms": 2400000, "life:rares": 2}'::jsonb then raise exception 'lifetime §3(b, c): the envelope says %', v; end if;
    raise exception using errcode = 'HR533', message = 'lifetime self-check complete - rolling back';
  exception when sqlstate 'HR533' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u)) then raise exception 'lifetime: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'lifetime: hunts, hunting time and Rare drops count once each and ride the envelope; all green';
end $chk$;
