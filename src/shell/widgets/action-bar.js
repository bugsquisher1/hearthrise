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
import { huntOf, huntBagOf, settingsOf, wireSlot } from '../../session/hunt-sections.js';
import { text, cls, attr, element, keyedChild, prop, style } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { glyphSvg, keyLabel } from '../launcher.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { actionIconHtml, itemName } from './bits.js';
import { hubHtml, patchHub, foodOf } from './vitals-hub.js';
import { socketsHtml, patchSockets, patchAmmo, consumeRows, socketed, slotCountOf, socketTipLines, firstPlan, ownFirstPlan } from './consume-sockets.js';
import { staminaBuyHtml, patchStaminaBuy, actStaminaBuy } from './stamina-buy.js';
import { openSlot, sendPlan, movePlan, swapPlan, insertPlan, serverBar, answerWithin } from '../bar-draft.js';
import { actionName, hoverLines, conflictsOf } from '../action-facts.js';
import { whyFacts, slotWhy } from '../slot-waits.js';
import { suppliesSince, carriedNow } from '../hud-predict.js';
import { resetConfigureView } from '../windows/configure-action-door.js';
import { assignToBar, barKind } from '../bar-assign.js';
import { DRAG_TYPE } from '../windows/inventory/actions.js';
import { refusalWords } from '../intent-words.js';
import { targetOptionsHtml, stanceButtonsHtml, distanceHtml, goldReserveHtml, effectsDoorHtml, patchControls, sendOption } from './settings-intent.js';
import { ATTACK_KINDS } from '../../data/condition-metrics.js';
import { nameEditorHtml, openNameEditor, nameKey, tipName } from '../inline-name.js';
import { renameActionSet } from '../../session/preset-intents.js';
import { fightTipEvent, patchFightTip, hideFightTip } from './fight-tips.js';
import { firstTargetHtml, patchFirstTarget, sendFirstTarget } from './first-target.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';

const SLOTS = BAR_SLOTS.rows * BAR_SLOTS.cols;
const SLOT_DRAG = 'application/x-hr-bar-slot';
const EMPTY = Object.freeze({ empty: true });
const LONG_PRESS_MS = 450;
const KINDS = new Set(Object.keys(ATTACK_KINDS));
const PRESS = new WeakMap();   // the bar element -> { timer, held }
const DROP = new WeakMap();    // the bar element -> { from, to, off } while the drop menu is open
const PANEL = new WeakMap();   // the bar element -> the open sheet's listener cleanup (phone)
const CASTS = new WeakMap();   // the CharacterSession -> { at: Map(ability -> client ms of the hero's last cast) }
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
  const at = new Map();
  const tl = cs && cs.timeline;
  const clock = ctx.now;   // the clock alone, never the ctx
  if (tl && typeof tl.subscribe === 'function') tl.subscribe((ev) => {
    const h = huntOf(cs);
    if (!ev || ev.type !== 'cast' || !ABILITIES[ev.ability] || !h || ev.u !== h.hero.unit) return;
    const c = typeof tl.clientAt === 'function' ? tl.clientAt(ev.atMs) : null;
    at.set(ev.ability, Number.isFinite(c) ? c : clock());
  });
  const out = { at };
  if (cs) CASTS.set(cs, out);
  return out;
}

function patchCooldown(li, s, casts, now) {
  const r = !s.empty && s.action.type === 'ability' ? ABILITIES[s.action.id] : null;
  const t0 = r ? casts.at.get(s.action.id) : undefined;
  const left = r && Number.isFinite(t0) ? r.cdMs - (now - t0) : 0;
  const on = left > 0;
  cls(li, 'is-cooling', on);
  if (!on) return;
  li.querySelector('.hb-cd-ember').style.height = (Math.round((1 - left / r.cdMs) * 1000) / 10) + '%';
  text(li.querySelector('.hb-cd-s'), left < 10000 ? dec((left / 1000).toFixed(1)) : String(Math.ceil(left / 1000)));
}

