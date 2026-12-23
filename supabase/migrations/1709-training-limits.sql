-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1709-training-limits.sql — A TRAINING SESSION ENDS AT THE PLAYER'S OWN LIMITS
--   (iron-fs-server, 2026-12-22, on 1687's bodies 2026-12-23; the owner: "Retain the proposed duration, target level, and gold reserve controls. Explain that the first
--   condition reached ends the session.")
--
-- STATUS: supabase/migration-notes/1709-training-limits.sql.json (STAGED until the Coordinator applies it).
-- ORDER: right after 1708-training-limits-hunt-sessions-catalogue.generated.sql (the end reasons and the cap it reads), and after
--   1687-job-then-train.sql, whose bodies and columns it stands on (WITH 1686/1687, below). Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §7 self-check.
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md, S-218): it decides when gold is
--   charged and when skill XP stops.
--
-- THE RULE. A training start may carry a time limit in hours, a target level of the trained skill and a Gold Reserve. The first one reached
--   ends the session, and running out of gold still does. None of them pays anything: each can only end a session sooner.
--     hours    the session ends `hours` after that many hours. The hour after it is never charged.
--     level    the session ends `target_level` at the swing boundary where the trained skill's XP makes that level.
--     reserve  at an hour's first instant, a fee that would leave the account's purse under the reserve is not charged and the session ends
--              `gold_reserve` there. A purse that cannot pay the fee at all is `gold_out`, as before.
--   The fee of each hour is charged at its first instant at the skill's level then, as before.
--
-- THE CONTRACT
--   hr_training_start(p_slot, p_skill, p_where, p_fee_seen, p_idem, p_stop default null) -> its answer as before. p_stop is
--     { hours, level, reserve }, each a whole number or null; absent, null or all null is no limit. Refused, with nothing charged and no session:
--     bad_stop { why: shape | hours | level | reserve, min, max }. hours 1 to max_hours (none: hr_hunt_limit training_stop_hours_max); level over
--     the hero's level now, up to the curve's last; reserve 0 to the purse less the first hour's fee (the house dummy bills nothing, so its
--     reserve is dropped). The key names the limits: the same key with others is intent_mismatch.
--   the training section: limits true, stop_hours_max, run.stop and last_stop.stop { hours, level, reserve }; last_stop.reason gains
--     target_level and gold_reserve. max_hours null still means no longest session.
--
-- WHERE EACH ENDS, AND WHY THE CLOSED BROWSER AND THE OPEN ONE AGREE. The level is the engine's (src/core/hunt/training.js trainingReads): the pay
--   is exact by the interval, so the boundary that reaches it is the same however the windows are cut, and hr_hunt_settle_session proves it from
--   the stored XP. The hours and the reserve are hr_training_hour's: every settle of a yard session stops at each unpaid hour's first
--   instant, on both doors, so the decision is taken once, there. That edge reads the level first too: a level reached by an hour's last swing
--   ends the session before the next hour is charged. The house dummy has no edge: its time limit is its hours_limit, the engine's `hours`.
--
-- CONCURRENCY. No new lock and no new order. The level is read under the hero's lock, and the reserve under the purse's row lock: at the start the
--   charge just took it, at an hour's edge hr_purse_lock takes it one statement before the charge would. Two starts at once: the account's training key, then the open session (hunt_open). The limits are written
--   once, by the start; no verb moves them, so a session under way keeps the limits it began with.
-- IDEMPOTENCY. The start's key as before. An hour's edge is a function of the session's hours_limit: a second settle of it finds the session closed.
-- EXPLOIT SURFACE. One new client argument, read by hr_training_stop_read (whole numbers only) and ranged on the server. It is never a price, a
--   level or a time that pays: a forged one ends the forger's own session or is refused. A target level the engine claims early is refused
--   (end_not_proven) unless the stored XP makes it, and gold_reserve is refused from the engine always.
-- THE PURSE AT AN EDGE is read when the edge is settled, seconds after it, as gold_out's always was: gold spent in between counts.
-- COST. No new row, no new statement in a settle; three nullable columns on hunt_sessions, null for every hunt. The ledger is as before.
-- EDGE-ORDER: either. The old engine reads no stop_level: until the new hr-accrue lands, a target level ends the session at the next hour's
--   edge. The new engine before this file reads none and changes nothing.
-- WITH 1686/1687 (training with no longest session; a job's hero trains next). max_hours is null, so a session with no time limit runs until its
--   level, its reserve, an empty purse or a Stop; a whole-number max_hours would bring the longest session back here too.
--   hr_job_then_start (1687) and hr_hunt_after_start (2027-04-25) open with five arguments: they resolve to the one start and mean no limits.
--   The house dummy's time limit is its hours_limit, so it needs 1687's check (hours_limit >= 1): the old one stopped at 24.
--   THE HAND-ON: 1687's hr_training_close_hours clears hours_limit as a training session closes, whichever end closed it, so the doors that start a
--   hunt with the last session's hours find none. The three stop_ columns stay on the closed row for last_stop.stop; no door reads or copies them.
--   A hero in a party trains on its own instance (1687), so its limits end its own session and never the party's.
-- ROLLBACK: restore the five bodies from the replay to 1708, drop the six-argument start for the five-argument one, and drop the three
--   columns. A session under way then runs to an empty purse or a Stop (a house one keeps its hours_limit).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS ──────────────────────────────────────────────────────────────────
-- Each body is the text this file was cut from, or this file's own (a second apply), or for the start and the section 1790-training-gold-reserve.sql's
-- splice of this file's own (a retry of the staged tail: this file lays its own body again and 1790 splices it again). Anything else is a newer
-- file's: restating over it would drop that work, so nothing is written.
do $mig$
declare r record; v_md5 text;
begin
  if to_regclass('public.hr_training_grounds') is null or (select count(*) from public.hr_hunt_end_reasons where reason in ('target_level', 'gold_reserve')) <> 2
     or public.hr_hunt_limit('training_stop_hours_max') is null then
    raise exception 'PRECONDITION: apply 1708-training-limits-hunt-sessions-catalogue.generated.sql first'; end if;
  -- 1687's: a house time limit past 24 hours is that session's hours_limit, and a closed training session hands no hours on
  if not exists (select 1 from pg_constraint c where c.conrelid = 'public.hunt_sessions'::regclass and c.conname = 'hunt_sessions_hours_limit_ck')
     or not exists (select 1 from pg_trigger t where t.tgrelid = 'public.hunt_sessions'::regclass and t.tgname = 'hr_training_close_hours' and t.tgenabled = 'O') then
    raise exception 'PRECONDITION: apply 1687-job-then-train.sql first'; end if;
  for r in select * from (values
      ('hr_training_start(integer,text,text,bigint,uuid)', '4aa30da38ae22d37f78fad3ad3fe57a6', '-', '-'),
      ('hr_training_start(integer,text,text,bigint,uuid,jsonb)', '-', '59d9a9899c083880171ac3799f369cac', '9828a5a457995df021b40593a881747c'),
      ('hr_training_hour(uuid,integer,uuid,timestamp with time zone,bigint,bigint,jsonb)', '8ba605b6a05e4a62c59ef65267b6465b', '4d47507a5b32848a6bdc4f89c719a33d', '-'),
      ('hr_training_section(uuid,integer)', '2530e83717d7ea4828e642c2eabd42c1', 'a92b8e66bd18fa2697263ebc25667a29', '6256c1a1aad2e27f0e38d5f51d5c007e'),
      ('hr_hunt_settle_session(uuid,integer,uuid,jsonb)', '3327b7f86e6a6feeca2ca565b9d17f39', 'dbac1258daa51d71dd0d18010bf335f4', '-'),
      ('hr_hunt_member_read(hunt_sessions)', 'e8ef960f7e3c622cf979522a7955004b', '4f23c90b606941823cab12cfba6eab7f', '-')
    ) x(sig, was, is_now, spliced) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.' || r.sig);
    -- the start has one signature at a time: the old one before this file, the new one after it
    if v_md5 is null and r.sig like 'hr_training_start(%' then continue; end if;
    if v_md5 is null then raise exception 'PRECONDITION: % is absent', r.sig; end if;
    if v_md5 not in (r.was, r.is_now, r.spliced) then raise exception 'PIN: % moved since 1709 was cut from it (%); re-derive it', r.sig, v_md5; end if;
  end loop;
  if (to_regprocedure('public.hr_training_start(integer,text,text,bigint,uuid)') is null) = (to_regprocedure('public.hr_training_start(integer,text,text,bigint,uuid,jsonb)') is null) then
    raise exception 'PRECONDITION: hr_training_start stands in none or in both of its forms'; end if;
end $mig$;

-- ── §1 THE LIMITS ON THE SESSION ─────────────────────────────────────────────
alter table public.hunt_sessions add column if not exists stop_hours int;
alter table public.hunt_sessions add column if not exists stop_level int;
alter table public.hunt_sessions add column if not exists stop_reserve bigint;
alter table public.hunt_sessions drop constraint if exists hunt_sessions_stop_check;
alter table public.hunt_sessions add constraint hunt_sessions_stop_check
  check ((stop_hours is null or stop_hours >= 1) and (stop_level is null or stop_level >= 2) and (stop_reserve is null or stop_reserve >= 0));
comment on column public.hunt_sessions.stop_hours is '1709-training-limits.sql: a training session''s time limit in hours, null for none; set at the start, never moved after.';
comment on column public.hunt_sessions.stop_level is '1709-training-limits.sql: the trained skill''s level the session ends at, null for none; set at the start, never moved after.';
comment on column public.hunt_sessions.stop_reserve is '1709-training-limits.sql: the gold an hourly fee must leave in the purse, null for none; set at the start, never moved after.';

-- ── §2 WHAT A CLIENT SENT, READ (internal) ───────────────────────────────────
create or replace function public.hr_training_stop_read(p_stop jsonb)
returns jsonb language plpgsql immutable set search_path = public, pg_catalog as $fn$
declare v jsonb := '{"hours": null, "level": null, "reserve": null}'::jsonb; e record;
begin
  -- TRAINING-LIMITS (1709-training-limits.sql): p_stop as { hours, level, reserve }, each a whole number of at most 15 digits or null, or { ok: false, error: bad_stop, why }. A key of
  -- another name, a fraction, a minus sign, a number sent as text or a list is refused, never read as "no limit".
  if p_stop is null or p_stop = 'null'::jsonb then return v; end if;
  if jsonb_typeof(p_stop) <> 'object' then return jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'shape'); end if;
  for e in select key, value from jsonb_each(p_stop) loop
    if not (v ? e.key) then return jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'shape'); end if;
    continue when e.value = 'null'::jsonb;
    if jsonb_typeof(e.value) <> 'number' or e.value #>> '{}' !~ '^[0-9]{1,15}$' then
      return jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', e.key); end if;
    v := jsonb_set(v, array[e.key], e.value);
  end loop;
  return v;
