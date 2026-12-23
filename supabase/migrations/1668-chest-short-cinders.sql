-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1668-chest-short-cinders.sql — A HEARTH CHEST PRESS IS REFUSED WHEN ITS CINDERS DON'T COVER ITS BOOST
--   (iron-fs-server, 2026-12-22; the owner, on the Hearth Chest: "show net Cinder cost, and warn when a boost provides no benefit". A press
--   that lowered the boost on its own made every cost and chance on the screen a guess.)
--
-- STATUS: supabase/migration-notes/1668-chest-short-cinders.sql.json (STAGED until the Coordinator applies it).
-- ORDER: after 1163-chest-signatures.sql, whose hr_chest_open and hr_chest_section it is cut from (pinned). Applied as ONE transaction by the
--   apply tool; never begin/commit here. Ends with its §3 self-check.
-- ON THE PRE-EA SECURITY LIST (docs/design/redesign/13-security-list.md, S-219): a drop chance bought
--   with items.
--
-- THE RULE. One press is one boost, on every key of it. Before: each key took the most the Cinders left covered, silently, so a press of five at
--   the top boost could open its last keys on none. Now: Cinders that do not cover the boost for every key refuse the press before anything is
--   used. The need for n keys of one kind is n x the boost's cost less (n - 1) x the key's own Cinders, since each chest pays out before the
--   next key: exactly the Cinders the old press needed to boost all n. No boost never needs any.
--
-- THE CONTRACT
--   hr_chest_open gains one refusal: short_cinders { need, have, stokes }. have counts the bag and Storage, as the take does. It comes after no_key,
--     week_limit and bag_full, so those read first as they did. The boost is the one asked, or the key's saved default when none is (p_stokes null).
--   the chest section gains refusesShortCinders: true.
--   Unchanged: the key's idempotency (a refusal spends no key, so the same press goes through once the Cinders are there), the caps, the take, the
--     rolls and their streams, the ledger rows, the receipt.
--
-- CONCURRENCY. Read where the Cinders always were: under the hero's lock, then the account's depot key, both held to the end of the press.
-- EXPLOIT SURFACE. Smaller. A press can no longer be aimed: opening five keys with Cinders for two bought two boosted rolls and three plain ones, and
--   the client could not tell which. Nothing a client sends is new. The refusal says only what the player's own bag and Storage hold.
-- COST. No new statement: the boost is worked out once a press, not once a key.
-- EDGE-ORDER: none, no edge code. CLIENT: a client from before this file shows the new code's own line (src/data/refusal-words.js).
-- ROLLBACK: restore both bodies from the replay to 1662. No row changes shape.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PINS ──────────────────────────────────────────────────────────────────
-- Each body is the text this file was cut from, or this file's own (a second apply). Anything else is a newer file's.
do $mig$
declare r record; v_md5 text;
begin
  for r in select * from (values
      ('hr_chest_open(integer,text,text,integer,integer,uuid)', '5af122b35f9b2e575836b990e8cfef84', '0c613f06b63c2ca6b7286ab09b8d4b64'),
      ('hr_chest_section(uuid,integer)', 'd37b0b8c93f0cda94116cd05c68dd295', 'e3c5791b08c5c8dd816517f990e10b86')
    ) x(sig, was, is_now) loop
    select md5(replace(p.prosrc, chr(13), '')) into v_md5 from pg_proc p where p.oid = to_regprocedure('public.' || r.sig);
    if v_md5 is null then raise exception 'PRECONDITION: % is absent; apply 1163-chest-signatures.sql first', r.sig; end if;
    if v_md5 not in (r.was, r.is_now) then raise exception 'PIN: % moved since 1668 was cut from it (%); re-derive it', r.sig, v_md5; end if;
  end loop;
  -- the need below reads a chest's payout as Cinders the next key may spend, so a boost must cost more than one chest pays
  if exists (select 1 from public.hr_chest_stokes s where s.keys <= 1) then raise exception 'PRECONDITION: a boost costs no more than a chest pays'; end if;
end $mig$;

