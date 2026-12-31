// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-prep/loadout-bar.js — A LOADOUT'S ACTION BAR AND GEAR (?ui=iron; the owner's leftover screens, 2026-12-22).
//
// The bar is the copy's twenty slots in the approved action bar's own groups (../../bar-groups.js): Supplies, then the hero's two ability groups. A
// tile opens Configure Action and drags, both by ./grid.js: a supply among the supplies, an ability anywhere in the two ability groups, which share one
// priority order; an empty tile stands for the next free slot. The gear is
// fourteen sockets, a gold corner on each piece Equip Loadout would change. Every count is the server's; nothing here sends.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/annex.js';
import '../../../data/text/late/ironhud.js';
import { ATTACK_KINDS } from '../../../data/condition-metrics.js';
import { isUltimate } from '../../../data/abilities.js';
import { CONSUMABLES } from '../../../data/consumables.js';
import { ABILITY_ART, ABILITY_DIR } from '../../../data/item-art.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';
import { bagOf, bankOf, equipmentOf, skillsOf, skillLevelsOf, usableOf } from '../../../session/item-sections.js';
import { levelOf } from '../../../session/character-sections.js';
import { pieceById, wornPieceOf } from '../../../session/piece-sections.js';
import { IK } from '../../../render/iron-kit.js';
import { cls, markup } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { actionName } from '../../action-facts.js';
import { barGroups, freeAfter, groupOffers } from '../../bar-groups.js';
import { castOf } from '../../cast-facts.js';
import { pieceName } from '../../piece-words.js';
import { actionIconHtml, itemIconHtml, itemName } from '../../widgets/bits.js';
import { KIND_NAME, foodTipHtml, whereRows } from '../../widgets/iron-supplies.js';
import { emptyTipHtml, whenRows } from '../../widgets/iron-waits.js';
import { slotNumbers } from '../../widgets/iron-slots.js';
import { abilitySub, hintHtml, saysHtml } from '../../ability-says.js';
import { gem } from '../character/iron-parts.js';
import { showHtml, showTip, tipHtml } from '../item-tip.js';

const SUPPLY_COLS = 3, ABILITY_COLS = 5, ROWS = 2;
/** The sockets in the order a hero is dressed: the hands, the armor, the jewelry. */
export const GEAR = Object.freeze(['weapon', 'shield', 'ammo', 'helmet', 'body', 'pants', 'boots', 'gloves', 'belt', 'cape', 'necklace', 'earrings', 'ring1', 'ring2']);

/* ── THE GEAR ── */

/** What each socket of a loadout holds: { slot: { id, piece, gone } }. `worn`: the hero's own gear on now, else the loadout's saved row. */
export function gearOfLoadout(cs, p, worn) {
  const eq = worn ? equipmentOf(cs) || {} : p.gear, out = /** @type {Record<string, { id: string, piece: any, gone: boolean }>} */ ({});
  for (const slot of GEAR) {
    if (!eq[slot]) continue;
    out[slot] = { id: eq[slot], piece: worn ? wornPieceOf(cs, slot) : p.pieces && p.pieces[slot] ? pieceById(cs, p.pieces[slot]) : null, gone: !worn && p.gone.includes(slot) };
  }
  return out;
}
const keyOf = (g) => (g ? g.id + ':' + (g.piece ? g.piece.id : '') : '');
/** Is what is worn not what the loadout saved, a Rare over the plain item of its name included? */
export const differs = (gear, now) => GEAR.some((slot) => keyOf(gear[slot]) !== keyOf(now[slot]));
/* a slot saved with the plain item keeps a Rare of that name on: the server compares the names there (1074-setup-pieces.sql hr_hunt_preset_apply) */
const isOn = (g, now) => keyOf(g) === keyOf(now) || (!!g && !!now && !g.piece && !g.gone && g.id === now.id);
/** A saved loadout's gear with its two rings on the hands they go on: a ring fits either, so the pair is read the other way round when that leaves
    more hands as they are. The server puts them on by the same rule (1813-setup-ring-hands.sql hr_hunt_preset_apply). */
