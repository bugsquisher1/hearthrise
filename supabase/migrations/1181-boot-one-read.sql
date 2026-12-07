-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1181-boot-one-read.sql — THE PAGE STARTS ON ONE READ: THE ROSTER, EVERY OPEN HERO WHOLE AND THE SOCIAL
--   SNAPSHOT IN ONE ANSWER, EACH OPEN HERO'S PUSH SEEDED WITH THE COPY IT GAVE; AND A PARTY'S START ANSWERS WITH THE CALLER'S HEROES
--   (lane/boot-one-read, backend-architect, 2026-12-07; server-cost lane W2, measured by tools/qa/hunt-wire.local.mjs).
--
-- STATUS: supabase/migration-notes/1181-boot-one-read.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1127-party-start-leaves-away.sql, whose hr_hunt_party_start it
--   restates (PINNED in §0), and after every file on its base. Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §5 self-check.
-- EDGE: none (hr-accrue is untouched; pack-edge --hash unmoved). CLIENT (ships with this file): src/session/join-read.js and
--   account-session.js (a reload: the topics joined first, then ONE hr_boot; the read is each hero's push base), src/session/page-away.js
--   (back from a hidden page: ONE hr_boot for its heroes), src/session/boot-read.js, src/session/character-session.js (frames before a
--   seeded read wait for it), src/session/party-intents.js (a Start's `envelopes`), src/social/* (the snapshot taken; a join before the
--   start read asks no catch-up). The client calls hr_boot: this file is applied before the client is pushed.
--
-- ── WHY (measured, tools/qa/hunt-wire.local.mjs on the replayed chain, 4-hero party, 2026-12-07) ─────────────────────────────
-- A reload into town cost 17 API requests in 5 serial levels before the town was interactive (31 until quiet): hr_load slot 0, then the
--   other three hr_load (each a whole hr_state_of, production's costliest client RPC at ~120 ms mean), then for every hero an hr-accrue
--   ask (an Edge invocation) and an hr_frame_rebase at its topic's join, and the social side read twice (whispers, chat, offers, the
--   friends' state: once at start, again at its topic's join). Back from a hidden page: 31 requests, and every hero was sent twice,
--   an hr_load and then a WHOLE frame, because each join's rebase threw away the push's base the load had just made current.
--   hr_hunt_party_start answered without the heroes it moved, so four hr_load followed every Start (rule 11's allowlist).
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- §1 hr_hero_seed(p_user, p_slot) -> { env, seeded } INTERNAL (no role executes it). The hero's whole hr_state_of envelope, and the
--      push's memo (1076 hr_frame_memo) set to EXACTLY that copy: version, key list and section sums as hr_frame_delta computes them on
--      hr_frame_payload(env). So the next frame on the hero's topic is a delta against what this answer handed the client, never a
--      second whole copy. ONE COPY A VERSION: the memo is written only at a version nobody was handed yet (no memo, or an older one). A
--      memo already at this version (a frame, or another page's seed) may be another page's base, and two reads of one version differ by
--      their moment, so the read is then no base (`seeded` false, the memo untouched: that page's first delta asks a whole frame, as
--      every join did). `seeded` is false too when the frame's env would not be this envelope, so a later change to the frame's contents
--      (lane/frame-slim) can only cost a whole frame, never a wrong base.
-- §2 hr_boot(p_slots int[] default '{}', p_view int default null, p_roster boolean default true) -> jsonb, authenticated:
--      { ok, now, hero_slots, account, heroes: { "<slot>": <hr_load's answer for it> }, seeded: { "<slot>": version }, social? }
--      heroes   every OWNED slot when p_roster (the characters screen's rows; the roster read that was one hr_load per slot), else only
--               p_slots: a named hero's whole envelope; { ok:false, error:'no_character'|'needs_name', slot } otherwise (hr_load's words).
--      seeded   the p_slots heroes whose envelope is now their push's base (§1). The client joins those topics BEFORE it asks (a frame
--               committed after this read reaches it), so a seeded hero needs no join rebase and no join hello.
--      social  (p_view, a hero of the caller's: the hero the page shows) { poll, chat, whispers, offers, coach }: hr_social_poll(p_view,
--               the open heroes) (it stamps them present, so their frames flow from this read), hr_chat_recent(p_view),
--               hr_whispers_recent(), hr_offer_view(p_view), hr_account_coach(): each that verb's own answer, its own gate and bucket
--               (a part refused is that refusal; the client then asks that part itself). A Game Master account (the wall, 2027-03-13)
--               gets only the parts its wall lists.
--      Refusals: not_signed_in, bad_slot (p_slots null, over 6, a slot outside 0..5 or null; p_view outside 0..5; p_roster null),
--      rate_limited (hr_load's own bucket, 'load' 180 a minute, ONE A HERO ANSWERED: a boot costs what the reads it replaces cost),
--      the closed and banned doors (hr_access_check).
-- §3 hr_hunt_party_start RESTATED WHOLE (1127's body; signature, grants, gate, locks, key, refusals and receipt unchanged). Its ok answer
--      adds `envelopes`: { "<slot>": hr_state_of(caller, slot) } for every hero OF THE CALLER'S ACCOUNT the Start touched (its own seats of
--      the party and the heroes planned beside them), built after the Start's last write. Never another account's hero. The receipt under
--      the key (player_intents.result) is the answer WITHOUT them, so a replay answers the receipt and the client reads its heroes.
--      It leaves tests/write-answers-state.baseline.json (rule 11).
--
-- ── CONCURRENCY ──────────────────────────────────────────────────────────────
-- THE SEED AND A FRAME WRITER. A frame writer (hr_frame_send, at a writer's COMMIT since 1126 or at an instance's commit point) takes the
--   hero's memo row FOR UPDATE (hr_frame_delta) before it reads the base. §1 takes that row first (made if absent: a concurrent insert
--   waits on the unique key), THEN projects in a fresh statement. So a writer either framed wholly before the seed (the seed's projection
--   sees its commit: frame version <= seed version) or wholly after it (it waits for the seed's commit and deltas against the seed's
--   copy: frame version > seed version). The client keeps the push's base by that rule (character-session.js onFrame): a frame at or
--   under the seeded version is not its base.
-- LOCK ORDER. hr_boot stamps presence (the social poll) BEFORE it takes any memo row, and takes memo rows in ascending slot order, as the
--   instance's commit point frames its members (user, slot) and every writer stamps presence in its body before its commit frames. No
--   seed holds a memo row while it waits on a presence row, and no writer holds one while it waits on the seed's: no cycle.
-- hr_boot writes only what its reads always wrote (the 'load' and the social buckets, the presence stamps, the network note) and the
--   caller's own memo rows. Two pages of one account (two tabs, two devices) reading one hero: the memo rows serialise them; the first
--   seeds a version nobody held, the second finds that version handed and is no base (one copy a version), so no page ever composes a
--   delta on a copy the server did not compute it against.
-- THE PARTY START: unchanged locks; the envelopes are reads after its last write, inside its transaction (the same version its frames
--   carry at the commit, 1126). Idempotency unchanged (hr_intent_replay before the gate; the receipt under the key).
--
-- ── EXPLOIT SURFACE DELTA (pre-EA Security list S-84: a read and delivery surface; no value moves) ───────────────────────────────
-- ONE new client verb, hr_boot: signed in, access-checked, every slot argument bounded, the caller's own heroes only (auth.uid), each
--   hero charged to hr_load's own bucket, each social part through its own verb's gate and bucket. It returns exactly what hr_load and the
--   five social reads already return to the same caller, and writes what they write plus the caller's OWN push memo: the worst a forged
--   call does is make the caller's own next frame a delta against a copy the server handed the caller. Another account's hero, memo,
--   topic or state is unreachable (p_slots and p_view are the caller's own slots, and hr_players_online stamps only the caller's rows).
--   The Start's answer gains the caller's OWN heroes' envelopes only, filtered on the caller's id: a party seat of another account is
--   never projected into it (§5 (f) proves it with a seat of another account in the party).
--
-- ── COST (rows and bytes at 100x) ───────────────────────────────────────────
-- A reload into town: 4 projections, as before, in ONE request instead of four in two levels; no Edge ask and no rebase at the joins (four
--   Edge invocations and four memo deletes a reload, gone); the social side once instead of twice. A return from a hidden page: one request
--   for the heroes it rejoins instead of one hr_load each plus a rebase each, and their next frames are deltas (measured on the replay:
--   four whole frames of ~40 KB each after a return, now one: the viewed hunter's, which catches up on its own settle). Per seed: one memo
--   row read FOR UPDATE and one HOT update of a ~1.6 KB row (the frame's own write, 1076), one jsonb_each + md5 a section of an envelope
--   already built. Rows: none new (one memo row a hero, as a frame writes). A Start: up to its own seats' projections in its answer instead
--   of the same projections as four hr_load after it.
--
-- REVERSIBLE: restate hr_hunt_party_start from 1127-party-start-leaves-away.sql (md5 ea1769db980b3aca69b51658264d9eeb), drop hr_boot (and
--   its baseline and wall rows) and hr_hero_seed; the client's roster read goes back to hr_load a slot. Nothing a player owns moves.
-- WIPE: nothing to keep (no table).
-- GUARDS: §5 below (executed on every replay: the boot, the seed's delta, the heroes-only read, the shapes, the Start's envelopes);
--   tests/session-core.mjs BOOT-ONE, AWAY-TAB, START-ENV, ACC-6 (the client: one request, the topics first, no join hello or rebase, frames
--   before the read, the return's one read, the Start's envelopes); tests/chat-social.mjs SNAP-1 (the social side on the snapshot);
--   tests/write-answers-state.mjs (the Start off the allowlist); tests/play-cap.mjs PC-EMPTY (the roster on the replay's own hr_boot).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- hr_hunt_party_start is 1127's image (the chain this file was cut on) or this file's own (a second apply): md5 of prosrc, carriage
-- returns removed.
do $mig$
declare v_md5 text;
begin
  if to_regclass('public.hr_frame_memo') is null
     or to_regprocedure('public.hr_frame_delta(uuid,integer,jsonb)') is null
     or to_regprocedure('public.hr_frame_payload(jsonb)') is null
     or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regprocedure('public.hr_social_poll(integer,integer[])') is null
     or to_regprocedure('public.hr_chat_recent(integer)') is null
     or to_regprocedure('public.hr_whispers_recent()') is null
     or to_regprocedure('public.hr_offer_view(integer)') is null
     or to_regprocedure('public.hr_account_coach(text[],text[],uuid)') is null
     or to_regprocedure('public.hr_gm_walled(uuid)') is null or to_regclass('public.hr_gm_wall_allow') is null
     or to_regprocedure('public.hr_hero_slots_of(uuid)') is null
     or to_regprocedure('public.hr_account_view(uuid,integer)') is null
     or to_regprocedure('public.hr_play_net_note(uuid)') is null
     or to_regprocedure('public.hr_rate_over(uuid,text)') is null
     or to_regprocedure('public.hr_rate_sample_weight(bigint)') is null then
    raise exception 'PRECONDITION: a table or function this file reads is missing (1076-frame-delta.sql, the social reads, the GM wall)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_party_start(integer,text,uuid)');
  if v_md5 is null or v_md5 not in ('ea1769db980b3aca69b51658264d9eeb', 'd2312608772229c938c555ba12ae58a0') then
    raise exception 'PIN: hr_hunt_party_start prosrc md5 is %, expected 1127-party-start-leaves-away.sql''s ea1769db or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 THE SEED: A HERO WHOLE, AND ITS PUSH'S BASE SET TO THAT COPY ─────────
create or replace function public.hr_hero_seed(p_user uuid, p_slot integer)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare v_env jsonb; v_msg jsonb; v_d record; v_have bigint; v_keys text;
begin
  -- BOOT-ONE-READ (1181-boot-one-read.sql): the hero's whole envelope, and its push's memo set to exactly that copy, so the next frame on
  -- its topic is a delta against what this answer gives the client. THE MEMO ROW FIRST, held (made if absent): a frame writer takes the
  -- same row FOR UPDATE (hr_frame_delta) before it reads the base, so it lands wholly before this read (whose projection, a fresh
  -- statement below, sees its commit) or wholly after (and deltas against this copy).
  perform 1 from public.hr_frame_memo m where m.user_id = p_user and m.slot = p_slot for update;
  if not found then
    insert into public.hr_frame_memo (user_id, slot, version, keys, sums, at) values (p_user, p_slot, 0, '', '', now())
      on conflict (user_id, slot) do nothing;
    perform 1 from public.hr_frame_memo m where m.user_id = p_user and m.slot = p_slot for update;
  end if;
  select m.version, m.keys into v_have, v_keys from public.hr_frame_memo m where m.user_id = p_user and m.slot = p_slot;
  v_env := public.hr_state_of(p_user, p_slot);
  v_msg := public.hr_frame_payload(v_env);
  -- A COPY AT THIS VERSION WAS ALREADY DELIVERED (a frame, or another page's seed: v_keys is a real memo's): another page may hold it as
  -- its base, and two copies of one version differ by the moment they were read, so this read is not a base and the memo stays as it is
  -- (this page's first delta then asks a whole frame, as every join did). A seed writes the memo only at a version nobody was handed.
  -- Only a frame whose env IS this envelope can build on it either: anything else (no frame, a payload that trims or adds) is no base.
  if (v_keys <> '' and v_have >= (v_env->>'version')::bigint) or v_msg is null or v_msg->'env' is distinct from v_env then
    delete from public.hr_frame_memo m where m.user_id = p_user and m.slot = p_slot and m.keys = '';   -- only this read's own placeholder
    return jsonb_build_object('env', v_env, 'seeded', false);
  end if;
  select * into v_d from public.hr_frame_delta(p_user, p_slot, v_msg);
  update public.hr_frame_memo m set version = v_d.version, keys = v_d.keys, sums = v_d.sums, at = now()
   where m.user_id = p_user and m.slot = p_slot;
  return jsonb_build_object('env', v_env, 'seeded', true);
end $fn$;

-- ── §2 THE BOOT READ ─────────────────────────────────────────────────────────
create or replace function public.hr_boot(p_slots integer[] default '{}'::integer[], p_view integer default null,
                                          p_roster boolean default true)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_catalog as $fn$
declare
  v_uid    uuid := auth.uid();
  v_slots  jsonb;
  v_want   int[];
  v_open   int[];
  v_s      int;
  v_seed   jsonb;
  v_heroes jsonb := '{}'::jsonb;
  v_seeded jsonb := '{}'::jsonb;
  v_social jsonb;
  v_walled boolean;
begin
  -- BOOT-ONE-READ (1181-boot-one-read.sql): the roster, every open hero whole (its push seeded, §1) and the social snapshot, ONE answer.
  -- CLOSED MODE: like hr_load this read calls no hr_rpc_gate, so it refuses a non-admitted caller itself.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slots is null or cardinality(p_slots) > 6 or exists (select 1 from unnest(p_slots) u where u is null or u < 0 or u > 5)
     or (p_view is not null and (p_view < 0 or p_view > 5)) or p_roster is null then
    return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  v_slots := public.hr_hero_slots_of(v_uid);
  -- THE SLOTS ANSWERED: every owned slot (the roster) and the asked ones, or only the asked ones; each once, in slot order.
  select coalesce(array_agg(q.s order by q.s), '{}'::int[]) into v_want from (
    select (x #>> '{}')::int as s from jsonb_array_elements(v_slots) x where p_roster
    union select u from unnest(p_slots) u) q
   where q.s between 0 and 5;
  -- THE BUDGET: hr_load's own bucket, one a hero answered (three a second sustained is a poller; sampled, as hr_load's).
  foreach v_s in array v_want loop
    if not public.hr_rate_ok(v_uid, 'load', 180, interval '1 minute') then
      if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'load') - 180) > 0 then
        perform public.hr_record_rejection(v_uid, v_s, 'boot', 'rate_limited', jsonb_build_object('limit', 180, 'per', '1 minute'),
          public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'load') - 180));
      end if;
      return jsonb_build_object('ok', false, 'error', 'rate_limited');
    end if;
  end loop;
  -- THE NETWORK THIS ACCOUNT PLAYS FROM (2027-01-19-play-cap.sql), as hr_load notes it.
  perform public.hr_play_net_note(v_uid);
  -- THE OPEN HEROES: asked, held and named (a hero still to be named never enters the world).
  select coalesce(array_agg(u order by u), '{}'::int[]) into v_open from (select distinct u from unnest(p_slots) u) a
   where exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = a.u)
     and exists (select 1 from public.character_names cn where cn.user_id = v_uid and cn.slot = a.u);
  -- THE SOCIAL SNAPSHOT, FIRST: its presence stamps take their rows before any memo row (the lock order every writer keeps). Each part is
  -- that verb's own answer under its own gate and bucket; a walled account gets only the parts its wall lists.
  if p_view is not null and exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = p_view) then
    v_walled := public.hr_gm_walled(v_uid);
    v_social := '{}'::jsonb;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_social_poll') then
      v_social := v_social || jsonb_build_object('poll', public.hr_social_poll(p_view, v_open)); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_chat_recent') then
      v_social := v_social || jsonb_build_object('chat', public.hr_chat_recent(p_view)); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_whispers_recent') then
      v_social := v_social || jsonb_build_object('whispers', public.hr_whispers_recent()); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_offer_view') then
      v_social := v_social || jsonb_build_object('offers', public.hr_offer_view(p_view)); end if;
    if not v_walled or exists (select 1 from public.hr_gm_wall_allow a where a.rpc = 'hr_account_coach') then
      v_social := v_social || jsonb_build_object('coach', public.hr_account_coach()); end if;
  end if;
  -- THE HEROES, in slot order (the memo rows in the order the instance's commit point takes them).
  foreach v_s in array v_want loop
    if not exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = v_s) then
      v_heroes := v_heroes || jsonb_build_object(v_s::text, jsonb_build_object('ok', false, 'error', 'no_character', 'slot', v_s));
    elsif not exists (select 1 from public.character_names cn where cn.user_id = v_uid and cn.slot = v_s) then
      v_heroes := v_heroes || jsonb_build_object(v_s::text, jsonb_build_object('ok', false, 'error', 'needs_name', 'slot', v_s));
    elsif v_s = any (v_open) then
      v_seed := public.hr_hero_seed(v_uid, v_s);
      v_heroes := v_heroes || jsonb_build_object(v_s::text, v_seed->'env');
      if coalesce((v_seed->>'seeded')::boolean, false) then
        v_seeded := v_seeded || jsonb_build_object(v_s::text, v_seed->'env'->'version'); end if;
    else
      v_heroes := v_heroes || jsonb_build_object(v_s::text, public.hr_state_of(v_uid, v_s));
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'now', now(), 'hero_slots', v_slots, 'account', public.hr_account_view(v_uid, coalesce(p_view, 0)),
                            'heroes', v_heroes, 'seeded', v_seeded)
      || case when v_social is null then '{}'::jsonb else jsonb_build_object('social', v_social) end;
