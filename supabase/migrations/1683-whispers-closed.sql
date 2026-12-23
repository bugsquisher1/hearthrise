-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1683-whispers-closed.sql — A WHISPER REACHES A PLAYER ONLY IF THEIR "WHISPERS FROM" LETS THE SENDER THROUGH, OR IT IS AN ANSWER.
--
-- STATUS: supabase/migration-notes/1683-whispers-closed.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-233.
-- ORDER: after 1682-contact-picks.sql (hr_contact_ok, account_contact) and 1122-whisper-key.sql (hr_whisper_send's image).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
--   hr_whisper_send   the same verb, arguments, answer and grants; one more refusal, whispers_closed, and nothing else moves. It is asked after the
--                     block, admission and Game Master checks (they win, and still say `unavailable`) and after a repeated press is answered with the
--                     line it already made; before the line is stored, so nothing is pushed, kept or shown to anyone.
--   THE ANSWER        a player who set friends or nobody can still be answered: a sender they whispered to in the last 24 hours gets through, and
--                     every whisper they send that sender starts the 24 hours again. A block ends it at once.
--   A refused press still spends the sender's own whisper budget (5 in 10 seconds, 20 a minute), as every other refusal of this verb does.
--   THE GAME MASTER   whispers to nobody and is whispered to by nobody (2027-03-13-gm-tools.sql, hr_whisper_zgm_gate), so there is nothing to let
--                     through here; a word from the game is the System line (hr_gm_say).
--
-- WHAT IT TELLS THE SENDER: that this player is not taking their whispers. Never which pick, and the same word for friends and nobody.
-- CONCURRENCY: one plain read, no lock. A line that passed before a pick was saved stands. A second apply is byte-identical.
-- EXPLOIT SURFACE: no new verb, argument, grant or table; the verb refuses more than before and never less.
-- COST: one read by primary key a whisper. Only a sender the pick shuts out costs a second, by chat_whispers_from (that player's own lines of one day).
-- EDGE: none. CLIENT: either order; without the word in refusal-words.js the refusal reads as the plain fallback.
-- REVERSIBLE: re-run 1122-whisper-key.sql's hr_whisper_send.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN: the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_contact_ok(uuid,uuid,text)') is null then raise exception 'PRECONDITION: apply 1682-contact-picks.sql first'; end if;
  if to_regclass('public.chat_whispers_from') is null then raise exception 'PRECONDITION: the index chat_whispers_from (2026-10-25-social.sql) is absent'; end if;
  v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure('public.hr_whisper_send(integer,text,text,uuid)'));
  if v_md5 is null or v_md5 not in ('22b536fdbddda32bad54ae93884c5be5', '53bcc5dee5cc5e891168fffa5361a83c') then
    raise exception 'PIN: hr_whisper_send is not the body this file restates (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE VERB, restated whole from the replayed chain; the only lines added are WHISPERS-CLOSED's ──
CREATE OR REPLACE FUNCTION public.hr_whisper_send(p_slot integer, p_target text, p_body text, p_idem uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_uid uuid := auth.uid(); v_to uuid; v_to_slot int; v_body text; v_fault text; v_row public.chat_whispers%rowtype; v_until timestamptz;
  v_ids uuid[];
begin
  -- SOCIAL-PASS: the 2026-10-27 body; the line is stamped with the sending hero and the hero the target names.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  perform public.hr_access_check();
  -- WHISPER-KEY (1122-whisper-key.sql): ONE LINE A KEY. The line this press already made (its answer was lost) is the answer, before
  -- anything can refuse it: its id is this key, this account, this recipient and these words (hr_chat_key_ids, 1041-social-clans.sql).
  v_ids := public.hr_chat_key_ids(v_uid, p_idem, lower(btrim(coalesce(p_target, ''))), public.hr_chat_clean(p_body));
  select * into v_row from public.chat_whispers w where w.id = any (v_ids) and w.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row(v_row), 'replayed', true); end if;
  -- GM-TOOLS (2027-03-13-gm-tools.sql): a mute says so; hr_whisper_zgm_gate is the second lock. The Game Master reads as unavailable.
  v_until := public.hr_chat_muted_until(v_uid);
  if v_until is not null then return jsonb_build_object('ok', false, 'error', 'muted', 'until', v_until); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  v_body := public.hr_chat_clean(p_body);
  v_fault := public.hr_chat_body_fault(v_body);
  if v_fault is not null then return jsonb_build_object('ok', false, 'error', v_fault); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  if not public.hr_rate_ok(v_uid, 'whisper:burst', 5, interval '10 seconds') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not public.hr_rate_ok(v_uid, 'whisper:send', 20, interval '1 minute') then
    return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select t.target_user, t.target_slot into v_to, v_to_slot from public.hr_social_target(p_target) t;
  if v_to is null then return jsonb_build_object('ok', false, 'error', 'no_player'); end if;
  if v_to = v_uid then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if public.hr_social_blocked(v_uid, v_to) or not public.hr_admitted(v_to) or public.hr_gm_walled(v_to) then
    return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
  -- (one press asked twice at once: the second waited on the first's budget row, so it reads that line here)
  select * into v_row from public.chat_whispers w where w.id = any (v_ids) and w.from_id = v_uid limit 1;
  if found then return jsonb_build_object('ok', true, 'line', public.hr_whisper_row(v_row), 'replayed', true); end if;
  -- WHISPERS-CLOSED (1683-whispers-closed.sql): who the receiver lets whisper to them. Someone they whispered to in the last 24 hours may answer.
  if not public.hr_contact_ok(v_uid, v_to, 'whispers')
     and not exists (select 1 from public.chat_whispers w where w.from_id = v_to and w.to_id = v_uid and w.created_at > now() - interval '24 hours') then
    return jsonb_build_object('ok', false, 'error', 'whispers_closed'); end if;
  insert into public.chat_whispers (id, from_id, from_slot, from_name, from_level, from_weapon, from_role, to_id, to_name, body)
  values (coalesce(v_ids[1], gen_random_uuid()), v_uid, p_slot, left(public.hr_character_name(v_uid, p_slot), 24), public.hr_level_of(v_uid, p_slot),
          public.hr_hunt_weapon_of(v_uid, p_slot), public.hr_chat_role_pick(v_uid, p_slot),
          v_to, left(public.hr_character_name(v_to, coalesce(v_to_slot, 0)), 24), v_body)
  returning * into v_row;
  return jsonb_build_object('ok', true, 'line', public.hr_whisper_row(v_row));
end $function$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), executed and rolled back ──
-- (a) the verb is a player's alone, as it was; (b) everyone: a stranger; friends: a friend, no stranger; nobody: no friend; a refused line leaves no
-- row; (c) the answer inside 24 hours and not after; (d) a block still says `unavailable`; a repeated press reads its line after the pick closed.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000168301'; v_b constant uuid := '000000c0-0000-4000-a000-000000168302';
  k constant uuid := '000000c0-0000-4000-b000-000000168301';
  v_u uuid; v jsonb; v_first jsonb; v_n int;
