// src/core/hunt/play-rows.js — THE MONSTER ROWS AN INSTANCE PLAYS, out of combat-sim.js (its under-600 rule): huntPlayOf below, and
// swingRows: the rows one swing reads. PURE ESM, dual-runtime.

import { HUNT_GROUNDS, CALLED_GROUNDS, monstersOn } from '../../data/hunt-grounds.js';
import { MONSTERS } from '../../data/monsters.js';
import { runRulesOf } from '../../data/tower.js';
import { formulaOn, formulaTable } from './monster-formula.js';
import { hallTable } from './hall-formula.js';
import { trialTable } from './trial-rows.js';
import { CLAN_BOSS } from '../../data/clan-boss.js';
import { callAttacksOf } from '../../data/foe-attacks.js';

/**
 * WHAT AN INSTANCE PLAYS ON `groundId`: { monsters }, the ONE door every reader of a monster row takes (world-step.js inst.monsters,
 * hunt-rewards.js ctx.monsters). The SAME answer on the server's settle and the browser's live view:
 *   monsters  a keyed hall's table with its switch on (its bosses on the formula, hall-formula.js), else the catalogue with the ground's
 *             own drop rows on its monsters (groundDropsOn: the Catacombs' wings), else null: the catalogue as written, so every other
 *             hunt reads exactly what it always read
 * THE BURNING TOWER (src/core/hunt/tower.js) answers null; its `monsters` are the floor standing's table, which simulateHuntInstance sets on
 * this answer floor by floor (a fresh object every call). How hard a ground plays is its Danger scale step (danger.js dangerDial), never a
 * row of its own here (the tier rows and the scaled hunts retired for the scale, lane/retire-tier-chain 2026-11-26).
 */
export function huntPlayOf(groundId) {
  if (runRulesOf(groundId)) return { monsters: null };
  return { monsters: trialTable(groundId) || hallTable(groundId, MONSTERS) || callTable(groundId) || groundDropsOn(groundId, MONSTERS) };
}

/* A CALLED ROOM'S ROWS with the attacks that have a Counter (foe-attacks.js CALL_ATTACKS): the called boss uses them in place of his row's spells,
   everything else his own. Null for any other ground, for a room whose boss has none, and while the attacks are switched off. */
const CALLED = new Map();
function callTable(groundId) {
  const g = Object.prototype.hasOwnProperty.call(CALLED_GROUNDS, groundId) ? CALLED_GROUNDS[groundId] : null;
  if (!g) return null;
  const own = [...monstersOn(g)].map((id) => [id, callAttacksOf(id)]).filter(([, a]) => a);
  if (!own.length) return null;
  if (!CALLED.has(groundId)) CALLED.set(groundId, Object.assign({}, MONSTERS, Object.fromEntries(own.map(([id, a]) => [id, Object.freeze({ ...MONSTERS[id], ...a })]))));
  return CALLED.get(groundId);
}

/* THE ROWS A SWING'S LOOT READS (combat-sim.js rewardSwing): the play's, or the instance's own table `rows` when it hands one (a drop-table
   fixture, tests/hunt-core/fixtures/play-ground.mjs) with the ground's own rows joined to ITS monsters. Since every open ground carries its
   sealed cache (1438) the play's table won over a fixture's edit (drop-tables' fresh-hero mutants escaped). An empty or absent table, or the
   catalogue itself, reads exactly what it always read; the fight's own rows stay the play's. */
export function lootRowsOf(groundId, play, rows) {
  const own = !!rows && rows !== MONSTERS && typeof rows === 'object' && Object.keys(rows).length > 0;
  if (!own || runRulesOf(groundId) || hallTable(groundId, MONSTERS)) return play.monsters || rows;
  return groundDropsOn(groundId, rows) || rows;
}

/* A GROUND'S OWN DROP ROWS (src/data/hunt-grounds.js `drops`: the Catacombs' wings, src/data/catacomb-wings.js; lane/r10-more-grounds): every
   monster that stands on the ground carries them after its own rows, so no earlier draw on the seeded stream moves (loot-bands.js), through the
   instance's one door to a monster row. Null for a ground with none, so every other hunt reads exactly what it always read. The unscaled
   table is built once a ground (the same rows every call, viewed or settled). */
const GROUND_DROPS = new Map();
function groundDropsOn(groundId, base) {
  const g = Object.prototype.hasOwnProperty.call(HUNT_GROUNDS, groundId) ? HUNT_GROUNDS[groundId] : null;
  if (!g || !Array.isArray(g.drops) || !g.drops.length) return null;
  if (base === MONSTERS && GROUND_DROPS.has(groundId)) return GROUND_DROPS.get(groundId);
  const out = Object.assign({}, base);
  for (const id of monstersOn(g)) if (out[id]) out[id] = { ...out[id], drops: (out[id].drops || []).concat(g.drops) };
  if (base === MONSTERS) GROUND_DROPS.set(groundId, out);
  return out;
}

/* On the Danger scale on a formula ground (monster-formula.js) every monster on its role's derived row (rewards read play.monsters: a
   derived row keeps its drops, coin and XP); anywhere else the play's own (null: the catalogue). */
export function swingRows(groundId, play, onScale, broken) {
  return Array.isArray(broken) && broken.length ? withoutBroken(ownRows(groundId, play, onScale), broken) : ownRows(groundId, play, onScale);
}
function ownRows(groundId, play, onScale) {
  return onScale && formulaOn(groundId) ? formulaTable(groundId, play.monsters || MONSTERS) : play.monsters;
}

/* THE CLAN BOSS WITH HIS BROKEN ATTACKS LEFT OUT (src/data/clan-boss.js; `broken`: the attack ids the server read for this clan's fight): one he
   is winding up as it breaks ends as a cast its row no longer lists does (monster-spells.js). Built once for each table and list. */
const WITHOUT = new WeakMap();
function withoutBroken(rows, broken) {
  const row = rows && rows[CLAN_BOSS.monster];
  if (!row || !Array.isArray(row.spells)) return rows;
  const key = broken.slice().sort().join(' ');
  let had = WITHOUT.get(rows);
  if (!had) WITHOUT.set(rows, had = new Map());
  if (!had.has(key)) had.set(key, Object.assign({}, rows, { [CLAN_BOSS.monster]: Object.freeze({ ...row, spells: row.spells.filter((id) => !broken.includes(id)) }) }));
  return had.get(key);
}
