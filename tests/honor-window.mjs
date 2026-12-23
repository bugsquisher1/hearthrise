#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/honor-window.mjs — THE ROLL OF HONOR ON SCREEN, IN A REAL CHROMIUM (lane/b-leaderboards).
//
//   node tests/honor-window.mjs            the rules
//   node tests/honor-window.mjs --mutate   every planted defect must turn a NAMED rule RED (stopping at the first); a throw, a plant
//                                          that does not parse or a line with no HP id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//   node tests/honor-window.mjs --shots <dir>   also write the desktop and phone screenshots
//
// mutant-anchors: src/shell/windows/honor.js src/session/honor-roll.js src/data/honor-roll.js
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs); the hero is
// tests/fixtures/alpha-envelope.json ("Tyler", slot 0) in town. hr_leaderboard answers in the shape of
// 2027-02-12-leaderboard-heroes.sql (the server half is guarded by tests/leaderboard-server-source.mjs;
// the whole loop on the real chain is tests/honor-roll-world.mjs).
//   HP-1  Z opens the window with zero console errors on the Level board: the server's rows, by name, in
//         the server's order, each "Level N" with its XP; a tie shows ONE place twice (the server's place,
//         never the row's index); the viewed hero reads "Your hero", the account's other hero "Also yours";
//         the count and "Updated N minutes ago" are the server's
//   HP-2  that took ONE hr_leaderboard read naming only the board, a row count and a span: no value crosses
//   HP-3  OFF THE TOP: the viewed hero 27th of 40 is still found: "Tyler stands 27th of 40.", the rows either
//         side of it, and how far ahead the next hero up is
//   HP-4  picking an empty board (Defense; the Inner Flame board left with the old skill, Fishing's with the bench cut) asks for it once
//         and says so honestly, with how to get on
//   HP-5  a refusal reads in plain words and is asked again later, not on every tick
//   HP-6  a row that is not the server's shape is not drawn
//   HP-TRADE  a gathering or crafting board (1359-trade-boards.sql) ranks ACCOUNTS: Levels and XP, the account's row marked whichever hero is
//         viewed, the gap in XP (levels on the total); the picker heads them Gathering and Crafting
//   HP-7  the boards offered are the server's sourced ones (Level, Total level, the catalogue skills, the trades that ship and their total):
//         never wealth, clan power, renown, bosses or a skill no hero can have
//   HP-8  the phone (922x423): the window is a sheet no wider than 400 px, nothing overflows sideways,
//         and no text in it is under 12 px
//   HP-9  A NAME OPENS THAT HERO (Tyler 2026-12-17), on the desktop and the phone: one press on Osric is ONE hr_inspect naming him, no slot and
//         no account id, and his Inspect shows what he wears, nothing overflowing sideways and no text under 12 px
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-25, step "Roll of Honor window (play.html)"):
//  THE ROLL OF HONOR ON SCREEN (lane/b-leaderboards): Z opens it; the server's rows,
//  places (a tie is one place twice) and marks; ONE read naming a board only; the
//  viewed hero found off the top list; empty boards honest; refusals in words and not
//  hammered; only sourced boards offered; a sheet on the phone. --mutate plants nine.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, serve, SDK_STUB } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { groupOf } from './_bar.mjs';
import { judgePlanted, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const TOWN = { hunt: null, state: Object.assign(clone(BASE_ENV.state), { active_kind: 'idle', active_id: null }) };
const AT = (minAgo) => new Date(Date.now() - minAgo * 60000).toISOString();
const row = (rank, place, name, level, score, slot) => Object.assign({ rank, place, name, level, score }, slot === undefined ? {} : { mine: true, slot });
/* The Level board: a tie for 2nd; the viewed hero (slot 0) is 4th, the account's other hero (slot 1) 1st. */
const LEVEL = { ok: true, board: 'level', available: true, refreshed_at: AT(3), total: 4,
  top: [row(1, 1, 'Wennet', 12, 90210, 1), row(2, 2, 'Osric', 9, 40000), row(3, 2, 'Maela', 9, 40000), row(4, 4, 'Tyler', 6, 9001, 0),
    { rank: 5, place: 5, name: 'Broken row', level: 'nine', score: 1 }],
  mine: [row(4, 4, 'Tyler', 6, 9001, 0), row(1, 1, 'Wennet', 12, 90210, 1)].map((m, i) => Object.assign(m, {
    near: i === 0 ? [row(3, 2, 'Maela', 9, 40000), row(4, 4, 'Tyler', 6, 9001, 0)] : [row(1, 1, 'Wennet', 12, 90210, 1), row(2, 2, 'Osric', 9, 40000)] })) };
/* Total level with the viewed hero far off the top 25. */
const TOP25 = Array.from({ length: 25 }, (_, i) => row(i + 1, i + 1, 'Hero' + String.fromCharCode(65 + i), 200 - i, 200 - i));
const TOTAL = { ok: true, board: 'total_level', available: true, refreshed_at: AT(0), total: 40, top: TOP25,
  mine: [Object.assign(row(27, 27, 'Tyler', 170, 170, 0), { near: [row(26, 26, 'Corwin', 174, 174), row(27, 27, 'Tyler', 170, 170, 0), row(28, 28, 'Dunstan', 168, 168)] })] };
/* A board of ACCOUNTS (2027-02-27-gold-given.sql): the account's row is its lead hero's slot, whichever hero is on screen; the fixture's viewed hero is slot 0, its lead hero slot 1. */
const GOLD = { ok: true, board: 'gold_given', available: true, refreshed_at: AT(1), total: 2, top: [row(1, 1, 'Osric', 0, 12000), row(2, 2, 'Wennet', 0, 9000, 1)],
  mine: [Object.assign(row(2, 2, 'Wennet', 0, 9000, 1), { near: [row(1, 1, 'Osric', 0, 12000), row(2, 2, 'Wennet', 0, 9000, 1)] })] };
/* A trade's board (1359-trade-boards.sql): accounts too, by trade XP; the lead hero is slot 1. */
const trade = (board, rows2) => ({ ok: true, board, available: true, refreshed_at: AT(1), total: 2, top: rows2, mine: [Object.assign(clone(rows2[1]), { near: rows2 })] });
const MINING = trade('trade:mining', [row(1, 1, 'Osric', 14, 52000), row(2, 2, 'Wennet', 11, 40000, 1)]);
const TRADE_TOTAL = trade('trade_total', [row(1, 1, 'Osric', 31, 31), row(2, 2, 'Wennet', 30, 30, 1)]);
const EMPTY = { ok: true, board: 'skill:defense', available: true, refreshed_at: AT(1), total: 0, top: [], mine: [] };
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body, at: Date.now() });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* every window answers its key: this file tests the Leaderboards window, not the Path's reveal (tests/path-reveal.mjs; the board opens at Mosslight) */
    const load = () => Object.assign(clone(s.env), { version: ++s.version, ok: true, client_state: { showEveryWindow: { on: true, at: 1 } } });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), () => load()));
    if (name === 'hr_load' || name === 'hr-accrue') return json(load());
    if (name === 'hr_leaderboard') return json(s.refuse ? { ok: false, error: 'rate_limited' } : s.boards[body.p_board] || { ok: false, error: 'unknown_board' });
    if (name === 'hr_inspect') return json({ ok: true, id: 'aaaaaaaa-0000-4000-8000-0000000005c1', name: body.p_target, slot: 2, level: 9, title: 'the Wolfer', weapon: 'sword', role: null,
      look: { outfit: 'knight', role: 'tank', colors: null, glow: null }, stats: { max_hp: 1245, max_mana: 90 }, skills: { melee: 52, ranged: 3, magic: 1, defense: 49 },
      gear: [['helmet', 'steel_helm'], ['body', 'steel_platebody'], ['pants', 'steel_platelegs'], ['boots', 'steel_boots'], ['weapon', 'steel_sword'], ['shield', 'coppercap_shield']].map(([slot, item], i) => (
        { slot, item, temper: i + 1, ...(i % 2 ? { piece: { rarity: 'very_rare', traits: [{ id: 'first_rank', rank: 2 }, { id: 'first_rank', rank: 1 }], signature: null, il: 40 } } : {}) })) });
    return json({ ok: true });
  });
}

