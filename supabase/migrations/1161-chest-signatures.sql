-- ════════════════════════════════════════════════════════════════════════
-- supabase/migrations/1161-chest-signatures.sql — THE HEARTH CHEST FINDS ITS THREE SIGNATURES: a key of the Bronze lock may find #16
--   Lamplighter's Robe, a key of the Gold lock #19 Lock-Keeper's Chain or #37 Lychgate Leggings, rolled on the server inside the open
--   (lane/cloud-chest-signatures, systems as the designer, 2026-12-05; 20-v030-the-roads.md 1.3, 15-signature-candidates.md, the rule
--   src/core/chest-signatures.js, 13-security-list.md S-78).
--
-- STATUS: supabase/migration-notes/1161-chest-signatures.sql.json (STAGED until the Coordinator applies it).
-- ORDER: the sequence in this file's name (CLAUDE.md rule 12): after 1159-chest-signatures-catalogue.generated.sql (hr_signature_chest_drops,
--   the rows it rolls), 1071-trait-pieces.sql (the table it writes) and 2027-05-08-catacombs.sql (the image of both bodies it restates). It
--   runs after 1156-arm-signatures.sql by its name and is safe on either side of it: nothing rolls until the switch signatures is on.
--   Applied as ONE transaction by the apply tool; never begin/commit here. Ends with its §6 self-check.
--
-- ── THE CONTRACT ─────────────────────────────────────────────────────────────
-- hr_chest_open (RESTATED WHOLE: the image §0 pins, 2027-05-08-catacombs.sql's body; this file's lines CHEST-SIGNATURES): while the switch
--   signatures is on and the key's lock has rows in hr_signature_chest_drops, each key used draws ONE more roll on its own stream
--   (hr_chest_signature_roll: hr_seed(hero, 'chest:<n>:signature'), n the hero's lifetime key index, never the weapon's or the outfit's
--   stream), the lock's rows stacked in id order, each covering its chance_ppm of the million: at most one Signature a key, each at exactly
--   its chance. No warmth, stoke, luck or pity moves it. A find is a trait_pieces row of rarity 'signature' (its catalogue row's slot, base
--   and item Level; hunt_id the chest, step 0, depth 1; instance_id the press's key, kill_unit the key's index, so one key lands one piece at
--   most: trait_pieces_kill_once), journalled by ONE player_ledger row (kind 'trait', intent 'signature_piece', item_id the base, no gold, no
--   stack quantity), named in the key's answer (opens[].signature, opens[].piece) and on its chest_opens row (signature, signature_roll).
--   Every other line is the image's: the gates, the takes, the weapon's and the outfit's rolls, the press's all or nothing.
-- hr_chest_section (RESTATED WHOLE: the same file's image; lines CHEST-SIGNATURES): each key lists the Signatures its lock finds and a key's
--   chance at each ({ signature, slot, base, ppm }, in the order the open stacks them); [] while the switch is off.
-- chest_opens: two nullable columns (signature, signature_roll; a find always carries its roll). hr_chest_signature_roll: NEW, owner-only.
--
-- ── CONCURRENCY / IDEMPOTENCY ────────────────────────────────────────────────
-- The roll and the piece run inside the press, under the hero's hunt lock, the depot key and the chest_luck row's `for update`, so the key's
-- index n is the hero's alone; a refused press (HR001) rolls the piece and its ledger row back with every take. A replayed press key answers
-- its stored receipt before any of it (hr_intent_replay, twice: before and under the lock); another press under that key is intent_mismatch.
-- The piece's unique kill key (the press key, the hero, the key index) is the second fence. A second apply finds both bodies at their own
-- image (the marker) and restates the same text: byte-identical (tests/schema-drift.mjs).
--
-- ── EXPLOIT SURFACE DELTA (ON THE PRE-EA SECURITY LIST: 13-security-list.md S-78) ──
-- A Signature is tradeable value (the market's top). No client verb, argument, grant or readable table is added: the client still names a
-- chest, a key, a count, the stokes and a press key, each checked as before. Which Signature, its base, its item Level and the dice come from
-- the server's catalogue and the server's secret seed; nothing the client sends reaches them. The lock that rolls is the key row's own id, so
-- a Catacomb key or a forged key rolls none; the Platinum lock has no row, so #40 Hearth Mason's Cloak never drops. The key index is the
-- server's chest_luck count, so a hero cannot pick its dice: it can only spend a key it holds, under the family's weekly cap.
--
-- ── COST (100x: 2,000 accounts x 4 heroes, six Tower keys a hero a week) ──────
-- One hr_flag_on and one catalogue probe a press, one seed a key while the switch is on. A find is two rows (~300 B the piece, ~400 B the
-- ledger row): at most 48,000 keys a week, about half finding one on the Gold lock, ~25,000 pieces a week (~17 MB a week) at the worst case of
-- every key Gold; nothing on a key whose lock has no row. Never a tick and never a settle: hunting pays nothing more.
--
-- EDGE: none (the edge never reads the chest; src/data/signatures.js moved only its data rows). CLIENT: the chest window reads
--   opens[].signature and keys[].signatures with this release; an older client ignores both and the piece still shows in its Pieces.
-- REVERSIBLE: restate both bodies from 2027-05-08-catacombs.sql's image (the §0 pins); the two columns and the helper may stay.
-- ════════════════════════════════════════════════════════════════════════

-- ── §0 PRECONDITIONS AND THE PINS: each body the image this file was written over, or this file's own (a second apply) ──
do $mig$
declare r record; v_src text;
begin
  if to_regclass('public.hr_signature_chest_drops') is null then
    raise exception 'PRECONDITION: 1159-chest-signatures-catalogue.generated.sql first (hr_signature_chest_drops)'; end if;
  if to_regclass('public.trait_pieces') is null or to_regclass('public.chest_opens') is null or to_regclass('public.hr_chest_key_families') is null
     or not exists (select 1 from public.hr_flags where key = 'signatures') then
    raise exception 'PRECONDITION: 1071-trait-pieces.sql and 2027-05-08-catacombs.sql first (trait_pieces, chest_opens, the key families, the signatures switch)'; end if;
  for r in select * from (values
    ('public.hr_chest_open(integer,text,text,integer,integer,uuid)', '138ff2d3a77e572908e2576400e162bf'),
    ('public.hr_chest_section(uuid,integer)', '9d06565b4d604283c94d15332549483a')) p(sig, pre) loop
    v_src := (select replace(prosrc, chr(13), '') from pg_proc where oid = to_regprocedure(r.sig));
    if v_src is null then raise exception 'PIN: % is missing', r.sig; end if;
    if md5(v_src) is distinct from r.pre and position('CHEST-SIGNATURES (1161-chest-signatures.sql)' in v_src) = 0 then
      raise exception 'PIN: % is neither the image this file was written over (%) nor its own: md5 % - another file moved it; re-derive', r.sig, r.pre, md5(v_src); end if;
  end loop;
end $mig$;

-- ── §1 THE KEY'S RECORD: chest_opens names the Signature a key found and the roll that found it (append-only, as every column) ──
alter table public.chest_opens add column if not exists signature text check (signature ~ '^[a-z0-9_]{1,64}$');
alter table public.chest_opens add column if not exists signature_roll int check (signature_roll between 0 and 999999);
do $mig$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.chest_opens'::regclass and conname = 'chest_opens_signature') then
    alter table public.chest_opens add constraint chest_opens_signature check (signature is null or signature_roll is not null);
  end if;
end $mig$;
comment on column public.chest_opens.signature is '1161-chest-signatures.sql: the Signature this key found (hr_signature_chest_drops, its trait_pieces row the one whose instance_id is intent_id and kill_unit is n), or null.';
comment on column public.chest_opens.signature_roll is '1161-chest-signatures.sql: the key''s Signature roll (hr_chest_signature_roll, 0..999999), null when the switch signatures was off or its lock finds none.';
comment on table public.trait_pieces is '1071-trait-pieces.sql: one Trait or Signature piece a row, owned by an account (12-targets 8, 13-market 2.3). Written by the settle''s land (hr_trait_pieces_land) and, for the Hearth Chest''s Signatures, by hr_chest_open (1161-chest-signatures.sql), always unworn; no column takes a client value.';

-- ── §2 THE ROLL (owner-only): the key's own Signature stream ──────────────────
-- The key's Signature roll on its OWN stream (never the weapon's, the slot's or the outfit's), 0..999999. The open walks the lock's
-- hr_signature_chest_drops rows in id order, each covering chance_ppm of the million. Pure in its inputs and the secret.
create or replace function public.hr_chest_signature_roll(p_user uuid, p_slot int, p_n bigint)
returns int language plpgsql stable set search_path = public, pg_catalog as $fn$
begin
  -- CHEST-SIGNATURES (1161-chest-signatures.sql)
  return (((public.hr_seed(p_user, p_slot, 'chest:' || p_n || ':signature') % 1000000) + 1000000) % 1000000)::int;
end $fn$;

-- ── §3 THE SECTION, RESTATED WHOLE (2027-05-08-catacombs.sql's image; this file's lines: CHEST-SIGNATURES) ──
create or replace function public.hr_chest_section(p_user uuid, p_slot int)
returns jsonb language plpgsql stable set search_path = public, pg_catalog as $fn$
declare
  v_l public.chest_luck%rowtype; v_lk public.hr_chest_luck%rowtype; v_own text; v_cin jsonb; v_wk timestamptz; v_keys jsonb := '[]'::jsonb;
  v_k record; v_def int; v_fams int; v_kf jsonb; v_on text[]; v_tdry int;
  v_sig boolean;  -- CHEST-SIGNATURES (1161-chest-signatures.sql)
begin
  -- TOWER-CHEST (2027-04-27-tower-chest.sql); CATACOMBS (2027-05-08-catacombs.sql): both families, each behind its switch, each its own warmth
  -- CHEST-SIGNATURES (1161-chest-signatures.sql): RESTATED WHOLE (2027-05-08-catacombs.sql's image). Each key lists the Signatures its lock finds and a
  -- key's chance at each (hr_signature_chest_drops, parts per million); [] while the switch signatures is off.
  v_sig := public.hr_flag_on('signatures');
  select * into v_l from public.chest_luck where user_id = p_user and slot = p_slot;
  select * into v_lk from public.hr_chest_luck where id;
  select f.family into v_own from public.player_equipment e join public.hr_chest_weapon_families f on f.item_id = e.item_id
   where e.user_id = p_user and e.slot = p_slot and e.equip_slot = 'weapon';
  v_cin := public.hr_chest_held(p_user, p_slot, 'tower_cinders');
  v_wk := public.hr_chest_week_start(now());
  v_on := array(select f.key_family from public.hr_chest_key_families f where public.hr_feature_on(f.switch_id, p_user) order by f.key_family);
  v_tdry := public.hr_chest_warmth_of(p_user, p_slot, 'tower');
  select coalesce(jsonb_agg(jsonb_build_object('family', f.key_family, 'name', f.name, 'max', f.opens_per_week,
           'held_max', public.hr_chest_family_cap(p_user, f.key_family), 'per_hero', f.held_max,
           'opened', (select count(*) from public.chest_opens o where o.user_id = p_user and o.slot = p_slot and o.key_family = f.key_family
                                                                   and o.at >= v_wk)::int,
           'held', public.hr_chest_family_held(p_user, p_slot, f.key_family),
           'dry', public.hr_chest_warmth_of(p_user, p_slot, f.key_family),
           'warmth_pm', 1000 + least(public.hr_chest_warmth_of(p_user, p_slot, f.key_family)::bigint * v_lk.warmth_step_pm, v_lk.warmth_cap_pm - 1000))
           order by f.key_family), '[]'::jsonb)
    into v_kf from public.hr_chest_key_families f where f.key_family = any (v_on);
  select count(*) into v_fams from public.hr_chest_families;
  for v_k in select * from public.hr_chest_keys k where k.key_family = any (v_on) order by k.key_family, k.ground, k.from_landing loop
    v_def := coalesce((v_l.stokes ->> v_k.key_id)::int, 0);
    v_keys := v_keys || jsonb_build_array(jsonb_build_object(
      'key', v_k.key_id, 'family', v_k.key_family, 'item', v_k.item_id, 'name', v_k.name, 'from', v_k.from_landing, 'skill_plus', v_k.skill_plus,
      'gear', v_k.gear, 'ground', v_k.ground, 'helmet_pm', v_k.helmet_pm,
      'held', public.hr_chest_held(p_user, p_slot, v_k.item_id), 'base_pm', v_k.weapon_pm,
      'chance_ppm', public.hr_chest_chance_ppm(v_k.weapon_pm, public.hr_chest_warmth_of(p_user, p_slot, v_k.key_family), v_def), 'stokes_default', v_def,
      'stokes', coalesce((select jsonb_agg(jsonb_build_object('n', s.stokes, 'pm', s.pm, 'cost', s.keys * v_k.cinders) order by s.stokes)
                            from public.hr_chest_stokes s), '[]'::jsonb),
      'inside', jsonb_build_object('tower_cinders', v_k.cinders) || jsonb_build_object(v_k.salts_item, v_k.salts_qty)
                || jsonb_build_object(v_k.food_item, v_k.food_qty),
      -- READY: a weapon key holds a weapon of every family, an armor key a piece of every slot and weight (two slots x three weights)
      'ready', case when v_k.gear = 'armor' then (select count(*) from public.hr_chest_armor a where a.key_id = v_k.key_id) = 6
                    else (select count(*) from public.hr_chest_weapons w where w.key_id = v_k.key_id) = v_fams end,
      'armor', case when v_k.gear = 'armor' then coalesce((select jsonb_agg(jsonb_build_object('slot', a.slot, 'weight', a.weight, 'item', a.item_id)
                                                                  order by a.slot collate "C", array_position(array['heavy', 'medium', 'light'], a.weight))
                                                             from public.hr_chest_armor a where a.key_id = v_k.key_id), '[]'::jsonb) end,
      -- the super-rare outfits this key can find and their chance (permille), in the order the open stacks them
      'outfits', coalesce((select jsonb_agg(jsonb_build_object('outfit', o.outfit_id, 'item', o.item_id, 'pm', o.pm) order by o.outfit_id collate "C")
                             from public.hr_chest_outfits o where o.key_id = v_k.key_id), '[]'::jsonb),
      -- CHEST-SIGNATURES: the Signatures this key's lock finds and a key's chance at each, in the order the open stacks them
      'signatures', case when v_sig then coalesce((select jsonb_agg(jsonb_build_object('signature', d.signature_id, 'slot', d.slot, 'base', d.base,
                                                          'ppm', d.chance_ppm) order by d.signature_id collate "C")
                                                    from public.hr_signature_chest_drops d where d.key_id = v_k.key_id), '[]'::jsonb)
                         else '[]'::jsonb end));
  end loop;
  return jsonb_build_object('on', public.hr_feature_on('burning_tower', p_user), 'dry', v_tdry, 'opens', coalesce(v_l.opens, 0),
    'warmth_pm', 1000 + least(v_tdry::bigint * v_lk.warmth_step_pm, v_lk.warmth_cap_pm - 1000),
    'per_call', v_lk.per_call, 'own_pm', v_lk.own_pm, 'own_family', v_own, 'week_ends', v_wk + interval '7 days', 'families', v_kf,
    'cinders', v_cin, 'keys', v_keys);
end $fn$;

-- ── §4 THE OPEN, RESTATED WHOLE (2027-05-08-catacombs.sql's image; this file's lines: CHEST-SIGNATURES) ──
create or replace function public.hr_chest_open(p_slot int, p_chest text, p_key text, p_count int, p_stokes int, p_idem uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_catalog as $fn$
declare
  c_verb constant text := 'chest_open';
  v_uid uuid := auth.uid(); v_r jsonb; v_verb text; v_ver bigint; v_s public.hunt_sessions%rowtype; v_settle jsonb;
  v_k public.hr_chest_keys%rowtype; v_lk public.hr_chest_luck%rowtype; v_l public.chest_luck%rowtype; v_f public.hr_chest_key_families%rowtype;
  v_fams text[]; v_own text; v_week int; v_keys jsonb; v_cin jsonb; v_cin_have bigint; v_held bigint;
  v_stacks int; v_cap int; v_new int; v_want int; v_st int; v_cost bigint; v_spent bigint := 0; v_paid bigint := 0;
  v_dry int; v_n bigint; v_chance int; v_roll jsonb; v_weapon text; v_opens jsonb := '[]'::jsonb; v_haul jsonb := '{}'::jsonb;
  v_take jsonb; v_a jsonb; v_out jsonb; i int; v_it record; v_ring bigint; v_rest bigint; v_need jsonb;
  v_oroll int; v_cum int; v_orow record; v_outfit text; v_bundle text; v_finds jsonb := '[]'::jsonb; v_find jsonb;
  v_armor text; v_aslot text; v_aweight text; v_weights text[]; v_aown text; v_kinds int;  -- CATACOMBS (2027-05-08-catacombs.sql)
  v_sig_on boolean; v_sroll int; v_scum int; v_srow record; v_sig text; v_spiece uuid; v_at_ms bigint;  -- CHEST-SIGNATURES (1161-chest-signatures.sql)
begin
  -- TOWER-CHEST (2027-04-27-tower-chest.sql); CATACOMBS (2027-05-08-catacombs.sql)
  -- CHEST-SIGNATURES (1161-chest-signatures.sql): RESTATED WHOLE (2027-05-08-catacombs.sql's image). While the switch signatures is on and the key's lock
  -- finds a Signature (hr_signature_chest_drops), each key draws one more roll on its own stream (hr_chest_signature_roll), its lock's rows
  -- stacked in id order, each its chance_ppm of the million (at most one a key; no warmth, stoke, luck or pity: src/core/chest-signatures.js).
  -- A find is a trait_pieces Signature found at the chest, journalled once (kind trait, intent signature_piece), named in the key's answer
  -- (signature, piece) and on its chest_opens row (signature, signature_roll). Every other line is the image's.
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
  -- CHEST-SIGNATURES: whether this key's lock finds a Signature now (the switch, then its rows), and the press's one instant
  v_sig_on := public.hr_flag_on('signatures') and exists (select 1 from public.hr_signature_chest_drops d where d.key_id = v_k.key_id);
  v_at_ms := floor(extract(epoch from now()) * 1000)::bigint;
  -- THE PRESS, all or nothing: a refused hr_apply rolls back every take, roll and row below (HR001).
  begin
    for i in 1 .. p_count loop
      -- the stokes: asked (or the saved default), then the most the Cinders cover at this key's turn
      v_want := coalesce(p_stokes, (v_l.stokes ->> v_k.key_id)::int, 0);
      v_st := least(v_want, coalesce((select max(s.stokes) from public.hr_chest_stokes s), 0));
      loop
        v_cost := case when v_st = 0 then 0 else (select s.keys from public.hr_chest_stokes s where s.stokes = v_st)::bigint * v_k.cinders end;
        exit when v_st = 0 or v_cost <= v_cin_have + v_paid - v_spent;
        v_st := v_st - 1;
      end loop;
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
end $fn$;

-- ── §5 GRANTS: the roll and the section are the owner's; the open is the client's alone, as before ──
do $mig$
declare v_sig text; v_role text;
begin
  foreach v_sig in array array['public.hr_chest_signature_roll(uuid,integer,bigint)', 'public.hr_chest_section(uuid,integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', v_sig);
    foreach v_role in array array['hr_engine', 'hr_tick'] loop
      if exists (select 1 from pg_roles where rolname = v_role) then execute format('revoke all on function %s from %I', v_sig, v_role); end if;
    end loop;
  end loop;
  revoke execute on function public.hr_chest_open(integer, text, text, integer, integer, uuid) from public;
  revoke execute on function public.hr_chest_open(integer, text, text, integer, integer, uuid) from anon, service_role;
  grant execute on function public.hr_chest_open(integer, text, text, integer, integer, uuid) to authenticated;
end $mig$;

-- ── §6 SELF-CHECK (CLAUDE.md §4), EXECUTED, every probe rolled back ─────────────
-- (a) THE WALLS: the catalogue is the server's alone (no client read or write), the roll and the section are the owner's, the open stays
--     authenticated-only, the catalogue is the three (Bronze #16, Gold #19 and #37) with no row for #40, and both bodies carry their lines.
-- (b) LIT: a Gold key at a key index its stream puts in the first row's band finds #19, one in the second band #37: each a trait_pieces
--     Signature of its row's base, found at the chest (step 0, depth 1, its kill the key's index, its instance the press key), ONE ledger row,
--     named in the key's answer and on its chest_opens row; the section lists the Gold key's two at their chance.
-- (c) REPLAY AND FORGERY: the same press key answers its own receipt and lands nothing more; another press under that key is
--     intent_mismatch; a Gold key the hero does not hold is no_key; none lands a piece.
-- (d) DARK: with the switch off, a Gold key at an index in the first band finds nothing and its chest_opens row carries no roll; the section
--     lists none.
-- (e) THE OTHER LOCKS: a Platinum key at such an index finds nothing (#40 never); the Bronze lock at one finds #16.
-- (f) no probe row leaked, no switch moved.
do $chk$
declare
  v_u constant uuid := '000000c0-0000-4000-a000-000000001142';
  v jsonb; v2 jsonb; s jsonb; v_idem uuid; v_sig text; v_role text; v_n bigint; v_r int; i int;
  v_g1 public.hr_signature_chest_drops%rowtype; v_g2 public.hr_signature_chest_drops%rowtype; v_b public.hr_signature_chest_drops%rowtype;
  v_hit bigint[] := '{}'; v_band2 bigint; v_scope text; v_flag boolean; v_gold text; v_plat text; v_bronze text;
begin
  -- (a)
  if (select count(*) from public.hr_signature_chest_drops) <> 3
     or (select string_agg(d.key_id || ':' || d.signature_id, ',' order by d.key_id, d.signature_id collate "C") from public.hr_signature_chest_drops d)
        is distinct from 'bronze:lamplighters_robe,gold:lock_keepers_chain,gold:lychgate_leggings'
     or exists (select 1 from public.hr_signature_chest_drops d where d.signature_id = 'hearth_masons_cloak' or d.key_id = 'platinum') then
    raise exception 'chest-signatures §6(a): the catalogue is not the Chest''s three'; end if;
  if not (select c.relrowsecurity from pg_class c where c.oid = 'public.hr_signature_chest_drops'::regclass) then
    raise exception 'chest-signatures §6(a): RLS off on hr_signature_chest_drops'; end if;
  foreach v_role in array array['anon', 'authenticated'] loop
    if has_table_privilege(v_role, 'public.hr_signature_chest_drops', 'select,insert,update,delete,truncate')
       or has_table_privilege(v_role, 'public.chest_opens', 'insert,update,delete,truncate')
       or has_table_privilege(v_role, 'public.trait_pieces', 'insert,update,delete,truncate') then
      raise exception 'chest-signatures §6(a): % may read the catalogue or write a chest table', v_role; end if;
  end loop;
  foreach v_sig in array array['public.hr_chest_signature_roll(uuid,integer,bigint)', 'public.hr_chest_section(uuid,integer)'] loop
    foreach v_role in array array['anon', 'authenticated', 'service_role'] loop
      if has_function_privilege(v_role, v_sig::regprocedure, 'execute') then raise exception 'chest-signatures §6(a): % can execute %', v_role, v_sig; end if;
    end loop;
  end loop;
  if has_function_privilege('anon', 'public.hr_chest_open(integer,text,text,integer,integer,uuid)', 'execute')
     or not has_function_privilege('authenticated', 'public.hr_chest_open(integer,text,text,integer,integer,uuid)', 'execute') then
    raise exception 'chest-signatures §6(a): hr_chest_open is not authenticated-only'; end if;
  foreach v_sig in array array['public.hr_chest_open(integer,text,text,integer,integer,uuid)', 'public.hr_chest_section(uuid,integer)'] loop
    if position('CHEST-SIGNATURES (1161-chest-signatures.sql)' in (select prosrc from pg_proc where oid = v_sig::regprocedure)) = 0
       or position('hr_signature_chest_drops' in (select prosrc from pg_proc where oid = v_sig::regprocedure)) = 0 then
      raise exception 'chest-signatures §6(a): % lost its lines', v_sig; end if;
  end loop;
  perform public.hr_assert_grant_hygiene(true);
  select * into v_g1 from public.hr_signature_chest_drops d where d.key_id = 'gold' order by d.signature_id collate "C" limit 1;
  select * into v_g2 from public.hr_signature_chest_drops d where d.key_id = 'gold' order by d.signature_id collate "C" offset 1 limit 1;
  select * into v_b from public.hr_signature_chest_drops d where d.key_id = 'bronze';
  select k.item_id into v_gold from public.hr_chest_keys k where k.key_id = 'gold';
  select k.item_id into v_plat from public.hr_chest_keys k where k.key_id = 'platinum';
  select k.item_id into v_bronze from public.hr_chest_keys k where k.key_id = 'bronze';
  if v_gold is null or v_plat is null or v_bronze is null then raise exception 'chest-signatures §6(a): a Tower key row is missing'; end if;
  select scope into v_scope from public.hr_feature_switches where switch_id = 'burning_tower';
  select enabled into v_flag from public.hr_flags where key = 'signatures';
  begin
    perform set_config('request.jwt.claim.sub', v_u::text, true);
    insert into auth.users (id) values (v_u) on conflict (id) do nothing;
    insert into public.profiles (id, display_name) values (v_u, 'Probe Lantern') on conflict (id) do update set display_name = excluded.display_name;
    insert into public.hr_access_allowlist (user_id, note) values (v_u, 'chest-signatures §6 probe') on conflict (user_id) do nothing;
    v := public.hr_create_character(0);
    if coalesce(v->>'ok', '') <> 'true' then raise exception 'chest-signatures §6: hr_create_character refused: %', v; end if;
    update public.player_state set bank_cap = 500 where user_id = v_u and slot = 0;
    update public.hr_feature_switches set scope = 'everyone' where switch_id = 'burning_tower';
    update public.hr_flags set enabled = true where key = 'signatures';
    -- the key indexes the probe hero's stream puts where each check needs them (any secret: the bands are a quarter of the million each)
    for v_n in 1 .. 5000 loop
      v_r := public.hr_chest_signature_roll(v_u, 0, v_n);
      if v_r < least(v_g1.chance_ppm, v_b.chance_ppm) and cardinality(v_hit) < 4 then v_hit := v_hit || v_n;
      elsif v_r >= v_g1.chance_ppm and v_r < v_g1.chance_ppm + v_g2.chance_ppm and v_band2 is null then v_band2 := v_n; end if;
      exit when cardinality(v_hit) = 4 and v_band2 is not null;
    end loop;
    if cardinality(v_hit) < 4 or v_band2 is null then raise exception 'chest-signatures §6: the stream gave no hit in 5000 keys'; end if;
    -- (b) lit: the first band, then the second
    for i in 1 .. 2 loop
      v_n := case i when 1 then v_hit[1] else v_band2 end;
      delete from public.hr_rate_counters where user_id = v_u;
      insert into public.chest_luck (user_id, slot, opens) values (v_u, 0, v_n - 1) on conflict (user_id, slot) do update set opens = excluded.opens;
      insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_gold, 1) on conflict (user_id, slot, item_id) do update set qty = 1;
      v_idem := gen_random_uuid();
      v := public.hr_chest_open(0, 'great_hearth', 'gold', 1, 0, v_idem);
      v_sig := case i when 1 then v_g1.signature_id else v_g2.signature_id end;
      if coalesce(v->>'ok', '') <> 'true' or v->'opens'->0->>'signature' is distinct from v_sig or (v->'opens'->0->>'n')::bigint <> v_n
         or (select count(*) from public.trait_pieces p where p.user_id = v_u and p.id = (v->'opens'->0->>'piece')::uuid and p.rarity = 'signature'
               and p.signature = v_sig and p.base = (select d.base from public.hr_signature_chest_drops d where d.signature_id = v_sig)
               and p.item_level = (select d.item_level from public.hr_signature_chest_drops d where d.signature_id = v_sig)
               and p.hunt_id = 'great_hearth' and p.step = 0 and p.depth = 1 and p.instance_id = v_idem and p.kill_unit = v_n and p.found_slot = 0) <> 1
         or (select count(*) from public.player_ledger l where l.user_id = v_u and l.kind = 'trait' and l.intent = 'signature_piece'
               and l.meta->>'signature' = v_sig and l.meta->>'piece' = v->'opens'->0->>'piece' and (l.meta->>'n')::bigint = v_n) <> 1
         or (select o.signature from public.chest_opens o where o.user_id = v_u and o.n = v_n) is distinct from v_sig
         or (select o.signature_roll from public.chest_opens o where o.user_id = v_u and o.n = v_n) is distinct from public.hr_chest_signature_roll(v_u, 0, v_n) then
        raise exception 'chest-signatures §6(b): a Gold key in band % answered %', i, v; end if;
    end loop;
    s := (select k from jsonb_array_elements(v->'chest_section'->'keys') k where k->>'key' = 'gold');
    if s->'signatures' is distinct from (select jsonb_agg(jsonb_build_object('signature', d.signature_id, 'slot', d.slot, 'base', d.base, 'ppm', d.chance_ppm)
                                                          order by d.signature_id collate "C") from public.hr_signature_chest_drops d where d.key_id = 'gold') then
      raise exception 'chest-signatures §6(b): the section lists the Gold key''s Signatures as %', s->'signatures'; end if;
    -- (c) the same press key: its receipt, nothing more; another press under it; a key not held
    delete from public.hr_rate_counters where user_id = v_u;
    v2 := public.hr_chest_open(0, 'great_hearth', 'gold', 1, 0, v_idem);
    if v2->'opens' is distinct from v->'opens' then raise exception 'chest-signatures §6(c): a replay answered %', v2; end if;
    delete from public.hr_rate_counters where user_id = v_u;
    v2 := public.hr_chest_open(0, 'great_hearth', 'gold', 2, 0, v_idem);
    if v2->>'error' is distinct from 'intent_mismatch' then raise exception 'chest-signatures §6(c): another press under the key answered %', v2; end if;
    delete from public.player_inventory where user_id = v_u and slot = 0 and item_id = v_gold;
    delete from public.hr_rate_counters where user_id = v_u;
    v2 := public.hr_chest_open(0, 'great_hearth', 'gold', 1, 0, gen_random_uuid());
    if v2->>'error' is distinct from 'no_key' then raise exception 'chest-signatures §6(c): a key not held answered %', v2; end if;
    if (select count(*) from public.trait_pieces where user_id = v_u) <> 2
       or (select count(*) from public.player_ledger where user_id = v_u and intent = 'signature_piece') <> 2 then
      raise exception 'chest-signatures §6(c): a replay or a refusal landed a piece'; end if;
    -- (d) dark
    update public.hr_flags set enabled = false where key = 'signatures';
    delete from public.hr_rate_counters where user_id = v_u;
    update public.chest_luck set opens = v_hit[2] - 1 where user_id = v_u and slot = 0;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_gold, 1) on conflict (user_id, slot, item_id) do update set qty = 1;
    v := public.hr_chest_open(0, 'great_hearth', 'gold', 1, 0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'opens'->0->'signature' <> 'null'::jsonb or v->'opens'->0->'piece' <> 'null'::jsonb
       or (select o.signature_roll from public.chest_opens o where o.user_id = v_u and o.n = v_hit[2]) is not null
       or (select count(*) from public.trait_pieces where user_id = v_u) <> 2
       or exists (select 1 from jsonb_array_elements(v->'chest_section'->'keys') k where k->'signatures' <> '[]'::jsonb) then
      raise exception 'chest-signatures §6(d): a dark Gold key answered %', v; end if;
    -- (e) the Platinum lock, then the Bronze lock, lit
    update public.hr_flags set enabled = true where key = 'signatures';
    delete from public.hr_rate_counters where user_id = v_u;
    update public.chest_luck set opens = v_hit[3] - 1 where user_id = v_u and slot = 0;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_plat, 1) on conflict (user_id, slot, item_id) do update set qty = 1;
    v := public.hr_chest_open(0, 'great_hearth', 'platinum', 1, 0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'opens'->0->'signature' <> 'null'::jsonb
       or (select o.signature_roll from public.chest_opens o where o.user_id = v_u and o.n = v_hit[3]) is not null then
      raise exception 'chest-signatures §6(e): a Platinum key answered %', v; end if;
    delete from public.hr_rate_counters where user_id = v_u;
    update public.chest_luck set opens = v_hit[4] - 1 where user_id = v_u and slot = 0;
    insert into public.player_inventory (user_id, slot, item_id, qty) values (v_u, 0, v_bronze, 1) on conflict (user_id, slot, item_id) do update set qty = 1;
    v := public.hr_chest_open(0, 'great_hearth', 'bronze', 1, 0, gen_random_uuid());
    if coalesce(v->>'ok', '') <> 'true' or v->'opens'->0->>'signature' is distinct from v_b.signature_id
       or not exists (select 1 from public.trait_pieces p where p.user_id = v_u and p.signature = v_b.signature_id and p.base = v_b.base and p.kill_unit = v_hit[4]) then
      raise exception 'chest-signatures §6(e): a Bronze key at a hit answered %', v; end if;
    if exists (select 1 from public.trait_pieces where user_id = v_u and signature = 'hearth_masons_cloak')
       or (select count(*) from public.trait_pieces where user_id = v_u) <> 3
       or (select count(*) from public.player_ledger where user_id = v_u and kind = 'trait' and intent = 'signature_piece') <> 3 then
      raise exception 'chest-signatures §6(e): the pieces are not the three found'; end if;
    raise exception using errcode = 'HR142', message = 'chest-signatures §6 complete - rolling back';
  exception when sqlstate 'HR142' then null;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  -- (f)
  if exists (select 1 from public.player_state where user_id = v_u) or exists (select 1 from auth.users where id = v_u)
     or exists (select 1 from public.trait_pieces where user_id = v_u) or exists (select 1 from public.player_ledger where user_id = v_u)
     or exists (select 1 from public.chest_opens where user_id = v_u)
     or (select scope from public.hr_feature_switches where switch_id = 'burning_tower') is distinct from v_scope
     or (select enabled from public.hr_flags where key = 'signatures') is distinct from v_flag then
    raise exception 'chest-signatures §6(f): the probe leaked a row or moved a switch'; end if;
  raise notice 'chest-signatures §6 OK: walls, the Gold lock''s two bands found once each and journalled, replay and forgery land nothing, dark finds nothing, Platinum never, Bronze finds its one';
end $chk$;