function slotHtml(i) {
  return '<li class="hb-slot is-empty" data-slot="' + i + '" data-hs-act="slot" role="button" tabindex="0" aria-label="' + t('widgets.slot', { i: i + 1 }) + '">'
    + '<span class="hb-slot-ico"></span><small class="hb-n"></small><small class="hb-count"></small>'
    + '<span class="hb-say" aria-hidden="true"><span class="hb-why"></span><small class="hb-say-t"></small><small class="hb-say-s"></small></span><span class="hb-plus" aria-hidden="true"></span>'
    + '<span class="hb-cd" aria-hidden="true"><i class="hb-cd-ember"></i><b class="hb-cd-s"></b></span></li>';
}

/* WHY IT WAITS, IN A WORD OR TWO ON THE SLOT (Tyler 2026-12-20: "this needs to explain better WHY it has the exclamation point"): every
   mark the slot wears says its reason in the band across its foot; the hover keeps the whole sentence (slot-waits.js, action-facts.js). */
const SAY = Object.freeze({ unknown: 'bar.say_cant_use', inactive: 'bar.say_cant_use', server: 'bar.say_cant_use', weapon: 'bar.say_weapon', skill: 'bar.say_skill',
  runes_out: 'bar.say_none_left', rune: 'bar.say_none_left', stock: 'bar.say_none_left', none_left: 'bar.say_none_left', none_town: 'bar.say_none_left',
  ammo: 'bar.say_no_ammo', rune_level: 'bar.say_level', store_level: 'bar.say_level', store_off: 'bar.say_store_off', mana: 'bar.say_low_mana',
  ignored: 'bar.say_skips', food_weak: 'bar.say_weak_food', holding: 'bar.say_holding', party_only: 'bar.party_only' });
export function sayOf(why) {
  if (!why) return '';
  if (why.cap) return why.cap.skill.length <= 7 ? t('bar.row_need_level', why.cap) : t('bar.slot_need_level', why.cap);
  if (/^(wait|never)_enemies_in_aoe$/.test(why.code) && why.need) return t('bar.say_foes', { n: parseInt(why.need, 10) });
  if (/^(wait|never)_allies_below$/.test(why.code) && why.need) return t('bar.say_hurt', { n: parseInt(why.need, 10) });
  if (/^never_/.test(why.code)) return t('bar.say_never');
  return SAY[why.code] ? t(SAY[why.code]) : '';
}

/* THE DOOR TO HUNT PREP (Tyler 2026-11-17: "how do i access the hunt prep"; its icon left the top bar on 11-16). Beside the setup's
   name, drawn from the window's own row (shell-windows.js): its glyph, its name and its key, so it never reads as a confirm tick; the
   bar's tooltip says its name, its key and what it is for (fight-tips.js). */
const PREP = SHELL_WINDOWS.find((w) => w.id === 'hunt-prep');
function prepDoorHtml(g) {
  const key = keyLabel(PREP.key);
  return '<button type="button" class="hh-tool hb-prep" data-hs-act="setups" data-tip-for="prep" aria-label="' + esc(PREP.label) + (key ? ' (' + esc(key) + ')' : '') + '"'
    + '>' + glyphSvg(g, PREP.glyph) + '</button>';
}

