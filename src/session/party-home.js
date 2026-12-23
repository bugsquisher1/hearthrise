// ════════════════════════════════════════════════════════════════════════
// src/session/party-home.js — THE LEADER BRINGS THE WHOLE PARTY HOME IN ONE PRESS (newcomer audit 2026-12-11 #3: a leader of four own heroes
//   pressed Leave on four tabs to change the party's ground or Risk).
//
// Bringing the party home is no new server verb. A Leave ends only its own hero (combat-sim.js LEAVES_ALONE), so the press sends the verb each hero's own Leave sends
// (hr_hunt_leave, CharacterSession.leaveHunt) for every one of this account's heroes seated in the party and out hunting, then reads them
// again until the server says each one is home. Home is only ever what the envelope says. A seat another account holds cannot be left from
// here (the server takes a Leave from the hero's own player only): `partyOutOf` names it, and the press stays off while it hunts.
//   partyOutOf(account, cs)            { own: [sessions out hunting], others: [names of other accounts' seats hunting], risk } or null
//   ownPartyOut(account, cs)          the own heroes out when the party is this account's alone (no seat of another) and comes home together, else []
//   leaveOwnParty(account, cs)         { ok } | { ok: false, error }: those heroes' Leaves, `cs` first, with no wait (the hunt bar's press)
//   bringPartyHome(account, cs, o)     { ok } | { ok: false, error }: the Leaves, then the reads (o.pause, o.tries: test seams)
//   backToParty(account, cs, mate, go, o)  a hero that fell out of its party goes back: its own hunt left, its seat beside `mate`, the party's hunt
//   groupOwnHeroes(account, lead, others, go, o)  own heroes become `lead`'s party: planned in, home, seated, then `go()`
//   joinHomeOf(account, cs)            the heroes that come home to join a friend: `cs` out hunting and at most one party mate
//   homeThenJoin(account, cs, inv, o)  ONE intent (party-intents.js leaveThenJoin, 1268-leave-then.sql): the server sends those heroes
//                                      home and joins once they are, page open or closed; the page only reads how it ended (planEnd)
//   homeThenInvite(account, cs, target, o)  an Invite pressed on a hero out hunting: ONE intent (leaveThenInvite), the server brings it
//                                      home first only when the invite needs it; in town, the plain invite
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf, bringable, bringOrder } from './party-sections.js';
import { partyPeersOf, inviteOwn, joinWith, invitePlayer, leaveThenJoin, leaveThenInvite } from './party-intents.js';
import { ownPlanOf } from './leave-then-sections.js';
import { huntOf } from './hunt-sections.js';
import { trainingOf } from '../data/training.js';
import { dangerOf } from './danger-sections.js';
import { nameOf } from './item-sections.js';

const out = (h) => { const x = huntOf(h); return !!x && !x.ended; };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  /* a hero training after its job is not out: the party's Start sends it home itself (party-intents.js leaveTraining; town review T66) */
  const own = mine.filter((o) => out(o) && !trainingOf(huntOf(o).huntId));
  const others = p.seats.filter((s) => s.hunting && !seats.has(s.seat)).map((s) => s.name);
  if (!own.length && !others.length) return null;
  const playing = own.map((o) => (dangerOf(o) || {}).playing).find(Boolean) || null;
  return { own, others, hunt: playing ? playing.hunt : p.hunt, risk: playing ? playing.risk : null, playing };
}

/** The own heroes out hunting in a party that is this account's alone, `cs` first; [] while any seat is another account's (or not open here), and [] on
    the line "The rest hunt on": the player picked that one hero leaves (the coach's "Send one to cook": The rest hunt on, then Leave hunt). Pure. */
export function ownPartyOut(account, cs) {
  const p = partyMembershipOf(cs), was = p ? partyOutOf(account, cs) : null;
  if (!was || p.leaveTogether === false || !was.own.includes(cs)) return [];
  const mine = new Set(partyPeersOf(account, cs).filter((o) => o && o.status !== 'closed').map((o) => (partyMembershipOf(o) || {}).me));
  return p.seats.every((s) => mine.has(s.seat)) ? [cs, ...was.own.filter((o) => o !== cs)] : [];
}

