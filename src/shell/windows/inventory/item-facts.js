// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/item-facts.js — WHAT THE ITEM DETAILS WINDOW IS OPEN ON, AND ITS FACTS IN WORDS (?ui=iron; iron-item.js draws them).
//
//   subjectOf(st)            { key, id, piece, slot, qty } | null: a free Rare (sc.piece), a worn piece (sc.worn, its slot) or the picked stack
//   rareShown(st)            the free Rares the open tab shows, as the bag draws them (iron.js): { all, n, list }
//   settleNext(st)           the item left the bag: its slot, the one after it, or none is picked (afterIt says which)
//   typeWords(id, piece)     what it is: "Heavy Body Armor", "Two-Handed Staff", "Food"
//   statsOf(id)              Map stat key -> number, every number a piece gives
//   statName(key, short)     its name; `short`: for a hero's one line            statText(key, v, signed)   its number
//   effectsOf(id, level)     [[label, value]] of a stack that is no gear          heroRows(st, item)          item-verdicts.js rows, viewed hero's marked
//   huntHold(row, id, piece) why this hero may not change into it now, as { why, town } or null (gear-gate.js huntSwapRefusal's rule, in two words)
// Display only: every number is the catalogue's or the server's section, and every press is judged again by the server.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../../data/items.js';
import { DRINK_ITEMS } from '../../../data/drinks.js';
import { CACHE, cacheGroundOf } from '../../../data/ground-caches.js';
import { imbueBandOf } from '../../../data/imbue-rules.js';
import { dec } from '../../../data/lang.js';
import { whole, MINUS, shortTime } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/details.js';
import { freePiecesOf, piecesOf, wornPieceOf } from '../../../session/piece-sections.js';
import { kindWords } from '../../item-lore.js';
import { imbueOfItem, imbueEffect, imbueHours, imbueSlotOf } from '../../imbue-words.js';
import { kindOf, statLines, baneKindName, namedFuelOf, isRemains, cookOf } from '../../bag-model.js';
import { pieceName, standingWord } from '../../piece-words.js';
import { itemName, skillName } from '../../widgets/bits.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';
import { gearLocked, huntGear, huntBase, huntOps, huntPendingSlots, huntSwapRefusal } from '../../gear-gate.js';
import { itemOf, heroFacts, verdictsFor } from '../../item-verdicts.js';
import { bundleOutfitOf } from './outfit-bundle.js';
import { selectedIds } from './selection.js';
import { stackPieces } from './doll.js';

/* ── the subject ── */

/** The free Rares the open tab shows (All and Gear), by name when a search is on: they stand in the bag's grid, before the stacks. */
export function rareShown(st) {
  const { list, n } = stackPieces(piecesOf(st.cs) ? freePiecesOf(st.cs) : []);
  const q = st.sc.query.trim().toLowerCase(), on = st.group === 'all' || st.group === 'gear';
  return { all: list.length, n, list: on ? list.filter((p) => !q || (standingWord(p) + ' ' + pieceName(p) + ' ' + itemName(p.base)).toLowerCase().includes(q)) : [] };
}

export function subjectOf(st) {
  const { sc } = st;
  if (sc.carry || (sc.tab !== 'bag' && !sc.worn)) return null;
  if (sc.piece) {
    const piece = freePiecesOf(st.cs).find((p) => p.id === sc.piece);
    return piece ? { key: 'rare:' + piece.id, id: piece.base, piece, slot: null, qty: 1 } : null;
  }
  if (sc.worn) {
    const id = st.eq[sc.worn];
    return id ? { key: 'worn:' + sc.worn, id, piece: wornPieceOf(st.cs, sc.worn), slot: sc.worn, qty: 1 } : null;
  }
  const id = sc.cursor;
  if (st.door && sc.look !== id) return null;   // beside Storage a press moves the item: its menu opens this (store-side.js)
  return id && !sc.picking && st.qty.has(id) && selectedIds(sc, st.items).length < 2 ? { key: id, id, piece: null, slot: null, qty: st.qty.get(id) } : null;
}

