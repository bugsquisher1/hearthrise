// ════════════════════════════════════════════════════════════════════════
// src/core/imbue.js — IMBUEMENTS' RULES: life, the apply fee, the recipe, and the ledger rows a worn set writes (systems, lane/flame-temper-build,
// 2026-11-22; the worn set, its steps and its rows by the game designer, lane/tp-im-steps, 2026-11-26; docs/design/redesign/21-flame-temper-
// imbue-loot.md section 3, rulings D-1, D-11 and D-12; the rows are src/data/imbue-rules.js).
//
// THE SERVER OWNS THE TIMER. hero_worn_imbue (user, hero slot, equip slot, imbue, band, quality, ms_left) is written by hr_imbue_apply and
// counted down by the settle's hunted milliseconds only (never in town). The browser shows ms_left; it never runs a clock on it.
// THE WORN SET the fight reads is the hero's `wornImbues` ([{ id, band, msLeft }], hr_worn_imbues_of through hr_hunt_instance_read,
// 1077-worn-imbues.sql): wornImbuesOf keeps one a kind and turns msLeft into the instant it runs out, imbuesAt drops it there, and
// wearsImbue refuses one past wearAhead. So a forged list never stacks, and a run-out lands at one instant on both doors.
// THE ROW IT PLAYS BY is imbueRuleOf(id) (src/data/imbue-rules.js): its own, or for a retired imbuement its heir's.
// THE LEDGER ROWS (imbueRows), at most one a worn imbuement, only on the side it works on (`raises`), in the consumable slice:
//   its condition holds   { steps: stepsForPm of its size, room: IMBUE.steps, key }   its whole size, counted over its room (21 D-17)
//   it does not           { steps: IMBUE.steps, key, holds: false }                   it keeps its room, so a meal reads the same on every blow
//   no condition (Might)  { steps, key }                                              a plain gain inside the slice's cap, beside a meal
// THE HELMET'S THREE write no row: a Leech pays back what a blow took (leechOf, leechPay; src/core/hunt/imbue-leech.js), Full Belly raises
// what food and drinks restore (bellyPm; hunt/amount.js supplyOn), Thrift lets a share of the shots and runes cost nothing (thriftPm,
// thriftOn: a count carried on the hero, no dice, so a hunt cut into any windows spends the same supplies).
//
// PURE ESM, dual-runtime. No DOM, no clock, no Math.random.
// ════════════════════════════════════════════════════════════════════════
import { IMBUE, IMBUE_RULES, IMBUE_SLOTS, ESSENCE, imbueBandOf, imbueItemOf, imbueMade, imbueRuleOf } from '../data/imbue-rules.js';
import { GEAR_STEPS, DANGER } from '../data/danger.js';
import { wagePrice, powSquare } from '../data/wage.js';

const HOUR_MS = 3600000;
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const whole = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

/** The hunted milliseconds an imbuement of `quality` lasts: hours x (1 + lifeRungPm x rung) (plain 20 h, fine 25 h, master 30 h, D-7). 0 for no quality. */
export function lifeMs(quality) {
  const rung = IMBUE.qualities.indexOf(quality);
  return rung < 0 ? 0 : (IMBUE.hours * HOUR_MS * (1000 + IMBUE.lifeRungPm * rung)) / 1000;
}

/** The equip slot an imbuement sits in (its kind's), or null for no such imbuement. */
export const imbueSlotOf = (id) => (own(IMBUE_RULES, id) ? IMBUE_SLOTS[IMBUE_RULES[id].kind] : null);

/** THE APPLY FEE (hr_imbue_fee's twin), whole gold: 0 since 2026-12-23 (IMBUE.feeHoursPm). Were it priced, feeHoursPm of wage at the
    imbuement's band, no ramp (21 D-19). */
export const applyFee = (band) => wagePrice(IMBUE.feeHoursPm, Math.max(1, Math.floor(Number(band) || 1)));

