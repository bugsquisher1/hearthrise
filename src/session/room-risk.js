// ════════════════════════════════════════════════════════════════════════
// src/session/room-risk.js — A BOSS ROOM'S RISK, REMEMBERED PER ROOM (1117-boss-room-risk.sql hr_hunt_room_risk_set; spec BR-1, 12-targets 15.2).
//
//   roomRiskOf(cs, hunt)                 the Risk this hero's room `hunt` would open on now, the server's (the `danger` section: its pick for the
//                                        room, else its plan's Risk, else the default); null before the section comes
//   roomRiskKills(risk)                  can a hero die on it (the one stance that never breaks off; RD-Q3 a)
//   setRoomRisk(account, cs, hunt, risk) hr_hunt_room_risk_set: this hero's pick for that room, a stance id (data/danger.js RISKS). The server
//                                        freezes it as the room opens; a fight under way and a series keep what they froze. It refuses a member
//                                        that does not lead (not_leader), an unknown room or Risk (bad_room, bad_risk) and a burst (rate_limited).
//
// A read and one intent, as danger-intents.js setRisk: names only the slot and two catalogue words, the answer carries the hero's envelope (rule
// 11), nothing is predicted. Loaded with the boss panels (shell/windows/boss-door.js), never with a first town.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { partyPeersOf } from './party-intents.js';
import { RISKS, DEFAULT_RISK } from '../data/danger.js';

const VERB = 'hunt_room_risk_set';
const HUNT = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const stance = (v) => (typeof v === 'string' && Object.hasOwn(RISKS, v) ? v : null);

export function roomRiskOf(cs, hunt) {
  const d = cs && typeof cs.read === 'function' ? cs.read('danger') : null;
  if (!isObj(d)) return null;
  return (isObj(d.rooms) && Object.hasOwn(d.rooms, hunt) && stance(d.rooms[hunt])) || stance(d.risk) || DEFAULT_RISK;
}

export const roomRiskKills = (risk) => !!stance(risk) && RISKS[risk].breakOff === false;

/** @returns {Promise<{ok: boolean, error?: string, verb: string}>} */
export function setRoomRisk(account, cs, hunt, risk) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !Number.isInteger(cs.slot) || !HUNT.test(String(hunt)) || !stance(risk)) {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: VERB });
  }
  return askVia(cs, VERB, async () => {
    const ans = await account.server.rpc('hr_hunt_room_risk_set', { p_slot: cs.slot, p_hunt: hunt, p_risk: risk, p_idem: globalThis.crypto.randomUUID() });
    const b = ans && isObj(ans.body) ? ans.body : null;
    if (!(ans && ans.ok && b && b.ok === true)) {
      await afterRefusal(cs, ans);
      return { ok: false, error: (b && typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', verb: VERB };
    }
    await cs.load(isObj(b.envelope) ? b.envelope : null);
    await Promise.all(partyPeersOf(account, cs).filter((o) => o && o !== cs && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
    return { ok: true, verb: VERB };
  });
}
