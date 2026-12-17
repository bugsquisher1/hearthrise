-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1275-signup-log-net.sql — THE SIGN-UP LOG STOPS KEEPING RAW NETWORK ADDRESSES: A NEW ROW HOLDS THE SALTED
--   NETWORK HASH THE PLAY CAP ALREADY USES, THE SIGN-UP BRAKES KEY ON IT, AND A ROW GOES AFTER 90 DAYS
--   (lane/privacy-deletion, backend-architect, 2026-12-17; audit 2026-12-17 findings-db 4, legal/PRIVACY_POLICY.md section 2).
--
-- STATUS: supabase/migration-notes/1275-signup-log-net.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 2027-01-19-play-cap.sql (hr_play_net_hash and its 'play_net'
--   salt) and 2026-08-23-open-beta.sql (the two bodies restated here). Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §4 self-check. EDGE: none. CLIENT: none.
--
-- ── THE PROBLEM ─────────────────────────────────────────────────────────────
-- hr_signup_gate (the before-user-created auth hook) wrote the caller's raw address, `left(ip, 64)`, into beta_signup_log on every
--   refusal, throttle and admin bypass, and the table's trigger made every row permanent (no prune, DELETE only past 180 days). The
--   privacy policy says the server keeps a salted hash, "never the address itself". The two brakes were keyed on md5('...' || ip),
--   which anyone can reverse by trying the 2^32 IPv4 addresses.
--
-- ── THE RULE ────────────────────────────────────────────────────────────────
-- beta_signup_log.net  NEW bytea(32): hr_signup_net(address) = hr_play_net_hash (2027-01-19-play-cap.sql: an IPv4 address, an IPv6
--   /64, salted with the server-only 'play_net' secret), or for text that is not an address, the same salt over the text under its
--   own label. A row never holds `ip` again: CHECK beta_signup_log_no_raw_ip (ip is null), NOT VALID so the rows already there are
--   left alone here (1278-signup-log-scrub.sql replaces them and validates the check, after Tyler's yes: it cannot be undone).
--   The raw-address index goes; beta_signup_log_net_idx (net, at) serves the same look-up by network.
-- THE BRAKES (hr_signup_gate, restated): the codeless-signup account brake (10 a day) and the failed-code brake (30 an hour) are keyed
--   on md5(label || hex(net)) instead of md5(label || address). Same limits, same windows, same buckets; one network per IPv4
--   address as before, and an IPv6 caller now shares one count with its /64 (one household), which is stricter, not looser. No
--   address (or no salt): the shared unkeyed bucket, as before.
-- RETENTION: 90 days (hr_signup_log_keep(), the one place). The trigger refuses a DELETE of a younger row; hr_signup_log_prune deletes
--   older ones, 5,000 a run, daily (cron hr-signup-log-prune). Was: DELETE allowed past 180 days, and nothing ever deleted.
-- THE TRIGGER (hr_beta_signup_log_immutable, restated): still refuses every UPDATE and TRUNCATE except two shapes, each under its own
--   transaction-local setting that no client can set (PostgREST runs one statement and exposes no set_config):
--     hr.signup_log_scrub = 'on'       a raw address becomes its hash; nothing else moves (1278-signup-log-scrub.sql)
--     hr.account_purge = '<owner>:<x>' the owner's row stays in the trail naming nobody: user_id, code and detail emptied, the
--                                      network hash kept to the prune (1276-account-privacy.sql hr_account_purge)
--
-- ── WHAT STILL READS THE COLUMN ─────────────────────────────────────────────
-- No function, view or policy reads beta_signup_log.ip (the chain end, searched by body); the brakes read hr_rate_counters, not this
-- table. An operator looking up a network reads net = hr_signup_net('<address>') with the index.
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────
-- None added: two internal functions (no client grant), one restated hook (same grant: supabase_auth_admin only), one restated trigger.
-- The hook still fails closed (its `exception when others` arm is verbatim).
--
-- ── REVERSIBILITY ───────────────────────────────────────────────────────────
-- Restate the two bodies from their §0 pre-images, drop the column, the check and the job. No row is changed by this file.
-- COST: one sha256 per hook call that writes a row or hits a brake (the same calls as before); the prune is one indexed delete a day.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ───────────────────────────────────────────
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.beta_signup_log') is null or to_regprocedure('public.hr_play_net_hash(text)') is null
     or to_regclass('public.hr_server_secrets') is null or to_regprocedure('public.hr_rate_ok(uuid,text,integer,interval)') is null then
    raise exception 'PRECONDITION: beta_signup_log, hr_play_net_hash, hr_server_secrets or hr_rate_ok is absent';
  end if;
  for r in select * from (values
    ('public.hr_signup_gate(jsonb)', '98c8aa39a35ee19bc023125be1d1976d'),
    ('public.hr_beta_signup_log_immutable()', 'fbd1a2c1d9ef33f6a81962729ac23cb4')
  ) p(sig, pre) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.sig);
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) <> r.pre and position('SIGNUP-NET (1275-signup-log-net.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither its pre-image (%) nor this file''s (md5 %): another file moved it; re-derive', r.sig, left(r.pre, 8), md5(v_src);
    end if;
  end loop;
end $mig$;

-- ── §1 THE COLUMN, ITS INDEX, AND THE RULE FOR A NEW ROW ────────────────────
alter table public.beta_signup_log add column if not exists net bytea;
do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.beta_signup_log'::regclass and conname = 'beta_signup_log_net_len') then
    alter table public.beta_signup_log add constraint beta_signup_log_net_len check (net is null or octet_length(net) = 32);
  end if;
  -- NOT VALID: enforced on every row written from now on; the rows already there are 1278-signup-log-scrub.sql's to change.
  if not exists (select 1 from pg_constraint where conrelid = 'public.beta_signup_log'::regclass and conname = 'beta_signup_log_no_raw_ip') then
    alter table public.beta_signup_log add constraint beta_signup_log_no_raw_ip check (ip is null) not valid;
  end if;
end $mig$;
drop index if exists public.beta_signup_log_ip_idx;
create index if not exists beta_signup_log_net_idx on public.beta_signup_log (net, at desc) where net is not null;
comment on column public.beta_signup_log.net is
  '1275-signup-log-net.sql: the caller''s network as hr_signup_net hashes it (salted; an IPv4 address or an IPv6 /64). Never an address.';
comment on column public.beta_signup_log.ip is
  '1275-signup-log-net.sql: retired. No row written since holds one (CHECK beta_signup_log_no_raw_ip); 1278-signup-log-scrub.sql replaces the old ones.';

-- ── §2 THE HASH AND THE RETENTION, EACH IN ONE PLACE ────────────────────────
create or replace function public.hr_signup_net(p_ip text)
returns bytea language plpgsql stable security definer
set search_path = public, pg_catalog as $function$
-- SIGNUP-NET (1275-signup-log-net.sql). The network a sign-up came from, as the play cap counts one (hr_play_net_hash: salted,
-- IPv6 by its /64). Text that is not an address (the auth server sends one; this is the belt) is hashed under the same salt with
-- its own label, so it still keys its own brake and still names no address. NULL for no text, or no salt.
declare v bytea; v_salt bytea; v_raw text;
begin
  v_raw := nullif(btrim(coalesce(p_ip, '')), '');
  if v_raw is null then return null; end if;
  v := public.hr_play_net_hash(v_raw);
  if v is not null then return v; end if;
  select s.secret into v_salt from public.hr_server_secrets s where s.name = 'play_net';
  if v_salt is null then return null; end if;
  return sha256(v_salt || convert_to('hr-signup-raw:' || left(v_raw, 64), 'utf8'));
end $function$;

create or replace function public.hr_signup_log_keep()
returns interval language sql immutable set search_path = public, pg_catalog as $$
  -- SIGNUP-NET (1275-signup-log-net.sql): how long a sign-up log row stays. The trigger and the prune both read this.
  select interval '90 days'
$$;

-- ── §3 THE HOOK AND THE TRIGGER, RESTATED ───────────────────────────────────
-- 2026-08-23-open-beta.sql §5's body. Changed: v_net (hr_signup_net) is written instead of the address, and the two brakes key on it.
-- Everything else is verbatim, including the fail-closed arm.
create or replace function public.hr_signup_gate(event jsonb)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $$
declare
  -- b457's FAILURE brake. Counts failures only — a valid code is never refused
  -- by it — because the alternative locks a fat-fingering player, or a whole
  -- CGNAT range, out to slow an attacker who can rent another IP for a cent.
  c_fail_limit    constant int := 30;
  -- NEW: the codeless-signup ACCOUNT brake, live only while the gate is open.
  -- 10/day/IP is far above a household or a shared flat and far below anything
  -- automated. See the header for why it is an ATTEMPT brake in practice.
  c_open_limit    constant int := 10;
  -- …and the shared ceiling for callers whose IP the payload did not carry.
  -- ONE bucket, generous, exactly the anon-rate-gate §2 fallback: collapsing
  -- every keyless caller into the 10/day bucket would turn a missing payload
  -- field into a total signup outage.
  c_unkeyed_limit constant int := 200;
  v_code   text;
  v_ip     text;
  v_net    bytea;
  v_email  text;
  v_domain text;
  v_reason text;
  v_open   boolean;
  v_key    uuid;
  v_bucket text;
  v_limit  int;
  v_weight bigint;
begin
  v_code  := public.hr_beta_code_norm(event #>> '{user,user_metadata,invite_code}');
  v_ip    := nullif(btrim(coalesce(event #>> '{metadata,ip_address}', '')), '');
  -- SIGNUP-NET (1275-signup-log-net.sql): the address is hashed here and never written; the brakes key on the hash.
  v_net   := public.hr_signup_net(v_ip);
  v_email := lower(nullif(btrim(coalesce(event #>> '{user,email}', '')), ''));
  v_domain := nullif(split_part(coalesce(v_email, ''), '@', 2), '');

  -- The admin bypass, read from app_metadata, which no client can write.
  if coalesce(event #>> '{user,app_metadata,hr_invite_bypass}', '') = 'true' then
    insert into public.beta_signup_log (outcome, code, net, email_domain, detail)
      values ('bypass_admin', v_code, v_net, v_domain,
              jsonb_build_object('layer', 'hook'));
    return '{}'::jsonb;
  end if;

  v_reason := public.hr_beta_gate_reason(v_code);

  if v_reason is null then
    -- ALLOWED. Two shapes, and only one of them is new.
    --
    -- A CODE-BEARING signup is bounded by the supply of codes and takes exactly
    -- b457's path: nothing is journalled here (the account does not exist yet
    -- and may still fail for an unrelated reason — the TRIGGER writes the
    -- 'granted' row, in the transaction that actually creates the account, with
    -- the real user id).
    --
    -- A CODELESS signup is only reachable while the gate is OPEN, and it is the
    -- one path a stranger can take at unlimited volume. It gets the brake.
    v_open := v_code is null and public.hr_beta_gate_is_open();
    if v_open then
      if v_net is not null then
        v_key := md5('beta-open-net:' || encode(v_net, 'hex'))::uuid; v_bucket := 'signup:open'; v_limit := c_open_limit;
      else
        v_key := md5('beta-open-unkeyed')::uuid; v_bucket := 'signup:open-unkeyed'; v_limit := c_unkeyed_limit;
      end if;
      if not public.hr_rate_ok(v_key, v_bucket, v_limit, interval '1 day') then
        -- SAMPLED, not per-call: an unconditional write here would make the
        -- server do more durable work the harder it is hammered, all serialised
        -- on one tuple (player-state.sql §6c-ii). hr_rate_sample_weight fires on
        -- the FIRST over-limit call and then at widening gaps, so a modest
        -- abuser still leaves a row and a flood does not leave a million.
        v_weight := public.hr_rate_sample_weight(public.hr_rate_over(v_key, v_bucket) - v_limit);
        if v_weight > 0 then
          perform public.hr_record_rejection(v_key, 0, 'anon:signup_open', 'rate_limited',
            jsonb_build_object('limit', v_limit, 'per', '1 day', 'gate', 'signup_open',
                               'anon', true, 'keyed', v_net is not null), v_weight);
          insert into public.beta_signup_log (outcome, net, email_domain, detail)
            values ('refused_signup_throttled', v_net, v_domain,
                    jsonb_build_object('layer', 'hook', 'limit', v_limit,
                                       'sampled', v_weight, 'keyed', v_net is not null));
        end if;
        return jsonb_build_object('error', jsonb_build_object(
          'http_code', 429,
          'message',   public.hr_beta_signup_message('refused_signup_throttled')));
      end if;
    end if;
    return '{}'::jsonb;
  end if;

  -- A failure. Spend a token from this IP's hourly failure budget; once it is
  -- gone every further FAILED attempt is answered generically, so the oracle
  -- stops distinguishing "unknown" from "already used" for a caller who is
  -- clearly guessing.
  if v_net is not null
     and not public.hr_rate_ok(md5('beta-signup-net:' || encode(v_net, 'hex'))::uuid,
                               'signup:invite_fail', c_fail_limit, interval '1 hour') then
    v_reason := 'refused_throttled';
  end if;

  insert into public.beta_signup_log (outcome, code, net, email_domain, detail)
    values ('refused_' || replace(v_reason, 'invite_', ''), v_code,
            v_net, v_domain,
            jsonb_build_object('layer', 'hook', 'reason', v_reason,
                               'gate', case when public.hr_beta_gate_is_open() then 'off' else 'on' end));

  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message',   public.hr_beta_signup_message(v_reason)));
exception when others then
  -- FAIL CLOSED. A hook that throws is a hook GoTrue cannot interpret, and the
  -- one thing that must never happen is "the gate broke, so everybody is in".
  -- The trigger would still refuse, but a 500 with no explanation is worse for
  -- the player than a 403 with one.
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message',   'Account creation is temporarily unavailable. Please try again shortly.'));
end $$;

create or replace function public.hr_beta_signup_log_immutable()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
begin
  if tg_op = 'UPDATE' then
    -- SIGNUP-NET (1275-signup-log-net.sql): two shapes are admitted, each under its own transaction-local setting.
    -- (a) THE SCRUB (1278-signup-log-scrub.sql): a raw address becomes its network hash. Nothing else moves.
    if coalesce(current_setting('hr.signup_log_scrub', true), '') = 'on'
       and old.ip is not null and new.ip is null and new.net is not null
       and new.net = coalesce(old.net, public.hr_signup_net(old.ip))
       and (to_jsonb(new) - array['ip', 'net']) = (to_jsonb(old) - array['ip', 'net']) then
      return new;
    end if;
    -- (b) AN ACCOUNT'S PURGE (1276-account-privacy.sql hr_account_purge): its row stays in the abuse trail naming nobody. The
    --     network hash stays to the 90-day prune (that is the trail); a raw address left on the row becomes its hash.
    if old.user_id is not null
       and split_part(coalesce(current_setting('hr.account_purge', true), ''), ':', 1) = old.user_id::text
       and new.user_id is null and new.code is null and new.detail is null and new.email_domain is null and new.ip is null
       and new.net is not distinct from coalesce(old.net, public.hr_signup_net(old.ip))
       and new.id = old.id and new.at = old.at and new.outcome = old.outcome then
      return new;
    end if;
    raise exception 'beta_signup_log is append-only (UPDATE refused)';
  elsif tg_op = 'TRUNCATE' then
    raise exception 'beta_signup_log is append-only (TRUNCATE refused)';
  elsif tg_op = 'DELETE' then
    if old.at >= now() - public.hr_signup_log_keep() then
      raise exception 'beta_signup_log is append-only (DELETE refused for rows newer than %)', public.hr_signup_log_keep();
    end if;
    return old;
  end if;
  return null;
end $$;

-- ── §4 THE PRUNE ────────────────────────────────────────────────────────────
create or replace function public.hr_signup_log_prune(p_limit int default 5000)
returns int language plpgsql security definer set search_path = public, pg_catalog as $$
-- SIGNUP-NET (1275-signup-log-net.sql): rows past hr_signup_log_keep() go, oldest first, at most p_limit (1 to 50,000) a run.
declare v_n int;
begin
  delete from public.beta_signup_log l
   where l.id in (select x.id from public.beta_signup_log x where x.at < now() - public.hr_signup_log_keep()
                   order by x.at limit greatest(1, least(coalesce(p_limit, 5000), 50000)));
  get diagnostics v_n = row_count;
  return v_n;
end $$;

revoke all on function public.hr_signup_net(text) from public, anon, authenticated, service_role;
revoke all on function public.hr_signup_log_keep() from public, anon, authenticated, service_role;
revoke all on function public.hr_signup_log_prune(integer) from public, anon, authenticated, service_role;
revoke execute on function public.hr_signup_gate(jsonb) from public, anon, authenticated, service_role;
revoke execute on function public.hr_beta_signup_log_immutable() from public, anon, authenticated, service_role;
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    execute 'grant execute on function public.hr_signup_gate(jsonb) to supabase_auth_admin';
  end if;
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'signup-log-net: pg_cron absent here; hr-signup-log-prune is not scheduled';
  else
    perform public.hr_cron_ensure('hr-signup-log-prune', '41 4 * * *', 'select public.hr_signup_log_prune(5000)');
  end if;
end $mig$;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────
do $chk$
declare
  c_ip  constant text := '198.51.100.75';
  c_ev  jsonb := jsonb_build_object('user', jsonb_build_object('email', 'probe@example.org', 'user_metadata', jsonb_build_object('invite_code', 'NO-SUCH-1275')),
                                    'metadata', jsonb_build_object('ip_address', c_ip));
  v jsonb; v_net bytea; v_ok boolean; v_n bigint; v_id bigint; v_old bigint; r record;
begin
  begin
    v_net := public.hr_signup_net(c_ip);
    if v_net is null or octet_length(v_net) <> 32 or v_net is distinct from public.hr_play_net_hash(c_ip) then
      raise exception 'VERIFY(a): hr_signup_net is not the play cap''s hash of an address: %', v_net; end if;
    if public.hr_signup_net('2001:db8:1:2::10') is distinct from public.hr_signup_net('2001:db8:1:2:ffff::1')
       or public.hr_signup_net('2001:db8:1:2::10') = public.hr_signup_net('2001:db8:1:3::10') then
      raise exception 'VERIFY(a): an IPv6 /64 is not one network'; end if;
    if public.hr_signup_net('not an address') is null or public.hr_signup_net('not an address') = public.hr_signup_net('not an addresss')
       or public.hr_signup_net('  ') is not null or public.hr_signup_net(null) is not null then
      raise exception 'VERIFY(a): text that is not an address is not hashed apart, or blank text is'; end if;

    -- (b) a refused code writes the hash, never the address; the same network twice spends one brake.
    v := public.hr_signup_gate(c_ev);
    if (v #>> '{error,http_code}') is distinct from '403' then raise exception 'VERIFY(b): an unknown code was not refused: %', v; end if;
    v := public.hr_signup_gate(c_ev);
    select count(*) into v_n from public.beta_signup_log where net = v_net and at = now() and ip is null and outcome = 'refused_unknown';
    if v_n <> 2 then raise exception 'VERIFY(b): % rows hold the network hash (want 2)', v_n; end if;
    if exists (select 1 from public.beta_signup_log where at = now() and (ip is not null or position(c_ip in coalesce(detail::text, '')) > 0)) then
      raise exception 'VERIFY(b): a row written now holds the address'; end if;
    select rc.n into v_n from public.hr_rate_counters rc
     where rc.user_id = md5('beta-signup-net:' || encode(v_net, 'hex'))::uuid and rc.bucket = 'signup:invite_fail';
    if v_n is distinct from 2::bigint then raise exception 'VERIFY(b): the failure brake is not keyed on the network hash (n %)', v_n; end if;
    if exists (select 1 from public.hr_rate_counters rc where rc.user_id = md5('beta-signup-ip:' || c_ip)::uuid) then
      raise exception 'VERIFY(b): a brake is still keyed on the address'; end if;

    -- (c) a new row with an address is refused by the check.
    v_ok := false;
    begin
      insert into public.beta_signup_log (outcome, ip) values ('refused_unknown', '198.51.100.76');
    exception when check_violation then v_ok := true; end;
    if not v_ok then raise exception 'VERIFY(c): a row with a raw address was written'; end if;

    -- (d) the trigger: an UPDATE outside the two shapes is refused, the scrub shape passes, and a younger row cannot be deleted.
    alter table public.beta_signup_log drop constraint beta_signup_log_no_raw_ip;   -- an old row, as production holds them
    insert into public.beta_signup_log (outcome, ip, at) values ('refused_unknown', c_ip, now() - interval '91 days') returning id into v_old;
    insert into public.beta_signup_log (outcome, ip, at) values ('refused_unknown', c_ip, now() - interval '89 days') returning id into v_id;
    v_ok := false;
    begin
      update public.beta_signup_log set ip = null, net = v_net where id = v_id;
    exception when raise_exception then v_ok := true; end;
    if not v_ok then raise exception 'VERIFY(d): an UPDATE without the scrub''s setting passed'; end if;
    perform set_config('hr.signup_log_scrub', 'on', true);
    v_ok := false;
    begin
      update public.beta_signup_log set ip = null, net = v_net, outcome = 'granted' where id = v_id;
    exception when raise_exception then v_ok := true; end;
    if not v_ok then raise exception 'VERIFY(d): the scrub''s setting let another column move'; end if;
    update public.beta_signup_log set ip = null, net = v_net where id = v_id;
    perform set_config('hr.signup_log_scrub', '', true);
    if (select ip from public.beta_signup_log where id = v_id) is not null then raise exception 'VERIFY(d): the scrub shape did not land'; end if;
    v_ok := false;
    begin
      delete from public.beta_signup_log where id = v_id;
    exception when raise_exception then v_ok := true; end;
    if not v_ok then raise exception 'VERIFY(d): a row younger than 90 days was deleted'; end if;

    -- (e) the prune takes the old row and only it.
    select count(*) into v_n from public.beta_signup_log where at < now() - public.hr_signup_log_keep();
    v_ok := public.hr_signup_log_prune(50000) = v_n;   -- its own statement: a check in the same one reads the rows from before it
    if not v_ok or exists (select 1 from public.beta_signup_log where id = v_old)
       or not exists (select 1 from public.beta_signup_log where id = v_id) then
      raise exception 'VERIFY(e): the prune did not take exactly the rows past 90 days'; end if;
    raise exception using errcode = 'HR275', message = 'signup-log-net §5 complete - rolling back';
  exception when sqlstate 'HR275' then null;
  end;
  perform set_config('hr.signup_log_scrub', '', true);
  if not exists (select 1 from pg_constraint where conrelid = 'public.beta_signup_log'::regclass and conname = 'beta_signup_log_no_raw_ip') then
    raise exception 'VERIFY(f): the no-raw-address check is gone'; end if;
  for r in select * from (values ('anon'), ('authenticated'), ('service_role')) x(role) loop
    if has_function_privilege(r.role, 'public.hr_signup_net(text)', 'execute') or has_function_privilege(r.role, 'public.hr_signup_log_prune(integer)', 'execute')
       or has_function_privilege(r.role, 'public.hr_signup_gate(jsonb)', 'execute') then
      raise exception 'VERIFY(f): % can run a sign-up log function', r.role; end if;
  end loop;
  if has_table_privilege('anon', 'public.beta_signup_log', 'select') or has_table_privilege('authenticated', 'public.beta_signup_log', 'select') then
    raise exception 'VERIFY(f): a client role can read the sign-up log'; end if;
  if to_regclass('cron.job') is not null and not exists (select 1 from cron.job where jobname = 'hr-signup-log-prune' and command = 'select public.hr_signup_log_prune(5000)') then
    raise exception 'VERIFY(f): the prune is not scheduled'; end if;
  raise notice 'signup-log-net: hash written, address refused, brakes keyed on the hash, 90-day trigger and prune; all green';
end $chk$;
