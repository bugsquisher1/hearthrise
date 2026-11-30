// ════════════════════════════════════════════════════════════════════════
// src/session/hall-works-intents.js — THE HALL'S WORKS: THE ONE PRESS (lane/sw3-works-client; 1099-hall-work-buy.sql).
//
//   buyHallWork(account, cs, work, priceSeen)  ONE hr_hall_work_buy(p_slot, p_work, p_price, p_idem): the next work and the price the
//       player SAW (the server's quote). The server re-quotes under its locks and refuses rather than charge another sum (quote_changed,
//       work_out_of_order) or past its gates (hall_incomplete, works_complete, work_daily_cap, insufficient_gold). On ok the answer IS
//       the pressing hero's envelope (rule 11) and is taken as the character; the purse and the works are the account's, so its other
//       open heroes are re-read. A refusal the server answered re-reads this hero once (quoted-ask.js), so the price on screen is the
//       server's again; it names its verb `hall_work_buy` (src/data/refusal-words.js).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { newIdem } from './catch-up.js';

const VERB = 'hall_work_buy';
const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function'
  && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot);

function rereadOthers(account, cs) {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  return Promise.all(all.filter((o) => o !== cs && o && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
}

/** Buy work `work` at `priceSeen` gold. Resolves { ok: true, work, gold } or the refusal { ok: false, error, verb, ... }. */
export function buyHallWork(account, cs, work, priceSeen) {
  if (!usable(account, cs) || !Number.isSafeInteger(work) || work < 0 || !Number.isSafeInteger(priceSeen) || priceSeen < 1) {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: VERB });
  }
  return askVia(cs, VERB, async () => {
    const ans = await account.server.rpc('hr_hall_work_buy', { p_slot: cs.slot, p_work: work, p_price: priceSeen, p_idem: newIdem() });
    const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (ans && ans.ok && b.ok === true) {
      if (cs.status !== 'closed' && typeof cs.load === 'function') await cs.load(b);
      await rereadOthers(account, cs);
      const c = b.charged && typeof b.charged === 'object' ? b.charged : {};
      return { ok: true, work, gold: Number.isSafeInteger(c.gold) ? c.gold : priceSeen };
    }
    const r = refusalOf(ans || {});
    await afterRefusal(cs, ans || {});
    return { ...r, verb: r.verb || VERB };
  });
}
