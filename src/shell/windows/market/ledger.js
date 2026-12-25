// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/ledger.js — MY LISTINGS AND HISTORY: THE ACCOUNT'S OWN BOOK.
//
// Both read hr_market_mine, the account's own rows only. My listings: "2 of 3 left · 240
// each · 6 days left · received 230" with Cancel, which any hero of the account may press.
// Wanted (market release 1, wanted.js) stands over the listings, one line each with Cancel.
// History: 30 days of sales, purchases, returns and fees, with List again on anything that
// came back and Buy again on anything bought. The other party is never named: the server's
// rows hold no name to show.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, cls, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { traitWords } from '../../piece-words.js';
import { pieceTitle } from '../../market-news.js';
import { goldWords } from '../../market-model.js';
import { pieceLeftWords } from '../../market-pieces.js';
import { withNeed } from '../../gear-gate.js';
import { bankOf, nameOf } from '../../../session/item-sections.js';
import { listingWords, historyWords, twinKeys } from '../../market-model.js';
import { sellStack, readItem, setView, cancelWord } from './state.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { cancelListing } from './browse.js';
import { wantedMineHtml, patchWantedMine, slotGlyph } from './wanted.js';
import { critName } from '../../market-wanted.js';
import { t } from '../../../render/player-text.js';

/** The two ledger panes' skeletons. */
export function ledgerHtml() {
  return '<section class="hw-pane hw-mk-book" data-pane="mine">' + wantedMineHtml() + '<ul class="hw-ledger hw-mk-mine"></ul>'
    + '<div class="hw-mk-none"><p class="hh-empty hw-mk-none-p"></p><button type="button" class="hw-primary is-on" data-hs-act="mk-to-sell">' + t('controls.list_item') + '</button></div>'
    + '<p class="hw-cap hw-mk-caps"></p></section>'
    + '<section class="hw-pane hw-mk-book" data-pane="history"><ul class="hw-ledger hw-mk-hist"></ul><p class="hh-empty hw-mk-hist-none"></p></section>';
}

/* The hero a listing came from, by the server's slot: this account's own, never another's. */
function heroName(ctx, slot) {
  const c = ctx.account && typeof ctx.account.character === 'function' ? ctx.account.character(slot) : null;
  return c ? nameOf(c) : null;
}

/* A single piece's name with each Trait and its rank */
const pieceLine = (p) => { const tr = traitWords(p); return pieceTitle(p) + (tr ? ' · ' + tr : ''); };

/** My listings' row for one of this account's piece listings: "1,200 gold · 6 days left · listed by Wenna". Pure. */
export function pieceListingWords(l, now, by) {
  const vars = { price: goldWords(l.ask), left: pieceLeftWords(l, now) };
  return by ? t('shop.piece_mine_by', Object.assign(vars, { hero: by })) : t('shop.piece_mine', vars);
}

