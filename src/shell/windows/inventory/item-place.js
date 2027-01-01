// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/item-place.js — WHERE THE ITEM DETAILS WINDOW STANDS (?ui=iron): the boxes read off the screen, the place decided by
// placePane. It moves with the Inventory (it is the window's own child), stays clear of the other windows and the party's cards,
// and ends over the action bar.
//
//   placeItem(root, pane, ctx, on)   its side and width, before it is filled: { slim, short, tiny }
//   seatItem(root, pane, key)        its height, once it is; it never shrinks while item `key` is open
// A hunt at 1366 x 768 leaves too little beside the whole Inventory: the Combat column folds and the party's cards narrow while an item is open
// (`is-tight`, iron-inventory.css), and both come back when it closes. Layout reads only while something is picked.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/details.js';
import { cls, markup, style } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { phoneLook } from '../../../render/phone-look.js';

export const SHORT_VIEW = 900;
const WANT = 484, TIGHT_UNDER = 440, TINY_VIEW = 740, EDGE = 8, PLATE = 26, CARDS = 160, LAP = 40;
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
  if (!on || !frame || !view || !frame.offsetWidth) { cls(root, 'is-tight', false); cls(pane, 'is-lapping', false); return { slim: false, short: false, tiny: false }; }
  if (phoneLook(root.ownerDocument)) { for (const c of ['is-over', 'is-short', 'is-tiny']) cls(pane, c, false); return { slim: true, short: false, tiny: false }; }   // a phone's is a sheet from the foot (styles/phone-pages.css)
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
  const r = root.getBoundingClientRect(), scale = root.offsetWidth ? r.width / root.offsetWidth : 1, tiny = view.innerHeight < TINY_VIEW;
  cls(pane, 'is-short', short);
  cls(pane, 'is-tiny', tiny);
  cls(pane, 'is-over', at.side === 'over');
  style(pane, 'width', Math.round(at.width / scale) + 'px');
  style(pane, 'left', Math.round((at.x - r.left) / scale) + 'px');
  return { slim: at.width / scale < PANE.slim, short, tiny };
}

/** Where Open Chat's top stands: in Chat's own corner, and under a window that reaches down over it (hunting review 2026-12-23 H140: it lay on the frame's corner)
    while there is room beside the action bar `bar`. Boxes on the page, `press` { w, h }. Pure. */
export function chatPressAt(pane, chat, press, bar, high) {
  const home = chat.bottom - press.h, under = pane.bottom + PANE.gap;
  if (home >= under || chat.left >= pane.right || chat.left + press.w <= pane.left) return home;
  return under + press.h <= high && !(bar && chat.left + press.w > bar.left && chat.left < bar.right && under + press.h > bar.top) ? under : home;
}

/** Its top is the Inventory's, higher when it is too tall to end over the action bar there, and it scrolls only when neither is enough. An Inventory that rose
    over the bar (../../window-fit.js) put it away, so the World's foot is the floor: 150 px stood empty under a Trait out of view (week audit 89). */
