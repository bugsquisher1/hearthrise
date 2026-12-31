#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/clan-map-page.mjs — THE TORN MAP'S TAB AND FINDING A CLAN, IN THE REAL PAGE (src/shell/windows/clan-map-pane.js, clan-iron.js, social-watch.js).
//
//   node tests/clan-map-page.mjs               every rule, on a stub server answering as 3900-clan-doors.sql and 3902-clan-map.sql do
//   node tests/clan-map-page.mjs --mutate      every planted defect must turn its rule RED
//   ... --shots DIR                            the tab in each stand, in three languages, for the visual gate
//
//   CM-1  no `map` from the server, no tab; with one, the tab in all three languages has its foot in view and no word cut, on a small screen, a tall one and in a hunt
//   CM-2  a scrap nobody has shared says only Not Shared; Share Scrap sends ONE hr_clan_map_share
//   CM-3  a creature pressed shows its own facts as the Bestiary has them; Start Dig sends ONE hr_clan_map_dig naming it, and a dig already begun asks first
//   CM-4  a creature ruled out is struck out and cannot be dug for; a found map gives Collect Chest, ONE hr_clan_map_collect with a key, also in no clan at all
//   CM-5  an account in no clan, from Level 10, is told once that open clans are playing; under Level 10 it is not; a clan card shows who hunted lately
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-73 | The Torn Map's tab - scraps kept until shared, one intent a press, a change of dig asks first
// ci-run: node tests/clan-map-page.mjs
// ci-run: node tools/mutant-gate.mjs node tests/clan-map-page.mjs --mutate
// mutant-anchors: src/styles/iron-social.css src/shell/windows/clan-map-pane.js src/shell/windows/clan-iron.js src/shell/social-watch.js src/session/clan-map.js
// ════════════════════════════════════════════════════════════════════════
import { mutate, pageRun, plain, wait } from './_alpha-windows.mjs';
import { pressBar } from './_bar.mjs';
import { waitWin } from './_client-harness.mjs';
import * as S from './_social-scenes.mjs';

const W = '[data-hs-win="clan"] ', SMALL = { width: 1366, height: 768 };
const OK = { ok: true };

async function up(open, fails, rule, roster, o = {}) {
  const got = [], reads = { hr_clan_roster: roster, hr_clan_browser: S.clans, hr_social_state: S.friends(false), hr_social_poll: S.friends(false), hr_clan_map_share: OK, hr_clan_map_dig: OK, hr_clan_map_collect: { ok: true, paid: { item: 'cache_hasks_ford', qty: 3 } } };
  const before = async (page) => {
    await page.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (l) localStorage.setItem('hr.lang', l + '@1'); }, o.lang || '');
    for (const [name, answer] of Object.entries(reads)) await page.route(new RegExp('/' + name + '(\\?|$)'), (r) => {
      const body = r.request().postDataJSON();
      got.push([name, body]);
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(typeof answer === 'function' ? answer(body) : answer) });
    });
  };
  const r = await open({ viewport: o.viewport || SMALL, before, mutateEnv: o.env || S.alone, shippedFonts: true, oneHero: false }), page = r.page;
  if (r.up && !o.shut) await pressBar(page, 'clan');
  const ok = r.up && (o.shut || ((await waitWin(page, 'clan', 9000)) && await wait(page, (q) => (document.querySelector(q + '.so') || { innerText: '' }).innerText.length > 60, W, 12000)));
  if (!ok) fails.push(rule + ' CONTROL: the Clan window did not open');
  const words = (q) => page.$eval(W + q, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const has = async (q) => !!(await page.$(W + q));
  const click = async (q) => { await page.click(W + q, { timeout: 4000 }).catch(() => fails.push(rule + ' no press ' + q)); await page.waitForTimeout(350); };
  const sent = (n) => got.filter(([x]) => x === n).map(([, b]) => b);
  if (ok && !o.shut && o.tab !== false) await click('[data-tab="map"]');
  return { ok, page, words, has, click, sent, done: async () => { if (r.errors.length) fails.push(rule + ' console errors: ' + r.errors.slice(0, 2).join(' | ')); await r.ctx.close(); } };
}

