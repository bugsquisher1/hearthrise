-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1175-hunt-equip.sql — A HUNTING HERO PUTS ON AN UPGRADE FROM ITS BAG; IT GOES ON AT THE SEED HORIZON
--   (lane/hunt-equip, backend-architect, 2026-12-06; Tyler's ruling 2026-12-06: during a hunt a hero may equip an upgrade from its bag
--   in an armor slot, and may swap its WEAPON only for one of the SAME weapon type, so role, range and ammo never change mid-hunt).
--
-- STATUS: supabase/migration-notes/1175-hunt-equip.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, after 1129-carry-horizon.sql (whose
--   hr_hunt_carry_land it restates; §0 refuses any other image). Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check.
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-81 (it moves a hero's gear between its bag, a pending line and its worn set).
-- EDGE: none. The engine reads the worn set fresh at every settle (hr_hunt_member_state `equipment`, combat-sim.js syncUnit at every
--   boundary) and already cuts a window at the session's next carry (hr_hunt_member_read carry_at_ms, hunt-settle.js carryStopMs): a piece
--   on its way rides that cut. pack-edge --hash does not move.
--
-- ── WHY IT LANDS AT THE SEED HORIZON, NOT AT THE PRESS ──────────────────────
-- A settle answer hands the viewer's browser the next 32 s of combat seeds (1005-lever-horizon.sql), so a player can see a death coming.
-- A worn set that changed at the press would play in the next window from its start: a Bold hero shown its death puts on a heavier helm
-- and lives (the carry dodge, Security 2026-12-04 C-1, in gear). So a piece leaves the bag at the press and goes on at
-- hr_hunt_lever_at(hero): every swing any answer can have shown plays the gear it was shown with, on both doors (CLAUDE.md §6: a death
-- seen coming cannot be dodged). The same rule, the same instant and the same cut as a mid-hunt carry (1129-carry-horizon.sql).
--
-- ── THE HUNT'S RULES (judged on the worn set once every piece on its way is on, the BASE, against the base plus this press, the AFTER) ──
--   hunt_weapon_type  the weapon's key (hr_hunt_weapons.weapon_type: sword, axe, hammer, ranged, wand, staff; none = neutral) is the same.
--                     A bow and a crossbow are both `ranged`: one role, one range, one ammo (hunt-roles.js shootsItem: any Ranged ammo).
--   hunt_role         the worn set's role key (hr_hunt_weapon_of's rule over the pair: the weapon's key, its shield arm when the off-hand is
--                     a shield) is the same: a sword alone never becomes the tank, and the tank never drops its shield.
--   two_handed        a two-handed weapon wears no off-hand (hr_apply's rule): its off-hand comes off in the same press, never alone.
--   hunt_vitals       neither max health nor max mana falls: the heavy and the light armor pieces worn never get fewer. The engine holds
--                     max HP and mana RAISE-ONLY inside a hunt (combat-sim.js syncUnit), so heavy-to-light would keep the heavy pieces'
--                     health and add the light ones' mana; a same-weight upgrade, or a piece into an empty slot, always passes.
--   hunt_ammo         the ammo slot does not change in a hunt (the hunt's shots come from the bar and the hunt bag).
--   hunt_take_off     nothing comes off alone in a hunt; the off-hand comes off only beside a two-handed weapon this press puts on.
--   equip_pending     a slot whose piece is still on its way takes no second piece until it lands.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- NEW TABLE   hunt_equip_pending(id, session_id -> hunt_sessions on delete cascade, user_id, slot, equip_slot, item_id (null: the off-hand
--             comes off), lands_at, intent_id, created_at), one row a slot a session (unique). RLS on, select own; no client write;
--             written only by hr_hunt_equip and the landing trigger.
-- NEW VERB    hr_hunt_equip(p_slot int, p_ops jsonb, p_idem uuid) -> jsonb   authenticated; own hero only.
--   p_ops     { <equip slot>: <item id> | null }, 1 to 14 slots: the bag's pieces to put on (null: only `shield`, beside a two-handed
--             weapon this press puts on). No count, price, stat or source: each piece is one unit of the hero's own bag.
--   ok        hr_state_of(hero) (rule 11): the pieces gone from the bag, the worn set unchanged, the `hunt_equip` section listing them with
--             the instant each goes on. A replayed key answers the state again with replayed:true, moving nothing.
--   refused   (hr_rejections; nothing written; the key not consumed), in the order checked:
--     not_signed_in | bad_slot | bad_idem | bad_ops
--     intent_in_flight | intent_mismatch   (hr_intent_replay, under the key's own lock)
--     rate_limited     the `hunt` bucket (every hunt edit)
--     no_character | no_hunt | training_open {hunt} | hunt_leaving
--     unknown_equip_slot {equip_slot} | hunt_ammo {equip_slot} | equip_pending {equip_slot} | hunt_take_off {equip_slot}
--     unknown_item {item_id} | wrong_slot {item_id, equip_slot} | requirement_not_met {item_id, req, need, have}
--     no_change        every slot already holds (or is getting) what it names
--     hunt_weapon_type {wears, item_id} | hunt_role {wears, would} | two_handed {equip_slot} | hunt_vitals {lost: health|mana}
--     insufficient_item {item_id, have, need}   the bag holds fewer than the press names
-- RESTATED    hr_hunt_carry_land() (the trigger on hunt_sessions BEFORE UPDATE OF settled_to, ended_at WHEN carry_at is not null): as
--             1129's, plus the pieces. A piece lands when the session's settled_to reaches its lands_at: what the slot held goes back to the
--             bag (a worn Trait piece to the account's free pieces, its base never to the bag, hr_apply's PIECE-VERBS rule), the piece goes
--             on, one `equip` journal row. An end first: every piece on its way comes home to the bag whole, one journal row.
--             carry_at is the earliest of both pending tables, so the edge cuts the window there for either.
-- NEW SECTION hunt_equip (hr_state_sections -> hr_hunt_equip_view(user, slot), owner-only): { pending: [{ equip_slot, item, lands_at_ms }] },
--             null with none. One indexed probe an envelope.
-- JOURNAL     player_ledger kind 'equip' (a value transfer between the hero's own holdings): intent hunt_equip at the press (meta side
--             pending, session, lands_at, ops [{slot, item, was}]), hunt_equip_land at the landing (ops [{slot, item, was}]),
--             hunt_equip_return at an end first (items). Session in meta, never session_id: the settle's kill and value bounds count
--             session-stamped rows, and a swap is neither.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The press: the key's own lock (hr_intent_replay claims it, held to commit: a second press on one key answers intent_in_flight while
-- this one runs, the replay after), the `hunt` bucket, then hr_hunt_lock (the character's advisory key, its player_state row, its open
-- session row FOR UPDATE: the lock the settle's commit, hr_apply and every hunt verb take), then the bag rows FOR UPDATE. It never takes
-- the instance lock, so it cannot deadlock a settle. The landing runs inside the settle's own update of the session row (under the same
-- character lock and the instance lock) or inside the close's, so a press and a landing never interleave. A settle read before the press
-- and committed after it plays the window it read (old gear, which the hero still wore) and lands nothing: lands_at is past its end
-- (hr_hunt_lever_at >= the press's now + nothing earlier than the session's own next swing + 32 s). The window that reaches lands_at is
-- cut there by the edge (carryStopMs), so the piece goes on at the same instant however the windows were cut (viewed or closed). The
-- re-proofs of that window (hr_hunt_apply_member's bounds, the end proofs) run before the session update, so they read the gear the
-- window played. One key moves once (the player_intents row, written last in the same transaction).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- NEW client verb (authenticated, own hero only, auth.uid()). It names slots and item ids; every one is re-checked against the server's
-- catalogues (hr_equip_slots, hr_items, hr_item_slots, hr_hunt_weapons, hr_hunt_weapon_roles, hr_hunt_shields), the hero's Level, and
-- the hero's own bag under its row lock. Value-neutral: units move between the hero's own bag, a pending line and its worn set and are
-- conserved at every instant (no copy is ever in two places; a press debits before it inserts the line). Nothing crosses to another
-- player. Closed by construction: a dodge (the horizon), a role, range or ammo change mid-hunt (the rules), a max HP/mana stack through the
-- engine's raise-only rule (hunt_vitals). Bag cap: the press only shrinks the bag; the landing returns what the slot held, which may put a
-- bag one kind over its cap per piece (the close's own rule: an over-cap bag only shrinks or holds, hr_apply bank_full; the next new kind
-- ends the hunt bag_full). FOR THE EA REVIEW: the rules above are a design line, not only a safety one; Trait pieces stay town-only
-- (hr_piece_wear), and a cut-item sweep (1085's class) must also clear hunt_equip_pending.
--
-- ── COST (100x players) ──────────────────────────────────────────────────────
-- A player press, never a tick: one pending row a piece (deleted at its landing or the end: the table holds only pieces in flight, a few
-- rows at 100x), one intents row, two ledger rows a press (press + landing, ~300 B each). At a generous 10 swaps a hunter-day x 600
-- hunters: 12k ledger rows / ~4 MB a day. A settle with nothing pending pays the trigger's WHEN clause only (unchanged: per-player-cost);
-- the envelope pays one indexed probe of an almost always empty table.
--
-- REVERSIBLE: restate hr_hunt_carry_land from 1129-carry-horizon.sql (§0 pins it); after every pending piece has landed or come home, drop
-- hr_hunt_equip, hr_hunt_equip_view, the hr_state_sections row, the hr_client_rpc_baseline row and hunt_equip_pending.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN ─────────────────────────────────────────────
-- md5 of prosrc with carriage returns removed: the image this file was written against (1129-carry-horizon.sql's, the replayed chain on
-- lane/hunt-equip from origin/main ba2c9239c0), or its own (a second apply).
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_lever_at(uuid,integer)') is null or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null
     or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null or to_regprocedure('public.hr_note_rejection(text,integer,jsonb)') is null
     or to_regprocedure('public.hr_item_requirement_unmet(uuid,integer,text)') is null or to_regprocedure('public.hr_state_of(uuid,integer)') is null
     or to_regclass('public.hunt_bag_pending') is null or to_regclass('public.hr_hunt_weapons') is null or to_regclass('public.hr_hunt_weapon_roles') is null
     or to_regclass('public.hr_hunt_shields') is null or to_regclass('public.hr_training_grounds') is null or to_regclass('public.trait_pieces') is null
     or to_regclass('public.hr_state_sections') is null or to_regclass('public.hr_client_rpc_baseline') is null
     or not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hunt_sessions' and column_name = 'carry_at') then
    raise exception 'PRECONDITION: apply 1129-carry-horizon.sql (and the chain under it) first';
  end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_hunt_carry_land()');
  if v_md5 is null or v_md5 not in ('6559cfa5c0e61558a6c9e00415a7d0cf', 'd2fe8ac9059b6dc577ef144b0bfbaed1') then
    raise exception 'PIN: hr_hunt_carry_land() prosrc md5 is %, neither 1129-carry-horizon.sql''s (6559cfa5) nor this file''s: another file moved it; re-pin', v_md5;
  end if;
end $mig$;

-- ── §1 THE PIECE ON ITS WAY ──────────────────────────────────────────────────
create table if not exists public.hunt_equip_pending (
  id         bigint generated always as identity primary key,
  session_id uuid not null references public.hunt_sessions (id) on delete cascade,
  user_id    uuid not null,
  slot       int  not null check (slot between 0 and 5),
  equip_slot text not null check (equip_slot ~ '^[a-z0-9_]{1,32}$'),
  item_id    text check (item_id is null or item_id ~ '^[a-z0-9_]{1,64}$'),
  lands_at   timestamptz not null,
  intent_id  uuid not null,
  created_at timestamptz not null default now(),
  constraint hunt_equip_pending_slot_once unique (session_id, equip_slot)
);
create index if not exists hunt_equip_pending_hero_idx on public.hunt_equip_pending (user_id, slot);
comment on table public.hunt_equip_pending is '1175-hunt-equip.sql: a piece a hunting hero put on from its bag, on its way: debited from the bag at the press (hr_hunt_equip), it goes on when the session''s settled_to reaches lands_at (the seed horizon; hr_hunt_carry_land), or comes home to the bag whole if the session ends first. item_id null: the off-hand comes off beside a two-handed weapon. Written only by hr_hunt_equip and that trigger.';
alter table public.hunt_equip_pending enable row level security;
drop policy if exists "hunt_equip_pending own read" on public.hunt_equip_pending;
create policy "hunt_equip_pending own read" on public.hunt_equip_pending for select using ((select auth.uid()) = user_id);
revoke all on public.hunt_equip_pending from public, anon, authenticated, service_role;
grant select on public.hunt_equip_pending to authenticated, service_role;

-- ── §2 THE LANDING (hr_hunt_carry_land RESTATED: 1129's carry, plus the pieces) ──
create or replace function public.hr_hunt_carry_land()
returns trigger language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare v_r record; v_n int; v_upto timestamptz; v_cur text; v_was public.trait_pieces%rowtype; v_ops jsonb;
begin
  -- CARRY-HORIZON (1129-carry-horizon.sql): fired only on a session holding a carry on its way (WHEN new.carry_at is not null).
  -- HUNT-EQUIP (1175-hunt-equip.sql): or a piece on its way (hunt_equip_pending); carry_at is the earliest of either.
  if new.ended_at is not null then
    -- AN END BEFORE THE CARRY LANDED: every pending line comes home whole, journalled as the close journals the bag (hunt_return).
    for v_r in with d as (delete from public.hunt_bag_pending p where p.session_id = new.id returning p.item_id, p.qty)
               select d.item_id, sum(d.qty)::bigint as qty from d group by d.item_id order by d.item_id loop
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_r.item_id, v_r.qty)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + excluded.qty;
      perform public.hr_hunt_ledger_pair(new.user_id, new.slot, new.id, null, v_r.item_id, v_r.qty, 'hunt_return');
    end loop;
    -- HUNT-EQUIP: AN END BEFORE A PIECE WENT ON: every piece on its way comes home to the bag whole, one journal row.
    v_ops := null;
    for v_r in with d as (delete from public.hunt_equip_pending p where p.session_id = new.id returning p.equip_slot, p.item_id)
               select d.equip_slot, d.item_id from d order by d.equip_slot loop
      if v_r.item_id is not null then
        insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_r.item_id, 1)
          on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
      end if;
      v_ops := coalesce(v_ops, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('slot', v_r.equip_slot, 'item', v_r.item_id));
    end loop;
    if v_ops is not null then
      insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
        values (new.user_id, new.slot, 'equip', 'hunt_equip_return', 0, 0, 0, 0,
                jsonb_build_object('side', 'inventory', 'session', new.id, 'ops', v_ops));
    end if;
    new.carry_at := null;
    return new;
  end if;
  -- THE INSTANT THE NEXT WINDOW STARTS: a line lands only when it is at or before it (never at the press: lands_at is the seed horizon).
  v_upto := new.settled_to;
  if v_upto is null or v_upto < new.carry_at then return new; end if;
  -- THE LANDING: the windows from new.settled_to on play every line whose lands_at it has reached. A kind already in the hunt bag grows its
  -- line (an UPDATE: hunt_bag's line fuse is an INSERT trigger); a new kind is a new line (hr_hunt_restock counted it under the fuse).
  for v_r in with d as (delete from public.hunt_bag_pending p where p.session_id = new.id and p.lands_at <= v_upto returning p.item_id, p.qty)
             select d.item_id, sum(d.qty)::bigint as qty from d group by d.item_id order by d.item_id loop
    update public.hunt_bag set qty_loaded = qty_loaded + v_r.qty, qty_left = qty_left + v_r.qty
     where session_id = new.id and item_id = v_r.item_id;
    get diagnostics v_n = row_count;
    if v_n = 0 then
      insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
        values (new.id, new.user_id, new.slot, v_r.item_id, v_r.qty, v_r.qty,
                coalesce((select s.essential from public.hr_hunt_supplies s where s.item_id = v_r.item_id), false));
    end if;
  end loop;
  -- HUNT-EQUIP: THE PIECES GO ON, in the order they were pressed. What the slot held goes back to the bag; a worn Trait piece goes back to
  -- the account's free pieces and its base never reaches the bag (hr_apply's PIECE-VERBS rule, 1072-piece-verbs.sql). The windows from
  -- new.settled_to on read the worn set this leaves (hr_hunt_member_state); the window that ends here played the one before it.
  v_ops := null;
  for v_r in with d as (delete from public.hunt_equip_pending p where p.session_id = new.id and p.lands_at <= v_upto
                        returning p.id, p.equip_slot, p.item_id)
             select d.equip_slot, d.item_id from d order by d.id loop
    select e.item_id into v_cur from public.player_equipment e
     where e.user_id = new.user_id and e.slot = new.slot and e.equip_slot = v_r.equip_slot for update;
    select * into v_was from public.trait_pieces t
     where t.user_id = new.user_id and t.worn_slot = new.slot and t.worn_equip_slot = v_r.equip_slot for update;
    if v_was.id is not null then
      update public.trait_pieces set worn_slot = null, worn_equip_slot = null, worn_at = null where id = v_was.id;
    end if;
    if v_cur is not null and (v_was.id is null or v_was.base is distinct from v_cur) then
      insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (new.user_id, new.slot, v_cur, 1)
        on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1;
    end if;
    if v_r.item_id is null then
      delete from public.player_equipment where user_id = new.user_id and slot = new.slot and equip_slot = v_r.equip_slot;
    else
      insert into public.player_equipment as pe (user_id, slot, equip_slot, item_id) values (new.user_id, new.slot, v_r.equip_slot, v_r.item_id)
        on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id;
    end if;
    v_ops := coalesce(v_ops, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('slot', v_r.equip_slot, 'item', v_r.item_id, 'was', v_cur)
                                                                || case when v_was.id is not null then jsonb_build_object('piece', v_was.id) else '{}'::jsonb end);
  end loop;
  if v_ops is not null then
    insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
      values (new.user_id, new.slot, 'equip', 'hunt_equip_land', 0, 0, 0, 0,
              jsonb_build_object('side', 'worn', 'session', new.id, 'at', v_upto, 'ops', v_ops));
  end if;
  new.carry_at := (select min(x.at) from (select min(p.lands_at) as at from public.hunt_bag_pending p where p.session_id = new.id
                                          union all select min(q.lands_at) from public.hunt_equip_pending q where q.session_id = new.id) x);
  return new;
end $fn$;
comment on function public.hr_hunt_carry_land() is '1129-carry-horizon.sql, restated by 1175-hunt-equip.sql: BEFORE UPDATE OF settled_to, ended_at ON hunt_sessions, only with a carry or a piece pending: lands each pending line and piece at its lands_at, or brings it home whole at an end. Internal (a trigger).';
revoke execute on function public.hr_hunt_carry_land() from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke execute on function public.hr_hunt_carry_land() from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §3 THE VERB ──────────────────────────────────────────────────────────────
create or replace function public.hr_hunt_equip(p_slot int, p_ops jsonb, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  -- HUNT-EQUIP (1175-hunt-equip.sql; Tyler 2026-12-06): a hunting hero puts on pieces from its own bag; each goes on at the seed horizon.
  c_verb  constant text := 'hunt_equip';
  v_uid   uuid := auth.uid();
  v_r     jsonb;
  v_s     public.hunt_sessions%rowtype;
  v_k     text;
  v_v     jsonb;
  v_item  text;
  v_ops   jsonb := '{}'::jsonb;   -- the ops that change something
  v_base  jsonb;                  -- the worn set once every piece already on its way is on
  v_after jsonb;                  -- ... and this press's
  v_need  bigint;
  v_have  bigint;
  v_wk0   text; v_wk1 text; v_rk0 text; v_rk1 text;
  v_h0    int;  v_l0  int;  v_h1  int;  v_l1  int;
  v_at    timestamptz;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- THE SHAPE: { <equip slot>: <item id> | null }, 1 to 14 slots. Nothing else is read off the request.
  if p_ops is null or jsonb_typeof(p_ops) <> 'object' or (select count(*) from jsonb_object_keys(p_ops)) not between 1 and 14
     or exists (select 1 from jsonb_each(p_ops) e
                 where e.key !~ '^[a-z0-9_]{1,32}$'
                    or not (jsonb_typeof(e.value) = 'null'
                            or (jsonb_typeof(e.value) = 'string' and (e.value #>> '{}') ~ '^[a-z0-9_]{1,64}$'))) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_ops')); end if;
  -- THE KEY: hr_intent_replay claims its lock (held to the end of this press) and answers a key already decided: a replay answers the
  -- hero's state again and moves nothing.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE CHARACTER LOCK and the caller's own open session: never another hero's, never an ended one.
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  if v_s.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_hunt')); end if;
  -- THE YARD stays town-only for gear (its training gear plays a bought budget: hr_training_gear_budget).
  if exists (select 1 from public.hr_training_grounds t where t.hunt_id = v_s.hunt_id) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'training_open', 'hunt', v_s.hunt_id)); end if;
  if v_s.leave_at is not null or v_s.change_at is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_leaving')); end if;

  -- THE BASE: the worn set, then every piece already on its way, in the order it goes on.
  select coalesce(jsonb_object_agg(e.equip_slot, e.item_id), '{}'::jsonb) into v_base
    from public.player_equipment e where e.user_id = v_uid and e.slot = p_slot;
  for v_k, v_item in select p.equip_slot, p.item_id from public.hunt_equip_pending p where p.session_id = v_s.id order by p.id loop
    v_base := case when v_item is null then v_base - v_k else v_base || jsonb_build_object(v_k, v_item) end;
  end loop;

  -- EACH OP, in slot order, against the server's catalogues and the hero's Level.
  for v_k, v_v in select e.key, e.value from jsonb_each(p_ops) e order by e.key loop
    if not exists (select 1 from public.hr_equip_slots where equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_equip_slot', 'equip_slot', v_k)); end if;
    if v_k = 'ammo' then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_ammo', 'equip_slot', v_k)); end if;
    if exists (select 1 from public.hunt_equip_pending p where p.session_id = v_s.id and p.equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'equip_pending', 'equip_slot', v_k)); end if;
    if jsonb_typeof(v_v) = 'null' then
      -- nothing comes off alone: only the off-hand, beside a two-handed weapon this press puts on
      if v_k <> 'shield' or jsonb_typeof(p_ops->'weapon') is distinct from 'string'
         or not exists (select 1 from public.hr_items i where i.item_id = p_ops->>'weapon' and i.two_handed) then
        return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_take_off', 'equip_slot', v_k)); end if;
      if v_base ? v_k then v_ops := v_ops || jsonb_build_object(v_k, null); end if;
      continue;
    end if;
    v_item := v_v #>> '{}';
    if not exists (select 1 from public.hr_items where item_id = v_item) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', v_item)); end if;
    if not exists (select 1 from public.hr_item_slots where item_id = v_item and equip_slot = v_k) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'wrong_slot', 'item_id', v_item, 'equip_slot', v_k)); end if;
    if public.hr_item_requirement_unmet(v_uid, p_slot, v_item) is not null then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'requirement_not_met', 'item_id', v_item)
                                                       || public.hr_item_requirement_unmet(v_uid, p_slot, v_item)); end if;
    if (v_base->>v_k) is distinct from v_item then v_ops := v_ops || jsonb_build_object(v_k, v_item); end if;
  end loop;
  if v_ops = '{}'::jsonb then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_change')); end if;
  v_after := v_base;
  for v_k, v_v in select e.key, e.value from jsonb_each(v_ops) e loop
    v_after := case when jsonb_typeof(v_v) = 'null' then v_after - v_k else v_after || jsonb_build_object(v_k, v_v) end;
  end loop;

  -- THE HUNT'S RULES (Tyler 2026-12-06), base against after.
  -- (1) THE WEAPON'S TYPE: its key (hr_hunt_weapons; none = neutral) never changes.
  v_wk0 := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_base->>'weapon'), 'neutral');
  v_wk1 := coalesce((select w.weapon_type from public.hr_hunt_weapons w where w.item_id = v_after->>'weapon'), 'neutral');
  if v_wk1 is distinct from v_wk0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_weapon_type', 'wears', v_wk0,
                                                     'item_id', v_after->>'weapon')); end if;
  -- (2) THE ROLE: hr_hunt_weapon_of's rule over each pair (the weapon's key; its shield arm when the off-hand is a shield).
  v_rk0 := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                      where r.weapon_type = v_wk0 and r.with_shield is not null
                        and exists (select 1 from public.hr_hunt_shields s where s.item_id = v_base->>'shield')), v_wk0);
  v_rk1 := coalesce((select r.with_shield from public.hr_hunt_weapon_roles r
                      where r.weapon_type = v_wk1 and r.with_shield is not null
                        and exists (select 1 from public.hr_hunt_shields s where s.item_id = v_after->>'shield')), v_wk1);
  if v_rk1 is distinct from v_rk0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_role', 'wears', v_rk0, 'would', v_rk1)); end if;
  -- (3) TWO HANDS (hr_apply's rule on the worn set): a two-handed weapon wears no off-hand.
  if exists (select 1 from public.hr_items i where i.item_id = v_after->>'weapon' and i.two_handed) and v_after ? 'shield' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'two_handed', 'equip_slot', 'shield')); end if;
  -- (4) MAX HEALTH AND MANA NEVER FALL (hr_vitals_of counts the heavy and the light pieces worn; the engine holds both raise-only in a hunt).
  select count(*) filter (where i.armour_weight = 'heavy')::int, count(*) filter (where i.armour_weight = 'light')::int into v_h0, v_l0
    from jsonb_each_text(v_base) w join public.hr_items i on i.item_id = w.value;
  select count(*) filter (where i.armour_weight = 'heavy')::int, count(*) filter (where i.armour_weight = 'light')::int into v_h1, v_l1
    from jsonb_each_text(v_after) w join public.hr_items i on i.item_id = w.value;
  if v_h1 < v_h0 or v_l1 < v_l0 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'hunt_vitals',
                                                     'lost', case when v_h1 < v_h0 then 'health' else 'mana' end)); end if;

  -- THE BAG: every piece named is one unit of this hero's own bag, read under its row lock (the ownership check; never Storage).
  for v_item, v_need in select e.value #>> '{}', count(*) from jsonb_each(v_ops) e where jsonb_typeof(e.value) = 'string'
                         group by 1 order by 1 loop
    select qty into v_have from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item for update;
    if coalesce(v_have, 0) < v_need then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'insufficient_item',
                                                       'item_id', v_item, 'have', coalesce(v_have, 0), 'need', v_need)); end if;
  end loop;

  -- THE MOVE. Each piece leaves the bag now and waits on its pending line until the seed horizon, the instant every lever pulled now counts
  -- from (hr_hunt_lever_at), rounded UP to the hunt's whole millisecond as a carry's is (1129-carry-horizon.sql). The session's carry_at
  -- takes the earliest, so the edge cuts the window there and the piece goes on at its first swing on both doors.
  v_at := public.hr_hunt_lever_at(v_uid, p_slot);
  v_at := date_trunc('milliseconds', v_at) + case when v_at > date_trunc('milliseconds', v_at) then interval '1 millisecond' else interval '0' end;
  for v_item, v_need in select e.value #>> '{}', count(*) from jsonb_each(v_ops) e where jsonb_typeof(e.value) = 'string'
                         group by 1 order by 1 loop
    -- (the stack was read under its lock above and holds at least v_need: a stack of exactly that many leaves whole)
    delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty <= v_need;
    if not found then
      update public.player_inventory set qty = qty - v_need where user_id = v_uid and slot = p_slot and item_id = v_item;
    end if;
  end loop;
  insert into public.hunt_equip_pending (session_id, user_id, slot, equip_slot, item_id, lands_at, intent_id)
    select v_s.id, v_uid, p_slot, e.key, e.value #>> '{}', v_at, p_idem from jsonb_each(v_ops) e order by e.key;
  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, meta)
    values (v_uid, p_slot, 'equip', c_verb, 0, 0, 0, 0,
            jsonb_build_object('side', 'pending', 'session', v_s.id, 'lands_at', v_at,
              'ops', (select jsonb_agg(jsonb_build_object('slot', e.key, 'item', e.value, 'was', v_base->e.key) order by e.key) from jsonb_each(v_ops) e)));
  update public.hunt_sessions set carry_at = least(coalesce(carry_at, v_at), v_at), version = version + 1 where id = v_s.id;
  update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = p_slot;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb, jsonb_build_object('ok', true, 'lands_at', v_at, 'ops', v_ops), now())
    on conflict (user_id, intent_id) do nothing;
  -- RULE 11: the answer IS the hero's envelope (the bag without the pieces, the `hunt_equip` section listing them).
  return public.hr_state_of(v_uid, p_slot);
