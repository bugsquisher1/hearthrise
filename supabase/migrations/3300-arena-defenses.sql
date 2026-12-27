-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3300-arena-defenses.sql — THE ARENA: A PLAYER SEES WHO CHALLENGED THEM (claude/project-thread-nigdgf, 2026-12-27).
--
-- STATUS: supabase/migration-notes/3300-arena-defenses.sql.json (STAGED until the Coordinator applies it). One transaction by the apply tool;
-- never begin/commit here. Ends with its §4 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-435, a reader's half of the ladder. It moves no rating.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- A ranked fight changes two ratings, and only the account that pressed Fight kept it: the one that was met saw its rating move and never by whom.
--
-- ── WHAT ────────────────────────────────────────────────────────────────────
-- §1 arena_fights learns whom a ranked fight met (`met`) and that account's rating before and after. One row for both sides, no copy.
-- §2 hr_arena_put (3201's body) fills the three from the row hr_arena_ranked_put just logged, under both accounts' locks, and keeps a fight while it is among
--    the newest ten its account began or the newest ten its opponent was challenged to. A fight against a house party, and all practice, meets nobody.
-- §3 hr_arena (3200's body) also answers `met`: the caller's newest ten of those, its own rating in them, `side` 1 saying which party is its own.
--
-- ── WHAT A PLAYER CAN REACH ─────────────────────────────────────────────────
-- Of the challenger it is told what the challenger is told of it: hero names, looks, weapons and targets. No account, slot or rating of the other side, and
-- nothing of an account hidden since. It names nothing: the rows are its own by `met`. Every arena read and write keeps its gate, rate and grants.
-- An account that goes takes the fights it began with it and is cleared from the ones that met it. REVERSIBLE: re-run 3201's hr_arena_put and 3200's hr_arena.
-- COST: at most ten more rows a read, off an index; the prune looks at the two accounts' rows alone.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 ──
do $$
begin
  if to_regprocedure('public.hr_arena_ranked_put(uuid,jsonb,jsonb,jsonb,uuid)') is null then raise exception '3300 PRECONDITION: 3201-arena-ladder.sql first'; end if;
end $$;

-- ── §1 WHOM A FIGHT MET ─────────────────────────────────────────────────────
alter table public.arena_fights add column if not exists met uuid references auth.users(id) on delete set null;
alter table public.arena_fights add column if not exists met_was integer;
alter table public.arena_fights add column if not exists met_now integer;
create index if not exists arena_fights_met_at on public.arena_fights (met, at desc) where met is not null;
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('arena_fights', 'user_id', 'fk', 'own', '{}', '{met,met_was,met_now}', 'Theirs. Goes with the account by its foreign key. The opponents'' hero names in it go within 14 days.'),
  ('arena_fights', 'met', 'fk', 'no', '{}', '{}', 'Another account''s ranked fight against this one''s party. The link is cleared when this account goes.')
  on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also, redact = excluded.redact, why = excluded.why;

-- ── §2 THE WRITE: 3201-arena-ladder.sql's body ──
create or replace function public.hr_arena_put(p_user uuid, p_party jsonb, p_fight jsonb, p_idem uuid default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_keep constant int := 10; v_again jsonb; v_id uuid; v_at timestamptz; v_rank jsonb; v_met uuid; v_met_was int; v_met_now int; v_role text := coalesce(nullif(current_setting('role', true), 'none'), session_user);
begin
  -- ARENA (3200-arena.sql): the party that fought and the fight as the engine judged it. No value moves.
  if v_role in ('anon', 'authenticated', 'service_role', 'hr_tick') then raise exception 'hr_arena_put: not callable by %', v_role using errcode = '42501'; end if;
  if p_user is null or not public.hr_feature_on('arena', p_user) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  -- a ranked fight changes two accounts: both locks at once, in one order whoever asks
  perform pg_advisory_xact_lock(hashtextextended('hr:arena:' || u::text, 0)) from (select distinct x.u from (values (p_user), ((select r.user_id from public.arena_ranks r
    where p_fight->>'mode' = 'ranked' and r.id = (p_fight#>>'{ranked,foe}')::uuid))) x(u) where x.u is not null order by x.u) z;
  -- the same press judged while this one played: that fight stands
  if p_idem is not null then
    select f.fight || jsonb_build_object('id', f.id, 'at', round(extract(epoch from f.at) * 1000)::bigint) into v_again from public.arena_fights f where f.user_id = p_user and f.idem = p_idem;
    if v_again is not null then return jsonb_build_object('ok', true, 'again', v_again); end if;
  end if;
  if p_fight->>'mode' = 'ranked' then   -- 3201-arena-ladder.sql: the rating both parties leave with goes into the fight
    v_rank := public.hr_arena_ranked_put(p_user, p_party, p_fight, p_fight->'ranked', p_idem);
    if v_rank->'ok' <> 'true'::jsonb then return v_rank; end if;
    p_fight := p_fight || jsonb_build_object('ranked', v_rank - 'ok');
    -- 3300-arena-defenses.sql: whose party was met, and what the fight did to that account's rating, off the row just logged
    select l.foe_id, l.foe_was, l.foe_now into v_met, v_met_was, v_met_now from public.arena_rank_log l where l.user_id = p_user order by l.id desc limit 1;
  end if;
  insert into public.arena_parties (user_id, heroes, after) values (p_user, p_party->'heroes', p_party->>'after')
    on conflict (user_id) do update set heroes = excluded.heroes, after = excluded.after, saved_at = now();
  -- never two at one instant, so the newest is the last one judged
  v_at := greatest(clock_timestamp(), (select max(x.at) + interval '1 millisecond' from public.arena_fights x where x.user_id = p_user));
  insert into public.arena_fights (user_id, mode, fight, at, idem, met, met_was, met_now) values (p_user, p_fight->>'mode', p_fight, v_at, p_idem, v_met, case when v_met is not null then v_met_was end, case when v_met is not null then v_met_now end) returning id into v_id;
  -- 3300-arena-defenses.sql: a fight stays while it is among the newest ten its account began or the newest ten the account it met was challenged to
  delete from public.arena_fights f where f.id in (select x.id from public.arena_fights x where (x.user_id = p_user or x.met = v_met)
      and x.id not in (select o.id from public.arena_fights o where o.user_id = x.user_id order by o.at desc limit c_keep)
      and (x.met is null or x.id not in (select o.id from public.arena_fights o where o.met = x.met order by o.at desc limit c_keep)) for update of x skip locked);
  return jsonb_build_object('ok', true, 'ranked', p_fight->'ranked', 'id', v_id, 'at', round(extract(epoch from v_at) * 1000)::bigint);
end $fn$;

-- ── §3 THE PLAYER'S READ: 3200-arena.sql's body ──
create or replace function public.hr_arena()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_pool constant int := 200; c_shown constant int := 3; c_met constant int := 10; v_uid uuid := auth.uid(); v_party jsonb; v_foes jsonb := '[]'::jsonb; v_people jsonb; v_fights jsonb; v_met jsonb; r record;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rpc_gate('hunt_read') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- ARENA (3200-arena.sql): this account's party and fights, and three other saved parties by their opaque ids.
  if not public.hr_feature_on('arena', v_uid) then return jsonb_build_object('ok', false, 'error', 'feature_off'); end if;
  select jsonb_build_object('heroes', a.heroes, 'after', a.after) into v_party from public.arena_parties a where a.user_id = v_uid;
  for r in select z.* from (select a.* from public.arena_parties a where a.user_id <> v_uid and public.hr_arena_shown(a.user_id) order by a.saved_at desc limit c_pool) z order by random() limit c_shown loop
    v_people := public.hr_arena_people(r.user_id, r.heroes);
    if v_people is not null then
      v_foes := v_foes || jsonb_build_array(jsonb_build_object('id', r.id, 'people', v_people, 'weapons', (select jsonb_agg(h.v->'weapon' order by h.i) from jsonb_array_elements(r.heroes) with ordinality h(v, i))));
    end if;
  end loop;
  select coalesce(jsonb_agg(f.fight || jsonb_build_object('id', f.id, 'at', round(extract(epoch from f.at) * 1000)::bigint) order by f.at desc), '[]'::jsonb) into v_fights
    from (select x.* from public.arena_fights x where x.user_id = v_uid order by x.at desc limit c_met) f;   -- (older ones may be kept for the account they met)
  -- 3300-arena-defenses.sql: the ranked fights others brought to this account's party, with this account's own rating in them; its party is side 1
  select coalesce(jsonb_agg(f.fight || jsonb_build_object('id', f.id, 'at', round(extract(epoch from f.at) * 1000)::bigint, 'side', 1, 'ranked', jsonb_build_object('was', f.met_was, 'now', f.met_now)) order by f.at desc), '[]'::jsonb) into v_met
    from (select x.* from public.arena_fights x where x.met = v_uid and x.mode = 'ranked' and public.hr_arena_shown(x.user_id) order by x.at desc limit c_met) f;
  return jsonb_build_object('ok', true, 'party', v_party, 'opponents', v_foes, 'fights', v_fights, 'met', v_met);
end $fn$;

revoke all on function public.hr_arena_put(uuid, jsonb, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.hr_arena() from public, anon, authenticated, service_role;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then grant execute on function public.hr_arena_put(uuid, jsonb, jsonb, uuid) to hr_engine; end if;
end $$;
grant execute on function public.hr_arena() to authenticated;
update public.hr_client_rpc_baseline set note = 'added 3200-arena.sql: the caller''s own arena party and last ten fights, and three other saved parties by opaque id (hero names, looks, weapons); since 3300 also the last ten ranked fights others brought to its party; a read, on the hunt_read gate, behind arena'
  where grantee = 'authenticated' and proname = 'hr_arena';

-- ── §4 SELF-CHECK (every probe row rolls back) ──────────────────────────────
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000330001'; v_o constant uuid := '000000c0-0000-4000-a000-000000330002';
  c_four constant jsonb := '[{"slot":0,"weapon":"shield","target":"leader"},{"slot":1,"weapon":"sword","target":"leader"},{"slot":2,"weapon":"ranged","target":"healer"},{"slot":3,"weapon":"restoration","target":"nearest"}]';
  c_party constant jsonb := jsonb_build_object('heroes', c_four, 'after', 'nearest'); v jsonb; v_id uuid; v_p uuid; i int;
begin
  begin
    foreach v_p in array array[v_u, v_o] loop
      insert into auth.users (id) values (v_p) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_p, '3300 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_p::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'arena-defenses harness: hr_create_character refused: %', v; end if;
    end loop;
    insert into public.player_state (user_id, slot) select u, s from unnest(array[v_u, v_o]) u, generate_series(1, 3) s on conflict do nothing;
    update public.hr_feature_switches set scope = 'accounts', accounts = array[v_u, v_o] where switch_id = 'arena';
    -- (a) a house party meets nobody; the other account's fight against this one is told to this one, with this one's rating
    v := public.hr_arena_put(v_u, c_party, '{"mode":"ranked","seed":"a","winner":0,"ranked":{"house":"weighhouse","rating":1000}}');
    select r.id into v_id from public.arena_ranks r where r.user_id = v_u and r.season = public.hr_arena_season();
    v := public.hr_arena_put(v_o, c_party, jsonb_build_object('mode', 'ranked', 'seed', 'b', 'winner', 1, 'ranked', jsonb_build_object('foe', v_id)));
    if v->'ok' <> 'true' or v::text like '%met%' then raise exception 'arena-defenses §4(a): the challenger reads %', left(v::text, 300); end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_arena();
    if jsonb_array_length(v->'fights') <> 1 or jsonb_array_length(v->'met') <> 1 or v#>>'{met,0,seed}' <> 'b' or v#>>'{met,0,side}' <> '1' or v#>'{met,0,ranked}' <> '{"was":1016,"now":1020}' or v::text like '%' || v_o::text || '%' then
      raise exception 'arena-defenses §4(a): the one that was met reads %', left(v::text, 600); end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_arena()->'met' <> '[]' then raise exception 'arena-defenses §4(a): the challenger is told it was challenged'; end if;
    -- (b) ten practice fights later the challenger's list has moved on, and the fight still stands for the one that was met
    for i in 1..10 loop perform public.hr_arena_put(v_o, c_party, '{"mode":"duel","seed":"c","winner":0}'); end loop;
    if (select count(*) from public.arena_fights where user_id = v_o) <> 11 or exists (select 1 from public.arena_fights where user_id = v_o and mode = 'duel' and met is not null) then raise exception 'arena-defenses §4(b): % fights are kept', (select count(*) from public.arena_fights where user_id = v_o); end if;
    -- (c) a challenger hidden since is not told of; one that is gone takes the fight along
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into public.hr_lb_hidden (user_id, slot, reason, note) values (v_o, null, 'banned', '3300 probe');
    if public.hr_arena()->'met' <> '[]' then raise exception 'arena-defenses §4(c): a hidden account is told of'; end if;
    raise exception using errcode = 'HR330', message = 'arena-defenses self-check complete - rolling back';
  exception when sqlstate 'HR330' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'arena-defenses: a probe row leaked'; end if;
  if has_function_privilege('authenticated', 'public.hr_arena_put(uuid,jsonb,jsonb,uuid)', 'execute') or not has_function_privilege('authenticated', 'public.hr_arena()', 'execute') or has_function_privilege('anon', 'public.hr_arena()', 'execute') then
    raise exception 'arena-defenses §4(d): the grants moved'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'arena defenses: the one that was met is told, by whom and at what rating; all green';
end $chk$;
