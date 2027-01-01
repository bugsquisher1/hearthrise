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
//   EW-8  at 1366x768 in English, Portuguese and Polish, a refusal standing: every word and press of Create Account and of hero creation (each
//         weapon) is whole inside its window, the note beside Enter on one line, nothing has to be scrolled to, and the sound's press is clear of it
//   EW-9  on a small laptop's page (1366x641, 1280x593) in the three languages, Sign In and Create Account stand whole under the tagline's two lines;
//         with a refusal standing the two lines are whole or gone, never half behind the window
//   EW-10 the hero list with hours of two digits and minutes of stamina ("10h 28m / 12h", a hunting hero's): no line is cut in the three languages
//   EW-11 with every spot for new players taken, Create Account says so in the three languages and links the Discord server in a new tab
//   EW-12 in a browser on half the screen (955x936) and on a laptop's page (1280x720, 1536x730, 1280x593, 1440x900, 1911x936, 1920x1080) the weapons stand in even rows, on the tall ones each picked in turn, and no fighter's name lies on another in the three languages (the 50-party audit, 2026-12-26)
//   EW-14 the first screen's one press recruits the three and leaves the four in town; Hunts, the Mill Cellar on the map and Start Hunt are each ringed in turn, and the server
//         holds all four in the Mill Cellar
//   EW-15 a color picked at hero creation is the hero's on the server
//   EW-13 Create Account says how old a player must be, in the three languages
// The lines themselves are mutation-proven by tests/iron-entry.mjs. mutant-anchors: none — a walk of the real game
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { launchOptions } from './_chrome.mjs';
import { ENTRY_TEXT as W } from '../src/data/text/entry.js';
import { OUTFITS, WEAPON_OUTFIT } from '../src/data/hunt-outfits.js';
import { ENTRY as PT } from '../src/data/text/pt-BR/entry.js';
import { ENTRY as PL } from '../src/data/text/pl-PL/entry.js';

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
  const read = async (code) => { await page.evaluate((v) => localStorage.setItem('hr.lang', v), code + '@' + Date.now()); await page.reload({ waitUntil: 'load' }); };
  /* what the window cuts, as drawn: words and presses past its inside, a part that has to be scrolled, the sound's press over it */
  const cut = () => page.evaluate(async () => {
    /* a line the press adds grows the window, and the door seats itself again on the frame after (stage.js seat) */
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const body = document.querySelector('.idoor .id-body'), edge = body.getBoundingClientRect(), win = body.closest('.id-win').getBoundingClientRect(), sound = document.querySelector('.id-sound').getBoundingClientRect();
    const past = (r) => r.width > 0 && (r.right > edge.right + 1 || r.left < edge.left - 1 || r.bottom > edge.bottom + 1), out = [], range = document.createRange();
    const all = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    while (all.nextNode()) { range.selectNodeContents(all.currentNode); if (past(range.getBoundingClientRect())) out.push(all.currentNode.data.trim()); }
    for (const b of body.querySelectorAll('button, input')) if (past(b.getBoundingClientRect())) out.push('[' + (b.textContent || b.className || b.name) + ']');
    for (const e of [body, ...body.querySelectorAll('.id-fill')]) if (e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== 'visible') out.push('scrolls ' + (e.scrollHeight - e.clientHeight) + ' px');
    const need = body.querySelector('.id-need');
    if (need && need.getClientRects().length && need.textContent) { range.selectNodeContents(need); if (range.getClientRects().length > 1) out.push('"' + need.textContent + '" breaks over two lines'); }
    if (sound.left < win.right && sound.top < win.bottom) out.push('the sound lies over it');
    return out;
  });
  /* the tagline and the window on a short page: what one covers of the other, what the page cuts */
  const SMALL = [[1366, 641], [1280, 593]];
  const small = async (at, mayGo) => {
    for (const [width, height] of SMALL) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);   // the window is seated again once its size is known
      for (const c of await cut()) short9.push(at + ' ' + height + ': ' + c);
      const r = await page.evaluate(() => {
        const box = (e) => { const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; }, tag = document.querySelector('.id-tag');
        return { gone: getComputedStyle(tag).visibility === 'hidden', lines: [...tag.children].map(box), plate: box(document.querySelector('.id-win .ik-plate')), win: box(document.querySelector('.id-win')) };
      });
      if (r.win.bottom > height || r.plate.top < 0) short9.push(at + ' ' + height + ': the page cuts the window');
      if (r.gone ? !mayGo : r.lines[0].top < 0 || r.lines[1].bottom > r.plate.top) short9.push(at + ' ' + height + ': the tagline is ' + (r.gone ? 'gone' : 'covered'));
      await shot('small-' + at.replace(/ /g, '-') + '-' + height);
    }
    await page.setViewportSize({ width: 1366, height: 768 });
  };
  const short9 = [];
  const heroes = async () => (await world.db.query('select c.name, c.slot from public.character_names c')).rows;

  await page.goto(world.url + '?ui=iron', { waitUntil: 'load' });
  await screen('sign-in');
  step('EW-1 a computer starts with the caret in the first box', await page.waitForFunction(() => document.activeElement && document.activeElement.matches('[data-id-screen="sign-in"] input[name="email"], input[type="email"]'), null, { timeout: 3000 }).then(() => true, () => false), await page.evaluate(() => document.activeElement && document.activeElement.outerHTML.slice(0, 120)));
  await form({ email: MAIL, password: 'not-the-password' });
  const wrong = await says();
  step('EW-1 a wrong password is refused in words', wrong === W.msg_sign_in_failed && await page.inputValue('.id-win [name=email]') === MAIL, wrong);
  await shot('sign-in');

  await page.click('[data-id-go="create"]');
  await screen('create');
  await form({ email: MAIL, password: PASSWORD, confirm: 'something-else-again' });
  const differ = await says();
  step('EW-2 two passwords that differ are caught', differ === W.msg_mismatch, differ);
  const lost8 = [], full11 = [], FULL_SAID = { en: W.msg_sign_up_full, 'pt-BR': PT.msg_sign_up_full, 'pl-PL': PL.msg_sign_up_full };
  for (const lang of ['pt-BR', 'pl-PL', 'en']) {
    await read(lang);
    await screen('sign-in');
    await small(lang + ' sign-in', false);
    await page.click('[data-id-go="create"]');
    await screen('create');
    await small(lang + ' account', false);
    const age = { en: W, 'pt-BR': PT, 'pl-PL': PL }[lang].age;
    step('EW-13 Create Account says the age to play, ' + lang, !!age && (await page.textContent('.id-agree')).includes(age), age);
    await form({ email: MAIL, password: PASSWORD, confirm: 'something-else-again' });
    await says();
    await small(lang + ' refused', true);
    for (const c of await cut()) lost8.push(lang + ' account: ' + c);
    await shot('create-account-' + lang);
    /* the server's answer once the last spot for new players is taken (3070) */
    const FULL = 'All spots for new players are taken. Join the Discord to hear when more open.', door = /\/auth\/v1\/signup/;
    await page.route(door, (r) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ code: 403, error_code: 'unknown', msg: FULL }) }));
    await form({ confirm: PASSWORD });
    await page.waitForSelector('.id-msg a').catch(() => null);
    const full = await page.evaluate(() => ({ said: document.querySelector('.id-msg').firstChild?.data, href: document.querySelector('.id-msg a')?.href, target: document.querySelector('.id-msg a')?.target }));
    if (full.said !== FULL_SAID[lang] || !/^https:\/\/discord\.gg\//.test(full.href || '') || full.target !== '_blank') full11.push(lang + ' ' + JSON.stringify(full));
    for (const c of await cut()) full11.push(lang + ': ' + c);
    await shot('spots-full-' + lang);
    await page.unroute(door);
  }
  step('EW-11 every spot taken: said in the player\'s language, with the way to the Discord server in a new tab', !full11.length, full11.join(' | '));
  step('EW-9 the tagline is whole over the window on a small laptop', !short9.length, short9.join(' | '));
  await form({ confirm: PASSWORD });
  await page.waitForSelector('[data-id-resend]');
  step('EW-2 the confirmation email names the address', (await page.innerText('.id-win')).includes(MAIL));
  await page.locator('[data-id-go="create"]').click({ timeout: 4000 }).catch(() => {});   // Change Email (the 50-party audit, 100)
  step('EW-2 Change Email goes back to the form with the address in it', await page.waitForSelector('[data-id-screen="create"] input[name="email"]', { timeout: 4000 }).then((e) => e.inputValue(), () => '') === MAIL);
  await page.click('[data-id-go="sign-in"]');
  await screen('sign-in');
  await form({ email: MAIL, password: PASSWORD });
  await page.waitForSelector('.id-create');

  const hidden = [];
  for (const set of ['tank', 'javelin', 'dual_axes', 'scythe', 'ranger', 'mage', 'grimoire', 'healer', 'club', 'ranger']) {
    await page.click('[data-id-set="' + set + '"]');
    const lost = await page.evaluate((lines) => lines.filter((line) => {
      const p = [...document.querySelectorAll('.id-create p')].find((e) => e.textContent === line), r = p && p.getBoundingClientRect();
      return !r || !r.height || r.top < 0 || r.bottom > innerHeight || !p.contains(document.elementFromPoint(r.left + 4, r.top + r.height / 2));
    }), [W.rule_1, W.rule_2, W.rule_3]);
    if (lost.length) hidden.push(set + ': ' + lost.join(' '));
  }
  /* the one at the fire wears what that weapon's hero wears in the game (a fresh player, 2026-12-31: a hooded brawler stood for the Scythe, a reaper stood in town) */
  const looks = {};
  for (const set of ['club', 'scythe', 'spirit_blades', 'mage', 'grimoire', 'tank']) { await page.click('[data-id-set="' + set + '"]'); looks[set] = await page.evaluate(() => { const b = document.querySelector('.id-spot [aria-pressed="true"]'); return b && b.parentElement.dataset.look; }); }
  const marked = () => page.evaluate(() => { const b = document.querySelector('.id-plaque .id-best'); return !!b && getComputedStyle(b).display !== 'none'; }), after = await marked();
  await page.click('[data-id-set="club"]');
  step('EW-3 Recommended stands under the Club alone', !after && await marked(), 'after Spirit Blades ' + after + ', with the Club ' + await marked());
  const own = ['scythe', 'spirit_blades', 'grimoire'].filter((s) => looks[s] !== OUTFITS[WEAPON_OUTFIT[s]]);
  step('EW-3 the hero at the fire wears the picked weapon\'s own look', !own.length && new Set(Object.values(looks)).size === 6, JSON.stringify([own, looks]));
  step('EW-3 the three lines on weapons stay in sight', !hidden.length, hidden.join(' | '));
  /* a square drawn under a pointer that rests opens nothing (Fable review 2026-12-23 B7: Mend's card stood over the colors as the screen opened) */
  const tip = () => page.evaluate(() => { const e = document.querySelector('.id-tip'); return !!e && !e.hidden; });
  await page.hover('[data-id-ability]');
  await page.waitForTimeout(200);
  const moved = await tip();
  await page.evaluate(() => { document.querySelector('.id-tip').hidden = true; document.querySelector('[data-id-set="mage"]').click(); });
  await page.waitForTimeout(500);
  step('EW-3 a card opens for a pointer that moves, none for one that rests', moved && !(await tip()), 'moved ' + moved + ', at rest ' + await tip());
  await page.click('[data-id-set="ranger"]');
  /* the weapon just picked is told in the window: its card said it again and stood over a fighter (played 2026-12-31) */
  await page.hover('[data-id-set="ranger"]', { position: { x: 20, y: 12 } });
  await page.waitForTimeout(200);
  const twice = await tip();
  await page.hover('[data-id-set="mage"]');
  await page.waitForTimeout(200);
  step('EW-3 the picked weapon has no card over the fighters, another one has', !twice && await tip(), 'picked ' + twice + ', another ' + await tip());
  await page.fill('[name=hero]', 'x');
  await page.click('[data-id-enter]');
  const short = await says();
  step('EW-3 a short name is said and sends nothing', !!short && (await heroes()).length === 0, short);
  await shot('create-hero');
  const food = await page.evaluate(() => document.querySelector('.id-kit dd').textContent);
  step('EW-3 the food you start with reads as an item and a count (third party audit 72)', /^Cooked Shrimp ×\d+$/.test(food), food);

  const lost12 = [];
  for (const lang of ['pt-BR', 'pl-PL', 'en']) {
    await read(lang);
    await page.waitForSelector('.id-create');
    for (const c of await cut()) lost8.push(lang + ' hero: ' + c);   // no name typed: its line stands between the presses
    await page.fill('[name=hero]', 'x!');
    await page.click('[data-id-enter]');
    await says();
    for (const set of ['tank', 'javelin', 'club', 'dual_axes', 'scythe', 'spirit_blades', 'mage', 'grimoire', 'healer', 'ranger']) {
      await page.click('[data-id-set="' + set + '"]');
      for (const c of await cut()) lost8.push(lang + ' ' + set + ': ' + c);
    }
    await shot('create-hero-' + lang);
    for (const [width, height] of [[955, 936], [1280, 720], [1536, 730], [1280, 593], [1440, 900], [1911, 936], [1920, 1080]]) {
      const at = lang + ' ' + width + 'x' + height + ' ';
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(500);
      const names = await page.evaluate(() => [...document.querySelectorAll('.id-plaque')].map((e) => { const b = e.getBoundingClientRect(); return { n: e.innerText.replace(/\s+/g, ' '), l: b.left, r: b.right, t: b.top, b: b.bottom }; }));
      if (names.length !== 5 || names.some((x) => !x.n)) lost12.push(at + 'CONTROL: ' + names.length + ' names');
      /* each of the ten is on the figure that carries it: the Javelin and the Grimoire were on nobody (played 2026-12-31) */
      if (lang === 'en') for (const w of ['Sword', 'Javelin', 'Club', 'Hatchets', 'Scythe', 'Spirit Blades', 'Bow', 'Wand', 'Grimoire', 'Staff']) if (names.filter((x) => x.n.includes(w)).length !== 1) lost12.push(at + 'no one figure carries the ' + w);
      for (const [i, x] of names.entries()) {
        if (x.l < 0 || x.r > width || x.b > height) lost12.push(at + 'off the page: ' + x.n);
        for (const y of names.slice(i + 1)) if (x.l < y.r && y.l < x.r && x.t < y.b && y.t < x.b) lost12.push(at + x.n + ' lies on ' + y.n);
      }
      const row = await page.evaluate(() => { const n = {}; for (const e of document.querySelectorAll('.id-weapon')) { const y = Math.round(e.getBoundingClientRect().top); n[y] = (n[y] || 0) + 1; } return Object.values(n); });
      if (new Set(row).size !== 1) lost12.push(at + 'the weapons stand in uneven rows: ' + row.join(' and '));
      if (height >= 900) {
        /* every weapon is named under its square, whole, and nothing has to be scrolled to (played 2026-12-31: at 1440 x 900 ten bare icons) */
        const dumb = await page.evaluate(() => { const fill = document.querySelector('.id-fill'); return [...document.querySelectorAll('.id-weapon > span')].filter((e) => !e.getClientRects().length || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent + ' has no whole name').concat(fill.scrollHeight > fill.clientHeight + 1 ? ['the window is ' + (fill.scrollHeight - fill.clientHeight) + ' px short'] : []); });
        if (dumb.length) lost12.push(at + dumb.join(', '));
        /* each weapon picked in turn: the squares of a row stand on one line and are one size (Tyler 2026-12-30: Spirit Blades, picked, sank its row), and no heading stands over nothing */
        for (const set of ['tank', 'spirit_blades', 'dual_axes', 'healer', 'ranger']) {
          await page.click('[data-id-set="' + set + '"]');
          const bad = await page.evaluate(() => {
            const art = [...document.querySelectorAll('.id-weapon')].map((b) => { const r = b.getBoundingClientRect(), i = (b.querySelector('.ik-sock, img, canvas') || b).getBoundingClientRect(); return { n: b.textContent, t: Math.round(r.top), y: Math.round(i.top), w: Math.round(i.width), h: Math.round(i.height) }; });
            const lead = (x) => art.find((o) => Math.abs(o.t - x.t) < 30), off = art.filter((x) => x.t !== lead(x).t || x.y !== lead(x).y || x.w !== lead(x).w || x.h !== lead(x).h).map((x) => x.n);
            const bare = [...document.querySelectorAll('.id-fill > .ik-sec')].filter((h) => h.getClientRects().length && h.nextElementSibling && !h.nextElementSibling.getBoundingClientRect().height).map((h) => 'nothing under ' + h.textContent);
            return off.concat(bare);
          });
          if (bad.length) lost12.push(at + set + ' picked, out of line: ' + bad.join(', '));
        }
      }
      await shot('create-hero-' + width + 'x' + height + '-' + lang);
    }
    await page.setViewportSize({ width: 1366, height: 768 });
  }
  step('EW-12 the weapons stand in even rows, and no fighter\'s name lies on another in a half-width window or on a laptop', !lost12.length, lost12.join(' | '));
  step('EW-8 no word or press is cut in three languages', !lost8.length, lost8.join(' | '));

  await page.fill('[name=hero]', NAME);
  /* EW-15 the colors picked here are the ones the server keeps */
  await page.click('[data-id-region="head"][data-id-dye="8"]');
  await page.click('[data-id-enter]');
  await inGame();
  const made = await heroes(), held = (await world.db.query("select item_id from public.player_equipment where item_id = 'practice_bow'")).rows;
  step('EW-4 one hero, by its name, with the weapon picked', made.length === 1 && made[0].name === NAME && held.length === 1, JSON.stringify([made, held]));
  const colors = (await world.db.query('select base_colors from public.player_outfits where slot = 0')).rows[0];
  step('EW-15 the hood\'s color picked at creation is the hero\'s on the server', !!colors && colors.base_colors.head === 8, JSON.stringify(colors));
  step('EW-4 the game is in the new interface', await skin() === 'iron', await skin());

  await page.goto(world.url, { waitUntil: 'load' });
  await inGame();
  step('EW-5 a reload with no ?ui=iron keeps the new interface', await skin() === 'iron', await skin());

  const toList = async () => {
    await page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-app', 'characters'); document.getElementById('app').appendChild(b); b.click(); });
    await page.waitForSelector('.id-heroes');
  };
  await toList();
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
  /* the widest stamina, as a hunting hero's reads: hours of two digits and the minutes */
  await world.db.query('update public.player_state set stamina_ms = $1, stamina_at = now()', [(10 * 60 + 28) * 60000]);
  const lost10 = [];
  for (const lang of ['pt-BR', 'pl-PL', 'en']) {
    await read(lang);   // a reload enters the game
    await inGame();
    await toList();
    await page.waitForFunction(() => /10\D+2[89]/.test((document.querySelector('.id-heroes .id-rest') || {}).innerText || ''));
    for (const c of await page.evaluate(() => [...document.querySelectorAll('.id-heroes .id-who > *, .id-heroes .id-rest > small')].filter((e) => e.scrollWidth > e.clientWidth && e.clientWidth).map((e) => e.innerText))) lost10.push(lang + ': ' + c);
    await shot('heroes-' + lang);
  }
  step('EW-10 no hero\'s line is cut in three languages', !lost10.length, lost10.join(' | '));
  await page.click('.id-main');
  await inGame();
  step('EW-6 Play enters the game', true);
  /* EW-14: the first hunt is picked on the map (Tyler 2026-12-30) */
  const out4 = async () => (await world.db.query('select hunt_id from public.hunt_sessions where ended_at is null')).rows.map((r) => r.hunt_id), lit = [];
  await page.click('[data-hs-act="recruit-send"]:not([disabled])', { timeout: 20000 });
  for (const sel of ['[data-hs-open="hunts"][data-coach-ring]', '.hmap-pin[data-hunt="mill_cellar"][data-coach-ring] > .hmap-hit', '.hw-hunt-enter[data-coach-ring]']) {
    lit.push(await page.waitForSelector(sel, { timeout: 20000 }).then(async (e) => { if (!lit.length) lit.quiet = !(await out4()).length; await e.click(); return true; }, () => sel));
    if (lit.length === 2) await shot('first-pick');
  }
  for (let i = 0; i < 20 && (await out4()).length < 4; i++) await page.waitForTimeout(500);
  const four = await out4();
  step('EW-14 the first hunt is picked on the map, each press ringed', lit.every((x) => x === true) && lit.quiet && four.length === 4 && four.every((h) => h === 'mill_cellar'), JSON.stringify([lit, lit.quiet, four]));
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
