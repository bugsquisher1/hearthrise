// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/iron.js — THE WEIGHHOUSE, DRAWN AS THE OWNER APPROVED IT (?ui=iron; prototype art/ui-concepts/2026-12-21/market).
//
// The ledger on the left (its fore-edge cut into index tabs), Aldous Pell's counter on the right: the working scales, then the picked thing's
// sheet over one deal panel. My Listings and History open the ledger across both pages. index.js fetches this file and iron-market.css the
// first time the window opens with the switch on (src/shell/body-loader.js); with it off nothing here loads.
//
//   buildIron(root, ctx) · patchIron(v)   index.js renderMarket.patch, after the reads
//   actIron(o, action, ev, el)            the presses only this drawing has (mi-*); every other press is the tab's own, as today
//
// THE DRAWING HOLDS NOTHING. The scratch is state.js's, the numbers the server's, the presses browse.js's, sell.js's, offers.js's, wanted.js's
// and ledger.js's: one press, one key, one plan, whichever drawing it was made on. A tab's page is built when it is turned to and patched after.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { text, attr, prop, cls, markup, style } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { goldOf, bankOf } from '../../../session/item-sections.js';
import { MARKET_TABS } from '../../market-model.js';
import { WANT_RARITIES, WANTED_KIND } from '../../market-wanted.js';
import { askUp } from '../../armed-ask.js';
import { traitAttr } from '../../trait-tip.js';
import { showTip, hideTip } from '../item-tip.js';
import { heroGroundOf } from '../../widgets/first-target.js';
import { slotTraits } from '../../../render/source-names.js';
import { viewOf, setView, offersView, readRares, rereadAll, dropGesture, hearMine } from './state.js';
import { RARES_KIND } from './rares.js';
import { drawBook, drawClosed } from './iron-art.js';
import { makeScales } from './iron-scales.js';
import { gp, weigh } from './iron-parts.js';
import { browseIndex, goodsLeaf, sortDrop, patchGoods, buyHtml, wantHtml, goodsMode, patchGoodsSheet } from './iron-browse.js';
import { raresLeaf, raresDrops, patchRareList, rareHtml, rareMode, patchRareSheet, pieceWantHtml, patchPieceWant, wantSlotDrop } from './iron-rares.js';
import { wantedLeaf, patchWantedList, wantedMode, wantedGoodsHtml, patchWantedGoods, wantedRareHtml, patchWantedRare, actWantedList } from './iron-wanted.js';
import { sellSource, sellIndex, stacksLeaf, ownRaresLeaf, patchStacks, patchOwnRares, sellNote, sellHtml, sellMode, patchSellSheet, sellRareHtml, patchSellRare } from './iron-sell.js';
import { offersLeaf, offersMode, patchOffersList, offerHtml, patchOfferSheet, newOfferHtml, patchNewOffer } from './iron-offers.js';
import { mineHtml, patchMine, historyHtml, patchHistory } from './iron-books.js';
import { whileOpen } from '../../while-open.js';

const TAB_WORD = Object.freeze({ offers: 'market.mi_offers' });
const VIEWS = new WeakMap();   // a window's root -> what is drawn in it: { scales, leaf, sheet, tools, book }

/* each sheet: its skeleton, and what paints it */
const SHEETS = Object.freeze({
  buy: [buyHtml, (v) => patchGoodsSheet(v, 'buy')], want: [wantHtml, (v) => patchGoodsSheet(v, 'want')], rare: [rareHtml, patchRareSheet], pwant: [pieceWantHtml, patchPieceWant],
  sell: [sellHtml, patchSellSheet], psell: [sellRareHtml, patchSellRare], offin: [offerHtml, patchOfferSheet], offout: [offerHtml, patchOfferSheet], offnew: [newOfferHtml, patchNewOffer],
  wgoods: [wantedGoodsHtml, patchWantedGoods], wrare: [wantedRareHtml, patchWantedRare],
});

