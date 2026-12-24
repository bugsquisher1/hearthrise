-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1970-supplies-home-to-storage.sql — SUPPLIES ARE SHARED: LEFTOVERS GO TO STORAGE, AND A RUNNING HUNT PICKS UP FOOD
--   IT SET OUT WITHOUT (feat/shared-supplies, 2026-12-23; the owner's yes to building it for his review, 22:52Z).
--
-- STATUS: supabase/migration-notes/1970-supplies-home-to-storage.sql.json (STAGED: the owner reviews it first).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): docs/design/redesign/13-security-list.md S-290 (it moves an account's own supplies by itself).
-- ORDER: after 1176-hunt-restock-storage.sql (hr_hunt_depot_restock, RESTATED WHOLE, pinned in §0) and 1670-own-version-first.sql (a slot's
--   `own`). One transaction by the apply tool; never begin/commit.
--
-- ── THE BUG (a player, 2026-12-23: "if all items is shared across account, why not share all supplies/food across all?") ──
-- A start draws each hero's even share of Storage (1197), so food IS shared until a hero carries it. Then a hunt's leftovers came home to that
--   hero's own bag, where no other hero could eat them (about a fifth of the food held by accounts with two or more heroes). And the settle's
--   top-up (1176) only fed a line the hunt had already spent from: a hero that left with none bought the Shop's all hunt, beside fresh cooking.
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- (1) When a settle ends a hunt, the food and drink it brought home go on to the account's Storage. They stay in the bag when the hero
--     has them locked, when Storage has no room for a new kind, or when Storage is busy that instant. ARROWS, BOLTS, WHETSTONES AND RUNES STAY
--     IN THE BAG: the first three are worn from it, so a hero without them could not change its ammo, and the bar's rune lines count the bag.
--     A hunt carries about ten minutes of them and tops up from Storage (1176), so what comes home is small. Only what the hunt brought home
--     moves: a stack that sat in the bag all along is the player's to keep there.
-- (2) A running hunt opens a line for a supply its bar names and it holds none of, once Storage has gained some since it left. It takes the
--     fill mark (about ten minutes' worth), as every top-up does, so heroes that are out take turns and no unit is counted twice.
-- An end no settle makes (a forfeited window, a hero deleted) leaves its supplies in the bag, as before.
-- ── LOCKS ────────────────────────────────────────────────────────────────────
-- Both run at 1176's one call in hr_hunt_apply_instance, after every character lock and purse of the settle: the account's Storage key is
--   TRIED, a held Storage row is skipped, nothing is waited for. That is why the move is here and not in hr_hunt_close, which other verbs
--   call before they take the next hero's lock.
-- ── WHAT CROSSES TO ANOTHER PLAYER ───────────────────────────────────────────
-- Nothing. Every move is one account's own, by its own hero, journalled by the doors it already had (bank_deposit, depot_restock).
-- EXPLOIT SURFACE: no verb, argument, grant, table or column; no client value is read. COST: an open hunt reads the account's Storage once a
--   settle more; the bar is read only in the minutes after Storage's row of a supply this hunt has no line of was touched (about 4 ms a settle).
-- KNOWN: food already in Storage when a hunt left without it (its bar changed since, or Storage was busy at the start) waits for the next touch
--   or the next start. A hunt told to end when its own food runs out (on_empty 'end', which no screen sets) can end on food it picked up.
-- EDGE-ORDER: either (the engine reads the bag and the hunt bag the server hands it). CLIENT: either.
-- REVERSIBLE: restate hr_hunt_depot_restock from 1176 and drop hr_hunt_supplies_home. Moved goods stay in Storage, one Withdraw away. The
--   function's comment is 1971's ran-once mark: drop it and a later 1971 sweeps the bags again.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 THE PIN: the body as this file was written over it, or this file's own (a second apply) ──
do $mig$
declare v_src text;
begin
  select replace(prosrc, chr(13), '') into v_src from pg_proc where oid = to_regprocedure('public.hr_hunt_depot_restock(uuid)');
  if v_src is null or (md5(v_src) <> 'bd6b4a693067f88c40693a9addbf8c90' and strpos(v_src, '1970-supplies-home-to-storage.sql') = 0) then
    raise exception '1970 PIN: hr_hunt_depot_restock is neither 1176''s image (bd6b4a693067f88c40693a9addbf8c90) nor this file''s own: md5 % - another file moved it; re-derive', md5(v_src); end if;
  if strpos((select prosrc from pg_proc where oid = to_regprocedure('public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)')),
            'perform public.hr_hunt_depot_restock((v_m->>''session'')::uuid);') = 0 then
    raise exception '1970 PRECONDITION: the settle no longer calls hr_hunt_depot_restock once a member'; end if;
  if strpos((select prosrc from pg_proc where oid = to_regprocedure('public.hr_hunt_settings_view(uuid,integer)')), '1670-own-version-first.sql') = 0 then
    raise exception '1970 PRECONDITION: a slot says no own version (1670-own-version-first.sql)'; end if;
end $mig$;

-- ── §1 WHAT AN ENDED HUNT BROUGHT HOME GOES TO STORAGE (internal; the settle calls it, under every lock it takes) ──
create or replace function public.hr_hunt_supplies_home(p_session uuid)
returns int
language plpgsql
set search_path = public, pg_catalog
as $fn$
-- SHARED-SUPPLIES (1970-supplies-home-to-storage.sql): the food and drink session p_session's end put in its hero's bag IN THIS
-- TRANSACTION (the close's and the carry's hunt_return rows, stamped now() by the journal's default), moved on to the account's Storage by hr_bank_move_stack (one bank_deposit row a
-- kind). Never more than the bag still holds. Left in the bag: ammo and runes, a locked kind, a
-- new kind Storage has no room for, a Storage row held right now, and everything when the Storage key is busy (TRIED,
-- never waited for). Answers the kinds moved. ONE CALL A
-- SESSION AND TRANSACTION (hr_hunt_apply_instance's): a second would move as many again of a stack the hero kept in the bag.
declare
  v_s    public.hunt_sessions%rowtype;
  v_r    record;
  v_n    bigint;
  v_key  boolean := false;
  v_done int := 0;
begin
  select * into v_s from public.hunt_sessions s where s.id = p_session and s.ended_at is not null;
  if not found then return 0; end if;
  for v_r in select l.item_id, -sum(l.qty)::bigint as qty
               from public.player_ledger l join public.hr_hunt_supplies q on q.item_id = l.item_id and q.kind in ('heal', 'mana')
              where l.session_id = p_session and l.at >= now() and l.intent = 'hunt_return' and l.qty < 0
              group by l.item_id order by l.item_id loop
    continue when public.hr_item_locked(v_s.user_id, v_s.slot, v_r.item_id);
    if not v_key then
      v_key := pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_s.user_id::text, 0));
      exit when not v_key;
    end if;
    v_n := least(v_r.qty, coalesce((select i.qty from public.player_inventory i
                                     where i.user_id = v_s.user_id and i.slot = v_s.slot and i.item_id = v_r.item_id), 0));
    continue when v_n <= 0;
    perform 1 from public.account_bank a where a.user_id = v_s.user_id and a.item_id = v_r.item_id for update skip locked;
    continue when not found and exists (select 1 from public.account_bank a where a.user_id = v_s.user_id and a.item_id = v_r.item_id);
    continue when public.hr_bank_move_stack(v_s.user_id, v_s.slot, v_r.item_id, v_n, 'deposit', 0) is not null;   -- no room: it stays in the bag
    v_done := v_done + 1;
  end loop;
  return v_done;
end $fn$;
revoke execute on function public.hr_hunt_supplies_home(uuid) from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke execute on function public.hr_hunt_supplies_home(uuid) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §2 THE SETTLE'S CALL (1176's body): an ended hunt's supplies go home, a running one opens a line it left without ──
create or replace function public.hr_hunt_depot_restock(p_session uuid)
returns int
language plpgsql
set search_path = public, pg_catalog
as $fn$
-- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): each line open session p_session HAS SPENT FROM whose in-hand (left + on its way) is
-- under its low mark (hr_hunt_restock_need) is topped up to its fill mark from the account's Storage, on a pending line landing at the
-- seed horizon (hr_hunt_lever_at; hr_hunt_carry_land lands it, or brings it home at an end). The Storage key is TRIED and each Storage row
-- taken SKIP LOCKED: a busy one skips this top-up. One matched pair a top-up (depot_restock). Answers the number of lines topped up.
-- SHARED-SUPPLIES (1970-supplies-home-to-storage.sql): (0) a hunt this settle ended sends what it brought home to Storage
-- (hr_hunt_supplies_home); (2b) a running hunt also opens a line for a supply its bar names and it set out without, once Storage has gained
-- some since it left: to the fill mark, as any top-up, by the same key, landing and journal. The number answered counts those lines too.
declare
  v_s    public.hunt_sessions%rowtype;
  v_r    record;
  v_need jsonb;
  v_have bigint;
  v_stock bigint;
  v_n    bigint;
  v_at   timestamptz;
  v_low  jsonb := '[]'::jsonb;                 -- the lines under their low mark: [{item, loaded, have, pend, fill}]
  v_done int := 0;
  v_new  text[];                               -- the supplies Storage gained since this hunt left that it holds no line of
  v_held jsonb;
  v_lines int;                                 -- lines it may still open: the hunt bag's, and the bag's spaces they come home to
