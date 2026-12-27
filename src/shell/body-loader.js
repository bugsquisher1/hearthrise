// ════════════════════════════════════════════════════════════════════════
// src/shell/body-loader.js — A WINDOW'S CODE, FETCHED ON ITS FIRST OPEN (lane/set-reds-1202c).
//
// The doors (./window-door.js, and ./windows/farm.js, wiki.js, talents.js) ship a few lines and fetch their window by URL the first time it opens, so the town's
// boot path never carries it (tools/build-site.mjs SITE-10). One loader a door, once per page:
//   body     the module, or null until it has come
//   words    what the door says meanwhile: its own loading line, or that it did not load and is being asked again
//   load(then)  asks when an ask is owed; `then` runs when it came or failed (the door paints again)
//   owed()   is it still to come, and not lost? (renderers.js warmWindows fetches it behind the town)
// ONE WAIT A FIRST OPEN (town review 2026-12-23): a window's own module makes a second loader for its body under the new interface (a file or
// a folder named iron, or one its door names so), so its first open stood on a loading line twice. The window waits for the bodies its module
// made: they come together.
// A FAILED FETCH IS ASKED AGAIN, by the window's paints, one ask every RETRY_MS, whichever file of the body was lost (the rule and the
// why: src/utils/late-import.js).
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { lateImport, RETRY_MS } from '../utils/late-import.js';

const IRON_BODY = /[-/]iron\b[^?]*\.js/;
/** The new interface's loaders, in the order their windows made them. @type {{ load: (then?: () => void) => Promise<void> }[]} */
const bodies = [];

/** `url` at its door's own stamp; `loading` the door's loading line's text row; `also` what else the window needs before it is built (its stylesheet);
    `iron` is it a body of the new interface (its name says so, but for the Hunt Report's stage). */
export function bodyLoader(url, loading, also = () => null, iron = IRON_BODY.test(url)) {
  let asking = false, failed = false, failedAt = 0, told = null, coming = Promise.resolve();
  const tell = () => { const then = told; told = null; if (then) then(); };
  const door = {
    body: null,
    words: () => t(failed ? 'controls.load_failed' : loading),
    owed: () => !door.body && !failed,
    failed: () => !door.body && failed,
    /** `then`: the one told, the last who asked. Kept only while the file is on its way: it holds its asker's whole screen, and a loader outlives
        every hero's (perf-budget PB-LEAK). @param {() => void} [then] @returns {Promise<void>} settled when it came or failed */
    load(then) {
      if (door.body || (failed && Date.now() - failedAt < RETRY_MS)) return coming;
      if (then) told = then;
      if (asking) return coming;
      asking = true;
      const before = bodies.length;
      coming = Promise.all([lateImport(url), also()])
        .then(async ([m]) => { if (uiIron(globalThis.document)) await Promise.all(bodies.slice(before).map((b) => b.load())); door.body = m; tell(); }, () => { asking = false; failed = true; failedAt = Date.now(); tell(); });
      return coming;
    },
  };
  if (iron) bodies.push(door);
  return door;
}
