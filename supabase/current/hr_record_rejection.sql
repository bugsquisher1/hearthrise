-- supabase/current/hr_record_rejection.sql: hr_record_rejection AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_record_rejection

CREATE OR REPLACE FUNCTION public.hr_record_rejection(p_user uuid, p_slot integer, p_intent text, p_code text, p_detail jsonb DEFAULT '{}'::jsonb, p_count bigint DEFAULT 1)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  -- A rejection is an INCIDENT when it means a caller proposed something an
  -- honest game loop cannot propose. Everything else is ordinary contention or
  -- an ordinary "you cannot afford that".
  c_incident constant text[] := array[
    'gold_clamp','gem_clamp','item_clamp','xp_clamp','progress_clamp',
    'too_many_item_kinds','too_many_equip_ops','too_many_farm_ops',
    'too_many_progress_ops','unknown_item','unknown_skill','unknown_activity',
    'unknown_crop','unknown_equip_slot','unknown_delta_key','wrong_slot',
    'requirement_not_met','activity_locked','bad_progress_state','overflow',
    'seller_unavailable','forbidden_impersonation',
    -- unknown_unlock (2026-08-31, Security ruling C6 on the companion-grant
    -- hardening sign-off). NEVER player behaviour, and no forgery can produce
    -- it: hr_companion_grant emits this code only when the companion:<id> row
    -- is MISSING from public.hr_unlocks, which is a SERVER catalogue defect.
    -- One occurrence means the unlock catalogue has been destroyed again (the
    -- b453 wholesale delete class, which production sat in from 2026-08-23 to
    -- 2026-08-30 while players silently lost companions). After the reseed the
    -- row set is COMPLETE, so the steady state is zero and a first-occurrence
    -- alarm is not a noisy detector here. It is the only useful kind: the
    -- damage lands on call ONE, so a threshold would watch fifty players lose
    -- a companion before it spoke. NOT c_escalating: the counter is PER
    -- PLAYER, so a catalogue destroyed on a quiet day never reaches fifty.
    'unknown_unlock',
    -- bad_buff_shape (2026-09-13, Security, closing F3 of the refusal-journal lane).
    -- hr_apply raises this ONLY for a buff_apply object carrying a key other than
    -- `item` - i.e. a delta that NAMES a buff's magnitude, type or expiry, which is
    -- the one thing the whole buff program exists to make impossible. No code path in
    -- src/** or supabase/functions/** builds that shape (there is no buff_apply
    -- emitter at all yet), so ONE occurrence is a hand-built request and not a stale
    -- tab, a retry, or a client shipped ahead of the server. FIRST-OCCURRENCE, the
    -- unknown_unlock profile and NOT the rate_limited one: the counter is per (user,
    -- slot, day), so a prober who sends five forged shapes and moves on never reaches
    -- fifty - exactly what a threshold is blind to. It is a readable alarm because the
    -- steady state is ZERO: 2026-09-13-buff-shape-code.sql left the two HONEST arms
    -- (not-an-object, and an item that simply carries no buff) on bad_buff_item, so a
    -- player eating a Trout cannot reach this code.
    'bad_buff_shape'];
  -- ESCALATING CODES (security review C2). `rate_limited` is deliberately NOT
  -- an incident on its own: one player behind a flaky connection retrying a
  -- burst will trip 240 applies/min honestly, and marking that an incident
  -- would flood hr_rejections_incident_idx — the index exists so that "show me
  -- every incident this week" is answerable, and an alert that fires for normal
  -- play is an alert nobody reads. But SUSTAINED rate limiting is the loudest
  -- automation signal the server produces, so it escalates on the DAILY
  -- counter this table already keeps: past the threshold the same row is
  -- promoted to 'incident' in place. One row per player per day either way.
  --
  -- `own_listing` joins the list (review S9). Buying your own listing once is a
  -- misclick; doing it over and over is the wash-trading signature — the shape
  -- of someone probing for a way to launder gold between two accounts they
  -- control, or testing whether the self-trade guard can be raced. It was
  -- returning silently, so it left no trace at all.
  -- 'intent_mismatch' (2026-09-03, Security ruling on finding #7). ONE is a
  -- stale retry — a reload mid-gesture, a bfcache restore, a queued request
  -- replayed after a slot switch. FIFTY in a day is a signature an honest
  -- client cannot produce, because every client site mints a fresh uuid per
  -- gesture. That is this array's profile exactly, and NOT c_incident's,
  -- which fires on the first occurrence and would make every late retry an
  -- alarm. The row was always written; now the severity is earned.
  -- missing_req_item (2026-08-31, Security ruling C6). TODAY only a forged
  -- local inventory can produce it: dragon_egg is in no catalogue, no drop
  -- table, no recipe and no shop, so no honest client can ask to hatch one.
  -- That argues for c_incident only while it stays true. The moment dragon_egg
  -- ships client-side ahead of server-side, an HONEST client holding a local
  -- egg the server cannot see answers this on every hatch: state divergence,
  -- our content gap, not abuse. Escalating is safe in BOTH worlds, which is
  -- why it is chosen: ONE is a stale client, FIFTY in a day is a signature an
  -- honest client cannot produce. Same reasoning as intent_mismatch above.
  -- 'bad_zone' (2026-09-13, Security P3 on the town-presence sign-off).
  -- hr_town_of's `p_zone` is the only free-text parameter on the presence
  -- surface; the wrapper refuses an unknown zone BEFORE it reads anything, so
  -- the refusal is the cheapest call in the database and enumerating zone names
  -- is the obvious reconnaissance move. ONE is a stale bookmark or a client
  -- shipped ahead of a zone; FIFTY on one character in one day is a signature
  -- an honest client cannot produce, because it picks zones from a
  -- server-projected list. NOT c_incident, for the intent_mismatch reason: a
  -- first-occurrence alarm on a typo is an alarm nobody reads.
  -- 'buff_not_paid' (2026-09-13, Security GO-WITH-CHANGES on this file).
  -- hr_apply refuses a `buff_apply` that is not PAID FOR in the same delta —
  -- items[<food>] must be exactly -1 — so one occurrence is a client that asked
  -- for a buff without spending the item, which an honest emitter never does.
  -- ESCALATING AND NOT c_incident, which was considered and rejected for a
  -- named reason: buff_not_paid is a RELEASE CODE (2026-09-13-buff-apply-
  -- coupling.sql), i.e. the intent row is deleted so the client may retry, and
  -- the eat path that emits it is unwritten. A first-version emitter bug that
  -- forgot the debit would therefore make EVERY honest eat an incident on its
  -- first call, for every player, and an alert that fires for normal play is an
  -- alert nobody reads. FIFTY on one character in one day is the signature
  -- instead: a deliberate attempt to get a buff for free, which the coupling
  -- rule exists to stop.
  c_escalating constant text[] := array[
    'rate_limited','own_listing','intent_mismatch','missing_req_item','bad_zone',
    'buff_not_paid'];
  c_escalate_at constant bigint := 50;
  -- The key caps on the two bounded maps. The verbs cap is carried forward from
  -- 2026-09-12-hr-rejections-journal.sql unchanged. The whys cap is smaller on
  -- purpose: a `why` is authored by the body that raises the code, so a code with
  -- more than a dozen of them is a defect in that body, and '(other)' saying so
  -- is the right answer.
  c_verb_cap constant int := 24;
  c_why_cap  constant int := 12;
begin
  if p_user is null or p_code is null then return; end if;
  perform set_config('hearthrise.rejection_noted', '1', true);
  -- p_count is the number of real occurrences this call REPRESENTS. It is 1 for
  -- everything except a sampled rate-limit record, where the caller passes the
  -- gap since the previous sample so that `n` — and therefore the escalation
  -- threshold above — keeps counting actual events rather than samples. See
  -- hr_rate_sample_weight() in §6c. (Review S6.)
  insert into public.hr_rejections as r
    (user_id, slot, day, code, severity, intent, n, last_detail, verbs, whys)
  values (p_user, coalesce(p_slot, 0), current_date, p_code,
          case when p_code = any (c_incident) then 'incident' else 'normal' end,
          left(coalesce(p_intent, ''), 64), greatest(1, coalesce(p_count, 1)),
          public.hr_detail_bound(p_detail),
          public.hr_verb_bump('{}'::jsonb, public.hr_rejection_verb_for(p_code, p_intent),
                              greatest(1, coalesce(p_count, 1)), c_verb_cap),
          public.hr_verb_bump('{}'::jsonb, public.hr_rejection_why(p_detail),
                              greatest(1, coalesce(p_count, 1)), c_why_cap))
  on conflict (user_id, slot, day, code) do update
    set n = r.n + greatest(1, coalesce(p_count, 1)),
        last_at = now(), last_detail = excluded.last_detail,
        -- excluded.intent is already the left(...,64) form the insert list built,
        -- so the verb derives from the same expression on both paths. The `why`
        -- cannot come from `excluded` — last_detail is bounded and may have been
        -- replaced by {"truncated": n} — so it is re-derived from p_detail, which
        -- is the same value the insert path read.
        verbs = public.hr_verb_bump(r.verbs, public.hr_rejection_verb_for(p_code, excluded.intent),
                                    greatest(1, coalesce(p_count, 1)), c_verb_cap),
        whys  = public.hr_verb_bump(r.whys, public.hr_rejection_why(p_detail),
                                    greatest(1, coalesce(p_count, 1)), c_why_cap),
        intent = excluded.intent,
        -- Severity only ever ratchets UP, and only for a code that is on the
        -- escalating list. It is never downgraded by a later hit.
        severity = case
          when r.severity = 'incident' then 'incident'
          when p_code = any (c_escalating)
               and r.n + greatest(1, coalesce(p_count, 1)) >= c_escalate_at then 'incident'
          else r.severity end;
exception when others then
  -- Recording a rejection must NEVER turn a clean rejection into a 500. If the
  -- bookkeeping fails we lose one observation, not the player's request.
  null;
end $function$;
