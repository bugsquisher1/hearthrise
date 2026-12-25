-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2571-hunt-check-door.sql — AN OPEN PAGE'S ROUTINE HUNT CHECK, ANSWERED BY THE DATABASE
--   (owner, 2026-12-24: the server at about $0.50 a month for each daily player; server load and cost)
--
-- STATUS: supabase/migration-notes/2571-hunt-check-door.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): no value moves; a new client door on the look-ahead's seeds, for the caller's own hunt alone.
-- ORDER: after 1618-hunt-look-ahead.sql and 1060-watched-stamp.sql. Before the page that calls it (a page without it asks the engine).
--
-- WHY. A page watching a hunt asks the engine every 16 s. Since 1618 most of those asks run nothing: the database already holds the run to the
--   next save, and the engine only cuts the asked instant out of it (hunt-look.js checkFrom). Each is still a paid call to the hunting server,
--   and they are most of the calls an open page makes.
-- WHAT. hr_hunt_check(p_slot, p_have): that same answer, cut here. Exactly the engine's `check` road (hr_hunt_look): the stored run must be of
--   the instance's own save (world_swing and signature), past the 15 s floor and before the first thing due. The body is the engine's own, to
--   the key (hunt-settle.js confirmedAs + index.ts hunterAnswer; tests/hunt-check-door.mjs plays both). Anything else (nothing stored, something
--   due, a version the page does not hold whole, no hunt) answers {ok, ask: 'engine'}: the page asks the engine, which reads and saves as ever.
-- WHAT IT TELLS. What the engine's check tells the same caller, 16 combat seeds (32 s, HUNT_TUNING.liveSeeds) and never more: the stored row holds
--   the whole run, so it is never handed out. `ask` says only that this check is not stored, which the engine's answer a moment later says too.
-- THE BUDGET is the engine's own (hr_rate_gate `accrue`, 30 a minute a hero, one counter for both doors), so a page can't ask twice as much.
-- THE WATCHED STAMP (1060): its body moves to hr_hunt_watch_set, which nobody may call; hr_hunt_watch_note keeps its name, its refusal and its
--   answer. Both doors stamp the caller's own hero.
-- REVERSIBLE: drop function public.hr_hunt_check(int, bigint) and its baseline row (the page then asks the engine), restate hr_hunt_watch_note
--   from 1060-watched-stamp.sql and drop hr_hunt_watch_set.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE WATCHED STAMP, ITS BODY APART FROM ITS DOOR ──────────────────
create or replace function public.hr_hunt_watch_set(p_user uuid, p_slot integer)
 returns boolean language plpgsql security definer set search_path to 'public', 'pg_catalog'
as $function$
-- HUNT-CHECK-DOOR (2571-hunt-check-door.sql): 1060-watched-stamp.sql's body, word for word. Internal: its two callers name the caller's own hero.
declare
  v_s    public.hunt_sessions%rowtype;
  v_xp   bigint;
  v_t    public.hunt_session_tally%rowtype;
  v_k    text;
  v_sx   bigint;
  v_m    jsonb;
