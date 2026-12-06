-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1157-signature-drops.sql — THE SIGNATURE DROP LANDS ON THE SERVER: the settle's land proves a found Signature against
--   the server's own catalogue and journal, and the read tells the engine whether Signatures roll (lane/cloud-signatures-drop, systems,
--   2026-12-05; 20-v030-the-roads.md 1.3 the 23, 21-flame-temper-imbue-loot.md D-5, 13-security-list.md S-41).
--
-- STATUS: supabase/migration-notes/1157-signature-drops.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1156-signature-drops-catalogue.generated.sql (hr_signature_drops, the
--   rules it reads), 1071-trait-pieces.sql (the land it restates, the table it writes), 1117-boss-room-risk.sql (the read it restates) and
--   1136-arm-traits.sql; before 1158-arm-signatures.sql (the switch). Applied as ONE transaction by the apply tool; never begin/commit here.
--   Ends with its §4 self-check.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_hunt_instance_read (RESTATED WHOLE: the image §0 pins, 1077's body with 1117's splice folded in, this file's lines SIGNATURE-DROPS;
--   tests/patch-chain-guard.mjs: its chain was two splices deep): the instance carries `signature_drops`, the switch `signatures`
--   (hr_flag_on), so the edge hands the engine a Signature roll only while it is on (hunt-settle.js signatureDropsOf).
-- hr_trait_pieces_land (RESTATED WHOLE: 1071's body, this file's lines SIGNATURE-DROPS): a member's `traits.found` may carry a piece of
--   rarity 'signature' { rarity, signature, slot, base, ground, mon, step, depth, il, at_ms, kill } (hunt-settle.js traitsFor). Each is proved
--   under every lock the settle holds, after the member's own half landed, and refused whole on any breach (HR000, counted on that seat):
--     dark            signatures_dark (the switch is off); a window that found only Signatures and moved no pity is the signatures
--                     switch's alone, so it lands with trait_drops off; anything else carrying traits with trait_drops off is traits_dark
--     shape           bad_traits (keys, types)
--     count           traits_over (every piece, Trait or Signature, against the journalled kills: one piece a kill a hero)
--     the Signature   piece_signature (no row of hr_signature_drops: not a Signature that drops, the 23 less the Chest's three), piece_home
--                     (its row's hunt is not this instance's, its monster is not the one the piece names, or the piece's ground is not the
--                     row's), piece_base (the slot, the base or the item Level is not the row's), piece_when (its kill outside the window),
--                     piece_kill (the member's journal names fewer kills of that monster this window, meta.km, than the window's pieces
--                     from it), on the scale: signature_ground (the window is not on the scale), piece_where (its step past the window's
--                     ceiling), piece_depth (not the server's reading of the step); in a keyed hall: piece_prize (no prize claim, a day
--                     this settle did not stamp, or a second hall Signature in one window), piece_where (step 0, depth 1 there);
--                     piece_twice (the same kill twice: trait_pieces_kill_once, Trait or Signature)
--   then inserts each (traits [], signature set, hunt_id the row's) and journals ONE player_ledger row a piece (kind 'trait', intent
--   'signature_piece', item_id the base, no gold, no stack quantity). No pity (the designer's rule: src/core/signature-roll.js). The answer's
--   `found` names it (the drop moment). Every Trait rule is 1071's, word for word.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The land runs inside hr_hunt_apply_instance's one subtransaction under the instance lock and every member's hr_hunt_lock, so a piece moves
-- with its window or not at all; a replay stops at the world CAS; the kill key's UNIQUE is the second fence. The hall's day stamp is read in
-- the same transaction that wrote it (player_boss_loot_day.at = now(), this settle's), so a stamp from another settle proves nothing.
-- A second apply finds both bodies at their own image (the markers) and restates the same text: byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA (ON THE PRE-EA SECURITY LIST: 13-security-list.md S-41) ──
-- A Signature is tradeable value (the market's top). No client verb, grant or table is added. The edge proposes; Postgres re-proves every
-- property a Signature states against hr_signature_drops and the member's own journal (which monster it killed, how many), the window and
-- its ceiling, and the hall's prize stamp. What it cannot re-prove is the dice (the server-only `n:<unit>` stream): the trust every other
-- drop rests on.
--
-- ── COST (100x: 2,000 accounts x 4 heroes x 12 h) ────────────────────────────
-- Read: one hr_flag_on more an instance read. Land: nothing more unless a member carries a Signature: a Signature every ~45 / k hunted
-- hours a hero on a ground with k homes (four on most), so ~8,500 piece rows and ~8,500 ledger rows a day at 96,000 hero-hours, ~300 B
-- a piece: ~2.5 MB a day, every row a value object (never a tick or a kill). Each costs one catalogue probe by key.
--
-- EDGE: hr-accrue (hunt-settle.js signatureDropsOf, traitsFor; src/core/signature-roll.js). An older edge reads no signature_drops and
--   proposes no Signature; this edge on an older read rolls none. Either order is safe while the switch is off; the edge carrying this
--   lane must be live BEFORE 1158-arm-signatures.sql lights it.
-- REVERSIBLE: restate hr_trait_pieces_land from 1071's body and hr_hunt_instance_read from the image §0 pins, less this file's lines.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.hr_signature_drops') is null then
    raise exception 'PRECONDITION: 1156-signature-drops-catalogue.generated.sql first (hr_signature_drops)'; end if;
  if to_regclass('public.trait_pieces') is null or to_regclass('public.player_boss_loot_day') is null
     or to_regprocedure('public.hr_piece_depth_of(text,integer)') is null or not exists (select 1 from public.hr_flags where key = 'signatures') then
    raise exception 'PRECONDITION: 1071-trait-pieces.sql and 2027-04-25-boss-daily.sql first (trait_pieces, player_boss_loot_day, the signatures switch)'; end if;
  for r in select * from (values
    ('public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)', '828c66edf8e6560c6052ec8f02f2b32e'),
    ('public.hr_hunt_instance_read(uuid,integer)', '2e5d08fc525e5f5a5ed8dc6d7571a4cf')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('SIGNATURE-DROPS (1157-signature-drops.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE READ, RESTATED WHOLE (the image §0 pins; this file's lines: SIGNATURE-DROPS): the instance says whether Signatures roll ──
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
                 'live_xp', public.hr_live_xp_windows(h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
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

-- ── §2 THE LAND, RESTATED WHOLE (1071's body; this file's lines: SIGNATURE-DROPS) ──
create or replace function public.hr_trait_pieces_land(p_hunt text, p_user uuid, p_slot int, p_session uuid, p_instance uuid,
                                                       p_traits jsonb, p_meta jsonb, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  r       public.hr_piece_rules%rowtype;
  g       public.hr_piece_grounds%rowtype;
  s       public.hr_signature_drops%rowtype;
  v_gid   text;
  v_win   jsonb;
  v_hi    bigint;
  v_kills bigint;
  v_n     int;
  v_named int;
  v_from  bigint; v_to bigint;
  v_pc    jsonb; v_tr jsonb;
  v_step  int; v_depth int; v_top int; v_rank int; v_at bigint; v_kill int;
  v_t     public.hr_piece_traits%rowtype; v_t1 public.hr_piece_traits%rowtype;
  v_ids   text[];
  v_id    uuid;
  v_out   jsonb := '[]'::jsonb;
  v_found text[] := '{}';
  v_mons  jsonb := '{}'::jsonb;
  v_halls int := 0;
  v_rar   text; v_before bigint; v_after bigint; v_pstep bigint;
  c_piece_keys constant text[] := array['rarity', 'slot', 'base', 'traits', 'ground', 'step', 'depth', 'il', 'at_ms', 'kill'];
  c_named_keys constant text[] := array['rarity', 'signature', 'slot', 'base', 'ground', 'mon', 'step', 'depth', 'il', 'at_ms', 'kill'];
  c_num constant text := '^[0-9]{1,15}$';
begin
  -- TRAIT-PIECES (1071-trait-pieces.sql): what this member's kills made this window, re-proved against the server's catalogue, clocks and
  -- the kill bound hr_hunt_apply_member already held its journal to, then written once. Any breach refuses the whole settle (hr_reject).
  -- SIGNATURE-DROPS (1157-signature-drops.sql): RESTATED WHOLE (1071's body). A piece of rarity 'signature' is proved against the server's
  -- hr_signature_drops and the member's journal (which monster its kills were); a window that found only Signatures and moved no pity is
  -- the `signatures` switch's alone, every other `traits` is trait_drops' as before.
  v_named := case when jsonb_typeof(p_traits) = 'object' and jsonb_typeof(p_traits->'found') = 'array'
                  then (select count(*)::int from jsonb_array_elements(p_traits->'found') e where e.value->>'rarity' = 'signature') else 0 end;
  if not (case when v_named > 0 then v_named = jsonb_array_length(p_traits->'found') and coalesce(p_traits->'pity' = '{}'::jsonb, false) else false end) then
    if not public.hr_flag_on('trait_drops') then perform public.hr_reject('traits_dark'); end if;
  end if;
  if v_named > 0 and not public.hr_flag_on('signatures') then perform public.hr_reject('signatures_dark'); end if;
  if jsonb_typeof(p_traits) is distinct from 'object' or exists (select 1 from jsonb_object_keys(p_traits) k where k not in ('found', 'pity'))
     or jsonb_typeof(p_traits->'found') is distinct from 'array' or jsonb_typeof(p_traits->'pity') is distinct from 'object'
     or exists (select 1 from jsonb_object_keys(p_traits->'pity') k where k not in ('rare', 'very_rare')) then
    perform public.hr_reject('bad_traits', jsonb_build_object('why', 'shape')); end if;
  select * into r from public.hr_piece_rules where id;
  if r.id is null then perform public.hr_reject('catalogue_missing', jsonb_build_object('what', 'hr_piece_rules')); end if;
  -- THE COUNT: one piece a kill at most (trait-roll.js rollKillFor ends a kill's roll on a hit; signature-roll.js rolls no Signature for a
  -- hero whose Trait roll hit that kill), and the fuse
  v_kills := case when jsonb_typeof(p_meta->'kills') = 'number' and (p_meta->>'kills') ~ '^[0-9]{1,9}$' then (p_meta->>'kills')::bigint else 0 end;
  v_n := jsonb_array_length(p_traits->'found');
  if v_n > v_kills or v_n > r.found_max then
    perform public.hr_reject('traits_over', jsonb_build_object('found', v_n, 'kills', v_kills, 'max', r.found_max)); end if;
  -- THE GROUND: the instance's own, one the catalogue rolls a rank on, and this window on the scale (hr_danger_prove's proof of it); a
  -- Signature's ground is its own row's, proved below
  select hg.ground_id into v_gid from public.hr_hunt_grounds hg where hg.hunt_id = p_hunt;
  select * into g from public.hr_piece_grounds tg where tg.hunt_id = v_gid;
  v_win := nullif(current_setting('hr.danger_window', true), '')::jsonb;
  if v_n - v_named > 0 and (g.hunt_id is null or g.max_rank < 1 or v_win is null or v_win ? 'tier' or jsonb_typeof(v_win->'hi') <> 'number') then
    perform public.hr_reject('traits_ground', jsonb_build_object('hunt', p_hunt, 'ground', v_gid, 'max_rank', g.max_rank, 'window', v_win)); end if;
  v_hi := (v_win->>'hi')::bigint;
  v_from := floor(extract(epoch from p_from) * 1000)::bigint;
  v_to := ceil(extract(epoch from p_to) * 1000)::bigint;
  for v_pc in select e.value from jsonb_array_elements(p_traits->'found') e loop
    -- SIGNATURE-DROPS (1157-signature-drops.sql): A SIGNATURE, proved against its catalogue row and the member's own journal
    if jsonb_typeof(v_pc) = 'object' and v_pc->>'rarity' = 'signature' then
      if exists (select 1 from jsonb_object_keys(v_pc) k where k <> all (c_named_keys))
         or (select count(*) from jsonb_object_keys(v_pc)) <> array_length(c_named_keys, 1)
         or jsonb_typeof(v_pc->'signature') <> 'string' or jsonb_typeof(v_pc->'slot') <> 'string' or jsonb_typeof(v_pc->'base') <> 'string'
         or jsonb_typeof(v_pc->'ground') <> 'string' or jsonb_typeof(v_pc->'mon') <> 'string'
         or jsonb_typeof(v_pc->'step') <> 'number' or (v_pc->>'step') !~ '^[0-9]{1,6}$'
         or jsonb_typeof(v_pc->'depth') <> 'number' or (v_pc->>'depth') !~ '^[0-9]{1,3}$'
         or jsonb_typeof(v_pc->'il') <> 'number' or (v_pc->>'il') !~ '^[0-9]{1,6}$'
         or jsonb_typeof(v_pc->'at_ms') <> 'number' or (v_pc->>'at_ms') !~ c_num
         or jsonb_typeof(v_pc->'kill') <> 'number' or (v_pc->>'kill') !~ '^[0-9]{1,9}$' then
        perform public.hr_reject('bad_traits', jsonb_build_object('why', 'piece', 'piece', v_pc)); end if;
      v_step := (v_pc->>'step')::int; v_at := (v_pc->>'at_ms')::bigint; v_kill := (v_pc->>'kill')::int;
      -- WHICH: a Signature that drops (the catalogue's row), on its own hunt, of its own home monster, as the piece its row says
      s := null;
      select * into s from public.hr_signature_drops sd where sd.signature_id = v_pc->>'signature';
      if s.signature_id is null then perform public.hr_reject('piece_signature', jsonb_build_object('signature', v_pc->'signature')); end if;
      if s.hunt_id is distinct from p_hunt or v_pc->>'ground' is distinct from s.hunt_id or v_pc->>'mon' is distinct from s.monster_id then
        perform public.hr_reject('piece_home', jsonb_build_object('signature', s.signature_id, 'hunt', p_hunt, 'ground', v_pc->'ground', 'mon', v_pc->'mon')); end if;
      if v_pc->>'slot' is distinct from s.slot or v_pc->>'base' is distinct from s.base or (v_pc->>'il')::int <> s.item_level then
        perform public.hr_reject('piece_base', jsonb_build_object('signature', s.signature_id, 'slot', v_pc->'slot', 'base', v_pc->'base', 'il', v_pc->'il')); end if;
      if v_at < v_from or v_at > v_to then perform public.hr_reject('piece_when', jsonb_build_object('at_ms', v_at, 'from', v_from, 'to', v_to)); end if;
      -- THE KILL: the member's journal names at least as many kills of that monster this window as the window's pieces from it (meta.km,
      -- its sum held under the kills by hr_tally_count, the kills under the window by hr_hunt_apply_member, both in this settle)
      v_mons := jsonb_set(v_mons, array[s.monster_id], to_jsonb(coalesce((v_mons->>s.monster_id)::int, 0) + 1));
      if jsonb_typeof(p_meta->'km'->s.monster_id) is distinct from 'number' or (p_meta->'km'->>s.monster_id) !~ '^[0-9]{1,9}$'
         or (p_meta->'km'->>s.monster_id)::bigint < (v_mons->>s.monster_id)::bigint then
        perform public.hr_reject('piece_kill', jsonb_build_object('signature', s.signature_id, 'mon', s.monster_id, 'km', p_meta->'km'->s.monster_id)); end if;
      if s.hall then
        -- A KEYED HALL: with the boss's daily prize roll this member's window claims (journal.meta.prize) and THIS settle stamped (its
        -- player_boss_loot_day row written now, hr_boss_prize_take), once a window; off the scale: step 0, depth 1
        v_halls := v_halls + 1;
        if p_meta->'prize' is distinct from 'true'::jsonb or v_halls > 1
           or not exists (select 1 from public.player_boss_loot_day d where d.user_id = p_user and d.slot = p_slot and d.boss = s.monster_id
                           and d.day = (now() at time zone 'utc')::date and d.at = now() and d.session_id is not distinct from p_session) then
          perform public.hr_reject('piece_prize', jsonb_build_object('signature', s.signature_id, 'prize', p_meta->'prize', 'n', v_halls)); end if;
        if v_step <> 0 or (v_pc->>'depth')::int <> 1 then
          perform public.hr_reject('piece_where', jsonb_build_object('step', v_step, 'depth', v_pc->'depth', 'hall', true)); end if;
        v_depth := 1;
      else
        -- ON THE SCALE: this window, a step it could stand at, the depth the server reads from it
        if v_win is null or v_win ? 'tier' or jsonb_typeof(v_win->'hi') <> 'number' then
          perform public.hr_reject('signature_ground', jsonb_build_object('hunt', p_hunt, 'window', v_win)); end if;
        if v_step > v_hi then perform public.hr_reject('piece_where', jsonb_build_object('step', v_step, 'hi', v_hi)); end if;
        v_depth := public.hr_piece_depth_of(s.hunt_id, v_step);
        if v_depth is null or (v_pc->>'depth')::int <> v_depth then
          perform public.hr_reject('piece_depth', jsonb_build_object('step', v_step, 'depth', v_pc->'depth', 'is', v_depth)); end if;
      end if;
      -- WRITE IT, ONCE A KILL (the unique key is the kill that made it, a Trait's or a Signature's)
      begin
        insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
          values (p_user, p_slot, s.base, s.slot, s.item_level, 'signature', '[]'::jsonb, s.signature_id, s.hunt_id, v_step, v_depth, p_instance, p_session, v_kill, v_at)
          returning id into v_id;
      exception when unique_violation then
        perform public.hr_reject('piece_twice', jsonb_build_object('at_ms', v_at, 'kill', v_kill));
      end;
      -- THE JOURNAL: one row a piece (a value object, never a tick): no gold, no stack quantity
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta, session_id)
        values (p_user, p_slot, 'trait', 'signature_piece', s.base,
                jsonb_build_object('reason', 'signature_piece', 'piece', v_id, 'rarity', 'signature', 'signature', s.signature_id, 'ground', s.hunt_id,
                                   'mon', s.monster_id, 'step', v_step, 'depth', v_depth, 'kill', v_kill, 'at_ms', v_at, 'instance', p_instance), p_session);
      v_found := v_found || 'signature'::text;
      v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_id, 'rarity', 'signature', 'signature', s.signature_id, 'slot', s.slot,
                 'base', s.base, 'traits', '[]'::jsonb, 'depth', v_depth, 'at_ms', v_at));
      continue;
    end if;
    -- THE SHAPE: exactly the keys the edge sends (hunt-settle.js traitsFor), each of its type
    if jsonb_typeof(v_pc) <> 'object' or exists (select 1 from jsonb_object_keys(v_pc) k where k <> all (c_piece_keys))
       or (select count(*) from jsonb_object_keys(v_pc)) <> array_length(c_piece_keys, 1)
       or jsonb_typeof(v_pc->'rarity') <> 'string' or jsonb_typeof(v_pc->'slot') <> 'string' or jsonb_typeof(v_pc->'base') <> 'string'
       or jsonb_typeof(v_pc->'ground') <> 'string' or jsonb_typeof(v_pc->'traits') <> 'array'
       or jsonb_typeof(v_pc->'step') <> 'number' or (v_pc->>'step') !~ '^[0-9]{1,6}$'
       or jsonb_typeof(v_pc->'depth') <> 'number' or (v_pc->>'depth') !~ '^[0-9]{1,3}$'
       or jsonb_typeof(v_pc->'il') <> 'number' or (v_pc->>'il') !~ '^[0-9]{1,6}$'
       or jsonb_typeof(v_pc->'at_ms') <> 'number' or (v_pc->>'at_ms') !~ c_num
       or jsonb_typeof(v_pc->'kill') <> 'number' or (v_pc->>'kill') !~ '^[0-9]{1,9}$' then
      perform public.hr_reject('bad_traits', jsonb_build_object('why', 'piece', 'piece', v_pc)); end if;
    v_step := (v_pc->>'step')::int; v_at := (v_pc->>'at_ms')::bigint; v_kill := (v_pc->>'kill')::int;
    -- WHERE AND WHEN: this ground, inside this window, at a step this window could stand at
    if v_pc->>'ground' is distinct from v_gid then perform public.hr_reject('piece_who', jsonb_build_object('ground', v_pc->'ground', 'is', v_gid)); end if;
    if v_at < v_from or v_at > v_to then perform public.hr_reject('piece_when', jsonb_build_object('at_ms', v_at, 'from', v_from, 'to', v_to)); end if;
    if v_step > v_hi then perform public.hr_reject('piece_where', jsonb_build_object('step', v_step, 'hi', v_hi)); end if;
    -- THE DEPTH is the server's own reading of the step; the edge's must agree
    v_depth := public.hr_piece_depth_of(v_gid, v_step);
    if v_depth is null or (v_pc->>'depth')::int <> v_depth then
      perform public.hr_reject('piece_depth', jsonb_build_object('step', v_step, 'depth', v_pc->'depth', 'is', v_depth)); end if;
    -- THE BASE: a piece this ground drops in that slot at its base item Level (12-targets 3.3: the ground fixes the base)
    if (v_pc->>'il')::int <> g.gear_level
       or not exists (select 1 from public.hr_piece_bases b where b.hunt_id = v_gid and b.slot = v_pc->>'slot' and b.item_id = v_pc->>'base') then
      perform public.hr_reject('piece_base', jsonb_build_object('slot', v_pc->'slot', 'base', v_pc->'base', 'il', v_pc->'il')); end if;
    -- THE RARITY and its Traits: one on a Rare, two on a Very Rare, each a Trait of the slot at a whole rank
    if v_pc->>'rarity' not in ('rare', 'very_rare') then perform public.hr_reject('piece_rarity', jsonb_build_object('rarity', v_pc->'rarity')); end if;
    if jsonb_array_length(v_pc->'traits') <> (case v_pc->>'rarity' when 'rare' then r.rare_traits else r.very_rare_traits end) then
      perform public.hr_reject('piece_traits', jsonb_build_object('why', 'count', 'traits', v_pc->'traits')); end if;
    v_top := public.hr_piece_top_rank(v_gid, v_depth);
    v_ids := '{}';
    for v_tr in select e.value from jsonb_array_elements(v_pc->'traits') e loop
      if jsonb_typeof(v_tr) <> 'object' or exists (select 1 from jsonb_object_keys(v_tr) k where k not in ('id', 'rank'))
         or jsonb_typeof(v_tr->'id') <> 'string' or jsonb_typeof(v_tr->'rank') <> 'number' or (v_tr->>'rank') !~ '^[0-9]{1,2}$' then
        perform public.hr_reject('piece_traits', jsonb_build_object('why', 'shape', 'trait', v_tr)); end if;
      select * into v_t from public.hr_piece_traits t where t.trait_id = v_tr->>'id';
      if v_t.trait_id is null or v_t.slot is distinct from v_pc->>'slot' then
        perform public.hr_reject('piece_traits', jsonb_build_object('why', 'slot', 'trait', v_tr->'id', 'slot', v_pc->'slot')); end if;
      if cardinality(v_ids) = 0 then
        -- the FIRST Trait is of this ground's pool (the (ground, slot) cell): chasing a Trait means choosing its ground
        if v_t.source is distinct from v_gid then
          perform public.hr_reject('piece_traits', jsonb_build_object('why', 'pool', 'trait', v_t.trait_id, 'source', v_t.source)); end if;
        v_t1 := v_t;
      elsif v_t.key = v_t1.key or v_t.trait_id = v_t1.trait_id
            or least(v_t.trait_id, v_t1.trait_id) || '+' || greatest(v_t.trait_id, v_t1.trait_id) = any (r.very_rare_banned) then
        perform public.hr_reject('piece_traits', jsonb_build_object('why', 'pair', 'traits', v_pc->'traits'));
      end if;
      -- THE RANK: the top open at the server's depth, held to the ground's ceiling, or one under it (trait-roll.js rankRoll)
      v_rank := (v_tr->>'rank')::int;
      if v_top < 1 or v_rank > v_top or v_rank < greatest(1, v_top - 1) then
        perform public.hr_reject('piece_rank', jsonb_build_object('rank', v_rank, 'top', v_top, 'depth', v_depth)); end if;
      v_ids := v_ids || v_t.trait_id;
    end loop;
    -- WRITE IT, ONCE A KILL (the unique key is the kill that made it)
    begin
      insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms)
        values (p_user, p_slot, v_pc->>'base', v_pc->>'slot', g.gear_level, v_pc->>'rarity',
                (select jsonb_agg(jsonb_build_object('id', e.value->>'id', 'rank', (e.value->>'rank')::int) order by e.n)
                   from jsonb_array_elements(v_pc->'traits') with ordinality e(value, n)),
                v_gid, v_step, v_depth, p_instance, p_session, v_kill, v_at)
        returning id into v_id;
    exception when unique_violation then
      perform public.hr_reject('piece_twice', jsonb_build_object('at_ms', v_at, 'kill', v_kill));
    end;
    -- THE JOURNAL: one row a piece (a value object, never a tick): no gold, no stack quantity
    insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta, session_id)
      values (p_user, p_slot, 'trait', 'trait_piece', v_pc->>'base',
              jsonb_build_object('reason', 'trait_piece', 'piece', v_id, 'rarity', v_pc->>'rarity', 'traits', v_pc->'traits', 'ground', v_gid,
                                 'step', v_step, 'depth', v_depth, 'kill', v_kill, 'at_ms', v_at, 'instance', p_instance), p_session);
    v_found := v_found || (v_pc->>'rarity');
    v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_id, 'rarity', v_pc->>'rarity', 'slot', v_pc->>'slot', 'base', v_pc->>'base',
               'traits', v_pc->'traits', 'depth', v_depth, 'at_ms', v_at));
  end loop;
  -- THE PITY the roller carries: the finds owed (the one pity, 12-targets 8.6), so it grows by at most the ground's pity step a kill (the
  -- most one honest miss adds there, hr_piece_grounds; 0 where nothing rolls), and a find this window resets it under the kills' worth
  foreach v_rar in array array['rare', 'very_rare'] loop
    continue when not (p_traits->'pity' ? v_rar);
    if jsonb_typeof(p_traits->'pity'->v_rar) <> 'number' or (p_traits->'pity'->>v_rar) !~ '^[0-9]{1,12}$' then
      perform public.hr_reject('bad_traits', jsonb_build_object('why', 'pity', 'pity', p_traits->'pity')); end if;
    v_after := (p_traits->'pity'->>v_rar)::bigint;
    v_before := coalesce((select hp.misses from public.hero_pity hp where hp.user_id = p_user and hp.slot = p_slot and hp.rarity = v_rar), 0);
    v_pstep := coalesce(case v_rar when 'rare' then g.pity_step_rare else g.pity_step_very_rare end, 0);
    if v_after > v_before + v_kills * v_pstep or (v_rar = any (v_found) and v_after > v_kills * v_pstep) then
      perform public.hr_reject('pity_over', jsonb_build_object('rarity', v_rar, 'before', v_before, 'after', v_after, 'kills', v_kills, 'step', v_pstep)); end if;
    insert into public.hero_pity as hp (user_id, slot, rarity, misses) values (p_user, p_slot, v_rar, v_after)
      on conflict (user_id, slot, rarity) do update set misses = excluded.misses, updated_at = now() where hp.misses is distinct from excluded.misses;
  end loop;
  return v_out;
