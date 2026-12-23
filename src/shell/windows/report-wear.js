// src/shell/windows/report-wear.js: AN UPGRADE GOES ON FROM THE HUNT REPORT (town review 2026-12-23 T103: "Upgrade for Ada Thorn" over a lone
// Deposit, whose press put the upgrade away). The find picked under Loot Kept is judged as Equip Upgrades judges it (../loot-for.js), for the
// heroes whose own bag holds it; the press is the Inventory's one `equip` intent, and its bar follows.
//   wearerOf(holders, item)     { hero, ops } the first of them it is an upgrade for now, or null
//   wornBy(heroes, item)        the hero wearing it, or null
//   wearFind(hero, ops)         the press
import { judgeFor } from '../loot-for.js';
import { equipOps, handsDropped } from '../bag-model.js';
import { wearBlock } from '../gear-gate.js';
import { tidyBarAfterSwap } from '../bar-assign.js';
import { bagOf, equipmentOf, skillsOf } from '../../session/item-sections.js';

/** @returns {{ hero: any, ops: Record<string, string|null> } | null} */
export function wearerOf(holders, item) {
  for (const hero of holders) {
    const j = judgeFor(hero, item);
    if (!j || j.verdict !== 'upgrade' || wearBlock(hero, item, j.slot)) continue;
    const eq = equipmentOf(hero) || {}, ops = equipOps(j.slot, item, eq, { bag: bagOf(hero), skills: skillsOf(hero) });
    if (!handsDropped(j.slot, ops, eq)) return { hero, ops };   // a two-handed weapon that takes a shield off is asked about in the Inventory
  }
  return null;
}

export const wornBy = (heroes, item) => heroes.find((h) => Object.values(equipmentOf(h) || {}).includes(item)) || null;

export async function wearFind(hero, ops) {
  const r = await hero.edgeIntent('equip', { equip: ops });
  if (!r || !r.ok) return r;
  const bar = await tidyBarAfterSwap(hero, ops);
  return bar && !bar.ok ? bar : r;
}
