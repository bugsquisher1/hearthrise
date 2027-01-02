// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/iron.js — THE NEW INVENTORY (?ui=iron), the owner-approved composition (Inventory C · Refined 2, 2026-12-21).
//
//   [ EQUIPMENT                      ][ All  Rares  Gear  Food  Materials  Valuables ]
//   [ sockets, the hero | Combat     ][ the bag, 8 sockets a row              ]
//   [ between them      | Hero       ][                                       ]
//   [ slots | pages, More                     search  Sort by Value    ]
//
// Loaded with its own sheet (styles/iron-inventory.css) the first time the window opens under the switch (index.js), so no player without it
// carries a byte. The parts it draws are the Inventory's own, patched by the same functions (doll.js, grid.js, key-ring.js, advanced.js,
// slot-doors.js) through the same class hooks: only the frame round them, the tabs, the grid's cells and the foot are this file's.
//   iron-menu.js   a stack's context menu
//   iron-item.js   Item Details, the window beside this one: what is picked, whom it suits, every press it has (item-acts.js)
//   iron-more.js   More, in the foot
//   iron-sums.js   Combat and Hero          iron-kinds.js   the tabs' groups, and the junk a player still holds
//   rare-slot.js   the first square         stand.js        the hero          scroll-door.js  the Scrolls of Wrongful Death
//   hunt-supplies.js  what a running hunt carries, over the Food and Gear tabs
// What a press opens stands OVER the bag (a slot's line, Advanced view), so the window never changes size under the hand. What the window SAYS (an
// answer, a selection, a sale's question, a full bag) takes its room from the grid's foot and covers nothing (Tyler 2026-12-22); the job at work is
// the hero strip's and the Work window's to say.
// Every count, price and gate is the server's envelope (state.js); nothing here predicts one.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/salvage.js';
import '../../../data/text/late/early.js';
import { IK } from '../../../render/iron-kit.js';
import { rows, text, cls, attr, prop, element } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { tw } from './iron-words.js';
import { piecesOf, freePiecesOf, wornPieceOf } from '../../../session/piece-sections.js';
import { glyphSvg, itemIconHtml, itemName } from '../../widgets/bits.js';
import { titleOf } from '../../piece-words.js';
import { patchNeed } from './pockets.js';
import { upgradeLineHtml } from '../../widgets/upgrade-line.js';
import { heroesFit, markSquare, patchView, useWords } from '../../widgets/gear-marks.js';
import { equipmentOf } from '../../../session/item-sections.js';
import { takeAskedSlot } from '../../company-chores.js';
import { DOLL, slotLineHtml, patchDoll, patchSlotLine, stackPieces } from './doll.js';
import { huntPaneHtml, bulkHtml, selBarHtml, patchBagCells, patchGrid, patchTools, freeSpaces } from './grid.js';
import { moreHtml, patchMore } from './iron-more.js';
export { foldMore } from './iron-more.js';
import { ringPaneHtml, patchRing } from './key-ring.js';
import { advancedHtml, patchAdvanced } from './advanced.js';
import { elsewhereHtml } from './elsewhere.js';
import { carryHtml, cacheLineHtml } from './slot-doors.js';
import { selectedIds } from './selection.js';
import { standHtml, patchStand } from './stand.js';
import { sumsHtml, patchSums } from './iron-sums.js';
import './iron-menu.js';
import { itemHtml, patchItem, gemOf, pieceGem } from './iron-item.js';
import { subjectOf } from './item-facts.js';
import { BAG_TABS, rareShown, rareKey, pickCount } from './rare-picks.js';
import { groupCounts } from './iron-kinds.js';
import { rareSlotHtml, patchRareSlot } from './rare-slot.js';
import { moldSquaresHtml, moldPanelHtml, patchMolds } from './mold-door.js';
import { scrollSquareHtml, scrollPanelHtml, patchScrolls } from './scroll-door.js';
import { huntSuppliesHtml, patchHuntSupplies, SUPPLY_ROWS } from './hunt-supplies.js';
export { actStoreRow } from './store-row.js';
export { actItem } from './item-acts.js';
import { storeRowHtml, patchStoreRow } from './store-row.js';
import { settleAtStore } from './store-side.js';
import { fittedHere } from '../../window-fit.js';
import { roomOver } from '../../iron-place.js';
import { SHORT_VIEW } from './item-place.js';
import { phoneLook } from '../../../render/phone-look.js';
import { outHunting } from '../../training-words.js';

