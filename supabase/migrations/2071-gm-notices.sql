-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2071-gm-notices.sql — ANNOUNCE: ONE PRESS TELLS THE GAME AND DISCORD, A PLANNED SHUTDOWN WITH ITS COUNTDOWN ABOVE ALL.
--
-- STATUS: supabase/migration-notes/2071-gm-notices.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name: after 2060-gm-events.sql (its words' check and its line to System), 2070-gm-lock.sql (the lock) and
--   2027-02-22-alert-relay.sql (the Vault read and the one post).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §7 self-check.
-- Tyler 2026-12-24: "We also need like a "broadcast notice" for example if we plan on taking the server down at X Time it should be broadcasted to
--   the game and discord both."
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- Four calls, each through hr_gm_open / hr_gm_close, so anyone but an unlocked Game Master is refused and every press is journalled:
--   hr_gm_notice_list()                              what is up, the last ten, and whether Discord is set up (verb `notices`)
--   hr_gm_notice_send(kind, words, starts, minutes, game, discord, check, idem)
--                                                    say one; `check` true judges it, answers both texts as they will read and writes nothing
--   hr_gm_notice_move(id, starts, minutes, idem)     another time for a shutdown: the game's countdown and the Discord post both follow
--   hr_gm_notice_end(id, idem)                       a shutdown still to come is canceled; one that began is over (the server is back); a notice comes down
-- Sending and moving ask for a new two-step code (hr_gm_risky_verbs): they speak in the owner's name. Ending never waits for one.
-- A shutdown is WORDS: nothing here stops a hunt, a job or a sign-in.
--
-- ── IN THE GAME ──────────────────────────────────────────────────────────────
-- The envelope's `notices` section (hr_notices_view), the same rows for everyone, so a player who signs in later reads it too. Its times are instants:
-- the page counts down and prints them in the reader's own time. System says it when sent, moved, canceled and over, and at 60, 30, 15, 5 and 1
-- minutes before (hr_gm_notices_tick, each minute); a line is what makes an open page read the section again.
--
-- ── ON DISCORD ───────────────────────────────────────────────────────────────
-- The address is a Vault secret, `hr_announce_discord_webhook`, apart from the private alarm's; no table, answer, log or error holds it, and
-- without it a Discord post is refused in words (`no_webhook`). A post pings nobody (hr_ops.alert_send sends an empty allowed_mentions), and its text
-- may hold no @, no link and no < >. {time} and {length} in it are written by the server, as Discord's own timestamps (each reader's local time).
-- pg_net has no PATCH, so a changed notice is posted anew and, once Discord has taken it, the post before it is deleted: the channel holds one
-- post a notice, and it is the true one. hr_ops.notice_relay sends, reads what Discord answered (net._http_response) and tries again, five times.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Four client calls, a Game Master's alone. In the wrong hands, and with a code: 30 changes a UTC day, three notices up at once, words checked as
-- chat's are, no link and no ping anywhere. Nothing here touches gold, items, XP or a hero.
-- COST: one small indexed read more an envelope, over a table that holds a handful of rows; nothing in a settle.
-- REVERSIBLE: unschedule hr-gm-notices, delete the section's row, drop the functions and the two tables, take the four rows out of the baseline, the
--   wall's list and the risky verbs.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $pre$
begin
  if to_regclass('public.hr_gm_risky_verbs') is null or to_regprocedure('public.hr_gm_open(uuid,text,uuid,integer,text,uuid)') is null then
    raise exception '2071: the Game Master''s lock (2070-gm-lock.sql) is not here'; end if;
  if to_regprocedure('public.hr_gm_event_words(jsonb,integer,integer)') is null or to_regprocedure('public.hr_gm_event_say(text)') is null then
    raise exception '2071: the Events page (2060-gm-events.sql) is not here'; end if;
  if to_regprocedure('hr_ops.alert_secret(text)') is null or to_regprocedure('hr_ops.alert_send(text,text)') is null or to_regclass('public.hr_state_sections') is null then
    raise exception '2071: the alarm relay or the envelope''s sections are not here'; end if;
end $pre$;

