-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2840-signup-limit-50.sql — ONE CONNECTION MAY OPEN 50 ACCOUNTS A DAY, WAS 10
--
-- STATUS: supabase/migration-notes/2840-signup-limit-50.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1321-signup-log-net.sql, whose body this edits.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- WHY. The brake counts every codeless sign-up attempt from one IPv4 address, or one IPv6 /64, for a day. A school, an office, a dorm or a
--   mobile carrier shares one address between many people, so the eleventh of them was refused for the day (the outside audit, 2026-12-25).
--   Tyler, 2026-12-25: 50 a day.
-- WHAT CHANGES. hr_signup_gate's c_open_limit, and the comment over it. Everything else of the body is byte for byte: the same buckets and
--   window, the shared ceiling for a sign-up with no address (200), the failed-code brake (30 an hour), the fail-closed arm, the grant.
-- EXPLOIT SURFACE. One address may open five times the accounts it could. Each still needs its own confirmed email address, and the play cap
--   (2027-01-19-play-cap.sql: heroes at once a network) does not move. No grant, no price, no player row.
-- REVERSIBLE: the same splice with the two numbers exchanged.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE LIMIT ────────────────────────────────────────────────────────
do $mig$
declare
  c_pre  constant text := 'd2480b31b4e85ceaf451f51833163abb';   -- 1321-signup-log-net.sql's body
  c_from constant text := E'  -- 10/day/IP is far above a household or a shared flat and far below anything\n  -- automated. See the header for why it is an ATTEMPT brake in practice.\n  c_open_limit    constant int := 10;\n';
  c_to   constant text := E'  -- SIGNUP-50 (2840-signup-limit-50.sql): 50 a day, for a school, an office or a\n  -- carrier behind one address. It counts ATTEMPTS, refused ones included.\n  c_open_limit    constant int := 50;\n';
  v_src text; v_def text;
begin
  if to_regprocedure('public.hr_signup_gate(jsonb)') is null then raise exception '2840 PRECONDITION: hr_signup_gate (1321) first'; end if;
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = 'public.hr_signup_gate(jsonb)'::regprocedure;
  if position('SIGNUP-50 (2840-signup-limit-50.sql)' in v_src) > 0 then return; end if;   -- a second apply
  if md5(v_src) is distinct from c_pre then
    raise exception '2840 PIN: hr_signup_gate is not the body this was written over (%): md5 % - another file moved it; re-derive', c_pre, md5(v_src); end if;
  v_def := replace(pg_get_functiondef('public.hr_signup_gate(jsonb)'::regprocedure), chr(13), '');
  if (length(v_def) - length(replace(v_def, c_from, ''))) <> length(c_from) then raise exception '2840 SPLICE: the limit is not there exactly once'; end if;
  execute replace(v_def, c_from, c_to);
end $mig$;

revoke execute on function public.hr_signup_gate(jsonb) from public, anon, authenticated, service_role;
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    execute 'grant execute on function public.hr_signup_gate(jsonb) to supabase_auth_admin';
  end if;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────
do $chk$
declare v jsonb; i int; v_at int := 0; v_open boolean;
  ev constant jsonb := jsonb_build_object('user', jsonb_build_object('email', 'probe-2840@example.org'), 'metadata', jsonb_build_object('ip_address', '198.51.100.84'));
begin
  if has_function_privilege('anon', 'public.hr_signup_gate(jsonb)', 'execute') or has_function_privilege('authenticated', 'public.hr_signup_gate(jsonb)', 'execute')
     or has_function_privilege('service_role', 'public.hr_signup_gate(jsonb)', 'execute') then raise exception '2840 §2: a client role can run hr_signup_gate'; end if;
  v_open := public.hr_beta_gate_is_open();
  if not v_open then raise notice '2840 §2: sign-up needs a code here, so the brake is not reachable; not driven'; return; end if;
  begin
    for i in 1..51 loop
      v := public.hr_signup_gate(ev);
      if v ? 'error' and v_at = 0 then v_at := i; end if;
    end loop;
    if v_at <> 51 or v #>> '{error,http_code}' is distinct from '429' then
      raise exception '2840 §2: the brake first refused attempt %, not 51 (answer %)', v_at, v; end if;
    v := public.hr_signup_gate(jsonb_set(ev, '{metadata,ip_address}', '"198.51.100.85"'));
    if v ? 'error' then raise exception '2840 §2: a second address was refused with the first: %', v; end if;
    raise exception 'SENTINEL_2840';
  exception when others then
    if sqlerrm is distinct from 'SENTINEL_2840' then raise; end if;
  end;
  raise notice '2840 signup-limit-50: attempt 51 of a day from one address is the first refused';
end $chk$;