/** Paint whichever of the two is showing. */
export function patchLedger(v) {
  const { sc, root, ctx } = v;
  const now = Date.now();
  const mine = sc.mine;
  if (sc.tab === 'mine') {
    /* the stacks and the single pieces (1271-market-pieces.sql) in one book, the newest first (a later end is a later listing) */
    const list = mine ? mine.listings.concat(mine.pieces.map((p) => Object.assign({ isPiece: true }, p))).sort((a, b) => (b.expiresAt || 0) - (a.expiresAt || 0)) : [];
    rows(root.querySelector('.hw-mk-mine'), list, {
      key: (l) => l.id,
      build: (l) => element(ctx.doc, '<li class="hw-line"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, l.isPiece ? l.piece : l.item) + '</span><span class="hw-line-name"><b>'
        + esc(l.isPiece ? pieceLine(l.piece) : itemName(l.item)) + '</b><small></small></span>'
        + '<button type="button" class="hh-tool" data-hs-act="mk-cancel" data-listing="' + esc(l.id) + '">' + t('controls.cancel') + '</button></li>'),
      patch: (li, l) => {
        const by = heroName(ctx, l.hero);
        text(li.querySelector('small'), l.isPiece ? pieceListingWords(l, now, by) : withNeed(v.cs, l.item, listingWords(l, now) + (by ? t('market.listed_by', { by }) : '')));
        prop(li.querySelector('button'), 'disabled', sc.pending);
        text(li.querySelector('button'), cancelWord(sc, l.id));
      },
    });
    /* the account's Wanted over its listings, and "For sale" heads the listings only when both stand */
    patchWantedMine(root, v);
    prop(root.querySelector('.hw-mk-sale-h'), 'hidden', !list.length);
    const bare = !!mine && !list.length;
    cls(root.querySelector('.hw-mk-none'), 'is-on', bare);
    cls(root.querySelector('.hw-mk-none-p'), 'is-on', bare);
    text(root.querySelector('.hw-mk-none-p'), t('market.nothing_listed'));
    const today = mine ? mine.today : {};
    text(root.querySelector('.hw-mk-caps'), !mine || !sc.rules ? '' : t('market.of_listings_up_of_listed_today', { list: whole(list.length), maxListings: whole(sc.rules.maxListings), number: whole(Number(today.listed) || 0), maxListsPerDay: whole(sc.rules.maxListsPerDay) }) + (list.length ? ' ' + t('shop.cancel_note') : ''));
    return;
  }
  const hist = mine ? mine.history : [];
  /* a piece back in the account's Rares lists again from its own sheet; a piece bought is one of a kind, so it has no Buy again */
  const free = new Set(freePiecesOf(v.cs).map((p) => p.id));
  rows(root.querySelector('.hw-mk-hist'), hist, {
    key: twinKeys((h) => [h.at, h.what, h.item || h.crit.slot, h.qty, h.piece && h.piece.id ? h.piece.id : ''].join(':')),
    build: (h) => {
      const back = !h.isWanted && (h.what === 'returned' || h.what === 'cancelled');   // a Wanted sends gold home, not goods to list
      const again = h.piece ? (back && h.piece.id && free.has(h.piece.id) ? ['mk-list-again', t('controls.list_again')] : null)
        : h.what === 'bought' ? ['mk-buy-again', t('controls.buy_again')] : back ? ['mk-list-again', t('controls.list_again')] : null;
      return element(ctx.doc, '<li class="hw-line"><span class="hw-ico">' + (h.crit ? slotGlyph(ctx.glyphs, h.crit.slot) : itemIconHtml(ctx.glyphs, h.piece || h.item)) + '</span><span class="hw-line-name"><b></b><small></small></span>'
        + (again ? '<button type="button" class="hh-tool" data-hs-act="' + again[0] + '" data-item="' + esc(h.item) + '" data-qty="' + h.qty + '"'
          + (h.piece && h.piece.id ? ' data-piece="' + esc(h.piece.id) + '"' : '') + '>' + again[1] + '</button>' : '') + '</li>');
    },
    patch: (li, h) => {
      const w = historyWords(h, now, h.crit ? critName(h.crit) : '');
      text(li.querySelector('b'), w.line);
      text(li.querySelector('small'), h.item ? withNeed(v.cs, h.item, w.when) : w.when);
      const b = li.querySelector('button');
      if (b) prop(b, 'disabled', sc.pending);
    },
  });
  const none = root.querySelector('.hw-mk-hist-none');
  text(none, mine && !hist.length ? t('market.no_history_yet_kept_30_days') : '');
  cls(none, 'is-on', !!(mine && !hist.length));
}

/** Browse opened on item `id`, whatever stood there: History's Buy Again, and a link from another window (goto.js). */
export function browseOn(ctx, cs, sc, id) {
  sc.tab = 'browse';
  sc.pick = id;
  sc.want = 1;
  sc.paged = true;
  sc.msg = '';
  setView(cs, 'cat', 'all');
  readItem(ctx, cs, sc, id);
}

/** The ledger's presses. True when one was handled. */
export function actLedger(o, action, ev, el) {
  if (ev.type !== 'click') return false;
  const { ctx, cs, sc, repaint } = o;
  if (action === 'mk-buy-again') {
    browseOn(ctx, cs, sc, el.getAttribute('data-item'));
    repaint();
    return true;
  }
  if (action === 'mk-list-again' && el.getAttribute('data-piece')) {
    /* a Rare back in the account's pieces: Sell's Rares on it, its last price in the box (the account's own History) */
    const pid = el.getAttribute('data-piece');
    const last = sc.mine ? sc.mine.history.find((h) => h.what === 'listed' && h.piece && h.piece.id === pid && Number.isSafeInteger(h.each)) : null;
    sellStack(sc, pid, 'pieces', { each: last ? last.each : undefined });
    repaint();
    return true;
  }
  if (action === 'mk-list-again') {
    const id = el.getAttribute('data-item');
    const last = sc.mine ? sc.mine.history.find((h) => h.what === 'listed' && h.item === id && Number.isSafeInteger(h.each)) : null;
    /* what came back, or what Storage still holds of it */
    const held = (bankOf(cs) || []).find((r) => r.id === id), back = Number(el.getAttribute('data-qty')) || undefined;
    sellStack(sc, id, 'storage', { qty: back && held ? Math.min(back, held.qty) : back, each: last ? last.each : undefined });
    repaint();
    readItem(ctx, cs, sc, id);
    return true;
  }
  return false;
}
