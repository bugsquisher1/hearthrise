// ════════════════════════════════════════════════════════════════════════
// src/core/hunt/big-moves.js — THE LEAP AND THE GATHER: an Ultimate and a Signature that move someone (Tyler, 2026-12-25: "more sick skills
// like this chain pull").
//
// A LEAP (src/data/roads.js LEAP, the Hammer's Hammerfall): Anvil Drop reaches as far as LEAP.reach, the hero lands on a free tile beside
// its target, and every other monster in the fight within LEAP.r of where it lands takes a share of the blow. Whatever it lands near is Stunned.
// A target that was on an ally who is no tank turns on the hero for LEAP.turnsMs after its Stun (Tyler, 2026-12-25: a leap that peels for the shooters).
// As a hook (drag.js hookTo): a hero with Chase off holds its position, and one whose leader is still walking its pull in leaves nobody
// behind, so either takes only what its weapon reaches.
// A GATHER (src/data/signatures.js `gathers`, Updraft): the monsters near the middle of the wearer's Fireball are set down inside it before
// it lands, and every monster inside is LIFTED off the ground, Stunned until the blast drops it (`holdMs` past the Stun's own second). On real parties
// five or six of seven monsters already stand in the fire, so the pull alone was seldom seen (Tyler, 2026-12-25). It takes what a pull may (drag.js):
// never a boss, a Brute or a Warder, never out of the monster's own area, never without a clear line. ITS OWN CLOCK (`clockMs`, Tyler, 2026-12-25:
// "cooldowns that match the power"): '~r:<id>' on the wearer's cooldowns, from a cast that moved or lifted somebody. Until it ends the spell is an ordinary one.
// A THROW (src/data/roads.js LOOP, the Axes' Let It Fly): Harrow, or the Windrow in its place, strikes everything in sight within LOOP.r tiles, then what still
// stands again for a share as the axes come back.
// STRUCK TWICE (roads.js TWICE), the same way: the Volley's javelins torn back out (RIP), a Skewer that bursts, launches what stands round its target and Stuns it
// until it is down (FLING), a Raking Shot whose arrows go off (FUSE), a Cross Cut run past every foe in reach and back (DASH). Nobody changes its tile.
// PAGES (the Grimoire's Loose Binding): a foe that falls under a hero's curses gives them to the nearest other one, on a clock of their own ('~r:pages').
// A WAVE (WAVE, the Staff's Breaking Wave): a Circle of Renewal, on its own clock ('~r:wave'), also strikes and Stuns what stands within WAVE.r tiles. The heal
// never waits for anything: with the clock running, or a mate mid-move, the Circle is only a heal.
// HEROES TAKE TURNS: a leap, a throw or a ready lift waits BIG_APART_MS after a party mate's ('~big' on the mate's cooldowns), so two never land on top of each other.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random: nothing here draws a die.
// ════════════════════════════════════════════════════════════════════════
import { isMove } from '../../data/abilities.js';
import { ALWAYS_ON, PAGES } from '../../data/roads.js';
import { STATUSES } from '../../data/statuses.js';
import { SIGNATURES } from '../../data/signatures.js';
import { trackStep } from './events.js';
import { noteMove } from './imbue-tally.js';
import { cheb, dist2, los, tileKey } from './grid.js';
import { movable } from './drag.js';
import { landable, occupancy, setDown, standable, unitById } from './movement.js';
import { covers } from './shapes.js';
import { applyStatus, copyAfflictions, statusRow, stretchStatus } from './status.js';
import { engaged } from './targeting.js';
import { sideOf } from './sides.js';
import { livingOf } from './unit-index.js';

/** May hero `u` leap away from where it stands (Chase on, and its leader not still walking a pull in)? */
export function mayLeap(inst, u) {
  const lead = unitById(inst, inst.world.leader);
  return u.chase === true && !(lead && lead !== u && lead.alive === true && lead.path.length > 0);
}

