#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/small-iron.mjs — THE SMALL WINDOWS UNDER THE NEW INTERFACE (src/shell/windows/small-iron/, src/app/iron/leaving.js; the owner's leftover screens,
// 2026-12-22): Account, HUD Layout, Report Player, Share Plan and Credits, played as a player plays them with ?ui=iron on.
//
//   node tests/small-iron.mjs                     green or red
//   node tests/small-iron.mjs --mutate            every planted defect must turn its rule RED
//   ... --shots DIR                               the windows at each size, for the visual gate
//   ... --only SM-1,SM-3                          those rules alone, while one of them is being fixed (never the record run)
//
//   SM-1  each window at 1366×768 and 1920×1080, in town and in a hunt, each page of it: whole on the screen with its foot in view, nothing cut, no scroll but the Credits' own page;
//         and in Portuguese and Polish at 1366×768 in town
//   SM-2  Account: Download sends once and says what came; Delete opens its own page, where the word and the password light the press; Cancel empties both; one request a
//         press, and a refusal says nothing was deleted
//   SM-3  an account set to be deleted signs in to the coals: the server's date, Keep sends once and signs back in; once the deletion has begun Keep is gone
//   SM-4  HUD Layout: a switch hides its panel, a slider fades it, a row marks its panel and a panel its row, Reset asks first and answers
//   SM-5  Report Player: who, the Level and the quoted line are the server's; Report waits for a reason; one report is sent, Block only when marked
//   SM-6  Share Plan: Copy copies the hero's own code; a broken code says so; a read code lists what changes, and Use sends those settings alone
//   SM-7  Credits: every author of the shipped art, sounds and fonts, each license link its own file
//   SM-9  in Portuguese and Polish at 1366×768 nothing is cut or scrolled sideways, and a page inside another window has one name on the plate, with Back beside it
//   SM-8  the switch off: the live windows as they were, the new bodies, their sheet and their words never asked for
//   SM-10 Blocked players in Settings opens Friends on its block list, in both interfaces
//   SM-11 the live event's line never moves the action bar: in a hunt and in town, both rows of abilities open, the bar stays where one row had it, and the line stands beside it, whole
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-8 | The small windows under the new interface - whole at both sizes, one intent a press, the server's own answers
// ci-run: node tests/small-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/small-iron.mjs --mutate
// mutant-anchors: src/shell/windows/small-iron/account.js src/shell/windows/small-iron/layout.js src/shell/windows/small-iron/report.js src/shell/windows/small-iron/share.js
// mutant-anchors: src/shell/windows/small-iron/credits.js src/styles/iron-small.css src/app/iron/leaving.js src/shell/windows/account.js src/shell/windows/report-player.js
// mutant-anchors: src/shell/shell.js src/shell/iron-place.js src/styles/iron-hud.css src/session/plan-share.js src/shell/windows/plan-share.js src/shell/windows/settings.js src/shell/windows/settings-iron.js src/shell/windows/friends.js src/styles/iron.css
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate, openWin, pushEnvelope } from './_alpha-windows.mjs';
import { encodePlanCode } from '../src/core/plan-code.js';
import { spentHearth, spentRoad } from '../src/core/roads.js';
import { FONTS, LIBRARIES } from '../src/data/credits.js';
import { iconCredits } from '../src/render/credits.js';
import * as S from './_social-scenes.mjs';
import { autoBuild, talentsAt } from './_talents.mjs';

const SIZES = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }];
const DIR = 'src/shell/windows/small-iron/';
const w = (id) => '[data-hs-win="' + id + '"] ';
const LINE = { id: S.id(60), channel: 'global', from_id: S.ROOK, from_name: 'Rook', from_slot: 0, name: 'Rook', body: 'sell me gold cheap or ill find you', level: 15, created_at: '2026-12-22T18:00:00Z' };
const CODE = encodePlanCode({ ground: 'meadowbrook_thicket', limit: 35, lines: { if_one_falls: 'all_home', wear_upgrades: 'on' } });
/* a code that carries talents alone, more than a Level 7 hero has to spend */
const BUILD = autoBuild('shield', 25), POINTS = spentRoad(BUILD) + spentHearth(BUILD), TREE = encodePlanCode({ build: BUILD });
const PURGE = new Date(Date.now() + 7 * 86400000 - 60000).toISOString();   // asked for a minute ago
/* a hero in town whose plan the server holds: other than the code's in its ground, Risk and what follows a fall */
const town = (e) => {
  S.alone(e);
  e.company = { wear_upgrades: true, if_one_falls: 'hunt_on', plan_hunt: 'mill_cellar', heroes: 1, lead_pinned: false };
  e.danger = { risk: 'steady', limit: 25, held: {}, playing: null };
};

/* the answers these windows read, and every intent as it came */
function server(rpc = {}, iron = true, lang = null) {
  const got = [], answers = { hr_inspect: S.profile, hr_friend_heroes: S.heroes, hr_chat_recent: (b, srv) => ({ ok: true, party: null, clan: null, lines: srv.sent(/^hr_block_set/).length ? [] : [LINE] }),
    hr_report_player: { ok: true }, hr_block_set: { ok: true, person: { id: S.ROOK, name: 'Rook', slot: 0 } }, hr_account_export: { ok: true, heroes: [] }, hr_account_delete_request: { ok: false, error: 'stale_signin' }, ...rpc };
  const before = async (page) => {
    if (iron) await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    if (lang) await page.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang);
    /* an account set to be deleted: the server answers nothing but keeping it (1322-account-privacy.sql) */
    await page.route(/\/rest\/v1\//, (r) => (srv.leaving ? r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 'hr_account_leaving', message: 'This account is set to be deleted.', details: PURGE, hint: null }) }) : r.fallback()));
    for (const [name, answer] of Object.entries(answers)) {
      await page.route(new RegExp('/' + name + '(\\?|$)'), (r) => {
        const body = r.request().postDataJSON();
        got.push([name, body]);
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(typeof answer === 'function' ? answer(body, srv) : answer) });
      });
    }
  };
  /* a block is in the next reading of the account's own lists */
  for (const n of ['hr_social_state', 'hr_social_poll']) answers[n] = (b, srv) => { const all = S.friends(false); return { ...all, blocks: all.blocks.concat(srv.sent(/^hr_block_set/).length ? [{ id: S.ROOK, name: 'Rook', slot: 0 }] : []) }; };
  const srv = { before, answers, leaving: false, sent: (re) => got.filter(([n]) => re.test(n)) };
  return srv;
}

