// ════════════════════════════════════════════════════════════════════════
// src/shell/window-manager.js — WHICH WINDOWS ARE OPEN, WHERE, AND IN WHAT ORDER.
//
// docs/design/WORLD_SHELL.md §4, ported from the prototype's proven behaviour:
//   desktop  a window opens DOCKED at the right edge, newer ones to its left; a
//            floated window (dragged by its head) leaves the dock. The dock never
//            covers more than DOCK_MAX of the World: opening one that would cross
//            it closes the oldest docked window. At most MAX_OPEN open in all.
//   one      ONE WINDOW AT A TIME (Tyler 2026-12-20): opening a window closes the others but its newest `beside` partner;
//            Chat (startsOpen) and the modals are never closed by it. The way back (back) returns to the window it replaced,
//            and the player's shut (dismiss: Esc, the X, the key again) brings that one back too. One opened by its key or icon just closes; the Hunt Report the game opened (`interrupts`) gives back what it covered.
//            The player's switch (o.stack, Settings Keep several windows open) turns it off: the dock rules below then hold.
//   slots    a docked window keeps its SLOT (its offset from the right edge) for
//            as long as it is open: focusing, opening or closing another window
//            never moves or resizes it (Tyler 10-18: an X press that re-sorted the
//            dock under the pointer never closed anything). A new window takes the
//            first free gap that fits, else the strip's left end; a closed one's
//            place is remembered and a reopen goes back there when it is free.
//            Only when nothing fits inside DOCK_MAX do the survivors pack right
//            (better than closing a second window).
//   order    `open` is the STACK (z order, Esc, focus); it never drives position.
//   phone    ONE full-height side sheet, min(400px, 48vw); opening another
//            replaces it.
//   modal    a row with `modal: true` (Configure action) opens CENTRED over the
//            World on every size class: never docked, never a sheet, and it
//            leaves the windows under it open. On desktop its head drags it like
//            any window (Tyler 2026-10-27), held wholly inside the World (`h`, its
//            measured height); a reopen is centred again. The phone never moves it.
//   Esc      closes the top window; with none open it opens the `escape` row. A window open from the start
//            (`startsOpen`, Chat) is part of the screen: Esc passes it by (its X or its icon closes it), unless the
//            player opened it themselves (Enter): Esc closes what they opened.
//   keys     each row's `key` toggles it; ignored while typing (src/utils/dom.js
//            keyBelongsToField: a text field, or a select's arrows) or with a modifier.
//   motion   a close waits MOTION_MS for the slide-out; none under reduced motion.
//   home     a row with `home: 'bl'` (Chat, Tyler 2026-10-22) opens FLOATING at the
//            World's bottom-left, held to that corner by its bottom edge, until it
//            is dragged; it is never docked, so it never moves a widget or the dock.
//   start    openAtStart(isShut) (the shell, as it mounts): every `startsOpen` row (Chat, Tyler 2026-10-22 "opens by
//            default") opens on desktop unless isShut(row); the phone's one sheet opens nothing. A close of such a row
//            (its X, Esc, a press) and any later open are the player's pick: o.keep(id, open) hands it to the host,
//            which keeps it in the residue. A window the manager drops (the cap, the phone's sheet) is no pick.
//   caret    a `typing` row (Chat) wants its field's caret after an open by a press, and when its key is pressed while it
//            is open (it is not closed: Enter starts a line); its renderer takes the wish (takeCaret). Opened at start, the
//            caret stays where it was, so the World's keys and the window keys still work.
//   go to    goTo(id, { tab, find }) is the one door a "take me there" link uses (src/shell/goto.js):
//            it opens (or raises) the window on its tab and asks it for one row; the shell
//            brings that row into view once the window draws it (takeFind), and a close
//            forgets the wish.
//   size     a row with `resizable: true` (and a `height`) takes its size from
//            o.sizeOf(id) (the residue `winSize`, a display preference) clamped to
//            RESIZE_MIN and the World; setSize changes it live (the shell's grip).
//            The phone ignores both: one sheet, its own size.
//   no inset WINDOWS FLOAT OVER THE WORLD (Tyler 2026-10-19): no window, docked,
//            floating, modal or phone sheet, takes any of the World or moves its camera.
//   beside   THE COEXISTENCE TABLE (UX flow audit 2026-11-11: at 1440 the bag closed Storage, the Shop
//            and Character without a word). Two rows that name each other in `beside` share the dock past
//            DOCK_MAX, up to the World's width; a row with `over: true` (Hunts, Hunt prep: wider than the
//            dock) lies over the docked windows and closes none of them.
//   pages    A row with `pageOf` (Monster facts in Hunts, Configure action in Hunt prep) opened by a press
//            inside one of those windows opens as a PAGE of it, not a second window: isOpen and
//            openIds count it, close takes it back to its host, closing the host closes it.
//   back     THE WAY BACK: a window opened by a press inside another (from(opener, fn)) remembers it;
//            back(id) closes a page, or closes the window and opens the one it came from (cameFrom).
//            Display state only, kept in memory, never the residue.
//
// PURE: no DOM, no window, no G. The host passes the size class, the World's
// size and a scheduler, so node drives every rule (tests/shell-core.mjs).
// ════════════════════════════════════════════════════════════════════════

