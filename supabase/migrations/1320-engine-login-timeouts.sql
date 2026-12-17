-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1320-engine-login-timeouts.sql — THE ENGINE'S LOGIN ROLE GETS STATEMENT, LOCK AND IDLE TIMEOUTS
--   (lane/hunt-recovery, systems-engineer, 2026-12-17; engine audit 2026-12-17 finding 5).
--
-- STATUS: supabase/migration-notes/1320-engine-login-timeouts.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §2 self-check.
--
-- ── WHY ──────────────────────────────────────────────────────────────────────
-- hr_engine_login (the identity hr-accrue connects as through the transaction pooler; docs/design/restore-runbook.md §6a)
-- had no timeout of its own (rolconfig null), so an engine statement stuck behind a lock, or a transaction left open by an
-- isolate killed mid-flight, held its pooled backend and its row locks with no bound but the platform's. Every engine
-- transaction is short by construction (one statement, or a read and a write, under `set local role hr_engine`; the
-- engine runs BETWEEN transactions, never inside one), so a bound costs nothing healthy and frees a stuck backend.
--
-- ── CONTRACT ─────────────────────────────────────────────────────────────────
-- §1 ALTER ROLE hr_engine_login SET, when the role exists (production; a repo rebuild has no login role and this is a
--    no-op there, the runbook's §6a-iv recreate block carries the same three lines):
--      statement_timeout                    15s   the worst settle is about 1.6 s (a party of four, a long window)
--      lock_timeout                          5s   a wait behind another settle's row or advisory lock (at most ~1.6 s)
--      idle_in_transaction_session_timeout  15s   an open transaction nobody is driving (a killed isolate)
--    Each above the worst settle and below the 30 s settle lease (hunt_tick_lease), so a timed-out selector is retried by
--    the next fire after its lease, never run twice at once.
-- §2 self-check: the three values are inside (1.6 s, 30 s); where the role exists it carries exactly them, with no
--    per-database override hiding them; the capability role hr_engine carries none (SET ROLE never applies a role's
--    settings, so one there would be dead config that reads as a bound); and `set local role hr_engine`, as every engine
--    transaction opens, keeps the session's values (they are the LOGIN role's, applied at backend start).
--
-- ── HOW IT BEHAVES ───────────────────────────────────────────────────────────
-- THROUGH THE POOLER: Supavisor (transaction mode) opens its server connections AS hr_engine_login, so the settings apply
--   at each backend's start, and RESET ALL / DISCARD ALL return to them (a role setting is the session's reset value).
--   A backend opened BEFORE this apply keeps the old (unbounded) values until the pooler replaces it.
-- WITH `set local role hr_engine`: SET ROLE changes privileges only; the session's timeouts stay the login role's.
-- AS A RETRY: the three SQLSTATEs (57014 query_canceled, 55P03 lock_not_available, 25P03 idle_in_transaction_session_timeout)
--   are transient in hr-accrue/edge-faults.js dbRetryCode: the statement rolled back whole, the tick records
--   `db_retry:<code>` and counts no engine fault (1275), the player door answers 503 `db_busy` with no SQLSTATE so the
--   client asks again with the same key (src/session/server.js lostAnswer). A timeout is a clean retry.
--
-- ── EXPLOIT SURFACE ──────────────────────────────────────────────────────────
-- None added: no function, no grant, no table. A player cannot reach these settings; a timeout can only cut an engine
-- statement short, which rolls it back (nothing lands, the window stays owed).
--
-- ── REVERSIBILITY ────────────────────────────────────────────────────────────
-- `alter role hr_engine_login reset statement_timeout; ... reset lock_timeout; ... reset idle_in_transaction_session_timeout;`
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Three catalog rows' worth (pg_db_role_setting). No statement on any hot path changes.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE LOGIN ROLE'S BOUNDS ───────────────────────────────────────────────
do $mig$
declare
  c_statement constant text := '15s';
  c_lock      constant text := '5s';
  c_idle      constant text := '15s';
begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine_login') then
    execute format('alter role hr_engine_login set statement_timeout = %L', c_statement);
    execute format('alter role hr_engine_login set lock_timeout = %L', c_lock);
    execute format('alter role hr_engine_login set idle_in_transaction_session_timeout = %L', c_idle);
  end if;
end $mig$;

-- ── §2 SELF-CHECK ────────────────────────────────────────────────────────────
do $mig$
declare
  c_want     constant text[] := array['idle_in_transaction_session_timeout=15s', 'lock_timeout=5s', 'statement_timeout=15s'];
  c_floor_ms constant numeric := 1600;    -- the worst settle measured (engine audit 2026-12-17)
  c_lease_ms constant numeric := 30000;   -- hunt_tick_lease: a selector's lease
  v_kv     text;
  v_ms     numeric;
  v_have   text[];
  v_seen   text;
begin
  -- (a) the three bounds sit between the worst settle and the lease.
  foreach v_kv in array c_want loop
    v_ms := extract(epoch from split_part(v_kv, '=', 2)::interval) * 1000;
    if not (v_ms > c_floor_ms and v_ms < c_lease_ms) then
      raise exception '1320 §2(a): % is not inside (% ms, % ms)', v_kv, c_floor_ms, c_lease_ms; end if;
  end loop;

  -- (b) the login role carries exactly them, role-wide, with no per-database override for this database.
  if exists (select 1 from pg_roles where rolname = 'hr_engine_login') then
    select array(select x from unnest(s.setconfig) x
                  where x ~ '^(statement_timeout|lock_timeout|idle_in_transaction_session_timeout)=' order by x)
      into v_have
      from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
     where r.rolname = 'hr_engine_login' and s.setdatabase = 0;
    if v_have is distinct from c_want then
      raise exception '1320 §2(b): hr_engine_login carries % (want %)', v_have, c_want; end if;
    if exists (select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
                 join pg_database d on d.oid = s.setdatabase
                where r.rolname = 'hr_engine_login' and d.datname = current_database()
                  and exists (select 1 from unnest(s.setconfig) x
                               where x ~ '^(statement_timeout|lock_timeout|idle_in_transaction_session_timeout)=')) then
      raise exception '1320 §2(b): a per-database setting for hr_engine_login overrides the role-wide bounds'; end if;
  end if;

  -- (c) the capability role carries none: SET ROLE never applies it, so a bound there would only look like one.
  if exists (select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
              where r.rolname = 'hr_engine'
                and exists (select 1 from unnest(s.setconfig) x
                             where x ~ '^(statement_timeout|lock_timeout|idle_in_transaction_session_timeout)=')) then
    raise exception '1320 §2(c): hr_engine carries a timeout; it is the LOGIN role''s (SET ROLE applies no setting)'; end if;

  -- (d) `set local role hr_engine`, as every engine transaction opens, keeps the session's bound (here set as a login
  --     would have it). Probed in a subtransaction that is rolled back, so neither the role nor the value outlives it.
  if exists (select 1 from pg_roles where rolname = 'hr_engine') and pg_has_role(current_user, 'hr_engine', 'MEMBER') then
    begin
      perform set_config('statement_timeout', '15s', true);
      execute 'set local role hr_engine';
      v_seen := current_setting('statement_timeout') || '|' || current_user;
      raise exception using errcode = 'P1320', message = '1320 probe';
    exception when sqlstate 'P1320' then
      null;
    end;
    if v_seen is distinct from '15s|hr_engine' then
      raise exception '1320 §2(d): under set local role hr_engine the session read % (want 15s|hr_engine)', v_seen; end if;
    if current_user = 'hr_engine' then
      raise exception '1320 §2(d): the probe''s role outlived it'; end if;
  end if;

  raise notice '1277-engine-login-timeouts: self-check ok (hr_engine_login %)',
    case when exists (select 1 from pg_roles where rolname = 'hr_engine_login') then 'bounded' else 'absent here, nothing to bound' end;
end $mig$;
