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
//   Sell    the account's free Rares first (fast-forward round 3: the tab listed only
//           stacks, so a found Trait or Signature piece could not be sold here): each
//           at the server's own price (the `pieces` section's `sell`, what the card
//           says), off with the why when the store buys none or the day's sales are
//           spent; its confirmation names the piece, then ONE `hr_piece_sell` at that
//           price (src/session/piece-intents.js). Then every unlocked bag stack the
//           shop bids on, loot first, one Sell per
//           line and "Sell all junk" — each a confirmation with the total, then
//           ONE `vendor_sell_many`. A town good sells up to what the store's day
//           still pays for (sellFacts). Locked stacks are listed as kept. The
//           confirmation stands right under Sell all junk and is brought into view
//           inside the window as it opens (board 2026-10-25 #6: below the fold at
//           1350x862 it looked as if the press did nothing).
//   Wardrobe  the shop looks on two shelves, each with its state for this hero, a turning preview, Equip and, only while the
//           server's Crowns store is open, Keep for its Crowns (./wardrobe.js, loaded on the tab's first open; the wardrobe calls of
//           2026-12-14). A look is equipped only by a hero whose role it has a version for (1265-outfit-versions.sql).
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
import { shopOf, bagOf, rulesOf, goldOf } from '../../session/item-sections.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold, listWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemIconHtml, itemName, glyphSvg } from '../widgets/bits.js';
import { shopGoalsOf } from '../next-buy.js';
import { wearInputOf, weightOf } from '../../core/upgrade-pick.js';
import { bandedArmorFrom } from '../../data/banded-armor.js';
import { ITEMS } from '../../data/items.js';
import { outfitHeroes, outfitPlan, outfitPress, outfitWords } from '../party-outfit.js';
import { targetOf, gotoKey } from '../goto.js';
import { kindOf, sellPlan, saleTerms, lootSale, lootKept, sellQty, upgradeNeeds, saleMoved } from '../bag-model.js';
import { spareOf as spareGear } from '../loot-for.js';
import { homeOf, chestsOf } from '../../session/home-sections.js';
import { toolEffect, rareSaleWords } from '../item-lore.js';
import { runIntent, offerNeedWords, storeWords, sayOff } from '../intent-words.js';
import { showTip, hideTip } from './item-tip.js';
import { upgradeOf, upgradeLineHtml, patchUpgradeLine, equipUpgrades } from '../widgets/upgrade-line.js';
import { gearLockWhy, rowNeed, withNeed } from '../gear-gate.js';
import { revealInWindow } from '../widgets/bits.js';
import { servicesPaneHtml, patchServicesPane, actServicesPane } from './services.js';
import { t } from '../../render/player-text.js';
import { heroGroundOf } from '../widgets/first-target.js';
import { holdAsks, leaveAsks } from '../armed-ask.js';
import { moreHtml, showMore } from '../more.js';
import { piecesOf, freePiecesOf } from '../../session/piece-sections.js';
import { sellPiece } from '../../session/piece-intents.js';
import { pieceName, traitWords, standingWord, nameWithTraits } from '../piece-words.js';
import { paneDoor } from '../window-door.js';
import { uiIron } from '../../render/ui-skin.js';

/* the Wardrobe tab, loaded the first time it is shown (./wardrobe.js; the town's boot path stays as it was) */
const WARDROBE = paneDoor(new URL('./wardrobe.js', import.meta.url).href + new URL(import.meta.url).search);

const TABS = Object.freeze([['buy', t('controls.buy')], ['sell', t('controls.sell')], ['wardrobe', t('shop.wd_tab')], ['services', t('town.services')]]);
const QTYS = Object.freeze([1, 5, 10, 25, 50, 100]);
/* The Buy tab's lists, by the server's offer kind: [kind, heading, a line under it]. No list carries a standing line (CLAUDE.md §11: the
   heading says it). The Shop sells a seed only to a hero the field would let plant it (1089-shop-seed-gate.sql, audit 2026-11-29 R-14). */
