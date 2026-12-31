// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/item-facts.js — WHAT THE ITEM DETAILS WINDOW IS OPEN ON, AND ITS FACTS IN WORDS (?ui=iron; iron-item.js draws them).
//
//   subjectOf(st)            { key, id, piece, slot, qty, same } | null: a free Rare (sc.piece; `same`: it and its copies, the cell's own last), a worn piece (sc.worn, its slot) or the picked stack
//   settleNext(st)           the item left the bag: its slot, the one after it, or none is picked (afterIt says which)
//   typeWords(id, piece)     what it is: "Heavy Body Armor", "Two-Handed Staff", "Food"
//   statsOf(id, piece)       Map stat key -> number, every number a piece gives, as the Rare `piece` or plain
//   statName(key)            its name, never shortened                            statText(key, v, signed)   its number
//   effectsOf(id)            [[label, value]] of a stack that is no gear          heroRows(st, item)          item-verdicts.js rows, viewed hero's marked
//   huntHold(row, id, piece) why this hero may not change into it now, as { why, town } or null (gear-gate.js huntSwapRefusal's rule, in two words)
// Display only: every number is the catalogue's or the server's section, and every press is judged again by the server.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../../data/items.js';
import { DRINK_ITEMS } from '../../../data/drinks.js';
import { CACHE, cacheGroundOf } from '../../../data/ground-caches.js';
import { isRune } from '../../../data/runes.js';
import { dec } from '../../../data/lang.js';
import { MINUS, whole, shortTime } from '../../../render/format.js';
import { mealPct } from '../../../core/hunt/amount.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/details.js';
import { freePiecesOf, waitingPiecesOf, wornPieceOf } from '../../../session/piece-sections.js';
import { perkFacts } from '../../supply-says.js';
import { kindWords } from '../../item-lore.js';
import { imbueOfItem, imbueEffect, imbueHours, imbueSlotOf, imbueWornFrom } from '../../imbue-words.js';
import { kindOf, statLines, namedFuelOf, isRemains, cookOf } from '../../bag-model.js';
import { pieceName, standingWord } from '../../piece-words.js';
import { itemName, skillName } from '../../widgets/bits.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';
import { huntGear, huntBase, huntOps, huntPendingSlots, huntSwapRefusal, signatureInWay } from '../../gear-gate.js';
import { rowsFor } from '../../item-verdicts.js';
import { statName, statText } from '../../stat-names.js';
import { roleName } from '../../role-name.js';
import { bundleOutfitOf } from './outfit-bundle.js';
import { selectedIds } from './selection.js';
import { rareShown, pickedRares, copiesOf } from './rare-picks.js';

/* ── the subject ── */

export function subjectOf(st) {
  const { sc } = st;
  if (sc.carry || (sc.tab !== 'bag' && !sc.worn)) return null;
  if (sc.picking && pickedRares(st).cells) return null;   // a selection with Rares in it is the bar's
  if (sc.piece) {
    const free = freePiecesOf(st.cs), piece = free.concat(waitingPiecesOf(st.cs)).find((p) => p.id === sc.piece);
    return piece ? { key: 'rare:' + piece.id, id: piece.base, piece, slot: null, qty: 1, same: piece.forge ? [piece] : copiesOf(free, piece) } : null;
  }
  if (sc.worn) {
    const id = st.eq[sc.worn];
    return id ? { key: 'worn:' + sc.worn, id, piece: wornPieceOf(st.cs, sc.worn), slot: sc.worn, qty: 1 } : null;
  }
  const id = sc.menu ? sc.menu.was : sc.cursor;   // a stack's menu stands alone: Item Details never opens under it with the same presses
  if (st.door && sc.look !== id) return null;   // beside Storage a press moves the item: its menu opens this (store-side.js)
  return id && !sc.picking && st.qty.has(id) && selectedIds(sc, st.items).length < 2 ? { key: id, id, piece: null, slot: null, qty: st.qty.get(id) } : null;
}

/** Handed to another hero or a friend: afterIt's `worn` for no slot in view, so the window shuts. A neighbor picked in its place set its own press, often
    Equip, under the hand that had just pressed Give (new-player review 2026-12-23). */