const HELD = new WeakMap();
export function seatItem(root, pane, key) {
  const frame = root.closest('.hs-win'), doc = root.ownerDocument, view = doc.defaultView;
  if (!frame || !view || !frame.offsetHeight || phoneLook(doc)) return;
  const r = root.getBoundingClientRect(), scale = root.offsetWidth ? r.width / root.offsetWidth : 1, f = box(frame);
  /* over the Inventory it covers the whole of it, so no second frame shows under its foot */
  style(pane, 'min-height', pane.classList.contains('is-over') ? Math.round(f.height / scale) + 'px' : '');
  const p = box(pane);
  const layer = frame.closest('.hs-layer'), bar = frame.hasAttribute('data-hs-over') ? null : doc.querySelector('[data-hs-widget="action-bar"]'), top = doc.querySelector('[data-hs-widget="hunt-topbar"]'), b = bar && box(bar), h = top && box(top.querySelector('.ht-bar.is-iron') || top);
  const roof = (h && drawn(h) && h.right > p.left && h.left < p.right ? h.bottom + PANE.gap : layer ? box(layer).top : EDGE) + PLATE / 2;
  const body = pane.querySelector('.it-body'), own = p.height - body.getBoundingClientRect().height + body.scrollHeight * scale;
  /* as tall as it has been for this item at this width: a question, a Loot Rule or Show Summary leaves the presses where they were (H45) */
  const was = HELD.get(pane), held = was && was.key === key && Math.abs(was.width - p.width) < 1 ? was.tall : 0, tall = Math.max(own, held);
  HELD.set(pane, { key, width: p.width, tall });
  /* it ends over Chat where it fits there, else over the action bar, and Chat folds to one press until it closes (`is-lapping`, iron-inventory.css) */
  const chat = doc.querySelector(CHAT), c = chat && box(chat), meets = !!c && drawn(c) && c.right > p.left && c.left < p.right, laps = pane.classList.contains('is-lapping'), clear = meets && !laps && c.top - PANE.gap - Math.min(f.top, roof) >= tall;
  const chatPress = meets ? pane.querySelector('.it-chat').offsetHeight * scale + PANE.gap : 0;   // with no bar to stand over, Open Chat keeps its row under it
  const floor = (clear ? c.top : b && drawn(b) ? b.top : view.innerHeight - chatPress) - PANE.gap;
  const y = Math.max(Math.min(f.top, roof), Math.min(f.top, floor - tall));
  style(pane, 'top', Math.round((y - r.top) / scale) + 'px');
  style(pane, 'max-height', Math.floor((floor - y) / scale) + 'px');
  if (tall > p.height) style(pane, 'min-height', Math.floor(Math.min(tall, floor - y) / scale) + 'px');
  const over = meets && (laps || Math.min(floor, y + Math.max(tall, p.height)) > c.top);
  cls(pane, 'is-lapping', over);
  if (over) {
    const press = pane.querySelector('.it-chat'), o = box(pane), at = chatPressAt(o, c, { w: press.offsetWidth * scale, h: press.offsetHeight * scale }, b && drawn(b) ? b : null, view.innerHeight);
    style(press, 'left', Math.round((c.left - o.left) / scale - pane.clientLeft) + 'px');
    style(press, 'top', Math.round((at - o.top) / scale - pane.clientTop) + 'px');
  }
  /* the presses stay in view while the reading scrolls; their reasons are the first thing to go under the edge */
  const why = pane.querySelector('.it-why');
  style(pane.querySelector('.it-acts'), 'bottom', why ? -(why.offsetHeight + 2) + 'px' : '');
  if (!WATCHED.has(body)) { WATCHED.add(body); body.addEventListener('scroll', () => tellBelow(pane), { passive: true }); }
  tellBelow(pane);
}

/* What the presses hide is said on a line over them, and a press on it goes there: at 1366 x 641 the heroes' rows were under them with nothing to show it
   (2026-12-23). It names the heroes out of view; with none, that there is more. */
const WATCHED = new WeakSet(), STRIP = 20;
function tellBelow(pane) {
  const body = pane.querySelector('.it-body'), below = pane.querySelector('.it-below'), acts = pane.querySelector('.it-acts'), why = pane.querySelector('.it-why');
  const more = !pane.querySelector('.it-ask') && body.scrollHeight - body.clientHeight - body.scrollTop > 1;
  let n = 0;
  if (more) {
    const scale = body.offsetHeight ? body.getBoundingClientRect().height / body.offsetHeight : 1, line = acts.getBoundingClientRect().top - STRIP * scale;
    n = [...pane.querySelectorAll('.it-rows > li')].filter((e) => e.getBoundingClientRect().bottom > line + 2).length;
    style(below, 'bottom', acts.offsetHeight - (why ? why.offsetHeight + 2 : 0) + 'px');
  }
  markup(below, more ? IK.btn(n ? t('details.below_heroes', { count: n }) : t('details.below'), { act: 'it-below', link: true }) : '');
}
/** The press on that line: to the foot of the reading. */
export function toFoot(el) { const b = el.closest('.it-body'); if (b) b.scrollTop = b.scrollHeight; }

/* The alerts and plates stand clear of this window as of any other (hud-room.js inTheWay): it is part of the Inventory's, so no size the shell
   watches changes with it, and "Party ended" lay over the heroes' verdicts for minutes (town review T63). Asked when it opens, moves or closes. */
const STOOD = new WeakMap();
export function tellHud(pane, ctx) {
  const b = pane.classList.contains('is-on') ? box(pane) : null, at = b && drawn(b) ? [b.left, b.top, b.right, b.bottom].map(Math.round).join() : '';
  if ((STOOD.get(pane) || '') === at) return;
  STOOD.set(pane, at);
  if (typeof ctx.place === 'function') ctx.place();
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
