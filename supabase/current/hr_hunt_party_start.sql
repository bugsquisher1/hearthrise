-- supabase/current/hr_hunt_party_start.sql: hr_hunt_party_start AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_hunt_party_start

CREATE OR REPLACE FUNCTION public.hr_hunt_party_start(p_slot integer, p_hunt text, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  -- TOWN-YIELDS (2026-10-30-town-activity-yields.sql): a not-ready seat names the hunt it is in.
  -- PARTY-FINDER (2026-12-07-party-finder.sql): each seat is judged by hr_party_seat_ready, the predicate the party
  -- view's `ready` shows, then entered by hr_hunt_enter_for (which asks it again under its locks).
  -- PLAY-CAP (2027-01-19-play-cap.sql): the seats' characters, then their accounts' and networks' play locks, before
  -- the first seat is entered.
  -- PARTY-PENDING-START (1106-party-pending-start.sql): each free own hero planned beside a seat (1051's hero_plans.party_with) is
  -- seated by this Start when it walks in with it; one that cannot go now stays planned and is named.
  -- PARTY-START-LEAVES-AWAY (1127-party-start-leaves-away.sql): an away seat stays in town with its seat kept, named in `left`, as a
  -- Carry on leaves it; it joins the running hunt by its own Enter. A seat that is here and cannot go still holds the Start back.
  -- BOOT-ONE-READ (1183-boot-one-read.sql): the ok answer carries every hero of the CALLER's account the Start touched, whole.
  c_verb constant text := 'hunt_party_start';
  v_uid uuid := auth.uid(); v_r jsonb; v_pid uuid; v_p public.hunt_parties%rowtype;
  v_m record; v_last public.hunt_sessions%rowtype; v_not jsonb := '[]'::jsonb; v_n int := 0; v_why jsonb;
  v_id uuid; v_js int[]; v_j int; v_joined jsonb := '[]'::jsonb; v_waiting jsonb := '[]'::jsonb; v_left jsonb := '[]'::jsonb;
  v_envs jsonb;
  -- TOLD-FIRST (1912-party-told-before-bold.sql): the Risk this Start plays where it can kill, the friends not told of it for long enough yet, and the longest wait.
  v_bold text; v_told int; v_wait int; v_tell jsonb := '[]'::jsonb; v_untold jsonb := '[]'::jsonb;
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  -- ONE KEY, ONE GROUND (2130-party-start-rules.sql): the receipt names the ground, so a key answers for no other.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, c_verb || ':' || coalesce(left(p_hunt, 64), ''));
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  if p_hunt is null or not exists (select 1 from public.hr_hunt_grounds g where g.hunt_id = p_hunt) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_ground')); end if;
  v_pid := public.hr_hunt_party_of(v_uid, p_slot);
  if v_pid is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  -- THE PLANNED HEROES (PARTY-PENDING-START): the caller's own, free, planned beside a seat of this party and not in it yet (judged again
  -- under the locks by hr_company_seat_pending). THE PARTIES, SORTED: this one and each one such a hero sits in now (its seat there goes).
  select coalesce(array_agg(hp.slot order by hp.slot), '{}'::int[]) into v_js from public.hero_plans hp
   where hp.user_id = v_uid and hp.party_with is not null
     and exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid and m.slot = hp.party_with)
     and not exists (select 1 from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid and m.slot = hp.slot)
     and not exists (select 1 from public.hunt_sessions h where h.user_id = v_uid and h.slot = hp.slot and h.ended_at is null);
  for v_id in select distinct q.p from (select v_pid as p union all select public.hr_hunt_party_of(v_uid, j) from unnest(v_js) j) q
               where q.p is not null order by 1 loop
    perform 1 from public.hunt_parties where id = v_id for update;
  end loop;
  select * into v_p from public.hunt_parties where id = v_pid;
  if v_p.closed_at is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_party')); end if;
  if not (v_p.leader_user = v_uid and v_p.leader_slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_leader')); end if;
  -- A party already hunting keeps its ground until every member is out.
  if v_p.hunt_id is distinct from p_hunt
     and exists (select 1 from public.hunt_sessions h where h.instance_id = v_pid and h.ended_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'party_hunting', 'hunt', v_p.hunt_id)); end if;
  -- THE PLAY CAP'S LOCK ORDER (2027-01-19-play-cap.sql): every seat this Start may enter, its character first, in seat
  -- order as the loop below takes them; then every account and network those seats count against, each sorted
  -- (hr_play_lock_seats). So no start of one of these heroes elsewhere holds a character this Start waits for while it
  -- waits for an account this Start holds, and two Starts that share accounts take them in one order.
  for v_m in select m.user_id, m.slot from public.hunt_party_members m
              where m.party_id = v_pid
                and not exists (select 1 from public.hunt_sessions h
                                 where h.user_id = m.user_id and h.slot = m.slot and h.ended_at is null)
              order by m.seat loop
    perform public.hr_hunt_lock(v_m.user_id, v_m.slot);
  end loop;
  -- ...and the planned heroes' (PARTY-PENDING-START; the caller's own account, already among the seats' accounts).
  foreach v_j in array v_js loop
    perform public.hr_hunt_lock(v_uid, v_j);
  end loop;
  perform public.hr_play_lock_seats(v_pid);
  -- TOLD-FIRST: the hunt's own row, so a settle in hand commits before its Risk is read.
  perform 1 from public.hunt_instances where id = v_pid for update;
  -- START-KEPT (3260-start-kept.sql): this press is the one that counts now; a kept one is over.
  delete from public.hunt_start_kept k where k.user_id = v_uid and k.slot = p_slot;
  select s.risk into v_bold from public.hr_danger_stances s
   where s.risk = coalesce(public.hr_party_hunt_risk(v_pid), public.hr_hero_risk_for(v_uid, p_slot, p_hunt)) and not s.break_off;
  -- EVERY SEAT THAT IS HERE, OR NONE: one subtransaction (the ground included), rolled back when any seat that is here cannot enter.
  begin
    update public.hunt_parties set hunt_id = p_hunt where id = v_pid and hunt_id is distinct from p_hunt;
    -- THE PENDING SEATS (PARTY-PENDING-START), each in its own subtransaction: seated through 1051's one rule, then judged as this Start
    -- judges a seat; one that cannot walk in now goes back, still planned. A Start refused below puts every one back.
    foreach v_j in array v_js loop
      begin
        if public.hr_company_seat_pending(v_uid, v_j) = 'seated' then
          v_why := public.hr_party_seat_ready(v_pid, v_uid, v_j, p_hunt, v_uid, now());
          if coalesce(v_why->>'ok', 'false') <> 'true' then
            raise exception using errcode = 'HRQ01', message = coalesce(v_why->>'error', 'refused'); end if;
          v_joined := v_joined || to_jsonb(public.hr_character_name(v_uid, v_j));
        end if;
      exception when sqlstate 'HRQ01' then
        v_waiting := v_waiting || jsonb_build_array(jsonb_build_object('name', public.hr_character_name(v_uid, v_j), 'error', sqlerrm));
      end;
    end loop;
    for v_m in select m.user_id, m.slot, m.seat, m.joined_at from public.hunt_party_members m where m.party_id = v_pid order by m.seat loop
      v_why := public.hr_party_seat_ready(v_pid, v_m.user_id, v_m.slot, p_hunt, v_uid, v_m.joined_at);
      continue when coalesce((v_why->>'in')::boolean, false);
      -- PARTY-START-LEAVES-AWAY: an away seat (never the leader's account: hr_party_seat_ready asks only another's) stays seated in town,
      -- untouched, and is named; the Start goes on with the seats that are here.
      if v_why->>'error' = 'away' then
        v_left := v_left || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot),
                                                                 'error', 'away'));
        continue;
      end if;
      -- OWN-PRESS (2130-party-start-rules.sql): another account's hero that died in a hunt a friend's press took it into goes back into one that can kill it on its own
      -- player's press: it stays in town, its seat kept, and is told once a death.
      if v_bold is not null and v_m.user_id <> v_uid and coalesce(v_why->>'ok', 'false') = 'true' then
        v_id := public.hr_own_press_due(v_m.user_id, v_m.slot, v_m.joined_at);
        if v_id is not null then
          v_left := v_left || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'error', 'bold_own'));
          if not exists (select 1 from public.party_notices n where n.user_id = v_m.user_id and n.slot = v_m.slot and n.kind = 'stayed'
                            and n.at >= (select d.ended_at from public.hunt_sessions d where d.id = v_id)) then
            perform public.hr_party_notice(v_m.user_id, v_m.slot, 'stayed', v_uid, p_slot, p_hunt);
            perform public.hr_party_nudge(v_m.user_id, v_m.slot);
          end if;
          continue;
        end if;
      end if;
      -- TOLD-FIRST: another account's hero, ready to go into a hunt that can kill it, waits until it has been told for its ten seconds; nobody read it: away.
      if v_bold is not null and v_m.user_id <> v_uid and coalesce(v_why->>'ok', 'false') = 'true' then
        v_told := public.hr_party_told_ms(v_m.user_id, v_m.slot, v_uid, p_slot, p_hunt, v_bold);
        if v_told = -1 then
          v_left := v_left || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot), 'error', 'away'));
          continue;
        end if;
        if v_told is distinct from 0 then
          if v_told is null then v_tell := v_tell || jsonb_build_array(jsonb_build_object('user', v_m.user_id, 'slot', v_m.slot)); end if;
          v_wait := greatest(coalesce(v_wait, 0), coalesce(v_told, 10000));
          v_untold := v_untold || jsonb_build_array(jsonb_build_object('seat', v_m.seat, 'name', public.hr_character_name(v_m.user_id, v_m.slot)));
          continue;
        end if;
      end if;
      if coalesce(v_why->>'ok', 'false') = 'true' then
        select * into v_last from public.hunt_sessions h where h.user_id = v_m.user_id and h.slot = v_m.slot
         order by h.entered_at desc, h.id limit 1;
        v_r := public.hr_hunt_enter_for(v_m.user_id, v_m.slot, p_hunt, public.hr_hunt_saved_bag(v_m.user_id, v_m.slot),
                                        public.hr_hunt_active_set(v_m.user_id, v_m.slot), v_last.hours_limit);
      else
        v_r := v_why;
      end if;
      -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): whose press sent another account's hero.
      if coalesce(v_r->>'ok', 'false') = 'true' and v_m.user_id <> v_uid then
        update public.hunt_sessions set started_by_user = v_uid, started_by_slot = p_slot where id = (v_r->>'session_id')::uuid; end if;
      if coalesce(v_r->>'ok', 'false') = 'true' then v_n := v_n + 1;
      else v_not := v_not || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('seat', v_m.seat,
                                                 'name', public.hr_character_name(v_m.user_id, v_m.slot),
                                                 'error', v_r->>'error', 'hunt', v_r->'hunt')));
      end if;
    end loop;
    if jsonb_array_length(v_not) > 0 then raise exception using errcode = 'HR878', message = 'not_ready'; end if;
    if v_wait is not null then raise exception using errcode = 'HR877', message = 'party_told'; end if;
  exception when sqlstate 'HR878' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'not_ready', 'seats', v_not));
  -- TOLD-FIRST: nobody went in. The friends are told now, and the page presses again once they have had their time: a step of the Start, not a refusal on record.
  when sqlstate 'HR877' then
    for v_m in select (e->>'user')::uuid as user_id, (e->>'slot')::int as slot from jsonb_array_elements(v_tell) e loop
      -- one pick stands (hr_hunt_party_warn's rule): a page is sent the newest eight lines, so an older one of this leader's may be one it never got
      delete from public.party_notices n where n.user_id = v_m.user_id and n.slot = v_m.slot and n.kind = 'ground_warn' and n.actor_user = v_uid and n.actor_slot = p_slot;
      perform public.hr_party_notice(v_m.user_id, v_m.slot, 'ground_warn', v_uid, p_slot, p_hunt, v_bold);
    end loop;
    -- START-KEPT (3260-start-kept.sql): the Start is kept, for a page that does not press again. Never a door's: it charges, or judges the party, after this.
    v_n := coalesce(nullif(current_setting('hr.start_kept', true), '')::int, 0);
    if v_n < 3 and exists (select 1 from public.hr_danger_grounds g where g.hunt_id = p_hunt)
       and concat(current_setting('hr.boss_call', true), current_setting('hr.boss_hall', true), current_setting('hr.tower', true), current_setting('hr.world_boss', true), current_setting('hr.clan_boss', true)) = '' then
      insert into public.hunt_start_kept (user_id, slot, hunt_id, risk, due_at, tries)
        values (v_uid, p_slot, p_hunt, v_bold, now() + make_interval(secs => (v_wait + 8000) / 1000.0), v_n)
        on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, risk = excluded.risk, pressed_at = now(), due_at = excluded.due_at, tries = excluded.tries;
      return jsonb_build_object('ok', false, 'error', 'party_told', 'wait_ms', v_wait, 'seats', v_untold, 'kept', true);
    end if;
    return jsonb_build_object('ok', false, 'error', 'party_told', 'wait_ms', v_wait, 'seats', v_untold);
  end;
  if v_n = 0 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'already_hunting')); end if;
  v_r := jsonb_build_object('ok', true, 'entered', v_n, 'party', public.hr_hunt_party_view(v_uid, p_slot))
      || case when jsonb_array_length(v_joined) > 0 then jsonb_build_object('joined', v_joined) else '{}'::jsonb end
      || case when jsonb_array_length(v_waiting) > 0 then jsonb_build_object('waiting', v_waiting) else '{}'::jsonb end
      || case when jsonb_array_length(v_left) > 0 then jsonb_build_object('left', v_left) else '{}'::jsonb end;
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, p_slot, c_verb || ':' || p_hunt, v_r, now()) on conflict (user_id, intent_id) do nothing;
  -- BOOT-ONE-READ (1183-boot-one-read.sql): THE HEROES IT MOVED, WHOLE (rule 11): every hero of the CALLER's account seated in the party now
  -- and every one planned beside a seat, after the Start's last write. Never another account's (the filter is the caller's id). The
  -- receipt above is the answer without them: a replay answers the receipt and the client reads its heroes.
  select coalesce(jsonb_object_agg(q.slot::text, public.hr_state_of(v_uid, q.slot)), '{}'::jsonb) into v_envs
    from (select m.slot from public.hunt_party_members m where m.party_id = v_pid and m.user_id = v_uid
          union select j from unnest(v_js) j) q
   where exists (select 1 from public.player_state ps where ps.user_id = v_uid and ps.slot = q.slot);
  return v_r || jsonb_build_object('envelopes', v_envs);
end $function$;