end $fn$;

-- ── §3 THE PARTY'S START ANSWERS WITH THE CALLER'S HEROES (1127's body; only its answer's tail moved) ─────────
create or replace function public.hr_hunt_party_start(p_slot integer, p_hunt text, p_idem uuid)
returns jsonb language plpgsql security definer set search_path to 'public', 'pg_catalog' as $function$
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
  -- BOOT-ONE-READ (1181-boot-one-read.sql): the ok answer carries every hero of the CALLER's account the Start touched, whole.
  c_verb constant text := 'hunt_party_start';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype;
  v_m record; v_last public.hunt_sessions%rowtype; v_not jsonb := '[]'::jsonb; v_n int := 0; v_why jsonb;
  v_id uuid; v_js int[]; v_j int; v_joined jsonb := '[]'::jsonb; v_waiting jsonb := '[]'::jsonb; v_left jsonb := '[]'::jsonb;
  v_envs jsonb;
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
  -- BOOT-ONE-READ (1181-boot-one-read.sql): THE HEROES IT MOVED, WHOLE (rule 11): every hero of the CALLER's account seated in the party now
  -- and every one planned beside a seat, after the Start's last write. Never another account's (the filter is the caller's id). The
  -- receipt above is the answer without them: a replay answers the receipt and the client reads its heroes.
  select coalesce(jsonb_object_agg(q.slot::text, public.hr_state_of(v_uid, q.slot)), '{}'::jsonb) into v_envs
    from (select m.slot from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid
          union select j from unnest(v_js) j) q
   where exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = q.slot);
  return v_r || jsonb_build_object('envelopes', v_envs);
