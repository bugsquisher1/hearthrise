// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-books.js — MY LISTINGS AND HISTORY: THE LEDGER OPEN ON BOTH PAGES (?ui=iron; iron.js holds the frame).
//
// My Listings: goods on the left page; Rares, the account's Wanted and the counts on the right. History: gold spent on the left; gold received
// and what came back on the right. Both are hr_market_mine's rows and the presses are browse.js's, wanted.js's and ledger.js's. The 30-day sums
// are the server's own (`totals`): its rows stop at 200, so a sum made here could be short, and without `totals` none is shown.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, attr, prop, markup } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { itemName, itemNameFor } from '../../widgets/bits.js';
import { pieceName } from '../../piece-words.js';
import { marksOf, traitMark } from '../../trait-tip.js';
import { twinKeys } from '../../market-model.js';
import { critShort, critName } from '../../market-wanted.js';
import { slotGlyph } from './wanted.js';
import { nameOf } from '../../../session/item-sections.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { cancelAsked } from './state.js';
import { pieceSmall } from './iron-rares.js';
import { gp, agoShort, leftShort, leafHtml, rowEl, cell, setRow, noneIn, rowsHtml } from './iron-parts.js';

const title = (word, k) => '<h3 class="mk-lt"' + (k ? ' data-lt="' + k + '"' : '') + '><span>' + esc(word) + '</span><small></small></h3>';
const ink = (act, a) => '<button type="button" class="mk-ink" data-hs-act="' + act + '"' + Object.entries(a).map(([k, x]) => ' ' + k + '="' + esc(String(x)) + '"').join('') + '>' + esc(t('controls.cancel')) + '</button>';

export const mineHtml = () => '<div class="mk-leaf is-l">' + title(t('market.mi_goods')) + leafHtml('mine', [[t('market.mi_item')], [t('market.mi_left'), 'r'], [t('market.mi_expires'), 'r'], [''], [t('market.price_each'), 'r is-acct']], 'mgoods', { cls: 'is-two' }) + '</div>'
  + '<div class="mk-leaf is-r">' + title(t('bag.piece_strip')) + leafHtml('minep', [[t('market.mi_item')], [t('market.mi_expires'), 'r'], [''], [t('shop.piece_price'), 'r is-acct']], 'mrares', { cls: 'is-two' })
  + '<div class="mk-wantbox" hidden>' + title(t('market.want_head'), 'want') + leafHtml('minep', [[t('market.mi_item')], [t('market.mi_expires'), 'r'], [''], [t('market.want_most_each'), 'r is-acct']], 'mwant', { cls: 'is-two' }) + '</div><div class="mk-sums"></div></div>';