-- ── §1 THE TABLES: server-only ───────────────────────────────────────────────
-- No account id: who said what is hr_gm_log's.
create table if not exists public.hr_gm_notices (
  id         bigint      generated always as identity primary key,
  kind       text        not null check (kind in ('notice', 'shutdown')),
  words      jsonb       not null default '{}'::jsonb check (jsonb_typeof(words) = 'object' and length(words::text) <= 1600),
  starts_at  timestamptz not null check (isfinite(starts_at)),
  minutes    int         not null check (minutes between 1 and 1440),
  state      text        not null default 'on' check (state in ('on', 'over', 'canceled')),
  in_game    boolean     not null,
  discord    text        check (length(discord) between 1 and 1500),   -- the text as typed, its {time} and {length} unwritten; null: not on Discord
  told       int         not null default 0,                           -- the last reminder said, in minutes before; 0 none
  made_at    timestamptz not null default clock_timestamp(),
  changed_at timestamptz not null default clock_timestamp(),
  constraint hr_gm_notices_somewhere_ck check (in_game or discord is not null),
  constraint hr_gm_notices_words_ck check (kind = 'shutdown' or not in_game or words ? 'en')
);
create index if not exists hr_gm_notices_changed on public.hr_gm_notices (changed_at desc);
create unique index if not exists hr_gm_notices_one_shutdown on public.hr_gm_notices (kind) where kind = 'shutdown' and state = 'on';
create table if not exists public.hr_gm_notice_posts (
  id         bigint      generated always as identity primary key,
  notice_id  bigint      not null references public.hr_gm_notices (id) on delete cascade,
  content    text        not null check (length(content) <= 1900),
  state      text        not null default 'waiting' check (state in ('waiting', 'up', 'failed', 'removed')),
  message_id text        check (message_id ~ '^[0-9]{1,30}$'),
  request_id bigint,
  attempts   int         not null default 0,
  status     int,
  at         timestamptz not null default clock_timestamp(),
  sent_at    timestamptz
);
create index if not exists hr_gm_notice_posts_notice on public.hr_gm_notice_posts (notice_id, id);
alter table public.hr_gm_notices enable row level security;
alter table public.hr_gm_notice_posts enable row level security;
comment on table public.hr_gm_notices is '2071-gm-notices.sql: what the Game Master announced. A shutdown runs from starts_at for about `minutes`; a notice stands `minutes` from starts_at. Server-only; players read hr_notices_view.';
comment on table public.hr_gm_notice_posts is '2071-gm-notices.sql: each Discord post of a notice and what Discord answered. The newest that is up is the only one left in the channel. Holds no address.';
do $rv$
declare r record; t text;
begin
  foreach t in array array['hr_gm_notices', 'hr_gm_notice_posts'] loop
    execute format('revoke all on public.%I from public', t);
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      execute format('revoke all on public.%I from %I', t, r.rolname);
      execute format('revoke all on sequence public.%I from %I', t || '_id_seq', r.rolname);
    end loop;
    execute format('revoke all on sequence public.%I from public', t || '_id_seq');
  end loop;
end $rv$;
insert into public.hr_gm_risky_verbs (verb, why) values
  ('notice_send', 'speaks to every player and on Discord'), ('notice_move', 'speaks to every player and on Discord')
on conflict (verb) do update set why = excluded.why;

-- ── §2 WHAT PLAYERS READ ─────────────────────────────────────────────────────
-- Up now: a notice until its minutes run out; a shutdown from a week before until six hours past its expected end; and for ten minutes, that one is
-- canceled or over. The same for everyone, so the account and the slot are not read.
-- Applied again after 2073-gm-return.sql or 2380-death-scrolls.sql, which restate it, this file leaves that body where it is.
do $view$
declare v_md5 text;
begin
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.hr_notices_view(uuid,integer)');
  if v_md5 in ('44ebb83afd9c71e91bbaf1b44b39211d', '24f0d4a96a1bc999896d1b5e1d81f112') then return; end if;
  if v_md5 is not null and v_md5 <> '85203c9d90da7329098daa749970ff2f' then
    raise exception 'PIN: hr_notices_view is neither this file''s body nor 2073''s (md5 %): another file moved it', v_md5; end if;
  execute $body$
create or replace function public.hr_notices_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return (select jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'state', n.state, 'words', n.words, 'starts', n.starts_at,
                                      'until', n.starts_at + make_interval(mins => n.minutes), 'changed', n.changed_at) order by n.kind desc, n.id desc)
    from (select * from public.hr_gm_notices x
           where x.in_game and x.changed_at > now() - interval '16 days'
             and case when x.state = 'on' and x.kind = 'notice' then x.starts_at + make_interval(mins => x.minutes) > now()
                      when x.state = 'on' then x.starts_at < now() + interval '7 days' and x.starts_at + make_interval(mins => x.minutes) > now() - interval '6 hours'
                      else x.kind = 'shutdown' and x.changed_at > now() - interval '10 minutes' end
           order by x.id desc limit 4) n);
end $fn$
  $body$;
end $view$;
insert into public.hr_state_sections (key, fn, note) values
  ('notices', 'hr_notices_view', '2071-gm-notices.sql: what the Game Master announced and is still up: a shutdown with its times, a notice with its words (null when none)')
on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §3 THE DISCORD POST ──────────────────────────────────────────────────────
-- A text as Discord will show it. {time}: the reader's own date and time, and how long until then. {length}: "20 minutes", "1 hour 30 minutes".
create or replace function public.hr_gm_notice_post_text(p_text text, p_starts timestamptz, p_minutes int)
returns text language sql immutable set search_path = pg_catalog as $fn$
  select replace(replace(p_text, '{time}', format('<t:%s:f> (<t:%s:R>)', floor(extract(epoch from p_starts))::bigint, floor(extract(epoch from p_starts))::bigint)), '{length}',
    btrim(case when p_minutes >= 60 then (p_minutes / 60)::text || case when p_minutes / 60 = 1 then ' hour ' else ' hours ' end else '' end
       || case when p_minutes % 60 > 0 then (p_minutes % 60)::text || case when p_minutes % 60 = 1 then ' minute' else ' minutes' end else '' end))
