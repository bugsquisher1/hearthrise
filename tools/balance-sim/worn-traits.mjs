// tools/balance-sim/worn-traits.mjs — THE TRAITS A LAB HERO WEARS, AS THE SERVER PROJECTS THEM (systems, lane/tower-trait-reads, 2026-12-11).
//
// The settle is handed a hero's worn Traits by supabase/migrations/1071-trait-pieces.sql hr_worn_traits_of: every worn piece's Traits, and
// the Traits a named piece it wears always carries (hr_piece_fixed, generated from src/data/traits.js fixedOn; its JS twin is
// src/data/gear-steps.js fixedTraitsOf: the 28 Tower chest weapons, one each, 28-named-pieces.md section 7). A named piece is a plain item,
// so the equip slot it fills holds no Trait piece: the piece Traits a kit names for that slot (cell.traitsBySeat, sized by
// tools/balance-program/trait-kits.mjs from what is worn there) are not worn beside it.
//
//   seatTraitsOf(kit, pieceTraits, gs)  [{ id, rank }] | null: the list heroSetup is handed as `wornTraits`, the named pieces' Traits first
//     kit          { equip slot: item id }, the seat's worn set
//     pieceTraits  [{ id, rank }] | null, the Traits the seat's pieces carry (cell.traitsBySeat[i])
//     gs           src/data/gear-steps.js as the caller loaded it ({ fixedTraitsOf, GEAR_STEPS, TRAITS }: cell.mjs reads its root's own)
//
// PURE, no imports: tools/balance-sim/cell.mjs and the browser Lab (tools/balance-lab/lab-core.mjs, bundled by build.mjs) hand a seat the
// same list, so the two runners stay one game (tools/balance-lab/parity.mjs). Guarded by tests/hunt-core/tower-weapons-play.mjs lab-trait.
export function seatTraitsOf(kit, pieceTraits, gs) {
  const perPiece = Math.max(...Object.values(gs.GEAR_STEPS.traitsByRarity));
  const fixed = [], named = new Set();
  /* by equip slot, the server's order */
  for (const equip of Object.keys(kit || {}).sort()) {
    const own = gs.fixedTraitsOf(kit[equip]);
    if (!own.length) continue;
    named.add(equip);
    for (const t of own) fixed.push({ id: t.id, rank: t.rank });
  }
  /* a Trait slot's room for pieces: its equip slots that hold no named piece, a Very Rare's Traits each */
  const room = {};
  for (const [slot, equips] of Object.entries(gs.GEAR_STEPS.traitSlots)) room[slot] = equips.filter((e) => !named.has(e)).length * perPiece;
  const pieces = (Array.isArray(pieceTraits) ? pieceTraits : []).filter((t) => {
    /* an unknown id is the engine's to drop (src/core/hunt/trait-rules.js wornTraitsOf) */
    const slot = t && Object.hasOwn(gs.TRAITS, t.id) ? gs.TRAITS[t.id].slot : null;
    if (slot === null) return true;
    if (!(room[slot] > 0)) return false;
    room[slot]--;
    return true;
  });
  const out = [...fixed, ...pieces];
  return out.length ? out : null;
}
