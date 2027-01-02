// ════════════════════════════════════════════════════════════════════════
// src/render/images.js — ONE READY SHEET PER URL, HELD FOR THE PAGE'S LIFE.
//
// The world atlases are big sheets every World mount and the Character
// window's outfit preview read. Each asked for its own new image, so a pane
// remounted (a character switch, a sign-in again) fetched every sheet again
// (Coordinator QA, 2026-10-20). Here a sheet loads ONCE per page:
//
//   heldImage(doc, src)  Promise<ImageBitmap|HTMLImageElement>: the one ready
//                        sheet for that URL (src/world/atlas.js)
//
// Keyed by the absolute URL, so 'assets/x.png' and its full form are one entry.
// A failed load is dropped, so the next request may retry it.
// WHAT IS HELD HAS A LIMIT (2026-12-31): the sheets asked for last, HELD_MB of them decoded. It was every sheet the page ever read: the town is
// about 110 MB, each hunting ground 15 to 55 more, all of them 1,100, and none left before the page closed. A sheet let go here is still whoever's
// drawing from it, and asked for again while anyone has it, that same one is given: never a second copy. Else the browser's store has it. (DOM icons are kept as nodes instead:
// src/render/paint.js keyedChild and rows' keep.)
// A LOAD THAT STALLS (neither loaded nor failed by LOAD_WAIT_MS: a request stuck on a bad line) is let go and asked
// again, LOAD_TRIES in all, then fails like any failed load (report #81: a sheet that never came held the town's view;
// src/world/view-sheets.js stops waiting on it long before this gives up).
// A LOAD THAT FAILS (a dropped line, a 5xx) is asked again too, after ERROR_WAIT_MS, then ERROR_WAIT_MS times the try (audit
// 2026-12-17 client #2: one failed request left the World's boxes until a reload). A real 404 fails the same LOAD_TRIES times and
// stops: never a loop. What asks again later (the network back, a new scene) is src/world/atlas.js createSceneImages.
// ════════════════════════════════════════════════════════════════════════

import { siteJson } from '../utils/site-file.js';

const HELD = new Map();   // absolute URL -> Promise<ImageBitmap|HTMLImageElement>, the one asked for longest ago first
const SIZES = new Map();   // absolute URL -> MB decoded, once it has landed
const LET_GO = new Map();   // absolute URL -> WeakRef of the sheet let go: still there while a pane draws from it
/** The town and three or four hunting grounds. */
export const HELD_MB = 256;
export const LOAD_WAIT_MS = 15000;
export const LOAD_TRIES = 3;
export const ERROR_WAIT_MS = 1500;

/* decode() can stay pending for good in a page that is not rendering (a hidden tab, an occluded window, the Steam
   overlay; live v0.2.106: pending at 8 s after a 38 ms load, the World on "Still loading" for 60-100 s), so it
   is waited on only this long. createImageBitmap decodes the sheet by itself. */
const DECODE_WAIT_MS = 500;

/* The sheet decoded, or DECODE_WAIT_MS gone by: whichever comes first. A decode that fails still rejects. */
function decodedOrLate(win, img) {
  if (typeof img.decode !== 'function') return Promise.resolve();
  return Promise.race([img.decode(), new Promise((late) => win.setTimeout(late, DECODE_WAIT_MS))]);
}

/**
 * The one ready sheet for `src`, loaded once per page: an ImageBitmap where the browser makes one, else the
 * <img> (drawImage takes either). A canvas's first draw of an <img> prepares the whole sheet inside that frame
 * (22 ms for the Havora sheet, run 40321779709); the bitmap is prepared here, off the frame, after decode()
 * (bounded: decodedOrLate).
 */
export function heldImage(doc, src) {
  const url = new URL(src, doc.baseURI).href;
  let ready = HELD.get(url);
  if (ready) { HELD.delete(url); HELD.set(url, ready); return ready; }
  const still = LET_GO.has(url) && LET_GO.get(url).deref();
  if (still) { ready = Promise.resolve(still); HELD.set(url, ready); landed(url, still); return ready; }
  const win = doc.defaultView;
  const bitmap = !!win && typeof win.createImageBitmap === 'function';
  ready = new Promise((ok, no) => {
    const fail = (why) => { HELD.delete(url); no(new Error('image ' + src + ' ' + why)); };
    function attempt(n) {
      const img = doc.createElement('img');
      let live = true;   // this try is the one being waited on
      const stall = win ? win.setTimeout(() => {
        if (!live) return;
        live = false;
        img.onload = img.onerror = null;
        img.src = '';   // the stuck request is let go, so the next try is a request of its own
        if (n < LOAD_TRIES) attempt(n + 1); else fail('stalled ' + LOAD_TRIES + ' times');
      }, LOAD_WAIT_MS) : 0;
      img.decoding = 'async';
      img.onload = () => {
        if (!live) return;
        live = false;
        if (win) win.clearTimeout(stall);
        if (!bitmap) { ok(img); return; }
        decodedOrLate(win, img).then(() => win.createImageBitmap(img)).then(ok, () => ok(img));
      };
      img.onerror = () => {
        if (!live) return;
        live = false;
        if (win) win.clearTimeout(stall);
        if (win && n < LOAD_TRIES) win.setTimeout(() => attempt(n + 1), ERROR_WAIT_MS * n); else fail('did not load ' + n + ' times');
      };
      img.src = url;
    }
    attempt(1);
  });
  HELD.set(url, ready);
  ready.then((img) => { if (HELD.get(url) === ready) landed(url, img); }, () => {});
  return ready;
}

/* Over HELD_MB the sheets asked for longest ago go, never the one that just landed; one still on its way weighs nothing yet and stays. */
function landed(at, img) {
  SIZES.set(at, img.width * img.height * 4 / 1048576);
  LET_GO.set(at, new WeakRef(img));
  let mb = 0;
  for (const n of SIZES.values()) mb += n;
  for (const url of Array.from(HELD.keys())) {
    if (mb <= HELD_MB) return;
    if (url === at || !SIZES.has(url)) continue;
    mb -= SIZES.get(url);
    SIZES.delete(url); HELD.delete(url);
  }
}

const JSONS = new Map();
/**
 * The JSON file at `url` (an atlas manifest), fetched once per page. One that fails is forgotten, so the next ask fetches it again: a JSON
 * module the browser failed to load stays failed for the page (src/utils/late-import.js).
 * @param {string} url
 * @returns {Promise<any>}  rejects with the server's `status` on the error when it answered, without one when the line was lost
 */
export function heldJson(url) {
  if (!JSONS.has(url)) {
    const asked = siteJson(url);
    JSONS.set(url, asked);
    asked.catch(() => JSONS.delete(url));
  }
  return JSONS.get(url);
}
