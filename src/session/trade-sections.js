// ════════════════════════════════════════════════════════════════════════
// src/session/trade-sections.js — THE KIT TRADES' JOBS AS THE SERVER HOLDS THEM (lane/k1-job-slice, supabase/migrations/1073-k1-job-slice.sql;
//   the `trade_jobs` section, docs/design/redesign/09-crafting.md sections 4.9 and 6).
//
//   trade_jobs.trades   { <trade>: { xp, level } }   the company's trade Levels on 09's table
//   trade_jobs.job      the hero's open job: { id, recipe, name, face, trade, band, count, fee, level, started_at, ends_at, attempt_ms, due,
//                       landed { tries, made } }, landed: what this running job already put in Storage (1365-job-landing.sql)
//   (the recipes, their quotes, the last job and the company's goods are the Work window's read: src/session/job-quotes.js)
// And the hero's work day (the `work_day` section, 1059-company-trades.sql: workDayOf), the Work window's line over the Jobs list.
// Display only: every envelope replaces these, every press re-reads, and the server decides every job. The seed never reaches here.
// ════════════════════════════════════════════════════════════════════════

import { foldWork, isWorkKind, utcDayStart, workStateOf } from '../core/work-day.js';
import { ITEMS } from '../data/items.js';
import { TRADES } from '../data/trades.js';
import { say } from '../data/lang.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const id = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,64}$/.test(v) ? v : null);
const ms = (v) => { const n = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(n) ? n : null; };
const read = (cs, key) => (cs && typeof cs.read === 'function' ? cs.read(key) : undefined);

/* A job begun on a recipe since retired (the ten old imbuements) keeps running and pays its goods; the catalogue names it no more, its item does. */
const oldName = (recipe) => { const it = ITEMS[recipe.replace(/^imbuement_/, 'imbue_')]; return it ? say(it.n) : recipe; };

function jobOf(j) {
  if (!isObj(j) || typeof j.id !== 'string' || !id(j.recipe) || !count(j.count)) return null;
  const startedAt = ms(j.started_at), endsAt = ms(j.ends_at);
  if (startedAt === null || endsAt === null) return null;
  return { id: j.id, recipe: j.recipe, name: typeof j.name === 'string' ? say(j.name) : oldName(j.recipe), face: id(j.face), trade: id(j.trade), band: count(j.band),
    count: j.count, fee: count(j.fee), amount: count(j.amount), startedAt, endsAt, attemptMs: count(j.attempt_ms), due: j.due === true,
    /* null on a server without 1365: nothing is asked and nothing is said */
    landed: isObj(j.landed) && count(j.landed.tries) !== null ? { tries: j.landed.tries, made: count(j.landed.made) ?? 0 } : null };
}

/**
 * THE HERO'S WORK DAY, as the server holds it (1059-company-trades.sql, the `work_day` section; Tyler 2026-11-22 CR-Q3 b): today's town
 * work cap, what is used and what is left (as of the last settle) and whether Premium lengthens it. { capMs, usedMs, leftMs, premium } or
 * null on a database before the work day. Display only: every envelope replaces it, and the server stops the work, never this.
 */
export function workDayOf(cs) {
  const s = read(cs, 'work_day');
  if (!isObj(s) || !Number.isSafeInteger(s.cap_ms) || !Number.isSafeInteger(s.left_ms)) return null;
  const n = (v) => count(v) ?? 0;
  return { capMs: n(s.cap_ms), usedMs: n(s.today_ms), leftMs: n(s.left_ms), premium: s.premium === true };
}

/**
 * TODAY'S TOWN WORK LEFT AT THE SERVER'S CLOCK `nowMs` (audit 2026-11-29b B-06): `work_day.left_ms` is as of the last settle, and a job
 * settles when it ends, so the work it has done since is folded onto the server's day here by the engine's own rule (src/core/work-day.js
 * foldWork). Display only: nothing gates on it, and the next envelope's section replaces it. No work running, the server's left_ms as it
 * stands. Null with no work day.
 */
export function workDayLeftAt(cs, nowMs) {
  const day = workDayAt(cs, nowMs);
  return day && day.leftMs;
}

/** IS TODAY'S WORK TIME GONE: under a minute of it left at the server's clock (every job is longer). False with no work day. Display only. */
export function daySpent(cs, nowMs) {
  const left = workDayLeftAt(cs, nowMs);
  return left !== null && left < 60000;
}

