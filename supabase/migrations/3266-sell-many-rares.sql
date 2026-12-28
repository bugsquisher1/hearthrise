-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3266-sell-many-rares.sql — SEVERAL RARES SOLD TO THE STORE IN ONE PRESS
--   (claude/project-thread-rsnevc, 2026-12-27; a player with 78 Rares: "can we have a esier way to sell those?").
--
-- STATUS: supabase/migration-notes/3266-sell-many-rares.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2836 and 2950 (hr_piece_sell's body, read in §1). No begin/commit (CLAUDE.md §2). EDGE: none. CLIENT: after this file.
-- MONEY SURFACE (13-security-list.md S-450): gold in for Rares out, at hr_piece_sell's own prices and under its own day count.
--
-- WHY. Selling a selection sent one hr_piece_sell a Rare: 30 a minute (the `hunt` gate, which the hunts share), so the 31st was refused half way,
--   and each answer built the whole envelope.
-- §1 hr_piece_sell_one(p_uid, p_slot, p_piece, p_gold, p_idem): internal, granted to nobody. hr_piece_sell's OWN BODY, made from the live one here:
--   the account handed in where that one reads auth.uid(), and no rate gate. So every refusal, the price, the lock order, the day's count, the
--   delete, the credit and the journal row (one a Rare: the buyback and the day count read it) are that function's. hr_piece_sell does not move.
--   A file that splices hr_piece_sell later must end with this block again: tests/piece-sell-many-db.mjs SM-1 compares the two at the chain's end.
-- §2 hr_piece_sell_many(p_slot, p_pieces uuid[], p_gold bigint[], p_idem) -> the envelope (rule 11)         authenticated, bucket `hunt`, once a press
--   ALL OR NONE: the first Rare refused undoes the rest, and the refusal is hr_piece_sell's with `piece`, the Rare it is about.
--   Refusals of its own, in order: not_signed_in · pieces_dark · bad_slot · bad_idem · bad_pieces {max} (none, over 100, a null, one twice) ·
--     bad_quote (not one price a Rare) · rate_limited · no_character · unknown_piece · sell_day_cap {sold, max} (more than the day has left).
--   AGAIN WITH ITS KEY: each Rare's key is made from the press's key, the whole list and the Rare, so the same press again finds the first one
--     answered and answers `replayed` with the state; another list under one key is another press, over Rares that are gone.
-- LOCK ORDER: the hero, the account's sale key, the Rares in id order (hr_piece_lock's order), then hr_apply: hr_piece_sell's own order.
-- COST: one gate, one envelope. A Rare that would be refused is tried first, so a bad list costs one try and not forty credits undone.
-- EXPLOIT SURFACE: the client names Rares and the prices it was shown. REVERSIBLE: drop both functions and the hr_client_rpc_baseline row.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ──
do $mig$
begin
  if to_regprocedure('public.hr_piece_sell(integer,uuid,bigint,uuid)') is null or to_regprocedure('public.hr_piece_bid(public.trait_pieces)') is null
     or to_regprocedure('public.hr_piece_lock_refusal(public.trait_pieces)') is null or to_regprocedure('public.hr_intent_replay(uuid,integer,uuid,text)') is null
     or to_regprocedure('public.hr_hunt_lock(uuid,integer)') is null or to_regprocedure('public.hr_rpc_gate(text)') is null then
    raise exception 'PRECONDITION: 1072, 2836 and 2950 first'; end if;
end $mig$;

-- ── §1 ONE RARE'S SALE, hr_piece_sell'S OWN BODY ──
do $mig$
declare
  v_def text := replace(pg_get_functiondef('public.hr_piece_sell(integer,uuid,bigint,uuid)'::regprocedure), chr(13), '');
  v_e jsonb; v_n int;
begin
  for v_e in select e.value from jsonb_array_elements(jsonb_build_array(
      jsonb_build_array('public.hr_piece_sell(p_slot integer, ', 'public.hr_piece_sell_one(p_uid uuid, p_slot integer, '),
      jsonb_build_array(E'\n SECURITY DEFINER\n', E'\n'),
      jsonb_build_array('v_uid uuid := auth.uid();', 'v_uid uuid := p_uid;'),
      jsonb_build_array(E'  if not public.hr_rpc_gate(''hunt'') then return jsonb_build_object(''ok'', false, ''error'', ''rate_limited''); end if;\n', ''))) e loop
    v_n := (length(v_def) - length(replace(v_def, v_e->>0, ''))) / length(v_e->>0);
    if v_n <> 1 then raise exception 'SPLICE: hr_piece_sell holds the line % times: %', v_n, v_e->>0; end if;
    v_def := replace(v_def, v_e->>0, v_e->>1);
  end loop;
  execute v_def;
end $mig$;

