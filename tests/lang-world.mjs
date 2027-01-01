#!/usr/bin/env node
// ci-step: in-page-79 | The language, played - picked, kept over a reload, a second device, every window measured
// ci-run: node tools/mutant-gate.mjs node tests/lang-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/lang-world.mjs — THE LANGUAGE TOGGLE, PLAYED: A FRESH ACCOUNT, THE REAL GAME, NO PRODUCTION (lane/pt-br, Tyler 2026-12-17).
//
//   node tests/lang-world.mjs [--lang pl-PL] [--shots DIR]     exit 0 green, 1 red, 2 harness (Portuguese unless told; DIR also gets every window and its words)
//
// tools/qa/local-world.mjs: the real play.html and engine on the replayed chain, a brand-new account from the sign-in screen. Run every night;
// the rules are mutation-proven in CI by tests/lang-toggle.mjs and tests/lang-pack.mjs.
//
//   LW-1  an English browser: the game is in English; Settings > Language > the language reloads the page in it, the hero still there
//   LW-2  the pick survives a reload, and the server holds it for the hero
//   LW-3  a SECOND DEVICE (English browser, nothing saved): signing in opens the game in the picked language
//   LW-4  back to English there; the first device follows on its next load
//   LW-5  a browser set to the language reads the sign-in screen in it before anyone has signed in, and its switch turns it English
//   LW-6  THE FIT: in the language, at 1440x900 and on a phone (922x423), no window's text is cut that its English is not, and nothing is wider than the screen
//   LW-7  no page errors, nothing left the machine
//   LW-8  nothing a window says is the English of a text that reads otherwise in the language, and no "[one|few|many]" or {placeholder} shows
// mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld, SIGN_IN } from '../tools/qa/local-world.mjs';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';

const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
if (shots) mkdirSync(shots, { recursive: true });
const LANG = args.includes('--lang') ? args[args.indexOf('--lang') + 1] : 'pt-BR';
const SAYS = { 'pt-BR': { name: 'Portuguese', ground: /Porão do Moinho/, door: /Entrar/ }, 'pl-PL': { name: 'Polish', ground: /Piwnica Młyna/, door: /Zaloguj/ } }[LANG];
const PACK = (await import('../src/data/text/' + LANG + '/pack.js')).PACK;
const { TEXT } = await import('./_text-table.mjs');
/* every English text whose words in the language are others */
const PAIRS = [...Object.entries(PACK.src), ...Object.entries(TEXT).flatMap(([s, t]) => Object.entries(t).map(([k, en]) => [typeof en === 'string' ? en : en.other, PACK.rows[s + '.' + k]]))];
/* a word the language keeps somewhere (Polish: a job's Start) is no leftover, though another line with the same English reads otherwise */
const KEPT = new Set(PAIRS.filter(([en, to]) => en === to).map(([en]) => en.trim()));
const ENGLISH = new Set(PAIRS.filter(([en, to]) => en !== to && /[a-z]{3}/i.test(en)).map(([en]) => en.trim()).filter((en) => !KEPT.has(en)));
ENGLISH.delete('Enter');   // the key, on the Chat window's cap
ENGLISH.delete('Mana');   // the same word in Portuguese and Polish; only shell.mana_word, inside a sentence, is written small
const fails = [], t0 = Date.now();
const step = (name, ok, got = '') => {
  console.log((ok ? '  ok   ' : '  RED  ') + name + (ok ? '' : ' -- ' + String(got).slice(0, 900)) + '  (' + Math.round((Date.now() - t0) / 1000) + ' s)');
  if (!ok) fails.push(name);
};

/* Window `id` opened as its icon opens it, the others closed; false where this hero has no such window. */
async function open(page, id) {
  await page.evaluate((id) => {
    document.querySelectorAll('[data-hs-close]').forEach((b) => { if (b.offsetParent) b.click(); });
    const b = document.createElement('button');
    b.setAttribute('data-hs-open', id);
    document.querySelector('.hs-launchers').appendChild(b);
    b.click();
    b.remove();
  }, id);
  const up = await page.waitForSelector('[data-hs-win="' + id + '"]', { timeout: 4000 }).then(() => true, () => false);
  if (up) await settled(page, id);
  return up;
}
/* A window is up before its rows are (Hunts: 0.1 s, its grounds 0.8 s on an idle machine), and a fixed 0.6 s read it half drawn, red by luck
   (2027-01-01). Read once it has words and neither they nor its height moved for half a second. */
