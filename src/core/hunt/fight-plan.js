// src/core/hunt/fight-plan.js - THE PLAN A FIGHT OPENS ON, and the items and monster rows it reads by it (split from combat-sim.js,
// 2026-12-24, which re-exports fightItems and fightRows). PURE ESM.
import { trainOf } from './training.js';
import { towerOf } from './tower.js';
import { roomOf } from './boss-room.js';
import { riskOf, deepestStep } from './danger.js';
import { huntPlayOf, swingRows } from './play-rows.js';
import { scaleItems } from '../gear-stats.js';

/* THE DANGER SCALE'S PLAN (src/core/hunt/danger.js): the leader's stance and the step it starts at (the party leader's hero's, else the
   first standing hero's), or null: a world off the scale, and always on a yard, a room or the Tower. Read once, when the world opens, and
   by fightItems. Off the scale a ground plays its rows as written (no dial). */
export function planOf(ground, heroes) {
  if (trainOf(ground) || towerOf(ground) || roomOf(ground)) return null;
  const lead = heroes.find((h) => !!h && h.lead === true) || heroes[0];
  const plan = riskOf(lead);
  return plan && { ...plan, step: Math.min(plan.step, deepestStep(ground, plan.risk, plan.limit)) };   // a hold from past the top opens there only on Bold
}
/* The Depth Limit the instance froze (one number on every member: hr_hunt_instance_read `depth_limit`), read at every settle, so no world stores it. */
export const limitOf = (members) => { const m = members.find((x) => !x.left && Number.isInteger(x.hero.depthLimit)); return m ? m.hero.depthLimit : null; };
const onPlan = (ground, members) => !!planOf(ground, (members || []).slice().sort((a, b) => (a.key < b.key ? -1 : 1)).map((m) => (m.frozen ? m.frozen.hero : m.hero) || {}));

/**
 * THE ITEMS A FIGHT ON `ground` READS (lane/scale-early-grounds, 2026-11-23): the scale view (src/core/gear-stats.js scaleItems) only
 * when its world opens on a plan (planOf, the one rule the world itself opens by), the catalogue as written for every other fight.
 * `members`: input rows ({ key, hero }) or a start point's frozen peers ({ key, frozen: { hero } }), read in key order as the engine
 * reads them. The server freezes one stance an instance and overlays it on every member, so a standing world carries the same answer.
 * One door for every reader of a member's gear: the edge settle (accrue-hunt.js), the start point's frozen peers (hunt-settle.js) and
 * the browser's live view (live-engine.js). fightRows: the monster rows its swings read by the same plan (play-rows.js swingRows), which
 * a start point's frozen peers are priced against (hunt-settle.js frozenAt), never the catalogue's on a formula ground's scale.
 */
export const fightItems = (items, ground, members) => (items && ground && onPlan(ground, members) ? scaleItems(items, ground) : items);
export const fightRows = (ground, members) => (ground ? swingRows(ground.id, huntPlayOf(ground.id), onPlan(ground, members)) : null);
