// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/social-iron/parts.js — WHAT THE SOCIAL WINDOWS SHARE (?ui=iron): the top row, the foot that asks, a hero's stand, a card.
//
// A window builds its skeleton once (frameHtml) and redraws each part only when its own html changed (draw), so a caret in the name field and the
// focus on a press outlive a repaint.
// ONE QUESTION, IN THE FOOT: a press that ends or costs something arms it (ask, over ../../armed-ask.js), and the foot shows the question, Cancel
// and the verb in place of its presses. The words' life is armed-ask's: 30 s, and gone with the window.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/crew.js';
import { IK } from '../../../render/iron-kit.js';
import { attr, text } from '../../../render/paint.js';
import { shortTime } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { TOWN_NAME } from '../../../data/world/town/plan.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { roleName as roleNamed } from '../../role-name.js';
import { armAsk, askStands, dropAsk } from '../../armed-ask.js';
import { showHtml, hideTip } from '../item-tip.js';
import { draw } from '../character/iron-parts.js';
import { faceHtml, figureHtml, lookOf, paintFigures } from './figures.js';

export { draw };

const STAMP = new URL(import.meta.url).search;
/** One of these windows' own drawings, for an image element. */
export const artUrl = (id) => 'assets/ui/iron/social/' + id + '.png' + STAMP;

/** A role's name for a hero, or the empty hand's. */
export const roleName = (role) => roleNamed(role) || t('social.no_weapon');
/** "In Havora". */
export const inTown = () => t('crew.in_town', { town: TOWN_NAME });
/** "2h 35m", the interface's own form of a length. */
export const span = shortTime;
/** A length since something ended, in its largest unit: "12m ago", "2h ago", "6d ago", "3w ago". */
export function agoWords(min) {
  const n = Math.max(1, Math.floor(min));
  const [key, by] = n < 60 ? ['crew.ago_m', 1] : n < 1440 ? ['crew.ago_h', 60] : n < 20160 ? ['crew.ago_d', 1440] : ['crew.ago_w', 10080];
  return t(key, { n: Math.floor(n / by) });
}

/** A window's skeleton: the tabs, a name field with its press, the body's hosts, the foot. `field`: { act, label, press, max } or null. */
export const frameHtml = (cls, field, body) => '<div class="is-iron so ' + cls + '"><div class="so-top"><div class="so-tabs"></div>'
  + (field ? '<div class="so-field"><span class="so-field-says" role="status"></span>' + IK.search({ placeholder: field.label, label: field.label, name: field.act, attrs: { maxlength: field.max || 24, 'data-hs-act': field.act + '-key' } }) + '<span class="so-field-do"></span></div>' : '')
  + '</div>' + body + '<div class="so-foot" role="status" aria-live="polite"></div></div>';

/** The tab row: [[id, label, count]], a count shown only when there is one. */
export const tabsHtml = (list, on, act) => IK.tabs(list.map(([id, label, n]) => IK.tab(label, { on: id === on, act, n: n || null, attrs: { 'data-tab': id } })).join(''));

/** Ask before `run`: the question and the press that answers it stand in the foot. */
export function ask(sc, key, words, verb, run) { sc.yes = { key, verb, run }; armAsk(sc, key, words); }
const asking = (sc) => (sc.yes && askStands(sc, sc.yes.key) ? sc.yes : null);
const LONG_SAY = 70;   // more than a short Friends window's top row holds: who leaves the party for a friend
/** The foot: the question that stands, else the last answer and the window's own presses (`own` html after it). */
export function footHtml(sc, own, idle = '') {
  const q = asking(sc);
  if (q) return '<span class="so-say is-ask">' + esc(sc.msg) + '</span><span class="so-gap"></span>' + IK.btn(t('controls.cancel'), { act: 'so-no', off: sc.pending }) + IK.btn(q.verb, { act: 'so-yes', primary: true, off: sc.pending });
  return (sc.msg ? '<span class="so-say' + (sc.msg.length > LONG_SAY ? ' is-long' : '') + '">' + esc(sc.msg) + '</span>' : idle) + '<span class="so-gap"></span>' + own;
}
/** The question's two presses. True when `action` was one of them. */
export function footAct(sc, action, repaint) {
  if (action !== 'so-no' && action !== 'so-yes') return false;
  const q = asking(sc);
  sc.yes = null;
  dropAsk(sc);
  if (q && action === 'so-yes' && !sc.pending) q.run(); else repaint();
  return true;
}

/* THE CARDS: a fact's own card, by the key its element names (data-tip) */
const CARDS = new WeakMap();
/** The window's cards for one paint; `add(key, card)` answers the attributes that open it. card: { name, sub, rows: [[label, value, tone]], lines: [text] }. */
export function cardsOf(root) {
  const book = new Map();
  CARDS.set(root, book);
  return (key, card) => { book.set(key, card); return { 'data-hs-act': 'so-tip', 'data-tip': key }; };
}
const attrsHtml = (a) => Object.entries(a).map(([k, v]) => ' ' + k + '="' + esc(String(v)) + '"').join('');
/** `inner` in a span that opens the card `at` (cardsOf's answer). */
export const tipped = (at, inner, cls = '') => '<span class="so-tipped' + (cls ? ' ' + cls : '') + '"' + attrsHtml(at) + '>' + inner + '</span>';
export { attrsHtml };
/** Hovering a fact shows its card. True when the event was a hover: the window has nothing else to do with it. */
export function hoverAct(ctx, root, ev, el) {
  if (ev.type !== 'mouseover' && ev.type !== 'mouseout') return false;
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  const at = ev.target.closest('[data-tip]') || el, key = at.getAttribute('data-tip'), c = key && CARDS.has(root) ? CARDS.get(root).get(key) : null;
  if (c) showHtml(ctx.doc, at, key + JSON.stringify(c), () => IK.tip({ name: c.name, sub: c.sub }, (c.rows || []).map(([k, v, tone]) => IK.row(k, v, tone ? { tone } : {})).join('') + (c.lines || []).map((l) => '<p class="so-tip-line">' + esc(l) + '</p>').join('')));
  return true;
}

