-- ═════════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3021-party-cellar-door.sql — A PARTY OF RECRUITS IS LET INTO THE MILL CELLAR FOR THE GNAWLER (The First Adventure).
--
-- STATUS: supabase/migration-notes/3021-party-cellar-door.sql.json (STAGED).
-- Tyler, 2026-12-25: "introduce the 3 recruits to fight gnawler". A lone hero's Cellar ends at Level 5 with the spiders, the recruits come at
-- Level 5, and the four go back down for the last room. The door (hr_hunt_admit) refuses a hero at the ground's ends_at_level (5) or over; a hero
-- in a party of two or more is let in until Level 8 (src/data/hunt-grounds.js partyEndsAtLevel). Which room is played, and that the hunt ends when
-- its last room is cleared, are the engine's (src/core/hunt/pull-cycle.js partyRoom), so the Cellar is still one trip and never a farm.
--   hr_hunt_admit  spliced at its one `outgrown` test; hr_party_cellar_level(user, slot, hunt) answers the Level the door shuts at.
-- EXPLOIT SURFACE: none new. The party is read from hunt_party_members, never from the client; no gold, item or XP moves here.
-- REVERSIBLE: put `g.ends_at_level` back in hr_hunt_admit's two reads and drop hr_party_cellar_level.
-- ═════════════════════════════════════════════════════════════════════════════
do $pre$
begin
  if to_regprocedure('public.hr_hunt_admit(uuid,integer,text)') is null or to_regclass('public.hunt_party_members') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_hunt_grounds' and column_name = 'ends_at_level') then
    raise exception 'party-cellar-door: hr_hunt_admit, hunt_party_members or hr_hunt_grounds.ends_at_level is missing'; end if;
end $pre$;

create or replace function public.hr_party_cellar_level(p_user uuid, p_slot integer, p_hunt text)
returns integer language sql stable set search_path = public, pg_catalog as $fn$
  -- the Level a ground that ends at one shuts its door at: its own, and 8 in the Mill Cellar for a hero whose party is two or more and who has not
  -- beaten the Gnawler yet (Tyler 2026-12-25: the Cellar is the tutorial's, never a hunt to pick again)
  select case when g.hunt_id = 'mill_cellar' and (select count(*) from public.hunt_party_members m
                where m.party_id = (select me.party_id from public.hunt_party_members me where me.user_id = p_user and me.slot = p_slot)) > 1
                and public.hr_title_kills(p_user, p_slot, array['gnawler']) = 0
              then greatest(g.ends_at_level, 8) else g.ends_at_level end
    from public.hr_hunt_grounds g where g.hunt_id = p_hunt;
$fn$;
revoke all on function public.hr_party_cellar_level(uuid, integer, text) from public, anon, authenticated, service_role;

do $splice$
declare v_def text; r record;
begin
  v_def := pg_get_functiondef('public.hr_hunt_admit(uuid,integer,text)'::regprocedure);
  if position('hr_party_cellar_level' in v_def) > 0 then return; end if;
  for r in select * from (values
    ('public.hr_level_of(p_user, p_slot) >= g.ends_at_level)', 'public.hr_level_of(p_user, p_slot) >= public.hr_party_cellar_level(p_user, p_slot, p_hunt))'),
    ('''level'', (select g.ends_at_level from public.hr_hunt_grounds g where g.hunt_id = p_hunt)', '''level'', public.hr_party_cellar_level(p_user, p_slot, p_hunt)')) x(was, now) loop
    if (length(v_def) - length(replace(v_def, r.was, ''))) / length(r.was) <> 1 then
      raise exception 'party-cellar-door: hr_hunt_admit does not hold its anchor once: %', r.was; end if;
    v_def := replace(v_def, r.was, r.now);
  end loop;
  execute v_def;
end $splice$;

-- ── SELF-CHECK (executed; every probe row rolled back) ────────────────────
do $$
declare v_u uuid := gen_random_uuid(); v_party uuid; v jsonb; v_xp bigint;
begin
  begin
    insert into auth.users (id) values (v_u);
    insert into public.hr_access_allowlist (user_id, note) values (v_u, '3021 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character__as(0, 'tank');
    if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY: the probe hero answered %', v; end if;
    for v_xp in 1..200000 by 250 loop
      update public.player_state set level_xp = v_xp where user_id = v_u and slot = 0;
      exit when public.hr_level_of(v_u, 0) >= 5;
    end loop;
    if public.hr_level_of(v_u, 0) <> 5 then raise exception 'VERIFY: the probe hero is not Level 5'; end if;
    v := public.hr_hunt_admit(v_u, 0, 'mill_cellar');
    if v->>'error' is distinct from 'outgrown' or (v->>'level')::int <> 5 then raise exception 'VERIFY: a lone Level 5 at the Cellar door answered %', v; end if;
    v := public.hr_recruit_company(null, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the recruit press answered %', v; end if;
    v_party := gen_random_uuid();
    if public.hr_party_cellar_level(v_u, 0, 'mill_cellar') <> 5 then raise exception 'VERIFY: a hero with no party is let past Level 5'; end if;
    insert into public.hunt_parties (id, hunt_id, leader_user, leader_slot, max_size) values (v_party, 'mill_cellar', v_u, 0, 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat) values (v_party, v_u, 0, 0), (v_party, v_u, 1, 1);
    v := public.hr_hunt_admit(v_u, 0, 'mill_cellar');
    if v is not null then raise exception 'VERIFY: a Level 5 party at the Cellar door answered %', v; end if;
    insert into public.player_progress (user_id, slot, kind, key, period_key, value) values (v_u, 0, 'stat', 'ev:kill_monster:gnawler', '', 1);
    v := public.hr_hunt_admit(v_u, 0, 'mill_cellar');
    if v->>'error' is distinct from 'outgrown' then raise exception 'VERIFY: a Level 5 party that beat the Gnawler is let back in: %', v; end if;
    if public.hr_party_cellar_level(v_u, 0, 'millrace_sewer') is not null then raise exception 'VERIFY: another ground has an exit'; end if;
    raise exception 'ROLLBACK_PROBE';
  exception when others then if sqlerrm <> 'ROLLBACK_PROBE' then raise; end if;
  end;
  raise notice 'party-cellar-door: a party is let into the Cellar to Level 7, a lone hero to Level 4';
end $$;
