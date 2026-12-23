-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1707-party-closed-while-waiting.sql: AN INVITE, A SEAT OR A LEAVE THAT WAITED BEHIND A CLOSING PARTY
--
-- STATUS: supabase/migration-notes/1707-party-closed-while-waiting.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name. After 1706-party-invite-cancel.sql.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-247.
--
-- WHY (the S-247 safety review, 2026-12-23). Cancel Invitation, Leave and Disband can close a party. An invite sent at that instant had read the party
--   as open, waited for its row, wrote its invitation into the closed party and answered "invited": the invited player never saw it (46 of 60 tries).
--   A hero of the account's own added at that instant was seated in the closed party the same way. A Leave in the same place broke on an empty leader.
-- WHAT. All three look again once they hold the party's row. An invite whose party closed, or whose hero is no longer in it, is that hero's first invite: it
--   opens a new party, under the same hunt check. Adding an own hero does the same. If the hero sits in another party by then, both answer no_party. A Leave answers no_party.
-- LOCKS: as before, the party's row first and the hero's hunt after. The second row is the one this call just made, which nobody else can hold.
-- EDGE: none. CLIENT: either. REVERSIBLE: the two passages out.
-- ════════════════════════════════════════════════════════════════════════

-- splices: public.hr_party_seat_own(uuid,integer,integer)
-- splices: public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)
-- splices: public.hr_hunt_party_leave(integer,uuid)

-- ── §1 THE SPLICES: each function pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare f record; r record; v_def text; v_md5 text; v_pre text;
begin
  -- hr_party_invite_core has two bases: 1684's (the contact picks, its place in the chain) and the body before 1684 (alt), which a replay of
  -- the carry-on files lays again without 1684 (tests/carry-on.mjs CO-APPLY). The same lines splice either; each comes out as its own reviewed md5.
  for f in select * from (values
    ('public.hr_party_seat_own(uuid,integer,integer)', '586e5ba2ca97bddd64e0e7372aec3c0e', 'ddf3c8989c5234ecbf4355cf3641aebd', null, null),
    ('public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)', '0b0c53f1da35d6dcc3702cd5929e243d', '46e548ab28708ff3efd574e0cfc95e9f',
     '30e065b396f501abe1419ba798e50dbc', '20e50137304952d494be11c6a8ae465a'),
    ('public.hr_hunt_party_leave(integer,uuid)', 'd1022ba9ddb57929df55a54148616df6', '596eac3e164745e8075db687e37a811e', null, null)) q(sig, pre, post, alt_pre, alt_post) loop
    select replace(pg_get_functiondef(p.oid), chr(13), ''), md5(replace(p.prosrc, chr(13), '')) into v_def, v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    continue when v_md5 = f.post or v_md5 = f.alt_post;   -- a second apply changes nothing
    v_pre := v_md5;
    if v_md5 is distinct from f.pre and v_md5 is distinct from f.alt_pre then raise exception 'PARTY-CLOSED: % is not the body this file edits (md5 %); re-derive', f.sig, v_md5; end if;
    for r in select * from (values
      ('public.hr_party_seat_own(uuid,integer,integer)',
       $o$    select * into v_p from public.hunt_parties where id = v_pid for update;
    if (select count(*)$o$,
       $n$    select * into v_p from public.hunt_parties where id = v_pid for update;
    -- PARTY-CLOSED (1707-party-closed-while-waiting.sql): the party closed, or this hero left it, while this waited for its row: as a hero with no party
    if v_p.closed_at is not null or not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_user and m.slot = p_slot) then
      if public.hr_hunt_party_of(p_user, p_slot) is not null then return jsonb_build_object('ok', false, 'error', 'no_party'); end if;
      v_pid := null;
    elsif (select count(*)$n$),
      ('public.hr_party_invite_core(uuid,integer,uuid,integer,text,uuid)',
       $o$    select * into v_p from public.hunt_parties where id = v_pid for update;
    -- A FULL PARTY makes room$o$,
       $n$    select * into v_p from public.hunt_parties where id = v_pid for update;
    -- PARTY-CLOSED (1707-party-closed-while-waiting.sql): the party closed, or this hero left it, while the invite waited for its row: the first invite again
    if v_p.closed_at is not null or not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_uid and m.slot = p_slot) then
      if public.hr_hunt_party_of(p_uid, p_slot) is not null then return jsonb_build_object('ok', false, 'error', 'no_party'); end if;
      if (public.hr_hunt_lock(p_uid, p_slot)).id is not null then return jsonb_build_object('ok', false, 'error', 'hunt_open'); end if;
      v_pid := public.hr_party_open(p_uid, p_slot);
      select * into v_p from public.hunt_parties where id = v_pid for update;
    end if;
    -- A FULL PARTY makes room$n$),
      ('public.hr_hunt_party_leave(integer,uuid)',
       $o$  select * into v_p from public.hunt_parties where id = v_pid for update;
$o$,
       $n$  select * into v_p from public.hunt_parties where id = v_pid for update;
  -- PARTY-CLOSED (1707-party-closed-while-waiting.sql): the party closed, or this hero left it, while this waited for its row
  if v_p.closed_at is not null or not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid and m.slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
$n$)) q(sig, was, now) where q.sig = f.sig loop
      if (length(v_def) - length(replace(v_def, r.was, ''))) <> length(r.was) then
        raise exception 'PARTY-CLOSED: % does not hold this line exactly once: %', f.sig, left(r.was, 80); end if;
      v_def := replace(v_def, r.was, r.now);
    end loop;
    execute v_def;
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = f.sig::regprocedure;
    if v_md5 is distinct from (case when v_pre = f.alt_pre then f.alt_post else f.post end) then
      raise exception 'PARTY-CLOSED: % came out as %, not the body reviewed', f.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every fixture rolled back ──