/** The bag's sockets a row, and the rows in view (iron-inventory.css draws the same two). */
export const COLS = 8;
const FOLDED_BELOW = 600;
const ROWS = Object.freeze({ full: 6, short: 4 });

const CLOSE = (act, extra = '') => '<button type="button" class="ik-cell is-close" data-hs-act="' + act + '"' + extra + ' aria-label="' + t('controls.close') + '" title="' + t('controls.close') + '"></button>';
const page = (id, label) => '<button type="button" class="hh-tool is-link hw-tab" data-hs-act="tab" data-tab="' + id + '" aria-pressed="false" hidden>' + esc(label) + '</button>';

/** The window's inside. */
export function ironHtml(g) {
  const slot = ([id, label]) => '<button type="button" class="hw-slot ik-sock is-eq is-empty" data-hs-act="slot" data-slot="' + id + '" draggable="false" aria-label="' + esc(label) + '">'
    + '<span class="hw-ico"></span><span class="ik-sil" data-sil="' + id + '"></span></button>';
  const tabs = IK.tabs(BAG_TABS.map(([id, l]) => IK.tab(l, { act: 'cat', n: 0, attrs: { 'data-cat': id } })).join(''), { cls: 'iv-tabs' });
  return '<div class="iv-body"><section class="iv-left">' + IK.sec(t('bag.iv_equipment'))
    + '<div class="iv-set"><div class="hw-doll" role="group" aria-label="' + t('satchel.worn') + '">' + standHtml() + DOLL.map(slot).join('') + '</div>'
    + '<div class="iv-col">' + sumsHtml() + '<div class="iv-ups">' + IK.btn('', { cls: 'iv-view-up', attrs: { hidden: true } }) + upgradeLineHtml() + '</div>' + '</div></div></section>'
    + '<section class="iv-right">' + tabs + '<div class="iv-view"><div class="iv-page" hidden>' + IK.sec('')
    + '<button type="button" class="hh-tool is-link" data-hs-act="tab" data-tab="bag">' + t('bag.iv_back') + '</button></div><div class="iv-well">'
    + '<section class="hw-pane" data-pane="bag" data-hs-act="grid">' + huntSuppliesHtml() + '<p class="iv-any" hidden>' + esc(t('bag.rares_note')) + '</p><div class="iv-cells ik-grid" style="--ik-cols:' + COLS + '">' + rareSlotHtml() + scrollSquareHtml() + moldSquaresHtml()
    + '<ul class="hw-pockets" role="listbox" aria-label="' + t('satchel.bag') + '" aria-multiselectable="true"></ul></div><p class="hh-empty hw-none"></p>' + elsewhereHtml() + '</section>'
    + huntPaneHtml() + ringPaneHtml() + '</div>'
    + '<div class="iv-over iv-slot ik-panel">' + CLOSE('slot') + slotLineHtml() + '</div>'
    + '<div class="iv-over iv-cache ik-panel">' + CLOSE('item-close') + cacheLineHtml() + '</div>'
    + '<div class="iv-over iv-scroll ik-panel">' + CLOSE('scroll-close') + scrollPanelHtml() + '</div>'
    + '<div class="iv-over iv-mold ik-panel">' + CLOSE('mold-close') + moldPanelHtml() + '</div>'
    + '<div class="iv-over iv-adv ik-panel">' + CLOSE('advanced-close') + advancedHtml() + '</div>'
    + '<div class="iv-says">' + IK.btn(t('early.cb_owed'), { act: 'cache-owed', primary: true, attrs: { hidden: true } }) + '<p class="hw-why hw-over"></p>' + bulkHtml(true) + '</div></div></section></div>'
    + '<div class="iv-foot"><span class="hw-captext"></span>' + IK.vdiv()
    + page('hunt', t('bag.iv_hunt_loot')) + page('ring', t('bag.ring_tab')) + moreHtml()
    + IK.search({ placeholder: t('satchel.search_items'), label: t('satchel.search_items'), attrs: { 'data-hs-act': 'search', class: 'hw-q' } })
    + IK.btn(t('bag.iv_sort_value'), { act: 'sort-value', attrs: { 'aria-pressed': 'false' } }) + IK.btn(t('bag.iv_heroes'), { act: 'all-heroes', cls: 'iv-heroes' }) + selBarHtml() + '</div>'
    + storeRowHtml() + carryHtml() + itemHtml();
}

