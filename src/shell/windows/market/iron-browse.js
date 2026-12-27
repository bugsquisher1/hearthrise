// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron-browse.js — BROWSE, GOODS: THE LEDGER'S LIST AND THE BUY AND WANTED SHEET (?ui=iron; iron.js holds the frame).
//
// The list, the plan, the confirm and the lost answer are browse.js's own rules (listOf, wantedCount, buyStep) and its own presses (mk-*), and
// Wanted's are wanted.js's (mw-*): this file only draws them. The page is the server's (state.js readItem). WANTED stands beside Buy as the
// sheet's second face, and is the first face for an item nobody else sells.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, prop } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { BAG_CATS } from '../../bag-model.js';
import { kindWords } from '../../item-lore.js';
import { itemName, itemNameFor } from '../../widgets/bits.js';
import { nameWithTraits } from '../../piece-words.js';
import { goldOf } from '../../../session/item-sections.js';
import { BUY_CHIPS, MARKET_SORTS, planBuy } from '../../market-model.js';
import { wantHold, WANTED_KIND } from '../../market-wanted.js';
import { viewOf, readItem } from './state.js';
import { listOf, wantedCount, buyStep, emptyOf } from './browse.js';
import { wantShown, wantFill } from './wanted.js';
import { RARES_KIND } from './rares.js';
import { gp, whole0, agoShort, leafHtml, rowEl, cell, setRow, noneIn, well, field, press, dealHtml, patchDeal, patchWell, patchChoice, headHtml, patchHead, nameCard, marketHtml, patchMarket, weigh, gateRow, needRow, lostRows, purseRows } from './iron-parts.js';

/** The fore-edge's index: the bag's kinds, then the single pieces.
 * @returns {{ act: string, attr: string, id: string, l: string, gap?: boolean }[]} */
export const browseIndex = () => [...BAG_CATS.filter(([id]) => id !== 'junk').map(([id, l]) => ({ act: 'mk-cat', attr: 'data-cat', id, l: id === 'ammo' ? t('market.mi_ammo') : id === 'all' ? t('market.mi_all_goods') : l })), { act: 'mk-cat', attr: 'data-cat', id: RARES_KIND, l: t('bag.piece_strip'), gap: true }, { act: 'mk-cat', attr: 'data-cat', id: WANTED_KIND, l: t('market.want_head') }];

export const goodsLeaf = () => leafHtml('browse', [[t('market.mi_item')], [t('market.for_sale'), 'r'], [t('market.mi_last_sold'), 'r'], [t('market.mi_lowest'), 'r is-acct']], 'goods',
  { pick: true, label: t('market.items'), more: '<button type="button" class="hh-tool mk-empty" data-hs-act="mk-to-sell" hidden>' + esc(t('market.mi_list_item')) + '</button>' });

/** The order the list stands in.
 * @returns {{ id: string, label: string, short?: string, opts: readonly (readonly string[])[], on: string }} */
export const sortDrop = (cs) => { const opts = MARKET_SORTS.map(([id, l]) => [id, SORT_WORD[id] ? t(SORT_WORD[id]) : l]), on = viewOf(cs).sort;
  return { id: 'sort', label: (opts.find(([id]) => id === on) || opts[0])[1], opts, on }; };
const SORT_WORD = Object.freeze({ price: 'market.mi_lowest', most: 'market.mi_sort_most', recent: 'market.mi_sort_recent' });

/* the pick follows a new kind or search: an item it no longer shows gives way to the list's first. An item opened from elsewhere (Buy Again) stays. */
function follow(v, list, view) {
  const { sc, ctx, cs } = v, key = sc.query + '|' + view.cat, had = sc.iron.list;
  if (had && had.key !== key && had.pick === sc.pick) sc.iron.moved = true;
  sc.iron.list = { key, pick: sc.pick };
  if (!list.length || (sc.pick && !sc.iron.moved)) return;
  const held = sc.pending || (sc.gesture && (sc.gesture.kind === 'buy' || sc.gesture.kind === 'want'));
  sc.iron.moved = false;
  if (held || list.some((s) => s.id === sc.pick)) return;
  sc.pick = list[0].id; sc.want = 1; sc.buyAsk = null; sc.iron.list.pick = sc.pick;
  readItem(ctx, cs, sc, sc.pick);
}

