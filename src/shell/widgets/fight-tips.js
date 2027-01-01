// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/fight-tips.js — WHAT EACH FIGHT CONTROL DOES, IN ONE LINE.
//
// The setup, Target, fighting style, Chase, Distance and the two icons beside the
// bar change the fight from its first second, and nothing said what they do (the
// owner's first hour, 2026-12-18). Each names itself with `data-tip-for`, and the
// bar's one tooltip (.hb-tip, action-bar.js) says it under the pointer or the
// keyboard's focus. On a touch screen a tap says what the setting now does, for a
// moment, and a hold says it without changing anything.
// Every line is the engine's own rule: styles src/data/rule-subjects.js HUNT_STANCES
// (core/hunt/damage.js), Chase and Distance core/hunt/roles.js (tankPos, meleePos,
// rangedPos, keepDistance), Target core/hunt/targeting.js. Display only.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_STANCES, ROLE_DEFAULTS } from '../../data/rule-subjects.js';
import { HUNT_ROLES, heldDistance } from '../../data/hunt-roles.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { attr, cls, style } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { keyLabel } from '../launcher.js';
import { keyOf } from '../key-map.js';
import { keylessOn } from '../key-words.js';
import { GOLD_FLOOR } from '../../data/hunt-sessions.js';
import { whole } from '../../render/format.js';

const HOLD_MS = 450;
const READ_MS = 3000;
/* A tap's own mouse events arrive just after it: not a hover. */
const TAP_ECHO_MS = 700;
const PREP = SHELL_WINDOWS.find((w) => w.id === 'hunt-prep');

/** "+10% damage dealt, +10% damage taken": a fighting style's numbers (Hunt prep's line too). Pure. */
export function styleWords(id) {
  const st = HUNT_STANCES[id] || HUNT_STANCES.balanced;
  const pct = (pm) => String(Math.abs(pm - 1000) / 10);
  if (st.dealt === 1000 && st.taken === 1000) return t('prep.stance_balanced');
  return t(st.dealt >= 1000 ? 'prep.stance_more' : 'prep.stance_less', { dealt: pct(st.dealt), taken: pct(st.taken) });
}

/** A control's tooltip: { name, line, key }. `s` is the server's settings (settingsOf) or null. Pure. */
export function fightTip(id, val, s) {
  const row = s && s.role ? HUNT_ROLES[s.role] : null, melee = !!row && !!row.melee;
  if (id === 'stance') return { name: (HUNT_STANCES[val] || HUNT_STANCES.balanced).label, line: styleWords(val) };
  if (id === 'setup') return { name: t('bar.tip_setup'), line: t('bar.tip_setup_line') };
  if (id === 'prep') return { name: t('bar.tip_prep'), line: t('bar.tip_prep_line'), key: keyLabel(keyOf(PREP)) };
  if (id === 'loadouts') return { name: t('windows.loadouts'), line: t('windows.loadouts_line'), key: keyLabel(keyOf(PREP)) };
  if (id === 'more') return { name: t('bar.tip_more'), line: t('bar.tip_more_line') };
  if (id === 'target') return { name: t('prep.target'), line: t('bar.tip_target_line') };
  /* the fold-out's settings: what each does, here and never as a standing paragraph under it (iron play-test P1-4) */
  if (id === 'first') return { name: t('bar.first_target'), line: t('bar.tip_first_line') };
  if (id === 'gold') return { name: t('prep.gold'), line: t('bar.tip_gold_line', { gold: whole(GOLD_FLOOR.max) }) };
  /* CHASE (roles.js): on, melee walks to its target and a ranged hero to its Distance; off, at Distance 1 nobody steps, above it the hero backs off */
  if (id === 'chase') {
    const on = !s || s.chase !== false;
    return { name: t('prep.chase'), line: t(on ? (melee ? 'bar.tip_chase_melee' : 'bar.tip_chase_ranged') : heldDistance(s.role, s.distance) > 1 ? 'bar.tip_chase_away' : 'bar.tip_chase_hold') };
  }
  /* DISTANCE: a melee hero fights beside its target whatever its setup saves (hunt-roles.js heldDistance) */
  if (row && row.leads) return { name: t('prep.distance'), line: t('bar.tip_distance_off_tank', { near: 1, own: ROLE_DEFAULTS[s.role].dist }) };
  return { name: t('prep.distance'), line: t(melee ? 'bar.tip_distance_melee' : 'bar.tip_distance_ranged') };
}

const STATE = new WeakMap();   // the bar element -> { at, keyed, touch, timer, held, off }
const stateOf = (el) => { if (!STATE.has(el)) STATE.set(el, { at: null, keyed: false, touch: -Infinity, timer: 0, held: false, off: 0 }); return STATE.get(el); };
let tips = 0;
/* The last pointer was a finger: the browser then names whatever comes under the old touch as hovered (Play closed Create Hero, and "Distance" stood over the
   tutorial's Next for the whole first hunt, played on a phone 2026-12-25). A finger opens a tooltip by holding. */
