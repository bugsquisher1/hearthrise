// ════════════════════════════════════════════════════════════════════════
// src/net/connection.js — IS THE SERVER REACHABLE? THE PAGE'S ONE ANSWER, IN WORDS.
//
// Phone playtest 2026-10-31: in a tunnel the game sat on "Loading the world…" for
// 35 s with no word, and a refused press was the only sign the signal had gone.
// Four states, display only (nothing gates on them; the server decides every ask):
//   held   a press's answer was lost and the server is being asked what it did (src/session/press-keys.js)
//   lost   the browser says it is offline, or an ask just failed on the network
//   slow   an ask has been out for SLOW_MS with no answer
//   ok     anything else
// What feeds it: the browser's online / offline events and the server link's
// `watch` hook (src/session/server.js). A failed ask counts for LOST_FOR_MS: a
// hunt's polls keep renewing it, and a quiet town does not say "lost" for ever on
// the strength of one old failure. mountConnectionLine draws the one line on screen.
// "YOUR HEROES KEEP HUNTING" ONLY WHEN IT IS TRUE (audit 2026-12-17 launch #15): offline, the browser is the cause and the
// server plays on. Online and still lost, the server itself may be down (a deploy, an outage), so the page's `words` hook
// (./site-status.js lostWords, with the team's status.json) says that instead, and the waiting world's line follows it.
// ════════════════════════════════════════════════════════════════════════

import { say } from '../data/lang.js';
const SLOW_MS = 8000;
const LOST_FOR_MS = 20000;
const RECHECK_EVERY_MS = 1000;

export const CONNECTION_WORDS = Object.freeze({
  held: say('No answer from the server. Checking your last press…'),
  lost: say('No connection. Your heroes keep hunting. Reconnecting…'),
  slow: say('Slow connection. Still trying…'),
  loadingLost: say('No connection. Your heroes keep hunting on the server, and the world loads by itself when you are back online.'),
  loadingSlow: say('Still loading the world. The connection is slow, but your heroes keep hunting.'),
});

let lostSaid = null;   // what the connection line says while lost, when it is not CONNECTION_WORDS.lost (mountConnectionLine)

/** The waiting world's line, from the state and how long it has waited (ms); `first` until there is more to say. */
export function loadingWords(state, waitedMs, first) {
  if (state === 'lost') return lostSaid || CONNECTION_WORDS.loadingLost;
  return state === 'slow' || waitedMs >= SLOW_MS ? CONNECTION_WORDS.loadingSlow : first;
}

/**
 * The state machine, over its clock and the browser's flag. Pure of the DOM.
 * @param {{now?: () => number, online?: () => boolean}} [o]
 */
function createConnection(o) {
  const opt = o || {};
  const now = opt.now || (() => Date.now());
  const online = opt.online || (() => true);
  const out = new Map();
  const subs = new Set();
  let seq = 0;
  let lostUntil = 0;
  let was = 'ok';
  let held = 0;
  function state() {
    const t = now();
    if (!online() || t < lostUntil) return 'lost';
    for (const at of out.values()) if (t - at >= SLOW_MS) return 'slow';
    return 'ok';
  }
  const shown = () => (held > 0 ? 'held' : state());
  function check() {
    const s = shown();
    if (s === was) return;
    was = s;
    for (const fn of subs) fn(s);
  }
  return {
    state,
    shown,
    check,
    /** A press's answer was lost (true), or is known (false). */
    hold(on) { held += on ? 1 : -1; check(); },
    /** The browser has its network back: an old failure says nothing any more. */
    online() { lostUntil = 0; check(); },
    /** An ask left; its handle goes back with its end. */
    asked() { const id = ++seq; out.set(id, now()); return id; },
    answered(id) { out.delete(id); lostUntil = 0; check(); },
    failed(id) { out.delete(id); lostUntil = now() + LOST_FOR_MS; check(); },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

/** The page's one connection (one page, one server). */
export const connection = createConnection({ online: () => typeof navigator === 'undefined' || navigator.onLine !== false });

/**
 * The one line on screen while the connection is lost or slow: a solid plate that takes no press, so nothing under it
 * stops working. Display only.
 * @param {Document} doc
 * @param {object} [conn]
 * @param {{words?: (state: string) => string|null, ask?: (state: string) => Promise<unknown>|null}} [o]   words: the page's own line for a
 *   state (null: CONNECTION_WORDS); ask: something to learn first (the site's status), after which the line is painted again
 * @returns {{destroy(): void}}
 */
export function mountConnectionLine(doc, conn, o = {}) {
  const c = conn || connection;
  const win = doc.defaultView;
  const line = doc.createElement('p');
  line.className = 'conn-line';
  line.setAttribute('role', 'status');
  line.setAttribute('aria-live', 'polite');
  doc.body.appendChild(line);
  let gone = false;
  const draw = (s) => {
    const own = o.words ? o.words(s) : null;
    lostSaid = s === 'lost' ? own : null;
    line.textContent = own || CONNECTION_WORDS[s] || '';
    line.hidden = s === 'ok';
  };
  const paint = (s) => {
    draw(s);
    const learn = o.ask && s !== 'ok' ? o.ask(s) : null;
    if (learn) learn.then(() => { if (!gone) draw(c.shown()); }, () => {});
  };
  const off = c.subscribe(paint);
  const check = () => c.check();
  const back = () => c.online();
  win.addEventListener('online', back);
  win.addEventListener('offline', check);
  const tick = win.setInterval(check, RECHECK_EVERY_MS);
  paint(c.shown());
  return {
    destroy() {
      gone = true;
      lostSaid = null;
      off();
      win.removeEventListener('online', back);
      win.removeEventListener('offline', check);
      win.clearInterval(tick);
      line.remove();
    },
  };
}
