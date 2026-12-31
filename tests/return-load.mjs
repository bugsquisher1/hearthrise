#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/return-load.mjs — COMING BACK AFTER TEN MINUTES IS NOT THE SLOWEST LOAD IN THE GAME.
//
//   node tests/return-load.mjs           the rules, a real Chromium over a local Pages-like server
//   node tests/return-load.mjs --mutate  every planted defect must turn a rule RED
//   --only RL-3[,RL-5] | --only <a mutant's name fragment>   a local re-check
//
// ci-step: in-page | Return load - the worker keeps the versioned files (sw.js, play.html)
// ci-run: node tests/return-load.mjs
// ci-step: in-page-60 | Return load mutants (sw.js, play.html)
// ci-run: node tools/mutant-gate.mjs node tests/return-load.mjs --mutate
// mutant-anchors: sw.js src/platform/sw-killswitch.js src/platform/load-shell.js
// mutant-writes-tree: no — mutants are served by this file's own server, never written
//
// GitHub Pages sends max-age=600 with no way to change it, and every file the game loads is named for good by its `?v=` (tools/build-site.mjs
// SITE-9 stamps them). So sw.js keeps them, and only those. MEASURED (QA pass 14, 2026-12-04, tools/load-bench.mjs: a local copy of Pages,
// h2, etags, Chrome's own Fast 3G): a return after the ten minutes waited 8.7 s for the town and asked 108 requests, every file a round
// trip and a quarter of them the whole file again (Pages' servers stamp one file's etag differently). The worker's numbers are in the lane's
// commit (lane/qa14-load). First built by lane/b-return-load (2026-11-04, held then); rebuilt here on the bundled, stamped site.
//
// The server here behaves as Pages does: a short max-age, etags, a Last-Modified per deploy, every module and page tag stamped as the site
// build stamps it (tools/lib/version-stamp.mjs). No Playwright routes anywhere: they turn the HTTP cache off and never see a worker's fetches.
// Other hosts do not resolve. The worker runs here because this server serves src/platform/sw-killswitch.js with this origin in place of the
// production one, and nothing else changes; RL-1 is the same page with that left alone.
//   RL-1  any other origin runs with no worker: no registration, no cache, sw.js never asked for
//   RL-2  the first visit fills the cache with every versioned file the page and the game half name, downloading none twice, and with what
//         the page loaded before the worker took it over (the sign-in screen's Hearth picture: the page's own list); the page ends up controlled
//   RL-3  BACK AFTER THE EXPIRY: the sign-in form, and not one versioned file asked of the server, except the brake; the page's HTML always
//         is; the loading bar still moves when the worker answers; zero console errors
//   RL-4  NOT ITS BUSINESS, with Chrome's router and without it: a page's HTML at a version, another version, no version, another host, a
//         POST, a request for a fresh copy, part of a file: each reaches the server every time and none is kept
//   RL-5  THE RELEASE FLIP: old `?v=` cached, new HTML, the new version's files and bytes are what runs, no old file asked for, no reload;
//         the old cache is gone with only the new one left, and the next return asks for nothing
//   RL-6  `?reset-sw=1` wipes every cache and the worker, reloads once, leaves the URL clean; that tab stays clean, a new tab registers again
//   RL-7  a worker or a cache that is not this site's is wiped, as ever
//   RL-8  THE BRAKE: a release with WORKER_ON = false wipes a player who holds the worker, and none comes back
//   RL-9  A FAILURE IS THE NETWORK'S TURN: storage that refuses or never answers, the form still comes, the wait paid once a load; a 404 is never kept; a 503 on a file
//         is not kept and the page's own retry brings it back
//   RL-10 the loading shell's Reload press, with a worker in the way, starts clean
//   RL-11 old bytes under a new version (a CDN answering late around a deploy) are not kept, and are once the right ones answer
//   RL-12 a worker whose page does not name its version does not take over; the next load's registration does
//   RL-14 a tab the browser drew again from its STORED page (a phone that dropped it, or the Back button) ends on the new release by itself
//   RL-13 the notice page is not the worker's: not controlled, and visiting it leaves the worker alone
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { leaseBrowser } from './_chrome.mjs';
import { ROOT, SIGN_IN_FORM } from './_client-harness.mjs';
import { readBuild, stampFile } from '../tools/lib/version-stamp.mjs';
import { testStatus } from '../tools/site-status.mjs';
import { judgePlanted, harnessFail } from './_mutant-verdict.mjs';

