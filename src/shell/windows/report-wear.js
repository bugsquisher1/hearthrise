// src/shell/windows/report-wear.js: AN UPGRADE GOES ON FROM THE HUNT REPORT (town review 2026-12-23 T103: "Upgrade for Ada Thorn" over a lone
// Deposit, whose press put the upgrade away). The find picked under Loot Kept is judged as Equip Upgrades judges it (../loot-for.js), for the
// heroes whose own bag holds it; the press is the Inventory's one `equip` intent, and its bar follows.
//   wearerOf(holders, item)     { hero, ops } the first of them it is an upgrade for now, or null
//   wornBy(heroes, item)        the hero wearing it, or null
//   wearPress(holders, heroes, item, to)  the one press that puts it on: wearerOf's, else handed over by a holder (`from`), or null
//   whyOn(plan, heroes)         why it is that hero's, in a few words, or ''
//   itemSays(heroes, item)      what a piece Equip Upgrades has no word on is to them, in Item Details' verdict, or '' (H171: a boss's shield said nothing)
//   rarePlans(ctx, ids)         the opened Rares of `ids` Equip Upgrades puts on: Equip All wears them first, or the plain hood goes on and the Rare one stays
//   wearFind(ctx, plan, given)  the press; wearAll(ctx, left, given, rares) every one that waits
import { judgeFor } from '../loot-for.js';
import { equipOps, handsDropped, roleOfSet } from '../bag-model.js';
import { wearBlock } from '../gear-gate.js';
import { gearRead } from '../gear-use.js';
import { wearPlan } from '../widgets/upgrade-line.js';
import { tidyBarAfterSwap } from '../bar-assign.js';
import { bagOf, equipmentOf, nameOf, skillsOf } from '../../session/item-sections.js';
import { wornPiecesOf } from '../../session/piece-sections.js';
import { giveItem } from '../../session/storage-intents.js';
import { huntOf } from '../../session/hunt-sections.js';
import { huntEquipOf } from '../../session/hunt-equip-sections.js';
import { rowsFor, bestHero } from '../item-verdicts.js';
import { suitedWeight } from '../../data/hunt-roles.js';
import { weightOf } from '../../core/upgrade-pick.js';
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

/** The ids of the Rares `heroes` wear or put on when their hunt ends, each by its own hero's list: another hero's copy hears of it later, and its row still
    offered Equip and Sell over boots already on (a fresh player, 2026-12-31). @returns {Set<string>} */
export const placedOf = (heroes) => new Set(heroes.flatMap((o) => huntEquipOf(o).map((x) => x.piece).concat(Object.values(wornPiecesOf(o)).map((x) => x.id))));

export const wornBy = (heroes, item) => heroes.find((h) => Object.values(equipmentOf(h) || {}).includes(item)) || null;

/* ONE PRESS WHOEVER CARRIES IT (Tyler 2026-12-25: "is give even necessary anymore?"): an upgrade in another hero's bag was Give, then a second
   Equip. Both must be in town, and the piece goes over and on by the one press. */
const home = (h) => { const x = huntOf(h); return !x || x.ended; };
/** `item` from outside `hero`'s bag as an upgrade that goes on by itself: { hero, slot, ops }, or null. @returns {{ hero: any, slot: string, ops: Record<string, string|null> } | null} */
export function fitsOn(hero, item) {
  const j = hero && home(hero) ? judgeFor(hero, item) : null;
  if (!j || j.verdict !== 'upgrade' || wearBlock(hero, item, j.slot)) return null;
  const eq = equipmentOf(hero) || {}, ops = equipOps(j.slot, item, eq, { bag: [...(bagOf(hero) || []), { id: item, qty: 1 }], skills: skillsOf(hero) });
  return handsDropped(j.slot, ops, eq) ? null : { hero, slot: j.slot, ops };
}
function handedOver(holders, hero, item) {
  const from = hero && !holders.includes(hero) ? holders.find(home) : null, p = from ? fitsOn(hero, item) : null;
  return p && { ...p, from };
}
/** The hero Item Details recommends it for first (Tyler 2026-12-26: a hood read "Upgrade for Alder" and was recommended for Yeva), then the one it was found for (`to`, a name), then one who carries it, then any other.
 * @returns {{ hero: any, ops: Record<string, string|null>, item: string, from?: any } | null} */
