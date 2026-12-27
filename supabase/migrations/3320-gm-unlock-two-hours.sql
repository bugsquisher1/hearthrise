-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3320-gm-unlock-two-hours.sql — ONE CODE OPENS THE GAME MASTER TOOLS FOR TWO HOURS.
--
-- STATUS: supabase/migration-notes/3320-gm-unlock-two-hours.sql.json (STAGED until the Coordinator applies it). ON THE PRE-EA SECURITY LIST.
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2070-gm-lock.sql, whose hr_gm_unlock this restates.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §3 self-check.
-- Tyler 2026-12-27: "can we extend the GM tools to like 2 hours or something".
--
-- WHAT: hr_gm_unlock's c_open is 2 hours, was 15 minutes. Not another character of the body moves (§0 pins the image it was written over).
-- UNCHANGED: the account, the switch, the authenticators on the list, one unlock a sign-in, a new code for each verb on hr_gm_risky_verbs, Lock Now,
--   Shut Off, a sign-out ending it at once, and the line on the private channel, which names the time it ends.
-- EXPLOIT SURFACE DELTA: an unlocked page left open, or its stolen token, reaches the tools that ask for no new code for up to 2 hours instead of 15
--   minutes. Those are the reads, mute, unmute, stop, the ends, and the grants, which only reach the Game Master's own account.
-- REVERSIBLE: restate hr_gm_unlock from 2070-gm-lock.sql.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PIN ───────────────────────────────────────────────────────────────────
do $pre$
declare v_md5 text;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_gm_unlock()');
  if v_md5 is null or v_md5 not in ('19d25f4a7d2763e84aa4f744eae03db7', 'd647a4c7bd0747fa04828f4b15afc569') then
    raise exception 'PIN: hr_gm_unlock is neither the body this file was written over nor its own (md5 %): another file moved it', v_md5; end if;
end $pre$;

