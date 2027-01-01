// ════════════════════════════════════════════════════════════════════════
// src/shell/trait-plays.js — CAN THIS HERO'S WEAPON, OR ITS PARTY, EVER SET A TRAIT OFF?
//
// A player's report, 2027-01-01: a pair of Rare gloves, one Trait for bleeding monsters and one for pulled ones, wore the green arrow for a hammer hero. A hammer neither bleeds nor Challenges nor
// pulls, and nobody in the party bleeds, so both Traits did nothing and the worn pair was better. The role alone said yes (upgrade-pick.js traitHelps).
// A rule that waits on a move is asked of the abilities that make it: the hero's own weapon for a Challenge, a pull or its own shield, any weapon in the
// party for a mark or a status on the monster. A rule that waits on anything else (Health, mana, a boss, fire) is never judged here.
//   partyArms(cs)                  the disciplines its party fights with, as the server seats it; null while it is in none or unsaid: nothing is then refused for
//                                  want of a party member
//   traitPlays(id, eq, o)          false only when nothing worn or in the party can set it off     o: { arms, signatures, traits } (each may be absent)
// Display only, for the browser's own advice: the server's Start never reads it.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../data/items.js';
import { ABILITIES, DISCIPLINE_IDS, isMove } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { SIGNATURES } from '../data/signatures.js';
import { disciplineOf, wornRoleKey } from '../data/hunt-roles.js';
import { traitUse } from '../render/source-names.js';
import { partyMembershipOf } from '../session/party-sections.js';

/* the statuses `a` leaves on a monster: its own, and the one its readied blows or its ground lay */
const laidBy = (a) => [a.status, a.selfStatus, a.patch].flatMap((id) => { const s = id && STATUSES[id]; return s ? [id, s.countsAs, s.edges, s.lays] : []; }).filter(Boolean);
const rowsIn = (d) => Object.values(ABILITIES).filter((a) => a.disciplines.includes(d));
/* discipline -> what its abilities can do for a Trait's rule */
const CAN = Object.fromEntries(DISCIPLINE_IDS.map((d) => { const rows = rowsIn(d); return [d, {
  lays: new Set(rows.flatMap(laidBy)), marks: rows.some((a) => a.target === 'mark'), shields: rows.some((a) => a.shieldPm > 0),
  challenges: rows.some((a) => isMove(a.id, 'challenge')), hauls: rows.some((a) => a.target === 'taunt' || a.drags > 0) }]; }));
const reacts = (ids, ok) => (ids || []).some((id) => ((SIGNATURES[id] || {}).reacts || []).some(ok));

export function partyArms(cs) {
  const p = cs ? partyMembershipOf(cs) : null;
  return p && p.seats.every((s) => s.weapon) ? [...new Set(p.seats.map((s) => disciplineOf(s.weapon)))] : null;
}

export function traitPlays(id, eq, { arms = null, signatures = [], traits = [] } = {}) {
  const w = (traitUse(id) || {}).when, mine = CAN[disciplineOf(wornRoleKey(eq, ITEMS))];
  if (!w || !mine) return true;
  const any = (ok) => ok(mine) || !arms || arms.some((d) => !CAN[d] || ok(CAN[d]));
  switch (w.metric) {
    case 'hauled': return mine.hauls;
    case 'last_move': return w.value !== 'challenge' || mine.challenges;
    case 'own_shield': return mine.shields || reacts(signatures, (r) => r.do === 'shield') || traits.some((x) => ['crust', 'overheal'].includes((traitUse(x) || {}).does));
    case 'target_marked': return any((c) => c.marks);
    case 'target_stacks': return lays(w.subject);
    case 'effect_missing': return w.op !== 'has_effect' || lays(w.value);
    default: return true;
  }
  function lays(s) { return any((c) => c.lays.has(s)) || reacts(signatures, (r) => r.do === 'status' && (r.status === s || (STATUSES[r.status] || {}).countsAs === s)); }
}
