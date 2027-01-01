#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/fight-explains.mjs — THE FIGHT SCREEN SAYS WHAT ITS CONTROLS DO (the owner's first hour, 2026-12-18: "nothing is explained").
//
//   node tests/fight-explains.mjs               the rules, in a real Chromium on tests/fixtures/hunt-envelope.json
//   node tests/fight-explains.mjs --mutate      every planted defect must turn its rule red
//   node tests/fight-explains.mjs --shots <dir> also writes 1366x657 and 844x390 pictures
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-60 | The fight screen explains itself
// ci-run: node tests/fight-explains.mjs
// ci-run: node tools/mutant-gate.mjs node tests/fight-explains.mjs --mutate
// mutant-anchors: src/shell/widgets/action-bar.js src/shell/widgets/fight-tips.js src/shell/windows/configure-action.js src/data/glossary.js
//
//   FE-1  a slot that waits for a skill level prints it on the slot ("Melee 8"; "Lv 8" on a phone), inside the slot and, on a desktop, under its icon
//   FE-2  every fight control says what it does in the bar's tooltip: under the pointer, on the keyboard's focus, and on a phone by a hold
//         (which changes nothing) or a tap (which also acts); the lines follow the server's settings and role
//   FE-3  Configure action: its ? explains slot order, the condition, runes, abilities, Mana and cooldowns; Move down swaps the slot with the next one; the list opens on
//         the moves this hero can use now, and "Show all N" (N the real count) brings the locked rest
//   FE-4  the hunt bar's steps end on "Ends at Level 5", inside the bar (a phone's bar has no steps)
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, UID, serve, SDK_STUB } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { ABILITIES } from '../src/data/abilities.js';
import { t } from '../src/render/player-text.js';

const MOVES = Object.values(ABILITIES).filter((a) => a.active).length;
const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const lineRe = (line) => new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');
const LOAD_MS = 15000;
const wait = (page, fn, arg, ms = LOAD_MS) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

/* A new hero's Cellar: Sword and Shield, no skill over 1, Frost Slam (its first Level-gated attack) on slot 2. */
const GATED = 'frost_slam', GATE = ABILITIES[GATED].unlock;
function cellarHero() {
  const e = clone(FIXTURE);
  Object.assign(e.hunt_settings, { role: 'tank', discipline: 'shield', stance: 'offensive' });
  e.hunt_settings.slots[1] = { action: { type: 'ability', id: GATED }, conditions: [] };
  e.skills = { melee: { xp: 0, level: 1 } };
  e.state = Object.assign({}, e.state, { level_xp: charXpForLevel(3) });
  delete e.level;
  return e;
}

