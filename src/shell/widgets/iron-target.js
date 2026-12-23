// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-target.js — THE TARGET FRAME UNDER ?ui=iron (the approved sixth-pass Hunting HUD): the creature the viewed hero is
// fighting, its face, Level and health, under the place it is fought in. The target is the timeline's own, its
// health the timeline's at the instant shown (hunt-sections.js liveHpOf), so the frame and the bar over the creature's head never differ.
// Nothing is shown with no living target (a kill's frame stands empty a moment, FALL_MS), or while the boss's own frame stands (boss-bar.js, iron-boss.js: this frame, with his lines and his state).
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS } from '../../data/monsters.js';
import { headPathFor } from '../../data/monster-art.js';
import { huntOf, isSkill, liveHeroOf, liveHpOf } from '../../session/hunt-sections.js';
import { attr, cls, prop, text } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { gaugeHtml, patchGauge } from './bits.js';
import { levelWords } from './iron-boss.js';
import { bleedMarkHtml, bleedOn, patchBleed } from './iron-bleed.js';

const FALL_MS = 1500;
const TARGETS = new WeakMap();   // CharacterSession -> { unit } of the hero's latest target; one watcher a session, never holding a ctx

/** The watcher's scratch for `cs`: { unit } of the hero's latest target. */
export function targetOf(cs) {
  const was = cs ? TARGETS.get(cs) : null;
  if (was || !cs) return was;
  const out = { unit: null };
  TARGETS.set(cs, out);
  const tl = cs.timeline;
  if (tl && typeof tl.subscribe === 'function') tl.subscribe((ev) => {
    /* the hero's plain blow, landing or missing: it is struck at the hero's chosen target; a cleave, a skill or a bleed marks nobody, as in the
       World (hunt-view/scene.js TARGET_FX). A plain blow carries the ability id 'basic' (isSkill): read as a skill, the frame stood only after a miss */
    const blow = ev && (ev.type === 'dmg' || ev.type === 'miss') && !ev.dot && !ev.follow && !isSkill(ev);
    if (!blow || !Number.isInteger(ev.t)) return;
    const h = huntOf(cs);
    if (h && h.hero && ev.u === h.hero.unit) out.unit = ev.t;
  });
  return out;
}

/** The frame's skeleton (built once). */
export function targetHtml() {
  return '<div class="hi-target ik-panel" role="group" aria-label="' + t('widgets.target') + '" hidden><span class="hi-target-face"><img alt="" draggable="false"></span>'
    + '<div><p class="hi-target-line"><b class="hi-target-name"></b><span class="hi-target-lv"></span></p>' + gaugeHtml('hp', t('widgets.health')) + '</div>' + bleedMarkHtml() + '</div>';
}

/** The target as the frame shows it: { unit, kind, name, level (its words), boss, hp, maxHp } (hp 0: it just fell) or null. Pure over the session. */
export function targetView(cs, unit) {
  const h = huntOf(cs);
  if (!h || h.ended || !Number.isInteger(unit)) return null;
  const x = h.units.get(unit), kind = (x && x.kind) || cs.timeline?.kindOf?.(unit), row = MONSTERS[kind];
  const hp = row ? liveHpOf(cs, unit, x ? x.hpMax : NaN) : null;
  if (!hp) return null;
  return { unit, kind, name: row.name, level: levelWords(row, cs), boss: !!row.boss, hp: Math.max(0, hp.hp), maxHp: hp.maxHp };
}

/** What the frame shows at `now`: the living target; one that fell while it stood there stays, its health empty, for FALL_MS (the next creature
    of a pack is struck about a swing later, and the frame blinked out and back at every kill). `at` is the watcher's own scratch. */
export function heldView(at, view, now) {
  if (view && view.hp > 0) { at.alive = { unit: at.unit, ms: now }; return view; }
  return view && at.alive && at.alive.unit === at.unit && now - at.alive.ms < FALL_MS ? view : null;
}

/** The creature the frame shows at `now`: the one the hero struck last, while it lives or just fell; between two (a pack's next is walked to and struck a
    swing or two later, and the frame stood empty in the middle of the fight) the one the hero has turned to, as the screen plays it. */
export function shownTarget(cs, at, now) {
  const v = heldView(at, targetView(cs, at.unit), now);
  if (v && v.hp > 0) return v;
  const hero = huntOf(cs)?.hero, next = hero ? liveHeroOf(cs, hero.unit)?.target : null, w = next !== at.unit ? targetView(cs, next) : null;
  return w && w.hp > 0 ? w : v;
}

/** Patch the frame; `quiet` while the boss's bar stands. */
export function patchTarget(el, ctx, quiet) {
  const box = el.querySelector('.hi-target'), at = targetOf(ctx.character);
  const v = quiet || !at ? null : shownTarget(ctx.character, at, ctx.now());
  prop(box, 'hidden', !v);
  if (!v) return;
  const img = box.querySelector('img'), src = headPathFor(v.kind) || '';
  if (img.getAttribute('src') !== src) attr(img, 'src', src);
  prop(img, 'hidden', !src);
  text(box.querySelector('.hi-target-name'), v.name);
  text(box.querySelector('.hi-target-lv'), v.level);
  cls(box, 'is-boss', v.boss);
  patchBleed(box.querySelector('.hi-bleed'), ctx.doc, v.hp > 0 ? bleedOn(ctx.character, v.unit) : 0);
  patchGauge(box.querySelector('.hh-gauge'), v.hp, v.maxHp, whole(v.hp) + ' / ' + whole(v.maxHp));
}
