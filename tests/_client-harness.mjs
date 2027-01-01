#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/_client-harness.mjs — THE STUBBED SERVER THE CLIENT PAGE RUNNERS SHARE.
//
// Not a guard: tests/client-boot.mjs and tests/hunt-screen.mjs import it.
//   serve(overrides)  a static server over the repo root, serving each module and
//                     page as the site build stamps it; `overrides` maps a
//                     repo-relative path to replacement text (a planted mutant)
//   SDK_STUB          the fake supabase-js (auth in the storage the client
//                     hands it, channels a test can push frames into)
//   UID               the stub user's id
//   waitWin(page, id, ms)  THE way a page test waits for a window: built AND past a
//                     door's loading line (src/shell/window-door.js); winDrawn is its
//                     in-page predicate. tests/door-aware-waits.mjs refuses a bare
//                     built wait anywhere else.
// mutant-anchors: none — a helper, not a guard
// ════════════════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { statSync } from 'node:fs';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBuild, stampFile, stampKind } from '../tools/lib/version-stamp.mjs';
import { narrowSheet, narrowable } from '../tools/lib/css-narrow.mjs';
import { testStatus } from '../tools/site-status.mjs';

/* A window behind a door (src/shell/window-door.js) is marked built while it still shows its Loading line, so "built" alone
   is not "drawn". Self-contained: Playwright ships it into the page. */
export const winDrawn = (w) => !!document.querySelector('[data-hs-win="' + w + '"]:not(.is-leaving) [data-hs-built]')
  && !document.querySelector('[data-hs-win="' + w + '"]:not(.is-leaving) [data-hs-body] > [data-hs-door]');
export const waitWin = (page, id, ms = 3000) => page.waitForFunction(winDrawn, id, { timeout: ms }).then(() => true, () => false);

export const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
export const UID = '11111111-2222-3333-4444-555555555555';

/** hr_trade_job_quotes' answer over a fixture's trade_jobs: the rows, the last job and the stock, which the section itself does not carry. */
export const quotesAnswer = (tj, at, version) => Object.assign({ ok: true, at, until: new Date(Math.floor(Date.parse(at) / 864e5) * 864e5 + 864e5).toISOString(), version, recipes: tj.recipes, last: tj.last, stock: tj.stock },
  /* the company's real use an hour (1458) and the workstations (1502 hr_work_view), when a case's fixture carries them */
  tj.use ? { use: tj.use } : {}, tj.work ? { work: tj.work } : {});

/* THE JOBS LIST (09-crafting 4.17: the Work window is the town work), as the server holds it, the section's half and the read's: the company's trade
   Levels (`levels`, a trade -> Level; every other trade at 1) and one job the server quotes open, Cook Shrimp (meal_b0) for 10. */
export function tradeJobsFixture(nowIso, levels = {}) {
  const trades = ['mining', 'woodcutting', 'fishing', 'farming', 'cooking', 'smithing', 'woodcrafting', 'runecutting', 'artificing'];
  const quote = { ok: true, count: 10, fee: 0, ends_at: new Date(Date.parse(nowIso) + 4 * 3600000).toISOString() };
  return { trades: Object.fromEntries(trades.map((t) => [t, { xp: 0, level: levels[t] || 1 }])), job: null, last: null, stock: {},
    recipes: [{ id: 'meal_b0', name: 'Cook Shrimp', trade: 'cooking', kind: 'meal', band: 0, face: 'cooked_shrimp', r_level: 1, inputs: { shrimp: 1 }, quote }] };
}

/* The stamp every module is served at: the tree's release, read once. A planted build-info (a newer release on the server)
   moves no stamp, as it moved none when the stamps were written in the source: a page's later imports keep its keys. */
let RELEASE = null;
const release = () => (RELEASE ??= readBuild(ROOT).version);

/* WHAT A PAGE ASKS FOR AGAIN IS ANSWERED FROM MEMORY (2026-12-25). A page start asks for about 1,440 files, and a suite starts one or more a
   planted fault: each was read and stamped anew, a third of this process's work, on the thread that also drives the browser. A file's answer is
   kept with its inode, size and times to the nanosecond, asked of the disk on every request, so an edit on disk is served at once; a planted
   override and status.json never come from here. */
const KEPT = new Map();
const markOf = (f) => { const s = statSync(f, { bigint: true, throwIfNoEntry: false }); return s && s.isFile() ? [s.ino, s.size, s.mtimeNs, s.ctimeNs].join() : null; };

