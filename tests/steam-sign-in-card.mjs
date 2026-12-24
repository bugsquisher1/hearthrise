#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════
// tests/steam-sign-in-card.mjs — THE SIGN-IN CARD IS THE EMAIL FORM UNTIL THE SERVER SAYS STEAM IS OPEN, AND STEAM NEVER SIGNS IN BY A GUESS
//   (src/app/steam-door.js, src/app/boot.js showAuth, src/net/steam.js; lane/steam-1217, 2026-12-17; S-370).
//
//   node tests/steam-sign-in-card.mjs            the guard (every arm)
//   node tests/steam-sign-in-card.mjs --mutate   the proof: each planted break, served in place of the file, turns its arm red
//
// mutant-anchors: src/app/steam-door.js src/app/game-half.js src/app/boot.js
// mutant-writes-tree: no — a mutant is served in place of the file (tests/_client-harness.mjs serve), never written to the tree
// ci-step: in-page-63 | Steam sign-in card - the email form is untouched while the server says off, and a Steam account never makes an account by itself
// ci-run: node tests/steam-sign-in-card.mjs
// ci-run: node tools/mutant-gate.mjs node tests/steam-sign-in-card.mjs --mutate
//
// THE MEASURE: the real play.html and the REAL vendored supabase-js in Chromium, with the desktop shell's bridge (window.hrSteam) put there
// as desktop/preload.cjs does, and the project's answers made here. No request leaves the PC.
//   SC-BROWSER  no bridge, or Steam not running: steam-door.js is never fetched, the function never asked, and the email sign-in opens the game
//   SC-DARK     the bridge there, the server saying off, not set up, missing (404), talking nonsense or unreachable: the card's HTML is the
//               browser's to the letter, the one question carries no ticket and no session, and the email sign-in opens the game
//   SC-STEAM    open: the press sends a ticket and nothing that says who the player is, and the answer's session opens the game
//   SC-NEW      a Steam account nobody knows makes nothing by itself: the card says so, and only the second press, with a new ticket, makes one
//   SC-LINK     or the player signs in by email there: linked with that session before the game opens; a refusal is read before it does
//   SC-SAYS     a refusal is the client's own words for the code, never the server's text, and the button works again; no ticket, no question
//   SC-DEMO     the free demo's app: every question says so and the press works the same; closed, the card says the demo has ended and offers no
//               Steam press; the full game's app hearing the same answer is the browser's card.
//               Steam is its only way in: from the first paint no email field, sign-up or reset is on the screen, open, closed, not answering or
//               with Steam not running, and no line sends the player to one
//   SC-SCREENS  only the sign-in screen has the button: create, forgot and a password-reset link have none, and it is back on the way back
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// WHAT IT CANNOT PROVE: the server's half (tests/steam-sign-in.mjs) and the shell's own ticket (`npm run smoke` in desktop/).
// ══════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { leaseBrowser } from './_chrome.mjs';
import { ROOT, UID, serve } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { isMain } from './_is-main.mjs';
import { STEAM_TEXT } from '../src/data/text/steam.js';
import { REFUSAL_WORDS } from '../src/data/refusal-words.js';

const HOST = 'https://nezapsylztqbbwuwembx.supabase.co';
const STEAM_UID = '99999999-2222-3333-4444-555555555555';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const NOW = () => Math.floor(Date.now() / 1000);
const jwt = (sub, how) => b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub, how, exp: NOW() + 3600, aud: 'authenticated', role: 'authenticated' }) + '.c2ln';
const userOf = (id) => ({ id, aud: 'authenticated', role: 'authenticated', email: id === UID ? 'qa@example.test' : '', app_metadata: {}, user_metadata: {}, created_at: '2026-10-01T00:00:00Z' });
const EMAIL_TOKEN = jwt(UID, 'email'), STEAM_TOKEN = jwt(STEAM_UID, 'steam');
const OPEN = { ok: true };
const SESSION = { ok: true, access_token: STEAM_TOKEN, refresh_token: 'rt-steam', expires_in: 3600 };
const BUTTON = 'button[data-steam]';
/* the two interfaces' sign-in: today's, and the new one a computer draws (src/app/iron/account-forms.js), the desktop app's own */
const SKINS = {
  plain: { query: '', card: 'form[data-auth="sign-in"]', whole: 'main.auth', go: 'data-auth-go', of: (m) => 'form[data-auth="' + m + '"]' },
  iron: { query: '?ui=iron', card: '[data-id-screen="sign-in"] form', whole: '[data-id-screen]', go: 'data-id-go', of: (m) => '[data-id-screen="' + m + '"] form' },
};

