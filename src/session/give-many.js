// ════════════════════════════════════════════════════════════════════════
// src/session/give-many.js — SEVERAL BAG STACKS TO ANOTHER HERO IN ONE ASK (1991-item-give-many.sql), beside storage-intents.js giveItem.
// Only All Heroes reads it, so it loads with that window and never with the town.
// ════════════════════════════════════════════════════════════════════════
import { askStorage, idList } from './storage-intents.js';

/**
 * Give several bag stacks of `cs`, [{ item, qty }], to `to`, another hero of the same account, in ONE ask: all of them or none (hr_item_give_many).
 * Both heroes are re-read on ok; a refusal names the stack and resyncs the giver once.
 * @returns {Promise<{ok:true, count:number}|{ok:false, error:string, verb:string, item?:string}>}
 */
export function giveMany(account, cs, lines, to) {
  const verb = 'item_give_many', bad = /** @type {{ok:false, error:string, verb:string}} */ ({ ok: false, error: 'bad_intent', verb });
  if (!Array.isArray(lines) || !idList(lines.map((l) => l && l.item)) || !lines.every((l) => Number.isSafeInteger(l.qty) && l.qty >= 1 && l.qty <= 1000000)
    || !to || to === cs || !Number.isInteger(to.slot) || (cs && to.slot === cs.slot)) return Promise.resolve(bad);
  return askStorage(account, cs, verb,
    () => account.server.rpc('hr_item_give_many', { p_slot: cs.slot, p_to_slot: to.slot, p_items: lines.map((l) => ({ item: l.item, qty: l.qty })), p_idem: globalThis.crypto.randomUUID() }),
    () => cs.resync(),
    async (body) => {
      if (to.status !== 'closed') await to.load();
      return { ok: true, count: Number.isSafeInteger(body.count) ? body.count : lines.length };
    });
}