/* the foot inside the window, no press and no scrap's word cut */
const LOOK = (q) => {
  const so = document.querySelector(q + '.so'), win = so.closest('.hs-win').getBoundingClientRect(), foot = so.querySelector('.so-foot').getBoundingClientRect(), seen = (e) => e.getClientRects().length > 0;
  const over = (e) => (e.parentElement.matches('.ik-row') && e.getBoundingClientRect().right > e.parentElement.getBoundingClientRect().right + 1) || e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3;
  const cut = [...so.querySelectorAll('.so-foot button, .so-scrap > *, .so-dig > *, .so-cm-g > span, .so-cm .ik-row > *, .so-cm .so-at b')].filter((e) => seen(e) && over(e)).map((e) => e.innerText);
  const off = [...so.querySelectorAll('.so-foe')].filter((e) => { const r = e.getBoundingClientRect(), b = e.closest('.so-cm-foes').getBoundingClientRect(); return r.right > b.right + 1; }).length;
  for (const e of so.querySelectorAll('.so-scrap > span')) if (e.getBoundingClientRect().bottom > e.parentElement.getBoundingClientRect().bottom - 5) cut.push('off the paper: ' + e.innerText);
  const map = so.querySelector('.so-map').getBoundingClientRect();
  return { cut, off, foot: foot.height > 15 && foot.bottom < win.bottom - 8, map: map.height > 90 && map.right <= win.right, wide: so.scrollWidth <= so.clientWidth + 1 && so.scrollHeight <= so.clientHeight + 1 };
};

async function looks(open, fails, shot) {
  const none = await up(open, fails, 'CM-1', S.roster('leader'), { tab: false });
  if (none.ok && await none.has('[data-tab="map"]')) fails.push('CM-1 the tab stands with no map from the server');
  await none.done();
  const jobs = [];
  for (const stand of ['open', 'dig', 'won', 'none']) for (const lang of stand === 'none' ? [''] : ['', 'pt-BR', 'pl-PL']) jobs.push([stand, lang, SMALL, false]);
  jobs.push(['dig', '', { width: 1920, height: 1080 }, false], ['dig', '', SMALL, true]);
  const one = async ([stand, lang, viewport, hunt]) => {
    const r = await up(open, fails, 'CM-1', S.clanMap(stand), { lang, viewport, env: hunt ? S.inHunt(S.alone) : S.alone });
    if (r.ok) {
      await r.page.waitForTimeout(300);
      const l = await r.page.evaluate(LOOK, W), at = stand + (lang && '-' + lang) + (hunt ? '-hunt' : '') + '-' + viewport.width;
      await shot(r.page, 'clan-map-' + at);
      if (l.cut.length || l.off || !l.foot || !l.map || !l.wide) fails.push('CM-1 the tab at ' + at + ' reads ' + JSON.stringify(l));
    }
    await r.done();
  };
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
}

async function presses(open, fails, shot) {
  const o = await up(open, fails, 'CM-2', S.clanMap('open'));
  if (o.ok) {
    const [mine, held] = [await o.words('.so-scrap:nth-child(2)'), await o.words('.so-scrap:nth-child(4)')];
    if (!/^Level 20 or more Maela$/.test(mine) || held !== 'Not Shared Hesk') fails.push('CM-2 the scraps read ' + JSON.stringify([mine, held]));
    await o.click('[data-hs-act="cm-share"]');
    if (o.sent('hr_clan_map_share').length !== 1) fails.push('CM-2 one press sent ' + o.sent('hr_clan_map_share').length + ' shares');
  }
  if (o.ok) {
    const foe = o.page.locator(W + '.so-foe').nth(2), id = await foe.getAttribute('data-id'), name = await foe.getAttribute('aria-label');
    await foe.click(); await o.page.waitForTimeout(300);
    const side = await o.words('.so-cm-side');
    if (!side.includes(name) || !/Weak to|Resists/.test(side) || !/Defeats Required 300/.test(side)) fails.push('CM-3 ' + name + ' picked reads ' + JSON.stringify(side));
    await o.click('[data-hs-act="cm-dig"]');
    const b = o.sent('hr_clan_map_dig');
    if (b.length !== 1 || b[0].p_monster !== id) fails.push('CM-3 Start Dig sent ' + JSON.stringify(b));
  }
  await o.done();
  const d = await up(open, fails, 'CM-3', S.clanMap('dig'));
  if (d.ok) {
    if (!/142 \/ 300/.test(await d.words('.so-cm-side'))) fails.push('CM-3 the dig begun does not show its count');
    await d.page.locator(W + '.so-foe:not(.is-out)').first().click(); await d.page.waitForTimeout(300);
    await d.click('[data-hs-act="cm-dig"]');
    if (!/Change to .+\? Progress on .+ is lost\./.test(await d.words('.so-foot')) || d.sent('hr_clan_map_dig').length) fails.push('CM-3 a change of dig went unasked: ' + JSON.stringify(await d.words('.so-foot')));
    await shot(d.page, 'clan-map-change');
    await d.click('[data-hs-act="so-yes"]');
    if (d.sent('hr_clan_map_dig').length !== 1) fails.push('CM-3 the yes sent ' + d.sent('hr_clan_map_dig').length);
    await d.page.locator(W + '.so-foe.is-out').first().click(); await d.page.waitForTimeout(300);
    if (await d.has('[data-hs-act="cm-dig"]') || !/Ruled Out/.test(await d.words('.so-cm-side'))) fails.push('CM-4 a creature ruled out can be dug for');
  }
  await d.done();
  for (const [who, base] of [['a member', S.roster('member')], ['an account in no clan', S.clanless]]) {
    const w = await up(open, fails, 'CM-4', S.clanMap('won', base));
    if (w.ok) {
      await w.click('[data-hs-act="cm-collect"]');
      const b = w.sent('hr_clan_map_collect');
      if (b.length !== 1 || !b[0].p_idem || b[0].p_slot !== 0) fails.push('CM-4 Collect Chest by ' + who + ' sent ' + JSON.stringify(b));
      if (!/×3/.test(await w.words('.so-foot'))) fails.push('CM-4 the chest collected by ' + who + ' reads ' + JSON.stringify(await w.words('.so-foot')));
    }
    await w.done();
  }
}

