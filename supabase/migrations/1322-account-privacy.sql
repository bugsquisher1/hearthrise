-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1322-account-privacy.sql — A PLAYER CAN DELETE THEIR ACCOUNT (SEVEN DAYS TO CHANGE THEIR MIND) AND DOWNLOAD
--   THEIR DATA, BOTH FROM ONE CLASSIFICATION OF EVERY COLUMN THAT CAN NAME AN ACCOUNT
--   (lane/privacy-deletion, backend-architect, 2026-12-17; audit 2026-12-17 findings-db 3 and 11, findings-launch 6. The design of
--   lane/c-account-delete-rescue 0632cdf87 re-derived on today's schema: clan founders, Market escrow, piece listings, bans,
--   the Crowns journal, the party lead pin, leave-then plans, and a strict map in place of a name heuristic).
--
-- STATUS: supabase/migration-notes/1322-account-privacy.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1321-signup-log-net.sql (the sign-up log's purge shape lives in its trigger). Applied as ONE transaction by the apply
--   tool; never begin/commit here. Ends with its §12 self-check. EDGE: none. CLIENT: Settings > Account (same lane).
-- EA SECURITY LIST (CLAUDE.md §3.7): the one path that deletes from auth.users; restates the pre-request hook, hr_admitted and
--   hr_party_seat_ready (a seat the door refuses is away); opens one admitted UPDATE shape on seven append-only journals.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- hr_account_delete_request(p_confirm text, p_idem uuid) -> jsonb   (authenticated)
--   {ok:true, requested_at, purge_at} | {ok:false, error}. Who: auth.uid(); no id is taken from a client. When: now() + 7 days.
--   Errors: not_signed_in, bad_idem, rate_limited, bad_confirm (p_confirm <> 'DELETE'), stale_signin, already_kept, gm_account.
--   A second request answers the first one's dates and never moves them.
-- hr_account_keep(p_idem uuid) -> jsonb   (authenticated): the Cancel. {ok:true, kept:true|false} | {ok:false, error}. Refused
--   purge_started once the purge has moved a row (purge_started_at, set in the same transaction as that step): from then on
--   the account can only finish going. A step that failed rolled its mark back with it, so a failure never blocks the Cancel.
-- hr_account_export() -> jsonb   (authenticated): the caller's own data, built from hr_account_data_map. Three a day.
--   {ok:true, format, made_at, account, tables, truncated, withheld} | {ok:false, error: not_signed_in | rate_limited | export_limit}.
-- 403 {code:'hr_account_leaving', details:'<purge_at, ISO>'}: the hook's answer to every other Data-API call of a leaving account.
-- hr_account_purge_arm(), hr_account_purge_run() and hr_account_sweep_run() (three pg_cron jobs, every 10 min at minutes 0, 1 and
--   2, no client): the arm stamps, in its own transaction, the ONE due account to try (the longest since its last try first) and
--   the next 20 leaving accounts to sweep (the longest since their last sweep first); the run purges that one account; the sweep
--   quiets that batch again, in a transaction of its own so its locks never wait on a purge. A run that fails or is killed by the
--   statement timeout leaves the stamps, so the next arm moves on: no account can hold the queue.
--
-- ── THE RE-CHECK: A FRESH PASSWORD SIGN-IN, READ FROM THE SIGNED TOKEN ──────
-- The client signs in again with the typed password; the request refuses (stale_signin) unless the token's own `amr` holds
-- {method:'password'} within 5 minutes. A session left open on a shared computer can't delete an account. Cancel needs only a session.
--
-- ── WHAT HAPPENS TO WHAT ────────────────────────────────────────────────────
-- AT THE REQUEST (hr_account_quiet): the account stops playing; nothing is destroyed; Cancel undoes the waiting.
--   every hero home  a hero out hunting with no Leave pressed refuses the request (hunt_open, the heroes named): the request is never a
--                   way out of a hunt (lever horizon, Security 2026-12-17). A hero whose own Leave is pending may go on.
--   the doors       hr_admitted is false from this commit: REST (the hook), the engine (hr_rate_gate), RLS and realtime.
--   parties         each hero in town leaves its party exactly as its own Leave party does: the seat goes now, the next seat leads,
--                   the others are told `left`; a party left with nobody to wait for closes. A seat whose hero is still walking home
--                   (its Leave pending) waits, lead and all, for the next sweep after that hunt has closed. A lead pin on them is
--                   cleared. Nobody else's hunt ends. No partner's Start marches a seat of theirs in (hr_party_seat_ready reads it away).
--   open hunts      only the player's own Leave (pending, never at once: a death already computed still lands); the purge alone ends one.
--   leave-then      their waiting plans are dropped; a training or keep-going the itinerary queued is waited.
--   the Market      every stack and piece listing ends now and comes home through the expiry sweep's own path, journalled.
--   town jobs       stop (hr_hunt_point); presence and town bodies go, and play-cap claims and network hashes once no hero hunts;
--                   boards hide them.
-- AT THE PURGE (hr_account_purge, 7 days later): every column hr_account_data_map classifies, by its rule:
--   fk              the row goes (or the pointer clears) with auth.users / the hero by its foreign key
--   delete          the purge deletes it (no foreign key)
--   stand_in        KEPT under a random stand-in: player_ledger_rollup, market_sales and market_piece_sales (the other side's
--                   receipt), crowns_journal (a real-money record), chest_opens, hr_faction_ledger, hr_gm_log (reason and answer
--                   emptied), a clan's NOT NULL history. Nothing links the stand-in back: it is random and stored with no account.
--   ledger          player_ledger under the stand-in, meta emptied, intent cut to its verb (pruned at 90 days anyway).
--   signup_log      beta_signup_log names nobody; its network hash goes with the 90-day prune (1321).
--   clear / array_remove   a pointer in somebody else's row, or a shared list, names nobody.
--   clan_owner      a clan they lead or founded passes to its next member (officer first, then the longest in it, someone not
--                   leaving or banned first); a clan with nobody else in it goes.
--   expire_reserved another seller's listing held for them ends and goes back to its seller, as an unsold one does.
-- THE BAN STAYS: a banned account may delete itself (erasure is not taken by a ban), but its email leaves a salted mark
--   (hr_ban_marks, secret 'ban_mark'); a new account, or an email change, that matches it is banned on arrival. The request holds
--   the mark of the email it had then on its own row; the purge, if the account is still banned, files it with the mark of the email
--   it has then. Cancel removes it with the row; an account unbanned before its purge leaves no mark.
-- FAIL CLOSED: a uuid column no row of the map classifies stops every purge (critical alert) and is left out of every export.
--   tests/account-privacy.mjs AP-CLASS fails on it and prints the row to add. After the purge, every classified column is read:
--   any row still naming the account rolls the step back.
--
-- ── WHO MAY DELETE FROM auth.users ──────────────────────────────────────────
-- ONE function, hr_account_purge, EXECUTE revoked from every role, called only by hr_account_purge_run from pg_cron (postgres).
-- No service-role key anywhere. §12 deletes its own probe users inside the apply, so a lost privilege fails the apply.
--
-- ── CONCURRENCY ─────────────────────────────────────────────────────────────
-- hr:account:<uid> advisory lock on request, keep, export, sweep and purge (the job try-locks and skips a busy account). Lock order
-- below it is the verbs' (a party row, then the hero). A hunt, listing or job that slipped past the request's sweep (already past
-- the gate when the request committed) is ended by a later sweep (20 accounts a run, the longest since its last sweep first). A long
-- ledger moves 5,000 rows a step, steps repeating for 40 seconds a run. THE LEDGER GOES FIRST: a step that leaves more of it locks
-- only the leaver's own ledger rows; parties, hunts, the Market and clans (rows other players use) are touched only by the final
-- step, once the ledger left is shorter than a step, and that step's locks end with the run right after it.
--
-- ── EXPLOIT SURFACE DELTA ───────────────────────────────────────────────────
-- +3 client RPCs keyed on auth.uid(): no account, price or name is taken from a client. +1 own-row column SELECT (user_id,
-- purge_at) on hr_account_deletions for the invoker-rights gates. The hook passes three exact paths for a leaving account and
-- two for any other refused one (banned, closed). Seven append-only triggers admit an UPDATE only under the transaction-local
-- hr.account_purge naming that row's owner and the stand-in, of the anonymizing shape, and only while hr_account_deletions holds
-- that owner under that stand-in with the date passed (hr_account_purge_due, definer): a setting alone opens nothing.
--
-- ── REVERSIBILITY ───────────────────────────────────────────────────────────
-- Stop purging: select public.hr_cron_drop('hr-account-purge-arm'); select public.hr_cron_drop('hr-account-purge');
-- select public.hr_cron_drop('hr-account-sweep'). Waiting
-- accounts stay out until each keeps. A purged account comes back only from the daily backup. Remove: restate hr_admitted, hr_access_check, hr_party_seat_ready and the six triggers from their §0 pins (hr_chat_immutable from its §8 pin).
-- COST: hr_admitted gains one primary-key probe per gated call. The jobs: two small updates and a bounded sweep every 10 minutes; a
-- purge is a few hundred keyed statements, rare, off the hot path. An export is bounded by 1,000 rows a table, 20,000 in all, three a day.
-- AFTER APPLYING: restore-census classifies the five tables (this lane's commit); live-hash-drift wants the restated bodies.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ───────────────────────────────────────────
do $mig$
declare r record; v_src text;
begin
  if to_regprocedure('public.hr_hunt_leave_pending(uuid,integer)') is null
     or to_regprocedure('public.hr_party_drop(uuid,uuid,integer)') is null
     or to_regprocedure('public.hr_party_notice(uuid,integer,text,uuid,integer,text,text)') is null
     or to_regprocedure('public.hr_party_close_if_alone(uuid,boolean,uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_forfeit_seat(uuid,uuid,text,jsonb,integer)') is null
     or to_regprocedure('public.hr_hunt_forfeit(uuid,text,jsonb)') is null
     or to_regprocedure('public.hr_hunt_point(uuid,integer,text)') is null
     or to_regprocedure('public.hr_market_expire(integer,uuid)') is null
     or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null
     or to_regprocedure('public.hr_gm_walled(uuid)') is null
     or to_regprocedure('public.hr_signup_net(text)') is null then
    raise exception 'PRECONDITION: the hunt, party, market, Game Master, cron or 1321 sign-up chain is absent'; end if;
  if to_regclass('public.crowns_journal') is null or to_regclass('public.market_piece_listings') is null or to_regclass('public.hunt_leave_plans') is null then
    raise exception 'PRECONDITION: a table this file rules on is absent (Crowns book, piece Market, leave-then)'; end if;
  for r in select * from (values
    ('public.hr_access_check()', 'beee27d37742fb9717933c7a03f5833e'),
    ('public.hr_admitted(uuid)', 'aadfb4d79184c1162f6bbdd8916f6938'),
    ('public.hr_ledger_immutable()', '3818b2021b57770a747b3a0bd6de989f'),
    ('public.hr_crowns_journal_frozen()', 'd75c528f40b35f4ab0bafe90371a6b8e'),
    ('public.hr_chest_opens_immutable()', 'fabd17a4010df1c65e185c84541f39e1'),
    ('public.hr_faction_ledger_immutable()', '40c984b29c340edcf178d60fd7b04914'),
    ('public.hr_gm_log_immutable()', 'c27c6f829a72b72449a675a637e39903'),
    ('public.hr_beta_signup_log_immutable()', 'f24583219e6a84c86ef9cd5305e0fc49'),
    ('public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)', '8155317045ff222d4108ac8013286912')
  ) p(sig, pre) loop
    select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure(r.sig);
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) <> r.pre and position('ACCOUNT-PRIVACY (1322-account-privacy.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither its pre-image (%) nor this file''s (md5 %): another file moved it; re-derive', r.sig, left(r.pre, 8), md5(v_src);
    end if;
  end loop;
end $mig$;

-- ── §1 THE TABLES ───────────────────────────────────────────────────────────
-- THE MAP: every uuid column of every public table, judged. One row per column; the purge, the export and the test read only this.
create table if not exists public.hr_account_data_map (
  tbl     text   not null check (tbl ~ '^[a-z0-9_]{1,63}$'),
  col     text   not null check (col ~ '^[a-z0-9_]{1,63}$'),
  purge   text   not null check (purge in ('none', 'fk', 'delete', 'stand_in', 'ledger', 'signup_log', 'clear', 'array_remove',
                                             'clan_owner', 'expire_reserved')),
  export  text   not null check (export in ('own', 'withheld', 'no')),
  also    text[] not null default '{}',
  redact  text[] not null default '{}',
  why     text   not null check (length(why) between 8 and 240),
  primary key (tbl, col),
  check (purge <> 'none' or export = 'no'),
  check (export = 'own' or redact = '{}')
);
comment on table public.hr_account_data_map is
  '1322-account-privacy.sql: every uuid column of every public table and what an account deletion and a data export do with it. '
  'purge: none (names no account) | fk | delete | stand_in | ledger | signup_log | clear | array_remove | clan_owner | expire_reserved. '
  'export: own (rows where this column is the account) | withheld (theirs, not exported, why says so) | no. '
  'A new table with a uuid column adds its rows here in its own migration (tests/account-privacy.mjs AP-CLASS prints them).';

create table if not exists public.hr_account_deletions (
  user_id      uuid        primary key references auth.users (id) on delete cascade,
  stand_in     uuid        not null default gen_random_uuid() unique,
  requested_at timestamptz not null default now(),
  purge_at     timestamptz not null,
  last_try_at  timestamptz,                                    -- the arm's stamp: when the purge was last tried (hr_account_purge_arm)
  tries        int         not null default 0 check (tries >= 0),
  swept_at     timestamptz,                                    -- the arm's stamp: when it was last given a sweep
  purge_started_at timestamptz,                                -- the purge has moved a row: Cancel is refused from here on
  ban_mark     bytea check (ban_mark is null or octet_length(ban_mark) = 32),  -- a banned account's email mark at the request
  check (purge_at > requested_at)
);
create index if not exists hr_account_deletions_due on public.hr_account_deletions (purge_at);
create index if not exists hr_account_deletions_turn on public.hr_account_deletions (last_try_at nulls first, purge_at);
create index if not exists hr_account_deletions_sweep on public.hr_account_deletions (swept_at nulls first, requested_at);
comment on table public.hr_account_deletions is
  '1322-account-privacy.sql: accounts set to be deleted. The row is the whole state: hr_admitted refuses it, Cancel (hr_account_keep) '
  'removes it, the job purges it at purge_at. Written only by the two verbs, the arm (last_try_at, tries, swept_at) and the purge '
  '(purge_started_at). ban_mark: the email mark of a banned account at its request, filed in hr_ban_marks only by the purge.';

-- What happened, with no account in it: the stand-in is random and stored nowhere with an id. Outlives the purge on purpose.
create table if not exists public.hr_account_deletion_log (
  id       bigint      generated always as identity primary key,
  stand_in uuid        not null,
  event    text        not null check (event in ('requested', 'kept', 'purged')),
  at       timestamptz not null default now(),
  detail   jsonb       not null default '{}'::jsonb
);
comment on table public.hr_account_deletion_log is
  '1322-account-privacy.sql: requested / kept / purged, keyed on the random stand-in, never an account. detail holds row counts.';

create table if not exists public.hr_account_export_log (
  id      bigint      generated always as identity primary key,
  user_id uuid        not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists hr_account_export_log_user on public.hr_account_export_log (user_id, at desc);
comment on table public.hr_account_export_log is '1322-account-privacy.sql: one row per data export, read for the three-a-day limit.';

-- A deleted banned account's email, salted and hashed. Never an address. Read by the sign-up and email-change trigger.
create table if not exists public.hr_ban_marks (
  mark       bytea       primary key check (octet_length(mark) = 32),
  banned_at  timestamptz not null,
  marked_at  timestamptz not null default now(),
  carried    int         not null default 0 check (carried >= 0),
  carried_at timestamptz
);
comment on table public.hr_ban_marks is
  '1322-account-privacy.sql: the ban of a deleted account, kept as hr_ban_mark(email). A new account or email change that matches is banned.';

insert into public.hr_server_secrets (name, secret)
  select 'ban_mark', sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text || clock_timestamp()::text, 'utf8'))
  on conflict (name) do nothing;

do $mig$
declare t text; r text;
begin
  foreach t in array array['hr_account_data_map', 'hr_account_deletions', 'hr_account_deletion_log', 'hr_account_export_log', 'hr_ban_marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public', t);
    foreach r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on public.%I from %I', t, r); end if;
    end loop;
  end loop;
end $mig$;
-- The hook and hr_admitted run with the CALLER's rights (as the ban and the allowlist): each reads its own row, and only when.
grant select (user_id, purge_at) on public.hr_account_deletions to authenticated;
drop policy if exists hr_account_deletions_own on public.hr_account_deletions;
create policy hr_account_deletions_own on public.hr_account_deletions
  for select to authenticated using (user_id = (select auth.uid()));

-- ── §2 THE RULES IN ONE PLACE ───────────────────────────────────────────────
-- src/data/account-rules.js ACCOUNT_GRACE_DAYS says this number to the player; tests/account-privacy.mjs AP-GRACE fails if they differ.
create or replace function public.hr_account_grace()
returns interval language sql immutable set search_path = public, pg_catalog as $$ select interval '7 days' $$;

-- The signed token's own word that this session signed in with its password just now. Fails closed.
create or replace function public.hr_account_signin_fresh()
returns boolean language plpgsql stable set search_path = public, pg_catalog as $$
declare v jsonb; v_at numeric;
begin
  begin
    v := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  exception when others then return false; end;
  if v is null or jsonb_typeof(v->'amr') is distinct from 'array' then return false; end if;
  select max((e->>'timestamp')::numeric) into v_at from jsonb_array_elements(v->'amr') e
   where jsonb_typeof(e) = 'object' and e->>'method' = 'password' and jsonb_typeof(e->'timestamp') = 'number';
  return v_at is not null and to_timestamp(v_at) >= now() - interval '5 minutes' and to_timestamp(v_at) <= now() + interval '1 minute';
end $$;

-- A banned account's email as a salted mark: lower case, no +tag, Gmail's dots and domain folded. NULL with no email or no salt.
create or replace function public.hr_ban_mark(p_email text)
returns bytea language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare v_salt bytea; v_e text; v_local text; v_domain text;
begin
  v_e := lower(btrim(coalesce(p_email, '')));
  if position('@' in v_e) < 2 then return null; end if;
  v_local := split_part(split_part(v_e, '@', 1), '+', 1);
  v_domain := split_part(v_e, '@', 2);
  if v_domain in ('gmail.com', 'googlemail.com') then v_local := replace(v_local, '.', ''); v_domain := 'gmail.com'; end if;
  if v_local = '' or v_domain = '' then return null; end if;
  select s.secret into v_salt from public.hr_server_secrets s where s.name = 'ban_mark';
  if v_salt is null then return null; end if;
  return sha256(v_salt || convert_to('hr-ban-mark:' || v_local || '@' || v_domain, 'utf8'));
end $$;

-- ── §3 THE GATES: hr_admitted (REST, engine, RLS, realtime follow it) AND THE HOOK ─────────
-- gm-tools' body plus one line. INVOKER as before: a client sees only its own row in each table.
create or replace function public.hr_admitted(p_user uuid)
 returns boolean
 language sql
 set search_path to 'public', 'pg_catalog'
as $function$
  -- GM-TOOLS (2027-03-13-gm-tools.sql): a banned account is admitted nowhere: REST, the engine, realtime, another player's look-up.
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): nor is an account set to be deleted, open game or closed.
  select p_user is not null
     and not exists (select 1 from public.hr_bans b where b.user_id = p_user)
     and not exists (select 1 from public.hr_account_deletions d where d.user_id = p_user)
     and (coalesce((select not f.enabled from public.hr_flags f where f.key = 'closed_mode'), false)
          or exists (select 1 from public.hr_access_allowlist a where a.user_id = p_user));
