-- supabase/current/hr_carry_piece_refusal.sql: hr_carry_piece_refusal AS THE DATABASE RUNS IT. Change it here, then: node tools/current-sql.mjs --migration <slug> hr_carry_piece_refusal

CREATE OR REPLACE FUNCTION public.hr_carry_piece_refusal(p_piece trait_pieces)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  -- CARRY-OVER (1144-carry-over.sql): what shuts a piece itself, whatever the base: a Signature IS its piece (21 section 2.3), a worn piece
  -- comes off first, the market's hold is the market's. null for a piece that may move.
  if p_piece.rarity = 'signature' or p_piece.signature is not null then return jsonb_build_object('ok', false, 'error', 'signature'); end if;
  if p_piece.worn_slot is not null then
    return jsonb_build_object('ok', false, 'error', 'piece_worn', 'worn', jsonb_build_object('slot', p_piece.worn_slot, 'equip_slot', p_piece.worn_equip_slot)); end if;
  -- RARE-STORAGE (1512-rare-storage.sql): what is in Storage is kept: it comes out first
  -- RARE-LOCK (2950-rare-lock.sql): Break Down, Carry Over and the forging all ask here
  if p_piece.locked then return public.hr_piece_lock_refusal(p_piece); end if;
  if p_piece.stored then return jsonb_build_object('ok', false, 'error', 'piece_stored'); end if;
  if p_piece.escrow is not null then return jsonb_build_object('ok', false, 'error', 'piece_escrowed'); end if;
  if jsonb_typeof(p_piece.traits) is distinct from 'array' or jsonb_array_length(p_piece.traits) = 0 then return jsonb_build_object('ok', false, 'error', 'no_trait'); end if;
  return null;
end $function$;
