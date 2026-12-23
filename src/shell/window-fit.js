// ════════════════════════════════════════════════════════════════════════
// src/shell/window-fit.js — A WINDOW OPENS WHOLE: NOTHING IN IT IS CUT OFF BY THE FRAME, THE BAR OR THE SCREEN.
//
// Tyler 2026-11-11, the Hunts window at 1014x652: "when I open a menu, part of it shouldn't automatically be cut off
// like this." The shell's one rule for every window (docked, floating, modal or a phone's sheet), applied here after
// each layout pass and each repaint:
//   1. HEIGHT. A window is as tall as its content, up to the World less its margins, never taller. A docked window
//      ends above the bottom bar (hud.js dockCap, so a window that grows never moves the bar) only while that leaves
//      it DOCK_ROOM_PX or more; on a shorter World a window whose content needs more rises over the bar, which stays
//      where it is, under it (window-manager.js overBar). A row with `rise` (Hunt prep: its own bar sits at its foot) rises
//      whenever its content needs more, at any height; so does an L window under ?ui=iron (src/render/ui-skin.js: a map or a board),
//      never an S or M one (play-test 2026-12-21 P1-1: the Hunt Report and the bag lay over the bar's right half). A floating
//      window is held wholly inside the World.
//   2. A STICKY FOOT TAKES ITS OWN ROOM. A foot that sticks to a scroll region's bottom (Enter, Save, Send) is measured
//      out of that region's visible height, so the row it would lie on counts as cut.
//   3. A WHOLE ROW AT THE FOOT. As it opens (never while the player has it scrolled, nor once they have pressed in it: `kept`) a
//      scroll region shows no row cut through: it ends on the top of the row its foot line crosses (that row starts below, whole, one scroll away). Rows are found, not declared: the outermost box
//      the line crosses that is repeated beside its like (a list's line, a bag's slot, a creature grid's card, a
//      paragraph among paragraphs), so no window lists its rows. A section head whose section starts below the foot line goes with it (QA pass 11:
//      an "Enemies" with no enemies), and where that is more than the region may give up, the row stays, its top in view. Display only: nothing here reads or writes the game.
// mutant-anchors: tests/alpha-windows.mjs AW-90
// ════════════════════════════════════════════════════════════════════════
import { dockCap } from './hud.js';
import { overBar } from './window-manager.js';
import { underTarget } from './iron-place.js';
import { topEdge } from './iron-sizes.js';

const TRIM = 'data-hs-trim';
/* The px each whole row of a list that rests on its rows (scroll-snap on y) takes of what it gave up (QA pass 11: four hunts over 51 px of nothing). */
const MORE = '--hs-row-more';
/* The scroll regions a player has pressed in, and (seen) those an earlier task's pass fitted: the window has opened.
   A LIST THAT STANDS SCROLLED KEEPS ITS HEIGHT, WHATEVER SCROLLED IT (GitHub run 47041810311, AW-65: a press's answer slid Storage's stack 2 px
   from under the hand). One scrolled with no press in it (Tab, a link's row) was fitted afresh by the next repaint: where it stood its last rows end
   whole, so it was handed back the room it gave up at rest, and a list at its end slid by that room (Storage 6 px, Shop 24, the Market 35, Hunts
   39). Back at its top it is fitted again: a pass there moves no row. */
const held = new WeakSet(), seen = new WeakSet();
const kept = (e) => held.has(e) || (e.scrollTop > 0 && seen.has(e));
/* A HELD LIST AT ITS TOP TAKES ROOM THAT CAME FREE, when it is this much or more (playtest loop 11: the Farm's coach card closed on Tend's
   press, and its plots stayed cut at the height the card had left them). At its top a taller list moves no row. */
const FREED_PX = 48;
const HOLD = ['pointerdown', 'keydown'];
function watch(frame, view) {
  /* A TAB GIVES THE REGION BACK: what it holds next is another pane's, so the height the player kept for this one is measured afresh (the Work
     window's Skills, opened from a Jobs list trimmed to a whole row, kept that list's height and cut its last row 21 px short at 922x423) */
  const take = (ev) => {
    const tab = ev.target.closest('[role="tab"]');
    for (let a = ev.target; a && a !== frame; a = a.parentElement) { if (tab) held.delete(a); else if (scrolls(a, view)) held.add(a); }
  };
  for (const type of HOLD) frame.addEventListener(type, take, { passive: true, capture: true });
}
/* A row hidden by this little is whole to the eye (its border, its pad). */
const CUT_MIN_PX = 4;
/* A region never gives up more than this share of its height to end on a whole row, and more than half of that only while it keeps
   READ_MIN_PX: a row taller is read by
   scrolling, and a phone's ground page keeps its room to read (tests/phone-touch.mjs PH-25). */