export function onHands(gear, now) {
  const turned = { ...gear, ring1: gear.ring2, ring2: gear.ring1 }, same = (g) => ['ring1', 'ring2'].filter((slot) => isOn(g[slot], now[slot])).length;
  return same(turned) > same(gear) ? turned : gear;
}
/** The sockets that Equip Loadout would change, by slot: one the loadout leaves empty is taken off too. */
export const changesOf = (gear, now) => GEAR.filter((slot) => !isOn(gear[slot], now[slot]));

/**
 * THE PIECES EQUIP LOADOUT COULD NOT PUT ON, by slot: { name, where }. A Rare comes straight out of Storage (1512-rare-storage.sql), so only
 * another hero or a listing keeps it; a plain item must be in this hero's bag, one for each socket (1074-setup-pieces.sql hr_hunt_preset_apply). Read
 * from the server's own sections, and none while the bag is not known. `nameAt`: a hero's name by its slot.
 */
export function awayOf(cs, gear, changed, nameAt) {
  const bag = bagOf(cs), out = /** @type {Record<string, { name: string, where: string }>} */ ({});
  if (!bag) return out;
  const left = new Map(bag.map((r) => [r.id, r.qty])), kept = new Set((bankOf(cs) || []).map((r) => r.id));
  for (const slot of changed) {
    const g = gear[slot], p = g && g.piece;
    if (!g || g.gone) continue;
    if (p) {
      const where = p.worn && p.worn.slot !== cs.slot ? t('annex.ld_at_hero', { name: nameAt(p.worn.slot) }) : p.escrow ? t(p.escrow === 'market' ? 'annex.ld_at_sale' : 'annex.ld_at_other') : '';
      if (where) out[slot] = { name: nameOfGear(g), where };
    } else if ((left.get(g.id) || 0) > 0) left.set(g.id, left.get(g.id) - 1);
    else out[slot] = { name: nameOfGear(g), where: t(kept.has(g.id) ? 'annex.ld_at_storage' : 'annex.ld_at_none') };
  }
  return out;
}

const nameOfGear = (g) => (g.piece ? pieceName(g.piece) : itemName(g.id));
const slotLabel = (slot) => EQUIP_SLOT_META[slot].label;
export function gearHtml(ctx, gear, changed, away, press = false) {
  const role = press ? 'button' : 'img';   // the hero's own gear: a press opens its slot in the Inventory
  return GEAR.map((slot) => {
    const g = gear[slot], tip = ' data-hs-act="ld-tip" data-tip="gear.' + slot + '" tabindex="0" role="' + role + '"';
    if (!g) return IK.sock({ eq: true, sil: slot, cls: changed.includes(slot) ? 'is-new' : '', attrs: { 'data-hs-act': 'ld-tip', 'data-tip': 'gear.' + slot, role, tabindex: press ? 0 : null, 'aria-label': t('annex.ld_no_gear', { slot: slotLabel(slot) }) } });
    return '<div class="ik-sock is-eq' + gem(g.piece, g.id) + (changed.includes(slot) ? ' is-new' : '') + (g.gone || away[slot] ? ' is-gone' : '') + '"' + tip + ' aria-label="' + esc(slotLabel(slot) + ', ' + nameOfGear(g)) + '">' + itemIconHtml(ctx.glyphs, g.piece || g.id) + '</div>';
  }).join('');
}
/** A socket's tooltip: the item's own, or the empty slot's name. */
export function gearTip(ctx, el, gear, slot, changed = [], away = {}) {
  const g = gear[slot], cs = ctx.character;
  const off = !g && changed.includes(slot) ? gearOfLoadout(cs, null, true)[slot] : null;
  if (!g) return () => IK.tip({ name: slotLabel(slot), sub: t('ironhud.slot_empty') }, off ? IK.row(t('annex.ld_takes_off'), nameOfGear(off)) : '');
  if (g.gone) return () => IK.tip({ name: itemName(g.id), sub: slotLabel(slot) }, IK.row(t('annex.ld_sold'), t('annex.ld_sold_v'), { tone: 'loss' }));
  const lv = levelOf(cs), eq = equipmentOf(cs) || {};
  const o = { worn: eq[slot] || null, wornPiece: wornPieceOf(cs, slot), equipment: eq, skills: skillLevelsOf(cs), level: lv ? lv.level : null, ...(g.piece ? { piece: g.piece } : {}) }, at = away[slot];
  if (at) showHtml(ctx.doc, el, 'away|' + slot + '|' + g.id + '|' + at.where, () => tipHtml(g.id, o) + '<p class="hw-tip-line is-row"><small>' + esc(t('annex.ld_at')) + '</small>' + esc(at.where) + '</p>');
  else showTip(ctx.doc, el, g.id, o);
  return null;
}

