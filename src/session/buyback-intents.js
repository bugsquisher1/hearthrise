// ════════════════════════════════════════════════════════════════════════
// src/session/buyback-intents.js — BUY BACK WHAT THE SHOP JUST BOUGHT (1992-store-buyback.sql).
//
//   askSales(account)                 hr_buyback_view: the account's last ten lines sold to the Shop in the last hour, or null while the server has none to say
//                                     [{ sale, item, qty, gold, slot, leftMs, piece: null | a Rare's facts }]
//   buyBack(account, cs, row)         hr_store_buyback: that line whole, into hero `cs`'s bag, at the price it was sold for; { ok, sales, stored: it went to Storage }
// The client names the sale and the item. The count and the price are the server's own journal's; the answer is the hero's envelope and the list left.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

/** What the server keeps for Buy Back (hr_store_sales_of c_most): the newest lines sold, a stack or a Rare each, for an hour. */
export const BUYBACK_LINES = 10;

const ITEM = /^[a-z0-9_]{1,64}$/, SALE = /^[1-9][0-9]{0,17}$/;
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const whole = (n) => (Number.isSafeInteger(Number(n)) && Number(n) >= 0 ? Number(n) : null);

function pieceOf(p) {
  if (!isObj(p) || typeof p.base !== 'string' || !ITEM.test(p.base)) return null;
  const traits = (Array.isArray(p.traits) ? p.traits : []).filter((x) => isObj(x) && typeof x.id === 'string');
  return { id: String(p.id), base: p.base, slot: p.slot, rarity: p.rarity, traits, signature: typeof p.signature === 'string' ? p.signature : null, il: whole(p.il) };
}
/** The server's list, checked row by row. Pure. */
export function salesOf(list) {
  if (!Array.isArray(list)) return null;
  return list.filter((r) => isObj(r) && SALE.test(String(r.sale)) && typeof r.item === 'string' && ITEM.test(r.item) && whole(r.qty) && whole(r.gold) !== null)
    .map((r) => ({ sale: String(r.sale), item: r.item, qty: Number(r.qty), gold: Number(r.gold), slot: whole(r.slot), leftMs: whole(r.left_ms) || 0, piece: pieceOf(r.piece) }));
}

export async function askSales(account) {
  if (!account || !account.server) return null;
  const ans = await Promise.resolve().then(() => account.server.rpc('hr_buyback_view', {})).catch(() => null);
  return ans && ans.ok && isObj(ans.body) && ans.body.ok === true ? salesOf(ans.body.sales) : null;
}

export function buyBack(account, cs, row) {
  if (!account || !account.server || !cs || !Number.isInteger(cs.slot) || !row || !SALE.test(String(row.sale)) || !ITEM.test(String(row.item))) return Promise.resolve({ ok: false, error: 'bad_intent', verb: 'store_buyback' });
  return askVia(cs, 'store_buyback', async () => {
    const ans = await account.server.rpc('hr_store_buyback', { p_slot: cs.slot, p_sale: row.sale, p_item: row.item, p_idem: globalThis.crypto.randomUUID() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (ans && ans.ok && b.ok === true) { if (cs.status !== 'closed') await cs.load(b); return { ok: true, sales: salesOf(b.sales), stored: isObj(b.stored) }; }
    const r = refusalOf(ans || {});
    await afterRefusal(cs, ans);
    return Object.assign(r, { verb: r.verb || 'store_buyback' });
  });
}