/** Before an action that takes `sub` out of the bag: what is picked once it is gone. A piece put on is followed, never swapped for its neighbor (H79:
    the window read as if the neighbor had been put on): `worn` { slot } is where it goes, the slot null on a hero not in view. */
export function afterIt(st, sub, worn = null) {
  if (worn) { st.sc.itNext = { was: sub.key, worn: worn.slot, id: sub.id, piece: sub.piece ? sub.piece.id : null, to: null }; return; }
  const all = rareShown(st).list.map((p) => 'rare:' + p.id).concat(st.shown.map((r) => r.id)), i = all.indexOf(sub.key);
  st.sc.itNext = { was: sub.key, worn: null, to: all[i + 1] || all[i - 1] || null };
}

export function settleNext(st) {
  const { sc } = st, n = sc.itNext;
  if (!n || subjectOf(st)) return;
  const was = sc.piece ? 'rare:' + sc.piece : sc.worn ? 'worn:' + sc.worn : sc.cursor;
  sc.itNext = null;
  if (was !== n.was) return;
  sc.piece = null; sc.worn = null; sc.cursor = null;
  if (st.door) return;
  /* on: its slot's piece. On its way in a hunt, or on another hero: the window shuts, and the answer stands on the Inventory's line */
  const on = n.worn ? wornPieceOf(st.cs, n.worn) : null;
  if (n.worn && st.eq[n.worn] === n.id && (on ? on.id : null) === n.piece) sc.worn = n.worn;
  else if (n.to && n.to.startsWith('rare:')) sc.piece = n.to.slice(5);
  else sc.cursor = n.to;
  /* shut: the answer is the Inventory's from here, or the next item opened would carry it */
  if (!subjectOf(st) && sc.msgAt === 'item') sc.msgAt = null;
}

/* ── what it is ── */
const WEAPON = (it) => (it.weaponType === 'magic' ? (it.discipline !== 'restoration' ? 'wand' : it.twoHanded ? 'staff' : 'censer')
  : it.weaponType === 'ranged' ? (it.twoHanded ? 'ranged' : 'crossbow') : it.weaponType);
export function typeWords(id, piece) {
  const it = ITEMS[id];
  if (!it) return kindWords(id, piece);
  if (it.slot === 'weapon') return t(it.twoHanded ? 'details.kind_two' : 'details.kind_one', { kind: t('details.weapon_' + WEAPON(it)) });
  if (it.slot === 'shield') return t(it.offhand === 'spellbook' ? 'details.off_spellbook' : 'details.off_shield');
  if (it.slot === 'ammo') return t(/_rune$/.test(id) ? 'item.kind_rune' : it.reqSkill === 'melee' ? 'item.kind_whetstone' : 'item.kind_ammo');
  if (it.slot) {
    const slot = t('details.slot_' + it.slot);
    return ['plate', 'leather', 'cloth'].includes(it.armourClass) ? t('details.weight_' + it.armourClass, { slot }) : slot;
  }
  if (DRINK_ITEMS[id]) return t('details.kind_drink');
  if (cacheGroundOf(id)) return t('details.kind_cache');
  if (bundleOutfitOf(id)) return t('details.kind_outfit');
  if (imbueOfItem(id)) return t('details.kind_imbue');
  if (namedFuelOf(id)) return t('details.kind_fuel');
  if (isRemains(id)) return t('details.kind_remains');
  if (cookOf(id)) return t('details.kind_raw');
  return kindOf(id) === 'food' ? t('details.kind_food') : kindWords(id, piece);
}

/* ── its numbers ── */
const NAMES = Object.freeze({ defB: 'satchel.defense', atkB: 'bag.iv_attack', strB: 'bag.iv_strength', rangeAtkB: 'bag.iv_ranged', rangeStrB: 'bag.iv_ranged_str', magicAtkB: 'bag.iv_magic', magicStrB: 'bag.iv_magic_str',
  critB: 'details.crit_chance', steadyPm: 'details.damage_reduction', meleePlus: 'bag.stat_melee_plus', rangedPlus: 'bag.stat_ranged_plus', magicPlus: 'bag.stat_magic_plus', defensePlus: 'bag.stat_defense_plus', hp: 'details.hp', mana: 'details.mana' });
