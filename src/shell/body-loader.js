// ════════════════════════════════════════════════════════════════════════
// src/shell/body-loader.js — A WINDOW'S CODE, FETCHED ON ITS FIRST OPEN (lane/set-reds-1202c).
//
// The doors (./windows/farm.js, wiki.js, talents.js) ship a few lines and fetch their window by URL the first time it opens, so the town's
// boot path never carries it (tools/build-site.mjs SITE-10). One loader a door, once per page:
//   body     the module, or null until it has come
//   words    what the door says meanwhile: its own loading line, or that it did not load and is being asked again
//   load(then)  asks when an ask is owed; `then` runs when it came or failed (the door paints again)
// A FAILED FETCH IS ASKED AGAIN, by the window's paints, one ask every RETRY_MS. A browser keeps a failed module for its URL (measured
// 2026-12-02, Chrome 151: the same import() fails again with no request), so each later ask has a URL of its own.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';

const RETRY_MS = 5000;

/** `url` at its door's own stamp; `loading` the door's loading line's text row; `also` what else the window needs before it is built (its stylesheet). */
export function bodyLoader(url, loading, also = () => null) {
  let asking = false, failed = 0, failedAt = 0;
  const door = {
    body: null,
    words: () => t(failed ? 'controls.load_failed' : loading),
    load(then) {
      if (asking || (failed && Date.now() - failedAt < RETRY_MS)) return;
      asking = true;
      Promise.all([import(failed ? url + (url.includes('?') ? '&' : '?') + 'try=' + failed : url), also()])
        .then(([m]) => { door.body = m; then(); }, () => { asking = false; failed++; failedAt = Date.now(); then(); });
    },
  };
  return door;
}