import { keyBelongsToField } from '../utils/dom.js';
import { ironWidth, ownWidth, bigWidth, IRON_DOCK_MAX, IRON_LAP, asideOf, centreDocked, topEdge } from './iron-sizes.js';
import { DOCK_EDGE, RESIZE_MIN, HOME_BOTTOM, IRON_HOME_BOTTOM, boxOf, insideWorld, minBox } from './window-box.js';
import { validateWindowRows } from './window-rows.js';
import { keyOf, tabKeyOf, pressesControl } from './key-map.js';
/* the catalogue's rules live in ./window-rows.js, a window's size in ./window-box.js; their callers keep reading them here */
export { DOCK_EDGE, RESIZE_MIN, HOME_BOTTOM } from './window-box.js';
export { validateWindowRows, leavingFor } from './window-rows.js';

export const MAX_OPEN = 3;
export const DOCK_MAX = 0.6;
export const DOCK_GAP = 8;
export const MOTION_MS = 120;
/* A docked window ends above the bottom bar while that leaves it this tall; on a shorter World (1280x720, 1014x652) a window whose
   content needs more rises over the bar to the World's height (Tyler 2026-11-11: "when I open a menu, part of it shouldn't
   automatically be cut off"; the Hunts window had 338 px of a 652 px screen). src/shell/window-fit.js applies it.
   490 (QA pass 10: at 1024x768 Hunts lay over the whole bar in town): 1024x768 and 1366x768 have 498 px above the bar and dock above it,
   the Hunts page having given up the 18 px its first creature card lacked there (alpha-windows AW-93). */
export const DOCK_ROOM_PX = 490;
/** Does a docked window with `cap` px above the bar and `need` px of content rise over the bar? A row with `rise` (shell-windows.js) does
    whenever its content needs more, whatever the World's height. Pure. */
export function overBar(cap, need, rise = false) { return Number.isFinite(cap) && (rise || cap < DOCK_ROOM_PX) && need > cap; }
/* how long after a hunt's start closes the windows an Escape still means them */
const CLEARED_MS = 3000;

/** True when a key event must not reach the shell: typing (the one key rule), IME, or a modifier chord.
 *  `byHand(el)`: a pointer left the focus on el (window-focus.js handHeld), so Enter is the shell's.
 *  `gone(el)`: is el inside a window sliding out (its controls are closed, whatever still holds focus). */
function isTypingEvent(ev, gone, byHand) {
  if (!ev || ev.ctrlKey || ev.metaKey || ev.altKey || ev.isComposing) return true;
  if (pressesControl(ev) && !gone(ev.target) && !byHand(ev.target)) return true;
  return keyBelongsToField(ev.target, ev.key);
}

/**
 * @param {object} o
 * @param {object[]} o.windows      the catalogue (src/data/shell-windows.js)
 * @param {() => boolean} o.isPhone the phone size class
 * @param {() => {width:number,height:number}} o.world  the World's size, CSS px
 * @param {() => boolean} [o.reducedMotion]
 * @param {(fn:Function, ms:number) => any} [o.schedule]
 * @param {(id:string) => ({w:number,h:number}|null)} [o.sizeOf]  a resizable window's saved size
 * @param {(id:string) => ({x:number,y:number}|null)} [o.placeOf]  where the player last put a home window, or a row that keepsPlace (kept across a reload)
 * @param {(id:string) => boolean} [o.mayShut]  may the player's own press shut it now? (start-open.js shutAsk)
 * @param {() => {x:number,y:number}} [o.leftDock]  where a kept window with x 0 stands (iron-place.js)
 * @param {(el:Element) => boolean} [o.byHand]  did a pointer press, not a key, leave the focus on this control?
 * @param {(id:string, open:boolean) => any} [o.keep]  the player opened or closed a startsOpen row (the host keeps the pick)
 * @param {(id:string) => boolean} [o.covered]  does another open window lie over this one on screen? (default: one above it in the stack)
 * @param {() => boolean} [o.stack]  true: windows stay open side by side (MAX_OPEN, the dock); false (default): one at a time, a `beside` pair at most
 * @param {(id:string, tab:string) => boolean} [o.onTab]  does the open window show that tab now? Its tab's key then shuts it
 * @param {(id:string) => boolean} [o.keyable]  false: the window's key does nothing (its icon is not shown yet: src/session/path-sections.js)
 * @param {() => (string|null)} [o.pressIn]  the window whose menu is answering a press now (windows/float-menu.js menuWindow)
 * @param {(row:object) => void} [o.keyShut]  told of a key pressed for such a window
 */
