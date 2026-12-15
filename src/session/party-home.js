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
//   joinHomeOf(account, cs)            the heroes that come home to join a friend: `cs` out hunting and at most one party mate
//   homeThenJoin(account, cs, inv, o)  those Leaves, the reads, then ONE join (party-intents.js joinWith)
//   homeThenInvite(cs, send, o)        an invite the server refused `hunt_open`: the hero's Leave, the reads, then the invite again
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf, bringable, bringOrder } from './party-sections.js';
import { partyPeersOf, joinWith } from './party-intents.js';
import { huntOf } from './hunt-sections.js';
import { dangerOf } from './danger-sections.js';
import { nameOf } from './item-sections.js';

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
  const r = await leaveAll(was.own, o);
  if (!r.ok) return r;
  /* the leader's own read too, so its party section says nobody hunts before a Start goes */
  if (!was.own.includes(cs) && typeof cs.load === 'function') await cs.load();
  return { ok: true };
}

/* A Leave for each of `heroes` out hunting (one already leaving is not asked twice), then their reads until the server says each is home. */
async function leaveAll(heroes, o) {
  for (const h of heroes) {
    if (!out(h) || (typeof h.leaveAt === 'function' && h.leaveAt() !== null)) continue;
    const r = await h.leaveHunt();
    if (!r || r.ok !== true) return { ok: false, error: (r && r.error) || 'refused' };
  }
  const pause = typeof o.pause === 'function' ? o.pause : () => new Promise((res) => setTimeout(res, 2000));
  const tries = Number.isInteger(o.tries) && o.tries > 0 ? o.tries : 45;
  for (let i = 0; heroes.some(out); i++) {
    if (i >= tries) return { ok: false, error: 'still_hunting' };
    await pause();
    await Promise.all(heroes.map((h) => h.load()));
  }
  return { ok: true };
}

/**
 * WHO COMES HOME TO JOIN A FRIEND (friends flow 2026-12-13: Join on a hero out hunting read "Leave the hunt, then Join"): `cs` if it hunts,
 * and, when no other own hero waits in town to come along (bringable), the first of `cs`'s own party mates out hunting by the join order. A
 * four's share with one friend is two, so the rest of the company hunts on. Pure over the sections: [CharacterSession].
 */
export function joinHomeOf(account, cs) {
  if (!out(cs)) return [];
  const all = (typeof account.characters === 'function' ? account.characters() : [cs]).filter((o) => o && o !== cs && o.status !== 'closed');
  if (all.some((o) => !out(o) && bringable(o, cs))) return [cs];
  const p = partyMembershipOf(cs);
  const mates = p ? all.filter((o) => out(o) && (partyMembershipOf(o) || {}).id === p.id) : [];
  return [cs].concat(bringOrder(cs, mates).slice(0, 1));
}

/**
 * JOIN FROM A HUNT IN ONE PRESS: the heroes joinHomeOf names leave their hunt (each Leave lands at the server's settle, so a death seen
 * coming is never dodged), the reads wait until the server says they are home, then ONE join (party-intents.js joinWith: the mate that
 * came home is first in its join order, so it is the one asked for). A refused Leave, or a hunt still open after the reads, answers with the server's word and joins nothing.
 * @param {{ pause?: () => Promise<unknown>, tries?: number }} [o]
 */
export async function homeThenJoin(account, cs, invite, o = {}) {
  const home = joinHomeOf(account, cs);
  if (home.length) {
    const r = await leaveAll(home, o);
    if (!r.ok) return Object.assign(r, { name: nameOf(cs) });
  }
  return joinWith(account, cs, invite);
}

/**
 * INVITE A FRIEND FROM A HUNT IN ONE PRESS (blind playthrough 2026-12-13: a new hero's Invite read "Leave your hunt to invite", then Leave hunt,
 * Social, Friends, Invite again). `send` is the invite as its press sends it. Only when the server refuses it `hunt_open` and this hero is
 * the one out hunting does the hero leave (its own Leave, landing at the server's settle), the reads wait until the server says it is home,
 * and the same invite goes once more; its answer then carries `cameHome`. Any other answer is returned as it is.
 * @param {{ pause?: () => Promise<unknown>, tries?: number }} [o]
 */
export async function homeThenInvite(cs, send, o = {}) {
  const first = await send();
  if (!first || first.ok || first.error !== 'hunt_open' || !out(cs)) return first;
  const left = await leaveAll([cs], o);
  if (!left.ok) return Object.assign({}, first, { error: left.error });
  const again = await send();
  return again && again.ok ? Object.assign(again, { cameHome: true }) : again;
}
