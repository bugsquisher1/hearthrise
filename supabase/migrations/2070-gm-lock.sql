-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2070-gm-lock.sql — THE GAME MASTER'S LOCK: A SECOND FACTOR, A SHORT UNLOCK, A NEW CODE FOR WHAT HURTS, AND ONE SWITCH
--   THAT SHUTS EVERY TOOL.
--
-- STATUS: supabase/migration-notes/2070-gm-lock.sql.json (STAGED until the Coordinator applies it). ON THE PRE-EA SECURITY LIST.
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1129-gm-wall-shared.sql (whose hr_gm_open this restates) and 1326.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §6 self-check.
-- Tyler 2026-12-24: "Make sure they are air tight and not accessible by anyone but me". Builds 13-security-list N-16 (the second factor).
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- hr_gm_open and hr_gm_close keep their signatures: every Game Master call written before or after this file is behind the lock with no change.
-- A CALL PASSES hr_gm_open ONLY WHEN, in this order:
--   1. the caller is the Game Master account (as before: anyone else hears `refused`, whatever they sent);
--   2. the tools are on (hr_gm_lock.tools_on), else `gm_off`;
--   3. THIS SESSION is unlocked: its signed token is `aal2` (password and code) and hr_gm_unlocks holds a row of its session_id still open, else `gm_locked`;
--   4. for a verb on hr_gm_risky_verbs, the token's code was checked in the last two minutes and has not been spent, else `gm_code`.
-- hr_gm_unlock()     the page asks right after Supabase accepted a code: opens this session for 15 minutes. It reads the signed token only.
-- hr_gm_relock()     locks every session of the account now.
-- hr_gm_shut_off()   turns every tool off and locks every session. It needs no code: a thief can only shut himself out with it.
-- hr_gm_lock_state() what the page draws before it is unlocked: on or off, code or none, until when. Nothing about a player.
--
-- THE JOURNAL (Security, 2026-12-24): a used key asked of another verb answers bad_idem, not that key's old answer; a press past its rate writes no row.
--
-- ── A CODE IS SPENT ONCE ─────────────────────────────────────────────────────
-- Supabase writes the time of the last accepted code in the token (`amr`, method totp). hr_gm_close spends that time when a risky verb answers ok,
-- so a typo costs no code. The next risky verb needs a check in a later 30-second step than the one spent. A refresh of the token keeps the old time.
--
-- ── THE ENGINE'S STOP ────────────────────────────────────────────────────────
-- gm_stop runs on the engine's own connection, with no token in it. gm-stop.js hands the VERIFIED token's session_id over as the setting
-- `hr.gm_session`, read only when there is no request subject. An engine from before this file hands nothing over, so its stop answers `gm_locked`.
--
-- ── THE WAY BACK, WHICH ONLY THE PROJECT'S OWNER HAS ─────────────────────────
--   A lost phone: the second authenticator enrolled on the page. Without one: Supabase dashboard > Authentication > the account > remove its MFA
--   factor, then sign in and set up a new one. Nobody holding only the password can do either: Supabase asks aal2 to add or remove a factor.
--   Tools shut off: Table Editor > hr_gm_lock > tools_on, off or on, from any device. No game call turns them on. Every flip is told on Discord.
--
-- ── WHO IS TOLD ──────────────────────────────────────────────────────────────
-- hr_ops.gm_tell posts one line to the private alarm channel (the relay's own webhook, read from Vault; no line can ping anyone): an unlock, a flip
-- of the switch, each risky verb that went through, and a refused attempt (one line in ten minutes at most; the log has every one it may keep).
-- A post never fails or slows its caller: pg_net sends it after the commit.
--
-- ── CONCURRENCY ──────────────────────────────────────────────────────────────
-- Every step after 1 runs under the account's own advisory lock (hr:gm:<uid>), as before: two presses with one code are serialised and the second
-- reads the code spent. The switch is read inside the lock, on every call: a shut-off holds from its commit on.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Four client calls, each refusing everyone but the Game Master. Everything else only gets stricter. A copied live session can still use the pages
-- that need no new code until its 15 minutes end; it can never pass a risky verb, unlock again, or add a factor of its own without a code.
-- COST: per Game Master press, three primary-key reads. No player's request touches any of it.
-- REVERSIBLE: restate 1129's hr_gm_open and 2027-03-13's hr_gm_close, drop the functions and the three tables. That reopens the tools to a password.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PINS ────────────────────────────────────────────────
do $pre$
declare r record; v_md5 text;
begin
  if to_regclass('public.hr_gm_accounts') is null or to_regclass('public.hr_gm_wall_allow') is null
     or to_regclass('public.hr_account_data_map') is null or to_regprocedure('hr_ops.alert_secret(text)') is null
     or to_regprocedure('hr_ops.alert_send(text,text)') is null then
    raise exception '2070: the Game Master tools, the account map or the alert relay is missing'; end if;
  for r in select * from (values
    ('public.hr_gm_open(uuid,text,uuid,integer,text,uuid)', '0c5bfb659fcb6df18e16ef06f66ae511', 'dd0b1012330dfae2d54ea7b3b6e9eb26'),
    ('public.hr_gm_close(uuid,text,uuid,integer,text,uuid,jsonb)', '8803d6b54b40a3d1c67c35561f7ed8de', '681b8ebefe4d000fd9819a64d0181680'),
    ('public.hr_gm_event_day_full(uuid)', 'e26b89fc32abb6ce201fe0c95f5f6ffb', '8a70801fe4ee7361cabeaad086553b59'),
    ('public.hr_gm_event_end(text,timestamp with time zone,uuid)', 'a79a7be533977469a4a244d5e79ea124', 'b1aeab9a68ec9c1ea6d8d691b30cd999')) t(fn, pre, own) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure(r.fn);
    if v_md5 is null or v_md5 not in (r.pre, r.own) then
      raise exception 'PIN: % is neither the body this file was written over nor its own (md5 %): another file moved it', r.fn, v_md5; end if;
  end loop;
end $pre$;

-- ── §1 THE TABLES: server-only ───────────────────────────────────────────────
create table if not exists public.hr_gm_lock (
  id         boolean     primary key default true check (id),
  tools_on   boolean     not null default true,
  changed_at timestamptz not null default now()
);
insert into public.hr_gm_lock (id) values (true) on conflict (id) do nothing;
create table if not exists public.hr_gm_unlocks (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  session_id uuid        not null,
  opened_at  timestamptz not null default now(),
  until_at   timestamptz not null,
  spent_at   bigint      not null,
  primary key (user_id, session_id)
);
create table if not exists public.hr_gm_risky_verbs (
  verb text primary key check (verb ~ '^[a-z_]{1,32}$'),
  why  text not null check (length(why) between 1 and 120)
);
insert into public.hr_gm_risky_verbs (verb, why) values
  ('ban', 'shuts a player out'), ('event_make', 'moves Level XP and Rare drops for everyone'),
  ('event_move', 'makes a bonus last longer')   -- a plain stop (event_end) never waits for a code
on conflict (verb) do update set why = excluded.why;
alter table public.hr_gm_lock enable row level security;
alter table public.hr_gm_unlocks enable row level security;
alter table public.hr_gm_risky_verbs enable row level security;
comment on table public.hr_gm_lock is '2070-gm-lock.sql: ONE ROW. tools_on = false shuts every Game Master tool at once. Flip it here, in the dashboard: no game call turns the tools back on.';
comment on table public.hr_gm_unlocks is '2070-gm-lock.sql: which sessions of the Game Master account are unlocked, until when, and the last code each one spent (epoch seconds).';
comment on table public.hr_gm_risky_verbs is '2070-gm-lock.sql: the Game Master verbs that ask for a new code each time. A file that adds such a verb adds its row.';
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
  ('hr_gm_unlocks', 'user_id', 'fk', 'withheld', '{}', '{}', 'The Game Master''s unlocks. Security, never exported. Goes with the account by its foreign key.'),
  ('hr_gm_unlocks', 'session_id', 'none', 'no', '{}', '{}', 'A sign-in id. Names no account.')
on conflict do nothing;

-- ── §2 WHAT THE TOKEN SAYS ───────────────────────────────────────────────────
-- The request's own verified token. Null outside a request, or on anything unreadable: every reader fails closed.
create or replace function public.hr_gm_claims()
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v jsonb;
begin
  v := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  return case when jsonb_typeof(v) = 'object' then v end;
exception when others then return null;
end $fn$;

-- When Supabase last accepted a code in this session (epoch seconds), only for a token of this subject at aal2. Else null.
create or replace function public.hr_gm_code_at(p_actor uuid)
returns bigint language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v jsonb := public.hr_gm_claims(); v_at numeric;
begin
  if v is null or p_actor is null or v->>'sub' is distinct from p_actor::text or v->>'aal' is distinct from 'aal2'
     or jsonb_typeof(v->'amr') is distinct from 'array' then return null; end if;
  select max((e->>'timestamp')::numeric) into v_at from jsonb_array_elements(v->'amr') e
   where jsonb_typeof(e) = 'object' and e->>'method' = 'totp' and jsonb_typeof(e->'timestamp') = 'number';
  return floor(v_at)::bigint;
exception when others then return null;
end $fn$;

-- The session this call belongs to: the token's, at aal2; the engine's verified one only where there is no request subject.
create or replace function public.hr_gm_session(p_actor uuid)
returns uuid language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v jsonb := public.hr_gm_claims();
begin
  if auth.uid() is null and v is null then return nullif(current_setting('hr.gm_session', true), '')::uuid; end if;
  if v is null or p_actor is null or v->>'sub' is distinct from p_actor::text or v->>'aal' is distinct from 'aal2' then return null; end if;
  return nullif(v->>'session_id', '')::uuid;
exception when others then return null;
end $fn$;

-- A code good for one thing now: checked in the last two minutes, in a later 30-second step than the last one spent by this account.
create or replace function public.hr_gm_code_fresh(p_actor uuid)
returns bigint language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
declare v_at bigint := public.hr_gm_code_at(p_actor); v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; v_spent bigint;
begin
  if v_at is null or v_at < v_now - 120 or v_at > v_now + 30 then return null; end if;
  select max(u.spent_at) into v_spent from public.hr_gm_unlocks u where u.user_id = p_actor;
  if v_spent is not null and v_at / 30 <= v_spent / 30 then return null; end if;
  return v_at;
end $fn$;

-- One line to the private channel. Nothing here fails its caller; with no webhook in Vault it does nothing.
create or replace function hr_ops.gm_tell(p_text text)
returns bigint language plpgsql volatile set search_path = pg_catalog as $fn$
declare v_url text := hr_ops.alert_secret('hr_alert_discord_webhook');
begin
  if v_url is null or v_url !~ '^https://(discord|discordapp)\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$' then return null; end if;
  return hr_ops.alert_send(v_url || '?wait=true', 'Game Master: ' || hr_ops.alert_scrub(p_text));
exception when others then return null;
end $fn$;

-- ── §3 THE DOOR AND THE WAY OUT ──────────────────────────────────────────────
-- Everyone but the Game Master: the one refusal, journalled at most 10 a minute an account. NULL: this is the Game Master account.
create or replace function public.hr_gm_known(p_actor uuid, p_verb text, p_target uuid, p_slot int, p_reason text)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if p_actor is null then return jsonb_build_object('ok', false, 'error', 'refused'); end if;
  perform public.hr_access_check();
  if exists (select 1 from public.hr_gm_accounts g where g.user_id = p_actor) then return null; end if;
  if public.hr_rate_ok(p_actor, 'gm:refused', 10, interval '1 minute') then
    if not exists (select 1 from public.hr_gm_log l where l.outcome = 'refused' and l.at > now() - interval '10 minutes' and l.id > (select coalesce(max(m.id), 0) - 500 from public.hr_gm_log m)
                     and not exists (select 1 from public.hr_gm_accounts g where g.user_id = l.actor)) then
      perform hr_ops.gm_tell('an account that is not yours tried a tool (' || left(coalesce(p_verb, '?'), 32) || ') and was refused. Nothing happened.');
    end if;
    insert into public.hr_gm_log (actor, verb, target_user, target_slot, reason, outcome)
    values (p_actor, p_verb, p_target, p_slot, public.hr_gm_reason(p_reason), 'refused');
  end if;
  return jsonb_build_object('ok', false, 'error', 'refused');
end $fn$;

-- THE AUTHORITY. Every power's first statement. NULL: this is the GM, unlocked, go on. Anything else is the answer to return.
create or replace function public.hr_gm_open(p_actor uuid, p_verb text, p_target uuid, p_slot int, p_reason text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_ban_day  constant int := 50;
  c_mute_day constant int := 100;
  c_stop_day constant int := 100;
  c_burst    constant int := 20;
  v_result jsonb; v_found boolean; v_cap int; v_n int; v_day text; v_no jsonb; v_shut text; v_session uuid; v_verb text;
begin
  v_no := public.hr_gm_known(p_actor, p_verb, p_target, p_slot, p_reason);
  if v_no is not null then return v_no; end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:' || p_actor::text, 0));
  -- GM-LOCK (2070-gm-lock.sql): off, then locked, then (below, after a repeat has read its stored answer) the new code a risky verb needs.
  -- A shut answer is journalled without its key: the same press asked again once unlocked is a first press.
  v_session := public.hr_gm_session(p_actor);
  v_shut := case
    when not coalesce((select k.tools_on from public.hr_gm_lock k where k.id), false) then 'gm_off'
    when v_session is null or not exists (select 1 from public.hr_gm_unlocks u where u.user_id = p_actor and u.session_id = v_session and u.until_at > clock_timestamp()) then 'gm_locked' end;
  if v_shut is null and p_idem is not null then
    select l.result, true, l.verb into v_result, v_found, v_verb from public.hr_gm_log l where l.actor = p_actor and l.idem = p_idem;
    -- a key answers the call it was pressed for, never another one
    if v_found and v_verb is distinct from p_verb then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
    if v_found then return coalesce(v_result, jsonb_build_object('ok', false, 'error', 'refused')); end if;
  end if;
  if v_shut is null and exists (select 1 from public.hr_gm_risky_verbs r where r.verb = p_verb) and public.hr_gm_code_fresh(p_actor) is null then
    v_shut := 'gm_code'; end if;
  if v_shut is not null then
    v_no := jsonb_build_object('ok', false, 'error', v_shut);
    if not public.hr_rate_ok(p_actor, 'gm:shut', 30, interval '1 minute') then return v_no; end if;
    return public.hr_gm_close(p_actor, p_verb, p_target, p_slot, public.hr_gm_reason(p_reason), null, v_no); end if;
  -- GM-WALL-SHARED (1129-gm-wall-shared.sql), Security part E-5: THE MODERATION BOUND. Ban, mute and stop act on another player: each is
  -- held to a UTC day's ok answers a Game Master, counted from the append-only log under the lock just taken (two presses cannot both
  -- pass). A burst of moderation in an hour pages a person (the relay reads critical rows) and goes on. One alert row a GM an hour, and
  -- one a GM a verb a day: the ref is unique.
  if p_verb in ('ban', 'mute', 'stop', 'unban', 'unmute') then
    v_day := to_char(now() at time zone 'UTC', 'YYYY-MM-DD');
    v_cap := case p_verb when 'ban' then c_ban_day when 'mute' then c_mute_day when 'stop' then c_stop_day end;
    if v_cap is not null then
      select count(*) into v_n from public.hr_gm_log l
       where l.actor = p_actor and l.verb = p_verb and l.outcome = 'ok' and l.at >= public.hr_utc_day_start(now());
      if v_n >= v_cap then
        insert into public.maintenance_alerts (source, ref, severity, message, detail)
        values ('gm', 'gm-day-cap:' || p_actor::text || ':' || p_verb || ':' || v_day, 'critical',
                format('A Game Master reached the day''s bound of %s %s answers: refused until 00:00 UTC. If that was not you, shut the tools off (hr_gm_lock) and change the GM account''s password.', v_cap, p_verb),
                jsonb_build_object('actor', p_actor, 'verb', p_verb, 'per_day', v_cap, 'day', v_day))
        on conflict (ref) do nothing;
        return public.hr_gm_close(p_actor, p_verb, p_target, p_slot, public.hr_gm_reason(p_reason), p_idem,
                                  jsonb_build_object('ok', false, 'error', 'day_limit', 'per_day', v_cap));
      end if;
    end if;
    select count(*) into v_n from public.hr_gm_log l
     where l.actor = p_actor and l.verb in ('ban', 'mute', 'stop', 'unban', 'unmute') and l.outcome = 'ok' and l.at > now() - interval '1 hour';
    if v_n >= c_burst then
      insert into public.maintenance_alerts (source, ref, severity, message, detail)
      values ('gm', 'gm-burst:' || p_actor::text || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
              format('A Game Master made %s moderation acts in an hour (ban, mute, stop, unban, unmute). If that was not you, shut the tools off (hr_gm_lock) and change the GM account''s password.', v_n + 1),
              jsonb_build_object('actor', p_actor, 'verb', p_verb, 'hour_acts', v_n + 1))
      on conflict (ref) do nothing;
    end if;
  end if;
  return null;
end $fn$;

-- Every outcome leaves here: one journal row, then the answer. A key's answer is kept for its replay. A risky verb that went through spends its code.
create or replace function public.hr_gm_close(p_actor uuid, p_verb text, p_target uuid, p_slot int, p_reason text, p_idem uuid, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  -- a press past its rate did nothing: it writes no row, or a loop would fill the journal at the speed it is refused
  if p_answer->>'error' = 'rate_limited' then return p_answer; end if;
  insert into public.hr_gm_log (actor, verb, target_user, target_slot, reason, outcome, idem, result)
  values (p_actor, p_verb, p_target, p_slot, p_reason,
          case when p_answer->>'ok' = 'true' then 'ok' else 'refused' end, p_idem,
          case when p_idem is not null then p_answer end);
  -- GM-LOCK (2070-gm-lock.sql)
  if p_answer->>'ok' = 'true' and exists (select 1 from public.hr_gm_risky_verbs r where r.verb = p_verb) then
    update public.hr_gm_unlocks set spent_at = greatest(spent_at, coalesce(public.hr_gm_code_at(p_actor), 0))
     where user_id = p_actor and session_id = public.hr_gm_session(p_actor);
    perform hr_ops.gm_tell(p_verb || coalesce(' on ' || public.hr_character_name(p_target, coalesce(p_slot, 0)), '') || coalesce(': ' || p_reason, '')
                           || '. If that was not you, shut the tools off.');
  end if;
  return p_answer;
end $fn$;

-- The switch, however it was flipped (the page's Shut Off, the dashboard, a migration): every session locks, and the channel hears.
create or replace function public.hr_gm_lock_flip()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if new.tools_on is distinct from old.tools_on then
    new.changed_at := clock_timestamp();
    update public.hr_gm_unlocks set until_at = least(until_at, clock_timestamp()) where until_at > clock_timestamp();
    perform hr_ops.gm_tell(case when new.tools_on then 'the tools were turned back on.' else 'every tool was shut off.' end);
  end if;
  return new;
end $fn$;
create or replace trigger hr_gm_lock_flip before update on public.hr_gm_lock for each row execute function public.hr_gm_lock_flip();

-- ── §3b A MOVED END IS A VERB OF ITS OWN (2060's two bodies, restated) ───────
create or replace function public.hr_gm_event_day_full(p_actor uuid)
returns boolean language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_day constant int := 30;
begin
  if (select count(*) from public.hr_gm_log l where l.actor = p_actor and l.verb in ('event_make', 'event_end', 'event_move') and l.outcome = 'ok'
         and l.at >= public.hr_utc_day_start(now())) < c_day then return false; end if;
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
  values ('gm', 'gm-day-cap:' || p_actor::text || ':event:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD'), 'critical',
          format('A Game Master reached the day''s bound of %s event changes: refused until 00:00 UTC. If that was not you, sign the GM account out everywhere and change its password.', c_day),
          jsonb_build_object('actor', p_actor, 'verb', 'event', 'per_day', c_day))
  on conflict (ref) do nothing;
  return true;
end $fn$;
create or replace function public.hr_gm_event_end(p_event text, p_ends timestamptz, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_no jsonb; v_row public.hr_gm_events; v_lead timestamptz; v_to timestamptz; v_err text; v_verb text := case when p_ends is null then 'event_end' else 'event_move' end; v_with jsonb; r record;
begin
  -- GM-LOCK (2070-gm-lock.sql): RESTATED WHOLE. A moved end is a verb of its own, so it can ask for a new code while a stop never does.
  v_no := public.hr_gm_open(v_uid, v_verb, null, null, null, p_idem);
  -- a key that already answered for another event stops nothing: it may not read as a yes
  if v_no->>'ok' = 'true' and v_no->'event'->>'id' is distinct from p_event then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:events', 0));
  select * into v_row from public.hr_gm_events g where g.event_id = p_event for update;
  if not found then return public.hr_gm_close(v_uid, v_verb, null, null, null, p_idem, jsonb_build_object('ok', false, 'error', 'no_event')); end if;
  v_lead := public.hr_gm_event_lead();
  if v_row.ends_at <= v_lead or v_row.ends_at = v_row.starts_at then v_err := 'event_over';
  elsif p_ends is null then
    v_to := case when v_row.starts_at >= v_lead then v_row.starts_at else v_lead end;   -- one that has not started is cancelled whole
  elsif not isfinite(p_ends) or date_trunc('minute', p_ends) < v_lead or date_trunc('minute', p_ends) <= v_row.starts_at then v_err := 'event_end_past';
  else
    v_to := date_trunc('minute', p_ends);
    if v_to > v_row.starts_at + interval '336 hours' then v_err := 'event_too_long';
    elsif v_to > v_row.ends_at then
      select x.* into r from (
        select g.names->>'en' as name, g.starts_at as starts, g.ends_at as ends from public.hr_gm_events g
         where g.id <> v_row.id and tstzrange(g.starts_at, g.ends_at) && tstzrange(v_row.ends_at, v_to)
        union all select c.name, c.starts, c.ends from public.hr_gm_event_clash(v_row.ends_at, v_to) c) x order by x.starts limit 1;
      if found then v_err := 'event_clash'; v_with := jsonb_build_object('with', jsonb_build_object('name', r.name, 'starts', r.starts, 'ends', r.ends)); end if;
    end if;
  end if;
  -- a stop is never held by the day's bound: only a moved end is
  if v_err is null and p_ends is not null and public.hr_gm_event_day_full(v_uid) then v_err := 'day_limit'; end if;
  if v_err is not null then
    return public.hr_gm_close(v_uid, v_verb, null, null, left(v_row.names->>'en', 200), p_idem,
                              jsonb_build_object('ok', false, 'error', v_err) || coalesce(v_with, '{}'::jsonb)); end if;
  update public.hr_gm_events set ends_at = v_to where id = v_row.id returning * into v_row;
  return public.hr_gm_close(v_uid, v_verb, null, null, left(v_row.names->>'en', 200), p_idem, jsonb_build_object('ok', true, 'event', public.hr_gm_event_row(v_row)));
end $fn$;

-- ── §4 THE FOUR CALLS ────────────────────────────────────────────────────────
create or replace function public.hr_gm_lock_state()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_on boolean;
begin
  v_no := public.hr_gm_known(v_uid, 'lock_state', null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:lock', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_on := coalesce((select k.tools_on from public.hr_gm_lock k where k.id), false);
  return jsonb_build_object('ok', true, 'now', clock_timestamp(), 'tools_on', v_on, 'two_step', coalesce(public.hr_gm_claims()->>'aal' = 'aal2', false),
    'until', (select u.until_at from public.hr_gm_unlocks u where v_on and u.user_id = v_uid and u.session_id = public.hr_gm_session(v_uid) and u.until_at > clock_timestamp()),
    'risky', (select coalesce(jsonb_agg(r.verb order by r.verb), '[]'::jsonb) from public.hr_gm_risky_verbs r));
end $fn$;

create or replace function public.hr_gm_unlock()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare c_open constant interval := interval '15 minutes'; v_uid uuid := auth.uid(); v_no jsonb; v_session uuid; v_code bigint; v_until timestamptz;
begin
  v_no := public.hr_gm_known(v_uid, 'unlock', null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:lock', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:' || v_uid::text, 0));
  if not coalesce((select k.tools_on from public.hr_gm_lock k where k.id), false) then
    return public.hr_gm_close(v_uid, 'unlock', null, null, null, null, jsonb_build_object('ok', false, 'error', 'gm_off')); end if;
  v_session := public.hr_gm_session(v_uid);
  v_code := public.hr_gm_code_fresh(v_uid);
  if v_session is null or v_code is null then
    return public.hr_gm_close(v_uid, 'unlock', null, null, null, null, jsonb_build_object('ok', false, 'error', 'gm_code')); end if;
  v_until := clock_timestamp() + c_open;
  insert into public.hr_gm_unlocks as u (user_id, session_id, opened_at, until_at, spent_at) values (v_uid, v_session, clock_timestamp(), v_until, v_code)
    on conflict (user_id, session_id) do update set opened_at = excluded.opened_at, until_at = excluded.until_at, spent_at = excluded.spent_at;
  -- closed long ago: gone, but never the row that holds the last code spent
  delete from public.hr_gm_unlocks u where u.user_id = v_uid and u.until_at < now() - interval '1 day';
  perform hr_ops.gm_tell('the tools were unlocked until <t:' || floor(extract(epoch from v_until))::bigint || ':t>. If that was not you, shut the tools off.');
  return public.hr_gm_close(v_uid, 'unlock', null, null, null, null, jsonb_build_object('ok', true, 'until', v_until, 'now', clock_timestamp()));
end $fn$;

create or replace function public.hr_gm_relock()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb;
begin
  v_no := public.hr_gm_known(v_uid, 'relock', null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:lock', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:' || v_uid::text, 0));
  update public.hr_gm_unlocks set until_at = clock_timestamp() where user_id = v_uid and until_at > clock_timestamp();
  return public.hr_gm_close(v_uid, 'relock', null, null, null, null, jsonb_build_object('ok', true));
end $fn$;

-- Never asks for a code, and its rate is its own: no other press of the account can use it up.
create or replace function public.hr_gm_shut_off()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_was boolean;
begin
  v_no := public.hr_gm_known(v_uid, 'shut_off', null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:off', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:' || v_uid::text, 0));
  select k.tools_on into v_was from public.hr_gm_lock k where k.id for update;
  if v_was is not true then return jsonb_build_object('ok', true, 'tools_on', false); end if;
  update public.hr_gm_lock set tools_on = false where id;
  return public.hr_gm_close(v_uid, 'shut_off', null, null, null, null, jsonb_build_object('ok', true, 'tools_on', false));
end $fn$;

-- ── §5 GRANTS, THE CLIENT BASELINE AND THE WALL ──────────────────────────────
do $grants$
declare v text; v_role text;
begin
  foreach v in array array['hr_gm_lock', 'hr_gm_unlocks', 'hr_gm_risky_verbs'] loop
    execute format('revoke all on public.%I from public', v);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on public.%I from %I', v, v_role); end if;
    end loop;
  end loop;
  foreach v in array array['public.hr_gm_claims()', 'public.hr_gm_code_at(uuid)', 'public.hr_gm_session(uuid)', 'public.hr_gm_code_fresh(uuid)', 'hr_ops.gm_tell(text)',
                           'public.hr_gm_known(uuid,text,uuid,integer,text)', 'public.hr_gm_open(uuid,text,uuid,integer,text,uuid)',
                           'public.hr_gm_close(uuid,text,uuid,integer,text,uuid,jsonb)', 'public.hr_gm_lock_flip()',
                           'public.hr_gm_lock_state()', 'public.hr_gm_unlock()', 'public.hr_gm_relock()', 'public.hr_gm_shut_off()'] loop
    execute format('revoke all on function %s from public', v);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_gm_lock_state() to authenticated;
  grant execute on function public.hr_gm_unlock() to authenticated;
  grant execute on function public.hr_gm_relock() to authenticated;
  grant execute on function public.hr_gm_shut_off() to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_lock_state', 'hr_gm_unlock', 'hr_gm_relock', 'hr_gm_shut_off');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_lock_state', '', 'authenticated', 'added 2070-gm-lock.sql: whether the tools are on and this session is unlocked; refuses anyone but a walled GM account'),
  ('hr_gm_unlock', '', 'authenticated', 'added 2070-gm-lock.sql: opens this session for 15 minutes after a code Supabase checked; refuses anyone but a walled GM account; journalled'),
  ('hr_gm_relock', '', 'authenticated', 'added 2070-gm-lock.sql: locks every session of the GM account; refuses anyone but a walled GM account; journalled'),
  ('hr_gm_shut_off', '', 'authenticated', 'added 2070-gm-lock.sql: turns every GM tool off, and no client call turns them on; refuses anyone but a walled GM account; journalled');
insert into public.hr_gm_wall_allow (rpc, why) values
  ('hr_gm_lock_state', 'the lock'), ('hr_gm_unlock', 'the lock'), ('hr_gm_relock', 'the lock'), ('hr_gm_shut_off', 'the lock')
on conflict (rpc) do update set why = excluded.why;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) no request or engine role reaches a table or a helper; the four calls are `authenticated`'s alone; every client hr_gm_* call names the door
-- (b) an ordinary account, at aal2 too, and no account: refused by the four
-- (c) the Game Master: password alone, locked; a code, unlocked; another session, locked; a risky verb with the unlocking code, gm_code; with a new one, once
-- (d) relock and the switch shut it; no call opens the switch
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000207001';
  c_p  constant uuid := '000000c9-0000-4000-a000-000000207002';
  c_s  constant uuid := '000000c9-0000-4000-a000-000000207003';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint;
  f text; v_role text; v jsonb; v_bad text;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach f in array array['hr_gm_lock', 'hr_gm_unlocks', 'hr_gm_risky_verbs'] loop
      if has_table_privilege(v_role, 'public.' || f, 'select,insert,update,delete,truncate,references,trigger') then raise exception '2070 §6(a): % holds a privilege on %', v_role, f; end if;
    end loop;
    foreach f in array array['hr_gm_code_fresh(uuid)', 'hr_gm_known(uuid,text,uuid,integer,text)', 'hr_gm_open(uuid,text,uuid,integer,text,uuid)', 'hr_gm_close(uuid,text,uuid,integer,text,uuid,jsonb)', 'hr_gm_lock_flip()'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') then raise exception '2070 §6(a): % may call %', v_role, f; end if;
    end loop;
    foreach f in array array['hr_gm_lock_state()', 'hr_gm_unlock()', 'hr_gm_relock()', 'hr_gm_shut_off()'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2070 §6(a): % and % are wrong', v_role, f; end if;
    end loop;
  end loop;
  select string_agg(p.proname, ', ') into v_bad from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'hr\_gm\_%'
     and has_function_privilege('authenticated', p.oid, 'execute') and p.prosrc !~ 'hr_gm_(open|known)\(';
  if v_bad is not null then raise exception '2070 §6(a): a Game Master call without the door: %', v_bad; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2070 §6 probe'), (c_p, '2070 §6 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2070 §6 probe') on conflict do nothing;
    update public.hr_gm_lock set tools_on = true where id;
    perform set_config('request.path', '/rpc/hr_gm_unlock', true);
    -- (b)
    foreach f in array array[c_p::text, ''] loop
      perform set_config('request.jwt.claim.sub', f, true), set_config('request.jwt.claims', case when f = '' then '' else json_build_object('sub', f, 'role', 'authenticated', 'aal', 'aal2',
        'session_id', c_s, 'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text end, true);
      if public.hr_gm_lock_state()->>'error' is distinct from 'refused' or public.hr_gm_unlock()->>'error' is distinct from 'refused'
         or public.hr_gm_relock()->>'error' is distinct from 'refused' or public.hr_gm_shut_off()->>'error' is distinct from 'refused' then
        raise exception '2070 §6(b): an account that is no Game Master got through (%)', f; end if;
    end loop;
    -- (c)
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal1', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'password', 'timestamp', v_now)))::text, true);
    if public.hr_gm_unlock()->>'error' is distinct from 'gm_code' or public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_locked' then
      raise exception '2070 §6(c): a password alone got in'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now - 90)))::text, true);
    v := public.hr_gm_unlock();
    if v->>'ok' is distinct from 'true' or public.hr_gm_open(c_gm, 'online', null, null, null, null) is not null then raise exception '2070 §6(c): a code did not unlock: %', v; end if;
    if public.hr_gm_open(c_gm, 'ban', null, null, null, null)->>'error' is distinct from 'gm_code' then raise exception '2070 §6(c): the unlocking code passed a ban'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_p,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    if public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_locked' then raise exception '2070 §6(c): another session was open'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    if public.hr_gm_open(c_gm, 'ban', null, null, null, null) is not null then raise exception '2070 §6(c): a new code was refused'; end if;
    perform public.hr_gm_close(c_gm, 'ban', null, null, null, null, '{"ok":true}'::jsonb);
    if public.hr_gm_open(c_gm, 'ban', null, null, null, null)->>'error' is distinct from 'gm_code' then raise exception '2070 §6(c): a code passed twice'; end if;
    -- (d)
    perform public.hr_gm_relock();
    if public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_locked' then raise exception '2070 §6(d): a relock left it open'; end if;
    update public.hr_gm_unlocks set until_at = clock_timestamp() + interval '10 minutes', spent_at = 0 where user_id = c_gm;
    if public.hr_gm_shut_off()->>'ok' is distinct from 'true' or public.hr_gm_open(c_gm, 'online', null, null, null, null)->>'error' is distinct from 'gm_off'
       or public.hr_gm_unlock()->>'error' is distinct from 'gm_off' then raise exception '2070 §6(d): the switch did not shut it'; end if;
    if (select tools_on from public.hr_gm_lock where id) then raise exception '2070 §6(d): the switch still reads on'; end if;
    raise exception using errcode = 'HRM70', message = '2070 §6 complete - rolling back';
  exception when sqlstate 'HRM70' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) or not (select tools_on from public.hr_gm_lock where id) and not exists (select 1 from public.hr_gm_log where verb = 'shut_off') then
    raise exception '2070 §6: a probe row stayed'; end if;
end $chk$;
