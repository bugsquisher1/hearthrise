-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1491-talent-reset-in-hunt.sql — A TALENT RESET LANDS IN A HUNT, AS A SPEND DOES
--   (lane/talents-anywhere-path, backend-architect, 2026-12-21; Tyler 2026-12-21: "You can stay on the recommended path and it will
--   automatically add points while you're hunting, or you can choose your own. This is always available to be reset. Free until level 40").
--
-- STATUS: supabase/migration-notes/1491-talent-reset-in-hunt.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1473-talent-reset-free.sql (the quote it charges), 1366-talents-in-hunt.sql
--   (hr_hunt_talents_hold, the hold it writes) and 1130-lever-sweep.sql (the body it restates, §0 pins it). 1490 is another lane's. Applied as
--   ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--   EDGE: none (the engine reads the build through hr_talents_engine_of, unchanged). CLIENT: apply BEFORE the client that offers the reset in a
--   hunt (src/shell/windows/character/talents.js, src/shell/windows/talents/index.js); an older client keeps the button off in a hunt.
--
-- ── WHAT ─────────────────────────────────────────────────────────────────────
-- hr_talent_reset (1064's body as 1130 spliced it, RESTATED WHOLE) no longer answers hunt_open (1130's hr_hunt_open_refusal). In a hunt it is
-- priced, charged, journalled and answered exactly as in town, and the points come back at once (hero_talents, the Talents section). The
-- ENGINE plays the cleared build from the first window that starts past the hunt's seed horizon (hr_hunt_seed_horizon, about 34 s), exactly
-- as 1366 plays a spend: right before its first write, hr_hunt_talents_hold records the setup as it stands, the build included, and
-- hr_talents_engine_of answers that hold for every window that starts before it ends. In town nothing is held (no open session).
-- The hold is written after every refusal the quote can give (no character, no catalogue, the day's limit, quote_changed), so a refused
-- press writes no hold. Past the horizon the engine reads the cleared nodes with the standing rule as it then stands: Auto-pick off (the
-- client's reset turns it off first) plays every point idle until the player spends again; Auto-pick left on walks the recommended route
-- from nothing at that boundary (src/core/talents.js standingBuild), as the commit's hr_talent_standing does at the next Level.
--
-- ── CONTRACT ─────────────────────────────────────────────────────────────────
-- hr_talent_reset(p_slot integer, p_price bigint, p_idem uuid) -> jsonb     (signature, grant and answer shape unchanged)
--   { ok, gold, free, talent_reset, talents, envelope } | { ok: false, error }. ERRORS: hunt_open is no longer one of them; every other code
--   is 1064's and 1473's (not_signed_in, bad_slot, bad_idem, bad_intent, talents_closed, rate_limited, settle_first / party_hunt_running,
--   no_character, catalogue_missing, reset_limit, quote_changed, hr_apply's own). No new verb, table, column, grant, error code or policy.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- Unchanged from 1064: the key is replayed before and under hr_hunt_lock (the hero's lock, the one the settle's commit and every Talents press
-- take), so a press racing a settle is wholly before its commit or wholly after it, and a retry answers its first decision (a paid reset
-- through hr_apply's own replay, a free one through player_intents). The hold is written under the same lock, before the delete, so no window
-- can read the cleared build before the hold that keeps the shown one. Two presses inside one horizon stack holds forward (1366's put): a window
-- before the first hold's end plays the setup before the first press.
--
-- ── EXPLOIT SURFACE DELTA (THE ABUSE CASE) ───────────────────────────────────
-- DODGING A DEATH: the browser holds the next ~32 s of combat seeds, so a Bold death can be seen coming. A reset pressed then cannot touch it:
--   every window that starts before the seed horizon plays the build it was shown with (the hold), and the first window that plays the
--   cleared build starts past every seed any answer showed. This is 1005's and 1366's rule, the same horizon, the same hold, and it holds
--   whichever way the build moves: a reset is mostly a weakening (every point idle, 19 row 2), but a build whose vow costs more than it
--   gives can read stronger cleared, and that too lands only past the horizon, as a spend in a hunt does.
-- FARMING: a reset pays nothing out: no gold, item or XP; it moves the hero's own points back and charges the quote (0 under Level 40,
--   S-141; the wage price from 40, its day's limit and growth unchanged). Every build a reset in a hunt reaches was already reachable: a
--   reset in town, then a hunt entered with nothing spent, or spends in it (1366). What is new is only WHEN, and the hold removes the
--   timing. Nothing a settle pays reads hero_talents beyond the build the engine plays; nothing crosses to another player except the
--   hero's own power in its party's fight, held to the horizon as a spend is.
-- ROWS: no new clamp needed. A reset in a hunt writes what a reset in town writes (one ledger row, one hero_talent_log row, one intent row)
--   plus one hunt_setup_holds row, pruned by the next hold; all gated by hr_rpc_gate('hunt') as every Talents press is.
-- No client value reaches a number: the price is only compared (quote_changed), the Level is the server's (hr_level_of).
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md S-147).
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- In town: one indexed read of the hero's open session (hr_hunt_talents_hold), as 1130's refusal read it: no change. In a hunt: plus one
-- hold row (~2 KB, the setup and the build) a press, deleted by the next hold. No statement, read or write added to a settle. At 100x
-- (8,000 heroes) even ten resets a hero a day in a hunt is 80,000 hold rows a day at most standing at once only inside one horizon each.
--
-- ── REVERSIBILITY ────────────────────────────────────────────────────────────
-- Restate hr_talent_reset from §0's pre image (1130's splice of 1064). No table, column or grant to undo.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND PIN ─────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_talents_hold(uuid,integer)') is null or to_regprocedure('public.hr_talents_engine_of(uuid,integer)') is null then
    raise exception 'PRECONDITION: apply 1366-talents-in-hunt.sql first (hr_hunt_talents_hold, the hold a press in a hunt writes)'; end if;
  if not exists (select 1 from pg_attribute where attrelid = 'public.hr_level_costs'::regclass and attname = 'reset_free_until' and not attisdropped) then
    raise exception 'PRECONDITION: apply 1472-talent-reset-free-level-costs.generated.sql and 1473-talent-reset-free.sql first'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_talent_reset(integer,bigint,uuid)');
  if v_md5 is null or v_md5 not in ('d5c3f78f9b9792b607c5dbf57b5a48e3', 'b09e5c694c6f57474ec8045cea6b4d43') then
    raise exception 'PIN: hr_talent_reset is neither the image this file was written against (1130''s) nor its own (md5 %): another file moved it; re-derive', v_md5; end if;
end $mig$;

-- ── §1 THE RESET, ANY TIME ───────────────────────────────────────────────────
create or replace function public.hr_talent_reset(p_slot integer, p_price bigint, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_q jsonb; v_ver bigint; v_a jsonb; v_price bigint; v_free text; v_back int;
begin
  -- LEVEL-COSTS (1063-level-costs.sql): a reset is priced by the server's quote under the hero's lock and charged once.
  -- ROADS (1064-roads-sample.sql): refused while the Talents switch is off; it MOVES the points: the hero's nodes are cleared (every point
  -- back to spend), journalled in hero_talent_log with the points it returned. Saved builds stay (a plan is free).
  -- TALENT-RESET-IN-HUNT (1491-talent-reset-in-hunt.sql; Tyler 2026-12-21, "This is always available to be reset"): any time. In a hunt the
  -- engine plays the cleared build from the first window past the seeds shown, as a spend (1366's hold), so a foreseen death stays.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_price is null or p_price < 0 or p_price > 1000000000000000 then
    return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  if not coalesce((select live from public.hr_talent_rules where id), false) then
    return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'talents_closed')); end if;
  v_verb := case when p_price = 0 then 'talent_reset:free' else 'talent_reset:paid:' || p_price end;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_reset', p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  v_r := public.hr_settle_first_noted('talent_reset', v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection('talent_reset', p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  v_q := public.hr_talent_reset_quote(v_uid, p_slot);
  if v_q is null then return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'catalogue_missing')); end if;
  if not (v_q->>'available')::boolean then
    return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', v_q->>'why', 'talent_reset', v_q)); end if;
  v_price := (v_q->>'price')::bigint;
  v_free := v_q->>'free';
  if v_price <> p_price then
    return public.hr_note_rejection('talent_reset', p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'talent_reset', v_q)); end if;
  -- TALENT-RESET-IN-HUNT (1491-talent-reset-in-hunt.sql): in a hunt, the build as it stands is held to the seed horizon before the first write.
  perform public.hr_hunt_talents_hold(v_uid, p_slot);
  if v_price > 0 then
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object('gold', -v_price,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'talent_reset', 'n', (v_q->>'paid_today')::int + 1,
                                                                      'level', (v_q->>'level')::int))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      return public.hr_note_rejection('talent_reset', p_slot, v_a || jsonb_build_object('ok', false)); end if;
    if coalesce(v_a->>'replayed', 'false') = 'true' then return jsonb_build_object('ok', true, 'replayed', true); end if;
  else
    insert into public.player_ledger (user_id, slot, kind, intent, gold, meta)
      values (v_uid, p_slot, 'shop', v_verb, 0, jsonb_build_object('reason', 'talent_reset', 'free', v_free, 'level', (v_q->>'level')::int));
  end if;
  insert into public.player_talent_resets as r (user_id, slot, resets, last_at) values (v_uid, p_slot, 1, now())
    on conflict (user_id, slot) do update set resets = r.resets + 1, last_at = excluded.last_at;
  -- THE MOVE: every point back
  v_back := coalesce((select spent from public.hero_talents where user_id = v_uid and slot = p_slot), 0);
  delete from public.hero_talents where user_id = v_uid and slot = p_slot;
  insert into public.hero_talent_log (user_id, slot, verb, n, level, meta)
    values (v_uid, p_slot, 'reset', v_back, (v_q->>'level')::int, jsonb_build_object('price', v_price, 'free', v_free));
  v_r := jsonb_build_object('ok', true, 'gold', -v_price, 'free', v_free, 'talent_reset', public.hr_talent_reset_quote(v_uid, p_slot),
                            'talents', public.hr_talents_view(v_uid, p_slot));
  if v_price = 0 then
    insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
      values (v_uid, p_idem, p_slot, v_verb, v_r, now()) on conflict (user_id, intent_id) do nothing;
  end if;
  return v_r || jsonb_build_object('envelope', public.hr_state_of(v_uid, p_slot));