/* ── THE ACTION BAR ── */

const keyOfAction = (a) => a.type + ':' + a.id;
/* a copy's slot as bar-groups.js reads it */
const viewSlot = (w) => (w ? { ...w, conditions: Array.isArray(w.conditions) ? w.conditions : [], empty: false } : { empty: true });

/** The bar read for drawing: { slots, groups: [{ id, at, per, add }], free, rank, counts, store }. `view`: the loadout as the server holds it. */
export function readBar(cs, draft, view) {
  const slots = draft ? draft.slots.map(viewSlot) : [], plan = barGroups(slots, view ? view.role : null), offers = groupOffers(plan.groups, slots, view ? view.discipline : null, skillsOf(cs));
  const counts = new Map();
  for (const s of view ? view.slots : []) if (s && !s.empty && Number.isInteger(s.count)) counts.set(keyOfAction(s.action), s.count);
  /* a supply counts all the hero can use, Storage too: a full Storage behind an empty bag read 0 in red (Tyler, 2026-12-30) */
  const has = new Map((usableOf(cs) || []).map((r) => [r.id, r.qty]));
  for (const s of slots) if (!s.empty && s.action.type !== 'ability' && has.has(s.action.id)) counts.set(keyOfAction(s.action), Math.max(counts.get(keyOfAction(s.action)) || 0, has.get(s.action.id)));
  const { food, drink, ammo } = plan.supplies;
  return { slots, free: plan.free, next: plan.next, rank: plan.rank, counts, store: (view && view.store) || [], role: view ? view.role : null, set: view,
    groups: [{ id: 'supplies', name: t('ironhud.supplies'), at: food.concat(drink, ammo), per: SUPPLY_COLS, add: null }].concat(plan.groups.map((g, i) => ({ id: 'group_' + g.id, name: t('ironhud.group_' + g.id), at: g.at, per: ABILITY_COLS, add: offers[i].add }))) };
}

/* what a tile shows in its corner: how many the hero can use, Shop for one bought at each use, 0 for one that has run out */
function stockHtml(cs, b, sl) {
  const shop = '<small class="ld-shop">' + esc(t('ironhud.shop')) + '</small>';
  if (sl.action.type === 'ability') {
    const k = castOf(sl.action, { bag: usableOf(cs), store: b.store, skills: skillsOf(cs), set: b.set }), rune = k && k.rune;
    return !rune || !rune.id ? '' : rune.source === 'store' ? shop : '<small class="ld-qty">' + whole(rune.have) + '</small>';
  }
  const n = b.counts.get(keyOfAction(sl.action)) || 0, c = CONSUMABLES[sl.action.id];
  return n > 0 && !(c && c.source === 'store') ? '<small class="ld-qty">' + whole(n) + '</small>' : (c && c.source === 'store') || b.store.some((r) => r.id === sl.action.id) ? shop
    : c ? '<small class="ld-qty is-out">0</small>' : '';
}

