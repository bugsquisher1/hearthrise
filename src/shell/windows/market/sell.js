// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/market/sell.js — SELL: A STACK FROM THE BAG OR STORAGE, PRICED IN THE OPEN.
//
// The list is the viewed hero's bag or the account's Storage, each stack with the shop's bid
// and the market's lowest beside it. The sheet beside it shows the fee and the cut before the
// press, one label a line: "Listing fee: 8 gold, kept if unsold / Cut: 4% per sale / Net: 691 for all 3,
// 230 each if sold singly / Listed: 7 days, unsold back to storage".
//
// THE PRICE CHIPS (Security market review change 5, threat model #10): a one-press chip only
// from what no other account can steer: Suggested (the catalogue's value) and Your last price.
// Lowest now and Last sold can be printed by a pair of accounts, so they stand beside the box
// as numbers with their sales count, and the player types the price, until the server's read
// carries the sample rules. A listing's price then only ever comes from this player's eyes.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/market.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { whole } from '../../../render/format.js';
import { ITEMS } from '../../../data/items.js';
import { jewelSuggestedAsk } from '../../../data/jewelry.js';
import { itemIconHtml, itemName, itemNameFor } from '../../widgets/bits.js';
import { withNeed } from '../../gear-gate.js';
import { bagOf, bankOf, shopOf, rulesOf as bagRulesOf, nameOf, presetsOf, goldOf } from '../../../session/item-sections.js';
import { refusalText } from '../../intent-words.js';
import { marketList } from '../../../session/market-intents.js';
import { marketKey, answerLost } from '../../../session/market-gesture.js';
import { feeOf, netEachOf, netLotOf, evenListAsk, shopMatch, sellRowWords, goldWords, priceSample, ageWords } from '../../market-model.js';
import { showTip, hideTip } from '../item-tip.js';
import { notListableWords, keptWords, keptWhy } from '../../market-words.js';
import { viewOf, setView, readItem, readNamed, rereadAll, holdGesture, dropGesture } from './state.js';
import { sellPiecesHtml, patchSellPieces, actSellPieces } from './sell-pieces.js';
import { piecesOf } from '../../../session/piece-sections.js';
import { sellBidWords, soldNowWords } from '../../market-wanted.js';
import { t } from '../../../render/player-text.js';
import { mw } from './iron-words.js';
import { heroGroundOf } from '../../widgets/first-target.js';

