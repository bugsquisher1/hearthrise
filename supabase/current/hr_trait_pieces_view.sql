-- supabase/current/hr_trait_pieces_view.sql: hr_trait_pieces_view AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_trait_pieces_view

CREATE OR REPLACE FUNCTION public.hr_trait_pieces_view(p_user uuid, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_left int; v_give_left int; v_give jsonb; v_given jsonb;
begin
  -- THE SECTION `pieces` (1071-trait-pieces.sql): the account's Trait and Signature pieces as the server holds them, newest first. Each
  -- names its session (the return card's line: what that hunt found), where it was found and who wears it. null while trait_pieces is off.
  -- PIECE-VERBS (1072-piece-verbs.sql): RESTATED WHOLE. Each piece also carries `sell`, what the store pays for it now (hr_piece_store_bid,
  -- null where it buys none: the Sell press sends exactly this back), and the section `sell_left`, the sales the account has left today.
  -- PIECE-GIVE (1267-piece-give.sql): RESTATED WHOLE. Each piece also carries `give` { until_ms, to: [{ user, slot, name }] } while it
  -- can be given now (free, a live seat of another account's hero, the piece still the base and item Level it dropped with, no piece of the
  -- same kill on that hero; one hero an account, its
  -- lowest seated slot), else null, and `given` { by, at_ms } on a piece this account received; the section `give_left`, the gives left
  -- today. Friendship is the verb's to check and the client's friend list's to show (friend_links stays off the envelope: rule 11).
  -- RARE-OPEN (1510-rare-open.sql): RESTATED WHOLE. A piece the account has not opened yet carries `unopened` true (absent otherwise), and
  -- the section `auto_open`: true, false, or null while the account has never chosen.
  -- RARE-SEALED (1511-rare-sealed.sql): RESTATED WHOLE. A piece not opened yet is { id, rarity, found_by, session, at_ms, unopened } and no
  -- more: its item, slot, Traits, numbers, ground, price and who may have it are told once it is opened.
  -- RARE-STORAGE (1512-rare-storage.sql): RESTATED WHOLE. A piece in Storage carries `stored` true (absent otherwise) and offers no give.
  -- CHESTS-APART (1540-storage-chests-apart.sql): RESTATED WHOLE. A stored piece outside the starter chest names its `chest` (absent: the starter chest).
  if not public.hr_flag_on('trait_pieces') then return null; end if;
  if exists (select 1 from public.trait_pieces p where p.user_id = p_user) then
    v_left := greatest(0, coalesce((select r.sell_day from public.hr_piece_value_rules r where r.id), 0)
      - (select count(*) from public.player_ledger l
          where l.user_id = p_user and l.gold <> 0 and l.at >= public.hr_utc_day_start(now()) and l.kind = 'shop' and l.intent like 'piece_sell:%')::int);
    v_give_left := greatest(0, (select r.day_max from public.hr_piece_give_rules() r)
      - (select count(*) from public.trait_piece_gifts g where g.from_user = p_user and g.at >= public.hr_utc_day_start(now()))::int);
    -- WHO EACH PIECE CAN GO TO NOW: the account's live seats (trait_piece_seats_by_finder), no twin on the hero
    select jsonb_object_agg(t.piece_id::text, t.give) into v_give from (
      select x.piece_id, jsonb_build_object(
               'until_ms', floor(extract(epoch from min(x.until_at)) * 1000)::bigint,
               'to', jsonb_agg(jsonb_build_object('user', x.to_user, 'slot', x.to_slot, 'name', public.hr_character_name(x.to_user, x.to_slot))
                               order by x.to_slot, x.to_user)) as give
        from (select distinct on (s.piece_id, s.to_user) s.piece_id, s.to_user, s.to_slot, s.until_at
                from public.trait_piece_seats s
                join public.trait_pieces p on p.id = s.piece_id and p.user_id = p_user and p.base = s.base and p.item_level = s.item_level
               where s.user_id = p_user and s.until_at > now() and p.worn_slot is null and p.escrow is null and not p.stored
                 and not exists (select 1 from public.trait_pieces q
                                  where q.instance_id = p.instance_id and q.user_id = s.to_user and q.found_slot = s.to_slot
                                    and q.at_ms = p.at_ms and q.kill_unit = p.kill_unit)
               order by s.piece_id, s.to_user, s.to_slot) x
       group by x.piece_id) t;
    -- WHO GAVE THIS ACCOUNT A PIECE IT STILL HOLDS (trait_piece_gifts_by_receiver)
    select jsonb_object_agg(g.piece_id::text, jsonb_build_object('by', public.hr_character_name(g.from_user, g.from_slot),
             'at_ms', floor(extract(epoch from g.at) * 1000)::bigint)) into v_given
      from public.trait_piece_gifts g join public.trait_pieces p on p.id = g.piece_id and p.user_id = p_user
     where g.to_user = p_user;
  end if;
  return jsonb_build_object('pieces', coalesce((select jsonb_agg(case when p.unopened then jsonb_build_object('id', p.id, 'rarity', p.rarity,
        'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms, 'unopened', true) else jsonb_build_object(
      'id', p.id, 'base', p.base, 'slot', p.slot, 'rarity', p.rarity, 'traits', p.traits, 'signature', p.signature, 'il', p.item_level,
      'ground', p.hunt_id, 'depth', p.depth, 'found_by', p.found_slot, 'session', p.session_id, 'at_ms', p.at_ms,
      'worn', case when p.worn_slot is null then null else jsonb_build_object('slot', p.worn_slot, 'equip_slot', p.worn_equip_slot)
        /* SIGNATURE-ACTIVE (3632-signature-active.sql): the one of this hero's Signatures that works, hr_worn_signature_of's own pick */
        || case when p.signature is null then '{}'::jsonb else jsonb_build_object('active', public.hr_flag_on('signatures') and p.id is not distinct from (
             select q.id from public.trait_pieces q
               join public.player_equipment e on e.user_id = q.user_id and e.slot = q.worn_slot and e.equip_slot = q.worn_equip_slot and e.item_id = q.base
              where q.user_id = p.user_id and q.worn_slot = p.worn_slot and q.escrow is null and q.signature is not null
              order by q.worn_at, q.id limit 1)) end end,
      'escrow', p.escrow,
      /* SIGNATURE-PRICE (2836-signature-own-price.sql) */
      'sell', case when p.signature is null then public.hr_piece_store_bid(p.rarity, p.item_level,
                (select coalesce(max((t.value->>'rank')::int), 1) from jsonb_array_elements(p.traits) t)) else public.hr_piece_bid(p) end,
      'give', v_give -> (p.id::text),
      'given', v_given -> (p.id::text)) || public.hr_mold_facts(p) /* HEARTH-MOLDS (2672-hearth-molds.sql) */ || case when p.stored then jsonb_build_object('stored', true) else '{}'::jsonb end
        /* RARE-LOCK (2950-rare-lock.sql): `locked` true, absent otherwise */ || case when p.locked then jsonb_build_object('locked', true) else '{}'::jsonb end
        || case when p.chest_id is not null then jsonb_build_object('chest', p.chest_id) else '{}'::jsonb end end order by p.at_ms desc, p.id)
    from public.trait_pieces p where p.user_id = p_user), '[]'::jsonb),
    'sell_left', coalesce(v_left, 0),
    'give_left', coalesce(v_give_left, 0),
    'auto_open', (select c.rares_auto_open from public.company_plans c where c.user_id = p_user))
    || case when public.hr_flag_on('hearth_molds') then jsonb_build_object('molds', true) else '{}'::jsonb end
    || case when public.hr_flag_on('piece_salvage') then (select jsonb_build_object('salvage', jsonb_build_object('need', r.need,   -- SALVAGE (3690-salvage.sql)
         'weapon', jsonb_build_object('have', coalesce(c.weapon, 0), 'rare', r.rare_weapon, 'very_rare', r.very_rare_weapon),
         'armor', jsonb_build_object('have', coalesce(c.armor, 0), 'rare', r.rare_armor, 'very_rare', r.very_rare_armor)))
         from public.hr_salvage_rules r left join public.salvage_counts c on c.user_id = p_user where r.id) else '{}'::jsonb end;
end $function$;
