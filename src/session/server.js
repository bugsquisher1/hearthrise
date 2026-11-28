// ════════════════════════════════════════════════════════════════════════
// src/session/server.js — THE ONE WAY THE CLIENT TALKS TO THE SERVER.
//
// createServerLink({ url, publishableKey, token, fetch }) answers:
//   rpc(name, args, o)    POST /rest/v1/rpc/<name>        (Postgres RPC); o.keepalive: the fetch outlives the page
//   accrue(body)          POST /functions/v1/hr-accrue    (the engine's intents)
//   report(body)          POST /functions/v1/bug-report-bridge  (a player's problem report;
//                         the bridge names the reporter from the token, stores and rate-limits)
//   intents               the account's asks in flight (src/session/intent-ledger.js):
//                         its callers track each intent; the link only carries it
// Every answer is { ok, status, body, closed } and never a throw: a network
// failure is { ok:false, status:0, error:'network' }, and an answer that never
// comes is { ok:false, status:0, error:'timeout' }.
//
// NO ASK WAITS FOR EVER (2026-11-28). A fetch has no deadline of its own, and an
// answer can be lost with the connection still up. A claim whose answer was lost
// read "Claiming…" with every press of its window off until the page was reloaded
// (12 minutes measured; closing the window changed nothing), and one lost hr_load
// held every later read of that hero behind it (read-gate.js: one in flight). So
// each step of an ask (the token, the answer's head, its body) has
// SESSION_CONFIG.answerLimitMs; past it the ask is over, its fetch is aborted and
// nothing of it is sent later. The server may have acted, as when the network
// drops: only a frame or a read says so.
//
// THE CLOSED GAME (2026-10-21-closed-mode.sql): while Hearthrise is closed, a
// signed-in account that is not on the allowlist is refused by every Data-API
// request with HTTP 403 and {"code":"hr_closed"}. That answer is marked
// `closed: true` so the app shows the closed notice. The server decides; this
// only reads its answer.
//
// The token is asked for on every call (auth.freshToken: refreshed first when it
// is about to expire); no token, no request. A 401 renews the token once
// (auth.renewToken) and retries that one call once; a session that cannot be
// renewed has no token, so it sends nothing more (live 2026-10-20: a dead token
// was sent 805 times from a background tab).
//
// A STALE CLIENT (Tyler, 2026-10-22): a tab still running last release's build
// can ask in a shape the server no longer has. PostgREST answers a call whose
// arguments match no function with PGRST202 (404); the engine answers a verb it
// does not run with `unknown_verb`; and `version_conflict` / `*_mismatch` is what
// an old client rubber-banding against a newer server sees on every ask. Such an
// answer calls `o.stale()` (src/app/new-version.js check(true)): the client asks
// which build the site serves, and only a different one raises the reload banner,
// so a routine version_conflict on a current client shows nothing. The link's
// own stale() does the same for what an answer held rather than how it was
// refused (src/session/live-link.js: a start point naming a monster this build
// does not know).
// ════════════════════════════════════════════════════════════════════════

import { SUPABASE_CONFIG } from '../net/supabase-bootstrap.js';
import { SESSION_CONFIG } from './config.js';
import { createIntentLedger } from './intent-ledger.js';

export const CLOSED_CODE = 'hr_closed';
export const BANNED_CODE = 'hr_banned';
export const CLOSED_STATUS = 403;

/** Is this answer the closed-game refusal? Pure. */
export function isClosedAnswer(status, body) {
  return status === CLOSED_STATUS && !!body && typeof body === 'object' && (body.code === CLOSED_CODE || body.code === BANNED_CODE);
}

/* THE WALL AND THE ROW LOCKS (2027-03-13-gm-tools.sql): a raise carries its code in the body, not in `error`. The word the refusal table reads, or null. */
const WALL_CODE = 'hr_gm_walled';
function raisedCode(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.code === WALL_CODE) return 'gm_walled';
  return body.code === 'HR000' && typeof body.message === 'string' && /^[a-z_]{1,40}$/.test(body.message) ? body.message : null;
}

/**
 * The text of a file the site serves NOW (the page's own origin, never a cache's
 * copy), or null. No token: src/app/new-version.js reads src/build-info.js with it
 * on every screen, signed in or not. Never throws.
 * @param {string} url
 * @param {typeof fetch} [doFetch]
 */
export async function readServed(url, doFetch) {
  try {
    const res = await (doFetch || ((...a) => globalThis.fetch(...a)))(url, { cache: 'no-store' });
    return res && res.ok ? await res.text() : null;
  } catch (e) { return null; }
}

/** The only files readLegal() will ask for: the pages players read from the sign-in screens (src/app/legal-reader.js). */
export const LEGAL_PATHS = Object.freeze(['legal/PRIVACY_POLICY.md', 'legal/TERMS_OF_SERVICE.md']);

/**
 * The text of one legal page from the page's own origin and nothing else: `path` must be one of LEGAL_PATHS exactly
 * (no other path, no URL, no query), else null with no request made. Revalidated, so a changed page shows. Never throws.
 * @param {string} path
 * @param {string} base  the page's address (location.href), which the path is read against
 * @param {typeof fetch} [doFetch]
 */
export async function readLegal(path, base, doFetch) {
  if (!LEGAL_PATHS.includes(path)) return null;
  try {
    const res = await (doFetch || ((...a) => globalThis.fetch(...a)))(new URL(path, base).href, { cache: 'no-cache' });
    return res && res.ok ? await res.text() : null;
  } catch (e) { return null; }
}

const KEEPALIVE_MAX_BYTES = 60000;

const STALE_CODES = new Set(['PGRST202', '42883', 'unknown_verb', 'version_conflict']);