$function$;

create or replace function public.hr_access_check()
 returns void
 language plpgsql
 set search_path to 'public', 'pg_catalog'
as $function$
declare
  v_uid uuid := auth.uid();
  v_rpc text;
  v_purge timestamptz;
begin
  -- Two statements, not `is null OR hr_admitted(…)`: SQL does not promise to
  -- short-circuit, and anon / service_role hold no EXECUTE on hr_admitted.
  if v_uid is null then return; end if;
  if public.hr_admitted(v_uid) then
    -- GM-TOOLS (2027-03-13-gm-tools.sql): THE WALL'S DOOR. Default deny: a walled account reaches only the RPCs on the list. A table
    -- request, a name nobody has decided on, or no path at all is refused.
    if exists (select 1 from public.hr_gm_accounts g where g.user_id = v_uid) then
      v_rpc := substring(coalesce(current_setting('request.path', true), '') from '/rpc/([a-z0-9_]+)$');
      if v_rpc is null or not exists (select 1 from public.hr_gm_wall_allow a where a.rpc = v_rpc) then
        raise sqlstate 'PGRST' using
          message = '{"code":"hr_gm_walled","message":"A Game Master account can''t do that.","details":null,"hint":null}',
          detail  = '{"status":403,"headers":{}}';
      end if;
    end if;
    return;
  end if;
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a refused account is read no further than this. A leaving account reaches its Cancel,
  -- the request (which answers its dates) and its own data, and nothing else; any other refused account (banned, closed) may ask to
  -- leave and may download its data: erasure and access are rights a ban does not take. PostgREST routes on this path, so naming
  -- it runs exactly that function; an unread path reads as none of them.
  v_rpc := substring(coalesce(current_setting('request.path', true), '') from '/rpc/([a-z0-9_]+)$');
  select d.purge_at into v_purge from public.hr_account_deletions d where d.user_id = v_uid;
  if v_purge is not null then
    if v_rpc in ('hr_account_keep', 'hr_account_delete_request', 'hr_account_export') then return; end if;
    raise sqlstate 'PGRST' using
      message = jsonb_build_object('code', 'hr_account_leaving', 'message', 'This account is set to be deleted.',
                                   'details', to_char(v_purge at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'hint', null)::text,
      detail  = '{"status":403,"headers":{}}';
  end if;
  if v_rpc in ('hr_account_delete_request', 'hr_account_export') then return; end if;
  if exists (select 1 from public.hr_bans b where b.user_id = v_uid) then
    raise sqlstate 'PGRST' using
      message = '{"code":"hr_banned","message":"This account has been banned from Hearthrise.","details":null,"hint":null}',
      detail  = '{"status":403,"headers":{}}';
  end if;
  raise sqlstate 'PGRST' using
    message = '{"code":"hr_closed","message":"Hearthrise is closed while we rebuild it.","details":null,"hint":null}',
    detail  = '{"status":403,"headers":{}}';
end $function$;

-- ── §4 THE ONE ADMITTED UPDATE ON THE APPEND-ONLY JOURNALS ─────────────────
-- hr.account_purge is `<owner>:<stand-in>`, transaction-local, set only by hr_account_purge. Everything else still raises.
-- THE SETTING ALONE OPENS NOTHING: every arm also asks this (definer: the gate's row is not the caller's to read) that the owner's
-- deletion is waiting under exactly that stand-in with its date passed. Only hr_account_purge, holding that row, makes both true.
create or replace function public.hr_account_purge_due(p_owner uuid, p_stand uuid)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $$
  select p_owner is not null and p_stand is not null and exists (
    select 1 from public.hr_account_deletions d where d.user_id = p_owner and d.stand_in = p_stand and d.purge_at <= now())
$$;

-- THE SHAPE, in one place: under that setting, each person column that held the owner now holds the stand-in (one at least moved),
-- every other person column is untouched, each scrubbed column is now null, and every other column is exactly as it was.
create or replace function public.hr_account_purge_admits(p_old jsonb, p_new jsonb, p_person text[], p_scrub text[])
returns boolean language plpgsql stable set search_path = public, pg_catalog as $$
declare
  v text := coalesce(current_setting('hr.account_purge', true), '');
  v_owner text; v_stand text; c text; v_moved boolean := false;
begin
  if v !~ '^[0-9a-f-]{36}:[0-9a-f-]{36}$' then return false; end if;
  v_owner := split_part(v, ':', 1); v_stand := split_part(v, ':', 2);
  if not public.hr_account_purge_due(v_owner::uuid, v_stand::uuid) then return false; end if;
  if (p_new - p_person - p_scrub) is distinct from (p_old - p_person - p_scrub) then return false; end if;
  foreach c in array p_person loop
    if p_old->>c = v_owner then
      if p_new->>c is distinct from v_stand then return false; end if;
      v_moved := true;
    elsif (p_new->c) is distinct from (p_old->c) then
      return false;
    end if;
  end loop;
  foreach c in array p_scrub loop
    if (p_new->c) is distinct from 'null'::jsonb then return false; end if;
  end loop;
  return v_moved;
end $$;

-- The replay's body (hourly-journal's fold arm) plus the purge arm. A row older than the purse CHECK gets the neutral values it asks of
-- any write today (purse 0, kind 'other'); nothing else may move.
create or replace function public.hr_ledger_immutable()
returns trigger language plpgsql set search_path = public as $function$
declare v_keep int; v_c record;
begin
  if tg_op = 'DELETE' then
    select retain_days, detail_minutes into v_c from public.hr_ledger_config;
    v_keep := v_c.retain_days;
    if old.at >= now() - make_interval(days => coalesce(v_keep, 90)) then
      -- HOURLY-JOURNAL (1047-hourly-journal.sql): the fold deletes the detail it has just summed into hour rows, in the same
      -- statement (its own proof checks the sums). Only under its transaction-local flag, only a foldable shape older than
      -- detail_minutes, and never an hour row. (Which rows it selects, never one before the release, is the fold's.)
      if coalesce(current_setting('hr.ledger_fold', true), '') = 'on' and old.folded is null
         and old.at < now() - make_interval(mins => coalesce(v_c.detail_minutes, 180))
         and public.hr_ledger_fold_model(old.kind, old.intent) is not null then
        return old;
      end if;
      raise exception 'player_ledger row is inside the % day retention window and cannot be deleted',
        coalesce(v_keep, 90) using errcode = 'check_violation';
    end if;
    return old;
  end if;
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a purged owner's row keeps its amounts under the stand-in; only the owner, meta and the
  -- intent's tail move.
  if tg_op = 'UPDATE' and coalesce(current_setting('hr.account_purge', true), '') = old.user_id::text || ':' || new.user_id::text then
    if public.hr_account_purge_due(old.user_id, new.user_id)
     and new.meta = '{}'::jsonb and new.intent is not distinct from split_part(old.intent, ':', 1)
     and (to_jsonb(new) - array['user_id', 'meta', 'intent', 'purse', 'gold_kind']) = (to_jsonb(old) - array['user_id', 'meta', 'intent', 'purse', 'gold_kind'])
     and (new.purse is not distinct from old.purse or (old.purse is null and new.purse = 0))
     and (new.gold_kind is not distinct from old.gold_kind or (old.gold_kind is null and new.gold_kind = 'other')) then
      return new;
    end if;
  end if;
  raise exception 'player_ledger is append-only (attempted %)', tg_op
    using errcode = 'check_violation';
end $function$;

create or replace function public.hr_crowns_journal_frozen()
returns trigger language plpgsql set search_path = public, pg_catalog as $fn$
begin
  -- CROWNS-BOOK (1263-crowns-book.sql): the Crowns journal is a real-money record. A movement is corrected by a new row, never an edit.
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a purged owner's row stays, every amount as it was, under the stand-in.
  if tg_op = 'UPDATE' then
    if public.hr_account_purge_admits(to_jsonb(old), to_jsonb(new), array['user_id'], '{}'::text[]) then return new; end if;
  end if;
  raise exception 'crowns_journal is append-only (attempted %)', tg_op using errcode = 'check_violation';
end $fn$;

create or replace function public.hr_chest_opens_immutable()
returns trigger language plpgsql set search_path = public, pg_catalog as $function$
begin
  -- TOWER-CHEST (2027-04-27-tower-chest.sql)
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a purged owner's roll stays in the audit under the stand-in.
  if tg_op = 'UPDATE' then
    if public.hr_account_purge_admits(to_jsonb(old), to_jsonb(new), array['user_id'], '{}'::text[]) then return new; end if;
  end if;
  raise exception 'chest_opens is append-only (attempted %)', tg_op using errcode = 'check_violation';
end $function$;

create or replace function public.hr_faction_ledger_immutable()
returns trigger language plpgsql set search_path = public, pg_catalog as $function$
begin
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a purged owner's standing steps stay in the journal under the stand-in.
  if tg_op = 'UPDATE' then
    if public.hr_account_purge_admits(to_jsonb(old), to_jsonb(new), array['user_id'], '{}'::text[]) then return new; end if;
  end if;
  raise exception 'hr_faction_ledger is append-only (attempted %)', tg_op using errcode = 'check_violation';
end $function$;

create or replace function public.hr_gm_log_immutable()
returns trigger language plpgsql set search_path = public, pg_catalog as $function$
begin
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a Game Master act on a purged account stays under the stand-in, its typed reason and
  -- its answer (which can name a hero) emptied.
  if tg_op = 'UPDATE' then
    if public.hr_account_purge_admits(to_jsonb(old), to_jsonb(new), array['actor', 'target_user'], array['reason', 'result']) then return new; end if;
  end if;
  raise exception 'hr_gm_log is append-only (attempted %)', tg_op using errcode = 'check_violation';
end $function$;

create or replace function public.hr_beta_signup_log_immutable()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
begin
  if tg_op = 'UPDATE' then
    -- SIGNUP-NET (1321-signup-log-net.sql): one shape is admitted, under its own transaction-local setting.
    -- (a) THE SCRUB (1324-signup-log-scrub.sql): a raw address becomes its network hash. Nothing else moves.
    if coalesce(current_setting('hr.signup_log_scrub', true), '') = 'on'
       and old.ip is not null and new.ip is null and new.net is not null
       and new.net = coalesce(old.net, public.hr_signup_net(old.ip))
       and (to_jsonb(new) - array['ip', 'net']) = (to_jsonb(old) - array['ip', 'net']) then
      return new;
    end if;
    -- (b) ACCOUNT-PRIVACY (1322-account-privacy.sql): a purged owner's row stays in the abuse trail naming nobody, under the purge's
    --     setting and only while that owner's deletion is due. The network hash stays to the 90-day prune (that is the trail).
    if old.user_id is not null
       and split_part(coalesce(current_setting('hr.account_purge', true), ''), ':', 1) = old.user_id::text
       and coalesce(current_setting('hr.account_purge', true), '') ~ '^[0-9a-f-]{36}:[0-9a-f-]{36}$' then
      if public.hr_account_purge_due(old.user_id, split_part(current_setting('hr.account_purge', true), ':', 2)::uuid)
         and new.user_id is null and new.code is null and new.detail is null and new.email_domain is null and new.ip is null
         and new.net is not distinct from coalesce(old.net, public.hr_signup_net(old.ip))
         and new.id = old.id and new.at = old.at and new.outcome = old.outcome then
        return new;
      end if;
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

-- ── §5 THE BOARDS LEAVE A LEAVING ACCOUNT OUT ───────────────────────────────
alter table public.hr_lb_hidden drop constraint if exists hr_lb_hidden_reason_check;
alter table public.hr_lb_hidden add constraint hr_lb_hidden_reason_check check (reason in ('test', 'banned', 'name', 'leaving'));

-- ── §6 THE MAP, SEEDED: EVERY uuid COLUMN ON TODAY'S CHAIN ──────────────────
-- (tbl, col, purge, export, also, redact, why). `also`: columns cleared with it (a paired slot, or a scrubbed text). `redact`: columns
-- left out of an exported row besides every other account column (internal security fields).
insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
('account_bank', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_coach', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_crowns', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_farm_plots', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_farm', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_gold_given', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('account_hall_works', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_house_dummy', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_kits', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_looks', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_play_net', 'user_id', 'fk', 'withheld', '{}', '{}', 'A salted hash of their network for the play cap. Security, never exported.'),
  ('account_storage_chests', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_time_offers', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('account_wallet', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('active_bounty', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('beta_invites', 'used_by', 'fk', 'own', '{}', '{note}', 'The invite code they signed up with. The foreign key clears it; the code stays used.'),
  ('beta_signup_log', 'user_id', 'signup_log', 'withheld', '{}', '{}', 'KEPT, ANONYMIZED: the sign-up abuse trail. Their row names nobody; the network hash goes at 90 days. Security, never exported.'),
  ('bug_reports', 'user_id', 'fk', 'own', '{}', '{triage_note}', 'Their bug reports. The foreign key unlinks them; the report stays, as the privacy policy says.'),
  ('character_names', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('character_presence', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('chat_blocks', 'blocked_id', 'fk', 'no', '{}', '{}', 'Somebody else''s block. Goes with the account.'),
  ('chat_blocks', 'blocker_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('chat_messages', 'audience', 'array_remove', 'no', '{}', '{}', 'Who a line was for. They leave the list.'),
  ('chat_messages', 'from_id', 'delete', 'own', '{}', '{}', 'Lines they wrote. The purge deletes them (they would go in 60 days anyway).'),
  ('chat_messages', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('chat_whispers', 'from_id', 'fk', 'own', '{}', '{to_name}', 'Whispers they sent. Go with the account. Exported without the other side''s name.'),
  ('chat_whispers', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('chat_whispers', 'to_id', 'fk', 'no', '{}', '{}', 'Whispers sent to them are the sender''s words: never exported, gone with the account.'),
  ('chest_luck', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('chest_opens', 'intent_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('chest_opens', 'user_id', 'stand_in', 'own', '{}', '{}', 'KEPT, ANONYMIZED: the chest roll audit, under the stand-in.'),
  ('chest_warmth', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('clan_bans', 'by_user', 'clear', 'no', '{}', '{}', 'A ban they gave in a clan. The ban stays, naming nobody.'),
  ('clan_bans', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_bans', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('clan_invites', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_invites', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_invites', 'invited_by', 'fk', 'no', '{}', '{}', 'An invite they sent. Goes with the account.'),
  ('clan_invites', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('clan_ledger', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_ledger', 'user_id', 'clear', 'own', '{}', '{}', 'A clan''s history. Their lines stay naming nobody.'),
  ('clan_members', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_members', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('clan_order_ballots', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('clan_order_ballots', 'vote_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_order_votes', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_order_votes', 'closed_by', 'clear', 'no', '{}', '{}', 'A clan vote they closed. The vote stays, naming nobody.'),
  ('clan_order_votes', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_order_votes', 'opened_by', 'stand_in', 'no', '{}', '{}', 'A clan vote they opened (NOT NULL). The vote stays under the stand-in.'),
  ('clan_order_votes', 'order_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_stores', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_tavern', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_withdrawals', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_withdrawals', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_withdrawals', 'user_id', 'stand_in', 'own', '{}', '{}', 'A clan treasury withdrawal (NOT NULL). The clan''s record stays under the stand-in.'),
  ('clan_work_labour', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_work_labour', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('clan_work_orders', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_work_orders', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('clan_work_orders', 'posted_by', 'stand_in', 'no', '{}', '{}', 'A clan work order they posted (NOT NULL). It stays under the stand-in.'),
  ('clans', 'created_by', 'clan_owner', 'no', '{}', '{}', 'A clan they founded passes to its next member, or goes when nobody else is in it.'),
  ('clans', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('company_flame', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('company_plans', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('company_stock', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('company_trade_xp', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('crowns_journal', 'idem', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('crowns_journal', 'user_id', 'stand_in', 'own', '{}', '{idem}', 'KEPT, ANONYMIZED: the Crowns journal is a real-money record (store and tax). Kept under the stand-in.'),
  ('display_names', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('friend_link_codes', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('friend_link_redeemed', 'from_user', 'fk', 'no', '{}', '{}', 'Another player''s redeemed link. Goes with the account.'),
  ('friend_link_redeemed', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('friend_links', 'user_hi', 'fk', 'own', '{}', '{}', 'A friendship. Goes with either account.'),
  ('friend_links', 'user_lo', 'fk', 'own', '{}', '{}', 'A friendship. Goes with either account.'),
  ('friend_requests', 'from_id', 'fk', 'own', '{}', '{}', 'A friend request. Goes with either account.'),
  ('friend_requests', 'to_id', 'fk', 'own', '{}', '{}', 'A friend request. Goes with either account.'),
  ('game_events', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('game_saves', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hearth_bursts', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hearth_flames', 'message_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hearth_flames', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hearthfind_log', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hero_party_follow', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_pity', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_plans', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_play_net', 'user_id', 'fk', 'withheld', '{}', '{}', 'A salted hash of their network for the play cap. Security, never exported.'),
  ('hero_talent_builds', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_talent_log', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_talents', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_tally_asks', 'from_user', 'delete', 'no', '{}', '{}', 'An ask they sent another hero (NOT NULL). Deleted.'),
  ('hero_tally_asks', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hero_tally_asks', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hero_tally_asks', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_tally_claims', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hero_tally_claims', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hero_tally_claims', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_tally_given', 'claim_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hero_tally_given', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_tally_tasks', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_tally', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_temper', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_time_rules', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_weapon_glow_pick', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_weapon_glows', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hero_worn_imbue', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hr_access_allowlist', 'user_id', 'fk', 'own', '{}', '{note}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_account_deletion_log', 'stand_in', 'none', 'no', '{}', '{}', 'A random stand-in. Linked to no account by design.'),
  ('hr_account_deletions', 'stand_in', 'none', 'no', '{}', '{}', 'The random stand-in the kept journals will carry. Never exported.'),
  ('hr_account_deletions', 'user_id', 'fk', 'own', '{}', '{stand_in,ban_mark,last_try_at,tries,swept_at}', 'Their deletion request. Goes with the account; Keep removes it. Export: the stand-in, the ban mark and the job''s stamps left out.'),
  ('hr_account_export_log', 'user_id', 'fk', 'own', '{}', '{}', 'When they downloaded their data (three a day). Goes with the account.'),
  ('hr_bans', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_character_sheets', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hr_chat_mutes', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_combat_xp_credit_log', 'user_id', 'fk', 'withheld', '{}', '{}', 'The engine''s credit fence log. Server machinery.'),
  ('hr_faction_companies', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_faction_company_claims', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_faction_company_standing', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_faction_days', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hr_faction_ledger', 'idem', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_faction_ledger', 'user_id', 'stand_in', 'own', '{}', '{idem}', 'KEPT, ANONYMIZED: the faction standing journal, under the stand-in.'),
  ('hr_feature_switches', 'accounts', 'array_remove', 'no', '{}', '{}', 'A switch''s account list. They leave it.'),
  ('hr_frame_memo', 'user_id', 'fk', 'withheld', '{}', '{}', 'The live frame cache. Server machinery.'),
  ('hr_gm_accounts', 'user_id', 'fk', 'withheld', '{}', '{}', 'Marks a Game Master account. Such an account cannot be deleted from Settings.'),
  ('hr_gm_log', 'actor', 'stand_in', 'withheld', '{reason,result}', '{}', 'KEPT, ANONYMIZED: the Game Master journal, under the stand-in, its typed reason and answer emptied. Internal.'),
  ('hr_gm_log', 'idem', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_gm_log', 'target_user', 'stand_in', 'withheld', '{reason,result}', '{}', 'KEPT, ANONYMIZED: the Game Master journal, under the stand-in, its typed reason and answer emptied. Internal.'),
  ('hr_hearth_fire_day', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hr_import_marker', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_kill_credit_log', 'user_id', 'fk', 'withheld', '{}', '{}', 'The engine''s credit fence log. Server machinery.'),
  ('hr_lb_hidden', 'user_id', 'fk', 'withheld', '{}', '{}', 'Moderation: who the boards leave out. Not exported.'),
  ('hr_ledger_hours_state', 'after_user', 'clear', 'no', '{}', '{}', 'A sweep cursor. Cleared.'),
  ('hr_mode_board_last', 'passed_user', 'clear', 'no', '{passed_slot}', '{}', 'Who a run passed on a board. Cleared.'),
  ('hr_mode_board_last', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_mode_board_last', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hr_mode_board', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hr_name_holds', 'user_id', 'clear', 'withheld', '{}', '{}', 'Moderation: a name held from use. The hold stays, naming nobody.'),
  ('hr_rate_counters', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_rejections', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_return_anchor', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hr_tick_config', 'cursor_user', 'clear', 'no', '{}', '{}', 'A sweep cursor. Cleared.'),
  ('hr_tick_enrolment', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_tick_horizon_log', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_tick_ownership', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_tick_probe', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_tick_shadow', 'intent_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_tick_shadow', 'user_id', 'delete', 'withheld', '{}', '{}', 'Server machinery (rate limits, refusals, the tick). Deleted; never exported.'),
  ('hr_tick_shard_cursor', 'cursor_user', 'clear', 'no', '{}', '{}', 'A sweep cursor. Cleared.'),
  ('hr_world_notices', 'message_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_world_notices', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hr_world_notices', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hunt_bag_pending', 'intent_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_bag_pending', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_bag_pending', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hunt_bag', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_bag', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hunt_bests', 'balance_session', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_bests', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hunt_bests', 'xp_session', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_density', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hunt_equip_pending', 'intent_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_equip_pending', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_equip_pending', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hunt_flame', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_flame', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('hunt_instance_faults', 'instance_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_instances', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_leave_plans', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_leave_plans', 'idem', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_leave_plans', 'user_id', 'fk', 'own', '{}', '{args,result,name}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hunt_leave_plans', 'waits', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_parties', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_parties', 'lead_pin_user', 'clear', 'no', '{lead_pin_slot}', '{}', 'A lead pin on them. Cleared.'),
  ('hunt_parties', 'leader_user', 'stand_in', 'no', '{}', '{}', 'A closed party they led (NOT NULL; open ones pass on at the request). Stays under the stand-in.'),
  ('hunt_party_invites', 'from_user', 'fk', 'no', '{}', '{}', 'An invite they sent another hero. Goes with their hero.'),
  ('hunt_party_invites', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_party_invites', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_party_invites', 'to_user', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hunt_party_members', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_party_members', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hunt_session_events', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_session_events', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hunt_session_tally', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_session_tally', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('hunt_sessions', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_sessions', 'instance_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_sessions', 'prev_session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_sessions', 'removed_by_user', 'clear', 'no', '{removed_by_slot}', '{}', 'Who removed a hero from a party, on the removed hero''s hunt. Cleared.'),
  ('hunt_sessions', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('hunt_setup_holds', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_tick_lease', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('hunt_watch', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('market_listings', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('market_listings', 'reserved_for', 'expire_reserved', 'no', '{}', '{}', 'Another seller''s listing held for them: it ends and goes back to its seller, as an unsold listing does.'),
  ('market_listings', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('market_piece_listings', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('market_piece_listings', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('market_piece_listings', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('market_piece_sales', 'buyer_user_id', 'stand_in', 'own', '{}', '{same_network}', 'KEPT, ANONYMIZED: a sale is the other side''s receipt too. Their side becomes the stand-in; pruned at 180 days. Export: same_network is a security flag, left out.'),
  ('market_piece_sales', 'listing_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('market_piece_sales', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('market_piece_sales', 'seller_user_id', 'stand_in', 'own', '{}', '{same_network}', 'KEPT, ANONYMIZED: a sale is the other side''s receipt too. Their side becomes the stand-in; pruned at 180 days. Export: same_network is a security flag, left out.'),
  ('market_sales', 'buyer_user_id', 'stand_in', 'own', '{}', '{same_network}', 'KEPT, ANONYMIZED: a sale is the other side''s receipt too. Their side becomes the stand-in; pruned at 180 days. Export: same_network is a security flag, left out.'),
  ('market_sales', 'listing_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('market_sales', 'seller_user_id', 'stand_in', 'own', '{}', '{same_network}', 'KEPT, ANONYMIZED: a sale is the other side''s receipt too. Their side becomes the stand-in; pruned at 180 days. Export: same_network is a security flag, left out.'),
  ('party_hunt_roster_log', 'hunt_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_hunt_roster_log', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_hunt_roster_log', 'user_id', 'fk', 'withheld', '{}', '{}', 'The retired party settle journal: server machinery.'),
  ('party_hunt_tally', 'hunt_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_hunt_tally', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('party_hunt', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_hunt', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_invite', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_invite', 'invited_by_user', 'fk', 'no', '{}', '{}', 'The retired party system. Goes with the account.'),
  ('party_invite', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_invite', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('party_member', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_member', 'removed_by', 'fk', 'no', '{}', '{}', 'The retired party system. The foreign key clears it.'),
  ('party_member', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('party_notices', 'actor_user', 'delete', 'no', '{}', '{}', 'A party notice naming them to another hero (NOT NULL, an hour long). Deleted.'),
  ('party_notices', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_notices', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('party_settle_boundary', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party_settle_boundary', 'user_id', 'fk', 'withheld', '{}', '{}', 'The retired party settle fences: server machinery.'),
  ('party_tick_lease', 'party_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('party', 'leader_user', 'fk', 'no', '{}', '{}', 'The retired party system (no client verb since 2026-11). Goes with the account.'),
  ('player_action_sets', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_blessings', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_boss_loot_day', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('player_boss_loot_day', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_cosmetics', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('player_equipment', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_hunt_active', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_hunt_presets', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_intents', 'intent_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('player_intents', 'user_id', 'delete', 'withheld', '{}', '{}', 'Request receipts kept a day for retries. Deleted; never exported.'),
  ('player_inventory', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_item_rules', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_key_ring', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('player_ledger_rollup', 'user_id', 'stand_in', 'own', '{}', '{}', 'KEPT, ANONYMIZED: the ledger''s monthly sums, under the stand-in.'),
  ('player_ledger', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('player_ledger', 'user_id', 'ledger', 'own', '{}', '{}', 'KEPT, ANONYMIZED: every value movement under a random stand-in, details emptied, pruned at 90 days. Export: other accounts'' ids in meta read hidden. No ledger write puts another player''s name in meta (searched 2026-12-17).'),
  ('player_outfits', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_progress', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_skills', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_state', 'user_id', 'fk', 'own', '{}', '{}', 'Their heroes. Go with the account by the foreign key, and take every hero row with them.'),
  ('player_talent_resets', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_titles', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_training_gear', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('player_workers', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('profiles', 'clan_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('profiles', 'id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('session_claims', 'user_id', 'fk', 'own', '{}', '{device_id}', 'Theirs. Goes with the account by its foreign key.'),
  ('social_presence', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('tower_progress', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('tower_runs', 'instance_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('tower_runs', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('tower_runs', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('town_bodies', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('town_moves', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('town_positions', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('town_seen', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.'),
  ('town_shows', 'message_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('town_shows', 'user_id', 'fk', 'own', '{}', '{}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('town_works_gifts', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('trade_jobs', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trade_jobs', 'idem', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trade_jobs', 'user_id', 'fk', 'own', '{}', '{seed}', 'A hero''s. Goes with the hero by its foreign key.'),
  ('trait_piece_gifts', 'from_user', 'fk', 'own', '{}', '{}', 'A gift record. Goes with either account; the piece itself is already the receiver''s.'),
  ('trait_piece_gifts', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trait_piece_gifts', 'to_user', 'fk', 'no', '{}', '{}', 'A gift record. Goes with either account; the piece itself is already the receiver''s.'),
  ('trait_piece_seats', 'piece_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trait_piece_seats', 'to_user', 'fk', 'no', '{}', '{}', 'Who may be given a piece. Goes with either account.'),
  ('trait_piece_seats', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('trait_pieces', 'id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trait_pieces', 'instance_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trait_pieces', 'session_id', 'none', 'no', '{}', '{}', 'A row id. Names no account.'),
  ('trait_pieces', 'user_id', 'fk', 'own', '{}', '{}', 'Theirs. Goes with the account by its foreign key.'),
  ('world_finds', 'user_id', 'delete', 'own', '{}', '{}', 'Theirs, with no foreign key. The purge deletes it.')
on conflict (tbl, col) do update set purge = excluded.purge, export = excluded.export, also = excluded.also,
  redact = excluded.redact, why = excluded.why;

-- Every uuid column of a public table that the map does not judge. Empty is the only safe answer: the purge refuses otherwise.
create or replace function public.hr_account_unmapped()
returns table (tbl text, col text, is_array boolean, fk text)
language sql stable set search_path = public, pg_catalog as $$
  select c.relname::text, a.attname::text, a.atttypid = 'uuid[]'::regtype,
         (select string_agg(k.confrelid::regclass::text || ' ' || k.confdeltype::text, ',') from pg_constraint k
           where k.conrelid = c.oid and k.contype = 'f' and a.attnum = any (k.conkey))
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
    join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
   where c.relkind in ('r', 'p') and not c.relispartition
     and a.atttypid in ('uuid'::regtype, 'uuid[]'::regtype)
     and not exists (select 1 from public.hr_account_data_map m where m.tbl = c.relname and m.col = a.attname)
   order by 1, 2
$$;

-- ── §7 THE ACCOUNT GOES QUIET: IDEMPOTENT, DESTROYS NOTHING; AT THE REQUEST, EVERY SWEEP, AND THE PURGE ─────
-- The caller holds hr:account:<uid>. It never ends a hunt and never acts inside one: a hero still hunting gets the player's own Leave
-- and nothing else (lever horizon, Security 2026-12-17). p_final (the purge only, which has ended every hunt first): every seat goes.
create or replace function public.hr_account_quiet(p_user uuid, p_final boolean)
returns jsonb language plpgsql set search_path = public, pg_catalog as $$
declare
  v_m record; v_o record; v_s public.hunt_sessions%rowtype; v_h record; v_p record;
  v_parties int := 0; v_waits int := 0; v_hunts int := 0; v_listings int := 0; v_jobs int := 0; v_plans int := 0;
begin
  -- (1) PARTIES, AS THE PLAYER'S OWN LEAVE PARTY (hr_hunt_party_leave): the party row, then the hero. A seat whose hero is in town goes
  --     now: the next seat leads (hr_party_drop), the seats left are told, a party left with nobody to wait for closes
  --     (hr_party_close_if_alone). A seat whose hero still hunts in that party WAITS: its hero gets its own Leave (S-90's exit window)
  --     and the seat, its lead and its hold stay as they are, because a settle reads them back to its window's start (who leads, who
  --     holds, who was removed: hr_hunt_instance_read). The next sweep takes the seat once that hunt has closed, as the player's own
  --     Leave party would. The purge takes every seat (p_final): it has ended every hunt of the account first.
  for v_m in select m.party_id, m.slot from public.hunt_party_members m where m.user_id = p_user order by m.party_id, m.seat loop
    perform 1 from public.hunt_parties where id = v_m.party_id for update;
    v_s := public.hr_hunt_lock(p_user, v_m.slot);
    if v_s.id is not null and v_s.instance_id = v_m.party_id then
      perform public.hr_hunt_leave_pending(p_user, v_m.slot);
      if not p_final then v_waits := v_waits + 1; continue; end if;
    end if;
    perform public.hr_party_drop(v_m.party_id, p_user, v_m.slot);
    for v_o in select o.user_id, o.slot from public.hunt_party_members o where o.party_id = v_m.party_id order by o.seat loop
      perform public.hr_party_notice(v_o.user_id, v_o.slot, 'left', p_user, v_m.slot);
    end loop;
    perform public.hr_party_close_if_alone(v_m.party_id);
    v_parties := v_parties + 1;
  end loop;
  -- A pinned lead names them: unpinned, party by party (keyed by its own id).
  for v_p in select p.id from public.hunt_parties p where p.lead_pin_user = p_user and p.closed_at is null order by p.id loop
    update public.hunt_parties set lead_pin_user = null, lead_pin_slot = null where id = v_p.id;
  end loop;
  delete from public.hunt_party_invites where from_user = p_user or to_user = p_user;

  -- (2) HUNTS: the player's own Leave on every hero (pending, never at once). Idempotent.
  for v_h in select ps.slot from public.player_state ps where ps.user_id = p_user order by ps.slot loop
    v_s := public.hr_hunt_leave_pending(p_user, v_h.slot);
    if v_s.id is not null then v_hunts := v_hunts + 1; end if;
  end loop;
  -- What the itinerary queued for a hunt's end (a training, a keep-going press) is waited, and a leave-then plan is dropped.
  update public.hunt_sessions set after_done = jsonb_build_object('state', 'waited', 'why', 'account_leaving', 'at', now())
   where user_id = p_user and (after_done->>'state') in ('pending', 'keep');
  update public.hunt_leave_plans set state = 'dropped', why = 'account_leaving', done_at = now()
   where user_id = p_user and state = 'waiting';
  get diagnostics v_plans = row_count;

  -- (3) THE MARKET: every stack and piece listing ends now and comes home through the expiry sweep's own path (journalled, the fee
  --     kept as on any expiry). A listing a buy holds this instant is skipped by the sweep and taken by the next one.
  update public.market_listings set expires_at = now() where user_id = p_user and expires_at > now();
  update public.market_piece_listings set expires_at = now() where user_id = p_user and expires_at > now();
  if exists (select 1 from public.market_listings where user_id = p_user)
     or exists (select 1 from public.market_piece_listings where user_id = p_user) then
    v_listings := public.hr_market_expire(200, p_user);
  end if;

  -- (4) TOWN JOBS: each hero with no hunt idles (the pointer's own writer).
  for v_h in select ps.slot from public.player_state ps where ps.user_id = p_user and ps.active_kind is distinct from 'idle' order by ps.slot loop
    v_s := public.hr_hunt_lock(p_user, v_h.slot);
    if v_s.id is null then
      perform public.hr_hunt_point(p_user, v_h.slot, null);
      v_jobs := v_jobs + 1;
    end if;
  end loop;

  -- (5) GONE FROM THE WORLD: presence and town bodies now. The play cap's claim and network records stay while a hero of the account
  --     still hunts (its Leave's last window settles under them, Security 2026-12-17); the sweep after its last hunt closes takes them.
  delete from public.character_presence where user_id = p_user;
  delete from public.social_presence where user_id = p_user;
  delete from public.town_bodies where user_id = p_user;
  delete from public.town_positions where user_id = p_user;
  delete from public.town_seen where user_id = p_user;
  delete from public.town_moves where user_id = p_user;
  if not exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.ended_at is null) then
    delete from public.session_claims where user_id = p_user;
    delete from public.account_play_net where user_id = p_user;
    delete from public.hero_play_net where user_id = p_user;
  end if;

  -- (6) THE BOARDS, from their next refresh.
  insert into public.hr_lb_hidden (user_id, slot, reason, note)
    select p_user, null, 'leaving', 'Set to be deleted (1322-account-privacy.sql).'
     where not exists (select 1 from public.hr_lb_hidden h where h.user_id = p_user and h.slot is null);

  return jsonb_build_object('parties', v_parties, 'seats_waiting', v_waits, 'hunts', v_hunts, 'listings', v_listings, 'jobs', v_jobs, 'plans', v_plans);
end $$;

-- ── §7b NOBODY MARCHES A SEAT IN WHOSE ACCOUNT THE DOOR REFUSES (Security 2026-12-17, F1) ─────
-- A waiting seat stays seated until the sweep after its hunt closes (§7), and a partner's Start enters every seat in town through
-- hr_party_seat_ready and hr_hunt_enter_for, neither of which asks the door. Every Start that enters another account's hero comes
-- through here (the party's Start, and through it a call-out, a keyed hall and a Tower or Catacombs climb); every other start of a hero
-- is its own account's press or that account's plan run as its own press (Enter, Carry on, keep going, the itinerary's training), which
-- hr_rpc_gate refuses for an account the door refuses. A seat whose account is not admitted (set to be deleted, banned, or outside a
-- closed game) is AWAY: a Start leaves it in town with its seat kept and goes on with the others (1127), and the partner reads only
-- the words an away seat gets, never why. Definer: the gate's rows (bans, deletions, the allowlist) are not every caller's to read.
create or replace function public.hr_seat_admitted(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_catalog as $$
  select public.hr_admitted(p_user)
$$;

create or replace function public.hr_party_seat_ready(p_party uuid, p_user uuid, p_slot integer, p_hunt text, p_leader uuid, p_joined timestamp with time zone)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $function$
declare v_hours int; v_r jsonb;
begin
  -- PARTY-FINDER (2026-12-07-party-finder.sql): what Start does with one seat. {ok:true,in:true} already in this
  -- party's hunt; {ok:true,in:false} Start enters it; else the refusal Start answers in `not_ready`.
  -- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): a seat that would play beyond its
  -- account's cap is not ready (too_many_playing).
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): a seat whose account the door refuses is away, whoever's Start asks (§7b).
  if exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot
               and h.ended_at is null and h.instance_id = p_party) then
    return jsonb_build_object('ok', true, 'in', true); end if;
  if not public.hr_seat_admitted(p_user) then
    return jsonb_build_object('ok', false, 'error', 'away'); end if;
  -- AWAY: a member whose account has not had the game open lately is not marched in unseen (the leader's own heroes never are).
  if p_user is distinct from p_leader and public.hr_party_away(p_user, p_slot, p_joined) then
    return jsonb_build_object('ok', false, 'error', 'away'); end if;
  select h.hours_limit into v_hours from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot
   order by h.entered_at desc, h.id limit 1;
  v_r := public.hr_hunt_enter_check(p_user, p_slot, p_hunt, public.hr_hunt_saved_bag(p_user, p_slot),
                                    public.hr_hunt_active_set(p_user, p_slot), v_hours, true);
  if v_r is not null then return v_r; end if;
  -- THE PLAY CAP AS START MEETS IT (2027-01-19-play-cap.sql): Start enters the seats in seat order, so a seat not
  -- playing yet counts, beside its account's heroes already playing, its account's seats before it that walk in first.
  if not public.hr_playing(p_user, p_slot) then
    v_r := public.hr_play_refusal(p_user, p_slot, null, p_party);
    if v_r is not null then return v_r; end if;
  end if;
  return jsonb_build_object('ok', true, 'in', false);
end $function$;

-- ── §8 THE TWO VERBS ────────────────────────────────────────────────────────
create or replace function public.hr_account_delete_request(p_confirm text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_verb constant text := 'account_delete';
  v_uid uuid := auth.uid(); v_r jsonb; v_d public.hr_account_deletions%rowtype; v_q jsonb;
  v_h record; v_s public.hunt_sessions%rowtype; v_out int[] := '{}';
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not public.hr_rate_ok(v_uid, 'account', 10, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:account:' || v_uid::text, 0));
  -- ONE REQUEST, HOWEVER MANY PRESSES: the first one's dates stand.
  select * into v_d from public.hr_account_deletions where user_id = v_uid;
  if found then
    return jsonb_build_object('ok', true, 'replayed', true, 'requested_at', v_d.requested_at, 'purge_at', v_d.purge_at);
  end if;
  -- AN OLD RETRY MAY NOT DELETE AN ACCOUNT ITS OWNER HAS SINCE KEPT.
  v_r := public.hr_intent_replay(v_uid, 0, p_idem, c_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', '') = 'true' then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'already_kept')); end if;
    return v_r;
  end if;
  -- A GAME MASTER'S ACCOUNT is a migration's row (tools/gm-allow.mjs) and leaves the same way.
  if public.hr_gm_walled(v_uid) then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'gm_account')); end if;
  if p_confirm is distinct from 'DELETE' then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'bad_confirm')); end if;
  if not public.hr_account_signin_fresh() then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'stale_signin')); end if;
  -- EVERY HERO HOME FIRST (lever horizon, Security 2026-12-17): a hero out hunting with no Leave pressed refuses the request, so it is
  -- never a way out of a hunt. A settle plays its window from the window's start with what it reads then, and the browser holds the next
  -- 32 s of seeds: a request that ended a hunt, passed a party's lead or dropped a seat inside one would move what that window reads.
  -- The player's own Leave (4 to 6 s, S-90) is the way home; a hero whose Leave is already pending may go on. Each hero is locked as
  -- its own Enter locks it (hr_hunt_lock), so a hunt cannot open behind this read; its parties first, as a kick and a party start
  -- lock them (the party, then the hero).
  perform 1 from public.hunt_parties p
    where p.id in (select m.party_id from public.hunt_party_members m where m.user_id = v_uid) order by p.id for update;
  for v_h in select ps.slot from public.player_state ps where ps.user_id = v_uid order by ps.slot loop
    v_s := public.hr_hunt_lock(v_uid, v_h.slot);
    if v_s.id is not null and v_s.leave_at is null then v_out := v_out || v_h.slot; end if;
  end loop;
  if cardinality(v_out) > 0 then
    return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'hunt_open', 'slots', to_jsonb(v_out)));
  end if;
  insert into public.hr_account_deletions (user_id, purge_at) values (v_uid, now() + public.hr_account_grace()) returning * into v_d;
  -- A BANNED ACCOUNT'S EMAIL MARK IS HELD ON THE REQUEST'S ROW, filed by the purge only if the ban still stands then (with the mark
  -- of the email it has then): Cancel removes it with the row, an unban leaves none.
  if exists (select 1 from public.hr_bans b where b.user_id = v_uid) then
    update public.hr_account_deletions set ban_mark = public.hr_ban_mark((select u.email from auth.users u where u.id = v_uid))
     where user_id = v_uid;
  end if;
  v_q := public.hr_account_quiet(v_uid, false);
  insert into public.hr_account_deletion_log (stand_in, event, detail) values (v_d.stand_in, 'requested', v_q);
  v_r := jsonb_build_object('ok', true, 'requested_at', v_d.requested_at, 'purge_at', v_d.purge_at);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, 0, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;

create or replace function public.hr_account_keep(p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_verb constant text := 'account_keep';
  v_uid uuid := auth.uid(); v_r jsonb; v_d public.hr_account_deletions%rowtype;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not public.hr_rate_ok(v_uid, 'account', 10, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:account:' || v_uid::text, 0));
  -- A RETRIED CANCEL MAY NOT CANCEL A LATER REQUEST.
  v_r := public.hr_intent_replay(v_uid, 0, p_idem, c_verb);
  if v_r is not null then return v_r; end if;
  -- ITS TIME HAS PASSED AND THE PURGE HAS BEGUN: rows already sit under the stand-in with their details gone, so the account can
  -- only finish going. (The purge holds this account's lock for each step, so a step and this read never interleave.)
  if exists (select 1 from public.hr_account_deletions d where d.user_id = v_uid and d.purge_started_at is not null) then
    return public.hr_note_rejection(c_verb, 0, jsonb_build_object('ok', false, 'error', 'purge_started'));
  end if;
  delete from public.hr_account_deletions where user_id = v_uid returning * into v_d;
  if not found then
    -- A token outlives the purge by up to an hour: say so, and leave no row for an account that isn't there.
    if not exists (select 1 from auth.users u where u.id = v_uid) then return jsonb_build_object('ok', false, 'error', 'account_gone'); end if;
    return jsonb_build_object('ok', true, 'kept', false);
  end if;
  delete from public.hr_lb_hidden where user_id = v_uid and reason = 'leaving';
  insert into public.hr_account_deletion_log (stand_in, event) values (v_d.stand_in, 'kept');
  v_r := jsonb_build_object('ok', true, 'kept', true);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, 0, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $$;

-- A party line another player wrote, with the leaver among those it was for: they leave its audience, the line stays.
-- name-moderation's body (2026-10-11-name-moderation.sql) plus the purge arm, its re-stamp arm held to the name alone.
do $mig$
begin
  if md5(replace((select prosrc from pg_proc where oid = 'public.hr_chat_immutable()'::regprocedure), chr(13), '')) <> '58d22b1da22e57dd6898ab930efc377b'
     and position('ACCOUNT-PRIVACY (1322-account-privacy.sql)' in (select prosrc from pg_proc where oid = 'public.hr_chat_immutable()'::regprocedure)) = 0 then
    raise exception 'PIN: hr_chat_immutable moved since 2026-10-11-name-moderation.sql: re-derive';
  end if;
end $mig$;
create or replace function public.hr_chat_immutable()
returns trigger language plpgsql set search_path = public as $function$
begin
  -- (2026-10-11) THE ONE ADMITTED UPDATE: the name re-stamp. Every other column
  -- unchanged and the new name equal to the DERIVED one, never a supplied one.
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): 'every other column' is now every column (it named six, so a line's audience could
  -- move under it); hr_name_restamp writes from_name alone.
  if tg_op = 'UPDATE'
     and (to_jsonb(new) - 'from_name') = (to_jsonb(old) - 'from_name')
     and new.from_name = left(coalesce(nullif(btrim(coalesce(
           (select pr.display_name from public.profiles pr where pr.id = new.from_id), '')), ''),
           'Adventurer'), 24) then
    return new;
  end if;
  -- ACCOUNT-PRIVACY (1322-account-privacy.sql): under the purge's own setting, the purged owner leaves a line's audience; nothing else moves.
  if tg_op = 'UPDATE' and coalesce(current_setting('hr.account_purge', true), '') ~ '^[0-9a-f-]{36}:[0-9a-f-]{36}$' then
    if public.hr_account_purge_due(split_part(current_setting('hr.account_purge', true), ':', 1)::uuid,
                                   split_part(current_setting('hr.account_purge', true), ':', 2)::uuid)
     and split_part(current_setting('hr.account_purge', true), ':', 1)::uuid = any (old.audience)
     and new.audience is not distinct from array_remove(old.audience, split_part(current_setting('hr.account_purge', true), ':', 1)::uuid)
     and (to_jsonb(new) - 'audience') = (to_jsonb(old) - 'audience') then
      return new;
    end if;
  end if;
  raise exception 'chat_messages is append-only (attempted %)', tg_op
    using errcode = 'check_violation';
end $function$;

-- ── §9 THE PURGE ────────────────────────────────────────────────────────────
-- Who takes a clan: someone not leaving or banned first, the leader already there, then an officer, then the longest in it.
create or replace function public.hr_account_clan_heir(p_clan uuid)
returns uuid language sql stable set search_path = public, pg_catalog as $$
  select m.user_id from public.clan_members m
   where m.clan_id = p_clan
   order by (exists (select 1 from public.hr_account_deletions d where d.user_id = m.user_id)
             or exists (select 1 from public.hr_bans b where b.user_id = m.user_id)) asc,
            (m.role = 'leader') desc, (m.role = 'officer') desc, m.joined_at asc, m.user_id asc
   limit 1
$$;

-- ONE STEP: 'not_due' | 'busy' | 'more' (a long ledger: the job comes back) | 'purged'. Raises on anything unexpected; the caller's
-- subtransaction rolls the whole step back. No role may call it (§11): this is the one path to auth.users.
-- THE LEDGER FIRST, ALONE: a step that returns 'more' has locked only the leaver's own ledger rows and its own deletion row, and
-- marked that row purge_started (Cancel is refused from then on). Only the final step, with less than a step of ledger left, quiets
-- the account for good and touches rows other players use (parties, hunts, the Market, clans).
create or replace function public.hr_account_purge(p_user uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_batch constant int := 5000;
  v_d public.hr_account_deletions%rowtype; r record; v_me record; v_c record; v_n bigint; v_rows jsonb := '{}'::jsonb;
  v_insts uuid[]; v_note text; v_bad text; v_heir uuid; v_seller uuid; v_sets text; v_email text; v_mark bytea; v_ledger bigint;
  v_h record; v_s public.hunt_sessions%rowtype;
begin
  if not pg_try_advisory_xact_lock(hashtextextended('hr:account:' || p_user::text, 0)) then return jsonb_build_object('status', 'busy'); end if;
  select * into v_d from public.hr_account_deletions where user_id = p_user and purge_at <= now() for update;
  if not found then return jsonb_build_object('status', 'not_due'); end if;
  if exists (select 1 from public.hr_gm_accounts g where g.user_id = p_user) then
    raise exception 'hr_account_purge: a Game Master account is removed by the team, not the job' using errcode = 'HR761'; end if;
  -- FAIL CLOSED: a column nobody judged could hold this account after the purge said it was gone.
  select string_agg(u.tbl || '.' || u.col, ', ') into v_bad from public.hr_account_unmapped() u;
  if v_bad is not null then raise exception 'hr_account_purge: unclassified uuid columns: %', v_bad using errcode = 'HR762'; end if;
  perform set_config('hr.account_purge', p_user::text || ':' || v_d.stand_in::text, true);
  -- (1) THE LEDGER, IN BATCHES, BEFORE ANYTHING ELSE. Nothing writes for a quiet account, so each pass shortens it.
  with batch as (select l.at, l.id from public.player_ledger l where l.user_id = p_user limit c_batch)
  update public.player_ledger l
     set user_id = v_d.stand_in, meta = '{}'::jsonb, intent = split_part(l.intent, ':', 1),
         purse = case when coalesce(l.gold, 0) <> 0 and l.purse is null then 0 else l.purse end,
         gold_kind = case when coalesce(l.gold, 0) <> 0 and l.gold_kind is null then 'other' else l.gold_kind end
    from batch b where l.user_id = p_user and l.at = b.at and l.id = b.id;
  get diagnostics v_ledger = row_count;
  perform set_config('hr.account_purge', '', true);
  -- MOVED ROWS CAN'T BE PUT BACK: from this step on, Cancel is refused. In this step's own transaction, so a step that fails
  -- takes the mark back with the rows.
  if v_ledger > 0 and v_d.purge_started_at is null then
    update public.hr_account_deletions set purge_started_at = now() where user_id = p_user;
  end if;
  if v_ledger >= c_batch then return jsonb_build_object('status', 'more', 'ledger', v_ledger); end if;
  -- (2) THE FINAL STEP: less than a step of ledger is left. Every hunt gets the player's own Leave, then a seat still open ends at its
  -- instance's last settled boundary, unpaid past it and journalled (window_forfeit), one seat at a time, so a partner's seat hunts on
  -- (a Leave pending makes it `left`, which runs no after-hunt plan). Only this job does that, never a player's press. Then the account
  -- goes quiet for good: every party seat goes.
  for v_h in select ps.slot from public.player_state ps where ps.user_id = p_user order by ps.slot loop
    perform public.hr_hunt_leave_pending(p_user, v_h.slot);
  end loop;
  for v_s in select h.* from public.hunt_sessions h where h.user_id = p_user and h.ended_at is null order by h.instance_id, h.slot loop
    perform public.hr_hunt_forfeit_seat(v_s.instance_id, v_s.id, 'account_purge', '{}'::jsonb, v_s.refusals);
  end loop;
  perform public.hr_account_quiet(p_user, true);

  -- CLANS, as clan_leave does: the membership goes, a leader's role passes on, a clan with nobody left goes. Then a clan they founded
  -- passes its founder line to whoever leads it now (or its heir), or goes when it is empty.
  for v_me in select m.* from public.clan_members m where m.user_id = p_user order by m.clan_id loop
    insert into public.clan_ledger (clan_id, user_id, kind, item_id, qty, cp)
      values (v_me.clan_id, p_user, 'member', 'leave', v_me.contributed, v_me.cp);
    delete from public.clan_members where clan_id = v_me.clan_id and user_id = p_user;
    if v_me.role = 'leader' then
      v_heir := public.hr_account_clan_heir(v_me.clan_id);
      if v_heir is not null then
        update public.clan_members set role = 'leader' where clan_id = v_me.clan_id and user_id = v_heir;
        insert into public.clan_ledger (clan_id, user_id, kind, item_id) values (v_me.clan_id, v_heir, 'role', 'leader');
      end if;
    end if;
    if not exists (select 1 from public.clan_members where clan_id = v_me.clan_id) then delete from public.clans where id = v_me.clan_id; end if;
  end loop;
  for v_c in select c.id from public.clans c where c.created_by = p_user order by c.id for update loop
    v_heir := public.hr_account_clan_heir(v_c.id);
    if v_heir is null then delete from public.clans where id = v_c.id;
    else update public.clans set created_by = v_heir where id = v_c.id; end if;
  end loop;

  -- THE BAN STAYS WITH THE EMAIL, before the email goes, only if the ban still stands: the mark of the address it has now, and the
  -- one its request held (the address it had then). HR764 when an address is there but no mark can be made (no salt).
  if exists (select 1 from public.hr_bans b where b.user_id = p_user) then
    select u.email into v_email from auth.users u where u.id = p_user;
    v_mark := public.hr_ban_mark(v_email);
    if v_mark is null and position('@' in coalesce(v_email, '')) > 1 then
      raise exception 'hr_account_purge: a banned account''s mark could not be made (no ban_mark secret)' using errcode = 'HR764'; end if;
    insert into public.hr_ban_marks (mark, banned_at)
      select m, b.banned_at from public.hr_bans b, unnest(array[v_mark, v_d.ban_mark]) m where b.user_id = p_user and m is not null
      on conflict (mark) do nothing;
  end if;

  perform set_config('hr.account_purge', p_user::text || ':' || v_d.stand_in::text, true);
  -- what the final quiet journalled (a hunt it ended, a listing it brought home): a handful of rows
  update public.player_ledger l
     set user_id = v_d.stand_in, meta = '{}'::jsonb, intent = split_part(l.intent, ':', 1),
         purse = case when coalesce(l.gold, 0) <> 0 and l.purse is null then 0 else l.purse end,
         gold_kind = case when coalesce(l.gold, 0) <> 0 and l.gold_kind is null then 'other' else l.gold_kind end
   where l.user_id = p_user;
  get diagnostics v_n = row_count;
  v_n := v_n + v_ledger;
  v_rows := v_rows || jsonb_build_object('player_ledger.user_id', v_n);

  -- THE SIGN-UP LOG: their row names nobody; a raw address left on it becomes its hash (1321's trigger shape).
  update public.beta_signup_log
     set user_id = null, code = null, detail = null, email_domain = null, ip = null, net = coalesce(net, public.hr_signup_net(ip))
   where user_id = p_user;
  get diagnostics v_n = row_count;
  if v_n > 0 then v_rows := v_rows || jsonb_build_object('beta_signup_log.user_id', v_n); end if;

  -- WHAT POINTS AT THEM FROM A ROW THAT STAYS: the stand-in, a cleared pointer, a shorter list (the map's rules).
  for r in select m.* from public.hr_account_data_map m
            where m.purge in ('stand_in', 'clear', 'array_remove') and to_regclass('public.' || quote_ident(m.tbl)) is not null
            order by m.tbl, m.col loop
    v_sets := coalesce((select string_agg(format(', %I = null', a), '') from unnest(r.also) a), '');
    if r.purge = 'stand_in' then
      execute format('update public.%I set %I = $1%s where %I = $2', r.tbl, r.col, v_sets, r.col) using v_d.stand_in, p_user;
    elsif r.purge = 'clear' then
      execute format('update public.%I set %I = null%s where %I = $1', r.tbl, r.col, v_sets, r.col) using p_user;
    else
      execute format('update public.%I set %I = array_remove(%I, $1) where $1 = any (%I)', r.tbl, r.col, r.col, r.col) using p_user;
    end if;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_rows := v_rows || jsonb_build_object(r.tbl || '.' || r.col, v_n); end if;
  end loop;
  perform set_config('hr.account_purge', '', true);

  -- ANOTHER SELLER'S LISTING HELD FOR THEM ends and goes home through the expiry sweep, as an unsold listing does.
  for v_seller in select distinct l.user_id from public.market_listings l where l.reserved_for = p_user order by 1 loop
    update public.market_listings set expires_at = now() where reserved_for = p_user and user_id = v_seller and expires_at > now();
    perform public.hr_market_expire(200, v_seller);
  end loop;

  -- THE LINES THAT ANNOUNCED THEM: a row of theirs that names a chat line (a rare find, a named flame, a bought show).
  for r in select m.tbl, m.col from public.hr_account_data_map m
            where m.export = 'own' and m.purge in ('fk', 'delete')
              and exists (select 1 from pg_attribute a where a.attrelid = to_regclass('public.' || quote_ident(m.tbl)) and a.attname = 'message_id'
                            and a.atttypid = 'uuid'::regtype and not a.attisdropped)
            order by m.tbl loop
    execute format('delete from public.chat_messages c where c.id in (select x.message_id from public.%I x where x.%I = $1 and x.message_id is not null)', r.tbl, r.col)
      using p_user;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_rows := v_rows || jsonb_build_object('chat_messages.via.' || r.tbl, v_n); end if;
  end loop;
  select coalesce(array_agg(distinct s.instance_id), '{}') into v_insts from public.hunt_sessions s where s.user_id = p_user and s.instance_id is not null;

  -- THE ACCOUNT. Its foreign keys take sessions, identities, heroes and everything keyed on a hero (the map's `fk` rows).
  delete from auth.users where id = p_user;
  get diagnostics v_n = row_count;
  if v_n <> 1 then raise exception 'hr_account_purge: the auth user was not there to delete' using errcode = 'HR765'; end if;

  -- EVERYTHING THAT NAMES THEM WITHOUT A FOREIGN KEY (the map's `delete` rows).
  for r in select m.* from public.hr_account_data_map m
            where m.purge = 'delete' and to_regclass('public.' || quote_ident(m.tbl)) is not null order by m.tbl, m.col loop
    execute format('delete from public.%I where %I = $1', r.tbl, r.col) using p_user;
    get diagnostics v_n = row_count;
    if v_n > 0 then v_rows := v_rows || jsonb_build_object(r.tbl || '.' || r.col, v_n); end if;
  end loop;

  -- THEIR HUNTS' WORLDS: gone with their last session; a world a partner still fights in keeps going.
  delete from public.hunt_instances i where i.id = any (v_insts)
     and not exists (select 1 from public.hunt_sessions s where s.instance_id = i.id);
  update public.hunt_instances i set world = null where i.id = any (v_insts) and i.world is not null
     and not exists (select 1 from public.hunt_sessions s where s.instance_id = i.id and s.ended_at is null);

  -- THE AUTH SERVER'S OWN JOURNAL NAMES THEM TOO (where it exists and may be written; it cannot be proved before the apply).
  if to_regclass('auth.audit_log_entries') is not null then
    begin
      execute 'delete from auth.audit_log_entries where payload->>''actor_id'' = $1 or payload->''traits''->>''user_id'' = $1' using p_user::text;
    exception when insufficient_privilege or undefined_column or undefined_function then
      v_note := 'audit_log_kept: ' || sqlstate;
    end;
  end if;

  -- THE PROOF: every column the map judges is read; a row still naming them rolls the whole step back.
  for r in select m.* from public.hr_account_data_map m
            where m.purge <> 'none' and to_regclass('public.' || quote_ident(m.tbl)) is not null order by m.tbl, m.col loop
    if exists (select 1 from pg_attribute a where a.attrelid = ('public.' || quote_ident(r.tbl))::regclass and a.attname = r.col and a.atttypid = 'uuid[]'::regtype) then
      execute format('select count(*) from public.%I where $1 = any (%I)', r.tbl, r.col) into v_n using p_user;
    else
      execute format('select count(*) from public.%I where %I = $1', r.tbl, r.col) into v_n using p_user;
    end if;
    if v_n > 0 then raise exception 'hr_account_purge: %.% still names the account (% rows)', r.tbl, r.col, v_n using errcode = 'HR763'; end if;
  end loop;

  insert into public.hr_account_deletion_log (stand_in, event, detail)
    values (v_d.stand_in, 'purged', jsonb_build_object('rows', v_rows, 'note', v_note));
  return jsonb_build_object('status', 'purged', 'rows', v_rows);
end $$;

-- A STEP THAT FAILED IS RETRIED NEXT RUN AND SAID OUT LOUD ONCE A DAY. Names the stand-in, the stage and the constraint, never the account.
create or replace function public.hr_account_alert(p_stand_in uuid, p_stage text, p_state text, p_table text, p_constraint text)
returns void language plpgsql set search_path = public, pg_catalog as $$
begin
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
  values ('cron', 'account-privacy:' || p_stage || ':' || coalesce(p_stand_in::text, '-') || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD'), 'critical',
          'an account deletion step could not finish: ' || p_stage,
          jsonb_build_object('stand_in', p_stand_in, 'sqlstate', p_state, 'table', p_table, 'constraint', p_constraint))
  on conflict (ref) do nothing;
end $$;

-- THE JOB, IN THREE STATEMENTS: three pg_cron jobs a minute apart, so the queue moves even when the work is killed, and the sweep's
-- locks never wait on a purge.
--   hr-account-purge-arm (*/10)    stamps, and commits by itself: the ONE due account to try next (the longest since its last try
--                                  first, one never tried before any) and the next c_sweep leaving accounts to sweep (the longest
--                                  since their last sweep first). Two small indexed updates.
--   hr-account-purge (1-59/10)     the work, on what the arm stamped last: purges that one account, a step at a time while c_budget
--                                  lasts (a long ledger takes several runs). A failed step rolls back alone and is alerted; a run the statement timeout kills rolls back
--                                  whole. Either way the arm's stamps stand, so the next arm stamps the next account: accounts that
--                                  always fail take one turn each and go to the back, and the rest still purge.
--   hr-account-sweep (2-59/10)     quiets the batch the arm stamped last again (the race in the header), each account alone.
create or replace function public.hr_account_purge_arm()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_sweep constant int := 20;
  v_at timestamptz := clock_timestamp(); v_pick uuid; v_n int;
begin
  update public.hr_account_deletions d set last_try_at = v_at, tries = d.tries + 1
   where d.user_id = (select x.user_id from public.hr_account_deletions x where x.purge_at <= now()
                       order by x.last_try_at asc nulls first, x.purge_at, x.user_id limit 1)
  returning d.stand_in into v_pick;
  update public.hr_account_deletions d set swept_at = v_at
   where d.user_id in (select x.user_id from public.hr_account_deletions x
                        order by x.swept_at asc nulls first, x.requested_at, x.user_id limit c_sweep);
  get diagnostics v_n = row_count;
  return jsonb_build_object('armed', v_pick is not null, 'sweep', v_n);
end $$;

create or replace function public.hr_account_purge_run()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  c_budget constant interval := interval '40 seconds';
  v_start timestamptz := clock_timestamp();
  r record; v jsonb; v_status text; v_state text; v_tbl text; v_con text;
  v_steps int := 0; v_failed int := 0;
begin
  -- THE PURGE: the ONE account the arm stamped last, never another.
  select d.user_id, d.stand_in into r from public.hr_account_deletions d
   where d.purge_at <= now() and d.last_try_at is not null order by d.last_try_at desc, d.user_id limit 1;
  if found then
    loop
      begin
        v := public.hr_account_purge(r.user_id);
        v_status := v->>'status';
      exception when others then
        get stacked diagnostics v_state = returned_sqlstate, v_tbl = table_name, v_con = constraint_name;
        perform public.hr_account_alert(r.stand_in, 'purge', v_state, v_tbl, v_con);
        v_failed := v_failed + 1;
        v_status := 'failed';
      end;
      v_steps := v_steps + 1;
      exit when v_status is distinct from 'more' or clock_timestamp() - v_start > c_budget;
    end loop;
  end if;
  return jsonb_build_object('purged', case when v_status = 'purged' then 1 else 0 end, 'status', v_status,
                            'steps', v_steps, 'failed', v_failed);
end $$;

create or replace function public.hr_account_sweep_run()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  r record; v_state text; v_tbl text; v_con text; v_quiet int := 0; v_failed int := 0;
begin
  -- THE SWEEP: the batch the arm stamped last, each account alone.
  for r in select d.user_id, d.stand_in from public.hr_account_deletions d
            where d.swept_at = (select max(x.swept_at) from public.hr_account_deletions x) order by d.user_id loop
    begin
      if pg_try_advisory_xact_lock(hashtextextended('hr:account:' || r.user_id::text, 0)) then
        perform public.hr_account_quiet(r.user_id, false);
        v_quiet := v_quiet + 1;
      end if;
    exception when others then
      get stacked diagnostics v_state = returned_sqlstate, v_tbl = table_name, v_con = constraint_name;
      perform public.hr_account_alert(r.stand_in, 'sweep', v_state, v_tbl, v_con);
      v_failed := v_failed + 1;
    end;
  end loop;
  return jsonb_build_object('quiet', v_quiet, 'failed', v_failed);
end $$;

-- THE BAN CARRIED: a new account, or an email change, that matches a deleted banned account's mark is banned on arrival.
-- Never blocks a sign-up: a failure is a critical alert, and the hook still refuses nothing it would not have.
create or replace function public.hr_ban_mark_carry()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_mark bytea; v_state text;
begin
  if tg_op = 'UPDATE' and new.email is not distinct from old.email then return null; end if;
  begin
    v_mark := public.hr_ban_mark(new.email);
    if v_mark is not null then
      update public.hr_ban_marks set carried = carried + 1, carried_at = now() where mark = v_mark;
      if found then
        insert into public.hr_bans (user_id, banned_at) values (new.id, now()) on conflict (user_id) do nothing;
        insert into public.hr_lb_hidden (user_id, slot, reason, note)
          select new.id, null, 'banned', 'Ban carried from a deleted account'
           where not exists (select 1 from public.hr_lb_hidden h where h.user_id = new.id and h.slot is null);
      end if;
    end if;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    begin
      perform public.hr_account_alert(null, 'ban_carry', v_state, null, null);
    exception when others then raise warning 'hr_ban_mark_carry: not carried (%)', v_state;
    end;
  end;
  return null;
end $$;
drop trigger if exists hr_ban_mark_carry on auth.users;
create trigger hr_ban_mark_carry after insert or update of email on auth.users
  for each row execute function public.hr_ban_mark_carry();

-- ── §10 THE EXPORT ──────────────────────────────────────────────────────────
-- Every uuid in a row that is another live account becomes "hidden" (a ledger line's meta, a plan's arguments): the player's own id
-- and row ids stay. The other account's columns themselves are already left out by the caller.
create or replace function public.hr_account_export_scrub(p jsonb, p_me uuid)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $$
declare v text := p::text; m text;
begin
  for m in select distinct x[1] from regexp_matches(v, '([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})', 'g') x loop
    if lower(m) <> p_me::text and exists (select 1 from auth.users u where u.id = m::uuid) then
      v := replace(v, m, 'hidden');
    end if;
  end loop;
  return v::jsonb;
end $$;

create or replace function public.hr_account_export()
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  -- THE WORK IS CAPPED SO IT CANNOT OUTRUN THE STATEMENT TIMEOUT: a download that failed would not be counted (it rolls back with the
  -- count), so it must not be able to fail by size. 1,000 rows a table, newest first, and 20,000 in all; the rest is named in `truncated`.
  c_cap constant int := 1000;
  c_total constant int := 20000;
  c_day constant int := 3;
  v_uid uuid := auth.uid(); v_n int; r record; v_strip text[]; v_ord text; v_rows jsonb; v_total bigint; v_u jsonb; v_part jsonb;
  v_tables jsonb := '{}'::jsonb; v_trunc jsonb := '{}'::jsonb; v_withheld jsonb := '[]'::jsonb; v_seen text[] := '{}'; v_left int := c_total; v_take int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_rate_ok(v_uid, 'account', 10, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:account:' || v_uid::text, 0));
  select count(*) into v_n from public.hr_account_export_log where user_id = v_uid and at > now() - interval '1 day';
  if v_n >= c_day then
    return jsonb_build_object('ok', false, 'error', 'export_limit', 'limit', c_day,
      'next_at', (select min(l.at) + interval '1 day' from public.hr_account_export_log l where l.user_id = v_uid and l.at > now() - interval '1 day'));
  end if;
  insert into public.hr_account_export_log (user_id) values (v_uid);
  select to_jsonb(u) into v_u from auth.users u where u.id = v_uid;
  for r in select m.tbl, m.col, m.export, m.redact, m.why from public.hr_account_data_map m
            where m.export in ('own', 'withheld') and to_regclass('public.' || quote_ident(m.tbl)) is not null order by m.tbl, m.col loop
    if r.export = 'withheld' then
      if not (r.tbl = any (v_seen)) then
        v_withheld := v_withheld || jsonb_build_array(jsonb_build_object('table', r.tbl, 'why', r.why));
        v_seen := v_seen || r.tbl;
      end if;
      continue;
    end if;
    execute format('select count(*) from public.%I where %I = $1', r.tbl, r.col) into v_total using v_uid;
    if v_total = 0 then continue; end if;
    v_take := least(c_cap, v_left);
    if v_take <= 0 then v_trunc := v_trunc || jsonb_build_object(r.tbl, v_total); continue; end if;
    -- every account column of the table (the owner's own included: it is always them) and the map's internal fields
    select coalesce(array_agg(o.col::text), '{}') || r.redact into v_strip from public.hr_account_data_map o where o.tbl = r.tbl and o.purge <> 'none';
    select a.attname into v_ord from pg_attribute a
     where a.attrelid = ('public.' || quote_ident(r.tbl))::regclass and a.attnum > 0 and not a.attisdropped
       and a.atttypid = 'timestamptz'::regtype
       and a.attname in ('at', 'created_at', 'found_at', 'bought_at', 'started_at', 'entered_at', 'joined_at', 'updated_at', 'seen_at')
     order by array_position(array['at', 'created_at', 'found_at', 'bought_at', 'started_at', 'entered_at', 'joined_at', 'updated_at', 'seen_at'], a.attname::text)
     limit 1;
    -- a table where they can stand on either side (a sale, a friendship) says which side each row is theirs by
    v_part := case when (select count(*) from public.hr_account_data_map o where o.tbl = r.tbl and o.export = 'own') > 1
                   then jsonb_build_object('your_part', r.col) else '{}'::jsonb end;
    execute format('select coalesce(jsonb_agg(public.hr_account_export_scrub(to_jsonb(x) - $2, $1) || $3), ''[]''::jsonb) from (select * from public.%I where %I = $1 %s limit %s) x',
                   r.tbl, r.col, case when v_ord is null then '' else format('order by %I desc', v_ord) end, v_take)
      into v_rows using v_uid, v_strip, v_part;
    v_left := v_left - least(v_total, v_take)::int;
    v_tables := jsonb_set(v_tables, array[r.tbl], coalesce(v_tables->r.tbl, '[]'::jsonb) || v_rows);
    if v_total > v_take then v_trunc := v_trunc || jsonb_build_object(r.tbl, v_total); end if;
  end loop;
  for r in select distinct u.tbl from public.hr_account_unmapped() u order by 1 loop
    v_withheld := v_withheld || jsonb_build_array(jsonb_build_object('table', r.tbl, 'why', 'Not yet classified. Left out until it is.'));
  end loop;
  return jsonb_build_object('ok', true, 'format', 'hearthrise-account-export-1', 'made_at', now(),
    'account', jsonb_build_object('id', v_uid, 'email', v_u->>'email', 'created_at', v_u->'created_at',
                                  'last_sign_in_at', v_u->'last_sign_in_at', 'email_confirmed_at', v_u->'email_confirmed_at'),
    'tables', v_tables, 'truncated', v_trunc, 'withheld', v_withheld);
end $$;

-- ── §11 GRANTS, THE JOB, THE BASELINE ───────────────────────────────────────
do $mig$
declare f text; r text;
begin
  foreach f in array array['public.hr_account_grace()', 'public.hr_account_signin_fresh()', 'public.hr_ban_mark(text)',
                           'public.hr_account_purge_admits(jsonb,jsonb,text[],text[])', 'public.hr_account_unmapped()',
                           'public.hr_account_quiet(uuid,boolean)', 'public.hr_account_clan_heir(uuid)', 'public.hr_account_purge(uuid)',
                           'public.hr_account_alert(uuid,text,text,text,text)', 'public.hr_account_purge_run()', 'public.hr_account_purge_arm()',
                           'public.hr_account_purge_due(uuid,uuid)', 'public.hr_account_sweep_run()', 'public.hr_seat_admitted(uuid)',
                           'public.hr_beta_signup_log_immutable()',
                           'public.hr_ban_mark_carry()', 'public.hr_account_export_scrub(jsonb,uuid)', 'public.hr_chat_immutable()',
                           'public.hr_crowns_journal_frozen()', 'public.hr_ledger_immutable()', 'public.hr_chest_opens_immutable()',
                           'public.hr_faction_ledger_immutable()', 'public.hr_gm_log_immutable()'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
  end loop;
  foreach f in array array['public.hr_account_delete_request(text,uuid)', 'public.hr_account_keep(uuid)', 'public.hr_account_export()'] loop
    execute format('revoke all on function %s from public', f);
    foreach r in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
    end loop;
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $mig$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_account_delete_request', 'hr_account_keep', 'hr_account_export');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_account_delete_request', 'p_confirm text, p_idem uuid', 'authenticated',
   'added 1322-account-privacy.sql: ask to delete the caller''s own account (auth.uid()); needs a fresh password sign-in in the signed token; the account stops playing at once and is purged in 7 days by the job'),
  ('hr_account_keep', 'p_idem uuid', 'authenticated',
   'added 1322-account-privacy.sql: cancel the caller''s own waiting deletion; one of three calls a leaving account''s pre-request hook lets through'),
  ('hr_account_export', '', 'authenticated',
   'added 1322-account-privacy.sql: the caller''s own data as JSON from hr_account_data_map; other accounts hidden; three a day');

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null then
    raise notice 'account-privacy: pg_cron absent here; hr-account-purge is not scheduled';
  else
    perform public.hr_cron_ensure('hr-account-purge-arm', '*/10 * * * *', 'select public.hr_account_purge_arm()');
    perform public.hr_cron_ensure('hr-account-purge', '1-59/10 * * * *', 'select public.hr_account_purge_run()');
    perform public.hr_cron_ensure('hr-account-sweep', '2-59/10 * * * *', 'select public.hr_account_sweep_run()');
  end if;
end $mig$;

-- ── §12 SELF-CHECK ──────────────────────────────────────────────────────────
-- (a) the shape: grants, RLS, the map complete and each rule possible on its column, the trigger on auth.users, the gates' markers.
-- (b)-(g) a probe, rolled back (HR276): three accounts and a bystander, through request, Cancel, the doors, export, purge, the clan
--   handover, the kept journals, a ban carried to a new account, and the purge refusing an unclassified column.
do $chk$
declare
  c_a constant uuid := '12760000-0000-4000-8000-00000000000a';   -- leaves: founds and leads a clan, two lines of chat, a ledger
  c_b constant uuid := '12760000-0000-4000-8000-00000000000b';   -- stays: a member of A's clan, whispers A, a Game Master line
  c_c constant uuid := '12760000-0000-4000-8000-00000000000c';   -- banned, and leaves
  c_d constant uuid := '12760000-0000-4000-8000-00000000000d';   -- arrives later with C's email, written another way
  c_e constant uuid := '12760000-0000-4000-8000-00000000000e';   -- arrives later with the email C changed to in its seven days
  c_k constant uuid := '12760000-0000-4000-8000-0000000000a1';   -- A's clan, with B in it
  c_k2 constant uuid := '12760000-0000-4000-8000-0000000000a2';  -- A founded it; C leads it now
  c_k3 constant uuid := '12760000-0000-4000-8000-0000000000a3';  -- A founded it; nobody is left in it
  v jsonb; v_t text; v_r record; v_stand uuid; v_n int; v_marks int; v_line uuid; v_role text; v_f text;
  v_amr text := jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint)::text;
begin
  -- (a) THE SHAPE
  foreach v_t in array array['hr_account_data_map', 'hr_account_deletions', 'hr_account_deletion_log', 'hr_account_export_log', 'hr_ban_marks'] loop
    if not (select c.relrowsecurity from pg_class c where c.oid = ('public.' || v_t)::regclass) then raise exception '1322 §12(a): % is not RLS on', v_t; end if;
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_table_privilege(v_role, 'public.' || v_t, 'insert') or has_table_privilege(v_role, 'public.' || v_t, 'update')
         or has_table_privilege(v_role, 'public.' || v_t, 'delete') or has_table_privilege(v_role, 'public.' || v_t, 'truncate')
         or (has_table_privilege(v_role, 'public.' || v_t, 'select') and not (v_role = 'authenticated' and v_t = 'hr_account_deletions')) then
        raise exception '1322 §12(a): % holds a privilege on %', v_role, v_t; end if;
    end loop;
  end loop;
  if has_column_privilege('authenticated', 'public.hr_account_deletions', 'stand_in', 'select')
     or has_column_privilege('authenticated', 'public.hr_account_deletions', 'ban_mark', 'select')
     or not has_column_privilege('authenticated', 'public.hr_account_deletions', 'purge_at', 'select') then
    raise exception '1322 §12(a): a client reads the stand-in, or not its own date'; end if;
  foreach v_f in array array['public.hr_account_delete_request(text,uuid)', 'public.hr_account_keep(uuid)', 'public.hr_account_export()'] loop
    if not has_function_privilege('authenticated', v_f, 'execute') or has_function_privilege('anon', v_f, 'execute') then
      raise exception '1322 §12(a): % is not exactly a signed-in verb', v_f; end if;
  end loop;
  foreach v_f in array array['public.hr_account_purge(uuid)', 'public.hr_account_purge_run()', 'public.hr_account_purge_arm()',
                             'public.hr_account_purge_due(uuid,uuid)', 'public.hr_account_sweep_run()', 'public.hr_account_quiet(uuid,boolean)',
                             'public.hr_ban_mark(text)', 'public.hr_account_unmapped()', 'public.hr_account_export_scrub(jsonb,uuid)',
                             'public.hr_seat_admitted(uuid)', 'public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_f, 'execute') then raise exception '1322 §12(a): % may call %', v_role, v_f; end if;
    end loop;
  end loop;
  select string_agg(u.tbl || '.' || u.col, ', ') into v_t from public.hr_account_unmapped() u;
  if v_t is not null then raise exception '1322 §12(a): uuid columns the map does not classify: %', v_t; end if;
  for v_r in
    select m.*, a.atttypid as typ, a.attnotnull as notnull,
           (select string_agg(k.confdeltype::text, '') from pg_constraint k where k.conrelid = a.attrelid and k.contype = 'f' and a.attnum = any (k.conkey)) as fk
      from public.hr_account_data_map m
      left join pg_attribute a on a.attrelid = to_regclass('public.' || quote_ident(m.tbl)) and a.attname = m.col and not a.attisdropped
  loop
    if v_r.typ is null then raise exception '1322 §12(a): the map names %.%, which is not a column', v_r.tbl, v_r.col; end if;
    if v_r.purge not in ('none', 'array_remove') and v_r.typ = 'uuid[]'::regtype or v_r.purge = 'array_remove' and v_r.typ <> 'uuid[]'::regtype then
      raise exception '1322 §12(a): %.% has a rule its type can''t take', v_r.tbl, v_r.col; end if;
    if v_r.purge = 'clear' and v_r.notnull then raise exception '1322 §12(a): %.% is cleared but NOT NULL', v_r.tbl, v_r.col; end if;
    if v_r.purge = 'stand_in' and v_r.fk is not null then raise exception '1322 §12(a): %.% takes a stand-in through a foreign key', v_r.tbl, v_r.col; end if;
    if v_r.purge = 'fk' and coalesce(v_r.fk, '') !~ '[cn]' then raise exception '1322 §12(a): %.% is ruled fk but no key cascades', v_r.tbl, v_r.col; end if;
  end loop;
  if not exists (select 1 from pg_trigger t where t.tgrelid = 'auth.users'::regclass and t.tgname = 'hr_ban_mark_carry' and t.tgenabled <> 'D') then
    raise exception '1322 §12(a): the ban carry is not on auth.users'; end if;
  foreach v_f in array array['public.hr_access_check()', 'public.hr_admitted(uuid)', 'public.hr_ledger_immutable()', 'public.hr_crowns_journal_frozen()',
                             'public.hr_chest_opens_immutable()', 'public.hr_faction_ledger_immutable()', 'public.hr_gm_log_immutable()', 'public.hr_chat_immutable()',
                             'public.hr_beta_signup_log_immutable()', 'public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)'] loop
    if position('ACCOUNT-PRIVACY (1322-account-privacy.sql)' in (select prosrc from pg_proc where oid = v_f::regprocedure)) = 0 then
      raise exception '1322 §12(a): % is not this file''s body', v_f; end if;
  end loop;
  if to_regprocedure('cron.schedule(text,text,text)') is not null
     and (not exists (select 1 from cron.job where jobname = 'hr-account-purge-arm' and schedule = '*/10 * * * *')
          or not exists (select 1 from cron.job where jobname = 'hr-account-purge' and schedule = '1-59/10 * * * *')
          or not exists (select 1 from cron.job where jobname = 'hr-account-sweep' and schedule = '2-59/10 * * * *')) then
    raise exception '1322 §12(a): the purge jobs are not scheduled'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    insert into auth.users (id, email) values (c_a, 'probe-a@hr1322.test'), (c_b, 'probe-b@hr1322.test'), (c_c, 'Probe.Ban+old@googlemail.com');
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '1322 probe'), (c_b, '1322 probe'), (c_c, '1322 probe') on conflict (user_id) do nothing;
    foreach v_t in array array[c_a::text, c_b::text] loop
      perform set_config('request.jwt.claim.sub', v_t, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_t, 'role', 'authenticated')::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception '1322 §12: hr_create_character(0) refused: %', v; end if;
    end loop;
    insert into public.clans (id, name, created_by) values (c_k, 'Probehold Kay', c_a), (c_k2, 'Probehold Kai', c_a), (c_k3, 'Probehold Kel', c_a);
    insert into public.clan_members (clan_id, user_id, role) values (c_k, c_a, 'leader'), (c_k, c_b, 'member'), (c_k2, c_c, 'leader');
    insert into public.player_ledger (user_id, slot, kind, intent, gold, purse, gold_kind, meta)
      values (c_a, 0, 'admin', 'probe:one', 5, null, 'other', jsonb_build_object('who', c_b)), (c_a, 0, 'admin', 'probe', null, null, null, '{}'),
             (c_b, 0, 'admin', 'probe', null, null, null, '{}');
    insert into public.chat_messages (channel, from_id, from_name, body) values ('global', c_a, 'Probe', 'a line from the leaver');
    insert into public.chat_messages (channel, from_id, from_name, body, audience) values ('party', c_b, 'Probe', 'a line for both', array[c_a, c_b])
      returning id into v_line;
    insert into public.chat_whispers (from_id, from_name, to_id, to_name, body) values (c_b, 'Probe', c_a, 'Probe', 'a whisper to the leaver');
    insert into public.hr_gm_log (actor, verb, target_user, target_slot, reason, outcome, result)
      values (c_b, 'probe', c_a, 0, 'a typed reason', 'ok', jsonb_build_object('hero', 'Probe'));
    insert into public.hr_bans (user_id) values (c_c);

    -- (b) THE REQUEST: a stale sign-in, a wrong word, then the real one; a second press answers the first one's dates
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
    v := public.hr_account_delete_request('DELETE', '12760000-0000-4000-8000-000000000101');
    if v->>'error' is distinct from 'stale_signin' then raise exception '1322 §12(b): a session with no fresh sign-in answered %', v; end if;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated', 'amr', jsonb_build_array(v_amr::jsonb))::text, true);
    v := public.hr_account_delete_request('delete', '12760000-0000-4000-8000-000000000102');
    if v->>'error' is distinct from 'bad_confirm' then raise exception '1322 §12(b): a lower-case word answered %', v; end if;
    v := public.hr_account_delete_request('DELETE', '12760000-0000-4000-8000-000000000103');
    if v->>'ok' is distinct from 'true' or (v->>'purge_at')::timestamptz <> (v->>'requested_at')::timestamptz + interval '7 days' then
      raise exception '1322 §12(b): the request answered %', v; end if;
    if public.hr_admitted(c_a) or not exists (select 1 from public.hr_lb_hidden where user_id = c_a and reason = 'leaving') then
      raise exception '1322 §12(b): a leaving account is still admitted or on the boards'; end if;
    -- §7b: any Start reads its seat away (B's, or its own name as leader), and the banned C's; B's own seat is not
    if public.hr_party_seat_ready(c_k, c_a, 0, 'mill_cellar', c_b, now())->>'error' is distinct from 'away'
       or public.hr_party_seat_ready(c_k, c_a, 0, 'mill_cellar', c_a, now())->>'error' is distinct from 'away'
       or public.hr_party_seat_ready(c_k, c_c, 0, 'mill_cellar', c_b, now())->>'error' is distinct from 'away'
       or public.hr_party_seat_ready(c_k, c_b, 0, 'mill_cellar', c_b, now())->>'error' is not distinct from 'away' then
      raise exception '1322 §12(b): a party Start would march a leaving or banned account''s seat in, or read an admitted one away'; end if;
    perform set_config('request.path', '/rest/v1/rpc/hr_account_keep', true);
    perform public.hr_access_check();
    perform set_config('request.path', '/rest/v1/rpc/hr_market_list', true);
    begin
      perform public.hr_access_check();
      raise exception '1322 §12(b): the hook let a leaving account reach the Market';
    exception when sqlstate 'PGRST' then
      get stacked diagnostics v_t = message_text;
      if v_t::jsonb->>'code' is distinct from 'hr_account_leaving' then raise exception '1322 §12(b): the hook answered %', v_t; end if;
    end;
    v := public.hr_account_delete_request('DELETE', '12760000-0000-4000-8000-000000000104');
    if v->>'replayed' is distinct from 'true' then raise exception '1322 §12(b): a second request answered %', v; end if;

    -- (c) CANCEL, AND AN OLD RETRY CAN'T UNDO IT
    v := public.hr_account_keep('12760000-0000-4000-8000-000000000105');
    if v->>'kept' is distinct from 'true' or not public.hr_admitted(c_a) or exists (select 1 from public.hr_lb_hidden where user_id = c_a) then
      raise exception '1322 §12(c): Cancel answered % and left the account out', v; end if;
    v := public.hr_account_delete_request('DELETE', '12760000-0000-4000-8000-000000000103');
    if v->>'error' is distinct from 'already_kept' or exists (select 1 from public.hr_account_deletions where user_id = c_a) then
      raise exception '1322 §12(c): an old request retried after Cancel answered %', v; end if;
    v := public.hr_account_delete_request('DELETE', '12760000-0000-4000-8000-000000000106');
    if v->>'ok' is distinct from 'true' then raise exception '1322 §12(c): a new request after Cancel answered %', v; end if;
    v := public.hr_account_purge(c_a);
    if v->>'status' is distinct from 'not_due' or not exists (select 1 from auth.users where id = c_a) then
      raise exception '1322 §12(c): an account inside its seven days was purged: %', v; end if;

    -- (d) THE EXPORT: B's own whisper, never A's id; three a day
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_b, 'role', 'authenticated')::text, true);
    v := public.hr_account_export();
    if v->>'ok' is distinct from 'true' or position('a whisper to the leaver' in v::text) = 0 or position(c_a::text in v::text) > 0
       or position('stand_in' in v::text) > 0 or not (v->'withheld' @> '[{"table": "hr_rejections"}]'::jsonb) then
      raise exception '1322 §12(d): the export answered %', left(v::text, 600); end if;
    perform public.hr_account_export();
    perform public.hr_account_export();
    v := public.hr_account_export();
    if v->>'error' is distinct from 'export_limit' then raise exception '1322 §12(d): a fourth export in a day answered %', left(v::text, 200); end if;

    -- (e) THE PURGE: the clan passes to B, the empty one goes, the journals keep the amounts under the stand-in, nothing names A
    select stand_in into v_stand from public.hr_account_deletions where user_id = c_a;
    update public.hr_account_deletions set requested_at = now() - interval '8 days', purge_at = now() - interval '1 second' where user_id = c_a;
    begin
      update public.player_ledger set gold = 6 where user_id = c_a;
      raise exception '1322 §12(e): the ledger took an UPDATE outside a purge';
    exception when check_violation then null;
    end;
    -- THE SETTING ALONE OPENS NOTHING: B is not leaving, so the purge's own shape under a forged setting naming B is refused.
    perform set_config('hr.account_purge', c_b::text || ':' || v_stand::text, true);
    begin
      update public.player_ledger set user_id = v_stand, meta = '{}'::jsonb, intent = split_part(intent, ':', 1) where user_id = c_b;
      if found then raise exception '1322 §12(e): a forged purge setting moved a ledger row of an account that is not leaving'; end if;
    exception when check_violation then null;
    end;
    begin
      update public.hr_gm_log set actor = v_stand, reason = null, result = null where actor = c_b;
      if found then raise exception '1322 §12(e): a forged purge setting moved a Game Master line'; end if;
    exception when check_violation then null;
    end;
    perform set_config('hr.account_purge', '', true);
    v := public.hr_account_purge(c_a);
    if v->>'status' is distinct from 'purged' or exists (select 1 from auth.users where id = c_a) then raise exception '1322 §12(e): the purge answered %', v; end if;
    if (select created_by from public.clans where id = c_k) is distinct from c_b
       or (select role from public.clan_members where clan_id = c_k and user_id = c_b) is distinct from 'leader'
       or (select created_by from public.clans where id = c_k2) is distinct from c_c or exists (select 1 from public.clans where id = c_k3) then
      raise exception '1322 §12(e): the clans were not handed over and closed'; end if;
    if (select count(*) from public.player_ledger where user_id = v_stand and intent = 'probe') <> 2
       or (select sum(gold) from public.player_ledger where user_id = v_stand and intent = 'probe') <> 5
       or exists (select 1 from public.player_ledger where user_id = v_stand and meta <> '{}'::jsonb) then
      raise exception '1322 §12(e): the ledger was not kept under the stand-in'; end if;
    if not exists (select 1 from public.hr_gm_log where actor = c_b and target_user = v_stand and reason is null and result is null) then
      raise exception '1322 §12(e): the Game Master line was not kept, emptied, under the stand-in'; end if;
    if exists (select 1 from public.chat_messages where from_id = c_a)
       or (select audience from public.chat_messages where id = v_line) is distinct from array[c_b] then
      raise exception '1322 §12(e): the chat lines were not cleared of the account'; end if;
    if not exists (select 1 from public.hr_account_deletion_log where stand_in = v_stand and event = 'purged') then
      raise exception '1322 §12(e): the purge left no line'; end if;
    if not exists (select 1 from auth.users where id = c_b) or not exists (select 1 from public.player_state where user_id = c_b) then
      raise exception '1322 §12(e): the bystander lost something'; end if;

    -- (f) A BANNED ACCOUNT MAY LEAVE, AND ITS BAN STAYS WITH ITS EMAIL. An unclassified column stops the purge first.
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_c, 'role', 'authenticated', 'amr', jsonb_build_array(v_amr::jsonb))::text, true);
    perform set_config('request.path', '/rest/v1/rpc/hr_account_export', true);
    perform public.hr_access_check();
    select count(*) into v_marks from public.hr_ban_marks;
    v := public.hr_account_delete_request('DELETE', '12760000-0000-4000-8000-000000000107');
    if v->>'ok' is distinct from 'true' then raise exception '1322 §12(f): a banned account could not ask to leave: %', v; end if;
    if (select count(*) from public.hr_ban_marks) <> v_marks or (select ban_mark from public.hr_account_deletions where user_id = c_c) is null then
      raise exception '1322 §12(f): the request did not hold the banned email''s mark on its own row (and only there)'; end if;
    update auth.users set email = 'probe-ban-new@hr1322.test' where id = c_c;
    update public.hr_account_deletions set requested_at = now() - interval '8 days', purge_at = now() - interval '1 second' where user_id = c_c;
    execute 'create table public.hr_probe_1322 (who uuid)';
    begin
      perform public.hr_account_purge(c_c);
      raise exception '1322 §12(f): the purge ran past an unclassified column';
    exception when sqlstate 'HR762' then null;
    end;
    execute 'drop table public.hr_probe_1322';
    v := public.hr_account_purge(c_c);
    if v->>'status' is distinct from 'purged' or (select count(*) from public.hr_ban_marks) <> v_marks + 2 then
      raise exception '1322 §12(f): the banned purge answered % and did not leave both emails marked', v; end if;
    insert into auth.users (id, email) values (c_d, 'probeban@gmail.com');
    if not exists (select 1 from public.hr_bans where user_id = c_d) or public.hr_admitted(c_d) then
      raise exception '1322 §12(f): the old email came back unbanned'; end if;
    insert into auth.users (id, email) values (c_e, 'Probe-Ban-New@hr1322.test');
    if not exists (select 1 from public.hr_bans where user_id = c_e) then
      raise exception '1322 §12(f): the email changed in the seven days came back unbanned'; end if;

    raise exception using errcode = 'HR276', message = '1322 §12: probe rolled back';
  exception when sqlstate 'HR276' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.path', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b, c_c, c_d, c_e)) or exists (select 1 from public.clans where id in (c_k, c_k2, c_k3))
     or exists (select 1 from public.hr_account_deletions where user_id in (c_a, c_b, c_c, c_d, c_e)) or to_regclass('public.hr_probe_1322') is not null then
    raise exception '1322 §12: LEAKED a probe row'; end if;
end $chk$;
