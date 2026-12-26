// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/hunt-report.js — THE HUNT REPORT'S FACTS, FROM SERVER COUNTERS (GR-66, free; build plan FB-7).
//
// PURE (no DOM, no clock, no names). After every hunt the end card says how close it came to a death and what each rule on the bar
// did (docs/design/overhaul/08-player-experience.md section 2.3). Every fact here is a server number: the session's report counters
// (src/session/report-sections.js, folded by the settle the same for a hunt viewed and closed), the death log's rows for the session
// (Level XP lost, what Blessings saved), the analyzer's Level XP an hour and the session's end. Nothing is predicted and nothing
// here can be spent; the words are the shell's (src/shell/hunt-report.js).
//
//   reportFacts(rep, o)   the compact facts one summary keeps (the residue's `report`, bounded by src/session/hunt-summaries.js):
//                         { word, low [pm, monster, blow] | null, close, died [name] (the party's deaths, when any), dry [[item, ms into the hunt]], ranOut reason | null,
//                           fell [name, pm, monster] (only on one a boss room's fall back ended: BR-1), deaths [[xp, saved, blessings, skillBits]], rules [[rule, uses, place, fired, why, kind, sharePm]], depth | null }
//   depthFacts(rep, o)    THE CAUSE LINE'S FACTS on the Danger scale (lane R5, 12-targets.md 2.6 and 3.4: "Held depth 14 of 20 on
//                         Steady"): { risk, held, deep, of, n, last [name, pm, monster] | null }, every depth on the ground's band
//                         (danger-sections.js depthOf), never a raw step. `held` the depth the hunt stood at (an ended one's
//                         risk_end / danger_end, an open one's `danger` section), `deep` the deepest the report counted, `n` the
//                         falls back the report keeps (the last HUNT_REPORT.fallsMax), `last` the newest one's hero, HP permille (0:
//                         it died) and monster, `after` true when a hero died in it (the rest of the hunt played one Risk safer:
//                         danger.js RISKS afterDeath). Null off the scale.
//                         THE LEDGER (19-power-ledger L7) rides it: `heal` [[source, pm]] the company's healing by source (the largest
//                         HUNT_REPORT.ledgerShown, each a share of all of it), `took` [[name, seat, pm]] each seat's share of the damage
//                         taken, largest first, `sup` [[depth, gold an hour]] the store supplies at the depths held longest (at least
//                         HUNT_REPORT.supMinMs each, HUNT_REPORT.supShown of them, shallowest first).
//   changedSlot(cur, prev) the change line's facts: the first bar slot of `cur` whose rule the last hunt on this ground did not play,
//                         with its share now and then (when the old hunt had one for the same thing), or null
// ════════════════════════════════════════════════════════════════════════
import { FOE_ATTACK_SPELLS } from '../data/foe-attacks.js';
import { MONSTER_SPELLS } from '../data/monster-spells.js';
import { riskWord } from '../core/hunt/report.js';
import { NEVER_TRUE, WAIT_REASONS, BLOCKING_REASONS, HUNT_REPORT } from '../data/hunt-report.js';
import { onScale, depthOf, STANCE_IDS } from '../session/danger-sections.js';
import { ABILITIES, abilitySkill, partyOnly } from '../data/abilities.js';
import { anySkill } from './death-explain.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
/* The END_ORDER reasons that mean a thing ran out (src/data/hunt-sessions.js), said beside the stacks that ran dry. */
const RAN_OUT = Object.freeze(['gold_out', 'heals_out', 'ammo_out', 'runes_out']);

/* The newest fall back of the report's: [name, HP permille, monster]. */
const lastFall = (falls) => { const f = falls[falls.length - 1]; return [f.name || '', f.pm, f.monster]; };

/**
 * The cause line's facts (see the header).
 * @param {ReturnType<typeof import('../session/report-sections.js').reportFrom>} rep
 * @param {{ hunt?: string|null, risk?: string|null, step?: number|null, from?: string|null, deaths?: object[], since?: number }} o  the ground, the Risk and step the hunt
 *   stood at, the Risk it was picked on (an open hunt's) and this hero's deaths in it
 */
