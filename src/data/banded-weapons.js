// ════════════════════════════════════════════════════════════════════════
// src/data/banded-weapons.js — THE WEAPON STEP BETWEEN IRON AND STEEL (playtest loop 2026-12-20).
//
// A weapon went from Iron at Level 10 to Steel at Level 30 with nothing between: the loop's second blind player reached Level 17 with
// 315,000 gold, found the Shop selling the weapon already worn, and quit there. Tyler's standing rule: gear should matter a ton.
// One banded weapon a family, worn from Level 20, its item Level halfway from Iron's 20 to Steel's 40, sold in the Shop's armory
// (supply-basics.js SHOP_ARMORY) at its hours of wage. Nothing drops it, nothing existing moves, and the Steel weapon a ground drops is
// still the better one. Tier 2: it is Iron work, banded. Its base stats are the formula's (tools/gen-gear.mjs), never typed.
// PURE ESM, data only. items.js adds the rows.
// ════════════════════════════════════════════════════════════════════════
export const BANDED = Object.freeze({ level: 20, iL: 30, tier: 2 });

/* id -> [its name, the Iron weapon it is banded from (type, hands, discipline), its book value, its line] */
const ROWS = Object.freeze({
  banded_sword: ['Banded Sword', 'iron_sword', 300, 'An iron sword with brass bands hammered round the blade. It holds an edge a plain one loses'],
  banded_warhammer: ['Banded Warhammer', 'iron_warhammer', 330, 'An iron warhammer with brass bands round the head, so it can hit harder and not crack'],
  banded_hatchets: ['Banded Hatchets', 'iron_hatchets', 300, 'A pair of iron hatchets with brass bands behind the edge. The cuts go deeper'],
  banded_longbow: ['Banded Longbow', 'longbow', 315, 'A longbow with steel bands on both limbs. It\'s hard to draw, and the arrow flies faster for it'],
  banded_crossbow: ['Banded Crossbow', 'oak_crossbow', 300, 'An oak crossbow with a banded steel bow. It takes a strong arm to load'],
  banded_staff: ['Banded Staff', 'oak_staff', 300, 'An oak staff bound in steel bands, steady enough for stronger healing spells'],
  banded_wand: ['Banded Wand', 'oak_wand', 270, 'An oak wand with fine steel bands down its length, so a stronger spell can\'t split it'],
  /* the three newest kinds (Tyler 2026-12-25: "i bet you didn't add them to the shop") */
  banded_scythe: ['Banded Scythe', 'iron_scythe', 315, 'An iron scythe with brass bands along the blade. The extra weight carries each swing through'],
  banded_javelin: ['Banded Javelin', 'iron_javelin', 285, 'An iron javelin with brass bands down the shaft. It flies straight and doesn\'t split when it lands'],
  banded_grimoire: ['Banded Grimoire', 'oak_grimoire', 300, 'An oak-covered grimoire with steel bands at the corners and the spine. The bands keep it shut between fights'],
  banded_spirit_blades: ['Banded Spirit Blades', 'iron_spirit_blades', 315, 'Three iron blades with a brass band around each. They circle closer than plain iron and cut deeper'],
});
export const BANDED_WEAPONS = Object.freeze(Object.keys(ROWS));
export const BANDED_DESC = Object.freeze(Object.fromEntries(Object.entries(ROWS).map(([id, [, , , line]]) => [id, line])));
/** The banded weapon's Iron one, or null. */
export const bandedFrom = (id) => (Object.prototype.hasOwnProperty.call(ROWS, id) ? ROWS[id][1] : null);
/** The rows, each its Iron weapon's shape read from `items`. */
export function bandedRowsOf(items) {
  return Object.fromEntries(Object.entries(ROWS).map(([id, [n, from, v]]) => {
    const b = items[from];
    if (!b) throw new Error('banded-weapons: no Iron weapon ' + from);
    return [id, { n, icon: b.icon, v, type: 'weapon', slot: 'weapon', weaponType: b.weaponType, ...(b.twoHanded ? { twoHanded: true } : {}),
      ...(b.discipline ? { discipline: b.discipline } : {}), tier: BANDED.tier, rarity: 'uncommon', reqSkill: b.reqSkill, reqLv: BANDED.level, iL: BANDED.iL }];
  }));
}
