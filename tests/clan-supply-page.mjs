#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/clan-supply-page.mjs — SUPPLY REQUESTS' TAB IN THE REAL PAGE (src/shell/windows/clan-supply-pane.js, src/session/clan-supply.js).
//
//   node tests/clan-supply-page.mjs            every rule, on a stub server answering as 3903-clan-requests.sql does
//   node tests/clan-supply-page.mjs --mutate   every planted defect must turn its rule RED
//   ... --shots DIR                            the tab in each stand, in three languages, for the visual gate
//
//   CR-1  no `supply` from the server, no tab; with one, the tab in all three languages has its foot in view and no word cut, on a small screen, a tall one and in a hunt
//   CR-2  Send offers no more than is held, wanted and left today, sends ONE hr_clan_give naming the request picked with a key, and says what went; a day spent, or an account under three days old, offers none
//   CR-3  the picker's search is TYPED into, one key at a time; a good and an amount pressed send ONE hr_clan_ask; no amount is over the day's worth
//   CR-4  one's own request asks before it is cancelled, and a second cannot be asked while it stands
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-74 | Supply Requests' tab - what can be sent, a search that takes typing, one intent a press, Cancel asks first
// ci-run: node tests/clan-supply-page.mjs
// ci-run: node tools/mutant-gate.mjs node tests/clan-supply-page.mjs --mutate
// mutant-anchors: src/styles/iron-social.css src/shell/windows/clan-supply-pane.js src/shell/windows/clan-iron.js src/session/clan-supply.js
// ════════════════════════════════════════════════════════════════════════
import { mutate, pageRun, plain, wait } from './_alpha-windows.mjs';
import { pressBar } from './_bar.mjs';
import { waitWin } from './_client-harness.mjs';
import * as S from './_social-scenes.mjs';

const W = '[data-hs-win="clan"] ', SMALL = { width: 1366, height: 768 };

async function up(open, fails, rule, roster, o = {}) {
  const got = [], reads = { hr_clan_roster: roster, hr_clan_browser: S.clans, hr_social_state: S.friends(false), hr_social_poll: S.friends(false), hr_clan_goods: S.GOODS,
    hr_clan_ask: { ok: true }, hr_clan_ask_cancel: { ok: true }, hr_clan_give: (b) => ({ ok: true, paid: { item: 'iron_bar', qty: b.p_qty } }) };
  const before = async (page) => {
    await page.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l) localStorage.setItem('hr.lang', l + '@1'); }, o.lang || '');
    for (const [name, answer] of Object.entries(reads)) await page.route(new RegExp('/' + name + '(\\?|$)'), (r) => {
      const body = r.request().postDataJSON();
      got.push([name, body]);
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(typeof answer === 'function' ? answer(body) : answer) });
    });
  };
  const r = await open({ viewport: o.viewport || SMALL, before, mutateEnv: o.env || S.alone, shippedFonts: true, oneHero: false }), page = r.page;
  if (r.up) await pressBar(page, 'clan');
  const ok = r.up && (await waitWin(page, 'clan', 9000)) && await wait(page, (q) => (document.querySelector(q + '.so') || { innerText: '' }).innerText.length > 60, W, 12000);
  if (!ok) fails.push(rule + ' CONTROL: the Clan window did not open');
  const words = (q) => page.$eval(W + q, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const has = async (q) => !!(await page.$(W + q));
  const click = async (q) => { await page.click(W + q, { timeout: 4000 }).catch(() => fails.push(rule + ' no press ' + q)); await page.waitForTimeout(350); };
  const sent = (n) => got.filter(([x]) => x === n).map(([, b]) => b);
  if (ok && o.tab !== false) await click('[data-tab="supply"]');
  return { ok, page, words, has, click, sent, done: async () => { if (r.errors.length) fails.push(rule + ' console errors: ' + r.errors.slice(0, 2).join(' | ')); await r.ctx.close(); } };
}

/* the foot inside the window, nothing cut */
const LOOK = (q) => {
  const so = document.querySelector(q + '.so'), win = so.closest('.hs-win').getBoundingClientRect(), foot = so.querySelector('.so-foot').getBoundingClientRect(), seen = (e) => e.getClientRects().length > 0;
  const cut = [...so.querySelectorAll('.so-foot button, .so-req-n > *, .so-req-b > small, .so-cs .ik-row > *, .so-cs-n button, .ik-tab')].filter((e) => seen(e) && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || (e.closest('.ik-row') && e.getBoundingClientRect().right > e.closest('.ik-row').getBoundingClientRect().right + 1))).map((e) => e.innerText);
  const feet = [...so.querySelectorAll('.so-foot button')].map((e) => e.getBoundingClientRect());
  return { cut, foot: foot.height > 15 && foot.bottom < win.bottom - 8 && feet.every((b) => b.left >= win.left && b.right <= win.right), list: so.querySelector('.so-cs-list').getBoundingClientRect().height > 90, wide: so.scrollWidth <= so.clientWidth + 1 && so.scrollHeight <= so.clientHeight + 1 };
};