/** Could this refused answer be a stale client's (a shape the server no longer has)? Pure. */
function looksStale(status, body) {
  if (!body || typeof body !== 'object' || status === 0) return false;
  const code = typeof body.code === 'string' ? body.code : typeof body.error === 'string' ? body.error : '';
  return STALE_CODES.has(code) || /_mismatch$/.test(code);
}

/**
 * @param {object} o
 * @param {string} o.url        the project URL
 * @param {string} o.publishableKey    the project's public key
 * @param {() => string|null|Promise<string|null>} o.token   the signed-in user's access token, valid for the call
 * @param {() => string|null} [o.held]   the token in hand now, unexpired, with no wait (auth.tokensFor held): a keepalive call sends with it at once
 * @param {(bad: string) => string|null|Promise<string|null>} [o.renew]  a new token after a 401, or null
 * @param {typeof fetch} [o.fetch]
 * @param {() => void} [o.stale]  told when an answer looks like a stale client's
 * @param {object} [o.watch]      told of each ask, answer and network failure (src/net/connection.js): the words only
 * @param {(fn: Function, ms: number) => any} [o.setTimer]
 * @param {(t: any) => void} [o.clearTimer]
 */
export function createServerLink(o) {
  const base = String(o.url || '').replace(/\/+$/, '');
  const doFetch = o.fetch || ((...a) => globalThis.fetch(...a));
  let banned = false;
  const held = () => { try { return o.held() || null; } catch (e) { return null; } };
  const setTimer = o.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = o.clearTimer || ((t) => clearTimeout(t));
  const send = (path, payload, jwt, keep, signal) => {
    const body = JSON.stringify(payload || {});
    return doFetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: o.publishableKey, Authorization: 'Bearer ' + jwt },
      body,
      signal,
      /* the browser refuses a keepalive body over 64 KB outright: a larger one goes as a plain fetch while the page lasts */
      ...(keep && body.length < KEEPALIVE_MAX_BYTES ? { keepalive: true } : {}),
    });
  };
  /**
   * One ask, and the one place it ends: its answer, or 'timeout' once a step of it has taken `limitMs` (NO ASK WAITS FOR EVER,
   * above). `carry` starts in the caller's own turn (the goodbye, below).
   * @param {string} path
   * @param {any} payload
   * @param {boolean} [keep]
   * @param {number} [limitMs]
   */
  function post(path, payload, keep, limitMs = SESSION_CONFIG.answerLimitMs) {
    const stop = new AbortController();
    let timer = null;
    return new Promise((done) => {
      const end = (r) => { clearTimer(timer); done(r); };
      const step = () => {
        clearTimer(timer);
        timer = setTimer(() => { end({ ok: false, status: 0, error: 'timeout', closed: false }); stop.abort(); }, limitMs);
      };
      step();
      carry(path, payload, keep, stop.signal, step).then(end, () => end({ ok: false, status: 0, error: 'network', closed: false }));
    });
  }
  async function carry(path, payload, keep, signal, step) {
    /* A GOODBYE LEAVES IN THE CALLER'S OWN TURN (AR-6, 2026-11-22): a page being closed can be torn down as soon as its pagehide
       work returns. Behind `await o.token()` the fetch only started after the handler and its microtasks,
       so on a slow or busy machine the page died first and the last-seen stamp never left: the away card then counted the hunt the player
       had watched. A keepalive call sends with the token in hand (o.held), at once; only with none does it wait for one. */
    let jwt = keep && o.held ? held() : null;
    if (!jwt) { try { jwt = await o.token(); } catch (e) { jwt = null; } }
    if (!jwt) return { ok: false, status: 0, error: 'no_token', closed: false };
    if (signal.aborted) return { ok: false, status: 0, error: 'timeout', closed: false };   // the press was told it is over: never sent late
    step();
    let res;
    const ask = o.watch ? o.watch.asked() : 0;
    try {
      res = await send(path, payload, jwt, keep, signal);
      if (res.status === 401 && o.renew) {
        step();
        let next = null;
        try { next = await o.renew(jwt); } catch (e) { next = null; }
        if (next && next !== jwt && !signal.aborted) { step(); res = await send(path, payload, next, keep, signal); }
      }
      step();
    } catch (e) {
      if (o.watch) o.watch.failed(ask);
      return { ok: false, status: 0, error: 'network', closed: false };
    }
    if (o.watch) o.watch.answered(ask);
    let body = null;
    try { body = await res.json(); } catch (e) { body = null; }
    const closed = isClosedAnswer(res.status, body);
    if (closed && body.code === BANNED_CODE) banned = true;
    if (o.stale && !closed && looksStale(res.status, body)) { try { o.stale(); } catch (e) { /* the check reports itself */ } }
    return { ok: res.ok && !closed, status: res.status, body, closed, error: res.ok ? null : raisedCode(body) || 'http_' + res.status };
  }
  return Object.freeze({
    rpc: (name, args, opt) => {
      if (!/^[a-z_][a-z0-9_]*$/.test(String(name))) return Promise.resolve({ ok: false, status: 0, error: 'bad_rpc', closed: false });
      return post('/rest/v1/rpc/' + name, args, !!(opt && opt.keepalive));
    },
    accrue: (body) => post('/functions/v1/hr-accrue?forceFunctionRegion=' + SUPABASE_CONFIG.functionRegion, body),
    report: (body) => post('/functions/v1/bug-report-bridge', body, false, SESSION_CONFIG.uploadLimitMs),
    intents: createIntentLedger(),
    /** The server named this account banned (the door's own word): the closed screen says so instead of "not on the list yet". */
    banned: () => banned,
    /** Something an answer HELD looks like a newer server's (the live view: a monster this build does not know): `o.stale`. */
    stale: () => { if (o.stale) { try { o.stale(); } catch (e) { /* the check reports itself */ } } },
  });
}
