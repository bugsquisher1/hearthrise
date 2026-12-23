// ════════════════════════════════════════════════════════════════════════
// src/world/town-zoom.js — THE TOWN VIEW'S ZOOM CONTROL (Tyler 2026-10-26).
//
// The mouse wheel over the town and two small + / − buttons on the stage step through
// TOWN_ZOOM.steps (src/data/world/view-zoom.js). Before any pick the desktop draws
// TOWN_ZOOM.desktop. Under the mobile query there is no control and no pick: zoomOf()
// answers null and the backend keeps the screen class's zoom (camera.js zoomFor).
// The camera stays on the viewed hero (frameView); taps still pick by the frame drawn.
//
// THE PICK IS THE VIEWER'S, NEVER ONE HERO'S (Tyler 10-26, "remembered per viewer"; Andy's report
// #75: one wheel turn over the town left Apollo alone zoomed out, his other heroes at x2). The
// residue is per character, so a pick { z, at } goes to EVERY open hero, and what shows is the
// newest any open hero holds (at: the server's clock): a hero that was closed for a pick can't
// put its older one back. Display only: it gates and spends nothing, and the next envelope's
// residue is what is read back.
// ════════════════════════════════════════════════════════════════════════
import { TOWN_ZOOM } from '../data/world/view-zoom.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { t } from '../data/player-text.js';
import { uiIron } from '../render/ui-skin.js';

/* deltaY a wheel turns into one step (a mouse notch is ~100 px; a trackpad's small deltas add up) */
const WHEEL_STEP = 100;
const LINE_PX = 40;

/* The newest pick any of these heroes holds, or null. */
function newestPick(heroes) {
  let best = null;
  for (const cs of heroes) {
    const p = cs.record && cs.record.residue && cs.record.residue.townZoom;
    if (p && (!best || p.at > best.at)) best = p;
  }
  return best;
}

/**
 * @param {{win: Window, doc: Document, stage: HTMLElement, character?: object, peers?: () => object[], mq?: MediaQueryList|null,
 *          wide?: () => number|null, onChange: () => void}} o  peers: the account's open heroes. wide: the step a hunt drew out to by itself
 *          (canvas-backend.js wideStep). onChange: the zoom changed (the World draws a frame)
 */
export function createTownZoom(o) {
  const { doc, stage, character, mq } = o;
  const phone = () => !!(mq && mq.matches);
  let local = null;   // a pick with no character to keep it (a review page)
  const heroes = () => { const all = o.peers ? o.peers() : []; return !character || all.includes(character) ? all : all.concat(character); };
  function picked() {
    const p = newestPick(heroes());
    return p ? p.z : local;
  }
  /** The zoom the control steps from: the pick, else a hunt's own wide step, else the desktop default; null on the phone (the screen class's). */
  let over = null;   // the scene under the control (show)
  const current = () => (phone() ? null : picked() ?? ((over === 'hunt' && o.wide && o.wide()) || TOWN_ZOOM.desktop));

  const box = doc.createElement('div');
  box.className = 'world-zoom';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', t('world.zoom'));
  box.innerHTML = '<button type="button" class="world-zoom-btn" data-zoom="1" aria-label="' + t('world.zoom_in') + '">+</button>'
    + '<button type="button" class="world-zoom-btn" data-zoom="-1" aria-label="' + t('world.zoom_out') + '">−</button>';
  box.hidden = true;
  stage.appendChild(box);

  function paint() {
    const z = current(), s = TOWN_ZOOM.steps;
    for (const b of box.querySelectorAll('[data-zoom]')) {
      const up = b.getAttribute('data-zoom') === '1';
      const off = z === null || (up ? z >= s[s.length - 1] : z <= s[0]);
      if (b.disabled !== off) b.disabled = off;   // a frame writes nothing unless the ends changed
    }
  }
  /** One step in (+1) or out (-1); false at either end. */
  function step(dir) {
    const z = current();
    if (z === null) return false;
    const s = TOWN_ZOOM.steps;
    let i = s.indexOf(z);
    if (i < 0) i = s.reduce((b, v, k) => (Math.abs(v - z) < Math.abs(s[b] - z) ? k : b), 0);
    const next = s[Math.max(0, Math.min(s.length - 1, i + dir))];
    if (next === z) return false;
    local = next;
    const all = heroes(), was = newestPick(all);
    const pick = { z: next, at: Math.max(Math.floor(serverNowOf(character)) || 0, was ? was.at + 1 : 0) };
    for (const cs of all) if (typeof cs.setResidue === 'function') cs.setResidue('townZoom', pick);
    paint();
    o.onChange();
    return true;
  }

  function onClick(e) {
    const b = e.target && e.target.closest && e.target.closest('[data-zoom]');
    if (!b || !box.contains(b)) return;
    e.stopPropagation();   // a press on the control never walks the hero
    step(Number(b.getAttribute('data-zoom')));
  }
  let wheel = 0;
  function onWheel(e) {
    if (box.hidden || !e.target || !e.target.classList || !e.target.classList.contains('world-canvas')) return;
    e.preventDefault();
    wheel += e.deltaY * (e.deltaMode === 1 ? LINE_PX : 1);
    if (Math.abs(wheel) < WHEEL_STEP) return;
    const dir = wheel < 0 ? 1 : -1;   // wheel up: closer
    wheel = 0;
    step(dir);
  }
  box.addEventListener('click', onClick);
  stage.addEventListener('wheel', onWheel, { passive: false });

  return {
    /** The zoom for a scene of `kind`: the town's pick there; in a hunt a pick under the town's own (TOWN_ZOOM.desktop) is held, and the
        top of the ladder (that step, or no pick) is null: the hunt's own framing (canvas-backend.js autoZoom), which on a screen wider than
        camera.js WIDE_CSS is x3, so + always comes all the way back in (owner 2026-12-22: in the Mill Cellar at 2560 px the hunt opened
        at x3, − went to x1 and + stopped at x2); null on the phone and anywhere else (the screen class's). */
    zoomOf(kind) {
      if (kind === 'town') return current();
      const p = kind === 'hunt' && !phone() ? picked() : null;
      return p !== null && p < TOWN_ZOOM.desktop ? p : null;
    },
    /** Has the viewer picked a step? A pick of the top step holds a hunt there, where no pick may draw a party one step out (camera.js AUTO_WIDE_TILES). */
    own: () => !phone() && picked() !== null,
    /** Show the control over the town and a hunt, never on the phone. */
    show(kind) {
      over = kind;
      const on = (kind === 'town' || kind === 'hunt') && !phone();
      if (box.hidden === on) { box.hidden = !on; wheel = 0; }
      if (on) paint();
    },
    step,
    /** Stand `right` CSS px plus the gap in from the stage's right edge (the strip a docked panel covers). Under ?ui=iron the control has
        a fixed spot on the line over the dock (iron-hud.css), so a panel folding or opening never moves it (owner 2026-12-22). */
    place(right) {
      const r = uiIron(doc) ? '' : (right + 10) + 'px';
      if (box.style.right !== r) box.style.right = r;
    },
    destroy() {
      box.removeEventListener('click', onClick);
      stage.removeEventListener('wheel', onWheel);
      box.remove();
    },
  };
}
