// ════════════════════════════════════════════════════════════════════════
// src/session/party-intents.js — THE PARTY VERBS OF THE ONE-WAY FLOW.
//
// PARTY_SPEC.md (2026-10-19) and supabase/migrations/2026-10-28-party-flow.sql.
// The verbs CharacterSession already carries (invite by name, accept / decline,
// leave, kick) stay there; these are the ones the new flow
// adds, each ONE intent naming only this character's slot and a hunt id or an
// own slot (never a user id, never a number of the server's):
//   startPartyHunt(account, cs, hunt)   the leader picks the ground at Start;
//                                       every member who is here walks in, or nobody
//                                       (`not_ready` names each seat and why); an away
//                                       seat stays in town, seat kept, named in `left`
//                                       (1127-party-start-leaves-away.sql); an own
//                                       hero planned beside a seat walks in with them
//                                       when it can (1106-party-pending-start.sql)
//   dropPartyPick(account, cs)          the leader, when that press is over and went nowhere: the seats it warned are told no longer
//   warnPartyGround(account, cs, hunt)  the leader, before that press lands: each seat
//                                       under the ground's floor is told
//   disbandParty(account, cs)           the leader closes the party, in town
//   inviteOwn(account, cs, otherSlot)   one of this account's own characters
//                                       joins at once (no accept step)
//   invitePlayer(account, cs, id, slot) a player by the account id the menu target
//                                       carries (a name may be the "Adventurer" fallback)
//   setHoldSeat(account, cs, seat)      the leader picks who holds the pack: a
//                                       tank's seat, or null (take turns)
//   giveLead(account, cs, seat)         the leader hands the lead to another seat of its
//                                       party, a friend's included, in town (1207)
//   setLeaveTogether(account, cs, on)   this hero's line "If one comes home", the
//                                       party's one rule while it leads (1093)
//   joinWith(account, cs, invite)       a friend's invite answered with this account's share of the four in ONE press
//                                       (1238-party-join-with.sql): the server seats the invited hero and the first of the
//                                       account's others that can come, by bringOrder; the inviter's newest seats step out
//   leaveThenJoin(account, cs, inv, leave)   the same Join pressed on a hero out hunting (1268-leave-then.sql): `cs` and the
//                                       own heroes `leave` come home and the SERVER joins once they are, page open or closed
//   leaveThenInvite(account, cs, target)    an invite pressed on a hero out hunting (1268): the server brings it home first
//                                       only when the invite needs it, then invites
//   leaveParty(account, cs)             Leave party: from a friend's party, this account's heroes there leave together
//   afterLeave(account, cs, send)       a CharacterSession leave / kick, then
//                                       the account's other partied characters
//                                       re-read too
// A party verb changes the records of every one of this account's characters
// in that party, so on ok each of them (and the character that joined) is
// RE-READ: the screen shows only the server's answer, never a prediction.
// Each verb is ONE ask in the account's intent ledger (cs.intents, intent-ledger.js)
// from its send until those re-reads are applied: the pressed control waits on it.
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf, partyPeopleOf, bringOrder } from './party-sections.js';
import { huntOf } from './hunt-sections.js';
import { trainingOf } from '../data/training.js';
import { companyPlanOf } from './company-sections.js';
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { takeWhole } from './join-read.js';
import { t } from '../data/player-text.js';
import { seatDone, forgetSeats } from './recruit-seats.js';

const HUNT_ID = /^[a-z0-9_]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SLOT = 5;
const newIdem = () => globalThis.crypto.randomUUID();

/** The account's open characters seated in the same party as `cs` (cs included), by the server's party id. */
export function partyPeersOf(account, cs) {
  const p = partyMembershipOf(cs);
  const all = account && typeof account.characters === 'function' ? account.characters() : [cs];
  if (!p) return [cs];
  return all.filter((o) => o === cs || (partyMembershipOf(o) || {}).id === p.id);
}

/* The not_ready seats as the server named them: [{ seat, name, error }] (bounded, strings only). */
export function seatsOf(b) {
  if (!Array.isArray(b.seats)) return [];
  return b.seats.slice(0, 8).filter((s) => s && typeof s === 'object').map((s) => ({
    seat: Number.isInteger(s.seat) ? s.seat : null,
    name: typeof s.name === 'string' && s.name.trim() ? s.name.trim().slice(0, 40) : t('link.a_member'),
    error: typeof s.error === 'string' ? s.error.slice(0, 40) : 'refused',
    hunt: typeof s.hunt === 'string' && HUNT_ID.test(s.hunt) ? s.hunt : null,
  }));
}

