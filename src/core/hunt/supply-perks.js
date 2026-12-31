// ============================================================
// src/core/hunt/supply-perks.js — A CRAFTED SUPPLY'S OWN EFFECT, IN THE FIGHT (src/data/supply-perks.js; Tyler 2026-12-25)
//
//   grantMeal(inst, u, line, sc)       a food or drink was used (consumables.js use): its status lands, when the hero's own stock paid
//   grantShot(inst, u, m, line, top, sc)   a basic attack on `m` landed (damage.js), paid with `line`: the metal's status lands
//   honeLine(h)                        the line a melee swing is paid with: the whetstone worn, while the hunt still carries one (member.js wear)
//   strikes(inst, sc, u, m, dmg, top)  a hero's own attack or ability took `dmg` HP: what its meal and drink do with it
// (a walk's pace and a cooldown under one: status-effects.js paceOf, coolOf)
//
// A SHOP SUPPLY GIVES NOTHING: only a line paid from the hero's own stock (`source: 'own'`, action-rules.js resolveLine) does.
// ONE MEAL AND ONE DRINK at a time: the eater's older stack of the same kind goes as the new one lands (statuses.js `supply`). A party effect
// (Turnip Juice) an ally laid is that ally's, and stays.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ============================================================

import { STATUSES } from '../../data/statuses.js';
import { MEAL_PERKS, CHARGE_PERKS } from '../../data/supply-perks.js';
import { applyStatus, tuneStacks } from './status.js';
import { healTaken } from './heal-cut.js';
import { makeEvent } from './events.js';
import { isAlly } from './sides.js';
import { SOURCE_MOST_PM } from './amount.js';
import { mealTimes } from './status-effects.js';

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const stacksOf = (u) => (Array.isArray(u.statuses) ? u.statuses : []);
/* (one tick of a laid burn or bleed is a share of its hero's blow: PIPE_TOP on the scale, damage.js) */
const from = (u, top) => ({ u: u.id, maxHit: Math.max(1, Math.floor(Number(top) || 1)), runeTier: 1 });

export function grantMeal(inst, u, line, sc) {
  const p = line.source === 'own' && own(MEAL_PERKS, line.id) ? MEAL_PERKS[line.id] : null;
  if (!p) return;
  const row = STATUSES[p.status];
  const old = stacksOf(u).filter((s) => s.src === u.id && s.s !== row.id && STATUSES[s.s].supply === row.supply);
  if (old.length) {
    u.statuses = stacksOf(u).filter((s) => !old.includes(s));
    for (const s of old) if (!u.statuses.some((x) => x.s === s.s)) sc.emit(makeEvent('status_off', sc.atMs, { t: u.id, status: s.s }));
  }
  for (const a of p.party ? inst.world.units.filter((x) => x === u || (x.alive === true && isAlly(u, x))) : [u]) applyStatus(inst, a, row, from(u, 1), sc);
}

export function grantShot(inst, u, m, line, top, sc) {
  const p = line && line.source === 'own' && own(CHARGE_PERKS, line.id) ? CHARGE_PERKS[line.id] : null;
  if (!p) return;
  const on = p.on === 'self' ? u : m, row = STATUSES[p.status];
  if (row.mendsPm) mendLowest(inst, u, row, sc);
  else if (on.alive === true) applyStatus(inst, on, row, from(u, top), sc);
}

export function honeLine(h) {
  const id = h && typeof h.ammo === 'string' && /_whetstone$/.test(h.ammo) ? h.ammo : null, line = id && h.hs && h.hs.bag ? h.hs.bag[id] : null;
  return line && line.left > 0 ? { id, source: 'own' } : null;
}

/* FIRST LIGHT: the living hero lowest on health (ties by id) gets a share of its own max Health back */
function mendLowest(inst, u, row, sc) {
  let t = null;
  for (const a of inst.world.units) if (a.alive === true && (a === u || isAlly(u, a)) && a.hp < a.maxHp && (!t || a.hp * t.maxHp < t.hp * a.maxHp)) t = a;
  if (t) heal(u, t, Math.max(1, Math.floor((t.maxHp * row.mendsPm) / 1000)), row.id, sc);
}

function heal(u, t, n, id, sc) {
  const got = Math.max(0, Math.min(healTaken(t, n), Math.floor(t.maxHp) - Math.floor(t.hp)));
  if (!got) return;
  t.hp = Math.floor(t.hp) + got;
  sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: t.id, amount: got, ability: id }));
}

export function strikes(inst, sc, u, m, dmg, top) {
  for (const s of stacksOf(u)) {
    const row = STATUSES[s.s];
    if (!(s.left > 0) || !row.supply) continue;
    const x = mealTimes(u, s);
    if (row.onHit && m.alive === true) applyStatus(inst, m, STATUSES[row.onHit], from(u, top * x), sc);
    /* (a slow divides: the strength that takes `x` times as much off the monster's hits as the plain one, both past the ceiling) */
    const slow = x > 1 && Math.min(SOURCE_MOST_PM, STATUSES[row.onHit]?.slowPm || 0) / 1000;
    if (slow) tuneStacks(m, row.onHit, u.id, Math.round((1000 * x) / (1 - (x - 1) * slow)));
    if (row.leechPm > 0 && u.alive === true) heal(u, u, Math.floor((dmg * row.leechPm * x) / 1000), row.id, sc);
  }
}
