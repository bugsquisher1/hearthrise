// ════════════════════════════════════════════════════════════════════════
// src/shell/item-menu.js — THE RIGHT-CLICK MENU OF AN ITEM ITS OWN WINDOW HAS NO MENU FOR (Tyler 2026-12-26: a right-click does something or nothing,
// the same everywhere): the Shop, the Market, the Hunt Report, Loadouts, Work, the Bestiary, a link in Chat. The Inventory and Storage have their own.
//
//   openItemMenu(ctx, el, place)   the menu for what is under the press. Nothing to offer: no menu. watch-doors.js fetches this file on the first
//                           right-click no window took, or the first finger held on one.
//     an item (data-item, data-it, or a Rare of the account's by data-piece or the Shop's data-good):
//                             Buy, Sell         on the Shop's shelf and counter: picks it there, where its price and its own press are. No Sell on a locked item or one it doesn't buy
//                             Item Details      a thing this hero holds or wears, open in the Inventory (?ui=iron)
//                             List on Market    a stack in this hero's bag, or a Rare in hand
//                             View in Book      an item a creature drops (?ui=iron)
//                             Link in Chat      a plain item
//     a creature (data-monster) or a hunting ground (data-hunt), in a window: View in Book
// Display only: it opens windows and writes the chat draft; it sends nothing.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/carry.js';
import '../data/text/late/details.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { ITEMS } from '../data/items.js';
import { MONSTERS } from '../data/monsters.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { bagOf, equipmentOf, rulesOf } from '../session/item-sections.js';
import { freePiecesOf, piecesOf, wornPieceOf } from '../session/piece-sections.js';
import { targetOf } from './goto.js';
import { nameWithTraits, titleOf } from './piece-words.js';
import { itemName } from './widgets/bits.js';
import { library } from './windows/book-iron/model.js';
import { closeFloatMenu, openFloatMenu } from './windows/float-menu.js';
import { scratchOf } from './windows/inventory/state.js';
import { hideTip } from './windows/item-tip.js';
import { offerForSale, tradingShut } from './windows/market-door.js';

/* where this hero has it, as Item Details opens on it (inventory/item-facts.js subjectOf), or null */
function heldAs(cs, id, piece) {
  const eq = equipmentOf(cs) || {}, slot = Object.keys(eq).find((s) => (piece ? (wornPieceOf(cs, s) || {}).id === piece.id : eq[s] === id && !wornPieceOf(cs, s)));
  if (piece) return freePiecesOf(cs).some((p) => p.id === piece.id) ? { piece: piece.id } : slot ? { worn: slot } : null;
  return (bagOf(cs) || []).some((r) => r.id === id && r.qty > 0) ? { cursor: id, look: id } : slot ? { worn: slot } : null;
}

/* the Book's page on it, or null: the new interface's Book, and only what stands in it */
function pageOf(ctx, kind, id) {
  if (!uiIron(ctx.doc)) return null;
  const { sources, creatures, grounds } = library(), tab = { item: sources.has(id) && 'items', creature: creatures.has(id) && 'bestiary', ground: grounds.has(id) && 'grounds' }[kind];
  return tab ? targetOf({ kind: 'book', tab, find: id }) : null;
}

/* a stack in this hero's bag or a Rare in hand, as the Market's Sell page takes it, or null: closed, locked, elsewhere */
function saleOf(cs, held, own) {
  if (!held || held.worn || tradingShut(cs)) return null;
  if (own) return own.locked || own.stored ? null : { id: own.id, source: 'pieces' };
  const rules = rulesOf(cs);
  return rules && rules.locked.has(held.cursor) ? null : { id: held.cursor, source: 'bag' };
}

