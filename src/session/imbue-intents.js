// ════════════════════════════════════════════════════════════════════════
// src/session/imbue-intents.js — PUTTING AN IMBUEMENT ON A HERO'S SLOT, AND ADDING HOURS TO IT, AN INTENT EACH (hr_imbue_apply and
// hr_imbue_extend: 2755-imbue-nine.sql; docs/design/redesign/21-flame-temper-imbue-loot.md sections 3.5, 3.6 and 7.3, D-19 and D-20).
//
//   applyImbue(account, cs, imbue, equipSlot, price)   hr_imbue_apply at the fee the `imbues` section showed (its `fees`)
//   extendImbue(account, cs, equipSlot, piece)         hr_imbue_extend: IMBUE.extendPieces of one boss's piece for IMBUE.extendHours more hours
//
// The intent names this character's slot, the imbuement (a catalogue id: the server reads its band, its kind's slot and its item from
// hr_imbue_rules) and the equip slot it goes on, with the price the player SAW. The server takes one made imbuement from the bag, then the
// account's Storage, re-quotes the fee at the imbuement's band under its lock and refuses `quote_changed` rather than burn another sum,
// refuses an open hunt (`hunt_open`: imbuements are put on in town), a band more than wearAhead over its Level (`band_locked`), a slot of
// another kind (`wrong_slot`) and a bare slot (`no_piece`). A new one replaces the old on that slot, whose unused hours come back to the
// account (the section's `hours`) and go on first when that imbuement is put on again; the same one adds its hours.
// ON OK THE ANSWER CARRIES THE ENVELOPE (rule 11, `envelope`): the hero takes it as a load, so the slot shows the imbuement, the bag one
// fewer and the purse the fee lighter only from the server's word. A refusal re-reads the hero once (A20, quoted-ask.js) before its words
// are said, so a retry never sends the stale price; the verb rides the refusal so its words are the imbuement's own (refusal-words.js
// REFUSAL_VERB_WORDS.imbue_apply and imbue_extend).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { imbueSlotOf } from '../core/imbue.js';
import { IMBUE_SLOTS } from '../data/imbue-rules.js';
import { EXTEND_PIECES } from '../data/imbue-extend.js';

const VERB = 'imbue_apply', EXTEND = 'imbue_extend';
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
  return ask(cs, VERB, () => account.server.rpc('hr_imbue_apply', { p_slot: cs.slot, p_equip_slot: equipSlot, p_imbue: imbue, p_price: price, p_idem: newIdem() }));
}

/** Add hours to what `equipSlot` wears for IMBUE.extendPieces of the boss piece `piece`; the server takes them from the bag, then Storage. */
export function extendImbue(account, cs, equipSlot, piece) {
  if (!usable(account, cs) || !Object.values(IMBUE_SLOTS).includes(equipSlot) || !EXTEND_PIECES.includes(piece)) return Promise.resolve({ ok: false, error: 'bad_intent', verb: EXTEND });
  return ask(cs, EXTEND, () => account.server.rpc('hr_imbue_extend', { p_slot: cs.slot, p_equip_slot: equipSlot, p_piece: piece, p_idem: newIdem() }));
}

/* one press as the server answers it: the refusal with its verb, or the hero its envelope carries */
function ask(cs, verb, send) {
  return askVia(cs, verb, async () => {
    const ans = await send();
    const b = ans && isObj(ans.body) ? ans.body : null;
    if (!(ans && ans.ok && b && b.ok === true)) {
      await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
      return Object.assign(refusalOf(ans || {}), { verb });
    }
    /* a replayed receipt carries no envelope, so the hero is read */
    if (cs.status !== 'closed') await cs.load(isObj(b.envelope) ? b.envelope : null);
    return { ok: true, verb, gold: Number.isSafeInteger(b.gold) ? b.gold : null };
  });
}