/** A page over `port`: `steam` is the function's answer by op (a value, a function of the body, or 'down'); `bridge` the shell's. */
async function world(browser, port, { bridge, steam, hash = '', skin = 'plain' } = {}) {
  const K = SKINS[skin], CARD = K.card;
  const w = { K, asks: [], boots: [], files: [], errors: [], order: [] };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
  const page = w.page = await ctx.newPage();
  page.on('pageerror', (e) => w.errors.push(e.message));
  page.on('request', (r) => { if (/steam-door\.js/.test(r.url())) w.files.push(r.url()); });
  if (bridge) await page.addInitScript((b) => {
    let n = 0;
    window.hrSteam = Object.freeze({ available: b.available, ...(b.demo ? { demo: true } : {}), personaName: 'Ana', getAuthTicket: () => (b.noTicket ? Promise.reject(new Error('steam-not-running')) : Promise.resolve('ab12' + String(++n).padStart(4, '0'))) });
  }, bridge);
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.route(HOST + '/**', async (r) => {
    const req = r.request(), url = new URL(req.url());
    const json = (status, body) => r.fulfill({ status, contentType: 'application/json', body: typeof body === 'string' ? body : JSON.stringify(body) }).catch(() => {});
    const bearer = String(req.headers().authorization || '').replace(/^Bearer /, '');
    if (url.pathname === '/functions/v1/steam-sign-in') {
      const body = JSON.parse(req.postData() || '{}');
      w.asks.push({ body, bearer, apikey: req.headers().apikey, region: url.searchParams.get('forceFunctionRegion') });
      w.order.push(body.op);
      let a = steam && steam[body.op] !== undefined ? steam[body.op] : { ok: false, error: 'off' };
      if (typeof a === 'function') a = a(body);
      if (a === 'down') return r.abort().catch(() => {});
      return a.raw !== undefined ? json(a.status || 200, a.raw) : json(a.ok ? 200 : 403, a);
    }
    if (url.pathname === '/auth/v1/user') return json(200, userOf(bearer === STEAM_TOKEN ? STEAM_UID : UID));
    if (url.pathname === '/auth/v1/token') return json(200, { access_token: EMAIL_TOKEN, refresh_token: 'rt-email', token_type: 'bearer', expires_in: 3600, expires_at: NOW() + 3600, user: userOf(UID) });
    if (url.pathname.endsWith('/rpc/hr_boot')) { w.boots.push(bearer); w.order.push('boot'); return json(500, { message: 'that is all this test needs' }); }
    return json(200, { ok: true });
  });
  await pinFonts(page);
  await page.goto('http://127.0.0.1:' + port + '/play.html' + K.query + hash, { waitUntil: 'load', timeout: 60000 });
  const until = async (fn, ms = 20000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise((k) => setTimeout(k, 60))) { try { if (await fn()) return true; } catch (e) { /* drawn again */ } } return false; };
  w.until = until;
  w.card = () => page.evaluate((q) => { const m = document.querySelector(q); return m ? m.innerHTML : null; }, K.whole);
  w.words = () => page.evaluate((q) => { const s = document.querySelector(q + ' form'); return s ? s.innerText : ''; }, K.whole);
  w.drawn = () => until(() => page.evaluate((c) => !!document.querySelector(c), CARD));
  w.button = (op) => until(() => page.evaluate(([b, o]) => { const el = document.querySelector(b); return !!el && !el.disabled && el.dataset.steam === o; }, [BUTTON, op]));
  w.press = () => page.click(BUTTON, { timeout: 20000 });
  w.email = async () => { await page.fill('input[name="email"]', 'qa@example.test'); await page.fill('input[name="password"]', 'Lantern-Road-44'); await page.click(CARD + ' button[type="submit"]', { timeout: 20000 }); };
  w.asked = (n) => until(() => w.asks.length >= n);
  w.booted = (token) => until(() => w.boots.includes(token));
  w.close = () => ctx.close();
  return w;
}

