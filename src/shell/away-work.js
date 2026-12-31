// ════════════════════════════════════════════════════════════════════════
// src/shell/away-work.js — "WHILE YOU WERE AWAY", FOR A HERO AT A JOB.
//
// A JOB (09-crafting 4.17; trade-sections.js openJobOf) is stamped by its id at the server's clock. On the return it still runs (its time
// left, the server's end), or the server settled it: what it made and the XP are its own result (job-quotes.js, one read by the alert
// centre), never a difference of two bags. A job past its end the record still holds waits for the read that clears it (town-poll.js).
//
// The crafter's panel, 2026-11-01: hours of town work came back to a card that named an old hunt, or no line at all. The line says what
// the town work did, the same way the hunt's does (away-recap.js): every number is a difference of two server answers, the stamp's and
// the record's. Since the bench cut (09-crafting 4.17) a job is the one town work; the Great Hearth's fuel runs retired with the old Inner
// Flame skill (lane/cloud-retire-flame-skill, 2026-12-05). Nothing here is spendable.
// ════════════════════════════════════════════════════════════════════════
import { whole, hoursWords } from '../render/format.js';
import { t } from '../render/player-text.js';
import { skillName, itemName } from './widgets/bits.js';
import { openJobOf, tradeJobsOf, tradeLevelOf } from '../session/trade-sections.js';
import { queueOf } from '../session/job-queue.js';
import { jobRecipes, tradeLevel } from '../core/trades.js';
import { nameOf } from '../session/item-sections.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { madeWords } from './job-words.js';

const JOB_STAMP = /^town:job:([A-Za-z0-9-]{1,50})$/;

/** Is this stamp a job's? */
export const isWorkStamp = (was) => !!was && JOB_STAMP.test(was.s);
/** The job a stamp is of (its id), or null. */
export const jobOfStamp = (was) => { const m = was ? JOB_STAMP.exec(was.s) : null; return m ? m[1] : null; };

/* the server starts a lined-up job within a minute of the last one's end, and gives up after ten (3621 hr_job_queue_start) */
const QUEUE_START_MS = 11 * 60000;

let JOBS = null;
/* a stamped recipe's name (src/core/trades.js jobRecipes, the rows the server's catalogue is generated from), for a job the record no longer holds */
const recipeOf = (recipe) => { if (!JOBS) JOBS = new Map(jobRecipes().map((j) => [j.id, j])); return JOBS.get(recipe) || null; };
const jobName = (recipe) => (recipeOf(recipe) || { name: '' }).name;

/* THE JOBS LINED UP (3621-work-queue.sql; review 2026-12-31: a queue of three came back as one line, "Cook Shrimp. Finished."): the stamp keeps the running
   job and the queue behind it, 'recipe|goods' then 'recipe|goods|queue id' each, and `tl` each trade's Level then ('cooking|4'). A job that left the queue was worked. */
const stampJobs = (was) => (Array.isArray(was && was.j) ? was.j : []).map((x) => { const [recipe, n, id] = x.split('|'); return { recipe, amount: Number(n), id: id || null }; });

/** The numbers to stamp for the job going now, or null when none runs. */
export function workStampOf(cs) {
  const job = openJobOf(cs), clock = job ? serverNowOf(cs) : NaN;
  if (!job || !Number.isFinite(clock) || !JOB_STAMP.test('town:job:' + job.id)) return null;
  const queue = (queueOf(cs) || { jobs: [] }).jobs, trades = (tradeJobsOf(cs) || { trades: {} }).trades;
  const all = [{ recipe: job.recipe, amount: job.amount || 0, id: '' }, ...queue], own = [...new Set(all.map((x) => (recipeOf(x.recipe) || {}).trade))].filter((k) => k && trades[k]);
  return { s: 'town:job:' + job.id, at: Math.floor(clock), h: job.recipe, j: all.map((x) => [x.recipe, x.amount, x.id].join('|')), tl: own.map((k) => k + '|' + trades[k].level) };
}

/** Do two stamps hold the same jobs? A job lined up since the last stamp is stamped at once, whatever its age (away-recap.js stampAway). */
export const sameJobs = (a, b) => !a.j || String(a.j || '') === String(b.j || '');

/** Did the player start a job since this stamp? Then its return was read, and its card is over (review 2026-12-31: the next day's return told the day before's
    jobs, "Away 23h 4m"). A job the server started off the queue is still the stamp's own. Pure. */
export function newWorkSince(cs, was) {
  const job = openJobOf(cs), q = cs.read('job_queue'), last = q && q.last;
  if (!job || !isWorkStamp(was) || job.id === jobOfStamp(was) || job.startedAt <= was.at) return false;
  const ended = last && last.state === 'started' && last.recipe === job.recipe ? Date.parse(last.at) : NaN;
  return !(job.startedAt >= ended && job.startedAt - ended < QUEUE_START_MS);
}

/** Has the job in this stamp been settled since it was stamped? False only while the line must wait for the server's read. Pure. */
export function awayWorkSettled(cs, was, minMs) {
  const now = serverNowOf(cs);
  if (!Number.isFinite(now) || now - was.at < minMs) return true;
  const id = jobOfStamp(was);
  if (!id) return true;
  const job = openJobOf(cs);
  return !job || job.id !== id || now < job.endsAt;
}

/* THE TRADE LEVEL A FINISHED JOB REACHED (Tyler 2026-12-20, the fast start: a trade's Level-up is news on the return): the server's Level
   of `trade` now, when the job's own `xp` took it past the Level that XP less the job's makes on the trades' one table; else null. Pure. */
