-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/3330-signature-armor-upgrade.sql — SIGNATURE ARMOR AND SHIELDS TAKE A BETTER ITEM'S LEVEL AND STATS (claude/project-thread-dlmk1e,
--   2026-12-27; Tyler the same day: yes to armor and shields after weapons; 13-security-list.md S-450; the rule is src/core/signature-upgrade.js).
--
-- STATUS: supabase/migration-notes/3330-signature-armor-upgrade.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 2833; before or after any engine deploy, BEFORE the page that offers it. Applied as ONE transaction by the apply tool; never
--   begin/commit here. Ends with its §4 self-check.
--
-- WHAT. 2833 let a Signature WEAPON take a better plain weapon of its kind. This lets a Signature helmet, body, pants, gloves, boots, belt, cape or
--   shield do the same. hr_signature_upgrade itself is NOT restated: its gates, locks, take, burn and journal are 2833's, and it asks the two
--   functions written here what may go in and for how much.
-- THE KIND: hr_signature_upgrade_kind(item): a weapon's type (hr_hunt_weapons), a shield or a spellbook (hr_hunt_shields), or the armor's slot and
--   weight (hr_items.armour_weight); a cape has no weight. null for a slot with no upgrade (jewelry). ITS TWIN: signature-upgrade.js upgradeKindOf.
-- THE PRICE: hr_signature_upgrade_fee(slot, item Level), the one place it is stated: Carry Over's fee for the slot's steps. A weapon's 40 stands; the
--   rest pay the same for their share of a hero's gear. ITS TWIN: signature-upgrade.js upgradeFee (src/data/carry-ranks.js SIGNATURE_UPGRADE).
--   2833's one-argument fee is dropped: nothing else read it.
-- REFUSALS: 2833's, and `wrong_slot` where it said `not_weapon` (a ring, a necklace, earrings).
-- EXPLOIT SURFACE DELTA: no new verb, no new argument, no new grant. More pieces reach the same verb. Every rise of the Store's bid stays under the gold
--   burned at the CHEAPEST slot's price (§4 b, and tests/signature-upgrade-db.mjs SU-2). MONEY AND ITEMS: on the security list (S-450).
-- COST: off the settle path, one small read more a press. EDGE: none: the engine plays a piece on the stats of its `base`.
-- REVERSIBLE: flip `signature_upgrade` false (weapons too), or restate the refusal with 'weapon' alone; an upgraded piece stays.
-- ════════════════════════════════════════════════════════════════════════

do $mig$
begin
  if to_regprocedure('public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)') is null or to_regclass('public.hr_hunt_shields') is null
     or to_regclass('public.hr_item_slots') is null then
    raise exception 'PRECONDITION: the Signature weapon''s upgrade and the shield list first (2833)'; end if;
end $mig$;

-- ── §1 THE RULE (internal) ───────────────────────────────────────────────────
create or replace function public.hr_signature_upgrade_fee(p_slot text, p_item_level int)
returns bigint language sql stable set search_path = public, pg_catalog as $fn$
  -- SIGNATURE-UPGRADE (3330-signature-armor-upgrade.sql; src/core/signature-upgrade.js upgradeFee is its twin): THE PRICE, the only place the server states it
  select public.hr_carry_fee(case p_slot when 'weapon' then 40 when 'body' then 11 when 'pants' then 8 when 'shield' then 7 when 'helmet' then 6
    when 'boots' then 5 when 'gloves' then 5 when 'cape' then 5 when 'belt' then 4 end, p_item_level);
$fn$;

create or replace function public.hr_signature_upgrade_kind(p_item text)
returns text language sql stable set search_path = public, pg_catalog as $fn$
  -- SIGNATURE-UPGRADE (3330-signature-armor-upgrade.sql; signature-upgrade.js upgradeKindOf is its twin): what an item must share with the Signature's own
  select case
    when s.equip_slot = 'weapon' then 'weapon:' || (select w.weapon_type from public.hr_hunt_weapons w where w.item_id = p_item)
    when s.equip_slot = 'shield' then 'shield:' || case when exists (select 1 from public.hr_hunt_shields h where h.item_id = p_item) then 'shield' else 'spellbook' end
    else s.equip_slot || ':' || coalesce(i.armour_weight, '') end
  from public.hr_item_slots s join public.hr_items i on i.item_id = s.item_id
  where s.item_id = p_item and s.equip_slot in ('weapon', 'body', 'pants', 'shield', 'helmet', 'boots', 'gloves', 'cape', 'belt');
