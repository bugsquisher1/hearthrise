// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/shop.js — THE SHOP: A STALL LEDGER (WORLD_SHELL §4).
//
// Two tabs on one ledger, every price the SERVER's (`shop` section):
//   Buy     gear, tools and seeds, a list each (Tyler 2026-10-20: the Shop keeps gear and tools and sells
//           NO supplies; food, drink and ammo come from the action bar at the
//           store price per use), each with the server's price, what is in the
//           bag, a count and a Buy button that shows the total for that count
//           before it is pressed. ONE `shop_buy` { offer, qty, shown }. Right after a gear
//           purchase, "Equip upgrades" offers to put on what is now better (ONE
//           `equip`, src/shell/widgets/upgrade-line.js). Above the lists, "For your gold": the
//           account's next buy and the next hunting block while the purse holds it, each
//           with Show to where it is bought (12-targets 26.5 SG-1, next-buy.js shopGoals).
//   Sell    every unlocked bag stack the shop bids on, loot first, one Sell per
//           line and "Sell all junk" — each a confirmation with the total, then
//           ONE `vendor_sell_many`. Locked stacks are listed as kept. The
//           confirmation stands right under Sell all junk and is brought into view
//           inside the window as it opens (board 2026-10-25 #6: below the fold at
//           1350x862 it looked as if the press did nothing).
//   Services  stamina and Blessings (src/shell/windows/services.js; Tyler 2026-10-25:
//           Services moved into the Shop as its third tab). R opens the Shop on it
//           (src/data/shell-windows.js tabKeys; window-manager.js openTab).
// Every control is off while an intent is in flight; counts and gold change
// only from the re-read envelope. A Buy the server holds shut (a seed's planting
// gates, the section's `needs`, 1089-shop-seed-gate.sql) or the purse cannot pay
// is off with its why on the row; a press on it says that why on the Shop's line,
// in place of the last answer (breaker BR3 2026-11-29: "Paid 1,500 gp." stood
// over a press that bought nothing).
// ════════════════════════════════════════════════════════════════════════
import { shopOf, bagOf, rulesOf, goldOf, equipmentOf } from '../../session/item-sections.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemIconHtml, itemName, glyphSvg } from '../widgets/bits.js';
import { shopGoalsOf } from '../next-buy.js';
import { targetOf, gotoKey } from '../goto.js';
import { kindOf, sellPlan, lootSale, lootKept, spareSale, sellQty, upgradeNeeds, upgradeWanted, saleMoved } from '../bag-model.js';
import { isRareOnly } from '../hunt-ground-facts.js';
import { homeOf, chestsOf } from '../../session/home-sections.js';
import { toolEffect, rareSaleWords } from '../item-lore.js';
import { runIntent, offerNeedWords, sayOff } from '../intent-words.js';
import { showTip, hideTip } from './item-tip.js';
import { upgradeOf, upgradeLineHtml, patchUpgradeLine, equipUpgrades } from '../widgets/upgrade-line.js';
import { gearLockWhy, rowNeed, withNeed } from '../gear-gate.js';
import { revealInWindow } from '../widgets/bits.js';
import { servicesPaneHtml, patchServicesPane, actServicesPane } from './services.js';
import { t } from '../../render/player-text.js';
import { heroGroundOf } from '../widgets/first-target.js';
import { holdAsks, leaveAsks } from '../armed-ask.js';

const TABS = Object.freeze([['buy', t('controls.buy')], ['sell', t('controls.sell')], ['services', 'Services']]);
const QTYS = Object.freeze([1, 5, 10, 25, 50, 100]);
/* The Buy tab's lists, by the server's offer kind: [kind, heading, the one line under it]. The gear line says
   why it is there (designer 2026-10-22: Defense trains only in armour; monsters drop the big pieces). */
const BUY_GROUPS = Object.freeze([
  ['gear', 'Gear', 'Weapons, armor and accessories · Armor trains Defense'],
  ['tool', 'Tools', ''],
  /* The seed counter (designer 2026-10-22): one seed grows one crop on a farm plot. The Shop sells a seed only to a hero
     the field would let plant it (1089-shop-seed-gate.sql, audit 2026-11-29 R-14: a Farming 1 hero paid for a Carrot Seed
     no plot would take). */
  ['seed', 'Seeds', 'One seed, one crop on a farm plot'],
]);

