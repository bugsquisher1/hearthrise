// ════════════════════════════════════════════════════════════════════════
// src/shell/stat-names.js — A PIECE'S NUMBERS IN WORDS, ONE WAY WHEREVER TWO PIECES ARE COMPARED (?ui=iron): Item Details' rows and the Shop's
// counter read the same changes (item-verdicts.js changesOf) under the same names (town review T62: "Heavy Armor −21" there, "Defense −15" here).
//   statName(key)   the key's name, never shortened        statText(key, v)   its change, signed        bothWays(list, room, up)   the few a row has room for
//   statTip(key)    where a number counts when that is not everywhere, or ''
// Pure.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/details.js';
import '../data/text/late/sheet.js';
import { JEWEL_PERKS } from '../data/jewelry.js';
import { dec } from '../data/lang.js';
import { whole, MINUS } from '../render/format.js';
import { t } from '../render/player-text.js';
import { baneKindName } from './bag-model.js';
import { plusWorth, signedShare } from './skill-worth.js';

const NAMES = Object.freeze({ defB: 'satchel.defense', atkB: 'bag.iv_attack', strB: 'bag.iv_strength', rangeAtkB: 'bag.iv_ranged', rangeStrB: 'bag.iv_ranged_str', magicAtkB: 'bag.iv_magic', magicStrB: 'bag.iv_magic_str',
  critB: 'details.crit_chance', mightPm: 'details.damage_healing', steadyPm: 'details.damage_reduction', meleePlus: 'bag.stat_melee_plus', rangedPlus: 'bag.stat_ranged_plus', magicPlus: 'bag.stat_magic_plus', defensePlus: 'bag.stat_defense_plus', hp: 'details.hp', mana: 'details.mana', damage: 'sheet.damage' });

/** Its name. */
export function statName(key) {
  const [k, kind] = key.split('.');
  if (k === 'resistPm') return t('bag.iv_resist', { element: t('monster.el_' + kind) });
  if (k === 'bane') return t('item.stat_bane', { kind: baneKindName(kind) });
  if (k === 'perk') return JEWEL_PERKS[kind].name;
  return t(NAMES[k]);
}
/** Strength of each kind counts only under its own kind of weapon (src/core/strength-part.js), so its row's tip says which. A +skill's says
    what each of its levels does there (skill-worth.js, the engine's rule). Else ''. */
export const statTip = (key) => (key === 'strB' ? t('details.strength_tip') : key === 'rangeStrB' ? t('details.ranged_strength_tip') : key === 'magicStrB' ? t('details.magic_strength_tip') : plusTip(key));
const plusTip = (key) => { const w = plusWorth(key, 1); return !w ? '' : w.taken === undefined ? t('details.plus_dealt', { pct: signedShare(w.dealt) }) : t('details.plus_taken', { pct: signedShare(w.taken) }); };
/** "+4", "−1.5%"; a resistance is damage not taken, so more of it reads as less. */
export function statText(key, v) {
  const k = key.split('.')[0], up = k === 'resistPm' ? v < 0 : v > 0, n = Math.abs(v);
  return (up ? '+' : MINUS) + (k === 'critB' || k === 'bane' || k === 'damage' || k === 'perk' ? dec(Math.round(n * 1000) / 10) + '%' : k === 'steadyPm' || k === 'mightPm' || k === 'resistPm' ? dec(n / 10) + '%' : whole(n));
}

/** The first `room` of `list`, and one each way when it holds both: three losses under "Trade-off" read as a mistake. `up(x)`: is it a gain? Pure. */
export function bothWays(list, room, up) {
  const out = list.slice(0, room), first = out.length ? up(out[0]) : null;
  const other = room > 1 && out.every((x) => up(x) === first) ? list.find((x) => up(x) !== first) : null;
  return other ? out.slice(0, -1).concat(other) : out;
}
