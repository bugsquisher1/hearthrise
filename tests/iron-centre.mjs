#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-centre.mjs — WHERE A WINDOW OPENS AND HOW FAR IT CAN BE DRAGGED (?ui=iron; the owner's play notes of 2026-12-22: "hunts screen
// doesn't start in the center of the screen which is odd, i moved it and it got stuck under the top banner").
//
//   node tests/iron-centre.mjs                 every rule: the pure placement, then the real page at 1911x936 and 1366x768
//   node tests/iron-centre.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                            each window at each size
//
//   IC-0  (pure) one docked window stands in the middle, a pair about the middle, the Inventory and what stands beside it at the dock; one sliding
//         out stays where it stood; with the switch off nothing moves; how far down follows the room and never moves a pressed window down
//   IC-1  every window opens centred, inside the World, with nothing of the action bar or the dock lying over it or showing round its foot
//   IC-2  dragged past the top bar, off either side or below the screen, a window's title plate stays on screen and takes the next press
//   IC-4  a drag by the title never grows a window, and none lies under the menu (town review 2026-12-23: Character 524 to 720 px)
//   IC-3  a press inside a window (a tab) never moves it
//   IC-8  (pure) a window the player placed is stepped aside for (town review 2026-12-23 T31: Storage opened over the Inventory dragged left), on the side
//         with the room, and nothing moves while either is dragged; Chat, small and see-through, moves nothing. One left in the middle with room on neither
//         side steps aside itself while both are open (T85: Storage hid the Inventory's last column and its X)
//   IC-9  a board dragged keeps its whole height over the bar and the dock, both waiting under it, and opens again as tall (T32)
//   IC-5  (pure) the Hunt Report takes its turn with the docked windows (review 2026-12-23 H40): the Inventory opened from it stands alone and closing it
//         brings the report back; both stay on a screen with room for both; a popup opened from the report stands over it, rises and closes with it
//   IC-6  in a hunt at 1366 x 768 (H22) Hunts is at least 540 px tall and the Inventory shows its six rows, both clear of the hunt's bar and Leave Hunt; the
//         ground's name comes back as the window closes; a drag to the side leaves the bar where it is; no part of the bar lies under Tasks, Heroes and
//         the gold (at 1366 half of Leave Hunt did), and where the party's cards leave no room to slide it keeps its own row
//   IC-10 in a hunt a popup (the Hunt Report, Configure Action, Settings) stands in the middle between the hunt's bar and the action bar, its X free
//         (H58, H63, H66); under the report the action bar and the dock stay on screen, the dock dimmed (H17); no strip of the World shows in its foot (H10);
//         the report dragged into the corner has no press under the dock (H86), and dragged over the hunt's bar it leaves the bar and Leave Hunt on screen
//   IC-11 the connection's line stands under the hunt's bar and the creature's or the boss's frame, never on Report and Leave Hunt (connection sweep 2026-12-23)
//   IC-12 in a hunt a window dragged to the top stands under Tasks, Heroes and the gold where it crosses them, which are drawn over it: its X is free (H155)
//   IC-13 at 1440 x 900 beside the Hunt Analyzer the hunting ground's name stands clear of Tasks, Heroes and the gold (playtest 2026-12-24)
//   IC-14 a popup longer than its room stands still while the widgets round it change size, at every length (owner 2026-12-24: Welcome Back "bounces up and
//         down like crazy" on the way back into the browser): its box is read on every drawn frame
//   IC-15 no half of a creature's frame stands out over a popup lying on it, and it is back once the popup closes (same report)
//   IC-16 a wheel turns the list of a popup held above the action bar while the widgets round it change size: no pass lifts its height, which stops a scroll
//         (a player's report 2026-12-25, Configure Action: "i cant scroll down because the window keep blinking"); once the wheel rests it is fitted again
//   IC-7  the Inventory let go low on the right stays there against the edge (H52); let go near the dock's top, or above it, it docks
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-74 | The new interface opens windows centred - each window at two screen sizes, and dragged past every edge
// ci-run: node tests/iron-centre.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-centre.mjs --mutate
// mutant-anchors: src/shell/iron-place.js src/shell/iron-sizes.js src/shell/window-manager.js src/shell/window-fit.js src/shell/shell.js src/styles/iron-hud.css src/styles/report.css src/styles/iron.css
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openWin, pageRun, plain, mutate, tickerMutant } from './_alpha-windows.mjs';
import { centreDocked } from '../src/shell/iron-sizes.js';
import { dropTo, floatCap, liftOf } from '../src/shell/window-fit.js';
import { createWindowManager } from '../src/shell/window-manager.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { offDock } from '../src/shell/iron-place.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const VIEWS = [{ width: 1911, height: 936 }, { width: 1366, height: 768 }];   // the owner's screen, and the smallest drawn for
/* key, window: a board, the approved sheets, and small lists */
const WINDOWS = [['h', 'hunts'], ['g', 'skills-trade'], ['m', 'market'], ['c', 'character'], ['v', 'shop'], ['x', 'havora'], ['/', 'wiki'], ['o', 'characters'], ['n', 'friends'], ['z', 'honor']];
/* the one docked window that needs more than the room over the bar and never rises over it: dragged, it could grow (IC-4). It opens beside the Inventory, so IC-1 does not hold it */
const HELD = ['t', 'storage'];
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const town = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const near = (a, b) => Math.abs(a - b) <= 1;

/* IC-8, over the src at `base` */
async function asideRules(base = ROOT) {
  const { centreDocked: place } = await import(pathToFileURL(join(base, 'src/shell/iron-sizes.js')).href), bad = [];
  /* [Storage docked 696 wide, the bag placed at x]: right of a bag at the left edge, left of one at the right, as far as it goes over one in the middle */
  const beside = (x, was = new Map(), id = 'bag') => { const l = place([{ id: 'box', docked: true, right: 12, width: 696 }, { id, docked: false, x, y: 0, width: 472 }], 1348, (q) => q === 'bag', was, (q) => q !== 'chat'); return 1348 - l[0].right - 696; };
  const got = [beside(0), beside(864), beside(300), beside(0, new Map(), 'chat')];
  if (got.join() !== '480,160,640,326') bad.push('IC-8 Storage opens beside a placed window at ' + got.join());
  const held = new Map(), start = beside(0, held);
  if (beside(400, held) !== start) bad.push('IC-8 Storage moves while the Inventory is dragged');
  /* ...and one in the middle, with room on neither side, steps aside while both are open, is dragged from there, and is back in its place after */
  const pair = (x, was, open = true, width = 472) => { const l = place([...(open ? [{ id: 'box', docked: true, right: 12, width: 696 }] : []), { id: 'bag', docked: false, x, y: 0, width }], 1348, (q) => q === 'bag', was), bag = l[l.length - 1]; return open ? bag.x + ' ' + (1348 - l[0].right - 696) : String(bag.x); };
  const mid = new Map(), steps = [pair(245, mid), pair(245, mid), pair(90, mid), pair(245, mid, false), pair(245, new Map(), true, 660)];
  if (steps.join() !== '160 640,160 640,90 640,245,245 640') bad.push('IC-8 the Inventory left in the middle stands, beside Storage, at ' + steps.join());
  return bad;
}

/* IC-0, the corner over the dock, over the src at `base` (a mutant's own copy) */
async function cornerRules(base = ROOT) {
  const bad = [], { besideDock } = await import(pathToFileURL(join(base, 'src/shell/window-fit.js')).href);
  /* the 50-party audit's 93: at 1280 x 593 the Character window's corner lay over the dock, so it ended above it, 338 px tall over 180 empty ones */
  const dock = [{ left: 1087, top: 456, width: 190, height: 137 }], off = (left, width, top = 75) => besideDock({ left, top, width, height: 338 }, dock, 8);
  const steps = [off(173, 934), off(173, 900), off(300, 934), off(10, 1097), off(173, 934, 20)];
  if (steps.join() !== '28,0,0,0,0') bad.push('IC-0 a window whose corner meets the dock steps left by ' + steps + ' (want 28 for a corner; 0 when it is clear, far under it, has no room, or the screen is tall)');
  /* a board taller than what the dock leaves steps off its corner on a taller screen too (1280 x 720: Tamsin's board showed one row of tasks); one that fits stays in the middle */
  const board = [500, 380].map((need) => besideDock({ left: 170, top: 66, width: 940, height: 390 }, [{ left: 1088, top: 545, width: 175, height: 150 }], 8, need));
  if (board.join() !== '30,0') bad.push('IC-0 a board that needs more than the dock leaves steps left by ' + board + ' (want 30, and 0 for one that fits)');
  return bad;
}

