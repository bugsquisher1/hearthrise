-- supabase/current/hr_hunt_enter_for.sql: hr_hunt_enter_for AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_enter_for

CREATE OR REPLACE FUNCTION public.hr_hunt_enter_for(p_uid uuid, p_slot integer, p_hunt text, p_bag jsonb, p_preset integer, p_hours integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- PARTY-FLOW (2026-10-28-party-flow.sql): a ground-less party matches no hunt; a restarted instance takes the new ground.
  -- TOWN-YIELDS (2026-10-30-town-activity-yields.sql): a town activity yields to the hunt instead of refusing it.
  -- SETUP-PER-GROUND (2026-12-05-hunt-setup-per-ground.sql): the locks first, then ONE predicate
  -- (hr_hunt_enter_check, the party view's seat readiness asks the same), and nothing is written before it answers;
  -- the set the session opened on is remembered for the ground (hunt_density.preset).
  -- PLAY-CAP (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's play lock before the
  -- predicate, then the account's cap (hr_play_refusal) on a hero not playing yet; the pointer's trigger (hr_play_cap_guard) stamps
  -- the hero's network, which only the market's same-network check reads.
  -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11): once the predicate and the play cap pass, before the session
  -- opens (a take is made in town), the hero's standing takes land (hr_tally_own_land, under the locks below): every door's start.
  -- PARTY-INSTANCE-RESET (2027-02-10-party-instance-reset.sql): a restarted party instance starts every per-hunt column
  -- over (#60), its density and its strike count included.
  -- STORAGE-FIRST (1127-storage-first.sql): after the predicate, under the account's Storage key when it is free (tried, never waited
  -- for), the hunt's worth of each own food and drink the bar names from Storage into the bag and so into the pack (hr_hunt_storage_draw).
  v_uid  uuid := p_uid;
  v_r    jsonb;
  v_st   public.player_state%rowtype;
  v_line jsonb; v_item text; v_qty bigint; v_ess boolean;
  v_id uuid;
  v_party uuid; v_p public.hunt_parties%rowtype; v_seat int := 0;
  v_i    public.hunt_instances%rowtype;
  v_from timestamptz; v_tick bigint;
  v_pre  jsonb;  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): this door's share as a press decided it before the draw, or null
begin
  if v_uid is null or p_slot is null or p_slot < 0 or p_slot > 5 then return jsonb_build_object('ok', false, 'error', 'bad_slot'); end if;
  -- IN-TOWN (2730-training-in-town.sql): a training session plays no supply, so its hero's bag keeps them all, whatever pack a door names
  if p_bag is null or not public.hr_hunt_away(p_hunt) then p_bag := '[]'::jsonb; end if;

  -- THE LOCKS (order: the party row, the character, the bag's stock rows), then the one predicate.
  -- PARTY-TRAINS (1687-job-then-train.sql): the training door opens a member's session on its OWN instance, never the party's: the party's
  -- instance keeps its ground and its clock, and its Start finds this seat busy (hunt_open) as it finds a seat at a job (trade_job_open).
  v_party := case when (current_setting('hr.training', true) is not distinct from p_hunt and exists (select 1 from public.hr_training_grounds t where t.hunt_id = p_hunt)) then null else public.hr_hunt_party_of(v_uid, p_slot) end;
  if v_party is not null then
    select * into v_p from public.hunt_parties where id = v_party for update;
    select m.seat into v_seat from public.hunt_party_members m where m.party_id = v_party and m.user_id = v_uid and m.slot = p_slot;
  end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if jsonb_typeof(p_bag) = 'array' then
    perform 1 from public.player_inventory pi
     where pi.user_id = v_uid and pi.slot = p_slot
       and pi.item_id in (select l->>'item' from jsonb_array_elements(p_bag) l where jsonb_typeof(l) = 'object')
     order by pi.item_id for update;
  end if;
  -- THE PLAY CAP'S LOCK (2027-01-19-play-cap.sql; per account only since 1183-play-cap-account.sql): the account's (hr_play_lock_for),
  -- after the character's and before any count is read, so a second start on this account waits here until this one commits, then
  -- counts it.
  perform public.hr_play_lock_for(v_uid);
  v_r := public.hr_hunt_enter_check(v_uid, p_slot, p_hunt, p_bag, p_preset, p_hours);
  if v_r is not null then return v_r; end if;
  -- THE PLAY CAP (Tyler 2026-12-07: per ACCOUNT, never per network): a hero not playing yet enters only beside fewer than the cap
  -- other playing heroes of its account. One already playing (a town activity, which yields below) adds nobody and is never refused here.
  if not public.hr_playing(v_uid, p_slot) then
    v_r := public.hr_play_refusal(v_uid, p_slot, null);
    if v_r is not null then return v_r; end if;
  end if;
  -- TALLY-OWN-TAKE: the hero's standing takes, at its start
  perform public.hr_tally_own_land(v_uid, p_slot);
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;

  -- A TOWN ACTIVITY YIELDS TO THE HUNT (live v0.2.11): gathering, an artisan run or training stops here and the
  -- hunt pointer replaces it (hr_hunt_point below); it is journalled with the instant it was last settled to.
  if v_st.active_kind in ('gather', 'artisan', 'training') then
    insert into public.player_ledger (user_id, slot, kind, intent, meta)
      values (v_uid, p_slot, 'hunt', 'activity_yield',
              jsonb_build_object('kind', v_st.active_kind, 'id', v_st.active_id, 'settled_to', v_st.accrued_to, 'hunt', p_hunt));
  end if;

  -- THE ARRIVAL: after the walk; a party member's on the instance's boundaries.
  -- NEVER BEFORE THE STAMINA STAMP (2026-10-28): the last session's settle may have
  -- run to the swing boundary just past its leave (stamina_at = that window's end),
  -- and with no walk (travel_s 0) a hunt entered within that swing would open BEHIND
  -- it: every settle of it would refuse stamina_ahead, forever.
  v_from := greatest(date_trunc('milliseconds', now() + make_interval(secs => (select travel_s from public.hr_hunt_travel where hunt_id = p_hunt))),
                     v_st.stamina_at);
  if v_party is not null then
    v_tick := public.hr_hunt_limit('swing_interval_ms');
    select * into v_i from public.hunt_instances where id = v_party for update;
    if not found then
      insert into public.hunt_instances (id, hunt_id, kind, settled_to, next_swing_at)
        values (v_party, p_hunt, 'party', v_from, v_from);
    elsif not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
      -- No open session: the instance restarts its clock here, on the party's ground of this start, with
      -- no world (the swing counter and the version keep counting forward). PARTY-INSTANCE-RESET: every per-hunt
      -- column starts over with it: no density (the session opened below fires hr_hunt_density_freeze, which freezes
      -- the leader's pick for THIS ground) and no strikes (a dead hunt's refusals never shorten this one's fuse).
      update public.hunt_instances set hunt_id = p_hunt, world = null, settled_to = v_from, next_swing_at = v_from,
                                       density = null, refusals = 0, version = version + 1
       where id = v_party;
    else
      v_from := v_i.next_swing_at + make_interval(secs => ceil(greatest(0, extract(epoch from (v_from - v_i.next_swing_at)) * 1000)
                                                               / v_tick) * v_tick / 1000.0);
    end if;
  end if;
  v_id := public.hr_hunt_open_session(v_uid, p_slot, p_hunt, null, p_preset, p_hours, v_party, v_from, coalesce(v_seat, 0));
  -- STORAGE FIRST, THEN THE STORE (QA pass 15): the hunt's worth of each own food and drink the bar this session runs names, Storage -> bag,
  -- added to the bag's line; the pack below moves the line into the hunt as ever, and the store tops it up inside the hunt behind it.
  -- THE ACCOUNT'S STORAGE KEY (hr:depot, hr_bank_move's) is TRIED, never waited for: a party start already holds its seats' play locks
  -- (hr_play_lock_seats) and hr_carry_on takes this key before them, so a wait here could cross the two. A start that finds the key held
  -- by another of the account's writes draws nothing (the store tops up, as before this file); one inside hr_carry_on holds it already.
  v_pre := public.hr_hunt_depot_share_of(v_uid, p_slot);
  -- IN-TOWN (2730-training-in-town.sql): training uses no supply, so none leaves Storage for it
  if public.hr_hunt_away(p_hunt) and exists (select 1 from public.account_bank b join public.hr_hunt_supplies q on q.item_id = b.item_id and q.kind in ('heal', 'mana')
              where b.user_id = v_uid and b.qty > 0) then
    if pg_try_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0)) then
      p_bag := public.hr_hunt_storage_draw(v_uid, p_slot, p_bag, p_hours)->'bag';
    end if;
  end if;
  -- STORAGE-RESTOCK (1176-hunt-restock-storage.sql): THE START'S TOP-UP: each own item the bar names (food, drink, the ticked runes it can
  -- cast, its ammo, the worn whetstone) whose line is under its low mark is topped up to its fill mark from Storage, past what this press
  -- still holds back for its other heroes; never at a door whose Storage the press withdrew itself (Carry on).
  p_bag := public.hr_hunt_depot_topup(v_uid, p_slot, v_id, p_bag, v_pre);
  for v_line in select value from jsonb_array_elements(p_bag) loop
    v_item := v_line->>'item'; v_qty := (v_line->>'qty')::bigint;
    v_ess := coalesce((v_line->>'essential')::boolean, (select essential from public.hr_hunt_supplies where item_id = v_item));
    update public.player_inventory set qty = qty - v_qty
     where user_id = v_uid and slot = p_slot and item_id = v_item and qty > v_qty;
    if not found then
      delete from public.player_inventory where user_id = v_uid and slot = p_slot and item_id = v_item and qty = v_qty;
      -- The stock was proved under its row lock: a line that matches neither is a broken invariant, never a free load.
      if not found then raise exception 'hr_hunt_enter_for: the stock of % moved under its lock', v_item; end if;
    end if;
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential)
      values (v_id, v_uid, p_slot, v_item, v_qty, v_qty, v_ess);
    perform public.hr_hunt_ledger_pair(v_uid, p_slot, null, v_id, v_item, v_qty, 'hunt_pack');
  end loop;
  perform public.hr_hunt_point(v_uid, p_slot, p_hunt);
  update public.hunt_sessions set version = version + 1 where id = v_id;
  -- THE SETUP THIS GROUND WAS ENTERED ON (A #2): the set the session opened on, beside the ground's density pick.
  insert into public.hunt_density as d (user_id, slot, hunt_id, density, preset, updated_at)
    values (v_uid, p_slot, p_hunt, 0, (select h.preset from public.hunt_sessions h where h.id = v_id), now())
    on conflict (user_id, slot, hunt_id) do update set preset = excluded.preset, updated_at = now();

  -- THE FLOOR IS A WARNING (Tyler 2026-10-18; 2026-10-25-hunt-floor-warning.sql): admitted under
  -- band[0] within the margin, the answer says so and the picker warns.
  return jsonb_build_object('ok', true, 'session_id', v_id, 'session', public.hr_hunt_view(v_id),
                            'version', (select version from public.player_state where user_id = v_uid and slot = p_slot),
                            'below_range', public.hr_hunt_below_range(v_uid, p_slot, p_hunt));
end $function$;