export function depthFacts(rep, o = {}) {
  if (!onScale(o.hunt)) return null;
  const held = depthOf(o.hunt, o.step), deep = rep ? depthOf(o.hunt, rep.deep) : null;
  if (!held && !deep) return null;
  const all = rep && Array.isArray(rep.falls) ? rep.falls : [], falls = all.filter((x) => !(x.at <= o.since));   // `since`: the return card's, its own absence's
  return { risk: STANCE_IDS.includes(o.risk) ? o.risk : null, held: held ? held.depth : null, deep: deep ? deep.depth : null,
    of: Math.max(held ? held.of : 0, deep ? deep.of : 0), n: falls.length, last: falls.length ? lastFall(falls) : null, ...(settled(all, o) ? { after: true } : {}), ...ledgerFacts(rep, o.hunt, held ? held.depth : null, held ? o.step : null) };
}

/* Did a death settle this hunt's Risk (danger.js RISKS afterDeath)? A fall at no health, this hero's own death, or the open hunt's Risk off the one picked. */
const settled = (falls, o) => falls.some((x) => x.pm === 0) || (Array.isArray(o.deaths) && o.deaths.length > 0) || (!!o.from && o.from !== o.risk);

/* THE LEDGER'S FACTS (the header's `heal`, `took`, `sup`): shares in permille of the whole, the server's counters only. */
function ledgerFacts(rep, hunt, heldDepth = null, heldStep = null) {
  const permille = (n, all) => Math.round((n * 1000) / all);
  const heals = Object.entries((rep && rep.heal) || {}).filter(([, n]) => n > 0), healAll = heals.reduce((a, [, n]) => a + n, 0);
  /* a share that rounds to nothing is no row (QA pass 14: a hero kicked in the first minutes read "Maelis 0%" on a 12 h party card) */
  const heal = heals.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, HUNT_REPORT.ledgerShown).map(([src, n]) => [src, permille(n, healAll)]).filter((x) => /** @type {number} */ (x[1]) > 0);
  const took0 = ((rep && rep.took) || []).filter((x) => x[1] > 0), tookAll = took0.reduce((a, x) => a + x[1], 0);
  const took = took0.slice().sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([seat, n, name]) => [name || '', seat, permille(n, tookAll)]).filter((x) => x[2] > 0);
  /* A BUCKET SPANS MORE THAN ONE DEPTH OF A SHORT BAND, and its middle is not where the hunt was (QA pass 9: "Supplies/hr at Depth 2" on a hunt that never
     left Depth 1): the bucket the hunt stands in reads the step it stands at, any other its middle, never past the deepest step reached */
  const at = new Map(), top = rep && Number.isSafeInteger(rep.deep) ? rep.deep : Infinity;
  for (const [step, g, ms] of (rep && rep.sup) || []) {
    const here = heldStep !== null && heldStep >= step && heldStep < step + HUNT_REPORT.supStep, mid = step + Math.floor(HUNT_REPORT.supStep / 2);
    const d = depthOf(hunt, here ? heldStep : Math.max(step, Math.min(mid, top)));
    if (!d) continue;
    const x = at.get(d.depth) || [0, 0];
    at.set(d.depth, [x[0] + g, x[1] + ms]);
  }
  /* THE DEPTH THE HUNT STANDS AT IS ALWAYS ONE (QA pass 8: "Supplies/hr at Depth 2: 10" beside "Supplies/hr: 16" at Depth 12): it goes first
     whatever its time there, then the depths held longest */
  const sup = [...at.entries()].filter(([d, x]) => x[1] > 0 && (d === heldDepth || x[1] >= HUNT_REPORT.supMinMs))
    .sort((a, b) => Number(b[0] === heldDepth) - Number(a[0] === heldDepth) || b[1][1] - a[1][1] || a[0] - b[0]).slice(0, HUNT_REPORT.supShown)
    .sort((a, b) => a[0] - b[0]).map(([depth, [g, ms]]) => [depth, Math.round((g * 3600000) / ms)]);
  /* THE ATTACKS WITH A COUNTER the hunt met (src/data/foe-attacks.js), in the ground's Bestiary order, then a boss's own wind-ups: [attack, landed, countered or interrupted] */
  const met = (rep && rep.attacks) || {}, beat = (rep && rep.countered) || {};
  const attacks = [...Object.keys(FOE_ATTACK_SPELLS), ...Object.keys(MONSTER_SPELLS).filter((id) => !FOE_ATTACK_SPELLS[id])].filter((id) => met[id] > 0 || beat[id] > 0).map((id) => [id, Math.max(0, (met[id] || 0) - (beat[id] || 0)), beat[id] || 0]);
  return { heal, took, sup, ...(attacks.length ? { attacks } : {}) };
}

