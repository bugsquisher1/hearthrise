#!/usr/bin/env node
// ci-step: in-page-63 | The new first screens, played - sign up, a wrong password, a first hero, a returning player
// ci-run: node tests/iron-entry-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/iron-entry-world.mjs — THE FIRST SCREENS UNDER ?ui=iron, PLAYED: a fresh account on the real page and the replayed chain (tools/qa/local-world.mjs).
//
//   node tests/iron-entry-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness
//
//   EW-1  the page opens on the new sign-in; a wrong password is refused in words and the email stays typed
//   EW-2  two passwords that differ are caught; a new account is told to open its email, then signs in to hero creation
//   EW-3  the owner's three lines on weapons stay in sight whatever weapon is picked; a name too short is said and sends nothing
//   EW-4  the hero is made with the name and weapon picked, once, and enters the game in the new interface
//   EW-5  a reload with no ?ui=iron keeps the new interface and the hero
//   EW-6  signing out greets a known player; signing in lists the hero as the server holds it, and Play enters
//   EW-7  no page error, nothing left the machine
// The lines themselves are mutation-proven by tests/iron-entry.mjs. mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { launchOptions } from './_chrome.mjs';
import { ENTRY_TEXT as W } from '../src/data/text/entry.js';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
if (shots) mkdirSync(shots, { recursive: true });
const PASSWORD = 'a-long-enough-password', MAIL = 'aldric@local-world.test', NAME = 'Aldric';
const fails = [], errors = [], offsite = [];
const step = (name, ok, got) => { console.log((ok ? '✓ ' : '✗ ') + name + (ok ? '' : ' :: ' + String(got === undefined ? '' : got).slice(0, 400))); if (!ok) fails.push(name); };

const world = await openWorld({ tickMs: false });
let code = 0, browser = null, page = null;
try {
  browser = await (await import('playwright')).chromium.launch(launchOptions({ headless: true }));
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'en-US' });
  await ctx.route((u) => u.host !== new URL(world.origin).host && u.protocol !== 'data:' && u.protocol !== 'blob:', (r) => { offsite.push(r.request().url()); return r.abort(); });
  page = await ctx.newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (n) => (shots ? page.screenshot({ path: join(shots, n + '.png') }) : null);
  const says = async () => { await page.waitForFunction(() => document.querySelector('.id-msg')?.textContent); return page.textContent('.id-msg'); };
  const screen = (n) => page.waitForSelector('[data-id-screen="' + n + '"]');
  const form = async (o) => { for (const [k, v] of Object.entries(o)) await page.fill('.id-win [name=' + k + ']', v); await page.click('.id-main'); };
  const inGame = () => page.waitForSelector('.app.is-game .hs-launchers');
  const skin = () => page.evaluate(() => document.documentElement.dataset.ui);
  const heroes = async () => (await world.db.query('select c.name, c.slot from public.character_names c')).rows;

  await page.goto(world.url + '?ui=iron', { waitUntil: 'load' });
  await screen('sign-in');
  await form({ email: MAIL, password: 'not-the-password' });
  const wrong = await says();
  step('EW-1 a wrong password is refused in words', wrong === W.msg_sign_in_failed && await page.inputValue('.id-win [name=email]') === MAIL, wrong);
  await shot('sign-in');

  await page.click('[data-id-go="create"]');
  await screen('create');
  await form({ email: MAIL, password: PASSWORD, confirm: 'something-else-again' });
  const differ = await says();
  step('EW-2 two passwords that differ are caught', differ === W.msg_mismatch, differ);
  await form({ confirm: PASSWORD });
  await page.waitForSelector('[data-id-resend]');
  step('EW-2 the confirmation email names the address', (await page.innerText('.id-win')).includes(MAIL));
  await page.click('[data-id-go="sign-in"]');
  await screen('sign-in');
  await form({ email: MAIL, password: PASSWORD });
  await page.waitForSelector('.id-create');

  const hidden = [];
  for (const set of ['tank', 'dual_axes', 'ranger', 'mage', 'healer', 'club', 'ranger']) {
    await page.click('[data-id-set="' + set + '"]');
    const lost = await page.evaluate((lines) => lines.filter((line) => {
      const p = [...document.querySelectorAll('.id-create p')].find((e) => e.textContent === line), r = p && p.getBoundingClientRect();
      return !r || !r.height || r.top < 0 || r.bottom > innerHeight || !p.contains(document.elementFromPoint(r.left + 4, r.top + r.height / 2));
    }), [W.rule_1, W.rule_2, W.rule_3]);
    if (lost.length) hidden.push(set + ': ' + lost.join(' '));
  }
  step('EW-3 the three lines on weapons stay in sight', !hidden.length, hidden.join(' | '));
  await page.fill('[name=hero]', 'x');
  await page.click('[data-id-enter]');
  const short = await says();
  step('EW-3 a short name is said and sends nothing', !!short && (await heroes()).length === 0, short);
  await shot('create-hero');

  await page.fill('[name=hero]', NAME);
  await page.click('[data-id-enter]');
  await inGame();
  const made = await heroes(), held = (await world.db.query("select item_id from public.player_equipment where item_id = 'practice_bow'")).rows;
  step('EW-4 one hero, by its name, with the weapon picked', made.length === 1 && made[0].name === NAME && held.length === 1, JSON.stringify([made, held]));
  step('EW-4 the game is in the new interface', await skin() === 'iron', await skin());

  await page.goto(world.url, { waitUntil: 'load' });
  await inGame();
  step('EW-5 a reload with no ?ui=iron keeps the new interface', await skin() === 'iron', await skin());

  await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-app', 'characters'); document.getElementById('app').appendChild(b); b.click(); });
  await page.waitForSelector('.id-heroes');
  await page.click('[data-app="sign-out"]');
  await screen('sign-in');
  step('EW-6 a known player is greeted', (await page.textContent('.id-win .ik-plate')).trim() === W.welcome_back, await page.textContent('.id-win .ik-plate'));
  await form({ email: MAIL, password: PASSWORD });
  await page.waitForSelector('.id-heroes');
  await page.waitForFunction((n) => document.querySelector('.id-heroes').innerText.includes(n), NAME);
  await page.waitForFunction(() => /12h/.test(document.querySelector('.id-heroes').innerText) || /10h/.test(document.querySelector('.id-heroes').innerText));
  const list = await page.innerText('.id-heroes');
  step('EW-6 the hero is listed as the server holds it', list.includes(NAME) && /Idle in Havora/.test(list) && list.includes(W.stamina), list.replace(/\n/g, ' | '));
  await shot('heroes');
  await page.click('.id-main');
  await inGame();
  step('EW-6 Play enters the game', true);
  step('EW-7 no page error', !errors.length, errors.join(' | '));
  step('EW-7 nothing left the machine', !offsite.length && !world.offsite.length, [...offsite, ...world.offsite].slice(0, 5).join(' | '));
} catch (e) {
  console.error('iron-entry-world: HARNESS ' + (e && e.stack || e));
  if (shots && page) await page.screenshot({ path: join(shots, 'stopped.png') }).catch(() => null);
  code = 2;
} finally {
  if (browser) await browser.close();
  await world.close();
}
console.log(code ? '' : fails.length ? 'iron-entry-world: RED (' + fails.length + ')' : 'iron-entry-world: green');
process.exit(code || (fails.length ? 1 : 0));
