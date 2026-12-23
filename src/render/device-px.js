// ════════════════════════════════════════════════════════════════════════
// src/render/device-px.js — PIXEL ART STAYS WHOLE ON A SCALED SCREEN (Tyler 2026-11-16: the game looked
// blurry and grainy at Windows' 125 % and 150 %).
//
// A Windows display scale is a devicePixelRatio of 1.25 or 1.5, so a 6 px frame is 7.5 device px and a
// 32 px icon 40: the art's pixels came out 2 and 3 device px wide side by side. This writes the screen's
// ratio as --dpr on <html>; src/styles/tokens.css turns it into --art-px (one art px of a UI frame, plate
// or mark) and --icon-step (a 32-art-px icon at x1), each a WHOLE number of device px. A screen whose scale
// changes is written again: a window dragged to a display of another scale keeps its CSS size (only the
// resolution query hears it), a browser zoom or a new display scale resizes the page. A property of the
// device: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════

import { MOBILE_QUERY } from './mobile-query.js';
import { pickUiSkin, UI_SKIN_KEY } from './ui-skin.js';

/** Where this device keeps its Interface Size (./device-prefs.js). */
export const SIZE_KEY = 'hr-interface-size';
/** Does the browser's own page hold the game in a frame, for a size other than 100 %? */
export function sizePicked(win) {
  try { const v = win.parent === win && win.HearthriseStorage.get(SIZE_KEY); return !!v && v !== '100'; } catch (e) { return false; }
}
/** The mark of the frame the game runs in at another Interface Size (./interface-size.js). */
export const SIZE_FRAME = 'data-hr-size';
/** That frame, or null where this page is the browser's own (another site's frame cannot be read, and is none of ours). */
export function frameOf(win) {
  try { return win.frameElement && win.frameElement.hasAttribute(SIZE_FRAME) ? win.frameElement : null; } catch (e) { return null; }
}
/** What the frame's own file needs of this page (./size-frame.js, which imports nothing). */
export const SIZE_PARTS = Object.freeze({ mark: SIZE_FRAME, key: SIZE_KEY, phone: MOBILE_QUERY, sizes: Object.freeze([100, 110, 120, 130, 140, 150, 175, 200]),
  iron: (win) => pickUiSkin(win.location.search, win.HearthriseStorage.get(UI_SKIN_KEY)).skin === 'iron' });
/** The Interface Size drawn now, 1 for 100 %: what stays the size it was (the World) divides the page's devicePixelRatio by it. */
export function sizeNow(win) { const f = frameOf(win); return (f && Number(f.style.zoom)) || 1; }

/* The query that hears the next change, held here: a MediaQueryList only its own listener holds is collected, and its
   change never comes. */
let watching = null;

/** The most whole device px no more than `px` CSS px, in CSS px: one art px of a canvas meant to be shown at `px` (--art-px is the same sum for 2). */
export const wholePx = (win, px) => { const r = win.devicePixelRatio > 0 ? win.devicePixelRatio : 1; return Math.max(1, Math.floor(px * r + 1e-6)) / r; };

/** Write --dpr on `win`'s <html> now and again whenever the screen's scale changes, for the page's life. */
export function mountDevicePx(win) {
  const root = win.document.documentElement;
  const write = () => {
    const dpr = win.devicePixelRatio > 0 ? win.devicePixelRatio : 1;
    if (root.style.getPropertyValue('--dpr') !== String(dpr)) root.style.setProperty('--dpr', String(dpr));
    if (watching) watching.removeEventListener('change', write);
    /* matches only this exact ratio, so its change is the next one (MDN's watch for a devicePixelRatio change) */
    watching = typeof win.matchMedia === 'function' ? win.matchMedia('(resolution: ' + dpr + 'dppx)') : null;
    if (watching) watching.addEventListener('change', write);
  };
  write();
  win.addEventListener('resize', write);
}
