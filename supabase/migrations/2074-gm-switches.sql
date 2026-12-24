-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2074-gm-switches.sql — SWITCHES: ONE FEATURE OFF AT ONCE WHEN SOMETHING IS WRONG WITH IT, AND BACK ON.
--
-- STATUS: supabase/migration-notes/2074-gm-switches.sql.json (STAGED until the Coordinator applies it). ON THE PRE-EA SECURITY LIST.
-- ORDER: the sequence in this file's name: after 2070-gm-lock.sql and 2072-gm-record.sql (hr_gm_powers).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- Tyler 2026-12-24: "Build all six" (the plan's Switches: off at any time, on only for what is ready, never the store).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
--   hr_gm_switches()                          the features on the list, on or off, and since when (verb `switches`)
--   hr_gm_switch(key, on, reason, idem)       one of them off (verb `switch_off`, no new code: a stop never waits) or back on (`switch_on`, a new code)
-- ONLY A ROW OF hr_gm_switch_list MOVES, and only a migration writes that list. Each row is a flag its own verbs already read: off, they answer not_open
-- (the Town Crier crier_off) and charge nothing; what a player holds stays theirs and waits. A flag the running hunts, the envelope or money read is not on it:
-- Trait drops, imbuements, jobs, Beta Premium, the store and Crowns can't be moved from here.
-- `ready` false: a feature that has never been opened. It is shown, and no press opens it.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Two calls for one account, behind the lock. No item, gold or player row moves. Forty changes a UTC day; an off is never held by that bound.
-- COST: a primary-key read a press. No player's request reads this list.
-- REVERSIBLE: drop the two functions and the table; the flags stay as they are.
-- ════════════════════════════════════════════════════════════════════════
do $pre$
begin
  if to_regclass('public.hr_gm_powers') is null or to_regclass('public.hr_flags') is null then raise exception '2074: apply 2072-gm-record.sql first'; end if;
end $pre$;

-- ── §1 THE LIST ──────────────────────────────────────────────────────────────
create table if not exists public.hr_gm_switch_list (
  key   text    primary key references public.hr_flags (key),
  ready boolean not null,
  ord   int     not null
);
insert into public.hr_gm_switch_list (key, ready, ord)
select v.key, v.ready, v.ord from (values ('trait_reroll', true, 1), ('piece_break', true, 2), ('carry_over', true, 3), ('ground_caches', true, 4), ('party_guide', true, 5), ('town_crier', true, 6), ('work_benches', false, 7)) v(key, ready, ord)
  join public.hr_flags f on f.key = v.key
on conflict (key) do update set ready = excluded.ready, ord = excluded.ord;
alter table public.hr_gm_switch_list enable row level security;
comment on table public.hr_gm_switch_list is '2074-gm-switches.sql: the flags the Game Master may move. Only a migration writes it. Never a flag of money, of the running hunts or of the envelope.';
insert into public.hr_gm_risky_verbs (verb, why) values ('switch_on', 'opens a feature to every player') on conflict (verb) do update set why = excluded.why;
insert into public.hr_gm_powers (power, verbs, per_day, ord) values ('switch', '{switch_on,switch_off}', 40, 7)
on conflict (power) do update set verbs = excluded.verbs, per_day = excluded.per_day, ord = excluded.ord;

-- ── §2 THE TWO CALLS ─────────────────────────────────────────────────────────
create or replace function public.hr_gm_switch_rows()
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select coalesce(jsonb_agg(jsonb_build_object('key', s.key, 'on', f.enabled, 'ready', s.ready, 'since', f.updated_at) order by s.ord), '[]'::jsonb)
    from public.hr_gm_switch_list s join public.hr_flags f on f.key = s.key
$fn$;
create or replace function public.hr_gm_switches()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'switches', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  return public.hr_gm_close(v_uid, 'switches', null, null, null, null, jsonb_build_object('ok', true, 'switches', public.hr_gm_switch_rows()));
end $fn$;

