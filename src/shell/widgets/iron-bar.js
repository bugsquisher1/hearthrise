// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-bar.js — THE ACTION BAR UNDER ?ui=iron: the approved sixth-pass Hunting HUD (owner 2026-12-21), drawn over the
// same twenty slots, options and presses action-bar.js always had.
//
//   medallion  iron-medal.js at the centre, set through the bar's top edge; health and mana as numbers under it (a press shows them as a
//              share), the way to the next Level above it
//   wings      slots 1 to 5 on its left and 6 to 10 on its right; the second row (11 to 20) opens upward and never moves the first. Closed,
//              a bronze tick stands for each filled slot of it and lights as that action is used: a hidden slot still fights
//   supplies   Food and Drink in a recess outside the left wing, Ammo and Charm outside the right. They READ what the hero uses now
//              (the bar's own food and drink slots, the store behind them, the ammo a shooter shoots), so each opens the slot it stands for
//   controls   target, fighting style, preset and movement as one rail of pop-ups, closed until the keeper under the medallion opens it
//
// Every value is the server's; what is open or closed is display state (../hud-folds.js). The switch-off bar is action-bar.js's own markup.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../render/iron-kit.js';
import { text, attr, cls, prop } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { TARGET_MODES, HUNT_STANCES } from '../../data/rule-subjects.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { huntOf, huntBagOf, staminaOf, settingsOf } from '../../session/hunt-sections.js';
import { bankOf, equipmentOf, skillsOf } from '../../session/item-sections.js';
import { shootsItem } from '../../data/hunt-roles.js';
import { sheafOfStore } from '../../data/supply-basics.js';
import { shotPlan, mainShot } from '../ammo-plan.js';
import { vitalsNow, carriedNow } from '../hud-predict.js';
import { foldOpen, setFold } from '../hud-folds.js';
import { itemIconHtml, itemName } from './bits.js';
import { foodOf, foodStockOf, storeFoodOf } from './vitals-hub.js';
import { nameEditorHtml } from '../inline-name.js';
import { targetButtonsHtml, stanceButtonsHtml, distanceHtml, goldReserveHtml, effectsDoorHtml, followOf } from './settings-intent.js';
import { firstTargetHtml } from './first-target.js';
import { staminaRowHtml } from './iron-stamina.js';
import { medalHtml, patchMedal } from './iron-medal.js';
import { hudSheet } from './iron-hud-sheet.js';

const SUPPLIES = Object.freeze([['food', 'l'], ['drink', 'l'], ['ammo', 'r'], ['charm', 'r']]);
const KIND_NAME = Object.freeze({ food: t('hud.food'), drink: t('hud.drink'), ammo: t('hud.ammo'), charm: t('hud.charm') });
const LOW = 10;   // carried units left, with no store behind them, at which a supply's rim turns red
const POPS = Object.freeze(['target', 'stance', 'preset', 'move', 'more']);
const OPEN = new WeakMap();   // the bar widget -> the open pop-up's listener cleanup

const share = (cur, max) => (Number.isFinite(cur) && Number.isFinite(max) && max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0);

const supplyHtml = (kind) => '<button type="button" class="hi-sup is-empty" data-hs-act="' + (kind === 'ammo' ? 'ammo' : 'hi-supply') + '" data-kind="' + kind + '" data-gl="' + kind + '"><span class="hi-sup-ico"></span><small class="hi-sup-n"></small><i class="hi-coin" aria-hidden="true"></i></button>';
const bayHtml = (side) => '<div class="hi-bay">' + SUPPLIES.filter((s) => s[1] === side).map((s) => supplyHtml(s[0])).join('') + '</div>';
const cellHtml = (kind, act, x, label) => '<button type="button" class="hi-cell is-' + kind + '" data-hs-act="' + act + '"' + (x ? ' data-x="' + x + '"' : '') + ' aria-label="' + esc(label) + '" title="' + esc(label) + '"></button>';
/* one rail press and the pop-up it opens; `tip` is its tooltip (fight-tips.js), `hook` the coach's */
const popHtml = (id, label, body, hook = '', cls2 = '') => '<div class="hi-pop is-' + id + '"><button type="button" class="hh-tool hi-pop-go" data-hs-act="hi-pop" data-x="' + id + '" aria-expanded="false" aria-haspopup="true"'
  + (hook ? ' data-coach-hook="' + hook + '"' : '') + ' aria-label="' + esc(label) + '"></button>'
  + '<div class="ik-panel hi-pop-list ' + cls2 + '" role="group" aria-label="' + esc(label) + '"><b class="hi-pop-h">' + esc(label) + '</b>' + body + '</div></div>';

