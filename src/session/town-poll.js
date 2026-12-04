// ════════════════════════════════════════════════════════════════════════
// src/session/town-poll.js — THE TOWN WORK RE-READ, WHILE SOMEONE WATCHES IT.
//
// Tyler 2026-10-22: "The bag needs to update in real time, not when it's done."
// A town activity (since the bench cut, 09-crafting 4.17, only a run of fuel into the Great Hearth) is settled by the
// engine's accrue verb from the server's own watermark to the server's clock;
// nothing here moves a number. While the Work window or the bag is open (the
// shell asks watchTown on its display tick) and the server says the hero works
// in town, the viewed character asks one hello per SESSION_CONFIG.townPollMs,
// just over the engine's town floor (accrual.js TOWN_SETTLE_MIN_MS), the way
// the hunt view asks hunt_settle. Each answer is the whole character after the
// settle and REPLACES what is on screen (§6). Closed windows ask nothing: the
// run still burns on the server, and the next settle (a watched
// one, the stop, a hunt's start or the next sign-in) pays all of it.
// A job is no pointer: settleDoneJob (below) re-reads a hero whose job's end has passed.
// Timing only: nothing here is read as owned or spent.
// ════════════════════════════════════════════════════════════════════════
import { SESSION_CONFIG } from './config.js';
import { openJobOf } from './trade-sections.js';
import { partyMembershipOf } from './party-sections.js';

/** Does the server say this hero works in town (a fuel run at the Great Hearth: the one artisan pointer left), with no hunt open? */
export function townWorkRunning(state, hunt) {
  if (!state || typeof state.active_id !== 'string' || !state.active_id) return false;
  if (state.active_kind !== 'artisan') return false;
  return !(hunt && typeof hunt === 'object' && typeof hunt.session_id === 'string' && hunt.ended !== true);
}

/**
 * Is a re-read due at `nowMs`? Not while one is in flight; else when townPollMs has passed since the
 * later of the last ask and the last applied answer (`receivedAt`, the session's display clock).
 */
export function townAskDue(running, busy, lastAskMs, receivedAtMs, nowMs) {
  if (!running || busy) return false;
  const since = Math.max(Number.isFinite(lastAskMs) ? lastAskMs : -Infinity, Number.isFinite(receivedAtMs) ? receivedAtMs : -Infinity);
  return nowMs - since >= SESSION_CONFIG.townPollMs;
}

const ASKS = new WeakMap();

/**
 * The shell's display tick, while the Work window or the bag is open: one hello when due. Returns true
 * when it asked. `cs` is the viewed CharacterSession (read, hello, now, receivedAt).
 */
export function watchTown(cs) {
  if (!cs || typeof cs.read !== 'function' || typeof cs.hello !== 'function') return false;
  return askTown(cs, townWorkRunning(cs.read('state'), cs.read('hunt')));
}

/**
 * A BENCH WHOSE SUPPLY IS SPENT IS SETTLED, WATCHED OR NOT (report #68, live v0.2.63). The engine stops a bench only
 * when a settle finds its input gone, and nothing settled an unviewed hero (or a closed bag): the server's pointer, and
 * so the bag line, the roster and the hero's body at the Hearth, kept saying "Fueling" with the fuel long spent. The
 * shell's display tick calls this for EVERY open character with hearth-sections.js fuelSpentAtMs (the server-clock instant
 * its own record says the run is spent): one hello once that has passed, at most one per townPollMs. The answer
 * (idle) REPLACES the record (§6), and the server's pointer write moves the town body. Returns true when it asked.
 */
export function settleSpentBench(cs, spentAtMs) {
  if (!cs || typeof cs.read !== 'function' || typeof cs.hello !== 'function' || !Number.isFinite(spentAtMs)) return false;
  const serverNow = typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  if (!Number.isFinite(serverNow) || serverNow < spentAtMs) return false;
  return askTown(cs, townWorkRunning(cs.read('state'), cs.read('hunt')));
}

