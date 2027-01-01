-- supabase/current/hr_account_quiet.sql: hr_account_quiet AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_account_quiet

CREATE OR REPLACE FUNCTION public.hr_account_quiet(p_user uuid, p_final boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_m record; v_o record; v_s public.hunt_sessions%rowtype; v_h record; v_p record;
  v_parties int := 0; v_waits int := 0; v_hunts int := 0; v_listings int := 0; v_jobs int := 0; v_plans int := 0;
begin
  -- (1) PARTIES, AS THE PLAYER'S OWN LEAVE PARTY (hr_hunt_party_leave): the party row, then the hero. A seat whose hero is in town goes
  --     now: the next seat leads (hr_party_drop), the seats left are told, a party left with nobody to wait for closes
  --     (hr_party_close_if_alone). A seat whose hero still hunts in that party WAITS: its hero gets its own Leave (S-90's exit window)
  --     and the seat, its lead and its hold stay as they are, because a settle reads them back to its window's start (who leads, who
  --     holds, who was removed: hr_hunt_instance_read). The next sweep takes the seat once that hunt has closed, as the player's own
  --     Leave party would. The purge takes every seat (p_final): it has ended every hunt of the account first.
  for v_m in select m.party_id, m.slot from public.hunt_party_members m where m.user_id = p_user order by m.party_id, m.seat loop
    perform 1 from public.hunt_parties where id = v_m.party_id for update;
    v_s := public.hr_hunt_lock(p_user, v_m.slot);
    if v_s.id is not null and v_s.instance_id = v_m.party_id then
      perform public.hr_hunt_leave_pending(p_user, v_m.slot);
      if not p_final then v_waits := v_waits + 1; continue; end if;
    end if;
    perform public.hr_party_drop(v_m.party_id, p_user, v_m.slot);
    for v_o in select o.user_id, o.slot from public.hunt_party_members o where o.party_id = v_m.party_id order by o.seat loop
      perform public.hr_party_notice(v_o.user_id, v_o.slot, 'left', p_user, v_m.slot);
    end loop;
    perform public.hr_party_close_if_alone(v_m.party_id);
    v_parties := v_parties + 1;
  end loop;
  -- A pinned lead names them: unpinned, party by party (keyed by its own id).
  for v_p in select p.id from public.hunt_parties p where p.lead_pin_user = p_user and p.closed_at is null order by p.id loop
    update public.hunt_parties set lead_pin_user = null, lead_pin_slot = null where id = v_p.id;
  end loop;
  delete from public.hunt_party_invites where from_user = p_user or to_user = p_user;

  -- (2) HUNTS: the player's own Leave on every hero (pending, never at once). Idempotent.
  for v_h in select ps.slot from public.player_state ps where ps.user_id = p_user order by ps.slot loop
    v_s := public.hr_hunt_leave_pending(p_user, v_h.slot);
    if v_s.id is not null then v_hunts := v_hunts + 1; end if;
  end loop;
  -- What the itinerary queued for a hunt's end (a training, a keep-going press) is waited, and a leave-then plan is dropped.
  update public.hunt_sessions set after_done = jsonb_build_object('state', 'waited', 'why', 'account_leaving', 'at', now())
   where user_id = p_user and (after_done->>'state') in ('pending', 'keep', 'back' /* HERO-BACK (3602-hero-back.sql) */);
  update public.hunt_leave_plans set state = 'dropped', why = 'account_leaving', done_at = now()
   where user_id = p_user and state = 'waiting';
  get diagnostics v_plans = row_count;

  -- (3) THE MARKET: every stack and piece listing ends now and comes home through the expiry sweep's own path (journalled, the fee
  --     kept as on any expiry). A listing a buy holds this instant is skipped by the sweep and taken by the next one.
  update public.market_listings set expires_at = now() where user_id = p_user and expires_at > now();
  update public.market_piece_listings set expires_at = now() where user_id = p_user and expires_at > now();
  -- MARKET-WANTED (1457-market-wanted.sql): and every Wanted order, its held gold coming home through the same sweep.
  update public.market_wanted set expires_at = now() where user_id = p_user and expires_at > now();
  if exists (select 1 from public.market_listings where user_id = p_user)
     or exists (select 1 from public.market_piece_listings where user_id = p_user)
     or exists (select 1 from public.market_wanted where user_id = p_user) then
    v_listings := public.hr_market_expire(200, p_user);
  end if;

  -- (4) TOWN JOBS: each hero with no hunt idles (the pointer's own writer).
  for v_h in select ps.slot from public.player_state ps where ps.user_id = p_user and ps.active_kind is distinct from 'idle' order by ps.slot loop
    v_s := public.hr_hunt_lock(p_user, v_h.slot);
    if v_s.id is null then
      perform public.hr_hunt_point(p_user, v_h.slot, null);
      v_jobs := v_jobs + 1;
    end if;
  end loop;

  -- (5) GONE FROM THE WORLD: presence and town bodies now. The play cap's claim and network records stay while a hero of the account
  --     still hunts (its Leave's last window settles under them, Security 2026-12-17); the sweep after its last hunt closes takes them.
  delete from public.character_presence where user_id = p_user;
  delete from public.social_presence where user_id = p_user;
  delete from public.town_bodies where user_id = p_user;
  delete from public.town_positions where user_id = p_user;
  delete from public.town_seen where user_id = p_user;
  delete from public.town_moves where user_id = p_user;
  if not exists (select 1 from public.hunt_sessions h where h.user_id = p_user and h.ended_at is null) then
    delete from public.session_claims where user_id = p_user;
    delete from public.account_play_net where user_id = p_user;
    delete from public.hero_play_net where user_id = p_user;
  end if;

  -- (6) THE BOARDS, from their next refresh.
  insert into public.hr_lb_hidden (user_id, slot, reason, note)
    select p_user, null, 'leaving', 'Set to be deleted (1322-account-privacy.sql).'
     where not exists (select 1 from public.hr_lb_hidden h where h.user_id = p_user and h.slot is null);

  return jsonb_build_object('parties', v_parties, 'seats_waiting', v_waits, 'hunts', v_hunts, 'listings', v_listings, 'jobs', v_jobs, 'plans', v_plans);
end $function$;