/** The bar's skeleton (built once). `slotHtml(i)` is action-bar.js's slot; `prepDoor` its door to Hunt Prep. */
export function ironBarHtml(ctx, { slotHtml, prepDoor }) {
  hudSheet(ctx.doc);
  const five = (from) => Array.from({ length: 5 }, (_, k) => slotHtml(from + k)).join('');
  const ticks = (from) => '<span class="hi-ticks" aria-hidden="true">' + Array.from({ length: 5 }, (_, k) => '<i data-tick="' + (from + k) + '"></i>').join('') + '</span>';
  const wing = (side, first, second, label) => '<div class="hi-wing is-' + side + '">' + ticks(second)
    + '<ol class="hb-slots is-two" aria-label="' + t('hud.second_row') + '">' + five(second) + '</ol><ol class="hb-slots" aria-label="' + label + '">' + five(first) + '</ol></div>';
  const vital = (k, name) => '<button type="button" class="hi-vital is-' + k + '" data-hs-act="hi-pct" title="' + name + '"><i aria-hidden="true"></i><span data-v="' + k + '"></span></button>';
  const railL = popHtml('target', t('widgets.target'), targetButtonsHtml()) + popHtml('stance', t('prep.stance'), stanceButtonsHtml(), 'stance');
  const railR = popHtml('preset', t('widgets.setup'), '<span class="hb-set" data-coach-hook="preset">' + nameEditorHtml('set-rename', '', t('widgets.new_name_for_this_setup')) + '</span>' + prepDoor)
    + popHtml('move', t('hud.movement'), '<button type="button" class="hh-seg hb-chase" data-opt="chase" data-hs-act="opt" data-tip-for="chase" aria-pressed="false">' + t('widgets.chase') + '</button>'
      + '<span class="hb-dist" data-hs-act="tip" data-tip-for="distance"><span class="hb-label">' + t('widgets.distance') + '</span>' + distanceHtml() + '</span>', 'distance')
    + popHtml('more', t('widgets.more_fight_settings'), firstTargetHtml() + goldReserveHtml(t('hud.ir_gold_reserve')) + effectsDoorHtml(), '', 'is-wide')
    + cellHtml('down', 'hi-fold', 'hb.controls', t('hud.hide_controls'));
  return '<section class="hb-bar hi-bar ik-win ik" role="group" aria-label="' + t('widgets.action_bar') + '">' + IK.fire()
    + '<span class="hi-trail" aria-hidden="true"><i class="is-cold"></i><i class="is-hot"></i><i class="is-wave"></i></span>'
    + '<div class="hb-plaque hi-controls" role="group" aria-label="' + t('widgets.fight_settings') + '"><div class="hi-rail is-l">' + railL + '</div><div class="hi-rail is-r">' + railR + '</div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>'
    + '<div class="hi-row">' + bayHtml('l') + wing('l', 0, 10, t('widgets.slots_1_to_5_and_11_to_15_slot_1_tried'))
    + '<div class="hi-core">' + medalHtml() + vital('hp', t('hud.hp')) + vital('mana', t('hud.mana'))
    + '<span class="hi-keeper" data-coach-hook="fight-settings">' + cellHtml('up', 'hi-fold', 'hb.second', t('hud.second_row')) + cellHtml('ctl', 'hi-fold', 'hb.controls', t('hud.controls')) + '</span></div>'
    + wing('r', 5, 15, t('widgets.slots_6_to_10_and_16_to_20')) + bayHtml('r') + '</div>'
    + '<div class="hb-tip" role="tooltip"></div><div class="ik-panel hi-town">' + staminaRowHtml() + '</div>'
    + '<div class="hb-drop" role="menu" aria-label="' + t('widgets.drop_the_action') + '"><b class="hb-drop-t"></b>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="swap"></button>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="insert">' + t('widgets.insert_here') + '</button>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="cancel">' + t('controls.cancel') + '</button></div></section>';
}

/**
 * What the hero uses of one supply now: { id, n, price, sheaf, low, text } or null (nothing of it). n is what the hero carries (null: it never runs out), sheaf the shots one price buys,
 * price the store's when nothing is carried and the store stands behind it. Pure over the server's sections.
 */