/* The reason a rule that never fired waited: a BLOCKING reason first (BLOCKING_REASONS, in its order), since it is reached only once the
   moment allowed the action (its target in reach, its gates open), so it is what kept the slot from ever firing (QA pass 6: Flame Volley's
   store runes under the gold reserve, its waits for a target between them); else the one it waited on most (a tie to the first in
   WAIT_REASONS); else its condition was never true. Each wait is counted once per change, so a count is not a duration. */
function whyNever(w) {
  if (!isObj(w)) return NEVER_TRUE;
  const blocked = BLOCKING_REASONS.find((why) => nat(w[why]) > 0);
  if (blocked) return blocked;
  let best = null;
  for (const why of WAIT_REASONS) if (nat(w[why]) > 0 && (best === null || w[why] > w[best])) best = why;
  return best || NEVER_TRUE;
}

/* WHAT KEPT A MOVE FROM EVER BEING TRIED, when the move's own row says so (QA pass 10 F14: Spring Tide, Magic 20 on a hero at 8, read "not enough
   mana"; a tank's Frost Slam, Party only on a lone hunt, "condition never met"). The engine asks a slot its mana before its Level, and never asks
   a party row with no party, so its counters say the one or nothing; the row's own rule, against the server's skills and party, is the reason:
   '' when neither holds it. A party row the counters say waited was asked, so it is theirs. */
function heldBack(uses, w, o) {
  const r = Object.prototype.hasOwnProperty.call(ABILITIES, uses) ? ABILITIES[uses] : null;
  if (!r) return '';
  if (r.unlock && o.skills && (o.skills[abilitySkill(r)] || { level: 1 }).level < r.unlock) return 'unlock';
  if (isObj(w)) return '';
  return o.party === false && partyOnly(r, o.role) ? 'party_only' : '';
}

/* A slot's share of the hero's damage (`d`) or healing (`h`) in permille, by what it uses; ['', -1] when it did neither. */
function shareOf(uses, dealt, healed) {
  const sum = (m) => Object.values(m || {}).reduce((n, x) => n + (nat(x) || 0), 0);
  if (nat(dealt[uses]) > 0) return ['d', Math.round((dealt[uses] * 1000) / Math.max(1, sum(dealt)))];
  if (nat(healed[uses]) > 0) return ['h', Math.round((healed[uses] * 1000) / Math.max(1, sum(healed)))];
  return ['', -1];
}

/* Skill XP with the Level XP: 1 the death took some, 2 a Blessing kept some; nothing when neither. */
const skillBits = (d) => { const n = (anySkill(d.xpLost) ? 1 : 0) + (anySkill(d.saved) ? 2 : 0); return n ? [n] : []; };

