-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1122-whisper-key.sql — ONE WHISPER A KEY: A RESENT LINE NEVER STANDS TWICE
--   (lane/qa13-server2, backend-architect, 2026-12-03; QA pass 13. The Global, party and clan half is folded into 1041-social-clans.sql.)
--
-- STATUS: supabase/migration-notes/1122-whisper-key.sql.json (STAGED until the Coordinator applies it).
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- hr_whisper_send took no key: a line the server stored, its answer lost, was sent again by the player and stood twice. Every other press
-- asks again under one key (src/session/press-keys.js).
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- hr_whisper_send(p_slot, p_target, p_body, p_idem default null)   RESTATED WHOLE from the chain's body (§0 pins it; WHISPER-KEY marks the
--   change), the three-argument verb dropped, the grants and the one baseline row re-made. The line's id is derived from the key, the
--   account, the recipient and the words in a five minute step (hr_chat_key_ids): the press asked again answers the line standing, by
--   primary key, before the mute, the budget and the block. Other words, another recipient or another account under the key are a line of
--   their own. No key: a line each, as before. Nothing is stored for a key, so nothing grows.
--
-- ── CONCURRENCY / EXPLOIT / COST ───────────────────────────────────────────
-- Two asks of one press at once: the second waits on the first's budget row (hr_rate_ok's upsert) and reads the line behind it; the primary
-- key holds under both. The client names no id: md5 of server-held facts and its own key, read only beside its own from_id. A resend inside
-- the step costs one primary-key read and no token, and writes nothing. No new verb, column, table, policy or realtime message.
--
-- EDGE: none. CLIENT: src/social/whispers.js sends p_idem (src/session/press-keys.js resends it). A page of before this file sends none.
-- ORDER: 1122 in its name, after 1041-social-clans.sql (hr_chat_key_ids) and 2027-03-13-gm-tools.sql (the body §0 pins).
-- After apply: live-hash-drift --live --write (hr_whisper_send's signature and body, hr_chat_key_ids). restore-census unchanged.
-- REVERSIBLE: drop the four-argument verb, restate 2027-03-13-gm-tools.sql's, its grants and its baseline row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_chat_key_ids(uuid,uuid,text,text)') is null then
    raise exception 'PRECONDITION: apply 1041-social-clans.sql first (hr_chat_key_ids)'; end if;
  if to_regprocedure('public.hr_whisper_send(integer,text,text,uuid)') is null then
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_whisper_send(integer,text,text)');
    if v_md5 is distinct from '8743d1fd30917c4379d494a002cad24c' then
      raise exception 'PIN: hr_whisper_send(integer,text,text) is not 2027-03-13-gm-tools.sql''s image: md5 % - another file moved it; re-derive', v_md5; end if;
  end if;
end $mig$;

-- ── §1 THE VERB ──────────────────────────────────────────────────────────────
drop function if exists public.hr_whisper_send(integer, text, text);
create or replace function public.hr_whisper_send(p_slot integer, p_target text, p_body text, p_idem uuid default null)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $function$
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
  insert into public.chat_whispers (id, from_id, from_slot, from_name, from_level, from_weapon, from_role, to_id, to_name, body)
  values (coalesce(v_ids[1], gen_random_uuid()), v_uid, p_slot, left(public.hr_character_name(v_uid, p_slot), 24), public.hr_level_of(v_uid, p_slot),
          public.hr_hunt_weapon_of(v_uid, p_slot), public.hr_chat_role_pick(v_uid, p_slot),
          v_to, left(public.hr_character_name(v_to, coalesce(v_to_slot, 0)), 24), v_body)
  returning * into v_row;
  return jsonb_build_object('ok', true, 'line', public.hr_whisper_row(v_row));
