// src/data/ammo-order.js — WHICH ARROWS AND BOLTS EQUIP UPGRADES AND THE START PUT ON, weakest rung first.
// EARNED, NEVER TYPED IN: tests/ammo-order.mjs plays the fights, each ammo's own effect in them, and is red when a rung does less than the one
// under it. Two on one rung never replace each other, and the first named is the one a hero with neither puts on. Measured 2027-01-01:
//   Steel      does no more than Iron at any Level (Iron's barbs), so they share a rung, Iron first.
//   Dawnpoint  does no more than Mithril (its effect heals), so they share one.
//   Emberhead  adds to the archer's own damage and takes as much from the party's: Rune's mark helps every hero.
// PURE ESM. Data only.

const rung = (...metals) => Object.freeze(metals.flatMap((m) => [m + '_arrows', m + '_bolts']));
export const AMMO_ORDER = Object.freeze([rung('bronze'), rung('iron', 'steel'), rung('mithril', 'dawnpoint'), rung('rune', 'emberhead')]);
/** The rung of ammo `id`, or -1 (a whetstone, a rune, the Shop's). */
export const ammoRungOf = (id) => AMMO_ORDER.findIndex((r) => r.includes(id));