let browserCard = {};   // the card a browser draws, once a served tree and interface (SC-DARK's measure)
const settled = async (w) => { await w.until(() => w.page.evaluate(() => !document.querySelector('.boot-shell') && document.fonts.status === 'loaded')); return w.card(); };
async function cardOfBrowser(open) {
  if (browserCard[open.skin]) return browserCard[open.skin];
  const w = await open({});
  if (!(await w.drawn())) throw new Error('HARNESS no sign-in card in a browser: ' + w.errors.join(' | '));
  browserCard[open.skin] = await settled(w);
  await w.close();
  return browserCard[open.skin];
}

const ARMS = {
  async 'SC-BROWSER'(open, no) {
    for (const [what, bridge] of [['a browser', undefined], ['Steam not running', { available: false }]]) {
      const w = await open({ bridge, steam: { status: OPEN } });
      if (!(await w.drawn())) no(what + ': no sign-in card');
      await w.page.waitForTimeout(1500);   // the game half is in and a wrong ask would have gone
      if (w.files.length || w.asks.length) no(what + ': fetched ' + w.files.length + ' Steam file(s) and asked the function ' + w.asks.length + ' time(s)');
      await w.email();
      if (!(await w.booted(EMAIL_TOKEN))) no(what + ': the email sign-in did not open the game');
      if (w.errors.length) no(what + ': ' + w.errors[0]);
      await w.close();
    }
  },
  async 'SC-DARK'(open, no) {
    const want = await cardOfBrowser(open);
    const answers = [['off', { ok: false, error: 'off' }], ['not set up', { ok: false, error: 'not_configured' }], ['no such function', { raw: '{"code":"NOT_FOUND"}', status: 404 }],
      ['nonsense', { raw: '<html>oops</html>' }], ['an answer that is only truthy', { raw: '{"ok":"yes"}' }], ['unreachable', 'down']];
    for (const [what, status] of answers) {
      const w = await open({ bridge: { available: true }, steam: { status } });
      if (!(await w.asked(1))) no(what + ': the server was never asked');
      await w.page.waitForTimeout(400);
      const got = await settled(w);
      if (got !== want) no(what + ': the card is not the browser\'s');
      const a = w.asks[0] || {};
      if (w.asks.length !== 1 || JSON.stringify(a.body) !== '{"op":"status"}' || a.bearer || !/^sb_publishable_/.test(a.apikey || '') || a.region !== 'us-west-2') no(what + ': asked ' + JSON.stringify(w.asks.map((x) => x.body)) + (a.bearer ? ' with a session' : ''));
      await w.email();
      if (!(await w.booted(EMAIL_TOKEN))) no(what + ': the email sign-in did not open the game');
      if (w.asks.length !== 1) no(what + ': the email sign-in asked the Steam function');
      if (w.errors.length) no(what + ': ' + w.errors[0]);
      await w.close();
    }
  },
  async 'SC-STEAM'(open, no) {
    const w = await open({ bridge: { available: true }, steam: { status: OPEN, 'sign-in': SESSION } });
    if (!(await w.button('sign-in'))) { no('no Steam button though the server says open'); return; }
    if (!(await w.words()).includes(STEAM_TEXT.sign_in)) no('the button says ' + (await w.words()));
    await w.press();
    if (!(await w.booted(STEAM_TOKEN))) no('the game did not open on the session Steam\'s sign-in answered');
    const a = w.asks[1] || { body: {} };
    if (JSON.stringify(Object.keys(a.body).sort()) !== '["op","ticket"]' || a.body.op !== 'sign-in' || !/^[0-9a-f]+$/.test(a.body.ticket || '')) no('the press sent ' + JSON.stringify(a.body));
    if (w.errors.length) no(w.errors[0]);
    await w.close();
  },
  async 'SC-NEW'(open, no) {
    const w = await open({ bridge: { available: true }, steam: { status: OPEN, 'sign-in': { ok: false, error: 'unlinked' }, create: { ...SESSION, created: true } } });
    if (!(await w.button('sign-in'))) { no('no Steam button'); return; }
    await w.press();
    if (!(await w.button('create'))) no('an unknown Steam account was not offered a new account');
    const words = await w.words();
    for (const part of [STEAM_TEXT.unlinked, STEAM_TEXT.create, STEAM_TEXT.agree]) if (!words.includes(part)) no('the card does not say ' + part);
    await w.page.waitForTimeout(600);
    if (w.asks.some((a) => a.body.op === 'create') || w.boots.length) { no('an account was made without a press'); return; }
    await w.press();
    if (!(await w.booted(STEAM_TOKEN))) no('the new account did not open the game');
    const t = w.asks.filter((a) => a.body.ticket).map((a) => a.body.ticket);
    if (new Set(t).size !== 2) no('the two presses sent ' + JSON.stringify(t) + ': a ticket works once');
    await w.close();
  },
  async 'SC-LINK'(open, no) {
    for (const [what, link, refused] of [['linked', { ok: true, linked: true }, false], ['taken', { ok: false, error: 'steam_taken' }, true]]) {
      const w = await open({ bridge: { available: true }, steam: { status: OPEN, 'sign-in': { ok: false, error: 'unlinked' }, link } });
      if (!(await w.button('sign-in'))) { no('no Steam button'); return; }
      await w.press();
      if (!(await w.button('create'))) no('an unknown Steam account was not told so');
      await w.email();
      if (!(await w.until(() => w.asks.some((a) => a.body.op === 'link')))) { no(what + ': signing in by email did not link Steam'); await w.close(); continue; }
      const a = w.asks.find((x) => x.body.op === 'link');
      if (a.bearer !== EMAIL_TOKEN || !a.body.ticket) no(what + ': the link went without the player\'s own session or a ticket');
      if (refused) {
        if (!(await w.until(async () => (await w.words()).includes(STEAM_TEXT.says_steam_taken)))) no('a refused link was not said');
        await w.page.waitForTimeout(500);
        if (w.boots.length) no('the game opened over the refusal');
        await w.page.click('[data-steam="go-on"]', { timeout: 20000 });
      }
      if (!(await w.booted(EMAIL_TOKEN))) no(what + ': the game did not open');
      if (w.order.indexOf('link') > w.order.indexOf('boot')) no(what + ': the game opened before the link was answered');
      await w.close();
    }
  },
  async 'SC-SAYS'(open, no) {
    let said = { ok: false, error: 'banned', message: '<b>raw</b> server words' };
    const w = await open({ bridge: { available: true }, steam: { status: OPEN, 'sign-in': () => said } });
    if (!(await w.button('sign-in'))) { no('no Steam button'); return; }
    for (const [error, words] of [['banned', STEAM_TEXT.says_banned], ['steam_down', STEAM_TEXT.says_steam_down], ['a code from a newer server', STEAM_TEXT.says_failed]]) {
      said = { ok: false, error, message: '<b>raw</b> server words' };
      await w.press();
      if (!(await w.until(async () => (await w.words()).includes(words)))) no(error + ' reads ' + JSON.stringify(await w.words()));
      if (!(await w.button('sign-in'))) no(error + ': the button did not come back');
    }
    said = { ok: true, access_token: STEAM_TOKEN };   // half a session
    await w.press();
    if (!(await w.until(async () => (await w.words()).includes(STEAM_TEXT.says_failed)))) no('half a session reads ' + JSON.stringify(await w.words()));
    if (w.boots.length) no('the game opened on a refusal');
    await w.close();
    const t = await open({ bridge: { available: true, noTicket: true }, steam: { status: OPEN, 'sign-in': SESSION } });
    if (!(await t.button('sign-in'))) { no('no Steam button'); return; }
    await t.press();
    if (!(await t.until(async () => (await t.words()).includes(STEAM_TEXT.says_refused)))) no('no ticket reads ' + JSON.stringify(await t.words()));
    if (t.asks.length !== 1) no('the server was asked without a ticket');
    await t.close();
  },
  async 'SC-SCREENS'(open, no) {
    const w = await open({ bridge: { available: true }, steam: { status: OPEN } });
    if (!(await w.button('sign-in'))) { no('no Steam button'); return; }
    for (const to of ['create', 'forgot']) {
      await w.page.click('[' + w.K.go + '="' + to + '"]', { timeout: 20000 });
      if (!(await w.until(() => w.page.evaluate((q) => !!document.querySelector(q), w.K.of(to))))) no(to + ' did not open');
      if (await w.page.evaluate(() => !!document.querySelector('[data-steam]'))) no('the ' + to + ' screen has a Steam button');
      await w.page.click('[' + w.K.go + '="sign-in"]', { timeout: 20000 });
      if (!(await w.button('sign-in'))) no('the button is gone after ' + to);
      if ((await w.page.evaluate(() => document.querySelectorAll('button[data-steam]').length)) !== 1) no('two Steam buttons after ' + to);
    }
    await w.close();
    const r = await open({ bridge: { available: true }, steam: { status: OPEN },
      hash: '#access_token=' + EMAIL_TOKEN + '&refresh_token=rt-r&expires_in=3600&expires_at=' + (NOW() + 3600) + '&token_type=bearer&type=recovery' });
    if (!(await r.until(() => r.page.evaluate((q) => !!document.querySelector(q), r.K.of('set-password'))))) no('a password-reset link did not open its screen');
    await r.page.waitForTimeout(1000);
    if (await r.page.evaluate(() => !!document.querySelector('[data-steam]'))) no('the password-reset screen has a Steam button');
    await r.close();
  },
  async 'SC-DEMO'(open, say) {
    let wrong = 0;
    const no = (m) => { wrong++; say(m); };
    const w = await open({ bridge: { available: true, demo: true }, steam: { status: OPEN, 'sign-in': SESSION } });
    if (!(await w.button('sign-in'))) { no('no Steam press in the demo'); return; }
    await w.press();
    if (!(await w.booted(STEAM_TOKEN))) no('the demo\'s sign-in did not open the game');
    if (w.asks.length !== 2 || w.asks.some((x) => x.body.app !== 'demo')) no('the demo asked ' + JSON.stringify(w.asks.map((x) => x.body)));
    await w.close();
    /* what of the email form can be seen or pressed */
    const mail = (p) => p.evaluate((q) => Array.from(document.querySelectorAll(q + ' input, ' + q + ' button[type="submit"], [data-auth-go], [data-id-go]')).filter((el) => el.checkVisibility()).map((el) => el.name || el.textContent.trim()), w.K.whole);
    const shown = (p) => p.evaluate((q) => document.querySelector(q).innerText, w.K.whole);
    for (const [what, bridge, steam, words, op] of [
      ['Steam not running', { available: false, demo: true }, {}, STEAM_TEXT.demo_no_steam, null],
      ['the server silent', { available: true, demo: true }, { status: 'down' }, STEAM_TEXT.demo_failed, 'sign-in'],
      ['sign-in off', { available: true, demo: true }, { status: { ok: false, error: 'off' } }, STEAM_TEXT.demo_off, 'sign-in'],
      ['too many', { available: true, demo: true }, { status: { ok: false, error: 'rate_limited' } }, STEAM_TEXT.says_rate_limited, 'sign-in'],
      ['open', { available: true, demo: true }, { status: OPEN, 'sign-in': { ok: false, error: 'failed' } }, STEAM_TEXT.sign_in, 'sign-in']]) {
      const d = await open({ bridge, steam });
      if (!(await d.until(async () => (await shown(d.page)).includes(words)))) no(what + ', the demo reads ' + JSON.stringify(await shown(d.page)));
      const seen = await mail(d.page);
      if (seen.length) no(what + ', the demo shows ' + JSON.stringify(seen));
      const has = await d.page.evaluate((b) => { const el = document.querySelector(b); return el && el.checkVisibility() ? el.dataset.steam : null; }, BUTTON);
      if (has !== op) no(what + ', the press is ' + has);
      if (op) {
        await d.press();
        if (!(await d.until(async () => (await d.button(op)) && (await shown(d.page)).includes(steam['sign-in'] ? STEAM_TEXT.demo_failed : STEAM_TEXT.demo_off)))) no(what + ', the press reads ' + JSON.stringify(await shown(d.page)));
      }
      if (/e-?mail/i.test((await shown(d.page)).replace(/privacy.*/is, ''))) no(what + ', the demo speaks of email');
      if (d.errors.length) no(what + ': ' + d.errors[0]);
      await d.close();
      if (wrong) return;   // one is enough: each wrong card waits out its time
    }
    const u = await open({ bridge: { available: true, demo: true }, steam: { status: OPEN, 'sign-in': { ok: false, error: 'unlinked' }, create: { ...SESSION, created: true } } });
    if (await u.button('sign-in')) await u.press();
    if (!(await u.button('create'))) no('the demo offers an unknown Steam account no account');
    if (!(await shown(u.page)).includes(STEAM_TEXT.agree) || (await mail(u.page)).length || (await shown(u.page)).includes(STEAM_TEXT.unlinked)) no('the demo\'s new account reads ' + JSON.stringify(await shown(u.page)));
    await u.press();
    if (!(await u.booted(STEAM_TOKEN))) no('the demo\'s new account did not open the game');
    await u.close();
    const closed = { ok: false, error: 'demo_closed' };
    const c = await open({ bridge: { available: true, demo: true }, steam: { status: closed } });
    if (!(await c.until(async () => (await c.words()).includes(REFUSAL_WORDS.demo_closed)))) no('the closed demo reads ' + JSON.stringify(await c.words()));
    if (await c.page.$('[data-steam="sign-in"], [data-steam="create"]')) no('the closed demo still offers a Steam sign-in');
    if ((await mail(c.page)).length) no('the closed demo shows the email form');
    if (c.errors.length) no(c.errors[0]);
    await c.close();
    const g = await open({ bridge: { available: true }, steam: { status: closed } });
    await g.asked(1);
    await g.page.waitForTimeout(400);
    if ((await settled(g)) !== (await cardOfBrowser(open))) no('the full game says the demo has ended');
    await g.close();
  },
};

