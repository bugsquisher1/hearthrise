-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1232-party-join-with.sql — HUNT WITH A FRIEND IN ONE INVITE AND ONE JOIN (claude/project-thread-pkj7c7, 2026-12-13;
--   the owner's vision: "I log in and either group up with my friends or create my own party"; Steam EA fit bar C7, January "make it fit").
--
-- STATUS: supabase/migration-notes/1232-party-join-with.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §5 self-check.
--
-- THE BUG (played on the local world, set/v0.3.10, two accounts at Level 5 with their recruited fours): every account hunts as a four,
--   so from Level 5 every company is a FULL party. A friend's "Invite to party" read "Party full" (hr_party_invite_core: party_full), and
--   the friend's Join was refused "Already in a party" (hr_party_join_for: already_in_party). Grouping two of each took about twelve
--   presses in three windows: the host removed two heroes (two armed presses each), the friend left their own party, joined, made a
--   second hero leave the company's party, then invited it by a right-click. The host's removed heroes sat alone in town, and after the
--   friend left, Bring could not pull them back (hr_party_seat_own: already_in_party).
-- THE RULE (design call, this lane): a friend's invite is always sendable from your own company; the friend joins with their share of
--   the four in ONE press; the host's newest seats step out to make room and keep together as a party of their own, so nobody idles
--   alone; afterwards one Bring regroups a company. Seats split by account, never by a client number.
-- THE CONTRACT:
--   hr_party_invite_core (internal; under hr_hunt_party_invite / _invite_player):  CHANGED. A full party no longer refuses an invite to
--     ANOTHER account while the inviter's account holds a seat that may step out (any of its seats but the leader's and the inviter's
--     own). A full party out hunting refuses `party_hunting` (room is made in town only). Everything else is as it was.
--   hr_hunt_party_join_with(p_slot int, p_invite uuid, p_bring int[], p_idem uuid) -> { ok, party, joined, stepped_out, envelopes }  NEW,
--     `authenticated` only. Accepts the invite to the caller's hero `p_slot` and seats it with up to three more of the caller's OWN heroes
--     (`p_bring`, slots, distinct, never p_slot). Each joining hero must be in town (hunt_open, named) and in no party or in a party of the
--     caller's account only (its company, which it leaves; a party with another account refuses already_in_party, named). When the seats
--     do not fit, the INVITER's account's newest seats (never the leader, never the inviter's hero) step out, the party in town only
--     (party_hunting), and two or more of them are seated together in a new party led by the first of them; each hears a 'room' notice
--     (party_notices kind NEW). Refusals also: not_signed_in, bad_slot, bad_idem, bad_bring, no_invite, invite_expired, no_character,
--     already_member, unavailable (a block with any member), party_full (no room even after every possible step-out), rate_limited; each
--     journalled by hr_note_rejection. Idempotent on p_idem (hr_intent_replay). The answer carries each joined hero's envelope
--     (`envelopes` by slot, rule 11).
--   hr_party_seat_own (internal; under hr_hunt_party_invite_own and the company's Bring):  CHANGED. An own hero sitting in a party of the
--     caller's own heroes only, out of any hunt (that party not hunting), is moved: it steps out of that party (its lead passes, a party
--     left alone closes) and takes the seat. A hero in a party with another account still refuses already_in_party.
--   party_notices.kind check: + 'room'.
-- EXPLOIT SURFACE DELTA: seats only. No gold, item, XP, stamina or price moves; no value crosses accounts. A caller can only move its OWN
--   heroes (every joining slot is v_uid's; the invite must name the caller's hero), and the only other account's rows it touches are the
--   inviter's seats that step out, which the inviter offered by sending the invite to this account; never the leader, never the inviter's
--   hero, never mid-hunt. A forged invite id, slot list or another account's invite is refused before any write. Pre-EA Security row S-109.
-- COST: a handful of indexed reads and at most eight seat writes per press; never on the settle path.
-- REVERSIBLE: drop function public.hr_hunt_party_join_with(integer, uuid, integer[], uuid); restore hr_party_invite_core and
--   hr_party_seat_own from 2026-10-28-party-flow.sql / 1051-company-start.sql bodies; restore the kind check without 'room'.
-- ════════════════════════════════════════════════════════════════════════

-- ── §1 THE NOTICE KIND ───────────────────────────────────────────────────────
alter table public.party_notices drop constraint if exists party_notices_kind_check;
alter table public.party_notices add constraint party_notices_kind_check
  check (kind in ('declined', 'removed', 'disbanded', 'left', 'dropped', 'ground_warn', 'lead', 'room'));

-- ── §2 WHO MAY STEP OUT, AND THE INVITE ─────────────────────────────────────
-- The seats of `p_user`'s account in party `p_party` that may step out for a friend: every one but the leader's and (p_user, p_slot).
-- Newest seat first: the order they step out in.
create or replace function public.hr_party_room_seats(p_party uuid, p_user uuid, p_slot integer)
returns table (user_id uuid, slot integer, seat integer) language sql stable set search_path = public, pg_catalog as $$
  -- PARTY-JOIN-WITH (1232-party-join-with.sql)
  select m.user_id, m.slot, m.seat from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id
   where m.party_id = p_party and m.user_id = p_user and m.slot is distinct from p_slot
     and not (m.user_id = p.leader_user and m.slot = p.leader_slot)
   order by m.seat desc
$$;
revoke all on function public.hr_party_room_seats(uuid, uuid, integer) from public, anon, authenticated, service_role;

create or replace function public.hr_party_invite_core(p_uid uuid, p_slot integer, p_t_user uuid, p_t_slot integer, p_verb text, p_idem uuid)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- PARTY-JOIN-WITH (1232-party-join-with.sql): a full company invites a friend; the room is made when the friend joins.
declare
  c_max_open constant int := 8;
  v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype;
begin
  if not exists (select 1 from public.player_state where user_id = p_uid and slot = p_slot) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  -- YOUR OWN CHARACTER (same account): no accept step, it takes a seat now.
  if p_t_user = p_uid then
    v_r := public.hr_party_seat_own(p_uid, p_slot, p_t_slot);
    if coalesce(v_r->>'ok', 'false') <> 'true' then return v_r; end if;
  else
    v_pid := public.hr_hunt_party_of(p_uid, p_slot);
    -- A BLOCK EITHER WAY, with the inviter or with any member, refuses (before any party is made).
    if public.hr_social_blocked(p_uid, p_t_user)
       or (v_pid is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_pid
                                           and m.user_id <> p_t_user and public.hr_social_blocked(p_t_user, m.user_id))) then
      return jsonb_build_object('ok', false, 'error', 'unavailable'); end if;
    if v_pid is null then
      -- THE FIRST INVITE MAKES THE PARTY: the inviter leads; the ground is picked at Start.
      if (public.hr_hunt_lock(p_uid, p_slot)).id is not null then
        return jsonb_build_object('ok', false, 'error', 'hunt_open'); end if;
      v_pid := public.hr_party_open(p_uid, p_slot);
    end if;
    select * into v_p from public.hunt_parties where id = v_pid for update;
    -- A FULL PARTY makes room at the Join: the inviter's account steps out its newest seats (hr_party_room_seats), in town only.
    if (select count(*) from public.hunt_party_members m where m.party_id = v_pid) >= v_p.max_size then
      if not exists (select 1 from public.hr_party_room_seats(v_pid, p_uid, p_slot)) then
        return jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size); end if;
      if exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null) then
        return jsonb_build_object('ok', false, 'error', 'party_hunting'); end if;
    end if;
    if exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = p_t_user and m.slot = p_t_slot) then
      return jsonb_build_object('ok', false, 'error', 'already_member'); end if;
    -- Expired invites are pruned where they are next touched: this party's, and the invitee's.
    delete from public.hunt_party_invites i where i.created_at <= now() - public.hr_party_invite_ttl()
       and (i.party_id = v_pid or (i.to_user = p_t_user and i.to_slot = p_t_slot));
    if (select count(*) from public.hunt_party_invites i where i.party_id = v_pid
          and not (i.to_user = p_t_user and i.to_slot = p_t_slot)) >= c_max_open then
      return jsonb_build_object('ok', false, 'error', 'too_many_invites', 'max', c_max_open); end if;
    insert into public.hunt_party_invites as i (party_id, from_user, from_slot, to_user, to_slot, created_at)
      values (v_pid, p_uid, p_slot, p_t_user, p_t_slot, now())
      on conflict (party_id, to_user, to_slot) do update set from_user = excluded.from_user, from_slot = excluded.from_slot, created_at = now();
    v_r := jsonb_build_object('ok', true, 'invited', public.hr_character_name(p_t_user, p_t_slot));
  end if;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (p_uid, p_idem, p_slot, p_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

-- ── §3 BRING REGROUPS A COMPANY ─────────────────────────────────────────────
create or replace function public.hr_party_seat_own(p_user uuid, p_slot integer, p_other integer)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- COMPANY-START (1051-company-start.sql): a hunting hero is planned in, never refused with no way forward.
-- PARTY-JOIN-WITH (1232-party-join-with.sql): an own hero in another party of this account's heroes only, in town, is moved across.
declare
  v_pid uuid; v_p public.hunt_parties%rowtype; v_tp uuid; v_sl int;
  v_self public.hunt_sessions%rowtype; v_them public.hunt_sessions%rowtype; v_s public.hunt_sessions%rowtype;
begin
  if p_other is null or p_other < 0 or p_other > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  if p_other = p_slot then return jsonb_build_object('ok', false, 'error', 'self'); end if;
  if not exists (select 1 from public.player_state where user_id = p_user and slot = p_other) then
    return jsonb_build_object('ok', false, 'error', 'no_character'); end if;
  v_pid := public.hr_hunt_party_of(p_user, p_slot);
  if v_pid is not null then
    select * into v_p from public.hunt_parties where id = v_pid for update;
    if (select count(*) from public.hunt_party_members m where m.party_id = v_pid) >= v_p.max_size then
      return jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size); end if;
  end if;
  for v_sl in select unnest(array[least(p_slot, p_other), greatest(p_slot, p_other)]) loop
    v_s := public.hr_hunt_lock(p_user, v_sl);
    if v_sl = p_other then v_them := v_s; else v_self := v_s; end if;
  end loop;
  v_tp := public.hr_hunt_party_of(p_user, p_other);
  if v_tp is not null and v_tp = v_pid then return jsonb_build_object('ok', false, 'error', 'already_member'); end if;
  -- PLANNED IN: the joiner hunts now, or the inviter hunts with no party to seat it in. Seated by the next Start once both are free.
  if v_them.id is not null or (v_pid is null and v_self.id is not null) then
    if v_pid is null and v_self.id is null then v_pid := public.hr_party_open(p_user, p_slot); end if;
    insert into public.hero_plans as hp (user_id, slot, party_with, updated_at) values (p_user, p_other, p_slot, now())
      on conflict (user_id, slot) do update set party_with = excluded.party_with, updated_at = now();
    update public.player_state set version = version + 1, updated_at = now() where user_id = p_user and slot = p_other;
    return jsonb_build_object('ok', true, 'pending', true, 'joins', public.hr_character_name(p_user, p_other),
                              'party', case when v_pid is not null then public.hr_hunt_party_view(p_user, p_slot) end);
  end if;
  if v_tp is not null then
    -- A PARTY WITH ANOTHER ACCOUNT keeps its seat (that is the friend's to leave); one of this account's own, in town, gives it up.
    perform 1 from public.hunt_parties where id = v_tp for update;
    if exists (select 1 from public.hunt_party_members m where m.party_id = v_tp and m.user_id <> p_user)
       or exists (select 1 from public.hunt_sessions h where h.instance_id = v_tp and h.ended_at is null) then
      return jsonb_build_object('ok', false, 'error', 'already_in_party'); end if;
    perform public.hr_party_drop(v_tp, p_user, p_other);
    perform public.hr_party_close_if_alone(v_tp);
  end if;
  if v_pid is null then v_pid := public.hr_party_open(p_user, p_slot); end if;
  perform public.hr_party_seat_into(v_pid, p_user, p_other);
  update public.hero_plans set party_with = null, updated_at = now() where user_id = p_user and slot = p_other and party_with is not null;
  return jsonb_build_object('ok', true, 'joined', public.hr_character_name(p_user, p_other),
                            'party', public.hr_hunt_party_view(p_user, p_slot));
end $fn$;

-- Why hero (p_user, p_slot) cannot join party p_party now, or null: out hunting, already seated there, or seated with another account.
create or replace function public.hr_party_join_bar(p_user uuid, p_slot integer, p_party uuid)
returns text language plpgsql stable set search_path = public, pg_catalog as $fn$
-- PARTY-JOIN-WITH (1232-party-join-with.sql)
declare v_own uuid;
begin
  if exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null) then return 'hunt_open'; end if;
  v_own := public.hr_hunt_party_of(p_user, p_slot);
  if v_own = p_party then return 'already_member'; end if;
  if v_own is not null and exists (select 1 from public.hunt_party_members m where m.party_id = v_own and m.user_id <> p_user) then
    return 'already_in_party'; end if;
  return null;
