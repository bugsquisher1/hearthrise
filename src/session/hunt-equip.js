// ════════════════════════════════════════════════════════════════════════
// src/session/hunt-equip.js — PUTTING ON AN UPGRADE IN A HUNT (Tyler 2026-12-06; supabase/migrations/1175-hunt-equip.sql).
//
// A hunting hero puts on pieces from its own bag: armor freely, the weapon only for one of the same type. ONE intent,
// hr_hunt_equip(p_slot, p_ops, p_idem): this hero's slot and { equip slot: item id | null } (null only for the off-hand beside a
// two-handed weapon), never a count, a stat or a price. The server checks the catalogue, the hero's Level, the hunt's rules and its
// own bag under the hero's lock, takes the pieces out of the bag at once and puts them on at the seed horizon, the instant past every
// combat swing the browser was shown (a death seen coming cannot be dodged). ON OK THE ANSWER IS THE ENVELOPE (rule 11): it is taken as
// the character, so the bag loses the pieces and the `hunt_equip` section lists them, only from the server's word.
//   huntEquip(account, cs, ops)   hr_hunt_equip
//   huntEquipOf(cs)               the `hunt_equip` section: [{ slot, item, landsAtMs }] on their way, [] with none
// A read of the envelope only, REPLACED by each envelope (CLAUDE.md §6). Nothing here computes a number.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { refusalOf } from './refusal.js';
import { afterRefusal } from './quoted-ask.js';
import { newIdem } from './catch-up.js';

const VERB = 'hunt_equip';
const SLOT = /^[a-z0-9_]{1,32}$/;
const ITEM = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** The pieces on their way to this hero's worn set, as the server's `hunt_equip` section holds them (item null: the off-hand comes off
    beside a two-handed weapon), [] with none or no section. */
export function huntEquipOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('hunt_equip') : null;
  if (!isObj(s) || !Array.isArray(s.pending)) return [];
  return s.pending.filter((p) => isObj(p) && SLOT.test(String(p.equip_slot)) && (p.item === null || ITEM.test(String(p.item))) && Number.isSafeInteger(p.lands_at_ms))
    .map((p) => Object.freeze({ slot: p.equip_slot, item: p.item, landsAtMs: p.lands_at_ms }));
}

/** ONE press: put `ops` on `cs` in its hunt. @returns {Promise<{ok:true}|{ok:false, error:string, verb:string}>} */
export function huntEquip(account, cs, ops) {
  const keys = isObj(ops) ? Object.keys(ops) : [];
  if (!account || !account.server || !cs || cs.status === 'closed' || !Number.isInteger(cs.slot) || !keys.length || keys.length > 14
    || keys.some((k) => !SLOT.test(k) || !(ops[k] === null || ITEM.test(String(ops[k]))))) return Promise.resolve({ ok: false, error: 'bad_intent', verb: VERB });
  return askVia(cs, VERB, async () => {
    const ans = await account.server.rpc('hr_hunt_equip', { p_slot: cs.slot, p_ops: Object.assign({}, ops), p_idem: newIdem() });
    const body = ans && ans.body && typeof ans.body === 'object' ? ans.body : null;
    /* the envelope is the character (taken like a load, read again only when it would not land) */
    if (ans && ans.ok && body && body.ok === true) { if (cs.status !== 'closed') await cs.load(body); return { ok: true }; }
    await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
    const r = refusalOf(ans || {});
    return Object.assign(r, { verb: r.verb || VERB });
  });
}
