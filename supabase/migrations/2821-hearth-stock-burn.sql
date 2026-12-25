-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2821-hearth-stock-burn.sql — AUTO-BURN MAY BURN BONES ABOVE A NUMBER THE PLAYER KEEPS (claude/project-thread-fxoihm,
-- 2026-12-24; owner: "1. Yes" to "a setting for 'keep this many Bones, burn the rest'").
--
-- STATUS: supabase/migration-notes/2821-hearth-stock-burn.sql.json (STAGED until the Coordinator applies it).
-- PRE-EA SECURITY LIST (CLAUDE.md §2): 13-security-list.md S-374.
--
-- THE GAP. The stoke rule burns Remains only as a hunt drops them, and never the three a trade makes things from (Bones, Big Bones, Grave Dust: 1157).
-- At today's Levels that leaves Bone Chips: on live all 15 accounts with a fire kept it on Keep Full, none was full, and most held over 1,000 Bones.
-- THE RULE. The stoke rule gains `stock_keep`, a whole number from 0 to 1,000,000, or no key at all, which is OFF. Nobody has the key until they set it, so
--   nothing any player holds burns by this file alone. With it, a settle whose fire stands a twentieth of its room or more under the target (or any distance
--   under it, for a hunt that ended here) burns what the account holds of EACH of the three above that number, cheapest first, up to the target.
-- WHAT IS HELD. Every hero's bag and Storage are counted. It takes from Storage first, then from the bags of the heroes in this settle. Never from the bag of a
--   hero who is elsewhere, never a stack that hero has locked.
-- WHERE. The end of hr_hunt_apply_instance, after the loot has landed and 1176's restock: the one settle a watched and a closed hunt share.
-- LOCKS. The members' hero locks, purses and the fire's row are this settle's already. The Storage key is TRIED and its rows skipped when locked (1176's way),
--   never waited for: a busy one is the next settle's.
-- COST. Off (everyone today): no statement; hr_flame_settle, which reads the rule already, names the accounts that turned it on. On: about six rows an hour for
--   four heroes on a full fire, folded into the hour like a hunt's other rows.
-- JOURNAL. One row a burn: kind shop, intent flame_burn:stock, qty the units, meta { items, stored, units }. It reads as a burn by hand does, so the town's
--   Hearthrise counts it (1613) with no change there.
-- EDGE: none. REVERSIBLE: put the four bodies back and drop hr_flame_stock_burn; a key left in a rule is then read by nothing.
-- ════════════════════════════════════════════════════════════════════════

create or replace function public.hr_flame_stock_burn(p_user uuid, p_members jsonb)
returns bigint language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  f public.company_flame%rowtype; v_keep bigint; v_room bigint; v_target bigint; v_ended boolean; v_top int; v_sid uuid; v_slot int;
  v_r record; v_b record; v_stock bigint; v_bags bigint; v_n bigint; v_burn jsonb; v_left bigint; v_take bigint;
  v_items jsonb := '{}'::jsonb; v_stored jsonb := '{}'::jsonb; v_units bigint := 0; v_h bigint;
begin
  -- HEARTH-STOCK (2821-hearth-stock-burn.sql): called by hr_hunt_apply_instance under its locks, for an account whose stoke rule holds `stock_keep`.
  select * into f from public.company_flame where user_id = p_user for update;
  if not found or jsonb_typeof(f.stoke->'stock_keep') is distinct from 'number' then return 0; end if;
  v_keep := (f.stoke->>'stock_keep')::bigint;
  v_room := public.hr_flame_room_mpts(f.flame_level);
  v_target := (v_room * coalesce((select (r.keeps->>(f.stoke->>'keep'))::int from public.hr_flame_rules r where r.id = 1), 0)) / 1000;
  v_h := f.height_mpts;
  if v_h >= v_target then return 0; end if;
  -- the hero this burn is journalled on, and whether a hunt of this account ended in this settle
  select h.id, h.slot, bool_or(h.ended_at is not null) over () into v_sid, v_slot, v_ended
    from jsonb_array_elements(p_members) e join public.hunt_sessions h on h.id = (e.value->>'session')::uuid
   where h.user_id = p_user order by h.slot limit 1;
  if v_sid is null then return 0; end if;
  if v_target - v_h < v_room / 20 and not v_ended then return 0; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || p_user::text, 0)) then return 0; end if;
  v_top := public.hr_flame_top_of(p_user);
  for v_r in select q.item_id, q.band from public.hr_flame_fuel q
              where exists (select 1 from public.hr_trade_recipes t where t.inputs ? q.item_id)
              order by coalesce((select v.unit from public.hr_hunt_vendor_value v where v.item_id = q.item_id), 0), q.item_id collate "C" loop
    exit when v_h >= v_target;
    v_n := coalesce((select sum(i.qty) from public.player_inventory i where i.user_id = p_user and i.item_id = v_r.item_id), 0)
         + coalesce((select a.qty from public.account_bank a where a.user_id = p_user and a.item_id = v_r.item_id), 0) - v_keep;
    continue when v_n <= 0;
    v_stock := null;
    select a.qty into v_stock from public.account_bank a where a.user_id = p_user and a.item_id = v_r.item_id and a.qty > 0 for update skip locked;
    v_stock := coalesce(v_stock, 0);
    v_bags := coalesce((select sum(i.qty) from public.player_inventory i
                         where i.user_id = p_user and i.item_id = v_r.item_id and not public.hr_item_locked(p_user, i.slot, i.item_id)
                           and i.slot in (select (e.value->>'slot')::int from jsonb_array_elements(p_members) e where (e.value->>'user')::uuid = p_user)), 0);
    -- up to the target: the fire lifted by room - target, as the walk lifts it (hr_flame_walk)
    v_burn := public.hr_flame_burn_units(v_h + (v_room - v_target), f.flame_level, least(v_n, v_stock + v_bags), v_r.band, v_top);
    v_left := (v_burn->>'units')::bigint;
    continue when v_left < 1;
    v_h := v_h + (v_burn->>'mpts')::bigint;
    v_units := v_units + v_left;
    v_items := v_items || jsonb_build_object(v_r.item_id, v_left);
    v_take := least(v_left, v_stock);
    if v_take > 0 then
      if v_take = v_stock then delete from public.account_bank where user_id = p_user and item_id = v_r.item_id;
      else update public.account_bank set qty = qty - v_take, updated_at = now() where user_id = p_user and item_id = v_r.item_id; end if;
      v_stored := v_stored || jsonb_build_object(v_r.item_id, v_take);
      v_left := v_left - v_take;
    end if;
    for v_b in select i.slot, i.qty from public.player_inventory i
                where i.user_id = p_user and i.item_id = v_r.item_id and not public.hr_item_locked(p_user, i.slot, i.item_id)
                  and i.slot in (select (e.value->>'slot')::int from jsonb_array_elements(p_members) e where (e.value->>'user')::uuid = p_user)
                order by i.slot loop
      exit when v_left <= 0;
      v_take := least(v_left, v_b.qty);
      if v_take = v_b.qty then delete from public.player_inventory where user_id = p_user and slot = v_b.slot and item_id = v_r.item_id;
      else update public.player_inventory set qty = qty - v_take where user_id = p_user and slot = v_b.slot and item_id = v_r.item_id; end if;
      v_left := v_left - v_take;
    end loop;
    if v_left <> 0 then raise exception 'hr_flame_stock_burn: % of % left untaken', v_left, v_r.item_id; end if;
  end loop;
  if v_units = 0 then return 0; end if;
  update public.company_flame set height_mpts = v_h, updated_at = now() where user_id = p_user;
  update public.hunt_flame hf set burned = public.hr_jsonb_add(hf.burned, v_items), units = hf.units + v_units where hf.session_id = v_sid and hf.user_id = p_user;
  insert into public.player_ledger (user_id, slot, kind, intent, qty, meta, session_id)
    values (p_user, v_slot, 'shop', 'flame_burn:stock', -v_units,
            jsonb_build_object('reason', 'flame_stock', 'items', v_items, 'stored', v_stored, 'units', v_units), v_sid);
  return v_units;
