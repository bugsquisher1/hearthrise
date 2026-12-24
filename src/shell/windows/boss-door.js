// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/boss-door.js — THE HUNTS WINDOW'S BOSS PANELS, EACH LOADED WHEN IT FIRST HAS SOMETHING TO SHOW (lane/qa11-design, SITE-10).
//
// Call out (./boss-call-pane.js) and the keyed hall (./boss-hall-pane.js) stand on three grounds' pages and no other, so the Hunts window asks
// for them here and a first town never carries them; the world boss's (./world-boss-pane.js) comes with the first `world_boss` section. Until a panel has come its place says so. Same names and arguments as the panes'.
// Under the new interface the two are the page's Boss tab (./boss-iron.js), which holds both panels' presses.
// ════════════════════════════════════════════════════════════════════════
import { prop, text } from '../../render/paint.js';
import { uiIron } from '../../render/ui-skin.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';
import { callFromGround } from '../../data/boss-calls.js';
import { hallFromGround } from '../../data/boss-halls.js';

const call = bodyLoader(new URL('./boss-call-pane.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const hall = bodyLoader(new URL('./boss-hall-pane.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

const iron = bodyLoader(new URL('./boss-iron.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../styles/boss-iron.css', import.meta.url).href + new URL(import.meta.url).search, 'boss-iron'));

const event = bodyLoader(new URL('./world-boss-pane.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

/* A panel's place on the page, hidden for a ground that has none. */
const place = (name) => '<div class="' + name + '" hidden><p class="hh-empty is-on" role="status"></p></div>';
export const callHtml = () => place('hw-call-host');
export const hallHtml = () => place('hw-hall-host');
export const worldBossHtml = () => place('hw-boss-host');

/* The place drawn by its panel once that has come: the host to patch in, or null. */
function drawn(det, ctx, host, on, door, html) {
  const el = det.querySelector('.' + host);
  prop(el, 'hidden', !on);
  if (!on) return null;
  if (!door.body) {
    text(el.firstElementChild, door.words());
    door.load(() => ctx.refresh('hunts'));
    return null;
  }
  if (!el.hasAttribute('data-panel')) { el.innerHTML = door.body[html](); el.setAttribute('data-panel', ''); }
  return el;
}

/** Both panels for ground `v.hunt`, or under the new interface its boss's page. `v`: { hunt, party, now, pending, other, tab, out, job, yard }. */
export function patchBoss(det, ctx, v) {
  const calls = !!callFromGround(v.hunt), halls = !!hallFromGround(v.hunt);
  if (uiIron(ctx.doc)) {
    if (iron.body) iron.body.patchBossPage(det, ctx, v);
    else if (calls || halls) iron.load(() => ctx.refresh('hunts'));
    return;
  }
  const at = drawn(det, ctx, 'hw-call-host', calls, call, 'callHtml'), door = drawn(det, ctx, 'hw-hall-host', halls, hall, 'hallHtml');
  if (at) call.body.patchCall(at, ctx, v);
  if (door) hall.body.patchHall(door, ctx, v);
}
/* the boss page's own press: a hero's Loadouts (the hero it names first comes on screen) */
function actPage(ctx, action, el) {
  if (action !== 'boss-loadout') return false;
  const slot = Number(el.getAttribute('data-slot'));
  if (slot === ctx.account.viewed) ctx.wm.open('hunt-prep'); else ctx.goTo(slot, 'hunt-prep');
  return true;
}

/** The world boss over the list, there only while the server sends one (its panel reads the section, session/world-boss.js, which comes with it). */
export function patchWorldBoss(root, ctx, v) {
  const el = drawn(root, ctx, 'hw-boss-host', !!ctx.character.read('world_boss'), event, 'worldBossHtml');
  if (el) event.body.patchWorldBoss(el, ctx, v);
}

/** The panels' presses; false for any other (and before a panel has come, when it has none). */
const callPane = () => iron.body || call.body, hallPane = () => iron.body || hall.body;
export function actCall(ctx, action, repaint, run, el) {
  if (actPage(ctx, action, el)) return true;
  const pane = callPane();
  if (!pane) return false;
  return pane.actCall(ctx, action, repaint, run, el);
}
export function actHall(ctx, action, repaint, run, el) {
  const pane = hallPane();
  if (!pane) return false;
  return pane.actHall(ctx, action, repaint, run, el);
}
export const actWorldBoss = (ctx, action, repaint, run) => !!event.body && event.body.actWorldBoss(ctx, action, repaint, run);
/** The panels' words for a refusal, or null. */
export const callRefusal = (r, c) => (callPane() ? callPane().callRefusal(r, c) : null);
export const hallRefusal = (r, h) => (hallPane() ? hallPane().hallRefusal(r, h) : null);
