// ════════════════════════════════════════════════════════════════════════
// src/session/trade-sections.js — THE KIT TRADES' JOBS AS THE SERVER HOLDS THEM (lane/k1-job-slice, supabase/migrations/1073-k1-job-slice.sql;
//   the `trade_jobs` section, docs/design/redesign/09-crafting.md sections 4.9 and 6).
//
//   trade_jobs.trades   { <trade>: { xp, level } }   the company's trade Levels on 09's table
//   trade_jobs.job      the hero's open job: { id, recipe, name, face, trade, band, count, fee, level, started_at, ends_at, attempt_ms, due,
//                       landed { tries, made } }, landed: what this running job already put in Storage (1365-job-landing.sql)
//   (the recipes, their quotes, the last job and the company's goods are the Work window's read: src/session/job-quotes.js)
// The `work_day` section is the engine's alone: no hero meets a daily limit (src/data/work-day.js), so no window reads it.
// Display only: every envelope replaces these, every press re-reads, and the server decides every job. The seed never reaches here.
// ════════════════════════════════════════════════════════════════════════

import { ITEMS } from '../data/items.js';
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