end $fn$;
revoke all on function public.hr_flame_stock_burn(uuid, jsonb) from public, anon, authenticated, service_role;

-- ── THE SETTLE, RESTATED WHOLE (its body as 1536 and the patches after it left it, plus step (4e)), pinned before and after ──
do $pre$
declare v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)'::regprocedure);
begin
  if v_md5 not in ('07632e174fd6fe28b9430dbcce3c9c3b', '3feaa7956728bdbd6f165c09cdb02825') then
    raise exception 'HEARTH-STOCK: hr_hunt_apply_instance is not the body this file restates (md5 %); re-derive', v_md5; end if;
end $pre$;
CREATE OR REPLACE FUNCTION public.hr_hunt_apply_instance(p_instance uuid, p_world_from bigint, p_settle jsonb, p_members jsonb, p_project_user uuid DEFAULT NULL::uuid, p_project_slot integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_skew constant interval := interval '60 seconds';
  -- A fuse on the deploy gap, not a balance figure: the catalogue and the edge land seconds to minutes apart.
  c_shape_grace constant interval := interval '30 minutes';
  v_role  text;
  v_i     public.hunt_instances%rowtype;
  v_to    timestamptz;
  v_win   bigint; v_tick bigint;
  v_wsw   bigint;
  v_world text; v_wj jsonb;
  v_shape public.hr_hunt_world_shape%rowtype;
  v_move  public.hunt_world_shape_move%rowtype;
  v_ground text;
  v_m     jsonb;
  v_out   jsonb := '[]'::jsonb;
  v_h     jsonb;
  v_n     int;
  v_code  text; v_detail text;
  v_first jsonb;
  v_pend  jsonb := '[]'::jsonb;   -- ACCOUNT GOLD: every member's store bill, paid after every member
  v_p     jsonb; v_u uuid; v_f bigint; v_g bigint;
  v_proj  jsonb;   -- FRAME-PUSH (2026-12-25-frame-push-revive.sql): the caller's projection, for its frame and its answer
  v_cur   jsonb;   -- PARTY-ISOLATION (2027-01-22-party-settle-isolation.sql): the member whose own half is being proved
  v_tp    jsonb;          -- TRAIT-PIECES (1071-trait-pieces.sql): the pieces a member's kills made, as landed (its answer's `found`)
  v_sid   uuid;           -- TRAIT-PIECES: an open session of the instance, whose fight record a Call series clears
