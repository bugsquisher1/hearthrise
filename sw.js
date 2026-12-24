/* sw.js — THE WORKER THAT KEEPS THE SITE'S VERSIONED FILES. Registered by src/platform/sw-killswitch.js, on the production origin only,
 * for play.html only. It lives at the root because a worker controls nothing above its own folder. Published by tools/build-site.mjs
 * (its PUBLISH row); its proof is tests/return-load.mjs.
 *
 * WHY IT EXISTS (QA pass 14, 2026-12-04): GitHub Pages sends max-age=600 and nothing can change that, while every file the game loads is
 * named for good by its version query. Back after ten minutes, a browser asks again about every file: a round trip each, rounds deep
 * (the page, its scripts, the game half, the World's sheets), and for about a quarter of them the whole file again, because Pages' servers
 * stamp one file's etag differently. Measured on a local copy of Pages (tools/load-bench.mjs): a return on Chrome's Fast 3G waited
 * 8.7 s for the town, 108 requests and 0.7 MB, before any of the server's own answers were the wait.
 *
 * ONE RULE: a same-origin GET whose version query is THIS worker's version (or a src/vendor/ bundle, whose name is its version: isKept)
 * comes from the cache, else from the network and is then kept. Everything else is not its business: page HTML, Supabase, Sentry, PostHog, any other version, a file with no version (the
 * stylesheets' fonts and frames, the item icons: the browser's own cache keeps those). It never sees game state, because it never
 * answers for another host and never for an API path. The version is read from this file's own URL (no number in this text for a bump
 * to move), the cache is named after it, and a new release's page asks for a new worker, whose activation deletes the caches before it.
 *
 * WHAT IT KEEPS AT ONCE: the files the page names (play.html's tags) and the game half's (src/app/game-modules.js), read from the
 * browser's own copies the page has just loaded; then whatever else the page loaded before this worker took it over (the World's
 * sheets and manifests, the icon atlas), which the page lists in one message ({ keep: [url, ...] }). Each is checked by the same rule.
 *
 * A FAILURE IS THE NETWORK'S TURN, NEVER A BLANK PAGE: a storage error or a storage that does not answer falls through to the network;
 * only a whole 200 from this site is ever kept.
 *
 * THE BRAKE: src/platform/sw-killswitch.js (never served from here, so the brake does not depend on what it brakes). */
'use strict';

const VERSION = new URL(self.location.href).searchParams.get('v') || '';
const CACHE = 'hearthrise-' + VERSION;
const HOME = new URL('play.html', self.location.href).href;
const GAME_LIST = new URL('src/app/game-modules.js', self.location.href).href;
const BRAKE = new URL('src/platform/sw-killswitch.js', self.location.href).pathname;
const SELF = new URL(self.location.href).pathname;
/* When this release went up, kept beside its files under a name no request can carry a version on. */
const RELEASE_KEY = new URL('release-stamp', self.location.href).href;
const FILL_AT_ONCE = 6;          // the fill runs behind a page the player is using
const STORE_PATIENCE_MS = 8000;  // hung, not busy: on a busy disk the network path is slower still (it reads and writes the same disk)
const HUNG_REST_MS = 60000;      // after one wait that long, how long the network alone answers: a load is rounds deep, and each round waited again

/* ONE DEPLOY STAMPS ITS FILES OVER A FEW SECONDS. A file stamped this long before its own page's stamp came from an older deploy: a CDN
   or origin answered a new version with old bytes in the minutes around a release. The browser's own ten-minute copy of such a file
   heals by itself; kept here it would stay until the next release, so it is not kept. */
const DEPLOY_SPREAD_MS = 10 * 60 * 1000;

/* WHICH FILES THIS WORKER MAY KEEP AND ANSWER: this function, and nothing else decides it (the fill, the page's list, the fetch handler).
   A file at this version; or a third-party bundle under src/vendor/ asked for with no query, whose name pins its version (the telemetry
   SDKs, sha384 too: src/net/observability-config.js), so it is as fixed as a stamped file. maybeKept is the same rule for the browser's
   router, which only needs to be coarser: anything it lets through still has to pass isKept. */
