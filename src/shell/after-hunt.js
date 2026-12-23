// ════════════════════════════════════════════════════════════════════════
// src/shell/after-hunt.js — WHAT THE HERO DID AFTER ITS HUNT ENDED, AND WHAT WOULD HAVE FILLED THE TIME.
//
// The designer's second night (re-read 2026-11-11, #2): stamina ran out after 3 h 14 m and the player came back to
// "The hunt has ended 5 h 45 min ago" with nothing saying the hero had sat in town for most of the night, or what
// would have filled it. An automatic end (src/data/hunt-sessions.js RESUME_AFTER_END) walks the hero home and puts it
// back on its last gathering job, or on the bench it was running, for the count it had left (Tyler 2026-11-15); with
// neither, it idles. So the line says one of two things, from server fields only:
//   went    the server's pointer is a town job whose `active_since` is the walk home's end (the resume stamps exactly
//           ended_at + the ground's travel, hr_hunt_resume, 2027-04-24-bench-resume.sql): "Then Wrenna came home and
//           went back to mining the Copper Rock."
//   waited  the pointer is idle and was not moved since the end: how long the hero has stood in town, and the ONE next
//           thing that would have filled it, chosen by the end reason (NEXT below).
// Anything else (a job the player started or stopped after the end, a pointer the server has not sent) says nothing:
// the browser never guesses what the hero did.
//
// WHY THE NEXT LINES ARE THESE (rules of record, not the brief's draft): a Blessing cuts what a death costs and
// touches no stamina, and nothing starts a hunt by itself, so "a Blessing or a rest would have let the next hunt
// start" is false and is not said. What fills idle time after an automatic end is what the hunt page's When the hunt ends picks (a job
// the server resumes, or the yard), so the generic line points there; a party end the hero's own Leave box chose names that box
// (post-140 audit C1). A limit the player set (`hours`) is filled by a
// longer hunt; a bag that ran dry by packing more; a purse that ran dry by keeping gold or packing your own, and when the bag
// held food or drink of a kind the bar eats that no slot named, by putting THAT on the bar (the store sold what the bag had).
// A BOSS ROOM (a call or a hall: boss-halls.js roomOfHunt) is one fight, not a night: no next line, only what the hero did. Nor A CLIMB
// (the Burning Tower, hunts.js `tower`): its card says how it ended in its own label rows (tower-words.js climbEnd), never a hunt's advice
// (QA gate 2026-11-17: "Start a gathering job" topped a Tower card after a fall and a party member leaving).
// STAMINA (the designer's coherence pass 2026-11-15, walk row 6): the hours it takes to come back are the first day's dead moment, so
// its line names everything that uses none AND is open to this hero, from the server's sections (staminaFreeOf, audit 2026-11-19 L4: the
// yard from its Level and solo, gathering and crafting, the farm); the away card offers the same loops as presses when stamina is short.
// A TRAINING SESSION (src/data/training.js) uses no stamina and has its own cap (walk row 7: its 12-hour end read "Set a longer hunt
// next time, up to the stamina you have."): that end says to start it again; any other says nothing more.
//
// Display only: nothing here is spendable or gates an intent (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { RESUME_AFTER_END } from '../data/hunt-sessions.js';
import { EVENT_OVER } from '../session/world-boss-sections.js';
import { townActivityWords, partyMembershipOf } from '../session/party-sections.js';
import { huntOf, serverNowOf, settingsOf, staminaOf } from '../session/hunt-sections.js';
import { staminaStep } from '../core/action-rules.js';
import { nameOf, carriedOf } from '../session/item-sections.js';
import { CONSUMABLES, ownVersionOf } from '../data/consumables.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { itemName } from './widgets/bits.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { trainingOf } from '../session/training-sections.js';
import { farmFieldOf } from '../session/farm-sections.js';
import { listWords, shortTime } from '../render/format.js';
import { sessionFloorOf } from '../hunt-view/summary-recorder.js';

/* Shorter than this in town is the walk home settling, not time the hero waited (the away card's own shortest absence). */
export const WAITED_FROM_MS = 10 * 60 * 1000;
/* The resume stamps active_since to the walk home's end exactly; a second covers the timestamp's rounding. */
const SAME_MS = 1000;
/* An idle pointer is stamped when the settle ends the hunt; one stamped later than this means the player moved it since. */
const MOVED_AFTER_MS = 10 * 60 * 1000;