const REAL = readBuild(ROOT).version;
const NEXT = '9.9.9';
const BRAKE = '/src/platform/sw-killswitch.js';
const KILL_FILE = 'src/platform/sw-killswitch.js';
const WORKER_FILE = 'sw.js';
const GAME_LIST = 'src/app/game-modules.js';
const BACKDROP = 'assets/ui/iron/door/square.png';   // what a computer's sign-in screen draws first (src/app/iron/scene.js)
const MAX_AGE = 1;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const TEXT = new Set(['.html', '.js', '.css', '.json', '.svg']);
const FORM = SIGN_IN_FORM;
const DEPLOY_1 = Date.parse('2026-11-01T12:00:00Z');
const DEPLOY_2 = Date.parse('2026-11-02T12:00:00Z');
const sleep = (ms) => new Promise((k) => setTimeout(k, ms));
const expiry = () => sleep(MAX_AGE * 1000 + 400);
const PROD_ORIGIN = /(['"])https:\/\/hearthrise\.net\1/;

/* A local GitHub Pages. s.* is the deploy this server has; the rules move it. */
async function site(overrides) {
  const s = { version: REAL, deploy: DEPLOY_1, on: true, brakeOff: false, log: [], failing: new Map(), oldBytes: new Set(), workerPageAt: null, workerPrefix: '', extra: {} };
  const cached = new Map();
  async function raw(rel) {
    if (s.extra[rel] !== undefined) return Buffer.from(s.extra[rel]);
    if (overrides && overrides[rel] !== undefined) return Buffer.from(overrides[rel]);
    if (rel === 'status.json') return Buffer.from(testStatus());   // never the live switch (tools/site-status.mjs)
    if (!cached.has(rel)) cached.set(rel, await readFile(join(ROOT, rel)));
    return cached.get(rel);
  }
  /* a file as a deploy at `version` serves it: stamped as the site build stamps it, build-info naming that version */
  function atVersion(rel, buf, version) {
    if (!TEXT.has(extname(rel))) return buf;
    let t = stampFile(rel, buf.toString('utf8'), version);
    if (rel === 'src/build-info.js' && version !== REAL) t = t.split("'" + REAL + "'").join("'" + version + "'");
    if (rel === KILL_FILE) {
      if (!PROD_ORIGIN.test(t)) throw new Error('the kill-switch no longer names the production origin');
      if (s.on) t = t.replace(PROD_ORIGIN, "'http://127.0.0.1:" + s.port + "'");
      if (s.brakeOff) t = t.replace('var WORKER_ON = true;', 'var WORKER_ON = false;');
    }
    if (rel === WORKER_FILE) t = s.workerPrefix + t;
    if (s.noCsp && rel === 'play.html') t = t.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
    return Buffer.from(t);
  }
  const server = createServer(async (req, res) => {
    const [p, q = ''] = (req.url || '/').split('?');
    const path = decodeURIComponent(p === '/' ? '/index.html' : p);
    const row = { path, q, method: req.method, dest: req.headers['sec-fetch-dest'], status: 0 };
    s.log.push(row);
    const answer = (status, headers, body) => { row.status = status; res.writeHead(status, headers).end(body); };
    try {
      const left = s.failing.get(path) || 0;
      if (left > 0) { s.failing.set(path, left - 1); return answer(503, { 'Cache-Control': 'no-store' }, 'try later'); }
      const f = normalize(join(ROOT, path));
      if (!f.startsWith(ROOT)) return answer(403, {}, '');
      const rel = f.slice(ROOT.length + 1).split('\\').join('/');
      if (s.extra[rel] === undefined && !(await stat(f).catch(() => null))) return answer(404, { 'Cache-Control': 'no-store' }, 'not found');
      const old = s.oldBytes.has(path);
      const version = old ? REAL : (path === '/play.html' && req.headers['sec-fetch-dest'] === 'empty' && s.workerPageAt) || s.version;
      const body = atVersion(rel, await raw(rel), version);
      const stamp = old ? DEPLOY_1 : s.deploy;
      const etag = '"' + createHash('sha1').update(body).update(String(stamp)).digest('hex').slice(0, 16) + '"';
      const fresh = (q.startsWith('v=') || (path.endsWith('.html') && !s.pageNoStore)) && path !== '/probe.js';
      const headers = { 'Content-Type': MIME[extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': fresh ? 'max-age=' + MAX_AGE : 'no-store',
        ETag: etag, 'Last-Modified': new Date(stamp).toUTCString(), Vary: 'Accept-Encoding' };
      if (req.method === 'GET' && req.headers['if-none-match'] === etag) return answer(304, headers);
      return answer(200, headers, body);
    } catch (e) { return answer(500, {}, String(e && e.message)); }
  });
  await new Promise((k) => server.listen(0, '127.0.0.1', k));
  s.port = server.address().port;
  s.base = 'http://127.0.0.1:' + s.port;
  s.close = () => new Promise((k) => { server.close(k); server.closeAllConnections(); });
  return s;
}

const versioned = (rows) => rows.filter((r) => /(^|&)v=/.test(r.q) && r.path !== '/sw.js');
const names = (rows) => rows.map((r) => r.path + '?' + r.q).slice(0, 5).join(', ');

/* poll, for a page that may reload under the wait */
async function until(page, fn, arg, ms = 30000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(120)) {
    try { const v = await page.evaluate(fn, arg); if (v) return v; } catch (e) { /* on its way to the next load */ }
  }
  return null;
}
/* The worker of `version` active and alone: true, or null when it never comes. 120 s for a slow runner's first fill, but no wait on an answer
   already given (lane/inpage-timeouts2, 2026-12-04: in-page-15 cancelled at 34 on 47336044489, two RL-5 mutants 2 min each here): the tab's
   brake fired (a purged tab never registers again, RL-6), or the worker stands installed and waiting WAITING_MS (its install ends on
   skipWaiting, so nothing will move it once the page is up). */
const WAITING_MS = 30000;
async function workerAt(page, version) {
  let waiting = 0;
  for (const end = Date.now() + 120000; Date.now() < end; await sleep(120)) {
    let at = '';
    try {
      at = await page.evaluate(async (v) => {
        if (sessionStorage.getItem('hr-sw-purged') === '1') return 'purged';
        const r = await navigator.serviceWorker.getRegistration();
        if (r && r.active && r.active.state === 'activated' && !r.installing && !r.waiting && r.active.scriptURL.endsWith('sw.js?v=' + v)) return 'on';
        return r && r.waiting && r.waiting.scriptURL.endsWith('sw.js?v=' + v) ? 'waiting' : '';
      }, version);
    } catch (e) { /* on its way to the next load */ }
    if (at === 'on') return true;
    if (at === 'purged') return null;
    waiting = at === 'waiting' ? waiting || Date.now() : 0;
    if (waiting && Date.now() - waiting > WAITING_MS) return null;
  }
  return null;
}
/* The brake's wipe ('wiped': the once-only flag and the form), or the other answer already given ('kept': our worker of `version` active,
   the page registered in place of wiping, kill-switch register()), so a mutant that keeps the brake off is not a 30 s wait (RL-7, RL-8). */
const wipedAt = (page, version) => until(page, async (v) => {
  if (sessionStorage.getItem('hr-sw-purged') === '1' && document.querySelector('form[data-auth="sign-in"], [data-id-screen="sign-in"] form')) return 'wiped';
  const r = await navigator.serviceWorker.getRegistration();
  return r && r.active && r.active.state === 'activated' && r.active.scriptURL.endsWith('sw.js?v=' + v) ? 'kept' : null;
}, version);
const stateOf = (page) => page.evaluate(async () => {
  const keys = await caches.keys();
  const out = { keys, regs: (await navigator.serviceWorker.getRegistrations()).map((r) => (r.active || r.waiting || r.installing || {}).scriptURL || ''), controlled: !!navigator.serviceWorker.controller,
    purged: sessionStorage.getItem('hr-sw-purged'), kept: [] };
  for (const k of keys) for (const q of await (await caches.open(k)).keys()) out.kept.push(q.url.replace(location.origin + '/', ''));
  return out;
});
/* no worker has been installing for 1.2 s: the new one stands or was refused, however slow the machine's first fill is (120 s at most) */
async function installsOver(page) {
  let quiet = Date.now();
  for (const end = quiet + 120000; Date.now() < end && Date.now() - quiet < 1200; await sleep(120)) {
    const busy = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).some((r) => r.installing)).catch(() => true);
    if (busy) quiet = Date.now();
  }
}
/* a kept file taken out of every cache (Vary ignored, as the worker matches): true when one was there. First the worker's keeping
   settles (the page's hand-over keeps on for a while after the worker is active, and would keep the file again from the browser's copy) */
