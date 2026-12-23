// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/wiki.js — THE BOOK'S DOOR (the Chronicle and the wiki; lane/set-reds-1202, the town's boot path, SITE-10).
//
// The window's row (src/data/shell-windows.js `wiki`) and this small door ship to everyone; the Book itself (./wiki-body.js, with
// src/shell/wiki-model.js, src/shell/chronicle-model.js and src/data/chronicle.js) loads the first time the window opens, so a
// player who never opens it never fetches it and the town's boot path does not carry it. The talents door's pattern (./talents.js).
// Until it has come the door says it is loading: nothing is drawn that would have to be taken back.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../../utils/dom.js';
import { text } from '../../render/paint.js';
import { uiIron } from '../../render/ui-skin.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one, and every page would fetch the
   Book. At this module's own stamp (the site build writes one on every import), so the body's imports are the page's own instances. */
const SHEET_URL = new URL('../../styles/book.css', import.meta.url).href + new URL(import.meta.url).search;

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

const stamp = new URL(import.meta.url).search;
const door = bodyLoader(new URL('./wiki-body.js', import.meta.url).href + stamp, 'wiki.loading', sheet);
/* the new interface's Book and Bestiary (?ui=iron): its own body and sheet, fetched only under the switch */
const IRON = bodyLoader(new URL('./book-iron/book.js', import.meta.url).href + stamp, 'wiki.loading',
  lazySheet(new URL('../../styles/iron-book.css', import.meta.url).href + stamp, 'iron-book'));

const hostOf = (el) => el.querySelector('[data-wk-door]');

/** The door: one host the Book is built into once it has loaded, saying so until then. */
export function renderWiki(ctx) {
  return '<div data-wk-door' + (ctx && uiIron(ctx.doc) ? ' class="bk-door"' : '') + '><p class="hh-empty is-on">' + esc(door.words()) + '</p></div>';
}

renderWiki.patch = function patchWiki(el, ctx) {
  const host = hostOf(el), iron = uiIron(ctx.doc), mine = iron ? IRON : door;
  if (!host) return;
  if (!mine.body) {
    text(host.querySelector('p'), mine.words());
    mine.load(() => { if (el.isConnected) renderWiki.patch(el, ctx); });
    return;
  }
  if (iron) { host.setAttribute('data-wk-built', ''); mine.body.patchBook(host, ctx); return; }
  /* built once per opening, as the Book always was */
  if (!host.hasAttribute('data-wk-built')) { host.innerHTML = door.body.renderWiki(ctx); host.setAttribute('data-wk-built', ''); }
  door.body.renderWiki.patch(el, ctx);
};

/* the new interface's, fetched behind the town (../renderers.js warmWindows) */
renderWiki.warm = () => IRON.load();
renderWiki.owed = IRON.owed;

renderWiki.events = Object.freeze(['input', 'keydown']);

renderWiki.act = function actWiki(ctx, el, action, ev, target) {
  const host = hostOf(el), iron = uiIron(ctx.doc), mine = iron ? IRON : door;
  if (!mine.body || !host || !host.hasAttribute('data-wk-built')) return false;
  if (iron) return mine.body.actBook(ctx, host, action, ev, target);
  return ev.type === 'keydown' ? false : door.body.renderWiki.act(ctx, el, action, ev, target);
};