/** A name goes to twenty letters: past `fits` of them it is marked is-long, which the sheet sets smaller (T33: it ran over the words beside it). Pure. */
export const longName = (name, fits) => (String(name).length > fits ? ' is-long' : '');

/** A hero in the hearth's niche: name and title over it; `dim` its player is offline; `look` null: the empty stand. */
export const standHtml = (look, o = /** @type {{ name?: string, title?: string, dim?: boolean }} */ ({})) => '<div class="so-stand' + (o.dim ? ' is-dim' : '') + '"><i class="ic-niche" aria-hidden="true"></i>' + IK.pedestal()
  + (look ? figureHtml(look, { still: o.dim }) : '') + (o.name ? '<b class="so-stand-n' + longName(o.name, 12) + '">' + esc(o.name) + '</b>' : '') + (o.title ? '<span class="so-stand-t">' + esc(o.title) + '</span>' : '') + '</div>';

/** A player's heroes in four sockets, the one shown selected: [{ slot, name, level, role, ... }] (or a look of its own); `dots`: the slots in your party. */
export function heroesHtml(heroes, on, card, o = /** @type {{ dots?: Set<number> }} */ ({})) {
  return IK.sec(t('crew.heroes')) + '<div class="so-four">' + heroes.map((h) => '<button type="button" class="ik-sock so-sock' + (on && on.slot === h.slot ? ' is-sel" aria-pressed="true' : '') + '" data-hs-act="so-hero" data-slot="' + h.slot + '" data-tip="'
    + esc(card('hero' + h.slot, { name: h.name, sub: h.level === null ? roleName(h.role) : t('crew.level_role', { level: h.level, role: roleName(h.role) }), rows: o.dots && o.dots.has(h.slot) ? [[t('social.party'), t('crew.in_your_party')]] : [] })['data-tip'])
    + '" aria-label="' + esc(h.name) + '">' + faceHtml(h.look || lookOf(h)) + (o.dots && o.dots.has(h.slot) ? '<i></i>' : '') + '</button>').join('') + '</div>';
}

/** The name field's press, redrawn beside the field so a caret in it stays; `note`: what a name sent now will do, shown while one is being typed. */
export function patchField(root, press, note = '') {
  const host = root.querySelector('.so-field-do'), says = root.querySelector('.so-field-says');
  if (host) draw(host, press);
  if (says) text(says, note);
}
/** The name typed, trimmed; and the field emptied. */
export const typed = (root) => { const i = root.querySelector('.so-field input'); return i ? i.value.replace(/\s+/g, ' ').trim() : ''; };
export const clearField = (root) => { const i = root.querySelector('.so-field input'); if (i) i.value = ''; };

/** After every draw: the heroes under `root`, and which tab stands open (the sheet reads it). */
export function settle(root, ctx, tab) {
  const so = root.querySelector('.so'), form = formOf(root, ctx);
  attr(so, 'data-tab', tab);
  attr(so, 'data-short', form === 'tall' ? null : form === 'hunt' ? 'hunt' : '');
  attr(so, 'data-low', form === 'hunt' && (FORM.get(root) || { room: LOW_PX }).room < LOW_PX ? '' : null);
  paintFigures(root, ctx.doc);
}
/** The form a window takes, by the room its frame leaves it: 'tall', 'short' (1366×768 in town, 1600×900 in a hunt) or 'hunt' (1366×768 in a hunt, where
    the frame also starts under the hunt's plate). The frame's cap is ./window-fit.js's; until it has one the screen says it (the same arithmetic). */
const FORM = new WeakMap(), TALL_PX = 540, PARTY_PX = 578, SHORT_PX = 425, BARS_PX = 337, PLATE_PX = 86, LOW_PX = 330;   // LOW_PX: a browser on a small laptop (1280×593) has no room for the camp over the plates; PARTY_PX: the Party's settings, bonus and Risk under its plates (at 540 they lay over Leave Party, words audit 152)
export function formOf(root, ctx) {
  const v = ctx.doc && ctx.doc.defaultView, w = root.closest('.hs-win'), cap = w ? w.style.maxHeight : '', was = FORM.get(root);
  if (!v || !v.innerHeight) return 'tall';
  if (was && was.cap === cap) return was.form;
  const body = cap && w.offsetHeight ? w.querySelector('.hs-win-body') : null, h = huntOf(ctx.character);
  const room = body ? parseFloat(cap) - (w.offsetHeight - body.clientHeight) : v.innerHeight - BARS_PX - (h && !h.ended ? PLATE_PX : 0), tall = w && w.getAttribute('data-hs-win') === 'hunt-party' ? PARTY_PX : TALL_PX, form = room >= tall ? 'tall' : room >= SHORT_PX ? 'short' : 'hunt';
  if (body) FORM.set(root, { cap, form, room });
  return form;
}
export const isShort = (root, ctx) => formOf(root, ctx) !== 'tall';
