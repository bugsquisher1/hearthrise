// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/index.js — THE INVENTORY: THE PAPER DOLL BESIDE THE BAG.
//
// ONE window (Tyler 10-18: the bag and the gear were two, and the bag's items
// were far too big). Its parts, each its own module:
//   state.js      what it reads from the server, the residue and its scratch
//   doll.js       the equipment column: small slots in the shape of a body
//   grid.js       the toolbar (tabs, the item search, sort, categories), the
//                 item grid, This hunt, the picked line and the bulk tools
//   pockets.js    the one pocket every grid shares (also the Storage window's)
//   elsewhere.js  under the grid while searching: where else the item is
//   advanced.js   the Advanced view (effects, the worn set, imbuements)
//   actions.js    every gesture: one intent each, controls off until it answers
// Laid out as   [ toolbar                                       ]
//               [ doll ][ grid (its own scroll, free spaces drawn)]
//               [      ][ armor worn · worth · Advanced view      ]
//               [      ][ slot line / picked line / tools         ]
//               [      ][ advanced section (when on)              ]
//               [ spaces · gold · why Dispatch is off · Dispatch  ]   the window's foot (UI audit 2026-11-18 UI-5)
// THE DOLL NEVER SCROLLS (Tyler 2026-11-17: "why am i scrolling to see my belt/ammo slots?"): its column runs
// beside everything under the toolbar, only the bag's grid scrolls, and its wells fit the room (doll.js fitDoll).
// On a phone's sheet the doll stands beside the toolbar and the sheet scrolls as one (windows.css).
// Built once per opening; every envelope and display tick patches it in place
// (src/render/paint.js). Opening it again is what clears the "new" marks the
// player was shown last time (the residue `bagSeen`).
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, style } from '../../../render/paint.js';
import { phoneQuery } from '../../../render/mobile-query.js';
import { whole, gold } from '../../../render/format.js';
import { closeFloatMenu } from '../float-menu.js';
import { stateOf, scratchOf } from './state.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { carryHtml, patchCacheLine } from './slot-doors.js';
import { upgrades } from '../../../core/signature-upgrade.js';
import { dollHtml, slotLineHtml, weightsHtml, patchDoll, patchSlotLine, patchWeights, fitDoll, dollLeast, pieceStripHtml, patchPieceStrip } from './doll.js';
import { toolbarHtml, gridHtml, toolsHtml, patchToolbar, patchGrid, patchTools } from './grid.js';
import { advancedHtml, patchAdvanced } from './advanced.js';
import { actInventory, commitSeen, INVENTORY_EVENTS } from './actions.js';
import { t } from '../../../render/player-text.js';
import { tw } from './iron-words.js';
import { moreHtml } from '../../more.js';
import { uiIron } from '../../../render/ui-skin.js';
import { demandOpened, askDemand } from '../../market-demand.js';
import { piecesOf, freePiecesOf } from '../../../session/piece-sections.js';
import { bodyLoader } from '../../body-loader.js';
import { lazySheet } from '../../lazy-sheet.js';

/* THE NEW INVENTORY (?ui=iron: iron.js, its sheet with it), asked for the first time the window opens under the switch; at this module's own stamp */
const IRON = bodyLoader(new URL('./iron.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../../styles/iron-inventory.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-inventory'));

/** The skeleton (built once per opening). */
export function renderInventory(ctx) {
  const g = ctx.glyphs;
  if (ctx.character) commitSeen(ctx.character);
  demandOpened(ctx.character, 'bag');
  if (uiIron(ctx.doc)) {
    return '<div class="hw-inv iv" tabindex="0" data-hs-act="inv" aria-label="' + t('satchel.inventory') + '"' + (IRON.body ? ' data-iv>' + IRON.body.ironHtml(g)
      : '><p class="hh-empty is-on iv-wait" role="status"></p>') + '</div>';
  }
  return '<div class="hw-inv" tabindex="0" data-hs-act="inv" aria-label="' + t('satchel.inventory') + '">'
    + toolbarHtml(g)
    + '<div class="hw-inv-cols">' + dollHtml(g)
    + '<div class="hw-inv-side"><div class="hw-inv-scroll"><div class="hw-inv-grid" data-hs-act="grid">' + gridHtml() + '</div></div>'
    /* under the bag, about the bag: the armor worn, what it is worth, Advanced view */
    + underHtml()
    + pieceStripHtml()
    + '<p class="hw-why hw-over"></p>'
    + slotLineHtml() + toolsHtml(g) + advancedHtml() + '</div></div>'
    /* THE FOOT (UI audit 2026-11-18 UI-5: three rows of bag under a stack of lines): the bag's spaces, the gold and Dispatch loot on one line
       under both columns, why Dispatch is off under it, so the grid takes the window's height */
    + '<div class="hw-inv-foot">'
    + '<span class="hw-capacity"><span class="hw-capbar" role="meter" aria-label="' + t('satchel.bag_spaces_used') + '" aria-valuemin="0"><i class="hw-capfill"></i></span><small class="hw-captext"></small></span>'
    + '<b class="hw-gold"></b><p class="hw-why hw-dispatch-why" role="status" aria-live="polite"></p>'
    + '<button type="button" class="hh-tool" data-hs-act="dispatch">' + tw('controls.dispatch_loot') + '</button></div>'
    /* Carry over, a page of this window (carry.js): shown alone while a press holds it open */
    + carryHtml() + '</div>';
}

