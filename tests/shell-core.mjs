#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/shell-core.mjs — THE WORLD SHELL'S WINDOW MANAGER AND HUD CONTRACT, IN NODE
//
//   node tests/shell-core.mjs             the tests, on the real modules
//   node tests/shell-core.mjs --selftest  every planted defect must turn a test red
//
// docs/design/WORLD_SHELL.md §2 and §4, on src/shell/window-manager.js and
// src/shell/hud.js (both pure: the host supplies size class, World size and a
// scheduler) plus the `hudLayout` residue bound in src/session/residue.js.
//   W  windows: the cap of three (oldest closes), the 60% dock, Esc (top window,
//      then the escape row), focus order, the phone's single sheet, keys
//      (B/C/K/H/L/M/Enter on the spec catalogue; ignored while typing or chorded),
//      the 120 ms close and reduced motion, float/dock, no window in the camera inset,
//      a home-bl window (Chat) floating at the bottom-left and a resizable one's size;
//      W16 GO TO (Tyler 2026-11-08, "a direct line to click from here and get to the shop"): a link's
//      goTo opens the window on its tab and holds the row it asked for until the shell finds it,
//      a closed window forgets it, a phone's sheet is replaced, an unknown window is refused
//   H  HUD: defaults per size class, show/hide (never the launchers), opacity
//      clamp, persisted per size class, Reset touches only this class, a saved
//      layout survives a reload, `when: hunt`, placement by anchor; MOVE (a drop
//      kept as corner offsets, back after a reload, on screen at every size, Put
//      back) and FOLD (kept, back after a reload) (Tyler 2026-10-25: H14, H15)
//   R  the residue: hudLayout is allowlisted, rides the put, and a forged bag
//      is bounded on the way in
//
// The selftest copies the modules to a temp tree, plants one defect per arm and
// requires the named test to fail. No ?v= on imports here (tests/**, b332).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "World shell core - mutation proof"):
//  The World shell (src/shell/*, not mounted until the cutover): the window
//  manager (cap of 3, 60% dock, Esc, focus, phone sheet, keys, motion, inset)
//  and the HUD contract (defaults, per-size-class layout, reset) on the pure
//  modules; --selftest plants 11 defects into a temp copy.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { spawnSync } from 'node:child_process';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const WM_FILE = 'src/shell/window-manager.js';
const HUD_FILE = 'src/shell/hud.js';

/* The spec's full window catalogue (§4) as a fixture: the shipped rows hold
   only what has a renderer today, and the keys are the manager's job either way. */
const SPEC_WINDOWS = [
  { id: 'bag', label: 'Bag', key: 'b', width: 400 },
  { id: 'equip', label: 'Gear', key: 'c', width: 340 },
  { id: 'skills', label: 'Skills', key: 'k', width: 400 },
  { id: 'home', label: 'Homestead', key: 'h', width: 400 },
  { id: 'bestiary', label: 'Bestiary', key: 'l', width: 440 },
  { id: 'market', label: 'Market', key: 'm', width: 440 },
  { id: 'chat', label: 'Chat', key: 'enter', width: 380 },
  { id: 'settings', label: 'Settings', key: 'escape', width: 380, escape: true },
];
const W = (o) => Object.assign({ id: 'x', label: 'X', layer: 'world', anchor: 'tl', dx: 0, dy: 0, min: [10, 10], opacity: 1, visible: true, removable: true, when: 'always', phone: {} }, o);
const SPEC_WIDGETS = [
  W({ id: 'launchers', layer: 'screen', anchor: 'tr', removable: false }),
  W({ id: 'vitals', anchor: 'bc', dy: 100, phone: { anchor: 'tl', dx: 6, dy: 62 } }),
  W({ id: 'analyzer', anchor: 'tl', dx: 12, dy: 84, when: 'hunt', phone: { visible: false } }),
  W({ id: 'chat', anchor: 'bl', dx: 12, dy: 160, visible: false }),
];

function harness(WMmod, opts) {
  const o = opts || {};
  const env = { phone: !!o.phone, width: o.width || 1440, height: 860, reduced: o.reduced !== false, timers: [] };
  const wm = WMmod.createWindowManager({
    windows: o.windows || SPEC_WINDOWS,
    isPhone: () => env.phone,
    world: () => ({ width: env.width, height: env.height }),
    reducedMotion: () => env.reduced,
    schedule: (fn, ms) => env.timers.push({ fn, ms }),
    sizeOf: o.sizeOf,
    iron: o.iron ? () => true : undefined,   // the new interface's switch (src/render/ui-skin.js): rows take their size class
    pressIn: o.pressIn, stack: () => o.stack !== false,   // the dock's own rules; W31 plays the default, one window at a time
  });
  const events = [];
  wm.subscribe((e) => events.push(e));
  const flush = () => { const t = env.timers.splice(0); t.forEach((x) => x.fn()); return t; };
  return { wm, env, events, flush };
}
const key = (k, extra) => Object.assign({ key: k, target: { tagName: 'DIV' } }, extra || {});

function memStore(initial) {
  let v = initial === undefined ? null : JSON.parse(JSON.stringify(initial));
  return { read: () => v, write: (n) => { v = JSON.parse(JSON.stringify(n)); }, peek: () => v };
}

