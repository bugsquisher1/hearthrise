-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1326-player-reports.sql — REPORT A PLAYER, AND THE GAME MASTER'S REPORTS LIST.
--
-- STATUS: supabase/migration-notes/1326-player-reports.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE PLAYER'S SIDE: hr_report_player. One press from the player menu or a chat line (whispers too): a reason from a short list, an
-- optional note. The client sends WHICH line (its id) and WHO, never a line's text: the server copies the reported line and a few lines
-- around it from its own chat rows, and only a line the reporter could read (Global, a party line it was in the audience of, its own
-- clan's, a whisper sent TO it), written by the player it names, inside the chat history window. The answer is {ok:true} or a refusal
-- that says nothing about anyone else: self, a Game Master account, no such hero and a line the reporter can't read all answer
-- `no_player`. The reported player is never told. Ten reports an account a UTC day (`day_limit`); the same line or the same press twice
-- files once and answers ok. A Game Master account can't file one (the wall's door refuses it: hr_report_player is not on
-- hr_gm_wall_allow).
-- THE TABLE: hr_player_reports, server-only (RLS on, no policy, no grant). Kept 90 days after a report is closed, 180 days at most
-- (hr-player-reports-prune, daily). Account deletion takes a reporter's and a subject's rows with it (on delete cascade).
-- OTHER PLAYERS' WORDS: the copied context can hold up to six lines by players who are neither side. They are moderation evidence and are
-- kept for the report's own retention even when one of those players deletes the account (a stated exception; no id is stored with them).
-- THE ALERT: one maintenance_alerts row an hour at most ("A player report is waiting in the Game Master window."), no name, no chat
-- text, no count; the relay (2027-02-22-alert-relay.sql) posts it with its own hourly bound.
-- THE GAME MASTER'S SIDE, each through hr_gm_open / hr_gm_close, so every call is journalled in hr_gm_log:
--   hr_gm_reports(p_open)                      the list with its context (verb `reports`, a read like `online`): open ones OLDEST first,
--                                              100 at a time, so a flood never pushes a waiting report out of reach; all, newest first
--   hr_gm_report_close(p_report, p_note, p_idem)  Close with a note (verb `report_close`)
--   hr_gm_rename(p_target, p_slot, p_reason, p_idem)  the forced rename (1325 hr_mod_force_rename) for one hero or the account (verb
--                                              `rename`), bound to 50 a GM a UTC day like ban, mute and stop, and counted in the hour's burst alert; mute and ban stay
--                                              hr_gm_mute / hr_gm_ban, reached from a report in the window.
-- THE CONFLICT RULE: a Game Master never decides a report it is part of. A walled account can't file one or be reported (above), and
-- hr_gm_report_close refuses `own_report` where the GM is the reporter or the subject. A GM's own separate PLAYER account is not
-- linked to its walled one anywhere the server can read, so a report about it is a second person's call (said in the lane's hand-back).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $pre$
begin
  if to_regprocedure('public.hr_gm_open(uuid,text,uuid,integer,text,uuid)') is null
     or to_regprocedure('public.hr_gm_close(uuid,text,uuid,integer,text,uuid,jsonb)') is null
     or to_regprocedure('public.hr_gm_reason(text)') is null or to_regprocedure('public.hr_gm_walled(uuid)') is null then
    raise exception '1326: the Game Master tools (2027-03-13-gm-tools.sql) are not here'; end if;
  if to_regprocedure('public.hr_mod_force_rename(uuid,text,integer)') is null then
    raise exception '1326: run 1325-mod-force-rename-heroes.sql first'; end if;
  if to_regclass('public.chat_messages') is null or to_regclass('public.chat_whispers') is null or to_regclass('public.clan_members') is null
     or to_regclass('public.maintenance_alerts') is null or to_regprocedure('public.hr_chat_history_floor()') is null
     or to_regprocedure('public.hr_utc_day_start(timestamp with time zone)') is null or to_regprocedure('public.hr_social_name(uuid)') is null then
    raise exception '1326: chat, clans, the alert table or a helper is missing'; end if;
end $pre$;