begin
  select * into v_s from public.hunt_sessions s where s.user_id = p_user and s.slot = p_slot and s.ended_at is null;   -- hunt_sessions_one_open
  if not found then return false; end if;
  select greatest(0, coalesce(ps.level_xp, 0)) into v_xp from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
  if not found then return false; end if;
  select * into v_t from public.hunt_session_tally t where t.session_id = v_s.id;
  -- THE SKILL THIS SESSION TRAINS (away-recap.js trainedSkillOf): a yard session's own, else the yard its plan goes on to (the
  -- `hunt_after` section's `now`: the session's frozen choice, the rule's default when it has none)
  select g.skill into v_k from public.hr_training_grounds g where g.hunt_id = v_s.hunt_id;
  if v_k is null and v_s.after_skill is not null and exists (
       select 1 from public.hr_hunt_after_choices c
        where c.runs = 'training' and c.choice = coalesce(v_s.after_choice, (select r.default_choice from public.hr_hunt_after_rule r where r.id))) then
    v_k := v_s.after_skill;
  end if;
  if v_k is not null then
    select k.xp into v_sx from public.player_skills k where k.user_id = p_user and k.slot = p_slot and k.skill_id = v_k;
  end if;
  v_m := jsonb_build_object('s', v_s.id, 'at', floor(extract(epoch from now()) * 1000)::bigint, 'h', v_s.hunt_id,
                            'xp', v_xp, 'lv', public.hr_char_level(v_xp))
      || case when v_t.session_id is not null
              then jsonb_build_object('gold', v_t.coins + v_t.cover_gold, 'sp', v_t.supply_gold, 'kills', v_t.kills) else '{}'::jsonb end
      || case when v_sx is not null
              then jsonb_build_object('k', v_k, 'sx', v_sx, 'sl', public.hr_skill_level(v_k, v_sx)) else '{}'::jsonb end;
  -- A VISIT UNDER THE GAP ENDS NO ABSENCE (play-fix-state 2026-11-28, played: a reload closed two seconds into the card moved the
  -- mark, and the return said "Away 2 h, Level 8 to 9" for four hours away, while the page's own stamp, held over the unread card,
  -- and the unviewed partner both said Level 6): the absence that visit closed (`away`) stays the one the next return closes.
  insert into public.hunt_watch as w (user_id, slot, mark, at) values (p_user, p_slot, v_m, now())
  on conflict (user_id, slot) do update
     set away = case when w.at <= now() - public.hr_hunt_watch_gap()
                     then case when w.away is not null and w.back is not null and w.at - w.back < public.hr_hunt_watch_gap() then w.away else w.mark end
                     else w.away end,
         back = case when w.at <= now() - public.hr_hunt_watch_gap() then now() else w.back end,
         mark = excluded.mark,
         at   = excluded.at;
  return true;
end $function$;

create or replace function public.hr_hunt_watch_note(p_user uuid, p_slot integer)
 returns boolean language plpgsql security definer set search_path to 'public', 'pg_catalog'
as $function$
-- WATCHED-STAMP (1060-watched-stamp.sql): the viewed ask's mark, the engine's door to it. The body is hr_hunt_watch_set's (2571-hunt-check-door.sql).
declare v_role text;
begin
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role', 'hr_tick') then
    raise exception 'hr_hunt_watch_note: not callable by %', v_role using errcode = '42501';
  end if;
  return public.hr_hunt_watch_set(p_user, p_slot);
end $function$;

-- ── §2 THE CHECK ────────────────────────────────────────────────────────
create or replace function public.hr_hunt_check(p_slot integer, p_have bigint)
 returns jsonb language plpgsql security definer set search_path to 'public', 'pg_catalog'
as $function$
declare
  c_floor constant bigint := 15000;   -- hunt-settle.js HUNT_SETTLE_MIN_MS, as hr_hunt_look
  c_seeds constant int    := 16;      -- HUNT_TUNING.liveSeeds: 32 s of the fight, never more (tests/hunt-check-door.mjs holds both)
  c_swing constant bigint := 2000;    -- COMBAT_BALANCE.tickMs
  c_ask   constant jsonb  := '{"ok": true, "ask": "engine"}';
  v_uid uuid   := auth.uid();
  v_now bigint := floor(extract(epoch from now()) * 1000)::bigint;
  v_i   public.hunt_instances%rowtype;
  v_l   public.hunt_look%rowtype;
  v_ver bigint;
  v_at  bigint;
  v_n   int;
