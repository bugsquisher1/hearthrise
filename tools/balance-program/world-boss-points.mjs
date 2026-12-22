// ============================================================
// tools/balance-program/world-boss-points.mjs — THE WORLD BOSS'S POINTS, the measuring tool's twin of the server's rule (1562-world-boss.sql
// hr_world_boss_points; tests/world-boss-db.mjs holds the two equal). The server writes every point; nothing here is ever sent.
//
// PURE ESM: no DOM, no clock.
// ============================================================

import { WORLD_BOSS } from '../../src/data/world-boss.js';
import { EVENT_GROUNDS, PAY } from '../../src/data/danger.js';

const G = EVENT_GROUNDS[WORLD_BOSS.hunt];

/** The step a party whose highest Level is `level` is measured from: the room's reference step, the room's levelSteps a Level over its reference Level. */
export const calledStep = (level) => G.refStep + G.levelSteps * (level - G.refLevel);

/** The points one fall at `step` is worth to a party whose highest Level is `level`, whole. A kill's pay stops falling at PAY.floor; a fall's worth
    does not, or a high-Level party would earn more by standing at a low step and felling him fast. */
export function pointsOfFall(step, level) {
  const gap = Math.min(PAY.gapMax, Math.trunc(step) - calledStep(level));
  return Math.max(1, Math.round(WORLD_BOSS.fallPoints * (1 + PAY.payStepXp) ** gap));
}
