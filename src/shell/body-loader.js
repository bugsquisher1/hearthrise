// ════════════════════════════════════════════════════════════════════════
// src/shell/body-loader.js — A WINDOW'S CODE, FETCHED ON ITS FIRST OPEN (lane/set-reds-1202c).
//
// The doors (./window-door.js, and ./windows/farm.js, wiki.js, talents.js) ship a few lines and fetch their window by URL the first time it opens, so the town's
// boot path never carries it (tools/build-site.mjs SITE-10). One loader a door, once per page:
//   body     the module, or null until it has come
//   words    what the door says meanwhile: its own loading line, or that it did not load and is being asked again
//   load(then)  asks when an ask is owed; `then` runs when it came or failed (the door paints again)
// A FAILED FETCH IS ASKED AGAIN, by the window's paints, one ask every RETRY_MS, whichever file of the body was lost (the rule and the
// why: src/utils/late-import.js).
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { lateImport, RETRY_MS } from '../utils/late-import.js';

/** `url` at its door's own stamp; `loading` the door's loading line's text row; `also` what else the window needs before it is built (its stylesheet). */
export function bodyLoader(url, loading, also = () => null) {
  let asking = false, failed = false, failedAt = 0;
  const door = {
    body: null,
    words: () => t(failed ? 'controls.load_failed' : loading),
    load(then) {
      if (asking || (failed && Date.now() - failedAt < RETRY_MS)) return;
      asking = true;
      Promise.all([lateImport(url), also()])
        .then(([m]) => { door.body = m; then(); }, () => { asking = false; failed = true; failedAt = Date.now(); then(); });
    },
  };
  return door;
}