export function supplyOf(kind, cs, carriedBag = null) {
  if (kind === 'charm') return null;   // no charm exists yet; its socket stays empty (vitals-hub.js)
  const set = settingsOf(cs), bag = carriedBag || carriedNow(cs);
  if (kind === 'ammo') {
    /* what a hero whose weapon shoots will shoot when no condition holds, as the switch-off bar's Ammo socket reads it (vitals-hub.js patchAmmo) */
    if (!set || !shootsItem(set.role, { slot: 'ammo', reqSkill: 'ranged' })) return null;
    const shot = mainShot(shotPlan(set, /** @type {{ ammo?: string }} */ (equipmentOf(cs) || {}).ammo || null, bag, skillsOf(cs)));
    if (!shot) return null;
    if (!shot.free && !(shot.n > 0)) return { id: shot.store.id, n: null, price: shot.store.price, sheaf: sheafOfStore(shot.store), low: false, text: itemName(shot.store.id) };
    return { id: shot.id, n: shot.free ? null : shot.n, price: null, low: !shot.free && !shot.store && shot.n <= LOW, text: itemName(shot.id) };
  }
  const own = foodOf(huntBagOf(cs) ? bag : foodStockOf(bag, bankOf(cs), set), set, kind);
  const store = storeFoodOf(set, kind === 'food' ? 'heal' : 'mana');
  if (own.n > 0) return { id: own.top, n: own.n, price: null, low: !store && own.n <= LOW, text: itemName(own.top) };
  if (store) return { id: store.id, n: null, price: store.price, low: false, text: itemName(store.id) };
  return null;
}

/* The slot a supply stands for: the first working slot that names it, else the first of its kind, else the next empty one. */
function slotOfSupply(cs, kind, id) {
  const set = settingsOf(cs);
  if (!set) return 0;
  const named = set.slots.findIndex((s) => !s.empty && (s.action.id === id || s.action.store === id));
  if (named >= 0) return named;
  const free = set.slots.findIndex((s) => s.empty);
  return free >= 0 ? free : 0;
}

function patchSupplies(el, ctx) {
  const cs = ctx.character, bag = carriedNow(cs);
  for (const b of el.querySelectorAll('.hi-sup')) {
    const kind = b.getAttribute('data-kind'), s = supplyOf(kind, cs, bag);
    const id = s ? s.id : '';
    cls(b, 'is-empty', !s);
    cls(b, 'is-low', !!s && s.low);
    cls(b, 'is-store', !!s && s.price !== null);
    if (b.getAttribute('data-item') !== id) { attr(b, 'data-item', id); b.querySelector('.hi-sup-ico').innerHTML = s ? itemIconHtml(ctx.glyphs, s.id) : ''; }
    text(b.querySelector('.hi-sup-n'), !s ? '' : s.price !== null ? whole(s.price) : s.n === null ? '∞' : whole(s.n));
    const name = KIND_NAME[kind];
    const says = !s ? t('hud.supply_none', { kind: name }) : s.sheaf ? t('hud.ir_ammo_store', { item: s.text, n: s.sheaf, price: gold(s.price) }) : s.price !== null ? t('hud.supply_store', { item: s.text, price: gold(s.price) }) : s.n === null ? t('hud.ir_unlimited', { item: s.text }) : t('hud.supply_carried', { item: s.text, n: whole(s.n) });
    attr(b, 'title', says);
    attr(b, 'aria-label', s ? name + ': ' + says : says);
  }
}

function patchControlsRail(el, ctx) {
  const cs = ctx.character, s = settingsOf(cs), follow = followOf(cs);
  const word = (id, v) => text(el.querySelector('.hi-pop.is-' + id).firstElementChild, v);
  const mode = s ? follow.shown(s.targetMode) : null;
  const set = s && s.presets.find((p) => p.preset === s.preset);
  word('target', !s ? '–' : mode === 'follow' ? follow.words : (TARGET_MODES[mode] || { label: '–' }).label);
  word('stance', s && HUNT_STANCES[s.stance] ? HUNT_STANCES[s.stance].label : '–');
  word('preset', set ? set.name : s ? t('widgets.set', { preset: s.preset + 1 }) : '–');
  word('move', !s ? '–' : s.chase ? t('widgets.chase') : t('hud.keep_distance', { n: s.distance }));
  word('more', t('hud.more'));
}

