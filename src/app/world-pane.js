// ════════════════════════════════════════════════════════════════════════
// src/app/world-pane.js — ONE CHARACTER'S WORLD, WITH THE SHELL OVER IT.
//
// mountWorldPane(host, character) builds the World pane for exactly one
// CharacterSession: the World engine (src/world/world-boot.js, loaded on first
// mount) reads that character's view (src/app/world-view.js) every frame, and
// the shell (src/shell/shell.js) lays its windows and widgets over it with the
// HUD layout kept in that character's residue. A tap the World names (a
// hunt's entrance, a station) opens its window here; a right-click on a unit
// opens the shell's player / monster menu. Every server answer the
// character applies re-syncs the frame and repaints the widgets. Nothing here
// sends an intent or writes a number.
// ════════════════════════════════════════════════════════════════════════

import { worldViewOf } from './world-view.js';
import { lendPicture } from './opening.js';
import { partyMovers } from './party-move.js';
import { huntOf } from '../session/hunt-sections.js';
import { sceneOfResidue } from '../session/residue.js';
import { mountShell } from '../shell/shell.js';
import { warmWindows } from '../shell/renderers.js';
import { leavingFor } from '../shell/window-manager.js';
import { standing, standAgain } from '../shell/start-open.js';
import { logFor } from '../hunt-view/combat-log.js';
import { passEnded } from '../hunt-view/summary-recorder.js';
import { crewOf } from '../shell/crew.js';
import { pickHunt, pickedHuntOf } from '../shell/windows/hunt-scratch.js';
import { FIRST_HUNT } from '../shell/coach-start.js';
import { firstPartyOf } from '../session/recruit-sections.js';
import { worldTargetOf } from '../shell/menu-providers.js';
import { TAP_WINDOWS } from '../data/world/stations.js';
import { SINK_TAPS } from '../data/world/sink-taps.js';
import { roomWindowOf } from '../data/world/house-layouts.js';
import { connection, loadingWords } from '../net/connection.js';
import { SHELL_WINDOWS } from '../data/shell-windows.js';
import { rowOffered } from '../shell/launcher.js';
import { ironHud } from '../shell/widgets/iron-door.js';
import { keyBelongsToField } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';

/* The most keys held while a hero's screen comes up (a burst of presses, never a held key's stream). */
const HELD_KEYS_MAX = 4;

/* The windows a town keeper or station opens (a tapped prop's `window`), and nothing else. */
const KEEPER_WINDOWS = new Set([...TAP_WINDOWS, ...Object.values(SINK_TAPS).map((tt) => tt.window)]);
/** @type {Map<string, {id: string, gm?: boolean, section?: string, orElse?: string}>} */
const ROW_OF = new Map(SHELL_WINDOWS.map((r) => [r.id, r]));
/* A window the server hides from this hero (shell-windows.js `section`) is not opened by a tap: its row's `orElse` is (the yard
   opens Hunts while the server sends no `training` section). */
const shownOr = (id, character) => (rowOffered(ROW_OF.get(id), character) ? id : (ROW_OF.get(id) && ROW_OF.get(id).orElse) || null);

/**
 * The window a tap the World names opens for `character`, or null (it opens nothing): a station's work, a town keeper's window, and
 * a home room's piece or signpost (house-layouts.js roomWindowOf: the House screen, or the room's own window, the Garden's Farm).
 * A hunt's entrance is the pane's own (it picks the hunt first). Pure.
 * THE HOME'S TAPS WERE NAMED AND NEVER OPENED (audit 2026-11-18 A4: the Garden signpost showed a hand and did nothing): the World
 * emitted 'room' and 'house' and nothing here answered them.
 * THE FIRE IS THE GREAT HEARTH (?ui=iron, `iron`; town review 2026-12-23: the fire opened The Burning Tower): there a press on it opens its own
 * window, where Remains burn. The Tower stays on Havora's Hearth page and in the Places menu, and the chest on the ledge still opens the chest.
 */
export function tapWindowOf(kind, d, character, iron = false) {
  const detail = d || {};
  if (kind === 'station') return 'skills-trade';
  if (iron && kind === 'keeper' && detail.window === 'tower' && !detail.tab && rowOffered(ROW_OF.get('hearth'), character)) return 'hearth';
  if (kind === 'keeper') return KEEPER_WINDOWS.has(detail.window) ? shownOr(detail.window, character) : null;
  if (kind === 'room' || kind === 'house') return typeof detail.room === 'string' && detail.room ? shownOr(roomWindowOf(detail.room), character) : null;
  return null;
}