const DOOR = 'src/app/steam-door.js';
const MUTANTS = [
  ['SC-BROWSER', 'the door loads with Steam not running', 'src/app/game-half.js', 'return steam && (steam.available || steam.demo) ?', 'return steam ?'],
  ['SC-DARK', 'the server is not asked if it is open', DOOR, 'if (status.ok !== true && !demo) return false;', ''],
  ['SC-DARK', 'any truthy answer is open', DOOR, 'if (status.ok !== true && !demo)', 'if (!status.ok && !demo)'],
  ['SC-DARK', 'the question carries a ticket', DOOR, "ask({ op: 'status' })", "withTicket('status')"],
  ['SC-STEAM', 'the client says who it is', DOOR, 'return ask({ op, ticket }, token);', 'return ask({ op, ticket, name: o.steam.personaName }, token);'],
  ['SC-STEAM', 'the session is not taken', DOOR, 'await auth.refresh(); if (auth.userId()) { goOn(); return; }', 'return;'],
  ['SC-NEW', 'an unknown Steam account makes an account by itself', DOOR, "if (unlinked) draw('sign-in');", "if (unlinked) { press('create', form, b); return; }"],
  ['SC-NEW', 'one ticket for both presses', DOOR, 'let ticket;\n    try { ticket = await o.steam.ticket(); }', 'let ticket = o.kept;\n    try { ticket = o.kept = o.kept || await o.steam.ticket(); }'],
  ['SC-LINK', 'an email sign-in forgets the Steam account', DOOR, 'if (!unlinked) { goOn(); return; }', 'goOn(); return;'],
  ['SC-LINK', 'a refused link is not said', DOOR, 'if (r.ok === true || !form) { goOn(); return; }', 'goOn(); return;'],
  ['SC-LINK', 'the link goes without the session', DOOR, "withTicket('link', auth.token())", "withTicket('link')"],
  ['SC-SAYS', 'the server\'s text is shown', DOOR, 'else say(form, says(r.error));', 'else say(form, r.message || says(r.error));'],
  ['SC-SAYS', 'the button stays shut', DOOR, 'b.disabled = false;', ''],
  ['SC-SAYS', 'no ticket asks anyway', DOOR, "catch (e) { return { ok: false, error: 'refused' }; }", "catch (e) { ticket = ''; }"],
  ['SC-DEMO', 'the demo does not say it is one', DOOR, "demo ? { ...body, app: 'demo' } : body", 'body'],
  ['SC-DEMO', 'a closed demo says nothing', DOOR, "demo && status.error === 'demo_closed'", 'false'],
  ['SC-DEMO', 'the demo offers the email form', 'src/app/boot.js', '!!win.hrSteam?.demo);', 'false);'],
  ['SC-DEMO', 'the demo without Steam says nothing', 'src/app/game-half.js', '(steam.available || steam.demo)', 'steam.available'],
  ['SC-DEMO', 'the demo sends the player to an email form', DOOR, 'says = demo ? demoWordFor : wordFor', 'says = (e) => (e === \'demo_closed\' ? demoWordFor(e) : wordFor(e))'],
  ['SC-DEMO', 'an unknown Steam account is told to sign in by email in the demo', DOOR, 'else if (demo && unlinked)', 'else if (false)'],
  ['SC-SCREENS', 'every screen has the button', DOOR, "form: '[data-id-screen=\"sign-in\"] form'", "form: '[data-id-screen] form'"],
  ['SC-SCREENS', 'the button is lost on the way back', DOOR, 'on.drawn = draw;', ''],
];