begin
  -- DENSITY-BOUNDS (2026-11-16-hunt-density-bounds.sql): a refusal after the lock is counted; the sixth in a row forfeits.
  -- DEPLOY-NO-FORFEIT (2026-12-11-hunt-deploy-no-forfeit.sql): a world of the shape the catalogue just replaced is held, not counted.
  -- TALLY (2026-12-23-tally-tasks.sql): step (4c) counts every member's kills onto its held kill tasks and pays a member
  -- whose hunt this settle ended (back in town).
  -- TRAIT-PIECES (1071-trait-pieces.sql): RESTATED WHOLE (2027-03-31-watched-settle-cost.sql's body and 1056-danger-scale.sql's two
  -- splices folded in). A member may carry `traits` { found, pity }: what its kills made, landed by hr_trait_pieces_land after its own
  -- half (so its kills are the kill bound's), under every lock below; a refusal there is the seat's like any other.
  v_role := coalesce(nullif(current_setting('role', true), 'none'), session_user);
  if v_role in ('anon', 'authenticated', 'service_role') then
    raise exception 'hr_hunt_apply_instance: not callable by %', v_role using errcode = '42501';
  end if;
  if p_instance is null or p_world_from is null or p_settle is null or jsonb_typeof(p_settle) <> 'object'
     or p_members is null or jsonb_typeof(p_members) <> 'array' or jsonb_array_length(p_members) = 0
     or jsonb_array_length(p_members) > coalesce(public.hr_hunt_limit('party_max'), 1) then
    return jsonb_build_object('ok', false, 'error', 'bad_arguments');
  end if;
  -- RETIRE-TIER-CHAIN (1072-retire-tier-chain.sql): no `scale` claim; a window carrying one is refused like any unknown key.
  if exists (select 1 from jsonb_object_keys(p_settle) k where k not in ('to', 'world_swing', 'world'))
     or exists (select 1 from jsonb_array_elements(p_members) e
                 where jsonb_typeof(e.value) <> 'object'
                    or exists (select 1 from jsonb_object_keys(e.value) k
                                where k not in ('user', 'slot', 'session', 'version', 'intent', 'delta', 'hunt', 'analyzer', 'traits', 'flame'))) then
    return jsonb_build_object('ok', false, 'error', 'bad_arguments', 'why', 'keys');
  end if;
  v_first := p_members->0;

  -- (1) THE INSTANCE LOCK and its world CAS.
  select * into v_i from public.hunt_instances where id = p_instance for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'no_instance'); end if;
  if v_i.world_swing <> p_world_from then
    -- A settle that already landed under these keys is a replay; anything else lost the race (not counted).
    if not exists (select 1 from jsonb_array_elements(p_members) e
                    where not exists (select 1 from public.player_intents i
                                       where i.user_id = (e.value->>'user')::uuid and i.intent_id = (e.value->>'intent')::uuid)) then
      return jsonb_build_object('ok', true, 'stage', 'replayed', 'replayed', true,
        'state', case when p_project_user is not null then public.hr_state_of(p_project_user, p_project_slot) end);
    end if;
    return jsonb_build_object('ok', false, 'error', 'session_moved', 'world_swing', v_i.world_swing);
  end if;

  -- (2) THE WINDOW and THE WORLD.
  begin v_to := date_trunc('milliseconds', (p_settle->>'to')::timestamptz);
  exception when others then
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'bad_window')); end;
  v_tick := public.hr_hunt_limit('swing_interval_ms');
  v_win := floor(extract(epoch from (v_to - v_i.settled_to)) * 1000)::bigint;
  if v_to is null or v_i.settled_to is null or v_win <= 0 or v_win % v_tick <> 0 then
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first,
      jsonb_build_object('ok', false, 'error', 'bad_window', 'settled_to', v_i.settled_to, 'window_ms', v_win)); end if;
  if v_to > now() + c_skew then
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'window_in_future')); end if;
  if jsonb_typeof(p_settle->'world_swing') is distinct from 'number' or (p_settle->>'world_swing') !~ '^[0-9]{1,15}$' then
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'bad_world_swing')); end if;
  v_wsw := (p_settle->>'world_swing')::bigint;
  if v_wsw < v_i.world_swing or v_wsw > v_i.world_swing + v_win / v_tick then
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first,
      jsonb_build_object('ok', false, 'error', 'bad_world_swing', 'from', v_i.world_swing, 'to', v_wsw)); end if;
  if jsonb_typeof(p_settle->'world') = 'string' then
    v_world := p_settle->>'world';
    if octet_length(v_world) > public.hr_hunt_limit('world_max_bytes') then
      return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first,
        jsonb_build_object('ok', false, 'error', 'world_too_big', 'bytes', octet_length(v_world))); end if;
    begin v_wj := v_world::jsonb;
    exception when others then
      return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'bad_world', 'why', 'json')); end;
    select * into v_shape from public.hr_hunt_world_shape where id;
    select g.ground_id into v_ground from public.hr_hunt_grounds g where g.hunt_id = v_i.hunt_id;
    -- The encoded world (world-state.js): { v, s, w: [ground, swing, …], u: [...], p: [...] }.
    if jsonb_typeof(v_wj) <> 'object' or (v_wj->>'v')::int is distinct from v_shape.version
       or (v_wj->>'s')::bigint is distinct from v_shape.shape
       or jsonb_typeof(v_wj->'w') <> 'array' or jsonb_typeof(v_wj->'u') <> 'array' or jsonb_typeof(v_wj->'p') <> 'array'
       or v_wj->'w'->>0 is distinct from v_ground or (v_wj->'w'->>1)::bigint is distinct from v_wsw then
      -- THE SERVER'S OWN DEPLOY GAP: a well-formed world of THIS instance written under exactly the field list the
      -- catalogue replaced less than c_shape_grace ago (hunt_world_shape_move, written only by the catalogue's own
      -- trigger) is held: nothing moves, nothing is counted. Every other shape still counts toward the forfeit.
      select * into v_move from public.hunt_world_shape_move where id;
      if v_move.prev_shape is not null and v_move.moved_at > now() - c_shape_grace
         and v_move.version = v_shape.version and v_move.shape = v_shape.shape
         and jsonb_typeof(v_wj) = 'object'
         and v_wj->'v' = to_jsonb(v_move.prev_version) and v_wj->'s' = to_jsonb(v_move.prev_shape)
         and jsonb_typeof(v_wj->'w') = 'array' and jsonb_typeof(v_wj->'u') = 'array' and jsonb_typeof(v_wj->'p') = 'array'
         and v_wj->'w'->>0 is not distinct from v_ground and v_wj->'w'->1 = to_jsonb(v_wsw) then
        return public.hr_hunt_settle_held(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'world_shape_moved',
          'detail', jsonb_build_object('from', jsonb_build_object('v', v_move.prev_version, 's', v_move.prev_shape),
                                       'to', jsonb_build_object('v', v_shape.version, 's', v_shape.shape), 'moved_at', v_move.moved_at)));
      end if;
      return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'bad_world', 'why', 'shape')); end if;
  elsif jsonb_typeof(p_settle->'world') is distinct from 'null' and p_settle ? 'world' then
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'bad_world', 'why', 'type'));
  end if;

  -- (3) THE MEMBER SET: exactly the instance's open sessions that arrived before `to`.
  if (select count(*) from jsonb_array_elements(p_members)) <> (select count(distinct (e.value->>'session')) from jsonb_array_elements(p_members) e)
     or exists (select 1 from public.hunt_sessions h
                 where h.instance_id = p_instance and h.ended_at is null and h.hunt_from < v_to
                   and not exists (select 1 from jsonb_array_elements(p_members) e
                                    where (e.value->>'session')::uuid = h.id and (e.value->>'user')::uuid = h.user_id
                                      and (e.value->>'slot')::int = h.slot))
     or exists (select 1 from jsonb_array_elements(p_members) e
                 where not exists (select 1 from public.hunt_sessions h
                                    where h.id = (e.value->>'session')::uuid and h.instance_id = p_instance
                                      and h.user_id = (e.value->>'user')::uuid and h.slot = (e.value->>'slot')::int
                                      and h.ended_at is null and h.hunt_from < v_to)) then
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first, jsonb_build_object('ok', false, 'error', 'member_set'));
  end if;

  -- (4) EVERY MEMBER, IN (user_id, slot) ORDER, IN ONE SUBTRANSACTION.
  for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
    perform public.hr_hunt_lock((v_m->>'user')::uuid, (v_m->>'slot')::int);
  end loop;
  -- ACCOUNT GOLD (2026-12-15-account-gold.sql): every member's ACCOUNT PURSE, locked in user order right
  -- after the character locks and before any other shared row (a hearthfind ordinal, a tally), so two
  -- settles that share an account queue on its purse and can never hold each other's next lock.
  for v_u in select distinct (e.value->>'user')::uuid from jsonb_array_elements(p_members) e order by 1 loop
    perform public.hr_purse_lock(v_u);
  end loop;
  -- FRAME-PUSH (2026-12-25-frame-push-revive.sql): hr_apply's own frame call is DEFERRED while the members land
  -- (hr_frame_send reads hr.frame_defer); the frames go out below, once, from the committed state.
  perform set_config('hr.frame_defer', 'instance', true);
  begin
    -- CALL-SERIES (2027-04-24-boss-call-series.sql): THE ROOM'S NEXT STEP, decided once for the whole room before any member lands
    --   (hr_boss_call_plan, under the locks above): every hero is charged the next fight, or the series ends for everyone on this win. The
    --   plan lives for this settle only (hr.boss_plan): hr_hunt_settle_session holds a won fight's end for it and hr_boss_call_step follows it.
    perform set_config('hr.boss_plan', coalesce(public.hr_boss_call_plan(p_instance, p_members, v_to)::text, ''), true);
    -- INNER-FLAME (1074-inner-flame-luck.sql): THE COMPANY FIRES, walked once before any member lands (hr_flame_settle: every claim
    --   re-proved, each account's fire FOR UPDATE after the purses above); each member then lands NET of what it burned (hr_flame_net).
    --   Only when a member carries `flame` (the edge sends it only when the read says inner_flame is on); a jsonpath test, no statement.
    if p_members @? '$[*].flame' then perform public.hr_flame_settle(p_instance, v_i.hunt_id, p_members); end if;
    -- DANGER-SCALE (1056-danger-scale.sql): THE WINDOW'S WORLD ON THE SCALE, proved once before any member lands, against THIS window's
    --   climb (hr_danger_prove: the world this settle carries and stores, never the one stored before it; a refusal is the instance's);
    --   each member's value bound reads what it proved (hr_danger_bound). Null off the scale. This settle's only: cleared below, and a
    --   refusal's rollback restores what stood before.
    -- DEPTH-AT-END (1947-depth-at-the-end.sql): and how each hero whose hunt ends in this window left, for its end stamp (hr_danger_end_stamp)
    perform set_config('hr.danger_window', coalesce((public.hr_danger_prove(p_instance, v_world, v_win) || case when p_members @? '$[*].hunt.ended.reason'
      then jsonb_build_object('ends', public.hr_danger_ends(p_members)) else '{}'::jsonb end)::text, ''), true);
    for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
      v_cur := jsonb_build_object('user', v_m->'user', 'slot', v_m->'slot', 'session', v_m->'session');
      v_h := public.hr_hunt_apply_member(p_instance, (v_m->>'user')::uuid, (v_m->>'slot')::int, (v_m->>'session')::uuid,
        (v_m->>'intent')::uuid, public.hr_flame_net(v_m), v_m->'hunt', v_m->'analyzer');
      if v_h ? '_purse' then
        v_pend := v_pend || jsonb_build_array((v_h->'_purse')
                  || jsonb_build_object('user', v_m->'user', 'slot', v_m->'slot', 'session', v_m->'session'));
        v_h := v_h - '_purse';
      end if;
      -- TRAIT-PIECES (1071-trait-pieces.sql): THE PIECES THIS MEMBER'S KILLS MADE, re-proved and written after its own half landed (its
      --   journal's kills are the kill bound's now), under every lock above; the answer names them (`found`, the drop moment). A member
      --   with no `traits` lands nothing, and a replayed member is the partial-replay refusal below.
      if v_m ? 'traits' and jsonb_typeof(v_m->'traits') <> 'null' and not coalesce((v_h->>'replayed')::boolean, false) then
        v_tp := public.hr_trait_pieces_land(v_i.hunt_id, (v_m->>'user')::uuid, (v_m->>'slot')::int, (v_m->>'session')::uuid, p_instance,
          v_m->'traits', v_m->'delta'->'journal'->'meta', v_i.settled_to, v_to);
        if jsonb_array_length(v_tp) > 0 then v_h := v_h || jsonb_build_object('found', v_tp); end if;
      end if;
      v_out := v_out || jsonb_build_array(jsonb_build_object('user', v_m->'user', 'slot', v_m->'slot',
        'hunt_settle', v_h, 'session', public.hr_hunt_view((v_m->>'session')::uuid)));
    end loop;
    -- (4b) THE STORE BILLS, PAID FROM THE ACCOUNT PURSES (2026-12-15-account-gold.sql), after EVERY member's
    --      coins, cover and sales have landed: the engine spends one purse per account in time order, so
    --      with every credit in first no bill can take a purse below 0 (the window's whole bill is what
    --      that order kept payable). A bill the purse cannot pay means another hero of the account spent
    --      it since this window was read: gold_short, nothing lands, and the edge re-reads at once.
    for v_p in select e.value from jsonb_array_elements(v_pend) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
      v_cur := jsonb_build_object('user', v_p->'user', 'slot', v_p->'slot', 'session', v_p->'session');
      v_g := public.hr_purse_move((v_p->>'user')::uuid, -(v_p->>'cost')::bigint, 0);
      if v_g is null then
        perform public.hr_reject('gold_short', jsonb_build_object('why', 'purse', 'gold', public.hr_purse_of((v_p->>'user')::uuid),
          'cost', (v_p->>'cost')::bigint, 'floor', (v_p->>'floor')::bigint));
      end if;
      insert into public.player_ledger (user_id, slot, kind, intent, gold, qty, meta, session_id, purse)
        values ((v_p->>'user')::uuid, (v_p->>'slot')::int, 'hunt', 'supply_buy', -(v_p->>'cost')::bigint, -(v_p->>'units')::bigint,
                jsonb_build_object('reason', 'supply_buy', 'source', 'store', 'items', v_p->'items', 'gold', (v_p->>'cost')::bigint),
                (v_p->>'session')::uuid, v_g);
    end loop;
    -- THE FLOOR, per account: after the window, the purse may not sit below the lowest "Keep at least" of
    -- its heroes that bought (one hero: its own floor, the pre-account-gold rule exactly).
    for v_u, v_f in select (e.value->>'user')::uuid, min((e.value->>'floor')::bigint)
                      from jsonb_array_elements(v_pend) e group by 1 order by 1 loop
      if public.hr_purse_of(v_u) < v_f then
        select jsonb_build_object('user', e.value->'user', 'slot', e.value->'slot', 'session', e.value->'session') into v_cur
          from jsonb_array_elements(v_pend) e where (e.value->>'user')::uuid = v_u
         order by (e.value->>'floor')::bigint, (e.value->>'slot')::int limit 1;
        perform public.hr_reject('gold_short', jsonb_build_object('why', 'floor', 'gold', public.hr_purse_of(v_u), 'floor', v_f));
      end if;
    end loop;
    v_cur := null;
    if exists (select 1 from jsonb_array_elements(v_out) o where coalesce((o.value->'hunt_settle'->>'replayed')::boolean, false)) then
      -- A member whose key already landed under a moved instance is a defect (the CAS above passed).
      perform public.hr_reject('session_moved', jsonb_build_object('why', 'partial_replay'));
    end if;
    -- (4c) TAMSIN'S TALLY (2026-12-23-tally-tasks.sql), EVERY member, in (user_id, slot) order, under the character
    --      locks and purses taken above: its own kills by monster (the combat journal hr_apply just wrote, held by the
    --      kill bound) onto its held tasks on this ground; then, for a member whose hunt this settle ended, the
    --      payment of what is done (hr_tally_claim: the per-day cap, the bag, the purse, one session-stamped row).
    for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
      v_cur := jsonb_build_object('user', v_m->'user', 'slot', v_m->'slot', 'session', v_m->'session');
      perform public.hr_tally_count((v_m->>'user')::uuid, (v_m->>'slot')::int, (v_m->>'session')::uuid, v_m->'delta'->'journal'->'meta');
      if exists (select 1 from public.hunt_sessions h where h.id = (v_m->>'session')::uuid and h.ended_at is not null) then
        perform public.hr_tally_claim((v_m->>'user')::uuid, (v_m->>'slot')::int, (v_m->>'session')::uuid);
      end if;
    end loop;
    -- WORLD-BOSS (1562-world-boss.sql): his room's falls become the accounts' points. Every other hunt: a comparison, no statement.
    if v_i.session_mode = 'world_boss' then
      v_cur := null;
      perform public.hr_world_boss_credit(v_i.world, v_i.danger, v_i.settled_to, v_to, p_members);
    end if;
    -- (4d) STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE SETTLE'S RESTOCK, every member in (user_id, slot) order once the window
    --      has landed: an open hunt off a training yard tops up each line it is spending from its account's Storage before the store, on a
    --      pending line landing at the seed horizon (hr_hunt_depot_restock: the Storage key tried and Storage rows skipped when locked,
    --      never waited for, under the character locks and purses above). An ended session restocks nothing.
    for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
      perform public.hr_hunt_depot_restock((v_m->>'session')::uuid);
    end loop;
    -- (4e) HEARTH-STOCK (2821-hearth-stock-burn.sql): an account that turned it on (hr_flame_settle names them, in order) burns the trade materials it holds
    --      above its kept number, once the loot, the bills and the restock have landed. Nobody named: no statement.
    if coalesce(current_setting('hr.flame_stock', true), '') <> '' then
      for v_u in select x.u::uuid from unnest(string_to_array(rtrim(current_setting('hr.flame_stock', true), ','), ',')) x(u) order by 1 loop
        perform public.hr_flame_stock_burn(v_u, p_members);
      end loop;
      perform set_config('hr.flame_stock', '', true);
    end if;
    -- PARTY-ISOLATION (2027-01-22-party-settle-isolation.sql): every member's half landed, so each committed seat's
    --      own count starts over too (the fuse counts consecutive refusals only).
    v_cur := null;
    update public.hunt_sessions set refusals = 0
     where id in (select (e.value->>'session')::uuid from jsonb_array_elements(p_members) e) and refusals > 0;
    -- THE INSTANCE: its world (none once no session of it is open), swing counter and clock; the count starts over.
    select count(*) into v_n from public.hunt_sessions h where h.instance_id = p_instance and h.ended_at is null;
    -- CALL-SERIES: the next fight starts in a fresh room (no stored world) with no record of the last one (hunt_session_tally.fight is ONE
    -- fight's: the losing line reads it; each member's own tally write landed after its step, so it is cleared here), and the plan ends with this settle.
    if coalesce((nullif(current_setting('hr.boss_plan', true), '')::jsonb->>'next')::boolean, false) then
      v_world := null;
      -- TRAIT-PIECES (1071-trait-pieces.sql): each open session's tally cleared by its own id, the scope a reader of this body can see
      -- (tests/selfcheck-no-global-dml.mjs: an owner column bound to a declared name); the same rows 2027-04-24's join cleared.
      for v_sid in select h.id from public.hunt_sessions h where h.instance_id = p_instance and h.ended_at is null order by h.id loop
        update public.hunt_session_tally t set fight = null where t.session_id = v_sid and t.fight is not null;
      end loop;
    end if;
    perform set_config('hr.boss_plan', '', true);
    perform set_config('hr.danger_window', '', true);  -- DANGER-SCALE (1056-danger-scale.sql): the proof was this settle's members' only
    update public.hunt_instances
       set world = case when v_n > 0 then v_world end, world_swing = v_wsw,
           settled_to = v_to, next_swing_at = v_to, refusals = 0, version = version + 1
     where id = p_instance;
  exception when sqlstate 'HR000' then
    get stacked diagnostics v_code = message_text, v_detail = pg_exception_detail;
    perform set_config('hr.hunt_session', '', true);
    perform set_config('hr.frame_defer', '', true);   -- FRAME-PUSH: a refused settle sends nothing
    perform set_config('hr.boss_plan', '', true);     -- CALL-SERIES: a refused settle plans nothing
    return public.hr_hunt_settle_refused(p_instance, p_world_from, v_first,
      jsonb_build_object('ok', false, 'error', v_code, 'stage', 'instance',
        'detail', case when v_detail ~ '^\{.*\}$' then v_detail::jsonb end)
      -- PARTY-ISOLATION: the member whose own half raised it; hr_hunt_settle_refused counts it on that seat alone.
      || case when v_cur is not null then jsonb_build_object('member', v_cur) else '{}'::jsonb end);
  end;
  -- FRAME-PUSH (2026-12-25-frame-push-revive.sql): THE COMMIT POINT. Every member's rows, the purse bills and the
  -- instance row have landed: ONE frame per member, in lock order, of the state the database now holds (hr_frame_send:
  -- only to a character open in a client, never the requester's own echo, a fresh projection only for a watched one).
  -- A push failure never fails the settle: hr_frame_send swallows its own errors, and this handler stands behind it.
  perform set_config('hr.frame_defer', '', true);
  -- BEST-AT-END (1536-best-with-the-end.sql): a hunt that ended here folds its best now, not at the transaction's end, so the projection and the frames below say it.
  if v_n < jsonb_array_length(p_members) then
    set constraints public.hr_hunt_best_on_end immediate;
    set constraints public.hr_hunt_best_on_end deferred;
  end if;
  v_proj := case when p_project_user is not null then public.hr_state_of(p_project_user, p_project_slot) end;
  begin
    for v_m in select e.value from jsonb_array_elements(p_members) e order by (e.value->>'user')::uuid, (e.value->>'slot')::int loop
      -- WATCHED-SETTLE-COST (2027-03-31-watched-settle-cost.sql): the frame to a hero of the asker's own account that is not
      -- on its screen waits for the next mark of hr_tick_config.frame_own_s (0 = never held); its news never waits.
      continue when public.hr_frame_own_held(v_m, p_project_user, p_project_slot, v_i.settled_to, v_to);
      perform public.hr_frame_send((v_m->>'user')::uuid, (v_m->>'slot')::int,
        case when (v_m->>'user')::uuid = p_project_user and (v_m->>'slot')::int = p_project_slot then v_proj end);
    end loop;
  exception when others then
    raise warning 'hr_hunt_apply_instance: frames for % not sent (%) — the settle is committed anyway', p_instance, sqlerrm;
  end;
  return jsonb_build_object('ok', true, 'members', v_out,
    'instance', jsonb_build_object('id', p_instance, 'world_swing', v_wsw, 'settled_to', v_to),
    'state', v_proj);
end $function$;
do $post$
declare v_md5 text := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_hunt_apply_instance(uuid,bigint,jsonb,jsonb,uuid,integer)'::regprocedure);
begin
  if v_md5 <> '3feaa7956728bdbd6f165c09cdb02825' then raise exception 'HEARTH-STOCK: hr_hunt_apply_instance came out as %, not the body reviewed', v_md5; end if;
end $post$;

-- ── THE SPLICES: each body pinned before and after, so another file's change is never overwritten blind ──
do $mig$
declare v_def text; v_md5 text; e record;
begin
  for e in select * from (values
    -- a rule with the key keeps it, clamped; a rule without one is the rule it was, letter for letter
    ('public.hr_flame_stoke_clamp(jsonb)', 'be8ed1d0bf994e9c5a787e5d38230758', '82e620136018a68637513b50c1549747',
     $was$                            'sell_rest', coalesce(p_rule->'sell_rest', 'false'::jsonb) = 'true'::jsonb);
$was$, $now$                            'sell_rest', coalesce(p_rule->'sell_rest', 'false'::jsonb) = 'true'::jsonb)
         -- HEARTH-STOCK (2821-hearth-stock-burn.sql): how many of each trade material stay when Auto-Burn burns held stock; no key is off
         || case when jsonb_typeof(p_rule->'stock_keep') = 'number'
                 then jsonb_build_object('stock_keep', greatest(0, least(1000000, floor((p_rule->>'stock_keep')::numeric)))::bigint) else '{}'::jsonb end;
$now$),
    ('public.hr_flame_settle(uuid,text,jsonb)', 'ddd9c3482da3318fe575d6302fddee51', '7ec8ba0629dd0589862c74c247687dc7',
     $was$    v_spans := '[]'::jsonb; v_tops := '{}'::jsonb;
$was$, $now$    -- HEARTH-STOCK (2821-hearth-stock-burn.sql): the accounts whose rule burns held stock, for the settle's own step once the loot has landed
    if f.stoke ? 'stock_keep' then
      perform set_config('hr.flame_stock', coalesce(current_setting('hr.flame_stock', true), '') || v_u::text || ',', true); end if;
    v_spans := '[]'::jsonb; v_tops := '{}'::jsonb;
$now$),
    ('public.hr_ledger_fold_model(text,text)', 'e910e69598cfe60d937ecdcbc45a4322', '0e437b08ddda072610abdd328f8efe79',
     $was$  end if;
  return null;
$was$, $now$  elsif p_kind = 'shop' and p_intent = 'flame_burn:stock' then
    -- HEARTH-STOCK (2821-hearth-stock-burn.sql): hr_flame_stock_burn, a few rows an hour on a hunting account that turned it on.
    return '{"reason": "label", "units": "sum", "items": {"*": "sum"}, "stored": {"*": "sum"}}'::jsonb;
  end if;
  return null;
$now$)) x(sig, pre, post, was, now) loop
    v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = e.sig::regprocedure);
    continue when v_md5 = e.post;   -- a second apply changes nothing
    if v_md5 is distinct from e.pre then raise exception 'HEARTH-STOCK: % is not the body this file edits (md5 %); re-derive', e.sig, v_md5; end if;
    v_def := replace(pg_get_functiondef(e.sig::regprocedure), chr(13), '');
    if length(v_def) - length(replace(v_def, e.was, '')) <> length(e.was) then raise exception 'HEARTH-STOCK: % does not hold its edit exactly once', e.sig; end if;
    execute replace(v_def, e.was, e.now);
    v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = e.sig::regprocedure);
    if v_md5 is distinct from e.post then raise exception 'HEARTH-STOCK: % came out as %, not the body reviewed', e.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §4 SELF-CHECK, executed and rolled back: an account of three heroes, two of them in the settle ──