-- ── §1 THE TABLE: server-only ──
create table if not exists public.hr_player_reports (
  id            bigint      generated always as identity primary key,
  at            timestamptz not null default now(),
  reporter      uuid        not null references auth.users (id) on delete cascade,
  reporter_slot int         not null check (reporter_slot between 0 and 5),
  target_user   uuid        not null references auth.users (id) on delete cascade,
  target_slot   int         check (target_slot between 0 and 5),
  reason        text        not null check (reason in ('harassment', 'hate', 'threat', 'name', 'spam', 'cheating', 'other')),
  note          text        check (note is null or length(note) between 1 and 200),
  line_kind     text        check (line_kind in ('chat', 'whisper')),
  line_id       uuid,
  evidence      jsonb       not null default '{}'::jsonb,
  idem          uuid        not null,
  status        text        not null default 'open' check (status in ('open', 'closed')),
  closed_at     timestamptz,
  closed_by     uuid        references auth.users (id) on delete set null,
  close_note    text        check (close_note is null or length(close_note) between 3 and 200),
  constraint hr_player_reports_line check ((line_kind is null) = (line_id is null)),
  constraint hr_player_reports_closed check ((status = 'closed') = (closed_at is not null)),
  constraint hr_player_reports_not_self check (reporter <> target_user)
);
create unique index if not exists hr_player_reports_idem on public.hr_player_reports (reporter, idem);
create unique index if not exists hr_player_reports_once on public.hr_player_reports (reporter, line_id) where line_id is not null;
create index if not exists hr_player_reports_day on public.hr_player_reports (reporter, at desc);
create index if not exists hr_player_reports_queue on public.hr_player_reports (status, at desc);
create index if not exists hr_player_reports_target on public.hr_player_reports (target_user);
comment on table public.hr_player_reports is '1326-player-reports.sql: player reports. Written only by hr_report_player (the line copied from the server''s own chat rows) and hr_gm_report_close; read only by hr_gm_reports. RLS on, no policy, no grant. Kept 90 days after closing, 180 at most (hr-player-reports-prune).';
alter table public.hr_player_reports enable row level security;
do $mig$
declare r text;
begin
  revoke all on public.hr_player_reports from public;
  foreach r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = r) then execute format('revoke all on public.hr_player_reports from %I', r); end if;
  end loop;
end $mig$;

