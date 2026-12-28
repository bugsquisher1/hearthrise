// ============================================================
// src/core/hunt/ground-danger.js — WHAT A GROUND'S MONSTERS DO DEEP ON BOLD (src/data/ground-danger.js has the rows, the why and the curve).
//
//   dangerNow    the ground's row at the step in force and how far along its curve it is, or null (another stance, too shallow, no row)
//   harderBy     what a monster's blow at a hero is multiplied by (damage.js landHit)
//   protectorOf  the one living monster that protects its pack, or null (landHit; the hunt view's mark)
//   sparedPm     what a protector spares the others, permille (guardedBy, and the hunt view's words)
//   guardedBy    what is left of a blow at one of the others, as a factor (landHit)
//   focusOrder   archers: the hero the most of them are on comes first (monster-roles.js reachPick); focusOf names that hero for the hunt view
//   joinersNow   next_pack: how many walk in now, 0 before the fight is long enough (pull-cycle.js)
//
// It draws no die and stores nothing: every answer is read off the world, so a hunt watched and a hunt closed play the same. It imports data only
// (an import from damage.js or targeting.js here is a loop that stops the page).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================
import { DANGER_GROUNDS, RISKS, DEPTHS, DEEP } from '../../data/danger.js';
import { groundDangerOf, DANGER_CURVE } from '../../data/ground-danger.js';
import { MONSTERS } from '../../data/monsters.js';
import { MONSTER_ROLES } from '../../data/monster-roles.js';
import { isHero, isMonster } from './sides.js';

const { from, full, to } = DANGER_CURVE;
/* A pair [at `full`, at `to`] at Depth `d`: up from nothing at `from`, then in a straight line to its second number. */
const at = (pair, d) => (d <= full ? (pair[0] * (d - from)) / (full - from) : pair[0] + ((pair[1] - pair[0]) * (Math.min(d, to) - full)) / (to - full));

/** @returns {{ row: any, d: number } | null} the ground's danger at the step in force */
export function dangerNow(inst) {
  const w = inst.world, id = inst.ground && inst.ground.id, row = groundDangerOf(id);
  if (!row || !w || !Object.hasOwn(RISKS, w.risk) || RISKS[w.risk].breakOff !== false) return null;
  const d = DEPTHS + (w.danger - DANGER_GROUNDS[id].topStep) / DEEP.stepsPerDepth;
  return d > from ? { row, d } : null;
}

const roleIdOf = (inst, m) => { const r = (inst.monsters || MONSTERS)[m.kind]; return r && Object.hasOwn(MONSTER_ROLES, r.role) ? r.role : null; };

/** What monster `m`'s blow at a hero is multiplied by: 1 where nothing says otherwise. */
export function harderBy(inst, m) {
  const now = dangerNow(inst), role = now && roleIdOf(inst, m), pair = role && (now.row.hits[role] || now.row.hits.all);
  return pair ? 1 + at(pair, now.d) / 1000 : 1;
}

const PROTECTS = Object.freeze(['warder', 'brute']);
/** The living monster of pocket `p` that protects the others: its warder, else its first brute; null where no pack has one. */
export function protectorOf(inst, p) {
  const now = dangerNow(inst);
  if (!now || now.row.kind !== 'protector') return null;
  let best = null, rank = PROTECTS.length;
  for (const u of inst.world.units) {
    if (!u.alive || !isMonster(u) || u.pocket !== p) continue;
    const r = PROTECTS.indexOf(roleIdOf(inst, u));
    if (r >= 0 && r < rank) { rank = r; best = u; }
  }
  return best;
}
/** What the others of a protector's pack are spared at the step in force, permille; 0 on any other ground. */
export const sparedPm = (inst) => { const now = dangerNow(inst); return now && now.row.kind === 'protector' ? at(now.row.guards, now.d) : 0; };
/** What is left of a blow at monster `m`, as a factor: 1 for the protector itself, and for everyone once it is down. */
export function guardedBy(inst, m) {
  const pm = sparedPm(inst), g = pm ? protectorOf(inst, m.pocket) : null;
  return g && g !== m ? 1 - pm / 1000 : 1;
}

const aimsBack = (inst, m) => { const r = roleIdOf(inst, m); return !!r && MONSTER_ROLES[r].reach === 'back'; };
/** How many of the monsters that aim at the back row are on hero `h`, `but` aside. */
const archersAt = (inst, h, but) => { let n = 0; for (const u of inst.world.units) if (u !== but && u.alive && isMonster(u) && u.target === h.id && aimsBack(inst, u)) n++; return n; };
/** ALL AT ONE HERO: `m`'s order over the heroes it may aim at, whoever the most of the others are on first, then the most wounded, then its own order `own`.
    Its own order as it is on any other ground, or for a monster that doesn't aim at the back row. */
export function focusOrder(inst, m, own) {
  const now = dangerNow(inst);
  if (!own || !now || now.row.kind !== 'archers' || !aimsBack(inst, m)) return own;
  return (a, b) => archersAt(inst, b, m) - archersAt(inst, a, m) || a.hp * b.maxHp - b.hp * a.maxHp || own(a, b);
}
/** The hero the archers picked: the one two or more of them are on, or null (the hunt view's mark). */
export function focusOf(inst) {
  const now = dangerNow(inst);
  if (!now || now.row.kind !== 'archers') return null;
  let best = null, most = 1;
  for (const h of inst.world.units) if (h.alive && isHero(h)) { const n = archersAt(inst, h, null); if (n > most) { most = n; best = h; } }
  return best;
}

/** How many of the next pack walk in on a fight `ms` long: 0 until it is long enough, and on any other ground. */
export function joinersNow(inst, ms) {
  const now = dangerNow(inst);
  return now && now.row.kind === 'next_pack' && ms >= now.row.afterS * 1000 ? Math.round(at(now.row.joins, now.d)) : 0;
}
/** Does this ground's next pack ever walk in here (so the fight's length is worth counting)? */
export const hears = (inst) => { const now = dangerNow(inst); return !!now && now.row.kind === 'next_pack'; };