do $chk$
declare
  v_u uuid := gen_random_uuid(); v_inst uuid := gen_random_uuid(); v_s uuid[]; v_g text; v_m jsonb; v_room bigint; v_n bigint; v_h bigint; v_want bigint; v jsonb;
  v_base jsonb := public.hr_flame_stoke_clamp('{"keep": "full"}'::jsonb);
begin
  -- the clamp: no key, no change; a number is held to 0 to 1,000,000 and floored; anything else is off
  if v_base ? 'stock_keep' or public.hr_flame_stoke_clamp('{"keep": "full", "stock_keep": "5"}') is distinct from v_base
     or public.hr_flame_stoke_clamp('{"keep": "full", "stock_keep": null}') is distinct from v_base
     or public.hr_flame_stoke_clamp('{"keep": "full", "stock_keep": -4}') is distinct from v_base || '{"stock_keep": 0}'
     or public.hr_flame_stoke_clamp('{"keep": "full", "stock_keep": 12.9}') is distinct from v_base || '{"stock_keep": 12}'
     or public.hr_flame_stoke_clamp('{"keep": "full", "stock_keep": 1e30}') is distinct from v_base || '{"stock_keep": 1000000}' then
    raise exception 'CHECK: the kept number is not clamped as it should be'; end if;
  begin
    select g.hunt_id into v_g from public.hr_hunt_grounds g order by g.hunt_id limit 1;
    insert into auth.users (id) values (v_u);
    insert into public.player_state (user_id, slot, bank_cap) select v_u, s, 50 from generate_series(0, 2) s;
    insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at) values (v_inst, v_g, 'party', now(), now());
    with n as (insert into public.hunt_sessions (user_id, slot, hunt_id, instance_id, entered_at, hunt_from, settled_to, next_swing_at)
      select v_u, s, v_g, v_inst, now(), now(), now(), now() from generate_series(0, 1) s returning id, slot) select array_agg(id order by slot) into v_s from n;
    insert into public.hunt_flame (session_id, user_id, slot, luck_pm, top) select x.id, v_u, x.n - 1, 0, 1 from unnest(v_s) with ordinality x(id, n) on conflict (session_id) do nothing;
    v_m := jsonb_build_array(jsonb_build_object('user', v_u, 'slot', 0, 'session', v_s[1]), jsonb_build_object('user', v_u, 'slot', 1, 'session', v_s[2]));
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, 'bones', 60), (v_u, 1, 'bones', 50), (v_u, 2, 'bones', 40), (v_u, 0, 'bone_chips', 500);
    insert into public.account_bank (user_id, item_id, qty) values (v_u, 'bones', 30), (v_u, 'big_bones', 20);
    insert into public.company_flame (user_id, height_mpts, stoke) values (v_u, 0, v_base)
      on conflict (user_id) do update set height_mpts = 0, stoke = excluded.stoke;
    v_room := public.hr_flame_room_mpts(1);
    -- OFF, the default: nothing moves
    if public.hr_flame_stock_burn(v_u, v_m) <> 0 then raise exception 'CHECK: a rule without the key burned'; end if;
    -- keep 100: of 180 Bones 80 burn, Storage's 30 first, then 50 of the first hero's; Big Bones are under the number, Bone Chips are not a trade's
    update public.company_flame set stoke = v_base || '{"stock_keep": 100}' where user_id = v_u;
    v_n := public.hr_flame_stock_burn(v_u, v_m);
    select f.height_mpts into v_h from public.company_flame f where f.user_id = v_u;
    v_want := public.hr_flame_worth_mpts(80, (select q.band from public.hr_flame_fuel q where q.item_id = 'bones'), public.hr_flame_top_of(v_u));
    select jsonb_object_agg(i.slot || ':' || i.item_id, i.qty) into v from public.player_inventory i where i.user_id = v_u;
    if v_n <> 80 or v_h <> v_want or v is distinct from '{"0:bones": 10, "1:bones": 50, "2:bones": 40, "0:bone_chips": 500}'::jsonb
       or (select jsonb_object_agg(a.item_id, a.qty) from public.account_bank a where a.user_id = v_u) is distinct from '{"big_bones": 20}'::jsonb then
      raise exception 'CHECK: keep 100 burned % to a height of % (want 80 to %) and left %', v_n, v_h, v_want, v; end if;
    select l.meta into v from public.player_ledger l where l.user_id = v_u and l.intent = 'flame_burn:stock';
    if v is distinct from '{"reason": "flame_stock", "items": {"bones": 80}, "stored": {"bones": 30}, "units": 80}'::jsonb
       or public.hr_hearth_fire_remains('shop', 'flame_burn:stock', v) <> 80
       or coalesce((public.hr_ledger_meta_plan(public.hr_ledger_fold_model('shop', 'flame_burn:stock'), v)->>'ok')::boolean, false) is not true
       or public.hr_ledger_fold_model('shop', 'flame_burn:bones:80') is not null
       or (select hf.units from public.hunt_flame hf where hf.session_id = v_s[1]) <> 80 then
      raise exception 'CHECK: the burn is journalled as %', v; end if;
    if public.hr_flame_stock_burn(v_u, v_m) <> 0 then raise exception 'CHECK: asked again with 100 held, more burned'; end if;
    -- a locked stack and the bag of a hero who is elsewhere are counted and never taken
    update public.company_flame set stoke = v_base || '{"stock_keep": 0}' where user_id = v_u;
    insert into public.player_item_rules (user_id, slot, item_id, locked) values (v_u, 1, 'bones', true) on conflict (user_id, slot, item_id) do update set locked = true;
    v_n := public.hr_flame_stock_burn(v_u, v_m);
    select jsonb_object_agg(i.slot || ':' || i.item_id, i.qty) into v from public.player_inventory i where i.user_id = v_u;
    if v_n <> 30 or v is distinct from '{"1:bones": 50, "2:bones": 40, "0:bone_chips": 500}'::jsonb then raise exception 'CHECK: keep 0 burned % and left %', v_n, v; end if;
    -- never past the target, and not for a small gap while the hunt is out; a hunt that ended tops up whatever is missing
    insert into public.account_bank (user_id, item_id, qty) values (v_u, 'bones', 100000);
    update public.company_flame set stoke = v_base || '{"keep": "two_thirds", "stock_keep": 0}' where user_id = v_u;
    perform public.hr_flame_stock_burn(v_u, v_m);
    select f.height_mpts into v_h from public.company_flame f where f.user_id = v_u;
    if v_h > (v_room * 667) / 1000 or v_h < (v_room * 667) / 1000 - 20 then raise exception 'CHECK: Keep 2/3 filled to % of a room of %', v_h, v_room; end if;
    update public.company_flame set height_mpts = v_h - v_room / 25 where user_id = v_u;
    if public.hr_flame_stock_burn(v_u, v_m) <> 0 then raise exception 'CHECK: a gap under a twentieth of the room burned mid-hunt'; end if;
    update public.hunt_sessions set ended_at = now(), end_reason = 'left' where id = v_s[2];
    if public.hr_flame_stock_burn(v_u, v_m) < 1 then raise exception 'CHECK: a hunt that ended left the fire short'; end if;
    update public.company_flame set height_mpts = 0, stoke = v_base || '{"keep": "off", "stock_keep": 0}' where user_id = v_u;
    if public.hr_flame_stock_burn(v_u, v_m) <> 0 then raise exception 'CHECK: Off burned'; end if;
    raise exception 'ROLLBACK-OK';
  exception when others then
    if sqlerrm <> 'ROLLBACK-OK' then raise; end if;
  end;
  if has_function_privilege('authenticated', 'public.hr_flame_stock_burn(uuid,jsonb)', 'execute') or has_function_privilege('anon', 'public.hr_flame_stock_burn(uuid,jsonb)', 'execute') then
    raise exception 'CHECK: a client can call the burn'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
