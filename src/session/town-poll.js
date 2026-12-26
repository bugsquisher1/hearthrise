// ════════════════════════════════════════════════════════════════════════
// src/session/town-poll.js — THE TOWN WORK RE-READ, WHILE SOMEONE WATCHES IT.
//
// The re-reads the shell's display tick asks for an open hero (each answer is the whole character and REPLACES what is on screen, §6):
//   settleDoneJob   a job whose end has passed on the server's clock (the sweep collects it and tells no one)
//   landDoneTries   a running job with a try done since its last landing (the server puts those goods in Storage, the job runs on)
//   settleNewDay    the server's day has ended under a hero in town
//   settleAwaySeat  a party that holds an away seat, or hunts while this hero is in town; for a hero not on screen, once a minute
// The fuel run's re-reads (watchTown, settleSpentBench, settleStaleTown: a town pointer the engine settled while the bag watched it) left
// with the Great Hearth's fuel runs and the old Inner Flame skill (lane/cloud-retire-flame-skill, 2026-12-05): no town pointer is left.
// Timing only: nothing here is read as owned or spent.
// ════════════════════════════════════════════════════════════════════════
import { SESSION_CONFIG } from './config.js';
import { openJobOf } from './trade-sections.js';
import { landTradeJob, endTradeJob } from './trade-intents.js';
import { partyMembershipOf } from './party-sections.js';
import { huntOf } from './hunt-sections.js';
import { tallyOf } from './tally-sections.js';

/**
 * Is a re-read due at `nowMs`? Not while one is in flight; else when townPollMs has passed since the
 * later of the last ask and the last applied answer (`receivedAt`, the session's display clock).
 */
export function townAskDue(running, busy, lastAskMs, receivedAtMs, nowMs) {
  if (!running || busy) return false;
  const since = Math.max(Number.isFinite(lastAskMs) ? lastAskMs : -Infinity, Number.isFinite(receivedAtMs) ? receivedAtMs : -Infinity);
  return nowMs - since >= SESSION_CONFIG.townPollMs;
}

/**
 * A JOB THAT IS OVER IS READ AGAIN, WATCHED OR NOT. The server's sweep collects a finished job within the minute (1073 section 5) and
 * tells no one: the record kept "done, Collect" with the goods, the XP and the bag from before. Every open hero whose job's end (the
 * server's own) has passed is re-read (one hr_load, no settle: its pointer is idle), each ask JOB_WAIT further from the last up to a
 * minute, until the record no longer holds that job. Returns true when it asked.
 * With the account, the first ask collects it (hr_trade_job_end, as the window's Collect; its answer is the whole character): the 13 seconds of the
 * first meal took up to two minutes to reach the bar (played 2026-12-25). A collect that brought nothing is followed by the reads above.
 */
export function settleDoneJob(cs, account = null) {
  const job = cs && typeof cs.read === 'function' && typeof cs.load === 'function' ? openJobOf(cs) : null;
  const serverNow = job && typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  if (!job || !Number.isFinite(serverNow) || serverNow < job.endsAt + JOB_SLACK_MS) return false;
  return readAgain(JOBS, cs, job.id, account ? () => endTradeJob(account, cs, false) : null);
}
const JOBS = new WeakMap();

/* One more read of `cs` over `key` (the ended job, the ended day), kept in `asks`: each townPollMs further from the last, up to a minute. True when it asked. */
function readAgain(asks, cs, key, first = null) {
  let a = asks.get(cs);
  if (!a || a.key !== key) { a = { key, at: -Infinity, n: 0, busy: false }; asks.set(cs, a); }
  const now = typeof cs.now === 'function' ? cs.now() : Date.now();
  if (a.busy || now - a.at < Math.min(JOB_WAIT_MAX_MS, SESSION_CONFIG.townPollMs * a.n)) return false;
  a.busy = true;
  a.at = now;
  a.n += 1;
  const ask = first && a.n === 1 ? first : () => cs.load();
  Promise.resolve().then(ask).catch(() => false).then(() => { a.busy = false; });
  return true;
}

/**
 * THE SERVER'S DAY ENDED UNDER A HERO IN TOWN (played 2026-12-23: a page left open in town over the reset kept "Paid today: 3 of 3", and Tamsin never paid
 * the task that waited for the new day until a reload). A hero in town gets no answers, so past the day's end the section names (tally `day_ends_at`, the
 * server's clock) every open one is read again (one hr_load, no settle) until the section names another day. A hero in a hunt has it from its own answers.
 * The pages open at the reset ask over DAY_SPREAD_MS, never all in one second. The answer REPLACES the record (§6). True when it asked.
 */