const VENDOR = '/src/vendor/';
const maybeKept = () => ({ or: [{ urlPattern: new URLPattern({ search: 'v=*' }) }, { urlPattern: new URLPattern({ pathname: VENDOR + '*' }) }] });
function isKept(url) {
  if (url.origin !== self.location.origin || url.pathname === BRAKE || url.pathname === SELF || /^\/(?:auth|rest|functions|realtime)\/v1\//.test(url.pathname)) return false;
  return url.searchParams.get('v') === VERSION || (url.pathname.startsWith(VENDOR) && !url.search);
}

/* One handle per run of this worker: after a wipe it can write nowhere a page can find, where asking again by name would bring the cache back. */
let opened = null;
function openCache() {
  if (!opened) opened = caches.open(CACHE).catch((e) => { opened = null; throw e; });
  return opened;
}

let stamp = null;
function releaseStamp(cache) {
  if (!stamp) stamp = cache.match(RELEASE_KEY).then((r) => (r ? r.text() : '')).then(Date.parse);
  return stamp;
}

async function keep(cache, key, res) {
  if (res.status !== 200 || res.type !== 'basic' || res.redirected) return;
  const wrote = Date.parse(res.headers.get('last-modified'));
  if (wrote < (await releaseStamp(cache)) - DEPLOY_SPREAD_MS) return;
  await cache.put(key, res);
}

/* Each url (a string) kept once, from the browser's own copy where it has one; one that fails is simply fetched when a page asks. */
async function keepAll(urls) {
  const cache = await openCache();
  const todo = Array.from(new Set(urls.filter((u) => { try { return isKept(new URL(u)); } catch (e) { return false; } })));
  await Promise.all(Array.from({ length: FILL_AT_ONCE }, async () => {
    while (todo.length) {
      const url = todo.pop();
      try {
        if (!(await cache.match(url, { ignoreVary: true }))) await keep(cache, url, await fetch(url, { cache: 'force-cache' }));
      } catch (e) { /* its turn comes when a page asks */ }
    }
  }));
}

/* The files the page and the game half name: the page that registered this worker has just loaded them, and nobody should wait for a
   second download or a second question about them. */
async function fill() {
  const res = await fetch(HOME);
  if (!res.ok) throw new Error('the page did not answer: ' + res.status);
  const urls = [];
  for (const m of (await res.clone().text()).matchAll(/\b(?:href|src)="([^"]+)"/g)) urls.push(new URL(m[1], HOME).href);
  const at = (u) => { try { return isKept(new URL(u)); } catch (e) { return false; } };
  /* A CDN answered with a page at another version: not ready. This install fails; the next page load registers again. */
  if (!urls.some(at)) throw new Error('the page names no file at ' + VERSION);
  const cache = await openCache();
  await cache.put(RELEASE_KEY, new Response(res.headers.get('last-modified') || ''));
  const list = await fetch(GAME_LIST + '?v=' + VERSION, { cache: 'force-cache' }).then((r) => (r.ok ? r.text() : ''), () => '');
  for (const m of list.matchAll(/['"](src\/[^'"?#]+\.js)['"]/g)) urls.push(new URL(m[1] + '?v=' + VERSION, HOME).href);
  urls.push(GAME_LIST + '?v=' + VERSION);
  await keepAll(urls);
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    /* Where the browser can (Chrome): what this worker never answers does not even wake it. Everywhere else the fetch handler's own test says the same. */
    try {
      if (event.addRoutes) await event.addRoutes([{ condition: { not: maybeKept() }, source: 'network' }]);
    } catch (e) { /* an older browser's router: the fetch handler answers */ }
    await fill();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name !== CACHE && /^(hearthrise|hearthbound)-/.test(name)) await caches.delete(name);
    await self.clients.claim();
  })());
});

/* The page's own list of what it loaded before this worker took it over (src/platform/sw-killswitch.js): each kept by the same rule. */
self.addEventListener('message', (event) => {
  const keepList = event.data && Array.isArray(event.data.keep) ? event.data.keep.filter((u) => typeof u === 'string').slice(0, 2000) : null;
  if (keepList) event.waitUntil(keepAll(keepList).catch(() => {}));
});

let restUntil = 0;
function inTime(asked) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => { restUntil = Date.now() + HUNG_REST_MS; resolve(null); }, STORE_PATIENCE_MS); });
  return Promise.race([asked, late]).finally(() => clearTimeout(timer));
}

async function answer(event) {
  const req = event.request;
  let cache = null;
  let missing = false;   // the storage answered that it does not hold this file: the only time there is something to keep
  if (Date.now() >= restUntil) try {
    cache = await inTime(openCache());
    const hit = cache && await inTime(cache.match(req, { ignoreVary: true }));
    if (hit) return hit;
    missing = hit === undefined;
  } catch (e) { /* storage trouble: the network's turn */ }
  const res = await fetch(req);
  if (missing) event.waitUntil(keep(cache, req, res.clone()).catch(() => {}));
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  /* A page's HTML is never answered here, whatever its query; a request asking for a fresh copy (or part of a file) gets exactly that. */
  if (req.method !== 'GET' || req.mode === 'navigate' || req.headers.has('range')) return;
  if (req.cache === 'no-store' || req.cache === 'reload' || req.cache === 'no-cache') return;
  if (isKept(new URL(req.url))) event.respondWith(answer(event));
});