end $function$;

-- ── §4 GRANTS, THE CLIENT SURFACE, THE WALL ──────────────────────────────────
do $grants$
declare v_role text;
begin
  revoke all on function public.hr_hero_seed(uuid, integer) from public, anon, authenticated, service_role;
  revoke all on function public.hr_boot(integer[], integer, boolean) from public, anon, service_role;
  grant execute on function public.hr_boot(integer[], integer, boolean) to authenticated;
  -- hr_hunt_party_start keeps its ACL through create or replace; restated anyway (1127's).
  revoke execute on function public.hr_hunt_party_start(integer, text, uuid) from public, anon, service_role;
  grant execute on function public.hr_hunt_party_start(integer, text, uuid) to authenticated;
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hero_seed(uuid, integer) from %I', v_role);
      execute format('revoke all on function public.hr_boot(integer[], integer, boolean) from %I', v_role);
    end if;
  end loop;
end $grants$;

delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_boot';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_boot', 'p_slots integer[], p_view integer, p_roster boolean', 'authenticated',
   'added 1181-boot-one-read.sql (lane/boot-one-read): the page''s start read, the roster and every open hero whole (each its push''s base: the caller''s own hr_frame_memo rows) and the social snapshot in one answer; the caller''s own heroes only, hr_load''s bucket a hero, each social part through its own verb; moves no value; pre-EA Security list S-84 (read and delivery surface)');

