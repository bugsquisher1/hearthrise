// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/action-bar.js — THE ACTION BAR AT THE BOTTOM (Tyler's spec, 2026-10-18).
//
// Hunts are idle (Tyler 10-16): the bar is CONFIGURATION, never a cast button.
//   hub      the vitals hub at the centre (vitals-hub.js): the level medallion,
//            HP and mana arcs round it, their readouts, stamina, Food and Charm
//   slots    2 rows x 10 square slots, slot order = priority, split round the
//            hub as the sim splits them: 1-5 and 11-15 on its left, 6-10 and
//            16-20 on its right (slot 1 fires first, conditions.js pickSlot). A filled
//            slot: the action's icon, its small slot number, ONE count badge
//            (what the bag holds of it, from the server), a diagonal strike when
//            the server marks it unusable or it has nothing left and no store
//            behind it, a dim icon, a glyph and "2+" when its condition wants more
//            monsters or heroes (slot-waits.js), a "!" when an earlier slot always wins
//            (action-facts.js conflictsOf). An empty slot shows only a "+". A press (or the "+")
//            opens Configure action, centred; dragging a slot onto another moves
//            it there (ONE intent, the whole bar restated); a bag stack dropped
//            on a slot puts it there (src/shell/bar-assign.js)
//   tooltip  hover, focus or a long press: a short summary, a subset of Configure
//            action's facts (action-facts.js hoverLines): why it waits, the cost
//            line, its numbers, cooldown, When line and any conflict
//   panel    the fight panel on the bar's right, always in view (Tyler 10-19,
//            10-25): the setup in use (a setup owns this bar; its Hunt prep
//            door switches it, designer ruling 2026-10-22), target, stance, chase and
//            distance; its sliders fold out the gold to keep (gold_floor), and
//            on a phone the target too. Each control is ONE intent
//            (settings-intent.js), shown from the server only once it confirms
// Shown in town too (Tyler 10-18: set it up before leaving). Every value is
// the server's; the bar changes only when the re-read envelope says so.
// ════════════════════════════════════════════════════════════════════════
import { BAR_SLOTS } from '../../data/hunt-hud.js';
import { ABILITIES } from '../../data/abilities.js';
import { STRIKES } from '../../core/hunt/help.js';
import { huntOf, settingsOf, slotStock, wireSlot } from '../../session/hunt-sections.js';
import { text, cls, attr, element, keyedChild, prop, style } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { glyphSvg, keyLabel } from '../launcher.js';
import { keyOf } from '../key-map.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { actionIconHtml } from './bits.js';
import { hubHtml, patchHub, spendable } from './vitals-hub.js';
import { staminaBuyHtml, patchStaminaBuy, actStaminaBuy } from './stamina-buy.js';
import { openSlot, sendPlan, movePlan, swapPlan, insertPlan, serverBar, answerWithin, settingsInHunt } from '../bar-draft.js';
import { actionName, carried, hoverLines, conflictsOf, lastCast, noteCast } from '../action-facts.js';
import { whyFacts, slotWhy } from '../slot-waits.js';
import { suppliesSince, carriedNow, stockNow } from '../hud-predict.js';
import { resetConfigureView } from '../windows/configure-action-door.js';
import { assignToBar, barKind } from '../bar-assign.js';
import { DRAG_TYPE } from '../drag-types.js';
import { refusalWords } from '../intent-words.js';
import { targetOptionsHtml, stanceButtonsHtml, distanceHtml, goldReserveHtml, effectsDoorHtml, patchControls, sendOption } from './settings-intent.js';
import { ATTACK_KINDS } from '../../data/condition-metrics.js';
import { nameEditorHtml, openNameEditor, nameKey, tipName } from '../inline-name.js';
import { renameActionSet } from '../../session/preset-intents.js';
import { fightTipEvent, patchFightTip, hideFightTip, noHover } from './fight-tips.js';
import { firstTargetHtml, patchFirstTarget, sendFirstTarget } from './first-target.js';
import { ironHud, drawnHud } from './iron-door.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';

const SLOTS = BAR_SLOTS.rows * BAR_SLOTS.cols;
const SLOT_DRAG = 'application/x-hr-bar-slot';
const LONG_PRESS_MS = 450;
const KINDS = new Set(Object.keys(ATTACK_KINDS));
const TAP_READ_MS = 8000;      // an ability tapped in a hunt is read this long, then its tooltip goes
const PRESS = new WeakMap();   // the bar element -> { timer, held, touch, stood (its tooltip was up when the finger came down), off }
const DROP = new WeakMap();    // the bar element -> { from, to, off } while the drop menu is open
const PANEL = new WeakMap();   // the bar element -> the open sheet's listener cleanup (phone)
const CASTS = new WeakMap();   // the CharacterSession -> its cast clocks (action-facts.js noteCast)
const RENAMING = new WeakSet(); // the bar elements whose set rename is with the server (its name control stays off)

