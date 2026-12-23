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
//   IC-5  (pure) the Hunt Report takes its turn with the docked windows (review 2026-12-23 H40): the Inventory opened from it stands alone and closing it
//         brings the report back; both stay on a screen with room for both; a popup opened from the report stands over it, rises and closes with it
//   IC-6  in a hunt at 1366 x 768 (H22) Hunts is at least 540 px tall and the Inventory shows its six rows, both clear of the hunt's bar and Leave Hunt; the
//         ground's name comes back as the window closes; a drag to the side leaves the bar where it is
//   IC-7  the Inventory let go low on the right stays there against the edge (H52); let go near the dock's top, or above it, it docks
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The new interface opens windows centred - each window at two screen sizes, and dragged past every edge
// ci-run: node tests/iron-centre.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-centre.mjs --mutate
// mutant-anchors: src/shell/iron-place.js src/shell/iron-sizes.js src/shell/window-manager.js src/shell/window-fit.js src/styles/iron-hud.css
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
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const town = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const near = (a, b) => Math.abs(a - b) <= 1;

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
  return bad.concat(await turnRules());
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
  return { w: box(w), bar: box(document.querySelector('.ht-bar')), action: box(document.querySelector('.hi-bar')), name: !!box(document.querySelector('.ht-ground')), leave: !!at && leave.contains(at), form: iv ? iv.getAttribute('data-form') : null, placed: !!w && w.classList.contains('is-floating') };
};
async function inHunt({ fails, open, shot, shots, runs, viewport }) {
  const { ctx, page, errors, up } = await open({ viewport, before: iron }), size = ' at ' + viewport.width, low = viewport.height <= 800, look = (id) => page.evaluate(HUD, id);
  const still = async (id) => { let a = null, was = ''; for (let i = 0; i < 20; i++) { await page.waitForTimeout(200); a = await look(id); const now = JSON.stringify(a); if (i && now === was) break; was = now; } return a; };
  if (!up || !(await look('hunts')).leave) { fails.push('IC-6 CONTROL: no hunt on screen' + size); await ctx.close(); return; }
  const before = await look('hunts');
  for (const [key, id] of [['h', 'hunts'], ['b', 'inventory']]) {
    if (!(await openWin(page, key, id))) { fails.push('IC-6 CONTROL: ' + id + ' did not open in a hunt' + size); continue; }
    const a = await still(id);
    if (shots) await shot(page, 'hunt-' + id + '-' + viewport.width);
    if (runs('IC-6')) {
      if (!a.leave || a.w.t < a.bar.b || a.w.b > a.action.t) fails.push('IC-6 ' + id + ' lies over the hunt\'s bar or the action bar' + size + ': ' + JSON.stringify(a));
      if (a.name === low) fails.push('IC-6 the ground\'s name ' + (low ? 'keeps the room a low screen needs' : 'goes where there is room') + size);
      if (id === 'hunts' && a.w.b - a.w.t < 540) fails.push('IC-6 Hunts is ' + Math.round(a.w.b - a.w.t) + ' px tall in a hunt' + size);
      if (id === 'inventory' && a.form !== 'full') fails.push('IC-6 the Inventory shows its short form in a hunt' + size);
    }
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
    if (runs('IC-1', 'IC-2', 'IC-3', 'IC-4')) for (const viewport of VIEWS) {
      const { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: town }), size = ' at ' + viewport.width;
      const look = (id) => page.evaluate(LOOK, id);
      if (!up) { fails.push('IC-1 CONTROL: the game did not come up' + size); await ctx.close(); continue; }
      for (const [key, id] of WINDOWS) {
        if (!(await openWin(page, key, id))) { fails.push('IC-1 CONTROL: ' + id + ' did not open' + size); continue; }
        if (id === 'character') await page.waitForSelector('[data-hs-win="character"] [role="tab"]', { timeout: 8000 }).catch(() => {});
        /* measured once it stands still: a page still reading its data grows, and is placed again */
        let a = null, was = '';
        for (let i = 0; i < 20; i++) { await page.waitForTimeout(250); a = await look(id); const now = JSON.stringify(a.w); if (i && now === was) break; was = now; }
        if (shots) await shot(page, 'centre-' + id + '-' + viewport.width);
        if (runs('IC-1')) {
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
        }
        if ((id === 'hunts' || id === 'character' || id === 'shop') && runs('IC-2', 'IC-4')) for (const [to, x, y] of [['top', viewport.width / 2, -40], ['left', -200, 200], ['foot', viewport.width / 2, viewport.height + 40], ['right', viewport.width + 200, 0]]) {
          const p = (await look(id)).plate;
          await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move((p.x + x) / 2, (p.y + y) / 2, { steps: 3 }); await page.mouse.move(x, y, { steps: 3 }); await page.mouse.up();
          await page.waitForTimeout(150);
          const b = await look(id);
          if (b.w.b - b.w.t > a.w.b - a.w.t + 1 || (id !== 'hunts' && b.lap.some((x) => /hi-dock/.test(x)))) { fails.push('IC-4 ' + id + ' dragged past the ' + to + size + ' went from ' + Math.round(a.w.b - a.w.t) + ' to ' + Math.round(b.w.b - b.w.t) + ' px, under ' + JSON.stringify(b.lap)); break; }
          if (!b.plate.free || b.plate.top < b.s.t - 4) { fails.push('IC-2 ' + id + ' dragged past the ' + to + ' cannot be taken hold of again' + size + ': ' + JSON.stringify(b.plate)); break; }
        }
        await page.keyboard.press('Escape');
        await page.waitForTimeout(250);
      }
      if (errors.length) fails.push('IC-1 console errors' + size + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('IC-6', 'IC-7')) await Promise.all(VIEWS.map((viewport) => inHunt({ fails, open, shot, shots, runs, viewport })));
  });
}