const heroName = (ctx, slot) => { const c = ctx.account && typeof ctx.account.character === 'function' ? ctx.account.character(slot) : null; return c ? nameOf(c) : null; };
function patchCancel(li, sc, act, id) {
  const b = li.querySelector('.mk-ink'), asked = act !== 'mw-cancel' && cancelAsked(sc, id);
  text(b, asked ? t('market.mi_confirm') : t('controls.cancel')); prop(b, 'disabled', sc.pending); attr(b, 'aria-pressed', asked ? 'true' : null);
}
/* "Rare Helmet": a Wanted for any piece of a kind, by its terms */
export function patchMine(v) {
  const { sc, root, ctx } = v, mine = sc.mine, now = Date.now(), goods = mine ? mine.listings : [], pieces = mine ? mine.pieces : [], want = mine ? mine.wanted : [];
  rows(root.querySelector('[data-l="mgoods"]'), goods, {
    key: (l) => l.id,
    build: (l) => rowEl(ctx, 'mine', l.item, {}, [['n', 'r'], ['left', 'r'], ['do', 'r', ink('mk-cancel', { 'data-listing': l.id })], ['each', 'r g is-acct']], { two: true, plain: true }),
    patch: (li, l) => {
      const by = heroName(ctx, l.hero);
      setRow(li, itemName(l.item), l.for ? t('market.mi_offer_to', { name: l.for }) : by ? t('market.mi_listed_by', { name: by }) : '');
      text(cell(li, 'n'), t('market.mi_of', { n: whole(l.qty), max: whole(l.listed) })); text(cell(li, 'left'), leftShort(l.expiresAt, now)); text(cell(li, 'each'), gp(l.each));
      patchCancel(li, sc, 'mk-cancel', l.id);
    },
  });
  rows(root.querySelector('[data-l="mrares"]'), pieces, {
    key: (l) => l.id,
    build: (l) => rowEl(ctx, 'minep', l.piece, {}, [['left', 'r'], ['do', 'r', ink('mk-cancel', { 'data-listing': l.id })], ['ask', 'r g is-acct']], { two: true, plain: true, rarity: l.piece.rarity }),
    patch: (li, l) => { attr(li, 'data-traits', traitMark(marksOf(l.piece)) || null); setRow(li, pieceName(l.piece), pieceSmall(l.piece)); text(cell(li, 'left'), leftShort(l.expiresAt, now)); text(cell(li, 'ask'), gp(l.ask)); patchCancel(li, sc, 'mk-cancel', l.id); },
  });
  noneIn(root, 'mgoods', goods.length ? '' : mine ? t('market.mi_nothing_listed') : t('market.mi_loading'));
  noneIn(root, 'mrares', pieces.length ? '' : mine ? t('market.mi_nothing_listed') : t('market.mi_loading'));
  prop(root.querySelector('.mk-wantbox'), 'hidden', !want.length);
  text(root.querySelector('[data-lt="want"] small'), mine && mine.maxWanted !== null ? t('market.mi_of', { n: whole(want.length), max: whole(mine.maxWanted) }) : '');
  rows(root.querySelector('[data-l="mwant"]'), want, {
    key: (w) => w.id,
    build: (w) => rowEl(ctx, 'minep', w.item || w.crit.slot, {}, [['left', 'r'], ['do', 'r', ink('mw-cancel', { 'data-wanted': w.id })], ['each', 'r g is-acct']], { two: true, plain: true, rarity: w.crit ? w.crit.rarity : '', art: w.crit ? slotGlyph(ctx.glyphs, w.crit.slot) : '' }),
    patch: (li, w) => {
      setRow(li, w.item ? itemName(w.item) : critName(w.crit), w.item ? t('market.mi_bought_of', { n: whole(w.qtyWanted - w.qtyLeft), max: whole(w.qtyWanted) }) : critShort(w.crit));
      text(cell(li, 'left'), leftShort(w.expiresAt, now)); text(cell(li, 'each'), gp(w.maxEach)); patchCancel(li, sc, 'mw-cancel', w.id);
    },
  });
  const value = goods.reduce((n, l) => n + l.qty * l.each, 0) + pieces.reduce((n, l) => n + l.ask, 0), sum = mine ? mine.totals : null, r = sc.rules;
  /* earned: the server's 30 days, for a listing that sold out leaves this page and takes its gold with it */
  markup(root.querySelector('.mk-sums'), mine && r ? rowsHtml([[t('market.mi_active'), t('market.mi_of', { n: whole(goods.length + pieces.length), max: whole(r.maxListings) })], [t('market.mi_listed_today'), t('market.mi_of', { n: whole((Number(mine.today.listed) || 0) + (Number(mine.today.wanted) || 0)), max: whole(r.maxListsPerDay) })],
    [t('market.mi_listed_value'), gp(value), 'gold']].concat(sum ? [[t('market.mi_earned'), gp(sum.received), 'gold']] : [])) : '');
}

/* ── HISTORY ── */
const HEAD = (k) => [[t('market.mi_item')], [t('market.mi_date'), 'r'], [''], [k, 'r is-acct']];
export const historyHtml = () => '<div class="mk-leaf is-l">' + title(t('market.mi_spent')) + leafHtml('hist', HEAD(t('market.mi_paid')), 'spent', { cls: 'is-two' }) + '<div class="mk-sums" data-s="spent" hidden></div></div>'
  + '<div class="mk-leaf is-r">' + title(t('market.mi_gold_received')) + leafHtml('hist', HEAD(t('market.mi_received')), 'got', { cls: 'is-two' }) + '<div class="mk-sums" data-s="received" hidden></div>' + title(t('market.mi_returned')) + leafHtml('hist', HEAD(''), 'back', { cls: 'is-two is-back' }) + '</div>';

