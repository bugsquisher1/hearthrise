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
import { phoneLook } from '../render/phone-look.js';

/** A phone draws every window but a question as a whole page (src/shell/widgets/phone-hud.js isPage, src/styles/phone-pages.css): its sheet places it, so no pass here does. */
const isPage = (w) => phoneLook(w.ownerDocument) && (!w.classList.contains('is-modal') || w.dataset.hsWin === 'configure-action');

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
/** A region drawn anew as another page (the Book's leaf) is fitted afresh at its top, though the press that turned it was inside it. */
export const redrawn = (e) => { held.delete(e); };
/* Where each trimmed region stood when it was fitted (its top, or the window's pick), and the px it gave up. */
const fitAt = new WeakMap();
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
  for (const type of ['wheel', 'touchmove']) frame.addEventListener(type, () => scrolled.set(frame, view.performance.now()), { passive: true, capture: true });
  /* THE ROOM A ROW GAVE UP COMES BACK ONCE THE PLAYER SCROLLS (played at 844x390, 2026-12-23: a 2,374 px Hunt summary was read through 215 of its
     295 px, over 80 px of nothing). Where at least that much is left under it a taller region moves no row, and only where the frame keeps its own height
     (a sheet's); at its end it stays as it stands. */
  frame.addEventListener('scroll', (ev) => {
    const s = ev.target, fit = fitAt.get(s);
    if (!fit || !s.style.maxHeight || Math.abs(s.scrollTop - fit.top) <= CUT_MIN_PX || s.scrollHeight - s.clientHeight - s.scrollTop < fit.cut) return;
    const was = s.style.maxHeight, tall = frame.offsetHeight, fitted = lastFit.get(frame), same = !!fitted && fitted.shape === shapeOf(frame);
    fitAt.delete(s);
    s.style.maxHeight = '';
    if (frame.offsetHeight !== tall) s.style.maxHeight = was;
    if (same) fitted.shape = shapeOf(frame);   // the room came back by itself: the frame is no less fitted for it
  }, { passive: true, capture: true });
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

const slimHud = (w) => w.closest('[data-hud-slim]');
/* A WINDOW MEASURED WITH NO CAP is taller for that moment, and the browser pulls a list scrolled near its end up to fill it: each pass slid the pick out of
   Configure Action's list at 1280 x 593 (2026-12-23). What stood scrolled is put back once the cap is. */
function keepScrolls(w) {
  const at = w.style.maxHeight || w.querySelector('[' + TRIM + ']') ? Array.from(w.querySelectorAll('*'), (e) => [e, e.scrollTop]) : [];
  return () => { for (const [e, y] of at) if (y && e.scrollTop !== y) e.scrollTop = y; };
}

const ironRoot = (w) => !!w.closest('[data-ui="iron"]');

/** The height a docked window counts for the widgets beside it: over the bar, only the part above it (the bar stays put). */
export function dockedHeight(w) {
  const cap = Number(w.getAttribute('data-hs-over'));
  return cap > 0 ? Math.min(cap, w.offsetHeight) : w.offsetHeight;
}

/* A World under this is a 1366x768 laptop less its browser's bars (1366x641): `is-squat` on the layer is what a window's sheet reads for the layouts only that
   screen gets, since its own height in a hunt is the same on 1366x768 with both rows of the action bar open */
const SQUAT_PX = 700;
/* the one window that takes the whole World, over the bars as well (src/data/shell-windows.js `full`): nothing lifts or caps it */
const FULL = 'all-heroes';
/* IN A HUNT the action bar stays in reach, so no window lies on it; but where that leaves a window less than this (1093x513, a laptop's page at 125%; week
   audit 122: Hunts had 60 px for a ground) a window that needs more takes the bar's room, as it does in town */
const HUNT_ROOM_PX = 300;

/* ...but the purse and its buttons, which a hunt draws over the World's corner: it starts under them, so its X stays in reach */
function startUnder(w, corner, gap) {
  const low = corner.length ? underCorner(w.offsetLeft, w.offsetWidth, corner, gap) : 0, v = low ? low + 'px' : '';
  if (w.style.getPropertyValue('--hs-under') !== v) { if (v) w.style.setProperty('--hs-under', v); else w.style.removeProperty('--hs-under'); }
}

