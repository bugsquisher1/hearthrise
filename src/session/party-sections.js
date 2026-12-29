// ════════════════════════════════════════════════════════════════════════
// src/session/party-sections.js — THE PARTY, THE INVITES, THE ACCOUNT'S LIMIT,
// AND WHAT EACH CHARACTER IS DOING, READ SAFELY.
//
// PURE. Like hunt-sections.js, this only READS the record a CharacterSession
// holds; null means "show nothing / keep the control off", never a default.
//
// What the S1 server projects (supabase/migrations/2026-10-23-hunt-party.sql,
// hr_hunt_party_view; ONE shape, also read by hunt-sections.js partyOf):
//   party   { id, hunt, max, open, leader: unit, self: unit, leader_seat, self_seat,
//             members: [{ unit, seat, hunting, name, level, weapon, role_pick, hp, hp_max, mana,
//                         mana_max, dealt, healed, dps, hps, down, eating, drinking, aggro,
//                         away, seat_ms, outfit }], leader_densities }   (away / seat_ms: 2026-10-28-party-flow.sql;
//             outfit
//             { id, colors } or null: 2026-11-04-party-outfits.sql, read by hunt-sections.js memberOf)
//           hold_seat: who holds the pack (Tyler 2026-10-22): a tank's seat (One tank holds) or null (Take turns),
//             hunt_parties.hold_seat, set only by the leader's hr_party_hold_set (lane/c-hunt-screens-server)
//           leave_together: the party's ONE rule "If one comes home" (1093-party-rule.sql): its leader's line, the same on every
//             seat (true: all come home; false: the rest hunt on), written by the leader's hr_party_leave_together_set or the
//             company's "If one comes home" line
//           invited: the names of the heroes this party has asked, each invite inside its hour (1093-party-rule.sql)
//           members[].ended: { why, at } for a seat in town while the party hunts on, how its own hunt ended (1093-party-rule.sql)
//   (a solo hunt is a party of one with id null: no party membership here)
// What this lane asks the server for (CONFLICTS.md 2026-10-18 party UI; the
// fixture is tests/fixtures/party-envelope.json):
//   party_invites  [{ id, party, hunt, from }]      invites to THIS character
//   party_notices  [{ id, kind, who, hunt, risk }]  what another player's move did to THIS character (2027-02-18-party-truth.sql; risk: 1112-party-notice-risk.sql)
//   account       { max_concurrent }               the account's concurrent-play
//                                                   limit (read by AccountSession.limit)
//
// The role is ALWAYS roleForWeapon(weapon, pick) from src/data/hunt-roles.js:
// the server's `role` is only the pick, kept when the weapon allows it.
// ════════════════════════════════════════════════════════════════════════

import { roleForWeapon, WEAPON_ROLES } from '../data/hunt-roles.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { PARTY } from '../data/party.js';
import { huntOf, staminaOf, cappedAt, serverNowOf, MOST_SEATS } from './hunt-sections.js';
import { trainingPhrase } from './training-sections.js';
import { openJobOf } from './trade-sections.js';
import { STANCE_IDS } from './danger-sections.js';
import { t } from '../data/player-text.js';
import { heroVitalsOf } from './character-sections.js';
import { dyeKeyOf, glowKeyOf } from '../data/outfits.js';
import { TOWN_NAME } from '../data/world/town/plan.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HUNT = /^[a-z0-9_]{1,64}$/;
const OUTFIT = /^[a-z0-9_]{1,32}$/;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const seatNo = (v) => (Number.isInteger(v) && v >= 0 && v < MOST_SEATS ? v : null);
const name = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : t('link.adventurer'));
const weapon = (v) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(WEAPON_ROLES, v) ? v : null);
/* A seat's own end as the server says it (1093-party-rule.sql): an end reason's word and its instant, else null. */
/* ...on `hunt`, the ground its party still hunts (a seat says one only while the rest hunt on): a climb's fall is no death (summary-model.js runFallWords). */
const endedOf = (e, hunt) => (isObj(e) && typeof e.why === 'string' && /^[a-z_]{1,32}$/.test(e.why) ? { why: e.why, at: typeof e.at === 'string' ? e.at : null, hunt } : null);

