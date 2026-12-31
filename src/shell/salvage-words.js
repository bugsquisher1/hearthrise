// ════════════════════════════════════════════════════════════════════════
// src/shell/salvage-words.js — SALVAGING IN WORDS: the Inventory, the Shop, All Heroes and the Hunt Report say it one way (src/session/salvage.js).
//   isSalvage(cs, pieces)     can every one of these Rares be salvaged?
//   partsText(got)            "4 Weapon Parts, 2 Armor Parts"
//   forWords(cs, pieces)      the press: "Salvage for 1 Armor Part"
//   salvageRows(cs, pieces)   the question's rows: the parts and how many there are then, what they buy, and no buying back
//   salvageLine(cs, pieces)   the same in one line
//   busyWords(), gotWords(got, cs)   while a press is out; after it, what it gave and how many there are now
//   raises(cs, p)             can Rare `p` take a second Trait?
//   raiseWhy(cs, p)           why adding it is off, or ''
//   raiseRows(cs, p)          its question: what it takes and what the Rare becomes
// Every number is the server's.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/salvage.js';
import { MINUS, gold, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { GEAR_STEPS } from '../data/danger.js';
import { partKind, salvageOf, salvages, yieldOf } from '../session/salvage.js';
import { needGoldWords, purseShort } from './intent-words.js';
import { pieceLevel } from './piece-words.js';

const ROMAN = Object.freeze(['', 'I', 'II', 'III', 'IV', 'V']);
const KINDS = Object.freeze(['weapon', 'armor']);
const NAME = Object.freeze({ weapon: 'salvage.weapon', armor: 'salvage.armor' }), COUNT = Object.freeze({ weapon: 'salvage.weapon_n', armor: 'salvage.armor_n' });
const SHORT = Object.freeze({ weapon: 'salvage.short_weapon', armor: 'salvage.short_armor' });

export const isSalvage = (cs, pieces) => pieces.length > 0 && pieces.every((p) => salvages(cs, p));
export const partsText = (got) => KINDS.filter((k) => got[k] > 0).map((k) => t(COUNT[k], { count: got[k] })).join(', ');
export const forWords = (cs, pieces) => t('salvage.salvage_for', { parts: partsText(yieldOf(cs, pieces)) });

export function salvageRows(cs, pieces) {
  const rule = salvageOf(cs), got = yieldOf(cs, pieces), tip = { tone: 'gain', attrs: { title: t('salvage.count_tip', { need: rule.need }) } };
  return KINDS.filter((k) => got[k] > 0).flatMap((k) => [[t(NAME[k]), t('salvage.gain', { n: whole(got[k]), have: whole(rule[k].have + got[k]), need: whole(rule.need) }), tip],
    [t(COUNT[k], { count: rule.need }), t('salvage.buys'), { attrs: tip.attrs }]]).concat([[t('salvage.buyback'), t('salvage.no'), { tone: 'loss' }]]);
}
export const salvageLine = (cs, pieces) => salvageRows(cs, pieces).filter((r) => r[1] !== t('salvage.buys')).map(([a, b]) => a + ' ' + b).join(', ');

export const busyWords = () => t('salvage.busy');
/** Said after the server's answer is in, so the count beside it is the new one. */
export function gotWords(got, cs) {
  const rule = salvageOf(cs);
  return t('salvage.got', { parts: KINDS.filter((k) => got[k] > 0).map((k) => {
    const n = t(COUNT[k], { count: got[k] });
    return rule ? t('salvage.so_far', { parts: n, have: whole(rule[k].have), need: whole(rule.need) }) : n;
  }).join(', ') });
}

export const raises = (cs, p) => !!p && p.rarity === 'rare' && !!salvageOf(cs) && Number.isSafeInteger(p.forgeFee);

export function raiseWhy(cs, p) {
  const rule = salvageOf(cs), k = partKind(p);
  if (!rule) return '';
  if (rule[k].have < rule.need) return t(SHORT[k], { have: whole(rule[k].have), need: whole(rule.need) });
  if (p.worn) return t('salvage.unequip');
  return p.forgeFee && purseShort(cs, p.forgeFee) ? needGoldWords(p.forgeFee) : '';
}

export function raiseRows(cs, p) {
  const rule = salvageOf(cs), up = GEAR_STEPS.rarityLevels.very_rare - GEAR_STEPS.rarityLevels.rare, il = pieceLevel(p);
  return [[t('salvage.rarity'), t('salvage.to', { from: t('item.rarity_rare'), to: t('item.rarity_very_rare') })], [t(NAME[partKind(p)]), MINUS + whole(rule.need)], [t('salvage.fee'), gold(p.forgeFee), { tone: 'gold' }],
    ...(il ? [[t('salvage.item_level'), t('salvage.to', { from: whole(il), to: whole(il + up) })]] : []),
    [t('salvage.trait'), t('salvage.trait_v', { rank: ROMAN[Math.max(...p.traits.map((x) => x.rank))] })]];
}
