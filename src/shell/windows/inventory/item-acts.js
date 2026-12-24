// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/item-acts.js — WHAT A PRESS IN THE ITEM DETAILS WINDOW DOES (?ui=iron).
//
//   actItem(ctx, action, ev, el, repaint)   asked first of every press in the Inventory (index.js act); true when it was the window's
// The window follows the hand: a stack, a Rare or a filled slot pressed opens it on that. Each act is ONE intent, sent through the Inventory's own
// doors (actions.js itemDoors, piece-acts.js putOn, session/piece-intents.js), so every rule and word is theirs. What cannot be taken back asks in
// the window first (`sc.ask`); a plain stack under ASK_FROM gp sells at once (owner: "rapid, repeated inventory management"). After an act that takes
// the item out of the bag, the next one is picked (item-facts.js afterIt).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import { ITEMS } from '../../../data/items.js';
import { gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { nameOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { sellPiece, breakPiece, givePiece, storePieces } from '../../../session/piece-intents.js';
import { lateImport } from '../../../utils/late-import.js';
import { breakParts } from '../../../core/break-down.js';
import { runIntent } from '../../intent-words.js';
import { itemName } from '../../widgets/bits.js';
import { isRareOnly } from '../../hunt-ground-facts.js';
import { isSuperRare, handsDropped, equipOps } from '../../bag-model.js';
import { huntGear } from '../../gear-gate.js';
import { isWorn } from './item-facts.js';
import { itemOf, heroFacts, slotFor, verdictFor } from '../../item-verdicts.js';
import { depositChest } from '../../open-chest.js';
import { clearSelection, pressSelect } from './selection.js';
import { orderOf, rareKey } from './rare-picks.js';
import { stateOf, confirmFor, primaryOf } from './state.js';
import { itemDoors } from './actions.js';
import { putOn } from './piece-acts.js';
import { actCarry, actReroll } from './slot-doors.js';
import { MENU } from './menu.js';
import { pieceSlotOf } from './doll.js';
import { hideTip } from '../item-tip.js';
import { offerForSale } from '../market-door.js';
import { subjectOf, afterIt, huntHold } from './item-facts.js';
import { friendSeats } from './item-presses.js';
import { tw } from './iron-words.js';
import { actAtStore } from './store-side.js';
import { toFoot } from './item-place.js';

/** A plain stack whose sale comes to this or more is asked about first. */
export const ASK_FROM = 5000;
/* One intent, its answer on the window's own line `at` (null: the Inventory's), as the bag's own doors send (actions.js send) */
function speak(st, repaint, fn, busy, done, at) {
  Object.assign(st.sc, { menu: null, msgAt: at || null });
  return runIntent(st.sc, repaint, fn, busy, done, st.cs);
}
const chestVerbs = () => lateImport(new URL('../../../session/storage-chests.js', import.meta.url).href + new URL(import.meta.url).search);

const shut = (sc) => Object.assign(sc, { piece: null, worn: null, ask: null, itNext: null, itMore: null });
/* the button's own attributes, for a door that reads them off the element pressed */
const asEl = (o) => ({ disabled: false, getAttribute: (k) => (k in o ? o[k] : null) });

/* Ctrl or Shift on a Rare's cell selects it as it does a stack (selection.js), and so does a finger's tap once a selection stands. True when it did. */
function pickRare(st, ev, el) {
  const { sc } = st, ctrl = ev.ctrlKey || ev.metaKey || (!!sc.touch && sc.sel.size > 0);
  if (!el.classList.contains('hw-pocket') || (!ctrl && !ev.shiftKey)) return false;
  shut(sc);
  pressSelect(sc, rareKey(el.getAttribute('data-piece')), orderOf(st), { ctrl, shift: ev.shiftKey });
  Object.assign(sc, { cursor: null, slot: null, menu: null, confirm: null });
  return true;
}

export function actItem(ctx, action, ev, el, repaint) {
  const st = stateOf(ctx), { sc } = st, type = ev.type;
  /* the tooltip says less than the window open on the same thing: it stays down there */
  if (type === 'mouseover' && el.matches('.is-cur, .is-picked') && !st.sc.slot && subjectOf(st)) { hideTip(ctx.doc); return true; }
  if (st.door && actAtStore(ctx, st, action, ev, el, repaint)) return true;
  if (type === 'keydown') return keyItem(ctx, st, ev, el, repaint);
  if (type === 'pointerdown' && action === 'piece-open') sc.touch = !!ev.pointerType && ev.pointerType !== 'mouse';   // a finger has no Ctrl
  if (type !== 'click') return false;
  if (/^(pocket|piece-open|slot)$/.test(action)) hideTip(ctx.doc);
  /* what opens it: a stack (the bag's own press goes on), a Rare, a filled slot; an empty slot opens its list, as before */
  if (action === 'pocket') { shut(sc); return false; }
  if (action === 'piece-open' && pickRare(st, ev, el)) { repaint(); el.focus(); return true; }
  if (action === 'piece-open') { const was = sc.piece === el.getAttribute('data-piece'); open(sc, was ? {} : { piece: el.getAttribute('data-piece') }); sc.anchor = rareKey(el.getAttribute('data-piece')); sc.picking = false; repaint(); return true; }
  if (action === 'slot') {
    const s = el.getAttribute('data-slot');
    if (sc.slot && el.matches('.is-close')) return false;   // the list's own X: Item Details stays, as it does on Escape
    if (!st.eq[s] || sc.slot) { shut(sc); return false; }
    open(sc, sc.worn === s ? {} : { worn: s }); repaint();
    return true;
  }
  if (action === 'tab' || action === 'cat') { sc.ask = null; if (action === 'tab') shut(sc); return false; }
  if (action === 'it-close') { open(sc, {}); repaint(); return true; }
  const sub = subjectOf(st);
  if (!sub || el.disabled) return false;
  if (action !== 'primary' && !action.startsWith('it-')) { if (/^(deposit-one|m-give)$/.test(action)) { afterIt(st, sub); sc.ask = null; } return false; }
  if (sc.pending) return true;
  const D = itemDoors, send = (fn, busy, done, at) => speak(st, repaint, fn, busy, done, at);
  switch (action) {
    case 'primary': return primary(st, sub, repaint);
    case 'it-wide': sc.wide = !sc.wide; repaint(); return true;
    case 'it-rest': sc.itMore = sc.itMore === sub.key ? null : sub.key; repaint(); return true;
    case 'it-below': toFoot(el); return true;
    case 'it-equip': putOnHero(st, sub, heroAt(st, el.getAttribute('data-hero')), repaint); return true;
    case 'it-unequip': D.wear(st, repaint, sub.slot, null, 'item'); return true;
    case 'it-slot': Object.assign(sc, { slot: el.getAttribute('data-slot'), msg: '', msgAt: null }); repaint(); return true;
    case 'it-market': offerForSale(ctx, sub.piece ? sub.piece.id : sub.id, sub.piece ? 'pieces' : 'bag'); return true;
    case 'it-reroll':
      sc.slot = sub.slot || pieceSlotOf(sub.piece); sc.reroll = null;
      actReroll(st, 'reroll-piece', asEl({ 'data-piece': sub.piece.id }), repaint, send);
      if (sc.reroll) sc.reroll.item = true;
      return true;
    case 'it-carry': sc.slot = pieceSlotOf(sub.piece); return actCarry(st, 'carry-piece', asEl({ 'data-piece': sub.piece.id }), repaint, send);
    case 'it-store': depositRare(st, sub, send); return true;
    case 'it-sell': sell(st, sub, repaint); return true;
    case 'it-ask': ask(st, sub, el); repaint(); return true;
    case 'it-no': sc.ask = null; repaint(); return true;
    case 'it-yes': sayYes(st, sub, repaint, send); return true;
    case 'it-rule': sc.ask = null; D.doRule(st, sub.id, el.getAttribute('data-rule'), repaint); return true;
    default: return false;
  }
}

/* one subject at a time; the slot's list and an old answer leave with the last one */
function open(sc, what) {
  shut(sc);
  clearSelection(sc);
  Object.assign(sc, { cursor: null, slot: null, menu: null, cache: null, scroll: false }, what);
  if (!sc.pending) { sc.msg = ''; sc.msgAt = null; }
}

/* Escape: the slot's list, the question, then the window. An arrow walks the stacks, so a Rare or a worn piece lets go. Enter is the lit press. */
function keyItem(ctx, st, ev, el, repaint) {
  const { sc } = st, sub = subjectOf(st), typing = el && el.classList && el.classList.contains('hw-q');
  if (ev.key === 'Escape' && sc.scroll && !typing) { sc.scroll = false; repaint(); return true; }
  /* a slot's list shuts before the window, with an item open or none (H13) */
  if (ev.key === 'Escape' && sc.slot && !(sc.menu || sc.confirm || sc.cache || sc.carry || (typing && sc.query))) { Object.assign(sc, { slot: null, reroll: null }); repaint(); return true; }
  if (typing || !sub || sc.menu || sc.confirm) return false;
  if (ev.key === 'Escape') { if (sc.cache) sc.cache = null; else if (sc.slot) return false; else if (sc.ask) sc.ask = null; else if (sc.itMore === sub.key) sc.itMore = null; else open(sc, {}); repaint(); return true; }
  if (/^Arrow/.test(ev.key)) { if (sc.piece || sc.worn) shut(sc); return false; }
  const cell = el && el.classList && (el.classList.contains('hw-pocket') || el.classList.contains('hw-inv'));
  return ev.key === 'Enter' && cell && !sub.slot && !sub.piece && !sc.pending ? primary(st, sub, repaint) : false;
}

const heroAt = (st, slot) => (st.account && typeof st.account.characters === 'function' ? st.account.characters() : []).find((c) => c && String(c.slot) === String(slot)) || null;

/* the stack's own press: gear goes on the viewed hero; what is used up for good asks; the rest is the bag's own (actions.js doPrimary) */
function primary(st, sub, repaint) {
  const { sc } = st;
  if (sub.slot) return true;
  if (isWorn(sub.id)) { putOnHero(st, sub, st.cs, repaint); return true; }
  const verb = (primaryOf(st, sub.id) || [])[0], kind = { hearth: 'burn', use: 'outfit' }[verb];
  if (kind) { sc.ask = { kind, key: sub.key, hero: nameOf(st.cs) || '' }; repaint(); return true; }
  return false;
}

/* the menu's Equip of a weapon that takes the other hand's piece off asks in the window at once, as the window's own Equip does (town review T105) */
MENU.act = (ctx, action, repaint) => {
  const st = stateOf(ctx), { sc } = st, id = sc.menu && sc.menu.id;
  if (action !== 'm-equip' || !id || sc.pending || !emptiesHand(st, id)) return false;
  open(sc, { cursor: id, look: id });
  const sub = subjectOf(st);
  if (sub) putOnHero(st, sub, st.cs, repaint); else repaint();
  return true;
};

/* does wearing the stack `id` on the viewed hero take the other hand's piece off? */
function emptiesHand(st, id) {
  const slot = isWorn(id) && !huntGear(st.cs) ? slotFor(itemOf(id), heroFacts(st.cs)) : null;
  return !!slot && !!handsDropped(slot, equipOps(slot, id, st.eq), st.eq);
}

/** Put it on hero `cs`: ONE intent, into the slot the comparison read (item-verdicts.js slotFor: the weaker of two rings), after a yes when the other hand empties. */
function putOnHero(st, sub, cs, repaint, sure = false) {
  const { sc } = st, me = heroFacts(cs), row = me && verdictFor(itemOf(sub.piece || sub.id), me);
  if (!row || !row.slot || row.need || huntHold(row, sub.id, sub.piece)) return;
  const mine = cs === st.cs, off = handsDropped(row.slot, equipOps(row.slot, sub.id, me.eq), me.eq), hero = nameOf(cs) || '';
  if (off && !sure && !huntGear(cs)) { sc.ask = { kind: 'hands', key: sub.key, to: cs.slot, hero, off: itemName(off) }; repaint(); return; }
  sc.ask = null;
  afterIt(st, sub, { slot: mine ? row.slot : null });
  if (!sub.piece) {
    if (!mine) return;
    /* the bag's own door asks the same of the other hand: this is its yes */
    itemDoors.wear(st, repaint, row.slot, sub.id, 'item').then((r) => { if (r && r.error === 'armed') itemDoors.wear(st, repaint, row.slot, sub.id, 'item'); });
    return;
  }
  const hunt = huntGear(cs), done = () => (hunt ? t('bag.hunt_goes_on') : mine ? '' : t('details.said_equipped', { item: itemName(sub.id), hero }));
  if (mine) sc.wearing = { slots: [row.slot], items: [] };
  speak(st, repaint, async () => { try { return await putOn(st.account, cs, sub.piece, row.slot); } finally { sc.wearing = null; } }, t('bag.equipping'), done, 'item');
}

function depositRare(st, sub, send) {
  const p = sub.piece, h = huntOf(st.cs), chest = depositChest();
  if (!p || (h && !h.ended)) return;
  afterIt(st, sub);
  send(chest ? async () => (await chestVerbs()).putInChest(st.account, st.cs, chest, { pieces: [p.id] }) : () => storePieces(st.account, st.cs, [p], true), t('bag.store_putting'), null, null);
}

/* ── selling ── */
function sell(st, sub, repaint) {
  const { sc } = st, p = sub.piece;
  if (p) { if (p.sell !== null) sc.ask = { kind: 'sell', key: sub.key, qty: 1, total: p.sell }; repaint(); return; }
  const c = confirmFor(st, [sub.id], '');
  if (!c || c.empty) return;
  const line = c.plan.lines[0], plain = c.plan.total < ASK_FROM && line.qty === sub.qty && !isRareOnly(sub.id) && !isSuperRare(sub.id) && !st.wanted.has(sub.id);
  if (plain) sellNow(st, sub, c, repaint); else { sc.ask = { kind: 'sell', key: sub.key, qty: line.qty, total: c.plan.total }; repaint(); }
}
function sellNow(st, sub, confirm, repaint) { st.sc.ask = null; afterIt(st, sub); st.sc.confirm = confirm; itemDoors.doSell(st, repaint); }

function ask(st, sub, el) {
  const kind = el.getAttribute('data-ask'), to = el.getAttribute('data-to');
  const seat = kind === 'friend' ? friendSeats(st, sub.piece).find((x) => x.user + ':' + x.slot === to) : null;
  if (kind === 'friend' && !seat) return;
  st.sc.ask = { kind, key: sub.key, to, name: seat ? seat.name : '' };
}

/* the yes: the question's own act, on the item it was asked about; a sale whose total moved asks again */
function sayYes(st, sub, repaint, send) {
  const { sc } = st, a = sc.ask, p = sub.piece;
  if (!a || a.key !== sub.key) { sc.ask = null; repaint(); return; }
  if (a.kind === 'hands') { putOnHero(st, sub, heroAt(st, a.to), repaint, true); return; }
  if (a.kind === 'sell' && !p) {
    const c = confirmFor(st, [sub.id], '');
    if (c && !c.empty && c.plan.total === a.total) sellNow(st, sub, c, repaint); else { sc.ask = null; sell(st, sub, repaint); repaint(); }
    return;
  }
  sc.ask = null;
  if (a.kind === 'burn') { itemDoors.doNamed(st, sub.id, repaint); return; }
  if (a.kind === 'outfit') { afterIt(st, sub); itemDoors.unlock(st, sub.id, repaint); return; }
  if (!p) { repaint(); return; }
  if (a.kind === 'sell' && p.sell !== a.total) { sell(st, sub, repaint); return; }
  if (a.kind === 'sell') { afterIt(st, sub); send(() => sellPiece(st.account, st.cs, p), t('bag.selling'), () => t('bag.piece_sold', { gold: gold(p.sell) }), null); return; }
  if (a.kind === 'break') {
    const parts = breakParts(p) || [];
    afterIt(st, sub);
    send(() => breakPiece(st.account, st.cs, p), t('bag.breaking'), () => t('bag.broke', { parts: parts.map((x) => t('bag.break_part', { count: x.qty, name: itemName(x.id) })).join(', ') }), null);
    return;
  }
  const seat = a.kind === 'friend' ? friendSeats(st, p).find((x) => x.user + ':' + x.slot === a.to) : null;
  if (!seat) { repaint(); return; }
  afterIt(st, sub);
  send(() => givePiece(st.account, st.cs, p, seat), t('bag.giving'), () => tw('bag.piece_given_to', { name: seat.name }), null);
}