/** The Sell pane's skeleton. */
export function sellHtml() {
  return '<section class="hw-pane hw-mk-sell" data-pane="sell"><div class="hw-mk-from" role="group" aria-label="' + t('market.sell_from') + '">'
    + '<button type="button" class="hh-seg" data-hs-act="ms-from" data-from="bag" aria-pressed="true"></button>'
    + '<button type="button" class="hh-seg" data-hs-act="ms-from" data-from="storage" aria-pressed="false">' + t('market.storage') + '</button>'
    /* the account's free Rares (sell-pieces.js), shown while the server sends the pieces section */
    + '<button type="button" class="hh-seg" data-hs-act="ms-from" data-from="pieces" aria-pressed="false" hidden>' + esc(t('bag.piece_strip')) + '</button><p class="hs-note hw-mk-kept"></p></div>'
    + '<div class="hw-mk-cols hw-mk-scols"><ul class="hw-mk-list" role="listbox" aria-label="' + t('market.what_to_sell') + '"></ul>'
    + '<section class="hw-mk-page" aria-label="' + t('market.the_picked_stack') + '"><div class="hw-hd-page">'
    + '<p class="hh-empty hw-mk-pickone">' + t('market.pick_a_stack_to_see_what_it_would') + '</p>'
    + '<div class="hw-mk-sheet"><div class="hw-mk-head"><span class="hw-ico hw-mk-ico"></span><div class="hw-mk-title"><h3 class="hw-hd-name hw-mk-name"></h3><p class="hw-hd-band hw-mk-kind"></p></div></div>'
    + '<p class="hw-mk-lead-h hw-mk-sbid"></p><dl class="hw-mk-facts"><dt>' + t('market.the_shop_pays_2') + '</dt><dd data-f="shop"></dd><dt>' + t('market.lowest_now') + '</dt><dd data-f="low"></dd><dt>' + t('market.last_sold') + '</dt><dd data-f="last"></dd></dl>'
    + '<div class="hw-mk-field"><label for="hw-mk-qty">' + t('market.how_many') + '</label><span class="hw-mk-chips"><input id="hw-mk-qty" type="number" min="1" step="1" class="hh-num" data-hs-act="ms-qty">'
    + '<button type="button" class="hh-seg" data-hs-act="ms-share" data-share="all">' + t('market.all') + '</button><button type="button" class="hh-seg" data-hs-act="ms-share" data-share="half">' + t('market.half') + '</button></span></div>'
    + '<div class="hw-mk-field"><label for="hw-mk-ask">' + t('market.price_each') + '</label><span class="hw-mk-chips"><input id="hw-mk-ask" type="number" min="1" step="1" class="hh-num" data-hs-act="ms-ask">'
    + '<button type="button" class="hh-seg" data-hs-act="ms-chip" data-chip="suggested"></button><button type="button" class="hh-seg" data-hs-act="ms-chip" data-chip="last"></button></span></div>'
    + '</div></div>'
    /* The terms and List stand at the foot OUTSIDE the scroller: what it costs is read right beside the press.
       The warning and the reason stand IN List's row, which a phone pins: above it, the row covered them (QA 2026-12-17). */
    + '<div class="hw-mk-foot hw-mk-sellfoot"><p class="hw-mk-terms"></p>'
    + '<div class="hw-mk-do"><p class="hs-note hw-mk-warn"></p><p class="hw-why hw-mk-why"></p><button type="button" class="hw-primary is-on" data-hs-act="ms-list"></button>'
    + '<button type="button" class="hh-tool hw-mk-forget" data-hs-act="ms-forget" hidden>' + t('controls.cancel') + '</button></div></div>'
    + '</section></div>' + sellPiecesHtml() + '</section>';
}

/* The stacks of the chosen source that the server would list (or has not ruled on yet). */
export function stacksOf(cs, sc, source) {
  const all = (source === 'storage' ? bankOf(cs) : bagOf(cs)) || [];
  const shown = [], kept = [];
  for (const r of all) {
    const s = sc.known.get(r.id);
    if (s && !s.listable) kept.push(r); else shown.push(r);
  }
  return { shown: shown.sort((a, b) => itemName(a.id).localeCompare(itemName(b.id))), kept };
}

/* The catalogue's own value, inside the server's floor and ceiling: the one price no player can steer. A graded jewelry piece's value
   is what it cost in fixed gold (src/data/jewelry.js jewelSuggestedAsk), never its book, which every grade shares with the plain piece. */
export function suggested(id, s) {
  const book = jewelSuggestedAsk(id, ITEMS) ?? (ITEMS[id] && Number(ITEMS[id].v));
  if (!s || !Number.isFinite(book) || book <= 0) return null;
  return Math.min(s.ceiling === null ? book : s.ceiling, Math.max(s.floor === null ? book : s.floor, book));
}

/** Suggested on the Sell sheet for `qty`: never a price that leaves less than the Shop pays (`bid`) once the cut and the fee are off. The crate the Shop
    buys at 570 was suggested at 570 beside "Shop Pays More, Match at 600 gp" (the 50-party audit, 2026-12-26). The Shop's price is the server's too, so no
    player steers this either. Null until the cut and the fee are read. */
export function sellSuggested(sc, id, s, bid, qty) {
  const book = suggested(id, s), pays = bid === null && s ? s.floor : bid;   // the item's lowest price is the same number (iron-parts.js shopBid)
  if (book === null || pays === null) return book;
  if (!sc.rules) return null;
  const even = Math.max(book, evenListAsk(sc.rules, Math.max(1, qty || 0), pays));
  return s.ceiling === null ? even : Math.min(s.ceiling, even);
}
const bidOf = (cs, id) => { const shop = shopOf(cs); return shop && shop.bids.has(id) ? shop.bids.get(id) : null; };

/* What this player last asked for this item (their own history). */
export function lastAsk(sc, id) {
  const row = sc.mine ? sc.mine.history.find((h) => h.what === 'listed' && h.item === id && Number.isSafeInteger(h.each)) : null;
  return row ? row.each : null;
}