end $fn$;
comment on function public.hr_hunt_equip(integer, jsonb, uuid) is '1175-hunt-equip.sql (Tyler 2026-12-06): a hunting hero puts on pieces from its own bag, armor freely and the weapon only for one of its type (role, range, ammo and max HP/mana never fall); each leaves the bag now and goes on at the seed horizon (hunt_equip_pending, hr_hunt_carry_land). Answers the hero''s envelope.';
revoke all on function public.hr_hunt_equip(integer, jsonb, uuid) from public, anon, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_hunt_equip(integer, jsonb, uuid) from %I', v_role); end if;
  end loop;
end $mig$;
grant execute on function public.hr_hunt_equip(integer, jsonb, uuid) to authenticated;
delete from public.hr_client_rpc_baseline where proname = 'hr_hunt_equip' and grantee = 'authenticated';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_hunt_equip', 'p_slot integer, p_ops jsonb, p_idem uuid', 'authenticated',
   'added 1175-hunt-equip (Tyler 2026-12-06): a hunting hero puts on pieces from its own bag (slot -> item; the off-hand comes off only beside a two-handed weapon); armor freely, the weapon only for one of its type, role, ammo and max HP/mana never fall; catalogue, Level and stock under lock; leaves the bag now, goes on at the seed horizon; journalled; answers the envelope (rule 11); one key moves once');

