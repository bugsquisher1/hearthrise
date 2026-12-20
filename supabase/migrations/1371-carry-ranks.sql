-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1371-carry-ranks.sql — CARRY OVER RAISES A TRAIT TO THE RANK ITS NEW PIECE HOLDS (lane/carry-rank, 2026-12-20; Tyler
--   the same day: a Trait from a ground under Level 40 was stuck at rank I for good, "this is kinda bogus right?", and yes to this rule;
--   13-security-list.md S-135; the catalogue is 1370-carry-ranks-carry-over-catalogue.generated.sql).
--
-- STATUS: supabase/migration-notes/1371-carry-ranks.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name, after 1370. Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its
--   self-check. LIVE AT APPLY: the switches are 1144's (`trait_pieces`, `carry_over`), both lit.
--
-- WHAT CHANGES. Two bodies of 1144-carry-over.sql, restated whole and pinned to their live images (§1):
--   hr_carry_target   each Trait is quoted at the rank the base's item Level holds (hr_carry_raised: never lower than it has), and priced
--     there: parts (hr_carry_need_at) and gold (hr_carry_fee_at) at the rank it ends with, plus each rank gained. The quote gains `traits`
--     (as they will stand) and `gained` (ranks).
--   hr_carry_over     writes those Traits with the base, and journals `traits` (before), `traits_to` and `gained`.
-- Everything else is 1144's: its locks, its key, its refusals, its work-hour, its day fuse, its grants. No signature moves, so no grant and
-- no baseline row does.
--
-- EXPLOIT SURFACE DELTA. A carry now writes a tradeable piece's rank. The rank is the catalogue's at the base's item Level and the row's own
--   Trait; nothing in the request names one. The Store's bid reads rank, so a carry adds more to it than it did: every rise stays under the
--   gold it burns (tests/carry-over-db.mjs CO-7, swept on these functions). An older client sends the fee it was quoted, and a quote from
--   before this file is refused quote_changed. ON THE PRE-EA SECURITY LIST (S-135).
-- COST: off the settle path. A quote adds a few primary-key reads on three-row tables a base.
-- EDGE: none. CLIENT: src/shell/windows/inventory/carry.js shows `traits`. REVERSIBLE: run 1144's two bodies again; a raised Trait stays.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ─────────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_carry_ranks') is null or to_regprocedure('public.hr_carry_raised(jsonb,integer)') is null
     or to_regprocedure('public.hr_carry_need_at(jsonb,integer)') is null or to_regprocedure('public.hr_carry_fee_at(jsonb,integer)') is null
     or to_regprocedure('public.hr_carry_gained(jsonb,integer)') is null then
    raise exception 'PRECONDITION: the catalogue first (1370-carry-ranks-carry-over-catalogue.generated.sql)'; end if;
end $mig$;

-- ── §1 THE PIN: each body is 1144's, or already this file's (a second apply) ──
do $mig$
declare v_md5 text; r record;
begin
  for r in select * from (values
      ('public.hr_carry_target(uuid,integer,public.trait_pieces,text)', '486ac9a7b28d9054df560f253f392acd', '987837bd92204d82d46b9ef20641c1e5'),
      ('public.hr_carry_over(integer,uuid,text,bigint,uuid)', 'ee2db51ef1740b1b0f078ee77935fadf', '3a146726cbf433bff15215dfe741ba1f')) x(sig, pre, post) loop
    select md5(replace(prosrc, chr(13), '')) into v_md5 from pg_proc where oid = to_regprocedure(r.sig);
    if v_md5 is null or v_md5 not in (r.pre, r.post) then
      raise exception 'PIN: % is neither 1144''s image nor this file''s (md5 %): another file moved it; re-derive', r.sig, v_md5; end if;
  end loop;
end $mig$;