/* THE COOLDOWN EMBER (the sim's, Tyler 10-19): when the server's timeline plays the viewed hero's
   `cast` of an ability, its slot cools for that ability's catalogue cooldown (cdMs, the clock the
   engine runs): a veil over the slot, an ember rising from the bottom as the cooldown runs out, and
   the seconds left. Played in step with the scene (timeline.subscribe), from server events only.
   ONE WATCHER PER CHARACTER, for its session's life: the timeline outlives every bar drawn over it, so a watcher made
   per bar (holding its ctx, and through it the whole shell) kept each pane a hop left behind (old-laptop player 10-31:
   ~1,080 nodes and 35 listeners a hop, never freed; tests/perf-budget.mjs PB-LEAK). */
function watchCasts(ctx) {
  const cs = ctx.character;
  const w = cs ? CASTS.get(cs) : null;
  if (w) return w;
  const out = { at: new Map(), struck: new Map() };
  const tl = cs && cs.timeline;
  if (tl && typeof tl.subscribe === 'function') tl.subscribe((ev) => {
    const h = huntOf(cs);
    if (h && ev) noteCast(out, ev, h.hero.unit, () => { const c = typeof tl.clientAt === 'function' ? tl.clientAt(ev.atMs) : null; return Number.isFinite(c) ? c : performance.now(); });   // never ctx.now: it is a closure of the shell's own scope, and keeps the whole HUD
  });
  if (cs) CASTS.set(cs, out);
  return out;
}

function patchCooldown(li, s, casts, now) {
  const [id, t0] = !s.empty && s.action.type === 'ability' ? lastCast(s.action.id, casts.at) : [null, undefined], r = ABILITIES[id];
  const left = r && Number.isFinite(t0) ? r.cdMs - (now - t0) : 0;
  const on = left > 0;
  cls(li, 'is-cooling', on);
  if (!on) return;
  li.querySelector('.hb-cd-ember').style.height = (Math.round((1 - left / r.cdMs) * 1000) / 10) + '%';
  text(li.querySelector('.hb-cd-s'), left < 10000 ? dec((left / 1000).toFixed(1)) : String(Math.ceil(left / 1000)));
}

function slotHtml(i) {
  return '<li class="hb-slot is-empty" data-slot="' + i + '" data-hs-act="slot" role="button" tabindex="0" aria-label="' + t('widgets.slot', { i: i + 1 }) + '">'
    + '<span class="hb-slot-ico"></span><small class="hb-n">' + (i + 1) + '</small><small class="hb-count"></small><b class="hb-warn" aria-hidden="true">!</b>'
    + '<span class="hb-why" aria-hidden="true"></span><small class="hb-cap" aria-hidden="true"><span class="hb-cap-wide"></span><span class="hb-cap-short"></span></small><span class="hb-plus" aria-hidden="true"></span>'
    + '<span class="hb-cd" aria-hidden="true"><i class="hb-cd-ember"></i><b class="hb-cd-s"></b></span></li>';
}

/* THE DOOR TO HUNT PREP (Tyler 2026-11-17: "how do i access the hunt prep"; its icon left the top bar on 11-16). Beside the setup's
   name, drawn from the window's own row (shell-windows.js): its glyph, its name and its key, so it never reads as a confirm tick; the
   bar's tooltip says its name, its key and what it is for (fight-tips.js). */
const PREP = SHELL_WINDOWS.find((w) => w.id === 'hunt-prep');
const prepName = (name) => { const key = keyLabel(keyOf(PREP)); return name + (key ? ' (' + key + ')' : ''); };
/* `iron`: the new interface's window is Loadouts (../windows/hunt-prep/loadouts.js) */
function prepDoorHtml(g, iron = false) {
  return '<button type="button" class="hh-tool hb-prep" data-hs-act="setups" data-tip-for="' + (iron ? 'loadouts' : 'prep') + '" aria-label="' + esc(prepName(iron ? t('windows.loadouts') : PREP.label)) + '"'
    + '>' + (iron ? esc(t('windows.loadouts')) : glyphSvg(g, PREP.glyph)) + '</button>';
}

