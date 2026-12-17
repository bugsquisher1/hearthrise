// ════════════════════════════════════════════════════════════════════════
// src/app/site-notice.js — THE TEAM'S NOTICE ON SCREEN: A PLANNED UPDATE, OR THE SERVER DOWN (audit 2026-12-17 launch #15).
//
// Reads status.json (src/net/site-status.js: its shape, its expiry, its words) from the site, never the game server, so it answers
// during a deploy or an outage. Fresh every time (readServed: no-store, ?n=<now>), at most once per ASK_GAP_MS unless forced.
//   createSiteStatus(win, o)   { get(force?) Promise<status|null>, last() }: the page's one reader
//   mountSiteNotice(win, site) one calm line above the app, IN FLOW (as src/app/new-version.js), while a notice is in force:
//                              checked every CHECK_EVERY_MS, on focus and when the tab is shown again
// The connection line (src/net/connection.js) and the Reconnecting screen (./boot.js) read the same reader.
// ════════════════════════════════════════════════════════════════════════
import { readServed } from '../session/server.js';
import { readStatus, STATUS_FILE } from '../net/site-status.js';

export const SITE_NOTICE_TIMING = Object.freeze({ checkEveryMs: 3 * 60 * 1000, askGapMs: 30 * 1000 });

/** @param {Window} win @param {{fetch?: typeof fetch, now?: () => number, url?: string}} [o] */
export function createSiteStatus(win, o = {}) {
  const now = o.now || (() => Date.now());
  const url = o.url || new URL(STATUS_FILE, win.document.baseURI).href;
  let last = null, askedAt = -Infinity, inFlight = null;
  return {
    get(force) {
      if (inFlight) return inFlight;
      if (!force && now() - askedAt < SITE_NOTICE_TIMING.askGapMs) return Promise.resolve(last && readStatus(last.raw, now()) ? last.status : null);
      askedAt = now();
      inFlight = readServed(url + '?n=' + now(), o.fetch).then((text) => {
        const status = readStatus(text, now());
        last = status ? { raw: text, status } : null;
        return status;
      }).finally(() => { inFlight = null; });
      return inFlight;
    },
    /** The notice last read, if it is still in force. */
    last: () => (last && readStatus(last.raw, now())) || null,
  };
}

/** @param {Window} win @param {ReturnType<typeof createSiteStatus>} site @param {{timers?: boolean}} [o] */
export function mountSiteNotice(win, site, o = {}) {
  const doc = win.document;
  let el = null, dead = false;
  function paint(status) {
    if (dead) return;
    if (!status) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      doc.body.classList.remove('has-site-notice');
      return;
    }
    if (!el) {
      el = doc.createElement('div');
      el.className = 'new-version site-notice';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.setAttribute('data-site-notice', '');
      el.appendChild(doc.createElement('p')).className = 'new-version-line';
    }
    el.setAttribute('data-phase', status.phase);
    el.firstChild.textContent = status.words;
    if (!el.parentNode) doc.body.insertBefore(el, doc.body.firstChild);
    doc.body.classList.add('has-site-notice');
  }
  const check = (force) => site.get(force).then(paint, () => {});
  const onWake = () => { if (doc.visibilityState !== 'hidden') check(false); };
  const timer = o.timers === false ? null : win.setInterval(() => check(true), SITE_NOTICE_TIMING.checkEveryMs);
  win.addEventListener('focus', onWake);
  doc.addEventListener('visibilitychange', onWake);
  check(true);
  return {
    check,
    shown: () => !!(el && el.parentNode),
    destroy() {
      dead = true;
      if (timer !== null) win.clearInterval(timer);
      win.removeEventListener('focus', onWake);
      doc.removeEventListener('visibilitychange', onWake);
      if (el && el.parentNode) el.parentNode.removeChild(el);
      doc.body.classList.remove('has-site-notice');
    },
  };
}