/** The skeleton (built once). */
export function renderActionBar(ctx) {
  const g = ctx.glyphs;
  let slots = '';
  for (let i = 0; i < SLOTS; i++) slots += slotHtml(i);
  /* Vitals | Food and Drink | the moves, in the order the engine tries them | the fight panel (Tyler 2026-12-20, after his reference bar).
     The grid draws every slot but the two the sockets show; each slot's place on screen is its place in the bar's order (patch). */
  return '<div class="hb-bar" role="group" aria-label="' + t('widgets.action_bar') + '">'
    + hubHtml(g)
    + socketsHtml(g)
    + '<div class="hb-grid">'
    + '<ol class="hb-slots" aria-label="' + t('bar.slots_label') + '">' + slots + '</ol></div>'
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

function patchSlot(li, s, ctx, n, conflict, why) {
  const key = s.empty ? '' : s.action.type + ':' + s.action.id;
  if (li.getAttribute('data-item') !== key) {
    attr(li, 'data-item', key);
    /* The slot keeps the icon node of each action it has shown: a slot the server empties for one
       envelope and fills again shows the same <img>, never a new image request. */
    keyedChild(li.querySelector('.hb-slot-ico'), key, () => element(ctx.doc, actionIconHtml(ctx.glyphs, s.action)));
    attr(li, 'draggable', s.empty ? null : 'true');
  }
  /* WHY it cannot fire (slot-waits.js slotWhy): struck when the server would not fire it, dimmed when it waits, and either way its reason
     in a word or two across its foot. A `rest` reason is words only: the slot looks as it always does (a food at full health is not broken).
     A slot an earlier one always beats (action-facts.js conflictsOf) says "Never fires". */
  const seen = why && !why.rest ? why : null;
  cls(li, 'is-empty', s.empty);
  cls(li, 'is-off', !!seen && seen.strike);
  cls(li, 'is-wait', !!seen && !seen.strike);
  cls(li, 'is-blocked', !!conflict);
  const g = li.querySelector('.hb-why');
  if (g.getAttribute('data-for') !== (seen ? seen.code : '')) { g.innerHTML = seen ? glyphSvg(ctx.glyphs, seen.glyph) : ''; attr(g, 'data-for', seen ? seen.code : ''); }
  const say = conflict && !(seen && seen.strike) ? t('bar.say_never') : sayOf(seen);
  cls(li, 'has-say', !!say);
  cls(li, 'has-cap', !!(seen && seen.cap));
  text(li.querySelector('.hb-say-t'), say);
  /* a slot too narrow for its words (a phone's 36 px, a 1024 screen) says "Lv 5" for a Level it waits for, else the reason's own glyph
     (a weapon, an empty pouch); the hover and a long press say the words (FE-1) */
  const short = seen && seen.cap && !(conflict && !seen.strike) ? t('bar.slot_need_level', seen.cap) : seen ? '' : say;
  text(li.querySelector('.hb-say-s'), short);
  cls(li, 'has-short', !!short);
  text(li.querySelector('.hb-count'), n ? whole(n) : '');
  attr(li, 'aria-label', t('widgets.slot_2', { li: (li.style.order === '' ? li.getAttribute('data-slot') * 1 : Number(li.style.order)) + 1, actionName: s.empty ? t('widgets.empty_press_to_configure') : actionName(s.action) + (why ? ': ' + why.text : '') + (conflict ? t('widgets.never_fires') : '') }));
}

/* The bar's facts, the hero's stock as the screen plays it (../hud-predict.js: the saved bag less the uses played since; display only). */
function factsNow(cs) {
  const since = suppliesSince(cs);
  return { ...whyFacts(cs), bag: carriedNow(cs, since), used: since?.used };
}

/* The hover for slot i: a short read-only summary (Tyler 2026-11-08), the same facts Configure action shows (hoverLines). A socket's
   (`kind`) leads with its own lines: which of food and drink goes first, the wait they share, its backups (consume-sockets.js). */
function tipHtml(i, ctx, kind, place = i) {
  const set = settingsOf(ctx.character);
  const all = set ? Array.from({ length: SLOTS }, (_, k) => set.slots[k] || { empty: true }) : [];
  const idle = kind === 'food' ? foodOf(carriedNow(ctx.character), set).idle : null;
  const where = huntBagOf(ctx.character) ? t('hud.where_hunt') : t('hud.where_town');
  const head = kind ? socketTipLines(kind, all, consumeRows(all), idle ? t('hud.food_idle', { where, item: itemName(idle.id) }) : null).map((l) => '<p>' + esc(l) + '</p>').join('') : '';
  const s = set && Number.isInteger(i) ? set.slots[i] : null;
  if (kind && (!s || s.empty)) return '<b>' + t('bar.socket_' + kind) + '</b>' + head;
  if (!s || s.empty) return '<b>' + t('widgets.slot', { i: place + 1 }) + '</b><p>' + t('widgets.empty_press_to_set_a_spell_rune_or') + '</p>';
  const wires = Array.from({ length: SLOTS }, (_, k) => wireSlot(set.slots[k]));
  const facts = factsNow(ctx.character);
  const lines = hoverLines(wires[i], { bag: facts.bag, store: set.store, skills: facts.skills, set, worn: facts.worn }, slotWhy(s, facts), conflictsOf(wires, set).get(i));
  return '<b>' + esc(actionName(s.action)) + '</b><small class="hb-tip-n">' + (kind ? t('bar.socket_' + kind) : t('widgets.slot', { i: place + 1 })) + '</small>'
    + lines.map((l) => (l.cls === 'is-setup' ? '<hr>' : '') + '<p' + (l.cls ? ' class="' + l.cls + '"' : '') + '>' + esc(l.text) + '</p>').join('') + (head ? '<hr>' + head : '');
}

/* THE SLOTS' PAGE PRESS (phone playtest 2026-10-31: at 667 px slots 5-10 and 15-20 read as gone, a swipe nobody tries): on
   a phone too narrow for ten columns a gold press beside the slots brings the rest on screen and back. Measured, never a
   width in this file; the desktop's grid has no box of its own (hunt.css) and measures nothing to page. */
const PAGED = new WeakSet();
function atEnd(grid) { return grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1; }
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
  const tip = el.querySelector('.hb-tip');
  const slot = li.getAttribute('data-slot');
  const i = slot === null ? null : Number(slot);
  const kind = li.getAttribute('data-kind');
  hideFightTip(el);
  /* the slot by the number the grid shows it under (its place, CSS order), never its index: the overhaul review read "Slot 17" on the 15th */
  const says = tipHtml(i, ctx, kind, li.style.order === '' ? i : Number(li.style.order));
  const key = kind ? 'socket-' + kind : String(i);
  if (TIP_SAYS.get(tip) !== says || tip.getAttribute('data-for') === null) { TIP_SAYS.set(tip, says); tip.innerHTML = says; }
  attr(tip, 'data-for', key);
  cls(tip, 'is-on', true);
  /* Its own width (wider on a phone, hunt.css), centred on the slot and kept inside the bar. */
  const bar = el.querySelector('.hb-bar').getBoundingClientRect(), r = li.getBoundingClientRect(), w = tip.offsetWidth;
  style(tip, 'left', Math.round(Math.max(0, Math.min(bar.width - w, r.left - bar.left + r.width / 2 - w / 2))) + 'px');
}
function hideTip(el) { const tip = el.querySelector('.hb-tip'); cls(tip, 'is-on', false); attr(tip, 'data-for', null); }