end $function$;

-- ── §2 THE GRANTS (as 1064 left them: the signed-in client's alone) ───────────
do $mig$
begin
  revoke all on function public.hr_talent_reset(integer, bigint, uuid) from public, anon;
  grant execute on function public.hr_talent_reset(integer, bigint, uuid) to authenticated;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, THE PROBE ROLLED BACK ─────────────
-- (a) GRANTS AND BODY: the signed-in client runs the verb and anon does not; grant hygiene STRICT is quiet; the body is its post pin, calls
--     the hold once and never the hunt_open refusal.
-- (b) A RESET IN A HUNT: a Level 25 hero hunting, its 24 points spent on the recommended route (Auto-pick off): the reset answers ok, free
--     'level', 24 points back at once (hero_talents gone, the section's spent 0), one talent_reset:free ledger row at 0 gold.
-- (c) THE FIGHT SHOWN STAYS: the engine reads the build the hunt was shown with up to a hold that ends past now() + 32 s; past it, the cleared
--     build (nodes {}, Auto-pick off).
-- (d) A RETRY of the same key answers the first decision and writes no second ledger row.
-- (e) A REFUSED PRESS (a price named under Level 40: quote_changed) holds nothing and moves nothing the engine reads.
-- (f) AUTO-PICK ON: a second hero, its route spent with Auto-pick on, reset in a hunt: past the horizon the engine reads nodes {} with the
--     rule still on, so the standing rule walks the recommended route from nothing at that boundary.
-- (g) PAID, IN A HUNT: at Level 40 with its first ever spent, the reset charges hr_talent_reset_price(40, 0) once and the purse moves by it.
do $chk$
declare
  c_a constant uuid := '000000c1-0000-4000-a000-000014910001';
  k   constant text := '000000c1-0000-4000-b000-00001491';
  v jsonb; v_hunt text; v_sid uuid; v_sid1 uuid; v_was jsonb; v_live jsonb; v_n int; v_p0 bigint; v_src text;
begin
  -- (a)
  if has_function_privilege('anon', 'public.hr_talent_reset(integer,bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_talent_reset(integer,bigint,uuid)', 'execute') then
    raise exception 'VERIFY(a): hr_talent_reset is not the signed-in client''s alone'; end if;
  perform public.hr_assert_grant_hygiene(true);
  select prosrc into v_src from pg_proc where oid = 'public.hr_talent_reset(integer,bigint,uuid)'::regprocedure;
  if md5(replace(v_src, chr(13), '')) <> 'b09e5c694c6f57474ec8045cea6b4d43' then
    raise exception 'VERIFY(a): hr_talent_reset is off its post pin (md5 %)', md5(replace(v_src, chr(13), '')); end if;
  if position('hr_hunt_open_refusal' in v_src) > 0
     or (length(v_src) - length(replace(v_src, 'public.hr_hunt_talents_hold(v_uid, p_slot)', ''))) / length('public.hr_hunt_talents_hold(v_uid, p_slot)') <> 1 then
    raise exception 'VERIFY(a): the reset still refuses an open hunt, or does not hold exactly once'; end if;

  update public.hr_hunt_config set enabled = true where id;
  update public.hr_talent_rules set live = true where id;
  update public.hr_flags set enabled = false where key = 'beta_premium';
  if (select reset_free_until from public.hr_level_costs where id) is distinct from 40 then
    raise exception 'VERIFY-harness: this probe is written for the free line at Level 40, hr_level_costs reads %', (select reset_free_until from public.hr_level_costs where id); end if;
  insert into auth.users (id) values (c_a) on conflict (id) do nothing;
  insert into public.hr_access_allowlist (user_id, note) values (c_a, '1491 §4 probe') on conflict (user_id) do nothing;
  perform set_config('request.jwt.claim.sub', c_a::text, true);
  v := public.hr_create_character(0);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character(0) refused: %', v - 'envelope'; end if;
  v := public.hr_create_character(1);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: hr_create_character(1) refused: %', v - 'envelope'; end if;
  update public.player_state set premium_until = null where user_id = c_a;
  select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
   where not exists (select 1 from public.hr_training_grounds t where t.hunt_id = g.hunt_id) order by coalesce(h.band_min, 100000), g.hunt_id limit 1;
  v := public.hr_hunt_enter(0, v_hunt, '[]'::jsonb, 0, null, (k || '0001')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: enter (hero 0) refused: %', v - 'envelope'; end if;
  v_sid := (v->'session'->>'id')::uuid;
  v := public.hr_hunt_enter(1, v_hunt, '[]'::jsonb, 0, null, (k || '0002')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: enter (hero 1) refused: %', v - 'envelope'; end if;
  v_sid1 := (v->'session'->>'id')::uuid;
  -- levelled after the Enter (a hero past the first ground's band would be refused it); the route spent with Auto-pick, then off for hero 0
  update public.player_state set level_xp = public.hr_char_xp_for_level(25) where user_id = c_a;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_auto_set(0, 'party', (k || '0003')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (v->'talents'->>'spent')::int <> 24 then raise exception 'VERIFY-harness: Auto-pick on (hero 0) answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_auto_set(0, null, (k || '0004')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: Auto-pick off (hero 0) answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_auto_set(1, 'party', (k || '0005')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (v->'talents'->>'spent')::int <> 24 then raise exception 'VERIFY-harness: Auto-pick on (hero 1) answered %', v - 'envelope'; end if;
  -- the hunts settled past those presses' holds: the engine reads the spent route
  update public.hunt_sessions set settled_to = (select max(until) + interval '1 second' from public.hunt_setup_holds where session_id = v_sid) where id = v_sid;
  update public.hunt_sessions set settled_to = (select max(until) + interval '1 second' from public.hunt_setup_holds where session_id = v_sid1) where id = v_sid1;
  v_was := public.hr_talents_engine_of(c_a, 0);
  if v_was is distinct from public.hr_talents_live_of(c_a, 0) or public.hr_talent_spent(v_was->'nodes') <> 24 or v_was->>'auto' is not null then
    raise exception 'VERIFY-harness: before the reset the engine reads %', v_was; end if;

  -- (e) a refused press first: a price named under Level 40
  delete from public.hunt_setup_holds where session_id = v_sid;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_reset(0, 5, (k || '0006')::uuid);
  if v->>'error' is distinct from 'quote_changed' or exists (select 1 from public.hunt_setup_holds where session_id = v_sid)
     or public.hr_talents_engine_of(c_a, 0) is distinct from v_was or public.hr_talents_live_of(c_a, 0) is distinct from v_was then
    raise exception 'VERIFY(e): a refused reset in a hunt answered % and left holds %', v - 'envelope', (select count(*) from public.hunt_setup_holds where session_id = v_sid); end if;

  -- (b)
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_reset(0, 0, (k || '0007')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'level' or (v->>'gold')::bigint <> 0
     or (v->'talents'->>'spent')::int <> 0 or exists (select 1 from public.hero_talents where user_id = c_a and slot = 0)
     or (select count(*) from public.player_ledger where user_id = c_a and slot = 0 and kind = 'shop' and intent = 'talent_reset:free' and gold = 0) <> 1 then
    raise exception 'VERIFY(b): a reset in a hunt answered %', v - 'envelope'; end if;
  -- (c)
  if public.hr_talents_engine_of(c_a, 0) is distinct from v_was then
    raise exception 'VERIFY(c): a reset in a hunt moved the fight already shown: %', public.hr_talents_engine_of(c_a, 0); end if;
  if not exists (select 1 from public.hunt_setup_holds where session_id = v_sid and until >= now() + interval '32 seconds') then
    raise exception 'VERIFY(c): the hold ends inside the horizon'; end if;
  update public.hunt_sessions set settled_to = (select max(until) + interval '1 second' from public.hunt_setup_holds where session_id = v_sid) where id = v_sid;
  v_live := public.hr_talents_engine_of(c_a, 0);
  if v_live is distinct from public.hr_talents_live_of(c_a, 0) or v_live->'nodes' is distinct from '{}'::jsonb or v_live->>'auto' is not null then
    raise exception 'VERIFY(c): past the horizon the engine reads %', v_live; end if;
  -- (d)
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_reset(0, 0, (k || '0007')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (select count(*) from public.player_ledger where user_id = c_a and slot = 0 and intent = 'talent_reset:free') <> 1
     or (select resets from public.player_talent_resets where user_id = c_a and slot = 0) <> 1 then
    raise exception 'VERIFY(d): a retry of the reset''s key answered % and wrote again', v - 'envelope'; end if;

  -- (f) Auto-pick left on (a press that never turned it off): the hold keeps the build shown, then the rule walks from nothing
  v_was := public.hr_talents_engine_of(c_a, 1);
  if public.hr_talent_spent(v_was->'nodes') <> 24 or v_was->>'auto' is distinct from 'party' then raise exception 'VERIFY-harness: hero 1 reads %', v_was; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_reset(1, 0, (k || '0008')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or v->>'free' is distinct from 'level' then raise exception 'VERIFY(f): a reset with Auto-pick on answered %', v - 'envelope'; end if;
  if public.hr_talents_engine_of(c_a, 1) is distinct from v_was then
    raise exception 'VERIFY(f): a reset with Auto-pick on moved the fight already shown: %', public.hr_talents_engine_of(c_a, 1); end if;
  update public.hunt_sessions set settled_to = (select max(until) + interval '1 second' from public.hunt_setup_holds where session_id = v_sid1) where id = v_sid1;
  v_live := public.hr_talents_engine_of(c_a, 1);
  if v_live->'nodes' is distinct from '{}'::jsonb or v_live->>'auto' is distinct from 'party' then
    raise exception 'VERIFY(f): past the horizon the engine reads % (want no nodes and the rule on)', v_live; end if;

  -- (g) paid, in a hunt: Level 40, its first ever already spent (b)
  update public.player_state set level_xp = public.hr_char_xp_for_level(40) where user_id = c_a and slot = 0;
  v_p0 := public.hr_talent_reset_price(40, 0);
  insert into public.account_wallet as w (user_id, gold) values (c_a, v_p0 + 7)
    on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now();
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_spend(0, 'mend.r1', null, (k || '0009')::uuid);
  if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY-harness: a point spent at Level 40 answered %', v - 'envelope'; end if;
  delete from public.hr_rate_counters where user_id = c_a;
  v := public.hr_talent_reset(0, v_p0, (k || '000a')::uuid);
  if coalesce(v->>'ok', '') <> 'true' or (select gold from public.account_wallet where user_id = c_a) <> 7
     or (select count(*) from public.player_ledger where user_id = c_a and slot = 0 and kind = 'shop' and intent = 'talent_reset:paid:' || v_p0 and gold = -v_p0) <> 1
     or exists (select 1 from public.hero_talents where user_id = c_a and slot = 0) then
    raise exception 'VERIFY(g): a paid reset in a hunt answered % and left purse %', v - 'envelope', (select gold from public.account_wallet where user_id = c_a); end if;

  raise exception 'TALENT-RESET-IN-HUNT-PROBE-ROLLBACK';
exception when raise_exception then
  if sqlerrm <> 'TALENT-RESET-IN-HUNT-PROBE-ROLLBACK' then raise; end if;
end $chk$;