/* What the sale pays, in the numbers the server will use: the cut is taken per sale, so a lot sold whole pays more than
   the same lot sold singly (the panel 2026-11-01: "you get 33 each" on 10 pelts that paid 336). */
function payWords(rules, qty, ask) {
  const each = netEachOf(rules, ask);
  if (qty === 1) return t('market.net', { net: whole(each) });
  const lot = netLotOf(rules, qty, ask);
  return t('market.net_for_all', { lot: whole(lot), qty: whole(qty), whole: lot === each * qty ? '' : t('market.each_if_sold_singly', { each: whole(each) }) });
}

const whole0 = (raw) => { const n = Math.floor(Number(raw)); return Number.isSafeInteger(n) && n > 0 ? n : 0; };

/* A saved setup that names this piece: the sheet says so, the design's "List it anyway?". */
export function setupHolding(cs, id) {
  const hit = (presetsOf(cs) || []).find((p) => p && p.gear && Object.values(p.gear).includes(id));
  return hit ? hit.name : '';
}
function setupNaming(cs, id) {
  const name = setupHolding(cs, id);
  return name ? t('market.in_s_setup_list_anyway', { nameOf: nameOf(cs) || t('market.hero'), name }) : '';
}

/** The sheet's first quantity (all of it, and never again once the player cleared the box: `emptied`) and price: the best Wanted where one beats the shop's `bid`, so List sells at once, else the
    catalogue's once the server has said what it may be. Answers that Wanted's price each, or null. */
export function fillPrice(sc, id, s, bids, bid, have) {
  const f = sc.sell, sug = sellSuggested(sc, id, s, bid, whole0(f.qty) || have), bidEach = bids && (bid === null || bids.bestEach > bid) ? bids.bestEach : null;
  if (bidEach !== null && f.bidFor !== id && f.typed !== id) { f.ask = String(bidEach); f.filled = id; f.bidFor = id; }
  if (f.filled !== id && sug !== null) { f.ask = String(sug); f.filled = id; }
  if (f.emptied !== id) { f.emptied = null; if (f.qty === '') f.qty = String(have); }
  return bidEach;
}