begin
  -- (a)
  if not has_function_privilege('authenticated', 'public.hr_whisper_send(integer,text,text,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_whisper_send(integer,text,text,uuid)', 'execute') then raise exception 'whispers-closed §2(a): the verb''s grants'; end if;
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_u, 'Probe ' || right(v_u::text, 1)) on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'whispers-closed probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'whispers-closed: hr_create_character refused: %', v; end if;
    end loop;
    delete from public.hr_rate_counters where user_id in (v_a, v_b);
    -- (b), A whispers to B
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v_first := public.hr_whisper_send(0, v_b::text, 'zq open', k);
    if v_first->>'ok' is distinct from 'true' then raise exception 'whispers-closed §2(b): everyone refused a stranger: %', v_first; end if;
    insert into public.account_contact (user_id, whispers) values (v_b, 'friends');
    v := public.hr_whisper_send(0, v_b::text, 'zq stranger', gen_random_uuid());
    if v is distinct from '{"ok": false, "error": "whispers_closed"}'::jsonb then raise exception 'whispers-closed §2(b): friends, a stranger read %', v; end if;
    insert into public.friend_links (user_lo, user_hi) values (v_a, v_b);
    v := public.hr_whisper_send(0, v_b::text, 'zq friend', gen_random_uuid());
    if v->>'ok' is distinct from 'true' then raise exception 'whispers-closed §2(b): friends, a friend read %', v; end if;
    update public.account_contact set whispers = 'nobody' where user_id = v_b;
    v := public.hr_whisper_send(0, v_b::text, 'zq nobody', gen_random_uuid());
    select count(*) into v_n from public.chat_whispers w where w.from_id = v_a;
    if v->>'error' is distinct from 'whispers_closed' or v_n <> 2 then raise exception 'whispers-closed §2(b): nobody, a friend read %, with % lines kept', v, v_n; end if;
    -- (d) the press already made
    delete from public.hr_rate_counters where user_id = v_a;
    v := public.hr_whisper_send(0, v_b::text, 'zq open', k);
    if v is distinct from (v_first || jsonb_build_object('replayed', true)) then raise exception 'whispers-closed §2(d): the press already made read %', v; end if;
    -- (c) B whispered to A: 25 hours ago, then an hour ago
    insert into public.chat_whispers (from_id, from_slot, from_name, from_level, to_id, to_name, body, created_at) values (v_b, 0, 'Probe 2', 1, v_a, 'Probe 1', 'zq old', now() - interval '25 hours');
    v := public.hr_whisper_send(0, v_b::text, 'zq late', gen_random_uuid());
    if v->>'error' is distinct from 'whispers_closed' then raise exception 'whispers-closed §2(c): an answer 25 hours later read %', v; end if;
    insert into public.chat_whispers (from_id, from_slot, from_name, from_level, to_id, to_name, body, created_at) values (v_b, 0, 'Probe 2', 1, v_a, 'Probe 1', 'zq new', now() - interval '1 hour');
    v := public.hr_whisper_send(0, v_b::text, 'zq answer', gen_random_uuid());
    if v->>'ok' is distinct from 'true' then raise exception 'whispers-closed §2(c): an answer an hour later read %', v; end if;
    -- (d) a block wins, over the pick and over the answer
    insert into public.chat_blocks (blocker_id, blocked_id) values (v_b, v_a);
    v := public.hr_whisper_send(0, v_b::text, 'zq blocked', gen_random_uuid());
    if v->>'error' is distinct from 'unavailable' then raise exception 'whispers-closed §2(d): across a block the answer read %', v; end if;
    raise exception using errcode = 'HR683', message = 'whispers-closed self-check complete - rolling back';
  exception when sqlstate 'HR683' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_a, v_b)) or exists (select 1 from public.chat_whispers where from_id in (v_a, v_b)) then
    raise exception 'whispers-closed: a probe row leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice '1683-whispers-closed: a whisper asks its receiver''s pick, an answer gets through for a day, blocks win; all green';
end $chk$;
