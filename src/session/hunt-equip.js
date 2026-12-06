// ════════════════════════════════════════════════════════════════════════
// src/session/hunt-equip.js — THE PIECES ON THEIR WAY TO A HUNTING HERO (Tyler 2026-12-06; supabase/migrations/1175-hunt-equip.sql).
//
// A hunting hero puts on pieces from its own bag (CharacterSession.huntEquip: ONE hr_hunt_equip, armor freely, the weapon only for one
// of the same type). Each leaves the bag at the press and goes on at the seed horizon, the instant past every combat swing the browser
// was shown, so a death seen coming cannot be dodged. Until then the server's `hunt_equip` section lists it:
//   huntEquipOf(cs)   [{ slot, item, landsAtMs }] on their way (item null: the off-hand comes off beside a two-handed weapon), [] with none
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6). Nothing here computes a number.
// ════════════════════════════════════════════════════════════════════════

const SLOT = /^[a-z0-9_]{1,32}$/;
const ITEM = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The pieces on their way to this hero's worn set, as the server's `hunt_equip` section holds them, [] with none or no section. */
export function huntEquipOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('hunt_equip') : null;
  if (!isObj(s) || !Array.isArray(s.pending)) return [];
  return s.pending.filter((p) => isObj(p) && SLOT.test(String(p.equip_slot)) && (p.item === null || ITEM.test(String(p.item))) && Number.isSafeInteger(p.lands_at_ms))
    .map((p) => Object.freeze({ slot: p.equip_slot, item: p.item, landsAtMs: p.lands_at_ms }));
}
