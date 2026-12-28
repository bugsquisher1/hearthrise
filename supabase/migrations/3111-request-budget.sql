-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3111-request-budget.sql — ONE BUDGET FOR AN ACCOUNT'S REQUESTS
--
-- STATUS: supabase/migration-notes/3111-request-budget.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1322-account-privacy.sql, the last file to write hr_access_check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-421.
-- ── THE RULE ───────────────────────────────────────────────────────────────
--   Every signed-in request to the REST door spends one of its account's calls_per_minute (public.hr_call_config, 240), before its
--   function runs. A count lasts one minute from its first request (hr_rate_ok, as every bucket). Past it the answer is 429 {code:'hr_too_fast'}, which the page says as "Too many changes at once" and a press
--   being asked about waits out (press-keys.js). Every bucket a function has of its own stays as it is, inside this one.
--   The REST door takes POST alone from a player or a visitor: the page calls functions and reads no table.
-- ── WHAT CHANGES ───────────────────────────────────────────────────────────
--   hr_call_config           NEW: the dial, one row, the owner's alone
--   hr_call_spend()          NEW: the caller's own account, no argument; `authenticated`, because the pre-request hook runs as the request's role
--   hr_access_check()        spliced: the two rules above, in the hook alone (hr_rpc_gate calls it as the owner, and that is no second request)
-- LOCKS: none waited for. The count stands on eight rows an account (hr_rate_counters, 'calls:0' to 'calls:7'); a request takes one no other holds, so
--   four heroes' requests never queue on each other. A ninth at the same moment waits for one.
-- COST: one indexed read and one row written a request. hr_rate_counters_prune drops the rows after two days, as every bucket's.
-- NOT CHANGED: the engine and the service role.
-- DIAL: update public.hr_call_config set calls_per_minute = 480;   -- at once, no release
-- WAY BACK: put the old line back (§3 holds both texts); the function and the table may stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE DIAL ──
set local lock_timeout = '3s';
create table if not exists public.hr_call_config (
  id               boolean primary key default true check (id),
  calls_per_minute int not null default 240 check (calls_per_minute between 60 and 1000000)
);
alter table public.hr_call_config enable row level security;
revoke all on table public.hr_call_config from public, anon, authenticated, service_role;
insert into public.hr_call_config (id) values (true) on conflict (id) do nothing;

-- ── §2 THE COUNT ──
create or replace function public.hr_call_spend()
returns boolean language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_rows constant text[] := array['calls:0', 'calls:1', 'calls:2', 'calls:3', 'calls:4', 'calls:5', 'calls:6', 'calls:7'];
  c_window constant interval := interval '1 minute';
  v_uid uuid := auth.uid(); v_limit int; v_row text;
begin
  -- REQUEST-BUDGET (3111-request-budget.sql)
  if v_uid is null then return true; end if;
  v_limit := coalesce((select c.calls_per_minute from public.hr_call_config c where c.id), 240);
  if (select coalesce(sum(rc.n), 0) from public.hr_rate_counters rc where rc.user_id = v_uid and rc.bucket = any (c_rows) and rc.window_start + c_window > now()) >= v_limit then
    return false;
  end if;
  select rc.bucket into v_row from public.hr_rate_counters rc where rc.user_id = v_uid and rc.bucket = any (c_rows) limit 1 for update skip locked;
  if v_row is null then   -- none free: a row not made yet, else any
    select r into v_row from unnest(c_rows) r
     order by exists (select 1 from public.hr_rate_counters rc where rc.user_id = v_uid and rc.bucket = r), random() limit 1;
  end if;
  return public.hr_rate_ok(v_uid, v_row, v_limit, c_window);
end $fn$;
revoke execute on function public.hr_call_spend() from public, anon, authenticated, service_role;
grant execute on function public.hr_call_spend() to authenticated;
delete from public.hr_client_rpc_baseline where proname = 'hr_call_spend';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_call_spend', '', 'authenticated', 'added 3111-request-budget.sql: the pre-request hook spends the caller''s own request budget; no argument, answers yes or no');

-- ── §3 THE HOOK ──
do $mig$
declare
  c_pre constant text := '1d0bc14692c0bb5f16e583554d8b26a9'; c_post constant text := 'e92afb3669834a0e839a39bce919fe03';
  v_was constant text := $o$  if v_uid is null then return; end if;
