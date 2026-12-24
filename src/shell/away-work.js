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
import { skillName } from './widgets/bits.js';
import { openJobOf, tradeJobsOf } from '../session/trade-sections.js';
import { jobRecipes, tradeLevel } from '../core/trades.js';
import { nameOf } from '../session/item-sections.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { madeWords } from './job-words.js';

const JOB_STAMP = /^town:job:([A-Za-z0-9-]{1,50})$/;

/** Is this stamp a job's? */
export const isWorkStamp = (was) => !!was && JOB_STAMP.test(was.s);
/** The job a stamp is of (its id), or null. */
export const jobOfStamp = (was) => { const m = was ? JOB_STAMP.exec(was.s) : null; return m ? m[1] : null; };

let JOB_NAMES = null;
/* a stamped recipe's name (src/core/trades.js jobRecipes, the rows the server's catalogue is generated from), for a job the record no longer holds */
const jobName = (recipe) => { if (!JOB_NAMES) JOB_NAMES = new Map(jobRecipes().map((j) => [j.id, j.name])); return JOB_NAMES.get(recipe) || ''; };

/** The numbers to stamp for the job going now, or null when none runs. */
export function workStampOf(cs) {
  const job = openJobOf(cs), clock = job ? serverNowOf(cs) : NaN;
  return job && Number.isFinite(clock) && JOB_STAMP.test('town:job:' + job.id) ? { s: 'town:job:' + job.id, at: Math.floor(clock), h: job.recipe } : null;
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

/* The away line for a stamped job: running with its time left, or done with the server's own result once it is read (`last`). */
function awayJobLineOf(cs, was, awayWords, id, last) {
  const now = serverNowOf(cs);
  const job = openJobOf(cs);
  const still = !!job && job.id === id;
  const result = !still && last && last.id === id ? last : null;
  const name = nameOf(cs) || t('away.your_hero');
  const what = still ? job.name : (result && result.name) || jobName(was.h);
  if (!Number.isFinite(now) || !what || (!still && !JOB_STAMP.test(was.s))) return null;
  const made = result ? result.plain + result.fine + result.master : 0;
  const facts = still ? t('work.away_job_left', { left: hoursWords(Math.max(0, job.endsAt - now)) })
    : [t('work.away_job_done'), result && result.face ? t('work.away_job_made', { made: whole(made), item: madeWords(cs, result.face, made), xp: whole(result.xp), trade: skillName(result.trade) }) : ''].filter(Boolean).join(' · ');
  const who = t('work.away_job', { who: name, name: what });
  return {
    id: 'away:' + was.s + ':' + was.at, kind: 'away', session: null, work: was.s, still, stamp: was,
    /* the job whose result the line still waits for (alerts.js reads it once) */
    askJob: still || result ? null : id,
    action: 'work', button: still ? t('away.work_change') : t('away.work_next'),
    facts: { name, gone: now - was.at, body: who + ' · ' + facts,
      /* the card's row (away-party.js heroesOf): the job, and what it made (the server's result) or its time left */
      job: what, left: still ? Math.max(0, job.endsAt - now) : null, made: result && result.face ? made : null,
      item: result && result.face ? madeWords(cs, result.face, made) : '', xp: result && Number.isFinite(result.xp) ? result.xp : null,
      trade: result && result.trade ? skillName(result.trade) : '',
      tradeLevel: result && result.trade ? tradeLevelUpOf(cs, result.trade, result.xp) : null },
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
