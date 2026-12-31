#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/window-focus.mjs — A WINDOW A KEY OPENS TAKES THE FOCUS AND GIVES IT BACK (src/shell/window-focus.js).
//
//   node tests/window-focus.mjs            the rules, in a real Chromium
//   node tests/window-focus.mjs --mutate   every planted defect must turn a named rule RED
//   ... --mutate --only=<name fragment>    just those mutants, after the clean control
//
// ci-step: in-page-59 | A window opened by a key takes the focus, Tab and Escape work in it, and it gives the focus back (play.html)
// ci-run: node tests/window-focus.mjs
// ci-run: node tools/mutant-gate.mjs node tests/window-focus.mjs --mutate
//
// mutant-anchors: src/shell/window-focus.js src/shell/shell.js src/shell/window-head.js src/shell/press-ack.js src/shell/windows/hunts.js src/shell/widgets/stamina-buy.js src/styles/iron.css
// mutant-writes-tree: no — page mutants are served overrides
//
// QA pass 13: a window opened by its key took no focus and stood 51 to 61 Tabs away. play.html with supabase-js and the REST paths
// stubbed (tests/_client-harness.mjs) on tests/fixtures/alpha-envelope.json, at 1440x900, in town.
//   WF-1  EVERY WINDOW BY ITS KEY (the catalogue's rows with a key, no section switch, not the Game Master's): with nothing focused
//         the key puts the focus on the window's frame (or on the control the window names first, Hunts' picked line: WF-8), a dialog
//         named by the title it shows; one Tab stands inside it, one Shift+Tab
//         from there is the frame's side of it, never past the page; Escape closes it and the focus goes back to nothing, so Enter is
//         Chat's again and the frame is no stop left behind. Enter on Chat puts the caret in its field, as before
//   WF-2  BACK TO WHERE IT WAS: a key pressed with the focus on an icon of the dock (the row is redrawn as a window opens), on the
//         strip's All characters and on a control inside another window: each has the focus again after Escape, after the key pressed a
//         second time, and after Enter on the window's X. A control gone since: the window it stood in has it
//   WF-3  A PRESS A KEY MADE: Enter on an icon, Enter on a menu's line (back to its group's icon), Enter on a creature in Hunts (the
//         Book takes Hunts' place and the focus; closed, Hunts is back at its picked line): the same. A mouse press on an icon leaves the focus out of the window, and
//         a window the game opens itself takes none
//   WF-5  A PRESS KEEPS ITS PLACE: Buy in the Shop pressed by Enter (off while the server answers) has the focus again with the answer, so
//         a second Enter is Buy's, not Chat's (src/shell/press-ack.js)
//   WF-4  ESCAPE IN A FIELD (Settings' search): leaves the field for its window, still open, its words kept; the next closes it
//   keys-2, ten minutes of keyboard-only play:
//   WF-8  H TO HUNTING IN TWO PRESSES: H puts the focus on Hunts' picked line, the list's one Tab stop; Down and Up pick the next and
//         the last line (the page follows) and keep the focus; Enter on the line presses the page's Enter, never Chat's
//   WF-7  A MODAL HOLDS TAB (Configure action by K): forty Tabs and forty Shift+Tabs stay inside it; the focus put behind it comes back in
//         on the next Tab; Escape closes it and the focus goes back to the icon it was opened from. The stamina row's panel, opened by
//         Enter on its +, takes the focus, holds Tab, and Escape gives the + the focus again
//   WF-6  LEAVE HUNT BY ITS KEY (out on the fixture's hunt): Backspace twice with nothing focused sends ONE hr_hunt_leave; in Chat's field
//         or under a modal it sends none; the button's tip and the Settings key list name it
//   WF-9  NO LEAVE BY ACCIDENT (QA pass 14: Escape out of the Bag's search, then Backspace, started a leave nobody can take back): two
//         presses from the Bag's frame, after an Escape out of its search, on its X or with Supplies open send none; from the World
//         one press (held as long as you like) only asks, in the bar's status line; Escape lets it go and opens nothing; after the wait a
//         press asks again. QA pass 15: Supplies, the Places menu and the Bag opened by MOUSE (the focus left on the icon, a HUD control) and
//         Chat's X pass none either
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, serve, SDK_STUB, signIn as enter } from './_client-harness.mjs';
import { judge, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { scopedMutants } from '../tools/lib/mutant-scope.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const { SHELL_WINDOWS } = await import(pathToFileURL(join(ROOT, 'src/data/shell-windows.js')).href);
const { SETTINGS } = await import(pathToFileURL(join(ROOT, 'src/data/settings.js')).href);
const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const wait = (page, fn, arg, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

/* `hunting`: the hero is out on the fixture's hunt (WF-6). `calls`: every RPC name the page sent. */
async function stub(page, { hunting = false, calls = [] } = {}) {
  /* every window shown (the reveal is tests/path-reveal.mjs), and a player who has opened Chat before (a new account's starts small: first-screen.mjs) */
  const env = clone(BASE_ENV), residue = { showEveryWindow: { on: true, at: 1 }, chatOpen: { on: true, at: 1 } };
  if (!hunting) {
    for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events']) delete env[k];
    env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null, gold: 100000 });
  }
  env.shop = Object.assign({}, env.shop, { offers: [{ offer: 'supply.bronze_axe', item: 'bronze_axe', kind: 'tool', price: 120 }, { offer: 'supply.carrot_seed', item: 'carrot_seed', kind: 'seed', price: 5 }] });
  let version = 1;
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    calls.push(name);
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    if (name === 'hr_put_client_states') { Object.assign(residue, ...Object.values(JSON.parse(r.request().postData() || '{}').p_puts || {})); return json({ ok: true }); }
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(withServerLevel(clone(env)), { version: ++version, ok: true, client_state: clone(residue) }))({ p_slot: slot })));
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(withServerLevel(clone(env)), { version: ++version, ok: true, client_state: clone(residue) }));
    return json({ ok: true });
  });
}