create or replace function public.hr_gm_switch(p_key text, p_on boolean, p_reason text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_day constant int := 40; v_uid uuid := auth.uid(); v_verb text := case when p_on is false then 'switch_off' else 'switch_on' end; v_no jsonb; v_reason text := public.hr_gm_reason(p_reason); v_err text; s record;
begin
  v_no := public.hr_gm_open(v_uid, v_verb, null, null, left(p_key, 64), p_idem);
  -- a key that already answered for another feature moves nothing: it may not read as a yes
  if v_no->>'ok' = 'true' and v_no->>'key' is distinct from p_key then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select l.ready, f.enabled into s from public.hr_gm_switch_list l join public.hr_flags f on f.key = l.key where l.key = p_key for update of f;
  v_err := case
    when p_on is null or s.ready is null then 'no_switch'
    when v_reason is null then 'needs_reason'
    when p_on and not s.ready then 'switch_not_ready'
    when s.enabled = p_on then 'switch_same'
    when p_on and (select count(*) from public.hr_gm_log g where g.actor = v_uid and g.verb in ('switch_on', 'switch_off') and g.outcome = 'ok' and g.at >= public.hr_utc_day_start(now())) >= c_day then 'day_limit' end;
  v_reason := left(p_key || coalesce(': ' || v_reason, ''), 200);
  if v_err is not null then return public.hr_gm_close(v_uid, v_verb, null, null, v_reason, p_idem, jsonb_build_object('ok', false, 'error', v_err)); end if;
  update public.hr_flags set enabled = p_on, updated_at = clock_timestamp() where key = p_key;
  if not p_on then perform public.hr_gm_tell('switched off ' || v_reason || '. If that was not you, shut the tools off.'); end if;   -- an on is told by hr_gm_close
  return public.hr_gm_close(v_uid, v_verb, null, null, v_reason, p_idem, jsonb_build_object('ok', true, 'key', p_key, 'on', p_on, 'switches', public.hr_gm_switch_rows()));
end $fn$;

-- ── §3 GRANTS, THE CLIENT BASELINE AND THE WALL ──────────────────────────────
do $grants$
declare r record; f text;
begin
  for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
    execute format('revoke all on public.hr_gm_switch_list from %I', r.rolname);
  end loop;
  foreach f in array array['public.hr_gm_switch_rows()', 'public.hr_gm_switches()', 'public.hr_gm_switch(text,boolean,text,uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public';
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      execute format('revoke execute on function %s from %I', f, r.rolname);
    end loop;
  end loop;
  grant execute on function public.hr_gm_switches() to authenticated;
  grant execute on function public.hr_gm_switch(text, boolean, text, uuid) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_switches', 'hr_gm_switch');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_switches', '', 'authenticated', 'added 2074-gm-switches.sql: the features the Game Master may switch; refuses anyone but an unlocked GM account; journalled'),
  ('hr_gm_switch', 'p_key text, p_on boolean, p_reason text, p_idem uuid', 'authenticated', 'added 2074-gm-switches.sql: one listed feature off, or back on with a new code; refuses anyone but an unlocked GM account; never money; journalled');
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_gm_switches', 'the powers'), ('hr_gm_switch', 'the powers')
on conflict (rpc) do update set why = excluded.why;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the grants are exact and no flag of money is on the list. (b) a stranger moves nothing. (c) off without a code, on with one; an unready one and one off the list stay.
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000207401'; c_p constant uuid := '000000c9-0000-4000-a000-000000207402'; c_s constant uuid := '000000c9-0000-4000-a000-000000207403';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; f text; v_role text; v jsonb;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_table_privilege(v_role, 'public.hr_gm_switch_list', 'select,insert,update,delete,truncate') or has_table_privilege(v_role, 'public.hr_flags', 'insert,update,delete,truncate') then raise exception '2074 §4(a): % moves a switch', v_role; end if;
    foreach f in array array['hr_gm_switches()', 'hr_gm_switch(text,boolean,text,uuid)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2074 §4(a): % and % are wrong', v_role, f; end if;
    end loop;
  end loop;
  if exists (select 1 from public.hr_gm_switch_list where key ~ '(premium|crown|store|shop|closed)') then raise exception '2074 §4(a): a flag of money is on the list'; end if;
  perform public.hr_assert_grant_hygiene(true);
  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2074 §4 probe'), (c_p, '2074 §4 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2074 §4 probe') on conflict do nothing;
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_s);
    update public.hr_gm_lock set tools_on = true, factors = array[c_s] where id;
    insert into public.hr_flags (key, enabled) values ('town_crier', true) on conflict (key) do update set enabled = true;
    insert into public.hr_gm_switch_list (key, ready, ord) values ('town_crier', true, 6) on conflict (key) do nothing;
    perform set_config('request.path', '/rpc/hr_gm_switch', true);
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated')::text, true);
    if public.hr_gm_switch('town_crier', false, 'mine now', gen_random_uuid())->>'error' is distinct from 'refused' or public.hr_gm_switches()->>'error' is distinct from 'refused' or not public.hr_flag_on('town_crier') then
      raise exception '2074 §4(b): a stranger got through'; end if;
    insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_s, clock_timestamp() + interval '10 minutes', v_now);
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    v := public.hr_gm_switch('town_crier', false, 'spam in town', gen_random_uuid());
    if v->>'ok' is distinct from 'true' or public.hr_flag_on('town_crier') then raise exception '2074 §4(c): an off was answered %', v; end if;
    if public.hr_gm_switch('town_crier', true, 'fixed', gen_random_uuid())->>'error' is distinct from 'gm_code' then raise exception '2074 §4(c): an on took no new code'; end if;
    update public.hr_gm_unlocks set spent_at = 0 where user_id = c_gm;
    if public.hr_gm_switch('beta_premium', true, 'free for all', gen_random_uuid())->>'error' is distinct from 'no_switch' then raise exception '2074 §4(c): a flag off the list moved'; end if;
    v := public.hr_gm_switch('town_crier', true, 'fixed', gen_random_uuid());
    if v->>'ok' is distinct from 'true' or not public.hr_flag_on('town_crier') then raise exception '2074 §4(c): an on was answered %', v; end if;
    raise exception using errcode = 'HRM74', message = '2074 §4 complete - rolling back';
  exception when sqlstate 'HRM74' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2074 §4: a probe row stayed'; end if;
end $chk$;
