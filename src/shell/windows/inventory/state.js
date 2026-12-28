// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/state.js — THE INVENTORY'S READING OF ONE CHARACTER.
//
// What the Inventory draws, gathered in one place for its skeleton, its patch
// and its actions (index.js, grid.js, doll.js, actions.js):
//   from the server   the bag, its stack cap, the gold, the worn set, the bag
//                     rules, the shop's bids, the action bar, this hunt's loot,
//                     the "Equip upgrades" plan
//                     (src/session/*-sections.js)
//   residue           the remembered category, sort and Advanced view, and the
//                     "new" marks
//   scratch           the search text, the selection, the cursor, the open
//                     menu, the open doll slot and the confirmation, an intent
//                     in flight and its words (`msg`) with the line it was
//                     pressed on (`msgAt`: 'pick:<item>', 'slot', 'upgrade', or null
//                     for the window's own line). Display only: nothing reads
//                     it but this window, nothing spends it.
// Every count a pocket shows, and every action reads (`items`, `qty`), is the server's: a fuel run's spend shows on the next settle.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/salvage.js';
import { buybackNote } from '../../buyback-note.js';
import { cacheGroundOf } from '../../../data/ground-caches.js';
import { bagOf, bagCapOf, goldOf, rulesOf, shopOf, equipmentOf, huntLootOf } from '../../../session/item-sections.js';
import { settingsOf, analyzerOf } from '../../../session/hunt-sections.js';
import { BAG_CATS, BAG_SORTS, view, kindOf, equipSlotFor, sellPlan, saleTerms, namedFuelOf, outgrownIds, isSuperRare, soldByHand, cookOf } from '../../bag-model.js';
import { isRareOnly } from '../../hunt-ground-facts.js';
import { wantedOf } from '../../loot-for.js';
import { barKind, barIndexOf } from '../../bar-assign.js';
import { itemName } from '../../widgets/bits.js';
import { bundleOutfitOf, bundleUseBlock } from './outfit-bundle.js';
import { upgradeOf } from '../../widgets/upgrade-line.js';
import { ITEMS } from '../../../data/items.js';
import { honeOf } from '../../../core/ammo.js';
import { CONSUMABLES, ownVersionOf } from '../../../data/consumables.js';
import { REFUSAL_WORDS } from '../../../data/refusal-words.js';
import { heroVitalsOf } from '../../../session/character-sections.js';
import { t } from '../../../render/player-text.js';
import { sharedView, setSharedView } from '../../../session/shared-view.js';
import { holdAsks, askStands } from '../../armed-ask.js';
import { uiIron } from '../../../render/ui-skin.js';
import { groupOf, inGroup } from './iron-kinds.js';
import { partTypeOf } from './mold-door.js';
import { ironOn } from './iron-words.js';
import { catShown } from '../kind-row.js';
import { storeWords } from '../../intent-words.js';
import { storeDoor } from '../../open-chest.js';
import { pickWords } from './rare-picks.js';
import { isSalvage, salvageLine } from '../../salvage-words.js';
import { salvages } from '../../../session/salvage.js';

const SCRATCH = new WeakMap();
const CAT_IDS = new Set(BAG_CATS.map(([id]) => id));
const SORT_IDS = new Set(BAG_SORTS.map(([id]) => id));

/** This character's Inventory scratch (made on first use). */
export function scratchOf(cs) {
  let s = SCRATCH.get(cs);
  if (!s) {
    s = holdAsks('inventory', { tab: 'bag', query: '', sel: new Set(), cursor: null, anchor: null, base: null, menu: null, menuOwner: null, confirm: null, planCopy: null, slot: null,
      /* the Item Details window (?ui=iron, item-acts.js): the Rare or the worn slot it is open on, its question, the whole table shown, what it opens on next */
      piece: null, worn: null, ask: null, wide: false, itNext: null, look: null, atStore: null,
      pending: false, wearing: null, msg: '', msgAt: null, shownNew: new Set(), press: null, pressed: false, touch: false,
      /* the Trait piece whose Sell has said its price once (doll.js patchPieceFits): the next press sells it; and the piece and hero whose
         Give has asked once (piece-give.js giveKey): the next press gives it */
      sellPiece: null, givePiece: null,
      /* Carry over's page (carry.js): the piece it is open on, the base picked, the piece once carried, where the hand goes after a repaint, and whether Item Details opened it */
      carry: null, carryTo: null, carryDone: null, carryHand: null, carryFrom: null, carryItem: false,
      /* Upgrade Bag's question (store-row.js) */
      bagAsk: null }, { confirm: null, planCopy: null, sellPiece: null, givePiece: null, bundleArm: null, bagAsk: null, ask: null },
      /* what Item Details is open on: no question, so it stands as long as the Inventory does (review H113: a Rare shut itself after 30 seconds). In the new
         interface a slot's list goes the same way: it lay over the bag of the next visit (review 2026-12-23 H175) */
      /* ...and so does Carry over's page: the slot went without it, so the next visit stood on a page whose Back did nothing (a player, 2026-12-25) */
      { piece: null, worn: null, carry: null, carryTo: null, carryDone: null, carryHand: null, carryFrom: null, carryItem: false, ...(ironOn() ? { slot: null } : {}) });
    SCRATCH.set(cs, s);
  }
  return s;
}