begin
  select * into v_s from public.hunt_sessions s where s.id = p_session;
  if not found then return 0; end if;
  -- (0) THE HUNT IS OVER: its supplies go on from the bag to Storage, after every character lock and purse this settle takes
  if v_s.ended_at is not null then perform public.hr_hunt_supplies_home(p_session); return 0; end if;
  -- SEC-S81 (Security review 2026-12-06): a hunt told to leave or change closes at its press's horizon (hr_hunt_close_at), before a
  -- top-up decided now could land (this settle's seed horizon), so a top-up there only carried Storage into the hero's bag at the close.
  -- The carry press refuses the same hunt (hr_hunt_restock: hunt_leaving).
  if v_s.leave_at is not null or v_s.change_at is not null then return 0; end if;
  -- a training yard spends no supplies (2027-04-16-combat-training.sql): nothing to keep in hand there
  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id) then return 0; end if;
  -- (1) THE COMMON SETTLE: no line this hunt has spent from has any of its item in the account's Storage (its at most bag_lines lines,
  --     each against Storage's primary key): nothing to do, nothing locked, nothing written.
  --     Nor has Storage gained, since this hunt left, a supply it holds no line of (one read of the account's Storage). Only a row touched
  --     since five minutes before the last settle counts (the instance still says it here: hr_hunt_apply_instance moves it on after this
  --     call), so a kind the bar does not name costs the bar's read for minutes, not for the rest of the hunt; a busy key is retried in them.
  v_new := array(select a.item_id from public.account_bank a join public.hr_hunt_supplies q on q.item_id = a.item_id
                  where a.user_id = v_s.user_id and a.qty > 0 and a.updated_at >= v_s.entered_at   -- a ground swap brings its carry home as the new hunt opens: one time
                    and a.updated_at > coalesce((select i.settled_to from public.hunt_instances i where i.id = v_s.instance_id), v_s.entered_at) - interval '5 minutes'
                    and not exists (select 1 from public.hunt_bag b where b.session_id = p_session and b.item_id = a.item_id)
                    and not exists (select 1 from public.hunt_bag_pending p where p.session_id = p_session and p.item_id = a.item_id));
  if cardinality(v_new) = 0 and not exists (select 1 from public.hunt_bag b
                   join public.account_bank a on a.user_id = v_s.user_id and a.item_id = b.item_id and a.qty > 0
                  where b.session_id = p_session and b.qty_loaded > b.qty_left) then
    return 0; end if;
  -- (2) WHICH LINES ARE UNDER THEIR LOW MARK (in hand: left + on its way), read before any lock: a hunt whose lines are all in hand takes
  --     no key at all, so the account's own Storage presses never queue behind a settle that moves nothing.
  for v_r in select b.item_id, b.qty_loaded, b.qty_left,
                    coalesce((select sum(p.qty) from public.hunt_bag_pending p where p.session_id = p_session and p.item_id = b.item_id), 0)::bigint as pend
               from public.hunt_bag b
              where b.session_id = p_session and b.qty_loaded > b.qty_left
                and exists (select 1 from public.account_bank a where a.user_id = v_s.user_id and a.item_id = b.item_id and a.qty > 0)
              order by b.item_id loop
    v_need := public.hr_hunt_restock_need(v_s.user_id, v_s.slot, p_session, v_r.item_id, null);
    continue when v_need is null or v_r.qty_left + v_r.pend >= (v_need->>'low')::bigint;
    v_low := v_low || jsonb_build_object('item', v_r.item_id, 'loaded', v_r.qty_loaded, 'have', v_r.qty_left + v_r.pend,
                                         'pend', v_r.pend, 'fill', (v_need->>'fill')::bigint);
  end loop;
  -- (2b) WHAT THE BAR NAMES AND THE HUNT HAS NO LINE OF: hr_hunt_restock_items' own supplies (food, drink, the shot, the hone, the best
  --      ticked rune), and the hero's own version of a Shop food or drink its slot names (hr_hunt_settings_view's `own`: 1670).
  if cardinality(v_new) > 0 then
    select least(coalesce(public.hr_hunt_limit('bag_lines'), 0) - count(*) filter (where x.hunt),
                 coalesce((select ps.bank_cap from public.player_state ps where ps.user_id = v_s.user_id and ps.slot = v_s.slot), 0) - count(*))::int
      into v_lines
      from (select u.item_id, bool_or(u.hunt) as hunt
              from (select b.item_id, true as hunt from public.hunt_bag b where b.session_id = p_session
                    union all select p.item_id, true from public.hunt_bag_pending p where p.session_id = p_session
                    union all select i.item_id, false from public.player_inventory i where i.user_id = v_s.user_id and i.slot = v_s.slot) u
             group by u.item_id) x;
    if v_lines > 0 then
      v_held := coalesce((select jsonb_object_agg(b.item_id, b.qty_left) from public.hunt_bag b where b.session_id = p_session), '{}'::jsonb);
      for v_r in select n.item_id, max(n.per_hour) as per_hour
                   from (select i.item_id, i.per_hour from public.hr_hunt_restock_items(v_s.user_id, v_s.slot, v_held) i
                         union all
                         select x.e->'own'->>'item', null::bigint
                           from jsonb_array_elements(coalesce(public.hr_hunt_settings_view(v_s.user_id, v_s.slot)->'slots', '[]'::jsonb)) x(e)
                          where x.e->'action'->>'type' = 'consume' and coalesce(x.e->>'enabled', 'true') <> 'false'
                            and jsonb_typeof(x.e->'own') = 'object') n
                  where n.item_id = any (v_new) group by n.item_id order by n.item_id loop
        exit when v_lines <= 0;
        v_need := public.hr_hunt_restock_need(v_s.user_id, v_s.slot, p_session, v_r.item_id, v_r.per_hour);
        continue when v_need is null;
        v_low := v_low || jsonb_build_object('item', v_r.item_id, 'loaded', 0, 'have', 0, 'pend', 0, 'fill', (v_need->>'fill')::bigint);
        v_lines := v_lines - 1;
      end loop;
    end if;
  end if;
  if jsonb_array_length(v_low) = 0 then return 0; end if;
  -- (3) THE ACCOUNT'S STORAGE KEY, TRIED: a Withdraw, a deposit, a job, a market list or Carry on holding it skips this top-up.
  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_s.user_id::text, 0)) then return 0; end if;
  -- (4) THE LANDING: the seed horizon, rounded UP to the hunt's whole millisecond (hr_hunt_restock's rule), COUNTED FROM THE CLOCK (the
  --     Security review of S-81, row 5): hr_hunt_lever_at counts from now(), this settle statement's start, and an answer read while the
  --     settle ran (its lock waits, its members) shows swings past that start, so the landing moves on by the time the statement has run.
  v_at := public.hr_hunt_lever_at(v_s.user_id, v_s.slot) + (clock_timestamp() - statement_timestamp());
  v_at := date_trunc('milliseconds', v_at) + case when v_at > date_trunc('milliseconds', v_at) then interval '1 millisecond' else interval '0' end;
  for v_r in select x.e->>'item' as item_id, (x.e->>'loaded')::bigint as qty_loaded, (x.e->>'pend')::bigint as pend,
                    (x.e->>'have')::bigint as have, (x.e->>'fill')::bigint as fill
               from jsonb_array_elements(v_low) x(e) order by x.e->>'item' loop
    v_have := v_r.have;
    v_need := jsonb_build_object('fill', v_r.fill);
    v_stock := null;
    select a.qty into v_stock from public.account_bank a
     where a.user_id = v_s.user_id and a.item_id = v_r.item_id and a.qty > 0 for update skip locked;
    continue when coalesce(v_stock, 0) <= 0;
    -- never past Storage, the fill mark, or a line's 1,000,000 (hunt_bag.qty_loaded's CHECK, its pending units counted)
    v_n := least((v_need->>'fill')::bigint - v_have, v_stock, 1000000 - v_r.qty_loaded - v_r.pend);
    continue when v_n <= 0;
    if v_n = v_stock then
      delete from public.account_bank where user_id = v_s.user_id and item_id = v_r.item_id;
    else
      update public.account_bank set qty = qty - v_n, updated_at = now() where user_id = v_s.user_id and item_id = v_r.item_id;
    end if;
    insert into public.hunt_bag_pending (session_id, user_id, slot, item_id, qty, lands_at, intent_id)
      values (p_session, v_s.user_id, v_s.slot, v_r.item_id, v_n, v_at,
              md5(p_session::text || ':depot_restock:' || v_r.item_id || ':' || floor(extract(epoch from v_s.settled_to) * 1000)::bigint::text)::uuid);
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, meta, session_id)
      values (v_s.user_id, v_s.slot, 'hunt', 'depot_restock', v_r.item_id, -v_n,
              jsonb_build_object('side', 'depot', 'depot', 'account', 'lands_at', v_at), null),
             (v_s.user_id, v_s.slot, 'hunt', 'depot_restock', v_r.item_id, v_n,
              jsonb_build_object('side', 'bag', 'source', 'depot'), p_session);
    v_done := v_done + 1;
  end loop;
  if v_done > 0 then
    update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at) where id = p_session;
  end if;
  return v_done;
