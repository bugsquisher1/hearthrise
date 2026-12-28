// ════════════════════════════════════════════════════════════════════════
// src/shell/wear-across.js — EQUIP A PIECE ANOTHER OF THE ACCOUNT'S HEROES CARRIES: one press, one ask (session/wear-from.js), then the wearer's
// bar follows its new weapon as after any equip. Item Details, the Hunt Report and the caches press it.
//
//   wearAcross(account, from, item, ops, to)   the server's answer; `stored` names what came off and went to Storage
//   storedWords(r)                             that, in words, or ''
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/details.js';
import { wearFrom } from '../session/wear-from.js';
import { tidyBarAfterSwap } from './bar-assign.js';
import { itemName } from './widgets/bits.js';
import { t } from '../render/player-text.js';

export async function wearAcross(account, from, item, ops, to) {
  const r = await wearFrom(account, from, item, ops, to);
  if (!r || !r.ok) return r;
  const bar = await tidyBarAfterSwap(to, ops);
  return bar && !bar.ok ? bar : r;
}

export const storedWords = (r) => (r && r.stored && r.stored.length ? t('details.said_stored', { item: r.stored.map(itemName).join(', ') }) : '');