export function buildIron(root, ctx) {
  root.innerHTML = '<div class="mk-in"><div class="mk-top">' + IK.tabs(MARKET_TABS.map(([id, l]) => '<button type="button" role="tab" class="ik-tab" data-hs-act="tab" data-tab="' + id + '">' + esc(TAB_WORD[id] ? t(TAB_WORD[id]) : l) + '<span class="ik-n" hidden></span></button>').join('')) + '<div class="mk-tools"></div></div>'
    + '<div class="mk-book"><canvas aria-hidden="true"></canvas><div class="mk-idx" role="group" aria-label="' + esc(t('controls.show')) + '"></div><div class="mk-leaves"></div></div>'
    + '<div class="mk-ctr"><div class="mk-scene"></div><div class="mk-sheet"></div></div>'
    + '<div class="mk-foot"><span class="mk-purse"><img src="' + esc(new URL('assets/icons/gold.svg', ctx.doc.baseURI).href) + '" alt="" width="16" height="16"><b class="ik-gold"></b></span>' + IK.vdiv() + '<span class="mk-count">' + esc(t('market.mi_listings')) + ' <b></b></span><span class="mk-msg" role="status" aria-live="polite"></span>' + IK.btn(t('market.mi_post_wanted'), { act: 'mw-popen' }) + '</div>'
    + '<div class="mk-pop ik-panel" role="listbox" hidden></div></div>';
  VIEWS.set(root, { scales: makeScales(root.querySelector('.mk-scene'), t('market.mi_plate')), leaf: '', sheet: '', tools: '', book: '' });
  /* Escape shuts the open list, and only that: the window stays (town review, Market 2). Heard before the page's own Escape, wherever the
     focus is: the press that opened the list may have been redrawn since. */
  whileOpen(root, ctx.doc.defaultView, 'keydown', (e) => {
    if (e.key === 'Escape' && !root.querySelector('.mk-pop').hidden && root.getClientRects().length) { e.preventDefault(); e.stopPropagation(); VIEWS.get(root).shut(); }
  });
  /* a press anywhere else shuts the open list */
  root.addEventListener('click', (e) => {
    const s = root.querySelector('.mk-pop');
    if (s.hidden || /** @type {Element} */ (e.target).closest('.mk-pop, [data-hs-act="mi-drop"]')) return;
    VIEWS.get(root).shut();
  });
}

/* ── THE LEFT PAGE ── */
const SHELF = Object.freeze({ [RARES_KIND]: 'rares', [WANTED_KIND]: 'wanted' }), BROWSE = Object.freeze(['goods', 'rares', 'wanted']);   // Browse's pages; the two that are no kind of goods
/* closed: no price is read, so Browse and Sell have no pages: the ledger is shut */
function leafOf(v) {
  const { sc } = v;
  if (sc.closed && (sc.tab === 'browse' || sc.tab === 'sell')) return 'closed';
  if (sc.tab === 'browse') return (!sc.query && SHELF[viewOf(v.cs).cat]) || 'goods';
  if (sc.tab === 'sell') return sellSource(v) === 'pieces' ? 'own' : 'stacks';
  return sc.tab;
}
const LEAVES = Object.freeze({ goods: [goodsLeaf, patchGoods], rares: [raresLeaf, patchRareList], wanted: [wantedLeaf, patchWantedList], stacks: [stacksLeaf, patchStacks], own: [ownRaresLeaf, patchOwnRares], offers: [offersLeaf, patchOffersList], mine: [mineHtml, patchMine], history: [historyHtml, patchHistory],
  closed: [() => '<div class="mk-shut"><b>' + esc(t('market.mi_closed')) + '</b><p>' + esc(t('market.mi_closed_note')) + '</p><span><button type="button" class="hh-tool" data-hs-act="tab" data-tab="mine">' + esc(t('market.my_listings')) + '</button> ' + IK.btn(t('controls.refresh'), { act: 'refresh' }) + '</span></div>', () => {}] });
const WIDE = Object.freeze(['mine', 'history']);
/* THE DEAL KEEPS THE ROOM: under LOW_PX (a 1366x641 screen, and in a hunt any under 1911x936) the scales and a sheet do not both fit, and Send
   Offer hung off the screen's foot. The scales go: every number they weigh stands in the sheet (iron-market.css .is-low, .is-short, .is-least). */
const LOW_PX = 560, SHORT_PX = 640, LEAST_PX = 400;

