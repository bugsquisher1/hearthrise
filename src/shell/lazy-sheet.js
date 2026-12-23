// ════════════════════════════════════════════════════════════════════════
// src/shell/lazy-sheet.js — A WINDOW'S STYLESHEET, LINKED ON ITS FIRST OPEN (the boot path, tools/build-site.mjs SITE-10).
//
// lazySheet(url, name) is a door's `also` (./body-loader.js): once per page it links the sheet and resolves when it has applied, so no
// window is built unstyled; a failed sheet rejects and is taken away, so the next opening asks again. No document (a test in Node):
// nothing to load. `url` at the door's own stamp; `name` marks the <link> (data-lazy-sheet) and names a failure.
//
// THE SHEETS THAT LEFT THE PAGE'S HEAD (towerSheet, marketSheet, summarySheet, characterSheet): play.html once linked these four between
// windows.css and app.css. Each now comes with the windows it dresses and still stands at that place, whatever opens first, so two rules
// of the same weight are settled as they always were. A new window's sheet needs no place: it is linked last.
// ════════════════════════════════════════════════════════════════════════

const stamp = new URL(import.meta.url).search;
/* their order in the page, before app.css */
const PLACED = Object.freeze(['tower', 'market', 'summary', 'character']);

/* The <link> a placed sheet stands before: the next placed one already in the page, else app.css; null for any other sheet (last). */
function placeOf(doc, name) {
  const at = PLACED.indexOf(name);
  if (at < 0) return null;
  for (const later of PLACED.slice(at + 1)) { const l = doc.querySelector('link[data-lazy-sheet="' + later + '"]'); if (l) return l; }
  return doc.querySelector('link[rel="stylesheet"][href*="/app.css"]');
}

/** The loader for one stylesheet: a function returning a promise that settles when the sheet has applied or failed. */
export function lazySheet(url, name) {
  return function sheet() {
    const doc = globalThis.document;
    if (!doc || !doc.head) return Promise.resolve();
    /* the selector names a <link>: a stylesheet link, not the page's generic element */
    let link = /** @type {HTMLLinkElement | null} */ (/** @type {unknown} */ (doc.querySelector('link[data-lazy-sheet="' + name + '"]')));
    if (link && link.sheet) return Promise.resolve();
    if (!link) {
      link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.setAttribute('data-lazy-sheet', name);
      doc.head.insertBefore(link, placeOf(doc, name));
    }
    const l = link;
    return new Promise((ok, no) => {
      l.addEventListener('load', () => ok(), { once: true });
      l.addEventListener('error', () => { l.remove(); no(new Error(name)); }, { once: true });
    });
  };
}

export const towerSheet = lazySheet(new URL('../styles/tower.css', import.meta.url).href + stamp, 'tower');
export const marketSheet = lazySheet(new URL('../styles/market.css', import.meta.url).href + stamp, 'market');
export const summarySheet = lazySheet(new URL('../styles/summary.css', import.meta.url).href + stamp, 'summary');
export const characterSheet = lazySheet(new URL('../styles/character.css', import.meta.url).href + stamp, 'character');
/** Several sheets as one door's `also`. */
export const sheets = (...each) => () => Promise.all(each.map((s) => s()));