end $fn$;
revoke all on function public.hr_trait_pieces_land(text, uuid, int, uuid, uuid, jsonb, jsonb, timestamptz, timestamptz) from public, anon, authenticated, service_role;
do $mig$
declare v_role text;
begin
  foreach v_role in array array['hr_engine', 'hr_tick'] loop
    if exists (select 1 from pg_roles where rolname = v_role) then
      execute format('revoke all on function public.hr_trait_pieces_land(text, uuid, int, uuid, uuid, jsonb, jsonb, timestamptz, timestamptz) from %I', v_role); end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────────
-- (a) the read hands the switch; the land is no client's.
-- (b) DARK: with signatures off, a good Muster Signature is refused signatures_dark.
-- (c) LIT: it lands once, journalled (kind trait, intent signature_piece), with trait_drops off too; the same kill again is piece_twice.
-- (d) THE REFUSALS: a forged base, a wrong home, a Signature that does not drop, a kill the journal does not name, a window off the scale,
--     a hall Signature with no stamp of this settle; a Trait commit with trait_drops off is still traits_dark.
-- (e) THE HALL: with this settle's stamp and the prize claim the Hall Fire Wand lands at step 0, depth 1; a second one in the window is refused.
-- (f) no probe row leaked.
do $chk$
declare
  v_u   constant uuid := '000000c0-0000-4000-a000-000000001138';
  v_ins constant uuid := '000000c0-0000-4000-a000-000000011380';
  v jsonb; v_code text; v_step int; v_d int; v_ok jsonb; v_hall jsonb; v_meta jsonb; v_at bigint; v_src text;
  v_hunt constant text := 'muster_barrows'; v_t0 timestamptz := now() - interval '10 minutes';