/* A PASS THAT CHANGES NOTHING TOUCHES NOTHING (a player's report, 2026-12-25: "i cant scroll down because the window keep blinking"). A pass runs whenever any part
   of the HUD changes size, many times a minute in a hunt, and to measure a window it lifts its cap and its trims for a moment: the browser then drops a
   scroll in flight, so Configure Action, capped over the action bar, went nowhere under the wheel until it was dragged up to where it needs no cap. A
   window is fitted again only when its own shape, or what it stands between, has changed since its last fit; and one under a turning wheel once the wheel
   rests (WHEEL_MS, past the half second a browser keeps one scroll going): the rows that pass under the pointer change the facts beside them. */
const lastFit = new WeakMap(), scrolled = new WeakMap(), waits = new WeakSet();
const WHEEL_MS = 600;
function shapeOf(w) {
  const view = w.ownerDocument.defaultView, b = w.querySelector(':scope > .hs-win-body');
  let sig = w.className + '|' + w.style.cssText + '|' + w.offsetWidth + 'x' + w.offsetHeight + (b ? '|' + b.scrollHeight + ',' + b.clientHeight : '');
  for (const s of w.querySelectorAll('*')) if (s.hasAttribute(TRIM) || scrolls(s, view)) sig += '|' + s.scrollHeight + ',' + s.clientHeight + ',' + s.childElementCount + ',' + s.parentElement.clientHeight;
  return sig;
}
/* The top and height of each box over or under the window's column: a hunt bar that only grew wider moves no window. */
function placeOf(w, layer, gap, groups, mode) {
  const base = layer.getBoundingClientRect(), r = w.getBoundingClientRect(), left = r.left - base.left - gap, right = r.right - base.left + gap;
  return mode + layer.clientWidth + 'x' + layer.clientHeight + groups.map((g) => '|' + (g || []).filter((q) => q && q.width > 0 && q.height > 0 && q.left < right && left < q.left + q.width).map((q) => Math.round(q.top) + '+' + Math.round(q.height)).join()).join('');
}
function fitOnce(w, layer, gap, groups, mode, fit) {
  if (isPage(w)) { w.style.top = w.style.maxHeight = ''; clearTrims(w); return; }
  const was = lastFit.get(w);
  if (was && was.shape === shapeOf(w) && was.place === placeOf(w, layer, gap, groups, mode)) { was.screen = screenOf(w); trimEnds(w); return; }
  const view = w.ownerDocument.defaultView, rest = was && scrolled.has(w) ? scrolled.get(w) + WHEEL_MS - view.performance.now() : 0;
  if (rest > 0) {
    if (!waits.has(w)) { waits.add(w); view.setTimeout(() => { waits.delete(w); if (w.isConnected) fitOnce(w, layer, gap, groups, mode, fit); }, rest); }
    return;
  }
  fit();
  lastFit.set(w, { shape: shapeOf(w), place: placeOf(w, layer, gap, groups, mode), screen: screenOf(w) });
}
const screenOf = (w) => w.ownerDocument.defaultView.innerWidth + 'x' + w.ownerDocument.defaultView.innerHeight;
/** Whether `w`'s max height was given at the screen's size as it is now: between the browser's resize and the shell's pass it is still the last size's. */
export const fittedHere = (w) => !lastFit.has(w) || lastFit.get(w).screen === screenOf(w);

/** Rule 1 for the docked windows in `layer`: each one's top and max height, from the bottom bars under it (`bars`, the shell's px).
 *  THE HUNT'S CONTROLS STAY IN REACH (`hunt`, play gate 2026-11-13: at 1280x720 the bag docked in town lay over Leave hunt and the
 *  bar's Setup, Target and stance; Tyler 10-25: "Not having it there is dangerous for the player"). In a hunt no window rises over
 *  the bar, and a docked window whose column crosses a top bar (`hunt.tops`, the rows marked keepClear) starts one gap below it.
 *  A training (`hunt.calm`) keeps them clear of the top bar and lets them rise as in town: Work's order was cut in half at 1366x768 (town review T109).
 *  `floor`: the navigation dock under ?ui=iron (iron-dock.js), which no S or M window lies over, risen or not, while its page fits or scrolls there (`spillOf`);
 *  an L window covers it (iron-hud.css). */