-- ── §2 THE RULE (internal) ───────────────────────────────────────────────────
create or replace function public.hr_carry_target(p_user uuid, p_slot int, p_piece public.trait_pieces, p_base text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  r public.hr_carry_terms%rowtype; v_il int; v_need jsonb; v_steps int; v_fee bigint; v_bag bigint; v_sto bigint; g record; it record;
  v_left bigint; v_have bigint; v_x bigint; v_take jsonb := '{}'::jsonb; v_parts jsonb := '[]'::jsonb; v_short jsonb; v jsonb; v_after jsonb;
begin
  -- CARRY-OVER (1144-carry-over.sql): THE ONE RULE for one piece onto one base, as the read and the press both state it. The piece's own
  -- refusal (hr_carry_piece_refusal) is the caller's. The plan reads the hero's bag and the account's Storage as they stand; the press holds
  -- the depot lock while it does, so its plan is what hr_materials_take then takes.
  if p_base is null or p_base !~ '^[a-z0-9_]{1,64}$' or not exists (select 1 from public.hr_items i where i.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_base); end if;
  if not exists (select 1 from public.hr_item_slots s join public.hr_carry_slots c on c.equip_slot = s.equip_slot
                  where s.item_id = p_base and c.trait_slot = p_piece.slot) then
    return jsonb_build_object('ok', false, 'error', 'wrong_slot', 'item_id', p_base, 'slot', p_piece.slot); end if;
  -- not plain: a Signature, a named piece that always carries a Trait, or a carry PART (Security S-73 C-1: a part that is also a base would be
  -- one stack paying both lines; none is today, and a catalogue row that makes one is refused here, never half-charged)
  if exists (select 1 from public.hr_piece_signatures s where s.signature_id = p_base) or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_base)
     or exists (select 1 from public.hr_carry_parts c where c.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'not_plain', 'item_id', p_base); end if;
  select l.item_level into v_il from public.hr_item_levels l where l.item_id = p_base;
  if v_il is null then return jsonb_build_object('ok', false, 'error', 'no_item_level', 'item_id', p_base); end if;
  select * into r from public.hr_carry_terms t where t.id;
  if v_il / r.tier_steps - p_piece.item_level / r.tier_steps < r.tier_min then
    return jsonb_build_object('ok', false, 'error', 'lower_tier', 'item_id', p_base, 'il', v_il, 'tier', v_il / r.tier_steps,
                              'piece_tier', p_piece.item_level / r.tier_steps); end if;
  -- A CARRIED TRAIT GROWS (1371-carry-ranks.sql): the Traits as this base holds them, and the price of the ranks they end with and gain
  v_after := public.hr_carry_raised(p_piece.traits, v_il);
  v_need := public.hr_carry_need_at(p_piece.traits, v_il);
  v_steps := public.hr_carry_steps(v_after);
  if v_after is null or v_need is null or v_steps is null then return jsonb_build_object('ok', false, 'error', 'bad_trait'); end if;
  v_fee := public.hr_carry_fee_at(p_piece.traits, v_il);
  select coalesce((select b.qty from public.player_inventory b where b.user_id = p_user and b.slot = p_slot and b.item_id = p_base), 0),
         coalesce((select s.qty from public.account_bank s where s.user_id = p_user and s.item_id = p_base), 0) into v_bag, v_sto;
  -- THE PARTS, any mix of the home's: the fullest stack first, so the rarest part is spent last; a part two homes share (the Catacombs'
  -- wings) is counted once, what an earlier home planned already off it
  for g in select e.key as ground, e.value::bigint as need from jsonb_each_text(v_need) e order by e.key loop
    v_left := g.need; v_have := 0;
    for it in select p.item_id,
                     greatest(0, coalesce((select b.qty from public.player_inventory b where b.user_id = p_user and b.slot = p_slot and b.item_id = p.item_id), 0)
                       + coalesce((select s.qty from public.account_bank s where s.user_id = p_user and s.item_id = p.item_id), 0)
                       - coalesce((v_take->>p.item_id)::bigint, 0)) as have
                from public.hr_carry_parts p where p.hunt_id = g.ground order by 2 desc, p.item_id loop
      v_have := v_have + it.have;
      v_x := least(it.have, v_left);
      if v_x > 0 then
        v_take := v_take || jsonb_build_object(it.item_id, coalesce((v_take->>it.item_id)::bigint, 0) + v_x);
        v_left := v_left - v_x;
      end if;
    end loop;
    v_parts := v_parts || jsonb_build_array(jsonb_build_object('ground', g.ground, 'need', g.need, 'have', v_have));
    if v_left > 0 and v_short is null then v_short := jsonb_build_object('ground', g.ground, 'need', g.need, 'have', v_have); end if;
  end loop;
  v := jsonb_build_object('base', p_base, 'il', v_il, 'tier', v_il / r.tier_steps, 'steps', v_steps, 'traits', v_after,
                          'gained', public.hr_carry_gained(p_piece.traits, v_il), 'fee', v_fee, 'parts', v_parts,
                          'bag', v_bag, 'storage', v_sto);
  if v_bag + v_sto < 1 then return v || jsonb_build_object('ok', false, 'error', 'no_base'); end if;
  if v_short is not null then return v || jsonb_build_object('ok', false, 'error', 'short_parts', 'short', v_short); end if;
  return v || jsonb_build_object('ok', true, 'take', v_take);
