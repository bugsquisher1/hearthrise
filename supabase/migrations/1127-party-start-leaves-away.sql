-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1127-party-start-leaves-away.sql — A PARTY'S START TAKES THE SEATS THAT ARE HERE: AN AWAY SEAT STAYS IN TOWN WITH
--   ITS SEAT KEPT, AS AFTER A CARRY ON (lane/qa15-party, backend-architect, 2026-12-04; QA pass 15 player B, P2, reproduced 2/2).
--
-- STATUS: supabase/migration-notes/1127-party-start-leaves-away.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1106-party-pending-start.sql, whose hr_hunt_party_start it restates
--   (PINNED in §0; 1106's own §0 names this file's image, so a retry of 1106 finds it), and after every file on its base.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- EDGE: none (no engine file reads a party's Start). CLIENT: src/shell/go-ask.js (the leader is asked first: "Corwenna is away", Go without
--   Corwenna / Wait), src/shell/windows/hunts.js and hunt-summary.js (the press and its answer's `left`), src/data/text/hunts.js.
--
-- ── THE BUG (QA pass 15 B, shots shared-054, -062, -064) ─────────────────────
-- Brannoc leads Corwenna (another player); her page is closed. Day 1: the away card's Carry on started Brannoc's hunt on the party's
-- ground and Corwenna's row read "Away, seat kept 1 min". Day 3: Hunts, The Sewer, Enter with party answered "Nobody went in. Corwenna is
-- away.", Enter stayed lit with no way to go without her, and Brannoc sat a whole day idle on two bought hunting blocks.
-- WHY THE TWO PATHS DIFFERED: two doors start the same party, with two rules.
--   Carry on (hr_carry_on, 1024/1051/1107/1108) sends the caller's OWN heroes through hr_hunt_enter_for, one by one: the leader walks into
--     the party's instance and every other account's seat stays seated in town, its seat clock running (hr_party_seat_keep, 10 minutes
--     from its last sighting); back inside it, its own Enter (Join) takes it into the running hunt (2027-02-20: a member joins a hunt its
--     party is on); unseen past it, the minute sweep drops it.
--   Enter with party (hr_hunt_party_start) judged EVERY seat by hr_party_seat_ready and rolled the whole Start back when any one was not
--     ready, `away` included (2026-12-07's "an away member is not marched in unseen" became "nobody goes while anyone is away").
-- So the leader could go without an away seat by one door and never by the other, and the one he met in Hunts was the dead one.
--
-- ── THE ONE RULE ─────────────────────────────────────────────────────────────
-- A party's Start takes every seat that is HERE. A seat that is away (another account's hero not seen for hr_party_away_after, 75 s,
-- and not hunting) is never marched in unseen AND never holds the others back: it stays seated in town exactly as a Carry on leaves it
-- (its seat kept 10 minutes from its last sighting, the sweep's rule, unchanged), is named in the answer's `left`, and its own Enter while
-- the party hunts walks it in (Join). A seat that is here but cannot go (no stamina, short of supplies, hunting elsewhere, outgrown, a
-- job, the play cap ...) still holds the Start back and is named, as before (PARTY_SPEC §1.5: it is present and can act). The leader's own
-- heroes are never away. The leader is asked first in the client ("Corwenna is away": Go without Corwenna / Wait); the server never
-- needed that consent to be safe: the leader's own Enter and Carry on already open the party's ground alone (PF-LEADER).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_hunt_party_start(p_slot int, p_hunt text, p_idem uuid) -> jsonb   RESTATED WHOLE (1106's body; signature, grants, gate, locks, key
--   and refusals unchanged). In its seat loop a seat hr_party_seat_ready answers `away` is skipped: not entered, not a refusal, named.
--   Answers { ok, entered, party, joined?, waiting?, left? } where left = [{ seat, name, error: 'away' }] (the names hr_character_name
--   reads now; never a client string). Refusals as before: not_signed_in, bad_slot, bad_idem, rate_limited, no_ground, no_party,
--   not_leader, party_hunting, not_ready (only seats that are here), already_hunting (nothing to enter: every other seat away and the
--   leader in already), intent_mismatch (hr_intent_replay's).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged. The same locks in the same order (the parties sorted, every seat's character in seat order, the planned heroes, the play
--   locks); the away seat's character is still locked, so a Start never races that hero's own Enter. hr_party_away reads the presence row
--   under no lock: a heartbeat landing during the Start makes the seat here or away for this Start, either answer is one the leader may
--   be given (the answer names who stayed). The key: hr_intent_replay before the gate; the receipt (with `left`) under the key.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None new. No gold, item, XP, stamina or price moves; no new verb, argument, grant, table or column. A leader could already open the
--   party's ground without its away seats (its own Enter, Carry on); this door now does what those do. The away seat is never written:
--   no session, no bag, no charge, its membership and seat clock untouched. Bought hunting blocks (1058) are not touched: an idle pool is
--   never lowered by resting (hr_stamina_of: greatest(stored, rested)), so the leader's blocks were held, never lost, and now spendable.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Off the settle path. Per Start, at most one jsonb element per away seat (at most three). No rows; a Start that used to refuse now opens
--   the sessions it always opens when everyone is here.
--
-- GUARDS: tests/party-flow.mjs PF-START (the away seat stays, the here seats go, it Joins, a here seat not ready holds it back, the sweep
--   keeps its rule while the party hunts) and PF-AWAY-CLOSED (browser closed: the world tick settles the instance without it);
--   tests/party-ui.mjs UI-AWAY (the hunt viewed: the ask, Wait, Go without, the answer's words); §4 below.
-- REVERSIBLE: restate hr_hunt_party_start from 1106-party-pending-start.sql (md5 75fffc503978589b0cb3df19b0f54ec2) and take this file's
--   md5 out of 1106's §0 list. Nothing else moved.
-- WIPE: nothing to keep (no table).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- The restated body is 1106's image (the replayed chain on set/v0.2.144) or this file's own (a second apply): md5 of prosrc, carriage
-- returns removed.
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)') is null
     or to_regprocedure('public.hr_party_away(uuid,integer,timestamp with time zone)') is null
     or to_regprocedure('public.hr_company_seat_pending(uuid,integer)') is null
     or to_regprocedure('public.hr_play_lock_seats(uuid)') is null then
    raise exception 'PRECONDITION: a helper this file reads is missing (apply 1106-party-pending-start.sql first)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_party_start(integer,text,uuid)');
  if v_md5 is null or v_md5 not in ('75fffc503978589b0cb3df19b0f54ec2', 'ea1769db980b3aca69b51658264d9eeb') then
    raise exception 'PIN: hr_hunt_party_start prosrc md5 is %, expected 1106-party-pending-start.sql''s 75fffc50 or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 THE START TAKES THE SEATS THAT ARE HERE ───────────────────────────────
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
  -- PARTY-START-LEAVES-AWAY (1127-party-start-leaves-away.sql): an away seat stays in town with its seat kept, named in `left`, as a
  -- Carry on leaves it; it joins the running hunt by its own Enter. A seat that is here and cannot go still holds the Start back.
  c_verb constant text := 'hunt_party_start';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype;
  v_m record; v_last public.hunt_sessions%rowtype; v_not jsonb := '[]'::jsonb; v_n int := 0; v_why jsonb;
  v_id uuid; v_js int[]; v_j int; v_joined jsonb := '[]'::jsonb; v_waiting jsonb := '[]'::jsonb; v_left jsonb := '[]'::jsonb;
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
  -- EVERY SEAT THAT IS HERE, OR NONE: one subtransaction (the ground included), rolled back when any seat that is here cannot enter.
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
      -- PARTY-START-LEAVES-AWAY: an away seat (never the leader's account: hr_party_seat_ready asks only another's) stays seated in town,
      -- untouched, and is named; the Start goes on with the seats that are here.
      if v_why->>'error' = 'away' then
        v_left := v_left || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot),
                                                                 'error', 'away'));
        continue;
      end if;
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
      || case when jsonb_array_length(v_waiting) > 0 then jsonb_build_object('waiting', v_waiting) else '{}'::jsonb end
      || case when jsonb_array_length(v_left) > 0 then jsonb_build_object('left', v_left) else '{}'::jsonb end;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r;
