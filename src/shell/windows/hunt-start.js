// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-start.js — HUNT PREPARATION INSIDE THE HUNTS WINDOW, ON A COMPUTER (owner 2027-01-01: "the game is too busy").
//
// Two windows asked for one hunt, each with its own Depth Limit and its own Start Hunt. Now the Preparation press lays the heroes' supplies and the party's
// two choices over the ground list and the map, beside the picked ground's page: one Depth Limit, one Start Hunt. ./hunt-ready.js draws and sends as in the
// window a phone still opens; this module only holds its place.
//
//   patchStart(root, ctx, sc, shown)   after every patch of the page. sc.prep: Preparation is up; sc.more: its rarer settings are open; sc.deep: the
//                                      Hunting Depth section is open; sc.sent: what the press that opened the window asked for
//   actStart(...)                      its presses. True when it was one.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ready.js';
import '../../data/text/late/depth.js';
import { attr, cls, element, prop, text } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { IK } from '../../render/iron-kit.js';
import { phoneLook } from '../../render/phone-look.js';
import { t } from '../../render/player-text.js';
import { LIMIT_PLATES } from './depth-limit.js';
import { huntRows } from '../hunt-list.js';
import { huntOf } from '../../session/hunt-sections.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';
import { dropAsk } from '../armed-ask.js';

const stamp = new URL(import.meta.url).search;
const READY = bodyLoader(new URL('./hunt-ready.js', import.meta.url).href + stamp, 'controls.loading',
  lazySheet(new URL('../../styles/hunt-ready.css', import.meta.url).href + stamp, 'hunt-ready'));

const PREP = Object.freeze(['prep', 'reserve']);
const MET = new WeakSet();   // a window's root already met: a new opening starts on the map unless its press asked for Preparation

/** `limit`: the Depth Limit in force on the picked ground, or null off the Danger scale. */
export function patchStart(root, ctx, sc, shown, limit) {
  const phone = phoneLook(ctx.doc), det = root.querySelector('.hw-hunt-detail'), go = det.querySelector('.hw-hd-tab.is-go'), cols = root.querySelector('.hw-hunts-cols');
  if (!MET.has(root) || sc.sent) {
    MET.add(root);
    sc.prep = PREP.includes(sc.sent);
    if (sc.sent === 'reserve') sc.more = true;
    sc.sent = null;
    /* asked for from a hunt, it opens on the ground hunted */
    const h = sc.prep ? huntOf(ctx.character) : null;
    if (h && !h.ended && h.huntId !== sc.pick && huntRows().some((r) => r.hunt === h.huntId)) { sc.pick = h.huntId; sc.auto = false; queueMicrotask(() => ctx.refresh('hunts')); }
  }
  if (sc.guide || sc.versus || phone) sc.prep = false;
  cls(det, 'is-deep', phone || !!sc.deep);
  cls(det, 'is-odd', limit !== null && !LIMIT_PLATES.includes(limit));
  const fold = det.querySelector('.hd-more');
  prop(fold, 'hidden', phone);
  attr(fold, 'aria-expanded', String(!!sc.deep));
  attr(go, 'aria-pressed', phone ? null : String(!!sc.prep));
  let box = cols.querySelector('.hi-prep');
  cls(root, 'is-prep', !!sc.prep);
  if (!sc.prep) { if (box) box.remove(); return; }
  if (!box) {
    box = element(ctx.doc, '<section class="hi-prep" aria-label="' + esc(t('hunts.tab_prepare')) + '"></section>');
    cols.append(box);
  }
  if (!READY.body) { text(box, READY.words()); READY.load(() => ctx.refresh('hunts')); return; }
  if (!box.querySelector('.rdy')) {
    text(box, '');
    box.append(element(ctx.doc, READY.body.insideHtml(IK.btn(t('depth.back'), { act: 'prep-shut', cls: 'rdy-back' }))));
  }
  READY.body.patchInside(box.firstElementChild, ctx, sc, shown, sc.pick);
}

const OWN = Object.freeze({
  'prep-shut': (sc) => { sc.prep = false; },
  'prep-more': (sc) => { sc.more = !sc.more; },
  'depth-open': (sc) => { sc.deep = !sc.deep; },
});

/** The Preparation press: over the map, or away again. */
export function togglePrep(sc) {
  sc.prep = !sc.prep;
  if (sc.prep) { sc.guide = false; sc.versus = null; dropAsk(sc); }
}

export function actStart(shown, ctx, sc, body, action, ev, el, repaint) {
  if (Object.hasOwn(OWN, action)) { if (ev.type === 'click') { OWN[action](sc); repaint(); } return true; }
  return !!sc.prep && !!READY.body && READY.body.actReady(shown, body, action, ev, el, repaint);
}
