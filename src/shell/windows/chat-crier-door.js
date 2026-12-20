// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/chat-crier-door.js — THE TOWN CRIER'S DOOR, ON THE CHAT'S GLOBAL TAB (lane/boot-doors2, the town's boot path, SITE-10).
//
// The mark on a paid line and the button that opens the bar are the chat's from the start; the bar (./chat-crier.js with its intents and
// its words) loads on the button's first press. Whether the bar stands open is this door's, one a chat window.
// ════════════════════════════════════════════════════════════════════════
import { CRIER } from '../../data/chat-channels.js';
import { cls, prop, attr } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { paneDoor } from '../window-door.js';

const BAR = paneDoor(new URL('./chat-crier.js', import.meta.url).href + new URL(import.meta.url).search);
const OPEN = new WeakSet();   // the chat bodies whose bar stands open
const placeOf = (body) => body.querySelector('.hc-crier');

/** The mark at the head of a paid line (src/shell/windows/chat.js). */
export function crierMarkHtml() {
  return '<span class="hc-crier-mark">' + esc(CRIER.mark) + '</span>';
}

/** The button on the input's row (built once, with the chat's skeleton). */
export function crierButtonHtml() {
  /* one short word beside the field (the chat redesign, 2026-12-20: "Town Crier" in two stacked lines crowded it); its full name on hover and to a reader */
  return '<button type="button" class="hh-tool is-link hc-crier-open" data-hs-act="crier" aria-expanded="false" title="' + esc(CRIER.label) + '" aria-label="' + esc(CRIER.label) + '">' + esc(CRIER.mark) + '</button>';
}

/** The bar's place under the input (built once, with the chat's skeleton). */
export const crierBarHtml = () => '<div class="hc-crier">' + BAR.html() + '</div>';

/** Called from the chat's patch. `global`: the Global tab is on show. */
export function patchCrier(body, ctx, global) {
  const on = global && OPEN.has(body), btn = body.querySelector('.hc-crier-open'), place = placeOf(body);
  prop(btn, 'hidden', !global);
  attr(btn, 'aria-expanded', String(on));
  cls(place, 'is-on', on);
  cls(body.querySelector('.hc-chat'), 'is-crying', on);
  const bar = on ? BAR.show(place, (m) => m.crierBarHtml(), () => ctx.refresh('chat')) : null;
  if (bar) bar.patchCrier(body, ctx);
}

/** The chat's act hook: true when the action was the Crier's. */
export function actCrier(ctx, body, action, ev) {
  if (ev.type !== 'click') return false;
  const bar = BAR.shown(placeOf(body));
  if (action !== 'crier') return !!bar && bar.actCrier(ctx, body, action);
  if (OPEN.has(body)) OPEN.delete(body); else OPEN.add(body);
  if (bar) bar.turnCrier(body);
  ctx.refresh('chat');
  return true;
}