-- ── §4 THE SECTION ───────────────────────────────────────────────────────────
create or replace function public.hr_hunt_equip_view(p_user uuid, p_slot int)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- HUNT-EQUIP (1175-hunt-equip.sql): the pieces this hero put on in its hunt that have not gone on yet, each with the instant it does
  -- (the seed horizon at the press); null with none. plpgsql, not sql: hr_state_of reads every section every envelope, and PostgreSQL 17
  -- plans a SET-clause SQL body again on every call (tests/settle-budget.mjs SB-3).
  return (select case when count(*) = 0 then null
                      else jsonb_build_object('pending', jsonb_agg(jsonb_build_object('equip_slot', p.equip_slot, 'item', p.item_id,
                             'lands_at_ms', ceil(extract(epoch from p.lands_at) * 1000)::bigint) order by p.equip_slot)) end
            from public.hunt_equip_pending p where p.user_id = p_user and p.slot = p_slot);
end $fn$;
revoke all on function public.hr_hunt_equip_view(uuid, integer) from public, anon, authenticated, service_role;
insert into public.hr_state_sections (key, fn, note) values
  ('hunt_equip', 'hr_hunt_equip_view', '1175-hunt-equip.sql: the pieces a hunting hero put on that go on at the seed horizon, { pending: [{ equip_slot, item, lands_at_ms }] } or null')
  on conflict (key) do update set fn = excluded.fn, note = excluded.note;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────