/** The skeleton (built once). */
export function renderActionBar(ctx) {
  const g = ctx.glyphs;
  const hud = ironHud(ctx.doc);
  if (hud) return hud.ironBarHtml(ctx, { prepDoor: prepDoorHtml(g, true) });   // ?ui=iron: the approved HUD's bar over the same slots
  /* Each row of ten splits round the hub: its first half on the left, its second on the right. */
  const half = BAR_SLOTS.cols / 2;
  const side = (right) => {
    let h = '';
    for (let r = 0; r < BAR_SLOTS.rows; r++) for (let c = 0; c < half; c++) h += slotHtml(r * BAR_SLOTS.cols + c + (right ? half : 0));
    return h;
  };
  /* The hub comes first and the slots after it in the markup: a desktop orders them slots | hub | slots (hunt.css),
     a phone keeps the hub at the bar's left and runs the twenty slots as one block of two rows (its own bar). */
  return '<div class="hb-bar" role="group" aria-label="' + t('widgets.action_bar') + '">'
    + hubHtml(g)
    + '<div class="hb-grid">'
    + '<ol class="hb-slots" aria-label="' + t('widgets.slots_1_to_5_and_11_to_15_slot_1_tried') + '">' + side(false) + '</ol>'
    + '<ol class="hb-slots" aria-label="' + t('widgets.slots_6_to_10_and_16_to_20') + '">' + side(true) + '</ol></div>'
    + '<button type="button" class="hb-page" data-hs-act="slot-page" aria-label="' + t('widgets.more_slots') + '" hidden></button>'
    /* THE FIGHT PANEL (Tyler 10-19 and 10-25: "Not having it there is dangerous for the player"): the setup, its
       target, stance, chase and distance sit ON the bar's right, always in view; each control is ONE intent and
       stays off until the server answers (settings-intent.js). The sliders open what does not fit: the gold to
       keep on a desktop, the target too on a phone (hunt.css). */
    + '<div class="hb-plaque" role="group" aria-label="' + t('widgets.fight_settings') + '" data-coach-hook="fight-settings">'
    /* The set's name renames in place (inline-name.js; ONE hr_action_set_rename, ruling C4). */
    + '<div class="hb-pl-row is-set" data-hs-act="tip" data-tip-for="setup"><span class="hb-label">' + t('widgets.setup') + '</span><span class="hb-set" data-coach-hook="preset">' + nameEditorHtml('set-rename', '', t('widgets.new_name_for_this_setup')) + '</span>'
    + prepDoorHtml(g)
    + '<button type="button" class="hh-tool hb-more" data-hs-act="panel" data-tip-for="more" aria-expanded="false" aria-label="' + t('widgets.more_fight_settings') + '">' + glyphSvg(g, 'uiSettings') + '</button></div>'
    + '<div class="hb-pl-more" role="group" aria-label="' + t('widgets.more_fight_settings') + '">'
    + '<label class="hb-pl-row is-target" data-hs-act="tip" data-tip-for="target"><span class="hb-label">' + t('widgets.target') + '</span><select class="hh-select" data-opt="target_mode" data-hs-act="opt" aria-label="' + t('widgets.target') + '">' + targetOptionsHtml() + '</select></label>'
    /* a phone keeps the target in this sheet, where the line has room to stand */
    + '<p class="hb-pl-note is-target">' + t('bar.tip_target_line') + '</p>'
    + '<div class="hb-pl-fold"><div class="hb-pl-head"><b>' + t('widgets.more_fight_settings') + '</b><button type="button" class="hh-tool" data-hs-act="panel" aria-label="' + t('controls.close') + '">×</button></div>'
    /* THE FIRST TARGET (first-target.js): the monster the hero goes for first on this ground, before the Target order */
    + firstTargetHtml()
    + goldReserveHtml()
    + effectsDoorHtml() + '</div></div>'
    + '<div class="hb-pl-row is-stance">' + stanceButtonsHtml('hb-stance') + '</div>'
    + '<div class="hb-pl-row is-move"><button type="button" class="hh-seg hb-chase" data-opt="chase" data-hs-act="opt" data-tip-for="chase" aria-pressed="false" data-coach-hook="chase">' + t('widgets.chase') + '</button>'
    + '<span class="hb-dist" data-hs-act="tip" data-tip-for="distance" data-coach-hook="distance"><span class="hb-label">' + t('widgets.distance') + '</span>' + distanceHtml() + '</span></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>'
    + '<div class="hb-tip" role="tooltip"></div>' + staminaBuyHtml()
    + '<div class="hb-drop" role="menu" aria-label="' + t('widgets.drop_the_action') + '"><b class="hb-drop-t"></b>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="swap"></button>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="insert">' + t('widgets.insert_here') + '</button>'
    + '<button type="button" class="hh-tool" role="menuitem" data-hs-act="drop" data-x="cancel">' + t('controls.cancel') + '</button></div>'
    + '</div>';
}

function patchSlot(li, s, w, ctx, bag, used, conflict, why) {
  const key = s.empty ? '' : s.action.type + ':' + s.action.id;
  if (li.getAttribute('data-item') !== key) {
    attr(li, 'data-item', key);
    /* The slot keeps the icon node of each action it has shown: a slot the server empties for one
       envelope and fills again shows the same <img>, never a new image request. */
    keyedChild(li.querySelector('.hb-slot-ico'), key, () => element(ctx.doc, actionIconHtml(ctx.glyphs, s.action)));
    attr(li, 'draggable', s.empty ? null : 'true');
  }
  /* The count: the server's own count of what the slot spends (slotStock: its one item, or the hero's own version of a Shop food); the loaded
     ammo's is the bag's. Either less the uses the screen has played since that save (../hud-predict.js; display only). */
  const own = s.empty || KINDS.has(s.action.id) ? null : slotStock(s);
  const n = s.empty || s.action.type === 'ability' ? null : own ? stockNow(own.n, used, own.id) : carried(s.action, bag);
  /* WHY it cannot fire (slot-waits.js slotWhy): struck when the server would not fire it, a glyph either way. A `rest` reason
     is words only: the slot looks as it always does (a food slot at full health is not broken). */
  const seen = why && !why.rest ? why : null;
  cls(li, 'is-empty', s.empty);
  cls(li, 'is-off', !!seen && seen.strike);
  cls(li, 'is-wait', !!seen && !seen.strike);
  cls(li, 'is-blocked', !!conflict);
  const g = li.querySelector('.hb-why');
  if (g.getAttribute('data-for') !== (seen ? seen.code : '')) { g.innerHTML = seen ? glyphSvg(ctx.glyphs, seen.glyph) : ''; attr(g, 'data-for', seen ? seen.code : ''); }
  /* A LOCK SAYS WHAT OPENS IT, on the slot ("Melee 5"; its level alone where the skill's name does not fit): the padlock named it to a screen
     reader only (the owner's first hour, 2026-12-18). */
  const cap = seen && seen.cap ? seen.cap : null;
  cls(li, 'has-cap', !!cap);
  text(li.querySelector('.hb-cap-wide'), cap ? (cap.skill.length <= 7 ? t('bar.row_need_level', cap) : t('bar.slot_need_level', cap)) : '');
  text(li.querySelector('.hb-cap-short'), cap ? t('bar.slot_need_level', cap) : '');
  text(li.querySelector('.hb-count'), n ? whole(n) : (seen && seen.need) || '');
  attr(li, 'aria-label', t('widgets.slot_2', { li: li.getAttribute('data-slot') * 1 + 1, actionName: s.empty ? t('widgets.empty_press_to_configure') : actionName(s.action) + (why ? ': ' + why.text : '') + (conflict ? t('widgets.never_fires') : '') }));
}