export function fitDocked(layer, bars, gap, hunt = null, floor = [], crest = []) {
  if (layer.classList.contains('is-squat') !== layer.clientHeight < SQUAT_PX) layer.classList.toggle('is-squat');
  const around = [bars, floor, crest, hunt && hunt.tops, hunt && hunt.soft, hunt && hunt.corner], mode = !hunt ? 'town' : hunt.calm ? 'calm' : 'hunt';
  for (const w of layer.querySelectorAll('.hs-win:not(.is-floating):not(.is-modal)')) fitOnce(w, layer, gap, around, mode, () => {
    if (hunt) clearTops(w, hunt.tops, gap, hunt.soft, bars, layer.clientHeight);
    else if (w.style.top) w.style.top = '';
    const at = { left: w.offsetLeft, top: w.offsetTop, width: w.offsetWidth, height: w.offsetHeight };
    /* a centred window whose corner alone stands over the dock steps off it (audit 93) */
    const aside = w.classList.contains('is-centred') ? besideDock(at, floor, gap, w.classList.contains('is-rise') && !hunt ? needed(w) : 0) : 0;
    at.left -= aside;
    /* on a narrow screen the dock stands over the bar (shell-hud.js markSlim): a window with more to show than the room over it takes the bar's, and the dock waits */
    const slim = slimHud(w), stand = w.classList.contains('is-size-l') || (slim && needed(w) > (dockCap(at, floor, gap) ?? Infinity)) ? [] : floor;
    const under = bars.concat(stand), cap = under.length ? dockCap(at, under, gap) : null;
    let over = false, back;
    /* under ?ui=iron an L window (a map or a board) and the Hunt Report (size r: the owner's design, a whole stage) rise over the bar in town
       whenever their content needs the room; an S or M window stands
       above it and fits its content to that room (play-test 2026-12-21 P1-1: the Hunt Report and the bag covered the bar's right half; the
       bag recomposes instead, inventory/iron.js); in a hunt nothing rises, as ever */
    const rise = w.classList.contains('is-rise') || (ironRoot(w) && (w.classList.contains('is-size-l') || w.classList.contains('is-size-r')));
    if (cap !== null && (!hunt || hunt.calm || cap < HUNT_ROOM_PX) && overBar(cap, Infinity, rise)) {
      /* what it needs: its height with no cap and no trims (the frame's own CSS still holds it inside the World) */
      back = keepScrolls(w);
      clearTrims(w);
      if (w.style.maxHeight) w.style.maxHeight = '';
      /* a few px short is no reason to cover the bar: the page gives them up (the 2560 Hunts window needs 6) */
      over = overBar(cap + (ironRoot(w) ? gap : 0), w.offsetHeight, rise);
    }
    const dockAt = over && stand.length ? dockCap(at, stand, gap) : null, foot = hunt && (over || cap === null) ? layer.clientHeight - gap - at.top : null;   // started lower than its CSS counts on, it still ends inside the World, a bar's room too small to cap it by (hud.js DOCK_CAP_MIN_PX) or not
    const least = dockAt === null || foot === null ? dockAt ?? foot : Math.min(dockAt, foot);
    const v = over ? (least === null ? '' : least + 'px') : cap === null ? (foot === null ? '' : foot + 'px') : cap + 'px';
    if (w.style.maxHeight !== v) w.style.maxHeight = v;
    /* a page that neither scrolls nor folds shorter hung out of its frame over the dock (the bag beside Storage at 1366 x 641, town review T138): it takes
       what it lacks, down to the World's foot, and the dock waits as it does under a popup */
    const past = dockAt !== null ? spillOf(w) : 0;
    if (past) w.style.maxHeight = Math.min(least + past, layer.clientHeight - gap - at.top) + 'px';
    if (back) back();
    dockedCap.set(w, { cap: w.style.maxHeight ? parseFloat(w.style.maxHeight) : null, over });
    if (over) w.setAttribute('data-hs-over', String(cap)); else w.removeAttribute('data-hs-over');
    if (past || slim) overDock(w, floor); else w.removeAttribute('data-hs-over-dock');   // read after data-hs-over: overDock asks for it, and no second pass comes to put it right
    trimEnds(w);   // before midway, which stands the window by its height: a trim given back after it left Heroes 7 px over the bar
    if (w.classList.contains('is-centred')) midway(w, over ? least : cap, layer.clientHeight - gap - at.top, over ? null : dockCap(at, crest, gap), aside);
  });
  for (const w of layer.querySelectorAll('.hs-win.is-floating:not(.is-home)')) fitOnce(w, layer, gap, around, mode, () => holdInside(w, layer, gap, floor, bars, hunt));
  for (const w of layer.querySelectorAll('.hs-win.is-modal')) fitOnce(w, layer, gap, around, mode, () => { if (ironRoot(w)) { if (w.getAttribute('data-hs-win') !== FULL) liftModal(w, layer, bars, gap, hunt ? hunt.tops : [], hunt ? hunt.corner : []); else startUnder(w, hunt ? hunt.corner : [], gap); overDock(w, floor); } trimEnds(w); });
}


