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
//   IC-5  in a hunt Configure Action and the Hunt Report open under the hunt's bar, over none of it (hunting review 2026-12-23 H58: Report and Leave
//         Hunt were covered at 1366x768); Configure Action ends above the action bar, and a report longer than the screen scrolls inside it
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The new interface opens windows centred - each window at two screen sizes, and dragged past every edge
// ci-run: node tests/iron-centre.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-centre.mjs --mutate
// mutant-anchors: src/shell/iron-sizes.js src/shell/window-manager.js src/shell/window-fit.js src/styles/iron-hud.css
// ════════════════════════════════════════════════════════════════════════
import { openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { centreDocked } from '../src/shell/iron-sizes.js';
import { dropTo, floatCap, liftOf, underHead } from '../src/shell/window-fit.js';
import { createWindowManager } from '../src/shell/window-manager.js';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';

const VIEWS = [{ width: 1911, height: 936 }, { width: 1366, height: 768 }];   // the owner's screen, and the smallest drawn for
/* key, window: a board, the approved sheets, and small lists */
const WINDOWS = [['h', 'hunts'], ['g', 'skills-trade'], ['m', 'market'], ['c', 'character'], ['v', 'shop'], ['x', 'havora'], ['/', 'wiki'], ['o', 'characters'], ['n', 'friends'], ['z', 'honor']];
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const town = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const near = (a, b) => Math.abs(a - b) <= 1;

function pure() {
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
  /* in a hunt its top stops at the room's head, 100 px down: up by less, or down to it */
  const under = [underHead(400, 384, 100, 81), underHead(520, 384, 100, 81), underHead(640, 384, 100, null), underHead(300, 384, 100, 81)];
  if (JSON.stringify(under) !== '[81,24,-36,81]') bad.push('IC-5 how far a popup rises in a hunt: ' + JSON.stringify(under));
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
  return bad;
}

const LOOK = (id) => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const win = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'); if (!win) return null;
  const w = box(win), s = box(document.querySelector('.hs-shell'));
  const lap = [...document.querySelectorAll('.hi-bar, .hi-dock')].filter(seen).filter((e) => { const q = box(e); return q.l < w.r && w.l < q.r && q.t < w.b && w.t < q.b; }).map((e) => e.className);
  const t = win.querySelector('.hs-win-title').getBoundingClientRect(), x = (t.left + t.right) / 2, y = (t.top + t.bottom) / 2, at = document.elementFromPoint(x, y);
  return { w, s, lap, plate: { x, y, top: t.top, free: !!at && win.contains(at) } };
};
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
    if (runs('IC-5')) await overFight({ fails, open, shot });
  });
}

/* IC-5: over a fight, each popup against the hunt's bar and the action bar; `tall` fills the report past any screen */
const OVER = (id) => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; }, seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const win = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'), top = document.querySelector('.ht-bar.is-iron'), bar = document.querySelector('.hi-bar'), foot = win.querySelector('.hsum-foot, .ca-foot, .hs-win-body');
  return { w: box(win), top: box(top), bar: seen(bar) ? box(bar) : null, world: box(document.querySelector('.hs-shell')), foot: box(foot) };
};
async function overFight({ fails, open, shot }) {
  await Promise.all(VIEWS.map(async (viewport) => {
    const { ctx, page, errors, up } = await open({ viewport, before: iron }), size = ' at ' + viewport.width;
    if (!up) { fails.push('IC-5 CONTROL: the game did not come up' + size); await ctx.close(); return; }
    for (const [key, id, tall] of [['k', 'configure-action'], ['l', 'hunt-summary'], ['l', 'hunt-summary', true]]) {
      if (!(await openWin(page, key, id))) { fails.push('IC-5 CONTROL: ' + id + ' did not open' + size); continue; }
      if (tall) await page.addStyleTag({ content: '[data-hs-win="hunt-summary"] .hsum { min-height: 1400px; }' });
      await page.waitForTimeout(tall ? 1200 : 900);
      await shot(page, 'centre-hunt-' + id + (tall ? '-tall-' : '-') + viewport.width);
      const a = await page.evaluate(OVER, id), what = 'IC-5 ' + (tall ? 'a long ' : '') + id + size + ' ';
      if (a.w.t < a.top.b + 4) fails.push(what + 'lies over the hunt\'s bar: ' + JSON.stringify(a));
      if (a.w.b > a.world.b || (a.bar && a.w.b > a.bar.t)) fails.push(what + 'lies across the action bar or the screen\'s foot: ' + JSON.stringify(a));
      if (id === 'configure-action' && !a.bar) fails.push(what + 'hides the action bar');
    }
    if (errors.length) fails.push('IC-5 console errors' + size + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }));
}

const MUTANTS = [
  ['IC-5 a popup stands over the hunt\'s bar', 'src/shell/window-fit.js', 'const by = low ? underHead(h, w.offsetTop, head, up) : up', 'const by = up'],
  ['IC-5 a popup in a hunt is as tall as it likes', 'src/shell/window-fit.js', "const cap = head ? (stage ? room : foot) - gap - head + 'px' : '';", "const cap = '';"],
  ['IC-1 a window opens at the right edge', 'src/shell/iron-sizes.js', "{ d.right = Math.max(EDGE, d.right + by); d.centred = true; }", '{ d.centred = true; }'],
  ['IC-1 the bar shows round a board\'s foot', 'src/styles/iron-hud.css', '.hs-win[data-hs-over]:not(.is-leaving)) .hi-bar { visibility: hidden; }', '.hs-win[data-hs-over]:not(.is-leaving)) .hi-bar { visibility: visible; }'],
  ['IC-2 a window goes under the top bar', 'src/shell/iron-sizes.js', 'export const topEdge = (iron) => (iron ? EDGE : 0);', 'export const topEdge = (iron) => (iron ? -60 : 0);'],
  ['IC-4 a dragged window grows', 'src/shell/window-fit.js', 'was === undefined ? over : was === null ? Infinity : was);', 'Infinity);'],
  ['IC-3 a tab re-centres the window', 'src/shell/window-fit.js', 'pressed.has(w) ? drops.get(w) : null)', 'null)'],
];

const g = { guard: 'tests/iron-centre.mjs', green: 'every window opens centred clear of the bar and the dock, and stays in reach wherever it is dragged', pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(g) : await plain(g));