/* The bar's facts, the hero's stock as the screen plays it (../hud-predict.js: the saved bag less the uses played since; display only). */
function factsNow(cs) {
  const since = suppliesSince(cs);
  return { ...whyFacts(cs), bag: carriedNow(cs, since), used: since?.used };
}

/* The hover for slot i: a short read-only summary (Tyler 2026-11-08), the same facts Configure action shows (hoverLines). */
function tipHtml(i, ctx, tapped) {
  const set = settingsInHunt(ctx.character);
  const s = set && set.slots[i];
  if (!s || s.empty) return '<b>' + t('widgets.slot', { i: i + 1 }) + '</b><p>' + t('widgets.empty_press_to_set_a_spell_rune_or') + '</p>';
  const wires = Array.from({ length: SLOTS }, (_, k) => wireSlot(set.slots[k]));
  const facts = factsNow(ctx.character);
  const lines = hoverLines(wires[i], { bag: spendable(ctx.character, facts.bag, set), store: set.store, skills: facts.skills, set, worn: facts.worn }, slotWhy(s, facts), conflictsOf(wires, set).get(i));
  return '<b>' + esc(actionName(s.action)) + '</b><small class="hb-tip-n">' + t('widgets.slot', { i: i + 1 }) + '</small>'
    + lines.map((l) => (l.cls === 'is-setup' ? '<hr>' : '') + '<p' + (l.cls ? ' class="' + l.cls + '"' : '') + '>' + esc(l.text) + '</p>').join('')
    + (tapped ? '<p class="is-warn is-tap">' + esc(t('widgets.tap_again')) + '</p>' : '');
}

/* THE SLOTS' PAGE PRESS (phone playtest 2026-10-31: at 667 px slots 5-10 and 15-20 read as gone, a swipe nobody tries): on
   a phone too narrow for ten columns a gold press beside the slots brings the rest on screen and back. Measured, never a
   width in this file; the desktop's grid has no box of its own (hunt.css) and measures nothing to page. */
const PAGED = new WeakSet();
function atEnd(grid) { return grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1; }
/** What to hide at the left and right of a row of columns, `at` px along and `room` px wide, so that none stands cut: [left, right]. Pure. */
export const wholeColumns = (at, room, pitch, width) => {
  const first = Math.ceil((at - 1) / pitch) * pitch, last = Math.floor((at + room - width + 1) / pitch) * pitch + width;
  return last > first ? [Math.max(0, Math.round(first - at)), Math.max(0, Math.round(at + room - last))] : [0, 0];
};
function watchPage(el) {
  if (PAGED.has(el)) return;
  PAGED.add(el);
  const win = el.ownerDocument && el.ownerDocument.defaultView;
  if (!win) return;
  const grid = el.querySelector('.hb-grid'), press = el.querySelector('.hb-page');
  const sync = () => {
    const over = grid.scrollWidth > grid.clientWidth + 1;
    prop(press, 'hidden', !over);
    cls(press, 'is-back', over && atEnd(grid));
    attr(press, 'aria-label', over && atEnd(grid) ? t('widgets.back_to_slot_1') : t('widgets.more_slots'));
    /* whole slots only: a slice of the next one read as a bar cut off (reviews, 2026-12-31) */
    const [a, b] = grid.querySelectorAll('.hb-slot'), cut = over && b ? wholeColumns(grid.scrollLeft, grid.clientWidth, b.offsetLeft - a.offsetLeft, a.offsetWidth) : null;
    style(grid, 'clip-path', cut ? 'inset(0 ' + cut[1] + 'px 0 ' + cut[0] + 'px)' : '');
  };
  new win.ResizeObserver(sync).observe(grid);
  grid.addEventListener('scroll', sync, { passive: true });
}
function pageSlots(el) {
  const grid = el.querySelector('.hb-grid');
  grid.scrollLeft = atEnd(grid) ? 0 : grid.scrollWidth;
}

