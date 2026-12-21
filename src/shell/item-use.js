// ════════════════════════════════════════════════════════════════════════
// src/shell/item-use.js — WHAT A MATERIAL IS MAINLY FOR, AS ONE MARK (Tyler 2026-12-20: "materials that are used for specific things
// need some sort of color or banner that makes it obvious").
//
// PURE (no DOM). One mark per item that is spent somewhere: its use's key (the colour token --use-<key> in tokens.css and the glyph),
// its label (the glossary word: Carry over, Tempering, Great Hearth...) and one sentence on what spends it. The bag's pocket wears the
// mark's colour as a band along its foot (windows.css .hw-pocket[data-use]) and the item's card opens with it as a banner
// (item-tip.js). Read from the same rows the bag's own tests read (bag-model.js), so a new material is marked the day its row lands.
//
// One use wins, in this order: a sealed cache, an imbuement made to wear, Carry over, Tempering, the Great Hearth, Cooking, the Farm, a trade's job,
// the House, and Sell for junk nothing spends. The card's "Also used for" lists the rest.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { TRAITS } from '../data/danger.js';
import { carryPartsOfGround } from '../data/carry-parts.js';
import { TRADES } from '../data/trades.js';
import { FLAMES } from '../data/hearth.js';
import { jobRecipes } from '../core/trades.js';
import { listWords } from '../render/format.js';
import { t } from '../render/player-text.js';
import { kindOf, isRemains, namedFuelOf, cookOf, houseSpends, temperSpends, carrySpends } from './bag-model.js';
import { imbueOfItem, imbueSlotOf, imbueHours } from './imbue-words.js';
import { itemName } from './widgets/bits.js';
import { EQUIP_SLOT_META } from '../data/gathering.js';

/** The marks, in the order one wins over another, each with its glyph (src/data/glyphs.js). The colour is the token --use-<key>.
    @type {ReadonlyArray<[string, string]>} */
export const USE_MARKS = Object.freeze([
  ['imbue', 'uiGem'], ['carry', 'uiSpark'], ['temper', 'uiAnvil'], ['hearth', 'uiFlame'], ['cook', 'uiPot'],
  ['farm', 'uiSprout'], ['craft', 'uiHammer'], ['house', 'uiHome'], ['cache', 'uiChest'], ['sell', 'uiCoinStack'],
]);
const GLYPH = new Map(USE_MARKS);

let CARRY = null;
/* part -> the Traits whose home ground spends it (src/data/carry-parts.js, the server's hr_carry_parts rule), built once */
function carryTraits() {
  if (CARRY) return CARRY;
  CARRY = new Map();
  const byGround = new Map();
  for (const r of Object.values(TRAITS)) { if (!byGround.has(r.source)) byGround.set(r.source, []); byGround.get(r.source).push(r.name); }
  for (const [g, names] of byGround) for (const k of carryPartsOfGround(g)) {
    if (!CARRY.has(k)) CARRY.set(k, { traits: [] });
    const c = CARRY.get(k);
    for (const n of names) if (!c.traits.includes(n)) c.traits.push(n);
  }
  return CARRY;
}

let CRAFT = null;
/* input -> { trade, faces }: the trade of the lowest-Level job that spends it, and every good that trade's jobs make from it, built once */
function craftOf(id) {
  if (!CRAFT) {
    CRAFT = new Map();
    const low = new Map();
    for (const j of jobRecipes()) for (const k of Object.keys(j.inputs)) { const had = low.get(k); if (!had || j.R < had.R) low.set(k, j); }
    for (const [k, j] of low) CRAFT.set(k, { trade: j.trade, faces: [] });
    for (const j of jobRecipes()) for (const k of Object.keys(j.inputs)) { const c = CRAFT.get(k); if (c.trade === j.trade && !c.faces.includes(j.face)) c.faces.push(j.face); }
  }
  return CRAFT.get(id) || null;
}

const slotLabel = (slot) => ((EQUIP_SLOT_META[slot] && EQUIP_SLOT_META[slot].label) || slot || '').toLowerCase();
const tradeName = (id) => (TRADES[id] && TRADES[id].name) || id;

/**
 * The one mark for item `id`: { key, glyph, label, words }, or null for an item with no single use to mark (gear, food, a trophy, a key).
 * `words` is a sentence for the card's banner. A trade's mark also names its `trade`, so the card's list can leave out that trade's line.
 * @returns {{ key: string, glyph: string, label: string, words: string, trade?: string } | null}
 */
export function useMarkOf(id) {
  const it = ITEMS[id];
  if (!it) return null;
  const k = kindOf(id);
  const mark = (key, label, words) => ({ key, glyph: GLYPH.get(key), label, words });
  const imb = imbueOfItem(id);
  /* a ground's sealed cache (hunt drops, release 3): opened in town for a fee, or sold sealed */
  if (it.type === 'cache') return mark('cache', t('item.use_cache'), t('item.use_cache_words'));
  if (imb) return mark('imbue', t('item.use_imbue'), t('item.use_imbue_words', { slot: slotLabel(imbueSlotOf(imb)), hours: imbueHours() }));
  if (k !== 'material' && k !== 'junk' && k !== 'rare') return null;
  if (carrySpends(id)) {
    const c = carryTraits().get(id);
    return mark('carry', t('item.use_carry'), c
      ? t('item.use_carry_words', { traits: listWords(c.traits, 3) })
      : t('item.carry_asks'));
  }
  if (temperSpends(id)) return mark('temper', t('item.use_temper'), t('item.use_temper_words'));
  const fuel = namedFuelOf(id);
  if (fuel) return mark('hearth', t('item.use_hearth'), t('item.use_hearth_named', { flame: FLAMES[fuel.flame].words }));
  if (isRemains(id)) return mark('hearth', t('item.use_hearth'), t('item.use_hearth_words'));
  const cook = cookOf(id);
  if (cook) return mark('cook', t('item.use_cook'), t('item.use_cook_words', { food: itemName(cook.face), level: cook.R }));
  if (it.seed) return mark('farm', t('item.use_farm'), t('item.use_farm_words'));
  const craft = craftOf(id);
  if (craft) return Object.assign(mark('craft', tradeName(craft.trade), t('item.use_craft_words', { trade: tradeName(craft.trade), item: listWords(craft.faces.map(itemName), 3) })), { trade: craft.trade });
  if (houseSpends(id)) return mark('house', t('item.use_house'), t('item.use_house_words'));
  if (k === 'junk') return mark('sell', t('item.use_sell'), Number(it.v) > 0 ? t('item.use_sell_words') : t('item.keep_only'));
  return null;
}