/* Where the focus stands: the window whose frame holds it, the window it is inside, and the control. */
const at = (page) => page.evaluate(() => {
  const a = document.activeElement, w = a && a.closest('.hs-win');
  return { frame: a && a.matches('.hs-win') ? a.getAttribute('data-hs-win') : null, inside: w ? w.getAttribute('data-hs-win') : null, none: !a || a === document.body,
    name: a ? a.getAttribute('aria-label') : null, role: a ? a.getAttribute('role') : null, title: w ? w.querySelector('.hs-win-name').textContent : null,
    wrole: w ? w.getAttribute('role') : null, wname: w ? w.getAttribute('aria-label') : null, first: !!a && a.hasAttribute('data-hs-first'),
    open: a ? a.getAttribute('data-hs-open') || (a.getAttribute('data-hs-group') ? 'group:' + a.getAttribute('data-hs-group') : a.getAttribute('data-app')) : null,
    tag: a ? a.tagName + '.' + a.className : null };
});
const frameHas = (page, id, ms = 3000) => wait(page, (i) => document.activeElement && document.activeElement.matches('.hs-win[data-hs-win="' + i + '"]'), id, ms);
/* ...or the control it names first (data-hs-first: Hunts' picked line) */
const holds = (page, id, ms = 3000) => wait(page, (i) => { const a = document.activeElement, w = a && a.closest('.hs-win'); return !!w && w.matches('[data-hs-win="' + i + '"]') && (a === w || a.hasAttribute('data-hs-first')); }, id, ms);
/* ...and Hunts' own, once its list has come (its code loads as it opens) */
const firstLine = (page) => wait(page, () => !!document.activeElement && document.activeElement.matches('[data-hs-win="hunts"] [data-hs-first]'), null, 3000);
/* the window's X that shows: Chat draws its own */
const closeOf = (id) => '[data-hs-win="' + id + '"] :is(.hs-close, .hk-close):visible';
const shut = (page, id) => wait(page, (i) => !document.querySelector('.hs-win[data-hs-win="' + i + '"]:not(.is-leaving)'), id, 3000);
const opened = (page, id) => wait(page, (i) => document.querySelector('.hs-win[data-hs-win="' + i + '"]:not(.is-leaving)'), id, 3000);
const drop = (page) => page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
const keyOf = (r) => (r.key === 'escape' ? 'Escape' : r.key === 'enter' ? 'Enter' : r.key);

/* Sign in and play slot 0, the world up with Chat open (in town) or the hunt bar (out hunting). */
async function signIn(page, port, o) {
  page.setDefaultTimeout(8000);
  await stub(page, o);
  await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'load', timeout: 45000 });
  await enter(page);
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, (w) => document.querySelector('.hs-launchers .hs-launch') && document.querySelector(w), o.hunting ? '[data-hs-widget="hunt-topbar"]' : '[data-hs-win="chat"]');
}
const sent = (calls, name) => calls.filter((c) => c === name).length;