/** Patch everything the iron bar draws beside its slots. `slots` are the bar's twenty; `cooling(i)` says a slot's action was just used. */
export function patchIronBar(el, ctx, slots) {
  const cs = ctx.character, bar = el.querySelector('.hi-bar');
  const v = vitalsNow(cs, heroVitalsOf(cs));   // display only (../hud-predict.js)
  const h = huntOf(cs), hero = h && !h.ended ? h.hero : null, pct = foldOpen(cs, 'hb.pct');
  const xp = v.xpPct === null || v.xpPct === undefined ? null : Math.max(0, Math.min(1, v.xpPct));
  const hp = share(v.hp, v.hpMax), mana = share(v.mana, v.manaMax);
  patchMedal(el.querySelector('.hi-medal'), bar, cs, { hp, mana, xp, level: v.level }, ctx.now());
  attr(bar, 'style', '--hi-heat:' + Math.round((xp || 0) * 50) / 50);
  cls(bar, 'is-idle', !hero);   // home from a hunt: Stamina stands here, not in the Analyzer
  const says = (cur, max, f) => (!Number.isFinite(cur) || !Number.isFinite(max) ? '–' : pct ? Math.round(f * 100) + '%' : whole(cur) + ' / ' + whole(max));
  text(el.querySelector('[data-v="hp"]'), says(v.hp, v.hpMax, hp));
  text(el.querySelector('[data-v="mana"]'), says(v.mana, v.manaMax, mana));
  const rate = (r) => (Number.isFinite(r) && r > 0 ? ' · +' + (r >= 5 ? Math.round(r) : dec(r.toFixed(1))) + '/s' : '');
  attr(el.querySelector('.hi-vital.is-hp'), 'title', t('hud.hp') + rate(hero && hero.hpPerS));
  attr(el.querySelector('.hi-vital.is-mana'), 'title', t('hud.mana') + rate(hero && hero.manaPerS));
  const stam = staminaOf(cs);
  attr(el.querySelector('.hi-medal'), 'title', v.level === null ? t('hud.level') : xp === null ? t('hud.level') + ' ' + v.level : t('hud.level_to_next', { level: v.level, pct: Math.floor(xp * 100), next: v.level + 1 }));
  cls(bar, 'is-spent', !!stam && stam.shownMs === 0);
  const two = foldOpen(cs, 'hb.second'), ctl = foldOpen(cs, 'hb.controls');
  cls(bar, 'has-two', two);
  cls(bar, 'has-controls', ctl);
  const up = el.querySelector('.hi-keeper .hi-cell[data-x="hb.second"]');
  cls(up, 'is-down', two); cls(up, 'is-up', !two);
  attr(up, 'aria-pressed', String(two));
  attr(el.querySelector('.hi-keeper .hi-cell[data-x="hb.controls"]'), 'aria-pressed', String(ctl));
  for (const k of el.querySelectorAll('[data-tick]')) {
    const i = Number(k.getAttribute('data-tick')), s = slots[i];
    cls(k, 'is-on', !!s && !s.empty);
    cls(k, 'is-used', el.querySelector('.hb-slot[data-slot="' + i + '"]').classList.contains('is-cooling'));
  }
  patchSupplies(el, ctx);
  patchControlsRail(el, ctx);
  /* the rail's presses stand once the hero's settings section has come (hidden before it, never an off press with no reason: tests/say-why.mjs SW-2) */
  for (const p of el.querySelectorAll('.hi-pop')) prop(p, 'hidden', !settingsOf(cs));
}

/** Close the open pop-up, if any. */
export function closePop(el) {
  const off = OPEN.get(el);
  if (off) off();
  OPEN.delete(el);
}

function openPop(ctx, el, id) {
  const was = el.querySelector('.hi-pop.is-open');
  closePop(el);
  const pop = POPS.includes(id) ? el.querySelector('.hi-pop.is-' + id) : null;
  if (!pop || pop === was) return;
  const go = pop.querySelector('.hi-pop-go'), doc = ctx.doc;
  cls(pop, 'is-open', true);
  attr(go, 'aria-expanded', 'true');
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePop(el); go.focus(); } };
  const onDown = (e) => { if (!pop.contains(e.target)) closePop(el); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onDown, true);
  OPEN.set(el, () => {
    doc.removeEventListener('keydown', onKey, true);
    doc.removeEventListener('pointerdown', onDown, true);
    cls(pop, 'is-open', false);
    attr(go, 'aria-expanded', 'false');
  });
}

/** The iron bar's own presses. True when the press was one of them. */
export function actIronBar(ctx, el, action, ev, hit, { repaint, openOn }) {
  if (!action.startsWith('hi-')) return false;
  if (ev.type !== 'click') return true;
  const cs = ctx.character;
  if (action === 'hi-pop') openPop(ctx, el, hit.getAttribute('data-x'));
  if (action === 'hi-pct') { setFold(cs, 'hb.pct', !foldOpen(cs, 'hb.pct')); repaint(); }
  if (action === 'hi-fold') {
    const key = hit.getAttribute('data-x');
    closePop(el);
    setFold(cs, key, !foldOpen(cs, key));
    repaint();
    if (typeof ctx.place === 'function') ctx.place();   // the panels over the bar stand clear of its new height
  }
  if (action === 'hi-supply') {
    const kind = hit.getAttribute('data-kind');
    if (kind === 'charm') return true;
    if (kind === 'ammo') ctx.show('inventory');
    else openOn(ctx, slotOfSupply(cs, kind, hit.getAttribute('data-item')));
  }
  return true;
}
