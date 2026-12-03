// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/boss-door.js — A GROUND'S TWO BOSS PANELS, LOADED WITH THE FIRST GROUND THAT HAS ONE (lane/qa11-design, SITE-10).
//
// Call out (./boss-call-pane.js) and the keyed hall (./boss-hall-pane.js) stand on three grounds' pages and no other, so the Hunts window asks
// for them here and a first town never carries them. Until a panel has come its place says so. Same names and arguments as the panes'.
// ════════════════════════════════════════════════════════════════════════
import { prop, text } from '../../render/paint.js';
import { bodyLoader } from '../body-loader.js';
import { callFromGround } from '../../data/boss-calls.js';
import { hallFromGround } from '../../data/boss-halls.js';

const call = bodyLoader(new URL('./boss-call-pane.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const hall = bodyLoader(new URL('./boss-hall-pane.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

/* A panel's place on the page, hidden for a ground that has none. */
const place = (name) => '<div class="' + name + '" hidden><p class="hh-empty is-on" role="status"></p></div>';
export const callHtml = () => place('hw-call-host');
export const hallHtml = () => place('hw-hall-host');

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

export function patchCall(det, ctx, v) {
  const el = drawn(det, ctx, 'hw-call-host', !!callFromGround(v.hunt), call, 'callHtml');
  if (el) call.body.patchCall(el, ctx, v);
}
export function patchHall(det, ctx, v) {
  const el = drawn(det, ctx, 'hw-hall-host', !!hallFromGround(v.hunt), hall, 'hallHtml');
  if (el) hall.body.patchHall(el, ctx, v);
}

/** The panels' presses; false for any other (and before a panel has come, when it has none). */
export function actCall(ctx, action, repaint, run, el) {
  if (!call.body) return false;
  return call.body.actCall(ctx, action, repaint, run, el);
}
export function actHall(ctx, action, repaint, run, el) {
  if (!hall.body) return false;
  return hall.body.actHall(ctx, action, repaint, run, el);
}
/** The panels' words for a refusal, or null. */
export const callRefusal = (r, c) => (call.body ? call.body.callRefusal(r, c) : null);
export const hallRefusal = (r, h) => (hall.body ? hall.body.hallRefusal(r, h) : null);
