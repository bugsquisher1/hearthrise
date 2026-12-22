-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1583-ground-weekends.sql — A WEEKEND THAT FEATURES ONE GROUND: ITS RARES COME LIKELIER WHILE IT RUNS
--   (claude/project-thread-xxu6mg, 2026-12-22; MM-42, docs/design/overhaul/06-mmo-layer.md 2.5, the owner's yes of 2026-11-21;
--   docs/design/redesign/13-security-list.md S-187).
--
-- STATUS: supabase/migration-notes/1583-ground-weekends.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1582-ground-weekends-live-events-catalogue.generated.sql (the type, its three rows and the
--   shape). RESTATES ONE BODY, pinned in §0: hr_hunt_instance_read (1369-party-guide.sql's). Applied as ONE transaction by the apply tool;
--   never begin/commit here. Ends with its §4 self-check.
--
-- ── THE SWITCH ───────────────────────────────────────────────────────────────
-- `event_ground_finds` (hr_feature_switches), inserted OFF (on conflict do nothing). Off, hr_live_find_windows answers [] at its first read,
--   the calendar's section never lists a ground weekend and the announcer says nothing: every hunt rolls exactly as it does now.
--
-- ── THE RULE ─────────────────────────────────────────────────────────────────
-- WHAT. For 72 hours one ground's Rares are likelier for every hero hunting there: its Rares, its Very Rares, its Signatures and its Rare
--   band's rows, each roll's chance times the row's pm (at most the type's top, +25%, 27-5). Never a Trophy, a key, a cache, plain loot, coin
--   or XP. The engine multiplies at each kill by the kill's own combat time (src/core/live-events.js findMultFor), so a settle that lands
--   late pays the kills inside the window and no others, viewed or with the browser closed.
-- NEVER TWICE. A type that never stacks: were two rows ever on at once, the larger is listed first and the engine reads the first that holds.
-- THE SETTLE'S OWN CHECKS ARE UNTOUCHED: a Rare still needs its kill, hr_piece_rules.found_max still caps a window, an item is still at most
--   its row's count a kill, and the roller never puts the dial in the pity it writes, so hr_piece_grounds.pity_step_* still bounds it.
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- No client verb and no client value. Every input is a server row (the catalogue, the switch, the session's ground and clock). A player moves
--   it only by hunting the named ground inside the window, which is the point. A party's members each read their own switch. ON THE PRE-EA
--   SECURITY LIST (S-187): it moves how often a tradeable Rare drops.
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- One stable call a member inside the settle's own read. Off: one row of hr_live_event_types and one of hr_feature_switches. On: three catalogue
--   rows more. No write, no ledger row, no statement added to a settle.
-- EDGE: hr-accrue reads `live_finds`. Either order: an engine without it ignores the key, this body's absence reads as none.
-- CLIENT: src/shell/live-events-view.js draws the calendar's rows; none is sent while the switch is off.
-- REVERSIBLE: restate hr_hunt_instance_read from 1369-party-guide.sql, drop hr_live_find_windows, delete the switch row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PIN: the body this file was written over, or this file's own (a second apply) ──
do $mig$
declare v_src text;
begin
  if not exists (select 1 from public.hr_live_event_types where type_id = 'ground_finds' and dial = 'findPm') then
    raise exception 'PRECONDITION: apply 1582-ground-weekends-live-events-catalogue.generated.sql first'; end if;
  if to_regprocedure('public.hr_live_event_windows(text,timestamp with time zone,timestamp with time zone)') is null
     or to_regprocedure('public.hr_feature_on(text,uuid)') is null
     or to_regprocedure('public.hr_hunt_xp_windows(uuid,uuid,text,timestamp with time zone,timestamp with time zone)') is null then
    raise exception 'PRECONDITION: the live events and 1369-party-guide.sql first'; end if;
  select replace(p.prosrc, chr(13), '') into v_src from pg_proc p where p.oid = 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure;
  if md5(v_src) <> 'cb7b1defdb5753caed604470eed12302' and strpos(v_src, 'GROUND-WEEKENDS (1583-ground-weekends.sql)') = 0 then
    raise exception 'PIN: hr_hunt_instance_read is neither 1369''s image nor this file''s: md5 % - another file moved it', md5(v_src); end if;
end $mig$;

-- ── §1 THE SWITCH ────────────────────────────────────────────────────────────
insert into public.hr_feature_switches (switch_id, scope, note) values
  ('event_ground_finds', 'off', '1583-ground-weekends.sql: who a ground weekend (MM-42) is live for. Off until the owner has read the rules and played one.')
  on conflict (switch_id) do nothing;

-- ── §2 THE WINDOWS ───────────────────────────────────────────────────────────
-- One hero's ground weekend windows on one ground inside [p_from, p_to): [[from_ms, to_ms, pm]], the larger pm first, [] with none.
create or replace function public.hr_live_find_windows(p_user uuid, p_ground text, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public, pg_catalog as $fn$
begin
  -- GROUND-WEEKENDS (1583-ground-weekends.sql): hr_live_xp_windows' shape, with nothing to add up (the type never stacks).
  if p_user is null or p_ground is null or p_from is null or p_to is null or p_to <= p_from
     or not exists (select 1 from public.hr_live_event_types t where t.dial = 'findPm' and public.hr_feature_on(t.switch_id, p_user)) then
    return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_array(floor(extract(epoch from greatest(w.starts, p_from)) * 1000)::bigint,
                                       floor(extract(epoch from least(w.ends, p_to)) * 1000)::bigint, least(e.pm, t.hi))
                     order by least(e.pm, t.hi) desc, w.starts, e.event_id)
      from public.hr_live_events e
      join public.hr_live_event_types t on t.type_id = e.type_id
     cross join lateral public.hr_live_event_windows(e.event_id, p_from, p_to) w
     where t.dial = 'findPm' and e.pm > 1000 and e.scope @> array[p_ground] and public.hr_feature_on(t.switch_id, p_user)), '[]'::jsonb);
