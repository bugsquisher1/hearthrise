// ════════════════════════════════════════════════════════════════════════
// src/session/server.js — THE ONE WAY THE CLIENT TALKS TO THE SERVER.
//
// createServerLink({ url, publishableKey, token, fetch }) answers:
//   rpc(name, args, o)    POST /rest/v1/rpc/<name>        (Postgres RPC); o.keepalive: the fetch outlives the page
//   accrue(body)          POST /functions/v1/hr-accrue    (the engine's intents)
//   report(body)          POST /functions/v1/bug-report-bridge  (a player's problem report; the bridge names the reporter)
//   intents               the account's asks in flight (intent-ledger.js): its callers track each; the link only carries it
// Beside it, askSteamDoor: the one call a player makes before they have a token (signing in with Steam, src/app/steam-door.js).
// Every answer is { ok, status, body, closed } and never a throw: one that never
// came (the network, a wait past ANSWER_MS, a body cut off) is { ok:false,
// status:0, error:'network' }; one the browser could not send is 'offline'. An
// INTENT (a call with its key) whose answer is lost is asked about under that key
// until the server says what it did (press-keys.js, handed in as o.press: the
// sign-in screen sends no intent and never loads it).
//
// THE CLOSED GAME (2026-10-21-closed-mode.sql): while Hearthrise is closed, an
// account not on the allowlist gets HTTP 403 {"code":"hr_closed"} from every
// Data-API request, marked `closed: true` here so the app shows the closed notice.
//
// The token is asked for on every call (auth.freshToken, refreshed when about to
// expire); no token, no request: 'offline' or 'auth_unavailable' while the login is
// held and cannot be renewed, 'no_token' once it is over. A 401 renews it once
// (auth.renewToken) and retries that call once; a session that cannot be renewed sends nothing more (live
// 2026-10-20: a background tab sent a dead token 805 times).
//
// A STALE CLIENT (Tyler, 2026-10-22): last release's tab can ask in a shape the
// server no longer has: PGRST202 (no such function), `unknown_verb` from the
// engine, `version_conflict` / `*_mismatch` on every ask. Such an answer calls
// `o.stale()` (src/app/new-version.js check(true)), and only a different build on
// the site raises the reload banner. The link's own stale() does the same for what
// an answer held (src/session/live-link.js: a monster this build does not know).
// ════════════════════════════════════════════════════════════════════════

import { SUPABASE_CONFIG } from '../net/supabase-bootstrap.js';
import { createIntentLedger } from './intent-ledger.js';
import { JOB_OPEN_CODE } from './refusal.js';

export const CLOSED_CODE = 'hr_closed';
export const BANNED_CODE = 'hr_banned';
/* An account set to be deleted (1322-account-privacy.sql): refused everything but its Cancel, its request and its data. Its `details` is the date. */
export const LEAVING_CODE = 'hr_account_leaving';
export const CLOSED_STATUS = 403;

/** Is this answer the closed-game refusal? Pure. */
export function isClosedAnswer(status, body) {
  return status === CLOSED_STATUS && !!body && typeof body === 'object' && (body.code === CLOSED_CODE || body.code === BANNED_CODE || body.code === LEAVING_CODE);
}

/* THE WALL AND THE ROW LOCKS (2027-03-13-gm-tools.sql): a raise carries its code in the body, not in `error`. The word the refusal table reads, or null. */
const WALL_CODE = 'hr_gm_walled';
function raisedCode(body) {
  if (!body || typeof body !== 'object') return null;
  if (body.code === WALL_CODE) return 'gm_walled';
  if (body.code === JOB_OPEN_CODE) return 'trade_job_open';
  return body.code === 'HR000' && typeof body.message === 'string' && /^[a-z_]{1,40}$/.test(body.message) ? body.message : null;
}

/**
 * The text of a file the site serves NOW (never a cache's copy), or null. No token: new-version.js reads src/build-info.js with it
 * on every screen. Never throws.
 * @param {string} url
 * @param {typeof fetch} [doFetch]
 */
export async function readServed(url, doFetch) {
  try {
    const res = await (doFetch || ((...a) => globalThis.fetch(...a)))(url, { cache: 'no-store' });
    return res && res.ok ? await res.text() : null;
  } catch (e) { return null; }
}

/**
 * Is a server answering at `url`: any answer but its own failure (a 5xx) is yes, a refused key included; what it said is not read. No token
 * (the sign-in screen asks before anyone signs in: src/app/iron/servers.js). Never throws.
 * @param {string} url
 */
export async function readUp(url) {
  try { return (await globalThis.fetch(url, { method: 'GET', cache: 'no-store' })).status < 500; } catch (e) { return false; }
}

