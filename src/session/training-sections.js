// ════════════════════════════════════════════════════════════════════════
// src/session/training-sections.js — COMBAT TRAINING AS THE SERVER STATES IT, FOR ONE HERO.
//
// PURE. Reads the envelope's `training` section (the designer's board section "2026-11-13 Combat training spec"; the
// server half is lane/c-combat-training). The section's shape is this lane's reading of the spec, to be matched to the
// server's when its migration lands:
//   null / absent   the server does not offer training to this hero: the Training window is hidden and the yard opens Hunts
//   { skills: ['melee', ...],                         the skills the yard trains
//     max_hours,                                       a session ends `hours` after this many, null for no longest session
//     limits,                                          true while a start takes a `stop`: the hours, the level or the gold kept that end it first
//     quotes: [{ skill, level, fee_h, xp_h, item, hours_to_next }],   the yard's price and pace for each skill at the hero's level: xp_h its
//                                                       own rate (1201: Defense 15%), the item's while `item` (that skill's item time runs)
//     run: { skill, where, since, fee_h, paid, stop } | null,     the session now (a hunt on the `training_yard` ground)
//     last_stop: { reason, skill, at, session, xp, paid, level, from } | null,   the last ended session and what it came to
//     dummy: { needs, has_home, owned: [skill], ladder: [gold], next_price, busy },   the account's house dummy
//     rate: { xp_h, xp_h_item, boost_pm, min_level, level },          THE FIXED RATE (2027-04-23-training-gear.sql, Tyler 2026-11-14)
//     gear: [{ skill, banked_ms, on, bag: [{ item, hours, bound, qty }], stored: [...] }],   the hero's training items, a skill each
//     offers: [{ item, skill, hours, price }],                         the Arms Master's gold rows
//     shop: { on, today, max } }                                        the items' switch for this account and its day's buys
//   (a run also says boosted and boost_ms: its skill's item time).
// Every envelope replaces it, and nothing here holds a number of its own (CLAUDE.md §6). The one thing drawn between
// two answers is the running clock: the server's `since` against the server's clock as the session measures it.
// ════════════════════════════════════════════════════════════════════════
import { trainingOf as trainingHuntOf, trainingFee, TRAINING_RULES } from '../data/training.js';
import { SKILLS_DEF } from '../data/skills.js';
import { skillLevelFromXp, skillXpForLevel } from '../core/xp.js';
import { t } from '../data/player-text.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * What a training hunt does, in words: { doing: "Training Melee", at: "at the Training Yard" | "on your dummy at home" }, or null
 * for any other hunt. One phrase for the hero's tab line (party-sections.js assignmentOf) and the hunt bar (src/shell/training-now.js).
 */
export function trainingPhrase(huntId) {
  const tr = typeof huntId === 'string' ? trainingHuntOf(huntId) : null;
  if (!tr) return null;
  const skill = (SKILLS_DEF[tr.skill] && SKILLS_DEF[tr.skill].name) || tr.skill;
  return { doing: t('training.bar_doing', { skill }), at: t(tr.place === 'house' ? 'training.bar_at_house' : 'training.bar_at_yard') };
}
const WORD = /^[a-z0-9_]{1,64}$/;
const nat = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const word = (v) => (typeof v === 'string' && WORD.test(v) ? v : null);
const at = (v) => { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? ms : null; };
const name = (v) => (typeof v === 'string' && v.trim() && v.length <= 40 ? v.trim() : null);

/** Where a hero trains, as the server names it. */
export const PLACES = Object.freeze(['yard', 'house']);

function quoteOf(q) {
  if (!isObj(q) || !word(q.skill) || nat(q.fee_h) === null) return null;
  /* reserve: the Gold Reserve a start now would keep with none named (1790-training-gold-reserve.sql), null from an older server */
  return Object.freeze({ skill: q.skill, level: nat(q.level), feeH: q.fee_h, xpH: nat(q.xp_h), item: q.item === true, hoursToNext: nat(q.hours_to_next), reserve: nat(q.reserve) });
}

/** What ends a session by the player's own word: { hours, level, reserve }, each a whole number over 0 or null. */
function stopOf(s) {
  const one = (v) => (nat(v) > 0 ? v : null);
  return isObj(s) ? Object.freeze({ hours: one(s.hours), level: one(s.level), reserve: one(s.reserve) }) : null;
}

function runOf(r) {
  if (!isObj(r) || !word(r.skill) || at(r.since) === null) return null;
  return Object.freeze({ skill: r.skill, where: PLACES.includes(r.where) ? r.where : 'yard', since: at(r.since), feeH: nat(r.fee_h) ?? 0, paid: nat(r.paid) ?? 0,
    boosted: r.boosted === true, boostMs: nat(r.boost_ms) ?? 0, stop: stopOf(r.stop), reserve: isObj(r.stop) ? nat(r.stop.reserve) : null });
}