end $fn$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
do $mig$
declare
  c_a  constant uuid := '00000000-0000-4000-8000-0000019600a1';
  k    constant text := '00000000-0000-4000-8000-0000';
  v    jsonb;
  v_s  uuid;
  v_n  int;
  v_f  text;
  v_r  text;
  v_src text;
begin
  -- (a) SHAPE: internal, and never waiting on a lock
  foreach v_f in array array['public.hr_hunt_supplies_home(uuid)', 'public.hr_hunt_depot_restock(uuid)'] loop
    foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, v_f, 'execute') then
        raise exception '1970 §3(a): % is executable by %', v_f, v_r; end if;
    end loop;
    v_src := (select p.prosrc from pg_proc p where p.oid = v_f::regprocedure);
    if strpos(v_src, 'pg_try_advisory_xact_lock(') = 0 or strpos(v_src, 'for update skip locked') = 0 or strpos(v_src, ' pg_advisory_xact_lock(') > 0 then
      raise exception '1970 §3(a): % may wait on a lock', v_f; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);

  begin
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, '1970 §3 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception '1970 §3-harness: the hero was refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    delete from public.account_bank where user_id = c_a;
    delete from public.player_inventory where user_id = c_a;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_a, 0, 'iron_arrows', 40);
    v := public.hr_hunt_enter(0, 'mill_cellar', '[{"item": "iron_arrows", "qty": 40}]'::jsonb, 0, null, (k || '00001960')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception '1970 §3-harness: the enter answered %', v; end if;
    select id into v_s from public.hunt_sessions where user_id = c_a and slot = 0 and ended_at is null;

    -- (b) FRESH COOKING REACHES A HUNT THAT LEFT WITH NONE: nothing before Storage gains some, then one line, once
    if exists (select 1 from public.hunt_bag where session_id = v_s and item_id = 'cooked_shrimp') then raise exception '1970 §3-harness: the hunt left with food'; end if;
    if public.hr_hunt_depot_restock(v_s) <> 0 then raise exception '1970 §3(b): a top-up from an empty Storage'; end if;
    insert into public.account_bank (user_id, item_id, qty, updated_at) values (c_a, 'cooked_shrimp', 1000, now() + interval '1 second'), (c_a, 'cooked_trout', 1000, now() + interval '1 second');
    if public.hr_hunt_depot_restock(v_s) <> 1 or public.hr_hunt_depot_restock(v_s) <> 0 then raise exception '1970 §3(b): the hunt did not take its bar''s food exactly once'; end if;
    v_n := (select sum(qty)::int from public.hunt_bag_pending where session_id = v_s and item_id = 'cooked_shrimp');
    if v_n is distinct from (public.hr_hunt_restock_need(c_a, 0, v_s, 'cooked_shrimp', null)->>'fill')::int
       or (select qty from public.account_bank where user_id = c_a and item_id = 'cooked_shrimp') is distinct from (1000 - v_n)::bigint
       or (select qty from public.account_bank where user_id = c_a and item_id = 'cooked_trout') is distinct from 1000::bigint then
      raise exception '1970 §3(b): it took % (want the fill mark), Storage %', v_n, (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;

    -- (c) THE END: the food goes to Storage, a locked kind and the arrows stay with the hero
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
      values (v_s, c_a, 0, 'turnip_juice', 30, 30, false);
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (c_a, 0, 'turnip_juice', true);
    perform public.hr_hunt_close(v_s, 'left', now(), true);
    if (select qty from public.player_inventory where user_id = c_a and slot = 0 and item_id = 'cooked_shrimp') is distinct from v_n::bigint then
      raise exception '1970 §3-harness: the close did not bring the food home'; end if;
    v_n := public.hr_hunt_depot_restock(v_s);
    if (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = c_a and slot = 0) is distinct from '{"iron_arrows": 40, "turnip_juice": 30}'::jsonb
       or (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a) is distinct from '{"cooked_shrimp": 1000, "cooked_trout": 1000}'::jsonb
       or (select count(*) from public.player_ledger where user_id = c_a and intent = 'bank_deposit') <> 1 then
      raise exception '1970 §3(c): the bag holds %, Storage %', (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = c_a and slot = 0),
        (select jsonb_object_agg(item_id, qty) from public.account_bank where user_id = c_a); end if;
    raise exception 'hr_1970_rollback';
  exception when others then
    if sqlerrm <> 'hr_1970_rollback' then raise; end if;
  end;
  if exists (select 1 from public.player_state where user_id = c_a) then raise exception '1970 §3: a probe row was left behind'; end if;
end $mig$;