const whenLine = (sl) => (sl.enabled === false ? t('ironhud.off') : '');
function tileHtml(ctx, b, g, i) {
  const sl = b.slots[i], name = actionName(sl.action);
  return '<li class="ld-cell' + (sl.enabled === false ? ' is-off' : '') + (isUltimate(sl.action.id) ? ' is-ult' : '') + '" data-slot="' + i + '" data-grp="' + g.id + '" data-tip="slot.' + i + '" data-hs-act="b-slot" role="button" tabindex="0" aria-label="'
    + esc([name, b.rank.has(i) ? t('ironhud.priority') + ' ' + b.rank.get(i) : isUltimate(sl.action.id) ? t('ironhud.ultimate') : '', whenLine(sl)].filter(Boolean).join(', ')) + '"><span class="ld-ico">' + actionIconHtml(ctx.glyphs, sl.action) + '</span>'
    + (b.rank.has(i) ? '<small class="ld-pri">' + b.rank.get(i) + '</small>' : '') + stockHtml(ctx.character, b, sl) + '</li>';
}
function groupHtml(ctx, b, g) {
  const next = g.add ? b.next : freeAfter(b.free, Math.max(-1, ...g.at));
  const cells = Math.max(ROWS, Math.ceil((g.at.length + (next === null ? 0 : 1)) / g.per)) * g.per, title = g.name, more = next !== null && (!g.add || g.add.length > 0);
  let h = g.at.map((i) => tileHtml(ctx, b, g, i)).join('');
  for (let k = g.at.length; k < cells; k++) {
    const first = k === g.at.length && next !== null;
    h += '<li class="ld-cell is-empty' + (first && more ? ' is-plus' : ' is-spare') + '"' + (next === null ? '' : ' data-slot="' + next + '" data-grp="' + g.id + '" data-tip="free.' + g.id + '" data-hs-act="b-slot" role="button" tabindex="' + (first ? 0 : -1) + '" aria-label="' + esc(t(g.add ? 'ironhud.add_ability' : 'ironhud.add_supply')) + '"') + '></li>';
  }
  return '<section class="ld-grp" data-cols="' + g.per + '"><h4>' + esc(title) + '</h4><ol class="ld-cells" aria-label="' + esc(title) + '">' + h + '</ol></section>';
}

/** Draw the bar, then mark what the pointer lifts and where it would land (the marks never redraw a tile under the pointer). */
export function patchBar(host, ctx, b, drag, off) {
  markup(host, b.groups.map((g) => groupHtml(ctx, b, g)).join(''));
  const g = drag && drag.on ? drag : null;
  for (const li of host.querySelectorAll('.ld-cell[data-slot]')) {
    const i = Number(li.getAttribute('data-slot')), spare = li.classList.contains('is-spare') && li.getAttribute('tabindex') !== '0';
    cls(li, 'is-lifted', !!g && g.from === i);
    cls(li, 'is-drop', !!g && g.over === i && g.overGrp === li.getAttribute('data-grp') && g.from !== i && !spare);
    cls(li, 'is-busy', off);
  }
}

/** The tooltip of slot `i`: what it does, then when it is used. No status: the loadout is not fighting. */
export function slotTip(ctx, b, i) {
  const cs = ctx.character, sl = b.slots[i];
  if (!sl || sl.empty) return '';
  const a = sl.action, off = sl.enabled === false ? IK.row(t('ironhud.automation'), t('ironhud.off'), { tone: 'loss' }) : '';
  if (a.type === 'ability') {
    const k = castOf(a, { bag: usableOf(cs), store: b.store, skills: skillsOf(cs), set: b.set });
    if (!k) return IK.tip({ name: actionName(a) }, off, whenRows(sl));
    return IK.tip({ icon: ABILITY_ART.includes(a.id) ? ABILITY_DIR + a.id + '.png' : null, name: actionName(a), sub: abilitySub(a.id) },
      off + saysHtml(a.id) + slotNumbers(k, null, b.store) + hintHtml(a.id), (b.rank.has(i) ? IK.row(t('ironhud.priority'), String(b.rank.get(i))) : '') + whenRows(sl));
  }
  const c = CONSUMABLES[a.id], n = b.counts.get(keyOfAction(a)) || 0;
  if (c) { const row = c.source === 'store' ? b.store.find((r) => r.id === a.id) : null; return foodTipHtml(ctx, { kind: c.kind === 'drink' ? 'drink' : 'food', id: a.id, n, price: row ? row.price : null }, (_, amount) => amount, sl); }
  /* a shot, or "the loaded ammunition": whatever the hero wears in the slot */
  const shot = Object.hasOwn(ATTACK_KINDS, a.id) ? (equipmentOf(cs) || {}).ammo : a.id;
  return IK.tip({ name: actionName(a), sub: KIND_NAME.ammo }, off + (shot && shot !== a.id ? IK.row(t('ironhud.worn'), itemName(shot)) : '') + (shot ? whereRows(cs, { id: shot, n }, null, !(n > 0)) : ''), whenRows(sl));
}
/** An empty tile's: what the group could still take. */
export function freeTip(b, id) {
  const g = b.groups.find((x) => x.id === id);
  return g && g.add ? emptyTipHtml(g.add.map((x) => actionName({ type: 'ability', id: x }))) : IK.tip({ name: t('ironhud.slot_open') }, IK.row(t('annex.ld_add'), t('annex.ld_add_v')));
}