function patchIndex(v, leaf) {
  const { root, cs, sc } = v, host = root.querySelector('.mk-idx'), list = BROWSE.includes(leaf) ? browseIndex() : leaf === 'stacks' || leaf === 'own' ? sellIndex(cs) : [];
  const on = BROWSE.includes(leaf) ? (sc.query ? null : viewOf(cs).cat) : sc.sell.source;
  prop(host, 'hidden', !list.length);
  markup(host, list.map((x) => '<button type="button" class="mk-tabx' + (x.gap ? ' is-gap' : '') + '" data-hs-act="' + x.act + '" ' + x.attr + '="' + x.id + '">' + esc(x.l) + '</button>').join(''));
  for (const b of host.children) attr(b, 'aria-pressed', String((b.getAttribute('data-cat') || b.getAttribute('data-from')) === on));
}

const TOOLS = Object.freeze({
  goods: () => IK.search({ placeholder: t('market.mi_search'), label: t('market.search_items'), attrs: { 'data-hs-act': 'mk-search' } }) + '<span class="mk-drops"></span>',
  rares: () => '<span class="mk-drops"></span><i class="mk-sp"></i>',
  wanted: () => '<i class="mk-sp"></i>', stacks: () => '<i class="mk-sp"></i>', own: () => '<span class="mk-note"></span><i class="mk-sp"></i>',
  offers: () => '<i class="mk-sp"></i>' + IK.btn(t('market.mi_new_offer'), { act: 'mi-new' }),
});
function patchTools(v, leaf, view) {
  const { root, cs, sc, ctx } = v, host = root.querySelector('.mk-tools');
  if (view.tools !== leaf) { view.tools = leaf; host.innerHTML = TOOLS[leaf] ? TOOLS[leaf]() + IK.btn(t('controls.refresh'), { act: 'refresh' }) : ''; }
  prop(host, 'hidden', !TOOLS[leaf]);
  const drops = leaf === 'goods' ? [sortDrop(cs)] : leaf === 'rares' ? raresDrops(sc) : [], at = host.querySelector('.mk-drops');
  if (at) markup(at, drops.map((d) => '<button type="button" class="hh-tool mk-drop" data-hs-act="mi-drop" data-drop="' + d.id + '" aria-haspopup="listbox">' + esc(d.short || d.label) + '</button>').join(''));
  if (at) for (const b of at.children) attr(b, 'aria-expanded', String(b.getAttribute('data-drop') === sc.iron.drop));
  const q = host.querySelector('[data-hs-act="mk-search"]');
  if (q && ctx.doc.activeElement !== q) prop(q, 'value', sc.query);
  const note = host.querySelector('.mk-note');
  if (note) text(note, sellNote(v));
  const nw = host.querySelector('[data-hs-act="mi-new"]'), pw = root.querySelector('.mk-foot > [data-hs-act="mw-popen"]'), re = host.querySelector('[data-hs-act="refresh"]');
  if (nw) attr(nw, 'aria-pressed', String(sc.iron.offer === 'new'));
  /* a Rare Wanted has no row to stand on, so its press is under the Rares and under Wanted: the lists above need the whole row */
  prop(pw, 'hidden', leaf !== 'rares' && leaf !== 'wanted'); attr(pw, 'aria-pressed', String(!!sc.wform.piece)); prop(pw, 'disabled', v.off);
  if (re) prop(re, 'disabled', sc.pending);
}
function patchPop(v, leaf) {
  const { root, cs, sc } = v, drops = leaf === 'goods' ? [sortDrop(cs)] : (leaf === 'rares' ? raresDrops(sc) : []).concat((leaf === 'rares' || leaf === 'wanted') && sc.wform.piece ? wantSlotDrop(sc) : []), pop = root.querySelector('.mk-pop'), d = drops.find((x) => x.id === sc.iron.drop);
  prop(pop, 'hidden', !d);
  if (!d) return;
  markup(pop, d.opts.map(([id, l]) => '<button type="button" class="mk-opt" role="option" data-hs-act="mi-pick" data-drop="' + d.id + '" data-v="' + esc(id) + '" aria-selected="' + (id === d.on) + '"' + (d.id === 'trait' && id ? traitAttr([{ id, rank: sc.rares.rank }]) : '') + '>' + esc(l) + '</button>').join(''));
  const at = root.querySelector('[aria-haspopup][data-drop="' + d.id + '"]');
  if (!at) return;
  const b = at.getBoundingClientRect(), box = pop.offsetParent ? pop.offsetParent.getBoundingClientRect() : b;
  style(pop, 'left', Math.round(b.left - box.left) + 'px'); style(pop, 'top', Math.round(b.bottom - box.top + 4) + 'px');
}