const ROW_SHARE = 0.5;
const READ_MIN_PX = 200;
const FLOW_OUT = /sticky|absolute|fixed/;
/* A part of the window (a pane, a box of the Tower's column, a page of the Book) is looked into, never a row (QA pass 11: the Tower at 1366x768, a
   pane among its hidden ones, was cut to its tabs, the Book at 1440x900 to its contents). Nor is a whole list beside another: its lines are the
   rows (2026-12-18: the Shop's gear, tool and seed lists, its Rares and its stacks each went as one row, 130 px of the window and more). */
const PART = /^(SECTION|ARTICLE|UL|OL|DL)$/;

const ironRoot = (w) => w.ownerDocument.documentElement.getAttribute('data-ui') === 'iron';

/** The height a docked window counts for the widgets beside it: over the bar, only the part above it (the bar stays put). */
export function dockedHeight(w) {
  const cap = Number(w.getAttribute('data-hs-over'));
  return cap > 0 ? Math.min(cap, w.offsetHeight) : w.offsetHeight;
}

/** Rule 1 for the docked windows in `layer`: each one's top and max height, from the bottom bars under it (`bars`, the shell's px).
 *  THE HUNT'S CONTROLS STAY IN REACH (`hunt`, play gate 2026-11-13: at 1280x720 the bag docked in town lay over Leave hunt and the
 *  bar's Setup, Target and stance; Tyler 10-25: "Not having it there is dangerous for the player"). In a hunt no window rises over
 *  the bar, and a docked window whose column crosses a top bar (`hunt.tops`, the rows marked keepClear) starts one gap below it.
 *  `floor`: the navigation dock under ?ui=iron (iron-dock.js), which no S or M window lies over, risen or not; an L window covers it (iron-hud.css). */
export function fitDocked(layer, bars, gap, hunt = null, floor = [], crest = []) {
  for (const w of layer.querySelectorAll('.hs-win:not(.is-floating):not(.is-modal)')) {
    if (hunt) clearTops(w, hunt.tops, gap, hunt.soft, bars, layer.clientHeight);
    else if (w.style.top) w.style.top = '';
    const at = { left: w.offsetLeft, top: w.offsetTop, width: w.offsetWidth, height: w.offsetHeight }, stand = w.classList.contains('is-size-l') ? [] : floor;
    const under = bars.concat(stand), cap = under.length ? dockCap(at, under, gap) : null;
    let over = false;
    /* under ?ui=iron an L window (a map or a board) and the Hunt Report (size r: the owner's design, a whole stage) rise over the bar in town
       whenever their content needs the room; an S or M window stands
       above it and fits its content to that room (play-test 2026-12-21 P1-1: the Hunt Report and the bag covered the bar's right half; the
       bag recomposes instead, inventory/iron.js); in a hunt nothing rises, as ever */
    const rise = w.classList.contains('is-rise') || (ironRoot(w) && (w.classList.contains('is-size-l') || w.classList.contains('is-size-r')));
    if (cap !== null && !hunt && overBar(cap, Infinity, rise)) {
      /* what it needs: its height with no cap and no trims (the frame's own CSS still holds it inside the World) */
      clearTrims(w);
      if (w.style.maxHeight) w.style.maxHeight = '';
      /* a few px short is no reason to cover the bar: the page gives them up (the 2560 Hunts window needs 6) */
      over = overBar(cap + (ironRoot(w) ? gap : 0), w.offsetHeight, rise);
    }
    const least = over && stand.length ? dockCap(at, stand, gap) : null;
    const v = over ? (least === null ? '' : least + 'px') : cap === null ? '' : cap + 'px';
    if (w.style.maxHeight !== v) w.style.maxHeight = v;
    dockedCap.set(w, v ? parseFloat(v) : null);
    if (over) w.setAttribute('data-hs-over', String(cap)); else w.removeAttribute('data-hs-over');
    if (w.classList.contains('is-centred')) midway(w, over ? least : cap, layer.clientHeight - gap - at.top, over ? null : dockCap(at, crest, gap));
    trimEnds(w);
  }
  for (const w of layer.querySelectorAll('.hs-win.is-floating:not(.is-home)')) holdInside(w, layer, gap, floor, bars);
  for (const w of layer.querySelectorAll('.hs-win.is-modal')) { if (ironRoot(w)) liftModal(w, bars, gap, hunt ? hunt.tops : [], layer.clientHeight); trimEnds(w); }
}