/* HP-9: one press on Osric's name */
async function pressName(page, s, shot) {
  const out = [];
  const asks = () => s.calls.filter((c) => c.name === 'hr_inspect').map((c) => c.body);
  await page.locator('[data-hs-win="honor"] .hr-roll:not(.hr-near) .hr-who', { hasText: 'Osric' }).click({ timeout: 4000 }).catch(() => null);
  if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="inspect"] .hi-item').length === 6, null, 5000))) out.push('HP-9 a press on Osric never showed what he wears');
  await page.waitForTimeout(900);
  if (shot) await page.screenshot({ path: shot });
  if (asks().length !== 1 || asks()[0].p_target !== 'Osric' || asks()[0].p_slot !== null) out.push('HP-9 the press asked ' + JSON.stringify(asks()));
  const m = await page.evaluate(() => {
    const w = document.querySelector('[data-hs-win="inspect"]');
    if (!w) return null;
    const b = w.querySelector('[data-hs-body]');
    const small = [...w.querySelectorAll('*')].find((e) => e.getClientRects().length && [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12);
    return { who: w.querySelector('.hi-who').textContent, over: b.scrollWidth - b.clientWidth, right: w.getBoundingClientRect().right - innerWidth, small: small ? small.className : null };
  });
  if (!m || m.who !== 'Osric the Wolfer' || m.over > 1 || m.right > 0 || m.small) out.push('HP-9 the card reads ' + JSON.stringify(m));
  return out;
}

