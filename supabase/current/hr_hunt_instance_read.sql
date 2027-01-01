-- supabase/current/hr_hunt_instance_read.sql: hr_hunt_instance_read AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_instance_read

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
      -- CLAN-BOSS (2785-clan-boss.sql): the attacks this clan has Broken, null on every other ground: the engine leaves them out.
      'broken_attacks', case when v_i.session_mode = 'clan_boss' then public.hr_clan_boss_broken(p_user) end,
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
      -- HEARTH-MOLDS (2672-hearth-molds.sql): whether this window's kills roll Hearth Molds (the switch hearth_molds, on a ground that lands them;
      -- hunt-settle.js moldDropsOf).
      'hearth_molds', public.hr_mold_drops_on(v_i.hunt_id),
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
                 -- FALL-TOGETHER (1913-party-fall-together.sql): the same leader's answer for a companion's death or full bag.
                 'fall_together', public.hr_party_fall_together_of(h.user_id, h.slot, v_i.id),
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
                                   || jsonb_build_object('risk', coalesce(v_i.risk, v_i.room_risk), 'danger', v_i.danger)
                                   -- DEPTH-LIMIT (1929-depth-limit.sql): how deep Bold may go, the limit the instance froze; null plays the start
                                   || jsonb_build_object('depth_limit', v_i.depth_limit)) end,
                 -- LIVE-EVENTS (2027-03-22-live-events.sql): the member's own Level XP windows from the instance's clock to an hour past now
                 -- (hr_live_xp_windows: its switches, its ground, summed and capped); [] when none, so the engine sets no hook.
                 'live_xp', public.hr_hunt_xp_windows(h.id, h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
                 -- GROUND-WEEKENDS (1583-ground-weekends.sql): how much likelier this hero's Rares are here, the same windows (hr_live_find_windows);
                 -- [] when none, so the engine sets no hook.
                 'live_finds', public.hr_live_find_windows(h.user_id, v_i.hunt_id, v_i.settled_to, now() + interval '1 hour'),
                 -- ROUND-BONUS (1629-round-bonus.sql): the hours of party damage this member's account bought, the same windows (hr_round_windows);
                 -- [] when none, so the engine sets no hook.
                 'round_bonus', public.hr_round_windows(h.user_id, v_i.settled_to, now() + interval '1 hour'),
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
                 'mold', public.hr_mold_read(h.user_id, h.slot),
                 -- HUNT-ROOM (2580-hunt-loot-to-storage.sql): with Storage's room beside the bag's (hr_hunt_room_of)
                 'state', public.hr_hunt_room_of(h.id, h.user_id, public.hr_hunt_member_state(h.user_id, h.slot)))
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