$fn$;

-- The announcements' address, or null when it is not set up or is no Discord webhook.
create or replace function hr_ops.notice_url()
returns text language sql stable set search_path = pg_catalog as $fn$
  select u from hr_ops.alert_secret('hr_announce_discord_webhook') u where u ~ '^https://(discord|discordapp)\.com/api/webhooks/[0-9]+/[A-Za-z0-9_-]+$'
$fn$;
create or replace function hr_ops.notice_drop(p_url text, p_message text)
returns bigint language plpgsql volatile set search_path = pg_catalog as $fn$
declare v_id bigint;
begin
  if p_url is null or p_message !~ '^[0-9]{1,30}$' or to_regprocedure('net.http_delete(text,jsonb,jsonb,integer,jsonb)') is null then return null; end if;
  execute 'select net.http_delete($1, ''{}''::jsonb, ''{}''::jsonb, 5000, null)' into v_id using p_url || '/messages/' || p_message;
  return v_id;
exception when others then
  return null;   -- an error's text may quote the address
end $fn$;

-- Send what waits, read what Discord answered, and leave one post a notice in the channel. Each minute, and at once when something is said.
create or replace function hr_ops.notice_relay()
returns int language plpgsql volatile security definer set search_path = pg_catalog, public as $fn$
declare c_attempts constant int := 5; v_url text := hr_ops.notice_url(); p record; v_status int; v_body text; v_found boolean; v_n int := 0;
begin
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:notice-posts', 0));
  for p in select * from public.hr_gm_notice_posts where state = 'waiting' order by id limit 20 loop
    v_found := false; v_status := null; v_body := null;
    if p.request_id is not null and to_regclass('net._http_response') is not null then
      execute 'select true, status_code, content from net._http_response where id = $1' into v_found, v_status, v_body using p.request_id;
      v_found := coalesce(v_found, false);
    end if;
    if v_found and v_status between 200 and 299 then
      update public.hr_gm_notice_posts set state = 'up', status = v_status, message_id = substring(v_body from '"id"\s*:\s*"([0-9]{1,30})"') where id = p.id;
      begin
        update public.hr_gm_notice_posts set message_id = (v_body::jsonb)->>'id' where id = p.id;
      exception when others then null;   -- an answer that is no JSON keeps what the line above read
      end;
    elsif p.request_id is null or v_found or p.sent_at < clock_timestamp() - interval '2 minutes' then
      if v_url is null or p.attempts >= c_attempts or v_status in (401, 403, 404) then
        update public.hr_gm_notice_posts set state = 'failed', status = v_status where id = p.id;
        insert into public.maintenance_alerts (source, ref, severity, message, detail) values ('gm', 'gm-notice-post:' || p.id, 'critical',
          'A Game Master notice did not reach Discord. The game has it.', jsonb_build_object('post', p.id, 'status', v_status)) on conflict (ref) do nothing;
      else
        update public.hr_gm_notice_posts set request_id = hr_ops.alert_send(v_url || '?wait=true', p.content), sent_at = clock_timestamp(), attempts = attempts + 1, status = v_status where id = p.id;
        v_n := v_n + 1;
      end if;
    end if;
  end loop;
  -- the post a newer one replaced, and a notice's that came down
  for p in select o.id, o.message_id from public.hr_gm_notice_posts o join public.hr_gm_notices n on n.id = o.notice_id
            where o.state = 'up' and o.message_id is not null
              and (exists (select 1 from public.hr_gm_notice_posts w where w.notice_id = o.notice_id and w.id > o.id and w.state = 'up') or (n.kind = 'notice' and n.state <> 'on')) loop
    if hr_ops.notice_drop(v_url, p.message_id) is not null then update public.hr_gm_notice_posts set state = 'removed' where id = p.id; v_n := v_n + 1; end if;
  end loop;
  v_url := null;
  return v_n;
end $fn$;

-- ── §4 SYSTEM'S LINES ────────────────────────────────────────────────────────
create or replace function public.hr_gm_notice_when(p_at timestamptz)
returns text language sql stable set search_path = pg_catalog as $fn$ select to_char(p_at at time zone 'UTC', 'FMDay DD FMMonth at HH24:MI "UTC"') $fn$;
-- The reminder a shutdown this far off has had or is due: 60, 30, 15, 5 or 1 minutes before; 0 for none yet.
create or replace function public.hr_gm_notice_mark(p_left interval)
returns int language sql immutable set search_path = pg_catalog as $fn$
  select coalesce((select min(m) from unnest(array[60, 30, 15, 5, 1]) m where p_left <= make_interval(mins => m)), 0)