/* open by its door's own name, as its row in Settings, the Talents' menu and the credits line do */
const openById = (page, id) => page.evaluate((i) => { const b = document.createElement('button'); b.setAttribute('data-hs-open', i); document.querySelector('.hs-launchers').appendChild(b); b.click(); b.remove(); }, id);
/* Settings, then one of its rows' own presses: today's window has every category's rows in the page, the new one draws the picked category's */
async function openRow(page, sid, cat) {
  const q = '[data-hs-win="settings"] :is([data-hs-act="run"], [data-hs-act="open"])[data-sid="' + sid + '"]';
  await openById(page, 'settings');
  await wait(page, () => document.querySelector('[data-hs-win="settings"] :is(.si-cat, [data-sid])'), null, 12000);
  await page.waitForTimeout(300);
  await page.evaluate((c) => { const b = document.querySelector('[data-hs-win="settings"] .si-cat[data-cat="' + c + '"]'); if (b) b.click(); }, cat);
  await wait(page, (s) => document.querySelector(s), q, 6000);
  await page.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, q);
}
/* Account as a page of Settings: a press on its door inside that window (the new Settings holds the account's own rows, so none of them opens it) */
async function openPage(page) {
  await openById(page, 'settings');
  await wait(page, () => document.querySelector('[data-hs-win="settings"] .si-cat'), null, 12000);
  await page.waitForTimeout(300);
  await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-hs-open', 'account'); document.querySelector('[data-hs-win="settings"] .si-page').appendChild(b); b.click(); b.remove(); });
}
/* Report Player as a player opens it: the menu on a name in Chat, Report */
async function openReport(page, word = 'Report') {
  if (!(await page.$('.hc-name'))) { await openById(page, 'chat'); await wait(page, () => document.querySelector('.hc-name'), null, 6000); }
  await page.click('.hc-name', { button: 'right', timeout: 6000 });
  await page.waitForTimeout(250);
  await page.evaluate((say) => { const b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim() === say); if (b) b.click(); }, word);
}
const REPORT = { 'pt-BR': 'Denunciar', 'pl-PL': 'Zgłoś' };   // the menu's own row, in the player's language
async function up(open, fails, rule, id, o = {}) {
  const srv = server(o.rpc, o.iron !== false, o.lang), r = await open({ viewport: o.viewport || SIZES[0], before: srv.before, mutateEnv: o.env || town, shippedFonts: !!o.fonts, oneHero: id === 'account' }), page = r.page;
  if (r.up) { if (id === 'report-player' && !o.bare) await openReport(page, REPORT[o.lang]).catch(() => {}); else if (id === 'hud') await openWin(page, 'u', 'hud'); else await openById(page, id); }
  const drawn = r.up && await wait(page, ([q, flex]) => { const e = document.querySelector(q); return !!e && (!flex || getComputedStyle(e).display !== 'block') && e.innerText.length > 30; }, o.iron === false ? [w(id) + '.hs-win-body', false] : [w(id) + '.sm', true], 12000);
  if (!drawn) fails.push(rule + ' CONTROL: ' + id + ' did not open: ' + JSON.stringify(await page.$eval(w(id), (e) => e.innerText.slice(0, 80)).catch(() => 'no window')) + ' ' + r.errors.slice(0, 2).join(' | '));
  const words = (q = '.sm') => page.$eval(w(id) + q, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const act = async (a, more = '') => { await page.click(w(id) + '[data-hs-act="' + a + '"]' + more, { timeout: 4000 }).catch(() => fails.push(rule + ' ' + id + ' has no press ' + a)); await page.waitForTimeout(300); };
  const has = async (q) => !!(await page.$(w(id) + q));
  const done = async () => { if (r.errors.length) fails.push(rule + ' console errors in ' + id + ': ' + r.errors.slice(0, 2).join(' | ')); await r.ctx.close(); };
  return { ...r, ok: drawn, srv, act, words, has, done };
}

/* the window as a player sees it */
const LOOK = (id) => {
  const q = '[data-hs-win="' + id + '"] ', root = document.querySelector(q + '.sm'), body = document.querySelector('.hs-win-body[data-hs-win="' + id + '"]') || document.querySelector(q + '.hs-win-body'), b = body.getBoundingClientRect(), vis = (e) => e.getClientRects().length > 0;
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.bottom <= innerHeight; };
  const parts = [...root.querySelectorAll('button, input, textarea, .sm-foot, .sm-foot a')].filter((e) => vis(e));
  return { out: parts.filter((e) => !seen(e)).map((e) => (e.innerText || e.className || e.name).slice(0, 24)), cut: [...root.querySelectorAll('button, b, span, small, h3')].filter((e) => vis(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.innerText.slice(0, 30)),
    wide: root.scrollWidth - root.clientWidth, scrolls: Math.max(body.scrollHeight - body.clientHeight, root.scrollHeight - root.clientHeight), foot: !!root.querySelector('.sm-foot, .sm-ac-under') };
};
const fill = async (page, id, name, value) => page.fill(w(id) + name, value);
const VIEWS = [
  ['account', {}, [['form', (r) => r.act('del-open')], ['ready', async (r) => { await fill(r.page, 'account', '[name="ac-word"]', 'DELETE'); await fill(r.page, 'account', '[name="ac-password"]', 'pw'); }]]],
  ['hud', {}, [['ask', async (r) => { await r.page.click(w('hud') + '.sm-hl-row[data-wid="online"] .sm-mark'); await r.act('hud-ask'); }]]],
  ['report-player', {}, [['reason', (r) => r.page.click(w('report-player') + '.sm-rp-reasons label')]]],
  ['plan-share', {}, [['wrong', async (r) => { await fill(r.page, 'plan-share', '.sm-ps-paste', CODE.slice(0, -4) + '0000'); await r.act('ps-read'); }], ['plan', async (r) => { await fill(r.page, 'plan-share', '.sm-ps-paste', CODE); await r.act('ps-read'); }]]],
  ['credits', {}, []],
  ['report-player', { bare: true }, []],   // opened with no player picked: how to, in one row
];
async function looks(open, shot, fails) {
  const jobs = SIZES.flatMap((viewport) => [false, true].flatMap((hunt) => VIEWS.map((view) => ({ viewport, hunt, view }))))
    .concat(['pt-BR', 'pl-PL'].flatMap((lang) => VIEWS.map((view) => ({ viewport: SIZES[0], hunt: false, lang, view }))));
  const one = async ({ viewport, hunt, lang, view: [id, o, pages] }) => {
    const r = await up(open, fails, 'SM-1', id, { ...o, viewport, env: hunt ? S.inHunt(town) : town, fonts: true, lang });
    for (const [name, go] of r.ok ? [['', null], ...pages] : []) {
      if (go) await go(r);
      await r.page.mouse.move(5, 300);
      await r.page.waitForTimeout(450);
      const l = await r.page.evaluate(LOOK, id), at = id + (name ? '-' + name : '') + (o.bare ? '-bare' : '') + (hunt ? '-hunt' : '') + (lang ? '-' + lang : '') + '-' + viewport.width;
      await shot(r.page, 'small-' + at);
      if (l.out.length || l.cut.length || l.wide > 1 || l.scrolls > 1 || !l.foot) fails.push('SM-1 ' + at + ' reads ' + JSON.stringify(l));
    }
    await r.done();
  };
  await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); }));
}