const dropKept = async (page, url) => {
  let was = -1;
  for (let same = 0, i = 0; same < 3 && i < 100; i++, await sleep(400)) {
    const n = await page.evaluate(async () => { let c = 0; for (const k of await caches.keys()) c += (await (await caches.open(k)).keys()).length; return c; });
    same = n === was ? same + 1 : 0;
    was = n;
  }
  return dropNow(page, url);
};
const dropNow = (page, url) => page.evaluate(async (u) => { let gone = false; for (const k of await caches.keys()) gone = (await (await caches.open(k)).delete(u, { ignoreVary: true })) || gone; return gone; }, url);
/* what the deploy at `version` names: the page's tags and the game half's list (boot.js preloads it), each at the version, less the brake */
const namedAt = async (version) => {
  const html = stampFile('play.html', await readFile(join(ROOT, 'play.html'), 'utf8'), version);
  const tags = [...new Set([...html.matchAll(/\b(?:href|src)="([^"]+\?v=[^"]+)"/g)].map((m) => m[1]))].filter((u) => !/^https?:/.test(u) && u.endsWith('?v=' + version));
  const list = [...(await readFile(join(ROOT, GAME_LIST), 'utf8')).matchAll(/'(src\/[^']+\.js)'/g)].map((m) => m[1] + '?v=' + version);
  return tags.concat(list, GAME_LIST + '?v=' + version).filter((u) => !u.startsWith(BRAKE.slice(1)));
};
const keptEveryFile = async (st, version) => {
  const want = await namedAt(version);
  return { want, missing: want.filter((u) => !st.kept.includes(u)) };
};

