-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1097-start-body.sql — A NEW HERO WEARS ONE BODY PIECE: its set's (hr_start_body), worn with the hero kit, once a slot.
--
-- STATUS: supabase/migration-notes/1097-start-body.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base. Needs 1037's hr_start_body (§0) and
--   restates 1038-start-kits.sql's hr_create_character__as whole (1053-recruits.sql calls it, so a recruit is made the same way).
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check. ON THE EA SECURITY LIST (a grant:
--   an item that sells, worn by a new hero).
--
-- ── WHY ────────────────────────────────────────────────────────────────────
-- The designer's NK-1 (2026-11-30; docs/design/redesign/12-targets.md section 10, CONFLICTS "keep 90 for now"): "the floor kit also gets a
--   body armor piece so the band floor is a real hero, not a naked one". A Level 5 hammer in the starting kit (a practice club, no armor)
--   fell under Careful's line after two or three blows at the Sewer's floor. src/data/start-kit.js START_BODY names each set's piece (the
--   first body piece of the armor weight its role suits: plate, leather, cloth); tools/gen-catalogues.mjs proves it and writes hr_start_body
--   (1037). The measuring tools' floor kit wears the same row (tools/balance-sim/gear.mjs `starter`).
--
-- ── THE CONTRACT ───────────────────────────────────────────────────────────
-- §1 hr_create_character__as(p_slot integer, p_set text): 1038's body whole, and inside the hero kit's branch (account_kits 'hero:<slot>'
--    written by this creation) the picked set's hr_start_body row goes to player_equipment and the hero's hp to its max (hr_vitals_of).
--    A hero remade in a paid slot gets no body, as it gets no kit food. The ledger row's meta names it ('body'; null when none was worn).
--    Not in the bag, and no kit item for the sell and market rules (hr_start_inventory, hr_start_equipment): the same piece is crafted and
--    dropped, and a player may sell or list it like any other.
--    THE KIT CARRIES ONLY WHAT ITS WEAPON SPENDS (QA pass 13, lane/qa13-orphans, EDITED IN PLACE while STAGED): the hero kit's insert pays a
--    line only to a set it names (1037 hr_start_kit_lines.sets; null: every set): Bronze Arrows to the bow, Coarse Whetstones to the sword,
--    axes and club, neither to the wand or staff. A grant only narrows; §2 (a2) proves each set's hero kit line by line.
-- REFUSAL CODES: none new.
-- ── CONCURRENCY / IDEMPOTENCY ──────────────────────────────────────────────
-- Unchanged: the body rides the hero kit's own 'hero:<slot>' insert (on conflict do nothing), inside the (user, slot) advisory lock.
-- ── EXPLOIT SURFACE ────────────────────────────────────────────────────────
-- A creation mints one more sellable item, at most once a slot (an account holds 6 slots at most): bronze_platebody's, leather_body's or
--   apprentice_body's book value, a few hundred gold. The client still sends only p_set, checked against the server's catalogue first.
-- COST AT 100x: one indexed read and one row a new hero; none on any settle.
-- REVERSIBILITY: re-run 1038's `create or replace function public.hr_create_character__as` (no body). Bodies worn stay worn.
-- EDGE: none.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ───────────────────────────────────────────────────────
do $mig$
begin
  if to_regclass('public.hr_start_body') is null or to_regclass('public.hr_start_kit_lines') is null
     or to_regprocedure('public.hr_create_character__as(integer,text)') is null
     or to_regprocedure('public.hr_vitals_of(uuid,integer)') is null then
    raise exception 'PRECONDITION: hr_start_body (1037), hr_start_kit_lines, hr_create_character__as (1038) or hr_vitals_of is absent';
  end if;
  if exists (select 1 from (select distinct set_id from public.hr_start_kit_lines where kit = 'practice') s
              where not exists (select 1 from public.hr_start_body b where b.set_id = s.set_id)) then
    raise exception 'PRECONDITION: a starter set has no hr_start_body row';
  end if;
end $mig$;