async function checks(overrides, shots) {
  const fails = [];
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const open = async (viewport, env, touch = false) => {
    const ctx = await browser.newContext({ viewport, hasTouch: touch });
    const page = await ctx.newPage(), s = { env, version: 1, calls: [] };
    const next = () => withServerLevel(Object.assign(clone(s.env), { version: ++s.version }));
    await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
    await pinFonts(page);
    await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
      const name = r.request().url().split('?')[0].split('/').pop(), body = JSON.parse(r.request().postData() || '{}');
      s.calls.push({ name, body });
      const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
      if (name === 'hr_boot') return json(bootAnswer(body, next));
      if (name === 'hr_load') return json(next());
      if (name === 'hr-accrue') return json(Object.assign({ accrued: true }, next()));
      if (name === 'hr_action_set_options') Object.assign(s.env.hunt_settings, body.p_opts);
      return json({ ok: true });
    });
    await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'domcontentloaded' });
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"], .hb-bar'));
    if (await page.$('[data-app="play"][data-slot="0"]')) await page.click('[data-app="play"][data-slot="0"]');
    const up = await wait(page, () => document.querySelectorAll('.hb-slot[data-item]').length === 20);
    if (!up) fails.push('HARNESS the hunt never mounted at ' + viewport.width);
    return { ctx, page, s };
  };
  const tipOf = (page) => page.evaluate(() => { const x = document.querySelector('.hb-tip'), r = x.getBoundingClientRect(); return x.classList.contains('is-on') && r.height > 0 && r.top >= 0 && r.right <= innerWidth ? x.textContent : ''; });
  const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, name + '.png') }); };
  const CTL = (id, val) => '.hb-plaque [data-tip-for="' + id + '"]' + (val ? '[data-val="' + val + '"]' : '');
  try {
    for (const [tag, viewport] of [['1366x657', { width: 1366, height: 657 }], ['844x390', { width: 844, height: 390 }]]) {
      const phone = tag === '844x390', { ctx, page, s } = await open(viewport, cellarHero(), phone);
      await page.waitForTimeout(400);
      /* FE-1 */
      const cap = await page.evaluate(() => {
        const li = document.querySelector('.hb-slot[data-slot="1"]'), seen = Array.from(li.querySelectorAll('.hb-cap span')).find((x) => x.getClientRects().length);
        if (!seen) return null;
        const b = li.getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(seen);
        const r = g.getBoundingClientRect(), i = li.querySelector('.hh-icon').getBoundingClientRect();
        return { words: seen.textContent, inside: r.left >= b.left && r.right <= b.right && r.bottom <= b.bottom, under: r.top >= i.bottom - 1, px: parseFloat(getComputedStyle(seen).fontSize) };
      });
      if (!cap || cap.words !== (phone ? 'Lv ' : 'Melee ') + GATE || !cap.inside || cap.px < 12 || (!phone && !cap.under)) fails.push('FE-1 [' + tag + '] a locked slot does not print its level: ' + JSON.stringify(cap));
      await shot(page, '1-slot-caption-' + tag);
      /* FE-4 */
      const end = await page.evaluate(() => { const x = document.querySelector('.ht-end'), b = x.closest('.ht-bar').getBoundingClientRect(), q = x.getBoundingClientRect(); return { words: x.textContent, seen: q.width > 0, inside: q.left >= b.left && q.right <= b.right, bar: Math.round(b.height) }; });
      if (end.words !== 'Ends at Level 5' || end.seen === phone || (!phone && !end.inside)) fails.push('FE-4 [' + tag + '] the steps do not say where they end: ' + JSON.stringify(end));
      /* FE-2 */
      const want = [['setup', null, /saved?|settings/i], ['prep', null, /Hunt prep.*setups/], ['more', null, /More Fight Settings.*Gold Reserve/], ['target', null, /attack first/],
        /* a stance's line is its Hunt prep stat row (§11): the tip's <b> name and <p> line join in textContent, so the row is matched as it ends */
        ['stance', 'offensive', lineRe(t('prep.stance_more', { dealt: 10, taken: 10 }))], ['stance', 'balanced', lineRe(t('prep.stance_balanced'))], ['stance', 'defensive', lineRe(t('prep.stance_less', { dealt: 10, taken: 15 }))],
        ['chase', null, /Chase on: the hero walks up/], ['distance', null, /A melee hero fights next to its target/]];
      const sent = () => s.calls.filter((c) => c.name === 'hr_action_set_options').length;
      for (const [id, val, re] of want) {
        if (phone && id === 'target') continue;
        const at = await page.$(CTL(id, val)), where = '[' + tag + '] ' + id + (val ? ' ' + val : '');
        if (!at) { fails.push('FE-2 ' + where + ' names no tooltip'); continue; }
        if (phone) {
          const b = await (id === 'setup' ? await page.$('.hb-set .hs-name') : id === 'distance' ? await page.$('.hb-dist .hb-label') : at).boundingBox();
          if (!b) { fails.push('FE-2 ' + where + ' is off the screen'); continue; }   // (a hold that acted moved it away)
          const p = { x: b.x + b.width / 2, y: b.y + b.height / 2 }, cdp = await ctx.newCDPSession(page);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
          await page.waitForTimeout(650);
          const held = await tipOf(page);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.waitForTimeout(150);
          if (!re.test(held)) fails.push('FE-2 ' + where + ' held says ' + JSON.stringify(held));
          if (sent() || await page.$('.hs-win:not(.is-leaving), .hb-plaque.is-open')) fails.push('FE-2 ' + where + ' a hold acted');
        } else {
          await at.hover();
          const said = await tipOf(page);
          if (!re.test(said)) fails.push('FE-2 ' + where + ' hovered says ' + JSON.stringify(said));
          if (id === 'prep' && !/Shortcut: P/.test(said)) fails.push('FE-2 Hunt prep names no key');
          if (id === 'stance' && val === 'offensive') await shot(page, '2-tip-style-' + tag);
          if (id === 'distance') await shot(page, '2-tip-distance-' + tag);
          if (id === 'prep') await shot(page, '2-tip-prep-' + tag);
        }
      }
      if (fails.some((f) => f.startsWith('FE-2'))) { await ctx.close(); break; }   // a hold that acted left the panel as it pleased
      if (phone) {
        /* a phone names what comes under an old touch as hovered, as a mouse, once a window over it has closed (reviews 2026-12-31) */
        await wait(page, () => !document.querySelector('.hb-tip.is-on'), null, 8000);   // the last hold's own words have gone
        for (const q of [CTL('distance'), '.hb-slot[data-slot="1"]']) await page.$eval(q, (e) => e.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
        if (await tipOf(page)) fails.push('FE-2 [' + tag + '] a hover with no finger down opens ' + JSON.stringify(await tipOf(page)));
        await page.tap(CTL('chase'));
        await wait(page, () => /^Chase/.test((document.querySelector('.hb-tip.is-on') || {}).textContent || ''), null, 3000);
        const tapped = await tipOf(page);
        if (sent() !== 1 || !/^Chase/.test(tapped)) fails.push('FE-2 a tap on Chase sent ' + sent() + ' and says ' + JSON.stringify(tapped));
        await shot(page, '2-tap-chase-' + tag);
      } else {
        await page.mouse.move(2, 200);
        if (await tipOf(page)) fails.push('FE-2 the tooltip stays after the pointer left');
        await page.focus('.hb-plaque .hb-prep');
        await page.keyboard.press('Tab');
        const focused = await tipOf(page);
        if (!/More Fight Settings/.test(focused)) fails.push('FE-2 the keyboard\'s focus says ' + JSON.stringify(focused));
        await page.focus(CTL('stance', 'balanced'));
        if (!/Balanced/.test(await tipOf(page))) fails.push('FE-2 the keyboard\'s focus on Balanced says nothing');
      }
      /* FE-3 */
      if (!phone) await page.mouse.move(2, 200);
      await page.click('.hb-slot[data-slot="1"]');
      if (!(await wait(page, () => document.querySelector('[data-hs-win="configure-action"] .ca-row.is-on'), null, 5000))) { fails.push('FE-3 [' + tag + '] Configure action did not open: ' + await page.evaluate(() => JSON.stringify([...document.querySelectorAll('.hs-win')].map((w) => w.textContent.slice(0, 160))))); await shot(page, '7-closed-' + tag); await ctx.close(); continue; }
      const list = () => page.evaluate(() => {
        const r = Array.from(document.querySelectorAll('.ca-runs .ca-row')), b = document.querySelector('.ca-all'), has = (x, c) => x.classList.contains(c);
        return { n: r.length, locked: r.filter((x) => has(x, 'is-locked') && !has(x, 'is-on')).length, pick: r.filter((x) => has(x, 'is-on')).length, all: b.getClientRects().length ? b.textContent : '' };
      });
      await page.waitForTimeout(300);
      const short = await list();
      await shot(page, '7-configure-' + tag);
      if (short.locked || !short.pick || short.n < 2 || short.all !== 'Show All (' + MOVES + ')') fails.push('FE-3 [' + tag + '] the list does not open on what this hero can use: ' + JSON.stringify(short));
      else {
        await page.click('.ca-all');
        await wait(page, () => document.querySelectorAll('.ca-runs .ca-row.is-locked').length > 1, null, 3000);
        const whole = await list();
        if (whole.n !== MOVES || whole.all || !whole.locked) fails.push('FE-3 [' + tag + '] Show all shows ' + JSON.stringify(whole));
      }
      if (!phone) {
        await page.click('[data-hs-win="configure-action"] .hs-help');
        const said = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="configure-action"] .hs-win-help [data-gloss-row]')).filter((x) => x.getClientRects().length).map((x) => x.getAttribute('data-gloss-row')).join());
        if (said !== 'slot_order,condition,runes,ability,mana,cooldown') fails.push('FE-3 its ? explains ' + JSON.stringify(said));
        await shot(page, '7-help-' + tag);
      }
      const seen = [];
      for (const b of await page.$$('.ca [data-x="down"]')) if (await b.isVisible()) seen.push(b);
      if (seen.length !== 1 || (await seen[0].textContent()) !== 'Move down') fails.push('FE-3 [' + tag + '] no one press reads Move down');
      else {
        await seen[0].click();
        await wait(page, () => document.querySelector('.ca-rank').textContent.startsWith('Slot 3,'), null, 3000);
        const rank = await page.textContent('.ca-rank');
        const bar = s.calls.map((c) => c.body.p_opts && c.body.p_opts.slots).filter(Boolean).pop();
        if (!rank.startsWith('Slot 3,') || !JSON.stringify((bar || [])[2] || '').includes(GATED)) fails.push('FE-3 [' + tag + '] Move down did not take slot 2 to slot 3: ' + rank + ' ' + JSON.stringify(s.calls.slice(-2)).slice(0, 300));
      }
      await ctx.close();
    }
  } finally { await browser.close(); server.close(); }
  return fails;
}