/* ── THE RULES: each its own context (its own HTTP cache, workers and storage). ── */
const RULES = {
  async 'RL-1'(open) {
    const { page, s } = await open({ on: false });
    await s.visit(page);
    await page.waitForLoadState('load');
    await sleep(800);
    const st = await stateOf(page);
    if (st.regs.length || st.keys.length) return 'another origin got a worker or a cache: ' + JSON.stringify([st.regs, st.keys]);
    if (s.log.some((r) => r.path === '/sw.js')) return 'sw.js was asked for on another origin';
    return true;
  },
  async 'RL-2'(open) {
    const { page, s } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker after the first visit';
    const st0 = await stateOf(page);
    if (st0.keys.join() !== 'hearthrise-' + REAL) return 'the cache is not named for the version: ' + st0.keys.join();
    /* what the page loaded before the worker took it over, from its own list: the Hearth picture behind the sign-in card */
    const backdrop = BACKDROP + '?v=' + REAL;
    if (!s.log.some((r) => r.path === '/' + BACKDROP && r.q === 'v=' + REAL)) return 'the sign-in screen never asked for its Hearth picture: this rule measures nothing';
    const handed = await until(page, (u) => caches.keys().then(async (ks) => { for (const k of ks) if (await (await caches.open(k)).match('/' + u, { ignoreVary: true })) return true; return false; }), backdrop, 10000);
    if (!handed) return 'what the page loaded before the worker took it over (' + backdrop + ') was not kept';
    const st = await stateOf(page);
    const { want, missing } = await keptEveryFile(st, REAL);
    if (want.length < 300) return 'the page and the game list name only ' + want.length + ' files: this rule measures nothing';
    if (missing.length) return missing.length + ' files the page names are not kept: ' + missing.slice(0, 3).join(', ');
    if (st.kept.some((u) => /\.html/.test(u))) return 'a page\'s HTML was kept';
    if (st.kept.includes(BRAKE.slice(1) + '?v=' + REAL)) return 'the brake was kept';
    if (!st.controlled) return 'the page is not controlled once the worker is active';
    const counts = {};
    for (const r of versioned(s.log)) if (r.status === 200) counts[r.path] = (counts[r.path] || 0) + 1;
    const twice = Object.keys(counts).filter((k) => counts[k] > 1);
    return !twice.length || 'the fill downloaded again: ' + twice.slice(0, 3).join(', ');
  },
  async 'RL-3'(open) {
    const { page, s, errors } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker after the first visit';
    await page.waitForLoadState('networkidle').catch(() => {});
    const asked = [];
    await page.addInitScript(() => {
      performance.setResourceTimingBufferSize(2000);   // the browser keeps 250 by default, and pictures that came first pushed the scripts RL-3 counts out of the record
      window.__bar = 0;
      new MutationObserver(() => { const f = document.querySelector('.boot-shell-fill'); if (f) window.__bar = Math.max(window.__bar, parseInt(f.style.width, 10) || 0); })
        .observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
    });
    for (let i = 0; i < 2; i++) {
      await expiry();
      const from = s.log.length;
      if (!(await s.visit(page))) return 'visit ' + (i + 2) + ' never reached the form';
      await page.waitForLoadState('load');
      await sleep(300);
      asked.push(s.log.slice(from));
    }
    const last = asked[1];
    const files = versioned(last).filter((r) => r.path !== BRAKE);
    if (files.length) return 'the return asked the server for ' + files.length + ' versioned files: ' + names(files);
    if (last.filter((r) => r.path === '/play.html' && r.dest === 'document').length !== 1) return 'the page\'s HTML did not come from the server exactly once: ' + last.filter((r) => r.path === '/play.html').length;
    if (last.filter((r) => r.path === BRAKE).length !== 1) return 'the brake was not asked of the server: it must never hang on the worker';
    /* the game half fills behind the form: 300 ms was enough here, 429 of them had come on a busy machine (full run 51891152351) */
    const scripts = () => page.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.workerStart > 0 && /\.js\?v=/.test(e.name)).length);
    let viaWorker = 0;
    for (let k = 0; k < 40 && (viaWorker = await scripts()) < 500; k++) await sleep(250);
    if (viaWorker < 500) return 'only ' + viaWorker + ' scripts came through the worker';
    const bar = await page.evaluate(() => window.__bar);
    if (!(bar > 0)) return 'the loading bar did not move with the worker answering: ' + bar;
    return !errors.length || 'console errors on a return: ' + errors[0];
  },
  async 'RL-4'(open) {
    for (const router of [true, false]) {
      /* the page's own CSP would refuse the other host before the worker saw the request: this rule is about the worker */
      const { page, s, other } = await open({ noCsp: true, workerPrefix: router ? '' : 'delete InstallEvent.prototype.addRoutes;\n',
        extra: { 'probe.js': '// a file the browser\'s own cache never answers for', 'src/vendor/probe-1.0.0.js': '// a vendor bundle' } });
      await s.visit(page);
      if (!(await workerAt(page, REAL))) return 'no worker (router ' + router + ')';
      const count = () => s.log.filter((r) => r.path === '/probe.js').length;
      /* a pause between the two: time for a file kept by mistake to be there for the second one to find */
      const twice = ([u, i]) => page.evaluate(async ([url, init]) => { await (await fetch(url, init)).text(); await new Promise((k) => setTimeout(k, 400)); await (await fetch(url, init)).text(); }, [u, i]);
      /* the control: at this version it is asked for once, then kept, so the two-of-two below are the worker standing aside */
      const here = '/probe.js?v=' + REAL;
      await page.evaluate(async (url) => { await (await fetch(url)).text(); }, here);
      if (!(await until(page, (url) => caches.match(url).then((r) => !!r), here, 10000))) return 'the control (router ' + router + '): a versioned file was not kept';
      await page.evaluate(async (url) => { await (await fetch(url)).text(); }, here);
      if (count() !== 1) return 'the control (router ' + router + '): a versioned file was asked for ' + count() + ' times, not once';
      /* a third-party bundle named by its own version (src/vendor/, the telemetry SDKs) is kept with no query, and only with none */
      const vendor = '/src/vendor/probe-1.0.0.js';
      const vendorAsked = () => s.log.filter((r) => r.path === vendor).length;
      await page.evaluate(async (url) => { await (await fetch(url)).text(); }, vendor);
      if (!(await until(page, (url) => caches.match(url).then((r) => !!r), vendor, 10000))) return 'a vendor bundle (router ' + router + ') was not kept';
      await page.evaluate(async (url) => { await (await fetch(url)).text(); await (await fetch(url + '?n=1')).text(); await (await fetch(url + '?n=1')).text(); }, vendor);
      if (vendorAsked() !== 3) return 'a vendor bundle (router ' + router + ') reached the server ' + vendorAsked() + ' times, want 3 (once bare, twice with a query)';
      const leaves = [['no version', '/probe.js?n=1', {}], ['another version', '/probe.js?v=1.1.1', {}], ['a POST', here, { method: 'POST' }],
        ['a fresh copy', here, { cache: 'no-store' }], ['part of a file', here, { headers: { Range: 'bytes=0-9' } }]];
      for (const [what, url, init] of leaves) {
        const was = count();
        await twice([url, init]);
        if (count() - was !== 2) return what + ' (router ' + router + ') reached the server ' + (count() - was) + ' of 2 times';
      }
      /* another host, at this version */
      const url = other.base + '/x.js?v=' + REAL;
      await twice([url, {}]);
      if (other.seen.length !== 2) return 'another host (router ' + router + ') was asked ' + other.seen.length + ' of 2 times';
      /* a page's HTML, even at the version */
      const docs = () => s.log.filter((r) => r.path === '/play.html' && r.dest === 'document' && r.q === 'v=' + REAL).length;
      for (let i = 0; i < 2; i++) { await expiry(); await page.goto(s.base + '/play.html?v=' + REAL, { waitUntil: 'commit' }); await page.waitForSelector(FORM, { timeout: 30000 }).catch(() => {}); }
      if (docs() !== 2) return 'a page at a version query (router ' + router + ') reached the server ' + docs() + ' of 2 times';
      const st = await stateOf(page);
      const wrong = st.kept.filter((u) => /\.html|v=1\.1\.1|\?n=1|^http/.test(u));
      if (!st.kept.includes(here.slice(1))) return 'the control was not kept (router ' + router + ')';
      if (wrong.length) return 'kept what is not its business (router ' + router + '): ' + wrong.join(', ');
      await s.close(); await other.close();
    }
    return true;
  },
  async 'RL-5'(open) {
    const { page, s, errors } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker before the flip';
    s.version = NEXT;
    s.deploy = DEPLOY_2;
    await expiry();
    const from = s.log.length;
    if (!(await s.visit(page))) return 'the new release never reached the form';
    if (!(await workerAt(page, NEXT))) return 'the new worker did not take over: ' + JSON.stringify((await stateOf(page)).regs);
    const flip = s.log.slice(from);
    const oldAsked = versioned(flip).filter((r) => r.q === 'v=' + REAL);
    if (oldAsked.length) return 'the new page asked for old files: ' + names(oldAsked);
    if (flip.filter((r) => r.path === '/play.html' && r.dest === 'document').length !== 1) return 'the flip reloaded the page';
    const tags = await page.evaluate(() => Array.from(document.querySelectorAll('script[src*="?v="], link[href*="?v="]')).map((t) => (t.src || t.href)));
    if (!tags.length || tags.some((t) => !t.endsWith('?v=' + NEXT))) return 'a tag of the page is not at the new version';
    const code = await page.evaluate((v) => fetch('/src/build-info.js?v=' + v).then((r) => r.text()), NEXT);
    if (!code.includes("'" + NEXT + "'")) return 'old bytes under the new version';
    const running = await page.evaluate((v) => import('/src/build-info.js?v=' + v).then((m) => m.BUILD.version), NEXT);
    if (running !== NEXT) return 'the page runs ' + running;
    const gone = await until(page, (want) => caches.keys().then((k) => k.join() === want), 'hearthrise-' + NEXT, 10000);
    if (!gone) return 'the old cache did not go: ' + (await stateOf(page)).keys.join();
    const st = await stateOf(page);
    const { missing } = await keptEveryFile(st, NEXT);
    if (missing.length) return 'the new cache lacks ' + missing.length + ' files: ' + missing.slice(0, 3).join(', ');
    if (st.purged) return 'the flip went through the brake';
    await expiry();
    const back = s.log.length;
    if (!(await s.visit(page))) return 'the return after the flip never reached the form';
    await page.waitForLoadState('load');
    await sleep(300);
    const files = versioned(s.log.slice(back)).filter((r) => r.path !== BRAKE);
    if (files.length) return 'the return after the flip asked for ' + files.length + ' files: ' + names(files);
    return !errors.length || 'console errors around the flip: ' + errors[0];
  },
  /* 2026-12-22: a phone player came back twice to a build three days old. A restored tab's HTML is drawn without asking the site however old it is
     (navigation type back_forward), it names the old files, and the old worker still holds every one of them. Back draws the same stored page. */
  async 'RL-14'(open) {
    const { page, s, errors } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker before the release';
    await page.goto('about:blank');
    s.version = NEXT;
    s.deploy = DEPLOY_2;
    await expiry();
    const docs = () => s.log.filter((r) => r.path === '/play.html' && r.dest === 'document').length;
    const was = docs();
    await page.goBack({ waitUntil: 'commit' });
    const at = await until(page, (v) => { const t = document.querySelector('script[src*="?v="], link[href*="?v="]'); return t && (t.src || t.href).endsWith('?v=' + v) && document.querySelector('form[data-auth="sign-in"], [data-id-screen="sign-in"] form') ? performance.getEntriesByType('navigation')[0].type : null; }, NEXT, 20000);
    if (!at) return 'the stored page stayed on ' + REAL + ' (asked the site for the page ' + (docs() - was) + ' times)';
    if (at !== 'reload' || docs() - was !== 1) return 'this rule measures nothing: the page came back by ' + at + ', asked for ' + (docs() - was) + ' times, not from the browser\'s store';
    if (!(await workerAt(page, NEXT))) return 'the new worker did not take over';
    await sleep(1500);
    if (docs() - was !== 1) return 'the page went on reloading: ' + (docs() - was);
    return !errors.length || 'console errors on the way: ' + errors[0];
  },
  async 'RL-6'(open) {
    const { page, s, ctx } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker before the reset';
    await expiry();
    const from = s.log.length;
    await page.goto(s.base + '/play.html?reset-sw=1', { waitUntil: 'commit' });
    const clean = await until(page, () => !/reset-sw/.test(location.search) && !!document.querySelector('form[data-auth="sign-in"], [data-id-screen="sign-in"] form'));
    if (!clean) return 'the reset did not land on a clean page: ' + page.url();
    await sleep(600);
    let st = await stateOf(page);
    if (st.regs.length || st.keys.length) return 'the reset left: ' + JSON.stringify([st.regs, st.keys]);
    if (st.purged !== '1') return 'the once-only flag is not set';
    if (s.log.slice(from).filter((r) => r.path === '/play.html' && r.dest === 'document').length !== 2) return 'the reset did not reload exactly once';
    await expiry();
    await s.visit(page);
    await page.waitForLoadState('load');
    await sleep(600);
    st = await stateOf(page);
    if (st.regs.length || st.keys.length) return 'the wiped tab got a worker again: ' + JSON.stringify(st.regs);
    const tab = await ctx.newPage();
    await s.visit(tab);
    if (!(await workerAt(tab, REAL))) return 'a new tab did not register again';
    return true;
  },
  async 'RL-7'(open) {
    const cases = [
      ['a stranger\'s worker', (page) => page.evaluate(() => navigator.serviceWorker.register('/stranger.js', { scope: '/x/' }).then(() => true))],
      ['the old shape of ours, no version', (page) => page.evaluate(() => navigator.serviceWorker.register('/sw.js', { scope: '/y/' }).then(() => true))],
      ['the old client\'s cache', (page) => page.evaluate(() => caches.open('hearthbound-500').then(() => true))],
      ['a build-number cache', (page) => page.evaluate(() => caches.open('hearthrise-b500').then(() => true))],
    ];
    for (const [what, plant] of cases) {
      const { page, s } = await open({ extra: { 'stranger.js': '// a stranger', 'sw.js': '// the old one' }, on: false });
      await s.visit(page);
      /* planted through the page with the worker off, so the registration below is the only one */
      await plant(page);
      s.on = true;
      s.extra = { 'stranger.js': '// a stranger' };
      await expiry();
      await page.goto(s.base + '/play.html', { waitUntil: 'commit' });
      if ((await wipedAt(page, REAL)) !== 'wiped') return what + ' was not wiped';
      await sleep(400);
      const st = await stateOf(page);
      if (st.regs.length || st.keys.length) return what + ' left: ' + JSON.stringify([st.regs, st.keys]);
      await s.close();
    }
    return true;
  },
  async 'RL-8'(open) {
    const { page, s } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker before the brake';
    s.version = NEXT;
    s.deploy = DEPLOY_2;
    s.brakeOff = true;
    await expiry();
    await page.goto(s.base + '/play.html', { waitUntil: 'commit' });
    if ((await wipedAt(page, NEXT)) !== 'wiped') return 'the brake did not reach the player';
    await page.waitForLoadState('load');
    await sleep(600);
    const st = await stateOf(page);
    if (st.regs.length || st.keys.length) return 'after the brake: ' + JSON.stringify([st.regs, st.keys]);
    /* a player who never held it gets none either */
    const tab = await open({ brakeOff: true });
    await tab.s.visit(tab.page);
    await tab.page.waitForLoadState('load');
    await sleep(600);
    const fresh = await stateOf(tab.page);
    return !fresh.regs.length || 'the brake still lets a new player register';
  },
  async 'RL-9'(open) {
    const breaks = [
      ['storage that refuses', "self.addEventListener('activate', () => { setTimeout(() => { Cache.prototype.match = () => Promise.reject(new Error('planted')); }, 0); });\n"],
      ['storage that never answers', "self.addEventListener('activate', () => { setTimeout(() => { Cache.prototype.match = () => new Promise(() => {}); }, 0); });\n"],
    ];
    breaks.push(['storage that never answers, in the new interface', breaks[1][1], '?ui=iron']);
    for (const [what, workerPrefix, look] of breaks) {
      const { page, s } = await open({ workerPrefix });
      await s.visit(page);
      if (!(await workerAt(page, REAL))) return what + ': no worker';
      await expiry();
      const from = s.log.length, at = Date.now();
      if (!(await s.visit(page, look))) return what + ': no sign-in form, the page is blank';
      /* the wait is paid once: a load is rounds deep, and the new interface's sign-in was blank for over 45 s with one wait a round (2026-12-23) */
      if (Date.now() - at > 30000) return what + ': the sign-in form took ' + Math.round((Date.now() - at) / 1000) + ' s';
      if (!versioned(s.log.slice(from)).filter((r) => r.path !== BRAKE).length) return what + ': nothing went to the network, so this measured nothing';
      await s.close();
    }
    const { page, s } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker';
    /* an error status is never kept */
    const nope = 'nope.js?v=' + REAL;
    await page.evaluate(async (u) => { await fetch('/' + u); await fetch('/' + u); }, nope);
    if (s.log.filter((r) => r.path === '/nope.js').length !== 2) return 'a 404 was answered from the cache';
    if ((await stateOf(page)).kept.includes(nope)) return 'a 404 was kept';
    /* one 503 on a file of the first screen, not in the cache: the page's own retry brings it back, and the good copy is what is kept */
    const file = '/src/app/new-version.js';
    const key = file.slice(1) + '?v=' + REAL;
    if (!(await dropKept(page, '/' + key))) return 'the file to fail was not kept to begin with: this measured nothing';
    s.failing.set(file, 1);
    await expiry();
    await page.goto(s.base + '/play.html', { waitUntil: 'commit' });
    const up = await until(page, () => !!document.querySelector('form[data-auth="sign-in"], [data-id-screen="sign-in"] form'));
    if (!up) return 'one 503 under the worker stopped the page';
    const healed = await until(page, async (u) => { for (const k of await caches.keys()) { const r = await caches.open(k).then((c) => c.match('/' + u)); if (r && r.status === 200 && (await r.text()).includes('mountNewVersion')) return true; } return false; }, key, 10000);
    return !!healed || 'the good copy of a file that failed once was not kept';
  },
  async 'RL-10'(open) {
    const { page, s } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker';
    const file = '/src/app/new-version.js';
    if (!(await dropKept(page, file + '?v=' + REAL))) return 'the file to fail was not kept to begin with: this measured nothing';
    s.failing.set(file, 99);
    await expiry();
    await page.goto(s.base + '/play.html', { waitUntil: 'commit' });
    const press = await until(page, () => !!document.querySelector('.boot-shell-again'), null, 40000);
    if (!press) return 'a file that always fails never reached the Reload press: ' + JSON.stringify(await page.evaluate(() => ({ line: (document.querySelector('.boot-shell-line') || {}).textContent,
      form: !!document.querySelector('form[data-auth="sign-in"], [data-id-screen="sign-in"] form'), docs: performance.getEntriesByType('navigation').length })).catch((e) => String(e))) + ', asked '
      + JSON.stringify(s.log.filter((r) => r.path === file).map((r) => [r.status, r.dest, r.q]));
    s.failing.delete(file);
    await page.click('.boot-shell-again');
    const clean = await until(page, () => !/reset-sw/.test(location.search) && !!document.querySelector('form[data-auth="sign-in"], [data-id-screen="sign-in"] form'));
    if (!clean) return 'the press did not bring the page back';
    await sleep(500);
    const st = await stateOf(page);
    return (!st.regs.length && !st.keys.length) || 'the press left: ' + JSON.stringify([st.regs, st.keys]);
  },
  async 'RL-11'(open) {
    const { page, s } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker';
    const leaf = '/src/styles/app.css';
    const key = leaf.slice(1) + '?v=' + NEXT;
    s.version = NEXT;
    s.deploy = DEPLOY_2;
    s.oldBytes.add(leaf);
    await expiry();
    await s.visit(page);
    if (!(await workerAt(page, NEXT))) return 'no worker at the new version';
    const st = await stateOf(page);
    if (st.kept.includes(key)) return 'a file stamped by an older deploy was kept under the new version';
    if (st.kept.length < 300) return 'only ' + st.kept.length + ' files were kept: this measured nothing';
    s.oldBytes.delete(leaf);
    await expiry();
    await s.visit(page);
    const kept = await until(page, (u) => caches.keys().then(async (ks) => { for (const k of ks) { const r = await caches.open(k).then((c) => c.match('/' + u)); if (r) return true; } return false; }), key, 10000);
    return !!kept || 'the right bytes were not kept once they answered';
  },
  async 'RL-12'(open) {
    const { page, s } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker';
    s.version = NEXT;
    s.deploy = DEPLOY_2;
    s.workerPageAt = REAL;
    s.pageNoStore = true;   // or the worker reads the page's own copy from the browser's cache
    await expiry();
    if (!(await s.visit(page))) return 'the page itself did not load';
    await page.waitForLoadState('load');
    await installsOver(page);
    let st = await stateOf(page);
    if (st.regs.some((u) => u.endsWith('?v=' + NEXT))) return 'a worker took over though its page names another version';
    if (!st.keys.includes('hearthrise-' + REAL)) return 'the old cache went before anything replaced it: ' + st.keys.join();
    s.workerPageAt = null;
    await expiry();
    await s.visit(page);
    if (!(await workerAt(page, NEXT))) return 'the next load did not register again';
    st = await stateOf(page);
    return st.kept.length >= 300 || 'the second go kept only ' + st.kept.length;
  },
  async 'RL-13'(open) {
    const { page, s } = await open();
    await s.visit(page);
    if (!(await workerAt(page, REAL))) return 'no worker';
    await page.goto(s.base + '/index.html', { waitUntil: 'load' });
    await sleep(500);
    const st = await stateOf(page);
    if (st.controlled) return 'the notice page is controlled by the worker';
    if (!st.regs.length || st.purged) return 'the notice page wiped the worker';
    await page.goto(s.base + '/play.html', { waitUntil: 'commit' });
    if (!(await page.waitForSelector(FORM, { timeout: 30000 }).then(() => true, () => false))) return 'back to the game: no form';
    return (await stateOf(page)).controlled || 'the game is not controlled';
  },
};