-- ── §1 THE CREATION, WITH THE BODY ─────────────────────────────────────────
create or replace function public.hr_create_character__as(p_slot integer, p_set text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid   uuid := auth.uid();
  v_slot  int;
  v_set   text;
  v_kit   public.hr_start_kit%rowtype;
  v_purse bigint;
  v_hero  boolean := false;
  v_acct  boolean := false;
  v_gold  bigint := 0;
  v_n     int;
  v_shot  text;
  v_body  text;
begin
  -- CLOSED MODE (2026-10-22-closed-mode-ungated-rpcs.sql, Security R3): no hr_rpc_gate here, so the access check is our own.
  perform public.hr_access_check();
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;

  -- Validate the slot and the set BEFORE spending any budget: a malformed request never costs the honest player's allowance.
  v_slot := coalesce(p_slot, 0);
  if v_slot < 0 or v_slot > 5 then
    return jsonb_build_object('ok', false, 'error', 'bad_slot');
  end if;
  v_set := coalesce(p_set, (select l.set_id from public.hr_start_kit_lines l where l.kit = 'practice' and l.default_set limit 1));
  if v_set is null or not exists (select 1 from public.hr_start_kit_lines l where l.kit = 'practice' and l.set_id = v_set) then
    return jsonb_build_object('ok', false, 'error', 'bad_set');
  end if;

  -- TWO BUCKETS: ensure_character 60/min on every call (one indexed lookup), create_character 6/hour only on a path that inserts.
  if not public.hr_rate_ok(v_uid, 'ensure_character', 60, interval '1 minute') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'ensure_character') - 60) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'ensure_character', 'rate_limited',
        jsonb_build_object('limit', 60, 'per', '1 minute'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'ensure_character') - 60));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  -- FAST PATH: the hero is already there. No lock, no creation budget, no kit.
  if exists (select 1 from public.player_state where user_id = v_uid and slot = v_slot) then
    return jsonb_build_object('ok', true, 'slot', v_slot, 'created', false);
  end if;

  -- THE HERO-SLOT ENTITLEMENT GATE (2026-09-08-hero-slot-buy.sql; four starter slots since 1036): after the fast path, so a hero is
  -- never locked out of its own account, and before the lock and the creation budget, so a refusal costs neither.
  if v_slot > 0 and not (public.hr_hero_slots_of(v_uid) @> to_jsonb(v_slot)) then
    perform public.hr_record_rejection(v_uid, v_slot, 'create_character', 'slot_not_owned',
      jsonb_build_object('slot', v_slot, 'owned', public.hr_hero_slots_of(v_uid)), 1);
    return jsonb_build_object('ok', false, 'error', 'slot_not_owned', 'slot', v_slot);
  end if;

  -- SERIALISE (D1): transaction-scoped, per (user, slot), released by commit or rollback on every path.
  perform pg_advisory_xact_lock(hashtextextended('hr_create_character:' || v_uid::text || ':' || v_slot::text, 0));
  if exists (select 1 from public.player_state where user_id = v_uid and slot = v_slot) then
    return jsonb_build_object('ok', true, 'slot', v_slot, 'created', false, 'raced', true);
  end if;

  if not public.hr_rate_ok(v_uid, 'create_character', 6, interval '1 hour') then
    if public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'create_character') - 6) > 0 then
      perform public.hr_record_rejection(v_uid, v_slot, 'create_character', 'rate_limited',
        jsonb_build_object('limit', 6, 'per', '1 hour'),
        public.hr_rate_sample_weight(public.hr_rate_over(v_uid, 'create_character') - 6));
    end if;
    return jsonb_build_object('ok', false, 'error', 'rate_limited');
  end if;

  select * into v_kit from public.hr_start_kit;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_start_kit');
  end if;

  -- THE HERO ROW. hp is a Level-1 hero's derived max (nothing worn yet); accrued_to is now(), never a client value.
  begin
    insert into public.player_state
      (user_id, slot, hp, bank_cap, active_kind, active_id, active_since, accrued_to)
      values (v_uid, v_slot, least(v_kit.hp, public.hr_max_hp(1, 0)), v_kit.bank_cap, 'idle', null, null, now());
  exception when unique_violation then
    return jsonb_build_object('ok', true, 'slot', v_slot, 'created', false, 'raced', true);
  end;

  perform public.hr_wallet_ensure(v_uid);
  if coalesce(v_kit.gems, 0) > 0 then
    perform public.hr_wallet_credit(v_uid, v_slot, v_kit.gems, 'start_kit', null);
  end if;

  -- Skills: a row per catalogue skill, with the kit's starting XP.
  insert into public.player_skills (user_id, slot, skill_id, xp)
    select v_uid, v_slot, k.skill_id, coalesce(s.xp, 0)
      from public.hr_skills k
      left join public.hr_start_skill_xp s on s.skill_id = k.skill_id;

  -- THE PRACTICE SET, to every hero: the picked set's worn rows in their slots, every other practice row in the bag. CONSERVATION:
  -- a worn item is never also placed in the bag (hr_apply's equip pair conserves the count across the two tables).
  insert into public.player_equipment (user_id, slot, equip_slot, item_id)
    select v_uid, v_slot, l.equip_slot, l.item_id
      from public.hr_start_kit_lines l
     where l.kit = 'practice' and l.set_id = v_set and l.worn;
  insert into public.player_inventory (user_id, slot, item_id, qty)
    select v_uid, v_slot, l.item_id, l.qty
      from public.hr_start_kit_lines l
     where l.kit = 'practice' and not (l.set_id = v_set and l.worn);

  -- THE HERO KIT, once a slot: paid exactly when this insert writes its row.
  insert into public.account_kits (user_id, grant_key, slot, set_id)
    values (v_uid, 'hero:' || v_slot, v_slot, v_set)
  on conflict (user_id, grant_key) do nothing;
  get diagnostics v_n = row_count;
  v_hero := v_n = 1;
  if v_hero then
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select v_uid, v_slot, l.item_id, l.qty from public.hr_start_kit_lines l
       where l.kit = 'hero' and (l.sets is null or v_set = any(l.sets));   -- only what the picked weapon spends (1037 `sets`, QA pass 13)
    -- THE BODY (1097-start-body.sql, the designer's NK-1): the picked set's body piece (hr_start_body), WORN, with the hero kit, so once a
    -- slot (it sells). A new hero starts at its full health wearing it (hr_vitals_of: a heavy piece raises max HP).
    select b.item_id into v_body from public.hr_start_body b where b.set_id = v_set;
    if v_body is not null then
      insert into public.player_equipment (user_id, slot, equip_slot, item_id)
        select v_uid, v_slot, b.equip_slot, b.item_id from public.hr_start_body b where b.set_id = v_set;
      update public.player_state set hp = (public.hr_vitals_of(v_uid, v_slot)->>'max_hp')::int where user_id = v_uid and slot = v_slot;
    end if;
  end if;

  -- THE ACCOUNT KIT, once an account, with whichever hero is made first: its gold to the account purse under the purse's row lock,
  -- its items to that hero's bag. Paid exactly when this insert writes its row.
  insert into public.account_kits (user_id, grant_key, slot, set_id)
    values (v_uid, 'account', v_slot, v_set)
  on conflict (user_id, grant_key) do nothing;
  get diagnostics v_n = row_count;
  v_acct := v_n = 1;
  if v_acct then
    insert into public.player_inventory (user_id, slot, item_id, qty)
      select v_uid, v_slot, l.item_id, l.qty from public.hr_start_kit_lines l where l.kit = 'account';
    v_gold := coalesce(v_kit.gold, 0);
    if v_gold <> 0 then v_purse := public.hr_purse_move(v_uid, v_gold, 0); end if;
  end if;

  -- THE SHOT, LOADED (lane/recruits-ammo-talents, 2026-11-23; the first-hour walk: a bow recruit fought its whole first party hunt with
  -- "none loaded (no attacks)", its 50 Bronze Arrows in the bag): a set whose worn weapon shoots loads the kit shot the catalogue names
  -- (hr_start_kit_lines.loads, generated from hunt-roles.js shootsItem), as an Equip of that weapon does (src/shell/bag-model.js equipOps:
  -- a bow never goes on empty). A TRANSFER, never a mint: ONE unit leaves the bag for the ammo slot (the count hr_apply's equip
  -- conserves), and only when the bag holds one, so a hero remade in a paid slot (no hero kit) loads nothing.
  select l.loads into v_shot from public.hr_start_kit_lines l
   where l.kit = 'practice' and l.set_id = v_set and l.worn and l.loads is not null;
  if v_shot is not null then
    delete from public.player_inventory where user_id = v_uid and slot = v_slot and item_id = v_shot and qty = 1;
    get diagnostics v_n = row_count;
    if v_n = 0 then
      update public.player_inventory set qty = qty - 1 where user_id = v_uid and slot = v_slot and item_id = v_shot and qty > 1;
      get diagnostics v_n = row_count;
    end if;
    if v_n = 1 then
      insert into public.player_equipment (user_id, slot, equip_slot, item_id) values (v_uid, v_slot, 'ammo', v_shot);
    else
      v_shot := null;
    end if;
  end if;

  -- ONE ledger row (journal rule 6): which kits this creation paid, and the gold that entered the economy with it.
  select count(*) into v_n from public.player_inventory where user_id = v_uid and slot = v_slot;
  insert into public.player_ledger (user_id, slot, kind, intent, gold, purse, meta)
    values (v_uid, v_slot, 'admin', 'create_character', v_gold, case when v_gold <> 0 then v_purse end,
            jsonb_build_object('slot', v_slot, 'set', v_set, 'account_kit', v_acct, 'hero_kit', v_hero,
                               'kit_gold', v_gold, 'kit_items', v_n, 'plots', v_kit.farm_plots, 'loaded', v_shot, 'body', v_body,
                               'catalogue', (select digest from public.hr_catalogue_meta)));

  return jsonb_build_object('ok', true, 'slot', v_slot, 'created', true);
end $function$;

revoke all on function public.hr_create_character__as(integer, text) from public, anon, authenticated;

-- ── §2 SELF-CHECK (CLAUDE.md §4): properties asserted by EXECUTING ─────────
-- Every probe is its own account and rolled back. Nothing here reads or counts a real player's row.
do $check$
declare
  c_new  uuid := gen_random_uuid();   -- a brand-new account
  c_old  uuid := gen_random_uuid();   -- an account shaped like a live one: slot 1 already paid
  v      jsonb;
  v_role text;
  v_set  text;
  v_slot int := 0;
  v_worn jsonb;
begin
  begin
    insert into auth.users (id) values (c_new), (c_old) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_new), (c_old) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note)
      values (c_new, 'start-body §2 probe'), (c_old, 'start-body §2 probe') on conflict (user_id) do nothing;

    -- (a) EVERY SET'S FIRST HERO IN A SLOT wears the set's practice items and its hr_start_body piece, none of it in the bag, at its full
    --     health with the piece on, and the ledger names it. Four sets on the new account's four starter slots, two on the live-shaped one's.
    for v_set in select set_id from public.hr_start_body order by set_id loop
      perform set_config('request.jwt.claim.sub', (case when v_slot < 4 then c_new else c_old end)::text, true);
      v := public.hr_create_character__as(case when v_slot < 4 then v_slot else v_slot - 2 end, v_set);
      if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(a): the % hero answered %', v_set, v; end if;
      select jsonb_object_agg(e.equip_slot, e.item_id) into v_worn from public.player_equipment e
       where e.user_id = (case when v_slot < 4 then c_new else c_old end) and e.slot = (case when v_slot < 4 then v_slot else v_slot - 2 end)
         and e.equip_slot <> 'ammo';
      if v_worn is distinct from ((select jsonb_object_agg(equip_slot, item_id) from public.hr_start_kit_lines where set_id = v_set and worn)
                                  || (select jsonb_build_object(b.equip_slot, b.item_id) from public.hr_start_body b where b.set_id = v_set)) then
        raise exception 'VERIFY(a): the % hero wears %', v_set, v_worn; end if;
      if exists (select 1 from public.player_inventory i join public.hr_start_body b on b.item_id = i.item_id and b.set_id = v_set
                  where i.user_id = (case when v_slot < 4 then c_new else c_old end) and i.slot = (case when v_slot < 4 then v_slot else v_slot - 2 end)) then
        raise exception 'VERIFY(a): the % hero holds its body piece in the bag as well', v_set; end if;
      if (select ps.hp from public.player_state ps where ps.user_id = (case when v_slot < 4 then c_new else c_old end) and ps.slot = (case when v_slot < 4 then v_slot else v_slot - 2 end))
         is distinct from (public.hr_vitals_of((case when v_slot < 4 then c_new else c_old end), (case when v_slot < 4 then v_slot else v_slot - 2 end))->>'max_hp')::int then
        raise exception 'VERIFY(a): the % hero does not start at its full health', v_set; end if;
      if (select meta->>'body' from public.player_ledger where user_id = (case when v_slot < 4 then c_new else c_old end)
            and slot = (case when v_slot < 4 then v_slot else v_slot - 2 end) and intent = 'create_character')
         is distinct from (select item_id from public.hr_start_body where set_id = v_set) then
        raise exception 'VERIFY(a): the % hero''s creation does not journal its body', v_set; end if;
      -- (a2) THE KIT CARRIES ONLY WHAT ITS WEAPON SPENDS (QA pass 13): the hero kit's lines this set is paid (a line with no `sets`, or one
      --      naming it), bag and ammo slot together, and no other hero line (no arrows for a club, no whetstone for a wand)
      if (select jsonb_object_agg(k.item_id, coalesce((select i.qty from public.player_inventory i where i.user_id = (case when v_slot < 4 then c_new else c_old end)
                and i.slot = (case when v_slot < 4 then v_slot else v_slot - 2 end) and i.item_id = k.item_id), 0)
              + (select count(*) from public.player_equipment e where e.user_id = (case when v_slot < 4 then c_new else c_old end)
                and e.slot = (case when v_slot < 4 then v_slot else v_slot - 2 end) and e.equip_slot = 'ammo' and e.item_id = k.item_id))
            from public.hr_start_kit_lines k where k.kit = 'hero')
         is distinct from (select jsonb_object_agg(k.item_id, case when k.sets is null or v_set = any(k.sets) then k.qty else 0 end)
            from public.hr_start_kit_lines k where k.kit = 'hero') then
        raise exception 'VERIFY(a2): the % hero''s hero kit is not the lines its set is paid', v_set; end if;
      v_slot := v_slot + 1;
    end loop;
    if v_slot <> 6 then raise exception 'VERIFY(a): % sets were made, the catalogue has 6', v_slot; end if;

    -- (b) A HERO REMADE IN A PAID SLOT wears its practice set and no body, and its creation journals none.
    perform set_config('request.jwt.claim.sub', c_old::text, true);
    insert into public.account_kits (user_id, grant_key, slot) values (c_old, 'hero:1', 1) on conflict do nothing;
    v := public.hr_create_character__as(1, 'club');
    if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(b): the remade hero answered %', v; end if;
    if exists (select 1 from public.player_equipment where user_id = c_old and slot = 1 and equip_slot = 'body')
       or (select meta->>'body' from public.player_ledger where user_id = c_old and slot = 1 and intent = 'create_character') is not null then
      raise exception 'VERIFY(b): a hero remade in a paid slot wears a body or journals one'; end if;

    raise exception using errcode = 'HR947', message = 'start-body §2 complete - rolling back';
  exception when sqlstate 'HR947' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);

  -- (c) ZERO LEAK; the creation body and the body rows stay out of every client's reach.
  if exists (select 1 from public.player_state where user_id in (c_new, c_old))
     or exists (select 1 from public.account_kits where user_id in (c_new, c_old))
     or exists (select 1 from public.player_ledger where user_id in (c_new, c_old))
     or exists (select 1 from auth.users where id in (c_new, c_old)) then
    raise exception 'VERIFY(c): §2 LEAKED a probe row';
  end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_start_body', 'select,insert,update,delete')
       or has_function_privilege(v_role, 'public.hr_create_character__as(integer,text)', 'execute') then
      raise exception 'VERIFY(c): % can read the body rows or reach the creation body', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'start-body: every set''s first hero in a slot wears its body piece at full health, journalled; a remade hero none; zero leak.';
end $check$;
