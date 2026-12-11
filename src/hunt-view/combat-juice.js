// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/combat-juice.js — WHO EACH MONSTER IS AFTER, HOW HARD A BLOW LANDED, AND WHAT FLIES OFF IT (display only).
//
// PURE helpers for the hunt scene (scene.js), lane/hunt-atmosphere 2026-12-06 (Tyler: "make the existing things feel alive"):
//   aimsOf    a standing monster's AIM: the hero the ENGINE says it is attacking (its latest `target` event, else the
//             server snapshot's unit `target`), drawn where that hero stands this frame. `self` when it is the viewed hero.
//             Never a guess: a monster with no engine target, or whose target is not a standing hero, shows none.
//   weightOf  a damage number's weight: `heavy` when the blow took at least HIT_WEIGHT.heavyShare of the target's max HP
//             (the engine names no crit; a heavy blow is drawn the way ART_DIRECTION §11 draws a crit: gold, 1.35x, a pop)
//   chipsOf   the chips a landed blow throws (IMPACT_CHIPS): their tone by the blow's element, else who was struck
//   spin      a shot's turn on screen: its flight's angle less the way its art points (PROJECTILE.heading); a round shot is never turned
//   deathFx   a monster's death burst (DEATH_FX) by its kind, else its family; null keeps EVENT_FX.kill's poof
//   kickOf    the World's jolt at an instant (SCREEN_KICK) from the heavy blows on or by the viewed hero: whole art px
// Nothing here writes engine state or reads a client value another player could see.
// ════════════════════════════════════════════════════════════════════════
import { HIT_WEIGHT, IMPACT_CHIPS, PROJECTILE, DEATH_FX, SCREEN_KICK, HIT_FX } from '../data/hunt-vfx.js';
import { MONSTERS, monsterRangeOf } from '../data/monsters.js';
import { isSkill } from './clip-hook.js';

/**
 * @param {{unit: number, x: number, y: number, under?: boolean}[]} drawn  the units this frame draws (the viewed hero among them)
 * @param {(u: number) => number|undefined} targetOf  the engine's target for unit u
 * @param {(u: number) => boolean} isHero
 * @param {number|null} viewed
 * @returns {Map<number, {x: number, y: number, self: boolean}>}  monster unit -> its target hero's drawn tile
 */
export function aimsOf(drawn, targetOf, isHero, viewed) {
  const at = new Map();
  for (const d of drawn) if (!d.under) at.set(d.unit, d);
  const out = new Map();
  for (const d of drawn) {
    if (d.under || isHero(d.unit)) continue;
    const t = targetOf(d.unit);
    const h = Number.isInteger(t) && isHero(t) ? at.get(t) : null;
    if (h) out.set(d.unit, { x: h.x, y: h.y, self: t === viewed });
  }
  return out;
}

/** Is a blow of `amount` on a body of `hpMax` heavy? */
export function weightOf(amount, hpMax) {
  return Number.isFinite(amount) && Number.isFinite(hpMax) && hpMax > 0 && amount >= HIT_WEIGHT.heavyShare * hpMax;
}

/**
 * The chips of one landed blow, or null (a status tick throws none).
 * @param {{element?: string, dot?: boolean, key?: string, id?: string}} ev
 * @param {boolean} onHero  the struck unit is a hero
 * @returns {{tone: string, n: number, seed: number}|null}
 */
export function chipsOf(ev, onHero) {
  if (!ev || ev.dot) return null;
  const tone = (ev.element && IMPACT_CHIPS.element[ev.element]) || (onHero ? IMPACT_CHIPS.hero : IMPACT_CHIPS.monster);
  /* the spray's turn is the event's own (its key), so every client and every frame rate throws it the same way */
  let seed = 0;
  for (const c of String(ev.key || ev.id || '')) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
  return { tone, n: IMPACT_CHIPS.n, seed };
}

/** The angle to draw shot `id` at, flying at `angle` radians. */
export function spin(id, angle) {
  if (!Object.hasOwn(PROJECTILE.heading, id)) return angle;
  const h = PROJECTILE.heading[id];
  return h === null ? 0 : angle - h;
}

/** A monster's death burst by its kind, else its row's family, else null. */
export function deathFx(row, kind) {
  return (kind && DEATH_FX.kind[kind]) || (row && DEATH_FX.family[row.family]) || null;
}

/**
 * The World's jolt at `now`: the strongest kick still live, its size dying out over SCREEN_KICK.lifeMs (rounded up, so it
 * never fades to half a pixel), along SCREEN_KICK.steps. Whole art px; {x: 0, y: 0} at rest.
 * @param {{at: number, amp: number}[]} kicks  each heavy blow's landing instant and its size in art px
 * @param {number} now
 */
export function kickOf(kicks, now) {
  let best = 0, from = 0;
  for (const k of kicks) {
    const age = now - k.at;
    if (!(age >= 0 && age < SCREEN_KICK.lifeMs)) continue;
    const a = Math.ceil(k.amp * (1 - age / SCREEN_KICK.lifeMs));
    if (a > best) { best = a; from = k.at; }
  }
  if (!best) return { x: 0, y: 0 };
  const q = SCREEN_KICK.steps[Math.floor((now - from) / SCREEN_KICK.stepMs) % SCREEN_KICK.steps.length];
  return { x: q[0] * best, y: q[1] * best };
}

/** What flies before a blow lands (scene.js hit): the ability's own row (null: it strikes where it stands), else the role's bolt (the
    viewed hero's worn ammo by tier), else a monster's shot when it strikes from past the next tile (its kind's, its row role's, or a
    ranged row's). */
export function boltOf(ev, role, kind, far, worn) {
  if (Object.hasOwn(PROJECTILE.ability, ev.ability)) return PROJECTILE.ability[ev.ability];
  if (PROJECTILE.role[role]) return (worn && PROJECTILE.ammo[worn.ammo]) || PROJECTILE.role[role];
  const row = role === 'monster' ? MONSTERS[kind] : null;
  return (row && far ? PROJECTILE.kind[kind] || PROJECTILE.monster[row.role] || (monsterRangeOf(row) ? PROJECTILE.monster.shooter : null) : null) || null;
}

/** The spark a blow lands with: its ability's, a boss's, its element's, a skill blow's role trail (HIT_FX.skill), else (no dot) the
    crit's, the viewed hero's worn weapon's or the role's plain one. */
export function hitFxOf(ev, role, boss, worn) {
  const skill = !ev.dot && isSkill(ev) ? HIT_FX.skill[role] : null;
  return HIT_FX.ability[ev.ability] || (!ev.dot && boss ? HIT_FX.boss : null) || HIT_FX.element[ev.element] || skill
    || (ev.dot ? null : (ev.crit ? HIT_FX.crit : (worn && HIT_FX.weapon[worn.weapon]) || HIT_FX.role[role])) || null;
}

/** A death clip's length (its south frames at its fps), 0 without one. */
export function fallMs(book, id) {
  const c = id && book.sprite(id) && book.sprite(id).anims && book.sprite(id).anims.death;
  return c && c.fps ? Math.round((book.frames(id, 'death', 's') * 1000) / c.fps) : 0;
}

/** How long a one-shot effect plays (its frames at its fps); a loop shows for its row's lifeMs. */
export function fxLife(book, id, lifeMs) {
  const s = book.sprite(id);
  const clip = s.anims && s.anims.play;
  if (!clip || !clip.fps) return lifeMs || 500;
  if (clip.loop) return lifeMs || 1000;
  return Math.round((book.frames(id, 'play', 's') * 1000) / clip.fps);
}