/* The one next thing per end reason. A PARTY END the party's rule chose (1093-party-rule.sql: the leader's "If one comes home") names
   that switch: the gathering tip under it was stale advice (post-140 audit C1). Every other automatic end (a death, a
   stop rule ...) points at the hunt page's When the hunt ends, which picks the job or the yard the server goes on to (Tyler 2026-11-15). */
const NEXT = Object.freeze({ hours: 'away.next_longer', heals_out: 'away.next_food', ammo_out: 'away.next_ammo', runes_out: 'away.next_runes', gold_out: 'away.next_gold',
  stamina: 'away.next_stamina', party_member_left: 'away.next_party', party_member_died: 'away.next_party_down',
  /* a ground outgrown (src/data/hunt-grounds.js endsAtLevel): the way on is a harder ground, which the summary names and Hunts tags */
  outgrown: 'away.next_outgrown',
  /* a full bag (played 2026-12-23: it named When the hunt ends, which never runs after one) */
  bag_full: 'away.next_bag',
  /* a death (QA pass 6: "set When the hunt ends" was no next step): only Bold can die, so the way on is a safer Risk */
  died: 'away.next_died' });
/* the two tips that name a switch of the leader's (widgets/party-leave.js LINES) */
const PARTY_TIPS = Object.freeze(['away.next_party', 'away.next_party_down']);
/* A training session's: its cap reached, start it again; the purse's end and every other say it all already. */
const TRAIN_NEXT = Object.freeze({ hours: 'away.next_train_again' });
const TOWN_KINDS = Object.freeze(['training']);   // a training session (no gathering node since 09 4.17, no fuel run since 2026-12-05)

/* Longer than this reads in whole days (QA audit 2026-11-18 N6: a week away read "176 h 2 min"). */
export const SPAN_DAYS_OVER_MS = 48 * 3600 * 1000;
/** "1 h 58 min", "25 min"; over two days, "7 days" (whole days, rounded down). */
export function spanWords(ms) {
  if (ms > SPAN_DAYS_OVER_MS) return t('away.span_days', { count: Math.floor(ms / (24 * 3600 * 1000)) });
  /* under a minute says seconds (QA pass 9 shot 48: a short hunt's summary read "Kills 5 in 0 min") */
  if (!(ms >= 60000)) return t('away.span_seconds', { count: Math.max(0, Math.floor(ms / 1000) || 0) });
  return shortTime(ms);   // "1h 58m", "25m", and a whole hour "12h", as every other screen says it
}

/**
 * Food or drink in the hero's bag (the server's) of a kind the bar eats, that no slot of the bar names: the one to put on the
 * bar after a purse ran dry, or null. The first in the bag's order. Pure.
 */
export function spareSupplyOf(cs) {
  const s = settingsOf(cs), bag = carriedOf(cs);
  if (!s || !bag) return null;
  const named = new Set(), kinds = new Set();
  for (const sl of s.slots) {
    if (sl.empty || sl.action.type !== 'consume') continue;
    named.add(sl.item).add(ownVersionOf(sl.item));
    if (CONSUMABLES[sl.item]) kinds.add(CONSUMABLES[sl.item].kind);
  }
  const spare = bag.find((r) => r.qty > 0 && CONSUMABLES[r.id] && kinds.has(CONSUMABLES[r.id].kind) && !named.has(r.id));
  return spare ? spare.id : null;
}

/* THE STAMINA-FREE LOOPS (audit 2026-11-19 L4, the day-2 return: 1 h 9 min of 12 h stamina and the card's one press Hunt again, the same
   ground): what this hero has OPEN that uses no stamina, each read off the server's sections and failing safe to "not open" (CLAUDE.md §6,
   never a client-held Level):
     yard  the yard's rate says the hero's Level reaches its first (training-sections.js rate.level, rate.min_level), with no party: training is solo
     work  the town work, open from Level 1 (every trade has a Level 1 job; 09-crafting 4.17): the Work window's Jobs list
     farm  the server sent a field with room for a plot (farm-sections.js farmFieldOf)
   `words` name it in the after-the-hunt sentence, `go` is the away card's press (windows/away.js), `label` its words. */
