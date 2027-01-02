#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/settings-iron.mjs — SETTINGS UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Settings prototype, 2026-12-22):
// src/shell/windows/settings-iron.js and settings-iron/*, its data src/data/settings-iron.js, its sheet src/styles/iron-settings.css.
//
//   node tests/settings-iron.mjs                 every rule: the pure ones, then the real page on a stub server
//   node tests/settings-iron.mjs --pure          the pure rules alone
//   node tests/settings-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                              each page at each size, for the visual gate
//
//   ST-1  every live setting has a home in the new window, once; no page's Restore Defaults holds the language or the session recording
//   ST-2  whose text shows: with Viewed Hero Only another hero's number is hidden and the viewed hero's own, given or taken, stays
//   ST-3  at 1366×768 and 1920×1080, in town and in a hunt: every page opens, its presses and the foot stand in view with no scrolling, and
//         the window is over no action bar
//   ST-4  a preset writes its whole set, a switch thrown by hand makes it Custom, Apply to All Heroes says what it did
//   ST-5  Restore Defaults asks first, puts back that page alone, and Undo puts back what was there; a search finds a setting and works it
//   ST-17 one set of alerts for the account: party and town news each have a switch, and an old list of one hero's holds nothing back;
//         whose a setting is stands on its section alone, and an untouched page says nothing beside Restore Defaults
//   ST-6  text size, danger mark color and flashing effects are on the page at once, and gone with their default
//   ST-8  the page obeys: Reduced Motion answers the stylesheets and the code, whatever the device says; a kind of sound at 0 is silent and sound
//         behind another window stops; Chat's times, size and hidden words; a purchase over the line asks first and one under it does not
//   ST-9  this device's own: the frame rate limit slows the World, FPS and ping show and go, full screen turns on and off
//   ST-10 in the background: what ended, died, was found or filled is told once each, as the alert picks say, and only with the browser's leave
//   ST-13 Show Online Status, Whispers From and Invitations From: not to be pressed before the server has said how they
//         stand ("Connecting…"); a press asks, moves only with the answer, and a refusal puts it back and says so; Friends shows the same Show Online Status
//   ST-16 the classic window on a phone has the same two: Show in Discord turns off with the server's answer, and an account links and unlinks
//   ST-15 the Discord section: only where the server knows it; the switch moves with the answer; a linking code shows once asked for and goes
//         when the account is linked, when the page is left, and when the server says no
//   ST-14 the team's switch and the player's own: turned on for everyone (status.json `ui`), a computer opens the new interface at once,
//         whatever it picked before, and is offered no other; turned off for everyone, a page in play is today's within a check, and says nothing of a choice
//   ST-17 the sample fight's words stand in its picture and never cross: a whole round of it, in three languages, at both text sizes (they were drawn under
//         the picture and cut away, and Portuguese "Sangramento ×3" ran over the "38", 2026-12-31)
//   ST-7  the switch off: the live window as it was, and the new sheet and body never asked for
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-77 | Settings under the new interface - every setting has a home and does what it says, presets, restore and undo
// ci-run: node tests/settings-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/settings-iron.mjs --mutate
// mutant-anchors: src/shell/alert-prefs.js src/app/site-notice.js src/data/settings-iron.js src/hunt-view/scene-read.js src/shell/play-prefs.js src/shell/settings-model.js src/shell/windows/settings-iron.js src/shell/windows/settings-iron/account.js src/shell/windows/settings-iron/combat.js src/shell/windows/settings-iron/control.js src/shell/windows/settings-iron/desk.js src/shell/windows/settings-iron/find.js src/shell/windows/settings-iron/guide.js src/shell/windows/settings-iron/keys.js src/shell/windows/settings-iron/plan.js src/shell/windows/settings-iron/preview.js src/shell/windows/settings-iron/privacy.js src/shell/windows/settings-iron/restore.js src/shell/windows/settings.js src/styles/iron-settings.css
// ════════════════════════════════════════════════════════════════════════
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { FRESH } from './_chrome.mjs';
import { SETTINGS } from '../src/data/settings.js';
import { KEEP, PAGES, PRESETS, ROWS, SCOPES, restorable } from '../src/data/settings-iron.js';
import { readHunt } from '../src/hunt-view/scene-read.js';
import { cleaned } from '../src/render/clean-words.js';
import { mayPlay } from '../src/render/sound.js';
import { newsBetween } from '../src/shell/desk-news.js';
import { KEY_OWNERS, keysOf, mayTake } from '../src/data/key-picks.js';
import { setKeyWord, withKeys } from '../src/shell/key-map.js';
import { coachWords } from '../src/shell/key-words.js';
import { charXpForLevel } from '../src/core/xp.js';
import { GROUND_LOOT } from '../src/session/residue.js';
import { groundLootOf } from '../src/hunt-view/ground-loot.js';

const W = '[data-hs-win="settings"] ';
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const town = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const SIZES = [{ width: 1366, height: 768 }, { width: 1911, height: 936 }, { width: 1920, height: 1080 }];
const openSettings = async (page) => await openWin(page, 'Escape', 'settings') && wait(page, (q) => { const e = document.querySelector(q + '.si-page'); return !!e && getComputedStyle(e.closest('.si')).display === 'grid'; }, W, 9000);
const cat = async (page, id) => { await page.click(W + '.si-cats [data-cat="' + id + '"]'); await page.waitForTimeout(200); };
const root = (page, name) => page.evaluate((n) => document.documentElement.getAttribute(n), name);
const own = (s, field) => s.residue[field];   // what the server was given to keep
const settled = (page) => page.waitForTimeout(1600);   // a residue put goes out in a second

