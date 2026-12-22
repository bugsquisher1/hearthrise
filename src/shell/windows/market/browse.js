// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/browse.js — BROWSE: ONE ROW PER ITEM, AND ITS PAGE WITH BUY.
//
// The list is what is for sale now (market_browse, every page), or a search over the whole
// catalogue, listed or not ("No one is selling Coal. Last sold 2 days ago for 12 each.").
// The page beside it (on a phone, in its place) reads market_item: the asks by price, the
// 30-day line, the last ten sales, and Buy.
//
// BUY IS ONE PRESS OVER ONE PLAN: cheapest first across other accounts' listings
// (market-model.js planBuy), each line its own intent with the price the player saw as its
// ceiling. If a listing sells first the run stops and says so, and the page re-reads, so the
// next plan is on screen before any more gold moves. A lost answer keeps the plan and its
// keys: the next press resends them and the server replays what it already did.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, cls, attr, prop, style, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole, gold } from '../../../render/format.js';
import { glyphSvg } from '../../launcher.js';
import { itemIconHtml, itemName, itemNameFor } from '../../widgets/bits.js';
import { nameWithTraits, traitWords } from '../../piece-words.js';
import { withNeed } from '../../gear-gate.js';
import { goldOf, nameOf } from '../../../session/item-sections.js';
import { huntOf, settingsOf } from '../../../session/hunt-sections.js';
import { kindPickHtml, kindRowHtml, patchKinds } from '../kind-row.js';
import { kindWords, sourcesOf, flavourOf } from '../../item-lore.js';
import { uiIron } from '../../../render/ui-skin.js';
import { refusalText } from '../../intent-words.js';
import { notListableWords } from '../../market-words.js';
import { marketBuy, marketCancel } from '../../../session/market-intents.js';
import { marketKey, answerLost } from '../../../session/market-gesture.js';
import { MARKET_SORTS, BUY_CHIPS, planBuy, mostAffordable, browseRows, searchIds, rowWords, noneWords, ageWords, goldWords, priceSample } from '../../market-model.js';
import { showTip, hideTip } from '../item-tip.js';
import { viewOf, setView, readItem, rereadAll, searchSoon, holdGesture, dropGesture, cancelKey, cancelAsks, cancelWord } from './state.js';
import { raresHtml, raresFindHtml, patchRares, actRares, RARES_KIND } from './rares.js';
import { pieceTitle } from '../../market-news.js';
import { bidsWords } from '../../market-wanted.js';
import { wantFootHtml, wantOpenHtml, wantShown, patchWant, wantLead, pieceWantHtml, patchPieceWant, actWanted } from './wanted.js';
import { t } from '../../../render/player-text.js';
import { heroGroundOf } from '../../widgets/first-target.js';

const SEARCH_MAX = 50;
const LOST_WORDS = t('market.no_answer_safe_to_press_again');