/* One answer: on ok every touched character takes the envelope the answer carried for it (`envelopes` by slot, rule 11: a party's Start,
   1183-boot-one-read.sql) or is re-read; a refusal re-reads the asking hero ONCE (quoted-ask.js afterRefusal, A20) and carries the
   server's detail. */
async function settled(cs, ans, reread) {
  const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
  if (ans && ans.ok && b.ok === true) {
    const envs = b.envelopes && typeof b.envelopes === 'object' && !Array.isArray(b.envelopes) ? b.envelopes : {};
    await Promise.all(Array.from(new Set(reread)).filter((o) => o && o.status !== 'closed')
      .map((o) => (Object.prototype.hasOwnProperty.call(envs, String(o.slot)) && takeWhole(o, envs[o.slot]) ? true : o.load())));
    /* 1051 hr_party_seat_own: while either hero hunts the answer is ok with `pending` (it joins at the next Start), no seat now (QA pass 2) */
    const out = b.pending === true ? { ok: true, pending: true } : { ok: true };
    /* 1127-party-start-leaves-away.sql: a Start names the seats it left in town (away, seat kept), by the names the server read */
    const left = Array.isArray(b.left) ? b.left.slice(0, 8).filter((x) => x && typeof x.name === 'string' && x.name.trim())
      .map((x) => ({ seat: Number.isInteger(x.seat) ? x.seat : null, name: x.name.trim().slice(0, 40), error: typeof x.error === 'string' ? x.error : null })) : [];
    return left.length ? Object.assign(out, { left }) : out;
  }
  await afterRefusal(cs, ans);
  return { ok: false, error: (typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused', seats: seatsOf(b),
    name: typeof b.name === 'string' ? b.name.slice(0, 40) : null };
}

/* The town activities a hunt replaces (the server makes them yield; settling first through the engine pays the
   stretch since their last settle, which SQL cannot). */
const TOWN_KINDS = Object.freeze(['training']);   // a training session (no gathering node since 09 4.17, no fuel run since 2026-12-05)

/**
 * Before a hunt: an own character still training is stopped through the engine
 * (set_activity idle collects before it switches), so what it earned is paid. A refusal here does not stop the
 * hunt: the server makes the activity yield anyway.
 */
export async function settleTownActivity(cs) {
  const st = cs && typeof cs.read === 'function' ? cs.read('state') : null;
  if (!st || !TOWN_KINDS.includes(st.active_kind) || typeof cs.edgeIntent !== 'function') return { ok: true, skipped: true };
  try { return await cs.edgeIntent('set_activity', { activity: { kind: 'idle' } }); } catch (e) { return { ok: false, error: 'network' }; }
}

const usable = (account, cs) => !!account && !!account.server && !!cs && cs.status !== 'closed';

/* The account's open characters planned beside one of `seats` (the `company` section's joins, 1051): the party's Start may seat
   them and walk them in (1106-party-pending-start.sql), so they are re-read with the seats. */
function plannedBeside(account, seats) {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  const slots = new Set(seats.map((o) => o.slot));
  return all.filter((o) => !seats.includes(o) && slots.has(((companyPlanOf(o) || {}).joins || {}).slot));
}

const training = (o) => { const h = huntOf(o); return !!h && !h.ended && !!trainingOf(h.huntId); };

/** Each of `heroes` training is sent home (its own Leave, once), then read again (`pause` between reads, at most `tries`) until none trains.
 * @param {{pause?: () => Promise<any>, tries?: number}} [o] */
export async function leaveTraining(heroes, o = {}) {
  const yard = heroes.filter(training);
  if (!yard.length) return { ok: true, none: true };
  for (const h of yard) {
    if (typeof h.leaveAt === 'function' && h.leaveAt() !== null) continue;
    const r = typeof h.leaveHunt === 'function' ? await h.leaveHunt() : null;
    if (!r || r.ok !== true) return { ok: false, error: (r && r.error) || 'refused' };
  }
  const pause = typeof o.pause === 'function' ? o.pause : () => new Promise((res) => setTimeout(res, 2000));
  const tries = Number.isInteger(o.tries) && o.tries > 0 ? o.tries : 45;
  for (let i = 0; yard.some(training); i++) {
    if (i >= tries) return { ok: false, error: 'still_hunting' };
    await pause();
    await Promise.all(yard.map((h) => (typeof h.load === 'function' ? h.load() : null)));
  }
  return { ok: true };
}

/* A told friend's longest wait and the most rounds of it: one who sits down while the press waits is told too, and the server says when to come back. */
const TOLD_WAIT_MAX_MS = 15000, TOLD_ROUNDS = 3;

/**
 * A FRIEND HEARS OF A HUNT THAT CAN KILL ITS HERO BEFORE IT GOES (1912-party-told-before-bold.sql): the server starts nothing, tells the seats that
 * have not been told and answers `party_told` with the ms they get (`wait_ms`). The same press goes again after that, `onWait(seconds)` said each
 * second. Any other answer is the start's. `ask` sends one start (its own key each time); `pause(ms)` is a test's clock. The page closed or reloaded
 * in that wait sent no second press and the night's hunt never began (the second party audit, 2026-12-27): the browser asks first.
 */
const STAY = (e) => { e.preventDefault(); e.returnValue = true; };
export async function toldFirst(ask, onWait, pause = (ms) => new Promise((res) => setTimeout(res, ms))) {
  const page = typeof globalThis.addEventListener === 'function' ? globalThis : null;
  try { for (let i = 1; ; i++) {
    const ans = await ask(), b = ans && ans.body;
    if (!b || b.error !== 'party_told' || i >= TOLD_ROUNDS) return ans;
    if (page) page.addEventListener('beforeunload', STAY);
    let left = Math.min(TOLD_WAIT_MAX_MS, Number.isFinite(b.wait_ms) && b.wait_ms > 0 ? b.wait_ms : 1000);
    for (; left > 0; left -= 1000) {
      if (typeof onWait === 'function') onWait(Math.ceil(left / 1000));
      await pause(Math.min(left, 1000));
    }
  } } finally { if (page) page.removeEventListener('beforeunload', STAY); }
}

/** The leader starts the party's hunt on `hunt`: every member with its own saved setup, or the server says who is not ready. `onWait`: toldFirst's. */
export async function startPartyHunt(account, cs, hunt, onWait, pause) {
  if (!usable(account, cs) || !HUNT_ID.test(String(hunt))) return { ok: false, error: 'bad_intent', seats: [] };
  const peers = partyPeersOf(account, cs);
  const planned = plannedBeside(account, peers);
  return askVia(cs, 'hunt_party_start', async () => {
    /* A SEAT TRAINING AFTER ITS JOB (job-then-train, town review T66): training is what a hero does while nothing else is asked of it,
       so the party's Start ends it first. Each own training hero leaves the yard (a leave lands at the server's settle), and the Start
       goes once the server says they are home. Another account's seat is never touched: the server names it, as for a hunt.
       ITS HOUR IS PAID, so the server is asked first who else cannot go (played 2026-12-23: a leader's full bag kept everyone home, and the
       healer's paid training had ended for it): the yard is left only when the training seats alone hold the Start back. */
    const start = () => toldFirst(() => account.server.rpc('hr_hunt_party_start', { p_slot: cs.slot, p_hunt: hunt, p_idem: newIdem() }), onWait, pause);
    const yard = new Set(peers.filter(training).map((o) => (partyMembershipOf(o) || {}).me));
    if (yard.size) {
      const ask = await start(), b = (ask && ask.body) || {}, held = seatsOf(b).filter((s) => !yard.has(s.seat));
      if (b.error !== 'not_ready' || held.length) return settled(cs, held.length ? { ...ask, body: { ...b, seats: held } } : ask, peers.concat(planned));
    }
    const home = await leaveTraining(peers.concat(planned));
    if (!home.ok) return { ok: false, error: home.error, seats: [] };
    for (const o of peers) await settleTownActivity(o);
    for (const o of planned) await settleTownActivity(o);
    return settled(cs, await start(), peers.concat(planned));
  });
}

/**
 * THE WARNING BEFORE A START (2027-02-18-party-truth.sql): the leader, about to take the party to `hunt`, tells each seat under
 * its floor. Starts nothing, refuses nothing: the floor is a warning and the pick the leader's. Nobody's record is re-read here:
 * the notices reach the other heroes by their own nudge. A refusal carries its verb: its words say the party was not warned (intent-words.js).
 */
export async function warnPartyGround(account, cs, hunt) {
  if (!usable(account, cs) || !HUNT_ID.test(String(hunt))) return { ok: false, error: 'bad_intent', seats: [] };
  const r = await askVia(cs, 'hunt_party_warn', async () => settled(cs, await account.server.rpc('hr_hunt_party_warn', { p_slot: cs.slot, p_hunt: hunt, p_idem: newIdem() }), []));
  return r && r.ok ? r : Object.assign({}, r, { verb: 'hunt_party_warn' });
}

/**
 * THE PICK IS DROPPED (1115-far-pick-taken-back.sql): the seats it warned are told no longer. Not a press, so no line of the window's waits on it or
 * says how it went: a lost or refused one leaves the seats' line to its own two minutes. A hunt that began took the pick, so nothing is sent.
 */
export async function dropPartyPick(account, cs) {
  const p = usable(account, cs) ? partyMembershipOf(cs) : null;
  if (!p || !p.isLeader || p.anyHunting) return;
  try { await account.server.rpc('hr_hunt_party_warn', { p_slot: cs.slot, p_hunt: null, p_idem: newIdem() }); } catch (e) { /* the line fades */ }
}

/** The leader closes the party (in town only; the server refuses `party_hunting` otherwise). */
export async function disbandParty(account, cs) {
  if (!usable(account, cs)) return { ok: false, error: 'bad_intent', seats: [] };
  forgetSeats(account.userId);
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'hunt_party_disband', async () => settled(cs, await account.server.rpc('hr_hunt_party_disband', { p_slot: cs.slot, p_idem: newIdem() }), peers));
}