/* the bag's Details: the armor worn, what it is worth, Advanced view */
const underHtml = () => '<div class="hw-inv-under">' + moreHtml(weightsHtml() + '<small class="hw-value"></small><label class="hw-adv-toggle"><input type="checkbox" data-hs-act="advanced"> '
  + tw('satchel.advanced_view') + '</label>', 'hw-inv-more') + '</div>';

/** What a bag at or past its spaces means (midgame panel 2026-11-01: "114 of 100 spaces" with no word): the server's rule, 1094-bag-full-ends-hunt.sql: a full bag ends the hunt, and a bag a hunt's walk home or a once-ever reward left over its cap only shrinks. Pure. */
export function overBagWords(used, cap) {
  return used >= cap ? t('satchel.bag_full_sell_or_deposit_to_make_room') : '';
}

/* The foot: the bag's spaces against the server's stack cap (hidden when the server sends none), and the gold. */
function patchFoot(root, st) {
  const cap = st.cap;
  const used = st.items.length;
  const box = root.querySelector('.hw-capacity');
  cls(box, 'is-on', !!cap && st.loaded);
  if (cap) {
    const f = Math.max(0, Math.min(1, used / cap));
    style(box.querySelector('.hw-capfill'), 'width', (Math.round(f * 1000) / 10) + '%');
    cls(box, 'is-full', used >= cap);
    text(box.querySelector('.hw-captext'), t('satchel.of_spaces', { used: whole(used), cap: whole(cap) }));
    box.querySelector('.hw-capbar').setAttribute('aria-valuenow', String(used));
    text(root.querySelector('.hw-over'), overBagWords(used, cap));
  } else text(root.querySelector('.hw-over'), '');
  text(root.querySelector('.hw-gold'), st.gold === null ? '' : t('town.purse', { gold: gold(st.gold) }));   // the ACCOUNT's purse, every hero's
  prop(root.querySelector('[data-hs-act="advanced"]'), 'checked', st.prefs.advanced);
}

/* THE PRESS IN HAND STANDS CLEAR OF THE ANSWER LINE (newcomer panel 2026-11-03, 1366x768: "Burn all 23" half under "Put on 1 piece.", Stop wholly under
   "Fueling…"). The column scrolls and the line stands over its foot (windows.css), so when the stack, the job or the line changes the column brings the
   press up from under it, once: the player's own scrolling is never fought. The column is the one beside the doll where it scrolls (a short window),
   else the whole; where neither does (the phone's sheet) the body has its own rule. */
function keepPickClear(root, st) {
  const line = root.querySelector('.hh-intent-msg');
  const shown = root.querySelector('.hw-burying.is-on') || root.querySelector('.hw-pick.is-on > .hw-pick-why:not(:empty)') || root.querySelector('.hw-pick.is-on');
  const sig = (shown ? shown.className : '') + '|' + st.sc.cursor + '|' + line.textContent;
  if (st.sc.clearSig === sig) return;
  st.sc.clearSig = sig;
  const col = [root.querySelector('.hw-inv-side'), root].find((e) => e && e.clientHeight && e.scrollHeight > e.clientHeight);
  if (!shown || !col || !col.contains(shown)) return;   // ?ui=iron: the picked stack stands in the foot, never under the column
  const box = col.getBoundingClientRect();
  const floor = line.textContent ? Math.min(box.bottom, line.getBoundingClientRect().top) : box.bottom;
  const over = shown.getBoundingClientRect().bottom - floor;
  if (over > 0) col.scrollTop += over + 4;
}

/* THE PICKED SLOT'S LIST COMES INTO VIEW (v0.2.141 gate, 922x423: a press on the doll's weapon opened its list 65 px under the phone sheet's
   fold, with nothing on screen to say it had opened): when the picked slot changes, the box that scrolls it brings the line's head up to its top,
   once, and only when the head and a row of the list are not already in view; the player's own scrolling is never fought. */