-- ── §1 THE LENGTH ────────────────────────────────────────────────────────────
create or replace function public.hr_gm_unlock()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_open constant interval := interval '2 hours'; v_uid uuid := auth.uid(); v_no jsonb; v_session uuid; v_code bigint; v_until timestamptz;
begin
  v_no := public.hr_gm_known(v_uid, 'unlock', null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, case when public.hr_gm_session(v_uid) is null then 'gm:lock' else 'gm:lock:in' end, 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:' || v_uid::text, 0));
  if not coalesce((select k.tools_on from public.hr_gm_lock k where k.id), false) then
    return public.hr_gm_close(v_uid, 'unlock', null, null, null, null, jsonb_build_object('ok', false, 'error', 'gm_off')); end if;
  v_session := public.hr_gm_session(v_uid);
  v_code := public.hr_gm_code_fresh(v_uid);
  if v_code is null then
    return public.hr_gm_close(v_uid, 'unlock', null, null, null, null, jsonb_build_object('ok', false, 'error', 'gm_code')); end if;
  if v_session is null then
    -- a good code of an authenticator that is not on the list: a person hears of it, once an hour
    insert into public.maintenance_alerts (source, ref, severity, message, detail)
    values ('gm', 'gm-device:' || v_uid::text || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
            'A code from an authenticator that is not on hr_gm_lock.factors was used for the Game Master tools. They stayed locked. If that was not you, remove it in the Supabase dashboard, change the password and sign the account out everywhere.',
            jsonb_build_object('actor', v_uid))
    on conflict (ref) do nothing;
    return public.hr_gm_close(v_uid, 'unlock', null, null, null, null, jsonb_build_object('ok', false, 'error', 'gm_device')); end if;
  v_until := clock_timestamp() + c_open;
  insert into public.hr_gm_unlocks as u (user_id, session_id, opened_at, until_at, spent_at) values (v_uid, v_session, clock_timestamp(), v_until, v_code)
    on conflict (user_id, session_id) do update set opened_at = excluded.opened_at, until_at = excluded.until_at, spent_at = excluded.spent_at;
  -- closed long ago: gone, but never the row that holds the last code spent
  delete from public.hr_gm_unlocks u where u.user_id = v_uid and u.until_at < now() - interval '1 day';
  perform public.hr_gm_tell('the tools were unlocked until <t:' || floor(extract(epoch from v_until))::bigint || ':t>. If that was not you, shut the tools off.');
  return public.hr_gm_close(v_uid, 'unlock', null, null, null, null, jsonb_build_object('ok', true, 'until', v_until, 'now', clock_timestamp()));
end $fn$;

-- ── §2 WHAT THE BASELINE SAYS OF IT ──────────────────────────────────────────
update public.hr_client_rpc_baseline
   set note = 'added 2070-gm-lock.sql: opens this session for 2 hours (3320-gm-unlock-two-hours.sql) after a code Supabase checked; refuses anyone but a walled GM account; journalled'
 where proname = 'hr_gm_unlock' and grantee = 'authenticated';

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the call is still `authenticated`'s alone, and an ordinary account is refused
-- (b) a code opens this sign-in for 2 hours, and no other sign-in; the same code opens nothing twice
-- (c) unlocked, a ban still asks for a new code
-- (d) past its time, after Lock Now, and shut off, the tools are shut
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000332001';
  c_p  constant uuid := '000000c9-0000-4000-a000-000000332002';
  c_s  constant uuid := '000000c9-0000-4000-a000-000000332003';
  c_f  constant uuid := '000000c9-0000-4000-a000-000000332004';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint;
  v_role text; v jsonb; v_left interval; v_was public.hr_gm_lock;
begin
  select * into v_was from public.hr_gm_lock k where k.id;
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    if has_function_privilege(v_role, 'public.hr_gm_unlock()', 'execute') <> (v_role = 'authenticated') then raise exception '3320 §3(a): % and hr_gm_unlock are wrong', v_role; end if;
  end loop;
  if (select count(*) from public.hr_client_rpc_baseline where proname = 'hr_gm_unlock' and grantee = 'authenticated' and note like '%2 hours%') <> 1 then
    raise exception '3320 §3(a): the baseline row is wrong'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '3320 §3 probe'), (c_p, '3320 §3 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '3320 §3 probe') on conflict do nothing;
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_f), (c_p, c_gm, 'aal2', c_f);
    update public.hr_gm_lock set tools_on = true, factors = array[c_f] where id;
    perform set_config('request.path', '/rpc/hr_gm_unlock', true);
    -- (a)
    perform set_config('request.jwt.claim.sub', c_p::text, true), set_config('request.jwt.claims', json_build_object('sub', c_p, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    if public.hr_gm_unlock()->>'error' is distinct from 'refused' then raise exception '3320 §3(a): an account that is no Game Master got through'; end if;
    -- (b)
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    v := public.hr_gm_unlock();
    v_left := (v->>'until')::timestamptz - (v->>'now')::timestamptz;
    if v->>'ok' is distinct from 'true' or v_left is null or v_left > interval '2 hours' or v_left < interval '1 hour 59 minutes'
       or public.hr_gm_open(c_gm, 'online', null, null, null, null) is not null then raise exception '3320 §3(b): a code did not open two hours: %', v; end if;
    if public.hr_gm_unlock()->>'error' is distinct from 'gm_code' then raise exception '3320 §3(b): one code unlocked twice'; end if;
    -- (c)
    if public.hr_gm_open(c_gm, 'ban', null, null, null, null)->>'error' is distinct from 'gm_code' then raise exception '3320 §3(c): the unlocking code passed a ban'; end if;
    -- (b) another sign-in of the account
    perform set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_p,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    if public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_locked' then raise exception '3320 §3(b): another sign-in was open'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    -- (d)
    update public.hr_gm_unlocks set until_at = clock_timestamp() - interval '1 second' where user_id = c_gm;
    if public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_locked' then raise exception '3320 §3(d): an unlock past its time was open'; end if;
    update public.hr_gm_unlocks set until_at = clock_timestamp() + interval '1 hour' where user_id = c_gm;
    if public.hr_gm_relock()->>'ok' is distinct from 'true' or public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_locked' then
      raise exception '3320 §3(d): Lock Now left it open'; end if;
    update public.hr_gm_unlocks set until_at = clock_timestamp() + interval '1 hour' where user_id = c_gm;
    if public.hr_gm_shut_off()->>'ok' is distinct from 'true' or public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_off' then
      raise exception '3320 §3(d): Shut Off left it open'; end if;
    raise exception using errcode = 'HRM20', message = '3320 §3 complete - rolling back';
  exception when sqlstate 'HRM20' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) or (select k from public.hr_gm_lock k where k.id) is distinct from v_was then
    raise exception '3320 §3: a probe row stayed'; end if;
end $chk$;
