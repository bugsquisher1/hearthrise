// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-iron.js — THE NEW TRAINING WINDOW (?ui=iron; the owner's approved Training, 2026-12-22): the skill, the place and
// the items on the left, when the session ends and what it comes to on the right, the press always in view under both.
//
// ./training.js fetches this drawing, its words and its sheet the first time Training is drawn under the new interface, and hands it every patch
// and press. It answers the presses only it has (a list opened, a limit or an item size picked, Leave Party) and lets the rest go on to
// ./training.js's own, by the same names: one intent, one refusal, one confirm. The parts: ./training-iron/plan.js (what is read and worked out),
// results.js (the right side), items.js, stick.js, parts.js.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/yard.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls, markup, prop, style, text } from '../../render/paint.js';
import { wholePx } from '../../render/device-px.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemIconHtml } from '../widgets/bits.js';
import { t } from '../../render/player-text.js';
import { phoneLook } from '../../render/phone-look.js';
import { TRAINING_GEAR, TRAINING_RATE_PM, trainingFee, trainingGearId } from '../../data/training.js';
import { PROPERTY_TIERS } from '../../data/homestead-tiers.js';
import { quoteFor } from '../../session/training-sections.js';
import { skillWord } from '../training-words.js';
import { stopJobWords } from '../stop-jobs.js';
import { showHtml, hideTip } from './item-tip.js';
import { stoppingWords, skillPicked, wherePicked } from './training.js';
import { trainingView, stopOf, trainedMs, viewOf } from './training-iron/plan.js';
import { at, pctWords, span, tipHtml, tipOn } from './training-iron/parts.js';
import { still } from './town-iron/strip.js';
import { along, paintStick, HIGH } from './training-iron/stick.js';
import { itemsHtml, useTip } from './training-iron/items.js';
import { aheadHtml, hoursPart, stopsHtml } from './training-iron/results.js';
import { whileOpen } from '../while-open.js';

/* the stick, in art px: the left column's width at two screen px each */
const STICK = 388;   // CSS px wide, of whole art px; the column's own width on the new phone look
const FLAME_MS = 140;
const TIPS = new WeakMap();   // a window's root -> what each thing in it says under the pointer
const SKILL_TIPS = Object.freeze({ melee: 'yard.tip_melee', ranged: 'yard.tip_ranged', magic: 'yard.tip_magic', defense: 'yard.tip_defense' });

function build(root, ctx, sc) {
  root.innerHTML = '<div class="tr-cols" data-hs-whole><div class="tr-side"><div class="tr-a"><div data-part="pick"></div><div class="tr-stick"><canvas aria-hidden="true"></canvas><div data-part="stick"></div></div></div><div class="tr-b"><div class="tr-wings" data-part="wings"></div><div class="tr-wing" data-part="items"></div></div></div>'
    + '<div class="tr-side"><div class="tr-c"><div data-part="stops"></div><div data-part="ahead"></div></div><div class="tr-wing" data-part="hours"></div></div></div>'
    + '<div class="tr-foot"><p class="tr-said" role="status" aria-live="polite"></p><div class="tr-facts"></div><div class="tr-acts"></div></div>';
  /* Escape shuts the open list and only that, wherever the focus is: heard before the page's own (review T111; ./market/iron.js) */
  whileOpen(root, ctx.doc.defaultView, 'keydown', (/** @type {KeyboardEvent} */ e) => {
    const view = viewOf(sc);
    const shut = e.key === 'Escape' && view.open && root.getClientRects().length;
    if (!shut) return;
    e.preventDefault();
    e.stopPropagation();
    view.open = null;
    ctx.refresh('training');
  });
  /* a press anywhere else shuts the open list */
  root.addEventListener('click', (e) => {
    const view = viewOf(sc);
    if (!view.open || /** @type {Element} */ (e.target).closest('.tr-list, .tr-drop')) return;
    view.open = null;
    ctx.refresh('training');
  });
}

