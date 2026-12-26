// tools/real-parties/changes/shop-gear.mjs — every hero wears the best the Shop sells for its Level, in the slots it already fills and of the same kind:
// no upgraded piece, no Trait, Signature, imbuement, rarity or Temper. What the Shop sells nothing for stays a practice piece or comes off.
let shop = null;
/* a weapon's and an offhand's kind is in its id (a wand is no staff, a crossbow no bow, a primer no shield) */
const HELD = ['crossbow', 'bow', 'staff', 'wand', 'grimoire', 'warhammer', 'maul', 'club', 'hatchets', 'sword', 'javelin', 'scythe', 'primer', 'spellbook', 'shield'];
const ALIKE = { maul: 'warhammer', club: 'warhammer', primer: 'spellbook' };
const heldKind = (id) => { const k = HELD.find((h) => id.includes(h)) || id; return ALIKE[k] || k; };
const sameKind = (a, b, ITEMS) => (ITEMS[a].slot === 'weapon' || ITEMS[a].slot === 'shield' ? heldKind(a) === heldKind(b) : ITEMS[a].armourClass === ITEMS[b].armourClass);
export default {
  async setup({ load }) {
    const { SHOP_OFFERS } = await load('src/data/shops.js'), { ITEMS } = await load('src/data/items.js');
    shop = SHOP_OFFERS.flatMap((o) => o.grant).filter((g) => g.kind === 'item' && ITEMS[g.id] && ITEMS[g.id].slot && ITEMS[g.id].slot !== 'ammo').map((g) => g.id);
  },
  member(m, { ITEMS, seat, party }) {
    const level = party.levels[seat], worn = {};
    for (const [slot, id] of Object.entries(m.equipment)) {
      if (slot === 'ammo') { worn[slot] = id; continue; }
      const now = ITEMS[id], best = shop.filter((s) => ITEMS[s].slot === now.slot && sameKind(s, id, ITEMS) && (ITEMS[s].reqLv || 1) <= level)
        .sort((a, b) => (ITEMS[b].iL || 0) - (ITEMS[a].iL || 0) || (a < b ? -1 : 1))[0];
      if (best) worn[slot] = best;
      else if (slot === 'weapon' || slot === 'shield') { worn[slot] = Object.keys(ITEMS).find((k) => k.startsWith('practice_') && ITEMS[k].slot === now.slot && sameKind(k, id, ITEMS)); if (!worn[slot]) throw new Error('no Shop piece like ' + id); }
    }
    m.equipment = worn; m._wornTraits = null; m._wornSignature = null; m._wornImbues = null;
    m.perks = { ...m.perks, wornRarity: {}, temperSteps: {} };
  },
};
