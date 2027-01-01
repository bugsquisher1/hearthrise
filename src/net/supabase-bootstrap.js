// ════════════════════════════════════════════════════════════════════════
// src/net/supabase-bootstrap.js — THE PROJECT, AND THE ONE CLIENT FOR IT.
//
// The production project URL and its PUBLISHABLE key (designed to be shipped: it
// grants only what Row-Level Security allows). No secret key, and no legacy JWT
// key, is ever in this repo (CLAUDE.md §2; tests/legacy-keys.mjs).
//
// createSupabaseClient builds the supabase-js client the account session uses
// for auth and the push channel. Its session lives in the caller's store (src/platform/storage.js)
// under one key. Its auth steps run under OUR lock (src/net/auth-lock.js): a session that
// still lasts waits on no other tab.
// ════════════════════════════════════════════════════════════════════════

import { createAuthLock } from './auth-lock.js';

export const SUPABASE_CONFIG = Object.freeze({
  url: 'https://nezapsylztqbbwuwembx.supabase.co',
  publishableKey: 'sb_publishable_0nx0mXKTfnU01UM4ZESflQ_RjYBEUU9',
  /* The database is in us-west-2. An Edge Function left to the nearest region runs a coast away
     from it and pays that distance on every sequential query of a settle (p50 4 s vs 1 s, 2026-10-20). */
  functionRegion: 'us-west-2',
  /* Cloudflare's Site Key (public); empty: no check (./captcha.js) */
  captchaSiteKey: '',
});

/** The security check (./captcha.js), or null without a Site Key. @param {Window} win */
export function captchaFor(win, siteKey = SUPABASE_CONFIG.captchaSiteKey) {
  if (!siteKey) return null;
  const c = import('./captcha.js').then((m) => m.createCaptcha(win, siteKey));
  return { warm: () => { c.then((x) => x.warm(), () => {}); }, token: () => c.then((x) => x.token()) };
}

/** A supabase-js storage adapter over one HearthriseStorage store. */
function storageAdapter(store) {
  return {
    getItem: (k) => store.get(k),
    setItem: (k, v) => { store.set(k, v, { durable: true }); },
    removeItem: (k) => { store.remove(k); },
  };
}

/**
 * The lock for the session one store keeps: it asks the other tabs only when that session is near its refresh.
 * @param {Window} win
 * @param {object} store         a HearthriseStorage store
 * @param {string} storageKey
 */
export function authLockFor(win, store, storageKey) {
  return createAuthLock({
    locks: win.navigator ? win.navigator.locks : undefined,
    expiresAt: () => {
      try { const s = JSON.parse(store.get(storageKey) || 'null'); return s && Number.isFinite(s.expires_at) ? s.expires_at : null; } catch (e) { return null; }
    },
  });
}

/* A NEW LOGIN IS TIMED BY THIS DEVICE'S CLOCK. The auth server says when a token ends on ITS clock (expires_at) and how long it lasts
   (expires_in), and supabase-js holds the first against the device's clock. A PC an hour ahead found every new login over already: "You
   were signed out", for ever (2026-12-23). One behind kept a token the server had ended. An answer without expires_at is counted from here.
   It asks nothing itself: supabase-js's own auth calls go through it, and the game's go through src/session/server.js. */
function timedHere(fetcher) {
  return async (input, init) => {
    const res = await fetcher(input, init);
    const read = res.json.bind(res);
    res.json = async () => { const body = await read(); if (body && body.access_token && body.expires_in) delete body.expires_at; return body; };
    return res;
  };
}

/* A TAB BACK FROM SLEEP (chat stayed silent until a reload). A socket that died while the page was frozen is replaced, its close never told
   to the topics, so none is joined on the new one. A topic that reads as joined while a socket is only being opened is told so. */
function rejoinOnNewSocket(client) {
  const s = client.realtime?.socketAdapter?.socket, connect = s?.connect;
  if (connect) s.connect = () => { if (!s.conn) s.channels.forEach((ch) => { if (ch.isJoined()) ch.trigger('phx_error'); }); connect.call(s); };
}

/* Pages dropped together come back spread out. One just shown again is alone in it: its dead line comes back at once, or as soon as its network does. */
let shownAt = -Infinity;
const reconnectAfterMs = (n) => (performance.now() - shownAt < 10000 ? (n === 1 ? 100 : 1000) : ([1, 2, 5][n - 1] || 10) * 1000 + Math.random() * 4000);

/**
 * @param {object} sdk           the supabase-js namespace (window.supabase from the vendored UMD)
 * @param {object} store         a HearthriseStorage store
 * @param {string} storageKey
 * @param {Function} lock        its auth steps' lock (authLockFor(...).lock)
 * @param {object} [cfg]         defaults to SUPABASE_CONFIG
 */
export function createSupabaseClient(sdk, store, storageKey, lock, cfg = SUPABASE_CONFIG) {
  if (!sdk || typeof sdk.createClient !== 'function') throw new Error('supabase-js did not load');
  const client = sdk.createClient(cfg.url, cfg.publishableKey, {
    auth: { storage: storageAdapter(store), storageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, lock },
    realtime: { reconnectAfterMs },
    global: { fetch: timedHere(globalThis.fetch.bind(globalThis)) },
  });
  globalThis.document?.addEventListener?.('visibilitychange', () => { if (!document.hidden) shownAt = performance.now(); });
  rejoinOnNewSocket(client);   // before any topic is joined
  return client;
}