end $fn$;
revoke all on function public.hr_party_join_bar(uuid, integer, uuid) from public, anon, authenticated, service_role;

-- ── §4 THE VERB ──────────────────────────────────────────────────────────────
create or replace function public.hr_hunt_party_join_with(p_slot integer, p_invite uuid, p_bring integer[], p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- PARTY-JOIN-WITH (1232-party-join-with.sql): accept a friend's invite with this account's share of the four, in one press.
declare
  c_verb constant text := 'hunt_party_join_with';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_i public.hunt_party_invites%rowtype; v_p public.hunt_parties%rowtype;
  v_bring int[] := coalesce(p_bring, '{}'::int[]); v_heroes int[]; v_sl int; v_own uuid; v_need int; v_room record;
  v_rest int[] := '{}'::int[]; v_why text; v_members int; v_share int; v_passed jsonb := '[]'::jsonb; v_rest_names text[] := '{}'::text[]; v_rest_party uuid; v_names text[] := '{}'::text[]; v_env jsonb := '{}'::jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_invite is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  -- THE HEROES: the invited one first, then up to three more of this account's own, each a slot once.
  if cardinality(v_bring) > 3
     or exists (select 1 from unnest(v_bring) b where b is null or b < 0 or b > 5 or b = p_slot)
     or (select count(distinct b) from unnest(v_bring) b) <> cardinality(v_bring) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_bring')); end if;
  v_verb := c_verb || ':' || p_invite::text || ':' || array_to_string(v_bring, ',');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  select * into v_i from public.hunt_party_invites i where i.id = p_invite and i.to_user = v_uid and i.to_slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  -- EVERY PARTY THIS PRESS TOUCHES, locked in id order (the host's and each joiner's own), so two crossing Joins never deadlock.
  perform 1 from public.hunt_parties where id in (select v_i.party_id union select public.hr_hunt_party_of(v_uid, s) from unnest(array[p_slot] || v_bring) s)
    order by id for update;
  -- ...then each named hero's hunt lock, in slot order (hr_hunt_lock: a Start cannot race the Join).
  perform public.hr_hunt_lock(v_uid, x.s) from (select distinct unnest(array[p_slot] || v_bring) as s order by 1) x
    where exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = x.s);
  select * into v_p from public.hunt_parties where id = v_i.party_id;
  if v_i.created_at <= now() - public.hr_party_invite_ttl() or not found or v_p.closed_at is not null then
    delete from public.hunt_party_invites where id = v_i.id;
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'invite_expired')); end if;
  -- THE INVITED HERO: this account's, in town, in no party or in its own company (which it leaves), not yet in the host's party.
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_why := public.hr_party_join_bar(v_uid, p_slot, v_i.party_id);
  if v_why is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', v_why, 'name', public.hr_character_name(v_uid, p_slot))); end if;
  if exists (select 1 from public.hunt_party_members m where m.party_id = v_i.party_id and m.user_id <> v_uid
               and public.hr_social_blocked(v_uid, m.user_id)) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unavailable')); end if;
  -- THE SHARE: the four splits by account (two friends two each, three 2-1-1, four one each), never past the seats that are free or
  -- may step out. The bring list is the joiner's order of preference: the first that can come fill the share; one out hunting, in
  -- another account's party or already seated is passed over and named in `passed`.
  v_members := (select count(*)::int from public.hunt_party_members m where m.party_id = v_i.party_id);
  v_share := greatest(1, v_p.max_size / (select count(distinct u)::int from (select m.user_id as u from public.hunt_party_members m
                                                                              where m.party_id = v_i.party_id union select v_uid) a))
             - (select count(*)::int from public.hunt_party_members m where m.party_id = v_i.party_id and m.user_id = v_uid);
  v_share := least(v_share, v_p.max_size - v_members + (select count(*)::int from public.hr_party_room_seats(v_i.party_id, v_i.from_user, v_i.from_slot)));
  if v_share < 1 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size)); end if;
  v_heroes := array[p_slot];
  foreach v_sl in array v_bring loop
    exit when cardinality(v_heroes) >= v_share;
    v_why := case when not exists (select 1 from public.player_state where user_id = v_uid and slot = v_sl) then 'no_character'
                  else public.hr_party_join_bar(v_uid, v_sl, v_i.party_id) end;
    if v_why is null then v_heroes := array_append(v_heroes, v_sl);
    elsif v_why <> 'no_character' then
      v_passed := v_passed || jsonb_build_object('name', public.hr_character_name(v_uid, v_sl), 'error', v_why); end if;
  end loop;
  -- THE ROOM: the inviter's newest seats step out (never its leader, never the inviter's hero), in town only.
  v_need := v_members + cardinality(v_heroes) - v_p.max_size;
  if v_need > 0 then
    if (select count(*) from public.hr_party_room_seats(v_i.party_id, v_i.from_user, v_i.from_slot)) < v_need then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_full', 'max', v_p.max_size)); end if;
    if exists (select 1 from public.hunt_sessions h where h.instance_id = v_i.party_id and h.ended_at is null) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_hunting')); end if;
    for v_room in select * from public.hr_party_room_seats(v_i.party_id, v_i.from_user, v_i.from_slot) limit v_need loop
      delete from public.hunt_party_members where party_id = v_i.party_id and user_id = v_room.user_id and slot = v_room.slot;
      perform public.hr_party_notice(v_room.user_id, v_room.slot, 'room', v_uid, p_slot);
      v_rest := array_prepend(v_room.slot, v_rest);   -- newest stepped out first, so the list ends oldest seat first
      v_rest_names := array_prepend(public.hr_character_name(v_room.user_id, v_room.slot), v_rest_names);
    end loop;
  end if;
  -- THE JOINERS step out of their company (its lead passes; a party left alone closes) and take their seats.
  foreach v_sl in array v_heroes loop
    v_own := public.hr_hunt_party_of(v_uid, v_sl);
    if v_own is not null then
      perform public.hr_party_drop(v_own, v_uid, v_sl);
      perform public.hr_party_close_if_alone(v_own);
    end if;
    perform public.hr_party_seat_into(v_i.party_id, v_uid, v_sl);
    update public.hero_plans set party_with = null, updated_at = now() where user_id = v_uid and slot = v_sl and party_with is not null;
    v_names := array_append(v_names, public.hr_character_name(v_uid, v_sl));
  end loop;
  delete from public.hunt_party_invites where party_id = v_i.party_id and to_user = v_uid and to_slot = any(v_heroes);
  -- THE HOST'S HEROES THAT STEPPED OUT KEEP TOGETHER: two or more are a party of their own, led by the oldest seat of them.
  if cardinality(v_rest) >= 2 then
    v_rest_party := public.hr_party_open(v_i.from_user, v_rest[1]);
    for v_sl in select unnest(v_rest[2:]) loop perform public.hr_party_seat_into(v_rest_party, v_i.from_user, v_sl); end loop;
  end if;
  v_r := jsonb_build_object('ok', true, 'party', public.hr_hunt_party_view(v_uid, p_slot), 'joined', to_jsonb(v_names),
                            'stepped_out', to_jsonb(v_rest_names), 'passed', v_passed);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  foreach v_sl in array v_heroes loop v_env := v_env || jsonb_build_object(v_sl::text, public.hr_state_of(v_uid, v_sl)); end loop;
  return v_r || jsonb_build_object('envelopes', v_env);   -- rule 11: every joined hero's state