const LOOPS = Object.freeze([
  { id: 'yard', go: 'train', words: ['away.free_yard'], label: 'away.free_go_yard',
    open: (cs) => { const tr = trainingOf(cs), r = tr && tr.rate; return !!r && r.level !== null && r.minLevel !== null && r.level >= r.minLevel && !partyMembershipOf(cs); } },
  { id: 'work', go: 'work', words: ['away.free_work'], label: 'away.free_go_work', open: () => true },
  { id: 'farm', go: 'farm', words: ['away.free_farm'], label: 'away.free_go_farm', open: (cs) => { const f = farmFieldOf(cs); return !!f && f.cap > 0; } },
]);

/** The stamina-free loops open to this hero, in the order above: [{ id, go, words: string[], label }]. Pure. */
export function staminaFreeOf(cs) {
  return LOOPS.filter((l) => l.open(cs)).map((l) => ({ id: l.id, go: l.go, words: l.words.map((k) => t(k)), label: t(l.label) }));
}

/** An end nobody pressed: an automatic one (hunt-sessions.js RESUME_AFTER_END), or the world boss's event over; never a Leave by hand. */
export const endedAlone = (reason) => RESUME_AFTER_END.includes(reason) || reason === EVENT_OVER;

/* Under this share of the server's cap, stamina covers no hunt worth the trip, and the return card names the loops that use none. */
const STAMINA_SHORT_PART = 0.25;
/** The server's stamina is under STAMINA_SHORT_PART of its cap; false when it has not sent both. Pure. */
export function staminaShort(cs) {
  const st = staminaOf(cs);
  return !!st && Number.isFinite(st.msLeft) && Number.isFinite(st.capMs) && st.capMs > 0 && st.msLeft < st.capMs * STAMINA_SHORT_PART;
}

/**
 * What the hero did after hunt `h` (huntOf's shape) ended, from the server's `state` section, or null when the server
 * does not say. `spare`: spareSupplyOf's item, or null. Pure.
 * @returns {{kind: 'went', went: string}|{kind: 'waited', idleMs: number, next: string|null, item?: string}|null}
 */
export function afterHuntOf(st, h, nowMs, spare, leads = true) {
  if (!h || !h.ended || !Number.isFinite(h.endedAtMs) || !Number.isFinite(nowMs) || !endedAlone(h.endReason)) return null;
  if (!st || typeof st !== 'object') return null;
  const ground = HUNT_INDEX[h.huntId];
  const home = h.endedAtMs + (ground && Number.isFinite(ground.travelS) ? ground.travelS * 1000 : 0);
  const since = typeof st.active_since === 'string' ? Date.parse(st.active_since) : NaN;
  if (TOWN_KINDS.includes(st.active_kind)) {
    const doing = townActivityWords(st);
    return doing && Number.isFinite(since) && Math.abs(since - home) <= SAME_MS ? { kind: 'went', went: doing } : null;
  }
  /* player_state.active_kind is NOT NULL DEFAULT 'idle' (2026-08-11-player-state.sql): a section without it has not said */
  if (st.active_kind !== 'idle') return null;
  if (Number.isFinite(since) && since > home + MOVED_AFTER_MS) return null;
  const idleMs = Math.max(0, nowMs - home);
  if (roomOfHunt(h.huntId)) return { kind: 'waited', idleMs, next: null };
  if (ground && ground.tower === true) return { kind: 'waited', idleMs, next: null };
  /* the event sends its hunts home as a Leave, which starts no "When the hunt ends" choice: no tip names one */
  if (h.endReason === EVENT_OVER) return { kind: 'waited', idleMs, next: null };
  if (trainedBy(h.huntId)) return { kind: 'waited', idleMs, next: TRAIN_NEXT[h.endReason] || null };
  if (h.endReason === 'gold_out' && typeof spare === 'string') return { kind: 'waited', idleMs, next: 'away.next_bar', item: spare };
  /* a purse that ran out over a reserve of 0 has no reserve to lower (QA pass 11 F6; withFloor) */
  let next = h.endReason === 'gold_out' && h.goldFloor === 0 ? 'away.next_gold_gone' : NEXT[h.endReason] || 'away.next_gather';
  /* a party whose heroes ran dry together had nobody left to hunt on: its tip is the stamina end's (withFloor's `dry`) */
  if (next === 'away.next_party' && h.endWhy === 'bag_full') next = 'away.next_party_down';   // a full bag ends as a leave, on the second line
  if (PARTY_TIPS.includes(next) && h.dry) next = 'away.next_stamina';
  /* the party tip names the leader's switch: a hero that does not pick it is told nothing it cannot set (picksPartyRule) */
  /* ...and a hero already in a party, two friends off the Cellar, is not told to recruit one: the card's Next ground row is the way on */
  if (next === 'away.next_outgrown' && h.partied) return { kind: 'waited', idleMs, next: null };
  return { kind: 'waited', idleMs, next: PARTY_TIPS.includes(next) && !leads ? null : next };
}

