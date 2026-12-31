// ════════════════════════════════════════════════════════════════════════
// src/session/danger-intents.js — THE DEPTH LIMIT ON THE DANGER SCALE (1929-depth-limit.sql, 3600-one-depth-rule.sql).
//
//   setDepthLimit(account, cs, limit)   hr_hunt_depth_limit_set (1929): how deep this hero's party may go, a whole Depth the catalogue
//                                bounds (DEPTH_LIMIT): past SAFE_DEPTH a hero can die. The server freezes it with the hunt at the hunt's first
//                                session, and a hunt already open keeps what it froze. The server refuses a party member that does not lead
//                                (not_leader) and a burst (rate_limited).
//   limitFirst(account, cs, hunt)   before a start or a plan on `hunt`: the limit its page shows is the one the server keeps (limitOn), sent when they differ. null when
//                                nothing had to be sent, else setDepthLimit's answer
//   stayInTown(account, cs)      hr_hunt_back_cancel (hero-back.sql): a slain hero waiting to go back stays home
//
// Names only the slot and a Depth; the answer carries the hero's envelope, which the hero takes as a load (rule 11), and the
// own heroes in its party are read again (the leader's limit is the party's). Nothing is predicted: the picker moves only from the
// server's `danger` section.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { partyPeersOf } from './party-intents.js';
import { depthLimitOk } from '../data/danger.js';
import { dangerOf, limitOn } from './danger-sections.js';
import { partyMembershipOf } from './party-sections.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const newIdem = () => globalThis.crypto.randomUUID();
const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function' && !!cs && cs.status !== 'closed'
  && Number.isInteger(cs.slot);

/** This hero's Depth Limit. @returns {Promise<{ok: boolean, error?: string, verb: string}>} */
export const setDepthLimit = (account, cs, limit) => planAsk(account, cs, 'hunt_depth_limit_set', depthLimitOk(limit),
  () => account.server.rpc('hr_hunt_depth_limit_set', { p_slot: cs.slot, p_limit: limit, p_idem: newIdem() }));

export async function limitFirst(account, cs, hunt) {
  const d = dangerOf(cs), to = limitOn(cs, hunt), party = partyMembershipOf(cs);
  return !d || to === null || to === d.limit || (party && !party.isLeader) ? null : setDepthLimit(account, cs, to);
}

/** STAY IN TOWN (hero-back.sql hr_hunt_back_cancel): this slain hero no longer goes back by itself. @returns {Promise<{ok: boolean, error?: string, verb: string}>} */
export const stayInTown = (account, cs) => planAsk(account, cs, 'hunt_back_cancel', true,
  () => account.server.rpc('hr_hunt_back_cancel', { p_slot: cs.slot, p_idem: newIdem() }));

function planAsk(account, cs, verb, good, send) {
  if (!usable(account, cs) || !good) return Promise.resolve({ ok: false, error: 'bad_intent', verb });
  return askVia(cs, verb, async () => {
    const ans = await send();
    const b = ans && isObj(ans.body) ? ans.body : null;
    if (!(ans && ans.ok && b && b.ok === true)) {
      await afterRefusal(cs, ans);
      return { ok: false, error: (b && typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', verb };
    }
    await cs.load(isObj(b.envelope) ? b.envelope : null);
    await Promise.all(partyPeersOf(account, cs).filter((o) => o && o !== cs && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
    return { ok: true, verb };
  });
}
