// ════════════════════════════════════════════════════════════════════════
// src/session/wear-from.js — A PIECE ONE HERO CARRIES, PUT ON ANOTHER HERO OF THE ACCOUNT IN ONE ASK (hr_item_wear, 4030-item-wear.sql).
//
//   wearFrom(account, from, item, ops, to)   one unit of `item` out of `from`'s bag onto `to`; `ops` is bag-model.js equipOps over `to`'s worn set
// The server gives and equips together or not at all, and puts what came off in Storage when `to`'s Inventory has no space (`stored` names it). A hero
// with a Work job is paid up by the engine's own `equip` first, which one ask can't do: refused `busy`, it is given and then equipped, as before (`gave`:
// it went over and was not put on, so it is in `to`'s bag now).
// ════════════════════════════════════════════════════════════════════════
import { askStorage, giveItem, idList } from './storage-intents.js';

/** @returns {Promise<{ok:true, stored?:string[]}|{ok:false, error:string, verb?:string}>} */
export async function wearFrom(account, from, item, ops, to) {
  const verb = 'item_wear';
  if (!idList([item]) || !ops || !Object.values(ops).includes(item) || !to || to === from || !Number.isInteger(to.slot) || (from && to.slot === from.slot)) return { ok: false, error: 'bad_intent', verb };
  const r = await askStorage(account, to, verb,
    () => account.server.rpc('hr_item_wear', { p_slot: to.slot, p_from_slot: from.slot, p_item: item, p_ops: ops, p_idem: globalThis.crypto.randomUUID() }),
    async () => { await to.resync(); if (from.status !== 'closed') await from.resync(); },
    async (body) => {
      if (from.status !== 'closed') await from.load();
      return { ok: true, stored: Array.isArray(body.stored) ? body.stored : [] };
    });
  if (r.ok || r.error !== 'busy') return r;
  const g = await giveItem(account, from, item, 1, to);
  if (!g.ok) return g;
  const e = await to.edgeIntent('equip', { equip: ops });
  return e && e.ok ? e : Object.assign({ ok: false, error: 'bad_intent' }, e, { gave: true });
}