/* The account's OTHER open yard sessions (1790): how many, and their fees an hour now. One purse pays them all. */
function othersOf(o) {
  return isObj(o) && nat(o.n) !== null && nat(o.fee_h) !== null ? Object.freeze({ n: o.n, feeH: o.fee_h }) : null;
}

function rateOf(r) {
  if (!isObj(r) || nat(r.xp_h) === null || nat(r.xp_h_item) === null) return null;
  return Object.freeze({ xpH: r.xp_h, xpHItem: r.xp_h_item, boostPm: nat(r.boost_pm), minLevel: nat(r.min_level), level: nat(r.level) });
}

/* One sealed stack: the server's item id, its hours, whether it is the Crowns store's bound copy, how many. */
function heldOf(h) {
  if (!isObj(h) || !word(h.item) || !(nat(h.hours) > 0) || !(nat(h.qty) > 0)) return null;
  return Object.freeze({ item: h.item, hours: h.hours, bound: h.bound === true, qty: h.qty });
}

function gearOf(g) {
  if (!isObj(g) || !word(g.skill)) return null;
  const list = (v) => Object.freeze((Array.isArray(v) ? v : []).slice(0, 8).map(heldOf).filter(Boolean));
  return Object.freeze({ skill: g.skill, bankedMs: nat(g.banked_ms) ?? 0, on: g.on !== false, bag: list(g.bag), stored: list(g.stored) });
}

function offerOf(o) {
  if (!isObj(o) || !word(o.item) || !word(o.skill) || !(nat(o.hours) > 0) || !(nat(o.price) > 0)) return null;
  return Object.freeze({ item: o.item, skill: o.skill, hours: o.hours, price: o.price });
}

function shopOf(s) {
  if (!isObj(s)) return null;
  return Object.freeze({ on: s.on === true, today: nat(s.today) ?? 0, max: nat(s.max) });
}

/* The last ended session: why, which skill, when, and what it came to (2027-04-23-training-gear.sql: `session` its id, `xp` the
   skill's XP its tally holds, `paid` its fee rows' gold, `level` / `from` the skill's level now and before that XP; null where unsent).
   `hours`: the duration the player set, null for none (then an `hours` end is the longest session's). */
function lastStopOf(l) {
  if (!isObj(l) || !word(l.reason) || !word(l.skill)) return null;
  const sid = typeof l.session === 'string' && l.session && l.session.length <= 64 ? l.session : null;
  return Object.freeze({ reason: l.reason, skill: l.skill, at: at(l.at), session: sid, xp: nat(l.xp), paid: nat(l.paid), level: nat(l.level), from: nat(l.from), hours: l.stop ? nat(l.stop.hours) : null });
}

function dummyOf(d) {
  if (!isObj(d) || !Array.isArray(d.ladder)) return null;
  const ladder = d.ladder.slice(0, 16).map(nat);
  if (ladder.some((v) => v === null)) return null;
  return Object.freeze({
    needs: word(d.needs), hasHome: d.has_home === true,
    owned: Object.freeze((Array.isArray(d.owned) ? d.owned : []).filter(word).slice(0, 16)),
    ladder: Object.freeze(ladder), nextPrice: nat(d.next_price),
    /* the hero on it now, by name, or null */
    busy: name(d.busy),
  });
}

/**
 * The section, checked field by field and frozen, or null when the server did not send it. A quote that is not the
 * server's shape is dropped: the window never invents a price.
 */
export function trainingOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('training') : undefined;
  if (!isObj(s) || !Array.isArray(s.skills)) return null;
  const quotes = (Array.isArray(s.quotes) ? s.quotes : []).slice(0, 16).map(quoteOf).filter(Boolean);
  return Object.freeze({
    skills: Object.freeze(s.skills.filter(word).slice(0, 16)),
    maxHours: nat(s.max_hours),
    limits: s.limits === true,
    quotes: Object.freeze(quotes),
    run: runOf(s.run),
    others: othersOf(s.others),
    lastStop: lastStopOf(s.last_stop),
    dummy: dummyOf(s.dummy),
    rate: rateOf(s.rate),
    gear: Object.freeze((Array.isArray(s.gear) ? s.gear : []).slice(0, 16).map(gearOf).filter(Boolean)),
    offers: Object.freeze((Array.isArray(s.offers) ? s.offers : []).slice(0, 32).map(offerOf).filter(Boolean)),
    shop: shopOf(s.shop),
  });
}

/** The Level a skill held before the last `gained` of its `xp`, for the report of a session still on (the ended one's `from` is the server's). Pure. */
export const levelBefore = (skill, xp, gained) => skillLevelFromXp(skill, Math.max(0, xp - gained));

/** The hero's training items for one skill (bank, switch, sealed ones), or null. Pure. */
export const gearFor = (tr, skill) => (tr && tr.gear.find((g) => g.skill === skill)) || null;

