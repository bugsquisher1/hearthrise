// ════════════════════════════════════════════════════════════════════════
// src/render/interface-size.js — INTERFACE SIZE: the whole interface drawn larger, on this device alone (Settings, Display; ?ui=iron).
//
// The game runs in a frame of its own address, zoomed. Inside it every measure agrees, as under the browser's own zoom: the width a media query
// asks for, the px a script reads and the devicePixelRatio, so ./device-px.js keeps pixel art on whole device px. The World reads sizeNow (./device-px.js) and
// stays the size it was (src/world/render/canvas-backend.js): it has its own zoom.
//
//   SIZES         percent. None is under 100: a frame's art px would fall to half its width
//   FLOOR         (./size-frame.js) the smallest window the interface is drawn for, in its own px (iron-sizes.js, 1366 by 768 less a browser's bars). A size that
//                 leaves less is not offered, and a pick that no longer fits gives way to the largest that does until the window is larger
//   mountFrame    (./size-frame.js) the page itself: src/app/boot.js asks for it in place of the game when this device holds a pick
//   applySize     a pick just kept, seen at once in a frame; a page with none yet loads again into one
// A display preference of this device: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════
import { frameOf, sizeNow, SIZE_PARTS } from './device-px.js';
import { devicePref } from './device-prefs.js';
import { fitFrame, sizeDrawn as drawnOf, sizeFits, sizeWorks as zooms } from './size-frame.js';

export const SIZES = SIZE_PARTS.sizes;
export { sizeFits };
/** The size drawn for a pick: the largest that fits, up to the pick. Pure. */
export const sizeDrawn = (pick, w, h) => drawnOf(pick, w, h, SIZES);

/** The percent drawn now. */
export const sizeShown = (win) => Math.round(sizeNow(win) * 100);
/** Whether `size` percent fits the browser's window now: the page the frame stands in, or this one. */
export const sizeOffered = (win, size) => { const o = frameOf(win) ? win.parent : win; return sizeFits(size, o.innerWidth, o.innerHeight); };
/** Whether this browser zooms a frame as it zooms a page. */
export const sizeWorks = (win) => !!frameOf(win) || zooms(win);

/** A pick was kept (./device-prefs.js): draw it. */
export function applySize(win) {
  const f = frameOf(win);
  if (f) fitFrame(f, win.parent, SIZE_PARTS); else if (devicePref('size') !== '100') win.location.reload();
}