async function checks(overrides, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } }), ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });   // ctx2: WF-6, signed in afresh
  try {
    const page = await ctx.newPage(), calls = [];
    if (!(await signIn(page, port, { calls }))) { fails.push('WF-1 fixture: the World never came up with Chat open'); return fails; }
    await page.waitForTimeout(500);
    /* a window the game opens itself (Chat, at start) takes no focus */
    if ((await at(page)).inside) fails.push('WF-3 a window the game opened took the focus: ' + JSON.stringify(await at(page)));

    /* ── WF-1 ── */
    const rows = SHELL_WINDOWS.filter((r) => r.key && !r.section && !r.gm && !r.modal && r.id !== 'inspect');
    if (rows.length < 18) fails.push('WF-1 CONTROL: the catalogue holds only ' + rows.length + ' windows with a key');
    for (const r of rows) {
      /* Chat opened afresh by its key, not raised */
      if (r.typing) { await page.click(closeOf(r.id)); await shut(page, r.id); }
      await drop(page);
      await page.keyboard.press(keyOf(r));
      if (r.typing) {
        if (!(await wait(page, () => document.activeElement && document.activeElement.matches('.hc-field'), null, 3000))) fails.push('WF-1 ' + r.id + ': its key put no caret in its field: ' + JSON.stringify(await at(page)));
        await page.click(closeOf(r.id));   // one the player opened takes the Escape that opens Settings
        await shut(page, r.id);
        continue;
      }
      if (!(await opened(page, r.id))) { fails.push('WF-1 fixture: ' + r.key + ' did not open ' + r.id + ': ' + JSON.stringify(await at(page)) + ' ' + (await page.evaluate(() => Array.from(document.querySelectorAll('.hs-win')).map((w) => w.getAttribute('data-hs-win') + (w.matches('.is-leaving') ? ' leaving' : '')).join()))); continue; }
      if (!(await holds(page, r.id))) { fails.push('WF-1 ' + r.id + ': opened by ' + r.key + ' it took no focus: ' + JSON.stringify(await at(page))); await page.click(closeOf(r.id)); continue; }
      const f = await at(page);
      if (f.wrole !== 'dialog' || !f.wname || f.wname !== f.title) fails.push('WF-1 ' + r.id + ': a reader hears ' + JSON.stringify([f.wrole, f.wname]) + ' for "' + f.title + '"');
      if (r.id === 'hunts' && !(await firstLine(page))) fails.push('WF-8 H put the focus on ' + JSON.stringify(f) + ', not on the picked line');
      await page.keyboard.press('Tab');
      if ((await at(page)).inside !== r.id || (await at(page)).frame) fails.push('WF-1 ' + r.id + ': a Tab from its frame stands at ' + JSON.stringify(await at(page)));
      await page.keyboard.press('Shift+Tab');
      await drop(page);
      await page.evaluate((i) => { const w = document.querySelector('.hs-win[data-hs-win="' + i + '"] .hs-close'); w.focus(); }, r.id);
      await page.keyboard.press('Escape');
      if (!(await shut(page, r.id))) { fails.push('WF-1 ' + r.id + ': Escape did not close it'); await page.click(closeOf(r.id)).catch(() => {}); }
      const after = await at(page);
      if (!after.none) fails.push('WF-1 ' + r.id + ': closed, the focus is at ' + JSON.stringify(after) + ', want nothing, as before it opened');
      if (await page.evaluate(() => !!document.querySelector('.hs-win[tabindex]'))) fails.push('WF-1 ' + r.id + ': a frame is a stop after it gave the focus back');
    }

    /* ── WF-2 ── */
    const froms = [['the bag\'s icon', '.hs-launchers .hs-launch[data-hs-open="inventory"]', 'inventory'], ['the Town icon', '.hs-launchers [data-hs-group="town"]', 'group:town'], ['All characters', '.char-tool[data-app="characters"], .char-tool', null]];
    for (const [words, sel, want] of froms) {
      for (const how of ['Escape', 'its key', 'the X']) {
        await page.focus(sel);
        const from = (await at(page)).open;
        if (want && from !== want) fails.push('WF-2 fixture: ' + words + ' took no focus');
        await page.keyboard.press('h');
        if (!(await holds(page, 'hunts'))) { fails.push('WF-2 ' + words + ': H from it left the focus at ' + JSON.stringify(await at(page))); continue; }
        if (how === 'the X') { await page.focus(closeOf('hunts')); await page.keyboard.press('Enter'); } else await page.keyboard.press(how === 'Escape' ? 'Escape' : 'h');
        await shut(page, 'hunts');
        const now = await at(page);
        if (now.open !== from || now.inside) fails.push('WF-2 ' + words + ': Hunts closed by ' + how + ' gave the focus to ' + JSON.stringify(now) + ', want it back on ' + words);
      }
    }
    /* a control in another window, and one that is gone when its turn comes: Storage stands beside the bag, as the two do */
    const HELD = '#wf-held', chest = SHELL_WINDOWS.find((r) => r.id === 'storage').key;
    const over = async () => {
      await page.keyboard.press(chest);
      if (!(await holds(page, 'storage'))) fails.push('WF-2 ' + chest + ' from a control of the bag left the focus at ' + JSON.stringify(await at(page)));
      if (!(await page.$('.hs-win[data-hs-win="inventory"]:not(.is-leaving)'))) fails.push('WF-2 fixture: Storage put the bag away');
    };
    await drop(page);
    await page.keyboard.press('b');
    await holds(page, 'inventory');
    await page.evaluate(() => { const b = document.querySelector('[data-hs-win="inventory"] [data-hs-act="cat"][data-cat="all"]'); b.id = 'wf-held'; b.focus(); });
    await over();
    await page.keyboard.press('Escape');
    await shut(page, 'storage');
    if (!(await page.evaluate((s) => document.activeElement.matches(s), HELD))) fails.push('WF-2 Storage closed and the bag\'s control has no focus: ' + JSON.stringify(await at(page)));
    await over();
    await page.evaluate((s) => { document.querySelector(s).disabled = true; }, HELD);
    await page.keyboard.press('Escape');
    await shut(page, 'storage');
    if ((await at(page)).frame !== 'inventory') fails.push('WF-2 the control is gone and the bag has not the focus: ' + JSON.stringify(await at(page)));
    await page.keyboard.press('Escape');
    await shut(page, 'inventory');

    /* ── WF-3 ── */
    await page.focus('.hs-launchers .hs-launch[data-hs-open="character"]');
    await page.keyboard.press('Enter');
    if (!(await frameHas(page, 'character'))) fails.push('WF-3 Enter on its icon opened Character with no focus: ' + JSON.stringify(await at(page)));
    await page.keyboard.press('Escape');
    await shut(page, 'character');
    if ((await at(page)).open !== 'character') fails.push('WF-3 Character closed and its icon has no focus: ' + JSON.stringify(await at(page)));
    await page.focus('.hs-launchers [data-hs-group="town"]');
    await page.keyboard.press('ArrowDown');
    const line = (await at(page)).open;
    await page.keyboard.press('Enter');
    if (!(await frameHas(page, line))) fails.push('WF-3 Enter on the ' + line + ' line of the Places menu left the focus at ' + JSON.stringify(await at(page)));
    await page.keyboard.press('Escape');
    await shut(page, line);
    if ((await at(page)).open !== 'group:town') fails.push('WF-3 ' + line + ' closed and the Town icon has no focus: ' + JSON.stringify(await at(page)));
    await drop(page);
    await page.keyboard.press('h');
    await holds(page, 'hunts');
    await page.click('[data-hs-win="hunts"] [data-hs-act="hd-tab"][data-tab="creatures"]');
    const CREATURE = '[data-hs-win="hunts"] button[data-hs-goto^="monster|"], [data-hs-win="hunts"] [data-hs-goto^="monster|"] button';
    await wait(page, (s) => Array.from(document.querySelectorAll(s)).some((b) => b.getClientRects().length), CREATURE, 4000);
    const creature = await page.evaluate((s) => { const b = Array.from(document.querySelectorAll(s)).find((x) => x.getClientRects().length); if (b) b.focus(); return b ? b.textContent : null; }, CREATURE);
    if (!creature) fails.push('WF-3 fixture: no creature to press in Hunts');
    else {
      await page.keyboard.press('Enter');
      /* its page is the Book's, which stands in Hunts' place; closed, Hunts is back at its picked line */
      if (!(await frameHas(page, 'wiki'))) fails.push('WF-3 a creature\'s page opened by Enter left the focus at ' + JSON.stringify(await at(page)));
      await page.keyboard.press('Escape');
      await shut(page, 'wiki');
      if (!(await firstLine(page))) fails.push('WF-3 the Book closed and Hunts has not the focus: ' + JSON.stringify(await at(page)));
    }
    await page.keyboard.press('Escape');
    await shut(page, 'hunts');
    await drop(page);
    await page.click('.hs-launchers .hs-launch[data-hs-open="inventory"]');
    await opened(page, 'inventory');
    await page.waitForTimeout(250);
    if ((await at(page)).inside) fails.push('WF-3 a mouse press on the bag\'s icon moved the focus into the bag: ' + JSON.stringify(await at(page)));
    await page.click('.hs-launchers .hs-launch[data-hs-open="inventory"]');
    await shut(page, 'inventory');
    /* a menu's line still opens on the click (an icon opens on the press down, top-press.js createQuickPress), so it is judged too */
    await drop(page);
    await page.click('.hs-launchers [data-hs-group="town"]');
    await page.click('.hs-launch-menu [data-hs-open="' + line + '"]');
    await opened(page, line);
    await page.waitForTimeout(250);
    if ((await at(page)).inside) fails.push('WF-3 a mouse press on the ' + line + ' line of the Places menu moved the focus into its window: ' + JSON.stringify(await at(page)));
    await page.keyboard.press('Escape');
    await shut(page, line);

    /* ── WF-5 ── */
    await drop(page);
    await page.keyboard.press('v');
    await frameHas(page, 'shop');
    await page.focus('[data-hs-win="shop"] .sp-ware[data-item="carrot_seed"]');   // by key: a mouse press here would hide what the menu line left
    await page.keyboard.press('Enter');
    const BUY = '[data-hs-win="shop"] [data-hs-act="buy"]:not(:disabled)';
    if (!(await wait(page, (s) => Array.from(document.querySelectorAll(s)).some((b) => b.getClientRects().length), BUY, 4000))) fails.push(await page.evaluate(() => document.activeElement.matches('.hc-field'))
      ? 'WF-5 Enter on an item in the Shop, after a mouse press on a menu line that is gone, opened Chat' : 'WF-5 fixture: nothing in the Shop can be bought');
    else {
      await page.evaluate((s) => { const b = Array.from(document.querySelectorAll(s)).find((x) => x.getClientRects().length); b.focus(); }, BUY);
      await page.keyboard.press('Enter');
      await wait(page, () => { const b = document.querySelector('[data-hs-win="shop"] [data-hs-act="buy"]'); return !!b && !b.hasAttribute('aria-busy') && !b.disabled; }, null, 4000);
      await page.waitForTimeout(400);
      const now = await page.evaluate(() => ({ act: document.activeElement.getAttribute('data-hs-act'), tag: document.activeElement.tagName, chat: document.activeElement.matches('.hc-field'), answered: Array.from(document.querySelectorAll('[data-hs-win="shop"] [role="status"]')).map((m) => m.textContent).join('') }));
      if (now.chat) fails.push('WF-5 Enter on Buy, after a mouse press on a menu line that is gone, opened Chat');
      else if (!now.answered) fails.push('WF-5 fixture: the Shop said nothing to the press');
      else if (now.act !== 'buy') fails.push('WF-5 Buy pressed by Enter lost the focus to ' + JSON.stringify(now) + ' once its answer came');
    }
    await page.keyboard.press('Escape');
    await shut(page, 'shop');

    /* ── WF-4 ── */
    await drop(page);
    await page.keyboard.press('Escape');
    await frameHas(page, 'settings');
    await page.focus('[data-hs-win="settings"] [data-hs-act="search"]');
    await page.keyboard.type('chat');
    await page.keyboard.press('Escape');
    const kept = await page.evaluate(() => { const i = document.querySelector('[data-hs-win="settings"]:not(.is-leaving) [data-hs-act="search"]'); return i ? i.value : null; });
    if (!(await frameHas(page, 'settings', 1500)) || kept !== 'chat') fails.push('WF-4 Escape in the search left ' + JSON.stringify([await at(page), kept]) + ', want Settings open, its frame holding the focus and the words kept');
    await page.keyboard.press('Escape');
    if (!(await shut(page, 'settings'))) fails.push('WF-4 the second Escape did not close Settings');

    /* ── WF-8 ── */
    const onLine = () => page.evaluate(() => {
      const a = document.activeElement, w = document.querySelector('[data-hs-win="hunts"]');
      return { hunt: a && a.getAttribute('data-hunt'), picked: !!a && a.getAttribute('aria-selected') === 'true', stops: w ? w.querySelectorAll('.hw-hunt[tabindex="0"]').length : 0,
        page: w ? w.querySelector('.hw-hd-name').textContent : null, name: a && a.querySelector('.hw-hunt-name') ? a.querySelector('.hw-hunt-name').textContent : null };
    });
    await drop(page);
    await page.keyboard.press('h');
    await firstLine(page);
    const l0 = await onLine();
    if (!l0.hunt || !l0.picked || l0.stops !== 1) fails.push('WF-8 H stood the focus at ' + JSON.stringify(l0) + ', want the picked line, the list one Tab stop');
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(150);
    const l1 = await onLine();
    if (!l1.hunt || l1.hunt === l0.hunt || !l1.picked || l1.stops !== 1 || l1.page !== l1.name) fails.push('WF-8 Down from ' + l0.hunt + ' stood at ' + JSON.stringify(l1) + ', want the next line picked, focused and its page shown');
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(150);
    if ((await onLine()).hunt !== l0.hunt) fails.push('WF-8 Up did not go back to ' + l0.hunt + ': ' + JSON.stringify(await onLine()));
    await page.evaluate(() => { window.__wfEnter = 0; document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-hs-win="hunts"] .hw-hunt-enter')) window.__wfEnter++; }, true); });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const went = await page.evaluate(() => ({ enter: window.__wfEnter, chat: !!document.activeElement && document.activeElement.matches('.hc-field') }));
    if (went.enter !== 1 || went.chat) fails.push('WF-8 Enter on the picked line pressed the page\'s Enter ' + went.enter + ' time(s)' + (went.chat ? ' and opened Chat' : ''));
    await page.keyboard.press('Escape');
    await shut(page, 'hunts');

    /* ── WF-7 ── */
    await page.focus('.hs-launchers .hs-launch[data-hs-open="inventory"]');
    await page.keyboard.press('k');
    const modalId = 'configure-action';
    if (!(await opened(page, modalId))) fails.push('WF-7 fixture: K opened no Configure action');
    else {
      const inModal = () => page.evaluate((i) => !!document.activeElement && !!document.activeElement.closest('.hs-win[data-hs-win="' + i + '"]'), modalId);
      if (!(await inModal())) fails.push('WF-7 K opened the modal with the focus at ' + JSON.stringify(await at(page)));
      for (const k of ['Tab', 'Shift+Tab']) {
        for (let i = 0; i < 40; i++) {
          await page.keyboard.press(k);
          if (!(await inModal())) { fails.push('WF-7 ' + k + ' ' + (i + 1) + ' left the modal for ' + JSON.stringify(await at(page))); break; }
        }
      }
      await page.focus('.hs-launchers .hs-launch[data-hs-open="character"]');
      await page.keyboard.press('Tab');
      if (!(await inModal())) fails.push('WF-7 the focus put behind the modal stayed there on Tab: ' + JSON.stringify(await at(page)));
      await page.keyboard.press('Escape');
      if (!(await shut(page, modalId))) fails.push('WF-7 Escape did not close the modal');
      else if ((await at(page)).open !== 'inventory') fails.push('WF-7 the modal closed and the focus is at ' + JSON.stringify(await at(page)) + ', want the bag\'s icon it was opened from');
    }
    /* the stamina row's panel (a dialog over the action bar), opened by Enter on its + */
    const STAM = '[data-hs-widget="action-bar"] .hb-stam-buy[data-hs-act="stam-buy"]';
    await page.focus(STAM);
    await page.keyboard.press('Enter');
    const inBuy = () => page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('.hb-buy.is-on'));
    if (!(await wait(page, () => !!document.activeElement && !!document.activeElement.closest('.hb-buy.is-on'), null, 3000))) fails.push('WF-7 Enter on the stamina + left the focus at ' + JSON.stringify(await at(page)));
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press(i % 2 ? 'Shift+Tab' : 'Tab');
      if (!(await inBuy())) { fails.push('WF-7 Tab ' + (i + 1) + ' left the open stamina panel for ' + JSON.stringify(await at(page))); break; }
    }
    await page.keyboard.press('Escape');
    if (await page.evaluate(() => !document.activeElement || !document.activeElement.matches('.hb-stam-buy[data-hs-act="stam-buy"]') || document.querySelector('.hb-buy.is-on'))) fails.push('WF-7 the stamina panel closed and the focus is at ' + JSON.stringify(await at(page)) + ', want its +');

    /* ── WF-6 ── */
    const out = await ctx2.newPage(), hc = [];
    if (!(await signIn(out, port, { hunting: true, calls: hc }))) fails.push('WF-6 fixture: the hunting world never came up');
    else {
      const LEAVE = '[data-hs-widget="hunt-topbar"] [data-hs-act="leave"]';
      if (!(await wait(out, (s) => { const b = document.querySelector(s); return !!b && b.getClientRects().length > 0 && !b.disabled; }, LEAVE, 8000))) fails.push('WF-6 fixture: no Leave hunt to press');
      const tip = await out.evaluate((s) => [document.querySelector(s).title, document.querySelector(s).getAttribute('aria-keyshortcuts')], LEAVE);
      if (!/Backspace/.test(tip[0] || '') || tip[1] !== 'Backspace') fails.push('WF-6 Leave hunt\'s tip names no key: ' + JSON.stringify(tip));
      await out.keyboard.press('Enter');   // Chat, its caret in its field
      if (!(await wait(out, () => document.activeElement && document.activeElement.matches('.hc-field'), null, 3000))) fails.push('WF-6 fixture: Enter put no caret in Chat');
      await out.keyboard.press('Backspace');
      await out.evaluate(() => document.activeElement.blur());
      await out.keyboard.press('k');
      if (!(await opened(out, modalId))) fails.push('WF-6 fixture: K opened no modal out hunting');
      await out.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
      await out.keyboard.press('Backspace');
      await out.keyboard.press('Backspace');
      await out.waitForTimeout(250);
      if (sent(hc, 'hr_hunt_leave')) fails.push('WF-6 Backspace in Chat\'s field or twice under a modal sent ' + sent(hc, 'hr_hunt_leave') + ' leave(s)');
      await out.click('[data-hs-win="' + modalId + '"] .hs-close');
      await shut(out, modalId);
      /* WF-9 (QA pass 14: Escape out of the Bag's search, then Backspace, started a leave nobody can take back): from inside a window (its
         frame, its controls, after an Escape out of its field) or the bar's stamina dialog, two presses send none */
      /* a panel over the bar while a hero hunts: Supplies, from its Food button */
      const FOOD = '[data-hs-widget="action-bar"] .hi-sup[data-kind="food"]', SUPPLIES = () => !!document.querySelector('.hi-supwin.is-open');
      const twice = async (where) => {
        await out.keyboard.press('Backspace');
        await out.keyboard.press('Backspace');
        await out.waitForTimeout(250);
        if (sent(hc, 'hr_hunt_leave')) fails.push('WF-9 Backspace twice ' + where + ' sent ' + sent(hc, 'hr_hunt_leave') + ' leave(s)');
      };
      await out.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
      await out.keyboard.press('b');
      if (!(await frameHas(out, 'inventory'))) fails.push('WF-9 fixture: B opened no Bag out hunting');
      else {
        await twice('on the Bag\'s frame');
        await out.focus('[data-hs-win="inventory"] .hw-q');
        await out.keyboard.type('x');
        await out.keyboard.press('Backspace');
        await out.keyboard.press('Escape');
        if (!(await frameHas(out, 'inventory', 1500))) fails.push('WF-9 fixture: Escape in the Bag\'s search left the focus at ' + JSON.stringify(await at(out)));
        await twice('after an Escape out of the Bag\'s search');
        await out.focus('[data-hs-win="inventory"] .hs-close');
        await twice('on the Bag\'s X');
        await out.keyboard.press('Escape');
        await shut(out, 'inventory');
      }
      await out.focus(FOOD);
      await out.keyboard.press('Enter');
      if (!(await wait(out, SUPPLIES, null, 3000))) fails.push('WF-9 fixture: Enter opened no Supplies');
      else await twice('with Supplies opened by a key');
      await out.keyboard.press('Escape');
      /* QA pass 15: opened by MOUSE, the focus stays on the icon, a HUD control: Supplies and a window (the Bag) still pass no
         Leave key, two quick presses or not */
      await out.click(FOOD);
      if (!(await wait(out, SUPPLIES, null, 3000))) fails.push('WF-9 fixture: a click opened no Supplies');
      else await twice('with Supplies opened by mouse');
      await out.keyboard.press('Escape');
      await out.click('.hs-launchers [data-hs-group="town"]');
      if (!(await wait(out, () => Array.from(document.querySelectorAll('.hs-launch-menu')).some((m) => m.getClientRects().length), null, 3000))) fails.push('WF-9 fixture: a click opened no Places menu');
      else await twice('with the Places menu opened by mouse');
      await out.keyboard.press('Escape');
      await out.click('.hs-launchers .hs-launch[data-hs-open="inventory"]');
      if (!(await opened(out, 'inventory'))) fails.push('WF-9 fixture: a click opened no Bag out hunting');
      else await twice('with the Bag opened by mouse');
      await out.click('.hs-launchers .hs-launch[data-hs-open="inventory"]');
      await shut(out, 'inventory');
      /* ...and Chat, the HUD's own window, passes it only from the World: never from a control inside it */
      if (await out.$('[data-hs-win="chat"] .hk-close')) { await out.focus('[data-hs-win="chat"] .hk-close'); await twice('on the X of Chat'); }
      else fails.push('WF-9 fixture: no Chat open out hunting');
      /* ...and from the World: a held key, however long, is one press, and one press only asks (the bar's status line says so); Escape lets
         it go and opens nothing; a second press after the wait asks again; two presses leave, once */
      await out.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
      const asks = () => out.evaluate(() => (document.querySelector('[data-hs-widget="hunt-topbar"] .hh-intent-msg') || {}).textContent || '');
      await out.keyboard.down('Backspace');
      await out.keyboard.down('Backspace');   // a held key repeats: still one press
      await out.keyboard.down('Backspace');
      await out.keyboard.up('Backspace');
      await out.waitForTimeout(300);
      if (sent(hc, 'hr_hunt_leave')) fails.push('WF-9 one held Backspace with nothing focused sent ' + sent(hc, 'hr_hunt_leave') + ' leave(s), want it to ask first');
      if (!/Backspace again/.test(await asks())) fails.push('WF-9 one Backspace from the World asked nothing: the bar says ' + JSON.stringify(await asks()));
      const wins = () => out.evaluate(() => Array.from(document.querySelectorAll('.hs-win:not(.is-leaving)')).map((w) => w.getAttribute('data-hs-win')).sort().join());
      const before = await wins();
      await out.keyboard.press('Escape');
      await out.waitForTimeout(200);
      if (await asks()) fails.push('WF-9 Escape left the question up: ' + JSON.stringify(await asks()));
      if ((await wins()) !== before) fails.push('WF-9 the Escape that let the question go moved the windows too: ' + before + ' -> ' + (await wins()));
      await out.keyboard.press('Backspace');
      await out.waitForTimeout(4400);
      await out.keyboard.press('Backspace');
      await out.waitForTimeout(250);
      if (sent(hc, 'hr_hunt_leave')) fails.push('WF-9 a second Backspace after the wait sent a leave, want it to ask again');
      await out.keyboard.press('Escape');
      await out.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
      await out.keyboard.press('Backspace');
      await out.keyboard.press('Backspace');
      await out.waitForTimeout(600);
      if (sent(hc, 'hr_hunt_leave') !== 1) fails.push('WF-6 Backspace twice with nothing focused sent ' + sent(hc, 'hr_hunt_leave') + ' leave(s), want one');
      if (!SETTINGS.some((r) => r.type === 'hotkey' && r.key === 'Backspace' && r.label === 'Leave hunt')) fails.push('WF-6 the Settings key list does not name Backspace for Leave hunt');
    }
  } catch (e) {
    if (e !== FIRST_RED) throw e;
  } finally {
    await ctx.close();
    await ctx2.close();
    server.close();
  }
  return fails;
}