begin
  -- (a)
  v_src := (select prosrc from pg_proc where oid = 'public.hr_hunt_instance_read(uuid,integer)'::regprocedure);
  if position('''signature_drops'', public.hr_flag_on(''signatures'')' in v_src) = 0 then
    raise exception 'signature-drops §4(a): hr_hunt_instance_read does not hand signature_drops'; end if;
  if exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r)
              where has_function_privilege(g.r, 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)', 'execute')) then
    raise exception 'signature-drops §4(a): a client role may call the land'; end if;
  if (select count(*) from public.hr_signature_drops) <> 20 or not exists (select 1 from public.hr_signature_drops where hall) then
    raise exception 'signature-drops §4(a): the catalogue is not the 20 settle drops with the hall''s'; end if;
  select min(d.step_from) into v_step from public.hr_piece_depths d where d.hunt_id = v_hunt and d.depth = 3;
  v_d := public.hr_piece_depth_of(v_hunt, v_step);
  v_at := floor(extract(epoch from now() - interval '1 minute') * 1000)::bigint;
  v_ok := jsonb_build_object('rarity', 'signature', 'signature', 'cairn_belt', 'slot', 'belt', 'base', 'mithril_belt', 'ground', v_hunt, 'mon', 'cairn_wight',
                             'step', v_step, 'depth', v_d, 'il', 60, 'at_ms', v_at, 'kill', 77);
  v_meta := '{"kills": 5, "km": {"cairn_wight": 2, "barrow_pikeman": 3}}'::jsonb;
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'signature-drops §4 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'signature-drops §4: hr_create_character refused: %', v; end if;
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'step', v_step, 'top', v_step, 'hi', v_step + 5)::text, true);
    -- (b)
    update public.hr_flags set enabled = false where key in ('signatures', 'trait_drops');
    v_code := null;
    begin
      perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'signatures_dark' then raise exception 'signature-drops §4(b): a dark Signature answered %', coalesce(v_code, 'ok'); end if;
    -- (c) lit, with trait_drops still off
    update public.hr_flags set enabled = true where key = 'signatures';
    v := public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    if jsonb_array_length(v) <> 1 or v->0->>'signature' is distinct from 'cairn_belt'
       or (select count(*) from public.trait_pieces where user_id = v_u and rarity = 'signature' and signature = 'cairn_belt' and base = 'mithril_belt'
             and item_level = 60 and hunt_id = v_hunt and kill_unit = 77 and depth = v_d) <> 1
       or (select count(*) from public.player_ledger where user_id = v_u and kind = 'trait' and intent = 'signature_piece' and item_id = 'mithril_belt') <> 1 then
      raise exception 'signature-drops §4(c): a good Signature landed %', v; end if;
    -- (d) every refusal, each on its own kill
    for v in select jsonb_build_object('want', t.want, 'edit', t.edit, 'meta', t.meta) from (values
      ('piece_twice', '{}'::jsonb, v_meta),
      ('piece_base', '{"kill": 81, "base": "snakeskin_belt"}'::jsonb, v_meta),
      ('piece_home', '{"kill": 82, "mon": "barrow_pikeman"}'::jsonb, v_meta),
      ('piece_signature', '{"kill": 83, "signature": "hearth_masons_cloak", "slot": "cape"}'::jsonb, v_meta),
      ('piece_kill', '{"kill": 84}'::jsonb, '{"kills": 5, "km": {"barrow_pikeman": 5}}'::jsonb)) t(want, edit, meta) loop
      v_code := null;
      begin
        perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok || (v->'edit')), 'pity', '{}'::jsonb),
                                            v->'meta', v_t0, now());
      exception when sqlstate 'HR000' then v_code := sqlerrm; end;
      if v_code is distinct from v->>'want' then raise exception 'signature-drops §4(d): want %, answered %', v->>'want', coalesce(v_code, 'ok'); end if;
    end loop;
    perform set_config('hr.danger_window', jsonb_build_object('instance', v_ins, 'tier', true)::text, true);
    v_code := null;
    begin
      perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_ok || '{"kill": 85}'), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'signature_ground' then raise exception 'signature-drops §4(d): a Signature off the scale answered %', coalesce(v_code, 'ok'); end if;
    perform set_config('hr.danger_window', '', true);
    v_code := null;
    begin
      perform public.hr_trait_pieces_land(v_hunt, v_u, 0, null, v_ins, '{"found": [], "pity": {"rare": 0}}'::jsonb, v_meta, v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'traits_dark' then raise exception 'signature-drops §4(d): a Trait commit with trait_drops off answered %', coalesce(v_code, 'ok'); end if;
    -- (e) the hall: no stamp, then this settle's stamp
    v_hall := jsonb_build_object('rarity', 'signature', 'signature', 'hall_fire_wand', 'slot', 'weapon', 'base', 'yew_wand', 'ground', 'krells_hold_hall',
                                 'mon', 'lord_krell', 'step', 0, 'depth', 1, 'il', 80, 'at_ms', v_at, 'kill', 9);
    v_meta := '{"kills": 3, "km": {"lord_krell": 1, "hall_grave_guard": 2}, "prize": true}'::jsonb;
    v_code := null;
    begin
      perform public.hr_trait_pieces_land('krells_hold_hall', v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_hall), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'piece_prize' then raise exception 'signature-drops §4(e): a hall Signature with no stamp answered %', coalesce(v_code, 'ok'); end if;
    insert into public.player_boss_loot_day (user_id, slot, boss, day, session_id) values (v_u, 0, 'lord_krell', (now() at time zone 'utc')::date, null);
    v := public.hr_trait_pieces_land('krells_hold_hall', v_u, 0, null, v_ins, jsonb_build_object('found', jsonb_build_array(v_hall), 'pity', '{}'::jsonb), v_meta, v_t0, now());
    if jsonb_array_length(v) <> 1 or (select count(*) from public.trait_pieces where user_id = v_u and signature = 'hall_fire_wand' and step = 0 and depth = 1) <> 1 then
      raise exception 'signature-drops §4(e): the hall Signature landed %', v; end if;
    v_code := null;
    begin
      perform public.hr_trait_pieces_land('krells_hold_hall', v_u, 0, null, v_ins,
        jsonb_build_object('found', jsonb_build_array(v_hall || '{"kill": 10}', v_hall || '{"kill": 11}'), 'pity', '{}'::jsonb), v_meta || '{"km": {"lord_krell": 2}}', v_t0, now());
    exception when sqlstate 'HR000' then v_code := sqlerrm; end;
    if v_code is distinct from 'piece_prize' then raise exception 'signature-drops §4(e): two hall Signatures in a window answered %', coalesce(v_code, 'ok'); end if;
    raise exception using errcode = 'HR138', message = 'signature-drops §4 complete - rolling back';
  exception when sqlstate 'HR138' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('hr.danger_window', '', true);
  -- (f)
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u)
     or exists (select 1 from public.player_ledger where user_id = v_u) then
    raise exception 'signature-drops §4(f): a probe row leaked'; end if;
  raise notice 'signature-drops: the read hands the switch; a Signature lands once on its home and catalogue, dark, forged, misplaced, unjournalled, off the scale and unstamped refused; all green';
end $chk$;
