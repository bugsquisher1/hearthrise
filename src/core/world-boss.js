// ============================================================
// src/core/world-boss.js — THE WORLD BOSS'S POINTS, the browser's and the measuring tool's twin of the server's rule (1562-world-boss.sql
// hr_world_boss_points; tests/world-boss-db.mjs holds the two equal). The server writes every point; nothing here is ever sent.
//
// PURE ESM: no DOM, no clock.
// ============================================================

import { WORLD_BOSS } from '../data/world-boss.js';
import { EVENT_GROUNDS, PAY } from '../data/danger.js';
import { gapPayRatio } from './hunt/danger.js';

const G = EVENT_GROUNDS[WORLD_BOSS.hunt];

/** The step a party whose highest Level is `level` is measured from: the room's reference step, the room's levelSteps a Level over its reference Level. */
export const calledStep = (level) => G.refStep + G.levelSteps * (level - G.refLevel);

/** The points one fall at `step` is worth to a party whose highest Level is `level`, whole. */
export function pointsOfFall(step, level) {
  const gap = Math.min(PAY.gapMax, Math.trunc(step) - calledStep(level));
  return Math.max(1, Math.round(WORLD_BOSS.fallPoints * gapPayRatio(gap, PAY.payStepXp)));
}