/* RAN DRY TOO (played 2026-12-23: a four that always hunts together came home on one hero's stamina with the others at zero too, stood in town all
   night, and was told to set "The rest hunt on"). The hero's own stamina at the end is not sent, so it is read back from today's: a rest of this
   length from DRY_MS would have come to as much or more. A full bar says nothing of where it began: false. */
const DRY_MS = 60 * 60 * 1000;
function ranDry(cs, h) {
  const st = staminaOf(cs), now = serverNowOf(cs);
  if (!st || !(st.shownMs < st.capMs) || !Number.isFinite(h.endedAtMs) || !(now >= h.endedAtMs)) return false;
  return st.shownMs <= staminaStep(DRY_MS, now - h.endedAtMs, false, st.capMs);
}

/** The ended hunt `h` with what its tip reads: the gold reserve it ended at (`goldFloor`, the server's; null for not said), whether its hero sits in a
    party (`partied`) and whether the hero was out of stamina too, or within the hour (`dry`). */
export const withFloor = (cs, h) => Object.assign({}, h, { goldFloor: sessionFloorOf(cs, h.sessionId), partied: partyMembershipOf(cs) !== null, dry: ranDry(cs, h) });

/** Does this hero pick its party's "If one comes home"? The leader does; a hero in no party has no rule to be told of. The party tip names that
    switch, so only the hero that can set it reads it (QA pass 9: a member read "Tip: Party → If one comes home → The rest hunt on" after its
    leader's Leave brought the party home under All come home, the setting the party had picked). Pure. */
export function picksPartyRule(cs) {
  const p = partyMembershipOf(cs);
  return !p || p.isLeader;
}

/**
 * The after-the-hunt sentences for `name`, or '' when the server does not say (afterHuntOf). `spare` as afterHuntOf's; `free` the words of
 * the stamina-free loops open to the hero (staminaFreeOf), which the stamina end names. Pure.
 */
export function afterHuntWords(st, h, nowMs, name, spare, free, leads = true) {
  const a = afterHuntOf(st, h, nowMs, spare, leads);
  if (!a) return '';
  if (a.kind === 'went') return t('away.went_job', { doing: a.went });
  const loops = Array.isArray(free) ? free : [];
  /* out of stamina, only what this hero has open (never the yard below its Level: audit 2026-11-19 L4) */
  const next = a.next === null || (a.next === 'away.next_stamina' && !loops.length) ? ''
    : t(a.next, a.next === 'away.next_bar' ? { name, item: itemName(a.item) }
      : a.next === 'away.next_stamina' ? { loops: listWords(loops, loops.length, 'or') } : undefined);
  const waited = a.idleMs >= WAITED_FROM_MS ? t('away.after_waited', { time: spanWords(a.idleMs) }) : '';
  return waited && next ? waited + ' ' + next : waited || next;
}

/**
 * THE HUNT VIEWED: the summary card's after-the-hunt line for summary `id`, or '' (src/shell/windows/hunt-summary.js). Only the
 * hunt the server's `hunt` section holds now, ended: an older summary in the list is history and says nothing of today. Pure.
 */
export function endCardAfter(cs, id) {
  const h = huntOf(cs);
  if (!h || !h.ended || h.sessionId !== id || typeof cs.read !== 'function') return '';
  return afterHuntWords(cs.read('state'), withFloor(cs, h), serverNowOf(cs), nameOf(cs) || t('away.your_hero'), spareSupplyOf(cs), staminaFreeOf(cs).flatMap((l) => l.words), picksPartyRule(cs));
}