/** THE RECIPE an Artificing hero makes: { item, band, inputs: { item: count }, remains, workPm }, or null for no such row and for a retired one.
    `inputs` holds the parts and the Magic Essence; `remains` is a count of the band's Remains (the job slice names its face). */
export function imbueRecipe(id) {
  if (!imbueMade(id)) return null;
  const r = IMBUE_RULES[id];
  return { item: imbueItemOf(id), band: imbueBandOf(id), inputs: { ...r.parts, [ESSENCE]: IMBUE.essence[r.tier - 1] }, remains: IMBUE.remains, workPm: IMBUE.workPm };
}

/** May a hero of Level `heroLevel` wear an imbuement of `band` (hr_imbue_wearable's twin): at most wearAhead over it. */
export function wearsImbue(band, heroLevel) {
  const b = whole(band), L = whole(heroLevel);
  return b > 0 && L > 0 && b <= L + GEAR_STEPS.wearAhead;
}

/** THE STEPS THAT MAKE A SIZE, to the fraction: the n with (1 + powerStep)^n = 1 + pm / 1000 (a blow raised), or, `cut`, = 1 / (1 - pm / 1000)
    (a blow taken). Whole steps, then the straight line amount.js ratioAt reads between two of them, so the blow lands the card's percent.
    Multiplications and divisions only, so the browser and the edge agree. */
const STEPS = new Map();
export function stepsForPm(pm, cut = false) {
  const key = (cut ? 'c' : 'u') + pm, hit = STEPS.get(key);
  if (hit !== undefined) return hit;
  const mult = cut ? 1000 / (1000 - pm) : 1 + pm / 1000, S = 1 + DANGER.powerStep;
  let n = 0;
  if (!(mult >= 1)) return 0;
  while (powSquare(S, n + 1) <= mult && n < IMBUE.fireMax) n++;
  const steps = Math.min(IMBUE.fireMax, n + (mult / powSquare(S, n) - 1) / DANGER.powerStep);
  STEPS.set(key, steps);
  return steps;
}

/** THE WORN SET AS THE FIGHT PLAYS IT, from the server's list [{ id, band, msLeft }] read at `fromMs` (the hero's settled_to): an unknown
    id, a band no whole number, a spent one and a second of one kind are dropped. Frozen [{ id, band, kind, untilMs }], or null with none.
    untilMs = fromMs + msLeft: the timer takes each settled ms off ms_left, so it is ONE instant however the windows are cut (null with no
    fromMs: a Lab hero, it lasts the span). An entry with its own untilMs keeps it (the engine re-reads its output); no msLeft rides on,
    so a peer's frozen row (member.js frozenKey) holds still from window to window. */
export function wornImbuesOf(list, fromMs) {
  if (!Array.isArray(list) || !list.length) return null;
  const from = Number.isSafeInteger(fromMs) ? fromMs : null;
  const byKind = new Map();
  for (const x of list) {
    const id = x && x.id;
    if (!own(IMBUE_RULES, id) || !whole(x.band)) continue;
    const untilMs = own(x, 'untilMs') ? (Number.isSafeInteger(x.untilMs) ? x.untilMs : null)
      : whole(x.msLeft) ? (from === null ? null : from + whole(x.msLeft)) : undefined;
    if (untilMs === undefined) continue;
    const kind = IMBUE_RULES[id].kind;
    if (!byKind.has(kind)) byKind.set(kind, Object.freeze({ id, band: whole(x.band), kind, untilMs }));
  }
  return byKind.size ? Object.freeze([...byKind.values()]) : null;
}

/** The worn set standing at boundary `atMs` (combat-sim.js syncUnit): less each one whose untilMs is at or before it (the timer deletes
    that row in the window holding the instant). Null with none; the whole set when atMs is no number. */
export function imbuesAt(worn, atMs) {
  const set = wornImbuesOf(worn);
  if (!set || !Number.isFinite(atMs)) return set;
  const left = set.filter((w) => w.untilMs === null || w.untilMs > atMs);
  return left.length === set.length ? set : left.length ? Object.freeze(left) : null;
}