/** Take back an invitation of `cs`'s party (1706): the account that sent it, or the one whose hero leads; its last one closes a party of one. */
export async function cancelInvite(account, cs, invite) {
  if (!usable(account, cs) || !UUID.test(String(invite))) return { ok: false, error: 'bad_intent', seats: [] };
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'hunt_party_invite_cancel',
    async () => settled(cs, await account.server.rpc('hr_hunt_party_invite_cancel', { p_slot: cs.slot, p_invite: String(invite), p_idem: newIdem() }), peers));
}

/* The own hero `slot` names beside `cs`, or undefined for a slot no invite can carry. */
const besideOf = (account, cs, slot) => (Number.isInteger(slot) && slot >= 0 && slot <= MAX_SLOT && slot !== cs.slot
  ? (typeof account.character === 'function' ? account.character(slot) : null) || null : undefined);
const sendOwn = (account, cs, slot) => account.server.rpc('hr_hunt_party_invite_own', { p_slot: cs.slot, p_other_slot: slot, p_idem: newIdem() });

/** One of this account's own characters joins `cs`'s party at once (the party is made if `cs` has none). */
export async function inviteOwn(account, cs, otherSlot) {
  const other = usable(account, cs) ? besideOf(account, cs, otherSlot) : undefined;
  if (other === undefined) return { ok: false, error: 'bad_intent', seats: [] };
  /* the joiner and, when Bring moves it out of another party of this account's own (1238), the heroes it leaves there */
  const peers = partyPeersOf(account, cs).concat(other ? partyPeersOf(account, other) : []);
  return askVia(cs, 'hunt_party_invite_own', async () => {
    const r = await settled(cs, await sendOwn(account, cs, otherSlot), peers);
    if (r.ok) seatDone(account.userId, otherSlot);
    return r;
  });
}

