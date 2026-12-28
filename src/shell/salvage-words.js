// ════════════════════════════════════════════════════════════════════════
// src/shell/salvage-words.js — SALVAGING IN WORDS: the Inventory, the Shop and All Heroes say it one way (src/session/salvage.js; 3440-salvage.sql).
//   isSalvage(cs, pieces)     is a press on these Rares a salvage (every one salvages), or a sale?
//   salvageRows(cs, pieces)   the question's rows after the gold: the parts, how far the next second Trait is, and that there is no buying back; [] for a sale
//   gotWords(r)               what a press gave: "Received 3,600 gp. Added to Storage: Wolf Fang ×8" (the server's answer says Storage or the bag)
//   raiseWhy(cs, p)           why Add Trait is off on Rare `p`, or ''
//   raiseRows(cs, p)          Add Trait's question: what it takes and what the Rare becomes
// Every number is the server's.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/salvage.js';
import { MINUS, gold, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { GEAR_STEPS } from '../data/gear-steps.js';
import { salvageOf, salvages, yieldOf } from '../session/salvage.js';
import { needGoldWords, purseShort } from './intent-words.js';
import { pieceLevel, standingWord } from './piece-words.js';
import { itemName } from './widgets/bits.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
const partOf = (x) => [itemName(x.id), '×' + whole(x.qty)];
const progress = (rule, have) => t('salvage.of', { have: whole(have), need: whole(rule.need) });

export const isSalvage = (cs, pieces) => pieces.length > 0 && pieces.every((p) => salvages(cs, p));

export function salvageRows(cs, pieces) {
  const rule = salvageOf(cs), got = yieldOf(cs, pieces);
  if (!got.count) return [];
  return [...got.parts.map(partOf), [t('salvage.progress'), progress(rule, rule.have + got.count), { attrs: { title: t('salvage.progress_tip', { need: rule.need, very: rule.very_rare }) } }], [t('salvage.buyback'), t('salvage.no')]];
}

export const gotWords = (r) => t(r.to === 'bag' ? 'salvage.got_bag' : 'salvage.got', { gold: gold(r.gold), list: r.parts.map((x) => partOf(x).join(' ')).join(', ') });

export function raiseWhy(cs, p) {
  const rule = salvageOf(cs);
  if (!rule) return '';
  if (rule.have < rule.need) return t('salvage.short', { have: whole(rule.have), need: whole(rule.need) });
  if (p.worn) return t('salvage.unequip');
  return p.forgeFee && purseShort(cs, p.forgeFee) ? needGoldWords(p.forgeFee) : '';
}

export function raiseRows(cs, p) {
  const rule = salvageOf(cs), up = GEAR_STEPS.rarityLevels.very_rare - GEAR_STEPS.rarityLevels.rare, il = pieceLevel(p);
  return [[t('salvage.used'), MINUS + whole(rule.need)], [t('salvage.fee'), gold(p.forgeFee), { tone: 'gold' }],
    [t('salvage.rarity'), t('salvage.to', { from: standingWord(p), to: standingWord({ rarity: 'very_rare' }) })],
    ...(il ? [[t('salvage.item_level'), t('salvage.to', { from: whole(il), to: whole(il + up) })]] : []),
    [t('salvage.trait'), t('salvage.trait_v', { rank: ROMAN[Math.max(...p.traits.map((x) => x.rank))] })]];
}