-- A walled (Game Master) account starts its page on the same read: its own heroes, and only the social parts its wall lists.
insert into public.hr_gm_wall_allow (rpc, why) values ('hr_boot', 'its own heroes, a read') on conflict (rpc) do update set why = excluded.why;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the grants: only authenticated asks hr_boot; nobody runs hr_hero_seed; the Start's body is this file's; hygiene STRICT.
-- (b) ★ THE BOOT: an account with heroes 0 and 1 asks hr_boot({0,1}, 0): every owned slot answered, each hero exactly hr_state_of, both
--     seeded, each memo row the base hr_frame_delta computes for that copy, the social parts answered and both heroes stamped present,
--     hr_load's bucket charged one a hero answered.
-- (c) ★ THE NEXT FRAME IS A DELTA ON THE SEED: a write to hero 0 sends ONE frame at its commit, a delta whose base is the seeded version,
--     and the seed's copy with it is exactly the hero's state; CONTROL: with no seed the same write sends it whole.
-- (d) p_roster false answers only the asked hero, no social part; an asked slot with no hero is no_character and is not seeded; ★ a read at a
--     version already handed is no base and leaves the memo as it was; once the hero moved (no frame sent) the next read is its base.
-- (e) the shapes: p_slots null, over 6, outside 0..5 or null; p_view outside 0..5; p_roster null: bad_slot, nothing written.
-- (f) ★ THE START: A0 leads A0, A1 and another account's B0, all here: the answer's `envelopes` are exactly A0 and A1, each hr_state_of
--     after the Start; B0 is never in it; the receipt under the key carries none, and the same key answers the receipt.
do $chk$
declare
  c_a constant uuid := '000000db-0000-4000-a000-000011810001';
  c_b constant uuid := '000000db-0000-4000-a000-000011810002';
  k   constant text := '000000db-0000-4000-b000-0000';
  v jsonb; v2 jsonb; v_f text; v_s int; v_n int; v_m record; v_d record; v_v0 bigint; v_t0 text; v_hunt text; v_pid uuid; v_ver bigint;
