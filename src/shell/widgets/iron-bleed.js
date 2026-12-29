// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-bleed.js — BLEED ON A CREATURE, SAID IN WORDS (?ui=iron; owner 2026-12-23, of the World's red "x2" over the Rat King:
// "is hard to see. also idk what it means"). The World draws a drop and a count beside his name (src/world/render/canvas-backend.js); the target's frame
// and the boss's (iron-target.js, iron-boss.js) say "Bleed: 2 Stacks" under it, and a pointer on either opens what Bleed does.
//
//   bleedsOf(cs)               the watcher's count of one session: Map of unit -> stacks, from the timeline's own events
//   bleedOn(cs, unit, kind)    the stacks on `unit`, or on the creature of `kind` that bleeds the most; 0 for none
//   bleedMarkHtml · patchBleed(el, doc, n)   the line under a frame
//   showMark(doc, stage, box) · hideMark(doc)   the tooltip beside the World's mark (src/app/world-pane.js): the Bleed, or what a deep ground's monsters do
//                              (`box.kind` picked | guard; src/hunt-view/ground-marks.js)
// Display only: every number is the status's own row (src/data/statuses.js).
// ════════════════════════════════════════════════════════════════════════
import { STATUSES } from '../../data/statuses.js';
import { huntOf } from '../../session/hunt-sections.js';
import { attr, prop, text } from '../../render/paint.js';
import { secondsWords, whole } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { hideTip, showHtml } from '../windows/item-tip.js';
import '../../data/text/late/ironhud.js';

const BLEED = STATUSES.bleed;
const WATCHED = new WeakMap();   // CharacterSession -> { hunt, on: Map }

export function bleedsOf(cs) {
  let w = cs ? WATCHED.get(cs) : null;
  if (w || !cs) return w ? w.on : new Map();
  w = { hunt: null, on: new Map() };
  WATCHED.set(cs, w);
  const tl = cs.timeline;
  if (tl && typeof tl.subscribe === 'function') tl.subscribe((ev) => {
    if (!ev || (ev.type === 'death' ? !Number.isInteger(ev.u) : ev.status !== BLEED.id || !Number.isInteger(ev.t))) return;
    const h = huntOf(cs), hunt = h ? h.sessionId : null;
    if (hunt !== w.hunt) { w.hunt = hunt; w.on.clear(); }   // a new hunt numbers its creatures afresh
    if (ev.type === 'status_on') w.on.set(ev.t, Number.isInteger(ev.stacks) ? ev.stacks : Math.min(BLEED.maxStacks, (w.on.get(ev.t) || 0) + 1));
    else if (ev.type === 'status_off') w.on.delete(ev.t);
    else if (ev.type === 'death') w.on.delete(ev.u);
  });
  return w.on;
}

export function bleedOn(cs, unit, kind) {
  const on = bleedsOf(cs);
  if (Number.isInteger(unit)) return on.get(unit) || 0;
  const h = huntOf(cs), kindOf = (u) => (h && h.units.get(u) || {}).kind || (cs.timeline && cs.timeline.kindOf ? cs.timeline.kindOf(u) : null);
  return Math.max(0, ...[...on].filter(([u]) => kindOf(u) === kind).map(([, n]) => n));
}

const said = (n) => t('ironhud.bleed_count', { count: n });
/** What Bleed does, under "Bleed: 2 Stacks". */
export const bleedTipHtml = (n) => IK.tip({ name: said(n) }, '<p class="hi-bleed-does">' + t('ironhud.bleed_does', { s: secondsWords(BLEED.durationMs / 1000) }) + '</p>' + IK.row(t('ironhud.bleed_max'), whole(BLEED.maxStacks)));

export const bleedMarkHtml = () => '<p class="hi-bleed" tabindex="0" hidden><i aria-hidden="true"></i><span></span></p>';
const BOUND = new WeakSet();
export function patchBleed(el, doc, n) {
  if (!BOUND.has(el)) {
    BOUND.add(el);
    const on = () => showHtml(doc, el, 'bleed:' + el.getAttribute('data-n'), () => bleedTipHtml(Number(el.getAttribute('data-n'))));
    for (const e of ['mouseenter', 'focus']) el.addEventListener(e, on);
    for (const e of ['mouseleave', 'blur']) el.addEventListener(e, () => hideTip(doc));
  }
  if (!n && !el.hidden && (el.matches(':hover') || el.matches(':focus'))) hideTip(doc);
  prop(el, 'hidden', !n);
  if (!n) return;
  attr(el, 'data-n', String(n));
  text(el.lastElementChild, said(n));
}

/* The World is one canvas: its mark's tooltip hangs on an empty box laid where the mark was drawn. */
let mark = null;
const SIGN_TIPS = Object.freeze({
  picked: () => IK.tip({ name: t('ironhud.mark_picked') }, '<p class="hi-bleed-does">' + t('ironhud.mark_picked_does') + '</p>'),
  guard: (n) => IK.tip({ name: t('ironhud.mark_guard') }, '<p class="hi-bleed-does">' + t('ironhud.mark_guard_does', { pct: n }) + '</p>'),
});
export function showMark(doc, stage, box) {
  const n = box.n, tip = SIGN_TIPS[box.kind] || bleedTipHtml;
  if (!mark || !mark.isConnected) { mark = doc.createElement('i'); mark.className = 'hi-bleed-at'; mark.setAttribute('aria-hidden', 'true'); }
  if (mark.parentNode !== stage) stage.appendChild(mark);
  const r = stage.getBoundingClientRect();
  for (const [k, v] of [['left', box.left - r.left], ['top', box.top - r.top], ['width', box.width], ['height', box.height]]) mark.style[k] = Math.round(v) + 'px';
  showHtml(doc, mark, box.kind + ':' + n, () => tip(n), false, true);
}
export function hideMark(doc) { if (mark) { mark.remove(); mark = null; hideTip(doc); } }