function read(cs, key) {
  const v = cs && typeof cs.read === 'function' ? cs.read(key) : undefined;
  return v;
}

/* AN AWAY SEAT'S KEEP COUNTS DOWN (QA pass 16 A: "Away, seat kept 2 min" stood frozen for 3 min): `seat_ms` is the keep at the answer's server
   instant `at`, so what is left is that less the server-clock time since (`now`, the session's server clock), never under 0; the answer's own
   figure while either instant is unknown. */
const keepLeft = (ms, at, now) => (ms === null || !Number.isFinite(at) || !Number.isFinite(now) ? ms : Math.max(0, ms - Math.max(0, now - at)));

function seatOf(s, hunt, at, now) {
  if (!isObj(s) || seatNo(s.seat) === null) return null;
  const w = weapon(s.weapon);
  const pick = typeof s.role_pick === 'string' ? s.role_pick : typeof s.role === 'string' ? s.role : null;
  const seatMs = keepLeft(s.away === true && num(s.seat_ms) !== null && s.seat_ms >= 0 ? s.seat_ms : null, at, now);
  return {
    seat: s.seat, name: name(s.name), weapon: w, role: roleForWeapon(w, pick),
    hunting: s.hunting === true, hp: cappedAt(num(s.hp), num(s.hp_max)), hpMax: num(s.hp_max), dealt: num(s.dealt), healed: num(s.healed),
    level: Number.isInteger(s.level) && s.level >= 0 ? s.level : null,
    /* 2026-10-28-party-flow.sql: an away member keeps its seat for `seat_ms` more (ms; null when not away). */
    away: s.away === true, seatMs,
    /* 2027-02-18-party-truth.sql: a hunting seat's stamina once the server says it is low (15 min or under), else null. */
    staminaLowMs: num(s.stamina_low_ms) !== null && s.stamina_low_ms >= 0 ? s.stamina_low_ms : null,
    /* 1093-party-rule.sql: while the party hunts on, how this seat's own hunt ended (the rest are told) */
    ended: s.hunting === true ? null : endedOf(s.ended, hunt),
    /* what the seat's hero wears and its colors, as the hunt draws it; null: its role's own */
    outfit: isObj(s.outfit) && typeof s.outfit.id === 'string' && OUTFIT.test(s.outfit.id) ? s.outfit.id : null, dye: isObj(s.outfit) ? dyeKeyOf(s.outfit.colors) : null,
  };
}

/* THE READER'S OWN HEROES ARE NEVER AWAY (played 2026-12-23: for the first 20 seconds of a morning Enter asked "Tilda, Corin and Ysolde are
   away. Go without them" of the player who runs all four). The server's `away` is the account's last presence stamp, and the first read after a
   night is older than this page's first one; its Start always takes them (1127-party-start-leaves-away.sql). Own by `party_people`'s account. */
function ownHere(cs, seats, me) {
  const people = partyPeopleOf(cs), mine = people.get(me);
  for (const s of seats) {
    const who = people.get(s.seat);
    if (s.seat === me || (mine && who && who.id === mine.id)) Object.assign(s, { away: false, seatMs: null });
  }
}