/* What the open tip shows, by tip: re-read on every display tick, written only when it says something new (it was rebuilt four times a second: panel 10-31). */
const TIP_SAYS = new WeakMap();
function showTip(el, li, ctx) {
  const press = PRESS.get(el);
  const tip = el.querySelector('.hb-tip');
  const i = Number(li.getAttribute('data-slot'));
  hideFightTip(el);
  const says = tipHtml(i, ctx, !!press && !!press.off);
  if (TIP_SAYS.get(tip) !== says || tip.getAttribute('data-for') === null) { TIP_SAYS.set(tip, says); tip.innerHTML = says; }
  attr(tip, 'data-for', String(i));
  cls(tip, 'is-on', true);
  /* Its own width (wider on a phone, hunt.css), centred on the slot and kept inside the bar. */
  const bar = el.querySelector('.hb-bar').getBoundingClientRect(), r = li.getBoundingClientRect(), w = tip.offsetWidth;
  style(tip, 'left', Math.round(Math.max(0, Math.min(bar.width - w, r.left - bar.left + r.width / 2 - w / 2))) + 'px');
}
/* A FINGER'S FIRST TAP ON AN ABILITY IN A HUNT READS IT (review 2026-12-29: two players tapped one to use it and its settings opened over the fight): the tooltip says
   how it is used and that a second tap changes it. It goes by itself, or with a press anywhere else. */
function readTap(ctx, el, li, press) {
  const doc = ctx.doc, onDown = (e) => { if (!li.contains(e.target)) hideTip(el); }, timer = setTimeout(() => hideTip(el), TAP_READ_MS);
  hideTip(el);
  doc.addEventListener('pointerdown', onDown, true);
  press.off = () => { clearTimeout(timer); doc.removeEventListener('pointerdown', onDown, true); press.off = null; };
  showTip(el, li, ctx);
}
function hideTip(el) { const press = PRESS.get(el); if (press && press.off) press.off(); const tip = el.querySelector('.hb-tip'); cls(tip, 'is-on', false); attr(tip, 'data-for', null); }

renderActionBar.patch = function patchActionBar(el, ctx) {
  const cs = ctx.character;
  const h = huntOf(cs);
  const s = settingsOf(cs);
  cls(el.querySelector('.hb-bar'), 'is-town', !h);
  const iron = el.querySelector('.hi-bar') ? drawnHud() : null;
  if (!iron) { watchPage(el); patchHub(el, ctx); }
  if (iron) iron.patchStaminaRow(el, ctx); else patchStaminaBuy(el, ctx);
  const slots = s ? Array.from({ length: SLOTS }, (_, i) => s.slots[i] || { empty: true }) : [];
  const wires = slots.map((x) => wireSlot(x));
  const conflicts = s ? conflictsOf(wires, s) : new Map();
  const casts = watchCasts(ctx);
  const now = ctx.now();
  /* Read once for the whole bar; each slot's reason comes from these (slot-waits.js). */
  const facts = factsNow(cs);
  /* A CALM BAR (Tyler's bar ruling, lane/ux-reveal): empty slots are quiet, and only the NEXT empty one (the first in priority order)
     shows a soft '+'. Every empty slot still shows its '+' under the pointer or the focus (hunt.css .hb-slot.is-next). */
  const next = slots.findIndex((x) => !x || x.empty);
  if (!iron) for (const li of el.querySelectorAll('.hb-slot')) {
    const i = Number(li.getAttribute('data-slot'));
    const sl = slots[i] || { empty: true };
    patchSlot(li, sl, wires[i], ctx, facts.bag, facts.used, conflicts.get(i), slotWhy(sl, facts));
    cls(li, 'is-next', i === next);
    patchCooldown(li, sl, casts, now);
  }
  if (iron) iron.patchIronBar(el, ctx, { slots, conflicts, facts, casts, now, repaint: () => renderActionBar.patch(el, ctx) });
  const set = s && s.presets.find((p) => p.preset === s.preset);
  const nm = el.querySelector('.hb-set');
  const setName = set && iron ? iron.loadoutName(set.name) : set ? set.name : '';   // one nobody named is Loadout 1 in its menu too, as on the press that opens it (played through 2026-12-24)
  text(nm.querySelector('.hs-name-t'), set ? setName : s ? t('widgets.set', { preset: s.preset + 1 }) : '–');
  if (set) tipName(nm, setName);   // a long name is cut on the bar
  for (const c of nm.querySelectorAll('button, input')) prop(c, 'disabled', !s || RENAMING.has(el));
  patchControls(el.querySelector('.hb-plaque'), cs);
  patchFirstTarget(el.querySelector('.hb-plaque'), ctx);
  attr(el.querySelector('.hb-prep'), 'aria-label', prepName(iron ? t('windows.loadouts') : PREP.label));
  patchFightTip(el, ctx);
  const tip = iron ? null : el.querySelector('.hb-tip.is-on:not(.is-fight)');
  if (tip) { const li = el.querySelector('.hb-slot[data-slot="' + tip.getAttribute('data-for') + '"]'); if (li) showTip(el, li, ctx); }
};

