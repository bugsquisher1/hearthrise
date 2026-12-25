// src/core/signature-chance.js: WHERE A SIGNATURE DROPS AND HOW OFTEN, the reading half of signature-roll.js (which rolls it). A page that
// states a chance (src/shell/ground-fight.js) reads this file; only the settle's own readers import the roller (tests/signature-drop.mjs SD-6).
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.

import { SIGNATURES, SIGNATURE_DROPS } from '../data/signatures.js';
import { DROP_HOURS, chanceOf } from '../data/drop-hours.js';
import { OPEN_GROUNDS, OPEN_HALL_GROUNDS } from '../data/hunt-grounds.js';
import { ITEMS } from '../data/items.js';
import { killsHeadHour, killShares } from './drop-rate.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/** A ground's Signature HOMES, { monster: [{ id, slot, base, iL, often }] } sorted by id (`often`: how many times as
    often as the rarity's hours its own row drops it): the drop rows whose ground it is, on an open ground or
    an open hall, each homed on a monster (a chest's row rolls nowhere here). {} for any other ground. */
export function homesOn(groundId, drops = SIGNATURE_DROPS, sigs = SIGNATURES) {
  if (!own(OPEN_GROUNDS, groundId) && !own(OPEN_HALL_GROUNDS, groundId)) return {};
  const out = {};
  for (const id of Object.keys(drops).sort()) {
    const d = drops[id], s = sigs[id];
    if (!d || d.ground !== groundId || !s || !s.home || s.home.kind !== 'monster' || !own(ITEMS, d.base)) continue;
    (out[s.home.id] || (out[s.home.id] = [])).push(Object.freeze({ id, slot: s.slot, base: d.base, iL: ITEMS[d.base].iL, often: d.hours ? DROP_HOURS.rarity.signature.everyHours / d.hours : 1 }));
  }
  return out;
}

/** THE CHANCE A KILL OF `monster` ROLLS ONE GIVEN SIGNATURE on scale ground `ground`, for one hero alone (the caller divides by the heroes
    at the kill): chanceOf(hours, reference kills a head an hour x the monster's share). Null off the scale or with no share. */
export function killChance(ground, monster, hours = DROP_HOURS.rarity.signature.everyHours) {
  const k = killsHeadHour(ground), share = (killShares(ground) || {})[monster];
  return k > 0 && share > 0 ? chanceOf(hours, k * share) : null;
}
