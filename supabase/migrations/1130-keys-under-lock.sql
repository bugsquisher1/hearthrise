-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1130-keys-under-lock.sql — A KEY IS READ UNDER ITS OWN LOCK: THE ONE READ HELPER HOLDS THE KEY TO THE END OF
--   THE PRESS (lane/keys-under-lock, backend-architect, 2026-12-04; the class of the pre-EA Security review's Part A F3:
--   .claude/coordination/security-review-2026-12-04/part-a.md).
--
-- STATUS: supabase/migration-notes/1130-keys-under-lock.sql.json (STAGED until the Coordinator applies it). On the pre-EA Security list
--   (13-security-list.md S-65): it moves where every keyed verb's replay is decided.
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- F3 was one verb of a class. MEASURED on the replayed chain end before this file (tests/key-under-lock.mjs KL-KEYED, its census with
--   the hold taken out): 56 keyed verbs that do not pay through hr_apply read their key through hr_intent_replay only BEFORE their first
--   lock (or take none), act, and write their decision `on conflict (user_id, intent_id) do nothing` at the end, with no read under any
--   lock: the action sets, the Farm (harvest, clear, replant, plant, tend, upgrade, water), the tally (accept, collect, drop, set), the
--   party verbs (accept, decline, disband, invite x3, kick, leave, start, warn, hold, lead, leave-together), the hunt settings and
--   presets, hr_login_claim, hr_create_hero, hr_recruit_company, hr_hunt_enter / restart / leave / change, item locks, loot rules,
--   outfit and title wear. A resend of one key that races the first press (two tabs, a client retry after a lost answer) reads no
--   decision, waits on the hero's lock, then runs the verb again: refused by state at best (a landed harvest answers `empty_plot`, a
--   landed login reward `already_claimed`, a landed plot upgrade `stale_level`), a second effect at worst (a second version bump, ledger
--   row, notice), and its own decision write is dropped silently. Same key, two answers: the "client shows X, server refuses" class.
--
-- ── THE FIX: ONE BODY, THE CLASS ─────────────────────────────────────────────
-- The replay is a property of the KEY, so the key is what is claimed. hr_intent_replay, the one read every keyed verb that does not
-- claim its key atomically goes through (119 functions on the chain end), now CLAIMS the key's own transaction lock before it reads:
--     pg_try_advisory_xact_lock(hashtextextended('hr:intent:' || p_uid::text || ':' || p_idem::text, 0))     (marker KEY-HOLD)
--   held to the end of the press. A second press of one key while the first holds it (a resend racing the first, two tabs) is refused
--   AT ITS FIRST READ with intent_in_flight, moving nothing; src/session/press-keys.js asks again with the same key (NO_WORD) and then
--   reads the first press's decision. A read that gets the key reads with the key held, so nothing it decides can race another press
--   of the key. That is "the key claimed before acting" for every caller at once, wherever its own locks are (or whether it takes any:
--   hr_hunt_party_decline, _warn, hr_hunt_target_kind_set and hr_party_leave_together_set take none), and it is stronger than a re-read
--   under the hero's lock: the hero lock is user:SLOT, so one key raced across two heroes of an account ran on both; the key is
--   user:KEY, so the second hero's press is refused. It is Security's own second remedy for F3 ("claim the key ... refuse
--   intent_in_flight when not found") without a claim row to release on every refusal. A new keyed verb that reads through the helper
--   is right by construction; tests/key-under-lock.mjs KL-KEYED fails one that reads player_intents itself without a lock or an atomic
--   claim, or that does not stop on the helper's answer. The per-verb re-reads under the hero lock (2027-04-19-key-under-lock.sql,
--   1129) stay: harmless, and the KL-CLASS / KL-BANK guards keep them.
-- WHY A TRY, NOT A WAIT. The house's one key lock so far, hr_hunt_restock's (2027-02-21-hunt-carry-in.sql, 'hr:intent:<user>:<key>',
--   the same namespace: its own blocking line stays, and the helper's try inside it is re-entrant), waits. A wait in the helper would
--   put a lock a CLIENT can hold in front of the server's own sweeps, which never wait on anything (hr_time_auto_buy and
--   hr_time_auto_party try-lock every hero and skip locked rows): a player who sends a press under his computable auto-buy key would
--   hold the whole sweep, and every hero it had locked, until that press ended or the deadlock detector broke the cycle. A resend storm
--   would also pile pooled connections up behind one key. A try answers at once on every path; it cannot deadlock.
-- Verbs that read player_intents THEMSELVES are untouched: each claims its key atomically (insert ... on conflict do nothing / if not
--   found -> intent_in_flight) under its locks (hr_apply, the market verbs, hr_offer_decline, hr_unlock_buy, hr_trophy_claim), or is
--   read-only (hr_press_decided), or reads under its caller's lock (hr_boss_prize_take, inside the member apply) - KL-KEYED derives each.
--
-- ── THE CONTRACT (signature and grants unchanged; one answer added, the one hr_apply already gives a key in flight) ──────────
--   hr_intent_replay(p_uid uuid, p_slot int, p_idem uuid, p_intent text) -> jsonb    VOLATILE, SECURITY INVOKER, executable by NO role
--     null uid or key: null, NO lock taken (a keyless call dedupes nothing).
--     the key held by another open press: { ok: false, error: 'intent_in_flight' } (NEW; every caller stops on a non-null answer).
--     otherwise, the key now held to the end of this press: the read and the comparison exactly as 2026-09-03-intent-mismatch-class.sql
--     wrote them: no row -> null (proceed); a row for another intent or slot -> intent_mismatch (journalled); else the stored decision.
--
-- ── CONCURRENCY ────────────────────────────────────────────────────────────
-- Nothing waits: the helper only tries. Two presses can meet on a key only if they hold the SAME (account, key); the later is refused
--   at once. No lock order moves and no new wait exists, so no deadlock is possible through the helper; the server's sweeps keep
--   their never-wait shape (a sweep that meets a held key reads intent_in_flight, which hr_time_auto_buy and hr_time_auto_party
--   already treat as "replayed": skip this hero, try next run). Inside one press the claim is re-entrant: a verb that reads its key
--   twice (before and under its lock), or hands it to a helper that reads it again (hr_faction_locked, hr_run_start, hr_market_place's
--   callers), holds it once. hr_hunt_restock's own wait on the same key still comes first in its body.
--
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- Smaller. No grant, table, column or row moves. A key claim names (account, key) only: another account cannot take it, and a held one
--   makes nothing wait, so no press of one account can stall another account's press or a server sweep. Advisory locks hold no rows and
--   survive no transaction. The one new answer (intent_in_flight) reaches only the account that holds the key.
--
-- EDGE: none (the edge reads keys through hr_press_decided and the verbs; neither moves). CLIENT: none.
-- ORDER: 1130 in its name, after every file on its base (1129-press-keys-hold.sql the last). No other file pins this body's image
--   (grep: the helper is pinned by presence only), so no retry pin moves. After apply: live-hash-drift --live --write (one body moves).
-- COST (100x players): one advisory lock a keyed press (shared memory, no row, no WAL, never waited on), released at commit; one statement more inside
--   the helper. No table, column or row; the engine's payload statements a settle do not move (the settle claims through hr_apply).
-- REVERSIBLE: restate the helper from §0's pre-image (2026-09-03-intent-mismatch-class.sql's body, chain md5 fe3422c2...).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: 2026-09-03-intent-mismatch-class.sql's image (the pre-image), or this file's own.
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_record_rejection(uuid,integer,text,text,jsonb,bigint)') is null or to_regclass('public.player_intents') is null then
    raise exception 'PRECONDITION: hr_record_rejection or player_intents is missing'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)');
  if v_md5 is null then raise exception 'PIN: hr_intent_replay is missing'; end if;
  if v_md5 is distinct from 'fe3422c281352842fb9ef26d1e31d71b' and v_md5 is distinct from 'fad6491e953a96b7a2ff8b01208e3216' then
    raise exception 'PIN: hr_intent_replay is neither the image this file was written against (fe3422c2...) nor its own: md5 % - another file moved it; re-pin', v_md5; end if;