/* `skins`: every arm in each; a mutant is judged in the new interface, the one the desktop app draws */
async function run(browser, names, overrides, skins = ['iron']) {
  const { server, port } = await serve(overrides || {});
  const reds = [], opened = [];
  browserCard = {};
  try {
    await Promise.all(skins.map(async (skin) => {
      const open = Object.assign(async (o) => { const w = await world(browser, port, { ...o, skin }); opened.push(w); return w; }, { skin });
      for (const name of names) {
        try { await ARMS[name](open, (m) => reds.push(name + ' (' + skin + ') ' + m)); }
        catch (e) { if (/HARNESS/.test(e.message)) throw e; reds.push(name + ' (' + skin + ') ' + String(e.message).split('\n')[0]); }
      }
    }));
  } finally { for (const w of opened) await w.close().catch(() => {}); server.close(); }
  return reds;
}

async function main() {
  const browser = await leaseBrowser(chromium);
  const names = Object.keys(ARMS), mutate = process.argv.includes('--mutate');
  const clean = await run(browser, names, {}, Object.keys(SKINS));
  for (const r of clean) console.error('FAIL ' + r);
  if (!mutate) {
    if (!clean.length) console.log('ok   steam-sign-in-card: ' + names.length + ' arms green in both interfaces (the real page and supabase-js; the project and the shell\'s bridge made here)');
    return clean.length ? 1 : 0;
  }
  if (clean.length) { console.error('HARNESS the clean run is red'); return 2; }
  let missed = names.filter((n) => !MUTANTS.some((m) => m[0] === n)).length;
  if (missed) { console.error('HARNESS an arm has no mutant'); return 2; }
  for (const [arm, what, file, from, to] of MUTANTS) {
    const text = readFileSync(join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
    if (text.split(from).length !== 2) { console.error('HARNESS ' + file + ' does not hold exactly one ' + JSON.stringify(from)); return 2; }
    const reds = await run(browser, [arm], { [file]: text.replace(from, () => to) });
    console.log((reds.length ? 'caught ' : 'MISSED ') + arm + ' ' + what + (reds.length ? '  -> ' + reds[0].slice(0, 140) : ''));
    if (!reds.length) missed++;
  }
  console.log('steam-sign-in-card: ' + (MUTANTS.length - missed) + '/' + MUTANTS.length + ' mutants caught');
  return missed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  let code;
  try { code = await main(); } catch (e) { console.error('HARNESS ' + ((e && e.stack) || e)); code = 2; }
  process.exit(code);
}