/* HOW FAR DOWN A CENTRED WINDOW STANDS (?ui=iron, iron-sizes.js centreDocked): midway in the room it has (`cap`, else down to the World's foot).
   While it opens it follows its content; once pressed in it stays where it stands, so no tab moves it under the hand, and steps up only by what it
   needs to end above the bar. One short enough also ends above the bar's hearth (`crest`), which rises over the bar's middle. A `translate`, which no layout box counts (offsetTop is still its docked top): dropOf reads it. */
const pressed = new WeakSet(), drops = new WeakMap();
export const dropOf = (w) => (w.classList.contains('is-centred') && drops.get(w)) || 0;
function midway(w, cap, room, crest) {
  if (!drops.has(w)) for (const type of HOLD) w.addEventListener(type, () => pressed.add(w), { passive: true, capture: true });
  const foot = cap === null ? room : cap, h = w.offsetHeight;
  const drop = dropTo((crest === null ? foot : Math.min(crest, foot)) - h, pressed.has(w) ? drops.get(w) : null), v = drop ? '0 ' + drop + 'px' : '';
  drops.set(w, drop);
  if (w.style.translate !== v) w.style.translate = v;
}

/* A MODAL POPUP under ?ui=iron stands midway between the top bar and the action bar where it fits there, not midway in the World with its foot on the
   bar (1911 x 936, the owner's screen); one the player dragged stays put. The Hunt Report too tall for it says so, and the bar waits (iron-hud.css).
   A popup hangs by its middle (shell.css translate -50%), so offsetTop is that middle, whatever row of CSS set it.
   IN A HUNT it opens under the hunt's bar (`tops`), so Report and Leave Hunt stay in view, and takes the room to the action bar at most, the rest a
   scroll away (hunting review H58, at 1366x768). The Hunt Report, a whole stage, may go on to the World's foot (`room`): the action bar waits then.
   The death card stands where its sheet puts it, never by its middle (early.css): it is left there. */
function liftModal(w, bars, gap, tops, room) {
  const foot = Math.min(...bars.map((q) => q.top), Infinity), moved = w.classList.contains('is-moved'), stage = w.classList.contains('is-size-r');
  const own = !moved && w.ownerDocument.defaultView.getComputedStyle(w).transform === 'none';
  const head = Number.isFinite(foot) && !own ? Math.max(0, ...tops.filter((q) => q.width > 0 && q.height > 0).map((q) => Math.round(q.top + q.height + gap))) : 0;
  const cap = head ? (stage ? room : foot) - gap - head + 'px' : '';
  if (w.style.maxHeight !== cap) w.style.maxHeight = cap;
  const h = w.offsetHeight, up = liftOf(h, moved ? 0 : w.offsetTop, foot, gap), low = head > 0 && !moved;
  const by = low ? underHead(h, w.offsetTop, head, up) : up, v = by ? '0 ' + -by + 'px' : '';
  if (w.style.translate !== v) w.style.translate = v;
  if (stage && (low ? head + h + gap > foot : up === null)) w.setAttribute('data-hs-over', String(foot)); else w.removeAttribute('data-hs-over');
}

/** How far a window `h` tall whose middle is at `mid` rises to stand midway above a bar at `foot`: null when it fits only over the bar. Pure. */
export const liftOf = (h, mid, foot, gap) => (!Number.isFinite(foot) ? 0 : h > foot - 2 * gap ? null : Math.max(0, Math.round(mid - foot / 2)));

/** The same in a hunt (`up`, null: it fits only over the bar): never so far that its top passes `head`, one gap under the hunt's bar (below 0: down to it). Pure. */
export const underHead = (h, mid, head, up) => Math.min(up || 0, Math.floor(mid - h / 2 - head));

/** Half the room to `spare`, or where it stood (`was`) while that still fits. Pure. */
export const dropTo = (spare, was) => Math.max(0, was === null || was === undefined ? Math.round(spare / 2) : Math.min(was, Math.round(spare)));