/* IC-5, over the src at `base` (a mutant's own copy) */
async function turnRules(base = ROOT) {
  const load = (f) => import(pathToFileURL(join(base, f)).href), { createWindowManager: create } = await load('src/shell/window-manager.js'), { SHELL_WINDOWS: windows } = await load('src/data/shell-windows.js');
  const bad = [], make = (width) => create({ windows, isPhone: () => false, world: () => ({ width, height: 700 }), reducedMotion: () => true, schedule: () => {}, iron: () => true, stack: () => false });
  const ids = (wm) => wm.openIds().join(), say = (what, wm) => bad.push('IC-5 ' + what + ': ' + ids(wm));
  let wm = make(1348);
  wm.open('hunt-summary'); wm.from('hunt-summary', () => wm.open('inventory'));
  if (ids(wm) !== 'inventory' || wm.backTo('inventory') !== 'hunt-summary' || !wm.comesBack('hunt-summary')) say('the Inventory opened from the Hunt Report does not stand alone, with the way back', wm);
  wm.dismiss('inventory');
  if (ids(wm) !== 'hunt-summary' || wm.comesBack('hunt-summary')) say('the Inventory closed does not bring the Hunt Report back', wm);
  wm.open('inventory'); wm.open('hunt-summary');
  if (ids(wm) !== 'hunt-summary') say('the Hunt Report opens over the Inventory', wm);
  wm = make(2542); wm.open('hunt-summary'); wm.open('inventory');
  if (ids(wm) !== 'hunt-summary,inventory') say('a screen with room for both closes one', wm);
  const at = wm.layout(), rep = at.find((x) => x.id === 'hunt-summary'), bag = at.find((x) => x.id === 'inventory'), left = (r) => (r.aside ? 12 : (2542 - r.width) / 2);
  if (rep && bag && left(rep) + rep.width > 2542 - bag.right - bag.width) bad.push('IC-5 with room for both the Inventory lies over the Hunt Report: ' + JSON.stringify([rep, bag]));
  wm.focus('hunt-summary');
  if (rep && wm.layout().find((x) => x.id === 'hunt-summary').aside !== rep.aside) bad.push('IC-5 a press that raises the Hunt Report moves it');
  wm = make(1348); wm.open('hunt-summary'); wm.from('hunt-summary', () => wm.open('cache'));
  wm.focus('hunt-summary');
  if (ids(wm) !== 'hunt-summary,cache') say('a Cache opened from the Hunt Report goes behind it', wm);
  wm.close('hunt-summary');
  if (ids(wm) !== '') say('a Cache opened from the Hunt Report outlives it', wm);
  return bad;
}

/* IC-6, over the src at `base`: how far the hunt's bar slides, and that it keeps its own row where the party's cards leave it no room */
async function slideRules(base = ROOT) {
  const { barSlide } = await import(pathToFileURL(join(base, 'src/shell/iron-place.js')).href);
  const bar = (left, width) => barSlide({ left, width }, { left: 880 }, { left: 14, width: 260 }, 8), slid = [bar(300, 500), bar(428, 510), bar(428, 582), bar(420, 640), barSlide({ left: 428, width: 510 }, null, null, 8)];
  return slid.join() === '0,-66,-138,,0' ? [] : ['IC-6 how far the hunt\'s bar slides: ' + slid.join()];
}

async function pure() {
  const bad = [], W = 1900, d = (id, right, width, o) => Object.assign({ id, docked: true, right, width }, o);
  const run = (list, keeps = [], was = new Map()) => centreDocked(list, W, (id) => keeps.includes(id), was);
  const mid = (l) => (Math.min(...l.map((x) => x.right)) + Math.max(...l.map((x) => x.right + x.width))) / 2;
  const one = run([d('a', 12, 600)]), two = run([d('a', 12, 600), d('b', 620, 400)]), bag = run([d('bag', 12, 800), d('b', 820, 400)], ['bag']);
  if (!near(mid(one), W / 2) || !one[0].centred) bad.push('IC-0 a window alone stands ' + (mid(one) - W / 2) + ' px off the middle');
  if (!near(mid(two), W / 2) || two[1].right - two[0].right !== 608) bad.push('IC-0 a pair stands ' + JSON.stringify(two.map((x) => x.right)));
  if (bag[0].right !== 12 || bag[1].right !== 820 || bag[0].centred) bad.push('IC-0 the Inventory left its side: ' + JSON.stringify(bag.map((x) => x.right)));
  const was = new Map(); run([d('a', 12, 600)], [], was);
  const out = run([d('a', 12, 600, { leaving: true }), d('b', 12, 400)], [], was);
  if (out[0].right !== one[0].right || !near(out[1].right, (W - 400) / 2)) bad.push('IC-0 a window sliding out moved: ' + JSON.stringify(out.map((x) => x.right)));
  if (run([{ id: 'r', modal: true, size: 'r', width: 1060 }, d('a', 12, 600)])[1].right !== 12) bad.push('IC-0 a window opened over the Hunt Report covers its middle');
  if (dropTo(100, null) !== 50 || dropTo(-20, null) !== 0 || dropTo(200, 30) !== 30 || dropTo(10, 30) !== 10) bad.push('IC-0 how far down: ' + [dropTo(100, null), dropTo(-20, null), dropTo(200, 30), dropTo(10, 30)]);
  /* a popup hangs by its middle: at 353 or 309 over a bar at 566 it ends midway at 24 px, never above that; too tall for the room, or no bar, it stays */
  const lifts = [liftOf(518, 353, 566, 12), liftOf(518, 309, 566, 12), liftOf(518, 200, 566, 12), liftOf(560, 353, 566, 12), liftOf(518, 353, Infinity, 12)];
  if (JSON.stringify(lifts) !== '[70,26,0,null,0]') bad.push('IC-0 how far a popup rises: ' + JSON.stringify(lifts));
  const at = (on) => { const wm = createWindowManager({ windows: SHELL_WINDOWS, isPhone: () => false, world: () => ({ width: 1893, height: 864 }), reducedMotion: () => true, iron: () => on }); wm.open('character'); return wm; };
  if (at(false).layout()[0].right !== 12) bad.push('IC-0 the live interface\'s dock moved');
  const wm = at(true); wm.float('character', { x: 9999, y: -200 });
  const f = wm.layout()[0]; if (f.y !== 12 || f.x + f.width > 1893) bad.push('IC-0 a window dragged off the top stands at ' + f.x + ',' + f.y);
  wm.open('hunt-summary'); wm.float('hunt-summary', { x: 9999, y: 9999, h: 600 });
  const rep = wm.layout().find((x) => x.id === 'hunt-summary'); if (rep.x + rep.width > 1893 || rep.y + 600 > 864) bad.push('IC-0 the Hunt Report is dragged off the screen: ' + JSON.stringify([rep.x, rep.y, rep.width]));
  wm.close('hunt-summary');
  if (floatCap(524, 700, 540) !== 524 || floatCap(null, 700, 540) !== 700 || floatCap(undefined, 700, 540) !== 540 || floatCap(524, 400, 540) !== 400) bad.push('IC-0 how tall a dragged window may be');
  wm.open('inventory'); wm.close('inventory'); wm.close('character'); wm.open('character');
  if (wm.layout().find((x) => x.id === 'character').y < 12) bad.push('IC-0 a window left out of reach reopens there');
  if (!offDock(300, 100) || offDock(130, 100) || offDock(14, 100)) bad.push('IC-7 where a window let go on the right docks: ' + [offDock(300, 100), offDock(130, 100), offDock(14, 100)]);
  return bad.concat(await cornerRules(), await turnRules(), await asideRules(), await slideRules());
}

