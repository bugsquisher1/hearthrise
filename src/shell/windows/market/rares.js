// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/rares.js — BROWSE'S RARES: ONE ROW A PIECE FOR SALE, CHEAPEST FIRST (lane/market-pieces-client, 2026-12-15;
// 13-market.md 2.3, 1271-market-pieces.sql hr_market_pieces).
//
// The Rares kind of Browse. A Rare, Very Rare or Signature is one piece, so it has no page of asks: each row is one listing, read whole
// from the server's row (its base's icon in its rarity's frame, its name, Traits and ranks, item Level, where it was found, the price and
// the time left), and says which hero of the account it suits (piece-suits.js). A slot and a rarity narrow it; More reads the next page
// by the server's cursor. Nobody's name: the read holds none.
// BUY ASKS ONCE (the house confirm): the first press says the price and what it leaves; a second press of the same row at the same price
// sends ONE market_piece_buy with that price as its ceiling (the server charges the locked listing and refuses above it). A lost answer
// keeps its key, so the next press is the server's replay. Your own row reads Yours, with Cancel.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { goldOf } from '../../../session/item-sections.js';
import { withNeed } from '../../gear-gate.js';
import { marketPieceBuy } from '../../../session/market-intents.js';
import { marketKey, answerLost } from '../../../session/market-gesture.js';
import { refusalText } from '../../intent-words.js';
import { pieceTitle } from '../../market-news.js';
import { goldWords } from '../../market-model.js';
import { slotPicks, rarityPicks, pieceLines, pieceLeftWords, pieceAskStep } from '../../market-pieces.js';
import { pieceSuits } from '../../piece-suits.js';
import { showTip, hideTip } from '../item-tip.js';
import { heroGroundOf } from '../../widgets/first-target.js';
import { readRares, rereadAll, holdGesture, dropGesture, cancelWord } from './state.js';
import { t } from '../../../render/player-text.js';
import { mw } from './iron-words.js';

/** The kind Browse shows Rares under (kind-row.js `extra`): the bag's word for its pieces. */
export const RARES_KIND = 'pieces';

const options = (list) => list.map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join('');

/** The Rares view's two filters, in Browse's find row beside the kinds (one row on a phone's sheet: the search gives way). */
export function raresFindHtml() {
  return '<span class="hw-mk-rfind" hidden>'
    + '<select class="hh-select" data-hs-act="mr-slot" aria-label="' + esc(t('shop.piece_all_slots')) + '">' + options(slotPicks()) + '</select>'
    + '<select class="hh-select" data-hs-act="mr-rarity" aria-label="' + esc(t('shop.piece_all_rarities')) + '">' + options(rarityPicks()) + '</select></span>';
}

/** The Rares view's skeleton (inside Browse's pane). */
export function raresHtml() {
  return '<section class="hw-mk-rares" hidden>'
    + '<ul class="hw-ledger hw-mk-rlist" aria-label="' + esc(t('bag.piece_strip')) + '"></ul><p class="hh-empty hw-mk-rnone"></p>'
    + '<button type="button" class="hh-tool hw-mk-rmore" data-hs-act="mr-more" hidden>' + esc(t('shop.rares_more')) + '</button></section>';
}

function rowLi(ctx, l) {
  return element(ctx.doc, '<li class="hw-line hw-mk-rrow" data-hs-act="mr-row" data-listing="' + esc(l.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, l.piece) + '</span>'
    + '<span class="hw-line-name"><b></b><small class="hw-mk-rtraits"></small><small class="hw-mk-rfound"></small></span>'
    + '<span class="hw-mk-rprice"><b class="hw-mk-rask"></b><small class="hw-mk-rleft"></small></span>'
    + '<span class="hw-mk-racts"><span class="hw-mk-yours" hidden>' + esc(t('shop.piece_yours')) + '</span>'
    + '<button type="button" class="hh-tool" data-hs-act="mr-buy" data-listing="' + esc(l.id) + '"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="mk-cancel" data-listing="' + esc(l.id) + '" hidden>' + esc(t('controls.cancel')) + '</button></span></li>');
}

const heroesOf = (ctx, cs) => (ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [cs]);

/** The row's question once its Buy is pressed: "Buy Rare Steel Helm for 30,000 gold? Left after: 30,000 gold". Pure. */
export function askWords(l, purse) {
  return purse === null || purse === undefined ? t('shop.piece_buy_ask', { name: pieceTitle(l.piece), price: goldWords(l.ask) })
    : t('shop.piece_buy_ask_left', { name: pieceTitle(l.piece), price: goldWords(l.ask), left: goldWords(purse - l.ask) });
}

/** What one row's Buy says and whether it may be pressed: { label, off, why }. `held` the gesture of a lost answer on it, `asking` its
    Buy asked, `purse` the account's gold (null: unread). Pure. */
export function buyWords(l, o) {
  if (o.held) return { label: t('controls.try_again'), off: false, why: null };
  const short = o.purse !== null && o.purse !== undefined && o.purse < l.ask ? t('shop.piece_need_gold', { gold: goldWords(l.ask - o.purse) }) : null;
  return { label: o.asking ? t('shop.piece_buy_confirm', { price: goldWords(l.ask) }) : short || t('controls.buy'), off: !!short, why: short };
}

