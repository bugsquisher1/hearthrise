-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2881-export-came-from.sql — DOWNLOAD MY DATA SAYS WHAT SIGN-UP KEPT
--
-- STATUS: supabase/migration-notes/2881-export-came-from.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1322-account-privacy.sql and 1463-export-whole-row.sql (the body this patches). Applied as ONE transaction by the apply tool;
-- never begin/commit here. Ends with its §4 self-check.
--
-- WHAT: the auth server keeps two words of a sign-up in the account's user_metadata: came_from (which site sent the player, 2880) and language
-- (the emails' language, src/net/auth.js). hr_account_export read neither. Its `account` part now holds both, exactly as stored, null where the
-- account has none. The return days (account_return_days) are already in `tables` by 2880's data-map row.
-- SECURITY: two words of the caller's own auth row, to the caller. No new verb, argument, grant or table; the rest of the metadata stays out.
-- REVERSIBLE: take the two keys back out.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare
  c_old constant text := $t$'email_confirmed_at', v_u->'email_confirmed_at')$t$;
  c_new constant text := $t$'email_confirmed_at', v_u->'email_confirmed_at',
                                  -- EXPORT-SIGN-UP-WORDS (2881-export-came-from.sql): the two words sign-up left with the account
                                  'came_from', v_u->'raw_user_meta_data'->'came_from', 'language', v_u->'raw_user_meta_data'->'language')$t$;
  v_def text;
begin
  if to_regprocedure('public.hr_account_export()') is null then raise exception 'PRECONDITION: apply 1322-account-privacy.sql first'; end if;
  v_def := replace(pg_get_functiondef('public.hr_account_export()'::regprocedure), chr(13), '');
  if strpos(v_def, 'EXPORT-SIGN-UP-WORDS') > 0 then return; end if;
  if strpos(v_def, 'EXPORT-WHOLE-ROW') = 0 or (length(v_def) - length(replace(v_def, c_old, ''))) <> length(c_old) then
    raise exception 'PIN: hr_account_export is not 1463''s body; re-derive'; end if;
  execute replace(v_def, c_old, c_new);
end $mig$;

-- §4 SELF-CHECK: an account downloads its own two words and nothing else of its metadata, rolled back
do $chk$
declare
  v_u uuid := gen_random_uuid(); v_kept boolean; b jsonb;
begin
  -- the auth server's own column, which the test chain's stand-in table lacks (tests/came-from.mjs adds it and plays this there)
  v_kept := exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'raw_user_meta_data');
  begin
    insert into auth.users (id, email) values (v_u, 'export-came-from@invalid.test');
    if v_kept then
      execute 'update auth.users set raw_user_meta_data = $2 where id = $1' using v_u, '{"came_from":"reddit","language":"pt-BR","other":"x"}'::jsonb;
    end if;
    perform set_config('request.jwt.claim.sub', v_u::text, true),
            set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
    b := public.hr_account_export();
    if b ->> 'ok' <> 'true' or not (b -> 'account' ?& array['id', 'email', 'came_from', 'language']) or b -> 'account' ? 'other' then
      raise exception 'export-came-from §4: the account part came out as %', b -> 'account'; end if;
    if v_kept and (b #>> '{account,came_from}' is distinct from 'reddit' or b #>> '{account,language}' is distinct from 'pt-BR') then
      raise exception 'export-came-from §4: the words came out as %', b -> 'account'; end if;
    raise exception using errcode = 'HR281', message = '2881 §4 complete - rolling back';
  exception when sqlstate 'HR281' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
  perform public.hr_assert_grant_hygiene(true);
  raise notice '2881-export-came-from: all green';
end $chk$;