const LOOK = (id) => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const win = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'); if (!win) return null;
  const w = box(win), s = box(document.querySelector('.hs-shell'));
  const lap = [...document.querySelectorAll('.hi-bar, .hi-dock')].filter(seen).filter((e) => { const q = box(e); return q.l < w.r && w.l < q.r && q.t < w.b && w.t < q.b; }).map((e) => e.className);
  const t = win.querySelector('.hs-win-title').getBoundingClientRect(), x = (t.left + t.right) / 2, y = (t.top + t.bottom) / 2, at = document.elementFromPoint(x, y);
  return { w, s, lap, plate: { x, y, top: t.top, free: !!at && win.contains(at) } };
};
/* IC-6 and IC-7: the same windows over a running hunt */
const HUD = (id) => {
  const box = (e) => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  const w = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'), leave = document.querySelector('.ht-bar [data-hs-act="leave"]'), q = box(leave), iv = w && w.querySelector('.iv');
  const at = q && document.elementFromPoint((q.l + q.r) / 2, (q.t + q.b) / 2);
  const slat = box(document.querySelector('.ht-bar .hi-slat')), under = [...document.querySelectorAll('.hs-widget.is-launchers')].map(box).filter((c) => c && slat && c.l < slat.r && slat.l < c.r && c.t < slat.b - 4 && slat.t < c.b - 4).length;
  return { under, w: box(w), bar: box(document.querySelector('.ht-bar')), action: box(document.querySelector('.hi-bar')), name: !!box(document.querySelector('.ht-ground')), leave: !!at && leave.contains(at), form: iv ? iv.getAttribute('data-form') : null, placed: !!w && w.classList.contains('is-floating') };
};
/* Escape with nothing open opens Settings, so it is pressed only while a window stands */
const shut = async (page) => { for (let i = 0; i < 3 && await page.evaluate(() => !!document.querySelector('.hs-win:not(.is-leaving):not([data-hs-win="chat"])')); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
const goto = (page, id) => page.evaluate((to) => { const b = document.createElement('button'); b.setAttribute('data-hs-goto', to); document.querySelector('.hs-shell').append(b); b.click(); b.remove(); }, id);
const POP = (id) => {
  const w = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'), x = w && w.querySelector('[data-hs-close]'), q = x && x.getBoundingClientRect(), r = w && w.getBoundingClientRect(), s = document.querySelector('.hs-shell').getBoundingClientRect();
  const at = q && document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2), css = (e) => getComputedStyle(e), dock = document.querySelector('.hi-dock'), bar = document.querySelector('.hi-bar');
  return w && { off: Math.round((r.left + r.right) / 2 - (s.left + s.right) / 2), free: !!at && x.contains(at), foot: parseFloat(getComputedStyle(w, '::before').bottom), dock: css(dock).visibility, dim: css(dock).filter, bar: css(bar).visibility };
};
/* the presses of window `id` that something else lies over, and whether the window stands across the dock's place */
const LAID = (id) => {
  const w = document.querySelector('.hs-win[data-hs-win="' + id + '"]'), r = w.getBoundingClientRect(), q = document.querySelector('.hi-dock').getBoundingClientRect(), over = [];
  for (const b of w.querySelectorAll('button')) { const s = b.getBoundingClientRect(); if (!s.width || getComputedStyle(b).visibility === 'hidden') continue;
    for (const f of [.1, .5, .9]) { const x = s.left + s.width * f, y = s.top + s.height / 2, at = x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null; if (at && !w.contains(at)) { over.push((b.textContent || '').trim() || b.className); break; } } }
  return { across: r.right > q.left && r.bottom > q.top, at: [r.right, q.left, r.bottom, q.top].map(Math.round).join(), over };
};
/* the report's own sheet comes with its first opening */
const reportDrawn = (page) => page.waitForFunction(() => [...document.styleSheets].some((x) => /report\.css/.test(x.href || '')), null, { timeout: 8000 }).catch(() => {});
async function popups({ fails, page, shot, shots, size, viewport, still, runs }) {
  for (const id of runs('IC-10') ? ['hunt-summary', 'configure-action', 'settings'] : ['hunt-summary']) {
    await shut(page);
    await goto(page, id);
    if (id === 'hunt-summary') await reportDrawn(page);
    if (id === 'configure-action') await page.waitForSelector('.hs-win[data-hs-win="configure-action"] .cfa-foot', { timeout: 8000 }).catch(() => {});   // so does its body
    const a = await still(id), b = await page.evaluate(POP, id);
    if (shots) await shot(page, 'popup-' + id + '-' + viewport.width);
    if (!b || !a.w) { fails.push('IC-10 CONTROL: ' + id + ' did not open in a hunt' + size); continue; }
    /* Configure Action is 680 px, more than a 1366 x 768 hunt has over the action bar: its list scrolls, and the bar with the slot it changes stays in view */
    if (a.w.t < a.bar.b || a.w.b > a.action.t || a.under || !a.leave || !b.free || Math.abs(b.off) > 1) fails.push('IC-10 ' + id + ' stands over the hunt\'s bar, the corner or the action bar' + size + ': ' + JSON.stringify([a, b]));
    if (!(b.foot < 0)) fails.push('IC-10 a strip of the World shows in the foot of ' + id + size);
    if (b.dock !== 'visible' || b.bar !== 'visible' || (id === 'hunt-summary') !== /brightness/.test(b.dim)) fails.push('IC-10 under ' + id + ' the dock and the action bar are ' + JSON.stringify(b) + size);
    if (id === 'configure-action') {
      await page.waitForFunction(() => document.querySelector('.hs-win[data-hs-win="configure-action"]:not(.is-leaving) [data-x="pick"]'), null, { timeout: 8000 }).catch(() => {});   // its list waits for the hero's bar
      const ca = await page.evaluate(() => { const w = document.querySelector('.hs-win[data-hs-win="configure-action"]:not(.is-leaving)'); return [w.querySelector('.hs-win-title').textContent, [...w.querySelectorAll('[data-x="pick"]')].filter((e) => e.getClientRects().length).length > 0, /choose what/i.test(w.innerText)]; });
      if (ca[0] !== 'Configure Action' || !ca[1] || ca[2]) fails.push('IC-10 an empty slot is not its list under the window\'s name' + size + ': ' + JSON.stringify(ca));
      /* 552 px tall since v0.3.44, it all but fits the smallest screen; one 100 px taller than the room still ends above the bar */
      const long = await page.addStyleTag({ content: '.hs-win[data-hs-win="configure-action"] { height: ' + Math.round(a.action.t - a.bar.b + 100) + 'px !important; }' }), c = await still(id);
      if (c.w.b - c.w.t < a.action.t - a.bar.b - 40) fails.push('IC-10 CONTROL: Configure Action got no taller' + size + ': ' + JSON.stringify(c.w));
      if (c.w.t < c.bar.b || c.w.b > c.action.t || !c.leave) fails.push('IC-10 a tall Configure Action passes the hunt\'s bar or the action bar' + size + ': ' + JSON.stringify(c));
      await long.evaluate((e) => e.remove());
    }
    if (id === 'hunt-summary') {   // longer than the screen (its details open): it scrolls inside, from the hunt's bar to the World's foot
      const long = await page.addStyleTag({ content: '[data-hs-win="hunt-summary"] .hs-win-body::after { content: ""; display: block; height: 1400px; }' }), c = await still(id);
      if (c.w.b - c.w.t < 300) fails.push('IC-10 CONTROL: the Hunt Report got no longer' + size + ': ' + JSON.stringify(c.w));
      if (c.w.t < c.bar.b || c.w.b > viewport.height - 8 || !c.leave) fails.push('IC-10 a long Hunt Report passes the hunt\'s bar or the screen\'s foot' + size + ': ' + JSON.stringify(c));
      await long.evaluate((e) => e.remove());
    }
    if (id !== 'hunt-summary') continue;
    /* H86: let go in the bottom right corner, over the dock's own place */
    /* on a busy machine the report can still settle under the hand, so a press that missed its plate is made again */
    for (let i = 0; i < 3 && !(await page.evaluate(() => document.querySelector('[data-hs-win="hunt-summary"]').classList.contains('is-moved'))); i++) {
      const h = await (await page.$('[data-hs-win="hunt-summary"] [data-hs-drag]')).boundingBox(), x = h.x + 60, y = h.y + h.height / 2;
      await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 200, y + 100, { steps: 4 }); await page.mouse.move(viewport.width - 40, viewport.height - 60, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(300);
    }
    const d = await page.evaluate(LAID, id);
    if (shots) await shot(page, 'popup-corner-' + viewport.width);
    if (!d.across) fails.push('IC-10 CONTROL: the report let go in the corner is not across the dock' + size + ': ' + d.at);
    if (d.over.length) fails.push('IC-10 the dock lies over the report\'s ' + d.over.join(', ') + size);
    /* let go over the hunt's bar (at 1366 it stops under the gold, clear of it), the bar stays: only the name plate of a hunt that is over goes under a window (it took Leave Hunt along, 2026-12-23) */
    const h = await (await page.$('[data-hs-win="hunt-summary"] [data-hs-drag]')).boundingBox();
    await page.mouse.move(h.x + 60, h.y + h.height / 2); await page.mouse.down(); await page.mouse.move(viewport.width / 2, viewport.height / 2, { steps: 4 }); await page.mouse.move(viewport.width / 2 - h.width / 2 + 60, 4, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(400);
    const up = await page.evaluate(() => { const w = document.querySelector('[data-hs-win="hunt-summary"]').getBoundingClientRect(), b = document.querySelector('.ht-bar'), q = b.getBoundingClientRect(); return { laps: w.top < q.bottom && w.left < q.left && w.right > q.right, seen: getComputedStyle(b).visibility, at: [w.top, q.bottom].map(Math.round).join() }; });
    if (shots) await shot(page, 'popup-top-' + viewport.width);
    if (!up.laps && viewport.height > 800) fails.push('IC-10 CONTROL: the report let go at the top is not over the hunt\'s bar' + size + ': ' + up.at);
    if (up.seen !== 'visible') fails.push('IC-10 the hunt\'s bar and its Leave Hunt go as the report stands over them' + size);
    await cornerRule(page, id, size, fails);
  }
  await shut(page);
}
/* IC-12: window `id` taken by its title and let go with its X where Tasks, Heroes and the gold stand, or at the very top as near under them as the World lets it */
async function toCorner(page, id) {
  const at = () => page.evaluate((n) => { const m = (e) => { const r = e.getBoundingClientRect(); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, l: r.left, t: r.top, r: r.right, b: r.bottom }; }, w = document.querySelector('.hs-win[data-hs-win="' + n + '"]:not(.is-leaving)');
    return { win: m(w), x: m(w.querySelector('[data-hs-close]')), corner: m(document.querySelector('.hs-widget.is-launchers')), head: m(w.querySelector('[data-hs-drag]')) }; }, id);
  const a = await at(), from = [a.head.l + 60, a.head.y], dx = a.corner.x - a.x.x;
  await page.mouse.move(...from); await page.mouse.down(); await page.mouse.move(from[0] + dx / 2, from[1] / 2, { steps: 4 }); await page.mouse.move(from[0] + dx, 2, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(400);
  const b = await at();
  return { free: (await page.evaluate(POP, id)).free, crosses: b.win.l < b.corner.r && b.corner.l < b.win.r, top: Math.round(b.win.t), foot: Math.round(b.corner.b) };
}
const cornerRule = async (page, id, size, fails) => {
  const c = await toCorner(page, id);
  if (!c.crosses) fails.push('IC-12 CONTROL: ' + id + ' does not stand across the gold' + size + ': ' + JSON.stringify(c));
  else if (!c.free || c.top < c.foot || c.top > c.foot + 30) fails.push('IC-12 ' + id + ' let go at the top lies under Tasks, Heroes and the gold' + size + ': ' + JSON.stringify(c));
};
/* IC-6 with the food's own window open the Analyzer stays, and the gold beside it: a bar as wide as a party's (Depth, Risk, the time, "Leave Hunt (All 4)": 504 px,
   tests/iron-top.mjs IT-29; this page plays one hero, so it is made that wide) slides clear of them */
async function slidRule({ fails, page, shot, shots, size, still }) {
  await shut(page);
  const wide = await page.addStyleTag({ content: '.ht-bar .hi-slat { box-sizing: border-box; min-width: 504px; justify-content: flex-end; }' });
  await page.evaluate(() => document.querySelector('.hi-sup').click());
  await page.waitForSelector('.hi-supwin.is-open', { timeout: 4000 }).catch(() => {});
  const a = await still('hunts'), dx = await page.evaluate(() => (document.querySelector('.hi-supwin.is-open') ? parseFloat(document.querySelector('.ht-bar').style.getPropertyValue('--ht-dx')) : NaN));
  if (shots) await shot(page, 'slid');
  if (!(dx < 0)) fails.push('IC-6 CONTROL: with the food\'s window open the hunt\'s bar has nothing to slide clear of' + size + ': ' + dx);
  if (a.under || !a.leave) fails.push('IC-6 with the food\'s window open the hunt\'s bar lies under Tasks, Heroes and the gold' + size + ': ' + JSON.stringify(a));
  await page.keyboard.press('Escape'); await page.waitForTimeout(250); await wide.evaluate((e) => e.remove());
  await page.evaluate(() => dispatchEvent(new Event('resize'))); await page.waitForTimeout(300);
}
/* IC-11: the line's box against the bar's slat and the frame under it, the creature's and then a boss's with all three of its lines, shown for the measuring */
const LINE = () => {
  const $ = (q) => document.querySelector(q), top = () => Math.round($('body > .conn-line').getBoundingClientRect().top), said = $('body > .conn-line'), bar = Math.round($('.ht-bar .hi-slat').getBoundingClientRect().bottom);
  const boss = $('.is-boss-bar'), kept = boss.innerHTML, foot = (q) => { const e = $(q); return e && !e.hidden ? bar + 8 + Math.round(e.getBoundingClientRect().height) : 0; }, plain = [top(), Math.max(bar, foot('.hi-target:not(.is-boss)'))];
  boss.classList.remove('is-quiet'); for (const [q, w] of [['.hs-boss-state', 'Enraged'], ['.hs-boss-add', 'Named'], ['.hs-boss-flare', 'Spell']]) { const e = boss.querySelector(q); e.hidden = false; e.textContent = w; }
  const under = [top(), foot('.hi-target.is-boss')]; boss.innerHTML = kept; boss.classList.add('is-quiet');
  /* a refused press's line under the bar, which pushes the creature's frame (shown for the measuring) down */
  const own = $('.ht-bar > .hh-intent-msg'), was = own.textContent, t = $('.hi-target:not(.is-boss)'), hid = t.hidden; own.textContent = 'Nothing was sent.'; t.hidden = false;
  const told = [top(), Math.round(t.getBoundingClientRect().bottom)]; own.textContent = was; t.hidden = hid;
  return { words: said.hidden ? '' : said.textContent, plain, under, told };
};
/* IC-13 THE GROUND'S NAME BESIDE THE HUNT ANALYZER (playtest 2026-12-24: at 1440x900 Tasks lay over the right end of "Meadowbrook Thicket") */
async function nameClear({ fails, open, shot }) {
  const { ctx, page, errors, up } = await open({ viewport: { width: 1440, height: 900 }, before: iron, mutateEnv: (e) => { e.hunt.hunt_id = e.state.active_id = 'meadowbrook_thicket'; } });   // the Mill Cellar shows no corner buttons (2026-12-25)
  const at = () => page.evaluate(() => { const b = (q) => { const e = document.querySelector(q); return e && e.offsetWidth ? e.getBoundingClientRect() : null; }, p = b('.ht-bar.is-iron > .ht-ground'), c = b('.hs-widget.is-launchers'), a = b('.hs-widget.is-analyzer'); return p && c && a ? { plate: [p.left, p.right], tasks: c.left } : null; });
  if (!up || !(await page.waitForFunction(() => !!document.querySelector('.ht-bar.is-iron > .ht-ground') && !!document.querySelector('.hs-widget.is-analyzer'), null, { timeout: 6000 }).catch(() => null))) fails.push('IC-13 CONTROL: no hunt with its analyzer');
  else {
    await page.addStyleTag({ content: '.ht-bar.is-iron > .ht-ground { min-width: 374px !important; }' });   // the plate of the longest names
    await page.setViewportSize({ width: 1441, height: 900 }); await page.waitForTimeout(600);
    await shot(page, 'name-clear');
    const r = await at();
    if (!r) fails.push('IC-13 CONTROL: the name, Tasks or the analyzer is not drawn');
    else if (r.plate[1] > r.tasks) fails.push('IC-13 Tasks lies over the hunting ground\'s name: ' + JSON.stringify(r));
  }
  if (errors.length) fails.push('IC-13 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
  /* a name over twenty letters ("Tocas do Testa-de-Cobre") starts at the bar's left and slides only from there: it lay on Party Settings in Portuguese (play session
     2026-12-25). The bar is given the width it has with every reading on, so its left and its middle are two places. */
  const L = await open({ viewport: { width: 1441, height: 900 }, before: async (pg) => { await iron(pg); await pg.addInitScript(() => localStorage.setItem('hr.lang', 'pt-BR@1')); }, mutateEnv: (e) => { e.hunt.hunt_id = e.state.active_id = 'coppercap_warrens'; } });
  if (!L.up || !(await L.page.waitForFunction(() => document.querySelector('.ht-bar.is-iron > .ht-ground.is-long'), null, { timeout: 6000 }).catch(() => null))) fails.push('IC-13 CONTROL: no long name in Portuguese');
  else {
    await L.page.addStyleTag({ content: '.ht-bar.is-iron { min-width: 440px; }' });
    await L.page.setViewportSize({ width: 1440, height: 900 }); await L.page.waitForTimeout(600);
    const l = await L.page.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(), p = b('.ht-bar.is-iron > .ht-ground');
      return { plate: [p.left, p.right], slid: parseFloat(document.querySelector('.ht-bar.is-iron').style.getPropertyValue('--ht-px')), party: b('[data-hs-widget="party"]').right, tasks: b('.hs-widget.is-launchers').left }; });
    if (!(l.party > 0)) fails.push('IC-13 CONTROL: a long name with no party beside it ' + JSON.stringify(l));
    else if (l.plate[0] < l.party || l.plate[1] > l.tasks) fails.push('IC-13 a long name lies on the party or under Tasks: ' + JSON.stringify(l));
    else if (l.slid < 0 && l.tasks - l.plate[1] > 12) fails.push('IC-13 a long name slides further than Tasks asks: ' + JSON.stringify(l));
  }
  await L.ctx.close();
}

/* IC-14 A POPUP STANDS STILL. Rows are added to its page, then the alerts' widget changes size as it does when one comes and goes. */
const STILL = async ({ id, ends }) => {
  const w = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'), list = document.createElement('ul'), by = document.querySelector('[data-hs-widget="alerts"]');
  const frame = () => new Promise((ok) => requestAnimationFrame(ok)), at = () => { const r = w.getBoundingClientRect(); return Math.round(r.top) + ' to ' + Math.round(r.bottom); };
  const moved = [], body = w.querySelector('.hs-win-body'); let cut = 0;
  if (ends) body.hasAttribute = (n) => n !== 'data-hs-ends' && Element.prototype.hasAttribute.call(body, n);   // the report ends itself (its verdicts, EI-17): here the window ends it, as it does any other long page
  list.style.cssText = 'margin:0;padding:0;list-style:none'; body.append(list);
  for (let n = 1; n <= 8; n++) {
    const row = document.createElement('li'), places = []; row.textContent = 'Row ' + n; row.style.height = '90px'; list.append(row);
    for (let k = 0; k < 6; k++) await frame();   // the longer page is measured in the frame after it is drawn
    /* eight frames a change: on a loaded machine the window measures itself up to six frames late, and four missed the bounce (2026-12-27); and 120 ms, since its observers can run later still (52536719418) */
    for (let i = 0; i < 10; i++) { by.style.minHeight = 20 + i % 2 * 3 + 'px'; for (let k = 0, t = performance.now(); k < 8 || performance.now() - t < 120; k++) { await frame(); const now = at(); if (now !== places[places.length - 1]) places.push(now); } }
    if (w.querySelector('.hs-win-body').matches('[data-hs-trim]')) cut++;
    if (new Set(places).size < places.length) moved.push(n + ' rows: ' + places.join(' / '));   // a longer page may take a new place; back where it was is a bounce
  }
  list.remove(); by.style.minHeight = ''; delete body.hasAttribute;
  return { moved, cut };
};
/* IC-15: the creature's frame, shown for the measuring, with the popup `id` open and closed */
const FRAME = (id) => {
  const w = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'), f = document.querySelector('.hi-target:not(.is-boss)'), hid = f.hidden; f.hidden = false;
  const q = f.getBoundingClientRect(), r = w && w.getBoundingClientRect(), seen = getComputedStyle(f).visibility; f.hidden = hid;
  return { seen, laps: !!r && r.top - 12 < q.bottom && q.top < r.bottom, at: [q.top, q.bottom, r && r.top].map(Math.round).join() };
};
async function frameWaits({ fails, page, size, still }) {
  const id = 'hunt-summary'; await shut(page);
  const show = (on) => page.evaluate((v) => { let s = document.getElementById('ic15'); if (!v) { s.remove(); return; } s = document.createElement('style'); s.id = 'ic15'; s.textContent = '.hi-target[hidden]:not(.is-boss) { display: grid !important; }'; document.head.append(s); }, on);
  await show(true); await goto(page, id); await reportDrawn(page); await still(id); await page.waitForTimeout(300);
  const a = await page.evaluate(FRAME, id); await shut(page); await page.waitForTimeout(300);
  const b = await page.evaluate(FRAME, id); await show(false);
  if (!a.laps) fails.push('IC-15 CONTROL: the report does not lie on the creature\'s frame' + size + ': ' + a.at);
  if (a.laps && a.seen !== 'hidden') fails.push('IC-15 half of the creature\'s frame stands out over the report' + size + ': ' + a.at);
  if (b.seen !== 'visible') fails.push('IC-15 the creature\'s frame does not come back as the report closes' + size);
}
async function standsStill({ fails, page, size, still }) {
  let cut = 0;
  for (const id of ['hunt-summary', 'settings']) {
    await shut(page); await goto(page, id);
    if (id === 'hunt-summary') await reportDrawn(page);
    await page.waitForSelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving) .hs-win-body > *', { timeout: 8000 }).catch(() => {});
    if (!(await still(id)).w) { fails.push('IC-14 CONTROL: ' + id + ' did not open in a hunt' + size); continue; }
    for (const ends of id === 'hunt-summary' ? [false, true] : [false]) {
      const r = await page.evaluate(STILL, { id, ends }); cut += r.cut;
      if (r.moved.length) fails.push('IC-14 ' + id + ' jumps up and down' + size + ', from its top to its foot: ' + r.moved.join(' · '));
    }
  }
  if (!cut) fails.push('IC-14 CONTROL: no popup was long enough to end on a whole row' + size);
  await shut(page);
}