renderActionBar.events = Object.freeze(['dragstart', 'dragover', 'dragleave', 'drop', 'dragend', 'mouseover', 'mouseout', 'pointerdown', 'pointerup', 'pointercancel', 'keydown', 'focusin', 'focusout']);

/* A bag stack or another slot dropped on a slot: one bar intent; the bar changes when the server's does. */
function dropOnSlot(ctx, el, ev, hit) {
  const types = Array.from((ev.dataTransfer && ev.dataTransfer.types) || []);
  const fromSlot = types.includes(SLOT_DRAG);
  if (!fromSlot && !types.includes(DRAG_TYPE)) return false;
  if (ev.type === 'dragleave') { cls(hit, 'is-drop', false); return false; }
  ev.preventDefault();
  cls(hit, 'is-drop', ev.type === 'dragover');
  if (ev.type !== 'drop') return true;
  const to = Number(hit.getAttribute('data-slot')), iron = hit.closest('.hi-bar') ? drawnHud() : null;
  const msg = el.querySelector('.hb-plaque .hh-intent-msg');
  const repaint = () => renderActionBar.patch(el, ctx);
  if (fromSlot) {
    const from = Number(ev.dataTransfer.getData(SLOT_DRAG));
    const bar = serverBar(ctx.character);
    if (!bar || !bar[from]) return true;
    /* The new interface: one priority order through both groups. An empty cell is the last priority; an ability asks Swap or its priority. */
    if (iron) {
      const d = iron.dropAt(el, from, hit);
      if (!d || d.slot === from || !d.plan(bar)) return true;
      if (d.slot === null) runDrop(ctx, el, d.plan); else openDropMenu(ctx, el, hit, from, d.slot, bar, d);
      return true;
    }
    if (from === to) return true;
    /* Onto an empty slot it just moves; onto an action, the player chooses: swap or insert. */
    if (!bar[to]) runDrop(ctx, el, (b) => movePlan(b, from, to));
    else openDropMenu(ctx, el, hit, from, to, bar);
    return true;
  }
  const id = ev.dataTransfer.getData(DRAG_TYPE);
  if (!barKind(id)) { text(msg, refusalWords('not_for_bar')); return true; }
  text(msg, t('widgets.putting_it_on_the_bar'));
  answerWithin(() => assignToBar(ctx.character, id, iron ? undefined : to)).then((r) => { text(msg, r.ok ? '' : refusalWords(r.error)); repaint(); });
  return true;
}

/* One drop's intent; the status line says it is on its way and ALWAYS comes back: cleared on the server's
   answer, its words on a refusal, a plain line on the timeout (bar-draft.js answerWithin never rejects). */
function runDrop(ctx, el, plan) {
  const msg = el.querySelector('.hb-plaque .hh-intent-msg');
  text(msg, t('widgets.moving_it'));
  sendPlan(ctx.character, plan, () => renderActionBar.patch(el, ctx))
    .then((r) => { text(msg, r.ok ? '' : refusalWords(r.error)); renderActionBar.patch(el, ctx); });
}

/* THE FIGHT SETTINGS FOLD-OUT: the bar keeps the set's name and its buttons; the rest folds out above the bar's
   end on a desktop and slides out from the right on a phone (a sheet). Escape, its ×, the button again or a press
   outside it closes it. Display only: nothing is sent. */
function setPanel(ctx, el, open) {
  const plaque = el.querySelector('.hb-plaque');
  const off = PANEL.get(el);
  if (off) { off(); PANEL.delete(el); }
  cls(plaque, 'is-open', open);
  attr(plaque.querySelector('.hb-more'), 'aria-expanded', String(open));
  if (typeof ctx.place === 'function') ctx.place();   // a panel in its column ends above it while open (hud-room.js BAR_FOLD)
  if (!open) return;
  const doc = ctx.doc, sheet = plaque.querySelector('.hb-pl-more');
  /* The phone's sheet (position: fixed, hunt.css) sits inside the World like a window sheet (never over the top
     strip and its icons), and under the hunt bar (Leave hunt stays in reach), measured at each opening. The
     desktop fold-out is placed by the stylesheet alone. */
  const hud = el.closest('.hs-hud'), ht = hud && hud.querySelector('.ht-bar');
  const sheetMode = doc.defaultView.getComputedStyle(sheet).position === 'fixed';
  if (!sheetMode) { sheet.style.top = ''; sheet.style.bottom = ''; }
  if (hud && sheetMode) {
    const box = hud.getBoundingClientRect(), hb = ht && ht.getClientRects().length ? ht.getBoundingClientRect() : null;
    sheet.style.top = Math.round(Math.max(box.top, hb ? hb.bottom + 4 : box.top)) + 'px';
    sheet.style.bottom = Math.round(Math.max(0, doc.documentElement.clientHeight - box.bottom)) + 'px';
  }
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setPanel(ctx, el, false); } };
  const onDown = (e) => { if (!sheet.contains(e.target) && !plaque.querySelector('.hb-more').contains(e.target)) setPanel(ctx, el, false); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onDown, true);
  PANEL.set(el, () => { doc.removeEventListener('keydown', onKey, true); doc.removeEventListener('pointerdown', onDown, true); });
}

