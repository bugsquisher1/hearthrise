-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3792-request-length.sql — A REQUEST THAT NAMES NO LENGTH IS REFUSED
--
-- STATUS: supabase/migration-notes/3792-request-length.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 3791-request-size.sql, and only after the log has been read: with players on for ten minutes, no "REQUEST-SIZE:" line for the page's own requests.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): closes 3791's one way round, a body sent in pieces with no length. Answer: 411 hr_no_length.
-- WAY BACK: way-back/3792-back.sql.
-- ════════════════════════════════════════════════════════════════════════
set local lock_timeout = '3s';
do $mig$
declare
  v_def text; v_md5 text;
begin
  select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = 'public.hr_access_check()'::regprocedure;
  if v_md5 in ('6968796d6fe0b38c98d2194845c53081') then return; end if;   -- applied before
  if v_md5 is distinct from '5d61e0f89d4a3f626f5c5ad3887f1ce5' then raise exception 'REQUEST-LENGTH: hr_access_check is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, $o$        raise log 'REQUEST-SIZE: % came without a length', left(current_setting('request.path', true), 80);
$o$, '')) <> length($o$        raise log 'REQUEST-SIZE: % came without a length', left(current_setting('request.path', true), 80);
$o$) then raise exception 'REQUEST-LENGTH: line 1 is not there exactly once'; end if;
  v_def := replace(v_def, $o$        raise log 'REQUEST-SIZE: % came without a length', left(current_setting('request.path', true), 80);
$o$, $n$        raise sqlstate 'PGRST' using
          message = '{"code":"hr_no_length","message":"Not available.","details":null,"hint":null}',
          detail  = '{"status":411,"headers":{}}';
$n$);
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_access_check()'::regprocedure;
  if v_md5 is distinct from '6968796d6fe0b38c98d2194845c53081' then raise exception 'REQUEST-LENGTH: hr_access_check came out as %, not the body reviewed', v_md5; end if;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED as the request's role, every fixture rolled back ──
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-000000379102'; r record; v_said text;
begin
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, '3792 probe') on conflict (user_id) do nothing;
    perform set_config('request.method', 'POST', true);
    for r in select * from (values
      ('anon', '/rpc/hr_bot_roles_take', '{"content-length":"16384"}', null), ('anon', '/rpc/hr_bot_roles_take', '{"content-length":"16385"}', 'hr_too_big'),
      ('anon', '/rpc/hr_put_client_states', '{"content-length":"16385"}', 'hr_too_big'), ('anon', '/rpc/beta_invite_check', '{"content-length":"999999999"}', 'hr_too_big'),
      ('authenticated', '/rpc/hr_bank_move_many', '{"content-length":"131072"}', null), ('authenticated', '/rpc/hr_bank_move_many', '{"content-length":"131073"}', 'hr_too_big'),
      ('authenticated', '/rpc/hr_put_client_states', '{"content-length":"300000"}', null), ('authenticated', '/rpc/hr_put_client_states', '{"content-length":"300001"}', 'hr_too_big'),
      ('authenticated', '/rpc/hr_load', '{}', 'hr_no_length'), ('anon', '/rpc/hr_bot_ask', '{"content-length":"9","transfer-encoding":"chunked"}', 'hr_no_length'),
      ('anon', '/rpc/hr_bot_ask', '{"content-length":"-1"}', 'hr_no_length'), ('anon', '/rpc/hr_bot_ask', '{"content-length":"99999999999"}', 'hr_no_length'),
      ('service_role', '/rpc/hr_load', '{"content-length":"9000000"}', null), ('anon', '/rpc/hr_bot_ask', '', null)) x(role, path, head, want) loop
      perform set_config('request.jwt.claim.sub', case when r.role = 'authenticated' then c_u::text else '' end, true), set_config('request.path', r.path, true), set_config('request.headers', r.head, true);
      v_said := null;
      execute format('set local role %I', r.role);
      begin perform public.hr_access_check(); exception when sqlstate 'PGRST' then v_said := sqlerrm::jsonb->>'code'; end;
      reset role;
      if v_said is distinct from r.want then raise exception '3792: % % % read %, not %', r.role, r.path, r.head, v_said, r.want; end if;
    end loop;
    raise exception '3792-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> '3792-PROBE-ROLLBACK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
