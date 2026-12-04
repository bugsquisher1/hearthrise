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
import { ARTISAN_RECIPES } from '../data/recipes.js';
import { huntOf, staminaOf, cappedAt, serverNowOf } from './hunt-sections.js';
import { trainingPhrase } from './training-sections.js';
import { openJobOf } from './trade-sections.js';
import { STANCE_IDS } from './danger-sections.js';
import { t } from '../data/player-text.js';
import { heroVitalsOf } from './character-sections.js';
import { dyeKeyOf, glowKeyOf } from '../data/outfits.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HUNT = /^[a-z0-9_]{1,64}$/;
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const seatNo = (v) => (Number.isInteger(v) && v >= 0 && v <= 7 ? v : null);
const name = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 40) : 'Adventurer');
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
  };
}

/** `party` as S1 projects it: this character's own party, or null when it is in none. */
export function partyMembershipOf(cs) {
  const p = read(cs, 'party');
  if (!isObj(p) || typeof p.id !== 'string' || !UUID.test(p.id) || !Array.isArray(p.members)) return null;
  const hunt = typeof p.hunt === 'string' && HUNT.test(p.hunt) ? p.hunt : null;
  const at = Date.parse(String(read(cs, 'now'))), now = serverNowOf(cs);
  const seats = p.members.slice(0, 8).map((m) => seatOf(m, hunt, at, now)).filter(Boolean).sort((a, b) => a.seat - b.seat);
  const me = seatNo(p.self_seat);
  if (me === null || !seats.some((s) => s.seat === me)) return null;
  const max = Number.isInteger(p.max) && p.max >= 1 && p.max <= 8 ? p.max : null;
  return {
    id: p.id, hunt, max,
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
    /* who this party has asked and not heard from (names, oldest first); null when the server did not say */
    invited: Array.isArray(p.invited) ? p.invited.slice(0, 8).filter((n) => typeof n === 'string' && n.trim()).map(name) : null,
    anyHunting: seats.some((s) => s.hunting),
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
    key: JSON.stringify([p.hunt, p.leader, p.holdSeat, p.leaveTogether, p.invited, p.seats.map((s) => [s.seat, s.name, s.weapon, s.role, s.hunting])]) };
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
  for (const p of v.slice(0, 8)) {
    if (!isObj(p) || seatNo(p.seat) === null || typeof p.user !== 'string' || !UUID.test(p.user)) continue;
    /* dye: the hero's four colors as the look's key (2027-03-05-hero-colors.sql), or null: drawn as the art is */
    out.set(p.seat, { id: p.user, slot: Number.isInteger(p.slot) ? p.slot : null, name: name(p.name), dye: dyeKeyOf(p.colors) });
    /* glow: the weapon glow tier the hero shows (1104-weapon-glow-seen.sql hr_social_party_view), or null */
    out.get(p.seat).glow = glowKeyOf(p.glow);
  }
  return out;
}

/** `party_invites`: invites waiting for THIS character, or null when the server sends none. */
export function invitesOf(cs) {
  const v = read(cs, 'party_invites');
  if (!Array.isArray(v)) return null;
  const out = [];
  for (const i of v.slice(0, 16)) {
    if (!isObj(i) || typeof i.id !== 'string' || !UUID.test(i.id)) continue;
    out.push({ id: i.id, hunt: typeof i.hunt === 'string' && HUNT.test(i.hunt) ? i.hunt : null, from: name(i.from) });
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
export function huntName(id) { return (id && HUNT_INDEX[id] && HUNT_INDEX[id].name) || 'a hunt'; }

/* A town activity in words, keyed kind:id (the catalogue the engine runs); a row it does not know falls back to its kind. */
/* Since the bench cut (09-crafting 4.17) the one artisan pointer is a run of fuel into the Great Hearth (an output-less row:
   src/data/hearth.js); a job is the trade_jobs section's, never a pointer. */
const TOWN_WORDS = new Map((ARTISAN_RECIPES.inner_flame || []).filter((r) => r && !r.output)
  .map((r) => ['artisan:' + r.id, 'fueling the Great Hearth with ' + r.name]));
const TOWN_KIND_WORDS = Object.freeze({ artisan: 'at the Great Hearth', training: 'training' });

/** The town activity the server's pointer names ("fishing at the Shrimp Spot"), or null when there is none. Pure. */
export function townActivityWords(st) {
  if (!isObj(st) || !Object.prototype.hasOwnProperty.call(TOWN_KIND_WORDS, st.active_kind)) return null;
  return TOWN_WORDS.get(st.active_kind + ':' + st.active_id) || TOWN_KIND_WORDS[st.active_kind];
}

/* A fight's line: "Hunting in Mill Cellar", or a training session's own ("Training Melee at the Training Yard"): a yard session is a
   hunt session, and its tab read "Hunting in Training Yard" (lane/a-training-display). */
function fightWords(huntId) {
  const tr = trainingPhrase(huntId);
  return tr ? tr.doing + ' ' + tr.at : 'Hunting in ' + huntName(huntId);
}

/**
 * What a character is doing, as the server says: { kind: 'hunting'|'idle'|'busy'|'unknown', where, text }.
 * A hunt the server still holds open is "hunting"; an idle state is "in town".
 */
export function assignmentOf(cs) {
  const h = huntOf(cs);
  if (h && !h.ended) return { kind: 'hunting', where: h.huntId, text: fightWords(h.huntId) };
  const st = read(cs, 'state');
  if (!isObj(st)) return { kind: 'unknown', where: null, text: 'Not read yet' };
  if (st.active_kind === 'combat' && typeof st.active_id === 'string') return { kind: 'hunting', where: st.active_id, text: fightWords(st.active_id) };
  /* Idle is idle: "the hunt is over" stayed on a hero that had chopped or cooked since (board 2026-10-25 #10); the
     hunt's end is its summary's to say. */
  /* a hero at a job (09 4.17): its pointer is idle and the server refuses every other start, so the job is what it is doing */
  const job = !st.active_kind || st.active_kind === 'idle' ? openJobOf(cs) : null;
  if (job) return { kind: 'busy', where: null, text: job.due ? t('work.doing_due', { name: job.name }) : t('work.doing', { name: job.name }) };
  if (!st.active_kind || st.active_kind === 'idle') return { kind: 'idle', where: null, text: 'In town, idle' };
  const what = townActivityWords(st) || String(st.active_kind).replace(/_/g, ' ');
  return { kind: 'busy', where: null, text: 'In town, ' + what };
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
