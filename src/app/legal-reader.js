// ════════════════════════════════════════════════════════════════════════
// src/app/legal-reader.js — THE PRIVACY POLICY AND THE TERMS, READ ON THE SIGN-IN SCREENS.
//
// The two pages are plain files the repo already carries (legal/*.md, a plain path on the
// built site too: tools/build-site.mjs PLAIN_DIRS), fetched from our own origin when a
// player presses a link and drawn over the screen, so a half-typed sign-up is never lost.
//
//   openLegal(box, which, opener)   the reader over `box`; which: 'privacy' | 'terms' | 'credits'
// What draws a page comes when it is opened, so the sign-in screen does not carry it (SITE-10): the Markdown (src/render/legal-html.js) and
// the Credits (src/render/credits.js, no Markdown file), through src/utils/late-import.js, so a file lost once is asked again the next time.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { AUTH_COPY } from '../net/auth.js';
import { readLegal } from '../session/server.js';
import { say } from '../data/lang.js';

export const LEGAL_DOCS = Object.freeze({
  privacy: Object.freeze({ title: say('Privacy Policy'), file: say('legal/PRIVACY_POLICY.md') }),
  terms: Object.freeze({ title: say('Terms of Service'), file: say('legal/TERMS_OF_SERVICE.md') }),
  credits: Object.freeze({ title: AUTH_COPY.credits, file: null }),
});

const FAILED_HTML = '<p>' + say('The page didn\'t load.') + '</p>';
const late = (url) => import('../utils/late-import.js').then((l) => l.lateImport(url + new URL(import.meta.url).search));
/** The page's body: HTML, or null when it or the module that draws it did not come. */
function readBody(file, at) {
  if (!file) return late(new URL('../render/credits.js', import.meta.url).href).then((m) => m.creditsHtml(), () => null);
  return Promise.all([readLegal(file, at), late(new URL('../render/legal-html.js', import.meta.url).href)])
    .then(([text, m]) => (text === null ? null : m.legalHtml(text, { dropTitle: true })), () => null);
}

/**
 * The reader, over `box` (the screen's own element, so a screen change takes it away with it): the page's title and a Close,
 * the text below it, which scrolls. Close, Escape or a press outside the card closes it and gives the focus back to `opener`.
 * @returns {HTMLElement|null} the reader's element
 */
export function openLegal(box, which, opener) {
  const d = Object.prototype.hasOwnProperty.call(LEGAL_DOCS, which) ? LEGAL_DOCS[which] : null;
  const doc = box.ownerDocument;
  if (!d || box.querySelector('.auth-doc')) return null;
  const host = doc.createElement('div');
  host.className = 'auth-doc';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-labelledby', 'auth-doc-title');
  host.innerHTML = '<div class="auth-card auth-doc-card">'
    + '<div class="auth-title auth-doc-head"><h1 class="auth-doc-name" id="auth-doc-title">' + esc(d.title) + '</h1>'
    + '<button type="button" class="auth-link auth-doc-close" data-auth-doc-close>' + say('Close') + '</button></div>'
    + '<div class="auth-doc-body" tabindex="0" data-auth-doc-body><p>' + say('Loading…') + '</p></div></div>';
  box.appendChild(host);
  const body = host.querySelector('[data-auth-doc-body]');
  const close = host.querySelector('[data-auth-doc-close]');
  const shut = () => {
    host.remove();
    if (opener && typeof opener.focus === 'function' && opener.isConnected) opener.focus();
  };
  host.addEventListener('click', (e) => { if (e.target === host || e.target.closest('[data-auth-doc-close]')) shut(); });
  host.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); shut(); return; }
    if (e.key === 'Tab') { e.preventDefault(); (doc.activeElement === close ? body : close).focus(); }   // the reader holds the focus: two stops
  });
  close.focus();
  readBody(d.file, doc.defaultView.location.href).then((html) => { if (host.isConnected) body.innerHTML = html === null ? FAILED_HTML : html; });
  return host;
}