function patchSheet(pane, v, have, source) {
  const { cs, sc, ctx } = v;
  const f = sc.sell;
  const id = f.pick;
  const sheet = pane.querySelector('.hw-mk-sheet');
  const on = !!id && !!have;
  const foot = pane.querySelector('.hw-mk-sellfoot');
  cls(sheet, 'is-on', on);
  cls(foot, 'is-on', on);
  cls(pane.querySelector('.hw-mk-pickone'), 'is-on', !on);
  if (!on) return;
  const ico = sheet.querySelector('.hw-mk-ico');
  if (ico.getAttribute('data-item') !== id) { attr(ico, 'data-item', id); ico.innerHTML = itemIconHtml(ctx.glyphs, id); }
  text(sheet.querySelector('.hw-mk-name'), itemName(id));
  text(sheet.querySelector('.hw-mk-kind'), whole(have.qty) + (source === 'storage' ? ' ' + t('market.in_storage') : ' ' + t('market.in_s_bag')));
  const s = sc.known.get(id) || null;
  const bid = bidOf(cs, id);
  const page = sc.page && sc.page.id === id ? sc.page : null;
  const sample = page ? priceSample(page) : null;
  text(sheet.querySelector('[data-f="shop"]'), bid === null ? t('market.nothing') : goldWords(bid));
  text(sheet.querySelector('[data-f="low"]'), !s ? '…' : s.forSale ? t('market.each_for_sale', { lowest: whole(s.lowest), forSale: whole(s.forSale) }) : t('market.no_one_is_selling_these'));
  /* A number from history carries its sample; it is not a press (market review change 5). */
  text(sheet.querySelector('[data-f="last"]'), !s ? '…' : s.lastEach === null ? t('market.never_yet') : t('market.each_2', { lastEach: whole(s.lastEach), lastAt: ageWords(s.lastAt, Date.now()), line: sample ? '. ' + sample.line : '' }));
  const sug = sellSuggested(sc, id, s, bid, whole0(f.qty));
  const mine = lastAsk(sc, id);
  /* A PLAYER WANTS IT (market release 1): the sheet leads with the best Wanted beside the shop, and the price starts at it, so List sells
     at once. Only a bid above the shop's: a Wanted is another account's number, and the sheet never starts a seller under the shop. */
  const bids = page ? page.bids : null;
  const bidEach = fillPrice(sc, id, s, bids, bid, have.qty);
  text(sheet.querySelector('.hw-mk-sbid'), bidEach !== null ? sellBidWords(bids, bid) : '');
  const g = sc.gesture && sc.gesture.kind === 'list' && sc.gesture.item === id ? sc.gesture : null;
  const qtyEl = sheet.querySelector('[data-hs-act="ms-qty"]');
  const askEl = sheet.querySelector('[data-hs-act="ms-ask"]');
  if (ctx.doc.activeElement !== qtyEl) prop(qtyEl, 'value', g ? String(g.qty) : f.qty);
  if (ctx.doc.activeElement !== askEl) prop(askEl, 'value', g ? String(g.ask) : f.ask);
  attr(qtyEl, 'max', String(have.qty));
  prop(qtyEl, 'disabled', v.off || !!g);
  prop(askEl, 'disabled', v.off || !!g);
  for (const b of sheet.querySelectorAll('[data-hs-act="ms-share"]')) prop(b, 'disabled', v.off || !!g);
  const sugB = sheet.querySelector('[data-chip="suggested"]');
  text(sugB, sug === null ? t('market.suggested') : t('market.suggested_2', { sug: whole(sug) }));
  prop(sugB, 'disabled', v.off || !!g || sug === null);
  const lastB = sheet.querySelector('[data-chip="last"]');
  text(lastB, mine === null ? '' : t('market.last_price', { mine: whole(mine) }));
  prop(lastB, 'hidden', mine === null);
  prop(lastB, 'disabled', v.off || !!g);
  const qty = g ? g.qty : whole0(f.qty), ask = g ? g.ask : whole0(f.ask);
  const rules = sc.rules;
  const locked = (bagRulesOf(cs) || { locked: new Set() }).locked.has(id);
  const why = s && !s.listable ? notListableWords(s.why)
    : locked ? t('market.item_locked')
    : !qty ? t('market.set_a_quantity') : qty > have.qty ? t('market.max', { n: whole(have.qty) })
    : !ask ? t('market.set_a_price')
    : s && s.floor !== null && ask < s.floor ? t('market.minimum_price_each', { floor: whole(s.floor), whole: rules ? t('market.ask_to_match_the_shop', { rules: whole(evenListAsk(rules, qty, s.floor)) }) : '' })
    : s && s.ceiling !== null && ask > s.ceiling ? t('market.maximum_price_each', { ceiling: whole(s.ceiling) })
    : '';
  const purse = goldOf(cs);
  const fee = rules && qty && ask ? feeOf(rules, qty, ask) : null;
  const shortFee = fee !== null && purse !== null && purse < fee ? t('market.listing_fee', { fee: goldWords(fee) }) : '';
  const termsEl = foot.querySelector('.hw-mk-terms');
  text(termsEl, rules && fee !== null && !why
    ? t('market.listing_fee_kept_if_unsold_cut_per', { fee: goldWords(fee), cutBp: rules.cutBp / 100, rules: payWords(rules, qty, ask), ttlH: Math.round(rules.ttlH / 24) })
    : '');
  /* A sale that pays less than the shop would is the seller's call, and the sheet says so (a 1-gold ask nets 0 after the cut). */
  const match = rules && qty && ask && bid !== null ? shopMatch(rules, qty, ask, bid, bids) : null;
  const under = match !== null ? t('market.below_shop_price_ask_to_match', { rules: whole(match) }) : '';
  text(foot.querySelector('.hw-mk-warn'), [under, setupNaming(cs, id)].filter(Boolean).join(' '));
  /* a press whose answer was lost was judged by the server on what stood then: it goes again as it was, whatever the bag and purse hold now (iron-sell.js, the same) */
  const stops = g ? '' : why || shortFee;
  text(foot.querySelector('.hw-mk-why'), stops || f.msg);
  const press = foot.querySelector('[data-hs-act="ms-list"]');
  text(press, g && !sc.pending ? t('controls.try_again') : qty && ask ? t('market.list_for_each', { qty: whole(qty), ask: whole(ask) }) : t('controls.list'));
  prop(press, 'disabled', v.off || !s || !!stops);
  attr(press, 'data-off-why', v.offWhy || stops || null);
  prop(foot.querySelector('.hw-mk-forget'), 'hidden', !g);
}

