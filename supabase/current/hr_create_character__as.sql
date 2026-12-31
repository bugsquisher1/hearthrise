-- supabase/current/hr_create_character__as.sql: hr_create_character__as AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_create_character__as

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
      select v_uid, v_slot, l.item_id, l.qty from public.hr_start_kit_lines l where l.kit = 'account' and not public.hr_is_seed(l.item_id);
    -- SEED-HOME (3691-seeds-to-storage.sql): the account's first seeds start in Storage, where every hero plants from
    insert into public.account_bank as b (user_id, item_id, qty, updated_at)
      select v_uid, l.item_id, l.qty, now() from public.hr_start_kit_lines l where l.kit = 'account' and public.hr_is_seed(l.item_id)
      on conflict (user_id, item_id) do update set qty = b.qty + excluded.qty, updated_at = now();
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
