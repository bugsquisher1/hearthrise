-- ════════════════════════════════════════════════════════════════════════
-- 2341-carry-on-tally-room.sql — CARRY ON NEVER LEAVES A HERO HOME BECAUSE ITS TALLY REWARD FILLED THE BAG.
--   (security read of 2340-tally-to-storage.sql, 2026-12-24, finding 1)
--
-- STATUS: supabase/migration-notes/2341-carry-on-tally-room.sql.json. PRE-EA SECURITY LIST: 13-security-list.md S-341.
-- ORDER: right after 2340, in the same sitting. One transaction by the apply tool; never begin/commit here. EDGE: none. CLIENT: either.
--
-- WHY. Carry On pays the Tally, then sends the hero out, and the hunt door refuses a full bag. A pay that took the last free slot stopped the hero
--   and rolled the pay back with it, press after press. It happened with two free slots before 2340, and would with one after it.
-- WHAT. hr_carry_on RESTATED WHOLE (the chain's body after 1912): one block round its call of hr_tally_claim. Nothing else moves.
-- EXPLOIT SURFACE: none new. A pay is made whole or not at all; one taken back is still owed. LOCKS and COST: one subtransaction a hero.
-- REVERSIBLE: restate the body §0 pins.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
declare v_src text := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure('public.hr_carry_on(integer[],bigint,uuid,jsonb)'));
begin
  if v_src is null or (md5(v_src) <> '819414d6190c2c30da0eafe1a06fe4af' and position('CARRY-ON-ROOM (2341-carry-on-tally-room.sql)' in v_src) = 0) then
    raise exception 'PIN: hr_carry_on is neither the image this file was written over nor its own: md5 %; re-derive', md5(v_src); end if;
  if position('2340-tally-to-storage.sql' in (select prosrc from pg_proc where oid = to_regprocedure('public.hr_tally_claim(uuid,integer,uuid)'))) = 0 then
    raise exception 'PRECONDITION: 2340-tally-to-storage.sql first'; end if;
end $mig$;

