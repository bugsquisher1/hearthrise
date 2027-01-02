// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/item-acts.js — WHAT A PRESS IN THE ITEM DETAILS WINDOW DOES (?ui=iron).
//
//   actItem(ctx, action, ev, el, repaint)   asked first of every press in the Inventory (index.js act); true when it was the window's
// The window follows the hand: a stack, a Rare or a filled slot pressed opens it on that. Each act is ONE intent, sent through the Inventory's own
// doors (actions.js itemDoors, piece-acts.js putOn, session/piece-intents.js), so every rule and word is theirs. What cannot be taken back asks in
// the window first (`sc.ask`); a plain stack under ASK_FROM gp sells at once (owner: "rapid, repeated inventory management"). After an act that takes
// the item out of the bag, the next one is picked (item-facts.js afterIt).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/salvage.js';
import '../../../data/text/late/details.js';
import { ITEMS } from '../../../data/items.js';
import { gold } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { nameOf, bagOf, skillsOf } from '../../../session/item-sections.js';
import { sellPiece, givePiece, lockPieces } from '../../../session/piece-intents.js';
import { raisePiece, salvageRares, yieldOf } from '../../../session/salvage.js';
import { busyWords, gotWords, isSalvage } from '../../salvage-words.js';
import { pickForged } from '../../../session/hearth-forge.js';
import { lateImport } from '../../../utils/late-import.js';
import { runIntent, refusalText } from '../../intent-words.js';
import { itemName } from '../../widgets/bits.js';
import { isRareOnly } from '../../hunt-ground-facts.js';
import { isSuperRare, handsDropped, equipOps } from '../../bag-model.js';
import { huntGear } from '../../gear-gate.js';
import { isWorn } from './item-facts.js';
import { actPair } from '../../pair-view.js';
import { itemOf, heroFacts, roleMove, slotFor, verdictFor } from '../../item-verdicts.js';
import { depositChest } from '../../open-chest.js';
import { wearAcross } from '../../wear-across.js';
import { clearSelection, pressSelect } from './selection.js';
import { orderOf, rareKey, sellPicked, putAway } from './rare-picks.js';
import { stateOf, confirmFor, primaryOf } from './state.js';
import { itemDoors } from './actions.js';
import { putOn } from './piece-acts.js';
import { actCarry, actReroll } from './slot-doors.js';
import { MENU } from './menu.js';
import { pieceSlotOf } from './doll.js';
import { hideTip } from '../item-tip.js';
import { offerForSale } from '../market-door.js';
import { subjectOf, afterIt, huntHold, HANDED } from './item-facts.js';
import { friendSeats } from './item-presses.js';
import { tw } from './iron-words.js';
import { actAtStore } from './store-side.js';
import { asksMenu, openThingMenu } from './thing-menu.js';
import { toFoot } from './item-place.js';
import { outHunting } from '../../training-words.js';
import { rankTemper, seatTemper } from '../../../session/temper-intents.js';
import { temperOf } from './improve.js';
import { EQUIP_SLOT_META } from '../../../data/gathering.js';