begin
  -- (a)
  v_f := 'public.hr_boot(integer[],integer,boolean)';
  if has_function_privilege('anon', v_f, 'execute') or has_function_privilege('service_role', v_f, 'execute')
     or not has_function_privilege('authenticated', v_f, 'execute') then
    raise exception 'boot-one-read §5(a): the grants of % are wrong', v_f; end if;
  v_f := 'public.hr_hero_seed(uuid,integer)';
  if has_function_privilege('anon', v_f, 'execute') or has_function_privilege('authenticated', v_f, 'execute')
     or has_function_privilege('service_role', v_f, 'execute') then
    raise exception 'boot-one-read §5(a): a client role runs %', v_f; end if;
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_party_start(integer,text,uuid)'::regprocedure)
     <> 'd2312608772229c938c555ba12ae58a0' then raise exception 'boot-one-read §5(a): hr_hunt_party_start is not this file''s (md5 %)',
       (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_party_start(integer,text,uuid)'::regprocedure); end if;
  perform public.hr_assert_grant_hygiene(true);

  begin
    if to_regnamespace('realtime') is null then
      create schema realtime;
      create table realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
        event text, payload jsonb, private boolean, inserted_at timestamptz not null default now());
      create function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
        'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';
    end if;
    update public.hr_tick_config set frame_push = true where id;
    update public.hr_hunt_config set enabled = true where id;
    foreach v_f in array array[c_a::text, c_b::text] loop
      insert into auth.users (id) values (v_f::uuid) on conflict (id) do nothing;
      insert into public.profiles (id, display_name) values (v_f::uuid, 'Probe Boot ' || right(v_f, 1))
        on conflict (id) do update set display_name = excluded.display_name;
      insert into public.hr_access_allowlist (user_id, note) values (v_f::uuid, 'boot-one-read §5 probe') on conflict (user_id) do nothing;
    end loop;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'boot-one-read §5: CONTROL: hr_create_character(0) refused: %', v; end if;
    insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values (c_a, 0, 'flag', 'character_slot:1', 1, '', null, now()) on conflict do nothing;
    v := public.hr_create_character(1);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'boot-one-read §5: CONTROL: hr_create_character(1) refused: %', v; end if;
    insert into public.character_names (user_id, slot, name, canonical, updated_at)
      values (c_a, 0, 'Bootprobe Ash', public.hr_canon_display_name('Bootprobe Ash'), now()),
             (c_a, 1, 'Bootprobe Bree', public.hr_canon_display_name('Bootprobe Bree'), now())
      on conflict do nothing;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.hr_frame_memo where user_id = c_a;
    delete from public.character_presence where user_id = c_a;
    delete from public.hr_rate_counters where user_id = c_a;
    perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);

    -- (b)
    v := public.hr_boot('{0,1}'::int[], 0, true);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'boot-one-read §5(b): hr_boot answered %', left(v::text, 300); end if;
    select count(*) into v_n from jsonb_object_keys(v->'heroes');
    if v_n <> jsonb_array_length(public.hr_hero_slots_of(c_a))
       or exists (select 1 from jsonb_array_elements(public.hr_hero_slots_of(c_a)) x where not (v->'heroes' ? (x #>> '{}'))) then
      raise exception 'boot-one-read §5(b): the roster answered slots % for owned %', (select jsonb_agg(k2) from jsonb_object_keys(v->'heroes') k2),
        public.hr_hero_slots_of(c_a); end if;
    foreach v_s in array array[0, 1] loop
      if v->'heroes'->(v_s::text) is distinct from public.hr_state_of(c_a, v_s) then
        raise exception 'boot-one-read §5(b): hero % is not its envelope', v_s; end if;
      if (v->'seeded'->>(v_s::text))::bigint is distinct from (v->'heroes'->(v_s::text)->>'version')::bigint then
        raise exception 'boot-one-read §5(b): hero % not seeded at its version (seeded %)', v_s, v->'seeded'; end if;
      select * into v_m from public.hr_frame_memo m where m.user_id = c_a and m.slot = v_s;
      select * into v_d from public.hr_frame_delta(c_a, v_s, public.hr_frame_payload(v->'heroes'->(v_s::text)));
      if v_m is null or v_m.version <> v_d.version or v_m.keys <> v_d.keys or v_m.sums <> v_d.sums then
        raise exception 'boot-one-read §5(b): hero %''s memo is not the base of the copy it was handed', v_s; end if;
      if not exists (select 1 from public.character_presence cp where cp.user_id = c_a and cp.slot = v_s and cp.seen_at > now() - interval '5 seconds') then
        raise exception 'boot-one-read §5(b): hero % was not stamped present (its frames would not flow)', v_s; end if;
    end loop;
    foreach v_f in array array['poll', 'chat', 'whispers', 'offers', 'coach'] loop
      if coalesce(v->'social'->v_f->>'ok', '') <> 'true' then
        raise exception 'boot-one-read §5(b): the social part % answered %', v_f, left((v->'social'->v_f)::text, 200); end if;
    end loop;
    if (select rc.n from public.hr_rate_counters rc where rc.user_id = c_a and rc.bucket = 'load') <> v_n then
      raise exception 'boot-one-read §5(b): hr_load''s bucket was charged % for % heroes answered',
        (select rc.n from public.hr_rate_counters rc where rc.user_id = c_a and rc.bucket = 'load'), v_n; end if;

    -- (c) the next frame on hero 0's topic: a delta on the seed, which with the seed's copy is the hero
    v_t0 := public.hr_frame_topic(c_a, 0);
    delete from realtime.messages where topic = v_t0;
    v_v0 := (v->'seeded'->>'0')::bigint;
    v2 := public.hr_apply(c_a, 0, v_v0, gen_random_uuid(), jsonb_build_object('gold', 1, 'journal', jsonb_build_object('kind', 'admin', 'intent', 'boot_seed_probe')));
    if coalesce(v2->>'ok', '') <> 'true' then raise exception 'boot-one-read §5(c): CONTROL: the write answered %', left(v2::text, 300); end if;
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    select count(*) into v_n from realtime.messages where topic = v_t0 and payload->>'t' in ('state', 'delta');
    select m.payload into v2 from realtime.messages m where m.topic = v_t0 and m.payload->>'t' in ('state', 'delta');
    if v_n <> 1 or v2->>'t' <> 'delta' or (v2->>'base')::bigint <> v_v0 then
      raise exception 'boot-one-read §5(c): % frame(s) after the seed, the first %/base % (want ONE delta on %)', v_n, v2->>'t', v2->>'base', v_v0; end if;
    if (v->'heroes'->'0') || (v2->'env') is distinct from public.hr_state_of(c_a, 0) then
      raise exception 'boot-one-read §5(c): the seed''s copy and the delta are not the hero (frame %)', v2->>'frame'; end if;
    -- CONTROL: no seed, the same write: whole
    delete from realtime.messages where topic = v_t0;
    delete from public.hr_frame_memo where user_id = c_a and slot = 0;
    perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);
    select ps.version into v_ver from public.player_state ps where ps.user_id = c_a and ps.slot = 0;
    v2 := public.hr_apply(c_a, 0, v_ver, gen_random_uuid(), jsonb_build_object('gold', 1, 'journal', jsonb_build_object('kind', 'admin', 'intent', 'boot_seed_probe')));
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    if (select m.payload->>'t' from realtime.messages m where m.topic = v_t0 and m.payload->>'t' in ('state', 'delta') limit 1) is distinct from 'state' then
      raise exception 'boot-one-read §5(c): CONTROL: with no seed the write was not framed whole'; end if;

    -- (d) the heroes-only read; ★ a version already handed (the seed of (b): another page may hold it) is no base, its memo untouched
    select * into v_m from public.hr_frame_memo m where m.user_id = c_a and m.slot = 1;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_boot('{1,3}'::int[], null, false);
    if coalesce(v->>'ok', '') <> 'true' or (select count(*) from jsonb_object_keys(v->'heroes')) <> 2 or v ? 'social'
       or v->'heroes'->'1' is distinct from public.hr_state_of(c_a, 1)
       or v->'heroes'->'3' <> jsonb_build_object('ok', false, 'error', 'no_character', 'slot', 3)
       or v->'seeded' <> '{}'::jsonb
       or exists (select 1 from public.hr_frame_memo m where m.user_id = c_a and m.slot = 3) then
      raise exception 'boot-one-read §5(d): the heroes-only read answered %', left((v - 'heroes')::text, 300); end if;
    if not exists (select 1 from public.hr_frame_memo m where m.user_id = c_a and m.slot = 1 and m.version = v_m.version and m.sums = v_m.sums and m.at = v_m.at) then
      raise exception 'boot-one-read §5(d): a second read at a version already handed rewrote the memo (another page''s base)'; end if;
    -- ...and once the hero moved (no frame sent: frames off), the next read IS the base, at the new version
    update public.hr_tick_config set frame_push = false where id;
    select ps.version into v_ver from public.player_state ps where ps.user_id = c_a and ps.slot = 1;
    v2 := public.hr_apply(c_a, 1, v_ver, gen_random_uuid(), jsonb_build_object('gold', 1, 'journal', jsonb_build_object('kind', 'admin', 'intent', 'boot_seed_probe')));
    set constraints public.hr_frame_at_commit immediate; set constraints public.hr_frame_at_commit deferred;
    update public.hr_tick_config set frame_push = true where id;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_boot('{1}'::int[], null, false);
    if v->'seeded' <> jsonb_build_object('1', v_ver + 1) or (v->'heroes'->'1'->>'version')::bigint <> v_ver + 1
       or (select m.version from public.hr_frame_memo m where m.user_id = c_a and m.slot = 1) <> v_ver + 1 then
      raise exception 'boot-one-read §5(d): after the hero moved the read was not its base (seeded %, version %)', v->'seeded', v_ver + 1; end if;

    -- (e)
    delete from public.hr_rate_counters where user_id = c_a;
    foreach v_f in array array['null', '{0,1,2,3,4,5,0}', '{6}', '{-1}', '{null}'] loop
      v := public.hr_boot(case when v_f = 'null' then null else v_f::int[] end, 0, true);
      if v is distinct from jsonb_build_object('ok', false, 'error', 'bad_slot') then
        raise exception 'boot-one-read §5(e): p_slots % answered %', v_f, left(v::text, 200); end if;
    end loop;
    if public.hr_boot('{0}'::int[], 6, true) is distinct from jsonb_build_object('ok', false, 'error', 'bad_slot')
       or public.hr_boot('{0}'::int[], 0, null) is distinct from jsonb_build_object('ok', false, 'error', 'bad_slot') then
      raise exception 'boot-one-read §5(e): a bad p_view or p_roster was answered'; end if;
    if exists (select 1 from public.hr_rate_counters rc where rc.user_id = c_a and rc.bucket = 'load') then
      raise exception 'boot-one-read §5(e): a refused shape charged the bucket'; end if;

    -- (f) the Start: A0 leads A0, A1 and B0 (another account), all here
    perform set_config('request.jwt.claim.sub', c_b::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_b, 'role', 'authenticated')::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'boot-one-read §5(f): CONTROL: B''s hero refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_b;
    insert into public.social_presence (user_id, slot, seen_at) values (c_a, 0, now()), (c_b, 0, now())
      on conflict (user_id) do update set seen_at = excluded.seen_at;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    if v_hunt is null then raise exception 'boot-one-read §5(f)-harness: no ground'; end if;
    v_pid := gen_random_uuid();
    insert into public.hunt_parties (id, leader_user, leader_slot, max_size) values (v_pid, c_a, 0, 4);
    insert into public.hunt_party_members (party_id, user_id, slot, seat, joined_at)
      values (v_pid, c_a, 0, 0, now() - interval '10 minutes'), (v_pid, c_a, 1, 1, now() - interval '10 minutes'),
             (v_pid, c_b, 0, 2, now() - interval '10 minutes');
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', c_a, 'role', 'authenticated')::text, true);
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_start(0, v_hunt, (k || '11810f01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'entered')::int <> 3 then
      raise exception 'boot-one-read §5(f): CONTROL: the Start answered %', left((v - 'envelopes' - 'party')::text, 300); end if;
    if (select array_agg(k2 order by k2) from jsonb_object_keys(v->'envelopes') k2) is distinct from array['0', '1'] then
      raise exception 'boot-one-read §5(f): the Start''s envelopes are % (want exactly the caller''s 0 and 1)',
        (select array_agg(k2 order by k2) from jsonb_object_keys(v->'envelopes') k2); end if;
    foreach v_s in array array[0, 1] loop
      if v->'envelopes'->(v_s::text) is distinct from public.hr_state_of(c_a, v_s) then
        raise exception 'boot-one-read §5(f): A%''s envelope is not its state after the Start', v_s; end if;
      if (v->'envelopes'->(v_s::text)->'hunt'->>'session_id') is null then
        raise exception 'boot-one-read §5(f): A%''s envelope does not hold the hunt the Start opened', v_s; end if;
    end loop;
    -- B0 sat in the party and walked in: its hero moved, and it is not in A's answer (the keys are exactly A's, each A's own state)
    if not exists (select 1 from public.hunt_sessions h where h.user_id = c_b and h.slot = 0 and h.instance_id = v_pid and h.ended_at is null) then
      raise exception 'boot-one-read §5(f): CONTROL: B0 did not walk in with the party'; end if;
    if (select pi.result from public.player_intents pi where pi.user_id = c_a and pi.intent_id = (k || '11810f01')::uuid) ? 'envelopes' then
      raise exception 'boot-one-read §5(f): the receipt under the key carries the envelopes'; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v2 := public.hr_hunt_party_start(0, v_hunt, (k || '11810f01')::uuid);
    if v2 ? 'envelopes' or (v2->>'entered')::int <> 3 then
      raise exception 'boot-one-read §5(f): the same key answered % (want the receipt, no envelopes)', left((v2 - 'party')::text, 300); end if;
    raise exception using errcode = 'HRB81', message = 'boot-one-read §5 complete - rolling back';
  exception when sqlstate 'HRB81' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('hr.frame_due', '', true); perform set_config('hr.frame_asked', '', true); perform set_config('hr.frame_sent', '', true);
end $chk$;