/** `need`: the px a window that rises over the bar needs. One the dock would hold shorter steps aside on a taller screen too (reviews 2026-12-29: Tamsin's board at 1280 x 720
 *  showed one row of tasks over an empty lower half, for 30 px of its corner).
 *  The px a centred window at `at` steps left to stand wholly beside the dock (`floor`), when no more than CORNER_PX of it lies over it the World has the room, and the dock leaves
 *  under LOW_PX over it: on a taller screen the middle is worth more; else 0.
 *  At 1280 x 593 the Character window's corner met the dock by 15 px, so it ended above it, half as tall as the screen (audit 93). Pure. */
const CORNER_PX = 48, LOW_PX = 400;
export function besideDock(at, floor, gap, need = 0) {
  const right = at.left + at.width, by = Math.max(0, ...floor.filter((q) => q.height > 0 && q.top - at.top < Math.max(LOW_PX, need + gap) && q.left < right + gap && q.left + q.width > at.left).map((q) => Math.ceil(right + gap - q.left)));
  return by <= CORNER_PX && at.left - by >= gap ? by : 0;
}

/* HOW FAR DOWN A CENTRED WINDOW STANDS (?ui=iron, iron-sizes.js centreDocked): midway in the room it has (`cap`, else down to the World's foot).
   While it opens it follows its content; once pressed in it stays where it stands, so no tab moves it under the hand, and steps up only by what it
   needs to end above the bar. One short enough also ends above the bar's hearth (`crest`), which rises over the bar's middle. A `translate`, which no layout box counts (offsetTop is still its docked top): dropOf reads it. */
const pressed = new WeakSet(), drops = new WeakMap();
export const dropOf = (w) => (w.classList.contains('is-centred') && drops.get(w)) || 0;
function midway(w, cap, room, crest, aside = 0) {
  if (!drops.has(w)) for (const type of HOLD) w.addEventListener(type, () => pressed.add(w), { passive: true, capture: true });
  const foot = cap === null ? room : cap, h = w.offsetHeight;
  const drop = dropTo((crest === null ? foot : Math.min(crest, foot)) - h, pressed.has(w) ? drops.get(w) : null), v = drop || aside ? (aside ? -aside + 'px ' : '0 ') + drop + 'px' : '';
  drops.set(w, drop);
  if (w.style.translate !== v) w.style.translate = v;
}

/* A MODAL POPUP under ?ui=iron stands midway between the top bar and the action bar where it fits there, not midway in the World with its foot on the
   bar (1911 x 936, the owner's screen). In a hunt it stands midway under the hunt's bar and the top corner (`tops`) where it fits (hunting review
   2026-12-23 H58, H66: the report lay over Leave Hunt, its own X under the gold). One too tall for it scrolls inside, so the slot Configure Action changes stays in
   view. The Hunt Report, a whole stage, gives up a few px to stand there (`roomFor`); a taller one goes on over the action bar and says so, so the bar waits (iron-hud.css). One the player dragged stays put, but never grows past the World's foot (H57).
   A popup hangs by its middle (shell.css translate -50%), so offsetTop is that middle, whatever row of CSS set it; the death card has a place of its own. */
