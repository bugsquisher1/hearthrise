// ════════════════════════════════════════════════════════════════════════
// src/shell/made-better.js — WHAT A MASTERWORK IS TO THE HEROES (Tyler 2026-12-27: with Masterworks, is a plain piece worth keeping for a hero who already
// wears something better?). PURE, over item-verdicts.js' own rows, so Work, Item Details and View Upgrades never disagree.
//
//   madeOf(base)               the Masterwork made of a plain piece, or null
//   madeFits(heroes, id)       Masterwork `id` against what each hero who can wear it wears: [{ row, up, carry, idle }]
//     carry   the row once Carry Over has put the worn Rare's Traits on it, where only that makes it an Upgrade; else null
//     idle    the slot's Tempering, { rank, cap }, that would wait for a re-seat on it (temper.js SEATED ON A TIER); else null
//   madeWords(heroes, id)      the same in one line, for a phone's Work sheet: "Upgrade for Aldric, Berta", or that it is none
//   madeRows(heroes, base)     the plain piece's own row, [["Masterwork Steel Sword", "Upgrade for Aldric"]], for the heroes its Masterwork is an Upgrade for and
//                              the plain piece is not; [] for nobody
// Imbuements lie on the hero's slot whatever it holds, so they move nothing. Display only.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/gear.js';
import { ITEMS } from '../data/items.js';
import { GEAR_STEPS } from '../data/danger.js';
import { MASTERWORK_BASES, masterworkOf } from '../data/gear-cuts.js';
import { rankHeldAt } from '../data/carry-ranks.js';
import { itemLevelOf } from '../core/hunt/danger.js';
import { isShutItem } from '../session/open-jobs.js';
import { temperStepsOf } from '../session/item-sections.js';
import { wornPieceOf } from '../session/piece-sections.js';
import { seats } from './hit-numbers.js';
import { itemOf, rowsFor, verdictFor } from './item-verdicts.js';
import { itemName } from './widgets/bits.js';
import { t } from '../render/player-text.js';

const MADE = new Map(MASTERWORK_BASES.filter((base) => !isShutItem(masterworkOf(base))).map((base) => [base, masterworkOf(base)]));
export const madeOf = (base) => MADE.get(base) || null;
/** Is item `id` a Masterwork itself? */
export const isMade = (id) => !!(ITEMS[id] || {}).masterwork;

const gains = (r) => r.verdict === 'best' || r.verdict === 'upgrade';
const tierOf = (il) => Math.floor(il / GEAR_STEPS.tierSteps);

/* the worn Rare's Traits on `id`: the server's own terms (hr_carry_target: no Signature, no lower tier), each Trait at least at the rank gear of that item Level holds */
function carried(r, id) {
  const p = wornPieceOf(r.hero.cs, r.slot), il = itemLevelOf(ITEMS[id]);
  if (gains(r) || !p || p.signature || !p.traits.length || tierOf(il) < tierOf(itemOf(p).il)) return null;
  const row = verdictFor(itemOf({ ...p, base: id, il, traits: p.traits.map((x) => ({ ...x, rank: Math.max(x.rank, rankHeldAt(il)) })) }), r.hero, r.slot);
  return gains(row) ? row : null;
}

export function madeFits(heroes, id) {
  return rowsFor(id, heroes).filter((r) => !['cannot', 'build'].includes(r.verdict) && !r.offRole).map((row) => {
    const tp = (temperStepsOf(row.hero.cs) || {})[row.slot], kept = !tp || !tp.rank || !tp.seated || seats(tp, id, !!row.worn && row.worn.id === id);
    return { row, up: gains(row), carry: carried(row, id), idle: kept ? null : { rank: tp.rank, cap: tp.cap } };
  });
}

export function madeRows(heroes, base) {
  const id = madeOf(base);
  if (!id) return [];
  const plain = new Set(rowsFor(base, heroes).filter(gains).map((r) => r.hero.slot));
  const names = madeFits(heroes, id).filter((f) => f.up && !plain.has(f.row.hero.slot)).map((f) => f.row.hero.name);
  return names.length ? [[itemName(id), t('gear.upgrade_for', { hero: names.join(', ') })]] : [];
}

export function madeWords(heroes, id) {
  const fits = madeFits(heroes, id), who = (k) => fits.filter((f) => f[k]).map((f) => f.row.hero.name).join(', ');
  return who('up') ? t('gear.upgrade_for', { hero: who('up') }) : who('carry') ? t('work.made_carry_for', { hero: who('carry') }) : t(fits.length ? 'work.made_none' : 'work.made_nobody');
}