/* IC-16: how often a popup's height is lifted: as an alert comes and goes; under a turning wheel, its page changing too; and once the wheel rests.
   A browser drops a scroll in flight at each, which a test's own instant wheel would never show. */
const LIFTS = async (id) => {
  const w = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'), by = document.querySelector('[data-hs-widget="alerts"]'), page = w.querySelector('.cfa-facts');
  const held = w.style.maxHeight, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)); let n = 0;
  const eye = new MutationObserver((l) => { n += l.filter((m) => m.target === w).length; }); eye.observe(w, { attributes: true, attributeFilter: ['style'] });
  const turn = () => w.querySelector('.cfa-list').dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true }));
  const jig = async (k, wheel) => { n = 0; for (let i = 0; i < k; i++) { let drawn = false; requestAnimationFrame(() => { drawn = true; }); by.style.minHeight = 20 + i % 2 * 3 + 'px'; do { if (wheel) turn(); await wait(40); } while (!drawn); } return n; };
  /* a step lasts until the page has drawn: a pass comes with a frame, and on a slow machine eight steps of 40 ms went by with none, so a fit under the wheel was never seen (53047251943) */
  await jig(4);
  const idle = await jig(8), row = document.createElement('p'); row.style.height = '400px';
  turn(); page.append(row);
  /* the wheel turns at every step: one turn and eight steps took a slow machine past the wheel's rest (WHEEL_MS), and the fit after it read as one under it (52624335437) */
  const turning = await jig(8, true); n = 0; for (let i = 0; i < 40 && !n; i++) await wait(100);
  const rested = n; row.remove(); by.style.minHeight = ''; eye.disconnect();
  return { held, idle, turning, rested };
};
async function wheelTurns({ fails, page, size, still }) {
  const id = 'configure-action'; await shut(page);
  if (!(await openWin(page, 'k', id))) { fails.push('IC-16 CONTROL: ' + id + ' did not open in a hunt' + size); return; }
  await still(id);
  const r = await page.evaluate(LIFTS, id), said = size + ': ' + JSON.stringify(r); await shut(page);
  if (!r.held) fails.push('IC-16 CONTROL: Configure Action has all the room it needs' + said);
  if (r.idle) fails.push('IC-16 an alert that comes and goes lifts a popup\'s height, which stops its scroll' + said);
  if (r.turning) fails.push('IC-16 a popup is fitted again under a turning wheel, which stops its scroll' + said);
  if (!r.rested) fails.push('IC-16 a popup whose page changed is not fitted once the wheel rests' + said);
}