const MUTANTS = [
  ['IC-1 a window opens at the right edge', 'src/shell/iron-sizes.js', "{ d.right = Math.max(EDGE, d.right + by); d.centred = true; }", '{ d.centred = true; }'],
  ['IC-1 the bar shows round a board\'s foot', 'src/styles/iron-hud.css', '.hs-win[data-hs-over]:not(.is-leaving)) .hi-bar { visibility: hidden; }', '.hs-win[data-hs-over]:not(.is-leaving)) .hi-bar { visibility: visible; }'],
  ['IC-2 a window goes under the top bar', 'src/shell/iron-sizes.js', 'export const topEdge = (iron) => (iron ? EDGE : 0);', 'export const topEdge = (iron) => (iron ? -60 : 0);'],
  ['IC-4 a dragged window grows', 'src/shell/window-fit.js', 'was === undefined ? over : was === null ? Infinity : was);', 'Infinity);'],
  ['IC-5 the Hunt Report stays under what it opens', 'src/shell/window-manager.js', "turns = (id) => !isModal(id) || isReport(id);", 'turns = (id) => !isModal(id);'],
  ['IC-5 a wide screen shows one at a time too', 'src/shell/window-manager.js', 'besides(id, x) || roomBeside(id, x)', 'besides(id, x)'],
  ['IC-5 a raised report steps to the middle', 'src/shell/iron-sizes.js', "(m.size === 'r' ? placed : placed.slice(i + 1))", 'placed.slice(i + 1)'],
  ['IC-5 a popup goes behind the window it came from', 'src/shell/window-manager.js', 'const up = [id, ...popupsOf(id)]', 'const up = [id]'],
  ['IC-5 a popup outlives the window it came from', 'src/shell/window-manager.js', 'for (const x of popupsOf(id)) if', 'for (const x of []) if'],
  ['IC-6 the hunt\'s name keeps its room on a low screen', 'src/styles/iron-hud.css', '.ht-bar.is-iron:not(.is-last) > .ht-ground { display: none; }', '.ht-bar.is-iron:not(.is-last) > .ht-ground { }'],
  ['IC-6 a dragged window gives the bar its name back', 'src/styles/iron-hud.css', "[data-hs-win=\"chat\"])) .ht-bar.is-iron:not(.is-last) > .ht-ground {", "[data-hs-win=\"chat\"], .is-floating)) .ht-bar.is-iron:not(.is-last) > .ht-ground {"],
  ['IC-7 every drop on the right docks', 'src/shell/iron-place.js', 'if (offDock(y, frame.offsetTop))', 'if (false)'],
  ['IC-3 a tab re-centres the window', 'src/shell/window-fit.js', 'pressed.has(w) ? drops.get(w) : null)', 'null)'],
];

const g = { guard: 'tests/iron-centre.mjs', green: 'every window opens centred clear of the bar and the dock, and stays in reach wherever it is dragged', pure, checks, mutants: MUTANTS, companion: {}, judges: { 'IC-5': (over) => tickerMutant(over, turnRules) } };
process.exit(process.argv.includes('--mutate') ? await mutate(g) : await plain(g));
