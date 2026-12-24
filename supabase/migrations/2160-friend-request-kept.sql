-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2160-friend-request-kept.sql — A FULL FRIENDS LIST NO LONGER LOSES THE REQUEST
--
-- STATUS: supabase/migration-notes/2160-friend-request-kept.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. EDGE: none. CLIENT: either (the answer is the same `too_many`).
--
-- WHY. Accept took the request away first and looked at the list's 200 after. A refusal that is returned keeps what was written before it, so the
--   player read that the list was full, made room, and had nothing left to accept.
-- WHAT. hr_friend_answer looks at the count before it takes the request, as hr_friend_request already does. Decline is untouched: it works on a
--   full list and takes the request away.
-- No gold, item, XP or level moves. REVERSIBLE: the count back under the delete.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_friend_answer(text,boolean)

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_friend_answer(text,boolean)'::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_friend_answer(text,boolean)'::regprocedure);
  c_was constant text := $o$  delete from public.friend_requests where (from_id = v_t and to_id = v_uid) or (from_id = v_uid and to_id = v_t);
  if p_accept then
    if public.hr_social_blocked(v_uid, v_t) then return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
    if (select count(*) from public.friend_links where user_lo = v_uid or user_hi = v_uid) >= 200 then
      return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
$o$;
  c_now constant text := $n$  -- FRIEND-KEPT (2160-friend-request-kept.sql): a full list refuses before the request goes, so it can be accepted once there is room
  if p_accept and (select count(*) from public.friend_links where user_lo = v_uid or user_hi = v_uid) >= 200 then
    return jsonb_build_object('ok', false, 'error', 'too_many'); end if;
  delete from public.friend_requests where (from_id = v_t and to_id = v_uid) or (from_id = v_uid and to_id = v_t);
  if p_accept then
    if public.hr_social_blocked(v_uid, v_t) then return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
$n$;
begin
  if v_md5 = 'be8bbc25eaa21d2e92951ad213c219e7' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from '81ca88883c6e0f051fd8c96318b9bec4' then raise exception 'FRIEND-KEPT: hr_friend_answer is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, c_was, '')) <> length(c_was) then raise exception 'FRIEND-KEPT: hr_friend_answer does not hold the edited lines exactly once'; end if;
  v_def := replace(v_def, c_was, c_now);
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_friend_answer(text,boolean)'::regprocedure;
  if v_md5 is distinct from 'be8bbc25eaa21d2e92951ad213c219e7' then raise exception 'FRIEND-KEPT: hr_friend_answer came out as %, not the body reviewed', v_md5; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000216001'; v_b constant uuid := '000000c0-0000-4000-a000-000000216002';
  v jsonb; v_u uuid;
begin
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'friend-kept probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'friend-kept: hr_create_character refused: %', v - 'envelope'; end if;
    end loop;
    insert into auth.users (id) select ('000000c0-0000-4000-b000-' || lpad(n::text, 12, '0'))::uuid from generate_series(1, 200) n on conflict (id) do nothing;
    insert into public.friend_links (user_lo, user_hi)
      select least(v_b, x.id), greatest(v_b, x.id) from (select ('000000c0-0000-4000-b000-' || lpad(n::text, 12, '0'))::uuid as id from generate_series(1, 200) n) x;
    insert into public.friend_requests (from_id, to_id) values (v_a, v_b);
    -- (signed in as B, the last one made)
    v := public.hr_friend_answer(v_a::text, true);
    if v->>'error' is distinct from 'too_many' or not exists (select 1 from public.friend_requests where from_id = v_a and to_id = v_b) then
      raise exception 'friend-kept: Accept on a full list answered % and the request is %', v,
        case when exists (select 1 from public.friend_requests where from_id = v_a and to_id = v_b) then 'there' else 'gone' end; end if;
    delete from public.friend_links where user_lo = least(v_b, '000000c0-0000-4000-b000-000000000001'::uuid)
                                      and user_hi = greatest(v_b, '000000c0-0000-4000-b000-000000000001'::uuid);
    v := public.hr_friend_answer(v_a::text, true);
    if v->>'state' is distinct from 'friends' or not public.hr_social_friends(v_a, v_b)
       or exists (select 1 from public.friend_requests where from_id = v_a and to_id = v_b) then
      raise exception 'friend-kept: Accept with room again answered %', v - 'person'; end if;
    -- a full list still declines
    delete from public.friend_links where user_lo = least(v_a, v_b) and user_hi = greatest(v_a, v_b);
    insert into public.friend_links (user_lo, user_hi) values (least(v_b, '000000c0-0000-4000-b000-000000000001'::uuid), greatest(v_b, '000000c0-0000-4000-b000-000000000001'::uuid));
    insert into public.friend_requests (from_id, to_id) values (v_a, v_b);
    v := public.hr_friend_answer(v_a::text, false);
    if v->>'state' is distinct from 'declined' or exists (select 1 from public.friend_requests where from_id = v_a and to_id = v_b) then
      raise exception 'friend-kept: Decline on a full list answered %', v - 'person'; end if;
    raise exception 'FRIEND-KEPT-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'FRIEND-KEPT-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
