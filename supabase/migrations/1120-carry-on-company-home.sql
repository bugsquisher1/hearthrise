-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1120-carry-on-company-home.sql — ONE "CARRY ON" SENDS THE WHOLE COMPANY A LEAVE BROUGHT HOME, ITS LEAVER TOO
--   (lane/qa13-carry, backend-architect, 2026-12-03; QA pass 13 P1).
--
-- STATUS: supabase/migration-notes/1120-carry-on-company-home.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, so after 1051-company-start.sql (whose
--   hr_carry_on_plan_of it restates whole) and 1108-carry-on-keeps-the-leader.sql / 1111-party-home-together.sql (the press and the rule it reads
--   beside). Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. EDGE: none.
--
-- ── WHY ─────────────────────────────────────────────────────────────────────
-- A party is one company: one plan, one Start (redesign 02 section 4), and by default one end ("All come home", 1111). The leader's Leave
--   brings the four home: hers ends `left`, theirs `party_member_left`. The whole-account plan parks a hero its player took out by hand, so
--   it parked the leader and not the three her Leave brought home: one Carry on sent three, the leader stood in town and lost those hours,
--   and the card said only "Wrenna: unchanged" (played twice on a phone, twice on a desktop; reproduced here for a 40 s and a 35 min hunt).
-- THE RULE: in a party that came home together, one press sends back the whole company that was home together at that instant. The player's
--   own stop still stands where it was a stop of that hero alone: a Leave that brought nobody home ("The rest hunt on", a lone hunter), and a
--   Leave whose company stays in town now (out of stamina, at a job): Carry on never hunts a hero its player stopped on its own.
--
-- ── THE CONTRACT ────────────────────────────────────────────────────────────
-- hr_carry_on_home_with(p_uid uuid, p_slot int, p_session uuid) -> boolean   NEW, owner-only, STABLE, a read (§1).
-- hr_carry_on_plan_of(p_uid uuid, p_slots int[]) -> jsonb   RESTATED WHOLE (§2), one condition added to the parked rule; every answer key,
--   state, why and refusal as before. A hero it lets through reads `go` or `no` with the door's own why, as every other hero does.
--   AMENDED IN PLACE (lane/qa14-trades, 2026-12-04, QA pass 14): a line's `short` is of what the last hunt SPENT of it (its loaded count
--   less the close's hunt_return hand-back), never of what it carried: Enter carries the whole stack, so any use read as short. The
--   hand-back is read bounded by that hunt (`at >= entered_at`, lane/set-reds-1204e), never as a lifetime ledger scan (tests/ledger-rollup.mjs);
--   a last hunt older than the ledger's retain_days reads its hand-back pruned, so short shows what it carried (a display line, the press
--   tops up the same).
-- hr_carry_on   ONE ANCHORED SPLICE (§3): step (0) takes the pending seat (hero_plans.party_with) of a FREE hero only, never of one at a trade
--   job (1106's rule at a hero's own start: one that cannot walk in stays planned). The card's press names the whole account now, a hero at a
--   job with it: naming the others instead lifted the parked rule for them (p_slots null), so one worker sent out every hero taken out by hand.
-- hr_carry_on_plan: untouched (it reads this plan; the press reads it again under its locks).
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The helper reads ended sessions, the party and the door's predicate. Under hr_carry_on's locks (the parties, then every free hero of the
--   account) none of them can move between the plan and the starts. The press's key and its receipt are untouched. A second apply restates
--   the same two bodies and finds the splice (§0 accepts its own image): byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA ────────────────────────────────────────────────────
-- None: no verb, argument, grant, table or column, and nothing paid. The hero the rule lets through could already be sent by its own Hunt again.
--   It reads this account's own sessions only; another account's party is never started (leader or hunting, as the plan's party_leader).
--
-- ── COST ─────────────────────────────────────────────────────────────────────
-- Off the settle path. Only for a hero parked before: two primary-key reads, the party of the hero, and for each own mate (three at most)
--   one read of hunt_sessions_char_recent and, when it came home at that instant, the door's predicate. No row. A hero with a last hunt
--   adds one grouped read of that session's hunt_return journal rows (player_ledger_session: session_id, id) for its short lines.
--
-- CLIENT: src/shell/carry-on.js (the lines name every hero, the one that stays and the one out hunting; the whole account is always the scope).
-- GUARDS: tests/carry-on.mjs CO-HOME (viewed and closed). REVERSIBLE: restate hr_carry_on_plan_of from 1051-company-start.sql, drop the helper,
--   the splice backwards.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITION: the plan this file restates is 1051's, or this file's own (a second apply) ───────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)') is null
     or to_regprocedure('public.hr_hunt_party_of(uuid,integer)') is null
     or to_regprocedure('public.hr_hero_ground_of(uuid,integer)') is null
     or to_regprocedure('public.hr_ground_setup_of(uuid,integer,text)') is null then
    raise exception 'PRECONDITION: a helper this file reads is missing (apply 1051-company-start.sql first)'; end if;
  select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure('public.hr_carry_on_plan_of(uuid,integer[])');
  if v_md5 is null or v_md5 not in ('e26422a4e4cf97b98c067b8a23d21351', '283df2b4b99057f348e5b6664e2626ec') then
    raise exception 'PIN: hr_carry_on_plan_of prosrc md5 is %, expected 1051-company-start.sql''s e26422a4e4cf97b98c067b8a23d21351 or this file''s. Re-cut this file.', v_md5; end if;