const SLOT_LINE_SHOWN_PX = 80;   // the slot line's head and its first row: in view, the list reads as opened
function showSlotLine(root, st) {
  const slot = st.sc.slot || '';
  if (st.sc.slotShown === slot) return;
  st.sc.slotShown = slot;
  const line = slot ? root.querySelector('.hw-slotline') : null;
  if (!line || !line.getClientRects().length) return;
  const view = root.ownerDocument.defaultView;
  const col = [root.querySelector('.hw-inv-side'), root, root.closest('[data-hs-body]')]
    .find((e) => e && e.clientHeight && e.scrollHeight > e.clientHeight + 1 && view.getComputedStyle(e).overflowY !== 'visible');
  if (!col) return;
  const box = col.getBoundingClientRect(), top = line.getBoundingClientRect().top;
  if (top >= box.top - 1 && top + SLOT_LINE_SHOWN_PX <= box.bottom) return;
  col.scrollTop += top - box.top - 4;
}

/* The doll's wells fit its column on each patch, and at once when the window's box, its columns' box or the World changes (the cap the
   shell puts on a docked window lands after the first patch; a coach card squeezes a capped window's columns, not its frame): one frame
   later, so the shell's own observer of the frame is never re-run. */
const WATCHED = new WeakSet();

/* THE BAG ENDS ON A WHOLE ROW (UI audit 2026-11-18 UI-5, AW-93): the grid takes the column's height and its free spaces overflow it, so its
   scroll box ends at the top of the first row its foot would cut, every pocket in view whole; measured with the bag at its top only (a bag
   the player scrolled keeps its height, nothing jumps under the hand). A phone's sheet scrolls as one and is left alone. */
function snapBag(root, phone) {
  const box = root.querySelector('.hw-inv-scroll');
  if (!box || (!phone && box.scrollTop > 0)) return;
  if (box.style.maxHeight) box.style.maxHeight = '';
  if (phone || box.scrollHeight <= box.clientHeight + 1) return;
  const top = box.getBoundingClientRect().top + box.clientTop, foot = top + box.clientHeight;
  let cut = foot;
  for (const li of box.querySelectorAll('li')) {
    const q = li.getBoundingClientRect();
    if (q.height > 0 && q.top < foot - 0.5 && q.bottom > foot + 0.5) cut = Math.min(cut, q.top);
  }
  if (cut < foot) box.style.maxHeight = Math.floor(cut - top) + 'px';
}

/* A WINDOW TOO SHORT FOR THE FOOT UNDER BOTH COLUMNS (in a hunt, 1280x720; under a coach card at 1366x768, AW-62): its band would cut the doll
   even at its least wells, so the foot is seated beside the doll instead, under the bag's column (windows.css .is-foot-beside: the columns
   run the whole height, the foot stands in the bag column's reserved foot), and goes back under both columns once the columns hold the doll
   and twice the foot (so it never flips back on the next pass). The doll never scrolls (Tyler 2026-11-17). Layout reads and writes only. */
function seatFoot(root, phone) {
  const view = root.ownerDocument.defaultView, foot = root.querySelector('.hw-inv-foot'), cols = root.querySelector('.hw-inv-cols');
  const doll = root.querySelector('.hw-doll');
  if (!view || !foot || !cols || !doll) return;
  const beside = root.classList.contains('is-foot-beside');
  const need = phone ? 0 : dollLeast(doll, view);
  const want = !phone && (beside ? cols.clientHeight - 2 * foot.offsetHeight < need : need > cols.clientHeight + 0.5);
  if (want !== beside) root.classList.toggle('is-foot-beside', want);
  const h = want ? foot.offsetHeight + 'px' : '', w = want ? doll.offsetWidth + 'px' : '';
  if (root.style.getPropertyValue('--hw-foot-h') !== h) { if (h) root.style.setProperty('--hw-foot-h', h); else root.style.removeProperty('--hw-foot-h'); }
  if (root.style.getPropertyValue('--hw-doll-w') !== w) { if (w) root.style.setProperty('--hw-doll-w', w); else root.style.removeProperty('--hw-doll-w'); }
}

/* `iron`: the new interface's repaint, for a form that changes what the grid draws (null: today's window) */
function fitNow(root, iron = null) {
  const view = root.ownerDocument.defaultView;
  if (!view) return;
  const fit = () => {
    if (root.classList.contains('is-carry')) return;
    const phone = view.matchMedia(phoneQuery(view)).matches;
    if (iron) { IRON.body.fitIronBag(root, iron); return; }   // ?ui=iron: iron.js, its forms
    seatFoot(root, phone); fitDoll(root, phone); seatFoot(root, phone);
    snapBag(root, phone);
  };
  fit();
  const frame = root.closest('.hs-win');
  if (WATCHED.has(root) || !frame || !view.ResizeObserver) return;
  WATCHED.add(root);
  let queued = false;
  const ro = new view.ResizeObserver(() => {
    if (queued) return;
    queued = true;
    view.requestAnimationFrame(() => { queued = false; if (root.isConnected) fit(); else ro.disconnect(); });
  });
  ro.observe(frame);
  if (frame.parentElement) ro.observe(frame.parentElement);
  const cols = root.querySelector('.hw-inv-cols, .iv-body');
  if (cols) ro.observe(cols);
}

