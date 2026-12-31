// ============================================================
// src/core/hunt/status-effects.js — WHAT A UNIT'S STATUSES DO NOW (the general status system's one reader, lane/e2-e3-statuses, E2)
//
// Every engine reader of a status effect asks here, never a status by name: damage.js (takenPm, dealtPm, armorPm, slowPm, quickPm), heal-cut.js
// (healCutPm), monster-spells.js (silence). The rows and their keys are src/data/statuses.js's.
//
// effectPm(u, field)  a unit's value of one effect, permille, over its keys (statuses.js STATUS_KEYS):
//                       strongest  the largest (by size) live stack of the key, alone
//                       add        each row's strongest live stack, the rows added, held to the key's capPm (by size, sign kept)
//                     then the keys summed. A GROUND stack (burning ground) is its holder's patch, never an effect on the holder.
// stackValue          one stack's value of one field: a slow at its landing's tier (statuses.js slowAt), a heal cut on a hero at its
//                     guard (floor(healCutPm.hero x scale / 1000)), a monster's whole, every other field the row's own number
// hasEffect(u, flag)  a live stack whose row carries `flag` (silence)
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random. Draws nothing.
// ============================================================

import { STATUSES, STATUS_KEYS, slowAt } from '../../data/statuses.js';
import { HUNT_TUNING } from '../../data/hunt-tuning.js';
import { isHero } from './sides.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const rowOfStack = (st) => (st && own(STATUSES, st.s) ? STATUSES[st.s] : null);
const n = (v) => (Number.isInteger(v) ? v : 0);

/* ONE READER A FIELD: a stack's value of it, permille, on unit `u` */
const VALUE = Object.freeze({
  takenPm: (u, row) => n(row.takenPm),
  dealtPm: (u, row) => n(row.dealtPm),
  armorPm: (u, row) => n(row.armorPm),
  slowPm: (u, row, st) => slowAt(row, st.scale),
  quickPm: (u, row) => n(row.quickPm),
  speedPm: (u, row) => n(row.speedPm),
  healPm: (u, row) => n(row.healPm),
  gainPm: (u, row) => n(row.gainPm),
  coolPm: (u, row) => n(row.coolPm),
  costPm: (u, row) => n(row.costPm),
  wardPm: (u, row) => n(row.wardPm),
  healCutPm: (u, row, st) => (!row.healCutPm ? 0
    : isHero(u) ? Math.floor((row.healCutPm.hero * (Number.isInteger(st.scale) ? st.scale : 1000)) / 1000) : row.healCutPm.monster),
  /* A WIND-UP'S SLOW (monster-spells.js begin, damage.js slowedWindup): the stack's slow at its wind-up share (`wu`, a branch's: Slowing
     Frost) or else its own share (`pw`); `windupStepsPm` the same, only from a stack that names a wind-up share (the Danger scale reads
     a plain slow as steps off the unit's blows, never on its wind-up) */
  windupSlowPm: (u, row, st) => Math.trunc((slowAt(row, st.scale) * (Number.isInteger(st.wu) ? st.wu : Number.isInteger(st.pw) ? st.pw : 1000)) / 1000),
  windupStepsPm: (u, row, st) => (Number.isInteger(st.wu) ? Math.trunc((slowAt(row, st.scale) * st.wu) / 1000) : 0),
});
/* the fields a stack's own share (`pw`, a branch's status strength: status.js tuneStacks) moves: what it does to blows and swings */
const POWERED = new Set(['takenPm', 'dealtPm', 'armorPm', 'slowPm']);

/** One stack's value of `field` on unit `u`, permille (0 when its row has none; throws on a field no reader knows). A stack tuned by a
    branch (`pw`, permille) does that share of it. */
export function stackValue(u, row, st, field) {
  const f = VALUE[field];
  if (!f) throw new Error('status-effects: no reader for ' + field);
  const v = f(u, row, st);
  return v && POWERED.has(field) && Number.isInteger(st.pw) ? Math.trunc((v * st.pw) / 1000) : v;
}

/** Unit `u`'s value of one effect `field` now, permille: its keys summed, each counted by its combine rule. 0 with none. `standing`
    (lane/signatures-batch-4): effects held beside its stacks, [{ key, id, v }] (a worn Signature's aura, signature-auras.js auraEffects),
    each counted as the strongest stack of a row `id` of stacking key `key`, so it adds to that key's rows under the key's cap. `only`: the
    rows of that stacking key alone (what a hero's guards take off, apart from its own Stand Fast: damage.js guardedPm). `most`: what one
    status may add at the most, permille (its card's number on the Danger scale, amount.js SOURCE_MOST_PM); a cost stays whole. */
