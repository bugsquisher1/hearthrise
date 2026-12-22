// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-target.js — THE TARGET FRAME UNDER ?ui=iron (the approved sixth-pass Hunting HUD): the creature the viewed hero is
// fighting, its face, Level and health, under the place it is fought in. The target is the timeline's own, its
// health the timeline's at the instant shown (hunt-sections.js liveHpOf), so the frame and the bar over the creature's head never differ.
// Nothing is shown with no living target, or while the boss's own bar stands (boss-bar.js says the same thing larger).
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS, monsterLevelOf } from '../../data/monsters.js';
import { headPathFor } from '../../data/monster-art.js';
import { huntOf, liveHpOf } from '../../session/hunt-sections.js';
import { attr, cls, prop, text } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { gaugeHtml, patchGauge } from './bits.js';

const TARGETS = new WeakMap();   // CharacterSession -> { unit } of the hero's latest target; one watcher a session, never holding a ctx

function targetOf(cs) {
  const was = cs ? TARGETS.get(cs) : null;
  if (was || !cs) return was;
  const out = { unit: null };
  TARGETS.set(cs, out);
  const tl = cs.timeline;
  if (tl && typeof tl.subscribe === 'function') tl.subscribe((ev) => {
    /* the pick itself, or the hero's plain blow landing on it (a pick made before this page opened sent its event then); a cleave, a skill or a
       bleed marks nobody, as in the World (hunt-view/scene.js TARGET_FX) */
    const blow = ev && (ev.type === 'dmg' || ev.type === 'miss') && !ev.dot && !ev.follow && !ev.ability;
    if (!ev || !(ev.type === 'target' || blow) || !Number.isInteger(ev.t)) return;
    const h = huntOf(cs);
    if (h && h.hero && ev.u === h.hero.unit) out.unit = ev.t;
  });
  return out;
}

/** The frame's skeleton (built once). */
export function targetHtml() {
  return '<div class="hi-target ik-panel" role="group" aria-label="' + t('widgets.target') + '" hidden><span class="hi-target-face"><img alt="" draggable="false"></span>'
    + '<div><p class="hi-target-line"><b class="hi-target-name"></b><span class="hi-target-lv"></span></p>' + gaugeHtml('hp', t('widgets.health')) + '</div></div>';
}

/** The target as the frame shows it: { kind, name, level, boss, hp, maxHp } or null. Pure over the session. */
export function targetView(cs, unit) {
  const h = huntOf(cs);
  if (!h || h.ended || !Number.isInteger(unit)) return null;
  const x = h.units.get(unit), kind = (x && x.kind) || cs.timeline?.kindOf?.(unit), row = MONSTERS[kind];
  const hp = row ? liveHpOf(cs, unit, x ? x.hpMax : NaN) : null;
  if (!hp || hp.hp <= 0) return null;
  return { kind, name: row.name, level: monsterLevelOf(row), boss: !!row.boss, hp: hp.hp, maxHp: hp.maxHp };
}

/** Patch the frame; `quiet` while the boss's bar stands. */
export function patchTarget(el, ctx, quiet) {
  const box = el.querySelector('.hi-target'), at = targetOf(ctx.character);
  const v = quiet || !at ? null : targetView(ctx.character, at.unit);
  prop(box, 'hidden', !v);
  if (!v) return;
  const img = box.querySelector('img'), src = headPathFor(v.kind) || '';
  if (img.getAttribute('src') !== src) attr(img, 'src', src);
  prop(img, 'hidden', !src);
  text(box.querySelector('.hi-target-name'), v.name);
  text(box.querySelector('.hi-target-lv'), v.level ? t('hud.level') + ' ' + v.level : '');
  cls(box, 'is-boss', v.boss);
  patchGauge(box.querySelector('.hh-gauge'), v.hp, v.maxHp, whole(v.hp) + ' / ' + whole(v.maxHp));
}