/* THE DROP MENU (Tyler 10-19): dropped onto an action, the dragged action's name, Swap with <target>,
   Insert here (it shifts the rest along) — off when there is no empty slot to shift into — and Cancel; on the new interface's bar (`prio`,
   iron-bar.js dropAt) the second press names the priority it gives, and always has room; Escape or a
   press anywhere else cancels. Nothing moves until the server confirms the one intent a choice sends. */
function openDropMenu(ctx, el, li, from, to, bar, prio = null) {
  closeDropMenu(el);
  const menu = el.querySelector('.hb-drop');
  text(menu.querySelector('.hb-drop-t'), actionName(bar[from].action));
  text(menu.querySelector('[data-x="swap"]'), t('widgets.swap_with', { action: actionName(bar[to].action) }));
  menu.querySelector('[data-x="insert"]').disabled = !prio && !insertPlan(bar, from, to);
  if (prio) text(menu.querySelector('[data-x="insert"]'), prio.says);
  const b = el.querySelector('.hb-bar').getBoundingClientRect(), r = li.getBoundingClientRect();
  cls(menu, 'is-on', true);
  menu.style.left = Math.round(Math.max(0, Math.min(b.width - menu.offsetWidth, r.left - b.left - 90))) + 'px';
  const doc = ctx.doc;
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDropMenu(el); } };
  const onDown = (e) => { if (!menu.contains(e.target)) closeDropMenu(el); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onDown, true);
  DROP.set(el, { from, to, insert: prio ? prio.plan : (b) => insertPlan(b, from, to), off: () => { doc.removeEventListener('keydown', onKey, true); doc.removeEventListener('pointerdown', onDown, true); } });
  menu.querySelector('[data-x="swap"]').focus();
}
function closeDropMenu(el) {
  const d = DROP.get(el);
  if (d) d.off();
  DROP.delete(el);
  cls(el.querySelector('.hb-drop'), 'is-on', false);
}

/* A key in the set's name field: Enter sends ONE rename of the set the bar shows (the server's preset) and the
   field closes; the plaque keeps the old name until the re-read carries the new one. Escape puts it back. */
function renameSet(ctx, el, ev, hit) {
  const k = nameKey(ev);
  if (!k) return false;
  const nm = el.querySelector('.hb-set'), name = hit.value.trim(), s = settingsOf(ctx.character);
  cls(nm, 'is-naming', false);
  hit.blur();
  if (k !== 'commit' || !s || !name || name === nm.querySelector('.hs-name-t').textContent) return true;
  const msg = el.querySelector('.hb-plaque .hh-intent-msg');
  RENAMING.add(el);
  text(msg, t('widgets.renaming'));
  renderActionBar.patch(el, ctx);
  answerWithin(() => renameActionSet(ctx.account, ctx.character, s.preset, name)).then((r) => {
    RENAMING.delete(el);
    /* refusalWords carries the timeout's words too (refusal-words.js): one reader for every answer. */
    text(msg, r.ok ? '' : refusalWords(r.error));
    renderActionBar.patch(el, ctx);
  });
  return true;
}

/* THE AMMO SOCKET'S PRESS (vitals-hub.js patchAmmo; Tyler 2026-12-20): the hero's ammo slot, the first ammo slot on the bar with no
   condition (the pick that fires when no rule holds), else any ammo slot, else the next empty slot opened as an ammo pick. */
function ammoSlotOf(s) {
  const at = (ok) => s.slots.findIndex((x) => x && !x.empty && x.action.type === 'attack_with_item' && ok(x));
  const plain = at((x) => !(x.conditions || []).length);
  if (plain >= 0) return plain;
  const any = at(() => true);
  if (any >= 0) return any;
  const e = Array.from({ length: SLOTS }, (_, i) => s.slots[i]).findIndex((x) => !x || x.empty);
  return e >= 0 ? e : null;
}

/** Configure Action made ready on `cs`'s ammunition, for the door that opens it next (an alert's Select Ammo, ./alerts.js); false with no slot for it. */
export function readyAmmo(cs) {
  const s = settingsOf(cs), i = s ? ammoSlotOf(s) : null;
  if (i !== null) readySlot(cs, i, 'ammo');
  return i !== null;
}

/** Configure Action made ready on the slot of `cs` that would hold an attack set to Enemy Attacking (an alert's Configure Action, ../back-row-watch.js):
    an empty one, else its first attack; false with neither. */
export function readyHelp(cs) {
  const s = settingsOf(cs), bar = s ? Array.from({ length: SLOTS }, (_, i) => s.slots[i]) : [];
  const free = bar.findIndex((x) => !x || x.empty), i = free >= 0 ? free : bar.findIndex((x) => x.action.type === 'ability' && STRIKES.includes((ABILITIES[x.action.id] || {}).target));
  if (i >= 0) readySlot(cs, i, 'spells');
  return i >= 0;
}

function readySlot(cs, i, kind, grp) {
  openSlot(cs, i, kind, grp);
  resetConfigureView(cs);
}

function openOn(ctx, i, kind, grp) {
  readySlot(ctx.character, i, kind, grp);
  ctx.show('configure-action');
  ctx.refresh('configure-action');
}

