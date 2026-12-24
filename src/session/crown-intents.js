// ════════════════════════════════════════════════════════════════════════
// src/session/crown-intents.js — KEEPING A LOOK FOR CROWNS (1263-crowns-book.sql hr_crown_store_buy; the wardrobe calls of 2026-12-14).
//
// ONE intent naming this character's slot, the store item and the price the `crowns` section showed (crownsOf: never a price of its own),
// and a fresh key. The server re-reads its own catalogue, price, balance, ownership and day under its locks and answers quote_changed when
// the price moved. ON OK THE ANSWER IS THE ENVELOPE (rule 11): it is taken as the character, so the look shows kept and the balance moved
// only from the server's word; a refusal re-reads once (the screen was behind).
//   keepLook(account, cs, offer)   hr_crown_store_buy at offer.crowns   offer: { item, crowns } (crownsOf's store row)
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal, rereadOthers } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

const ITEM = /^[a-z0-9_]{1,40}$/;

/** Keep the store look `offer` for this account at the Crowns the server showed. Resolves to { ok } or the refusal. */
export function keepLook(account, cs, offer) {
  if (!account || !account.server || typeof account.server.rpc !== 'function' || !cs || !Number.isInteger(cs.slot)
      || !offer || !ITEM.test(String(offer.item)) || !Number.isSafeInteger(offer.crowns) || offer.crowns < 1) {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: 'crown_store_buy' });
  }
  return askVia(cs, 'crown_store_buy', async () => {
    const ans = await account.server.rpc('hr_crown_store_buy',
      { p_slot: cs.slot, p_item: offer.item, p_price_seen: offer.crowns, p_idem: globalThis.crypto.randomUUID() });
    const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (ans && ans.ok && b.ok === true) {
      if (cs.status !== 'closed' && typeof cs.load === 'function') await cs.load(b);
      await rereadOthers(account, cs);   // the look and the balance are the account's
      return { ok: true };
    }
    const r = Object.assign(refusalOf(ans), { verb: 'crown_store_buy' });
    await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
    return r;
  });
}