end $fn$;
revoke execute on function public.hr_training_stop_read(jsonb) from public, anon, authenticated, service_role;

-- ── §3 THE START (its signature gains p_stop; one form, so no call is ambiguous) ──
drop function if exists public.hr_training_start(integer, text, text, bigint, uuid);
CREATE OR REPLACE FUNCTION public.hr_training_start(p_slot integer, p_skill text, p_where text, p_fee_seen bigint, p_idem uuid, p_stop jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'training_start';
  v_uid uuid := auth.uid(); v_t public.hr_training_grounds%rowtype; v_r jsonb; v_verb text; v_q jsonb; v_no jsonb; v_ver bigint; v_a jsonb;
  v_price bigint; v_sid uuid;
  v_stop jsonb; v_has boolean; v_hours bigint; v_level bigint; v_reserve bigint; v_max bigint;  -- TRAINING-LIMITS (1709-training-limits.sql)
begin
  -- TRAINING-LIMITS (1709-training-limits.sql): RESTATED WHOLE (2027-04-16-combat-training.sql's image). The start may carry the player's own limits, p_stop { hours, level,
  -- reserve }, each a whole number or null; the first one reached ends the session. None given: every line is the image's.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_fee_seen is null or p_fee_seen < 0 or p_fee_seen > 1000000000 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  select * into v_t from public.hr_training_grounds where place = p_where and skill = p_skill;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_skill')); end if;
  -- THE LIMITS' SHAPE before the key: they are part of what the key names, so a replay with other limits is intent_mismatch.
  v_stop := public.hr_training_stop_read(p_stop);
  if v_stop ? 'error' then return public.hr_note_rejection(c_verb, p_slot, v_stop); end if;
  v_hours := (v_stop->>'hours')::bigint; v_level := (v_stop->>'level')::bigint; v_reserve := (v_stop->>'reserve')::bigint;
  v_has := v_hours is not null or v_level is not null or v_reserve is not null;
  v_verb := c_verb || ':' || v_t.hunt_id || ':' || p_fee_seen
            || case when v_has then ':stop:' || coalesce(v_hours::text, '-') || ':' || coalesce(v_level::text, '-') || ':' || coalesce(v_reserve::text, '-') else '' end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- THE ACCOUNT'S TRAINING KEY, first: a second start on any hero of this account waits here, then counts this one (dummy_busy).
  perform pg_advisory_xact_lock(hashtextextended('hr:train:' || v_uid::text, 0));
  v_q := public.hr_training_quote(v_uid, p_slot, p_skill, p_where);
  v_price := (v_q->>'price')::bigint;
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'fee', v_price, 'busy', v_q->'busy')); end if;
  if v_price <> p_fee_seen then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_price)); end if;
  -- THE HOURS: up to the longest session, or with none the server's cap on a time limit.
  v_max := coalesce((v_q->>'max_hours')::bigint, public.hr_hunt_limit('training_stop_hours_max'));
  if v_hours < 1 or v_hours > v_max then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'hours', 'min', 1, 'max', v_max)); end if;
  -- THE SESSION AND THE CHARGE TOGETHER: a start that can't pay rolls the session back out.
  begin
    perform set_config('hr.training', v_t.hunt_id, true);
    v_r := public.hr_hunt_enter_for(v_uid, p_slot, v_t.hunt_id, public.hr_hunt_saved_bag(v_uid, p_slot), public.hr_hunt_active_set(v_uid, p_slot),
                                    case when v_t.fee then 1 else (v_q->>'max_hours')::int end);
    perform set_config('hr.training', '', true);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      v_no := v_r; raise exception using errcode = 'HR879', message = 'training_refused'; end if;
    v_sid := (v_r->>'session_id')::uuid;
    -- THE LEVEL, over the hero's own now, read under the hero's lock (hr_hunt_enter_for holds it), and no higher than a skill goes.
    if v_level is not null then
      v_max := public.hr_skill_level(v_t.skill, coalesce((select ps.xp from public.player_skills ps
                                                           where ps.user_id = v_uid and ps.slot = p_slot and ps.skill_id = v_t.skill), 0));
      if v_level <= v_max or v_level > (select max(c.level) from public.hr_skill_curve c) then
        v_no := jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'level', 'min', v_max + 1, 'max', (select max(c.level) from public.hr_skill_curve c));
        raise exception using errcode = 'HR879', message = 'training_refused'; end if;
    end if;
    -- THE LIMITS STAND FOR THE SESSION: written here and nowhere else. The house bills no hour, so it keeps no reserve, and its time limit
    -- is the session's hours_limit; the yard's hours_limit counts the hours it has paid, so its time limit is read at each hour's edge.
    if v_has then
      update public.hunt_sessions h
         set stop_hours = v_hours, stop_level = v_level, stop_reserve = case when v_t.fee then v_reserve end,
             hours_limit = case when v_t.fee then h.hours_limit else coalesce(v_hours::int, h.hours_limit) end
       where h.id = v_sid;
    end if;
    select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
    -- ONE apply on the caller's key: the first hour's fee (the house: no gold, the row still journals the key).
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, (case when v_price > 0 then jsonb_build_object('gold', -v_price) else '{}'::jsonb end) || jsonb_build_object(
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', case when v_t.fee then 'training_fee' else 'training_start' end,
                                                                      'hunt', v_t.hunt_id, 'skill', v_t.skill, 'place', v_t.place,
                                                                      'level', (v_q->>'level')::int, 'hour', 1, 'fee', v_price, 'session', v_sid)
                                                   || case when v_has then jsonb_build_object('stop', v_stop) else '{}'::jsonb end)));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      v_no := v_a || jsonb_build_object('ok', false, 'fee', v_price, 'purse', public.hr_purse_of(v_uid)); raise exception using errcode = 'HR879', message = 'training_refused'; end if;
    -- THE RESERVE, read after the charge (the purse's row is this transaction's from there): the first hour never breaks it either, and a
    -- start that would is rolled back with its session and its charge.
    if v_t.fee and v_reserve > public.hr_purse_of(v_uid) then
      v_no := jsonb_build_object('ok', false, 'error', 'bad_stop', 'why', 'reserve', 'min', 0, 'max', public.hr_purse_of(v_uid), 'fee', v_price);
      raise exception using errcode = 'HR879', message = 'training_refused'; end if;
  exception when sqlstate 'HR879' then
    perform set_config('hr.training', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_no);
  end;
  return jsonb_build_object('ok', true, 'version', v_a->'version', 'gold', -v_price, 'session_id', v_sid,
                            'session', case when v_has then public.hr_hunt_view(v_sid) else v_r->'session' end);
