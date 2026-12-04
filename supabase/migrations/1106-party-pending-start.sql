-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1106-party-pending-start.sql — A PENDING SEAT JOINS AT THE NEXT START, WHICHEVER DOOR STARTS IT: the Hunts window's
--   "Enter with party" and Enter take the seat 1051's invite planned, as the company's One Start already did (lane/party-pending-join,
--   backend-architect, 2026-12-01; QA local world; docs/design/overhaul/13-build-plan.md FB-6 "a hunting hero joined at its hunt's end and
--   never refused with no way forward", as re-aimed by docs/design/redesign/02-architecture.md package 4 "Own heroes party with no invite").
--
-- STATUS: supabase/migration-notes/1106-party-pending-start.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1051-company-start.sql (hero_plans, hr_company_seat_pending) and after
--   every file on its base. It restates hr_hunt_party_start (2027-01-19-play-cap.sql's image), hr_hunt_enter (2027-02-20-party-leader-
--   starts.sql's image) and hr_hunt_restart (2026-10-27-core-bodies.sql's image); no staged file writes any of them. Applied as ONE
--   transaction; never begin/commit here. Ends with its §3 self-check.
--
-- ── THE BUG (QA, local world) ────────────────────────────────────────────────
-- Brannoc hunts. The player views Hob and invites Brannoc into Hob's party: 1051's hr_party_seat_own answers ok + `pending` (Brannoc's
-- hero_plans.party_with = Hob) and the client says "Brannoc joins at the next Start". Hob presses Enter with party and goes alone; Brannoc
-- never joins, not when its hunt ends and not when Hob starts again. ROOT CAUSE: the pending seat is read by ONE door, the company's One
-- Start (hr_carry_on step 0, hr_company_seat_pending). The other three Start doors, hr_hunt_party_start ("Enter with party"),
-- hr_hunt_enter (Enter, the end card's Hunt again) and hr_hunt_restart (the alert's and the return window's Hunt again), never read
-- hero_plans. Worse, the party of one the invite opens for Hob has nothing the party-alone sweep counts as worth waiting for, so within a
-- minute Hob has no party at all and his next press is the plain Enter (2027-05-11-party-alone.sql).
--
-- ── THE CONTRACT (one rule: a pending seat is taken by the next Start of either hero, once the joiner is free) ──
-- Every seat is taken through 1051's hr_company_seat_pending (one seating rule for every door) and ONLY when the joiner walks in with that
-- Start (hr_party_seat_ready, the predicate the party Start already judges a seat by); a joiner that cannot go now stays planned and is
-- named. No hunt starts without a press (27-1); no hunting hero is locked or moved (1024's rule).
--   hr_hunt_party_start (RESTATED WHOLE): before its seats walk in, each free own hero of the caller's account planned beside one of its
--     seats is seated and walks in with them (inside "every member or none": a refused Start puts every one back, still planned).
--   hr_hunt_enter and hr_hunt_restart (RESTATED WHOLE), a hero's own start, through two NEW owner-only helpers, for a hero with no open hunt:
--     hr_party_pending_take(uid, slot, hunt), before the door:
--     (a) a hero planned beside another: its own start is its next start. When its partner's party hunts this ground it is seated and the
--         door walks it into that hunt; any other start is the newer choice (the rule 1051's plan ground keeps) and spends the plan.
--     (b) a hero in no party that others are planned beside (the party the invite opened was swept, or the inviter hunted alone): each free
--         one that can walk in is seated (the party forms on this ground, this hero leads); the rest stay planned.
--     hr_party_pending_walk(uid, slot, hunt, take), after the door's yes: (a)'s plan is spent; (b)'s seated heroes walk in after it.
--     A refused start writes nothing: the seats it took go back with the refusal, and the plan is spent only on a yes.
--   Answers gain `joined` (names that walked in beside the caller's) and `waiting` ([{name, error}]: still planned, or seated in town).
-- REFUSAL CODES NEW: none. hr_carry_on and the invite are unchanged.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Lock order as 1024/1051 and the party verbs: the parties (sorted ids: the one the Start or seat targets and the one each joiner sits in
--   now, whose seat goes), then the heroes (hr_hunt_lock: free heroes only, so no settle holds one), then hr_hunt_enter_for's own (the
--   party row again, the hero again, the bag rows, the play locks: all re-entrant). The joiners are read before the locks and judged again
--   under them by hr_company_seat_pending (a joiner that started a hunt meanwhile answers `waits` and is left planned).
-- Each verb keeps its key: hr_intent_replay before the locks; the receipt is written once, on success; a refusal writes no intent row and
--   (this file) no seat, so a retried key is judged again.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No new client verb, grant, table or column (the two helpers are nobody's). The three verbs take no new argument; the seat they take is a row hr_party_seat_own wrote for the
--   VERIFIED caller's own heroes (party_with is an own slot, hero_plans has no client policy), seated through 1051's helper. A joiner walks
--   in only through hr_hunt_enter_for's own predicate (stamina, band, stock, play cap). Nothing reaches another account: the partner is an
--   own hero, and a seat taken into a party with another account's heroes is the seat the One Start already took. No gold, item or XP moves.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Off the settle path. hr_hunt_party_start adds one indexed read of the account's hero_plans (at most four rows) and, per joiner, one
--   seat. hr_hunt_enter and hr_hunt_restart add one PK probe of hero_plans for a hero with no open hunt, and the (b) read (an index scan
--   of at most four rows).
--   No row is journalled: a seat is party state, written as 1051 writes it. At 100x players: nothing stored.
--
-- BROWSER: src/session/party-intents.js startPartyHunt re-reads, besides the party's seats, the own heroes planned beside one (they may walk
--   in with it). The words "{name} joins at the next Start" (src/data/text/party.js joins_later) are now true of every Start door.
-- GUARDS: tests/carry-on.mjs CO-PENDING (both paths: the browser closed, the world tick ends the hunts; the hunt viewed, the real client's
--   presses), tests/party-flow.mjs (PF-START, PF-LEADER mutants re-pointed here), tests/alpha-server.mjs (A-PARTY's start mutant).
-- REVERSIBLE: restate hr_hunt_party_start from 2027-01-19-play-cap.sql (md5 587acbaecb08e2446a864bd24e182cce), hr_hunt_enter from
--   2027-02-20-party-leader-starts.sql (md5 98b15ea24cf86852d0ff371b35ceb9b2) and hr_hunt_restart from 2026-10-27-core-bodies.sql (md5
--   1e9573ec43be3551613c9b4421f7c7c2): §0's pre pins; drop the two helpers. hero_plans rows stay as 1051 wrote them.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS ────────────────────────────────────────────
-- Each restated body is the image this file was written against (the replayed chain on set/v0.2.144) or this file's own (a second
-- apply): md5 of prosrc with carriage returns removed.
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hero_plans') is null or to_regprocedure('public.hr_company_seat_pending(uuid,integer)') is null
     or to_regprocedure('public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)') is null
     or to_regprocedure('public.hr_hunt_saved_bag(uuid,integer)') is null or to_regprocedure('public.hr_hunt_active_set(uuid,integer)') is null
     or to_regprocedure('public.hr_play_lock_seats(uuid)') is null then
    raise exception 'PRECONDITION: a table or helper this file reads is missing (apply 1051-company-start.sql first)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_party_start(integer,text,uuid)');
  -- ...or 1127-party-start-leaves-away.sql's (ea1769db: it restates this body after this file, so a retry of this file finds it).
  if v_md5 is null or v_md5 not in ('587acbaecb08e2446a864bd24e182cce', '75fffc503978589b0cb3df19b0f54ec2', 'ea1769db980b3aca69b51658264d9eeb') then
    raise exception 'PIN: hr_hunt_party_start prosrc md5 is %, expected 2027-01-19-play-cap.sql''s 587acbae, this file''s or 1127''s. Re-cut this file.', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid)');
  if v_md5 is null or v_md5 not in ('98b15ea24cf86852d0ff371b35ceb9b2', '7ecb43a1f3d1a5b41a8832e3110d4e3a') then
    raise exception 'PIN: hr_hunt_enter prosrc md5 is %, expected 2027-02-20-party-leader-starts.sql''s 98b15ea2 or this file''s. Re-cut this file.', v_md5; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_restart(integer,uuid,uuid)');
  -- ...or 1107-start-packs-the-bag.sql's (9aea3d5e: it restates this body after this file, so a retry of this file finds it).
  if v_md5 is null or v_md5 not in ('1e9573ec43be3551613c9b4421f7c7c2', 'b9ce633c7fa2e30aaf66f2a77f4363e8', '9aea3d5eae4f58d28effc2c2e7a16f8f') then
    raise exception 'PIN: hr_hunt_restart prosrc md5 is %, expected 2026-10-27-core-bodies.sql''s 1e9573ec, this file''s or 1107''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 THE PARTY'S START TAKES THE PENDING SEATS ────────────────────────────
create or replace function public.hr_hunt_party_start(p_slot integer, p_hunt text, p_idem uuid)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  -- TOWN-YIELDS (2026-10-30-town-activity-yields.sql): a not-ready seat names the hunt it is in.
  -- PARTY-FINDER (2026-12-07-party-finder.sql): each seat is judged by hr_party_seat_ready, the predicate the party
  -- view's `ready` shows, then entered by hr_hunt_enter_for (which asks it again under its locks).
  -- PLAY-CAP (2027-01-19-play-cap.sql): the seats' characters, then their accounts' and networks' play locks, before
  -- the first seat is entered.
  -- PARTY-PENDING-START (1106-party-pending-start.sql): each free own hero planned beside a seat (1051's hero_plans.party_with) is
  -- seated by this Start when it walks in with it; one that cannot go now stays planned and is named.
  c_verb constant text := 'hunt_party_start';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype;
  v_m record; v_last public.hunt_sessions%rowtype; v_not jsonb := '[]'::jsonb; v_n int := 0; v_why jsonb;
  v_id uuid; v_js int[]; v_j int; v_joined jsonb := '[]'::jsonb; v_waiting jsonb := '[]'::jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_hunt is null or not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  -- THE PLANNED HEROES (PARTY-PENDING-START): the caller's own, free, planned beside a seat of this party and not in it yet (judged again
  -- under the locks by hr_company_seat_pending). THE PARTIES, SORTED: this one and each one such a hero sits in now (its seat there goes).
  select coalesce(array_agg(hp.slot order by hp.slot), '{}'::int[]) into v_js from public.hero_plans hp
   where hp.user_id = v_uid and hp.party_with is not null
     and exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid and m.slot = hp.party_with)
     and not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid and m.slot = hp.slot)
     and not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = hp.slot and h.ended_at is null);
  for v_id in select distinct q.p from (select v_pid as p union all select public.hr_hunt_party_of(v_uid, j) from unnest(v_js) j) q
               where q.p is not null order by 1 loop
    perform 1 from public.hunt_parties where id = v_id for update;
  end loop;
  select * into v_p from public.hunt_parties where id = v_pid;
  if v_p.closed_at is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- A party already hunting keeps its ground until every member is out.
  if v_p.hunt_id is distinct from p_hunt
     and exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', v_p.hunt_id)); end if;
  -- THE PLAY CAP'S LOCK ORDER (2027-01-19-play-cap.sql): every seat this Start may enter, its character first, in seat
  -- order as the loop below takes them; then every account and network those seats count against, each sorted
  -- (hr_play_lock_seats). So no start of one of these heroes elsewhere holds a character this Start waits for while it
  -- waits for an account this Start holds, and two Starts that share accounts take them in one order.
  for v_m in select m.user_id, m.slot from public.hunt_party_members m
              where m.party_id = v_pid
                and not exists (select 1 from public.hunt_sessions h
                                 where h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)
              order by m.seat loop
    perform public.hr_hunt_lock(v_m.user_id, v_m.slot);
  end loop;
  -- ...and the planned heroes' (PARTY-PENDING-START; the caller's own account, already among the seats' accounts).
  foreach v_j in array v_js loop
    perform public.hr_hunt_lock(v_uid, v_j);
  end loop;
  perform public.hr_play_lock_seats(v_pid);
  -- EVERY MEMBER OR NONE: one subtransaction (the ground included), rolled back when any seat cannot enter.
  begin
    update public.hunt_parties set hunt_id = p_hunt where id = v_pid and hunt_id is distinct from p_hunt;
    -- THE PENDING SEATS (PARTY-PENDING-START), each in its own subtransaction: seated through 1051's one rule, then judged as this Start
    -- judges a seat; one that cannot walk in now goes back, still planned. A Start refused below puts every one back.
    foreach v_j in array v_js loop
      begin
        if public.hr_company_seat_pending(v_uid, v_j) = 'seated' then
          v_why := public.hr_party_seat_ready(v_pid, v_uid, v_j, p_hunt, v_uid, now());
          if coalesce(v_why->>'ok', 'false') <> 'true' then
            raise exception using errcode = 'HRQ01', message = coalesce(v_why->>'error', 'refused'); end if;
          v_joined := v_joined || to_jsonb(public.hr_character_name(v_uid, v_j));
        end if;
      exception when sqlstate 'HRQ01' then
        v_waiting := v_waiting || jsonb_build_array(jsonb_build_object('name', public.hr_character_name(v_uid, v_j), 'error', sqlerrm));
      end;
    end loop;
    for v_m in select m.user_id, m.slot, m.seat, m.joined_at from public.hunt_party_members m where m.party_id = v_pid order by m.seat loop
      v_why := public.hr_party_seat_ready(v_pid, v_m.user_id, v_m.slot, p_hunt, v_uid, v_m.joined_at);
      continue when coalesce((v_why->>'in')::boolean, false);
      if coalesce(v_why->>'ok', 'false') = 'true' then
        select * into v_last from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot
         order by h.entered_at desc, h.id limit 1;
        v_r := public.hr_hunt_enter_for(v_m.user_id, v_m.slot, p_hunt, public.hr_hunt_saved_bag(v_m.user_id, v_m.slot),
                                        public.hr_hunt_active_set(v_m.user_id, v_m.slot), v_last.hours_limit);
      else
        v_r := v_why;
      end if;
      if coalesce(v_r->>'ok', 'false') = 'true' then v_n := v_n + 1;
      else v_not := v_not || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('seat', v_m.seat,
                                                 'name', public.hr_character_name(v_m.user_id, v_m.slot),
                                                 'error', v_r->>'error', 'hunt', v_r->'hunt')));
      end if;
    end loop;
    if jsonb_array_length(v_not) > 0 then raise exception using errcode = 'HR878', message = 'not_ready'; end if;
  exception when sqlstate 'HR878' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_ready', 'seats', v_not));
  end;
  if v_n = 0 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'already_hunting')); end if;
  v_r := jsonb_build_object('ok', true, 'entered', v_n, 'party', public.hr_hunt_party_view(v_uid, p_slot))
      || case when jsonb_array_length(v_joined) > 0 then jsonb_build_object('joined', v_joined) else '{}'::jsonb end
      || case when jsonb_array_length(v_waiting) > 0 then jsonb_build_object('waiting', v_waiting) else '{}'::jsonb end;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