/** The Browse pane's skeleton. */
export function browseHtml(ctx) {
  const g = ctx.glyphs;
  return '<section class="hw-pane hw-mk-browse" data-pane="browse">'
    + '<div class="hw-find"><span class="hw-search">' + glyphSvg(g, 'uiSearch') + '<input type="search" class="hh-num hw-q" data-hs-act="mk-search" placeholder="' + t('market.search_items') + '" aria-label="' + t('market.search_items') + '" autocomplete="off"></span>' + kindPickHtml('mk-cat', RARES)
    + '<label class="hw-sort"><span>' + t('controls.sort') + '</span><select class="hh-select" data-hs-act="mk-sort">' + MARKET_SORTS.map(([id, l]) => '<option value="' + id + '">' + esc(l) + '</option>').join('') + '</select></label>' + raresFindHtml() + '</div>'
    + kindRowHtml('mk-cat', RARES)
    + '<div class="hw-mk-invite"><h3 class="hw-hd-name hw-mk-invite-h"></h3><p class="hw-mk-invite-p"></p>'
    + '<button type="button" class="hw-primary is-on" data-hs-act="mk-to-sell">' + t('controls.list_item') + '</button>'
    + '</div>'
    + '<div class="hw-mk-cols"><ul class="hw-mk-list" role="listbox" aria-label="' + t('market.items') + '"></ul>'
    + '<section class="hw-mk-page" aria-label="' + t('market.the_picked_item') + '"><div class="hw-hd-page">'
    + '<div class="hw-mk-head"><span class="hw-ico hw-mk-ico"></span><div class="hw-mk-title"><h3 class="hw-hd-name hw-mk-name"></h3><p class="hw-hd-band hw-mk-kind"></p></div></div>'
    + '<p class="hw-mk-price"></p><p class="hw-mk-bids"></p>'
    /* AN ITEM NOBODY SELLS (market release 1): its headline and its next step, the Wanted form at the foot */
    + '<div class="hw-mk-lead"><p class="hw-mk-lead-h"></p><p class="hw-mk-lead-p"></p></div>'
    + '<h4 class="hw-hd-h hw-mk-forsale-h">' + t('market.for_sale') + '</h4><p class="hw-mk-asks-cols"><span>' + esc(t('market.price_each')) + '</span><span>' + esc(t('shop.offer_qty')) + '</span></p><ul class="hw-mk-asks"></ul><p class="hh-empty hw-mk-asks-none"></p>'
    + '<h4 class="hw-hd-h hw-mk-line-h">' + t('market.the_last_30_days') + '</h4><div class="hw-mk-line" role="img"></div><p class="hs-note hw-mk-line-note"></p>'
    + '<h4 class="hw-hd-h hw-mk-sales-h">' + t('market.last_sales') + '</h4><ul class="hw-mk-sales"></ul>'
    + '<p class="hw-mk-lore"></p>'
    /* Buy stands at the page's foot OUTSIDE its scroller, as the Hunts window's Enter does: never below the fold. */
    + '</div>' + buyHtml() + wantFootHtml() + '</section></div>' + raresHtml() + pieceWantHtml() + '</section>';
}

/* Browse's one kind beyond the bag's: the single pieces for sale (rares.js), under the bag's word for them */
const RARES = Object.freeze([[RARES_KIND, t('bag.piece_strip')]]);

function buyHtml() {
  return '<div class="hw-mk-foot hw-mk-buy">'
    + '<div class="hw-mk-chips" role="group" aria-label="' + t('market.how_many') + '">' + BUY_CHIPS.map(([v, l]) => '<button type="button" class="hh-seg" data-hs-act="mk-want" data-want="' + v + '" aria-pressed="false">' + esc(l) + '</button>').join('')
    + '<input type="number" min="1" step="1" class="hh-num hw-mk-count" data-hs-act="mk-count" aria-label="' + t('market.how_many') + '"></div>'
    + '<div class="hw-mk-do"><label class="hw-mk-goes"><span>' + t('market.goes_to') + '</span><select class="hh-select" data-hs-act="mk-deliver" aria-label="' + t('market.goes_to_2') + '"><option value="storage">' + t('market.storage') + '</option><option value="bag"></option></select></label>'
    + wantOpenHtml() + '<button type="button" class="hw-primary is-on" data-hs-act="mk-buy"></button>'
    + '<button type="button" class="hh-tool hw-mk-forget" data-hs-act="mk-forget" hidden>' + t('controls.cancel') + '</button></div>'
    + '<p class="hs-note hw-mk-after"></p><p class="hs-note hw-mk-warn"></p></div>';
}

function rowLi(ctx, id) {
  return element(ctx.doc, '<li class="hw-mk-row" role="option" data-hs-act="mk-pick" data-item="' + esc(id) + '" tabindex="-1"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, id) + '</span>'
    + '<span class="hw-line-name"><b>' + esc(itemName(id)) + '</b><small></small></span></li>');
}