end $mig$;

-- ── §1 THE HELPER, RESTATED WHOLE (marker KEY-HOLD) ─────────────────────────────────
create or replace function public.hr_intent_replay(
  p_uid    uuid,
  p_slot   int,
  p_idem   uuid,
  p_intent text)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = public
as $fn$
declare
  v_row public.player_intents%rowtype;
begin
  if p_uid is null or p_idem is null then return null; end if;

  -- KEY-HOLD (1130-keys-under-lock.sql; the class of Security review 2026-12-04 Part A F3): the key's own lock, CLAIMED before the read
  -- and held to the end of the press. Another press holding this key now is answered intent_in_flight, moving nothing (the client asks
  -- again with the same key and reads the decision); nothing here waits. Every verb that reads its key through this helper reads it held.
  if not pg_try_advisory_xact_lock(hashtextextended('hr:intent:' || p_uid::text || ':' || p_idem::text, 0)) then
    return jsonb_build_object('ok', false, 'error', 'intent_in_flight');
  end if;

  select * into v_row from public.player_intents
   where user_id = p_uid and intent_id = p_idem;
  if not found then return null; end if;

  -- THE COMPARISON hr_apply has carried since 2026-08-15 (apply-engine §S6),
  -- both halves of it. A stored NULL intent is treated as a MATCH: it can only
  -- come from a writer that predates the column being populated, and
  -- fabricating a mismatch out of missing data would refuse a legitimate retry.
  -- A null p_slot (the caller did not offer one) skips the slot half rather than
  -- comparing against nothing.
  if (v_row.intent is not null and v_row.intent is distinct from p_intent)
     or (p_slot is not null and v_row.slot is distinct from p_slot) then
    perform public.hr_record_rejection(
      p_uid, coalesce(p_slot, v_row.slot), coalesce(p_intent, 'intent'), 'intent_mismatch',
      jsonb_build_object('stored', v_row.intent, 'sent', p_intent,
                         'stored_slot', v_row.slot, 'sent_slot', p_slot), 1);
    -- The MACHINE CODE ONLY, exactly as hr_apply answers it. The rejection row
    -- carries the detail; the envelope must not tell a caller which other verb
    -- holds their key (it is self-only information, but a refusal is not a
    -- lookup service).
    return jsonb_build_object('ok', false, 'outcome', 'refused', 'error', 'intent_mismatch');
  end if;

  return v_row.result;   -- may be NULL; see 2026-09-03-intent-mismatch-class.sql — NULL means "proceed"