/** The remembered category, sort and Advanced view (residue `bagView`, one for every hero), falling back to All / Type / off. */
export function prefsOf(cs) {
  const v = sharedView(cs, 'bagView');
  return { cat: v && CAT_IDS.has(v.cat) ? v.cat : 'all', sort: v && SORT_IDS.has(v.sort) ? v.sort : 'type', advanced: !!(v && v.advanced === true) };
}

/** Write one remembered preference, keeping the others. */
export function setPref(cs, key, value) {
  const p = prefsOf(cs);
  p[key] = value;
  if (!p.advanced) delete p.advanced;
  setSharedView(cs, 'bagView', p);
}

/** The "new" marks (residue `bagSeen`); null when this character has never had any. */
export function seenOf(cs) {
  const r = cs && cs.record && cs.record.residue;
  return r && r.bagSeen && typeof r.bagSeen === 'object' ? r.bagSeen : null;
}

/** Everything the Inventory draws for this character, read once per paint. */
export function stateOf(ctx) {
  const cs = ctx.character;
  const items = bagOf(cs);
  const shop = shopOf(cs);
  const sc = scratchOf(cs);
  const list = items || [];
  /* a remembered Junk pick with no junk left reads All (bag-model.js catShown); setPref writes from prefsOf, never from this */
  const saved = prefsOf(cs), prefs = Object.assign({}, saved, { cat: catShown(saved.cat, list) });
  /* A character with no marks yet starts with everything already in the bag seen:
     "new" means new since the player last looked, not "never marked". */
  const stored = seenOf(cs);
  const seen = stored || Object.fromEntries(list.map((r) => [r.id, [r.qty, 0]]));
  /* the new interface's five tabs (?ui=iron, iron-kinds.js): the remembered kind opens its group */
  const group = uiIron(ctx.doc) ? groupOf(prefs.cat) : null;
  const shown = view(group ? list.filter((r) => inGroup(r.id, group)) : list, { cat: group ? 'all' : prefs.cat, query: sc.query, sort: prefs.sort, bids: shop ? shop.bids : null, seen, also: partTypeOf });
  const rules = rulesOf(cs), eq = equipmentOf(cs) || {}, upgrade = upgradeOf(cs);
  /* what no bulk press takes: this hero's upgrades and what another hero of the company has a use for (loot-for.js wantedOf, as Sell spare
     gear; blind player 2026-12-22: Select outgrown took two mates' upgrades) */
  const wanted = wantedOf(cs, list, [cs, ...(typeof ctx.peers === 'function' ? ctx.peers() : [])]);
  return { cs, account: ctx.account || null, items: list, loaded: !!items, cap: bagCapOf(cs), gold: goldOf(cs), rules, shop, eq,
    bar: settingsOf(cs), prefs, group, sc, seen, unmarked: !stored, shown, qty: new Map(list.map((r) => [r.id, r.qty])),
    /* What "Equip upgrades" would put on (src/shell/upgrade-plan.js), from the same server sections. */
    upgrade, wanted,
    /* What "Select outgrown" selects (bag-model.js outgrownIds, Rares in): read off the server's bag, worn set and rules; never a locked stack. */
    outgrown: outgrownIds(list, eq, rules, { wanted }).filter((id) => !(rules && rules.locked.has(id))),
    /* the window manager, for a press that is a link (Cook: the job's row in the Work window, bury.js) */
    /* the Storage window open beside it in town (?ui=iron, ../../open-chest.js): a press on the bag puts the item in (store-side.js) */
    door: group ? storeDoor() : null,
    wm: ctx.wm || null, refresh: typeof ctx.refresh === 'function' ? ctx.refresh : null };
}

/** This hunt's pickups: the server's hunt loot, else the analyzer's loot list, else null. */
export function huntLoot(cs) {
  const l = huntLootOf(cs);
  if (l) return l;
  const a = analyzerOf(cs);
  return a ? a.hero.loot.map((x) => ({ item: x.item, count: x.count })) : null;
}