end $fn$;

-- ── §3 THE PRESS ─────────────────────────────────────────────────────────────
create or replace function public.hr_carry_over(p_slot int, p_piece uuid, p_base text, p_fee bigint, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'carry_over';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_st public.player_state%rowtype; v_p public.trait_pieces%rowtype; v_q jsonb;
  v_fee bigint; v_done int; v_max int; v_need_ms bigint; v_left_ms bigint; v_take jsonb; v_a jsonb; v_day date;
begin
  -- CARRY-OVER (1144-carry-over.sql §4): every Trait of one free piece of the account onto one plain base, by hero p_slot, in town and
  -- idle. The contract and the error taxonomy are 1144's header. The Traits land at the ranks the new base holds (1371-carry-ranks.sql).
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if not public.hr_flag_on('carry_over') then return jsonb_build_object('ok', false, 'error', 'not_open'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_piece is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_piece')); end if;
  if p_base is null or p_base !~ '^[a-z0-9_]{1,64}$' then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_base')); end if;
  if p_fee is null or p_fee < 0 or p_fee > 1000000000000 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  v_verb := 'carry_over:' || p_piece || ':' || p_base;
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  -- A SECOND PRESS OF ONE KEY that waited on the lock answers the first one's decision (2027-04-19-key-under-lock.sql).
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then
    if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
    return public.hr_note_rejection(c_verb, p_slot, v_r || jsonb_build_object('replayed', true));
  end if;
  select * into v_st from public.player_state where user_id = v_uid and slot = p_slot;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE LEVER RULE (1130-lever-sweep.sql): gear and what is done to it change in town; a hero with a hunt open carries nothing
  v_r := public.hr_hunt_open_refusal(c_verb, v_uid, p_slot);
  if v_r is not null then return v_r; end if;
  -- IN TOWN AND IDLE: the work-hour is the hero's own, so no town job or work may be running on it (1073's busy rule)
  if v_st.active_kind <> 'idle' or exists (select 1 from public.trade_jobs t where t.user_id = v_uid and t.slot = p_slot and t.settled_at is null) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'busy',
             'doing', case when v_st.active_kind <> 'idle' then v_st.active_kind else 'trade_job' end)); end if;
  -- THE ACCOUNT'S CARRY KEY, THE DEPOT, then THE PIECE (hero -> carry key -> depot -> piece -> bag and Storage rows -> purse: the header)
  perform pg_advisory_xact_lock(hashtextextended('carry_over:' || v_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  select * into v_p from public.trait_pieces where id = p_piece and user_id = v_uid for update;
  if v_p.id is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  v_r := public.hr_carry_piece_refusal(v_p);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  -- THE PRICE AND THE PLAN ARE THE SERVER'S, HERE, under every lock the take needs: what the player saw is compared and never used
  v_q := public.hr_carry_target(v_uid, p_slot, v_p, p_base);
  if coalesce(v_q->>'ok', 'false') <> 'true' then
    -- what a fresh read would answer differently (the base or the parts in hand) carries the target's quote; a rule of the base is itself
    return public.hr_note_rejection(c_verb, p_slot, case when v_q->>'error' in ('no_base', 'short_parts')
                                                         then jsonb_build_object('ok', false, 'error', v_q->>'error', 'quote', v_q) else v_q end); end if;
  v_fee := (v_q->>'fee')::bigint;
  -- FAIL CLOSED (Security S-73 R-2): a carry always burns a fee, and the day fuse counts carries by the gold they burned; a fee the server
  -- cannot state (no rule row) or of nothing (a dial at 0) carries nothing
  if v_fee is null or v_fee < 1 or jsonb_typeof(v_q->'traits') is distinct from 'array' then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if v_fee is distinct from p_fee then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'quote_changed', 'fee', v_fee, 'quote', v_q - 'take')); end if;
  -- THE DAY FUSE: the account's carries since the UTC day began, from the append-only ledger, under the carry key
  select t.day_max into v_max from public.hr_carry_terms t where t.id;
  v_done := public.hr_carry_day_done(v_uid);
  if v_max is null or v_done >= v_max then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'carry_day_cap', 'done', v_done, 'max', v_max)); end if;
  -- THE WORK: carryWork of today's town work, the cap hr_work_day_view states (base, Premium, bought blocks)
  select c.work_pm::bigint * 3600 into v_need_ms from public.hr_carry_rules c where c.id = 1;
  v_left_ms := coalesce((public.hr_work_day_view(v_uid, p_slot)->>'left_ms')::bigint, 0);
  if v_need_ms is null or v_left_ms < v_need_ms then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'work_cap', 'left_ms', v_left_ms, 'need_ms', v_need_ms)); end if;
  v_day := (now() at time zone 'utc')::date;
  /* THE CARRY, all or nothing: the parts and the base (the bag, then the account's Storage), the piece, the work day, then the purse
     through hr_apply, whose envelope then holds every one of them. A refusal after the take raises, and the block's rollback undoes it. */
  begin
    -- the base is ADDED to the take, never written over a line of it (Security S-73 C-1: `||` alone kept one of the two)
    v_take := public.hr_materials_take(v_uid, p_slot, (v_q->'take') || jsonb_build_object(p_base, coalesce((v_q->'take'->>p_base)::bigint, 0) + 1), true);
    if coalesce(v_take->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHC01', message = 'carry_over: the parts or the base moved'; end if;
    update public.trait_pieces set base = p_base, item_level = (v_q->>'il')::int, traits = v_q->'traits' where id = v_p.id;
    update public.player_state set work_day = v_day, work_ms = (case when work_day = v_day then work_ms else 0 end) + v_need_ms
     where user_id = v_uid and slot = p_slot;
    v_a := public.hr_apply(v_uid, p_slot, v_st.version, p_idem, jsonb_build_object(
             'gold', -v_fee,
             'journal', jsonb_build_object('kind', 'shop', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', 'carry_over', 'piece', v_p.id, 'rarity', v_p.rarity, 'traits', v_p.traits,
                                                                      'traits_to', v_q->'traits', 'gained', (v_q->>'gained')::int,
                                                                      'from', jsonb_build_object('base', v_p.base, 'il', v_p.item_level),
                                                                      'to', jsonb_build_object('base', p_base, 'il', (v_q->>'il')::int),
                                                                      'steps', (v_q->>'steps')::int, 'fee', v_fee, 'parts', v_q->'take',
                                                                      'took', v_take->'from', 'work_ms', v_need_ms))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then raise exception using errcode = 'CHC02', message = 'carry_over: hr_apply refused'; end if;
    -- A KEY THIS CALL DID NOT DECIDE moves nothing (never reached while the read above holds under the lock): the take goes back too.
    if coalesce(v_a->>'replayed', 'false') = 'true' then raise exception using errcode = 'CHC03', message = 'carry_over: replayed'; end if;
  exception
    when sqlstate 'CHC01' then
      return public.hr_note_rejection(c_verb, p_slot, (v_take - 'ok') || jsonb_build_object('ok', false));
    when sqlstate 'CHC02' then
      return public.hr_note_rejection(c_verb, p_slot, v_a || jsonb_build_object('ok', false))
        || case when v_a->>'error' = 'insufficient_gold' then jsonb_build_object('quote', v_q - 'take') else '{}'::jsonb end;
    when sqlstate 'CHC03' then
      return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true);
  end;
  return v_a;   -- hr_apply's envelope (rule 11): the piece on its new base, the parts and the base gone, the purse and the town day spent
end $fn$;

-- ── §4 THE GRANTS, RESTATED (as 1144 left them) ──────────────────────────────
revoke all on function public.hr_carry_target(uuid,integer,public.trait_pieces,text) from public, anon, authenticated, service_role;
revoke execute on function public.hr_carry_over(integer,uuid,text,bigint,uuid) from public, anon, service_role;
grant execute on function public.hr_carry_over(integer,uuid,text,bigint,uuid) to authenticated;

-- ── §5 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) a rank I Trait carried onto a base that holds rank III is quoted at III, its parts and gold the catalogue's; the press writes III,
--     burns that fee and journals both ranks. (b) a rank III Trait onto a base that holds less keeps III. (c) the grants, nothing leaked.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000137101';
  v_i constant uuid := '000000c0-0000-4000-a000-000000137102';
  v jsonb; v_q jsonb; v_p uuid; v_hi text; v_lo text; v_hil int; v_lil int; v_fee bigint; v_g0 bigint; v_t text; v_src text; v_need int;
  one jsonb; three jsonb;