export const HANDED = Object.freeze({ slot: null });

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
const WEAPON = (it) => (it.weaponType === 'magic' ? (['grimoire', 'spirit_blades'].includes(it.discipline) ? it.discipline : it.discipline !== 'restoration' ? 'wand' : it.twoHanded ? 'staff' : 'censer')
  : it.weaponType === 'ranged' ? (it.discipline === 'crossbow' || it.discipline === 'javelin' ? it.discipline : 'ranged') : it.discipline === 'scythe' ? 'scythe' : it.weaponType);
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
export { statName, statText };
export const statsOf = (id, piece = null) => new Map(id ? statLines(id, piece).map((s) => [s.key, s.value]) : []);
/** A meal's bonus as a hunt really lands it (amount.js mealPct): a damage or defense meal moves less than the number on its row. */
const buffText = (b) => { const real = mealPct(b.type, b.magnitude); return (b.type === 'defense' ? MINUS : '+') + dec(real === null ? b.magnitude : Math.round(real * 10) / 10) + '%'; };
/** `bare`: without a crafted supply's own effect, for a window that gives it a section (./iron-item.js). */
export function effectsOf(id, bare = false) {
  const it = ITEMS[id] || {}, out = [], dr = DRINK_ITEMS[id], imb = imbueOfItem(id);
  if (it.heals > 0) out.push([t('details.restores_health'), whole(it.heals)]);
  if (dr) out.push([t('details.restores_mana'), whole(dr.mana)]);
  if (it.buff && it.buff.magnitude) out.push([t('details.buff_' + it.buff.type), buffText(it.buff)], [t('details.buff_time'), shortTime(it.buff.durationMs)]);
  if (!bare) out.push(...perkFacts(id));   // a crafted supply's own effect in a hunt (../../supply-says.js)
  if (imb) out.push([t('details.effect'), imbueEffect(imb)], ...(imbueWornFrom(imb) > 1 ? [[t('details.need_level'), whole(imbueWornFrom(imb))]] : []), [t('details.imbue_slot'), EQUIP_SLOT_META[imbueSlotOf(imb)].label], [t('details.imbue_hours'), t('details.imbue_hours_v', { hours: imbueHours() })]);
  if (cacheGroundOf(id)) out.push([t('details.cache_shown'), whole(CACHE.offers)], [t('details.cache_kept'), '1']);
  return out.filter((r) => r[1]);
}

/** Is it put on a hero? Ammo is; a rune never is, a spell on the Action Bar spends it, so it has no comparison and no Equip (gear check 2026-12-23). */
export const isWorn = (id) => !!(ITEMS[id] || {}).slot && !isRune(ITEMS[id]);

/* ── the heroes ── */
export function heroRows(st, sub) {
  const all = st.account && typeof st.account.characters === 'function' ? st.account.characters() : [st.cs];
  return rowsFor(sub.piece || sub.id, all, sub.slot ? { hero: st.cs.slot, slot: sub.slot } : null);
}
/** What a Different Build comes to: the role it makes of the hero, or the weapon it takes off. */
export const roleWords = (r) => (r.role ? t('details.role_to', { role: roleName(r.role) }) : t('details.removes', { item: r.off ? itemName(r.off.id) : '' }));

const HOLDS = Object.freeze({ hunt_role: 'details.why_role', two_handed: 'details.why_role', hunt_weapon_type: 'details.why_weapon', hunt_ammo: 'details.why_ammo', hunt_take_off: null });
export function huntHold(row, id, piece) {
  const { cs } = row.hero, by = signatureInWay(cs, id ? piece : null, row.slot);
  if (by) return { why: t('details.why_signature', { item: pieceName(by) }), town: false };
  if (!huntGear(cs)) return null;
  const base = huntBase(cs), r = huntSwapRefusal(base, id ? huntOps(row.slot, id, base, piece ? piece.id : null) : { [row.slot]: null }, huntPendingSlots(cs));
  if (!r || r.error === 'no_change') return null;
  if (r.error === 'equip_pending') return { why: t('details.why_pending'), town: false };
  if (r.error === 'hunt_vitals') return { why: t(r.lost === 'mana' ? 'details.why_mana' : 'details.why_health'), town: true };
  const key = id && r.error === 'hunt_take_off' ? HOLDS.hunt_role : HOLDS[r.error];   // a shield over a two-handed weapon takes the weapon off
  return { why: key ? t(key) : '', town: true };
}

/** A worn piece (item-verdicts.js `worn`) by its name. */
export const wornName = (x) => (x.piece ? pieceName({ base: x.id, signature: x.signature }) : itemName(x.id));

/** A skill's name in a requirement ("Magic"). */
export const skillWord = (id) => skillName(id);