/** Why Eat is off for `id`, or '' (the press goes and the server answers): the engine's own refusal (eat.js
    already_full) for a food that brings no buff while the server's HP is at its max. An unknown HP never blocks. */
export function eatBlock(cs, id) {
  const b = ITEMS[id] && ITEMS[id].buff;
  if (b && typeof b === 'object' && typeof b.type === 'string') return '';
  const v = heroVitalsOf(cs);
  return Number.isFinite(v.hp) && Number.isFinite(v.hpMax) && v.hpMax > 0 && v.hp >= v.hpMax ? REFUSAL_WORDS.already_full : '';
}

/** Equip's word for `id` in `slot`: Confirm while its ask about the other hand stands (actions.js wear), on the line it was asked on. */
export const equipWord = (sc, slot, id) => t(sc && askStands(sc, handsKey(slot, id)) ? 'controls.sure' : 'controls.equip');
/** The ask a two-handed swap makes: this stack, into this slot. */
export const handsKey = (slot, id) => 'hands:' + slot + ':' + id;

/** Is `id` a hero's own food no slot of the server's bar spends (a Shop food spends the hero's own version of it) while one of them buys the store's food of that kind? */
export function foodToBar(st, id) {
  const c = CONSUMABLES[id];
  return !!(c && c.source === 'own' && st.bar && barIndexOf(st.cs, id) < 0 && !st.bar.slots.some((s) => !s.empty && s.enabled && ownVersionOf(s.action.id) === id) && st.bar.slots.some((s) => !s.empty && s.enabled
    && s.action.type === 'consume' && CONSUMABLES[s.action.id] && CONSUMABLES[s.action.id].source === 'store' && CONSUMABLES[s.action.id].kind === c.kind));
}

/** A copy of the very piece the hero wears where it would go (bag-model.js equipSlotFor: a second ring beside the first is no copy):
    Equip would change nothing (blind playthrough 2026-12-13, C1-F18). Pure. */
export function sameAsWorn(st, id) {
  const s = id ? equipSlotFor(id, st.eq || {}) : null;
  return !!s && !!st.eq && st.eq[s] === id;
}

/** Worn in the ammo slot and not yet: a shot a weapon looses, or a whetstone a blade is honed with (core/ammo.js honeOf; a hunt-drops playtest at
    Level 16: a Whetstone had no Equip). Pure. */
export const loadsAmmo = (st, id) => (barKind(id) === 'ammo' || honeOf({ ammo: id }, ITEMS) === id) && !!st.eq && st.eq.ammo !== id;

/** The one primary action for a stack: [verb, label], or null. */
export function primaryOf(st, id) {
  if (!id || !st.qty.has(id)) return null;
  const k = kindOf(id);
  /* a press that has asked about the other hand reads its answer (actions.js wear; QA pass 10 F4: it still said Equip over the ask); a copy
     of the worn piece leads with Sell, or nothing, never an Equip that changes nothing (sameAsWorn) */
  if (k === 'gear' && !sameAsWorn(st, id)) { const s = equipSlotFor(id, st.eq); return s ? ['equip', equipWord(st.sc, s, id)] : null; }
  /* a food the bar never names while it buys the store's (fast-forward playtest 2026-12-06: 400 Cooked Shark carried 26 h, 3,111 store
     Lobster eaten): Put on the bar, in front of that store slot (bar-assign.js); Eat stays in the menu */
  if (k === 'food') return foodToBar(st, id) ? ['bar', t('prep.put_on_bar')] : ['eat', t('bar.verb_eat')];
  /* ammo a weapon looses is LOADED (worn in the quiver: the bar's "loaded" shot spends it), never a slot of its own (the same playtest: 2,000
     Mithril Arrows offered only "Put on the bar", Bronze still loaded) */
  if (loadsAmmo(st, id)) return ['equip', equipWord(st.sc, 'ammo', id)];
  if (barKind(id) && st.bar && barIndexOf(st.cs, id) < 0) return ['bar', t('prep.put_on_bar')];
  /* a named fuel burns alone in the Great Hearth (bury.js burnNamed) */
  if (namedFuelOf(id)) return ['hearth', t('hearth.burn')];
  /* a ground's cache opens in town, its panel under the line (cache.js) */
  if (cacheGroundOf(id)) return ['cache', t('bag.open_cache')];
  /* an outfit's bundle is USED (QA gate 2026-11-17: the strip offered only Sell for the Key Warden); once the server says the hero owns the
     outfit, the bundle is kept to sell or trade and Sell is its press */
  if (bundleOutfitOf(id) && !bundleUseBlock(st.cs, id)) return ['use', t('controls.use')];
  /* a raw food a Cooking job takes: Cook opens that job in the Work window (bury.js; no bench since 09 4.17) */
  if (cookOf(id)) return ['cook', cookOf(id).name];
  if (st.shop && st.shop.bids.has(id) && !(st.rules && st.rules.locked.has(id))) return ['sell', t('controls.sell')];
  return null;
}

