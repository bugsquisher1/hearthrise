// ════════════════════════════════════════════════════════════════════════
// src/shell/shell.js — THE WORLD SHELL'S DOM HOST: windows and widgets over the World.
//
// mountShell(root) lays three layers over `root` (the World's box) and drives
// them from the pure modules:
//   window-manager.js  which windows are open, docked or floating
//   hud.js             which widgets show, how faded, and where they sit
//   renderers.js       what goes inside each window and widget
// Windows are reconciled by id, so opening one never re-renders (or scrolls)
// another; a body re-renders on refresh(id). The World never pauses: windows
// are not modal and have no backdrop.
//
// THE CAMERA INSET: the World edges the docked HUD widgets cover (the bottom
// bar, the top bar, the side panels; hud.js hudInsetOf) are handed to an
// onInset(fn) subscriber at once, then on every change, as {left, right, top, bottom}; each change is dispatched as
// `hearthrise:shell-inset` on the host, so the World calls its engine's
// setInset and frames the hero and the target in the uncovered part.
// WINDOWS ARE NEVER IN IT (Tyler 2026-10-19): they float over the World, so
// opening, closing, focusing or dragging one never moves the camera. A docked
// window never covers a widget either (r11, hud.js clearOfDock): a right-anchored
// widget it lands on slides left of the dock, and the inset keeps reading that
// widget at its home place, so the camera still never moves.
//
// COMPONENTS (the hunt panels): a renderer that carries a `.patch(el, ctx)` is
// BUILT ONCE (its HTML is the skeleton, written when the box is created) and
// then only patched in place (src/render/paint.js): on every envelope, and at
// DISPLAY_TICK_MS for clocks and the timeline. `.act(ctx, el, action, ev)`
// receives the box's [data-hs-act] clicks and changes. A renderer that lists
// more DOM events in `.events` (input, keydown, contextmenu, the pointer and
// drag events, mouseover) gets those too, and only those: a renderer that did
// not ask never sees a keydown. An act that returns true has consumed the
// event (it is not passed on to the window keys or the World). A plain
// renderer keeps the old contract (its HTML replaces the box when it differs).
//
// THE PLAYER MENU: one context menu (src/shell/context-menu.js) over both
// layers, its entries answered by src/shell/menu-providers.js; `menu` is in the
// context (a name in chat opens it on a click) and returned (the World pane
// attaches its picked units to it).
//
// Mounted by src/app/world-pane.js over one character's World.
// ════════════════════════════════════════════════════════════════════════
import { MOBILE_QUERY } from '../render/mobile-query.js'; import { uiIron, ironSeen } from '../render/ui-skin.js'; import { phoneLook } from '../render/phone-look.js'; import { mountPhone, NO_PHONE } from './widgets/iron-door.js'; import { styleOffered } from '../render/ui-style.js';
import { SHELL_WINDOWS } from '../data/shell-windows.js'; import { markup } from '../render/paint.js';
import { createWindowManager, DOCK_EDGE, DOCK_GAP } from './window-manager.js';
import { mountClickShield } from './click-shield.js';
import { again, windowCovered, tabShown, pressDetails, createPressHold, createQuickPress } from './top-press.js';
import { pathKeys } from './key-locked.js';
import { inCellar } from '../session/hunt-sections.js';
import { switchOn } from '../session/player-switch.js';
import { STACK_WINDOWS } from '../data/the-path.js';
import { placeWidget, hudInsetOf, clearOfEdges, clearOfDock, squeezeOfDock, squeezeInto, unsqueeze, stageOf, homeAt } from './hud.js';
import { readyKey } from './ready-marks.js';
import { createShellHud, fightOn, calmOn } from './shell-hud.js';
import { createHudRoom, dockBars, feedFloor, homeKeep, sheetKeep, createPlateTall, BAR_PANELS } from './hud-room.js';
import { createWidgetStack } from './widget-stack.js';
import { fitDocked, dockedHeight, dropOf, trimEnds, onWindow } from './window-fit.js';
import { headFor, bodyOf, showPage, paintHead, pressHead, oneGold, fitTitle } from './window-head.js';
import { actCoach, heldCard, noteCoachSight, coachOnScreen, noteCoachWindows } from './launcher-coach.js';
import { WINDOW_RENDERERS, WIDGET_RENDERERS } from './renderers.js';
import { mountContextMenu, menuWindow } from './context-menu.js'; import { itemMenus, mountCalmLoops } from './watch-doors.js';
import { menuProvidersOf } from './menu-providers.js';
import { followDeaths, deathPopupOf, deathSubject } from './death-popup.js';
import { takeFresh, takeStarted, summaryDone, summaryClosedBy, summarySeen } from '../hunt-view/summary-recorder.js';
import { openEnd, standOver } from './last-stand.js';
import { bossMoment } from './boss-moment.js';
import { sizeStore, placeStore, gripHtml } from './window-sizes.js';
import { pressWindow } from './window-drag.js';
import { leftDockOf, clearPart, softPart, plateUnder, nameUnder, framesUnder, PLATE_RISE, cornersOf, slideBar, besideBar } from './iron-place.js';
import { settleDoneJob, settleNewDay, settleAwaySeat, landDoneTries } from '../session/town-poll.js';
import { chooseByHand, openWaiting } from '../session/rare-open.js';
import { applyPlayPrefs, clearPlayPrefs } from './play-prefs.js';
import { motionReduced } from '../render/motion.js';
import { mountWidgetMoves, paintMove } from './widget-move.js';
import { followGoto, seekRow, ownsKey } from './goto.js';
import { heroKey } from './hero-keys.js';
import { hideTipIfGone } from './windows/item-tip.js';
import { createWindowFocus, watchHand, handHeld } from './window-focus.js';
import { holdDrops } from './drag-types.js';
import { firstScreen } from './first-screen.js'; import { startShut, createHomeAside, shutAsk } from './start-open.js';
import { followAsks, ageAsks } from './armed-ask.js';
import { placeInWindows, ringAndStand, noteIdle } from './coach-ring.js';
import { settledObserver } from './settled-observer.js';

/* The display clock: session timers, the timeline (SH-05, 4 Hz). TR-9: countdowns read its tick's instant (ctx.passNow), one second for all; past 8 ticks (hidden), the clock. */
const DISPLAY_TICK_MS = 250, PASS_STALE_MS = 8 * DISPLAY_TICK_MS;
/* The widgets the coach card hangs under (launcher.js: the icon row in town, the hunt bar in a hunt). */
const COACH_HOSTS = '[data-hs-widget="launchers"], [data-hs-widget="hunt-topbar"]', SHORT_ROOM = 112;
/* A phone's sheet stands this far above the action bar in a hunt (the phone's widgets keep 4 px from every edge, hud-widgets.js). */
const SHEET_GAP = 4;
/* The DOM events a renderer may opt into with `.events` (click and change always reach `.act`). */
const EXTRA_EVENTS = Object.freeze(['input', 'keydown', 'contextmenu', 'pointerdown', 'pointerup', 'pointercancel',
  'dragstart', 'dragover', 'dragleave', 'drop', 'dragend', 'mouseover', 'mouseout', 'focusin', 'focusout']);