const GIVES_PX = 48;
/** The height a report that needs `h` px is held to: `above` the action bar when it is over that by no more than it gives up and its stage (`least`, the px
 *  that never shrink) still stands there, else the `whole` room under the hunt's bar. Its left column asks for no more than this (windows/hunt-summary-iron.js
 *  growLeft): asking past it drew a second scrollbar down the window's edge to nothing (hunting review 2026-12-23 H146). Pure. */
export const roomFor = (h, above, whole, least = 0) => (h > above && h <= above + GIVES_PX && least <= above ? above : whole);
function liftModal(w, layer, bars, gap, tops = [], corner = []) {
  const r = w.classList.contains('is-size-r'), whole = layer.clientHeight, foot = Math.min(...bars.map((q) => q.top), Infinity), back = keepScrolls(w);
  if (w.style.maxHeight) w.style.maxHeight = '';
  let h = wholeHeight(w), over = false, up = 0;
  const wide = w.offsetWidth, left = w.classList.contains('is-aside') ? gap : (layer.clientWidth - wide) / 2;
  if (w.classList.contains('is-moved')) up = Math.min(w.offsetTop - underCorner(w.offsetLeft, wide, corner, gap), Math.max(0, w.offsetTop + h - (whole - gap)));
  else {
    const hangs = w.ownerDocument.defaultView.getComputedStyle(w).transform !== 'none';
    const head = hangs ? Math.max(0, ...tops.filter((q) => q.height > 0 && q.left < left + wide && left < q.left + q.width).map((q) => q.top + q.height)) : 0;
    const most = whole - head - 2 * gap, above = foot - head - 2 * gap;
    for (const [k, px] of [['--hs-most', most], ['--hs-above', above]]) {   // what it may grow to under the hunt's bar (growLeft reads them)
      const v = head && Number.isFinite(px) ? px + 'px' : '';
      if (w.style.getPropertyValue(k) !== v) w.style.setProperty(k, v);
    }
    if (head && h > above) {
      const room = r ? roomFor(h, above, most, parseFloat(w.style.getPropertyValue('--hs-least')) || 0) : above;
      if (h > room) { w.style.maxHeight = room + 'px'; h = room; }
      over = h > above;
      up = Math.round(w.offsetTop - (head + (over ? whole : foot)) / 2);
    } else {
      const lift = liftOf(h, w.offsetTop, foot, gap, head);
      over = lift === null;
      up = lift || 0;
    }
  }
  const v = up ? '0 ' + -up + 'px' : '';
  if (w.style.translate !== v) w.style.translate = v;
  if (over && r) w.setAttribute('data-hs-over', String(foot)); else w.removeAttribute('data-hs-over');
  back();
}

/** How far a window `h` tall whose middle is at `mid` rises to stand midway above a bar at `foot`, and under a bar that ends at `head` when it fits between
 *  them (then it may sink: less than 0). null when it fits only over the bar. Pure. */
export function liftOf(h, mid, foot, gap, head = 0) {
  if (!Number.isFinite(foot)) return 0;
  if (h > foot - 2 * gap) return null;
  return head && h <= foot - head - 2 * gap ? Math.round(mid - (head + foot) / 2) : Math.max(0, Math.round(mid - foot / 2));
}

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

/** A docked window's height with no cap from the last pass (its frame's own CSS still holds it inside the World); the cap is put back. What a trim took
 *  from its body counts too: Loadouts, trimmed under a target's frame at 1366x641, "fit" there and stayed, its Save under the scroll. */
export function needed(w) {
  const was = w.style.maxHeight, b = w.querySelector(':scope > .hs-win-body[' + TRIM + ']');
  if (!was) return w.offsetHeight;
  const back = keepScrolls(w);
  w.style.maxHeight = '';
  const h = w.offsetHeight + (b && b.style.maxHeight ? b.scrollHeight - b.clientHeight : 0);
  w.style.maxHeight = was;
  back();
  return h;
}