/** The Arms Master's gold rows for one skill, smallest first. Pure. */
export const offersFor = (tr, skill) => (tr ? tr.offers.filter((o) => o.skill === skill) : []);

/** The server's quote for one skill, or null. Pure. */
export const quoteFor = (tr, skill) => (tr && tr.quotes.find((q) => q.skill === skill)) || null;

/**
 * THE GOLD THE YARD BILLED one training session, `h` (hunt-sections.js huntOf, the session the record says now): the run's fee rows while it
 * runs, the last stop's once it has ended and the server names it as that session. The house dummy bills nothing. Null when the server has
 * not said (no section, or a last stop of another session): a caller then says no gold rather than a figure short of the yard. Pure.
 */
export function yardPaidOf(cs, h) {
  const tr = trainingOf(cs);
  if (!tr || !h || typeof h.sessionId !== 'string') return null;
  if (!h.ended) return tr.run ? (tr.run.where === 'yard' ? tr.run.paid : 0) : null;
  return tr.lastStop && tr.lastStop.session === h.sessionId ? tr.lastStop.paid : null;
}

/**
 * How many yard hours in a row `purse` pays for a hero with `xp` in `skill` training at `xpH` an hour, at most `max`: each hour's fee is
 * the one its first instant asks (data/training.js trainingFee, the server's hr_training_fee), so a level on the way makes the next dearer.
 * Display only: the server charges each hour itself. Pure.
 */
export function yardHoursCovered(skill, xp, xpH, purse, max) {
  let hours = 0, gold = purse, have = xp;
  while (hours < max) {
    const fee = trainingFee(skillLevelFromXp(skill, have));
    if (gold < fee) break;
    gold -= fee; have += xpH; hours += 1;
  }
  return hours;
}

/* How far ahead the gold count looks when a session has no longest run (display only): past it, the run is "until you stop it". */
export const YARD_LOOK_HOURS = 168;
/* how far it looks when the run ends by itself anyway (its hours, its level): the gold can still run out first */
const FAR_HOURS = 2000;

/**
 * When the run ends by itself: { ms, gold }, `ms` the time left on the server's clock and `gold` true when the purse runs out before anything
 * else does. `paidHours` the hours the session has paid (its hours_limit), or null: the hour it stands in. The longest session, and the
 * run's own `stop` (its hours, its level at the rate now, the gold it keeps), end it first when they come first. Null without a run, and
 * when nothing ends it. Pure.
 */
export function runLeftOf(tr, { xp, purse, paidHours = null }, serverNowMs) {
  const run = tr && tr.run;
  if (!run || !Number.isFinite(serverNowMs)) return null;
  const HOUR = TRAINING_RULES.hourMs, stop = run.stop || {}, gone = Math.max(0, serverNowMs - run.since);
  const top = Math.min(tr.maxHours || Infinity, stop.hours || Infinity), q = quoteFor(tr, run.skill);
  let most = Math.max(0, top * HOUR - gone);
  const rated = !!q && q.xpH > 0 && Number.isSafeInteger(xp);
  if (stop.level && rated) most = Math.min(most, Math.max(0, Math.ceil((skillXpForLevel(run.skill, stop.level) - xp) * HOUR / q.xpH)));
  const other = most < Infinity ? { ms: most, gold: false } : null;
  if (run.where !== 'yard' || !rated || !Number.isSafeInteger(purse)) return other;
  /* the session's Gold Reserve (1709/1790): the hours stop where the next fee would cut into it; the account's other heroes in training spend the same purse */
  purse = purseShare(Math.max(0, purse - (stop.reserve || 0)), q.feeH, tr.others);
  const far = Math.min(top, most < Infinity ? FAR_HOURS : YARD_LOOK_HOURS), paid = Math.min(top, paidHours > 0 ? paidHours : Math.floor(gone / HOUR) + 1);
  const rest = Math.max(0, paid * HOUR - gone);
  const more = yardHoursCovered(run.skill, xp + Math.floor(q.xpH * rest / HOUR), q.xpH, purse, far - paid);
  const ms = rest + more * HOUR;
  return paid + more < far && ms < most ? { ms, gold: !stop.reserve } : other;
}

/** The part of `purse` one hero's fee `feeH` spends while the account's other yard sessions (`others`, 1790) spend the rest at their own
    fees: purse x fee / (fee + their fees). Display only (the hours a window says), never under 0. Pure. */
export function purseShare(purse, feeH, others) {
  if (!Number.isSafeInteger(purse) || purse <= 0) return 0;
  const them = others && others.feeH > 0 ? others.feeH : 0;
  return them && feeH > 0 ? Math.floor(purse * feeH / (feeH + them)) : purse;
}

/** How long the run has gone (ms) at `serverNowMs`; display only, never under 0. */
export function runForMs(run, serverNowMs) {
  if (!run || !Number.isFinite(serverNowMs)) return 0;
  return Math.max(0, serverNowMs - run.since);
}
