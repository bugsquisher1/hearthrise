// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-times.js — WHO LEFT A PARTY'S HUNT, WHEN AND WHY: a row a hero on its Hunt Report, how long it hunted and what ended it.
//
// Owner, 2026-12-23: "happy gilmore died, and somehow shoota kept hunting by himself?" One hero of four had died, two bags had filled, and no report said
// so. An own hero's row is its own card's; a companion's comes from the card of a hero that was still out when it went home (`ends`, the server's
// party_ends: 1913-party-fall-together.sql). A party that went home as one has nothing to tell, unless one hero's end brought the others back.
//
//   timesOf({ cur, party, out })  [[name, "1h 53m · Died"]] in the order they went home, those still out last; [] with nothing to tell (pure)
//   wentFirst(card, cards)  this hero's own end { why, ms } where the others hunted on or went home for it, else null (pure)
//   leftEarly(cur, cards)  "3 heroes left early: Bag and Storage full", for the top of the report of a hero that stayed (pure)
//   stillOut(peers, cur, told)          the own heroes that hunt on in the hunt a card tells, by name
// ════════════════════════════════════════════════════════════════════════
import { huntOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { endLabel } from '../hunt-view/summary-model.js';
import { shortTime } from '../render/format.js';
import { t } from '../render/player-text.js';
import { seatEndWords } from './widgets/party-leave.js';

/* two reads of one end stand at one instant, give or take the clock's rounding */
const SAME_MS = 1500;
const WITH = Object.freeze(['party_member_died', 'party_member_left']);
const SEAT = Object.freeze(['died', 'bag_full', 'stamina', 'heals_out', 'ammo_out', 'runes_out', 'gold_out']);
const wordOf = (r, hunt) => (WITH.includes(r.why) ? t('summary.times_with') : r.why === 'left' ? seatEndWords('left', hunt, r.by) : SEAT.includes(r.why) ? seatEndWords(r.why, hunt) : endLabel(r.why) || t('summary.end_plain'));
const timed = (ms, why) => (Number.isFinite(ms) ? t('summary.times_row', { time: shortTime(ms), why }) : why);

/** `cur` the card told; `party` [{ name, card }] the own heroes with theirs, a card of two sessions with its `parts`; `out` names still hunting. Pure. */
export function timesOf({ cur, party, out = [] }) {
  if (!cur || cur.train) return [];
  const own = party.flatMap(({ name, card }) => (card.parts || [card]).map((c) => ({ name, on: !!c.live, ms: c.ms, at: c.at, why: c.reason, by: c.by })));
  const gone = own.filter((r) => !r.on && r.why), on = own.filter((r) => r.on).concat(out.filter((n) => !own.some((r) => r.on && r.name === n)).map((name) => ({ name, on: true, ms: null })));
  for (const { card } of party) for (const c of card.parts || [card]) for (const [name, why, ms, at] of c.ends || []) {
    if (!gone.some((r) => r.name === name && Math.abs(r.at - at) < SAME_MS)) gone.push({ name, why, ms, at });
  }
  const apart = gone.some((r) => Math.abs(r.at - gone[0].at) >= SAME_MS), sent = gone.length > 1 && gone.some((r) => WITH.includes(r.why));
  if (!(apart || sent || (gone.length && on.length))) return [];
  return [...gone.sort((a, b) => a.at - b.at || Number(WITH.includes(a.why)) - Number(WITH.includes(b.why))).map((r) => [r.name, timed(r.ms, wordOf(r, cur.hunt))]),
    ...on.map((r) => [r.name, timed(r.ms, t('summary.times_on'))])];
}

/** The end of the hero of `card` among its party's `cards`: null where it went home with the rest, or is still out. A death's or a bag's own hero in a party
    that all went home for it is told too: the others' cards say only that they went with it. Pure. */
export function wentFirst(card, cards) {
  if (!card || card.live || card.train || !card.reason || WITH.includes(card.reason) || !Number.isFinite(card.ms)) return null;
  const others = cards.filter((c) => c && c !== card && !c.train);
  return others.some((c) => c.live || c.at - card.at >= SAME_MS || (WITH.includes(c.reason) && Math.abs(c.at - card.at) < SAME_MS)) ? { why: card.reason, ms: card.ms } : null;
}

/** How many heroes of the other `cards` went home while the hunt of `cur` went on, and why, a group a reason: "3 heroes left early: Bag and Storage full".
    The report opens on the hero that stayed, whose own end said nothing of them (the second party audit, 2026-12-27). A death is not among them: the report tells each in Deaths. '' with none. Pure. */
export function leftEarly(cur, cards) {
  if (!cur || cur.train) return '';
  const why = new Map();
  for (const c of cards) if (c && c !== cur && !c.live && !c.train && c.reason !== 'died' && SEAT.includes(c.reason) && (cur.live || cur.at - c.at >= SAME_MS)) why.set(c.reason, (why.get(c.reason) || 0) + 1);
  return [...why].map(([r, count]) => t('summary.left_early', { count, why: endLabel(r) })).join(' · ');
}

/** The own heroes among `peers` that went in before the hunt `cur` ended and still hunt its ground, less the ones `told` by a card. */
export function stillOut(peers, cur, told = []) {
  if (!cur || cur.live || cur.train) return [];
  return (peers || []).filter((o) => o && !told.includes(o)).filter((o) => { const h = huntOf(o); return !!h && !h.ended && h.huntId === cur.hunt && h.huntFromMs !== null && h.huntFromMs < cur.at; }).map((o) => nameOf(o) || '').filter(Boolean);
}