/** Paint the Sell pane. */
export function patchSell(v) {
  const { cs, sc, root, ctx } = v;
  const pane = root.querySelector('.hw-mk-sell');
  const f = sc.sell;
  const lit = !!piecesOf(cs);
  const source = f.source === 'pieces' && !lit ? viewOf(cs).source : f.source || viewOf(cs).source;
  f.source = source;
  const heroBag = t('market.s_bag');
  for (const b of pane.querySelectorAll('[data-hs-act="ms-from"]')) {
    attr(b, 'aria-pressed', String(b.getAttribute('data-from') === source));
    prop(b, 'disabled', sc.pending);
    if (b.getAttribute('data-from') === 'bag') text(b, heroBag);
    if (b.getAttribute('data-from') === 'pieces') prop(b, 'hidden', !lit);
  }
  /* a Rare is one piece of the account, never a stack: its own list and sheet (sell-pieces.js) */
  prop(pane.querySelector('.hw-mk-scols'), 'hidden', source === 'pieces');
  prop(pane.querySelector('.hw-mk-pcols'), 'hidden', source !== 'pieces');
  if (source === 'pieces') { patchSellPieces(v, pane); return; }
  /* A stack picked from elsewhere (the bag's menu, List again) reads its own page once. */
  if (f.pick && f.readFor !== f.pick) { f.readFor = f.pick; readItem(ctx, cs, sc, f.pick); }
  const { shown, kept } = stacksOf(cs, sc, source);
  const ids = shown.map((r) => r.id);
  if (ids.length) readNamed(ctx, cs, sc, ids);
  const shop = shopOf(cs);
  rows(pane.querySelector('.hw-mk-list'), shown, {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, '<li class="hw-mk-row" role="option" data-hs-act="ms-pick" data-item="' + esc(r.id) + '" tabindex="-1"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, r.id) + '</span>'
      + '<span class="hw-line-name"><b>' + esc(itemName(r.id)) + '</b><small></small></span>' + '</li>'),
    patch: (li, r) => {
      const on = f.pick === r.id;
      cls(li, 'is-picked', on);
      attr(li, 'aria-selected', String(on));
      text(li.querySelector('small'), withNeed(cs, r.id, sellRowWords(sc.known.get(r.id) || null, shop && shop.bids.has(r.id) ? shop.bids.get(r.id) : null, r.qty, sc.closed)));
    },
  });
  text(pane.querySelector('.hw-mk-kept'), !shown.length && !kept.length ? (source === 'storage' ? t('market.storage_empty') : t('market.bag_empty'))
    : keptWords(kept.map((r) => ({ name: itemName(r.id), why: (sc.known.get(r.id) || {}).why }))));
  attr(pane.querySelector('.hw-mk-kept'), 'title', shown.length || kept.length ? keptWhy(kept.map((r) => ({ name: itemName(r.id), why: (sc.known.get(r.id) || {}).why }))) || null : null);
  cls(pane, 'is-paged', sc.paged && !!f.pick);
  cls(pane, 'is-bare', !shown.length);
  const held = sc.gesture && sc.gesture.kind === 'list' && sc.gesture.item === f.pick;   // its stack may be listed already: the sheet stays for Try Again
  patchSheet(pane, v, f.pick ? [...shown, ...kept].find((r) => r.id === f.pick) || (held ? { id: f.pick, qty: 0 } : null) : null, source);
}