/** `party` as S1 projects it: this character's own party, or null when it is in none. */
export function partyMembershipOf(cs) {
  const p = read(cs, 'party');
  if (!isObj(p) || typeof p.id !== 'string' || !UUID.test(p.id) || !Array.isArray(p.members)) return null;
  const hunt = typeof p.hunt === 'string' && HUNT.test(p.hunt) ? p.hunt : null;
  const at = Date.parse(String(read(cs, 'now'))), now = serverNowOf(cs);
  const seats = p.members.slice(0, MOST_SEATS).map((m) => seatOf(m, hunt, at, now)).filter(Boolean).sort((a, b) => a.seat - b.seat);
  const me = seatNo(p.self_seat);
  if (me === null || !seats.some((s) => s.seat === me)) return null;
  ownHere(cs, seats, me);
  const max = Number.isInteger(p.max) && p.max >= 1 && p.max <= 8 ? p.max : null;
  return {
    id: p.id, hunt, max,
    /* 3592-two-parties.sql: this party's ground takes a second player's four beside it */
    two: p.two === true,
    leader: seatNo(p.leader_seat), me, seats,
    isLeader: seatNo(p.leader_seat) === me,
    /* THE LEADER CHOOSES THE HUNT SETTINGS (Tyler 2026-10-20): its tier picked per ground is the party's there,
       shown read-only to the others ({ [hunt]: tier }, no key = Normal); null when the server did not say. */
    leaderName: (seats.find((s) => s.seat === seatNo(p.leader_seat)) || {}).name || null,
    /* WHO HOLDS THE PACK: the seat the leader picked to hold every lap, or null (the tanks take turns). */
    holdSeat: seatNo(p.hold_seat),
    /* THE PARTY'S ONE RULE (1093-party-rule.sql): its leader's line "If one comes home", the same on every seat (true: all come
       home; false: the rest hunt on); null when the server did not say (the switch stays off). */
    leaveTogether: typeof p.leave_together === 'boolean' ? p.leave_together : null,
    /* ...and its answer when a hero dies or fills its bag (1913-party-fall-together.sql), read the same way */
    fallTogether: typeof p.fall_together === 'boolean' ? p.fall_together : null,
    /* who this party has asked and not heard from (names, oldest first); null when the server did not say */
    invited: Array.isArray(p.invited) ? p.invited.slice(0, 8).filter((n) => typeof n === 'string' && n.trim()).map(name) : null,
    /* ...the same ones by id: `can`, whether this account may take the invitation back (1706-party-invite-cancel.sql); none from an older server */
    asked: Array.isArray(p.invites) ? p.invites.slice(0, 8).filter((i) => isObj(i) && UUID.test(String(i.id)) && typeof i.name === 'string' && i.name.trim())
      .map((i) => ({ id: i.id, name: name(i.name), can: i.can === true })) : [],
    anyHunting: seats.some((s) => s.hunting),
    /* the Risk that hunt plays now, sent to a member who is not in it (1911-party-hunt-risk.sql); null with nobody out, off the scale, or not said */
    huntRisk: seats.some((s) => s.hunting) && STANCE_IDS.includes(p.hunt_risk) ? p.hunt_risk : null,
    /* a seat the server holds away: the display reads the party again until it comes back or its keep runs out (town-poll.js settleAwaySeat) */
    anyAway: seats.some((s) => s.away),
    full: max !== null && seats.length >= max,
  };
}

/** What one hero's newest read says of its party, against the account's other heroes' reads of it: { id, at, key, sits, me } (`at`: the answer's
    server instant, ms; `key`: who sits, leads, hunts and is asked, and the party's rules, never a number that ticks; `sits`: its seats as
    words, `me` this hero's), id null outside a party. Null before a read. Pure. */
export function partyMarkOf(cs) {
  const at = Date.parse(String(read(cs, 'now'))), p = partyMembershipOf(cs);
  if (!Number.isFinite(at)) return null;
  if (!p) return { at, id: null, key: '', sits: [], me: null };
  const seat = (s) => s.seat + ':' + s.name;
  return { at, id: p.id, sits: p.seats.map(seat), me: seat(p.seats.find((s) => s.seat === p.me)),
    key: JSON.stringify([p.hunt, p.leader, p.holdSeat, p.leaveTogether, p.fallTogether, p.invited, p.seats.map((s) => [s.seat, s.name, s.weapon, s.role, s.hunting])]) };
}

/**
 * `party_people` (2026-10-25-social.sql hr_social_party_view): who sits in each
 * seat of this character's party, with the SERVER's account id, as the player
 * menu targets them: Map(seat -> { id, slot, name }). Empty when the server sends none.
 */
