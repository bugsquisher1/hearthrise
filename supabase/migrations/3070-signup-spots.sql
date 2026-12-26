-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3070-signup-spots.sql — A NUMBER OF SPOTS FOR NEW PLAYERS, CHANGED WITHOUT A RELEASE
--
-- STATUS: supabase/migration-notes/3070-signup-spots.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1321-signup-log-net.sql (hr_signup_gate) and 2026-08-23-open-beta.sql (the trigger's body): both are spliced and pinned by md5.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: none. CLIENT: either order (an older
-- page says "The account could not be created").
--
-- WHY. Tyler, 2026-12-25: the itch.io page opens on Tuesday, December 29, and lets in about 40 more people; the number may be raised at any time.
--
-- ── THE RULE ────────────────────────────────────────────────────────────────
-- hr_settings.signup_spots       how many: '40', or 'off' for no limit. 0 closes sign-ups.
-- hr_settings.signup_spots_from  the moment counting starts: midnight Central at the start of December 29. Accounts made before it use no spot,
--                                and nobody is refused before it.
-- A SPOT IS USED by a person with an account made since that moment whose email is confirmed (addresses folded as a ban folds them). One not confirmed
--   yet HOLDS a spot for an hour, as long as its link works, ten at most at a time, so a player with the email open is not beaten to it. After that the spot is free again. Someone who confirms with a later link is still
--   let in, so the count can end a little over the number; the owner sees it in hr_signup_spots(). Deleting an account frees its spot.
-- NOBODY WHO SIGNED UP IS LOCKED OUT: confirming is an UPDATE, so an account made before the day, or while spots were left, confirms at any time.
-- A Game Master's own spare addresses use no spot.
-- WHERE. The sign-up hook (hr_signup_gate) refuses first, with words the page shows. The trigger on auth.users counts again in the transaction
--   that makes the account. It takes no lock, so a few at the same instant can end a little over the number. Only NEW accounts are asked. Signing in,
--   a password reset, a new confirmation email and a changed address make no row in auth.users and never reach either.
-- An invite code does not go around the limit. The admin API's bypass does, as it goes around the invite gate.
--
-- TO CHANGE IT (owner's SQL):  select public.hr_signup_spots_set(60);     -- null: no limit
-- TO READ IT:                  select public.hr_signup_spots();           -- { limit, from, confirmed, held, left }
--
-- EXPLOIT SURFACE. No client role reaches either function, and no client value is read: the clock and the count are the server's. No player row,
--   gold, item or price moves.
-- FAILS CLOSED: a setting that cannot be read refuses the sign-up (the hook's own `exception` arm), never opens it. A missing row is no limit.
-- COST: one count over auth.users a sign-up. Nothing on any player's call.
-- REVERSIBLE: select public.hr_signup_spots_set(null); or splice the two marked blocks back out.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_settings') is null or to_regprocedure('public.hr_signup_gate(jsonb)') is null
     or to_regprocedure('public.hr_beta_gate_on_auth_user()') is null or to_regprocedure('public.hr_ban_mark(text)') is null or to_regclass('public.hr_gm_accounts') is null then
    raise exception '3070 PRECONDITION: 2026-08-23-open-beta.sql, 1321-signup-log-net.sql, 1322-account-privacy.sql and the Game Master tables first'; end if;
end $mig$;

-- ── §1 THE TWO SETTINGS ─────────────────────────────────────────────────
alter table public.hr_settings drop constraint if exists hr_settings_spots_chk;
alter table public.hr_settings add constraint hr_settings_spots_chk check (
  (key <> 'signup_spots' or value ~ '^(off|[0-9]{1,6})$')
  and (key <> 'signup_spots_from' or value ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'));
insert into public.hr_settings (key, value, note) values
  ('signup_spots', '40', '3070-signup-spots.sql: new accounts let in since signup_spots_from. ''off'' = no limit. Change it with: select public.hr_signup_spots_set(60);'),
  ('signup_spots_from', '2026-12-29T06:00:00Z', '3070-signup-spots.sql: counting starts here (midnight Central, December 29, 2026). Accounts made before it use no spot.')
  on conflict (key) do nothing;

-- ── §2 THE COUNT, IN ONE PLACE ──────────────────────────────────────────
create or replace function public.hr_signup_spots()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
-- SIGNUP-SPOTS (3070-signup-spots.sql). `left` null: no limit, or counting has not started.
declare
  v_limit text := (select s.value from public.hr_settings s where s.key = 'signup_spots');
  v_from  timestamptz := (select s.value::timestamptz from public.hr_settings s where s.key = 'signup_spots_from');
  v_conf  int; v_held int;
begin
  if v_limit is null or v_limit = 'off' then return jsonb_build_object('limit', null, 'from', v_from, 'left', null); end if;
  if v_from is null then raise exception 'signup_spots is set and signup_spots_from is not'; end if;
  -- to_jsonb: the replay's auth.users holds fewer columns than the auth server's
  select count(distinct coalesce(encode(public.hr_ban_mark(x.u ->> 'email'), 'hex'), x.u ->> 'id')) filter (where x.u ->> 'email_confirmed_at' is not null),
         count(*) filter (where x.u ->> 'email_confirmed_at' is null and (x.u ->> 'created_at')::timestamptz > now() - interval '1 hour')
    into v_conf, v_held
    from (select to_jsonb(a) as u from auth.users a) x where (x.u ->> 'created_at')::timestamptz >= v_from
     -- the makers' own spare addresses use no spot (one person's addresses folded as a ban folds them)
     and not exists (select 1 from public.hr_gm_accounts g join auth.users m on m.id = g.user_id where public.hr_ban_mark(m.email) = public.hr_ban_mark(x.u ->> 'email'));
  return jsonb_build_object('limit', v_limit::int, 'from', v_from, 'confirmed', v_conf, 'held', v_held,
    'left', case when now() >= v_from then v_limit::int - v_conf - least(v_held, 10) end);
end $fn$;

create or replace function public.hr_signup_spots_set(p_spots int)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
begin
  if p_spots < 0 or p_spots > 999999 then raise exception 'spots must be 0 to 999999, or null for no limit'; end if;
  insert into public.hr_settings (key, value) values ('signup_spots', coalesce(p_spots::text, 'off'))
    on conflict (key) do update set value = excluded.value;
  return public.hr_signup_spots();
end $fn$;

revoke all on function public.hr_signup_spots() from public, anon, authenticated, service_role;
revoke all on function public.hr_signup_spots_set(int) from public, anon, authenticated, service_role;

-- ── §3 THE HOOK AND THE TRIGGER, EACH WITH ONE BLOCK ADDED ──────────────
do $mig$
declare
  r record; v_src text; v_def text;
begin
  for r in select * from (values
    ('public.hr_signup_gate(jsonb)', 'd2480b31b4e85ceaf451f51833163abb',
E'      end if;\n    end if;\n    return ''{}''::jsonb;\n  end if;\n\n  -- A failure. Spend a token',
E'      end if;\n    end if;\n'
'    -- SIGNUP-SPOTS (3070-signup-spots.sql): the spots for new players are all taken. After the brake, so one connection writes few rows.\n'
'    if (public.hr_signup_spots() ->> ''left'')::int <= 0 then\n'
'      if v_open then\n'
'        insert into public.beta_signup_log (outcome, net, email_domain, detail)\n'
'          values (''refused_spots_full'', v_net, v_domain, jsonb_build_object(''layer'', ''hook''));\n'
'      end if;\n'
'      return jsonb_build_object(''error'', jsonb_build_object(''http_code'', 403,\n'
'        ''message'', ''All spots for new players are taken. Join the Discord to hear when more open.''));\n'
'    end if;\n'
'    return ''{}''::jsonb;\n  end if;\n\n  -- A failure. Spend a token'),
    ('public.hr_beta_gate_on_auth_user()', 'c154edd03c3525c7bff310b4d28bac7a',
E'  v_code := public.hr_beta_code_norm(v_row #>> ''{raw_user_meta_data,invite_code}'');\n',
E'  -- SIGNUP-SPOTS (3070-signup-spots.sql): counted again, this row included. No lock: sign-ups never wait for each other.\n'
'  if exists (select 1 from public.hr_settings s where s.key = ''signup_spots'' and s.value <> ''off'') then\n'
'    if (public.hr_signup_spots() ->> ''left'')::int < 0 then\n'
'      raise exception ''All spots for new players are taken. Join the Discord to hear when more open.''\n'
'        using errcode = ''P0001'', hint = ''spots_full'';\n'
'    end if;\n'
'  end if;\n\n'
'  v_code := public.hr_beta_code_norm(v_row #>> ''{raw_user_meta_data,invite_code}'');\n')
  ) x(sig, pre, was, now_) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.sig);
    continue when position('SIGNUP-SPOTS (3070-signup-spots.sql)' in v_src) > 0;   -- a second apply
    if md5(v_src) is distinct from r.pre then
      raise exception '3070 PIN: % is not the body this was written over (%): md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
    v_def := replace(pg_get_functiondef(r.sig::regprocedure), chr(13), '');
    if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then raise exception '3070 SPLICE: % does not hold its anchor once', r.sig; end if;
    execute replace(v_def, r.was, r.now_);
  end loop;
  revoke all on function public.hr_signup_gate(jsonb) from public, anon, authenticated, service_role;
  revoke all on function public.hr_beta_gate_on_auth_user() from public, anon, authenticated, service_role;
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.hr_signup_gate(jsonb) to supabase_auth_admin; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────
-- (a) nobody but the owner and the auth server reaches any of it. (b) counting not started: nobody is refused. (c) no spots: the hook and the trigger
-- both refuse, with the page's words, and no account is left. (d) no limit: both let a stranger in. A database whose auth.users has no created_at (the
-- replay's) asks the hook alone; tests/signup-spots.mjs plays the trigger, the count, the hour's hold and the last spot there.
do $chk$
declare
  c_u constant uuid := '00000000-0000-4000-8000-000000003070';
  ev constant jsonb := jsonb_build_object('user', jsonb_build_object('email', 'probe-3070@example.org'), 'metadata', jsonb_build_object('ip_address', '198.51.100.70'));
  v jsonb; v_role text; v_sig text; v_msg text;
  v_dated constant boolean := exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'created_at');
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach v_sig in array array['public.hr_signup_spots()', 'public.hr_signup_spots_set(integer)', 'public.hr_signup_gate(jsonb)', 'public.hr_beta_gate_on_auth_user()'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '3070 §4(a): % can run %', v_role, v_sig; end if;
    end loop;
    if v_role <> 'service_role' and has_table_privilege(v_role, 'public.hr_settings', 'select, insert, update, delete') then raise exception '3070 §4(a): % reaches hr_settings', v_role; end if;
  end loop;
  begin
    perform set_config('hearthrise.invite_gate_force', 'yes', true);
    update public.hr_settings set value = 'off' where key = 'beta_gate';
    perform public.hr_signup_spots_set(0);
    update public.hr_settings set value = '2099-01-01T00:00:00Z' where key = 'signup_spots_from';
    if public.hr_signup_gate(ev) ? 'error' then raise exception '3070 §4(b): refused before counting started: %', public.hr_signup_gate(ev); end if;
    update public.hr_settings set value = '2001-01-01T00:00:00Z' where key = 'signup_spots_from';
    v := public.hr_signup_gate(ev);
    if v #>> '{error,http_code}' is distinct from '403' or coalesce(v #>> '{error,message}', '') not like 'All spots for new players are taken%' then
      raise exception '3070 §4(c): the hook answered %', v; end if;
    if v_dated then
      v_msg := null;
      begin
        execute 'insert into auth.users (id, email, created_at) values ($1, $2, now())' using c_u, 'probe-3070@example.org';
      exception when others then v_msg := sqlerrm; end;
      if coalesce(v_msg, '') not like 'All spots for new players are taken%' or exists (select 1 from auth.users where id = c_u) then
        raise exception '3070 §4(c): the trigger answered %', v_msg; end if;
    end if;
    perform public.hr_signup_spots_set(null);
    if public.hr_signup_gate(ev) ? 'error' then raise exception '3070 §4(d): refused with no limit'; end if;
    insert into auth.users (id, email) values (c_u, 'probe-3070@example.org');
    raise exception using errcode = 'HR307', message = '3070 §4 complete - rolling back';
  exception when sqlstate 'HR307' then null;
  end;
  perform set_config('hearthrise.invite_gate_force', '', true);
  perform public.hr_assert_grant_hygiene(true);
  raise notice '3070: refused only once counting starts and the spots are gone, by the hook and the trigger; no limit lets a stranger in; no client role; all green';
end $chk$;