end $fn$;

revoke execute on function public.hr_hunt_party_start(integer, text, uuid) from public, anon, service_role;
grant  execute on function public.hr_hunt_party_start(integer, text, uuid) to authenticated;

-- ── §4 SELF-CHECK (executes the rule; everything it writes rolls back) ───────
-- (a) the shape: the body is this file's; a signed-in client asks the verb, nobody else; grant hygiene STRICT is green
-- (b) ★ THE QA REPRO: Ash leads Bree (here) and Cael (another player, page closed 5 minutes): Ash's Enter with party opens Ash's and
--     Bree's hunts on the party's ground in its instance, names Cael in `left`, and Cael is untouched: still seated, no session, no
--     bag, no notice of a hunt of its own
-- (c) the same key answers its receipt (Cael named) and opens nothing more
-- (d) ★ Cael comes back inside the seat keep: Cael's own Enter (Join) walks into the party's running hunt, one instance
-- (e) a seat that is here and cannot go (Bree out of stamina) still holds the Start back, named, nobody entered; Cael, away again, is not
--     named among the seats that held it back
do $chk$
declare
  c_a constant uuid := '000000d6-0000-4000-a000-0000001127a1';
  c_b constant uuid := '000000d6-0000-4000-a000-0000001127b2';
  c_c constant uuid := '000000d6-0000-4000-a000-0000001127c3';
  k   constant text := '000000d6-0000-4000-b000-0000';
  v jsonb; v2 jsonb; v_hunt text; v_pid uuid; v_n int; v_f text;
