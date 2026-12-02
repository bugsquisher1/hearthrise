// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/wiki.js — THE BOOK'S DOOR (the Chronicle and the wiki; lane/set-reds-1202, the town's boot path, SITE-10).
//
// The window's row (src/data/shell-windows.js `wiki`) and this small door ship to everyone; the Book itself (./wiki-body.js, with
// src/shell/wiki-model.js, src/shell/chronicle-model.js and src/data/chronicle.js) loads the first time the window opens, so a
// player who never opens it never fetches it and the town's boot path does not carry it. The talents door's pattern (./talents.js).
// Until it has come the door says it is loading: nothing is drawn that would have to be taken back.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one, and every page would fetch the
   Book. At this module's own stamp (the site build writes one on every import), so the body's imports are the page's own instances. */
const BODY_URL = new URL('./wiki-body.js', import.meta.url).href + new URL(import.meta.url).search;
const SHEET_URL = new URL('../../styles/book.css', import.meta.url).href + new URL(import.meta.url).search;
let body = null;
let loading = null;

/* The Book's stylesheet, once per page: resolves when it has applied (no page is built unstyled), rejects when it failed (and is taken
   away, so the next opening asks again). No document (a test in Node): nothing to load. */
function sheet() {
  const doc = globalThis.document;
  if (!doc || !doc.head) return Promise.resolve();
  /* the selector names a <link>: a stylesheet link, not the page's generic element */
  let link = /** @type {HTMLLinkElement | null} */ (/** @type {unknown} */ (doc.querySelector('link[data-wk-sheet]')));
  if (link && link.sheet) return Promise.resolve();
  if (!link) {
    link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = SHEET_URL;
    link.setAttribute('data-wk-sheet', '');
    doc.head.appendChild(link);
  }
  const l = link;
  return new Promise((ok, no) => {
    l.addEventListener('load', () => ok(), { once: true });
    l.addEventListener('error', () => { l.remove(); no(new Error('book.css')); }, { once: true });
  });
}

function load(then) {
  if (!loading) loading = Promise.all([import(BODY_URL), sheet()]).then(([m]) => { body = m; then(); }, () => { loading = null; });
  return loading;
}

const hostOf = (el) => el.querySelector('[data-wk-door]');

/** The door: one host the Book is built into once it has loaded, saying so until then. */
export function renderWiki() {
  return '<div data-wk-door><p class="hh-empty is-on">' + esc(t('wiki.loading')) + '</p></div>';
}

renderWiki.patch = function patchWiki(el, ctx) {
  const host = hostOf(el);
  if (!host) return;
  if (!body) { load(() => { if (el.isConnected) renderWiki.patch(el, ctx); }); return; }
  /* built once per opening, as the Book always was */
  if (!host.hasAttribute('data-wk-built')) { host.innerHTML = body.renderWiki(ctx); host.setAttribute('data-wk-built', ''); }
  body.renderWiki.patch(el, ctx);
};

renderWiki.events = Object.freeze(['input']);

renderWiki.act = function actWiki(ctx, el, action, ev, target) {
  const host = hostOf(el);
  return body && host && host.hasAttribute('data-wk-built') ? body.renderWiki.act(ctx, el, action, ev, target) : false;
};