revoke execute on function public.hr_hunt_party_start(integer, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_party_start(integer, text, uuid) to authenticated;

-- ── §2 A HERO'S OWN START TAKES ITS PENDING SEAT, OR THE SEATS PLANNED BESIDE IT ──
-- THE PENDING SEATS A HERO'S OWN START TAKES (owner-only; hr_hunt_enter and hr_hunt_restart, inside the subtransaction their refusal
-- rolls back), for a hero with no open hunt starting on p_hunt. It takes its own locks: the parties sorted, then the free heroes.
--   (a) the hero is planned beside another: when its partner's party hunts p_hunt it is seated now, and the door walks it into that hunt
--   (b) the hero is in no party and others are planned beside it: each free one that can walk in now is seated (the party forms on
--       p_hunt, this hero leads); the rest stay planned
-- Answers { moved (a seat was taken: a refused door must roll it back), planned (case a: the plan is spent once the door says yes),
--           took [slots seated by (b), to walk in after the hero], waiting [{name, error}] }.
create or replace function public.hr_party_pending_take(p_uid uuid, p_slot integer, p_hunt text)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- PARTY-PENDING-START (1106-party-pending-start.sql): 1051's seat (hero_plans.party_with) by a hero's own start.
declare
  v_with int; v_tp uuid; v_id uuid; v_j int; v_why jsonb;
  v_js int[] := '{}'::int[]; v_took int[] := '{}'::int[]; v_moved boolean := false; v_waiting jsonb := '[]'::jsonb;