-- ── §2 THE VERB ──
create or replace function public.hr_piece_sell_many(p_slot int, p_pieces uuid[], p_gold bigint[], p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'piece_sell_many'; c_max constant int := 100;
  v_uid uuid := auth.uid(); v_r jsonb; v_max int; v_n int; v_i int := 0; v_key text; v_s record;
begin
  -- SELL-MANY (3266-sell-many-rares.sql): the caller's own Rares sold in one press, all or none. Contract: the header.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if not public.hr_flag_on('trait_pieces') then return jsonb_build_object('ok', false, 'error', 'pieces_dark'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if p_pieces is null or array_ndims(p_pieces) is distinct from 1 or cardinality(p_pieces) > c_max or array_position(p_pieces, null) is not null
     or (select count(distinct x) from unnest(p_pieces) x) <> cardinality(p_pieces) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_pieces', 'max', c_max)); end if;
  if p_gold is null or array_ndims(p_gold) is distinct from 1 or cardinality(p_gold) <> cardinality(p_pieces) or array_position(p_gold, null) is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_quote')); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  perform public.hr_hunt_lock(v_uid, p_slot);
  if not exists (select 1 from public.player_state where user_id = v_uid and slot = p_slot) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- the same press again: all or none, so its first Rare speaks for the list
  v_key := p_idem::text || ':' || p_pieces::text || ':' || p_gold::text || ':';
  v_r := public.hr_intent_replay(v_uid, p_slot, md5(v_key || p_pieces[1]::text)::uuid, 'piece_sell:' || p_pieces[1]);
  if coalesce(v_r->>'ok', 'false') = 'true' then return public.hr_state_of(v_uid, p_slot) || jsonb_build_object('replayed', true); end if;
  if v_r is not null then return v_r; end if;   -- the same key still at work, or spent on another press (1130)
  perform pg_advisory_xact_lock(hashtextextended('piece_sell:' || v_uid::text, 0));
  perform 1 from public.trait_pieces where user_id = v_uid and id = any (p_pieces) order by id for update;
  get diagnostics v_n = row_count;
  if v_n <> cardinality(p_pieces) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'unknown_piece')); end if;
  -- the day's count, as hr_piece_sell reads it before each one below
  select r.sell_day into v_max from public.hr_piece_value_rules r where r.id;
  select count(*)::int into v_n from public.player_ledger l
   where l.user_id = v_uid and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%';
  if v_max is null or v_n + cardinality(p_pieces) > v_max then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'sell_day_cap', 'sold', v_n, 'max', v_max)); end if;
  begin
    for v_s in select q.piece, q.gold from unnest(p_pieces, p_gold) q(piece, gold) join public.trait_pieces p on p.id = q.piece
                order by (p.worn_slot is null and p.escrow is null and not p.locked and not p.stored and public.hr_piece_bid(p) is not distinct from q.gold), p.id loop
      v_i := v_i + 1;
      -- hr_apply builds no envelope and sends no frame but for the last (SETTLE-COST, 2027-02-02): the answer is one state, the finished one
      perform set_config('hr.frame_defer', case when v_i < cardinality(p_pieces) then 'instance' else '' end, true);
      v_r := public.hr_piece_sell_one(v_uid, p_slot, v_s.piece, v_s.gold, md5(v_key || v_s.piece::text)::uuid);
      if coalesce(v_r->>'ok', 'false') <> 'true' then
        v_r := (v_r - 'replayed') || jsonb_build_object('ok', false, 'piece', v_s.piece);
        raise exception using errcode = 'HRM66', message = 'piece_sell_many: one was refused'; end if;
    end loop;
  exception when sqlstate 'HRM66' then
    perform set_config('hr.frame_defer', '', true);
    return public.hr_note_rejection(c_verb, p_slot, v_r);
  end;
  return v_r;   -- the last sale's envelope (rule 11): every Rare gone, the purse paid
end $fn$;