/* the page's title: the names in sight on its plate, whether the last stands past it, and Back */
const HEAD = (id) => { const h = document.querySelector('[data-hs-win="' + id + '"] > .hs-win-head'), box = (e) => e.getBoundingClientRect(), seen = (e) => e.getClientRects().length > 0, names = [...h.querySelectorAll('.hs-win-title > span')].filter(seen), plate = box(h.querySelector('.hs-win-title'));
  return { names: names.map((e) => e.innerText.trim()), past: names.some((e) => box(e).right > plate.right || box(e).left < plate.left), back: seen(h.querySelector('.hs-back')) }; };
async function tongues(open, shot, fails) {
  const jobs = ['pt-BR', 'pl-PL'].flatMap((lang) => VIEWS.map((view) => ({ lang, view }))).concat([null, 'pt-BR', 'pl-PL'].map((lang) => ({ lang, page: true })));
  const one = async ({ lang, view, page: asPage }) => {
    const [id, o, pages] = view || ['settings', {}, []], at = (n) => n + '-' + (lang || 'en');
    if (asPage) {
      const srv = server({}, true, lang), r = await open({ viewport: SIZES[0], before: srv.before, mutateEnv: town, shippedFonts: true }), { page } = r;
      await openPage(page);
      if (!(await wait(page, (q) => document.querySelector(q), w('account') + '.sm', 12000))) fails.push('SM-9 CONTROL: Settings did not open ' + at('account'));
      else {
        await page.waitForTimeout(600);
        const h = await page.evaluate(HEAD, 'settings');
        await shot(page, 'small-page-' + at('account'));
        if (h.names.length !== 1 || h.past || !h.back) fails.push('SM-9 the title of ' + at('account') + ' in Settings reads ' + JSON.stringify(h));
      }
      await r.ctx.close();
      return;
    }
    const r = await up(open, fails, 'SM-9', id, { ...o, viewport: SIZES[0], env: S.inHunt(town), fonts: true, lang });
    for (const [name, go] of r.ok ? [['', null], ...pages] : []) {
      if (go) await go(r);
      await r.page.waitForTimeout(450);
      const l = await r.page.evaluate(LOOK, id);
      await shot(r.page, 'small-' + at(id + (name ? '-' + name : '')));
      if (l.out.length || l.cut.length || l.wide > 1 || l.scrolls > 1) fails.push('SM-9 ' + at(id + (name ? '-' + name : '')) + ' reads ' + JSON.stringify(l));
    }
    await r.done();
  };
  await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); }));
}