begin
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'carry-ranks §5 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(a): hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'carry_over');
    update public.player_state set active_kind = 'idle', active_id = null, work_day = null, work_ms = 0 where user_id = v_u and slot = 0;
    insert into public.account_wallet as w (user_id, gold) values (v_u, 100000000) on conflict (user_id) do update set gold = excluded.gold;
    select s.item_id, l.item_level into v_hi, v_hil from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
     where s.equip_slot = 'weapon' and l.item_level >= (select item_level from public.hr_carry_ranks where rank = 3)
       and not exists (select 1 from public.hr_piece_fixed f where f.item_id = s.item_id)
       and not exists (select 1 from public.hr_piece_signatures g where g.signature_id = s.item_id) order by l.item_level, s.item_id limit 1;
    select s.item_id, l.item_level into v_lo, v_lil from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
     where s.equip_slot = 'weapon' and l.item_level < (select item_level from public.hr_carry_ranks where rank = 2)
       and not exists (select 1 from public.hr_piece_fixed f where f.item_id = s.item_id)
       and not exists (select 1 from public.hr_piece_signatures g where g.signature_id = s.item_id) order by l.item_level, s.item_id limit 1;
    select t.trait_id, t.source into v_t, v_src from public.hr_piece_traits t where t.slot = 'weapon' order by t.trait_id limit 1;
    if v_hi is null or v_lo is null or v_t is null then raise exception 'VERIFY(a): no weapon over and under the rank Levels, or no weapon Trait'; end if;
    one := jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 1));
    three := jsonb_build_array(jsonb_build_object('id', v_t, 'rank', 3));
    v_need := (public.hr_carry_need_at(one, v_hil)->>v_src)::int;
    if v_need <= (public.hr_carry_need(one)->>v_src)::int or public.hr_carry_fee_at(one, v_hil) <= public.hr_carry_fee_at(three, v_hil) then
      raise exception 'VERIFY(a): a rank gained costs nothing'; end if;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_hi, 1), (v_u, 0, v_lo, 1)
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    insert into public.player_inventory (user_id, slot, item_id, qty) select v_u, 0, min(p.item_id), v_need from public.hr_carry_parts p where p.hunt_id = v_src
      on conflict (user_id, slot, item_id) do update set qty = excluded.qty;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, v_lo, 'weapon', v_lil, 'rare', one, v_src, 0, 1, v_i, 1, 1) returning id into v_p;
    -- (a)
    v := public.hr_carry_quotes(0, v_p);
    select t->'quote' into v_q from jsonb_array_elements(v->'targets') t where t->>'base' = v_hi;
    v_fee := (v_q->>'fee')::bigint;
    if coalesce(v_q->>'ok', '') <> 'true' or v_q->'traits' <> three or (v_q->>'gained')::int <> 2 or v_fee is distinct from public.hr_carry_fee_at(one, v_hil)
       or (v_q->'parts'->0->>'need')::int <> v_need then raise exception 'VERIFY(a): the read quotes %', v_q; end if;
    v_g0 := public.hr_purse_of(v_u);
    v := public.hr_carry_over(0, v_p, v_hi, v_fee, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or (select traits from public.trait_pieces where id = v_p) <> three
       or (select base from public.trait_pieces where id = v_p) <> v_hi or public.hr_purse_of(v_u) <> v_g0 - v_fee
       or (select count(*) from public.player_ledger where user_id = v_u and gold = -v_fee and meta->'traits' = one and meta->'traits_to' = three and (meta->>'gained')::int = 2) <> 1 then
      raise exception 'VERIFY(a): the carry answered %, the piece reads %', v->>'error', (select traits from public.trait_pieces where id = v_p); end if;
    -- (b)
    update public.trait_pieces set base = v_lo, item_level = v_lil where id = v_p;
    v_q := public.hr_carry_target(v_u, 0, (select p from public.trait_pieces p where p.id = v_p), v_lo);
    if v_q->'traits' <> three or (v_q->>'gained')::int <> 0 or (v_q->>'fee')::bigint <> public.hr_carry_fee(public.hr_carry_steps(three), v_lil) then
      raise exception 'VERIFY(b): a rank III Trait onto item Level % quotes %', v_lil, v_q; end if;
    raise exception using errcode = 'HRT71', message = 'carry-ranks §5 complete - rolling back';
  exception when sqlstate 'HRT71' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (c)
  if not has_function_privilege('authenticated', 'public.hr_carry_over(integer,uuid,text,bigint,uuid)', 'execute') or has_function_privilege('anon', 'public.hr_carry_over(integer,uuid,text,bigint,uuid)', 'execute')
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(r) where has_function_privilege(g.r, 'public.hr_carry_target(uuid,integer,public.trait_pieces,text)', 'execute')) then
    raise exception 'VERIFY(c): a role reaches what it must not'; end if;
  perform public.hr_assert_grant_hygiene(true);
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from public.trait_pieces where user_id = v_u) then
    raise exception 'VERIFY(c): §5 LEAKED a probe row'; end if;
  raise notice 'carry-ranks: a carried Trait rises to the rank its new piece holds, priced and journalled; all green';
end $$;