end;
$fn$;

-- ── §1b NOBODY MAY CALL IT (create or replace keeps the ACL; restated so this file stands alone) ──────────────────
revoke execute on function public.hr_intent_replay(uuid, int, uuid, text) from public;
revoke execute on function public.hr_intent_replay(uuid, int, uuid, text) from anon, authenticated, service_role;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) THE HELPER: VOLATILE, SECURITY INVOKER, executable by no role and not by PUBLIC, on its post pin; grant hygiene clean
-- (b) THE CLAIM PRECEDES THE READ in the body, and a key held elsewhere answers intent_in_flight (the guard's own reading,
--     tests/key-under-lock.mjs KL-KEYED; one backend cannot hold a key against itself, so that answer is read, not provoked)
-- (c) THE ANSWERS, unchanged, and the lock: a keyless call takes no lock and answers null; an unknown key answers null and HOLDS the
--     key's lock; a decided key answers its stored decision; another intent or another slot answers intent_mismatch (journalled)
-- (d) A REAL PRESS HOLDS ITS KEY TO ITS COMMIT: hr_hunt_target_kind_set (a verb of the class that takes no lock of its own) pressed
--     once leaves this backend holding its key's lock (a racing press of the key waits for this one); pressed again on the same key it
--     answers the stored decision and writes nothing more
do $chk$
declare
  c_u  constant uuid := '000000c0-0000-4000-a000-0000f1300001';
  c_k1 constant uuid := '000000c0-0000-4000-b000-0000f1300001';
  c_k2 constant uuid := '000000c0-0000-4000-b000-0000f1300002';
  c_k3 constant uuid := '000000c0-0000-4000-b000-0000f1300003';
  c_post constant text := 'fad6491e953a96b7a2ff8b01208e3216';
  v jsonb; v2 jsonb; v_src text; v_hold int; v_read int; v_n0 int; v_n1 int; v_hunt text; v_kind text; v_rows bigint; v_ver bigint;
