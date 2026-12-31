// ════════════════════════════════════════════════════════════════════════
// src/shell/hit-swap.js — WHAT A HERO'S HITS BECOME WITH ANOTHER PIECE ON (owner 2026-12-25: "min/max hits ... so people can truly theorycraft").
//   hitsAfter(row, item)   a verdict's row (item-verdicts.js) and its item as { basic: [least, most], basicPm, abilitiesPm, healsPm, hitPm }
//                          (hit-numbers.js hitChange), or null for a hero who can't wear it, wears it already, or is not loaded
//                          `fed`: with a cooked meal at work, for a weapon that feeds on them (data/tuning-spork.js), a worn one too
//   groundHit(row, item)   { ground, pm }: the change in damage on the first ground of the hero's Level, where a real weapon adds a bonus (data/amount.js
//                          firstArm), or null for a hero past those grounds and where nothing changes
//   changePct(pm)          a change in thousandths as it is said, "+1.5%"
// The worn set, two hands and all, is the verdict's own (setAfter), and every amount the engine's. Display only.
// ════════════════════════════════════════════════════════════════════════
import { dec } from '../data/lang.js';
import { MINUS } from '../render/format.js';
import { pieceById } from '../session/piece-sections.js';
import { setAfter } from './item-verdicts.js';
import { groundChange, hitChange, hitHeroOf, swapped } from './hit-numbers.js';
import { AMOUNT } from '../data/amount.js';
import { DANGER_GROUNDS } from '../data/danger.js';



function both(row, item, fed) {
  if (!row || !row.slot || row.need || row.ammo || row.copy || (row.verdict === 'worn' && !fed) || row.verdict === 'cannot') return null;
  const { cs, eq } = row.hero, now = hitHeroOf(cs, { eq, slot: null, piece: null });
  if (!now) return null;
  return [now, swapped(now, hitHeroOf(cs, { eq: setAfter(item, row.hero, row.slot).eq, slot: row.slot, piece: item.piece ? pieceById(cs, item.piece) : null }))];
}
export function hitsAfter(row, item, fed = false) { const b = both(row, item, fed); return b && hitChange(b[0], fed ? { ...b[1], fed } : b[1]); }

const FIRST = Object.freeze(Object.keys(AMOUNT.firstArm.to).map((id) => [id, DANGER_GROUNDS[id]]).reverse());
export function groundHit(row, item) {
  const lv = row && row.hero ? row.hero.level : 0, at = FIRST.find(([, r]) => lv >= r.entryLevel && lv <= r.topLevel), b = at && both(row, item), pm = b ? groundChange(b[0], b[1], at[0]) : 0;
  return pm ? { ground: at[0], pm } : null;
}

export const changePct = (pm) => (pm ? (pm > 0 ? '+' : MINUS) + dec(Math.abs(pm) / 10) + '%' : '0%');