/* An inset of `box`'s edges, counted from the edges of `outer` round it (elements). */
function outward(inset, box, outer) {
  const b = box.getBoundingClientRect(), o = outer.getBoundingClientRect(), n = (v) => v || 0;
  return Object.assign({}, inset, { left: n(inset.left) + b.left - o.left, right: n(inset.right) + o.right - b.right, top: n(inset.top) + b.top - o.top, bottom: n(inset.bottom) + o.bottom - b.bottom });
}

/* The place's name and its Town / Home switch (world-boot.js paintChrome names the scene and presses its button). ONE TOP BAR (UI audit
   2026-11-18 #10: a second strip under the character strip held only these, 52 px of the World on a desktop and 44 of a 423 px phone):
   they stand in the character strip's place slot (src/app/character-strip.js .char-place); a pane mounted with no strip keeps them over its stage. */
const CHROME_HTML = '<div class="world-chrome">'
  + '<span class="world-title">' + t('door.world') + '</span>'
  + '<span class="world-scenes" role="group" aria-label="' + t('controls.show') + '">'
  + '<button type="button" class="world-scene" data-world-choice="town" aria-pressed="false">' + t('door.town') + '</button>'
  + '<button type="button" class="world-scene" data-world-choice="home" aria-pressed="false">' + t('door.home') + '</button>'
  + '</span></div>';
const PANE_HTML = CHROME_HTML + '<div class="world-stage"><p class="world-status">' + t('door.loading_world') + '</p></div>';

/* Each character's own display scratch (Town or Home, where its hero stands at home), kept across
   mounts: the pane is remounted on every switch of the viewed character, and a scratch made per mount
   sent the hero back to the map's start and the view back to Town. Never sent. Town or Home itself is the residue's `scene`
   (live audit 2026-12-07: a reload at Home landed in Havora), so a reload comes back where the player was. */
const SCRATCH = new WeakMap();
function scratchOf(character) {
  if (!SCRATCH.has(character)) SCRATCH.set(character, { choice: sceneOfResidue(character.record && character.record.residue) });
  return SCRATCH.get(character);
}

const FIRST_FRAME_MS = 50;   // a mounted screen's first frame has been shown by then

/**
 * @param {HTMLElement} host            where the pane goes (the app's main box)
 * @param {object} character            a CharacterSession (status 'ready')
 * @param {object} [o]
 * @param {HTMLElement} [o.screen]      the whole-screen box for the shell's screen widgets
 * @param {() => object[]} [o.peers]    the account's open characters (hunt prep, the item finder)
 * @param {object} [o.account]          the AccountSession
 * @param {object} [o.alerts]           the account's alert centre
 * @param {Function} [o.goTo]           (slot, window?) show another open character
 * @param {{windows: object[], view: object|null}|null} [o.standing]  a switch of the hero on screen: the windows the last one's screen had open (../shell/start-open.js) and
 *        the town view its World stood on (../world/world-boot.js viewNow), so picking a hero in sight never moves the World; null as the game opens
 * @param {{drawn(): void}} [o.opening]  told when the World's first frame is on screen, or never will be (./opening.js)
 * @returns {Promise<{runtime: object|null, shell: object, standing(): {windows: object[], view: object|null}, destroy(): void}>}
 */