/**
 * BRING THE PARTY IN ONE PRESS (02-architecture 8b.4, lane/ux-party-moment): each of `slots` joins `cs`'s party, one server intent
 * (hr_hunt_party_invite_own) after another, in order. The first refusal stops it and is the answer, with the names already seated
 * counted in `joined`. No new server verb: every seat is the server's own answer to its own intent.
 * EVERY HERO TOUCHED IS READ ONCE, after the last answer: read again after each seat, three recruits cost nine reads one behind another, 2 of the
 * 10 s from Start Hunt to the first hunt on a slow line (2026-12-27).
 * @returns {Promise<{ok:boolean, error?:string, joined:number[]}>}
 */
export async function bringOwnHeroes(account, cs, slots) {
  const joined = [];
  const bad = (error) => ({ ok: false, error, seats: [], joined });
  if (!usable(account, cs) || !Array.isArray(slots) || !slots.length) return bad('bad_intent');
  const r = await askVia(cs, 'hunt_party_invite_own', async () => {
    const touched = new Set(partyPeersOf(account, cs));
    for (const slot of slots) {
      const other = besideOf(account, cs, slot);
      let ans = null;
      if (other !== undefined) try { ans = await sendOwn(account, cs, slot); } catch { ans = { ok: false, error: 'network' }; }
      if (!ans || !ans.ok || !ans.body || ans.body.ok !== true) {
        const no = ans ? await settled(cs, ans, []) : bad('bad_intent');
        if (joined.length) await settled(cs, SEATED, touched);
        return no;
      }
      seatDone(account.userId, slot);
      joined.push(slot);
      if (other) for (const o of partyPeersOf(account, other)) touched.add(o);
    }
    return settled(cs, SEATED, touched);
  });
  return { ...r, joined };
}
/* what bringOwnHeroes re-reads its heroes by: every seat in, no envelope carried */
const SEATED = Object.freeze({ ok: true, body: Object.freeze({ ok: true }) });