const KIND = Object.freeze({ sold: 'market.mi_sold', bought: 'market.mi_bought', listed: 'market.ir_fee', wanted: 'market.mi_post_fee', returned: 'market.mi_expired', cancelled: 'market.mi_canceled_kind', declined: 'market.mi_declined' });
const FEES = Object.freeze(['listed', 'wanted']);   // their gold is the fee, so the price beside it says whose it is
const WANTED_BACK = Object.freeze({ returned: 'market.mi_wanted_expired', cancelled: 'market.mi_wanted_canceled' });
const again = (h, free) => { const back = h.what === 'returned' || h.what === 'cancelled' || h.what === 'declined';
  return h.isWanted ? null : h.piece ? (back && h.piece.id && free.has(h.piece.id) ? 'mk-list-again' : null) : h.what === 'bought' ? 'mk-buy-again' : back ? 'mk-list-again' : null; };
export function patchHistory(v) {
  const { cs, sc, root, ctx } = v, mine = sc.mine, now = Date.now(), all = mine ? mine.history.filter((h) => h.gold || (h.what !== 'listed' && h.what !== 'wanted')) : [], free = new Set(freePiecesOf(cs).map((p) => p.id));
  /* a Wanted's posting took its fee and the gold it holds: only the fee is spent (the sum below says the same), the rest is on My Listings */
  const moved = (h) => (h.what === 'wanted' ? h.fee || 0 : Math.abs(h.gold));
  const part = { got: all.filter((h) => h.what === 'sold'), spent: all.filter((h) => h.gold < 0 && moved(h)), back: [] };
  part.back = all.filter((h) => h.what !== 'sold' && h.gold >= 0);
  for (const k of ['spent', 'got', 'back']) {
    rows(root.querySelector('[data-l="' + k + '"]'), part[k], {
      key: twinKeys((h) => [h.at, h.what, h.item || h.crit.slot, h.qty, h.piece && h.piece.id ? h.piece.id : ''].join(':')),
      build: (h) => {
        const a = again(h, free);
        return rowEl(ctx, 'hist', h.piece || h.item || h.crit.slot, {}, [['at', 'r'], ['do', 'r', a ? '<button type="button" class="mk-ink" data-hs-act="' + a + '" data-item="' + esc(h.item) + '" data-qty="' + h.qty + '"' + (h.piece && h.piece.id ? ' data-piece="' + esc(h.piece.id) + '"' : '') + '>' + esc(t(a === 'mk-buy-again' ? 'market.mi_buy_again' : 'market.mi_list_again')) + '</button>' : ''], ['gold', 'r g is-acct']], { two: true, plain: true, rarity: h.piece ? h.piece.rarity : h.crit ? h.crit.rarity : '' });
      },
      patch: (li, h) => {
        const kind = t((h.isWanted && WANTED_BACK[h.what]) || KIND[h.what] || 'market.mi_canceled_kind'), each = h.each ? gp(h.each) : '';
        setRow(li, h.crit ? critName(h.crit) : h.piece ? pieceName(h.piece) : h.qty ? whole(h.qty) + ' ' + itemNameFor(h.item, h.qty) : itemName(h.item), !each ? kind : t(FEES.includes(h.what) ? (h.qty > 1 ? 'market.mi_fee_each' : 'market.mi_fee_at') : h.qty > 1 ? 'market.mi_kind_each' : 'market.mi_named', { name: kind, value: each }));
        text(cell(li, 'at'), agoShort(h.at, now)); text(cell(li, 'gold'), h.gold ? gp(moved(h)) : '');
        const b = li.querySelector('button'); if (b) prop(b, 'disabled', sc.pending);
      },
    });
    noneIn(root, k, part[k].length ? '' : mine ? t('market.never_yet') : t('market.mi_loading'));
  }
  const sum = mine ? mine.totals : null;
  for (const k of ['spent', 'received']) { const s = root.querySelector('[data-s="' + k + '"]'); prop(s, 'hidden', !sum); markup(s, sum ? rowsHtml([[t('market.mi_30_days'), gp(sum[k]), 'gold']]) : ''); }
}
