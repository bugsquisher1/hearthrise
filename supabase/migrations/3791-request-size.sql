-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3791-request-size.sql — A REQUEST HAS A SIZE, AND PAST IT THE DATABASE UNPACKS NOTHING
--
-- STATUS: supabase/migration-notes/3791-request-size.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3111-request-budget.sql, the last file to write hr_access_check. Independent of 3790.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): the door in front of every function; no value moves.
-- ── THE RULE ───────────────────────────────────────────────────────────────
--   A visitor's request may be 16,384 bytes, a player's 131,072, and the one save of a party's own settings (hr_put_client_states, its own cap 262,144) 300,000.
--   Past it the answer is 413 hr_too_big. PostgREST runs hr_access_check first and only then hands the body over, so the database unpacks no refused body.
--   This covers every function at once, the ones not written yet included.
--   A request that names no length is let through and written to the server's log, for this file alone: 3792 refuses it, once the log has shown that every
--   real request brings one.
-- LARGEST SEEN on live, December 30 and 31: hr_put_client_states 91 KB; every other request under 200. The largest account's settings, all heroes: 140,473.
-- COST: three settings read, no table. NOT CHANGED: the service role, the engine (it never passes this door), sign-in, realtime.
-- WAY BACK: way-back/3791-back.sql.
-- ════════════════════════════════════════════════════════════════════════
set local lock_timeout = '3s';
do $mig$
declare
  v_def text; v_md5 text;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = 'public.hr_access_check()'::regprocedure;
  if v_md5 in ('5d61e0f89d4a3f626f5c5ad3887f1ce5', '6968796d6fe0b38c98d2194845c53081') then return; end if;   -- applied before
  if v_md5 is distinct from 'e92afb3669834a0e839a39bce919fe03' then raise exception 'REQUEST-SIZE: hr_access_check is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, $o$  v_purge timestamptz;
begin
$o$, '')) <> length($o$  v_purge timestamptz;
begin
$o$) then raise exception 'REQUEST-SIZE: line 1 is not there exactly once'; end if;
  v_def := replace(v_def, $o$  v_purge timestamptz;
begin
$o$, $n$  v_purge timestamptz;
  v_head json; v_len text; v_most int;
begin
$n$);
  if length(v_def) - length(replace(v_def, $o$    if v_uid is not null and current_setting('transaction_read_only') = 'off' then
$o$, '')) <> length($o$    if v_uid is not null and current_setting('transaction_read_only') = 'off' then
$o$) then raise exception 'REQUEST-SIZE: line 2 is not there exactly once'; end if;
  v_def := replace(v_def, $o$    if v_uid is not null and current_setting('transaction_read_only') = 'off' then
$o$, $n$    -- REQUEST-SIZE (3791-request-size.sql): PostgREST runs this hook before it hands the body to the function, so a body past its size is never unpacked.
    v_head := nullif(current_setting('request.headers', true), '')::json;
    if v_head is not null then
      v_len := v_head->>'content-length';
      v_most := case when v_uid is null then 16384 when current_setting('request.path', true) ~ '/rpc/hr_put_client_states$' then 300000 else 131072 end;
      if v_len is null or v_len !~ '^[0-9]{1,9}$' or v_head->>'transfer-encoding' is not null then
        raise log 'REQUEST-SIZE: % came without a length', left(current_setting('request.path', true), 80);
      elsif v_len::int > v_most then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_too_big","message":"That request is too large.","details":null,"hint":null}',
          detail  = '{"status":413,"headers":{}}';
      end if;
    end if;
    if v_uid is not null and current_setting('transaction_read_only') = 'off' then
$n$);
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_access_check()'::regprocedure;
  if v_md5 is distinct from '5d61e0f89d4a3f626f5c5ad3887f1ce5' then raise exception 'REQUEST-SIZE: hr_access_check came out as %, not the body reviewed', v_md5; end if;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED as the request's role, every fixture rolled back ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000379101'; r record; v_said text;
  -- what a request without a length reads: let through, or 3792's answer when that file is on already
  v_none text := case when (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_access_check()'::regprocedure) = '6968796d6fe0b38c98d2194845c53081' then 'hr_no_length' end;
begin
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3791 probe') on conflict (user_id) do nothing;
    perform set_config('request.method', 'POST', true);
    for r in select * from (values
      ('anon', '/rpc/hr_bot_roles_take', '{"content-length":"16384"}', null), ('anon', '/rpc/hr_bot_roles_take', '{"content-length":"16385"}', 'hr_too_big'),
      ('anon', '/rpc/hr_put_client_states', '{"content-length":"16385"}', 'hr_too_big'), ('anon', '/rpc/beta_invite_check', '{"content-length":"999999999"}', 'hr_too_big'),
      ('authenticated', '/rpc/hr_bank_move_many', '{"content-length":"131072"}', null), ('authenticated', '/rpc/hr_bank_move_many', '{"content-length":"131073"}', 'hr_too_big'),
      ('authenticated', '/rpc/hr_put_client_states', '{"content-length":"300000"}', null), ('authenticated', '/rpc/hr_put_client_states', '{"content-length":"300001"}', 'hr_too_big'),
      ('authenticated', '/rpc/hr_load', '{}', v_none), ('anon', '/rpc/hr_bot_ask', '{"content-length":"9","transfer-encoding":"chunked"}', v_none),
      ('anon', '/rpc/hr_bot_ask', '{"content-length":"-1"}', v_none), ('anon', '/rpc/hr_bot_ask', '{"content-length":"99999999999"}', v_none),
      ('service_role', '/rpc/hr_load', '{"content-length":"9000000"}', null), ('anon', '/rpc/hr_bot_ask', '', null)) x(role, path, head, want) loop
      perform set_config('request.jwt.claim.sub', case when r.role = 'authenticated' then c_u::text else '' end, true), set_config('request.path', r.path, true), set_config('request.headers', r.head, true);
      v_said := null;
      execute format('set local role %I', r.role);
      begin perform public.hr_access_check(); exception when sqlstate 'PGRST' then v_said := sqlerrm::jsonb->>'code'; end;
      reset role;
      if v_said is distinct from r.want then raise exception '3791: % % % read %, not %', r.role, r.path, r.head, v_said, r.want; end if;
    end loop;
    raise exception '3791-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> '3791-PROBE-ROLLBACK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