end $fn$;

revoke all on function public.hr_hunt_party_join_with(integer, uuid, integer[], uuid) from public, anon, authenticated, service_role;
grant execute on function public.hr_hunt_party_join_with(integer, uuid, integer[], uuid) to authenticated;

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_hunt_party_join_with';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_party_join_with', 'p_slot integer, p_invite uuid, p_bring integer[], p_idem uuid', 'authenticated',
   'added 1232-party-join-with.sql: accept a friend''s party invite with up to three more own heroes; the inviter''s newest seats step out in town; moves no value (pre-EA Security list S-109)');

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the verb signed-in only with a pinned search_path, in the client baseline, hygiene STRICT, the notice kind accepted,
--     hr_party_room_seats in no client's hands
-- (b) two accounts, each a company of four in town (A leads A0..A3, B leads B0..B3): A0 invites B0 into its FULL party and is answered
--     ok (was party_full); a stranger C's invite to B0 from C's own full party of one hero is party_full (no seat may step out)
-- (c) refusals before any write: a bring list naming B0 again (bad_bring), another account's invite id (no_invite), the invited hero out
--     hunting (hunt_open, named); with A's party hunting the room cannot be made (party_hunting); nothing moved
-- (d) B1 out hunting, B0 joins with B1, B2, B3 in that order: the share is two, so B1 is passed over (named, hunt_open) and B2 comes; A's
--     party is A0 A1 B0 B2, A0 still leads; A2 and A3 stepped out, each heard one 'room' notice naming B0, and sit together in a party A2
--     leads; B's company is B1 B3, B1 leading; the answer carries both joiners' envelopes; a replay of the same key moves nothing
-- (e) Bring regroups: B0 leaves; A0 brings A2 back out of A's pair party (it moves, the pair closes when left alone), and A3 finds the party full;
--     a hero seated with another account is still already_in_party
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-000000001232';
  c_b constant uuid := '000000d7-0000-4000-a000-0000000012b2';
  c_c constant uuid := '000000d7-0000-4000-a000-0000000012c2';
  v jsonb; v_u uuid; v_pa uuid; v_pb uuid; v_pc uuid; v_inv uuid; v_key uuid; v_r text; v_sl int; v_n int; v_ids text;
