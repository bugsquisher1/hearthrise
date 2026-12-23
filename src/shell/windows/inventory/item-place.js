// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/item-place.js — WHERE THE ITEM DETAILS WINDOW STANDS (?ui=iron): the boxes read off the screen, the place decided by
// placePane. It moves with the Inventory (it is the window's own child), stays clear of the other windows and the party's cards,
// and ends over the action bar.
//
//   placeItem(root, pane, ctx, on)   its side and width, before it is filled: { slim, short }
//   seatItem(root, pane)             its height, once it is
// A hunt at 1366 x 768 leaves too little beside the whole Inventory: the Combat column folds and the party's cards narrow while an item is open
// (`is-tight`, iron-inventory.css), and both come back when it closes. Layout reads only while something is picked.
// ════════════════════════════════════════════════════════════════════════
import { cls, style } from '../../../render/paint.js';

const WANT = 484, TIGHT_UNDER = 440, SHORT_VIEW = 900, EDGE = 8, PLATE = 26, CARDS = 160, LAP = 40;
const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
const CHAT = '[data-hs-win="chat"]:not(.is-leaving)';
const drawn = (b) => b.width > 0 && b.height > 0;

/* what the pane may not cover: the windows open beside this one, the party's cards (`party`). A window this one already lies over is behind it.
   The see-through Chat (`soft`) gives way before the bag does: open in town at 1366 x 768 it left no room, and every item picked hid the whole Inventory */
function blocksOf(frame) {
  const doc = frame.ownerDocument, f = box(frame);
  return [...doc.querySelectorAll('.hs-win:not(.is-leaving), [data-hs-widget="party"]')].filter((e) => e !== frame)
    .map((e) => Object.assign(box(e), { party: e.matches('[data-hs-widget]'), soft: e.matches(CHAT) })).filter((b) => drawn(b) && b.top < f.bottom && b.bottom > f.top && (b.party || Math.min(b.right, f.right) - Math.max(b.left, f.left) < LAP));
}
const cards = (blocks, w) => blocks.map((b) => (b.party ? Object.assign({}, b, { right: b.left + w }) : b));

/* the px the Combat column and the party's cards take, kept from when they were last drawn whole: the frame is read as if it were there, so an idle pass writes nothing */
const COL = new WeakMap(), PARTY = new WeakMap();
const moved = (f, by, rightHeld) => Object.assign({}, f, rightHeld ? { left: f.left - by } : { right: f.right + by });

export function placeItem(root, pane, ctx, on) {
  const frame = root.closest('.hs-win'), view = root.ownerDocument.defaultView;
  if (!on || !frame || !view || !frame.offsetWidth) { cls(root, 'is-tight', false); return { slim: false, short: false }; }
  const short = view.innerHeight < SHORT_VIEW, blocks = blocksOf(frame), was = root.classList.contains('is-tight'), held = !frame.classList.contains('is-floating');
  const col = root.querySelector('.iv-col'), set = col && col.parentElement;
  if (!was && col) COL.set(root, col.offsetWidth ? col.getBoundingClientRect().right - set.firstElementChild.getBoundingClientRect().right : 0);
  const party = blocks.find((b) => b.party);
  if (!was && party) PARTY.set(root, party.width);
  const gain = COL.get(root) || 0, now = box(frame), whole = was ? moved(now, gain, held) : now;
  const place = (among) => {
    const seat = (f, w) => placePane(f, party ? cards(among, w) : among, EDGE, view.innerWidth - EDGE, WANT);
    const at = seat(whole, PARTY.get(root));
    if (!gain || (at.side !== 'over' && at.width >= TIGHT_UNDER)) return { at, tight: false };
    const then = seat(moved(whole, -gain, held), CARDS);
    return then.side !== 'over' && (at.side === 'over' || then.width > at.width) ? { at: then, tight: true } : { at, tight: false };
  };
  const first = place(blocks), { at, tight } = first.at.side === 'over' && blocks.some((b) => b.soft) ? place(blocks.filter((b) => !b.soft)) : first;
  if (tight) style(frame, '--iv-tight', Math.round((whole.right - whole.left - gain) / (box(frame).width / frame.offsetWidth)) + 'px');
  cls(root, 'is-tight', tight);
  const r = root.getBoundingClientRect(), scale = root.offsetWidth ? r.width / root.offsetWidth : 1;
  cls(pane, 'is-short', short);
  cls(pane, 'is-over', at.side === 'over');
  style(pane, 'width', Math.round(at.width / scale) + 'px');
  style(pane, 'left', Math.round((at.x - r.left) / scale) + 'px');
  return { slim: at.width / scale < PANE.slim, short };
}