$fn$;

create or replace function public.hr_signature_upgrade_refusal(p_piece public.trait_pieces)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- SIGNATURE-UPGRADE (3330-signature-armor-upgrade.sql): what shuts the piece itself, whatever the item. null for one that may be upgraded.
  if p_piece.rarity is distinct from 'signature' or p_piece.signature is null then return jsonb_build_object('ok', false, 'error', 'not_signature'); end if;
  if p_piece.slot is null or p_piece.slot not in ('weapon', 'body', 'pants', 'shield', 'helmet', 'boots', 'gloves', 'cape', 'belt') then
    return jsonb_build_object('ok', false, 'error', 'wrong_slot'); end if;
  if p_piece.worn_slot is not null then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  if p_piece.stored then return jsonb_build_object('ok', false, 'error', 'piece_stored'); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  -- A LOCKED SIGNATURE IS NOT CHANGED (2950-rare-lock.sql's mark, read through the row's json as 2833 does)
  if (to_jsonb(p_piece)->>'locked')::boolean then
    return jsonb_build_object('ok', false, 'error', 'item_locked', 'item_id', p_piece.base, 'piece', p_piece.id); end if;
  return null;
end $fn$;

create or replace function public.hr_signature_upgrade_target(p_piece public.trait_pieces, p_base text)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare v_il int; v_kind text; v_fee bigint;
begin
  -- SIGNATURE-UPGRADE (3330-signature-armor-upgrade.sql; signature-upgrade.js upgradeTo is its twin): can this Signature take that item, and at what fee
  if p_base is null or not exists (select 1 from public.hr_items i where i.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'unknown_item', 'item_id', p_base); end if;
  v_kind := public.hr_signature_upgrade_kind(p_piece.base);
  -- (null on either side is no match: an item in no upgradable slot, a weapon of no type)
  if v_kind is null or public.hr_signature_upgrade_kind(p_base) is distinct from v_kind then
    return jsonb_build_object('ok', false, 'error', 'wrong_kind', 'item_id', p_base, 'kind', v_kind); end if;
  if exists (select 1 from public.hr_piece_signatures s where s.signature_id = p_base) or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_base)
     or exists (select 1 from public.hr_carry_parts c where c.item_id = p_base) then
    return jsonb_build_object('ok', false, 'error', 'not_plain', 'item_id', p_base); end if;
  select l.item_level into v_il from public.hr_item_levels l where l.item_id = p_base;
  if v_il is null then return jsonb_build_object('ok', false, 'error', 'no_item_level', 'item_id', p_base); end if;
  if p_piece.item_level is null or v_il <= p_piece.item_level then
    return jsonb_build_object('ok', false, 'error', 'not_higher', 'item_id', p_base, 'il', v_il, 'piece_il', p_piece.item_level); end if;
  v_fee := public.hr_signature_upgrade_fee(p_piece.slot, v_il);
  -- FAIL CLOSED: an upgrade always burns gold; a fee the server cannot state, or of nothing, upgrades nothing
  if v_fee is null or v_fee < 1 then return jsonb_build_object('ok', false, 'error', 'bad_quote'); end if;
  return jsonb_build_object('ok', true, 'il', v_il, 'fee', v_fee);
end $fn$;

drop function if exists public.hr_signature_upgrade_fee(integer);

-- ── §2 THE GRANTS (internal, all of them) ────────────────────────────────────
do $mig$
declare v_role text; v_sig text;
begin
  foreach v_sig in array array['public.hr_signature_upgrade_fee(text,integer)', 'public.hr_signature_upgrade_kind(text)',
                               'public.hr_signature_upgrade_refusal(public.trait_pieces)', 'public.hr_signature_upgrade_target(public.trait_pieces,text)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
end $mig$;
update public.hr_client_rpc_baseline set note = '2833-signature-upgrade.sql, 3330-signature-armor-upgrade.sql: GOLD AND ITEMS - one of the account''s free Signature weapons, armor pieces or shields takes the item Level and stats of a better plain item of its kind, which is used up with the server''s fee'
 where grantee = 'authenticated' and proname = 'hr_signature_upgrade';

-- ── §4 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) every Signature that drops in these slots has a kind and is not refused, and one under the top item Level has a better item to take; a weapon's price
--     stands where 2833 put it. (b) no rise of the Store's bid reaches the cheapest slot's fee. (c) armor: another weight, another slot, jewelry, a price of
--     the player's own and an empty purse move nothing; the press takes the item and the gold once, with one ledger row; its replay moves nothing.
-- (d) the grants, and no row left.
do $$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000007143330'; v_k constant uuid := '000000c0-0000-4000-a000-000007143331';
  c_slots constant text[] := array['weapon', 'body', 'pants', 'shield', 'helmet', 'boots', 'gloves', 'cape', 'belt'];
  r record; v jsonb; v_p public.trait_pieces%rowtype; v_id uuid; v_n int := 0; v_t record; v_weight text; v_slot text; v_low bigint;
