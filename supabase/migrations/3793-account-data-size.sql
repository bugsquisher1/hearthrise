-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3793-account-data-size.sql — WHAT AN ACCOUNT KEEPS ABOUT ITSELF WITH THE SIGN-IN SERVER HAS A SIZE
--
-- STATUS: supabase/migration-notes/3793-account-data-size.sql.json (STAGED until the Coordinator applies it).
-- ORDER: any, independent of 3790 to 3792.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): the sign-in server's own table; no value moves.
-- ── WHY ────────────────────────────────────────────────────────────────────
--   auth.users.raw_user_meta_data is the account's own to write, with no total limit, and hr_gift_all, hr_gift_looks_open, hr_signup_spots,
--   hr_account_export and others read the whole row as jsonb, for anyone who looks at the account's heroes. A small call then costs what the row holds.
-- ── THE RULE ───────────────────────────────────────────────────────────────
--   It may hold 8,192 bytes. The page keeps a language there and the sign-in server a few fields of its own: 166 bytes is the most any account holds
--   on live (December 31). Past it the write is refused and the row stays as it was. No body that reads it changes.
-- LOCKS: auth.users for the one create trigger, 3 seconds at most. COST: one length read a sign-up or a changed language.
-- WAY BACK: way-back/3793-back.sql.
-- ════════════════════════════════════════════════════════════════════════
set local lock_timeout = '3s';
create or replace function public.hr_account_data_size()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- ACCOUNT-DATA-SIZE (3793-account-data-size.sql)
  if pg_column_size(new.raw_user_meta_data) > 8192 then raise exception using errcode = 'program_limit_exceeded', message = 'ACCOUNT-DATA-SIZE: too much account data'; end if;
  return new;
end $fn$;
revoke all on function public.hr_account_data_size() from public, anon, authenticated, service_role;

do $mig$
begin
  if not exists (select 1 from pg_attribute a where a.attrelid = 'auth.users'::regclass and a.attname = 'raw_user_meta_data' and not a.attisdropped) then
    raise notice '3793: this auth.users has no raw_user_meta_data; no trigger'; return; end if;   -- the replay's stand-in
  create or replace trigger hr_account_data_size before insert or update of raw_user_meta_data on auth.users for each row execute function public.hr_account_data_size();
  -- after the trigger, so no write slips between; || unpacks a stored value, which reads smaller than it is
  if exists (select 1 from auth.users u where pg_column_size(u.raw_user_meta_data || '{}'::jsonb) > 8192) then raise exception '3793: an account already holds more; read it first'; end if;
end $mig$;

-- ── SELF-CHECK (CLAUDE.md §4), EXECUTED, the fixture rolled back ──
do $chk$
declare c_u constant uuid := '000000c0-0000-4000-a000-000000379301'; c_v constant uuid := '000000c0-0000-4000-a000-000000379302'; v_big jsonb; v_said text; v_n int;
begin
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'auth.users'::regclass and t.tgname = 'hr_account_data_size') then return; end if;
  v_big := jsonb_build_object('k', (select jsonb_agg('{}'::jsonb) from generate_series(1, 3000)));
  begin
    insert into auth.users (id) values (c_u);
    execute 'update auth.users set raw_user_meta_data = $2 where id = $1' using c_u, '{"language":"pt-BR"}'::jsonb;
    begin execute 'update auth.users set raw_user_meta_data = raw_user_meta_data || $2 where id = $1' using c_u, v_big; exception when program_limit_exceeded then v_said := 'refused'; end;
    if v_said is distinct from 'refused' then raise exception '3793: a large update was kept'; end if;
    execute 'select count(*) from auth.users where id = $1 and raw_user_meta_data = $2' into v_n using c_u, '{"language":"pt-BR"}'::jsonb;
    if v_n <> 1 then raise exception '3793: the account''s own data moved'; end if;
    v_said := null;
    begin execute 'insert into auth.users (id, raw_user_meta_data) values ($1, $2)' using c_v, v_big; exception when program_limit_exceeded then v_said := 'refused'; end;
    if v_said is distinct from 'refused' then raise exception '3793: a large sign-up was kept'; end if;
    raise exception '3793-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> '3793-PROBE-ROLLBACK' then raise; end if;
  end;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
