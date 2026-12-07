// ════════════════════════════════════════════════════════════════════════
// src/shell/lazy-sheet.js — A WINDOW'S STYLESHEET, LINKED ON ITS FIRST OPEN (the boot path, tools/build-site.mjs SITE-10).
//
// lazySheet(url, name) is a door's `also` (./body-loader.js): once per page it links the sheet and resolves when it has applied, so no
// window is built unstyled; a failed sheet rejects and is taken away, so the next opening asks again. No document (a test in Node):
// nothing to load. `url` at the door's own stamp; `name` marks the <link> (data-lazy-sheet) and names a failure.
// ════════════════════════════════════════════════════════════════════════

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
      doc.head.appendChild(link);
    }
    const l = link;
    return new Promise((ok, no) => {
      l.addEventListener('load', () => ok(), { once: true });
      l.addEventListener('error', () => { l.remove(); no(new Error(name)); }, { once: true });
    });
  };
}