async function runTests(mods) {
  const { WM, WS, HUD, CS, AR, AL, AH, HA, XP, WH, SW, AW, AP, SJ, SM, HSUM, AN, PT, SHELL_CSS, HUNT_CSS, PS, CK, HT, SH, CL, WO } = mods;
  const fails = [];
  const t = (id, fn) => { try { fn(); } catch (e) { fails.push(id + ': ' + e.message); } };
  /* an async rule (a read the alert centre waits on): run with the rest, judged before the verdict */
  const later = [];
  const ta = (id, fn) => { later.push(Promise.resolve().then(fn).catch((e) => { fails.push(id + ': ' + e.message); })); };
  const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg + ' — got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); };
  const ok = (c, msg) => { if (!c) throw new Error(msg); };

  /* ── W: windows ── */
  /* W44 (live audit 2026-12-07 part 2, 897 px): the HP and MP regen lines lay under the hotbar's slots 5 and 6 */
  t('W44 a narrow desktop drops the regen lines, never under a slot', () => {
    ok(/@media \(max-width: 900px\) \{ \.hb-read-r \{ display: none; \} \}/.test(HUNT_CSS), 'the 900 px rule folds the regen lines');
  });
  /* W41 (live audit 2026-12-07): the Shop stayed open and usable after walking Home */
  t('W41 going Home closes every window of a place in town, and only those', () => {
    const left = WM.leavingFor(SW, ['shop', 'bag', 'training', 'tally', 'storage'], 'home');
    eq(left, ['shop', 'training', 'tally'], 'Home closes the town places only');
    eq(WM.leavingFor(SW, ['shop', 'bag'], 'town'), [], 'Town closes nothing');
  });
  /* W42 (live audit 2026-12-07, 922x423): "Last hunt: ... / Summary" covered the heroes' name tags */
  t('W42 an ended hunt folds the phone bar to its Summary press', () => {
    ok(HT.lastHuntOnly({ ended: true }, null) && !HT.lastHuntOnly({ ended: false }, null) && !HT.lastHuntOnly({ ended: true }, { doing: 'x' }) && !HT.lastHuntOnly(null, null), 'only an ended hunt with no training folds');
    ok(/\.ht-bar\.is-last > :is\(\.ht-ground, \.ht-clock\) \{ display: none; \}/.test(HUNT_CSS), 'the phone CSS folds the ended bar');
  });
  /* W43 (live audit 2026-12-07 part 2, 897 px): Hunts ran off the World's left edge */
  t('W43 a docked window is never wider than the World less its edges', () => {
    const { wm } = harness(WM, { width: 880, windows: SW });
    wm.open('hunts');
    const p = wm.layout().find((x) => x.id === 'hunts');
    ok(p && p.width + 2 * WM.DOCK_EDGE <= 880, 'Hunts at 880 px is ' + (p && p.width) + ' px wide');
  });
  /* W40 (live audit 2026-12-07): a double-click on Hunts' Enter closed the window and its second click opened a building behind it */
  t('W40 a double-click tail never falls through a closing window', () => {
    const fake = { fns: [], addEventListener(_t, f) { this.fns.push(f); }, removeEventListener() {} };
    let now = 0, world = 0; CK.mountClickShield(fake, (t) => t === 'win', () => now);
    const click = (target, x) => { let stopped = false; fake.fns.forEach((f) => f({ target, detail: 1, clientX: x, clientY: 0, stopPropagation() { stopped = true; }, preventDefault() {} })); if (!stopped && target === 'world') world++; };
    click('win', 100); now = 200; click('world', 102);
    eq(world, 0, 'the second click of a double-click on a window must not reach the world');
    now = 2000; click('world', 102); eq(world, 1, 'a later click on the world is a tap');
  });
  t('W1 cap of three, the oldest closes', () => {
    const { wm } = harness(WM, { width: 4000 });
    ['bag', 'equip', 'skills', 'home'].forEach((id) => wm.open(id));
    eq(wm.openIds(), ['equip', 'skills', 'home'], 'a fourth window must close the oldest');
  });
  t('W2 the dock never covers more than 60% of the World', () => {
    const { wm } = harness(WM, { width: 1440 });
    wm.open('bag'); wm.open('equip');               // 400 + 8 + 340 + 12 = 760 <= 864
    eq(wm.openIds(), ['bag', 'equip'], 'two windows fit 60% of 1440');
    wm.open('market');                              // + 448 = 1208 > 864: the oldest docked goes
    eq(wm.openIds(), ['equip', 'market'], 'crossing 60% closes the oldest docked window');
  });
  t('W3 Esc closes the top window, then opens Settings', () => {
    const { wm } = harness(WM);
    wm.open('bag'); wm.open('skills');
    ok(wm.handleKey(key('Escape')), 'Esc must be consumed');
    eq(wm.openIds(), ['bag'], 'Esc closes the TOP window');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), [], 'second Esc closes the last');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), ['settings'], 'Esc with nothing open opens the escape row');
  });
  t('W3b the way into a hunt is cleared: left-open windows close, one the player dragged stays (playtest loops 3 and 4)', () => {
    const { wm } = harness(WM, { width: 4000 });
    wm.open('bag'); wm.open('skills'); wm.open('equip');
    wm.float('equip', { x: 300, y: 200 });
    wm.clearWay();
    eq(wm.openIds(), ['equip'], 'only the window the player placed is left');
    /* an Escape meant for a window that just closed itself opens no menu over the fight (playtest loop 11) */
    const now = Date.now, { wm: w2 } = harness(WM);
    try {
      w2.open('bag'); w2.clearWay();
      ok(w2.handleKey(key('Escape')), 'the Escape is consumed');
      eq(w2.openIds(), [], 'nothing opens over the new hunt');
      const at = now(); Date.now = () => at + 4000;
      w2.handleKey(key('Escape'));
      eq(w2.openIds(), ['settings'], 'later, Escape opens the escape row again');
    } finally { Date.now = now; }
  });
  t('W4 focus raises a window to the top (Esc order follows)', () => {
    const { wm } = harness(WM, { width: 4000 });
    wm.open('bag'); wm.open('equip'); wm.open('skills');
    wm.focus('bag');
    eq(wm.openIds(), ['equip', 'skills', 'bag'], 'focus moves to the top');
    const z = Object.fromEntries(wm.layout().map((p) => [p.id, p.z]));
    ok(z.bag > z.skills && z.skills > z.equip, 'z order follows focus order');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), ['equip', 'skills'], 'Esc closes the focused one');
    wm.open('equip');
    eq(wm.openIds(), ['skills', 'equip'], 'opening an open window focuses it, never closes it');
  });
  t('W5 phone: one full-height side sheet; another replaces it', () => {
    const { wm } = harness(WM, { phone: true, width: 922 });
    wm.open('bag'); wm.open('equip');
    eq(wm.openIds(), ['equip'], 'the phone shows one sheet');
    ok(wm.float('equip', { x: 10, y: 10 }) === false, 'nothing floats on the phone');
    const p = wm.layout()[0];
    ok(p.phone && p.width === null, 'the phone sheet takes its width from CSS');
  });
  t('W6 a desktop->phone switch keeps only the top window', () => {
    const { wm, env } = harness(WM, { width: 4000 });
    wm.open('bag'); wm.open('equip');
    env.phone = true; env.width = 922; wm.resize();
    eq(wm.openIds(), ['equip'], 'the phone keeps the top window only');
  });
  t('W7 shortcut keys B/C/K/H/L/M/Enter toggle their windows', () => {
    const { wm } = harness(WM, { width: 9000 });
    const want = { b: 'bag', c: 'equip', k: 'skills', h: 'home', l: 'bestiary', m: 'market', Enter: 'chat' };
    for (const [k, id] of Object.entries(want)) {
      ok(wm.handleKey(key(k)), k + ' must be consumed');
      ok(wm.openIds().includes(id), k + ' must open ' + id);
      wm.handleKey(key(k));
      ok(!wm.openIds().includes(id), k + ' again must close ' + id);
    }
    ok(wm.handleKey(key('B')), 'Shift+B (a capital) is the same key');
  });
  t('W8 keys are ignored while typing or with a modifier', () => {
    const { wm } = harness(WM);
    for (const tag of ['INPUT', 'TEXTAREA']) ok(!wm.handleKey(key('b', { target: { tagName: tag } })), tag + ' must swallow the key');
    ok(!wm.handleKey(key('b', { target: { tagName: 'INPUT', type: 'search' } })), 'a search box must swallow the key');
    ok(!wm.handleKey(key('b', { target: { tagName: 'DIV', isContentEditable: true } })), 'contenteditable');
    ok(!wm.handleKey(key('b', { ctrlKey: true })), 'Ctrl+B');
    ok(!wm.handleKey(key('Escape', { isComposing: true })), 'IME composition');
    eq(wm.openIds(), [], 'nothing opened');
    /* The one key rule (src/utils/dom.js, Tyler 10-18): only typing takes a key. A focused checkbox or
       button never does, and a select takes only its arrows. */
    ok(wm.handleKey(key('b', { target: { tagName: 'INPUT', type: 'checkbox' } })), 'a focused checkbox must not swallow B');
    ok(wm.handleKey(key('b', { target: { tagName: 'SELECT' } })), 'a focused select must not swallow B');
    wm.close('bag');
    /* Enter on a focused button presses it (audit 2026-11-13: the item menu, the drop menu and the coach card opened Chat
       instead). A button still lets the letters through, and Enter with nothing focused still opens Chat. */
    for (const target of [{ tagName: 'BUTTON' }, { tagName: 'A', href: '#' }, { tagName: 'DIV', role: 'menuitem' }, { tagName: 'INPUT', type: 'checkbox' }]) {
      ok(!wm.handleKey(key('Enter', { target })), 'Enter on a focused ' + JSON.stringify(target) + ' must press it, not open Chat');
    }
    eq(wm.openIds(), [], 'Enter on a button opened ' + wm.openIds().join());
    /* ...unless a pointer left the focus there (Tyler 2026-12-19: Enter after a press on a hero's tab) */
    const tab = { tagName: 'BUTTON' }, hw = WM.createWindowManager({ windows: wm.rows(), isPhone: () => false, world: () => ({ width: 1440, height: 860 }), reducedMotion: () => true, byHand: (el) => el === tab });
    ok(hw.handleKey(key('Enter', { target: tab })) && hw.isOpen('chat'), 'Enter on a button the mouse pressed must open Chat');
    ok(!hw.handleKey(key('Enter', { target: { tagName: 'BUTTON' } })), 'another focused button keeps its Enter');
    ok(wm.handleKey(key('b', { target: { tagName: 'BUTTON' } })), 'a focused button must not swallow B');
    wm.close('bag');
    ok(wm.handleKey(key('Enter', { target: { tagName: 'DIV' } })), 'Enter on the page must still open Chat');
    wm.close('chat');
    /* A click on Close leaves focus on it through the 120 ms slide-out: Enter then opens Chat (town-works-world WW-5, 11-14).
       The same button in a window that is still open keeps its Enter. */
    const m = harness(WM, { reduced: false });
    const inWin = (id) => ({ tagName: 'BUTTON', closest: (s) => (s === '[data-hs-win]' ? { getAttribute: () => id } : null) });
    m.wm.open('bag');
    ok(!m.wm.handleKey(key('Enter', { target: inWin('bag') })), 'Enter on a button in an open window must press it');
    m.wm.close('bag');
    ok(m.wm.layout().some((p) => p.id === 'bag' && p.leaving), 'the bag is sliding out');
    ok(m.wm.handleKey(key('Enter', { target: inWin('bag') })), 'Enter on the Close of a window sliding out must open Chat');
    ok(m.wm.openIds().includes('chat'), 'Chat opened');
    ok(!wm.handleKey(key('1')), 'digits belong to the action bar');
  });
  t('W9 close waits 120 ms for the slide-out; reduced motion does not', () => {
    const h = harness(WM, { reduced: false });
    h.wm.open('bag');
    ok(h.wm.layout()[0].entering, 'a fresh window slides in');
    h.wm.close('bag');
    eq(h.wm.openIds(), [], 'a closing window is no longer live');
    const lay = h.wm.layout();
    ok(lay.length === 1 && lay[0].leaving, 'it is still painted, leaving');
    const fired = h.flush();
    ok(fired.length === 1 && fired[0].ms === 120, 'the close timer is 120 ms');
    eq(h.wm.layout(), [], 'gone after the motion');
    const r = harness(WM, { reduced: true });
    r.wm.open('bag');
    ok(!r.wm.layout()[0].entering, 'reduced motion: no slide in');
    r.wm.close('bag');
    eq(r.wm.layout(), [], 'reduced motion: gone at once');
    eq(r.env.timers.length, 0, 'reduced motion schedules nothing');
  });
  t('W10 docked right, newer to the left; float leaves the dock; dock returns', () => {
    const { wm } = harness(WM, { width: 4000 });
    wm.open('bag'); wm.open('equip');
    const at = Object.fromEntries(wm.layout().map((p) => [p.id, p]));
    eq(at.bag.right, 12, 'the first window docks at the right edge');
    eq(at.equip.right, 12 + 400 + 8, 'a newer one docks to its left');
    wm.float('bag', { x: 100, y: 50 });
    const f = wm.layout().find((p) => p.id === 'bag');
    ok(!f.docked && f.x === 100 && f.y === 50, 'a floated window sits where it was put');
    eq(wm.layout().find((p) => p.id === 'equip').right, 12 + 400 + 8, 'a floating window leaves its slot empty: the docked one did not move');
    wm.dock('bag');
    ok(wm.layout().find((p) => p.id === 'bag').docked, 'dock() returns it');
  });
  t('W10b a modal row opens centred: never docked, never a phone sheet', () => {
    const windows = SPEC_WINDOWS.concat([{ id: 'cfg', label: 'Configure action', key: 'q', glyph: 'uiTarget', width: 560, object: 'plain', modal: true }]);
    for (const phone of [false, true]) {
      const { wm } = harness(WM, { width: 1440, windows, phone });
      wm.open('bag');
      wm.open('cfg');
      const at = Object.fromEntries(wm.layout().map((p) => [p.id, p]));
      ok(at.cfg && at.cfg.modal && !at.cfg.docked, (phone ? 'phone' : 'desktop') + ': the modal row is centred, not docked');
      ok(!!at.bag, (phone ? 'phone' : 'desktop') + ': the window under the modal stays open');
      if (phone) { ok(wm.float('cfg', { x: 5, y: 5 }) === false, 'a phone modal never moves'); continue; }
      /* Tyler 2026-10-27: the desktop modal's head drags it, held wholly inside the World (860 tall here). */
      ok(wm.float('cfg', { x: 40, y: 30, h: 400 }) === true, 'desktop: a modal is dragged by its head');
      let c = wm.layout().find((p) => p.id === 'cfg');
      ok(c.modal && !c.docked && c.x === 40 && c.y === 30, 'desktop: the dragged modal sits where it was put, still a modal');
      wm.float('cfg', { x: 5000, y: 5000, h: 400 });
      c = wm.layout().find((p) => p.id === 'cfg');
      ok(c.x === 1440 - 560 && c.y === 860 - 400, 'desktop: a modal dragged past the edge stays wholly inside the World');
      ok(!!wm.layout().find((p) => p.id === 'bag').docked, 'desktop: dragging the modal never moves the dock');
      wm.close('cfg'); wm.open('cfg');
      ok(!Number.isFinite(wm.layout().find((p) => p.id === 'cfg').x), 'desktop: a reopened modal is centred again');
    }
  });
  t('W13 slots are stable: focus, open and close never move another window; a reopen goes back', () => {
    const { wm, flush } = harness(WM, { width: 4000 });
    wm.open('bag'); wm.open('skills'); wm.open('equip');
    const rights = () => Object.fromEntries(wm.layout().filter((p) => !p.leaving).map((p) => [p.id, p.right]).sort());
    const before = rights();
    wm.focus('skills'); wm.focus('bag');
    eq(rights(), before, 'focusing a window moved the dock');
    wm.close('skills'); flush();
    eq(rights(), { bag: before.bag, equip: before.equip }, 'closing the middle window moved the others');
    wm.open('skills');
    eq(rights(), before, 'a reopened window did not go back to its own slot');
    wm.close('skills'); wm.close('bag'); flush(); wm.open('skills');
    eq(rights().skills, before.skills, 'a reopen must restore its last rect, not take the first gap');
    wm.open('bag');
    wm.close('equip'); flush(); wm.open('home');
    eq(rights().home, before.equip, 'a new window takes the first free gap');
  });
  t('W11 windows are never in the camera inset: the manager publishes none and the HUD inset ignores them', () => {
    const { wm, events } = harness(WM, { width: 1440 });
    wm.open('bag');
    ok(!('inset' in events[events.length - 1]) && typeof wm.inset === 'undefined', 'a window must not publish a camera inset (Tyler 2026-10-19: windows float over the World)');
    eq(HUD.hudInsetOf([], { width: 1000, height: 600 }, 420), { left: 0, right: 0, top: 0, bottom: 0 }, 'the HUD inset takes no window strip');
  });
  t('W12 the catalogue is validated', () => {
    const bad = [
      [{ id: 'a', label: 'A', key: 'b', width: 1 }, { id: 'b', label: 'B', key: 'b', width: 1 }],
      [{ id: 'a', label: 'A', key: '1', width: 1 }],
      [{ id: 'a', label: 'A', key: 'a', width: 1, escape: true }, { id: 'b', label: 'B', key: 'b', width: 1, escape: true }],
    ];
    for (const rows of bad) { let threw = false; try { WM.validateWindowRows(rows); } catch (e) { threw = true; } ok(threw, 'must refuse ' + JSON.stringify(rows)); }
  });

  t('W15b a window open from the start (Chat): desktop only, no slide, no caret, no pick; Esc passes it by; its key gives the caret', () => {
    const rows = [{ id: 'chat', label: 'Chat', key: 'enter', width: 400, height: 280, home: 'bl', startsOpen: 'chatOpen', typing: true },
      { id: 'bag', label: 'Bag', key: 'b', width: 400 }, { id: 'settings', label: 'Settings', key: 'escape', width: 380, escape: true }, { id: 'map', label: 'Map', key: 'm', width: 40 }];
    const make = (phone) => {
      const picks = [];
      const wm = WM.createWindowManager({ windows: rows, isPhone: () => phone, world: () => ({ width: 1440, height: 860 }), reducedMotion: () => false,
        schedule: (fn) => fn(), keep: (id, open) => picks.push(id + ':' + open), stack: () => true });
      return { wm, picks };
    };
    const { wm, picks } = make(false);
    eq(wm.openAtStart(() => false), ['chat'], 'the desktop opens Chat at start');
    const c = wm.layout().find((e) => e.id === 'chat');
    eq([c.entering, c.bottom, wm.takeCaret('chat'), picks.length], [false, WM.HOME_BOTTOM, false, 0], 'at home, no slide, no caret, no pick');
    eq(make(false).wm.openAtStart(() => true), [], 'shut by the player: nothing opens');
    eq(make(true).wm.openAtStart(() => false), [], 'the phone opens nothing at start');
    wm.handleKey(key('Enter'));
    ok(wm.isOpen('chat') && wm.takeCaret('chat'), 'Enter on the open Chat leaves it open and asks for the caret');
    wm.open('bag');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), ['chat'], 'Esc closes the bag, the top window that is not Chat');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), ['chat', 'settings'], 'Esc with only Chat open opens Settings');
    wm.close('chat');
    wm.open('chat');
    eq(picks, ['chat:false', 'chat:true'], 'the player\'s close and open are the picks the host keeps');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), ['settings'], 'Esc closes Settings or the Chat the player opened, the top one first');
    /* back in town after a hunt (start-open.js): it stands UNDER what the player has open, and takes no place of theirs */
    wm.close('settings'); wm.open('bag');
    eq([wm.openAtStart(() => false), wm.openIds()], [['chat'], ['chat', 'bag']], 'opened by itself it goes under the bag');
    const full = make(false).wm;
    full.open('bag'); full.open('settings'); full.open('chat'); full.close('chat'); full.open('map');
    eq([full.openAtStart(() => false), full.openIds()], [[], ['bag', 'settings', 'map']], 'with the most windows open already it opens none and closes none');
  });

  t('W16 a link opens its window on its tab and asks for its row', () => {
    const { wm, flush } = harness(WM, { reduced: true });
    wm.open('equip');
    ok(wm.goTo('market', { tab: 'buy', find: 'carrot_seed' }) === true, 'goTo refused a known window');
    ok(wm.isOpen('market') && wm.openIds().slice(-1)[0] === 'market', 'the window is not open on top: ' + wm.openIds());
    eq(wm.takeTab('market'), 'buy', 'its tab');
    eq(wm.wantsFind('market'), 'carrot_seed', 'the row it asked for');
    eq(wm.wantsFind('market'), 'carrot_seed', 'the wish is spent by a look');
    eq(wm.takeFind('market'), 'carrot_seed', 'the shell takes it');
    eq(wm.wantsFind('market'), null, 'a found row is asked for again');
    wm.goTo('market', { find: 'turnip_seed' });
    ok(wm.isOpen('market') && wm.wantsFind('market') === 'turnip_seed', 'an open window is not asked for a second row');
    wm.goTo('market', {});
    eq(wm.wantsFind('market'), null, 'a link with no row keeps the last link\'s wish');
    wm.goTo('market', { find: 'x' });
    wm.close('market'); flush();
    eq(wm.wantsFind('market'), null, 'a closed window still wants its row');
    ok(wm.goTo('nope', { find: 'x' }) === false && wm.wantsFind('nope') === null, 'goTo opened an unknown window');
    const phone = harness(WM, { phone: true, reduced: true });
    phone.wm.open('bag');
    phone.wm.goTo('market', { tab: 'buy' });
    eq(phone.wm.openIds(), ['market'], 'the phone keeps the sheet the link was pressed in');
  });

  /* ── W17-W21: ONE WINDOW HEADER (UX flow audit 2026-11-11, lane/b-window-header), on the shipped catalogue ── */
  t('W17 every window wears the same header: Back, title, ? when it has help or words, key, Close', () => {
    WM.validateWindowRows(SW);
    for (const row of SW) {
      const h = WH.headHtml(row, {}, false), at = (s) => h.indexOf(s);
      const back = at('data-hs-back="' + row.id + '" hidden'), title = at('class="hs-win-name">' + (row.title || row.label).replace(/'/g, '&#39;'));
      const help = at('data-hs-help="' + row.id + '"'), key = at('<kbd class="hs-key"'), close = at('data-hs-close="' + row.id + '"');
      ok(back > 0, row.id + ': no Back in its header');
      ok(title > back, row.id + ': its title is missing or stands before Back');
      ok(close > title, row.id + ': no Close after its title');
      ok((key > title && key < close) === !!row.key, row.id + ': its key hint ' + (row.key ? 'is missing' : 'shows with no key'));
      /* the dead "O" (Tyler 2026-12-20): the key is a keycap that says what it is on hover, never a button with no action */
      if (row.key) ok(h.includes('<kbd class="hs-key" title="Shortcut: '), row.id + ': its key chip has no tooltip saying it is a shortcut');
      const asks = !!(row.help || WH.wordsHtml(row));   // a help line or the window's glossary words (src/data/glossary.js)
      ok((help > title && help < close) === asks, row.id + ': its ? ' + (asks ? 'is missing' : 'shows with nothing to fold'));
      if (row.help) {
        ok(WH.helpLine(row, false).length > 20 && h.includes('class="hs-win-help" hidden'), row.id + ': its help line is empty or not folded under the band');
        ok(!/Shortcut: /.test(WH.helpLine(row, true)) && (!row.key || /Shortcut: /.test(WH.helpLine(row, false))), row.id + ': the shortcut label follows the keyboard');
      }
    }
    eq(SW.filter((r) => r.help).map((r) => r.id).sort(), ['configure-action', 'hunt-prep', 'hunts', 'inventory', 'shop', 'skills-trade', 'storage', 'talents', 'wiki'], 'the windows with a help line');
    for (const bad of [[{ id: 'a', label: 'A', key: 'a', width: 1, beside: ['nope'] }], [{ id: 'a', label: 'A', key: 'a', width: 1, beside: ['a'] }],
      [{ id: 'a', label: 'A', key: 'a', width: 1, pageOf: ['a'], launcher: false }], [{ id: 'a', label: 'A', key: 'a', width: 1, over: true, modal: true, launcher: false }],
      [{ id: 'a', label: 'A', key: 'a', width: 1, rise: true, modal: true, launcher: false }], [{ id: 'a', label: 'A', key: 'a', width: 1, rise: 'yes' }]]) {
      let threw = false; try { WM.validateWindowRows(bad); } catch (e) { threw = true; } ok(threw, 'must refuse ' + JSON.stringify(bad));
    }
    /* RISE (Coordinator review 2026-11-17, Hunt prep at 1518x845): a docked window rises over the bar on a short World only; a row with rise
       does whenever its content needs more than the dock leaves, and never when it fits */
    eq([WM.overBar(526, 575), WM.overBar(526, 575, true), WM.overBar(526, 500, true), WM.overBar(440, 575), WM.overBar(Infinity, 575, true)], [false, true, false, true, false], 'who rises over the bar');
    /* + the away card (UI audit 2026-11-18 #2); + the Burning Tower (audit 2026-11-18 A5: its column took a Before entering box, and the rules hid
       under its foot; at 1440x900 it still needs 734 px against 558). The hunt summary no longer rises on a tall World (v0.2.141 gate: at 1440x900 it
       lay over the action bar with room above it): it leads with the result and keeps its presses in a sticky foot, and on a short World
       (DOCK_ROOM_PX) every window rises anyway, which is where the end card opened at 404 px of its 1,194 */
    eq(SW.filter((r) => r.rise).map((r) => r.id), ['hunt-ready', 'hunt-prep'], 'the windows that rise over the bar whenever they need it');
  });
  /* With Back, ?, key and Close the band's controls leave a 380 window's title 133 px. Cinzel at .12em set "Gathering and crafting" on THREE
     lines there (v0.2.124); at .04em it takes two (measured 1280, 1440). Widening instead breaks the Party pairing (W18). Two lines, never three. */
  t('W22 a long window name keeps to two lines with Back showing: under 420 px the name sets at .04em or tighter', () => {
    const m = /\.hs-win-head:has\(> \.hs-back:not\(\[hidden\]\)\) > \.hs-win-title \{[^}]*letter-spacing:\s*([\d.]+)em/.exec(SHELL_CSS);
    const ls = m ? Number(m[1]) : 0.12;
    for (const row of SW) {
      const name = row.title || row.label;
      if (name.length > 14 && row.width < 420) ok(ls <= 0.04, row.id + ': "' + name + '" at ' + row.width + ' px sets at ' + ls + 'em beside Back and wraps to three lines');
    }
  });
  t('W18 the coexistence table: the bag beside Storage, the Shop and Character at 1440; Hunts lies over the dock', () => {
    for (const other of ['storage', 'shop', 'character']) {
      const { wm } = harness(WM, { windows: SW, width: 1440 });
      wm.open('inventory'); wm.open(other);
      eq(wm.openIds(), ['inventory', other], 'the bag and ' + other + ' stay open together at 1440');
      const L = wm.layout(), a = L.find((p) => p.id === 'inventory'), b = L.find((p) => p.id === other);
      ok(a.right + a.width + WM.DOCK_GAP <= b.right || b.right + b.width + WM.DOCK_GAP <= a.right, other + ' and the bag overlap');
    }
    const lone = harness(WM, { windows: SW, width: 1440 });
    lone.wm.open('character'); lone.wm.open('storage');
    eq(lone.wm.openIds(), ['storage'], 'two windows the table does not pair still share only 60% of the dock');
    const over = harness(WM, { windows: SW, width: 1440 });
    over.wm.open('hunt-party'); over.wm.open('skills-trade');
    const before = Object.fromEntries(over.wm.layout().map((p) => [p.id, p.right]));
    over.wm.open('hunts');
    eq(over.wm.openIds(), ['hunt-party', 'skills-trade', 'hunts'], 'Hunts closed the windows under it');
    const L = over.wm.layout();
    ok(L.find((p) => p.id === 'hunts').top, 'Hunts is not on top');
    for (const id of ['hunt-party', 'skills-trade']) eq(L.find((p) => p.id === id).right, before[id], id + ' moved under Hunts');
    over.wm.open('friends');
    ok(over.wm.isOpen('hunts') && over.wm.isOpen('friends'), 'a window opened over Hunts made room by closing Hunts: ' + over.wm.openIds());
  });
  /* ── W45: ONE RULE FOR A SECOND WINDOW under ?ui=iron (owner 2026-12-21: S, M and L, only a map or a board is L; play-test 2026-12-21 P1-1:
     Character opened on top of Talents, Talents' Build tab took the whole World) ── */
  t('W45 under the switch a second window opens beside the first or takes its place, never on top; only an L lies over the dock', () => {
    const box = (p, w) => (p.docked ? [w - p.right - p.width, w - p.right] : [p.x, p.x + p.width]);
    const crosses = (a, b) => a[0] < b[1] && b[0] < a[1];
    const sized = SW.filter((r) => r.size && !r.modal && !r.home && !r.pageOf && !r.resizable).map((r) => r.id);
    for (const width of [1920, 1366]) for (const a of sized) for (const b of sized) {
      if (a === b) continue;
      const { wm } = harness(WM, { windows: SW, width, iron: true });
      wm.open(a); wm.open(b);
      const L = wm.layout().filter((p) => !p.leaving), nb = L.find((p) => p.id === b);
      ok(nb && nb.top, width + ': ' + b + ' opened after ' + a + ' is not open on top');
      if (nb.size === 'l') { ok(wm.isOpen(a), width + ': the L ' + b + ' closed ' + a + ' under it'); continue; }
      for (const p of L) if (p.id !== b) ok(!crosses(box(nb, width), box(p, width)), width + ': ' + b + ' opened on top of ' + p.id);
    }
    /* Talents is the L map (owner 2026-12-22): it lies over the dock and closes nothing, and a window opened over the map closes it */
    const tl = harness(WM, { windows: SW, width: 1920, iron: true });
    tl.wm.open('character');
    tl.wm.from('character', () => tl.wm.open('talents'));
    const t1 = tl.wm.layout().find((p) => p.id === 'talents');
    eq([t1.size, t1.width], ['l', 1104], 'Talents draws at L, at its own width');
    ok(tl.wm.isOpen('character') && t1.top, 'Talents (L) closed Character under it: ' + tl.wm.openIds());
    tl.wm.open('inventory');
    ok(!tl.wm.isOpen('talents') && tl.wm.isOpen('inventory'), 'a window opened over the map lay on it: ' + tl.wm.openIds());
    const hu = harness(WM, { windows: SW, width: 1920, iron: true });
    hu.wm.open('inventory'); hu.wm.open('hunts');
    ok(hu.wm.isOpen('inventory') && hu.wm.layout().find((p) => p.id === 'hunts').top, 'Hunts (L) lies over the dock and closes nothing');
    hu.wm.toggle('inventory');
    ok(hu.wm.isOpen('inventory') && !hu.wm.isOpen('hunts'), 'the bag raised over the map lay on it: ' + hu.wm.openIds());
    hu.wm.from('inventory', () => hu.wm.open('hunts'));
    hu.wm.from('hunts', () => hu.wm.open('hunt-party'));
    ok(!hu.wm.isOpen('hunts') && hu.wm.back('hunt-party') && hu.wm.isOpen('hunts'), 'Party opened from Hunts takes its place, and Back returns to it');
    /* ...and Esc brings a map or a board back that gave way to a press inside it; one that gave way to a key or an icon stays shut (logic audit 2026-12-27) */
    const esc = harness(WM, { windows: SW, width: 1920, iron: true, stack: false });
    esc.wm.open('shop'); esc.wm.toggle('inventory');
    ok(!esc.wm.isOpen('shop') && esc.wm.dismiss('inventory') && !esc.wm.openIds().length, 'Esc after the Inventory over the Shop leaves ' + esc.wm.openIds());
    esc.wm.open('characters');
    esc.wm.from('characters', () => esc.wm.open('character'));
    ok(!esc.wm.isOpen('characters') && esc.wm.dismiss('character') && esc.wm.isOpen('characters'), 'Esc after View Character leaves ' + esc.wm.openIds());
    /* the switch off keeps today's: Talents lies over the dock and a window opened after it stands on it */
    const off = harness(WM, { windows: SW, width: 1920 });
    off.wm.open('talents'); off.wm.open('character');
    eq(off.wm.openIds(), ['talents', 'character'], 'with the switch off Talents and Character stay open as today');
  });
  t('W46 one press is one paint (2026-12-24: a window that took another\'s place painted the whole HUD twice)', () => {
    const { wm, events } = harness(WM, { windows: SW, width: 2560, stack: false });
    wm.open('character');
    const at = events.length;
    wm.from('character', () => wm.open('skills-trade'));
    eq([events.length - at, events[events.length - 1].open], [1, ['skills-trade']], 'a window taking another\'s place is told once, when both are done');
    wm.dismiss('skills-trade');
    eq([events.length - at, events[events.length - 1].open], [2, ['character']], 'a window shut, and the one it replaced back, is told once');
  });
  t('L1 a looping ornament is stepped in the pictures it has, a quick or stepless one left alone (2026-12-24: seven were most of a hunt\'s styling)', () => {
    const f = (...e) => e.map((easing, i) => ({ easing, computedOffset: i / (e.length - 1) })), loop = (duration, o) => Object.assign({ iterations: Infinity, easing: 'linear', duration }, o), n = CL.stepsOf;
    eq([n(loop(1500), f('steps(12)', 'linear')), n(loop(1200), f('steps(1)', 'steps(1)', 'steps(1)')), n(loop(23000), f('ease-in-out', 'ease-in-out', 'ease-in-out'))], [12, 2, 230], 'the hearth, the ring and a slow glow');
    eq([n(loop(900), f('ease-in-out', 'linear')), n(loop(5000), f('steps(8, jump-none)', 'linear')), n(loop(5000, { iterations: 1 }), f('linear', 'linear')), n(loop(5000, { easing: 'steps(3)' }), f('linear', 'linear'))], [0, 0, 0, 0],
      'a quick fade, steps of another kind, one play and one already stepped');
    const heard = {}, anim = (name) => { const a = { animationName: name, effect: { getTiming: () => loop(4000, { easing: a.easing || 'linear' }), getKeyframes: () => f('ease', 'ease'), updateTiming: (t) => { a.easing = t.easing; } } }; return a; };
    const early = anim('glow'), late = anim('coal'), other = anim('glow');
    const off = CL.calmLoops({ getAnimations: () => [early], addEventListener: (k, fn) => { heard[k] = fn; }, removeEventListener: (k) => { delete heard[k]; } });
    heard.animationstart({ animationName: 'coal', target: { getAnimations: () => [late, other] } });
    eq([early.easing, late.easing, other.easing], ['steps(40)', 'steps(40)', undefined], 'one running at the start, one that starts, and only that one');
    off();
    eq(Object.keys(heard), [], 'the shell let go listens no more');
  });
  t('L2 a closed window\'s page-wide listener goes as the next is built, with no event heard (2026-12-24: each closed Wiki stayed in memory)', () => {
    const on = new Set(), said = [], target = { addEventListener: (_k, fn) => on.add(fn), removeEventListener: (_k, fn) => on.delete(fn) }, a = { isConnected: true }, b = { isConnected: true };
    WO.whileOpen(a, target, 'keydown', () => said.push('a'));
    WO.whileOpen(b, target, 'keydown', () => said.push('b'));
    for (const fn of on) fn({});
    eq([on.size, said], [2, ['a', 'b']], 'two open windows both hear');
    a.isConnected = b.isConnected = false;
    WO.whileOpen({ isConnected: true }, target, 'keydown', () => said.push('c'));
    eq(on.size, 1, 'listeners left with two windows closed and one open');
  });
  t('H-FOLD the fold width is read off the page once (2026-12-24: a style read a widget, in the middle of each paint)', () => {
    let reads = 0;
    const doc = { documentElement: { hasAttribute: () => false, getAttribute: () => null, setAttribute() {}, removeAttribute() {}, dataset: {} } };
    const host = { document: doc, innerWidth: 1100, innerHeight: 800, getComputedStyle: () => { reads++; return { getPropertyValue: () => '1280px' }; } };
    const hud = SH.createShellHud({ host, opts: { character: null }, wm: { isOpen: () => false }, phoneMq: { matches: false } });
    const folded = () => hud.rows().map((r) => hud.layoutOf(r.id).folded === true);
    ok(folded().includes(true), 'no widget starts folded under the fold width');
    folded();
    eq(reads, 1, 'style reads for two passes over the widgets');
    host.innerWidth = 1500;
    ok(!hud.layoutOf('analyzer').folded, 'a wider window opens the analyzer again');
  });
  t('W31 one window at a time (Tyler 2026-12-20: "opening windows is cluttering"): a new window takes the place of the open one, a beside pair stays, Chat and pop-ups are never closed, Back returns', () => {
    const { wm } = harness(WM, { windows: SW, width: 2560, stack: false });
    wm.open('character'); wm.open('skills-trade');
    eq(wm.openIds(), ['skills-trade'], 'two windows the table does not pair stayed open together on a screen with room for both');
    wm.open('inventory'); wm.open('storage');
    eq(wm.openIds(), ['inventory', 'storage'], 'the bag and Storage are a pair');
    wm.open('shop');
    eq(wm.openIds(), ['inventory', 'shop'], 'the Shop takes Storage\'s place beside the bag');
    wm.open('character');
    eq(wm.openIds(), ['inventory', 'character'], 'Character takes the Shop\'s place beside the bag');
    wm.open('inspect');
    eq(wm.openIds(), ['character', 'inspect'], 'Inspect pairs with Character, and the bag leaves (one partner at most)');
    wm.open('hunts');
    eq(wm.openIds(), ['hunts'], 'Hunts lay over windows the table does not pair with it');
    wm.open('chat'); wm.open('away');
    eq(wm.openIds(), ['hunts', 'chat', 'away'], 'Chat or a pop-up closed the window under it');
    wm.close('away'); wm.open('wiki');
    eq(wm.openIds(), ['chat', 'wiki'], 'Chat is part of the screen: a new window never closes it');
    wm.close('wiki');
    wm.open('hunts');
    wm.from('hunts', () => wm.goTo('shop', { tab: 'services' }));
    eq(wm.openIds(), ['chat', 'shop'], 'a window opened from inside Hunts takes its place');
    ok(wm.back('shop') && wm.openIds().join() === 'chat,hunts', 'Back from the Shop did not bring Hunts back: ' + wm.openIds());
    const many = harness(WM, { windows: SW, width: 2560 });
    many.wm.open('character'); many.wm.open('skills-trade');
    eq(many.wm.openIds(), ['character', 'skills-trade'], 'the switch Keep several windows open leaves the dock its own rules');
  });
  t('W31b a window opened by its key or icon just closes, one opened from inside another returns to it (logic audit 2026-12-27: four windows looked at took four presses to clear)', () => {
    const { wm } = harness(WM, { windows: SW, width: 2560, stack: false });
    wm.open('character'); wm.open('hunts');
    eq(wm.openIds(), ['hunts'], 'Hunts did not take Character\'s place');
    ok(wm.handleKey(key('Escape')), 'Esc on Hunts did nothing');
    eq(wm.openIds(), [], 'Esc on Hunts brought Character back');
    wm.open('character'); wm.open('wiki'); wm.dismiss('wiki');
    eq(wm.openIds(), [], 'the X on the Book brought Character back');
    wm.open('character'); wm.open('hunts'); wm.toggle('hunts');
    eq(wm.openIds(), [], 'the key again on Hunts brought Character back');
    wm.open('character'); wm.open('hunts'); wm.from('hunts', () => wm.open('wiki'));
    eq(wm.openIds(), ['wiki'], 'the Book opened inside Hunts did not take its place');
    ok(wm.comesBack('hunts') && !wm.comesBack('character'), 'only Hunts is under the Book');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), ['hunts'], 'Esc on the Book opened inside Hunts did not return to Hunts');
    wm.handleKey(key('Escape'));
    eq(wm.openIds(), [], 'Esc on Hunts brought Character back after a step inside');
    wm.open('hunts'); wm.open('hunt-summary'); wm.dismiss('hunt-summary');
    eq(wm.openIds(), ['hunts'], 'the Hunt Report the game opened did not give Hunts back');
    wm.toggle('hunt-summary'); wm.dismiss('hunt-summary');
    eq(wm.openIds(), [], 'the Hunt Report opened by its key brought Hunts back');
    wm.open('inventory'); wm.open('character'); wm.from('character', () => wm.open('wiki')); wm.dismiss('wiki');
    eq(wm.openIds(), ['inventory', 'character'], 'shutting the Book opened inside Character did not bring back the pair it stood in');
    wm.from('character', () => wm.open('hunts')); wm.clearWay();
    eq(wm.openIds(), [], 'the way into a hunt brought a replaced window back over the fight');
    let menu = null;   // the window whose menu answers a press (windows/float-menu.js): Report, from a friend's Actions
    const m = harness(WM, { windows: SW, width: 2560, stack: false, pressIn: () => menu }).wm;
    m.open('friends'); menu = 'friends'; m.open('report-player'); menu = null; m.dismiss('report-player');
    eq(m.openIds(), ['friends'], 'Report Player, opened from the menu in Friends, did not return to Friends');
  });
  t('W19 Back returns to the window a press came from, along the chain', () => {
    const { wm } = harness(WM, { windows: SW, width: 1440 });
    wm.open('shop');
    eq(wm.backTo('shop'), null, 'a window opened by its key has nowhere to go back to');
    ok(wm.back('shop') === false && wm.isOpen('shop'), 'Back on a window opened by its key did something');
    wm.close('shop');
    wm.open('hunts');
    wm.from('hunts', () => wm.goTo('shop', { tab: 'services' }));
    eq(wm.backTo('shop'), 'hunts', 'the Shop does not know it came from Hunts');
    wm.from('shop', () => wm.open('inventory'));
    eq(wm.backTo('inventory'), 'shop', 'the bag does not know it came from the Shop');
    ok(wm.back('inventory'), 'Back from the bag refused');
    ok(!wm.isOpen('inventory') && wm.openIds().slice(-1)[0] === 'shop', 'Back from the bag did not return to the Shop: ' + wm.openIds());
    ok(wm.back('shop') && !wm.isOpen('shop') && wm.openIds().slice(-1)[0] === 'hunts', 'Back from the Shop did not return to Hunts: ' + wm.openIds());
    const phone = harness(WM, { windows: SW, phone: true, width: 922 });
    phone.wm.open('hunts');
    phone.wm.from('hunts', () => phone.wm.open('storage'));
    eq(phone.wm.openIds(), ['storage'], 'the phone keeps one sheet');
    phone.wm.back('storage');
    eq(phone.wm.openIds(), ['hunts'], 'the phone\'s Back did not bring the sheet it came from');
    phone.wm.from('hunts', () => phone.wm.open('shop'));
    phone.wm.from('shop', () => phone.wm.open('inventory'));
    phone.wm.back('inventory');
    eq([phone.wm.openIds(), phone.wm.backTo('shop')], [['shop'], 'hunts'], 'a sheet brought back forgot where it came from');
    phone.wm.back('shop');
    eq(phone.wm.openIds(), ['hunts'], 'the phone\'s chain of Backs broke');
  });
  t('W20 a window opened from its host is a page of it, with Back, never a second window', () => {
    const { wm, flush } = harness(WM, { windows: SW, width: 1440 });
    wm.open('hunts');
    wm.from('hunts', () => wm.goTo('monster', { tab: 'gray_wolf' }));
    eq(wm.pageIn('hunts'), 'monster', 'Monster facts is not a page of Hunts');
    eq(wm.layout().map((p) => p.id), ['hunts'], 'Monster facts opened a second window');
    ok(wm.isOpen('monster') && wm.openIds().includes('monster'), 'a page is not open to the shell');
    eq(wm.backTo('hunts'), 'hunts', 'the page has no way back');
    wm.back('hunts');
    ok(wm.pageIn('hunts') === null && wm.isOpen('hunts'), 'Back did not return to Hunts\' own page');
    wm.from('hunts', () => wm.goTo('monster', { tab: 'gray_wolf' }));
    wm.handleKey(key('Escape'));
    ok(wm.pageIn('hunts') === null && wm.isOpen('hunts'), 'Esc on a page closed its host');
    wm.from('hunts', () => wm.goTo('monster', { tab: 'gray_wolf' }));
    wm.from('hunts', () => wm.goTo('hunts', { tab: 'thicket' }));
    eq(wm.pageIn('hunts'), null, 'a link to the host\'s own page left the page over it');
    wm.from('hunts', () => wm.goTo('monster', { tab: 'gray_wolf' }));
    wm.close('hunts'); flush();
    ok(!wm.isOpen('monster'), 'closing the host left its page open');
    wm.open('hunts');
    eq(wm.pageIn('hunts'), null, 'Hunts reopened on the page it was closed with');
    wm.close('hunts'); flush();
    wm.open('monster');
    eq(wm.layout().map((p) => p.id), ['monster'], 'opened from anywhere else it is a window of its own');
    wm.close('monster'); flush();
    wm.open('hunt-prep');
    wm.from('hunt-prep', () => wm.open('configure-action'));
    eq([wm.pageIn('hunt-prep'), wm.layout().map((p) => p.id)], ['configure-action', ['hunt-prep']], 'Configure action is not a page of Hunt prep');
    wm.close('configure-action');
    ok(wm.pageIn('hunt-prep') === null && wm.isOpen('hunt-prep'), 'closing the page closed Hunt prep');
  });
  t('W21 one gold plate per window: a confirmation, then the window\'s own, then the coach\'s', () => {
    const g = (zone, shown = true) => ({ zone, shown });
    eq(WH.pickGold([g('body'), g('body')]), 0, 'two of the window\'s own: the first');
    eq(WH.pickGold([g('coach'), g('body')]), 1, 'the coach took the window\'s gold');
    eq(WH.pickGold([g('body'), g('coach'), g('confirm')]), 2, 'a pending confirmation is not the gold');
    eq(WH.pickGold([g('confirm', false), g('body', false), g('coach')]), 2, 'a hidden plate kept the gold');
    eq(WH.pickGold([g('body', false)]), -1, 'nothing shows, nothing is gold');
  });

  /* ── H: the HUD contract ── */
  const hudOf = (store, cls, hunt) => HUD.createHud({ widgets: SPEC_WIDGETS, sizeClass: () => cls.v, store, inHunt: () => !!(hunt && hunt.v) });
  t('H1 defaults per size class come from the row and its phone block', () => {
    const cls = { v: 'desktop' };
    const hud = hudOf(memStore(), cls);
    eq(hud.layoutOf('vitals'), { anchor: 'bc', dx: 0, dy: 100, opacity: 1, visible: true, folded: false }, 'desktop defaults');
    cls.v = 'phone'; hud.reload();
    eq(hud.layoutOf('vitals'), { anchor: 'tl', dx: 6, dy: 62, opacity: 1, visible: true, folded: false }, 'phone overrides');
    eq(hud.layoutOf('analyzer').visible, false, 'phone visible:false');
    ok(!hud.isShown('chat'), 'a default-hidden widget starts hidden');
  });
  t('H2 show/hide and opacity persist per size class', () => {
    const store = memStore();
    const cls = { v: 'desktop' };
    const hud = hudOf(store, cls);
    ok(hud.setVisible('vitals', false), 'vitals can hide');
    ok(hud.setOpacity('analyzer', 0.1), 'opacity accepts a number');
    eq(hud.layoutOf('analyzer').opacity, 0.4, 'opacity is clamped to 40%');
    hud.setOpacity('analyzer', 3);
    eq(hud.layoutOf('analyzer').opacity, 1, 'and to 100%');
    hud.setOpacity('analyzer', 0.7);
    eq(store.peek(), { desktop: { vitals: { visible: false }, analyzer: { opacity: 0.7 } } }, 'only the changes are saved, under desktop');
    cls.v = 'phone'; hud.reload();
    ok(hud.layoutOf('vitals').visible, 'the phone layout is untouched by the desktop one');
    hud.setVisible('chat', true);
    eq(Object.keys(store.peek()).sort(), ['desktop', 'phone'], 'each class saved under its own key');
    const again = hudOf(store, { v: 'desktop' });
    ok(!again.layoutOf('vitals').visible && again.layoutOf('analyzer').opacity === 0.7, 'a reload reads the saved desktop layout');
  });
  t('H3 the launchers can never be hidden', () => {
    const store = memStore({ desktop: { launchers: { visible: false } } });
    const hud = hudOf(store, { v: 'desktop' });
    ok(hud.layoutOf('launchers').visible, 'a saved hide is ignored');
    ok(hud.setVisible('launchers', false) === false && hud.isShown('launchers'), 'setVisible refuses');
  });
  t('H4 Reset layout restores defaults for this class only', () => {
    const store = memStore({ desktop: { vitals: { visible: false } }, phone: { vitals: { opacity: 0.5 } } });
    const hud = hudOf(store, { v: 'desktop' });
    ok(!hud.layoutOf('vitals').visible, 'starts from the saved layout');
    hud.reset();
    ok(hud.layoutOf('vitals').visible, 'reset restores the default');
    eq(store.peek(), { phone: { vitals: { opacity: 0.5 } } }, 'the phone layout survives a desktop reset');
  });
  t('H5 a garbage saved layout falls back to defaults', () => {
    const store = memStore({ desktop: { vitals: { anchor: 'zz', dx: 'x', opacity: 'a', visible: 1, folded: 'yes' } } });
    eq(hudOf(store, { v: 'desktop' }).layoutOf('vitals'), { anchor: 'bc', dx: 0, dy: 100, opacity: 1, visible: true, folded: false }, 'nothing malformed lands');
  });
  t('H6 hunt widgets show only in a hunt', () => {
    const hunt = { v: false };
    const hud = hudOf(memStore(), { v: 'desktop' }, hunt);
    ok(!hud.isShown('analyzer'), 'no analyzer in town');
    hunt.v = true;
    ok(hud.isShown('analyzer'), 'the analyzer in a hunt');
  });
  t('H7 placement honours anchor and offsets, and never leaves the box', () => {
    const box = { width: 1000, height: 600 }, size = { width: 200, height: 50 };
    eq(HUD.placeWidget({ anchor: 'tl', dx: 12, dy: 12 }, box, size), { left: 12, top: 12 }, 'tl');
    eq(HUD.placeWidget({ anchor: 'br', dx: 12, dy: 12 }, box, size), { left: 788, top: 538 }, 'br');
    eq(HUD.placeWidget({ anchor: 'bc', dx: 0, dy: 100 }, box, size), { left: 400, top: 450 }, 'bc');
    eq(HUD.placeWidget({ anchor: 'mc', dx: 0, dy: 0 }, box, size), { left: 400, top: 275 }, 'mc');
    eq(HUD.placeWidget({ anchor: 'tc', dx: 0, dy: 0 }, { width: 150, height: 600 }, size), { left: 0, top: 0 }, 'too wide pins left');
  });
  t('H9 a docked bottom bar of height h moves the World inset by h ', () => {
    const box = { width: 1000, height: 600 };
    const bar = (h) => ({ anchor: 'bc', rect: { left: 300, top: 600 - 8 - h, width: 400, height: h } });
    const a = HUD.hudInsetOf([bar(82)], box, 0), b = HUD.hudInsetOf([bar(122)], box, 0);
    eq(a.bottom, 90, 'the bar and its 8 px offset are covered');
    eq(b.bottom - a.bottom, 40, 'a 40 px taller bar moves the inset by 40');
    eq(HUD.hudInsetOf([], box, 0), { left: 0, right: 0, top: 0, bottom: 0 }, 'no widget, no inset');
    const all = HUD.hudInsetOf([bar(82), { anchor: 'tc', rect: { left: 400, top: 8, width: 200, height: 40 } },
      { anchor: 'tl', rect: { left: 12, top: 12, width: 250, height: 200 } }, { anchor: 'tr', rect: { left: 700, top: 12, width: 260, height: 300 } }], box);
    eq(all, { left: 262, right: 300, top: 48, bottom: 90 }, 'top bar, party, analyzer');
    /* The phone (922x381 World): the hunt bar is anchored top-right but is a bar, and the party panel the
       action bar pushed below it is off the World; the camera framed the hero in a 144 px strip. */
    const phone = HUD.hudInsetOf([{ anchor: 'bc', rect: { left: 45, top: 279, width: 832, height: 91 } },
      { anchor: 'tr', rect: { left: 388, top: 4, width: 530, height: 42 } }, { anchor: 'tl', rect: { left: 4, top: 382, width: 240, height: 388 } }], { width: 922, height: 381 });
    eq(phone, { left: 0, right: 0, top: 46, bottom: 102 }, 'a top-corner bar covers the top; a panel off the World covers nothing');
  });
  t('H10 a centred widget never overlaps an edge widget: it moves along its row, else they step below it', () => {
    const party = { left: 12, top: 12, width: 258, height: 250 }, an = { left: 720, top: 12, width: 285, height: 550 };
    const over = (a, q) => a.left < q.left + q.width && a.left + a.width > q.left && a.top < q.top + q.height && a.top + a.height > q.top;
    /* room in the row: it slides clear, nothing is pushed */
    let r = { left: 400, top: 8, width: 300, height: 40 };
    let at = HUD.clearOfEdges(r, [party, an], 1200, 12);
    ok(!at.push.length && !over(Object.assign({}, r, { left: at.left }), party) && !over(Object.assign({}, r, { left: at.left }), an), 'a bar with room must slide clear: ' + JSON.stringify(at));
    /* 1440x900 with a window docked (Tyler 10-19): no left clears both; the one it still hits steps below it */
    r = { left: 280, top: 8, width: 450, height: 40 };
    at = HUD.clearOfEdges(r, [party, an], 1010, 12);
    const placed = Object.assign({}, r, { left: at.left });
    const moved = [party, an].map((q, i) => { const p = at.push.find((x) => x.i === i); return p ? Object.assign({}, q, { top: p.top }) : q; });
    ok(moved.every((q) => !over(placed, q)), 'the bar still overlaps an edge widget: ' + JSON.stringify(at));
    eq(at.push.map((p) => p.i), [1], 'only the analyzer (the one nearest the centre spot) steps down');
    /* a widget the player moved (pinned) is in no bar's row: the bar never slides for it and never pushes it */
    const pinned = HUD.clearOfEdges(r, [party, Object.assign({ pinned: true }, an)], 1010, 12);
    ok(!pinned.push.some((p) => p.i === 1), 'a moved widget must never be pushed: ' + JSON.stringify(pinned));
    const bar = { left: 700, top: 8, width: 300, height: 40 };
    eq(HUD.clearOfEdges(bar, [party, Object.assign({ pinned: true }, an)], 1440, 12), { left: 700, push: [] }, 'the bar must not slide away from a moved widget');
  });
  t('H11c squeezed beside a sheet the ground name takes its own line whole, never an ellipsis (QA pass 4: "The S..." at 922x423)', () => {
    const rule = (HUNT_CSS.match(/\.app \.hs-widget\.is-squeezed \.ht-bar \.ht-name \{([^}]*)\}/) || [])[1] || '';
    ok(/white-space: normal/.test(rule) && /text-overflow: clip/.test(rule) && /flex: 1 0 100%/.test(rule), 'the squeezed name rule reads ' + JSON.stringify(rule));
  });
  t('PS1 the presence strip counts the viewer own party on its ground (QA pass 4: a joiner read "No other party" beside its own)', () => {
    const P = '00000000-0000-4000-8000-000000000001';
    const cs = (hunt, out = true) => ({ read: (k) => (k === 'party' ? { id: P, hunt, self_seat: 1, leader_seat: 0, members: [{ unit: 'a', seat: 0, name: 'Ann', hunting: out }, { unit: 'b', seat: 1, name: 'Bo', hunting: false }] } : undefined) });
    /* QA pass 10 F12: the server keeps a party's last ground between hunts; with every seat home its party is at no ground */
    ok(PS.ownPartyAt(cs('sewer', false), 'sewer') === false, 'a party all home still reads as at its last ground');
    ok(PS.ownPartyAt(cs('sewer'), 'sewer') === true && PS.ownPartyAt(cs('mill_cellar'), 'sewer') === false && PS.ownPartyAt({ read: () => undefined }, 'sewer') === false, 'own party read');
    const there = { total: 2, parties: [{ name: 'Ann', size: 2 }, { name: 'Zed', size: 1 }] };
    eq([PS.othersOf(there, cs('sewer'), true).total, PS.othersOf(there, cs('sewer'), true).parties.map((p) => p.name), PS.othersOf(there, cs('sewer'), false).total], [1, ['Zed'], 2],
      'its own party, led by Ann and listed by the server, counts as another');
    eq(PS.headWords(0, 'The Sewer', true), 'Party at The Sewer', 'alone with its own party');
    eq(PS.headWords(2, 'The Sewer', true), '3 parties at The Sewer, including this one', 'its own and two others');
    eq(PS.headWords(0, 'The Sewer', false), '', 'nobody (nothing to say, Tyler 2026-12-19)');
  });
  t('H11 a docked window never covers a right-anchored widget: it slides left of the dock, else waits hidden (r11)', () => {
    const over = (a, q) => a.left < q.left + q.width && a.left + a.width > q.left && a.top < q.top + q.height && a.top + a.height > q.top;
    const an = { left: 1143, top: 12, width: 285, height: 300 }, party = { left: 12, top: 12, width: 258, height: 250 };
    const chat = { left: 1028, top: 12, width: 400, height: 600 };
    eq(HUD.clearOfDock(an, [], [party], 12), an.left, 'no dock, no move');
    eq(HUD.clearOfDock(an, [{ left: 1028, top: 700, width: 400, height: 100 }], [party], 12), an.left, 'a window below its row moves nothing');
    const x = HUD.clearOfDock(an, [chat], [party], 12);
    ok(x !== null && !over(Object.assign({}, an, { left: x }), chat) && !over(Object.assign({}, an, { left: x }), party), 'the analyzer must clear the chat and the party: ' + x);
    eq(x, 1028 - 12 - 285, 'it sits right beside the dock');
    /* a dock and a party that leave no room: it waits hidden rather than sit under a window */
    eq(HUD.clearOfDock(an, [{ left: 400, top: 0, width: 1040, height: 900 }], [party], 12), null, 'no room left: null');
    /* ...but a keepClear bar never hides (QA pass 3, 922x423: a sheet over a hunt hid the hunt bar): it shrinks into the room left of the sheet */
    const bar922 = { left: 480, top: 4, width: 438, height: 44 }, sheet922 = { left: 470, top: 0, width: 452, height: 423 };
    const sq = HUD.squeezeOfDock(bar922, [sheet922], [{ left: 4, top: 4, width: 120, height: 40 }], 12);
    eq(sq, { left: 136, maxWidth: 322 }, 'the hunt bar squeezes between the party and the sheet');
    eq(HUD.squeezeOfDock(bar922, [{ left: 470, top: 300, width: 452, height: 100 }], [], 12), null, 'no sheet in its row: no squeeze');
    /* never onto the hero: the stage (the centre of the inset's frame) is an obstacle like a window */
    const stage = HUD.stageOf({ left: 270, right: 297, top: 48, bottom: 195 }, { width: 1440, height: 900 });
    eq([stage.left + stage.width / 2, stage.top + stage.height / 2], [706.5, 376.5].map(Math.round), 'the stage sits at the centre of the uncovered frame');
    const wide = { left: 868, top: 12, width: 560, height: 700 };
    eq(HUD.clearOfDock(an, [wide], [party], 12, [stage]), null, 'no room right of the middle at 1440: it waits hidden, never crosses the fight');
    const wideBox = HUD.stageOf({ left: 270, right: 297, top: 48, bottom: 195 }, { width: 1920, height: 1080 });
    const an2 = { left: 1623, top: 12, width: 285, height: 300 };
    const z = HUD.clearOfDock(an2, [{ left: 1508, top: 12, width: 400, height: 600 }], [party], 12, [wideBox]);
    ok(z !== null && !over(Object.assign({}, an2, { left: z }), wideBox), 'at 1920 the analyzer sits beside the chat, clear of the middle: ' + z);
    /* the centred pass clears the dock too, and never pushes a window */
    const at = HUD.clearOfEdges({ left: 900, top: 8, width: 300, height: 40 }, [party], 1440, 12, [chat]);
    ok(!over({ left: at.left, top: 8, width: 300, height: 40 }, chat) && at.push.every((p) => p.i < 1), 'the top bar must clear the dock: ' + JSON.stringify(at));
  });
  t('H12 a stacking widget sits under the ones it names on its edge, and only when it would overlap them', () => {
    const over = (a, q) => a.left < q.left + q.width && a.left + a.width > q.left && a.top < q.top + q.height && a.top + a.height > q.top;
    /* v0.2.37 run 40020854780 (HS-13): the tally at the right edge ran under a tall analyzer */
    const an = { left: 1143, top: 12, width: 285, height: 420 }, bar = { left: 1000, top: 4, width: 430, height: 42 };
    const tally = { left: 1248, top: 12, width: 180, height: 90 };
    const top = HUD.stackBelow(tally, [an], 12);
    eq(top, 12 + 420 + 12, 'it sits one gap under the analyzer');
    ok(!over(Object.assign({}, tally, { top }), an), 'it still overlaps the analyzer at ' + top);
    eq(HUD.stackBelow(tally, [{ left: 1143, top: 12, width: 0, height: 0 }], 12), 12, 'a hidden widget is in nobody\'s way');
    eq(HUD.stackBelow(tally, [{ left: 12, top: 12, width: 258, height: 250 }], 12), 12, 'a widget across the screen moves nothing');
    eq(HUD.stackBelow(tally, [{ left: 1143, top: 60, width: 285, height: 100 }], 12), 172, 'one lower down on its edge, overlapping it, still sends it under');
    eq(HUD.stackBelow({ left: 1248, top: 12, width: 180, height: 90 }, [{ left: 1143, top: 400, width: 285, height: 100 }], 12), 12, 'one below it moves nothing');
    eq(HUD.stackBelow(tally, [bar, Object.assign({}, an, { top: 50 })], 12), 50 + 420 + 12, 'under every one it names, in any order');
    let threw = false;
    try { HUD.validateWidgetRows([W({ below: ['nobody'] })]); } catch { threw = true; }
    ok(threw, 'a `below` naming no widget must be refused');
  });
  /* H13 THE STACK ALWAYS ENDS (Andy, live v0.2.38: Chrome's "Page Unresponsive" at a party start and on a hero
     switch). The browser's rects are fractional (the analyzer is min(560px, 100vh - 200px) or its rows, on a
     scaled display a 1/64 px LayoutUnit): a bottom of 581.40625 was rounded back to 581, still above it, and
     the loop moved there for ever. Run out of this thread with a deadline, so a spin is a red, not a hung run. */
  await (async () => {
    const id = 'H13 a widget stacks under a fractional bottom in bounded time, and never under it';
    try {
      const an = { left: 1143, top: 12, width: 285 }, tally = { left: 1248, top: 12, width: 180, height: 90 };
      const cases = [];
      for (let k = 1; k < 64; k++) cases.push({ r: tally, above: [Object.assign({ height: 557 + k / 64 }, an)], gap: 12 });
      /* under the hunt bar and the analyzer at once, both fractional, in either order */
      const bar = { left: 1000, top: 4.4, width: 430, height: 41.2 }, tall = Object.assign({ height: 420.3 }, an, { top: 40.1 });
      cases.push({ r: tally, above: [bar, tall], gap: 12 }, { r: tally, above: [tall, bar], gap: 12 });
      /* MOVED AND FOLDED (Tyler 2026-10-25): a folded analyzer is its title row (a fractional ~43 px), and a moved one
         lands anywhere at a fractional px, on the tally's column or across it; both end, under every bottom they cross */
      for (let k = 1; k < 64; k += 7) {
        cases.push({ r: tally, above: [Object.assign({ height: 43 + k / 64 }, an)], gap: 12 });
        cases.push({ r: tally, above: [{ left: 1200.5 + k / 64, top: 20 + k / 3, width: 285.25, height: 43 + k / 64 }, bar], gap: 12 });
      }
      const got = await stackBelowOffThread(mods.HUD_URL, cases, 3000);
      if (got === null) throw new Error('stackBelow never returned within 3 s for a fractional bottom (the loop spins: the page hangs)');
      cases.forEach((c, i) => {
        const bottom = Math.max(...c.above.map((q) => q.top + q.height + c.gap));
        ok(Number.isInteger(got[i]) && got[i] >= bottom && got[i] < bottom + 1,
          'case ' + i + ': under a bottom of ' + bottom + ' it sits at ' + got[i] + ' (want the whole px at or just below it, never over the rect)');
      });
    } catch (e) { fails.push(id + ': ' + e.message); }
  })();
  /* H14 MOVE (Tyler 2026-10-25): a drop is kept as offsets from the nearest corner, comes back after a reload, sits on
     screen at every size (1440x900, the phones' 844x390 and 667x375), and Put back returns it; another size class is
     untouched. The World boxes are the play page's at those sizes (the strip takes the top). */
  t('H14 a moved widget is kept from its corner, comes back after a reload, and stays on screen at every size', () => {
    const store = memStore();
    const hud = hudOf(store, { v: 'desktop' });
    const big = { width: 1440, height: 860 }, size = { width: 290, height: 420 };
    ok(!hud.isMoved('analyzer'), 'a fresh widget is not moved');
    const at = HUD.placeFrom({ left: 12, top: 860 - 420 - 30, width: 290, height: 420 }, big);
    eq(at, { anchor: 'bl', dx: 12, dy: 30 }, 'a drop at the bottom-left keeps the bottom-left corner');
    eq(HUD.placeFrom({ left: -500, top: -500, width: 290, height: 120 }, big), { anchor: 'tl', dx: 0, dy: 0 }, 'a drop past the top-left corner is kept at that corner');
    eq(HUD.placeFrom({ left: 9999, top: 9999, width: 290, height: 120 }, big), { anchor: 'br', dx: 0, dy: 0 }, 'a drop past the bottom-right corner is kept at that corner');
    ok(hud.setPlace('analyzer', at), 'the drop is kept');
    ok(hud.isMoved('analyzer'), 'and it is moved');
    eq(store.peek(), { desktop: { analyzer: { anchor: 'bl', dx: 12, dy: 30 } } }, 'only the place is saved, under desktop');
    eq(HUD.placeWidget(hud.layoutOf('analyzer'), big, size, true), { left: 12, top: 410 }, 'placed back on the px it was dropped on');
    const again = hudOf(store, { v: 'desktop' });
    eq([again.layoutOf('analyzer').anchor, again.layoutOf('analyzer').dx, again.layoutOf('analyzer').dy, again.isMoved('analyzer')], ['bl', 12, 30, true], 'a reload reads it back');
    for (const [w, h] of [[1440, 860], [844, 350], [667, 335]]) {
      /* the analyzer is at most the World less 200 px tall (hunt.css), so it fits every box it is dropped in */
      const box = { width: w, height: h }, sz = { width: 290, height: Math.min(420, h - 200) };
      const p = HUD.placeWidget(again.layoutOf('analyzer'), box, sz, true);
      ok(p.left === 12 && p.top >= 0 && p.top + sz.height === h - 30, w + 'x' + h + ': the bottom-left drop must stay 12 px in and 30 px up: ' + JSON.stringify(p));
      for (const drop of [{ left: -500, top: -500 }, { left: 9999, top: 9999 }, { left: w / 2, top: h / 2 }]) {
        const q = HUD.placeWidget(HUD.placeFrom(Object.assign({}, drop, sz), box), box, sz, true);
        ok(q.left >= 0 && q.top >= 0 && q.left + sz.width <= w && q.top + sz.height <= h, w + 'x' + h + ': a drop at ' + JSON.stringify(drop) + ' left the screen: ' + JSON.stringify(q));
      }
      eq(HUD.placeWidget({ anchor: 'bl', dx: 12, dy: 30 }, box, { width: 290, height: h + 50 }, true).top, 0, w + 'x' + h + ': a widget taller than the World pins to its top');
      const forged = HUD.placeWidget({ anchor: 'br', dx: -4096, dy: 4096 }, box, { width: 180, height: 90 }, true);
      ok(forged.left >= 0 && forged.top >= 0 && forged.left + 180 <= w && forged.top + 90 <= h, w + 'x' + h + ': a forged offset left the screen: ' + JSON.stringify(forged));
    }
    eq(HUD.placeWidget({ anchor: 'tr', dx: 12, dy: 12 }, { width: 600, height: 200 }, { width: 290, height: 420 }), { left: 298, top: 12 }, 'an unmoved widget is placed exactly as before');
    again.setPlace('chat', HUD.placeFrom({ left: 700, top: 300, width: 180, height: 90 }, big));
    eq(store.peek().desktop.chat, { anchor: 'tr', dx: 560, dy: 300 }, 'past the middle a drop keeps the right edge');
    ok(again.putBack('analyzer') && !again.isMoved('analyzer'), 'Put back returns it to its own place');
    ok(!('analyzer' in store.peek().desktop), 'and saves nothing for it');
    const phone = hudOf(store, { v: 'phone' });
    ok(!phone.isMoved('chat'), 'the phone layout is untouched by a desktop drop');
    again.reset();
    ok(!again.isMoved('chat'), 'Reset layout puts every widget back');
  });
  t('H15 a folded widget stays folded after a reload; the fold rides the residue bound', () => {
    const store = memStore();
    const hud = hudOf(store, { v: 'desktop' });
    ok(hud.setFolded('analyzer', true) && hud.layoutOf('analyzer').folded, 'the fold is set');
    eq(store.peek(), { desktop: { analyzer: { folded: true } } }, 'only the fold is saved');
    ok(!hud.isMoved('analyzer'), 'a fold is not a move');
    ok(hudOf(store, { v: 'desktop' }).layoutOf('analyzer').folded === true, 'a reload keeps it folded');
    eq(CS.sanitizeResidueField('hudLayout', store.peek()), store.peek(), 'the fold survives the residue bound');
    eq(CS.sanitizeResidueField('hudLayout', { desktop: { analyzer: { folded: 'yes', anchor: 'bl', dx: 12, dy: 30 } } }), { desktop: { analyzer: { anchor: 'bl', dx: 12, dy: 30 } } }, 'a forged fold is dropped, a place is kept');
    hud.setFolded('analyzer', false);
    eq(store.peek(), {}, 'opened again, nothing is saved');
  });
  t('H15b ?ui=iron keeps a layout of its own: a place saved in today\'s look never stands in it, what the player hid does', () => {
    const store = memStore(), lit = { v: false };
    const open = () => HUD.createHud({ widgets: SPEC_WIDGETS, sizeClass: () => 'desktop', iron: () => lit.v, store });
    const today = open();
    today.setPlace('analyzer', { anchor: 'tr', dx: 6, dy: 12 }); today.setVisible('vitals', false);
    const kept = JSON.stringify(store.peek().desktop);
    lit.v = true;
    const iron = open();
    ok(!iron.isMoved('analyzer') && !iron.isShown('vitals'), 'the place came along, or what was hidden did not');
    iron.setVisible('vitals', true); iron.setPlace('analyzer', { anchor: 'bl', dx: 3, dy: 4 });
    eq([JSON.stringify(store.peek().desktop), open().layoutOf('analyzer').dx, open().isShown('vitals')], [kept, 3, true], 'today\'s layout changed, or its own did not come back');
    iron.reset();
    ok(open().isShown('vitals') && !open().isMoved('analyzer'), 'Reset Layout brought today\'s layout back');
    eq(CS.sanitizeResidueField('hudLayout', store.peek()), store.peek(), 'it survives the residue bound');
    lit.v = false;
    ok(open().layoutOf('analyzer').dx === 6 && !open().isShown('vitals'), 'today\'s look lost its own');
  });
  /* H16 ROOM FOR THE STACK (v0.2.46: the 170 px desktop bar pushed the Tally, stacked under a full analyzer, off the
     World at 1440x900): the analyzer may take the height that leaves the tally one gap above the bar, read from its
     top and never its height (one pass settles it), and never under 160 px. */
  t('H16 a widget others stack under leaves them room above the bottom bar', () => {
    const an = { left: 1119, top: 12, width: 290, height: 560 }, tally = { left: 1218, top: 584, width: 191, height: 143 };
    const bar = { left: 93, top: 646, width: 1235, height: 170 };
    const room = HUD.stackRoom(an, tally, [bar], 833, 12);
    eq(room, 646 - 12 - 143 - 12 - 12, 'the analyzer ends where the tally under it ends one gap above the bar');
    ok(an.top + room + 12 + tally.height <= bar.top - 12, 'the tally under it would still cross the bar: ' + room);
    eq(HUD.stackRoom(Object.assign({}, an, { height: 300 }), tally, [bar], 833, 12), room, 'the room reads no height of its own (one pass settles it)');
    eq(HUD.stackRoom(an, tally, [], 833, 12), 833 - 12 - 143 - 12 - 12, 'no bar under the column: the World\'s foot is the floor');
    eq(HUD.stackRoom(an, Object.assign({}, tally, { left: 12 }), [bar], 833, 12), null, 'a widget across the screen asks for no room');
    eq(HUD.stackRoom(an, Object.assign({}, tally, { width: 0, height: 0 }), [bar], 833, 12), null, 'a quiet tally asks for no room');
    eq(HUD.stackRoom(an, Object.assign({}, tally, { height: 480 }), [bar], 833, 12), null, 'under 160 px the analyzer stays readable and the tally steps below');
  });
  t('H8 the contract is validated', () => {
    const bad = [W({ anchor: 'xx' }), W({ layer: 'sky' }), W({ opacity: 0.2 }), W({ when: 'night' }), W({ removable: false, visible: false }), W({ phone: { min: [1, 1] } })];
    for (const r of bad) { let threw = false; try { HUD.validateWidgetRows([r]); } catch (e) { threw = true; } ok(threw, 'must refuse ' + JSON.stringify(r)); }
  });

  /* ── R: the residue field ── */
  t('R1 hudLayout is an allowlisted residue field, bounded both ways', () => {
    ok(CS.RESIDUE_FIELDS.includes('hudLayout'), 'hudLayout must be in RESIDUE_FIELDS');
    const forged = {
      desktop: { vitals: { opacity: 0.01, dx: 1e9, anchor: 'q', visible: 'yes', gold: 5 }, 'BAD ID': { visible: false } },
      gold: 9, phone: [1],
    };
    eq(CS.sanitizeResidueField('hudLayout', forged), { desktop: { vitals: { dx: 4096, opacity: 0.4 } } }, 'a forged bag is shaped and clamped');
    eq(CS.residueOf({ hudLayout: { phone: { log: { visible: false } } }, gold: 1 }), { hudLayout: { phone: { log: { visible: false } } } }, 'a clean bag arrives verbatim, and only the allowlist');
    const many = { desktop: {} };
    for (let i = 0; i < 500; i++) many.desktop['w' + i] = { visible: false };
    ok(Object.keys(CS.sanitizeResidueField('hudLayout', many).desktop).length <= 48, 'the widget count is bounded');
  });
  t("R2 the residue round-trip: the HUD writes its character's hudLayout through setResidue", () => {
    const character = { record: { residue: {} }, writes: [], setResidue(f, v) { this.writes.push([f, v]); this.record = { residue: { [f]: v } }; return true; } };
    const hud = HUD.createHud({ widgets: SPEC_WIDGETS, sizeClass: () => 'desktop', store: HUD.residueStore(character) });
    hud.setVisible('vitals', false);
    eq(character.writes, [['hudLayout', { desktop: { vitals: { visible: false } } }]], 'the HUD writes hudLayout on its own character, once');
    eq(HUD.residueStore(character).read(), { desktop: { vitals: { visible: false } } }, 'and reads it back from that character');
    eq(CS.sanitizeResidueField('hudLayout', character.writes[0][1]), character.writes[0][1], 'what the HUD writes survives the bound unchanged');
    /* a one-press change (a fold, a drop) is put at once, so a reload right after it keeps it; a slider keeps the debounce */
    character.flushes = 0; character.flushResidue = function () { this.flushes++; return Promise.resolve(true); };
    hud.setOpacity('vitals', 0.5);
    eq(character.flushes, 0, 'an opacity slider step waits for the debounce');
    hud.setFolded('vitals', true);
    hud.setPlace('vitals', { anchor: 'tl', dx: 40, dy: 40 });
    eq(character.flushes, 2, 'a fold and a drop are each put at once');
  });

  /* ── W15, H12, R4: the chat's corner and size (Tyler 2026-10-22), the docked window above the bar ── */
  t('W15 a home-bl window opens floating at the bottom-left, keeps its size, and the phone keeps its sheet', () => {
    const rows = [{ id: 'chat', label: 'Chat', key: 'enter', width: 400, height: 280, home: 'bl', resizable: true }, { id: 'bag', label: 'Bag', key: 'b', width: 400 }];
    const at = (wm, id) => wm.layout().find((e) => e.id === id);
    let saved = null;
    const { wm, env } = harness(WM, { windows: rows, sizeOf: (id) => (id === 'chat' ? saved : null) });
    wm.open('chat'); wm.open('bag');
    const c = at(wm, 'chat');
    eq([c.docked, c.x, c.bottom, c.width, c.height], [false, WM.DOCK_EDGE, WM.HOME_BOTTOM, 400, 280], 'the chat floats at the bottom-left at its row size');
    eq(at(wm, 'bag').right, WM.DOCK_EDGE, 'the chat takes no dock slot: the bag docks at the edge');
    eq(wm.setSize('chat', { w: 480, h: 340 }), { w: 480, h: 340 }, 'the grip sets the size');
    eq([at(wm, 'chat').width, at(wm, 'chat').height, at(wm, 'chat').bottom], [480, 340, WM.HOME_BOTTOM], 'it grows from its corner');
    eq(wm.setSize('chat', { w: 9999, h: 9999 }), { w: env.width - 2 * WM.DOCK_EDGE, h: env.height - WM.HOME_BOTTOM - WM.DOCK_EDGE }, 'never past the World');
    eq(wm.setSize('chat', { w: 1, h: 1 }), { w: WM.RESIZE_MIN.w, h: WM.RESIZE_MIN.h }, 'never under its minimum');
    eq(wm.setSize('bag', { w: 500, h: 500 }), null, 'a row that is not resizable has no size to set');
    wm.close('chat'); saved = { w: 520, h: 300 };
    wm.open('chat');
    eq([at(wm, 'chat').bottom, at(wm, 'chat').width, at(wm, 'chat').height], [WM.HOME_BOTTOM, 520, 300], 'a reopen (a reload) is home again at the saved size');
    wm.float('chat', { x: 300, y: 200 });
    wm.setSize('chat', { w: 520, h: 360 }, true);
    eq([at(wm, 'chat').x, at(wm, 'chat').y, at(wm, 'chat').bottom], [300, 140, undefined], 'dragged off home, a taller window grows up from its bottom edge');
    env.phone = true; wm.resize(); wm.open('chat');
    const p = at(wm, 'chat');
    eq([p.docked, p.width, p.height, p.bottom], [true, null, null, undefined], 'the phone: the sheet, its own size');
    eq(wm.setSize('chat', { w: 500, h: 500 }), null, 'the phone has no grip');
    for (const bad of [{ home: 'tr', height: 200 }, { home: 'bl' }, { resizable: true }, { resizable: true, height: 200, modal: true }]) {
      let threw = false;
      try { WM.validateWindowRows([Object.assign({ id: 'x', label: 'X', key: 'x', width: 300 }, bad)]); } catch (e) { threw = true; }
      ok(threw, 'must refuse ' + JSON.stringify(bad));
    }
  });
  t('W15c Chat takes a share of a narrow World until the player sizes it; a window sliding out is no part of the cap (QA pass 13)', () => {
    const rows = [{ id: 'chat', label: 'Chat', key: 'enter', width: 400, height: 280, home: 'bl', resizable: true, share: 0.281 }].concat(['a', 'b', 'c'].map((k) => ({ id: 'w' + k, label: k, key: k, width: 300 })));
    let saved = null;
    const { wm, env } = harness(WM, { windows: rows, width: 1264, reduced: false, sizeOf: (id) => (id === 'chat' ? saved : null) });
    const wide = () => wm.layout().find((e) => e.id === 'chat').width;
    wm.open('chat');
    eq(wide(), 355, 'at 1280x720 it ends left of the hero at the Great Hearth');
    env.width = 1424; eq(wide(), 400, 'a 1440 px screen gives it its row\'s width');
    env.width = 1900; eq(wide(), 400, 'never more than its row\'s width');
    env.width = 900; eq(wide(), WM.RESIZE_MIN.w, 'never under its minimum');
    saved = { w: 520, h: 300 }; env.width = 1264;
    eq(wide(), 520, 'a Chat the player sized is the size they gave it');
    /* a key a breath: each window is still sliding out as the next opens */
    for (const k of ['a', 'b', 'c']) { wm.handleKey(key(k)); wm.handleKey(key('Escape')); }
    ok(wm.isOpen('chat'), 'three windows opened and shut in a breath closed Chat');
    let threw = false;
    try { WM.validateWindowRows([{ id: 'x', label: 'X', key: 'x', width: 300, share: 0.5 }]); } catch (e) { threw = true; }
    ok(threw, 'a share is a resizable home row\'s');
  });
  t('H12 a docked window whose column crosses the bottom bar ends above it; elsewhere it is not capped', () => {
    const bar = { left: 470, top: 820, width: 500, height: 64 };
    eq(HUD.dockCap({ left: 888, top: 12, width: 540, height: 600 }, [bar], 12), 820 - 12 - 12, 'over the bar: it ends 12 px above it');
    eq(HUD.dockCap({ left: 1000, top: 12, width: 428, height: 600 }, [bar], 12), null, 'clear of the bar: no cap');
    eq(HUD.dockCap({ left: 888, top: 12, width: 540, height: 600 }, [{ left: 470, top: 150, width: 500, height: 64 }], 12), null, 'a cap shorter than a usable window: none (the bar clears it)');
    eq(HUD.dockCap({ left: 888, top: 12, width: 540, height: 600 }, [], 12), null, 'no bar, no cap');
    /* the home window (Chat, bottom-left): over the bar's column it stands above the bar; clear of it, at home */
    eq(HUD.homeAboveBar({ left: 12, width: 400 }, [Object.assign({}, bar, { left: 235, width: 970 })], 12, 44, 900), { bottom: 900 - 820 + 12, max: 820 - 24 }, 'at 1440 the chat stands 12 px above the bar');
    eq(HUD.homeAboveBar({ left: 12, width: 400 }, [Object.assign({}, bar, { left: 475 })], 12, 44, 1080), { bottom: 44, max: null }, 'at 1920 the bar starts past it: the chat sits at home');
    /* ...and below the widgets over its column (v0.2.32 gate: a four-seat party panel, 448 px, top-left) */
    const party4 = { left: 12, top: 12, width: 250, height: 448 }, hbar = { left: 432, top: 8, width: 558, height: 46 };
    eq(HUD.homeAt({ left: 12, width: 400 }, [{ left: 229, top: 695, width: 964, height: 126 }], [party4, hbar], 12, 44, { width: 1422, height: 829 }, 160),
      { left: 12, bottom: 146, max: 211 }, 'at 1440x900 the chat shrinks to end 12 px under the panel');
    eq(HUD.homeAt({ left: 12, width: 400 }, [{ left: 70, top: 563, width: 964, height: 126 }], [party4, hbar], 12, 44, { width: 1348, height: 697 }, 160),
      { left: 274, bottom: 146, max: 485 }, 'at 1366x768 the room under the panel is too short: it slides right past the panel, not the far bar');
    eq(HUD.homeAt({ left: 12, width: 400 }, [{ left: 70, top: 563, width: 964, height: 126 }], [party4, hbar], 12, 44, { width: 1348, height: 697 }, 160, false),
      { left: 936, bottom: 146, max: 485 }, 'in a hunt (QA pass 16) it never stops beside the panel over the fight: the far end of the bar\'s row');
    eq(HUD.homeAt({ left: 12, width: 400 }, [{ left: 70, top: 563, width: 964, height: 126 }], [party4, { left: 900, top: 12, width: 436, height: 500 }], 12, 44, { width: 1348, height: 697 }, 160, false),
      { left: 936, bottom: 146, max: 27 }, 'in a hunt with the far end taken too: still the far end (over its foot, never the seats or the middle)');
    eq(HUD.homeAt({ left: 12, width: 400 }, [{ left: 70, top: 563, width: 964, height: 126 }], [party4], 12, 44, { width: 600, height: 697 }, 160),
      { left: 12, bottom: 146, max: 79 }, 'no room to slide: it stays home, under the panel, however short');
    eq(HUD.homeAt({ left: 12, width: 400 }, [], [], 12, 44, { width: 1422, height: 829 }, 160), { left: 12, bottom: 44, max: null }, 'nothing near: home, uncapped');
  });
  t('W15c Chat opens where the player put it (Tyler 2026-12-19: Enter opened it bottom right): after a close, a reload and a phone turn, held on screen; Reset sends it home', () => {
    const rows = [{ id: 'chat', label: 'Chat', key: 'enter', width: 400, height: 280, home: 'bl', startsOpen: 'chatOpen', typing: true }, { id: 'bag', label: 'Bag', key: 'b', width: 400 }];
    let kept = null, phone = false, size = { width: 1920, height: 1000 };
    const make = () => WM.createWindowManager({ windows: rows, isPhone: () => phone, world: () => size, reducedMotion: () => true, schedule: (fn) => fn(), placeOf: () => kept, stack: () => true });
    const at = (wm, id = 'chat') => { const e = wm.layout().find((x) => x.id === id); return [e.x, e.y, e.bottom]; };
    const wm = make();
    wm.handleKey(key('Enter'));
    eq([wm.placedAt('chat'), at(wm)[2]], [null, WM.HOME_BOTTOM], 'never moved: at its home');
    wm.float('chat', { x: 260, y: 600 });
    kept = wm.placedAt('chat');
    eq(kept, { x: 260, y: 600 }, 'the place to keep');
    wm.close('chat'); wm.handleKey(key('Enter'));
    eq(at(wm), [260, 600, undefined], 'Enter after a close');
    const back = make();
    back.handleKey(key('Enter'));
    eq(at(back), [260, 600, undefined], 'Enter after a reload');
    const start = make(); start.openAtStart(() => false);
    eq(at(start), [260, 600, undefined], 'open from the start');
    phone = true; back.resize(); phone = false; back.resize();
    eq(at(back), [260, 600, undefined], 'back from the phone size');
    size = { width: 600, height: 500 };
    eq(at(back), [200, 452, undefined], 'a smaller World holds it on screen');
    back.open('bag');
    eq(back.placedAt('bag'), null, 'another window keeps no place');
    kept = null; back.goHome();
    eq(at(back)[2], WM.HOME_BOTTOM, 'Reset sends it home');
  });
  t('R4c winPlace is an allowlisted residue field, bounded both ways; its store keeps one place for every hero, the newest', () => {
    ok(CS.RESIDUE_FIELDS.includes('winPlace'), 'winPlace must be in RESIDUE_FIELDS');
    eq(CS.sanitizeResidueField('winPlace', { at: 5, to: { chat: [260.4, 1e9], 'BAD ID': [1, 1], bag: [1], inv: ['a', 2] } }), { at: 5, to: { chat: [260, 4096] } }, 'shaped and clamped');
    eq([CS.sanitizeResidueField('winPlace', { to: {} }), CS.sanitizeResidueField('winPlace', [1])], [undefined, undefined], 'no stamp or no map: nothing');
    const hero = (winPlace) => ({ record: { residue: winPlace ? { winPlace } : {} }, setResidue(f, v) { this.record.residue[f] = v; return true; } });
    const a = hero({ at: 9, to: { chat: [1, 2] } }), b = hero({ at: 4, to: { chat: [7, 8] } });
    const store = WS.placeStore(() => [b, a]);
    eq(store.read('chat'), { x: 1, y: 2 }, 'the newest hero\'s');
    store.write('chat', { x: 30.6, y: 40 });
    eq([a.record.residue.winPlace, b.record.residue.winPlace], [{ at: 10, to: { chat: [31, 40] } }, { at: 10, to: { chat: [31, 40] } }], 'one pick, newer than any held, in every hero');
    const iron = WS.placeStore(() => [b, a], () => true), sizes = (on) => WS.sizeStore(a, () => [], () => on);
    a.record.residue.winSize = { chat: [544, 431] };
    eq([iron.read('chat'), sizes(true).read('chat')], [null, null], '?ui=iron: a place or a size from today\'s look');
    iron.write('chat', { x: 5, y: 6 }); sizes(true).write('chat', { w: 400, h: 200 });
    eq([iron.read('chat'), store.read('chat'), sizes(true).read('chat'), sizes(false).read('chat')], [{ x: 5, y: 6 }, { x: 31, y: 40 }, { w: 400, h: 200 }, { w: 544, h: 431 }], 'each look keeps its own');
    store.write('chat', null);
    eq(store.read('chat'), null, 'forgotten');
  });
  t('R4 winSize is an allowlisted residue field, bounded both ways', () => {
    ok(CS.RESIDUE_FIELDS.includes('winSize'), 'winSize must be in RESIDUE_FIELDS');
    eq(CS.sanitizeResidueField('winSize', { chat: [480.4, 340], 'BAD ID': [1, 1], bag: [1, 2, 3], inv: ['a', 2], big: [1e9, -5] }), { chat: [480, 340], big: [4096, 120] }, 'shaped and clamped');
    eq(CS.sanitizeResidueField('winSize', [1, 2]), {}, 'not a map: nothing');
    const many = {};
    for (let i = 0; i < 100; i++) many['w' + i] = [300, 300];
    ok(Object.keys(CS.sanitizeResidueField('winSize', many)).length <= 16, 'the count is bounded');
  });
  t('R4b a window open at start (Chat) keeps the player\'s pick in an allowlisted switch field', () => {
    eq(SW.filter((r) => r.startsOpen).map((r) => r.id), ['chat'], 'the windows open at start (Tyler 2026-10-22: Chat, by default)');
    for (const r of SW.filter((x) => x.startsOpen)) {
      ok(CS.RESIDUE_FIELDS.includes(r.startsOpen), r.id + "'s startsOpen field " + r.startsOpen + ' must be in RESIDUE_FIELDS, or a close is never kept');
      eq(CS.sanitizeResidueField(r.startsOpen, { on: false, at: 7, x: 1 }), { on: false, at: 7 }, r.id + "'s pick round-trips as a switch");
    }
  });
  t('R5 townZoom is an allowlisted residue field: one of the offered steps, else no pick', () => {
    ok(CS.RESIDUE_FIELDS.includes('townZoom'), 'townZoom must be in RESIDUE_FIELDS');
    eq(JSON.stringify(CS.sanitizeResidueField('townZoom', { z: 1, at: 5, x: 9 })), '{"z":1,"at":5}', 'a step and its stamp are kept, nothing else');
    eq(JSON.stringify(CS.sanitizeResidueField('townZoom', { z: 2, at: 0 })), '{"z":2,"at":0}', 'a step is kept');
    /* a bare step is no pick: it says nothing of when, and one hero's old copy would stand against the rest (report #75) */
    for (const bad of [1, 2, 0, null, {}, { z: 9, at: 1 }, { z: 1.7, at: 1 }, { z: '2', at: 1 }, { z: 2 }, { z: 2, at: -1 }, { z: 2, at: 1.5 }]) eq(CS.sanitizeResidueField('townZoom', bad), undefined, 'not a pick: ' + JSON.stringify(bad));
  });

  /* R6 (live audit 2026-12-07): a reload at Home landed in Havora */
  t('R6 Town or Home rides the residue and comes back after a reload', () => {
    ok(CS.RESIDUE_FIELDS.includes('scene'), 'scene must be in RESIDUE_FIELDS');
    eq(CS.sceneOfResidue(CS.residueOf({ scene: { v: 'home', at: 5 } })), 'home', 'a reload at Home stays Home');
    eq(CS.sceneOfResidue({}), 'town', 'no pick: Town');
    for (const bad of ['home', { v: 'hunt', at: 1 }, { v: 'home' }, { v: 'home', at: -1 }]) eq(CS.sanitizeResidueField('scene', bad), undefined, 'not a pick: ' + JSON.stringify(bad));
  });

  /* ── R3: "while you were away" (src/shell/away-recap.js, designer 2026-10-22) ── */
  t('R3 the away recap: one line of server differences on return, never on a quick reload', () => {
    const T0 = 1_800_000_000_000, H2 = 2 * 3600 * 1000;
    /* THE LEVELS ARE THE SERVER'S, BOTH OF THEM (lane/c-level-from-server): the stamp keeps the Level the server said with its
       XP (`lv`) and the return reads the envelope's `level` block. The XP here is what THIS build's curve calls Level 6 and
       Level 12, so a line worked out in the browser says "Level 6 to 12". */
    const stamp = { s: 's-1', at: T0, xp: XP.charXpForLevel(6), lv: 5, gold: 814, sp: 100, kills: 100 };
    const hero = (o) => Object.assign({ record: { residue: { awaySeen: stamp } }, writes: [],
      setResidue(f, v) { this.writes.push([f, v]); this.record = { residue: { [f]: v } }; return true; } }, o);
    const XP_NOW = XP.charXpForLevel(12) + 7;
    const env = (now, ended, session = 's-1') => hero({
      serverNow: () => now,
      /* state.gold is the ACCOUNT purse (2026-12-15-account-gold.sql): it moves with every hero, so the line
         reads this hero's own hunt coins (the analyzer's), never the purse. */
      read: (k) => ({ name: 'Brannoc', state: { level_xp: XP_NOW, gold: 99999 }, level: { xp: XP_NOW, level: 10, into: 7, need: 5000 },
        hunt: { session_id: session, hunt_id: 'meadowbrook_thicket', ended: !!ended, session: ended ? { end_reason: 'stamina' } : {}, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 644, coins: 1956, waste: 400 } } })[k] });
    const back = AR.awayRecapOf(env(T0 + H2));
    ok(back && /^Brannoc: Meadowbrook Thicket, 2h, \+[\d,]+ XP(, \+[\d,]+ gp)?$/.test(back.brief), 'the same absence as one chat line (the new interface): ' + (back && back.brief));
    /* nine days away after a twelve hour hunt read "216h" (play review 2026-12-28): the line says the hunt's own part of it */
    const long = env(T0 + 108 * H2, true), was = long.read;
    long.read = (k) => (k === 'hunt' ? { ...was(k), session: { end_reason: 'stamina', ended_at: new Date(T0 + 6 * H2).toISOString() } } : was(k));
    ok(/Thicket, 12h, /.test((AR.awayRecapOf(long) || {}).brief), 'a 12 hour hunt, read nine days later, says ' + (AR.awayRecapOf(long) || {}).brief);
    ok(back && back.kind === 'away' && /^Away 2h · Brannoc hunted Meadowbrook Thicket · Level 5 to 10, /.test(back.text)
      && /Level 5 to 10/.test(back.text) && /\+842 gold/.test(back.text) && !/1,142 gold|99,185|98,185/.test(back.text) && /544 kills/.test(back.text) && /· Still hunting$/.test(back.text),
      'the return line: ' + JSON.stringify(back));
    ok(back && back.id === 'away:s-1:' + T0, 'the line is shown once: its id carries the stamp ' + (back && back.id));
    eq(back && back.facts.best, null, 'no loot tally, no best find');
    /* THE AWAY CARD NAMES THE BEST FIND (designer re-read 2026-11-11): gear or a Rare from the server's loot tally, never the Bones it has most of */
    const found = env(T0 + H2); const fr = found.read;
    found.read = (k) => (k === 'hunt_analyzer' ? { hero: { kills: 644, coins: 1956, waste: 400, loot: { bones: 900, iron_platebody: 1 } } } : fr(k));
    const bestOf = (b, loot) => { found.record = { residue: { awaySeen: { ...stamp, b } } };
      found.read = (k) => (k === 'hunt_analyzer' ? { hero: { kills: 644, coins: 1956, waste: 400, loot } } : fr(k)); return AR.awayRecapOf(found).facts.best; };
    const LOOT = { bones: 900, iron_platebody: 3, bronze_helm: 1 };
    eq(bestOf({}, LOOT), 'iron_platebody', 'the best find of an absence that began with nothing found');
    /* THE ABSENCE'S FIND, NOT THE HUNT'S (QA pass 11: one Iron Sword told at 1 h and again at 5 h): what the server's tally holds past the stamp's */
    eq([bestOf({ iron_platebody: 3 }, LOOT), bestOf({ iron_platebody: 3, bronze_helm: 1 }, LOOT), bestOf({ iron_platebody: 3 }, { ...LOOT, iron_platebody: 4 }), bestOf(undefined, LOOT)],
      ['bronze_helm', null, 'iron_platebody', null], 'a find told once is not told again, a second one is, and a stamp that kept none (the server\'s mark) names none');
    /* the stamp keeps the gear and Rares with their counts, never the Bones, and the residue keeps them in one order, at most 48 */
    found.record = { residue: {} };
    found.writes = [];
    ok(AR.stampAway(found) === true && JSON.stringify(Object.entries(found.writes[0][1].b).sort()) === '[["bronze_helm",1],["iron_platebody",3]]', 'the stamp keeps what the hunt had found: ' + JSON.stringify(found.writes));
    eq(JSON.stringify(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, b: { iron_sword: 1, bronze_helm: 2, Bad: 1, x: 0, y: 1.5 } }).b), '{"bronze_helm":2,"iron_sword":1}', 'the finds are shaped, in one order');
    ok(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, b: Object.fromEntries(Array.from({ length: 49 }, (_, i) => ['i' + i, 1])) }).b === undefined, 'more finds than the stamp keeps is no baseline');
    /* A LOSING DEATH SAYS ITS LOSS (QA pass 11: "Level 9 → 8, Gold −18" and no XP line): the same two server answers, the Level and XP below the stamp's */
    const LOST = '11111111-1111-4111-8111-111111111111', low = env(T0 + H2, true, LOST), lr = low.read, XP_LOW = XP.charXpForLevel(8) + 11, XP_WAS = XP.charXpForLevel(9) + 50, COST = XP_WAS - XP_LOW + 40;
    low.record = { residue: { awaySeen: { ...stamp, s: LOST, xp: XP_WAS, lv: 9 } } };
    low.read = (k) => (k === 'level' ? { xp: XP_LOW, level: 8, into: 11, need: 5000 } : k === 'hunt' ? { ...lr(k), session: { end_reason: 'died' } }
      : k === 'death_log' ? [{ id: 1, at: new Date(T0 + H2 - 60000).toISOString(), hunt: 'meadowbrook_thicket', session: LOST, monster: 'goblin_scavenger', xp: COST, xp_lost: { level: COST }, level_from: 9, level_to: 8 }] : lr(k));
    const lost = AR.awayRecapOf(low), lostFig = lost && AW.awayBlockOf(low, lost).result.figs[0];
    const COMMA = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
    ok(lost && lost.facts.xp === XP_LOW - XP_WAS && lost.text.includes('Level 9 to 8, −' + COMMA(XP_WAS - XP_LOW) + ' Level XP'), 'a losing absence says its loss: ' + JSON.stringify(lost && lost.text));
    eq(lostFig, { key: 'xp', label: 'Level XP', value: '−' + COMMA(XP_WAS - XP_LOW), sub: 'after losing ' + COMMA(COST) + ' to a death' }, 'the card\'s Level XP is the loss, the death\'s cost under it');
    /* ONE SPAN A CARD (QA pass 11, qa-mid-1211): stamps moments apart are one, and so are stamps one pace apart (the viewed hero's 12 h 13 min
       beside the party's 12 h 16 min, the 2026-12-11 render); half an hour beside ten is the shorter, the player's own, and the longer hero's
       line says its own */
    const span = (...g) => AW.oneSpanOf(g.map((gone) => ({ facts: { gone } })));
    eq([span(36000000, 35970000), span(44160000, 43980000), span(37380000, 1800000), span(1800000), span()], [36000000, 44160000, 1800000, 1800000, 0], 'the span the card\'s head says for every hero');
    /* a stamp from a build that kept no Level says the XP and names no Levels: never a Level worked out from the stamped XP */
    const old = env(T0 + H2); old.record = { residue: { awaySeen: { s: 's-1', at: T0, xp: stamp.xp, gold: 814, kills: 100 } } };
    const oldLine = AR.awayRecapOf(old);
    ok(oldLine && !/Level \d+ to \d+/.test(oldLine.text) && /Level XP/.test(oldLine.text), 'a stamp with no Level names none: ' + JSON.stringify(oldLine && oldLine.text));
    /* an envelope with no `level` block raises no line (and no stamp): the browser never fills the Level in */
    const bare = env(T0 + H2); const br = bare.read; bare.read = (k) => (k === 'level' ? undefined : br(k));
    ok(AR.awayRecapOf(bare) === null && AR.stampAway(bare) === false, 'no Level from the server, no line and no stamp');
    const ended = AR.awayRecapOf(env(T0 + H2, true));
    ok(ended && /Hunt Ended · Out of stamina/.test(ended.text), 'a hunt that stopped says why: ' + JSON.stringify(ended));
    /* A FRIEND'S END SAYS WHAT ENDED IT (friends' panel 2026-11-01: a leader's stamina read "left the hunt"), the server's end_by_why */
    const sentHome = (why) => { const e = env(T0 + H2, true), r = e.read; return Object.assign(e, { read: (k) => (k === 'hunt' ? { ...r(k), session: { end_reason: 'party_member_left', end_by: 'Bramwell', end_by_why: why } } : r(k)) }); };
    const tired = AR.awayRecapOf(sentHome('stamina'));
    ok(tired && /Your party returned to town\. Bramwell ran out of stamina/.test(tired.text), 'a friend\'s stamina on the return line: ' + JSON.stringify(tired && tired.text));
    const walked = AR.awayRecapOf(sentHome(null));
    ok(walked && /Your party returned to town. Bramwell left the hunt/.test(walked.text), 'a friend who left on the return line: ' + JSON.stringify(walked && walked.text));
    /* A RUN KILLS NOBODY (QA pass 11): a climb's own end, and the fall of a friend in one, in the run's words on the return line; a hunt's keep Died */
    const runEnd = (hunt, reason, by) => { const e = env(T0 + H2, true), r = e.read; return AR.awayRecapOf(Object.assign(e, { read: (k) => (k === 'hunt' ? { ...r(k), hunt_id: hunt, session: { end_reason: reason, end_by: by } } : r(k)) })).text; };
    const falls = [['the_burning_tower', 'died', undefined, / · Knocked out, no XP lost/], ['unmarked_bone_wing', 'died', undefined, / · Carried up, no XP lost/], ['meadowbrook_thicket', 'died', undefined, / · Died/],
      ['the_burning_tower', 'party_member_died', 'Beryl', / · Your party returned to town\. Beryl was knocked out and lost no XP/], ['meadowbrook_thicket', 'party_member_died', 'Beryl', / · Your party returned to town. Beryl died/]];
    for (const [hunt, reason, by, want] of falls) ok(want.test(runEnd(hunt, reason, by)), hunt + ' ' + reason + ' on the return line: ' + runEnd(hunt, reason, by));
    /* THE RETURN SAYS WHAT NEXT (panel 2026-11-01): the stamina left, how long ago a hunt ended, the stamina rested since; never "1:1" */
    const withStamina = (cs, ms, at) => { const r = cs.read; return Object.assign(cs, { read: (k) => (k === 'stamina' ? { ms, max_ms: 43200000 } : k === 'hunt' && at ? { ...r(k), session: { ...r(k).session, ended_at: at } } : r(k)) }); };
    const going = AR.awayRecapOf(withStamina(env(T0 + H2), 3 * 3600000 + 25 * 60000));
    ok(going && /Still hunting, 3h 25m of stamina left$/.test(going.text), 'a hunt still running says the stamina left: ' + JSON.stringify(going && going.text));
    const idle = AR.awayRecapOf(withStamina(env(T0 + 8 * 3600000, true), 5 * 3600000 + 46 * 60000, new Date(T0 + 8 * 3600000 - (5 * 3600000 + 46 * 60000)).toISOString()));
    ok(idle && /Hunt Ended 5h 46m ago · Out of stamina · Stamina Remaining: 5h 46m$/.test(idle.text) && !/1:1/.test(idle.text), 'a hunt that ran out while the player was away says when, and what now: ' + JSON.stringify(idle && idle.text));
    /* A WEEK AWAY READS IN DAYS, ONE SENTENCE A FACT (QA audit 2026-11-18 N6: "Away 176 h 2 min: Wren hunted ...: Level 5 to 10 ... The hunt has ended 164 h 15 min ago") */
    const W = 7 * 24 * 3600000 + 8 * 3600000 + 2 * 60000;
    const week = AR.awayRecapOf(withStamina(env(T0 + W, true), 12 * 3600000, new Date(T0 + W - (6 * 24 * 3600000 + 20 * 3600000 + 15 * 60000)).toISOString()));
    ok(week && /^Away 7 days · Brannoc hunted Meadowbrook Thicket · Level 5 to 10, /.test(week.text) && /Hunt Ended 6 days ago · /.test(week.text)
      && !/ h \d+ min ago|\d{3,} h /.test(week.text) && !/[a-z]: [A-Z]|\w: Level/.test(week.text), 'a week away: ' + JSON.stringify(week && week.text));
    eq(AH.spanWords(48 * 3600000), '48h', 'two days to the minute still reads in hours');
    eq(AH.spanWords(48 * 3600000 + 60000), '2 days', 'past two days, whole days');
    /* QA pass 9 shot 48: a short hunt's summary read "Kills 5 in 0 min": under a minute says seconds */
    eq([AH.spanWords(50000), AH.spanWords(59999), AH.spanWords(60000)].join(' | '), '50s | 59s | 1m', 'a span under a minute reads in seconds, never 0 min');
    /* N7 (QA audit 2026-11-18, assumed): a week card counting the 8 h the player had already seen. Ruled out: a return to a hunt still running
       renews the stamp on the first stampAway after the card is read (alerts.js holds it AWAY_READ_MS, 8 s), not ten minutes later, so a tab
       killed a minute after the return leaves the return's stamp, and the next line counts from there (played on the local world: 168 h, Level 8 to 9). */
    const readBack = env(T0 + 8 * 3600000 + 20 * 1000);
    ok(AR.stampAway(readBack) === true && readBack.writes[0][1].at === T0 + 8 * 3600000 + 20 * 1000 && readBack.writes[0][1].lv === 10,
      'a return\'s card read 20 s in: the stamp is the return\'s own: ' + JSON.stringify(readBack.writes));
    /* the hunt the player came back to is recorded once, for the coach (hunt-tutorial.js fresh_hunt, launcher.js restsNow) */
    const home = hero({ record: { residue: { coach: { read: ['x'] } } } });
    ok(AR.markBack(home, 's-1') === true && home.writes[0][0] === 'coach' && home.writes[0][1].back === 's-1' && home.writes[0][1].read[0] === 'x', 'the return is marked, the reads kept: ' + JSON.stringify(home.writes));
    home.record = { residue: { coach: { read: ['x'], back: 's-1' } } };
    ok(AR.markBack(home, 's-1') === false, 'the same return is marked once');
    eq(CS.sanitizeResidueField('coach', { back: 's-1', read: [] }), { back: 's-1' }, 'the mark survives the residue');
    eq(CS.sanitizeResidueField('coach', { back: 'x; drop' }), {}, 'a forged mark is dropped');
    ok(AR.awayRecapOf(env(T0 + 5 * 60 * 1000)) === null, 'a reload five minutes later is not an absence');
    ok(AR.awayRecapOf(env(T0 + H2, false, 's-2')) === null, 'another hunt is never compared with the old one');
    /* the stamp: written when the page is left; on screen only a new hunt's, and one per absence's length for a tab killed with no goodbye; bounded on the way in */
    const MIN = 60 * 1000;
    /* the cadence on one Level: the stamp holds the Level the server says now (10) */
    const atLevel = (now) => Object.assign(env(now), { record: { residue: { awaySeen: { ...stamp, lv: 10 } } } });
    const cs = atLevel(T0 + 9 * MIN);
    ok(AR.stampAway(cs) === false && cs.writes.length === 0, 'a hunt on screen does not renew a stamp 9 minutes old');
    /* A LEVEL IN VIEW RENEWS IT (newcomer audit 2026-12-05: three heroes off screen read "Level 5 → 10" on the away card, the one on screen
       "8 → 10"): a stamp whose Level the server has moved is renewed at once, so the card starts from the Level held at the leave */
    const leveled = env(T0 + 2 * MIN);
    ok(AR.stampAway(leveled) === true && leveled.writes[0][1].lv === 10 && leveled.writes[0][1].at === T0 + 2 * MIN,
      'a Level gained in view (5 to 10) two minutes after the stamp renews it at once: ' + JSON.stringify(leveled.writes));
    const back9 = AR.awayRecapFrom(atLevel(T0 + H2), { ...stamp, lv: 10, xp: XP_NOW - 7 });
    ok(!!back9 && !/Level \d+ to/.test(back9.text), 'a stamp renewed at the Level held says no Level the absence did not gain: ' + JSON.stringify(back9 && back9.text));
    const due = env(T0 + 10 * MIN);
    ok(AR.stampAway(due) === true && due.writes[0][0] === 'awaySeen' && due.writes[0][1].at === T0 + 10 * MIN && due.writes[0][1].gold === 1956
      && due.writes[0][1].xp === XP_NOW && due.writes[0][1].lv === 10,
      'a hunt on screen renews it at the shortest absence the line speaks of, with the server numbers (its Level too): ' + JSON.stringify(due.writes));
    /* QA pass 8 (one window for every hero): renewed with another hero's stamp, a running hunt's stamp is renewed whatever its age */
    const along = env(T0 + 5 * MIN);
    ok(AR.stampAway(along, false, null, true) === true && along.writes[0][1].at === T0 + 5 * MIN, 'a stamp renewed with another hero is written at once: ' + JSON.stringify(along.writes));
    const fresh = env(T0 + 1000, false, 's-2');
    ok(AR.stampAway(fresh) === true && fresh.writes[0][1].s === 's-2', 'a hunt not stamped yet is stamped at once, so a killed tab still has an answer');
    const flicker = atLevel(T0 + 30 * 1000);
    ok(AR.stampAway(flicker, true) === false && flicker.writes.length === 0, 'leaving 30 s after the last stamp writes nothing (a page flickering in and out of view)');
    const left = atLevel(T0 + 90 * 1000);
    ok(AR.stampAway(left, true) === true && left.writes[0][1].at === T0 + 90 * 1000, 'leaving 90 s after it writes now: ' + JSON.stringify(left.writes));
    /* A HUNT THAT ENDED IN VIEW: one last stamp with its final numbers, or the return credits what the player watched; never over a line still due */
    const endedAt = (now, end, o) => { const c = env(now, true); const r = c.read; c.read = (k) => (k === 'hunt' ? { ...r(k), session: { end_reason: 'stamina', ended_at: new Date(end).toISOString() } } : r(k)); return Object.assign(c, o); };
    const seenEnd = endedAt(T0 + 5 * MIN, T0 + 4 * MIN);
    ok(AR.stampAway(seenEnd) === true && seenEnd.writes[0][1].at === T0 + 5 * MIN, 'a hunt seen ended takes one last stamp: ' + JSON.stringify(seenEnd.writes));
    /* PAST ITS END (audit 2026-11-29 R-01): a hunt that ended on its own is renewed as a running one is, so the night after it counts from the
       leave; never more than once a LEAVE_EVERY_MS on the way out, or a STAMP_EVERY_MS in view */
    const stamped = endedAt(T0 + 5 * MIN + 30 * 1000, T0 + 4 * MIN);
    stamped.record = { residue: { awaySeen: { ...stamp, at: T0 + 5 * MIN } } };
    ok(AR.stampAway(stamped, true) === false, 'leaving 30 s after the stamp past the end writes nothing (a page flickering in and out of view)');
    const leftLater = endedAt(T0 + 40 * MIN, T0 + 4 * MIN);
    leftLater.record = { residue: { awaySeen: { ...stamp, at: T0 + 5 * MIN } } };
    ok(AR.stampAway(leftLater, true) === true && leftLater.writes[0][1].s === 's-1' && leftLater.writes[0][1].at === T0 + 40 * MIN,
      'leaving 35 min after the end renews the stamp past the end, so the night counts from the leave: ' + JSON.stringify(leftLater.writes));
    const inView = endedAt(T0 + 14 * MIN, T0 + 4 * MIN);
    inView.record = { residue: { awaySeen: { ...stamp, at: T0 + 5 * MIN } } };
    ok(AR.stampAway(inView) === false, 'in view, a stamp past the end nine minutes old is kept');
    const handLeft = endedAt(T0 + 40 * MIN, T0 + 4 * MIN);
    handLeft.read = ((r) => (k) => (k === 'hunt' ? { ...r(k), session: { end_reason: 'left', ended_at: new Date(T0 + 4 * MIN).toISOString() } } : r(k)))(handLeft.read);
    handLeft.record = { residue: { awaySeen: { ...stamp, at: T0 + 5 * MIN } } };
    ok(AR.stampAway(handLeft, true) === false, 'a hunt the player left by hand never writes again, however often the page is left');
    const early = endedAt(T0 + 3 * MIN, T0 + 4 * MIN);
    ok(AR.stampAway(early) === false, 'a browser clock short of the end stamps nothing: a stamp that did not pass the end would write itself again from its own listeners, for ever');
    const lineDue = endedAt(T0 + H2, T0 + H2 - 5 * MIN);
    ok(AR.stampAway(lineDue) === false, 'a stamp the return line still reads is kept: a new one would say the same hunt again');
    ok(CS.RESIDUE_FIELDS.includes('awaySeen'), 'awaySeen must be in RESIDUE_FIELDS');
    eq(CS.sanitizeResidueField('awaySeen', { s: 'x; drop', at: 1, xp: 2 }), {}, 'a forged session id is dropped');
    eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, xp: -3, gold: 9, kills: 1.5, extra: 1 }), { s: 's-1', at: 5, gold: 9 }, 'a stamp is shaped and bounded');
    eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, xp: 3, lv: 7 }), { s: 's-1', at: 5, xp: 3, lv: 7 }, 'the stamp keeps the Level the server said');
    eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, lv: 2.5 }), { s: 's-1', at: 5 }, 'and only a whole one');
    /* A HUNT OVER BEFORE THE PLAYER LEFT IS NO PART OF THE ABSENCE (crafter's panel 2026-11-01): none of its figures is said. One that ended on
       its own says the night after it (audit 2026-11-29 R-01): the hero waited in town, when and why the hunt ended, nothing earned. */
    const overBefore = endedAt(T0 + H2, T0 - 5 * MIN);
    const night = AR.awayRecapOf(overBefore);
    ok(night && night.text === 'Away 2h · Brannoc waited in town · Hunt Ended 2h 5m ago · Out of stamina' && night.facts.idle === true
      && !night.facts.xp && !night.facts.gold && !night.facts.kills && !night.facts.lvTo,
      'a hunt that ended on its own before the stamp: the night after it, no figure: ' + JSON.stringify(night));
    /* THE CARD NEVER OUTLIVES ITS WORDS (friends' panel): what the hunt does now is the record's; a hunt that ends with the card up takes the card. */
    const up = AR.awayRecapOf(withStamina(env(T0 + H2), 3 * 3600000));
    ok(AR.awayLineNow(withStamina(env(T0 + H2), 2 * 3600000), up) === up.said + ' · Still hunting, 2h of stamina left', 'the stamina is the record\'s now');
    ok(AR.awayLineNow(env(T0 + H2, true), up) === null && AR.awayLineNow(env(T0 + H2, false, 's-2'), up) === null, 'the hunt over, or another one open: the card goes');
    /* AN END THAT IS PART OF THE RETURN KEEPS THE CARD (audit 2026-11-15 F9: stamina ran out as the player came back, the settle ended the hunt seconds after the card came up, and "Level 17 to 24" went with it):
       dated by the server within two minutes of the card, the card stays, says the hunt ended and keeps what happened; dated later, the player watched it end and the card goes. */
    const endedNow = (ms) => withStamina(env(T0 + H2 + ms, true), 0, new Date(T0 + H2 + ms).toISOString());
    const settled = AR.awayLineNow(endedNow(27000), up);
    ok(typeof settled === 'string' && settled.startsWith(up.said) && /Hunt Ended/.test(settled) && !/Still hunting/.test(settled), 'a hunt the settle ended 27 s after the return keeps its card and its numbers: ' + JSON.stringify(settled));
    ok(AR.awayLineNow(endedNow(10 * MIN), up) === null, 'a hunt that ended ten minutes into the visit takes the card');
    const upEnded = AR.awayRecapOf(env(T0 + H2, true));
    ok(typeof AR.awayLineNow(env(T0 + H2, true), upEnded) === 'string', 'a card about a hunt that ended while away stays');
  });
  /* THE SERVER'S WATCHED MARK (AR-6 follow-up, 1060-watched-stamp.sql): a crash or an OS kill loses the goodbye, and the page's last stamp is
     then its last in-view renewal, up to ten minutes before the close. The return is judged from the later of that stamp and the mark the
     server took at the last viewed ask (the `watched` section), so the watched minutes are never counted as away. */
  t('R3w a lost goodbye: the return counts from the server\'s watched mark, never from a renewal ten minutes old', () => {
    const T0 = 1_800_000_000_000, MIN = 60 * 1000, H2 = 2 * 3600 * 1000;
    /* the page's last stamp: the in-view renewal at T0; the player watched nine minutes more, then the tab died with no goodbye */
    const renewal = { s: 's-1', at: T0, xp: XP.charXpForLevel(6), lv: 6, gold: 814, sp: 100, kills: 100 };
    const XP_SEEN = XP.charXpForLevel(7) + 40, XP_NOW = XP.charXpForLevel(12) + 7;
    const mark = { s: 's-1', at: T0 + 9 * MIN, xp: XP_SEEN, lv: 7, h: 'meadowbrook_thicket', gold: 1500, sp: 300, kills: 400 };
    const back = (now, watched, residue = renewal) => ({ record: { residue: { awaySeen: residue } }, writes: [],
      setResidue(f, v) { this.writes.push([f, v]); return true; }, serverNow: () => now,
      read: (k) => ({ name: 'Brannoc', state: { level_xp: XP_NOW, gold: 99999 }, level: { xp: XP_NOW, level: 12, into: 7, need: 5000 },
        hunt: { session_id: 's-1', hunt_id: 'meadowbrook_thicket', ended: false, session: {}, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 644, coins: 1956, waste: 400 } }, watched })[k] });
    const line = AR.awayRecapOf(back(T0 + H2, mark));
    ok(line && /^Away 1h 51m · Brannoc hunted Meadowbrook Thicket · Level 7 to 12, /.test(line.text)
      && line.facts.xp === XP_NOW - XP_SEEN && line.facts.gold === (1956 - 1500) - (400 - 300) && line.facts.kills === 244 && line.at === T0 + 9 * MIN,
      'the absence and its numbers count from the server\'s mark, not the renewal: ' + JSON.stringify(line && { text: line.text, facts: line.facts, at: line.at }));
    ok(line && line.facts.xp < XP_NOW - renewal.xp && line.id === 'away:s-1:' + (T0 + 9 * MIN), 'the nine watched minutes are not counted as away: ' + JSON.stringify(line && line.id));
    /* a landed goodbye is later than the last ask: the page's own stamp wins, as before */
    const bye = { ...renewal, at: T0 + 9 * MIN + 10 * 1000, xp: XP_SEEN + 5, lv: 7 };
    const byeLine = AR.awayRecapOf(back(T0 + H2, mark, bye));
    ok(byeLine && byeLine.at === bye.at && byeLine.facts.xp === XP_NOW - bye.xp, 'a goodbye that landed is the later stamp and is judged from: ' + JSON.stringify(byeLine && byeLine.facts));
    /* no mark (a hero being watched, a server before 1060), or a malformed one: the page's own stamp, as before */
    for (const w of [null, undefined, { s: 's-1', at: 'x', xp: 1 }, { s: 's-1', at: T0 + MIN, xp: -1 }, [mark]]) {
      const own = AR.awayRecapOf(back(T0 + H2, w));
      ok(own && own.at === T0 && own.facts.xp === XP_NOW - renewal.xp, 'no usable mark (' + JSON.stringify(w) + '): the renewal decides: ' + JSON.stringify(own && own.facts));
    }
    /* the mark's own session is a hunt the page stamped, so the return is no "return no stamp covers"; it is judged, and settled */
    ok(AR.backWithNoStamp(back(T0 + H2, mark, null)) === false && AR.awaySettled(back(T0 + H2, mark, null)) === true,
      'a hunt only the server marked is a stamped hunt, judged at once');
    const onlyServer = AR.awayRecapOf(back(T0 + H2, mark, null));
    ok(onlyServer && onlyServer.at === T0 + 9 * MIN, 'with no page stamp at all, the server\'s mark is the baseline: ' + JSON.stringify(onlyServer && onlyServer.at));
    /* the page renews ITS OWN stamp by its own clock: the mark never stands in for it (stampAway reads only the residue) */
    const due = back(T0 + 10 * MIN, mark);
    ok(AR.stampAway(due) === true && due.writes[0][1].at === T0 + 10 * MIN, 'the page\'s renewal is due by its own stamp, whatever the server marked: ' + JSON.stringify(due.writes));
    /* A LOOK OF SECONDS ENDS NO ABSENCE (QA pass 11, played: "Torr +20,431" for 30 min beside "Ysolde +413,521" for ten hours): a page in view renews every
       hero's stamp, so a mark more than a renewal past its hero's own was taken in a look too short to; the stamp stands, as every unviewed hero's does */
    const far = { ...mark, at: T0 + 100 * MIN };
    const looked = AR.awayRecapOf(back(T0 + H2, far)), other = AR.awayRecapOf(back(T0 + H2, null));
    eq([looked && looked.at, looked && looked.facts.gone], [other.at, other.facts.gone], 'the hero looked at and the hero not tell one span');
    const lastSession = AR.awayRecapOf(back(T0 + H2, { ...far, at: T0 + H2 - 30 * MIN }, { ...renewal, s: 's-0' }));
    ok(lastSession && lastSession.at === T0 + H2 - 30 * MIN, 'a stamp of another hunt is no baseline: the mark of this one is');
  });
  /* A NEW HERO'S FIRST RETURN (designer 2026-11-10, the first ten minutes): its first away line speaks after 3 minutes, every later one after 10. */
  t('R3e a new hero\'s first away line speaks after 3 minutes away, and only on its first return', () => {
    const T0 = 1_800_000_000_000, MIN = 60 * 1000;
    const stamp = { s: 's-1', at: T0, xp: XP.charXpForLevel(3), lv: 3, gold: 10, sp: 0, kills: 30 };
    const hero = (now, coach, xpNow = XP.charXpForLevel(4) + 5, was = stamp) => ({ record: { residue: Object.assign({ awaySeen: was }, coach ? { coach } : {}) }, writes: [],
      setResidue(f, v) { this.writes.push([f, v]); return true; }, serverNow: () => now,
      read: (k) => ({ name: 'Odalys', state: { level_xp: xpNow }, level: { xp: xpNow, level: XP.charLevelFromXp(xpNow), into: 0, need: 1 }, hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: false, session: {}, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 70, coins: 40, waste: 0 } } })[k] });
    eq(AR.FIRST_AWAY_MIN_MS, 3 * MIN, 'the first return speaks from three minutes');
    ok(AR.awayRecapOf(hero(T0 + 3 * MIN - 1000)) === null, 'under three minutes away is a look, not an absence');
    const first = AR.awayRecapOf(hero(T0 + 3 * MIN));
    ok(first && /^Away 3m · Odalys hunted Mill Cellar · Level 3 to 4, /.test(first.text) && /40 kills/.test(first.text) && /\+30 gold/.test(first.text),
      'a new hero back after three minutes is told, from the server\'s numbers: ' + JSON.stringify(first && first.text));
    ok(first && first.minutes === 3 && first.levels === 1 && first.at === T0, 'the line carries its minutes, its Levels and its stamp: ' + JSON.stringify(first));
    /* the hero left at Level 4 and is back at 5: new by the STAMP's Level, not the Level it returns at */
    ok(AR.awayRecapOf(hero(T0 + 4 * MIN, null, XP.charXpForLevel(5) + 1, { ...stamp, xp: XP.charXpForLevel(4), lv: 4 })), 'left at Level 4, back at Level 5 after four minutes: told');
    ok(AR.awayRecapOf(hero(T0 + 5 * MIN, null, XP.charXpForLevel(6), { ...stamp, xp: XP.charXpForLevel(5), lv: 5 })) === null, 'a hero past the first hour keeps ten minutes');
    /* told once: the return is recorded with its stamp, the same stamp still reads its line, and every later stamp waits ten minutes */
    const home = hero(T0 + 3 * MIN);
    ok(AR.markBack(home, 's-1', T0) === true && home.writes[0][1].back === 's-1' && home.writes[0][1].backAt === T0, 'the return is recorded with the stamp it was told from: ' + JSON.stringify(home.writes));
    const told = { back: 's-1', backAt: T0 };
    ok((AR.awayRecapOf(hero(T0 + 3 * MIN, told)) || {}).id === first.id, 'judged again inside its own write, the first return says the same line');
    const later = { ...stamp, at: T0 + 20 * MIN };
    ok(AR.awayRecapOf(hero(T0 + 25 * MIN, told, undefined, later)) === null, 'a second return five minutes long says nothing');
    ok(AR.awayRecapOf(hero(T0 + 30 * MIN, told, undefined, later)), 'and speaks at ten, as ever');
    ok(AR.awayRecapOf(hero(T0 + 25 * MIN, { back: 's-0' }, undefined, later)) === null, 'a return told in an older hunt counts too');
    /* in view the stamp is renewed as often as the shortest absence the line speaks of, so a tab killed with no goodbye overstates by less than that */
    /* (on the Level it holds: a stamp of another Level is renewed at once, R3) */
    const held = { ...stamp, lv: 4 };
    ok(AR.stampAway(hero(T0 + 2 * MIN, undefined, undefined, held)) === false, 'a new hero\'s stamp two minutes old is not renewed');
    ok(AR.stampAway(hero(T0 + 3 * MIN, undefined, undefined, held)) === true, 'at three minutes it is');
    ok(AR.stampAway(hero(T0 + 9 * MIN, told, undefined, held)) === false, 'after the first return, every ten minutes again');
    eq(CS.sanitizeResidueField('coach', { back: 's-1', backAt: 5 }), { back: 's-1', backAt: 5 }, 'the stamp of the return survives the residue');
    eq(CS.sanitizeResidueField('coach', { backAt: 5 }), {}, 'never without its return');
    eq(CS.sanitizeResidueField('coach', { back: 's-1', backAt: -1 }), { back: 's-1' }, 'and bounded');
  });
  t('R3b the away line for a hero at a job, from two server answers; a fuel run\'s stamp from before the old Inner Flame retired says nothing (09-crafting 4.17)', () => {
    const T0 = 1_800_000_000_000, H2 = 2 * 3600 * 1000, H4 = 4 * 3600 * 1000, MIN = 60 * 1000;
    const iso = (ms) => new Date(ms).toISOString();
    const ID = '11111111-1111-4111-8111-111111111111';
    const job = { id: ID, recipe: 'fish_b0', name: 'Catch Shrimp', face: 'shrimp', trade: 'fishing', band: 0, count: 143, fee: 0, started_at: iso(T0), ends_at: iso(T0 + H4) };
    const hero = (now, open, stamp, hunt = null) => ({
      slot: 0, writes: [], record: { residue: { awaySeen: stamp } },
      setResidue(f, v) { this.writes.push([f, v]); return true; },
      serverNow: () => now,
      read: (k) => ({ name: 'Tess', state: { active_kind: 'idle', active_id: null }, trade_jobs: { trades: {}, job: open ? job : null }, hunt })[k],
    });
    const stamp = { s: 'town:job:' + ID, at: T0, h: 'fish_b0' };
    /* a hero who has never hunted: no hunt section at all */
    const back = AR.awayRecapOf(hero(T0 + H2, true, stamp));
    ok(back && /^Away 2h · Tess at work: Catch Shrimp · /.test(back.text), 'the job line: ' + JSON.stringify(back && back.text));
    ok(back && back.action === 'work' && back.button === 'Change or Stop Job' && back.session === null && back.id === 'away:town:job:' + ID + ':' + T0, 'it opens the Work window and is shown once: ' + JSON.stringify(back));
    /* past its end and not collected yet: the line waits for the server's read */
    const due = hero(T0 + H4 + 5 * MIN, true, stamp);
    ok(AR.awayRecapOf(due) === null && AR.awaySettled(due) === false, 'nothing is judged before the server collects the job');
    ok(AR.awaySettled(hero(T0 + 5 * MIN, true, stamp)) === true, 'a look under ten minutes is no absence: nothing is waited for');
    const ended = hero(T0 + H2, true, stamp, { session_id: 's-old', hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'left', ended_at: iso(T0 - MIN) }, hero: {}, pose: { units: [] } });
    ok(/at work: Catch Shrimp/.test((AR.awayRecapOf(ended) || {}).text || '') && !/hunt/i.test(AR.awayRecapOf(ended).text), 'the job, never the hunt that ended before it: ' + JSON.stringify(AR.awayRecapOf(ended)));
    /* the stamp: the job going now, at the server's clock, renewed no oftener than a hunt's */
    const going = hero(T0 + 11 * MIN, true, stamp);
    eq([AR.stampAway(going), going.writes[0] && going.writes[0][1]], [true, { s: stamp.s, at: T0 + 11 * MIN, h: 'fish_b0', j: ['fish_b0|0|'], tl: [] }], 'a job is stamped at the server\'s clock');
    ok(AR.stampAway(hero(T0 + 9 * MIN, true, stamp)) === false, 'and renewed no oftener than a hunt');
    const stopped = hero(T0 + 3 * MIN, false, stamp);
    ok(AR.stampAway(stopped) === true && stopped.writes[0][1].s === 'idle', 'a job stopped in view leaves nothing for the next return: ' + JSON.stringify(stopped.writes));
    /* the card: a job still running goes when the record says otherwise */
    ok(AR.awayLineNow(hero(T0 + H2, true, stamp), back) === back.text, 'a job still running keeps its card');
    ok(AR.awayLineNow(hero(T0 + H2, false, stamp), back) === null, 'stopped since: the card goes');
    /* a fuel run's stamp (the old Inner Flame skill and its runs retired, lane/cloud-retire-flame-skill 2026-12-05) or a gathering stamp from
       before the bench cut: no town work any more, so no line and nothing to wait for */
    for (const s of ['town:artisan:fuel_bones', 'town:gather:copper_rock']) {
      const old = hero(T0 + 8 * 3600 * 1000, false, { s, at: T0, sx: 1, sl: 1, n: 10 });
      ok(AR.awayRecapOf(old) === null && AR.awaySettled(old) === true, 'a retired town stamp raised a line or waited for one: ' + s);
    }
    /* `sx`/`sl` with `k`: a training session's skill; `n`: the Remains a flame hunt had burned (away-recap.js awayStampOf) */
    eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, sx: 9, sl: 3, n: 1, k: 'melee', extra: 1 }), { s: 's-1', at: 5, sx: 9, sl: 3, n: 1, k: 'melee' }, 'a stamp\'s skill and Remains survive the residue');
    eq(CS.sanitizeResidueField('awaySeen', { s: 'town:job:x', at: 5, sx: -1, n: 1.5 }), { s: 'town:job:x', at: 5 }, 'and are bounded');
  });

  /* THE HOOK, COUNTED (designer 2026-11-10: the funnel's three missing steps), sent from the alert centre, which sees the page go and the line come up */
  t('R6 the funnel hears a page left over an open hunt, the away line coming up and a gear find, with no name in any of them', () => {
    const T0 = 1_800_000_000_000, MIN = 60 * 1000;
    const world = (loot, ended) => {
      const env = { name: 'Odalys', state: { level_xp: XP.charXpForLevel(4) + 5 }, level: { xp: XP.charXpForLevel(4) + 5, level: 4, into: 5, need: 1 }, hunt_analyzer: { hero: { kills: 70, coins: 40 } },
        hunt: { session_id: 's-1', hunt_id: 'mill_cellar', ended: !!ended, session: ended ? { end_reason: 'left' } : {}, hero: {}, pose: { units: [] }, loot } };
      const subs = new Set(), sent = [];
      const hero = { slot: 0, env, record: { residue: { awaySeen: { s: 's-1', at: T0, xp: XP.charXpForLevel(3), lv: 3, gold: 10, kills: 30 } } },
        read: (k) => env[k], serverNow: () => T0 + 4 * MIN, flushResidue: () => Promise.resolve(),
        setResidue(f, v) { this.record = { residue: Object.assign({}, this.record.residue, { [f]: v }) }; return true; },
        subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
      const account = { viewed: 0, character: () => hero, characters: () => [hero], subscribe: () => () => {} };
      const centre = AL.createAlertCenter(account, { track: (name, props, scope) => sent.push([name, props, scope]), clock: () => 9.6 * MIN });
      return { hero, centre, sent, of: (n) => sent.filter((e) => e[0] === n).map((e) => e[1]), tell: () => { for (const fn of subs) fn(hero, 'changed'); } };
    };
    const w = world([]);
    /* the away line came up on the return (a new hero, four minutes away): its minutes, whether the hunt still runs, the Levels gained */
    ok(w.centre.list().some((a) => a.kind === 'away'), 'the return raised no away line: ' + JSON.stringify(w.centre.list().map((a) => a.kind)));
    eq(w.of('away_recap_shown'), [{ slot: 0, minutes: 4, still_hunting: true, levels: 1 }], 'the away line coming up is counted');
    eq(w.sent.find((e) => e[0] === 'away_recap_shown')[2], 'away:s-1:' + T0, 'once per line');
    /* a find: gear new in the open hunt's loot since this page first read it; junk is no find, and it is counted once */
    w.hero.env.hunt = Object.assign({}, w.hero.env.hunt, { loot: [{ item: 'rat_tail', count: 9 }] }); w.tell();
    eq(w.of('first_gear_found'), [], 'a rat tail is not gear');
    w.hero.env.hunt = Object.assign({}, w.hero.env.hunt, { loot: [{ item: 'rat_tail', count: 9 }, { item: 'apprentice_helmet', count: 1 }] }); w.tell(); w.tell();
    eq(w.of('first_gear_found'), [{ slot: 0, hunt: 'mill_cellar', item: 'apprentice_helmet', level: 4 }], 'a piece of gear in the hunt\'s loot is a find, told once');
    eq(w.sent.find((e) => e[0] === 'first_gear_found')[2], 'gear:0', 'once per hero');
    const had = world([{ item: 'bronze_helm', count: 1 }]);
    had.tell();
    eq(had.of('first_gear_found'), [], 'gear already in the loot when the page first read the hunt is the return\'s news, not a find');
    /* the page goes over an open hunt: hidden, then closed, each with the ground, the Level and the minutes this page was up */
    w.centre.leaving({ hidden: true }); w.centre.leaving();
    eq(w.of('left_with_hunt_running'), [{ slot: 0, hunt: 'mill_cellar', level: 4, minutes: 10, how: 'hidden' }, { slot: 0, hunt: 'mill_cellar', level: 4, minutes: 10, how: 'closed' }], 'leaving over an open hunt is counted');
    eq(w.sent.filter((e) => e[0] === 'left_with_hunt_running').map((e) => e[2]), ['left:hidden:0', 'left:closed:0'], 'once hidden and once closed, per hero');
    const over = world([], true);
    over.centre.leaving();
    eq(over.of('left_with_hunt_running'), [], 'a page left with the hunt over is not the hook');
    ok(!/Odalys/.test(JSON.stringify(w.sent)), 'an event carries the hero\'s name: ' + JSON.stringify(w.sent));
    /* R6y (QA pass 9, "forgotten on reload"; fit bar C2): a page left with its away card up keeps the card unread (it is saved as told only
       when it is closed); a line said or closed meanwhile stays in the saved list (the old snapshot put back lost it, so the next load raised it again) */
    const young = world([]);
    young.centre.say(young.hero, { id: 'party:n-9', kind: 'party', session: null, text: 'Bram left the party' });
    young.centre.leaving();
    const kept = ((young.hero.record.residue || {}).alerts || {}).seen || [];
    ok(kept.includes('party:n-9') && !kept.includes('away:s-1:' + T0), 'R6y a young card\'s leave saved ' + JSON.stringify(kept));
    w.centre.destroy(); had.centre.destroy(); over.centre.destroy(); young.centre.destroy();
  });

  /* R6t (designer re-read 2026-12-11: the Level 5 Talent line was still up at Level 10): a hero's next Talent line REPLACES its last, and a
     fading line past its time goes on the next read even when its timer never ran (a hidden tab holds timers back) */
  t('R6t a Talent line is replaced by the next Level\'s and a faded line goes on the next read', () => {
    let now = 0;
    const subs = new Set();
    const hero = { slot: 0, env: { name: 'Odalys' }, record: { residue: {} }, read: (k) => hero.env[k], serverNow: () => 0, flushResidue: () => Promise.resolve(),
      setResidue(f, v) { this.record = { residue: Object.assign({}, this.record.residue, { [f]: v }) }; return true; },
      subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
    const centre = AL.createAlertCenter({ viewed: 0, character: () => hero, characters: () => [hero], subscribe: () => () => {} }, { track: () => {}, clock: () => now });
    const talents = () => centre.list().filter((a) => a.kind === 'talent').map((a) => a.text);
    centre.say(hero, { id: 'talent:5:4', kind: 'talent', session: null, text: 'Odalys: 1 Talent point spent as suggested (Level 5)' });
    now = 10_000;
    centre.say(hero, { id: 'talent:10:9', kind: 'talent', session: null, text: 'Odalys: 5 Talent points spent as suggested (Level 10)' });
    eq(talents(), ['Odalys: 5 Talent points spent as suggested (Level 10)'], 'the Level 10 line replaced the Level 5 one');
    centre.say(hero, { id: 'party:n-1', kind: 'party', session: null, text: 'Bram left the party' });
    now = 10_000 + 30_000;
    for (const fn of subs) fn(hero, 'changed');
    eq(talents(), [], 'the Talent line past its 30 s fade went on the next read');
    centre.destroy();
  });

  /* ── R3y: A TRAINING SESSION IS NO HUNT (Tyler 2026-11-16: a yard session's away line read "You went 10 minutes without landing a
     blow, so you headed home. Check your weapon, your ammo and your action bar."): the away line, the alert and the end label say
     training, never a hunt's words; a running yard raises no supply line (it spends none) ── */
  t('R3y a training session\'s away line and alert speak of training, never of a hunt', () => {
    const T0 = 1_800_000_000_000, H2 = 2 * 3600 * 1000;
    const HUNTISH = /hunt|headed home|came home|blow|ammo|action bar|stamina/i;
    const env = (huntId, ended, reason) => ({ name: 'Wren', state: { level_xp: XP.charXpForLevel(30) }, level: { xp: XP.charXpForLevel(30), level: 30, into: 0, need: 1 },
      hunt: { session_id: 's-y', hunt_id: huntId, ended: !!ended, session: ended ? { end_reason: reason } : {}, hero: {}, pose: { units: [] } },
      stamina: { ms: 3600000, max_ms: 43200000 },
      /* a bow with nothing loaded and nothing carried: a hunt would warn of it */
      hunt_settings: { preset: 0, presets: [], role: 'ranger', slots: [], store: [] }, equipment: { weapon: 'practice_bow' }, inventory: {} });
    const hero = (e, stamp) => ({ slot: 0, env: e, record: { residue: stamp ? { awaySeen: { s: 's-y', at: T0, xp: XP.charXpForLevel(30), lv: 30 } } : {} },
      read: (k) => e[k], serverNow: () => T0 + H2, flushResidue: () => Promise.resolve(),
      setResidue(f, v) { this.record = { residue: Object.assign({}, this.record.residue, { [f]: v }) }; return true; }, subscribe: () => () => {} });
    /* the away line: what it did, and why it ended, in training's words ('hours': the Duration the player picked) */
    for (const [reason, want] of [['no_fight', /Training ended$/], ['gold_out', /Training ended \(no gold for the next hour\)$/], ['hours', /Training ended \(Duration reached\)$/], ['left', /Training stopped$/]]) {
      const line = AR.awayRecapOf(hero(env('training_yard_ranged', true, reason), true));
      ok(line && /^Away 2h · Wren trained Ranged at the Training Yard · /.test(line.text) && want.test(line.text) && !HUNTISH.test(line.text),
        'a yard session ended ' + reason + ': ' + JSON.stringify(line && line.text));
    }
    const still = AR.awayRecapOf(hero(env('training_house_magic', false), true));
    ok(still && /Wren trained Magic on the House Dummy · Still training$/.test(still.text) && !HUNTISH.test(still.text), 'a session still running: ' + JSON.stringify(still && still.text));
    /* the alert of a hero not on screen: the label, and Training's own door (never the hunt's restart) */
    const centreOf = (e) => AL.createAlertCenter({ viewed: 1, character: () => hero(e, false), characters: () => [hero(e, false)], subscribe: () => () => {} }, { track: () => {}, clock: () => 0 });
    for (const [reason, want] of [['gold_out', 'Wren: Training ended (no gold for the next hour)'], ['no_fight', 'Wren: Training ended'], ['hours', 'Wren: Training ended (Duration reached)']]) {
      const c = centreOf(env('training_yard_ranged', true, reason));
      const lines = c.list();
      ok(lines.length === 1 && lines[0].kind === 'trained' && lines[0].text === want && lines[0].action === 'training', 'a yard session ended ' + reason + ' alerts ' + JSON.stringify(lines));
      c.destroy();
    }
    /* a running yard with a bow and nothing to shoot says nothing; the same bow on a hunt is warned (the control) */
    const yard = centreOf(env('training_yard_ranged', false)), hunt = centreOf(env('mill_cellar', false));
    ok(yard.list().length === 0, 'a running yard raised ' + JSON.stringify(yard.list().map((a) => a.text)));
    ok(hunt.list().some((a) => a.kind === 'low'), 'CONTROL: a bow with nothing to shoot on a hunt raised ' + JSON.stringify(hunt.list().map((a) => a.text)));
    yard.destroy(); hunt.destroy();
  });

  /* ── R3c/R3d: what the hero did AFTER the hunt (src/shell/after-hunt.js, designer re-read 2026-11-11 #2: the second night's
     "The hunt has ended 5 h 45 min ago" said nothing of the hero idle in town, nor what would have filled the time) ── */
  const T0 = 1_800_000_000_000, MIN = 60 * 1000, H = 60 * MIN;
  const iso = (ms) => new Date(ms).toISOString();
  const END = T0 + 3 * H + 14 * MIN;                                   // the hunt ran 3 h 14 min on the server
  const idleSince = (ms) => ({ active_kind: 'idle', active_id: null, active_since: iso(ms) });
  /* the client's one town pointer kind left (after-hunt.js TOWN_KINDS): no gathering node since 09 4.17, no fuel run since the old Inner Flame
     retired (lane/cloud-retire-flame-skill, 2026-12-05). `fueling` is a fuel run's pointer the server still names from before: no words. */
  const mining = (ms) => ({ active_kind: 'training', active_id: 'melee', active_since: iso(ms) });
  const fueling = (ms) => ({ active_kind: 'artisan', active_id: 'fuel_bones', active_since: iso(ms) });
  const wrenna = (now, state, reason = 'stamina', o = {}) => Object.assign({
    slot: 0, writes: [], record: { residue: { awaySeen: { s: 's-1', at: T0, xp: XP.charXpForLevel(10), lv: 10, gold: 0, kills: 0 } } },
    setResidue(f, v) { this.writes.push([f, v]); return true; },
    serverNow: () => now,
    read: (k) => ({ name: 'Wrenna', state, level: { xp: XP.charXpForLevel(11), level: 11, into: 0, need: 1 }, stamina: { ms: now - END + (o.left || 0), max_ms: 8 * H },
      hunt: { session_id: o.session || 's-1', hunt_id: o.hunt || 'meadowbrook_thicket', ended: o.open !== true,
        session: o.open ? {} : { end_reason: reason, ended_at: iso(END) }, hero: {}, pose: { units: [] } },
      inventory: o.inventory || null, hunt_settings: o.settings || null,
      hunt_analyzer: { hero: { kills: 900, coins: 0 } } })[k],
  }, o);
  const NOW = T0 + 9 * H;                                              // the player reopens 9 h after leaving: 5 h 46 min idle
  /* out of stamina, the next line names what uses none and this hero has open (R3n; Wrenna's record sends no yard rate and no field) */
  const STAMINA_NEXT = 'While your stamina refills, you can work a job.';
  t('R3c the browser closed: the away card says the hero waited in town, and the one thing that would have filled it', () => {
    const night = AR.awayRecapOf(wrenna(NOW, idleSince(END + 8000)));
    ok(night && night.text.includes('Hunt Ended · Out of stamina · Waited in town for 5h 46m. '
      + STAMINA_NEXT.replace(/\.$/, '') + ' · Stamina Remaining: 5h 46m')
      && !/ ago\./.test(night.text), 'the second night: ' + JSON.stringify(night && night.text));
    /* the line follows the record while the card is up: the wait grows, and it is the server's clock that says so */
    ok(AR.awayLineNow(wrenna(NOW + 10 * MIN, idleSince(END + 8000)), night).includes('Waited in town for 5h 56m.'), 'the wait is the record\'s now');
    /* the server put the hero back on its gathering job at the walk home's end (active_since = ended_at + travel): it says so, no wait, no advice */
    const went = AR.awayRecapOf(wrenna(NOW, mining(END)));
    ok(went && went.text.includes('Out of stamina · Back to training') && !/Waited|Start mining/.test(went.text),
      'a resumed job: ' + JSON.stringify(went && went.text));
    const fuel = (AR.awayRecapOf(wrenna(NOW, fueling(END))) || {}).text || '';
    ok(/Out of stamina/.test(fuel) && !/Waited in town|Back to |Great Hearth/.test(fuel), 'a retired fuel run\'s pointer is said as nothing: ' + fuel);
    /* one next thing per end reason, by the rules (hunt-sessions.js RESUME_AFTER_END) */
    const nextOf = (reason) => (AR.awayRecapOf(wrenna(NOW, idleSince(END), reason)) || {}).text || '';
    ok(nextOf('hours').includes('You can set a longer hunt, up to the stamina you have left'), 'a set limit: ' + nextOf('hours'));
    ok(nextOf('heals_out').includes('Pack more food next time'), 'out of food: ' + nextOf('heals_out'));
    ok(nextOf('ammo_out').includes('Pack more ammo next time'), 'out of ammo: ' + nextOf('ammo_out'));
    ok(nextOf('runes_out').includes('Pack more runes next time'), 'out of runes: ' + nextOf('runes_out'));
    ok(nextOf('gold_out').includes('Lower the Gold Reserve, or pack supplies'), 'out of gold: ' + nextOf('gold_out'));
    /* an outgrown Cellar (Level 5, the recruits' Level): the tip agrees with the end card's gold press, Recruit your party (re-read 2026-12-10) */
    ok(nextOf('outgrown').includes('Recruit your party, then take it to the Sewer') && !nextOf('outgrown').includes('Recommended'), 'an outgrown ground points at the party: ' + nextOf('outgrown'));
    ok(nextOf('died').includes(PT.t('away.next_died').replace(/\.$/, '')) && !nextOf('died').includes(PT.t('away.next_gather').replace(/\.$/, '')), 'a death points at a safer Risk (QA pass 6): ' + nextOf('died'));
    /* a full bag (played 2026-12-23): When the hunt ends never runs after one, so the way on is room in the bag */
    ok(nextOf('bag_full').includes(PT.t('away.next_bag').replace(/\.$/, '')) && !nextOf('bag_full').includes(PT.t('away.when_ends')), 'a full bag points at room in the bag: ' + nextOf('bag_full'));
    /* never a guess: the player's own end, a pointer moved since the end, a job started later, a state that has not said */
    ok(!/Waited in town|Back to /.test(nextOf('left')), 'leaving is the player\'s own choice and resumes nothing: ' + nextOf('left'));
    ok(!/Waited in town|Back to /.test((AR.awayRecapOf(wrenna(NOW, idleSince(END + 2 * H))) || {}).text || ''), 'idle since long after the end: something happened between');
    ok(!/Waited in town|Back to /.test((AR.awayRecapOf(wrenna(NOW, mining(END + 2 * H))) || {}).text || ''), 'a job started later was not a resume');
    const unsaid = (AR.awayRecapOf(wrenna(NOW, { gold: 5 })) || {}).text || '';
    ok(/Hunt Ended 5h 46m ago · /.test(unsaid) && !/Waited in town|Back to /.test(unsaid), 'no pointer from the server: the old line, nothing guessed: ' + unsaid);
  });
  t('R3d the hunt viewed: the summary card says what came after, from the server\'s pointer', () => {
    const atEnd = AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000)), 's-1');
    eq(atEnd, STAMINA_NEXT, 'watched as it ends: the one next thing, no wait yet');
    const leftOpen = AH.endCardAfter(wrenna(END + 2 * H, idleSince(END + 8000)), 's-1');
    eq(leftOpen, 'Waited in town for 2h. ' + STAMINA_NEXT, 'a page left open on the card');
    eq(AH.endCardAfter(wrenna(END + MIN, mining(END)), 's-1'), 'Back to training', 'a resumed job');
    eq(AH.endCardAfter(wrenna(END + MIN, fueling(END)), 's-1'), '', 'a retired fuel run\'s pointer says nothing');
    eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END), 'stamina', { session: 's-2' }), 's-1'), '', 'an older summary says nothing of today');
    eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END), 'stamina', { open: true }), 's-1'), '', 'a hunt still open: nothing came after');
  });
  /* R3n (the designer's coherence pass 2026-11-15, walk row 6): out of stamina the card named gathering only, the first day's dead moment,
     with the yard and the benches using none. Every other automatic end keeps the gathering line. */
  t('R3n out of stamina, the next line names the yard and the jobs', () => {
    eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000)), 's-1'), STAMINA_NEXT, 'the stamina end');
    eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), 'died'), 's-1'),
      PT.t('away.next_died'), 'a death names the safer Risk (QA pass 6)');
    /* QA pass 6: the summary's coach press read "Next: Defeated", a word and no step; the death card's title is the step */
    const card = /step\('first_death', '([^']*)'/.exec(readFileSync(new URL('../src/data/hunt-tutorial.js', import.meta.url), 'utf8'));
    ok(!!card && card[1] !== 'Defeated' && /Bless/.test(card[1]), 'the death card names its step: ' + (card && card[1]));
    ok(PT.t('away.next_gather').includes(PT.t('away.when_ends')), 'the tip names the hunt page\'s own control: ' + PT.t('away.next_gather'));
  });
  /* R3p (post-140 audit C1): a party end the party's rule chose (1093-party-rule.sql: the leader's "Out of stamina or supplies") fell to the
     gathering tip, stale advice under a party end. It names the switch and the pick that keeps the rest hunting, on the end card and
     the away card alike. */
  t('R3p a party end names the party rule, never the gathering tip', () => {
    const LINE = PT.t('away.next_party'), LEFT = { left: 2 * H };   // two hours of stamina left when the party came home
    /* the switch by its own label and pick, word for word (the v0.2.141 read: "Leave if anyone leaves" named no box on screen) */
    ok(LINE.includes(PT.t('away.line_falls')) && LINE.includes(PT.t('away.line_hunt_on')), 'the line names the switch as the party board labels it: ' + LINE);
    /* the second line's ends (1913: a death or a full bag, Everyone Returns chosen for them) name no switch: a tip never undoes a choice just made */
    for (const o of [{ endReason: 'party_member_died' }, { endReason: 'party_member_left', endWhy: 'bag_full' }]) {
      const a = AH.afterHuntOf(idleSince(END + 8000), Object.assign({ ended: true, endedAtMs: END, huntId: 'meadowbrook_thicket' }, o), END + MIN, null);
      ok(!!a && a.kind === 'waited' && a.next === null, JSON.stringify(o) + ' reads ' + JSON.stringify(a));
    }
    for (const [reason, BOX] of [['party_member_left', LINE]]) {
      eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), reason, LEFT), 's-1'), BOX, 'the end card after ' + reason);
      const away = (AR.awayRecapOf(wrenna(NOW, idleSince(END), reason, LEFT)) || {}).text || '';
      ok(away.includes(BOX.replace(/\.$/, '') + ' · ') && !/When the hunt ends/.test(away), 'the away card after ' + reason + ': ' + away);
      /* R3p-member (QA pass 9): the switch is the leader's, so a member is never told to flip it (its leader's Leave brought the party home
         under All come home, the setting the party picked); the leader still is */
      const seated = (cs, self) => { const r = cs.read; return Object.assign(cs, { read: (k) => (k === 'party' ? { id: '22222222-2222-4222-8222-222222222222', max: 4,
        open: false, leader_seat: 0, self_seat: self, leave_together: true, members: [{ seat: 0, name: 'Bramwell' }, { seat: 1, name: 'Wrenna' }] } : r(k)) }); };
      eq(AH.endCardAfter(seated(wrenna(END + MIN, idleSince(END + 8000), reason, LEFT), 1), 's-1'), '', 'R3p-member a member\'s end card after ' + reason);
      const said = (AR.awayRecapOf(seated(wrenna(NOW, idleSince(END), reason, LEFT), 1)) || {}).text || '';
      ok(!said.includes(BOX) && !/When the hunt ends/.test(said), 'R3p-member a member\'s away card after ' + reason + ': ' + said);
      eq(AH.endCardAfter(seated(wrenna(END + MIN, idleSince(END + 8000), reason, LEFT), 0), 's-1'), BOX, 'R3p-member the leader\'s end card after ' + reason);
      /* R3p-dry (played 2026-12-23): with the rest out of stamina too, "The rest hunt on" would have hunted nobody. The stamina end's line, to every hero */
      for (const [now, own] of [[END + MIN, 0], [NOW, 0], [NOW, 50 * MIN]]) {
        for (const seat of [0, 1]) {
          const card = AH.endCardAfter(seated(wrenna(now, idleSince(END), reason, { left: own }), seat), 's-1');
          ok(card.endsWith(STAMINA_NEXT) && !card.includes(BOX), 'R3p-dry seat ' + seat + ' with ' + own / MIN + ' min left after ' + reason + ': ' + card);
        }
      }
    }
  });
  /* R3t (walk row 7): a 12-hour yard session ended "Set a longer hunt next time, up to the stamina you have." Training uses no stamina
     and stops at its own cap: that end says to start it again, and no other training end gives hunting advice. */
  t('R3t a training session\'s end gives its own line, never a hunt\'s', () => {
    const yard = (reason) => AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), reason, { hunt: 'training_yard_melee' }), 's-1');
    eq(yard('hours'), 'You can start training again.', 'the 12-hour cap');
    eq([yard('gold_out'), yard('server')], ['', ''], 'the purse or the server: the reason says it all');
    eq(AH.endCardAfter(wrenna(END + MIN, mining(END), 'hours', { hunt: 'training_yard_melee' }), 's-1'), 'Back to training', 'a resumed job is still said');
    eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), 'hours'), 's-1'), 'You can set a longer hunt, up to the stamina you have left.', 'a hunt\'s own limit keeps its line');
  });
  /* R3e (Barrow March play-through 2026-11-14): each card's next line fits its end. A boss room is one fight: the Krell win card
     said "Start mining, chopping or fishing before you hunt". A purse run dry with food in the bag the bar never named said
     "pack your own": it was packed, just not on the bar. */
  t('R3e the next line fits the end: a boss room says none, a purse run dry with food off the bar says to put it on', () => {
    eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), 'boss_felled', { hunt: 'krells_hold_hall' }), 's-1'), '', 'Krell\'s Hall won, watched as it ends');
    eq(AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), 'boss_felled', { hunt: 'millrace_sewer_called' }), 's-1'), '', 'a called room won');
    eq(AH.endCardAfter(wrenna(END + 2 * H, idleSince(END + 8000), 'died', { hunt: 'krells_hold_hall' }), 's-1'), 'Waited in town for 2h.', 'a hall lost, the page left open: the wait, no advice');
    /* A CLIMB (QA gate 2026-11-17: "Start a gathering job" topped the Tower's card after a fall and a party member leaving): its own label
       rows say how it ended, so no hunt advice under any end */
    eq(['died', 'party_member_left', 'gold_out', 'stamina'].map((r) => AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), r, { hunt: 'the_burning_tower' }), 's-1')),
      ['', '', '', ''], 'a climb\'s end gives no hunt advice');
    const bar = { preset: 1, supply_source: 'mine', on_empty: 'switch', slots: [{ action: { type: 'consume', id: 'cooked_shrimp' } }] };
    const goldOut = (inventory) => AH.endCardAfter(wrenna(END + MIN, idleSince(END + 8000), 'gold_out', { settings: bar, inventory }), 's-1');
    eq(goldOut({ cooked_trout: 12, copper_ore: 3 }), 'Put Cooked Trout on your Action Bar, so you use it before buying more.', 'food in the bag, off the bar (the label, lane/d-labels-sweep)');
    eq(goldOut({ cooked_shrimp: 4, copper_ore: 3 }), 'Lower the Gold Reserve, or pack supplies.', 'only what the bar names: the old line');
    eq(goldOut({}), 'Lower the Gold Reserve, or pack supplies.', 'nothing in the bag: the old line');
    const away = (AR.awayRecapOf(wrenna(NOW, idleSince(END), 'gold_out', { settings: bar, inventory: { cooked_trout: 12 } })) || {}).text || '';
    ok(away.includes('Waited in town for 5h 46m. Put Cooked Trout on your Action Bar, so you use it before buying more'), 'the away card says it too: ' + away);
    const hall = (AR.awayRecapOf(wrenna(NOW, idleSince(END), 'boss_felled', { hunt: 'krells_hold_hall' })) || {}).text || '';
    ok(hall.includes('Waited in town for 5h 46m · Stamina Remaining: 5h 46m') && !/Start mining|  /.test(hall), 'the away card after a hall: ' + JSON.stringify(hall));
  });
  /* R3f WHEN THE HUNT ENDS (Tyler 2026-11-15, the itinerary; src/shell/hunt-after.js): the hunt page's one control, the running
     hunt's plan and what came of an ended hunt's choice, each from the server's sections alone. */
  t('R3f when the hunt ends: the choices the server offers, the plan in a sentence, and what came of it', () => {
    const TR = { skills: ['melee', 'ranged'], max_hours: 12, quotes: [{ skill: 'melee', level: 12, fee_h: 122 }, { skill: 'ranged', level: 3, fee_h: 68 }],
      rate: { xp_h: 30000, xp_h_item: 90000, boost_pm: 3000, min_level: 10, level: 12 } };
    const hero = (after, training = TR) => ({ read: (k) => ({ hunt_after: after, training })[k] });
    /* a fuel run the server still names from before the old Inner Flame retired (lane/cloud-retire-flame-skill, 2026-12-05): it has no words,
       so it is no job to go back to. (The job choice and its "Makes the last 7" left with it: no town pointer has a job's words now.) */
    const ROCK = { kind: 'artisan', id: 'fuel_bones' };
    const a = HA.afterChoices(hero({ choice: 'job', skill: null, job: ROCK }));
    eq(JSON.stringify(a.options.map((o) => o.value)), '["wait","train:melee","train:ranged"]', 'the choices, in the data\'s order, with no retired fuel run');
    ok(a.picked === 'wait' && /^No job to resume$/.test(a.note), 'the server\'s job choice over a retired fuel run reads as waiting: ' + JSON.stringify(a));
    /* no job to go back to: the job is not offered, and the default reads as what will happen */
    const c = HA.afterChoices(hero({ choice: 'job', skill: null, job: null }));
    ok(!c.options.some((o) => o.value === 'job') && c.picked === 'wait' && /^No job to resume$/.test(c.note), 'no job: ' + JSON.stringify(c));
    /* training: the yard's fee and its longest stay, the server's; under its Level, why the hero would wait */
    const d = HA.afterChoices(hero({ choice: 'train', skill: 'melee', job: ROCK }));
    eq(d.picked, 'train:melee', 'a training choice is picked with its skill');
    eq(d.note, 'Training costs 122 gp/h for up to 12h. If you run out of gold, your hero waits in town.', 'the yard\'s cost, and what a short purse does');
    /* UNDER THE YARD'S LEVEL (newcomer audit 2026-12-05: a Level 5 hero was offered four yard skills the yard refuses it): no yard choice is
       offered, and a yard pick the server still holds waits in town, saying from which Level */
    const low = { ...TR, rate: { ...TR.rate, level: 5 } };
    const u = HA.afterChoices(hero({ choice: 'train', skill: 'melee', job: null }, low));
    eq(JSON.stringify(u.options.map((o) => o.value)), '["wait"]', 'under the yard\'s Level, the choices');
    eq(u.picked + ' · ' + u.note, 'wait · The yard opens at Level 10.', 'under the yard\'s Level, the pick and its line');
    /* (lane/sec-followups: this line still offered the retired fuel run as a job after the two lanes that wrote it merged.) A trade job is
       named apart (below): the server starts it by its own door, so its words never come from a town pointer. */
    eq(JSON.stringify(HA.afterChoices(hero({ choice: 'job', skill: null, job: ROCK }, { ...TR, rate: { ...TR.rate, level: 10 } })).options.map((o) => o.value)),
      '["wait","train:melee","train:ranged"]', 'at the yard\'s Level, its skills are offered (and no retired fuel run)');
    /* a server that sends no training offers none; one that sends no section draws no control */
    ok(!HA.afterChoices(hero({ choice: 'wait', skill: null, job: null }, null)).options.some((o) => o.value.startsWith('train')), 'no training section: no training choice');
    eq(HA.afterChoices(hero(undefined)), null, 'no section: no control');
    /* a control value is a row of the data, or nothing is sent */
    eq(JSON.stringify([HA.afterPick('train:melee'), HA.afterPick('wait'), HA.afterPick('train'), HA.afterPick('wait:melee'), HA.afterPick('nap')]),
      '[{"choice":"train","skill":"melee"},{"choice":"wait","skill":null},null,null,null]', 'afterPick');
    /* THE LAST TOWN JOB (systems audit item 7, 1575-stamina-to-work.sql): the server names it by its recipe and starts it when stamina ends the
       hunt. The page offers it by name, says when it starts, and says what came of it. */
    const WORK = { kind: 'trade_job', id: 'ore_b0', left: 3 };
    const w = HA.afterChoices(hero({ choice: 'job', skill: null, job: WORK }));
    eq(JSON.stringify(w.options.slice(0, 2)) + ' · ' + w.picked, '[{"value":"job","label":"Repeat: Mine Copper Ore"},{"value":"wait","label":"Wait in Town"}] · job', 'the last town job, offered and picked');
    eq(w.note, 'Starts when stamina runs out. If the hunt ends any other way, your hero waits in town.', 'the last town job: when it starts');
    eq(JSON.stringify(HA.afterChoices(hero({ choice: 'job', skill: null, job: { ...WORK, id: 'no_such_job' } })).options.map((o) => o.value)),
      '["wait","train:melee","train:ranged"]', 'a job that left the game is not offered');
    const did = (done) => HA.afterDoneWords(hero({ choice: 'job', skill: null, job: WORK, last: { session: 's-1', choice: 'job', skill: null, done: { kind: 'trade_job', id: 'ore_b0', ...done } } }), 's-1', 'Wrenna');
    eq(did({ state: 'pending' }), 'Wrenna is going back to work. Job: Mine Copper Ore.', 'the town job, on the way');
    eq(did({ state: 'started', left: 3, fee: 40 }), 'Wrenna went back to work. Job: Mine Copper Ore.', 'the town job, begun');
    eq(did({ state: 'waited', why: 'dearer' }), 'Wrenna waited in town. The last job costs more gold now: Mine Copper Ore.', 'the town job, dearer');
    eq(did({ state: 'waited', why: 'count_cap' }), 'Wrenna waited in town. The last job couldn\'t start: Mine Copper Ore.', 'the town job, refused');
    eq(did({ state: 'waited', why: 'moved_on' }), '', 'the player moved the hero first: nothing is said');
    /* the running hunt's own plan */
    const run = (choice, skill, job) => HA.thenWords(hero({ choice: 'wait', skill: null, job, now: { session: 's-9', choice, skill } }));
    eq(run('job', null, ROCK), 'After this, your hero waits in town.', 'then: a retired fuel run is no job');
    eq(run('job', null, null), 'After this, your hero waits in town.', 'then: no job is waiting');
    eq(run('job', null, WORK), 'When stamina runs out, your hero repeats the last job: Mine Copper Ore.', 'then: the last town job');
    eq(run('train', 'melee', ROCK), 'After this, your hero trains Melee at the yard.', 'then: the yard');
    eq(HA.thenWords(hero({ choice: 'job', skill: null, job: ROCK })), '', 'no hunt running: no plan line');
    /* the Analyzer's After Hunt row (iron play-test P1-4): the value is the Hunts window's own option words, never a sentence */
    const val = (choice, skill, job) => HA.thenValue(hero({ choice: 'wait', skill: null, job, now: { session: 's-9', choice, skill } }));
    eq(val('job', null, null), 'Wait in Town', 'then row: no job is waiting');
    eq(val('train', 'melee', ROCK), 'Train Melee at the Training Yard', 'then row: the yard');
    eq(val('job', null, WORK), 'Repeat: Mine Copper Ore', 'then row: the last town job, as Hunts names it');
    eq(HA.thenValue(hero({ choice: 'job', skill: null, job: ROCK })), '', 'then row: no hunt running, no row');
    /* a training session never reads as a hunt (lane/a-training-leftovers: the yard's analyzer read "After this hunt ..."): the plan is a label
       that names no session (lane/c-training-gear-arm), the same for the yard, the house dummy and a hunt */
    const on = (huntId) => HA.thenWords({ read: (k) => ({ hunt_after: { choice: 'wait', skill: null, job: null, now: { session: 's-9', choice: 'wait', skill: null } },
      training: TR, hunt: { session_id: 's-9', hunt_id: huntId } })[k] });
    eq(on('mill_cellar'), 'After this, your hero waits in town.', 'then: a hunt\'s own plan');
    /* ...and it spends no stamina, which is what starts the last town job again (played on v0.3.40, 2026-12-23) */
    const yard = { read: (k) => ({ hunt_after: { choice: 'job', skill: null, job: WORK, now: { session: 's-9', choice: 'job', skill: null } },
      training: TR, hunt: { session_id: 's-9', hunt_id: 'training_yard_melee' } })[k] };
    eq(HA.thenWords(yard), 'After this, your hero waits in town.', 'then: training repeats no town job');
    eq(HA.thenValue(yard), 'Wait in Town', 'then row: training repeats no town job');
    ok(![on('training_yard_melee'), on('training_house_defense')].some((w) => !w || /hunt/i.test(w)), 'then: never "hunt" for a training session: ' + JSON.stringify([on('training_yard_melee'), on('training_house_defense')]));
    /* what came of the ended hunt's choice */
    const came = (done, id = 's-1') => HA.afterDoneWords(hero({ choice: 'job', skill: null, job: null, last: { session: 's-1', choice: 'train', skill: 'melee', done } }), id, 'Wrenna');
    eq(came({ state: 'started', skill: 'melee', place: 'yard', fee: 122 }), 'Wrenna is training Melee at the yard.', 'started');
    eq(came({ state: 'pending', skill: 'melee', place: 'yard' }), 'Wrenna is heading to the yard to train Melee.', 'pending');
    eq(came({ state: 'waited', why: 'insufficient_gold', skill: 'melee', fee: 122, purse: 30 }),
      'Wrenna waited in town. The Training Yard costs 122 gp an hour, and you had 30 gp.', 'too little gold says the fee and the purse');
    eq(came({ state: 'waited', why: 'insufficient_gold', skill: 'melee', fee: 122, purse: null }), 'Wrenna waited in town. You couldn\'t pay the Training Yard\'s 122 gp an hour.', 'a purse the server did not send is not said');
    eq(came({ state: 'waited', why: 'low_level', skill: 'melee', need: 10 }), 'Wrenna waited in town. The yard requires Level 10.', 'under the Level');
    eq(came({ state: 'waited', why: 'chose_wait' }), 'Wrenna waited in town', 'chose to wait');
    eq(came({ state: 'resumed', kind: 'artisan', id: 'fuel_bones' }), '', 'back on the job: the pointer\'s own line says it');
    eq(came({ state: 'started', skill: 'melee' }, 's-0'), '', 'another hunt\'s summary says nothing of this one');
    /* A PARTY'S HERO TRAINS TOO (1687-job-then-train.sql; played 2026-12-23: the page read "Wait in town" while the server sent it to the yard for
       gold): offered, priced and said like any other hero's */
    const PARTY = { id: '11111111-0000-4000-8000-0000000000aa', self_seat: 1, leader_seat: 0, max: 4, members: [{ seat: 0, name: 'Bramwick' }, { seat: 1, name: 'Wrenna' }] };
    const seat = (after) => ({ read: (k) => ({ hunt_after: after, training: TR, party: PARTY })[k] });
    const pick = { choice: 'train', skill: 'melee', job: null }, inParty = HA.afterChoices(seat(pick)), alone = HA.afterChoices(hero(pick));
    ok(inParty.options.some((o) => o.value === 'train:melee') && inParty.picked === 'train:melee' && /122 gp\/h/.test(inParty.note), 'a party hero\'s choices: ' + JSON.stringify(inParty));
    eq(JSON.stringify(inParty), JSON.stringify(alone), 'a party hero\'s choices are a hero\'s own');
    eq(HA.afterDoneWords(seat({ choice: 'wait', skill: null, job: null, last: { session: 's-1', choice: 'train', skill: 'melee', done: { state: 'pending', skill: 'melee', place: 'yard' } } }), 's-1', 'Wrenna'),
      'Wrenna is heading to the yard to train Melee.', 'a party hero on its way to the yard');
  });

  /* ── R3g-R3j: THE RETURN NEVER LIES OR GOES SILENT (full-game audit 2026-11-18, A2 A6 A22 A23; src/shell/away-recap.js) ── */
  {
    const T0 = 1_800_000_000_000, MIN = 60 * 1000, H = 60 * MIN;
    const iso = (ms) => new Date(ms).toISOString();
    const S1 = '11111111-1111-4111-8111-111111111111', S2 = '22222222-2222-4222-8222-222222222222';
    const XP57 = XP.charXpForLevel(57), XP58 = XP.charXpForLevel(58) + 1234;
    const MX40 = XP.skillXpForLevel('melee', 40), MX42 = XP.skillXpForLevel('melee', 42) + 77;
    /* one hero: `env` its sections (read afresh, so a test can move them), the residue's away stamp, the server's clock */
    const heroOf = (env, stamp, now) => ({ slot: 0, env, writes: [], subs: new Set(), record: { residue: { awaySeen: stamp } },
      read(k) { return this.env[k]; }, serverNow: () => now, flushResidue: () => Promise.resolve(),
      setResidue(f, v) { this.writes.push([f, v]); this.record = { residue: Object.assign({}, this.record.residue, { [f]: v }) }; return true; },
      subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); } });
    const centreOf = (cs, viewed = 0) => AL.createAlertCenter({ viewed, character: () => cs, characters: () => [cs], subscribe: () => () => {} }, { track: () => {}, clock: () => 0 });
    const awayLine = (centre) => centre.list().find((a) => a.kind === 'away') || null;

    t('R3g the away gold is what the purse kept: the coins less the store supplies, never the coins alone (audit 2026-11-18 A6)', () => {
      const stamp = { s: 's-1', at: T0, xp: XP57, lv: 57, gold: 1000, sp: 500, kills: 10 };
      const env = (coins, waste) => ({ name: 'Hob', level: { xp: XP57 + 5000, level: 57, into: 0, need: 1 },
        hunt: { session_id: 's-1', hunt_id: 'meadowbrook_thicket', ended: false, session: {}, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 6336, coins, waste } } });
      /* the mage's night (f3-08): 6,182 coins looted, 4,339 of them on runes and juice, the purse up 1,843 */
      const mage = AR.awayRecapOf(heroOf(env(7182, 4839), stamp, T0 + 8 * H));
      ok(mage && /\+1,843 gold/.test(mage.text) && !/6,182 gold/.test(mage.text), 'the line says what the purse kept: ' + JSON.stringify(mage && mage.text));
      eq([mage.facts.gold, mage.facts.looted, mage.facts.paid], [1843, 6182, 4339], 'the card\'s facts: net, coins, supplies');
      const fig = AW.awayBlockOf(null, mage).result.figs.find((x) => x.key === 'gold');
      eq([fig.value, fig.sub], ['+1,843 gp', 'Gold Collected: 6,182 gp, Supply Cost: 4,339 gp'], 'the card\'s Gold, with both under it');
      /* supplies over coins: the purse fell, and the line says so */
      const dear = AR.awayRecapOf(heroOf(env(1500, 1500), stamp, T0 + 8 * H));
      ok(dear && /−500 gold/.test(dear.text) && AW.awayBlockOf(null, dear).result.figs.find((x) => x.key === 'gold').value === '−500 gp', 'a night that cost more than it took: ' + JSON.stringify(dear && dear.text));
      /* a stamp from before the store spend was kept: the coins alone are never said as gold */
      const old = AR.awayRecapOf(heroOf(env(7182, 4839), { ...stamp, sp: undefined }, T0 + 8 * H));
      ok(old && !/gold/.test(old.text) && old.facts.gold === null && !AW.awayBlockOf(null, old).result.figs.some((x) => x.key === 'gold'), 'an old stamp says no gold: ' + JSON.stringify(old && old.text));
      /* the stamp keeps the store spend beside the coins, both the server's */
      const st = heroOf(env(7182, 4839), { s: 's-1', at: T0, xp: XP57, lv: 57 }, T0 + 11 * MIN);
      ok(AR.stampAway(st) === true && st.writes[0][1].gold === 7182 && st.writes[0][1].sp === 4839, 'the stamp: ' + JSON.stringify(st.writes));
    });

    /* the hunt the yard took over: Mosslight Glade, then Melee at the yard. `o.died` a death row for the hunt; `o.ended` the yard over since
       (the server's link, hunt_after.last, has moved on to it, and only its start past the stamp says it came after); `o.from` its start */
    const STAMP = { s: S1, at: T0, xp: XP57, lv: 57, h: 'mosslight_glade', gold: 100, sp: 50, kills: 10, b: {}, k: 'melee', sx: MX40, sl: 40 };
    const yard = (o = {}) => ({ name: 'Ashwick', level: { xp: XP58, level: 58, into: 0, need: 1 }, skills: { melee: { xp: MX42, level: 42 } },
      hunt: { session_id: S2, hunt_id: 'training_yard_melee', ended: !!o.ended,
        session: Object.assign(o.from ? { hunt_from: iso(o.from) } : {}, o.ended ? { end_reason: 'hours', ended_at: iso(T0 + 24 * H) } : {}), hero: {}, pose: { units: [] } },
      hunt_after: { choice: 'train', skill: 'melee', grace_s: 60, job: null, now: o.ended ? null : { session: S2, choice: 'wait', skill: null },
        last: o.ended ? { session: S2, choice: 'wait', skill: null, done: null } : { session: S1, choice: 'train', skill: 'melee', done: { state: 'started', skill: 'melee', place: 'yard' } } },
      death_log: o.died ? [{ id: 9, at: iso(T0 + 6 * H), hunt: 'mosslight_glade', session: S1, monster: 'warband_captain', xp: 441672,
        xp_lost: { level: 441672 }, saved: { level: 1325016 }, blessings: 3, level_from: 58, level_to: 58 }] : [] });

    t('R3h a hunt the yard took over keeps its card: its Levels, a death, then the yard; with the hunt in view, no card (audit 2026-11-18 A2)', () => {
      /* THE BROWSER CLOSED: the return tells the hunt, the death and the yard, from the server's link alone (no start time sent) */
      const cs = heroOf(yard({ died: true }), STAMP, T0 + 13 * H);
      const centre = centreOf(cs);
      const line = awayLine(centre);
      ok(line, 'the return raised no card: ' + JSON.stringify(centre.list().map((a) => a.kind)));
      ok(/^Away 13h · Ashwick hunted Mosslight Glade · Level 57 to 58, \+[\d,]+ Level XP · /.test(line.text), 'the hunt the yard took over is told: ' + line.text);
      ok(line.text.includes('Ashwick was killed by Warband Captain in Mosslight Glade · 441,672 Level XP lost · 3 Blessings saved 1,325,016 Level XP and are now used up'),
        'the death is told, in the server\'s numbers: ' + line.text);
      ok(/Ashwick is training Melee at the yard · Melee 40 to 42, \+[\d,]+ Melee XP · Still training$/.test(line.text), 'then the yard, its levels and where it stands: ' + line.text);
      eq([line.session, line.id], [S2, 'away:' + S1 + ':' + T0], 'the card follows the yard, and is told once, by its stamp');
      const block = AW.awayBlockOf(cs, line);
      eq([block.result.level, block.result.ups], [{ name: 'Level', from: 57, to: 58 }, ['Melee 40 → 42']], 'the card leads with the hunt\'s Levels and the yard\'s');
      /* QA pass 10: the card's Level XP is what the hero kept and the Hunt summary's what the hunt paid, and nothing said so */
      eq(block.result.figs.find((x) => x.key === 'xp').sub, 'after losing 441,672 to a death', 'the card\'s Level XP says the death is off it');
      eq(AW.awayBlockOf(heroOf(yard(), STAMP, T0 + 13 * H), AR.awayRecapOf(heroOf(yard(), STAMP, T0 + 13 * H))).result.figs.find((x) => x.key === 'xp').sub, '', 'no death, nothing under it');
      ok(/441,672 Level XP lost/.test(block.why) && /training Melee at the yard/.test(block.when) && /Still training/.test(block.when) && block.go === 'train',
        'the card says the death, then the yard: ' + JSON.stringify(block));
      centre.destroy();
      /* the yard ended too: the server's link has moved on to it, and its start past the stamp still says it took over */
      const over = heroOf(yard({ ended: true, from: T0 + 12 * H }), STAMP, T0 + 30 * H);
      const overC = centreOf(over), later = awayLine(overC);
      ok(later && /Ashwick hunted Mosslight Glade/.test(later.text) && / · Training ended \(Duration reached\) \(6h ago\)$/.test(later.text), 'a yard over since: ' + JSON.stringify(later && later.text));
      overC.destroy();
      /* never another session: a yard started before the stamp, with no link to it, is no part of the absence */
      const before = heroOf(Object.assign(yard({ ended: true, from: T0 - H }), {}), STAMP, T0 + 30 * H);
      const beforeC = centreOf(before);
      ok(!awayLine(beforeC), 'a yard from before the stamp was compared with it');
      beforeC.destroy();
      /* THE HUNT IN VIEW: the page watched it end (its summary is the notice), so the yard taking over raises no card and the stamp moves to the yard */
      const watched = heroOf(Object.assign(yard(), { hunt: { session_id: S1, hunt_id: 'mosslight_glade', ended: false, session: {}, hero: {}, pose: { units: [] } } }),
        Object.assign({}, STAMP, { at: T0 + 13 * H - MIN }), T0 + 13 * H);
      const seen = centreOf(watched);
      watched.env = yard({ died: true });
      for (const fn of watched.subs) fn(watched, 'changed');
      ok(!awayLine(seen), 'a hunt watched into the yard raised a card: ' + JSON.stringify(seen.list().map((a) => a.text)));
      ok(watched.record.residue.awaySeen.s === S2, 'the stamp moved on to the yard: ' + JSON.stringify(watched.record.residue.awaySeen));
      seen.destroy();
    });

    t('R3i the yard\'s card has its numbers: the skill\'s levels and XP over the absence, two server answers (audit 2026-11-18 A22)', () => {
      const env = { name: 'Ashwick', level: { xp: XP57, level: 57, into: 0, need: 1 }, skills: { melee: { xp: MX42, level: 42 } },
        hunt: { session_id: S2, hunt_id: 'training_yard_melee', ended: false, session: {}, hero: {}, pose: { units: [] } } };
      const cs = heroOf(env, { s: S2, at: T0, xp: XP57, lv: 57, h: 'training_yard_melee', k: 'melee', sx: MX40, sl: 40 }, T0 + 10 * H);
      const line = AR.awayRecapOf(cs);
      ok(line && /^Away 10h · Ashwick trained Melee at the Training Yard · Melee 40 to 42, \+[\d,]+ Melee XP · Still training$/.test(line.text), 'the yard\'s line: ' + JSON.stringify(line && line.text));
      const block = AW.awayBlockOf(cs, line);
      eq([block.result.level, block.result.figs.map((f) => f.label)], [{ name: 'Melee', from: 40, to: 42 }, ['Melee XP']], 'the card: Melee 40 to 42, and its XP');
      eq([block.go, block.label], ['train', 'Open Training'], 'its door is Training, never "See the hunt"');
      /* the stamp keeps the trained skill's server level: a training session's own, and the yard a hunt's plan goes on to */
      const yardStamp = heroOf(env, { s: 'x', at: T0 }, T0 + MIN);
      ok(AR.stampAway(yardStamp) === true && yardStamp.writes[0][1].k === 'melee' && yardStamp.writes[0][1].sl === 42 && yardStamp.writes[0][1].sx === MX42, 'a yard\'s stamp: ' + JSON.stringify(yardStamp.writes));
      const hunting = heroOf(Object.assign({}, env, { hunt: { session_id: S1, hunt_id: 'mosslight_glade', ended: false, session: {}, hero: {}, pose: { units: [] } },
        hunt_after: { choice: 'train', skill: 'melee', grace_s: 60, job: null, now: { session: S1, choice: 'train', skill: 'melee' }, last: null } }), { s: 'x', at: T0 }, T0 + MIN);
      ok(AR.stampAway(hunting) === true && hunting.writes[0][1].k === 'melee' && hunting.writes[0][1].h === 'mosslight_glade', 'a hunt whose plan trains: ' + JSON.stringify(hunting.writes));
      eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, h: 'mosslight_glade', k: 'melee', sp: 3, extra: 1 }), { s: 's-1', at: 5, sp: 3, h: 'mosslight_glade', k: 'melee' }, 'the stamp\'s new keys survive the residue');
      eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, h: 'x; drop', k: 7, sp: -1 }), { s: 's-1', at: 5 }, 'and are bounded');
    });

    t('R3j a card read is retired: another hero\'s old card never comes back, whatever the saved list or the stamp\'s clock (audit 2026-11-18 A23)', () => {
      const END = T0 + 2 * H;
      const env = { name: 'Bryony', level: { xp: XP57 + 900, level: 57, into: 0, need: 1 },
        hunt: { session_id: 's-b', hunt_id: 'wickstead', ended: true, session: { end_reason: 'stamina', ended_at: iso(END) }, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 50, coins: 300, waste: 0 } } };
      const bry = heroOf(env, { s: 's-b', at: T0, xp: XP57, lv: 57, gold: 0, sp: 0, kills: 0 }, T0 + 9 * 24 * H);
      const real = Date.now;
      try {
        const first = centreOf(bry, 1);
        ok(awayLine(first) && /Bryony hunted Wickstead/.test(awayLine(first).text), 'CONTROL: the first return tells it: ' + JSON.stringify(first.list().map((a) => a.text)));
        /* UP NINE SECONDS AND NEVER CLOSED (QA pass 10: a reload took the card, its Needs you and its Carry on): it is still owed. The record moving
           keeps the stamp, a page only hidden keeps it, and the next load raises it again */
        Date.now = () => real() + 9000;
        for (const fn of bry.subs) fn(bry, 'changed');
        first.leaving({ hidden: true }); first.leaving();
        eq(bry.record.residue.awaySeen, { s: 's-b', at: T0, xp: XP57, lv: 57, gold: 0, sp: 0, kills: 0, o: 1 }, 'an unclosed card over a hero at rest keeps its stamp, pinned');
        ok(!bry.record.residue.alerts.seen.some((id) => /^away:/.test(id)), 'and its id stays off the saved list: ' + JSON.stringify(bry.record.residue.alerts));
        first.destroy();
        Date.now = real;
        const owed = centreOf(bry, 1);
        ok(awayLine(owed), 'the next load raises the unclosed card again: ' + JSON.stringify(owed.list().map((a) => a.text)));
        /* THE CARD STAYS UNTIL IT IS CLOSED (Steam EA fit bar C2): left up an hour it is still owed, its stamp pinned */
        Date.now = () => real() + 60 * MIN;
        bry.serverNow = () => T0 + 9 * 24 * H + 60 * MIN;
        for (const fn of bry.subs) fn(bry, 'changed');
        ok(bry.record.residue.awaySeen.s === 's-b' && bry.record.residue.awaySeen.o === 1, 'a card left up an hour keeps its stamp: ' + JSON.stringify(bry.record.residue.awaySeen));
        owed.destroy();
        /* read: the card is closed, at once, and the record next moves */
        Date.now = real;
        bry.record = { residue: { awaySeen: { s: 's-b', at: T0, xp: XP57, lv: 57, gold: 0, sp: 0, kills: 0 } } };
        const shut = centreOf(bry, 1);
        shut.dismiss(awayLine(shut).key);
        shut.leaving();
        for (const fn of bry.subs) fn(bry, 'changed');
        const was = bry.record.residue.awaySeen;
        ok(bry.record.residue.alerts.seen.some((id) => /^away:/.test(id)), 'a closed card is in the saved list: ' + JSON.stringify(bry.record.residue.alerts));
        /* (idle since audit 2026-11-29 R-01: a stamp past the end would say the night after it; an idle one says nothing) */
        ok(was.s === AR.IDLE_STAMP && was.at >= END, 'the stamp went idle past the hunt\'s end once its card was read: ' + JSON.stringify(was));
        shut.destroy();
        /* closed while the player looked away (attend: no stamp is renewed then): the next look retires it, told by the saved list */
        bry.record = { residue: { awaySeen: { s: 's-b', at: T0, xp: XP57, lv: 57, gold: 0, sp: 0, kills: 0 } } };
        const aside = centreOf(bry, 1);
        aside.attend(false);
        aside.dismiss(awayLine(aside).key);
        ok(bry.record.residue.awaySeen.s === 's-b' && bry.record.residue.awaySeen.o === undefined, 'CONTROL: looked away, the stamp waits un-pinned: ' + JSON.stringify(bry.record.residue.awaySeen));
        aside.attend(true);
        eq(bry.record.residue.awaySeen.s, AR.IDLE_STAMP, 'looked back, the read card is retired');
        aside.destroy();
        /* the next return, with the saved list lost (it is bounded) and the clock moved as an absence moves it: no card */
        bry.record = { residue: { awaySeen: Object.assign({}, was, { at: was.at - 3 * H }), alerts: { seen: [] } } };
        bry.env = Object.assign({}, env, { hunt: Object.assign({}, env.hunt, { session: { end_reason: 'stamina', ended_at: iso(END - 3 * H) } }) });
        const next = centreOf(bry, 1);
        ok(!awayLine(next), 'the old card came back: ' + JSON.stringify(next.list().map((a) => a.text)));
        next.destroy();
      } finally { Date.now = real; }
    });

    /* R3r THE CARD SURVIVES A RELOAD (Steam EA fit bar C2; critic audit 2026-12-11 P2-5: a party's card, +328k, was gone after one reload, and a
       later load told one hero's +90k): four heroes still hunting, four hours away. The card is read for a minute (the page renews no stamp under
       it), the server's watched mark of the hero on screen moves past the stamp, the page is left: the next load tells the same four lines from
       the same stamps, so the same party gold. Closed, it is remembered: the next load tells nothing. A new hunt takes a hero's line and its pin. */
    t('R3r the away card stays until it is closed or a new hunt takes it: a reload tells the same party card (fit bar C2)', () => {
      const NAMES = ['Ada', 'Bram', 'Cora', 'Dunn'], NOW = T0 + 4 * H;
      const party = NAMES.map((name, slot) => {
        const stamp = { s: 's-' + slot, at: T0, xp: XP57, lv: 57, h: 'meadowbrook_thicket', gold: 100, sp: 10, kills: 5 };
        const env = { name, level: { xp: XP57 + 7000 + slot, level: 57, into: 0, need: 1 },
          hunt: { session_id: 's-' + slot, hunt_id: 'meadowbrook_thicket', ended: false, session: {}, hero: {}, pose: { units: [] } },
          hunt_analyzer: { hero: { kills: 400 + slot, coins: 82000 + 100 * slot, waste: 1000 } } };
        return Object.assign(heroOf(env, stamp, NOW), { slot });
      });
      const load = () => AL.createAlertCenter({ viewed: 0, character: (s) => party[s], characters: () => party, subscribe: () => () => {} }, { track: () => {}, clock: () => 0 });
      const cardOf = (centre) => centre.list().filter((a) => a.kind === 'away').sort((a, b) => a.slot - b.slot)
        .map((a) => [a.slot, a.id, a.facts.gold, a.facts.xp, a.facts.kills]);
      const total = (card) => card.reduce((n, r) => n + r[2], 0);
      const real = Date.now;
      try {
        const first = load();
        const told = cardOf(first);
        eq(told.length, 4, 'CONTROL: the return tells every hero: ' + JSON.stringify(told));
        eq(total(told), 4 * (82000 - 100 - (1000 - 10)) + 100 * 6, 'CONTROL: the party gold, two server answers a hero');
        /* the card read for a minute: the record moves, the server marks the hero on screen, the page is left */
        Date.now = () => real() + 60 * 1000;
        for (const cs of party) cs.serverNow = () => NOW + 60 * 1000;
        party[0].env = Object.assign({}, party[0].env, { watched: { s: 's-0', at: NOW + 50 * 1000, xp: XP57 + 7000, lv: 57, gold: 82000, sp: 1000, kills: 400 } });
        for (const cs of party) for (const fn of cs.subs) fn(cs, 'changed');
        first.leaving({ hidden: true }); first.leaving();
        first.destroy();
        const again = load();
        eq(cardOf(again), told, 'a reload tells the same card, every hero, the same numbers');
        again.destroy();
        const third = load();
        eq(total(cardOf(third)), total(told), 'and a later load the same party gold');
        /* closed: every line is read, saved, and the next load tells nothing */
        for (const a of third.list().filter((x) => x.kind === 'away')) third.dismiss(a.key);
        third.leaving();
        third.destroy();
        ok(party.every((cs) => cs.record.residue.awaySeen.o === undefined && cs.record.residue.awaySeen.at > T0), 'closed, every stamp is un-pinned and renewed: ' + JSON.stringify(party.map((cs) => cs.record.residue.awaySeen)));
        const after = load();
        eq(cardOf(after), [], 'a closed card is remembered across a reload');
        after.destroy();
        /* a new hunt takes the card: Bram's Hunt again opens another session, his line goes and his stamp moves to it */
        for (const cs of party) cs.record = { residue: { awaySeen: { s: cs.env.hunt.session_id, at: T0, xp: XP57, lv: 57, gold: 100, sp: 10, kills: 5 } } };
        const fourth = load();
        eq(cardOf(fourth).length, 4, 'CONTROL: four lines again');
        party[1].env = Object.assign({}, party[1].env, { hunt: Object.assign({}, party[1].env.hunt, { session_id: 's-new' }) });
        for (const fn of party[1].subs) fn(party[1], 'changed');
        eq(cardOf(fourth).map((r) => r[0]), [0, 2, 3], 'the new hunt took its hero\'s line, the others stay');
        ok(party[1].record.residue.awaySeen.s === 's-new' && party[1].record.residue.awaySeen.o === undefined, 'and its stamp moved to the new hunt: ' + JSON.stringify(party[1].record.residue.awaySeen));
        /* a hunt that ends in view with the card up takes its line (its summary is the notice): read, un-pinned, the stamp idle past the end */
        party[2].serverNow = () => NOW + 11 * MIN;
        party[2].env = Object.assign({}, party[2].env, { hunt: Object.assign({}, party[2].env.hunt, { ended: true, session: { end_reason: 'stamina', ended_at: iso(NOW + 10 * MIN) } }) });
        for (const fn of party[2].subs) fn(party[2], 'changed');
        eq(cardOf(fourth).map((r) => r[0]), [0, 3], 'an end in view took its hero\'s line');
        eq(party[2].record.residue.awaySeen.s, AR.IDLE_STAMP, 'and its stamp went idle: ' + JSON.stringify(party[2].record.residue.awaySeen));
        fourth.destroy();
        /* the pinned stamp is the one judged, even beside a server mark close enough to stand for it (a look of minutes, a short first absence) */
        const marked = Object.assign(heroOf(Object.assign({}, party[0].env, { watched: { s: 's-0', at: T0 + 5 * MIN, xp: XP57, lv: 57 } }),
          { s: 's-0', at: T0, xp: XP57, lv: 57, o: 1 }, NOW), { slot: 0 });
        eq(AR.awayRecapOf(marked).id, 'away:s-0:' + T0, 'a pinned card is judged from its own stamp');
        eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, o: 1 }), { s: 's-1', at: 5, o: 1 }, 'the pin survives the residue');
        eq(CS.sanitizeResidueField('awaySeen', { s: 's-1', at: 5, o: 2 }), { s: 's-1', at: 5 }, 'and only as itself');
      } finally { Date.now = real; }
    });

    /* R3v THE VIEWED HERO IS ON THE CARD (live playthrough v0.3.12: a tab hidden an hour, the card listed Sol, Kett and Cade and a total short
       of Wrennick's 11,966 gp). The hero on screen streams on for awayAfterMs after the page hides; a read in those seconds judged its return
       (nothing away yet) and took it off the returning set, so the page shown again judged every hero but it. Hidden, nothing is judged. */
    t('R3v a page hidden an hour tells every hero, the viewed one too, and the party gold is every hero\'s', () => {
      const party = ['Wren', 'Sol'].map((name, slot) => {
        const env = { name, level: { xp: XP57, level: 57, into: 0, need: 1 },
          hunt: { session_id: 's-' + slot, hunt_id: 'wickstead', ended: false, session: {}, hero: {}, pose: { units: [] } },
          hunt_analyzer: { hero: { kills: 5, coins: 100, waste: 10 } } };
        return Object.assign(heroOf(env, { s: 's-' + slot, at: T0, xp: XP57, lv: 57, h: 'wickstead', gold: 100, sp: 10, kills: 5 }, T0 + 5000), { slot });
      });
      const centre = AL.createAlertCenter({ viewed: 0, character: (s) => party[s], characters: () => party, subscribe: () => () => {} }, { track: () => {}, clock: () => 0 });
      const say = (cs) => { for (const fn of cs.subs) fn(cs, 'changed'); };
      centre.leaving({ hidden: true });
      /* the viewed hero's live read 10 s into the hidden page */
      party[0].serverNow = () => T0 + 10000;
      say(party[0]);
      /* an hour on, the page is shown and each hero's catch-up lands */
      party.forEach((cs, i) => {
        cs.serverNow = () => T0 + H;
        cs.env = Object.assign({}, cs.env, { level: { xp: XP57 + 900, level: 57, into: 0, need: 1 }, hunt_analyzer: { hero: { kills: 300, coins: 12100 + i, waste: 110 } } });
      });
      if (typeof centre.shown === 'function') centre.shown();
      for (const cs of party) say(cs);
      const card = centre.list().filter((a) => a.kind === 'away').sort((a, b) => a.slot - b.slot).map((a) => [a.slot, a.facts.gold]);
      eq(card, [[0, 11900], [1, 11901]], 'the card tells both heroes, the viewed one first');
      eq(card.reduce((n, r) => n + r[1], 0), 23801, 'and the party gold is every hero\'s');
      centre.destroy();
    });

    /* R3w THE RETURN WAITS FOR ITS OWN READ (Tyler 2026-12-20, live: four heroes 2 h 48 min on Mosslight Glade, the server's 949 kills and ~37,800 gp
       each; the card said Pontiac "Reached Level 19 and earned 27,409 gp" and the other three ~1,050 gp and no Level). The page was hidden, so each
       hero's record was the one it held when it hid; shown again, a hero's first event before its catch-up landed judged the whole absence
       against the hunt's first minutes. Judged only from an envelope applied after the page was shown, every hero tells the same absence. */
    t('R3w a page hidden hours judges each hero from its catch-up, never from the record it held when it hid', () => {
      const party = ['Fingerguns', 'Pontiac'].map((name, slot) => {
        const env = { name, level: { xp: XP57, level: 57, into: 0, need: 1 },
          hunt: { session_id: 's-' + slot, hunt_id: 'mosslight_glade', ended: false, session: {}, hero: {}, pose: { units: [] } },
          hunt_analyzer: { hero: { kills: 30, coins: 1300, waste: 250 } } };
        return Object.assign(heroOf(env, { s: 's-' + slot, at: T0, xp: XP57, lv: 57, h: 'mosslight_glade', gold: 0, sp: 0, kills: 0 }, T0 + 5 * MIN), { slot, receivedAt: 1000 });
      });
      const centre = AL.createAlertCenter({ viewed: 0, character: (s) => party[s], characters: () => party, subscribe: () => () => {} }, { track: () => {}, clock: () => 0 });
      const say = (cs) => { for (const fn of cs.subs) fn(cs, 'changed'); };
      const card = () => centre.list().filter((a) => a.kind === 'away').sort((a, b) => a.slot - b.slot).map((a) => [a.slot, a.facts.gold]);
      /* as on the live page: the player looked at another window first (no stamp is renewed then), and the tab then hid */
      centre.attend(false);
      centre.leaving({ hidden: true });
      /* the viewed hero streams a few seconds on (awayAfterMs) */
      party[0].receivedAt = 1100;
      say(party[0]);
      /* 2 h 48 min on the page is shown: the server's clock is now, every record still the one held at the hide */
      for (const cs of party) cs.serverNow = () => T0 + 168 * MIN;
      centre.shown();
      for (const cs of party) say(cs);
      eq(card(), [], 'a hero was judged from the record it held when the page hid');
      /* each catch-up lands: the whole absence */
      party.forEach((cs, i) => {
        cs.env = Object.assign({}, cs.env, { level: { xp: XP57 + 9000, level: 57, into: 0, need: 1 }, hunt_analyzer: { hero: { kills: 949, coins: 37800 + i, waste: 2520 } } });
        cs.receivedAt = 9000 + i;
        say(cs);
      });
      eq(card(), [[0, 35280], [1, 35281]], 'every hero tells the whole absence from its catch-up');
      centre.destroy();
    });

    /* R7 (audit 2026-11-18 A17): a fuel run watched to its end said what it burned. The runs retired with the old Inner Flame skill
       (lane/cloud-retire-flame-skill, 2026-12-05): a pointer the server still names from before says nothing, running or ended. */
    t('R7 a retired fuel run\'s pointer, watched to its end, raises no town line', () => {
      const env = (bones, active) => ({ name: 'Ashwick', inventory: { bones },
        state: active ? { active_kind: 'artisan', active_id: 'fuel_bones', active_since: iso(T0), accrued_to: iso(T0 + MIN) } : { active_kind: 'idle', active_id: null },
        skills: {} });
      const cs = heroOf(env(14, true), null, T0 + 6 * MIN);
      const centre = centreOf(cs);
      cs.env = env(0, false);
      for (const fn of cs.subs) fn(cs, 'changed');
      ok(!centre.list().some((a) => a.kind === 'work'), 'a retired fuel run raised a line: ' + JSON.stringify(centre.list().map((a) => a.text)));
      centre.destroy();
    });

    t('R8 titles earned and not claimed are told once, all of them in one line (audit 2026-11-18 A24)', () => {
      const row = (id, words, have, kills, price, held = false) => ({ id, words, price, kills, have, held, worn: false });
      const env = (rows) => ({ name: 'Cass', titles: { rows } });
      const cs = heroOf(env([row('ratcatcher', 'the Ratcatcher', 2400, 2500, 1500), row('wolfer', 'the Wolfslayer', 10, 5000, 3000)]), null, T0);
      const centre = centreOf(cs, 1);
      ok(!centre.list().some((a) => a.kind === 'title'), 'a title short of its kills raised a line');
      /* the 2,500th rat: the server says Ratcatcher is earned */
      cs.env = env([row('ratcatcher', 'the Ratcatcher', 2500, 2500, 1500), row('wolfer', 'the Wolfslayer', 10, 5000, 3000)]);
      for (const fn of cs.subs) fn(cs, 'changed');
      const line = centre.list().find((a) => a.kind === 'title');
      ok(line && line.text === 'Cass earned the title Ratcatcher. Cost to claim: 1,500 gp.' && line.action === 'titles' && line.button === 'Open Titles',
        'the title earned: ' + JSON.stringify(line));
      for (const fn of cs.subs) fn(cs, 'changed');
      ok(centre.list().filter((a) => a.kind === 'title').length === 1, 'told once');
      /* a second earned later is its own news; a held one never is */
      cs.env = env([row('ratcatcher', 'the Ratcatcher', 2600, 2500, 1500), row('wolfer', 'the Wolfslayer', 5000, 5000, 3000), row('gamekeeper', 'the Warden', 3000, 2500, 10000, true)]);
      for (const fn of cs.subs) fn(cs, 'changed');
      const lines = centre.list().filter((a) => a.kind === 'title').map((a) => a.text);
      ok(lines.length === 2 && lines[0] === 'Cass earned the title Wolfslayer. Cost to claim: 3,000 gp.', 'the next title: ' + JSON.stringify(lines));
      centre.destroy();
      /* a new page: what was told stays told (the saved list) */
      const again = centreOf(cs, 1);
      ok(!again.list().some((a) => a.kind === 'title'), 'a told title came back on the next page: ' + JSON.stringify(again.list().map((a) => a.text)));
      again.destroy();
      /* three at once, on a first load: one line for all of them */
      const manyCs = heroOf(env([row('ratcatcher', 'the Ratcatcher', 2500, 2500, 1500), row('wolfer', 'the Wolfslayer', 5000, 5000, 3000), row('gamekeeper', 'the Warden', 2500, 2500, 10000)]), null, T0);
      const many = centreOf(manyCs, 1);
      for (const fn of manyCs.subs) fn(manyCs, 'changed');
      const all = many.list().filter((a) => a.kind === 'title');
      ok(all.length === 1 && all[0].text === 'Cass earned Ratcatcher and 2 more titles.', 'three at once: ' + JSON.stringify(all.map((a) => a.text)));
      many.destroy();
    });

    t('R31 crops ready on the account\'s field are said once a batch, by the newest read, and the countdown asks the server (new-player test 2026-12-22)', () => {
      const real = globalThis.setTimeout, waits = [];
      globalThis.setTimeout = /** @type {any} */ ((f, ms) => { waits.push([f, ms]); return { unref() {} }; });
      const plot = (i, ready, s) => ({ i, crop: 'turnip', ready, ready_in_s: s, waterable: false, regrows_left: 0, by: 0, by_name: 'Cass' });
      const env = (at, plots) => ({ name: 'Cass', now: new Date(T0 + at * MIN).toISOString(), farm_land: { cap: 4, plot_level: 1, upgrade: null, plots } });
      const said = (c) => c.list().filter((a) => a.kind === 'crops').map((a) => a.text);
      try {
        const cs = Object.assign(heroOf(env(0, [plot(0, false, 3600), plot(1, false, 7200)]), null, T0), { loads: 0, load() { this.loads++; return Promise.resolve(true); } });
        const centre = centreOf(cs, 1), tell = (e) => { cs.env = e; for (const fn of cs.subs) fn(cs, 'changed'); };
        ok(!said(centre).length, 'a growing field raised ' + JSON.stringify(said(centre)));
        const due = waits.filter((w) => w[1] === 3601000);
        ok(due.length === 1, 'the first crop\'s hour is timed once: ' + JSON.stringify(waits.map((w) => w[1])));
        tell(cs.env);
        ok(waits.filter((w) => w[1] === 3601000).length === 1, 'the same field section starts its countdown again');
        due[0][0]();
        ok(cs.loads === 1 && !said(centre).length, 'the countdown run out asks the server and says nothing itself: ' + cs.loads + ' ' + JSON.stringify(said(centre)));
        tell(env(61, [plot(0, true, 0), plot(1, false, 3500)]));
        const line = centre.list().find((a) => a.kind === 'crops');
        ok(line && line.text === '1 plot ready to harvest' && line.action === 'farm' && line.button === 'Open Farm', 'the ripe plot reads ' + JSON.stringify(line));
        tell(env(62, [plot(0, true, 0), plot(1, true, 0)]));
        ok(said(centre).length === 1, 'the same batch is told twice: ' + JSON.stringify(said(centre)));
        tell(env(63, []));
        ok(!said(centre).length, 'the field harvested, the line stays');
        /* another hero's older copy still holds the harvest */
        tell(env(62, [plot(0, true, 0)]));
        ok(!said(centre).length, 'an older read of the field raised ' + JSON.stringify(said(centre)));
        tell(env(400, [plot(0, true, 0), plot(2, true, 0)]));
        ok(said(centre).join() === '2 plots ready to harvest', 'the next batch reads ' + JSON.stringify(said(centre)));
        centre.destroy();
      } finally { globalThis.setTimeout = real; }
    });

    t('R32 an Equip in a hunt that the hunt\'s end came before is said once, and one that landed never (review 2026-12-23 H88)', () => {
      const ID = '11111111-1111-4111-8111-111111111111', going = (slot, item, piece = null) => ({ equip_slot: slot, item, piece, lands_at_ms: T0 + 30000 });
      const env = (hunt, pending, equipment, worn = null) => ({ name: 'Dinah', hunt: hunt && { session_id: hunt, hunt_id: 'meadowbrook_thicket', ended: false, session: {}, hero: {}, pose: { units: [] } },
        hunt_equip: pending ? { pending } : null, equipment, pieces: { pieces: [{ id: ID, base: 'bronze_platelegs', rarity: 'rare', il: 5, traits: [], worn: worn && { slot: 0, equip_slot: worn } }], sell_left: 1, give_left: 1 } });
      const run = (...envs) => {
        const cs = heroOf(envs[0], null, T0), centre = centreOf(cs, 1);
        for (const e of envs.slice(1)) { cs.env = e; for (const fn of cs.subs) fn(cs, 'changed'); }
        const lines = centre.list().filter((a) => a.kind === 'notworn').map((a) => a.text);
        centre.destroy();
        return lines.join(' | ');
      };
      const LEGS = [going('legs', 'bronze_platelegs', ID)], BOOTS = going('boots', 'bronze_boots');
      const cases = [
        ['left before it went on', run(env('s-1', LEGS, {}), env(null, null, {}), env(null, null, {})), 'Not equipped on Dinah: Bronze Platelegs. The hunt ended first. Press Equip Upgrades again in town.'],
        ['two of them, into another hunt', run(env('s-1', LEGS.concat(BOOTS), {}), env('s-2', null, {})), 'Not equipped on Dinah: Bronze Platelegs, Bronze Boots. The hunt ended first. Press Equip Upgrades again in town.'],
        ['over a plain one of the same base', run(env('s-1', LEGS, { legs: 'bronze_platelegs' }), env(null, null, { legs: 'bronze_platelegs' })), 'Not equipped on Dinah: Bronze Platelegs. The hunt ended first. Press Equip Upgrades again in town.'],
        ['still in the hunt', run(env('s-1', LEGS, {}), env('s-1', LEGS, {})), ''],
        ['landed, then left', run(env('s-1', LEGS, {}), env('s-1', null, { legs: 'bronze_platelegs' }, 'legs'), env(null, null, {})), ''],
        ['landed in the end\'s own read', run(env('s-1', LEGS, {}), env(null, null, { legs: 'bronze_platelegs' }, 'legs')), ''],
        ['nothing on its way', run(env('s-1', null, {}), env(null, null, {})), ''],
      ];
      for (const [what, got, want] of cases) ok(got === want, what + ': ' + JSON.stringify(got));
      /* back in town the press is kept: the pieces go on, and nothing is said unless the server refuses (2026-12-29); into another hunt it can only be said */
      const asked = (next) => {
        const cs = heroOf(env('s-1', [BOOTS], {}), null, T0), sent = [], centre = centreOf(cs, 1);
        cs.edgeIntent = (v, a) => { sent.push(v + ' ' + JSON.stringify(a)); return Promise.resolve({ ok: true }); };
        cs.env = next;
        for (const fn of cs.subs) fn(cs, 'changed');
        const said = centre.list().some((a) => a.kind === 'notworn');
        centre.destroy();
        return sent.join() + ' said ' + said;
      };
      const home = asked(env(null, null, {})), on = asked(env('s-2', null, {}));
      ok(home === 'equip {"equip":{"boots":"bronze_boots"}} said false' && on === ' said true', 'an Equip the hunt\'s end came before, home then in another hunt: ' + JSON.stringify([home, on]));
    });

    /* ── R3k-R3m: the post-patch audit's return findings (2026-11-18, v0.2.139: B3 B4 B5) ── */
    const tick = () => new Promise((r) => setTimeout(r, 0));
    const centreWith = (cs, server, viewed = 0) => AL.createAlertCenter({ viewed, character: () => cs, characters: () => [cs], subscribe: () => () => {}, server },
      { track: () => {}, clock: () => 0 });
    const blessed = (held) => ({ permille: 0, free_until: 30, tiers: [1, 2, 3].map((tier) => ({ tier, permille: 250 * tier, price: 0, held })) });

    /* THE YARD THAT TOOK OVER BILLS THE SAME PURSE (post-140 audit C3: the card said +29,219 while the purse moved +25,925, the Training window
       "Paid: 3,294 gold"): its training section's run, two hours paid so far */
    const YARD_RUN = { skills: ['melee'], max_hours: 12, quotes: [], run: { skill: 'melee', where: 'yard', since: iso(T0 + 12 * H), fee_h: 302, paid: 604 } };
    ta('R3k a hunt the yard took over keeps its Gold, Kills and Best find: the server\'s tally of that session, read once (post-patch audit B4), less the yard\'s fee (C3)', async () => {
      const calls = [];
      const server = { rpc: async (name, args) => { calls.push([name, args]);
        return { ok: true, body: { ok: true, hunt_ms: 12 * H, session: {}, hero: { kills: 400, coins: 2600, waste: 900, loot: { bones: 50, iron_platebody: 1 } } } }; } };
      /* THE BROWSER CLOSED: the card comes up with no Gold or Kills guessed, then the server's tally of the stamped hunt fills them */
      const cs = heroOf(Object.assign(yard(), { training: YARD_RUN }), STAMP, T0 + 13 * H);
      const centre = centreWith(cs, server);
      const first = awayLine(centre);
      ok(first && first.facts.gold === null && first.facts.kills === null, 'CONTROL: before the read nothing is guessed: ' + JSON.stringify(first && first.facts));
      /* another envelope while the read is in flight asks nothing more */
      for (const fn of cs.subs) fn(cs, 'changed');
      await tick();
      const line = awayLine(centre);
      /* the purse moved 2,500 of coins less 850 of store supplies less the yard's 604: +1,046, never the hunt's +1,650 alone */
      eq([line.facts.gold, line.facts.looted, line.facts.paid, line.facts.yard, line.facts.kills, line.facts.best], [1046, 2500, 850, 604, 390, 'iron_platebody'],
        'the hunt\'s own tally over the absence, less the yard that took over');
      ok(/\+1,046 gold, 390 kills · /.test(line.text) && /Ashwick is training Melee at the yard · /.test(line.text), 'the line: ' + line.text);
      const block = AW.awayBlockOf(cs, line);
      eq([block.result.figs.map((f) => f.key), block.best, block.result.ups], [['xp', 'gold', 'kills'], 'iron_platebody', ['Melee 40 → 42']], 'the card\'s result block is whole, the yard\'s levels beside it');
      const fig = block.result.figs.find((f) => f.key === 'gold');
      eq([fig.value, fig.sub], ['+1,046 gp', 'Gold Collected: 2,500 gp, Supply Cost: 850 gp, Training Cost: 604 gp'], 'the card\'s Gold is the purse\'s move, the yard said under it');
      /* the yard ended: its last stop names this session and what it billed; a last stop of another session, or no section, says no Gold */
      const at = (training, ended) => AR.awayRecapFrom(Object.assign(cs, { env: Object.assign(yard({ ended, from: T0 + 12 * H }), training === undefined ? {} : { training }) }), STAMP);
      const stop = (session) => ({ skills: ['melee'], run: null, last_stop: { reason: 'hours', skill: 'melee', at: iso(T0 + 24 * H), session, xp: 1, paid: 3294 } });
      eq(((at(stop(S2), true) || {}).facts || {}).gold, 2500 - 850 - 3294, 'an ended yard: its whole bill');
      eq([((at(stop('another'), true) || {}).facts || {}).gold, ((at(undefined, false) || {}).facts || {}).gold], [null, null], 'a yard fee the server has not said: no Gold');
      cs.env = Object.assign(yard(), { training: YARD_RUN });
      for (const fn of cs.subs) fn(cs, 'changed');
      await tick();
      eq(calls, [['hr_hunt_analyzer', { p_slot: 0, p_session: S1 }]], 'one read, of that session');
      centre.destroy();
      /* THE HUNT IN VIEW: the page watched it end and roll into the yard, so no card and no read (its end card is in Earlier hunts, recorded
         as it ended: summary-recorder.js, so Earlier hunts has nothing to read either, post-140 audit C4) */
      const seen = [];
      const watched = heroOf(Object.assign(yard(), { hunt: { session_id: S1, hunt_id: 'mosslight_glade', ended: false, session: {}, hero: {}, pose: { units: [] } } }),
        Object.assign({}, STAMP, { at: T0 + 13 * H - MIN }), T0 + 13 * H);
      watched.record.residue.huntSummaries = [{ id: S1, hunt: 'mosslight_glade', at: T0 + 12 * H, reason: 'stamina' }];
      const wc = centreWith(watched, { rpc: async (n, a) => { seen.push([n, a]); return { ok: false }; } });
      watched.env = yard();
      for (const fn of watched.subs) fn(watched, 'changed');
      await tick();
      ok(!awayLine(wc) && seen.length === 0, 'a hunt watched into the yard raised a card or a read: ' + JSON.stringify(seen));
      wc.destroy();
    });

    ta('R3w a hero that died and was sent back to its party\'s hunt is on the return: the death, the return, and the gold of both hunts (review 2026-12-31)', async () => {
      const server = { rpc: async () => ({ ok: true, body: { ok: true, hunt_ms: 6 * H, session: {}, hero: { kills: 400, coins: 2600, waste: 900, loot: { bones: 50 } } } }) };
      const back = () => Object.assign(yard({ died: true }), { hunt_after: null, hunt: { session_id: S2, hunt_id: 'mosslight_glade', ended: false, session: {}, hero: {}, pose: { units: [] } },
        hunt_analyzer: { session_id: S2, hunt_ms: 6 * H, session: {}, hero: { kills: 300, coins: 1200, waste: 200, loot: {} } } });
      const cs = heroOf(back(), STAMP, T0 + 13 * H), centre = centreWith(cs, server);
      await tick();
      const line = awayLine(centre);
      ok(line && line.facts.cameBack && line.facts.name === 'Ashwick' && line.facts.died && line.facts.after === 'Ashwick returned to Mosslight Glade.', 'the hero is not on the return: ' + JSON.stringify(line && line.facts));
      eq([line.facts.looted, line.facts.paid, line.facts.gold, line.facts.kills], [2500 + 1200, 850 + 200, 2650, 690], 'the gold and kills of both its hunts');
      const block = AW.awayBlockOf(cs, line);
      ok(block.why === line.facts.died && /^Ashwick returned to Mosslight Glade\. /.test(block.when), 'its row reads ' + JSON.stringify([block.why, block.when]));
      centre.destroy();
      /* a second death between them: a hunt nobody read, so no figure, and the hero still stands there */
      const twice = back(); twice.death_log.unshift({ ...twice.death_log[0], id: 10, at: iso(T0 + 8 * H), session: '33333333-3333-4333-8333-333333333333' });
      const late = AR.awayRecapFrom(Object.assign(cs, { env: twice }), STAMP);
      eq([late.facts.gold, late.facts.kills, late.facts.name], [null, null, 'Ashwick'], 'a hunt between them that nobody read');
      /* ...and once each is read, all three are in the total, both deaths are said, and the card opens on the death (review 2026-12-31: 562,722 gp gained, 415,796 said) */
      const again = heroOf(twice, STAMP, T0 + 13 * H), wide = centreWith(again, server);
      await tick(); await tick();
      const full = awayLine(wide);
      eq([full && full.facts.looted, full && full.facts.paid, full && full.facts.gold, full && full.facts.kills], [2500 + 2600 + 1200, 850 + 900 + 200, 4350, 390 + 400 + 300 - 0], 'the gold and kills of all three hunts');
      ok(full.facts.died.split('Ashwick').length === 3, 'both deaths are said: ' + full.facts.died);
      eq(AP.endedLineOf([full], () => again), 'Ashwick died 2 times. The party continues hunting.', 'the first line of the return');
      eq(AP.endedLineOf([line], () => cs), 'Ashwick died. The party continues hunting.', 'the first line after one death');
      wide.destroy();
    });

    ta('R3w a Start that waited for a small save does nothing once another hero is on screen (Security 2027-01-01)', async () => {
      for (const same of [true, false]) {
        const sc = { pending: 'x', quick: true, next: null }, hero = { slot: 0 }, ctx = { character: hero, peers: () => { asked++; return []; } };
        let asked = 0;
        SJ.HOLD_ACTS['start-without'](ctx, sc, () => {}, () => {});
        ok(typeof sc.next === 'function' && !asked, 'the press did not wait');
        if (!same) ctx.character = { slot: 1 };
        sc.pending = null;
        try { sc.next(); } catch { /* the stand-in hero holds no more than its slot */ }
        eq(asked > 0, same, same ? 'the same hero: it goes' : 'another hero: nothing');
      }
    });

    t('R3l a death during the absence offers the death popup\'s Bless Again on the away card while the hero lacks one (post-patch audit B5)', () => {
      /* THE BROWSER CLOSED, the yard took over from a hunt that died: three Blessings used up */
      const cs = heroOf(Object.assign(yard({ died: true }), { blessings: blessed(false) }), STAMP, T0 + 13 * H);
      const centre = centreOf(cs);
      const line = awayLine(centre);
      eq(AW.awayBlockOf(cs, line).bless, 'Bless Again', 'the yard\'s card after a death');
      cs.env = Object.assign(yard({ died: true }), { blessings: blessed(true) });
      eq(AW.awayBlockOf(cs, line).bless, '', 'blessed again since: no press');
      /* the press: the Shop on its Services tab for the hero on screen, else that hero shown first */
      const done = [];
      const ctx = { alerts: { list: () => [line], dismiss: () => true }, character: { slot: 0 }, goTo: (s, w) => done.push(['goTo', s, w]),
        wm: { close: (id) => done.push(['close', id]), openTab: (w, tab) => done.push(['tab', w, tab]) } };
      const el = { getAttribute: (k) => (k === 'data-alert' ? line.key : null) };
      ok(AW.renderAway.act(ctx, null, 'away-bless', { type: 'click' }, el) === true, 'the press is the card\'s');
      eq(done, [['close', 'away'], ['tab', 'shop', 'services']], 'Bless Again opens Shop, Services');
      done.length = 0; ctx.character = { slot: 1 };
      AW.renderAway.act(ctx, null, 'away-bless', { type: 'click' }, el);
      eq(done, [['close', 'away'], ['goTo', 0, 'shop']], 'another hero\'s: that hero, then the Shop');
      centre.destroy();
      /* ...and a hunt that died while away with nothing after it (no yard): the same press */
      const S9 = '99999999-9999-4999-8999-999999999999';
      const plain = heroOf({ name: 'Ashwick', level: { xp: XP57 + 10, level: 57, into: 0, need: 1 }, blessings: blessed(false),
        hunt: { session_id: S9, hunt_id: 'mosslight_glade', ended: true, session: { end_reason: 'died', ended_at: iso(T0 + 6 * H) }, hero: {}, pose: { units: [] } },
        death_log: [{ id: 3, at: iso(T0 + 6 * H), hunt: 'mosslight_glade', session: S9, monster: 'warband_captain', xp: 900, xp_lost: { level: 900 }, saved: { level: 2700 }, blessings: 3 }] },
        { s: S9, at: T0, xp: XP57, lv: 57, h: 'mosslight_glade' }, T0 + 9 * H);
      const pc = centreOf(plain, 1);
      eq(AW.awayBlockOf(plain, awayLine(pc)).bless, 'Bless Again', 'a hunt that died while away, the hero not on screen');
      pc.destroy();
    });

    t('R3m a hunt out of gold says why with the numbers that ended it, on the end card and the away card (post-patch audit B3)', () => {
      /* the words are the text home's (summary.js, a genre label since the v0.2.141 read); the numbers in each slot are this test's */
      const WHY = PT.t('summary.end_gold_out_why', { floor: '300 gp', spent: '1,160 gp', coins: '680 gp' });
      /* THE HUNT IN VIEW: its end card (the stored summary's server tally: coins 680, loot 311, balance -169, so 1,160 gp of store supplies) */
      const card = { reason: 'gold_out', gold: 680, lootValue: 311, balance: -169 };
      eq(SM.reasonWords(card, 'Solo', null, 300), WHY, 'the end card');
      eq(SM.reasonWords(card, 'Solo', null, null), PT.t('summary.end_gold_out'), 'no reserve from the server: the label alone');
      eq(SM.reasonWords({ reason: 'gold_out' }, 'Solo', null, 300), PT.t('summary.end_gold_out_floor', { floor: '300 gp' }), 'no tally: the reserve alone');
      /* NO CAUSE IS CLAIMED (post-140 audit C9): the coins beat the supplies and the reserve was raised over the purse mid-hunt. It read
         "the coins brought in 14,325 gp, so your gold fell to your 20,000 gp reserve": a cause the numbers deny. */
      const raised = SM.reasonWords({ reason: 'gold_out', gold: 14325, lootValue: 0, balance: 14325 - 9706 }, 'Solo', null, 20000);
      eq(raised, PT.t('summary.end_gold_out_why', { floor: '20,000 gp', spent: '9,706 gp', coins: '14,325 gp' }),
        'coins over supplies, a reserve over the purse');
      ok(!/so your gold fell|fell to/.test(raised), 'a cause the numbers deny: ' + raised);
      /* THE BROWSER CLOSED: the away card's line and its why, from the hunt's analyzer and the server's reserve */
      const S7 = '77777777-7777-4777-8777-777777777777';
      const away = heroOf({ name: 'Solo', level: { xp: XP57 + 500, level: 57, into: 0, need: 1 }, hunt_settings: { gold_floor: 300 },
        hunt: { session_id: S7, hunt_id: 'millrace_sewer', ended: true, session: { end_reason: 'gold_out', ended_at: iso(T0 + 3 * H) }, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 35, coins: 680, waste: 1160, loot_value: 311, balance: -169 } } },
        { s: S7, at: T0, xp: XP57, lv: 57, gold: 0, sp: 0, kills: 0 }, T0 + 4 * H);
      const line = AR.awayRecapOf(away);
      ok(line && line.text.includes(WHY.replace(/\.$/, '')), 'the away line: ' + JSON.stringify(line && line.text));
      /* the card closes its why with a full stop, as it does every end's (away-recap.js dot) */
      eq(AW.awayBlockOf(away, line).why, WHY.replace(/\.$/, ''), 'the away card');
    });

    /* R3s (audit 2026-11-19 L4, the day-2 return, played): 1 h 9 min of 12 h stamina and the card's one press was Hunt again on the same ground,
       nothing naming the yard (open from Level 10), gathering or the farm. With stamina short the card offers the loops this hero has OPEN that
       use none, each read off the server's sections (the yard's rate Level, a party, the field), never a client-held Level */
    t('R3s stamina short on return: the away card offers the stamina-free loops the server says are open, the end line names the same', () => {
      const S8 = '88888888-8888-4888-8888-888888888888', END8 = T0 + 30 * MIN;
      const env = (o = {}) => Object.assign({ name: 'Wrenna', level: { xp: XP57, level: 12, into: 0, need: 1 },
        state: { active_kind: 'idle', active_id: null, active_since: iso(END8 + 8000) },
        stamina: { ms: 69 * MIN, max_ms: 12 * H, at: iso(T0 + 13 * H), hunting: false },
        hunt: { session_id: S8, hunt_id: 'meadowbrook_thicket', ended: true, session: { end_reason: o.reason || 'stamina', ended_at: iso(END8) }, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 900, coins: 0 } },
        training: { skills: ['melee'], max_hours: 12, quotes: [], rate: { xp_h: 30000, xp_h_item: 90000, boost_pm: 3000, min_level: 10, level: o.lv || 12 } },
        farm_land: { cap: 2, plot_level: 1, upgrade: null, plots: [] } }, o.env || {});
      const card = (o) => {
        const cs = heroOf(env(o), { s: S8, at: T0, xp: XP57, lv: 12, gold: 0, sp: 0, kills: 0 }, T0 + 13 * H);
        const line = AR.awayRecapOf(cs);
        ok(line, 'the return raised no card for ' + JSON.stringify(o));
        return line ? AW.awayBlockOf(cs, line) : {};
      };
      const loops = (b) => (b.rest ? b.rest.loops.map((l) => l.go + ':' + l.label) : null);
      const all = card({});
      /* the label is the text table's own (src/data/text/away.js free_go_work) */
      const WORK = 'work:' + PT.t('away.free_go_work');
      eq([all.go, loops(all), all.rest && all.rest.head], ['again', ['train:Training Yard', WORK, 'farm:Farm'], ''],
        'Level 12, solo, a field: the yard, the Jobs list, the farm; the stamina end already said them, so no second line');
      ok(all.when.includes('While your stamina refills, you can train at the yard, work a job or farm.'), 'the end line names the same loops: ' + all.when);
      /* the yard only from the SERVER's Level and solo; the farm only with a field */
      eq(loops(card({ lv: 7 })), [WORK, 'farm:Farm'], 'under the yard\'s Level: no yard');
      eq(loops(card({ env: { training: null, farm_land: null } })), [WORK], 'no yard rate, no field sent: neither (fail safe)');
      eq(loops(card({ env: { party: { id: '00000000-0000-4000-8000-000000000001', self_seat: 0, leader_seat: 0,
        members: [{ seat: 0, name: 'Wrenna', level: 12, weapon: 'sword' }, { seat: 1, name: 'Mira', level: 12, weapon: 'bow' }] } } })),
      [WORK, 'farm:Farm'], 'in a party: no yard (training is solo)');
      /* QA pass 10 F12: the server refuses a seat's restart always ("A party hunts one ground. Leave the party to hunt somewhere else."): its press is the Hunt summary */
      eq(card({ env: { party: { id: '00000000-0000-4000-8000-000000000001', self_seat: 0, leader_seat: 0,
        members: [{ seat: 0, name: 'Wrenna', level: 12, weapon: 'sword' }, { seat: 1, name: 'Mira', level: 12, weapon: 'bow' }] } } }).go, 'summary', 'in a party: the press is the Hunt Summary, never a refused restart');
      /* another end with stamina short: the line of its own heads the presses */
      const hours = card({ reason: 'hours' });
      eq([hours.rest && hours.rest.head, loops(hours)], ['While stamina refills', ['train:Training Yard', WORK, 'farm:Farm']], 'a time limit with stamina short');
      /* CONTROL: stamina enough for a real hunt (5 h of 12) offers nothing more */
      eq(card({ env: { stamina: { ms: 5 * H, max_ms: 12 * H, at: iso(T0 + 13 * H), hunting: false } } }).rest, null, 'stamina for a hunt: no loops row');
    });

    /* R3o (audit 2026-11-19 L2): after the Cellar's Level 5 end the away card pressed "Hunt summary", whose Next ground row lay under the sticky
       foot. Its press is now the next ground itself, the summary's own Go to, and the summary stays one press away */
    t('R3o an outgrown ground\'s away card presses the next ground, by the server\'s Level', () => {
      const S9 = '99999999-9999-4999-8999-999999999999';
      const env = (lv) => ({ name: 'Wrenna', level: { xp: XP.charXpForLevel(lv), level: lv, into: 0, need: 1 },
        state: { active_kind: 'idle', active_id: null, active_since: iso(T0 + 2 * H) },
        stamina: { ms: 9 * H, max_ms: 12 * H, at: iso(T0 + 4 * H), hunting: false },
        hunt: { session_id: S9, hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'outgrown', ended_at: iso(T0 + 2 * H) }, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 300, coins: 0 } } });
      const block = (lv) => { const cs = heroOf(env(lv), { s: S9, at: T0, xp: XP.charXpForLevel(4), lv: 4, gold: 0, sp: 0, kills: 0 }, T0 + 4 * H);
        const line = AR.awayRecapOf(cs); ok(line, 'no card at Level ' + lv); return line ? AW.awayBlockOf(cs, line) : {}; };
      const b5 = block(5);
      eq([b5.go, b5.label, b5.ground, b5.summary], ['ground', 'Go to The Sewer', 'millrace_sewer', true],
        'Level 5 out of the Cellar: Go to The Sewer, the Hunt Summary beside it');
    });

    /* THE NIGHT AFTER A HUNT THAT ENDED ITSELF (audit 2026-11-29 R-01, lane L2; src/shell/away-recap.js idle line): the Mill Cellar ends itself at
       Level 5. BOTH PATHS: watched to its end, then the game closed for the night (the casual's and the phone's returns said nothing at all), and
       ended with the game already closed (AR-11's card). Each comes back as one card with the next ground as its press. */
    t('R3q the night after a hunt that ended itself: told once with the hunt viewed, as a hunt line with the browser closed (audit 2026-11-29 R-01)', () => {
      const S9 = '99999999-9999-4999-8999-999999999999', END = T0 + 2 * H;
      const env = (reason = 'outgrown') => ({ name: 'Wrenna', level: { xp: XP.charXpForLevel(5), level: 5, into: 0, need: 1 },
        state: { active_kind: 'idle', active_id: null, active_since: iso(END) },
        stamina: { ms: 12 * H, max_ms: 12 * H, at: iso(END + 12 * H), hunting: false },
        hunt: { session_id: S9, hunt_id: 'mill_cellar', ended: true, session: { end_reason: reason, ended_at: iso(END) }, hero: {}, pose: { units: [] } },
        hunt_analyzer: { hero: { kills: 300, coins: 900, waste: 100 } },
        /* the hunt's own Inner Flame line (21 section 1.5): the closed card says it, the night after it never does */
        flame: { level: 3, height: 10, hunts: [{ session: S9, luck_pm: 50, units: 12 }] } });
      const running = { s: S9, at: END - MIN, xp: XP.charXpForLevel(4) + 900, lv: 4, gold: 850, sp: 90, kills: 290 };
      /* THE HUNT VIEWED: the page saw the end, the player stayed half an hour, then closed the game for ten hours */
      const seen = heroOf(env(), running, END + MIN);
      ok(AR.stampAway(seen) === true && seen.record.residue.awaySeen.s === S9 && seen.record.residue.awaySeen.at === END + MIN, 'the end seen: one last stamp past it');
      const bye = heroOf(env(), seen.record.residue.awaySeen, END + 30 * MIN);
      ok(AR.stampAway(bye, true) === true && bye.record.residue.awaySeen.at === END + 30 * MIN, 'the leave renews it: the night counts from here');
      const real = Date.now;
      try {
        const back = heroOf(env(), bye.record.residue.awaySeen, END + 30 * MIN + 10 * H);
        const centre = centreOf(back);
        const line = awayLine(centre);
        ok(line && line.facts.idle === true && /^Away 10h · Wrenna waited in town · Hunt Ended 10h 30m ago · Ground outgrown/.test(line.text)
          && !/Level \d+ to|Level XP|gold|kills/.test(line.text), 'the hunt viewed: the night after it is told, with no figure: ' + JSON.stringify(line && line.text));
        const b = line ? AW.awayBlockOf(back, line) : {};
        eq([b.place, b.result && b.result.level, b.result && b.result.figs.length, b.best, b.cause, b.flame, b.why, b.go, b.label],
          ['In town', null, 0, null, '', '', 'Ground outgrown', 'ground', 'Go to The Sewer'], 'the hunt viewed: its card is the wait, why it ended and the next ground');
        /* ONE MOMENT FOR THE WAIT (QA pass 12: "Away 12 h 1 min" over "Waited in town: 12 h 16 min"): the line says how long ago the hunt ended, its tip kept */
        const seen = heroOf(env(), bye.record.residue.awaySeen, END + 30 * MIN + 10 * H);
        seen.env.state = { active_kind: 'idle', active_since: iso(END + MIN) };
        const wait = AW.awayBlockOf(seen, AR.awayRecapOf(seen));
        ok(/^It ended 10h 30m ago\. Recruit your party, /.test(wait.when) && !/Waited in town/.test(wait.when), 'an idle card counts its wait from one moment: ' + wait.when);
        /* read (closed): the stamp goes idle, and the next return, however long, says nothing of this hunt again */
        centre.dismiss(line.key);
        for (const fn of back.subs) fn(back, 'changed');
        ok(back.record.residue.awaySeen.s === AR.IDLE_STAMP, 'the card read: the stamp went idle: ' + JSON.stringify(back.record.residue.awaySeen));
        centre.destroy();
        Date.now = real;
        const again = centreOf(heroOf(env(), { s: AR.IDLE_STAMP, at: END + 11 * H }, END + 30 * H));
        ok(!awayLine(again), 'a second night after the same hunt is never told: ' + JSON.stringify(again.list().map((a) => a.text)));
        again.destroy();
      } finally { Date.now = real; }
      /* under an hour away it is a break, not a night; a Leave by hand is the player's own stop */
      ok(AR.awayRecapOf(heroOf(env(), { ...running, at: END + 30 * MIN }, END + 30 * MIN + 50 * MIN)) === null, 'fifty minutes idle say nothing');
      ok(AR.awayRecapOf(heroOf(env('left'), { ...running, at: END + 30 * MIN }, END + 30 * MIN + 10 * H)) === null, 'a hunt left by hand says nothing after');
      /* THE BROWSER CLOSED: the stamp was the running hunt's when the game closed, and the Cellar ended in the night: the hunt's own line */
      const closed = heroOf(env(), running, END + 8 * H);
      const hunted = AR.awayRecapOf(closed);
      ok(hunted && !hunted.facts.idle && /^Away 8h 1m · Wrenna hunted Mill Cellar · Level 4 to 5, /.test(hunted.text) && /Ground outgrown/.test(hunted.text),
        'the browser closed: the hunt line, its Levels and why it ended: ' + JSON.stringify(hunted && hunted.text));
      const cb = hunted ? AW.awayBlockOf(closed, hunted) : {};
      eq([cb.result && cb.result.level && cb.result.level.to, cb.flame, cb.go, cb.label], [5, 'The Great Hearth burned 12 Remains for +5% Luck.', 'ground', 'Go to The Sewer'],
        'the browser closed: its card keeps the hunt\'s own lines and presses the next ground too');
    });

    t('R3u a hero\'s line that another hunts on alone is said and stands only while that hero does (QA pass 12)', () => {
      const PARTY = '22222222-2222-4222-8222-222222222222', AT = iso(T0);
      const seats = (on) => [{ seat: 0, name: 'Alma', hunting: false, unit: null, ended: { why: 'left', at: AT } }, { seat: 1, name: 'Ferrin', hunting: on, unit: on ? 1 : null }];
      const envOf = (self, open, sid) => ({ name: self ? 'Ferrin' : 'Alma', level: { xp: 1, level: 14, into: 1, need: 9 }, party: { id: PARTY, hunt: 'wickstead', max: 4, leader_seat: 0, self_seat: self, members: seats(true) },
        hunt: { session_id: sid, hunt_id: 'wickstead', ended: !open, session: open ? {} : { end_reason: 'left', ended_at: AT }, hero: {}, pose: { units: [] } } });
      const S = ['33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444'];
      const pair = () => [0, 1].map((slot) => Object.assign(heroOf(envOf(slot, slot === 1, S[slot]), undefined, T0 + MIN), { slot }));
      const said = (c) => c.list().filter((a) => /hunts on alone/.test(a.text)).map((a) => a.text);
      const [alma, ferrin] = pair(), both = [alma, ferrin], acct = { viewed: 9, character: (n) => both.find((o) => o.slot === n), characters: () => both, subscribe: () => () => {} };
      const c = AL.createAlertCenter(acct, { track: () => {}, clock: () => 0 });
      eq(said(c), ['Alma: Left the hunt. Ferrin hunts on alone.'], 'CONTROL: Ferrin hunts on, and Alma says so');
      /* Ferrin's own hunt ends: his record says so, Alma's party section (older) still shows him hunting */
      ferrin.env.hunt = envOf(1, false, S[1]).hunt;
      for (const fn of ferrin.subs) fn(ferrin, 'changed');
      eq(said(c), [], 'the line goes with Ferrin home, whichever record says it');
      c.destroy();
      /* he had pressed Leave already: it is never said */
      const left = pair();
      left[1].leaveAt = () => T0 + 34000;
      const d = AL.createAlertCenter(Object.assign({}, acct, { character: (n) => left.find((o) => o.slot === n), characters: () => left }), { track: () => {}, clock: () => 0 });
      eq(said(d), [], 'a hero leaving too hunts on for nobody');
      d.destroy();
      /* ONE LEAVE FOR THE PARTY (played through 2026-12-24): two are home, the third walks out at its own swing and no record says so yet; one of the two that left hours before is no party leaving */
      const three = (gap) => { const list = pair(), at = iso(T0 - gap); for (const h of list) h.env.party.members = seats(true).concat([{ seat: 2, name: 'Bram', hunting: false, unit: null, ended: { why: 'left', at } }]);
        const e = AL.createAlertCenter(Object.assign({}, acct, { character: (n) => list.find((o) => o.slot === n), characters: () => list }), { track: () => {}, clock: () => 0 }), out = said(e); e.destroy(); return out; };
      eq([three(9000), three(3 * 60 * MIN)], [[], ['Alma: Left the hunt. Ferrin hunts on alone.']], 'the last of a party on its way home hunts on for nobody');
    });

    t('R9 the end card\'s Gold is what the purse kept, the away card\'s own reading, and a record with no spend says Coins (post-patch audit, end card)', () => {
      /* THE HUNT IN VIEW: its end card, the stored summary's server tally (coins 615, loot 314, balance -171: 1,100 gp of store supplies) */
      const cur = { hunt: 'millrace_sewer', lvFrom: 5, lvTo: 6, ups: [], xp: 8024, xpH: 25383, gold: 615, lootValue: 314, balance: -171, kills: 35, ms: 18 * MIN };
      const fig = HSUM.resultOf(cur).figs.find((f) => f.key === 'gold');
      eq([fig.label, fig.value, fig.sub], ['Gold', '−485 gp', 'Gold Collected: 615 gp, Supply Cost: 1,100 gp'], 'the end card\'s Gold');
      /* THE BROWSER CLOSED: the same hunt told by the away card reads the same figure */
      const away = AW.awayBlockOf(null, { facts: { gold: -485, looted: 615, paid: 1100 } }).result.figs.find((f) => f.key === 'gold');
      eq([away.label, away.value, away.sub], [fig.label, fig.value, fig.sub], 'the away card\'s Gold is the same reading');
      /* a record that sent no spend (the session tally of an older server): its coins under Coins, never as Gold */
      const coins = HSUM.resultOf(Object.assign({}, cur, { lootValue: null, balance: null })).figs.find((f) => f.key === 'gold');
      eq([coins.label, coins.value], ['Coins', '+615 gp'], 'no spend to set against them: Coins');
    });

    t('R10 the analyzer says which figure its coins row is, on the hero\'s tab and the party\'s (post-patch audit, analyzer)', () => {
      const html = AN.renderAnalyzer({});
      ok(/<dt>Coins<\/dt><dd data-stat="gold">/.test(html) && !/<dt>Gold<\/dt><dd data-stat="gold">/.test(html), 'the coins row is labelled Coins');
      ok(/<dt>Gold and Loot\/h<\/dt><dd data-stat="perHour\.goldAndLoot">/.test(html), 'and its rate says it is gold and loot');
    });

    t('R11 an own supply says how long it lasts at the hunt\'s rate, once the server rates it (critic 2026-12-13 C1-F28)', () => {
      const hero = { rated: true, supplies: [{ item: 'cooked_shrimp', source: 'own', count: 60 }, { item: 'raw_meat', source: 'store', count: 90 },
        { item: 'small_potion', source: 'own', count: 0 }] };
      const bag = [{ id: 'cooked_shrimp', qty: 83 }, { id: 'raw_meat', qty: 5 }, { id: 'small_potion', qty: 4 }];
      const got = AN.ownSuppliesLast(hero, bag, 60 * MIN);
      eq([...got.entries()], [['cooked_shrimp', 83 * MIN]], '60 eaten in 1h, 83 left: 1h 23m; a store line and an unused one say nothing');
      eq(AN.ownSuppliesLast(Object.assign({}, hero, { rated: false }), bag, 60 * MIN).size, 0, 'before the server rates the hunt: no forecast');
      eq(AN.ownSuppliesLast(hero, [], 60 * MIN).size, 0, 'none left in the bag: no line');
      const few = { rated: true, supplies: [{ item: 'cooked_shrimp', source: 'own', count: 1 }] };
      eq(AN.ownSuppliesLast(few, bag, 60 * MIN).size, 0, 'one eaten is no rate (playtest loop 15: "89 h" from one shrimp)');
      /* own food the bar never names is said under the supplies (playtest loop 15: a healer knocked out with 439 shrimp unused) */
      const barCs = { read: (k) => (k === 'hunt_settings' ? { preset: 0, slots: [{ empty: false, enabled: true, item: 'cooked_trout', action: { type: 'consume', id: 'cooked_trout' } }], store: [] } : null) };
      eq(AN.idleSupplies(barCs, [{ id: 'cooked_shrimp', qty: 439 }, { id: 'cooked_trout', qty: 50 }, { id: 'bones', qty: 9 }]), [{ item: 'cooked_shrimp', source: 'idle', count: 439 }], 'the shrimp off the bar is said, the trout on it and the bones are not');
    });
  }

  await Promise.all(later);
  return fails;
}