-- One session can't wait on itself, so what runs here is each function's plain path, on both sides of the new lines: an invite with no party and with one, an
-- own seat, a Leave, a Leave from no party. The closing party itself is raced on two connections by tests/party-close-race.mjs, on the bodies pinned above.
do $chk$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-000000170701'; v_b constant uuid := '000000c0-0000-4000-a000-000000170702';
  v jsonb; v_u uuid; v_old uuid;
begin
  begin
    foreach v_u in array array[v_a, v_b] loop
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-closed probe') on conflict (user_id) do nothing;
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-closed: hr_create_character refused: %', v - 'envelope'; end if;
    end loop;
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    v := public.hr_party_invite_core(v_a, 0, v_b, 0, 'hunt_party_invite', gen_random_uuid());
    v_old := public.hr_hunt_party_of(v_a, 0);
    if v->>'ok' is distinct from 'true' or v_old is null
       or (select count(*) from public.hunt_party_invites i where i.to_user = v_b and i.party_id = v_old) <> 1 then
      raise exception 'party-closed: a first invite answered % (party %)', v, v_old; end if;
    v := public.hr_party_invite_core(v_a, 0, v_b, 0, 'hunt_party_invite', gen_random_uuid());
    if v->>'ok' is distinct from 'true' or public.hr_hunt_party_of(v_a, 0) is distinct from v_old then
      raise exception 'party-closed: an invite from an open party left it: %', v; end if;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-closed: hr_create_character(1) refused: %', v - 'envelope'; end if;
    v := public.hr_party_seat_own(v_a, 0, 1);
    if v->>'ok' is distinct from 'true' or public.hr_hunt_party_of(v_a, 1) is distinct from v_old then
      raise exception 'party-closed: an own hero was not seated in the open party: %', v; end if;
    v := public.hr_hunt_party_leave(1, gen_random_uuid());
    if v->>'ok' is distinct from 'true' or public.hr_hunt_party_of(v_a, 1) is not null or public.hr_hunt_party_of(v_a, 0) is distinct from v_old then
      raise exception 'party-closed: a Leave answered %', v; end if;
    v := public.hr_hunt_party_leave(1, gen_random_uuid());
    if v->>'error' is distinct from 'no_party' then raise exception 'party-closed: a Leave from no party answered %', v; end if;
    raise exception 'PARTY-CLOSED-PROBE-ROLLBACK';
  exception when raise_exception then
    if sqlerrm <> 'PARTY-CLOSED-PROBE-ROLLBACK' then raise; end if;
  end;
end $chk$;