begin
  -- (a)
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_party_start(integer,text,uuid)'::regprocedure)
     <> 'ea1769db980b3aca69b51658264d9eeb' then raise exception 'party-start-leaves-away §4(a): hr_hunt_party_start is not this file''s'; end if;
  v_f := 'public.hr_hunt_party_start(integer,text,uuid)';
  if has_function_privilege('anon', v_f, 'execute') or has_function_privilege('service_role', v_f, 'execute')
     or not has_function_privilege('authenticated', v_f, 'execute') then
    raise exception 'party-start-leaves-away §4(a): the grants of % are wrong', v_f; end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    if v_hunt is null then raise exception 'party-start-leaves-away §4-harness: no ground'; end if;
    foreach v_f in array array[c_a::text, c_b::text, c_c::text] loop
      insert into auth.users (id) values (v_f::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_f::uuid, 'Probe Away' || right(v_f, 1))
        on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_f::uuid, 'party-start-leaves-away §4') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_f, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'party-start-leaves-away §4-harness: hero refused: %', v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_a, c_b, c_c);
    -- Ash and Bree have the game open; Cael's page closed five minutes ago (seat kept 5 more)
    insert into public.social_presence (user_id, slot, seen_at) values (c_a, 0, now()), (c_b, 0, now()), (c_c, 0, now() - interval '5 minutes')
      on conflict (user_id) do update set seen_at = excluded.seen_at;
    -- the party the invites made, planted (the Start is under test, not the invite)
    v_pid := gen_random_uuid();
    insert into public.hunt_parties (id, leader_user, leader_slot, max_size) values (v_pid, c_a, 0, 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat, joined_at)
      values (v_pid, c_a, 0, 0, now() - interval '10 minutes'), (v_pid, c_b, 0, 1, now() - interval '10 minutes'),
             (v_pid, c_c, 0, 2, now() - interval '10 minutes');
    if not public.hr_party_away(c_c, 0, now() - interval '10 minutes') or public.hr_party_away(c_b, 0, now() - interval '10 minutes') then
      raise exception 'party-start-leaves-away §4-harness: Cael is not away or Bree is'; end if;

    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_hunt_party_start(0, v_hunt, (k || '11270b01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 2
       or v->'left' <> jsonb_build_array(jsonb_build_object('seat', 2, 'name', public.hr_character_name(c_c, 0), 'error', 'away')) then
      raise exception 'party-start-leaves-away §4(b): the Start answered %', v - 'party'; end if;
    select count(*) into v_n from public.hunt_sessions where instance_id = v_pid and ended_at is null and user_id in (c_a, c_b);
    if v_n <> 2 or (select hunt_id from public.hunt_parties where id = v_pid) is distinct from v_hunt then
      raise exception 'party-start-leaves-away §4(b): % here seats on the instance, ground %', v_n, (select hunt_id from public.hunt_parties where id = v_pid); end if;
    if exists (select 1 from public.hunt_sessions where user_id = c_c) or exists (select 1 from public.hunt_bag where user_id = c_c)
       or public.hr_hunt_party_of(c_c, 0) is distinct from v_pid
       or (select joined_at from public.hunt_party_members where party_id = v_pid and user_id = c_c) <> now() - interval '10 minutes' then
      raise exception 'party-start-leaves-away §4(b): the away seat was entered, written or unseated'; end if;

    -- (c)
    delete from public.hr_rate_counters where user_id = c_a;
    v2 := public.hr_hunt_party_start(0, v_hunt, (k || '11270b01')::uuid);
    if v2->'left' is distinct from v->'left' or (v2->>'entered')::int <> 2
       or (select count(*) from public.hunt_sessions where instance_id = v_pid and ended_at is null) <> 2 then
      raise exception 'party-start-leaves-away §4(c): the replayed key answered % and moved something', v2 - 'party'; end if;

    -- (d)
    update public.social_presence set seen_at = now() where user_id = c_c;
    perform set_config('request.jwt.claim.sub', c_c::text, true);
    v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '11270d01')::uuid);
    if coalesce(v->>'ok', '') <> 'true'
       or (select instance_id from public.hunt_sessions where user_id = c_c and ended_at is null) is distinct from v_pid then
      raise exception 'party-start-leaves-away §4(d): Cael''s Join answered %', v - 'session'; end if;

    -- (e)
    perform public.hr_hunt_close(h.id, 'left', now(), true) from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id in (c_a, c_b, c_c);
    update public.player_state set active_kind = 'idle', active_id = null where user_id in (c_a, c_b, c_c);
    update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = c_b and slot = 0;
    update public.social_presence set seen_at = now() - interval '5 minutes' where user_id = c_c;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_start(0, v_hunt, (k || '11270e01')::uuid);
    if v->>'error' is distinct from 'not_ready'
       or v->'seats' <> jsonb_build_array(jsonb_build_object('seat', 1, 'name', public.hr_character_name(c_b, 0), 'error', 'no_stamina'))
       or exists (select 1 from public.hunt_sessions where instance_id = v_pid and ended_at is null) then
      raise exception 'party-start-leaves-away §4(e): a here seat with no stamina answered %, % open', v,
        (select count(*) from public.hunt_sessions where instance_id = v_pid and ended_at is null); end if;

    raise exception using errcode = 'HRQ27', message = 'party-start-leaves-away §4 complete - rolling back';
  exception when sqlstate 'HRQ27' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b, c_c)) then raise exception 'party-start-leaves-away §4: LEAKED a probe row'; end if;
  raise notice 'party-start-leaves-away: a party''s Start takes the seats that are here, an away seat stays seated; all green';
end $chk$;