/* Rule 1 for a floating window: its foot inside the World, its head first (the place the manager keeps is unchanged); under ?ui=iron its foot
   also above the dock and the line over it where its column crosses them (`floor`), so a window dragged low on a large screen never lies
   under the menu on a smaller one (final play-through 2026-12-22, 18-dock-over-inventory), and it stays as tall as the dock let it be: a drag
   by the title never grows it (town review 2026-12-23), and it is never taller than the room over the menu. Each pass measures from the place
   it was put, not from where the last pass held it: a page still loading has its menu at the top for a moment, and a Chat over the menu's
   column was pushed to the top of the screen and stayed there (hunting review 2026-12-22, H28).
   ONE THAT STANDS OVER THE BAR IN TOWN KEEPS ITS WHOLE HEIGHT (T32: the Shop went from 672 to 513 px in the hand at 1366 x 768): the bar waits under it,
   and so does the dock where the window lies across it (iron-hud.css). One that opens where the player left it is judged as the dock would judge it. */
const dockedCap = new WeakMap(), heldAt = new WeakMap();
const RISES = ['is-rise', 'is-size-l', 'is-size-r'];
function holdInside(w, layer, gap, floor = [], bars = [], hunt = null) {
  const iron = ironRoot(w), whole = layer.clientHeight - gap, edge = iron && hunt ? underCorner(w.offsetLeft, w.offsetWidth, hunt.corner, gap) : topEdge(iron);
  let room = footRoom(w.offsetLeft, w.offsetWidth, layer.clientHeight, floor, gap);
  if (iron && !w.classList.contains('is-sized')) {
    const bar = Math.min(...bars.map((q) => q.top), Infinity) - 2 * gap, was = dockedCap.get(w);
    const over = !hunt && Number.isFinite(bar) && (was ? was.over : overBar(bar + gap, needed(w), RISES.some((c) => w.classList.contains(c))));
    if (over) room = whole;
    const v = floatCap(over ? null : was && was.over ? undefined : was && was.cap, room - edge, bar) + 'px';
    if (w.style.maxHeight !== v) w.style.maxHeight = v;
    if (over) w.setAttribute('data-hs-over', String(bar)); else w.removeAttribute('data-hs-over');
  }
  const was = iron ? heldAt.get(w) : null, same = !!was && was.top === w.style.top;
  const at = heldTop(same ? was.put : w.offsetTop, w.offsetHeight, room, edge);
  if (at.top !== at.put || same) { const v = at.top + 'px'; if (w.style.top !== v) w.style.top = v; }
  if (at.top !== at.put) heldAt.set(w, { put: at.put, top: w.style.top }); else heldAt.delete(w);
  if (iron) overDock(w, floor); else w.removeAttribute('data-hs-over-dock');
  trimEnds(w);
}

/** Where a window put at `put` stands while its foot may reach `room`: there, or higher, its head first and never over `edge`. Pure. */
export const heldTop = (put, height, room, edge = 0) => ({ put, top: Math.max(edge, put + height > room ? room - height : put) });

/** The highest a window the player moved may stand in a hunt, `width` px wide at `left`: one gap under Tasks, Heroes and the gold (`corner`) where its column
 *  crosses them, for they are drawn over it and lay on its Help and X (hunting review 2026-12-23 H155). Pure. */
export const underCorner = (left, width, corner, gap) => Math.max(topEdge(true), ...(corner || []).filter((q) => q.width > 0 && q.height > 0 && q.left < left + width && left < q.left + q.width).map((q) => Math.round(q.top + q.height + gap)));

/** The px of its page that a window's body cuts or lets hang out: 0 where they fit, or where the body scrolls. A part that scrolls inside the body and asks to
 *  stand whole (`data-hs-whole`) counts what it hides: Training's results lay under the scroll with half the World free below (awkward moments B19).
 *  One that drops rows to fit (the Great Hearth) gives the height that holds them all as its value. */
function spillOf(w) {
  const part = w.querySelector(':scope > .hs-win-body [data-hs-whole]'), hid = part ? (Number(part.getAttribute('data-hs-whole')) || part.scrollHeight) - part.clientHeight : 0;
  if (hid > CUT_MIN_PX) return hid;
  const b = w.querySelector(':scope > .hs-win-body'), px = b ? b.scrollHeight - b.clientHeight : 0;
  return px > CUT_MIN_PX && w.ownerDocument.defaultView.getComputedStyle(b).overflowY !== 'auto' ? px : 0;
}