/** The only files readLegal() will ask for: the pages players read from the sign-in screens (src/app/legal-reader.js). */
export const LEGAL_PATHS = Object.freeze(['legal/PRIVACY_POLICY.md', 'legal/TERMS_OF_SERVICE.md', 'legal/pt-BR/PRIVACY_POLICY.md', 'legal/pt-BR/TERMS_OF_SERVICE.md',
  'legal/pl-PL/PRIVACY_POLICY.md', 'legal/pl-PL/TERMS_OF_SERVICE.md']);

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

/**
 * POST /functions/v1/steam-sign-in, with the player's token only when they have one to show. Its JSON answer, or null when none came.
 * @param {object} body
 * @param {string | null} [token]
 */
export async function askSteamDoor(body, token) {
  try {
    const res = await fetch(SUPABASE_CONFIG.url + '/functions/v1/steam-sign-in?forceFunctionRegion=' + SUPABASE_CONFIG.functionRegion, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_CONFIG.publishableKey, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(ANSWER_MS),
    });
    return await res.json();
  } catch (e) { return null; }
}

const KEEPALIVE_MAX_BYTES = 60000;
/* A call out this long is cut off: its answer is lost, not late (a hung call held a press, or the first load, for ever). */
const ANSWER_MS = 20000;
const DOOR_SHUT_MS = 5 * 60000;
/* Keyed, but no press: each puts its own state again on its own clock and nothing on screen waits on it. */
const BACKGROUND = new Set(['hr_put_client_states', 'hr_account_coach']);

const STALE_CODES = new Set(['PGRST202', '42883', 'unknown_verb', 'version_conflict']);

/** Could this refused answer be a stale client's (a shape the server no longer has)? Pure. */
function looksStale(status, body) {
  if (!body || typeof body !== 'object' || status === 0) return false;
  const code = typeof body.code === 'string' ? body.code : typeof body.error === 'string' ? body.error : '';
  return STALE_CODES.has(code) || /_mismatch$/.test(code);
}

/** Did the answer get lost, so the server may have acted? A 5xx carrying a SQLSTATE is the database's own word: its transaction
    rolled back. Pure. */
export function lostAnswer(ans) {
  return ans.status === 0 ? ans.error === 'network' : ans.status >= 500 && !(ans.body && /^[0-9A-Z]{5}$/.test(ans.body.code));
}

/**
 * @param {object} o
 * @param {string} o.url        the project URL
 * @param {string} o.publishableKey    the project's public key
 * @param {() => string|null|Promise<string|null>} o.token   the signed-in user's access token, valid for the call
 * @param {() => string|null} [o.held]   the token in hand now, unexpired, with no wait (auth.tokensFor held): a keepalive call sends with it at once
 * @param {() => boolean} [o.kept]   is the player's login still held, its token run out or not (auth.tokensFor kept)
 * @param {(bad: string) => string|null|Promise<string|null>} [o.renew]  a new token after a 401, or null
 * @param {typeof fetch} [o.fetch]
 * @param {() => void} [o.stale]  told when an answer looks like a stale client's
 * @param {object} [o.watch]      told of each ask, answer, lost answer and press being asked about (src/net/connection.js): the words only
 * @param {() => boolean} [o.offline]  does the browser say it has no network at all
 * @param {(o: object) => any} [o.press]  createPressKeys: what keeps one press one key until its answer is known
 */