/**
 * The facts one summary keeps.
 * @param {ReturnType<typeof import('../session/report-sections.js').reportFrom>} rep  the session's report, or null
 * @param {{ deaths?: object[], reason?: string|null, enteredMs?: number|null, hunt?: string|null, risk?: string|null, from?: string|null, step?: number|null,
 *   skills?: object|null, party?: boolean|null, role?: string|null, since?: number }} o
 *   deaths: the death log's rows of this session (character-sections.js deathLogOf), reason: the session's end, enteredMs: its start,
 *   hunt / risk / step: the ground and the Risk and Danger step it stood at (depthFacts); skills / party / role: the server's skill levels,
 *   whether another hero shared the hunt and the hero's role (heldBack)
 * @returns {object|null}
 */
export function reportFacts(rep, o = {}) {
  if (!rep) return null;
  const start = Number.isFinite(o.enteredMs) ? o.enteredMs : null;
  const dry = Object.entries(rep.dry || {}).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 8)
    .map(([item, at]) => [item, start !== null ? Math.max(0, at - start) : -1]);
  /* the LEVEL XP the death took (the row's xpLost.level, the death card's number): the row's `xp` sums the skills' XP in too (QA pass 4). No
     Blessing only where the server said so (`saved` null with none used): a row that did not say is never "No Blessing active" (QA pass 11 B) */
  const deaths = (Array.isArray(o.deaths) ? o.deaths : []).slice(0, 2).map((d) => [(isObj(d.xpLost) && nat(d.xpLost.level)) || 0,
    isObj(d.saved) ? nat(d.saved.level) || 0 : 0, Math.max(nat(d.blessings) || 0, d.saved === null ? 0 : 1), ...skillBits(d)]);
  const rules = (rep.bar || []).map(([rule, uses, place]) => {
    const fired = nat(rep.fired[rule]) || 0;
    const [kind, sharePm] = shareOf(uses, rep.dealt || {}, rep.healed || {});
    return [rule, uses, place, fired, fired > 0 ? '' : heldBack(uses, rep.waits[rule], o) || whyNever(rep.waits[rule]), kind, sharePm];
  });
  const low = rep.low ? [rep.low.pm, rep.low.by, rep.low.blow] : null;
  /* THE PARTY'S DEATHS (QA pass 14: a leader's card read "Safe · Never under 25% health" on a hunt where Yeva died): the company's falls
     at no health, every hero credited them alike, by name; one makes the hunt's word Near death */
  const died = [...new Set((rep.falls || []).filter((x) => x.pm === 0).map((x) => x.name || ''))].slice(0, 4);
  return { word: died.length ? 'near' : riskWord(rep.low ? rep.low.pm : null, rep.close), low, close: rep.close, ...(died.length ? { died } : {}), dry,
    ranOut: RAN_OUT.includes(o.reason) ? o.reason : null, deaths, rules, depth: depthFacts(rep, o),
    ...(rep.imb && Object.keys(rep.imb).length ? { imb: Object.entries(rep.imb).slice(0, 6) } : {}),
    ...(o.reason === 'fell_back' && rep.falls && rep.falls.length ? { fell: lastFall(rep.falls) } : {}) };
}

/**
 * THE CHANGE LINE'S FACTS: `cur` and `prev` are two summaries' report facts on the same ground, `prev` the hunt before. The first slot
 * of `cur` (in bar order) whose rule `prev` did not play is the change; its share now, and the share the same thing had then.
 * @returns {{ place: number, uses: string, kind: string, nowPm: number, wasPm: number }|null}
 */
export function changedSlot(cur, prev) {
  if (!cur || !prev || !Array.isArray(cur.rules) || !Array.isArray(prev.rules) || !prev.rules.length) return null;
  const old = new Set(prev.rules.map((r) => r[0]));
  const c = cur.rules.slice().sort((a, b) => a[2] - b[2]).find((r) => !old.has(r[0]));
  if (!c) return null;
  const then = prev.rules.find((r) => r[1] === c[1] && r[5] === c[5]);
  return { place: c[2], uses: c[1], kind: c[5], nowPm: c[6], wasPm: then ? then[6] : -1 };
}
