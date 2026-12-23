// ════════════════════════════════════════════════════════════════════════
// src/render/interface-size.js — INTERFACE SIZE: the whole interface drawn larger, on this device alone (Settings, Display; ?ui=iron).
//
// The game runs in a frame of its own address, zoomed. Inside it every measure agrees, as under the browser's own zoom: the width a media query
// asks for, the px a script reads and the devicePixelRatio, so ./device-px.js keeps pixel art on whole device px. The World reads sizeNow (./device-px.js) and
// stays the size it was (src/world/render/canvas-backend.js): it has its own zoom.
//
//   SIZES         percent. None is under 100: a frame's art px would fall to half its width
//   FLOOR         the smallest window the interface is drawn for, in its own px (iron-sizes.js, 1366 by 768 less a browser's bars). A size that
//                 leaves less is not offered, and a pick that no longer fits gives way to the largest that does until the window is larger
//   mountFrame    the page itself: src/app/boot.js asks for it in place of the game when this device holds a pick
//   applySize     a pick just kept, seen at once in a frame; a page with none yet loads again into one
// A display preference of this device: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════
import { frameOf, sizeNow, SIZE_FRAME } from './device-px.js';
import { devicePref, DEVICE_PREFS } from './device-prefs.js';
import { MOBILE_QUERY } from './mobile-query.js';
import { pickUiSkin, UI_SKIN_KEY } from './ui-skin.js';

export const SIZES = Object.freeze(DEVICE_PREFS.size.values.map(Number));
export const FLOOR = Object.freeze({ w: 1352, h: 720 });

/** Does the interface at `size` percent have its room in a window of `w` by `h`? Pure. */
export const sizeFits = (size, w, h) => size === 100 || (Math.round(w * 100 / size) >= FLOOR.w && Math.round(h * 100 / size) >= FLOOR.h);
/** The size drawn for a pick: the largest that fits, up to the pick. Pure. */
export const sizeDrawn = (pick, w, h) => Math.max(100, ...SIZES.filter((s) => s <= pick && sizeFits(s, w, h)));

/* the browser's window: the page the frame stands in, or this one */
const outerOf = (win) => (frameOf(win) ? win.parent : win);

/** The percent drawn now. */
export const sizeShown = (win) => Math.round(sizeNow(win) * 100);
/** Whether `size` percent fits the browser's window now. */
export const sizeOffered = (win, size) => { const o = outerOf(win); return sizeFits(size, o.innerWidth, o.innerHeight); };

/* Whether this browser's zoom on a frame is its own (Chromium 128): asked once, of a frame nobody sees (its
   width is read first: the zoom reaches the frame with the layout). */
let can = null;
export function sizeWorks(win) {
  if (frameOf(win)) return true;
  if (can !== null) return can;
  const f = win.document.createElement('iframe');
  f.style.cssText = 'position: absolute; width: 10px; height: 10px; visibility: hidden; zoom: 2;';
  win.document.body.appendChild(f);
  can = f.offsetWidth > 0 && !!f.contentWindow && Math.abs(f.contentWindow.devicePixelRatio / win.devicePixelRatio - 2) < 0.05;
  f.remove();
  return can;
}

function fit(frame, outer) {
  const store = outer.HearthriseStorage, iron = pickUiSkin(outer.location.search, store ? store.get(UI_SKIN_KEY) : null).skin === 'iron';
  const plain = !iron || outer.matchMedia(MOBILE_QUERY).matches || !sizeWorks(outer);
  const zoom = String((plain ? 100 : sizeDrawn(Number(store.get(DEVICE_PREFS.size.key)) || 100, outer.innerWidth, outer.innerHeight)) / 100);
  if (frame.style.zoom !== zoom) frame.style.zoom = zoom;
}

/** A pick was kept (./device-prefs.js): draw it. */
export function applySize(win) {
  const f = frameOf(win);
  if (f) fit(f, win.parent); else if (devicePref('size') !== '100') win.location.reload();
}

/** Put the game in its frame on this page, and keep its size right as the window changes. */
export function mountFrame(win) {
  const doc = win.document, f = doc.createElement('iframe');
  f.setAttribute(SIZE_FRAME, '');
  f.title = 'Hearthrise';
  f.allow = 'fullscreen; clipboard-write';
  f.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; border: 0;';
  fit(f, win);
  f.src = win.location.href;
  const inside = () => { if (f.contentWindow) f.contentWindow.focus(); };
  /* THE ADDRESS IS THE GAME'S: what it takes out of its own (a friend's code, a login link's token) leaves the bar too, so a reload never sends it twice */
  const told = () => { const at = f.contentWindow.location.href; if (at.startsWith(win.location.origin) && at !== win.location.href) win.history.replaceState(null, '', at); };
  f.addEventListener('load', () => {
    const h = f.contentWindow.history, was = h.replaceState;
    h.replaceState = function (...a) { was.apply(h, a); told(); };
    f.contentWindow.addEventListener('hashchange', told);
    told(); inside();
  });
  win.addEventListener('focus', inside);
  win.addEventListener('resize', () => fit(f, win));
  doc.body.replaceChildren(f);
}
