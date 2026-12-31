// src/app/new-version.js — "A NEW VERSION IS OUT": ONE RELOAD, OR ONE BANNER.
//
// An old client is refused once the server has moved on, so every tab asks which build the site serves (src/build-info.js, never a cached copy) at page
// start, every checkEveryMs, on focus, when shown again, when back online, and on check(true): an answer that looks like a stale client's.
// A PAGE NOBODY IS USING RELOADS ITSELF, once a version a tab: just opened, shown again after awayMs hidden, or not pressed for awayMs with no hunt on
// screen. Never with words half typed, a hero being made or a window open (Chat always stands open: not counted). The hunt is the server's: none stops.
// One the server left behind (check(true)), or one whose server no longer answers (`lost`: the game moved to another address): after unfitMs, hunt or not (Tyler 2026-12-29).
// Otherwise one banner above the game: the line, Reload, and Later (until the next check). A reload first clears the caches and workers.

import { BUILD } from '../build-info.js';
import { readServed } from '../session/server.js';
import { say } from '../data/lang.js';

export const NEW_VERSION_COPY = Object.freeze({
  line: say('A new version is ready. Reload to update.'),
  reload: say('Reload'),
  later: say('Later'),
});

export const NEW_VERSION_TIMING = Object.freeze({ checkEveryMs: 3 * 60 * 1000, forcedGapMs: 30 * 1000, awayMs: 10 * 60 * 1000, unfitMs: 60 * 1000 });
const RELOADED_FOR = 'hr-new-version';   // the version this tab last reloaded itself for

const TOUCHES = ['pointerdown', 'keydown', 'input', 'wheel'];
const SERVED = /\bversion:\s*'(\d+\.\d+\.\d+)'/;

export function servedVersionOf(text) {
  const m = typeof text === 'string' ? SERVED.exec(text) : null;
  return m ? m[1] : null;
}

/** Something a reload would lose. `typed`: the fields the player wrote in; one the page filled is not. */
function busy(doc, typed) {
  if (doc.querySelector('.auth-card.is-create, .hs-win:not([hidden], .is-leaving, [data-hs-win="chat"])')) return true;
  return Array.from(doc.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="number"]), textarea')).some((f) => typed.has(f) && f.value !== f.defaultValue);
}
const huntShown = (doc) => !!doc.querySelector('#panel-world[data-scene="hunt"]');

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
 * Watch for a newer release. `running`: this page's version; `url`: the served build-info.js; `lost`: the server gives no answer now; `fetch`, `now`, `timers: false`: a test's stand-ins.
 * @param {Window} win
 * @param {{ running?: string, url?: string, lost?: () => boolean, fetch?: typeof fetch, now?: () => number, timers?: boolean }} [o]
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
  let unfit = false;           // check(true) was asked
  let fresh = true;            // just opened or just back, not pressed since
  let lastTouch = -Infinity;
  let hiddenAt = null;
  const typed = new WeakSet();

  /* may this tab reload itself for `served`? (a link's hash is read once: never reloaded away) */
  function mayReload(served) {
    try {
      const left = unfit || !!(o.lost && o.lost());
      if (win.location.hash) return false;
      if (!fresh && (now() - lastTouch < (left ? NEW_VERSION_TIMING.unfitMs : NEW_VERSION_TIMING.awayMs) || busy(doc, typed) || (!left && huntShown(doc)))) return false;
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
    if (dead || !served) return false;
    const old = served !== running;
    if (old && mayReload(served)) await api.reload();
    else if (old) show();
    fresh = false;   // with no answer (a computer just awake) the next check is still the return's
    return old;
  }

  const api = {
    check(forced) {
      if (dead) return Promise.resolve(false);
      if (forced) {
        unfit = true;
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
      win.removeEventListener('online', onWake);
      doc.removeEventListener('visibilitychange', onSight);
      for (const ev of TOUCHES) win.removeEventListener(ev, onTouch, true);
      hide();
    },
  };

  function onTouch(e) {
    fresh = false;
    lastTouch = now();
    if (e.type === 'input' && e.target) typed.add(e.target);
  }
  function onSight() {
    if (doc.visibilityState === 'hidden') { hiddenAt = now(); fresh = false; return; }
    if (hiddenAt !== null && now() - hiddenAt >= NEW_VERSION_TIMING.awayMs && !busy(doc, typed)) fresh = true;
    hiddenAt = null;
    api.check();
  }
  function onWake() { if (doc.visibilityState !== 'hidden') api.check(); }
  const timer = o.timers === false ? null : win.setInterval(() => { if (doc.visibilityState !== 'hidden') api.check(); }, NEW_VERSION_TIMING.checkEveryMs);
  win.addEventListener('focus', onWake);
  win.addEventListener('online', onWake);
  doc.addEventListener('visibilitychange', onSight);
  for (const ev of TOUCHES) win.addEventListener(ev, onTouch, true);
  if (o.timers !== false) api.check();
  return api;
}