export function partyPeopleOf(cs) {
  const v = read(cs, 'party_people');
  const out = new Map();
  if (!Array.isArray(v)) return out;
  for (const p of v.slice(0, MOST_SEATS)) {
    if (!isObj(p) || seatNo(p.seat) === null || typeof p.user !== 'string' || !UUID.test(p.user)) continue;
    /* dye: the hero's four colors as the look's key (2027-03-05-hero-colors.sql), or null: drawn as the art is */
    out.set(p.seat, { id: p.user, slot: Number.isInteger(p.slot) ? p.slot : null, name: name(p.name), dye: dyeKeyOf(p.colors) });
    /* glow: the weapon glow tier the hero shows (1104-weapon-glow-seen.sql hr_social_party_view), or null */
    out.get(p.seat).glow = glowKeyOf(p.glow);
    /* player: the name another account's player is known by (1651-party-people-names.sql), or null: the new interface's Party writes it on the banner */
    out.get(p.seat).player = typeof p.player === 'string' && p.player.trim() ? p.player.trim().slice(0, 24) : null;
  }
  return out;
}

/** TWO PARTIES (src/core/hunt/two-parties.js): the seats of the other player's heroes, for the hero in seat `me`. Empty in a party of up to four. */
export function allySeatsOf(cs, me = seatNo((read(cs, 'party') || {}).self_seat)) {
  const people = partyPeopleOf(cs), mine = people.get(me);
  return new Set(mine && people.size > PARTY.accountMax ? Array.from(people).filter(([, p]) => p.id !== mine.id).map(([seat]) => seat) : []);
}

/** `party_invites`: invites waiting for THIS character, or null when the server sends none. */
export function invitesOf(cs) {
  const v = read(cs, 'party_invites');
  if (!Array.isArray(v)) return null;
  const out = [];
  for (const i of v.slice(0, 16)) {
    if (!isObj(i) || typeof i.id !== 'string' || !UUID.test(i.id)) continue;
    out.push({ id: i.id, hunt: typeof i.hunt === 'string' && HUNT.test(i.hunt) ? i.hunt : null, from: name(i.from),
      /* 1651-party-people-names.sql: share, the seats a Join would give this account now; can, the slots of its heroes free to come; bar, why nobody can. Each null: not said */
      share: Number.isInteger(i.share) && i.share >= 0 ? Math.min(i.share, 4) : null, can: Array.isArray(i.can) ? i.can.slice(0, 8).filter((n) => Number.isInteger(n) && n >= 0 && n <= 5) : null,
      bar: i.bar === 'party_full' || i.bar === 'party_hunting' ? i.bar : null,
      /* the Risk its running hunt plays (1911-party-hunt-risk.sql); null in town, off the scale, or not said */
      risk: STANCE_IDS.includes(i.risk) ? i.risk : null });
  }
  return out;
}

/** `party_notices` (2027-02-18-party-truth.sql): what another player's move did to THIS character: [{ id, kind, who, hunt, risk }], or null when the server sends none.
    `risk`: the stance a ground warning was asked on (1112-party-notice-risk.sql), null off the Danger scale, on any other kind, and for a stance this client does not know. */
export function noticesOf(cs) {
  const v = read(cs, 'party_notices');
  if (!Array.isArray(v)) return null;
  const out = [];
  for (const n of v.slice(0, 8)) {
    if (!isObj(n) || typeof n.id !== 'string' || !UUID.test(n.id) || typeof n.kind !== 'string') continue;
    out.push({ id: n.id, kind: n.kind, who: name(n.who), hunt: typeof n.hunt === 'string' && HUNT.test(n.hunt) ? n.hunt : null, risk: STANCE_IDS.includes(n.risk) ? n.risk : null });
  }
  return out;
}

/** A hunt's player-facing name. */
export function huntName(id) { return (id && HUNT_INDEX[id] && HUNT_INDEX[id].name) || t('link.a_hunt'); }

/* A town activity in words, by the server pointer's kind. The one town pointer left is a training session: a job is the trade_jobs
   section's, never a pointer, and the Great Hearth's fuel runs (the last artisan pointer) retired with the old Inner Flame skill
   (lane/cloud-retire-flame-skill, 2026-12-05). */
const TOWN_KIND_WORDS = Object.freeze({ training: () => t('link.training') });