end $function$;
revoke execute on function public.hr_whisper_send(integer, text, text, uuid) from public, anon, service_role;
grant execute on function public.hr_whisper_send(integer, text, text, uuid) to authenticated;
update public.hr_client_rpc_baseline set identity_args = 'p_slot integer, p_target text, p_body text, p_idem uuid'
 where grantee = 'authenticated' and proname = 'hr_whisper_send';

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) one hr_whisper_send, authenticated's alone, its baseline row; nobody but the owner derives an id
-- (b) the same press twice is one line and the same answer, the budget spent dry; a new key over it is rate_limited
-- (c) other words, another recipient and another account under the key are lines of their own; no key is a line each
do $chk$
declare
  c_a constant uuid := '000000c0-0000-4000-a000-00003e15e001';
  c_b constant uuid := '000000c0-0000-4000-a000-00003e15e002';
  c_c constant uuid := '000000c0-0000-4000-a000-00003e15e003';
  k   constant uuid := '000000c0-0000-4000-b000-00003e15e001';
  v jsonb; v2 jsonb; v_u text; v_n int;
begin
  -- (a)
  if (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'hr_whisper_send') <> 1
     or not has_function_privilege('authenticated', 'public.hr_whisper_send(integer,text,text,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_whisper_send(integer,text,text,uuid)', 'execute')
     or (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_whisper_send'
          and identity_args = pg_get_function_identity_arguments('public.hr_whisper_send(integer,text,text,uuid)'::regprocedure)) <> 1 then
    raise exception 'whisper-key §4(a): the verb, its grants or its baseline row'; end if;
  if has_function_privilege('authenticated', 'public.hr_chat_key_ids(uuid,uuid,text,text)', 'execute') then
    raise exception 'whisper-key §4(a): a client derives a line''s id'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_u in array array[c_a::text, c_b::text, c_c::text] loop
      insert into auth.users (id) values (v_u::uuid) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u::uuid, 'whisper-key §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'whisper-key §4-harness: hr_create_character refused: %', v; end if;
    end loop;
    delete from public.hr_rate_counters where user_id in (c_a, c_b, c_c);
    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_whisper_send(0, c_b::text, 'zq one line', k);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'whisper-key §4(b)-harness: the line answered %', v; end if;
    update public.hr_rate_counters set n = 100000, window_start = now() where user_id = c_a;
    v2 := public.hr_whisper_send(0, c_b::text, ' zq  one line ', k);
    if v2 is distinct from (v || jsonb_build_object('replayed', true)) or (select count(*) from public.chat_whispers w where w.from_id = c_a) <> 1 then
      raise exception 'whisper-key §4(b): the same press answered % (first %)', v2, v; end if;
    v2 := public.hr_whisper_send(0, c_b::text, 'zq one line', gen_random_uuid());
    if v2->>'error' is distinct from 'rate_limited' then raise exception 'whisper-key §4(b): a new key over the budget answered %', v2; end if;
    -- (c)
    delete from public.hr_rate_counters where user_id = c_a;
    v2 := public.hr_whisper_send(0, c_b::text, 'zq other words', k);
    if coalesce(v2->>'ok', '') <> 'true' or v2->'line'->>'id' is not distinct from v->'line'->>'id' then raise exception 'whisper-key §4(c): other words answered %', v2; end if;
    v2 := public.hr_whisper_send(0, c_c::text, 'zq one line', k);
    if coalesce(v2->>'ok', '') <> 'true' or v2->'line'->>'id' is not distinct from v->'line'->>'id' then raise exception 'whisper-key §4(c): another recipient answered %', v2; end if;
    v2 := public.hr_whisper_send(0, c_b::text, 'zq no key'); v2 := public.hr_whisper_send(0, c_b::text, 'zq no key');
    if (select count(*) from public.chat_whispers w where w.from_id = c_a and w.body = 'zq no key') <> 2 then raise exception 'whisper-key §4(c): a line without a key was folded'; end if;
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    v2 := public.hr_whisper_send(0, c_b::text, 'zq one line', k);
    if coalesce(v2->>'ok', '') <> 'true' or v2->'line'->>'id' is not distinct from v->'line'->>'id' then raise exception 'whisper-key §4(c): another account under the key answered %', v2; end if;
    raise exception using errcode = 'HR122', message = 'whisper-key §4 complete - rolling back';
  exception when sqlstate 'HR122' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  select count(*) into v_n from public.chat_whispers where from_id in (c_a, c_b, c_c);
  if v_n <> 0 or exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c)) then raise exception 'whisper-key §4: a probe row outlived the check'; end if;
end $chk$;