async function looks(open, fails, shot) {
  const none = await up(open, fails, 'CR-1', S.roster('leader'), { tab: false });
  if (none.ok && await none.has('[data-tab="supply"]')) fails.push('CR-1 the tab stands with nothing from the server');
  await none.done();
  const jobs = [];
  for (const stand of ['open', 'mine', 'pick']) for (const lang of ['', 'pt-BR', 'pl-PL']) jobs.push([stand, lang, SMALL, false]);
  jobs.push(['none', '', SMALL, false], ['open', '', { width: 1920, height: 1080 }, false], ['open', '', SMALL, true]);
  const one = async ([stand, lang, viewport, hunt]) => {
    const r = await up(open, fails, 'CR-1', S.clanSupply(stand === 'pick' ? 'none' : stand), { lang, viewport, env: hunt ? S.inHunt(S.alone) : S.alone });
    if (r.ok) {
      if (stand === 'pick') { await r.click('[data-hs-act="cs-ask"]'); await wait(r.page, (q) => !!document.querySelector(q + '.so-cs-grid'), W, 5000); await r.click('[data-hs-act="cs-item"][data-id="iron_arrows"]'); await r.page.mouse.move(5, 5); }
      await r.page.waitForTimeout(300);
      const l = await r.page.evaluate(LOOK, W), at = stand + (lang && '-' + lang) + (hunt ? '-hunt' : '') + '-' + viewport.width;
      await shot(r.page, 'clan-supply-' + at);
      if (l.cut.length || !l.foot || !l.list || !l.wide) fails.push('CR-1 the tab at ' + at + ' reads ' + JSON.stringify(l));
    }
    await r.done();
  };
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
}

async function sends(open, fails) {
  const o = await up(open, fails, 'CR-2', S.clanSupply('open'));
  if (o.ok) {
    /* Iron Bar: 160 wanted, 400 held, 900 left of the day */
    const all = await o.page.$$eval(W + '[data-hs-act="cs-give"]', (b) => b.map((e) => Number(e.dataset.n)));
    if (all.at(-1) !== 160 || all.length > 3) fails.push('CR-2 Iron Bar, 160 wanted, offers ' + JSON.stringify(all));
    await o.click('.so-req[data-id="' + S.id(42) + '"]');
    const few = await o.page.$$eval(W + '[data-hs-act="cs-give"]', (b) => b.map((e) => Number(e.dataset.n)));
    if (few.at(-1) !== 60) fails.push('CR-2 Bones, 60 held of 500 wanted, offers ' + JSON.stringify(few));
    await o.click('.so-req[data-id="' + S.id(43) + '"]');
    if (await o.has('[data-hs-act="cs-give"]')) fails.push('CR-2 Send stands for goods not held');
    await o.click('.so-req[data-id="' + S.id(41) + '"]'); await o.click('[data-hs-act="cs-give"][data-n="160"]');
    const b = o.sent('hr_clan_give');
    if (b.length !== 1 || b[0].p_request !== S.id(41) || b[0].p_qty !== 160 || !b[0].p_idem || b[0].p_slot !== 0) fails.push('CR-2 Send sent ' + JSON.stringify(b));
    if (!/160.*Wren|Wren.*160/.test(await o.words('.so-foot'))) fails.push('CR-2 what went reads ' + JSON.stringify(await o.words('.so-foot')));
  }
  await o.done();
  for (const stand of ['spent', 'young']) {
  const s = await up(open, fails, 'CR-2', S.clanSupply(stand));
  if (s.ok && (await s.has('[data-hs-act="cs-give"]') || (stand === 'young') !== /Sending Opens In/.test(await s.words('.so-cs-side')))) fails.push('CR-2 Send stands for an account ' + stand + ', or its page reads ' + JSON.stringify(await s.words('.so-cs-side')));
  await s.done();
  }
}