/** Hero `u` onto the free tile beside monster `m` nearest to it; a hero already beside it, or with no free tile, stays where it is. */
export function leapTo(inst, u, m, sc) {
  u.target = m.id;
  if (cheb(u, m) <= 1) return;
  occupancy(inst);
  let best = null;
  for (let y = m.y - 1; y <= m.y + 1; y++) for (let x = m.x - 1; x <= m.x + 1; x++) {
    if (!standable(inst, u, m.pocket, x, y) || !los(inst.grid, { x, y }, m)) continue;
    const d = dist2({ x, y }, u);
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best) return;
  setDown(inst, u, best.x, best.y);
  sc.track(trackStep(u.id, u.x, u.y, sc.atMs));
}

/** The other monsters a leap on `m` strikes, from where `u` landed, in id order. */
export const nearLanding = (inst, u, m, r) => engaged(inst, u).filter((o) => o !== m && o.alive && cheb(o, u) <= r && los(inst.grid, u, o)).sort((a, b) => a.id - b.id);

/** Does a thrown axe reach monster `o` from hero `u`: nothing stands between them (its ring asks only how far). */
export const inThrow = (inst, u, o) => los(inst.grid, u, o);

/** An Ultimate that changes an ability, by the effect that does it (roads.js ALWAYS_ON): the id the Hunt Report counts it under (imbue-tally.js). */
export const BIG_ID = Object.freeze(Object.fromEntries(Object.values(ALWAYS_ON).map((a) => [a.fx[0].k, a.id])));

/** What hero `u`'s cast of `row` strikes twice with at `atMs` (roads.js TWICE), or null (one with a clock of its own, while that runs, too). */
export const twiceOf = (u, row, atMs) => (row.loop && !(row.loop.clockMs && readyAt(u, '~r:' + row.loop.how) > atMs) ? row.loop : null);
/** It has struck twice: its clock, when it has one, and the party's turn start. */
export function again(u, row, atMs) {
  if (row.loop.clockMs) clock(u, '~r:' + row.loop.how, atMs + row.loop.clockMs);
  tookTurn(u, atMs);
}

/** What hero `u`'s heal `row` sends out at `atMs`: the monsters its wave reaches, in id order (none: it sends no wave). */
export function waveOf(inst, u, row, atMs) {
  if (!row.wave || readyAt(u, WAVE_KEY) > atMs || mateMoves(inst, u, atMs)) return [];
  return engaged(inst, u).filter((o) => o.alive && dist2(o, u) <= row.wave.r * row.wave.r && los(inst.grid, u, o)).sort((a, b) => a.id - b.id);
}
/** The wave of `row` is out: its clock and the party's turn start, and every monster it may move is Stunned. */
export function waved(inst, sc, u, row, foes) {
  clock(u, WAVE_KEY, sc.atMs + row.wave.clockMs); tookTurn(u, sc.atMs);
  for (const m of foes) if (movable(inst, m)) stunFrom(inst, sc, u, m, row.wave.ms);
}

/** A landed leap's Stun on `m`, or a lift's: it runs from the landing, so the move's own time is on top. FOUR HEROES CAN'T HOLD ONE MONSTER FOREVER
    (2026-12-25): none lands on a monster still Stunned, nor for four seconds after one of these (`steady`). Far Hook's own Stun asks nothing. True when it landed. */
export function stunFrom(inst, sc, u, m, landMs) {
  if (m.alive !== true || (m.statuses || []).some((st) => (st.s === 'steady' || st.s === 'stunned') && st.left > 0)) return false;
  for (const id of ['stunned', 'steady']) {
    applyStatus(inst, m, statusRow(id), { u: u.id, maxHit: 1, runeTier: 1 }, sc);
    stretchStatus(m, id, u.id, landMs);
  }
  return true;
}

/** How long monster `m` is still Stunned (0: it isn't, or its kind never is). */
export const stunLeft = (m) => Math.max(0, ...(m.statuses || []).filter((st) => st.s === 'stunned').map((st) => st.left));

/** Monster `dead` has just fallen: the curses each hero with the pages held on it move to the nearest other monster in the fight, a share stronger.
    (Its status events say whom they came `from`, for the screen.) */