const BUY_GROUPS = Object.freeze([
  ['gear', t('town.gear'), ''],
  ['tool', t('town.tools'), ''],
  ['seed', t('town.seeds'), ''],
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
  return { need, short, off: !!need || short > 0, why: need || (short ? t('town.need_more', { short: gold(short) }) : null) };
}
/** A bag stack's Sell press: its words, whether it is off, and the why of a spent day. One sale takes up to the server's limit of a stack, and of a
    town good what the store's day still pays for (sellPlan): a bigger stack's press says how many, so its price adds up. */
export function sellFacts(r, locked, shop) {
  if (locked) return { words: t('town.locked_2'), off: true, why: null };
  const one = sellPlan([r], [r.id], saleTerms(null, shop)), take = one.lines.length ? one.lines[0].qty : 0, day = storeWords(shop && shop.store);
  if (!take) return { words: day, off: true, why: day };
  return { words: t('town.sell_for', { whole: take < r.qty ? whole(take) + ' ' : '', bids: gold(one.total) }), off: false, why: null };
}
/* THE SHELVES of the new interface (?ui=iron): the gear in three, by what it is (src/data/items.js `type`), then tools and seeds. [shelf, its tab]. */
const SHELVES = Object.freeze([['weapon', t('shop.shelf_weapons')], ['armor', t('shop.shelf_armor')], ['jewelry', t('shop.shelf_jewelry')], ['tool', t('town.tools')], ['seed', t('town.seeds')]]);
/** The shelf an offer stands on. Pure. */
export const shelfOf = (o) => (o.kind !== 'gear' ? o.kind : (ITEMS[o.item] || {}).type === 'jewelry' ? 'jewelry' : (ITEMS[o.item] || {}).type === 'armor' ? 'armor' : 'weapon');
/* A piece of gear is bought one or two at a time (two rings); tools by the stack. */
const QTYS_BY_KIND = Object.freeze({ gear: Object.freeze([1, 2]) });
const SCRATCH = new WeakMap();
/** The window's display scratch per CharacterSession (its tab, counts picked, the confirmation, the press out, the line). */
export const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('shop', { tab: 'buy', qty: {}, shelf: 'weapon', qtyAll: {}, confirm: null, pending: false, msg: '', msgAt: null, wear: false, wearing: null }, { confirm: null }); SCRATCH.set(cs, s); } return s; };

/** The skeleton (built once per opening). */
export function renderShop() {
  return '<div class="hw-shop">'
    + '<div class="hw-tabs" role="tablist">' + TABS.map(([id, l], i) => '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="' + id + '" aria-selected="' + (i === 0) + '">' + esc(l) + '</button>').join('') + '</div>'
    + '<p class="hw-cap"><span class="hw-gold"></span><span class="hw-shop-note"></span></p>'
    + '<section class="hw-pane" data-pane="buy">'
    + '<h3 class="hw-ledger-head hw-goal-head">' + esc(t('shop.goal_head')) + '</h3><ul class="hw-ledger hw-goal" aria-label="' + esc(t('shop.goal_head')) + '"></ul>'
    /* the new interface (?ui=iron): one shelf at a time, the quantity picked once for it, the price in one column (critic 2026-12-21 P2-5) */
    + '<div class="hw-shelves" role="tablist" hidden>' + SHELVES.map(([shelf, head]) => '<button type="button" role="tab" class="hw-cat hw-shelf" data-hs-act="shelf" data-kind="' + shelf + '">'
      + esc(head) + ' <small></small></button>').join('') + '</div>'
    + '<div class="hw-qtybar" hidden><span class="hw-qtybar-l">' + esc(t('town.how_many')) + '</span><span class="hw-qtybar-n"></span></div>'
    + '<p class="hw-buy-cols" hidden><span>' + esc(t('shop.col_item')) + '</span><span>' + esc(t('shop.col_each')) + '</span></p>'
    + BUY_GROUPS.map(([kind, head, note]) => '<h3 class="hw-ledger-head hw-buy-head" data-kind="' + kind + '">' + esc(head) + '</h3>'
      + (note ? '<p class="hw-cap hw-buy-note" data-kind="' + kind + '">' + esc(note) + '</p>' : '')
      + '<ul class="hw-ledger hw-buy-list" data-kind="' + kind + '"></ul>').join('')
    + '<p class="hh-empty hw-buy-none">' + t('town.no_prices_yet') + '</p></section>'
    + '<section class="hw-pane" data-pane="sell">'
    /* the account's free Rares first, each its own sale (pieceSales); the bag's head stands only under them */
    + '<h3 class="hw-ledger-head hw-sell-pieces-head">' + esc(t('shop.pieces_head')) + '</h3><ul class="hw-ledger hw-sell-pieces" aria-label="' + esc(t('shop.pieces_head')) + '"></ul>'
    + '<h3 class="hw-ledger-head hw-sell-stacks-head">' + esc(t('shop.stacks_head')) + '</h3>'
    /* the confirmation lies over the two presses, under the stuck tabs wherever the list is scrolled, and moves no row (QA pass 13: it pushed them 91 to
       147 px, so another stack's Sell stood under the cursor); the coach rings its Sell: data-coach-hook */
    + '<div class="hw-sell-ask"><div class="hw-confirm" role="alertdialog" aria-label="' + t('town.confirm_the_sale') + '"><p class="hw-confirm-q"></p><p class="hw-confirm-note"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="confirm-yes" data-coach-hook="sell-confirm"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="confirm-no">' + t('controls.cancel') + '</button></div></div></div>'
    + '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="sell-loot"></button><button type="button" class="hh-tool" data-hs-act="sell-spare" hidden></button><p class="hs-note hw-sell-spare-say" hidden></p></div>' + moreHtml('<ul class="hw-sell-note"></ul>', 'hw-sell-more')
    + '<ul class="hw-ledger hw-sell-list"></ul><p class="hh-empty hw-sell-none">' + t('town.nothing_to_sell') + '</p></section>'
    + '<section class="hw-pane" data-pane="wardrobe">' + WARDROBE.html() + '</section>'
    + '<section class="hw-pane" data-pane="services">' + servicesPaneHtml() + '</section>'
    /* the answer, and right under it what the piece just bought would put on (beta audit 2026-12-18: Equip upgrades stood 1,300 px down the list) */
    + '<div class="hw-shop-foot"><p class="hh-intent-msg" role="status" aria-live="polite"></p>' + upgradeLineHtml() + '</div></div>';
}