/* `api`: answers what it recognises itself (true when it did), for a test whose server must be real: a request a page leaves
   behind on its way out never reaches Playwright's routes (tests/client-boot.mjs B-18). */
export function serve(overrides, api) {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      try {
        if (api && await api(req, res)) return;
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        let f = normalize(join(ROOT, urlPath === '/' ? '/index.html' : urlPath));
        if (!f.startsWith(ROOT)) { res.writeHead(403).end(); return; }
        const planted = (path) => (path === 'status.json' ? true : !!overrides && overrides[path] !== undefined);
        const relOf = (path) => path.slice(ROOT.length + 1).split('\\').join('/');
        let mark = planted(relOf(f)) ? null : markOf(f);
        const kept = mark && KEPT.get(f);
        if (kept && kept.mark === mark) { res.writeHead(200, kept.head).end(kept.body); return; }
        const info = await stat(f).catch(() => null);
        if (info && info.isDirectory()) { f = join(f, 'index.html'); mark = null; }
        const rel = relOf(f);
        let raw = overrides && overrides[rel] !== undefined ? overrides[rel] : rel === 'status.json' ? testStatus() : await readFile(f);
        /* a page waits for this file however busy the machine, so a run is played in the one interface it asked for (the page's own wait: tests/site-status.mjs SS-6) */
        if (rel === 'src/app/site-notice.js') raw = String(raw).replace('FIRST_WAIT_MS = 2500', 'FIRST_WAIT_MS = 60000');
        /* as the site build writes it (tools/lib/version-stamp.mjs, css-narrow.mjs): every module and page at the release's ?v=, planted mutants too */
        const body = Buffer.from(stampKind(rel) ? stampFile(rel, String(raw), release()) : narrowable(rel) ? narrowSheet(String(raw)) : raw);
        const head = { 'Content-Type': MIME[extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' };
        if (mark && mark === markOf(f)) KEPT.set(f, { mark, head, body });
        res.writeHead(200, head).end(body);
      } catch { res.writeHead(404).end('not found'); }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

/* The fake supabase-js. Its auth keeps the session in opts.auth.storage under opts.auth.storageKey
   (like the real one) plus one `sb-*` copy, so sign-out must clear what the client really leaves. */
export const SDK_STUB = `(function () {
  var UID = '${UID}';
  /* Private broadcast topics only (the game's frames and chat): channels[topic] = { events: { name: cb }, cb (the
     first handler), status (the subscribe callback) }. send(topic, payload, event) delivers one message to that
     event's handler (the first one when no event is named) and answers how many handlers took it; join(topic)
     replays SUBSCRIBED, the way a re-join after a drop reports it. */
  window.__hub = { channels: {},
    send: function (topic, payload, event) { var c = this.channels[topic]; var f = c && ((event && c.events[event]) || (!event && c.cb));
      if (f) f({ payload: payload }); return f ? 1 : 0; },
    join: function (topic) { var c = this.channels[topic]; if (c && c.status) c.status('SUBSCRIBED'); return !!(c && c.status); } };
  window.supabase = { createClient: function (url, key, opts) {
    var st = opts.auth.storage, sk = opts.auth.storageKey, cbs = [];
    function read() { var v = st.getItem(sk); return v ? JSON.parse(v) : null; }
    function fire(ev, s) { setTimeout(function () { cbs.forEach(function (f) { f(ev, s); }); }, 0); }
    if (/type=recovery/.test(location.hash)) {
      var rs = { access_token: 'jwt-recovery', user: { id: UID, email: 'qa@example.test' } };
      st.setItem(sk, JSON.stringify(rs)); fire('PASSWORD_RECOVERY', rs);
    }
    return {
      auth: {
        /* window.__authDown: the auth server out of reach (supabase-js keeps the stored login, answers a retryable error);
           window.__authRefuse: it refuses the stored login (supabase-js forgets it) */
        getSession: function () {
          if (window.__authDown) return Promise.resolve({ data: { session: null }, error: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' } });
          if (window.__authRefuse) { st.removeItem(sk); return Promise.resolve({ data: { session: null }, error: { name: 'AuthApiError', status: 400, message: 'Invalid Refresh Token' } }); }
          /* a stored login past its expiry is renewed, as supabase-js does with its refresh token when the auth server answers */
          var cur = read();
          if (cur && cur.expires_at && cur.expires_at * 1000 < Date.now()) {
            cur = Object.assign({}, cur, { access_token: 'jwt-renewed', expires_at: Math.floor(Date.now() / 1000) + 3600 });
            st.setItem(sk, JSON.stringify(cur)); fire('TOKEN_REFRESHED', cur);
          }
          return Promise.resolve({ data: { session: cur } });
        },
        signInWithPassword: function (c) {
          if (c.password === 'wrong-password') return Promise.resolve({ data: { session: null }, error: { name: 'AuthApiError', status: 400, code: 'invalid_credentials', message: 'Invalid login credentials' } });
          var s = { access_token: 'jwt-' + c.email, user: { id: UID, email: c.email } };
          st.setItem(sk, JSON.stringify(s)); localStorage.setItem('sb-stub-auth-token', '1'); fire('SIGNED_IN', s);
          return Promise.resolve({ data: { session: s }, error: null });
        },
        signUp: function () { return Promise.resolve({ data: {}, error: null }); },
        resetPasswordForEmail: function () { return Promise.resolve({ error: null }); },
        /* window.__authCalls: the changes asked of the login; window.__authSays: the error it answers them with */
        updateUser: function (u) { (window.__authCalls = window.__authCalls || []).push(u); return Promise.resolve({ data: {}, error: window.__authSays || null }); },
        /* window.__refuseRefresh: the server refuses the refresh token (a session that has ended). */
        refreshSession: function () {
          if (window.__refuseRefresh) return Promise.resolve({ data: { session: null, user: null }, error: { name: 'AuthApiError', status: 400, message: 'Invalid Refresh Token' } });
          var s = Object.assign({}, read(), { access_token: 'jwt-refreshed' }); st.setItem(sk, JSON.stringify(s)); fire('TOKEN_REFRESHED', s);
          return Promise.resolve({ data: { session: s }, error: null });
        },
        signOut: function (o) { (window.__authCalls = window.__authCalls || []).push({ out: o && o.scope }); if (o && o.scope === 'others') return Promise.resolve({ error: null }); fire('SIGNED_OUT', null); return Promise.resolve({ error: null }); },
        onAuthStateChange: function (f) { cbs.push(f); return { data: { subscription: { unsubscribe: function () {} } } }; },
      },
      realtime: { setAuth: function () {}, isConnected: function () { return true; } },
      channel: function (topic) {
        var hub = window.__hub;
        var slot = function () { return hub.channels[topic] = hub.channels[topic] || { events: {}, cb: null, status: null }; };
        var ch = { topic: topic, on: function (t, f, cb) {
            var c = slot(); if (f && f.event) c.events[f.event] = cb; if (!c.cb) c.cb = cb; return ch; },
          subscribe: function (cb) { slot().status = cb; setTimeout(function () { cb('SUBSCRIBED'); }, 0); return ch; } };
        return ch;
      },
      removeChannel: function (ch) { (window.__hub.left = window.__hub.left || []).push(ch.topic); delete window.__hub.channels[ch.topic]; },
    };
  } };
})();`;


/** The sign-in form of either interface, for a test that only waits for the page to reach it. */
export const SIGN_IN_FORM = 'form[data-auth="sign-in"], [data-id-screen="sign-in"] form';

/** Sign in on the first screen the page draws: today's form, or the new interface's own (?ui=iron: src/app/iron/account-forms.js), which takes the
 *  place of today's once its code is in, so it is waited for. A phone draws today's whatever the switch says. */
export async function signIn(page, email = 'qa@example.test', password = 'not-a-real-password', timeout = 60000) {
  const form = await (await page.waitForFunction(() => {
    const at = document.documentElement.getAttribute('data-ui') === 'iron' ? '[data-id-screen="sign-in"] form' : 'form[data-auth="sign-in"]';
    return document.querySelector(at) ? at : null;
  }, null, { timeout })).jsonValue();
  await page.fill(form + ' input[name=email]', email);
  await page.fill(form + ' input[name=password]', password);
  await page.click(form + ' button[type=submit]');
}

/** Open the Hunts list's far grounds (hunts.js foldRows: the ones more than 10 Levels above the hero wait behind one line), as a player's press does.
    Nothing to do when none is folded. */
export async function openFar(page) {
  await page.evaluate(() => { const b = document.querySelector('[data-hs-act="far"][aria-expanded="false"]'); if (b) b.click(); });
  await page.waitForFunction(() => !document.querySelector('[data-hs-act="far"][aria-expanded="false"]'), null, { timeout: 4000 }).catch(() => {});
}