/* what came off and went to Storage, in words, or '' */
const storedWords = (r) => (r && r.stored && r.stored.length ? t('details.said_stored', { item: r.stored.map(itemName).join(', ') }) : '');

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
  if (actPair(ctx, action, ev, el)) return true;   // both items side by side: Compare, or the pointer over the worn one
  /* the tooltip says less than the window open on the same thing: it stays down there */
  if (type === 'mouseover' && el.matches('.is-cur, .is-picked') && !st.sc.slot && subjectOf(st)) { hideTip(ctx.doc); return true; }
  if (asksMenu(action, ev, el)) { openThingMenu(ctx, st, action, ev, el, repaint, thingPress); return true; }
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
  if (action === 'm-lock' && sub.piece) { lockRare(st, sub, repaint); return true; }
  if (action !== 'primary' && !action.startsWith('it-')) { if (/^(deposit-one|m-give)$/.test(action)) { afterIt(st, sub, action === 'm-give' ? HANDED : null); sc.ask = null; } return false; }
  if (sc.pending) return true;
  const D = itemDoors, send = (fn, busy, done, at) => speak(st, repaint, fn, busy, done, at);
  switch (action) {
    case 'primary': return primary(st, sub, repaint);
    case 'it-wide': sc.wide = !sc.wide; repaint(); return true;
    case 'it-rest': case 'it-rework': {
      if (sub.slot && action === 'it-rework') { const k = sub.key + ':shut'; sc.itMore = sc.itMore === k ? null : k; repaint(); return true; }   // a worn item's list starts open
      const key = sub.key + (sub.piece && !sub.slot ? (action === 'it-rework' ? ':rework' : ':more') : '');   // a Rare has two groups (item-presses.js foldOf)
      sc.itMore = sc.itMore === key ? null : key; repaint(); return true;
    }
    case 'it-below': toFoot(el); return true;
    case 'it-equip': putOnHero(st, sub, heroAt(st, el.getAttribute('data-hero')), repaint, false, el.getAttribute('data-slot')); return true;
    case 'it-unequip': D.wear(st, repaint, sub.slot, null, 'item'); return true;
    case 'it-slot': Object.assign(sc, { slot: el.getAttribute('data-slot'), msg: '', msgAt: null }); repaint(); return true;
    case 'it-market': offerForSale(ctx, sub.piece ? sub.piece.id : sub.id, sub.piece ? 'pieces' : 'bag'); return true;
    case 'it-reroll':
      sc.slot = sub.slot || pieceSlotOf(sub.piece); sc.reroll = null;
      actReroll(st, 'reroll-piece', asEl({ 'data-piece': sub.piece.id }), repaint, send);
      if (sc.reroll) sc.reroll.item = true;
      return true;
    case 'it-carry': sc.slot = pieceSlotOf(sub.piece); sc.carryItem = true; return actCarry(st, 'carry-piece', asEl({ 'data-piece': sub.piece.id }), repaint, send);
    case 'it-store': depositRare(st, sub, send); return true;
    case 'it-sell': sell(st, sub, repaint); return true;
    case 'it-ask': ask(st, sub, el); repaint(); return true;
    case 'it-no': sc.ask = null; repaint(); return true;
    case 'it-yes': sayYes(st, sub, repaint, send, Number(el.getAttribute('data-all')) || 0); return true;
    case 'it-take': if (sub.piece && sub.piece.forge) { st.sc.raised = sub.piece.id; send(() => pickForged(st.account, st.cs, sub.piece, el.getAttribute('data-trait')), t('salvage.taking'), () => '', 'item'); } return true;
    case 'it-rule': sc.ask = null; D.doRule(st, sub.id, el.getAttribute('data-rule'), repaint); return true;
    default: return false;
  }
}

/* a cell of identical Rares locks whole, as a stack does (2950-rare-lock.sql); the lock on the cell and the lit press are the answer */
function lockRare(st, sub, repaint) {
  if (st.sc.pending) return;
  const on = !sub.piece.locked;
  st.sc.ask = null;
  speak(st, repaint, () => lockPieces(st.account, st.cs, sub.same || [sub.piece], on), t(on ? 'satchel.locking' : 'satchel.unlocking'), null, 'item');
}