let finger = false;
if (typeof document !== 'undefined' && document.addEventListener) for (const on of ['pointerdown', 'pointermove']) document.addEventListener(on, (e) => { finger = (/** @type {PointerEvent} */ (e)).pointerType === 'touch'; }, { capture: true, passive: true });

/** A phone has no pointer to hover with, yet names what comes under an old touch as hovered, long after it and as a mouse (reviews 2026-12-31: a window closed after its save,
    and "Distance" stood over the fight). Nothing opens on a hover there: a tap and a hold do. */
export const noHover = (el) => { const w = el.ownerDocument && el.ownerDocument.defaultView; return !!w && !!w.matchMedia && w.matchMedia('(hover: none)').matches; };

/** Draw (or redraw) the tooltip over control `c`. */
function show(el, ctx, c) {
  const st = stateOf(el), tip = el.querySelector('.hb-tip');
  if (st.at && st.at !== c) attr(st.at, 'aria-describedby', null);
  st.at = c;
  st.keyed = false;
  const w = fightTip(c.getAttribute('data-tip-for'), c.getAttribute('data-val'), settingsOf(ctx.character));
  const html = '<b>' + esc(w.name) + '</b>' + (w.key && !keylessOn(ctx) ? '<small class="hb-tip-n">' + esc(t('windows.key_line', { key: w.key })) + '</small>' : '') + '<p>' + esc(w.line) + '</p>';
  if (tip.getAttribute('data-for') !== 'fight' || st.html !== html) { tip.innerHTML = html; st.html = html; }
  attr(tip, 'data-for', 'fight');
  if (!tip.id) attr(tip, 'id', 'hb-tip-' + (++tips));
  attr(c, 'aria-describedby', tip.id);
  cls(tip, 'is-fight', true);
  cls(tip, 'is-on', true);
  /* Over its control, inside the bar, and clear of the fold-out while that is open above the panel */
  const bar = el.querySelector('.hb-bar').getBoundingClientRect(), r = c.getBoundingClientRect(), fold = el.querySelector('.hb-plaque.is-open .hb-pl-fold');
  const f = fold ? fold.getBoundingClientRect() : null, edge = f && f.width ? Math.min(bar.width, f.left - bar.left - 8) : bar.width;
  style(tip, 'left', Math.round(Math.max(0, Math.min(edge - tip.offsetWidth, r.left - bar.left + r.width / 2 - tip.offsetWidth / 2))) + 'px');
}

/** Put a fight control's tooltip away (a slot's own is action-bar.js's). */
export function hideFightTip(el) {
  const st = stateOf(el), tip = el.querySelector('.hb-tip');
  clearTimeout(st.off);
  if (st.at) attr(st.at, 'aria-describedby', null);
  st.at = null;
  cls(tip, 'is-fight', false);
  if (tip.getAttribute('data-for') === 'fight') { cls(tip, 'is-on', false); attr(tip, 'data-for', null); }
}

/** A patch: an open tooltip says what the setting does now. */
export function patchFightTip(el, ctx) {
  const st = stateOf(el);
  if (st.at && el.querySelector('.hb-tip').getAttribute('data-for') === 'fight') show(el, ctx, st.at);
}

/** One of the bar's events on a fight control. True when a hold's click must do nothing else. */
export function fightTipEvent(el, ctx, ev, t0) {
  const c = t0.closest('[data-tip-for]');
  if (!c) return false;
  const st = stateOf(el), now = ev.timeStamp;
  switch (ev.type) {
    case 'mouseover': if (!finger && !noHover(el) && now - st.touch > TAP_ECHO_MS) show(el, ctx, c); return false;
    case 'mouseout': if (now - st.touch > TAP_ECHO_MS && !c.contains(ev.relatedTarget)) hideFightTip(el); return false;
    case 'focusin': if (ev.target.matches(':focus-visible') && now - st.touch > TAP_ECHO_MS) { show(el, ctx, c); st.keyed = true; } return false;
    /* (only words the focus opened: a pressed control goes off while it saves and loses its focus with the pointer still on it) */
    case 'focusout': if (st.at === c && st.keyed && !c.contains(ev.relatedTarget)) hideFightTip(el); return false;
    case 'pointerdown':
      st.held = false;
      clearTimeout(st.timer); clearTimeout(st.off);
      if (ev.pointerType !== 'touch') return false;
      st.touch = now;
      st.timer = setTimeout(() => { st.held = true; show(el, ctx, c); }, HOLD_MS);
      return false;
    case 'pointerup': case 'pointercancel':
      clearTimeout(st.timer);
      if (ev.pointerType === 'touch') st.touch = now;
      if (st.held) st.off = setTimeout(() => hideFightTip(el), READ_MS);
      return false;
    case 'click': {
      if (st.held) { st.held = false; return true; }
      /* a press that opens something puts the words away; a tap on a setting says what it now does */
      if (/^(setup|prep|more|target|first|gold|stamina)$/.test(c.getAttribute('data-tip-for'))) { hideFightTip(el); return false; }
      if (now - st.touch < TAP_ECHO_MS) { show(el, ctx, c); clearTimeout(st.off); st.off = setTimeout(() => hideFightTip(el), READ_MS); }
      return false;
    }
    default: return false;
  }
}
