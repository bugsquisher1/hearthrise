-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2520-steam-sign-in.sql — STEAM SIGN-IN, SWITCHED OFF: WHICH STEAM ACCOUNT SIGNS IN AS WHICH PLAYER, THE ONE
--   DECISION THAT LETS IT, ITS APPEND-ONLY JOURNAL (WHICH IS ALSO WHY A TICKET WORKS ONCE), AND THE DOOR'S RATE LIMIT
--   (lane/steam-1217, backend-architect, 2026-12-17; CLAUDE.md section 1: sold on Steam, one account a player).
--
-- STATUS: supabase/migration-notes/2520-steam-sign-in.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. Applied as ONE transaction by the
--   apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: the new function steam-sign-in calls it; apply this first.
--   hr-accrue is untouched. CLIENT: none has to land first.
-- ON THE EA SECURITY LIST (S-370, docs/design/redesign/13-security-list.md): AUTHENTICATION, and the box's door. The switch stays off
--   until Security has read it.
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
--   steam_links (steam_id pk, user_id unique, linked_at, made_by_demo, game_at)  NEW. One Steam account is one Hearthrise account, both ways (two unique keys).
--       RLS on, no policy, no privilege for any client role. Written ONLY by hr_steam_sign_in. Goes with the account (on delete cascade).
--       No client verb unlinks: a lost Steam account is support's work.
--       THE DEMO (Tyler 2026-12-24: demo heroes carry over). The demo is its own Steam app on this same server. `made_by_demo` says the
--       demo made the account; `game_at` is when the FULL game first signed it in (Steam vouched for a bought copy), set once, never
--       cleared. 2521-steam-demo.sql reads the two: a demo account is made_by_demo with no game_at.
--   steam_sign_ins (id, at, app, op, result, steam_id, user_id, net, vac, ticket)  NEW, APPEND-ONLY for 180 days. One row a verified ticket the
--       server decided on. `ticket` is the SHA-256 of the ticket (never the ticket), UNIQUE: a ticket is spent by its first decision,
--       whatever that was. `net` is the salted network hash (hr_play_net_hash), never an address. RLS on, no client privilege.
--   steam_door_rate (bucket pk, minute, n)  NEW. The unauthenticated door's counter: `net:<hash>` (20 sign-ins a minute), `ask:net:<hash>`
--       (20 questions a minute, which never ask Steam) and `all` (3,000 sign-ins a minute). Steam's own limit is 100,000 calls a day a key, so three
--       more count a UTC day: `day:net:<hash>` (500 sign-ins), `day:bad:<hash>` (30 tickets Steam refused) and `day:all`, the calls asked of Steam
--       (one from the demo, two from the game): at 50,000 it leaves one maintenance_alerts row. The door sweeps minutes over an hour old and days gone by.
--   hr_feature_switches 'steam_sign_in'  NEW ROW, scope off. off: nothing is asked of Steam and nothing is written. accounts / testers:
--       those accounts may link and sign in, nobody may create. everyone: open.
--   hr_flags 'steam_demo'  NEW ROW, off. The demo's own switch, asked ON TOP of steam_sign_in, never instead. The Game Master's Switches page
--       closes it on any day (2521-steam-demo.sql lists it there).
--   p_app ('game' | 'demo') is which app's ticket Steam verified: the function asks Steam about that app's own App ID, so a client that
--       names the wrong one brings a ticket Steam refuses.
--   hr_steam_door(p_ip, p_app, p_op) -> jsonb   engine only. Before Steam is asked: { ok } | { ok:false, error: off | demo_closed | rate_limited |
--       day_limited }. p_op 'refused' is the function's own word once Steam has refused a ticket (no caller can send it): it counts it and answers ok.
--   hr_steam_sign_in(p_op, p_steam, p_ticket, p_ip, p_user, p_vac, p_app) -> jsonb   engine only, AFTER Steam has verified the ticket. p_steam is
--       Steam's answer, never the client's word. p_op:
--         sign-in  the linked account, or `unlinked` (a second account is never made silently)
--         create   a new account for a Steam account that has none (one that has gets its own, never a second)
--         link     p_user (an account the auth server has just vouched for) and this Steam account become one
--       ERRORS: bad_request, off, demo_closed (the demo's switch), ticket_used, unlinked, closed, sign_ups_closed, banned, email_only (a Game Master's account signs in by
--       email only), steam_taken, account_has_steam. A sign-in answers { ok, user_id, created, token }: see THE SESSION.
--
-- ── THE SESSION ─────────────────────────────────────────────────────────
--   The function holds no secret key of ours (tests/legacy-keys.mjs LK-4), so it can't ask the auth server to sign a player in. Instead
--   this file leaves the auth server a one-time token for the account, exactly as its own emailed sign-in link does (GoTrue v2.199:
--   auth.users.recovery_token + recovery_sent_at and one auth.one_time_tokens row), and the function redeems it at once at /auth/v1/verify.
--   The auth server still decides (a banned_until account is refused), spends the token and issues the session, so a Steam player's session
--   is like any other's. The token is 244 random bits, lives two minutes, and is handed only to hr_engine. It replaces a password-reset
--   link the player had asked for and not opened; they ask again.
--   This leans on the auth server's own tables. §0 refuses to apply if the columns moved; if a later GoTrue moves them, sign-in by Steam
--   fails closed and email sign-in is untouched.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
--   One advisory lock a Steam account, then (link) one an account, both to commit: of two presses with one ticket the second finds the row.
--   The unique keys are the second line. Nothing here is retried with the same ticket: a lost answer is a new ticket and a new sign-in.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
--   hr_engine gains the power to mint a session for any LINKED account while the switch is open (none while it is off). No client role can
--   call anything here. Nothing about email sign-in, sign-up or any account without a link changes. The hygiene
--   detector is restated (link 33 of its chain, extracted by tools/derive-grant-hygiene.mjs): two entries added, nothing removed.
--
-- ── COST (100x players: ~10,000 accounts) ────────────────────────────────
--   steam_links one row an account (~80 bytes). steam_sign_ins ~200 bytes a sign-in; a session lasts until sign-out, so ~2,000 a day at
--   most, 180 days: ~70 MB at the cap, swept 20 rows a call. steam_door_rate: one row a network in the last hour and up to two a network today. No per-tick row.
--
-- ── ROLLBACK ─────────────────────────────────────────────────────────
--   Set the switch off (nothing else is needed). To remove: revoke and drop both functions, then the three tables and the switch row;
--   dropping steam_links strands every Steam-only account, so never once it has rows.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ───────────────────────────────────────────────────────
do $mig$
declare v_col text; v_src text;
begin
  if to_regclass('public.hr_feature_switches') is null or to_regclass('public.hr_bans') is null or to_regclass('public.hr_gm_accounts') is null
     or to_regclass('public.hr_flags') is null or to_regprocedure('public.hr_feature_on(text,uuid)') is null
     or to_regprocedure('public.hr_admitted(uuid)') is null or to_regprocedure('public.hr_play_net_hash(text)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a table or helper this file reads is absent'; end if;
  if not exists (select 1 from pg_roles where rolname = 'hr_engine') then raise exception 'PRECONDITION: hr_engine is absent'; end if;
  -- THE AUTH SERVER'S OWN TABLES, as GoTrue v2.199 holds them (read on production 2026-12-17). Moved: re-read its verify path first.
  foreach v_col in array array['users.instance_id', 'users.aud', 'users.role', 'users.email', 'users.email_confirmed_at', 'users.banned_until',
                               'users.recovery_token', 'users.recovery_sent_at', 'users.confirmation_token', 'users.email_change_token_new',
                               'users.email_change', 'users.raw_app_meta_data', 'users.raw_user_meta_data', 'users.created_at', 'users.updated_at',
                               'one_time_tokens.id', 'one_time_tokens.user_id', 'one_time_tokens.token_type', 'one_time_tokens.token_hash',
                               'one_time_tokens.relates_to', 'one_time_tokens.expires_at'] loop
    if not exists (select 1 from information_schema.columns c where c.table_schema = 'auth'
                     and c.table_name = split_part(v_col, '.', 1) and c.column_name = split_part(v_col, '.', 2)) then
      raise exception 'PRECONDITION: auth.% is absent: the auth server changed how it keeps a sign-in link; re-derive the mint', v_col; end if;
  end loop;
  -- THE PIN: the detector restated below is link 32's image plus two entries, or (a second apply) this file's own. Else re-derive it.
  v_src := (select replace(p.prosrc, chr(13), '') from pg_proc p where p.oid = 'public.hr_assert_grant_hygiene(boolean)'::regprocedure);
  if md5(v_src) <> '0ac686bc9d9ccc8f5ceedd3cb5f246a2' and position('STEAM-SIGN-IN (2520-steam-sign-in.sql)' in v_src) = 0 then
    raise exception 'PIN: hr_assert_grant_hygiene is neither 2180-claude-spend.sql''s image (link 32) nor this file''s own (md5 %): another file moved it; re-derive (tools/derive-grant-hygiene.mjs) and re-pin', md5(v_src); end if;
end $mig$;

-- ── §1 THE LINK, THE JOURNAL, THE COUNTER, THE SWITCH ────────────────────────
create table if not exists public.steam_links (
  steam_id  text        primary key check (steam_id ~ '^7656[0-9]{13}$'),
  user_id   uuid        not null unique references auth.users (id) on delete cascade,
  linked_at timestamptz not null default now(),
  made_by_demo boolean  not null default false,
  game_at   timestamptz
);
comment on table public.steam_links is
  '2520-steam-sign-in.sql: which Steam account signs in as which Hearthrise account, one to one both ways. steam_id is what Steam answered for a '
  'verified ticket, never a client''s word. made_by_demo: the Steam demo made the account; game_at: when the full game first signed it in. '
  'Written ONLY by hr_steam_sign_in.';

create table if not exists public.steam_sign_ins (
  id       bigint      generated always as identity primary key,
  at       timestamptz not null default now(),
  app      text        not null check (app in ('game', 'demo')),
  op       text        not null check (op in ('sign-in', 'create', 'link')),
  result   text        not null check (result ~ '^[a-z_]{2,24}$'),
  steam_id text        not null check (steam_id ~ '^7656[0-9]{13}$'),
  user_id  uuid,
  net      bytea       check (net is null or octet_length(net) = 32),
  vac      boolean     not null default false,
  ticket   text        unique check (ticket ~ '^[0-9a-f]{64}$')
);
create index if not exists steam_sign_ins_steam_at on public.steam_sign_ins (steam_id, at);
comment on table public.steam_sign_ins is
  '2520-steam-sign-in.sql: every decision on a Steam ticket, APPEND-ONLY for 180 days. ticket is the SHA-256 of the ticket and UNIQUE: a ticket is '
  'spent by its first decision (a replay is its own row, ticket null). net is hr_play_net_hash''s salted hash. No foreign key: it outlives an account.';

create table if not exists public.steam_door_rate (
  bucket text        primary key check (length(bucket) between 1 and 80),
  minute timestamptz not null,
  n      int         not null check (n >= 1)
);
comment on table public.steam_door_rate is
  '2520-steam-sign-in.sql: how often the Steam sign-in door was knocked on, by network and in all: this minute, and (day:) this UTC day (hr_steam_door).';

alter table public.steam_links enable row level security;
alter table public.steam_sign_ins enable row level security;
alter table public.steam_door_rate enable row level security;
revoke all on public.steam_links, public.steam_sign_ins, public.steam_door_rate from public, anon, authenticated, service_role, hr_engine;

create or replace function public.hr_steam_sign_ins_frozen()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- STEAM-SIGN-IN (2520-steam-sign-in.sql): who signed in as whom is a security record, and the spent tickets live here.
  if tg_op = 'DELETE' then
    if old.at < now() - interval '180 days' then return old; end if;
  end if;
  raise exception 'steam_sign_ins is append-only for 180 days (attempted %)', tg_op using errcode = 'check_violation';
end $fn$;
drop trigger if exists hr_steam_sign_ins_frozen on public.steam_sign_ins;
create trigger hr_steam_sign_ins_frozen before update or delete on public.steam_sign_ins
  for each row execute function public.hr_steam_sign_ins_frozen();
drop trigger if exists hr_steam_sign_ins_no_truncate on public.steam_sign_ins;
create trigger hr_steam_sign_ins_no_truncate before truncate on public.steam_sign_ins
  for each statement execute function public.hr_steam_sign_ins_frozen();

insert into public.hr_feature_switches (switch_id, scope, note) values
  ('steam_sign_in', 'off', '2520-steam-sign-in.sql: signing in with Steam from the desktop app. off = Steam is never asked and nothing is written. accounts/testers may link and sign in; only everyone may create an account. Opens after Security reads S-370.')
  on conflict (switch_id) do nothing;
insert into public.hr_flags (key, enabled) values ('steam_demo', false) on conflict (key) do nothing;

-- ── §2 THE DOOR: the switch, then the rate, before Steam is asked anything ──
create or replace function public.hr_steam_door(p_ip text, p_app text, p_op text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_net constant int := 20;      -- a network's, for the question and for the sign-ins apart
  c_all constant int := 3000;    -- everybody's sign-ins: far over a busy launch, since each one asks Steam
  c_net_day constant int := 500;    -- a network's sign-ins a day, so no one place spends Steam's 100,000 calls
  c_bad_day constant int := 30;     -- a network's tickets Steam refused a day
  c_warn    constant int := 50000;  -- calls asked of Steam in a day: half its limit, told once a day
  v_ask constant text := case when p_op = 'status' then 'ask:' else '' end;
  v_net constant text := 'net:' || coalesce(encode(public.hr_play_net_hash(p_ip), 'hex'), 'unknown');
  v_bad constant text := 'day:bad:' || substr(v_net, 5);
  v_calls constant int := case when p_app = 'demo' then 1 else 2 end;   -- whose ticket it is, then (the game) who owns it
  v_day timestamptz := public.hr_utc_day_start(now());
  v_min timestamptz := date_trunc('minute', now());
  v_n   int;
begin
  -- STEAM-DOOR (2520-steam-sign-in.sql). Off writes nothing.
  if p_app is null or p_app not in ('game', 'demo') or p_op is null then return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  if not exists (select 1 from public.hr_feature_switches f where f.switch_id = 'steam_sign_in' and f.scope <> 'off')
  then return jsonb_build_object('ok', false, 'error', 'off'); end if;
  if p_app = 'demo' and not public.hr_flag_on('steam_demo') then
    return jsonb_build_object('ok', false, 'error', 'demo_closed'); end if;
  -- a ticket Steam has just refused: counted against its network, whatever the minute holds
  if p_op = 'refused' then
    insert into public.steam_door_rate as r (bucket, minute, n) values (v_bad, v_day, 1)
    on conflict (bucket) do update set n = case when r.minute = excluded.minute then r.n + 1 else 1 end, minute = excluded.minute;
    return jsonb_build_object('ok', true);
  end if;
  -- a network first, so one that is over never uses up everybody's
  insert into public.steam_door_rate as r (bucket, minute, n)
  values (v_ask || v_net, v_min, 1)
  on conflict (bucket) do update set n = case when r.minute = excluded.minute then r.n + 1 else 1 end, minute = excluded.minute
  returning n into v_n;
  if v_n > c_net then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if v_n = 1 then delete from public.steam_door_rate where minute < case when bucket like 'day:%' then v_day else v_min - interval '1 hour' end; end if;
  -- 'status' asks Steam nothing and signs nobody in, so it is held by network alone and never uses up everybody's sign-ins
  if p_op = 'status' then return jsonb_build_object('ok', true); end if;
  if coalesce((select r.n from public.steam_door_rate r where r.bucket = v_bad and r.minute = v_day), 0) >= c_bad_day then
    return jsonb_build_object('ok', false, 'error', 'day_limited'); end if;
  insert into public.steam_door_rate as r (bucket, minute, n) values ('day:' || v_net, v_day, 1)
  on conflict (bucket) do update set n = case when r.minute = excluded.minute then r.n + 1 else 1 end, minute = excluded.minute
  returning n into v_n;
  if v_n > c_net_day then return jsonb_build_object('ok', false, 'error', 'day_limited'); end if;
  insert into public.steam_door_rate as r (bucket, minute, n) values ('all', v_min, 1)
  on conflict (bucket) do update set n = case when r.minute = excluded.minute then r.n + 1 else 1 end, minute = excluded.minute
  returning n into v_n;
  if v_n > c_all then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  insert into public.steam_door_rate as r (bucket, minute, n) values ('day:all', v_day, v_calls)
  on conflict (bucket) do update set n = case when r.minute = excluded.minute then r.n + v_calls else v_calls end, minute = excluded.minute
  returning n into v_n;
  if v_n >= c_warn and v_n - v_calls < c_warn then
    insert into public.maintenance_alerts (source, ref, severity, message, detail)
    values ('steam', 'steam-calls:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD'), 'warn',
            format('Steam sign-in has asked Steam %s times today. Steam stops answering at 100,000 a day, and then nobody signs in with Steam until the next day.', v_n),
            jsonb_build_object('calls', v_n, 'steam_limit', 100000))
    on conflict (ref) do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $fn$;

-- ── §3 THE DECISION, after Steam has said whose ticket it is ─────────────────
create or replace function public.hr_steam_sign_in(p_op text, p_steam text, p_ticket text, p_ip text, p_user uuid, p_vac boolean, p_app text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  v_scope   text;
  v_user    uuid;
  v_err     text;
  v_created boolean := false;
  v_token   text;
begin
  -- STEAM-SIGN-IN (2520-steam-sign-in.sql). hr_engine only; p_steam is Steam's own answer for a ticket it verified.
  if p_app is null or p_app not in ('game', 'demo') or p_op is null or p_op not in ('sign-in', 'create', 'link') or p_steam is null or p_steam !~ '^7656[0-9]{13}$'
     or p_ticket is null or p_ticket !~ '^[0-9a-f]{64}$' or (p_op = 'link') is distinct from (p_user is not null) then
    return jsonb_build_object('ok', false, 'error', 'bad_request'); end if;
  select f.scope into v_scope from public.hr_feature_switches f where f.switch_id = 'steam_sign_in';
  if coalesce(v_scope, 'off') = 'off' then return jsonb_build_object('ok', false, 'error', 'off'); end if;
  if p_app = 'demo' and not public.hr_flag_on('steam_demo') then return jsonb_build_object('ok', false, 'error', 'demo_closed'); end if;

  perform pg_advisory_xact_lock(hashtextextended('hr-steam:' || p_steam, 0));
  if p_op = 'link' then perform pg_advisory_xact_lock(hashtextextended('hr-steam-user:' || p_user, 0)); end if;
  delete from public.steam_sign_ins where id in
    (select s.id from public.steam_sign_ins s where s.at < now() - interval '180 days' order by s.id limit 20);

  -- A TICKET WORKS ONCE. Its first decision, whatever it was, spent it.
  if exists (select 1 from public.steam_sign_ins s where s.ticket = p_ticket) then
    insert into public.steam_sign_ins (app, op, result, steam_id, net, vac) values (p_app, p_op, 'ticket_used', p_steam, public.hr_play_net_hash(p_ip), coalesce(p_vac, false));
    return jsonb_build_object('ok', false, 'error', 'ticket_used');
  end if;

  select l.user_id into v_user from public.steam_links l where l.steam_id = p_steam;
  if p_op = 'link' then
    if v_user is not null and v_user <> p_user then v_err := 'steam_taken';
    elsif v_user is null and exists (select 1 from public.steam_links l where l.user_id = p_user) then v_err := 'account_has_steam';
    end if;
    v_user := p_user;
  elsif v_user is null and p_op = 'sign-in' then v_err := 'unlinked';
  elsif v_user is null then
    -- A NEW PLAYER. The same gates a sign-up by email meets: the closed game, then the sign-up gate (its trigger on auth.users refuses).
    if v_scope <> 'everyone' then v_err := 'off';
    elsif not coalesce((select not f.enabled from public.hr_flags f where f.key = 'closed_mode'), false) then v_err := 'closed';
    else
      begin
        v_user := gen_random_uuid();
        insert into auth.users (instance_id, id, aud, role, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                                confirmation_token, recovery_token, email_change_token_new, email_change)
        values ('00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated', now(),
                '{"provider":"steam","providers":["steam"]}', '{}', now(), now(), '', '', '', '');
        insert into public.steam_links (steam_id, user_id, made_by_demo) values (p_steam, v_user, p_app = 'demo');
        v_created := true;
      exception when raise_exception then v_user := null; v_err := 'sign_ups_closed';
      end;
    end if;
  end if;

  -- WHO MAY COME IN: this account, as it stands now.
  if v_err is null then
    if not public.hr_feature_on('steam_sign_in', v_user) then v_err := 'off';
    elsif exists (select 1 from public.hr_bans b where b.user_id = v_user)
       or not exists (select 1 from auth.users u where u.id = v_user and (u.banned_until is null or u.banned_until <= now())) then v_err := 'banned';
    elsif exists (select 1 from public.hr_gm_accounts g where g.user_id = v_user) then v_err := 'email_only';
    elsif not public.hr_admitted(v_user) then v_err := 'closed';
    end if;
  end if;

  if v_err is null and p_op = 'link' then
    insert into public.steam_links (steam_id, user_id) values (p_steam, v_user) on conflict (steam_id) do nothing;
  elsif v_err is null then
    -- THE AUTH SERVER'S ONE-TIME TOKEN (header, THE SESSION): redeemed at once by the function, dead in two minutes.
    v_token := encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'utf8')), 'hex');
    update auth.users set recovery_token = v_token, recovery_sent_at = now() where id = v_user;
    delete from auth.one_time_tokens t where t.user_id = v_user and t.token_type = 'recovery_token';
    insert into auth.one_time_tokens (id, user_id, token_type, token_hash, relates_to, expires_at)
    select gen_random_uuid(), u.id, 'recovery_token', v_token, lower(coalesce(u.email, '')), now() + interval '2 minutes' from auth.users u where u.id = v_user;
  end if;

  -- THE GAME, BOUGHT: Steam vouched for a kept copy, so the demo's limits end for this account, for good.
  if v_err is null and p_app = 'game' then
    update public.steam_links set game_at = now() where user_id = v_user and game_at is null; end if;

  insert into public.steam_sign_ins (app, op, result, steam_id, user_id, net, vac, ticket)
  values (p_app, p_op, coalesce(v_err, case when v_created then 'created' when p_op = 'link' then 'linked' else 'signed_in' end),
          p_steam, v_user, public.hr_play_net_hash(p_ip), coalesce(p_vac, false), p_ticket);
  if v_err is not null then return jsonb_build_object('ok', false, 'error', v_err); end if;
  if p_op = 'link' then return jsonb_build_object('ok', true, 'linked', true); end if;
  return jsonb_build_object('ok', true, 'user_id', v_user, 'created', v_created, 'token', v_token);
