// ════════════════════════════════════════════════════════════════════════
// src/render/size-frame.js — THE GAME IN A ZOOMED FRAME OF ITS OWN PAGE, for an Interface Size over 100 % (./interface-size.js says why).
//
// src/app/boot.js asks for this file by URL, and only on a device that holds a pick. It imports nothing: a module it shared with the sign-in screen
// would be cut out of the bundle into a file of its own, one more for every player to ask for (tools/lib/site-delivery.mjs). What it needs of those
// modules comes in `parts` (./device-px.js SIZE_PARTS).
//   sizeFits, sizeDrawn   the room a size needs, and the size a pick gets
//   sizeWorks             whether this browser zooms a frame as it zooms a page
//   fitFrame, mountFrame  the frame's zoom for its window, and the frame itself in place of the game
// ════════════════════════════════════════════════════════════════════════
/** The smallest window the interface is drawn for, in its own px (iron-sizes.js, 1366 by 768 less a browser's bars). */
export const FLOOR = Object.freeze({ w: 1352, h: 720 });

/** Does the interface at `size` percent have its room in a window of `w` by `h`? Pure. */
export const sizeFits = (size, w, h) => size === 100 || (Math.round(w * 100 / size) >= FLOOR.w && Math.round(h * 100 / size) >= FLOOR.h);
/** The size drawn for a pick: the largest of `sizes` that fits, up to the pick. Pure. */
export const sizeDrawn = (pick, w, h, sizes) => Math.max(100, ...sizes.filter((s) => s <= pick && sizeFits(s, w, h)));

/* Whether this browser's zoom on a frame is its own (Chromium 128): asked once, of a frame nobody sees (its
   width is read first: the zoom reaches the frame with the layout). */
let can = null;
export function sizeWorks(win) {
  if (can !== null) return can;
  const f = win.document.createElement('iframe');
  f.style.cssText = 'position: absolute; width: 10px; height: 10px; visibility: hidden; zoom: 2;';
  win.document.body.appendChild(f);
  can = f.offsetWidth > 0 && !!f.contentWindow && Math.abs(f.contentWindow.devicePixelRatio / win.devicePixelRatio - 2) < 0.05;
  f.remove();
  return can;
}

/** The frame's zoom for the window it stands in. */
export function fitFrame(frame, outer, parts) {
  const plain = !parts.iron(outer) || outer.matchMedia(parts.phone).matches || !sizeWorks(outer);
  const zoom = String((plain ? 100 : sizeDrawn(Number(outer.HearthriseStorage.get(parts.key)) || 100, outer.innerWidth, outer.innerHeight, parts.sizes)) / 100);
  if (frame.style.zoom !== zoom) frame.style.zoom = zoom;
}

/** Put the game in its frame on this page, and keep its size right as the window changes. */
export function mountFrame(win, parts) {
  const doc = win.document, f = doc.createElement('iframe');
  f.setAttribute(parts.mark, '');
  f.title = 'Hearthrise';
  f.allow = 'fullscreen; clipboard-write';
  f.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; border: 0;';
  fitFrame(f, win, parts);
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
  win.addEventListener('resize', () => fitFrame(f, win, parts));
  doc.body.replaceChildren(f);
}