function offerRow(ctx, o) {
  const qtys = QTYS_BY_KIND[o.kind] || QTYS;
  return element(ctx.doc, '<li class="hw-line" data-hs-act="line" data-item="' + esc(o.item) + '" data-hs-find="' + esc(o.item) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, o.item) + '</span>'
    + '<span class="hw-line-name"><b>' + esc(itemName(o.item)) + '</b><small></small></span>'
    + '<span class="hw-line-price" hidden></span><select class="hh-select hw-qty" data-hs-act="qty" data-offer="' + esc(o.offer) + '" aria-label="' + t('town.how_many') + '">' + qtys.map((n) => '<option value="' + n + '">' + n + '</option>').join('') + '</select>'
    + '<button type="button" class="hh-tool" data-hs-act="buy" data-offer="' + esc(o.offer) + '"></button></li>');
}

/* FOR YOUR GOLD (12-targets 26.5 SG-1): the account's next buy and the next hunting block the purse holds, above the gear, each with Show
   (a goto.js link: it opens where the buy is made and sends nothing). Nothing until the server's prices and purse are read; Show is off while
   an intent is out, as every press here is. */
function patchGoals(root, st, ctx) {
  /* the whole party's gear in one press stands first, in place of the viewed hero's next piece, which it buys too (playtest loop 4) */
  const all = st.shop ? outfitPlan(outfitHeroes(st.cs, ctx.peers && ctx.peers()), st.gold) : null;
  /** @type {any[]} */
  const party = all ? [{ kind: 'outfit', title: all.names.length > 1 ? t('shop.outfit_party') : t('shop.outfit_one'), words: outfitWords(all), icon: all.buys[0].id, all }] : [];
  const goals = party.concat((st.shop ? shopGoalsOf(st.cs, upgradeOf(st.cs)) : []).filter((g) => !all || g.kind !== 'gear'));
  cls(root.querySelector('.hw-goal-head'), 'is-on', goals.length > 0);
  rows(root.querySelector('.hw-goal'), goals, {
    key: (g) => g.kind,
    /* its own row class (windows.css .hw-goal-row), never .hw-line: the gear, tool and seed lists' rows stay the Shop's offers alone */
    build: (g) => element(ctx.doc, '<li class="hw-goal-row" data-goal="' + esc(g.kind) + '"><span class="hw-ico"></span><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool"' + (g.all ? ' data-hs-act="outfit"' : '') + '>' + esc(t('controls.show')) + '</button></li>'),
    patch: (li, g) => {
      const ico = li.querySelector('.hw-ico'), want = g.icon ? 'item:' + g.icon : 'glyph:' + (g.glyph || 'uiChest');
      if (ico.getAttribute('data-ico') !== want) {
        ico.setAttribute('data-ico', want);
        ico.innerHTML = g.icon ? itemIconHtml(ctx.glyphs, g.icon) : '<span class="hh-icon is-glyph">' + glyphSvg(ctx.glyphs, g.glyph || 'uiChest') + '</span>';
      }
      text(li.querySelector('b'), g.title);
      text(li.querySelector('small'), g.words);
      const b = li.querySelector('button');
      if (g.all) { text(b, t('shop.outfit_buy', { count: g.all.buys.length, price: gold(g.all.total) })); attr(b, 'title', g.all.title); } else attr(b, 'data-hs-goto', gotoKey(targetOf(g.place)));
      prop(b, 'disabled', st.sc.pending);
    },
  });
}