/* [name, file, from, to] */
const MUTANTS = [
  ['a window a key opens takes no focus (WF-1)', 'src/shell/window-focus.js', '        else { take(frame); late = id; }\n', ''],
  ['Chat\'s caret is taken off its field (WF-1)', 'src/shell/window-focus.js', 'if (wm.row(id).typing) { /* its field takes the caret */ } else if', 'if (false) { /* its field takes the caret */ } else if'],
  ['a closed window leaves the focus where it fell (WF-1)', 'src/shell/shell.js', ' focus.left();', ''],
  ['a reader hears the row\'s label, not the title (WF-1)', 'src/shell/window-head.js', "  attr(frame, 'aria-label', says);", ''],
  ['a frame stays a Tab stop (WF-1)', 'src/shell/window-focus.js', "    frame.addEventListener('blur', () => frame.removeAttribute('tabindex'), { once: true });\n", ''],
  ['the redrawn icon is never found again (WF-2)', 'src/shell/window-focus.js', '[el, name && doc.querySelector(name)].find(open)', '[el].find(open)'],
  ['a control that is gone leaves the focus nowhere (WF-2)', 'src/shell/window-focus.js', '    else if (frame) take(frame);\n', ''],
  ['a press a key made is a pointer\'s (WF-3)', 'src/shell/shell.js', 'focus.run(e.isTrusted && !e.detail, () => onClick(e))', 'focus.run(false, () => onClick(e))'],
  ['a mouse press moves the focus (WF-3)', 'src/shell/shell.js', 'focus.run(e.isTrusted && !e.detail, () => onClick(e))', 'focus.run(true, () => onClick(e))'],
  ['a menu\'s line is looked for after its menu is gone (WF-3)', 'src/shell/window-focus.js', "at = el.closest('[data-hs-group-box]') || el;", 'at = el;'],
  ['a press a key made loses its place (WF-5)', 'src/shell/press-ack.js', "key: e.type === 'click' && e.isTrusted && !e.detail, box", 'key: false, box'],
  ['a counter drawn afresh with its answer keeps no focus: the next Enter opens Chat (WF-5)', 'src/shell/press-ack.js', 'p.el.isConnected || !p.box ? p.el :', 'true ? p.el :'],
  ['Escape in a field does nothing (WF-4)', 'src/shell/window-focus.js', '      if (field) { take(field); return true; }\n', ''],
  ['a menu line the mouse pressed, gone, hands its mark to whatever takes the focus next: Enter opens Chat (WF-5)', 'src/shell/window-focus.js', '!h.isConnected && redrawn(h, e.target) ?', '!h.isConnected ?'],
  ['Hunts opens on its frame, 15 Tabs from Enter (WF-8)', 'src/shell/window-focus.js', 'return open(el) ? el : null; };', 'return null; };'],
  ['Hunts opened before its code has come keeps the focus on its frame (WF-8)', 'src/shell/shell.js', ' focus.drawn(id);', ''],
  ['a window whose code is on its way can take no focus (WF-1)', 'src/styles/iron.css', '@keyframes ik-wait { from { opacity: 0; } }', '@keyframes ik-wait { from { visibility: hidden; } }'],
  ['the list takes no key (WF-8)', 'src/shell/windows/hunts.js', "if (ev.type === 'keydown') return action === 'pick' && pickByKey(body, ev, el);", "if (ev.type === 'keydown') return false;"],
  ['a modal lets Tab out behind it (WF-7)', 'src/shell/window-focus.js', 'return hold(e) || run(true,', 'return run(true,'],
  ['the stamina panel lets Tab out (WF-7)', 'src/shell/widgets/stamina-buy.js', ' && tabRound(box, e)) e.stopPropagation();', ') e.stopPropagation();'],
  ['the stamina panel gives no focus back (WF-7)', 'src/shell/widgets/stamina-buy.js', '  if (!open && box.contains(ctx.doc.activeElement)) plus.focus({ preventScroll: true });\n', ''],
  ['Leave hunt has no key (WF-6)', 'src/shell/window-focus.js', '() => fn() || press(e)', 'fn'],
  ['Backspace in a field leaves the hunt (WF-6)', 'src/shell/window-focus.js', '!keyBelongsToField(e.target, e.key) && onWorld(e.target) ?', 'true ?'],
  ['a window, a sheet or the stamina dialog passes the Leave key (WF-9)', 'src/shell/window-focus.js', ' && onWorld(e.target) ?', ' ?'],
  ['one press of the Leave key leaves (WF-9)', 'src/shell/window-focus.js', 'if (k.twice && (!armed || armed.k !== k)) {', 'if (false) {'],
  ['a held Leave key confirms itself (WF-9)', 'src/shell/window-focus.js', 'const k = !e.repeat && !e.ctrlKey', 'const k = !e.ctrlKey'],
  ['the Escape that lets the question go moves the windows too (WF-9)', 'src/shell/window-focus.js', ' if (esc) return true; }', ' }'],
  ['the question never lets go by itself (WF-9)', 'src/shell/window-focus.js', 'timer: setTimeout(letGo, TWICE_MS) };', 'timer: 0 };'],
  ['a window or popup opened by mouse passes the Leave key (WF-9, QA pass 15)', 'src/shell/window-focus.js', 'const b = k && !busy() && boxes', 'const b = k && boxes'],
  ['a window opened by mouse passes the Leave key (WF-9, QA pass 15)', 'src/shell/window-focus.js', 'wm.openIds().some((id) => !(wm.row(id) || {}).startsOpen) || Array', 'Array'],
  ['a popup opened by mouse passes the Leave key (WF-9, QA pass 15)', 'src/shell/window-focus.js', ' || Array.from(doc.querySelectorAll(POPUP)).some((x) => x.getClientRects().length > 0);', ';'],
  ['Chat open holds the Leave key (WF-6)', 'src/shell/window-focus.js', '!(wm.row(id) || {}).startsOpen', '!!id'],
  ['a key under a modal leaves the hunt (WF-6)', 'src/shell/window-focus.js', 'wm.openIds().some((id) => !(wm.row(id) || {}).startsOpen)', 'wm.openIds().some((id) => !(wm.row(id) || {}).startsOpen && !(wm.row(id) || {}).modal)'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null);
    for (const x of fails) console.log('  ✗ ' + x);
    console.log(fails.length ? 'window-focus: ' + fails.length + ' rule(s) RED' : 'window-focus: every window a key opens takes the focus, says its name and gives the focus back');
    process.exit(fails.length ? 1 : 0);
  }
  const only = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
  const MINE = scopedMutants('tests/window-focus.mjs', MUTANTS).filter((m) => m[0].includes(only));
  if (!MINE.length) process.exit(0);
  const clean = await cleanControl(() => checks(null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MINE) {
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
    console.log(report(name, await judge(() => checks({ [file]: text.replace(from, () => to) }, { stopAtFirst: true })), counts));
  }
  console.log(exitOf(counts) ? 'window-focus --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)' : 'window-focus --mutate: ' + MINE.length + '/' + MINE.length + ' mutants caught');
  process.exit(exitOf(counts));
}

main().catch((e) => { console.error(e); process.exit(2); });
