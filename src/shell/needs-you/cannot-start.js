// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/cannot-start.js — NEEDS YOU, kind `cannot_start` (band: stops a hero hunting). D-2 section 2.3 rank 2.
// Carry on would be refused for a hero: the server's plan says its bag is full, or its last hunt ended because a supply ran out
// (gold_out, heals_out, runes_out, ammo_out: src/data/hunt-sessions.js END_ORDER). "{Name}'s bag is full." / "{Name} ran out of {thing}.",
// and "Change the plan" opens that hero's Hunt prep, where the bag lines and the gold to keep are set. A full bag opens that hero's
// Inventory, a full Storage the Storage window.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { nameOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { sessionFloorOf } from '../../hunt-view/summary-recorder.js';
import { endRead } from '../death-popup.js';
import { trainingOf as trainedBy } from '../../data/training.js';
import { endedWords } from '../training-words.js';
import { gold } from '../../render/format.js';

const RAN_OUT = Object.freeze(['gold_out', 'heals_out', 'runes_out', 'ammo_out']);
/* a full bag or a full Storage, each with the window that can make room in it (Hunt prep can't) */
const FULL = Object.freeze({
  bag_full: { text: 'away.needs_bag_full', label: 'away.needs_empty_bag', go: 'bag' },
  storage_full: { text: 'away.needs_storage_full', label: 'away.needs_open_storage', go: 'storage' },
});

/* A gold_out end is the hero's gold reserve reached: the store stops at the gold to keep, whatever the purse holds (QA pass 6: "Brannick:
   out of gold" over a purse of 20,000 with 100,000 to keep). The reserve is the server's (hunt-sections.js goldFloorOf), the end card's words. */
const goldOutRow = (cs, name, session) => {
  const floor = sessionFloorOf(cs, session);
  return floor === 0 ? t('away.needs_gold_gone', { name }) : floor === null ? t('away.needs_gold_out_plain', { name }) : t('away.needs_gold_out', { name, gold: gold(floor) });
};

export default Object.freeze({
  kind: 'cannot_start',
  rowOf(ctx) {
    const peers = ctx.peers();
    const name = (slot) => { const cs = peers.find((p) => p.slot === slot); return (cs && nameOf(cs)) || t('away.your_hero'); };
    /* the server's plan first: a hero it would refuse for a full bag */
    for (const h of ctx.plan && Array.isArray(ctx.plan.heroes) ? ctx.plan.heroes : []) {
      if (h.state === 'no' && FULL[h.why]) return { text: t(FULL[h.why].text, { name: h.name || name(h.slot) }), label: t(FULL[h.why].label), go: FULL[h.why].go, slot: h.slot };
    }
    for (const cs of peers) {
      const h = huntOf(cs);
      if (!h || !h.ended || !RAN_OUT.includes(h.endReason) || endRead(cs, h.sessionId)) continue;
      const who = nameOf(cs) || t('away.your_hero');
      /* THE YARD spends no reserve (Tyler 2026-12-20: "gold reserve reached (300 gp)" over 1,038 gp and a 1,500 gp hour): its own words, its own door */
      if (trainedBy(h.huntId)) return { text: t('training.alert_ended', { name: who, why: endedWords({ reason: h.endReason }) }), label: t('training.card_again'), go: 'train', slot: cs.slot };
      return { text: h.endReason === 'gold_out' ? goldOutRow(cs, who, h.sessionId) : t('away.needs_ran_out', { name: who, thing: t('away.needs_thing_' + h.endReason) }),
        ...(h.endReason === 'gold_out' && sessionFloorOf(cs, h.sessionId) !== 0 ? { label: t('away.needs_change_reserve'), go: 'reserve' } : { label: t('away.needs_change_plan'), go: 'prep' }), slot: cs.slot };
    }
    return null;
  },
});
