// src/app/new-version.js — "A NEW VERSION IS OUT": ONE RELOAD, OR ONE BANNER.
//
// An old client's asks are refused once the server has moved on, so every tab asks which build the site serves: src/build-info.js itself, fresh
// (readServed, src/session/server.js), at page start, every checkEveryMs, on focus, when shown again, and on check(true), which the server link calls
// when an answer looks like a stale client's (at most once a forcedGapMs). A failed check shows nothing.
// A PAGE NOBODY HAS TOUCHED RELOADS ITSELF (2026-12-22: a phone player came back twice to a build three days old). A phone's browser drops the tab and
// draws its stored page on the return without asking the site, and the old worker (sw.js) still holds the old files. Untouched: since the page opened, or
// since a return after awayMs with nothing half written, no hero being made and no window open. Once a version a tab, so a site still answering the old
// page gets the banner, never a loop. The hunt is the server's: a reload stops none.
// Otherwise one banner in flow above the game: the line, Reload, and Later (until the next check). A reload first clears the caches and workers.

import { BUILD } from '../build-info.js';
import { readServed } from '../session/server.js';
import { say } from '../data/lang.js';

export const NEW_VERSION_COPY = Object.freeze({
  line: say('A new version is ready. Reload to update.'),
  reload: say('Reload'),
  later: say('Later'),
});

export const NEW_VERSION_TIMING = Object.freeze({ checkEveryMs: 3 * 60 * 1000, forcedGapMs: 30 * 1000, awayMs: 10 * 60 * 1000 });
const RELOADED_FOR = 'hr-new-version';   // the tab store's note: the version this tab last reloaded itself for

const TOUCHES = ['pointerdown', 'keydown', 'input'];
const SERVED = /\bversion:\s*'(\d+\.\d+\.\d+)'/;

export function servedVersionOf(text) {
  const m = typeof text === 'string' ? SERVED.exec(text) : null;
  return m ? m[1] : null;
}

/** Something a reload would lose: words in a field, a hero being made, a window open. */
function busy(doc) {
  if (doc.querySelector('.auth-card.is-create, .hs-win:not([hidden])')) return true;
  return Array.from(doc.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea')).some((f) => f.value !== f.defaultValue);
}

async function purge(win) {
  try {
    if (win.caches) await Promise.all((await win.caches.keys()).map((k) => win.caches.delete(k)));
  } catch (e) { /* none */ }
  try {
    const sw = win.navigator && win.navigator.serviceWorker;
    if (sw) await Promise.all((await sw.getRegistrations()).map((r) => r.unregister()));
  } catch (e) { /* none */ }
}

/**
 * Watch for a newer release. `running`: this page's version; `url`: the served build-info.js; `fetch`, `now`, `timers: false`: a test's stand-ins.
 * @param {Window} win
 * @param {{ running?: string, url?: string, fetch?: typeof fetch, now?: () => number, timers?: boolean }} [o]
 * @returns {{ check(forced?: boolean): Promise<boolean>, shown(): boolean, reload(): Promise<void>, destroy(): void }}
 */
export function mountNewVersion(win, o = {}) {
  const doc = win.document;
  const running = o.running || new URL(import.meta.url).searchParams.get('v') || BUILD.version;
  const url = o.url || new URL('../build-info.js', import.meta.url).href;
  const now = o.now || (() => Date.now());
  let el = null;
  let lastForced = -Infinity;
  let inFlight = null;
  let dead = false;
  let touched = false;
  let hiddenAt = null;

  /* the one reload this tab may make by itself for `served`; false: the banner says it instead (a link's hash is read once, so it is never reloaded away) */
  function mayReload(served) {
    try {
      if (touched || win.location.hash) return false;
      const tab = win.HearthriseStorage.session;
      return tab.get(RELOADED_FOR) !== served && tab.set(RELOADED_FOR, served, { durable: true });
    } catch (e) { return false; }
  }

  function button(what, text, press) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'new-version-' + what;
    b.setAttribute('data-nv', what);
    b.textContent = text;
    b.addEventListener('click', press);
    return b;
  }

  function show() {
    if (!el) {
      el = doc.createElement('div');
      el.className = 'new-version';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      const line = doc.createElement('p');
      line.className = 'new-version-line';
      line.textContent = NEW_VERSION_COPY.line;
      el.appendChild(line);
      el.appendChild(button('reload', NEW_VERSION_COPY.reload, () => api.reload()));
      el.appendChild(button('later', NEW_VERSION_COPY.later, hide));
    }
    if (!el.parentNode) doc.body.insertBefore(el, doc.body.firstChild);
    doc.body.classList.add('has-new-version');
  }

  function hide() {
    if (el && el.parentNode) el.parentNode.removeChild(el);
    doc.body.classList.remove('has-new-version');
  }

  async function ask() {
    const served = servedVersionOf(await readServed(url + '?n=' + now(), o.fetch));
    if (dead || !served || served === running) return false;
    if (mayReload(served)) await api.reload();
    else show();
    return true;
  }

  const api = {
    check(forced) {
      if (dead) return Promise.resolve(false);
      if (forced) {
        if (now() - lastForced < NEW_VERSION_TIMING.forcedGapMs) return inFlight || Promise.resolve(api.shown());
        lastForced = now();
      }
      if (!inFlight) inFlight = ask().finally(() => { inFlight = null; });
      return inFlight;
    },
    shown: () => !!(el && el.parentNode),
    async reload() {
      await purge(win);
      win.location.reload();
    },
    destroy() {
      dead = true;
      if (timer !== null) win.clearInterval(timer);
      win.removeEventListener('focus', onWake);
      doc.removeEventListener('visibilitychange', onSight);
      for (const ev of TOUCHES) win.removeEventListener(ev, onTouch, true);
      hide();
    },
  };

  function onTouch() { touched = true; }
  function onSight() {
    if (doc.visibilityState === 'hidden') { hiddenAt = now(); return; }
    if (hiddenAt !== null && now() - hiddenAt >= NEW_VERSION_TIMING.awayMs && !busy(doc)) touched = false;
    hiddenAt = null;
    api.check();
  }
  function onWake() { if (doc.visibilityState !== 'hidden') api.check(); }
  const timer = o.timers === false ? null : win.setInterval(() => { if (doc.visibilityState !== 'hidden') api.check(); }, NEW_VERSION_TIMING.checkEveryMs);
  win.addEventListener('focus', onWake);
  doc.addEventListener('visibilitychange', onSight);
  for (const ev of TOUCHES) win.addEventListener(ev, onTouch, true);
  if (o.timers !== false) api.check();
  return api;
}