end $fn$;
revoke all on function public.hr_live_find_windows(uuid, text, timestamptz, timestamptz) from public, anon, authenticated, service_role;

-- ── §3 THE SETTLE'S READ ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.hr_hunt_instance_read(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_role text;
  v_s    public.hunt_sessions%rowtype;
  v_i    public.hunt_instances%rowtype;
begin
  -- PARTY-LEADER (2026-11-01-party-leader-density.sql): each member says whether it leads the instance's party.
  -- DENSITY-BOUNDS (2026-11-16-hunt-density-bounds.sql): every member plays the density frozen on the instance
  -- (its options.density overlaid), the one the settle bounds count; NULL (opened before the freeze) = as stored.
  -- SETTLE-COST (2027-02-02-settle-cost.sql): each member's `state` is its ENGINE INPUTS (hr_hunt_member_state),
  -- never its whole envelope: the engine reads eleven fields of it, and nine envelopes a settle were its cost.
  -- RETIRE-TIER-CHAIN (1072-retire-tier-chain.sql): no tier and no scale; off the Danger scale a member plays the ground's rows as written.
  -- TARGET-KIND (2027-04-22-target-kind.sql): RESTATED WHOLE (the two splices below folded in). Each member's options carry its own
  -- First target on this ground (options.target_kind, hunt-spawn.js heroSetup), read afresh every settle, never frozen.
  -- SESSION-MODES (2027-04-23-session-modes.sql): the instance carries the session mode the server froze at its start (session_mode),
  -- the engine's only source of it (hunt-settle.js; none, or one it has no row for, and it proposes nothing).
  -- TOWER-CLIMB (2027-04-24-tower-climb.sql): the instance carries the Burning Tower's floor whose room stands or stands next (tower_floor:
  -- hr_tower_floor_of, the server's own record), the engine's only source of it; null on every other ground.
  -- LEVER-HORIZON (1005-lever-horizon.sql): RESTATED WHOLE. The First target is the member read's (the window's setup, held past a
  -- lever inside the seed horizon), still only a kind the ground fields; its key is dropped from the session, which is byte-identical.
  -- TRAIT-PIECES (1071-trait-pieces.sql): RESTATED WHOLE (1053-lever-gates.sql's body and 1056-danger-scale.sql's splice folded in). Each
  -- member carries the pieces it wears (worn_traits, worn_signature) and what its Trait roll reads (drops); the instance whether the roll
  -- is on (trait_drops). Each is null or false while its switch is off, so the engine plays and rolls exactly what it always did.
  -- PERSONAL-LOOT (1076-personal-loot.sql): RESTATED WHOLE (1071's body with 1074-inner-flame-luck.sql's splice folded in). The instance
  -- carries its own loot rule (personal_loot: hunt_instances.personal_loot, frozen from the switch when its hunt began on its ground by the
  -- trigger hr_hunt_loot_freeze), the engine's only source of it (hunt-settle.js); false while the switch is off: every kill rolls as before.
  -- WORN-IMBUES (1077-worn-imbues.sql): RESTATED WHOLE (1076's body). Each member carries the imbuements it wears (worn_imbues:
  -- hr_worn_imbues_of, the server's own hero_worn_imbue rows on a worn piece, msLeft at its session's settled_to); the engine plays each
  -- to settled_to + msLeft, one instant on both doors. Null while the switch imbuements is off: the engine plays none, as before.
  -- SIGNATURE-DROPS (1157-signature-drops.sql): RESTATED WHOLE (1077's body with 1117-boss-room-risk.sql's splice folded in). The instance
  -- carries whether its kills roll Signatures (signature_drops: the switch signatures); false while it is off, so the engine rolls none.
  -- PARTY-GUIDE (1369-party-guide.sql): RESTATED WHOLE (1157's body). A member's Level XP windows are its session's (hr_hunt_xp_windows): the
  -- live events', and its party's Drillmaster's beside them.
  -- GROUND-WEEKENDS (1583-ground-weekends.sql): RESTATED WHOLE (1369's body). Each member carries its ground weekend's windows (live_finds).
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role') then
    raise exception 'hr_hunt_instance_read: not callable by %', v_role using errcode = '42501';
  end if;
  if p_user is null or p_slot is null then return null; end if;
  select * into v_s from public.hunt_sessions h where h.user_id = p_user and h.slot = p_slot and h.ended_at is null;
  if not found then return jsonb_build_object('open', false); end if;
  select * into v_i from public.hunt_instances i where i.id = v_s.instance_id;
  if not found then return jsonb_build_object('open', false); end if;
  return jsonb_build_object(
    'open', true,
    'instance', jsonb_build_object(
      'id', v_i.id, 'hunt', v_i.hunt_id, 'kind', v_i.kind, 'world', v_i.world, 'world_swing', v_i.world_swing,
      'density', v_i.density,
      'session_mode', v_i.session_mode,
      'tower_floor', public.hr_tower_floor_of(v_i.id),
      -- PARTY-HOLD (2026-12-08-party-hold.sql): the seat whose tank holds every lap (hunt_parties.hold_seat), null = take turns.
      'hold_seat', (select public.hr_party_hold_played(p, v_i.settled_to) from public.hunt_parties p where p.id = v_i.id and p.closed_at is null),
      -- DEPLOY-NO-FORFEIT (2026-12-11-hunt-deploy-no-forfeit.sql): the catalogue's world shape; an engine of another proposes nothing.
      'world_shape', (select jsonb_build_object('v', w.version, 's', w.shape) from public.hr_hunt_world_shape w where w.id),
      'settled_to_ms', ceil(extract(epoch from v_i.settled_to) * 1000)::bigint,
      'next_swing_at_ms', ceil(extract(epoch from v_i.next_swing_at) * 1000)::bigint,
      'enabled', coalesce((select c.enabled from public.hr_hunt_config c where c.id), false),
      -- TRAIT-PIECES (1071-trait-pieces.sql): whether this window's kills roll Traits (the switch trait_drops; hunt-settle.js traitDropsOf).
      'trait_drops', public.hr_flag_on('trait_drops'),
      -- SIGNATURE-DROPS (1157-signature-drops.sql): whether this window's kills roll Signatures (the switch signatures; hunt-settle.js
      -- signatureDropsOf).
      'signature_drops', public.hr_flag_on('signatures'),
      -- INNER-FLAME (1074-inner-flame-luck.sql): the Remains items the company fires burn (hr_flame_fuel), null while the switch inner_flame
      -- is off (hunt-settle.js flameDropsOf): the edge names each one a hero picks up only then, and only these. TRADE-SPARE (lane/sig-flame,
      -- the Coordinator's playtest: Keep full burned the Bones a rune job needs): a Remains a trade recipe makes things from (hr_trade_recipes
      -- inputs: Bones, Big Bones, Grave Dust) never goes on the fire by the stoke rule; the Hearth's Burn (hr_flame_burn) still takes it by hand.
      'flame', case when public.hr_flag_on('inner_flame') then (select coalesce(jsonb_agg(f.item_id order by f.item_id), '[]'::jsonb) from public.hr_flame_fuel f
                                                                where not exists (select 1 from public.hr_trade_recipes r where r.inputs ? f.item_id)) end,
      -- PERSONAL-LOOT (1076-personal-loot.sql): whether this instance's kills roll personal loot (its frozen rule; hunt-settle.js personalLoot).
      'personal_loot', v_i.personal_loot,
      -- THE INSTANCE'S KEYED SEED SECRET (hunt-seed.js): reachable by the engine only.
      'secret', public.hr_seed(null, 0, 'hunt:' || v_i.id::text)::text),
    'members', coalesce((select jsonb_agg(jsonb_build_object(
                 'user', h.user_id, 'slot', h.slot, 'seat', h.seat, 'unit_id', h.unit_id,
                 -- LEAVE-TOGETHER (2026-12-18-party-leave-together.sql): the member's own box (combat-sim.js cascadeFrom).
                 'leave_together', public.hr_party_leave_together_of(h.user_id, h.slot, v_i.id),
                 -- KICKED: still hunting in its party's instance but no longer seated in that party: only the leader's
                 -- hr_hunt_party_kick does that (Leave party and Disband refuse while hunting, the sweep skips
                 -- hunters). Its end sends nobody home (Coordinator ruling 2026-10-23).
                 'kicked', exists (select 1 from public.hunt_parties p where p.id = v_i.id)
                           and not exists (select 1 from public.hunt_party_members pm
                                            where pm.party_id = v_i.id and pm.user_id = h.user_id and pm.slot = h.slot),
                 -- THE PARTY LEADER (hunt_parties.leader_*; a party instance's id is its party's): its density sets the pull.
                 'leads', exists (select 1 from public.hunt_parties p where p.id = v_i.id and p.closed_at is null
                                    and p.leader_user = h.user_id and p.leader_slot = h.slot),
                 'session', case when v_i.density is null then mr.r
                                 else jsonb_set(mr.r, '{options}', coalesce(mr.r->'options', '{}'::jsonb) || jsonb_build_object('density', v_i.density)
                                   -- DANGER-SCALE (1056-danger-scale.sql): the stance and start step the instance froze, null on a tier hunt (overlaid last)
                                   -- BOSS-ROOM-RISK (1117-boss-room-risk.sql): a boss room's frozen Risk, its step null
                                   || jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)) end,
                 -- LIVE-EVENTS (2027-03-22-live-events.sql): the member's own Level XP windows from the instance's clock to an hour past now
                 -- (hr_live_xp_windows: its switches, its ground, summed and capped); [] when none, so the engine sets no hook.
                 'live_xp', public.hr_hunt_xp_windows(h.id, h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
                 -- GROUND-WEEKENDS (1583-ground-weekends.sql): how much likelier this hero's Rares are here, the same windows (hr_live_find_windows);
                 -- [] when none, so the engine sets no hook.
                 'live_finds', public.hr_live_find_windows(h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
                 -- BOSS-DAILY (2027-04-25-boss-daily.sql): in a keyed hall, whether this hero's daily prize is still to take today
                 -- (hr_boss_prize_left: no player_boss_loot_day row of today's); null on every other hunt. The engine rolls only on true.
                 'prize_left', public.hr_boss_prize_left(h.user_id, h.slot, v_i.hunt_id),
                 -- ...and whether that roll is this hero's FIRST on the boss, ever (hr_boss_prize_first): the engine makes it a sure one.
                 'prize_first', public.hr_boss_prize_first(h.user_id, h.slot, v_i.hunt_id),
                 -- TRAIT-PIECES (1071-trait-pieces.sql): the Traits of the pieces this hero wears ([{ id, rank }]) and the Signature of the first
                 -- one it put on, the server's own rows only; and what its Trait roll reads at this window's start (pity, luck). Null while dark.
                 'worn_traits', public.hr_worn_traits_of(h.user_id, h.slot),
                 'worn_signature', public.hr_worn_signature_of(h.user_id, h.slot),
                 -- WORN-IMBUES (1077-worn-imbues.sql): the imbuements this hero wears ([{ id, band, msLeft }], hr_worn_imbues_of). Null while dark.
                 'worn_imbues', public.hr_worn_imbues_of(h.user_id, h.slot),
                 'drops', public.hr_trait_drops_of(h.user_id, h.slot),
                 'state', public.hr_hunt_member_state(h.user_id, h.slot))
                 order by h.user_id, h.slot)
               from public.hunt_sessions h cross join lateral (select public.hr_hunt_member_read(h) as r0 offset 0) m0
               -- TARGET-KIND: the member's OWN First target on this ground (LEVER-HORIZON: the window's, from the member read), only a kind
               -- the catalogue holds there; none, no key. Any options.target_kind is dropped first (hr_action_set_options refuses the key;
               -- this read does not lean on that alone), and so is the member read's own target_kind key.
               cross join lateral (select jsonb_set(m0.r0 - 'target_kind', '{options}', (coalesce(m0.r0->'options', '{}'::jsonb) - 'target_kind') || coalesce(
                   (select jsonb_build_object('target_kind', g.monster_id) from public.hr_hunt_ground_spawns g
                     where g.hunt_id = v_i.hunt_id and g.monster_id = m0.r0->>'target_kind'), '{}'::jsonb)) as r offset 0) mr
              where h.instance_id = v_i.id and h.ended_at is null), '[]'::jsonb),
    'now_ms', floor(extract(epoch from now()) * 1000)::bigint);
end $function$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ──────
-- (a) no client role, nor the engine directly, reaches the new function; the engine keeps the read; the switch exists
-- (b) on: the named ground pays its pm inside the window and nothing outside it; another ground, an account not on the switch and an off
--     switch read []; two rows on at once list the larger first and never a sum
-- (c) a real hunt on the ground: the settle's read hands the member those windows, and [] with the switch off
do $chk$
declare
  c_a constant uuid := '00000000-0000-4000-a000-000000158301';
  c_b constant uuid := '00000000-0000-4000-a000-000000158302';
  v_now timestamptz := date_trunc('second', now()); v jsonb; v_w jsonb; v_r text;
  c_sig constant text := 'public.hr_live_find_windows(uuid,text,timestamp with time zone,timestamp with time zone)';
begin
  foreach v_r in array array['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_r) and has_function_privilege(v_r, c_sig::regprocedure, 'execute') then
      raise exception 'ground-weekends §4(a): % reaches hr_live_find_windows', v_r; end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'hr_engine')
     and not has_function_privilege('hr_engine', 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure, 'execute') then
    raise exception 'ground-weekends §4(a): the engine lost hr_hunt_instance_read'; end if;
  if not exists (select 1 from public.hr_feature_switches where switch_id = 'event_ground_finds') then
    raise exception 'ground-weekends §4(a): the switch row is missing'; end if;

  begin
    insert into auth.users (id) values (c_a), (c_b) on conflict (id) do nothing;
    update public.hr_live_events set first_at = v_now - interval '1 hour', hours = 2, every_days = null where event_id = 'glade_weekend';
    update public.hr_live_events set first_at = v_now + interval '300 days', every_days = null where event_id in ('bellstone_weekend', 'warrens_weekend');
    update public.hr_feature_switches set scope = 'accounts', accounts = array[c_a] where switch_id = 'event_ground_finds';
    v_w := jsonb_build_array(jsonb_build_array(floor(extract(epoch from v_now - interval '1 hour') * 1000)::bigint,
                                               floor(extract(epoch from v_now + interval '1 hour') * 1000)::bigint, 1250));
    v := public.hr_live_find_windows(c_a, 'mosslight_glade', v_now - interval '3 hours', v_now + interval '3 hours');
    if v is distinct from v_w then raise exception 'ground-weekends §4(b): the window reads %, want %', v, v_w; end if;
    if public.hr_live_find_windows(c_a, 'mosslight_glade', v_now + interval '1 hour', v_now + interval '3 hours') <> '[]'::jsonb
       or public.hr_live_find_windows(c_a, 'coppercap_warrens', v_now - interval '3 hours', v_now + interval '3 hours') <> '[]'::jsonb
       or public.hr_live_find_windows(c_b, 'mosslight_glade', v_now - interval '3 hours', v_now + interval '3 hours') <> '[]'::jsonb then
      raise exception 'ground-weekends §4(b): it pays past its window, on another ground or for an account it is not on for'; end if;
    update public.hr_live_events set first_at = v_now - interval '30 minutes', hours = 1, every_days = null, scope = array['mosslight_glade'], pm = 1100
     where event_id = 'warrens_weekend';
    v := public.hr_live_find_windows(c_a, 'mosslight_glade', v_now - interval '3 hours', v_now + interval '3 hours');
    if jsonb_array_length(v) <> 2 or v->0 is distinct from v_w->0 or (v->1->>2)::int <> 1100 then
      raise exception 'ground-weekends §4(b): two rows on at once read %', v; end if;
    update public.hr_live_events set first_at = v_now + interval '300 days' where event_id = 'warrens_weekend';

    -- (c)
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    insert into public.profiles (id, display_name) values (c_a, 'Probe Weekend') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'ground-weekends probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'ground-weekends: hr_create_character refused: %', v; end if;
    insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
      values (c_a, 0, 'mosslight_glade', v_now - interval '10 minutes', v_now - interval '10 minutes', v_now - interval '5 minutes', v_now - interval '5 minutes');
    v := public.hr_hunt_instance_read(c_a, 0)->'members'->0->'live_finds';
    if jsonb_array_length(v) is distinct from 1 or (v->0->>2)::int is distinct from 1250 or v->0->1 is distinct from v_w->0->1 then
      raise exception 'ground-weekends §4(c): the engine is handed %', v; end if;
    update public.hr_feature_switches set scope = 'off' where switch_id = 'event_ground_finds';
    if public.hr_hunt_instance_read(c_a, 0)->'members'->0->'live_finds' is distinct from '[]'::jsonb then
      raise exception 'ground-weekends §4(c): a switch off still hands the engine a window'; end if;
    raise exception using errcode = 'HR583', message = 'ground-weekends self-check complete - rolling back';
  exception when sqlstate 'HR583' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b)) then raise exception 'ground-weekends: a probe account leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'ground-weekends: one ground, its window, its switch, never a sum, handed to the settle; all green';
end $chk$;