end $function$;
revoke execute on function public.hr_training_start(integer, text, text, bigint, uuid, jsonb) from public, anon, service_role;
grant  execute on function public.hr_training_start(integer, text, text, bigint, uuid, jsonb) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_training_start';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_training_start', 'p_slot integer, p_skill text, p_where text, p_fee_seen bigint, p_idem uuid, p_stop jsonb', 'authenticated',
   'added 2027-04-16 (lane/c-combat-training), p_stop by 1709-training-limits.sql: MONEY (an hourly gold sink) - opens a training session on the one engine; the yard re-quotes its first hour on the server clock and charges it, refuses quote_changed; the house dummy needs its unlock and holds one hero an account; p_stop names when the session ends (whole numbers, ranged on the server) and can only stop it sooner; pre-EA Security list')
  on conflict (proname, identity_args, grantee) do update set note = excluded.note;

-- ── §4 THE HOUR'S EDGE ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_training_hour(p_user uuid, p_slot integer, p_session uuid, p_to timestamp with time zone, p_cost bigint, p_floor bigint, p_h jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_s public.hunt_sessions%rowtype; v_t public.hr_training_grounds%rowtype; v_max int; v_lv int; v_fee bigint; v_g bigint; v_hour int;
begin
  -- TRAINING-LIMITS (1709-training-limits.sql): RESTATED WHOLE (2027-05-20-yard-stop.sql's image). At an hour's edge, before anything is charged, the player's own limits:
  -- the target level, the time limit, then (after a Stop and an empty purse) the Gold Reserve. The order is END_ORDER's (src/data/hunt-sessions.js).
  select * into v_s from public.hunt_sessions where id = p_session;
  select * into v_t from public.hr_training_grounds where hunt_id = v_s.hunt_id;
  if not found or v_s.ended_at is not null or not v_t.fee or v_s.hours_limit is null then return p_h; end if;
  select r.max_hours into v_max from public.hr_training_rules r where r.id;
  -- Only the window that lands EXACTLY on the next hour's first instant buys it, and never past the longest session.
  -- (max_hours null: there is no longest session.)
  if (v_max is not null and v_s.hours_limit >= v_max) or p_to is distinct from v_s.hunt_from + make_interval(hours => v_s.hours_limit) then return p_h; end if;
  v_hour := v_s.hours_limit + 1;
  v_lv := public.hr_skill_level(v_t.skill, coalesce((select ps.xp from public.player_skills ps
                                                      where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = v_t.skill), 0));
  -- THE TARGET LEVEL, REACHED BY THE HOUR JUST PLAYED: the window's XP is in (hr_hunt_apply_member applied it), and the engine would read it at
  -- its next boundary, this very instant. Mid-hour the engine ends it there, so nothing is checked between edges.
  if v_s.stop_level is not null and v_lv >= v_s.stop_level then
    perform public.hr_hunt_close(p_session, 'target_level', p_to, true);
    return coalesce(p_h, '{}'::jsonb) || jsonb_build_object('ended', 'target_level', 'training', jsonb_build_object('hour', v_hour, 'paid', false));
  end if;
  -- THE TIME LIMIT: the hours paid are the hours asked for.
  if v_s.stop_hours is not null and v_s.hours_limit >= v_s.stop_hours then
    perform public.hr_hunt_close(p_session, 'hours', p_to, true);
    return coalesce(p_h, '{}'::jsonb) || jsonb_build_object('ended', 'hours', 'training', jsonb_build_object('hour', v_hour, 'paid', false));
  end if;
  -- A STOP PRESSED BEFORE THIS HOUR BEGAN NEVER BUYS IT (2027-05-20-yard-stop.sql): a training leave closes at its press
  -- (hr_hunt_close_at), so a leave pending at or before this first instant was pressed before the hour began. Nothing is bought;
  -- the session ends `left` here, where the engine's next swing boundary would end it.
  if v_s.leave_at is not null and v_s.leave_at <= p_to then
    perform public.hr_hunt_close(p_session, 'left', p_to, true);
    return coalesce(p_h, '{}'::jsonb) || jsonb_build_object('ended', 'left', 'training', jsonb_build_object('hour', v_hour, 'paid', false));
  end if;
  v_fee := public.hr_training_fee(v_lv);
  -- THE PURSE PAYS IT ONLY OUT OF WHAT THE WINDOW'S OWN BILL AND FLOOR LEAVE: hr_hunt_apply_instance debits the bill after every member
  -- and holds a hero that bought to its floor, so neither may be the one left short.
  if public.hr_purse_of(p_user) - greatest(0, coalesce(p_cost, 0)) - (case when coalesce(p_cost, 0) > 0 then greatest(0, coalesce(p_floor, 0)) else 0 end) < v_fee then
    perform public.hr_hunt_close(p_session, 'gold_out', p_to, true);
    return coalesce(p_h, '{}'::jsonb) || jsonb_build_object('ended', 'gold_out', 'training', jsonb_build_object('hour', v_hour, 'fee', v_fee, 'paid', false));
  end if;
  -- THE GOLD RESERVE: the purse would pay this hour, and what it leaves is under what the player asked to keep. Nothing is charged. The purse
  -- is the account's: another hero's spending counts, and so does the window's own bill, so it is read LOCKED (the row the charge below takes
  -- anyway): no other spend lands between this look and the charge.
  if v_s.stop_reserve is not null and public.hr_purse_lock(p_user) - greatest(0, coalesce(p_cost, 0)) - v_fee < v_s.stop_reserve then
    perform public.hr_hunt_close(p_session, 'gold_reserve', p_to, true);
    return coalesce(p_h, '{}'::jsonb) || jsonb_build_object('ended', 'gold_reserve', 'training', jsonb_build_object('hour', v_hour, 'fee', v_fee, 'paid', false));
  end if;
  v_g := public.hr_purse_move(p_user, -v_fee, 0);
  if v_g is null then perform public.hr_reject('gold_short', jsonb_build_object('why', 'training', 'fee', v_fee)); end if;
  -- A PURCHASE, journalled as the first hour's is (kind shop, the session in meta, never in session_id: a session-stamped row folds into
  -- the hunt's own coins, hr_hunt_settle_session's tally, and the yard's fee is no coin the hero earned).
  insert into public.player_ledger (user_id, slot, kind, intent, gold, meta, purse, gold_kind)
    values (p_user, p_slot, 'shop', 'training_fee:' || v_s.hunt_id || ':' || v_hour, -v_fee,
            jsonb_build_object('reason', 'training_fee', 'hunt', v_s.hunt_id, 'skill', v_t.skill, 'level', v_lv, 'hour', v_hour, 'fee', v_fee,
                               'session', p_session),
            v_g, 'shop');
  update public.hunt_sessions set hours_limit = v_hour, version = version + 1 where id = p_session and hours_limit = v_hour - 1;
  if not found then perform public.hr_reject('session_moved', jsonb_build_object('why', 'training_hour')); end if;
  return coalesce(p_h, '{}'::jsonb) || jsonb_build_object('training', jsonb_build_object('hour', v_hour, 'fee', v_fee, 'paid', true));