const settled = (page, id) => page.waitForFunction((q) => {
  const e = document.querySelector(q); if (!e) return false;
  const now = e.scrollHeight + '|' + e.innerText.replace(/\d+/g, '#'), was = window.__still;
  if (!was || was.q !== q || was.now !== now) { window.__still = { q, now, at: performance.now() }; return false; }
  return performance.now() - was.at > 500 && /\p{L}/u.test(now);
}, '[data-hs-win="' + id + '"]', { timeout: 20000, polling: 50 }).then(() => true, () => false);
const langOf = (page) => page.evaluate(() => document.documentElement.lang + ' ' + window.HearthriseLanguage.code);
async function pickLanguage(p, to) {
  await open(p.page, 'settings');
  const list = await p.page.$('.st[data-view="list"] .st-tab[data-cat="interface"]');   // a phone lists the pages first
  if (list && await list.isVisible()) await list.click();
  const left = p.page.waitForNavigation({ waitUntil: 'load' });
  await p.page.selectOption('[data-sid="ui.language"]', to);
  await left;
  await p.page.waitForSelector('.hs-launchers');
}

/* The places where a window's text runs past a box that hides what runs past it, as "window|class": the place, so the two languages compare. */
async function cutPlaces(page, name = '') {
  const cut = new Map(), wide = [], said = [], left = [];
  for (const w of SHELL_WINDOWS) {
    if (!await open(page, w.id)) continue;
    const r = await page.evaluate((id) => {
      const out = [], words = [], win = document.querySelector('[data-hs-win="' + id + '"]');
      if (!win) return { out, words, wide: 0 };   // a window that closes itself (nothing to show this hero)
      const walk = document.createTreeWalker(win, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode());) {
        const e = n.parentElement;
        if (!n.nodeValue.trim() || !e || !e.offsetParent || e.closest('select, svg, canvas')) continue;
        words.push(n.nodeValue.trim());
        const range = document.createRange();
        range.selectNodeContents(n);
        const a = range.getBoundingClientRect();
        if (!a.width) continue;
        for (let b = e; b && b !== win.parentElement; b = b.parentElement) {
          const c = getComputedStyle(b);
          if (!/hidden|clip/.test(c.overflowX)) { if (/auto|scroll/.test(c.overflowX)) break; continue; }
          const d = b.getBoundingClientRect();
          if (a.right > d.right + 1.5 || a.left < d.left - 1.5) out.push([id + '|' + (e.className || e.tagName), n.nodeValue.trim().slice(0, 60)]);
          break;
        }
      }
      for (const e of win.querySelectorAll('[title], [aria-label], [placeholder], [data-tip]')) for (const a of ['title', 'aria-label', 'placeholder', 'data-tip']) if (e.getAttribute(a) && !(a === 'data-tip' && e.matches('.cfa-slot'))) words.push(e.getAttribute(a).trim());   // a slot of Configure Action holds its card's key there, never words
      return { out, words, wide: document.documentElement.scrollWidth - window.innerWidth };
    }, w.id);
    for (const [k, t] of r.out) if (!cut.has(k)) cut.set(k, t);
    if (r.wide > 1) wide.push(w.id + ' +' + r.wide);
    for (const x of r.words) if (ENGLISH.has(x) || /\[[^\]]*\|[^\]]*\]|\{\w+(?::\w+)?\}/.test(x)) left.push(w.id + ' "' + x.slice(0, 80) + '"');
    said.push('## ' + w.id, ...new Set(r.words));
    if (shots && name) await page.screenshot({ path: shots + '/' + name + '-' + w.id + '.png' });
  }
  if (shots && name) writeFileSync(shots + '/' + name + '.txt', said.join('\n'));
  return { cut, wide, left: [...new Set(left)] };
}