/* A docked window in a hunt: its own top (its CSS), or one gap under the lowest top bar whose column it crosses. */
function clearTops(w, tops, gap, soft = [], bars = [], foot = Infinity) {
  if (w.style.top) w.style.top = '';
  const home = w.offsetTop, left = w.offsetLeft, right = left + w.offsetWidth;
  const under = tops.filter((q) => q.width > 0 && q.height > 0 && q.left < right + gap && left < q.left + q.width + gap && q.top + q.height + gap > home);
  let top = under.length ? Math.round(Math.max(...under.map((q) => q.top + q.height)) + gap) : home;
  /* ...and below a part that only needs the room (the target's frame under ?ui=iron) while the window still ends above the bar */
  const floor = Math.min(foot, ...bars.filter((q) => q.left < right && left < q.left + q.width).map((q) => q.top));
  /* ...measured at the height its content needs, not at the cap the last pass gave it: a window first painted short (its list still loading)
     dropped under the frame, was capped to the room left there, and then always "fit" (fin3, 20-work-hunting: Work cut at 1366) */
  for (const q of soft || []) top = underTarget(top, left, right, needed(w), q, floor, gap);
  if (top !== home) w.style.top = top + 'px';
}

/** A docked window's height with no cap from the last pass (its frame's own CSS still holds it inside the World); the cap is put back. */
export function needed(w) {
  const was = w.style.maxHeight;
  if (!was) return w.offsetHeight;
  w.style.maxHeight = '';
  const h = w.offsetHeight;
  w.style.maxHeight = was;
  return h;
}

/* Rule 1 for a floating window: its foot inside the World, its head first (the place the manager keeps is unchanged); under ?ui=iron its foot
   also above the dock and the line over it where its column crosses them (`floor`), so a window dragged low on a large screen never lies
   under the menu on a smaller one (final play-through 2026-12-22, 18-dock-over-inventory), and it stays as tall as the dock let it be: a drag
   by the title never grows it (town review 2026-12-23), and it is never taller than the room over the menu. Each pass measures from the place
   it was put, not from where the last pass held it: a page still loading has its menu at the top for a moment, and a Chat over the menu's
   column was pushed to the top of the screen and stayed there (hunting review 2026-12-22, H28). */
const dockedCap = new WeakMap(), heldAt = new WeakMap();
function holdInside(w, layer, gap, floor = [], bars = []) {
  const room = footRoom(w.offsetLeft, w.offsetWidth, layer.clientHeight, floor, gap), iron = ironRoot(w);
  if (iron && !w.classList.contains('is-sized')) {
    const v = floatCap(dockedCap.get(w), room - topEdge(true), Math.min(...bars.map((q) => q.top), Infinity) - 2 * gap) + 'px';
    if (w.style.maxHeight !== v) w.style.maxHeight = v;
    if (!w.classList.contains('is-size-l')) w.removeAttribute('data-hs-over');   // dragged clear of the bar, it no longer stands over it
  }
  const was = iron ? heldAt.get(w) : null, same = !!was && was.top === w.style.top;
  const at = heldTop(same ? was.put : w.offsetTop, w.offsetHeight, room, topEdge(iron));
  if (at.top !== at.put || same) { const v = at.top + 'px'; if (w.style.top !== v) w.style.top = v; }
  if (at.top !== at.put) heldAt.set(w, { put: at.put, top: w.style.top }); else heldAt.delete(w);
  trimEnds(w);
}

/** Where a window put at `put` stands while its foot may reach `room`: there, or higher, its head first and never over `edge`. Pure. */
export const heldTop = (put, height, room, edge = 0) => ({ put, top: put + height > room ? Math.max(edge, room - height) : put });

/** How tall a floating window may be: what the dock last gave it (`was`; null: all it needed), or for one that opens where the player left it the room
 *  over the action bar (`over`), and never more than `room`. Pure. */
export const floatCap = (was, room, over) => Math.min(room, was === undefined ? over : was === null ? Infinity : was);

/** How far down a floating window `width` px wide at `left` may reach: the World's foot, or one gap above the highest `floor` box its column
 *  crosses. Pure. */
export function footRoom(left, width, worldHeight, floor, gap) {
  const tops = floor.filter((q) => q.width > 0 && q.height > 0 && q.left < left + width && left < q.left + q.width).map((q) => q.top);
  return Math.min(worldHeight, ...tops) - gap;
}

/** Undo every trim inside `root`, so the frame is measured as its content draws it. */
function clearTrims(root) {
  for (const e of root.querySelectorAll('[' + TRIM + ']')) if (!kept(e)) { e.style.maxHeight = ''; e.style.removeProperty(MORE); e.removeAttribute(TRIM); }
}