$fn$;
-- Each new sign-in of a Game Master's account is told once, within the minute, with or without a code. Nothing here fails the minute's work.
create or replace function public.hr_gm_signins_tell(p_at timestamptz)
returns int language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_n int;
begin
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
  select 'gm', 'gm-signin:' || md5(s.id::text), 'critical', 'A new sign-in on a Game Master account. If that was not you, change its password and sign it out everywhere.', jsonb_build_object('actor', s.user_id)
    from auth.sessions s join public.hr_gm_accounts g on g.user_id = s.user_id where s.created_at > p_at - interval '10 minutes' and s.created_at <= p_at
    on conflict (ref) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
exception when others then return 0;
end $fn$;
-- Each authenticator new on a Game Master's account is told once, by its name and when it was added, within the minute it is ready to use. One is heard of
-- when the channel took the line (hr_gm_lock.told), so one set up while there is no channel is told when there is. Nothing here fails the minute's work.
create or replace function public.hr_gm_factors_tell()
returns int language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare r record; v_n int := 0;
begin
  for r in select f.id from auth.mfa_factors f join public.hr_gm_accounts g on g.user_id = f.user_id join public.hr_gm_lock k on k.id
            where f.status::text = 'verified' and not f.id = any (k.told) order by f.created_at, f.id limit 5 loop
    if public.hr_gm_tell('a new authenticator is on the account: ' || public.hr_gm_factor_words(array[r.id])
                      || '. If that was not you, shut the tools off, remove it in the Supabase dashboard, then change the password.') then
      update public.hr_gm_lock set told = told || r.id where id;
      v_n := v_n + 1; end if;
  end loop;
  return v_n;
exception when others then return 0;
end $fn$;
create or replace function public.hr_gm_notices_tick(p_at timestamptz default clock_timestamp())
returns int language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare r record; v_mark int; v_n int := 0;
begin
  for r in select * from public.hr_gm_notices n where n.kind = 'shutdown' and n.state = 'on' and n.in_game and n.starts_at > p_at and n.starts_at <= p_at + interval '60 minutes' for update loop
    v_mark := public.hr_gm_notice_mark(r.starts_at - p_at);
    continue when v_mark = 0 or (r.told > 0 and r.told <= v_mark);
    perform public.hr_gm_event_say('server shutdown: ' || public.hr_gm_notice_when(r.starts_at));
    update public.hr_gm_notices set told = v_mark where id = r.id;
    v_n := v_n + 1;
  end loop;
  -- one nobody ended is over a day past its time, so the next can be planned; what is long done is not kept
  update public.hr_gm_notices set state = 'over', changed_at = clock_timestamp() - interval '1 hour' where state = 'on' and starts_at + make_interval(mins => minutes) < p_at - interval '24 hours';
  delete from public.hr_gm_notices where state <> 'on' and changed_at < p_at - interval '180 days';
  perform hr_ops.notice_relay();
  perform public.hr_gm_signins_tell(p_at);
  perform public.hr_gm_factors_tell();
  return v_n;
end $fn$;

-- ── §5 THE CALLS ─────────────────────────────────────────────────────────────
create or replace function public.hr_gm_notice_row(n public.hr_gm_notices)
returns jsonb language sql stable security definer set search_path = public, pg_catalog as $fn$
  select jsonb_build_object('id', n.id, 'kind', n.kind, 'state', n.state, 'words', n.words, 'starts', n.starts_at, 'minutes', n.minutes,
    'until', n.starts_at + make_interval(mins => n.minutes), 'game', n.in_game, 'discord', n.discord,
    'post', (select p.state from public.hr_gm_notice_posts p where p.notice_id = n.id order by p.id desc limit 1))
$fn$;
create or replace function public.hr_gm_notice_day_full(p_actor uuid)
returns boolean language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare c_day constant int := 30;
begin
  if (select count(*) from public.hr_gm_log l where l.actor = p_actor and l.verb in ('notice_send', 'notice_move') and l.outcome = 'ok' and l.at >= public.hr_utc_day_start(now())) < c_day then return false; end if;
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
  values ('gm', 'gm-day-cap:' || p_actor::text || ':notice:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD'), 'critical',
          format('A Game Master reached the day''s bound of %s announcements: refused until 00:00 UTC. If that was not you, sign the GM account out everywhere and change its password.', c_day),
          jsonb_build_object('actor', p_actor, 'verb', 'notice', 'per_day', c_day))
  on conflict (ref) do nothing;
  return true;
end $fn$;
-- Is there a channel to post notices to. Yes or no, never its address.
create or replace function public.hr_gm_notice_ready()
returns boolean language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  return hr_ops.notice_url() is not null;
end $fn$;
-- Post a text of a notice as it now reads; with no text, take down what is up. Nothing when it was never for Discord.
create or replace function public.hr_gm_notice_post(n public.hr_gm_notices, p_text text)
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  if n.discord is null then return; end if;
  if p_text is not null then insert into public.hr_gm_notice_posts (notice_id, content) values (n.id, public.hr_gm_notice_post_text(p_text, n.starts_at, n.minutes)); end if;
  perform hr_ops.notice_relay();
end $fn$;

