// ════════════════════════════════════════════════════════════════════════
// src/session/hunt-equip-intents.js — PUTTING ON AN UPGRADE IN A HUNT (Tyler 2026-12-06; supabase/migrations/1175-hunt-equip.sql, 1490-hunt-equip-pieces.sql).
//
// A hunting hero puts on pieces from its own bag, or the account's free Rares and Signatures: armor freely, the weapon only for one of the
// same type. ONE intent, hr_hunt_equip(p_slot, p_ops, p_idem): this hero's slot and { equip slot: item id | { piece: id } | null } (null only
// for the off-hand beside a two-handed weapon), never a count, a stat or a price. The server checks the catalogue, the hero's Level, the hunt's rules and its
// own bag under the hero's lock, takes the pieces out of the bag at once and puts them on at the seed horizon, the instant past every
// combat swing the browser was shown (a death seen coming cannot be dodged). ON OK THE ANSWER IS THE ENVELOPE (rule 11): it is taken as
// the character, so the bag loses the pieces and the `hunt_equip` section lists them (hunt-equip-sections.js), only from the server's word.
//   huntEquip(account, cs, ops)   hr_hunt_equip
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { refusalOf } from './refusal.js';
import { afterRefusal } from './quoted-ask.js';
import { newIdem } from './catch-up.js';

const VERB = 'hunt_equip';
const SLOT = /^[a-z0-9_]{1,32}$/;
const ITEM = /^[a-z0-9_]{1,64}$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

const opOk = (v) => v === null || (isObj(v) ? ID.test(String(v.piece)) : ITEM.test(String(v)));

/** ONE press: put `ops` on `cs` in its hunt (a Rare's op is { piece, base }, gear-gate.js huntOps: its id alone is sent). @returns {Promise<{ok:true}|{ok:false, error:string, verb:string}>} */
export function huntEquip(account, cs, ops) {
  const keys = isObj(ops) ? Object.keys(ops) : [];
  if (!account || !account.server || !cs || cs.status === 'closed' || !Number.isInteger(cs.slot) || !keys.length || keys.length > 14
    || keys.some((k) => !SLOT.test(k) || !opOk(ops[k]))) return Promise.resolve({ ok: false, error: 'bad_intent', verb: VERB });
  return askVia(cs, VERB, async () => {
    const ans = await account.server.rpc('hr_hunt_equip', { p_slot: cs.slot, p_ops: Object.fromEntries(keys.map((k) => [k, isObj(ops[k]) ? { piece: ops[k].piece } : ops[k]])), p_idem: newIdem() });
    const body = ans && ans.body && typeof ans.body === 'object' ? ans.body : null;
    /* the envelope is the character (taken like a load, read again only when it would not land) */
    if (ans && ans.ok && body && body.ok === true) { if (cs.status !== 'closed') await cs.load(body); return { ok: true }; }
    await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
    const r = refusalOf(ans || {});
    return Object.assign(r, { verb: r.verb || VERB });
  });
}