begin
  begin
    for r in select d.signature_id, d.base, d.item_level, d.slot from public.hr_signature_drops d where d.slot = any (c_slots) loop
      v_p := null; v_p.rarity := 'signature'; v_p.signature := r.signature_id; v_p.slot := r.slot; v_p.stored := false; v_p.base := r.base; v_p.item_level := r.item_level;
      if public.hr_signature_upgrade_refusal(v_p) is not null then raise exception 'VERIFY(a): % is refused as it drops', r.signature_id; end if;
      if split_part(public.hr_signature_upgrade_kind(r.base), ':', 1) is distinct from r.slot then raise exception 'VERIFY(a): % has no kind', r.signature_id; end if;
      if r.item_level < 160 and not exists (select 1 from public.hr_items i where public.hr_signature_upgrade_target(v_p, i.item_id)->>'ok' = 'true') then
        raise exception 'VERIFY(a): % has no better item of its kind', r.signature_id; end if;
      v_n := v_n + 1;
    end loop;
    if v_n < 20 then raise exception 'VERIFY(a): % Signatures drop in these slots', v_n; end if;
    if public.hr_signature_upgrade_fee('weapon', 60) is distinct from public.hr_carry_fee(40, 60) or public.hr_signature_upgrade_fee('ring', 60) >= 1 then
      raise exception 'VERIFY(a): the weapon''s price moved, or jewelry has one'; end if;
    if exists (select 1 from (select distinct item_level il from public.hr_item_levels) a join (select distinct item_level il from public.hr_item_levels) b on b.il > a.il
                cross join unnest(c_slots) s(slot)
                where public.hr_piece_store_bid('signature', b.il, null) - public.hr_piece_store_bid('signature', a.il, null) >= public.hr_signature_upgrade_fee(s.slot, b.il)) then
      raise exception 'VERIFY(b): an upgrade raises the Store''s bid by its own fee or more'; end if;

    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'signature-armor-upgrade §4 probe') on conflict (user_id) do nothing;
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): hr_create_character refused: %', v; end if;
    update public.hr_flags set enabled = true where key in ('trait_pieces', 'signature_upgrade');
    select d.signature_id, d.base, d.item_level, d.hunt_id, d.slot into r from public.hr_signature_drops d where d.slot in ('body', 'boots', 'gloves') and d.item_level < 100
     order by d.item_level, d.signature_id limit 1;
    insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
      values (v_u, 0, r.base, r.slot, r.item_level, 'signature', '[]'::jsonb, r.signature_id, r.hunt_id, 0, 1, v_k, 1, 1) returning id into v_id;
    select * into v_p from public.trait_pieces where id = v_id;
    select i.item_id, (q.j->>'il')::int as il, (q.j->>'fee')::bigint as fee into v_t from public.hr_items i cross join lateral (select public.hr_signature_upgrade_target(v_p, i.item_id) j) q
     where q.j->>'ok' = 'true' order by 2, 1 limit 1;
    select i.item_id into v_weight from public.hr_items i join public.hr_item_slots s on s.item_id = i.item_id and s.equip_slot = r.slot join public.hr_item_levels l on l.item_id = i.item_id
     where l.item_level > r.item_level and i.armour_weight <> (select b.armour_weight from public.hr_items b where b.item_id = r.base) order by 1 limit 1;
    select i.item_id into v_slot from public.hr_items i join public.hr_item_slots s on s.item_id = i.item_id and s.equip_slot = 'helmet' join public.hr_item_levels l on l.item_id = i.item_id
     where l.item_level > r.item_level and i.armour_weight = (select b.armour_weight from public.hr_items b where b.item_id = r.base) order by 1 limit 1;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_t.item_id, 1), (v_u, 0, v_weight, 1), (v_u, 0, v_slot, 1) on conflict (user_id, slot, item_id) do update set qty = 1;
    v_low := v_t.fee;
    if public.hr_signature_upgrade(0, v_id, v_weight, v_low, gen_random_uuid())->>'error' is distinct from 'wrong_kind' then raise exception 'VERIFY(c): another weight went in'; end if;
    if public.hr_signature_upgrade(0, v_id, v_slot, v_low, gen_random_uuid())->>'error' is distinct from 'wrong_kind' then raise exception 'VERIFY(c): another slot went in'; end if;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_low - 1, gen_random_uuid())->>'error' is distinct from 'quote_changed' then raise exception 'VERIFY(c): a price of the player''s own was taken'; end if;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_low, gen_random_uuid())->>'error' is distinct from 'insufficient_gold' then raise exception 'VERIFY(c): an empty purse paid'; end if;
    update public.trait_pieces set slot = 'ring' where id = v_id;
    if public.hr_signature_upgrade(0, v_id, v_t.item_id, v_low, gen_random_uuid())->>'error' is distinct from 'wrong_slot' then raise exception 'VERIFY(c): jewelry was upgraded'; end if;
    update public.trait_pieces set slot = r.slot where id = v_id;
    if (select count(*) from public.player_inventory b where b.user_id = v_u and b.qty = 1 and b.item_id in (v_t.item_id, v_weight, v_slot)) <> 3
       or (select p.base from public.trait_pieces p where p.id = v_id) <> r.base then raise exception 'VERIFY(c): a refused press moved something'; end if;
    perform public.hr_purse_move(v_u, v_low + 7 - public.hr_purse_of(v_u), 0);
    v := public.hr_signature_upgrade(0, v_id, v_t.item_id, v_low, v_k);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'VERIFY(c): the upgrade answered %', left(v::text, 300); end if;
    if not exists (select 1 from public.trait_pieces p where p.id = v_id and p.base = v_t.item_id and p.item_level = v_t.il and p.slot = r.slot and p.signature = r.signature_id and p.rarity = 'signature')
       or exists (select 1 from public.player_inventory b where b.user_id = v_u and b.item_id = v_t.item_id and b.qty > 0) or public.hr_purse_of(v_u) is distinct from 7 then
      raise exception 'VERIFY(c): the piece did not take the item, or the item or the gold was kept'; end if;
    if (select count(*) from public.player_ledger l where l.user_id = v_u and l.intent = 'signature_upgrade:' || v_id || ':' || v_t.item_id and l.gold = -v_low) <> 1 then
      raise exception 'VERIFY(c): the ledger does not hold the upgrade once'; end if;
    if coalesce(public.hr_signature_upgrade(0, v_id, v_t.item_id, v_low, v_k)->>'replayed', '') <> 'true' or public.hr_purse_of(v_u) <> 7 then raise exception 'VERIFY(c): the replay moved something'; end if;
    raise exception using errcode = 'HRP08', message = 'probe done';
  exception when sqlstate 'HRP08' then null;
  end;
  if exists (select 1 from public.trait_pieces where user_id = v_u) or exists (select 1 from auth.users where id = v_u) then raise exception 'VERIFY(d): a probe row leaked'; end if;
  if to_regprocedure('public.hr_signature_upgrade_fee(integer)') is not null
     or not has_function_privilege('authenticated', 'public.hr_signature_upgrade(integer,uuid,text,bigint,uuid)', 'execute')
     or exists (select 1 from unnest(array['anon', 'authenticated', 'service_role']) g(who), unnest(array['public.hr_signature_upgrade_fee(text,integer)', 'public.hr_signature_upgrade_kind(text)',
                 'public.hr_signature_upgrade_refusal(public.trait_pieces)', 'public.hr_signature_upgrade_target(public.trait_pieces,text)']) f(sig) where has_function_privilege(g.who, f.sig, 'execute')) then
    raise exception 'VERIFY(d): the grants are wrong, or the old fee stands'; end if;
  raise notice 'signature-armor-upgrade: % Signatures, the refused, upgraded and replayed presses all green', v_n;
end $$;