begin
  if p_uid is null or p_slot is null or p_hunt is null
     or exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = p_slot and h.ended_at is null) then
    return jsonb_build_object('moved', false, 'planned', false, 'took', '[]'::jsonb, 'waiting', '[]'::jsonb); end if;
  select hp.party_with into v_with from public.hero_plans hp where hp.user_id = p_uid and hp.slot = p_slot;
  if v_with is not null then
    -- (a) the partner's party hunts this ground: seated now (1051's one rule), the door walks it in
    v_tp := public.hr_hunt_party_of(p_uid, v_with);
    if v_tp is not null
       and exists (select 1 from public.hunt_parties p where p.id = v_tp and p.closed_at is null and p.hunt_id = p_hunt)
       and exists (select 1 from public.hunt_sessions h where h.instance_id = v_tp and h.ended_at is null) then
      for v_id in select distinct q.p from (select v_tp as p union all select public.hr_hunt_party_of(p_uid, p_slot)) q
                   where q.p is not null order by 1 loop
        perform 1 from public.hunt_parties where id = v_id for update;
      end loop;
      perform public.hr_hunt_lock(p_uid, p_slot);
      v_moved := public.hr_company_seat_pending(p_uid, p_slot) = 'seated';
    end if;
    return jsonb_build_object('moved', v_moved, 'planned', true, 'took', '[]'::jsonb, 'waiting', '[]'::jsonb);
  end if;
  if public.hr_hunt_party_of(p_uid, p_slot) is not null then
    return jsonb_build_object('moved', false, 'planned', false, 'took', '[]'::jsonb, 'waiting', '[]'::jsonb); end if;
  -- (b) the free own heroes planned beside this one
  select coalesce(array_agg(hp.slot order by hp.slot), '{}'::int[]) into v_js from public.hero_plans hp
   where hp.user_id = p_uid and hp.party_with = p_slot
     and not exists (select 1 from public.hunt_sessions h where h.user_id = p_uid and h.slot = hp.slot and h.ended_at is null);
  if cardinality(v_js) > 0 then
    for v_id in select distinct q.p from (select public.hr_hunt_party_of(p_uid, j) as p from unnest(v_js) j) q
                 where q.p is not null order by 1 loop
      perform 1 from public.hunt_parties where id = v_id for update;
    end loop;
    for v_j in select s from unnest(v_js || p_slot) s order by s loop
      perform public.hr_hunt_lock(p_uid, v_j);
    end loop;
    -- each in its own subtransaction: seated, then judged as the party's Start judges a seat; one that cannot walk in goes back, planned
    foreach v_j in array v_js loop
      begin
        if public.hr_company_seat_pending(p_uid, v_j) = 'seated' then
          v_tp := public.hr_hunt_party_of(p_uid, p_slot);
          update public.hunt_parties set hunt_id = p_hunt where id = v_tp and hunt_id is distinct from p_hunt;
          v_why := public.hr_party_seat_ready(v_tp, p_uid, v_j, p_hunt, p_uid, now());
          if coalesce(v_why->>'ok', 'false') <> 'true' then
            raise exception using errcode = 'HRQ01', message = coalesce(v_why->>'error', 'refused'); end if;
          v_took := v_took || v_j;
          v_moved := true;
        end if;
      exception when sqlstate 'HRQ01' then
        v_waiting := v_waiting || jsonb_build_array(jsonb_build_object('name', public.hr_character_name(p_uid, v_j), 'error', sqlerrm));
      end;
    end loop;
  end if;
  return jsonb_build_object('moved', v_moved, 'planned', false, 'took', to_jsonb(v_took), 'waiting', v_waiting);
