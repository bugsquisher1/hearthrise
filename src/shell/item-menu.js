// ════════════════════════════════════════════════════════════════════════
// src/shell/item-menu.js — THE RIGHT-CLICK MENU OF AN ITEM ITS OWN WINDOW HAS NO MENU FOR (Tyler 2026-12-26: a right-click does something or nothing,
// the same everywhere): the Shop, the Market, the Hunt Report, Loadouts, Work, the Bestiary, a link in Chat. The Inventory and Storage have their own.
//
//   openItemMenu(ctx, ev)       the menu for the item under the press, if one is there (data-item, data-it, or a Rare of the account's by data-piece or the Shop's data-good):
//                                 Item Details      a thing this hero holds or wears, open in the Inventory (?ui=iron)
//                                 Link in Chat      a plain item
//                               Nothing to offer: no menu. watch-doors.js fetches this file on the first press no window took.
// Display only: it opens windows and writes the chat draft; it sends nothing.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/details.js';
import { ITEMS } from '../data/items.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { bagOf, equipmentOf } from '../session/item-sections.js';
import { freePiecesOf, piecesOf, wornPieceOf } from '../session/piece-sections.js';
import { nameWithTraits, standingWord } from './piece-words.js';
import { itemName } from './widgets/bits.js';
import { closeFloatMenu, openFloatMenu } from './windows/float-menu.js';
import { scratchOf } from './windows/inventory/state.js';
import { hideTip } from './windows/item-tip.js';

/* where this hero has it, as Item Details opens on it (inventory/item-facts.js subjectOf), or null */
function heldAs(cs, id, piece) {
  const eq = equipmentOf(cs) || {}, slot = Object.keys(eq).find((s) => (piece ? (wornPieceOf(cs, s) || {}).id === piece.id : eq[s] === id && !wornPieceOf(cs, s)));
  if (piece) return freePiecesOf(cs).some((p) => p.id === piece.id) ? { piece: piece.id } : slot ? { worn: slot } : null;
  return (bagOf(cs) || []).some((r) => r.id === id && r.qty > 0) ? { cursor: id, look: id } : slot ? { worn: slot } : null;
}

export function openItemMenu(ctx, ev) {
  const el = ev.target.closest('[data-item],[data-piece],[data-it]');
  if (!el) return;
  const cs = ctx.character, at = (k) => el.getAttribute(k), rare = at('data-piece') || (/^piece:(.+)/.exec(at('data-good') || '') || [])[1], own = rare ? ((piecesOf(cs) || {}).pieces || []).find((p) => p.id === rare) || null : null, id = own ? own.base : at('data-item') || at('data-it');
  if (!cs || !ITEMS[id] || el.matches('.iv-item')) return;
  const held = uiIron(ctx.doc) ? heldAs(cs, id, own) : null, social = ctx.account && ctx.account.social;
  const entry = (act, label) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + act + '">' + esc(label) + '</button>';
  const html = (held ? entry('look', t('details.title')) : '') + (social && !rare ? entry('link', t('details.link')) : '');
  if (!html) return;
  const title = own ? standingWord(own) + ' ' + nameWithTraits(own) : itemName(id);
  hideTip(ctx.doc);
  openFloatMenu(ctx.doc, '<b class="hw-menu-title">' + esc(title) + '</b>' + html, { x: ev.clientX, y: ev.clientY }, {
    label: title, alive: () => el.isConnected, onClose: () => {},
    onAct: (act) => {
      closeFloatMenu(ctx.doc);
      if (act === 'link') { if (social.chat.addLink(id)) ctx.show('chat'); }
      else {
        ctx.show('inventory');
        Object.assign(scratchOf(cs), { tab: 'bag', query: '', slot: null, piece: null, worn: null, cursor: null, look: null, ask: null, menu: null, picking: false }, held);
        ctx.refresh('inventory');
      }
    },
  });
}