/* H13: hud.js stackBelow over `cases` in a worker of its own; its answers, or null when it has not answered by
   `ms` (a loop that never ends must turn the test red, never hang the run). */
function stackBelowOffThread(url, cases, ms) {
  return new Promise((resolve) => {
    const w = new Worker("const { parentPort, workerData } = require('node:worker_threads');\n"
      + 'import(workerData.url).then((m) => parentPort.postMessage(workerData.cases.map((c) => m.stackBelow(c.r, c.above, c.gap))));',
    { eval: true, workerData: { url, cases } });
    const done = (v) => { clearTimeout(timer); w.terminate(); resolve(v); };
    const timer = setTimeout(() => done(null), ms);
    w.once('message', done);
    w.once('error', () => done(null));
  });
}

async function load(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  return {
    HUD_URL: u(HUD_FILE),
    SHELL_CSS: readFileSync(join(base, 'src/styles/shell.css'), 'utf8'),
    HUNT_CSS: readFileSync(join(base, 'src/styles/hunt.css'), 'utf8'),
    PS: await import(u('src/shell/presence-strip.js')),
    WM: await import(u(WM_FILE)),
    WS: await import(u('src/shell/window-sizes.js')),
    HUD: await import(u(HUD_FILE)),
    WO: await import(u('src/shell/while-open.js')),
    CL: await import(u('src/shell/calm-loops.js')),
    SH: await import(u('src/shell/shell-hud.js')),
    CS: await import(u('src/session/residue.js')),
    AR: await import(u('src/shell/away-recap.js')),
    AL: await import(u('src/shell/alerts.js')),
    AW: await import(u('src/shell/windows/away.js')), AP: await import(u('src/shell/away-party.js')), SJ: await import(u('src/shell/stop-jobs.js')),
    SM: await import(u('src/hunt-view/summary-model.js')),
    HSUM: await import(u('src/shell/windows/hunt-summary.js')),
    AN: await import(u('src/shell/widgets/analyzer.js')),
    AH: await import(u('src/shell/after-hunt.js')),
    HA: await import(u('src/shell/hunt-after.js')),
    XP: await import(u('src/core/xp.js')),
    WH: await import(u('src/shell/window-head.js')),
    SW: (await import(u('src/data/shell-windows.js'))).SHELL_WINDOWS,
    /* the words themselves are the text home's (src/data/text/), read here, never pasted; the party panel's own label for R3p */
    PT: await import(u('src/render/player-text.js')),
    CK: await import(u('src/shell/click-shield.js')),
    HT: await import(u('src/shell/widgets/hunt-topbar.js')),
  };
}

