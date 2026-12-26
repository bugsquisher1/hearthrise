// ════════════════════════════════════════════════════════════════════════
// src/shell/room-finds.js — who got what from a boss room (the hunt report's lines under this hero's own finds).
// ════════════════════════════════════════════════════════════════════════
import { nameOf } from '../session/item-sections.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { sanitizeSummaries } from '../hunt-view/summary-model.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { listWords, whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemNameFor } from './widgets/bits.js';

/**
 * A BOSS DOWN: WHO GOT WHAT (QA pass 13: a winner's card with no loot while the Rat Tail went to a mate's bag). Under this hero's own finds, what each
 * other hero of the account took from the same fight (its own card: the same room, ended at the same moment), and that this one took none. Lines; []
 * for a fight not won and any hunt but a boss room's. `told`: the heroes whose finds Top loot already lists (the party's, mateCardsOf).
 */
export function roomFinds(ctx, cs, cur, told = []) {
  if (cur.reason !== 'boss_felled' || !roomOfHunt(cur.hunt)) return [];
  const mates = ctx.peers().filter((p) => p !== cs && !told.includes(p)).flatMap((p) => {
    const won = sanitizeSummaries(summariesOf(p)).find((s) => s.hunt === cur.hunt && s.reason === cur.reason && Math.abs(s.at - cur.at) < 60000);
    return won && won.loot.length ? [t('summary.mate_loot', { name: nameOf(p), items: listWords(won.loot.map(([it, n]) => t('item.qty_item', { qty: whole(n), item: itemNameFor(it, n) })), Infinity) })] : [];
  });
  return cur.loot.length ? mates : [t('summary.no_find', { name: nameOf(cs) }), ...mates];
}