const ACC = w('account');
async function accountRules(open, shot, fails) {
  const r = await up(open, fails, 'SM-2', 'account', { fonts: true, rpc: { hr_account_export: (b, srv) => (srv.sent(/export/).length > 1 ? { ok: false, error: 'export_limit' } : { ok: true, made_at: '2026-12-17T10:00:00Z' }),
    hr_account_delete_request: (b, srv) => { if (srv.sent(/delete_request/).length === 1) return { ok: false, error: 'hunt_open', slots: [0] }; srv.leaving = true; return { ok: true, purge_at: PURGE }; },
    hr_account_keep: (b, srv) => { srv.leaving = false; return { ok: true }; } } }), { page, srv } = r;
  if (r.ok) {
    const off = () => page.$eval(ACC + '[data-hs-act="delete"]', (b) => b.disabled), said = (k) => page.$eval(ACC + '[data-said="' + k + '"]', (e) => e.textContent);
    if (!/Account Data Download Data .*Daily Limit ?3 .*Delete Account This Account and All Heroes Deleted after 7 days/i.test(await r.words())) fails.push('SM-2 Account reads ' + JSON.stringify(await r.words()));
    const file = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
    await r.act('export');
    if (!(await file) || (await said('data')) !== 'Downloaded') fails.push('SM-2 Download saved no file or says ' + JSON.stringify(await said('data')));
    await r.act('export');
    if (srv.sent(/export/).length !== 2 || !/Daily limit reached/.test(await said('data'))) fails.push('SM-2 a second download reads ' + JSON.stringify(await said('data')) + ' after ' + srv.sent(/export/).length + ' requests');
    await r.act('del-open');
    const form = await r.words('.sm-ac-form');
    for (const re of ['Heroes All, with Levels and gear', 'Storage and Gold All', 'Crowns All', 'Account Suspended', 'Market Listings Returned to Storage', 'Trades With Players Record only', 'Recoverable For 7 days', 'After 7 days Permanent', 'Type DELETE'])
      if (!new RegExp(re, 'i').test(form)) fails.push('SM-2 "' + re + '" is not in ' + JSON.stringify(form));
    if (!(await off())) fails.push('SM-2 Delete is on with nothing typed');
    await fill(page, 'account', '[name="ac-word"]', 'DELETE');
    if (!(await off())) fails.push('SM-2 Delete is on with no password');
    await fill(page, 'account', '[name="ac-word"]', 'delet');
    await fill(page, 'account', '[name="ac-password"]', 'pw');
    if (!(await off())) fails.push('SM-2 Delete is on with the word mistyped');
    await fill(page, 'account', '[name="ac-word"]', 'DELETE');
    if (await off()) fails.push('SM-2 Delete stays off with both typed');
    await r.act('del-close');
    await r.act('del-open');
    if (!(await off()) || (await page.$eval(ACC + '[name="ac-password"]', (e) => e.value))) fails.push('SM-2 Cancel kept what was typed');
    if (srv.sent(/delete_request/).length) fails.push('SM-2 a request went before the press');
    const press = async () => { await fill(page, 'account', '[name="ac-word"]', 'DELETE'); await fill(page, 'account', '[name="ac-password"]', 'pw'); await page.click(ACC + '[data-hs-act="delete"]'); };
    await press();
    if (!(await wait(page, (q) => /still hunting\. Nothing was deleted/i.test(document.querySelector(q).textContent), ACC + '[data-said="delete"]'))) fails.push('SM-2 a refused request reads ' + JSON.stringify(await said('delete')));
    await shot(page, 'small-account-refused');
    if (await r.has('[data-said="delete"]:not([data-tone="bad"])')) fails.push('SM-2 a refusal does not read as one');
    /* the yes: the page gives way to the coals; Keep signs back in */
    await press();
    if (!(await wait(page, () => document.querySelector('.id-leaving')))) fails.push('SM-3 the yes did not lead to the way back');
    else {
      await page.waitForTimeout(700);
      await shot(page, 'small-leaving-1366');
      const card = (await page.$eval('.id-win', (e) => e.innerText)).replace(/\s+/g, ' '), day = new Date(PURGE).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
      if (!new RegExp('Account Pending Deletion Permanent Deletion In 7 days Date ' + day + ' Deleted So Far Nothing Heroes All suspended After Keep Account Every hero in town Sign Out Keep Account', 'i').test(card)) fails.push('SM-3 the way back reads ' + JSON.stringify(card));
      await page.click('[data-leaving="keep"]');
      if (!(await wait(page, () => !document.querySelector('.id-leaving') && document.querySelector('[data-app="play"], .hs-launchers .hs-launch'), null, 15000))) fails.push('SM-3 Keep Account did not bring the account back');
      if (srv.sent(/keep/).length !== 1 || !srv.sent(/keep/)[0][1].p_idem) fails.push('SM-3 Keep Account sent ' + JSON.stringify(srv.sent(/keep/)));
    }
    if (srv.sent(/delete_request/).length !== 2) fails.push('SM-2 two presses sent ' + srv.sent(/delete_request/).length + ' requests');
  }
  /* the page's own 403s while the account waits are the server's answer, not a fault */
  r.errors.splice(0, r.errors.length, ...r.errors.filter((e) => !/403|hr_account_leaving/.test(e)));
  await r.done();
}
async function begun(open, shot, fails, shots) {
  const r = await up(open, fails, 'SM-3', 'account', { viewport: SIZES[1], fonts: true, rpc: { hr_account_delete_request: (b, srv) => { srv.leaving = true; return { ok: true, purge_at: PURGE }; },
    hr_account_keep: (b, srv) => (srv.sent(/keep/).length === 1 ? { ok: false, error: 'rate_limited' } : { ok: false, error: 'purge_started' }) } }), { page } = r;
  if (r.ok) {
    await r.act('del-open');
    await fill(page, 'account', '[name="ac-word"]', 'DELETE');
    await fill(page, 'account', '[name="ac-password"]', 'pw');
    await page.click(ACC + '[data-hs-act="delete"]');
    if (!(await wait(page, () => document.querySelector('.id-leaving')))) fails.push('SM-3 CONTROL: the way back did not open');
    else {
      const card = async () => (await page.$eval('.id-win', (e) => e.innerText)).replace(/\s+/g, ' ');
      await page.click('[data-leaving="keep"]');
      if (!(await wait(page, () => /Too many attempts/i.test(document.querySelector('.id-leaving').innerText)))) fails.push('SM-3 a refused Keep reads ' + JSON.stringify(await card()));
      if (shots) await page.waitForTimeout(900);   // the picture comes in over the dark
      await shot(page, 'small-leaving-1920');
      await page.click('[data-leaving="keep"]');
      if (!(await wait(page, () => /Permanent Deletion\s+Started/i.test(document.querySelector('.id-leaving').innerText)))) fails.push('SM-3 a deletion begun reads ' + JSON.stringify(await card()));
      if ((await page.$('[data-leaving="keep"]')) || !(await page.$('.id-leaving [data-app="sign-out"]'))) fails.push('SM-3 a deletion begun still offers Keep Account, or no Sign Out');
    }
  }
  r.errors.splice(0, r.errors.length, ...r.errors.filter((e) => !/403|hr_account_leaving/.test(e)));
  await r.done();
}