async function signInAndPlay(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load' });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}

const readRoll = (page) => page.evaluate(() => {
  const w = document.querySelector('[data-hs-win="honor"]');
  if (!w) return null;
  const line = (li) => ({ place: li.querySelector('.hr-place').textContent, name: li.querySelector('.hr-name b').textContent,
    tag: li.querySelector('.hr-name small').textContent, value: li.querySelector('.hr-val b').textContent,
    xp: li.querySelector('.hr-val small').textContent, viewed: li.classList.contains('is-viewed') });
  return { title: w.querySelector('.hr-title').textContent,
    lines: Array.from(w.querySelectorAll('.hr-roll:not(.hr-near) > .hr-line')).map(line),
    near: Array.from(w.querySelectorAll('.hr-near > .hr-line')).map(line),
    count: w.querySelector('.hr-count').textContent, fresh: w.querySelector('.hr-fresh').textContent,
    empty: w.querySelector('.hr-empty.is-on') ? w.querySelector('.hr-empty').textContent : '',
    you: w.querySelector('.hr-you.is-on') ? w.querySelector('.hr-you-line').textContent : '',
    next: w.querySelector('.hr-you-next').textContent };
});

async function checks(overrides, shots, { stopAtFirst = false } = {}) {
  const fails = [];
  // ── HP-7 (no browser): the boards offered ──
  const dataSrc = overrides ? overrides['src/data/honor-roll.js'] : undefined;
  const data = dataSrc === undefined ? await import(pathToFileURL(join(ROOT, 'src/data/honor-roll.js')).href)
    : await import('data:text/javascript,' + encodeURIComponent(dataSrc.replace(/from '\.\//g, "from '" + pathToFileURL(join(ROOT, 'src/data')).href + '/')));
  const { SKILLS_DEF } = await import(pathToFileURL(join(ROOT, 'src/data/skills.js')).href);
  const { TRADES } = await import(pathToFileURL(join(ROOT, 'src/data/trades.js')).href);
  const sourced = new Set(['level', 'total_level', 'gold_given', 'trade_total', ...Object.keys(SKILLS_DEF).map((k) => 'skill:' + k),
    ...Object.keys(TRADES).filter((k) => TRADES[k].ships === 'v030').map((k) => 'trade:' + k)]);
  const ids = data.HONOR_BOARDS.map((b) => b.id);
  const stray = ids.filter((id) => !sourced.has(id));
  if (stray.length) fails.push('HP-7 the window offers boards no hero can be ranked on: ' + stray.join(', '));
  if (ids.length !== sourced.size || new Set(ids).size !== ids.length) fails.push('HP-7 the boards are not the ' + sourced.size + ' sourced ones, once each: ' + ids.join(', '));
  /* a mutant needs ONE red rule (tests/_mutant-verdict.mjs): HP-7's is a verdict without a browser */
  if (stopAtFirst) { if (fails.length) return fails; stopAtFirstRed(fails); }

  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const open = async (viewport, touch) => {
    const ctx = await browser.newContext({ viewport, hasTouch: !!touch, isMobile: false });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    page.setDefaultNavigationTimeout(30000);   // a page load is the machine's, not a rule (a cold load on a busy runner passed 6 s: run 44979114749 in-page-39)
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const s = { env: Object.assign(clone(BASE_ENV), clone(TOWN)), version: 1, calls: [], refuse: false,
      boards: { level: clone(LEVEL), total_level: clone(TOTAL), 'skill:defense': clone(EMPTY), gold_given: clone(GOLD), 'trade:mining': clone(MINING), trade_total: clone(TRADE_TOTAL) } };
    /* the window answers its key here: this case tests Leaderboards, not the Path's reveal of it (tests/path-reveal.mjs; lane/ux-reveal hides it until Level 16) */
    s.env.client_state = Object.assign({}, s.env.client_state, { showEveryWindow: { on: true, at: 1 } });
    await stub(page, s);
    const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
    return { ctx, page, errors, s, up };
  };
  const reads = (s) => s.calls.filter((c) => c.name === 'hr_leaderboard');
  const pick = async (page, board) => {
    await page.selectOption('[data-hs-win="honor"] select[data-hs-act="board"]', board);
    return wait(page, (b) => { const w = document.querySelector('[data-hs-win="honor"]');
      return w && w.querySelector('select').value === b && !/Loading leaderboard/.test(w.querySelector('.hr-empty').textContent || '')
        && (w.querySelector('.hr-roll:not(.hr-near) > .hr-line') || w.querySelector('.hr-empty.is-on')); }, board);
  };
  try {
    { // HP-1, HP-2, HP-3, HP-4, HP-6
      const { ctx, page, errors, s, up } = await open({ width: 1440, height: 900 });
      if (!up) fails.push('HP-1 the World never came up');
      await page.keyboard.press('z');
      const drawn = await wait(page, () => document.querySelectorAll('[data-hs-win="honor"] .hr-roll:not(.hr-near) > .hr-line').length >= 4);
      const r = await readRoll(page);
      if (!drawn || !r) fails.push('HP-1 Z did not open Leaderboards with the server\'s rows');
      /* Tyler 2026-11-01: "Just leaderboards is fine": the window's title, and its line's name and key in the bar's Social menu (tests/_bar.mjs). */
      const title = await page.evaluate(() => document.querySelector('[data-hs-win="honor"] .hs-win-title').textContent);
      await page.click('.hs-launchers [data-hs-group="' + groupOf('honor') + '"]', { timeout: 2500 }).catch(() => null);
      const line = await page.evaluate(() => { const b = document.querySelector('.hs-launch-menu [data-hs-open="honor"]');
        return b ? [b.querySelector('.hs-launch-label').textContent, (b.querySelector('.hs-launch-key') || {}).textContent] : null; });
      if (await page.$('.hs-launch-menu')) await page.keyboard.press('Escape');   // Esc over the menu shuts it alone (tests/top-bar.mjs TB-4)
      const named = [title].concat(line || []);
      if (named.join('|') !== 'Leaderboards|Leaderboards|Z') fails.push('HP-1 the window and its line are named ' + JSON.stringify(named));
      else {
        const got = r.lines.map((l) => [l.place, l.name, l.value, l.xp].join(' ')).join(' | ');
        const want = '1st Wennet Level 12 90,210 XP | 2nd Osric Level 9 40,000 XP | 2nd Maela Level 9 40,000 XP | 4th Tyler Level 6 9,001 XP';
        /* one rule id a line (tests/_mutant-verdict.mjs ruleOf): a fifth row is the unshaped one drawn (HP-6), else the places (HP-1) */
        if (got !== want) fails.push((r.lines.length > 4 ? 'HP-6' : 'HP-1') + ' the roll reads "' + got + '", the server said "' + want + '"');
        const tags = r.lines.map((l) => l.name + ':' + (l.tag || '-') + (l.viewed ? '*' : '')).join(' ');
        if (tags !== 'Wennet:Same Account Osric:- Maela:- Tyler:You*') fails.push('HP-1 the marks read ' + tags);
        if (r.title !== 'Level' || r.count !== '4 heroes on this board' || r.fresh !== 'Updated 3 minutes ago') fails.push('HP-1 the heading reads ' + JSON.stringify([r.title, r.count, r.fresh]));
        if (r.you !== 'Rank: 4th of 4' || r.next !== 'Next Rank: Maela, 30,999 XP ahead') fails.push('HP-1 the standing reads ' + JSON.stringify([r.you, r.next]));
        if (r.near.length) fails.push('HP-1 a hero on the top list is drawn twice (the rows around it)');
      }
      if (shots) await page.screenshot({ path: join(shots, 'honor-desktop.png') });
      const first = reads(s);
      const keys = first.length ? Object.keys(first[0].body).sort().join(',') : '';
      if (first.length !== 1 || keys !== 'p_board,p_limit,p_span' || first[0].body.p_board !== 'level')
        fails.push('HP-2 opening sent ' + first.length + ' read(s) with ' + JSON.stringify(first.map((c) => c.body)));
      if (!(await pick(page, 'total_level'))) fails.push('HP-3 Total level never drew');
      const t = await readRoll(page);
      if (t.lines.length !== 25 || t.lines.some((l) => l.viewed)) fails.push('HP-3 the top 25 is ' + t.lines.length + ' rows (viewed marked: ' + t.lines.some((l) => l.viewed) + ')');
      if (t.you !== 'Rank: 27th of 40' || t.next !== 'Next Rank: Corwin, 4 levels ahead') fails.push('HP-3 off the top the standing reads ' + JSON.stringify([t.you, t.next]));
      if (t.near.map((l) => l.place + ' ' + l.name + (l.viewed ? '*' : '')).join(', ') !== '26th Corwin, 27th Tyler*, 28th Dunstan') fails.push('HP-3 the rows around the hero read ' + JSON.stringify(t.near));
      if (t.fresh !== 'Updated just now') fails.push('HP-3 the stamp reads ' + t.fresh);
      const n0 = reads(s).length;
      if (!(await pick(page, 'skill:defense'))) fails.push('HP-4 Defense never drew');
      const f = await readRoll(page);
      if (reads(s).length !== n0 + 1 || reads(s).at(-1).body.p_board !== 'skill:defense') fails.push('HP-4 picking Defense sent ' + (reads(s).length - n0) + ' reads');
      if (f.lines.length || f.empty !== 'No Defense entries yet'
        || f.you !== 'Not ranked yet. Train Defense to earn a place.') fails.push('HP-4 the empty board reads ' + JSON.stringify(f));
      await page.waitForTimeout(1200);
      if (reads(s).length !== n0 + 1) fails.push('HP-2 the window kept asking while open (' + (reads(s).length - n0) + ' reads in 1.2 s)');
      /* GOLD GIVEN: gold words, an account's row whichever hero is viewed, and the words say account */
      if (!(await pick(page, 'gold_given'))) fails.push('HP-GOLD Gold Given never drew');
      const g = await readRoll(page);
      if (g.lines.map((l) => l.place + ' ' + l.name + ' ' + l.value + ' ' + l.tag + (l.viewed ? '*' : '')).join(', ') !== '1st Osric 12,000 gp , 2nd Wennet 9,000 gp You*') fails.push('HP-GOLD the roll reads ' + JSON.stringify(g.lines));
      if (g.count !== '2 accounts on this board') fails.push('HP-GOLD the count reads ' + g.count);
      if (g.you !== 'Rank: 2nd of 2, led by Wennet' || g.next !== 'Next Rank: Osric\'s account, 3,000 gp ahead') fails.push('HP-GOLD the standing reads ' + JSON.stringify([g.you, g.next]));
      if (await page.evaluate(() => document.querySelector('[data-hs-win="honor"] .hr-you h3').textContent) !== 'Account Rank') fails.push('HP-GOLD the section is not named for the account');
      if (!(await pick(page, 'trade:mining'))) fails.push('HP-TRADE Mining never drew');
      const m = await readRoll(page);
      if (m.lines.map((l) => [l.place, l.name, l.value, l.xp, l.tag].join(' ') + (l.viewed ? '*' : '')).join(', ') !== '1st Osric Level 14 52,000 XP , 2nd Wennet Level 11 40,000 XP You*') fails.push('HP-TRADE the roll reads ' + JSON.stringify(m.lines));
      if (m.title !== 'Mining' || m.count !== '2 accounts on this board' || m.you !== 'Rank: 2nd of 2, led by Wennet' || m.next !== 'Next Rank: Osric\'s account, 12,000 XP ahead') fails.push('HP-TRADE the words read ' + JSON.stringify([m.title, m.count, m.you, m.next]));
      if (shots) await page.screenshot({ path: join(shots, 'honor-mining-desktop.png') });
      const heads = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="honor"] select optgroup')).map((o) => o.label + ':' + o.children.length).join(' '));
      if (heads !== 'Hunting:2 Fighting:4 Gathering:4 Crafting:5 Town:2') fails.push('HP-TRADE the picker is headed ' + heads);
      if (!(await pick(page, 'trade_total'))) fails.push('HP-TRADE the trades\' total never drew');
      const tt = await readRoll(page);
      if (tt.lines.map((l) => l.value + l.xp).join() !== 'Total Level 31,Total Level 30' || tt.next !== 'Next Rank: Osric\'s account, 1 level ahead') fails.push('HP-TRADE the total reads ' + JSON.stringify([tt.lines, tt.next]));
      if (await pick(page, 'level')) fails.push(...await pressName(page, s, shots && join(shots, 'honor-inspect-desktop.png')));
      if (errors.length) fails.push('HP-1 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    { // HP-5
      const { ctx, page, s } = await open({ width: 1440, height: 900 });
      s.refuse = true;
      await page.keyboard.press('z');
      const said = await wait(page, () => { const e = document.querySelector('[data-hs-win="honor"] .hr-empty.is-on');
        return e && e.textContent && !/Loading leaderboard/.test(e.textContent); });
      const words = await page.evaluate(() => document.querySelector('[data-hs-win="honor"] .hr-empty')?.textContent || '');
      await page.waitForTimeout(1500);
      const n = reads(s).length;
      if (!said || /rate_limited|error|undefined/i.test(words)) fails.push('HP-5 a refusal reads ' + JSON.stringify(words));
      if (n > 1) fails.push('HP-5 a refused read was asked again ' + (n - 1) + ' times in 1.5 s');
      await ctx.close();
    }
    { // HP-8
      const { ctx, page, errors, s } = await open({ width: 922, height: 423 }, true);
      await page.keyboard.press('z');
      const drawn = await wait(page, () => document.querySelectorAll('[data-hs-win="honor"] .hr-roll:not(.hr-near) > .hr-line').length >= 4);
      await page.waitForTimeout(600);   // the 120 ms slide-in ends and the World makes room for the sheet
      const m = await page.evaluate(() => {
        const w = document.querySelector('[data-hs-win="honor"]');
        const body = w.querySelector('[data-hs-body]');
        let small = null;
        for (const e of w.querySelectorAll('*')) {
          if (!e.childNodes.length || ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
          const fs = parseFloat(getComputedStyle(e).fontSize);
          if (e.getClientRects().length && fs < 12 && (!small || fs < small.fs)) small = { fs, text: e.textContent.trim().slice(0, 30) };
        }
        return { width: Math.round(w.getBoundingClientRect().width), right: Math.round(w.getBoundingClientRect().right),
          over: body.scrollWidth - body.clientWidth, small, vw: innerWidth };
      });
      if (!drawn) fails.push('HP-8 the phone never drew the roll');
      if (m.width > 400 || m.right > m.vw || m.over > 1) fails.push('HP-8 the phone sheet is ' + JSON.stringify(m));
      if (m.small) fails.push('HP-8 text under 12 px on the phone: ' + JSON.stringify(m.small));
      if (errors.length) fails.push('HP-8 console errors: ' + errors.slice(0, 3).join(' | '));
      if (shots) await page.screenshot({ path: join(shots, 'honor-phone-922x423.png') });
      fails.push(...await pressName(page, s, shots && join(shots, 'inspect-phone-922x423.png')));
      await ctx.close();
    }
  } catch (e) { if (e !== FIRST_RED) throw e; } finally {
    await browser.close();   // the lease's own contexts: a run that stops at its first red leaves its page open
    server.close();
  }
  return fails;
}

/* Each plants one defect the rules above exist for. [name, file, from, to] */
const MUTANTS = [
  ['a press on a name opens nobody', 'src/shell/windows/honor.js', "return !!p && ctx.menu.run('inspect', p);", 'return !!p;'],
  ['every own hero reads as the viewed one', 'src/shell/windows/honor.js', '  const viewed = r.mine && (ofAccounts(st.b) || r.slot === st.slot);', '  const viewed = r.mine;'],
  ['a board of accounts reads as a board of heroes', 'src/shell/windows/honor.js', 'const ofAccounts = (b) => b.accounts === true;', 'const ofAccounts = () => false;'],
  ['the gap to the next account in a trade reads as gold', 'src/shell/windows/honor.js', "const gapOf = (b, gap) => (b.reads === 'gold' ? gold(gap)", "const gapOf = (b, gap) => (b.accounts ? gold(gap)"],
  ['a trade has no board', 'src/data/honor-roll.js', "  ...trades('make', 'Crafting'),\n", ''],
  ['gold reads as a Level', 'src/shell/windows/honor.js', "const valueOf = (b, r) => (b.reads === 'gold' ? gold(r.score) : b.reads === 'total'", "const valueOf = (b, r) => (b.reads === 'total'"],
  ['the place is the row\'s position, not the server\'s (a tie reads 2nd, 3rd)', 'src/shell/windows/honor.js',
    "  text(li.querySelector('.hr-place'), ordinal(r.place));", "  text(li.querySelector('.hr-place'), ordinal(r.rank));"],
  ['the window asks on every tick', 'src/shell/windows/honor.js', '  const due = sc.stale || ctx.now() - sc.askedAt >= REASK_MS;', '  const due = true;'],
  ['a refused read is asked again at once', 'src/shell/windows/honor.js', '        sc.askedAt = ctx.now() - REASK_MS + RETRY_MS;', '        sc.askedAt = -Infinity;'],
  ['off the top list the hero\'s neighbours are not drawn', 'src/shell/windows/honor.js', '  return { line, next, near: inTop ? [] : me.near };', '  return { line, next, near: [] };'],
  ['an empty board shows nothing at all', 'src/shell/windows/honor.js', "  cls(empty, 'is-on', !roll || !roll.top.length);", "  cls(empty, 'is-on', !roll);"],
  ['the read sends a value', 'src/session/honor-roll.js', '{ p_board: board, p_limit: HONOR_TOP, p_span: 1 }', '{ p_board: board, p_limit: HONOR_TOP, p_span: 1, p_score: 0 }'],
  ['a row that is not the server\'s shape is drawn', 'src/session/honor-roll.js',
    "  if (!rank || !place || level === null || score === null || typeof r.name !== 'string' || !r.name) return null;",
    "  if (!rank || typeof r.name !== 'string' || !r.name) return null;"],
  ['the cut wealth board is offered again', 'src/data/honor-roll.js', "  skill('melee', 'Fighting'),",
    "  Object.freeze({ id: 'wealth', group: 'Hunting', label: 'Wealth', reads: 'total', glyph: 'uiCoinStack', why: 'Gold.', empty: 'None.', join: 'Earn gold.' }),\n  skill('melee', 'Fighting'),"],
];

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'honor-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null, shots);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'honor-window: ' + fails.length + ' rule(s) RED'
      : 'honor-window: opens on Z; the server\'s rows, places and marks; one read naming a board only; the hero found off the top; empty boards honest; refusals in words, not hammered; only sourced boards; a sheet on the phone');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (HP-n); a plant that does not parse, a step that throws, or a line with no rule id is
     HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this loop scored ANY fail line). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
    const plant = { [file]: text.replace(from, () => to) };
    console.log(report(name, await judgePlanted(plant, () => checks(plant, null, { stopAtFirst: true })), counts));
  }
  console.log(exitOf(counts) ? 'honor-window --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'honor-window --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
