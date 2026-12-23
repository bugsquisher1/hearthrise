// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-iron/plan.js — WHAT THE NEW TRAINING WINDOW SHOWS, READ AND WORKED OUT ONCE A PAINT (?ui=iron).
//
// trainingView reads the hero's `training`, `skills`, `state` and `hunt` sections and hands every part of the window one object. The figures ahead
// are src/core/training-forecast.js from the server's own quote (its rate, its fee, the item time it holds, its longest session): display
// only, no gate or intent reads them. A running session is walked from the instant its XP was saved, so the wait since then is counted
// once. What the walks answered is kept while nothing they read has changed.
// ════════════════════════════════════════════════════════════════════════
import { quoteFor, gearFor, runForMs } from '../../../session/training-sections.js';
import { goldOf, skillsOf, nameOf } from '../../../session/item-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { TRAINING_RULES, TRAINING_GEAR } from '../../../data/training.js';
import { trainingForecast, msToNextLevel } from '../../../core/training-forecast.js';
import { skillPicked, wherePicked, opensAt, blockOf, serverNow } from '../training.js';

export const HOUR = TRAINING_RULES.hourMs;
/** The hours the tiles stand for, and how long the line under them runs. */
export const TILES = Object.freeze([1, 4, 8, 12]);
/** What stands for a session nothing ends: its figures after a day. */
export const OPEN_HOURS = 24;
const NONE = Object.freeze({ hours: null, level: null, reserve: null });

/** What only this drawing keeps: the limits picked (null: the place's own), the open list, the item size, the short screen's tab. */
export const viewOf = (sc) => sc.view || (sc.view = { stop: null, open: null, wing: 'items', size: TRAINING_GEAR.hours[0] });

/** The limits this session starts with: the ones picked, else twelve hours and the server's Gold Reserve where gold is spent and none where it isn't. None while the server takes none. Pure. */
export function stopOf(tr, view, where, skill) {
  if (!tr.limits) return NONE;
  /* a level the hero has reached since it was picked is no limit any more: the server takes only one ahead */
  const q = quoteFor(tr, skill), past = !!(view.stop && q && q.level !== null && view.stop.level !== null && view.stop.level <= q.level);
  if (view.stop) return { ...view.stop, level: past ? null : view.stop.level, reserve: where === 'house' ? null : view.stop.reserve };
  return where === 'yard' ? { ...NONE, hours: TRAINING_RULES.maxHours, reserve: q && q.reserve > 0 ? q.reserve : null } : NONE;
}

/* the walks of the last few paints: the same question has the same answer */
const KEPT = new Map();
function kept(key, make) {
  if (KEPT.has(key)) return KEPT.get(key);
  if (KEPT.size > 60) KEPT.clear();
  const v = make();
  KEPT.set(key, v);
  return v;
}
const walk = (o) => kept(JSON.stringify(o), () => trainingForecast(o));
const toNext = (o) => kept('next' + JSON.stringify(o), () => msToNextLevel(o));

/** Everything the window shows of hero `cs`. */
export function trainingView(cs, tr, sc) {
  const view = viewOf(sc), run = tr.run, skill = run ? run.skill : skillPicked(sc, tr), where = run ? run.where : wherePicked(sc, tr, skill);
  const q = quoteFor(tr, skill), all = skillsOf(cs) || {}, xp = all[skill] ? all[skill].xp : null, purse = goldOf(cs), home = where === 'house', now = serverNow(cs);
  const g = gearFor(tr, skill), on = !!(tr.shop && tr.shop.on), pm = (tr.rate && tr.rate.boostPm) || TRAINING_GEAR.boostPermille;
  const p = { cs, tr, sc, view, run, skill, where, home, q, purse, now, g, on, pm, levels: all, name: nameOf(cs) || '', stop: run ? run.stop || NONE : stopOf(tr, view, where, skill), locked: run ? 0 : opensAt(tr),
    block: run ? null : blockOf(cs, tr, skill, where), forecast: null };
  if (!q || !(q.xpH > 0) || !Number.isSafeInteger(xp) || !Number.isSafeInteger(purse)) return p;
  /* the quote's rate is the item's while its item time runs, and says so */
  const xpH = q.item ? Math.round(q.xpH * 1000 / pm) : q.xpH;
  const held = g && g.on && on ? g.bankedMs + g.bag.reduce((n, h) => n + h.hours * h.qty * HOUR, 0) : 0, boostMs = !q.item ? 0 : run ? run.boostMs : held;
  /** @type {Record<string, any>} */
  const base = { skill, xp, xpH, boostPm: pm, boostMs, purse, fee: !home, maxHours: tr.maxHours };
  let age = 0;
  if (run) {
    const h = huntOf(cs), saved = h && !h.ended && h.poseAtMs !== null && h.poseAtMs >= run.since ? Math.min(h.poseAtMs, now) : now;
    /* to ten seconds: the window is painted four times in one, and a figure in minutes needs no finer */
    age = Math.floor((now - saved) / 10000) * 10000;
    base.goneMs = Math.max(0, saved - run.since);
    const hours = h && h.hoursLimit > 0 ? h.hoursLimit : Math.floor(base.goneMs / HOUR) + 1;
    base.paidMs = home ? 0 : Math.max(0, hours * HOUR - base.goneMs);
  }
  const from = (stop, at = [], more = {}) => walk({ ...base, stop, at: [age, ...at.map((ms) => ms + age)], ...more });
  const whole = from(p.stop), open = !whole.end.length, tiles = from(p.stop, TILES.map((n) => n * HOUR), { capMs: age + TILES[TILES.length - 1] * HOUR });
  const start = whole.at[0];
  p.forecast = Object.freeze({
    xpH, boostMs: start.boostMs, now: start, open, end: whole.end, last: open ? from(p.stop, [OPEN_HOURS * HOUR]).at[1] : whole.last, age, tiles: tiles.at.slice(1), ups: whole.ups.map((u) => ({ ms: u.ms - age, level: u.level })).filter((u) => u.ms > 0),
    /* how far the stick's brass goes: to where this session ends, by gold or by a limit */
    reach: open ? null : whole.last, reachEnd: whole.end,
    nextMs: less(toNext({ skill, xp, xpH, boostPm: pm, boostMs }), age), plainMs: toNext({ skill, xp, xpH }), itemMs: toNext({ skill, xp, xpH: xpH * pm / 1000 }),
    /* one limit by itself: ms from now, or null when it is past what is walked */
    alone(k) { const r = from({ ...NONE, [k]: p.stop[k] }, [], k === 'reserve' ? { maxHours: null } : { maxHours: null, fee: false }); return r.end.length ? r.last.ms - age : null; },
  });
  return p;
}
const less = (ms, age) => (ms === null ? null : Math.max(0, ms - age));

/** How long the running session has trained, ms. */
export const trainedMs = (p) => (p.run ? runForMs(p.run, p.now) : 0);
