// ============================================================
// src/core/training-forecast.js — WHAT A TRAINING SESSION COMES TO, WORKED OUT AHEAD (display only)
//
// The Training window's Expected Results and Hour by Hour (src/shell/windows/training-iron.js; the owner's approved window,
// 2026-12-22). Nothing reads it to gate, price or spend: the server charges each hour, pays the XP and ends the session itself.
//
// It walks a session as the server plays one, from one stop to the next, in whole ms:
//   THE PAY    src/core/hunt/training.js trainingTick: the skill's rate by settled time, `boostPm` permille of it while item time lasts, to
//              the 100 ms (an item that runs out in the middle of an hour is counted to the tick; a level is reached on a tick)
//   THE FEE    at the first instant of each hour, src/data/training.js trainingFee at the level the skill has THERE; an hour paid for is paid
//   THE ENDS   asked at each instant, before a fee: `max` the longest session, `hours` its Duration, `level` its Target Level, and at an
//              hour's first instant `reserve` (the fee would leave less than the Gold Reserve) or `gold` (the purse can't pay it). Every
//              condition met at the same instant is named, in that order.
// The rate and the current fee are the caller's (the server's quote); only a later hour's fee and the level curve are the rows both sides read.
// tests/training-forecast.mjs plays it against trainingTick and the server's hour, tick by tick.
//
// PURE ESM. No DOM, no clock, no Math.random.
// ============================================================
import { TRAINING_RULES, trainingFee } from '../data/training.js';
import { skillLevelFromXp, skillXpForLevel } from './xp.js';

const HOUR = TRAINING_RULES.hourMs;
/* one combat step (hunt-tuning.js tickMs): the engine pays by whole steps of it */
const STEP = 100;
/** How far ahead a session with no end in sight is walked. */
export const FORECAST_HOURS = 2000;

const some = (v) => Number.isSafeInteger(v) && v > 0;

/**
 * @param {object} o
 * @param {string} o.skill      the trained skill
 * @param {number} o.xp         its XP where the walk starts
 * @param {number} o.xpH        its XP an hour with no item (the server's quote)
 * @param {number} [o.boostPm]  the item's rate, permille of that
 * @param {number} [o.boostMs]  item time held: the open item's and the sealed ones that open by themselves
 * @param {number} o.purse      gold where the walk starts
 * @param {boolean} [o.fee]     whether an hour is charged (the yard; not the home dummy)
 * @param {number} [o.goneMs]   how long the session has run already
 * @param {number} [o.paidMs]   what is left of the hours already paid for
 * @param {number|null} [o.maxHours]  the longest session, null for none
 * @param {{hours?:number|null, level?:number|null, reserve?:number|null}} [o.stop]
 * @param {number[]} [o.at]     the instants to report, ms from the start of the walk
 * @param {number} [o.capMs]    where to stop walking
 * @returns {{ at: object[], last: object, ups: {ms:number, level:number}[], end: string[] }}  `end` is empty when nothing ended it by capMs.
 *   A point: { ms, level, pct (of the way to the next, 0 to 1), gained, spent, left, boostMs, fee (the next hour's), unusedMs (paid, not trained) }
 */
export function trainingForecast(o) {
  const { skill, xp, xpH, purse } = o, pm = o.boostPm || 1000, fee = o.fee !== false, stop = o.stop || {}, gone = o.goneMs || 0, paid = o.paidMs || 0;
  const cap = o.capMs === undefined ? FORECAST_HOURS * HOUR : o.capMs, marks = [...new Set(o.at || [])].sort((a, b) => a - b), seen = new Map();
  const longest = some(o.maxHours) ? o.maxHours * HOUR : Infinity, timed = some(stop.hours) ? stop.hours * HOUR : Infinity;
  /* `won`: XP gained so far, in 1/HOUR of a point, so a whole number of ms at a whole rate stays a whole number */
  let ms = 0, won = 0, spent = 0, boost = Math.floor((o.boostMs || 0) / STEP) * STEP, level = skillLevelFromXp(skill, xp);
  const ups = [], end = [];
  const nextAt = () => { const x = skillXpForLevel(skill, level + 1); return x > skillXpForLevel(skill, level) ? x : Infinity; };
  let next = nextAt();
  const edge = () => ms >= paid && (ms - paid) % HOUR === 0;
  const point = () => {
    const from = skillXpForLevel(skill, level), have = xp + won / HOUR;
    return Object.freeze({ ms, level, pct: next === Infinity ? 1 : Math.max(0, Math.min(1, (have - from) / (next - from))), gained: Math.floor(won / HOUR), spent, left: purse - spent,
      boostMs: boost, fee: fee ? trainingFee(level) : 0, unusedMs: !fee || edge() ? 0 : ms < paid ? paid - ms : HOUR - ((ms - paid) % HOUR) });
  };
  for (;;) {
    if (marks.includes(ms)) seen.set(ms, point());
    if (ms + gone >= Math.min(longest, timed)) end.push(timed <= longest ? 'hours' : 'max');   // a Duration as long as the longest session is the Duration
    if (some(stop.level) && level >= stop.level) end.push('level');
    if (fee && edge()) {
      const f = trainingFee(level);
      if (purse - spent < f) end.push('gold');
      else if (some(stop.reserve) && purse - spent - f < stop.reserve) end.push('reserve');
      if (!end.length) spent += f;
    }
    if (end.length || ms >= cap) break;
    const rate = xpH * (boost > 0 ? pm : 1000) / 1000;
    /* to the next thing that changes: the hour, the item running out, a level (on the step it is reached), a mark, an end */
    const toHour = !fee ? HOUR : ms < paid ? paid - ms : HOUR - ((ms - paid) % HOUR);
    const up = rate > 0 && next !== Infinity ? Math.ceil((gone + ms + ((next - xp) * HOUR - won) / rate) / STEP) * STEP - gone - ms : Infinity;
    const mark = marks.find((m) => m > ms);
    const d = Math.min(toHour, boost > 0 ? boost : Infinity, Math.max(1, up), mark === undefined ? Infinity : mark - ms, longest - gone - ms, timed - gone - ms, cap - ms);
    ms += d;
    won += rate * d;
    if (boost > 0) boost -= d;
    if (d >= up) while (xp * HOUR + won >= next * HOUR) { level += 1; next = nextAt(); ups.push(Object.freeze({ ms, level })); }
  }
  const last = point();
  return { at: (o.at || []).map((m) => seen.get(m) || last), last, ups, end };
}

/** How long training `skill` takes from `xp` to its next level at `xpH`, `boostMs` of it at the item's rate; null at the top of the curve. */
export function msToNextLevel({ skill, xp, xpH, boostPm = 1000, boostMs = 0 }) {
  const level = skillLevelFromXp(skill, xp), f = trainingForecast({ skill, xp, xpH, boostPm, boostMs, purse: 0, fee: false, stop: { level: level + 1 }, capMs: FORECAST_HOURS * 10 * HOUR });
  return f.end.length ? f.last.ms : null;
}
