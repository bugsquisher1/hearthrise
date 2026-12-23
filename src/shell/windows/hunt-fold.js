// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-fold.js — THE HUNTS LIST'S FOLDS, split from hunts.js: the grounds far above the hero wait behind one line at the
// list's foot, and (new interface only, ?ui=iron) the outgrown ones wait behind another (critic audit 2026-12-21 P2-3: at Level 40 the list
// was ten grounds, six of them outgrown). Display only: a press opens a fold, and any hero may enter any ground.
// ════════════════════════════════════════════════════════════════════════
import { fitWords } from '../hunt-list.js';
import { t } from '../../render/player-text.js';

/* A ground whose first Level is more than this above the hero waits behind one line of the list (2026-12-18: a Level 1 hero read 18 grounds to
   Level 150, 14 of them "Far above level"). */
export const FOLD_OVER_LEVELS = 10;
/**
 * THE LIST'S ORDER: { near, far, past }, each in band order. `near` what the hero hunts at (in range, a little above), the `advised` and every far
 * ground in `keep` (the plan, where it hunts or has hunted); `past` the outgrown, after them, records or not, so a high hero's own grounds are
 * never under every one it has left; `far` the ones behind the line at the list's foot. With no Level known nothing folds. Pure.
 */
export function foldRows(list, level, keep = new Set(), advised = new Set()) {
  const out = { near: [], far: [], past: [] };
  for (const r of list) {
    const fit = advised.has(r.hunt) ? null : fitWords(r, level);
    (fit && fit.tone === 'below' ? out.past : fit && r.band[0] - level > FOLD_OVER_LEVELS && !keep.has(r.hunt) ? out.far : out.near).push(r);
  }
  return out;
}
/** The line over the folded grounds: how many, from which Level; pressed again it hides them. Pure. */
export const foldWords = (far, open) => t(open ? 'hunts.far_hide' : 'hunts.far_more', { count: far.length, level: Math.min(...far.map((r) => r.band[0])) });
/** The line over the folded outgrown grounds: how many; pressed again it hides them. Pure. */
export const pastWords = (low, open) => t(open ? 'hunts.past_hide' : 'hunts.past_more', { count: low.length });
/** The outgrown grounds that fold (two or more of them, so a fold never hides one line behind one line): every one but `stay` (the pick, the plan's,
    where the hero or its party is, the one a link named). Pure. */
export const lowRows = (past, stay) => { const low = past.filter((r) => !stay.has(r.hunt)); return low.length > 1 ? low : []; };
export const FOLD = Object.freeze({ hunt: '~far' });
export const PAST = Object.freeze({ hunt: '~past-fold' });   // its own key: the Outgrown heading's is '~past' (hunts-iron.js head), and a list draws one line a key (H167)