end $mig$;

-- ── §1 DID THIS HERO'S OWN LEAVE BRING ITS PARTY HOME, AND DOES THE PARTY GO BACK? ─────────────────────────────────────────────
-- Owner-only, a read. True when session p_session (the hero's last hunt, ended by its own hand) sent home at least one of this account's
-- heroes that the press would send back now: a seat of the same party (the hunt's instance is the party), still open and with both seated,
-- whose own last hunt is that one, ended at the same instant by the party's rule (party_member_left / party_member_died, the engine's
-- cascade: src/core/combat-sim.js cascadeFrom, hr_hunt_view's end_by), and whom the door would take (the plan's own predicate).
-- A Leave that brought nobody home is the player's own stop, and so is one whose company stays in town: false.
create or replace function public.hr_carry_on_home_with(p_uid uuid, p_slot int, p_session uuid)
returns boolean language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_s    public.hunt_sessions%rowtype;
  v_p    public.hunt_parties%rowtype;
  v_hunt text;
begin
  select * into v_s from public.hunt_sessions h where h.id = p_session and h.user_id = p_uid and h.slot = p_slot;
  if not found or v_s.end_reason is distinct from 'left' or v_s.ended_at is null
     or public.hr_hunt_party_of(p_uid, p_slot) is distinct from v_s.instance_id then return false; end if;
  select * into v_p from public.hunt_parties where id = v_s.instance_id;
  -- Another account's party is started by its leader alone: nobody of this account goes while it is in town (the plan's party_leader).
  if v_p.leader_user is distinct from p_uid
     and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_p.id and h.ended_at is null) then return false; end if;
  v_hunt := coalesce(v_p.hunt_id, public.hr_hero_ground_of(v_p.leader_user, v_p.leader_slot), v_s.hunt_id);
  return exists (
    select 1 from public.hunt_party_members m
      cross join lateral (select h.instance_id, h.hunt_id, h.hours_limit, h.ended_at, h.end_reason from public.hunt_sessions h
                           where h.user_id = p_uid and h.slot = m.slot
                             and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)
                           order by h.entered_at desc, h.id limit 1) x
     where m.party_id = v_s.instance_id and m.user_id = p_uid and m.slot <> p_slot
       and x.instance_id = v_s.instance_id and x.ended_at = v_s.ended_at
       and x.end_reason in ('party_member_left', 'party_member_died')
       and public.hr_hunt_enter_check(p_uid, m.slot, v_hunt, '[]'::jsonb, coalesce(public.hr_ground_setup_of(p_uid, m.slot, v_hunt), 0),
                                      case when x.hunt_id = v_hunt then x.hours_limit end) is null);
end $fn$;
revoke execute on function public.hr_carry_on_home_with(uuid, int, uuid) from public, anon, authenticated, service_role;
do $mig$ begin
  if exists (select 1 from pg_roles where rolname = 'hr_engine') then revoke all on function public.hr_carry_on_home_with(uuid, int, uuid) from hr_engine; end if;
end $mig$;