async function asks(open, fails) {
  const o = await up(open, fails, 'CR-3', S.clanSupply('none'));
  if (o.ok) {
    await o.click('[data-hs-act="cs-ask"]');
    await wait(o.page, (q) => !!document.querySelector(q + '.so-cs-grid'), W, 5000);
    await o.page.click(W + '.so-cs input'); await o.page.keyboard.type('iron bar', { delay: 40 }); await o.page.waitForTimeout(250);
    const [typed, shown] = await o.page.evaluate((q) => [document.querySelector(q + '.so-cs input').value, [...document.querySelectorAll(q + '[data-hs-act="cs-item"]')].map((e) => e.dataset.id)], W);
    if (typed !== 'iron bar' || shown.join() !== 'iron_bar') fails.push('CR-3 typed, the search holds ' + JSON.stringify([typed, shown]));
    await o.click('[data-hs-act="cs-item"][data-id="iron_bar"]');
    const ns = await o.page.$$eval(W + '[data-hs-act="cs-qty"]', (b) => b.map((e) => Number(e.dataset.id)));
    if (ns.at(-1) !== 1000 || ns.some((n) => n * 30 > 30000)) fails.push('CR-3 at 30 gp each the amounts are ' + JSON.stringify(ns));
    await o.click('[data-hs-act="cs-qty"][data-id="250"]'); await o.click('[data-hs-act="cs-go"]');
    const b = o.sent('hr_clan_ask');
    if (b.length !== 1 || b[0].p_item !== 'iron_bar' || b[0].p_qty !== 250) fails.push('CR-3 the request sent ' + JSON.stringify(b));
    if (await o.has('.so-cs-grid')) fails.push('CR-3 the picker stays after a request');
    await o.click('[data-hs-act="cs-ask"]'); await o.page.click(W + '.so-cs input'); await o.page.keyboard.type('alpha'); await o.page.waitForTimeout(250);
    await o.click('[data-hs-act="cs-item"][data-id="alpha_fang"]');
    const dear = await o.page.$$eval(W + '[data-hs-act="cs-qty"]', (x) => x.map((e) => Number(e.dataset.id)));
    if (dear.at(-1) !== 50) fails.push('CR-3 at 450 gp each the amounts are ' + JSON.stringify(dear));
  }
  await o.done();
  const m = await up(open, fails, 'CR-4', S.clanSupply('mine'));
  if (m.ok) {
    if (await m.has('[data-hs-act="cs-ask"]')) fails.push('CR-4 a second request can be asked for');
    await m.click('.so-req.is-me'); await m.click('[data-hs-act="cs-cancel"]');
    if (m.sent('hr_clan_ask_cancel').length || !/\?/.test(await m.words('.so-foot'))) fails.push('CR-4 Cancel Request went unasked');
    await m.click('[data-hs-act="so-yes"]');
    if (m.sent('hr_clan_ask_cancel').length !== 1) fails.push('CR-4 the yes sent ' + m.sent('hr_clan_ask_cancel').length);
  }
  await m.done();
}

const checks = (over, shots, opts) => pageRun(over, shots, opts, null, async ({ fails, open, shot, runs }) => {
  if (runs('CR-1')) await looks(open, fails, shot);
  if (runs('CR-2')) await sends(open, fails);
  if (runs('CR-3') || runs('CR-4')) await asks(open, fails);
});

const PANE = 'src/shell/windows/clan-supply-pane.js';
const MUTANTS = [
  ['CR-1 the tab stands with nothing sent', 'src/shell/windows/clan-iron.js', "...(r.supply ? [['supply', t('clansupply.tab'), r.supply.list", "...(true ? [['supply', t('clansupply.tab'), (r.supply || { list: [] }).list"],
  ['CR-1 the side page runs out of the window', 'src/styles/iron-social.css', '.so-cs { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr) 300px;', '.so-cs { flex: 1; display: grid; grid-template-columns: minmax(700px, 1fr) 300px;'],
  ['CR-2 Send names another request', PANE, 'run(giveSupply(ctx.account, ctx.character, id,', 'run(giveSupply(ctx.account, ctx.character, s.list[1].id,'],
  ['CR-2 Send stands whatever is held', PANE, 'const most = mostFor(s, q),', 'const most = q.qty - q.given,'],
  ['CR-3 a key press never reaches the search', PANE, "if (ev.type !== 'input') return false; form.query", "if (ev.type !== 'input') return true; form.query"],
  ['CR-3 an amount over the day is offered', PANE, 'REQUEST_AMOUNTS.filter((n) => n <= max)', 'REQUEST_AMOUNTS.slice()'],
  ['CR-4 Cancel goes unasked', PANE, "return wait('supply:' + id, t('clansupply.cancel_ask', { item: nTimes(q.item, q.qty) }), t('clansupply.cancel'), () => run(cancelSupply(ctx.account), t('clansupply.cancelled')));", "{ run(cancelSupply(ctx.account), t('clansupply.cancelled')); return true; }"],
  ['CR-4 a second request can be asked for', PANE, "(own ? '' : btn(t('clansupply.ask')", "(false ? '' : btn(t('clansupply.ask')"],
];
const g = { guard: 'tests/clan-supply-page.mjs', green: 'Supply Requests offer no more than can go, send one intent a press, take typing in the search and ask before a request is cancelled', checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
