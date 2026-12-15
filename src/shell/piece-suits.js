// ════════════════════════════════════════════════════════════════════════
// src/shell/piece-suits.js — WHICH OF THE ACCOUNT'S HEROES A RARE SUITS.
//
// A Trait piece is the ACCOUNT's (1072-piece-verbs.sql): any hero of it can put a free one on in town, whoever found it. The screen never
// said so (blind playthrough 2026-12-13: a healer's Rare "landed on the archer", was sold, and the healer could have worn it). Each Trait
// is sized on one seat (src/data/traits.js `best.seat`), so a piece suits the heroes who play that seat: the row says who, offers the
// one press that puts it on them (the same hr_piece_wear, for that hero), and Sell asks with their name first.
// Display only: the server judges every wear and every sale.
// ════════════════════════════════════════════════════════════════════════
/* the Traits' seats through the hunt view's name resolver, the one view door to the Trait rows (tests/gear-steps.mjs GS-6) */
import { traitSeat } from '../render/source-names.js';
import { roleOf, nameOf } from '../session/item-sections.js';
import { ITEMS } from '../data/items.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { WEIGHT_FOR_ROLE } from '../data/hunt-roles.js';

/** The seats a piece's Traits are sized on, in the piece's order, once each. Pure. */
export function pieceSeats(p) {
  const out = [];
  for (const tr of (p && Array.isArray(p.traits) ? p.traits : [])) {
    const seat = traitSeat(tr && tr.id);
    if (seat && !out.includes(seat)) out.push(seat);
  }
  return out;
}

/**
 * WHO A FREE RARE SUITS among `heroes` (the account's open heroes, in slot order), read for the hero `viewed`:
 * { cs, name, mine } (`mine`: it is the viewed hero), or null when none plays a seat its Traits are sized on in the armor weight of its base. The viewed hero wins a tie,
 * so a piece that suits it never points away. Pure over the sections.
 */
export function pieceSuits(heroes, p, viewed) {
  const seats = pieceSeats(p);
  if (!seats.length) return null;
  /* ...and whose armor weight the base is (blind replay 2026-12-15: medium bracers with a healer's Trait read "Suits Ida", who wears light):
     a base with a weight suits only the seats that wear that weight (hunt-roles.js WEIGHT_FOR_ROLE); a weapon or a jewel has none */
  const it = ITEMS[p.base], weight = (it && ARMOUR_WEIGHT[it.armourClass]) || null;
  const fit = (Array.isArray(heroes) ? heroes : []).filter((h) => {
    const role = h ? (roleOf(h) || {}).id : null;
    return !!role && seats.includes(role) && (!weight || WEIGHT_FOR_ROLE[role] === weight);
  });
  const cs = fit.includes(viewed) ? viewed : fit[0];
  return cs ? { cs, name: nameOf(cs) || '', mine: cs === viewed } : null;
}