-- ── §2 THE PLAN, RESTATED WHOLE (1051-company-start.sql's body with one condition of the parked rule) ─────────────────────────
create or replace function public.hr_carry_on_plan_of(p_uid uuid, p_slots int[])
returns jsonb language plpgsql set search_path = public, pg_catalog as $fn$
-- COMPANY-START (1051-company-start.sql): a hero with no last hunt goes to its plan's ground; a plan newer than the last hunt wins; the
-- Setup is the ground's pointer (else the first); a pending seat is named (`joins`).
-- CARRY-ON-COMPANY-HOME (1120-carry-on-company-home.sql): a hero whose own Leave brought its party home goes back with the party.
declare
  v_st      record;
  v_s       public.hunt_sessions%rowtype;
  v_t       public.hunt_sessions%rowtype;
  v_p       public.hunt_parties%rowtype;
  v_party   uuid;
  v_hunt    text;
  v_planned boolean;
  v_preset  int;
  v_hours   int;
  v_why     text;
  v_detail  jsonb;
  v_r       jsonb;
  v_b       record;
  v_avail   bigint;
  v_take    bigint;
  v_stacks  int;
  v_storage jsonb;
  v_short   jsonb;
  v_back    jsonb;                             -- what the last hunt's close handed back, per item
  v_need    bigint;                            -- what the last hunt spent of a line
  v_tiers   int[];
  v_tier    int;
  v_lv      int;
  v_price   bigint;
  v_bless   jsonb;
  v_bgold   bigint;
  v_drawn   jsonb := '{}'::jsonb;              -- Storage an earlier hero of this press already takes, per item
  v_purse   bigint := public.hr_purse_of(p_uid);
  v_gold    bigint := 0;
  v_go      int := 0;
  v_heroes  jsonb := '[]'::jsonb;
begin
  if p_uid is null then return jsonb_build_object('heroes', v_heroes, 'go', 0, 'gold', 0); end if;
  for v_st in select ps.slot, ps.active_kind, ps.bank_cap, ps.after_choice, hp.hunt_id as plan_hunt, hp.updated_at as plan_at, hp.party_with
                from public.player_state ps
                left join public.hero_plans hp on hp.user_id = ps.user_id and hp.slot = ps.slot
               where ps.user_id = p_uid and (p_slots is null or ps.slot = any (p_slots))
               order by ps.slot loop
    v_why := null; v_detail := null; v_storage := '[]'::jsonb; v_short := '[]'::jsonb; v_bless := null; v_bgold := 0; v_s := null; v_t := null;
    select * into v_s from public.hunt_sessions h where h.user_id = p_uid and h.slot = v_st.slot
     order by h.entered_at desc, h.id limit 1;
    if v_s.id is not null and v_s.ended_at is null then
      v_heroes := v_heroes || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
        'state', 'busy', 'hunt', v_s.hunt_id,
        'why', case when exists (select 1 from public.hr_training_grounds g where g.hunt_id = v_s.hunt_id) then 'training' else 'hunting' end,
        'joins', case when v_st.party_with is not null then public.hr_character_name(p_uid, v_st.party_with) end)));
      continue;
    end if;
    -- A YARD SESSION THE HUNT'S OWN PLAN OPENED (hr_hunt_after_start) points back at that hunt: the hunt is what carries on.
    if v_s.id is not null and exists (select 1 from public.hr_training_grounds g where g.hunt_id = v_s.hunt_id) then
      select * into v_t from public.hunt_sessions h
       where h.user_id = p_uid and h.slot = v_st.slot and h.after_done->>'session' = v_s.id::text
       order by h.entered_at desc, h.id limit 1;
      if v_t.id is not null then v_s := v_t; end if;
    end if;
    -- THE PLAN'S GROUND: the newest decision wins: a plan set after the last hunt (or for a hero that never hunted), else what it did last.
    v_planned := v_st.plan_hunt is not null and (v_s.id is null or v_st.plan_at > v_s.entered_at);
    v_hunt := case when v_planned then v_st.plan_hunt else v_s.hunt_id end;
    -- THE PLAYER'S OWN STOP STANDS: on the whole-account press a hero the player took out by hand stays out (its own Hunt again remains),
    -- unless its plan was set since, or ITS LEAVE BROUGHT ITS PARTY HOME (hr_carry_on_home_with): that was the company's end, and the press
    -- that sends the others back sends it too (QA pass 13: three went out and the leader stood in town).
    if p_slots is null and not v_planned and v_s.id is not null and v_s.end_reason in ('left', 'changed')
       and not public.hr_carry_on_home_with(p_uid, v_st.slot, v_s.id) then
      v_heroes := v_heroes || jsonb_build_array(jsonb_build_object('slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
        'state', 'parked', 'hunt', v_s.hunt_id, 'why', v_s.end_reason));
      continue;
    end if;
    -- THE PARTY: the one it sits in, or the one its pending seat joins (the partner's): a member goes where its party goes; a party with no
    -- ground yet goes where its leader's plan or last hunt went (a recruit seated beside a hunter goes with it).
    v_p := null;
    v_party := coalesce(case when v_st.party_with is not null then public.hr_hunt_party_of(p_uid, v_st.party_with) end,
                        public.hr_hunt_party_of(p_uid, v_st.slot));
    if v_party is not null then
      select * into v_p from public.hunt_parties where id = v_party;
      v_hunt := coalesce(v_p.hunt_id, public.hr_hero_ground_of(v_p.leader_user, v_p.leader_slot), v_hunt,
                         case when v_st.party_with is not null then public.hr_hero_ground_of(p_uid, v_st.party_with) end);
    end if;
    continue when v_hunt is null;   -- never hunted, no plan and no party with a ground: nothing to start
    if v_party is not null then
      -- PARTY-LEADER-STARTS (2027-02-20): only the leader starts a party's hunt; this press is the leader's when the leader is the
      -- caller's own hero. Another account's party is only joined while it hunts.
      if v_p.leader_user <> p_uid
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then
        v_why := 'party_leader';
        v_detail := jsonb_build_object('leader', public.hr_character_name(v_p.leader_user, v_p.leader_slot));
      end if;
    end if;
    -- THE SETUP: the ground's pointer while that Setup exists, else the first (CH11-3: "A ground with no pointer uses the hero's first Setup").
    v_preset := coalesce(public.hr_ground_setup_of(p_uid, v_st.slot, v_hunt), 0);
    v_hours := case when v_s.id is not null and v_s.hunt_id = v_hunt then v_s.hours_limit end;
    -- THE DOOR'S OWN PREDICATE (every refusal hr_hunt_enter_for answers, in its order), the bag aside: its lines are built below.
    if v_why is null then
      v_r := public.hr_hunt_enter_check(p_uid, v_st.slot, v_hunt, '[]'::jsonb, v_preset, v_hours);
      if v_r is not null then v_why := coalesce(v_r->>'error', 'refused'); v_detail := nullif(v_r - 'ok' - 'error', '{}'::jsonb); end if;
    end if;
    -- BLESSINGS: the tiers the last hunt's death used (the death popup's own ledger row, hr_death_log_view) the hero lacks now, each at
    -- the server's price at its Level now; the purse must pay them all.
    if v_why is null and v_s.id is not null and v_s.end_reason = 'died' then
      select array_agg(distinct x.t order by x.t) into v_tiers
        from (select (jsonb_array_elements_text(l.meta->'tiers'))::int as t
                from public.hunt_session_events e
                join public.player_ledger l on l.session_id = e.session_id and l.user_id = p_uid and l.slot = v_st.slot
                 and l.intent = 'blessing_used' and l.at >= e.at and l.at < e.at + interval '2 days'
               where e.session_id = v_s.id and e.type = 'death') x
       where not exists (select 1 from public.player_blessings pb where pb.user_id = p_uid and pb.slot = v_st.slot and pb.tier = x.t);
      if coalesce(cardinality(v_tiers), 0) > 0 then
        v_lv := greatest(1, coalesce(public.hr_level_of(p_uid, v_st.slot), 1));
        v_bless := '[]'::jsonb;
        foreach v_tier in array v_tiers loop
          v_price := public.hr_blessing_price(v_tier, v_lv);
          v_bless := v_bless || jsonb_build_array(jsonb_build_object('tier', v_tier, 'price', v_price));
          v_bgold := v_bgold + coalesce(v_price, 0);
        end loop;
        if v_bgold > v_purse then
          v_why := 'insufficient_gold'; v_detail := jsonb_build_object('need', v_bgold, 'have', v_purse);
        end if;
      end if;
    end if;
    -- STORAGE FIRST, THEN THE STORE (Tyler 10-16; 27-retention.md "26 home"): each line of the last hunt topped up to its loaded count
    -- from the account's Storage, no further than Storage holds after the heroes before this one; a new bag stack needs room. A hero with
    -- no last hunt on this ground brings no lines: the store tops it up inside the hunt, as ever.
    -- SHORT IS OF WHAT THE LAST HUNT SPENT (QA pass 14: Brannoc held 22,829 Cooked Shrimp and read "Short: 780", the 780 his last hunt ate
    -- out of the whole stack Enter carried): its loaded count less what the close handed back (the hunt_return journal of its bag side),
    -- read inside that hunt's own window (its rows are journalled at or after its entry), never a lifetime scan of the ledger.
    if v_why is null then
      select count(*) into v_stacks from public.player_inventory i where i.user_id = p_uid and i.slot = v_st.slot;
      select coalesce(jsonb_object_agg(x.item_id, x.n), '{}'::jsonb) into v_back
        from (select l.item_id, -sum(l.qty) as n from public.player_ledger l
               where l.session_id = v_s.id and l.intent = 'hunt_return' and l.qty < 0 and l.at >= v_s.entered_at
               group by l.item_id) x;
      for v_b in select b.item_id, b.qty_loaded, coalesce(pi.qty, 0)::bigint as held, coalesce(ab.qty, 0)::bigint as stored
                   from public.hunt_bag b
                   left join public.player_inventory pi on pi.user_id = p_uid and pi.slot = v_st.slot and pi.item_id = b.item_id
                   left join public.account_bank ab on ab.user_id = p_uid and ab.item_id = b.item_id
                  where b.session_id = v_s.id and b.qty_loaded > 0
                  order by b.essential desc, b.item_id loop
        v_avail := greatest(0, v_b.stored - coalesce((v_drawn->>v_b.item_id)::bigint, 0));
        v_take := least(greatest(v_b.qty_loaded - v_b.held, 0), v_avail);
        if v_take > 0 and v_b.held = 0 then
          if v_stacks >= coalesce(v_st.bank_cap, 0) then v_take := 0; else v_stacks := v_stacks + 1; end if;
        end if;
        if v_take > 0 then
          v_storage := v_storage || jsonb_build_array(jsonb_build_object('item', v_b.item_id, 'qty', v_take));
          v_drawn := v_drawn || jsonb_build_object(v_b.item_id, coalesce((v_drawn->>v_b.item_id)::bigint, 0) + v_take);
        end if;
        v_need := greatest(v_b.qty_loaded - coalesce((v_back->>v_b.item_id)::bigint, 0), 0);
        if v_need - v_b.held - v_take > 0 then
          v_short := v_short || jsonb_build_array(jsonb_build_object('item', v_b.item_id, 'qty', v_need - v_b.held - v_take));
        end if;
      end loop;
      v_purse := v_purse - v_bgold;
      v_gold := v_gold + v_bgold;
      v_go := v_go + 1;
    end if;
    v_heroes := v_heroes || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
      'slot', v_st.slot, 'name', public.hr_character_name(p_uid, v_st.slot),
      'state', case when v_why is null then 'go' else 'no' end, 'why', v_why, 'detail', v_detail,
      'hunt', v_hunt, 'session', v_s.id, 'ended', v_s.end_reason, 'planned', case when v_planned then true end,
      'party', v_party is not null, 'preset', v_preset, 'hours', v_hours,
      'joins', case when v_st.party_with is not null then public.hr_character_name(p_uid, v_st.party_with) end,
      'storage', case when v_why is null then v_storage end, 'short', case when v_why is null then v_short end,
      'bless', v_bless, 'bless_gold', case when v_bless is not null then v_bgold end,
      'loot', case when v_why is null then exists (select 1 from public.player_inventory i
                                                     join public.player_item_rules r on r.user_id = i.user_id and r.slot = i.slot and r.item_id = i.item_id
                                                    where i.user_id = p_uid and i.slot = v_st.slot and i.qty > 0 and not r.locked
                                                      and r.loot_rule in ('deposit', 'sell')) end,
      'job', case when v_st.active_kind in ('gather', 'artisan', 'training') then v_st.active_kind end,
      'after', v_st.after_choice)));
  end loop;
  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold,
    'wear_upgrades', coalesce((select c.wear_upgrades from public.company_plans c where c.user_id = p_uid), true));