begin
  -- HUNT-CHECK-DOOR (2571-hunt-check-door.sql): hr_hunt_look's `check` road for the signed-in player's own hero, and nothing else of it.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if public.hr_rate_gate(v_uid, p_slot, 'accrue') is not true then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select i.* into v_i from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id
   where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null;
  if v_i.id is null or v_now - ceil(extract(epoch from v_i.settled_to) * 1000)::bigint < c_floor then return c_ask; end if;
  select * into v_l from public.hunt_look l where l.instance_id = v_i.id and l.world_swing = v_i.world_swing and v_now <= l.quiet_ms;
  if v_l.instance_id is null or v_l.sig is distinct from public.hr_hunt_look_sig(v_i.id) then return c_ask; end if;
  select ps.version into v_ver from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot;
  if v_ver is distinct from p_have then return c_ask; end if;
  -- hunt-look.js checkFrom: the first swing boundary at or past now
  v_at := (v_l.light->>'at')::bigint;
  v_n := greatest(0, ceil((v_now - v_at)::numeric / c_swing))::int;
  if v_l.light->>'v' is distinct from '1' or v_n >= jsonb_array_length(v_l.light->'hashes') then return c_ask; end if;
  perform public.hr_hunt_watch_set(v_uid, p_slot);
  return jsonb_build_object('ok', true, 'settled', false, 'accrued', false, 'reason', 'confirmed', 'hunt_slim', true, 'version', v_ver,
    'now', to_char(to_timestamp(v_now / 1000.0) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'hunt_server_now_ms', v_now,
    'hunt_check', jsonb_build_object('world_swing', (v_l.light->>'swing')::bigint + v_n, 'settled_to_ms', v_at + v_n * c_swing,
      'world_hash', v_l.light->'hashes'->v_n, 'peers', v_l.light->'peers',
      'seeds', jsonb_build_object('domain', 's', 'from', (v_l.light->>'swing')::bigint + v_n, 'list',
        (select jsonb_agg(s.v order by s.i) from (select g.i, v_l.light->'seeds'->g.i as v from generate_series(v_n, v_n + c_seeds - 1) g(i)) s where s.v is not null))));
end $function$;

do $grants$
declare v_role text;
begin
  revoke all on function public.hr_hunt_watch_set(uuid, integer) from public, anon, authenticated, service_role;
  revoke all on function public.hr_hunt_check(integer, bigint) from public, anon, authenticated, service_role;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_watch_set(uuid, integer) from %I', v_role);
      execute format('revoke all on function public.hr_hunt_check(integer, bigint) from %I', v_role);
    end if;
  end loop;
  grant execute on function public.hr_hunt_check(integer, bigint) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_hunt_check';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_check', 'p_slot integer, p_have bigint', 'authenticated', 'added 2571-hunt-check-door: the caller''s own watched hunt, the stored check the engine would answer; moves no value, on the accrue budget');

-- ── §3 SELF-CHECK (CLAUDE.md §4), executed and rolled back ───────────────
-- (a) signed out is refused; (b) no hunt asks the engine; (c) a stored run answers the swing past now, 16 seeds from it and the version held;
-- (d) another version, a run of another save, one past its quiet end and one inside the floor each ask the engine; (e) another player's slot
-- never answers this hunt; (f) the budget is the engine's own counter; (g) who may run what.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000257101'; v_o constant uuid := '000000c0-0000-4000-a000-000000257102';
  v_i uuid; v jsonb; v_ver bigint; v_at bigint; v_light jsonb; r record; v_hunt text;
