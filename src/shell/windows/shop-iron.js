// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop-iron.js — THE SHOP AS A STALL (?ui=iron; the owner's approved Shop, 2026-12-22): four signs hang from the awning, the goods
// stand on shelves with their price on a tag, and Bess Tolliver keeps the counter beside them.
//
// ./shop.js fetches this body, its words and its sheet (src/styles/iron-shop.css) the first time the Shop is drawn under the new interface, and hands
// it every patch and press. The parts: ./shop-iron/shelves.js (Buy), counter.js (the ware picked, the party's upgrades), sell.js, services.js; and
// wardrobe.js (the looks and the fitting room), fetched the first time its tab is shown. `sc` is the Shop's scratch (./shop.js scratchOf), `sc.view`
// what only this drawing keeps: the category, the thing picked, how many, for whom. Every number is the server's; nothing here prices or gates.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/stall.js';
import { goldOf, bagOf, shopOf, rulesOf, skillLevelsOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { attr, cls, markup, text } from '../../render/paint.js';
import { gold, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName } from '../widgets/bits.js';
import { runIntent, sayOff } from '../intent-words.js';
import { leaveAsks } from '../armed-ask.js';
import { outfitHeroes, outfitPlan, outfitPress } from '../party-outfit.js';
import { upgradeOf, equipUpgrades } from '../widgets/upgrade-line.js';
import { actPair } from '../pair-view.js';
import { heroGroundOf } from '../widgets/first-target.js';
import { showTip, hideTip } from './item-tip.js';
import { bodyLoader } from '../body-loader.js';
import { pieceSales, TABS } from './shop.js';
import { t } from '../../render/player-text.js';
import { heroesOf, paintFaces } from './shop-iron/parts.js';
import { patchShelves } from './shop-iron/shelves.js';
import { buyAskOf, buyingOf, patchCounter } from './shop-iron/counter.js';
import { fitsOf } from './shop-iron/compare.js';
import { patchSell, actSell } from './shop-iron/sell.js';
import { patchServices, actServices } from './shop-iron/services.js';
import { asksFirst } from '../spend-ask.js';
import { actMount, mountPicked } from './shop-iron/mounts.js';
import { speak, worthOf } from './shop-iron/say.js';

/* the Wardrobe's shelves and fitting room, fetched the first time the tab is shown */
const FITTING = bodyLoader(new URL('./shop-iron/wardrobe.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

const viewOf = (sc) => sc.view || (sc.view = { cat: 'all', pick: null, qty: 1, to: null, good: null, amt: null, svc: 'bless', who: null, tslot: null, shelf: 'all', say: '' });
const readOf = (cs) => ({ cs, shop: shopOf(cs), rules: rulesOf(cs), items: bagOf(cs) || [], gold: goldOf(cs) });

function build(root) {
  root.innerHTML = '<div class="sp-awning"><div class="sp-signs" role="tablist">' + TABS.map(([id, l]) => '<button type="button" role="tab" class="hw-tab sp-sign" data-hs-act="tab" data-tab="' + id + '">' + esc(l) + '</button>').join('') + '</div>'
    + '<span class="sp-purse"><i class="sp-coin"></i><b></b></span></div>'
    + '<div class="sp-left"><div class="sp-cats ik-tabs" role="tablist"></div><div class="sp-case"></div></div>'
    + '<aside class="sp-counter"><div class="sp-stage"></div><div class="sp-pan"></div><div class="sp-foot"></div></aside>';
}

/* THE KEYBOARD STAYS WHERE IT WAS: a redrawn counter gives focus back to the first press of that kind (paint.js markup), so the very one is asked for */
const MARKS = Object.freeze(['data-hs-act', 'data-n', 'data-slot', 'data-offer', 'data-good', 'data-item', 'data-look', 'data-shelf']);
function heldKey(root) {
  const el = root.ownerDocument.activeElement;
  return el && root.contains(el) && el.getAttribute('data-hs-act') ? MARKS.filter((a) => el.hasAttribute(a)).map((a) => '[' + a + '="' + el.getAttribute(a) + '"]').join('') : null;
}

/** Draw the Shop into its root. `st` is ./shop.js's read; `sought`: the shelf a press elsewhere asked this tab for ('all': every one). */
export function patchIron(root, ctx, st, sought) {
  const sc = st.sc, view = viewOf(sc), held = heldKey(root);
  /* opened afresh: the counter serves the hero on screen, not the one picked the last time (town review, 2026-12-23) */
  if (!root.querySelector('.sp-awning')) { build(root); view.who = null; view.home = sought ? null : {}; if (sc.wd) sc.wd.pick = null; }
  if (sought) view.cat = sought;
  /* what a press answered belongs to its own tab: a whole party's purchase, answered after Sell was opened, stood in ten lines over Spare Gear (reviews, 2026-12-31) */
  if (sc.msg && sc.saidOn && sc.saidOn !== sc.tab && !sc.pending) sc.msg = '';
  attr(root, 'data-tab', sc.tab);
  for (const b of root.querySelectorAll('.sp-sign')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === sc.tab));
  text(root.querySelector('.sp-purse > b'), st.gold === null ? gold(null) : whole(st.gold));
  cls(root, 'is-pending', sc.pending);
  const box = root.querySelector('.sp-case'), counter = root.querySelector('.sp-counter');
  if (sc.tab === 'buy') { patchShelves(root.querySelector('.sp-left'), ctx, st, view); patchCounter(counter, ctx, st, sc, view); }
  else if (sc.tab === 'sell') patchSell(box, counter, ctx, st, sc, view);
  else if (sc.tab === 'services') patchServices(box, counter, ctx, st, sc, view);
  else {
    const again = () => ctx.refresh('shop');
    if (FITTING.body) FITTING.body.patchFitting(root.querySelector('.sp-left'), counter, ctx, sc, view, again);
    else {
      for (const [at, words] of [['.sp-cats', ''], ['.sp-case', '<p class="sp-note" role="status">' + esc(FITTING.words()) + '</p>'], ['.sp-stage', ''], ['.sp-pan', ''], ['.sp-foot', '']]) markup(root.querySelector(at), words);
      FITTING.load(again);
    }
  }
  if (sc.tab !== 'wardrobe') paintFaces(counter, ctx);
  const back = held ? root.querySelector(held) : null;
  if (back && back !== root.ownerDocument.activeElement) back.focus({ preventScroll: true });
}

/* ONE PURCHASE: the picked ware, at the price and count shown, for the hero the comparison has lit */
function buyPicked(ctx, st, sc, view, repaint) {
  const o = st.shop ? st.shop.offers.find((x) => x.offer === view.pick) : null;
  if (!o) { repaint(); return; }
  const fits = o.kind === 'gear' ? fitsOf(heroesOf(ctx), o.item) : null, b = buyingOf(ctx, st, view, o, fits), purse = st.gold || 0;
  if (b.facts.off) { sayOff(sc, repaint, b.facts.why); return; }
  runIntent(sc, repaint, () => b.to.edgeIntent('shop_buy', { offer: o.offer, qty: b.n, shown: o.price }), t('town.buying'), (r) => {
    const price = gold(r && Number.isSafeInteger(r.paid) ? Math.abs(r.paid) : b.total);
    return t(b.n > 1 ? 'stall.bought_many' : 'stall.bought_one', { item: itemName(o.item), n: b.n, price }) + (r && r.stored ? ' ' + t('town.stored') : '');
  }, b.to).then((r) => { const set = r && r.ok ? worthOf(o.item, b.total, purse) : null; if (set) speak(view, set, repaint); });
}

/* A purchase over the player's own line asks first (../spend-ask.js): the counter shows the question (shop-iron/counter.js askStanding) until its
   Buy, a Cancel, or anything about it moving. True: it was asked, and nothing is sent. */
function askedFirst(ctx, sc, ask, repaint) {
  if (!ask || !asksFirst(ctx, ask.total)) return false;
  sc.ask = { key: ask.key, said: JSON.stringify(ask) }; sc.msg = '';
  repaint();
  return true;
}

function outfit(ctx, st, sc, view, repaint) {
  const all = outfitPlan(outfitHeroes(st.cs, ctx.peers()), st.gold);
  if (!all) { repaint(); return; }
  outfitPress(ctx, st.cs, sc, repaint, all).then((r) => { if (r && r.ok) speak(view, 'party', repaint, new Set(all.buys.map((b) => b.slot)).size); });
}

function actBuy(ctx, st, sc, view, action, el, repaint) {
  /* a hero's own upgrade under Party Upgrades is bought for that hero (`to`); a ware off the shelf for whoever the counter picks */
  const pick = (offer, to) => { view.pick = view.pick === offer ? null : offer; view.qty = 1; view.to = to === null ? null : Number(to); sc.ask = null; sc.msg = ''; repaint(); return true; }, mount = mountPicked(st.cs, view);
  if (action === 'cat') { const shelves = el.closest('.sp-left').querySelector('.sp-case'); view.cat = el.getAttribute('data-cat'); repaint(); shelves.scrollTop = 0; return true; }
  if (action === 'ware') return pick(el.getAttribute('data-offer'), el.getAttribute('data-slot'));
  if (mount && actMount(ctx, st, sc, mount, action, repaint)) return true;
  if (action === 'qty') { view.qty = Number(el.getAttribute('data-n')) || 1; repaint(); return true; }
  if (action === 'deliver') { view.to = Number(el.getAttribute('data-slot')); repaint(); return true; }
  if (action === 'confirm-no') { sc.ask = null; repaint(); return true; }
  if (action === 'confirm-yes') {
    const now = buyAskOf(ctx, st, view), was = sc.ask;
    sc.ask = null;
    if (!now || !was || was.said !== JSON.stringify(now)) repaint(); else if (now.key === 'party') outfit(ctx, st, sc, view, repaint); else buyPicked(ctx, st, sc, view, repaint);
    return true;
  }
  if (action === 'outfit') { if (!askedFirst(ctx, sc, buyAskOf(ctx, st, view), repaint)) outfit(ctx, st, sc, view, repaint); return true; }
  if (action === 'buy') { if (!askedFirst(ctx, sc, buyAskOf(ctx, st, view), repaint)) buyPicked(ctx, st, sc, view, repaint); return true; }
  if (action === 'svc') { sc.tab = 'services'; view.svc = el.getAttribute('data-svc'); sc.msg = ''; repaint(); return true; }
  if (action === 'equip-picked') {
    const o = st.shop ? st.shop.offers.find((x) => x.offer === view.pick) : null, b = o ? buyingOf(ctx, st, view, o, fitsOf(heroesOf(ctx), o.item)) : null;
    if (b && b.ready.length) equipUpgrades(b.ready[0], sc, repaint, upgradeOf(b.ready[0]), ctx.account); else repaint();
    return true;
  }
  return false;
}

/** Every event ./shop.js is asked about, while the Shop is drawn this way. */
export function actIron(ctx, body, sc, action, ev, el, repaint) {
  const cs = ctx.character, view = viewOf(sc), fitting = sc.tab === 'wardrobe' && action !== 'tab' ? FITTING.body : null;
  if (actPair(ctx, action, ev, el)) return false;   // both items side by side
  if (ev.type === 'mouseover') {
    if (fitting) return fitting.actFitting(ctx, sc, view, action, ev, el, repaint);
    const id = el.getAttribute('data-item'), key = el.getAttribute('data-good') || '';
    if (!id || !['ware', 'good'].includes(action)) return false;
    const st = readOf(cs), piece = key.startsWith('piece:') ? pieceSales(cs).pieces.find((s) => 'piece:' + s.piece.id === key) : null, have = st.items.find((r) => r.id === id);
    showTip(ctx.doc, el, id, Object.assign({ offers: st.shop ? st.shop.offers : null, ground: heroGroundOf(cs), skills: skillLevelsOf(cs), level: (levelOf(cs) || {}).level }, piece ? { piece: piece.piece }
      : { qty: have ? have.qty : 0, bid: st.shop ? (st.shop.bids.has(id) ? st.shop.bids.get(id) : null) : undefined }));
    return false;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  if (fitting && fitting.actFitting(ctx, sc, view, action, ev, el, repaint)) return true;
  if (ev.type === 'pointerdown') {
    /* a press on what is off says why (say-why), in place of the last answer */
    const why = el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null;
    if (why) sayOff(sc, repaint, why);
    return false;
  }
  if (ev.type !== 'click') return false;
  if (action === 'back') { view.pick = null; view.good = null; view.rares = null; sc.confirm = null; sc.ask = null; sc.msg = ''; repaint(); return true; }
  if (action === 'tab') {
    sc.tab = el.getAttribute('data-tab');
    view.rares = null;
    leaveAsks('shop');
    sc.msg = '';
    repaint();
    for (const p of body.querySelectorAll('.sp-case, .sp-pan')) p.scrollTop = 0;
    return true;
  }
  if (!sc.pending) sc.saidOn = sc.tab;
  const st = readOf(cs);
  if (sc.tab === 'buy') return actBuy(ctx, st, sc, view, action, el, repaint);
  if (sc.tab === 'sell') return actSell(ctx, st, sc, view, action, el, repaint, ev);
  if (sc.tab === 'services') return actServices(ctx, st, sc, view, action, el, repaint);
  return false;
}