/* THE KEYBOARD STAYS WHERE IT WAS over a redrawn part: the very press that was held is asked for again */
function keepingFocus(root, fn) {
  const el = root.ownerDocument.activeElement, held = el && root.contains(el) && el.getAttribute('data-hs-act')
    ? Array.from(el.attributes).filter((a) => a.name.startsWith('data-') && a.name !== 'data-off-why').map((a) => '[' + a.name + '="' + a.value.replace(/["\\]/g, '') + '"]').join('') : null;
  fn();
  const back = held ? root.querySelector(held) : null;
  if (back && back !== root.ownerDocument.activeElement) back.focus({ preventScroll: true });
}

function pickPart(p, tips, glyphs) {
  const { tr, run, sc } = p, off = !!run || sc.pending, dummy = tr.dummy, q = p.q;
  const skills = tr.skills.map((k) => {
    const level = p.levels[k] ? p.levels[k].level : null;
    return '<button type="button" class="tr-plaque ik-panel' + (k === p.skill ? ' is-sel' : '') + '" role="radio" aria-checked="' + (k === p.skill) + '" data-hs-act="skill" data-skill="' + esc(k) + '" data-tip="skill-' + esc(k) + '"' + (off ? ' disabled' : '') + '>'
      + (TRAINING_GEAR.words[k] ? '<span class="tr-ico">' + itemIconHtml(glyphs, trainingGearId(k, TRAINING_GEAR.hours[0])) + '</span>' : '') + '<span><b>' + esc(skillWord(k)) + '</b>' + (level === null ? '' : esc(t('yard.level', { level }))) + '</span></button>';
  }).join('');
  for (const k of tr.skills) if (SKILL_TIPS[k]) tips.set('skill-' + k, () => tipHtml(skillWord(k), [], [t(SKILL_TIPS[k], k === 'defense' ? { pct: TRAINING_RATE_PM.defense / 10 } : undefined)], p.levels[k] ? t('yard.level', { level: p.levels[k].level }) : ''));
  const owned = !!(dummy && dummy.owned.includes(p.skill)), needs = dummy && PROPERTY_TIERS.find((h) => h.id === dummy.needs);
  const place = (id, name, sub, shut) => '<button type="button" class="tr-plaque ik-panel' + (p.where === id ? ' is-sel' : '') + (shut ? ' is-shut' : '') + '" role="radio" aria-checked="' + (p.where === id) + '" data-hs-act="where" data-where="' + id + '" data-tip="where-' + id + '"' + (off || shut ? ' disabled' : '') + '><span><b>' + esc(name) + '</b>' + esc(sub) + '</span></button>';
  tips.set('where-yard', () => tipHtml(t('yard.yard'), [], tr.rate && tr.rate.minLevel ? [t('yard.tip_yard', { level: tr.rate.minLevel })] : []));
  tips.set('where-house', () => tipHtml(t('yard.home'), [], [owned || !needs ? t('yard.tip_home') : t('yard.tip_home_locked', { home: needs.name })]));
  return IK.sec(t('training.skill_head')) + '<div class="tr-plaques" role="radiogroup" aria-label="' + esc(t('training.skill_head')) + '">' + skills + '</div>' + IK.sec(t('yard.sec_place'))
    + '<div class="tr-plaques" role="radiogroup" aria-label="' + esc(t('yard.sec_place')) + '">' + place('yard', t('yard.yard'), q ? t('yard.fee_h', { gold: whole(q.feeH) }) : t('yard.shut'), false)
    + (dummy ? place('house', t('yard.home'), !owned ? t('yard.not_unlocked', { skill: skillWord(p.skill) }) : dummy.busy && dummy.busy !== p.name ? t('yard.in_use', { who: dummy.busy }) : t('yard.free'), !owned) : '') + '</div>'
    + IK.sec(t(run ? 'yard.sec_running' : 'yard.sec_session'));
}

/* A SHORT SCREEN stands in three columns, and its middle one shows the items or the hours, one tab each (iron-training.css) */
const wingsHtml = (p) => IK.tabs(['items', 'hours'].map((w) => IK.tab(t(w === 'items' ? 'yard.sec_items' : 'yard.sec_hours'), { on: p.view.wing === w, act: 'wing', attrs: { 'data-wing-to': w } })).join(''))
  + (p.view.wing === 'items' ? '<span class="tr-scope is-tab">' + esc(t('yard.optional')) + '</span>' : '');

/* the words over and under the stick: where the skill stands, where this session ends, and how long the next level takes */
function patchStick(root, p, tips) {
  const box = root.querySelector('.tr-stick'), f = p.forecast, calm = still(root.ownerDocument);
  prop(box, 'hidden', !f);
  if (!f) return;
  const a = f.now, reach = !f.reach || f.reach.level > a.level ? 1 : f.reach.pct, pays = reach > a.pct || reach === 1, stops = reach < 1 && pays;
  const ap = wholePx(root.ownerDocument.defaultView, 2), w = Math.floor((phoneLook(root.ownerDocument) ? Math.min(STICK, box.clientWidth || STICK) : STICK) / ap), stick = box.querySelector('canvas');
  style(stick, 'width', w * ap + 'px'); style(stick, 'height', HIGH * ap + 'px');
  paintStick(stick, w, { reach, done: a.pct, pin: stops, frame: !p.run ? null : calm ? 0 : Math.floor(p.now / FLAME_MS) });
  const left = (v) => 'left:' + along(w, v) * ap + 'px', close = stops && reach - a.pct < 0.42, broke = f.reachEnd.includes('gold');
  const next = f.nextMs === null ? '' : t('yard.skill_level_in', { skill: skillWord(p.skill), level: a.level + 1, time: span(f.nextMs) });
  markup(root.querySelector('[data-part="stick"]'), '<span class="is-up' + (a.pct > 0.9 ? ' is-r' : a.pct < 0.06 ? ' is-l' : '') + '" style="' + left(a.pct) + '"><b>' + esc(pctWords(a)) + '</b></span>'
    + (stops ? '<span class="is-up' + (broke ? ' is-out' : ' is-end') + (close ? ' is-l' : reach > 0.8 ? ' is-r' : '') + '" style="' + (close ? left(Math.min(reach, 0.6)) : left(reach)) + '">' + esc(t(broke ? 'yard.gold_out' : 'yard.ends')) + '</span>' : '')
    + '<span class="is-dn is-l" style="' + left(0) + '">' + esc(at(p.skill, a.level)) + '</span><span class="is-dn is-r" style="' + left(1) + '">' + esc(next) + '</span>');
  const xpH = f.boostMs > 0 ? f.xpH * p.pm / 1000 : f.xpH;
  attr(box, 'data-hs-act', 'tip'); attr(box, 'data-tip', 'stick');
  tips.set('stick', () => tipHtml(at(p.skill, a.level), [[t('yard.xp_h'), f.boostMs > 0 ? t('yard.xp_h_boosted', { xp: whole(xpH) }) : whole(xpH)], [t('yard.hourly_fee'), p.home ? t('yard.free') : t('yard.price', { gold: whole(trainingFee(a.level)) })]]
    .concat(f.nextMs === null ? [] : [[t('yard.time_to', { skill: skillWord(p.skill), level: a.level + 1 }), span(f.nextMs)]]), [], t('yard.tip_progress')));
}

/* why Start is off, in this window's words, or '' */
function whyWords(p) {
  const b = p.block, f = p.forecast;
  if (!b) return !p.run && f && f.last.ms === 0 && f.end.includes('reserve') ? t('yard.why_reserve') : '';
  if (b.why === 'short') return t('yard.why_short', { need: whole(b.fee - b.purse), fee: whole(b.fee) });
  return t('yard.why_' + b.why, { name: p.name, level: b.level || 0, who: b.who || '' });
}

const ENDED_SHOWS_MS = 24 * 3600000;
function factsHtml(p, why) {
  if (why) return '<p class="tr-why">' + esc(why) + '</p>';
  const fact = (k, v, c) => '<span>' + esc(k) + ' <b' + (c ? ' class="is-gold"' : '') + '>' + esc(v) + '</b></span> ', gold = p.purse === null ? '' : fact(t('yard.gold'), t('yard.price', { gold: whole(p.purse) }), true);
  if (p.run) return gold + fact(t('yard.time_trained'), span(trainedMs(p))) + fact(t('yard.gold_spent'), p.home ? t('yard.none') : t('yard.price', { gold: whole(p.run.paid) }));
  const l = p.tr.lastStop, says = l && l.at !== null && p.now - l.at < ENDED_SHOWS_MS && ['gold_out', 'hours', 'target_level', 'gold_reserve'].includes(l.reason);
  return gold + (says ? fact(t('yard.last_session'), t('yard.last_' + (l.reason === 'hours' && !l.hours ? 'max' : l.reason), { skill: skillWord(l.skill), hours: p.tr.maxHours || 0 })) : '');
}

function actsHtml(p, tips, why, stopping) {
  const { sc, run, home, q } = p;
  if (run) return '<span' + (home ? '' : tipOn(tips, 'stop', () => tipHtml(t('training.press_stop'), [], [t('training.stop_tip')]))) + '>' + IK.btn(t('training.press_stop'), { act: 'train-stop', off: sc.pending || !!stopping, attrs: { 'data-off-why': stopping || null } }) + '</span>';
  /* at a job, the press that ends it stands beside Start (it was said here and ended only in Work) */
  const stop = p.block && p.block.why === 'job' ? stopJobWords(p.cs, [], false) : '';
  return (stop ? IK.btn(stop, { act: 'stop-jobs', off: sc.pending }) : '') + IK.btn(home || !q ? t('yard.start') : t('yard.start_fee', { gold: whole(q.feeH) }), { act: 'train-start', primary: !why, off: sc.pending || !!why, attrs: { 'data-off-why': why || null } });
}

/** Draw the window into its root. `sc` is ./training.js's scratch; `sc.view` what only this drawing keeps. */
export function patchIron(root, ctx, cs, tr, sc) {
  if (!root.querySelector('.tr-cols')) build(root, ctx, sc);
  const p = trainingView(cs, tr, sc), tips = new Map(), part = (id) => root.querySelector('[data-part="' + id + '"]'), why = whyWords(p), stopping = stoppingWords(ctx, cs, root, p.run);
  TIPS.set(root, tips);
  cls(root, 'is-pending', sc.pending);
  cls(root, 'is-running', !!p.run);
  keepingFocus(root, () => {
    markup(part('pick'), pickPart(p, tips, ctx.glyphs));
    patchStick(root, p, tips);
    markup(part('items'), itemsHtml(p, tips, ctx.glyphs));
    tips.set('use', useTip);
    markup(part('stops'), stopsHtml(p, tips));
    markup(part('ahead'), aheadHtml(p, tips));
    markup(part('hours'), hoursPart(p, tips));
    attr(root, 'data-wing', p.view.wing);
    markup(part('wings'), wingsHtml(p));
    const said = stopping || sc.msg;
    text(root.querySelector('.tr-said'), said);
    prop(root.querySelector('.tr-facts'), 'hidden', !!said);
    markup(root.querySelector('.tr-facts'), factsHtml(p, why));
    markup(root.querySelector('.tr-acts'), actsHtml(p, tips, why, stopping));
  });
}

/** The limits Start sends, or null while the server takes none. */
export function stopToSend(cs, tr, sc) {
  if (!tr.limits) return null;
  const skill = skillPicked(sc, tr), where = wherePicked(sc, tr, skill), stop = stopOf(tr, viewOf(sc), where, skill);
  /* Gold Reserve None is 0: a reserve left out is the server's own (half the purse, 1790-training-gold-reserve.sql) */
  return where === 'yard' && stop.reserve === null ? { ...stop, reserve: 0 } : stop;
}

/** An event this drawing answers itself: true when it did, else ./training.js's own act has it. */
export function actIron(ctx, cs, tr, sc, action, ev, el, repaint) {
  const view = viewOf(sc), root = el.closest('.tr');
  if (ev.type === 'mouseover') {
    const on = el.closest('[data-tip]'), id = on && on.getAttribute('data-tip'), html = id && root && TIPS.get(root) ? TIPS.get(root).get(id) : null;
    if (html && !view.open) { const card = html(); showHtml(ctx.doc, on, 'training|' + card, () => card); }
    return true;
  }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(ctx.doc); return true; }
  if (ev.type !== 'click' || action === 'tip') return true;
  if (action === 'drop') { const id = el.getAttribute('data-drop'); view.open = view.open === id ? null : id; hideTip(ctx.doc); repaint(); return true; }
  if (action === 'pick') {
    const id = el.getAttribute('data-drop'), v = el.getAttribute('data-v') === '' ? null : Number(el.getAttribute('data-v'));
    view.open = null;
    if (id === 'size') { view.size = v; sc.ask = null; }
    else if (!tr.run) view.stop = { ...stopOf(tr, view, wherePicked(sc, tr, skillPicked(sc, tr)), skillPicked(sc, tr)), [id]: v };
    repaint();
    const back = root.querySelector('.tr-drop[data-drop="' + id + '"]');
    if (back) back.focus({ preventScroll: true });
    return true;
  }
  if (action === 'wing') { view.wing = el.getAttribute('data-wing-to') === 'hours' ? 'hours' : 'items'; view.open = null; repaint(); return true; }
  view.open = null;
  /* another skill: a target level is that skill's own, and so is an item asked about */
  if (action === 'skill' && quoteFor(tr, el.getAttribute('data-skill'))) { if (view.stop) view.stop = { ...view.stop, level: null }; sc.ask = null; }
  return false;
}
