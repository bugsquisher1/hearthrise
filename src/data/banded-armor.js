// ════════════════════════════════════════════════════════════════════════
// src/data/banded-armor.js — THE ARMOR STEP BETWEEN IRON AND STEEL (playtest loop 8, 2026-12-20).
//
// The weapons had their Level 20 step (banded-weapons.js) and the armor did not: a set at Level 10, the next at 30, and the loop's eighth
// blind player quit at Level 18 with 172,000 gold and nothing to want. One banded piece a weight and slot, worn from Level 20, its item
// Level halfway from Iron's 20 to Steel's 40, sold in the Shop's armory (supply-basics.js SHOP_ARMORY) at its hours of wage. Nothing drops
// it and no existing row moves. Its base stats are the formula's (tools/gen-gear.mjs), never typed.
// PURE ESM, data only. items.js adds the rows.
// ════════════════════════════════════════════════════════════════════════
import { BANDED, BANDED_WEAPONS } from './banded-weapons.js';

/* id -> [its name, the Level 10 piece it is banded from (slot, weight), its line] */
const ROWS = Object.freeze({
  banded_helm: ['Banded Helm', 'iron_helm', 'An iron helm with a brass band around the brow, where most blows land'],
  banded_platebody: ['Banded Platebody', 'iron_platebody', 'An iron breastplate with brass bands across the chest. It dents where a plain one would split'],
  banded_platelegs: ['Banded Platelegs', 'iron_platelegs', 'Iron leg plates with brass bands above and below the knee'],
  banded_boots: ['Banded Boots', 'iron_boots', 'Iron boots with a brass band around each ankle. You can hear them on stone'],
  banded_gauntlets: ['Banded Gauntlets', 'iron_gauntlets', 'Iron gauntlets with brass bands over the knuckles'],
  banded_belt: ['Banded Belt', 'iron_belt', 'A wide iron belt held shut by two brass bands'],
  banded_leather_helmet: ['Banded Leather Hood', 'studded_helmet', 'A leather hood with a thin steel band sewn inside the front edge'],
  banded_leather_body: ['Banded Leather Body', 'studded_body', 'A leather jacket with steel bands over the ribs. It still bends when you draw a bow'],
  banded_leather_pants: ['Banded Leather Chaps', 'studded_pants', 'Leather chaps with steel bands down the thighs'],
  banded_leather_boots: ['Banded Leather Boots', 'studded_boots', 'Soft leather boots with a steel band around the heel'],
  banded_leather_gloves: ['Banded Leather Bracers', 'studded_gloves', 'Leather bracers with steel bands, so the bowstring doesn\'t cut your arm'],
  banded_leather_belt: ['Banded Leather Belt', 'studded_belt', 'A leather belt with steel bands and room for a spare quiver'],
  banded_robe_helmet: ['Banded Hat', 'adept_helmet', 'A wool hat with a brass band. The band keeps the wind from taking it'],
  banded_robe_body: ['Banded Robe Top', 'adept_body', 'A heavy robe with brass bands at the collar and cuffs'],
  banded_robe_pants: ['Banded Robe Bottom', 'adept_pants', 'A robe skirt with a brass band in the hem, so it hangs straight and stays out of your way'],
  banded_robe_boots: ['Banded Slippers', 'adept_boots', 'Felt slippers with a brass band around each sole. They last longer than they look'],
  banded_robe_gloves: ['Banded Gloves', 'adept_gloves', 'Thin gloves with a brass band at each wrist to keep sparks off your sleeves'],
  banded_robe_belt: ['Banded Sash', 'adept_belt', 'A red cloth sash held shut by a broad brass band at the hip'],
});
export const BANDED_ARMOR = Object.freeze(Object.keys(ROWS));
/** Every piece of the banded step, weapons then armor. */
export const BANDED_PIECES = Object.freeze([...BANDED_WEAPONS, ...BANDED_ARMOR]);
export const BANDED_ARMOR_DESC = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [, , line]]) => [id, line])));
/** The banded piece's Level 10 one, or null. */
export const bandedArmorFrom = (id) => (Object.prototype.hasOwnProperty.call(ROWS, id) ? ROWS[id][1] : null);
/* its book value over its Level 10 piece's, the banded weapons' own share */
const BOOK = 1.5;
/** The rows, each its Level 10 piece's shape read from `items`. */
export function bandedArmorRowsOf(items) {
  return Object.fromEntries(Object.entries(ROWS).map(([id, [n, from]]) => {
    const b = items[from];
    if (!b) throw new Error('banded-armor: no Level 10 piece ' + from);
    return [id, { n, icon: b.icon, v: 5 * Math.round((b.v * BOOK) / 5), type: 'armor', slot: b.slot, armourClass: b.armourClass,
      tier: BANDED.tier, rarity: 'uncommon', reqSkill: b.reqSkill, reqLv: BANDED.level, iL: BANDED.iL }];
  }));
}
