// ════════════════════════════════════════════════════════════════════════
// src/core/gold-estimate.js — WHAT AN HOUR OF A GROUND PAYS THIS COMPANY: ITS LEVEL XP, ITS GOLD BEFORE SUPPLIES, AND THE ONE MEASURE EVERY
//   RECOMMENDATION PICKS BY (the designer, lane/qa12-advice, 2026-12-03; docs/design/redesign/12-targets.md 22.5, RC-1 to RC-4).
//
// THE QUESTION. A player asks "where does my company earn most, now": on its own bar, at its Level, from the depth it opens at. The answer is measured
// play (src/data/ground-pay.js), never a formula and never a veteran's hour.
//
//   payPm(hunt, c)      { xp, gold, net, sure, costSure } permille of a reference hour, or null where nothing was measured. `c`:
//                         level  the company's lowest Level           size   its heroes
//                         role   a lone hero's role                   own    how many of its heroes play moves past their role's given ones
//                         open   the step the hunt would open at (the server's: hr_danger_freeze's own start)
//   estimate(hunt, c)   { open, pay, xp, gold, cost }: cost the store's bill an hour a head (gold less net), left out where it is not `costSure`; xp and gold null where it is not `sure`; xp from the hero's own Level XP
//                         `c.xp` (else the start of `c.me`, else of the company's Level), climbing through the hour (levelXpIn), and gold an hour a head, two figures
//                         each, from where it opens; pay the pick's number, permille (half Level XP over the hours table, half gold after the store over
//                         the wage), over its next two hours: the one from where it opens, then the one from its own hold
//
// THE READ, whole integers throughout so the SQL twin (hr_ground_pay, tools/gen-gold-estimate.mjs) reaches the same number:
//   the shape   a lone hero its role's rows, two the pair's, four the four's, three the mean of the two
//   the Level   straight between two measured Levels; under the ground's floor or past the last measured Level, null (say nothing)
//   the depth   straight between a company that opens at the floor and one that opens at its own hold (the row's last number), held at both ends
//   the bar     a bar somebody built stands somewhere between the given one and a recorded player's (GROUND_PAY_OWN, what that one adds), so `own` heroes of
//               `size` on bars of their own are told the middle, and it is `sure` only where the middle is within 25% of both ends: past that no number is
//               honest for a bar nobody measured, and none is shown (the pick still reads the middle)
//   the bill    `costSure` is asked on its own, of the bill and of what is left after it: both middles within a quarter of both ends, or neither is shown
//
// PURE ESM, dual-runtime. No clock, no randomness. The client never runs this: it renders the server's `gold_estimate` section.
// ════════════════════════════════════════════════════════════════════════
import { wage, levelStep } from './wage.js';
import { charXpForLevel, charLevelFromXp } from './xp.js';
import { hoursForLevel, lateXpOf } from './hunt/danger.js';
import { DANGER_GROUNDS, openStepOf } from '../data/danger.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { GROUND_PAY, GROUND_PAY_OWN } from '../data/ground-pay.js';

const own = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const lerp = (a, b, n, d) => a + Math.trunc(((b - a) * n) / d);

/** The measured shapes a company reads: [shape] or, for three heroes, the pair's and the four's (their mean). */
export const shapesOf = (size, role) => (size >= 4 ? ['four'] : size === 3 ? ['pair', 'four'] : size === 2 ? ['pair'] : [role]);