/** The town activity the server's pointer names ("training"), or null when there is none. Pure. */
export function townActivityWords(st) {
  return isObj(st) && Object.prototype.hasOwnProperty.call(TOWN_KIND_WORDS, st.active_kind) ? TOWN_KIND_WORDS[st.active_kind]() : null;
}

/* A fight's line: "Hunting in Mill Cellar", or a training session's own ("Training Melee at the Training Yard"): a yard session is a
   hunt session, and its tab read "Hunting in Training Yard" (lane/a-training-display). */
function fightWords(huntId) {
  const tr = trainingPhrase(huntId);
  return tr ? tr.doing + ' ' + tr.at : t('link.hunting_in', { hunt: huntName(huntId) });
}

/* An open session: a hunt, or a training session, which the server holds as one and no screen counts or names as a hunt
   (Tyler 2026-12-24: the Heroes window counted a hero at the yard under Hunting). `short` is its word where a line has no room. */
function sessionDoing(huntId) {
  if (!trainingPhrase(huntId)) return { kind: 'hunting', where: huntId, text: fightWords(huntId) };
  const word = t('link.training');
  return { kind: 'training', where: huntId, text: fightWords(huntId), short: word.charAt(0).toUpperCase() + word.slice(1) };
}

/**
 * What a character is doing, as the server says: { kind: 'hunting'|'training'|'idle'|'busy'|'unknown', where, text }.
 * A hunt the server still holds open is "hunting", a training session "training"; an idle state is "in town".
 */
export function assignmentOf(cs) {
  const h = huntOf(cs);
  if (h && !h.ended) return sessionDoing(h.huntId);
  const st = read(cs, 'state');
  if (!isObj(st)) return { kind: 'unknown', where: null, text: t('link.not_read_yet') };
  if (st.active_kind === 'combat' && typeof st.active_id === 'string') return sessionDoing(st.active_id);
  /* Idle is idle: "the hunt is over" stayed on a hero that had chopped or cooked since (board 2026-10-25 #10); the
     hunt's end is its summary's to say. */
  /* a hero at a job (09 4.17): its pointer is idle and the server refuses every other start, so the job is what it is doing */
  const job = !st.active_kind || st.active_kind === 'idle' ? openJobOf(cs) : null;
  if (job) return { kind: 'busy', where: null, text: job.due ? t('work.doing_due', { name: job.name }) : t('work.doing', { name: job.name }) };
  if (!st.active_kind || st.active_kind === 'idle') return { kind: 'idle', where: null, text: t('link.in_town_idle', { town: TOWN_NAME }), short: t('link.idle') };
  const what = townActivityWords(st) || String(st.active_kind).replace(/_/g, ' ');
  return { kind: st.active_kind === 'training' ? 'training' : 'busy', where: null, text: t('link.in_town', { what }) };
}

/** HP, mana and stamina as the server says: HP and mana from character-sections.js heroVitalsOf (the
    one reader the HUD and the Character tab share, r09), stamina from staminaOf. */
export function vitalsOf(cs) {
  const v = heroVitalsOf(cs);
  const s = staminaOf(cs);
  return {
    hp: v.hp, hpMax: v.hpMax, mana: v.mana, manaMax: v.manaMax,
    staminaMs: s ? s.shownMs : null, staminaCapMs: s ? s.capMs : null,
  };
}

/** The hunt role this character's weapon plays: roleForWeapon over the server's `role` section, else its party seat's. */
export function roleIdOf(cs) {
  const r = read(cs, 'role');
  if (isObj(r)) {
    const id = roleForWeapon(weapon(r.weapon), typeof r.id === 'string' ? r.id : null);
    if (id) return id;
  }
  const p = partyMembershipOf(cs);
  const mine = p && p.seats.find((s) => s.seat === p.me);
  return mine ? mine.role : null;
}

/** Is own hero `o` seated in a party that holds another player's hero? Pure. */
export const seatedWithFriend = (o) => !!partyMembershipOf(o) && new Set(Array.from(partyPeopleOf(o).values()).map((x) => x.id)).size > 1;

/** An own hero `cs` may bring into its party: in no party, or in a party of only this account's heroes that is not hunting (1232
    hr_party_seat_own moves it). Pure. */