/** The gear list's offers for this hero: the banded armor (src/data/banded-armor.js) in three weights is three lists of six, so only the weight Equip
    upgrades would dress it in stands there (upgrade-pick.js preferredWeight), all three while the hero has none yet. Every other offer stays. Pure over the sections. */
export function shelfFor(cs, offers) {
  const weight = wearInputOf((k) => cs.read(k), cs.slot).prefer;
  return weight ? offers.filter((o) => bandedArmorFrom(o.item) === null || weightOf(ITEMS[o.item]) === weight) : offers;
}

function patchBuy(root, st, ctx) {
  patchGoals(root, st, ctx);
  /* The server's offers as the session reads them: gear and tools (item-sections.js shopOf drops any other kind),
     each kind under its own heading, in the server's order. */
  const offers = st.shop ? st.shop.offers : [];
  const iron = uiIron(ctx.doc), shelf = iron ? patchShelves(root, st, offers) : null;
  for (const [kind] of BUY_GROUPS) {
    const all = shelfFor(st.cs, offers.filter((o) => o.kind === kind)), mine = shelf ? all.filter((o) => shelfOf(o) === shelf) : all;
    prop(root.querySelector('.hw-buy-list[data-kind="' + kind + '"]'), 'hidden', !!shelf && !mine.length);
    if (shelf) for (const o of mine) st.sc.qty[o.offer] = qtyOf(st.sc, shelf);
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
        if (iron) { ironRow(li, o, n, { need, short, held, does, mine }); prop(li.querySelector('[data-hs-act="buy"]'), 'disabled', st.sc.pending || !!need || short > 0); attr(li.querySelector('[data-hs-act="buy"]'), 'data-off-why', why); return; }
        text(li.querySelector('small'), t('town.each', { price: gold(o.price), whole: held ? t('town.in_the_bag', { held: whole(held) }) : '', does: does ? t('town.in_bag', { does }) : '', need: need ? ', ' + need : '', mine: !need && mine ? ', ' + mine : '', gold: short ? t('town.need_more_2', { short: gold(short) }) : '' }));
        prop(li.querySelector('select'), 'value', String(n));
        const b = li.querySelector('[data-hs-act="buy"]');
        text(b, t('town.buy_for_2', { n, price: gold(o.price * n) }));
        prop(b, 'disabled', st.sc.pending || !!need || short > 0);
        attr(b, 'data-off-why', why);
      },
    });
  }
  cls(root.querySelector('.hw-buy-none'), 'is-on', !offers.length);
}

/* THE SHELVES (?ui=iron): the kinds the Shop sells this hero, each a tab with its count; the shelf on show, its quantity picked once, the column heads.
   Returns the shelf on show. Display only: a Buy still sends the row's own offer at the count shown (buyOffer). */
const qtysOf = (shelf) => QTYS_BY_KIND[shelf === 'tool' || shelf === 'seed' ? shelf : 'gear'] || QTYS;
const qtyOf = (sc, shelf) => { const n = (sc.qtyAll || {})[shelf] || 1; return qtysOf(shelf).includes(n) ? n : 1; };
function patchShelves(root, st, offers) {
  const sc = st.sc, sold = shelfFor(st.cs, offers), count = new Map(SHELVES.map(([k]) => [k, sold.filter((o) => shelfOf(o) === k).length]));
  if (!count.get(sc.shelf)) sc.shelf = SHELVES.map(([k]) => k).find((k) => count.get(k)) || 'weapon';
  const bar = root.querySelector('.hw-shelves');
  prop(bar, 'hidden', !offers.length);
  for (const b of bar.querySelectorAll('.hw-shelf')) {
    const k = b.getAttribute('data-kind');
    prop(b, 'hidden', !count.get(k));
    attr(b, 'aria-selected', String(k === sc.shelf));
    text(b.querySelector('small'), whole(count.get(k) || 0));
  }
  const qb = root.querySelector('.hw-qtybar'), qtys = qtysOf(sc.shelf), n = qtyOf(sc, sc.shelf), sig = sc.shelf + ':' + qtys.join(',');
  prop(qb, 'hidden', !offers.length);
  const seg = qb.querySelector('.hw-qtybar-n');
  if (seg.getAttribute('data-sig') !== sig) {
    seg.innerHTML = qtys.map((q) => '<button type="button" class="hh-seg" data-hs-act="qtyall" data-n="' + q + '">' + q + '</button>').join('');
    seg.setAttribute('data-sig', sig);
  }
  for (const b of seg.querySelectorAll('.hh-seg')) { attr(b, 'aria-pressed', String(Number(b.getAttribute('data-n')) === n)); prop(b, 'disabled', sc.pending); }
  prop(root.querySelector('.hw-buy-cols'), 'hidden', !offers.length);
  return sc.shelf;
}
/* One offer under the new interface: what the bag holds and what holds the Buy shut as rows under the name, the price once in its column, and
   the Buy with the total only when the quantity is more than one (STYLE-GUIDE §2: a price on the button is not repeated beside it). */
