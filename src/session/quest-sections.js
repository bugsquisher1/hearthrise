// ════════════════════════════════════════════════════════════════════════
// src/session/quest-sections.js — A NEW ACCOUNT'S QUESTS AS THE SERVER HOLDS THEM (the `quests` section, 3505-account-quests.sql).
//
//   questsOf(cs)          { claimed: Set of ids, open: [{ id, done, gives: [{ slot, item, qty }] }] } in the order they are led, or null: an account older than
//                         the quests, or one that has been paid them all
//   questLed(heroes)      does any open hero's projection hold the section: this account's windows open by quest Level (./path-sections.js)
//   currentQuest(quests)  the quest the player is led to: the first finished one, waiting to be claimed, else the first open one with a press to lead to
// PURE. A quest this build does not know is left out. Nothing here gates or pays: hr_quest_claim judges the press.
// ════════════════════════════════════════════════════════════════════════
import { QUEST_BY_ID } from '../data/quests.js';

const ITEM = /^[a-z0-9_]{1,64}$/;
const known = (id) => typeof id === 'string' && Object.hasOwn(QUEST_BY_ID, id);

export function questsOf(cs) {
  const raw = cs && cs.record ? cs.read('quests') : null;
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.open)) return null;
  const open = raw.open.filter((q) => q && known(q.id)).map((q) => ({ id: q.id, done: q.done === true,
    gives: (Array.isArray(q.gives) ? q.gives : []).filter((g) => g && ITEM.test(g.item) && Number.isInteger(g.slot) && Number.isSafeInteger(g.qty) && g.qty > 0)
      .map((g) => ({ slot: g.slot, item: g.item, qty: g.qty })) }));
  return { claimed: new Set((Array.isArray(raw.claimed) ? raw.claimed : []).filter(known)), open };
}

export const questLed = (heroes) => (heroes || []).some((cs) => questsOf(cs) !== null);

export function currentQuest(quests) {
  if (!quests) return null;
  return quests.open.find((q) => q.done) || quests.open.find((q) => QUEST_BY_ID[q.id].leads) || null;
}

/** What a quest pays, one line an item: [{ item, qty }], four heroes' rings as one line of 4. */
export function paysOf(q) {
  const by = new Map();
  for (const g of q.gives) by.set(g.item, (by.get(g.item) || 0) + g.qty);
  return Array.from(by, ([item, qty]) => ({ item, qty }));
}