/* The rows the list shows: the search's, or what is for sale now, in one category and one sort. */
function listOf(sc, view) {
  const ids = sc.query ? searchIds(sc.query, SEARCH_MAX) : sc.forSale || [];
  const known = ids.map((id) => sc.known.get(id)).filter(Boolean);
  return browseRows(known, { cat: sc.query ? 'all' : view.cat, sort: view.sort });
}

/* The count the player asked for, from a chip or the box. */
function wanted(sc, asks, purse) {
  if (sc.want === 'all') return planBuy(asks, Infinity).available;
  if (sc.want === 'afford') return mostAffordable(asks, purse);
  return sc.want;
}

/* "Brannoc's hunt stops buying food below 2,000 gold. This leaves 1,500." for a running hunt on this account. */
function floorWarning(ctx, left) {
  const all = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [];
  for (const c of all) {
    const h = huntOf(c);
    const s = h && !h.ended ? settingsOf(c) : null;
    if (s && Number.isSafeInteger(s.goldFloor) && s.goldFloor > left) {
      return t('market.stops_buying_food_below_left_after', { nameOf: nameOf(c) || t('market.hero'), goldFloor: goldWords(s.goldFloor), x: whole(Math.max(0, left)) });
    }
  }
  return '';
}

function patchAsks(root, ctx, sc, page, off) {
  const asks = page ? page.asks : [];
  /* the two columns' heads (Price Each, Quantity), under the new interface while the book has asks */
  prop(root.querySelector('.hw-mk-asks-cols'), 'hidden', !uiIron(ctx.doc) || !asks.length);
  rows(root.querySelector('.hw-mk-asks'), asks, {
    key: (a) => String(a.each),
    build: () => element(ctx.doc, '<li class="hw-mk-ask"><b class="hw-mk-ask-p"></b><span class="hw-mk-ask-n"></span><span class="hw-mk-ask-own"></span></li>'),
    patch: (li, a) => {
      /* under the new interface the column head says "Price Each", so the value is the price alone */
      text(li.querySelector('.hw-mk-ask-p'), uiIron(ctx.doc) ? gold(a.each) : t('market.each', { each: whole(a.each) }));
      text(li.querySelector('.hw-mk-ask-n'), whole(a.qty));
      const mine = a.listings.filter((l) => l.mine);
      const own = li.querySelector('.hw-mk-ask-own');
      const key = mine.map((l) => l.id).join(',');
      if (own.getAttribute('data-keys') !== key) {
        attr(own, 'data-keys', key);
        own.innerHTML = mine.map((l) => '<span class="hw-mk-yours">' + t('market.yours', { qty: whole(l.qty) }) + '</span> <button type="button" class="hh-tool" data-hs-act="mk-cancel" data-listing="' + esc(l.id) + '">' + t('controls.cancel') + '</button>').join(' ');
      }
      for (const b of own.querySelectorAll('button')) { prop(b, 'disabled', off); text(b, cancelWord(sc, b.getAttribute('data-listing'))); }
    },
  });
}

/**
 * BUY ASKS FIRST (audit 2026-11-29b B-10: a 7,500 gp buy went through on one press; the stamina block asks). The first press holds the
 * plan it showed (item, count, total from the server's asks) in sc.buyAsk; a second press on the SAME plan buys. A plan that moved (a
 * re-read changed the asks, another count) is a new question. A held gesture's retry was already confirmed. Pure over the scratch.
 */
export function buyStep(sc, item, plan) {
  if (sc.gesture && sc.gesture.kind === 'buy' && sc.gesture.item === item) return 'go';
  const a = sc.buyAsk;
  return a && a.item === item && a.qty === plan.qty && a.total === plan.total && plan.qty > 0 ? 'go' : 'ask';
}

