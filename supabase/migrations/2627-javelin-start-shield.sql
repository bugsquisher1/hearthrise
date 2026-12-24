-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/2627-javelin-start-shield.sql — A HERO WHO STARTS WITH THE JAVELIN WEARS THE PRACTICE SHIELD TOO
--
-- STATUS: supabase/migration-notes/2627-javelin-start-shield.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): it runs after every file on its base, so after 2625-javelin-kit-lines, whose
--   practice line for the Practice Shield names the javelin set in `sets`.
-- WHY: every new hero owns one of each practice item. The Javelin and Shield is one weapon type, and its shield is the tank's practice
--   shield, so the picked set wears its own lines and the ones it shares. Nothing else of hr_create_character__as moves: it is restated whole from the
--   chain's body (1097, 1360, 1946), those two lines changed.
-- REVERSIBILITY: restate the body with those two lines as 1097 wrote them. No player row is read or written.
-- Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §4 self-check.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS ───────────────────────────────────────────────────────
do $mig$
declare v_md5 text;
begin
  if to_regprocedure('public.hr_create_character__as(integer,text)') is null then
    raise exception 'PRECONDITION: hr_create_character__as is absent'; end if;
  if not exists (select 1 from public.hr_start_kit_lines where kit = 'practice' and item_id = 'practice_shield' and worn and 'javelin' = any(sets)) then
    raise exception 'PRECONDITION: the Practice Shield''s line does not name the javelin set (2625-javelin-kit-lines)'; end if;
  -- (the whole body is written below: it is the chain's before this file or EXACTLY this file's own after it; any other text is a later file's, and stays)
  v_md5 := (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = to_regprocedure('public.hr_create_character__as(integer,text)'));
  if v_md5 not in ('d59d6cf9a844b275822db5c20548cce7', '90ad52a9017f3e316eb47c18233c812a') then
    raise exception 'PIN: hr_create_character__as is neither the chain''s image nor this file''s own: md5 % - another file moved it; re-derive this restatement', v_md5; end if;
end $mig$;

-- ── §1 THE CREATION, A SHARED PIECE WORN (the whole body; the two lines marked by JAVELIN-START are this file's) ──
CREATE OR REPLACE FUNCTION public.hr_create_character__as(p_slot integer, p_set text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      (user_id, slot, hp, bank_cap, active_kind, active_id, active_since, accrued_to, talent_auto)
      values (v_uid, v_slot, least(v_kit.hp, public.hr_max_hp(1, 0)), v_kit.bank_cap, 'idle', null, null, now(),
              -- ONE ROUTE (1360-talents-one-route.sql): an account's first hero has not chosen how its Talent points are spent: the client asks
              case when exists (select 1 from public.player_state o where o.user_id = v_uid) then true end);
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
     where l.kit = 'practice' and l.worn and (l.set_id = v_set or v_set = any(coalesce(l.sets, '{}'::text[])));  -- JAVELIN-START (2627): a set also wears a piece another set's line shares with it
  insert into public.player_inventory (user_id, slot, item_id, qty)
    select v_uid, v_slot, l.item_id, l.qty
      from public.hr_start_kit_lines l
     where l.kit = 'practice' and not (l.worn and (l.set_id = v_set or v_set = any(coalesce(l.sets, '{}'::text[]))));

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

-- ── §4 SELF-CHECK (CLAUDE.md §4): properties asserted by EXECUTING, on three probe accounts, rolled back ─────────
do $check$
declare
  c_a   uuid := gen_random_uuid();
  c_b   uuid := gen_random_uuid();
  c_c   uuid := gen_random_uuid();
  v     jsonb;
  v_uid uuid;
  v_set text;
  v_n   int := 0;
  v_at  int;
  v_got jsonb;
  v_bad text;
begin
  begin
    insert into auth.users (id) values (c_a), (c_b), (c_c) on conflict (id) do nothing;
    insert into public.profiles (id) values (c_a), (c_b), (c_c) on conflict do nothing;
    insert into public.hr_access_allowlist (user_id, note) values (c_a, 'javelin-start §4 probe'), (c_b, 'javelin-start §4 probe'), (c_c, 'javelin-start §4 probe') on conflict (user_id) do nothing;
    for v_set in select distinct set_id from public.hr_start_kit_lines where kit = 'practice' order by 1 loop
      v_uid := case when v_n < 4 then c_a when v_n < 8 then c_b else c_c end; v_at := v_n % 4;
      perform set_config('request.jwt.claim.sub', v_uid::text, true);
      v := public.hr_create_character__as(v_at, v_set);
      if coalesce(v->>'created', '') <> 'true' then raise exception 'VERIFY(a): the % hero answered %', v_set, v; end if;
      -- (a) it wears its set's lines, its own and the shared ones, and its body piece
      select jsonb_object_agg(e.equip_slot, e.item_id) into v_got from public.player_equipment e where e.user_id = v_uid and e.slot = v_at and e.equip_slot <> 'ammo';
      if v_got is distinct from ((select jsonb_object_agg(l.equip_slot, l.item_id) from public.hr_start_kit_lines l
                                   where l.kit = 'practice' and l.worn and v_set = any(array[l.set_id] || coalesce(l.sets, '{}'::text[])))
                                 || (select jsonb_build_object(b.equip_slot, b.item_id) from public.hr_start_body b where b.set_id = v_set)) then
        raise exception 'VERIFY(a): the % hero wears %', v_set, v_got; end if;
      if v_set = 'javelin' and (v_got->>'weapon' is distinct from 'practice_javelin' or v_got->>'shield' is distinct from 'practice_shield') then
        raise exception 'VERIFY(a): the javelin hero wears %', v_got; end if;
      -- (b) CONSERVATION: one of each practice item, worn or in the bag, never both and never neither
      select string_agg(l.item_id, ', ') into v_bad from public.hr_start_kit_lines l
       where l.kit = 'practice'
         and coalesce((select sum(i.qty) from public.player_inventory i where i.user_id = v_uid and i.slot = v_at and i.item_id = l.item_id), 0)
             + (select count(*) from public.player_equipment e where e.user_id = v_uid and e.slot = v_at and e.item_id = l.item_id) <> l.qty;
      if v_bad is not null then raise exception 'VERIFY(b): the % hero holds another count than one of: %', v_set, v_bad; end if;
      -- (c) a javelin spends no shot: none loaded, and in the bag only the free ammo every hero holds for its practice bow and crossbow (1999)
      if v_set = 'javelin' and (exists (select 1 from public.player_inventory i join public.hr_start_kit_lines l on l.item_id = i.item_id and l.kit = 'hero'
            where i.user_id = v_uid and i.slot = v_at and l.sets is not null and not v_set = any(l.sets))
          or exists (select 1 from public.player_equipment e where e.user_id = v_uid and e.slot = v_at and e.equip_slot = 'ammo')) then
        raise exception 'VERIFY(c): the javelin hero was paid a shot it cannot use'; end if;
      v_n := v_n + 1;
    end loop;
    if v_n <> (select count(*) from public.hr_start_body) then raise exception 'VERIFY(a): % sets were made', v_n; end if;
    raise exception using errcode = 'HR967', message = 'javelin-start §4 complete - rolling back';
  exception when sqlstate 'HR967' then
    null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from auth.users where id in (c_a, c_b, c_c)) or exists (select 1 from public.player_state where user_id in (c_a, c_b, c_c)) then
    raise exception 'VERIFY(d): §4 LEAKED a probe row'; end if;
  if has_function_privilege('anon', 'public.hr_create_character__as(integer,text)', 'execute')
     or has_function_privilege('authenticated', 'public.hr_create_character__as(integer,text)', 'execute') then
    raise exception 'VERIFY(d): a client can reach the creation body'; end if;
  perform public.hr_assert_grant_hygiene(true);
  raise notice 'javelin-start: every set wears its own practice lines and the ones it shares; one of each practice item a hero; zero leak.';
end $check$;
