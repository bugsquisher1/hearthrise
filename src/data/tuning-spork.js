// ════════════════════════════════════════════════════════════════════════
// src/data/tuning-spork.js — THE TUNING SPORK: A WEAPON THAT FEEDS ON MEALS (a finished sample, switched off; named for a player)
//
// A two-handed joke of an Iron Warhammer's strength that hits far above its Level once its hero has eaten, and makes what that hero ate do more.
// `fed` on an item row is the whole rule, and any weapon may carry it:
//   iL      the item Level (60: a Mithril Warhammer's, which takes hero Level 50) it hits at while a meal of its hero's own cooking is at work (src/core/hunt/status-effects.js isFed)
//   times   how many times its own number that meal's effect does, every kind of effect alike (status-effects.js mealTimes)
// The Shop's food leaves no effect (supply-perks.js), so it feeds nothing. The card says both numbers (src/shell/supply-says.js fedFacts) and
// never which meal: finding that out is the game in it.
//
// HIDDEN while `live` is false: the item is in no table, so nobody can see, find or wear one (the way of src/data/fists.js). Its test and the
// balance test play a planted copy with it on (tests/hunt-core/tuning-spork.mjs). Its drop is on the Goblin Sluicer's row (monsters.js),
// its words in the three languages beside every other item's, each asking this switch. GOING LIVE is the switch, its icon
// (node tools/world-art/tuning-spork-icon.mjs writes it) and the server's item and hunt catalogues, in one lane.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { withGearStats } from './gear-profiles.js';

export const TUNING_SPORK = Object.freeze({ live: false });

export const SPORK_ITEMS = Object.freeze(withGearStats({
  tuning_spork: Object.freeze({ n: 'Tuning Spork', icon: '🍴', v: 145, type: 'weapon', slot: 'weapon', weaponType: 'hammer', twoHanded: true, tier: 1, rarity: 'uncommon',
    reqSkill: 'level', reqLv: 10, step: 1, fed: Object.freeze({ iL: 60, times: 3 }) }),
}));