begin
  -- (a)
  if (select provolatile from pg_proc where oid = 'public.hr_intent_replay(uuid,integer,uuid,text)'::regprocedure) <> 'v'
     or (select prosecdef from pg_proc where oid = 'public.hr_intent_replay(uuid,integer,uuid,text)'::regprocedure) then
    raise exception 'keys-under-lock §4(a): hr_intent_replay is not VOLATILE SECURITY INVOKER'; end if;
  if has_function_privilege('anon', 'public.hr_intent_replay(uuid,integer,uuid,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_intent_replay(uuid,integer,uuid,text)', 'execute')
     or has_function_privilege('service_role', 'public.hr_intent_replay(uuid,integer,uuid,text)', 'execute')
     or exists (select 1 from pg_proc p, aclexplode(p.proacl) a where p.oid = 'public.hr_intent_replay(uuid,integer,uuid,text)'::regprocedure and a.grantee = 0) then
    raise exception 'keys-under-lock §4(a): hr_intent_replay is executable by a client role or PUBLIC'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_intent_replay(uuid,integer,uuid,text)'::regprocedure) is distinct from c_post then
    raise exception 'keys-under-lock §4(a): hr_intent_replay did not land on its post pin %', c_post; end if;
  perform public.hr_assert_grant_hygiene(true);

  -- (b)
  -- the body without its comments, every run of whitespace folded to one space (so a CRLF checkout reads as an LF one)
  select regexp_replace(regexp_replace(replace(prosrc, chr(13), ''), '--[^\n]*', '', 'g'), '\s+', ' ', 'g') into v_src
    from pg_proc where oid = 'public.hr_intent_replay(uuid,integer,uuid,text)'::regprocedure;
  v_hold := strpos(v_src, 'if not pg_try_advisory_xact_lock(hashtextextended(''hr:intent:'' || p_uid::text || '':'' || p_idem::text, 0)) then return jsonb_build_object(''ok'', false, ''error'', ''intent_in_flight''); end if;');
  v_read := strpos(v_src, 'from public.player_intents');
  v_n0 := strpos(v_src, 'if p_uid is null or p_idem is null then return null; end if;');
  if v_hold = 0 or v_read = 0 or v_hold > v_read or v_n0 = 0 or v_n0 > v_hold then
    raise exception 'keys-under-lock §4(b): the key is not claimed (try, intent_in_flight) after the null guard and before the read (claim %, read %)', v_hold, v_read; end if;

  begin
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'keys-under-lock §4') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'keys-under-lock §4-harness: hr_create_character refused: %', v; end if;

    -- (c)
    select count(*) into v_n0 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid();
    if public.hr_intent_replay(c_u, 0, null, 'probe') is not null then raise exception 'keys-under-lock §4(c): a keyless read answered'; end if;
    select count(*) into v_n1 from pg_locks where locktype = 'advisory' and pid = pg_backend_pid();
    if v_n1 <> v_n0 then raise exception 'keys-under-lock §4(c): a keyless read took a lock (% -> %)', v_n0, v_n1; end if;
    if public.hr_intent_replay(c_u, 0, c_k1, 'probe') is not null then raise exception 'keys-under-lock §4(c): an unknown key answered'; end if;
    if not exists (select 1 from pg_locks l, (select hashtextextended('hr:intent:' || c_u::text || ':' || c_k1::text, 0) as h) k
                    where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted and l.objsubid = 1
                      and l.classid = ((k.h >> 32) & 4294967295)::oid and l.objid = (k.h & 4294967295)::oid) then
      raise exception 'keys-under-lock §4(c): an unknown key''s read does not hold the key''s lock'; end if;
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (c_u, c_k2, 0, 'probe', jsonb_build_object('ok', true, 'probe', 1130), now());
    v := public.hr_intent_replay(c_u, 0, c_k2, 'probe');
    if v is distinct from jsonb_build_object('ok', true, 'probe', 1130) then raise exception 'keys-under-lock §4(c): a decided key answered %', v; end if;
    v := public.hr_intent_replay(c_u, 0, c_k2, 'another');
    v2 := public.hr_intent_replay(c_u, 1, c_k2, 'probe');
    if v->>'error' is distinct from 'intent_mismatch' or v2->>'error' is distinct from 'intent_mismatch' then
      raise exception 'keys-under-lock §4(c): another intent answered %, another slot %', v, v2; end if;
    if not exists (select 1 from public.hr_rejections r where r.user_id = c_u and r.code = 'intent_mismatch') then
      raise exception 'keys-under-lock §4(c): a mismatch was not journalled'; end if;

    -- (d)
    select s.hunt_id, s.monster_id into v_hunt, v_kind from public.hr_hunt_ground_spawns s order by s.hunt_id, s.monster_id limit 1;
    if v_hunt is null then raise exception 'keys-under-lock §4(d)-harness: no ground spawn in the catalogue'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_target_kind_set(0, v_hunt, v_kind, c_k3);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'keys-under-lock §4(d)-harness: the press answered %', v; end if;
    if not exists (select 1 from pg_locks l, (select hashtextextended('hr:intent:' || c_u::text || ':' || c_k3::text, 0) as h) k
                    where l.locktype = 'advisory' and l.pid = pg_backend_pid() and l.granted and l.objsubid = 1
                      and l.classid = ((k.h >> 32) & 4294967295)::oid and l.objid = (k.h & 4294967295)::oid) then
      raise exception 'keys-under-lock §4(d): a press of the class does not hold its key to its commit'; end if;
    select count(*) into v_rows from public.hunt_density where user_id = c_u;
    select version into v_ver from public.player_state where user_id = c_u and slot = 0;
    v2 := public.hr_hunt_target_kind_set(0, v_hunt, v_kind, c_k3);
    if v2 is distinct from (select i.result from public.player_intents i where i.user_id = c_u and i.intent_id = c_k3) or v2 is distinct from v then
      raise exception 'keys-under-lock §4(d): the second press answered % (stored %)', v2, (select i.result from public.player_intents i where i.user_id = c_u and i.intent_id = c_k3); end if;
    if (select count(*) from public.hunt_density where user_id = c_u) <> v_rows
       or (select version from public.player_state where user_id = c_u and slot = 0) is distinct from v_ver then
      raise exception 'keys-under-lock §4(d): the second press wrote something'; end if;

    raise exception using errcode = 'HR130', message = 'keys-under-lock §4 complete - rolling back';
  exception when sqlstate 'HR130' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from public.player_intents where user_id = c_u) then
    raise exception 'keys-under-lock §4: a probe row outlived the check'; end if;
end $chk$;