-- ── §2 THE PLAYER'S VERB ──
create or replace function public.hr_report_player(p_slot int, p_target uuid, p_target_slot int, p_reason text,
                                                   p_line_kind text, p_line uuid, p_note text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_per_day constant int := 10;
  c_before  constant int := 4;
  c_after   constant int := 2;
  v_uid   uuid := auth.uid();
  v_note  text := public.hr_chat_clean(p_note);
  v_floor timestamptz;
  v_m     public.chat_messages%rowtype;
  v_w     public.chat_whispers%rowtype;
  v_slot  int := p_target_slot;
  v_ev    jsonb;
  v_n     int;
  c_none  constant jsonb := jsonb_build_object('ok', false, 'error', 'no_player');
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if p_reason is null or p_reason not in ('harassment', 'hate', 'threat', 'name', 'spam', 'cheating', 'other') then
    return jsonb_build_object('ok', false, 'error', 'bad_reason'); end if;
  if length(v_note) > 200 then return jsonb_build_object('ok', false, 'error', 'bad_note'); end if;
  if (p_line is null) <> (p_line_kind is null) or (p_line_kind is not null and p_line_kind not in ('chat', 'whisper')) then
    return jsonb_build_object('ok', false, 'error', 'bad_line'); end if;
  if not public.hr_rate_ok(v_uid, 'report', 6, interval '1 minute') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  perform pg_advisory_xact_lock(hashtextextended('hr:report:' || v_uid::text, 0));
  -- The same press, or a line this account reported already: filed once, the same answer.
  if exists (select 1 from public.hr_player_reports r where r.reporter = v_uid and (r.idem = p_idem or (p_line is not null and r.line_id = p_line))) then
    return jsonb_build_object('ok', true); end if;
  select count(*) into v_n from public.hr_player_reports r where r.reporter = v_uid and r.at >= public.hr_utc_day_start(now());
  if v_n >= c_per_day then return jsonb_build_object('ok', false, 'error', 'day_limit', 'per_day', c_per_day); end if;

  -- WHO: another player's hero. Self, a Game Master account and no such hero answer the same.
  if p_target is null or p_target = v_uid or public.hr_gm_walled(p_target) then return c_none; end if;
  v_floor := public.hr_chat_history_floor();
  if p_line_kind = 'chat' then
    -- A line the reporter could read, written by the player it names: one answer for every other case.
    select m.* into v_m from public.chat_messages m
     where m.id = p_line and m.from_id = p_target and m.created_at >= v_floor
       and (m.channel = 'global'
            or (m.channel like 'party:%' and v_uid = any (m.audience))
            or (m.channel like 'clan:%' and exists (select 1 from public.clan_members cm where cm.user_id = v_uid and 'clan:' || cm.clan_id::text = m.channel)));
    if not found then return c_none; end if;
    v_slot := v_m.from_slot;
    if v_slot not between 0 and 5 then return c_none; end if;
    select jsonb_build_object('kind', 'chat', 'channel', split_part(v_m.channel, ':', 1), 'lines', coalesce(jsonb_agg(x.j order by x.created_at, x.id), '[]'::jsonb))
      into v_ev from (
        select c.created_at, c.id, jsonb_build_object('at', c.created_at, 'name', public.hr_character_name(c.from_id, c.from_slot::int), 'body', c.body,
                                                      'subject', c.from_id = p_target, 'reported', c.id = p_line) as j
          from ((select * from public.chat_messages b where b.channel = v_m.channel and b.created_at >= v_floor and b.from_id is not null
                    and (b.channel not like 'party:%' or v_uid = any (b.audience)) and (b.created_at, b.id) < (v_m.created_at, v_m.id)
                  order by b.created_at desc, b.id desc limit c_before)
                union all (select v_m.*)
                union all (select * from public.chat_messages a where a.channel = v_m.channel and a.from_id is not null
                    and (a.channel not like 'party:%' or v_uid = any (a.audience)) and (a.created_at, a.id) > (v_m.created_at, v_m.id)
                  order by a.created_at, a.id limit c_after)) c) x;
  elsif p_line_kind = 'whisper' then
    -- A whisper the player it names sent TO the reporter.
    select w.* into v_w from public.chat_whispers w where w.id = p_line and w.from_id = p_target and w.to_id = v_uid and w.created_at >= v_floor;
    if not found then return c_none; end if;
    v_slot := v_w.from_slot;
    if v_slot not between 0 and 5 then return c_none; end if;
    select jsonb_build_object('kind', 'whisper', 'lines', coalesce(jsonb_agg(x.j order by x.created_at, x.id), '[]'::jsonb))
      into v_ev from (
        select c.created_at, c.id, jsonb_build_object('at', c.created_at, 'name', public.hr_character_name(c.from_id, c.from_slot::int), 'body', c.body,
                                                      'subject', c.from_id = p_target, 'reported', c.id = p_line) as j
          from ((select * from public.chat_whispers b where b.created_at >= v_floor
                    and ((b.from_id = v_uid and b.to_id = p_target) or (b.from_id = p_target and b.to_id = v_uid))
                    and (b.created_at, b.id) < (v_w.created_at, v_w.id)
                  order by b.created_at desc, b.id desc limit c_before)
                union all (select v_w.*)
                union all (select * from public.chat_whispers a
                    where ((a.from_id = v_uid and a.to_id = p_target) or (a.from_id = p_target and a.to_id = v_uid))
                      and (a.created_at, a.id) > (v_w.created_at, v_w.id)
                  order by a.created_at, a.id limit c_after)) c) x;
  else
    -- No line (the player menu on a name in town, a list or a party): the hero as other players see it now.
    if v_slot is not null and (v_slot < 0 or v_slot > 5) then return c_none; end if;
    if not exists (select 1 from public.player_state ps where ps.user_id = p_target and (v_slot is null or ps.slot = v_slot)) then return c_none; end if;
    v_ev := jsonb_build_object('kind', 'player');
  end if;
  v_ev := v_ev || jsonb_build_object('name', case when v_slot is null then public.hr_social_name(p_target) else public.hr_character_name(p_target, v_slot) end);

  insert into public.hr_player_reports (reporter, reporter_slot, target_user, target_slot, reason, note, line_kind, line_id, evidence, idem)
  values (v_uid, p_slot, p_target, v_slot, p_reason, nullif(v_note, ''), p_line_kind, p_line, v_ev, p_idem);
  -- A person hears of it: one row an hour at most, no name, no chat text.
  insert into public.maintenance_alerts (source, ref, severity, message, detail)
  values ('report', 'player-report:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
          'A player report is waiting in the Game Master window.', '{}'::jsonb)
  on conflict (ref) do nothing;
  return jsonb_build_object('ok', true);
end $fn$;

-- ── §3 THE GAME MASTER'S VERBS ──
create or replace function public.hr_gm_reports(p_open boolean default true)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_rows jsonb; v_open int;
begin
  v_no := public.hr_gm_open(v_uid, 'reports', null, null, null, null);
  if v_no is not null then return v_no; end if;
  if not public.hr_rate_ok(v_uid, 'gm:read', 120, interval '1 minute') then
    return public.hr_gm_close(v_uid, 'reports', null, null, null, null, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  select count(*) into v_open from public.hr_player_reports r where r.status = 'open';
  -- Open reports oldest first (Security F1): the newest can't hide one that waits. With the closed ones too, newest first.
  select coalesce(jsonb_agg(x.j order by case when p_open then x.id end, x.id desc), '[]'::jsonb) into v_rows from (
    select r.at, r.id, jsonb_build_object(
             'id', r.id, 'at', r.at, 'reason', r.reason, 'note', r.note, 'kind', coalesce(r.line_kind, 'player'),
             'target', r.target_user, 'slot', r.target_slot,
             'name', case when r.target_slot is null then public.hr_social_name(r.target_user) else public.hr_character_name(r.target_user, r.target_slot) end,
             'was', r.evidence->>'name', 'by', public.hr_character_name(r.reporter, r.reporter_slot),
             'lines', coalesce(r.evidence->'lines', '[]'::jsonb), 'channel', r.evidence->>'channel',
             'status', r.status, 'closed_at', r.closed_at, 'close_note', r.close_note,
             'own', r.reporter = v_uid or r.target_user = v_uid) as j
      from public.hr_player_reports r
     where p_open is not true or r.status = 'open'
     order by case when p_open then r.id end, r.id desc limit 100) x;
  return public.hr_gm_close(v_uid, 'reports', null, null, null, null, jsonb_build_object('ok', true, 'open', v_open, 'reports', v_rows));
end $fn$;

create or replace function public.hr_gm_report_close(p_report bigint, p_note text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_uid uuid := auth.uid(); v_no jsonb; v_note text := public.hr_gm_reason(p_note); v_r public.hr_player_reports%rowtype;
begin
  select * into v_r from public.hr_player_reports r where r.id = p_report;
  v_no := public.hr_gm_open(v_uid, 'report_close', v_r.target_user, v_r.target_slot, p_note, p_idem);
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then
    return public.hr_gm_close(v_uid, 'report_close', v_r.target_user, v_r.target_slot, v_note, p_idem, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  if v_note is null then
    return public.hr_gm_close(v_uid, 'report_close', v_r.target_user, v_r.target_slot, null, p_idem, jsonb_build_object('ok', false, 'error', 'needs_reason')); end if;
  select * into v_r from public.hr_player_reports r where r.id = p_report for update;
  if not found then
    return public.hr_gm_close(v_uid, 'report_close', null, null, v_note, p_idem, jsonb_build_object('ok', false, 'error', 'no_report')); end if;
  -- A Game Master never decides a report it is part of.
  if v_r.reporter = v_uid or v_r.target_user = v_uid then
    return public.hr_gm_close(v_uid, 'report_close', v_r.target_user, v_r.target_slot, v_note, p_idem, jsonb_build_object('ok', false, 'error', 'own_report')); end if;
  if v_r.status = 'closed' then
    return public.hr_gm_close(v_uid, 'report_close', v_r.target_user, v_r.target_slot, v_note, p_idem, jsonb_build_object('ok', false, 'error', 'report_closed')); end if;
  update public.hr_player_reports set status = 'closed', closed_at = now(), closed_by = v_uid, close_note = v_note where id = v_r.id;
  return public.hr_gm_close(v_uid, 'report_close', v_r.target_user, v_r.target_slot, v_note, p_idem, jsonb_build_object('ok', true, 'id', v_r.id));
end $fn$;

create or replace function public.hr_gm_rename(p_target uuid, p_slot int, p_reason text, p_idem uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  c_rename_day constant int := 50;
  c_burst      constant int := 20;
  v_uid uuid := auth.uid(); v_no jsonb; v_reason text := public.hr_gm_reason(p_reason); v_n int; v jsonb;
begin
  v_no := public.hr_gm_open(v_uid, 'rename', p_target, p_slot, p_reason, p_idem);
  if v_no is not null then return v_no; end if;
  if p_idem is null then return jsonb_build_object('ok', false, 'error', 'bad_idem'); end if;
  if not public.hr_rate_ok(v_uid, 'gm:act', 60, interval '1 minute') then
    return public.hr_gm_close(v_uid, 'rename', p_target, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'rate_limited')); end if;
  if v_reason is null then return public.hr_gm_close(v_uid, 'rename', p_target, p_slot, null, p_idem, jsonb_build_object('ok', false, 'error', 'needs_reason')); end if;
  if p_slot is not null and (p_slot < 0 or p_slot > 5) then
    return public.hr_gm_close(v_uid, 'rename', p_target, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_target is null or not exists (select 1 from auth.users u where u.id = p_target) then
    return public.hr_gm_close(v_uid, 'rename', p_target, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  if public.hr_gm_walled(p_target) then
    return public.hr_gm_close(v_uid, 'rename', p_target, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'target_is_gm')); end if;
  -- THE DAY'S BOUND, as hr_gm_open holds ban, mute and stop: counted from the append-only log under the lock hr_gm_open took.
  select count(*) into v_n from public.hr_gm_log l
   where l.actor = v_uid and l.verb = 'rename' and l.outcome = 'ok' and l.at >= public.hr_utc_day_start(now());
  if v_n >= c_rename_day then
    insert into public.maintenance_alerts (source, ref, severity, message, detail)
    values ('gm', 'gm-day-cap:' || v_uid::text || ':rename:' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD'), 'critical',
            format('A Game Master reached the day''s bound of %s rename answers: refused until 00:00 UTC. If that was not you, sign the GM account out everywhere and change its password.', c_rename_day),
            jsonb_build_object('actor', v_uid, 'verb', 'rename', 'per_day', c_rename_day))
    on conflict (ref) do nothing;
    return public.hr_gm_close(v_uid, 'rename', p_target, p_slot, v_reason, p_idem, jsonb_build_object('ok', false, 'error', 'day_limit', 'per_day', c_rename_day));
  end if;
  -- THE HOUR'S BURST, as hr_gm_open pages for the other verbs (the same alert row, one a GM an hour): paged, never refused.
  select count(*) into v_n from public.hr_gm_log l
   where l.actor = v_uid and l.verb in ('ban', 'mute', 'stop', 'unban', 'unmute', 'rename') and l.outcome = 'ok' and l.at > now() - interval '1 hour';
  if v_n >= c_burst then
    insert into public.maintenance_alerts (source, ref, severity, message, detail)
    values ('gm', 'gm-burst:' || v_uid::text || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24'), 'critical',
            format('A Game Master account acted on players %s times in an hour (renames counted). If that was not you, sign the GM account out everywhere and change its password.', v_n + 1),
            jsonb_build_object('actor', v_uid, 'verb', 'rename', 'hour_acts', v_n + 1))
    on conflict (ref) do nothing;
  end if;
  v := public.hr_mod_force_rename(p_target, v_reason, p_slot);
  return public.hr_gm_close(v_uid, 'rename', p_target, p_slot, v_reason, p_idem,
    case when coalesce(v->>'ok', '') = 'true'
         then jsonb_build_object('ok', true, 'already', coalesce(v->'already', 'false'::jsonb), 'slots', coalesce(v->'slots', '[]'::jsonb))
         else jsonb_build_object('ok', false, 'error', case when v->>'error' in ('no_profile', 'no_user') then 'no_player' else coalesce(v->>'error', 'refused') end) end);
end $fn$;

-- ── §4 RETENTION ──
create or replace function public.hr_player_reports_prune()
returns integer language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_n int;
begin
  delete from public.hr_player_reports r
   where (r.status = 'closed' and r.closed_at < now() - interval '90 days') or r.at < now() - interval '180 days';
  get diagnostics v_n = row_count;
  return v_n;
end $fn$;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice '1326 §4: pg_cron absent here; hr-player-reports-prune is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-player-reports-prune', '55 4 * * *', 'select public.hr_player_reports_prune()');
end $mig$;

-- ── §5 GRANTS, THE CLIENT BASELINE AND THE WALL ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)', 'public.hr_gm_reports(boolean)',
                               'public.hr_gm_report_close(bigint,text,uuid)', 'public.hr_gm_rename(uuid,integer,text,uuid)',
                               'public.hr_player_reports_prune()'] loop
    execute format('revoke all on function %s from public', v_sig);
    foreach v_role in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  grant execute on function public.hr_report_player(integer, uuid, integer, text, text, uuid, text, uuid) to authenticated;
  grant execute on function public.hr_gm_reports(boolean) to authenticated;
  grant execute on function public.hr_gm_report_close(bigint, text, uuid) to authenticated;
  grant execute on function public.hr_gm_rename(uuid, integer, text, uuid) to authenticated;
end $grants$;
comment on function public.hr_report_player(integer, uuid, integer, text, text, uuid, text, uuid) is '1326-player-reports.sql: report another player''s hero or line. The server copies the line and its context from its own rows; the answer is {ok:true} or a refusal naming nobody. Ten an account a UTC day.';
comment on function public.hr_gm_rename(uuid, integer, text, uuid) is '1326-player-reports.sql: the forced rename (hr_mod_force_rename) as a Game Master verb, journalled, 50 a GM a UTC day.';

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_report_player', 'hr_gm_reports', 'hr_gm_report_close', 'hr_gm_rename');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_report_player', 'p_slot integer, p_target uuid, p_target_slot integer, p_reason text, p_line_kind text, p_line uuid, p_note text, p_idem uuid', 'authenticated',
   'added 1326-player-reports.sql: reports another player; the line is copied server-side from rows the reporter could read; answers ok or a refusal naming nobody; 10 a day'),
  ('hr_gm_reports', 'p_open boolean', 'authenticated', 'added 1326-player-reports.sql: the reports list; refuses anyone but a walled GM account; journalled'),
  ('hr_gm_report_close', 'p_report bigint, p_note text, p_idem uuid', 'authenticated', 'added 1326-player-reports.sql: closes a report with a note; refuses anyone but a walled GM account and a report it is part of; journalled'),
  ('hr_gm_rename', 'p_target uuid, p_slot integer, p_reason text, p_idem uuid', 'authenticated', 'added 1326-player-reports.sql: the forced rename of one hero or an account; refuses anyone but a walled GM account; journalled; 50 a day');

insert into public.hr_gm_wall_allow (rpc, why) values
  ('hr_gm_reports', 'the powers'), ('hr_gm_report_close', 'the powers'), ('hr_gm_rename', 'the powers')
on conflict (rpc) do update set why = excluded.why;
delete from public.hr_gm_wall_allow where rpc = 'hr_report_player';

-- An account deletion's map of every uuid column (lane/privacy-deletion, 1322-account-privacy.sql: "a new table with a uuid column adds
-- its rows here in its own migration"), when that map is on this chain. Both sides of a report go with their accounts by the foreign key;
-- a report holds another player's words, so it is never exported. On a chain without the map this changes nothing.
do $map$
begin
  if to_regclass('public.hr_account_data_map') is null then return; end if;
  execute $q$
    insert into public.hr_account_data_map (tbl, col, purge, export, also, redact, why) values
      ('hr_player_reports', 'reporter', 'fk', 'withheld', '{}', '{}', 'Reports they filed. Go with the account by its foreign key. Moderation records holding another player''s words, never exported.'),
      ('hr_player_reports', 'target_user', 'fk', 'withheld', '{}', '{}', 'Reports about them. Go with the account by its foreign key. Moderation records, never exported.'),
      ('hr_player_reports', 'closed_by', 'fk', 'no', '{}', '{}', 'The Game Master who closed a report. The foreign key clears it.'),
      ('hr_player_reports', 'line_id', 'none', 'no', '{}', '{}', 'A chat line or whisper id. Names no account.'),
      ('hr_player_reports', 'idem', 'none', 'no', '{}', '{}', 'A row id. Names no account.')
    on conflict (tbl, col) do nothing
  $q$;
end $map$;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──
-- (a) the shape: the table has no grant and RLS on; the player's verb and the GM's three signed-in only and in the baseline; the prune
--     owner-only; the GM's on the wall's list, the player's not
-- (b) A reports B's Global line: {ok:true} and nothing more; the row holds the line's text as the SERVER stored it and a line of context;
--     one alert row naming nobody
-- (c) the same line again: ok, still one row. B's whisper to A: filed, the context is the two accounts' whispers
-- (d) one answer for everything else: self, a party line A was not in the audience of, a line B did not write, a Game Master account
-- (e) the day's cap
-- (f) the Game Master: the list carries the report and its line; a player is refused the list; the GM's door refuses hr_report_player;
--     Close needs a note, then closes, journalled; a second Close is report_closed; a report the GM is part of is own_report; the
--     forced rename through hr_gm_rename reaches the name others read, journalled, idempotent by key
-- (g) the prune keeps an open report and takes a long-closed one
-- (h) zero leak, grant hygiene
do $chk$
declare
  c_a   constant uuid := '000000c0-0000-4000-a000-0000d1276001';
  c_b   constant uuid := '000000c0-0000-4000-a000-0000d1276002';
  c_c   constant uuid := '000000c0-0000-4000-a000-0000d1276003';
  c_gm  constant uuid := '000000c0-0000-4000-a000-0000d1276009';
  c_dye constant jsonb := '{"head":2,"body":3,"legs":0,"feet":1}'::jsonb;
  v jsonb; v_role text; v_i int; v_na text; v_nb text; v_nc text; v_nx text; v_ok boolean;
  v_l1 uuid := gen_random_uuid(); v_l0 uuid := gen_random_uuid(); v_lp uuid := gen_random_uuid(); v_lc uuid := gen_random_uuid();
  v_w1 uuid := gen_random_uuid(); v_rid bigint; v_old bigint;
begin
  -- (a)
  if has_table_privilege('authenticated', 'public.hr_player_reports', 'select') or has_table_privilege('anon', 'public.hr_player_reports', 'select')
     or has_table_privilege('authenticated', 'public.hr_player_reports', 'insert')
     or not (select c.relrowsecurity from pg_class c where c.oid = 'public.hr_player_reports'::regclass) then
    raise exception 'VERIFY(a): the reports table is reachable by a client'; end if;
  foreach v_role in array array['public.hr_report_player(integer,uuid,integer,text,text,uuid,text,uuid)', 'public.hr_gm_reports(boolean)',
                                'public.hr_gm_report_close(bigint,text,uuid)', 'public.hr_gm_rename(uuid,integer,text,uuid)'] loop
    if has_function_privilege('anon', v_role, 'execute') or not has_function_privilege('authenticated', v_role, 'execute') then
      raise exception 'VERIFY(a): % is not the signed-in door', v_role; end if;
  end loop;
  if has_function_privilege('authenticated', 'public.hr_player_reports_prune()', 'execute') then raise exception 'VERIFY(a): the prune is a client''s'; end if;
  if (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated'
        and proname in ('hr_report_player', 'hr_gm_reports', 'hr_gm_report_close', 'hr_gm_rename')) <> 4 then
    raise exception 'VERIFY(a): a verb is missing from the client baseline'; end if;
  if (select count(*) from public.hr_gm_wall_allow where rpc in ('hr_gm_reports', 'hr_gm_report_close', 'hr_gm_rename')) <> 3
     or exists (select 1 from public.hr_gm_wall_allow where rpc = 'hr_report_player') then
    raise exception 'VERIFY(a): the wall''s list is wrong for the report verbs'; end if;
  -- Probe names the rules accept and nobody holds.
  for v_i in 1..4 loop
    loop
      v_nx := 'Rp' || translate(substr(md5(gen_random_uuid()::text), 1, 8), '0123456789', 'ghijklmnop');
      exit when coalesce(public.hr_validate_display_name(v_nx)->>'ok', '') = 'true'
        and v_nx is distinct from v_na and v_nx is distinct from v_nb and v_nx is distinct from v_nc
        and not public.hr_name_held_by_other('00000000-0000-0000-0000-000000000000'::uuid, -1, public.hr_canon_display_name(v_nx));
    end loop;
    if v_i = 1 then v_na := v_nx; elsif v_i = 2 then v_nb := v_nx; elsif v_i = 3 then v_nc := v_nx; end if;
  end loop;
  begin
    insert into auth.users (id) values (c_a), (c_b), (c_c), (c_gm) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_a), (c_b), (c_c) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '1326 §6 probe'), (c_b, '1326 §6 probe'), (c_c, '1326 §6 probe'), (c_gm, '1326 §6 probe')
      on conflict (user_id) do nothing;
    insert into public.hr_gm_accounts (user_id, note) values (c_gm, '1326 §6 probe');
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_create_hero(0, v_na, c_dye, gen_random_uuid(), 'club');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): A''s hero answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    v := public.hr_create_hero(0, v_nb, c_dye, gen_random_uuid(), 'club');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(b): B''s hero answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    v := public.hr_create_hero(0, v_nc, c_dye, gen_random_uuid(), 'club');
    perform set_config('request.jwt.claim.sub', '', true);
    insert into public.chat_messages (id, channel, from_id, from_slot, from_name, body, created_at) values
      (v_l0, 'global', c_c, 0, v_nc, 'probe context before', now()),
      (v_l1, 'global', c_b, 0, v_nb, 'probe the reported line', now() + interval '1 second'),
      (v_lc, 'global', c_c, 0, v_nc, 'probe a line C wrote', now() + interval '2 seconds');
    insert into public.chat_messages (id, channel, from_id, from_slot, from_name, body, audience) values
      (v_lp, 'party:' || gen_random_uuid()::text, c_b, 0, v_nb, 'probe a party line', array[c_b, c_c]);
    insert into public.chat_whispers (id, from_id, from_slot, from_name, to_id, to_name, body) values (v_w1, c_b, 0, v_nb, c_a, v_na, 'probe a whisper');

    -- (b) A REPORTS B'S LINE
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.path', '/rpc/hr_report_player', true);
    v := public.hr_report_player(0, c_b, null, 'harassment', 'chat', v_l1, '  probe   note ', gen_random_uuid());
    if v is distinct from '{"ok": true}'::jsonb then raise exception 'VERIFY(b): the report answered %', v; end if;
    select r.id into v_rid from public.hr_player_reports r where r.reporter = c_a and r.line_id = v_l1;
    if v_rid is null or not exists (select 1 from public.hr_player_reports r where r.id = v_rid and r.target_user = c_b and r.target_slot = 0
          and r.note = 'probe note' and r.status = 'open' and r.evidence->>'name' = v_nb and r.evidence->>'channel' = 'global'
          and r.evidence->'lines' @> jsonb_build_array(jsonb_build_object('body', 'probe the reported line', 'reported', true, 'subject', true))
          and r.evidence->'lines' @> jsonb_build_array(jsonb_build_object('body', 'probe context before', 'subject', false))) then
      raise exception 'VERIFY(b): the row does not hold the server''s line and context: %', (select r.evidence from public.hr_player_reports r where r.id = v_rid); end if;
    if not exists (select 1 from public.maintenance_alerts a where a.ref like 'player-report:%' and a.severity = 'critical')
       or exists (select 1 from public.maintenance_alerts a where a.ref like 'player-report:%'
                   and (a.message ilike '%' || v_nb || '%' or a.message ilike '%probe%' or a.detail <> '{}'::jsonb)) then
      raise exception 'VERIFY(b): the alert is missing or names someone'; end if;
    -- (c) ONCE A LINE; A WHISPER
    v := public.hr_report_player(0, c_b, null, 'spam', 'chat', v_l1, null, gen_random_uuid());
    if v is distinct from '{"ok": true}'::jsonb or (select count(*) from public.hr_player_reports where reporter = c_a) <> 1 then
      raise exception 'VERIFY(c): the same line filed twice (%)', v; end if;
    v := public.hr_report_player(0, c_b, 0, 'threat', 'whisper', v_w1, null, gen_random_uuid());
    if v is distinct from '{"ok": true}'::jsonb or not exists (select 1 from public.hr_player_reports r where r.reporter = c_a and r.line_id = v_w1
          and r.evidence->>'kind' = 'whisper' and r.evidence->'lines' @> '[{"body": "probe a whisper", "reported": true}]'::jsonb) then
      raise exception 'VERIFY(c): the whisper answered % or was not copied', v; end if;
    -- (d) ONE ANSWER FOR EVERYTHING ELSE (the probe's own rate counter cleared: six a minute is the real bound)
    delete from public.hr_rate_counters where user_id = c_a;
    if public.hr_report_player(0, c_a, 0, 'other', null, null, null, gen_random_uuid())->>'error' is distinct from 'no_player'
       or public.hr_report_player(0, c_b, null, 'other', 'chat', v_lp, null, gen_random_uuid())->>'error' is distinct from 'no_player'
       or public.hr_report_player(0, c_b, null, 'other', 'chat', v_lc, null, gen_random_uuid())->>'error' is distinct from 'no_player'
       or public.hr_report_player(0, c_b, null, 'other', 'chat', gen_random_uuid(), null, gen_random_uuid())->>'error' is distinct from 'no_player'
       or public.hr_report_player(0, c_gm, null, 'other', null, null, null, gen_random_uuid())->>'error' is distinct from 'no_player'
       or public.hr_report_player(0, c_b, 3, 'other', null, null, null, gen_random_uuid())->>'error' is distinct from 'no_player' then
      raise exception 'VERIFY(d): a refusal told the reporter something'; end if;
    if public.hr_report_player(0, c_b, 0, 'nonsense', null, null, null, gen_random_uuid())->>'error' is distinct from 'bad_reason' then
      raise exception 'VERIFY(d): a reason off the list was taken'; end if;
    -- (e) THE DAY'S CAP: eight more filed straight into the table make ten today
    delete from public.hr_rate_counters where user_id = c_a;
    insert into public.hr_player_reports (reporter, reporter_slot, target_user, target_slot, reason, idem)
      select c_a, 0, c_c, 0, 'spam', gen_random_uuid() from generate_series(1, 8);
    v := public.hr_report_player(0, c_b, 0, 'other', null, null, null, gen_random_uuid());
    if v->>'error' is distinct from 'day_limit' then raise exception 'VERIFY(e): the eleventh report answered %', v; end if;
    delete from public.hr_player_reports where reporter = c_a and target_user = c_c;

    -- (f) THE GAME MASTER
    perform set_config('request.path', '/rpc/hr_gm_reports', true);
    v := public.hr_gm_reports(true);
    if v->>'error' is distinct from 'refused' then raise exception 'VERIFY(f): a player read the reports: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_gm::text, true);
    v := public.hr_gm_reports(true);
    if coalesce(v->>'ok', '') <> 'true' or not (v->'reports' @> jsonb_build_array(jsonb_build_object('id', v_rid, 'name', v_nb, 'by', v_na, 'reason', 'harassment')))
       or not exists (select 1 from jsonb_array_elements(v->'reports') e where (e->>'id')::bigint = v_rid
                       and e->'lines' @> '[{"body": "probe the reported line"}]'::jsonb) then
      raise exception 'VERIFY(f): the list answered %', v; end if;
    if not exists (select 1 from public.hr_gm_log l where l.actor = c_gm and l.verb = 'reports' and l.outcome = 'ok') then
      raise exception 'VERIFY(f): the read was not journalled'; end if;
    v_ok := false;
    begin
      perform set_config('request.path', '/rpc/hr_report_player', true);
      perform public.hr_report_player(0, c_b, 0, 'other', null, null, null, gen_random_uuid());
    exception when sqlstate 'PGRST' then v_ok := position('hr_gm_walled' in sqlerrm) > 0;
    end;
    if not v_ok then raise exception 'VERIFY(f): the Game Master''s door let a report through'; end if;
    perform set_config('request.path', '/rpc/hr_gm_report_close', true);
    v := public.hr_gm_report_close(v_rid, 'x', gen_random_uuid());
    if v->>'error' is distinct from 'needs_reason' then raise exception 'VERIFY(f): a close without a note answered %', v; end if;
    v := public.hr_gm_report_close(v_rid, 'probe: warned in person', gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.hr_player_reports r where r.id = v_rid and r.status = 'closed'
          and r.closed_by = c_gm and r.close_note = 'probe: warned in person')
       or not exists (select 1 from public.hr_gm_log l where l.actor = c_gm and l.verb = 'report_close' and l.outcome = 'ok' and l.target_user = c_b) then
      raise exception 'VERIFY(f): the close answered % or was not journalled', v; end if;
    if public.hr_gm_report_close(v_rid, 'probe: again', gen_random_uuid())->>'error' is distinct from 'report_closed' then
      raise exception 'VERIFY(f): a closed report closed again'; end if;
    insert into public.hr_player_reports (reporter, reporter_slot, target_user, target_slot, reason, idem)
      values (c_b, 0, c_gm, null, 'other', gen_random_uuid()) returning id into v_old;
    if public.hr_gm_report_close(v_old, 'probe: about me', gen_random_uuid())->>'error' is distinct from 'own_report' then
      raise exception 'VERIFY(f): the Game Master closed a report about itself'; end if;
    perform set_config('request.path', '/rpc/hr_gm_rename', true);
    v_l0 := gen_random_uuid();
    v := public.hr_gm_rename(c_b, 0, 'probe: offensive name', v_l0);
    if coalesce(v->>'ok', '') <> 'true' or not public.hr_name_moderated(public.hr_character_name(c_b, 0))
       or not exists (select 1 from public.hr_gm_log l where l.actor = c_gm and l.verb = 'rename' and l.outcome = 'ok' and l.target_user = c_b and l.target_slot = 0) then
      raise exception 'VERIFY(f): the rename answered % or was not journalled', v; end if;
    if public.hr_gm_rename(c_b, 0, 'probe: offensive name', v_l0) is distinct from v
       or (select count(*) from public.player_ledger where user_id = c_b and kind = 'moderation_rename') <> 1 then
      raise exception 'VERIFY(f): the same key renamed twice'; end if;
    if public.hr_gm_rename(c_gm, null, 'probe: myself', gen_random_uuid())->>'error' is distinct from 'target_is_gm' then
      raise exception 'VERIFY(f): the Game Master renamed itself'; end if;

    -- (g) THE PRUNE
    perform set_config('request.jwt.claim.sub', '', true);
    update public.hr_player_reports set closed_at = now() - interval '91 days' where id = v_rid;
    perform public.hr_player_reports_prune();
    if exists (select 1 from public.hr_player_reports where id = v_rid) or not exists (select 1 from public.hr_player_reports where id = v_old) then
      raise exception 'VERIFY(g): the prune took the wrong rows'; end if;
    raise exception using errcode = 'HRM76', message = '1326 §6 complete - rolling back';
  exception when sqlstate 'HRM76' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.path', '', true);
  -- (h)
  if exists (select 1 from public.hr_player_reports where reporter in (c_a, c_b, c_c, c_gm) or target_user in (c_a, c_b, c_c, c_gm))
     or exists (select 1 from public.hr_gm_log where actor = c_gm) or exists (select 1 from auth.users where id in (c_a, c_b, c_c, c_gm))
     or exists (select 1 from public.chat_messages where id in (v_l1, v_lp, v_lc)) then
    raise exception 'VERIFY(h): §6 LEAKED a probe row'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1276-player-reports: a report copies the server''s own line, answers nothing about anyone, is capped and alerts with no name; the Game Master lists, closes and renames, journalled; zero leak.';
end $chk$;
