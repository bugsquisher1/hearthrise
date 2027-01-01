-- supabase/current/hr_carry_target.sql: hr_carry_target AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_carry_target

CREATE OR REPLACE FUNCTION public.hr_carry_target(p_user uuid, p_slot integer, p_piece trait_pieces, p_base text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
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
  -- CARRY-LOCK (2835-carry-item-lock.sql): an item the hero has locked is never used up
  if public.hr_item_locked(p_user, p_slot, p_base) then return jsonb_build_object('ok', false, 'error', 'item_locked', 'item', p_base, 'item_id', p_base, 'il', v_il); end if;
  -- A CARRIED TRAIT GROWS (1379-carry-ranks.sql): the Traits as this base holds them, and the price of the ranks they end with and gain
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
end $function$;