function patchBuy(root, v, page) {
  const { cs, sc, ctx } = v;
  const purse = goldOf(cs);
  const asks = page.asks;
  const view = viewOf(cs);
  const g = sc.gesture && sc.gesture.kind === 'buy' && sc.gesture.item === page.id ? sc.gesture : null;
  const buy = root.querySelector('.hw-mk-buy');
  const n = g ? g.lines.reduce((s, l) => s + l.qty, 0) : wanted(sc, asks, purse);
  const plan = g ? { lines: g.lines, qty: n, total: g.lines.reduce((s, l) => s + l.qty * l.each, 0), available: n } : planBuy(asks, n);
  cls(buy, 'is-on', plan.available > 0 || !!g);
  for (const b of buy.querySelectorAll('[data-hs-act="mk-want"]')) {
    const w = b.getAttribute('data-want');
    attr(b, 'aria-pressed', String(String(sc.want) === w));
    prop(b, 'disabled', v.off || !!g);
  }
  const box = buy.querySelector('.hw-mk-count');
  if (ctx.doc.activeElement !== box) prop(box, 'value', String(plan.qty || ''));
  prop(box, 'disabled', v.off || !!g);
  const sel = buy.querySelector('[data-hs-act="mk-deliver"]');
  const heroBag = t('market.s_bag');
  const opt = sel.querySelector('option[value="bag"]');
  text(opt, heroBag);
  /* whose Inventory: the hero on screen's, by name (four heroes, one Market) */
  attr(sel, 'title', t('market.s_bag_of', { nameOf: nameOf(cs) || t('market.hero') }));
  prop(sel, 'value', g ? g.deliver : view.deliver);
  prop(sel, 'disabled', v.off || !!g);
  const left = purse === null ? null : purse - plan.total;
  const short = left !== null && left < 0;
  if (sc.buyAsk && (g || buyStep(sc, page.id, plan) !== 'go')) sc.buyAsk = null;
  const asking = !g && !!sc.buyAsk;
  const press = buy.querySelector('[data-hs-act="mk-buy"]');
  text(press, g ? t('controls.try_again') : asking ? t('shop.market_buy_confirm', { count: whole(plan.qty), price: goldWords(plan.total) }) : plan.qty ? t('market.buy_for', { qty: whole(plan.qty), total: goldWords(plan.total) }) : t('controls.buy'));
  prop(press, 'disabled', v.off || !plan.qty || (short && !g));
  attr(press, 'data-off-why', v.offWhy || (short ? t('market.need_more', { left: goldWords(-left) }) : null));
  prop(buy.querySelector('.hw-mk-forget'), 'hidden', !g && !asking);
  text(buy.querySelector('.hw-mk-after'), asking ? t(left === null ? 'shop.market_buy_ask' : 'shop.market_buy_ask_left', { count: whole(plan.qty), name: itemNameFor(page.id, plan.qty), price: goldWords(plan.total), left: left === null ? '' : goldWords(left) })
    : left === null || !plan.qty ? '' : short ? t('market.need_gold_have_2', { total: whole(plan.total), purse: whole(purse) })
    : t('market.left_after', { left: goldWords(left), whole: plan.qty < n ? t('market.only_for_sale', { qty: whole(plan.qty) }) : '' }));
  text(buy.querySelector('.hw-mk-warn'), left === null || short || !plan.qty ? '' : floorWarning(ctx, left));
}

