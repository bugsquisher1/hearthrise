// ════════════════════════════════════════════════════════════════════════
// src/utils/site-file.js — ONE OF THE SITE'S OWN FILES (a sound under assets/audio/sfx/, src/render/sound.js; an atlas manifest under
//   assets/world/, src/render/images.js).
//
//   siteBytes(win, path)   the file at `path`, read against the page's own address, as an ArrayBuffer; null when it is not
//                          there or not the site's own. It never asks another origin: the game's one server link is
//                          src/session/server.js (tests/client-intent-surface.mjs IS-3), and this is a static file of the site,
//                          the way src/utils/late-import.js fetches a module. Never throws.
//   siteJson(url, win)     the JSON file at `url`, under the same rule; a rejection carries the server's `status` when it answered
// ════════════════════════════════════════════════════════════════════════

/** @returns {Promise<ArrayBuffer|null>} */
export async function siteBytes(win, path) {
  try {
    const page = new URL(win.location.href);
    const url = new URL(path, page);
    if (url.origin !== page.origin) return null;
    const res = await win.fetch(url.href);
    return res.ok ? await res.arrayBuffer() : null;
  } catch (e) { return null; }
}

/** @param {string} url @returns {Promise<any>} */
export async function siteJson(url, win = globalThis) {
  const page = win.location && new URL(win.location.href);
  const at = page ? new URL(url, page) : new URL(url);
  if (page && at.origin !== page.origin) throw new Error("not one of the site's own files: " + at.href);
  const res = await win.fetch(at.href);
  if (!res.ok) throw Object.assign(new Error(res.status + ' ' + at.href), { status: res.status });
  return res.json();
}
