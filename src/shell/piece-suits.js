// ════════════════════════════════════════════════════════════════════════
// src/shell/piece-suits.js — WHICH OF THE ACCOUNT'S HEROES A RARE SUITS.
//
// A Trait piece is the ACCOUNT's (1072-piece-verbs.sql): any hero of it can put a free one on in town, whoever found it. The screen never
// said so (blind playthrough 2026-12-13: a healer's Rare "landed on the archer", was sold, and the healer could have worn it). Each Trait
// is sized on one seat (src/data/traits.js `best.seat`), so a piece suits the heroes who play that seat (a weapon, who wields its kind): the row says who, offers the
// one press that puts it on them (the same hr_piece_wear, for that hero), and Sell asks with their name first.
// Display only: the server judges every wear and every sale.
// ════════════════════════════════════════════════════════════════════════
/* the Traits' seats through the hunt view's name resolver, the one view door to the Trait rows (tests/gear-steps.mjs GS-6) */
import { traitSeat } from '../render/source-names.js';
import { roleOf, nameOf, equipmentOf, skillsOf } from '../session/item-sections.js';
import { levelOf } from '../session/character-sections.js';
import { plusOf } from './iron-stats.js';
import { wornPiecesOf } from '../session/piece-sections.js';
import { meets } from '../core/upgrade-pick.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { ITEMS } from '../data/items.js';
import { ARMOUR_WEIGHT } from '../data/core-model.js';
import { suitedWeight, roleWeaponOf } from '../data/hunt-roles.js';

/** The seats a piece's Traits are sized on, in the piece's order, once each. Pure. */
export function pieceSeats(p) {
  const out = [];
  for (const tr of (p && Array.isArray(p.traits) ? p.traits : [])) {
    const seat = traitSeat(tr && tr.id);
    if (seat && !out.includes(seat)) out.push(seat);
  }
  return out;
}

/** A WEAPON IS ITS WIELDER'S, WHATEVER SEAT ITS TRAIT IS SIZED ON (play-test 2026-12-23: two Rare Willow Longbows, +4 accuracy and +3 damage, sat in
    the bag of an archer with a Banded Longbow and no line named them, for their Trait is the mage's, and the bows read "Suits" the mage). Does `h`
    hold the kind of weapon `base` is (hunt-roles.js roleWeaponOf)? Null when `base` is no weapon or the hero holds none. Pure. */
export function wields(h, base) {
  const it = ITEMS[base], eq = /** @type {{ weapon?: string }} */ ((h && equipmentOf(h)) || {}), on = eq.weapon ? ITEMS[eq.weapon] : null;
  return !it || it.slot !== 'weapon' || !on ? null : roleWeaponOf(it) === roleWeaponOf(on);
}

/** ARMOR IS WORN FOR ITS WEIGHT TOO (third party audit 65: the Hunt Report read "Recommended" for the healer on a Rare Apprentice Hat with a mage's Trait, and
    two presses of Equip Upgrades left it off). Is `base` armor of the weight that suits `h` (hunt-roles.js suitedWeight)? False for a weapon or a jewel. Pure. */
export function wearsWeight(h, base) {
  const it = ITEMS[base], weight = (it && ARMOUR_WEIGHT[it.armourClass]) || null, role = h ? (roleOf(h) || {}).id : null;
  return !!weight && !!role && suitedWeight(role, ITEMS[(equipmentOf(h) || {}).weapon]) === weight;
}

/** Is `base` a piece with no armor weight that every hero may put on (a jewel, a cape)? Its item Levels count for whoever wears it (played 2026-12-28: a
    Rare necklace of Item Level 53, its Trait the mage's, stayed off a party without a mage whose four wore Item Level 1). Pure. */
export function anyoneWears(base) {
  const it = ITEMS[base];
  return !!it && !!it.slot && it.slot !== 'weapon' && it.slot !== 'shield' && it.slot !== 'ammo' && !ARMOUR_WEIGHT[it.armourClass];
}

/**
 * WHO A FREE RARE SUITS among `heroes` (the account's open heroes, in slot order), read for the hero `viewed`:
 * { cs, name, mine } (`mine`: it is the viewed hero), or null when none plays a seat its Traits are sized on in the armor weight of its base. The viewed hero wins a tie,
 * so a piece that suits it never points away. Pure over the sections.
 */
export function pieceSuits(heroes, p, viewed) {
  const seats = pieceSeats(p);
  if (!seats.length) return null;
  /* ...in the armor weight of its base (hunt-roles.js WEIGHT_FOR_ROLE); a weapon or a jewel has none */
  const it = ITEMS[p.base], weight = (it && ARMOUR_WEIGHT[it.armourClass]) || null;
  const fit = (Array.isArray(heroes) ? heroes : []).filter((h) => {
    const role = h ? (roleOf(h) || {}).id : null, holds = wields(h, p.base);
    return !!role && (holds === null ? seats.includes(role) && (!weight || suitedWeight(role, ITEMS[(equipmentOf(h) || {}).weapon]) === weight) : holds);
  });
  const cs = fit.includes(viewed) ? viewed : fit.find((h) => seats.includes(roleOf(h).id)) || fit[0];
  return cs ? { cs, name: nameOf(cs) || '', mine: cs === viewed } : null;
}

/**
 * WHO A FREE RARE GOES ON (the bag's row and its "Equip on" press): the hero it suits, else, where no hero plays its seat or it is a Signature (no
 * Traits), the first who wears that weight of armor, has its Level and wears a lower item Level there (playtest loop 9: mage gloves and a robe
 * stood on the two in plate, and nothing said the healer could put them on). The viewed hero first. The same shape as pieceSuits, or null. Pure.
 */
export function pieceGoesOn(heroes, p, viewed) {
  const suit = pieceSuits(heroes, p, viewed);
  const it = p && ITEMS[p.base], weight = (it && ARMOUR_WEIGHT[it.armourClass]) || null;
  if (suit || !weight) return suit;
  const gains = (h) => {
    const role = h ? (roleOf(h) || {}).id : null, eq = h ? equipmentOf(h) : null, lv = h ? levelOf(h) : null;
    if (!role || !eq || suitedWeight(role, ITEMS[eq.weapon]) !== weight || !meets(it, skillsOf(h), lv ? lv.level : null)) return false;
    const on = wornPiecesOf(h)[it.slot], id = eq[it.slot], worn = id ? (on && Number.isInteger(on.il) ? on.il : itemLevelOf(ITEMS[id])) + plusOf(id, on) : 0;
    return (Number.isInteger(p.il) ? p.il : itemLevelOf(it)) + plusOf(p.base, p) > worn;
  };
  const cs = [viewed].concat((Array.isArray(heroes) ? heroes : []).filter((h) => h !== viewed)).find(gains);
  return cs ? { cs, name: nameOf(cs) || '', mine: cs === viewed } : null;
}