const WH_FILE = 'src/shell/window-head.js';
const MUTANTS = [
  { test: 'R11', file: 'src/shell/widgets/analyzer.js', from: '&& barIndexOf(cs, l.id) < 0)', to: ')' },
  { test: 'R11', file: 'src/shell/widgets/analyzer.js', from: '!(x.count >= LASTS_MIN_USED)', to: '!(x.count > 0)' },
  { test: 'W3b', file: 'src/shell/window-manager.js', from: 'if (!isHome(id) && !floating.has(id)) close(id);', to: 'if (isHome(id)) close(id);' },
  { test: 'W3b', file: 'src/shell/window-manager.js', from: 'if (!isHome(id) && !floating.has(id)) close(id);', to: 'if (!isHome(id)) close(id);' },
  /* critic 2026-12-13 C1-F28 */
  { test: 'R11', file: 'src/shell/widgets/analyzer.js', from: "if (!hero || !hero.rated || !(sessionMs > 0)", to: "if (!hero || !(sessionMs > 0)" },
  { test: 'R11', file: 'src/shell/widgets/analyzer.js', from: "if (x.source !== 'own' || !(x.count >= LASTS_MIN_USED)", to: "if (!(x.count >= LASTS_MIN_USED)" },
  /* live audit 2026-12-07 (lane/audit-ui-1208) */
  { test: 'W40', file: 'src/shell/click-shield.js', from: 'now.at - last.at < SHIELD_MS', to: 'false' },
  { test: 'W41', file: 'src/shell/window-rows.js', from: 'at.get(id) && at.get(id) !== scene', to: 'false' },
  { test: 'W42', file: 'src/shell/widgets/hunt-topbar.js', from: '!train && !!h && !!h.ended', to: 'false' },
  { test: 'W43', file: WM_FILE, from: 'width: Math.min(width(id), Math.max(RESIZE_MIN.w, world().width - 2 * DOCK_EDGE))', to: 'width: width(id)' },
  { test: 'W44', file: 'src/styles/hunt.css', from: '@media (max-width: 900px) { .hb-read-r { display: none; } }', to: '' },
  { test: 'R6', file: 'src/session/residue.js', from: "  scene: sanitizeScene,", to: '' },
  { test: 'W15c', file: 'src/shell/window-box.js', from: 'Math.min(row.width, wd.width * (row.share || 1))', to: 'row.width' },
  { test: 'W15c', file: 'src/shell/window-box.js', from: 'Number.isFinite(s.w) ? s.w : box ? box[0] : Math.min(', to: 'box ? box[0] : Math.min(' },
  { test: 'W15c', file: WM_FILE, from: ' && !leaving.has(x));', to: ');' },
  /* W15b: a window open from the start (lane/a-chat-opens) */
  { test: 'W15b', file: WM_FILE, from: '    if (isPhone()) return [];\n', to: '' },
  { test: 'W15b', file: WM_FILE, from: 'if (starting) open.unshift(id); else open.push(id);', to: 'open.push(id);' },
  { test: 'W15b', file: WM_FILE, from: ' && open.length < MAX_OPEN && !(isShut', to: ' && !(isShut' },
  { test: 'W15b', file: WM_FILE, from: '    if (!starting && rows.get(id).startsOpen) mine.add(id);\n', to: '' },
  { test: 'W15b', file: WM_FILE, from: 'if (!reducedMotion() && !starting) entering.add(id);', to: 'if (!reducedMotion()) entering.add(id);' },
  { test: 'W15b', file: WM_FILE, from: 'const caret = !starting && rows.get(id).typing === true;', to: 'const caret = rows.get(id).typing === true;' },
  { test: 'W15b', file: WM_FILE, from: 'const l = live().filter((id) => !rows.get(id).startsOpen || mine.has(id));', to: 'const l = live();' },
  { test: 'W15b', file: WM_FILE, from: 'return keyable(r.id) && (r.typing && isOpen(r.id) ? openWindow(r.id) : toggle(r.id));', to: 'return toggle(r.id);' },
  { test: 'W15b', file: WM_FILE, from: '    if (rows.get(id).startsOpen) keep(id, false);\n', to: '' },
  { test: 'R3s', file: 'src/shell/windows/away.js', from: ' && !partyMembershipOf(cs)) {', to: ') {' },
  /* PS1: a party between hunts is at no ground (QA pass 10 F12) */
  { test: 'PS1', file: 'src/shell/presence-strip.js', from: ' && m.anyHunting;', to: ';' },
  { test: 'PS1', file: 'src/shell/presence-strip.js', from: 's.parties.filter((p) => p.name !== lead)', to: 's.parties.slice()' },
  /* R4b: Chat's open-at-start pick is a residue field the allowlist keeps (lane/a-chat-opens) */
  { test: 'W15c', file: WM_FILE, from: '      const was = lastAt.get(id) || placeOf(id);', to: '      const was = lastAt.get(id);' },
  { test: 'H15b', file: HUD_FILE, from: 'unplaced(all[cls])', to: 'all[cls]' },
  { test: 'H15b', file: HUD_FILE, from: '    if (own === IRON_LAYOUT && next.desktop) next[own] = {};\n', to: '' },
  { test: 'R4c', file: 'src/shell/window-sizes.js', from: "(iron() ? 'iron-' : '') + id", to: 'id' },
  { test: 'R4c', file: 'src/session/residue.js', from: '  winPlace: sanitizeWinPlace,', to: '  winPlaceGone: sanitizeWinPlace,' },
  { test: 'R4b', file: 'src/session/residue.js', from: '  chatOpen: sanitizeSwitch,', to: '  chatOpenGone: sanitizeSwitch,' },
  /* R3f: when the hunt ends (lane/c-hunt-itinerary) */
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "      if (!doing) continue;\n", to: '' },
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "job.kind !== 'trade_job') return null;", to: "job.kind) return null;" },
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "  if (d.kind === 'trade_job') return workDoneWords(d, name);\n", to: '' },
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "  const d = a && a.last && a.last.session === id ? a.last.done : null;\n", to: "  const d = a && a.last ? a.last.done : null;\n" },
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "return a && a.now ? planWords(", to: "return a ? planWords(" },
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "h && trainingHuntOf(h.huntId) ? null : a.job;", to: "a.job;" },
  /* newcomer audit 2026-12-05: a Level gained in view is told again as gained away (the off-screen heroes' "Level 5 → 10") */
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'was.s === next.s && (was.lv === next.lv || !Number.isSafeInteger(was.lv)) && next.at', to: 'was.s === next.s && next.at' },
  /* newcomer audit 2026-12-05: the yard offered under its Level */
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "row.place === 'yard' && !underYard(tr)) {", to: "row.place === 'yard') {" },
  /* ...and none for a party's hero, which the server trains (1687-job-then-train.sql) */
  { test: 'R3f', file: 'src/shell/hunt-after.js', from: "row.place === 'yard' && !underYard(tr)) {", to: "row.place === 'yard' && !underYard(tr) && !cs.read('party')) {" },
  /* W17: rise (Hunt prep rises over the bar whenever it needs the room, Coordinator review 2026-11-17) */
  { test: 'W17', file: 'src/shell/window-manager.js', from: '(rise || cap < DOCK_ROOM_PX)', to: '(cap < DOCK_ROOM_PX)' },
  { test: 'W17', file: 'src/data/shell-windows.js', from: 'over: true, rise: true,', to: 'over: true,' },
  /* W17-W21: one window header (lane/b-window-header) */
  /* `also`: the narrow window with a long name the rule is for (v0.2.124's "Gathering and crafting", whose band says "Skills" since v0.2.138):
     with none in the tree the rule has nothing to hold, so the plant brings its case back with its defect */
  { test: 'W22', file: 'src/styles/shell.css', from: '> .hs-win-title { letter-spacing: .04em; }', to: '> .hs-win-title { }',
    also: [{ file: 'src/data/shell-windows.js', from: "key: 'g', glyph: 'uiPickaxe', width: 760,", to: "title: 'Gathering and crafting', key: 'g', glyph: 'uiPickaxe', width: 760," }] },
  { test: 'W17', file: WH_FILE, from: "    + '<button type=\"button\" class=\"hs-back\" data-hs-back=\"' + id + '\" hidden>&lsaquo; ' + esc(t('controls.back')) + '</button>'\n", to: '' },
  { test: 'W17', file: WH_FILE, from: "    + (help ? '<button type=\"button\" class=\"hs-help\"", to: "    + (false ? '<button type=\"button\" class=\"hs-help\"" },
  { test: 'W17', file: WH_FILE, from: "  const key = row.key && !row.noShortcut && !touch ?", to: '  const key = row.key ?' },
  { test: 'W17', file: 'src/data/shell-windows.js', from: "help: 'windows.help_shop', ", to: '' },
  { test: 'W17', file: 'src/shell/window-rows.js', from: "    if (r.beside !== undefined && !(Array.isArray(r.beside) && r.beside.length && r.beside.every((x) => typeof x === 'string' && x !== r.id)))", to: '    if (false)' },
  { test: 'W18', file: WM_FILE, from: '    return occ.length && occ.every((q) => besides(id, q.id)) ? world().width - DOCK_EDGE : world().width * (iron() ? IRON_DOCK_MAX : DOCK_MAX);', to: '    return world().width * (iron() ? IRON_DOCK_MAX : DOCK_MAX);' },
  { test: 'W18', file: WM_FILE, from: '    return occ.length && occ.every((q) => besides(id, q.id)) ? world().width - DOCK_EDGE : world().width * (iron() ? IRON_DOCK_MAX : DOCK_MAX);', to: '    return occ.length ? world().width - DOCK_EDGE : world().width * (iron() ? IRON_DOCK_MAX : DOCK_MAX);' },
  { test: 'W18', file: WM_FILE, from: '    if (isOver(id)) { slot.set(id, DOCK_EDGE); return; }\n', to: '' },
  /* W45: one rule for a second window under the switch (play-test 2026-12-21 P1-1) */
  { test: 'W45', file: WM_FILE, from: '    return live().filter((x) => x !== id && isOver(x) && close(x));', to: '    return [];' },
  { test: 'W45', file: WM_FILE, from: 'const gone = gave.concat(others.filter((x) => x !== partner));', to: 'const gone = others.filter((x) => x !== partner);' },
  { test: 'W45', file: WM_FILE, from: "const isOver = (id) => (iron() ? sizeClass(id) === 'l' : rows.get(id).over === true);", to: "const isOver = (id) => rows.get(id).over === true || (iron() && sizeClass(id) === 'l');" },
  { test: 'W45', file: 'src/data/shell-windows.js', from: "id: 'talents', size: 'l',", to: "id: 'talents', size: 'm'," },
  { test: 'W18', file: WM_FILE, from: ' && !leaving.has(d) && !isOver(d))', to: ' && !leaving.has(d))' },
  { test: 'W46', file: WM_FILE, from: 'if (held) { owed = true; return; }', to: '' },
  { test: 'L2', file: 'src/shell/while-open.js', from: 'if (!h.root.isConnected) h.off();', to: '{ }' },
  { test: 'L1', file: 'src/shell/calm-loops.js', from: 'if (n) a.effect', to: 'if (false) a.effect' },
  { test: 'L1', file: 'src/shell/calm-loops.js', from: ' t.duration < SLOW_MS ||', to: '' },
  { test: 'H-FOLD', file: 'src/shell/shell-hud.js', from: 'foldBelow || (foldBelow = parseFloat', to: '(foldBelow = parseFloat' },
  { test: 'W31', file: WM_FILE, from: '    if (!stack() && !isPhone() && turns(id) && !starting && !rows.get(id).startsOpen) {', to: '    if (false) {' },
  { test: 'W31', file: WM_FILE, from: "      const partner = others.filter((x) => besides(id, x) || roomBeside(id, x)).pop();", to: "      const partner = null;" },
  { test: 'W31', file: WM_FILE, from: "      const others = open.filter((x) => x !== id && turns(x) && !leaving.has(x) && !rows.get(x).startsOpen);", to: "      const others = open.filter((x) => x !== id && !leaving.has(x));" },
  { test: 'W31', file: 'src/data/shell-windows.js', from: ", beside: Object.freeze(['character']) }),", to: " }),"},
  { test: 'W31b', file: WM_FILE, from: '    if (l.length) return pages.has(l[l.length - 1]) ? back(l[l.length - 1]) : dismiss(l[l.length - 1]);', to: '    if (l.length) return pages.has(l[l.length - 1]) ? back(l[l.length - 1]) : close(l[l.length - 1]);' },
  { test: 'W31b', file: WM_FILE, from: '      if (returns && gone.length && !returning) tookPlace.set(id, gone);', to: '      if (returns && gone.length && !returning) tookPlace.set(id, gone.slice(-1));' },
  { test: 'W31b', file: WM_FILE, from: '      if (returns && gone.length && !returning)', to: '      if (gone.length && !returning)' },
  { test: 'W31b', file: WM_FILE, from: 'opener || (o.pressIn ? o.pressIn() : null)', to: 'opener' },
  { test: 'W31b', file: WM_FILE, from: '      const returns = by || (rows.get(id).interrupts && !byHandNow);', to: '      const returns = by;' },
  { test: 'W18', file: 'src/data/shell-windows.js', from: "    beside: Object.freeze(['storage', 'shop', 'character']) }", to: "    beside: Object.freeze(['storage']) }" },
  { test: 'W19', file: WM_FILE, from: '    if (by) cameFrom.set(id, by); else if (!returning) cameFrom.delete(id);', to: '    cameFrom.delete(id);' },
  { test: 'W19', file: WM_FILE, from: '    try { close(id); openWindow(to); }', to: '    try { close(id); }' },
  { test: 'W19', file: WM_FILE, from: '    returning = true;\n', to: '' },
  { test: 'W19', file: WM_FILE, from: '    return live().includes(id) && cameFrom.has(id) ? cameFrom.get(id) : null;', to: '    return null;' },
  { test: 'W20', file: WM_FILE, from: '    if (by && (rows.get(id).pageOf || []).includes(by)) {', to: '    if (false) {' },
  { test: 'W20', file: WM_FILE, from: '    pages.delete(id);   // a host takes its page with it\n', to: '' },
  { test: 'W20', file: WM_FILE, from: 'pages.has(l[l.length - 1]) ? back(l[l.length - 1]) : ', to: '' },
  { test: 'W20', file: WM_FILE, from: '    pages.delete(id);   // a host asked for one of its own tabs shows itself, not its page\n', to: '' },
  { test: 'W20', file: WM_FILE, from: '    if (host) { pages.delete(host); emit(); return true; }', to: '' },
  { test: 'W20', file: 'src/data/shell-windows.js', from: "    pageOf: Object.freeze(['hunts']) }", to: '    }' },
  { test: 'W21', file: WH_FILE, from: '    if (best < 0 || ZONE_RANK[g.zone] < ZONE_RANK[list[best].zone]) best = i;', to: '    if (best < 0) best = i;' },
  { test: 'W21', file: WH_FILE, from: '    if (!g || !g.shown || !(g.zone in ZONE_RANK)) return;', to: '    if (!g || !(g.zone in ZONE_RANK)) return;' },
  { test: 'W21', file: WH_FILE, from: "const ZONE_RANK = Object.freeze({ confirm: 0, body: 1, coach: 2 });", to: "const ZONE_RANK = Object.freeze({ confirm: 1, body: 0, coach: 2 });" },
  { test: 'W1', file: WM_FILE, from: 'export const MAX_OPEN = 3;', to: 'export const MAX_OPEN = 4;' },
  { test: 'W2', file: WM_FILE, from: 'export const DOCK_MAX = 0.6;', to: 'export const DOCK_MAX = 0.9;' },
  { test: 'W3', file: WM_FILE, from: 'for (const r of rows.values()) if (r.escape) return openWindow(r.id);', to: '' },
  { test: 'W4', file: WM_FILE, from: "if (up.some((x, i) => open[at + i] !== x)) { for (const x of up) { open.splice(open.indexOf(x), 1); open.push(x); } emit(); }", to: '' },
  { test: 'W5', file: WM_FILE, from: 'if (isPhone() && !isModal(id)) for (const other of open.slice()) drop(other);', to: '' },
  { test: 'W10b', file: WM_FILE, from: 'const isModal = (id) => rows.get(id).modal === true ||', to: 'const isModal = (id) => false ||' },
  { test: 'W10b', file: WM_FILE, from: 'y: Math.round(Math.max(topEdge(boxed()), Math.min(w.height - tall, f.y)))', to: 'y: Math.round(f.y)' },
  { test: 'W13', file: WM_FILE, from: "else Object.assign(e, { docked: true, right: slot.has(id) ? slot.get(id) : DOCK_EDGE,", to: "else Object.assign(e, { docked: true, right: DOCK_EDGE + open.slice(i + 1).filter((d) => !floating.has(d)).reduce((s, d) => s + width(d) + DOCK_GAP, 0)," },
  { test: 'W15', file: WM_FILE, from: "      } else if (!was && isHome(id)) floating.set(id, { home: true });\n", to: '      }\n' },
  { test: 'W15', file: WM_FILE, from: "    if (keepBottom && f && !f.home) f.y = Math.max(0, f.y - (now.h - before.h));", to: '' },
  { test: 'W16', file: WM_FILE, from: '    if (find) findWanted.set(id, find); else findWanted.delete(id);', to: '' },
  { test: 'W16', file: WM_FILE, from: '    findWanted.delete(id);\n', to: '' },
  { test: 'W16', file: WM_FILE, from: '    const done = tab ? openTab(id, tab) : openWindow(id);', to: '    const done = openWindow(id);' },
  { test: 'W15', file: 'src/shell/window-box.js', from: '    w: Math.round(Math.max(min.w, Math.min(Math.max(min.w, wd.width - 2 * DOCK_EDGE), w))),', to: '    w: Math.round(w),' },
  { test: 'H12', file: HUD_FILE, from: '  return cap >= DOCK_CAP_MIN_PX ? cap : null;', to: '  return null;' },
  { test: 'H12', file: HUD_FILE, from: "  return { bottom: Math.max(bottom, Math.round(boxHeight - top + gap)), max: Math.max(0, Math.round(top - 2 * gap)) };", to: '  return { bottom, max: null };' },
  { test: 'H12', file: HUD_FILE, from: '    if (left + pane.width > box.width - gap) break;\n    at = fit(left);', to: '    break;' },
  { test: 'H12', file: HUD_FILE, from: '    return { left, low: over.filter((q) => room(q) < minH), bottom: at.bottom, max };', to: '    return { left, low: over, bottom: at.bottom, max };' },
  /* QA pass 16: in a hunt, cramped at home, Chat goes to the far end, never beside the panel over the fight */
  { test: 'H12', file: HUD_FILE, from: '  if (!slide && home.low.length) { const far = fit(', to: '  if (false) { const far = fit(' },
  { test: 'R4', file: 'src/session/residue.js', from: '  winSize: sanitizeWinSize,', to: '  winSize: (v) => v,' },
  /* H13: the v0.2.38 loop itself (rounded, moved without rising, no cap): it spins on a fractional bottom */
  { test: 'H13', file: HUD_FILE,
    from: '  for (let pass = 0, moved = true; moved && pass <= above.length; pass++) {\n    moved = false;\n    for (const q of above) {\n      if (!(q.width > 0 && q.height > 0)) continue;\n      const across = r.left < q.left + q.width && r.left + r.width > q.left;\n      const under = Math.ceil(q.top + q.height + gap);\n      if (across && top < q.top + q.height + gap && top + r.height > q.top && under > top) { top = under; moved = true; }',
    to: '  for (let moved = true; moved;) {\n    moved = false;\n    for (const q of above) {\n      if (!(q.width > 0 && q.height > 0)) continue;\n      const across = r.left < q.left + q.width && r.left + r.width > q.left;\n      if (across && top < q.top + q.height + gap && top + r.height > q.top) { top = Math.round(q.top + q.height + gap); moved = true; }' },
  /* H13: rounded but capped: it ends, a fraction of a px over the rect it stacks under */
  { test: 'H13', file: HUD_FILE, from: '      const under = Math.ceil(q.top + q.height + gap);', to: '      const under = Math.round(q.top + q.height + gap);' },
  { test: 'W13', file: WM_FILE, from: 'else if (slot.has(id)) lastAt.set(id, { right: slot.get(id) });', to: ';' },
  { test: 'W8', file: WM_FILE, from: 'return keyBelongsToField(ev.target, ev.key);', to: 'return false;' },
  { test: 'W8', file: WM_FILE, from: '  if (pressesControl(ev) && !gone(ev.target) && !byHand(ev.target)) return true;\n', to: '' },
  { test: 'W8', file: WM_FILE, from: '  if (pressesControl(ev) && !gone(ev.target) && !byHand(ev.target)) return true;\n', to: '  if (pressesControl(ev)) return true;\n' },
  { test: 'W8', file: 'src/utils/dom.js', from: "  if (tag === 'select') return /^Arrow/.test(String(key || ''));", to: "  if (tag === 'select') return true;" },
  { test: 'W8', file: 'src/utils/dom.js', from: '  return TEXT_TYPES.has(type);', to: '  return true;' },
  { test: 'W9', file: WM_FILE, from: 'if (reducedMotion()) { drop(id); emit(); return true; }', to: '' },
  { test: 'H2', file: HUD_FILE, from: 'const clampOpacity = (v) => Math.max(OPACITY_MIN, Math.min(OPACITY_MAX, Number(v)));', to: 'const clampOpacity = (v) => Number(v);' },
  { test: 'H3', file: HUD_FILE, from: 'if (!row.removable) L.visible = true;', to: '' },
  { test: 'H4', file: HUD_FILE, from: "for (const k of LAYOUTS) if (k !== own && isObj(all[k])) next[k] = all[k];\n    if (own === IRON_LAYOUT && next.desktop) next[own] = {};\n    store.write(next);\n    load();", to: 'store.write({});\n    load();' },
  { test: 'H10', file: HUD_FILE, from: "return { left: Math.round(left), push: hits(left).filter(({ i }) => i < edges.length).map(({ i }) => ({ i, top: Math.round(r.top + r.height + gap) })) };", to: 'return { left: Math.round(r.left), push: [] };' },
  { test: 'H10', file: HUD_FILE, from: '.filter(({ q }) => !q.pinned && q.top < r.top + r.height', to: '.filter(({ q }) => q.top < r.top + r.height' },
  /* H16: room for the stack above the bar */
  { test: 'H16', file: HUD_FILE, from: '  const room = Math.floor((bar === null ? boxHeight : bar) - gap - s.height - gap - a.top);', to: '  const room = Math.floor((bar === null ? boxHeight : bar) - gap - a.top);' },
  { test: 'H16', file: HUD_FILE, from: '  return room >= DOCK_CAP_MIN_PX ? room : null;\n}\n\n/** The highest top', to: '  return room;\n}\n\n/** The highest top' },
  { test: 'H16', file: HUD_FILE, from: "  if (!(s.width > 0 && s.height > 0) || !(s.left < a.left + a.width && s.left + s.width > a.left)) return null;", to: '  if (!(s.width > 0 && s.height > 0)) return null;' },
  /* H14, H15: move and fold (Tyler 2026-10-25) */
  { test: 'H14', file: HUD_FILE, from: '  const top = onScreen ? Math.max(0, Math.min(y, box.height - size.height)) : y;', to: '  const top = y;' },
  { test: 'H14', file: HUD_FILE, from: "  const h = left + rect.width / 2 < box.width / 2 ? 'l' : 'r';", to: "  const h = 'r';" },
  { test: 'H14', file: HUD_FILE, from: '    if (keep) { save(true); changed(id); }', to: '    if (keep) changed(id);' },
  { test: 'H14', file: HUD_FILE, from: '    return L.anchor !== d.anchor || L.dx !== d.dx || L.dy !== d.dy;', to: '    return false;' },
  { test: 'H14', file: HUD_FILE, from: '  const left = Math.max(0, Math.min(rect.left, box.width - rect.width));', to: '  const left = rect.left;' },
  { test: 'H14', file: HUD_FILE, from: '  const top = Math.max(0, Math.min(rect.top, box.height - rect.height));', to: '  const top = rect.top;' },
  { test: 'H15', file: HUD_FILE, from: "    if (typeof saved.folded === 'boolean') L.folded = saved.folded;\n", to: '' },
  { test: 'H15', file: 'src/session/residue.js', from: "      if (typeof r.folded === 'boolean') e.folded = r.folded;\n", to: '' },
  { test: 'H11', file: HUD_FILE, from: '  if (!dock.some((q) => hit(r.left, q))) return r.left;', to: '  return r.left;' },
  { test: 'H11', file: HUD_FILE, from: '    if (stops.some((q) => hit(x, q))) return null;\n', to: '' },
  { test: 'H11', file: HUD_FILE, from: '  const row = edges.concat(fixed).map(', to: '  const row = edges.map(' },
  { test: 'H9', file: HUD_FILE, from: "if (v === 'b') out.bottom = Math.max(out.bottom, box.height - t);", to: "if (v === 'b') out.bottom = Math.max(out.bottom, 0);" },
  { test: 'H9', file: HUD_FILE, from: '    if (!(r > l && b > t)) continue;', to: '    if (!(q.width > 0 && q.height > 0)) continue;' },
  { test: 'H9', file: HUD_FILE, from: "else if (v === 't' && (h === 'c' || box.width * b < side * box.height))", to: "else if (v === 't' && h === 'c')" },
  { test: 'R1', file: 'src/session/residue.js', from: "  hudLayout: sanitizeHudLayout,", to: '  hudLayout: (v) => v,' },
  { test: 'R2', file: HUD_FILE, from: "      character.setResidue('hudLayout', next);\n", to: '' },
  { test: 'R2', file: HUD_FILE, from: "      if (now && typeof character.flushResidue === 'function') Promise.resolve(character.flushResidue()).catch(() => {});\n", to: '' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '  if (gone < awayMinMsOf(cs, was)) return null;\n', to: '' },
  /* R3g-R3j: the return never lies or goes silent (full-game audit 2026-11-18 A6 A2 A22 A23) */
  { test: 'R3g', file: 'src/shell/away-recap.js', from: "if (gold) parts.push(signed(gold.gold, t('shell.gold_word')));", to: "if (gold) parts.push(signed(gold.looted, t('shell.gold_word')));" },
  { test: 'R3g', file: 'src/shell/away-recap.js', from: "if (!Number.isSafeInteger(was.gold) || !Number.isSafeInteger(was.sp) || coins === null", to: "if (!Number.isSafeInteger(was.gold) || coins === null" },
  { test: 'R3g', file: 'src/shell/result-block.js', from: "value: (kept.net < 0 ? '−' : '+') + gold(Math.abs(kept.net)),", to: "value: '+' + gold(kept.coins)," },
  { test: 'R3h', file: 'src/shell/away-recap.js', from: '  if (a && a.last && a.last.session === was.s) return true;\n', to: '' },
  { test: 'R3h', file: 'src/shell/away-recap.js', from: '  return Number.isFinite(h.huntFromMs) && h.huntFromMs > was.at;\n', to: '  return false;\n' },
  { test: 'R3h', file: 'src/shell/away-recap.js', from: "  const died = diedAll(false);", to: "  const died = '';" },
  { test: 'R3h', file: 'src/shell/windows/away.js', from: '  const hunt = !a.work && (f.tookOver === true || !(now && now.training));', to: '  const hunt = !a.work && !(now && now.training);' },
  { test: 'R3i', file: 'src/shell/away-recap.js', from: '  if (train && yard) parts.push(...trainWords(train));\n', to: '' },
  { test: 'R3i', file: 'src/shell/away-recap.js', from: '...(sk ? { k, sx: sk.xp, sl: sk.level } : {})', to: '...({})' },
  { test: 'R3j', file: 'src/shell/away-recap.js', from: "    if (due && typeof told === 'function' && told(due.id) && next.at >= h.endedAtMs) return cs.setResidue('awaySeen', { s: IDLE_STAMP, at: next.at });\n", to: '' },
  { test: 'R3j', file: 'src/shell/alerts.js', from: 'stampNow(cs, leaving, (id) => wasSeen(cs, id))', to: 'stampNow(cs, leaving)' },
  { test: 'R3h', file: 'src/shell/windows/away.js', from: 'whole(Math.abs(f.xp)), sub: netOfDeath(cs, f) }', to: "whole(Math.abs(f.xp)), sub: '' }" },
  /* QA pass 12 (lane/qa12-away): an idle card's one moment, a line the rest hunt on */
  { test: 'R3q', file: 'src/shell/away-recap.js', from: '  const at = idle ? h.endedAtMs : now;', to: '  const at = now;' },
  { test: 'R3u', file: 'src/shell/party-end-lines.js', from: 'return at.length > 1 &&', to: 'return false &&' },
  { test: 'R3u', file: 'src/shell/party-end-lines.js', from: 'return at.length > 1 && Math.max(...at) - Math.min(...at) <= LEFT_MS;', to: 'return at.length > 1;' },
  { test: 'R3u', file: 'src/shell/alerts.js', from: ' || (a.rest && !ownSeatEnd(account.character(a.slot), homeSeat))', to: '' },
  { test: 'R3u', file: 'src/shell/alerts.js', from: '(!h || h.ended || o.leaveAt?.() > 0 ||', to: '(!h || h.ended ||' },
  { test: 'R3u', file: 'src/shell/party-end-lines.js', from: 'x.hunting && !home(p.id, x.seat)', to: 'x.hunting' },
  /* QA pass 11 (lane/qa12-away): the loss, the absence's own find, one span */
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'lvTo: lv.level, xp: lv.xp - was.xp,', to: 'lvTo: lv.level, xp: Math.max(0, lv.xp - was.xp),' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '  if (lv.xp !== was.xp) parts.push(', to: '  if (lv.xp > was.xp) parts.push(' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'lv.level !== from) parts.push(', to: 'lv.level > from) parts.push(' },
  { test: 'R3', file: 'src/shell/windows/away.js', from: "figs: [f.xp ? { key: 'xp', label: t('summary.fig_xp'),", to: "figs: [f.xp > 0 ? { key: 'xp', label: t('summary.fig_xp')," },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'a && a.hero && was.b ? bestFind(a.hero.loot, was.b) : null', to: 'a && a.hero ? bestFind(a.hero.loot) : null' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '...(a && a.hero ? { b: standoutsOf(a.hero.loot) } : {})', to: '...({})' },
  { test: 'R3', file: 'src/hunt-view/summary-model.js', from: 'rows.filter((l) => l.count > (was[l.item] || 0))', to: 'rows.filter((l) => !was[l.item])' },
  { test: 'R3', file: 'src/hunt-view/summary-model.js', from: 'rows.filter((l) => l.count > 0 && standout(l.item))', to: 'rows' },
  { test: 'R3', file: 'src/session/residue.js', from: 'return isObj(v.b) && b.length <= AWAY_FINDS ?', to: 'return isObj(v.b) ?' },
  { test: 'R3', file: 'src/session/residue.js', from: 'b: Object.fromEntries(b.sort())', to: 'b: Object.fromEntries(b)' },
  { test: 'R3', file: 'src/shell/return-report.js', from: 'return most - least < ONE_SPAN_MS ? most : least;', to: 'return most;' },
  { test: 'R3', file: 'src/shell/return-report.js', from: 'return most - least < ONE_SPAN_MS ? most : least;', to: 'return most - least < ONE_SPAN_MS ? most : 0;' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'const ONE_SPAN_MS = STAMP_EVERY_MS + LEAVE_EVERY_MS;', to: 'const ONE_SPAN_MS = 60000;' },
  { test: 'R3w', file: 'src/shell/away-recap.js', from: 'own && own.s === seen.s && seen.at - own.at > STAMP_EVERY_MS + LEAVE_EVERY_MS ? own : seen', to: 'seen' },
  { test: 'R3w', file: 'src/shell/away-recap.js', from: 'own && own.s === seen.s && seen.at - own.at >', to: 'own && seen.at - own.at >' },
  /* R3r (fit bar C2): the away card stays until it is closed or a new hunt takes it; a reload tells the same card */
  { test: 'R3j', file: 'src/shell/away-recap.js', from: '  if (pinStands(cs, was)) return false;\n', to: '' },
  { test: 'R3r', file: 'src/shell/away-recap.js', from: '  if (own && own.o === 1) return own;\n', to: '' },
  { test: 'R3r', file: 'src/shell/alerts.js', from: 'if (unpinAway(cs, a) && !idle) stampNow(', to: 'if (!idle) stampNow(' },
  { test: 'R3r', file: 'src/shell/alerts.js', from: "if (a.kind === 'away') gone.push(a);", to: '' },
  { test: 'R3r', file: 'src/shell/alerts.js', from: ') pinAway(cs, away);', to: ') void 0;' },
  { test: 'R3r', file: 'src/session/residue.js', from: '  if (v.o === 1) out.o = 1;\n', to: '' },
  { test: 'R3r', file: 'src/shell/alerts.js', from: "      if (gone.kind === 'away') release(account.character(gone.slot), gone);\n", to: '' },
  /* R3q: the night after a hunt that ended itself (audit 2026-11-29 R-01): an hour at least, only an end of its own, said once, no tally on its card */
  { test: 'R3q', file: 'src/shell/away-recap.js', from: '  if (!endedItself(h) || gone < IDLE_AWAY_MIN_MS) return null;\n', to: '  if (!endedItself(h)) return null;\n' },
  { test: 'R3q', file: 'src/shell/away-recap.js', from: '  if (!endedItself(h) || gone < IDLE_AWAY_MIN_MS) return null;\n', to: '  if (gone < IDLE_AWAY_MIN_MS) return null;\n' },
  { test: 'R3q', file: 'src/shell/away-recap.js', from: "next.at >= h.endedAtMs) return cs.setResidue('awaySeen', { s: IDLE_STAMP, at: next.at });", to: "next.at >= h.endedAtMs) return cs.setResidue('awaySeen', next);" },
  { test: 'R3q', file: 'src/shell/away-recap.js', from: 'nowWords(cs, h, now, a.facts.idle)', to: 'nowWords(cs, h, now)' },
  { test: 'R3q', file: 'src/shell/windows/away.js', from: '  const told = hunt && f.idle !== true;', to: '  const told = hunt;' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '    if (!endedItself(h) || next.at - was.at <', to: '    if (next.at - was.at <' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '    if (!endedItself(h) || next.at - was.at < (leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS)) return false;', to: '    if (!endedItself(h)) return false;' },
  /* R8: town news said once (audit 2026-11-18 A24; src/shell/town-news.js). R7's fuel run line retired with the runs (2026-12-05). */
  { test: 'R8', file: 'src/shell/alerts.js', from: '[titleNewsOf(cs, (id) => wasSeen(cs, id)), ', to: '[' },
  /* R3k-R3m: the post-patch audit's return findings (2026-11-18 v0.2.139 B4 B5 B3) */
  { test: 'R3k', file: 'src/shell/away-recap.js', from: '  const a = over ? pastHuntOf(cs, was.s) : analyzerOf(cs);', to: '  const a = over ? null : analyzerOf(cs);' },
  /* R3k (post-140 audit C3): the yard that took over is out of the Gold; a fee the server has not said is no Gold, never a short figure */
  { test: 'R3k', file: 'src/shell/away-recap.js', from: 'goldOf(was, a, over && !back ? yardPaidOf(cs, h) : 0, again);', to: 'goldOf(was, a);' },
  /* R3w (review 2026-12-31): a hero that died and was sent back is on the return */
  { test: 'R3w', file: 'src/shell/away-recap.js', from: 'back = over ? cameBackFrom(cs, was, h) : null;', to: 'back = null;' },
  { test: 'R3w', file: 'src/shell/away-recap.js', from: 'yardPaidOf(cs, h) : 0, again);', to: 'yardPaidOf(cs, h) : 0);' },
  { test: 'R3w', file: 'src/shell/away-party.js', from: "a.facts.cameBack), said", to: "false), said" },
  { test: 'R3w', file: 'src/shell/stop-jobs.js', from: 'if (ctx.character !== from) return;', to: '' },
  { test: 'R3w', file: 'src/shell/away-recap.js', from: 'falls: deaths.length,', to: 'falls: 1,' },
  { test: 'R3w', file: 'src/shell/alerts.js', from: 'retell(cs, a, null); askPast(cs, a);', to: 'retell(cs, a, null);' },
  { test: 'R3w', file: 'src/shell/windows/away.js', from: '  if (f.cameBack && now) {', to: '  if (false) {' },
  { test: 'R3k', file: 'src/session/training-sections.js', from: "  return tr.lastStop && tr.lastStop.session === h.sessionId ? tr.lastStop.paid : null;", to: '  return tr.lastStop ? tr.lastStop.paid : 0;' },
  { test: 'R3k', file: 'src/shell/result-block.js', from: "    const sub = yard ? t(", to: "    const sub = false ? t(" },
  /* R3m (post-140 audit C9): the reserve line claims no cause */
  { test: 'R3m', file: 'src/data/text/summary.js', from: "reached. Supplies cost {spent} and monsters dropped {coins}.'", to: "reached. Supplies cost {spent} and monsters dropped {coins}, so your gold fell to your {floor} reserve.'" },
  /* R3p / R3n (the v0.2.141 read): the tips name the controls by the words on screen */
  { test: 'R3p', file: 'src/data/text/away.js', from: 'Set "When Stamina or Supplies Run Out" to "Keep Hunting" in the Party window.', to: 'set Leave if anyone leaves.' },
  { test: 'R3n', file: 'src/data/text/away.js', from: "next_gather: 'Choose what your hero does after the hunt under Completion Settings.'", to: "next_gather: 'To keep your hero busy, open Hunts and choose an option under After the hunt.'" },
  { test: 'R3k', file: 'src/shell/alerts.js', from: "if (a.kind === 'away') { askPast(cs, a); askJob(cs, a); }", to: "if (a.kind === 'away') askJob(cs, a);" },
  { test: 'R3k', file: 'src/shell/alerts.js', from: "if (!session || !a.stamp || pastAsked.has(cs.slot + ':' + session)) return;", to: 'if (!session || !a.stamp) return;',
    also: [{ file: 'src/session/past-hunt.js', from: '  if (m.has(session)) { const v = m.get(session); return v instanceof Promise ? v : pastHuntOf(cs, session); }\n', to: '' }] },
  { test: 'R3l', file: 'src/shell/windows/away.js', from: "(atJob && go === 'summary'), bless: blessOf(cs, f) };", to: "(atJob && go === 'summary'), bless: '' };" },
  { test: 'R3l', file: 'src/shell/windows/away.js', from: "else if (go === 'bless' && own) ctx.wm.openTab('shop', 'services');", to: '' },
  { test: 'R3l', file: 'src/shell/away-recap.js', from: ": h.ended && h.endReason === 'died' ? h.sessionId : null },", to: ': null },' },
  { test: 'R3m', file: 'src/hunt-view/summary-model.js', from: "  const why = s.reason === 'gold_out' && s.forfeit !== true ? goldOutWords(s, floor)", to: '  const why = false ? goldOutWords(s, floor)' },
  { test: 'R3m', file: 'src/hunt-view/summary-model.js', from: 'coins + loot - balance', to: 'coins - balance' },
  { test: 'R3m', file: 'src/shell/away-recap.js', from: '  const why = goldOut ? bare(goldOut) :', to: '  const why = false ? bare(goldOut) :' },
  /* R9, R10: every surface says which gold it is (post-patch audit 2026-11-18, the end card) */
  { test: 'R31', file: 'src/shell/farm-news.js', from: 'if (!ready || up)', to: 'if (!ready)' },
  { test: 'R31', file: 'src/shell/farm-news.js', from: 'if (!plots || !(at >= newest)) return null;', to: 'if (!plots) return null;' },
  { test: 'R31', file: 'src/shell/farm-news.js', from: 'if (!plots || timed.has(raw)) return null;', to: 'if (!plots) return null;' },
  { test: 'R31', file: 'src/shell/alerts.js', from: " || (a.kind === 'crops' && !crops.standing())", to: '' },
  { test: 'R31', file: 'src/shell/alerts.js', from: '    if (crop) now.push(crop);\n', to: '' },
  { test: 'R31', file: 'src/shell/alerts.js', from: '    awaitCrops(cs);\n', to: '' },
  { test: 'R32', file: 'src/shell/alerts.js', from: 'const lost = notWorn(cs);', to: 'const lost = null;' },
  { test: 'R32', file: 'src/shell/alerts.js', from: 'if (lost && !putOnAtHome(', to: 'if (lost && !((..._) => false)(' },
  { test: 'R32', file: 'src/shell/town-news.js', from: "if ((h && !h.ended) || typeof cs", to: "if (typeof cs" },
  { test: 'R32', file: 'src/shell/town-news.js', from: 'eq[p.slot] !== p.item || (', to: 'true || (' },
  { test: 'R32', file: 'src/shell/town-news.js', from: ' || (!!p.piece && (!on || on.id !== p.piece))', to: '' },
  { test: 'R32', file: 'src/shell/town-news.js', from: '(!was || was.session === open)', to: '(true)' },
  { test: 'R9', file: 'src/shell/windows/hunt-summary.js', from: '      goldFig(goldKeptOf(cur), cur.gold),', to: '      goldFig(null, cur.gold),' },
  { test: 'R9', file: 'src/shell/result-block.js', from: "  return Number.isFinite(coins) ? { key: 'gold', label: t('summary.fig_coins'),", to: "  return Number.isFinite(coins) ? { key: 'gold', label: t('summary.fig_gold')," },
  { test: 'R10', file: 'src/data/text/hud.js', from: "  an_gold: 'Coins',", to: "  an_gold: 'Gold'," },
  { test: 'R8', file: 'src/shell/town-news.js', from: " && !told('title:' + r.id)) : [];", to: ') : [];' },
  { test: 'R8', file: 'src/shell/town-news.js', from: "also: ready.slice(1).map((r) => 'title:' + r.id),", to: 'also: [],' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: '? FIRST_AWAY_MIN_MS : AWAY_MIN_MS;', to: '? AWAY_MIN_MS : AWAY_MIN_MS;' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: '  if (told && !(was && coach.back === was.s && coach.backAt === was.at)) return AWAY_MIN_MS;\n', to: '' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: 'coach.back === was.s && coach.backAt === was.at', to: 'coach.back === was.s' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: 'level >= 1 && level < NEW_HERO_BELOW ?', to: 'true ?' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: 'const level = was && Number.isSafeInteger(was.lv) && was.lv >= 1 ? was.lv : lv ? lv.level : 0;', to: 'const level = lv ? lv.level : 0;' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: 'Math.min(awayMinMsOf(cs, null), (leaving', to: 'Math.min(AWAY_MIN_MS, (leaving' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: 'backAt: Number.isSafeInteger(at) ? at : undefined', to: 'backAt: undefined' },
  { test: 'R3e', file: 'src/session/residue.js', from: '  if (out.back && Number.isSafeInteger(v.backAt) && v.backAt >= 0) out.backAt = v.backAt;\n', to: '' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'Math.min(awayMinMsOf(cs, null), (leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS))', to: 'Math.min(awayMinMsOf(cs, null), (leaving ? -1 : STAMP_EVERY_MS))' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '  if (!over && h.ended && Number.isFinite(h.endedAtMs) && h.endedAtMs <= was.at) return idleLineOf(cs, was, h, now);\n', to: '' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'if (!h || h.sessionId !== a.session || (h.ended && !a.ended && !endedOnReturn(h, a))) return null;', to: 'if (!h || h.sessionId !== a.session) return null;' },
  { test: 'R3b', file: 'src/shell/away-work.js', from: '  return !job || job.id !== id || now < job.endsAt;', to: '  return true;' },
  { test: 'R3b', file: 'src/shell/away-work.js', from: 'at: Math.floor(clock), h: job.recipe,', to: 'at: Math.floor(clock) + 1, h: job.recipe,' },
  { test: 'R3b', file: 'src/shell/away-work.js', from: "action: 'work', button: rows", to: "action: 'show', button: rows" },
  { test: 'R3b', file: 'src/shell/away-recap.js', from: 'if (isWorkStamp(was) && (!h || h.ended)) {', to: 'if (false) {' },
  { test: 'R3b', file: 'src/shell/away-recap.js', from: 'return newWorkSince(cs, a.stamp) || (a.still && !(w && w.s === a.work)) || (h && !h.ended) ? null : a.text;', to: 'return a.text;' },
  { test: 'R3b', file: 'src/session/residue.js', from: "for (const k of ['xp', 'lv', 'gold', 'sp', 'kills', 'sx', 'sl', 'n', 'sg'])", to: "for (const k of ['xp', 'lv', 'gold', 'sp', 'kills'])" },
  /* lane/c-level-from-server: the away lines' Levels are two server answers, never this build's curve over a stamped XP */
  { test: 'R3', file: 'src/session/residue.js', from: "for (const k of ['xp', 'lv', 'gold', 'sp', 'kills', 'sx', 'sl', 'n', 'sg'])", to: "for (const k of ['xp', 'gold', 'sp', 'kills', 'sx', 'sl', 'n', 'sg'])" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'const from = Number.isSafeInteger(was.lv) && was.lv >= 1 ? was.lv : null;', to: 'const from = lv.level - 1;' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'xp: lv.xp, lv: lv.level,', to: 'xp: lv.xp,' },
  /* N6 (QA audit 2026-11-18): a week reads in days, and the hunt "ended ... ago" */
  { test: 'R3', file: 'src/shell/after-hunt.js', from: '  if (ms > SPAN_DAYS_OVER_MS) return', to: '  if (false) return' },
  /* QA pass 9 shot 48: "in 0 min" */
  { test: 'R3', file: 'src/shell/after-hunt.js', from: "  if (!(ms >= 60000)) return t('away.span_seconds'", to: "  if (false) return t('away.span_seconds'" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "t('away.card_ended_ago', { time: ago })", to: "t('away.card_ended') + ' ' + ago" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "SEP + (f.stamina ? t('away.card_still_stamina', { time: f.stamina }) : t('away.card_still'))", to: "SEP + t('away.card_still')" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "runEndWords(h.endReason, h.endBy, h.huntId) || ", to: '' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "cameHomeWords(h.endReason, h.endBy, h.endWhy, name) || STAMINA_WORDS", to: "STAMINA_WORDS" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "|| STAMINA_WORDS[h.endReason] || endLabel(h.endReason))", to: "|| endLabel(h.endReason))" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "return r.back === session ? false :", to: "return" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '  if (over && !back && !yardTookOver(cs, was, h)) return null;', to: '' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "'away:' + was.s.replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 64) + ':' + was.at", to: "'away:' + was.s.replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 64) + ':' + was.xp" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '} else if (!force && was && was.s === next.s && (was.lv === next.lv || !Number.isSafeInteger(was.lv)) && next.at - was.at < Math.min(awayMinMsOf(cs, null), (leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS))) return false;', to: '}' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'Math.min(awayMinMsOf(cs, null), (leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS))', to: 'Math.min(awayMinMsOf(cs, null), STAMP_EVERY_MS)' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'Math.min(awayMinMsOf(cs, null), (leaving ? LEAVE_EVERY_MS : STAMP_EVERY_MS))', to: 'Math.min(awayMinMsOf(cs, null), LEAVE_EVERY_MS)' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: "return next.at >= h.endedAtMs ? cs.setResidue('awaySeen', next) : false;", to: "return cs.setResidue('awaySeen', next);" },
  { test: 'R3', file: 'src/shell/away-recap.js', from: '    if (was.at < h.endedAtMs) return next.at', to: '    if (false) return next.at' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'if (due || !was || was.s !== next.s) return false;', to: 'if (!was || was.s !== next.s) return false;' },
  { test: 'R3', file: 'src/shell/away-recap.js', from: 'if (due || !was || was.s !== next.s) return false;', to: 'if (true) return false;' },
  { test: 'R3', file: 'src/session/residue.js', from: '  awaySeen: sanitizeAwaySeen,', to: '  awaySeen: (v) => v,' },
  { test: 'R6', file: 'src/shell/alerts.js', from: "if (c.kind === 'away' && c.session) track('away_recap_shown',", to: "if (false) track('away_recap_shown'," },
  { test: 'R6', file: 'src/shell/alerts.js', from: "      noteLeft(hidden ? 'hidden' : 'closed');\n", to: '' },
  { test: 'R6', file: 'src/shell/alerts.js', from: "      noteLeft(hidden ? 'hidden' : 'closed');", to: "      noteLeft('closed');" },
  { test: 'R6', file: 'src/shell/alerts.js', from: "      if (!h || h.ended) continue;\n      const lv = levelOf(cs);\n      track('left_with_hunt_running'", to: "      if (!h) continue;\n      const lv = levelOf(cs);\n      track('left_with_hunt_running'" },
  { test: 'R6', file: 'src/shell/alerts.js', from: '    noteGear(cs);\n', to: '' },
  { test: 'R6', file: 'src/shell/alerts.js', from: 'gearSeen.set(cs.slot, { session: h.sessionId, ids: new Set(ids) }); return; }', to: 'gearSeen.set(cs.slot, { session: h.sessionId, ids: new Set() }); }' },
  { test: 'R6', file: 'src/shell/alerts.js', from: '&& GEAR_TYPES.has(ITEMS[l.item].type))', to: ')' },
  { test: 'R6', file: 'src/shell/alerts.js', from: '    for (const id of ids) was.ids.add(id);\n', to: '' },
  { test: 'R3y', file: 'src/shell/away-recap.js', from: '  const yard = over ? null : trainingPhrase(h.huntId);', to: '  const yard = null;' },
  { test: 'R3y', file: 'src/shell/away-recap.js', from: "  if (trainedBy(h.huntId)) return { training: true,", to: "  if (false) return { training: true," },
  { test: 'R3y', file: 'src/shell/away-recap.js', from: "    if (!f.ended) return SEP + t('training.away_still');\n", to: '' },
  { test: 'R3y', file: 'src/shell/alerts.js', from: '  if (trainedBy(h.huntId)) {\n    if (h.ended) out.push', to: '  if (false) {\n    if (h.ended) out.push' },
  { test: 'R3y', file: 'src/shell/alerts.js', from: "    return out;\n  }\n  const where = huntName(h.huntId);", to: "  }\n  const where = huntName(h.huntId);" },
  { test: 'R3y', file: 'src/shell/training-words.js', from: "const ENDS = ['gold_out', 'hours'", to: "const ENDS = ['hours'" },
  { test: 'R3c', file: 'src/shell/away-recap.js', from: "(f.why ? SEP + f.why : '') + then + (f.stamina", to: "(f.why ? SEP + f.why : '') + (f.stamina" },
  { test: 'R3c', file: 'src/shell/away-recap.js', from: 'const ago = h.ended && !waited ? ', to: 'const ago = h.ended ? ' },
  { test: 'R3c', file: 'src/shell/after-hunt.js', from: 'Math.abs(since - home) <= SAME_MS', to: 'true' },
  { test: 'R3c', file: 'src/shell/after-hunt.js', from: "if (Number.isFinite(since) && since > home + MOVED_AFTER_MS) return null;", to: '' },
  { test: 'R3c', file: 'src/shell/after-hunt.js', from: " || !endedAlone(h.endReason)) return null;", to: ') return null;' },
  { test: 'R3c', file: 'src/shell/after-hunt.js', from: "if (st.active_kind !== 'idle') return null;", to: '' },
  { test: 'R3c', file: 'src/shell/after-hunt.js', from: "hours: 'away.next_longer', ", to: '' },
  { test: 'R3n', file: 'src/shell/after-hunt.js', from: "\n  stamina: 'away.next_stamina', party_member_left:", to: '\n  party_member_left:' },
  /* R3p: a party end the hero's box chose names the box (post-140 audit C1) */
  { test: 'R3p', file: 'src/shell/after-hunt.js', from: ", party_member_left: 'away.next_party',\n", to: ',\n' },
  /* R3p-member (QA pass 9): the party tip is the leader's switch, never told to a member */
  { test: 'R3p', file: 'src/shell/after-hunt.js', from: "next: next === 'away.next_party' && !leads ? null : next };", to: 'next };' },
  { test: 'R3p', file: 'src/shell/after-hunt.js', from: "h.endReason === 'party_member_died' || (h", to: '(h' },
  { test: 'R3p', file: 'src/shell/after-hunt.js', from: " && h.endWhy === 'bag_full')) return", to: ' && false)) return' },
  /* R3p-dry: the party tip where nobody had stamina to hunt on with, and the stamina line where the hero had */
  { test: 'R3p', file: 'src/shell/after-hunt.js', from: "if (next === 'away.next_party' && h.dry) next", to: 'if (false) next' },
  { test: 'R3p', file: 'src/shell/after-hunt.js', from: "if (next === 'away.next_party' && h.dry) next", to: "if (next === 'away.next_party') next" },
  /* R6y (QA pass 9; fit bar C2): an away line is never saved as told when it comes up, only when it is closed */
  { test: 'R6', file: 'src/shell/alerts.js', from: " && c.kind !== 'away') keepSeenByAll(", to: ') keepSeenByAll(' },
  { test: 'R3t', file: 'src/shell/after-hunt.js', from: "  if (trainedBy(h.huntId)) return { kind: 'waited', idleMs, next: TRAIN_NEXT[h.endReason] || null };\n", to: '' },
  { test: 'R3d', file: 'src/shell/after-hunt.js', from: 'a.idleMs >= WAITED_FROM_MS ?', to: 'true ?' },
  { test: 'R3e', file: 'src/shell/after-hunt.js', from: "  if (roomOfHunt(h.huntId)) return { kind: 'waited', idleMs, next: null };\n", to: '' },
  { test: 'R3e', file: 'src/shell/after-hunt.js', from: "  if (ground && ground.tower === true) return { kind: 'waited', idleMs, next: null };\n", to: '' },
  { test: 'R3e', file: 'src/shell/after-hunt.js', from: "if (h.endReason === 'gold_out' && typeof spare === 'string')", to: 'if (false)' },
  { test: 'R3e', file: 'src/shell/after-hunt.js', from: ' && !named.has(r.id));', to: ');' },
  { test: 'R3e', file: 'src/shell/away-recap.js', from: 'afterHuntWords(state, h, at, name, spareSupplyOf(cs), ', to: 'afterHuntWords(state, h, at, name, null, ' },
  /* R3s (audit 2026-11-19 L4): the return with stamina short offers the open stamina-free loops, by the server's sections */
  { test: 'R3s', file: 'src/shell/windows/away.js', from: '    if (!atJob && staminaShort(cs)) {', to: '    if (false) {' },
  { test: 'R3s', file: 'src/shell/after-hunt.js', from: 'r.level >= r.minLevel && !partyMembershipOf(cs);', to: 'true;' },
  { test: 'R3s', file: 'src/shell/after-hunt.js', from: 'r.level >= r.minLevel && !partyMembershipOf(cs);', to: 'r.level >= r.minLevel;' },
  { test: 'R3s', file: 'src/shell/after-hunt.js', from: 'return !!f && f.cap > 0;', to: 'return true;' },
  { test: 'R3s', file: 'src/shell/after-hunt.js', from: 'st.msLeft < st.capMs * STAMINA_SHORT_PART;', to: 'st.msLeft >= 0;' },
  { test: 'R3s', file: 'src/shell/windows/away.js', from: "head: now.freeSaid ? '' : t('away.rest_head')", to: "head: t('away.rest_head')" },
  { test: 'R3s', file: 'src/shell/away-recap.js', from: 'staminaFreeOf(cs).flatMap((l) => l.words), picksPartyRule(cs)) : \'\');', to: '[], picksPartyRule(cs)) : \'\');' },
  /* R3o (audit 2026-11-19 L2): an outgrown ground's away card presses the next ground */
  { test: 'R3o', file: 'src/shell/windows/away.js', from: "    else if (ground) { go = 'ground';", to: "    else if (false) { go = 'ground';" },
  { test: 'R3d', file: 'src/shell/after-hunt.js', from: '|| h.sessionId !== id ||', to: '||' },
];