-- ── §1 THE PRESS ─────────────────────────────────────────────────────────────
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
  if v_s.id is not null then return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'in_hunt')); end if;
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
  -- THE BAG, BEFORE ANY ROLL: the worst case of the press must fit (every haul item the bag doesn't hold, a piece of every kind the key could
  -- roll, an outfit bundle it could find and the bag lacks, less the key's stack the press empties), so no refusal ever follows a roll and says
  -- what a key found.
  select count(*)::int into v_stacks from public.player_inventory where user_id = v_uid and slot = p_slot;
  select bank_cap into v_cap from public.player_state where user_id = v_uid and slot = p_slot;
  v_new := (select count(*) from (values ('tower_cinders'), (v_k.salts_item), (v_k.food_item)) h(item)
             where not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = h.item))::int
           + least(p_count, v_kinds)
           + least(p_count, (select count(*) from public.hr_chest_outfits o where o.key_id = v_k.key_id
                              and not exists (select 1 from public.player_inventory i where i.user_id = v_uid and i.slot = p_slot and i.item_id = o.item_id))::int)
           - case when (v_keys->>'bag')::bigint between 1 and v_rest then 1 else 0 end;
  if v_new > 0 and v_stacks + v_new > v_cap then
    return public.hr_note_rejection(c_verb, p_slot, jsonb_build_object('ok', false, 'error', 'bag_full', 'stacks', v_stacks, 'cap', v_cap, 'need', v_new)); end if;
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
    v_a := public.hr_apply(v_uid, p_slot, v_ver, p_idem, jsonb_build_object(
             'items', v_haul,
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
                                'opens_total', v_l.opens + p_count);
    -- the receipt a replay answers is this one, not hr_apply's bare one
    update public.player_intents set result = v_out where user_id = v_uid and intent_id = p_idem;
  exception when sqlstate 'HR001' then
    return public.hr_note_rejection(c_verb, p_slot, sqlerrm::jsonb);
  end;
  return v_out || jsonb_build_object('chest_section', public.hr_chest_section(v_uid, p_slot));
end $function$;
revoke execute on function public.hr_chest_open(integer, text, text, integer, integer, uuid) from public, anon, service_role;
grant  execute on function public.hr_chest_open(integer, text, text, integer, integer, uuid) to authenticated;

-- ── §2 THE SECTION SAYS SO (one edit) ────────────────────────────────────────
do $mig$
declare v_def text; v_old text; v_new text;
begin
  if (select md5(replace(p.prosrc, chr(13), '')) from pg_proc p where p.oid = 'public.hr_chest_section(uuid,integer)'::regprocedure) = 'e3c5791b08c5c8dd816517f990e10b86' then return; end if;
  v_def := pg_get_functiondef('public.hr_chest_section(uuid,integer)'::regprocedure);
  v_old := $a$    'cinders', v_cin, 'keys', v_keys);
$a$;
  v_new := $a$    -- CHEST-SHORT-CINDERS (1668-chest-short-cinders.sql): this server refuses a press whose Cinders don't cover its boost, instead of lowering it
    'refusesShortCinders', true,
    'cinders', v_cin, 'keys', v_keys);
$a$;
  if (length(v_def) - length(replace(v_def, v_old, ''))) <> length(v_old) then raise exception '1668: hr_chest_section''s anchor is not there once'; end if;
  execute replace(v_def, v_old, v_new);
end $mig$;

-- ── §3 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ──────────
-- (a) the verb is the signed-in player's, the section owner-only; the section says it refuses
-- (b) one Cinder short of three boosted keys: refused, and not a key, Cinder, roll, ledger row or intent moved
-- (c) the same press key with exactly the need: three keys, every one on the boost, the net Cinders taken; a replay opens nothing more
-- (d) no Cinders and no boost opens; the saved default is held to the same rule
do $chk$
declare
  c_u constant uuid := '000000c0-0000-4000-a000-0000166800a1';
  k   constant text := '000000c0-0000-4000-b000-00001668';
  v jsonb; v2 jsonb; v_role text; v_key public.hr_chest_keys%rowtype; v_cost bigint; v_need bigint; v_scope text; v_rows bigint;