export function createServerLink(o) {
  const base = String(o.url || '').replace(/\/+$/, '');
  const doFetch = o.fetch || ((...a) => globalThis.fetch(...a));
  const offline = o.offline || (() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const keys = o.press ? o.press({ hold: (on) => { if (o.watch) o.watch.hold(on); } }) : { wake() {}, press: (path, body, field, go) => go(body) };
  /* THE ENGINE'S COPIES (hr-accrue cors.js, THE PAGE DOORS): an answer names the copies pages may ask; this page keeps to one. */
  const pick = Math.random(), shut = new Map();   // shut: a copy that failed -> when it may be asked again
  let door = 0;
  const heard = (res) => {
    const m = /^(\d+)-(\d+)$/.exec(res.headers?.get?.('x-hr-doors') || ''), open = [];
    if (m) for (let k = +m[1]; k <= Math.min(+m[2], 64); k++) if (!(shut.get(k) > Date.now())) open.push(k);
    door = open.length ? open[Math.floor(pick * open.length)] : 0;
  };
  const askAt = async (k, body) => {
    const ans = await post(`/functions/v1/hr-accrue${k ? '-s' + k : ''}?forceFunctionRegion=${SUPABASE_CONFIG.functionRegion}`, body, false, heard);
    if (!k || !(ans.status === 404 || lostAnswer(ans))) return ans;
    shut.set(k, Date.now() + DOOR_SHUT_MS);
    door = 0;
    return ans.status === 404 ? askAt(0, body) : ans;   // no such copy: nothing ran
  };
  let banned = false;
  let leavingAt = null;
  const held = () => { try { return o.held() || null; } catch (e) { return null; } };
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
  async function post(path, payload, keep, onAnswer) {
    /* A GOODBYE LEAVES IN THE CALLER'S OWN TURN (AR-6, 2026-11-22): a closing page can be torn down as soon as its pagehide work
       returns. Behind `await o.token()` the fetch started too late on a slow machine, so the last-seen stamp never left and the away
       card counted the hunt the player had watched. A keepalive call sends with the token in hand (o.held); only with none does it wait. */
    let jwt = keep && o.held ? held() : null;
    /* The wait for a token is part of the ask (2026-12-23): with the login server down nothing left the page, and a hunt stood still with no word on
       screen. No token for a login still held is a failed ask, and is never said as signed out; for one that is over it is the sign-in screen's. */
    const ask = o.watch ? o.watch.asked() : 0;
    if (!jwt) { try { jwt = await o.token(); } catch (e) { jwt = null; } }
    if (!jwt) {
      const kept = !!(o.kept && o.kept());
      if (o.watch) o.watch[kept ? 'failed' : 'answered'](ask);
      return { ok: false, status: 0, error: !kept ? 'no_token' : offline() ? 'offline' : 'auth_unavailable', closed: false };
    }
    let res, body = null, cut = false;
    const unsent = offline();
    const ender = new AbortController();
    const timer = /** @type {any} */ (setTimeout(() => ender.abort(), ANSWER_MS));
    if (timer.unref) timer.unref();   // under node (the tests) it must not hold the process open
    try {
      res = await send(path, payload, jwt, keep, ender.signal);
      if (res.status === 401 && o.renew) {
        let next = null;
        try { next = await o.renew(jwt); } catch (e) { next = null; }
        if (next && next !== jwt) res = await send(path, payload, next, keep, ender.signal);
      }
      if (onAnswer) onAnswer(res);
      try { body = await res.json(); } catch (e) { cut = res.ok && res.status !== 204; }   // a yes cut off on its way is no answer
    } catch (e) { cut = true; }
    clearTimeout(timer);
    if (cut) {
      if (o.watch) o.watch.failed(ask);
      return { ok: false, status: 0, error: !res && unsent ? 'offline' : 'network', closed: false };
    }
    if (o.watch) o.watch[lostAnswer({ status: res.status, body }) ? 'failed' : 'answered'](ask);
    if (res.status < 500) keys.wake();
    const closed = isClosedAnswer(res.status, body);
    if (closed && body.code === BANNED_CODE) banned = true;
    if (closed && body.code === LEAVING_CODE) leavingAt = typeof body.details === 'string' ? body.details : '';
    if (o.stale && !closed && looksStale(res.status, body)) { try { o.stale(); } catch (e) { /* the check reports itself */ } }
    return { ok: res.ok && !closed, status: res.status, body, closed, error: res.ok ? null : raisedCode(body) || (lostAnswer({ status: res.status, body }) ? 'network' : 'http_' + res.status) };
  }
  return Object.freeze({
    rpc: (name, args, opt) => {
      if (!/^[a-z_][a-z0-9_]*$/.test(String(name))) return Promise.resolve({ ok: false, status: 0, error: 'bad_rpc', closed: false });
      const path = '/rest/v1/rpc/' + name;
      /* `opt.again`: a press the player waits on that repeats safely, so it carries no key. A lost answer of it is asked for again the same way. */
      if (args && (typeof args.p_idem === 'string' || (opt && opt.again)) && !BACKGROUND.has(name)) return keys.press(path, args, 'p_idem', (a) => post(path, a));
      return post(path, args, !!(opt && opt.keepalive));
    },
    accrue: (asked) => {
      const ask = (body) => askAt(door, body);
      return asked && typeof asked.intentId === 'string' ? keys.press('hr-accrue', asked, 'intentId', ask) : ask(asked);
    },
    report: (body) => post('/functions/v1/bug-report-bridge', body),
    intents: createIntentLedger(),
    /** The server named this account banned (the door's own word): the closed screen says so instead of "not on the list yet". */
    banned: () => banned,
    /** The server named this account set to be deleted: its date (ISO, maybe ''), else null. The closed screen becomes the way back. */
    leaving: () => leavingAt,
    /** Something an answer HELD looks like a newer server's (the live view: a monster this build does not know): `o.stale`. */
    stale: () => { if (o.stale) { try { o.stale(); } catch (e) { /* the check reports itself */ } } },
  });
}
