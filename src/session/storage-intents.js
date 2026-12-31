// ════════════════════════════════════════════════════════════════════════
// src/session/storage-intents.js — MANY STACKS IN ONE ASK: PUT AWAY, LOCK.
//
// The UX flow audit 2026-11-11 (build lane 2) and lane/a-inventory-select's
// owed item: the inventory's Deposit and Lock bulk actions were one
// hr_bank_move or hr_item_lock a stack, each a round trip, stopping at the
// first refusal with the earlier stacks already moved. ONE intent each now
// (supabase/migrations/2027-04-13-bank-move-many.sql):
//   moveStorageMany(account, cs, items, dir)   hr_bank_move_many: the ids and a
//       direction; the server moves every stack WHOLE at its own count, or none
//       of them, and a refusal names the stack (`item`) and where it stopped
//   lockItems(account, cs, items, locked)      hr_item_lock_many: the ids and on
//       or off; all of them, or none and the refusal names the id
//   giveItem(account, cs, item, qty, to)       hr_item_give (1456-item-give.sql): a
//       count of one bag stack to another of the account's heroes; BOTH are re-read
//   wearStored(account, cs, item, slot)       hr_bank_wear (3261-wear-from-storage.sql): one stored piece onto `cs` with its Inventory full;
//       what comes off takes the Storage space it left
// The client names ids only, never a count, a price or a total. On ok the
// character is RE-READ (the bag, Storage and the rules change only from the
// server's envelope; the account's other heroes show that Storage from it). A
// refusal keeps the server's code and says which verb it was, so its words can
// be the verb's own (src/data/refusal-words.js REFUSAL_VERB_WORDS); a refused
// move resyncs ONCE, because the window held counts the server no longer has.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { refusalOf } from './refusal.js';

const ITEM = /^[a-z0-9_]{1,64}$/;
/** The most one press names: the server's per-call cap (2027-04-13-bank-move-many.sql c_max_items). */
export const MANY_MAX = 1000;
/** ...and the most one lock press names (3761-account-item-rules.sql): a longer list goes in parts. */
const LOCK_MAX = 200;
const CHEST = /^[a-z0-9_]{1,40}$/;
const newIdem = () => globalThis.crypto.randomUUID();

/** A list of distinct item ids the server would take: 1..MANY_MAX, each an id, none twice. */
export function idList(items) {
  return Array.isArray(items) && items.length >= 1 && items.length <= MANY_MAX && items.every((i) => typeof i === 'string' && ITEM.test(i))
    && new Set(items).size === items.length;
}

/** ONE ask of `verb`: the server's ok body, or its refusal with the verb named. */
export function askStorage(account, cs, verb, send, after, onOk) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !Number.isInteger(cs.slot)) return Promise.resolve({ ok: false, error: 'bad_intent', verb });
  return askVia(cs, verb, async () => {
    const ans = await send();
    const body = ans && ans.body && typeof ans.body === 'object' ? ans.body : null;
    if (!(ans && ans.ok && body && body.ok === true)) {
      const r = refusalOf(ans || {});
      if (after && cs.status !== 'closed' && r.error !== 'closed') await after();
      return Object.assign(r, { verb: r.verb || verb, index: Number.isInteger(body && body.index) ? body.index : null });
    }
    if (cs.status !== 'closed') await cs.load();
    return onOk(body);
  });
}

/**
 * Many WHOLE stacks between `cs`'s bag and the account's Storage (deposit | withdraw), all or nothing.
 * @param {string[]} items the stack ids, in the shown order
 * @param {string|null} [chest] a deposit's chest, for a kind Storage does not hold yet (1540-storage-chests-apart.sql; a full one passes it to the next with room)
 * @returns {Promise<{ok:true, count:number}|{ok:false, error:string, verb:string, item?:string, index?:number}>}
 */
