// ============================================================
// src/core/hunt/imbue-tally.js — WHAT EACH WORN IMBUEMENT DID, for the Hunt Report ("Undead Slayer III: 18,420 extra damage").
//
// Counted where it happens, on the wearer's session tally (`hs.tally.imb`, { imbuement id: thousandths }), so a hunt viewed and one with
// the browser closed count the same and no event carries it. A READING: nothing here changes a blow, a heal or a supply.
//   offense  of a blow it raised, the part it added: took x pm / (1000 + pm)       defense  of a blow it cut, what it kept off: x pm / (1000 - pm)
//   An ability a Talent Tree teaches is counted here too, by its id (noteMove): Give It Back, All Together, Topple.
//   heal     the HP it gave back        food  its part of what food and drinks restored        supply  the shots and runes that cost nothing
// The part is worked out from the size, so beside a damage meal at the slice's cap Might reads its size (hunt/amount.js caps the blow itself).
// The names are the WORN ids (a retired imbuement is named as itself). The report keeps the thousandths too: a hunt is
// settled in windows, and rounding each one lost up to a unit a window, so the same hunt viewed and closed told two totals. The client rounds once.
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ============================================================

import { playedImbues, imbueHolds } from '../imbue.js';
import { familyOf } from './monster-roles.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

/* Credit `milli` thousandths to imbuement `id` on hero `u`'s tally; nothing for a fixture unit with no session. */
function credit(inst, u, id, milli) {
  const h = inst && inst.heroes && inst.heroes[u.id], tally = h && h.hs && h.hs.tally;
  if (!tally || !(milli > 0)) return;
  const m = tally.imb || (tally.imb = {});
  m[id] = (own(m, id) ? m[id] : 0) + Math.floor(milli);
}

/** One priced blow (damage.js landHit): `took` the HP it took, shield and all, of `element`. The dealer's weapon and the target's armor. */
export function noteImbuedBlow(inst, source, target, took, element) {
  if (!(took > 0)) return;
  if (source && source.imbues) {
    for (const [w, r] of playedImbues(source.imbues, source.heroLv)) {
      if (r.raises === 'offense' && imbueHolds(r, { family: familyOf(inst, target) })) credit(inst, source, w.id, (took * r.pm * 1000) / (1000 + r.pm));
    }
  }
  if (target && target.imbues) {
    for (const [w, r] of playedImbues(target.imbues, target.heroLv)) {
      if (r.raises === 'defense' && imbueHolds(r, { element: element || null })) credit(inst, target, w.id, (took * r.pm * 1000) / (1000 - r.pm));
    }
  }
}

/** The HP a Life Leech gave back. */
export const noteLeech = (inst, u, id, hp) => credit(inst, u, id, hp * 1000);

/** What food or a drink restored to `u` (`landed`): the part a Full Belly added. */
export function noteFed(inst, u, landed) {
  if (!u.imbues || !(landed > 0)) return;
  for (const [w, r] of playedImbues(u.imbues, u.heroLv)) if (r.raises === 'food') credit(inst, u, w.id, (landed * r.pm * 1000) / (1000 + r.pm));
}

/** One shot or rune a Thrift let `u` keep. */
export function noteThrift(inst, u) {
  for (const [w, r] of playedImbues(u.imbues, u.heroLv)) if (r.raises === 'supply') credit(inst, u, w.id, 1000);
}

/** What a Talent Tree's own ability did, beside them under the ability's id: `n` whole units (the damage given back, the party's blows' damage, the wind-ups stopped). */
export const noteMove = (inst, u, id, n) => credit(inst, u, id, n * 1000);

/** The report's `imb`: a tally's thousandths as they stand; null with none. */
export function imbueCounts(tally) {
  const out = {};
  for (const [id, milli] of Object.entries((tally && tally.imb) || {})) if (milli > 0) out[id] = milli;
  return Object.keys(out).length ? out : null;
}