end $fn$;

revoke all on function public.hr_steam_sign_ins_frozen() from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_steam_door(text, text, text) from public, anon, authenticated, service_role, hr_engine;
revoke all on function public.hr_steam_sign_in(text, text, text, text, uuid, boolean, text) from public, anon, authenticated, service_role, hr_engine;
do $mig$
begin
  if exists (select 1 from pg_roles where rolname = 'hr_tick') then
    revoke all on function public.hr_steam_sign_ins_frozen(), public.hr_steam_door(text, text, text),
      public.hr_steam_sign_in(text, text, text, text, uuid, boolean, text) from hr_tick; end if;
end $mig$;
grant execute on function public.hr_steam_door(text, text, text) to hr_engine;
grant execute on function public.hr_steam_sign_in(text, text, text, text, uuid, boolean, text) to hr_engine;

-- THE DETECTOR, LINK 33: tools/derive-grant-hygiene.mjs extracts 2180-claude-spend.sql's body (link 32) and INSERTS the two doors at the
-- head of c_engine_allow, each with its claim. Insertions only: the declared-removals list in tests/run-sql-tests.mjs PART 1f-ii is empty.
revoke execute on function public.hr_assert_grant_hygiene(boolean)
  from public, anon, authenticated, service_role;
-- ⟦DERIVED hr_assert_grant_hygiene — tools/derive-grant-hygiene.mjs, do not hand-edit⟧
create or replace function public.hr_assert_grant_hygiene(p_strict boolean default true)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  v_public_exec   jsonb;   -- D1 + D3: PUBLIC holds EXECUTE (functions AND procedures)
  v_unapproved    jsonb;   -- D2: client-executable but not in the baseline
  v_lost          jsonb;   -- baseline rows whose function is gone (reported)
  v_client_trunc  jsonb;   -- TRUNCATE/REFERENCES/TRIGGER on any relation
  v_defacl_open   jsonb;   -- D4: owners with no fail-closed GLOBAL default ACL
  v_platform      jsonb;   -- residual, reported only
  v_engine_extra  jsonb;   -- S9: hr_engine EXECUTE outside its allowlist
  v_engine_tables jsonb;   -- S9: hr_engine holding any table privilege
  v_ungated       jsonb;   -- A9: client-callable SECURITY DEFINER with no rate gate
  v_ops_reach     jsonb;   -- T-5: the pg_net sink hr_ops reachable by a client/engine role
  v_gm_door       jsonb;   -- E-4: names on the Game Master's door list no client can call
  v_report jsonb;

  -- ══════════════════════════════════════════════════════════════════════
  -- S9 — THE hr_engine CAPABILITY PIN, MOVED HERE (Security, 2026-08-11)
  -- ──────────────────────────────────────────────────────────────────────
  -- It used to live in 2026-08-11-market-v2.sql §9(i), which is three defects
  -- at once and the reason it is now here:
  --
  --   1. IT DOES NOT RUN. market-v2 is UNAPPLIED and cannot be applied until
  --      the server owns gold and inventory. A pin inside an unapplied
  --      migration is a comment. hr_assert_grant_hygiene runs at every apply
  --      AND nightly via pg_cron, and its failures surface as maintenance_alerts.
  --   2. IT MATCHED ON `proname`. `p.proname <> all (array[...])` accepts ANY
  --      overload of an approved name — `hr_seed(text)` added next to
  --      `hr_seed(uuid,int,text)` would pass silently. Keyed on
  --      `p.oid::regprocedure::text` an overload is a different string and is
  --      therefore a finding, which is the correct answer.
  --   3. IT FILTERED `prokind = 'f'`. A PROCEDURE was invisible to it — exactly
  --      defect D1 that this file's own rewrite was written to fix, reproduced
  --      one section later.
  --
  -- ⚠ EVERY ENTRY CARRIES A ONE-LINE JUSTIFICATION. In the old list only entry
  --   8 did, which meant the first seven were "bounded and fine" by tradition.
  --   Adding an entry is a CLAIM: read-only or self-validating, and it accepts
  --   no target the caller is not already authorised for. Re-derive that for
  --   the whole list every time it changes.
  c_engine_allow constant text[] := array[
    -- ── ADDED 2026-12-17 — STEAM-SIGN-IN (2520-steam-sign-in.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 33's declared
    -- removals are EMPTY. Each claim derived for S-370:
    --
    -- moves no value: it reads two switches and counts a knock by salted network
    -- hash. The address is hashed, never kept.
    'hr_steam_door(text,text,text)',
    -- NOT self-validating, and the one entry here that can say who a caller IS:
    -- p_steam is trusted as Steam's own answer and p_user (link only) as the
    -- auth server's. While the switch is off it refuses everything and writes
    -- nothing. Open, a compromised engine could sign in as any account that has
    -- LINKED a Steam account, a Game Master's and a banned one excepted, and as
    -- no account without a link. Every decision is journalled.
    'hr_steam_sign_in(text,text,text,text,uuid,boolean,text)',
    -- ── ADDED 2026-12-24 — CLAUDE-SPEND (2180-claude-spend.sql) ──────────
    -- At the HEAD, an INSERTION. NO PLAYER VALUE MOVES and no account is named:
    -- the first sets a call's dearest cost aside under the owner's caps, the
    -- second replaces it by the tokens used, priced by the server's own table.
    'hr_ai_reserve(text,text,integer,integer)',
    'hr_ai_settle(bigint,text,integer,integer,text)',
    -- (2181-bug-digest.sql) SELF-VALIDATING: a waiting summary's id. The first
    -- answers its reports once, scrubbed, with no account or name; the second
    -- stores the checked summary for the Game Master page and nothing else.
    'hr_bug_digest_take(bigint)',
    'hr_bug_digest_put(bigint,text,bigint,jsonb)',
    -- ── ADDED 2026-12-22 — HUNT-LOOK (1618-hunt-look-ahead.sql) ──────────
    -- At the HEAD, an INSERTION. The ask moves value only by handing a save the
    -- engine itself stored to hr_hunt_apply_instance, which proves it as it proves
    -- every save; the store writes the one disposable row an instance has.
    'hr_hunt_look(uuid,integer,text,bigint)',
    'hr_hunt_look_put(uuid,bigint,text,text,bigint,jsonb,jsonb,text)',
    -- ── ADDED 2026-12-22 — TALENT-TEST (1565-talent-test.sql) ────────────
    -- At the HEAD, an INSERTION. NO VALUE MOVES: it answers the named account's
    -- own heroes to the engine; it writes that account's rate counters and a
    -- rate-limited press's sampled refusal row.
    'hr_talent_test_read(uuid,integer,jsonb)',
    -- ── ADDED 2026-12-20 — MARKET-WANTED (1457-market-wanted.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 29's declared
    -- removals are EMPTY. Each claim:
    --
    -- SELF-VALIDATING, a cross-account transfer: an item, a quantity and a MAX
    -- price. The item's band (the shop's bid to its ceiling) and every cap are
    -- the server's; the gold left resting is debited from the caller's OWN purse
    -- with a burned fee; what fills on arrival takes the LOCKED listings' asks
    -- (other accounts only, never a reserved one), both purses locked in account
    -- order LAST, the day's spend and proceeds caps read under them, conserved
    -- and journalled both sides. NO NEW TARGET: every seller is read off a
    -- locked row, never named by the caller.
    'hr_market_want_place(uuid,integer,uuid,text,bigint,bigint)',
    -- SELF-VALIDATING, the same for one piece: a slot, Traits and a rank the
    -- server's piece catalogue knows, a rarity and a MAX between the store's bid
    -- and the day's caps. A fill takes a LOCKED listing's piece at its ask
    -- (another account's, held for that listing, inside its own band, never a
    -- twin of the caller's hero's); else the max rests, held from the purse.
    'hr_market_want_piece_place(uuid,integer,uuid,text,text[],integer,text,bigint)',
    -- SELF-VALIDATING, it moves only the caller's own gold home: an order id
    -- the caller's account owns; the delete is the arbiter; exactly the held
    -- gold returns to that account's purse (the fee stays burned), journalled.
    'hr_market_want_cancel(uuid,integer,uuid,uuid)',
    -- READ-ONLY, anonymous: at most 50 item ids; the best price, units and
    -- count of OTHER accounts' open orders. No id, account or name.
    'hr_market_wants(uuid,integer,text[])',
    -- READ-ONLY: at most 50 piece ids, answered only for the caller's OWN
    -- pieces (the best order max inside each piece's band, and a count).
    'hr_market_piece_wants(uuid,integer,uuid[])',
    -- ── ADDED 2026-12-17 — HUNT-ENGINE-FAULT (1275-hunt-engine-fault.sql) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 28's declared
    -- removals are EMPTY. The claim:
    --
    -- SELF-VALIDATING, it moves no value: the caller names an instance, the
    -- committed point its failed read saw (settled_to, world_swing), a short
    -- code and its door. A report whose point is not the instance's own under
    -- its lock is not counted; one count per 25 s per instance; held while many
    -- instances fail at once. Only 20 counts over 15 min with no commit act,
    -- and then the world restarts (world = null at the unmoved point) or the
    -- hunt ends through hr_hunt_forfeit at its last commit (gold 0). No new
    -- target: every seat it can end is one of the named instance's own.
    'hr_hunt_engine_fault(uuid,bigint,bigint,text,text)',
    -- ── ADDED 2026-12-15 — MARKET-PIECES (1271-market-pieces.sql) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so link 27's declared
    -- removals are EMPTY. Each claim re-derived (S-118):
    --
    -- SELF-VALIDATING: the caller names a slot, a key, a PIECE id and an ASK.
    -- The piece must be a free Rare, Very Rare or Signature row of the caller's
    -- OWN account (trait_pieces, locked FOR UPDATE), not worn, not escrowed. The
    -- floor is the store's bid and the ceiling the config's multiple of the
    -- generated book value, both read under the lock; the fee, the TTL and the
    -- list caps are server config, read under the account's Storage lock. The
    -- piece's own row is escrowed in place, never copied.
    'hr_market_piece_list(uuid,integer,uuid,uuid,bigint)',
    -- SELF-VALIDATING, a cross-account transfer: a listing id and a MAX price.
    -- The price comes off the LOCKED listing; the same account is refused; both
    -- purses lock in user order, LAST; the per-account spend and proceeds caps
    -- are read under those locks; conserved (buyer -ask, seller +ask-cut, cut
    -- burned) and journalled both sides. The piece's row moves to the buyer
    -- unworn and unescrowed. NO NEW TARGET: p_user and p_slot are the hr_apply
    -- pair; the seller is read off the locked row, never named by the caller.
    'hr_market_piece_buy(uuid,integer,uuid,uuid,bigint)',
    -- read-only in value (it spends a read counter): open piece listings by
    -- slot and rarity, cheapest first, <= 50 a call, no account id or name.
    -- RESTATED 2026-12-22 (1550-market-trait-filter.sql): two more filters, a
    -- Trait id and a lowest rank. The same rows, narrowed: nothing more is told.
    'hr_market_pieces(uuid,integer,text,text,text,integer,text,integer)',
    -- ── ADDED 2026-12-04 — UNLOCK_BUY AT THE SHOWN PRICE (lane/sec-fix-b, Security B-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1130-unlock-shown-price.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: the same caller-supplied surface as the
    -- five-argument hr_unlock_buy below (p_user the engine's VERIFIED subject,
    -- a slot it owns, a version, a key, an OFFER ID) plus p_price, the gold the
    -- player was SHOWN, which can only REFUSE: it is compared with the offer
    -- row's gold under the hero's lock and the row's FOR SHARE lock, and an
    -- equal price hands the call to the five-argument verb unchanged. It moves
    -- no value of its own and charges nothing a client names.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text,bigint)',
    -- ── ADDED 2026-12-03 — A REFUSED PRESS'S DECISION (lane/qa13-server2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1121-press-key-first.sql's.
    -- READ-ONLY, the strongest form an entry here can take: stable sql, one
    -- primary-key read of player_intents, no row written, so it cannot be
    -- replayed into a gain. NO NEW TARGET: p_user and p_slot are the engine's
    -- VERIFIED subject (the pair it passes to hr_apply), p_idem the request's
    -- own key, and it answers only that account's stored decision for that
    -- hero and that very request name (an account not admitted reads null).
    'hr_press_decided(uuid,integer,uuid,text)',
    -- ── ADDED 2026-11-22 — THE WATCHED STAMP (lane/watched-stamp, AR-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1060-watched-stamp.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_user and p_slot are the engine's VERIFIED
    -- subject (the viewed ask's own), the same pair it already passes to
    -- hr_hunt_instance_read. It writes ONE row, that hero's own hunt_watch mark,
    -- from that hero's own server rows (Level XP, the open session's tally, a
    -- trained skill) and the server clock, and refuses every client role and
    -- hr_tick by its body. It moves no value: the mark is display only, the
    -- away card's baseline, and can only make that hero's own card say less.
    'hr_hunt_watch_note(uuid,integer)',
    -- ── ADDED 2026-11-22 — "WEAR UPGRADES", THE SERVER'S PICK (lane/c-company FB-6) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1051-company-start.sql's.
    -- SELF-VALIDATING, NO NEW TARGET: p_uid is the engine's VERIFIED subject, the
    -- same parameter it already passes to hr_apply, and every line names one of
    -- that account's own heroes. Each hero's lines go on as ONE hr_apply equip
    -- delta (ownership, slot, requirement, two hands, under the hero's lock),
    -- only in town and idle; a pass between two of the account's own idle heroes
    -- goes through its Storage (hr_bank_move_stack, journalled). It mints
    -- nothing: a piece only moves from one own bag to an own body.
    'hr_company_wear_apply(uuid,integer[],jsonb,uuid)',
    -- ── ADDED 2026-11-21 — THE NARROW TOWN READ (lane/c-settle-cost FB-4) ──
    -- At the HEAD, an INSERTION: it removes nothing, so link 25's declared
    -- removals do not move. The function is 1048-narrow-town-read.sql's.
    --
    -- READ-ONLY: a STABLE projection of ONE character the caller names, each field
    -- by hr_state_of's own definition (which hr_engine already reads whole for the
    -- same character): the town engine's inputs, the pointer and the version. It
    -- writes nothing and refuses every client role and hr_tick by its body too.
    'hr_tick_town_state(uuid,integer)',
    -- ── ADDED 2026-11-19 — THE DEFERRED LEASE (lane/c-server-cost) ────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING, and it moves no value: it only ENDS leases (lease_until just
    -- before now()) of the hunt body whose holder it derives server-side from p_body, of
    -- the sessions named (at most 500), still live. A lease only keeps a second body
    -- off an instance while one may be settling it; hr_hunt_apply_instance's swing
    -- and version CAS decide whether any settle lands, so a lease freed too early
    -- (even by a compromised engine) costs a refused race, never a double credit.
    'hr_hunt_lease_free(integer,uuid[])',
    -- ── ADDED 2027-03-05 — THE GAME MASTER'S STOP (lane/c-gm-tools) ───────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- SELF-VALIDATING: p_gm is the engine's VERIFIED subject, and both refuse unless
    -- it holds a row of hr_gm_accounts, which only a migration writes. The gate ends a
    -- hunt by the statement hr_hunt_leave runs and journals; it moves no value. The
    -- result journals one row. A town job's stop is then the player's own
    -- runSetActivity on that hero: collect, then switch.
    'hr_gm_stop_gate(uuid,uuid,integer,text,uuid)',
    'hr_gm_stop_result(uuid,uuid,integer,text)',
    -- ── ADDED 2027-02-10 — THE ACCRUE READ (lane/c-settle-cost-2) ─────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- READ-ONLY: index.ts's accrue read for the VERIFIED subject's own hero (the
    -- slot is a row the caller owns). With no open hunt it is hr_state_of, the
    -- envelope the engine already reads; with one, seven of that envelope's own
    -- scalars (the pointer, the version, the clock, the rested bank). It writes
    -- nothing, takes no value, names no other player.
    'hr_accrue_read(uuid,integer)',
    -- ── ADDED 2027-01-12 — THE ACCOUNT MARKET (lane c-market-account) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. The v2 entries below keep their
    -- stale TEXT (their functions are dropped). Each claim re-derived:
    --
    -- SELF-VALIDATING, the v2 claim on the account: the caller names a slot, a
    -- key, a version, a source (bag|storage), an item, a count and an ASK about
    -- its OWN goods. Listable comes from the generated catalogues (hr_market_items),
    -- the floor is the shop's bid, the ceiling the config's; the fee, the TTL and
    -- every cap are server config; the per-account caps are read under the
    -- account's Storage lock. Moves the account's own goods into escrow and burns
    -- a fee through hr_purse_move. Target (p_user, p_slot), the hr_apply pair.
    'hr_market_list(uuid,integer,bigint,uuid,text,text,bigint,bigint)',
    -- SELF-VALIDATING: a listing id of the caller's OWN account (refused
    -- not_yours otherwise); the delete is the arbiter and the units return to the
    -- account's Storage. No price, no count, no target beyond (p_user, p_slot).
    'hr_market_cancel(uuid,integer,uuid,uuid)',
    -- SELF-VALIDATING, the one cross-account transfer: a listing id, a count, a
    -- MAX price and a destination. The price comes off the LOCKED row; the same
    -- account (any hero) is refused; both purses lock in user order, LAST; the
    -- buyer's spend and the seller's proceeds are capped per ACCOUNT per day under
    -- those locks; conserved (buyer -gross, seller +net, cut burned), journalled
    -- with no counterparty in any client-readable row (market_sales holds both).
    -- A compromised engine names both sides only inside those caps.
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint,bigint,text)',
    -- read-only in value (it spends a rate counter): per-item summaries of open
    -- asks and sales, no account id or name; <= 50 items a call; switch-gated.
    'hr_market_browse(uuid,integer,text[],text,integer)',
    -- read-only in value: one item's cheapest 50 asks (listing ids only; "mine"
    -- marks the caller's own account), its daily line and its last 10 sales.
    'hr_market_item(uuid,integer,text)',
    -- read-only in value: the caller's OWN account's listings, 30-day market
    -- history from its own ledger rows and today's cap usage.
    'hr_market_mine(uuid,integer)',
    -- ── ADDED 2026-10-25 — THE CHARACTER SHEET (lane character-window) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the md5 of the character's skill levels, worn set,
    -- combat style, active buffs and hr_perks_of — values hr_state_of and
    -- hr_perks_of already answer the engine. Target (p_user, p_slot), the
    -- hr_state_of pair.
    'hr_character_sheet_inputs(uuid,integer)',
    -- SELF-VALIDATING: writes ONE display row (hr_character_sheets) for the
    -- (p_user, p_slot) the engine already reads, only when the fingerprint it
    -- is handed equals the current one, stamped with the calling engine's
    -- payload hash, bounded (an object, <= 2 KB). No fight,
    -- price, gate or other player reads the row; it moves no value. Answers
    -- hr_state_of, which the engine already holds.
    'hr_character_sheet_put(uuid,integer,text,text,jsonb)',
    -- ── ADDED 2026-10-23 — THE INSTANCE SETTLE (lane S1, HUNT_SCREEN_SPEC §1.3) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only (STABLE): the instance the caller's OPEN session hunts in — its
    -- clock, world, the keyed-seed secret hr_seed(null, 0, 'hunt:' || instance)
    -- — and every OPEN member's session and hr_state_of. Its target argument is
    -- (p_user, p_slot), the hr_state_of pair; the members it adds are characters
    -- the engine already reads and settles (it holds hr_state_of / hr_apply).
    'hr_hunt_instance_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: under the instance lock and its
    -- world_swing CAS, with the member set held to the instance's open sessions,
    -- it CALLS hr_apply (every invariant of each member's value half, under that
    -- member's character lock) and the session applier (swing CAS, window, bag,
    -- per-lane use caps, falls journalled, every end re-proved), plus the kill
    -- bound, the value bound, the store's catalogue prices, the stamina bound
    -- and the world's shape and byte bound — in ONE subtransaction; a refusal
    -- anywhere rolls every member back. It pays nothing hr_apply would refuse.
    'hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)',
    -- ── ADDED 2026-10-22 — THE HUNT SETTLE (ruling HR-2026-10-14, lane C2) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Each claim re-derived:
    --
    -- read-only: the id of the character's OPEN session or null. Same target
    -- argument as hr_state_of (p_user, p_slot), one indexed row.
    'hr_hunt_open_of(uuid,integer)',
    -- read-only (STABLE): one open session — clock, bag, action bar — and the
    -- session secret hr_seed(user, slot, 'hunt:' || id), i.e. a value the
    -- engine could already ask hr_seed for. Accepts no target the engine is
    -- not already authorised for (the hr_apply/hr_state_of pair).
    'hr_hunt_engine_read(uuid,integer)',
    -- SELF-VALIDATING, the hr_apply claim: it CALLS hr_apply (which re-checks
    -- every invariant of the value half under its own version CAS) and
    -- hr_hunt_settle_session (swing CAS, window, bag, use caps, presses only
    -- shrink, falls journalled, every end re-proved), in ONE subtransaction —
    -- a refusal in either half rolls both back. Its own writes are the press
    -- (validated as hr_hunt_use validates one) and a buff queue admitted only
    -- when this window's bag uses paid for every new segment. It pays nothing
    -- hr_apply would refuse.
    'hr_hunt_apply(uuid,integer,uuid,bigint,uuid,jsonb,jsonb,jsonb,jsonb,boolean)',
    -- NOT READ-ONLY, bounded: the CLOSED-MODE answer for a refused edge call
    -- (Security, closed-mode review item 4). Asked only after hr_rate_gate
    -- refused (p_user, p_slot) — the pair the engine already passes it. It
    -- reads hr_admitted for that user and, when not admitted, writes ONE
    -- hr_rejections aggregate upsert (code 'closed') for that user; it moves
    -- no value and names no other target.
    'hr_engine_closed(uuid,integer,text)',
    -- ── ADDED 2026-10-10 — THE PRESENCE HORIZON (Game Designer ruling on B1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list.
    --
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING: the caller names
    -- only (p_user, p_slot), the pair it already passes to hr_state_of. The
    -- answer is hr_offline_cap_ms bounded by the character's own
    -- hr_return_anchor; its ONE write is a forfeit of an absence whose horizon
    -- is spent and past, made THROUGH hr_apply (version CAS, journalled
    -- intent horizon_forfeit, key derived from the anchor) and moving only
    -- accrued_to forward to now(). It can pay nothing: no gold, no item, no XP.
    'hr_accrue_cap_ms(uuid,integer)',
    -- ── ADDED 2026-10-06 — THE SHADOW PARITY PROBE (Security ruling 1) ──
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- READ-ONLY (STABLE): the fetch returns ONE open probe row of ONE
    -- character, and only to the holder the ROSTER leased that character to,
    -- inside the lease. Its payload is a snapshot the engine itself built from
    -- hr_state_of, which hr_engine already reads for any character it names.
    -- NO NEW TARGET: (p_user, p_slot) is the pair the engine already passes to
    -- hr_state_of and hr_tick_settle.
    'hr_tick_probe_fetch(text,uuid,integer,text)',
    -- NOT READ-ONLY, and the claim rests on its WRITE TARGET: its only write
    -- is the operator table the probe owns (RLS forced, no policy, no client
    -- or engine grant, classified operational + player_value_exempt). It
    -- writes no player_state, no ledger, no inventory, no hr_tick_ownership
    -- (it takes no row lock either), no shadow row and no frame — proved by
    -- execution over EVERY user table's transaction tuple counters in its
    -- migration's p3. SELF-VALIDATING: the caller names a holder, a character
    -- and a window, and the window must be the character's journalled SHADOW
    -- CHAIN HEAD under a lease the roster stamped — so it can only measure a
    -- span the fence actually tiled, never invent one, and an armed channel
    -- cannot reach it at all. Nothing reads its rows to decide a number a
    -- player can spend, rank or trade. NO NEW TARGET.
    'hr_tick_probe_commit(text,uuid,integer,text,timestamp with time zone,timestamp with time zone,text,bigint,jsonb,jsonb)',
    -- ── ADDED 2026-09-23 — THE PARTY FENCE AND ITS PREDICATE (M8 S2) ────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ hr_party_tick_settle IS NOT READ-ONLY, and the claim rests on
    -- SELF-VALIDATING, re-derived rather than carried across from
    -- hr_tick_settle's entry. It is the world tick's ONE door to player value
    -- for a PARTY, and its whole caller-supplied surface is a holder name, a
    -- party id, a window [from,to), an idempotency uuid and an array of 1..4
    -- member objects — every one of which is CHECKED AGAINST THE DATABASE
    -- before a value moves:
    --   * THE LEASE, at party grain. The caller must name a party the ROSTER
    --     handed it, in its own holder name, inside the lease window.
    --     hr_party_roster is executable by `hr_tick` and by NOTHING ELSE, and
    --     hr_engine is asserted NOT to hold it, so a settling role
    --     structurally cannot stamp its own lease.
    --   * THE PARTY LOCK, taken FIRST, which is what serialises a settle
    --     against a join, a leave and a kick.
    --   * THE WATERMARK CAS, the PARTY's, computed once under that lock and
    --     byte-identical in every term to hr_tick_settle's own.
    --   * INVARIANT 8, PER MEMBER: `player_state.accrued_to` must EQUAL the
    --     party watermark. An inequality either way is a broken invariant and
    --     the whole call is refused — there is no branch that reconciles.
    --   * THE LIVE MEMBER SET, re-counted UNDER THE LOCK and asserted equal to
    --     the declared set with no member named twice. A subset is a partial
    --     settle, which pays some members a split computed from all of them —
    --     a mint, and the one defect that cannot be recovered after the fact.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE per member
    --     (`delta->>'accrued_to' = p_window_to`), and the delta's top-level
    --     key set is asserted to be a solo combat settle's, so attribution
    --     cannot ride in the delta and no unknown key can reach hr_apply.
    --   * AND THEN hr_apply RE-VALIDATES EVERY INVARIANT regardless of caller.
    --     It is the only money writer; this function computes and fences and
    --     never moves a value except through it, once per member, inside ONE
    --     transaction whose savepoint rolls the whole fan-out back if any
    --     member cannot be paid.
    -- NO NEW TARGET: the members it names are (user, slot) pairs the engine
    -- already passes to hr_apply and hr_state_of. The holder of hr_apply can
    -- already WRITE any character it names; this is strictly NARROWER.
    --
    -- ⚠ hr_partied IS READ-ONLY, which is the strongest form an entry here can
    -- take: `stable sql`, one EXISTS over party_member joined to party_hunt,
    -- no row written, so it cannot be replayed into a gain. NO NEW TARGET —
    -- (p_user, p_slot), the same pair again. WHY THE ENGINE NEEDS IT: it is
    -- invariant 8's fence at the intent door. A partied character's own
    -- `accrue` is refused `party_settle_required` and every other
    -- collectsFirst verb `party_hunt_running`, because the timing of an
    -- ordinary client intent would otherwise re-price a window three other
    -- players are paid from — CLAUDE.md §1's target property failing by timing
    -- rather than by number. No client role holds it: a client-callable
    -- membership predicate is an oracle it can sweep.
    'hr_party_tick_settle(text,uuid,timestamp with time zone,timestamp with time zone,uuid,jsonb)',
    'hr_partied(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE HUNT'S TWO READS (M6) ───────────────────
    -- At the HEAD, an INSERTION: it removes nothing, so PART 1f-ii grades this
    -- link with an EMPTY declared-removals list. Position carries no meaning —
    -- check (7) tests membership with `<> all (...)`.
    --
    -- ⚠ BOTH ARE READ-ONLY, WHICH IS THE WHOLE CLAIM, and it is the strongest
    -- form an entry on this list can take: neither writes a row, so neither can
    -- be replayed into a gain, and a forged call returns another shape of data
    -- the caller can already reach. Both are asserted STABLE and both are
    -- asserted free of INSERT/UPDATE/DELETE by their own migrations' section-4
    -- gates, which run at apply time and refuse to install a body that grew a
    -- write.
    --
    -- NO NEW TARGET. Each takes (p_user, p_slot) — the SAME pair the engine
    -- already passes to hr_state_of and hr_apply, both of which it already
    -- holds. The holder of hr_apply can already WRITE any character it names;
    -- these are strictly NARROWER than what it already has, and they exist so
    -- the ONE envelope the client renders carries the hunt readout rather than
    -- the browser growing a second read of its own (HUNT_ANALYZER_UI.md §6).
    --
    -- WHY THE ENGINE NEEDS THEM: hr_state_of calls both, and hr_state_of is
    -- itself engine-only. They are granted to hr_engine ONLY — no client role
    -- holds either, which tests/hunt-analyzer.mjs A5 and the vigour guard both
    -- assert by executing has_function_privilege rather than by reading a grant
    -- line.
    'hr_hunt_analyzer(uuid,integer)',
    'hr_vigour_of(uuid,integer)',
    -- ── ADDED 2026-09-22 — THE BESTIARY TROPHY PAIR ─────────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- read-only (STABLE) projection of the CLAIMED trophy rows for ONE
    -- character: kind='collection', period_key='', key like 'trophy:%'. It
    -- writes nothing and calls nothing that writes. SELF-VALIDATING: the row
    -- set is bounded STRUCTURALLY by the key prefix and by (user, slot) — there
    -- is no parameter through which a caller can widen it. WHY THE ENGINE NEEDS
    -- IT: 2026-09-22-state-of-trophy-prefix.sql removed the trophy population
    -- from hr_state_of's generic envelope (it would breach the 1000-row cap and
    -- silently truncate a player's quest state), so this is now the ONLY door
    -- to it — the same position hr_bestiary_of and hr_collection_of are in.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of.
    'hr_trophy_of(uuid,integer)',
    -- NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived. Its
    -- whole caller-supplied surface is: a character slot, a MONSTER ID
    -- (validated against hr_activities kind='combat', the generated,
    -- client-unwritable catalogue), a STAGE (bounded 1..4 against the server's
    -- own ladder) and an idempotency uuid. THERE IS NO KILL-COUNT PARAMETER —
    -- the threshold is judged against a counter the function reads itself from
    -- player_progress, under the SAME advisory lock hr_apply takes — so a
    -- forged count is not refused, it is unrepresentable.
    -- ⚠ AND IT MINTS NOTHING: no gold, no gems, no items, no XP, no multiplier.
    -- It writes ONE flag row (value 1, on conflict do nothing, so a replay is a
    -- refusal) and ONE zero-valued ledger row. The trophy's power is DERIVED
    -- from the kill counters on every read (src/core/trophies.js) and is
    -- already on before this is called, so there is no value here for a forged
    -- or replayed call to move — which is why the CLAUDE.md §1 target property
    -- holds by construction rather than by a clamp. Measured, not asserted:
    -- the migration's §5(e) compares gold/gems/xp/inventory AND accrued_to
    -- across a real claim. NO NEW TARGET: p_user again.
    'hr_trophy_claim(uuid,integer,text,integer,text)',
    -- ── ADDED 2026-09-21 — THE WORLD TICK'S ONE DOOR ───────────────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1/2/5/6/8/9:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim rests on SELF-VALIDATING, re-derived.
    -- hr_tick_settle is the FENCE in front of hr_apply for the world tick, and
    -- it is the ONLY route the tick has to player value: the roster WITHDREW
    -- the tick's raw hr_apply grant and this function replaced it. Its whole
    -- caller-supplied surface is a holder name, a (user, slot, channel), a
    -- version, a window [from,to), an idempotency uuid and a delta — and every
    -- one of those is CHECKED AGAINST THE DATABASE before a value moves:
    --   * THE LEASE. The caller must name a character the ROSTER handed it, in
    --     its own holder name, inside the lease window. hr_tick_roster is
    --     executable by `hr_tick` and by NOTHING ELSE, and hr_engine is
    --     asserted NOT to hold it (fence e19), so a settling role structurally
    --     cannot stamp its own lease. "Choose whose world ticks" is closed one
    --     level deeper than a grant.
    --   * THE WATERMARK CAS, under `select ... for update` on player_state
    --     taken BEFORE any comparison: a window at or after the settled mark is
    --     accepted, a window behind it is refused whatever its version and
    --     whatever its key. This holds against a client accrue, a client
    --     collect, a second tick process and a replay of the same call.
    --   * THE DECLARED WINDOW IS BOUND TO THE PAID ONE
    --     (`p_delta->>'accrued_to' = p_window_to`), so a caller cannot name
    --     ten seconds and hand over an hour.
    --   * THE VERSION, and then hr_apply re-validates every invariant regardless
    --     of caller — ONE call site, after every check, no tick-specific clamp
    --     and no fast path.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this is strictly NARROWER than what it already has.
    -- WHY THE ENGINE NEEDS IT: hr_apply's impersonation seam tests
    -- `v_role = 'hr_engine'` literally, so the tick cannot reach hr_apply as
    -- `hr_tick` at all (S-1, proved by execution); the edge arrives as
    -- hr_engine and this is the door it knocks on. Granted to hr_engine ONLY —
    -- fence e18c asserts `hr_tick` does NOT hold it, because that would be
    -- a door that cannot open and would journal a forgery alert every fire.
    -- ── RESTATED 2026-09-23 — THE TENTH ARGUMENT (M3 shadow-state chain) ─
    -- A REPLACEMENT, not an insertion: this chain's first, and the removed
    -- line is declared in tests/run-sql-tests.mjs PART 1f-ii. The entry is
    -- keyed on `regprocedure`, so a signature change is a DIFFERENT string
    -- and the old one now names a function that does not exist — reported
    -- under `lost` while the real door raises
    -- `engine_execute_outside_allowlist` on the nightly cron every night.
    --
    -- ⚠ THE CLAIM IS UNCHANGED, AND IT IS RE-DERIVED RATHER THAN CARRIED.
    -- The tenth argument is `p_shadow_state jsonb`, and it is the ONLY
    -- caller-supplied value on this function that is neither checked against
    -- the database nor handed to hr_apply. It does not need to be, because it
    -- cannot reach player value at all:
    --   * IT IS WRITTEN ONLY ON THE SHADOW BRANCH, the branch with no
    --     hr_apply call in it, under the same row lock as the watermark it
    --     chains. On the ARMED branch a non-null one is REFUSED
    --     (`shadow_state_while_armed`) before hr_apply is reached — never
    --     ignored, because a carrier silently dropped on the branch that pays
    --     is how a stale proposal would be believed.
    --   * IT IS STORED VERBATIM AND READ BACK BY THE SAME ROLE that wrote it,
    --     into `hr_tick_ownership.shadow_state` — a column on an operator
    --     table that no client role can read or write, bounded by its own
    --     CHECK constraint, and CLEARED together with `shadow_accrued_to`
    --     the moment an armed settle succeeds.
    --   * NOTHING READS IT TO DECIDE A NUMBER A PLAYER CAN SPEND. Its only
    --     consumer is the next SHADOW window, whose entire output is
    --     `hr_tick_shadow` — classified `operational` +
    --     `player_value_exempt` in tests/restore-census.baseline.json on
    --     exactly the basis that losing every row of it costs a measurement
    --     and not a progression.
    -- NO NEW TARGET: p_user is still the parameter the engine already passes
    -- to hr_apply and hr_state_of, and every other check of the fence — the
    -- lease, the watermark CAS under `for update`, the declared-window
    -- binding, the version — is untouched and runs in the same order.
    'hr_tick_settle(text,uuid,integer,text,bigint,timestamp with time zone,timestamp with time zone,uuid,jsonb,jsonb)',
    -- (hr_quartermaster_buy and hr_dungeon_settle left this list 2026-11-20 with the old dungeons and the scrip, plan L10:
    --  the approved cuts (lane/c-approved-cuts) drop both, so either re-created and granted to hr_engine reads
    --  engine_execute_outside_allowlist.)
    -- ── ADDED 2026-09-10 — THE ATTENDED KILL LEDGER PROJECTION ──────────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2, 5 and
    -- 6: it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- READ-ONLY: `language sql`, `stable` — three CTEs over hr_kill_credit_log
    -- and player_state and a jsonb_build_object. No PL/pgSQL body through which a
    -- later edit could smuggle a write without the language keyword changing,
    -- which is the same strongest-available shape the three link-6 projections
    -- carry. The authoring migration's GATE(b) asserts that shape rather than
    -- describing it.
    -- SELF-VALIDATING: fixed output, its own per-target and per-key ceilings, and
    -- it sums `credit` (what hr_bounty_kill_cap allowed) and never `claimed`
    -- (what the client sent). GATE(e2) executes that distinction.
    -- NO NEW TARGET: (p_user, p_slot) — the exact pair the engine already hands
    -- hr_apply and hr_state_of. The holder of hr_apply can already WRITE any
    -- character it names; this lets it READ one integer per monster for one of
    -- them, out of a table hr_engine holds no privilege on (GATE(c)). The third
    -- argument, p_upto, is the engine's own hr_state_of now() and is CLAMPED with
    -- least(p_upto, now()), so it can only ever SHRINK the projected window —
    -- Security condition C6, executed by that migration's GATE(e6).
    -- WHY THE ENGINE NEEDS IT: the settle is the ONE writer of loot and gold, and
    -- it priced attended windows by re-simulating them as unattended — measured
    -- 9 kills against 15 the server had already accepted, i.e. 38% of a session's
    -- drops confiscated. See docs/design/attended-loot-credit.md.
    'hr_attended_kills(uuid,integer,timestamp with time zone)',
    -- ── ADDED 2026-08-20 — THE THREE LIVE-PROGRESS READ PROJECTIONS ─────
    -- At the HEAD again, an INSERTION, for the same reason as links 1, 2 and 5:
    -- it removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- All three are READ-ONLY (`stable sql`) dedicated projections for ONE
    -- character, added by 2026-08-20-bestiary.sql / 2026-08-21-collection.sql /
    -- 2026-08-20-renown.sql. hr_state_of stopped serving the ev:kill_monster:%
    -- and ev:loot:% populations (2026-08-21-streak-state.sql) because together
    -- they approach its 1000-row envelope cap, so the engine reads them through
    -- these instead. SELF-VALIDATING and NO NEW TARGET, the same claim
    -- hr_state_of / hr_perks_of make: each takes (p_user, p_slot) — the exact
    -- pair the engine already passes to hr_apply and hr_state_of — reads a
    -- STRICT SUBSET of what hr_state_of's envelope used to carry, writes nothing,
    -- calls nothing that writes, and exposes no target the holder of hr_apply
    -- could not already reach.
    'hr_bestiary_of(uuid,integer)',
    'hr_collection_of(uuid,integer)',
    'hr_renown_of(uuid,integer)',
    -- ── ADDED 2026-08-17 — THE THREE MARKET WRITERS ─────────────────────
    -- At the HEAD, an insertion, for the same reason as links 1 and 2: it
    -- removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ THE LARGEST SINGLE WIDENING SINCE hr_apply: three writers at once, and
    -- ONE OF THEM MOVES VALUE BETWEEN TWO PLAYERS. The c_engine_allow claim is
    -- "read-only or SELF-VALIDATING, and it accepts no target the caller is not
    -- already authorised for". None of these is read-only, so the whole claim
    -- rests on the other two clauses, re-derived rather than asserted:
    --
    --   SELF-VALIDATING. The entire caller-supplied surface of the three is a
    --   character slot, an idempotency uuid, a version, and then: an ITEM ID +
    --   COUNT + ASK (list), a LISTING ID (cancel), a LISTING ID + COUNT (buy).
    --   No price crosses on a buy — ask_each is read off the listing row under
    --   its own lock — no timestamp, no name, no fee rate, no counterparty. The
    --   item must be `tradeable` in the generated, client-unwritable hr_items;
    --   the tax rate and every ceiling come from hr_market_config; the seller
    --   name is derived from profiles; every clock is now(). Each function
    --   re-reads its listing FOR UPDATE and re-validates under hr_apply's own
    --   advisory lock, refuses a stale version, and is clamped per call (a gross
    --   ceiling) AND per DAY (list churn; gold sent; gold received) from the
    --   append-only ledger — the dimension a rate limit does not bound.
    --
    --   THE TARGET CLAUSE, STATED HONESTLY (Security M2). The earlier draft
    --   claimed "the engine cannot select a victim". That is FALSE and is the
    --   correction: the engine holds hr_market_list(p_user, …) for ANY user, so a
    --   compromised engine can open a listing FOR a victim it names and then
    --   settle it to itself with hr_market_buy — it can choose both sides of a
    --   trade. What admits these three is therefore NOT "no victim" but BOUNDED
    --   BLAST RADIUS: every path is a CONSERVED transfer of TRADEABLE items
    --   (buyer -gross, seller +net, tax burned — nothing minted, nothing an
    --   honest player did not already own), the item must be `tradeable` in the
    --   client-unwritable hr_items, BOTH SIDES ARE JOURNALLED (transfer +
    --   self_trade in meta), and the flows are CLAMPED PER DAY off the
    --   append-only ledger on three dimensions the engine cannot widen: escrowed
    --   item quantity (list), gold sent (buy) and gold received (buy).
    --   ⚠ THOSE CLAMPS ARE THE MARKET'S OWN, NOT hr_day_budget_check. A market
    --   transfer is conserved, so it is deliberately absent from the mint
    --   budget's qty dimension — charging a sale to the seller's daily inflow
    --   would let a stranger drain their accrual (the griefing vector in
    --   hr_market_buy's header). So the item-drain and gold-move ceilings live
    --   here and only here. p_user is the parameter the engine already passes to
    --   hr_apply.
    --
    --   WHY THE ENGINE NEEDS THEM: hr_apply is single-character by construction
    --   — one lock, one version, one journal target — so a delta shape that
    --   could move a second player's gold would be the most dangerous key in the
    --   engine's vocabulary. Without these three, the only writer of a
    --   cross-player transfer is the client, which is the hole this whole
    --   program was opened to close.
    'hr_market_list(uuid,integer,bigint,uuid,text,bigint,bigint)',
    'hr_market_cancel(uuid,integer,bigint,uuid,uuid)',
    'hr_market_buy(uuid,integer,bigint,uuid,uuid,bigint)',
    -- ── ADDED 2026-08-16 — THE FIRST WRITER ADDED SINCE hr_apply ────────
    -- At the HEAD again, and for the same reason as the link above: an
    -- insertion removes nothing, so PART 1f-ii grades this link with an EMPTY
    -- declared-removals list. Position carries no meaning — check (7) tests
    -- membership with `<> all (...)`.
    --
    -- ⚠ NOT READ-ONLY, and the claim is made on the OTHER clause. It writes
    -- one player_progress unlock row, one player_state gold/version update and
    -- one player_ledger row. SELF-VALIDATING is what admits it, and concretely:
    -- its whole caller-supplied surface is ONE OFFER ID (a primary key in the
    -- generated, client-unwritable hr_unlock_offers) — no price, no quantity,
    -- no item, no rung, no timestamp; every number it writes comes from that
    -- table or from the character's own row read under the SAME advisory lock
    -- hr_apply takes; the row it writes is independently policed by the
    -- player_progress_unlock_guard trigger, which refuses an off-ladder rung, a
    -- regression and a mis-filed kind whatever this function proposes; and it
    -- is clamped per call (one rung) and per DAY (20 unlocks, counted from the
    -- append-only ledger), which is the dimension a rate limit does not bound.
    -- NO NEW TARGET: p_user is the parameter the engine already passes to
    -- hr_apply and hr_state_of. WHY THE ENGINE NEEDS IT: hr_apply structurally
    -- cannot write a level ('unlock' is deliberately absent from its delta
    -- allowlist), so without this the only writer of a permanent capability is
    -- the client.
    'hr_unlock_buy(uuid,integer,bigint,uuid,text)',
    -- ── ADDED 2026-08-16 — TWO REVIEWED ENGINE READS ────────────────────
    -- At the HEAD, not appended: this array is DERIVED from
    -- 2026-08-11-grant-hygiene.sql by tools/derive-grant-hygiene.mjs, and an
    -- append would have to rewrite the previous last entry to add a comma —
    -- a MODIFIED line. An insertion removes nothing, which is why this chain's
    -- declared-removals list in PART 1f-ii is empty. Position carries no
    -- meaning here: check (7) tests membership with `<> all (...)`.
    --
    -- read-only (STABLE, and 2026-08-16-claim-reward.sql §4 asserts the
    -- declaration rather than trusting it) claim lookup for ONE character.
    -- SELF-VALIDATING in the dimension that matters: the period keys it reads
    -- are the server's own hr_utc_day_key(now()), never an argument, so the
    -- row set is structurally bounded to '' + today + yesterday and no call
    -- can widen it into a history scan. It adds NO TARGET the engine could
    -- not already reach — the engine already holds hr_apply(uuid,…) and
    -- hr_state_of(uuid,int), both of which take the same p_user — so this is
    -- strictly a narrower read of data hr_state_of's envelope is the peer of.
    'hr_claim_lookup(uuid,integer,text,text)',
    -- read-only permanent-capability read for one character: rooms, plots,
    -- property tier and unlocked recipes. Writes nothing and calls nothing
    -- that writes. On the list for the same reason hr_offline_cap_ms is —
    -- a perk multiplies a whole night's grant, so the engine must be TOLD its
    -- capabilities rather than compute them. Same target argument as above:
    -- p_user is a parameter the engine already passes to hr_apply.
    'hr_perks_of(uuid,integer)',
    -- the only writer; bounded by its own re-validation, which is the design
    'hr_apply(uuid,integer,bigint,uuid,jsonb)',
    -- returns the post-write envelope for one character the engine was told to act for
    'hr_state_of(uuid,integer)',
    -- the accrual PRNG seed; returns a hash, never the 256-bit server secret
    'hr_seed(uuid,integer,text)',
    -- derived leaderboard value; read-only, one character
    'hr_total_level(uuid,integer)',
    -- pure function of its argument
    'hr_level_from_xp(bigint)',
    -- pure function of its argument
    'hr_xp_for_level(integer)',
    -- read-only, one integer, bounded at 24h by its own ceiling; on the list because
    -- capMs multiplies a whole night's grant, so the engine must not own its own cap
    'hr_offline_cap_ms(uuid,integer)',
    -- writes one UNLOGGED counter row for the user it was handed; on the list because
    -- the alternative, granting hr_rate_ok, lets the caller name its own limit
    'hr_rate_gate(uuid,integer,text)'
  ];
begin
  -- (1) PUBLIC=EXECUTE, asked directly.
  --     `proacl is null` is NOT "no grants" — it means the ACL is the hardwired
  --     acldefault('f', owner), which contains PUBLIC=X. That is the exact
  --     state a `create function` with no revoke lands in, so it is the single
  --     most important row of this whole function.
  select coalesce(jsonb_agg(format('%s(%s)', p.proname,
                                   pg_get_function_identity_arguments(p.oid))
                            order by p.proname), '[]'::jsonb)
    into v_public_exec
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p')
     and (p.proacl is null or p.proacl::text ~ '(\{|,)=[a-zA-Z*]*X');

  -- (2) Client-executable and NOT approved. Covers anon and authenticated, and
  --     covers procedures, and covers a new overload of an approved name.
  select coalesce(jsonb_agg(format('%s(%s) → %s', x.proname, x.identity_args, x.grantee)
                            order by x.proname, x.grantee), '[]'::jsonb)
    into v_unapproved
    from (
      select p.proname, pg_get_function_identity_arguments(p.oid) as identity_args, g.grantee
        from pg_proc p
        join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('anon'),('authenticated')) g(grantee)
       where n.nspname = 'public' and p.prokind in ('f','p')
         and has_function_privilege(g.grantee, p.oid, 'execute')
    ) x
   where not exists (select 1 from public.hr_client_rpc_baseline b
                      where b.proname = x.proname and b.identity_args = x.identity_args
                        and b.grantee = x.grantee);

  -- (3) An approved RPC that is no longer reachable. Not a security failure —
  --     a BROKEN FEATURE — so it is reported, loudly, and never fatal.
  select coalesce(jsonb_agg(format('%s(%s) → %s', b.proname, b.identity_args, b.grantee)
                            order by b.proname), '[]'::jsonb)
    into v_lost
    from public.hr_client_rpc_baseline b
   where not exists (
     select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = b.proname
        and pg_get_function_identity_arguments(p.oid) = b.identity_args
        and has_function_privilege(b.grantee, p.oid, 'execute'));

  -- (4) TRUNCATE bypasses row-level security entirely, so RLS is not a backstop
  --     for it. No client ever needs TRUNCATE, REFERENCES or TRIGGER.
  --     b354 (Security C3) — WIDENED, and the second half is the interesting
  --     one. A client WRITE grant on a table that has RLS ON and NO WRITE
  --     POLICY AT ALL is a grant nothing intends to use: the only thing between
  --     it and the table is row-level security, and one `create policy` — or
  --     one `alter table ... disable row level security` typed during an
  --     incident — turns it into a client-writable table. Security found six of
  --     them live (hr_castle_*, hr_hunt_*): pure content catalogues carrying
  --     anon/authenticated INSERT/UPDATE/DELETE.
  --     WHY IT IS A BASELINE AND NOT A BAN: 21 further tables were in this class
  --     when the check was written (clan_*, world_event_*, raid_*, maintenance_*,
  --     display_names, leaderboard_meta) — all written only by SECURITY DEFINER
  --     RPCs, all dead grants, and none of them safe to sweep in the same change
  --     that introduced the detector. They are RECORDED in
  --     hr_client_write_baseline, which makes each one a claim somebody has to
  --     justify, and makes anything NEW fatal.
  --     service_role is deliberately NOT in the grantee list: Supabase's platform
  --     default grants it every privilege on every table in public, so including
  --     it would report all 40-odd tables and the check could never be strict.
  --     That is a platform posture and a separate program; stated here so its
  --     absence is a decision rather than an oversight.
  --     b350 (Security batch 5) — THE DETECTOR TAKEOVER. This query no longer
  --     reads information_schema.role_table_grants, which reports SQL-standard
  --     privileges ONLY: it cannot see MAINTAIN (the PG17 VACUUM/ANALYZE/CLUSTER/
  --     REINDEX/REFRESH privilege) and it OMITS materialized views entirely. Both
  --     are exactly where dead client write grants hid — 28 MAINTAIN pairs and the
  --     leaderboard_ranked matview were invisible to every nightly run.
  --     has_table_privilege over pg_class sees the full PG17 vocabulary AND every
  --     relkind. Two arms, the same meaning check (4) has always had:
  --       ARM 1 — a verb NO CLIENT EVER NEEDS, on ANY relation (table, partition
  --               or MATVIEW): TRUNCATE, REFERENCES, TRIGGER, and now MAINTAIN. A
  --               write policy is no defence against any of these, so the grant is
  --               a finding wherever it lives.
  --       ARM 2 — INSERT/UPDATE/DELETE on a table with RLS ON and NO write policy,
  --               minus hr_client_write_baseline. Unchanged. Matviews carry no RLS
  --               and cannot be written through any path, so an i/u/d bit on one is
  --               inert and deliberately NOT arm 2's business.
  --     PUBLIC is not enumerated separately: a grant to PUBLIC makes
  --     has_table_privilege true for anon AND authenticated, so it surfaces under
  --     both without a third grantee.
  select coalesce(jsonb_agg(distinct x.g order by x.g), '[]'::jsonb) into v_client_trunc from (
    select c.relname || ':' || gg || ':' || pv as g
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p','m')
       and has_table_privilege(gg, c.oid, pv)
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and c.relrowsecurity
       and has_table_privilege(gg, c.oid, pv)
       and not exists (select 1 from pg_policies pp
                        where pp.schemaname = 'public' and pp.tablename = c.relname
                          and pp.cmd in ('INSERT','UPDATE','DELETE','ALL'))
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
    -- ARM 3 (1003-dead-client-writes.sql, 2026-11-19) — THE LIVE CLIENT WRITE SET. Any
    --       INSERT/UPDATE/DELETE an anon or authenticated client holds on a table, WHATEVER ITS
    --       POLICIES SAY, unless it is one of the live pairs below or recorded in
    --       hr_client_write_baseline. Arm 2 exempts a table with any write policy, and the
    --       closed-mode RESTRICTIVE "for all" policy counted as one, so a regrant on game_events,
    --       session_claims or clan_members (or a re-applied old file carrying its permissive
    --       policy) was invisible to it. The live set is a CLAIM: a client writes the table
    --       directly, under a policy written for that, and no RPC could do it instead.
    union all
    select c.relname || ':' || gg || ':' || pv
      from pg_class c
      cross join unnest(array['anon','authenticated']) gg
      cross join unnest(array['INSERT','UPDATE','DELETE']) pv
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
       and has_table_privilege(gg, c.oid, pv)
       and (c.relname || ':' || gg || ':' || pv) <> all (array[
             -- EMPTY since 1032-approved-cuts.sql (Security part D, D-1): the bug report form's direct insert is closed, and
             -- bug_report_submit (SECURITY DEFINER) is the table's only writer, so no client write on any table is live
             ]::text[])
       and not exists (select 1 from public.hr_client_write_baseline bl
                        where bl.table_name = c.relname and bl.grantee = gg)
  ) x;

  -- (5) D4 — THE POSITIVE ASSERTION. For every role that owns a function in
  --     public there must be a GLOBAL default-ACL row (defaclnamespace = 0)
  --     for functions, and it must grant EXECUTE to none of PUBLIC / anon /
  --     authenticated. Only a GLOBAL row replaces acldefault(); a schema-scoped
  --     one can only ADD to it, which is why the 2026-08-10 attempt at this
  --     changed nothing. Absence of the row IS the finding.
  select coalesce(jsonb_agg(r.rolname order by r.rolname), '[]'::jsonb)
    into v_defacl_open
    from (select distinct p.proowner from pg_proc p
            join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind in ('f','p')) o
    join pg_roles r on r.oid = o.proowner
   where not exists (
     select 1 from pg_default_acl d
      where d.defaclrole = o.proowner
        and d.defaclnamespace = 0
        and d.defaclobjtype = 'f'
        and not exists (
          select 1 from aclexplode(d.defaclacl) a
          left join pg_roles rr on rr.oid = a.grantee   -- grantee 0 = PUBLIC
           where a.privilege_type = 'EXECUTE'
             and (a.grantee = 0 or rr.rolname in ('anon','authenticated'))));

  -- (6) Residual: platform-owned SCHEMA default ACLs we genuinely cannot edit
  --     (supabase_admin). Reported so the residual stays visible. This is the
  --     check revision 1 mistook for the real one — kept, demoted, labelled.
  select coalesce(jsonb_agg(d.defaclrole::regrole::text || ':' || n.nspname
                            order by d.defaclrole::regrole::text), '[]'::jsonb)
    into v_platform
    from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace
   where n.nspname = 'public' and d.defaclobjtype = 'f'
     and d.defaclacl::text ~ '(anon|authenticated)=[a-zA-Z*]*X';

  -- (7) S9 — hr_engine's EXECUTE surface, keyed on the FULL SIGNATURE and with
  --     no prokind filter, so an overload and a procedure are both visible.
  --     Skipped silently if the role does not exist: this file must stand alone
  --     on a database that has not had the server-authority bundle applied.
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then
    select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
      into v_engine_extra
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind in ('f','p')
       and has_function_privilege('hr_engine', p.oid, 'execute')
       and p.oid::regprocedure::text <> all (c_engine_allow);
    -- "Zero table privileges" is the other half of the capability claim, and
    -- column grants are invisible to role_table_grants, so both are asked.
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_engine_tables from (
      select table_name || ':' || privilege_type as g
        from information_schema.role_table_grants
       where table_schema = 'public' and grantee = 'hr_engine'
      union all
      select table_name || '.' || column_name || ':' || privilege_type
        from information_schema.role_column_grants
       where table_schema = 'public' and grantee = 'hr_engine') x;
  else
    v_engine_extra  := '[]'::jsonb;
    v_engine_tables := '[]'::jsonb;
  end if;

  -- (8) A9 — every client-callable SECURITY DEFINER function must reference a
  --     rate gate. This is the RUNTIME twin of the static lint in
  --     tests/run-sql-tests.mjs, and it exists for one specific reason: the A9
  --     retrofit in 2026-08-11-authenticated-surface-lockdown.sql installs thin
  --     wrappers over renamed `__ungated` bodies, so RE-APPLYING an older
  --     migration that `create or replace`s a wrapped name would silently
  --     replace the wrapper with the ungated body and delete the gate. A repo
  --     lint cannot see that; this can, within a day.
  --     Matching on prosrc is deliberately crude — it proves the gate is
  --     MENTIONED, not that it is reached. It catches the whole class this is
  --     written for (a body that has never heard of a gate) and nothing subtler.
  select coalesce(jsonb_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text), '[]'::jsonb)
    into v_ungated
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prokind in ('f','p') and p.prosecdef
     and (has_function_privilege('anon', p.oid, 'execute')
       or has_function_privilege('authenticated', p.oid, 'execute'))
     and p.prosrc !~ 'hr_rpc_gate|hr_rate_gate|hr_rate_ok';

  -- (9) T-5 — hr_ops STAYS A SINK (2026-09-28). hr_ops holds the operator-only
  --     routines that read net._http_response, a table PUBLIC can read and our
  --     roles cannot revoke. Keeping hr_ops out of PostgREST's exposed list is
  --     half the property; the other half is that no client or engine role can
  --     USE the schema, CREATE in it, or EXECUTE anything in it — reachability
  --     is the arming condition. tests/pg-net-queue-unreachable.mjs Q-5 guards
  --     the repo; this asks the CATALOGUE, so a grant typed in the dashboard, by
  --     support or by a platform migration is a finding by the next nightly run.
  --     The roles are the six the sink was built against — PUBLIC, anon,
  --     authenticated, service_role, hr_engine, hr_tick — and the two LOGIN
  --     roles those are reached through before SET ROLE: authenticator
  --     (PostgREST) and hr_engine_login (the edge); both are NOINHERIT, so only
  --     a DIRECT grant to them reads here (Security, 2026-09-28). Superusers
  --     and pg_read_all_data (USAGE on every schema, no EXECUTE) are the owner
  --     class and are out of scope by construction. A role that does not
  --     exist is skipped (this file must stand alone), and so is a database
  --     with no hr_ops at all: no sink, nothing to reach. prokind is NOT
  --     filtered — a procedure or an aggregate in hr_ops is reachable too.
  if exists (select 1 from pg_namespace where nspname = 'hr_ops') then
    select coalesce(jsonb_agg(x.g order by x.g), '[]'::jsonb) into v_ops_reach from (
      select 'schema:' || r.role || ':' || pv as g
        from (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
        cross join unnest(array['USAGE','CREATE']) pv
       where (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_schema_privilege(r.role, 'hr_ops', pv)
      union all
      select p.oid::regprocedure::text || ':' || r.role
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        cross join (values ('public'),('anon'),('authenticated'),('service_role'),('hr_engine'),('hr_tick'),
                     ('authenticator'),('hr_engine_login')) r(role)
       where n.nspname = 'hr_ops'
         and (r.role = 'public' or exists (select 1 from pg_roles where rolname = r.role))
         and has_function_privilege(r.role, p.oid, 'execute')) x;
  else
    v_ops_reach := '[]'::jsonb;
  end if;

  -- (10) E-4 — THE GAME MASTER'S DOOR NAMES ONLY LIVE CLIENT VERBS (Security
  --      review part E, 2026-12-04). hr_access_check admits a walled account to
  --      an RPC BY NAME from hr_gm_wall_allow, so a name whose function was
  --      dropped is a standing pre-approval of whatever a later file re-creates
  --      under it, unreviewed (hr_buy_hero_slot sat there after 1036 dropped
  --      it). Every listed name must be a public function some overload of
  --      which `authenticated` can execute: a file that drops or closes a
  --      listed verb deletes its row in the same file. A database with no GM
  --      tools has no door, so nothing to read.
  if to_regclass('public.hr_gm_wall_allow') is not null then
    select coalesce(jsonb_agg(a.rpc order by a.rpc), '[]'::jsonb) into v_gm_door
      from public.hr_gm_wall_allow a
     where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                        where n.nspname = 'public' and p.proname = a.rpc
                          and has_function_privilege('authenticated', p.oid, 'execute'));
  else
    v_gm_door := '[]'::jsonb;
  end if;

  v_report := jsonb_build_object(
    'public_execute_functions',        v_public_exec,
    'unapproved_client_rpcs',          v_unapproved,
    'baseline_rows_no_longer_live',    v_lost,
    'client_truncate_grants',          v_client_trunc,
    'owners_without_failclosed_defacl',v_defacl_open,
    'platform_schema_defacls_open',    v_platform,
    'engine_execute_outside_allowlist',v_engine_extra,
    'engine_table_privileges',         v_engine_tables,
    'hr_ops_reachable',                v_ops_reach,
    'gm_door_dead_names',              v_gm_door,
    'ungated_client_rpcs',             v_ungated);

  if jsonb_array_length(v_lost) > 0 then
    raise warning 'GRANT HYGIENE: % approved client RPC(s) are no longer reachable — %',
      jsonb_array_length(v_lost), v_lost::text;
  end if;

  if p_strict and (jsonb_array_length(v_public_exec) > 0
                or jsonb_array_length(v_unapproved) > 0
                or jsonb_array_length(v_client_trunc) > 0
                or jsonb_array_length(v_defacl_open) > 0
                or jsonb_array_length(v_engine_extra) > 0
                or jsonb_array_length(v_engine_tables) > 0
                or jsonb_array_length(v_ops_reach) > 0
                or jsonb_array_length(v_gm_door) > 0
                or jsonb_array_length(v_ungated) > 0) then
    raise exception 'GRANT HYGIENE FAILED: %', v_report::text;
  end if;
  return v_report;
end $$;
-- ⟦/DERIVED hr_assert_grant_hygiene⟧
revoke execute on function public.hr_assert_grant_hygiene(boolean)
  from public, anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, the probe rolled back by a sentinel ──
-- (a) THE SURFACE: both verbs are hr_engine's alone, SECURITY DEFINER with a pinned search_path; the tables RLS on, no policy, no privilege;
--     the journal's triggers attached; the switch row there; the hygiene detector quiet.
-- (b) OFF: the door and the decision answer off and write nothing.
-- (c) OPEN, inside the probe: an unknown Steam account is unlinked and makes no account; create makes one, with a token that stands in both
--     of the auth server's places; the same ticket is ticket_used; a second create answers the SAME account; a ban shuts it. (d) the demo's
--     own switch. (e) a day's refused tickets.
do $chk$
declare
  c_s   constant text := '76561197960265729';
  v     jsonb; v_sig text; v_tab text; v_role text; v_user uuid; v_off boolean;
  t     text[] := array(select encode(sha256(convert_to('2520 probe ' || i, 'utf8')), 'hex') from generate_series(1, 6) i);
begin
  foreach v_sig in array array['public.hr_steam_door(text,text,text)', 'public.hr_steam_sign_in(text,text,text,text,uuid,boolean,text)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_sig, 'execute') then raise exception '2520 §4(a): % can execute %', v_role, v_sig; end if;
    end loop;
    if not has_function_privilege('hr_engine', v_sig, 'execute') then raise exception '2520 §4(a): hr_engine cannot execute %', v_sig; end if;
    if not (select p.prosecdef from pg_proc p where p.oid = v_sig::regprocedure)
       or not exists (select 1 from pg_proc p, unnest(p.proconfig) c where p.oid = v_sig::regprocedure and c like 'search_path=%') then
      raise exception '2520 §4(a): % is not SECURITY DEFINER with a pinned search_path', v_sig; end if;
  end loop;
  foreach v_tab in array array['steam_links', 'steam_sign_ins', 'steam_door_rate'] loop
    if not (select c.relrowsecurity from pg_class c where c.oid = ('public.' || v_tab)::regclass)
       or exists (select 1 from pg_policies where schemaname = 'public' and tablename = v_tab) then
      raise exception '2520 §4(a): % is not RLS on with no policy', v_tab; end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine'] loop
      if has_table_privilege(v_role, 'public.' || v_tab, 'select, insert, update, delete, truncate') then
        raise exception '2520 §4(a): % holds a privilege on %', v_role, v_tab; end if;
    end loop;
  end loop;
  if (select count(*) from pg_trigger g where g.tgrelid = 'public.steam_sign_ins'::regclass and not g.tgisinternal and g.tgenabled <> 'D'
        and g.tgfoid = 'public.hr_steam_sign_ins_frozen()'::regprocedure) <> 2 then
    raise exception '2520 §4(a): the journal''s two append-only triggers are not both attached and enabled'; end if;
  if not exists (select 1 from public.hr_feature_switches where switch_id = 'steam_sign_in') or not exists (select 1 from public.hr_flags where key = 'steam_demo') then
    raise exception '2520 §4(a): a switch row is absent'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    update public.hr_feature_switches set scope = 'off' where switch_id = 'steam_sign_in';
    if public.hr_steam_door('192.0.2.1', 'game', 'sign-in')->>'error' is distinct from 'off'
       or public.hr_steam_sign_in('create', c_s, t[1], '192.0.2.1', null, false, 'game')->>'error' is distinct from 'off'
       or exists (select 1 from public.steam_sign_ins where ticket = any (t)) or exists (select 1 from public.steam_links where steam_id = c_s) then
      raise exception '2520 §4(b): the closed door let something through'; end if;

    update public.hr_feature_switches set scope = 'everyone' where switch_id = 'steam_sign_in';
    select coalesce((select not f.enabled from public.hr_flags f where f.key = 'closed_mode'), false) into v_off;
    if not v_off then update public.hr_flags set enabled = false where key = 'closed_mode'; end if;
    if public.hr_steam_sign_in('sign-in', c_s, t[2], '192.0.2.1', null, false, 'game')->>'error' is distinct from 'unlinked'
       or exists (select 1 from public.steam_links where steam_id = c_s) then
      raise exception '2520 §4(c): an unknown Steam account was not sent back as unlinked'; end if;
    v := public.hr_steam_sign_in('create', c_s, t[3], '192.0.2.1', null, false, 'game');
    v_user := (v->>'user_id')::uuid;
    if v->>'ok' <> 'true' or not (v->>'created')::boolean
       or not exists (select 1 from auth.users u join auth.one_time_tokens o on o.user_id = u.id and o.token_hash = u.recovery_token and o.expires_at > now()
                       where u.id = v_user and u.recovery_token = v->>'token' and u.email is null) then
      raise exception '2520 §4(c): create answered %', v - 'token'; end if;
    if public.hr_steam_sign_in('create', c_s, t[3], '192.0.2.1', null, false, 'game')->>'error' is distinct from 'ticket_used' then
      raise exception '2520 §4(c): one ticket worked twice'; end if;
    v := public.hr_steam_sign_in('create', c_s, t[4], '192.0.2.1', null, false, 'game');
    if (v->>'user_id')::uuid is distinct from v_user or (v->>'created')::boolean then
      raise exception '2520 §4(c): one Steam account made a second account'; end if;
    -- (e) THE DAY: the thirtieth ticket Steam refused shuts its network's door until the next day, and no other's.
    if public.hr_steam_door('192.0.2.7', 'game', 'sign-in')->>'ok' is distinct from 'true' then raise exception '2520 §4(e): the open door is shut'; end if;
    for i in 1..30 loop perform public.hr_steam_door('192.0.2.7', 'game', 'refused'); end loop;
    if public.hr_steam_door('192.0.2.7', 'game', 'sign-in')->>'error' is distinct from 'day_limited'
       or public.hr_steam_door('192.0.2.8', 'game', 'sign-in')->>'ok' is distinct from 'true' then
      raise exception '2520 §4(e): refused tickets are not held by network'; end if;
    -- (d) THE DEMO: shut by its own switch; the full game's sign-in is kept on the link.
    update public.hr_flags set enabled = false where key = 'steam_demo';
    if public.hr_steam_sign_in('sign-in', c_s, t[6], '192.0.2.1', null, false, 'demo')->>'error' is distinct from 'demo_closed'
       or public.hr_steam_door('192.0.2.1', 'demo', 'sign-in')->>'error' is distinct from 'demo_closed' then
      raise exception '2520 §4(d): the demo came in with its switch off'; end if;
    if not exists (select 1 from public.steam_links where steam_id = c_s and not made_by_demo and game_at is not null) then
      raise exception '2520 §4(d): the full game''s sign-in is not on the link'; end if;
    insert into public.hr_bans (user_id) values (v_user);
    if public.hr_steam_sign_in('sign-in', c_s, t[5], '192.0.2.1', null, false, 'game')->>'error' is distinct from 'banned' then
      raise exception '2520 §4(c): a banned account was signed in'; end if;
    raise exception using errcode = 'HRG99', message = '2520 §4: probe rolled back';
  exception when sqlstate 'HRG99' then null;
  end;
  if exists (select 1 from public.steam_links where steam_id = c_s) or exists (select 1 from public.steam_sign_ins where ticket = any (t))
     or (v_user is not null and exists (select 1 from auth.users where id = v_user)) then
    raise exception '2520 §4: LEAKED a probe row'; end if;
end $chk$;
