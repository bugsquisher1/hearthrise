// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/ultimates.js — THE NEXT FIVE ULTIMATE ABILITIES (Tyler, 2026-12-27; the first three are abilities.js and status.js).
//
// LIVING FLAME (abilities.js `blazes`, src/data/roads.js FLAME): while the hero burns (statuses.js `ablaze`), what its fire abilities hit burns too, and that fire
//   jumps to the nearest others, on a clock and from each enemy that falls. Each stack knows how often its fire has moved on (`gen`), and past FLAME.steps it goes no farther, so
//   a pack never burns down by itself.
// GET BEHIND ME (abilities.js `rescues`): the tank covers the most hurt other hero (statuses.js `coversPm`): that share of each monster's blow at it lands on
//   the tank, and what is loose on it turns on the tank. Nobody changes tile: the run there and back is the screen's.
// NOTHING WASTED (`spendsSaved`): healing past full Health is kept on the caster's cooldowns ('~saved', permille of a full Health bar), and the burst spends it all.
// BLEED THEM DRY (`drains`): what the caster's own Bleeds still had to give, landed at once, a share stronger.
// (WHITE OUT is rows alone: statuses.js `blinds`, read by shooters.js, targeting.js and monster-spells.js.)
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random: nothing here draws a die.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES } from '../../data/abilities.js';
import { COVER, FLAME, SAVED } from '../../data/roads.js';
import { STATUSES } from '../../data/statuses.js';
import { slotsFor } from './conditions.js';
import { landHit, PIPE_TOP } from './damage.js';
import { makeEvent } from './events.js';
import { cheb, dist2, los } from './grid.js';
import { noteMove } from './imbue-tally.js';
import { stepsOn } from './amount.js';
import { healTaken } from './heal-cut.js';
import { applyStatus, statusRow } from './status.js';
import { engaged, turnFrom } from './targeting.js';

const int = (v) => Math.floor(Number(v) || 0);
const stacks = (m) => (Array.isArray(m.statuses) ? m.statuses : []);
const burns = (st) => st.left > 0 && !!STATUSES[st.s] && STATUSES[st.s].key === 'burning';

/* ── Living Flame ── */
const blowOf = (inst, u) => (stepsOn(inst) ? PIPE_TOP : Math.max(1, int(u.maxHit)));
/* hero `u` sets monster `m` alight with fire that has moved on `gen` times */
function light(inst, sc, u, m, gen) {
  applyStatus(inst, m, statusRow(FLAME.status), { u: u.id, maxHit: blowOf(inst, u), runeTier: 1 }, sc);
  for (const st of stacks(m)) if (burns(st) && st.src === u.id) st.gen = gen;
}
const ablaze = (u) => stacks(u).some((st) => STATUSES[st.s] && STATUSES[st.s].kindles === true && st.left > 0);
/** A fire ability of hero `u` has struck `m`, which still stands: it burns while the hero does. */
export function kindle(inst, sc, u, m) { if (u.roads && m.alive === true && ablaze(u)) light(inst, sc, u, m, 0); }

/* the fire of hero `u` on `from` moves on to the nearest others that don't burn for it yet, as fire that has moved `gen` times */
function moveOn(inst, sc, u, from, gen) {
  if (gen > FLAME.steps) return;
  const near = engaged(inst, u).filter((m) => m !== from && m.alive && !stacks(m).some((st) => burns(st) && st.src === u.id) && cheb(m, from) <= FLAME.r && los(inst.grid, from, m))
    .sort((a, b) => (dist2(a, from) - dist2(b, from)) || (a.id - b.id)).slice(0, FLAME.most);
  if (!near.length) return;
  const emit = sc.emit;
  sc.emit = (ev) => emit(ev.type === 'status_on' ? Object.assign({}, ev, { from: from.id }) : ev);
  try { for (const m of near) light(inst, sc, u, m, gen); } finally { sc.emit = emit; }
  noteMove(inst, u, 'living_flame', near.length);
}
/** Monster `dead` has just fallen, to a blow of `element` from `by`: its fire moves on to the nearest others. */
export function spreadFlame(inst, sc, dead, by, element) {
  for (const u of inst.world.units) {
    if (!u.roads || u.alive !== true || !ablaze(u)) continue;
    const own = stacks(dead).filter((st) => burns(st) && st.src === u.id);
    if (own.length || (by === u && element === 'ember')) moveOn(inst, sc, u, dead, own.length ? Math.min(...own.map((st) => int(st.gen))) + 1 : 1);
  }
}
/** Hero `u`'s fire this sub-step (abilities.js castAbilities): while it burns, every FLAME.everyMs each of its fires jumps, with nobody fallen. */
export function flameDue(inst, sc, u) {
  const st = u.roads ? stacks(u).find((x) => x.s === FLAME.on && x.left > 0) : null, stood = st ? STATUSES[FLAME.on].durationMs - st.left : 0;
  if (stood <= 0 || stood % FLAME.everyMs) return;
  /* (who burns as it jumps: fire that lands now jumps next time) */
  const lit = engaged(inst, u).filter((m) => m.alive).map((m) => [m, stacks(m).filter((x) => burns(x) && x.src === u.id)]).filter(([, own]) => own.length).sort(([a], [b]) => a.id - b.id);
  for (const [m, own] of lit.map(([m, own]) => [m, Math.min(...own.map((x) => int(x.gen)))])) moveOn(inst, sc, u, m, own + 1);
}

