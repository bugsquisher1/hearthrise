// ════════════════════════════════════════════════════════════════════════
// src/shell/salvage-words.js — SALVAGING IN WORDS: the Inventory, the Shop and All Heroes say it one way (src/session/salvage.js; 3440-salvage.sql).
//   isSalvage(cs, pieces)     is a press on these Rares a salvage (every one salvages), or a sale?
//   goldRow(total)            the question's first row: the gold a salvage gives ("Shop Value" read as a price check, 2026-12-28)
//   salvageRows(cs, pieces)   the rows after it: the parts, the count toward a Very Rare this press makes (its tooltip says what the count is for),
//                             and that there is no buying back; [] for a sale
//   salvageLine(cs, pieces)   the same in one line; '' for a sale
//   busyWords()               what a press says while it is out
//   gotWords(r)               what a press gave: "Received 3,600 gp. Added to Storage: Wolf Fang ×8" (the server's answer says Storage or the bag)
//   raiseWhy(cs, p)           why Make Very Rare is off on Rare `p`, or ''
//   raiseRows(cs, p)          Make Very Rare's question: what it takes and what the Rare becomes
// Every number is the server's.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/salvage.js';
import { MINUS, gold, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { GEAR_STEPS } from '../data/danger.js';
import { salvageOf, salvages, yieldOf } from '../session/salvage.js';
import { needGoldWords, purseShort } from './intent-words.js';
import { pieceLevel } from './piece-words.js';
import { itemName } from './widgets/bits.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
const partOf = (x) => [itemName(x.id), '×' + whole(x.qty)];

export const isSalvage = (cs, pieces) => pieces.length > 0 && pieces.every((p) => salvages(cs, p));

export const goldRow = (total) => [t('salvage.gold'), '+' + gold(total), { tone: 'gold' }];
export function salvageRows(cs, pieces) {
  const rule = salvageOf(cs), got = yieldOf(cs, pieces);
  if (!got.count) return [];
  return [...got.parts.map((x) => [itemName(x.id), '+' + whole(x.qty)]),
    [t('salvage.steps'), t('salvage.short', { have: whole(rule.have + got.count), need: whole(rule.need) }), { cls: 'is-wrap', attrs: { title: t('salvage.count_tip', { need: rule.need, very: rule.very_rare }) } }],
    [t('salvage.buyback'), t('salvage.no'), { tone: 'loss' }]];
}
export function salvageLine(cs, pieces) {
  const rule = salvageOf(cs), got = yieldOf(cs, pieces);
  return got.count ? [...got.parts.map((x) => partOf(x).join(' ')), t('salvage.short', { have: whole(rule.have + got.count), need: whole(rule.need) }), t('salvage.buyback') + ' ' + t('salvage.no')].join(', ') : '';
}

export const busyWords = () => t('salvage.busy');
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
    ...(il ? [[t('salvage.item_level'), t('salvage.to', { from: whole(il), to: whole(il + up) })]] : []),
    [t('salvage.trait'), t('salvage.trait_v', { rank: ROMAN[Math.max(...p.traits.map((x) => x.rank))] })]];
}