create or replace function public.hr_carry_on(p_slots integer[], p_gold bigint, p_idem uuid, p_risks jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- COMPANY-START (1051-company-start.sql): 1024's press, plus the pending seats and the leader under the locks, the ground's Setup and
-- Tamsin's task taken on entry. The wear went on before it (hr_company_wear_apply, the server's own pick).
-- START-PACKS-THE-BAG (1107-start-packs-the-bag.sql): (7) packs what the hero's own Enter packs (hr_hunt_saved_bag), Storage's lines in.
-- CARRY-ON-KEEPS-THE-LEADER (1108-carry-on-keeps-the-leader.sql): (0) re-leads only a pinned party or one whose leader left.
-- TALLY-OWN-TAKE (1203-tally-own-take.sql): (0) a hero planned into another seat lands its standing takes before the seat moves.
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
    -- CARRY-ON-COMPANY-HOME (1120-carry-on-company-home.sql): a hero at a trade job is not free: it stays planned.
    continue when exists (select 1 from public.trade_jobs j where j.user_id = v_uid and j.slot = v_slot and j.settled_at is null);
    -- TALLY-OWN-TAKE (1203-tally-own-take.sql; game-designer 2026-12-11): a hero about to take its planned seat lands its standing takes
    -- first (hr_tally_own_land), while it still sits in the party they were raised in; every other hero lands them at its door, (7)
    if exists (select 1 from public.hero_plans hp where hp.user_id = v_uid and hp.slot = v_slot and hp.party_with is not null) then
      perform public.hr_tally_own_land(v_uid, v_slot);
    end if;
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
  -- RISK-SHOWN (1912-party-told-before-bold.sql): a hunt another player leads plays a higher Risk than the one the page showed for this hero.
  if p_risks is not null and exists (select 1 from jsonb_array_elements(v_plan->'heroes') h
         join public.hr_danger_stances s on s.risk = h->>'risk' left join public.hr_danger_stances k on k.risk = p_risks->>(h->>'slot')
       where h->>'state' = 'go' and s.rank > coalesce(k.rank, -1)) then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'risk_changed', 'plan', v_plan)); end if;
  if coalesce((v_plan->>'go')::int, 0) = 0 then
    return public.hr_note_rejection(c_verb, null, jsonb_build_object('ok', false, 'error', 'nothing_to_carry_on', 'plan', v_plan)); end if;

  for v_h in select h from jsonb_array_elements(v_plan->'heroes') h order by (h->>'slot')::int loop
    if v_h->>'state' is distinct from 'go' then v_out := v_out || jsonb_build_array(v_h); continue; end if;
    v_slot := (v_h->>'slot')::int;
    v_loot := null; v_paid := null; v_took := '[]'::jsonb; v_task := null;
    begin
      -- RISK-SHOWN: a press that named no Risk (Keep Going, an older page) leaves this hero in town rather than walk it into a running hunt it was never shown.
      if p_risks is null and v_h->>'running' = 'true'
         and public.hr_party_risk_unseen(public.hr_hunt_party_of(v_uid, v_slot), v_uid, v_slot, v_h->>'hunt', v_h->>'risk', (v_h->>'session')::uuid) then
        raise exception using errcode = 'HRC70', message = 'bold_own'; end if;
      -- (1) LOOT BY PLAN: the hero's own Dispatch, best effort.
      if coalesce((v_h->>'loot')::boolean, false) then
        v_x := public.hr_loot_dispatch(v_slot, md5(p_idem::text || ':carry_on:loot:' || v_slot)::uuid);
        if coalesce(v_x->>'ok', '') = 'true' then
          v_loot := jsonb_build_object('sold', coalesce((v_x->'sold'->>'gold')::bigint, 0), 'stored', coalesce((v_x->'stored'->>'stacks')::int, 0));
        end if;
      end if;
      -- (2) TAMSIN: what is done and due is paid, a Repeat task taken again.
      -- CARRY-ON-ROOM (2341-carry-on-tally-room.sql): the door refuses a hero whose bag is full, so a pay that leaves it full is taken back whole
      -- (gold, items, claim) and lands at the end of the hunt this press starts.
      begin
        v_x := public.hr_tally_claim(v_uid, v_slot, null);
        if jsonb_array_length(coalesce(v_x->'paid', '[]'::jsonb)) > 0
           and (select count(*) from public.player_inventory i where i.user_id = v_uid and i.slot = v_slot)
               >= (select ps.bank_cap from public.player_state ps where ps.user_id = v_uid and ps.slot = v_slot) then
          raise exception using errcode = 'HRC71', message = 'tally_fills_bag'; end if;
      exception when sqlstate 'HRC71' then v_x := null;
      end;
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
      -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a party whose leader is away is led by the hero that goes in now, a friend of that leader. Inside this
      -- hero's own step: one the door refuses below leaves the lead where it was. The leader came back since the plan was read: it waits for that leader.
      v_id := public.hr_hunt_party_of(v_uid, v_slot);
      if exists (select 1 from public.hunt_parties p where p.id = v_id and p.leader_user <> v_uid)
         and not exists (select 1 from public.hunt_sessions s where s.instance_id = v_id and s.ended_at is null)
         and not public.hr_party_lead_pass(v_id, public.hr_party_away_after(), v_uid, v_slot) then
        raise exception using errcode = 'HRC70', message = 'party_leader'; end if;
      v_bag := public.hr_hunt_saved_bag(v_uid, v_slot);
      v_r := public.hr_hunt_enter_for(v_uid, v_slot, v_h->>'hunt', v_bag, (v_h->>'preset')::int, (v_h->>'hours')::int);
      if coalesce(v_r->>'ok', '') <> 'true' then raise exception using errcode = 'HRC70', message = coalesce(v_r->>'error', 'refused'); end if;
      -- RISK-SHOWN: in, and holding the hunt's row; the plan was read before that, and a hunt on Bold it did not name keeps nobody it was not shown to.
      if public.hr_party_risk_above(v_id, v_uid, (select s.risk from public.hr_danger_stances s where s.risk = v_h->>'risk' and not s.break_off)) then
        raise exception using errcode = 'HRC70', message = 'bold_own'; end if;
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

  -- CARRY-FRIENDS: ...then the friends' seats that are here and ready, into the hunt this press opened.
  v_r := jsonb_build_object('ok', true, 'went', v_went, 'gold', p_gold, 'heroes', v_out, 'friends', public.hr_carry_on_bring(v_uid, v_plan->'friends'));
  insert into public.player_intents (user_id, intent_id, slot, intent, result, at)
    values (v_uid, p_idem, coalesce((select min((h->>'slot')::int) from jsonb_array_elements(v_out) h), 0), c_verb, v_r, now())
    on conflict (user_id, intent_id) do nothing;
  -- THE ENVELOPES (rule 11): every hero the press touched, as it left them, keyed by slot; the receipt carries none.
  return v_r || jsonb_build_object('envelopes', coalesce((select jsonb_object_agg(h->>'slot', public.hr_state_of(v_uid, (h->>'slot')::int))
    from jsonb_array_elements(v_out) h where h->>'state' in ('went', 'no')), '{}'::jsonb));
end $function$;
revoke all on function public.hr_carry_on(integer[], bigint, uuid, jsonb) from public, anon, service_role;
grant execute on function public.hr_carry_on(integer[], bigint, uuid, jsonb) to authenticated;

-- ── §4 SELF-CHECK: the pay sits in its own block, before the door, and the press keeps its grants. tests/carry-on.mjs CO-ROOM plays it. ──
do $chk$
declare v_src text := (select prosrc from pg_proc where oid = 'public.hr_carry_on(integer[],bigint,uuid,jsonb)'::regprocedure);
begin
  if position('exception when sqlstate ''HRC71''' in v_src) = 0
     or position('exception when sqlstate ''HRC71''' in v_src) > position('hr_hunt_enter_for(' in v_src) then
    raise exception 'CHECK: a pay that fills the bag is not taken back before the hero goes'; end if;
  if has_function_privilege('anon', 'public.hr_carry_on(integer[],bigint,uuid,jsonb)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_carry_on(integer[],bigint,uuid,jsonb)', 'execute') then
    raise exception 'CHECK: hr_carry_on lost its grants'; end if;
  perform public.hr_assert_grant_hygiene(true);
end $chk$;
