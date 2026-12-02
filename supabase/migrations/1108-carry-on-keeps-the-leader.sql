-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1108-carry-on-keeps-the-leader.sql — "HUNT AGAIN, ALL FOUR" KEEPS THE PARTY'S LEADER (QA pass 5, lane/qa5-ui).
--
-- STATUS: supabase/migration-notes/1108-carry-on-keeps-the-leader.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1107-start-packs-the-bag.sql, whose hr_carry_on it restates whole.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
--
-- THE BUG: the leader presses the end card's "Hunt again, all four" and another hero leads the new hunt. ROOT CAUSE: hr_carry_on step (0)
--   re-led every own party in town to hr_party_lead_of (the pin, else the front hero by role, Level, slot), so the pressing leader lost the
--   party to the shield. THE CONTRACT: step (0) re-leads only a party with a pin (the pin holds, unchanged), whose leader is no longer
--   seated, or whose leader has no ground to lead it to (a recruit that never hunted opened it): the front hero takes it, unchanged. hr_party_lead_set (the player's own pick) is untouched. Nothing else moves.
-- EXPLOIT SURFACE DELTA: none (no verb, argument, grant, table or column; one fewer write). COST: one indexed read a party a press.
-- REVERSIBLE: restate hr_carry_on from 1107-start-packs-the-bag.sql (md5 71be1f772e29b2b1ef8fc0df01ffcce7).
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION: the body this file restates is 1107's, or this file's own (a second apply) ──
do $mig$
declare v_md5 text;
begin
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_carry_on(integer[],bigint,uuid)');
  if v_md5 is null or v_md5 not in ('71be1f772e29b2b1ef8fc0df01ffcce7', '1a1afd24d57678b187a1a289034feb35') then
    raise exception 'PIN: hr_carry_on prosrc md5 is %, expected 1107-start-packs-the-bag.sql''s 71be1f77 or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 THE COMPANY'S ONE START KEEPS ITS LEADER ──────────────────────────────
create or replace function public.hr_carry_on(p_slots int[], p_gold bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
-- COMPANY-START (1051-company-start.sql): 1024's press, plus the pending seats and the leader under the locks, the ground's Setup and
-- Tamsin's task taken on entry. The wear went on before it (hr_company_wear_apply, the server's own pick).
-- START-PACKS-THE-BAG (1107-start-packs-the-bag.sql): (7) packs what the hero's own Enter packs (hr_hunt_saved_bag), Storage's lines in.
-- CARRY-ON-KEEPS-THE-LEADER (1108-carry-on-keeps-the-leader.sql): (0) re-leads only a pinned party or one whose leader left.
declare
  c_verb  constant text := 'carry_on';
  v_uid   uuid := auth.uid();
  v_r     jsonb;
  v_plan  jsonb;
  v_h     jsonb;
  v_x     jsonb;
  v_slot  int;
  v_id    uuid;
  v_cap   int;
  v_moved boolean;
  v_bag   jsonb;
  v_loot  jsonb;
  v_paid  jsonb;
  v_took  jsonb;
  v_task  text;
  v_seat  text;
  v_l     record;
  v_k     record;
  v_seats jsonb := '{}'::jsonb;
  v_out   jsonb := '[]'::jsonb;
  v_went  int := 0;
  v_slots int[];
begin
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not public.hr_carry_on_scope_ok(p_slots) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_gold is null or p_gold < 0 or p_gold > 1000000000 then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'bad_intent')); end if;
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;

  -- THE LOCKS: every party a free hero of the press sits in or is planned into, then every free hero of the press (no open session: the
  -- ones that may go, be seated or be re-led; slot order), then the account's Storage (hr_bank_move's key). A hunting hero is not taken
  -- (1024's rule: the settle's own locks stay its). The doors below take the same rows again (held), the purse and play locks after them.
  select array_agg(ps.slot order by ps.slot) into v_slots from public.player_state ps
   where ps.user_id = v_uid and (p_slots is null or ps.slot = any (p_slots))
     and not exists (select 1 from public.hunt_sessions x where x.user_id = v_uid and x.slot = ps.slot and x.ended_at is null);
  for v_id in select distinct p from (
      select public.hr_hunt_party_of(v_uid, s) p from unnest(coalesce(v_slots, '{}'::int[])) s
      union select public.hr_hunt_party_of(v_uid, hp.party_with) from public.hero_plans hp
             where hp.user_id = v_uid and hp.party_with is not null and hp.slot = any (coalesce(v_slots, '{}'::int[]))) q
    where p is not null order by 1 loop
    perform 1 from public.hunt_parties where id = v_id for update;
  end loop;
  foreach v_slot in array coalesce(v_slots, '{}'::int[]) loop
    perform public.hr_hunt_lock(v_uid, v_slot);
  end loop;
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  -- ...the key again under them: a press racing this one on its key has committed by now.
  v_r := public.hr_intent_replay(v_uid, null, p_idem, c_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, null, v_r); end if;

  -- (0) THE COMPANY'S SHAPE UNDER THE LOCKS: the pending seats, then each own party in town led by its pin or its front hero.
  foreach v_slot in array coalesce(v_slots, '{}'::int[]) loop
    v_seat := public.hr_company_seat_pending(v_uid, v_slot);
    if v_seat is not null then v_seats := v_seats || jsonb_build_object(v_slot::text, v_seat); end if;
  end loop;
  for v_id in select distinct public.hr_hunt_party_of(v_uid, s) from unnest(coalesce(v_slots, '{}'::int[])) s loop
    continue when v_id is null or not public.hr_party_is_own(v_id, v_uid)
               or exists (select 1 from public.hunt_sessions h where h.instance_id = v_id and h.ended_at is null);
    select * into v_l from public.hr_party_lead_of(v_id);
    -- CARRY-ON-KEEPS-THE-LEADER (1108): the leader who pressed keeps the party; only a pin, a leader no longer seated, or one with no
    -- ground to lead it to (a recruit that never hunted opened it) hands it to hr_party_lead_of's pick.
    select p.leader_user as user_id, p.leader_slot::int as slot into v_k from public.hunt_parties p
      join public.hunt_party_members m on m.party_id = p.id and m.user_id = p.leader_user and m.slot = p.leader_slot
     where p.id = v_id and p.lead_pin_user is null and public.hr_hero_ground_of(p.leader_user, p.leader_slot) is not null;
    if found then v_l := v_k; end if;
    update public.hunt_parties set leader_user = v_l.user_id, leader_slot = v_l.slot
     where id = v_id and (leader_user, leader_slot) is distinct from (v_l.user_id, v_l.slot);
    -- A PARTY WITH NO GROUND YET takes its leader's (its plan's or its last hunt's), else the first member's that has one.
    update public.hunt_parties set hunt_id = coalesce(public.hr_hero_ground_of(v_l.user_id, v_l.slot),
        (select g from (select public.hr_hero_ground_of(m.user_id, m.slot) g, m.slot from public.hunt_party_members m where m.party_id = v_id) x
          where g is not null order by x.slot limit 1))
     where id = v_id and hunt_id is null;
  end loop;

  -- THE PLAN UNDER THE LOCKS, and the gold the player was shown for it.
  v_plan := public.hr_carry_on_plan_of(v_uid, p_slots);
  if (v_plan->>'gold')::bigint is distinct from p_gold then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'quote_changed', 'plan', v_plan)); end if;
  if coalesce((v_plan->>'go')::int, 0) = 0 then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'nothing_to_carry_on', 'plan', v_plan)); end if;

  for v_h in select h from jsonb_array_elements(v_plan->'heroes') h order by (h->>'slot')::int loop
    if v_h->>'state' is distinct from 'go' then v_out := v_out || jsonb_build_array(v_h); continue; end if;
    v_slot := (v_h->>'slot')::int;
    v_loot := null; v_paid := null; v_took := '[]'::jsonb; v_task := null;
    begin
      -- (1) LOOT BY PLAN: the hero's own Dispatch, best effort.
      if coalesce((v_h->>'loot')::boolean, false) then
        v_x := public.hr_loot_dispatch(v_slot, md5(p_idem::text || ':carry_on:loot:' || v_slot)::uuid);
        if coalesce(v_x->>'ok', '') = 'true' then
          v_loot := jsonb_build_object('sold', coalesce((v_x->'sold'->>'gold')::bigint, 0), 'stored', coalesce((v_x->'stored'->>'stacks')::int, 0));
        end if;
      end if;
      -- (2) TAMSIN: what is done and due is paid, a Repeat task taken again.
      v_x := public.hr_tally_claim(v_uid, v_slot, null);
      if jsonb_array_length(coalesce(v_x->'paid', '[]'::jsonb)) > 0 then v_paid := v_x->'paid'; end if;
      -- (3) BLESSINGS, tier by tier at the planned price.
      for v_x in select e from jsonb_array_elements(coalesce(v_h->'bless', '[]'::jsonb)) e order by (e->>'tier')::int loop
        v_r := public.hr_blessing_buy(v_slot, (v_x->>'tier')::int, (v_x->>'price')::bigint,
                                      md5(p_idem::text || ':carry_on:bless:' || v_slot || ':' || (v_x->>'tier'))::uuid);
        if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = coalesce(v_r->>'error', 'refused'); end if;
      end loop;
      -- (4) THE GROUND'S SETUP: the player's own Use (switch, then its gear), when the ground points at another Setup than the one in use.
      if (v_h->>'preset')::int <> public.hr_hunt_active_set(v_uid, v_slot)
         and exists (select 1 from public.player_hunt_presets p where p.user_id = v_uid and p.slot = v_slot and p.preset = (v_h->>'preset')::int) then
        v_r := public.hr_hunt_preset_apply(v_slot, (v_h->>'preset')::int, md5(p_idem::text || ':carry_on:setup:' || v_slot)::uuid);
        if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = 'setup_' || coalesce(v_r->>'error', 'refused'); end if;
      end if;
      -- (6) STORAGE FIRST, line by line; a line the bag has no room for is skipped (the store tops it up in the hunt).
      select ps.bank_cap into v_cap from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot;
      v_moved := false;
      for v_x in select e from jsonb_array_elements(coalesce(v_h->'storage', '[]'::jsonb)) e loop
        if public.hr_bank_move_stack(v_uid, v_slot, v_x->>'item', (v_x->>'qty')::bigint, 'withdraw', v_cap) is null then
          v_moved := true; v_took := v_took || jsonb_build_array(v_x);
        end if;
      end loop;
      if v_moved then update public.player_state set version = version + 1, updated_at = now() where user_id = v_uid and slot = v_slot; end if;
      -- (7) HUNT through the door every start uses, with what the hero's own Enter packs (START-PACKS-THE-BAG): every hunt supply the
      --     bag holds now, Storage's lines included, the whole stack; never only the last hunt's lines (a recruit carried nothing).
      v_bag := public.hr_hunt_saved_bag(v_uid, v_slot);
      v_r := public.hr_hunt_enter_for(v_uid, v_slot, v_h->>'hunt', v_bag, (v_h->>'preset')::int, (v_h->>'hours')::int);
      if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = coalesce(v_r->>'error', 'refused'); end if;
      -- (8) TAMSIN'S TASK TAKEN ON ENTRY (GR-78), best effort.
      v_task := public.hr_tally_take_on_entry(v_uid, v_slot, v_h->>'hunt');
      v_went := v_went + 1;
      v_out := v_out || jsonb_build_array(jsonb_strip_nulls(v_h || jsonb_build_object('state', 'went', 'went_session', v_r->'session_id',
                 'storage', v_took, 'loot_done', v_loot, 'tally_paid', v_paid, 'task', v_task, 'seat', v_seats->(v_slot::text))));
    -- JOB-BUSY-TRUTH (1080-job-busy-truth.sql): HRJ01 is 1073's hr_trade_job_busy (a hero holding a trade job left idle); its message is the
    -- code, trade_job_open, so that hero is refused by name and the press goes on for the rest (the door's predicate refuses it first).
    exception when sqlstate 'HRC70' or sqlstate 'HRJ01' then
      v_out := v_out || jsonb_build_array(jsonb_strip_nulls((v_h - 'storage' - 'short') || jsonb_build_object('state', 'no', 'why', sqlerrm)));
    end;
  end loop;

  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out);
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, coalesce((select min((h->>'slot')::int) from jsonb_array_elements(v_out) h), 0), c_verb, v_r, now())
    on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every hero the press touched, as it left them, keyed by slot; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', coalesce((select jsonb_object_agg(h->>'slot', public.hr_state_of(v_uid, (h->>'slot')::int))
    from jsonb_array_elements(v_out) h where h->>'state' in ('went', 'no')), '{}'::jsonb));