begin
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Check'), (v_o, 'Probe Check Other') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'hunt-check probe'), (v_o, 'hunt-check probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', '', true);
    if public.hr_hunt_check(0, 0)->>'error' is distinct from 'not_signed_in' then raise exception 'hunt-check §3(a): a signed-out caller was answered'; end if;
    foreach v in array array[to_jsonb(v_o), to_jsonb(v_u)] loop
      perform set_config('request.jwt.claim.sub', v #>> '{}', true);
      if coalesce(public.hr_create_character(0)->>'ok', '') <> 'true' then raise exception 'hunt-check: CONTROL: hr_create_character refused'; end if;
    end loop;
    if public.hr_hunt_check(0, 0)->>'ask' is distinct from 'engine' then raise exception 'hunt-check §3(b): no hunt, and it answered %', public.hr_hunt_check(0, 0); end if;
    if not exists (select 1 from public.hr_rate_counters c where c.user_id = v_u and c.bucket = 'accrue:0') then raise exception 'hunt-check §3(f): the ask spent no engine budget'; end if;
    -- a hunt settled 20 s ago with a stored run of 30 swings from that save
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g order by g.hunt_id limit 1;
    v_i := gen_random_uuid(); v_at := floor(extract(epoch from now()) * 1000)::bigint - 20000;
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_i, v_hunt, 'solo', to_timestamp(v_at / 1000.0), to_timestamp(v_at / 1000.0));
    insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
      select v_u, 0, v_hunt, v_i, i.settled_to, i.settled_to, i.settled_to, i.settled_to from public.hunt_instances i where i.id = v_i;
    select ps.version into v_ver from public.player_state ps where ps.user_id = v_u and ps.slot = 0;
    v_light := jsonb_build_object('v', 1, 'at', v_at + 1000, 'swing', 700, 'peers', '["p"]'::jsonb,
      'hashes', (select jsonb_agg('h' || n order by n) from generate_series(0, 29) n), 'seeds', (select jsonb_agg(9000 + n order by n) from generate_series(0, 45) n));
    insert into public.hunt_look (instance_id, world_swing, sig, digest, quiet_ms, light, proposal, answer, at)
      select i.id, i.world_swing, public.hr_hunt_look_sig(i.id), 'd', v_at + 60000, v_light, '{"mark": "never told"}'::jsonb, 'never told', now() from public.hunt_instances i where i.id = v_i;
    v := public.hr_hunt_check(0, v_ver);   -- 19 s past the first swing: the tenth on, 20 s past it
    if v->>'reason' is distinct from 'confirmed' or (v->>'version')::bigint is distinct from v_ver or v#>>'{hunt_check,world_hash}' is distinct from 'h10'
       or v#>>'{hunt_check,world_swing}' is distinct from '710' or (v#>>'{hunt_check,settled_to_ms}')::bigint is distinct from v_at + 21000
       or v#>'{hunt_check,peers}' is distinct from '["p"]'::jsonb or v#>>'{hunt_check,seeds,from}' is distinct from '710' then
      raise exception 'hunt-check §3(c): the stored run answered %', left(v::text, 600); end if;
    if jsonb_array_length(v#>'{hunt_check,seeds,list}') <> 16 or v#>'{hunt_check,seeds,list,0}' <> '9010'::jsonb or v#>'{hunt_check,seeds,list,15}' <> '9025'::jsonb
       or v::text like '%never told%' or v::text like '%9026%' then raise exception 'hunt-check §3(c): it told more than 16 seeds: %', left(v::text, 600); end if;
    if not exists (select 1 from public.hunt_watch h where h.user_id = v_u and h.slot = 0) then raise exception 'hunt-check §3(c): the watched stamp was not written'; end if;
    if public.hr_hunt_check(0, v_ver - 1)->>'ask' is distinct from 'engine' then raise exception 'hunt-check §3(d): a page on another version was told its check'; end if;
    update public.hunt_look set quiet_ms = v_at + 19999 where instance_id = v_i;
    if public.hr_hunt_check(0, v_ver)->>'ask' is distinct from 'engine' then raise exception 'hunt-check §3(d): a run with something due was told as a check'; end if;
    update public.hunt_look set quiet_ms = v_at + 60000, sig = 'another' where instance_id = v_i;
    if public.hr_hunt_check(0, v_ver)->>'ask' is distinct from 'engine' then raise exception 'hunt-check §3(d): a run of another save was told'; end if;
    update public.hunt_instances set settled_to = now() - interval '14 seconds' where id = v_i;
    update public.hunt_look set sig = public.hr_hunt_look_sig(v_i) where instance_id = v_i;
    if public.hr_hunt_check(0, v_ver)->>'ask' is distinct from 'engine' then raise exception 'hunt-check §3(d): inside the floor it answered a check'; end if;
    perform set_config('request.jwt.claim.sub', v_o::text, true);
    if public.hr_hunt_check(0, v_ver)->>'ask' is distinct from 'engine' then raise exception 'hunt-check §3(e): another player was told this hunt'; end if;
    raise exception using errcode = 'HR691', message = 'hunt-check self-check complete - rolling back';
  exception when sqlstate 'HR691' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) then raise exception 'hunt-check: a probe account leaked'; end if;
  for r in select x.role, x.fn from (select rolname, f from pg_roles cross join (values ('public.hr_hunt_check(integer, bigint)'), ('public.hr_hunt_watch_set(uuid, integer)')) f(f)
             where rolname in ('anon', 'service_role', 'hr_engine', 'hr_tick')) x(role, fn) loop
    if has_function_privilege(r.role, r.fn, 'execute') then raise exception 'hunt-check §3(g): % can run %', r.role, r.fn; end if;
  end loop;
  if has_function_privilege('authenticated', 'public.hr_hunt_watch_set(uuid, integer)', 'execute') then raise exception 'hunt-check §3(g): a player can stamp any hero'; end if;
  if not has_function_privilege('authenticated', 'public.hr_hunt_check(integer, bigint)', 'execute') then raise exception 'hunt-check §3(g): a player cannot ask it'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'hunt-check: the stored check, for the caller''s own hunt alone; all green';
end $chk$;