export function wearPress(holders, heroes, item, to) {
  if (!holders.length || !ITEMS[item] || !ITEMS[item].slot) return null;
  const top = bestHero(item, heroes, null);
  let p = null;
  for (const h of [top && top.cs, to && heroes.find((x) => nameOf(x) === to)]) if (h && !p) p = holders.includes(h) ? wearerOf([h], item) : handedOver(holders, h, item);
  if (!p) p = wearerOf(holders, item);
  for (const h of p ? [] : heroes) { p = handedOver(holders, h, item); if (p) break; }
  return p && { ...p, item };
}

const WEIGHT = Object.freeze({ heavy: 'bag.iv_heavy', medium: 'bag.iv_medium', light: 'bag.iv_light' });
/** Why a plan's piece is that hero's and not another's: armor of the weight its role wears; '' for the rest, or with one hero. @returns {string} */
export function whyOn(p, heroes) {
  const w = weightOf(ITEMS[p.item]);
  return heroes.length > 1 && WEIGHT[w] && suitedWeight(roleOfSet(equipmentOf(p.hero) || {}), ITEMS[(equipmentOf(p.hero) || {}).weapon]) === w ? t('summary.don_why', { name: nameOf(p.hero) || '', weight: t(WEIGHT[w]) }) : '';
}

/** @returns {string} */
export function itemSays(heroes, item) {
  const it = ITEMS[item];
  if (!it || !it.slot || it.slot === 'ammo') return '';
  const rows = rowsFor(item, heroes), row = ['best', 'tradeoff'].map((v) => rows.find((r) => r.verdict === v && !r.offRole)).find(Boolean);
  return row ? t(row.verdict === 'best' ? 'summary.for_upgrade' : 'summary.for_side', { name: row.hero.name }) : '';
}

/** @returns {{ hero: any, slot: string, piece: string }[]} */
export const rarePlans = (ctx, ids) => [...gearRead(ctx).plans].flatMap(([hero, plan]) => (plan && home(hero) ? plan.wear.filter((w) => ids.includes(w.piece)).map((w) => ({ hero, ...w })) : []));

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
/** One after another, asked again after each: two of a kind go to two heroes. A hero with no room is passed over and named
 *  in the answer's `full` (week audit 119: one full bag kept everyone after it from their pieces); any other refusal ends it and is the answer.
 * @param {() => any[]} left  the plans that still stand, read from the heroes as they are now
 * @param {{ hero: any, slot: string, piece: string }[]} [rares]  the Rares that go on before them (rarePlans) */
export async function wearAll(ctx, left, given, rares = []) {
  let r = null;
  for (const p of rares) {
    const rare = await wearPlan(ctx.account, p.hero, null, [{ slot: p.slot, piece: p.piece }]);
    if (!rare || !rare.ok) return rare;
    r = rare;
  }
  const done = new Set(), full = new Set(), key = (p) => p.hero.slot + ':' + p.item;
  for (;;) {
    const p = left().find((x) => !done.has(key(x)));
    if (!p) return full.size ? { ok: true, full: [...full] } : r;
    done.add(key(p)); const got = await wearFind(ctx, p, given);
    if (got && got.error === 'bag_full') { full.add(nameOf(p.hero)); continue; }
    if (!got || !got.ok) return got;
    r = got;
  }
}

/** Of the heroes a piece is a Trade-off for, the one its Equip stands on: one who plays its Signature, then the most gained, else the first (review 2026-12-31:
 * a tank's shield, its rule about Challenge and Shield Throw, said Equip on the mage whose report it was). */
export function sideFor(order, verdicts) {
  const row = (o) => verdicts.get(o.slot).row || {}, plays = (o) => ((row(o).gain || []).some((tr) => tr.signature && tr.used) ? 1 : 0);
  return order.slice().sort((a, b) => plays(b) - plays(a) || (row(b).score || 0) - (row(a).score || 0))[0];
}
/** Does another worn piece hold this hero's one active Signature Effect, so the one put on in `row` would be Inactive (3632-signature-active.sql)? */
export const otherActive = (cs, row) => Object.entries(wornPiecesOf(cs)).some(([slot, p]) => slot !== row.slot && !(row.off && row.off.id === p.base) && p.rarity === 'signature' && p.worn.active === true);
