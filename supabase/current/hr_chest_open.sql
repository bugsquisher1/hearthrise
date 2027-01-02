-- supabase/current/hr_chest_open.sql: hr_chest_open AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_chest_open

CREATE OR REPLACE FUNCTION public.hr_chest_open(p_slot integer, p_chest text, p_key text, p_count integer, p_stokes integer, p_idem uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  c_verb constant text := 'chest_open';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ver bigint; v_s public.hunt_sessions%rowtype; v_settle jsonb;
  v_k public.hr_chest_keys%rowtype; v_lk public.hr_chest_luck%rowtype; v_l public.chest_luck%rowtype; v_f public.hr_chest_key_families%rowtype;
  v_fams text[]; v_own text; v_week int; v_keys jsonb; v_cin jsonb; v_cin_have bigint; v_held bigint;
  v_stacks int; v_cap int; v_new int; v_st int; v_cin_need bigint; v_cost bigint; v_spent bigint := 0; v_paid bigint := 0;
  v_dry int; v_n bigint; v_chance int; v_roll jsonb; v_weapon text; v_opens jsonb := '[]'::jsonb; v_haul jsonb := '{}'::jsonb;
  v_take jsonb; v_a jsonb; v_out jsonb; i int; v_it record; v_ring bigint; v_rest bigint; v_need jsonb;
  v_oroll int; v_cum int; v_orow record; v_outfit text; v_bundle text; v_finds jsonb := '[]'::jsonb; v_find jsonb;
  v_armor text; v_aslot text; v_aweight text; v_weights text[]; v_aown text; v_kinds int;  -- CATACOMBS (2027-05-08-catacombs.sql)
  v_room jsonb; v_over int; v_lost int;  -- CHEST-ROOM (2343-chests-to-storage.sql)
  v_sig_on boolean; v_sroll int; v_scum int; v_srow record; v_sig text; v_spiece uuid; v_at_ms bigint;  -- CHEST-SIGNATURES (1163-chest-signatures.sql)
begin
  -- TOWER-CHEST (2027-04-27-tower-chest.sql); CATACOMBS (2027-05-08-catacombs.sql)
  -- CHEST-SIGNATURES (1163-chest-signatures.sql): RESTATED WHOLE (2027-05-08-catacombs.sql's image). While the switch signatures is on and the key's lock
  -- finds a Signature (hr_signature_chest_drops), each key draws one more roll on its own stream (hr_chest_signature_roll), its lock's rows
  -- stacked in id order, each its chance_ppm of the million (at most one a key; no warmth, stoke, luck or pity: src/core/chest-signatures.js).
  -- A find is a trait_pieces Signature found at the chest, journalled once (kind trait, intent signature_piece), named in the key's answer
  -- (signature, piece) and on its chest_opens row (signature, signature_roll). Every other line is the image's.
  -- CHEST-SHORT-CINDERS (1668-chest-short-cinders.sql): RESTATED WHOLE (1163-chest-signatures.sql's image). One boost for the whole press: Cinders that do not cover it for every key are
  -- refused short_cinders { need, have, stokes } before a key is used, a roll is made or a row is written, where the boost was lowered key by key
  -- without a word. A press with no boost needs no Cinders and is never refused for them. Every other line is the image's.
  if v_uid is null then return jsonb_build_object('ok', false, 'error', 'not_signed_in'); end if;
  if p_slot is null or p_slot < 0 or p_slot > 5 then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_slot')); end if;
  if p_idem is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_idem')); end if;
  if not exists (select 1 from public.hr_chests c where c.chest_id = p_chest) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_chest')); end if;
  select * into v_k from public.hr_chest_keys where key_id = p_key;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_key')); end if;
  -- CATACOMBS: the key's family (its caps and its switch); a key of no family is no key
  select * into v_f from public.hr_chest_key_families f where f.key_family = v_k.key_family;
  if not found then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_key')); end if;
  select * into v_lk from public.hr_chest_luck where id;
  if p_count is null or p_count < 1 or p_count > v_lk.per_call then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_count', 'max', v_lk.per_call)); end if;
  if p_stokes is not null and p_stokes <> 0 and not exists (select 1 from public.hr_chest_stokes s where s.stokes = p_stokes) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bad_stokes')); end if;
  -- The key names the whole press: a replay answers its own receipt, another press under it is intent_mismatch.
  v_verb := c_verb || ':' || p_chest || ':' || p_key || ':' || p_count || ':' || coalesce(p_stokes::text, 'd');
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  if not public.hr_rpc_gate('hunt') then return jsonb_build_object('ok', false, 'error', 'rate_limited'); end if;
  -- CATACOMBS: THE KEY'S FAMILY'S SWITCH (the Tower's keys burning_tower, the Catacombs' unmarked_catacombs)
  if not public.hr_feature_on(v_f.switch_id, v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'feature_off')); end if;
  v_s := public.hr_hunt_lock(v_uid, p_slot);
  -- THE KEY AGAIN, UNDER THE LOCK: a second press on one key waited here and answers the first's receipt.
  v_r := public.hr_intent_replay(v_uid, p_slot, p_idem, v_verb);
  if v_r is not null then return public.hr_note_rejection(c_verb, p_slot, v_r); end if;
  select version into v_ver from public.player_state where user_id = v_uid and slot = p_slot;
  if v_ver is null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_character')); end if;
  -- THE CHEST STANDS IN TOWN: a hero out on a hunt (a climb, a descent, a training session, any hunt session) opens nothing until it is back.
  -- IN-TOWN (2730-training-in-town.sql): a hero at the Training Yard or a house dummy is in town (hr_hunt_away)
  if public.hr_hunt_away(v_s.hunt_id) then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'in_hunt')); end if;
  v_settle := public.hr_settle_first_of(v_uid, p_slot);
  if v_settle is not null then return public.hr_note_rejection(c_verb, p_slot, v_settle); end if;
  -- THE KEY'S GEAR, ALL BUILT: a weapon key's seven weapons, an armor key's six pieces (two slots x three weights). A key whose gear is not all
  -- built is never opened (it stays held); nobody is paid a roll the table can't honour.
  if v_k.gear = 'armor' then
    v_fams := '{}'::text[];
    v_kinds := (select count(*) from public.hr_chest_armor a where a.key_id = v_k.key_id)::int;
    if v_kinds <> 6 then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'chest_not_ready', 'key', v_k.key_id)); end if;
  else
    v_fams := array(select f.family from public.hr_chest_weapons w join public.hr_chest_families f on f.family = w.family
                     where w.key_id = v_k.key_id order by f.ord);
    if cardinality(v_fams) <> (select count(*) from public.hr_chest_families) then
      return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'chest_not_ready', 'key', v_k.key_id)); end if;
    v_kinds := cardinality(v_fams);
  end if;
  -- THE ACCOUNT'S DEPOT KEY, after the hero's (Storage is read and may be taken from): hr_bank_move's and hr_materials_take's order.
  perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));
  insert into public.chest_luck (user_id, slot) values (v_uid, p_slot) on conflict (user_id, slot) do nothing;
  select * into v_l from public.chest_luck where user_id = v_uid and slot = p_slot for update;
  -- CATACOMBS: THE FAMILY'S WARMTH, its own row, locked with the luck row
  insert into public.chest_warmth (user_id, slot, key_family) values (v_uid, p_slot, v_k.key_family) on conflict (user_id, slot, key_family) do nothing;
  select w.dry into v_dry from public.chest_warmth w where w.user_id = v_uid and w.slot = p_slot and w.key_family = v_k.key_family for update;
  -- THE WEEK, from the append-only chest_opens: the keys of this key's FAMILY this hero used since Monday 00:00 UTC (Tyler 2026-11-16: six
  -- chests opened a family a hero a week).
  v_week := (select count(*) from public.chest_opens o where o.user_id = v_uid and o.slot = p_slot and o.key_family = v_k.key_family
                                                        and o.at >= public.hr_chest_week_start(now()))::int;
  if v_week + p_count > coalesce(v_f.opens_per_week, 0) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'week_limit', 'family', v_k.key_family,
                                                                       'used', v_week, 'limit', coalesce(v_f.opens_per_week, 0))); end if;
  -- THE KEYS: the Key Ring, then the bag, then Storage.
  v_keys := public.hr_chest_held(v_uid, p_slot, v_k.item_id);
  v_held := (v_keys->>'bag')::bigint + (v_keys->>'storage')::bigint + (v_keys->>'ring')::bigint;
  v_ring := least((v_keys->>'ring')::bigint, p_count);
  v_rest := p_count - v_ring;
  if v_held < p_count then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'no_key', 'have', v_held, 'need', p_count)); end if;
  -- CHEST-ROOM (2343-chests-to-storage.sql; the owner, 2026-12-24): what the bag has no space for goes to the account's Storage, so the
  -- press is refused only when the bag and Storage together lack the room (hr_room_split sends the kinds Storage holds there first, so only a kind
  -- neither holds needs a space).
  -- THE ROOM, BEFORE ANY ROLL: the worst case of the press must fit (every haul item the bag doesn't hold, a piece of every kind the key could
  -- roll, an outfit bundle it could find and the bag lacks, less the key's stack the press empties), so no refusal ever follows a roll and says
  -- what a key found.
  select count(*)::int into v_stacks from public.player_inventory where user_id = v_uid and slot = p_slot;
  select bank_cap into v_cap from public.player_state where user_id = v_uid and slot = p_slot;
  v_new := (select count(*) from (values ('tower_cinders'), (v_k.salts_item), (v_k.food_item)) h(item)
             where not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = h.item)
               and not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = h.item))::int
           + least(p_count, v_kinds)
           + least(p_count, (select count(*) from public.hr_chest_outfits o where o.key_id = v_k.key_id
                              and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = o.item_id)
                              and not exists (select 1 from public.account_bank b where b.user_id = v_uid and b.item_id = o.item_id))::int);
  v_lost := case when (v_keys->>'bag')::bigint between 1 and v_rest then 1 else 0 end;   -- the key's stack, emptied by the press
  v_over := v_new - greatest(0, coalesce(v_cap, 0) - (v_stacks - v_lost));
  if v_over > 0 and public.hr_storage_room_used(v_uid) + v_over > public.hr_storage_room_cap(v_uid) then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'stacks', v_stacks, 'cap', v_cap, 'need', v_new)); end if;
  -- and the day's item limit (hr_apply's), for the most these keys could hold
  v_a := public.hr_day_budget_check(v_uid, p_slot, 0, 0, p_count * (v_k.cinders + v_k.salts_qty + v_k.food_qty + 2)::bigint, 0);
  if v_a is not null then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'daily_budget', 'detail', v_a)); end if;
  select f.family into v_own from public.player_equipment e join public.hr_chest_weapon_families f on f.item_id = e.item_id
   where e.user_id = v_uid and e.slot = p_slot and e.equip_slot = 'weapon';
  v_cin := public.hr_chest_held(v_uid, p_slot, 'tower_cinders');
  v_cin_have := (v_cin->>'bag')::bigint + (v_cin->>'storage')::bigint;
  -- THE BOOST, asked or the key's saved default, and what one key pays for it. Each chest gives its key's Cinders before the next key is paid
  -- for, so n keys need n costs less the n - 1 payouts that come back in time (a cost is over a payout: the first key alone never needs more).
  v_st := least(coalesce(p_stokes, (v_l.stokes ->> v_k.key_id)::int, 0), coalesce((select max(s.stokes) from public.hr_chest_stokes s), 0));
  v_cost := case when v_st <= 0 then 0 else (select s.keys from public.hr_chest_stokes s where s.stokes = v_st)::bigint * v_k.cinders end;
  if v_cost is null then v_st := 0; v_cost := 0; end if;   -- a saved default whose row left the catalogue is no boost
  v_cin_need := greatest(v_cost, p_count * v_cost - (p_count - 1) * v_k.cinders);
  if v_cost > 0 and v_cin_have < v_cin_need then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'short_cinders', 'need', v_cin_need, 'have', v_cin_have,
                                                                       'stokes', v_st)); end if;
  -- CHEST-SIGNATURES: whether this key's lock finds a Signature now (the switch, then its rows), and the press's one instant
  v_sig_on := public.hr_flag_on('signatures') and exists (select 1 from public.hr_signature_chest_drops d where d.key_id = v_k.key_id);
  v_at_ms := floor(extract(epoch from now()) * 1000)::bigint;
  -- THE PRESS, all or nothing: a refused hr_apply rolls back every take, roll and row below (HR001).
  begin
    for i in 1 .. p_count loop
      -- the boost is the press's own, covered for every key above (v_st, v_cost)
      v_spent := v_spent + v_cost;
      v_n := v_l.opens + i;
      v_chance := public.hr_chest_chance_ppm(v_k.weapon_pm, v_dry, v_st);
      v_weapon := null; v_armor := null; v_aslot := null; v_aweight := null;
      if v_k.gear = 'armor' then
        -- CATACOMBS: AN ARMOR KEY. Its slot on its own stream under the key's lean (a Bone Key 700 permille helmets, a Waterlogged Key 300), then the
        -- chance and the weight on the weapon's own two streams (hr_chest_roll): the hero's worn weight in that slot own_pm of the time, else even
        -- over the other two; nothing worn there, even thirds.
        v_aslot := case when (((public.hr_seed(v_uid, p_slot, 'chest:' || v_n || ':slot') % 1000000) + 1000000) % 1000000) < v_k.helmet_pm::bigint * 1000
                        then 'helmet' else 'boots' end;
        select i2.armour_weight into v_aown from public.player_equipment e join public.hr_items i2 on i2.item_id = e.item_id
         where e.user_id = v_uid and e.slot = p_slot and e.equip_slot = v_aslot;
        v_weights := array(select a.weight from public.hr_chest_armor a where a.key_id = v_k.key_id and a.slot = v_aslot
                            order by array_position(array['heavy', 'medium', 'light'], a.weight));
        v_roll := public.hr_chest_roll(v_uid, p_slot, v_n, v_chance, v_aown, v_weights);
        if (v_roll->>'weapon')::boolean then
          v_aweight := v_roll->>'family';
          select a.item_id into v_armor from public.hr_chest_armor a where a.key_id = v_k.key_id and a.slot = v_aslot and a.weight = v_aweight;
          v_haul := jsonb_set(v_haul, array[v_armor], to_jsonb(coalesce((v_haul->>v_armor)::bigint, 0) + 1));
        else
          v_aslot := null;
        end if;
      else
        v_roll := public.hr_chest_roll(v_uid, p_slot, v_n, v_chance, v_own, v_fams);
        if (v_roll->>'weapon')::boolean then
          select w.item_id into v_weapon from public.hr_chest_weapons w where w.key_id = v_k.key_id and w.family = v_roll->>'family';
          v_haul := jsonb_set(v_haul, array[v_weapon], to_jsonb(coalesce((v_haul->>v_weapon)::bigint, 0) + 1));
        end if;
      end if;
      -- THE SUPER-RARE OUTFIT: one more roll on the key's own outfit stream; the key's outfit rows stacked in outfit order, each pm x 1000
      -- of the million (at most one a key). A find pays its bundle, never a piece's odds.
      v_outfit := null; v_bundle := null; v_cum := 0;
      v_oroll := public.hr_chest_outfit_roll(v_uid, p_slot, v_n);
      for v_orow in select o.outfit_id, o.item_id, o.pm from public.hr_chest_outfits o where o.key_id = v_k.key_id order by o.outfit_id collate "C" loop
        v_cum := v_cum + v_orow.pm * 1000;
        if v_oroll < v_cum then v_outfit := v_orow.outfit_id; v_bundle := v_orow.item_id; exit; end if;
      end loop;
      if v_bundle is not null then
        v_haul := jsonb_set(v_haul, array[v_bundle], to_jsonb(coalesce((v_haul->>v_bundle)::bigint, 0) + 1));
        v_finds := v_finds || jsonb_build_array(jsonb_build_object('n', v_n, 'bundle', v_bundle));
      end if;
      -- CHEST-SIGNATURES: THE KEY'S SIGNATURE, one more roll on the key's own stream; its lock's rows stacked in id order, each chance_ppm of the
      -- million (at most one a key). A find is landed and journalled here, inside the press: a refused press lands nothing.
      v_sig := null; v_spiece := null; v_sroll := null; v_scum := 0;
      if v_sig_on then
        v_sroll := public.hr_chest_signature_roll(v_uid, p_slot, v_n);
        for v_srow in select d.signature_id, d.slot, d.base, d.item_level, d.chance_ppm from public.hr_signature_chest_drops d
                       where d.key_id = v_k.key_id order by d.signature_id collate "C" loop
          v_scum := v_scum + v_srow.chance_ppm;
          if v_sroll < v_scum then
            v_sig := v_srow.signature_id;
            -- THE PIECE, found where the chest stands (step 0, depth 1), its kill the key: the press's key and the key's index, so one key
            -- lands one piece at most (trait_pieces_kill_once)
            insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id,
                                             session_id, kill_unit, at_ms)
              values (v_uid, p_slot, v_srow.base, v_srow.slot, v_srow.item_level, 'signature', '[]'::jsonb, v_srow.signature_id, p_chest, 0, 1, p_idem,
                      null, v_n::int, v_at_ms)
              returning id into v_spiece;
            -- THE JOURNAL: one row a piece (a value object): no gold, no stack quantity
            insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
              values (v_uid, p_slot, 'trait', 'signature_piece', v_srow.base,
                      jsonb_build_object('reason', 'signature_piece', 'piece', v_spiece, 'rarity', 'signature', 'signature', v_srow.signature_id,
                                         'chest', p_chest, 'key', v_k.key_id, 'n', v_n, 'roll', v_sroll, 'chance_ppm', v_srow.chance_ppm,
                                         'at_ms', v_at_ms, 'intent', p_idem));
            exit;
          end if;
        end loop;
      end if;
      insert into public.chest_opens (user_id, slot, n, chest_id, key_id, key_family, stokes, cinders_spent, dry, chance_ppm, roll, family, weapon,
                                      outfit_roll, outfit, intent_id, armor, armor_slot, armor_weight, signature, signature_roll)
        values (v_uid, p_slot, v_n, p_chest, v_k.key_id, v_k.key_family, v_st, v_cost, v_dry, v_chance, (v_roll->>'roll')::int,
                case when v_weapon is null then null else v_roll->>'family' end, v_weapon, v_oroll, v_outfit, p_idem, v_armor, v_aslot, v_aweight, v_sig, v_sroll);
      v_opens := v_opens || jsonb_build_array(jsonb_build_object('n', v_n, 'stokes', v_st, 'chance_ppm', v_chance, 'weapon', v_weapon,
                                                                 'family', case when v_weapon is null then null else v_roll->>'family' end,
                                                                 'armor', v_armor, 'slot', v_aslot, 'weight', v_aweight,
                                                                 'outfit', v_outfit, 'bundle', v_bundle, 'signature', v_sig, 'piece', v_spiece));
      v_dry := case when v_weapon is null and v_armor is null then v_dry + 1 else 0 end;
      v_paid := v_paid + v_k.cinders;
    end loop;
    -- THE TAKE: the keys (the Key Ring first, then the bag, then Storage), and the Cinders the stokes spent over what the press paid out (the
    -- bag first, then Storage). One ledger row an item.
    if v_ring > 0 then
      delete from public.player_key_ring where user_id = v_uid and slot = p_slot and item_id = v_k.item_id and qty <= v_ring;
      update public.player_key_ring set qty = qty - v_ring, updated_at = now() where user_id = v_uid and slot = p_slot and item_id = v_k.item_id;
    end if;
    v_need := case when v_rest > 0 then jsonb_build_object(v_k.item_id, v_rest) else '{}'::jsonb end
              || case when v_spent > v_paid then jsonb_build_object('tower_cinders', v_spent - v_paid) else '{}'::jsonb end;
    v_take := case when v_need = '{}'::jsonb then jsonb_build_object('ok', true, 'from', '{}'::jsonb)
                   else public.hr_materials_take(v_uid, p_slot, v_need, true) end;
    if coalesce(v_take->>'ok', 'false') <> 'true' then
      raise exception using errcode = 'HR001', message = (v_take || jsonb_build_object('ok', false))::text; end if;
    for v_it in select t.key as item, (coalesce((v_take #>> array['from', 'bag', t.key])::bigint, 0)) as bag,
                       (coalesce((v_take #>> array['from', 'storage', t.key])::bigint, 0)) as sto,
                       case when t.key = v_k.item_id then v_ring else 0 end as ring
                  from jsonb_each(v_need || case when v_ring > 0 then jsonb_build_object(v_k.item_id, 1) else '{}'::jsonb end) t loop
      insert into public.player_ledger (user_id, slot, kind, intent, item_id, qty, gold, meta)
        values (v_uid, p_slot, 'hunt', v_verb, v_it.item, -(v_it.bag + v_it.sto + v_it.ring), 0,
                jsonb_build_object('reason', c_verb, 'took', jsonb_build_object('bag', v_it.bag, 'storage', v_it.sto, 'ring', v_it.ring)));
    end loop;
    -- THE HAUL: what every key always holds, the pieces, and the Cinders the press paid over what its stokes spent.
    v_haul := v_haul || jsonb_build_object(v_k.salts_item, v_k.salts_qty::bigint * p_count)
                     || jsonb_build_object(v_k.food_item, coalesce((v_haul->>v_k.food_item)::bigint, 0) + v_k.food_qty::bigint * p_count);
    if v_paid > v_spent then v_haul := v_haul || jsonb_build_object('tower_cinders', v_paid - v_spent); end if;
    -- CHEST-ROOM: the split, Storage's part written and journalled here (inside the day's budget), the bag's part through hr_apply
    v_room := public.hr_room_split(v_uid, p_slot, v_haul, 0);
    if v_room is null then
      raise exception using errcode = 'HR001', message = jsonb_build_object('ok', false, 'error', 'bag_and_storage_full', 'cap', v_cap)::text; end if;
    v_a := public.hr_storage_land(v_uid, p_slot, v_room->'storage', 'hunt', v_verb, jsonb_build_object('reason', c_verb, 'chest', p_chest, 'key', v_k.key_id));
    if v_a is not null then raise exception using errcode = 'HR001', message = v_a::text; end if;
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'items', v_room->'bag',
             'journal', jsonb_build_object('kind', 'hunt', 'intent', v_verb,
                                           'meta', jsonb_build_object('reason', c_verb, 'chest', p_chest, 'key', v_k.key_id, 'family', v_k.key_family,
                                                                      'count', p_count, 'opens', v_opens, 'cinders_paid', v_paid, 'cinders_spent', v_spent,
                                                                      'took', coalesce(v_take->'from', '{}'::jsonb) || jsonb_build_object('ring', v_ring)))));
    if coalesce(v_a->>'ok', 'false') <> 'true' then
      raise exception using errcode = 'HR001', message = (v_a || jsonb_build_object('ok', false))::text; end if;
    update public.chest_luck set opens = opens + p_count, updated_at = now() where user_id = v_uid and slot = p_slot;
    update public.chest_warmth set dry = v_dry, updated_at = now() where user_id = v_uid and slot = p_slot and key_family = v_k.key_family;
    -- THE CALL-OUT (the board's "super-rare drop moments"): each outfit found is told to every chat tab on the System channel, from the
    -- finder (hr_chat_name_authority stamps the hero's own name), with the key's number; never for a quiet hero; never counted by the
    -- rare-drop daily cap. Inside the press's transaction: a press that rolls back posts nothing.
    if jsonb_array_length(v_finds) > 0
       and not coalesce((select ps.presence_quiet from public.player_state ps where ps.user_id = v_uid and ps.slot = p_slot), false) then
      for v_find in select value from jsonb_array_elements(v_finds) loop
        insert into public.chat_messages (id, channel, from_id, from_name, from_slot, body)
          values (gen_random_uuid(), 'system', v_uid, 'Adventurer', p_slot,
                  'found the [[item:' || (v_find->>'bundle') || ']] in the Hearth Chest (' || v_k.name || ')');
      end loop;
    end if;
    v_out := jsonb_build_object('ok', true, 'version', v_a->'version', 'chest', p_chest, 'key', v_k.key_id, 'count', p_count, 'opens', v_opens,
                                'haul', v_haul || jsonb_build_object('tower_cinders', v_paid), 'cinders_spent', v_spent, 'dry', v_dry,
                                'opens_total', v_l.opens + p_count)
             || case when v_room->'storage' <> '{}'::jsonb then jsonb_build_object('stored', v_room->'storage') else '{}'::jsonb end;
    -- the receipt a replay answers is this one, not hr_apply's bare one
    update public.player_intents set result = v_out where user_id = v_uid and intent_id = p_idem;
  exception when sqlstate 'HR001' then
    return public.hr_note_rejection(c_verb, p_slot, sqlerrm::jsonb);
  end;
  return v_out || jsonb_build_object('chest_section', public.hr_chest_section(v_uid, p_slot));
end $function$;
