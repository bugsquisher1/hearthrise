// ════════════════════════════════════════════════════════════════════════
// src/session/party-home.js — THE LEADER BRINGS THE WHOLE PARTY HOME IN ONE PRESS (newcomer audit 2026-12-11 #3: a leader of four own heroes
//   pressed Leave on four tabs to change the party's ground or Risk).
//
// No new server verb. A Leave ends only its own hero (combat-sim.js LEAVES_ALONE), so the press sends the verb each hero's own Leave sends
// (hr_hunt_leave, CharacterSession.leaveHunt) for every one of this account's heroes seated in the party and out hunting, then reads them
// again until the server says each one is home. Home is only ever what the envelope says. A seat another account holds cannot be left from
// here (the server takes a Leave from the hero's own player only): `partyOutOf` names it, and the press stays off while it hunts.
//   partyOutOf(account, cs)            { own: [sessions out hunting], others: [names of other accounts' seats hunting], risk } or null
//   bringPartyHome(account, cs, o)     { ok } | { ok: false, error }: the Leaves, then the reads (o.pause, o.tries: test seams)
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf } from './party-sections.js';
import { partyPeersOf } from './party-intents.js';
import { huntOf } from './hunt-sections.js';
import { dangerOf } from './danger-sections.js';

const out = (h) => { const x = huntOf(h); return !!x && !x.ended; };

/**
 * WHO IS OUT in `cs`'s party, by the server's sections: this account's heroes seated in it with a hunt open (`own`), and the names of the
 * seats another account holds that the party view says are hunting (`others`); `risk` the Risk the party's open hunt plays (an own
 * hero's `danger.playing`, whole as `playing`), or null. Null outside a party or with nobody out. Pure over the sections.
 */
export function partyOutOf(account, cs) {
  const p = partyMembershipOf(cs);
  if (!p) return null;
  const mine = partyPeersOf(account, cs).filter((o) => o && o.status !== 'closed');
  const seats = new Set(mine.map((o) => (partyMembershipOf(o) || {}).me).filter(Number.isInteger));
  const own = mine.filter(out);
  const others = p.seats.filter((s) => s.hunting && !seats.has(s.seat)).map((s) => s.name);
  if (!own.length && !others.length) return null;
  const playing = own.map((o) => (dangerOf(o) || {}).playing).find(Boolean) || null;
  return { own, others, hunt: playing ? playing.hunt : p.hunt, risk: playing ? playing.risk : null, playing };
}

/**
 * THE PRESS: a Leave for each own seated hero out hunting, in seat order, then the heroes read again (`o.pause` between reads, at most
 * `o.tries` reads) until none is out. A refused Leave stops there with the server's word; heroes still out after the reads say
 * `still_hunting`. Another account's seat is never touched (its own player leaves it; a Move stays off while one is out, party-move.js).
 * @param {{ pause?: () => Promise<unknown>, tries?: number }} [o]
 */
export async function bringPartyHome(account, cs, o = {}) {
  const was = partyOutOf(account, cs);
  if (!was) return { ok: true, none: true };
  for (const h of was.own) {
    if (!out(h) || (typeof h.leaveAt === 'function' && h.leaveAt() !== null)) continue;
    const r = await h.leaveHunt();
    if (!r || r.ok !== true) return { ok: false, error: (r && r.error) || 'refused' };
  }
  const pause = typeof o.pause === 'function' ? o.pause : () => new Promise((res) => setTimeout(res, 2000));
  const tries = Number.isInteger(o.tries) && o.tries > 0 ? o.tries : 45;
  for (let i = 0; was.own.some(out); i++) {
    if (i >= tries) return { ok: false, error: 'still_hunting' };
    await pause();
    await Promise.all(was.own.map((h) => h.load()));
  }
  /* the leader's own read too, so its party section says nobody hunts before a Start goes */
  if (!was.own.includes(cs) && typeof cs.load === 'function') await cs.load();
  return { ok: true };
}
