// src/shell/windows/report-wear.js: AN UPGRADE GOES ON FROM THE HUNT REPORT (town review 2026-12-23 T103: "Upgrade for Ada Thorn" over a lone
// Deposit, whose press put the upgrade away). The find picked under Loot Kept is judged as Equip Upgrades judges it (../loot-for.js), for the
// heroes whose own bag holds it; the press is the Inventory's one `equip` intent, and its bar follows.
//   wearerOf(holders, item)     { hero, ops } the first of them it is an upgrade for now, or null
//   wornBy(heroes, item)        the hero wearing it, or null
//   planOf(holders, heroes, item, to)  the one press that puts it on: wearerOf's, else handed over by a holder (`from`), or null
//   itemSays(heroes, item)      what a piece Equip Upgrades has no word on is to them, in Item Details' verdict, or '' (H171: a boss's shield said nothing)
//   wearFind(ctx, plan, given)  the press; wearAll(ctx, left, given) every one that waits
import { judgeFor } from '../loot-for.js';
import { equipOps, handsDropped } from '../bag-model.js';
import { wearBlock } from '../gear-gate.js';
import { tidyBarAfterSwap } from '../bar-assign.js';
import { bagOf, equipmentOf, nameOf, skillsOf } from '../../session/item-sections.js';
import { giveItem } from '../../session/storage-intents.js';
import { huntOf } from '../../session/hunt-sections.js';
import { rowsFor } from '../item-verdicts.js';
import { ITEMS } from '../../data/items.js';
import { t } from '../../render/player-text.js';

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

/* ONE PRESS WHOEVER CARRIES IT (Tyler 2026-12-25: "is give even necessary anymore?"): an upgrade in another hero's bag was Give, then a second
   Equip. Both must be in town, and the piece goes over and on by the one press. */
const home = (h) => { const x = huntOf(h); return !x || x.ended; };
function handedOver(holders, hero, item) {
  const from = hero && home(hero) && !holders.includes(hero) ? holders.find(home) : null, j = from ? judgeFor(hero, item) : null;
  if (!from || !j || j.verdict !== 'upgrade' || wearBlock(hero, item, j.slot)) return null;
  const eq = equipmentOf(hero) || {}, ops = equipOps(j.slot, item, eq, { bag: [...(bagOf(hero) || []), { id: item, qty: 1 }], skills: skillsOf(hero) });
  return handsDropped(j.slot, ops, eq) ? null : { hero, ops, from };
}
/** The hero it is best for (`to`, a name) first, then one who carries it, then any other.
 * @returns {{ hero: any, ops: Record<string, string|null>, item: string, from?: any } | null} */
export function planOf(holders, heroes, item, to) {
  if (!holders.length || !ITEMS[item] || !ITEMS[item].slot) return null;
  const best = to ? heroes.find((h) => nameOf(h) === to) : null;
  let p = best ? (holders.includes(best) ? wearerOf([best], item) : handedOver(holders, best, item)) : null;
  if (!p) p = wearerOf(holders, item);
  for (const h of p ? [] : heroes) { p = handedOver(holders, h, item); if (p) break; }
  return p && { ...p, item };
}

/** @returns {string} */
export function itemSays(heroes, item) {
  const it = ITEMS[item];
  if (!it || !it.slot || it.slot === 'ammo') return '';
  const rows = rowsFor(item, heroes), row = ['best', 'tradeoff'].map((v) => rows.find((r) => r.verdict === v && !r.offRole)).find(Boolean);
  return row ? t(row.verdict === 'best' ? 'summary.for_upgrade' : 'summary.for_side', { name: row.hero.name }) : '';
}

export async function wearFind(ctx, p, given) {
  if (p.from) {
    const g = await giveItem(ctx.account, p.from, p.item, 1, p.hero);
    if (!g || !g.ok) return g;
    given(p);
  }
  const r = await p.hero.edgeIntent('equip', { equip: p.ops });
  if (!r || !r.ok) return r;
  const bar = await tidyBarAfterSwap(p.hero, p.ops);
  return bar && !bar.ok ? bar : r;
}
/** One after another, asked again after each: two of a kind go to two heroes. The first refusal ends it and is the answer.
 * @param {() => any[]} left  the plans that still stand, read from the heroes as they are now */
export async function wearAll(ctx, left, given) {
  let r = null; const done = new Set(), key = (p) => p.hero.slot + ':' + p.item;
  for (;;) {
    const p = left().find((x) => !done.has(key(x)));
    if (!p) return r;
    done.add(key(p)); r = await wearFind(ctx, p, given);
    if (!r || !r.ok) return r;
  }
}
