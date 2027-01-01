-- supabase/current/hr_mold_facts.sql: hr_mold_facts AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_mold_facts

CREATE OR REPLACE FUNCTION public.hr_mold_facts(p_piece trait_pieces)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_f public.hearth_forgings%rowtype; v_fee bigint;
begin
  -- HEARTH-MOLDS (2672-hearth-molds.sql): what the `pieces` section adds to a row: a mold's recipe, the offer an item waits on, its maker, what forging it costs
  if p_piece.rarity = 'mold' then return jsonb_build_object('mold', public.hr_mold_recipe(p_piece.id)); end if;
  if p_piece.escrow = 'forge' or p_piece.rarity = 'hearthforged' then select * into v_f from public.hearth_forgings f where f.piece_id = p_piece.id; end if;
  if p_piece.escrow = 'forge' then return jsonb_build_object('forge', jsonb_build_object('offer', to_jsonb(v_f.offer), 'rank', v_f.rank)); end if;
  -- the maker's name as it is now, never a stored one; none for a hero kept off the lists that this owner is not told of (1653's rule), nor for one that is gone
  if p_piece.rarity = 'hearthforged' then
    return case when exists (select 1 from public.player_state ps where ps.user_id = v_f.user_id and ps.slot = v_f.slot)
                     and public.hr_hero_shows_to(p_piece.user_id, v_f.user_id, v_f.slot)
                then jsonb_build_object('forged_by', public.hr_character_name(v_f.user_id, v_f.slot)) else '{}'::jsonb end; end if;
  -- SALVAGE (3690-salvage.sql): a Rare's second Trait has the same price
  if p_piece.rarity not in ('rare', 'very_rare') or not (public.hr_flag_on('hearth_molds') or (p_piece.rarity = 'rare' and public.hr_flag_on('piece_salvage')))
     or exists (select 1 from public.hr_piece_fixed f where f.item_id = p_piece.base) then return '{}'::jsonb; end if;
  v_fee := public.hr_forge_fee(p_piece.rarity, p_piece.item_level, p_piece.traits);
  return case when v_fee is null then '{}'::jsonb else jsonb_build_object('forge_fee', v_fee) end;
end $function$;