/* the item under the press: { title, list: [[words, run]] }, or null */
function itemEntries(ctx, el) {
  const cs = ctx.character, at = (k) => el.getAttribute(k), rare = at('data-piece') || (/^piece:(.+)/.exec(at('data-good') || '') || [])[1], own = rare ? ((piecesOf(cs) || {}).pieces || []).find((p) => p.id === rare) || null : null, id = own ? own.base : at('data-item') || at('data-it');
  if (!cs || !ITEMS[id] || el.matches('.iv-item')) return null;
  const held = heldAs(cs, id, own), social = ctx.account && ctx.account.social, act = at('data-hs-act'), sale = saleOf(cs, held, own), page = pageOf(ctx, 'item', id), list = [];
  const stall = el.closest('[data-hs-win="shop"]') && !el.disabled && !el.closest('.sp-lot.is-off') ? { ware: 'controls.buy', good: 'controls.sell' }[act] : null;
  if (stall) list.push([t(stall), () => { if (!el.matches('.is-sel, [aria-pressed="true"]')) el.click(); }]);
  if (held && uiIron(ctx.doc)) list.push([t('details.title'), () => {
    ctx.show('inventory');
    Object.assign(scratchOf(cs), { tab: 'bag', query: '', slot: null, piece: null, worn: null, cursor: null, look: null, ask: null, menu: null, picking: false }, held);
    ctx.refresh('inventory');
  }]);
  if (sale) list.push([t('bag.iv_market'), () => offerForSale(ctx, sale.id, sale.source)]);
  if (page) list.push([t('carry.book'), () => { ctx.wm.goTo(page.win, page); ctx.refresh(page.win); }]);
  if (social && !rare) list.push([t('details.link'), () => { if (social.chat.addLink(id)) ctx.show('chat'); }]);
  return { title: own ? titleOf(own, nameWithTraits(own)) : itemName(id), list };
}

function pageEntries(ctx, kind, id, name) {
  const page = pageOf(ctx, kind, id);
  return page ? { title: name, list: [[t('carry.book'), () => { ctx.wm.goTo(page.win, page); ctx.refresh(page.win); }]] } : null;
}

/* THE PRESS MAY HAVE BEEN DRAWN AGAIN: this file comes a moment after it, and the Shop's shelves are drawn anew with each answer. The one that stands there now is
   meant: held to the old one, the menu had no Buy. */
const SAYS = ['data-hs-act', 'data-offer', 'data-good', 'data-item', 'data-piece', 'data-it', 'data-monster', 'data-hunt'];
const standing = (doc, el) => (el.isConnected ? el : doc.querySelector(SAYS.filter((k) => el.hasAttribute(k)).map((k) => '[' + k + '="' + CSS.escape(el.getAttribute(k)) + '"]').join('')));

const menuOf = (ctx, el) => {
  const mon = el.getAttribute('data-monster'), hunt = el.getAttribute('data-hunt');
  return mon && MONSTERS[mon] ? pageEntries(ctx, 'creature', mon, MONSTERS[mon].name) : hunt && HUNT_INDEX[hunt] ? pageEntries(ctx, 'ground', hunt, HUNT_INDEX[hunt].name) : itemEntries(ctx, el);
};

export function openItemMenu(ctx, pressed, place) {
  let el = standing(ctx.doc, pressed);
  const m = el && menuOf(ctx, el);
  if (!m || !m.list.length) return;
  hideTip(ctx.doc);
  openFloatMenu(ctx.doc, '<b class="hw-menu-title">' + esc(m.title) + '</b>' + m.list.map(([words], i) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + i + '">' + esc(words) + '</button>').join(''), place, {
    label: m.title, alive: () => !!(el = el && standing(ctx.doc, el)), onClose: () => {},
    /* what stands there NOW answers the press: the Shop may have drawn its shelf again or sold the item since the menu opened (checker E, 2026-12-31) */
    onAct: (i) => {
      closeFloatMenu(ctx.doc);
      const now = el && standing(ctx.doc, el), same = now && (menuOf(ctx, now) || { list: [] }).list.find(([words]) => words === m.list[Number(i)][0]);
      if (same) same[1]();
    },
  });
}
