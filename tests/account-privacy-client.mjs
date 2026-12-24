#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/account-privacy-client.mjs — SETTINGS, ACCOUNT: A COPY OF YOUR DATA, DELETE ACCOUNT, AND THE WAY BACK (the client half of
// supabase/migrations/1322-account-privacy.sql; the server half is tests/account-privacy.mjs).
//
//   node tests/account-privacy-client.mjs                 the checks
//   node tests/account-privacy-client.mjs --shots <dir>   the checks, and a picture of each screen (desktop and 922x423) in <dir>
//   node tests/account-privacy-client.mjs --mutate        every planted defect must turn a NAMED check RED (tests/_mutant-verdict.mjs)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-21 | Account privacy client (play.html)
// ci-run: node tests/account-privacy-client.mjs
// ci-run: node tools/mutant-gate.mjs node tests/account-privacy-client.mjs --mutate
// mutant-anchors: src/shell/windows/account.js src/session/account-privacy.js src/session/server.js src/app/boot.js src/app/account-leaving.js src/data/settings.js src/shell/windows/settings-iron/account.js
//
// play.html in a real Chromium with supabase-js and the REST paths stubbed (tests/_client-harness.mjs), the character in town.
//   APC-1  Settings, Account lists Download my data and Delete account, and each opens the Account window
//   APC-2  Delete my account stays off until the word and a password are typed, and the line beside it says so until then
//   APC-3  Download my data asks hr_account_export ONCE and saves the server's JSON as a dated file; the daily limit reads plainly
//   APC-4  the server's no says nothing was deleted, clears the password and keeps the word, and the next press is a new one (a lost
//          answer is the link's to resend under its key: src/session/press-keys.js); a hero still out hunting reads as that
//   APC-5  the yes asks hr_account_delete_request ONCE (the word and a key, no account id), signs in again first, and the door's
//          hr_account_leaving answer turns the page into the way back, with the server's date
//   APC-6  Keep my account asks hr_account_keep ONCE and the game comes back
//   APC-7  nothing on the page threw
//   APC-8  on the phone sheet (922x423) Delete my account can be reached
//   APC-9  past its 7 days, with the purge begun, Keep is refused purge_started: the card says so in plain words and offers no Keep
//   APC-10 in the new interface: Download, a refused deletion, the deletion and Keep, from its own Settings page (played 2026-12-23, tested by nothing)
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { launchOptions } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, serve, SDK_STUB, signIn } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { pressBar } from './_bar.mjs';
import { judgePlanted, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const HUNT = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const TOWN = Object.fromEntries(Object.entries(HUNT).filter(([k]) => !/^hunt/.test(k) && k !== 'party'));
TOWN.state = Object.assign({}, HUNT.state, { active_kind: 'idle' });
const WIN = '[data-hs-win="account"]';
const PURGE = '2027-01-03T12:00:00Z';
const EXPORT = { ok: true, format: 'hearthrise-account-export-1', made_at: '2026-12-17T09:30:00Z', account: { id: 'stub' }, tables: { player_state: [] } };
const argAt = process.argv.indexOf('--shots');
const SHOTS = argAt > 0 ? process.argv[argAt + 1] : null;

const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const shot = async (pg, name) => { if (SHOTS) await pg.screenshot({ path: join(SHOTS, name + '.png') }); };

/* play.html at `viewport`, signed in and in town. The stub answers the three account verbs from `io` and records each ask; once
   io.leaving is set, every other Data-API call gets the door's 403 hr_account_leaving, as 1322's hr_access_check answers it. */
async function openGame(browser, port, viewport, io, fails, look = '') {
  const ctx = await browser.newContext({ viewport, acceptDownloads: true });
  const pg = await ctx.newPage();
  pg.on('pageerror', (e) => io.errors.push(e.message));
  await pg.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(pg);
  let v = 0;
  await pg.route('https://nezapsylztqbbwuwembx.supabase.co/**', (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const json = (status, body) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (/^hr_account_(delete_request|keep|export)$/.test(name)) {
      io.asked.push({ name, body: JSON.parse(r.request().postData() || '{}') });
      const a = io.answers[name].shift() || { status: 200, body: { ok: true } };
      if (name === 'hr_account_delete_request' && a.body.ok) io.leaving = true;
      if (name === 'hr_account_keep' && a.body.ok) io.leaving = false;
      return json(a.status, a.body);
    }
    if (io.leaving && /\/rest\/v1\//.test(r.request().url())) return json(403, { code: 'hr_account_leaving', message: 'This account is set to be deleted.', details: PURGE, hint: null });
    if (name === 'hr_boot') return json(200, bootAnswer(JSON.parse(r.request().postData() || '{}'), () => Object.assign({}, TOWN, { version: ++v })));
    if (name === 'hr_load' || name === 'hr-accrue') {
      v++;
      const b = Object.assign({}, TOWN, { version: v });
      return json(200, name === 'hr-accrue' ? Object.assign({ accrued: true }, b) : b);
    }
    return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
  });
  await pg.goto('http://127.0.0.1:' + port + '/play.html' + look, { waitUntil: 'load' });
  await signIn(pg);
  if (io.leaving) {   /* an account already set to be deleted signs in to the way back */
    if (!(await wait(pg, () => document.querySelector('[data-account-leaving]')))) { fails.push('APC-9 a leaving account\'s sign-in did not land on the way back'); return null; }
    return { ctx, pg };
  }
  if (!(await wait(pg, () => document.querySelector('[data-app="play"][data-slot="0"]')))) { fails.push('APC-1 sign-in did not reach the characters screen'); return null; }
  await pg.click('[data-app="play"][data-slot="0"]');
  if (!(await wait(pg, () => document.querySelector('.hs-launchers .hs-launch')))) { fails.push('APC-1 the launcher row did not come up'); return null; }
  return { ctx, pg };
}

/* Settings, Account, then the row `sid`: the Account window, or a named fail. */
async function openAccount(pg, sid, fails, check) {
  await pressBar(pg, 'settings');
  if (!(await wait(pg, () => document.querySelector('.st-tab[data-cat="account"]:not([hidden])')))) { fails.push(check + ' Settings has no Account'); return false; }
  await pg.click('.st-tab[data-cat="account"]');
  const rows = await pg.evaluate(() => [...document.querySelectorAll('[data-hs-win="settings"] [data-sid^="account."][data-hs-act="run"]')].map((b) => b.getAttribute('data-sid')));
  if (rows.join() !== 'account.data,account.delete') fails.push(check + ' Settings, Account lists ' + JSON.stringify(rows) + ', want account.data and account.delete');
  return { rows, go: async () => {
    await pg.click('[data-hs-win="settings"] [data-sid="' + sid + '"][data-hs-act="run"]');
    if (!(await wait(pg, (w) => document.querySelector(w + ' .ac'), WIN))) { fails.push(check + ' ' + sid + ' did not open the Account window'); return false; }
    return true;
  } };
}

async function phoneChecks(browser, port, fails) {
  const io = { answers: { hr_account_delete_request: [], hr_account_keep: [], hr_account_export: [] }, asked: [], errors: [], leaving: false };
  const g = await openGame(browser, port, { width: 922, height: 423 }, io, fails);
  if (!g) return;
  const { ctx, pg } = g;
  const s = await openAccount(pg, 'account.delete', fails, 'APC-8');
  if (s) {
    await shot(pg, 'settings-account-922x423');
    if (await s.go()) {
      await shot(pg, 'account-window-922x423-top');
      await pg.fill(WIN + ' [name="ac-word"]', 'DELETE');
      await pg.fill(WIN + ' [name="ac-password"]', 'pw');
      /* scrolled the way a player scrolls: the sheet's own scroller to its foot (never scrollIntoView, which scrolls even a clipped box) */
      await pg.evaluate((w) => {
        for (let el = document.querySelector(w + ' [data-hs-act="delete"]').parentElement; el; el = el.parentElement) {
          if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight) { el.scrollTop = el.scrollHeight; break; }
        }
      }, WIN);
      const r = await pg.evaluate((w) => {
        const b = document.querySelector(w + ' [data-hs-act="delete"]').getBoundingClientRect();
        const page = document.querySelector(w);   /* a page of Settings: its own body carries [data-hs-win] */
        const body = (page.querySelector('[data-hs-body]') || page.closest('[data-hs-body]') || page).getBoundingClientRect();
        /* what a finger at the button's middle would press: the button, not a clipped edge or whatever lies over it */
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return { top: Math.round(b.top), bottom: Math.round(b.bottom), screen: innerHeight, bodyTop: Math.round(body.top), bodyBottom: Math.round(body.bottom),
          off: document.querySelector(w + ' [data-hs-act="delete"]').disabled, hit: !!(hit && hit.closest('[data-hs-act="delete"]')) };
      }, WIN);
      if (!r.hit || !(r.top >= Math.max(0, r.bodyTop) && r.bottom <= Math.min(r.screen, r.bodyBottom))) fails.push('APC-8 at 922x423 Delete my account cannot be brought on screen: ' + JSON.stringify(r));
      if (r.off) fails.push('APC-8 at 922x423 Delete my account stays off with the word and a password typed');
      await shot(pg, 'account-window-922x423-delete');
    }
  }
  if (io.asked.length) fails.push('APC-8 the phone pass asked the server ' + io.asked.map((a) => a.name).join() + ' without a press');
  if (io.errors.length) fails.push('APC-7 page errors (phone): ' + io.errors.slice(0, 2).join(' | '));
  await ctx.close();
}

/* APC-9: the purge has begun. One press, the server's purge_started, then the words and no Keep. */
async function startedChecks(browser, port, fails) {
  const io = { answers: { hr_account_delete_request: [], hr_account_keep: [{ status: 200, body: { ok: false, error: 'purge_started' } }], hr_account_export: [] },
    asked: [], errors: [], leaving: true };
  const g = await openGame(browser, port, { width: 1280, height: 720 }, io, fails);
  if (!g) return;
  const { ctx, pg } = g;
  await pg.click('[data-leaving="keep"]');
  if (!(await wait(pg, () => /Deletion has begun/.test(document.querySelector('[data-account-leaving] .auth-message').textContent)))) {
    fails.push('APC-9 a Keep refused purge_started reads: "' + await pg.evaluate(() => document.querySelector('[data-account-leaving] .auth-message').textContent) + '"');
  }
  if (await pg.locator('[data-leaving="keep"]').isVisible()) fails.push('APC-9 Keep is still offered after the deletion has begun');
  if (await pg.locator('[data-leaving="back"]').isVisible()) fails.push('APC-9 the card still says the account can be kept');
  const keeps = io.asked.filter((a) => a.name === 'hr_account_keep');
  if (keeps.length !== 1) fails.push('APC-9 hr_account_keep asked ' + keeps.length + ' time(s), want once');
  await shot(pg, 'leaving-started-desktop');
  if (io.errors.length) fails.push('APC-7 page errors (started): ' + io.errors.slice(0, 2).join(' | '));
  await ctx.close();
}

/* APC-10: the same in the new interface, whose Settings keeps Account & Privacy on a page of its own (src/shell/windows/settings-iron/account.js). */
async function ironChecks(browser, port, fails) {
  const io = { answers: { hr_account_export: [{ status: 200, body: EXPORT }], hr_account_keep: [{ status: 200, body: { ok: true } }],
    hr_account_delete_request: [{ status: 200, body: { ok: false, error: 'hunt_open', slots: [0] } }, { status: 200, body: { ok: true, purge_at: PURGE } }] }, asked: [], errors: [], leaving: false };
  const g = await openGame(browser, port, { width: 1366, height: 768 }, io, fails, '?ui=iron');
  if (!g) return;
  const { ctx, pg } = g, S = '[data-hs-win="settings"] ', sent = (n) => io.asked.filter((a) => a.name === n);
  const said = (id) => pg.evaluate((q) => { const e = document.querySelector(q); return e ? e.textContent : null; }, S + '[data-said="' + id + '"]');
  const off = () => pg.evaluate((q) => document.querySelector(q).disabled, S + '[data-hs-act="acc-delete"]');
  await pressBar(pg, 'settings');
  if (!(await wait(pg, (q) => document.querySelector(q), S + '[data-hs-act="cat"][data-cat="account"]'))) { fails.push('APC-10 the new Settings has no Account page'); await ctx.close(); return; }
  await pg.click(S + '[data-hs-act="cat"][data-cat="account"]');
  const dl = pg.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await pg.click(S + '[data-hs-act="acc-export"]');
  const file = await dl, path = file && await file.path(), got = path ? JSON.parse(await readFile(path, 'utf8')) : null;
  if (JSON.stringify(got) !== JSON.stringify(EXPORT)) fails.push('APC-10 Download saved ' + JSON.stringify(got).slice(0, 80) + ', want the server\'s answer');
  await pg.click(S + '[data-hs-act="acc-ask"]');
  await pg.fill(S + '[name="acc-password"]', 'pw');
  if (!(await off())) fails.push('APC-10 Delete Account is on before the word is typed');
  await pg.fill(S + '[name="acc-word"]', 'DELETE');
  await shot(pg, 'account-iron-delete');
  await pg.evaluate(() => localStorage.removeItem('sb-stub-auth-token'));
  await pg.click(S + '[data-hs-act="acc-delete"]');
  if (!(await wait(pg, (q) => /Nothing was deleted/.test((document.querySelector(q) || {}).textContent), S + '[data-said="delete"]'))) fails.push('APC-10 a refused deletion reads ' + JSON.stringify(await said('delete')));
  if (!(await pg.evaluate(() => localStorage.getItem('sb-stub-auth-token')))) fails.push('APC-10 the request went without signing in again with the password');
  await pg.fill(S + '[name="acc-password"]', 'pw');
  await pg.click(S + '[data-hs-act="acc-delete"]');
  if (!(await wait(pg, () => document.querySelector('[data-account-leaving] [data-leaving="keep"]')))) fails.push('APC-10 the yes did not turn the page into the way back');
  else {
    await shot(pg, 'account-iron-leaving');
    await pg.click('[data-leaving="keep"]');
    if (!(await wait(pg, () => !document.querySelector('[data-account-leaving]'), null, 15000))) fails.push('APC-10 Keep did not bring the game back');
  }
  const asks = sent('hr_account_delete_request');
  if (asks.length !== 2 || new Set(asks.map((a) => a.body.p_idem)).size !== 2 || asks.some((a) => a.body.p_confirm !== 'DELETE')) fails.push('APC-10 the deletion was asked ' + JSON.stringify(asks));
  if (sent('hr_account_export').length !== 1 || sent('hr_account_keep').length !== 1) fails.push('APC-10 the download or Keep was not asked once');
  if (io.errors.length) fails.push('APC-7 page errors (new interface): ' + io.errors.slice(0, 2).join(' | '));
  await ctx.close();
}

async function checks(overrides) {
  const fails = [];
  if (SHOTS) await mkdir(SHOTS, { recursive: true });
  const { server, port } = await serve(overrides);
  const browser = await chromium.launch(launchOptions({ headless: true }));
  try {
    const io = { answers: {
      hr_account_export: [{ status: 200, body: EXPORT }, { status: 200, body: { ok: false, error: 'export_limit' } }],
      hr_account_delete_request: [{ status: 200, body: { ok: false, error: 'stale_signin' } }, { status: 200, body: { ok: false, error: 'hunt_open', slots: [0] } },
        { status: 200, body: { ok: true, purge_at: PURGE } }],
      hr_account_keep: [{ status: 200, body: { ok: true } }],
    }, asked: [], errors: [], leaving: false };
    const g = await openGame(browser, port, { width: 1280, height: 720 }, io, fails);
    if (!g) return fails;
    const { ctx, pg } = g;
    // APC-1
    let s = await openAccount(pg, 'account.data', fails, 'APC-1');
    if (!s) return fails;
    await shot(pg, 'settings-account-desktop');
    if (!(await s.go())) return fails;
    /* a page of Settings: Back is the way to its other row */
    if (!(await pg.evaluate(() => !!document.querySelector('[data-hs-win="settings"] .hs-back:not([hidden])')))) fails.push('APC-1 the Account window is not a page of Settings with Back');
    else await pg.click('[data-hs-win="settings"] .hs-back:not([hidden])');
    if (!(await wait(pg, (w) => !document.querySelector(w), WIN))) { fails.push('APC-1 Back did not return to Settings'); return fails; }
    if (!(await pg.locator('[data-hs-win="settings"] [data-sid="account.delete"][data-hs-act="run"]').isVisible())) { fails.push('APC-1 Settings, Account shows no Delete account'); return fails; }
    await pg.click('[data-hs-win="settings"] [data-sid="account.delete"][data-hs-act="run"]');
    if (!(await wait(pg, (w) => document.querySelector(w + ' .ac'), WIN))) { fails.push('APC-1 account.delete did not open the Account window'); return fails; }
    await shot(pg, 'account-window-desktop');

    // APC-2
    const off = () => pg.evaluate((w) => document.querySelector(w + ' [data-hs-act="delete"]').disabled, WIN);
    const need = () => pg.evaluate((w) => document.querySelector(w + ' [data-why="delete"]').innerText.trim(), WIN);
    if (!(await off())) fails.push('APC-2 Delete my account is on with nothing typed');
    await pg.fill(WIN + ' [name="ac-word"]', 'delet');
    await pg.fill(WIN + ' [name="ac-password"]', 'pw');
    if (!(await off())) fails.push('APC-2 Delete my account is on with the word mistyped');
    await pg.fill(WIN + ' [name="ac-word"]', 'DELETE');
    await pg.fill(WIN + ' [name="ac-password"]', '');
    if (!(await off())) fails.push('APC-2 Delete my account is on with no password');
    if ((await need()) !== 'Type DELETE and enter the account password first.') fails.push('APC-2 the line beside an off Delete my account reads "' + await need() + '"');
    await pg.fill(WIN + ' [name="ac-password"]', 'pw');
    if (await off() || await need()) fails.push('APC-2 with both typed Delete my account is ' + (await off() ? 'off' : 'on') + ' and the line beside it reads "' + await need() + '"');
    await pg.fill(WIN + ' [name="ac-password"]', '');
    if (await pg.evaluate((w) => document.querySelector(w + ' [data-hs-act="export"]').disabled, WIN)) fails.push('APC-2 Download my data is off');

    // APC-3
    const dl = pg.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await pg.click(WIN + ' [data-hs-act="export"]');
    const file = await dl;
    if (!file) fails.push('APC-3 Download my data saved no file');
    else {
      if (file.suggestedFilename() !== 'hearthrise-account-2026-12-17.json') fails.push('APC-3 the file is named ' + file.suggestedFilename());
      const p = await file.path();
      const got = p ? JSON.parse(await readFile(p, 'utf8')) : null;
      if (JSON.stringify(got) !== JSON.stringify(EXPORT)) fails.push('APC-3 the file is not the server\'s answer: ' + JSON.stringify(got).slice(0, 120));
    }
    if (!(await wait(pg, (w) => document.querySelector(w + ' [data-said="data"]').textContent === 'Downloaded', WIN))) fails.push('APC-3 a saved file does not say Downloaded');
    await pg.click(WIN + ' [data-hs-act="export"]');
    if (!(await wait(pg, (w) => /Daily limit reached/.test(document.querySelector(w + ' [data-said="data"]').textContent), WIN))) fails.push('APC-3 the daily limit does not read: "' + await pg.evaluate((w) => document.querySelector(w + ' [data-said="data"]').textContent, WIN) + '"');
    const exports = io.asked.filter((a) => a.name === 'hr_account_export');
    if (exports.length !== 2 || exports.some((a) => Object.keys(a.body).length)) fails.push('APC-3 hr_account_export asked ' + JSON.stringify(exports) + ', want twice with no argument');

    // APC-4
    /* the stub marks a password sign-in (tests/_client-harness.mjs): the press must make one before it asks */
    await pg.evaluate(() => localStorage.removeItem('sb-stub-auth-token'));
    await pg.fill(WIN + ' [name="ac-password"]', 'pw');
    await pg.click(WIN + ' [data-hs-act="delete"]');
    if (!(await wait(pg, (w) => /nothing was deleted/i.test(document.querySelector(w + ' [data-said="delete"]').textContent), WIN))) fails.push('APC-4 a refused request does not say nothing was deleted');
    if (!(await pg.evaluate(() => localStorage.getItem('sb-stub-auth-token')))) fails.push('APC-5 the request went without signing in again with the password');
    const after = await pg.evaluate((w) => ({ word: document.querySelector(w + ' [name="ac-word"]').value, pass: document.querySelector(w + ' [name="ac-password"]').value }), WIN);
    if (after.word !== 'DELETE' || after.pass !== '') fails.push('APC-4 after a refusal the fields read ' + JSON.stringify(after) + ', want the word kept and the password cleared');
    await shot(pg, 'account-window-desktop-refused');
    /* a hero still out hunting: the server's own refusal, in its own words (1322: the request is never a way out of a hunt) */
    await pg.fill(WIN + ' [name="ac-password"]', 'pw');
    await pg.click(WIN + ' [data-hs-act="delete"]');
    if (!(await wait(pg, (w) => /still hunting\. Nothing was deleted/.test(document.querySelector(w + ' [data-said="delete"]').textContent), WIN))) {
      fails.push('APC-4 a request refused hunt_open reads: "' + await pg.evaluate((w) => document.querySelector(w + ' [data-said="delete"]').textContent, WIN) + '"');
    }

    // APC-5
    await pg.fill(WIN + ' [name="ac-password"]', 'pw');
    await pg.click(WIN + ' [data-hs-act="delete"]');
    if (!(await wait(pg, () => document.querySelector('[data-account-leaving]')))) fails.push('APC-5 the yes did not turn the page into the way back');
    else {
      const card = await pg.evaluate(() => document.querySelector('[data-account-leaving]').textContent);
      const day = new Date(PURGE).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
      if (!card.includes(day)) fails.push('APC-5 the way back does not give the server\'s date (' + day + '): ' + card.slice(0, 160));
      if (!(await pg.evaluate(() => !!document.querySelector('[data-account-leaving] [data-app="sign-out"]')))) fails.push('APC-5 the way back has no Sign Out');
      await shot(pg, 'leaving-desktop');
    }
    const asks = io.asked.filter((a) => a.name === 'hr_account_delete_request');
    if (asks.length !== 3) fails.push('APC-5 hr_account_delete_request asked ' + asks.length + ' time(s), want 3 (two refusals, the yes)');
    else {
      const [a, b, c] = asks.map((x) => x.body);
      if (a.p_confirm !== 'DELETE' || !a.p_idem || Object.keys(a).sort().join() !== 'p_confirm,p_idem') fails.push('APC-5 the request sent ' + JSON.stringify(a) + ', want only the word and a key');
      if (new Set([a.p_idem, b.p_idem, c.p_idem]).size !== 3) fails.push('APC-4 a press after the server\'s no reused its key');
    }

    // APC-6
    if (await pg.evaluate(() => !!document.querySelector('[data-account-leaving]'))) {
      await pg.click('[data-leaving="keep"]');
      if (!(await wait(pg, () => !document.querySelector('[data-account-leaving]') && document.querySelector('[data-app="play"][data-slot="0"], .hs-launchers .hs-launch'), null, 15000))) fails.push('APC-6 Keep my account did not bring the game back');
      const keeps = io.asked.filter((a) => a.name === 'hr_account_keep');
      if (keeps.length !== 1 || !keeps[0].body.p_idem) fails.push('APC-6 hr_account_keep asked ' + JSON.stringify(keeps) + ', want once with a key');
    }

    // APC-7
    if (io.errors.length) fails.push('APC-7 page errors: ' + io.errors.slice(0, 2).join(' | '));
    await ctx.close();

    await phoneChecks(browser, port, fails);
    await startedChecks(browser, port, fails);
    await ironChecks(browser, port, fails);
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  ['the new Settings deletes before the word', 'src/shell/windows/settings-iron/account.js', "!ctx.account || !wordTyped(typed(page, 'acc-word')) ||", '!ctx.account ||'],
  ['the new Settings sends a refused key again', 'src/shell/windows/settings-iron/account.js', "if (r.code !== 'network') { v.idem = '';", "if (r.code !== 'network') {"],
  ['the new Settings saves no file', 'src/shell/windows/settings-iron/account.js', 'if (r.ok) save(ctx.doc, r.data); v.said', 'v.said'],
  ['Settings has no Delete account', 'src/data/settings.js', "id: 'account.delete', category: 'account',", "id: 'account.delete', category: 'help',"],
  ['Delete is on before the word', 'src/shell/windows/account.js', "|| !wordTyped(word.value) || !pass.value);", '|| !pass.value);'],
  ['the download saves nothing', 'src/shell/windows/account.js', '  if (r.ok) save(ctx.doc, r.data);', ''],
  ['no fresh sign-in before the request', 'src/session/account-privacy.js', 'const proof = await account.auth.signIn(account.auth.email(), password);', 'const proof = { ok: true };'],
  ['a refusal keeps the password', 'src/shell/windows/account.js', "if (r.code !== 'network') { attr(root, 'data-idem', null); prop(pass, 'value', ''); }", "if (r.code !== 'network') { attr(root, 'data-idem', null); }"],
  ['a refused key is sent again', 'src/shell/windows/account.js', "if (r.code !== 'network') { attr(root, 'data-idem', null); prop(pass, 'value', ''); }", "prop(pass, 'value', '');"],
  ['the leaving answer is not a closed door', 'src/session/server.js', '|| body.code === LEAVING_CODE);', ');'],
  ['the way back is the closed notice', 'src/app/boot.js', 'const leaving = a.server.leaving() !== null && G ?', 'const leaving = false ?'],
  ['Keep does not reload', 'src/app/account-leaving.js', '    if (r.ok) { o.win.location.reload(); return; }', '    if (r.ok) return;'],
  ['a hunting hero reads as try again', 'src/session/account-privacy.js', "const REQUEST_CODES = new Set(['stale_signin', 'rate_limited', 'gm_account', 'hunt_open']);", "const REQUEST_CODES = new Set(['stale_signin', 'rate_limited', 'gm_account']);"],
  ['a started deletion reads as try again', 'src/session/account-privacy.js', "const KEEP_CODES = new Set(['account_gone', 'rate_limited', 'purge_started']);", "const KEEP_CODES = new Set(['account_gone', 'rate_limited']);"],
  ['a started deletion still offers Keep', 'src/app/account-leaving.js', "      for (const el of card.querySelectorAll('[data-leaving]')) el.hidden = true;\n", ''],
  ['the phone sheet cuts off the form', 'src/styles/windows.css', '.ac { display: flex; flex-direction: column; gap: 14px; }', '.ac { display: flex; flex-direction: column; gap: 14px; max-height: 200px; overflow: hidden; }'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'account-privacy-client: ' + fails.length + ' check(s) RED'
      : 'account-privacy-client: Settings, Account opens the window; the download is the server\'s file; Delete waits for the word and a password, signs in again, and the door turns the page into the way back; Keep brings it back');
    if (SHOTS) console.log('pictures in ' + SHOTS);
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const text = await readFile(join(ROOT, file), 'utf8');
    if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
    const plant = { [file]: text.replace(from, () => to) };
    console.log(report(name, await judgePlanted(plant, () => checks(plant)), counts));
  }
  console.log(exitOf(counts) ? 'account-privacy-client --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'account-privacy-client --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named check');
  process.exit(exitOf(counts));
}
main();