/* the two live rows that are not one setting: the key list is Controls, a note is one of Help's topics */
const DRAWN_AS_PAGES = { hotkey: 'controls', note: 'help', notes: 'help' };
function pure() {
  const fails = [], homes = PAGES.flatMap((p) => p.sections.flatMap((s) => s.rows));
  for (const r of SETTINGS) {
    const n = homes.filter((id) => id === r.id).length;
    if (r.id === 'ui.hudWindow' || DRAWN_AS_PAGES[r.type]) continue;
    if (n !== 1) fails.push('ST-1 the live setting ' + r.id + ' has ' + n + ' homes in the new window');
  }
  for (const id of homes) if (!ROWS[id]) fails.push('ST-1 a page names a setting that is not one: ' + id);
  for (const p of PAGES) for (const s of p.sections) if (s.scope !== null && !SCOPES.includes(s.scope)) fails.push('ST-1 a section is no one\'s: ' + p.id + ' ' + s.id);
  for (const p of PAGES) if (restorable(p.id).some((r) => ['ui.language', 'help.replay', 'social.online', 'social.whispers', 'social.invites', 'social.discord', 'social.link'].includes(r.id))) fails.push('ST-1 Restore Defaults on ' + p.id + ' reaches the language, the recording or the privacy picks');
  const loot = ROWS['loot.ground'];
  if (!homes.includes('loot.ground') || JSON.stringify(loot.options.map((o) => o.value)) !== JSON.stringify(GROUND_LOOT) || loot.default !== groundLootOf(null) || loot.bind.field !== 'groundLoot') fails.push('ST-1 Show Loot is not the loot feed\'s own pick');
  if (KEEP.length !== 8) fails.push('ST-1 KEEP is ' + KEEP.join());
  /* a hero in a party of two: unit 1 is the viewed one, unit 2 another hero, unit 7 a monster */
  const cs = (textFrom) => ({ slot: 0, uid: 'u', record: { residue: { textFrom, combatText: PRESETS.find((p) => p.id === 'all').shows } }, read: () => null, live: { heroUnits: () => [{ unit: 1, seat: 0, self: true }, { unit: 2, seat: 1, self: false }] } });
  const all = readHunt(cs('all')), me = readHunt(cs('me')), at = (r) => [r.shown('dealt', false, 7, 1), r.shown('taken', false, 1, 7), r.shown('heal', false, 1, 2), r.shown('dealt', false, 7, 2), r.shown('taken', false, 2, 7)].map(Number).join('');
  if (at(all) !== '11111') fails.push('ST-2 with every hero\'s text on, the numbers shown are ' + at(all));
  if (at(me) !== '11100') fails.push('ST-2 with Viewed Hero Only the numbers shown are ' + at(me) + ', want the viewed hero\'s three alone');
  /* the filter: the words and their disguises, never a word that only holds one */
  const hid = cleaned('FUCK this sh1t, kurwa, porra!'), left = 'class assassin Scunthorpe shiitake pedal cockatrice 10000 gp';
  if (/fuck|sh1t|kurwa|porra/i.test(hid) || !/this/.test(hid) || cleaned(left) !== left) fails.push('ST-8 the filter reads ' + hid + ' / ' + cleaned(left));
  /* a kind of sound at 0, and another window in use */
  const page = (hidden, focus) => ({ document: { hidden, hasFocus: () => focus } }), sound = (win, lv) => ({ win, level: () => Object.assign({ on: true, volume: 60 }, lv), last: new Map(), voices: 0 });
  const shares = { fight: 0, loot: 100, ui: 100 }, plays = (win, id, lv) => mayPlay(sound(win, lv), id, 1000);
  if (plays(page(false, true), 'hit', { shares }) || !plays(page(false, true), 'rare', { shares }) || !plays(page(false, true), 'click', { shares })) fails.push('ST-8 Combat Sounds at 0 is not silent, or silences the others');
  if (plays(page(false, false), 'hit', { back: false }) || !plays(page(false, false), 'hit', { back: true }) || plays(page(true, false), 'hit', {}) || plays(page(false, false), 'hit', {}) || !plays(page(false, true), 'hit', {})) fails.push('ST-8 Play Sound in Background does not say when a window behind another sounds');
  /* what happened between two reads of a hero */
  const base = { slot: 0, name: 'Mira', now: 1000, hunt: { id: 'h', ended: false, died: false, trains: false }, job: null, full: false, found: [] };
  const news = (was, now) => newsBetween(Object.assign({}, base, was), Object.assign({}, base, now)).map((n) => n.pick).join();
  for (const [want, was, now] of [['end', {}, { hunt: { id: 'h', ended: true } }], ['die', {}, { hunt: { id: 'h', ended: true, died: true } }], ['done', { hunt: { id: 'h', trains: true } }, { hunt: { id: 'h', trains: true, ended: true } }], ['end', {}, { hunt: null }],
    ['done', { job: { id: 'j', name: 'x', endsAt: 900 } }, {}], ['', { job: { id: 'j', name: 'x', endsAt: 5000 } }, {}], ['stam', {}, { full: true }], ['rare', {}, { found: [{ id: 'p' }] }], ['', {}, {}], ['', { found: null }, { found: [{ id: 'p' }] }]])
    if (news(was, now) !== want) fails.push('ST-10 ' + JSON.stringify([was, now]) + ' is told as "' + news(was, now) + '", want "' + want + '"');
  /* a leader's pick read in the background is said whatever the picks: the server takes that read for "told" (1912-party-told-before-bold.sql) */
  const warn = (a, b) => newsBetween(Object.assign({}, base, { warned: a }), Object.assign({}, base, { warned: b })).map((n) => [n.id, n.pick, n.text].join()).join('|'), W1 = { id: 'w1', text: 'Ana picked X on Bold.' };
  if (warn([], [W1]) !== 'warn:w1,,Ana picked X on Bold.' || warn([W1], [W1]) || warn(undefined, undefined)) fails.push('ST-10 a leader\'s pick read in the background is told as ' + JSON.stringify([warn([], [W1]), warn([W1], [W1])]));
  /* the keys: only a whole, unshared set is a pick; the shipped keys are all ones a player may take back; a line names the key of now */
  if (Object.values(KEY_OWNERS).some((k) => !mayTake(k)) || keysOf('inventory=k') || keysOf('inventory=w') || keysOf('nobody=b') || !keysOf('inventory=k configure-action=b')) fails.push('ST-11 what counts as a pick of keys is wrong');
  setKeyWord('tally=e house=q');
  if (withKeys("Open Tamsin's Tally (Q).") !== "Open Tamsin's Tally (E)." || coachWords({ id: 'x', text: 'Buy the House (E)' }, false, false, true).text !== 'Buy the House (Q)') fails.push('ST-11 a coach line names the old key');
  setKeyWord('');
  return fails;
}