/* what the counter says with nothing on it: a stack was just listed, or nothing here can be */
function idleOf(root, leaf, sc) {
  const list = leaf === 'stacks' || leaf === 'own' ? root.querySelector('[data-l="' + leaf + '"]') : null;
  if (!list || !list.childElementCount || sc.pending) return '';
  return !list.querySelector('[data-hs-act]') ? 'market.mi_no_goods_pick' : sc.sell.rest ? 'market.mi_pick_item' : '';
}

/** Paint the window. */
export function patchIron(v0) {
  const v = Object.assign({}, v0), { root, sc, ctx, cs } = v, view = VIEWS.get(root);
  hearMine(cs, sc);
  view.shut = () => { if (sc.iron.drop) { sc.iron.drop = null; ctx.refresh('market'); } };
  v.sheet = root.querySelector('.mk-sheet');
  v.scales = view.scales;
  const leaf = leafOf(v), wide = WIDE.includes(leaf), offers = offersView(ctx.account), mine = sc.mine, purse = goldOf(cs), up = mine ? mine.listings.length + mine.pieces.length : 0;
  attr(root, 'data-leaf', leaf);
  cls(root, 'is-wide', wide);
  cls(root, 'is-pending', sc.pending);
  cls(root, 'is-short', root.clientHeight < SHORT_PX); cls(root, 'is-low', root.clientHeight < LOW_PX); cls(root, 'is-least', root.clientHeight < LEAST_PX);
  for (const b of root.querySelectorAll('.ik-tab')) {
    const id = b.getAttribute('data-tab'), n = id === 'offers' ? (offers ? offers.forYouTotal : 0) : id === 'mine' ? up : 0, tag = b.querySelector('.ik-n');
    attr(b, 'aria-selected', String(id === sc.tab)); text(tag, n ? whole(n) : ''); prop(tag, 'hidden', !n);
  }
  if (view.leaf !== leaf) { view.leaf = leaf; sc.sell.rest = false; root.querySelector('.mk-leaves').innerHTML = LEAVES[leaf][0](); view.sheet = ''; v.sheet.innerHTML = ''; }
  patchIndex(v, leaf);
  patchTools(v, leaf, view);
  LEAVES[leaf][1](v);
  /* the book is drawn at the size it stands: again only when that moves */
  /* two leaves beside each other are a double page; one over the other, in a narrow window, stand on a single one */
  const book = root.querySelector('.mk-book'), double = wide && getComputedStyle(root.querySelector('.mk-leaves')).flexDirection === 'row', size = [book.clientWidth, book.clientHeight, leaf === 'closed', double].join();
  if (view.book !== size && book.clientWidth) { view.book = size; if (leaf === 'closed') drawClosed(book.querySelector('canvas')); else drawBook(book.querySelector('canvas'), double); }
  if (!wide) {
    v.scales.lay(root.clientHeight < 760);
    const mode = leaf === 'goods' ? goodsMode(v) : leaf === 'rares' ? rareMode(sc) : leaf === 'wanted' ? wantedMode(v) : leaf === 'stacks' || leaf === 'own' ? sellMode(v) : leaf === 'offers' ? offersMode(v) : '';
    const key = mode || idleOf(root, leaf, sc);
    if (view.sheet !== key) { view.sheet = key; v.sheet.innerHTML = mode ? SHEETS[mode][0]() : key && '<p class="mk-idle">' + esc(t(key)) + '</p>'; }
    attr(v.sheet, 'data-mode', mode || null);
    if (mode) SHEETS[mode][1](v); else weigh(v, null);
  }
  patchPop(v, leaf);
  text(root.querySelector('.mk-purse > b'), purse === null ? '–' : gp(purse));
  text(root.querySelector('.mk-count > b'), sc.rules ? t('market.mi_of', { n: whole(up), max: whole(sc.rules.maxListings) }) : '–');
  const msg = root.querySelector('.mk-msg'), said = sc.msg || sc.readMsg;
  text(msg, said); attr(msg, 'title', said || null);
  cls(msg, 'ik-warn', askUp(sc) || (!sc.msg && !!sc.readMsg));
  /* the server just answered a trade: the scales take the weight */
  if (sc.iron.kick) { view.scales.kick(sc.iron.kick); sc.iron.kick = 0; }
}