/**
 * One Buy row's facts, every one the server's: what the row says after the price, whether Buy is off and the why a press on it says.
 * A row the server holds shut says its `needs` (the planting gates, 1089-shop-seed-gate.sql) and is off whatever the purse holds; one
 * the purse cannot pay is off and says how much more (say-why). The client computes no gate: an offer the server sent no `needs` for
 * is sold, and the server judges the press again. Pure.
 * @param {{ price: number, needs: object|null }} o   a shopOf offer
 * @param {number} n                                   the count picked
 * @param {number|null} purse                          the server's gold, null while unread
 * @returns {{ need: string, short: number, off: boolean, why: string|null }}
 */
export function buyFacts(o, n, purse) {
  const need = offerNeedWords(o.needs);
  const short = purse !== null && purse < o.price * n ? o.price * n - purse : 0;
  return { need, short, off: !!need || short > 0, why: need || (short ? 'Need ' + gold(short) + ' more' : null) };
}
/* A piece of gear is bought one or two at a time (two rings); tools by the stack. */
const QTYS_BY_KIND = Object.freeze({ gear: Object.freeze([1, 2]) });
const SCRATCH = new WeakMap();
/** The window's display scratch per CharacterSession (its tab, counts picked, the confirmation, the press out, the line). */
export const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('shop', { tab: 'buy', qty: {}, confirm: null, pending: false, msg: '', msgAt: null, wear: false, wearing: null }, { confirm: null }); SCRATCH.set(cs, s); } return s; };

/** The skeleton (built once per opening). */
export function renderShop() {
  return '<div class="hw-shop">'
    + '<div class="hw-tabs" role="tablist">' + TABS.map(([id, l], i) => '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="' + id + '" aria-selected="' + (i === 0) + '">' + esc(l) + '</button>').join('') + '</div>'
    + '<p class="hw-cap"><span class="hw-gold"></span><span class="hw-shop-note"></span></p>'
    + '<section class="hw-pane" data-pane="buy">'
    + '<h3 class="hw-ledger-head hw-goal-head">' + esc(t('shop.goal_head')) + '</h3><ul class="hw-ledger hw-goal" aria-label="' + esc(t('shop.goal_head')) + '"></ul>'
    + BUY_GROUPS.map(([kind, head, note]) => '<h3 class="hw-ledger-head hw-buy-head" data-kind="' + kind + '">' + esc(head) + '</h3>'
      + (note ? '<p class="hw-cap hw-buy-note" data-kind="' + kind + '">' + esc(note) + '</p>' : '')
      + '<ul class="hw-ledger hw-buy-list" data-kind="' + kind + '"></ul>').join('')
    + '<p class="hh-empty hw-buy-none">No prices yet</p>' + upgradeLineHtml() + '</section>'
    + '<section class="hw-pane" data-pane="sell">'
    /* the confirmation lies over the two presses, under the stuck tabs wherever the list is scrolled, and moves no row (QA pass 13: it pushed them 91 to
       147 px, so another stack's Sell stood under the cursor); the coach rings its Sell: data-coach-hook */
    + '<div class="hw-sell-ask"><div class="hw-confirm" role="alertdialog" aria-label="Confirm the sale"><p class="hw-confirm-q"></p><p class="hw-confirm-note"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="confirm-yes" data-coach-hook="sell-confirm"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="confirm-no">' + t('controls.cancel') + '</button></div></div></div>'
    + '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="sell-loot"></button><button type="button" class="hh-tool" data-hs-act="sell-spare" hidden></button></div><p class="hw-sell-note"></p>'
    + '<ul class="hw-ledger hw-sell-list"></ul><p class="hh-empty hw-sell-none">Nothing to sell</p></section>'
    + '<section class="hw-pane" data-pane="services">' + servicesPaneHtml() + '</section>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

function offerRow(ctx, o) {
  const qtys = QTYS_BY_KIND[o.kind] || QTYS;
  return element(ctx.doc, '<li class="hw-line" data-hs-act="line" data-item="' + esc(o.item) + '" data-hs-find="' + esc(o.item) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, o.item) + '</span>'
    + '<span class="hw-line-name"><b>' + esc(itemName(o.item)) + '</b><small></small></span>'
    + '<select class="hh-select hw-qty" data-hs-act="qty" data-offer="' + esc(o.offer) + '" aria-label="How many">' + qtys.map((n) => '<option value="' + n + '">' + n + '</option>').join('') + '</select>'
    + '<button type="button" class="hh-tool" data-hs-act="buy" data-offer="' + esc(o.offer) + '"></button></li>');
}

