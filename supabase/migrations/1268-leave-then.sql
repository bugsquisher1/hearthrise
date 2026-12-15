-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1268-leave-then.sql — LEAVE THE HUNT, THEN JOIN OR INVITE: ONE INTENT, FINISHED BY THE SERVER ONCE THE HEROES ARE
--   HOME (lane/k9778z-leave, backend-architect, 2026-12-15; Fable blind playthroughs 2026-12-14 fixes.md "Still open, needs a server lane" 1).
--
-- STATUS: supabase/migration-notes/1268-leave-then.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base (set/v0.3.12, 1266 the last; renumbered
--   from 1250 on merge, 1251-1260 held for a grounds lane). 1267-piece-give.sql (hr_piece_give, trait_pieces) shares no function with it.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §8 self-check.
--
-- ── THE BUG ──────────────────────────────────────────────────────────────────
-- A Leave lands at the server's settle, about 30 s after the press (live horizon: a death the browser foresaw is never dodged). Two presses
--   that need the hero home first ran as a SEQUENCE IN THE BROWSER: Join a friend's party from a hunt (src/session/party-home.js
--   homeThenJoin: the joiner and one party mate leave, the page reads them home, then hr_hunt_party_join_with) and Invite from a hunt
--   (homeThenInvite: refused hunt_open, the hero leaves, the page reads it home, the invite again). Close the tab in those 30 s and the
--   heroes come home and stand idle: the Join or the invite never goes, nothing says why (blind playthroughs 2026-12-13/14).
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- The press is ONE intent. The server sends home the named heroes still out (each its own Leave, hr_hunt_leave_pending: it lands at the
--   settle, exactly as a Leave press) and RECORDS what follows on a plan. When every one of them is home, the server runs what follows
--   through the verb a player's own press uses, as that player, re-checking every gate at that moment; a gate that fails drops the plan
--   with the verb's own refusal, which the hero's envelope names (never part of it: the verbs refuse before they write). The same rows land
--   with the page open or closed: no client takes part after the press. A press with nobody out runs the verb at once (its answer, `now`).
--   One waiting plan a hero: a new press replaces it (plan_replaced). A player who sends the hero out again first wins (moved_on). A plan
--   still waiting 30 minutes after the press is dropped (plan_expired).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hunt_leave_plans   NEW table, server-only (RLS on, no policy, every client role revoked; read through the envelope section below).
--   One row a press that had to wait: the hero (user_id, slot), kind join | invite, args (join: invite id + the bring list; invite: the
--   target's account and hero, resolved at the press), slots (the hero first, then the heroes that came home with it), waits (their open
--   hunts at the press), name (who the follow-up names, from hunt_party_invites / hr_character_name, never the client), state
--   waiting | done | dropped, why, result (the verb's names), idem, created_at, tried_at (the last finish that answered a transient
--   refusal or raised: the queue's order), done_at. Finished rows are kept two days.
-- hr_hunt_leave_join(p_slot int, p_invite uuid, p_bring int[], p_leave int[], p_idem uuid) -> jsonb   NEW, authenticated. "Join" on a
--   hero out hunting: the invite to p_slot is answered with hr_hunt_party_join_with(p_slot, p_invite, p_bring) once p_slot and the heroes
--   p_leave (each in p_bring, each once, at most three) are home. ok: { ok, pending: true, leave_then: <section>, envelopes: { slot: state } }
--   (rule 11: every hero it sent home), or, nobody out, hr_hunt_party_join_with's own answer + now: true. Refusals, nothing written:
--   not_signed_in, bad_slot, bad_idem, no_invite (absent, or not this hero's), bad_bring, bad_leave, rate_limited, no_character,
--   invite_expired (the invite or its party gone), hunt_leaving (a named hero is changing ground: it would not come home; named), and the
--   join's own refusals on the at-once path.
-- hr_hunt_leave_invite(p_slot int, p_target uuid, p_target_slot int, p_name text, p_idem uuid) -> jsonb   NEW, authenticated. "Invite" on
--   a hero out hunting: exactly one of p_target (an account; p_target_slot its hero, or null: the server's pick, as hr_hunt_party_invite_player)
--   or p_name (as hr_hunt_party_invite). The target is resolved at the press. The hero comes home first ONLY when the invite needs it
--   (another account's hero, this hero in no party, out hunting: hr_party_invite_core's hunt_open); then hr_hunt_party_invite_player goes.
--   Any other invite goes now (its answer + now: true). Refusals: not_signed_in, bad_slot, bad_idem, no_player, bad_name, no_such_name,
--   self, rate_limited, no_character, unavailable (a block either way), hunt_leaving, and the invite's own on the at-once path.
-- hr_leave_then_view(user, slot) -> jsonb   owner-only, the envelope section `leave_then` (hr_state_sections): { plan } with plan the
--   plan naming this hero (as the asker or a hero it brought home) that waits, else the one finished last in the last ten minutes, else null:
--   { id, kind, state, actor, heroes, name, why, at, done_at, result }. Every envelope replaces it.
-- hr_leave_then_run(plan) -> jsonb | null, hr_leave_then_sweep(limit) -> int   owner-only. THE FINISH: the cron job hr-leave-then runs the
--   sweep every 10 seconds (a waiting plan whose heroes are all home, or past 30 minutes), longest untried first: by
--   coalesce(tried_at, created_at), so a plan its door keeps refusing for now (rate_limited, intent_in_flight) or that raises goes to the
--   back of the queue each time and never holds the front for 30 minutes (Security S-113 C-1). hr_leave_then_key, hr_leave_then_open internal.
--
-- ── WHY THE FINISH IS NOT INSIDE THE SETTLE ──────────────────────────────────
-- The settle holds the instance, every member's hero lock and the account purses (hr_hunt_apply_instance). A Join or an invite takes the
--   PARTY rows first and the hero locks after (hr_hunt_party_join_with, hr_party_invite_core, hr_party_seat_own). Running one inside the
--   settle takes them in the other order: a deadlock with any party press of the same heroes, and the whole settle (every member's value)
--   rolled back with it. So the settle is not touched at all (no body here moves on the settle path), and the finish is its own
--   transaction, in the house order, through the one door each follow-up has: 2027-04-25-hunt-itinerary.sql and 1186-keep-going.sql's
--   reasoning and shape (a plan the settle's end makes due, finished by a sweep as the hero's own player). At most 10 s after the
--   settle that brings the last hero home, the same whether anybody watches.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Lock order. A press: its client key's own lock (hr_intent_replay: a try, it never waits), then the account's plan key (hr_leave_then_key,
--   an advisory xact lock) BEFORE its rate gate (hr_rpc_gate('party'): hr_rate_ok's UPSERT holds the account's 'party' counter row to
--   commit), then EITHER the follow-up's own door (nobody out: its own key, the same counter row, its party rows, then its hero locks) OR
--   each named hero's hunt lock in slot order (hr_hunt_lock, then hr_hunt_leave_pending re-enters it), every gate read under them before
--   any write, then the hero's waiting plan row (replaced). The finish: the plan row (for update skip locked), the account's plan key (TRY:
--   a press of that account in flight leaves the plan to the next sweep), then the door (its key, the 'party' counter row, party rows, hero
--   locks). So the plan key comes before the counter row on both sides (Security S-113 C-2: a press that took the counter row first and
--   then waited on the key a finish held, while that finish's door waited on the row, was a deadlock), and the finish waits on nothing a
--   press holds. The sweep's stamp of a plan whose finish raised takes the row only if no one holds it (skip locked). A settle takes
--   neither the plan key nor a plan row.
-- Keys. The press: hr_intent_replay on the client key and a verb string naming every argument (a key replayed for other arguments is
--   intent_mismatch); a stored answer is replayed and writes nothing. The door it calls at once runs on md5('leave_then_now:' || key);
--   the finish's on md5('leave_then:' || plan id), so a finish that ran answers its receipt and seats nobody twice. A plan leaves
--   `waiting` once (where state = 'waiting'); a transient refusal (rate_limited, intent_in_flight) or a finish that raises keeps it waiting
--   and stamps tried_at, which sends it behind every plan not tried since (the sweep's order).
--   Two sweeps never finish one plan twice (the row lock, skip locked). One waiting plan a hero: a unique partial index.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- Two authenticated verbs naming a slot, an invite id, own slot lists, a target account/hero or a name, and a key. NO VALUE MOVES: no
--   gold, item, XP, stamina, price or ranking. What they can do is exactly what the player's own presses already could, in sequence: a
--   Leave of the caller's OWN heroes (hr_hunt_leave's statement, landing at the settle: a death seen coming is still never dodged), then
--   ONE call of hr_hunt_party_join_with or hr_hunt_party_invite_player AS THE SAME PLAYER (its JWT subject for the call, then put back),
--   with every one of that verb's gates, its rate gate and its journal, re-run at the finish. Nothing names another player's hero but the
--   invite's target (resolved by the same lookups the invite verbs use; a block refuses at the press and again at the finish). The plan's
--   names are the server's (hr_character_name). A forged invite id, another hero's invite, a slot list naming a hero twice or a leaver the
--   Join does not ask for is refused before any write. The finish impersonates only the plan's own account, inside its own transaction.
--   Pre-EA Security list S-113 (docs/design/redesign/13-security-list.md).
--
-- ── COST (100x players: about 2,400 accounts) ────────────────────────────────
-- Per settle: NOTHING (no settle body moves; tests/per-player-cost.mjs's statements are untouched). Per envelope: one indexed probe of
--   hunt_leave_plans (user_id, created_at desc), almost always empty: ~40 B ({"plan": null}). Per press that waits: the Leaves, one plan
--   row (~300 B), the envelopes of the heroes it sent home (rule 11). Per 10 s: one probe of the partial index on waiting plans (empty
--   unless a plan waits) and one of the finished index for retention. Rows: a few presses an account a day, kept two days: under
--   20,000 rows (~6 MB) at 100x. No ledger row (no value moves; the door's own player_intents receipt and the plan row are the record).
--
-- EDGE: none. CLIENT: src/session/party-home.js (homeThenJoin / homeThenInvite send ONE intent and read the plan's end only for display),
--   src/session/party-intents.js (leaveThenJoin / leaveThenInvite), src/session/leave-then-sections.js (the section's reader).
-- REVERSIBLE: unschedule hr-leave-then (hr_cron_drop); delete the hr_state_sections row 'leave_then' and the two hr_client_rpc_baseline
--   rows; drop the seven functions and the table. Plans waiting at that moment are lost: their heroes come home and wait in town, the old
--   behaviour of a closed tab. No other body moved.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS (no body is restated here, so nothing is pinned) ─────────
do $mig$
begin
  if to_regprocedure('public.hr_hunt_party_join_with(integer,uuid,integer[],uuid)') is null then
    raise exception 'PRECONDITION: apply 1238-party-join-with.sql first (hr_hunt_party_join_with)'; end if;
  if to_regprocedure('public.hr_hunt_party_invite_player(integer,uuid,integer,uuid)') is null
     or to_regprocedure('public.hr_hunt_leave_pending(uuid,integer)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_character_name(uuid,integer)') is null or to_regprocedure('public.hr_character_by_name(text)') is null
     or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_rpc_gate(text)') is null or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regprocedure('public.hr_hunt_party_of(uuid,integer)') is null or to_regprocedure('public.hr_social_blocked(uuid,uuid)') is null
     or to_regprocedure('public.hr_party_invite_ttl()') is null or to_regprocedure('public.hr_frame_send(uuid,integer,jsonb)') is null
     or to_regprocedure('public.hr_assert_grant_hygiene(boolean)') is null then
    raise exception 'PRECONDITION: a door or helper this file calls is missing (party verbs, the Leave, the intent journal, the envelope)'; end if;
  if to_regclass('public.hunt_party_invites') is null or to_regclass('public.hr_state_sections') is null
     or to_regclass('public.hr_client_rpc_baseline') is null or to_regclass('public.social_presence') is null then
    raise exception 'PRECONDITION: hunt_party_invites, hr_state_sections, hr_client_rpc_baseline or social_presence is missing'; end if;
end $mig$;

-- ── §1 THE PLANS ─────────────────────────────────────────────────────────────
create table if not exists public.hunt_leave_plans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null,
  slot       integer not null,
  kind       text not null check (kind in ('join', 'invite')),
  args       jsonb not null check (jsonb_typeof(args) = 'object' and octet_length(args::text) <= 512),
  slots      integer[] not null check (cardinality(slots) between 1 and 4 and slots[1] = slot),
  waits      uuid[] not null check (cardinality(waits) <= 4),
  name       text check (name is null or length(name) <= 64),
  state      text not null default 'waiting' check (state in ('waiting', 'done', 'dropped')),
  why        text check (why is null or why ~ '^[a-z_]{1,48}$'),
  result     jsonb check (result is null or (jsonb_typeof(result) = 'object' and octet_length(result::text) <= 2048)),
  idem       uuid not null,
  created_at timestamptz not null default now(),
  tried_at   timestamptz,
  done_at    timestamptz,
  constraint hunt_leave_plans_char_fk foreign key (user_id, slot) references public.player_state (user_id, slot) on delete cascade,
  constraint hunt_leave_plans_done_ck check ((state = 'waiting') = (done_at is null))
);
create unique index if not exists hunt_leave_plans_one_waiting on public.hunt_leave_plans (user_id, slot) where state = 'waiting';
create index if not exists hunt_leave_plans_recent on public.hunt_leave_plans (user_id, created_at desc);
create index if not exists hunt_leave_plans_due on public.hunt_leave_plans ((coalesce(tried_at, created_at)), id) where state = 'waiting';
create index if not exists hunt_leave_plans_done on public.hunt_leave_plans (done_at) where state <> 'waiting';
alter table public.hunt_leave_plans enable row level security;
revoke all on public.hunt_leave_plans from public, anon, authenticated, service_role;
comment on table public.hunt_leave_plans is
  '1268-leave-then.sql: what follows a Leave pressed with a Join or an Invite (one row a press that had to wait for heroes to come home). Written by hr_leave_then_open (the press) and hr_leave_then_run (the finish, through the door the player''s own press uses); read through the leave_then envelope section. Finished rows kept two days.';

-- ── §2 THE HELPERS (owner-only) ──────────────────────────────────────────────
-- THE ACCOUNT'S PLAN KEY: the first lock a press and a finish take. p_wait false: try (the finish leaves a busy account to the next sweep).
create or replace function public.hr_leave_then_key(p_user uuid, p_wait boolean)
returns boolean language plpgsql volatile set search_path = public, pg_catalog as $fn$
-- LEAVE-THEN (1268-leave-then.sql)
begin
  if p_wait then
    perform pg_advisory_xact_lock(hashtextextended('hr:leave_then:' || p_user::text, 0));
    return true;
  end if;
  return pg_try_advisory_xact_lock(hashtextextended('hr:leave_then:' || p_user::text, 0));
end $fn$;

-- THE ENVELOPE SECTION `leave_then`: the plan naming this hero that waits, else the newest one finished in the last ten minutes.
-- plpgsql in tools/gen-plan-cache.mjs's form: every hr_state_of calls it, and PostgreSQL 17 re-plans a SET-clause SQL body per call (SB-3).
create or replace function public.hr_leave_then_view(p_user uuid, p_slot integer)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
-- PLAN-CACHE (1268-leave-then.sql): the SQL body below, verbatim, planned once per backend.
#variable_conflict use_column
begin
  return (select hr_q.v from (
  -- LEAVE-THEN (1268-leave-then.sql)
  select jsonb_build_object('plan', (
    select jsonb_build_object('id', p.id, 'kind', p.kind, 'state', p.state, 'actor', p.slot, 'heroes', to_jsonb(p.slots), 'name', p.name,
                              'why', p.why, 'at', p.created_at, 'done_at', p.done_at, 'result', p.result)
      from public.hunt_leave_plans p
     where p.user_id = p_user and p_slot = any (p.slots)
       and (p.state = 'waiting' or p.done_at > now() - interval '10 minutes')
     order by p.state = 'waiting' desc, coalesce(p.done_at, p.created_at) desc, p.created_at desc, p.id desc
     limit 1))
   where exists (select 1 from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot)
  ) as hr_q(v) limit 1);
end
$fn$;

-- THE PRESS THAT WAITS: every named hero out hunting is sent home and the follow-up recorded. Every gate is read under the heroes' locks
-- (slot order) before the first write, so a refusal writes nothing. Answers { ok, plan } or a refusal.
create or replace function public.hr_leave_then_open(p_uid uuid, p_slot integer, p_kind text, p_args jsonb, p_slots integer[], p_name text, p_idem uuid)
returns jsonb language plpgsql volatile set search_path = public, pg_catalog as $fn$
-- LEAVE-THEN (1268-leave-then.sql)
declare
  v_sl int; v_s public.hunt_sessions%rowtype; v_out int[] := '{}'::int[]; v_waits uuid[] := '{}'::uuid[]; v_id uuid;
begin
  for v_sl in select distinct s from unnest(p_slots) s order by 1 loop
    v_s := public.hr_hunt_lock(p_uid, v_sl);
    if v_s.id is null then continue; end if;
    -- A CHANGE OF GROUND already pending ends the hunt in another one (hr_hunt_change): the hero would never come home.
    if v_s.change_at is not null then
      return jsonb_build_object('ok', false, 'error', 'hunt_leaving', 'name', public.hr_character_name(p_uid, v_sl)); end if;
    v_out := v_out || v_sl;
  end loop;
  -- THE LEAVES: hr_hunt_leave's own statement (pending, landing at the settle; one already leaving keeps its instant).
  foreach v_sl in array v_out loop
    v_s := public.hr_hunt_leave_pending(p_uid, v_sl);
    v_waits := v_waits || v_s.id;
  end loop;
  -- ONE WAITING PLAN A HERO: a new press replaces the last.
  update public.hunt_leave_plans set state = 'dropped', why = 'plan_replaced', done_at = now()
   where user_id = p_uid and slot = p_slot and state = 'waiting';
  insert into public.hunt_leave_plans (user_id, slot, kind, args, slots, waits, name, idem)
    values (p_uid, p_slot, p_kind, p_args, p_slots, v_waits, p_name, p_idem)
    returning id into v_id;
  return jsonb_build_object('ok', true, 'plan', v_id, 'out', to_jsonb(v_out));
end $fn$;

-- ── §3 JOIN FROM A HUNT ──────────────────────────────────────────────────────
create or replace function public.hr_hunt_leave_join(p_slot integer, p_invite uuid, p_bring integer[], p_leave integer[], p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- LEAVE-THEN (1268-leave-then.sql): the Join, pressed on a hero out hunting. See the file header.
declare
  c_verb constant text := 'hunt_leave_join';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_i public.hunt_party_invites%rowtype;
  v_bring int[] := coalesce(p_bring, '{}'::int[]); v_leave int[] := coalesce(p_leave, '{}'::int[]); v_slots int[]; v_env jsonb := '{}'::jsonb; v_sl int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_invite is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  -- THE BRING LIST is the Join's own rule (hr_hunt_party_join_with): up to three more own heroes, each once, never the invited one.
  if cardinality(v_bring) > 3 or exists (select 1 from unnest(v_bring) b where b is null or b < 0 or b > 5 or b = p_slot)
     or (select count(distinct b) from unnest(v_bring) b) <> cardinality(v_bring) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_bring')); end if;
  -- THE HEROES THAT COME HOME WITH IT: each one the Join asks for, each once.
  if cardinality(v_leave) > 3 or exists (select 1 from unnest(v_leave) l where l is null or not (l = any (v_bring)))
     or (select count(distinct l) from unnest(v_leave) l) <> cardinality(v_leave) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_leave')); end if;
  v_verb := c_verb || ':' || p_invite::text || ':' || array_to_string(v_bring, ',') || ':' || array_to_string(v_leave, ',');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PLAN KEY BEFORE THE RATE GATE (the header's lock order: the finish holds this key when its door takes the 'party' counter row)
  perform public.hr_leave_then_key(v_uid, true);
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE INVITE: this hero's, alive, its party open. Read again by the Join itself at the finish.
  select * into v_i from public.hunt_party_invites i where i.id = p_invite and i.to_user = v_uid and i.to_slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_invite')); end if;
  if v_i.created_at <= now() - public.hr_party_invite_ttl()
     or not exists (select 1 from public.hunt_parties p where p.id = v_i.party_id and p.closed_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'invite_expired')); end if;
  v_slots := array[p_slot] || v_leave;
  if not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = any (v_slots) and h.ended_at is null) then
    -- NOBODY OUT: the Join goes now, through its own door (its party rows, its hero locks, its gates, its answer and envelopes).
    v_r := public.hr_hunt_party_join_with(p_slot, p_invite, v_bring, md5('leave_then_now:' || p_idem::text)::uuid);
    if coalesce(v_r->>'ok', 'false') = 'true' then
      insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
        values (v_uid, p_idem, p_slot, v_verb, (v_r - 'envelopes') || jsonb_build_object('now', true), now())
        on conflict (user_id, intent_id) do nothing;
    end if;
    return v_r || jsonb_build_object('now', true);
  end if;
  v_r := public.hr_leave_then_open(v_uid, p_slot, 'join', jsonb_build_object('invite', p_invite, 'bring', to_jsonb(v_bring)), v_slots,
                                    public.hr_character_name(v_i.from_user, v_i.from_slot), p_idem);
  if coalesce(v_r->>'ok', 'false') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_r := jsonb_build_object('ok', true, 'pending', true, 'leave_then', public.hr_leave_then_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  foreach v_sl in array v_slots loop v_env := v_env || jsonb_build_object(v_sl::text, public.hr_state_of(v_uid, v_sl)); end loop;
  return v_r || jsonb_build_object('envelopes', v_env);   -- rule 11: every hero the press sent home
end $fn$;

-- ── §4 INVITE FROM A HUNT ────────────────────────────────────────────────────
create or replace function public.hr_hunt_leave_invite(p_slot integer, p_target uuid, p_target_slot integer, p_name text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- LEAVE-THEN (1268-leave-then.sql): the Invite, pressed on a hero out hunting. See the file header.
declare
  c_verb constant text := 'hunt_leave_invite';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_t record; v_tu uuid; v_ts int;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- ONE TARGET: an account (and its hero, or none: the server's pick, as hr_hunt_party_invite_player) or a name (as hr_hunt_party_invite).
  if (p_target is null) = (p_name is null) or (p_target_slot is not null and (p_target_slot < 0 or p_target_slot > 5))
     or (p_name is not null and p_target_slot is not null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  if p_name is not null and length(btrim(p_name)) not between 3 and 40 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_name')); end if;
  v_verb := c_verb || ':' || coalesce(p_target::text || ':' || coalesce(p_target_slot::text, '-'), 'name:' || left(md5(lower(btrim(p_name))), 16));
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PLAN KEY BEFORE THE RATE GATE (the header's lock order)
  perform public.hr_leave_then_key(v_uid, true);
  if not public.hr_rpc_gate('party') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE TARGET, resolved by the invite verbs' own lookups (a name, else the account's hero on screen, else its first).
  if p_name is not null then
    select * into v_t from public.hr_character_by_name(p_name);
    if v_t.user_id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_such_name')); end if;
    v_tu := v_t.user_id; v_ts := v_t.slot;
  else
    v_tu := p_target;
    v_ts := coalesce(p_target_slot, (select sp.slot from public.social_presence sp where sp.user_id = p_target), 0);
  end if;
  if not exists (select 1 from public.player_state where user_id = v_tu and slot = v_ts) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_player')); end if;
  if v_tu = v_uid and v_ts = p_slot then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'self')); end if;
  -- THE HERO COMES HOME ONLY WHEN THE INVITE NEEDS IT: another account's hero, this hero in no party, out hunting (the first invite makes
  --   the party, in town: hr_party_invite_core's hunt_open). An own hero is planned in by the door; a hero in a party invites from a hunt.
  if v_tu = v_uid or public.hr_hunt_party_of(v_uid, p_slot) is not null
     or not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = p_slot and h.ended_at is null) then
    v_r := public.hr_hunt_party_invite_player(p_slot, v_tu, v_ts, md5('leave_then_now:' || p_idem::text)::uuid);
    if coalesce(v_r->>'ok', 'false') <> 'true' then return v_r || jsonb_build_object('now', true); end if;
    v_r := v_r || jsonb_build_object('now', true);
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
    return v_r || jsonb_build_object('envelopes', jsonb_build_object(p_slot::text, public.hr_state_of(v_uid, p_slot)));
  end if;
  -- A BLOCK EITHER WAY refuses now, before the hero leaves for nothing (the invite refuses it again at the finish).
  if public.hr_social_blocked(v_uid, v_tu) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unavailable')); end if;
  v_r := public.hr_leave_then_open(v_uid, p_slot, 'invite', jsonb_build_object('user', v_tu, 'slot', v_ts), array[p_slot],
                                    public.hr_character_name(v_tu, v_ts), p_idem);
  if coalesce(v_r->>'ok', 'false') <> 'true' then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  v_r := jsonb_build_object('ok', true, 'pending', true, 'leave_then', public.hr_leave_then_view(v_uid, p_slot));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  return v_r || jsonb_build_object('envelopes', jsonb_build_object(p_slot::text, public.hr_state_of(v_uid, p_slot)));   -- rule 11
end $fn$;

-- ── §5 THE FINISH ────────────────────────────────────────────────────────────
-- ONE PLAN: due when every hero it waits on is home. The follow-up runs through its own door as the plan's player, on a key derived from
-- the plan. Answers { state, why } once the plan has left `waiting`, { state: 'waiting', why } on a transient refusal (the plan stamped
-- tried_at: the back of the sweep's queue), null when not due (or held by another finish or a press of the account).
create or replace function public.hr_leave_then_run(p_plan uuid)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
-- LEAVE-THEN (1268-leave-then.sql)
declare
  v_p public.hunt_leave_plans%rowtype; v_r jsonb; v_why text; v_res jsonb; v_sub text; v_claims text; v_sl int;
  v_key uuid;
begin
  select * into v_p from public.hunt_leave_plans where id = p_plan and state = 'waiting' for update skip locked;
  if not found then return null; end if;
  if not public.hr_leave_then_key(v_p.user_id, false) then return null; end if;
  if v_p.created_at <= now() - interval '30 minutes' then
    v_why := 'plan_expired';
  elsif exists (select 1 from public.hunt_sessions h where h.id = any (v_p.waits) and h.ended_at is null) then
    return null;
  elsif exists (select 1 from public.hunt_sessions h where h.user_id = v_p.user_id and h.slot = v_p.slot and h.entered_at > v_p.created_at) then
    -- THE PLAYER SENT THE HERO OUT AGAIN since the press: their own choice stands.
    v_why := 'moved_on';
  else
    v_key := md5('leave_then:' || v_p.id::text)::uuid;
    -- AS THE PLAN'S OWN PLAYER: the JWT subject for this one call, then put back (2027-04-25-hunt-itinerary.sql's pattern). A call that
    -- raises rolls the caller's subtransaction back, these settings with it.
    v_sub := current_setting('request.jwt.claim.sub', true); v_claims := current_setting('request.jwt.claims', true);
    perform set_config('request.jwt.claim.sub', v_p.user_id::text, true),
            set_config('request.jwt.claims', jsonb_build_object('sub', v_p.user_id, 'role', 'authenticated')::text, true);
    if v_p.kind = 'join' then
      v_r := public.hr_hunt_party_join_with(v_p.slot, (v_p.args->>'invite')::uuid,
               array(select x.v::int from jsonb_array_elements_text(v_p.args->'bring') with ordinality x(v, n) order by x.n), v_key);
    else
      v_r := public.hr_hunt_party_invite_player(v_p.slot, (v_p.args->>'user')::uuid, (v_p.args->>'slot')::int, v_key);
    end if;
    perform set_config('request.jwt.claim.sub', coalesce(v_sub, ''), true), set_config('request.jwt.claims', coalesce(v_claims, ''), true);
    if coalesce(v_r->>'ok', 'false') = 'true' then
      v_res := case when v_p.kind = 'join'
                    then jsonb_build_object('joined', coalesce(v_r->'joined', '[]'::jsonb), 'stepped_out', coalesce(v_r->'stepped_out', '[]'::jsonb),
                                            'passed', coalesce(v_r->'passed', '[]'::jsonb))
                    else jsonb_build_object('invited', v_r->'invited') end;
    elsif v_r->>'error' in ('rate_limited', 'intent_in_flight') then
      -- the next sweep asks again (bounded by plan_expired), behind every plan not tried since (Security S-113 C-1)
      update public.hunt_leave_plans set tried_at = now() where id = v_p.id and state = 'waiting';
      return jsonb_build_object('state', 'waiting', 'why', v_r->>'error');
    else
      v_why := left(regexp_replace(lower(coalesce(v_r->>'error', 'refused')), '[^a-z_]', '_', 'g'), 48);
    end if;
  end if;
  update public.hunt_leave_plans set state = case when v_why is null then 'done' else 'dropped' end, why = v_why, result = v_res, done_at = now()
   where id = v_p.id and state = 'waiting';
  -- A COPY TO AN OPEN PAGE: each hero of the plan, only where a client has it open (hr_frame_send never fails its caller).
  foreach v_sl in array v_p.slots loop perform public.hr_frame_send(v_p.user_id, v_sl, null); end loop;
  return jsonb_build_object('state', case when v_why is null then 'done' else 'dropped' end, 'why', v_why);
end $fn$;

-- THE SWEEP (cron hr-leave-then, every 10 seconds): each due plan in its own subtransaction, longest untried first (coalesce(tried_at,
-- created_at): a plan its door refused for now or that raised waits behind the rest, Security S-113 C-1); then retention.
create or replace function public.hr_leave_then_sweep(p_limit integer default 50)
returns integer language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
-- LEAVE-THEN (1268-leave-then.sql)
declare v_id uuid; v_n int := 0; v_r jsonb;
begin
  for v_id in select p.id from public.hunt_leave_plans p
               where p.state = 'waiting'
                 and (p.created_at <= now() - interval '30 minutes'
                      or not exists (select 1 from public.hunt_sessions h where h.id = any (p.waits) and h.ended_at is null))
               order by coalesce(p.tried_at, p.created_at), p.id
               limit greatest(1, least(coalesce(p_limit, 50), 500)) loop
    begin
      v_r := public.hr_leave_then_run(v_id);
      if v_r is not null and v_r->>'state' <> 'waiting' then v_n := v_n + 1; end if;
    exception when others then
      -- one plan can never stop the others': it stays waiting, the next sweep tries again behind every plan not tried since (tried_at;
      -- the row only if no one holds it), plan_expired bounds it
      raise warning 'hr_leave_then_sweep: % for plan %', sqlerrm, v_id;
      update public.hunt_leave_plans set tried_at = now()
       where id = (select q.id from public.hunt_leave_plans q where q.id = v_id and q.state = 'waiting' for update skip locked);
    end;
  end loop;
  -- RETENTION: the section reads a finished plan for ten minutes; the row is kept two days (what came of a press), then deleted.
  delete from public.hunt_leave_plans p
   where p.id in (select q.id from public.hunt_leave_plans q where q.state <> 'waiting' and q.done_at < now() - interval '2 days'
                   order by q.done_at limit 500);
  return v_n;
end $fn$;

-- ── §6 THE SECTION AND THE CRON ──────────────────────────────────────────────
insert into public.hr_state_sections (key, fn, note) values
  ('leave_then', 'hr_leave_then_view', '1268-leave-then.sql: what follows a Leave pressed with a Join or an Invite: the newest plan naming this hero (the asker or a hero it brought home) that waits for them to come home, or finished in the last ten minutes, with what came of it')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

do $mig$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is null or to_regprocedure('public.hr_cron_ensure(text,text,text)') is null then
    raise notice 'leave-then §6: pg_cron absent here; hr-leave-then is not scheduled'; return; end if;
  perform public.hr_cron_ensure('hr-leave-then', '10 seconds', 'select public.hr_leave_then_sweep(50)');
end $mig$;

-- ── §7 GRANTS: the two verbs the signed-in client's alone; everything else the owner's ──
do $grants$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_leave_then_key(uuid,boolean)', 'public.hr_leave_then_view(uuid,integer)',
                               'public.hr_leave_then_open(uuid,integer,text,jsonb,integer[],text,uuid)', 'public.hr_leave_then_run(uuid)',
                               'public.hr_leave_then_sweep(integer)', 'public.hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)',
                               'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $grants$;
grant execute on function public.hr_hunt_leave_join(integer, uuid, integer[], integer[], uuid) to authenticated;
grant execute on function public.hr_hunt_leave_invite(integer, uuid, integer, text, uuid) to authenticated;

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname in ('hr_hunt_leave_join', 'hr_hunt_leave_invite');
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_leave_join', 'p_slot integer, p_invite uuid, p_bring integer[], p_leave integer[], p_idem uuid', 'authenticated',
   'added 1268-leave-then.sql: Join a friend''s party from a hunt in one press; the named own heroes leave, the server joins (hr_hunt_party_join_with, as the player) once they are home; moves no value (pre-EA Security list S-113)'),
  ('hr_hunt_leave_invite', 'p_slot integer, p_target uuid, p_target_slot integer, p_name text, p_idem uuid', 'authenticated',
   'added 1268-leave-then.sql: Invite from a hunt in one press; the hero comes home first only when the invite needs it, then the server invites (hr_hunt_party_invite_player, as the player); moves no value (pre-EA Security list S-113)');

-- ── §8 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) the shape: the two verbs signed-in only, pinned search_path, in the client baseline, hygiene STRICT; every helper in no client's
--     hands; the table RLS on with no client privilege; the section registered; the cron scheduled where pg_cron is; each press takes
--     the plan key before its rate gate (the lock order: one backend cannot play the deadlock, so it is read off the bodies)
-- (b) JOIN FROM A HUNT, nobody watching: two accounts with a company of four each, A's in town (A0 leads, full), B's hunting as one party.
--     A0 invites B0; B presses ONE hr_hunt_leave_join for B0 bringing B1 home (bring 1,2,3; leave 1): B0 and B1 are leaving, B2 and B3
--     hunt on, one plan waits naming A0, the answer carries both envelopes; the same key replays and writes nothing. The sweep runs nothing
--     while either is out; with both home it seats B0 and B1 in A's party (A0 still leads), the plan reads done with both names, B2 and B3
--     still hunt in B's company; a second sweep moves nothing
-- (c) refusals before any write: a leaver the Join does not ask for (bad_leave), another hero's invite (no_invite), a named hero changing
--     ground (hunt_leaving: no plan, no Leave written)
-- (d) THE GATE AT THE FINISH: an invite that ran out while the hero walked home drops the plan invite_expired and seats nobody; a hero the
--     player sent out again drops it moved_on; a plan past 30 minutes drops plan_expired; a second press replaces the first
-- (e) INVITE FROM A HUNT: B3, hunting in no party, presses hr_hunt_leave_invite for A2: it waits, home it invites (B3 leads a new party, the
--     invite names A2); a hero in a party invites at once (now), and a press with nobody out runs at once
-- (g) THE QUEUE (Security S-113 C-1): a plan whose door answers a transient refusal (A's 'party' bucket kept spent) and one whose finish
--     raises stand ahead of an honest plan. Each finish that leaves a plan waiting sends it to the back (tried_at), so with a sweep of ONE
--     the honest plan finishes on the third sweep, the first after each had its turn (50 such ahead of one, a sweep of 50: the next sweep)
-- (f) nothing leaked: no plan row, no probe account
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000000125a0';
  c_b constant uuid := '000000d7-0000-4000-a000-0000000125b0';
  v jsonb; v_u uuid; v_pa uuid; v_pb uuid; v_pn uuid; v_inv uuid; v_inv2 uuid; v_inv3 uuid; v_key uuid; v_r text; v_sl int; v_ids text;
  v_s0 uuid; v_s1 uuid; v_plan uuid; v_n int; v_t1 uuid; v_t2 uuid; v_h uuid; v_src text;
begin
  -- (a)
  foreach v_r in array array['anon', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r)
       and (has_function_privilege(v_r, 'public.hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)', 'execute')
            or has_function_privilege(v_r, 'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', 'execute')) then
      raise exception 'leave-then §8(a): % can execute a leave-then verb', v_r; end if;
  end loop;
  foreach v_r in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_r, 'public.hr_leave_then_run(uuid)', 'execute') or has_function_privilege(v_r, 'public.hr_leave_then_sweep(integer)', 'execute')
       or has_function_privilege(v_r, 'public.hr_leave_then_open(uuid,integer,text,jsonb,integer[],text,uuid)', 'execute')
       or has_function_privilege(v_r, 'public.hr_leave_then_view(uuid,integer)', 'execute')
       or has_function_privilege(v_r, 'public.hr_leave_then_key(uuid,boolean)', 'execute')
       or has_table_privilege(v_r, 'public.hunt_leave_plans', 'select') or has_table_privilege(v_r, 'public.hunt_leave_plans', 'insert')
       or has_table_privilege(v_r, 'public.hunt_leave_plans', 'update') or has_table_privilege(v_r, 'public.hunt_leave_plans', 'delete') then
      raise exception 'leave-then §8(a): % reaches a helper or the plans table', v_r; end if;
  end loop;
  if not has_function_privilege('authenticated', 'public.hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)', 'execute')
     or (select count(*) from pg_proc p where p.oid in ('public.hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)'::regprocedure,
                                                        'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)'::regprocedure)
           and p.prosecdef and p.proconfig @> array['search_path=public, pg_catalog']) <> 2
     or (select count(*) from public.hr_client_rpc_baseline where grantee = 'authenticated'
           and ((proname = 'hr_hunt_leave_join' and identity_args = 'p_slot integer, p_invite uuid, p_bring integer[], p_leave integer[], p_idem uuid')
             or (proname = 'hr_hunt_leave_invite' and identity_args = 'p_slot integer, p_target uuid, p_target_slot integer, p_name text, p_idem uuid'))) <> 2 then
    raise exception 'leave-then §8(a): a verb is in the wrong hands, unpinned or not in the client baseline'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.hunt_leave_plans'::regclass)
     or exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hunt_leave_plans') then
    raise exception 'leave-then §8(a): hunt_leave_plans has RLS off or a policy'; end if;
  if (select fn from public.hr_state_sections where key = 'leave_then') is distinct from 'hr_leave_then_view' then
    raise exception 'leave-then §8(a): the leave_then section is not registered'; end if;
  if to_regclass('cron.job') is not null and to_regprocedure('cron.schedule(text,text,text)') is not null
     and not exists (select 1 from cron.job where jobname = 'hr-leave-then') then
    raise exception 'leave-then §8(a): hr-leave-then is not scheduled'; end if;
  foreach v_r in array array['public.hr_hunt_leave_join(integer,uuid,integer[],integer[],uuid)', 'public.hr_hunt_leave_invite(integer,uuid,integer,text,uuid)'] loop
    v_src := (select prosrc from pg_proc where oid = v_r::regprocedure);
    if position('perform public.hr_leave_then_key(v_uid, true);' in v_src) = 0
       or position('perform public.hr_leave_then_key(v_uid, true);' in v_src) > position('hr_rpc_gate(''party'')' in v_src) then
      raise exception 'leave-then §8(a): % takes its rate gate before the plan key (Security S-113 C-2: a deadlock with the finish)', v_r; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    foreach v_u in array array[c_a, c_b] loop
      insert into auth.users (id) values (v_u) on conflict (id) do nothing;
      insert into public.hr_access_allowlist (user_id, note) values (v_u, 'leave-then §8 probe') on conflict (user_id) do nothing;
      perform set_config('request.jwt.claim.sub', v_u::text, true);
      perform set_config('request.jwt.claims', jsonb_build_object('sub', v_u, 'role', 'authenticated')::text, true);
      for v_sl in 0 .. 3 loop
        if v_sl > 0 then
          insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
            values (v_u, 0, 'flag', 'character_slot:' || v_sl, 1, '', null, now()) on conflict do nothing;
        end if;
        v := public.hr_create_character(v_sl);
        if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'leave-then §8-harness: hero %/% was refused: %', v_u, v_sl, v; end if;
        insert into public.character_names (user_id, slot, name, canonical, updated_at)
          values (v_u, v_sl, 'Leaveprobe ' || right(v_u::text, 2) || chr(97 + v_sl), public.hr_canon_display_name('Leaveprobe ' || right(v_u::text, 2) || chr(97 + v_sl)), now())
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
    -- B's company hunts as one party (the instance is the party's id), ten minutes in
    insert into public.hunt_instances (id, hunt_id) values (v_pb, 'mill_cellar') on conflict (id) do nothing;
    for v_sl in 0 .. 3 loop
      insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
        values (c_b, v_sl, 'mill_cellar', now() - interval '10 minutes', now() - interval '10 minutes', now() - interval '1 minute', now(), v_pb);
    end loop;
    select id into v_s0 from public.hunt_sessions where user_id = c_b and slot = 0 and ended_at is null;
    select id into v_s1 from public.hunt_sessions where user_id = c_b and slot = 1 and ended_at is null;

    -- (b)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_invite_player(0, c_b, 0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'leave-then §8(b)-harness: A0 could not invite B0: %', v; end if;
    select id into v_inv from public.hunt_party_invites where party_id = v_pa and to_user = c_b and to_slot = 0;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v_key := gen_random_uuid();
    v := public.hr_hunt_leave_join(0, v_inv, array[1, 2, 3], array[1], v_key);
    if coalesce(v->>'ok', '') <> 'true' or coalesce(v->>'pending', '') <> 'true' or not (v->'envelopes' ? '0') or not (v->'envelopes' ? '1')
       or v->'leave_then'->'plan'->>'state' is distinct from 'waiting' or v->'leave_then'->'plan'->>'name' is distinct from public.hr_character_name(c_a, 0) then
      raise exception 'leave-then §8(b): the press answered %', left(v::text, 400); end if;
    if (select count(*) from public.hunt_sessions where user_id = c_b and ended_at is null and leave_at is not null) <> 2
       or exists (select 1 from public.hunt_sessions where user_id = c_b and slot in (2, 3) and leave_at is not null)
       or (select count(*) from public.hunt_leave_plans where user_id = c_b and state = 'waiting' and kind = 'join'
             and waits @> array[v_s0, v_s1] and cardinality(waits) = 2 and slots = array[0, 1]) <> 1 then
      raise exception 'leave-then §8(b): the press did not send exactly B0 and B1 home with one waiting plan'; end if;
    select id into v_plan from public.hunt_leave_plans where user_id = c_b and slot = 0 and state = 'waiting';
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_leave_join(0, v_inv, array[1, 2, 3], array[1], v_key);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.hunt_leave_plans where user_id = c_b) <> 1 then
      raise exception 'leave-then §8(b): a replayed key answered % or wrote a second plan', left(v::text, 300); end if;
    perform public.hr_leave_then_sweep(50);
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s0;
    perform public.hr_leave_then_sweep(50);
    if (select state from public.hunt_leave_plans where id = v_plan) <> 'waiting'
       or exists (select 1 from public.hunt_party_members where party_id = v_pa and user_id = c_b) then
      raise exception 'leave-then §8(b): the plan ran before every hero it waits on was home'; end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s1;
    if public.hr_leave_then_sweep(50) <> 1 then raise exception 'leave-then §8(b): the sweep did not finish the plan'; end if;
    select string_agg(m.user_id::text || '/' || m.slot, ',' order by m.user_id, m.slot) into v_ids from public.hunt_party_members m where m.party_id = v_pa;
    if v_ids is distinct from c_a || '/0,' || c_a || '/1,' || c_b || '/0,' || c_b || '/1'
       or not exists (select 1 from public.hunt_parties where id = v_pa and leader_user = c_a and leader_slot = 0) then
      raise exception 'leave-then §8(b): the finish seated %', v_ids; end if;
    if (select state from public.hunt_leave_plans where id = v_plan) <> 'done'
       or jsonb_array_length((select result->'joined' from public.hunt_leave_plans where id = v_plan)) <> 2
       or (public.hr_leave_then_view(c_b, 1)->'plan'->>'state') is distinct from 'done' then
      raise exception 'leave-then §8(b): the plan reads %', (select to_jsonb(p) from public.hunt_leave_plans p where p.id = v_plan); end if;
    if (select count(*) from public.hunt_sessions where user_id = c_b and slot in (2, 3) and ended_at is null and instance_id = v_pb) <> 2
       or (select string_agg(m.slot::text, ',' order by m.slot) from public.hunt_party_members m where m.party_id = v_pb) is distinct from '2,3' then
      raise exception 'leave-then §8(b): B2 and B3 did not hunt on in B''s company'; end if;
    select count(*) into v_n from public.hunt_party_members;
    if public.hr_leave_then_sweep(50) <> 0 or (select count(*) from public.hunt_party_members) <> v_n then
      raise exception 'leave-then §8(b): a second sweep moved something'; end if;

    -- (c) B2 is invited too (A's full party: A1 may step out); every refusal writes nothing
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_invite_player(0, c_b, 2, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'leave-then §8(c)-harness: A0 could not invite B2: %', v; end if;
    select id into v_inv2 from public.hunt_party_invites where party_id = v_pa and to_user = c_b and to_slot = 2;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    if public.hr_hunt_leave_join(2, v_inv2, array[3], array[1], gen_random_uuid())->>'error' is distinct from 'bad_leave'
       or public.hr_hunt_leave_join(3, v_inv2, array[2], array[2], gen_random_uuid())->>'error' is distinct from 'no_invite' then
      raise exception 'leave-then §8(c): a leaver outside the bring list or another hero''s invite was not refused'; end if;
    update public.hunt_sessions set change_at = now() + interval '30 seconds', change_to = 'meadowbrook_thicket' where user_id = c_b and slot = 2 and ended_at is null;
    v := public.hr_hunt_leave_join(2, v_inv2, array[3], array[3], gen_random_uuid());
    if v->>'error' is distinct from 'hunt_leaving' or v->>'name' is distinct from public.hr_character_name(c_b, 2)
       or exists (select 1 from public.hunt_sessions where user_id = c_b and slot in (2, 3) and leave_at is not null)
       or exists (select 1 from public.hunt_leave_plans where user_id = c_b and slot = 2) then
      raise exception 'leave-then §8(c): a hero changing ground answered % and wrote a Leave or a plan', v; end if;
    update public.hunt_sessions set change_at = null, change_to = null where user_id = c_b and slot = 2 and ended_at is null;

    -- (d) the gate at the finish: the invite runs out while B2 walks home
    v := public.hr_hunt_leave_join(2, v_inv2, array[3], '{}', gen_random_uuid());
    if coalesce(v->>'pending', '') <> 'true' then raise exception 'leave-then §8(d)-harness: B2''s press answered %', v; end if;
    update public.hunt_party_invites set created_at = now() - public.hr_party_invite_ttl() - interval '1 minute' where id = v_inv2;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = c_b and slot = 2 and ended_at is null;
    perform public.hr_leave_then_sweep(50);
    if (select state || ':' || why from public.hunt_leave_plans where user_id = c_b and slot = 2) is distinct from 'dropped:invite_expired'
       or exists (select 1 from public.hunt_party_members where party_id = v_pa and user_id = c_b and slot = 2)
       or (public.hr_leave_then_view(c_b, 2)->'plan'->>'why') is distinct from 'invite_expired' then
      raise exception 'leave-then §8(d): an expired invite read % at the finish', (select to_jsonb(p) from public.hunt_leave_plans p where p.user_id = c_b and p.slot = 2); end if;
    -- a hero the player sent out again: moved_on (B3, invited; the press made a minute ago, a new hunt entered since)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    perform public.hr_hunt_party_invite_player(0, c_b, 3, gen_random_uuid());
    select id into v_inv3 from public.hunt_party_invites where party_id = v_pa and to_user = c_b and to_slot = 3;
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_leave_join(3, v_inv3, '{}', '{}', gen_random_uuid());
    select id into v_plan from public.hunt_leave_plans where user_id = c_b and slot = 3 and state = 'waiting';
    if v_plan is null then raise exception 'leave-then §8(d)-harness: B3''s press answered %', v; end if;
    -- a second press replaces the first
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_leave_join(3, v_inv3, '{}', '{}', gen_random_uuid());
    if (select state || ':' || why from public.hunt_leave_plans where id = v_plan) is distinct from 'dropped:plan_replaced'
       or (select count(*) from public.hunt_leave_plans where user_id = c_b and slot = 3 and state = 'waiting') <> 1 then
      raise exception 'leave-then §8(d): a second press did not replace the first'; end if;
    select id into v_plan from public.hunt_leave_plans where user_id = c_b and slot = 3 and state = 'waiting';
    update public.hunt_leave_plans set created_at = now() - interval '1 minute' where id = v_plan;
    update public.hunt_sessions set ended_at = now() - interval '20 seconds', end_reason = 'left' where user_id = c_b and slot = 3 and ended_at is null;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_b, 3, 'mill_cellar', now() - interval '10 seconds', now() - interval '10 seconds', now() - interval '10 seconds', now(), null);
    perform public.hr_leave_then_sweep(50);
    if (select state || ':' || why from public.hunt_leave_plans where id = v_plan) is distinct from 'dropped:moved_on'
       or exists (select 1 from public.hunt_party_members where party_id = v_pa and user_id = c_b and slot = 3) then
      raise exception 'leave-then §8(d): a hero sent out again read % at the finish', (select to_jsonb(p) from public.hunt_leave_plans p where p.id = v_plan); end if;
    -- a plan past thirty minutes, its hero still out: plan_expired
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_leave_join(3, v_inv3, '{}', '{}', gen_random_uuid());
    select id into v_plan from public.hunt_leave_plans where user_id = c_b and slot = 3 and state = 'waiting';
    update public.hunt_leave_plans set created_at = now() - interval '31 minutes' where id = v_plan;
    perform public.hr_leave_then_sweep(50);
    if (select state || ':' || why from public.hunt_leave_plans where id = v_plan) is distinct from 'dropped:plan_expired' then
      raise exception 'leave-then §8(d): a plan past thirty minutes read %', (select to_jsonb(p) from public.hunt_leave_plans p where p.id = v_plan); end if;

    -- (e) INVITE FROM A HUNT: B3 hunts in no party; its Invite to A2 waits, then goes
    delete from public.hunt_party_members where user_id = c_b and slot = 3;
    delete from public.hr_rate_counters where user_id = c_b;
    v := public.hr_hunt_party_invite_player(3, c_a, 2, gen_random_uuid());
    if v->>'error' is distinct from 'hunt_open' then raise exception 'leave-then §8(e)-harness: the plain invite from a hunt answered %', v; end if;
    v := public.hr_hunt_leave_invite(3, c_a, 2, null, gen_random_uuid());
    if coalesce(v->>'pending', '') <> 'true' or v->'leave_then'->'plan'->>'name' is distinct from public.hr_character_name(c_a, 2)
       or not (v->'envelopes' ? '3') or (select leave_at from public.hunt_sessions where user_id = c_b and slot = 3 and ended_at is null) is null then
      raise exception 'leave-then §8(e): the invite press answered %', left(v::text, 400); end if;
    select id into v_plan from public.hunt_leave_plans where user_id = c_b and slot = 3 and state = 'waiting';
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where user_id = c_b and slot = 3 and ended_at is null;
    perform public.hr_leave_then_sweep(50);
    v_pn := public.hr_hunt_party_of(c_b, 3);
    if (select state from public.hunt_leave_plans where id = v_plan) <> 'done' or v_pn is null
       or not exists (select 1 from public.hunt_party_invites where party_id = v_pn and to_user = c_a and to_slot = 2 and from_user = c_b and from_slot = 3)
       or (select result->>'invited' from public.hunt_leave_plans where id = v_plan) is distinct from public.hr_character_name(c_a, 2) then
      raise exception 'leave-then §8(e): the invite''s finish read % (party %)', (select to_jsonb(p) from public.hunt_leave_plans p where p.id = v_plan), v_pn; end if;
    -- B2 hunts in B's company (seated there still): its invite goes at once; a press with nobody out: at once
    delete from public.hr_rate_counters where user_id = c_b;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at, instance_id)
      values (c_b, 2, 'mill_cellar', now(), now(), now(), now(), v_pb);
    v := public.hr_hunt_leave_invite(2, c_a, 3, null, gen_random_uuid());
    if coalesce(v->>'now', '') <> 'true' or coalesce(v->>'ok', '') <> 'true'
       or (select leave_at from public.hunt_sessions where user_id = c_b and slot = 2 and ended_at is null) is not null
       or not exists (select 1 from public.hunt_party_invites where party_id = v_pb and to_user = c_a and to_slot = 3) then
      raise exception 'leave-then §8(e): a hero in a party sent home to invite: %', left(v::text, 300); end if;
    delete from public.hr_rate_counters where user_id = c_b;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_leave_invite(1, c_b, 1, null, gen_random_uuid());
    if coalesce(v->>'now', '') <> 'true' or exists (select 1 from public.hunt_leave_plans where user_id = c_a) then
      raise exception 'leave-then §8(e): a press with nobody out did not run at once: %', left(v::text, 300); end if;

    -- (g) the queue: A2's plan meets A's spent 'party' bucket (rate_limited), A3's raises (an invite id that is no uuid), B1's is honest
    --     (its door decides it, whatever it answers); waits empty, so all three are due
    delete from public.hr_rate_counters where user_id in (c_a, c_b);
    perform public.hr_rpc_gate('party') from generate_series(1, 200);   -- as A: the bucket spent for the rest of the minute
    insert into public.hunt_leave_plans (user_id, slot, kind, args, slots, waits, name, idem, created_at)
      values (c_a, 2, 'invite', jsonb_build_object('user', c_b, 'slot', 0), array[2], '{}', 'probe', gen_random_uuid(), now() - interval '3 minutes')
      returning id into v_t1;
    insert into public.hunt_leave_plans (user_id, slot, kind, args, slots, waits, name, idem, created_at)
      values (c_a, 3, 'join', jsonb_build_object('invite', 'not-a-uuid', 'bring', '[]'::jsonb), array[3], '{}', 'probe', gen_random_uuid(), now() - interval '2 minutes')
      returning id into v_t2;
    insert into public.hunt_leave_plans (user_id, slot, kind, args, slots, waits, name, idem, created_at)
      values (c_b, 1, 'invite', jsonb_build_object('user', c_a, 'slot', 3), array[1], '{}', 'probe', gen_random_uuid(), now() - interval '1 minute')
      returning id into v_h;
    perform set_config('request.jwt.claim.sub', '', true);
    if public.hr_leave_then_sweep(1) <> 0 or public.hr_leave_then_sweep(1) <> 0 or (select state from public.hunt_leave_plans where id = v_h) <> 'waiting' then
      raise exception 'leave-then §8(g)-harness: the two plans ahead did not hold the first two sweeps of one (A2 %, A3 %, B1 %)',
        (select state || ':' || coalesce(why, '-') from public.hunt_leave_plans where id = v_t1), (select state || ':' || coalesce(why, '-') from public.hunt_leave_plans where id = v_t2),
        (select state || ':' || coalesce(why, '-') from public.hunt_leave_plans where id = v_h); end if;
    v_n := public.hr_leave_then_sweep(1);
    if v_n <> 1 or (select state from public.hunt_leave_plans where id = v_h) = 'waiting'
       or (select count(*) from public.hunt_leave_plans where id in (v_t1, v_t2) and state = 'waiting' and tried_at is not null) <> 2 then
      raise exception 'leave-then §8(g): an honest plan behind a refused-for-now plan and a raising one did not finish on the next sweep (finished %, it reads %, the two %)',
        v_n, (select to_jsonb(p) from public.hunt_leave_plans p where p.id = v_h),
        (select jsonb_agg(jsonb_build_object('state', p.state, 'tried', p.tried_at is not null)) from public.hunt_leave_plans p where p.id in (v_t1, v_t2)); end if;
    raise exception using errcode = 'HRL50', message = 'leave-then §8 ok';
  exception when sqlstate 'HRL50' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  -- (f)
  if exists (select 1 from public.hunt_leave_plans where user_id in (c_a, c_b)) or exists (select 1 from auth.users where id in (c_a, c_b)) then
    raise exception 'leave-then §8(f): a probe row leaked'; end if;
end $chk$;
