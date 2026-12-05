// ════════════════════════════════════════════════════════════════════════
// src/session/imbue-intents.js — PUTTING AN IMBUEMENT ON A HERO'S SLOT, ONE INTENT (hr_imbue_apply: 1063-flame-temper.sql, restated by
// 1071-tp-im-server.sql, 1077-worn-imbues.sql and 1078-imbue-fee-timer.sql; docs/design/redesign/21-flame-temper-imbue-loot.md sections
// 3.5, 3.6 and 7.3, D-19 and D-20).
//
//   applyImbue(account, cs, imbue, equipSlot, price)   hr_imbue_apply at the fee the `imbues` section showed (its `fees`)
//
// The intent names this character's slot, the imbuement (a catalogue id: the server reads its band, its kind's slot and its item from
// hr_imbue_rules) and the equip slot it goes on, with the price the player SAW. The server takes one made imbuement from the bag, then the
// account's Storage, re-quotes the fee at the imbuement's band under its lock and refuses `quote_changed` rather than burn another sum,
// refuses an open hunt (`hunt_open`: imbuements are put on in town), a band more than wearAhead over its Level (`band_locked`), a slot of
// another kind (`wrong_slot`) and a bare slot (`no_piece`). A new one replaces the old on that slot, whose hours are lost.
// ON OK THE ANSWER CARRIES THE ENVELOPE (rule 11, `envelope`): the hero takes it as a load, so the slot shows the imbuement, the bag one
// fewer and the purse the fee lighter only from the server's word. A refusal re-reads the hero once (A20, quoted-ask.js) before its words
// are said, so a retry never sends the stale price; the verb rides the refusal so its words are the imbuement's own (refusal-words.js
// REFUSAL_VERB_WORDS.imbue_apply).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { imbueSlotOf } from '../core/imbue.js';

const VERB = 'imbue_apply';
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const newIdem = () => globalThis.crypto.randomUUID();
const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function' && !!cs && cs.status !== 'closed'
  && Number.isInteger(cs.slot);

/**
 * Put one `imbue` on this hero's `equipSlot` at `price`, the fee the server's section quoted.
 * @returns {Promise<{ok: boolean, error?: string, verb?: string}>}
 */
export function applyImbue(account, cs, imbue, equipSlot, price) {
  if (!usable(account, cs) || typeof imbue !== 'string' || imbueSlotOf(imbue) === null || equipSlot !== imbueSlotOf(imbue) || !Number.isSafeInteger(price) || price < 0) {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: VERB });
  }
  return askVia(cs, VERB, async () => {
    const ans = await account.server.rpc('hr_imbue_apply', { p_slot: cs.slot, p_equip_slot: equipSlot, p_imbue: imbue, p_price: price, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : null;
    if (!(ans && ans.ok && b && b.ok === true)) {
      await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
      return Object.assign(refusalOf(ans || {}), { verb: VERB });
    }
    /* a replayed receipt carries no envelope, so the hero is read */
    if (cs.status !== 'closed') await cs.load(isObj(b.envelope) ? b.envelope : null);
    return { ok: true, verb: VERB, gold: Number.isSafeInteger(b.gold) ? b.gold : null };
  });
}
