// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-kind.js — WHAT A STORED CARD TELLS besides a hunt: a training session, a climb of the Burning Tower or a descent
// into the Catacombs. The window's name asks before the report's code is there (./hunt-summary-iron.js), so it stands alone. Pure.
// ════════════════════════════════════════════════════════════════════════
import { runRulesOf } from '../../data/tower.js';

/** 'train', 'climb', 'descent', or '' for a hunt (one still on is a hunt whatever its ground: its card is the running one). */
export function endKindOf(card) {
  if (!card || card.live) return '';
  if (card.train) return 'train';
  const run = runRulesOf(card.hunt);
  return !run ? '' : run.family === 'catacomb' ? 'descent' : 'climb';
}