/* ── Get Behind Me ── */
/** The share of a monster's blow of `n` at hero `target` the hero who covers it takes: { u, n }, or null. */
export function coverOf(inst, target, n) {
  const st = stacks(target).find((s) => s.left > 0 && STATUSES[s.s] && STATUSES[s.s].coversPm > 0 && s.src !== target.id);
  const u = st ? inst.world.units.find((x) => x.id === st.src && x.alive === true) : null;
  const took = u ? Math.floor((n * STATUSES[st.s].coversPm) / 1000) : 0;
  return took > 0 ? { u, n: took } : null;
}
/** What is loose on the hero the tank covers turns on the tank, as long as the cover holds. */
export function comeAtMe(inst, sc, u, t) {
  const on = engaged(inst, u).filter((m) => m.target === t.id).sort((a, b) => dist2(a, t) - dist2(b, t) || a.id - b.id);
  if (on.length) turnFrom(inst, sc, u, on[0], statusRow('behind_me').durationMs, COVER.turns);
}

/* ── Nothing Wasted ── */
const KEPT = '~saved';
const spender = (inst, u) => { const h = inst.heroes && inst.heroes[u.id]; return !!h && slotsFor(h, 'ability').some((r) => ABILITIES[r.slot.action.id] && ABILITIES[r.slot.action.id].spendsSaved > 0); };
/** `over` of a heal of `u`'s on `t` was past full Health: kept, up to two full bars, by a hero with the ability on its bar. */
export function saveOver(inst, u, t, over) {
  if (!(over > 0) || !u || !u.roads || !spender(inst, u)) return;
  const was = savedOf(u), now = Math.min(SAVED.most, was + Math.floor((over * 1000) / Math.max(1, int(t.maxHp))));
  if (now > was) u.cds = Object.assign({}, u.cds || {}, { [KEPT]: now });
}
/** What hero `u` has saved, permille of a full Health bar. */
export const savedOf = (u) => (u.cds && Number.isInteger(u.cds[KEPT]) ? u.cds[KEPT] : 0);
/** What the burst of `row` lands with everything saved, permille of its own number; the store is empty after it. */
export function spendSaved(u, row) {
  const n = savedOf(u);
  if (n) { u.cds = Object.assign({}, u.cds); delete u.cds[KEPT]; }
  return 1000 + Math.floor((n * row.spendsSaved) / row.hitPm);
}

/* ── Bleed Them Dry ── */
const mine = (u, st) => st.left > 0 && st.src === u.id && !!STATUSES[st.s] && (STATUSES[st.s].key === 'bleed' || STATUSES[st.s].key === 'deep_wound');
/** Does monster `m` bleed from a wound of hero `u`'s? */
export const bleedsFor = (u, m) => stacks(m).some((st) => mine(u, st));
/** Every wound of `u`'s on `m` gives what it had left, `pm` permille of it, in one hit a wound's kind. Answers what landed. */
export function drain(inst, sc, u, m, pm) {
  const sum = new Map();
  for (const st of stacks(m)) {
    if (!mine(u, st)) continue;
    const row = STATUSES[st.s], left = st.left >= st.next ? 1 + Math.floor((st.left - st.next) / row.everyMs) : 0;
    sum.set(st.s, (sum.get(st.s) || 0) + (left * (row.tick[0] + row.tick[1]) * st.scale * (Number.isInteger(st.pw) ? st.pw : 1000)) / 2000000);
  }
  m.statuses = stacks(m).filter((st) => !mine(u, st));
  let got = 0;
  for (const [id, n] of sum) {
    sc.emit(makeEvent('status_off', sc.atMs, { t: m.id, status: id }));
    if (m.alive === true && n > 0) got += landHit(inst, sc, u, m, stepsOn(inst) ? (n * pm) / 1000 : Math.max(1, Math.floor((n * pm) / 1000)), STATUSES[id].damageType, { id, dot: true, ...(STATUSES[id].pierces ? { pierces: true } : {}) }).dmg;
  }
  return got;
}
/** Hero `u` drinks from an enemy it has just emptied (`drinksPm` of its own maximum Health). */
export function drinkUp(inst, sc, u, row) {
  const got = Math.min(healTaken(u, Math.floor((int(u.maxHp) * row.drinksPm) / 1000)), int(u.maxHp) - int(u.hp));
  if (got > 0) { u.hp = int(u.hp) + got; sc.emit(makeEvent('heal', sc.atMs, { u: u.id, t: u.id, amount: got, ability: row.id })); }
}