-- (a) grants: the verb is authenticated's alone, the view and the trigger nobody's; the table has RLS and no client write; the section and
--     the trigger are in place; grant hygiene.
-- (b) THE RULES, each refusal moving nothing: another weapon type, the shield that makes a tank, heavy armor for light, a take-off alone,
--     the ammo slot, a piece the bag lacks.
-- (c) THE PRESS: a sword for a sword and a heavy helm into an empty slot leave the bag at once, the worn set unchanged, two pending lines
--     at the seed horizon, carry_at set, the section lists both, the answer is the envelope; the same key again moves nothing; the slot
--     on its way refuses a second piece (equip_pending).
-- (d) THE LANDING: the session settled to lands_at puts both on; the old sword is back in the bag, the lines are gone, carry_at is null,
--     one hunt_equip_land row. Units are conserved at every step.
-- (e) AN END FIRST: a piece on its way comes home to the bag whole when the session ends before it lands.
do $$
declare
  c_u    constant uuid := '000000c0-0000-4000-a000-0000a2e51175';
  k      constant text := '000000c0-0000-4000-b000-00000011750';
  c_hunt constant text := 'mill_cellar';
  c_food constant text := 'cooked_shrimp';
  v jsonb; v_sid uuid; v_at timestamptz; v_n int;
  units  constant text := $q$select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)
                               + (select count(*) from public.player_equipment where user_id = $1 and slot = 0 and item_id = $2)
                               + (select count(*) from public.hunt_equip_pending where user_id = $1 and slot = 0 and item_id = $2)$q$;
  v_units int;