/* A window over the action bar that also lies across the dock says so: the dock and what stands on it wait (iron-hud.css). So does a popup wherever
   it stands: nothing holds one above the dock, and the report dragged to the right had Hunt Again under Town, Social and Menu (review 2026-12-23
   H86), and any on a narrow screen, where the dock stands over the bar. `floor` in the layer's px. */
function overDock(w, floor) {
  const base = w.parentElement.getBoundingClientRect(), b = w.getBoundingClientRect(), left = b.left - base.left, top = b.top - base.top;
  const lap = !!(w.hasAttribute('data-hs-over') || w.classList.contains('is-modal') || slimHud(w)) && floor.some((q) => q.width > 0 && q.height > 0 && q.left < left + b.width && left < q.left + q.width && q.top < top + b.height && top < q.top + q.height);
  w.toggleAttribute('data-hs-over-dock', lap);
}

/** How tall a floating window may be: what the dock last gave it (`was`; null: all it needed), or for one that opens where the player left it the room
 *  over the action bar (`over`), and never more than `room`. Pure. */
export const floatCap = (was, room, over) => Math.min(room, was === undefined ? over : was === null ? Infinity : was);

/** How far down a floating window `width` px wide at `left` may reach: the World's foot, or one gap above the highest `floor` box its column
 *  crosses. Pure. */
export function footRoom(left, width, worldHeight, floor, gap) {
  const tops = floor.filter((q) => q.width > 0 && q.height > 0 && q.left < left + width && left < q.left + q.width).map((q) => q.top);
  return Math.min(worldHeight, ...tops) - gap;
}

/* A POPUP IS MEASURED WITHOUT WHAT ITS LISTS GAVE UP (owner 2026-12-24: Welcome Back "bounces up and down like crazy"). Read with them, a card 683 px tall in
   562 px of room was 538, so it "fit": its cap came off, its list grew back, and the next pass capped it again, 72 px up and down each time a widget changed
   size. Each trim is put back as it was, so a pass that changes nothing leaves nothing changed. */
function wholeHeight(w) {
  const cuts = Array.from(w.querySelectorAll('[' + TRIM + ']'), (e) => [e.style, e.style.cssText]);
  for (const [css] of cuts) { css.maxHeight = ''; css.removeProperty(MORE); }
  const h = w.offsetHeight;
  for (const [css, was] of cuts) css.cssText = was;
  return h;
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

/** Fit the list `e` at its top before the game scrolls it to a row: scrolled first, it kept its whole height, and the page beside it, cut to its own rows, ended
    over an empty strip (Hunts, whose file comes after its window: window-rules hidden-row, 2026-12-31). */
export const fitFirst = (e) => { trimEnds(e.closest('.hs-win')); seen.add(e); };

/** Rules 2 and 3 for one window: each scroll region in it ends on a whole row. Run after a layout pass and a repaint. */
export function trimEnds(frame) {
  if (!frame || frame.classList.contains('is-sized')) return;   // a window the player sized (Chat) keeps the size it was given
  if (frame.dataset.hsWin && isPage(frame)) { clearTrims(frame); return; }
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
  fitAt.set(el, { top: el.scrollTop, cut: Math.ceil(cut) + 1 });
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
  for (const h of s.querySelectorAll('h3, h4, h5, .ik-sec')) {
    let n = h.nextElementSibling;
    while (n && !n.getClientRects().length) n = n.nextElementSibling;
    const q = h.getBoundingClientRect(), t = q.top - origin;
    if (n && q.height && t >= 0 && t < line && n.getBoundingClientRect().top - origin >= line - CUT_MIN_PX) { cut += Math.ceil(line - t); line = t; }
  }
  return cut > CUT_MIN_PX && ok(cut) ? { el: s, cut } : null;
}

/** Does home window `w` (Chat) lie on another window of `layer` (Clan Chat, pressed in the Clan's: the second party audit, 2026-12-27)? */
export const onWindow = (w, layer) => {
  const a = w.getBoundingClientRect();
  return Array.from(layer.querySelectorAll('.hs-win:not(.is-leaving, .is-home)')).some((o) => { const q = o.getBoundingClientRect(); return q.width > 0 && q.left < a.right && a.left < q.right && q.top < a.bottom && a.top < q.bottom; });
};