/* an entry of a Rare's or a worn piece's menu: that piece is what Item Details is open on, then it is Item Details' own press, question and answer */
function thingPress(ctx, what, action, ev, el, repaint) {
  const { sc } = stateOf(ctx);
  open(sc, what);
  if (action === 'it-look') { repaint(); return; }
  actItem(ctx, action, ev, el, repaint);
  if (action === 'it-store') sc.itNext = null;   // put away from the menu: its neighbor was never asked for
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
  if (ev.key === 'Escape' && sc.mold && !typing) { sc.mold = null; repaint(); return true; }
  if (ev.key === 'Escape' && sc.scroll && !typing) { sc.scroll = false; repaint(); return true; }
  /* a slot's list shuts before the window, with an item open or none (H13) */
  if (ev.key === 'Escape' && sc.slot && !(sc.menu || sc.confirm || sc.cache || sc.carry || (typing && sc.query))) { Object.assign(sc, { slot: null, reroll: null }); repaint(); return true; }
  if (typing || !sub || sc.menu || sc.confirm) return false;
  if (ev.key === 'Escape') { if (sc.cache) sc.cache = null; else if (sc.slot) return false; else if (sc.ask) sc.ask = null; else if (sc.itMore && !sub.slot && sc.itMore.startsWith(sub.key)) sc.itMore = null; else open(sc, {}); repaint(); return true; }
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

/* the menu's Equip of a weapon that takes the other hand's piece off, or changes the hero's role, asks in the window at once, as the window's own Equip does (town review T105) */
MENU.act = (ctx, action, repaint, el) => {
  const st = stateOf(ctx), { sc } = st, id = sc.menu && sc.menu.id;
  if (action !== 'm-equip' || !id || sc.pending) return false;
  const ring = el && el.getAttribute('data-slot');   // which of two rings it replaces (iron-menu.js)
  if (ring) { sc.menu = null; itemDoors.wear(st, repaint, ring, id, 'pick:' + id); return true; }
  if (!emptiesHand(st, id)) return false;
  open(sc, { cursor: id, look: id });
  const sub = subjectOf(st);
  if (sub) putOnHero(st, sub, st.cs, repaint); else repaint();
  return true;
};

/* does wearing the stack `id` on the viewed hero take the other hand's piece off, or change its role? */
function emptiesHand(st, id) {
  const slot = isWorn(id) && !huntGear(st.cs) ? slotFor(itemOf(id), heroFacts(st.cs)) : null;
  return !!slot && (!!handsDropped(slot, equipOps(slot, id, st.eq), st.eq) || !!roleMove(verdictFor(itemOf(id), heroFacts(st.cs), slot)));
}

/** Put it on hero `cs`: ONE intent, into slot `at`, else the one the comparison read (item-verdicts.js slotFor), after a yes when the other hand empties or the hero's role changes. */
function putOnHero(st, sub, cs, repaint, sure = false, at = null) {
  const { sc } = st, me = heroFacts(cs), row = me && verdictFor(itemOf(sub.piece || sub.id), me, at);
  if (!row || !row.slot || row.need || huntHold(row, sub.id, sub.piece)) return;
  const mine = cs === st.cs, off = handsDropped(row.slot, equipOps(row.slot, sub.id, me.eq), me.eq), hero = nameOf(cs) || '';
  /* ...and when it changes what the hero does (a player's report, 2026-12-28: a tank stood 14 hours with a wand) */
  const move = roleMove(row);
  if ((off || move) && !sure && !huntGear(cs)) { sc.ask = { kind: 'hands', key: sub.key, to: cs.slot, hero, off: off ? itemName(off) : '', move }; repaint(); return; }
  sc.ask = null;
  afterIt(st, sub, mine ? { slot: row.slot } : HANDED);
  if (!sub.piece) {
    if (!mine) {
      if (outHunting(st.cs) || outHunting(cs)) return;
      const ops = equipOps(row.slot, sub.id, me.eq, { bag: bagOf(cs), skills: skillsOf(cs) });
      speak(st, repaint, () => wearAcross(st.account, st.cs, sub.id, ops, cs), t('bag.equipping'),
        (r) => [t('details.said_equipped', { item: itemName(sub.id), hero }), storedWords(r)].filter(Boolean).join(' '), 'item');
      return;
    }
    /* the bag's own door asks the same of the other hand: this is its yes */
    itemDoors.wear(st, repaint, row.slot, sub.id, 'item').then((r) => { if (r && r.error === 'armed') itemDoors.wear(st, repaint, row.slot, sub.id, 'item'); });
    return;
  }
  const hunt = huntGear(cs), done = () => (hunt ? t('bag.hunt_goes_on') : mine ? '' : t('details.said_equipped', { item: itemName(sub.id), hero }));
  if (mine) sc.wearing = { slots: [row.slot], items: [] };
  speak(st, repaint, async () => { try { return await putOn(st.account, cs, sub.piece, row.slot); } finally { sc.wearing = null; } }, t('bag.equipping'), done, 'item');
}

/* a cell of identical Rares goes whole, as a stack does */
function depositRare(st, sub, send) {
  const p = sub.piece, chest = depositChest();
  if (!p || outHunting(st.cs)) return;
  afterIt(st, sub);
  send(() => putAway(st, [], sub.same, chest), t('bag.store_putting'), null, null);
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
  const step = kind === 'temper' ? temperOf(st, sub) : null;
  if (kind === 'temper' && (!step || step.fee === null)) return;
  st.sc.ask = { kind, key: sub.key, to, name: seat ? seat.name : '', fee: step ? step.fee : null };
}

/* the yes: the question's own act, on the item it was asked about; a sale whose total moved asks again */
function sayYes(st, sub, repaint, send, all = 0) {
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
  if (a.kind === 'temper') {
    const r = temperOf(st, sub), slot = r && EQUIP_SLOT_META[r.slot].label;
    if (!r || r.fee !== a.fee || r.why) { repaint(); return; }   // a price that moved asks again
    const seat = r.kind === 'seat';
    send(() => (seat ? seatTemper : rankTemper)(st.account, st.cs, r.slot, r.fee), t(seat ? 'shop.temper_seat_busy' : 'shop.temper_busy'), () => t(seat ? 'shop.temper_seat_done' : 'shop.temper_done', { slot, rank: r.rank + 1 }), 'item');
    return;
  }
  if (!p) { repaint(); return; }
  if (a.kind === 'sell' && p.sell !== a.total) { sell(st, sub, repaint); return; }
  /* one of several: a copy goes, so the window stays on the cell. `all`: as many as the press said, the cell's own Rare last. What a refusal cut short is said after what was done */
  const many = sub.same.length > 1, one = sub.same[0], cut = (r, words) => words + (r && r.stopped ? ' ' + refusalText(r.stopped, st.cs) : '');
  if ((all || !many) && (a.kind === 'sell' || a.kind === 'salvage')) afterIt(st, sub);
  if (a.kind === 'sell' && all) { send(() => sellPicked(st, [], sub.same.slice(0, all)), t('bag.selling'), (r) => cut(r, t('bag.piece_sold', { gold: gold(r.paid) })), null); return; }
  if (a.kind === 'sell') { send(() => sellPiece(st.account, st.cs, one), t('bag.selling'), () => t('bag.piece_sold', { gold: gold(one.sell) }), null); return; }
  if (a.kind === 'salvage') {
    const go = all ? sub.same.slice(-all) : [one], got = isSalvage(st.cs, go) ? yieldOf(st.cs, go) : null;
    if (got) send(() => salvageRares(st.account, st.cs, go), busyWords(), () => gotWords(got, st.cs), null);
    return;
  }
  if (a.kind === 'raise') { send(() => raisePiece(st.account, st.cs, p), t('salvage.adding'), () => '', 'item'); return; }
  const seat = a.kind === 'friend' ? friendSeats(st, p).find((x) => x.user + ':' + x.slot === a.to) : null;
  if (!seat) { repaint(); return; }
  afterIt(st, sub, HANDED);
  send(() => givePiece(st.account, st.cs, p, seat), t('bag.giving'), () => tw('bag.piece_given_to', { name: seat.name }), null);
}