/* What of the open page is in view: every press of the foot and the page's first, whole, inside the window; is the window over the action bar? */
const VIEW = (w) => {
  const root = document.querySelector(w + '.si'), win = root.closest('.hs-win').getBoundingClientRect(), page = root.querySelector('.si-page').getBoundingClientRect(), bar = document.querySelector('.hb-bar');
  const inside = (e, box) => { const b = e.getBoundingClientRect(); return b.height > 6 && b.top >= box.top - 1 && b.bottom <= box.bottom + 1 && b.left >= box.left - 1 && b.right <= box.right + 1; };
  const first = root.querySelector('.si-page button, .si-page select, .si-page input, .si-page .si-key');
  const cut = Array.from(root.querySelectorAll('.si-page button, .si-foot button, .si-cats > button, .si-label')).filter((e) => e.scrollWidth > e.clientWidth + 1 && !e.classList.contains('si-spot')).map((e) => e.textContent.trim().slice(0, 30));
  return { first: !!first && inside(first, page), foot: Array.from(root.querySelectorAll('.si-foot button')).every((e) => inside(e, win)), cats: Array.from(root.querySelectorAll('.si-cats > button')).every((e) => inside(e, root.querySelector('.si-cats').getBoundingClientRect())),
    over: !!bar && bar.getBoundingClientRect().height > 0 && win.bottom > bar.getBoundingClientRect().top + 1, cut, small: Array.from(root.querySelectorAll('*')).some((e) => e.children.length === 0 && e.textContent.trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12) };
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, pure, async ({ fails, open, shot, runs }) => {
    if (runs('ST-3')) for (const viewport of SIZES) for (const place of ['town', 'hunt']) {
      const at = ' in ' + place + ' at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, shippedFonts: true, before: iron, mutateEnv: place === 'town' ? town : null });
      if (!up || !(await openSettings(page))) { fails.push('ST-3 Settings did not open' + at); await ctx.close(); continue; }
      for (const p of PAGES) {
        await cat(page, p.id);
        if (['combat', 'effects', 'access', 'interface'].includes(p.id)) await page.waitForTimeout(shots ? 900 : 100);
        const r = await page.evaluate(VIEW, W);
        await shot(page, 'settings-iron-' + p.id + '-' + place + '-' + viewport.width);
        if (!r.first || !r.foot || !r.cats || r.over || r.small || r.cut.length) fails.push('ST-3 the ' + p.id + ' page' + at + ' reads ' + JSON.stringify(r));
      }
      if (errors.length) fails.push('ST-3 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-2')) {
      /* the page's own reader of a hunt, as the pure rule above asks it */
      const { ctx, page, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: town });
      const at = !up ? 'no page' : await page.evaluate(async (shows) => {
        const { readHunt } = await import('/src/hunt-view/scene-read.js');
        const r = readHunt({ slot: 0, uid: 'u', record: { residue: { textFrom: 'me', combatText: shows } }, read: () => null, live: { heroUnits: () => [{ unit: 1, seat: 0, self: true }, { unit: 2, seat: 1, self: false }] } });
        return [r.shown('dealt', false, 7, 1), r.shown('taken', false, 1, 7), r.shown('heal', false, 1, 2), r.shown('dealt', false, 7, 2), r.shown('taken', false, 2, 7)].map(Number).join('');
      }, PRESETS.find((p) => p.id === 'all').shows);
      if (at !== '11100') fails.push('ST-2 in the page, Viewed Hero Only shows ' + at + ', want 11100');
      await ctx.close();
    }

    if (runs('ST-4', 'ST-5', 'ST-6', 'ST-17')) {
      const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], shippedFonts: true, before: iron, mutateEnv: town });
      if (!up || !(await openSettings(page))) fails.push('ST-4 Settings did not open');
      else {
        const lit = () => page.evaluate((w) => Array.from(document.querySelectorAll(w + '[data-hs-act="preset"][aria-pressed="true"]')).map((b) => b.getAttribute('data-id')).join(), W);
        const press = async (sel) => { await page.click(W + sel); await page.waitForTimeout(150); };
        /* ST-17: the switches in Alerts are the account's; a kind one hero's old list had off is heard again, and each switch holds its own kinds for every hero */
        const heard = await page.evaluate(async () => { const m = await import('/src/shell/alert-prefs.js' + new URL(document.querySelector('link[rel="modulepreload"]').href).search);
          const held = (o) => ({ record: { residue: Object.assign({ alerts: { off: ['party', 'market'], seen: [] } }, o) } }), says = (o) => ['party', 'market', 'clan', 'death'].map((k) => Number(m.alertShown(held({}), k, [held({}), held(o)]))).join('');
          return [says({}), says({ alParty: { on: false, at: 5 } }), says({ alNews: { on: false, at: 5 } })].join(' '); });
        if (heard !== '1111 0111 1001') fails.push('ST-17 party and town news are told as ' + heard + ', want 1111 0111 1001');
        await cat(page, 'alerts');
        for (const id of ['alert.party', 'alert.news']) { if (!(await page.$(W + '[data-sid="' + id + '"]'))) fails.push('ST-17 Alerts has no ' + id); }
        const side = await page.evaluate((w) => [...document.querySelector(w + '.si-side').children].map((e) => e.localName + '.' + e.className.split(' ')[0]).join(), W), under = await page.evaluate((w) => document.querySelector(w + '.si-foot').innerText.trim().split('\n').length, W);
        if (side.split(',').length !== 2 || under !== 1) fails.push('ST-17 the page says again whose each setting is, or that nothing changed: ' + side + ' / ' + under);
        await cat(page, 'combat');
        if (await lit() !== 'std') fails.push('ST-4 a hero who never touched Combat Text reads ' + await lit() + ', want Default');
        for (const p of PRESETS) {
          await press('[data-hs-act="preset"][data-id="' + p.id + '"]');
          const on = await page.evaluate((w) => Object.fromEntries(Array.from(document.querySelectorAll(w + '.si-table [data-sid]')).map((b) => [b.getAttribute('data-sid').slice(6), b.getAttribute('aria-checked') === 'true'])), W);
          const from = await page.$eval(W + '[data-sid="text.from"]', (e) => e.value);
          if (await lit() !== p.id || from !== p.from || Object.entries(on).some(([k, v]) => { const [f, over] = k.split('.'); return p.shows[f][over] !== v; })) fails.push('ST-4 the preset ' + p.id + ' reads ' + await lit() + ', ' + from + ', ' + JSON.stringify(on));
        }
        await press('[data-sid="float.dealt.regular"]');
        const said = await page.$eval(W + '.si-copy', (e) => e.textContent);
        if (await lit() !== '' || !/Custom/.test(said)) fails.push('ST-4 a switch thrown by hand reads ' + await lit() + ' ' + said);
        await press('[data-hs-act="copy"]');
        const copied = await page.$eval(W + '.si-copy', (e) => e.textContent);
        if (!/heroes/i.test(copied) || /Current/.test(copied)) fails.push('ST-4 Apply to All Heroes says ' + copied);
        await settled(page);
        if (!own(s, 'combatText') || own(s, 'combatText').dealt.regular !== true || own(s, 'textFrom') !== 'all') fails.push('ST-4 the server was given ' + JSON.stringify([own(s, 'combatText'), own(s, 'textFrom')]));

        const foot = () => page.$eval(W + '.si-foot', (e) => e.textContent);
        await cat(page, 'effects');
        await page.$eval(W + '[data-sid="fx.peer"]', (e) => { e.value = '40'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); });
        await page.waitForTimeout(150);
        await cat(page, 'combat');
        await press('[data-hs-act="restore"]');
        if (await lit() !== '' || !/\?/.test(await foot())) fails.push('ST-5 Restore Defaults did not ask first: ' + await foot());
        await press('[data-hs-act="restore-yes"]');
        const back = await lit();
        await press('[data-hs-act="undo"]');
        if (back !== 'std' || await lit() !== '') fails.push('ST-5 restored to ' + back + ', undone to ' + await lit());
        await cat(page, 'effects');
        if (await page.$eval(W + '[data-sid="fx.peer"]', (e) => e.value) !== '40') fails.push('ST-5 Restore Defaults on Combat Text reached Effects');
        await page.fill(W + '[data-hs-act="search"]', 'flash');
        await page.waitForTimeout(250);
        const found = await page.evaluate((w) => Array.from(document.querySelectorAll(w + '.si-page [data-sid]')).map((e) => e.getAttribute('data-sid')).join(), W);
        if (found !== 'fx.flash') fails.push('ST-5 a search for flash finds ' + found);
        else await press('[data-sid="fx.flash"]');
        if (await root(page, 'data-flash') !== 'off') fails.push('ST-6 Flashing Effects off is not on the page: ' + await root(page, 'data-flash'));
        await page.fill(W + '[data-hs-act="search"]', '');
        await page.waitForTimeout(200);
        await cat(page, 'access');
        const mark = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--world-mark-fill').trim()), red = await mark();
        await page.selectOption(W + '[data-sid="fx.markColor"]', 'blue');
        await page.selectOption(W + '[data-sid="text.size"]', 'large');
        await page.waitForTimeout(200);
        const step = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--world-float-step').trim());
        if (await mark() === red || await step() !== '1') fails.push('ST-6 the World reads marks ' + await mark() + ' (red: ' + red + ') and text step ' + await step());
        await press('[data-hs-act="restore"]'); await press('[data-hs-act="restore-yes"]');
        if (await root(page, 'data-marks') !== null || await root(page, 'data-text-size') !== null || await root(page, 'data-flash') !== null || await mark() !== red) fails.push('ST-6 at their defaults the settings are still on the page');
      }
      if (errors.length) fails.push('ST-4 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-8', 'ST-9')) {
      const rich = (e) => { town(e); e.state.level_xp = charXpForLevel(31); e.gold = e.state.gold = 900000; e.hero_slots = [0]; e.inventory = {}; e.shop = { offers: [{ offer: 'gear.copper_ring', item: 'copper_ring', kind: 'gear', price: 180 }, { offer: 'gear.iron_warhammer', item: 'iron_warhammer', kind: 'gear', price: 120000 }], bids: {} }; };
      const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: rich });
      if (!up || !(await openSettings(page))) fails.push('ST-8 Settings did not open');
      else {
        const pick = async (id, v) => { await page.selectOption(W + '[data-sid="' + id + '"]', v); await page.waitForTimeout(150); }, tog = async (id) => { await page.click(W + '[data-sid="' + id + '"]'); await page.waitForTimeout(150); };
        /* every reduced-motion rule of the page's sheets: does it hold now? */
        const calm = () => page.evaluate(() => { const out = []; const walk = (rs) => { for (const r of rs) { if (r.media && /inert|0px|prefers-reduced-motion: reduce/.test(r.media.mediaText) && r.cssText.includes('animation')) out.push(matchMedia(r.media.mediaText).matches); if (r.cssRules) walk(r.cssRules); } }; for (const x of document.styleSheets) try { walk(x.cssRules); } catch (e) { /* not ours */ } return { n: out.length, on: out.filter(Boolean).length }; });
        await cat(page, 'access');
        /* a window's sheet may land between two readings: it brings its rule to both sides, so On and the device's own are matched on the rules that do NOT hold */
        const was = await calm();
        await pick('motion.reduced', 'on');
        const on = await calm();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await pick('motion.reduced', 'off');
        let off = await calm();
        for (let i = 0; i < 10 && off.on; i++) { await page.waitForTimeout(200); off = await calm(); }   // a sheet is answered as it loads: read between its coming and that, its rule still asks the device
        await pick('motion.reduced', 'auto');
        const auto = await calm();
        await page.emulateMedia({ reducedMotion: null });
        if (!was.n || was.on || !on.on || off.on || auto.n - auto.on !== on.n - on.on || await root(page, 'data-motion') !== null) fails.push('ST-8 Reduced Motion: rules that hold: untouched ' + JSON.stringify(was) + ', On ' + JSON.stringify(on) + ', Off on a device that asks ' + JSON.stringify(off) + ', the device\'s ' + JSON.stringify(auto));

        await cat(page, 'social');
        await tog('chat.times'); await pick('chat.size', 'large');
        await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
        const chat = () => page.evaluate(() => { const b = document.querySelector('.hk-chat'); return b && { untimed: b.classList.contains('is-untimed'), big: b.classList.contains('is-big-text') }; });
        const box = await chat();
        if (box && (!box.untimed || !box.big)) fails.push('ST-8 Chat reads ' + JSON.stringify(box));
        await settled(page);
        if (!own(s, 'chatSize') || own(s, 'chatSize').v !== 'large' || !own(s, 'chatTimes') || own(s, 'chatTimes').on !== false) fails.push('ST-8 the server was given ' + JSON.stringify([own(s, 'chatSize'), own(s, 'chatTimes')]));

        /* ST-9: this device's */
        await cat(page, 'display');
        const rate = async () => { const a = await page.evaluate(() => window.__world.stats().frames); await page.waitForTimeout(2000); return (await page.evaluate(() => window.__world.stats().frames) - a) / 2; };
        const full = await rate();
        await pick('screen.fps', '30');
        const half = await rate();
        if (half > 32 || half < 5 || (full > 45 && half > full * 0.7)) fails.push('ST-9 the World draws ' + full + ' frames a second, and ' + half + ' at a limit of 30');
        await pick('screen.fps', '60');
        await tog('screen.stats');
        const shown = await wait(page, () => { const e = document.querySelector('.si-stats'); return !!e && /FPS \d+/.test(e.textContent) && /Ping/.test(e.textContent); }, null, 6000);
        await tog('screen.stats');
        await page.waitForTimeout(200);
        if (!shown || await page.$('.si-stats')) fails.push('ST-9 FPS and ping: shown ' + shown + ', still there when off ' + !!(await page.$('.si-stats')));
        if (await page.$(W + '[data-sid="screen.full"]')) {
          await tog('screen.full'); await page.waitForTimeout(500);
          const isFull = await page.evaluate(() => !!document.fullscreenElement);
          await tog('screen.full'); await page.waitForTimeout(500);
          if (!isFull || await page.evaluate(() => !!document.fullscreenElement)) fails.push('ST-9 Full Screen does not turn on and off: ' + isFull);
        } else fails.push('ST-9 no Full Screen where the browser has one');

        /* a purchase over the line asks, and one under it does not */
        const S = '[data-hs-win="shop"] ', bought = () => s.calls.filter((c) => c.body && c.body.verb === 'shop_buy').length;
        if (!(await openWin(page, 'v', 'shop')) || !(await wait(page, (q) => !!document.querySelector(q + '.sp-ware'), S, 8000))) fails.push('ST-8 the Shop did not open');
        else {
          await page.click(S + '[data-item="iron_warhammer"]'); await page.waitForTimeout(250);
          await page.click(S + '.sp-foot [data-hs-act="buy"]'); await page.waitForTimeout(300);
          const q = await page.$eval(S + '.sp-foot', (e) => e.textContent), held = bought();
          if (held || !/120,000 gp\?/.test(q)) fails.push('ST-8 a purchase of 120,000 gp sent ' + held + ' and asked ' + q);
          else {
            await page.click(S + '[data-hs-act="confirm-no"]'); await page.waitForTimeout(200);
            const no = bought();
            await page.click(S + '.sp-foot [data-hs-act="buy"]'); await page.waitForTimeout(200);
            await page.click(S + '[data-hs-act="confirm-yes"]'); await page.waitForTimeout(700);
            if (no || bought() !== 1) fails.push('ST-8 Cancel sent ' + no + ' and the yes sent ' + bought());
          }
          await page.click(S + '[data-item="copper_ring"]'); await page.waitForTimeout(300);
          const before = bought();
          await page.click(S + '.sp-foot [data-hs-act="buy"]'); await page.waitForTimeout(700);
          if (bought() !== before + 1) fails.push('ST-8 a purchase under the line did not go at once');
        }
      }
      if (errors.length) fails.push('ST-8 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-10')) for (const leave of ['granted', 'denied']) {
      /* a browser that answers `leave`, and a page the player has turned away from */
      const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], mutateEnv: null, before: async (pg) => { await iron(pg); await pg.addInitScript((said) => {
        window.__notes = []; window.__front = true;
        window.Notification = function (title, o) { window.__notes.push(o.body); this.close = () => {}; };
        window.Notification.permission = 'default';
        window.Notification.requestPermission = () => { window.Notification.permission = said; return Promise.resolve(said); };
        document.hasFocus = () => window.__front;
      }, leave); } });
      if (!up || !(await openSettings(page))) { fails.push('ST-10 Settings did not open'); await ctx.close(); continue; }
      await cat(page, 'alerts');
      await page.click(W + '[data-sid="alert.desk"]');
      await page.waitForTimeout(400);
      const stands = await page.$eval(W + '[data-sid="alert.desk"]', (e) => e.getAttribute('aria-checked')), said = await page.$eval(W + '[data-desk]', (e) => e.textContent);
      if (stands !== String(leave === 'granted') || !!said !== (leave === 'denied')) fails.push('ST-10 a browser that says ' + leave + ' leaves the switch ' + stands + ', saying "' + said + '"');
      if (leave === 'granted') {
        await page.waitForTimeout(1500);
        await page.evaluate(() => { window.__front = false; });
        s.env.hunt.ended = true; s.env.hunt.session = Object.assign({}, s.env.hunt.session, { end_reason: 'left' });
        const { pushEnvelope } = await import('./_alpha-windows.mjs');
        await pushEnvelope(page, s);
        const told = await wait(page, () => window.__notes.length > 0, null, 12000);
        await page.waitForTimeout(6000);
        const notes = await page.evaluate(() => window.__notes);
        if (!told || notes.length !== 1 || !/hunt ended/.test(notes[0])) fails.push('ST-10 a hunt that ended in the background is told as ' + JSON.stringify(notes));
        s.env.party_notices = [{ id: '22222222-0000-4000-8000-000000000001', kind: 'ground_warn', who: 'Bramwell', hunt: 'mosslight_glade', risk: 'bold' }];
        await pushEnvelope(page, s);
        const warned = await wait(page, () => window.__notes.length > 1, null, 12000), last = (await page.evaluate(() => window.__notes)).slice(1);
        if (!warned || last.length !== 1 || !/^Bramwell picked Mosslight Glade, past Depth 25/.test(last[0])) fails.push('ST-10 a leader\'s pick on Bold is told in the background as ' + JSON.stringify(last));
      }
      if (errors.length) fails.push('ST-10 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-11')) {
      const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: town });
      if (!up || !(await openSettings(page))) fails.push('ST-11 Settings did not open');
      else {
        await cat(page, 'controls');
        const bind = async (id, k) => { await page.click(W + '[data-key-of="' + id + '"]'); await page.waitForTimeout(100); await page.keyboard.press(k); await page.waitForTimeout(200); };
        const note = () => page.$eval(W + '.si-note', (e) => e.textContent), at = (id) => page.$eval(W + '[data-key-of="' + id + '"]', (e) => e.textContent), isOpen = (id) => page.evaluate((q) => !!document.querySelector('.hs-win[data-hs-win="' + q + '"]'), id);
        const dock = () => page.$eval('[data-hs-open="inventory"]', (e) => e.getAttribute('data-key') + e.closest('[data-key]:not(button)').getAttribute('data-key'));
        await bind('inventory', 'k');
        if (await at('inventory') !== 'K' || await at('configure-action') !== 'B' || !/now K\..*now B\./.test(await note())) fails.push('ST-11 Inventory on K reads ' + await note());
        if (await isOpen('configure-action')) fails.push('ST-11 the key pressed for Inventory opened the window it was on');
        for (const k of ['f', 'w', 'Enter', 'Backspace', '3', 'Tab']) { await bind('inventory', k); if (await at('inventory') !== 'K' || !/cannot be used/.test(await note())) fails.push('ST-11 ' + k + ' reads ' + await note()); }
        await page.click(W + '[data-key-of="inventory"]'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
        if (await at('inventory') !== 'K' || !(await isOpen('settings'))) fails.push('ST-11 Esc did not just cancel');
        await bind('shop:services', ';');
        if (await dock() !== 'KK') fails.push('ST-11 the dock names Inventory ' + await dock());
        await settled(page);
        if (!own(s, 'keys') || own(s, 'keys').v.split(' ').sort().join() !== 'configure-action=b,inventory=k,shop:services=;') fails.push('ST-11 the server was given ' + JSON.stringify(own(s, 'keys')));
        /* the keys themselves, in a page that was reloaded */
        await page.reload();
        await wait(page, () => { const e = document.querySelector('[data-hs-open="inventory"]'); return !!e && e.getAttribute('data-key') === 'K'; }, null, 30000);
        await page.keyboard.press('b'); await page.waitForTimeout(400);
        const old = await isOpen('inventory');
        const byKey = await openWin(page, 'k', 'inventory');
        const chip = byKey && await page.$eval('.hs-win[data-hs-win="inventory"]', (e) => e.querySelector('.hs-key').textContent + '|' + e.querySelector('.hs-win-help').textContent);
        if (old || !byKey || !/^K\|.*Shortcut: K/.test(chip)) fails.push('ST-11 after a reload B opens Inventory ' + old + ', K ' + byKey + ', and its band reads ' + chip);
        if (!(await openWin(page, ';', 'shop'))) fails.push('ST-11 ; does not open the Shop on Services');
        /* Restore Defaults, and Undo */
        if (!(await openSettings(page))) fails.push('ST-11 Settings did not open again');
        else {
          await cat(page, 'controls');
          const press = async (a) => { await page.click(W + '[data-hs-act="' + a + '"]'); await page.waitForTimeout(200); };
          await press('restore'); await press('restore-yes');
          const back = await at('inventory') + await dock();
          await press('undo');
          if (back !== 'BBB' || await at('inventory') !== 'K') fails.push('ST-11 restored to ' + back + ', undone to ' + await at('inventory'));
        }
      }
      if (errors.length) fails.push('ST-11 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-12')) {
      const { ctx, page, errors, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: town });
      if (!up || !(await openSettings(page))) fails.push('ST-12 Settings did not open');
      else {
        await cat(page, 'account');
        const calls = () => page.evaluate(() => (window.__authCalls || []).filter((c) => c.email || c.password || c.out)), press = async (sel) => { await page.click(W + sel); await page.waitForTimeout(250); };
        const said = () => page.$$eval(W + '[data-said]', (es) => es.map((e) => e.textContent).join('')), type = (o) => Promise.all([]).then(async () => { for (const [k, v] of Object.entries(o)) await page.fill(W + '[name="acc-' + k + '"]', v); await press('[data-hs-act="acc-change"]'); });
        const row = await page.$eval(W + '[data-form="mail"]', (e) => e.closest('.si-row').textContent);
        if (!/q••••@/.test(row) || /qa@/.test(row)) fails.push('ST-12 the email reads ' + row);
        await press('[data-form="pass"]');
        await type({ password: 'wrong-password', new: 'a-new-password-1', again: 'a-new-password-1' });
        const wrong = [await said(), (await calls()).length];
        if (!(await page.$(W + '[name="acc-new"]'))) { fails.push('ST-12 a wrong password changed it: ' + JSON.stringify(wrong)); await ctx.close(); return; }
        await type({ password: 'right', new: 'a-new-password-1', again: 'another' });
        const apart = [await said(), (await calls()).length];
        await type({ again: 'a-new-password-1' });
        if (wrong[1] || apart[1] || !/^Wrong password. Nothing was changed.$/.test(wrong[0]) || !/match/.test(apart[0]) || JSON.stringify(await calls()) !== '[{"password":"a-new-password-1"},{"out":"others"}]' || !/Password changed/.test(await said())) fails.push('ST-12 a new password: ' + JSON.stringify([wrong, apart, await calls(), await said()]));
        await press('[data-form="mail"]');
        await page.evaluate(() => { window.__authCalls = []; window.__authSays = { status: 422, code: 'email_exists', message: 'taken' }; });
        await type({ new: 'new@example.test', password: 'right' });
        const taken = await said();
        await page.evaluate(() => { window.__authCalls = []; window.__authSays = null; });
        await type({ new: 'new@example.test' });
        if (/already|exist/i.test(taken) || !taken || JSON.stringify(await calls()) !== '[{"email":"new@example.test"}]' || !/Confirmation sent/.test(await said())) fails.push('ST-12 a new email: ' + JSON.stringify([taken, await calls(), await said()]));
        await page.evaluate(() => { window.__authCalls = []; });
        await press('[data-hs-act="acc-others"]');
        if (JSON.stringify(await calls()) !== '[{"out":"others"}]' || !/^Other devices signed out/.test(await said()) || !(await page.$(W + '.si'))) fails.push('ST-12 Sign Out Others: ' + JSON.stringify([await calls(), await said()]));
      }
      if (errors.length) fails.push('ST-12 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-13')) {
      const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: (e) => { town(e); delete e.presence; } });
      if (!up || !(await openSettings(page))) fails.push('ST-13 Settings did not open');
      else {
        const { pushEnvelope } = await import('./_alpha-windows.mjs');
        const THREE = ['social.online', 'social.whispers', 'social.invites'];
        const look = () => page.evaluate(([w, ids]) => ids.map((id) => { const e = document.querySelector(w + '[data-sid="' + id + '"]'); return !e ? 'none' : (e.matches('select') ? e.value : e.getAttribute('aria-checked')) + (e.disabled ? ' off' : ''); }).join(), [W, THREE]);
        const said = () => page.$eval(W + '[data-said="privacy"]', (e) => e.textContent), want = async (what, is, words) => { const r = [await look(), await said()]; if ((is && r[0] !== is) || !words.test(r[1])) fails.push('ST-13 ' + what + ': ' + JSON.stringify(r)); };
        await cat(page, 'social');
        const dark = await look();
        if (!/^\w+ off,none,none$/.test(dark) || await said() !== 'Connecting…') fails.push('ST-13 before the server has spoken: ' + JSON.stringify([dark, await said()]));
        s.env.presence = { quiet: false, whispers: 'everyone', invites: 'everyone' };
        await pushEnvelope(page, s);
        await cat(page, 'display'); await cat(page, 'social');
        await want('as the server says', 'true,everyone,everyone', /^$/);
        /* the server's own rule: what it keeps, it sends back; `no` refuses */
        let no = false, held;
        const keeps = (put) => (b) => { if (no) return { ok: false, error: 'rate_limited' }; put(b, s.env.presence); return { ok: true, quiet: s.env.presence.quiet, envelope: s.next() }; };
        const asks = { hr_presence_quiet_set: keeps((b, p) => { p.quiet = b.p_quiet; }), hr_contact_set: keeps((b, p) => { if (b.p_whispers) p.whispers = b.p_whispers; if (b.p_invites) p.invites = b.p_invites; }) };
        s.answer = Object.assign({}, s.answer, asks);
        let go; held = new Promise((ok) => { go = ok; });
        await page.route('**/rpc/hr_presence_quiet_set', async (r) => { await held; await r.fallback(); });
        await page.click(W + '[data-sid="social.online"]'); await page.waitForTimeout(200);
        await want('while the ask is out', 'true off,everyone off,everyone off', /^$/);
        go(); await page.waitForTimeout(400);
        await want('Show Online Status turned off', 'false,everyone,everyone', /^$/);
        await page.selectOption(W + '[data-sid="social.whispers"]', 'friends'); await page.waitForTimeout(400);
        await page.selectOption(W + '[data-sid="social.invites"]', 'nobody'); await page.waitForTimeout(400);
        await want('the two lists picked', 'false,friends,nobody', /^$/);
        no = true;
        await page.selectOption(W + '[data-sid="social.whispers"]', 'everyone'); await page.waitForTimeout(400);
        await want('a refusal', 'false,friends,nobody', /\S/);
        no = false;
        const FR = '[data-hs-win="friends"] .so-check[data-hs-act="fr-quiet"]';
        if (!(await openWin(page, 'n', 'friends')) || !(await wait(page, (q) => !!document.querySelector(q), FR))) fails.push('ST-13 Friends did not open');
        else {
          const box = () => page.$eval(FR, (e) => e.textContent + ' ' + e.getAttribute('aria-checked')), was = await box();
          await page.click(FR); await page.waitForTimeout(400);
          if (was !== 'Show Online Status false' || await box() !== 'Show Online Status true' || s.env.presence.quiet !== false) fails.push('ST-13 Friends reads ' + was + ', then ' + await box());
          if (await openSettings(page)) { await cat(page, 'social'); await want('after a press in Friends', 'true,friends,nobody', /^$/); }
        }
      }
      if (errors.length) fails.push('ST-13 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-15')) {
      const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: (e) => { town(e); e.presence = { quiet: false, whispers: 'everyone', invites: 'everyone' }; } });
      if (!up || !(await openSettings(page))) fails.push('ST-15 Settings did not open');
      else {
        const { pushEnvelope } = await import('./_alpha-windows.mjs');
        const look = () => page.evaluate((w) => { const q = (x) => document.querySelector(w + x), b = q('[data-hs-act="discord"]'), sw = q('[data-sid="social.discord"]'), c = q('.si-code'); return [sw ? sw.getAttribute('aria-checked') : 'none', b ? b.textContent.trim() : 'none', c ? c.textContent : ''].join('|') + ' ' + ((q('[data-said="discord"]') || {}).textContent || ''); }, W);
        const want = async (what, is) => { const r = await look(); if (!(is instanceof RegExp ? is.test(r) : r.trim() === is)) fails.push('ST-15 ' + what + ': ' + JSON.stringify(r)); };
        await cat(page, 'social');
        await want('a server that does not know Discord', 'none|none|');
        Object.assign(s.env.presence, { discord: true, discord_linked: false });
        await pushEnvelope(page, s); await page.waitForTimeout(300);
        await want('as the server says', 'true|Get Linking Code|');
        let no = false;
        const answers = (put) => (b) => (no ? { ok: false, error: 'rate_limited' } : Object.assign({ ok: true }, put(b)));
        s.answer = Object.assign({}, s.answer, { hr_discord_show_set: answers((b) => { s.env.presence.discord = b.p_on; return { envelope: s.next() }; }), hr_discord_code_new: answers(() => ({ code: 'ABCD2345' })),
          hr_discord_unlink: answers(() => { s.env.presence.discord_linked = false; return { envelope: s.next() }; }) });
        const press = async (q) => { await page.click(W + q); await page.waitForTimeout(400); };
        await press('[data-sid="social.discord"]'); await want('turned off', 'false|Get Linking Code|');
        no = true; await press('[data-hs-act="discord"]'); await want('a refusal', /^false\|Get Linking Code\| \S/);
        no = false; await press('[data-hs-act="discord"]'); await want('a code asked for', 'false|Get Linking Code|ABCD2345');
        await shot(page, 'settings-discord');
        await cat(page, 'display'); await cat(page, 'social'); await want('the page left and opened again', 'false|Get Linking Code|');
        await press('[data-hs-act="discord"]');
        s.env.presence.discord_linked = true; await pushEnvelope(page, s); await page.waitForTimeout(300);
        await want('linked in Discord', 'false|Unlink|');
        await press('[data-hs-act="discord"]'); await want('unlinked', 'false|Get Linking Code|');
      }
      if (errors.length) fails.push('ST-15 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-16')) {
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 844, height: 390 }, mutateEnv: (e) => { town(e); e.presence = { quiet: false }; } });
      if (!up || !(await openWin(page, 'Escape', 'settings'))) fails.push('ST-16 the classic Settings did not open on a phone');
      else {
        const { pushEnvelope } = await import('./_alpha-windows.mjs');
        const seen = () => page.evaluate((w) => { const q = (x) => { const e = document.querySelector(w + x); return e && e.offsetParent ? e : null; }, sw = q('[data-sid="social.discord"]'), b = q('[data-hs-act="discord"]'), c = q('[data-code]'); return [sw ? String(sw.checked) : 'none', b ? b.textContent.trim() : 'none', c ? c.textContent : ''].join('|') + ' ' + ((q('[data-said="discord"]') || {}).textContent || ''); }, W);
        const want = async (what, is) => { const r = await seen(); if (!(is instanceof RegExp ? is.test(r) : r.trim() === is)) fails.push('ST-16 ' + what + ': ' + JSON.stringify(r)); };
        const press = async (q) => { await page.click(W + q); await page.waitForTimeout(400); };
        await press('.st-tab[data-cat="chat_social"]'); await want('a server that does not know Discord', 'none|none|');
        Object.assign(s.env.presence, { discord: true, discord_linked: false });
        await pushEnvelope(page, s); await page.waitForTimeout(300); await want('as the server says', 'true|Get Linking Code|');
        let no = true;
        const answers = (put) => (b) => (no ? { ok: false, error: 'rate_limited' } : Object.assign({ ok: true }, put(b)));
        s.answer = Object.assign({}, s.answer, { hr_discord_show_set: answers((b) => { s.env.presence.discord = b.p_on; return { envelope: s.next() }; }), hr_discord_code_new: answers(() => ({ code: 'ABCD2345' })),
          hr_discord_unlink: answers(() => { s.env.presence.discord_linked = false; return { envelope: s.next() }; }) });
        await press('[data-sid="social.discord"]'); await want('a refusal keeps the server\'s word', /^true\|Get Linking Code\| \S/);
        no = false; await press('[data-sid="social.discord"]'); await want('turned off', 'false|Get Linking Code|');
        await press('[data-hs-act="discord"]'); await want('a code asked for', 'false|Get Linking Code|ABCD2345');
        await page.locator(W + '[data-code]').scrollIntoViewIfNeeded();
        await shot(page, 'settings-discord-phone');
        const small = await page.evaluate((w) => ['[data-sid="social.discord"]', '[data-hs-act="discord"]'].map((x) => document.querySelector(w + x).closest('.st-line').getBoundingClientRect().height).some((h) => h < 44), W);
        if (small) fails.push('ST-16 a Discord row is under a thumb\'s height');
        s.env.presence.discord_linked = true; await pushEnvelope(page, s); await page.waitForTimeout(300); await want('linked in Discord', 'false|Unlink|');
        await press('[data-hs-act="discord"]'); await want('unlinked', 'false|Get Linking Code|');
      }
      if (errors.length) fails.push('ST-16 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-14')) {
      let said = 'iron';
      const { ctx, page, errors, up } = await open({ viewport: SIZES[0], mutateEnv: town, before: async (pg) => {
        await pg.route('**/status.json*', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(said ? { ui: said } : {}) }));
        await pg.addInitScript(() => { const now = Date.now; window.__later = 0; Date.now = () => now() + window.__later; });
      } });
      const skin = () => root(page, 'data-ui'), PICK = W + '[data-sid="ui.style"]';
      const drawn = (v) => wait(page, (x) => (document.documentElement.getAttribute('data-ui') || '') === x && !!document.querySelector('main.game canvas'), v, 20000);
      if (!up || await skin() !== 'iron') fails.push('ST-14 turned on for everyone, a first visit draws ' + JSON.stringify(await skin()));
      else {
        if (!(await openSettings(page))) fails.push('ST-14 Settings did not open');
        else { await cat(page, 'display'); if (await page.$(PICK)) fails.push('ST-14 a computer is offered the old interface'); await shot(page, 'settings-style'); }
        await page.evaluate(() => { localStorage.setItem('hr-ui-skin', 'off'); }); await page.reload();
        if (!(await drawn('iron'))) fails.push('ST-14 a computer that went back to the old interface stays on it: ' + JSON.stringify(await skin()));
        said = 'off';
        await page.evaluate(() => { window.__later = 40000; window.dispatchEvent(new Event('focus')); });
        if (!(await drawn(''))) fails.push('ST-14 turned off for everyone, an open page still draws the new interface');
        else if (await openWin(page, 'Escape', 'settings') && await page.$(PICK + ':visible')) fails.push('ST-14 turned off for everyone, Settings still offers it');
      }
      if (errors.length) fails.push('ST-14 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    /* a tablet draws the new one, its player may go back to Classic, and may return */
    if (runs('ST-14')) {
      const { ctx, page, errors, up } = await open({ viewport: { width: 1180, height: 820 }, touch: true, mutateEnv: town, before: async (pg) => { await FRESH(pg); await pg.route('**/status.json*', (r) => r.fulfill({ contentType: 'application/json', body: '{"ui":"iron"}' })); } });
      const PICK = W + '[data-sid="ui.style"]';
      const drawn = (v) => wait(page, (x) => (document.documentElement.getAttribute('data-ui') || '') === x && !!document.querySelector('main.game canvas'), v, 20000);
      if (!up || !(await drawn('iron'))) fails.push('ST-14 a tablet that never picked does not draw the new interface');
      else {
        if (await openSettings(page)) { await cat(page, 'display'); await shot(page, 'settings-style-tablet'); if (await page.$(PICK)) await page.selectOption(PICK, 'off'); }
        if (!(await drawn(''))) fails.push('ST-14 a tablet\'s Settings has no way back to the Classic interface');
        else if (!(await openWin(page, 'Escape', 'settings')) || !(await page.$(PICK + ':visible'))) fails.push('ST-14 the Classic interface has no way to the new one');
        else { await page.selectOption(PICK, 'iron'); if (!(await drawn('iron'))) fails.push('ST-14 New did not bring a tablet back to the new interface'); }
      }
      if (errors.length) fails.push('ST-14 console errors on a tablet: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('ST-17')) for (const lang of ['en', 'pt-BR', 'pl-PL']) {
      const { ctx, page, up } = await open({ viewport: SIZES[0], shippedFonts: true, mutateEnv: town, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => { if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang); } });
      if (!up || !(await openSettings(page))) fails.push('ST-17 Settings did not open in ' + lang);
      else for (const large of [false, true]) {
        await cat(page, 'access');
        await page.$eval(W + '[data-sid="text.size"]', (e, v) => { e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }, large ? 'large' : 'normal');
        const r = await page.evaluate(async (q) => {
          const over = new Set(), words = new Set(), box = document.querySelector(q + '.si-preview'), view = box.getBoundingClientRect(); let side = {};
          for (const end = performance.now() + 5600; performance.now() < end;) {
            await new Promise((k) => requestAnimationFrame(k));
            const all = [...box.querySelectorAll('div > span')].map((e) => [e.textContent, e.getBoundingClientRect()]);
            for (const [i, [a, p]] of all.entries()) { words.add(a); const room = Math.round(Math.min(p.left - view.left, view.right - p.right)); if (!(side.px <= room)) side = { px: room, a }; if (p.top < view.top - 3 || p.bottom > view.bottom) over.add(a + ' out of the picture'); for (const [b, o] of all.slice(i + 1)) if (Math.min(p.right, o.right) - Math.max(p.left, o.left) >= 3 && Math.min(p.bottom, o.bottom) - Math.max(p.top, o.top) >= p.height / 2) over.add(a + ' over ' + b); }
          }
          return { over: [...over], side, words: words.size, large: box.classList.contains('is-large') };
        }, W);
        if (r.words < 10 || r.large !== large) fails.push('ST-17 CONTROL ' + lang + ': ' + JSON.stringify(r));
        if (process.argv.includes('--say')) console.log('ST-17', lang, large, JSON.stringify(r.side));
        /* one machine's letters are wider than another's: 6 px of room, never a line that just fits */
        if (r.side.px < 6) fails.push('ST-17 ' + lang + (large ? ' large' : '') + ': ' + r.side.a + ' stands ' + r.side.px + ' px from the picture\'s edge, want 6');
        if (r.over.length) fails.push('ST-17 ' + lang + (large ? ' large' : '') + ': ' + r.over.join(', '));
      }
      await ctx.close();
    }

    if (runs('ST-7')) {
      const { ctx, page, up } = await open({ tablet: true, viewport: SIZES[0], mutateEnv: town });
      if (!up || !(await openWin(page, 'Escape', 'settings'))) fails.push('ST-7 CONTROL: the live Settings did not open');
      const r = await page.evaluate((w) => ({ si: document.querySelectorAll('.si').length, live: document.querySelectorAll(w + '[role="switch"], ' + w + 'input, ' + w + 'select').length, asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-settings|settings-iron/.test(u)) }), W);
      if (r.si || !r.live || r.asked.length) fails.push('ST-7 with the switch off the window is not the live one: ' + JSON.stringify(r));
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['ST-17 one hero\'s old list still hides an alert', 'src/shell/alert-prefs.js', 'uiIron(globalThis.document) ? null : ', ''],
  ['ST-17 an untouched page says so', 'src/shell/windows/settings-iron/restore.js', "esc(t('setwin.changed', { n })) + '</span>' : '')", "esc(t('setwin.changed', { n })) + '</span>' : '<span>0</span>')"],
  ['ST-16 the classic window has no Discord switch', 'src/shell/windows/settings.js', 'if (actDiscord(ctx, keptOf(root), r, el.checked, () => renderSettings.patch(body, ctx))) return renderSettings.patch(body, ctx);', ''],
  ['ST-16 the classic window keeps the code once linked', 'src/shell/windows/settings-discord.js', 'code = !linked(ctx) && v.code', 'code = v.code'],
  ['ST-15 the code stays once the account is linked', 'src/shell/windows/settings-iron/discord.js', 'v.code && !linked(ctx)', 'v.code'],
  ['ST-15 a server that has no Discord yet shows the section', 'src/shell/windows/settings-iron.js', "p.sections.filter((s) => (s.part === 'discord' ? s.rows.every((id) => visible(ctx, ROWS[id])) : s.part || s.rows.some((id) => visible(ctx, ROWS[id]))))", 'p.sections'],
  ['ST-2 Viewed Hero Only shows everyone', 'src/hunt-view/scene-read.js', "textFrom !== 'me' ||", "textFrom !== 'nobody' ||"],
  ['ST-3 the foot is under the page', 'src/styles/iron-settings.css', 'height: 640px;', 'height: 1640px; flex-shrink: 0 !important;'],
  ['ST-4 a preset leaves whose text as it was', 'src/shell/windows/settings-iron/combat.js', "ctx.character.setResidue('textFrom', p.from);", ''],
  ['ST-5 Restore Defaults never asks', 'src/shell/windows/settings-iron/restore.js', "if (action === 'restore') { v.ask = true; return true; }", "if (action === 'restore') action = 'restore-yes';"],
  ['ST-6 the danger mark color is written nowhere', 'src/shell/play-prefs.js', "['data-marks', MARK_COLOR]", "['data-marks-off', MARK_COLOR]"],
  ['ST-8 Reduced Motion leaves the stylesheets alone', 'src/render/motion.js', '  answerAll(doc);\n', ''],
  ['ST-8 a big purchase goes at once', 'src/shell/spend-ask.js', 'return total >= GOLD', 'return total < 0 && total >= GOLD'],
  ['ST-9 the frame rate limit is not kept', 'src/world/world-boot.js', 'if (last && t - last < frameGap(', 'if (last && t - last < 0 * frameGap('],
  ['ST-10 a leader\'s pick is read in the background and not told', 'src/shell/desk-news.js', "if (w.text && !read.has(w.id))", 'if (false)'],
  ['ST-10 nothing is told in the background', 'src/shell/desk-news.js', 'const note = new win.Notification(', 'const note = {}; if (0) new win.Notification('],
  ['ST-11 the page never hears the new keys', 'src/shell/play-prefs.js', "setKeyWord(keys ? keys.v : '')", "setKeyWord('')"],
  ['ST-12 the password is never asked for', 'src/session/account-login.js', 'return r.ok ? null', 'return r ? null'],
  ['ST-13 the three stand ready before the server has spoken', 'src/shell/windows/settings-iron/privacy.js', "v.busy === 'privacy' || waits", "v.busy === 'privacy'"],
  ['ST-13 a refusal is not told', 'src/shell/windows/settings-iron/privacy.js', "a.ok ? '' : refusalWords(a.error, a.verb)", "''"],
  ['ST-14 a first visit is drawn before the team is heard', 'src/app/site-notice.js', 'if (!waitsForTeam(win)) { start(site); return; }', 'start(site); if (win) return;'],
  ['ST-14 the page in play never hears the team', 'src/app/site-notice.js', '{ heard: (text) => { heard = true; heardTeam(win, uiOf(text)); } }', '{ heard: (text) => { heard = true; if (!win.document.querySelector("main.game")) heardTeam(win, uiOf(text)); } }'],
  ['ST-14 a computer that went back to the old interface stays on it', 'src/render/ui-skin.js', "return pick === 'off' && asks(win, COMPUTER_QUERY) ? '' : pick;", 'return pick;'],
  ['ST-14 a computer is offered the old interface', 'src/render/ui-style.js', '!asks(win, COMPUTER_QUERY) && ', ''],
  ['ST-14 a pick is read and never kept', 'src/shell/settings-shown.js', "? setStyle(ctx.doc.defaultView, value)", '? true'],
  ['ST-17 every word of the sample fight starts at one height', 'src/shell/windows/settings-iron/preview.js', 'foot - tall) - up + low;', 'foot - tall) - up;'],
  ['ST-17 the words are drawn under the picture', 'src/styles/iron-settings.css', '.si-preview > div { position: absolute; inset: 0; }', '.si-preview > div { }'],
  ['ST-7 the new Settings is drawn for everyone', 'src/shell/windows/settings.js', 'if (ctx && uiIron(ctx.doc)) return', 'if (ctx) return'],
];

async function main() {
  const g = { guard: 'tests/settings-iron.mjs', green: 'every live setting has a home; presets, restore, undo and search do what they say; each pick reaches the game; the presses stand in view at both sizes; the switch off is the live window',
    pure, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
