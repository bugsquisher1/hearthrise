// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/thing-menu.js — A RARE'S AND A WORN PIECE'S RIGHT-CLICK MENU (?ui=iron; Tyler 2026-12-26: a right-click does something
// or nothing, the same everywhere). A stack's is iron-menu.js.
//
//   asksMenu(action, ev, el)   is this event a right-click (or the keyboard's Menu key) on a Rare in the bag or on a filled equipment square?
//   openThingMenu(...)         its menu: Item Details' own presses (item-presses.js actsHtml), so an act has one name, one rule and one reason wherever it is
//                              pressed, then Item Details itself. A pick goes to `press` (item-acts.js), which opens the piece there and runs it.
// Display only: every act is Item Details' own, judged by the server.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { levelOf } from '../../../session/character-sections.js';
import { freePiecesOf, waitingPiecesOf, wornPieceOf } from '../../../session/piece-sections.js';
import { nameWithTraits, standingWord } from '../../piece-words.js';
import { outHunting } from '../../training-words.js';
import { itemName } from '../../widgets/bits.js';
import { closeFloatMenu, openFloatMenu } from '../float-menu.js';
import { hideTip } from '../item-tip.js';
import { copiesOf } from './rare-picks.js';
import { heroRows, isWorn } from './item-facts.js';
import { actsHtml, entryHtml } from './item-presses.js';

export const asksMenu = (action, ev, el) => (ev.type === 'contextmenu' || (ev.type === 'keydown' && ev.key === 'ContextMenu'))
  && (action === 'piece-open' || (action === 'slot' && el.matches('.hw-slot:not(.is-empty)')));

export function openThingMenu(ctx, st, action, ev, el, repaint, press) {
  const slot = action === 'slot' ? el.getAttribute('data-slot') : null, free = freePiecesOf(st.cs), piece = slot ? wornPieceOf(st.cs, slot) : free.find((p) => p.id === el.getAttribute('data-piece'));
  const id = slot ? st.eq[slot] : piece && piece.base;
  if (!id && waitingPiecesOf(st.cs).some((p) => p.id === el.getAttribute('data-piece'))) { press(ctx, { piece: el.getAttribute('data-piece') }, 'it-look', ev, el, repaint); return; }   // a Trait to choose: Item Details asks
  if (!id) return;
  const sub = { key: '', id, piece: piece || null, slot, qty: 1, same: slot ? null : copiesOf(free, piece) }, lv = levelOf(st.cs), rows = isWorn(id) ? heroRows(st, sub) : [];
  const s = Object.assign({}, st, { level: lv ? lv.level : null, away: outHunting(st.cs) });
  const acts = actsHtml(s, ctx, sub, { menu: true, rows, mine: rows.find((r) => r.hero.slot === st.cs.slot) || null, price: piece ? piece.sell : null });
  const html = acts + (piece && !acts.includes('"m-lock"') ? entryHtml(t(piece.locked ? 'details.unlock' : 'details.lock'), 'm-lock', st.sc.pending) : '');
  const r = el.getBoundingClientRect(), at = ev.type === 'contextmenu' ? { x: ev.clientX, y: ev.clientY } : { x: r.left, y: r.bottom }, title = piece ? standingWord(piece) + ' ' + nameWithTraits(piece) : itemName(id);
  hideTip(ctx.doc);
  openFloatMenu(ctx.doc, '<b class="hw-menu-title">' + esc(title) + '</b>' + html + entryHtml(t('details.title'), 'it-look'), at, {
    label: title, alive: () => el.isConnected, onClose: () => {},
    onAct: (act, e, b) => {
      closeFloatMenu(ctx.doc);
      press(ctx, slot ? { worn: slot } : { piece: piece.id }, act, e, b, repaint);
      const root = el.closest('.hw-inv');
      if (root) root.focus({ preventScroll: true });
    },
  });
}