renderActionBar.patch = function patchActionBar(el, ctx) {
  const cs = ctx.character;
  const h = huntOf(cs);
  const s = settingsOf(cs);
  cls(el.querySelector('.hb-bar'), 'is-town', !h);
  watchPage(el);
  patchHub(el, ctx);
  patchStaminaBuy(el, ctx);
  const slots = s ? Array.from({ length: SLOTS }, (_, i) => s.slots[i] || { empty: true }) : [];
  const wires = slots.map((x) => wireSlot(x));
  const conflicts = s ? conflictsOf(wires, s) : new Map();
  const casts = watchCasts(ctx);
  const now = ctx.now();
  /* Read once for the whole bar; each slot's reason comes from these (slot-waits.js). */
  const facts = factsNow(cs);
  const countOf = (i) => slotCountOf(slots[i] || EMPTY, facts.bag, facts.used, KINDS);
  const rows = consumeRows(slots);
  const inSockets = socketed(rows);
  patchSockets(el, ctx, slots, rows, { why: (i) => slotWhy(slots[i], facts), say: sayOf, count: countOf, store: s ? s.store : [], idle: foodOf(carriedNow(cs), s).idle });
  const ammo = patchAmmo(el, ctx, s);
  /* THE GRID IN THE ENGINE'S ORDER (Tyler 2026-12-20: "I can see so much so easily"): the filled slots first, in bar order, then the empty
     ones; the two the sockets show are not drawn twice. Each slot keeps its own index (data-slot), so a drag still names the real slot. A
     CALM BAR (Tyler's bar ruling, lane/ux-reveal): empty slots are quiet, only the first shows a soft '+' (hunt.css .hb-slot.is-next). */
  const shown = [];
  const full = (i) => !!slots[i] && !slots[i].empty;
  for (let i = 0; i < SLOTS; i++) if (full(i) && !inSockets.has(i)) shown.push(i);
  const filled = shown.length;
  /* nine columns of two rows: the empties past them stay hidden (a socket left empty would push a tenth column and the bar off a 1280
     screen, HR-1; the Ammo socket takes one more), always one kept for the next pick.
     A phone keeps only the empties that close its last column: beside a town sheet it shows two columns, and nine of them took three pages
     to page through (PH-33). */
  const phone = typeof ctx.isPhone === 'function' && ctx.isPhone();
  const room = phone ? Math.ceil((filled + 1) / BAR_SLOTS.rows) * BAR_SLOTS.rows : Math.max((BAR_SLOTS.cols - (ammo ? 2 : 1)) * BAR_SLOTS.rows, filled + 1);
  for (let i = 0; i < SLOTS; i++) if (!full(i) && shown.length < room) shown.push(i);
  const place = new Map(shown.map((i, k) => [i, k]));
  const list = el.querySelector('.hb-slots');
  style(list, 'grid-template-columns', 'repeat(' + Math.max(phone ? 1 : BAR_SLOTS.cols - (ammo ? 2 : 1), Math.ceil(shown.length / BAR_SLOTS.rows)) + ', auto)');
  for (const li of el.querySelectorAll('.hb-slot')) {
    const i = Number(li.getAttribute('data-slot'));
    const sl = slots[i] || { empty: true };
    const k = place.has(i) ? place.get(i) : -1;
    prop(li, 'hidden', k < 0);
    style(li, 'order', String(k));
    text(li.querySelector('.hb-n'), k >= 0 && k < filled ? String(k + 1) : '');
    patchSlot(li, sl, ctx, countOf(i), conflicts.get(i), slotWhy(sl, facts));
    cls(li, 'is-next', k === filled);
    patchCooldown(li, sl, casts, now);
  }
  const set = s && s.presets.find((p) => p.preset === s.preset);
  const nm = el.querySelector('.hb-set');
  text(nm.querySelector('.hs-name-t'), set ? set.name : s ? t('widgets.set', { preset: s.preset + 1 }) : '–');
  if (set) tipName(nm, set.name);   // a long name is cut on the bar
  for (const c of nm.querySelectorAll('button, input')) prop(c, 'disabled', !s || RENAMING.has(el));
  patchControls(el.querySelector('.hb-plaque'), cs);
  patchFirstTarget(el.querySelector('.hb-plaque'), ctx);
  patchFightTip(el, ctx);
  const tip = el.querySelector('.hb-tip.is-on:not(.is-fight)');
  if (tip) {
    const f = tip.getAttribute('data-for');
    const li = f.startsWith('socket-') ? el.querySelector('.hb-socket[data-kind="' + f.slice(7) + '"]') : el.querySelector('.hb-slot[data-slot="' + f + '"]');
    if (li) showTip(el, li, ctx);
  }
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
  const to = Number(hit.getAttribute('data-slot'));
  const msg = el.querySelector('.hb-plaque .hh-intent-msg');
  const repaint = () => renderActionBar.patch(el, ctx);
  if (fromSlot) {
    const from = Number(ev.dataTransfer.getData(SLOT_DRAG));
    const bar = serverBar(ctx.character);
    if (!bar || from === to || !bar[from]) return true;
    /* Onto an empty slot it just moves; onto an action, the player chooses: swap or insert. */
    if (!bar[to]) runDrop(ctx, el, (b) => movePlan(b, from, to));
    else openDropMenu(ctx, el, hit, from, to, bar);
    return true;
  }
  const id = ev.dataTransfer.getData(DRAG_TYPE);
  if (!barKind(id)) { text(msg, refusalWords('not_for_bar')); return true; }
  text(msg, t('widgets.putting_it_on_the_bar'));
  answerWithin(() => assignToBar(ctx.character, id, to)).then((r) => { text(msg, r.ok ? '' : refusalWords(r.error)); repaint(); });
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
   Insert here (it shifts the rest along) — off when there is no empty slot to shift into — and Cancel; Escape or a
   press anywhere else cancels. Nothing moves until the server confirms the one intent a choice sends. */
function openDropMenu(ctx, el, li, from, to, bar) {
  closeDropMenu(el);
  const menu = el.querySelector('.hb-drop');
  text(menu.querySelector('.hb-drop-t'), actionName(bar[from].action));
  text(menu.querySelector('[data-x="swap"]'), t('widgets.swap_with', { action: actionName(bar[to].action) }));
  menu.querySelector('[data-x="insert"]').disabled = !insertPlan(bar, from, to);
  const b = el.querySelector('.hb-bar').getBoundingClientRect(), r = li.getBoundingClientRect();
  menu.style.left = Math.round(Math.max(0, Math.min(b.width - 240, r.left - b.left - 90))) + 'px';
  cls(menu, 'is-on', true);
  const doc = ctx.doc;
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDropMenu(el); } };
  const onDown = (e) => { if (!menu.contains(e.target)) closeDropMenu(el); };
  doc.addEventListener('keydown', onKey, true);
  doc.addEventListener('pointerdown', onDown, true);
  DROP.set(el, { from, to, off: () => { doc.removeEventListener('keydown', onKey, true); doc.removeEventListener('pointerdown', onDown, true); } });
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