/* WHAT A PASS MEASURES, as the last pass left it: the view, the frame's box, and each scroll region's content, size, scroll and hold. While
   it is unchanged the pass would make the same trims again, so it writes nothing (perf-budget PB-QUIET, v0.2.142: a trimmed Hunt summary
   repainting in a still town undid and re-made the same trim four times a second, 16 DOM changes a second). */
const lastPass = new WeakMap();
function passInputs(frame, view) {
  let sig = view.innerWidth + 'x' + view.innerHeight + '|' + frame.offsetWidth + 'x' + frame.offsetHeight + '|' + frame.style.maxHeight;
  for (const s of frame.querySelectorAll('*')) {
    if (!s.hasAttribute(TRIM) && !scrolls(s, view)) continue;
    /* ...and the room it stands in: a tip strip that left gave its parent height back, and the held region alone would never have told */
    sig += '|' + s.scrollHeight + ',' + s.clientHeight + ',' + s.scrollTop + ',' + s.childElementCount + ',' + s.parentElement.clientHeight + (held.has(s) ? ',held' : '');
  }
  return sig;
}

/** Rules 2 and 3 for one window: each scroll region in it ends on a whole row. Run after a layout pass and a repaint. */
export function trimEnds(frame) {
  if (!frame || frame.classList.contains('is-sized')) return;   // a window the player sized (Chat) keeps the size it was given
  const view = frame.ownerDocument.defaultView;
  if (!lastPass.has(frame)) watch(frame, view);
  if (lastPass.get(frame) === passInputs(frame, view)) return;   // nothing the pass measures has moved: its trims stand, nothing is written
  let stands = false;
  for (const e of frame.querySelectorAll('[' + TRIM + ']')) if (held.has(e) && !e.scrollTop && e.style.maxHeight) {
    const was = e.style.maxHeight, h = e.offsetHeight;
    e.style.maxHeight = '';
    if (e.offsetHeight - h >= FREED_PX) held.delete(e); else e.style.maxHeight = was;
  }
  clearTrims(frame);
  /* outer regions first (document order): a region that a nested one crosses gives the nested one the cut */
  for (const s of frame.querySelectorAll('*')) {
    if (!scrolls(s, view) || s.hasAttribute('data-hs-ends')) continue;   // data-hs-ends: a page that ends itself on a whole row (hunt-facts.js wholeRows)
    view.setTimeout(() => seen.add(s));
    if (kept(s)) { if (s.scrollTop) stands = true; continue; }   // nothing moves under the hand
    const at = restCut(s, view);
    if (at) shrink(at.el, at.cut, view, at.el === s);
  }
  /* AN ANSWER THAT LEAVES TAKES NO ROOM WITH IT: while a list stands scrolled, a line that has spoken keeps the box it stood in, empty (only
     a line with words is painted: windows.css), or a list at its end slid down by the line when its words aged off */
  for (const m of frame.querySelectorAll('.hh-intent-msg')) {
    if (!stands) m.removeAttribute('style');
    else if (m.offsetHeight && m.textContent) Object.assign(m.style, { display: 'block', minWidth: `min(100%,${m.offsetWidth}px)`, minHeight: m.offsetHeight + 'px' });
  }
  lastPass.set(frame, passInputs(frame, view));
}

/* Does `e` scroll on y, with more than it shows? */
function scrolls(e, view) {
  if (!e.clientHeight || e.scrollHeight <= e.clientHeight + 1 || /TEXTAREA|SELECT|INPUT/.test(e.tagName)) return false;
  return /auto|scroll/.test(view.getComputedStyle(e).overflowY);
}

/* The boxes laid out inside `node`: its children, a `display: contents` child's own children in its place. */
function boxesIn(node, view) {
  const out = [];
  for (const k of node.children) {
    if (view.getComputedStyle(k).display === 'contents') out.push(...boxesIn(k, view));
    else out.push(k);
  }
  return out;
}

/* Is `el` a block of its own words (a paragraph), not a control? */
function ownWords(el) {
  return !/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && Array.prototype.some.call(el.childNodes, (n) => n.nodeType === 3 && n.textContent.trim() !== '');
}

/* `el` gives up `cut` px of its height (a max height; the shell's boxes are border-box, shell.css), marked so the next pass starts from its CSS. A list that
   rests on its rows shares what its `own` rows cost it among the ones it shows whole instead. */