end $fn$;
revoke execute on function public.hr_carry_on_plan_of(uuid, int[]) from public, anon, authenticated, service_role;

-- ── §3 THE PRESS SEATS A FREE HERO ONLY (one anchored splice on 1108-carry-on-keeps-the-leader.sql's whole body; a re-apply finds it) ──
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_carry_on(integer[],bigint,uuid)'::regprocedure), chr(13), '');
  v_old constant text := '    v_seat := public.hr_company_seat_pending(v_uid, v_slot);';
  v_new constant text := '    -- CARRY-ON-COMPANY-HOME (1120-carry-on-company-home.sql): a hero at a trade job is not free: it stays planned.
    continue when exists (select 1 from public.trade_jobs j where j.user_id = v_uid and j.slot = v_slot and j.settled_at is null);
    v_seat := public.hr_company_seat_pending(v_uid, v_slot);';
  v_n int := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
begin
  if strpos(v_def, v_new) > 0 then return; end if;
  if v_n <> 1 then raise exception 'SPLICE: hr_carry_on''s pending seat matched % times (want 1): the body moved', v_n; end if;
  execute replace(v_def, v_old, v_new);
end $mig$;

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe row rolled back ───────────────────────────────────────────────────────────
-- (a) both bodies are this file's and no client role or engine runs either
-- (b) ★ THE QA REPRO: hero 0 leads hero 1; her Leave ends hers `left` and his `party_member_left` at one instant: the plan sends both,
--     and the whole-account press opens both in the party's one instance, hero 0 still leading
-- (c) A STOP OF THAT HERO ALONE STANDS: her Leave a second before his own stamina end (the rest hunted on) parks her, he goes; the same
--     with the Leave earlier than another's cascade; a lone hero's Leave (hero 2) parks it beside them
-- (d) A COMPANY THAT STAYS: his stamina is out, so her Leave's company goes nowhere: she is parked, nobody goes
-- (e) the party let go (he left it): her Leave is her own again
-- (f) a hero at a trade job, planned beside another, is not seated by the press, and stays planned
-- (g) short is of what the last hunt spent of a line (its loaded count less the close's hand-back), never of what it carried
do $chk$
declare
  c_a constant uuid := '000000d7-0000-4000-a000-0000001120a1';
  k   constant text := '000000d7-0000-4000-b000-0000112';
  v jsonb; v_hunt text; v_party uuid; v_n int; r record;
  v_s2 uuid; v_food text;   -- (g)'s last hunt and its supply
  v_s0 uuid; v_s1 uuid;   -- the press's two sessions, named by id: hunt_sessions keeps milliseconds (hr_hunt_clock_ms), now() microseconds
begin
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_carry_on_plan_of(uuid,integer[])'::regprocedure) <> '283df2b4b99057f348e5b6664e2626ec'
     or (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_carry_on_home_with(uuid,integer,uuid)'::regprocedure) <> '655e86f7cfef9c14477ddf514fe19d3d' then
    raise exception 'carry-on-company-home §4(a): a body is not this file''s'; end if;
  for r in select g.role, f.fn from unnest(array['anon', 'authenticated', 'service_role', 'hr_engine']) g(role),
             unnest(array['public.hr_carry_on_home_with(uuid,integer,uuid)', 'public.hr_carry_on_plan_of(uuid,integer[])']) f(fn) loop
    if exists (select 1 from pg_roles where rolname = r.role) and has_function_privilege(r.role, r.fn, 'execute') then
      raise exception 'carry-on-company-home §4(a): % is executable by %', r.fn, r.role; end if;
  end loop;
  begin
    update public.hr_hunt_config set enabled = true where id;
    select g.hunt_id into v_hunt from public.hr_hunt_grounds g left join public.hr_hunts h on h.hunt_id = g.hunt_id
     order by coalesce(h.band_min, 0), g.hunt_id limit 1;
    insert into auth.users (id) values (c_a) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_a, 'Probe Company') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'carry-on-company-home §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', c_a::text, true);
    for v_n in 0..2 loop
      v := public.hr_create_character(v_n);
      if coalesce(v->>'ok', v->>'created', '') <> 'true' then raise exception 'carry-on-company-home §4-harness: hero % refused: %', v_n, v; end if;
      if v_n = 0 then
        insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
          select c_a, 0, 'flag', 'character_slot:' || s, 1, '', null, now() from generate_series(1, 2) s on conflict do nothing;
      end if;
    end loop;
    update public.player_state set active_kind = 'idle', active_id = null where user_id = c_a;
    v := public.hr_hunt_party_invite_own(0, 1, (k || '00c01')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'carry-on-company-home §4-harness: the invite answered %', v - 'party' - 'envelope'; end if;
    v_party := public.hr_hunt_party_of(c_a, 0);
    v := public.hr_hunt_party_start(0, v_hunt, (k || '00c02')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'carry-on-company-home §4-harness: the start answered %', v - 'party' - 'envelope'; end if;
    v := public.hr_hunt_enter(2, v_hunt, '[]'::jsonb, 0, null, (k || '00c03')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'carry-on-company-home §4-harness: hero 2''s enter answered %', v - 'envelope'; end if;
    perform public.hr_hunt_close(h.id, case h.slot when 1 then 'party_member_left' else 'left' end, now(), true)
      from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = c_a;

    -- (b) the plan, then the press
    v := public.hr_carry_on_plan_of(c_a, null);
    if (v->>'go')::int <> 2 or (select string_agg(h->>'state', ',' order by (h->>'slot')::int) from jsonb_array_elements(v->'heroes') h) <> 'go,go,parked' then
      raise exception 'carry-on-company-home §4(b): the plan of a company its leader''s Leave brought home reads %', v->'heroes'; end if;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_carry_on(null, (v->>'gold')::bigint, (k || '00c04')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'went')::int <> 2
       or (select count(*) from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null and h.instance_id = v_party) <> 2
       or (select leader_slot from public.hunt_parties where id = v_party) <> 0 then
      raise exception 'carry-on-company-home §4(b): the press answered %', v - 'envelopes'; end if;
    select h.id into v_s0 from public.hunt_sessions h where h.user_id = c_a and h.slot = 0 and h.ended_at is null and h.instance_id = v_party;
    select h.id into v_s1 from public.hunt_sessions h where h.user_id = c_a and h.slot = 1 and h.ended_at is null and h.instance_id = v_party;

    -- (c) the rest hunted on: her Leave is hers alone
    perform public.hr_hunt_close(h.id, case h.slot when 0 then 'left' else 'stamina' end, now(), true)
      from public.hunt_sessions h where h.user_id = c_a and h.ended_at is null;
    update public.hunt_sessions set ended_at = ended_at + interval '1 second' where id = v_s1;
    if (select count(*) from public.hunt_sessions h where h.id in (v_s0, v_s1) and h.ended_at is not null) <> 2 then
      raise exception 'carry-on-company-home §4(c)-harness: the press''s two sessions did not end (% / %)', v_s0, v_s1; end if;
    v := public.hr_carry_on_plan_of(c_a, null);
    if (select string_agg(h->>'state', ',' order by (h->>'slot')::int) from jsonb_array_elements(v->'heroes') h) <> 'parked,go,parked' then
      raise exception 'carry-on-company-home §4(c): a Leave while the rest hunted on reads %', v->'heroes'; end if;
    update public.hunt_sessions set end_reason = 'party_member_left' where id = v_s1;
    v := public.hr_carry_on_plan_of(c_a, null);
    if (select string_agg(h->>'state', ',' order by (h->>'slot')::int) from jsonb_array_elements(v->'heroes') h) <> 'parked,go,parked' then
      raise exception 'carry-on-company-home §4(c): a Leave a second before another''s cascade reads %', v->'heroes'; end if;

    -- (d) the company stays
    update public.hunt_sessions set ended_at = now() where id in (v_s0, v_s1);
    v := public.hr_carry_on_plan_of(c_a, null);
    if (v->>'go')::int <> 2 then raise exception 'carry-on-company-home §4(d)-harness: one instant again reads %', v->'heroes'; end if;
    update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = c_a and slot = 1;
    v := public.hr_carry_on_plan_of(c_a, null);
    if (v->>'go')::int <> 0 or (select string_agg(h->>'state', ',' order by (h->>'slot')::int) from jsonb_array_elements(v->'heroes') h) <> 'parked,no,parked' then
      raise exception 'carry-on-company-home §4(d): a company with no stamina reads %', v->'heroes'; end if;

    -- (e) he left the party
    update public.player_state set stamina_ms = 3600000 where user_id = c_a and slot = 1;
    delete from public.hr_rate_counters where user_id = c_a;
    v := public.hr_hunt_party_leave(1, (k || '00c05')::uuid);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'carry-on-company-home §4(e)-harness: the leave answered %', v - 'party' - 'envelope'; end if;
    v := public.hr_carry_on_plan_of(c_a, null);
    if (select h->>'state' from jsonb_array_elements(v->'heroes') h where (h->>'slot')::int = 0) <> 'parked' then
      raise exception 'carry-on-company-home §4(e): a leaver of a party let go reads %', v->'heroes'; end if;
    -- (f) hero 1 is planned beside hero 0 and at a job; the press of the pair sends hero 0 alone
    delete from public.hr_rate_counters where user_id = c_a;
    insert into public.hero_plans (user_id, slot, party_with) values (c_a, 1, 0) on conflict (user_id, slot) do update set party_with = 0;
    insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      select c_a, 1, gen_random_uuid(), 'probe_job', t.kind, 'probe', f.item_id, 0, 1, 1, 1, 0, '{}'::jsonb, '{}'::jsonb, 1, now(), now() + interval '1 hour'
        from (select kind from public.hr_trade_kinds order by kind limit 1) t, (select item_id from public.hr_hunt_supplies order by item_id limit 1) f;
    v := public.hr_carry_on(array[0, 1], 0, (k || '00c06')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'went')::int <> 1 or public.hr_hunt_party_of(c_a, 1) is not null
       or (select party_with from public.hero_plans where user_id = c_a and slot = 1) is distinct from 0
       or not exists (select 1 from jsonb_array_elements(v->'heroes') h where (h->>'slot')::int = 1 and h->>'why' = 'trade_job_open') then
      raise exception 'carry-on-company-home §4(f): a planned hero at a job was seated by the press: %', v->'heroes'; end if;
    -- (g) SHORT IS OF WHAT THE LAST HUNT SPENT (QA pass 14): hero 2's last hunt carried 1,000 of a supply. Holding 40 with nothing handed
    --     back it spent all 1,000 (short 960); once its close hands back 900 it spent 100 (short 60), and holding 900 it is short of nothing
    select h.id into v_s2 from public.hunt_sessions h where h.user_id = c_a and h.slot = 2 order by h.entered_at desc, h.id limit 1;
    select s.item_id into v_food from public.hr_hunt_supplies s order by s.item_id limit 1;
    delete from public.account_bank where user_id = c_a and item_id = v_food;
    insert into public.hunt_bag (session_id, user_id, slot, item_id, qty_loaded, qty_left, essential) values (v_s2, c_a, 2, v_food, 1000, 0, true);
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_a, 2, v_food, 40)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    v := public.hr_carry_on_plan_of(c_a, array[2]);
    if (select h->>'state' from jsonb_array_elements(v->'heroes') h where (h->>'slot')::int = 2) <> 'go'
       or (select h->'short' from jsonb_array_elements(v->'heroes') h where (h->>'slot')::int = 2) <> jsonb_build_array(jsonb_build_object('item', v_food, 'qty', 960)) then
      raise exception 'carry-on-company-home §4(g): a hunt that handed nothing back reads %', v->'heroes'; end if;
    perform public.hr_hunt_ledger_pair(c_a, 2, v_s2, null, v_food, 900, 'hunt_return');
    v := public.hr_carry_on_plan_of(c_a, array[2]);
    if (select h->'short' from jsonb_array_elements(v->'heroes') h where (h->>'slot')::int = 2) <> jsonb_build_array(jsonb_build_object('item', v_food, 'qty', 60)) then
      raise exception 'carry-on-company-home §4(g): a hero 60 under what its last hunt spent reads %', v->'heroes'; end if;
    update public.player_inventory set qty = 900 where user_id = c_a and slot = 2 and item_id = v_food;
    v := public.hr_carry_on_plan_of(c_a, array[2]);
    if (select h->'short' from jsonb_array_elements(v->'heroes') h where (h->>'slot')::int = 2) <> '[]'::jsonb then
      raise exception 'carry-on-company-home §4(g): a hero holding what its last hunt spent reads %', v->'heroes'; end if;
    raise exception using errcode = 'HRQ13', message = 'carry-on-company-home §4 complete - rolling back';
  exception when sqlstate 'HRQ13' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id = c_a) then raise exception 'carry-on-company-home §4: LEAKED a probe row'; end if;
  raise notice 'carry-on-company-home: one press sends the company a Leave brought home; a lone stop stands; all green';
end $chk$;
