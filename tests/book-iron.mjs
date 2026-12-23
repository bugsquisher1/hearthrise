#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/book-iron.mjs — THE BOOK UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Book and Bestiary, 2026-12-22):
// src/shell/windows/book-iron/ and its sheet src/styles/iron-book.css.
//
//   node tests/book-iron.mjs                 every rule, the page ones in the real page on a stub server
//   node tests/book-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                          the Book at each size, for the visual gate
//
//   BK-1  at 1366x768 and 1920x1080 every page of every section draws with no error, its name and something under it, and the left page of
//         every creature and every ground fits with nothing to scroll (a ground's ends on its framed View in Hunts)
//   BK-2  kills, ranks and "Undiscovered" are this hero's own from the server: another hero's count is never shown, a hero with no kills has
//         none discovered, and with no answer from the server nothing is called undiscovered or not yet found
//   BK-3  the search finds an item, and its page lists exactly the creatures whose drops hold it, each with its chance; a drop's name opens that page as its picture does
//   BK-4  five bookmarks; a sixth asks which one it replaces, with no tip over the question and Escape as its Cancel, and takes that one's
//         place; the Book keeps them when it is closed
//   BK-5  View in Hunts opens the Hunts window on that ground, and a creature's name in Hunts opens the Book on that creature
//   BK-6  Back returns to the page before; a chapter this hero has not found is locked and its text is not on the page
//   BK-7  the switch off: the live Book, and the new stylesheet never asked for
//   BK-8  every creature has a field note, a kind of ground and four rising ranks; every slot a piece is worn in has a name;
//         every Glossary entry is in the new UI's words, its numbers the game's, and no item is described with a word the game has dropped
//   BK-9  a Slayer title is offered only when the server has them and THIS hero's own kills reach the rank; the press asks once, at no price and with
//         no count; a refusal is said and changes nothing; Owned shows only from the server's envelope
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The Book under the new interface - every page draws, real kills only, drops by item, bookmarks, View in Hunts
// ci-run: node tests/book-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/book-iron.mjs --mutate
// mutant-anchors: src/shell/windows/book-iron/book.js src/shell/windows/book-iron/model.js src/shell/windows/book-iron/page-creature.js src/shell/windows/book-iron/page-item.js src/shell/windows/book-iron/page-ground.js src/data/text/book.js src/shell/windows/book-iron/page-reading.js src/shell/windows/book-iron/bits.js src/shell/windows/wiki.js src/shell/goto.js src/data/mastery.js src/session/residue.js
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const W = '[data-hs-win="wiki"] ', SIZES = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }];
const KILLS = { rat: 2610, gray_wolf: 6420, cistern_spider: 21340, rat_king: 312, grayjaw: 825 };
const LOG = { ok: true, kills: { 0: KILLS, 1: { gray_wolf: 9, brook_bear: 777 } }, found: { millrace_sewer: ['kingsgrate'] } };