end $fn$;

-- AFTER THE DOOR'S YES (owner-only): (a) the plan is spent (the hero went where its player sent it; a seat taken spent it already), and
-- (b) the heroes seated beside it walk in after it, each as the party's Start walks a seat (its own saved bag and Setup, its last hours);
-- one the door refuses now stays seated in town, its party's hunt one Enter away. Answers the `joined` and `waiting` the verb adds.
create or replace function public.hr_party_pending_walk(p_uid uuid, p_slot integer, p_hunt text, p_take jsonb)
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- PARTY-PENDING-START (1106-party-pending-start.sql): the second half of hr_party_pending_take.
declare
  v_j int; v_x jsonb; v_last public.hunt_sessions%rowtype;
  v_joined jsonb := '[]'::jsonb; v_waiting jsonb := coalesce(p_take->'waiting', '[]'::jsonb);
begin
  if coalesce((p_take->>'planned')::boolean, false) then
    update public.hero_plans set party_with = null, updated_at = now() where user_id = p_uid and slot = p_slot and party_with is not null;
  end if;
  for v_j in select (e)::int from jsonb_array_elements_text(coalesce(p_take->'took', '[]'::jsonb)) e loop
    select * into v_last from public.hunt_sessions h where h.user_id = p_uid and h.slot = v_j order by h.entered_at desc, h.id limit 1;
    v_x := public.hr_hunt_enter_for(p_uid, v_j, p_hunt, public.hr_hunt_saved_bag(p_uid, v_j), public.hr_hunt_active_set(p_uid, v_j),
                                    v_last.hours_limit);
    if coalesce(v_x->>'ok', 'false') = 'true' then v_joined := v_joined || to_jsonb(public.hr_character_name(p_uid, v_j));
    else v_waiting := v_waiting || jsonb_build_array(jsonb_build_object('name', public.hr_character_name(p_uid, v_j),
                                                                         'error', coalesce(v_x->>'error', 'refused')));
    end if;
  end loop;
  return case when jsonb_array_length(v_joined) > 0 then jsonb_build_object('joined', v_joined) else '{}'::jsonb end
      || case when jsonb_array_length(v_waiting) > 0 then jsonb_build_object('waiting', v_waiting) else '{}'::jsonb end;