/**
 * MAY BRING MOVE THIS OWN HERO (1238 hr_party_seat_own): `o` sits in no party, or in a party of its account's heroes only that is not
 * hunting and is not `cs`'s (a company left behind when a friend joined: Bring takes it across, its lead passing on). A seat beside
 * another account's hero is that party's to give up. Pure; display only, the server decides.
 */
/**
 * JOIN A FRIEND'S PARTY WITH YOUR SHARE (1238-party-join-with.sql): ONE intent naming the invite and this account's other heroes in
 * bringOrder. The server seats `cs` and the first that can come up to the account's share (two of a four with one friend), passes over
 * one out hunting or seated with someone else (`passed`), and steps the inviter's newest seats out. Every hero of the account is re-read
 * (the joined take the envelopes the answer carries, rule 11), so the company left behind shows as the server has it.
 * @returns {Promise<{ok:boolean, error?:string, seats?:object[], name?:string|null, pending?:boolean, left?:object[], joined?:string[], passed?:{name:string,error:string}[]}>}
 */
export async function joinWith(account, cs, invite) {
  if (!usable(account, cs) || !UUID.test(String(invite))) return { ok: false, error: 'bad_intent', seats: [] };
  const { others, bring } = bringOf(account, cs);
  return askVia(cs, 'hunt_party_join_with', async () => {
    const ans = await account.server.rpc('hr_hunt_party_join_with', { p_slot: cs.slot, p_invite: String(invite), p_bring: bring, p_idem: newIdem() });
    return joinedOf(ans, await settled(cs, ans, [cs].concat(others)));
  });
}

/* The account's other open heroes, and the bring list a Join names (bringOrder: the jobs a friend's four misses most, at most three). */
function bringOf(account, cs) {
  const all = typeof account.characters === 'function' ? account.characters() : [cs];
  const others = all.filter((o) => o !== cs && o.status !== 'closed');
  return { others, bring: bringOrder(cs, others).slice(0, 3).map((o) => o.slot) };
}

const namesOf = (v) => (Array.isArray(v) ? v.slice(0, 4).filter((n) => typeof n === 'string' && n.trim()).map((n) => n.trim().slice(0, 40)) : []);

/* A Join's answer read for its words: who joined, who stayed and why (bounded). */
function joinedOf(ans, r) {
  if (!r.ok) return r;
  const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
  const passed = Array.isArray(b.passed) ? b.passed.slice(0, 3).filter((x) => x && typeof x.name === 'string')
    .map((x) => ({ name: x.name.trim().slice(0, 40), error: typeof x.error === 'string' ? x.error : 'refused' })) : [];
  return Object.assign(r, { joined: namesOf(b.joined), passed }, b.now === true ? { now: true } : {});
}

/**
 * JOIN FROM A HUNT IN ONE INTENT (1268-leave-then.sql hr_hunt_leave_join). `cs` and the own heroes `leave` (slots, each in the Join's bring
 * list) leave their hunts and the SERVER answers the invite with this account's share once they are home, with this page open or closed.
 * Names the invite, joinWith's bring list and the slots that come home: never a party, a seat or a count. Every hero the press sent home
 * takes the envelope the answer carries for it (rule 11); its answer is `pending` while the server waits. With nobody out the Join went at
 * once (`now`, joinWith's own answer).
 */
