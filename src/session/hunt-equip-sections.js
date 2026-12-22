// ════════════════════════════════════════════════════════════════════════
// src/session/hunt-equip-sections.js — THE PIECES ON THEIR WAY TO A HUNTING HERO (Tyler 2026-12-06; supabase/migrations/1175-hunt-equip.sql).
//
// A piece put on in a hunt (hunt-equip-intents.js huntEquip) leaves the bag at the press and goes on at the seed horizon. Until then the
// server's `hunt_equip` section lists it (hr_hunt_equip_view):
//   huntEquipOf(cs)   [{ slot, item, piece, landsAtMs }] on their way (item null: the off-hand comes off beside a two-handed weapon; piece: the
//                     id of the account's Trait piece it is, 1490-hunt-equip-pieces.sql, null for one from the bag), [] with none
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6). Nothing here computes a number.
// ════════════════════════════════════════════════════════════════════════

const SLOT = /^[a-z0-9_]{1,32}$/;
const ITEM = /^[a-z0-9_]{1,64}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The pieces on their way to this hero's worn set, as the server's `hunt_equip` section holds them, [] with none or no section. */
export function huntEquipOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('hunt_equip') : null;
  if (!isObj(s) || !Array.isArray(s.pending)) return [];
  return s.pending.filter((p) => isObj(p) && SLOT.test(String(p.equip_slot)) && (p.item === null || ITEM.test(String(p.item))) && Number.isSafeInteger(p.lands_at_ms))
    .map((p) => Object.freeze({ slot: p.equip_slot, item: p.item, piece: ID.test(String(p.piece)) ? p.piece : null, landsAtMs: p.lands_at_ms }));
}
