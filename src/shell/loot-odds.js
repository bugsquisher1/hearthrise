// ════════════════════════════════════════════════════════════════════════
// src/shell/loot-odds.js — WHAT A KILL CAN DROP AT EACH OF A GROUND'S 20 DEPTHS, for the Hunts window's Loot tab (?ui=iron).
//
//   dropScale(hunt, depth, n)      how many times a drop row's written chance a kill there rolls it at, for a party of n (1 off the Depth scale)
//   oddsAt(chance, scale, share)   that a kill drops the item for someone in the party: the roller's cap, then the party's share of it
//   partyShare(kits)               (item id) => the part of an item's chance the party lands, 0 to 1. A kill's drops are rolled by its heroes one share
//                                  each, and a hero lands a piece of its own fighting style whole, another weight's plain armor or another kind of plain weapon in part, the rest never
//   sealOf(hunt, n, rarity)        the ground's Rare Seal, or its Very Rare Seal ('very_rare', null while the ground rolls none): { chance(depth), slots: [{ slot, traits: [ids] }], ranks(depth): [{ rank, pct }], next(depth):
//                                  { rank, depth } | null }, or null where no Rare rolls. The chance is the party's, with no pity or luck in it
//   signaturesOn(hunt)             [{ id, name, slot, monster, chance, rule }]: the Signatures that drop there, `chance` a kill of `monster`, any Depth
//
// Reading only: each number is the engine's own function (src/core/drops.js, trait-roll.js, signature-roll.js roll by them). Pure.
// ════════════════════════════════════════════════════════════════════════
import { DANGER_GROUNDS } from '../data/danger.js';
import { DROP_HOURS, chanceOf } from '../data/drop-hours.js';
import { HUNT_GROUNDS } from '../data/hunt-grounds.js';
import { MONSTERS } from '../data/monsters.js';
import { SIGNATURES } from '../data/signatures.js';
import { effectiveDropChance } from '../core/drops.js';
import { depthRarePm, killsHeadHour } from '../core/drop-rate.js';
import { dangerDial, wholePullPay } from '../core/hunt/danger.js';
import { lootShareOf } from '../core/prize-fit.js';
import { homesOn, killChance } from '../core/signature-chance.js';
import { groundCells, rankDepthsOf } from '../render/source-names.js';
import { stepAt } from './depth-math.js';

const heroes = (n) => Math.max(1, Math.min(4, n));

export const dropScale = (hunt, depth, n) => (DANGER_GROUNDS[hunt] ? dangerDial(HUNT_GROUNDS[hunt], stepAt(hunt, depth), heroes(n)).dropPm / 1000 : 1);

export const oddsAt = (chance, scale, share = 1) => effectiveDropChance({ ch: chance }, { depthPm: 1000 * scale }) * share;

/** `kits`: each hero's worn set (item-sections.js equipmentOf), null for one whose gear is not known: it is left out of the reading. */
export function partyShare(kits) {
  const known = kits.filter(Boolean).map((k) => lootShareOf(k));
  return (id) => (known.length ? known.reduce((sum, of) => sum + (of ? of({ id }) : 1), 0) / known.length : 1);
}

export function sealOf(hunt, n, rarity = 'rare') {
  if (!DROP_HOURS.rolls.includes(rarity)) return null;
  const row = DANGER_GROUNDS[hunt], cells = row ? Object.entries(groundCells(hunt)) : [];
  if (!cells.length) return null;
  const g = HUNT_GROUNDS[hunt], base = chanceOf(DROP_HOURS.rarity[rarity].everyHours, killsHeadHour(g));
  const opens = rankDepthsOf(hunt).map((depth, i) => ({ rank: i + 1, depth })), topPct = DROP_HOURS.topRankPm / 10;
  return {
    chance: (depth) => { const s = stepAt(hunt, depth); return base * depthRarePm(hunt, s) / 1000 * wholePullPay(g, s, heroes(n)); },
    slots: cells.map(([slot, traits]) => ({ slot, traits })),
    ranks: (depth) => { const top = opens.filter((o) => o.depth <= depth).length; return top > 1 ? [{ rank: top - 1, pct: 100 - topPct }, { rank: top, pct: topPct }] : [{ rank: 1, pct: 100 }]; },
    next: (depth) => opens.find((o) => o.depth > depth) || null,
  };
}

export function signaturesOn(hunt) {
  const g = HUNT_GROUNDS[hunt];
  return g ? Object.entries(homesOn(hunt)).flatMap(([monster, list]) => list.map((x) => ({ id: x.id, name: SIGNATURES[x.id].name, slot: x.slot, rule: SIGNATURES[x.id].tip,
    monster: (MONSTERS[monster] || {}).name || monster, chance: killChance(g, monster) * x.often }))).filter((x) => x.chance > 0) : [];
}