/* past the first fight: the Mill Cellar draws no Analyzer, so there the gold stands in the corner and the bar has nothing to slide clear of */
const pastCellar = (e) => { e.hunt.hunt_id = e.state.active_id = 'meadowbrook_thicket'; };
async function inHunt({ fails, open, shot, shots, runs, viewport }) {
  const { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: pastCellar }), size = ' at ' + viewport.width, low = viewport.height <= 800, look = (id) => page.evaluate(HUD, id);
  const still = async (id) => { let a = null, was = ''; for (let i = 0; i < 20; i++) { await page.waitForTimeout(200); a = await look(id); const now = JSON.stringify(a); if (i && now === was) break; was = now; } return a; };
  for (let i = 0; up && i < 40 && !(await look('hunts')).leave; i++) await page.waitForTimeout(200);   // the hunt's bar loads after the World stands
  if (!up || !(await look('hunts')).leave) { fails.push('IC-6 CONTROL: no hunt on screen' + size); await ctx.close(); return; }
  const before = await look('hunts');
  if (runs('IC-11')) {
    const net = (on) => page.evaluate((v) => { Object.defineProperty(navigator, 'onLine', { get: () => v, configurable: true }); dispatchEvent(new Event(v ? 'online' : 'offline')); }, on);
    await net(false); await page.waitForSelector('body > .conn-line:not([hidden])', { timeout: 4000 }).catch(() => {});
    const a = await page.evaluate(LINE);
    if (shots) await shot(page, 'line-' + viewport.width);
    if (!a.words || a.under[1] < 150 || a.told[1] < 150) fails.push('IC-11 CONTROL: no line, or no frame' + size + ': ' + JSON.stringify(a));
    if (a.plain[0] < a.plain[1] || a.under[0] < a.under[1] || a.told[0] < a.told[1]) fails.push('IC-11 the connection\'s line lies on the hunt\'s bar or the frame under it' + size + ' [its top, their foot]: ' + JSON.stringify(a));
    await openWin(page, 'h', 'hunts'); await still('hunts');
    const w = await page.evaluate(() => { const l = document.querySelector('body > .conn-line').getBoundingClientRect(), b = document.querySelector('.ht-bar .hi-slat').getBoundingClientRect(); return [l.top, b.bottom]; });
    if (w[0] < w[1]) fails.push('IC-11 with a window open the line lies on the hunt\'s bar' + size + ': ' + w);
    await net(true); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  }
  if (runs('IC-10', 'IC-12')) await popups({ fails, page, shot, shots, size, viewport, still, runs });
  if (runs('IC-15')) await frameWaits({ fails, page, size, still });
  if (runs('IC-14')) await standsStill({ fails, page, size, still });
  if (low && runs('IC-16')) await wheelTurns({ fails, page, size, still });
  if (low && runs('IC-6')) await slidRule({ fails, page, shot, shots, size, still });
  if (runs('IC-6', 'IC-7', 'IC-12')) for (const [key, id] of [['h', 'hunts'], ['v', 'shop'], ['b', 'inventory']]) {
    if (!(await openWin(page, key, id))) { fails.push('IC-6 CONTROL: ' + id + ' did not open in a hunt' + size); continue; }
    const a = await still(id);
    if (shots) await shot(page, 'hunt-' + id + '-' + viewport.width);
    if (runs('IC-6')) {
      if (!a.leave || a.w.t < a.bar.b || a.w.b > a.action.t) fails.push('IC-6 ' + id + ' lies over the hunt\'s bar or the action bar' + size + ': ' + JSON.stringify(a));
      if (a.under) fails.push('IC-6 the hunt\'s bar lies under Tasks, Heroes and the gold with ' + id + ' open' + size + ': ' + JSON.stringify(a.bar));
      if (a.name === low) fails.push('IC-6 the ground\'s name ' + (low ? 'keeps the room a low screen needs' : 'goes where there is room') + size);
      if (id === 'hunts' && a.w.b - a.w.t < 540) fails.push('IC-6 Hunts is ' + Math.round(a.w.b - a.w.t) + ' px tall in a hunt' + size);
      if (id === 'inventory' && a.form !== 'full') fails.push('IC-6 the Inventory shows its short form in a hunt' + size);
    }
    if (id === 'hunts' && runs('IC-12')) await cornerRule(page, id, size, fails);
    if (id === 'inventory') {
      const drag = async (dx, dy) => { const h = await (await page.$('[data-hs-win="inventory"] [data-hs-drag]')).boundingBox(), x = h.x + 60, y = h.y + h.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 }); await page.mouse.move(x + dx, y + dy, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(250); return look(id); };
      const side = await drag(-160, 0);
      if (runs('IC-6') && (side.bar.b !== a.bar.b || !side.leave)) fails.push('IC-6 a drag to the side moves the hunt\'s bar from ' + a.bar.b + ' to ' + side.bar.b + ', or covers Leave Hunt' + size);
      if (runs('IC-7')) {
        const back = await drag(150, 20);
        if (back.placed || Math.abs(back.w.t - a.w.t) > 1 || Math.abs(back.w.l - a.w.l) > 1) fails.push('IC-7 let go near its dock the Inventory stands at ' + JSON.stringify(back.w) + size);
        if (!low) { const d = await drag(-20, 160); if (!d.placed || Math.abs(d.w.t - a.w.t - 160) > 2 || Math.abs(d.w.r - a.w.r) > 1) fails.push('IC-7 let go low on the right the Inventory stands at ' + JSON.stringify(d.w) + size); }
      }
    }
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    const after = await look(id);
    if (runs('IC-6') && (!after.name || after.bar.b !== before.bar.b)) fails.push('IC-6 the ground\'s name does not come back as ' + id + ' closes' + size);
  }
  if (errors.length) fails.push('IC-6 console errors in a hunt' + size + ': ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, async () => pure(), async ({ fails, open, shot, runs }) => {
    if (runs('IC-1', 'IC-2', 'IC-3', 'IC-4', 'IC-9')) for (const viewport of VIEWS) {
      const { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: town }), size = ' at ' + viewport.width;
      const look = (id) => page.evaluate(LOOK, id);
      if (!up) { fails.push('IC-1 CONTROL: the game did not come up' + size); await ctx.close(); continue; }
      for (const [key, id] of runs('IC-2', 'IC-4') ? WINDOWS.concat([HELD]) : WINDOWS) {
        if (!(await openWin(page, key, id))) { fails.push('IC-1 CONTROL: ' + id + ' did not open' + size); continue; }
        if (id === 'character') await page.waitForSelector('[data-hs-win="character"] [role="tab"]', { timeout: 8000 }).catch(() => {});
        /* measured once it stands still: a page still reading its data grows, and is placed again */
        let a = null, was = '';
        for (let i = 0; i < 20; i++) { await page.waitForTimeout(250); a = await look(id); const now = JSON.stringify(a.w); if (i && now === was) break; was = now; }
        if (shots) await shot(page, 'centre-' + id + '-' + viewport.width);
        if (id !== 'storage' && runs('IC-1')) {
          const off = Math.round((a.w.l + a.w.r - a.s.l - a.s.r) / 2);
          if (Math.abs(off) > 1) fails.push('IC-1 ' + id + ' opens ' + off + ' px off the middle' + size);
          if (a.w.l < a.s.l || a.w.r > a.s.r || a.w.t < a.s.t || a.w.b > a.s.b) fails.push('IC-1 ' + id + ' opens outside the World' + size + ': ' + JSON.stringify(a.w));
          if (a.lap.length) fails.push('IC-1 ' + id + ' lies across ' + a.lap.join(', ') + size);
          if (!a.plate.free) fails.push('IC-1 ' + id + '\'s title plate is covered' + size);
        }
        if (id === 'character' && runs('IC-3')) {
          const tabs = await page.$$('[data-hs-win="character"] [role="tab"]');
          if (tabs.length < 2) fails.push('IC-3 CONTROL: Character has no tabs');
          for (const t of tabs) { if (!(await t.isVisible())) continue; await t.click(); await page.waitForTimeout(250); const b = await look(id); if (b.w.t > a.w.t || Math.abs(b.w.l - a.w.l) > 1) { fails.push('IC-3 a tab moved Character from ' + [a.w.l, a.w.t] + ' to ' + [b.w.l, b.w.t] + size); break; } }
          /* every tab of it is as tall as the last since v0.3.44, so a page that gets shorter under the hand is made here */
          const was = await look(id), less = await page.addStyleTag({ content: '[data-hs-win="character"] .ic { max-height: 360px; }' });
          await page.evaluate(() => dispatchEvent(new Event('resize'))); await page.waitForTimeout(400);
          const now = await look(id);
          if (now.w.b - now.w.t > was.w.b - was.w.t - 40) fails.push('IC-3 CONTROL: Character got no shorter' + size);
          if (now.w.t > was.w.t) fails.push('IC-3 a shorter page moved Character from ' + was.w.t + ' to ' + now.w.t + size);
          await less.evaluate((e) => e.remove()); await page.evaluate(() => dispatchEvent(new Event('resize'))); await page.waitForTimeout(400);
        }
        if ((id === 'hunts' || id === 'character' || id === 'shop' || id === 'storage') && runs('IC-2', 'IC-4')) for (const [to, x, y] of [['top', viewport.width / 2, -40], ['left', -200, 200], ['foot', viewport.width / 2, viewport.height + 40], ['right', viewport.width + 200, 0]]) {
          const p = (await look(id)).plate;
          await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + x) / 2, (p.y + y) / 2, { steps: 3 }); await page.mouse.move(x, y, { steps: 3 }); await page.mouse.up();
          await page.waitForTimeout(150);
          const b = await look(id);
          if (b.w.b - b.w.t > a.w.b - a.w.t + 1 || (id !== 'hunts' && b.lap.some((x) => /hi-dock/.test(x)))) { fails.push('IC-4 ' + id + ' dragged past the ' + to + size + ' went from ' + Math.round(a.w.b - a.w.t) + ' to ' + Math.round(b.w.b - b.w.t) + ' px, under ' + JSON.stringify(b.lap)); break; }
          if (!b.plate.free || b.plate.top < b.s.t - 4) { fails.push('IC-2 ' + id + ' dragged past the ' + to + ' cannot be taken hold of again' + size + ': ' + JSON.stringify(b.plate)); break; }
        }
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
        /* IC-9: 'hunts' and 'market' are the boards that stand over the bar at 1366 */
        if (id === 'market' && runs('IC-9')) {
          await openWin(page, key, id); await page.waitForTimeout(500);
          const tall = async () => { const q = await look(id); return Math.round(q.w.b - q.w.t); }, over = () => page.$eval('[data-hs-win="market"]:not(.is-leaving)', (w) => w.hasAttribute('data-hs-over')), dock = await tall(), was = await over(), p = (await look(id)).plate;
          await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(p.x + 60, p.y + 20, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(150);
          const moved = await tall();
          await page.keyboard.press('Escape'); await page.waitForTimeout(250); await openWin(page, key, id); await page.waitForTimeout(500);
          const again = await tall(), b = await look(id);
          if (viewport.height <= 800 && !was) fails.push('IC-9 CONTROL: the Market does not stand over the bar' + size);
          if (moved !== dock || again !== dock) fails.push('IC-9 the Market goes from ' + dock + ' px to ' + moved + ' dragged and ' + again + ' opened again' + size);
          if (b.lap.length) fails.push('IC-9 the Market lies across ' + b.lap.join(', ') + size);
          await page.keyboard.press('Escape'); await page.waitForTimeout(250);
        }
      }
      if (errors.length) fails.push('IC-1 console errors' + size + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IC-13')) await nameClear({ fails, open, shot });
    if (runs('IC-6', 'IC-7', 'IC-10', 'IC-11', 'IC-12', 'IC-14', 'IC-15', 'IC-16')) await Promise.all(VIEWS.map((viewport) => inHunt({ fails, open, shot, shots, runs, viewport })));
  });
}