export function settleNewDay(cs) {
  const tally = cs && typeof cs.read === 'function' && typeof cs.load === 'function' ? tallyOf(cs) : null;
  const ends = tally && tally.dayEndsAt ? Date.parse(tally.dayEndsAt) : NaN, serverNow = tally && typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  if (!Number.isFinite(ends) || !Number.isFinite(serverNow) || serverNow < ends + DAY_SLACK_MS) return false;
  const h = huntOf(cs);
  if (h && !h.ended) return false;
  if (serverNow < ends + DAY_SLACK_MS + Math.abs(Math.trunc(cs.receivedAt || 0)) % DAY_SPREAD_MS) return false;
  return readAgain(DAYS, cs, tally.dayEndsAt);
}
const DAYS = new WeakMap();
const DAY_SLACK_MS = 1000;
const DAY_SPREAD_MS = 15000;

/**
 * A RUNNING JOB'S FINISHED TRIES LAND WHILE SOMEONE IS ONLINE (Tyler 2026-12-19: he had to stop a job to get its goods; 1365-job-landing.sql).
 * Each time one more try is done on the server's clock than the section says has landed, ONE hr_trade_job_land: the server decides how many,
 * and its envelope replaces the record. Every open hero, watched or not; a page opened midway lands the tries so far at once. An ask that
 * brought nothing waits as settleDoneJob's does. The end is not asked here: the sweep's settle has it. Returns true when it asked.
 */
export function landDoneTries(account, cs) {
  const job = cs && typeof cs.read === 'function' ? openJobOf(cs) : null;
  const serverNow = job && typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  if (!job || !job.landed || !(job.attemptMs > 0) || !Number.isFinite(serverNow) || job.due || serverNow >= job.endsAt) return false;
  const done = Math.min(job.count, Math.floor((serverNow - LAND_SLACK_MS - job.startedAt) / job.attemptMs));
  if (done <= job.landed.tries) return false;
  const key = job.id + ':' + job.landed.tries;
  let a = LANDS.get(cs);
  if (!a || a.key !== key) { a = { key, at: -Infinity, n: 0, busy: !!(a && a.busy) }; LANDS.set(cs, a); }
  const now = typeof cs.now === 'function' ? cs.now() : Date.now();
  const rest = Math.min(JOB_WAIT_MAX_MS, SESSION_CONFIG.townPollMs * a.n);
  if (a.busy || now - a.at < rest) return false;
  a.busy = true;
  a.at = now;
  a.n += 1;
  Promise.resolve().then(() => landTradeJob(account, cs)).catch(() => false).then(() => { a.busy = false; const b = LANDS.get(cs); if (b) b.busy = false; });
  return true;
}
const LANDS = new WeakMap();
/* a try's end is asked a second past it, so the server's clock has surely passed it */
const LAND_SLACK_MS = 1000;
/* past the end by the sweep's own start; and the most a page waits between two reads of one ended job */
const JOB_SLACK_MS = 2000;
const JOB_WAIT_MAX_MS = 60000;

/**
 * AN AWAY SEAT IS READ AGAIN (QA pass 16 A: a member who came back still read "Away, seat kept 2 min" for 3 min, on its own screen and the
 * leader's). The server says a seat is away from its owner's presence stamp, and neither its return nor its keep running out pushes anybody: while
 * the viewed hero's party holds an away seat, the hero is re-read (one hr_load, no settle) at most every townPollMs since the later of its last ask
 * and its last applied answer, so a party that hunts (whose answers flow) asks nothing more. The answer REPLACES the record (§6). True when it asked.
 */
/* ...AND SO IS A PARTY THAT HUNTS WHILE THIS HERO IS IN TOWN (friends playthrough 2026-12-13 F21: a friend came home and the leader's Hunts kept
   "still hunting" until it was reopened): a hero in town gets no hunt answers, so its party's seats move only on a read. Same cadence, same rule. */
const seatsMove = (p) => p.anyAway || (p.anyHunting && !p.seats.some((s) => s.seat === p.me && s.hunting));
/* `aside`: a hero open but not on screen. The top bar shows its party too, and a friend home from the hunt read "hunting" there until somebody looked
   (town review T129): once a minute, as settleDoneJob's longest wait. */
export function settleAwaySeat(cs, aside = false) {
  const p = cs && typeof cs.read === 'function' && typeof cs.load === 'function' ? partyMembershipOf(cs) : null;
  if (!p || !seatsMove(p)) return false;
  let a = AWAY.get(cs);
  if (!a) { a = { at: null, busy: false }; AWAY.set(cs, a); }
  const now = typeof cs.now === 'function' ? cs.now() : Date.now();
  if (aside && now - Math.max(a.at || 0, cs.receivedAt || 0) < JOB_WAIT_MAX_MS) return false;
  if (!townAskDue(true, a.busy, a.at, cs.receivedAt, now)) return false;
  a.busy = true;
  a.at = now;
  Promise.resolve().then(() => cs.load()).catch(() => false).then(() => { a.busy = false; });
  return true;
}
const AWAY = new WeakMap();