/* rows [[Level, v1 .. vn]] read straight between two Levels: the reader of value k */
function between(rows, level) {
  let i = 0;
  while (i < rows.length - 1 && rows[i + 1][0] <= level) i++;
  const a = rows[i], b = rows[Math.min(i + 1, rows.length - 1)], n = Math.max(0, level - a[0]), d = Math.max(1, b[0] - a[0]);
  return (k) => lerp(a[k], b[k], n, d);
}
/* a middle read between `v` and `v + more` stands within a quarter of both */
const nearBoth = (v, more) => 2 * Math.abs(more) <= Math.min(Math.abs(v), Math.abs(v + more));
/* one shape's [xp, gold, net, sure, costSure] permille, or null */
function shapePay(hunt, shape, c) {
  const rows = own(GROUND_PAY, hunt) && own(GROUND_PAY[hunt], shape) ? GROUND_PAY[hunt][shape] : null;
  const floor = HUNT_INDEX[hunt] ? HUNT_INDEX[hunt].band[0] : null;
  if (!rows || floor === null || c.level < floor || c.level > rows[rows.length - 1][0]) return null;
  const at = between(rows, c.level), mine = between(GROUND_PAY_OWN[hunt][shape], c.level);
  const from = openStepOf(DANGER_GROUNDS[hunt]), span = Math.max(1, at(7) - from), deep = Math.min(span, Math.max(0, c.open - from));
  const base = [], adds = [];
  let sure = true;
  const out = [0, 1, 2].map((k) => {
    const v = lerp(at(1 + k), at(4 + k), deep, span), more = Math.trunc((lerp(mine(1 + k), mine(4 + k), deep, span) * c.own) / c.size);
    if (k < 2 && !(5 * more <= 2 * v && -4 * more <= v)) sure = false;
    base.push(v); adds.push(more);
    return v + Math.trunc(more / 2);
  });
  return [...out, sure, sure && nearBoth(base[2], adds[2]) && nearBoth(base[1] - base[2], adds[1] - adds[2])];
}

/** What `hunt` pays company `c`, permille of a reference hour: { xp, gold, net, sure, costSure }, or null. Pure. */
export function payPm(hunt, c) {
  const got = shapesOf(c.size, c.role).map((s) => shapePay(hunt, s, c));
  if (!got.length || got.some((x) => !x)) return null;
  const [xp, gold, net] = [0, 1, 2].map((k) => Math.trunc(got.reduce((t, x) => t + x[k], 0) / got.length));
  return { xp, gold, net, sure: got.every((x) => x[3]), costSure: got.every((x) => x[4]) };
}

/** Whole `g` to two significant figures, halves up. */
export function roundAbout(g) {
  if (!(g >= 100)) return Math.max(0, Math.floor(g));
  let h = 1;
  while (g >= h * 100) h *= 10;
  return Math.floor((g + h / 2) / h) * h;
}

/** THE LEVEL XP AN HOUR PAYS A HERO THAT CLIMBS THROUGH IT (claude/project-thread-fshsik, 2026-12-22): from `xp`, the hours table walked for `pm` permille of an
    hour, each Level at its own rate. A kill pays the table of the Level it lands on, and the table falls by two thirds from Level 5 to 9, all inside a
    new company's first hour on the Sewer: read at the Level it started on, that hour was told about 100,000 and paid 63,000 to 64,000. Pure. */
export function levelXpIn(xp, pm) {
  let left = pm / 1000, at = xp, level = charLevelFromXp(xp);
  for (;;) {
    const from = charXpForLevel(level), next = charXpForLevel(level + 1), hours = hoursForLevel(level) / lateXpOf(level), rest = (hours * (next - at)) / (next - from);
    if (left <= rest) return Math.floor(at - xp + (left * (next - from)) / hours + 1e-6);
    left -= rest; at = next; level += 1;
  }
}

/* a step past every hold: the row's own */
const PAST_HOLD = 4000;
/** The Hunts window's numbers for `hunt` and company `c`, or null. Pure. */
export function estimate(hunt, c) {
  const p = payPm(hunt, c);
  if (!p) return null;
  const me = Number.isInteger(c.me) ? c.me : c.level, h = payPm(hunt, { ...c, open: PAST_HOLD });
  return { open: c.open, pay: Math.trunc((p.xp + p.net + h.xp + h.net) / 4), xp: !p.sure ? null : roundAbout(levelXpIn(Number.isInteger(c.xp) ? c.xp : charXpForLevel(me), p.xp)),
    gold: !p.sure ? null : roundAbout(Math.floor((wage(levelStep(c.level)) * p.gold) / 1000)),
    ...(p.costSure ? { cost: roundAbout(Math.floor((wage(levelStep(c.level)) * (p.gold - p.net)) / 1000)) } : {}) };
}