end $fn$;

revoke execute on function public.hr_party_pending_take(uuid, integer, text) from public, anon, authenticated, service_role;
revoke execute on function public.hr_party_pending_walk(uuid, integer, text, jsonb) from public, anon, authenticated, service_role;

create or replace function public.hr_hunt_enter(p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer, p_idem uuid)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  -- PARTY-LEADER-STARTS (2027-02-20-party-leader-starts.sql): a member joins a hunt the party is on; only the leader starts one.
  -- PARTY-PENDING-START (1106-party-pending-start.sql): this Enter is the next start of a hero planned beside another (1051's
  -- hero_plans.party_with), and of a hero in no party that others are planned beside (hr_party_pending_take / _walk).
  c_verb constant text := 'hunt_enter';
  v_uid  uuid := auth.uid();
  v_r    jsonb;
  v_party uuid;
  v_p    public.hunt_parties%rowtype;
  v_take jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- ONE SUBTRANSACTION from the pending seats to the door's answer: a refused Enter writes nothing (PARTY-PENDING-START).
  begin
    v_take := public.hr_party_pending_take(v_uid, p_slot, p_hunt);
    -- PARTY-LEADER-STARTS (2027-02-20-party-leader-starts.sql): a member joins a hunt the party is on; only the leader starts one.
    v_party := public.hr_hunt_party_of(v_uid, p_slot);
    if v_party is not null then
      select * into v_p from public.hunt_parties where id = v_party for update;
      if v_p.closed_at is null and v_p.hunt_id is not distinct from p_hunt
         and not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot)
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_party_leader')); end if;
    end if;
    v_r := public.hr_hunt_enter_for(v_uid, p_slot, p_hunt, p_bag, p_preset, p_hours);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      if coalesce((v_take->>'moved')::boolean, false) then raise exception using errcode = 'HRQ02', message = 'enter_refused'; end if;
      return public.hr_note_rejection(c_verb, p_slot, v_r);
    end if;
  exception when sqlstate 'HRQ02' then
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end;
  v_r := jsonb_build_object('ok', true, 'session', v_r->'session', 'version', v_r->'version',
                            'below_range', coalesce((v_r->>'below_range')::boolean, false))
      || public.hr_party_pending_walk(v_uid, p_slot, p_hunt, v_take);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