$o$;
  v_now constant text := $n$  -- REQUEST-BUDGET (3111-request-budget.sql): in the hook alone, where the role is still the request's. POST alone, then one of the account's requests.
  if current_user in ('anon', 'authenticated') then
    if coalesce(nullif(current_setting('request.method', true), ''), 'POST') <> 'POST' then
      raise sqlstate 'PGRST' using
        message = '{"code":"hr_post_only","message":"Not available.","details":null,"hint":null}',
        detail  = '{"status":405,"headers":{}}';
    end if;
    if v_uid is not null and current_setting('transaction_read_only') = 'off' then
      if not public.hr_call_spend() then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_too_fast","message":"Too many requests. Try again in a minute.","details":null,"hint":null}',
          detail  = '{"status":429,"headers":{}}';
      end if;
    end if;
  end if;
  if v_uid is null then return; end if;
$n$;
  v_def text; v_md5 text;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = 'public.hr_access_check()'::regprocedure;
  if v_md5 is distinct from c_post then
    if v_md5 is distinct from c_pre then raise exception 'REQUEST-BUDGET: hr_access_check is not the body this file edits (md5 %); re-derive', v_md5; end if;
    if (length(v_def) - length(replace(v_def, v_was, ''))) <> length(v_was) then raise exception 'REQUEST-BUDGET: hr_access_check does not hold its line exactly once'; end if;
    execute replace(v_def, v_was, v_now);
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_access_check()'::regprocedure;
    if v_md5 is distinct from c_post then raise exception 'REQUEST-BUDGET: hr_access_check came out as %, not the body reviewed', v_md5; end if;
  end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- As the request's role: (a) an account's calls are counted and the one past the dial is refused 429, another account's are not; (b) a request that reaches
-- hr_rpc_gate counts once; (c) a GET is refused to a player and to a visitor, a visitor's POST and the service role's GET are not; (d) a new minute starts at none; (e) the rights check reads clean.
do $chk$
declare
  v_u constant uuid[] := array['000000c0-0000-4000-a000-000000311101', '000000c0-0000-4000-a000-000000311102']::uuid[];
  v_n int; v_said text; i int;
begin
  begin
    for i in 1..2 loop
      insert into auth.users (id) values (v_u[i]) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u[i], 'request-budget probe') on conflict (user_id) do nothing;
    end loop;
    update public.hr_call_config set calls_per_minute = 60;
    perform set_config('request.method', 'POST', true), set_config('request.path', '/rpc/hr_load', true);
    -- (a)
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    set local role authenticated;
    for i in 1..60 loop perform public.hr_access_check(); end loop;
    v_said := null;
    begin perform public.hr_access_check(); exception when sqlstate 'PGRST' then v_said := sqlerrm; end;
    if v_said is null or v_said::jsonb->>'code' <> 'hr_too_fast' then raise exception 'request-budget §4(a): the call past the budget read %', v_said; end if;
    perform set_config('request.jwt.claim.sub', v_u[2]::text, true);
    perform public.hr_access_check();
    reset role;
    -- (b)
    perform public.hr_rpc_gate('hunt_read');
    select coalesce(sum(n), 0) into v_n from public.hr_rate_counters where user_id = v_u[2] and bucket like 'calls:%';
    if v_n <> 1 then raise exception 'request-budget §4(b): one request counted %', v_n; end if;
    -- (c)
    perform set_config('request.method', 'GET', true);
    for i in 1..2 loop
      if i = 1 then set local role authenticated; else perform set_config('request.jwt.claim.sub', '', true); set local role anon; end if;
      v_said := null;
      begin perform public.hr_access_check(); exception when sqlstate 'PGRST' then v_said := sqlerrm; end;
      if v_said is null or v_said::jsonb->>'code' <> 'hr_post_only' then raise exception 'request-budget §4(c): a GET read %', v_said; end if;
      reset role;
    end loop;
    set local role service_role; perform public.hr_access_check(); reset role;
    perform set_config('request.method', 'POST', true);
    set local role anon; perform public.hr_access_check(); reset role;
    -- (d)
    update public.hr_rate_counters set window_start = window_start - interval '1 minute' where user_id = v_u[1] and bucket like 'calls:%';
    perform set_config('request.jwt.claim.sub', v_u[1]::text, true);
    set local role authenticated; perform public.hr_access_check(); reset role;
    raise exception 'REQUEST-BUDGET-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'REQUEST-BUDGET-PROBE-ROLLBACK' then raise; end if;
  end;
  if not has_function_privilege('authenticated', 'public.hr_call_spend()', 'execute') or has_function_privilege('anon', 'public.hr_call_spend()', 'execute') then
    raise exception 'request-budget §4: hr_call_spend is not the signed-in role''s alone'; end if;
  perform public.hr_assert_grant_hygiene(true);   -- (e)
end $chk$;