const world = await openWorld({ tickMs: false });
step('world up: chain replayed and opened, engine loaded', true);
let code = 0;
try {
  const p = await world.play({ account: 'tradutor', viewport: { width: 1440, height: 900 }, shots });
  await p.createHero('Marlow');
  step('LW-1 an English browser opens in English', (await langOf(p.page)) === 'en en', await langOf(p.page));
  const english = { wide: await cutPlaces(p.page) };
  await pickLanguage(p, LANG);
  step('LW-1 the pick reloads the page in ' + SAYS.name + ', the hero still there', (await langOf(p.page)) === LANG + ' ' + LANG && /Marlow/.test(await p.text()), await langOf(p.page));
  await open(p.page, 'hunts');
  await p.page.waitForFunction((r) => new RegExp(r).test(document.querySelector('[data-hs-win="hunts"]')?.innerText || ''), SAYS.ground.source, { timeout: 20000 }).catch(() => {});   // its rows come with the server's answer
  step('LW-1 the Hunts window reads ' + SAYS.ground.source, SAYS.ground.test(await p.text()), (await p.text()).slice(0, 300));
  await p.shot('cacadas');

  await p.reload();
  await p.page.waitForSelector('.hs-launchers');
  step('LW-2 it survives a reload', (await langOf(p.page)) === LANG + ' ' + LANG, await langOf(p.page));
  let held = null;
  for (let i = 0; i < 40 && !(held && held.v === LANG); i++) {
    held = (await world.db.query("select client_state->'language' l from public.player_state limit 1")).rows[0].l;
    if (!(held && held.v === LANG)) await p.page.waitForTimeout(500);
  }
  step('LW-2 the account holds it', !!held && held.v === LANG, JSON.stringify(held));

  const other = { wide: await cutPlaces(p.page, 'wide') };

  const second = await world.play({ account: 'tradutor', viewport: { width: 922, height: 423 }, touch: true, shots });
  await second.page.waitForFunction((l) => document.documentElement.lang === l && !!document.querySelector('.hs-launchers, .char-row'), LANG, { timeout: 60000 }).catch(() => {});
  step('LW-3 a second device opens in it once signed in', (await langOf(second.page)) === LANG + ' ' + LANG, await langOf(second.page));
  step('LW-3 ...the character list already in it', !!await second.page.$('.char-row') || !!await second.page.$('.hs-launchers'));
  const row = await second.page.$('.char-row [data-app="play"], .char-row button');
  if (!await second.page.$('.hs-launchers') && row) await row.click();
  await second.page.waitForSelector('.hs-launchers');
  other.phone = await cutPlaces(second.page, 'phone');
  await second.shot('telefone');

  await pickLanguage(second, 'en');
  step('LW-4 back to English on the second device', (await langOf(second.page)) === 'en en', await langOf(second.page));
  english.phone = await cutPlaces(second.page);
  await second.page.waitForTimeout(3000);   // the pick's way to the account
  await p.reload();
  await p.page.waitForFunction(() => window.HearthriseLanguage && window.HearthriseLanguage.code === 'en' && document.documentElement.lang === 'en', null, { timeout: 60000 }).catch(() => {});
  step('LW-4 the first device follows', (await langOf(p.page)) === 'en en', await langOf(p.page));

  const guest = await world.play({ account: 'visitante', locale: LANG, shots });
  step('LW-5 a browser set to it: ' + SAYS.name + ' from the first screen', (await langOf(guest.page)) === LANG + ' ' + LANG, await langOf(guest.page));
  await guest.page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await guest.page.reload({ waitUntil: 'load' });
  await guest.page.waitForSelector(SIGN_IN);
  const door = await guest.text();
  await guest.shot('door');
  await guest.page.click('button[data-lang="en"]');
  await guest.page.waitForFunction((q) => /Sign in/i.test((document.querySelector(q) || {}).textContent || ''), SIGN_IN, { timeout: 30000 }).catch(() => {});
  step('LW-5 the sign-in screen in it, its switch turns it English', SAYS.door.test(door) && /Sign in/i.test(await guest.text()), door.slice(0, 200));

  for (const size of ['wide', 'phone']) {
    const en = english[size], pt = other[size];
    const worse = [...pt.cut].filter(([k]) => !en.cut.has(k)).map(([k, t]) => k + ' "' + t + '"');
    step('LW-6 ' + (size === 'wide' ? '1440x900' : '922x423') + ': no text cut in ' + SAYS.name + ' that English is not', !worse.length, worse.join(' · '));
    step('LW-8 ' + size + ': nothing left in English, no bare form', !pt.left.length, pt.left.join(' · '));
    step('LW-6 ' + (size === 'wide' ? '1440x900' : '922x423') + ': nothing wider than the screen', !pt.wide.length, pt.wide.join(', '));
  }
  const errors = [...p.errors, ...second.errors, ...guest.errors].filter((e) => !/Failed to load resource/.test(e));
  step('LW-7 no page errors', !errors.length, errors.join(' | '));
  step('LW-7 nothing left the machine', ![...p.offsite, ...second.offsite, ...guest.offsite].length, p.offsite.join(', '));
} catch (e) { console.error('harness error: ' + (e && e.stack || e)); code = 2; }
await world.close();
if (!code) console.log(fails.length ? `\n✗ lang-world: ${fails.length} red` : '\n✓ lang-world: picked, kept, followed to a second device, and it fits');
process.exit(code || (fails.length ? 1 : 0));