/** Its top is the Inventory's, higher when it is too tall to end over the action bar there, and it scrolls only when neither is enough. */
export function seatItem(root, pane) {
  const frame = root.closest('.hs-win'), doc = root.ownerDocument, view = doc.defaultView;
  if (!frame || !view || !frame.offsetHeight) return;
  const r = root.getBoundingClientRect(), scale = root.offsetWidth ? r.width / root.offsetWidth : 1, f = box(frame);
  /* over the Inventory it covers the whole of it, so no second frame shows under its foot */
  style(pane, 'min-height', pane.classList.contains('is-over') ? Math.round(f.height / scale) + 'px' : '');
  const p = box(pane);
  const layer = frame.closest('.hs-layer'), bar = doc.querySelector('[data-hs-widget="action-bar"]'), top = doc.querySelector('[data-hs-widget="hunt-topbar"]'), b = bar && box(bar), h = top && box(top.querySelector('.ht-bar.is-iron') || top);
  const roof = (h && drawn(h) && h.right > p.left && h.left < p.right ? h.bottom + PANE.gap : layer ? box(layer).top : EDGE) + PLATE / 2;
  const body = pane.querySelector('.it-body'), tall = p.height - body.getBoundingClientRect().height + body.scrollHeight * scale;
  /* it ends over Chat where it fits there, else over the action bar */
  const chat = doc.querySelector(CHAT), c = chat && box(chat), clear = !!c && drawn(c) && c.right > p.left && c.left < p.right && c.top - PANE.gap - Math.min(f.top, roof) >= tall;
  const floor = (clear ? c.top : b && drawn(b) ? b.top : view.innerHeight) - PANE.gap;
  const y = Math.max(Math.min(f.top, roof), Math.min(f.top, floor - tall));
  style(pane, 'top', Math.round((y - r.top) / scale) + 'px');
  style(pane, 'max-height', Math.floor((floor - y) / scale) + 'px');
  /* the presses stay in view while the reading scrolls; their reasons are the first thing to go under the edge */
  const why = pane.querySelector('.it-why');
  style(pane.querySelector('.it-acts'), 'bottom', why ? -(why.offsetHeight + 2) + 'px' : '');
}

/* THE ITEM DETAILS WINDOW'S PLACE: beside the Inventory, never over it while there is room (owner's review 2026-12-22: overlapping windows). */
/** The least width the Item Details window reads at; under `SLIM` its rows drop to two columns. */
export const PANE = Object.freeze({ gap: 4, least: 384, slim: 420 });

/** Where a pane `want` px wide stands beside `frame`: { side: 'left' | 'right' | 'over', x, width }. `blocks`: the boxes it must not cover (other
 *  windows, the party's cards) on the same rows; `lo` and `hi`: the World's own edges. The nearest free place on the left, then on the right, each
 *  whole before either narrowed; with neither, over the frame itself. Pure. */
export function placePane(frame, blocks, lo, hi, want) {
  const { gap, least } = PANE, spots = [];
  const lefts = [frame.left, ...blocks.filter((b) => b.left < frame.left).map((b) => b.left)].sort((a, b) => b - a);
  const rights = [frame.right, ...blocks.filter((b) => b.right > frame.right).map((b) => b.right)].sort((a, b) => a - b);
  for (const e of lefts) {
    const stop = Math.max(lo, ...blocks.filter((b) => b.left < e - gap).map((b) => Math.min(b.right, e) + gap));
    spots.push({ side: 'left', x: 0, edge: e - gap, width: e - gap - stop });
  }
  for (const e of rights) {
    const stop = Math.min(hi, ...blocks.filter((b) => b.right > e + gap).map((b) => Math.max(b.left, e) - gap));
    spots.push({ side: 'right', x: e + gap, edge: 0, width: stop - e - gap });
  }
  const s = spots.find((p) => p.width >= want) || spots.filter((p) => p.width >= least).sort((a, b) => b.width - a.width)[0];
  if (!s) return { side: 'over', x: frame.left, width: frame.right - frame.left };
  const width = Math.min(want, Math.floor(s.width));
  return { side: s.side, x: Math.round(s.side === 'left' ? s.edge - width : s.x), width };
}