/** THE HUNT BAR'S LEAVE in such a party (beta audit 2026-12-18: it took one hero home and the rest hunted on unsaid): every own hero's own Leave. */
export const leaveOwnParty = (account, cs) => sendLeaves(ownPartyOut(account, cs));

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

/* A Leave for each of `heroes` out hunting (one already leaving is not asked twice). */
async function sendLeaves(heroes) {
  for (const h of heroes) {
    if (!out(h) || (typeof h.leaveAt === 'function' && h.leaveAt() !== null)) continue;
    const r = await h.leaveHunt();
    if (!r || r.ok !== true) return { ok: false, error: (r && r.error) || 'refused' };
  }
  return { ok: true };
}

/* ...then their reads until the server says each is home. */
async function leaveAll(heroes, o) {
  const sent = await sendLeaves(heroes);
  if (!sent.ok) return sent;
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
 * BACK TO THE PARTY IT FELL OUT OF (Tyler 2026-12-19). `mate`: an own hero seated there (null: `cs` still holds its seat). A hero out on its own hunt
 * is planned in first, so a page closed on the way keeps the seat for its next Start, then leaves it; home, it takes the seat and
 * `go(hunt)` walks it into the hunt the party has open. `seated`: the party is in town, so the seat is the whole way.
 */
export async function backToParty(account, cs, mate, go, o = {}) {
  const inIt = () => { const p = partyMembershipOf(cs); return !!p && (!mate || p.id === (partyMembershipOf(mate) || {}).id); };
  const sit = async () => { const r = await inviteOwn(account, mate, cs.slot); return r && !r.ok && r.error === 'already_member' ? { ok: true } : r; };
  if (!inIt()) {
    if (!mate) return { ok: false, error: 'no_party' };
    let r = await sit();
    if (!r || !r.ok) return r || { ok: false, error: 'refused' };
    if (out(cs)) {
      const home = await leaveAll([cs], o);
      if (!home.ok) return home;
      r = await sit();
      if (!r || !r.ok) return r || { ok: false, error: 'refused' };
    }
  }
  const p = partyMembershipOf(mate || cs);
  return p && p.anyHunting && p.hunt ? go(p.hunt) : { ok: true, seated: true };
}

/**
 * OWN HEROES BECOME ONE PARTY (src/shell/own-party.js, 2026-12-20). A seat is taken in town only (hr_party_seat_own), so each of `others` is
 * planned in beside `lead` first (a page closed on the way keeps the plan: the server seats it at the next Start), then everyone out leaves, is
 * read until home and takes its seat, and `go()` sends the party out. `o.stay`: `lead`'s party is out already and hunts on, so only `others` come
 * home. The first refusal stops it there with the server's word; a hero still seated in another party out hunting is asked again once it is home.
 * @param {{ stay?: boolean, pause?: () => Promise<unknown>, tries?: number }} [o]
 */
export async function groupOwnHeroes(account, lead, others, go, o = {}) {
  const seated = (h) => { const p = partyMembershipOf(lead), q = partyMembershipOf(h); return !!p && !!q && p.id === q.id; };
  const seat = async (first) => {
    for (const h of others) {
      if (seated(h)) continue;
      const r = await inviteOwn(account, lead, h.slot);
      if (!r || (!r.ok && r.error !== 'already_member' && !(first && r.error === 'already_in_party'))) return r || { ok: false, error: 'refused' };
    }
    return { ok: true };
  };
  for (const step of [() => seat(true), () => leaveAll(o.stay ? others : [lead, ...others], o), () => seat(false)]) { const r = await step(); if (!r.ok) return r; }
  return go();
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
 * JOIN FROM A HUNT IN ONE PRESS: ONE intent (party-intents.js leaveThenJoin, 1268-leave-then.sql). The heroes joinHomeOf names leave their
 * hunt (each Leave lands at the server's settle, so a death seen coming is never dodged) and the SERVER answers the invite once they are
 * home, asking for the mate that came home first (it is first in the join order), whether or not this page stays open. The page then only
 * reads how it ended (planEnd). A hero in town joins at once (joinWith). A refusal at the press names the hero.
 * @param {{ pause?: () => Promise<unknown>, tries?: number }} [o]
 */
export async function homeThenJoin(account, cs, invite, o = {}) {
  const home = joinHomeOf(account, cs);
  if (!home.length) return joinWith(account, cs, invite);
  const r = await leaveThenJoin(account, cs, invite, home.filter((h) => h !== cs).map((h) => h.slot));
  if (!r.ok) return Object.assign(r, { name: r.name || nameOf(cs) });
  return r.pending ? planEnd(account, cs, home, o) : r;
}

/**
 * INVITE A FRIEND FROM A HUNT IN ONE PRESS (blind playthrough 2026-12-13: a new hero's Invite read "Leave your hunt to invite", then Leave hunt,
 * Social, Friends, Invite again). `target`: { id, slot } or { name }, as the menu holds it. A hero in town sends the plain invite. A hero out
 * hunting sends ONE intent (party-intents.js leaveThenInvite, 1268-leave-then.sql): the server brings it home first only when the invite needs
 * it (no party yet: the first invite makes the party, in town) and invites once it is, page open or closed; its answer then carries `cameHome`.
 * A hero that hides is `no_player` by id (1653-hidden-hero-doors.sql); one whose name the menu holds (it spoke in chat) is asked again by name.
 * @param {{ pause?: () => Promise<unknown>, tries?: number }} [o]
 */
export async function homeThenInvite(account, cs, target, o = {}) {
  const t = target && typeof target === 'object' ? target : {};
  const byId = UUID.test(String(t.id)), named = byId && typeof t.name === 'string' && t.name.trim().length >= 3;
  if (!out(cs)) {
    if (!byId) return cs.inviteByName(t.name);
    const a = await invitePlayer(account, cs, t.id, Number.isInteger(t.slot) ? t.slot : null);
    return named && a.error === 'no_player' ? cs.inviteByName(t.name) : a;
  }
  let r = await leaveThenInvite(account, cs, t);
  if (named && r.error === 'no_player') r = await leaveThenInvite(account, cs, { name: t.name });
  return r.ok && r.pending ? planEnd(account, cs, [cs], o) : r;
}

/**
 * HOW THE SERVER'S PLAN ENDED, FOR THE PRESS'S OWN WORDS. DISPLAY ONLY: the server finishes the plan whether or not this page stays open, so
 * nothing here decides or sends. The heroes it brought home are read again (`o.pause` between reads, at most `o.tries`) until the asking
 * hero's plan (its envelope's `leave_then`) has left `waiting`: done answers what the server's door answered (`cameHome`, who joined or who
 * was invited); dropped answers its refusal. Still waiting when the reads run out (or a server with no section): `pending`, and the plan
 * reads on the hero's next envelope. On done every open hero of the account is read once, so the company left behind shows as it is.
 */
async function planEnd(account, cs, heroes, o) {
  const pause = typeof o.pause === 'function' ? o.pause : () => new Promise((res) => setTimeout(res, 2000));
  const tries = Number.isInteger(o.tries) && o.tries > 0 ? o.tries : 45;
  for (let i = 0; ; i++) {
    const p = ownPlanOf(cs);
    if (p && p.state === 'done') {
      const all = typeof account.characters === 'function' ? account.characters() : heroes;
      await Promise.all(all.filter((h) => h && h.status !== 'closed' && typeof h.load === 'function' && !heroes.includes(h)).map((h) => h.load()));
      const res = p.result;
      return { ok: true, cameHome: true, joined: (res && res.joined) || [], passed: (res && res.passed) || [], ...(res && res.invited ? { invited: res.invited } : {}) };
    }
    if (p && p.state === 'dropped') return { ok: false, error: p.why || 'refused', cameHome: true, name: nameOf(cs) };
    if (!p || i >= tries) return { ok: true, pending: true };
    await pause();
    await Promise.all(heroes.filter((h) => h && h.status !== 'closed' && typeof h.load === 'function').map((h) => h.load()));
  }
}