renderInventory.patch = function patchInventory(body, ctx) {
  const st = stateOf(ctx), want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('inventory') : null;
  if (want === 'bag' || want === 'hunt') st.sc.tab = want;   // the tab the last hero's bag stood on (../../start-open.js)
  if (st.unmarked && st.loaded && st.items.length) commitSeen(st.cs, st.items.map((r) => r.id));
  /* what other players want of the bag and the free Rares: one read an opening (market-demand.js) */
  if (st.loaded) askDemand(st.cs, 'bag', st.items.map((r) => r.id), piecesOf(st.cs) ? freePiecesOf(st.cs).map((p) => p.id) : []).then((read) => { if (read) ctx.refresh('inventory'); });
  const root = body.querySelector('.hw-inv');
  if (root.classList.contains('iv')) { patchIron(root, st, ctx, () => renderInventory.patch(body, ctx)); return; }
  patchToolbar(root, st, ctx);
  patchDoll(root, st, ctx);
  patchWeights(root, st);
  patchGrid(root, st, ctx);
  patchFoot(root, st);
  patchSlotLine(root, st, ctx);
  patchPieceStrip(root, st, ctx);
  patchTools(root, st, ctx);
  patchCacheLine(root, st, ctx);
  patchAdvanced(root, st, ctx);
  cls(root, 'is-pending', st.sc.pending);
  fitNow(root);
  if (root.classList.contains('is-carry')) { backToLine(root, st); return; }
  keepPickClear(root, st);
  showSlotLine(root, st);
  backToLine(root, st);
  closeOwnMenu(ctx, st);
};

/* A repaint closes this window's own menu only: a world or chat menu stays open. */
const closeOwnMenu = (ctx, st) => { if (!st.sc.menu) closeFloatMenu(ctx.doc, st.sc.menuOwner || null); };

/* THE NEW INVENTORY (?ui=iron): its code and sheet come once, then every patch is iron.js's; the repaint, the focus and the menu are this window's own */
function patchIron(root, st, ctx, repaint) {
  if (!IRON.body) {
    IRON.load(() => { if (typeof ctx.refresh === 'function') ctx.refresh('inventory'); });
    text(root.querySelector('.iv-wait'), IRON.words());
    return;
  }
  if (!root.hasAttribute('data-iv')) { root.innerHTML = IRON.body.ironHtml(ctx.glyphs); root.setAttribute('data-iv', ''); }
  IRON.body.foldMore(root);
  patchCacheLine(root, st, ctx);
  IRON.body.patchIronBag(root, st, ctx, overBagWords);
  cls(root, 'is-pending', st.sc.pending);
  fitNow(root, repaint);
  backToLine(root, st);
  closeOwnMenu(ctx, st);
}

/* CARRY OVER SHUT: the slot line is back where the press was, and the press has the hand again (keys and readers go on from there). */
function backToLine(root, st) {
  const { sc } = st, was = sc.carryFrom;
  if (sc.carry) { sc.carryFrom = sc.carry; return; }
  if (!was) return;
  sc.carryFrom = null;
  const b = root.querySelector('.hw-piece-fits [data-hs-act="carry-piece"][data-piece="' + was.replace(/[^\w-]/g, '') + '"]');
  if (!b) return;
  b.closest('.hw-fit').scrollIntoView({ block: 'nearest' });
  b.focus({ preventScroll: true });
}

/* the head while Carry over's page stands: its name, and Back to the bag (window-head.js paintHead) */
const carrying = (ctx) => !!(ctx.character && scratchOf(ctx.character).carry);
renderInventory.inner = (ctx) => (carrying(ctx) ? 'carry-back' : null);
renderInventory.title = (ctx) => (carrying(ctx) ? t(upgrades(freePiecesOf(ctx.character).find((p) => p.id === scratchOf(ctx.character).carry)) ? 'bag.sig_upgrade' : 'bag.carry') : null);
renderInventory.events = INVENTORY_EVENTS;
renderInventory.act = function act(ctx, body, action, ev, el) {
  const repaint = () => renderInventory.patch(body, ctx);
  if (IRON.body && ev.type === 'click' && IRON.body.actStoreRow(ctx, action, repaint)) return true;   // ?ui=iron: its row beside Storage
  if (IRON.body && IRON.body.actItem(ctx, action, ev, el, repaint)) return true;   // ?ui=iron: Item Details (item-acts.js)
  return actInventory(ctx, body, action, ev, el, repaint);
};