export async function leaveThenJoin(account, cs, invite, leave) {
  if (!usable(account, cs) || !UUID.test(String(invite))) return { ok: false, error: 'bad_intent', seats: [] };
  const { others, bring } = bringOf(account, cs);
  const home = Array.from(new Set((Array.isArray(leave) ? leave : []).filter((s) => Number.isInteger(s) && s !== cs.slot && bring.includes(s))));
  return askVia(cs, 'hunt_leave_join', async () => {
    const ans = await account.server.rpc('hr_hunt_leave_join', { p_slot: cs.slot, p_invite: String(invite), p_bring: bring, p_leave: home, p_idem: newIdem() });
    return joinedOf(ans, await settled(cs, ans, [cs].concat(others)));
  });
}

/**
 * INVITE FROM A HUNT IN ONE INTENT (1268-leave-then.sql hr_hunt_leave_invite). `target`: { id, slot } (the account id a menu target carries,
 * and its hero when it names one) or { name }. The SERVER brings `cs` home first only when the invite needs it (no party yet, out hunting),
 * then invites, with this page open or closed; any other invite goes at once (`now`). Its answer is `pending` while the server waits.
 */
export async function leaveThenInvite(account, cs, target) {
  const byId = !!target && UUID.test(String(target.id));
  const name = !byId && target && typeof target.name === 'string' ? target.name.trim().slice(0, 40) : '';
  const slot = byId && Number.isInteger(target.slot) && target.slot >= 0 && target.slot <= MAX_SLOT ? target.slot : null;
  if (!usable(account, cs) || (!byId && name.length < 3)) return { ok: false, error: 'bad_intent', seats: [] };
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'hunt_leave_invite', async () => {
    const ans = await account.server.rpc('hr_hunt_leave_invite', { p_slot: cs.slot, p_target: byId ? String(target.id) : null,
      p_target_slot: slot, p_name: byId ? null : name, p_idem: newIdem() });
    const r = await settled(cs, ans, peers);
    if (!r.ok) return r;
    const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    const invited = typeof b.invited === 'string' && b.invited.trim() ? b.invited.trim().slice(0, 40) : null;
    return Object.assign(r, b.now === true ? { now: true } : {}, invited ? { invited } : {});
  });
}

/**
 * Invite the player a menu targets, by the SERVER's account id it carries (and its character slot when the
 * target names one: town and hunt peers do; a friend row does not, and the server picks). Works for a player
 * with no claimed name, whom no name can find (live v0.2.11).
 */
export async function invitePlayer(account, cs, userId, slot) {
  if (!usable(account, cs) || !UUID.test(String(userId)) || (slot !== null && slot !== undefined && !(Number.isInteger(slot) && slot >= 0 && slot <= MAX_SLOT))) {
    return { ok: false, error: 'bad_intent', seats: [] };
  }
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'hunt_party_invite_player', async () => settled(cs, await account.server.rpc('hr_hunt_party_invite_player', { p_slot: cs.slot, p_target: String(userId), p_target_slot: Number.isInteger(slot) ? slot : null, p_idem: newIdem() }), peers));
}

/**
 * WHO HOLDS THE PACK (Tyler 2026-10-22): the leader names a tank's seat (One tank holds) or null (Take turns).
 * The server checks the leader, the seat and that it is a tank (not_leader / bad_seat / not_a_tank); the
 * engine applies it at the next lap.
 */
export async function setHoldSeat(account, cs, seat) {
  if (!usable(account, cs) || !(seat === null || (Number.isInteger(seat) && seat >= 0 && seat <= 7))) return { ok: false, error: 'bad_intent', seats: [] };
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'party_hold_set', async () => settled(cs, await account.server.rpc('hr_party_hold_set', { p_slot: cs.slot, p_seat: seat, p_idem: newIdem() }), peers));
}

/**
 * THE LEAD TO A FRIEND (1207-party-lead-give.sql; fit bar C7): the leader hands the lead to another seat of its party. The server
 * checks the crown, the seat and that the party is in town (not_leader / bad_seat / party_hunting); its answer is the caller's
 * envelope, the account's other seated heroes are re-read, and another account's are nudged by the server.
 */
export async function giveLead(account, cs, seat) {
  if (!usable(account, cs) || !(Number.isInteger(seat) && seat >= 0 && seat <= 4)) return { ok: false, error: 'bad_intent', seats: [] };
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'party_lead_give', async () => settled(cs, await account.server.rpc('hr_party_lead_give', { p_slot: cs.slot, p_seat: seat, p_idem: newIdem() }), peers));
}

