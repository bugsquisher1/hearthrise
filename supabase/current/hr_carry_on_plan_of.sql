-- supabase/current/hr_carry_on_plan_of.sql: hr_carry_on_plan_of AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_carry_on_plan_of

CREATE OR REPLACE FUNCTION public.hr_carry_on_plan_of(p_uid uuid, p_slots integer[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
-- COMPANY-START (1051-company-start.sql): a hero with no last hunt goes to its plan's ground; a plan newer than the last hunt wins; the
-- Setup is the ground's pointer (else the first); a pending seat is named (`joins`).
-- CARRY-ON-COMPANY-HOME (1120-carry-on-company-home.sql): a hero whose own Leave brought its party home goes back with the party.
-- STORAGE-FIRST (1127-storage-first.sql): each hero's `storage` also carries the hunt's worth of its bar's own food and drink.
-- STORAGE-SHARE (1132-storage-share.sql): ONE SPLIT FOR THE PRESS. Each going hero WANTS its last hunt's ammo lines topped up to their
-- loaded count and its bar's own food and drink to the hunt's worth (hr_hunt_draw_wants; food and drink never by the last hunt's line);
-- Storage is split among the going heroes by those wants (hr_hunt_draw_split), never in slot order. The press withdraws exactly each
-- hero's `storage` lines, and this plan marks them on the transaction (hr.depot_share) so the doors draw nothing past them.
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
  v_take    bigint;
  v_stacks  int;
  v_back    jsonb;                             -- what the last hunt's close handed back, per item
  v_need    bigint;                            -- what the last hunt spent of a line
  v_tiers   int[];
  v_tier    int;
  v_lv      int;
  v_price   bigint;
  v_bless   jsonb;
  v_bgold   bigint;
  v_purse   bigint := public.hr_purse_of(p_uid);
  v_gold    bigint := 0;
  v_go      int := 0;
  v_heroes  jsonb := '[]'::jsonb;
  v_ms      bigint;                            -- the time this hunt can run
  v_w       jsonb;                             -- STORAGE-SHARE: this hero's wants, item -> qty, in its card's order (v_order)
  v_bw      jsonb;
  v_order   text[];
  v_lines   jsonb;                             -- the last hunt's lines: [{item, need, held}] (for `short`)
  v_wants   jsonb := '{}'::jsonb;              -- slot -> { item: want }, the going heroes'
  v_orders  jsonb := '{}'::jsonb;              -- slot -> [item] the card's line order
  v_lasts   jsonb := '{}'::jsonb;              -- slot -> the last hunt's lines
  v_split   jsonb;
  v_item    text;
  v_held    bigint;
  v_g       jsonb;
begin
  if p_uid is null then return jsonb_build_object('heroes', v_heroes, 'go', 0, 'gold', 0); end if;
  for v_st in select ps.slot, ps.active_kind, ps.bank_cap, ps.after_choice, hp.hunt_id as plan_hunt, hp.updated_at as plan_at, hp.party_with
                from public.player_state ps
                left join public.hero_plans hp on hp.user_id = ps.user_id and hp.slot = ps.slot
               where ps.user_id = p_uid and (p_slots is null or ps.slot = any (p_slots))
               order by ps.slot loop
    v_why := null; v_detail := null; v_bless := null; v_bgold := 0; v_s := null; v_t := null;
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
      -- CARRY-FRIENDS (1588-carry-on-with-friends.sql): a friend who is away is not waited for; the press takes the lead.
      if v_p.leader_user <> p_uid
         and not exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null)
         and not coalesce((select public.hr_party_lead_heir(m.user_id, p_uid) and public.hr_party_away(m.user_id, m.slot, m.joined_at) from public.hunt_party_members m
                            where m.party_id = v_party and m.user_id = v_p.leader_user and m.slot = v_p.leader_slot), false) then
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
      -- CARRY-FRIENDS: ...then the play cap, as the door asks it.
      if v_r is null and not public.hr_playing(p_uid, v_st.slot) then v_r := public.hr_play_refusal(p_uid, v_st.slot, null); end if;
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
    -- WHAT THIS HERO WANTS FROM STORAGE (STORAGE-SHARE): Storage is split below among every going hero by these wants, never in slot order.
    -- (1) each AMMO line of the last hunt topped up to its loaded count (Tyler 10-16; 27-retention.md "26 home"); a new bag stack needs
    --     room. Food and drink are never topped up by the last hunt's line (since 1107 that line is the whole stack the bag held): the bar.
    -- SHORT IS OF WHAT THE LAST HUNT SPENT (QA pass 14: Brannoc held 22,829 Cooked Shrimp and read "Short: 780", the 780 his last hunt ate
    -- out of the whole stack Enter carried): its loaded count less what the close handed back (the hunt_return journal of its bag side),
    -- read inside that hunt's own window (its rows are journalled at or after its entry), never a lifetime scan of the ledger.
    if v_why is null then
      v_w := '{}'::jsonb; v_order := '{}'::text[]; v_lines := '[]'::jsonb;
      select count(*) into v_stacks from public.player_inventory i where i.user_id = p_uid and i.slot = v_st.slot;
      select coalesce(jsonb_object_agg(x.item_id, x.n), '{}'::jsonb) into v_back
        from (select l.item_id, -sum(l.qty) as n from public.player_ledger l
               where l.session_id = v_s.id and l.intent = 'hunt_return' and l.qty < 0 and l.at >= v_s.entered_at
               group by l.item_id) x;
      for v_b in select b.item_id, b.qty_loaded, coalesce(pi.qty, 0)::bigint as held, coalesce(ab.qty, 0)::bigint as stored,
                        coalesce(q.kind in ('heal', 'mana'), false) as meal
                   from public.hunt_bag b
                   left join public.player_inventory pi on pi.user_id = p_uid and pi.slot = v_st.slot and pi.item_id = b.item_id
                   left join public.account_bank ab on ab.user_id = p_uid and ab.item_id = b.item_id
                   left join public.hr_hunt_supplies q on q.item_id = b.item_id
                  where b.session_id = v_s.id and b.qty_loaded > 0
                  order by b.essential desc, b.item_id loop
        v_need := greatest(v_b.qty_loaded - coalesce((v_back->>v_b.item_id)::bigint, 0), 0);
        v_lines := v_lines || jsonb_build_array(jsonb_build_object('item', v_b.item_id, 'need', v_need, 'held', v_b.held));
        continue when v_b.meal or v_b.stored <= 0;
        v_take := greatest(v_b.qty_loaded - v_b.held, 0);
        if v_take > 0 and v_b.held = 0 then
          if v_stacks >= coalesce(v_st.bank_cap, 0) then v_take := 0; else v_stacks := v_stacks + 1; end if;
        end if;
        if v_take > 0 then v_w := v_w || jsonb_build_object(v_b.item_id, v_take); v_order := v_order || v_b.item_id; end if;
      end loop;
      -- (2) THE BAR'S OWN FOOD AND DRINK, each to the hunt's worth (hr_hunt_draw_wants, the door's own rule) over what the bag holds; a new
      --     stack needs room (an item Storage holds none of asks for none).
      v_ms := coalesce(public.hr_stamina_of(p_uid, v_st.slot, now()), 0);
      if v_hours is not null then v_ms := least(v_ms, v_hours::bigint * 3600000); end if;
      v_bw := public.hr_hunt_draw_wants(p_uid, v_st.slot, v_ms,
        coalesce((select jsonb_object_agg(pi.item_id, least(pi.qty::bigint, 100000)) from public.player_inventory pi
                   where pi.user_id = p_uid and pi.slot = v_st.slot and pi.qty > 0), '{}'::jsonb));
      for v_item in select x.key from jsonb_each(v_bw) x order by x.key loop
        continue when not exists (select 1 from public.account_bank ab where ab.user_id = p_uid and ab.item_id = v_item and ab.qty > 0);
        select coalesce(max(pi.qty), 0) into v_held from public.player_inventory pi
         where pi.user_id = p_uid and pi.slot = v_st.slot and pi.item_id = v_item;
        if v_held = 0 then
          continue when v_stacks >= coalesce(v_st.bank_cap, 0);
          v_stacks := v_stacks + 1;
        end if;
        v_w := v_w || jsonb_build_object(v_item, v_bw->v_item); v_order := v_order || v_item;
      end loop;
      v_wants := v_wants || jsonb_build_object(v_st.slot::text, v_w);
      v_orders := v_orders || jsonb_build_object(v_st.slot::text, to_jsonb(v_order));
      v_lasts := v_lasts || jsonb_build_object(v_st.slot::text, v_lines);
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
      'bless', v_bless, 'bless_gold', case when v_bless is not null then v_bgold end,
      'loot', case when v_why is null then exists (select 1 from public.player_inventory i
                                                     join public.player_item_rules r on r.user_id = i.user_id and r.slot = i.slot and r.item_id = i.item_id
                                                    where i.user_id = p_uid and i.slot = v_st.slot and i.qty > 0 and not r.locked
                                                      and r.loot_rule in ('deposit', 'sell')) end,
      'job', case when v_st.active_kind in ('gather', 'artisan', 'training') then v_st.active_kind end,
      -- RISK-SHOWN (1912-party-told-before-bold.sql): of a hunt already running, the Risk it plays now; else the one the press would start on.
      'risk', case when v_why is null and v_p.leader_user <> p_uid then
                   case when exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then public.hr_party_hunt_risk(v_party)
                        else public.hr_carry_on_risk_of(v_party, p_uid, v_hunt) end end,
      'running', case when v_why is null and v_p.leader_user <> p_uid and exists (select 1 from public.hunt_sessions h where h.instance_id = v_party and h.ended_at is null) then true end,
      'after', v_st.after_choice)));
  end loop;
  -- THE SPLIT, once for the press: each going hero's `storage` lines are its share, in its own order; `short` is what its last hunt spent
  -- less the bag and that share.
  v_split := public.hr_hunt_draw_split(p_uid, v_wants, '{}'::jsonb);
  select coalesce(jsonb_agg(case when h.e->>'state' = 'go' then h.e || jsonb_build_object(
           'storage', coalesce((select jsonb_agg(jsonb_build_object('item', o.item, 'qty', (v_split->(h.e->>'slot')->>o.item)::bigint) order by o.n)
                                  from jsonb_array_elements_text(coalesce(v_orders->(h.e->>'slot'), '[]'::jsonb)) with ordinality o(item, n)
                                 where coalesce((v_split->(h.e->>'slot')->>o.item)::bigint, 0) > 0), '[]'::jsonb),
           'short', coalesce((select jsonb_agg(jsonb_build_object('item', l->>'item',
                                                 'qty', (l->>'need')::bigint - (l->>'held')::bigint - coalesce((v_split->(h.e->>'slot')->>(l->>'item'))::bigint, 0))
                                               order by n)
                                from jsonb_array_elements(coalesce(v_lasts->(h.e->>'slot'), '[]'::jsonb)) with ordinality x(l, n)
                               where (l->>'need')::bigint - (l->>'held')::bigint - coalesce((v_split->(h.e->>'slot')->>(l->>'item'))::bigint, 0) > 0),
                             '[]'::jsonb))
           else h.e end order by h.n), '[]'::jsonb) into v_heroes
    from jsonb_array_elements(v_heroes) with ordinality h(e, n);
  -- THE PRESS'S SPLIT IS THE TRANSACTION'S: the press (hr_carry_on) withdraws each going hero's lines itself, so each door finds its share
  -- decided (an empty entry) and draws nothing past it. The read (hr_carry_on_plan) clears it.
  begin
    v_g := nullif(current_setting('hr.depot_share', true), '')::jsonb;
  exception when others then v_g := null;
  end;
  if jsonb_typeof(v_g) is distinct from 'object' then v_g := '{}'::jsonb; end if;
  perform set_config('hr.depot_share', (v_g || jsonb_build_object(p_uid::text,
    coalesce((select jsonb_object_agg(k.key, '{}'::jsonb) from jsonb_each(v_wants) k), '{}'::jsonb)))::text, true);
  return jsonb_build_object('heroes', v_heroes, 'go', v_go, 'gold', v_gold, 'friends', public.hr_carry_on_friends_of(p_uid, v_heroes),
    'wear_upgrades', coalesce((select c.wear_upgrades from public.company_plans c where c.user_id = p_uid), true));
end $function$;