function patchLine(root, ctx, page) {
  const days = page.history.filter((d) => d && Number.isFinite(Number(d.avg_each)));
  const top = days.reduce((m, d) => Math.max(m, Number(d.high) || Number(d.avg_each)), 1);
  const on = days.length > 0;
  for (const s of ['.hw-mk-line-h', '.hw-mk-line', '.hw-mk-line-note']) prop(root.querySelector(s), 'hidden', !on);
  const line = root.querySelector('.hw-mk-line');
  attr(line, 'aria-label', on ? t('market.the_average_price_each_day_it_sold') : null);
  rows(line, days, {
    key: (d) => String(d.day),
    build: () => element(ctx.doc, '<i class="hw-mk-bar"></i>'),
    patch: (el, d) => {
      style(el, 'height', Math.max(8, Math.round(Number(d.avg_each) / top * 100)) + '%');
      attr(el, 'title', t('market.each_sold', { day: String(d.day), avgeach: whole(Number(d.avg_each)), qty: whole(Number(d.qty)) }));
    },
  });
  const sold = days.reduce((s, d) => s + (Number(d.qty) || 0), 0);
  text(root.querySelector('.hw-mk-line-note'), on ? t('market.sold_on_days_from_to_each', { count: days.length, sold: whole(sold), days: whole(days.length), math: whole(Math.min(...days.map((d) => Number(d.low) || 0))), top: whole(top) }) : '');
  const recent = page.recent.filter((r) => r && Number.isFinite(Number(r.each)));
  prop(root.querySelector('.hw-mk-sales-h'), 'hidden', !recent.length);
  const now = Date.now();
  rows(root.querySelector('.hw-mk-sales'), recent, {
    key: (r) => String(r.at) + ':' + r.qty,
    build: () => element(ctx.doc, '<li class="hw-mk-sale"></li>'),
    patch: (li, r) => text(li, t('market.at_each', { qty: whole(Number(r.qty)), each: whole(Number(r.each)), at: ageWords(Date.parse(r.at), now) })),
  });
}

function patchPage(root, v) {
  const { sc, ctx } = v;
  const pageEl = root.querySelector('.hw-mk-page');
  const id = sc.pick;
  prop(pageEl, 'hidden', !id);
  if (!id) return;
  const ico = root.querySelector('.hw-mk-ico');
  if (ico.getAttribute('data-item') !== id) { attr(ico, 'data-item', id); ico.innerHTML = itemIconHtml(ctx.glyphs, id); }
  /* its name, and a named piece's Trait (a Tower weapon: piece-words.js nameWithTraits); its row's hover card says what the Trait does */
  text(root.querySelector('.hw-mk-name'), nameWithTraits(id));
  text(root.querySelector('.hw-mk-kind'), withNeed(v.cs, id, kindWords(id)));
  /* each its own sentence: the flavor line had no stop of its own and ran into "Dropped by" (critic 2026-12-21 P1-8) */
  text(root.querySelector('.hw-mk-lore'), [flavourOf(id), sourcesOf(id)[0]].filter(Boolean).map((x) => (/[.!?]$/.test(x) ? x : x + '.')).join(' '));
  const page = sc.page && sc.page.id === id ? sc.page : null;
  const s = page ? page.item : sc.known.get(id) || null;
  const sample = page ? priceSample(page) : null;
  const now = Date.now();
  text(root.querySelector('.hw-mk-price'), !s ? t('market.reading_the_market') : !s.listable ? notListableWords(s.why)
    : [s.typical !== null ? t('market.usually_each', { typical: whole(s.typical) }) : '', s.lastEach !== null ? t('market.last_sold_for_2', { lastEach: whole(s.lastEach), lastAt: ageWords(s.lastAt, now) }) : '', sample && sample.sales7d ? sample.line : ''].filter(Boolean).join('. '));
  patchAsks(root, ctx, sc, page, v.off);
  /* WANTED: the other players' orders for it, and an item nobody else sells leads with that and its next step (a Wanted) */
  const available = page ? planBuy(page.asks, Infinity).available : null;
  text(root.querySelector('.hw-mk-bids'), page ? bidsWords(page.bids) : '');
  const lead = wantLead(page, s, available);
  cls(root.querySelector('.hw-mk-lead'), 'is-on', !!lead);
  text(root.querySelector('.hw-mk-lead-h'), lead ? lead.head : '');
  text(root.querySelector('.hw-mk-lead-p'), lead ? lead.body : '');
  const empty = page && !page.asks.length;
  prop(root.querySelector('.hw-mk-forsale-h'), 'hidden', !!lead && !!empty);
  const none = root.querySelector('.hw-mk-asks-none');
  text(none, !page || lead ? '' : empty ? (s ? noneWords(s, now) : t('market.no_sellers_2')) : '');
  cls(none, 'is-on', !!empty && !lead);
  const wantOn = wantShown(sc, page, available);
  if (page) { patchBuy(root, v, page); patchLine(root, ctx, page); } else cls(root.querySelector('.hw-mk-buy'), 'is-on', false);
  if (wantOn) cls(root.querySelector('.hw-mk-buy'), 'is-on', false);
  prop(root.querySelector('.hw-mk-wopen'), 'hidden', !s || !s.listable || !!(sc.gesture && sc.gesture.kind === 'buy'));
  prop(root.querySelector('.hw-mk-wopen'), 'disabled', v.off);
  patchWant(root, v, page, s, wantOn);
}