/* FOR YOUR GOLD (12-targets 26.5 SG-1): the account's next buy and the next hunting block the purse holds, above the gear, each with Show
   (a goto.js link: it opens where the buy is made and sends nothing). Nothing until the server's prices and purse are read; Show is off while
   an intent is out, as every press here is. */
function patchGoals(root, st, ctx) {
  const goals = st.shop ? shopGoalsOf(st.cs, upgradeOf(st.cs)) : [];
  cls(root.querySelector('.hw-goal-head'), 'is-on', goals.length > 0);
  rows(root.querySelector('.hw-goal'), goals, {
    key: (g) => g.kind,
    /* its own row class (windows.css .hw-goal-row), never .hw-line: the gear, tool and seed lists' rows stay the Shop's offers alone */
    build: (g) => element(ctx.doc, '<li class="hw-goal-row" data-goal="' + esc(g.kind) + '"><span class="hw-ico"></span><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool">' + esc(t('controls.show')) + '</button></li>'),
    patch: (li, g) => {
      const ico = li.querySelector('.hw-ico'), want = g.icon ? 'item:' + g.icon : 'glyph:' + (g.glyph || 'uiChest');
      if (ico.getAttribute('data-ico') !== want) {
        ico.setAttribute('data-ico', want);
        ico.innerHTML = g.icon ? itemIconHtml(ctx.glyphs, g.icon) : '<span class="hh-icon is-glyph">' + glyphSvg(ctx.glyphs, g.glyph || 'uiChest') + '</span>';
      }
      text(li.querySelector('b'), g.title);
      text(li.querySelector('small'), g.words);
      const b = li.querySelector('button');
      attr(b, 'data-hs-goto', gotoKey(targetOf(g.place)));
      prop(b, 'disabled', st.sc.pending);
    },
  });
}

function patchBuy(root, st, ctx) {
  patchGoals(root, st, ctx);
  /* The server's offers as the session reads them: gear and tools (item-sections.js shopOf drops any other kind),
     each kind under its own heading, in the server's order. */
  const offers = st.shop ? st.shop.offers : [];
  for (const [kind] of BUY_GROUPS) {
    const mine = offers.filter((o) => o.kind === kind);
    for (const el of root.querySelectorAll('.hw-buy-head[data-kind="' + kind + '"], .hw-buy-note[data-kind="' + kind + '"]')) cls(el, 'is-on', mine.length > 0);
    rows(root.querySelector('.hw-buy-list[data-kind="' + kind + '"]'), mine, {
      key: (o) => o.offer,
      build: (o) => offerRow(ctx, o),
      patch: (li, o) => {
        const n = st.sc.qty[o.offer] || 1;
        /* Held shut by the server (its `needs`) or short of the server's gold: Buy is off and the row says why (say-why, buyFacts). */
        const { need, short, why } = buyFacts(o, n, st.gold);
        /* A tool says what it buys (panel 2026-11-01: the Shop listed them with no benefit). */
        const does = toolEffect(o.item);
        /* "0 in the bag" is said only when it is not 0 (first-30 play 2026-11-12: it wrapped every new hero's row to three lines) */
        const held = st.qty.get(o.item) || 0;
        /* what this hero cannot wear yet, on the row: buying it is still allowed */
        const mine = rowNeed(st.cs, o.item);
        text(li.querySelector('small'), gold(o.price) + ' each' + (held ? ', ' + whole(held) + ' in the bag' : '') + (does ? ', ' + does + ' in bag' : '') + (need ? ', ' + need : '') + (!need && mine ? ', ' + mine : '')
          + (short ? ', need ' + gold(short) + ' more' : ''));
        prop(li.querySelector('select'), 'value', String(n));
        const b = li.querySelector('[data-hs-act="buy"]');
        text(b, 'Buy ' + n + ' for ' + gold(o.price * n));
        prop(b, 'disabled', st.sc.pending || !!need || short > 0);
        attr(b, 'data-off-why', why);
      },
    });
  }
  cls(root.querySelector('.hw-buy-none'), 'is-on', !offers.length);
  /* Right after a gear purchase: put on what is now better, without four menus (designer, gold-sinks 2026-10-22). */
  patchUpgradeLine(root, st.sc.wear ? upgradeOf(st.cs) : { picks: [] }, st.sc.wear, st.sc.pending,
    { locked: gearLockWhy(st.cs, 'upgrades'), msg: st.sc.msgAt === 'upgrade' ? st.sc.msg : '' });
}