export function createWindowManager(o) {
  const rows = validateWindowRows(o.windows);
  const isPhone = o.isPhone, world = o.world;
  const reducedMotion = o.reducedMotion || (() => false), schedule = o.schedule || ((fn, ms) => setTimeout(fn, ms));
  const iron = o.iron || (() => false);   // the new interface's switch: rows take their `size` (IRON_SIZES)
  const open = [];               // ids, oldest first; the last is the top
  const floating = new Map();    // id -> {x, y} once dragged off the dock
  const leaving = new Set();     // ids sliding out
  const entering = new Set();    // ids sliding in on the next paint
  const stood = new Map();       // id -> where a docked window was last drawn (iron-sizes.js centreDocked)
  const listeners = new Set(), slot = new Map();        // id -> right offset (px from the World's right edge) of a docked window
  const lastAt = new Map();      // id -> { right } | { x, y }: where it was when it last closed
  const sized = new Map();       // id -> {w, h} set live by setSize (else o.sizeOf's saved one)
  const sizeOf = o.sizeOf || (() => null);
  const keepsPlace = (id) => iron() && rows.get(id).keepsPlace === true;   // ?ui=iron: dragged anywhere, docked on either side, remembered
  const placeOf = (id) => ((isHome(id) || keepsPlace(id)) && o.placeOf ? o.placeOf(id) : null);
  const tabWanted = new Map();   // id -> the tab a press asked it to show (openTab), until its renderer takes it
  const findWanted = new Map();  // id -> the row a link asked it to bring into view (goTo), until the shell finds it
  const pages = new Map();       // host id -> the page id it shows (a pageOf row opened from inside it)
  const cameFrom = new Map();    // id -> the window a press inside opened it from (back)
  const tookPlace = new Map();   // id -> the windows it closed as it opened from inside one of them (dismiss brings them back)
  const cameAlong = new Map();   // id -> the window its opening opened with it (openWith): one press opened both, so its next press shuts both
  const cameBack = new Set();    // the windows that stand again after the one in their place was shut
  const caretWanted = new Set(); // typing rows whose field should take the caret (takeCaret)
  const byHand = o.byHand || (() => false);
  const stack = o.stack || (() => false);   // the player's Settings switch Keep several windows open (src/data/the-path.js STACK_WINDOWS)
  const keyable = (id) => { const on = !o.keyable || o.keyable(id); if (!on && o.keyShut) o.keyShut(rows.get(id)); return on; };   // a window the Path has not shown yet answers no key
  const covered = o.covered || ((id) => live().slice(live().indexOf(id) + 1).length > 0);   // is anything drawn over this open window?
  const keep = o.keep || (() => {});   // (id, open): the player opened or closed a startsOpen row
  const mine = new Set();        // startsOpen rows the player opened: Esc closes them
  let starting = false;          // openAtStart is opening: no pick, no caret
  let opener = null;             // the window a press is being handled inside (from), or null
  let byHandNow = false;         // the player's key or icon is opening one (toggle), never the game
  let returning = false;         // back() is reopening a window: its own way back is kept

  const isModal = (id) => rows.get(id).modal === true || (iron() && !isPhone() && sizeClass(id) === 'r');   /* the iron Hunt Report stands centred */
  /* THE HUNT REPORT TAKES ITS TURN with the docked windows (review 2026-12-23 H40: the Inventory it opened slid over its X, and the next press on the report
     only brought it forward): one at a time like any two, side by side only where both stand whole (a 2560 screen). A popup never takes a turn. */
  const isReport = (id) => iron() && sizeClass(id) === 'r', turns = (id) => !isModal(id) || isReport(id);
  const roomBeside = (a, b) => (isReport(a) || isReport(b)) && [a, b].reduce((n, x) => n + (isModal(x) ? modalWide(x) : width(x)), 2 * DOCK_EDGE + DOCK_GAP) <= world().width;
  /* the popups opened from `id`: they stand over it, and close with it (a Cache opened from the report stood behind it, and into the next hunt) */
  const popupsOf = (id) => (iron() ? live().filter((x) => x !== id && !turns(x) && cameFrom.get(x) === id) : []);
  /* THE SIZE CLASS a window draws at under the switch: its row's; null with the switch off */
  const sizeClass = (id) => { const r = rows.get(id); return iron() ? r.size || null : null; };
  /* Over the dock: with the switch off, a row marked `over` (wider than the dock); on, an L only (a map or a board: every S and M docks) */
  const isOver = (id) => (iron() ? sizeClass(id) === 'l' : rows.get(id).over === true);
  /* Do two rows share the dock (either names the other in `beside`)? */
  const besides = (a, b) => (rows.get(a).beside || []).includes(b) || (rows.get(b).beside || []).includes(a);
  const hostOf = (id) => { for (const [h, p] of pages) if (p === id) return h; return null; };
  const docked = () => open.filter((id) => !floating.has(id) && !isModal(id));
  const isHome = (id) => rows.get(id).home === 'bl';
  /* A resizable window's size: the live one, else the saved one, else the row's (window-box.js), `boxed` its own under the switch. */
  const boxed = () => iron() && !isPhone(), minOf = (id) => minBox(rows.get(id), boxed()), homeBottom = () => (iron() ? IRON_HOME_BOTTOM : HOME_BOTTOM);
  function sizeNow(id) {
    const r = rows.get(id);
    if (!r.resizable) return { w: (iron() && bigWidth(r, world().width)) || (iron() && r.ironWidth && ownWidth(r, world().width, (p) => open.includes(p), world().height)) || (sizeClass(id) && ironWidth(sizeClass(id), world().width)) || r.width, h: r.height || null };
    return boxOf(r, sized.get(id) || sizeOf(id), world(), boxed(), homeBottom());
  }
  const width = (id) => sizeNow(id).w;
  const topOf = (y) => { const least = topEdge(boxed()); return Math.max(least, Math.min(Math.max(least, world().height - 48), y)); };   // a window's top, its head in reach
  /* The dock's reach for `id`: DOCK_MAX of the World, or the whole World when every window docked beside it is its partner. */
  function dockMax(id) {
    const occ = spans(id);
    return occ.length && occ.every((q) => besides(id, q.id)) ? world().width - DOCK_EDGE : world().width * (iron() ? IRON_DOCK_MAX : DOCK_MAX);
  }

  /* The other docked windows' occupied spans (right-edge offsets), sorted. A window that lies `over` the dock takes no span. */
  function spans(except) {
    return docked().filter((d) => d !== except && slot.has(d) && !leaving.has(d) && !isOver(d))
      .map((d) => ({ id: d, r: slot.get(d), w: width(d) })).sort((a, b) => a.r - b.r);
  }
  const fits = (r, w, occ) => r >= DOCK_EDGE && occ.every((q) => r + w + DOCK_GAP <= q.r || q.r + q.w + DOCK_GAP <= r);

  /* A free slot for id that keeps the dock inside its reach (its remembered one first), or null. */
  function freeSlot(id, prefer) {
    const w = width(id), occ = spans(id), max = dockMax(id);
    const tries = (Number.isFinite(prefer) ? [prefer] : []).concat([DOCK_EDGE], occ.map((q) => q.r + q.w + DOCK_GAP));
    for (const r of tries) if (fits(r, w, occ) && r + w <= max) return r;
    return null;
  }

  /* Give a docked window its slot: a free one; else pack the others right if that makes room; else close the oldest. */
  function place(id, prefer) {
    /* a window wider than the dock lies over it at the edge and moves nobody */
    if (isOver(id)) { slot.set(id, DOCK_EDGE); return; }
    for (;;) {
      const r = keepsPlace(id) && spans(id).length ? null : freeSlot(id, prefer);   // ?ui=iron: the Inventory takes its own side, the window it joins the next slot
      if (r !== null) { slot.set(id, r); return; }
      const occ = spans(id);
      if (!occ.length) { slot.set(id, DOCK_EDGE); return; }
      const packed = occ.reduce((s, q) => s + q.w + DOCK_GAP, DOCK_EDGE);
      if (packed + width(id) <= dockMax(id) + (iron() ? IRON_LAP : 0)) {   // a World a little short laps two partners' frames: neither closes the other
        let at = DOCK_EDGE;
        for (const q of keepsPlace(id) ? [{ id, w: width(id) }, ...occ] : [...occ, { id, w: width(id) }]) { slot.set(q.id, Math.min(at, world().width - DOCK_EDGE - q.w)); at += q.w + DOCK_GAP; }
        return;
      }
      drop(occ.map((q) => q.id).sort((a, b) => open.indexOf(a) - open.indexOf(b))[0]);
    }
  }

  /* `opening`: the drop before an opening of its own, whose tab wish (openTab) is that opening's */
  function drop(id, opening = false) {
    const i = open.indexOf(id);
    if (i >= 0) open.splice(i, 1);
    if (floating.has(id)) lastAt.set(id, Object.assign({}, floating.get(id)));
    else if (slot.has(id)) lastAt.set(id, { right: slot.get(id) });
    floating.delete(id);
    slot.delete(id);
    sized.delete(id);   // a reopen reads the saved size (the grip saved it on release)
    if (!opening) tabWanted.delete(id);   // a window whose code was still loading never took it (window-door.js)
    findWanted.delete(id);
    caretWanted.delete(id);
    leaving.delete(id);
    entering.delete(id);
    mine.delete(id);
    pages.delete(id);   // a host takes its page with it
  }

  /* ONE PRESS, ONE PAINT: a listener draws the whole HUD round the windows, so a window that takes another's place is told once, when both are
     done (told per window, every press on an open window's neighbour painted it all twice, 2026-12-24). */
  let held = 0, owed = false;
  function emit() {
    if (held) { owed = true; return; }
    for (const fn of listeners) fn({ open: open.slice() });
  }
  function once(fn) {
    held++;
    try { return fn(); } finally { if (!--held && owed) { owed = false; emit(); } }
  }

  const openWindow = (id) => once(() => openNow(id));
  function openNow(id) {
    if (!rows.has(id)) return false;
    const at = opener || (o.pressIn ? o.pressIn() : null), by = at && at !== id && live().includes(at) ? at : null;   // a press inside a window, or in the menu opened in one (pressIn: Report, from Friends)
    /* a page of the window the press was in: its host shows it, raised */
    if (by && (rows.get(id).pageOf || []).includes(by)) {
      if (open.includes(id)) drop(id, true);
      const was = hostOf(id);
      if (was) pages.delete(was);
      pages.set(by, id);
      if (open[open.length - 1] !== by) { open.splice(open.indexOf(by), 1); open.push(by); }
      emit();
      return true;
    }
    /* anywhere else it is a window of its own */
    if (hostOf(id)) pages.delete(hostOf(id));
    const gave = giveWay(id);
    const caret = !starting && rows.get(id).typing === true;
    if (open.includes(id) && !leaving.has(id)) {
      if (caret) caretWanted.add(id);
      /* raised (focus repaints), or already on top: a caret wish still needs a paint to be taken */
      const top = open[open.length - 1] === id;
      focus(id);
      if (top && caretWanted.has(id)) emit();
      return true;
    }
    if (!starting && rows.get(id).startsOpen) keep(id, true);   // opened, not raised: the player's pick
    if (by) cameFrom.set(id, by); else if (!returning) cameFrom.delete(id);
    if (returning) cameBack.add(id); else cameBack.delete(id);
    drop(id, true);
    if (isPhone() && !isModal(id)) for (const other of open.slice()) drop(other);
    /* ONE WINDOW AT A TIME (Tyler 2026-12-20: "opening windows is cluttering, allow only certain windows open at once (ones you may need
       to look at both at the same time)"): a window opened by the player takes the place of what is open, keeping only its newest
       partner from the coexistence table (`beside`: the bag and Storage, the Shop or Character). Chat (startsOpen, part of the
       screen) and the modals stay; a window opened from inside another keeps its way back (back), so nothing is lost. */
    if (!returning) tookPlace.delete(id);   // a window brought back keeps what it had replaced, so Esc walks the whole way back
    if (!stack() && !isPhone() && turns(id) && !starting && !rows.get(id).startsOpen) {
      const others = open.filter((x) => x !== id && turns(x) && !leaving.has(x) && !rows.get(x).startsOpen);
      const partner = others.filter((x) => besides(id, x) || roomBeside(id, x)).pop();
      const gone = gave.concat(others.filter((x) => x !== partner));   // an L that gave way comes back too (town review T140: B over the Shop, Esc, and the next Esc opened Settings)
      for (const x of gone) close(x);
      const returns = by || (rows.get(id).interrupts && !byHandNow);   // one opened by its key or icon just closes: only a press inside another window, or the game itself (the Hunt Report), leads back
      if (returns && gone.length && !returning) tookPlace.set(id, gone);
    }
    /* The cap counts the dock and the floats only: a modal floats over them and never closes one
       (Tyler v0.2.6: Configure action evicted the oldest docked window and the camera moved). */
    /* ...nor one sliding out (QA pass 13: B, Escape, C, Escape, H in a breath closed Chat, the oldest) */
    const sheets = () => open.filter((x) => !isModal(x) && !leaving.has(x));
    if (!isModal(id)) while (sheets().length >= MAX_OPEN) drop(sheets()[0]);
    if (starting) open.unshift(id); else open.push(id);   // opened by itself it stands under what the player has open (back in town: under the summary)
    if (!starting && rows.get(id).startsOpen) mine.add(id);
    if (caret) caretWanted.add(id);   // after drop(id), which forgets every wish
    if (!reducedMotion() && !starting) entering.add(id);   // open at start, it is part of the screen as it comes up: no slide in (a plate placed mid-slide moved on a hover)
    if (!isPhone() && !isModal(id)) {
      const was = lastAt.get(id) || placeOf(id);
      if (was && was.home) floating.set(id, { home: true });
      else if (was && Number.isFinite(was.x)) {
        const w = world();
        floating.set(id, { x: Math.max(0, Math.min(w.width - width(id), was.x)), y: topOf(was.y) });
      } else if (!was && isHome(id)) floating.set(id, { home: true });
      else place(id, was ? was.right : null);
    }
    emit();
    return true;
  }

  /* does `host` show its other side: the Great Hearth's pennants, each a window of its own by id */
  const oneWith = (host) => { const page = pages.get(host); return !!page && (rows.get(page).inside === host || rows.get(host).inside === page); };
  function close(id) {
    /* a page closes back to its host; one that is another side of the same place (`inside`) closes with it */
    const host = hostOf(id);
    if (host && oneWith(host)) return close(host);
    if (host) { pages.delete(host); emit(); return true; }
    if (!open.includes(id) || leaving.has(id)) return false;
    for (const x of popupsOf(id)) if (!o.mayShut || o.mayShut(x)) close(x);
    for (const m of [cameFrom, entering, caretWanted, tabWanted, cameAlong]) m.delete(id);
    for (const [by, x] of cameAlong) if (x === id) cameAlong.delete(by);
    if (rows.get(id).startsOpen) keep(id, false);
    if (reducedMotion()) { drop(id); emit(); return true; }
    leaving.add(id);
    emit();
    schedule(() => { if (leaving.has(id)) { drop(id); emit(); } }, MOTION_MS);
    return true;
  }

  /* AN L GIVES WAY (owner 2026-12-21: a second window opens beside the first, never on top; 2026-12-21 play-test P1-1): under the switch an L is
     the World less its edges, so nothing can stand beside it. A docked window that opens or comes to the front closes it instead of lying on
     it; a press inside the L keeps the way back to it (from/back). A modal popup, a home window (Chat) and the L's own pages stand over it. */
  function giveWay(id) {
    if (!iron() || isPhone() || isModal(id) || isHome(id) || isOver(id)) return [];
    return live().filter((x) => x !== id && isOver(x) && close(x));
  }

  /* THE PLAYER SHUTS A WINDOW (Esc, its X, its key again): it closes. One opened from inside another returns to it (All Heroes to the
     Inventory). Bringing back every window looked at before it took four presses to clear four windows (logic audit 2026-12-27). */
  const dismiss = (id) => once(() => dismissNow(id));
  function dismissNow(id) {
    if (o.mayShut && live().includes(id) && !o.mayShut(id)) return false;   // unsaved changes: the window asks, and stays
    const host = hostOf(id) || id, was = live().includes(host) ? tookPlace.get(host) : null;
    if (!close(id)) return false;
    if (was && host === id) {
      tookPlace.delete(id);
      try { returning = true; for (const x of was) if (rows.has(x)) openWindow(x); } finally { returning = false; }
    }
    return true;
  }

  function focus(id) {
    if (hostOf(id)) return focus(hostOf(id));
    if (!open.includes(id) || leaving.has(id)) return false;
    giveWay(id);
    const up = [id, ...popupsOf(id)], at = open.length - up.length;
    if (up.some((x, i) => open[at + i] !== x)) { for (const x of up) { open.splice(open.indexOf(x), 1); open.push(x); } emit(); }
    return true;
  }

  /* A window's icon and key SHOW it: shut, it opens; under another window, it comes to the front; only one in plain view closes
     (Tyler 2026-12-18: with Hunts under Character, one press on Hunts closed the window he could not see). */
  function toggle(id) {
    if (!isOpen(id)) { byHandNow = true; try { return openWindow(id); } finally { byHandNow = false; } }
    const seen = !covered(hostOf(id) || id);
    if (pages.has(id) && !oneWith(id)) { pages.delete(id); return seen ? (emit(), true) : focus(id); }   // it shows one of its pages: its own body again
    const along = cameAlong.get(id), done = seen ? dismiss(id) : focus(id);
    return done && seen && along ? dismiss(along) || done : done;
  }

  /** Open (or raise) `id` on `tab`: its renderer takes the wish on its next patch (takeTab). */
  function openTab(id, tab) {
    if (!rows.has(id) || typeof tab !== 'string') return false;
    tabWanted.set(id, tab);
    pages.delete(id);   // a host asked for one of its own tabs shows itself, not its page
    if (open.includes(id) && !leaving.has(id)) { focus(id); emit(); return true; }
    return openWindow(id);
  }

  /** A link's door (src/shell/goto.js): open (or raise) `id`, on `o.tab` when given, then ask it for row `o.find` (its renderer
      marks the row data-hs-find; the shell scrolls to it and rings it once drawn). Another link's wish replaces this one. */
  function goTo(id, o) {
    if (!rows.has(id)) return false;
    const tab = o && typeof o.tab === 'string' && o.tab ? o.tab : null;
    const find = o && typeof o.find === 'string' && o.find ? o.find : null;
    const done = tab ? openTab(id, tab) : openWindow(id);
    if (!done) return false;
    if (find) findWanted.set(id, find); else findWanted.delete(id);
    emit();
    return true;
  }

  /* A WINDOW MADE SMALLER NEVER LOSES ONE (friends' panel 2026-11-01): the kept place stays as it was, so it comes back when the
     window grows; what is drawn is held on screen. A float keeps its head in reach; a docked window overlaps its neighbour
     rather than run off the left edge, and a press raises it. */
  function floatAt(id) {
    const f = floating.get(id), w = world();
    if (f.x === 0 && keepsPlace(id) && o.leftDock) { const at = o.leftDock(); return { x: Math.max(0, Math.min(w.width - width(id), at.x)), y: Math.max(at.y, topOf(f.y)) }; }
    return { x: Math.max(0, Math.min(w.width - width(id), f.x)), y: topOf(f.y) };
  }
  function dockRight(id, r) {
    return Math.max(DOCK_EDGE, Math.min(r, world().width - width(id) - DOCK_EDGE));
  }

  /** The live windows, oldest first (a window sliding out is already gone). */
  const live = () => open.filter((id) => !leaving.has(id));
  /* A click on Close leaves focus on that button through the 120 ms slide-out: Enter then is the shell's (Chat), not a closed window's. */
  const inLeaving = (t) => { const w = t && typeof t.closest === 'function' ? t.closest('[data-hs-win]') : null; return !!w && leaving.has(w.getAttribute('data-hs-win')); };
  /** A window is open, or shown as a page of an open one. */
  function isOpen(id) { return live().includes(id) || (hostOf(id) !== null && live().includes(hostOf(id))); }

  /** The way back from `id` (or the page it shows): its page closes, else it closes and the window it was opened from opens. */
  function back(id) {
    const host = hostOf(id);
    if (host) return back(host);
    if (pages.has(id)) { pages.delete(id); emit(); return true; }
    const to = cameFrom.get(id);
    if (!to || !rows.has(to) || !live().includes(id)) return false;
    const was = opener;
    opener = null;
    returning = true;
    try { close(id); openWindow(to); } finally { opener = was; returning = false; }
    return true;
  }
  /** Where back(id) goes: `id` itself when it shows a page (its own body), the window it came from, or null. */
  function backTo(id) {
    if (pages.has(id)) return id;
    return live().includes(id) && cameFrom.has(id) ? cameFrom.get(id) : null;
  }
  /** Run `fn` as a press inside window `id`: what it opens remembers `id` (and opens as its page when it may). */
  function from(id, fn) {
    const was = opener;
    opener = rows.has(id) ? id : null;
    try { return fn(); } finally { opener = was; }
  }

  let clearedAt = -Infinity;
  function onEscape() {
    const l = live().filter((id) => !rows.get(id).startsOpen || mine.has(id));
    if (l.length) return pages.has(l[l.length - 1]) && !oneWith(l[l.length - 1]) ? back(l[l.length - 1]) : dismiss(l[l.length - 1]);
    /* the window this press was for closed itself a moment ago (clearWay): it opens no menu over the new fight (playtest loop 11, three times) */
    if (Date.now() - clearedAt < CLEARED_MS) return true;
    for (const r of rows.values()) if (r.escape) return openWindow(r.id);
    return false;
  }

  /** Route a keydown. Returns true when the shell consumed it (the host then preventDefaults). */
  function handleKey(ev) {
    if (isTypingEvent(ev, inLeaving, byHand)) return false;
    const k = String(ev.key || '').toLowerCase();
    if (k === 'escape') return onEscape();
    /* a typing row's key while it is open hands its field the caret (Enter starts a line); anything else toggles */
    for (const r of rows.values()) if (keyOf(r) === k && k !== 'escape') return keyable(r.id) && (r.typing && isOpen(r.id) ? openWindow(r.id) : toggle(r.id));
    for (const r of rows.values()) for (const own of Object.keys(r.tabKeys || {})) if (tabKeyOf(r, own) === k) return keyable(r.id) && (o.onTab && isOpen(r.id) && o.onTab(r.id, r.tabKeys[own]) ? toggle(r.id) : openTab(r.id, r.tabKeys[own]));   // on that tab already: the key shuts it
    return false;
  }

  const modalWide = (id) => (rows.get(id).full && Math.max(RESIZE_MIN.w, world().width - 2 * DOCK_EDGE)) || (iron() && rows.get(id).ironWidth) || (sizeClass(id) && ironWidth(sizeClass(id), world().width)) || rows.get(id).width;   // as drawn: the iron Hunt Report is wider than its row
  /* A moved modal's spot, held wholly inside the World (its width, and its height `h` when the host measured it). */
  function modalAt(id, f) {
    const w = world();
    const wide = Math.min(modalWide(id), w.width), tall = Number.isFinite(f.h) && f.h > 0 ? Math.min(f.h, w.height) : 48;
    return { x: Math.round(Math.max(0, Math.min(w.width - wide, f.x))), y: Math.round(Math.max(topEdge(boxed()), Math.min(w.height - tall, f.y))) };
  }

  /** Float a window at {x, y} (desktop only), clamped inside the World; a modal also takes its height `h`. */
  function float(id, pos) {
    if (isPhone() || !open.includes(id) || !pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return false;
    const w = world();
    slot.delete(id);
    if (isModal(id)) floating.set(id, Object.assign(modalAt(id, pos), Number.isFinite(pos.h) ? { h: pos.h } : {}));
    else floating.set(id, { x: Math.round(Math.max(0, Math.min(w.width - width(id), pos.x))), y: Math.round(topOf(pos.y)) });
    if (open[open.length - 1] !== id) { open.splice(open.indexOf(id), 1); open.push(id); }
    emit();
    return true;
  }

  /**
   * Resize a resizable window (desktop only) to {w, h}, clamped; returns the size it took, or null.
   * `keepBottom`: a window placed by its top grows UP (its bottom edge stays), as the home corner does.
   */
  function setSize(id, size, keepBottom) {
    if (isPhone() || !open.includes(id) || !rows.get(id).resizable || !size) return null;
    const before = sizeNow(id);
    sized.set(id, { w: Math.round(size.w), h: Math.round(size.h) });
    const now = sizeNow(id);
    sized.set(id, now);
    const f = floating.get(id);
    if (keepBottom && f && !f.home) f.y = Math.max(0, f.y - (now.h - before.h));
    emit();
    return now;
  }

  /** A window dragged by ANY edge or corner (?ui=iron: Chat): its whole box at once; it stands where it was put. Returns the box it took, or null. */
  function setBox(id, box) {
    const now = setSize(id, box), at = now && insideWorld(box, now, world());
    if (at) { floating.set(id, at); emit(); }
    return at && Object.assign({}, at, now);
  }

  /** Where the player put home window `id` (or one that keepsPlace), or null while it stands at its home, or in the dock. */
  function placedAt(id) { const f = isHome(id) || keepsPlace(id) ? floating.get(id) : null; return f && !f.home ? { x: f.x, y: f.y } : null; }
  /** THE WAY INTO A HUNT, CLEARED (playtest loops 3 and 4: Talents, Character and Heroes left open lay over the new fight): every open window closes but
      the home ones (Chat) and any the player dragged to its own place. */
  function clearWay() { clearedAt = Date.now(); for (const id of live()) if (!isHome(id) && !floating.has(id)) close(id); }
  /** Every home window (or only `only`) back to its home, open or not; a kept one back to the dock. */
  function goHome(only) {
    for (const id of rows.keys()) if (only && id !== only) continue; else if (isHome(id)) { lastAt.delete(id); if (floating.has(id)) floating.set(id, { home: true }); } else if (keepsPlace(id)) { lastAt.delete(id); if (floating.delete(id)) place(id, null); }
    emit();
  }

  function dock(id) {
    if (!floating.delete(id)) return false;
    if (!isModal(id)) place(id, null);   // a modal "docks" back to the centre
    emit();
    return true;
  }

  /** The size class changed: the phone keeps only the top window, docked. */
  function resize() {
    if (isPhone()) {
      const sheets = open.filter((id) => !isModal(id));
      while (sheets.length > 1) drop(sheets.shift());
      floating.clear();
      slot.clear();
    } else for (const id of docked()) if (!slot.has(id)) { if (isHome(id)) floating.set(id, placeOf(id) || { home: true }); else place(id, null); }
    emit();
  }

  /** Where each open window sits: docked ones at their own slot (never the stack order), z from the stack. */
  function layout() {
    const phone = isPhone();
    const out = [];
    for (let i = 0; i < open.length; i++) {
      const id = open[i], r = rows.get(id);
      const e = /** @type {Record<string, any>} */ ({ id, z: 10 + i, top: i === open.length - 1, entering: entering.has(id), leaving: leaving.has(id), phone, size: sizeClass(id) });
      if (isModal(id)) Object.assign(e, { docked: false, modal: true, width: modalWide(id) }, !phone && floating.has(id) ? modalAt(id, floating.get(id)) : {});
      else if (phone) Object.assign(e, { docked: true, right: 0, width: null });
      else if (floating.has(id) && floating.get(id).home) Object.assign(e, { docked: false, x: DOCK_EDGE, bottom: homeBottom(), width: width(id), height: r.resizable ? sizeNow(id).h : null });
      else if (floating.has(id)) Object.assign(e, floatAt(id), { docked: false, width: width(id), height: r.resizable ? sizeNow(id).h : null });
      /* never wider than the World less its edges (live audit 2026-12-07: at 897 px Hunts' 960 ran off the left, "NTS", "ill Cellar") */
      else Object.assign(e, { docked: true, right: slot.has(id) ? slot.get(id) : DOCK_EDGE, width: Math.min(width(id), Math.max(RESIZE_MIN.w, world().width - 2 * DOCK_EDGE)), height: r.resizable ? sizeNow(id).h : null });
      if (e.docked && !phone) e.right = dockRight(id, e.right);
      out.push(e);
    }
    entering.clear();
    return iron() && !phone ? asideOf(centreDocked(out, world().width, keepsPlace, stood, (id) => !rows.get(id).startsOpen), world().width) : out;   // a centred window a docked one opens over steps aside (iron-sizes.js)
  }

  const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
  /** The shell mounts, or a hunt is over: open every startsOpen row the player has not shut (isShut(row)), desktop only, never at the cost of
      a window the player has open. The ids it opened. */
  function openAtStart(isShut) {
    if (isPhone()) return [];
    const out = [];
    starting = true;
    try { for (const r of rows.values()) if (r.startsOpen && !isOpen(r.id) && open.length < MAX_OPEN && !(isShut && isShut(r)) && openWindow(r.id)) out.push(r.id); } finally { starting = false; }
    return out;
  }

  return {
    open: openWindow, close, dismiss, toggle, focus, float, dock, placedAt, keepsPlace, clearWay, goHome, resize, setSize, setBox, minOf, homeBottom, handleKey, layout, subscribe, openTab, goTo, openAtStart,
    /** Open `id` beside `by`, whose opening brings it (Storage and the bag). */
    openWith(by, id) {
      if (slot.has(by) && !floating.has(by) && !placeOf(id) && width(by) + width(id) + 2 * DOCK_EDGE + DOCK_GAP > world().width + IRON_LAP) return false;   // no room for both: it would close the one just opened (T139)
      const on = openWindow(id); if (on) cameAlong.set(by, id); return on;
    },
    /** Should `id`'s field take the caret now? Once (its renderer asks as it patches). */
    takeCaret: (id) => caretWanted.delete(id),
    /** Is a caret wish waiting for `id`? (the shell re-patches that window at once) */
    wantsCaret: (id) => caretWanted.has(id),
    /** The row a link asked `id` to bring into view, or null (it stays asked until takeFind: the row may draw later). */
    wantsFind: (id) => findWanted.get(id) || null,
    /** The shell found the row: the wish is spent. */
    takeFind(id) { const f = findWanted.get(id) || null; findWanted.delete(id); return f; },
    /** The tab a press asked `id` to show, once (its renderer reads it as it patches), or null. */
    takeTab(id) { const t = tabWanted.has(id) ? tabWanted.get(id) : null; tabWanted.delete(id); return t; },
    /** Is a tab wish waiting for `id`? (the shell re-patches that window at once) */
    wantsTab: (id) => tabWanted.has(id),
    /** The size a window shows at now ({w, h}; h null for a row that sizes to its content). */
    sizeOf: (id) => (rows.has(id) ? sizeNow(id) : null),
    /** The open windows, oldest first, then the pages they show. */
    openIds: () => live().concat(live().filter((h) => pages.has(h)).map((h) => pages.get(h))),
    isOpen,
    /** Did an open window take `id`'s place (closing it brings `id` back)? */
    comesBack: (id) => live().some((x) => (tookPlace.get(x) || []).includes(id)),
    /** Did `id` last come up on its own way back, not opened afresh? What it showed still stands then. */
    cameBack: (id) => cameBack.has(id),
    back, backTo, from,
    /** The page window `id` shows in place of its own body, or null. */
    pageIn: (id) => (live().includes(id) && pages.has(id) ? pages.get(id) : null),
    row: (id) => rows.get(id) || null, rows: () => Array.from(rows.values()),
  };
}