revoke execute on function public.hr_hunt_enter(integer, text, jsonb, integer, integer, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_enter(integer, text, jsonb, integer, integer, uuid) to authenticated;

-- "HUNT AGAIN" (the alert's and the return window's restart of the hunt that just ended): the same pending seats as the Enter.
create or replace function public.hr_hunt_restart(p_slot integer, p_session uuid, p_idem uuid)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  -- CORE-BODIES (2026-10-27-core-bodies.sql): no falls limit.
  -- PARTY-PENDING-START (1106-party-pending-start.sql): this restart is the next start of a hero planned beside another, and of a hero
  -- in no party that others are planned beside (hr_party_pending_take / _walk); a refused restart writes nothing.
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_s public.hunt_sessions%rowtype; v_bag jsonb; v_take jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_session is null then return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'bad_session')); end if;
  v_verb := 'hunt_restart:' || p_session;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('hunt_restart', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if public.hr_hunt_party_of(v_uid, p_slot) is not null then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'party_hunt')); end if;
  select * into v_s from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot order by h.entered_at desc, h.id limit 1;
  if v_s.id is distinct from p_session or v_s.ended_at is null then
    return public.hr_note_rejection('hunt_restart', p_slot, jsonb_build_object('ok', false, 'error', 'not_latest')); end if;
  -- That session's bag, each line at most what is held now.
  select coalesce(jsonb_agg(jsonb_build_object('item', b.item_id, 'qty', least(b.qty_loaded, pi.qty), 'essential', b.essential)
                            order by b.essential desc, b.item_id), '[]'::jsonb)
    into v_bag
    from public.hunt_bag b
    join public.player_inventory pi on pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = b.item_id and pi.qty > 0
   where b.session_id = v_s.id and b.qty_loaded > 0;
  begin
    v_take := public.hr_party_pending_take(v_uid, p_slot, v_s.hunt_id);
    v_r := public.hr_hunt_enter_for(v_uid, p_slot, v_s.hunt_id, v_bag, v_s.preset, v_s.hours_limit);
    if coalesce(v_r->>'ok', 'false') <> 'true' then
      if coalesce((v_take->>'moved')::boolean, false) then raise exception using errcode = 'HRQ02', message = 'restart_refused'; end if;
      return public.hr_note_rejection('hunt_restart', p_slot, v_r);
    end if;
  exception when sqlstate 'HRQ02' then
    return public.hr_note_rejection('hunt_restart', p_slot, v_r);
  end;
  v_r := jsonb_build_object('ok', true, 'session', v_r->'session', 'version', v_r->'version')
      || public.hr_party_pending_walk(v_uid, p_slot, v_s.hunt_id, v_take);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