export async function mountWorldPane(host, character, o) {
  const opts = o || {};
  const doc = host.ownerDocument;
  const pane = doc.createElement('section');
  pane.className = 'panel active';
  pane.id = 'panel-world';
  pane.setAttribute('data-slot', String(character.slot));
  pane.innerHTML = PANE_HTML;
  host.appendChild(pane);
  const stage = pane.querySelector('.world-stage');
  lendPicture(stage);
  const drawn = opts.opening ? opts.opening.drawn : null;
  const chrome = pane.querySelector('.world-chrome');
  const placeSlot = opts.screen ? opts.screen.querySelector('.char-place') : null;
  if (placeSlot) placeSlot.replaceChildren(chrome);

  /* KEYS PRESSED WHILE THE HERO'S SCREEN COMES UP (QA pass 15: the first hotkey within about a second of a hero switch was lost, 2 of 3:
     the last screen's keys left with it and this one's start with its shell, after the World boots). Held from here to the shell's mount,
     then pressed again in order on the document. Not a key in a field, a held key's repeat or a chord; and from the document no key presses
     a HUD control (window-focus.js: Backspace leaves only from the World), so a key held here opens a window or acts on the bar, never leaves. */
  const held = [];
  const holdKey = (e) => {
    if (held.length < HELD_KEYS_MAX && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !keyBelongsToField(e.target, e.key)) held.push({ key: e.key, code: e.code, shiftKey: e.shiftKey });
  };
  doc.addEventListener('keydown', holdKey, true);

  /* The character's own display scratch (SCRATCH): Town or Home, where its hero stands at home. Never sent. */
  const scratch = scratchOf(character);
  const view = () => worldViewOf(character.record, scratch);

  /* The combat log listens to the character's timeline from the start, so no line is missed while its
     window is shut: BEFORE the World boots, because the World plays the timeline from its first frame. */
  logFor(character);

  /* What a tap in the World names, and the window it opens (the World itself knows no window). */
  let shell = null;
  function emit(kind, detail) {
    /* The World's entity context (a right-click or long press on a unit): the shell's one player / monster menu. */
    if (kind === 'entity') { const tt = shell && worldTargetOf(detail); return !!tt && shell.menu.open(tt, { x: detail.x, y: detail.y }); }
    if (!shell) return false;
    if (kind === 'person') return shell.menu.run('inspect', detail);
    /* a hunt's entrance picks its hunt, then opens Hunts; every other tap is tapWindowOf's (a keeper's window: only one a station names) */
    const to = kind === 'entrance' ? (pickHunt(character, (detail || {}).hunt), 'hunts') : tapWindowOf(kind, detail, character, uiIron(doc));
    if (!to) return false;
    /* a station that opens its window on one tab (the Tavern on Round) */
    if (detail && typeof detail.tab === 'string') { shell.wm.openTab(to, detail.tab); shell.refresh(to); return true; }
    if (shell.wm.isOpen(to)) shell.refresh(to); else shell.open(to);
    return true;
  }

  /* NEVER A SILENT WAIT (phone playtest 2026-10-31: 35 s of "Loading world…" in a tunnel, no word about why): while
     the world loads, its line says when the connection is gone or slow. It comes back by itself: nothing to press. */
  const statusEl = stage.querySelector('.world-status');
  const firstWords = statusEl.textContent;
  const waitFrom = Date.now();
  const sayWait = () => { statusEl.textContent = loadingWords(connection.state(), Date.now() - waitFrom, firstWords); };
  const waitTick = doc.defaultView.setInterval(sayWait, 1000);
  doc.defaultView.addEventListener('offline', sayWait);
  doc.defaultView.addEventListener('online', sayWait);
  sayWait();

  /* another player's hero under a plain press: Inspect. This account's own heroes trail the viewed one, so a press on them walks. */
  const personOf = (pick) => { const who = worldTargetOf(pick); return who && who.kind === 'player' && who.id && opts.account && who.id !== opts.account.userId ? who : null; };

  let runtime = null;
  let reloading = false;   // the World's module did not load and the page is about to try again by itself (src/platform/load-shell.js)
  try {
    const { bootWorld } = await import('../world/world-boot.js').catch((e) => {
      const win = doc.defaultView;
      reloading = typeof win.HearthriseRetryLoad === 'function' && win.HearthriseRetryLoad();
      throw e;
    });
    const town = opts.account && typeof opts.account.townOf === 'function' ? opts.account.townOf(character.slot) : null;
    /* THE PARTY IS ONE UNIT: Town or Home takes this account's other heroes in the party along, never one out hunting (party-move.js) */
    const onChoice = (choice) => {
      const peers = typeof opts.peers === 'function' ? opts.peers() : [];
      for (const o of [character, ...partyMovers(character, peers, (p) => { const h = huntOf(p); return !!h && !h.ended; })]) {
        scratchOf(o).choice = choice === 'home' ? 'home' : 'town';
        if (typeof o.setResidue === 'function') o.setResidue('scene', { v: scratchOf(o).choice, at: Date.now() });
      }
      /* a place's windows stay at their place: Home closes the Shop (live audit 2026-12-07) */
      if (shell) for (const id of leavingFor(SHELL_WINDOWS, shell.wm.openIds(), choice === 'home' ? 'home' : 'town')) shell.close(id);
    };
    /* ?ui=iron: the page turns as the new scene's first frame is drawn (../world/scene-turn.js): the panels paint and the camera hears their room first */
    const onScene = uiIron(doc) ? () => { if (shell) { shell.paint(); place(); } } : undefined;
    /* ...and a pointer on a creature's Bleed mark says what it is (../shell/widgets/iron-bleed.js) */
    const onMark = uiIron(doc) ? (m) => { const hud = ironHud(doc); if (hud) { if (m) hud.showMark(doc, stage, m); else hud.hideMark(doc); } } : undefined;
    /* the ground this hero would enter (../world/next-ground.js): a new player's first, else the one picked in Hunts */
    const next = () => ([character, ...(typeof opts.peers === 'function' ? opts.peers() : [])].some((c) => firstPartyOf(c)) ? FIRST_HUNT : pickedHuntOf(character));
    runtime = await bootWorld(pane, { view, next, character, emit, town, peers: opts.peers, chrome, onChoice, held: opts.standing && opts.standing.view, personOf, onScene, onMark, onFirst: drawn });
    runtime.sync();
  } catch (e) {
    console.error('[world] the world failed to load', e);
    if (drawn) drawn();
    const s = stage.querySelector('.world-status');
    if (s && !reloading) s.textContent = t('door.world_failed_to_load_reload_the_page');
  } finally {
    doc.defaultView.clearInterval(waitTick);
    doc.defaultView.removeEventListener('offline', sayWait);
    doc.defaultView.removeEventListener('online', sayWait);
  }

  /* ...never while the World still shows the town (?ui=iron, ../world/scene-turn.js): the screen is a town's until the hunt's first frame */
  const inHunt = () => (!!character.read('hunt') || !!view()._huntId) && !pane.hasAttribute('data-coming');
  if (opts.standing) passEnded(character, crewOf(typeof opts.peers === 'function' ? opts.peers() : [], character));
  shell = mountShell(stage, { character, screen: opts.screen || doc.body, inHunt, peers: opts.peers, account: opts.account,
    alerts: opts.alerts, goTo: opts.goTo, heroAt: () => runtime && runtime.heroAt() });
  if (opts.standing) {
    const left = leavingFor(SHELL_WINDOWS, opts.standing.windows.map((w) => w.id), scratch.choice === 'home' ? 'home' : 'town');
    standAgain(shell.wm, opts.standing.windows, (id) => rowOffered(ROW_OF.get(id), character) && !left.includes(id));
  }
  doc.removeEventListener('keydown', holdKey, true);
  for (const k of held) doc.dispatchEvent(new doc.defaultView.KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, k)));
  const offWarm = warmWindows(doc.defaultView, shell.refresh);
  /* ?ui=iron: the World fills the screen behind the top bar and the shell stands inside it (iron-top.css), so the shell's inset is counted from
     the canvas's edges, and again when the shell changes size (into a hunt, back to town). Without the switch the two boxes are one. */
  let inset = null, watchBox = null;
  const place = () => { if (runtime && inset) runtime.setInset(bleeds ? outward(inset, stage.querySelector('.hs-shell'), stage.querySelector('.world-canvas')) : inset); };
  const bleeds = !!ironHud(doc), offInset = shell.onInset((i) => { inset = i; place(); });
  if (bleeds && doc.defaultView.ResizeObserver) { watchBox = new doc.defaultView.ResizeObserver(place); watchBox.observe(stage.querySelector('.hs-shell')); }
  /* ONE REPAINT PER TASK (tests/perf-budget.mjs; live v0.2.23, Andy in Firefox): an answer emits, and
     its listeners emit again inside it (an alert writes its residue, the summary recorder its list), so
     one answer repainted the shell and drew the World two or three times over (16 ms an answer, 80 ms
     in an alert burst). Every change of one task is painted once, as that task ends. */
  let queued = false, gone = false;
  const repaint = () => { queued = false; if (gone) return; if (runtime) runtime.sync(); shell.paint(); };
  /* ...and never in the frame that mounted it: the screen just drawn was drawn again before anyone saw it (a hero switch held 117 ms). What changes till then is painted once, after it. */
  let mounting = true; doc.defaultView.setTimeout(() => { mounting = false; if (queued) repaint(); }, FIRST_FRAME_MS);
  const offChar = character.subscribe(() => { if (!queued) { queued = true; if (!mounting) queueMicrotask(repaint); } });

  return {
    runtime,
    shell,
    standing: () => ({ windows: standing(shell.wm, stage), view: runtime ? runtime.viewNow() : null }),
    destroy() {
      gone = true;
      offChar();
      offInset();
      if (watchBox) watchBox.disconnect();
      offWarm(); shell.destroy();
      if (runtime) runtime.destroy();
      chrome.remove();
      pane.remove();
    },
  };
}