/** Does `rule`'s condition hold on this blow: the monster struck is of its family, or the blow taken is of its element (`physical`: of none)?
    True for a rule with no condition. ctx: { family, element }. */
export function imbueHolds(rule, ctx) {
  const w = rule.when;
  if (!w) return true;
  if (w.metric === 'target_family') return !!ctx && ctx.family === w.eq;
  return !!ctx && (w.eq === 'physical' ? !ctx.element || ctx.element === 'physical' : ctx.element === w.eq);
}

/** The worn imbuements a hero of Level `heroLevel` plays, each [worn entry, the row it plays by]: one past wearAhead plays nothing. */
export const playedImbues = (worn, heroLevel) => (Array.isArray(worn) ? worn : []).filter((w) => w && imbueRuleOf(w.id) && wearsImbue(w.band, heroLevel)).map((w) => [w, imbueRuleOf(w.id)]);

/**
 * THE LEDGER ROWS a worn set writes on one blow in `channel` ('offense', 'defense'; any other writes none), for a hero of Level `heroLevel`.
 * `ctx`: { family (the class of the monster struck), element (the blow's element id, null for none) }. The header's three shapes.
 */
export function imbueRows(worn, channel, ctx, heroLevel) {
  const out = [];
  for (const [, r] of playedImbues(worn, heroLevel)) {
    if (r.raises !== channel || (channel !== 'offense' && channel !== 'defense')) continue;
    const steps = stepsForPm(r.pm, channel === 'defense');
    if (!r.when) out.push({ slice: 'consumable', raises: channel, steps, key: r.key });
    else if (imbueHolds(r, ctx)) out.push({ slice: 'consumable', raises: channel, steps, room: IMBUE.steps, key: r.key });
    else out.push({ slice: 'consumable', raises: channel, steps: IMBUE.steps, key: r.key, holds: false });
  }
  return out;
}

/* the size of the one worn imbuement that raises `what` (one a kind is worn), with its id, or null */
const helmOf = (worn, heroLevel, what) => { const x = playedImbues(worn, heroLevel).find(([, r]) => r.raises === what); return x ? { id: x[0].id, pm: x[1].pm } : null; };

/** FULL BELLY: what food and drinks restore more, permille; 0 with none. */
export const bellyPm = (worn, heroLevel) => { const x = helmOf(worn, heroLevel, 'food'); return x ? x.pm : 0; };
/** THRIFT: the share of arrows, bolts and runes that cost nothing, permille; 0 with none. */
export const thriftPm = (worn, heroLevel) => { const x = helmOf(worn, heroLevel, 'supply'); return x ? x.pm : 0; };
/** THRIFT ON ONE USE of `n` units, `carry` thousandths of a unit saved before: { free (whole units that cost nothing), carry (0 to 999) }. */
export function thriftOn(n, pm, carry) {
  const milli = whole(n) * whole(pm) + Math.min(999, whole(carry)), free = Math.min(whole(n), Math.floor(milli / 1000));
  return { free, carry: milli - free * 1000 };
}

/** THE LEECH a worn set plays: { id, of ('hp' | 'mana'), pm }, or null. One a kind is worn (wornImbuesOf), so there is one. */
export function leechOf(worn, heroLevel) {
  const x = playedImbues(worn, heroLevel).find(([, r]) => r.leech);
  return x ? { id: x[0].id, of: x[1].leech.of, pm: x[1].leech.pm } : null;
}

/** ONE BLOW'S LEECH (21 D-18): the whole HP (or mana) back from a blow that took `took`, at `pm` permille, with `carry` thousandths
    left from the blows before: back = floor((took x pm + carry) / 1000), and the remainder carried on (0 to 999). Integers only. */
export function leechPay(took, pm, carry) {
  const t = whole(took), p = whole(pm), c = Math.min(999, whole(carry));
  const milli = t * p + c;
  return { back: Math.floor(milli / 1000), carry: milli % 1000 };
}