revoke execute on function public.hr_hunt_restart(integer, uuid, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_restart(integer, uuid, uuid) to authenticated;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────
-- (a) the shape: the three bodies are this file's; a signed-in client asks the verbs, nobody else; the helpers are nobody's; hygiene
--     STRICT is green
-- (b) ★ THE QA REPRO, the party's Start: Brannoc hunts, Hob invites him (pending), Hob's Enter with party goes alone and Brannoc stays
--     planned; Brannoc's hunt and Hob's end; Hob's Enter with party takes both, one instance, the plan spent
-- (c) ★ the joiner's own Enter: Hob's party hunts; Brannoc's hunt ends; Brannoc's Enter on that ground is seated and walks into that hunt
-- (d) ★ the partner's own Enter in no party (the invite's party swept): both go, Hob leading, one instance, the plan spent
-- (e) a planned hero that cannot walk in (no stamina) stays planned, named; the partner goes alone
-- (f) a refused Enter writes nothing: no seat, no party, the plan stands
-- (g) the joiner's own Enter with no party hunting for it is the newer choice: it goes alone and the plan is spent
-- (h) ★ Hunt again (hr_hunt_restart) of the partner in no party takes the planned hero too
do $chk$
declare
  c_a constant uuid := '000000d6-0000-4000-a000-0000001106a1';
  k   constant text := '000000d6-0000-4000-b000-0000';
  v jsonb; v_hunt text; v_pid uuid; v_n int; v_s uuid; v_bag jsonb := '[]'::jsonb; v_f text;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_party_start(integer,text,uuid)'::regprocedure)
     <> '75fffc503978589b0cb3df19b0f54ec2' then raise exception 'party-pending-start §3(a): hr_hunt_party_start is not this file''s'; end if;
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid)'::regprocedure)
     <> '7ecb43a1f3d1a5b41a8832e3110d4e3a' then raise exception 'party-pending-start §3(a): hr_hunt_enter is not this file''s'; end if;
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_restart(integer,uuid,uuid)'::regprocedure)
     <> 'b9ce633c7fa2e30aaf66f2a77f4363e8' then raise exception 'party-pending-start §3(a): hr_hunt_restart is not this file''s'; end if;
  foreach v_f in array array['public.hr_hunt_party_start(integer,text,uuid)', 'public.hr_hunt_enter(integer,text,jsonb,integer,integer,uuid)',
                             'public.hr_hunt_restart(integer,uuid,uuid)'] loop
    if has_function_privilege('anon', v_f, 'execute') or has_function_privilege('service_role', v_f, 'execute')
       or not has_function_privilege('authenticated', v_f, 'execute') then
      raise exception 'party-pending-start §3(a): the grants of % are wrong', v_f; end if;
  end loop;
  foreach v_f in array array['public.hr_party_pending_take(uuid,integer,text)', 'public.hr_party_pending_walk(uuid,integer,text,jsonb)'] loop
    if has_function_privilege('anon', v_f, 'execute') or has_function_privilege('authenticated', v_f, 'execute')
       or has_function_privilege('service_role', v_f, 'execute') or has_function_privilege('public', v_f, 'execute') then
      raise exception 'party-pending-start §3(a): % is callable by a client', v_f; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    if v_hunt is null then raise exception 'party-pending-start §3-harness: no ground'; end if;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'party-pending-start §3 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    for v_n in 0..2 loop   -- every slot is a starter (1036-four-starter-slots.sql)
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-pending-start §3-harness: hero % refused: %', v_n, v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;

    -- (b) Brannoc (0) hunts; Hob (1) invites him: planned, not seated
    v := public.hr_hunt_enter(0, v_hunt, v_bag, 0, null, (k || '00000b01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-pending-start §3(b)-harness: Brannoc''s enter: %', v; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_invite_own(1, 0, (k || '00000b02')::uuid);
    if coalesce(v->>'pending', '') <> 'true' then raise exception 'party-pending-start §3(b): the invite answered %', v - 'envelope'; end if;
    v_pid := public.hr_hunt_party_of(c_a, 1);
    -- ...Hob's Enter with party while Brannoc hunts: Hob goes, Brannoc stays planned
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_start(1, v_hunt, (k || '00000b03')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 1 or v ? 'joined' then raise exception 'party-pending-start §3(b): the first Start answered %', v; end if;
    if (select party_with from public.hero_plans where user_id = c_a and slot = 0) is distinct from 1::smallint then
      raise exception 'party-pending-start §3(b): the plan was spent while Brannoc hunted'; end if;
    -- ...both hunts end; Hob's Enter with party takes both
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_start(1, v_hunt, (k || '00000b04')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 2 or not (v->'joined' ? public.hr_character_name(c_a, 0)) then
      raise exception 'party-pending-start §3(b): the next Start answered %', v; end if;
    select count(*) into v_n from public.hunt_sessions where user_id = c_a and ended_at is null and instance_id = v_pid;
    if v_n <> 2 or public.hr_hunt_party_of(c_a, 0) is distinct from v_pid
       or (select party_with from public.hero_plans where user_id = c_a and slot = 0) is not null then
      raise exception 'party-pending-start §3(b): % seats on the instance, Brannoc in %, want 2, % and the plan spent', v_n, public.hr_hunt_party_of(c_a, 0), v_pid; end if;

    -- (c) Hob's party hunts; Brannoc's hunt ends, he leaves the party, he is planned again (an invite while he hunts); his own Enter on
    --     the party's ground seats him and walks him in
    v_s := (select id from public.hunt_sessions where user_id = c_a and slot = 0 and ended_at is null);
    perform public.hr_hunt_close(v_s, 'stamina', now(), true);
    perform public.hr_party_drop(v_pid, c_a, 0);
    insert into public.hero_plans (user_id, slot, party_with) values (c_a, 0, 1)
      on conflict (user_id, slot) do update set party_with = excluded.party_with;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is not null;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(0, v_hunt, v_bag, 0, null, (k || '00000c01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'party-pending-start §3(c): Brannoc''s Enter answered %', v; end if;
    if public.hr_hunt_party_of(c_a, 0) is distinct from v_pid
       or (select instance_id from public.hunt_sessions where user_id = c_a and slot = 0 and ended_at is null) is distinct from v_pid
       or (select party_with from public.hero_plans where user_id = c_a and slot = 0) is not null then
      raise exception 'party-pending-start §3(c): Brannoc did not walk into his partner''s hunt'; end if;

    -- (d) every hunt ends and the party goes (the sweep's close); Brannoc and Cora (2) are planned beside Hob, Cora with no stamina:
    --     (e) Hob's own Enter takes Brannoc and leaves Cora planned, named
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    perform public.hr_party_drop(v_pid, c_a, 0); perform public.hr_party_drop(v_pid, c_a, 1);
    insert into public.hero_plans (user_id, slot, party_with) values (c_a, 0, 1), (c_a, 2, 1)
      on conflict (user_id, slot) do update set party_with = excluded.party_with;
    update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = c_a and slot = 2;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is not null;
    -- (f) first a refused Enter (a Setup the hero never saved): nothing is written
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(1, v_hunt, v_bag, 7, null, (k || '00000f01')::uuid);
    if coalesce(v->>'ok', '') = 'true' then raise exception 'party-pending-start §3(f)-harness: Setup 7 was not refused'; end if;
    if public.hr_hunt_party_of(c_a, 1) is not null or public.hr_hunt_party_of(c_a, 0) is not null
       or (select party_with from public.hero_plans where user_id = c_a and slot = 0) is distinct from 1::smallint then
      raise exception 'party-pending-start §3(f): a refused Enter wrote a seat or spent a plan'; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(1, v_hunt, v_bag, 0, null, (k || '00000d01')::uuid);
    v_pid := public.hr_hunt_party_of(c_a, 1);
    if coalesce(v->>'ok', '') <> 'true' or not (v->'joined' ? public.hr_character_name(c_a, 0)) or v_pid is null
       or public.hr_hunt_party_of(c_a, 0) is distinct from v_pid
       or (select leader_slot from public.hunt_parties where id = v_pid) is distinct from 1::smallint then
      raise exception 'party-pending-start §3(d): Hob''s Enter answered %, party %', v - 'session', v_pid; end if;
    select count(*) into v_n from public.hunt_sessions where user_id = c_a and ended_at is null and instance_id = v_pid;
    if v_n <> 2 then raise exception 'party-pending-start §3(d): % seats on the instance, want 2', v_n; end if;
    if public.hr_hunt_party_of(c_a, 2) is not null or (select party_with from public.hero_plans where user_id = c_a and slot = 2) is distinct from 1::smallint
       or jsonb_array_length(coalesce(v->'waiting', '[]'::jsonb)) <> 1 then
      raise exception 'party-pending-start §3(e): Cora (no stamina) was seated, spent or not named: %', v->'waiting'; end if;

    -- (g) every hunt ends and the party goes; Cora, rested and still planned beside Hob (free, in no party), presses her own Enter: no
    --     party hunts for her to walk into, so it is the newer choice: she goes alone and the plan is spent
    perform public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    perform public.hr_party_drop(v_pid, c_a, 0); perform public.hr_party_drop(v_pid, c_a, 1);
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a and ended_at is not null;
    update public.player_state set stamina_ms = 36000000, stamina_at = now() where user_id = c_a and slot = 2;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_enter(2, v_hunt, v_bag, 0, null, (k || '00000a01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or public.hr_hunt_party_of(c_a, 2) is not null or public.hr_hunt_party_of(c_a, 1) is not null
       or (select party_with from public.hero_plans where user_id = c_a and slot = 2) is not null then
      raise exception 'party-pending-start §3(g): Cora''s own Enter answered %, plan %', v - 'session',
        (select party_with from public.hero_plans where user_id = c_a and slot = 2); end if;

    -- (h) Brannoc planned beside Hob again (both home, no party): Hob's Hunt again of the hunt that just ended takes Brannoc too
    insert into public.hero_plans (user_id, slot, party_with) values (c_a, 0, 1)
      on conflict (user_id, slot) do update set party_with = excluded.party_with;
    v_s := (select id from public.hunt_sessions where user_id = c_a and slot = 1 order by entered_at desc, id limit 1);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_restart(1, v_s, (k || '00000e01')::uuid);
    v_pid := public.hr_hunt_party_of(c_a, 1);
    if coalesce(v->>'ok', '') <> 'true' or not (v->'joined' ? public.hr_character_name(c_a, 0)) or v_pid is null
       or public.hr_hunt_party_of(c_a, 0) is distinct from v_pid
       or (select count(*) from public.hunt_sessions where user_id = c_a and ended_at is null and instance_id = v_pid) <> 2
       or (select party_with from public.hero_plans where user_id = c_a and slot = 0) is not null then
      raise exception 'party-pending-start §3(h): Hob''s Hunt again answered %, party %', v - 'session', v_pid; end if;

    raise exception using errcode = 'HRQ09', message = 'party-pending-start §3 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'party-pending-start §3: LEAKED a probe row'; end if;
  raise notice 'party-pending-start: a pending seat joins at the next Start of either hero, by every door; all green';
end $chk$;
