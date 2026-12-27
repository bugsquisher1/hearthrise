// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/ultimates.js — THE NEXT FIVE ULTIMATE ABILITIES (Tyler, 2026-12-27; the first three are abilities.js and status.js).
//
// LIVING FLAME (src/data/roads.js FLAME, the Wildfire's, always on): what the hero's fire abilities hit burns. An enemy that falls to that fire, or while
//   it burns, sets the nearest others alight. Each stack knows how often its fire has moved on (`gen`), and past FLAME.steps it goes no farther, so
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
import { applyStatus, statusRow } from './status.js';
import { engaged, turnFrom } from './targeting.js';

const int = (v) => Math.floor(Number(v) || 0);
const stacks = (m) => (Array.isArray(m.statuses) ? m.statuses : []);
const fire = (st) => !!STATUSES[st.s] && STATUSES[st.s].key === 'burning', burns = (st) => st.left > 0 && fire(st);

/* ── Living Flame ── */
const blowOf = (inst, u) => (stepsOn(inst) ? PIPE_TOP : Math.max(1, int(u.maxHit)));
/* hero `u` sets monster `m` alight with fire that has moved on `gen` times */
function light(inst, sc, u, m, gen) {
  applyStatus(inst, m, statusRow(FLAME.status), { u: u.id, maxHit: blowOf(inst, u), runeTier: 1 }, sc);
  for (const st of stacks(m)) if (burns(st) && st.src === u.id) st.gen = gen;
}
/** A fire ability of hero `u` has struck `m`, which still stands. */
export function kindle(inst, sc, u, m) { if (u.roads && u.roads.flame > 0 && m.alive === true) light(inst, sc, u, m, 0); }

/** Monster `dead` has just fallen, to a blow of `element` from `by`: its fire moves on to the nearest others. */
export function spreadFlame(inst, sc, dead, by, element) {
  for (const u of inst.world.units) {
    if (!u.roads || !(u.roads.flame > 0) || u.alive !== true) continue;
    /* (its last tick can be what killed it: that burn has no time left and still says how far the fire has come) */
    const own = stacks(dead).filter((st) => fire(st) && st.src === u.id);
    if (!own.length && !(by === u && element === 'ember')) continue;
    const gen = own.length ? Math.min(...own.map((st) => int(st.gen))) + 1 : 1;
    if (gen > FLAME.steps) continue;
    const near = engaged(inst, u).filter((m) => m !== dead && m.alive && !stacks(m).some((st) => burns(st) && st.src === u.id) && cheb(m, dead) <= FLAME.r && los(inst.grid, dead, m))
      .sort((a, b) => (dist2(a, dead) - dist2(b, dead)) || (a.id - b.id)).slice(0, FLAME.most);
    if (!near.length) continue;
    const emit = sc.emit;
    sc.emit = (ev) => emit(ev.type === 'status_on' ? Object.assign({}, ev, { from: dead.id }) : ev);
    try { for (const m of near) light(inst, sc, u, m, gen); } finally { sc.emit = emit; }
    noteMove(inst, u, 'living_flame', near.length);
  }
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