/**
 * THE EMPTY STATE (UI audit 2026-11-18: a closed Weighhouse showed an empty list under one long sentence): what Browse says when it
 * has no list to show, or null. Open and nothing for sale: what goes here and how to list. Closed (the server's switch): the listings
 * are safe. The Weighhouse's Works never opens trade (the designer, 2026-11-30, CONFLICTS.md F2): trade opens on day one. Said only
 * once the server has answered (forSale read, or the closed flag), never over a search. Pure over the window's scratch.
 */
export function emptyOf(sc) {
  if (sc.query) return null;
  if (sc.closed) return { kind: 'closed', head: t('shop.market_closed_head'), body: t('shop.market_closed_body') };
  return sc.forSale !== null && !sc.forSale.length ? { kind: 'open', head: t('shop.market_empty_head'), body: t('shop.market_empty_body') } : null;
}

/** Paint the Browse pane. */
export function patchBrowse(v) {
  const { cs, sc, root, ctx } = v;
  const pane = root.querySelector('.hw-mk-browse');
  const view = viewOf(cs);
  const input = pane.querySelector('.hw-q');
  if (ctx.doc.activeElement !== input) prop(input, 'value', sc.query);
  prop(pane.querySelector('[data-hs-act="mk-sort"]'), 'value', view.sort);
  patchKinds(pane, sc.query ? null : view.cat);
  const list = listOf(sc, view);
  /* the Rares kind is its own view (rares.js): one row a piece, cheapest first, no item page and no sort */
  const rares = !sc.query && view.cat === RARES_KIND;
  prop(pane.querySelector('.hw-sort'), 'hidden', rares);
  /* THE EMPTY MARKET READS AS AN INVITATION: said only once the server has answered that nothing is for sale. Pieces are not
     items, so no stack for sale leaves the Rares view as it is. */
  const e0 = emptyOf(sc);
  const e = rares && e0 && e0.kind === 'open' ? null : e0;
  const invite = pane.querySelector('.hw-mk-invite');
  cls(invite, 'is-on', !!e);
  if (e) {
    text(invite.querySelector('.hw-mk-invite-h'), e.head);
    text(invite.querySelector('.hw-mk-invite-p'), e.body);
    prop(invite.querySelector('[data-hs-act="mk-to-sell"]'), 'hidden', e.kind !== 'open');
  }
  /* a closed Weighhouse has nothing to search or sort: its page takes their room (a phone's sheet showed the search over a cut page) */
  for (const s of ['.hw-find', '.hw-cats']) prop(pane.querySelector(s), 'hidden', !!e && e.kind !== 'open');
  const bare = !!e;
  const cols = pane.querySelector('.hw-mk-cols');
  prop(cols, 'hidden', bare || rares);
  patchRares(v, pane, rares && !bare);
  /* the piece Wanted's form takes the Rares list's place while it is open */
  cls(pane, 'is-pwanting', patchPieceWant(v, pane, rares && !bare));
  if (!sc.pick && list.length && !ctx.isPhone()) { sc.pick = list[0].id; readItem(ctx, cs, sc, sc.pick); }
  const now = Date.now();
  rows(pane.querySelector('.hw-mk-list'), list, {
    key: (s) => s.id,
    build: (s) => rowLi(ctx, s.id),
    patch: (li, s) => {
      const on = sc.pick === s.id;
      cls(li, 'is-picked', on);
      attr(li, 'aria-selected', String(on));
      /* a named piece's Trait and rank lead the line under its name, which a narrow row cuts short (a Tower weapon: piece-words.js
         traitWords), as the bag's picked line says them; its page names it whole */
      const lead = traitWords(s.id);
      text(li.querySelector('small'), (lead ? lead + ' · ' : '') + withNeed(cs, s.id, rowWords(s, now)));
    },
  });
  cls(pane, 'is-paged', sc.paged && !!sc.pick && !rares);
  patchPage(pane, v);
}

