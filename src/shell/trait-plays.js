// ════════════════════════════════════════════════════════════════════════
// src/shell/trait-plays.js — CAN THIS HERO'S WEAPON, OR ITS PARTY, EVER SET A TRAIT OFF?
//
// A player's report, 2027-01-01: a pair of Rare gloves, one Trait for bleeding monsters and one for pulled ones, wore the green arrow for a hammer hero. A hammer neither bleeds nor Challenges nor
// pulls, and nobody in the party bleeds, so both Traits did nothing and the worn pair was better. The role alone said yes (upgrade-pick.js traitHelps).
// A rule that waits on a move is asked of the abilities that make it: the hero's own weapon for a Challenge, a pull or its own shield, any weapon in the
// party for a mark or a status on the monster. A rule that waits on anything else (Health, mana, a boss, fire) is never judged here.
//   partyOf(cs)                    { arms, allied }: the disciplines its party fights with, as the server seats it, and the Signatures the others in it wear. Absent or false while it is in no
//                                  party, or a member's gear is not this account's to read: nothing is then refused for want of a party member
//   traitPlays(id, eq, o)          false only when nothing worn or in the party can set it off     o: { arms, allied, signatures } (`signatures` its own; each may be absent)
// Display only, for the browser's own advice: the server's Start never reads it.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { ABILITIES, DISCIPLINE_IDS, isMove } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { SIGNATURES } from '../data/signatures.js';
import { disciplineOf, wornRoleKey } from '../data/hunt-roles.js';
import { traitUse } from '../render/source-names.js';
import { partyMembershipOf, partyPeopleOf } from '../session/party-sections.js';
import { piecesOf } from '../session/piece-sections.js';

/* the statuses `a` leaves on a monster: its own, and the one its readied blows or its ground lay */
const laidBy = (a) => [a.status, a.selfStatus, a.patch].flatMap((id) => { const s = STATUSES[id]; return s ? [id, s.countsAs, s.edges, s.lays] : []; });
/* discipline -> what its abilities can do for a Trait's rule */
const CAN = Object.fromEntries(DISCIPLINE_IDS.map((d) => { const rows = Object.values(ABILITIES).filter((a) => a.disciplines.includes(d)); return [d, {
  lays: new Set(rows.flatMap(laidBy)), marks: rows.some((a) => a.target === 'mark'), shields: rows.some((a) => a.shieldPm > 0),
  challenges: rows.some((a) => isMove(a.id, 'challenge')), hauls: rows.some((a) => a.target === 'taunt' || a.drags > 0) }]; }));
const reacts = (ids, ok) => ids.some((id) => SIGNATURES[id]?.reacts?.some(ok));

export function partyOf(cs) {
  const p = partyMembershipOf(cs), sec = piecesOf(cs), people = partyPeopleOf(cs), me = p && people.get(p.me);
  if (!me || !sec) return {};
  const mates = p.seats.filter((s) => s.seat !== p.me).map((s) => people.get(s.seat));
  /* a seat whose weapon is unsaid has no discipline, and `any` below refuses nothing for it */
  return { arms: p.seats.map((s) => disciplineOf(s.weapon)), allied: mates.every((m) => m && m.id === me.id) && sec.pieces.filter((x) => x.worn && mates.some((m) => m.slot === x.worn.slot)).map((x) => x.signature) };
}

/** @type {(id: string, eq: any, o?: { arms?: string[], allied?: any, signatures?: any[] }) => boolean} */
export function traitPlays(id, eq, { arms, allied, signatures = [] } = {}) {
  const w = traitUse(id)?.when, mine = CAN[disciplineOf(wornRoleKey(eq, ITEMS))];
  if (!w || !mine) return true;
  const any = (ok) => ok(mine) || !arms || arms.some((d) => !CAN[d] || ok(CAN[d]));
  switch (w.metric) {
    case 'hauled': return mine.hauls;
    case 'last_move': return w.value !== 'challenge' || mine.challenges;
    /* a cast one: a shield an act grew (trait-acts.js) is nobody's, and the rule never counts it */
    case 'own_shield': return mine.shields || reacts(signatures, (r) => r.do === 'shield');
    case 'target_marked': return any((c) => c.marks);
    case 'target_stacks': return lays(w.subject);
    case 'effect_missing': return w.op !== 'has_effect' || lays(w.value);
    default: return true;
  }
  function lays(s) { return any((c) => c.lays.has(s)) || !allied || reacts(signatures.concat(allied), (r) => r.do === 'status' && [r.status, STATUSES[r.status]?.countsAs].includes(s)); }
}