const MUTANTS = [
  ['FE-2 a phone opens a tooltip on a hover', 'src/shell/widgets/fight-tips.js', "w.matchMedia('(hover: none)').matches", 'false'],
  ['FE-1 the padlock says nothing again', 'src/shell/widgets/action-bar.js', "cap ? (cap.skill.length <= 7 ?", "cap ? (true ? '' : true ?"],
  ['FE-2 the fight controls say nothing', 'src/shell/widgets/fight-tips.js', "case 'mouseover': if (", "case 'mouseover': if (false && "],
  ['FE-2 a hold changes the setting', 'src/shell/widgets/fight-tips.js', '{ st.held = false; return true; }', '{ st.held = false; return false; }'],
  ['FE-3 a new hero reads every locked move', 'src/shell/windows/configure-action.js', 'const more = !v.all &&', 'const more = false &&'],
  ['FE-3 Move down moves the slot up', 'src/shell/windows/configure-action.js', "x === 'up' ? -1 : 1", "x === 'up' ? 1 : -1"],
  ['FE-3 the ? says nothing of runes', 'src/data/glossary.js', "['rune', 'runes'], ['configure-action', 'hunt-prep']", "['rune', 'runes'], ['hunt-prep']"],
];

async function main() {
  const at = process.argv.indexOf('--shots'), shots = at > 0 ? process.argv[at + 1] : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (process.argv.includes('--mutate')) {
    let bad = 0;
    for (const [name, file, a, b] of MUTANTS) {
      const src = await readFile(join(ROOT, file), 'utf8');
      if (src.split(a).length !== 2) { console.log('  STALE   ' + name); bad++; continue; }
      const rule = name.split(' ')[0], hit = (await checks({ [file]: src.replace(a, () => b) })).filter((f) => f.startsWith(rule + ' '));
      console.log((hit.length ? '  caught  ' : '  ESCAPED ') + name); if (!hit.length) bad++;
    }
    process.exit(bad ? 1 : 0);
  }
  const fails = await checks(null, shots);
  for (const f of fails) console.log('FAIL  ' + f);
  console.log(fails.length ? 'fight-explains: ' + fails.length + ' FAILED' : 'fight-explains: green');
  process.exit(fails.some((f) => f.startsWith('HARNESS')) ? 2 : fails.length ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