const SHORT = Object.freeze({ rangeAtkB: 'details.short_ranged_attack', rangeStrB: 'details.short_ranged_strength', magicAtkB: 'details.short_magic_attack', magicStrB: 'details.short_magic_strength', critB: 'details.short_crit', steadyPm: 'details.short_reduction', hp: 'details.short_health', mana: 'details.short_mana' });

export const statsOf = (id) => new Map(id ? statLines(id).map((s) => [s.key, s.value]) : []);
export function statName(key, short) {
  const [k, kind] = key.split('.');
  if (k === 'resistPm') return t('bag.iv_resist', { element: t('monster.el_' + kind) });
  if (k === 'bane') return t('item.stat_bane', { kind: baneKindName(kind) });
  return t((short && SHORT[k]) || NAMES[k]);
}
/** "+4", "−1.5%"; a resistance is damage not taken, so more of it reads as less. */
export function statText(key, v) {
  const k = key.split('.')[0], up = k === 'resistPm' ? v < 0 : v > 0, n = Math.abs(v);
  return (up ? '+' : MINUS) + (k === 'critB' || k === 'bane' ? dec(Math.round(n * 1000) / 10) + '%' : k === 'steadyPm' || k === 'resistPm' ? dec(n / 10) + '%' : whole(n));
}

export function effectsOf(id, level) {
  const it = ITEMS[id] || {}, out = [], dr = DRINK_ITEMS[id], imb = imbueOfItem(id);
  if (it.heals > 0) out.push([t('details.restores_health'), whole(it.heals)]);
  if (dr) out.push([t('details.restores_mana'), whole(dr.mana)]);
  if (it.buff && it.buff.magnitude) out.push([t('details.buff_' + it.buff.type), '+' + dec(it.buff.magnitude) + '%'], [t('details.buff_time'), shortTime(it.buff.durationMs)]);
  if (imb) out.push([t('details.effect'), imbueEffect(imb, imbueBandOf(imb), level)], [t('details.imbue_slot'), EQUIP_SLOT_META[imbueSlotOf(imb)].label], [t('details.imbue_hours'), t('details.imbue_hours_v', { hours: imbueHours() })]);
  if (cacheGroundOf(id)) out.push([t('details.cache_shown'), whole(CACHE.offers)], [t('details.cache_kept'), '1']);
  return out.filter((r) => r[1]);
}

/* ── the heroes ── */
export function heroRows(st, sub) {
  const all = st.account && typeof st.account.characters === 'function' ? st.account.characters() : [st.cs];
  const item = itemOf(sub.piece || sub.id, sub.slot ? { hero: st.cs.slot, slot: sub.slot } : null);
  return verdictsFor(item, all.filter((c) => c && c.status !== 'closed').sort((a, b) => a.slot - b.slot).map(heroFacts));
}

const HOLDS = Object.freeze({ hunt_role: 'details.why_role', two_handed: 'details.why_role', hunt_weapon_type: 'details.why_weapon', hunt_ammo: 'details.why_ammo', hunt_take_off: null });
export function huntHold(row, id, piece) {
  const { cs } = row.hero;
  if (!gearLocked(cs)) return null;
  if (!huntGear(cs)) return { why: t('details.why_training'), town: false };
  const base = huntBase(cs), r = huntSwapRefusal(base, id ? huntOps(row.slot, id, base, piece ? piece.id : null) : { [row.slot]: null }, huntPendingSlots(cs));
  if (!r || r.error === 'no_change') return null;
  if (r.error === 'equip_pending') return { why: t('details.why_pending'), town: false };
  if (r.error === 'hunt_vitals') return { why: t(r.lost === 'mana' ? 'details.why_mana' : 'details.why_health'), town: true };
  const key = id && r.error === 'hunt_take_off' ? HOLDS.hunt_role : HOLDS[r.error];   // a shield over a two-handed weapon takes the weapon off
  return { why: key ? t(key) : '', town: true };
}

/** A skill's name in a requirement ("Magic"). */
export const skillWord = (id) => skillName(id);