function ironRow(li, o, n, f) {
  const parts = [f.held ? [t('shop.row_held', { n: whole(f.held) }), ''] : null, f.does ? [f.does, ''] : null,
    f.need ? [f.need, 'is-warn'] : f.mine ? [f.mine, 'is-warn'] : null, f.short ? [t('town.need_more', { short: gold(f.short) }), 'is-warn'] : null].filter(Boolean);
  const small = li.querySelector('small'), sig = JSON.stringify(parts);
  if (small.getAttribute('data-sig') !== sig) {
    small.innerHTML = parts.map(([w, c]) => '<span' + (c ? ' class="' + c + '"' : '') + '>' + esc(w) + '</span>').join('');
    small.setAttribute('data-sig', sig);
  }
  const price = li.querySelector('.hw-line-price');
  prop(price, 'hidden', false);
  text(price, gold(o.price));
  text(li.querySelector('[data-hs-act="buy"]'), n > 1 ? t('town.buy_for_2', { n, price: gold(o.price * n) }) : t('controls.buy'));
}

/* Sell spare gear, as its button shows and sends it: what Equip upgrades would put on, a sidegrade and a piece the hero grows into stay (../loot-for.js spareOf, the end card's own rule). */
function spareOf(ctx, items, rules, shop) {
  return { ...spareGear(ctx.character, items, rules, shop, ctx.peers && ctx.peers()), spare: true };
}
/* The spare sale's question names its pieces, so a piece kept for a hero not open here is seen before the yes (playtest 2026-12-18: "Sell 4 stacks?") */
export const spareNames = (lines) => (lines.length > 1 ? listWords(lines.map((l) => itemName(l.item)), 4) + '.' : '');
/* What Sell all junk leaves out and why, so its price and the list under it add up (say-why). */
function sellNote(plan, kept, spare) {
  const parts = [];
  /* a line each, behind Details (what Sell spare gear keeps is said beside its press, patchSell) */
  if (kept.ids.length) parts.push(t('shop.junk_keeps', { count: kept.ids.length }));
  if (plan.capped) parts.push(t('shop.sale_cap', { n: whole(sellQty(Infinity)) }));
  return parts;
}

/**
 * THE RARES THE STORE BUYS (1072-piece-verbs.sql hr_piece_sell; fast-forward round 3): the account's free pieces (no hero wears one, no
 * market holds one), newest first as the server sent them, each at the server's own `sell` (the price its card says and the Sell sends),
 * with the why its Sell is off: the store buys none, or the account's sales to the store today are spent (`sell_left`). Nothing here prices
 * or counts. `left`: the server's sales left today. Pure.
 * @returns {{ pieces: Array<{ piece: object, price: number|null, why: string|null }>, left: number }}
 */
export function pieceSales(cs) {
  const sec = piecesOf(cs);
  if (!sec) return { pieces: [], left: 0 };
  return { left: sec.sellLeft, pieces: freePiecesOf(cs).map((p) => ({ piece: p, price: p.sell,
    why: p.sell === null ? t('bag.piece_store_none') : sec.sellLeft <= 0 ? t('bag.piece_sales_spent') : null })) };
}

/** A Rare's line on the Sell tab: its Traits, then its item Level, said only above 0 (critic 2026-12-21 P2-5: a starter base read "Item Level 0"). Pure. */
export const pieceLine = (p) => [traitWords(p), p.il > 0 ? t('item.piece_item_level', { level: whole(p.il) }) : ''].filter(Boolean).join(' · ');

/* A piece's sale asked for that no longer stands as asked (sold, worn or listed elsewhere, or the server's price moved): asked again. */
const pieceMoved = (ask, sales) => { const s = sales.pieces.find((x) => x.piece.id === ask.piece); return !s || s.why !== null || s.price !== ask.total; };

