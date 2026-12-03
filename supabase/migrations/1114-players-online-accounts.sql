-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1114-players-online-accounts.sql — THE ONLINE LINE COUNTS PLAYERS: the count of heroes also says how many ACCOUNTS
--   they belong to, so one player and three recruits read "1 player online" (OP-1, docs/design/redesign/12-targets.md section 20, designer;
--   QA pass 11 F8; lane/qa11-server, backend-architect, 2026-12-02).
--
-- STATUS: supabase/migration-notes/1114-players-online-accounts.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2027-05-05-players-online-by-activity.sql, whose four bodies it restates
--   (no later file writes them; §0 pins all four).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_players_online_counts(uuid[] default null) -> jsonb   same signature, grants (owner only), volatility and population. One new key,
--   'players': the distinct accounts among the heroes the same statement counts. 'n' and the seven lines are what they were.
-- hr_players_online_cache.players int not null default 0 (>= 0)   on the one row, written with the rest by the tick.
-- hr_players_online_refresh()   writes it. hr_players_online(int[])   answers 'players' beside 'online' and 'by'.
-- hr_social_poll(int, int[])    sends 'online_players' beside 'online' and 'online_by'; all three are null with no fresh count. Same
--   signature, grant, rate gate; its baseline note re-worded. No error is new.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- As 2027-05-05: one writer, the tick, under its own advisory lock; the poll reads one committed row by its key. Nothing to replay. A second
-- apply is byte-identical: the one-off reset (no answer until the next fire, 10 s) runs only as the column is made.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None. No verb, argument, grant or policy moves, no client writes, and nothing here is a value or a rank: one whole number, no name or id.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No row. 4 bytes on the one cache row, the same one update a fire (8,640 a day at any player count). The count keeps its three arms and
-- their indexes (hunt_sessions_one_open, player_state_playing, character_presence_seen_at): no new scan, join or index, one aggregate more
-- over the rows it already reads. MEASURED on the replayed chain (PGlite; its ms are not production's, its plans and buffers
-- are): 8,000 heroes on 2,000 accounts, 82,000 sessions, 4,200 heroes counted: 6,825 buffer hits before and after, the same seven index
-- and heap nodes, plus one in-memory sort of the 4,200 rows (19 to 22 ms before, 25 to 30 after, once a 10 s fire; count(distinct), nothing
-- spilled). The poll is the one-row read it was (§4(d) reads this transaction's own scan counters).
--
-- EDGE: none. RESIDUE: none.
-- REVERSIBLE: re-apply the four bodies from 2027-05-05 (their images are §0's pre pins; hr_players_online then keeps 2027-02-20's revoke);
--   the column is inert.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS ────────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: 2027-05-05's body on the replayed chain, or this file's own (a second apply).
do $mig$
declare v_md5 text; r record;
begin
  if to_regclass('public.hr_players_online_cache') is null or to_regclass('public.hunt_sessions_one_open') is null
     or to_regclass('public.player_state_playing') is null or to_regclass('public.character_presence_seen_at') is null then
    raise exception 'PRECONDITION: apply 2027-05-05-players-online-by-activity.sql first (the cache row and the count''s three indexes)'; end if;
  for r in select * from (values
    ('public.hr_players_online_counts(uuid[])', '7f50d98fa3cf5e4b042c22179d8d523f', '662c27b4bae5ec577ba3e07616730b42'),
    ('public.hr_players_online_refresh()', 'f6b2724687a0ca5e147001589cc31d65', 'e60dd0d6dabedbde39a944a53bef8ff2'),
    ('public.hr_players_online(integer[])', '2adf4edced94cebd6bcbcebc1e2a3ece', '935935fc1fc0bbb8104c1b572641f3d2'),
    ('public.hr_social_poll(integer,integer[])', '2a0ac0f4b72844534b5689be1c8bf3f4', '3611c1f3e69f0e9a61385419b285de38')
  ) p(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null then raise exception 'PIN: % is missing', r.sig; end if;
    if v_md5 is distinct from r.pre and v_md5 is distinct from r.post then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own (%): md5 % - another file moved it; restate from the new image',
        r.sig, r.pre, r.post, v_md5; end if;
  end loop;
end $mig$;

-- ── §1 THE ROW ───────────────────────────────────────────────────────────────
do $mig$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hr_players_online_cache' and column_name = 'players') then
    alter table public.hr_players_online_cache add column players integer not null default 0 check (players >= 0);
    -- a row that counted heroes alone is no answer (stale until the first fire)
    update public.hr_players_online_cache set at = '-infinity' where id;
  end if;
end $mig$;
comment on table public.hr_players_online_cache is
  '2026-11-07-players-online.sql; 2027-05-05-players-online-by-activity.sql; 1114-players-online-accounts.sql: ONE row, the heroes online (n), their breakdown by activity (n = the sum of the seven) and the accounts they belong to (players), written once a world tick fire by hr_players_online_refresh (hr_tick_cron_run) at `at`, read by hr_players_online (the social poll). Counts only, no name or id. Older than 60 s it is no answer.';

-- ── §2 THE COUNT AND ITS REFRESH ─────────────────────────────────────────────
create or replace function public.hr_players_online_counts(p_users uuid[] default null)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  -- BY-ACTIVITY (2027-05-05-players-online-by-activity.sql): THE ONE RULE of who is counted and on which line (the file's header).
  -- PLAYERS (1114-players-online-accounts.sql): 'players', the accounts those heroes belong to, from the same rows.
  c_online constant interval := interval '75 seconds';   -- open in a client: stamped within (hr_social_state's window)
  v jsonb;
begin
  select jsonb_build_object(
           'n',         count(*),
           'players',   count(distinct x.u),
           'hunting',   count(*) filter (where x.k = 'hunting'),
           'tower',     count(*) filter (where x.k = 'tower'),
           'gathering', count(*) filter (where x.k = 'gathering'),
           'crafting',  count(*) filter (where x.k = 'crafting'),
           'training',  count(*) filter (where x.k = 'training'),
           'hearth',    count(*) filter (where x.k = 'hearth'),
           'town',      count(*) filter (where x.k = 'town'))
    into v
    -- THREE DISJOINT ARMS, each source read once, all in this statement's one snapshot: a character is in exactly one (an open
    -- session is one a character, hunt_sessions_one_open; a job excludes an open session; a stamp needs idle and no session).
    from (-- (1) AN OPEN SESSION: its ground says the line (the instance's mode, frozen by the server at its start)
          select case when t.hunt_id is not null then 'training'
                      when i.session_mode = 'tower' then 'tower'
                      else 'hunting' end as k, h.user_id as u
            from public.hunt_sessions h
            left join public.hunt_instances i on i.id = h.instance_id
            left join public.hr_training_grounds t on t.hunt_id = h.hunt_id
           where h.ended_at is null and (p_users is null or h.user_id = any (p_users))
          union all
          -- (2) A JOB: a pointer other than idle, no open session (a pointer this file does not name counts in town, never dropped)
          select case when ps.active_kind = 'combat' then 'hunting'
                      when ps.active_kind = 'gather' then 'gathering'
                      when ps.active_kind = 'artisan' and a.req_skill = 'inner_flame' then 'hearth'
                      when ps.active_kind = 'artisan' then 'crafting'
                      else 'town' end, ps.user_id
            from public.player_state ps
            left join public.hr_activities a on a.kind = ps.active_kind and a.activity_id = ps.active_id
           where ps.active_kind <> 'idle' and (p_users is null or ps.user_id = any (p_users))
             and not exists (select 1 from public.hunt_sessions h2 where h2.user_id = ps.user_id and h2.slot = ps.slot and h2.ended_at is null)
          union all
          -- (3) OPEN IN A CLIENT: a stamp inside the window, idle, no open session, not appearing offline
          select 'town', cp.user_id
            from public.character_presence cp
            join public.player_state ps on ps.user_id = cp.user_id and ps.slot = cp.slot
           where cp.seen_at > now() - c_online and cp.seen_at <= now() + interval '60 seconds'
             and ps.active_kind = 'idle' and not ps.presence_quiet and (p_users is null or cp.user_id = any (p_users))
             and not exists (select 1 from public.hunt_sessions h3 where h3.user_id = cp.user_id and h3.slot = cp.slot and h3.ended_at is null)
         ) x(k, u);
  return v;
end $fn$;

create or replace function public.hr_players_online_refresh()
returns void language plpgsql set search_path = public, pg_catalog as $fn$
declare v jsonb;
begin
  -- BY-ACTIVITY (2027-05-05-players-online-by-activity.sql): the world tick's one write of the count (hr_tick_cron_run, once a fire).
  -- PLAYERS (1114-players-online-accounts.sql): and the accounts.
  v := public.hr_players_online_counts(null);
  update public.hr_players_online_cache c
     set n = (v->>'n')::int, players = (v->>'players')::int, hunting = (v->>'hunting')::int, tower = (v->>'tower')::int, gathering = (v->>'gathering')::int,
         crafting = (v->>'crafting')::int, training = (v->>'training')::int, hearth = (v->>'hearth')::int, town = (v->>'town')::int,
         at = now()
   where c.id;
end $fn$;

-- ── §3 THE POLL'S HALF ───────────────────────────────────────────────────────
create or replace function public.hr_players_online(p_slots int[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  -- PLAYERS-ONLINE (2026-11-07-players-online.sql); BY-ACTIVITY (2027-05-05-players-online-by-activity.sql): the count is the world
  -- tick's (hr_players_online_refresh, once a fire); this verb stamps the caller's open heroes and reads one row.
  -- PLAYERS (1114-players-online-accounts.sql): 'players', the accounts, from that row.
  c_floor  constant interval := interval '20 seconds';   -- one stamp per character per floor
  c_stale  constant interval := interval '60 seconds';   -- an older count is no answer (six fires missed: the tick is down)
  v_uid uuid := auth.uid();
  v_c   public.hr_players_online_cache%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slots is not null and (cardinality(p_slots) > 8 or exists (select 1 from unnest(p_slots) s where s is null or s < 0 or s > 32)) then
    return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if not public.hr_rate_ok(v_uid, 'online', 6, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- The caller's OWN characters only (a player_state row), never a slot it does not hold.
  if p_slots is not null and cardinality(p_slots) > 0 then
    insert into public.character_presence as cp (user_id, slot, seen_at)
      select ps.user_id, ps.slot, now() from public.player_state ps where ps.user_id = v_uid and ps.slot = any (p_slots)
    on conflict (user_id, slot) do update set seen_at = excluded.seen_at
      where cp.seen_at < now() - c_floor or cp.seen_at > now() + interval '60 seconds';
  end if;
  -- ONE ROW, by its key: no count here, no lock, no write.
  select * into v_c from public.hr_players_online_cache c where c.id;
  if not found or v_c.at < now() - c_stale then return jsonb_build_object('ok', false, 'error', 'count_stale'); end if;
  return jsonb_build_object('ok', true, 'online', v_c.n, 'players', v_c.players,
    'by', jsonb_build_object('hunting', v_c.hunting, 'tower', v_c.tower, 'gathering', v_c.gathering, 'crafting', v_c.crafting,
                             'training', v_c.training, 'hearth', v_c.hearth, 'town', v_c.town));
end $$;

create or replace function public.hr_social_poll(p_slot int, p_slots int[])
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_uid uuid := auth.uid(); v_state jsonb; v_count jsonb;
begin
  -- SOCIAL-POLL (2027-02-17-social-poll.sql): both answers, one request; a refused read asks no count.
  -- BY-ACTIVITY (2027-05-05-players-online-by-activity.sql): `online` is the total, `online_by` its lines; both null with no fresh count.
  -- PLAYERS (1114-players-online-accounts.sql): `online_players`, the accounts; null with them.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if not public.hr_rate_ok(v_uid, 'social:poll', 10, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_state := public.hr_social_state(p_slot);
  if v_state->>'ok' is distinct from 'true' then return v_state; end if;
  v_count := public.hr_players_online(p_slots);
  return v_state || jsonb_build_object('online', case when v_count->>'ok' = 'true' then v_count->'online' end,
                                       'online_players', case when v_count->>'ok' = 'true' then v_count->'players' end,
                                       'online_by', case when v_count->>'ok' = 'true' then v_count->'by' end);
end $$;

-- ── THE GRANTS (unchanged) ───────────────────────────────────────────────────
revoke execute on function public.hr_players_online_counts(uuid[]) from public, anon, authenticated, service_role;
revoke execute on function public.hr_players_online_refresh() from public, anon, authenticated, service_role;
revoke execute on function public.hr_players_online(int[]) from public, anon, authenticated, service_role;
revoke execute on function public.hr_social_poll(integer, integer[]) from public, anon, service_role;
grant  execute on function public.hr_social_poll(integer, integer[]) to authenticated;

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_social_poll';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_social_poll', 'p_slot integer, p_slots integer[]', 'authenticated',
   'added 2027-02-17: hr_social_state and hr_players_online answered in one request (their rate limits, floors and access check unchanged); 2027-05-05: online is every character playing or open, online_by its lines by activity, both read from the one row the world tick writes; 1114: online_players, the accounts they belong to, from that row; counts only; moves no value');

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the shape and the grants; (b) one account's two heroes (one hunting, one feeding the Hearth, the game closed) are one player, a
--     second account's open hero another, an idle appear-offline hero's account nobody, and the old keys read what they read; (c) the
--     refresh writes it; (d) the poll sends it beside the rest, from the one row (no hunt scan); a stale row answers null for all three;
--     the answer holds exactly its keys.
do $chk$
declare
  c_u constant uuid[] := array['000000d9-0000-4000-a000-000011140001', '000000d9-0000-4000-a000-000011140002', '000000d9-0000-4000-a000-000011140003']::uuid[];
  v jsonb; v_want jsonb; v_role text; v_fn text; v_hunt text; v_flame text; i int; v_c public.hr_players_online_cache%rowtype; v_hs bigint; v_was jsonb;
begin
  -- (a)
  if (select data_type || ' ' || is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'hr_players_online_cache' and column_name = 'players')
     is distinct from 'integer NO' then raise exception 'players-online-accounts §4(a): the cache''s players column is missing or nullable'; end if;
  if (select count(*) from public.hr_players_online_cache) <> 1 then raise exception 'players-online-accounts §4(a): the cache is not one row'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach v_fn in array array['public.hr_players_online_counts(uuid[])', 'public.hr_players_online_refresh()', 'public.hr_players_online(integer[])'] loop
      if has_function_privilege(v_role, v_fn, 'execute') then raise exception 'players-online-accounts §4(a): % runs %', v_role, v_fn; end if;
    end loop;
    if has_table_privilege(v_role, 'public.hr_players_online_cache', 'insert,update,delete') or (v_role <> 'service_role' and has_table_privilege(v_role, 'public.hr_players_online_cache', 'select')) then
      raise exception 'players-online-accounts §4(a): % reaches the cache row', v_role; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_social_poll(integer,integer[])', 'execute')
     or has_function_privilege('anon', 'public.hr_social_poll(integer,integer[])', 'execute') then
    raise exception 'players-online-accounts §4(a): hr_social_poll''s grants are wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);

  select to_jsonb(c) into v_was from public.hr_players_online_cache c where c.id;
  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id)
       and not exists (select 1 from public.hr_ground_session_modes m where m.hunt_id = g.hunt_id and m.mode_id <> 'hunt')
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    select a.activity_id into v_flame from public.hr_activities a where a.kind = 'artisan' and a.req_skill = 'inner_flame' order by a.activity_id limit 1;
    if v_hunt is null or v_flame is null then raise exception 'players-online-accounts §4: CONTROL: ground %, Hearth fuel %', v_hunt, v_flame; end if;
    for i in 1 .. 3 loop
      insert into auth.users (id) values (c_u[i]) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (c_u[i], 'Probe Player ' || chr(64 + i)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (c_u[i], 'players-online-accounts §4 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u[i], 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'players-online-accounts §4: CONTROL: hr_create_character refused: %', v; end if;
    end loop;
    -- A's second hero, its slot owned the way a buyer owns it
    insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values (c_u[1], 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing;
    perform set_config('request.jwt.claim.sub', c_u[1]::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u[1], 'role', 'authenticated')::text, true);
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'players-online-accounts §4: CONTROL: A''s second hero refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = any (c_u);
    -- A0 hunts and A1 feeds the Hearth with the game closed; B is open in town; C is open and appears offline
    delete from public.hr_rate_counters where user_id = any (c_u);
    v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, '000000d9-0000-4000-a000-000011140101'::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'players-online-accounts §4: CONTROL: entering % answered %', v_hunt, v; end if;
    update public.player_state set active_kind = 'artisan', active_id = v_flame, active_left = 3, active_since = now(), accrued_to = now() where user_id = c_u[1] and slot = 1;
    for i in 2 .. 3 loop
      perform set_config('request.jwt.claim.sub', c_u[i]::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u[i], 'role', 'authenticated')::text, true);
      perform public.hr_players_online(array[0]);
    end loop;
    update public.player_state set presence_quiet = true where user_id = c_u[3] and slot = 0;

    -- (b) ★ two heroes of one account are one player; an account nobody counts is none
    v_want := jsonb_build_object('n', 3, 'players', 2, 'hunting', 1, 'tower', 0, 'gathering', 0, 'crafting', 0, 'training', 0, 'hearth', 1, 'town', 1);
    v := public.hr_players_online_counts(c_u);
    if v is distinct from v_want then raise exception 'players-online-accounts §4(b): the probes count %, wanted %', v, v_want; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u[1] and slot = 1;
    v_want := v_want || jsonb_build_object('n', 2, 'hearth', 0);
    if public.hr_players_online_counts(c_u) is distinct from v_want then
      raise exception 'players-online-accounts §4(b): one of the account''s heroes stopped: %, wanted %', public.hr_players_online_counts(c_u), v_want; end if;
    perform public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.user_id = c_u[1] and h.ended_at is null;
    v_want := v_want || jsonb_build_object('n', 1, 'players', 1, 'hunting', 0);
    if public.hr_players_online_counts(c_u) is distinct from v_want then
      raise exception 'players-online-accounts §4(b): an account with nobody playing is still a player: %, wanted %', public.hr_players_online_counts(c_u), v_want; end if;
    if (public.hr_players_online_counts(array[c_u[3]])) <> jsonb_build_object('n', 0, 'players', 0, 'hunting', 0, 'tower', 0, 'gathering', 0, 'crafting', 0, 'training', 0, 'hearth', 0, 'town', 0) then
      raise exception 'players-online-accounts §4(b): nobody online counts %', public.hr_players_online_counts(array[c_u[3]]); end if;

    -- (c) ★ the refresh writes it, with the heroes it belongs to
    update public.hr_players_online_cache set n = 0, players = 0, hunting = 0, tower = 0, gathering = 0, crafting = 0, training = 0, hearth = 0, town = 0, at = '-infinity' where id;
    v := public.hr_players_online_counts(null);
    perform public.hr_players_online_refresh();
    select * into v_c from public.hr_players_online_cache where id;
    if v_c.at is distinct from now() or v_c.players < 1 or v_c.players is distinct from (v->>'players')::int or v_c.n is distinct from (v->>'n')::int or v_c.players > v_c.n then
      raise exception 'players-online-accounts §4(c): the refresh wrote %, the count reads %', to_jsonb(v_c), v; end if;

    -- (d) ★ the poll sends it, from the one row; a sentinel the count never made proves where it was read
    update public.hr_players_online_cache set players = 4321 where id;
    perform set_config('request.jwt.claim.sub', c_u[2]::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_u[2], 'role', 'authenticated')::text, true);
    delete from public.hr_rate_counters where user_id = any (c_u);
    select coalesce(sum(coalesce(s.seq_scan, 0) + coalesce(s.idx_scan, 0)), 0) into v_hs from pg_stat_xact_user_tables s where s.relid = 'public.hunt_sessions'::regclass;
    v := public.hr_social_poll(0, array[0]);
    if coalesce(v->>'ok', '') <> 'true' or v->'online_players' is distinct from to_jsonb(4321) or (v->>'online')::int is distinct from v_c.n or v->'online_by' is null then
      raise exception 'players-online-accounts §4(d): the poll answered % / % / %', v->'online', v->'online_players', v->'online_by'; end if;
    if (select coalesce(sum(coalesce(s.seq_scan, 0) + coalesce(s.idx_scan, 0)), 0) from pg_stat_xact_user_tables s where s.relid = 'public.hunt_sessions'::regclass) <> v_hs then
      raise exception 'players-online-accounts §4(d): the poll read the hunts (it must read one row)'; end if;
    delete from public.hr_rate_counters where user_id = any (c_u);
    if (select array_agg(x order by x) from jsonb_object_keys(public.hr_players_online(null)) x) is distinct from array['by', 'ok', 'online', 'players'] then
      raise exception 'players-online-accounts §4(d): the answer carries more or less than the counts: %', public.hr_players_online(null); end if;
    update public.hr_players_online_cache set at = now() - interval '61 seconds' where id;
    v := public.hr_social_poll(0, array[0]);
    if coalesce(v->>'ok', '') <> 'true' or v->'online' <> 'null'::jsonb or v->'online_by' <> 'null'::jsonb or not (v ? 'online_players') or v->'online_players' <> 'null'::jsonb then
      raise exception 'players-online-accounts §4(d): the poll on a stale count answered % / % / %', v->'online', v->'online_players', v->'online_by'; end if;
    raise exception using errcode = 'HRP14', message = 'players-online-accounts §4 complete - rolling back';
  exception when sqlstate 'HRP14' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  if exists (select 1 from auth.users where id = any (c_u)) or exists (select 1 from public.player_state where user_id = any (c_u))
     or exists (select 1 from public.character_presence where user_id = any (c_u)) or exists (select 1 from public.hunt_sessions where user_id = any (c_u))
     or (select to_jsonb(c) from public.hr_players_online_cache c where c.id) is distinct from v_was then
    raise exception 'players-online-accounts §4: LEAKED a probe row or the cache row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'players-online-accounts §4 OK: the accounts of the heroes counted, written by the tick''s refresh, sent by the poll beside them';
end $chk$;