export function turnPages(inst, sc, dead) {
  if (!Array.isArray(dead.statuses) || !dead.statuses.length) return;
  for (const u of inst.world.units) {
    if (!u.roads || !(u.roads.pages > 0) || u.alive !== true || readyAt(u, PAGES_KEY) > sc.atMs || !dead.statuses.some((s) => s.src === u.id && s.left > 0 && STATUSES[s.s] && STATUSES[s.s].affliction === true)) continue;
    const to = engaged(inst, u).filter((m) => m !== dead && m.alive && dist2(m, dead) <= PAGES.r * PAGES.r && los(inst.grid, dead, m)).sort((a, b) => (dist2(a, dead) - dist2(b, dead)) || (a.id - b.id))[0];
    if (!to) continue;
    const emit = sc.emit;
    sc.emit = (ev) => emit(ev.type === 'status_on' ? Object.assign({}, ev, { from: dead.id }) : ev);
    try { copyAfflictions(inst, dead, [to], u.id, sc, 1000 + Math.round(u.roads.pages / 10)); } finally { sc.emit = emit; }
    noteMove(inst, u, BIG_ID.pages, 1);
    clock(u, PAGES_KEY, sc.atMs + PAGES.clockMs);
  }
}

const WAVE_KEY = '~r:wave', PAGES_KEY = '~r:pages';
const readyAt = (u, k) => (u.cds && Number.isInteger(u.cds[k]) ? u.cds[k] : 0);
const clock = (u, k, to) => { u.cds = Object.assign({}, u.cds || {}, { [k]: to }); };

/** What hero `u`'s worn Signature gathers on its cast of `row` at `atMs`: { of, r, holdMs, clockMs }, or null (its clock still running, too). */
export function gatherOf(u, row, atMs) {
  const s = typeof u.signature === 'string' && Object.prototype.hasOwnProperty.call(SIGNATURES, u.signature) ? SIGNATURES[u.signature].gathers : null;
  return s && isMove(row.id, s.of) && !(readyAt(u, '~r:' + u.signature) > atMs) ? s : null;
}

/** How long a big move keeps a party mate's waiting: its flight or its lift, and a breath. */
const BIG_APART_MS = 1200;

/** Must hero `u`'s cast of `row` wait for the big move a party mate has just made? */
export const waitsTurn = (inst, u, row, atMs) => (!!row.leap || !!row.tree || twiceOf(u, row, atMs) !== null || gatherOf(u, row, atMs) !== null) && mateMoves(inst, u, atMs);
const mateMoves = (inst, u, atMs) => livingOf(inst, sideOf(u)).some((o) => o !== u && readyAt(o, '~big') > atMs);
export const tookTurn = (u, atMs) => clock(u, '~big', atMs + BIG_APART_MS);

/** GATHER into the placed area `s` every monster of the fight within `r` tiles of its middle that stands outside it, the nearest first, each onto the free
    tile inside the area nearest to it (one with no free tile stays), then lift every one inside. */
export function gather(inst, u, s, { r, holdMs, clockMs }, sc) {
  const c = { x: s.ox, y: s.oy };
  const far = engaged(inst, u).filter((m) => m.alive && !covers(s, m.x, m.y) && dist2(m, c) <= r * r && movable(inst, m) && los(inst.grid, c, m))
    .sort((a, b) => (dist2(a, c) - dist2(b, c)) || (a.id - b.id));
  let took = false;
  for (const m of far) {
    const { mon, hero } = occupancy(inst);
    let best = null;
    for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) {
      if (!covers(s, x, y) || !landable(inst, m, x, y) || !los(inst.grid, c, { x, y })) continue;
      const k = tileKey(inst.grid, x, y);
      if ((mon.get(k) && mon.get(k) !== m) || (hero.get(k) || 0) > 0) continue;
      const d = dist2({ x, y }, m);
      if (!best || d < best.d) best = { x, y, d };
    }
    if (!best) continue;
    setDown(inst, m, best.x, best.y); m.queued = false; took = true;
    applyStatus(inst, m, statusRow('pulled'), { u: u.id, maxHit: 1, runeTier: 1 }, sc);
    sc.track(trackStep(m.id, m.x, m.y, sc.atMs));
  }
  for (const m of engaged(inst, u)) if (covers(s, m.x, m.y) && movable(inst, m) && stunFrom(inst, sc, u, m, holdMs)) took = true;
  if (took) { clock(u, '~r:' + u.signature, sc.atMs + clockMs); tookTurn(u, sc.atMs); }
}