/* ONE PRESS: the plan's lines in order, stopping at the first that does not land. */
async function runBuy(o, plan, deliver) {
  const { ctx, cs, sc, repaint } = o;
  const item = sc.pick;
  const g = sc.gesture && sc.gesture.kind === 'buy' && sc.gesture.item === item ? sc.gesture
    : holdGesture(sc, { kind: 'buy', item, deliver, lines: plan.lines.map((l) => Object.assign({ key: marketKey() }, l)), bought: 0, spent: 0 });
  sc.buyAsk = null;
  sc.pending = true;
  sc.msg = t('market.buying');
  repaint();
  let stop = null, said = '';
  while (g.lines.length) {
    const l = g.lines[0];
    let r;
    try { r = await marketBuy(ctx.account, cs, { listing: l.listing, qty: l.qty, maxEach: l.each, deliver: g.deliver, key: l.key }); } catch (e) { r = { ok: false, error: 'network' }; }
    if (!r.ok) { stop = r; said = refusalText(r, cs); break; }
    g.bought += l.qty;
    g.spent += l.qty * l.each;
    g.lines.shift();
  }
  sc.pending = false;
  if (stop && answerLost(stop)) { sc.msg = LOST_WORDS; repaint(); return; }
  dropGesture(sc);
  const done = g.bought ? t('market.bought_for_2', { bought: whole(g.bought), item: itemNameFor(item, g.bought), spent: goldWords(g.spent) }) : '';
  const raced = stop && ['gone', 'not_enough', 'expired'].includes(stop.error);
  sc.msg = !stop ? done + (g.deliver === 'storage' ? t('market.sent_to_storage') : t('market.sent_to_bag'))
    : raced && g.bought ? t('market.the_rest_sold_first', { done })
    : (done ? done + '. ' : '') + said;
  if (!stop) sc.want = 1;
  repaint();
  await rereadAll(ctx, cs, sc);
}

