// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/store-row.js — THE INVENTORY'S ROW TO STORAGE (?ui=iron; the approved Storage, 2026-12-22):
// Deposit Materials whenever the hero is in town (Tyler 2026-12-23: a faster way to deposit), and while Storage stands open beside it
// Deposit Matching Items and Upgrade Bag too, with the upgrade's question in the row's own place.
//
// In town only (the server moves no stack during a hunt). Both deposits are ONE hr_bank_move_many into the chest that stands open (../../open-chest.js);
// what does not fit there goes to the next with room, the server's rule. Upgrade Bag is ONE unlock_buy at the price shown; its question stands only
// while that price does. Every count and price is the server's.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/chests.js';
import { IK } from '../../../render/iron-kit.js';
import { markup, prop } from '../../../render/paint.js';
import { gold, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { bagExpandOf, bankOf, depotOf, goldOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { moveStorageMany } from '../../../session/storage-intents.js';
import { matchingIds, materialsToStore } from '../../storage-model.js';
import { depositChest } from '../../open-chest.js';
import { runIntent } from '../../intent-words.js';
import { stateOf } from './state.js';

export const storeRowHtml = () => '<div class="iv-store" hidden></div>';

const lockedOf = (st) => (st.rules && st.rules.locked) || null;
const materialsOf = (st) => materialsToStore(st.items, bankOf(st.cs), depotOf(st.cs), lockedOf(st)).ids;
const matchingOf = (st) => matchingIds(st.items, bankOf(st.cs) || [], lockedOf(st));

/** The bag's next size: { offer, n, gold, cap, short }, or null at the largest or unread. */
export function bagStep(cs) {
  const g = bagExpandOf(cs), purse = goldOf(cs);
  return g && g.next ? { offer: g.next.offer, n: g.next.adds, gold: g.next.gold, cap: g.cap, left: (purse || 0) - g.next.gold, short: purse === null || purse < g.next.gold } : null;
}

const press = (label, act, off) => IK.btn(label, { act, off });
function askHtml(b) {
  const q = t('chests.bag_ask', { n: whole(b.n), price: gold(b.gold) });
  return '<div class="hw-confirm is-on" role="alertdialog" aria-label="' + esc(q) + '"><p class="hw-confirm-q">' + esc(q) + '</p>'
    + IK.row(t('chests.bag_slots'), whole(b.cap) + ' → ' + whole(b.cap + b.n)) + IK.row(t('chests.gold_left'), gold(b.left), { tone: 'gold' })
    + '<div class="hw-confirm-do">' + press(t('controls.cancel'), 'bag-no', false) + IK.btn(t('chests.bag_do'), { primary: true, act: 'bag-yes' }) + '</div></div>';
}

/** Shown while the hero is in town; more of it while the Storage window is open. */
export function patchStoreRow(root, st, ctx) {
  const row = root.querySelector('.iv-store'), h = huntOf(st.cs), sc = st.sc, busy = !!sc.pending;
  const on = st.loaded && !(h && !h.ended), beside = on && !!ctx.wm && ctx.wm.openIds().includes('storage'), b = beside ? bagStep(st.cs) : null;
  if (sc.bagAsk && !(b && b.offer === sc.bagAsk.offer && b.gold === sc.bagAsk.gold)) sc.bagAsk = null;
  prop(row, 'hidden', !on);
  markup(row, !on ? '' : sc.bagAsk && b ? askHtml(b) : press(t('chests.materials'), 'put-materials', busy || !materialsOf(st).length)
    + (beside ? press(t('chests.matching'), 'put-matching', busy || !matchingOf(st).length) : '')
    + (b ? press(t('chests.bag_grow', { n: whole(b.n), price: gold(b.gold) }), 'bag-grow', busy || b.short) : ''));
}

/** One of the row's presses; true when it was one. */
export function actStoreRow(ctx, action, repaint) {
  const st = stateOf(ctx), sc = st.sc;
  const send = (fn, busy, done) => runIntent(Object.assign(sc, { menu: null, msgAt: null }), repaint, fn, busy, done, st.cs);
  if (action === 'bag-no') { sc.bagAsk = null; repaint(); return true; }
  if (action === 'put-materials' || action === 'put-matching') {
    const ids = action === 'put-materials' ? materialsOf(st) : matchingOf(st);
    if (!sc.pending && ids.length) send(() => moveStorageMany(st.account, st.cs, ids, 'deposit', depositChest()), t('bag.putting_away'), (r) => t('chests.deposited_n', { count: r.count }));
    return true;
  }
  const b = action === 'bag-grow' || action === 'bag-yes' ? bagStep(st.cs) : null;
  if (action === 'bag-grow') { if (b && !b.short && !sc.pending) { sc.bagAsk = { offer: b.offer, gold: b.gold }; repaint(); } return true; }
  if (action === 'bag-yes') {
    const ask = sc.bagAsk;
    sc.bagAsk = null;
    if (!ask || !b || b.offer !== ask.offer || b.gold !== ask.gold) repaint();
    else send(() => st.cs.edgeIntent('unlock_buy', { offer: ask.offer, shown: ask.gold }), t('chests.bag_growing'), () => t('chests.bag_grown', { n: whole((bagExpandOf(st.cs) || { cap: 0 }).cap) }));
    return true;
  }
  return false;
}