export function tradeLevelUpOf(cs, trade, xp) {
  const s = tradeJobsOf(cs), now = s && trade ? s.trades[trade] : null;
  if (!now || !(Number(xp) > 0)) return null;
  return now.level > tradeLevel(Math.max(0, now.xp - Number(xp))) ? now.level : null;
}

/* THE JOBS OF THE ABSENCE, in the order they were worked: [{ recipe, amount, id, still }]. The stamp's own first, then each that left the queue since and
   was not left out by the server (`skipped`); the last of them is the one running now, if one is. Pure. */
function jobsSince(cs, was, id) {
  const [own, ...lined] = stampJobs(was), q = queueOf(cs), job = openJobOf(cs), first = { recipe: was.h, amount: own ? own.amount : 0, id, still: !!job && job.id === id };
  if (!q || first.still) return [first];
  const waits = new Set(q.jobs.map((x) => x.id)), out = q.skipped.map((x) => x.recipe + '|' + x.amount);
  const done = lined.filter((x) => !waits.has(x.id)).reverse().filter((x) => { const i = out.indexOf(x.recipe + '|' + x.amount); if (i >= 0) out.splice(i, 1); return i < 0; }).reverse();
  const now = done[done.length - 1];
  if (job && now && now.recipe === job.recipe) now.still = true;
  return [first, ...done];
}

/* The away line for a stamped job: running with its time left, or done with the server's own result once it is read (`last`, the newest job's alone: one
   before it says what was ordered). */
function awayJobLineOf(cs, was, awayWords, id, last) {
  const now = serverNowOf(cs), job = openJobOf(cs), jobs = jobsSince(cs, was, id), still = jobs[0].still;
  const ended = jobs.filter((x) => !x.still), newest = ended[ended.length - 1];
  /* a job off the queue has the server's own id, which the page never saw: the newest result of its recipe since the stamp is its */
  const isNewest = (r) => (newest.id === id ? r.id === id : r.recipe === newest.recipe && r.settledAt >= was.at);
  const result = newest && last && isNewest(last) ? last : null;
  const name = nameOf(cs) || t('away.your_hero');
  const levels = new Map((was.tl || []).map((x) => x.split('|')));
  const rows = jobs.map((x) => {
    const r = x === newest ? result : null, row = recipeOf(x.recipe), made = r && r.face ? r.plain + r.fine + r.master : null, trade = (r && r.trade) || (row && row.trade) || null;
    /* the trade's Level is said once, on its last finished job: since the stamp where it kept one, else what this job's own XP took it past */
    const lastOfTrade = trade && x === ended.filter((e) => (recipeOf(e.recipe) || {}).trade === trade).pop(), was0 = Number(levels.get(trade)), now0 = trade ? tradeLevelOf(cs, trade) : null;
    return { of: made !== null && x !== jobs[0] && made < x.amount ? x.amount : null, job: (x.still ? job.name : r && r.name) || jobName(x.recipe), left: x.still ? Math.max(0, job.endsAt - now) : null, made, item: made !== null ? madeWords(cs, r.face, made) : '',
      ordered: !x.still && made === null && x.amount > 0 && row && row.face ? t('tower.loot_item', { item: itemName(row.face), count: whole(x.amount) }) : '',
      xp: r && Number.isFinite(r.xp) ? r.xp : null, trade: trade && !x.still ? skillName(trade) : '',
      tradeLevel: x.still ? null : was0 > 0 ? (lastOfTrade && now0 > was0 ? now0 : null) : r ? tradeLevelUpOf(cs, r.trade, r.xp) : null };
  });
  const what = rows[0].job;
  if (!Number.isFinite(now) || !what || (!still && !JOB_STAMP.test(was.s))) return null;
  const said = (f) => (f.left !== null ? t('work.away_job_left', { left: hoursWords(f.left) })
    : [t('work.away_job_done'), f.made !== null ? t('work.away_job_made', { made: whole(f.made), item: f.item, xp: whole(f.xp || 0), trade: f.trade }) : ''].filter(Boolean).join(' · '));
  const who = t('work.away_job', { who: name, name: what });
  const facts = [said(rows[0]), ...rows.slice(1).map((f) => f.job + ' · ' + said(f))].join(' · ');
  return {
    id: 'away:' + was.s + ':' + was.at, kind: 'away', session: null, work: was.s, still, stamp: was,
    /* the job whose result the line still waits for (alerts.js reads it once): its id, or how to know it */
    askJob: !newest || result ? null : newest.id === id ? id : isNewest,
    action: 'work', button: rows.some((f) => f.left !== null) ? t('away.work_change') : t('away.work_next'),
    /* the card's rows (away-party.js heroesOf): the first job's facts, and every job of the absence, `jobs` */
    facts: { name, gone: now - was.at, body: who + ' · ' + facts, ...rows[0], jobs: rows },
    text: t('away.card_head', { time: awayWords(now - was.at), who }) + ' · ' + facts,
  };
}

/**
 * The away line for a stamped job, or null when nothing came of it. Pure.
 * @param {(ms: number) => string} awayWords  away-recap.js's "1 h 58 min"
 * @param {object|null} [last]  the server's result of the hero's last job (job-quotes.js), once it is read
 */
export function awayWorkLineOf(cs, was, awayWords, last = null) {
  const jobId = jobOfStamp(was);
  return jobId ? awayJobLineOf(cs, was, awayWords, jobId, last) : null;
}
