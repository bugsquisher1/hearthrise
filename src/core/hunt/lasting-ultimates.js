// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/lasting-ultimates.js — THE FOUR ULTIMATE ABILITIES THAT GO ON AFTER THE CAST (Tyler, 2026-12-28: "every Ultimate a defining moment"). Each is a
// row with a `tree` in src/data/abilities.js and the few lines of its own here.
//
// HAMMERFALL (Landslide, `leap` with a `patch`): the hero lands in the middle of a pack and the ground stays broken: what stands on it is slow and strikes at half
//   (statuses.js broken_ground, unsteady).
// LET IT FLY (Thresher, statuses.js `whirlsMs`): both axes circle the hero, and everyone near bleeds. The hero fights with its fists until they are back (`barePm`).
// SHORT FUSE (Arrow Storm, `fuses`): what a lit arrow stands in runs from the party (statuses.js `flees`), then goes off among its own.
// BREAKING WAVE (Hearthkeeper, `wave`): it heals the party, washes its curses off, and carries the enemies away from the healer.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { ABILITIES } from '../../data/abilities.js';
import { STATUSES } from '../../data/statuses.js';
import { stepsOn } from './amount.js';
import { PIPE_TOP } from './damage.js';
import { movable } from './drag.js';
import { makeEvent, trackStep } from './events.js';
import { cheb, dist2, los } from './grid.js';
import { noteMove } from './imbue-tally.js';
import { stackWith } from './last-ultimates.js';
import { burst, round } from './late-ultimates.js';
import { clearGoal, landable, occupancy, reachWithin, setDown, setGoal, takenBy } from './movement.js';
import { isHero } from './sides.js';
import { applyStatus, statusRow } from './status.js';
import { hasEffect } from './status-effects.js';
import { engaged } from './targeting.js';
import { livingHeroesOf } from './unit-index.js';

const blowOf = (inst, u) => (stepsOn(inst) ? PIPE_TOP : Math.max(1, Math.floor(Number(u.maxHit) || 1)));

/* ── Hammerfall ── */
/** The enemy hero `u` leaps to within `reach` tiles: the one with the most others round it, the farther on a tie (a pack it is not in yet). */
export function crashAim(inst, u, reach, r, skip) {
  const mons = engaged(inst, u).filter((m) => m.alive), full = (m) => mons.filter((o) => cheb(o, m) <= r).length;
  return mons.filter((m) => !skip(m) && dist2(u, m) <= reach * reach && los(inst.grid, u, m)).map((m) => ({ m, n: full(m) }))
    .sort((a, b) => b.n - a.n || dist2(b.m, u) - dist2(a.m, u) || a.m.id - b.m.id).map((x) => x.m)[0] || null;
}

/* ── Let It Fly ── */
/* the axes of hero `u` pass everyone near it this sub-step: a share of its blow each, and a wound */
function axesDue(inst, sc, u) {
  const st = stackWith(u, 'whirlsMs');
  if (!st) return;
  const row = STATUSES[st.s], stood = row.durationMs - st.left;
  if (stood <= 0 || stood % row.whirlsMs) return;
  for (const m of round(inst, u, u, row.sweepsWide)) {
    if (m.alive !== true || !los(inst.grid, u, m)) continue;
    noteMove(inst, u, 'let_fly', burst(inst, sc, u, m, 'let_fly', row.whirlsPm, 0));
    /* (one wound at a time: its stacks stay with the hero's own strikes) */
    if (m.alive === true && !(m.statuses || []).some((s) => s.s === 'bleed' && s.src === u.id)) applyStatus(inst, m, statusRow('bleed'), { u: u.id, maxHit: blowOf(inst, u), runeTier: 1 }, sc);
  }
}