async function hudRules(open, shot, fails) {
  const r = await up(open, fails, 'SM-4', 'hud', { fonts: true }), { page } = r, HUD = w('hud'), row = (id) => HUD + '.sm-hl-row[data-wid="' + id + '"] ', panel = '[data-hs-widget="online"]';
  if (r.ok) {
    const shown = () => page.evaluate((q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, panel), said = () => r.words('.sm-said');
    if (!/No changes/i.test(await said()) || !(await shown())) fails.push('SM-4 a layout nobody touched says ' + JSON.stringify(await said()));
    if (!(await page.$(HUD + '[data-hs-act="hud-ask"]:disabled'))) fails.push('SM-4 Reset Layout is lit with nothing to reset');
    if ((await page.$eval(row('launchers') + '.sm-mark > span', (e) => getComputedStyle(e).color)) === (await page.$eval(row('online') + '.sm-mark > span', (e) => getComputedStyle(e).color))) fails.push('SM-4 the row that cannot be switched off looks like one that can');
    if (!(await page.$(row('launchers') + 'input[type="checkbox"]:disabled'))) fails.push('SM-4 the menu can be hidden');
    await page.hover(row('online') + '.sm-mark');
    await page.waitForTimeout(150);
    if (!(await page.$(panel + '.is-marked'))) fails.push('SM-4 a row does not mark its panel');
    await page.hover(panel);
    if (!(await wait(page, (q) => document.querySelector(q), HUD + '.sm-hl-row[data-wid="online"].is-marked', 3000))) fails.push('SM-4 a panel does not mark its row');
    await page.mouse.move(5, 300);
    await page.click(row('online') + '.sm-mark');
    await page.waitForTimeout(250);
    if ((await shown()) || !/^1 changed/i.test(await said()) || !(await page.$(row('online') + '[type="range"]:disabled'))) fails.push('SM-4 a panel switched off is still shown, or the window says ' + JSON.stringify(await said()));
    await page.click(row('online') + '.sm-mark');
    await page.evaluate((q) => { const e = document.querySelector(q); e.value = '55'; e.dispatchEvent(new Event('input', { bubbles: true })); }, row('online') + '[type="range"]');
    await page.waitForTimeout(250);
    const faded = await page.evaluate(([p, q]) => [getComputedStyle(document.querySelector(p)).opacity, document.querySelector(q).textContent, document.querySelector(q).previousElementSibling.style.getPropertyValue('--at')], [panel, row('online') + 'b']);
    if (faded.join() !== '0.55,55%,0.25') fails.push('SM-4 a slider at 55 reads ' + JSON.stringify(faded));
    const tall = () => page.$eval(HUD.trim(), (e) => e.offsetHeight), was = await tall();
    await r.act('hud-ask');
    if (!/^Reset all panels and window positions\?/i.test(await said())) fails.push('SM-4 Reset asks ' + JSON.stringify(await said()));
    if ((await tall()) !== was) fails.push('SM-4 the question takes the window from ' + was + ' px to ' + (await tall()));
    await r.act('hud-keep');
    if ((await r.words(' .sm-hl-row[data-wid="online"] b')) !== '55%') fails.push('SM-4 Cancel reset the layout');
    await r.act('hud-ask');
    await page.click(HUD + '[data-hs-wreset]');
    await page.waitForTimeout(400);
    if ((await r.words(' .sm-hl-row[data-wid="online"] b')) !== '85%' || !/^Layout reset/i.test(await said())) fails.push('SM-4 Reset left ' + JSON.stringify([await r.words(' .sm-hl-row[data-wid="online"] b'), await said()]));
    await shot(page, 'small-hud-reset');
  }
  await r.done();
}

async function reportRules(open, shot, fails) {
  const r = await up(open, fails, 'SM-5', 'report-player'), { page, srv } = r, RP = w('report-player'), reports = () => srv.sent(/^hr_report_player/), blocks = () => srv.sent(/^hr_block_set/);
  if (r.ok) {
    if (!(await wait(page, (q) => document.querySelector(q), RP + '.sm-face canvas'))) fails.push('SM-5 the reported hero has no face');
    if (!/Rook Level 15 Global Chat .sell me gold cheap or ill find you. Reason/i.test(await r.words())) fails.push('SM-5 the report reads ' + JSON.stringify(await r.words()));
    if (!(await r.has('[data-hs-act="report-send"]:disabled')) || !/Pick a reason/i.test(await r.words('.sm-foot'))) fails.push('SM-5 a report with no reason can be sent');
    await page.click(RP + '.sm-rp-reasons .sm-mark:nth-child(3)');
    await fill(page, 'report-player', '.sm-rp-note', 'keeps at it');
    if (!/11 ?\/ ?200/.test(await r.words())) fails.push('SM-5 the note is not counted: ' + JSON.stringify(await r.words('.sm-rp-form')));
    await page.click(RP + '.sm-rp-block');
    if (reports().length || blocks().length) fails.push('SM-5 a mark sent something');
    await r.act('report-send');
    await page.waitForTimeout(500);
    const b = reports()[0] && reports()[0][1];
    if (reports().length !== 1 || b.p_target !== S.ROOK || b.p_line !== LINE.id || !b.p_reason || b.p_note !== 'keeps at it' || JSON.stringify(b).includes('sell me')) fails.push('SM-5 one Send Report sent ' + JSON.stringify(reports()));
    if (blocks().length !== 1) fails.push('SM-5 a marked Block sent ' + blocks().length + ' blocks');
    if (!/^Rook Level 15 Global Chat .sell me gold cheap or ill find you. Report Sent Rook Blocked Close/i.test(await r.words())) fails.push('SM-5 after the report the window reads ' + JSON.stringify(await r.words()));
    await shot(page, 'small-report-sent');
  }
  await r.done();
  const q = await up(open, fails, 'SM-5', 'report-player');
  if (q.ok) {
    await q.page.click(RP + '.sm-rp-reasons .sm-mark:nth-child(1)');
    await q.act('report-send');
    await q.page.waitForTimeout(500);
    const sent = [q.srv.sent(/^hr_report_player/).length, q.srv.sent(/^hr_block_set/).length];
    if (sent.join() !== '1,0' || !/Rook Not blocked Close/i.test(await q.words())) fails.push('SM-5 a report with Block unmarked sent ' + sent.join(' report, ') + ' blocks, and reads ' + JSON.stringify(await q.words()));
  }
  await q.done();
}

async function shareRules(open, shot, fails) {
  const r = await up(open, fails, 'SM-6', 'plan-share'), { page, s } = r, PS = w('plan-share');
  if (r.ok) {
    await page.evaluate(() => { navigator.clipboard.writeText = (v) => { window.__copied = v; return Promise.resolve(); }; });
    const own = encodePlanCode({ ground: 'mill_cellar', limit: 25, lines: { if_one_falls: 'hunt_on', wear_upgrades: 'on' } });
    await r.act('ps-copy');
    const copied = await page.evaluate(() => window.__copied);
    if (copied !== own || !/Copied/i.test(await r.words('[data-hs-act="ps-copy"]'))) fails.push('SM-6 Copy copied ' + JSON.stringify(copied) + ', this hero\'s plan is ' + own);
    await fill(page, 'plan-share', '.sm-ps-paste', CODE.slice(0, -2) + '00');
    await r.act('ps-read');
    if (!/Code damaged/i.test(await r.words()) || !(await r.has('.sm-ps-plan[hidden]'))) fails.push('SM-6 a broken code reads ' + JSON.stringify(await r.words()));
    await fill(page, 'plan-share', '.sm-ps-paste', CODE);
    await r.act('ps-read');
    const table = await r.words('.sm-ps-table');
    if (!/Setting Current From Code Ground .*Mill Cellar .*Meadowbrook Thicket Depth Limit 25 35 Equip Upgrades On Same .* 3 changes/i.test(table + ' ' + await r.words('.sm-ps-plan .sm-foot'))) fails.push('SM-6 a loaded code reads ' + JSON.stringify(await r.words('.sm-ps-plan')));
    const n = s.calls.length;
    await r.act('ps-use');
    await page.waitForTimeout(900);
    const went = s.calls.slice(n).filter((c) => /plan|risk|company|danger|depth|setup/.test(c.name));
    if (went.length !== 3) fails.push('SM-6 Apply Plan sent ' + JSON.stringify(went.map((c) => [c.name, c.body])) + ', want the three settings that change');
    await shot(page, 'small-share-used');
  }
  await r.done();
  /* talents: Current is what is learned, a code's go to the Build Planner and the row says so before and after */
  const q = await up(open, fails, 'SM-6', 'plan-share', { env: (e) => { town(e); e.talents = talentsAt(7, 'shield'); } });
  if (q.ok) {
    const row = () => q.page.$eval(PS + '.sm-ps-table', (e) => { const all = [...e.children]; return all.slice(all.findIndex((x) => /^Talents/.test(x.innerText))).map((x) => x.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | '); }).catch(() => 'no row');
    await q.page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); });
    await q.act('ps-copy');
    const held = await q.page.evaluate((s) => { const e = document.querySelector(s); return [document.activeElement === e, e.selectionEnd - e.selectionStart, e.value.length]; }, PS + '.sm-ps-code');
    if (!held[0] || held[1] !== held[2] || !/Copy failed\. Code selected\./.test(await q.words())) fails.push('SM-6 a refused Copy leaves ' + JSON.stringify(held) + ' and says ' + JSON.stringify(await q.words('.sm-ps-say')));
    await fill(q.page, 'plan-share', '.sm-ps-paste', TREE);
    await q.act('ps-read');
    if (await row() !== 'Talents Saves to Builds | None | ' + POINTS + ' points Above Hero Level') fails.push('SM-6 a code\'s talents read ' + JSON.stringify(await row()));
    await shot(q.page, 'small-share-talents');
    const n = q.s.calls.length;
    await q.act('ps-use');
    await q.page.waitForTimeout(900);
    const went = q.s.calls.slice(n).filter((c) => /talent/.test(c.name));
    if (went.length !== 1 || went[0].name !== 'hr_talent_build_save' || went[0].body.p_weapon !== 'shield' || JSON.stringify(went[0].body.p_build.steps) !== JSON.stringify(BUILD.steps)) fails.push('SM-6 Apply Plan on talents sent ' + JSON.stringify(went.map((c) => [c.name, c.body])).slice(0, 300));
    if (await row() !== 'Talents Saves to Builds | None | Saved' || !(await q.page.$eval(PS + '[data-hs-act="ps-use"]', (e) => e.disabled))) fails.push('SM-6 talents just saved read ' + JSON.stringify(await row()));
    await shot(q.page, 'small-share-talents-saved');
  }
  await q.done();
}

/* Blocked players in Settings: Friends on its block list, whether Friends was ever open or not; the live window at its list too */
async function blockedDoor(open, shot, fails) {
  for (const iron of [true, false]) {
    const srv = server({}, iron), r = await open({ viewport: SIZES[0], before: srv.before, mutateEnv: town }), { page } = r, F = w('friends');
    const press = () => openRow(page, 'social.blocked', 'social');
    const there = () => wait(page, ([q, i]) => { const e = document.querySelector(q + (i ? '.so-tabs [data-tab="blocked"]' : '.hs-blocks')); if (!e) return false; const b = e.getBoundingClientRect(), v = e.closest('.hs-win-body').getBoundingClientRect(); return i ? e.matches('.is-on, [aria-selected="true"], [aria-pressed="true"], [aria-current]') : b.top >= v.top && b.top < v.bottom; }, [F, iron], 12000);
    await press();
    if (!(await there())) fails.push('SM-10 Blocked players does not open the block list' + (iron ? '' : ' with the switch off'));
    await shot(page, 'small-blocked' + (iron ? '' : '-live'));
    if (iron) {
      await page.click(F + '[data-tab="friends"]').catch(() => {});
      await press();
      if (!(await there())) fails.push('SM-10 Blocked players leaves an open Friends window on another tab');
    }
    await r.ctx.close();
  }
}

/* the third party audit, 133: at 1366x768 a coming weekend's line stood in the row of the bar's second row, and the bar slid left over Loot, Combat and Chat */
async function eventLine(open, shot, fails) {
  const H = 3600000, at = (e, h) => new Date((e.hunt ? e.hunt_server_now_ms : Date.parse(e.now)) + h * H).toISOString();
  const soon = (e) => ({ id: 'glade_weekend', type: 'ground_finds', dial: 'findPm', pm: 1250, scope: ['mosslight_glade'], starts: at(e, 66), ends: at(e, 138), live: false, sized: null, lit: false, boss: null });
  /* the Christmas week's own line, on now: the longest a player reads (play review 2026-12-28) */
  const on = (e) => ({ id: 'christmas', type: 'xp_bonus', dial: 'xpPm', pm: 1250, scope: ['world'], starts: at(e, -30), ends: at(e, 118), live: true, sized: null, lit: false, boss: null });
  await Promise.all([['en', false], ['pl-PL', false], ['en', true], ['pt-BR', true]].map(async ([lang, home]) => {
    const o = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, mutateEnv: (e) => { if (home) town(e); e.live_events = [home ? on(e) : soon(e)]; if (home) e.work_day = { cap_ms: 10 * H, today_ms: 0, left_ms: 10 * H, premium: false }; e.level = { ...e.level, level: 40 }; },
      before: async (page) => { await page.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang); } });
    if (!o.up || !(await wait(o.page, () => !!document.querySelector('.hs-event') && !!document.querySelector('.hi-key[data-x="hb.second"]'), null, 8000))) fails.push('SM-11 no line or no bar in ' + lang);
    else for (const [width, height] of [[1366, 768], [1366, 641], [1440, 900], ...(home ? [[1366, 760]] : [])]) {
      /* the last one in town: the row over the bar a line taller, as tall as it stood with two lines in it. One line alone ends under the event's */
      if (height === 760) await o.page.addStyleTag({ content: '[data-hs-widget="action-bar"] .hi-town { padding-top: 30px; }' });
      await o.page.setViewportSize({ width, height });
      const seen = [];
      for (const two of ['false', 'true']) {
        await o.page.evaluate((on) => { const k = document.querySelector('.hi-key[data-x="hb.second"]'); if (k.getAttribute('aria-pressed') !== on) k.click(); }, two);
        await o.page.waitForTimeout(700);
        seen.push(await o.page.evaluate(() => {
          const stam = document.querySelector('[data-hs-widget="action-bar"] .hi-stam');
          const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
          const line = document.querySelector('.hs-event'), t = document.createRange(); t.selectNodeContents(line);
          const r = t.getBoundingClientRect();
          return { bar: box('[data-hs-widget="action-bar"]'), line: [r.left, r.top, r.right, r.bottom].map(Math.round), online: (document.querySelector('.hs-online') || {}).offsetWidth ? box('.hs-online') : null,
            stam: stam && stam.offsetWidth ? (({ left, top, right, bottom }) => [left, top, right, bottom].map(Math.round))(stam.parentElement.getBoundingClientRect()) : null };
        }));
      }
      const [one, two] = seen, where = lang + ' at ' + width + 'x' + height + (home ? ' in town ' : ' in a hunt ') + JSON.stringify(seen);
      await shot(o.page, 'sm-11-' + width + 'x' + height + '-' + lang + (home ? '-town' : ''));
      if (one.bar[0] !== two.bar[0]) fails.push('SM-11 the bar moves for its second row in ' + where);
      if (two.line[0] < two.bar[2] && two.line[3] > two.bar[1] && two.line[1] < two.bar[3]) fails.push('SM-11 the line lies on the bar in ' + where);
      const under = seen.find((x) => x.stam && x.line[0] < x.stam[2] && x.line[2] > x.stam[0] && x.line[3] > x.stam[1] && x.line[1] < x.stam[3]);
      if (under) fails.push('SM-11 the line lies under Stamina in ' + where);
      if (two.line[2] > width || (two.online && two.line[3] > two.online[1] + 2)) fails.push('SM-11 the line leaves its place in ' + where);
    }
    /* a window over its corner: the line waits, it never crosses to the window's other side, through Chat (play review 2026-12-28, 31) */
    if (home) {
      await o.page.setViewportSize({ width: 1366, height: 641 });
      await o.page.keyboard.press('b');
      await wait(o.page, () => !!document.querySelector('[data-hs-win="inventory"]'), null, 8000);
      await o.page.waitForTimeout(900);
      const lineAt = () => o.page.evaluate(() => { const w = document.querySelector('[data-hs-win="inventory"]'), e = document.querySelector('.hs-event'), a = w && w.getBoundingClientRect(), r = e.getBoundingClientRect(); return !w ? 'no Inventory' : getComputedStyle(e).visibility === 'visible' && r.width > 0 && r.right <= a.left + 2 ? 'left of the Inventory at ' + Math.round(r.left) : ''; });
      let said = ''; for (let i = 0; i < 25 && !said; i++) { said = await lineAt(); if (!said) await o.page.waitForTimeout(100); }   // a slow machine moves the line late (52732340734)
      if (said) fails.push('SM-11 with the Inventory open the line stands ' + said + ' in ' + lang);
      await shot(o.page, 'sm-11-inventory-' + lang);
    }
    await o.ctx.close();
  }));
}

