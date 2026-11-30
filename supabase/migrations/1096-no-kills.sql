-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1096-no-kills.sql — A HUNT THAT LANDS BLOWS BUT NEVER KILLS ENDS ITSELF: THE SETTLE PROVES `no_kills`
--   (lane/no-kills, systems-engineer, 2026-11-29; the game designer's B-08 ruling, .claude/coordination/CONFLICTS.md 2026-11-29:
--   "a hero on Careful far under a ground's floor swings, falls back before every kill, and spends supplies and gold for nothing").
--
-- STATUS: supabase/migration-notes/1096-no-kills.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, so after
--   1069-gear-phase-b-hunt-sessions-catalogue.generated.sql (END_ORDER's no_kills in hr_hunt_end_reasons and the end_reason CHECK, its span
--   in hr_hunt_limits.no_kill_min, the world's killAt in hr_hunt_world_shape; §0 refuses without them) and 1094-bag-full-ends-hunt.sql (the
--   settle body's last splice, whose post image §0 pins). Renumbered 1094 -> 1096 past the set's 1094 and 1095 (both lanes wrote
--   hr_hunt_settle_session, so this one re-derived its body: CLAUDE.md §4). Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §4 self-check.
--
-- ── THE NUMBER IS DATA (never a literal in a body here) ─────────────────────
-- src/data/hunt-sessions.js NO_KILL_END_MIN -> hr_hunt_limits.no_kill_min (tools/gen-hunt-sessions.mjs, the one writer of that table:
--   it rewrites it whole, so the row lives in the catalogue, never in a file like this one).
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- The ENGINE decides the end (src/core/action-rules.js `no_kills`: the world's last monster death, `killAt`, stored with the world by
--   src/core/hunt/pull-cycle.js fallen, floored at the hero's own hunt start; one path, viewed or with the browser closed, the same
--   boundary however the windows are cut). One kill by anyone in the party keeps every member in. No end on a training ground.
-- hr_hunt_settle_session(p_user, p_slot, p_session, p_delta) -> jsonb   RESTATED WHOLE (§1, marker NO-KILLS) with one arm added to its end
--   proof, beside no_fight's and in its shape: a `no_kills` end is proven when the session has hunted at least no_kill_min minutes and this window
--   journals no kill. A settle window is at most HUNT_SETTLE_SPAN_MS (2 min, hunt-settle.js), far under the span, so an honest end's
--   window never holds a kill. Like `rule` and `no_fight`, the end can only stop value, never mint it. Every other line verbatim.
--   The chain since 1025's restatement was two splices deep (1062, 1094-bag-full), so the body is restated, not spliced a third time
--   (tests/patch-chain-guard.mjs PATCH-1): the chain starts again at depth 0 here.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The proof reads the session and its ledger inside the settle's own lock (hr_hunt_lock), as no_fight's does. A second apply finds the
--   post image (§0), restates the same text, and §4 rolls back its probes: byte-identical (tests/schema-drift.mjs). 1025 and 1062, which
--   pin this body too, accept this file's image on a retry (1025 restates its own and the chain's retries rebuild this one).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No client verb, grant, column or write path. One end reason more, proven from server rows (the session's own hunt_from, its window's
--   ledger). A forged `no_kills` end from a compromised engine ends that hero's own hunt early, after the span, with nothing killed in its
--   window; it pays what the window journalled and resumes the hero's last town activity, which the player could start by leaving.
--
-- ── COST (rows and bytes at 100x players) ────────────────────────────────────
-- No table, no row, no journal row. A settle that proposes `no_kills` (once a hunt, at its end) reads one limit and probes its own window's
--   ledger rows by session (the index no_fight's arm reads). Every other settle runs no new statement.
--
-- EDGE: src/data/hunt-sessions.js and src/core/{action-rules,combat-sim}.js and src/core/hunt/pull-cycle.js ride the hr-accrue bundle, so
--   pack-edge --hash moves. Edge first: the release's one deploy goes after 1054 (tools/release-plan.mjs), so this file applies after it.
--   1069's world shape (killAt) holds every settle world_shape_pending until 1069 applies; from then until this file applies, an engine end
--   no_kills is refused end_not_proven, and a hunt that already sat the span with no kill ends `server` at its sixth refusal (its last
--   window, which killed nothing, unpaid). The apply runs the files back to back, so that gap is minutes.
-- CLIENT: the end card's label (src/data/text/summary.js end_no_kills, src/hunt-view/summary-model.js END_WORDS), a friend's end in a party
--   (src/data/party-words.js). Until it ships an old client's card reads the plain "Hunt ended".
-- GUARDS: tests/hunt-core/no-kills.mjs (the engine, browser closed: two Careful Level 1 tanks far under Krell's Hold, the party that kills,
--   the late joiner, a restarted world, the yard, every open ground's kill gaps at its floor in each stance), tests/hunt-live.mjs LV-NOKILLS
--   (viewed and closed), tests/hunt-sessions-settle.mjs NO-KILLS (this proof's two refusals on the replayed chain; a mutant on each clause)
--   and VALUE (a no_kills end two minutes in). The dial's evidence: tools/balance-program/redesign/kill-gaps.mjs.
-- REVERSIBLE: restate hr_hunt_settle_session without the NO-KILLS arm (§0's pre image is 1094-bag-full-ends-hunt.sql's post); the end reason, its row and the world
--   field are the catalogue's.
-- WIPE: nothing new to wipe.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- The body is the image this file restates from (the replayed chain's after 1094-bag-full-ends-hunt.sql) or this file's own (a second apply): md5 of
-- prosrc with carriage returns removed.
do $mig$
declare v_md5 text;
begin
  if not exists (select 1 from public.hr_hunt_end_reasons where reason = 'no_kills' and resumes)
     or public.hr_hunt_limit('no_kill_min') is null
     or not coalesce((select (fields->'world') ? 'killAt' from public.hr_hunt_world_shape where id), false) then
    raise exception 'PRECONDITION: apply 1069-gear-phase-b-hunt-sessions-catalogue.generated.sql as lane/no-kills regenerated it first (END_ORDER''s no_kills, hr_hunt_limits.no_kill_min, the world''s killAt)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)');
  if v_md5 is null then raise exception 'PIN: hr_hunt_settle_session is missing'; end if;
  if v_md5 is distinct from 'a71d426808657646666b9fa14b682697' and v_md5 is distinct from 'a34cc44d622b2fd59bc56893d84df36d' then
    raise exception 'PIN: hr_hunt_settle_session is neither the image this file restates from (a71d4268) nor its own (a34cc44d): md5 % - another file moved it; re-derive', v_md5;
  end if;
end $mig$;

-- ── §1 hr_hunt_settle_session, RESTATED WHOLE (tests/patch-chain-guard.mjs PATCH-1) ──────────────────────────────────────
-- Its chain since 1025's restatement is two anchored patches deep (1062-store-step.sql, 1094-bag-full-ends-hunt.sql), so this file writes
-- the whole body instead of a third: the body the chain holds before this file (§0's pre pin, md5 a71d4268…), with exactly one arm added
-- (`no_kills`, beside no_fight's, before the CALL-OUT arm), extracted from the replayed chain and spliced by script, never retyped. §0's
-- own pin is its md5: a second apply restates the same text.
CREATE OR REPLACE FUNCTION public.hr_hunt_settle_session(p_user uuid, p_slot integer, p_session uuid, p_delta jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_skew       constant interval := interval '60 seconds';
  c_max_window constant bigint   := 24 * 3600000;   -- the outage fuse, never a gameplay cap
  c_min_swing_ms constant bigint := 500;            -- fuse on the swing count, not a balance figure
  c_keys constant text[] := array['swing_from', 'swing_to', 'to', 'next_swing_at', 'uses', 'paid_ms', 'raw_xp', 'hints', 'ended'];
  v_s      public.hunt_sessions%rowtype;
  v_to     timestamptz; v_next timestamptz;
  v_win    bigint;
  v_from_i bigint; v_to_i bigint;
  v_k text; v_v jsonb; v_kind text; v_left bigint; v_n bigint;
  v_deaths int; v_lx bigint;
  v_end text; v_end_at timestamptz;
  v_hwm bigint; v_new_hwm bigint;
  v_coins bigint; v_kills bigint;
  v_xp jsonb; v_loot jsonb; v_sup jsonb;
  v_ev int := 0; v_r record; v_hint jsonb; v_at timestamptz; v_i int;
  v_next_id uuid;
  v_held text;  -- CALL-SERIES (2027-04-24-boss-call-series.sql): a won fight's end, held for hr_boss_call_step
  v_raw jsonb;
  v_used   jsonb := '{}'::jsonb;
  v_used_n bigint := 0;
  v_supply jsonb;
  v_store  boolean;
  -- THE FOLD'S TIME BOUND: every row this folds was stamped in the transaction
  -- of a settle, and a window is at most c_max_window.
  v_fold_from timestamptz := now() - interval '25 hours';
begin
  -- ── VALIDATE (no writes) ───────────────────────────────────────────────
  if p_user is null or p_slot is null or p_session is null or p_delta is null or jsonb_typeof(p_delta) <> 'object' then
    perform public.hr_reject('bad_arguments'); end if;
  if exists (select 1 from jsonb_object_keys(p_delta) k where k <> all (c_keys)) then
    perform public.hr_reject('unknown_delta_key'); end if;
  v_s := public.hr_hunt_lock(p_user, p_slot);
  if v_s.id is null or v_s.id <> p_session then perform public.hr_reject('no_hunt'); end if;

  if jsonb_typeof(p_delta->'swing_from') is distinct from 'number' or jsonb_typeof(p_delta->'swing_to') is distinct from 'number'
     or (p_delta->>'swing_from') !~ '^[0-9]{1,15}$' or (p_delta->>'swing_to') !~ '^[0-9]{1,15}$' then
    perform public.hr_reject('bad_swing'); end if;
  v_from_i := (p_delta->>'swing_from')::bigint; v_to_i := (p_delta->>'swing_to')::bigint;
  if v_from_i <> v_s.swing_index then
    perform public.hr_reject('session_moved', jsonb_build_object('swing_index', v_s.swing_index)); end if;
  begin
    v_to := (p_delta->>'to')::timestamptz;
    v_next := (p_delta->>'next_swing_at')::timestamptz;
  exception when others then
    perform public.hr_reject('bad_window');
  end;
  if v_to is null or v_next is null or v_to <= v_s.settled_to then
    perform public.hr_reject('bad_window', jsonb_build_object('settled_to', v_s.settled_to)); end if;
  if v_to > now() + c_skew then perform public.hr_reject('window_in_future'); end if;
  v_win := floor(extract(epoch from (v_to - v_s.settled_to)) * 1000)::bigint;
  if v_win > c_max_window then perform public.hr_reject('window_too_long'); end if;
  if v_next < v_to or v_next > v_to + c_skew then perform public.hr_reject('bad_next_swing'); end if;
  if v_to_i < v_from_i or v_to_i - v_from_i > v_win / c_min_swing_ms + 1 then
    perform public.hr_reject('bad_swing'); end if;

  -- OWN USES: packed bag lines only, of a kind a hunt spends, never more than is left.
  if p_delta ? 'uses' then
    if jsonb_typeof(p_delta->'uses') <> 'object' or (select count(*) from jsonb_object_keys(p_delta->'uses')) > 10 then
      perform public.hr_reject('bad_uses'); end if;
    for v_k, v_v in select key, value from jsonb_each(p_delta->'uses') loop
      if jsonb_typeof(v_v) <> 'number' or (v_v #>> '{}') !~ '^[0-9]{1,9}$' then
        perform public.hr_reject('bad_uses', jsonb_build_object('item', left(v_k, 64))); end if;
      v_n := (v_v #>> '{}')::bigint;
      select b.qty_left, p.kind into v_left, v_kind
        from public.hunt_bag b left join public.hr_hunt_supplies p on p.item_id = b.item_id
       where b.session_id = p_session and b.item_id = v_k;
      if v_left is null then perform public.hr_reject('not_in_bag', jsonb_build_object('item', left(v_k, 64))); end if;
      if v_n > v_left then perform public.hr_reject('bag_short', jsonb_build_object('item', v_k, 'left', v_left)); end if;
      -- OWN-DRINKS (2026-12-16-own-drinks-settle.sql): a drink (`mana`) is spent from the bag exactly as food is,
      -- the kinds the member applier's lane caps count; a feast (`buff`) never is.
      if v_n > 0 and v_kind is distinct from 'heal' and v_kind is distinct from 'mana' and v_kind is distinct from 'ammo' then
        perform public.hr_reject('kind_not_used', jsonb_build_object('item', v_k, 'kind', v_kind)); end if;
      v_left := null; v_kind := null;
    end loop;
  end if;

  -- THE DEATH: the death rows hr_apply stamped with this session since the last fold (at most one).
  select t.ledger_hwm into v_hwm from public.hunt_session_tally t where t.session_id = p_session;
  v_hwm := coalesce(v_hwm, 0);
  select count(*) into v_deaths from public.player_ledger l
   where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from and l.kind = 'combat' and l.intent = 'death';
  if v_deaths > 1 then perform public.hr_reject('bad_counts', jsonb_build_object('deaths', v_deaths)); end if;
  if (p_delta ? 'paid_ms' and (jsonb_typeof(p_delta->'paid_ms') <> 'number' or (p_delta->>'paid_ms')::numeric < 0
                                  or (p_delta->>'paid_ms')::numeric > v_win)) then
    perform public.hr_reject('bad_counts'); end if;
  v_raw := coalesce(p_delta->'raw_xp', '{}'::jsonb);
  if jsonb_typeof(v_raw) <> 'object' or (select count(*) from jsonb_object_keys(v_raw)) > 24
     or exists (select 1 from jsonb_each(v_raw) x where x.key !~ '^[a-zA-Z0-9_]{1,64}$' or jsonb_typeof(x.value) <> 'number'
                   or (x.value #>> '{}')::numeric < 0 or (x.value #>> '{}')::numeric > 1e12) then
    perform public.hr_reject('bad_counts'); end if;

  -- THE END, re-proved from server state as it will stand after the uses.
  -- LEVER-HORIZON (1005-lever-horizon.sql): the WINDOW'S setup (hr_hunt_setup_of), the one the engine played: its supply keys
  -- here, its bar (runes_out) and its stop rules (rule) in the end proof below.
  v_supply := public.hr_hunt_setup_of(v_s);
  v_store := v_supply->>'supply_source' = 'store' or v_supply->>'on_empty' = 'switch';
  if p_delta ? 'ended' and jsonb_typeof(p_delta->'ended') = 'object' then
    v_end := p_delta->'ended'->>'reason';
    begin v_end_at := (p_delta->'ended'->>'at')::timestamptz;
    exception when others then perform public.hr_reject('bad_end'); end;
    if v_end is null or not exists (select 1 from public.hr_hunt_end_reasons where reason = v_end)
       or v_end_at is null or v_end_at < v_s.settled_to or v_end_at > v_to then
      perform public.hr_reject('bad_end'); end if;
    if not coalesce(case v_end
      -- DIED (Tyler 2026-10-19): this settle journalled the hero's death.
      when 'died' then v_deaths >= 1
      -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): another member's end (its death:
      -- party_member_died; any other: party_member_left) sends THIS hero home only through its own box
      -- (player_state.party_leave_together, written only by its own hr_party_leave_together_set) and only in an
      -- instance that holds another member: the end can only stop value, never mint it.
      when 'party_member_died' then public.hr_party_leave_together_of(p_user, p_slot, v_s.instance_id)
                                    and exists (select 1 from public.hunt_sessions o
                                                 where o.instance_id = v_s.instance_id and o.id <> v_s.id)
      when 'party_member_left' then public.hr_party_leave_together_of(p_user, p_slot, v_s.instance_id)
                                    and exists (select 1 from public.hunt_sessions o
                                                 where o.instance_id = v_s.instance_id and o.id <> v_s.id)
      -- heals_out / ammo_out: every essential line of the kind empty after the
      -- uses, and the store closed to it (the hero's explicit `end`) or holding
      -- no row it could buy instead.
      when 'heals_out' then not exists (select 1 from public.hunt_bag b join public.hr_hunt_supplies p on p.item_id = b.item_id
                                         where b.session_id = p_session and p.kind = 'heal' and b.essential
                                           and b.qty_left - coalesce((p_delta->'uses'->>b.item_id)::bigint, 0) > 0)
                        and exists (select 1 from public.hunt_bag b join public.hr_hunt_supplies p on p.item_id = b.item_id
                                     where b.session_id = p_session and p.kind = 'heal' and b.essential)
                        -- STORE-BY-SLOT (2026-11-04): any store food a slot may name (the player picks it).
                        and not (v_store and exists (select 1 from public.hr_hunt_basic_supplies q where q.kind = 'heal'))
      when 'ammo_out' then not exists (select 1 from public.hunt_bag b join public.hr_hunt_supplies p on p.item_id = b.item_id
                                        where b.session_id = p_session and p.kind = 'ammo' and b.essential
                                          and b.qty_left - coalesce((p_delta->'uses'->>b.item_id)::bigint, 0) > 0)
                       and exists (select 1 from public.hunt_bag b join public.hr_hunt_supplies p on p.item_id = b.item_id
                                    where b.session_id = p_session and p.kind = 'ammo' and b.essential)
                       and not (v_store and exists (select 1 from public.hunt_bag b join public.hr_hunt_basic_supplies q
                                                     on q.kind = 'ammo' and q.partner = b.item_id
                                                    where b.session_id = p_session and b.essential))
      -- GOLD_OUT: the store was open to the hero, and the gold left over its floor
      -- (after this window's coins and cover, written before this call, and its own
      -- store bill, hr.purse_pending, which hr_hunt_apply_instance pays after every
      -- member) is below the dearest store row it could need. ACCOUNT GOLD
      -- (2026-12-15-account-gold.sql): the purse is the ACCOUNT's. A hero sharing this
      -- instance with another hero of its own account spent the one purse in time order
      -- with it, which no per-member read can re-prove: then, like party_member_died,
      -- the end is provable only as "the store was open" — it can only stop value.
      when 'gold_out' then v_store
                       and (exists (select 1 from public.hunt_sessions o
                                     where o.instance_id = v_s.instance_id and o.id <> v_s.id
                                       and o.user_id = p_user and o.hunt_from < v_to
                                       and (o.ended_at is null or o.ended_at > v_s.settled_to))
                            or public.hr_purse_of(p_user)
                           - coalesce(nullif(current_setting('hr.purse_pending', true), '')::bigint, 0)
                           - (v_supply->>'gold_floor')::bigint
                         -- STORE-STEP (1062-store-step.sql): the dearest row at the hero's store step (taken once; after this window's
                         -- credits the Level can only have risen, so this is never dearer to prove than the engine's own reading)
                         < coalesce((select max(public.hr_store_price(q.basic_id, (select public.hr_store_step(v_s.instance_id, p_user, p_slot))))
                                       from public.hr_hunt_basic_supplies q
                                      where q.kind in ('heal', 'mana')
                                         or (q.kind = 'ammo' and (q.partner in (select b.item_id from public.hunt_bag b where b.session_id = p_session)
                                                                  or q.partner = (select pe.item_id from public.player_equipment pe
                                                                                   where pe.user_id = p_user and pe.slot = p_slot
                                                                                     and pe.equip_slot = 'ammo')))), 0))
      -- STAMINA: hr_hunt_apply_member wrote this window's end value at `to` before this call.
      when 'stamina' then coalesce((select ps.stamina_ms from public.player_state ps
                                     where ps.user_id = p_user and ps.slot = p_slot), 1) <= 0
      when 'hours' then v_s.hours_limit is not null and v_end_at >= v_s.hunt_from + make_interval(hours => v_s.hours_limit)
      when 'left' then v_s.leave_at is not null and v_end_at >= v_s.leave_at
      when 'changed' then v_s.change_at is not null and v_end_at >= v_s.change_at
      when 'server' then not coalesce((select enabled from public.hr_hunt_config where id), false)
      -- NO-FIGHT (2027-02-11-no-fight-settle.sql): nobody in the instance landed a blow for the limit's minutes
      -- (the engine's reading of its world). Provable as: hunting that long, and no kill in this window. It can only stop value.
      when 'no_fight' then v_end_at >= v_s.hunt_from + make_interval(mins => public.hr_hunt_limit('no_fight_min'))
                           and not exists (select 1 from public.player_ledger l
                                            where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from
                                              and jsonb_typeof(l.meta->'kills') = 'number' and (l.meta->>'kills')::numeric > 0)
      -- NO-KILLS (1096-no-kills.sql): no monster in the instance died for the limit's minutes (the engine's reading of its
      -- world, floored at the hero's own hunt start). Provable as no_fight's is: hunting that long, and no kill in this window (a window is
      -- at most the settle's 2 min span, far under the limit). It can only stop value.
      when 'no_kills' then v_end_at >= v_s.hunt_from + make_interval(mins => public.hr_hunt_limit('no_kill_min'))
                           and not exists (select 1 from public.player_ledger l
                                            where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from
                                              and jsonb_typeof(l.meta->'kills') = 'number' and (l.meta->'kills')::numeric > 0)
      -- CALL-OUT (2027-03-12-boss-call.sql): the room's ends, on a room only. The kill journals nothing to read (a called kill counts no kills), so, like `rule`, it can only stop value.
      when 'boss_felled' then exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id)
                              -- BOSS-HALL (2027-04-20-boss-hall.sql): a keyed hall ends the same way.
                              or exists (select 1 from public.hr_boss_halls h where h.hunt_id = v_s.hunt_id)
      when 'boss_time' then exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id
                                      and v_end_at >= coalesce(v_s.fight_from, v_s.hunt_from) + make_interval(secs => c.limit_ms / 1000.0) - c_skew) -- CALL-SERIES: from the FIGHT's start
                            or exists (select 1 from public.hr_boss_halls h where h.hunt_id = v_s.hunt_id
                                      and v_end_at >= v_s.hunt_from + make_interval(secs => h.limit_ms / 1000.0) - c_skew)
      -- TOWER-CLIMB (2027-04-24-tower-climb.sql): the Burning Tower's floor ran out of time (src/core/hunt/tower.js). The room's instant is the
      -- engine's world, so it is provable as: a climb, at least one floor's time into it. Like `rule`, it can only stop value.
      when 'floor_time' then exists (select 1 from public.hr_tower_rules r where r.hunt_id = v_s.hunt_id
                                       and v_end_at >= v_s.hunt_from + make_interval(secs => r.floor_limit_ms / 1000.0) - c_skew)
      -- RUNE-SUPPLY (2027-03-24-rune-supply.sql, Tyler 2026-11-08): a spell's slot set to "Leave the hunt" came to cast with none of
      -- the runes it ticks left (src/core/hunt/abilities.js runeFor). Provable as: the session's bar holds that spell (`ended.ability`,
      -- the engine's) switched on and leaving on empty, and no rune it ticks is left in the hunt bag after this window's uses. It can
      -- only stop value, never mint it.
      when 'runes_out' then exists (select 1 from jsonb_array_elements(case when jsonb_typeof(v_supply->'bar') = 'array' then v_supply->'bar' else '[]'::jsonb end) e
                                     cross join lateral (select public.hr_hunt_rune_supply(e->'action') as rs) x
                                    where jsonb_typeof(e) = 'object' and e->'action'->>'id' = p_delta->'ended'->>'ability'
                                      and e->'enabled' is distinct from 'false'::jsonb and x.rs->>'onEmpty' = 'leave'
                                      and not exists (select 1 from public.hunt_bag b
                                                       where b.session_id = p_session and x.rs->'own' @> jsonb_build_array(b.item_id)
                                                         and b.qty_left - coalesce((p_delta->'uses'->>b.item_id)::bigint, 0) > 0))
      -- OUTGROWN (2027-05-28-cellar-outgrown.sql): the hero's Level stands at its ground's ends_at_level or over (the engine reads it off
      -- the hero's Level XP at every boundary). hr_hunt_apply_member applied this window's Level XP before this call, so it is the Level the
      -- end was read at. It can only stop value, never mint it.
      when 'outgrown' then exists (select 1 from public.hr_hunt_grounds g
                                    where g.hunt_id = v_s.hunt_id and g.ends_at_level is not null
                                      and public.hr_level_of(p_user, p_slot) >= g.ends_at_level)
      -- BAG-FULL-ENDS-HUNT (1094-bag-full-ends-hunt.sql; audit pass 2 B-05): a drop took the bag's last space or found none
      -- (src/core/member.js THE BAG'S ROOM). Counted as the engine counts it: the bag's kinds after this window's loot and its sale to
      -- cover a store charge (hr_hunt_apply_member wrote both before this call), every hunt-bag line holding units before this window's
      -- uses (they come home with it), and every kind this hunt sold to cover (hunt_session_tally.covered: a stack sold out after the
      -- drop that filled the bag freed a space the engine had counted). A lit Inner Flame (hunt_flame) burns Remains off the delta the
      -- engine counted, so there it is provable only as "the fire was lit". It can only stop value, never mint it.
      when 'bag_full' then exists (select 1 from public.hunt_flame f where f.session_id = p_session)
                           or (select count(*) from (
                                 select i.item_id from public.player_inventory i where i.user_id = p_user and i.slot = p_slot
                                 union
                                 select b.item_id from public.hunt_bag b where b.session_id = p_session and b.qty_left > 0
                                 union
                                 select c.key from public.hunt_session_tally t
                                  cross join lateral jsonb_each(case when jsonb_typeof(t.covered) = 'object' then t.covered else '{}'::jsonb end) c
                                  where t.session_id = p_session) k)
                              >= (select ps.bank_cap from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot)
      -- RULE (lane action-engine): one of the hero's own stop rules held (src/core/hunt/conditions.js);
      -- provable only as "the preset carries a stop rule": the end can only stop value, never mint it.
      when 'rule' then case when jsonb_typeof(v_supply->'options'->'stop_rules') = 'array'
                            then jsonb_array_length(v_supply->'options'->'stop_rules') > 0 else false end
      else false end, false) then
      perform public.hr_reject('end_not_proven', jsonb_build_object('reason', v_end));
    end if;
  elsif p_delta ? 'ended' and jsonb_typeof(p_delta->'ended') <> 'null' then
    perform public.hr_reject('bad_end');
  else
    -- AN END THE ENGINE OWED: a death journalled, a leave/change/hours
    -- instant more than one skew behind the window end.
    if v_deaths >= 1
       or (v_s.leave_at is not null and v_to > v_s.leave_at + c_skew)
       or (v_s.change_at is not null and v_to > v_s.change_at + c_skew)
       or (v_s.hours_limit is not null and v_to > v_s.hunt_from + make_interval(hours => v_s.hours_limit) + c_skew)
       -- CALL-OUT: the limit is owed too: no window runs a called room past it.
       or exists (select 1 from public.hr_boss_halls h where h.hunt_id = v_s.hunt_id and v_to > v_s.hunt_from + make_interval(secs => h.limit_ms / 1000.0) + c_skew)
       or exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id and v_to > coalesce(v_s.fight_from, v_s.hunt_from) + make_interval(secs => c.limit_ms / 1000.0) + c_skew) then
      perform public.hr_reject('end_missing'); end if;
  end if;
  v_hint := coalesce(p_delta->'hints', '{}'::jsonb);
  if jsonb_typeof(v_hint) <> 'object' then perform public.hr_reject('bad_hints'); end if;

  -- ── APPLY ──────────────────────────────────────────────────────────────
  -- (1) OWN USES: the bag, and ONE `supply_own` row per settle carrying every
  --     unit used in meta.items (qty = the units destroyed, negative, gold 0).
  if p_delta ? 'uses' then
    for v_k, v_v in select key, value from jsonb_each(p_delta->'uses') order by key loop
      v_n := (v_v #>> '{}')::bigint;
      continue when v_n = 0;
      update public.hunt_bag set qty_left = qty_left - v_n where session_id = p_session and item_id = v_k
        returning qty_left into v_left;
      v_used := v_used || jsonb_build_object(v_k, v_n);
      v_used_n := v_used_n + v_n;
      if v_left = 0 then
        v_at := least(greatest(coalesce(public.hr_hunt_hint_at(v_hint->'slot_dry'->v_k), v_to), v_s.settled_to), v_to);
        insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
          values (p_session, p_user, p_slot, 'slot_dry', v_at, jsonb_build_object('item', v_k));
        v_ev := v_ev + 1;
      end if;
    end loop;
    if v_used_n > 0 then
      insert into public.player_ledger (user_id, slot, kind, intent, gold, qty, meta, session_id)
        values (p_user, p_slot, 'hunt', 'supply_own', 0, -v_used_n,
                jsonb_build_object('side', 'bag', 'source', 'own', 'items', v_used), p_session);
    end if;
  end if;

  -- (2) THE FOLD: every row stamped with this session since the high-water mark.
  select coalesce(sum(case when l.kind <> 'hunt' then coalesce(l.gold, 0) else 0 end), 0),
         coalesce(sum(case when jsonb_typeof(l.meta->'kills') = 'number' then greatest(0, (l.meta->>'kills')::numeric) else 0 end), 0)::bigint,
         max(l.id)
    into v_coins, v_kills, v_new_hwm
    from public.player_ledger l where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from;
  -- THE LEVEL XP the fold credited (hr_apply's ledger meta `lx`), tallied under `level`.
  select coalesce(sum((l.meta->'delta'->>'lx')::numeric), 0)::bigint into v_lx
    from public.player_ledger l
   where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from and l.kind <> 'hunt'
     and jsonb_typeof(l.meta->'delta'->'lx') = 'number';
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into v_xp from (
    select x.key as k, sum(x.value::numeric) as v
      from public.player_ledger l, jsonb_each_text(case when jsonb_typeof(l.meta->'delta'->'x') = 'object'
                                                         then l.meta->'delta'->'x' else '{}'::jsonb end) x
     where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from and l.kind <> 'hunt'
     group by x.key) a;
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) into v_loot from (
    select k, sum(v) as v from (
      select i.key as k, i.value::numeric as v
        from public.player_ledger l, jsonb_each_text(case when jsonb_typeof(l.meta->'delta'->'i') = 'object'
                                                           then l.meta->'delta'->'i' else '{}'::jsonb end) i
       where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from and l.kind <> 'hunt'
      union all
      select '*', (l.meta->'delta'->>'i_sum')::numeric
        from public.player_ledger l
       where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from and l.kind <> 'hunt'
         and jsonb_typeof(l.meta->'delta'->'i_sum') = 'number') u
    group by k) a;
  select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) into v_sup from (
    select i.key as k, sum(i.value::numeric) as n
      from public.player_ledger l, jsonb_each_text(case when jsonb_typeof(l.meta->'items') = 'object'
                                                         then l.meta->'items' else '{}'::jsonb end) i
     where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from and l.kind = 'hunt' and l.intent = 'supply_own'
     group by i.key) a;
  update public.hunt_session_tally t
     set coins = t.coins + v_coins, kills = t.kills + v_kills, deaths = t.deaths + v_deaths,
         xp = public.hr_jsonb_add(t.xp, v_xp || case when v_lx > 0 then jsonb_build_object('level', v_lx) else '{}'::jsonb end),
         loot = public.hr_jsonb_add(t.loot, v_loot),
         supplies = public.hr_jsonb_add(t.supplies, v_sup), raw_xp = public.hr_jsonb_add(t.raw_xp, v_raw),
         paid_ms = t.paid_ms + coalesce((p_delta->>'paid_ms')::numeric, 0)::bigint,
         ledger_hwm = greatest(t.ledger_hwm, coalesce(v_new_hwm, 0)), updated_at = now()
   where t.session_id = p_session;

  -- (3) DERIVED EVENTS. The death from its row; Level- and level-ups from the XP the
  --     fold credited; rare drops only for items this fold looted.
  v_i := 0;
  for v_r in select l.at, l.meta->>'monster' as monster from public.player_ledger l
              where l.session_id = p_session and l.id > v_hwm and l.at >= v_fold_from and l.kind = 'combat' and l.intent = 'death' order by l.id loop
    v_at := least(greatest(coalesce(public.hr_hunt_hint_at(v_hint->'death'->v_i), v_r.at), v_s.settled_to), v_to);
    insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
      values (p_session, p_user, p_slot, 'death', v_at, jsonb_build_object('monster', left(coalesce(v_r.monster, ''), 64)));
    v_i := v_i + 1; v_ev := v_ev + 1;
  end loop;
  if v_lx > 0 then
    select public.hr_char_level(ps.level_xp), public.hr_char_level(greatest(0, ps.level_xp - v_lx))
      into v_n, v_left from public.player_state ps where ps.user_id = p_user and ps.slot = p_slot;
    if v_n > v_left then
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (p_session, p_user, p_slot, 'level_up', v_to, jsonb_build_object('skill', 'level', 'level', v_n));
      v_ev := v_ev + 1;
    end if;
  end if;
  for v_r in select x.key as skill, public.hr_skill_level(x.key, ps.xp) as lv_now,
                    public.hr_skill_level(x.key, greatest(0, ps.xp - floor(x.value::numeric)::bigint)) as lv_then
               from jsonb_each_text(v_xp) x
               join public.player_skills ps on ps.user_id = p_user and ps.slot = p_slot and ps.skill_id = x.key
              where x.value::numeric > 0 loop
    if v_r.lv_now > v_r.lv_then then
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (p_session, p_user, p_slot, 'level_up', v_to, jsonb_build_object('skill', left(v_r.skill, 64), 'level', v_r.lv_now));
      v_ev := v_ev + 1;
    end if;
  end loop;
  if jsonb_typeof(v_hint->'rare_drop') = 'array' then
    for v_r in select distinct on (e.value->>'item') e.value->>'item' as item, e.value->'at' as at_ms
                 from jsonb_array_elements(v_hint->'rare_drop') with ordinality e(value, o)
                where jsonb_typeof(e.value) = 'object' and coalesce((v_loot->>(e.value->>'item'))::numeric, 0) > 0
                order by e.value->>'item', e.o limit 10 loop
      v_at := least(greatest(coalesce(public.hr_hunt_hint_at(v_r.at_ms), v_to), v_s.settled_to), v_to);
      insert into public.hunt_session_events (session_id, user_id, slot, type, at, data)
        values (p_session, p_user, p_slot, 'rare_drop', v_at, jsonb_build_object('item', left(v_r.item, 64)));
      v_ev := v_ev + 1;
    end loop;
  end if;

  -- FACTION-STANDING (2027-04-22-faction-standing.sql): this window's hunting time, as this settle proved it, to the hero's standing
  -- or its open swap when the ground pays a side. The server's window and catalogue; no number the engine sent.
  perform public.hr_faction_credit(p_user, p_slot, v_s.hunt_id, v_s.settled_to, coalesce(v_end_at, v_to));

  -- (4) THE SESSION CLOCK.
  update public.hunt_sessions
     set swing_index = v_to_i, settled_to = v_to, next_swing_at = v_next, version = version + 1
   where id = p_session;

  -- (5) THE END.
  if v_end = 'changed' then
    v_next_id := public.hr_hunt_swap(p_session, v_end_at);
  elsif v_end = 'boss_felled' and nullif(current_setting('hr.boss_plan', true), '') is not null
        and exists (select 1 from public.hr_boss_calls c where c.hunt_id = v_s.hunt_id) then
    -- CALL-SERIES (2027-04-24-boss-call-series.sql): a won fight in a room with a plan is HELD, not closed. hr_boss_call_step
    -- (hr_hunt_apply_member, right after this half) charges the next fight or ends the series, as hr_hunt_apply_instance planned for the room.
    v_held := v_end; v_end := null;
  elsif v_end is not null then
    perform public.hr_hunt_close(p_session, v_end, v_end_at, true);
  end if;

  return jsonb_build_object('ok', true, 'session', p_session, 'swing_index', v_to_i, 'settled_to', v_to,
                            'ended', v_end, 'next_session', v_next_id, 'events', v_ev,
                            'version', (select version from public.hunt_sessions where id = p_session))
         || case when v_held is not null then jsonb_build_object('held', v_held) else '{}'::jsonb end;
end $function$;

-- ── §4 THE SELF-CHECK, BY EXECUTING IT (rolled back) ─────────────────────────
-- Through hr_hunt_apply_instance itself as the engine proposes it, one solo probe hero: (a) a no_kills end one swing before the limit's
-- minutes is refused end_not_proven and moves nothing; (b) past them with a kill in the window, refused too; (c) past them with no kill,
-- the session ends no_kills at the engine's instant, an automatic end; (d) the arm once, the body §0's post pin, grants unchanged.
do $$
declare
  v_a constant uuid := '000000c0-0000-4000-a000-00000e0c1001';
  k   text := '000000c0-0000-4000-a000-0000';
  v jsonb; v_g text; v_s uuid; v_at timestamptz; v_t bigint; v_min int;
begin
  begin
    execute $f$
      create function pg_temp.hr_nk_settle(p_inst uuid, p_swings bigint, p_kills int, p_reason text) returns jsonb
      language plpgsql set search_path = public, pg_catalog as $b$
      -- One instance window of p_swings swings, as the engine proposes it: its one member's p_kills, ending p_reason.
      declare v_i public.hunt_instances%rowtype; v_s public.hunt_sessions%rowtype; v_t bigint; v_to timestamptz;
              v_eat timestamptz; v_mto timestamptz; v_ver bigint; v_s0 bigint; v_e jsonb;
      begin
        perform set_config('request.jwt.claim.sub', '', true);
        select * into v_i from public.hunt_instances where id = p_inst;
        select * into v_s from public.hunt_sessions where instance_id = p_inst and ended_at is null;
        v_t := public.hr_hunt_limit('swing_interval_ms');
        v_eat := v_s.settled_to + make_interval(secs => p_swings * v_t / 1000.0);
        v_mto := v_eat + interval '1 millisecond';
        v_to := v_i.settled_to + make_interval(secs => p_swings * v_t / 1000.0);
        v_s0 := public.hr_stamina_of(v_s.user_id, v_s.slot, v_s.settled_to);
        select version into v_ver from public.player_state where user_id = v_s.user_id and slot = v_s.slot;
        execute 'set local role hr_engine';
        v_e := public.hr_hunt_apply_instance(p_inst, v_i.world_swing,
          jsonb_build_object('to', v_to, 'world_swing', v_i.world_swing + p_swings, 'world', null),
          jsonb_build_array(jsonb_build_object('user', v_s.user_id, 'slot', v_s.slot, 'session', v_s.id,
            'version', v_ver, 'intent', gen_random_uuid(),
            'delta', jsonb_build_object('accrued_to', v_mto, 'level_xp', p_kills,
              'journal', jsonb_build_object('kind', 'combat', 'intent', 'accrue',
                'meta', jsonb_build_object('ms', p_swings * v_t, 'ticks', p_swings, 'kills', p_kills, 'mon', v_s.hunt_id, 'from', v_s.settled_to, 'to', v_mto))),
            'hunt', jsonb_build_object('swing_from', v_s.swing_index, 'swing_to', v_s.swing_index + p_swings, 'to', v_mto,
              'next_swing_at', v_mto, 'uses', '{}'::jsonb, 'paid_ms', p_swings * v_t, 'raw_xp', '{}'::jsonb,
              'hints', jsonb_build_object('slot_dry', '{}'::jsonb, 'rare_drop', '[]'::jsonb, 'death', '[]'::jsonb),
              'ended', jsonb_build_object('reason', p_reason, 'at', v_eat), 'buys', '{}'::jsonb, 'cover', '{}'::jsonb,
              'stamina', greatest(0, v_s0 - p_swings * v_t), 'death_xp', '[]'::jsonb, 'unit_id', null, 'tick_ms', v_t),
            'analyzer', null)), null, null);
        execute 'reset role';
        return v_e;
      end $b$ $f$;
    -- a hunting ground of the Danger scale with no exit Level, the first by its floor (1072-retire-tier-chain.sql's pick)
    select g.hunt_id into v_g from public.hr_danger_grounds g join public.hr_hunt_grounds h on h.hunt_id = g.hunt_id join public.hr_hunts u on u.hunt_id = g.hunt_id
     where h.ends_at_level is null order by u.band_min, g.hunt_id limit 1;
    if v_g is null then raise exception 'VERIFY CANNOT RUN: no ground on the Danger scale without an exit Level'; end if;
    update public.hr_hunt_config set enabled = true where id;
    v_t := public.hr_hunt_limit('swing_interval_ms');
    v_min := public.hr_hunt_limit('no_kill_min');
    perform set_config('request.jwt.claim.sub', v_a::text, true);
    insert into auth.users (id) values (v_a) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_a, 'Probe No Kills') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_a, 'no-kills §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = v_a and slot = 0;
    insert into public.social_presence (user_id, slot, seen_at) values (v_a, 0, now()) on conflict (user_id) do update set seen_at = now();
    v := public.hr_hunt_enter(0, v_g, '[]'::jsonb, 0, null, (k || '0e0c1100')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY: the enter on % answered %', v_g, v; end if;
    select id into v_s from public.hunt_sessions where user_id = v_a and slot = 0 and ended_at is null;
    v_at := date_trunc('second', now() - make_interval(mins => v_min * 2));
    update public.hunt_sessions set entered_at = v_at - interval '1 minute', hunt_from = v_at, settled_to = v_at, next_swing_at = v_at where id = v_s;
    update public.hunt_instances set settled_to = v_at, next_swing_at = v_at
     where id = (select instance_id from public.hunt_sessions where id = v_s);

    -- (a) ONE SWING BEFORE THE LIMIT'S MINUTES: not proven, nothing moves.
    v := pg_temp.hr_nk_settle((select instance_id from public.hunt_sessions where id = v_s), (v_min * 60000 / v_t) - 1, 0, 'no_kills');
    if v->>'error' is distinct from 'end_not_proven' or (select ended_at from public.hunt_sessions where id = v_s) is not null
       or (select settled_to from public.hunt_sessions where id = v_s) <> v_at then
      raise exception 'VERIFY(a): a no_kills end one swing before % minutes answered %', v_min, v; end if;
    -- (b) PAST THEM, A KILL IN THE WINDOW: not proven, nothing moves.
    v := pg_temp.hr_nk_settle((select instance_id from public.hunt_sessions where id = v_s), v_min * 60000 / v_t, 1, 'no_kills');
    if v->>'error' is distinct from 'end_not_proven' or (select ended_at from public.hunt_sessions where id = v_s) is not null
       or (select settled_to from public.hunt_sessions where id = v_s) <> v_at then
      raise exception 'VERIFY(b): a no_kills end with a kill in its window answered %', v; end if;
    -- (c) THE HONEST END: at the limit's minutes, no kill in the window.
    v := pg_temp.hr_nk_settle((select instance_id from public.hunt_sessions where id = v_s), v_min * 60000 / v_t, 0, 'no_kills');
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the honest no_kills end answered %', v; end if;
    if (select end_reason from public.hunt_sessions where id = v_s) is distinct from 'no_kills'
       or (select ended_at from public.hunt_sessions where id = v_s) is distinct from v_at + make_interval(mins => v_min) then
      raise exception 'VERIFY(c): the session ended % at %', (select end_reason from public.hunt_sessions where id = v_s),
        (select ended_at from public.hunt_sessions where id = v_s); end if;
    if not coalesce((select resumes from public.hr_hunt_end_reasons where reason = 'no_kills'), false)
       or (select ord from public.hr_hunt_end_reasons where reason = 'no_kills') is distinct from (select ord + 1 from public.hr_hunt_end_reasons where reason = 'no_fight') then
      raise exception 'VERIFY(c): no_kills is not an automatic end right after no_fight'; end if;
    raise exception using errcode = 'HRNKS', message = 'no-kills §4 complete - rolling back';
  exception when sqlstate 'HRNKS' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = v_a) or to_regprocedure('pg_temp.hr_nk_settle(uuid,bigint,integer,text)') is not null then
    raise exception 'VERIFY: §4 LEAKED a probe row or function'; end if;
  -- (d) THE ARM ONCE, THE BODY §0's POST PIN (so a second apply passes §0 and restates the same text), NO CLIENT ROLE ON IT.
  if (select (length(prosrc) - length(replace(prosrc, 'NO-KILLS', ''))) / length('NO-KILLS')
        from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure) <> 1 then
    raise exception 'VERIFY(d): hr_hunt_settle_session carries the NO-KILLS arm other than once'; end if;
  if (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure)
     is distinct from 'a34cc44d622b2fd59bc56893d84df36d' then
    raise exception 'VERIFY(d): hr_hunt_settle_session landed as md5 %, not §0''s post pin',
      (select md5(replace(prosrc, chr(13), '')) from pg_proc where oid = 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)'::regprocedure); end if;
  if has_function_privilege('anon', 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_settle_session(uuid,integer,uuid,jsonb)', 'execute') then
    raise exception 'VERIFY(d): a client role executes hr_hunt_settle_session'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'no-kills: a no_kills end is proven by % hunted minutes and a window with no kill; refused otherwise', public.hr_hunt_limit('no_kill_min');
end $$;