-- ── §3 GRANTS ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_piece_sell_one(uuid,integer,uuid,bigint,uuid)', 'public.hr_piece_sell_many(integer,uuid[],bigint[],uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
grant execute on function public.hr_piece_sell_many(int, uuid[], bigint[], uuid) to authenticated;
delete from public.hr_client_rpc_baseline where grantee = 'authenticated' and proname = 'hr_piece_sell_many';
insert into public.hr_client_rpc_baseline (proname, identity_args, grantee, note) values
  ('hr_piece_sell_many', 'p_slot integer, p_pieces uuid[], p_gold bigint[], p_idem uuid', 'authenticated',
   'added 3266-sell-many-rares.sql: sells the caller''s own free Rares to the store, all or none, at hr_piece_sell''s price and under its day count');

-- ── §4 THE SELF-CHECK (CLAUDE.md §4), on two throwaway accounts, rolled back ──
--   (a) three sold: gone, paid the sum, one journal row each, no frame left deferred; the same press again pays nothing
--   (b) a locked one, another account's, a wrong price, one past the day's count: each refuses, and nothing sold with it
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000003266001';
  v_o constant uuid := '000000c0-0000-4000-a000-000003266002';
  v_flag boolean; v_day int; v jsonb; v_ids uuid[] := '{}'; v_g bigint[]; v_x uuid; v_q uuid; v_t text; v_hunt text; v_base text; v_p0 bigint; v_key uuid := gen_random_uuid(); i int;
  ins constant text := 'insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms) '
    || 'values ($1, 0, $2, ''body'', 60, ''rare'', jsonb_build_array(jsonb_build_object(''id'', $3, ''rank'', 1)), $4, 0, 1, gen_random_uuid(), $5, 1000) returning id';
begin
  select enabled into v_flag from public.hr_flags where key = 'trait_pieces';
  select sell_day into v_day from public.hr_piece_value_rules where id;
  begin
    insert into auth.users (id) values (v_u), (v_o) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'sell-many §4 probe'), (v_o, 'sell-many §4 probe') on conflict (user_id) do nothing;
    foreach v_q in array array[v_o, v_u] loop
      perform set_config('request.jwt.claim.sub', v_q::text, true);
      v := public.hr_create_character(0);
      if coalesce(v->>'ok', '') <> 'true' and coalesce(v->>'created', '') <> 'true' then raise exception 'sell-many §4: hr_create_character refused: %', v; end if;
    end loop;
    update public.hr_flags set enabled = true where key = 'trait_pieces';
    select t.trait_id, t.source into v_t, v_hunt from public.hr_piece_traits t where t.slot = 'body' order by t.trait_id limit 1;
    select min(b.item_id) into v_base from public.hr_item_slots b where b.equip_slot = 'body';
    for i in 1..5 loop execute ins into v_x using v_u, v_base, v_t, v_hunt, i; v_ids := v_ids || v_x; end loop;
    execute ins into v_x using v_o, v_base, v_t, v_hunt, 1;
    select array_agg(public.hr_piece_bid(p)) into v_g from public.trait_pieces p where p.user_id = v_u;
    v_p0 := public.hr_purse_of(v_u);
    -- (b)
    update public.trait_pieces set locked = true where id = v_ids[3];
    if public.hr_piece_sell_many(0, v_ids[1:3], v_g[1:3], v_key)->>'error' is distinct from 'item_locked' then raise exception 'sell-many §4(b): a locked Rare'; end if;
    update public.trait_pieces set locked = false where id = v_ids[3];
    if public.hr_piece_sell_many(0, array[v_ids[1], v_x], v_g[1:2], v_key)->>'error' is distinct from 'unknown_piece' then raise exception 'sell-many §4(b): another account''s Rare'; end if;
    if public.hr_piece_sell_many(0, v_ids[1:2], array[v_g[1], v_g[2] + 1], v_key)->>'error' is distinct from 'quote_changed' then raise exception 'sell-many §4(b): a wrong price'; end if;
    if (select count(*) from public.trait_pieces where user_id in (v_u, v_o)) <> 6 or public.hr_purse_of(v_u) <> v_p0 then raise exception 'sell-many §4(b): a refused press sold something'; end if;
    -- (a)
    v := public.hr_piece_sell_many(0, v_ids[1:3], v_g[1:3], v_key);
    if coalesce(v->>'ok', '') <> 'true' or jsonb_array_length(v->'pieces'->'pieces') <> 2 or (select count(*) from public.trait_pieces where user_id = v_u) <> 2
       or public.hr_purse_of(v_u) <> v_p0 + v_g[1] + v_g[2] + v_g[3] or coalesce(current_setting('hr.frame_defer', true), '') <> ''
       or (select count(*) from public.player_ledger where user_id = v_u and intent like 'piece_sell:%') <> 3 then raise exception 'sell-many §4(a): the sale answered %', coalesce(v->>'error', (v->'pieces')::text); end if;
    v := public.hr_piece_sell_many(0, v_ids[1:3], v_g[1:3], v_key);
    if v->>'replayed' is distinct from 'true' or public.hr_purse_of(v_u) <> v_p0 + v_g[1] + v_g[2] + v_g[3] then raise exception 'sell-many §4(a): the same press again answered %', coalesce(v->>'error', 'ok'); end if;
    update public.hr_piece_value_rules set sell_day = 4 where id;
    if public.hr_piece_sell_many(0, v_ids[4:5], v_g[4:5], gen_random_uuid())->>'error' is distinct from 'sell_day_cap'
       or (select count(*) from public.trait_pieces where user_id = v_u) <> 2 then raise exception 'sell-many §4(b): past the day''s count'; end if;
    raise exception using errcode = 'HR966', message = 'sell-many §4 complete - rolling back';
  exception when sqlstate 'HR966' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (v_u, v_o)) or exists (select 1 from public.trait_pieces where user_id in (v_u, v_o))
     or (select enabled from public.hr_flags where key = 'trait_pieces') is distinct from v_flag
     or (select sell_day from public.hr_piece_value_rules where id) is distinct from v_day then raise exception 'sell-many §4: a probe row or a switch leaked'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'sell-many: several Rares sold in one press, all or none; all green';
end $chk$;