async function creditsRules(open, fails) {
  const r = await up(open, fails, 'SM-7', 'credits');
  if (r.ok) {
    const said = await r.words(), links = await r.page.$$eval(w('credits') + 'a', (all) => all.map((a) => a.getAttribute('href')));
    for (const name of [...iconCredits().map((a) => a.name), ...FONTS.flatMap((f) => [f.name, f.by]), ...LIBRARIES.flatMap((l) => [l.name, l.copyright])]) if (!said.toLowerCase().includes(name.replace(/\s+/g, ' ').toLowerCase())) fails.push('SM-7 ' + name + ' is not credited');
    for (const f of FONTS) if (!links.includes(f.license)) fails.push('SM-7 ' + f.name + ' has no link to its own license');
    if (!/Recolored for the game/i.test(said)) fails.push('SM-7 the icons\' change is not said');
  }
  await r.done();
}

async function switchOff(open, fails) {
  for (const [id, q] of [['account', '.ac'], ['hud', '[data-hs-wreset]'], ['report-player', '.rpp'], ['plan-share', '.hps-paste'], ['credits', '.hs-win-body']]) {
    const r = await up(open, fails, 'SM-8', id, { iron: false });
    if (r.ok) {
      const seen = await r.page.evaluate(([i, sel]) => ({ live: !!document.querySelector('[data-hs-win="' + i + '"] ' + sel), iron: document.querySelectorAll('.sm, .sm-host').length,
        asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /small-iron\/(?!door)|iron-small/.test(u)) }), [id, q]);
      if (!seen.live || seen.iron || seen.asked.length) fails.push('SM-8 with the switch off ' + id + ' is not the live window: ' + JSON.stringify(seen));
    }
    await r.done();
  }
}

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('SM-1')) await looks(open, shot, fails);
    if (runs('SM-2', 'SM-3')) await accountRules(open, shot, fails);
    if (runs('SM-3')) await begun(open, shot, fails, shots);
    if (runs('SM-4')) await hudRules(open, shot, fails);
    if (runs('SM-5')) await reportRules(open, shot, fails);
    if (runs('SM-6')) await shareRules(open, shot, fails);
    if (runs('SM-7')) await creditsRules(open, fails);
    if (runs('SM-8')) await switchOff(open, fails);
    if (runs('SM-9')) await tongues(open, shot, fails);
    if (runs('SM-10')) await blockedDoor(open, shot, fails);
    if (runs('SM-11')) await eventLine(open, shot, fails);
  });
}
const MUTANTS = [
  ['SM-1 how to report runs past the side in Portuguese', 'src/styles/iron-small.css', '.ik-row > b { min-width: 0; white-space: normal; text-align: right; }', '.ik-row > b { white-space: nowrap; }'],
  ['SM-1 a plan\'s long setting names take the room of its values', 'src/styles/iron-small.css', 'grid-template-columns: fit-content(236px) minmax', 'grid-template-columns: auto minmax'],
  ['SM-1 a small screen keeps the large rows', 'src/styles/iron-small.css', '.sm .ik-row { line-height: 1.34; }', '.sm .ik-row { line-height: 1.8; }'],
  ['SM-2 Delete lights with no password', DIR + 'account.js', 'wordTyped(word.value) && !!pass.value', 'wordTyped(word.value)'],
  ['SM-2 Cancel keeps what was typed', DIR + 'account.js', "for (const f of root.querySelectorAll('input')) f.value = '';", ''],
  ['SM-4 Reset Layout is lit with nothing to reset', DIR + 'layout.js', 'off: !changed && !windowMoved(ctx)', 'off: false'],
  ['SM-3 Keep Account sends without waiting', 'src/app/iron/leaving.js', "if (r.code === 'purge_started') {", "if (r.code === 'never') {"],
  ['SM-3 a week just asked for reads as six days', 'src/app/iron/leaving.js', 'Math.round(ms / DAY)', 'Math.floor(ms / DAY)'],
  ['SM-3 the way back forgets the date', 'src/app/iron/leaving.js', "IK.row(t('annex.lv_date'), localDay(at))", "''"],
  ['SM-4 Reset does not ask', DIR + 'layout.js', "markup(root.querySelector('.sm-hl-do'), asks ?", "markup(root.querySelector('.sm-hl-do'), true ?"],
  ['SM-4 the question makes the window taller', 'src/styles/iron-small.css', '.sm-hl > .sm-foot { min-height: 42px; }', '.sm-hl > .sm-foot { min-height: 30px; }'],
  ['SM-4 a row does not mark its panel', DIR + 'layout.js', "if (panel && !inside) cls(panel, 'is-marked', ev.type === 'mouseover');", ''],
  ['SM-5 a report with no reason can be sent', DIR + 'report.js', "'disabled', !f.reason || busy", "'disabled', busy"],
  ['SM-5 every report blocks', 'src/shell/windows/report-player.js', 'const block = blockIn(body).checked && ', 'const block = '],
  ['SM-6 a broken code says nothing', DIR + 'share.js', "text(said, wrong ? t('share.err_' + sc.error) : '');", ''],
  ['SM-7 the libraries lose their authors', DIR + 'credits.js', 'esc(l.license), l.copyright)', "esc(l.license), '')"],
  ['SM-5 a Block takes the reported line off the page', DIR + 'report.js', 'lineIn(social, r) || (streamerOn() ? null : f.line) || null', 'lineIn(social, r)'],
  ['SM-6 Current counts the plan, not what is learned', 'src/session/plan-share.js', 'learned: have ? pointsIn(have) : null', 'learned: have ? pointsIn(plan.build) : null'],
  ['SM-6 saved talents do not say where they went', DIR + 'share.js', "saves = sends || r.state === 'kept'", 'saves = sends'],
  ['SM-6 a refused Copy leaves the code unselected', 'src/shell/windows/plan-share.js', 'if (!ok) { out.focus(); out.select(); }', ''],
  ['SM-9 the page\'s name lies over the window\'s', 'src/styles/iron.css', '.hs-win-crumb { display: none; }', '.hs-win-crumb { }'],
  ['SM-9 the account\'s two lists stand one over the other', 'src/styles/iron-small.css', '.is-facts { grid-template-columns: auto auto; ', '.is-facts { grid-template-columns: 1fr; '],
  ['SM-9 the button is as narrow as its English word', 'src/styles/iron-small.css', 'minmax(0, 1fr) 132px', 'minmax(0, 1fr) 72px'],
  ['SM-10 Settings opens Friends where it was', 'src/shell/windows/settings.js', 'if (r && r.open && r.tab) ctx.wm.openTab(r.open, r.tab);', 'if (r && r.open && r.tab) ctx.show(r.open);'],
  ['SM-10 the new Settings opens Friends where it was', 'src/shell/windows/settings-iron.js', 'if (r && r.open && r.tab) ctx.wm.openTab(r.open, r.tab); else ', ''],
  ['SM-10 Friends does not take the tab it was asked for', 'src/shell/windows/friends.js', 'if (want) { st.tab = want; st.pick = null; }', ''],
  ['SM-11 the bar slides for the line', 'src/shell/shell.js', "hud.isMoved('events') || !besideBar(o, e)", 'true'],
  ['SM-11 the line runs under Stamina in town', 'src/shell/iron-place.js', 'stam && stam.parentElement', 'null'],
  ['SM-11 the line crosses to the other side of a window', 'src/styles/iron-hud.css', '.is-events.is-beside { visibility: hidden; }', '.is-events.is-beside { }'],
  ['SM-11 the line keeps to one line', 'src/styles/iron-hud.css', '.hs-event { display: block; text-align: right; white-space: normal; text-wrap: balance; }', '.hs-event { }'],
  ['SM-8 the new Account is drawn for everyone', 'src/shell/windows/social-iron/door.js', 'uiIron(', '!uiIron('],
];
async function main() {
  const g = { guard: 'tests/small-iron.mjs', green: 'Account, HUD Layout, Report Player, Share Plan and Credits stand whole at both sizes, each press sends its one intent and says the server\'s answer; the switch off is the live windows',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