/**
 * @param {HTMLElement} root   the World's box; the shell fills it
 * @param {object} [o]
 * @param {object} o.character   the CharacterSession this shell belongs to (its HUD layout is that character's residue)
 * @param {HTMLElement} [o.screen]    the whole-screen box (strip included) for screen widgets; default body
 * @param {() => boolean} [o.inHunt]   true while a hunt runs ('hunt' widgets)
 * @param {() => object[]} [o.peers]   every CharacterSession this account has open (hunt prep reads each one)
 * @param {object} [o.account]         the AccountSession (the item finder's account-wide read)
 * @param {object} [o.alerts]          the account's alert centre (src/shell/alerts.js)
 * @param {() => ({x: number, y: number}|null)} [o.heroAt]  where the World draws the hero (page px)
 * @param {(slot: number, win?: string|null) => void} [o.goTo]  show another open character (and open a window there)
 * @param {Window} [o.host]            defaults to window
 */
export function mountShell(root, o) {
  const opts = o || {};
  const host = opts.host || window;
  const doc = host.document, phoneMq = host.matchMedia(MOBILE_QUERY);
  const reducedMotion = () => motionReduced(host);   // the device's, or the player's own (Settings, Reduced Motion)

  const shell = doc.createElement('div');
  shell.className = 'hs-shell';
  shell.setAttribute('data-hs-shell', '');
  shell.innerHTML = '<div class="hs-hud" data-hs-hud="world"></div><div class="hs-layer" data-hs-layer></div>';
  root.appendChild(shell);
  /* Screen widgets (the launcher row lives in the strip) cover the whole screen box, not the World. */
  const screen = doc.createElement('div');
  screen.className = 'hs-shell hs-screen';
  screen.innerHTML = '<div class="hs-hud is-screen" data-hs-hud="screen"></div>';
  (opts.screen || doc.body).appendChild(screen);
  const worldHud = shell.querySelector('[data-hs-hud="world"]');
  const screenHud = screen.querySelector('[data-hs-hud="screen"]');
  const layer = shell.querySelector('[data-hs-layer]');

  const sizes = sizeStore(opts.character, () => (uiIron(doc) ? ctx.peers() : []), () => uiIron(doc)), aside = createHomeAside(() => ({ ctx, wm }), (fn) => host.queueMicrotask(fn), () => fightOn(opts));
  const places = placeStore(() => ctx.peers(), () => uiIron(doc)), keepPlace = (id) => { const at = wm.placedAt(id); if (at || wm.keepsPlace(id)) places.write(id, at); };   // Chat, and under ?ui=iron the Inventory, where the player put it
  const wm = createWindowManager({
    windows: SHELL_WINDOWS,
    sizeOf: (id) => sizes.read(id), placeOf: (id) => places.read(id),
    isPhone: () => phoneMq.matches, iron: () => uiIron(doc),   // ?ui=iron (src/render/ui-skin.js): rows take their size class
    leftDock: () => leftDockOf(shell, worldHud, DOCK_EDGE, DOCK_GAP),
    world: () => ({ width: shell.clientWidth, height: shell.clientHeight }),
    reducedMotion, byHand: handHeld, pressIn: menuWindow, keep: aside.keep,   // the player's close of Chat keeps it shut (./start-open.js)
    schedule: (fn, ms) => host.setTimeout(fn, ms), covered: (id) => windowCovered(layer, id), onTab: (id, tab) => uiIron(doc) && tabShown(layer, id, tab), mayShut: (id) => shutAsk(ctx, id),
    /* a window the top bar does not show yet answers no key (src/session/path-sections.js); its open by a press elsewhere still works */
    ...pathKeys(doc, () => ctx),
    stack: () => switchOn(ctx.peers(), STACK_WINDOWS),   // Settings Keep several windows open; off, one window at a time (Tyler 2026-12-20)
  });
  /* The HUD layout and the facts it follows: which hunt widgets show, the default folds (src/shell/shell-hud.js). */
  const hud = createShellHud({ host, opts, wm, phoneMq }), focus = createWindowFocus({ doc, wm, layer, boxes: [shell, screen] });
  const insetListeners = new Set(), pressHold = createPressHold(doc, () => paintWidgets()); let passAt = null;
  const ctx = {
    wm, hud, refresh, doc, get glyphs() { return host.HR_GLYPHS || {}; }, character: opts.character || null,
    peers: () => (opts.peers ? opts.peers() : (opts.character ? [opts.character] : [])),
    account: opts.account || null,
    alerts: opts.alerts || null,
    goTo: opts.goTo || null,
    isPhone: () => phoneMq.matches, iron: () => uiIron(doc), styleOffered: () => styleOffered(doc.defaultView), reducedMotion, place: () => placeWidgets(),   // place: a widget that grew without a resize (the fight panel's fold, hud-room.js BAR_FOLD) asks for a pass
    now: () => host.performance.now(), passNow() { const at = host.performance.now(); if (passAt === null || !(at - passAt <= PASS_STALE_MS)) passAt = at; return passAt; }, // TR-9 (DISPLAY_TICK_MS)
    late: /** @type {null | (() => void)[]} */ (null), show(id) { if (hud.row(id)) hud.setVisible(id, true); else wm.open(id); },
  };
  ctx.menu = mountContextMenu(ctx, [shell, screen], () => menuProvidersOf(ctx));

  /* ── Windows, reconciled by id ── */
  function frame(row) {
    const el = doc.createElement('section');
    el.className = 'hs-win is-' + row.object + (row.rise || (row.ironRise && uiIron(doc)) ? ' is-rise' : '') + (row.size ? ' is-size-' + row.size : '');   // is-rise: over the bar in town when it needs the room; is-size-*: the size class under ?ui=iron (window-fit.js)
    el.setAttribute('data-hs-win', row.id);
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', row.label);
    /* one band for every window: glyph, Back, title, ?, key, Close (./window-head.js) */
    el.innerHTML = headFor(ctx, row)
      /* the coach's card when it points into this window (coach() below), above the body: it covers nothing */
      + '<div class="hs-win-coach"></div>'
      + '<div class="hs-win-body" data-hs-body></div>' + gripHtml(row);
    return el;
  }

  function refresh(id) {
    const el = layer.querySelector('[data-hs-win="' + id + '"]');
    const render = WINDOW_RENDERERS[id];
    if (!el || !render) return;
    const body = bodyOf(el), win = el.closest('.hs-win');   // a page (window-head.js) draws in its host's frame
    if (!render.patch) body.innerHTML = render(ctx);
    else { if (!body.hasAttribute('data-hs-built')) { body.innerHTML = render(ctx); body.setAttribute('data-hs-built', ''); } render.patch(body, ctx); }
    seekRow(wm, id, body);   // a "take me there" link's row, once drawn (goto.js)
    trimEnds(win);   // what was drawn ends on a whole row (window-fit.js)
    paintHead(win, ctx, WINDOW_RENDERERS); focus.drawn(id);   // its Back follows the page it is on
  }

  function paintWindows() {
    const placed = wm.layout();
    const keep = new Set(placed.map((p) => p.id));
    for (const el of Array.from(layer.children)) if (!keep.has(el.getAttribute('data-hs-win'))) el.remove();
    for (const p of placed) {
      let el = layer.querySelector(':scope > [data-hs-win="' + p.id + '"]');
      if (!el) { el = frame(wm.row(p.id)); layer.appendChild(el); refresh(p.id); if (sized && !(wm.row(p.id).home && !p.phone)) sized.ro.observe(el, { box: 'border-box' }); }   // Chat at home is sized by capDock inside the observer's own pass: watched, it would loop
      const page = wm.pageIn(p.id);
      if (showPage(el, page)) refresh(page);
      paintHead(el, ctx, WINDOW_RENDERERS);
      el.classList.toggle('is-entering', p.entering);
      el.classList.toggle('is-leaving', p.leaving);
      el.classList.toggle('is-floating', !p.docked && !p.modal);
      el.classList.toggle('is-modal', !!p.modal); el.classList.toggle('is-centred', !!p.centred);   // ?ui=iron (iron-sizes.js centreDocked); window-fit.js sets how far down
      if (!p.centred && !p.modal && el.style.translate) el.style.translate = '';
      el.classList.toggle('is-top', p.top); el.style.zIndex = String(p.id === 'chat' && keep.has('death') && uiIron(doc) ? 9 : p.z);   // under the death card: at 1366x768 a press on its Bless landed in Chat (review H147)
      if (p.size) for (const z of ['s', 'm', 'r', 'l']) el.classList.toggle('is-size-' + z, p.size === z);   // ?ui=iron: a tab can draw at another size class (window-manager.js showsTab)
      el.style.width = p.width ? p.width + 'px' : '';
      el.style.height = p.height ? p.height + 'px' : '';
      el.classList.toggle('is-sized', !!p.height);
      el.style.right = p.docked && !p.phone ? p.right + 'px' : '';
      /* A modal row is centred by its own CSS (.hs-win.is-modal), on every size class; a home row (Chat) is held
         to the World's bottom-left by its bottom edge, so a taller one grows up. */
      const home = Number.isFinite(p.bottom);
      el.classList.toggle('is-home', home);
      if (!home && el.style.maxHeight && !p.docked && (p.height || !uiIron(doc))) el.style.maxHeight = '';   // the cap was its home's (capDock); where the player put it, it is its own size. One window-fit.js caps afresh keeps it till then: with none its lists grew for a moment, and one scrolled near its end slid on every pass
      /* A modal the player dragged (desktop) sits where it was put: no longer centred by its CSS. */
      const moved = !!p.modal && Number.isFinite(p.x);
      el.classList.toggle('is-moved', moved);
      el.classList.toggle('is-aside', !!p.aside);   // ?ui=iron: a docked window opened over it (iron-sizes.js asideOf)
      el.style.left = p.docked || (p.modal && !moved) ? '' : p.x + 'px';
      el.style.top = p.docked || (p.modal && !moved) || home ? '' : p.y + 'px';
      el.style.bottom = home ? p.bottom + 'px' : '';
    }
    /* an item tooltip goes with its window: a close by hotkey or Esc fires no mouseout */
    hideTipIfGone(doc);
  }

  /* ── Widgets: shown, faded and placed from the layout ── */
  function paintWidgets(unplaced) { try { writeWidgets(unplaced); } finally { ctx.late = null; } }   // a widget that throws leaves no one waiting on it
  function writeWidgets(unplaced) { const late = ctx.late = [];   // what a widget measures or draws from the laid-out page waits till all are written: one layout, not one each (a hero switch, 25 ms)
    /* The window opacity follows the character's residue on every repaint (a Settings drag included). */
    applyPlayPrefs(ctx);
    doc.documentElement.toggleAttribute('data-first-fight', inCellar(ctx.character)); if (firstScreen(ctx, fightOn(opts))) host.queueMicrotask(() => wm.openAtStart((row) => startShut(ctx, row)));   // First Steps is done: Chat
    for (const row of hud.rows()) {
      const box = row.layer === 'screen' ? screenHud : worldHud;
      let el = box.querySelector('[data-hs-widget="' + row.id + '"]');
      if (!hud.isShown(row.id)) { if (el) el.remove(); continue; }
      const render = WIDGET_RENDERERS[row.id];
      if (!el) {
        el = doc.createElement('div');
        el.className = 'hs-widget is-' + row.id;
        el.setAttribute('data-hs-widget', row.id);
        box.appendChild(el);
        if (render.patch) el.innerHTML = render(ctx);
      }
      if (render.patch) render.patch(el, ctx);
      else if (!pressHold.holds(el)) markup(el, render(ctx));
      const L = hud.layoutOf(row.id);
      el.style.setProperty('--hs-op', String(L.opacity));
      /* A folded widget is its title's width, or its empty box would still take presses and the camera's room (at 1024 px a folded analyzer
         stepped under the hunt bar). The floor is a property shell.css reads, so a rule that lifts it (hunt.css) needs no !important. */
      el.style.setProperty('--hs-min-w', L.folded ? '' : row.min[0] + 'px');
      /* On a phone the floor yields to the room the panel has above the action bar (hud-room.js: under the hunt bar over the town,
         667x375 leaves 110 px), or the floor pushed it below the bar, off the screen. */
      const floor = row.min[1] + 'px';
      el.style.minHeight = L.folded || phoneLook(doc) ? '' : phoneMq.matches ? 'min(' + floor + ', var(--hs-room, ' + floor + '))' : floor;
      paintMove(el, L, hud.isMoved(row.id));
      if (sized && !sized.watched.has(el)) { sized.watched.add(el); sized.ro.observe(el, { box: 'border-box' }); for (const p of el.querySelectorAll(BAR_PANELS)) sized.ro.observe(p); }
    }
    ctx.late = null; for (const read of late) read(); if (!unplaced) placeWidgets();
  }

  /* A widget sits where its anchor puts it AT ITS SIZE NOW: a bottom-docked stack (the phone alerts)
     that grows after it was placed (a new line on a display tick, a late stylesheet) would grow DOWN
     over the bar's buttons (v0.2.24 run 39670839568: "No thanks" took the Fight settings press).
     Every size change of a widget or of the box it docks in re-places the widgets. */
  /* one pass a frame, never looping on the sizes its own passes made (settled-observer.js, lane/layout-loop) */
  const sized = host.ResizeObserver ? settledObserver(host, () => placeWidgets()) : null;
  if (sized) { sized.ro.observe(worldHud); sized.ro.observe(screenHud); }
  function placeWidgets() {
    for (const row of hud.rows()) {
      const box = row.layer === 'screen' ? screenHud : worldHud;
      const el = box.querySelector('[data-hs-widget="' + row.id + '"]');
      if (!el || phoneLook(doc) || el.querySelector('.it-go')) { if (el) el.style.left = el.style.top = ''; continue; }   // the new top bar's right piece stands where its sheet puts it (iron-top.css), and every widget of the new phone look (phone.css)
      const at = placeWidget(hud.layoutOf(row.id), { width: box.clientWidth, height: box.clientHeight }, { width: el.offsetWidth, height: el.offsetHeight }, hud.isMoved(row.id));
      el.style.left = at.left + 'px';
      el.style.top = at.top + 'px';
    }
    stackWidgets();
    roomForStack();
    liftMoved();
    capDock();
    /* A docked window never covers a widget (hud.js clearOfDock, r11): a right-anchored World widget it
       lands on slides left of the dock but never into the middle of the fight (hud.js stageOf), else
       waits hidden until the dock narrows; its home left is kept for the camera inset. Then widgets never overlap (hud.js clearOfEdges): a centred widget that lands on
       an edge-anchored one, or on the dock, moves along its row to clear it, and when the row is too
       narrow the edge widgets it still hits step down below it. */
    const dock = dockRects();
    for (const box of [worldHud, screenHud]) {
      const els = Array.from(box.querySelectorAll('[data-hs-widget]'));
      const anchorOf = (e) => hud.layoutOf(e.getAttribute('data-hs-widget')).anchor;
      const centred = (e) => anchorOf(e)[1] === 'c';
      const b = box.getBoundingClientRect();
      /* pinned: a widget the player moved, in no centred bar's row (hud.js clearOfEdges) */
      const rel = (e) => { const q = e.getBoundingClientRect(); return { left: q.left - b.left, top: q.top - b.top, width: q.width, height: q.height, pinned: hud.isMoved(e.getAttribute('data-hs-widget')) }; };
      const edgeEls = els.filter((e) => !centred(e));
      const fixed = box === worldHud ? dock : [];
      const stage = fixed.length ? [stageOf(insetNow(), { width: b.width, height: b.height })] : [];
      for (const e of edgeEls) {
        const keep = unsqueeze(e, hud.row(e.getAttribute('data-hs-widget')).keepClear);
        const home = rel(e), others = edgeEls.filter((o) => o !== e).map(rel);
        const left = squeezeInto(e, keep, fixed.length && anchorOf(e)[1] === 'r' ? clearOfDock(home, fixed, others, DOCK_EDGE, stage) : home.left, () => squeezeOfDock(home, fixed, edgeEls.filter((o) => o !== e).map((o) => rel(o.firstElementChild || o)), DOCK_EDGE));   // beside what is drawn: the party's box is wider than its panel
        if (left === home.left) { dockHome.delete(e); continue; }
        dockHome.set(e, home.left);
        if (left !== null) e.style.left = left + 'px';
      }
      if (uiIron(doc)) for (const e of edgeEls) e.classList.toggle('is-beside', dockHome.has(e));   // the small top bar takes the room it left (iron-top.css)
      for (const e of els.filter(centred)) {
        const at = clearOfEdges(rel(e), (uiIron(doc) && anchorOf(e)[0] === 'b' ? edgeEls.filter((o) => hud.isMoved('events') || !besideBar(o, e)) : edgeEls).map(rel), b.width, DOCK_EDGE, fixed);
        e.style.left = at.left + 'px';
        /* Only a bar over the panels steps them down. Under a bottom bar a panel would leave the window: it ends above it instead (roomForStack). */
        if (!phoneMq.matches && anchorOf(e)[0] !== 't') continue;
        for (const p of at.push) edgeEls[p.i].style.top = p.top + 'px';
      }
    }
    roomForStack();
    stackWidgets();
    dockCoach();
    clearPlates();
    roomForCoach();   // before the inset: a card an alert hid is back on screen in this pass, and the camera frames beside it (QA pass 10)
    publishInset();
  }

  /* --coach-room per host: its foot to the bar's top (or the World's foot), the phone's cap on the card. Where card and alert
     share a column (a hunt's right edge; in town, the World's half beside an open sheet, where the stack steps over to the
     card), to the alert's top, so the invite's Join is never under the card (phone-touch PH-24, 844x390). */
  function roomForCoach() {
    const bar = worldHud.querySelector('[data-hs-widget="action-bar"]');
    const floor = bar && bar.offsetWidth ? bar.getBoundingClientRect().top : worldHud.getBoundingClientRect().bottom;
    const alert = phoneMq.matches && !worldHud.querySelector('.hs-pointer:is([data-tutorial^="cellar_"], [data-tutorial^="quest_home"], [data-tutorial^="quest_claim_"]):not(.is-min)') && screenHud.querySelector('.hw-alerts:not(.is-empty)');   // the Cellar, the way home and a Claim wait for their tip: a notice waits behind it (windows.css)
    const at = alert && alert.getBoundingClientRect();
    for (const w of [worldHud, screenHud].flatMap((b) => Array.from(b.querySelectorAll(COACH_HOSTS)))) {
      const card = alert && w.querySelector('.hs-pointer');
      const cr = card && card.getBoundingClientRect();
      const beside = !!cr && cr.width > 0 && cr.right > at.left && cr.left < at.right;
      const shared = alert && (w.matches('.is-hunt-topbar') || beside) ? at.top - 8 : floor;
      const room = Math.max(0, Math.floor(Math.min(floor, shared) - w.getBoundingClientRect().bottom));
      w.classList.toggle('is-short-room', !!alert && room < SHORT_ROOM);
      if (w.style.getPropertyValue('--coach-room') !== room + 'px') w.style.setProperty('--coach-room', room + 'px');
    }
  }

  /* Every panel ends above the floor and the screen's plates clear what they would cover (./hud-room.js). */
  /* Where the camera frames the hero in a hunt: the middle of the World the docked widgets leave (insetNow), in page px. */
  const heroAt = () => { if (!fightOn(opts)) return null; const b = shell.getBoundingClientRect(), i = insetNow(false); return { x: b.left + (i.left + b.width - i.right) / 2, y: b.top + (i.top + b.height - i.bottom) / 2 }; };
  const { roomForStack, liftMoved, clearPlates, dockCoach, heroUnder, onSpot } = createHudRoom({ hud, worldHud, screenHud, layer, isPhone: () => phoneMq.matches, gap: DOCK_EDGE, heroAt, heroDrawn: o && o.heroAt });
  /* A widget that stacks sits under the widgets it names (./widget-stack.js). */
  const stackWidgets = createWidgetStack({ hud, worldHud, screenHud });

  /* The docked windows' boxes in the World's px (the layer and the World HUD share the shell's box);
     layout boxes, so a window sliding in is where it will sit. Floating and centred windows are the
     player's own and never move a widget; a window sliding out is already gone. */
  function dockRects() {
    return Array.from(layer.querySelectorAll('.hs-win:not(.is-floating):not(.is-modal):not(.is-leaving)'))
      .map((w) => ({ left: w.offsetLeft, top: w.offsetTop + dropOf(w), width: w.offsetWidth, height: dockedHeight(w) }))
      .filter((q) => q.width > 0 && q.height > 0);
  }
  /* Desktop: a docked window whose column crosses the bottom bar's home ends above it (hud.js dockCap), so a window
     that grows (a Settings tab) never moves the bar, and the home window (Chat) stands above it. The phone's sheet is
     full height, in town and in a hunt alike; the bar narrows beside it (hunt.css). */
  const targetSeen = new WeakMap();   // the hunt bar's widget -> where its target's frame last stood (capDock)
  /* ?ui=iron: a window's title plate under a centred window over it is hidden with the rest of it (iron-place.js plateUnder) */
  function platesUnder() {
    const iron = uiIron(doc), wins = Array.from(layer.querySelectorAll('.hs-win:not(.is-leaving)'));
    const box = (w) => { const r = w.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, z: Number(w.style.zIndex) || 0 }; };   // a centred window is placed by a transform
    const modals = iron ? wins.filter((w) => w.classList.contains('is-modal')).map(box) : [];
    for (const w of wins) w.classList.toggle('is-plate-under', modals.length > 0 && plateUnder(box(w), modals)); if (iron) nameUnder(worldHud.querySelector('.hi-medal'), wins.map(box));
    framesUnder(worldHud.querySelectorAll('.hi-target'), modals); const bar = worldHud.querySelector('[data-hs-widget="hunt-topbar"]'); if (bar) bar.classList.toggle('is-plate-under', iron && !fightOn(opts) && plateUnder(box(clearPart(bar)), wins.filter((w) => w.matches('.is-modal, .is-centred')).map(box), PLATE_RISE));   // ...and the hunt's bar in town, its name over the window's own; in a hunt it holds Leave Hunt, and windows stand under it
  }
  function capDock() {
    slideBar(doc, worldHud, DOCK_GAP);
    const b = shell.getBoundingClientRect();
    const rel = (e) => { const q = e.getBoundingClientRect(); return { left: q.left - b.left, top: q.top - b.top, width: q.width, height: q.height }; };
    const shown = Array.from(worldHud.querySelectorAll('[data-hs-widget]'));
    /* ...in a hunt too (critic audit 2026-12-11, 750x342: Shop 53 px, Talents 45); setup, target and stance come back as it closes (window-fit.js) */
    const hunting = fightOn(opts), corner = cornersOf(doc).map(rel);
    const bars = phoneMq.matches ? [] : shown.filter((e) => hud.layoutOf(e.getAttribute('data-hs-widget')).anchor === 'bc').map(rel);
    /* ...and a docked desktop window starts under the hunt bar (hud-widgets.js keepClear); the phone's waits beside the sheet (clearOfDock). */
    const keepers = phoneMq.matches ? [] : shown.filter((e) => hud.row(e.getAttribute('data-hs-widget')).keepClear), keep = keepers.map((e) => rel(clearPart(e)));
    /* ...and under ?ui=iron under the target's frame too, where the window still ends above the bar (iron-place.js underTarget). Its place is
       kept while it hides between fights, so the window never hops as targets come and go. */
    const soft = keepers.map((e) => { const f = softPart(e); if (f) targetSeen.set(e, rel(f)); return targetSeen.get(e) || null; }).filter(Boolean);
    fitDocked(layer, bars, phoneMq.matches ? SHEET_GAP : DOCK_EDGE, hunting ? { tops: keep.concat(corner), corner, soft, calm: uiIron(doc) && calmOn(opts) } : corner.length && layer.closest('[data-scene="hunt"]') ? { tops: corner, corner, calm: true } : null, Array.from(doc.querySelectorAll('.hi-dock'), rel).filter((q) => q.width > 0 && q.height > 0), Array.from(worldHud.querySelectorAll('.hi-medal'), rel)); platesUnder();   // a short World in town: a window whose content needs it rises over the bar (never in a hunt); scroll regions end on a whole row (window-fit.js)
    /* The home window (Chat) stands above the bar where its column crosses it and below the widgets over its
       column (a four-seat party panel), never over either: it shrinks, or slides right past them (hud.js homeAt).
       Measured from its home column every time, so it comes back when the panel gets shorter. */
    const homes = layer.querySelectorAll('.hs-win.is-home'); aside.pass(hunting);
    const tops = homes.length ? Array.from(worldHud.querySelectorAll('[data-hs-widget]'))   // + a panel the player moved; never the coach card, which yields to Chat (hud-room.js, D-1 1.3 rule 5)
      .filter((e) => { const id = e.getAttribute('data-hs-widget'); return !id || hud.isMoved(id) || hud.layoutOf(id).anchor[0] !== 'b'; })
      .map((e) => { const q = e.getBoundingClientRect(); return { left: q.left - b.left, top: q.top - b.top, width: q.width, height: q.height }; }) : [];
    const feed = homes.length ? screenHud.querySelector('.hi-feed:not([hidden])') : null, under = homes.length ? bars.concat(dockBars(doc, rel), feed ? feedFloor(feed, rel(feed)) : []) : bars;   // ?ui=iron: a hunt's loot feed keeps the corner, Chat stands over it, and over the dock at the right (review H153)
    for (const w of homes) {
      const minH = wm.minOf(w.getAttribute('data-hs-win')).h;
      const at = homeAt({ left: DOCK_EDGE, width: w.offsetWidth }, under, tops, DOCK_EDGE, wm.homeBottom(), { width: b.width, height: b.height }, minH, !hunting); if (hunting && aside.steps(w.getAttribute('data-hs-win'), w.contains(doc.activeElement), (at.left !== DOCK_EDGE && !uiIron(doc)) || (at.max !== null && at.max < minH))) continue;   // never over the fight by itself; nor, cramped (slid past four seats, QA pass 15), one opened before the hunt
      if (w.style.left !== at.left + 'px') w.style.left = at.left + 'px';
      if (w.style.bottom !== at.bottom + 'px') w.style.bottom = at.bottom + 'px';
      /* No room anywhere (a wide saved Chat, a four-seat panel): its head stays in reach, over the panel, rather than a sliver no press can land on. */
      const v = at.max === null ? '' : Math.max(at.max, minH) + 'px';
      if (w.style.maxHeight !== v) w.style.maxHeight = v; w.classList.toggle('is-over', (at.max !== null && at.max < minH) || onWindow(w, layer));   // it lies on a panel or a window: no words read through it (hunt.css)
    }
  }
  /* A widget the dock moved -> its home left: the camera inset reads it there (windows never move the World). */
  const dockHome = new WeakMap();
  /* The World edges the docked HUD widgets cover ({left, right, top, bottom}),
     published only when they change, so the camera frames the playable area beside them. */
  let lastInset = '', phoneHud = NO_PHONE; const plateTall = createPlateTall();   // phoneHud: the new phone look's row and sheets (widgets/phone-hud.js), mounted under the widgets below
  function insetNow(alertToo = true) {
    const b = shell.getBoundingClientRect(), box = { width: b.width, height: b.height };
    const widgets = []; let fold = 0;   // of the hunt bar: the ground's name it folds away on a low screen
    const rel = (r, left = r.left - b.left) => ({ left, top: r.top - b.top, width: r.width, height: r.height });
    for (const el of worldHud.querySelectorAll('[data-hs-widget]')) {
      if (hud.isMoved(el.getAttribute('data-hs-widget')) || el.querySelector(':scope > .hk-tasks')) continue;   // the player's own, like a floating window; the Tasks list lies over the World (widgets/iron-tasks.js)
      const r = el.getBoundingClientRect();
      const left = dockHome.has(el) ? dockHome.get(el) : r.left - b.left, tall = plateTall(el, r.height); fold = Math.max(fold, tall - r.height);
      widgets.push({ anchor: hud.layoutOf(el.getAttribute('data-hs-widget')).anchor, rect: Object.assign(rel(r, left), { height: tall }) });
    } for (const r of phoneHud.foot()) widgets.push({ anchor: 'bc', rect: rel(r) });
    /* What else the camera clears: a phone's coach card at the hunt bar's right end (playtest 10-29 #10), and an alert in a hunt (`alertToo`; heroAt asks without it): the phone's by its half, the desktop's, only one no place cleared (hud-room.js onSpot: a whisper slid the whole World, QA pass 11), by the SIDE costing less.
       Never a desktop's coach card: it stands clear of the hero, and every window folds it, so the World slid 136 px beside the Great Hearth as each opened and closed (Tyler 2026-12-24; WC-14). */
    const side = (r) => (r.left + r.width / 2 - b.left < b.width / 2 ? 'tl' : 'tr');
    const shown = (el) => { const r = el && el.getBoundingClientRect(); return r && r.width > 0 && r.height > 0 ? r : null; };
    const bar = worldHud.querySelector('[data-hs-widget="hunt-topbar"]');
    const card = bar && phoneMq.matches ? shown(bar.querySelector(':scope > .hs-pointer:not(.is-min)')) : null;
    if (card) widgets.push({ anchor: phoneLook(doc) ? 'bc' : side(card), rect: rel(card) });
    const alert = alertToo && fightOn(opts) && (phoneMq.matches || onSpot()) ? shown(screenHud.querySelector('[data-hs-widget="alerts"]:not(.is-under-dock) .hw-alerts:not(.is-empty) .hw-alert-list')) : null;
    if (alert) {
      const q = rel(alert), clear = phoneMq.matches ? null : hudInsetOf(widgets, box);
      widgets.push({ anchor: !clear ? side(alert) : q.left + q.width - clear.left <= b.width - clear.right - q.left ? 'ml' : 'mr', rect: q });
    }
    return phoneMq.matches ? sheetKeep(hudInsetOf(widgets, box), layer, b.width) : homeKeep(hudInsetOf(widgets, box), layer, !fightOn(opts), worldHud, fold);   // + keep-only: a phone's open sheet anywhere, else Chat at its home on a walked map (./hud-room.js)
  }
  function publishInset() {
    const inset = insetNow();
    const sig = JSON.stringify(inset);
    if (sig === lastInset) return;
    lastInset = sig;
    for (const fn of insetListeners) fn(inset);
    host.dispatchEvent(new host.CustomEvent('hearthrise:shell-inset', { detail: inset }));
  }
  let summaryWasOpen = false, coachShown = null, doorRing = null;
  function onWm() { noteCoachWindows(ctx);   // in town, a window opened or closed lets the tip a Got it kept quiet show (coach-rest.js)
    /* the player closed an ended hunt's summary: its hunt bar leaves town with it (huntUp) */
    const so = wm.isOpen('hunt-summary'); focus.left();   // ...and the window closing with the focus in it gives it back (./window-focus.js)
    if (summaryWasOpen && !so) { summaryClosedBy(ctx.character); if (ctx.alerts) ctx.alerts.rescan(ctx.character); }
    if (so && !summaryWasOpen) summarySeen(ctx.character); summaryWasOpen = so;
    paintWindows();
    /* an open window asked to show another tab (R on an open Shop: window-manager.js openTab) shows it at once */
    for (const id of wm.openIds()) if (wm.wantsTab(id) || wm.wantsFind(id) || wm.wantsCaret(id)) refresh(id);   // ...and Enter on an open Chat takes the caret now, not a tick later
    paintWidgets(true); coach(false, true); focus.took();   // placed once, after the coach's ring has landed: not before it and again beside it
  }
  /* The coach (launcher-coach.js heldCard) inside the window it points into, and its gold ring (coach-ring.js), after every
     paint and on the display tick; a card that gives way on the tick (a held card read) redraws the icon row too. */
  function coach(tick, unplaced) {
    const cs = ctx.character;
    const card = cs ? heldCard(ctx) : null;
    placeInWindows(ctx, card, layer);
    const id = cs ? (card ? card.id : '') + '|' + readyKey(ctx) : null;   // ...and so does a mark come or gone (ready-marks.js): another hero's record and the social stores paint nothing here
    if (tick && id !== coachShown) paintWidgets(); coachShown = id;
    const ring = ringAndStand(ctx, card, ringRoots, layer, !!card && card.near === true && uiIron(doc) && !phoneMq.matches);
    if (unplaced || (card && ring !== doorRing)) placeWidgets();   // the card stands beside its ring (hud-room.js tipBeside)
    doorRing = ring; if (noteIdle(ctx, card, ring)) paintWidgets();   // nothing lit and nobody out: Hunts glows (idle-ring.js)
    /* a card the player only has to read is marked read once it has been on screen, open or folded, its reading time */
    if (tick) noteCoachSight(ctx, card, coachOnScreen([shell, screen], card));
  }
  /* The ring's boxes: the World shell, the screen layer, then the whole screen around them (the character strip's
     Characters button and hero tabs, src/app/character-strip.js). */
  const ringRoots = [shell, screen, opts.screen || doc.body];
  const loops = mountCalmLoops(doc), offWm = wm.subscribe(onWm), offAsks = followAsks(wm, () => uiIron(doc));
  /* A reset or a size-class reload moves every line of the HUD layout window too. */
  const offHud = hud.subscribe((id) => { paintWidgets(); if (id === null) for (const w of wm.openIds()) refresh(w); });

  /* A freshly ended hunt opens its summary, once (summary-recorder.js takeFresh), unless the hero died: the death popup
     comes first, and its "Hunt summary" button opens it (Tyler 2026-10-19). Here, not in the hunt bar: the bar leaves
     town with the hunt (huntUp). */
  const moment = bossMoment({ host: worldHud, open: () => queueMicrotask(() => openEnd(ctx, wm, uiIron(doc))) });
  let endOwed = 0; function followSummary() {
    const cs = ctx.character;
    /* ...and a new hunt that starts closes the last one's (playtest v0.2.127: it stayed open over the next hunt) */
    if (cs && takeStarted(cs) && wm.isOpen('hunt-summary')) wm.close('hunt-summary');
    if (cs && moment.ready(ctx) && (takeFresh(cs, ctx.peers()) || standOver(ctx)) && !deathPopupOf(cs) && !(wm.isOpen('death') && (!uiIron(doc) || deathSubject(ctx))) && !moment.holds(ctx) && !endOwed) endOwed = host.setTimeout(() => { endOwed = 0; openEnd(ctx, wm, uiIron(doc)); });   // a task of its own: opened inside the answer's, the whole screen was drawn twice in one frame (170 ms)
  }
  /* The display tick: components patch their clocks and play the timeline's due events. A hidden page patches nothing (nobody reads it). */
  function patchComponents() { passAt = host.performance.now();   // TR-9: the shared second moves first
    /* The coach FIRST, while the page is still laid out from the last frame: its ring asks what is on screen
       (launcher-coach.js shown, getClientRects), and asked after the patches below it forced a whole layout inside the
       tick (perf lane 2026-10-28: up to 79 ms of an 81 ms tick at 4x CPU). A control that appears on this tick is
       ringed on the next, 250 ms later. One gold plate per window reads the same laid-out page (window-head.js). */
    const ironNow = uiIron(doc);
    for (const w of layer.querySelectorAll(':scope > .hs-win')) { oneGold(w); if (ironNow) fitTitle(w); }
    phoneHud.patch(); ageAsks(Date.now());   // a question nobody answered ends on this pass, before the windows it stands in are patched
    coach(true); followSummary(); moment.tick(ctx); if (ctx.character && ctx.character.timeline) ctx.character.timeline.advance(ctx.now());
    if (heroUnder()) placeWidgets();
    /* EVERY open character's job, watched or not: past its end it is read again, before it its finished tries land; a server day that ended; then the party's away seat (town-poll.js). */
    for (const p of ctx.peers()) { settleDoneJob(p, ctx.account); settleNewDay(p); landDoneTries(ctx.account, p); if (p === ctx.character || ironNow) settleAwaySeat(p, p !== ctx.character); }
    if (ctx.character && (uiIron(doc) || !ironSeen(doc))) (uiIron(doc) ? chooseByHand : openWaiting)(ctx.account, ctx.character);   // Rares open by hand where a seal is drawn (1510)
    for (const row of hud.rows()) {
      const render = WIDGET_RENDERERS[row.id];
      const el = render.patch && (row.layer === 'screen' ? screenHud : worldHud).querySelector('[data-hs-widget="' + row.id + '"]');
      if (el) render.patch(el, ctx);
    }
    for (const id of wm.openIds()) if (WINDOW_RENDERERS[id] && WINDOW_RENDERERS[id].patch) refresh(id);
  }
  const ticker = host.setInterval(() => { if (!doc.hidden) patchComponents(); }, DISPLAY_TICK_MS);

  /* A component's own control: [data-hs-act] inside a widget or a window body. */
  function onAct(e) {
    const t = e.target.closest('[data-hs-act]');
    if (!t) return false;
    const box = t.closest('[data-hs-widget],[data-hs-win]');
    if (!box) return false;
    const id = box.getAttribute('data-hs-widget') || box.getAttribute('data-hs-win');
    const render = box.hasAttribute('data-hs-widget') ? WIDGET_RENDERERS[id] : WINDOW_RENDERERS[id];
    if (!render || !render.act) return false;
    ageAsks(Date.now());   // ...and no press answers one the tick has not reached (a tab just shown again)
    const where = box.hasAttribute('data-hs-widget') ? box : bodyOf(box);
    render.act(ctx, where, t.getAttribute('data-hs-act'), e, t); if (t.matches('.hs-coach-got, .hs-coach-off')) coach(true);   // the next page at once
    return true;
  }

  /* Opt-in events: routed only to a renderer whose `.events` names the type. */
  function onExtra(e) {
    const t = e.target && e.target.closest ? e.target.closest('[data-hs-act]') : null;
    const box = t && t.closest('[data-hs-widget],[data-hs-win]');
    if (!box) return;
    const id = box.getAttribute('data-hs-widget') || box.getAttribute('data-hs-win');
    const render = box.hasAttribute('data-hs-widget') ? WIDGET_RENDERERS[id] : WINDOW_RENDERERS[id];
    if (!render || !render.act || !Array.isArray(render.events) || !render.events.includes(e.type)) return;
    const where = box.hasAttribute('data-hs-widget') ? box : bodyOf(box);
    if (inWin(e, () => render.act(ctx, where, t.getAttribute('data-hs-act'), e, t)) === true) { e.preventDefault(); e.stopPropagation(); }
  }
  /* A press inside a window: what it opens remembers that window, the way back (window-manager.js from). */
  function inWin(e, fn) { const w = e.target.closest && e.target.closest('.hs-win'); return w ? wm.from(w.getAttribute('data-hs-win'), fn) : fn(); }

  /* ── Input ── */
  const quick = createQuickPress((id) => wm.toggle(id)); function onClick(e) { if (!quick.took(e)) inWin(e, () => press(e)); }
  function press(e) {
    /* the coach's fold and open inside a window (the window's own renderer does not know them) */
    const fold = e.target.closest('.hs-win-coach [data-hs-act]');
    if (fold) { actCoach(ctx, fold.closest('.hs-win-coach'), fold.getAttribute('data-hs-act'), e); return; }
    if (followGoto(ctx, e.target.closest('[data-hs-goto]')) || pressDetails(e, { wm, layer, worldHud }, () => onAct(e)) || pressHead(ctx, e.target.closest('[data-hs-back],[data-hs-help],[data-gloss]'))) return;
    const t = e.target.closest('[data-hs-open],[data-hs-close],[data-hs-wreset]');
    if (!t) return;
    if (t.hasAttribute('data-hs-open')) { if (!again(e)) wm.toggle(t.getAttribute('data-hs-open')); }
    else if (t.hasAttribute('data-hs-close')) wm.dismiss(t.getAttribute('data-hs-close'));
    else { hud.reset(); for (const r of wm.rows()) if (r.home || r.keepsPlace) places.write(r.id, null); wm.goHome(); }
  }
  /* A range reports on `input` (live), a checkbox on `change`: one write per gesture. */
  function onInput(e) {
    const t = e.target;
    if (e.type === 'change' && t.hasAttribute('data-hs-act')) { onAct(e); return; }
    if (t.hasAttribute('data-hs-wop') && e.type === 'input') {
      hud.setOpacity(t.getAttribute('data-hs-wop'), Number(t.value) / 100);
      const pct = t.nextElementSibling;
      if (pct) pct.textContent = t.value + '%';
    } else if (t.hasAttribute('data-hs-wshow') && e.type === 'change') {
      hud.setVisible(t.getAttribute('data-hs-wshow'), t.checked);
    }
  }
  function onKey(e) { if ((!ownsKey(e) || handHeld(e.target)) && focus.key(e, () => heroKey(e, doc) || wm.handleKey(e))) e.preventDefault(); }
  /* a press on a window raises it, and on its head drags it off the dock (./window-drag.js) */
  function onPointerDown(e) { pressWindow(e, { wm, shell, host, phoneMq, sizes, keepPlace }); }
  function onSizeClass() { wm.resize(); hud.reload(); }
  function onResize() { paintWindows(); paintWidgets(); }

  const clicked = (e) => focus.run(e.isTrusted && !e.detail, () => onClick(e));   // no pointer: a key pressed it (./window-focus.js)
  for (const box of [shell, screen]) box.addEventListener('click', clicked);
  for (const type of EXTRA_EVENTS) { shell.addEventListener(type, onExtra); screen.addEventListener(type, onExtra); } itemMenus(ctx, shell);   // after onExtra: a window's own menu goes first
  shell.addEventListener('input', onInput);
  shell.addEventListener('change', onInput);
  layer.addEventListener('pointerdown', onPointerDown); screen.addEventListener('mousedown', quick.down);
  doc.addEventListener('keydown', onKey); watchHand(doc); holdDrops(doc);
  phoneMq.addEventListener('change', onSizeClass);
  host.addEventListener('resize', onResize);
  followSummary();
  /* A widget's title drags it (desktop) and its dash folds it (src/shell/widget-move.js). */
  const offMoves = mountWidgetMoves({ boxes: [worldHud, screenHud], hud, host, isPhone: () => phoneMq.matches, place: placeWidgets, refresh });
  if (!wm.openAtStart((row) => !aside.asked(row) && (startShut(ctx, row) || aside.waits(row))).length) paintWidgets(); noteCoachWindows(ctx);   // Chat stands open at its home unless the player shut it (Tyler 2026-10-22, ./start-open.js); the coach's first window change is the player's. A window that opens paints the widgets: never twice in the mount
  phoneHud = mountPhone(ctx, worldHud); if (phoneLook(doc)) placeWidgets();
  coach();
  /* A death opens its popup (death-popup.js), on mount too: a death while away shows on return. The play cap's refusal opens its own,
     and the server's first offer of a side opens the join prompt (windows/faction-join.js). */
  const offShield = mountClickShield(doc, (t) => !!(t && t.closest && t.closest('.hs-win'))), offDeaths = followDeaths(ctx), offPlayCap = WINDOW_RENDERERS['play-cap'].follow(ctx, refresh), offFaction = WINDOW_RENDERERS['faction-join'].follow(ctx, refresh), offAway = WINDOW_RENDERERS.away.follow(ctx, refresh), offGift = WINDOW_RENDERERS.gift.follow(ctx, refresh);
  return {
    wm, hud,
    open: (id) => wm.open(id), close: (id) => wm.close(id), toggle: (id) => wm.toggle(id),
    refresh,
    /** Repaint the widgets and patch the open component windows (every applied envelope). */
    paint() { followSummary(); paintWidgets(); for (const id of wm.openIds()) if (WINDOW_RENDERERS[id] && WINDOW_RENDERERS[id].patch) refresh(id); coach(); },
    inset: () => insetNow(),
    /* A subscriber hears the inset as it is NOW, then every change: the mount already published it to
       nobody, and publishInset only repeats a change, so a pane mounted mid-hunt (a reload, a switch of
       the viewed hero) framed the hero in the whole stage, under the party panel and the analyzer. */
    onInset(fn) { insetListeners.add(fn); fn(insetNow()); return () => insetListeners.delete(fn); },
    menu: ctx.menu,
    destroy() {
      /* a hero switch closes no summary, only Close does (summaryClosedBy, onWm): the hunt bar stays the way back (QA pass 9) */
      offDeaths(); offPlayCap(); offFaction(); offAway(); offGift(); loops.destroy(); offWm(); offAsks(); offHud(); offMoves(); phoneHud.destroy(); host.clearTimeout(endOwed); moment.destroy();
      if (sized) sized.ro.disconnect();
      ctx.menu.destroy();
      host.clearInterval(ticker);
      doc.removeEventListener('keydown', onKey); offShield(); pressHold.destroy();
      phoneMq.removeEventListener('change', onSizeClass);
      host.removeEventListener('resize', onResize);
      shell.remove(); screen.remove();
      clearPlayPrefs(ctx.doc);   // after the page is gone: before it, the browser restyled the whole old page to throw it away (12 ms a hero switch)
    },
  };
}