export function bringable(o, cs) {
  const p = partyMembershipOf(o);
  if (!p) return true;
  const mine = partyMembershipOf(cs);
  if ((mine && mine.id === p.id) || p.anyHunting) return false;
  const ids = new Set(Array.from(partyPeopleOf(o).values()).map((x) => x.id));
  return ids.size === 1;
}

/* THE JOIN ORDER for a friend's four: the jobs a four misses most when its host keeps its front seats (the leader and the next, the
   company's shield since the recruits), the healer first; a hero of the invited one's own job last. Display data, never a gate: the
   server seats the share and passes over a hero that cannot come. */
const BRING_JOBS = Object.freeze(['healer', 'tank', 'ranger', 'mage', 'melee_dps', 'skirmisher']);

/** The account's other heroes in the order a friend's party is best joined with them: by BRING_JOBS, the invited hero's own job last, then
    by slot. `others` are CharacterSessions (roleIdOf reads each one's server role). Pure. */
export function bringOrder(cs, others) {
  const mine = roleIdOf(cs);
  const rank = (o) => { const r = roleIdOf(o); const i = BRING_JOBS.indexOf(r); return (r && r === mine ? 10 : 0) + (i < 0 ? 5 : i); };
  return others.filter((o) => o && o !== cs && o.status !== 'closed' && Number.isInteger(o.slot))
    .map((o) => ({ o, k: rank(o) })).sort((a, b) => a.k - b.k || a.o.slot - b.o.slot).map((x) => x.o);
}

/** True once an invitation that stood at the last look (`sc.wasInvited`) is answered or taken back. `p` the party, or null. */
export function inviteOver(sc, p) {
  const was = sc.wasInvited, asked = (p && p.invited) || [];
  if (!sc.pending) sc.wasInvited = asked;
  return !!was && !sc.pending && was.some((n) => !asked.includes(n));
}

/* the jobs a party keeps when a friend joins, the most needed last */
const KEPT_JOBS = Object.freeze(['healer', 'tank']);

/**
 * WHO MAKES ROOM FOR A FRIEND (1232 hr_party_room_seats, read off this account's own records): when `cs`'s party is full and a friend
 * joins with their share (the four split by account), this account's newest seats step out, never the leader's, never `cs`'s; the party's only
 * tank goes last and its only healer next to last (3263-friend-joins.sql). Returns
 * { full, hunting, names, sure }: names the heroes, in order, that would step out for a full share (empty: the party has room, or none of its own can
 * go), the first `sure` of them for a friend with one hero too: how many a friend has is not told here.
 * Display only: the server decides at the Join. Pure.
 */
export function friendRoomOf(account, cs) {
  const p = partyMembershipOf(cs);
  if (!p) return { full: false, hunting: false, names: [] };
  const people = partyPeopleOf(cs);
  const own = [];
  for (const s of p.seats) { const who = people.get(s.seat); if (who && who.id === (account && account.userId) && s.seat !== p.me && s.seat !== p.leader) own.push(s); }
  /* the seat no other of its job stays for: another tank that can't step out, or one seated before it */
  const alone = (s) => !p.seats.some((o) => o.seat !== s.seat && o.role === s.role && (!own.includes(o) || o.seat < s.seat));
  const last = (s) => (KEPT_JOBS.includes(s.role) && alone(s) ? KEPT_JOBS.indexOf(s.role) + 1 : 0);
  const rank = new Map(own.map((s) => [s, last(s)]));
  own.sort((a, b) => rank.get(a) - rank.get(b) || b.seat - a.seat);
  const users = new Set(Array.from(people.values()).map((x) => x.id));
  const max = p.max || p.seats.length;
  const share = Math.max(1, Math.floor(max / (users.size + 1)));
  const need = Math.max(0, p.seats.length + share - max);
  const sure = Math.max(0, p.seats.length + 1 - max);   // a friend with one hero takes one seat: the rest of `names` may stay
  return { full: p.full, hunting: p.anyHunting, names: own.slice(0, need).map((s) => s.name), sure, steppable: own.length };
}