begin
  -- (a)
  if not has_function_privilege('authenticated', 'public.hr_hunt_equip(integer,jsonb,uuid)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_equip(integer,jsonb,uuid)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_equip_view(uuid,integer)', 'execute')
     or has_function_privilege('anon', 'public.hr_hunt_equip_view(uuid,integer)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_hunt_carry_land()', 'execute') then
    raise exception 'hunt-equip §5(a): a grant is wrong'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.hunt_equip_pending'::regclass)
     or has_table_privilege('authenticated', 'public.hunt_equip_pending', 'insert') or has_table_privilege('authenticated', 'public.hunt_equip_pending', 'update')
     or has_table_privilege('authenticated', 'public.hunt_equip_pending', 'delete') or has_table_privilege('anon', 'public.hunt_equip_pending', 'select') then
    raise exception 'hunt-equip §5(a): hunt_equip_pending is client-writable or has no RLS'; end if;
  if (select fn from public.hr_state_sections where key = 'hunt_equip') is distinct from 'hr_hunt_equip_view'
     or not exists (select 1 from pg_trigger where tgname = 'hunt_sessions_carry_land' and tgrelid = 'public.hunt_sessions'::regclass and not tgisinternal)
     or not exists (select 1 from public.hr_client_rpc_baseline where proname = 'hr_hunt_equip' and grantee = 'authenticated') then
    raise exception 'hunt-equip §5(a): the section, the landing trigger or the baseline row is missing'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if not exists (select 1 from public.hr_hunt_grounds where hunt_id = c_hunt) or not exists (select 1 from public.hr_hunt_supplies where item_id = c_food)
     or (select weapon_type from public.hr_hunt_weapons where item_id = 'bronze_sword') is distinct from 'sword'
     or (select weapon_type from public.hr_hunt_weapons where item_id = 'practice_bow') is distinct from 'ranged'
     or not exists (select 1 from public.hr_hunt_shields where item_id = 'practice_shield')
     or (select armour_weight from public.hr_items where item_id = 'bronze_platebody') is distinct from 'heavy'
     or (select armour_weight from public.hr_items where item_id = 'apprentice_body') is distinct from 'light'
     or (select armour_weight from public.hr_items where item_id = 'bronze_helm') is distinct from 'heavy' then
    raise exception 'hunt-equip §5: a catalogue row this check reads moved'; end if;
  begin
    update public.hr_hunt_config set enabled = true where id;
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'hunt-equip §5') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-equip §5: hr_create_character refused: %', v; end if;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_u;
    delete from public.player_inventory where user_id = c_u;
    delete from public.player_equipment where user_id = c_u;
    insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (c_u, 0, 'weapon', 'practice_sword'), (c_u, 0, 'body', 'bronze_platebody');
    insert into public.player_inventory (user_id, slot, item_id, qty) values
      (c_u, 0, c_food, 20), (c_u, 0, 'bronze_sword', 1), (c_u, 0, 'practice_bow', 1), (c_u, 0, 'practice_shield', 1),
      (c_u, 0, 'apprentice_body', 1), (c_u, 0, 'bronze_helm', 1);
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_hunt_equip(0, '{"helmet":"bronze_helm"}'::jsonb, (k || '1')::uuid);
    if v->>'error' is distinct from 'no_hunt' then raise exception 'hunt-equip §5(b): a hero in town was answered %', v; end if;
    v := public.hr_hunt_enter(0, c_hunt, jsonb_build_array(jsonb_build_object('item', c_food, 'qty', 20)), 0, null, (k || '2')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'hunt-equip §5: the probe could not enter: %', v; end if;
    v_sid := (v->'session'->>'id')::uuid;
    -- (b)
    v := public.hr_hunt_equip(0, '{"weapon":"practice_bow"}'::jsonb, (k || '3')::uuid);
    if v->>'error' is distinct from 'hunt_weapon_type' or v->>'wears' is distinct from 'sword' then raise exception 'hunt-equip §5(b): a bow for a sword answered %', v; end if;
    v := public.hr_hunt_equip(0, '{"shield":"practice_shield"}'::jsonb, (k || '4')::uuid);
    if v->>'error' is distinct from 'hunt_role' or v->>'would' is distinct from 'shield' then raise exception 'hunt-equip §5(b): a shield beside a lone sword answered %', v; end if;
    v := public.hr_hunt_equip(0, '{"body":"apprentice_body"}'::jsonb, (k || '5')::uuid);
    if v->>'error' is distinct from 'hunt_vitals' or v->>'lost' is distinct from 'health' then raise exception 'hunt-equip §5(b): light for heavy answered %', v; end if;
    v := public.hr_hunt_equip(0, '{"body":null}'::jsonb, (k || '6')::uuid);
    if v->>'error' is distinct from 'hunt_take_off' then raise exception 'hunt-equip §5(b): a take-off answered %', v; end if;
    v := public.hr_hunt_equip(0, '{"ammo":"bronze_arrows"}'::jsonb, (k || '7')::uuid);
    if v->>'error' is distinct from 'hunt_ammo' then raise exception 'hunt-equip §5(b): the ammo slot answered %', v; end if;
    v := public.hr_hunt_equip(0, '{"weapon":"iron_sword"}'::jsonb, (k || '8')::uuid);
    if v->>'error' is distinct from 'requirement_not_met' then raise exception 'hunt-equip §5(b): a Level 10 sword on a Level 1 hero answered %', v; end if;
    delete from public.player_inventory where user_id = c_u and item_id = 'bronze_helm';
    v := public.hr_hunt_equip(0, '{"helmet":"bronze_helm"}'::jsonb, (k || '9')::uuid);
    if v->>'error' is distinct from 'insufficient_item' then raise exception 'hunt-equip §5(b): a helm the bag lacks answered %', v; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, 'bronze_helm', 1);
    if exists (select 1 from public.hunt_equip_pending where user_id = c_u)
       or (select item_id from public.player_equipment where user_id = c_u and equip_slot = 'weapon') is distinct from 'practice_sword'
       or exists (select 1 from public.player_ledger where user_id = c_u and kind = 'equip') then
      raise exception 'hunt-equip §5(b): a refusal moved something'; end if;
    -- (c)
    execute units into v_units using c_u, 'practice_sword';
    if v_units <> 1 then raise exception 'hunt-equip §5(c): CONTROL: % practice swords before the press', v_units; end if;
    v := public.hr_hunt_equip(0, '{"weapon":"bronze_sword","helmet":"bronze_helm"}'::jsonb, (k || 'a')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or v ? 'replayed' or v->'equipment'->>'weapon' is distinct from 'practice_sword'
       or v->'inventory' ? 'bronze_sword' or v->'inventory' ? 'bronze_helm' or jsonb_array_length(v->'hunt_equip'->'pending') <> 2 then
      raise exception 'hunt-equip §5(c): the press answered %', left(v::text, 400); end if;
    select min(lands_at), count(*) into v_at, v_n from public.hunt_equip_pending where session_id = v_sid;
    if v_n <> 2 or v_at < public.hr_hunt_seed_horizon(v_sid) or (select carry_at from public.hunt_sessions where id = v_sid) is distinct from v_at
       or (select count(*) from public.player_ledger where user_id = c_u and kind = 'equip' and intent = 'hunt_equip') <> 1 then
      raise exception 'hunt-equip §5(c): the lines are % at %, carry_at %, horizon %', v_n, v_at, (select carry_at from public.hunt_sessions where id = v_sid), public.hr_hunt_seed_horizon(v_sid); end if;
    v := public.hr_hunt_equip(0, '{"weapon":"bronze_sword","helmet":"bronze_helm"}'::jsonb, (k || 'a')::uuid);
    if coalesce(v->>'replayed', '') <> 'true' or (select count(*) from public.hunt_equip_pending where session_id = v_sid) <> 2
       or (select count(*) from public.player_ledger where user_id = c_u and kind = 'equip') <> 1 then
      raise exception 'hunt-equip §5(c): the same key again answered % and moved something', left(v::text, 200); end if;
    v := public.hr_hunt_equip(0, '{"helmet":"bronze_helm"}'::jsonb, (k || 'b')::uuid);
    if v->>'error' is distinct from 'equip_pending' then raise exception 'hunt-equip §5(c): a second piece for a slot on its way answered %', v; end if;
    -- (d)
    update public.hunt_sessions set settled_to = v_at - interval '1 millisecond' where id = v_sid;
    if (select count(*) from public.hunt_equip_pending where session_id = v_sid) <> 2 then
      raise exception 'hunt-equip §5(d): a piece went on before its lands_at'; end if;
    update public.hunt_sessions set settled_to = v_at where id = v_sid;
    if exists (select 1 from public.hunt_equip_pending where session_id = v_sid)
       or (select item_id from public.player_equipment where user_id = c_u and equip_slot = 'weapon') is distinct from 'bronze_sword'
       or (select item_id from public.player_equipment where user_id = c_u and equip_slot = 'helmet') is distinct from 'bronze_helm'
       or (select qty from public.player_inventory where user_id = c_u and item_id = 'practice_sword') is distinct from 1::bigint
       or (select carry_at from public.hunt_sessions where id = v_sid) is not null
       or (select count(*) from public.player_ledger where user_id = c_u and kind = 'equip' and intent = 'hunt_equip_land') <> 1 then
      raise exception 'hunt-equip §5(d): the landing left the worn set %, the bag %',
        (select jsonb_object_agg(equip_slot, item_id) from public.player_equipment where user_id = c_u),
        (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = c_u); end if;
    execute units into v_units using c_u, 'practice_sword';
    if v_units <> 1 then raise exception 'hunt-equip §5(d): % practice swords after the landing, not 1', v_units; end if;
    execute units into v_units using c_u, 'bronze_sword';
    if v_units <> 1 then raise exception 'hunt-equip §5(d): % bronze swords after the landing, not 1', v_units; end if;
    -- (e)
    v := public.hr_hunt_equip(0, '{"weapon":"practice_sword"}'::jsonb, (k || 'c')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or exists (select 1 from public.player_inventory where user_id = c_u and item_id = 'practice_sword') then
      raise exception 'hunt-equip §5(e): the press answered %', left(v::text, 200); end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_sid;
    if exists (select 1 from public.hunt_equip_pending where session_id = v_sid)
       or (select qty from public.player_inventory where user_id = c_u and item_id = 'practice_sword') is distinct from 1::bigint
       or (select item_id from public.player_equipment where user_id = c_u and equip_slot = 'weapon') is distinct from 'bronze_sword'
       or (select count(*) from public.player_ledger where user_id = c_u and kind = 'equip' and intent = 'hunt_equip_return') <> 1 then
      raise exception 'hunt-equip §5(e): an end before the landing left the bag % and the worn weapon %',
        (select jsonb_object_agg(item_id, qty) from public.player_inventory where user_id = c_u),
        (select item_id from public.player_equipment where user_id = c_u and equip_slot = 'weapon'); end if;
    perform set_config('request.jwt.claim.sub', '', true);
    raise exception using errcode = 'HR175', message = 'hunt-equip §5 complete - rolling back';
  exception when sqlstate 'HR175' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.hunt_sessions where user_id = c_u) or exists (select 1 from public.player_state where user_id = c_u)
     or exists (select 1 from public.hunt_equip_pending where user_id = c_u) then
    raise exception 'hunt-equip §5: LEAKED a probe row'; end if;
  raise notice 'hunt-equip: a hunting hero puts on a same-type weapon and an armor piece from its bag at the seed horizon; every other swap is refused';
end $$;