const MUTANTS = [
  ['IC-1 a window opens at the right edge', 'src/shell/iron-sizes.js', "{ d.right = Math.max(EDGE, d.right + by); d.centred = true; }", '{ d.centred = true; }'],
  ['IC-1 the bar shows round a board\'s foot', 'src/styles/iron-hud.css', '.hs-win[data-hs-over]:not(.is-leaving)) .hi-bar { visibility: hidden; }', '.hs-win[data-hs-over]:not(.is-leaving)) .hi-bar { visibility: visible; }'],
  ['IC-2 a window goes under the top bar', 'src/shell/iron-sizes.js', 'export const topEdge = (iron) => (iron ? EDGE : 0);', 'export const topEdge = (iron) => (iron ? -60 : 0);'],
  ['IC-4 a dragged window grows', 'src/shell/window-fit.js', 'was === undefined ? over : was === null ? Infinity : was);', 'Infinity);'],
  ['IC-8 a placed window is opened over', 'src/shell/iron-sizes.js', 'if (!met.length) return 0;', 'return 0;'],
  ['IC-8 a window left in the middle stays under the one opened', 'src/shell/iron-sizes.js', 'if (to !== undefined) {', 'if (false) {'],
  ['IC-8 the stepped window never goes back', 'src/shell/iron-sizes.js', 'if (!same) was.step = null;', ''],
  ['IC-8 a drag cannot take the stepped window along', 'src/shell/iron-sizes.js', '&& f.x === was.step.from)', ')'],
  ['IC-8 a drag pushes the other window about', 'src/shell/iron-sizes.js', 'if (floats.length && same &&', 'if (false &&'],
  ['IC-9 a dragged board shrinks above the dock', 'src/shell/window-fit.js', 'if (over) room = whole;', ''],
  ['IC-9 a moved board reopens short', 'src/shell/window-fit.js', '(was ? was.over : overBar(', '(was ? was.over : false && overBar('],
  ['IC-5 the Hunt Report stays under what it opens', 'src/shell/window-manager.js', "turns = (id) => !isModal(id) || isReport(id);", 'turns = (id) => !isModal(id);'],
  ['IC-5 a wide screen shows one at a time too', 'src/shell/window-manager.js', 'besides(id, x) || roomBeside(id, x)', 'besides(id, x)'],
  ['IC-5 a raised report steps to the middle', 'src/shell/iron-sizes.js', "(m.size === 'r' ? placed : placed.slice(i + 1))", 'placed.slice(i + 1)'],
  ['IC-5 a popup goes behind the window it came from', 'src/shell/window-manager.js', 'const up = [id, ...popupsOf(id)]', 'const up = [id]'],
  ['IC-5 a popup outlives the window it came from', 'src/shell/window-manager.js', 'for (const x of popupsOf(id)) if', 'for (const x of []) if'],
  ['IC-13 a long name slides twice', 'src/shell/iron-place.js', 'left: at.left + plate.offsetLeft, width', 'left: at.left + (at.width - plate.offsetWidth) / 2, width'],
  ['IC-13 the name stays under Tasks', 'src/styles/iron-hud.css', ' translate: var(--ht-px, 0);', ''],
  ['IC-6 half of Leave Hunt lies under the gold', 'src/styles/iron-hud.css', '{ translate: var(--ht-dx, 0); }', '{ }'],
  ['IC-6 the slid bar lies on the party\'s cards', 'src/shell/iron-place.js', 'party && bar.left + by < party.left + party.width + gap ? null : by', 'by'],
  ['IC-6 the hunt\'s name keeps its room on a low screen', 'src/styles/iron-hud.css', '.ht-bar.is-iron:not(.is-last, .is-tight) :is(.ht-ground, .is-fell) { display: none; }', '.ht-bar.is-iron:not(.is-last, .is-tight) .is-fell { display: none; }'],
  ['IC-6 a dragged window gives the bar its name back', 'src/styles/iron-hud.css', "[data-hs-win=\"chat\"]), .hi-supwin.is-open) .ht-bar.is-iron:not(.is-last, .is-tight) :is(.ht-ground, .is-fell) {", "[data-hs-win=\"chat\"], .is-floating), .hi-supwin.is-open) .ht-bar.is-iron:not(.is-last, .is-tight) :is(.ht-ground, .is-fell) {"],
  ['IC-10 a popup lies over the hunt\'s bar', 'src/shell/window-fit.js', 'liftModal(w, layer, bars, gap, hunt ? hunt.tops : [], hunt ? hunt.corner : [])', 'liftModal(w, layer, bars, gap)'],
  ['IC-10 a window over the hunt\'s bar takes Leave Hunt along', 'src/shell/shell.js', 'iron && !fightOn(opts) && plateUnder(', 'iron && plateUnder('],
  ['IC-10 Configure Action lies over the action bar', 'src/shell/window-fit.js', 'const room = r ? roomFor(', 'const room = true ? roomFor('],
  ['IC-10 an empty slot shows no list', 'src/shell/windows/action-iron/list.js', "markup(host, h || (", "markup(host, (q.pick && h) || ("],
  ['IC-10 a long report leaves the screen', 'src/shell/window-fit.js', "if (h > room) { w.style.maxHeight = room + 'px'; h = room; }", 'h = Math.min(h, room);'],
  ['IC-10 the dock lies over a popup dragged across it', 'src/shell/window-fit.js', "(w.hasAttribute('data-hs-over') || w.classList.contains('is-modal') || slimHud(w))", "w.hasAttribute('data-hs-over')"],
  ['IC-10 the dock goes as the report opens', 'src/styles/report.css', 'filter: brightness(.46)', 'visibility: hidden'],
  ['IC-10 the World shows in a window\'s foot', 'src/styles/iron.css', 'inset: 0 0 calc(-1 * var(--m-ap)); z-index: -1; pointer-events: none; background: var(--k-body)', 'inset: 0; z-index: -1; pointer-events: none; background: var(--k-body)'],
  ['IC-11 the connection\'s line lies on Leave Hunt', 'src/styles/iron-hud.css', 'body:has(.ht-bar.is-iron) > .conn-line { top: 164px; }', 'body:has(.ht-bar.is-iron) > .conn-line { }'],
  ['IC-11 the line lies on the frame a refused press pushed down', 'src/styles/iron-hud.css', '> .conn-line { margin-top: 31px; }', '> .conn-line { }'],
  ['IC-11 the line lies on a boss\'s frame', 'src/styles/iron-hud.css', 'body:has(.is-boss-bar:not(.is-quiet)) > .conn-line { top: 208px; }', 'body:has(.is-boss-bar:not(.is-quiet)) > .conn-line { }'],
  ['IC-12 a dragged window\'s X lies under the gold', 'src/shell/window-fit.js', 'iron && hunt ? underCorner(w.offsetLeft, w.offsetWidth, hunt.corner, gap) : topEdge(iron)', 'topEdge(iron)'],
  ['IC-12 the dragged report\'s X lies under the gold', 'src/shell/window-fit.js', 'w.offsetTop - underCorner(w.offsetLeft, wide, corner, gap)', 'w.offsetTop - topEdge(true)'],
  ['IC-14 a popup is measured with what its lists gave up', 'src/shell/window-fit.js', 'let h = wholeHeight(w), over', 'let h = w.offsetHeight, over'],
  ['IC-16 every pass lifts a popup\'s height', 'src/shell/window-fit.js', 'if (was && was.shape === shapeOf(w)', 'if (false && was.shape === shapeOf(w)'],
  ['IC-16 a popup is fitted under a turning wheel', 'src/shell/window-fit.js', 'const WHEEL_MS = 600;', 'const WHEEL_MS = 0;'],
  ['IC-15 half a creature\'s frame stands out over a popup', 'src/shell/shell.js', "framesUnder(worldHud.querySelectorAll('.hi-target'), modals);", ''],
  ['IC-7 every drop on the right docks', 'src/shell/iron-place.js', 'wm.dock(id);\n    if (offDock(y, frame.offsetTop))', 'wm.dock(id);\n    if (false)'],
  ['IC-0 a board is held to one row over the dock', 'src/shell/window-fit.js', 'Math.max(LOW_PX, need + gap)', 'LOW_PX'],
  ['IC-0 a corner over the dock halves the window (audit 93)', 'src/shell/window-fit.js', 'by <= CORNER_PX && at.left - by >= gap ? by : 0', '0'],
  ['IC-3 a tab re-centres the window', 'src/shell/window-fit.js', 'pressed.has(w) ? drops.get(w) : null)', 'null)'],
];

const g = { guard: 'tests/iron-centre.mjs', green: 'every window opens centred clear of the bar and the dock, and stays in reach wherever it is dragged', pure, checks, mutants: MUTANTS, companion: {}, judges: { 'IC-0 a corner over the dock': (over) => tickerMutant(over, cornerRules), 'IC-0 a board is held': (over) => tickerMutant(over, cornerRules), 'IC-5': (over) => tickerMutant(over, turnRules), 'IC-8': (over) => tickerMutant(over, asideRules), 'IC-6 the slid bar': (over) => tickerMutant(over, slideRules) } };
process.exit(process.argv.includes('--mutate') ? await mutate(g) : await plain(g));