async function doors(open, fails, shot) {
  const lone = { ...S.clanless, invites: [], requests: [], open_clans: 3 }, at = (lv) => (e) => { S.alone(e); S.levelTo(e, lv); };
  for (const [lv, told] of [[14, true], [6, false]]) {
    const r = await up(open, fails, 'CM-5', lone, { env: at(lv), shut: true });
    if (r.ok) {
      const said = await wait(r.page, () => /3 open clans have active members/.test(document.body.innerText), null, told ? 9000 : 3000);
      if (!!said !== told) fails.push('CM-5 at Level ' + lv + ' the notice of open clans is ' + (said ? 'said' : 'missing'));
      if (told) await shot(r.page, 'clan-map-open-clans');
    }
    await r.done();
  }
  const f = await up(open, fails, 'CM-5', { ...lone }, { tab: false });
  if (f.ok) {
    await f.click('[data-tab="find"]');
    await wait(f.page, (q) => !!document.querySelector(q + '.so-mem.is-clan'), W, 5000);
    await f.click('.so-mem.is-clan');
    const page = await f.words('.so');
    if (!/Hunted in Last 3 Days\s*4/i.test(page)) fails.push('CM-5 a clan picked reads ' + JSON.stringify(page));
    await shot(f.page, 'clan-map-find');
  }
  await f.done();
}

const checks = (over, shots, opts) => pageRun(over, shots, opts, null, async ({ fails, open, shot, runs }) => {
  if (runs('CM-1')) await looks(open, fails, shot);
  if (runs('CM-2') || runs('CM-3') || runs('CM-4')) await presses(open, fails, shot);
  if (runs('CM-5')) await doors(open, fails, shot);
});

const PANE = 'src/shell/windows/clan-map-pane.js';
const MUTANTS = [
  ['CM-1 the tab stands without a map', 'src/shell/windows/clan-iron.js', 'const hasMap = (r) => !!r.map;', 'const hasMap = () => true;'],
  ['CM-1 a name under two lines falls off the paper', 'src/styles/iron-social.css', 'padding: 88px 22px 0;', 'padding: 106px 22px 0;'],
  ['CM-2 a held scrap says what it says', PANE, "s.fact ? '<small>'", "true ? '<small>'"],
  ['CM-2 Share does nothing', PANE, 'run(shareScraps(ctx.account)', 'void ((ctx.account)'],
  ['CM-3 a change of dig goes unasked', PANE, 'if (p.dig.old && p.dig.old.have > 0)', 'if (false)'],
  ['CM-3 the dig names another creature', PANE, 'const f = p.dig.foe,', 'const f = m.map.foes[0],'],
  ['CM-4 a creature ruled out can be dug for', PANE, 'out.pick && !out.pick.out', 'out.pick'],
  ['CM-4 the chest is kept from who left the clan', 'src/shell/windows/clan-iron.js', "hasMap(r) && st.tab === 'map' ? 'map' : noneTab(st, r)", 'noneTab(st, r)'],
  ['CM-5 nobody is told of open clans', 'src/shell/social-watch.js', "('clan') && !lonely())", "('clan'))"],
  ['CM-5 a new hero is told of clans too', 'src/shell/social-watch.js', 'const CLAN_LEVEL = 10;', 'const CLAN_LEVEL = 1;'],
];
const g = { guard: 'tests/clan-map-page.mjs', green: 'the Torn Map keeps a scrap to its holder, sends one intent a press and asks before a dig is changed; an account in no clan is told of open ones once', checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