/* THE AMMO SOCKET'S PRESS (consume-sockets.js patchAmmo; Tyler 2026-12-20): the hero's ammo slot, the first ammo slot on the bar with no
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

function openOn(ctx, i, kind = null) {
  openSlot(ctx.character, i, kind);
  resetConfigureView(ctx.character);
  ctx.show('configure-action');
  ctx.refresh('configure-action');
}

renderActionBar.act = function actActionBar(ctx, el, action, ev, hit) {
  if (fightTipEvent(el, ctx, ev, hit) || action === 'tip') return;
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
  if (action === 'setups' && ev.type === 'click') { ctx.show('hunt-prep'); return; }
  if (action === 'ammo' && ev.type === 'click') {
    const s = settingsOf(ctx.character);
    const i = s ? ammoSlotOf(s) : null;
    if (i !== null) openOn(ctx, i, 'ammo');
    return;
  }
  /* the door to Settings > Effects: the one Settings window on its own tab (window-manager.js openTab) */
  if (action === 'effects' && ev.type === 'click') { ctx.wm.openTab('settings', 'effects'); return; }
  if (action.startsWith('stam-')) { actStaminaBuy(ctx, el, action, ev, () => renderActionBar.patch(el, ctx)); return; }
  if (action === 'panel' && ev.type === 'click') { setPanel(ctx, el, !PANEL.has(el)); return; }
  if (action === 'drop' && ev.type === 'click') {
    const d = DROP.get(el);
    const x = hit.getAttribute('data-x');
    closeDropMenu(el);
    if (d && x === 'swap') runDrop(ctx, el, (b) => swapPlan(b, d.from, d.to));
    else if (d && x === 'insert') runDrop(ctx, el, (b) => insertPlan(b, d.from, d.to));
    return;
  }
  /* THE FOOD AND DRINK SOCKETS (consume-sockets.js): the hover says its order and backups; a press opens Configure action on the row it
     shows, or, empty, on the first empty slot at Food & drink; the swap sends ONE bar intent, nothing moves until the server's bar does. */
  if (action === 'socket-swap') { if (ev.type === 'click') runDrop(ctx, el, firstPlan); return; }
  if (action === 'socket-own') { const id = hit.getAttribute('data-item'); if (ev.type === 'click' && id) runDrop(ctx, el, (b) => ownFirstPlan(b, id)); return; }
  if (action === 'socket') {
    if (ev.type === 'mouseover') showTip(el, hit, ctx);
    else if (ev.type === 'mouseout') { if (!hit.contains(ev.relatedTarget)) hideTip(el); }
    else if (ev.type === 'focusin') showTip(el, hit, ctx);
    else if (ev.type === 'focusout') hideTip(el);
    else if (ev.type === 'click') {
      hideTip(el);
      const at = hit.getAttribute('data-slot');
      const bar = serverBar(ctx.character);
      const i = at !== null ? Number(at) : bar ? bar.findIndex((x) => !x) : -1;
      if (i >= 0) openOn(ctx, i, 'food');
    }
    return;
  }
  if (action !== 'slot') return;
  const i = Number(hit.getAttribute('data-slot'));
  const press = PRESS.get(el) || { timer: null, held: false };
  PRESS.set(el, press);
  switch (ev.type) {
    case 'mouseover': showTip(el, hit, ctx); return;
    case 'mouseout': if (!hit.contains(ev.relatedTarget)) hideTip(el); return;
    /* the keyboard reads what a hover does (the header's promise; the reviewer 2026-12-20) */
    case 'focusin': if (hit.matches(':focus-visible')) showTip(el, hit, ctx); return;
    case 'focusout': hideTip(el); return;
    case 'pointerdown':
      press.held = false;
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
      hideTip(el);
      openOn(ctx, i);
      return;
    default: return dropOnSlot(ctx, el, ev, hit);
  }
};

