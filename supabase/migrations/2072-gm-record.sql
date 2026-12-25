-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2072-gm-record.sql — THE GAME MASTER'S RECORD, AND WHO A PLAYER IS: THE JOURNAL ON A PAGE, AND ONE ACCOUNT AT A LOOK.
--
-- STATUS: supabase/migration-notes/2072-gm-record.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 2070-gm-lock.sql (the lock), 2071-gm-notices.sql, 1425-working-heroes.sql (whose hr_gm_online this
--   restates), 1326-player-reports.sql and the bug_reports table.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- Tyler 2026-12-24: "Build all six" (the plan's Record page and better Players page).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- Two calls to read by, each through hr_gm_open / hr_gm_close, so anyone but an unlocked Game Master is refused:
--   hr_gm_record(before, all)   fifty rows of hr_gm_log, newest first, older than row `before`: when, what, on whom (a hero's name), the reason, how it was
--                               answered. A refused stranger is named by its hero. Without `all`, looks and locked answers are left out. The first page
--                               also carries today's use of each bounded power beside its bound, and the refused strangers of the last seven days.
--   hr_gm_account(user)         one account: joined, last seen, gold, open bug reports, reports against it, and each hero: Level, role, what it is doing,
--                               and for a hunt its Depth, since when, and how far the server is behind on it.
-- RESTATED WHOLE: hr_gm_online (1425's image of it). Each hero also says its Depth, when its hunt or job began and when its account joined, and the answer
--   carries `joined_today`. Nothing it answered before is gone.
--
-- ── WHAT IS NEVER ANSWERED ───────────────────────────────────────────────────
-- No email, no address, no network hash, no chat, no whisper, no key a press was sent with, no stored answer beyond its refusal's code.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Two reads for one account, 120 a minute with the other looks. They write a journal row each and nothing else.
-- COST: per press, one index range of hr_gm_log or a few primary-key reads. No player's request touches any of it.
-- REVERSIBLE: drop the two functions and hr_gm_powers, restate 1425's hr_gm_online.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $pre$
declare v_md5 text;
begin
  if to_regclass('public.hr_gm_unlocks') is null or to_regclass('public.hr_gm_notices') is null or to_regclass('public.hr_player_reports') is null
     or to_regclass('public.bug_reports') is null or to_regclass('public.trade_jobs') is null then
    raise exception '2072: the lock, the notices, the player reports, the bug reports or the trade jobs are missing'; end if;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_gm_online()');
  if v_md5 is null or v_md5 not in ('568fd8bb7b66d82fe1b69687de5c39b6', '02f7ca12f2046cbb9b062cc2df411418') then
    raise exception 'PIN: hr_gm_online is neither the body this file was written over nor its own (md5 %): another file moved it', v_md5; end if;
end $pre$;

-- ── §1 THE BOUNDED POWERS, BY NAME ───────────────────────────────────────────
-- What the page shows beside "used today". The bound itself lives in each power's own body; tests/gm-record.mjs holds this list to them.
-- Later files add their row.
create table if not exists public.hr_gm_powers (
  power   text  primary key check (power ~ '^[a-z_]{1,32}$'),
  verbs   text[] not null check (cardinality(verbs) between 1 and 6),
  per_day int   not null check (per_day between 1 and 1000),
  ord     int   not null
);
insert into public.hr_gm_powers (power, verbs, per_day, ord) values
  ('ban', '{ban}', 50, 1), ('mute', '{mute}', 100, 2), ('stop', '{stop}', 100, 3),
  ('event', '{event_make,event_end,event_move}', 30, 4), ('notice', '{notice_send,notice_move}', 30, 5)
on conflict (power) do update set verbs = excluded.verbs, per_day = excluded.per_day, ord = excluded.ord;
alter table public.hr_gm_powers enable row level security;
comment on table public.hr_gm_powers is '2072-gm-record.sql: the day''s bound of each Game Master power, for the Record page. The bound is enforced in the power''s own function.';
create index if not exists hr_gm_log_refused on public.hr_gm_log (at) where outcome = 'refused';

-- ── §2 THE RECORD ────────────────────────────────────────────────────────────
create or replace function public.hr_gm_record(p_before bigint, p_all boolean)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_page constant int := 50; v_uid uuid := auth.uid(); v_no jsonb; v_rows jsonb; v_out jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'record', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- An act: it carried a key, or it moved the lock, or it is a stranger's. The rest is a look.
  select coalesce(jsonb_agg(x.j order by x.id desc), '[]'::jsonb) into v_rows from (
    select l.id, jsonb_build_object('id', l.id, 'at', l.at, 'verb', l.verb, 'ok', l.outcome = 'ok', 'reason', l.reason,
             'error', case when l.outcome <> 'ok' then coalesce(l.result->>'error', 'refused') end,
             'on', case when l.target_user is not null then public.hr_character_name(l.target_user, coalesce(l.target_slot, 0)) end,
             'by', case when g.user_id is null then coalesce(public.hr_character_name(l.actor, 0), '?') end) as j
      from public.hr_gm_log l left join public.hr_gm_accounts g on g.user_id = l.actor
     where (p_before is null or l.id < p_before)
       and (coalesce(p_all, false) or l.idem is not null or g.user_id is null or l.verb in ('unlock', 'relock', 'shut_off'))
     order by l.id desc limit c_page + 1) x;
  v_out := jsonb_build_object('ok', true, 'now', clock_timestamp(), 'more', jsonb_array_length(v_rows) > c_page,
    'rows', case when jsonb_array_length(v_rows) > c_page then v_rows - c_page else v_rows end);
  if p_before is null then
    v_out := v_out || jsonb_build_object(
      'today', (select coalesce(jsonb_agg(jsonb_build_object('power', p.power, 'max', p.per_day, 'used',
                  (select count(*) from public.hr_gm_log l where l.actor = v_uid and l.verb = any (p.verbs) and l.outcome = 'ok' and l.at >= public.hr_utc_day_start(now()))) order by p.ord), '[]'::jsonb)
                  from public.hr_gm_powers p),
      'strangers', (select count(*) from public.hr_gm_log l where l.outcome = 'refused' and l.at > now() - interval '7 days'
                     and not exists (select 1 from public.hr_gm_accounts g where g.user_id = l.actor)),
      'signed_in', (select count(*) from public.hr_gm_unlocks u where u.user_id = v_uid and u.until_at > clock_timestamp()));
  end if;
  return public.hr_gm_close(v_uid, 'record', null, null, null, null, v_out);
end $fn$;

-- ── §3 THE PLAYERS ───────────────────────────────────────────────────────────
create or replace function public.hr_gm_online()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_online constant interval := interval '75 seconds';
  v_uid uuid := auth.uid(); v_no jsonb; v_rows jsonb;
begin
  -- GM-RECORD (2072-gm-record.sql): RESTATED WHOLE from 1425-working-heroes.sql's image (WORKING-HEROES: an idle hero's open trade job, as its stage
  -- and the good it makes). Each hero also says its Depth, since when, its look (what the town draws), and when its account joined.
  v_no := public.hr_gm_open(v_uid, 'online', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then
    return public.hr_gm_close(v_uid, 'online', null, null, null, null, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  select coalesce(jsonb_agg(x.j order by x.name), '[]'::jsonb) into v_rows from (
    select public.hr_character_name(ps.user_id, ps.slot) as name, jsonb_build_object(
             'id', ps.user_id, 'slot', ps.slot, 'name', public.hr_character_name(ps.user_id, ps.slot),
             'level', public.hr_char_level(ps.level_xp),
             'look', (select jsonb_build_object('outfit', k->'outfit'->>'id', 'role', k->>'role', 'colors', k->'colors') from public.hr_town_look(ps.user_id, ps.slot) k),
             'hunt', h.hunt_id, 'leaving', h.leave_at is not null, 'depth', case when h.id is not null then i.danger end,
             'job', case when h.id is null and ps.active_kind <> 'idle' then ps.active_kind
                         when h.id is null and tj.id is not null then case when tk.stage = 'gather' then 'gather' else 'artisan' end end,
             'job_id', case when h.id is null and ps.active_kind <> 'idle' then ps.active_id
                            when h.id is null and tj.id is not null then tj.face end,
             'since', coalesce(h.entered_at, case when ps.active_kind <> 'idle' then ps.active_since else tj.started_at end),
             'joined', u.created_at,
             'online', coalesce(cp.seen_at > now() - c_online, false),
             'gm', public.hr_gm_walled(ps.user_id),
             'banned', exists (select 1 from public.hr_bans b where b.user_id = ps.user_id),
             'muted', public.hr_chat_muted_until(ps.user_id) is not null) as j
      from public.player_state ps
      left join public.profiles u on u.id = ps.user_id
      left join public.hunt_sessions h on h.user_id = ps.user_id and h.slot = ps.slot and h.ended_at is null
      left join public.hunt_instances i on i.id = h.instance_id
      left join public.character_presence cp on cp.user_id = ps.user_id and cp.slot = ps.slot
      left join public.trade_jobs tj on tj.user_id = ps.user_id and tj.slot = ps.slot and tj.settled_at is null and tj.ends_at > now()
      left join public.hr_trade_kinds tk on tk.kind = tj.kind
     where h.id is not null or ps.active_kind <> 'idle' or tj.id is not null or cp.seen_at > now() - c_online
     order by 1 limit 200) x;
  return public.hr_gm_close(v_uid, 'online', null, null, null, null, jsonb_build_object('ok', true, 'heroes', v_rows, 'now', clock_timestamp(),
    'joined_today', (select count(*) from public.profiles u where u.created_at > now() - interval '24 hours' and exists (select 1 from public.player_state p where p.user_id = u.id))));
end $fn$;

create or replace function public.hr_gm_account(p_target uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_joined timestamptz;
begin
  v_no := public.hr_gm_open(v_uid, 'account', p_target, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select u.created_at into v_joined from public.profiles u where u.id = p_target;
  if p_target is null or (v_joined is null and not exists (select 1 from public.player_state p where p.user_id = p_target)) then
    return public.hr_gm_close(v_uid, 'account', null, null, null, null, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  return public.hr_gm_close(v_uid, 'account', p_target, null, null, null, jsonb_build_object('ok', true, 'now', clock_timestamp(), 'account', jsonb_build_object(
    'id', p_target, 'joined', v_joined, 'seen', (select max(p.last_seen_at) from public.player_state p where p.user_id = p_target),
    'online', exists (select 1 from public.character_presence c where c.user_id = p_target and c.seen_at > now() - interval '75 seconds'),
    'gold', public.hr_purse_of(p_target), 'gm', public.hr_gm_walled(p_target), 'banned', exists (select 1 from public.hr_bans b where b.user_id = p_target),
    'muted_until', public.hr_chat_muted_until(p_target),
    'bugs', (select count(*) from public.bug_reports b where b.user_id = p_target and not coalesce(b.resolved, false)),
    'reports', (select count(*) from public.hr_player_reports r where r.target_user = p_target), 'reports_open', (select count(*) from public.hr_player_reports r where r.target_user = p_target and r.status = 'open'),
    'heroes', (select coalesce(jsonb_agg(jsonb_build_object('slot', ps.slot, 'name', public.hr_character_name(ps.user_id, ps.slot), 'level', public.hr_char_level(ps.level_xp),
        'role', (select s.sheet->>'role' from public.hr_character_sheets s where s.user_id = ps.user_id and s.slot = ps.slot),
        'hunt', h.hunt_id, 'leaving', h.leave_at is not null, 'depth', case when h.id is not null then i.danger end,
        'lag_s', case when h.id is not null then round(extract(epoch from now() - coalesce(i.settled_to, h.settled_to))) end,
        'job', case when h.id is null and ps.active_kind <> 'idle' then ps.active_kind when h.id is null and tj.id is not null then case when tk.stage = 'gather' then 'gather' else 'artisan' end end,
        'job_id', case when h.id is null and ps.active_kind <> 'idle' then ps.active_id when h.id is null then tj.face end,
        'since', coalesce(h.entered_at, case when ps.active_kind <> 'idle' then ps.active_since else tj.started_at end),
        'online', coalesce(cp.seen_at > now() - interval '75 seconds', false)) order by ps.slot), '[]'::jsonb)
      from public.player_state ps
      left join public.hunt_sessions h on h.user_id = ps.user_id and h.slot = ps.slot and h.ended_at is null
      left join public.hunt_instances i on i.id = h.instance_id
      left join public.character_presence cp on cp.user_id = ps.user_id and cp.slot = ps.slot
      left join public.trade_jobs tj on tj.user_id = ps.user_id and tj.slot = ps.slot and tj.settled_at is null and tj.ends_at > now()
      left join public.hr_trade_kinds tk on tk.kind = tj.kind
     where ps.user_id = p_target))));
end $fn$;

do $grants$
declare r record; f text;
begin
  foreach f in array array['public.hr_gm_record(bigint,boolean)', 'public.hr_gm_account(uuid)', 'public.hr_gm_online()'] loop
    execute 'revoke execute on function ' || f || ' from public';
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      execute format('revoke execute on function %s from %I', f, r.rolname);
    end loop;
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    execute format('revoke all on public.hr_gm_powers from %I', r.rolname);
    execute format('revoke all on sequence public.hr_gm_log_id_seq from %I', r.rolname);   -- 2027-03-13 left the journal's numbers to a default grant
  end loop;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_record', 'hr_gm_account');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_record', 'p_before bigint, p_all boolean', 'authenticated', 'added 2072-gm-record.sql: the Game Master''s own journal, fifty rows a page; refuses anyone but an unlocked GM account'),
  ('hr_gm_account', 'p_target uuid', 'authenticated', 'added 2072-gm-record.sql: one account and its heroes, no email, address or message; refuses anyone but an unlocked GM account; journalled');
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_gm_record', 'the powers'), ('hr_gm_account', 'the powers')
on conflict (rpc) do update set why = excluded.why;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the grants are exact. (b) a stranger and a locked Game Master read nothing. (c) unlocked: the stranger's try stands in the record under its hero's
-- name, looks only with `all`; the account answers its hero.
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000207201'; c_p constant uuid := '000000c9-0000-4000-a000-000000207202'; c_s constant uuid := '000000c9-0000-4000-a000-000000207203';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; f text; v_role text; v jsonb;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_table_privilege(v_role, 'public.hr_gm_powers', 'select,insert,update,delete,truncate') then raise exception '2072 §4(a): % reaches hr_gm_powers', v_role; end if;
    foreach f in array array['hr_gm_record(bigint,boolean)', 'hr_gm_account(uuid)', 'hr_gm_online()'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2072 §4(a): % and % are wrong', v_role, f; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2072 §4 probe'), (c_p, '2072 §4 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2072 §4 probe') on conflict do nothing;
    insert into public.player_state (user_id, slot) values (c_p, 0);
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_s);
    update public.hr_gm_lock set tools_on = true, factors = array[c_s] where id;
    perform set_config('request.path', '/rpc/hr_gm_record', true);
    -- (b)
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated')::text, true);
    if public.hr_gm_record(null, true) is distinct from '{"ok":false,"error":"refused"}'::jsonb or public.hr_gm_account(c_p) is distinct from '{"ok":false,"error":"refused"}'::jsonb then
      raise exception '2072 §4(b): a stranger read it'; end if;
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    if public.hr_gm_record(null, true)->>'error' is distinct from 'gm_locked' or public.hr_gm_account(c_p)->>'error' is distinct from 'gm_locked' then raise exception '2072 §4(b): a locked Game Master read it'; end if;
    -- (c)
    insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_s, clock_timestamp() + interval '10 minutes', 0);
    v := public.hr_gm_account(c_p);
    if v->>'ok' is distinct from 'true' or jsonb_array_length(v->'account'->'heroes') <> 1 then raise exception '2072 §4(c): the account reads %', v; end if;
    v := public.hr_gm_record(null, false);
    if v->>'ok' is distinct from 'true' or v->'rows'->0->>'verb' is distinct from 'account' or v->'rows'->0->>'by' is null or v->'rows'->0->>'error' is distinct from 'refused' or (v->>'strangers')::int < 2 then
      raise exception '2072 §4(c): the record reads %', v; end if;
    if public.hr_gm_record(null, true)->'rows'->0->>'verb' is distinct from 'record' then raise exception '2072 §4(c): a look is not in the full record'; end if;
    raise exception using errcode = 'HRM72', message = '2072 §4 complete - rolling back';
  exception when sqlstate 'HRM72' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2072 §4: a probe row stayed'; end if;
end $chk$;