export function patchGoods(v) {
  const { cs, sc, root, ctx } = v, view = viewOf(cs), list = listOf(sc, view), now = Date.now();
  follow(v, list, view);
  rows(root.querySelector('[data-l="goods"]'), list, {
    key: (s) => s.id,
    build: (s) => rowEl(ctx, 'browse', s.id, { 'data-hs-act': 'mk-pick', 'data-item': s.id }, [['n', 'r'], ['ago', 'r'], ['low', 'r g is-acct']]),
    patch: (li, s) => {
      setRow(li, itemName(s.id), '', sc.pick === s.id, !s.forSale);
      text(cell(li, 'n'), s.forSale ? whole(s.forSale) : t('market.never_yet'));
      text(cell(li, 'ago'), s.lastAt === null ? '–' : agoShort(s.lastAt, now));
      text(cell(li, 'low'), s.forSale && s.lowest !== null ? gp(s.lowest) : '–');
    },
  });
  const bare = !sc.query && !!emptyOf(sc);
  noneIn(root, 'goods', list.length ? '' : sc.query ? (sc.query.trim().length < 2 ? '' : t('market.mi_no_items')) : sc.forSale === null ? t('market.mi_loading') : t('market.mi_nothing_for_sale'));
  prop(root.querySelector('.mk-empty'), 'hidden', !bare);
}

/* ── THE SHEET ── */
const face = (on, act, word, open) => '<button type="button" class="mk-face" role="tab" data-hs-act="' + act + '" aria-selected="' + on + '"' + (open ? ' data-face="' + open + '"' : '') + '>' + esc(word) + '</button>';
const faces = (want) => '<span class="mk-st mk-faces" role="tablist">' + face(!want, 'mw-back', t('controls.buy'), 'buy') + face(want, 'mw-open', t('market.want_head'), 'want') + '</span>';
export const buyHtml = () => headHtml().replace('</div>', faces(false) + '</div>') + marketHtml() + dealHtml(
  field(t('market.how_many'), BUY_CHIPS.filter(([n]) => n !== 'all').map(([n, l]) => press(n === 'afford' ? t('market.mi_max') : l, 'mk-want', { 'data-want': n })).join('') + well('mk-count', { label: t('market.how_many'), cls: 'is-end' }))
  + field(t('market.mi_send_to'), press(t('market.storage'), 'mi-deliver', { 'data-v': 'storage' }) + press(t('market.s_bag'), 'mi-deliver', { 'data-v': 'bag' })));
export const wantHtml = () => headHtml().replace('</div>', faces(true) + '</div>') + marketHtml() + dealHtml(field(t('market.how_many'), well('mw-qty', { label: t('market.how_many') })) + field(t('market.want_most_each'), well('mw-each', { label: t('market.want_most_each') })));

/** Which face the picked item shows: 'buy' | 'want' | '' (nothing picked). */
export function goodsMode(v) {
  const { sc } = v, page = pageOf(sc);
  if (!sc.pick) return '';
  const s = page ? page.item : null;
  /* the last one was just bought (or gone at the press): the sheet stays on Buy, so a second press where Buy was never posts a Wanted */
  if (sc.iron.bought === sc.pick) return 'buy';
  return page && s && s.listable && wantShown(sc, page, planBuy(page.asks, Infinity).available) ? 'want' : 'buy';
}
const pageOf = (sc) => (sc.page && sc.page.id === sc.pick ? sc.page : null);

export function patchGoodsSheet(v, mode) {
  const { sc, sheet } = v, page = pageOf(sc), id = sc.pick, s = page ? page.item : sc.known.get(id) || null;
  patchHead(sheet, nameWithTraits(id), kindWords(id));
  nameCard(sheet, id);
  const others = !!page && planBuy(page.asks, Infinity).available > 0, holding = !!sc.gesture && (sc.gesture.kind === 'buy' || sc.gesture.kind === 'want');
  prop(sheet.querySelector('[data-face="buy"]'), 'disabled', holding || (mode === 'want' && !others));
  prop(sheet.querySelector('[data-face="want"]'), 'disabled', holding || !s || !s.listable);
  if (mode === 'want') patchWant(v, page, s); else patchBuy(v, page, s);
}

