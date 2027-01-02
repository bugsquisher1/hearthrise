-- supabase/current/hr_reroll_refusal.sql: hr_reroll_refusal AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_reroll_refusal

CREATE OR REPLACE FUNCTION public.hr_reroll_refusal(p_piece trait_pieces, p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- TRAIT-REROLL (1368-trait-reroll.sql): what shuts a piece to a reroll by hero p_slot; null for one that may be rerolled.
  -- FLAT-REROLLS (2031-flat-rerolls.sql): a Very Rare may be, one Trait at a time. A Trait with no other to show is its own row's `shows` 0; the piece is shut only when all are
  if p_piece.rarity = 'signature' or p_piece.signature is not null then return jsonb_build_object('ok', false, 'error', 'signature'); end if;
  -- HEARTH-MOLDS (2672-hearth-molds.sql): a Hearthforged item may be, each of its three at that Trait's own price
  if p_piece.rarity not in ('rare', 'very_rare', 'hearthforged') or jsonb_array_length(p_piece.traits) = 0 then return jsonb_build_object('ok', false, 'error', 'no_trait'); end if;
  if p_piece.worn_slot is not null and p_piece.worn_slot is distinct from p_slot then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  -- a sealed one names no Trait before its seal is broken (1511-loot-by-role.sql)
  if p_piece.unopened then return jsonb_build_object('ok', false, 'error', 'piece_sealed'); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out first
  -- RARE-LOCK (2950-rare-lock.sql): a roll and a pick both ask here
  if p_piece.locked then return public.hr_piece_lock_refusal(p_piece); end if;
  if p_piece.stored then return jsonb_build_object('ok', false, 'error', 'piece_stored'); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  if exists (select 1 from public.hr_piece_fixed f where f.item_id = p_piece.base) then return jsonb_build_object('ok', false, 'error', 'fixed_trait'); end if;
  if not exists (select 1 from jsonb_array_elements(p_piece.traits) x where array_length(public.hr_reroll_pool(p_piece, x->>'id'), 1) is not null) then return jsonb_build_object('ok', false, 'error', 'no_other_trait'); end if;
  return null;
end $function$;