renderActionBar.act = function actActionBar(ctx, el, action, ev, hit) {
  if (fightTipEvent(el, ctx, ev, hit) || action === 'tip') return;
  const iron = drawnHud();
  if (iron && el.querySelector('.hi-bar') && iron.actIronBar(ctx, el, action, ev, hit, { repaint: () => renderActionBar.patch(el, ctx), openOn, drop: (e, at) => dropOnSlot(ctx, el, e, at) })) return;
  /* The panel: target, stance, chase, distance — ONE intent each, the controls off until the server answers (settings-intent.js). */
  if (action === 'opt') {
    /* A button acts on its click, a select on its change; the bar's other events (pointer, drag, key) never send. */
    if (ev.type !== (hit.tagName === 'SELECT' || hit.tagName === 'INPUT' ? 'change' : 'click')) return;
    sendOption(ctx, el.querySelector('.hb-plaque'), hit, () => renderActionBar.patch(el, ctx));
    return;
  }
  /* The First target: ONE intent on its change, the panel off until the server answers (first-target.js). */
  if (action === 'first-target') { if (ev.type === 'change') sendFirstTarget(ctx, el.querySelector('.hb-plaque'), hit, () => renderActionBar.patch(el, ctx)); return; }
  if (action === 'set-rename' && ev.type === 'click') {
    const s = settingsOf(ctx.character);
    const nm = el.querySelector('.hb-set');
    if (s && !RENAMING.has(el)) openNameEditor(nm, nm.querySelector('.hs-name-t').textContent, () => cls(nm, 'is-naming', false));
    return;
  }
  if (action === 'set-rename-key') return renameSet(ctx, el, ev, hit);
  if (action === 'slot-page' && ev.type === 'click') { pageSlots(el); return; }
  if (action === 'setups' && ev.type === 'click') { if (iron) iron.closePop(el); ctx.show('hunt-prep'); return; }
  if (action === 'ammo' && ev.type === 'click') {
    const s = settingsOf(ctx.character);
    const i = s ? ammoSlotOf(s) : null;
    if (i !== null) openOn(ctx, i, 'ammo'); else ctx.show('inventory');   // a full bar: the ammunition slot is the Inventory's
    return;
  }
  /* the door to Settings > Effects: the one Settings window on its own tab (window-manager.js openTab) */
  if (action === 'effects' && ev.type === 'click') { if (iron) iron.closePop(el); ctx.wm.openTab('settings', 'effects'); return; }
  if (action.startsWith('stam-')) { actStaminaBuy(ctx, el, action, ev, () => renderActionBar.patch(el, ctx)); return; }
  if (action.startsWith('wtime-')) { if (iron) iron.actWorkBuy(ctx, el, action, ev, () => renderActionBar.patch(el, ctx)); return; }
  if (action === 'panel' && ev.type === 'click') { setPanel(ctx, el, !PANEL.has(el)); return; }
  if (action === 'drop' && ev.type === 'click') {
    const d = DROP.get(el);
    const x = hit.getAttribute('data-x');
    closeDropMenu(el);
    if (d && x === 'swap') runDrop(ctx, el, (b) => swapPlan(b, d.from, d.to));
    else if (d && x === 'insert') runDrop(ctx, el, d.insert);
    return;
  }
  if (action !== 'slot') return;
  const i = Number(hit.getAttribute('data-slot'));
  const press = PRESS.get(el) || { timer: null, held: false, touch: false, stood: false, off: null };
  PRESS.set(el, press);
  switch (ev.type) {
    case 'mouseover': if (!noHover(el)) showTip(el, hit, ctx); return;
    case 'mouseout': if (!hit.contains(ev.relatedTarget) && !press.off) hideTip(el); return;   // a tap's own mouse leaves at once: its tooltip stays
    case 'pointerdown':
      press.held = false;
      press.touch = ev.pointerType === 'touch';
      press.stood = !!press.off && el.querySelector('.hb-tip').getAttribute('data-for') === String(i);
      if (ev.pointerType === 'touch') press.timer = setTimeout(() => { press.held = true; showTip(el, hit, ctx); }, LONG_PRESS_MS);
      return;
    /* A long press's tooltip reads while the thumb is down and goes with it (phone panel 2026-11-01: still open 4 minutes later). */
    case 'pointerup': case 'pointercancel': clearTimeout(press.timer); if (press.held) hideTip(el); return;
    case 'dragstart':
      if (hit.classList.contains('is-empty') || !ev.dataTransfer) return;
      ev.dataTransfer.setData(SLOT_DRAG, String(i));
      ev.dataTransfer.effectAllowed = 'move';
      hideTip(el);
      return;
    case 'dragend': for (const s of el.querySelectorAll('.hb-slot.is-drop')) cls(s, 'is-drop', false); return;
    case 'keydown':
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      openOn(ctx, i);
      return true;
    case 'click':
      /* A long press showed the tooltip: that press does not also open the window. */
      if (press.held) { press.held = false; return; }
      if (press.touch && !press.stood && !hit.classList.contains('is-empty') && huntOf(ctx.character)) { readTap(ctx, el, hit, press); return; }
      hideTip(el);
      openOn(ctx, i);
      return;
    default: return dropOnSlot(ctx, el, ev, hit);
  }
};