/**
 * THE SAME WITH ITS DAY'S CAP: { capMs, leftMs }, or null. A hero standing in town gets no answer from the server, so past its UTC midnight the
 * section is yesterday's: the new day is the hero's base day, whole, with no block bought on it yet, less what a job still running spent of it.
 */
export function workDayAt(cs, nowMs) {
  const day = workDayOf(cs);
  if (!day) return null;
  const w = workStateOf(read(cs, 'work_day'));
  const turned = !!w && Number.isFinite(nowMs) && utcDayStart(nowMs) > w.todayMs;
  const spent = workedTo(cs, w, nowMs);
  /* a job that ended before midnight spent nothing of the day `nowMs` is in */
  const left = spent && spent.dayMs === utcDayStart(nowMs) ? spent.leftMs : null;
  return turned ? { capMs: w.baseMs, leftMs: left ?? w.baseMs } : { capMs: day.capMs, leftMs: left ?? day.leftMs };
}

/* The server's day with the running work folded on, or null with none running. A JOB IS COUNTED FROM ITS OWN START to its end, the span its
   settle charges (hr_trade_job_close), whatever the pointer says: a hero on a job stands `idle` with an old watermark (owner 2026-12-24: Work
   Time stood still for a whole job). With no job, a town-work pointer counts from the server's watermark. */
function workedTo(cs, w, nowMs) {
  if (!w || !Number.isFinite(nowMs)) return null;
  const job = openJobOf(cs), st = read(cs, 'state');
  const from = job ? job.startedAt : isObj(st) && isWorkKind(st.active_kind) ? ms(st.accrued_to) : null;
  if (from === null || nowMs <= from) return null;
  return foldWork(w, from, job ? Math.min(nowMs, Math.max(from, job.endsAt)) : nowMs);
}

/** The hero's kit-trade jobs as the server holds them, or null (the switch is off, or a server without the job slice: the pane hides). */
export function tradeJobsOf(cs) {
  const s = read(cs, 'trade_jobs');
  if (!isObj(s)) return null;
  const trades = {};
  if (isObj(s.trades)) for (const [k, v] of Object.entries(s.trades)) if (id(k) && isObj(v) && count(v.level)) trades[k] = { xp: count(v.xp) ?? 0, level: v.level };
  return { trades, job: jobOf(s.job) };
}

/** A job's goods by place (1192-job-took-from.sql): the server's { bag: { item: n }, storage: { item: n } }, a start's `took` or a settle's
    `back`; null when it sent none. */
export function placesOf(o) {
  if (!isObj(o)) return null;
  const side = (m) => { const out = {}; if (isObj(m)) for (const [k, v] of Object.entries(m)) if (id(k) && count(v)) out[k] = v; return out; };
  return { bag: side(o.bag), storage: side(o.storage) };
}

/** The job this hero works now, or null (the server's `trade_jobs.job`). */
export function openJobOf(cs) {
  const s = tradeJobsOf(cs);
  return s ? s.job : null;
}

/**
 * The company's Level in a trade as the server states it (`trade_jobs.trades`), or null before it has: what a farm gate, a plot and a
 * job's rung read on the server (1079: hr_trade_level_of). The hero's own `skills` hold none of the eight old trades.
 */
export function tradeLevelOf(cs, trade) {
  const s = tradeJobsOf(cs);
  return s && Object.hasOwn(s.trades, trade) ? s.trades[trade].level : null;
}

/** Could this hero start a job now? False while it hunts, works a job or holds any town pointer (hr_trade_job_start refuses `busy`). */
export function townFree(cs) {
  const hunt = read(cs, 'hunt'), st = read(cs, 'state');
  const out = isObj(hunt) && typeof hunt.session_id === 'string' && hunt.ended !== true;
  return !openJobOf(cs) && !out && !(isObj(st) && typeof st.active_kind === 'string' && st.active_kind !== 'idle');
}

/* THE COMPANY'S TRADES (09-crafting 4.17: a hero's trade Levels are its company's), as the server's `trade_jobs.trades` states them: the XP by
   trade, and the best Level of the MAKING ones, which is what the Weighhouse's door reads (1079's hr_market_eligible: a gathering trade never
   opens it), each null while it has not said. */
export const tradesOf = (cs) => { const s = tradeJobsOf(cs); return s ? Object.entries(s.trades) : []; };
export const benchLevelOf = (cs) => { const lv = tradesOf(cs).filter(([id]) => Object.hasOwn(TRADES, id) && TRADES[id].stage === 'make').map(([, r]) => r.level); return lv.length ? Math.max(...lv) : null; };