/* a hero of Level 28 standing in town */
const account = (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.level = 28;
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(28) });
};
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
/* the Book's own press for a page, made by hand: every link in it is this press */
const go = (page, sec, id) => page.evaluate(([w, s, i]) => {
  const b = document.createElement('button');
  b.setAttribute('data-hs-act', i ? 'bk-go' : 'bk-tab'); b.setAttribute('data-sec', s);
  if (i) b.setAttribute('data-pick', i);
  document.querySelector(w + '.bk-pages').append(b); b.click(); b.remove();
}, [W, sec, id]);
const left = (page) => page.evaluate((w) => document.querySelector(w + '.bk-leaf').innerText.replace(/\s+/g, ' '), W);
const press = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, W + sel);
/* the hover card on show, or nothing */
const TIP = () => { const e = document.querySelector('.hw-tip.is-on'); return e ? e.textContent : ''; };
const words = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), W + sel);
const PAGE = (w) => {
  const [L, R] = document.querySelectorAll(w + '.bk-leaf');
  return { name: (L.querySelector('.bk-title') || L).textContent.trim(), under: L.children.length, over: L.scrollHeight - L.clientHeight, tool: parseFloat(getComputedStyle(L.querySelector('.bk-open') || L).borderTopWidth), bare: R.querySelectorAll('.bk-shelf .bk-plate').length, text: L.textContent.length + R.textContent.length, raw: ((L.textContent + R.textContent).match(/undefined|NaN|\[object|\bbook\.[a-z_]+|\{[a-z]+\}/) || [''])[0] };
};

/* the rules no page is needed for, over the src at `base` */
async function pure(base = ROOT) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const { library } = await imp('src/shell/windows/book-iron/model.js'), { MASTERY, masteryKills } = await imp('src/data/mastery.js'), { BOOK_HABITAT } = await imp('src/data/book-habitat.js'), { TROPHY_STAGES } = await imp('src/data/bestiary.js');
  const { hasText } = await imp('src/render/player-text.js'); await imp('src/data/text/late/fieldnotes.js'); const lib = library(), fails = [], bad = (what, v) => fails.push('BK-8 ' + what + ' ' + JSON.stringify(v));
  if (MASTERY.map((m) => m.id + m.at).join() !== TROPHY_STAGES.map((s) => s.id + s.at).join()) bad('the ranks are not the kill ladder\'s', MASTERY);
  for (const c of lib.creatures.values()) {
    const marks = masteryKills(c.id);
    if (!hasText('fieldnotes.note_' + c.id)) bad('no field note for', c.id);
    if (marks.length !== MASTERY.length || marks.some((n, i) => !(n > (i ? marks[i - 1] : 0)))) bad('the ranks of ' + c.id, marks);
    if (marks[0] !== (c.boss ? 250 : 2500)) bad('the first rank of ' + c.id + (c.boss ? ', a boss,' : ''), marks[0]);
    if (!c.homes.length || !lib.grounds.has(c.homes[0].hunt)) bad('no ground for', c.id);
  }
  for (const g of lib.grounds.keys()) if (!BOOK_HABITAT[g]) bad('no habitat drawn for', g);
  for (const it of lib.items.values()) if (it.slot && !hasText('book.slot_' + it.slot)) bad('no name for the slot', it.slot);
  const { LISTS, wordOf, tipOf } = await imp('src/shell/windows/book-iron/model.js'), { RISKS } = await imp('src/data/danger.js'), { ITEM_DESC } = await imp('src/data/item-descriptions.js');
  const old = /hunting block|slot order|monster|\bjobs?\b|\btally\b|inner flame|\{/i;
  for (const id of LISTS.glossary()) if (!hasText('book.tip_' + id) || old.test(wordOf(id) + ' ' + tipOf(id))) bad('the Glossary\'s old words, ' + id + ':', [wordOf(id), tipOf(id)]);
  for (const n of [RISKS.careful.fallPm, RISKS.steady.fallPm, RISKS.bold.lastPm]) if (!tipOf('risk').includes(' ' + n / 10 + '%')) bad('Risk does not say when each retreats:', tipOf('risk'));
  for (const [id, line] of Object.entries(ITEM_DESC)) if (/inner flame/i.test(line)) bad('a dropped word describes ' + id + ':', line);
  return fails;
}

async function checks(overrides, shots, opts) {
  const { library, LISTS, isRareBand } = await import('../src/shell/windows/book-iron/model.js'), lib = library();
  return pageRun(overrides, shots, opts, () => pure(), async ({ fails, open, shot, runs }) => {
    const show = async (viewport, log = LOG, env = {}) => {
      const at = await open({ viewport, shippedFonts: true, before: iron, mutateEnv: (e) => Object.assign(e, account(e), env) });
      if (log) at.s.answer = Object.assign({}, at.s.answer, { hr_hunt_log: () => log });
      const ok = at.up && await openWin(at.page, '/', 'wiki') && await wait(at.page, (w) => !!document.querySelector(w + '.bk-leaf > .bk-title, ' + w + '.bk-leaf .bk-name'), W, 9000);
      if (!ok) fails.push('BK-1 the Book did not open at ' + viewport.width);
      return Object.assign(at, { ok });
    };
    const done = async (id, { ctx, errors }) => { if (errors.length) fails.push(id + ' console errors: ' + errors.slice(0, 2).join(' | ')); await ctx.close(); };
    if (runs('BK-1')) await Promise.all(SIZES.map(async (viewport) => {
      const it = await show(viewport), { page } = it;
      if (it.ok) for (const [sec, list] of Object.entries(LISTS)) for (const id of list()) {
        await go(page, sec, id);
        if (sec === 'bestiary') await page.waitForTimeout(60);
        const r = await page.evaluate(PAGE, W);
        if (!r.name || r.under < 2 || r.text < 40 || r.raw) fails.push('BK-1 the page ' + sec + '/' + id + ' at ' + viewport.width + ' ' + JSON.stringify(r));
        if (sec === 'bestiary' && r.over > 1) fails.push('BK-1 the left page of ' + id + ' at ' + viewport.width + ' runs ' + r.over + ' px over');
        if (sec === 'grounds' && (r.over > 1 || !(r.tool > 1))) fails.push('BK-1 View in Hunts on ' + id + ' at ' + viewport.width + ' is cut or has no frame: ' + JSON.stringify(r));
        if (sec === 'bestiary' && r.bare && lib.creatures.get(id).drops.filter((d) => lib.items.get(d.id).slot && !isRareBand(d.band)).length < 4) fails.push('BK-1 ' + id + ' at ' + viewport.width + ' shows ' + r.bare + ' pieces with no name');
        if (['cistern_spider', 'muster_barrows', 'helmet'].includes(id)) { await page.waitForTimeout(500); await shot(page, 'book-iron-' + viewport.width + '-' + id); }
      }
      await done('BK-1', it);
    }));
    if (runs('BK-2')) await Promise.all([['own', LOG], ['new', { ok: true, kills: {}, found: {} }], ['none', null]].map(async ([kind, log]) => {
      const it = await show(SIZES[1], log), { page } = it;
      if (it.ok) {
        await go(page, 'bestiary', 'gray_wolf');
        const wolf = await left(page), foot = (await words(page, '.bk-foot'))[0], faint = (await words(page, '.bk-entry-row.is-faint')).length;
        await go(page, 'bestiary', 'brook_bear');
        const bear = await left(page), all = lib.creatures.size;
        await go(page, 'bestiary', 'rat_king');
        const found = await words(page, '.bk-loot .bk-odds small');
        await shot(page, 'book-iron-kills-' + kind);
        const said = JSON.stringify([kind, wolf, bear, foot, faint, found]);
        if (kind === 'own' && (!/6,420 Kills/i.test(wolf) || !/3,580 Kills Remaining/i.test(wolf) || !new RegExp('5/' + all).test(foot) || /777/.test(bear) || !/(^|\D)0 Kills/i.test(bear))) fails.push('BK-2 the kills are not this hero\'s: ' + said);
        if (kind === 'own' && (found.filter((x) => /^Found$/i.test(x)).length !== 1 || !found.some((x) => /Not Yet Found/i.test(x)))) fails.push('BK-2 the finds are not the server\'s: ' + said);
        if (kind === 'new' && (!new RegExp('(^|\\D)0/' + all).test(foot) || !/(^|\D)0 Kills/i.test(wolf) || !faint)) fails.push('BK-2 a hero with no kills reads ' + said);
        if (kind === 'none' && (/Kills|Mastery|Milestone/i.test(wolf) || foot.trim() || faint || found.length)) fails.push('BK-2 with no answer the Book claims ' + said);
      }
      await done('BK-2', it);
    }));
    if (runs('BK-3', 'BK-4', 'BK-5', 'BK-6')) {
      const it = await show(SIZES[0]), { page } = it;
      if (it.ok && runs('BK-3')) for (const id of ['bones', 'silk_thread']) {
        const item = lib.items.get(id), want = lib.sources.get(id);
        await page.fill(W + '.bk-top input', item.name);
        await page.waitForTimeout(300);
        if (!(await press(page, '.bk-entry-row[data-sec="items"][data-pick="' + id + '"]'))) { fails.push('BK-3 the search does not find ' + item.name); continue; }
        await page.waitForTimeout(200);
        const got = await page.evaluate((w) => [...document.querySelectorAll(w + '.bk-source')].map((e) => [e.querySelector('[data-pick]').getAttribute('data-pick'), e.lastElementChild.textContent]), W);
        const real = [...lib.creatures.values()].filter((c) => c.drops.some((d) => d.id === id)).map((c) => c.id).sort();
        await shot(page, 'book-iron-item-' + id);
        if (got.map((g) => g[0]).sort().join() !== real.join() || got.length !== want.length || got.some((g) => !/\d/.test(g[1]))) fails.push('BK-3 ' + item.name + ' is dropped by ' + JSON.stringify(got) + ', the game says ' + real.join());
      }
      if (it.ok && runs('BK-3')) {
        await go(page, 'bestiary', 'gray_wolf');
        await press(page, '.bk-loot .bk-link[data-pick="bones"]');
        const at = (await words(page, '.bk-leaf .bk-title'))[0];
        if (String(at).toLowerCase() !== lib.items.get('bones').name.toLowerCase()) fails.push('BK-3 the name Bones on a creature opened ' + at);
      }
      if (it.ok) await page.fill(W + '.bk-top input', '');
      if (it.ok && runs('BK-4')) {
        const ids = ['rat', 'gray_wolf', 'drain_rat', 'cistern_spider', 'rat_king'], ribbons = () => page.evaluate((w) => [...document.querySelectorAll(w + '.bk-ribbon')].map((e) => e.getAttribute('data-pick')), W);
        for (const id of ids) { await go(page, 'bestiary', id); await press(page, '.bk-mark'); }
        await go(page, 'bestiary', 'grayjaw');
        await page.click(W + '.bk-mark');
        await page.waitForTimeout(400);
        const five = await ribbons(), asks = (await words(page, '.bk-swap-row')).length, tip = await page.evaluate(TIP);
        await shot(page, 'book-iron-bookmarks');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
        const after = await page.evaluate((w) => [!!document.querySelector(w + '.bk'), !!document.querySelector(w + '.bk-swap')].join(), W);
        if (tip || after !== 'true,false') fails.push('BK-4 the question, its tip and Escape: ' + JSON.stringify([tip, after]));
        await page.mouse.move(5, 300);
        await press(page, '.bk-mark');
        await press(page, '.bk-swap-row[data-pick="drain_rat"]');
        const swapped = await ribbons(), box = (await words(page, '.bk-swap')).length;
        if (five.join() !== ids.join() || asks !== 5) fails.push('BK-4 a sixth bookmark did not ask: ' + JSON.stringify([five, asks]));
        else if (swapped.join() !== ids.map((x) => (x === 'drain_rat' ? 'grayjaw' : x)).join() || box) fails.push('BK-4 the replaced bookmark: ' + JSON.stringify([swapped, box]));
        await page.keyboard.press('Escape');
        await wait(page, (w) => !document.querySelector(w + '.bk'), W, 3000);
        await openWin(page, '/', 'wiki');
        await wait(page, (w) => !!document.querySelector(w + '.bk-leaf .bk-name'), W, 5000);
        const kept = await ribbons();
        if (kept.length !== 5 || kept.join() !== swapped.join()) fails.push('BK-4 the Book forgot its bookmarks: ' + JSON.stringify(kept));
      }
      if (it.ok && runs('BK-6')) {
        await go(page, 'bestiary', 'rat'); await go(page, 'grounds', 'mill_cellar');
        await press(page, '.bk-back');
        const name = (await words(page, '.bk-leaf .bk-title'))[0], rat = lib.creatures.get('rat').name;
        if (String(name).toLowerCase() !== rat.toLowerCase()) fails.push('BK-6 Back opened ' + name + ', not ' + rat);
        await go(page, 'chronicle', null);
        const shut = await page.evaluate((w) => { const e = [...document.querySelectorAll(w + '.bk-entry-row.is-faint')].pop(); if (!e) return null; e.click(); return e.getAttribute('data-pick'); }, W);
        await page.waitForTimeout(200);
        const [l, r] = await words(page, '.bk-leaf');
        if (!shut || !/Locked/i.test(l) || r) fails.push('BK-6 a locked chapter reads ' + JSON.stringify([shut, l, r]));
      }
      if (it.ok && runs('BK-5')) for (const hunt of ['muster_barrows', 'mosslight_glade']) {
        if (!(await page.evaluate((w) => !!document.querySelector(w + '.bk'), W))) await openWin(page, '/', 'wiki');
        await wait(page, (w) => !!document.querySelector(w + '.bk-leaf .bk-title'), W, 5000);
        await go(page, 'grounds', hunt);
        await press(page, '.bk-open');
        const at = await wait(page, (h) => { const li = document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="' + h + '"]'); return !!li && li.getAttribute('aria-selected') === 'true'; }, hunt, 6000);
        if (!at) { fails.push('BK-5 View in Hunts did not open ' + hunt); continue; }
        const id = lib.grounds.get(hunt).creatures[1];
        await page.click('[data-hs-win="hunts"] [data-hs-act="hd-tab"][data-tab="creatures"]');
        await page.waitForTimeout(300);
        const asked = await page.evaluate((i) => { const e = [...document.querySelectorAll('[data-hs-win="hunts"] [data-hs-goto]')].find((x) => x.getAttribute('data-hs-goto').includes(i)); if (e) e.click(); return !!e; }, id);
        const name = lib.creatures.get(id).name.toLowerCase();
        if (!asked || !(await wait(page, ([w, n]) => { const e = document.querySelector(w + '.bk-leaf .bk-title'); return !!e && e.textContent.trim().toLowerCase() === n; }, [W, name], 6000))) fails.push('BK-5 ' + name + ' in Hunts did not open its page in the Book');
      }
      await done('BK-3', it);
    }
    if (runs('BK-9')) await Promise.all(SIZES.map(async (viewport) => {
      const kills = { gray_wolf: 12345, rat: 9999, rat_king: 1000 }, log = { ok: true, kills: { 0: kills, 1: { drain_rat: 20000 } }, found: {} };
      const sale = { id: 'wolfer', words: 'the Wolfslayer', price: 3000, kills: 5000, have: 12345, held: false, worn: false }, first = (titles) => show(viewport, log, { titles: Object.assign({ worn: null, rows: [sale] }, titles) });
      /* a server without the titles (1678 not applied): no reward named, nothing to press */
      const old = await first({});
      if (old.ok) {
        await go(old.page, 'bestiary', 'gray_wolf');
        const wolf = (await words(old.page, '.bk-leaf')).join(' '), n = await old.page.evaluate((w) => document.querySelectorAll(w + '.bk-claim').length, W);
        await go(old.page, 'bestiary', 'rat');
        const rat = (await words(old.page, '.bk-leaf')).join(' ');
        if (n || /Gray Wolf Slayer/i.test(wolf) || /Reward Hero Title/i.test(rat)) fails.push('BK-9 a server without the titles is offered them: ' + JSON.stringify([n, rat.slice(0, 400)]));
      }
      await done('BK-9', old);
      const it = await first({ slayer: true }), { page, s } = it, asks = () => s.calls.filter((c) => c.name === 'hr_title_buy').map((c) => c.body);
      const claims = () => page.evaluate((w) => [...document.querySelectorAll(w + '.bk-claim')].map((b) => [b.getAttribute('data-pick'), b.disabled].join()), W), text = async () => (await words(page, '.bk-leaf')).join(' ');
      if (it.ok) {
        await go(page, 'bestiary', 'gray_wolf');
        const on = await claims(), wolf = await text(), fits = await page.evaluate(PAGE, W);
        await shot(page, 'book-iron-claim-' + viewport.width);
        if (on.join() !== 'gray_wolf,false' || !/Gray Wolf Slayer/i.test(wolf) || fits.over > 1) fails.push('BK-9 the earned title at ' + viewport.width + ': ' + JSON.stringify([on, fits.over, wolf.slice(0, 900)]));
        await go(page, 'bestiary', 'rat');
        const short = await claims(), rat = await text();
        if (short.length || !/Reward Hero Title/i.test(rat)) fails.push('BK-9 one kill short of Slayer: ' + JSON.stringify([short, rat.slice(0, 500)]));
        await go(page, 'bestiary', 'drain_rat');
        if ((await claims()).length) fails.push('BK-9 another hero\'s kills offer this one a title');
        /* one press is one question to the server, at no price and with no count; the page changes from its envelope */
        await go(page, 'bestiary', 'gray_wolf');
        s.answer = Object.assign({}, s.answer, { hr_title_buy: () => ({ ok: false, error: 'title_kills', title: 'slayer_gray_wolf', need: 10000, have: 9000 }) });
        await press(page, '.bk-claim');
        await wait(page, (w) => !!document.querySelector(w + '.bk-leaf [role="status"]'), W, 4000);
        const no = await text();
        if (!/Requires more kills/i.test(no) || (await claims()).join() !== 'gray_wolf,false') fails.push('BK-9 a refusal reads ' + no.slice(0, 900));
        s.answer = Object.assign({}, s.answer, { hr_title_buy: (b) => { s.env.titles = { worn: null, slayer: true, rows: [sale, { id: b.p_title, words: 'the Gray Wolf Slayer', price: 0, kills: 10000, have: 10000, held: true, worn: false }] }; return { ok: true }; } });
        await press(page, '.bk-claim');
        await wait(page, (w) => !document.querySelector(w + '.bk-claim'), W, 4000);
        const got = asks(), last = got[1] || {}, now = await text();
        await shot(page, 'book-iron-claimed-' + viewport.width);
        if (got.length !== 2 || Object.keys(last).sort().join() !== 'p_idem,p_price,p_slot,p_title' || last.p_title !== 'slayer_gray_wolf' || last.p_price !== 0 || last.p_slot !== 0) fails.push('BK-9 the press asked ' + JSON.stringify(got));
        if ((await claims()).length || !/Hero Title Gray Wolf Slayer Owned/i.test(now)) fails.push('BK-9 the claimed title reads ' + now.slice(0, 900));
        await go(page, 'bestiary', 'rat_king');
        if ((await claims()).join() !== 'rat_king,false') fails.push('BK-9 a boss\'s title takes its own thousand kills: ' + JSON.stringify(await claims()));
      }
      await done('BK-9', it);
    }));
    if (runs('BK-7')) {
      const { ctx, page, up } = await open({ viewport: SIZES[0], mutateEnv: account });
      if (!up || !(await openWin(page, '/', 'wiki'))) fails.push('BK-7 the live Book did not open');
      else {
        await page.waitForTimeout(600);
        const r = await page.evaluate((w) => ({ text: document.querySelector(w).textContent.length, iron: document.querySelectorAll(w + '.bk, ' + w + '.bk-door').length, sheet: !!document.querySelector('link[href*="iron-book.css"]') }), W);
        if (r.text < 100 || r.iron || r.sheet) fails.push('BK-7 with the switch off the Book is not the live one: ' + JSON.stringify(r));
      }
      await ctx.close();
    }
  });
}

/* a planted src judged by the pure rules alone: its own copy, for a module once read is never read again */
async function planted(over) {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-book-iron-'));
  try {
    cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true, filter: (p) => !/[\\/]vendor([\\/]|$)/.test(p.slice(ROOT.length)) });
    for (const [f, text] of Object.entries(over)) writeFileSync(join(tmp, f), text);
    return await pure(tmp);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const MUTANTS = [
  ['BK-1 a page a little too long is left to scroll', 'src/shell/windows/book-iron/page-creature.js', 'for (const cls of [\'is-tight\', \'is-tighter\']) if (', 'for (const cls of [\'is-tight\', \'is-tighter\']) if (false && '],
  ['BK-2 another hero\'s kills are counted', 'src/shell/windows/book-iron/model.js', 'mine = log && log.kills[cs.slot] ? log.kills[cs.slot] : {}', 'mine = log ? Object.assign({}, ...Object.values(log.kills)) : {}'],
  ['BK-2 with no answer every creature reads as never killed', 'src/shell/windows/book-iron/model.js', 'known: (id) => !log || kills(id) > 0', 'known: (id) => kills(id) > 0'],
  ['BK-2 with no answer nothing has been found', 'src/shell/windows/book-iron/model.js', '(log ? log.items.has(item) : null)', '!!(log && log.items.has(item))'],
  ['BK-3 an item lists its best creature alone', 'src/shell/windows/book-iron/page-item.js', 'const from = [...sources.get(o.id)]', 'const from = sources.get(o.id).slice(0, 1)'],
  ['BK-4 a sixth bookmark drops the oldest without asking', 'src/shell/windows/book-iron/book.js', 'sc.full = sc.full ? null : id;', 'keepMarks(cs, [...had.slice(1), id]);'],
  ['BK-4 the bookmark chosen is not the one replaced', 'src/shell/windows/book-iron/book.js', '(id === was ? now : id)', '(id === marksOf(ctx.character)[0] ? now : id)'],
  ['BK-1 a ground\'s page keeps its whole map and cuts its last line', 'src/shell/windows/book-iron/page-ground.js', 'less = map && over > 0 ?', 'less = map && over > 999 ?'],
  ['BK-3 a drop\'s name is only words', 'src/shell/windows/book-iron/bits.js', 'library().sources.has(id) ? link(', 'false ? link('],
  ['BK-4 Escape at the question closes the Book', 'src/shell/windows/book-iron/book.js', "e.key === 'Escape' ? el", "e.key === 'Esc' ? el"],
  ['BK-4 the bookmark\'s tip lies over the question', 'src/shell/windows/book-iron/page-creature.js', 'if (!o.full) hover(b,', 'hover(b,'],
  ['BK-5 a creature\'s name in Hunts opens the page last read', 'src/shell/windows/book-iron/book.js', 'tab || (find ? sc.sec : null)', 'tab'],
  ['BK-5 View in Hunts opens one ground for all', 'src/shell/windows/book-iron/bits.js', 'gotoKey(targetOf({ kind: \'hunt\', hunt }))', 'gotoKey(targetOf({ kind: \'hunt\', hunt: \'mill_cellar\' }))'],
  ['BK-6 Back forgets the page before', 'src/shell/windows/book-iron/book.js', 'if (!o.back) sc.past.push([from, was]);', 'if (!o.back) sc.past = [[\'bestiary\', \'gray_wolf\']];'],
  ['BK-4 the Book keeps four bookmarks', 'src/session/residue.js', ".slice(0, BOOK_MARKS_MAX) : []", ".slice(0, 4) : []"],
  ['BK-5 a creature in Hunts opens its old page', 'src/shell/goto.js', "g.win === 'monster' && uiIron(globalThis.document)", "g.win === 'monster' && false"],
  ['BK-6 a locked chapter doesn\'t say so', 'src/shell/windows/book-iron/page-reading.js', "p.open ? '' : t('book.locked')", "''"],
  ['BK-9 a title is offered one rank early', 'src/shell/windows/book-iron/page-creature.js', 'rec.rank(c.id) <= SLAYER', 'rec.rank(c.id) < SLAYER'],
  ['BK-9 a server without the titles is offered them', 'src/session/character-sections.js', 'slayer: t.slayer === true', 'slayer: true'],
  ['BK-9 the press turns the page to Owned by itself', 'src/shell/windows/book-iron/page-creature.js', "rec.titles.some((x) => x.id === id && x.held)", "rec.titles.some((x) => x.id === id && x.held) || !!said"],
  ['BK-9 a refusal says nothing', 'src/shell/windows/book-iron/book.js', "said: sc.claim === id ? sc.msg : ''", "said: ''"],
  ['BK-7 the new Book opens for everyone', 'src/shell/windows/wiki.js', 'iron = uiIron(ctx.doc), mine = iron ? IRON : door;\n  if (!host) return;', 'iron = true, mine = IRON;\n  if (!host) return;'],
  ['pure: BK-8 a boss asks for as many kills as any other', 'src/data/mastery.js', 'const BOSS_SHARE = 0.1;', 'const BOSS_SHARE = 1;'],
  ['pure: BK-8 the Glossary keeps an old word', 'src/data/text/book.js', "word_slot_order: 'Action Order'", "word_slot_order: 'Slot order'"],
  ['pure: BK-8 a rank is not the kill ladder\'s', 'src/data/mastery.js', '[\'stalker\', 5000]', '[\'stalker\', 6000]'],
];

async function main() {
  const g = { guard: 'tests/book-iron.mjs', green: 'every page of the Book draws at two sizes; kills, ranks, finds and Slayer titles are this hero\'s own; an item lists who drops it; five bookmarks, kept; View in Hunts opens the right ground; the live Book untouched',
    pure, checks, mutants: MUTANTS, companion: {}, judges: { 'pure:': planted } };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