begin
  -- (a)
  foreach v_r in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, 'public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)', 'execute') then
      raise exception 'party-join-with §5(a): % can execute hr_hunt_party_join_with', v_r; end if;
  end loop;
  foreach v_r in array array['anon', 'authenticated'] loop
    if has_function_privilege(v_r, 'public.hr_party_room_seats(uuid,uuid,integer)', 'execute') then
      raise exception 'party-join-with §5(a): % can execute hr_party_room_seats', v_r; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)', 'execute')
     or not exists (select 1 from pg_proc p where p.oid = 'public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)'::regprocedure
                     and p.prosecdef and p.proconfig @> array['search_path=public, pg_catalog'])
     or not exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_hunt_party_join_with' and grantee = 'authenticated'
                     and identity_args = 'p_slot integer, p_invite uuid, p_bring integer[], p_idem uuid') then
    raise exception 'party-join-with §5(a): the verb is in the wrong hands or not in the client baseline'; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_u in array array[c_a, c_b, c_c] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'party-join-with §5 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      for v_sl in 0 .. case when v_u = c_c then 0 else 3 end loop
        if v_sl > 0 then
          insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
            values (v_u, 0, 'flag', 'character_slot:' || v_sl, 1, '', null, now()) on conflict do nothing;
        end if;
        v := public.hr_create_character(v_sl);
        if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-join-with §5-harness: hero %/% was refused: %', v_u, v_sl, v; end if;
        insert into public.character_names (user_id, slot, name, canonical, updated_at)
          values (v_u, v_sl, 'Joinprobe ' || right(v_u::text, 2) || chr(97 + v_sl), public.hr_canon_display_name('Joinprobe ' || right(v_u::text, 2) || chr(97 + v_sl)), now())
          on conflict do nothing;
      end loop;
      update public.player_state set active_kind = 'idle', active_id = null where user_id = v_u;
      delete from public.hunt_sessions where user_id = v_u and ended_at is null;
      delete from public.hunt_party_members where user_id = v_u;
    end loop;
    v_pa := public.hr_party_open(c_a, 0);
    v_pb := public.hr_party_open(c_b, 0);
    for v_sl in 1 .. 3 loop
      perform public.hr_party_seat_into(v_pa, c_a, v_sl);
      perform public.hr_party_seat_into(v_pb, c_b, v_sl);
    end loop;
    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_invite_player(0, c_b, 0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-join-with §5(b): a full company could not invite a friend: %', v; end if;
    select id into v_inv from public.hunt_party_invites where party_id = v_pa and to_user = c_b and to_slot = 0;
    if exists (select 1 from public.hr_party_room_seats(v_pa, c_a, 1) r where r.slot = 0) or exists (select 1 from public.hr_party_room_seats(v_pa, c_a, 0) r where r.slot = 0)
       or (select count(*) from public.hr_party_room_seats(v_pa, c_a, 1)) <> 2 then
      raise exception 'party-join-with §5(b): the leader or the inviter may step out'; end if;
    if v_inv is null then raise exception 'party-join-with §5(b): no invite row'; end if;
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    delete from public.hr_rate_counters where user_id = c_c;
    v_pc := public.hr_party_open(c_c, 0);
    update public.hunt_parties set max_size = 1 where id = v_pc;
    v := public.hr_hunt_party_invite_player(0, c_b, 0, gen_random_uuid());
    if v->>'error' is distinct from 'party_full' then raise exception 'party-join-with §5(b): a lone full party invited: %', v; end if;
    -- (c)
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_party_join_with(0, v_inv, array[1, 0], gen_random_uuid());
    if v->>'error' is distinct from 'bad_bring' then raise exception 'party-join-with §5(c): a list naming the invited hero answered %', v; end if;
    v := public.hr_hunt_party_join_with(0, v_inv, array[1, 1], gen_random_uuid());
    if v->>'error' is distinct from 'bad_bring' then raise exception 'party-join-with §5(c): a slot twice answered %', v; end if;
    v := public.hr_hunt_party_join_with(1, v_inv, array[0], gen_random_uuid());
    if v->>'error' is distinct from 'no_invite' then raise exception 'party-join-with §5(c): another hero''s invite answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    v := public.hr_hunt_party_join_with(0, v_inv, '{}', gen_random_uuid());
    if v->>'error' is distinct from 'no_invite' then raise exception 'party-join-with §5(c): another account took the invite: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_b, 0, 'mill_cellar', now(), now(), now(), null);
    v := public.hr_hunt_party_join_with(0, v_inv, array[1], gen_random_uuid());
    if v->>'error' is distinct from 'hunt_open' or v->>'name' is distinct from public.hr_character_name(c_b, 0) then
      raise exception 'party-join-with §5(c): a hunting invited hero answered %', v; end if;
    delete from public.hunt_sessions where user_id = c_b;
    insert into public.hunt_instances (id, hunt_id) values (v_pa, 'mill_cellar') on conflict (id) do nothing;
    insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_a, 3, 'mill_cellar', now(), now(), now(), v_pa);
    v := public.hr_hunt_party_join_with(0, v_inv, array[1], gen_random_uuid());
    if v->>'error' is distinct from 'party_hunting' then raise exception 'party-join-with §5(c): a hunting host answered %', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_hunt_party_invite_player(0, c_b, 3, gen_random_uuid());
    if v->>'error' is distinct from 'party_hunting' then raise exception 'party-join-with §5(c): a full hunting party invited: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hunt_sessions where user_id = c_a;
    if (select count(*) from public.hunt_party_members where party_id = v_pa) <> 4 or (select count(*) from public.hunt_party_members where party_id = v_pb) <> 4 then
      raise exception 'party-join-with §5(c): a refusal moved a seat'; end if;
    -- (d)
    insert into public.hunt_instances (id, hunt_id) values (v_pb, 'mill_cellar') on conflict (id) do nothing;
    insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_b, 1, 'mill_cellar', now(), now(), now(), v_pb);
    v_key := gen_random_uuid();
    v := public.hr_hunt_party_join_with(0, v_inv, array[1, 2, 3], v_key);
    select string_agg(m.user_id::text || '/' || m.slot, ',' order by m.user_id, m.slot) into v_ids from public.hunt_party_members m where m.party_id = v_pa;
    if coalesce(v->>'ok', '') <> 'true' or v_ids is distinct from c_a || '/0,' || c_a || '/1,' || c_b || '/0,' || c_b || '/2'
       or not exists (select 1 from public.hunt_parties where id = v_pa and leader_user = c_a and leader_slot = 0) then
      raise exception 'party-join-with §5(d): the join answered % and seated %', left(v::text, 300), v_ids; end if;
    if not (v->'envelopes' ? '0') or not (v->'envelopes' ? '2') or jsonb_array_length(v->'joined') <> 2 or jsonb_array_length(v->'stepped_out') <> 2
       or v->'passed' is distinct from jsonb_build_array(jsonb_build_object('name', public.hr_character_name(c_b, 1), 'error', 'hunt_open')) then
      raise exception 'party-join-with §5(d): the answer lacks the envelopes or names: %', left(v::text, 300); end if;
    for v_sl in 2 .. 3 loop
      if (select count(*) from public.party_notices where user_id = c_a and slot = v_sl and kind = 'room' and actor_user = c_b and actor_slot = 0) <> 1 then
        raise exception 'party-join-with §5(d): A%s did not hear its room notice once', v_sl; end if;
    end loop;
    v_u := null;
    select m.party_id into v_u from public.hunt_party_members m where m.user_id = c_a and m.slot = 2;
    if v_u is null or v_u = v_pa or (select count(*) from public.hunt_party_members where party_id = v_u) <> 2
       or not exists (select 1 from public.hunt_party_members where party_id = v_u and user_id = c_a and slot = 3)
       or not exists (select 1 from public.hunt_parties where id = v_u and leader_user = c_a and leader_slot = 2 and closed_at is null) then
      raise exception 'party-join-with §5(d): A''s stepped-out heroes are not a pair A2 leads'; end if;
    select string_agg(m.slot::text, ',' order by m.slot) into v_ids from public.hunt_party_members m where m.party_id = v_pb;
    if v_ids is distinct from '1,3' or not exists (select 1 from public.hunt_parties where id = v_pb and leader_user = c_b and leader_slot = 1) then
      raise exception 'party-join-with §5(d): B''s company is % (wanted 1,3 led by B1)', v_ids; end if;
    delete from public.hunt_sessions where user_id = c_b;
    select count(*) into v_n from public.party_notices;
    v := public.hr_hunt_party_join_with(0, v_inv, array[1, 2, 3], v_key);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.party_notices) <> v_n
       or (select count(*) from public.hunt_party_members where party_id = v_pa) <> 4 then
      raise exception 'party-join-with §5(d): the replay answered % or moved something', left(v::text, 300); end if;
    -- (e)
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_party_leave(0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-join-with §5(e): B0 could not leave: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    -- the pair out hunting (A3's session on its instance) keeps A2: a hunting party is never pulled apart from town
    insert into public.hunt_instances (id, hunt_id) values (v_u, 'mill_cellar') on conflict (id) do nothing;
    insert into public.hunt_sessions (user_id, slot, hunt_id, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_a, 3, 'mill_cellar', now(), now(), now(), v_u);
    v := public.hr_hunt_party_invite_own(0, 2, gen_random_uuid());
    if v->>'error' is distinct from 'already_in_party' then raise exception 'party-join-with §5(e): Bring pulled A2 out of a hunting pair: %', v; end if;
    delete from public.hunt_sessions where user_id = c_a;
    v := public.hr_hunt_party_invite_own(0, 2, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or not exists (select 1 from public.hunt_party_members where party_id = v_pa and user_id = c_a and slot = 2) then
      raise exception 'party-join-with §5(e): Bring did not move A2 from its pair: %', v; end if;
    v := public.hr_hunt_party_invite_own(0, 3, gen_random_uuid());
    if v->>'error' is distinct from 'party_full' then raise exception 'party-join-with §5(e): a full party took a fifth: %', v; end if;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_party_invite_own(1, 2, gen_random_uuid());
    if v->>'error' is distinct from 'already_in_party' then raise exception 'party-join-with §5(e): a hero seated with a friend moved: %', v; end if;
    raise exception using errcode = 'P0001', message = 'party-join-with §5 ok';
  exception when raise_exception then
    if sqlerrm <> 'party-join-with §5 ok' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
end $chk$;