const pieceCell = (g, p) => '<li class="hw-pocket ik-sock ' + pieceGem(p) + '" role="option" tabindex="0" draggable="true" data-hs-act="piece-open" data-item="' + esc(p.base)
  + '" data-piece="' + esc(p.id) + '"><span class="hw-ico">' + itemIconHtml(g, p) + '</span><b class="hw-count"></b><span class="hw-lock">' + glyphSvg(g, 'uiLock') + '</span><small class="hw-barkey hw-need"></small></li>';

/* The sockets with nothing in them: every space the server's cap leaves on All (grid.js freeSpaces), else enough to finish the view. */
function empties(st, filled, form, over) {
  if (!filled && (st.group !== 'all' || st.sc.query)) return 0;
  const free = freeSpaces(st, false), least = (ROWS[form] - (over ? SUPPLY_ROWS : 0)) * COLS - filled;
  return Math.max(free, least, (COLS - (filled + free) % COLS) % COLS + free);
}

function patchCells(root, st, ctx, rare) {
  const waits = patchRareSlot(root, ctx) + (patchScrolls(root, st, ctx) ? 1 : 0) + patchMolds(root, st, ctx), carried = patchHuntSupplies(root, st, ctx), form = root.getAttribute('data-form') || 'full';
  const list = rare.list.map((p) => ({ key: 'rare:' + p.id, p })).concat(st.shown.map((r) => ({ key: r.id, r })));
  prop(root.querySelector('.iv-any'), 'hidden', st.group !== 'rares');
  const spaces = st.loaded ? empties(st, list.length + waits, form, carried) : 0;
  for (let i = 0; i < spaces; i++) list.push({ key: ' space:' + i });
  patchBagCells(root, st, ctx, list, {
    piece: (p) => element(ctx.doc, pieceCell(ctx.glyphs, p)),
    patchPiece: (li, p) => {
      const n = rare.n.get(p.id), words = titleOf(p) + (n > 1 ? ' ×' + n : '') + (p.locked ? t('satchel.locked') : '') + patchNeed(li, st.cs, p.base) + (p.forge ? ', ' + t('salvage.waiting') : '') + useWords(markSquare(li, ctx, st.cs, { id: p.base, piece: p }));
      text(li.querySelector('.hw-count'), n > 1 ? '×' + n : '');
      attr(li, 'aria-label', words);
      cls(li, 'is-locked', p.locked);
      cls(li, 'is-choosing', !!p.forge);
      cls(li, 'is-cur', st.sc.piece === p.id);
      attr(li, 'aria-selected', String(st.sc.sel.has(rareKey(p.id))));
    },
    gem: gemOf,
    mark: (li, r) => useWords(markSquare(li, ctx, st.cs, r)),
  });
  const none = root.querySelector('.hw-none'), empty = st.loaded && !rare.list.length && !st.shown.length && !carried;
  const label = (BAG_TABS.find(([id]) => id === st.group) || BAG_TABS[0])[1];
  cls(none, 'is-on', empty);
  text(none, !empty ? '' : st.sc.query ? t('satchel.no_matches') : st.group === 'all' ? t('satchel.bag_empty') : t('bag.iv_no_kind', { kind: label }));
}

/* The hunt's page is left when its hunt starts or ends under it: what it lists is another thing then */
function leavePage(st) {
  const { sc } = st, out = outHunting(st.cs);
  if (sc.tab === 'hunt' && sc.pageOut !== undefined && sc.pageOut !== out) sc.tab = 'bag';
  sc.pageOut = sc.tab === 'hunt' ? out : undefined;
}

