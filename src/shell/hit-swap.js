// ════════════════════════════════════════════════════════════════════════
// src/shell/hit-swap.js — WHAT A HERO'S HITS BECOME WITH ANOTHER PIECE ON (owner 2026-12-25: "min/max hits ... so people can truly theorycraft").
//   hitsAfter(row, item)   a verdict's row (item-verdicts.js) and its item as { basic: [least, most], basicPm, abilitiesPm, healsPm, hitPm }
//                          (hit-numbers.js hitChange), or null for a hero who can't wear it, wears it already, or is not loaded
//   changePct(pm)          a change in thousandths as it is said, "+1.5%"
// The worn set, two hands and all, is the verdict's own (setAfter), and every amount the engine's. Display only.
// ════════════════════════════════════════════════════════════════════════
import { dec } from '../data/lang.js';
import { MINUS } from '../render/format.js';
import { pieceById } from '../session/piece-sections.js';
import { setAfter } from './item-verdicts.js';
import { hitChange, hitHeroOf, swapped } from './hit-numbers.js';



export function hitsAfter(row, item) {
  if (!row || !row.slot || row.need || row.ammo || row.copy || row.verdict === 'worn' || row.verdict === 'cannot') return null;
  const { cs, eq } = row.hero, now = hitHeroOf(cs, { eq, slot: null, piece: null });
  if (!now) return null;
  return hitChange(now, swapped(now, hitHeroOf(cs, { eq: setAfter(item, row.hero, row.slot).eq, slot: row.slot, piece: item.piece ? pieceById(cs, item.piece) : null })));
}

export const changePct = (pm) => (pm ? (pm > 0 ? '+' : MINUS) + dec(Math.abs(pm) / 10) + '%' : '0%');
