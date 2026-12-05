// ════════════════════════════════════════════════════════════════════════
// src/session/temper-intents.js — TEMPERING A HERO'S GEAR SLOT, ONE INTENT A PRESS (hr_temper_rank, hr_temper_seat: 1063-flame-temper.sql,
// restated by 1071-tp-im-server.sql and 1130-lever-sweep.sql; docs/design/redesign/21-flame-temper-imbue-loot.md sections 2.2, 2.5, 2.6).
//
//   rankTemper(account, cs, equipSlot, price)   the slot's next rank at the fee the `temper_steps` section quoted (its `quote.fee`)
//   seatTemper(account, cs, equipSlot, price)   the slot's ranks re-seated on the worn tier at the section's `quote.seat`
//
// The intent names this character's slot, the equip slot and the price the player SAW. The server reads the worn piece, the hero's Level,
// the rank and the kit (the worn band's Tempering Salts, from the bag then the account's Storage) under its lock, re-quotes and refuses
// `quote_changed` rather than take another sum, and refuses an open hunt (`hunt_open`: gear is tempered in town), a locked rank
// (`rank_locked`), a kit nobody can make yet (`kits_owed`) and a slot whose ranks wait for a re-seat (`not_seated`).
// ON OK THE ANSWER CARRIES THE ENVELOPE (rule 11, `envelope`): the hero takes it as a load, so the slot's rank, the bag's kits and the purse
// move only by the server's word. A refusal re-reads the hero once (A20, quoted-ask.js) before its words are said, so a retry never sends
// the stale price; the verb rides the refusal so its words are Tempering's own (refusal-words.js REFUSAL_VERB_WORDS.temper_rank).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

const RANK = 'temper_rank', SEAT = 'temper_seat';
const SLOT = /^[a-z0-9]{1,16}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const newIdem = () => globalThis.crypto.randomUUID();
const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function' && !!cs && cs.status !== 'closed'
  && Number.isInteger(cs.slot);
const fair = (equipSlot, price) => SLOT.test(String(equipSlot)) && Number.isSafeInteger(price) && price >= 0;

/* The server's answer, taken: ok carries the hero (a replayed receipt carries none, so the hero is read); a refusal re-reads it once. */
async function answered(cs, verb, ans) {
  const b = ans && isObj(ans.body) ? ans.body : null;
  if (!(ans && ans.ok && b && b.ok === true)) {
    await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
    return Object.assign(refusalOf(ans || {}), { verb });
  }
  if (cs.status !== 'closed') await cs.load(isObj(b.envelope) ? b.envelope : null);
  return { ok: true, verb, gold: Number.isSafeInteger(b.gold) ? b.gold : null };
}

/**
 * The next Temper rank on this hero's `equipSlot` at `price`, the fee the server's section quoted.
 * @returns {Promise<{ok: boolean, error?: string, verb?: string}>}
 */
export function rankTemper(account, cs, equipSlot, price) {
  if (!usable(account, cs) || !fair(equipSlot, price)) return Promise.resolve({ ok: false, error: 'bad_intent', verb: RANK });
  return askVia(cs, RANK, async () => answered(cs, RANK,
    await account.server.rpc('hr_temper_rank', { p_slot: cs.slot, p_equip_slot: equipSlot, p_price: price, p_idem: newIdem() })));
}

/**
 * Re-seat the ranks of this hero's `equipSlot` on the tier it wears now, at `price`, the seat the server's section quoted.
 * @returns {Promise<{ok: boolean, error?: string, verb?: string}>}
 */
export function seatTemper(account, cs, equipSlot, price) {
  if (!usable(account, cs) || !fair(equipSlot, price)) return Promise.resolve({ ok: false, error: 'bad_intent', verb: SEAT });
  return askVia(cs, SEAT, async () => answered(cs, SEAT,
    await account.server.rpc('hr_temper_seat', { p_slot: cs.slot, p_equip_slot: equipSlot, p_price: price, p_idem: newIdem() })));
}