end $fn$;
revoke execute on function public.hr_carry_on(int[], bigint, uuid) from public, anon, service_role;
grant  execute on function public.hr_carry_on(int[], bigint, uuid) to authenticated;

-- ── §2 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ─────
-- (a) the body is this file's and the grants are a signed-in client's only
-- (b) ★ THE QA REPRO: hero 1 opens a party with hero 0 (two starters: the front hero by the tie is slot 0), so 1 leads; its press of the
--     pair goes and 1 still leads. (c) a pin still holds: pinned to 0, the next press is led by 0.
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001108a1';
  k   constant text := '000000d7-0000-4000-b000-0000';
  v jsonb; v_hunt text; v_party uuid; v_n int;
begin
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_carry_on(integer[],bigint,uuid)'::regprocedure)
     <> '1a1afd24d57678b187a1a289034feb35' then raise exception 'carry-on-keeps-the-leader §2(a): hr_carry_on is not this file''s'; end if;
  if has_function_privilege('anon', 'public.hr_carry_on(integer[],bigint,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_carry_on(integer[],bigint,uuid)', 'execute') then
    raise exception 'carry-on-keeps-the-leader §2(a): the grants are wrong'; end if;
  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'carry-on-keeps-the-leader §2 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    for v_n in 0..1 loop
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'carry-on-keeps-the-leader §2-harness: hero % refused: %', v_n, v; end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    -- (b)
    v := public.hr_hunt_party_invite_own(1, 0, (k || '00001b01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'carry-on-keeps-the-leader §2(b)-harness: the invite answered %', v - 'party' - 'envelope'; end if;
    v_party := public.hr_hunt_party_of(c_a, 1);
    if (select leader_slot from public.hunt_parties where id = v_party) <> 1
       or (select slot from public.hr_party_lead_of(v_party)) <> 0 then
      raise exception 'carry-on-keeps-the-leader §2(b)-harness: leader %, front hero %', (select leader_slot from public.hunt_parties where id = v_party),
        (select slot from public.hr_party_lead_of(v_party)); end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hero_plan_set(1, v_hunt, (k || '00001b02')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'carry-on-keeps-the-leader §2(b)-harness: the plan answered %', v - 'envelope'; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_carry_on(array[0, 1], (public.hr_carry_on_plan_of(c_a, array[0, 1])->>'gold')::bigint, (k || '00001b03')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'went')::int <> 2 then raise exception 'carry-on-keeps-the-leader §2(b): the press answered %', v - 'envelopes'; end if;
    if (select leader_slot from public.hunt_parties where id = v_party) <> 1 then
      raise exception 'carry-on-keeps-the-leader §2(b): the press handed the party to slot %', (select leader_slot from public.hunt_parties where id = v_party); end if;
    raise exception using errcode = 'HRQ09', message = 'carry-on-keeps-the-leader §2 complete - rolling back';
  exception when sqlstate 'HRQ09' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'carry-on-keeps-the-leader §2: LEAKED a probe row'; end if;
  raise notice 'carry-on-keeps-the-leader: the pressing leader keeps the party; all green';
end $chk$;
