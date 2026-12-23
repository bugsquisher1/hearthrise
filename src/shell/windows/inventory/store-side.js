// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/store-side.js — A PRESS ON THE BAG WHILE STORAGE STANDS OPEN BESIDE IT (?ui=iron; the approved Storage, 2026-12-22): the
// item goes in, by the rule the Storage window states for both sides (Transfer Quantity, Shift-click the stack, Ctrl-click a count). Its menu, on a
// right-click or a long press, holds the rest and opens Item Details, which a press opens again once Storage is shut or the hero is out hunting.
//
//   actAtStore(ctx, st, action, ev, el, repaint)   a press on a stack or a Rare, and a Rare's menu (a stack's is menu.js); true when it was one
//   settleAtStore(st)                              Storage opened or shut: nothing stays picked across it
// `st.door` is ../../open-chest.js storeDoor: each deposit is ONE intent of the Storage window's, and its line answers.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/chests.js';
import '../../../data/text/late/details.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { freePiecesOf } from '../../../session/piece-sections.js';
import { nameWithTraits, standingWord } from '../../piece-words.js';
import { closeFloatMenu, openFloatMenu } from '../float-menu.js';
import { hideTip } from '../item-tip.js';
import { clearSelection } from './selection.js';

const below = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.bottom }; };
const look = (sc, what) => Object.assign(sc, { cursor: null, look: null, piece: null, worn: null, slot: null, ask: null, itNext: null, menu: null }, what);

export function actAtStore(ctx, st, action, ev, el, repaint) {
  const { sc } = st, rare = action === 'piece-open', type = ev.type;
  if (action !== 'pocket' && !rare) return false;
  if (type === 'keydown' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); el.click(); return true; }
  if (rare && (type === 'contextmenu' || (type === 'keydown' && ev.key === 'ContextMenu'))) {
    ev.preventDefault();
    rareMenu(ctx, st, el, type === 'contextmenu' ? { x: ev.clientX, y: ev.clientY } : below(el), repaint);
    return true;
  }
  if (type !== 'click') return false;
  if (sc.pressed) { sc.pressed = false; return true; }   // the long press that opened the menu
  hideTip(ctx.doc);
  st.door.put(rare ? { piece: el.getAttribute('data-piece') } : { item: el.getAttribute('data-item') }, { all: ev.shiftKey, count: ev.ctrlKey || ev.metaKey, at: below(el) });
  return true;
}

function rareMenu(ctx, st, el, at, repaint) {
  const id = el.getAttribute('data-piece'), p = freePiecesOf(st.cs).find((x) => x.id === id);
  if (!p) return;
  hideTip(ctx.doc);
  const entry = (act, label) => '<button type="button" role="menuitem" class="hw-mi" data-hs-act="' + act + '">' + esc(label) + '</button>';
  openFloatMenu(ctx.doc, '<b class="hw-menu-title">' + esc(standingWord(p) + ' ' + nameWithTraits(p)) + '</b>' + entry('m-put', t('controls.deposit')) + entry('m-look', t('details.title')), at, {
    label: t('chests.options'), alive: () => el.isConnected, onClose: () => {},
    onAct: (action) => {
      closeFloatMenu(ctx.doc);
      if (action === 'm-put') st.door.put({ piece: id }, {}); else { look(st.sc, { piece: id }); repaint(); const root = el.closest('.hw-inv'); if (root) root.focus({ preventScroll: true }); }
    },
  });
}

export function settleAtStore(st) {
  const { sc } = st;
  if (st.door && sc.cursor && !st.qty.has(sc.cursor)) sc.cursor = null;
  const at = st.door ? st.door.root : null;   // each opening is its own: both windows can shut and open again between two draws
  if (sc.atStore === at) return;
  sc.atStore = at;
  clearSelection(sc);
  if (st.door) { look(sc, null); return; }
  if (sc.cursor !== sc.look) sc.cursor = null;   // the arrows' place in the bag, never an item asked for
  sc.look = null;
}