/** Browse's presses. True when one was handled. */
export function actBrowse(o, action, ev, el) {
  const { ctx, cs, sc, repaint } = o;
  if (actRares(o, action, ev, el) || actWanted(o, action, ev, el)) return true;
  if (action === 'mk-pick') {
    const id = el.getAttribute('data-item');
    if (ev.type === 'mouseover') { showTip(ctx.doc, el, id, { ground: heroGroundOf(cs) }); return false; }
    if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
    if (ev.type !== 'click') return false;
    hideTip(ctx.doc);
    if (sc.pick !== id) { sc.want = 1; sc.wform.open = null; sc.buyAsk = null; if (sc.gesture && sc.gesture.kind === 'buy') dropGesture(sc); }
    sc.pick = id;
    sc.paged = true;
    sc.msg = '';
    repaint();
    readItem(ctx, cs, sc, id);
    return true;
  }
  if (action === 'mk-search' && ev.type === 'input') {
    sc.query = el.value.slice(0, 40);
    searchSoon(ctx, cs, sc, searchIds(sc.query, SEARCH_MAX));
    repaint();
    return false;
  }
  if (action === 'mk-sort' && ev.type === 'change') { setView(cs, 'sort', el.value); repaint(); return false; }
  if (action === 'mk-cat-pick' && ev.type === 'change') { sc.query = ''; setView(cs, 'cat', el.value); repaint(); return false; }
  if (action === 'mk-deliver' && ev.type === 'change') { setView(cs, 'deliver', el.value); repaint(); return false; }
  if (action === 'mk-count' && ev.type === 'input') {
    const n = Math.floor(Number(el.value));
    sc.want = Number.isSafeInteger(n) && n > 0 ? n : 0;
    repaint();
    return false;
  }
  if (ev.type !== 'click') return false;
  /* A category leaves the search: a search covers every kind, a category shows what is for sale. */
  if (action === 'mk-cat') { sc.query = ''; setView(cs, 'cat', el.getAttribute('data-cat')); repaint(); return true; }
  if (action === 'mk-back') { sc.paged = false; repaint(); return true; }
  if (action === 'mk-to-sell') { sc.tab = 'sell'; sc.msg = ''; repaint(); return true; }
  if (action === 'mk-want') {
    const w = el.getAttribute('data-want');
    sc.want = w === 'all' || w === 'afford' ? w : Number(w);
    repaint();
    return true;
  }
  if (action === 'mk-forget') { sc.buyAsk = null; dropGesture(sc); sc.msg = ''; repaint(); rereadAll(ctx, cs, sc); return true; }
  if (action === 'mk-cancel') {
    const listing = el.getAttribute('data-listing');
    if (sc.pending) return true;
    const book = sc.mine || { listings: [], pieces: [] }, single = book.pieces.find((x) => x.id === listing) || (sc.rares.rows || []).find((x) => x.id === listing);
    const row = book.listings.find((x) => x.id === listing) || single;
    if (cancelAsks(sc, listing, single ? 'rares' : 'storage', row ? row.fee : null)) repaint();
    else cancelListing(o, listing);
    return true;
  }
  if (action === 'mk-buy') {
    const page = sc.page && sc.page.id === sc.pick ? sc.page : null;
    if (!page || sc.pending || el.disabled) return true;
    const plan = planBuy(page.asks, wanted(sc, page.asks, goldOf(cs)));
    if (!plan.qty && !sc.gesture) return true;
    if (buyStep(sc, page.id, plan) === 'ask') { sc.buyAsk = { item: page.id, qty: plan.qty, total: plan.total }; sc.msg = ''; repaint(); return true; }
    runBuy(o, plan, viewOf(cs).deliver);
    return true;
  }
  return false;
}

/** Take one listing back: its own key until a definite answer. Shared with My listings. */
export async function cancelListing(o, listing) {
  const { ctx, cs, sc, repaint } = o;
  /* a single piece goes back to the account's Rares, named as its listing named it (1271-market-pieces.sql: cancelled.to 'pieces') */
  const piece = ((sc.mine && sc.mine.pieces.find((x) => x.id === listing)) || (sc.rares.rows || []).find((x) => x.id === listing) || {}).piece || null;
  sc.pending = true;
  sc.msg = t('market.taking_it_back');
  repaint();
  let r;
  try { r = await marketCancel(ctx.account, cs, listing, cancelKey(sc, listing)); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  if (answerLost(r)) { sc.msg = t('market.no_answer_safe_to_press_cancel_again'); repaint(); return; }
  sc.cancels.delete(listing);
  const c = r.ok && r.receipt ? r.receipt : null;
  sc.msg = !r.ok ? refusalText(r, cs) : c && c.to === 'pieces' ? (piece ? t('shop.piece_cancelled', { name: pieceTitle(piece) }) : t('shop.piece_cancelled_plain'))
    : c && c.item_id ? t('market.canceled_back_in_storage', { qty: whole(c.qty), item: itemNameFor(c.item_id, c.qty) }) : t('market.canceled_back_in_storage_2');
  repaint();
  await rereadAll(ctx, cs, sc);
}
