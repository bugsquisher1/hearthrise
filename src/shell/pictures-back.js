// ════════════════════════════════════════════════════════════════════════
// src/shell/pictures-back.js — A PICTURE ASKED FOR WHILE THE LINE WAS DOWN COMES BACK WITH IT.
//
// A browser asks for a picture once (connection sweep 2026-12-23, measured in Chromium 151). An <img> that failed shows its broken mark until its
// src is set again; a stylesheet's url() that failed is never asked for again, not even by a new element under the same rule, so a window first
// opened in a dropped connection stood without its frames, plates and buttons until the page was reloaded.
//   an <img>        its `error` hides the broken mark, and it is asked for again
//   a url() in CSS  has no event: the browser's own list of what it asked for says it failed. A copy of each sheet that names it is put beside the
//                   sheet, which goes once the copy is in: the same rules, asked again. An inline style is taken off and put back
//   when            the line is back (net/connection.js), and AGAIN_MS after a failure the connection never noticed, TRIES times a picture
// Files the page loads as modules or canvases have their own way back (utils/late-import.js, render/images.js).
// ════════════════════════════════════════════════════════════════════════

import { connection } from '../net/connection.js';

export const AGAIN_MS = 5000;
export const TRIES = 2;

/** Does this line of the browser's list say a stylesheet's picture never came? (0 with nothing read: no answer. A server's 404 is an answer.) Pure. */
export const lostUrl = (e) => (e.initiatorType === 'css' && e.responseStatus === 0 && !e.decodedBodySize && !e.transferSize ? e.name : null);

const fileOf = (url) => url.replace(/[?#].*$/, '').replace(/^.*\//, '');

/**
 * @param {Document} doc
 * @param {{state(): string, subscribe(fn: (s: string) => void): () => void}} [conn]   the page's connection
 * @returns {{destroy(): void}}
 */
export function mountPicturesBack(doc, conn = connection) {
  const win = doc.defaultView;
  /** @type {Set<HTMLImageElement>} */
  const imgs = new Set();
  const hid = new WeakSet();   // its broken mark is hidden until a picture comes
  /** @type {Set<string>} */
  const urls = new Set();
  /** @type {Map<string, number>} */
  const tries = new Map();
  let timer = 0, down = conn.state() !== 'ok';

  function swapSheets(files) {
    for (const link of /** @type {NodeListOf<HTMLLinkElement>} */ (/** @type {unknown} */ (doc.querySelectorAll('link[rel="stylesheet"]')))) {
      let rules;
      try { rules = link.sheet && link.sheet.cssRules; } catch (e) { rules = null; }   // another site's sheet
      if (!rules || !Array.from(rules).some((r) => files.some((f) => r.cssText.includes(f)))) continue;
      const next = /** @type {HTMLLinkElement} */ (link.cloneNode());
      next.addEventListener('load', () => link.remove(), { once: true });
      next.addEventListener('error', () => next.remove(), { once: true });
      link.after(next);
    }
    for (const f of files) for (const el of doc.querySelectorAll('[style*="' + win.CSS.escape(f) + '"]')) {
      const was = el.getAttribute('style');
      el.removeAttribute('style');
      el.setAttribute('style', was);
    }
  }
  function again() {
    win.clearTimeout(timer);
    timer = 0;
    for (const img of imgs) { const src = img.getAttribute('src'); if (src && img.isConnected) img.setAttribute('src', src); }
    imgs.clear();
    const files = Array.from(urls, fileOf);
    urls.clear();
    if (files.length) swapSheets(files);
  }
  /* the line looks up: a failure of its own is asked again a little later, TRIES times */
  function later(url) {
    const n = (tries.get(url) || 0) + 1;
    tries.set(url, n);
    if (!down && n <= TRIES && !timer) timer = win.setTimeout(() => { timer = 0; if (!down) again(); }, AGAIN_MS);
  }
  const failed = (e) => {
    const img = e.target;
    if (!img || img.tagName !== 'IMG' || !img.getAttribute('src')) return;
    img.style.visibility = 'hidden';
    hid.add(img);
    imgs.add(img);
    later(img.src);
  };
  const came = (e) => { if (hid.delete(e.target)) { e.target.style.visibility = ''; imgs.delete(e.target); } };
  doc.addEventListener('error', failed, true);
  doc.addEventListener('load', came, true);
  let list = null;
  if (typeof win.PerformanceObserver === 'function') {
    try {
      list = new win.PerformanceObserver((l) => { for (const e of l.getEntries()) { const u = lostUrl(e); if (u) { urls.add(u); later(u); } } });
      list.observe({ type: 'resource' });
    } catch (e) { list = null; }   // a browser without the list keeps the <img> half
  }
  const off = conn.subscribe((s) => {
    if (s !== 'ok') { down = true; return; }
    if (down) { down = false; again(); }
  });
  return {
    destroy() {
      off();
      win.clearTimeout(timer);
      doc.removeEventListener('error', failed, true);
      doc.removeEventListener('load', came, true);
      if (list) list.disconnect();
    },
  };
}
