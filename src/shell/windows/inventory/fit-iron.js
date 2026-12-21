// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/fit-iron.js — THE NEW INTERFACE'S BAG FITS ITS WINDOW (?ui=iron only; index.js fitNow calls it).
//
// Play-test 2026-12-21 P0-2 and P1-3: in a hunt the bag stands between the place banner and the action bar (window-fit.js: the hunt's controls stay
// in reach, nothing rises over them), 405 px at 1366x768, and the stand of six socket rows was cut with a row and a half of the bag beside it; at
// 1920 its x2 stand was cut by the foot. The rule: an M window holds the whole worn set and three whole rows of the bag at 1366 in a hunt.
// So the stand takes the largest of its forms that the column holds, measured, never a screen size:
//   x2     the worn set and the hero at x2, two socket columns either side (a tall window: 1920 in town)
//   x1     the same at x1 (the bag in a hunt at 1920, in town at 1366 when the window is tall enough)
//   short  three socket rows, two columns either side and the hero between them, the rings and the ammo under the hero (1366 in a hunt)
// The room is the window's cap less everything that is not the columns, so a form never decides its own room (no flip on the next pass). The
// foot stands under both columns at one height whether a stack is picked or not (iron.css), so neither a pick nor Details takes a row of the bag.
// Display only: nothing here reads or writes a server number.
// ════════════════════════════════════════════════════════════════════════

/** The stand's forms, largest first (iron.css draws each from .hw-doll[data-fit]). */
export const IRON_DOLL_FITS = Object.freeze(['x2', 'x1', 'short']);

const SIG = new WeakMap();

/** The px the columns get with the window at its cap: its cap less its head, toolbar, foot and frame. Null where the window has no cap. */
export function columnRoom(frame, cols, view) {
  const cap = parseFloat(frame.style.maxHeight) || parseFloat(view.getComputedStyle(frame).maxHeight);
  return Number.isFinite(cap) ? Math.floor(cap - (frame.offsetHeight - cols.clientHeight)) : null;
}

/** The largest form whose stand stands in `room` px, given each form's measured height. Pure. */
export function dollFit(room, heights) {
  for (const f of IRON_DOLL_FITS) if (Number.isFinite(heights[f]) && heights[f] <= room + 0.5) return f;
  return IRON_DOLL_FITS[IRON_DOLL_FITS.length - 1];
}

/** Give the stand its form for the room its column has now. A phone's sheet scrolls as one and keeps the x1 stand. Layout reads and writes only. */
export function fitIron(root, phone) {
  const doll = root.querySelector('.hw-doll'), cols = root.querySelector('.hw-inv-cols'), frame = root.closest('.hs-win');
  const view = root.ownerDocument.defaultView;
  if (!doll || !cols || !frame || !view) return;
  /* the foot never seats beside the stand here (index.js seatFoot is the other skin's) */
  if (root.classList.contains('is-foot-beside')) root.classList.remove('is-foot-beside');
  const room = phone ? null : columnRoom(frame, cols, view);
  const sig = [phone, view.innerWidth, view.innerHeight, frame.offsetWidth, room].join('|');
  if (SIG.get(root) === sig && doll.hasAttribute('data-fit')) return;
  SIG.set(root, sig);
  if (room === null) { if (doll.getAttribute('data-fit') !== 'x1') doll.setAttribute('data-fit', 'x1'); return; }
  const was = doll.getAttribute('data-fit'), heights = {};
  for (const f of IRON_DOLL_FITS) { doll.setAttribute('data-fit', f); heights[f] = doll.offsetHeight; }
  const fit = dollFit(room, heights);
  doll.setAttribute('data-fit', fit);
  if (fit !== was) SIG.set(root, [phone, view.innerWidth, view.innerHeight, frame.offsetWidth, columnRoom(frame, cols, view)].join('|'));
}