/* ── Short Fuse ── */
const F = ABILITIES.short_fuse.fuses;
const fuseOn = (m) => (m.statuses || []).find((st) => st.s === 'fused' && st.left > 0) || null;
/** The arrow in `m` goes off, if one is in it: on everything beside it, and on `m` too while it stands. */
export function blowFuse(inst, sc, m) {
  const st = fuseOn(m), u = st && inst.world.units.find((x) => x.id === st.src);
  if (!st) return;
  m.statuses = m.statuses.filter((x) => x !== st);
  sc.emit(makeEvent('status_off', sc.atMs, { t: m.id, status: 'fused' }));
  if (!u || u.alive !== true) return;
  for (const o of round(inst, u, m, F.r)) if (o.alive === true) noteMove(inst, u, 'short_fuse', burst(inst, sc, u, o, 'short_fuse', F.hitPm, 0));
}
/** A lit arrow of `u`'s is in `m`: it runs. A boss never does (status.js applyStatus). */
export const lightFuse = (inst, sc, u, m) => { if (m.alive === true) applyStatus(inst, m, statusRow('panicked'), { u: u.id }, sc); };
/** Monster `m` runs: to the tile it can reach that is farthest from every hero (roles.js positionMonsters). */
export function runAway(inst, m, repathMs) {
  if (m.aiMs > 0 && m.goal) return;
  m.aiMs = repathMs; m.queued = false;
  const heroes = livingHeroesOf(inst), far = (x, y) => Math.min(...heroes.map((h) => dist2(h, { x, y })));
  let best = [m.x, m.y], bd = heroes.length ? far(m.x, m.y) : 0;
  for (const [x, y] of reachWithin(inst, m, F.steps).tiles) { const d = far(x, y), open = d > bd && !takenBy(inst, m, x, y); if (open) { bd = d; best = [x, y]; } }
  if (best[0] === m.x && best[1] === m.y) clearGoal(m); else setGoal(inst, m, best[0], best[1]);
}
/** Is monster `m` running? */
export const runs = (m) => hasEffect(m, 'flees');

/* ── Breaking Wave ── */
/** The wave of hero `u` carries each of `foes` that may be moved up to `far` tiles straight away from it, the farthest first, as far as the ground is free. */
export function washAway(inst, sc, u, foes, far) {
  for (const m of foes.filter((o) => o.alive === true && movable(inst, o)).sort((a, b) => dist2(b, u) - dist2(a, u) || a.id - b.id)) {
    const sx = Math.sign(m.x - u.x), sy = Math.sign(m.y - u.y), dx = Math.abs(m.x - u.x), dy = Math.abs(m.y - u.y);
    /* (mostly to one side: that way first, the slant when a wall or a body is in it) */
    const ways = dx > 2 * dy ? [[sx, 0], [sx, sy]] : dy > 2 * dx ? [[0, sy], [sx, sy]] : [[sx, sy], [sx, 0], [0, sy]];
    occupancy(inst);
    let at = { x: m.x, y: m.y };
    for (let i = 0; i < far; i++) {
      const next = ways.map(([x, y]) => ({ x: at.x + x, y: at.y + y })).find((p) => {
        if ((p.x === at.x && p.y === at.y) || !landable(inst, m, p.x, p.y) || !los(inst.grid, at, p)) return false;
        return !takenBy(inst, m, p.x, p.y);
      });
      if (!next) break;
      at = next;
    }
    if (at.x === m.x && at.y === m.y) continue;
    setDown(inst, m, at.x, at.y); m.queued = false;
    sc.track(trackStep(m.id, m.x, m.y, sc.atMs));
  }
}

/** What goes on for hero `u` this sub-step (abilities.js castAbilities): its axes pass, its arrows go off. */
export function lastingDue(inst, sc, u) {
  if (!u.roads || !isHero(u)) return;
  axesDue(inst, sc, u);
  for (const m of inst.world.units) { const st = m.alive === true ? fuseOn(m) : null; if (st && st.src === u.id && STATUSES.fused.durationMs - st.left >= STATUSES.fused.burstsMs) blowFuse(inst, sc, m); }
}
