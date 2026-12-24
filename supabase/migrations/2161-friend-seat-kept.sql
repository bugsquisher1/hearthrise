-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2161-friend-seat-kept.sql — A PLANNED MOVE NEVER TAKES A HERO OUT OF A PARTY WITH A FRIEND
--
-- STATUS: supabase/migration-notes/2161-friend-seat-kept.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. EDGE: none. CLIENT: either (`already_in_party` has its words: refusal-words.js, party.invitee_partied).
--
-- WHY. An own hero beside another account's keeps its seat until its player leaves (1238), and in town the invite says so. Out hunting, the same
--   invite was planned instead (1051), and the next Start took the hero out of the friend's party with no word to the friend. The same happened when
--   the plan was made first and the hero joined the friend after it.
-- WHAT. (1) hr_party_seat_own asks that question before it plans, so a hunting hero gets the answer one in town gets. (2) hr_company_seat_pending
--   asks it again before the seat moves: a hero seated with a friend since the plan stays there, and the plan, older than that seat, is dropped.
--   It answers `kept`, which no caller takes for a seat. A party of the account's own heroes only still gives the hero up, as before.
-- LOCKS: (2) takes the hero's own party row, which every caller already holds (hr_carry_on, hr_hunt_party_start, hr_party_pending_take) and
--   hr_party_drop took next.
-- No gold, item, XP or level moves. REVERSIBLE: the two passages out.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_party_seat_own(uuid,integer,integer)
-- splices: public.hr_company_seat_pending(uuid,integer)

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_party_seat_own(uuid,integer,integer)'::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_party_seat_own(uuid,integer,integer)'::regprocedure);
  c_was constant text := $o$  -- PLANNED IN: the joiner hunts now$o$;
  c_now constant text := $n$  -- FRIEND-SEAT (2161-friend-seat-kept.sql): a hero beside another account's is never planned out of that party; hunting or in town, one answer
  if v_tp is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_tp and m.user_id <> p_user) then
    return jsonb_build_object('ok', false, 'error', 'already_in_party'); end if;
  -- PLANNED IN: the joiner hunts now$n$;
begin
  if v_md5 = 'c9c1633492ffc95d99d4a5fa40a635a2' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'ddf3c8989c5234ecbf4355cf3641aebd' then raise exception 'FRIEND-SEAT: hr_party_seat_own is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, c_was, '')) <> length(c_was) then raise exception 'FRIEND-SEAT: hr_party_seat_own does not hold the edited lines exactly once'; end if;
  v_def := replace(v_def, c_was, c_now);
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_party_seat_own(uuid,integer,integer)'::regprocedure;
  if v_md5 is distinct from 'c9c1633492ffc95d99d4a5fa40a635a2' then raise exception 'FRIEND-SEAT: hr_party_seat_own came out as %, not the body reviewed', v_md5; end if;
end $mig$;

do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_company_seat_pending(uuid,integer)'::regprocedure), chr(13), '');
  v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_company_seat_pending(uuid,integer)'::regprocedure);
  c_was constant text := $o$  if v_target is null then
$o$;
  c_now constant text := $n$  -- FRIEND-SEAT (2161-friend-seat-kept.sql): seated with another account's hero since the plan was made: that seat is the newer choice, and the plan goes
  if v_own is not null then
    perform 1 from public.hunt_parties where id = v_own for update;
    if exists (select 1 from public.hunt_party_members m where m.party_id = v_own and m.user_id <> p_uid) then
      update public.hero_plans set party_with = null, updated_at = now() where user_id = p_uid and slot = p_slot;
      return 'kept';
    end if;
  end if;
  if v_target is null then
$n$;
begin
  if v_md5 = '748e22d916eaaf878cf91d7fc9a4630d' then return; end if;   -- a second apply changes nothing
  if v_md5 is distinct from 'e9eb35077c659db37191718d91a987c3' then raise exception 'FRIEND-SEAT: hr_company_seat_pending is not the body this file edits (md5 %); re-derive', v_md5; end if;
  if length(v_def) - length(replace(v_def, c_was, '')) <> length(c_was) then raise exception 'FRIEND-SEAT: hr_company_seat_pending does not hold the edited lines exactly once'; end if;
  v_def := replace(v_def, c_was, c_now);
  execute v_def;
  select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = 'public.hr_company_seat_pending(uuid,integer)'::regprocedure;
  if v_md5 is distinct from '748e22d916eaaf878cf91d7fc9a4630d' then raise exception 'FRIEND-SEAT: hr_company_seat_pending came out as %, not the body reviewed', v_md5; end if;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000216101'; v_b constant uuid := '000000c0-0000-4000-a000-000000216102';
  v jsonb; v_u uuid; v_friend uuid; v_h uuid; v_seat text;
begin
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'friend-seat probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'friend-seat: hr_create_character refused: %', v - 'envelope'; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'friend-seat: hr_create_character(1) refused: %', v - 'envelope'; end if;
    v_friend := public.hr_party_open(v_b, 0);
    perform public.hr_party_seat_into(v_friend, v_a, 1);
    -- (1) out hunting: refused, nothing planned
    v_h := public.hr_hunt_open_session(v_a, 1, (select g.hunt_id from public.hr_hunt_grounds g order by g.hunt_id limit 1), null, 0, null, null, now(), 0);
    v := public.hr_party_seat_own(v_a, 0, 1);
    if v->>'error' is distinct from 'already_in_party'
       or exists (select 1 from public.hero_plans hp where hp.user_id = v_a and hp.slot = 1 and hp.party_with is not null) then
      raise exception 'friend-seat: a hunting hero in a friend''s party answered %', v; end if;
    -- (2) the plan came first: home, the seat with the friend stands and the plan goes
    delete from public.hunt_sessions where id = v_h;
    insert into public.hero_plans as hp (user_id, slot, party_with) values (v_a, 1, 0) on conflict (user_id, slot) do update set party_with = 0;
    v_seat := public.hr_company_seat_pending(v_a, 1);
    if v_seat is distinct from 'kept' or public.hr_hunt_party_of(v_a, 1) is distinct from v_friend
       or exists (select 1 from public.hero_plans hp where hp.user_id = v_a and hp.slot = 1 and hp.party_with is not null) then
      raise exception 'friend-seat: a planned hero seated with a friend came out % in party %', v_seat, public.hr_hunt_party_of(v_a, 1); end if;
    -- control: once out of that party, the plan still seats it beside its own
    perform public.hr_party_drop(v_friend, v_a, 1);
    update public.hero_plans set party_with = 0 where user_id = v_a and slot = 1;
    v_seat := public.hr_company_seat_pending(v_a, 1);
    if v_seat is distinct from 'seated' or public.hr_hunt_party_of(v_a, 1) is distinct from public.hr_hunt_party_of(v_a, 0) then
      raise exception 'friend-seat: a planned hero in no party came out %', v_seat; end if;
    raise exception 'FRIEND-SEAT-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'FRIEND-SEAT-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