end $function$;
revoke execute on function public.hr_training_hour(uuid, int, uuid, timestamptz, bigint, bigint, jsonb) from public, anon, authenticated, service_role;

-- ── §5 THE END'S PROOF, AND WHAT THE ENGINE READS (one edit each) ────────────
do $mig$
declare v_def text; v_old text; v_new text;
begin
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure) = 'dbac1258daa51d71dd0d18010bf335f4' then return; end if;
  v_def := pg_get_functiondef('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure);
  v_old := $a$      -- BAG-FULL-ENDS-HUNT (1094-bag-full-ends-hunt.sql; audit pass 2 B-05): a drop took$a$;
  v_new := $a$      -- TRAINING-LIMITS (1709-training-limits.sql): a training session's own target level, read off the trained skill's XP with this window's in
      -- (hr_hunt_apply_member applied it before this call), so it is the level the engine read. No gold_reserve: that end is hr_training_hour's
      -- alone, so an engine that claims it is refused end_not_proven. It can only stop value, never mint it.
      when 'target_level' then exists (select 1 from public.hr_training_grounds g
                                        where g.hunt_id = v_s.hunt_id and v_s.stop_level is not null
                                          and public.hr_skill_level(g.skill, coalesce((select ps.xp from public.player_skills ps
                                                where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = g.skill), 0)) >= v_s.stop_level)
      -- BAG-FULL-ENDS-HUNT (1094-bag-full-ends-hunt.sql; audit pass 2 B-05): a drop took$a$;
  if (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) then raise exception '1709: hr_hunt_settle_session''s anchor is not there once'; end if;
  execute replace(v_def, v_old, v_new);
end $mig$;

do $mig$
declare v_def text; v_old text; v_new text;
begin
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_member_read(hunt_sessions)'::regprocedure) = '4f23c90b606941823cab12cfba6eab7f' then return; end if;
  v_def := pg_get_functiondef('public.hr_hunt_member_read(hunt_sessions)'::regprocedure);
  v_old := $a$    'hours_limit', p_s.hours_limit,
$a$;
  v_new := $a$    'hours_limit', p_s.hours_limit,
    -- TRAINING-LIMITS (1709-training-limits.sql): the trained skill's level this session ends at (src/core/hunt/training.js trainingReads), or null
    'stop_level', p_s.stop_level,
$a$;
  if (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) then raise exception '1709: hr_hunt_member_read''s anchor is not there once'; end if;
  execute replace(v_def, v_old, v_new);
end $mig$;

-- ── §6 THE SECTION ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_training_section(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_r public.hr_training_rules%rowtype; v_run jsonb; v_last jsonb; v_quotes jsonb; v_skills jsonb; v_dummy jsonb; v_busy text; v_bought int;
  v_s record; v_on boolean; v_gear jsonb; v_rate jsonb; v_level int; v_today int;
begin
  -- TRAINING-LIMITS (1709-training-limits.sql): RESTATED WHOLE (1201-defense-yard-rate.sql's image). limits: this server takes a start's own limits, stop_hours_max its longest
  -- time limit; run.stop and last_stop.stop are the session's { hours, level, reserve }, each null when not set.
  select * into v_r from public.hr_training_rules where id;
  if not found then return null; end if;
  -- TRAINING-GEAR (2027-04-23-training-gear.sql): THE RULES' RATE and the item's while its hours last; each skill's own is its quote's (1201).
  v_on := public.hr_feature_on('training_gear', p_user);
  v_level := coalesce(public.hr_level_of(p_user, p_slot), 1);
  v_rate := jsonb_build_object('xp_h', v_r.xp_per_hour, 'xp_h_item', v_r.xp_per_hour::bigint * v_r.boost_pm / 1000, 'boost_pm', v_r.boost_pm,
                               'min_level', v_r.min_level, 'level', v_level);
  -- THE YARD'S QUOTES, in the data's order: the fee at the hero's level now, the rate it trains that skill at now (the item's while the
  -- item time this hero holds for it lasts) and the hours that rate takes to the skill's next level.
  select coalesce(jsonb_agg(q.skill order by q.ord), '[]'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object('skill', q.skill, 'level', q.lv, 'fee_h', public.hr_training_fee(q.lv), 'xp_h', q.xp_h, 'item', q.item,
                     'hours_to_next', ceil(greatest(0, public.hr_skill_xp_for_level(q.skill, q.lv + 1) - q.xp)::numeric / q.xp_h)::int)
                   order by q.ord), '[]'::jsonb)
    into v_skills, v_quotes
    from (select g.skill, g.ord, x.xp, public.hr_skill_level(g.skill, x.xp) as lv,
                 b.item, case when b.item then g.xp_per_hour::bigint * v_r.boost_pm / 1000 else g.xp_per_hour::bigint end as xp_h
            from public.hr_training_grounds g
            cross join lateral (select coalesce((select ps.xp from public.player_skills ps
                                                  where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = g.skill), 0) as xp) x
            -- the item time read ONCE a skill (offset 0 keeps it one call: the flag, the rate and hours_to_next all read it)
            cross join lateral (select public.hr_training_gear_budget(p_user, p_slot, g.skill) > 0 as item offset 0) b
           where g.place = 'yard') q;
  -- THE ITEMS THIS HERO HOLDS, a skill each in the data's order: its bank and switch, the sealed ones in its bag and in the account's Storage.
  select coalesce(jsonb_agg(jsonb_build_object('skill', g.skill, 'banked_ms', coalesce(b.banked_ms, 0), 'on', coalesce(b.use_on, true),
           'bag', coalesce((select jsonb_agg(jsonb_build_object('item', t.item_id, 'hours', t.hours_ms / 3600000, 'bound', t.bound, 'qty', i.qty)
                                             order by t.bound desc, t.hours_ms, t.item_id)
                              from public.hr_training_gear t join public.player_inventory i on i.user_id = p_user and i.slot = p_slot and i.item_id = t.item_id
                             where t.skill = g.skill and i.qty > 0), '[]'::jsonb),
           'stored', coalesce((select jsonb_agg(jsonb_build_object('item', t.item_id, 'hours', t.hours_ms / 3600000, 'bound', t.bound, 'qty', a.qty)
                                                order by t.bound desc, t.hours_ms, t.item_id)
                                 from public.hr_training_gear t join public.account_bank a on a.user_id = p_user and a.item_id = t.item_id
                                where t.skill = g.skill and a.qty > 0), '[]'::jsonb))
           order by g.ord), '[]'::jsonb)
    into v_gear
    from public.hr_training_grounds g
    left join public.player_training_gear b on b.user_id = p_user and b.slot = p_slot and b.skill = g.skill
   where g.place = 'yard';
  -- THE ARMS MASTER'S DAY: the account's buys since the UTC day began (only read while the switch is on). A buy moves gold, so the
  -- account's gold rows of today are the range read (player_ledger_gold_idx: user, at, where gold <> 0).
  v_today := case when v_on then (select count(*) from public.player_ledger l
                                   where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now())
                                     and l.kind = 'shop' and l.intent like 'training\_gear\_buy:%')::int else 0 end;
  -- THE RUN: this hero's open training session, its hourly price now and the gold its fee rows took (the session named in their meta).
  select h.id, h.entered_at, h.hunt_from, g.skill, g.place, g.fee,
         jsonb_build_object('hours', h.stop_hours, 'level', h.stop_level, 'reserve', h.stop_reserve) as stop into v_s
    from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if found then
    v_run := jsonb_build_object('skill', v_s.skill, 'where', v_s.place, 'since', v_s.hunt_from,
      'fee_h', case when v_s.fee then (select (q->>'fee_h')::bigint from jsonb_array_elements(v_quotes) q where q->>'skill' = v_s.skill) else 0 end,
      'paid', coalesce((select -sum(l.gold) from public.player_ledger l
                         where l.user_id = p_user and l.slot = p_slot and l.at >= v_s.entered_at and l.kind = 'shop'
                           and l.intent like 'training\_%' and l.meta->>'session' = v_s.id::text), 0),
      'boost_ms', public.hr_training_gear_budget(p_user, p_slot, v_s.skill),
      'boosted', public.hr_training_gear_budget(p_user, p_slot, v_s.skill) > 0,
      'stop', v_s.stop);
  end if;
  -- THE LAST STOP: its last ended training session, why and when, and what it came to (lane/a-training-words; the designer's coherence
  -- pass 2026-11-15, walk row 5: its end card read "Monsters 0, Level XP 0, Gold 0"): `session` its id (the end card's key), `xp` the
  -- trained skill's XP its tally holds, `paid` the gold its fee rows took (run.paid's sum), `level` the skill's level now and `from` its
  -- level before that XP.
  select jsonb_build_object('reason', h.end_reason, 'skill', g.skill, 'at', h.ended_at, 'session', h.id, 'xp', x.gained,
           'paid', coalesce((select -sum(l.gold) from public.player_ledger l
                              where l.user_id = p_user and l.slot = p_slot and l.at >= h.entered_at and l.kind = 'shop'
                                and l.intent like 'training\_%' and l.meta->>'session' = h.id::text), 0),
           'level', public.hr_skill_level(g.skill, x.now_xp), 'from', public.hr_skill_level(g.skill, greatest(0, x.now_xp - x.gained)),
           'stop', jsonb_build_object('hours', h.stop_hours, 'level', h.stop_level, 'reserve', h.stop_reserve)) into v_last
    from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id
    cross join lateral (select coalesce((select floor((t.xp->>g.skill)::numeric)::bigint from public.hunt_session_tally t where t.session_id = h.id), 0) as gained,
                               coalesce((select ps.xp from public.player_skills ps
                                          where ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = g.skill), 0)::bigint as now_xp) x
   where h.user_id = p_user and h.slot = p_slot and h.ended_at is not null
   order by h.ended_at desc limit 1;
  -- THE ACCOUNT'S DUMMY: the home it needs, the skills bought in order, the ladder and the next rung, and the hero on it now, by name.
  select coalesce(public.hr_character_name(h.user_id, h.slot), 'slot ' || h.slot) into v_busy
    from public.hunt_sessions h join public.hr_training_grounds g on g.hunt_id = h.hunt_id and g.place = 'house'
   where h.user_id = p_user and h.ended_at is null order by h.slot limit 1;
  v_bought := (select count(*) from public.account_house_dummy d where d.user_id = p_user)::int;
  v_dummy := jsonb_build_object('needs', v_r.house_tier_id,
    'has_home', public.hr_account_property_tier(p_user) >= v_r.house_tier,
    'owned', coalesce((select jsonb_agg(d.skill order by d.bought_at, d.price) from public.account_house_dummy d where d.user_id = p_user), '[]'::jsonb),
    'ladder', coalesce(to_jsonb((select s.prices from public.hr_sink_rules s where s.sink_id = 'house_dummy')), '[]'::jsonb),
    'next_price', public.hr_sink_price('house_dummy', v_bought),
    'busy', v_busy);
  return jsonb_build_object('skills', v_skills, 'max_hours', v_r.max_hours,
    'limits', true, 'stop_hours_max', coalesce(v_r.max_hours, public.hr_hunt_limit('training_stop_hours_max')),
    'quotes', v_quotes, 'run', v_run, 'last_stop', v_last, 'dummy', v_dummy,
    'rate', v_rate, 'gear', v_gear,
    'offers', coalesce((select jsonb_agg(jsonb_build_object('item', t.item_id, 'skill', t.skill, 'hours', t.hours_ms / 3600000, 'price', t.price)
                                         order by g.ord, t.hours_ms)
                          from public.hr_training_gear t join public.hr_training_grounds g on g.skill = t.skill and g.place = 'yard'
                         where not t.bound), '[]'::jsonb),
    'shop', jsonb_build_object('on', v_on, 'today', v_today, 'max', v_r.buy_per_day));