export function moveStorageMany(account, cs, items, dir, chest) {
  const verb = 'bank_move_many', into = dir === 'deposit' && chest ? { chest } : null;
  if (!idList(items) || (into && !CHEST.test(String(chest))) || (dir !== 'deposit' && dir !== 'withdraw')) return Promise.resolve({ ok: false, error: 'bad_intent', verb });
  return askStorage(account, cs, verb,
    () => account.server.rpc('hr_bank_move_many', { p_slot: cs.slot, p_items: items.map((item) => Object.assign({ item, dir }, into)), p_idem: newIdem() }),
    () => cs.resync(),
    (body) => ({ ok: true, count: Number.isSafeInteger(body.count) ? body.count : items.length }));
}

/** One unit of the stored `item` onto `cs`'s equipment `slot`, in one ask: what comes off goes to Storage when the Inventory has no space for it. Town only. */
export function wearStored(account, cs, item, slot) {
  const verb = 'bank_wear';
  if (typeof item !== 'string' || !ITEM.test(item) || typeof slot !== 'string' || !ITEM.test(slot)) return Promise.resolve({ ok: false, error: 'bad_intent', verb });
  return askStorage(account, cs, verb, () => account.server.rpc('hr_bank_wear', { p_slot: cs.slot, p_item: item, p_equip_slot: slot, p_idem: newIdem() }), () => cs.resync(), () => ({ ok: true }));
}

/** `qty` of the chest key `item` off `cs`'s Key Ring into the account's Storage (hr_key_ring_store), where any hero can take it. */
export function storeRingKey(account, cs, item, qty) {
  const verb = 'key_ring_store';
  if (typeof item !== 'string' || !ITEM.test(item) || !Number.isSafeInteger(qty) || qty < 1 || qty > 1000000) return Promise.resolve({ ok: false, error: 'bad_intent', verb });
  return askStorage(account, cs, verb, () => account.server.rpc('hr_key_ring_store', { p_slot: cs.slot, p_item: item, p_qty: qty, p_idem: newIdem() }), () => cs.resync(), () => ({ ok: true, count: 1 }));
}

/**
 * Lock (or unlock) many items of `cs` so no bulk sale, listing or deposit takes them; the server keeps the locks.
 * @param {string[]} items the item ids
 * @returns {Promise<{ok:true, count:number}|{ok:false, error:string, verb:string, item?:string}>}
 */
export async function lockItems(account, cs, items, locked) {
  const verb = 'item_lock_many';
  if (!idList(items)) return { ok: false, error: 'bad_intent', verb };
  let count = 0;
  for (let i = 0; i < items.length; i += LOCK_MAX) {
    const part = items.slice(i, i + LOCK_MAX);
    const r = await askStorage(account, cs, verb,
      () => account.server.rpc('hr_item_lock_many', { p_slot: cs.slot, p_items: part, p_locked: locked === true, p_idem: newIdem() }),
      null,
      (body) => ({ ok: true, count: Number.isSafeInteger(body.count) ? body.count : part.length }));
    if (!r.ok) return r;
    count += r.count;
  }
  return { ok: true, count };
}

/**
 * Give `qty` of `cs`'s bag stack `item` to `to`, another hero of the same account (hr_item_give): no trip through Storage.
 * Both heroes are re-read on ok; a refusal resyncs the giver once (its counts were stale).
 * @returns {Promise<{ok:true, qty:number}|{ok:false, error:string, verb:string}>}
 */
export function giveItem(account, cs, item, qty, to) {
  const verb = 'item_give';
  if (typeof item !== 'string' || !ITEM.test(item) || !Number.isSafeInteger(qty) || qty < 1 || qty > 1000000
    || !to || to === cs || !Number.isInteger(to.slot) || (cs && to.slot === cs.slot)) return Promise.resolve({ ok: false, error: 'bad_intent', verb });
  return askStorage(account, cs, verb,
    () => account.server.rpc('hr_item_give', { p_slot: cs.slot, p_to_slot: to.slot, p_item: item, p_qty: qty, p_idem: newIdem() }),
    () => cs.resync(),
    async (body) => {
      if (to.status !== 'closed') await to.load();
      return { ok: true, qty: Number.isSafeInteger(body.qty) ? body.qty : qty };
    });
}