/** Paint the Rares view. `on`: Browse is showing it. */
export function patchRares(v, pane, on) {
  const { cs, sc, ctx } = v;
  const box = pane.querySelector('.hw-mk-rares');
  const find = pane.querySelector('.hw-mk-rfind');
  prop(box, 'hidden', !on);
  prop(find, 'hidden', !on);
  cls(pane, 'is-rares', on);
  if (!on) return;
  const f = sc.rares;
  if (f.rows === null) readRares(ctx, cs, sc);
  prop(find.querySelector('[data-hs-act="mr-slot"]'), 'value', f.slot);
  prop(find.querySelector('[data-hs-act="mr-rarity"]'), 'value', f.rarity);
  const list = f.rows || [];
  /* an asked Buy stands only while its row does, at the price it asked at */
  if (sc.rareAsk && !list.some((l) => pieceAskStep(sc.rareAsk, l) === 'go')) sc.rareAsk = null;
  const purse = goldOf(cs), now = Date.now(), heroes = heroesOf(ctx, cs);
  rows(box.querySelector('.hw-mk-rlist'), list, {
    key: (l) => l.id,
    build: (l) => rowLi(ctx, l),
    patch: (li, l) => {
      const suit = l.mine ? null : pieceSuits(heroes, l.piece, cs);
      const lines = pieceLines(l.piece, suit ? suit.name : '');
      text(li.querySelector('b'), pieceTitle(l.piece));
      /* ...and what the viewed hero still needs to wear its base (gear-gate.js, the stacks' rows' own) */
      text(li.querySelector('.hw-mk-rtraits'), withNeed(cs, l.piece.base, lines.traits));
      text(li.querySelector('.hw-mk-rask'), goldWords(l.ask));
      text(li.querySelector('.hw-mk-rleft'), pieceLeftWords(l, now));
      const held = !!(sc.gesture && sc.gesture.kind === 'pbuy' && sc.gesture.listing === l.id);
      const asking = !held && pieceAskStep(sc.rareAsk, l) === 'go';
      /* THE ASK IS DRAWN ON ITS ROW (Browse's own Buy asks the same way): the question and what it leaves, in place of where it was found */
      text(li.querySelector('.hw-mk-rfound'), asking ? askWords(l, purse) : lines.found);
      const w = buyWords(l, { held: held && !sc.pending, asking, purse });
      const buy = li.querySelector('[data-hs-act="mr-buy"]');
      prop(buy, 'hidden', l.mine);
      text(buy, w.label);
      cls(buy, 'is-primary', asking);
      /* asked, the press says the price itself: the price column gives it its room */
      cls(li, 'is-asking', asking || held);
      prop(buy, 'disabled', v.off || w.off || (sc.pending && !held));
      attr(buy, 'data-off-why', v.offWhy || w.why);
      prop(li.querySelector('.hw-mk-yours'), 'hidden', !l.mine);
      const cancel = li.querySelector('[data-hs-act="mk-cancel"]');
      prop(cancel, 'hidden', !l.mine);
      prop(cancel, 'disabled', sc.pending);
      text(cancel, cancelWord(sc, l.id));
    },
  });
  const none = box.querySelector('.hw-mk-rnone');
  text(none, f.rows === null ? t('shop.rares_reading') : list.length ? '' : t('shop.rares_none'));
  cls(none, 'is-on', !list.length);
  prop(box.querySelector('[data-hs-act="mr-more"]'), 'hidden', !f.next);
  prop(box.querySelector('[data-hs-act="mr-more"]'), 'disabled', sc.pending);
}

/* ONE PRESS, ONE KEY: the row's price is the most it may cost. */
async function runBuy(o, l) {
  const { ctx, cs, sc, repaint } = o;
  const g = sc.gesture && sc.gesture.kind === 'pbuy' && sc.gesture.listing === l.id ? sc.gesture
    : holdGesture(sc, { kind: 'pbuy', listing: l.id, max: l.ask, key: marketKey(), name: pieceTitle(l.piece) });
  sc.rareAsk = null;
  sc.pending = true;
  sc.msg = t('shop.piece_buying');
  repaint();
  let r;
  try { r = await marketPieceBuy(ctx.account, cs, { listing: g.listing, max: g.max, key: g.key }); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  if (answerLost(r)) { sc.msg = mw('shop.offer_lost'); repaint(); return; }
  dropGesture(sc);
  if (r.ok) sc.iron.kick = 3;
  sc.msg = r.ok ? mw('shop.piece_bought', { name: g.name, price: goldWords(r.receipt && Number.isSafeInteger(r.receipt.ask) ? r.receipt.ask : g.max) }) : refusalText(r, cs);
  repaint();
  await rereadAll(ctx, cs, sc);
}

/** The Rares view's presses. True when one was handled. */
export function actRares(o, action, ev, el) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.rares;
  if (action === 'mr-row') {
    const l = (f.rows || []).find((x) => x.id === el.getAttribute('data-listing'));
    if (ev.type === 'mouseover') { if (l) showTip(ctx.doc, el, l.piece.base, { piece: l.piece, ground: heroGroundOf(cs) }); return false; }
    if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
    return false;
  }
  if ((action === 'mr-slot' || action === 'mr-rarity') && ev.type === 'change') {
    f[action === 'mr-slot' ? 'slot' : 'rarity'] = el.value;
    f.rows = null; f.next = null;
    sc.rareAsk = null;
    repaint();
    readRares(ctx, cs, sc);
    return false;
  }
  if (ev.type !== 'click') return false;
  if (action === 'mr-more') { if (!sc.pending) readRares(ctx, cs, sc, true); return true; }
  if (action === 'mr-buy') {
    const l = (f.rows || []).find((x) => x.id === el.getAttribute('data-listing'));
    if (!l || sc.pending || el.disabled) return true;
    const held = sc.gesture && sc.gesture.kind === 'pbuy' && sc.gesture.listing === l.id;
    if (!held && pieceAskStep(sc.rareAsk, l) === 'ask') {
      sc.rareAsk = { listing: l.id, ask: l.ask };
      sc.msg = '';
      repaint();
      return true;
    }
    runBuy(o, l);
    return true;
  }
  /* Cancel on your own row is My listings' (browse.js cancelListing, mk-cancel) */
  return false;
}
