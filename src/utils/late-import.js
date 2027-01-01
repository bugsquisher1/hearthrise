// ════════════════════════════════════════════════════════════════════════
// src/utils/late-import.js — import() A MODULE THE PAGE DOES NOT HAVE YET, SO THAT A LOST FILE CAN BE ASKED FOR AGAIN (lane/qa10-state).
//
// A browser keeps a failed module fetch for its URL (Chrome 151, measured 2026-12-02): the same import() fails again with no request,
// and so does every import() whose graph names that file. A new URL for the TOP file does nothing for a lost CHILD, and a new URL for
// the whole graph would run a second copy of every module the page already holds (a session's state with it). So the module map is
// never asked for a file that has not come: every file of the graph the page does not have yet is fetched first, and only then is it
// import()ed, under its own URL, out of the HTTP cache. A fetch() that fails leaves nothing behind; the next ask fetches again.
//   what the page has   its modulepreload links (play.html's block and boot.js's game list: the whole town) and every graph brought here
//   the graph           read from the files themselves (SPEC); a match inside a comment costs one fetch, and a 404 is the import's to judge
//   how often           a URL that failed is asked again after RETRY_MS, however often it is painted
// The import itself can still fail (a server that caches nothing, the line lost between the two): the top file's next ask has its own URL.
// ════════════════════════════════════════════════════════════════════════
export const RETRY_MS = 5000;
/** A static import of a file beside this one, as it is written in the source and in the minified site (group 2: the specifier). */
export const SPEC = /\b(?:from|import)\s*(["'])(\.{1,2}\/[^"'\n]+)\1/g;
const have = new Set();
/* A LOST FILE AFTER A RELEASE: the site build names its chunks by content hash and every deploy replaces them, so a tab left open
   across one asks for a file that is gone. Every failed import here raises LATE_IMPORT_FAILED on the page; boot.js answers it with
   src/app/new-version.js check(true), so if the site serves a newer build the Reload banner says so and the press is never silently
   lost. An event, not an import: boot.js stays off this file (the sign-in stage's weight, SITE-10). */
export const LATE_IMPORT_FAILED = 'hr-late-import-failed';
/** A URL that failed: how many imports (not fetches) it lost, and when it last did. @type {Map<string, {tries: number, at: number}>} */
const lost = new Map();

async function bring(url, seen) {
  if (have.has(url) || seen.has(url)) return;
  seen.add(url);
  const r = await fetch(url);
  if (r.status === 404) return;
  if (!r.ok) throw new Error(r.status + ' ' + url);
  const src = await r.text();
  await Promise.all(Array.from(src.matchAll(SPEC), (m) => bring(new URL(m[2], url).href, seen)));
}

/** The module at `url`, or a rejection: ask again. @param {string} url @returns {Promise<any>} */
export async function lateImport(url) {
  const was = lost.get(url) || { tries: 0, at: -Infinity };
  if (Date.now() - was.at < RETRY_MS) throw new Error('asked again too soon: ' + url);
  const seen = new Set(), doc = globalThis.document;
  let tries = was.tries;
  try {
    if (doc && /^https?:/.test(url) && !have.has(url)) {   // a test in Node imports from its own disk; a file that is here asks nothing of the page's 800 links (3 ms of a hero switch)
      for (const l of /** @type {NodeListOf<HTMLLinkElement>} */ (/** @type {unknown} */ (doc.querySelectorAll('link[rel="modulepreload"]')))) have.add(l.href);
      await bring(url, seen);
    }
    tries++;
    const m = await import(was.tries ? url + (url.includes('?') ? '&' : '?') + 'try=' + was.tries : url);
    for (const u of seen) have.add(u);
    return m;
  } catch (e) {
    lost.set(url, { tries, at: Date.now() });
    try { if (typeof globalThis.dispatchEvent === 'function') globalThis.dispatchEvent(new CustomEvent(LATE_IMPORT_FAILED, { detail: { url } })); } catch (x) { /* the check reports itself */ }
    throw e;
  }
}