/* Sell spare gear, as its button shows and sends it: what Equip upgrades would put on stays (upgrade-line.js upgradeOf, the same plan). */
function spareOf(cs, items, rules, shop) {
  return { ...spareSale(items, equipmentOf(cs) || {}, rules, shop, { wanted: upgradeWanted(upgradeOf(cs)), isRare: isRareOnly }), spare: true };
}
/* What Sell all junk leaves out and why, so its price and the list under it add up (say-why). */
function sellNote(plan, kept, spare) {
  const parts = [];
  /* each part a label of its own, joined by a dot (audit 2026-11-18 A14: "Keeps worn, higher-tier and Rare pieces Keeps 8 Material stacks" ran on) */
  if (spare.lines.length) parts.push(t('shop.spare_keeps'));
  if (kept.ids.length) parts.push(t('shop.junk_keeps', { count: kept.ids.length, worth: gold(kept.worth) }));
  if (plan.capped) parts.push(t('shop.sale_cap', { n: whole(sellQty(Infinity)) }));
  return parts.join(' · ');
}

function patchSell(root, st, ctx) {
  const sc = st.sc;
  const locked = st.rules ? st.rules.locked : new Set();
  const bids = st.shop ? st.shop.bids : new Map();
  const needs = upgradeNeeds(homeOf(st.cs), chestsOf(st.cs));
  const plan = lootSale(st.items, st.rules, st.shop, needs);
  const kept = lootKept(st.items, st.rules, st.shop, needs);
  const keptLoot = new Set(kept.ids);
  const spare = spareOf(st.cs, st.items, st.rules, st.shop);
  const spares = new Set(spare.lines.map((l) => l.item));
  const list = st.items.filter((r) => bids.has(r.id)).sort((a, b) => (kindOf(b.id) === 'junk') - (kindOf(a.id) === 'junk') || bids.get(b.id) * b.qty - bids.get(a.id) * a.qty);
  rows(root.querySelector('.hw-sell-list'), list, {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, '<li class="hw-line" data-hs-act="line" data-item="' + esc(r.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, r.id) + '</span>'
      + '<span class="hw-line-name"><b>' + esc(itemName(r.id)) + '</b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="sell" data-item="' + esc(r.id) + '"></button></li>'),
    patch: (li, r) => {
      const isLocked = locked.has(r.id);
      text(li.querySelector('small'), withNeed(st.cs, r.id, '×' + whole(r.qty) + ', ' + gold(bids.get(r.id)) + ' each' + (isLocked ? ', locked' : keptLoot.has(r.id) ? ' · ' + t('shop.junk_keeps_it') : spares.has(r.id) ? ', spare' : '')));
      const b = li.querySelector('button');
      /* One sale takes up to the server's limit of a stack: a bigger stack's button says how many, so its price adds up. */
      const take = sellQty(r.qty);
      text(b, isLocked ? 'Locked' : 'Sell ' + (take < r.qty ? whole(take) + ' ' : '') + 'for ' + gold(bids.get(r.id) * take));
      prop(b, 'disabled', sc.pending || isLocked);
    },
  });
  cls(root.querySelector('.hw-sell-none'), 'is-on', !list.length);
  const lb = root.querySelector('[data-hs-act="sell-loot"]');
  text(lb, plan.lines.length ? t('shop.sell_junk_for', { total: gold(plan.total) }) : t('shop.sell_junk'));
  prop(lb, 'disabled', sc.pending || !plan.lines.length);
  const sb = root.querySelector('[data-hs-act="sell-spare"]');
  prop(sb, 'hidden', !spare.lines.length);
  text(sb, spare.lines.length ? 'Sell spare gear for ' + gold(spare.total) : '');
  prop(sb, 'disabled', sc.pending);
  text(root.querySelector('.hw-sell-note'), sellNote(plan, kept, spare));
  /* a sale that moved (a stack sold or spent elsewhere, another bid) is asked again (armed-ask.js) */
  if (sc.confirm && !sc.pending && saleMoved(sc.confirm, st.items, bids)) sc.confirm = null;
  const cf = root.querySelector('[data-pane="sell"] .hw-confirm');
  const opening = !!sc.confirm && !cf.classList.contains('is-on');
  cls(cf, 'is-on', !!sc.confirm);
  /* a confirmation that opens below the window's fold is brought into view inside it, once, as it opens */
  if (opening) revealInWindow(cf);
  if (sc.confirm) {
    const p = sc.confirm;
    text(cf.querySelector('.hw-confirm-q'), p.lines.length === 1 ? 'Sell ' + itemName(p.lines[0].item) + ' ×' + whole(p.lines[0].qty) + '?' : 'Sell ' + p.lines.length + ' stacks?');
    text(cf.querySelector('.hw-confirm-note'), [p.spare ? '' : rareSaleWords(p.lines), p.kept.length ? p.kept.length + (p.kept.length === 1 ? ' locked stack is' : ' locked stacks are') + ' kept.' : '', p.more ? t('bag.confirm_remaining', { count: p.more }) : ''].filter(Boolean).join(' '));
    const yes = cf.querySelector('[data-hs-act="confirm-yes"]');
    text(yes, 'Sell for ' + gold(p.total));
    prop(yes, 'disabled', sc.pending);
  }
}