function patchPieceSales(root, st, ctx, sales) {
  const sc = st.sc;
  cls(root.querySelector('.hw-sell-pieces-head'), 'is-on', sales.pieces.length > 0);
  rows(root.querySelector('.hw-sell-pieces'), sales.pieces, {
    key: (s) => s.piece.id,
    /* the piece in its frame (bits.js itemIconHtml reads the piece), its name and step, its Traits and where it was found */
    build: (s) => element(ctx.doc, '<li class="hw-line" data-hs-act="piece-line" data-item="' + esc(s.piece.base) + '" data-piece="' + esc(s.piece.id) + '">'
      + '<span class="hw-ico">' + itemIconHtml(ctx.glyphs, s.piece) + '</span><span class="hw-line-name"><b></b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="sell-piece" data-piece="' + esc(s.piece.id) + '"></button></li>'),
    patch: (li, s) => {
      text(li.querySelector('b'), standingWord(s.piece) + ' ' + pieceName(s.piece));
      /* its Traits and item Level, one short line (where it was found is its card's: a row of three lines crowded its Sell) */
      text(li.querySelector('small'), pieceLine(s.piece));
      const b = li.querySelector('button');
      /* off for a rule, the button says which (say-why SW-2), as the bag's own Sell does */
      text(b, s.why || t('shop.piece_sell_for', { gold: gold(s.price) }));
      prop(b, 'disabled', sc.pending || !!s.why);
      attr(b, 'data-off-why', s.why);
    },
  });
}

