// ════════════════════════════════════════════════════════════════════════
// src/app/party-unit.js — A PARTY READS AS ONE UNIT IN THE TOP BAR (Tyler's playtest 2026-12-07: "it's not obvious to me here that
// i'm in a party").
//
// The character strip (character-strip.js) draws its heroes as UNITS: a hero in no party stands alone, as it always did; the heroes of
// one party stand together inside one frame, headed "Party of N", the leader's tab carrying the crown. A seat of the party that is not
// one of this account's heroes (another player's) stands in the frame too, plainly not yours: no bars, no press. Every fact is the
// server's party section (src/session/party-sections.js): who sits, who leads, which account a seat is (`party_people`). Display only.
//
//   stripUnits(heroes, unopened, uid)  the strip's units, in slot order of their first own hero (pure)
// ════════════════════════════════════════════════════════════════════════
import { partyMembershipOf, partyPeopleOf } from '../session/party-sections.js';
import { seatsOwed } from '../session/recruit-seats.js';
import { lateImport } from '../utils/late-import.js';

/**
 * @param {{cs: object, x: object}[]} heroes  the account's OPEN heroes: the session and its strip summary (`x.slot`)
 * @param {{slot: number, name?: string}[]} unopened  the account's heroes this tab has not open (the roster's read)
 * @param {string|null} uid  this account's id (the server's), to tell its seats from another player's
 * @returns {{key: string, party: null|{id: string, size: number}, members: object[]}[]}
 *   members: { kind: 'open', x, leader } | { kind: 'unopened', x, leader } | { kind: 'ally', seat, name, level, role, hunting, leader }
 */
export function stripUnits(heroes, unopened, uid) {
  const parties = new Map();   // party id -> { p, people, own: Map(seat -> member) }
  const solo = [];
  for (const h of heroes) {
    const p = partyMembershipOf(h.cs);
    if (!p) { solo.push({ kind: 'open', x: h.x, slot: h.x.slot }); continue; }
    let u = parties.get(p.id);
    if (!u) parties.set(p.id, (u = { p, people: new Map(), own: new Map() }));
    for (const [seat, who] of partyPeopleOf(h.cs)) u.people.set(seat, who);
    u.own.set(p.me, { kind: 'open', x: h.x, slot: h.x.slot });
  }
  const placed = new Set();
  const units = [];
  for (const [id, u] of parties) {
    const members = [];
    for (const s of u.p.seats) {
      const leader = s.seat === u.p.leader;
      const own = u.own.get(s.seat);
      if (own) { members.push({ ...own, leader }); continue; }
      const who = u.people.get(s.seat);
      /* one of this account's heroes this tab has not open: its own row, inside the frame */
      const mine = who && uid && who.id === uid ? unopened.find((x) => x.slot === who.slot) : null;
      if (mine) { placed.add(mine.slot); members.push({ kind: 'unopened', x: mine, slot: mine.slot, leader }); continue; }
      /* this account's own hero the server seats, read before the roster has it: nothing to draw yet */
      if (who && uid && who.id === uid) continue;
      members.push({ kind: 'ally', seat: s.seat, name: s.name, level: s.level, role: s.role, hunting: s.hunting, leader });
    }
    const first = Math.min(...members.filter((m) => m.kind !== 'ally').map((m) => m.slot));
    units.push({ key: 'party:' + id, party: { id, size: u.p.seats.length }, members, first });
  }
  for (const m of solo) units.push({ key: 'hero:' + m.slot, party: null, members: [{ ...m, leader: false }], first: m.slot });
  for (const x of unopened) if (!placed.has(x.slot)) units.push({ key: 'unopened:' + x.slot, party: null, members: [{ kind: 'unopened', x, slot: x.slot, leader: false }], first: x.slot });
  return units.sort((a, b) => a.first - b.first).map(({ first, ...u }) => u);
}

/* Not a literal import(): play.html's preload block (tests/module-preload.mjs) names every literal one. At this module's own stamp. */
const RECRUITS_URL = new URL('../shell/windows/characters.js', import.meta.url).href + new URL(import.meta.url).search;

/** The load after a Recruit press cut short: the recruits' window takes the seats still owed (recruits-pane.js finishRecruits). Nothing
    owed: nothing loads. A lost load leaves the note for the next one. */
export function finishRecruits(account, alerts) {
  if (seatsOwed(account.userId)) lateImport(RECRUITS_URL).then((m) => m.finishRecruits(account, alerts)).catch(() => {});
}