/** What the category's Sell all names: the stacks shown, never one a hero of the company has a use for (stateOf `wanted`, as Select outgrown)
    nor a Hearth Chest's find (bag-model.js soldByHand). */
export function sellCatIds(st) {
  return st.shown.map((r) => r.id).filter((id) => !st.wanted.has(id) && !soldByHand(id));
}

/**
 * A confirmation for selling `ids` whole: { label, plan } (the server's bids,
 * locked stacks kept; `rares` the Rares picked with them, rare-picks.js rarePlan), or null when nothing could be sold.
 */
export function confirmFor(st, ids, label, rares = null) {
  if (!st.shop) return null;
  const plan = sellPlan(st.items, ids, saleTerms(st.rules, st.shop));
  return { label, plan, rares, empty: !plan.lines.length && !(rares && rares.list.length) };
}

/** The words for the bag's question `c` (confirmFor): the question, then what is kept and why, the store's day as the server last stated it. */
export function confirmWords(st, c) {
  const p = c.plan, day = st.shop && st.shop.store;
  const n = p.lines.length, picked = c.rares || { list: [], unpriced: 0, over: 0 };
  const lines = [];
  if (c.empty) lines.push(p.kept.length || (picked.locked || []).length ? t('satchel.all_selected_are_locked_nothing_sold') : p.short.length ? storeWords(day) : picked.over ? REFUSAL_WORDS.sell_day_cap : t('satchel.no_shop_price_yet'));
  else if (picked.list.length) lines.push(t(!n && isSalvage(st.cs, picked.list) ? 'salvage.ask' : 'satchel.sell', { itemName: pickWords(n, picked.list), item: pickWords(n, picked.list) }));
  else lines.push(t('satchel.sell', { itemName: n === 1 ? itemName(p.lines[0].item) + ' ×' + p.lines[0].qty : t('satchel.stacks', { n }) }));
  if (p.kept.length) lines.push(t('satchel.locked_stacks_are_kept', { count: p.kept.length, kept: p.kept.length }));
  if (!c.empty && picked.locked && picked.locked.length) lines.push(REFUSAL_WORDS.item_locked + ': ' + pickWords(0, picked.locked));
  if (p.unpriced.length) lines.push(t('satchel.stacks_have_no_shop_price_and_stays', { count: p.unpriced.length, unpriced: p.unpriced.length }));
  if (picked.unpriced) lines.push(t('bag.rares_unpriced', { count: picked.unpriced }));
  if (!c.empty && picked.over) lines.push(REFUSAL_WORDS.sell_day_cap);
  /* the Rares in it that salvage: which, when the rest is sold, then their parts and how far the next second Trait is */
  const salv = c.empty ? [] : picked.list.filter((p) => salvages(st.cs, p)), sold = n + picked.list.length - salv.length;
  if (salv.length) lines.push((sold ? t('salvage.also', { what: pickWords(0, salv) }) + '. ' : '') + salvageLine(st.cs, salv) + '.');
  if (!c.empty && buybackNote(sold)) lines.push(buybackNote(sold));
  /* a Rare in the sale is said before the press (never sold unasked, Tyler 2026-10-14), and so is what one sale's 64 stacks leave (audit F18) */
  const rares = c.empty ? 0 : p.lines.filter((l) => isRareOnly(l.item)).length;
  /* ...and a chest's super-rare (the Key Warden bundle, chests.js CHEST_OUTFITS), named so a 0.2% find is never sold on one glance */
  const supers = c.empty ? 0 : p.lines.filter((l) => isSuperRare(l.item)).length;
  const labels = [supers ? t('bag.confirm_super_rares', { count: supers }) : '', rares ? t('bag.confirm_rares', { count: rares }) : '',
    p.more ? t('bag.confirm_remaining', { count: p.more }) : ''].filter(Boolean);
  if (labels.length) lines.push(labels.join(', '));
  /* the stacks the store's day cut */
  if (!c.empty && p.short.length) lines.push(storeWords(day));
  return lines;
}