export function effectPm(u, field, standing, only, most = Infinity) {
  const list = u && Array.isArray(u.statuses) ? u.statuses : NO_STACKS;
  const held = Array.isArray(standing) ? standing : NO_STACKS;
  if (!list.length && !held.length) return 0;
  /* NONE OR ONE STACK COUNTS, nearly every ask: the keys' sum is that stack's value under its key's cap */
  if (!held.length) {
    let one = 0, key = '', many = false;
    for (const st of list) {
      const row = rowOfStack(st);
      if (!row || row.ground || !(st.left > 0) || (only && row.key !== only)) continue;
      const v = Math.min(most, stackValue(u, row, st, field));
      if (v && one) { many = true; break; }
      if (v) { one = v; key = row.key; }
    }
    if (!many) {
      const cap = one && STATUS_KEYS[key].combine === 'add' ? STATUS_KEYS[key].capPm : null;
      return Number.isInteger(cap) && Math.abs(one) > cap ? Math.sign(one) * cap : one;
    }
  }
  /* key -> { best } (a strongest key) or key -> Map(row id -> best) (an add key) */
  let keys = null;
  for (const e of held) keys = foldStanding(keys, e);
  for (const st of list) {
    const row = rowOfStack(st);
    if (!row || row.ground || !(st.left > 0) || (only && row.key !== only)) continue;
    const v = Math.min(most, stackValue(u, row, st, field));
    if (!v) continue;
    if (!keys) keys = new Map();
    const add = STATUS_KEYS[row.key].combine === 'add';
    const slot = add ? row.key + '\u0000' + row.id : row.key;
    const was = keys.get(slot);
    if (was === undefined || Math.abs(v) > Math.abs(was)) keys.set(slot, v);
  }
  if (!keys) return 0;
  let total = 0;
  const added = new Map();
  for (const [slot, v] of keys) {
    const cut = slot.indexOf('\u0000');
    if (cut < 0) { total += v; continue; }
    const key = slot.slice(0, cut);
    added.set(key, (added.get(key) || 0) + v);
  }
  for (const [key, v] of added) {
    const cap = STATUS_KEYS[key].capPm;
    total += Number.isInteger(cap) && Math.abs(v) > cap ? Math.sign(v) * cap : v;
  }
  return total;
}

const NO_STACKS = Object.freeze([]);

/** WAS MONSTER `u` JUST PULLED (statuses.js `pulled`: Reap)? The one question for whatever reads a pull: a Trait, a Talent, a move. */
export const wasPulled = (u) => Array.isArray(u.statuses) && u.statuses.some((st) => { const r = rowOfStack(st); return !!r && r.pulled === true && st.left > 0; });

/** Is monster `u`'s every resistance gone now (statuses.js `bares`: Unwrite)? */
export const isBare = (u) => Array.isArray(u.statuses) && u.statuses.some((st) => { const r = rowOfStack(st); return !!r && r.bares === true && st.left > 0; });

/** The permille of a blow unit `u` still takes under its hard shells (statuses.js keepPm: the smallest live one), 1000 with none. */
export function keptPmOf(u) {
  const list = u && Array.isArray(u.statuses) ? u.statuses : NO_STACKS;
  let pm = 1000;
  for (const st of list) { const row = rowOfStack(st); if (row && row.keepPm < pm && st.left > 0) pm = row.keepPm; }
  return pm;
}
/* one standing effect into the keys map (effectPm): its slot as a row of its key, the larger by size kept */
function foldStanding(keys, e) {
  if (!e || !Number.isInteger(e.v) || e.v === 0 || !own(STATUS_KEYS, e.key)) return keys;
  const m = keys || new Map();
  const slot = STATUS_KEYS[e.key].combine === 'add' ? e.key + '\u0000' + e.id : e.key;
  const had = m.get(slot);
  m.set(slot, had !== undefined && Math.abs(had) >= Math.abs(e.v) ? had : e.v);
  return m;
}

/** True when unit `u` carries a live stack whose row has `flag` (silence). */
export function hasEffect(u, flag) {
  const list = u && Array.isArray(u.statuses) ? u.statuses : null;
  if (!list) return false;
  for (const st of list) { const row = rowOfStack(st); if (row && !row.ground && row[flag] === true && st.left > 0) return true; }
  return false;
}

/** Does unit `u` do nothing of its own now: Stunned, or running from the party (statuses.js `stuns`, `flees`)? */
export const isHeld = (u) => hasEffect(u, 'stuns') || hasEffect(u, 'flees');

/** A unit's walking speed now, millitiles a second (movement.js): its own, raised by a drink's or cut by broken ground (statuses.js speedPm). */
export function paceOf(u) {
  const pm = u.statuses && u.statuses.length ? effectPm(u, 'speedPm') : 0;
  return pm ? Math.floor((u.speed * (1000 + pm)) / 1000) : u.speed;
}

/** A cooldown of `ms` that hero `u` starts now (abilities.js), cut by a drink's (coolPm), up to a whole sub-step. */
export function coolOf(u, ms) {
  const pm = effectPm(u, 'coolPm'), step = HUNT_TUNING.stepMs;
  return pm > 0 ? Math.ceil((ms * (1000 - pm)) / (1000 * step)) * step : ms;
}

/** Is a blow by hero `u` at monster `m` a Critical Hit whatever its chance (statuses.js `sureFor`: a shot at something in the air)? A tick never is. */
export const sureCrit = (u, m, tag) => !(tag && tag.dot) && Array.isArray(m.statuses) && m.statuses.length > 0
  && m.statuses.some((st) => st.left > 0 && STATUSES[st.s] && !!STATUSES[st.s].sureFor && STATUSES[st.s].sureFor.includes(u.weaponType));