function patchBuy(v, page, s) {
  const { cs, sc, ctx, sheet } = v, id = sc.pick, purse = goldOf(cs), asks = page ? page.asks : [];
  const g = sc.gesture && sc.gesture.kind === 'buy' && sc.gesture.item === id ? sc.gesture : null, lost = !!g && !sc.pending;
  const plan = g ? { lines: g.lines, qty: g.lines.reduce((n, l) => n + l.qty, 0), total: g.lines.reduce((n, l) => n + l.qty * l.each, 0) } : planBuy(asks, wantedCount(sc, asks, purse));
  const all = planBuy(asks, Infinity).available, off = v.off || !!g;
  patchMarket(sheet, v, id, page, plan);
  patchChoice(sheet, 'mk-want', 'data-want', sc.want, off || !all);
  patchChoice(sheet, 'mi-deliver', 'data-v', g ? g.deliver : viewOf(cs).deliver, off);
  patchWell(sheet, ctx.doc, 'mk-count', plan.qty || '', off || !all);
  if (sc.buyAsk && (g || buyStep(sc, id, plan) !== 'go')) sc.buyAsk = null;
  const asking = !g && !!sc.buyAsk, left = purse === null ? null : purse - plan.total, short = left !== null && left < 0, one = plan.lines.length ? plan.lines[0].each : 0, last = plan.lines.length ? plan.lines[plan.lines.length - 1].each : 0;
  const terms = [];
  if (asking) terms.push([t('market.mi_buy_q', { what: whole(plan.qty) + ' ' + itemNameFor(id, plan.qty), gold: gp(plan.total) })]);
  if (lost) terms.push(...lostRows(t('market.mi_purchase')), g.bought ? [t('market.mi_bought_so_far'), whole(g.bought)] : null);
  else {
    terms.push(needRow(cs, id));
    if (s && !s.listable) terms.push([t('market.mi_untradeable'), null, 'warn']);
    if (plan.qty) terms.push(one === last ? [t('market.price_each'), gp(one), 'gold'] : [t('market.mi_price_range'), t('market.mi_range', { lo: whole(one), hi: whole(last) }), 'gold'], one !== last && [t('market.mi_avg_each'), gp(Math.round(plan.total / plan.qty)), 'gold']);
    terms.push(...(gateRow(sc) ? [gateRow(sc)] : plan.qty ? purseRows(ctx, cs, plan.total) : []));
  }
  const why = v.offWhy || (short ? t('market.need_more', { left: gp(-left) }) : null);
  patchDeal(sheet, { terms, label: t('market.mi_total_cost'), amount: gp(plan.total),
    back: asking || lost ? { act: 'mk-forget', label: t('controls.cancel') } : null,
    go: { act: 'mk-buy', label: lost ? t('controls.try_again') : asking || !plan.qty ? t('controls.buy') : t('market.buy_for', { qty: whole(plan.qty), total: gp(plan.total) }), off: v.off || !plan.qty || (short && !g), why, sel: asking } });
  weigh(v, { id, name: itemName(id), qty: plan.qty, total: plan.total, price: plan.qty ? plan.total / plan.qty : null, typical: s ? s.typical : null, quiet: !plan.qty });
}

function patchWant(v, page, s) {
  const { cs, sc, ctx, sheet } = v, id = page.id, f = sc.wform;
  const g = sc.gesture && sc.gesture.kind === 'want' && sc.gesture.item === id ? sc.gesture : null, lost = !!g && !sc.pending, off = v.off || !!g;
  wantFill(sc, id, s);
  patchMarket(sheet, v, id, page, null);
  patchWell(sheet, ctx.doc, 'mw-qty', g ? g.qty : f.qty, off);
  patchWell(sheet, ctx.doc, 'mw-each', g ? g.each : f.each, off);
  const qty = g ? g.qty : whole0(f.qty), each = g ? g.each : whole0(f.each), hold = wantHold(sc.rules, qty, each);
  const bad = g ? null : wantStop(sc, s, qty, each), cost = hold ? hold.held + hold.fee : 0, purse = goldOf(cs), short = !bad && purse !== null && purse < cost;
  const terms = lost ? lostRows(t('market.want_head')) : [[t('market.mi_gold_held'), gp(hold ? hold.held : 0), 'gold'], [t('market.mi_post_fee'), gp(hold ? hold.fee : 0) + '*', 'gold'], needRow(cs, id), ...(gateRow(sc) ? [gateRow(sc)] : bad ? [bad] : purseRows(ctx, cs, cost))];
  patchDeal(sheet, { terms, note: t('market.mi_want_note'), label: t('market.mi_total_cost'), amount: gp(cost),
    back: lost ? { act: 'mk-forget', label: t('controls.cancel') } : null,
    go: { act: 'mw-post', label: lost ? t('controls.try_again') : t('market.mi_post_wanted'), off: v.off || !!bad || short || !hold, why: v.offWhy || (bad ? bad[0] : null) } });
  weigh(v, { id, name: itemName(id), qty, total: hold ? hold.held : 0, price: each, typical: s ? s.typical : null, quiet: !each });
}

/** Why a Wanted may not be posted yet, as a row, or null: the account's cap, the count, the server's own bounds. */
export function wantStop(sc, s, qty, each) {
  const mine = sc.mine;
  return mine && mine.maxWanted !== null && mine.wanted.length >= mine.maxWanted ? [t('market.mi_want_limit'), t('market.mi_of', { n: whole(mine.wanted.length), max: whole(mine.maxWanted) }), 'warn']
    : !qty ? [t('market.mi_enter_qty'), null, 'warn'] : !each ? [t('market.mi_enter_price'), null, 'warn']
    : s && s.floor !== null && each < s.floor ? [t('market.mi_min_price'), gp(s.floor), 'warn'] : s && s.ceiling !== null && each > s.ceiling ? [t('market.mi_max_price'), gp(s.ceiling), 'warn'] : null;
}