renderShop.patch = function patchShop(body, ctx) {
  const cs = ctx.character;
  const items = bagOf(cs) || [];
  const st = { cs, sc: scratchOf(cs), shop: shopOf(cs), rules: rulesOf(cs), items, gold: goldOf(cs), qty: new Map(items.map((r) => [r.id, r.qty])) };
  /* a press that asked for a tab (R: Services; the coach's next step) shows it */
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('shop') : null;
  if (want && TABS.some(([id]) => id === want) && want !== st.sc.tab) { st.sc.tab = want; leaveAsks('shop'); st.sc.msg = ''; st.sc.msgAt = null; st.sc.wear = false; }
  const root = body.querySelector('.hw-shop');
  for (const b of root.querySelectorAll('.hw-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === st.sc.tab));
  for (const p of root.querySelectorAll('.hw-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === st.sc.tab);
  text(root.querySelector('.hw-gold'), 'Gold: ' + gold(st.gold));
  text(root.querySelector('.hw-shop-note'), st.shop ? '' : 'Loading prices…');
  if (st.sc.tab === 'buy') patchBuy(root, st, ctx);
  else if (st.sc.tab === 'sell') patchSell(root, st, ctx);
  else patchServicesPane(root, ctx);
  /* the Shop's OWN line, a child of .hw-shop: the Services pane above it has its own (services.js), and a plain
     querySelector found that one first, so a Buy/Sell answer was written into the hidden pane and every Shop repaint
     wiped the Services refusal (v0.2.46 run 40171591445, IP-3) */
  text(root.querySelector(':scope > .hh-intent-msg'), st.sc.msgAt ? '' : st.sc.msg);   // an Equip upgrades press says it on its line
  cls(root, 'is-pending', st.sc.pending);
};

/* pointerdown: a browser sends no click from a disabled button, but its pointerdown still reaches it (Chromium, probed 2026-11-29) */
renderShop.events = Object.freeze(['mouseover', 'mouseout', 'pointerdown']);

/* ONE BUY, at the price the Shop shows now; a Buy another row's press held while it was out (`sc.nextBuy`) goes once it is answered, or says why
   it cannot (the row's own why, read again then). Nothing is ever bought twice by one press: one held press, a newer one in its place. */
function buyOffer(cs, sc, repaint, offer) {
  const shop = shopOf(cs), o = shop ? shop.offers.find((x) => x.offer === offer) : null;
  sc.wear = false;
  sc.msgAt = null;
  if (!o) return;
  const n = sc.qty[offer] || 1, off = buyFacts(o, n, goldOf(cs));
  if (off.off) { sayOff(sc, repaint, off.why); return; }
  sc.buying = offer;
  runIntent(sc, repaint, () => cs.edgeIntent('shop_buy', { offer, qty: n, shown: o.price }), 'Buying…',
    (r) => { sc.wear = !!o && o.kind === 'gear'; return r && Number.isSafeInteger(r.paid) ? 'Paid ' + gold(Math.abs(r.paid)) + '.' : 'Bought.'; })
    .then(() => {
      sc.buying = null;
      const next = sc.nextBuy;
      sc.nextBuy = null;
      if (next) buyOffer(cs, sc, repaint, next);
    });
}

renderShop.act = function actShop(ctx, body, action, ev, el) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => renderShop.patch(body, ctx);
  const shop = shopOf(cs);
  if (ev.type === 'mouseover' && action === 'line') {
    const id = el.getAttribute('data-item');
    const bag = bagOf(cs) || [];
    const have = bag.find((r) => r.id === id);
    showTip(ctx.doc, el, id, { qty: have ? have.qty : 0, bid: shop ? (shop.bids.has(id) ? shop.bids.get(id) : null) : undefined, offers: shop ? shop.offers : null, ground: heroGroundOf(cs) });
    return false;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  /* A PRESS ON A BUY THAT IS OFF (breaker BR3 2026-11-29: the last "Paid 1,500 gp." stood over a press that bought nothing): its why,
     the row's own ("Need 187 gp more", "Requires Farming 11"), replaces the Shop's line. Nothing is sent. */
  if (ev.type === 'pointerdown') {
    const why = action === 'buy' && el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null;
    if (why) { sc.msgAt = null; sayOff(sc, repaint, why); }
    /* ANOTHER ROW'S BUY WHILE ONE IS OUT (QA pass 16 B: a second Buy a second after the first bought nothing and said nothing): it waits for
       that answer, then goes at the Shop's price then (buyOffer). Its row is off only for the press out; the same row's second press is the
       rest of a double-click (press-ack.js), never a second purchase. */
    else if (action === 'buy' && el.disabled && sc.buying && !el.getAttribute('data-off-why') && el.getAttribute('data-offer') !== sc.buying) sc.nextBuy = el.getAttribute('data-offer');
    return false;
  }
  if (ev.type === 'change') {
    if (action === 'qty') { sc.qty[el.getAttribute('data-offer')] = Number(el.value) || 1; repaint(); }
    return false;
  }
  if (ev.type !== 'click') return false;
  if (sc.tab === 'services' && actServicesPane(ctx, body, action, ev, el)) return true;
  /* A tab opens at its top: the Buy list's scroll carried over and laid Sell all junk, ringed, behind the stuck tabs on a phone (door panel 2026-11-04).
     On a phone the shown pane is the box that scrolls (windows.css), so the panes go back to their tops too. */
  if (action === 'tab') { sc.tab = el.getAttribute('data-tab'); leaveAsks('shop'); sc.msg = ''; sc.msgAt = null; sc.wear = false; body.scrollTop = 0; for (const p of body.querySelectorAll('.hw-pane')) p.scrollTop = 0; repaint(); return true; }
  if (action === 'buy') { buyOffer(cs, sc, repaint, el.getAttribute('data-offer')); return true; }
  if (action === 'equip-upgrades') { equipUpgrades(cs, sc, repaint, upgradeOf(cs), ctx.account); return true; }
  if (action === 'sell' || action === 'sell-loot' || action === 'sell-spare') {
    const items = bagOf(cs) || [];
    const rules = rulesOf(cs);
    const plan = action === 'sell' ? sellPlan(items, [el.getAttribute('data-item')], { locked: rules ? rules.locked : null, bids: shop ? shop.bids : null })
      : action === 'sell-spare' ? spareOf(cs, items, rules, shop)
        : lootSale(items, rules, shop, upgradeNeeds(homeOf(cs), chestsOf(cs)));
    sc.confirm = plan.lines.length ? plan : null;
    repaint();
    return true;
  }
  if (action === 'confirm-no') { sc.confirm = null; repaint(); return true; }
  if (action === 'confirm-yes' && sc.confirm) {
    if (saleMoved(sc.confirm, bagOf(cs) || [], shop ? shop.bids : null)) { sc.confirm = null; repaint(); return true; }
    const lines = sc.confirm.lines;
    sc.confirm = null;
    sc.msgAt = null;
    runIntent(sc, repaint, () => cs.edgeIntent('vendor_sell_many', { lines }), 'Selling…',
      (r) => (r && Number.isSafeInteger(r.paid) ? 'The shop paid ' + gold(r.paid) + '.' : 'Sold.'));
    return true;
  }
  return false;
};