/**
 * THE PARTY'S ONE RULE (1093-party-rule.sql): this hero's line "If one comes home" (true: all come home; false: the rest
 * hunt on), which is its party's rule while it leads. The server writes only the caller's own hero (no other hero is
 * named); every seat's party section shows the leader's line, so the account's seated heroes are all re-read (another
 * account's are nudged by the server).
 */
export async function setLeaveTogether(account, cs, on) {
  if (!usable(account, cs) || typeof on !== 'boolean') return { ok: false, error: 'bad_intent', seats: [] };
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'party_leave_together', async () => settled(cs, await account.server.rpc('hr_party_leave_together_set', { p_slot: cs.slot, p_on: on, p_idem: newIdem() }), peers));
}

/**
 * WHEN A HERO DIES OR FILLS ITS BAG (1913-party-fall-together.sql): this hero's answer (true: everyone returns; false: the others keep hunting), its
 * party's while it leads. Its own line beside the one above; the answer carries every own seat's envelope, so none is asked for again.
 */
export async function setFallTogether(account, cs, on) {
  if (!usable(account, cs) || typeof on !== 'boolean') return { ok: false, error: 'bad_intent', seats: [] };
  const peers = partyPeersOf(account, cs);
  return askVia(cs, 'party_fall_together', async () => settled(cs, await account.server.rpc('hr_party_fall_together_set', { p_slot: cs.slot, p_on: on, p_idem: newIdem() }), peers));
}

/**
 * LEAVE A FRIEND'S PARTY TOGETHER (1238-party-join-with.sql, the way back): in a party that seats another account, this account's heroes
 * there leave it in one press (each its own hr_hunt_party_leave, `cs` first) and stay grouped, `cs` leading them (hr_hunt_party_invite_own),
 * so one Bring then brings the rest of the company. In a party of this account's own, only `cs` leaves, as before. The first refusal
 * stops it and is the answer. Every touched hero is re-read.
 * @returns {Promise<{ok:boolean, error?:string, left?:string[]}>}
 */
export async function leaveParty(account, cs) {
  if (!usable(account, cs)) return { ok: false, error: 'bad_intent' };
  const ids = new Set(Array.from(partyPeopleOf(cs).values()).map((x) => x.id));
  const peers = partyPeersOf(account, cs).filter((o) => o !== cs);
  const own = ids.size > 1 ? peers.filter((o) => o.status !== 'closed' && typeof o.leaveParty === 'function') : [];
  return afterLeave(account, cs, async () => {
    const r = await cs.leaveParty();
    if (!r || !r.ok) return r;
    const left = [cs];
    for (const o of own) { const x = await o.leaveParty(); if (!x || !x.ok) break; left.push(o); }
    for (const o of left.slice(1)) {
      try { await account.server.rpc('hr_hunt_party_invite_own', { p_slot: cs.slot, p_other_slot: o.slot, p_idem: newIdem() }); } catch (e) { break; }
    }
    if (left.length > 1) await cs.load();
    return { ok: true, left: left.map((o) => o.slot) };
  });
}

/**
 * THE LEADER'S PARTY GOES WITHOUT ITS OWN HEROES AT JOBS: each of `heroes` leaves the party by its own Leave (hr_hunt_party_leave), its job untouched, then
 * every seat is read again. The first refusal stops it and is the answer; those already out stay out.
 */
export async function leaveAtJobs(account, cs, heroes) {
  if (!usable(account, cs) || !heroes.length || heroes.includes(cs)) return { ok: false, error: 'bad_intent' };
  return afterLeave(account, cs, async () => {
    for (const o of heroes) { const r = await o.leaveParty(); if (!r || !r.ok) return r || { ok: false, error: 'network' }; }
    return { ok: true };
  });
}

/**
 * A CharacterSession party verb (`send()`, which re-reads `cs` itself), then the
 * account's other characters that sat in that party re-read too.
 */
export async function afterLeave(account, cs, send) {
  forgetSeats(account && account.userId);
  const peers = partyPeersOf(account, cs).filter((o) => o !== cs);
  return askVia(cs, 'party_reread', async () => {
    const r = await send();
    if (r && r.ok) await Promise.all(peers.filter((o) => o.status !== 'closed').map((o) => o.load()));
    return r;
  });
}