function patchSell(root, st, ctx) {
  const sc = st.sc;
  const sales = pieceSales(st.cs);
  patchPieceSales(root, st, ctx, sales);
  const locked = st.rules ? st.rules.locked : new Set();
  const bids = st.shop ? st.shop.bids : new Map();
  const needs = upgradeNeeds(homeOf(st.cs), chestsOf(st.cs));
  const plan = lootSale(st.items, st.rules, st.shop, needs);
  const kept = lootKept(st.items, st.rules, st.shop, needs);
  const spare = spareOf(ctx, st.items, st.rules, st.shop);
  const list = st.items.filter((r) => bids.has(r.id)).sort((a, b) => (kindOf(b.id) === 'junk') - (kindOf(a.id) === 'junk') || bids.get(b.id) * b.qty - bids.get(a.id) * a.qty);
  rows(root.querySelector('.hw-sell-list'), list, {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, '<li class="hw-line" data-hs-act="line" data-item="' + esc(r.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, r.id) + '</span>'
      + '<span class="hw-line-name"><b>' + esc(itemName(r.id)) + '</b><small></small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="sell" data-item="' + esc(r.id) + '"></button></li>'),
    patch: (li, r) => {
      const isLocked = locked.has(r.id);
      text(li.querySelector('small'), withNeed(st.cs, r.id, t('town.each_2', { qty: whole(r.qty), bids: gold(bids.get(r.id)), vt: isLocked ? t('town.locked') : '' })));
      const b = li.querySelector('button'), press = sellFacts(r, isLocked, st.shop);
      text(b, press.words);
      prop(b, 'disabled', sc.pending || press.off);
      attr(b, 'data-off-why', press.why);
    },
  });
  cls(root.querySelector('.hw-sell-none'), 'is-on', !list.length && !sales.pieces.length);
  /* the bag's own head stands only under the Rares, so a hero with none reads the tab as it always did */
  cls(root.querySelector('.hw-sell-stacks-head'), 'is-on', list.length > 0 && sales.pieces.length > 0);
  const lb = root.querySelector('[data-hs-act="sell-loot"]');
  text(lb, plan.lines.length ? t('shop.sell_junk_for', { total: gold(plan.total) }) : t('shop.sell_junk'));
  prop(lb, 'disabled', sc.pending || !plan.lines.length);
  /* nothing to sell that way: no dead press */
  prop(lb, 'hidden', !plan.lines.length);
  const sb = root.querySelector('[data-hs-act="sell-spare"]');
  prop(sb, 'hidden', !spare.lines.length);
  text(sb, spare.lines.length ? t('town.sell_spare_gear_for', { total: gold(spare.total) }) : '');
  prop(sb, 'disabled', sc.pending);
  /* what the press keeps, in one sentence beside it: a lone button over a fold said nothing (plain-words) */
  const say = root.querySelector('.hw-sell-spare-say');
  prop(say, 'hidden', !spare.lines.length);
  text(say, spare.lines.length ? t('shop.spare_keeps') : '');
  const notes = sellNote(plan, kept, spare);
  rows(root.querySelector('.hw-sell-note'), notes, { key: (n) => n, build: () => element(ctx.doc, '<li></li>'), patch: (li, n) => text(li, n) });
  showMore(root.querySelector('.hw-sell-more'), notes.length > 0);
  /* a sale that moved (a stack sold or spent elsewhere, another bid) is asked again (armed-ask.js) */
  if (sc.confirm && !sc.pending && (sc.confirm.piece ? pieceMoved(sc.confirm, sales) : saleMoved(sc.confirm, st.items, bids, st.shop ? st.shop.store : null))) sc.confirm = null;
  const cf = root.querySelector('[data-pane="sell"] .hw-confirm');
  const opening = !!sc.confirm && !cf.classList.contains('is-on');
  cls(cf, 'is-on', !!sc.confirm);
  /* a confirmation that opens below the window's fold is brought into view inside it, once, as it opens */
  if (opening) revealInWindow(cf);
  /* A RARE'S SALE names the piece, its Traits with it, and the store's sales left today (the server's) */
  const asked = sc.confirm && sc.confirm.piece ? sales.pieces.find((x) => x.piece.id === sc.confirm.piece) : null;
  if (asked) {
    const s = asked;
    text(cf.querySelector('.hw-confirm-q'), t('shop.piece_sell_q', { name: standingWord(s.piece) + ' ' + nameWithTraits(s.piece) }));
    text(cf.querySelector('.hw-confirm-note'), t('shop.piece_sales_left', { n: whole(sales.left) }));
    const yes = cf.querySelector('[data-hs-act="confirm-yes"]');
    text(yes, t('shop.piece_sell_for', { gold: gold(sc.confirm.total) }));
    prop(yes, 'disabled', sc.pending);
  } else if (sc.confirm && !sc.confirm.piece) {
    const p = sc.confirm;
    text(cf.querySelector('.hw-confirm-q'), p.lines.length === 1 ? t('town.sell', { item: itemName(p.lines[0].item), qty: whole(p.lines[0].qty) }) : t('town.sell_stacks', { lines: p.lines.length }));
    text(cf.querySelector('.hw-confirm-note'), [p.spare ? spareNames(p.lines) : rareSaleWords(p.lines), p.kept.length ? t('town.locked_stacks_are_kept', { count: p.kept.length, kept: p.kept.length }) : '', p.more ? t('bag.confirm_remaining', { count: p.more }) : '', p.short.length ? storeWords(st.shop && st.shop.store) : ''].filter(Boolean).join(' '));
    const yes = cf.querySelector('[data-hs-act="confirm-yes"]');
    text(yes, t('town.sell_for_2', { total: gold(p.total) }));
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
  text(root.querySelector('.hw-gold'), t('town.purse', { gold: gold(st.gold) }));
  text(root.querySelector('.hw-shop-note'), st.shop ? '' : t('town.loading_prices'));
  if (st.sc.tab === 'buy') patchBuy(root, st, ctx);
  else if (st.sc.tab === 'sell') patchSell(root, st, ctx);
  else if (st.sc.tab === 'wardrobe') {
    const again = () => renderShop.patch(body, ctx);
    const w = WARDROBE.show(root.querySelector('.hw-pane[data-pane="wardrobe"]'), (m) => m.wardrobeHtml(), () => ctx.refresh('shop'));
    if (w) w.patchWardrobe(root.querySelector('.hw-pane[data-pane="wardrobe"]'), ctx, st.sc, again);
  }
  else patchServicesPane(root, ctx);
  /* the Shop's OWN line, in the Shop's foot: the Services pane above it has its own (services.js), and a plain
     querySelector found that one first, so a Buy/Sell answer was written into the hidden pane and every Shop repaint
     wiped the Services refusal (v0.2.46 run 40171591445, IP-3) */
  text(root.querySelector(':scope > .hw-shop-foot > .hh-intent-msg'), st.sc.msgAt ? '' : st.sc.msg);   // an Equip upgrades press says it on its line
  /* Right after a gear purchase: put on what is now better, without four menus (designer, gold-sinks 2026-10-22), on the Buy tab alone. */
  const wear = st.sc.wear && st.sc.tab === 'buy';
  patchUpgradeLine(root, wear ? upgradeOf(cs) : { picks: [] }, wear, st.sc.pending,
    { locked: gearLockWhy(cs, 'upgrades'), msg: st.sc.msgAt === 'upgrade' ? st.sc.msg : '' });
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
  runIntent(sc, repaint, () => cs.edgeIntent('shop_buy', { offer, qty: n, shown: o.price }), t('town.buying'),
    (r) => { sc.wear = !!o && o.kind === 'gear'; return r && Number.isSafeInteger(r.paid) ? t('town.paid', { math: gold(Math.abs(r.paid)) }) : t('town.bought'); })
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
  /* a Rare's card is the piece's own: its Traits or Signature, and the price its Sell sends (item-tip.js reads `piece`) */
  if (ev.type === 'mouseover' && action === 'piece-line') {
    const s = pieceSales(cs).pieces.find((x) => x.piece.id === el.getAttribute('data-piece'));
    if (s) showTip(ctx.doc, el, s.piece.base, { piece: s.piece, offers: shop ? shop.offers : null, ground: heroGroundOf(cs) });
    return false;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return false; }
  /* the Wardrobe's own presses (./wardrobe.js), once its part is drawn */
  const wardrobe = sc.tab === 'wardrobe' ? WARDROBE.shown(body.querySelector('.hw-pane[data-pane="wardrobe"]')) : null;
  if (wardrobe && wardrobe.actWardrobe(ctx, sc, action, ev, el, repaint)) return true;
  /* A PRESS ON A BUY THAT IS OFF (breaker BR3 2026-11-29: the last "Paid 1,500 gp." stood over a press that bought nothing): its why,
     the row's own ("Need 187 gp more", "Requires Farming 11"), replaces the Shop's line. Nothing is sent. */
  if (ev.type === 'pointerdown') {
    const why = (action === 'buy' || action === 'sell-piece') && el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null;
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
  /* the new interface's shelf and its one quantity (patchShelves): display state only, a Buy still sends its own row's count */
  if (action === 'shelf') { sc.shelf = el.getAttribute('data-kind'); body.scrollTop = 0; repaint(); return true; }
  if (action === 'qtyall') { sc.qtyAll = Object.assign({}, sc.qtyAll, { [sc.shelf]: Number(el.getAttribute('data-n')) || 1 }); repaint(); return true; }
  if (action === 'outfit') { const all = outfitPlan(outfitHeroes(cs, ctx.peers()), goldOf(cs)); sc.wear = false; sc.msgAt = null; if (all) outfitPress(ctx, cs, sc, repaint, all); return true; }
  if (action === 'buy') { buyOffer(cs, sc, repaint, el.getAttribute('data-offer')); return true; }
  if (action === 'equip-upgrades') { equipUpgrades(cs, sc, repaint, upgradeOf(cs), ctx.account); return true; }
  if (action === 'sell' || action === 'sell-loot' || action === 'sell-spare') {
    const items = bagOf(cs) || [];
    const rules = rulesOf(cs);
    const plan = action === 'sell' ? sellPlan(items, [el.getAttribute('data-item')], saleTerms(rules, shop))
      : action === 'sell-spare' ? spareOf(ctx, items, rules, shop)
        : lootSale(items, rules, shop, upgradeNeeds(homeOf(cs), chestsOf(cs)));
    sc.confirm = plan.lines.length ? plan : null;
    repaint();
    return true;
  }
  if (action === 'confirm-no') { sc.confirm = null; repaint(); return true; }
  /* A RARE: the press asks (the confirmation names the piece), the yes sends ONE hr_piece_sell at the price the server showed for it; the
     piece leaves the list only with the answer's envelope (rule 11). A sale that moved since it was asked is asked again. */
  if (action === 'sell-piece') {
    const s = pieceSales(cs).pieces.find((x) => x.piece.id === el.getAttribute('data-piece'));
    sc.confirm = s && !s.why ? { piece: s.piece.id, total: s.price } : null;
    repaint();
    return true;
  }
  if (action === 'confirm-yes' && sc.confirm && sc.confirm.piece) {
    const sales = pieceSales(cs), s = sales.pieces.find((x) => x.piece.id === sc.confirm.piece);
    if (pieceMoved(sc.confirm, sales)) { sc.confirm = null; repaint(); return true; }
    sc.confirm = null;
    sc.msgAt = null;
    runIntent(sc, repaint, () => sellPiece(ctx.account, cs, s.piece), t('bag.selling'), () => t('shop.piece_paid', { gold: gold(s.price) }), cs);
    return true;
  }
  if (action === 'confirm-yes' && sc.confirm) {
    if (saleMoved(sc.confirm, bagOf(cs) || [], shop ? shop.bids : null, shop ? shop.store : null)) { sc.confirm = null; repaint(); return true; }
    const lines = sc.confirm.lines;
    sc.confirm = null;
    sc.msgAt = null;
    runIntent(sc, repaint, () => cs.edgeIntent('vendor_sell_many', { lines }), t('town.selling'),
      (r) => (r && Number.isSafeInteger(r.paid) ? t('town.the_shop_paid', { paid: gold(r.paid) }) : t('town.sold')));
    return true;
  }
  return false;
};