function askTown(cs, running) {
  let a = ASKS.get(cs);
  if (!a) { a = { at: null, busy: false }; ASKS.set(cs, a); }
  const now = typeof cs.now === 'function' ? cs.now() : Date.now();
  if (!townAskDue(running, a.busy, a.at, cs.receivedAt, now)) return false;
  a.busy = true;
  a.at = now;
  Promise.resolve().then(() => cs.hello()).catch(() => false).then(() => { a.busy = false; });
  return true;
}

/**
 * THE AWAY STAMP STAYS TRUE (src/shell/away-work.js): a job nobody watches is paid only by a settle, so the viewed hero's is asked
 * for one at least every `everyMs` of the server's clock, and the numbers stamped on the way out are never older than that.
 */
export function settleStaleTown(cs, everyMs) {
  if (!cs || typeof cs.read !== 'function' || typeof cs.hello !== 'function') return false;
  const st = cs.read('state');
  const serverNow = typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  const paid = st ? Date.parse(st.accrued_to) : NaN;
  if (!Number.isFinite(serverNow) || !Number.isFinite(paid) || serverNow - paid < everyMs) return false;
  return askTown(cs, townWorkRunning(st, cs.read('hunt')));
}

/**
 * A JOB THAT IS OVER IS READ AGAIN, WATCHED OR NOT. The server's sweep collects a finished job within the minute (1073 section 5) and
 * tells no one: the record kept "done, Collect" with the goods, the XP and the bag from before. Every open hero whose job's end (the
 * server's own) has passed is re-read (one hr_load, no settle: its pointer is idle), each ask JOB_WAIT further from the last up to a
 * minute, until the record no longer holds that job. Returns true when it asked.
 */
export function settleDoneJob(cs) {
  const job = cs && typeof cs.read === 'function' && typeof cs.load === 'function' ? openJobOf(cs) : null;
  const serverNow = job && typeof cs.serverNow === 'function' ? cs.serverNow() : null;
  if (!job || !Number.isFinite(serverNow) || serverNow < job.endsAt + JOB_SLACK_MS) return false;
  let a = JOBS.get(cs);
  if (!a || a.job !== job.id) { a = { job: job.id, at: -Infinity, n: 0, busy: false }; JOBS.set(cs, a); }
  const now = typeof cs.now === 'function' ? cs.now() : Date.now();
  if (a.busy || now - a.at < Math.min(JOB_WAIT_MAX_MS, SESSION_CONFIG.townPollMs * a.n)) return false;
  a.busy = true;
  a.at = now;
  a.n += 1;
  Promise.resolve().then(() => cs.load()).catch(() => false).then(() => { a.busy = false; });
  return true;
}
const JOBS = new WeakMap();
/* past the end by the sweep's own start; and the most a page waits between two reads of one ended job */
const JOB_SLACK_MS = 2000;
const JOB_WAIT_MAX_MS = 60000;

/**
 * AN AWAY SEAT IS READ AGAIN (QA pass 16 A: a member who came back still read "Away, seat kept 2 min" for 3 min, on its own screen and the
 * leader's). The server says a seat is away from its owner's presence stamp, and neither its return nor its keep running out pushes anybody: while
 * the viewed hero's party holds an away seat, the hero is re-read (one hr_load, no settle) at most every townPollMs since the later of its last ask
 * and its last applied answer, so a party that hunts (whose answers flow) asks nothing more. The answer REPLACES the record (§6). True when it asked.
 */
export function settleAwaySeat(cs) {
  const p = cs && typeof cs.read === 'function' && typeof cs.load === 'function' ? partyMembershipOf(cs) : null;
  if (!p || !p.anyAway) return false;
  let a = AWAY.get(cs);
  if (!a) { a = { at: null, busy: false }; AWAY.set(cs, a); }
  const now = typeof cs.now === 'function' ? cs.now() : Date.now();
  if (!townAskDue(true, a.busy, a.at, cs.receivedAt, now)) return false;
  a.busy = true;
  a.at = now;
  Promise.resolve().then(() => cs.load()).catch(() => false).then(() => { a.busy = false; });
  return true;
}
const AWAY = new WeakMap();