create or replace function public.hr_gm_notice_list()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'notices', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then return public.hr_gm_close(v_uid, 'notices', null, null, null, null, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  return public.hr_gm_close(v_uid, 'notices', null, null, null, null, jsonb_build_object('ok', true, 'now', clock_timestamp(), 'discord_ready', public.hr_gm_notice_ready(),
    'up', (select coalesce(jsonb_agg(public.hr_gm_notice_row(n) order by n.id desc), '[]'::jsonb) from public.hr_gm_notices n
            where n.state = 'on' and (n.kind = 'shutdown' or n.starts_at + make_interval(mins => n.minutes) > clock_timestamp())),
    'past', (select coalesce(jsonb_agg(public.hr_gm_notice_row(n) order by n.id desc), '[]'::jsonb) from (select * from public.hr_gm_notices x
              where not (x.state = 'on' and (x.kind = 'shutdown' or x.starts_at + make_interval(mins => x.minutes) > clock_timestamp())) order by x.id desc limit 10) n)));
end $fn$;

create or replace function public.hr_gm_notice_send(p_kind text, p_words jsonb, p_starts timestamptz, p_minutes int, p_game boolean, p_discord text, p_check boolean, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid uuid := auth.uid(); v_check boolean := coalesce(p_check, false); v_verb text := case when v_check then 'notice_check' else 'notice_send' end; v_idem uuid := case when v_check then null else p_idem end;
  v_no jsonb; v_words jsonb; v_text text := nullif(btrim(regexp_replace(coalesce(p_discord, ''), '[\x01-\x09\x0b-\x1f\x7f]', '', 'g'), E' \n'), ''); v_at timestamptz; v_err jsonb; v_row public.hr_gm_notices; v_now timestamptz := clock_timestamp();
begin
  v_no := public.hr_gm_open(v_uid, v_verb, null, null, null, v_idem);
  if v_no is not null then return v_no; end if;
  if not v_check and p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:notices', 0));
  -- a shutdown says itself: a line of the owner's own is an extra
  v_words := case when p_kind = 'shutdown' and coalesce(p_words, '{}'::jsonb) in ('{}'::jsonb, 'null'::jsonb) then '{"words":{}}'::jsonb else public.hr_gm_event_words(p_words, 3, 160) end;
  v_at := case when p_kind = 'notice' then v_now else date_trunc('minute', p_starts) end;
  v_err := case
    when p_kind is null or p_kind not in ('notice', 'shutdown') then '{"error":"bad_notice"}'
    when p_game is not true and v_text is null then '{"error":"notice_nowhere"}'
    when p_minutes is null or p_minutes not between case when p_kind = 'notice' then 5 else 1 end and 1440 then '{"error":"notice_length"}'
    when v_at is null or not isfinite(v_at) or (p_kind = 'shutdown' and v_at < v_now + interval '1 minute') then '{"error":"notice_past"}'
    when v_at > v_now + interval '14 days' then '{"error":"notice_far"}'
    when p_game and v_words ? 'error' then v_words
    when p_game and p_kind = 'notice' and not coalesce(v_words->'words' ? 'en', false) then '{"error":"words_short","lang":"en","min":3}'
    when v_text is not null and not public.hr_gm_notice_ready() then '{"error":"no_webhook"}'
    when length(v_text) > 1500 or length(public.hr_gm_notice_post_text(v_text, v_at, p_minutes)) > 1850 then '{"error":"post_long","max":1500}'
    when v_text ~ '[@<>]' or v_text ~* '(https?:|www\.|discord\.gg)' then '{"error":"post_marks"}'
    when v_text is not null and p_kind = 'shutdown' and position('{time}' in v_text) = 0 then '{"error":"post_no_time"}'
    when v_text is not null and p_kind = 'notice' and v_text ~ '\{(time|length)\}' then '{"error":"post_time"}'
    when p_kind = 'shutdown' and exists (select 1 from public.hr_gm_notices n where n.kind = 'shutdown' and n.state = 'on') then '{"error":"shutdown_up"}'
    when (select count(*) from public.hr_gm_notices n where n.state = 'on' and n.starts_at + make_interval(mins => n.minutes) > v_now) >= 3 then '{"error":"too_many_notices"}'
  end;
  if v_err is null and not v_check and public.hr_gm_notice_day_full(v_uid) then v_err := '{"error":"day_limit"}'; end if;
  if v_err is not null then return public.hr_gm_close(v_uid, v_verb, null, null, null, v_idem, jsonb_build_object('ok', false) || v_err); end if;
  v_words := case when p_game then coalesce(v_words->'words', '{}'::jsonb) else '{}'::jsonb end;
  if v_check then
    return public.hr_gm_close(v_uid, v_verb, null, null, null, null, jsonb_build_object('ok', true, 'kind', p_kind, 'words', v_words, 'starts', v_at, 'minutes', p_minutes,
      'until', v_at + make_interval(mins => p_minutes), 'game', p_game, 'discord', v_text, 'post', public.hr_gm_notice_post_text(v_text, v_at, p_minutes)));
  end if;
  insert into public.hr_gm_notices (kind, words, starts_at, minutes, in_game, discord, told)
  values (p_kind, v_words, v_at, p_minutes, p_game, v_text, case when p_kind = 'shutdown' then public.hr_gm_notice_mark(v_at - v_now) else 0 end) returning * into v_row;
  if p_game then perform public.hr_gm_event_say(case when p_kind = 'shutdown' then 'server shutdown: ' || public.hr_gm_notice_when(v_at) else 'announcement: ' || (v_words->>'en') end); end if;
  perform public.hr_gm_notice_post(v_row, v_text);
  return public.hr_gm_close(v_uid, v_verb, null, null, left(coalesce(v_words->>'en', v_text, 'Server shutdown'), 200), p_idem, jsonb_build_object('ok', true, 'notice', public.hr_gm_notice_row(v_row)));
end $fn$;

create or replace function public.hr_gm_notice_move(p_id bigint, p_starts timestamptz, p_minutes int, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_row public.hr_gm_notices; v_at timestamptz := date_trunc('minute', p_starts); v_err text; v_now timestamptz := clock_timestamp();
begin
  v_no := public.hr_gm_open(v_uid, 'notice_move', null, null, null, p_idem);
  if v_no->>'ok' = 'true' and v_no->'notice'->>'id' is distinct from p_id::text then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:notices', 0));
  select * into v_row from public.hr_gm_notices n where n.id = p_id for update;
  v_err := case when v_row.id is null or v_row.kind <> 'shutdown' or v_row.state <> 'on' then 'no_notice' when v_row.starts_at <= v_now then 'notice_begun'
    when p_minutes is null or p_minutes not between 1 and 1440 then 'notice_length' when v_at is null or not isfinite(v_at) or v_at < v_now + interval '1 minute' then 'notice_past'
    when v_at > v_now + interval '14 days' then 'notice_far' when public.hr_gm_notice_day_full(v_uid) then 'day_limit' end;
  if v_err is not null then return public.hr_gm_close(v_uid, 'notice_move', null, null, null, p_idem, jsonb_build_object('ok', false, 'error', v_err)); end if;
  update public.hr_gm_notices set starts_at = v_at, minutes = p_minutes, told = public.hr_gm_notice_mark(v_at - v_now), changed_at = v_now where id = p_id returning * into v_row;
  if v_row.in_game then perform public.hr_gm_event_say('server shutdown moved: ' || public.hr_gm_notice_when(v_at)); end if;
  perform public.hr_gm_notice_post(v_row, 'New time. ' || v_row.discord);
  return public.hr_gm_close(v_uid, 'notice_move', null, null, 'Server shutdown', p_idem, jsonb_build_object('ok', true, 'notice', public.hr_gm_notice_row(v_row)));
end $fn$;

create or replace function public.hr_gm_notice_end(p_id bigint, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_row public.hr_gm_notices; v_now timestamptz := clock_timestamp();
begin
  v_no := public.hr_gm_open(v_uid, 'notice_end', null, null, null, p_idem);
  if v_no->>'ok' = 'true' and v_no->'notice'->>'id' is distinct from p_id::text then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:gm:notices', 0));
  update public.hr_gm_notices n set state = case when n.kind = 'shutdown' and n.starts_at > v_now then 'canceled' else 'over' end, changed_at = v_now where n.id = p_id and n.state = 'on' returning * into v_row;
  if v_row.id is null then return public.hr_gm_close(v_uid, 'notice_end', null, null, null, p_idem, jsonb_build_object('ok', false, 'error', 'no_notice')); end if;
  if v_row.kind = 'shutdown' then
    if v_row.in_game then perform public.hr_gm_event_say(case v_row.state when 'canceled' then 'server shutdown canceled' else 'server online' end); end if;
    -- the owner's own voice (Tyler 2026-12-24: "stop using AI voice in the discord")
    perform public.hr_gm_notice_post(v_row, case v_row.state when 'canceled' then 'Never mind, I''m not taking the server down after all. Carry on.' else 'Server''s back up. If anything looks weird, yell at me.' end);
  else perform public.hr_gm_notice_post(v_row, null);
  end if;
  return public.hr_gm_close(v_uid, 'notice_end', null, null, 'Server shutdown', p_idem, jsonb_build_object('ok', true, 'notice', public.hr_gm_notice_row(v_row)));
end $fn$;

-- ── §6 GRANTS, THE CLIENT BASELINE, THE WALL AND THE MINUTE ──────────────────
do $grants$
declare r record; f text;
begin
  foreach f in array array['public.hr_notices_view(uuid,integer)', 'public.hr_gm_notice_post_text(text,timestamptz,integer)', 'hr_ops.notice_url()', 'hr_ops.notice_drop(text,text)', 'hr_ops.notice_relay()',
                           'public.hr_gm_notice_when(timestamptz)', 'public.hr_gm_notice_mark(interval)', 'public.hr_gm_notices_tick(timestamptz)', 'public.hr_gm_signins_tell(timestamptz)', 'public.hr_gm_factors_tell()', 'public.hr_gm_notice_ready()', 'public.hr_gm_notice_row(public.hr_gm_notices)',
                           'public.hr_gm_notice_day_full(uuid)', 'public.hr_gm_notice_post(public.hr_gm_notices,text)', 'public.hr_gm_notice_list()',
                           'public.hr_gm_notice_send(text,jsonb,timestamptz,integer,boolean,text,boolean,uuid)', 'public.hr_gm_notice_move(bigint,timestamptz,integer,uuid)', 'public.hr_gm_notice_end(bigint,uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public';
    for r in select rolname from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick') loop
      execute format('revoke execute on function %s from %I', f, r.rolname);
    end loop;
  end loop;
  grant execute on function public.hr_gm_notice_list() to authenticated;
  grant execute on function public.hr_gm_notice_send(text, jsonb, timestamptz, integer, boolean, text, boolean, uuid) to authenticated;
  grant execute on function public.hr_gm_notice_move(bigint, timestamptz, integer, uuid) to authenticated;
  grant execute on function public.hr_gm_notice_end(bigint, uuid) to authenticated;
end $grants$;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_gm_notice_list', 'hr_gm_notice_send', 'hr_gm_notice_move', 'hr_gm_notice_end');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_gm_notice_list', '', 'authenticated', 'added 2071-gm-notices.sql: the Announce page''s list; refuses anyone but an unlocked GM account; journalled'),
  ('hr_gm_notice_send', 'p_kind text, p_words jsonb, p_starts timestamp with time zone, p_minutes integer, p_game boolean, p_discord text, p_check boolean, p_idem uuid', 'authenticated',
   'added 2071-gm-notices.sql: tells every player and Discord; refuses anyone but an unlocked GM account with a new code; no link, no ping; journalled; 30 a day'),
  ('hr_gm_notice_move', 'p_id bigint, p_starts timestamp with time zone, p_minutes integer, p_idem uuid', 'authenticated', 'added 2071-gm-notices.sql: another time for a planned shutdown; refuses anyone but an unlocked GM account with a new code; journalled'),
  ('hr_gm_notice_end', 'p_id bigint, p_idem uuid', 'authenticated', 'added 2071-gm-notices.sql: cancels a shutdown, says the server is back, or takes a notice down; refuses anyone but an unlocked GM account; journalled');
insert into public.hr_gm_wall_allow (rpc, why) values
  ('hr_gm_notice_list', 'the powers'), ('hr_gm_notice_send', 'the powers'), ('hr_gm_notice_move', 'the powers'), ('hr_gm_notice_end', 'the powers')
on conflict (rpc) do update set why = excluded.why;
do $job$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null then
    raise notice 'pg_cron absent: schedule by hand: select cron.schedule(''hr-gm-notices'', ''* * * * *'', ''select public.hr_gm_notices_tick()'')';
  else
    perform public.hr_cron_ensure('hr-gm-notices', '* * * * *', 'select public.hr_gm_notices_tick()');
  end if;
end $job$;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) no request or engine role reaches a table or a helper, and the four calls are `authenticated`'s alone
-- (b) an ordinary account and no account are refused by all four, and nothing is written
-- (c) a Game Master, unlocked: a check writes nothing; sending asks for a new code; a shutdown is up once, moved, canceled; every player reads it
-- (d) no text with a ping or a link reaches Discord; {time} is written as Discord's timestamp
do $chk$
declare
  c_gm constant uuid := '000000c9-0000-4000-a000-000000207101';
  c_p  constant uuid := '000000c9-0000-4000-a000-000000207102';
  c_s  constant uuid := '000000c9-0000-4000-a000-000000207103';
  v_now bigint := floor(extract(epoch from clock_timestamp()))::bigint; v_at timestamptz := date_trunc('minute', clock_timestamp()) + interval '2 hours';
  f text; v_role text; v jsonb; v_n int; v_id bigint;
begin
  foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    continue when not exists (select 1 from pg_roles where rolname = v_role);
    foreach f in array array['hr_gm_notices', 'hr_gm_notice_posts'] loop
      if has_table_privilege(v_role, 'public.' || f, 'select,insert,update,delete,truncate,references,trigger') then raise exception '2071 §7(a): % holds a privilege on %', v_role, f; end if;
    end loop;
    foreach f in array array['public.hr_notices_view(uuid,integer)', 'hr_ops.notice_url()', 'hr_ops.notice_drop(text,text)', 'hr_ops.notice_relay()', 'public.hr_gm_notices_tick(timestamptz)', 'public.hr_gm_signins_tell(timestamptz)', 'public.hr_gm_factors_tell()', 'public.hr_gm_notice_ready()', 'public.hr_gm_notice_post(public.hr_gm_notices,text)', 'public.hr_gm_notice_row(public.hr_gm_notices)'] loop
      if has_function_privilege(v_role, f, 'execute') then raise exception '2071 §7(a): % may call %', v_role, f; end if;
    end loop;
    foreach f in array array['hr_gm_notice_list()', 'hr_gm_notice_send(text,jsonb,timestamptz,integer,boolean,text,boolean,uuid)', 'hr_gm_notice_move(bigint,timestamptz,integer,uuid)', 'hr_gm_notice_end(bigint,uuid)'] loop
      if has_function_privilege(v_role, 'public.' || f, 'execute') <> (v_role = 'authenticated') then raise exception '2071 §7(a): % and % are wrong', v_role, f; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    insert into auth.users (id) values (c_gm), (c_p) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_gm, '2071 §7 probe'), (c_p, '2071 §7 probe') on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '2071 §7 probe') on conflict do nothing;
    update public.hr_gm_notices set state = 'over' where state = 'on';
    insert into auth.sessions (id, user_id, aal, factor_id) values (c_s, c_gm, 'aal2', c_s);
    update public.hr_gm_lock set tools_on = true, factors = array[c_s] where id;
    perform set_config('request.path', '/rpc/hr_gm_notice_send', true);
    -- (b)
    select count(*) into v_n from public.hr_gm_notices;
    foreach f in array array[c_p::text, ''] loop
      perform set_config('request.jwt.claim.sub', f, true), set_config('request.jwt.claims', case when f = '' then '' else json_build_object('sub', f, 'role', 'authenticated')::text end, true);
      if public.hr_gm_notice_list()->>'error' is distinct from 'refused' or public.hr_gm_notice_send('shutdown', null, v_at, 20, true, null, false, gen_random_uuid())->>'error' is distinct from 'refused'
         or public.hr_gm_notice_move(1, v_at, 20, gen_random_uuid())->>'error' is distinct from 'refused' or public.hr_gm_notice_end(1, gen_random_uuid())->>'error' is distinct from 'refused'
         or (select count(*) from public.hr_gm_notices) <> v_n then raise exception '2071 §7(b): an account that is no Game Master got through (%)', f; end if;
    end loop;
    -- (c)
    insert into public.hr_gm_unlocks (user_id, session_id, until_at, spent_at) values (c_gm, c_s, clock_timestamp() + interval '10 minutes', v_now);
    perform set_config('request.jwt.claim.sub', c_gm::text, true), set_config('request.jwt.claims', json_build_object('sub', c_gm, 'role', 'authenticated', 'aal', 'aal2', 'session_id', c_s,
      'amr', json_build_array(json_build_object('method', 'totp', 'timestamp', v_now)))::text, true);
    v := public.hr_gm_notice_send('shutdown', null, v_at, 20, true, null, true, null);
    if v->>'ok' is distinct from 'true' or (select count(*) from public.hr_gm_notices) <> v_n then raise exception '2071 §7(c): a check answered % or wrote', v; end if;
    if public.hr_gm_notice_send('shutdown', null, v_at, 20, true, null, false, gen_random_uuid())->>'error' is distinct from 'gm_code' then raise exception '2071 §7(c): a send took no new code'; end if;
    update public.hr_gm_unlocks set spent_at = 0 where user_id = c_gm;
    v := public.hr_gm_notice_send('shutdown', null, v_at, 20, true, null, false, gen_random_uuid());
    v_id := (v->'notice'->>'id')::bigint;
    if v->>'ok' is distinct from 'true' or v_id is null then raise exception '2071 §7(c): a shutdown was answered %', v; end if;
    if (public.hr_notices_view(c_p, 0)->0->>'starts')::timestamptz is distinct from v_at then raise exception '2071 §7(c): a player reads %', public.hr_notices_view(c_p, 0); end if;
    update public.hr_gm_unlocks set spent_at = 0 where user_id = c_gm;
    if public.hr_gm_notice_send('shutdown', null, v_at, 20, true, null, true, null)->>'error' is distinct from 'shutdown_up' then raise exception '2071 §7(c): two shutdowns at once'; end if;
    v := public.hr_gm_notice_move(v_id, v_at + interval '1 hour', 30, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or (public.hr_notices_view(null, 0)->0->>'starts')::timestamptz is distinct from v_at + interval '1 hour' then raise exception '2071 §7(c): a move was answered %', v; end if;
    v := public.hr_gm_notice_end(v_id, gen_random_uuid());
    if v->'notice'->>'state' is distinct from 'canceled' then raise exception '2071 §7(c): a cancel was answered %', v; end if;
    -- (d)
    if public.hr_gm_notice_post_text('Down {time} for {length}.', to_timestamp(1800000000), 90) <> 'Down <t:1800000000:f> (<t:1800000000:R>) for 1 hour 30 minutes.' then raise exception '2071 §7(d): the post reads %', public.hr_gm_notice_post_text('Down {time} for {length}.', to_timestamp(1800000000), 90); end if;
    if exists (select 1 from public.hr_gm_notice_posts p join public.hr_gm_notices n on n.id = p.notice_id where n.discord is null) then raise exception '2071 §7(d): a notice not for Discord was posted'; end if;
    raise exception using errcode = 'HRM71', message = '2071 §7 complete - rolling back';
  exception when sqlstate 'HRM71' then null;
  end;
  if exists (select 1 from public.hr_gm_accounts where user_id = c_gm) then raise exception '2071 §7: a probe row stayed'; end if;
end $chk$;