/* ── THE PRESSES ONLY THIS DRAWING HAS ── */
const FILTER = Object.freeze({ slot: 'slot', rarity: 'rarity', trait: 'trait', rank: 'rank' });
function pickFrom(o, drop, val) {
  const { ctx, cs, sc, repaint } = o, f = sc.rares;
  sc.iron.drop = null;
  if (drop === 'sort') { setView(cs, 'sort', val); repaint(); return; }
  if (drop === 'wslot') { if (sc.wform.piece) { sc.wform.piece.slot = val; sc.wform.piece.traits = []; } repaint(); return; }
  if (!Object.hasOwn(FILTER, drop)) return;
  f[drop] = drop === 'rank' ? Number(val) || 1 : val;
  if (drop === 'slot' && f.trait && val && !slotTraits(val).includes(f.trait)) { f.trait = ''; f.rank = 1; }
  if (drop === 'trait' && !val) f.rank = 1;
  f.rows = null; f.next = null; sc.rareAsk = null; sc.iron.rare = null;
  repaint();
  readRares(ctx, cs, sc);
}

export function actIron(o, action, ev, el) {
  const { ctx, cs, sc, repaint } = o, f = sc.offers;
  /* the hover card: a Rare's piece, an offer's item */
  if (action === 'mi-rare' || action === 'mi-want' || action === 'mi-offer' || action === 'mi-offer-item' || action === 'mi-name') {
    if (ev.type === 'mouseover') {
      const l = action === 'mi-rare' ? (sc.rares.rows || []).find((x) => x.id === el.getAttribute('data-listing')) : null, id = l ? l.piece.base : el.getAttribute('data-item');
      if (id) showTip(ctx.doc, el, id, Object.assign({ ground: heroGroundOf(cs) }, l ? { piece: l.piece } : {}));
      return false;
    }
    if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  }
  if (ev.type !== 'click' || action === 'mi-name') return false;
  hideTip(ctx.doc);
  if (actWantedList(o, action, el)) return true;
  if (action === 'mi-drop') { const d = el.getAttribute('data-drop'); sc.iron.drop = sc.iron.drop === d ? null : d; repaint(); return true; }
  if (action === 'mi-pick') { pickFrom(o, el.getAttribute('data-drop'), el.getAttribute('data-v')); return true; }
  if (action === 'mi-sub') { sc.iron.sub = el.getAttribute('data-sub'); repaint(); return true; }
  if (action === 'mi-deliver') { setView(cs, 'deliver', el.getAttribute('data-v')); repaint(); return true; }
  if (action === 'mi-rare') {
    if (sc.iron.rare !== el.getAttribute('data-listing')) { sc.rareAsk = null; if (sc.gesture && sc.gesture.kind === 'pbuy') dropGesture(sc); }
    sc.iron.rare = el.getAttribute('data-listing'); sc.wform.piece = null; sc.msg = ''; repaint(); return true;
  }
  if (action === 'mi-rback') { sc.rareAsk = null; const held = sc.gesture && sc.gesture.kind === 'pbuy'; if (held) dropGesture(sc); sc.msg = ''; repaint(); if (held) rereadAll(ctx, cs, sc); return true; }
  if (action === 'mi-wrarity' && sc.wform.piece) { const r = el.getAttribute('data-v'); if (WANT_RARITIES.includes(r)) sc.wform.piece.rarity = r; repaint(); return true; }
  if (action === 'mi-new') { sc.iron.offer = 'new'; sc.msg = ''; repaint(); return true; }
  if (action === 'mi-offer') { sc.iron.offer = el.getAttribute('data-listing'); sc.msg = ''; repaint(); return true; }
  if (action === 'mi-offer-item') { f.item = el.getAttribute('data-item'); f.qty = ''; f.ask = ''; f.filled = null; f.cleared = null; f.msg = ''; sc.msg = ''; repaint(); return true; }
  if (action === 'mi-offer-all') { const have = (bankOf(cs) || []).find((r) => r.id === f.item); if (have) { f.qty = String(have.qty); repaint(); } return true; }
  if (action === 'mi-offer-forget') { dropGesture(f); sc.msg = ''; repaint(); rereadAll(ctx, cs, sc); return true; }
  return false;
}