end $function$;
revoke execute on function public.hr_training_section(uuid, integer) from public, anon, authenticated, service_role;

-- ── §7 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) one start, signed-in players only; the reader and the hour owner-only; no client writes a limit
-- (b) what a client may send, and what it may not
-- (c) a refused limit opens no session and charges nothing; a good one is stored, journalled, replayed once and never moved by a second start
-- (d) the hour's edge: the time limit, the target level, the reserve each end the session there with nothing charged; the reserve's last gold pays
-- (e) no limits: the edge charges as before; a longest session of null still buys
-- The settles themselves, both doors, are tests/training-limits-db.mjs.
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000166700a1';
  k   constant text := '000000c0-0000-4000-b000-00001667';
  v jsonb; s jsonb; v_role text; v_bad text; v_fee bigint; v_lv int; v_sid uuid; v_g bigint; v_from timestamptz; v_max int; v_i int; r record;
begin
  -- (a)
  if to_regprocedure('public.hr_training_start(integer,text,text,bigint,uuid)') is not null
     or (select count(*) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'hr_training_start') <> 1
     or not has_function_privilege('authenticated', 'public.hr_training_start(integer,text,text,bigint,uuid,jsonb)', 'execute')
     or has_function_privilege('anon', 'public.hr_training_start(integer,text,text,bigint,uuid,jsonb)', 'execute') then
    raise exception 'training-limits §7(a): the start is not the one signed-in verb'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_training_stop_read(jsonb)', 'execute')
       or has_function_privilege(v_role, 'public.hr_training_section(uuid,integer)', 'execute')
       or has_function_privilege(v_role, 'public.hr_training_hour(uuid,integer,uuid,timestamp with time zone,bigint,bigint,jsonb)', 'execute') then
      raise exception 'training-limits §7(a): % reaches an internal function', v_role; end if;
  end loop;
  foreach v_role in array array['anon', 'authenticated'] loop
    for v_i in 1 .. 3 loop
      if has_column_privilege(v_role, 'public.hunt_sessions', (array['stop_hours', 'stop_level', 'stop_reserve'])[v_i], 'insert,update') then
        raise exception 'training-limits §7(a): % may write a limit', v_role; end if;
    end loop;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  -- (b)
  if public.hr_training_stop_read(null) <> '{"hours":null,"level":null,"reserve":null}'::jsonb
     or public.hr_training_stop_read('{"level":30}'::jsonb) <> '{"hours":null,"level":30,"reserve":null}'::jsonb then
    raise exception 'training-limits §7(b): a good limit reads %', public.hr_training_stop_read('{"level":30}'::jsonb); end if;
  foreach v_bad in array array['[]', '8', '"8"', '{"hour":8}', '{"hours":-1}', '{"hours":1.5}', '{"hours":"8"}', '{"level":[30]}', '{"reserve":-500}', '{"reserve":1e40}', '{"hours":8,"gold":1}'] loop
    if public.hr_training_stop_read(v_bad::jsonb)->>'error' is distinct from 'bad_stop' then
      raise exception 'training-limits §7(b): % was read as %', v_bad, public.hr_training_stop_read(v_bad::jsonb); end if;
  end loop;
  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'training-limits §7 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'training-limits §7: hr_create_character refused: %', v; end if;
    update public.player_state set level_xp = public.hr_char_xp_for_level(20) where user_id = c_u and slot = 0;
    perform public.hr_purse_move(c_u, 100000 - public.hr_purse_of(c_u), 0);
    insert into public.player_skills (user_id, slot, skill_id, xp) values (c_u, 0, 'melee', public.hr_skill_xp_for_level('melee', 5))
      on conflict (user_id, slot, skill_id) do update set xp = excluded.xp;
    v_lv := public.hr_skill_level('melee', coalesce((select xp from public.player_skills where user_id = c_u and slot = 0 and skill_id = 'melee'), 0));
    v_fee := public.hr_training_fee(v_lv);
    select coalesce(max_hours, public.hr_hunt_limit('training_stop_hours_max')) into v_max from public.hr_training_rules where id;
    -- (c)
    for r in select * from (values ('{"hours":0}', 'hours'), (jsonb_build_object('hours', v_max + 1)::text, 'hours'), (jsonb_build_object('level', v_lv)::text, 'level'),
                                   ('{"level":999999}', 'level'), (jsonb_build_object('reserve', 100000 - v_fee + 1)::text, 'reserve')) x(stop, why) loop
      delete from public.hr_rate_counters where user_id = c_u;
      v := public.hr_training_start(0, 'melee', 'yard', v_fee, gen_random_uuid(), r.stop::jsonb);
      if v->>'error' is distinct from 'bad_stop' or v->>'why' is distinct from r.why or public.hr_purse_of(c_u) <> 100000
         or exists (select 1 from public.hunt_sessions where user_id = c_u) then
        raise exception 'training-limits §7(c): % answered % (purse %)', r.stop, v, public.hr_purse_of(c_u); end if;
    end loop;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_training_start(0, 'melee', 'yard', v_fee, (k || '0001')::uuid, jsonb_build_object('hours', 2, 'level', v_lv + 1, 'reserve', 100000 - v_fee));
    v_sid := (v->>'session_id')::uuid;
    if coalesce(v->>'ok', '') <> 'true' or public.hr_purse_of(c_u) <> 100000 - v_fee
       or (select jsonb_build_array(stop_hours, stop_level, stop_reserve, hours_limit) from public.hunt_sessions where id = v_sid) is distinct from jsonb_build_array(2, v_lv + 1, 100000 - v_fee, 1) then
      raise exception 'training-limits §7(c): a start with every limit answered %', v; end if;
    s := public.hr_training_section(c_u, 0);
    if s->'limits' <> 'true'::jsonb or s->'run'->'stop' is distinct from jsonb_build_object('hours', 2, 'level', v_lv + 1, 'reserve', 100000 - v_fee)
       or (select l.meta->'stop' from public.player_ledger l where l.user_id = c_u and l.intent like 'training\_start:%') is distinct from s->'run'->'stop' then
      raise exception 'training-limits §7(c): the section reads %', s->'run'; end if;
    v := public.hr_training_start(0, 'melee', 'yard', v_fee, (k || '0001')::uuid, '{"hours":2}'::jsonb);
    if v->>'error' is distinct from 'intent_mismatch' then raise exception 'training-limits §7(c): the key with other limits answered %', v; end if;
    perform public.hr_training_start(0, 'melee', 'yard', v_fee, (k || '0001')::uuid, jsonb_build_object('hours', 2, 'level', v_lv + 1, 'reserve', 100000 - v_fee));
    v := public.hr_training_start(0, 'melee', 'yard', v_fee, (k || '0002')::uuid, '{"hours":1}'::jsonb);
    if coalesce(v->>'ok', '') = 'true' or public.hr_purse_of(c_u) <> 100000 - v_fee or (select stop_hours from public.hunt_sessions where id = v_sid) <> 2
       or (select count(*) from public.hunt_sessions where user_id = c_u) <> 1 then
      raise exception 'training-limits §7(c): a replay or a second start moved something (%)', v; end if;
    -- (d) the three ends at the edge, then the reserve's last gold
    select hunt_from into v_from from public.hunt_sessions where id = v_sid;
    for r in select * from (values (1, 1, null::int, null::bigint, 'hours'), (2, 9, v_lv, null::bigint, 'target_level'), (3, null::int, null::int, 100000 - v_fee + 1, 'gold_reserve'),
                                   (4, null::int, null::int, 100000 - v_fee, 'paid'), (5, null::int, null::int, 200000::bigint, 'gold_out')) x(n, h, l, g, want) loop
      v_g := case when r.n = 5 then v_fee - 1 else 100000 end;
      perform public.hr_purse_move(c_u, v_g - public.hr_purse_of(c_u), 0);
      update public.hunt_sessions set hours_limit = 1, stop_hours = r.h, stop_level = r.l, stop_reserve = r.g, ended_at = null, end_reason = null where id = v_sid;
      v := public.hr_training_hour(c_u, 0, v_sid, v_from + interval '1 hour', 0, 0, '{}'::jsonb);
      if (case when r.want = 'paid' then v->'training'->>'paid' is distinct from 'true' or public.hr_purse_of(c_u) <> v_g - v_fee
              else v->>'ended' is distinct from r.want or public.hr_purse_of(c_u) <> v_g
                   or (select jsonb_build_array(end_reason, ended_at, hours_limit) from public.hunt_sessions where id = v_sid) is distinct from jsonb_build_array(r.want, v_from + interval '1 hour', null) end) then
        raise exception 'training-limits §7(d): the edge with % answered % (purse % -> %)', r, v, v_g, public.hr_purse_of(c_u); end if;
    end loop;
    if (select count(*) from public.player_ledger where user_id = c_u and intent like 'training\_fee:%') <> 1 then
      raise exception 'training-limits §7(d): an hour that ended the session was journalled as paid'; end if;
    if public.hr_training_section(c_u, 0)->'last_stop'->>'reason' is distinct from 'gold_out' then
      raise exception 'training-limits §7(d): the last stop reads %', public.hr_training_section(c_u, 0)->'last_stop'; end if;
    -- (e)
    perform public.hr_purse_move(c_u, 100000 - public.hr_purse_of(c_u), 0);
    update public.hunt_sessions set hours_limit = 1, stop_hours = null, stop_level = null, stop_reserve = null, ended_at = null, end_reason = null where id = v_sid;
    v := public.hr_training_hour(c_u, 0, v_sid, v_from + interval '1 hour', 0, 0, '{}'::jsonb);
    if v->'training'->>'paid' is distinct from 'true' or public.hr_purse_of(c_u) <> 100000 - v_fee then
      raise exception 'training-limits §7(e): with no limit the edge answered %', v; end if;
    v := public.hr_training_hour(c_u, 0, v_sid, v_from + interval '90 minutes', 0, 0, '{}'::jsonb);
    if v <> '{}'::jsonb then raise exception 'training-limits §7(e): a window that is no edge answered %', v; end if;
    raise exception using errcode = 'HR648', message = 'training-limits §7 complete - rolling back';
  exception when sqlstate 'HR648' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from auth.users where id = c_u)
     or exists (select 1 from public.hunt_sessions where user_id = c_u) then raise exception 'training-limits §7: the probe leaked a row'; end if;
  raise notice 'training-limits §7 OK: refused limits charge nothing, stored ones never move, and each ends the session at the hour''s edge';
end $chk$;