/* The tabs with their counts, the two other pages (each shown while there is something on it), and which stands. */
function patchTabs(root, st, ctx, rare) {
  const n = groupCounts(st.items), { sc } = st;
  for (const b of root.querySelectorAll('.iv-tabs > .ik-tab')) {
    const id = b.getAttribute('data-cat'), on = sc.tab === 'bag' && id === st.group;
    text(b.querySelector('.ik-n'), whole(id === 'rares' ? rare.all : n[id]));
    attr(b, 'aria-selected', String(on));
    if (id === 'rare') prop(b, 'hidden', !n.rare && !on);   // Valuables stands while the bag holds one: six tabs fill the row
  }
  /* what a hunt is bringing in is a hunt's page; in town the same rows are the loot rules, behind More (Tyler 2026-12-22: "clicking 'this hunt' in
     town is confusing") */
  const out = outHunting(st.cs);
  prop(root.querySelector('.hw-tab[data-tab="hunt"]'), 'hidden', !out);
  patchRing(root, st, ctx.doc, ctx.glyphs);
  /* a page over the bag says which it is and leads back */
  const head = root.querySelector('.iv-page');
  prop(head, 'hidden', sc.tab === 'bag');
  text(head.querySelector('.ik-sec'), sc.tab === 'ring' ? t('bag.ring_tab') : sc.tab === 'hunt' ? t(out ? 'bag.iv_hunt_loot' : 'bag.iv_rules') : '');
  for (const b of root.querySelectorAll('.iv-foot > .hw-tab')) attr(b, 'aria-pressed', String(b.getAttribute('data-tab') === sc.tab));
  for (const p of root.querySelectorAll('.hw-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === sc.tab);
}

function patchFoot(root, st, ctx, overWords) {
  const used = st.items.length, full = !!st.cap && used >= st.cap;
  const slots = root.querySelector('.hw-captext');
  text(slots, st.cap && st.loaded ? t('satchel.of_spaces', { used: whole(used), cap: whole(st.cap) }) : '');
  cls(slots, 'ik-warn', full);
  text(root.querySelector('.hw-over'), st.cap ? overWords(used, st.cap) : '');
  const q = root.querySelector('.hw-q');
  if (ctx.doc.activeElement !== q) prop(q, 'value', st.sc.query);
  attr(root.querySelector('[data-hs-act="sort-value"]'), 'aria-pressed', String(st.prefs.sort === 'value'));
  patchMore(root, st, outHunting(st.cs));
}

/* the worn squares say their Item Level and cut as the bag's do, and View Upgrades counts what waits on any hero (All Heroes' own room rule) */
function patchWorn(root, st, ctx) {
  const eq = equipmentOf(st.cs) || {};
  for (const b of root.querySelectorAll('.hw-doll > .hw-slot')) { const k = b.getAttribute('data-slot'); markSquare(b, ctx, st.cs, { id: eq[k] || '', piece: (eq[k] && wornPieceOf(st.cs, k)) || null, eq: true }); }
  patchView(root.querySelector('.iv-view-up'), ctx);
}

/** Paint everything from the server's sections. `overWords`: index.js overBagWords. */
export function patchIronBag(root, st, ctx, overWords) {
  const doc = root.ownerDocument, held = root.contains(doc.activeElement);
  paintBag(root, st, ctx, overWords);
  /* the press that had the keys is gone or off (a sale, a Trait taken): the Inventory takes them, so the next Escape is still this window's */
  const at = doc.activeElement;
  if (held && (!root.contains(at) || at.disabled || !at.getClientRects().length || at.closest('.iv-item.is-under'))) root.focus({ preventScroll: true });
}
function paintBag(root, st, ctx, overWords) {
  const { sc } = st, asked = takeAskedSlot();
  if (asked) Object.assign(sc, { tab: 'bag', slot: asked, piece: null, worn: null, cursor: null });   // Choose on the report: the slot's own pieces
  const rare = rareShown(st);
  leavePage(st);
  settleAtStore(st);
  /* Reroll pressed in Item Details goes with the item: the Inventory closed and opened again shows neither */
  if (sc.reroll && sc.reroll.item && !subjectOf(st)) Object.assign(sc, { reroll: null, slot: null });
  /* beside Storage on a small World the window folds to the bag alone (../../../data/shell-windows.js besideWidth) */
  /* All Heroes is a mouse's screen: its button stands where a computer's window has the room */
  cls(root, 'has-heroes', heroesFit(ctx.doc.defaultView));
  cls(root, 'is-folded', !!ctx.wm && ctx.wm.sizeOf('inventory') !== null && ctx.wm.sizeOf('inventory').w < FOLDED_BELOW);
  patchTabs(root, st, ctx, rare);
  patchDoll(root, st, ctx);
  patchWorn(root, st, ctx);
  patchStand(root, st.cs, ctx.doc);
  patchSums(root, st);
  if (sc.tab === 'bag') patchCells(root, st, ctx, rare); else patchGrid(root, st, ctx);
  patchFoot(root, st, ctx, overWords);
  patchStoreRow(root, st, ctx);
  patchSlotLine(root, st, ctx);
  const line = root.querySelector('.iv-slot'), shut = line.querySelector('.ik-cell'), was = shut.getAttribute('data-slot');
  cls(line, 'is-on', !!sc.slot);
  attr(shut, 'data-slot', sc.slot || null);
  if (sc.slot && sc.slot !== was) line.scrollTop = 0;   // each slot's list opens at its best piece, not where the last one was left (hunting review H164)
  cls(root.querySelector('.iv-cache'), 'is-on', !!sc.cache);
  cls(root.querySelector('.iv-scroll'), 'is-on', sc.tab === 'bag' && !!sc.scroll);
  cls(root.querySelector('.iv-mold'), 'is-on', sc.tab === 'bag' && !!sc.mold);
  patchItem(root, st, ctx);
  /* with no room beside the Inventory Item Details covers it: what it opened there (a slot's list, Reroll, a cache) is shown, and it comes back after */
  const pane = root.querySelector('.iv-item');
  cls(pane, 'is-under', pane.classList.contains('is-over') && !!(sc.slot || sc.cache || sc.scroll || sc.mold));
  patchTools(root, st, ctx);
  /* one stack picked is the panel's: the selection's own line stands from two */
  const picking = sc.tab === 'bag' && pickCount(st) > 1;
  cls(root.querySelector('.hw-bulk'), 'is-on', picking);
  cls(root.querySelector('.iv-foot'), 'is-picking', picking);   // its strip stands in the foot's place
  patchAdvanced(root, st, ctx);
  cls(root.querySelector('.iv-adv'), 'is-on', st.prefs.advanced);
}

/** THE WINDOW FITS THE ROOM IT HAS (a hunt at 1366 x 768 leaves less than a town): six rows, or four with the worn set in four rows round a
    smaller hero (iron-inventory.css draws both from data-form). Measured, never a screen size; goes back up only with the room for it. */
export function fitIronBag(root, repaint) {
  const frame = root.closest('.hs-win'), body = root.parentElement, view = root.ownerDocument.defaultView;
  if (!frame || !body || !view || !frame.offsetHeight || FITTING.has(root)) return;
  if (root.classList.contains('is-pending') && root.hasAttribute('data-form')) return;   // the line that says so goes with its answer: the bag shrank and grew back on each press
  const was = root.getAttribute('data-form') || 'full';
  if (phoneLook(root.ownerDocument)) { root.setAttribute('data-form', 'full'); placeLow(root, true); return; }   // a phone's window is the page: the bag takes what the foot leaves (phone.css), and the deposits wait in More
  const cap = tallCap(root, frame, view, parseFloat(frame.style.maxHeight) || parseFloat(view.getComputedStyle(frame).maxHeight) || Infinity);
  const need = frame.offsetHeight - body.clientHeight + tallOf(root) + (was === 'short' ? extraOf(root) : 0);
  const low = LOW.get(root) || 0, room = Math.min(cap, roomOverBar(frame, need + low - extraOf(root))), want = need + low > room + 1 ? 'short' : 'full';
  if (want === 'full') setLow(root, 0, 0); else if (was === 'short') fitLow(root, () => frame.offsetHeight - body.clientHeight + tallOf(root) - Math.min(cap, room));
  if (want === was && root.hasAttribute('data-form')) return;
  root.setAttribute('data-form', want);
  if (want === was) return;
  FITTING.add(root);   // the repaint fits again: it may never answer with the other form
  try { repaint(); } finally { FITTING.delete(root); }
}
const FITTING = new WeakSet();
/* THE SHORT FORM NEVER ANSWERS ITS OWN CAP (UI audit 2026-12-27: at 1366x641 in town one press of Equip Upgrades left the bag at four rows for good). In town a
   window too tall for the room over the action bar stands over it, and a short one is held above it (window-fit.js), so once short the bag had only the
   short form's room. The most room it was given stands while the screen and the window's place do; a hunt lets nothing over the bar.
   A paint between the browser's resize and the shell's pass reads the last size's room: kept as this screen's, the bag stood tall for good and Expand Bag hung out of its frame (ST-8). */
const TALL = new WeakMap();   // the page -> { at, cap }
function tallCap(root, frame, view, cap) {
  if (!root.querySelector('.iv-store.is-town')) { TALL.delete(root); return cap; }
  if (!fittedHere(frame)) return cap;
  const at = [view.innerWidth, view.innerHeight, frame.style.left, frame.style.top, frame.classList.contains('is-floating')].join(), had = TALL.get(root);
  const most = had && had.at === at ? Math.max(had.cap, cap) : cap;
  if (most < Infinity) TALL.set(root, { at, cap: most });
  return most;
}
/* THE LOW FORM (the 50-party audit, 2026-12-26: at 1366x641 in a hunt Upgrade Bag hung under the frame, and beside Storage the whole foot lay on the action
   bar): where even four rows are too tall in a hunt, Upgrade Bag and the second line's All Heroes wait in More, then the bag gives up rows. In town the deposits keep their row. */
const LOW = new WeakMap();   // the px the low form has saved, so the short one comes back with the room for it
const LEAST = Object.freeze({ wide: 3, folded: 1 });   // beside Storage a tip's card takes the height of three rows until it is read
function setLow(root, rows, saved) {
  placeLow(root, !!rows); cls(root, 'is-three', rows === LEAST.wide);   // the worn set keeps to the rows it has: it lay over the foot's presses
  if (rows && rows < ROWS.short) root.style.setProperty('--iv-rows', String(rows)); else root.style.removeProperty('--iv-rows');
  if (rows) LOW.set(root, saved); else LOW.delete(root);
}
/* the presses themselves move, so each is there once; Upgrade Bag's question stands in the foot's place, never in the fold */
function placeLow(root, low) {
  cls(root, 'is-low', low);
  const lows = root.querySelector('.iv-lows'), store = root.querySelector('.iv-store'), heroes = root.querySelector('.iv-heroes'), foot = root.querySelector('.iv-foot');
  const twoLines = root.classList.contains('is-folded') || !/^en/.test(root.ownerDocument.documentElement.lang || 'en');
  const put = (el, inside, home, before) => { if (el.parentElement !== (inside ? lows : home)) (inside ? lows : home).insertBefore(el, inside ? null : before); };
  /* beside Item Details in a hunt the one line has no room for it either: it ran 52 px past the frame (audit 88) */
  const tight = root.classList.contains('is-tight') && !store.classList.contains('is-town');
  /* on a laptop's height the longer languages' second line cost the bag two of its six rows in town, and left the room empty (studio screens check, 2027-01-01) */
  const second = twoLines && !root.classList.contains('is-folded') && root.ownerDocument.defaultView.innerHeight < SHORT_VIEW;
  put(heroes, (low && twoLines) || tight || second, foot, foot.querySelector('.hw-bulk'));
  put(store, low && !store.classList.contains('is-asked'), root, foot.nextSibling);
}
/* `past()`: how far the window runs past its room as it stands */
function fitLow(root, past) {
  const asks = past() + (LOW.get(root) || 0);
  if (asks <= 1 || root.querySelector('.iv-store.is-town')) { setLow(root, 0, 0); return; }
  const now = rowsOf(root), step = extraOf(root) / (ROWS.full - ROWS.short);
  placeLow(root, true);
  const rows = Math.max(LEAST[root.classList.contains('is-folded') ? 'folded' : 'wide'], Math.min(ROWS.short, now - Math.ceil((past() - 1) / step)));
  setLow(root, rows, 0);
  LOW.set(root, asks - past());
}
/* the window's own content, without the Item Details window standing beside it */
const tallOf = (root) => Math.max(root.clientHeight, ...[...root.children].filter((e) => !e.classList.contains('iv-item')).map((e) => e.offsetTop + e.offsetHeight));
/* the room a placed window has over the action bar (../../iron-place.js roomOver); a docked one is capped by the shell */
function roomOverBar(frame, short) {
  const bar = frame.classList.contains('is-floating') && frame.ownerDocument.querySelector('[data-hs-widget="action-bar"]');
  return bar ? roomOver(frame.getBoundingClientRect().top, bar.getBoundingClientRect().top, short) : Infinity;
}
const rowsOf = (root) => parseFloat(root.style.getPropertyValue('--iv-rows')) || (root.getAttribute('data-form') === 'short' ? ROWS.short : ROWS.full);
/* the px two more rows take, read off the frame every page stands in (iron-inventory.css .iv-view: its rows of 24 art px, less the last gap), never
   off the bag's squares or the worn set: Key Ring and Loot Rules hide the squares and Storage folds the worn set away, so it read 0, each form
   called for the other, and the game froze (town review T79) */
function extraOf(root) {
  const rows = rowsOf(root);
  return (ROWS.full - ROWS.short) * root.querySelector('.iv-view').offsetHeight * 24 / (rows * 24 - 2);
}