function shrink(el, cut, view, own) {
  if (own && /^y/.test(view.getComputedStyle(el).scrollSnapType)) {
    const r = el.getBoundingClientRect(), foot = r.bottom - el.clientTop - cut + CUT_MIN_PX;
    const n = Array.from(el.children).filter((k) => { const q = k.getBoundingClientRect(); return q.top >= r.top - 1 && q.bottom <= foot; }).length;
    if (n) { el.style.setProperty(MORE, cut / n + 'px'); el.setAttribute(TRIM, ''); return; }
  }
  el.style.maxHeight = Math.floor(el.offsetHeight - cut) + 'px';
  el.setAttribute(TRIM, '');
}

/* What region `s` must give up so that, at rest, no row is cut at its foot line: { el, cut }, or null when none is.
   `el` is `s`, or the nested scroll region the line crosses (it ends at the line; its own rows are its own pass). */
function restCut(s, view) {
  const r = s.getBoundingClientRect();
  const origin = r.top + s.clientTop;                // the region's visible top, in the view; rows as they stand in it now (at rest, or at the window's pick)
  /* rule 2: a foot stuck to the region's bottom (Enter, Save, Send: sticky, three levels deep at most) takes its own room */
  let line = s.clientHeight;
  for (const f of s.querySelectorAll(':scope > *, :scope > * > *, :scope > * > * > *')) {
    const fs = view.getComputedStyle(f);
    if (fs.position !== 'sticky' || fs.bottom === 'auto') continue;
    const q = f.getBoundingClientRect();
    if (q.height && q.bottom >= origin + s.clientHeight - 2) line = Math.min(line, q.top - origin);
  }
  /* rule 3: the rows the line crosses, in every column it crosses (a builder's two columns, a list beside a page). A row is
     a box repeated beside its like (any two lines of one list, a grid's card, a paragraph among paragraphs; same tag, same first class):
     the outermost one that ends whole within the share (a row, not a cell in it; a repeated section too tall to give up is
     looked into). A box of its own words with no row inside ends on a whole line. A line through a gap cuts nothing. */
  const share = s.clientHeight * ROW_SHARE;
  const ok = (cut) => cut <= share && (cut <= share / 2 || s.clientHeight - cut >= READ_MIN_PX);
  let nested = null;
  const need = (node) => {
    let most = 0;
    const kids = boxesIn(node, view);
    for (const k of kids) {
      if (FLOW_OUT.test(view.getComputedStyle(k).position)) continue;
      const q = k.getBoundingClientRect();
      const t = q.top - origin, b = q.bottom - origin;
      if (!(t < line - CUT_MIN_PX && b > line + CUT_MIN_PX)) continue;
      if (scrolls(k, view)) { if (!kept(k) && b - line <= k.clientHeight * ROW_SHARE) nested = { el: k, cut: Math.ceil(b - line) }; continue; }
      const whole = Math.ceil(line - t);
      if (!PART.test(k.tagName) && kids.some((o) => o !== k && o.tagName === k.tagName && (k.tagName === 'LI' || o.classList[0] === k.classList[0])) && ok(whole)) { most = Math.max(most, whole); continue; }
      const inner = need(k);
      if (inner) { most = Math.max(most, inner); continue; }
      if (ownWords(k)) {
        const rs = view.getComputedStyle(k);
        const lh = parseFloat(rs.lineHeight) || parseFloat(rs.fontSize) * 1.2;
        const first = t + parseFloat(rs.borderTopWidth) + parseFloat(rs.paddingTop);
        most = Math.max(most, lh > 0 && line > first ? Math.ceil((line - first) % lh) : whole);
      }
    }
    return most;
  };
  /* a cut in one column moves the line for the others: cut again until no row crosses it */
  let cut = 0;
  for (let pass = 0; pass < 4; pass++) {
    const more = need(s);
    if (nested) return nested;
    if (more <= CUT_MIN_PX) break;
    cut += more;
    line -= more;
  }
  if (!ok(cut)) return null;
  for (const h of s.querySelectorAll('h3, h4, h5')) {
    let n = h.nextElementSibling;
    while (n && !n.getClientRects().length) n = n.nextElementSibling;
    const q = h.getBoundingClientRect(), t = q.top - origin;
    if (n && q.height && t >= 0 && t < line && n.getBoundingClientRect().top - origin >= line - CUT_MIN_PX) { cut += Math.ceil(line - t); line = t; }
  }
  return cut > CUT_MIN_PX && ok(cut) ? { el: s, cut } : null;
}
