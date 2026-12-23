// ════════════════════════════════════════════════════════════════════════
// src/shell/spend-ask.js — DOES A PURCHASE ASK FIRST? (Settings, Confirm Purchases Over; ?ui=iron)
//
// The player's own line (src/data/play-switches.js CONFIRM_OVER): a purchase of that much gold or more shows its question before it is sent.
// It only adds a question: the price, the purse and every refusal are the server's, and a press that always asks is not asked twice.
// ════════════════════════════════════════════════════════════════════════
import { CONFIRM_OVER } from '../data/play-switches.js';
import { switchWord } from '../session/player-switch.js';
import { peersOf } from './settings-model.js';

const GOLD = Object.freeze({ never: Infinity, '10k': 10000, '100k': 100000, '1m': 1000000 });

/** Whether a purchase of `total` gold asks first. */
export function asksFirst(ctx, total) {
  const p = switchWord(peersOf(ctx), CONFIRM_OVER);
  return total >= GOLD[p ? p.v : CONFIRM_OVER.initial];
}