/* ONE PRESS, ONE KEY: a lost answer keeps the gesture, and the next press resends exactly it. */
async function runList(o) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.sell;
  const g = sc.gesture && sc.gesture.kind === 'list' && sc.gesture.item === f.pick ? sc.gesture
    : holdGesture(sc, { kind: 'list', item: f.pick, source: f.source, qty: whole0(f.qty), ask: whole0(f.ask), key: marketKey() });
  sc.pending = true;
  sc.msg = mw('market.taking_it_to_the_scales');
  f.msg = '';
  repaint();
  let r;
  try { r = await marketList(ctx.account, cs, { source: g.source, item: g.item, qty: g.qty, askEach: g.ask, key: g.key }); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  const said = r.ok ? '' : refusalText(r, cs);
  if (answerLost(r)) { sc.msg = mw('market.no_answer_safe_to_press_again'); repaint(); return; }
  dropGesture(sc);
  if (r.ok) {
    sc.iron.kick = 3;
    const fee = r.receipt && Number.isSafeInteger(r.receipt.fee) ? mw('market.fee', { fee: goldWords(r.receipt.fee) }) : '';
    /* a listing that met Wanted orders sold to them at once, at their price; the rest stands listed */
    sc.msg = soldNowWords(r.soldNow, g.qty, g.ask, g.item) || mw('market.listed_for_each', { qty: whole(g.qty), item: itemNameFor(g.item, g.qty), ask: whole(g.ask), fee });
    f.pick = null; f.rest = true; f.qty = ''; f.ask = ''; f.filled = null;
    sc.paged = false;
  } else sc.msg = said;
  repaint();
  await rereadAll(ctx, cs, sc);
}

/** Sell's presses. True when one was handled. */
export function actSell(o, action, ev, el) {
  const { ctx, cs, sc, repaint } = o;
  const f = sc.sell;
  if (actSellPieces(o, action, ev, el)) return true;
  if (action === 'ms-pick') {
    const id = el.getAttribute('data-item');
    if (ev.type === 'mouseover') { showTip(ctx.doc, el, id, { ground: heroGroundOf(cs) }); return false; }
    if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
    if (ev.type !== 'click') return false;
    hideTip(ctx.doc);
    if (f.pick !== id) { f.pick = id; f.qty = ''; f.emptied = null; f.ask = ''; f.filled = null; f.msg = ''; if (sc.gesture && sc.gesture.kind === 'list') dropGesture(sc); }
    sc.paged = true;
    sc.msg = '';
    repaint();
    readItem(ctx, cs, sc, id);
    return true;
  }
  if (action === 'ms-qty' && ev.type === 'input') { f.qty = el.value.slice(0, 12); f.emptied = f.qty ? null : f.pick; repaint(); return false; }
  if (action === 'ms-ask' && ev.type === 'input') { f.ask = el.value.slice(0, 12); f.filled = f.pick; f.typed = f.pick; repaint(); return false; }
  if (ev.type !== 'click') return false;
  if (action === 'ms-from') {
    const s = el.getAttribute('data-from');
    f.source = s; f.pick = null; f.rest = false; f.qty = ''; f.ask = ''; f.filled = null; f.piece = null; f.pask = ''; sc.paged = false;
    /* the bag or Storage is remembered; Rares is picked each time (the residue's marketView holds the two stack sources) */
    if (s !== 'pieces') setView(cs, 'source', s);
    repaint();
    return true;
  }
  if (action === 'ms-back') { sc.paged = false; repaint(); return true; }
  if (action === 'ms-share') {
    const all = ((f.source === 'storage' ? bankOf(cs) : bagOf(cs)) || []).find((r) => r.id === f.pick);
    if (all) { f.qty = String(el.getAttribute('data-share') === 'half' ? Math.max(1, Math.floor(all.qty / 2)) : all.qty); repaint(); }
    return true;
  }
  if (action === 'ms-chip') {
    const s = sc.known.get(f.pick) || null;
    const n = el.getAttribute('data-chip') === 'last' ? lastAsk(sc, f.pick) : sellSuggested(sc, f.pick, s, bidOf(cs, f.pick), whole0(f.qty));
    if (n !== null) { f.ask = String(n); f.filled = f.pick; f.typed = f.pick; repaint(); }
    return true;
  }
  if (action === 'ms-forget') { dropGesture(sc); sc.msg = ''; repaint(); rereadAll(ctx, cs, sc); return true; }
  if (action === 'ms-list') { if (!sc.pending && !el.disabled && f.pick) runList(o); return true; }
  return false;
}