begin
  -- (a)
  if has_function_privilege('anon', 'public.hr_chest_open(integer,text,text,integer,integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_chest_open(integer,text,text,integer,integer,uuid)', 'execute') then
    raise exception 'chest-short-cinders §3(a): hr_chest_open is not authenticated-only'; end if;
  foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_function_privilege(v_role, 'public.hr_chest_section(uuid,integer)', 'execute') then raise exception 'chest-short-cinders §3(a): % can execute the section', v_role; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  select * into v_key from public.hr_chest_keys where key_id = 'bronze';
  select s.keys * v_key.cinders into v_cost from public.hr_chest_stokes s where s.stokes = 2;
  if v_key.key_id is null or v_cost is null then raise exception 'chest-short-cinders §3(a): the Bronze key or the second boost is missing'; end if;
  v_need := 3 * v_cost - 2 * v_key.cinders;
  select scope into v_scope from public.hr_feature_switches where switch_id = 'burning_tower';
  begin
    perform set_config('request.jwt.claim.sub', c_u::text, true);
    insert into auth.users (id) values (c_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (c_u, 'Probe Cinder') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (c_u, 'chest-short-cinders §3 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'chest-short-cinders §3: hr_create_character refused: %', v; end if;
    update public.player_state set bank_cap = 500 where user_id = c_u and slot = 0;
    update public.hr_feature_switches set scope = 'everyone' where switch_id = 'burning_tower';
    if public.hr_chest_section(c_u, 0)->'refusesShortCinders' is distinct from 'true'::jsonb then raise exception 'chest-short-cinders §3(a): the section does not say it refuses'; end if;
    -- (b)
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, v_key.item_id, 3), (c_u, 0, 'tower_cinders', v_need - 1);
    v_rows := (select count(*) from public.player_ledger where user_id = c_u);
    v := public.hr_chest_open(0, 'great_hearth', 'bronze', 3, 2, (k || '0001')::uuid);
    if v->>'error' is distinct from 'short_cinders' or (v->>'need')::bigint <> v_need or (v->>'have')::bigint <> v_need - 1
       or (select qty from public.player_inventory where user_id = c_u and item_id = v_key.item_id) <> 3
       or (select qty from public.player_inventory where user_id = c_u and item_id = 'tower_cinders') <> v_need - 1
       or exists (select 1 from public.chest_opens where user_id = c_u) or exists (select 1 from public.player_intents where user_id = c_u and intent_id = (k || '0001')::uuid)
       or (select count(*) from public.player_ledger where user_id = c_u) <> v_rows then
      raise exception 'chest-short-cinders §3(b): one Cinder short answered %', v; end if;
    -- (c)
    update public.player_inventory set qty = v_need where user_id = c_u and item_id = 'tower_cinders';
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_chest_open(0, 'great_hearth', 'bronze', 3, 2, (k || '0001')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'cinders_spent')::bigint <> 3 * v_cost
       or (select count(*) from public.chest_opens where user_id = c_u and stokes = 2 and cinders_spent = v_cost) <> 3
       or coalesce((select qty from public.player_inventory where user_id = c_u and item_id = 'tower_cinders'), 0) <> v_need - (3 * v_cost - 3 * v_key.cinders) then
      raise exception 'chest-short-cinders §3(c): exactly the need answered %', v - 'chest_section'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v2 := public.hr_chest_open(0, 'great_hearth', 'bronze', 3, 2, (k || '0001')::uuid);
    if v2->'opens' is distinct from v->'opens' or (select count(*) from public.chest_opens where user_id = c_u) <> 3 then
      raise exception 'chest-short-cinders §3(c): a replay answered %', v2 - 'chest_section'; end if;
    -- (d)
    delete from public.player_inventory where user_id = c_u and item_id = 'tower_cinders';
    insert into public.player_inventory (user_id, slot, item_id, qty) values (c_u, 0, v_key.item_id, 2) on conflict (user_id, slot, item_id) do update set qty = 2;
    update public.chest_luck set stokes = jsonb_build_object('bronze', 1) where user_id = c_u and slot = 0;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_chest_open(0, 'great_hearth', 'bronze', 1, null, (k || '0002')::uuid);
    if v->>'error' is distinct from 'short_cinders' or (v->>'have')::bigint <> 0 then raise exception 'chest-short-cinders §3(d): the saved boost answered %', v - 'chest_section'; end if;
    delete from public.hr_rate_counters where user_id = c_u;
    v := public.hr_chest_open(0, 'great_hearth', 'bronze', 2, 0, (k || '0003')::uuid);
    if coalesce(v->>'ok', '') <> 'true' or (v->>'cinders_spent')::bigint <> 0 then raise exception 'chest-short-cinders §3(d): no boost answered %', v - 'chest_section'; end if;
    raise exception using errcode = 'HR649', message = 'chest-short-cinders §3 complete - rolling back';
  exception when sqlstate 'HR649' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  if exists (select 1 from public.player_state where user_id = c_u) or exists (select 1 from auth.users where id = c_u) or exists (select 1 from public.chest_opens where user_id = c_u)
     or (select scope from public.hr_feature_switches where switch_id = 'burning_tower') is distinct from v_scope then
    raise exception 'chest-short-cinders §3: the probe leaked a row or moved a switch'; end if;
  raise notice 'chest-short-cinders §3 OK: one Cinder short uses nothing, exactly the need boosts every key once, no boost never asks';
end $chk$;