async function checks(overrides, only) {
  const fails = [];
  for (const id of Object.keys(RULES)) {
    if (only && !only.includes(id)) continue;
    const browser = await leaseBrowser(chromium, { headless: true, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
    const opened = [];
    const open = async (o = {}) => {
      const s = Object.assign(await site(overrides), o);
      const other = { seen: [] };
      const os = createServer((req, res) => { other.seen.push(req.url); res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store', 'Content-Type': 'text/javascript' }).end('// another host'); });
      await new Promise((k) => os.listen(0, '127.0.0.1', k));
      other.base = 'http://127.0.0.1:' + os.address().port;
      other.close = () => new Promise((k) => { os.close(k); os.closeAllConnections(); });
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      /* the sign-in screen asks whether the servers are up (src/app/iron/servers.js). Answered in the page: a routed request turns the browser's store off,
         and the store is what this test reads. Every other call to them is still refused */
      await ctx.addInitScript(() => { const ask = window.fetch; window.fetch = (u, ...o) => (/\.supabase\.co\/auth\/v1\/health/.test(String((u && u.url) || u)) ? Promise.resolve(new Response('{}')) : ask.call(window, u, ...o)); });
      const page = await ctx.newPage();
      const errors = [];
      /* Supabase's, Sentry's and PostHog's hosts do not resolve here: that is the setup, not a page fault */
      page.on('console', (m) => { if (m.type() === 'error' && !/ERR_NAME_NOT_RESOLVED|ERR_NAME_RESOLUTION|Failed to load resource|Failed to fetch/.test(m.text())) errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
      s.visit = async (p, look = '') => {
        await p.goto(s.base + '/play.html' + look, { waitUntil: 'commit', timeout: 60000 });
        return p.waitForSelector(FORM, { timeout: 45000 }).then(() => true, () => false);
      };
      opened.push({ s, other, ctx });
      return { page, s, other, ctx, errors };
    };
    try {
      const r = await RULES[id](open);
      if (r !== true) fails.push(id + ': ' + r);
    } catch (e) { fails.push(harnessFail(id, e)); }   // a throw is the harness's, never the rule's catch
    for (const o of opened) { await o.ctx.close().catch(() => {}); await o.s.close().catch(() => {}); await o.other.close().catch(() => {}); }
    await browser.close();
  }
  return fails;
}

/* ── THE MUTANTS: the rule in the name is the one that must catch it (it alone runs, so a catch costs seconds). ── */
const MUTANTS = [
  ['any origin gets a worker (RL-1)', KILL_FILE, 'var allowed = WORKER_ON && location.origin === WORKER_ORIGIN;', 'var allowed = WORKER_ON;'],
  ['the install keeps nothing (RL-2)', WORKER_FILE, '    await fill();\n', ''],
  ['the install keeps the page\'s files but not the game half\'s (RL-2)', WORKER_FILE, "  for (const m of list.matchAll(/['\"](src\\/[^'\"?#]+\\.js)['\"]/g)) urls.push(new URL(m[1] + '?v=' + VERSION, HOME).href);\n", ''],
  ['the page hands the worker nothing it loaded before (RL-2)', KILL_FILE, 'if (atBuild(w) && loaded.length) w.postMessage({ keep: loaded.slice() });', ''],
  ['the page stays uncontrolled on a first visit (RL-2)', WORKER_FILE, '    await self.clients.claim();\n', ''],
  ['a fixed cache name (RL-2)', WORKER_FILE, "const CACHE = 'hearthrise-' + VERSION;", "const CACHE = 'hearthrise-1.0.0';"],
  ['the fill downloads every file again (RL-2)', WORKER_FILE, "await fetch(url, { cache: 'force-cache' })", "await fetch(url, { cache: 'reload' })"],
  ['the cache-first read is gone (RL-3)', WORKER_FILE, '    if (hit) return hit;\n', ''],
  ['the router sends versioned files to the network too (RL-3)', WORKER_FILE, '{ condition: { not: maybeKept() }', '{ condition: maybeKept()'],
  ['vendor bundles are not kept (RL-4)', WORKER_FILE, ' || (url.pathname.startsWith(VENDOR) && !url.search)', ''],
  ['a vendor bundle at any query is kept (RL-4)', WORKER_FILE, 'url.pathname.startsWith(VENDOR) && !url.search', 'url.pathname.startsWith(VENDOR)'],
  ['the worker holds the brake (RL-3)', WORKER_FILE, ' || url.pathname === BRAKE', ''],
  ['the page brakes its own worker on every load (RL-3)', KILL_FILE, 'if (!regs.every(ours)) {', 'if (regs.length) {'],
  ['a page at a version query is answered from the cache (RL-4)', WORKER_FILE, " || req.mode === 'navigate'", ''],
  ['every version is kept (RL-4)', WORKER_FILE, "url.searchParams.get('v') === VERSION", "url.searchParams.has('v')"],
  ['a request for a fresh copy is answered from the cache (RL-4)', WORKER_FILE, "  if (req.cache === 'no-store' || req.cache === 'reload' || req.cache === 'no-cache') return;\n", ''],
  ['part of a file is answered from the cache (RL-4)', WORKER_FILE, " || req.headers.has('range')", ''],
  ['another host is kept (RL-4)', WORKER_FILE, [["url.origin !== self.location.origin || ", ''], [" || res.type !== 'basic'", '']]],
  ['the old cache stays (RL-5)', WORKER_FILE, "if (name !== CACHE && /^(hearthrise|hearthbound)-/.test(name)) await caches.delete(name);", ''],
  ['the new worker waits for every old tab (RL-5)', WORKER_FILE, '    await self.skipWaiting();\n', ''],
  ['every release goes through the brake (RL-5)', KILL_FILE, '!(allowed && OUR_CACHE.test(k))', 'k !== \'hearthrise-\' + BUILD'],
  ['nothing asks for the version at page start (RL-14)', 'src/app/new-version.js', "  if (o.timers !== false) api.check();\n", ''],
  ['the reset no longer wipes (RL-6)', KILL_FILE, "if (manual && !purged) { nuke('manual ?reset-sw=1'); return; }", ''],
  ['the wiped tab registers again (RL-6)', KILL_FILE, 'if (purged) { if (watching) watching.disconnect(); wipe().catch(function () {}); return; }', ''],
  ['a stranger\'s worker survives (RL-7)', KILL_FILE, 'return allowed && !!w && OUR_WORKER.test(w.scriptURL);', 'return true;'],
  ['a stranger\'s cache survives (RL-7)', KILL_FILE, 'if (stale) {', 'if (false) {'],
  ['the brake does nothing (RL-8)', KILL_FILE, 'var allowed = WORKER_ON && location.origin === WORKER_ORIGIN;', 'var allowed = location.origin === WORKER_ORIGIN;'],
  ['storage trouble blanks the page (RL-9)', WORKER_FILE, "catch (e) { /* storage trouble: the network's turn */ }", 'catch (e) { throw e; }'],
  ['a storage that never answers blanks the page (RL-9)', WORKER_FILE, 'return Promise.race([asked, late]).finally(() => clearTimeout(timer));', 'return asked;'],
  ['every round of a load waits for a storage that hangs (RL-9)', WORKER_FILE, 'if (Date.now() >= restUntil) try {', 'try {'],
  ['an error status is kept (RL-9)', WORKER_FILE, "if (res.status !== 200 || res.type !== 'basic' || res.redirected) return;", "if (res.type !== 'basic' || res.redirected) return;"],
  ['a file fetched past the cache is never kept (RL-9)', WORKER_FILE, 'if (missing) event.waitUntil(keep(cache, req, res.clone()).catch(() => {}));', ''],
  ['the press does not start clean (RL-10)', 'src/platform/load-shell.js', "if (worker) win.location.search = (win.location.search ? win.location.search + '&' : '?') + 'reset-sw=1'; else win.location.reload();", 'win.location.reload();'],
  ['old bytes are kept (RL-11)', WORKER_FILE, '  if (wrote < (await releaseStamp(cache)) - DEPLOY_SPREAD_MS) return;\n', ''],
  ['a worker takes over with a page at another version (RL-12)', WORKER_FILE, "  if (!urls.some(at)) throw new Error('the page names no file at ' + VERSION);\n", ''],
  ['the worker controls the whole site (RL-13)', KILL_FILE, ", { scope: 'play.html' }", ''],
];

async function main() {
  const onlyAt = process.argv.indexOf('--only');   // rule ids or a mutant's name fragment: a local re-check
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null, onlyAt >= 0 ? process.argv[onlyAt + 1].split(',') : null);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'return-load: ' + fails.length + ' rule(s) RED' : 'return-load: every rule holds (' + Object.keys(RULES).length + ' rules)');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await checks(null);
  if (clean.length) { console.log('  ✗ clean control RED: ' + clean.join('; ')); process.exit(1); }
  console.log('  ✓ clean control green');
  const chosen = MUTANTS.filter((m) => onlyAt < 0 || m[0].includes(process.argv[onlyAt + 1]));
  let bad = 0;
  for (const [name, file, from, to] of chosen) {
    let text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    const pairs = Array.isArray(from) ? from : [[from, to]];
    const missing = pairs.find(([a]) => !text.includes(a));
    if (missing) { console.log('  ✗ ' + name + ' — anchor not found in ' + file); bad++; continue; }
    for (const [a, b] of pairs) text = text.replace(a, b);
    const rule = /\((RL-\d+)\)/.exec(name)[1];
    /* CAUGHT BY ITS NAMED RULE, NEVER BY A CRASH (tests/_mutant-verdict.mjs): a plant that does not parse, a throw out of the run, or a
       rule line that only says it threw is HARNESS, and a red from another rule than the one the mutant names is not its catch */
    const v = await judgePlanted({ [file]: text }, () => checks({ [file]: text }, [rule]));
    if (v.kind === 'caught' && v.rule === rule) console.log('  ✓ ' + name + ' — caught by ' + v.rule);
    else { console.log('  ✗ ' + name + ' — ' + (v.kind === 'harness' ? 'HARNESS: ' + v.why : v.kind === 'caught' ? 'red on ' + v.rule + ', not ' + rule : 'NOT caught')); bad++; }
  }
  console.log(bad ? 'return-load --mutate: ' + bad + ' escaped' : 'return-load --mutate: ' + chosen.length + '/' + chosen.length + ' mutants caught');
  process.exit(bad ? 1 : 0);
}
main();