async function selftest() {
  const tmp = mkdtempSync(join(tmpdir(), 'shell-core-'));
  let caught = 0;
  try {
    for (const m of MUTANTS) {
      const base = join(tmp, String(caught) + '-' + m.test);
      /* The import closure of the three modules; the stylesheets and the vendored bundles are not in it. */
      const skip = new Set(['styles', 'vendor'].map((n) => join(ROOT, 'src', n)));
      mkdirSync(join(base, 'src'), { recursive: true });
      cpSync(join(ROOT, 'src'), join(base, 'src'), { recursive: true, filter: (s) => !skip.has(s) });
      mkdirSync(join(base, 'src/styles'), { recursive: true });
      /* every stylesheet load() reads (shell.css, and hunt.css since the squeezed ground name); a missing one crashed every mutant's process */
      for (const css of ['shell.css', 'hunt.css']) cpSync(join(ROOT, 'src/styles', css), join(base, 'src/styles', css));
      for (const q of [m, ...(m.also || [])]) {
        const p = join(base, q.file);
        const src = readFileSync(p, 'utf8');
        if (!src.includes(q.from)) throw new Error('selftest: anchor for ' + m.test + ' not found in ' + q.file);
        writeFileSync(p, src.replace(q.from, q.to));
      }
      const fails = failsIn(base);
      if (!fails.some((f) => f.startsWith(m.test + ' '))) { console.error('  MISSED: ' + m.test + ' stayed green with its defect planted (' + m.file + ')' + (fails[0] && fails[0].startsWith('HARNESS') ? ': ' + fails[0] : '')); process.exit(1); }
      caught++;
      console.log('  caught  ' + m.test + '  (' + m.file + ')');
      rmSync(base, { recursive: true, force: true });   // a scored copy of src is not kept on disk either
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  console.log('shell-core selftest: ' + caught + '/' + MUTANTS.length + ' planted defects caught');
}

/* ONE PROCESS A MUTANT (main run 44835810099). Each mutant imports a whole copy of src (ES modules never unload), and every copy
   kept its listeners on the shared globals: 130 copies in one process reached V8's 2 GB heap on GitHub, under a spray of "a listener
   failed RangeError: Maximum call stack size exceeded". A child process scores one copy and exits, so the heap is one copy's. */
function failsIn(base) {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--fails-of', base], { encoding: 'utf8', maxBuffer: 1e8 });
  const last = String(r.stdout || '').trim().split('\n').pop();
  try { if (r.status === 0) return JSON.parse(last); } catch { /* fall through */ }
  return ['HARNESS the mutant\'s process exited ' + r.status + ': ' + String(r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' | ').slice(0, 300)];
}

if (process.argv.includes('--fails-of')) {
  const fails = await runTests(await load(process.argv[process.argv.indexOf('--fails-of') + 1]));
  console.log(JSON.stringify(fails));
  process.exit(0);
} else if (process.argv.includes('--selftest')) {
  const clean = await runTests(await load(ROOT));
  if (clean.length) { console.error('shell-core selftest: the CLEAN arm is red\n  ' + clean.join('\n  ')); process.exit(1); }
  await selftest();
} else {
  const fails = await runTests(await load(ROOT));
  if (fails.length) { console.error('shell-core: ' + fails.length + ' failing\n  ' + fails.join('\n  ')); process.exit(1); }
  console.log('shell-core: windows, HUD contract and residue bound green');
}
