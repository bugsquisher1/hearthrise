// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-after.js — WHEN THE HUNT ENDS: THE CHOICES, THE PLAN IN WORDS, AND WHAT CAME OF IT.
//
// Tyler 2026-11-15: "an itinerary of sorts where a player picks a hunt and picks what they want to do when the hunt
// finishes." PURE readers of the server's sections for three places:
//   afterChoices(cs)     the hunt page's one control, "When the hunt ends": Wait in town; Go back to the job (only when
//                        the server says there is one, with what a bench still has to make); Train a skill at the yard
//                        (only when the server sends training, with its fee an hour and its longest stay). The picked one
//                        is the server's choice; a hero with no job to go back to reads Wait in town, because that is
//                        what will happen. `note` is the line under the control for the picked one.
//   thenWords(cs)        the running hunt's own plan (frozen at Enter), for the analyzer: "After this: back to working on
//                        Cooked Shrimp, 12 left." In the world boss's room the last town job also starts when his event closes (1801-world-boss-after.sql).
//   afterDoneWords(...)  what came of the ended hunt's choice, for the summary and the away card, or '' when the older
//                        after-hunt words (src/shell/after-hunt.js) already say it.
// A TOWN JOB (kind trade_job, 1575-stamina-to-work.sql) is named by its recipe in all three, and says when it starts: when stamina runs out.
// Every number is the envelope's (the count a bench has left, the yard's fee, the purse the server found): nothing here is
// computed, spent or sent. The words are src/data/text/away.js.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { whole, gold } from '../render/format.js';
import { huntAfterOf } from '../session/hunt-after-sections.js';
import { trainingOf } from '../session/training-sections.js';
import { townActivityWords, huntName } from '../session/party-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { AFTER_INDEX } from '../data/hunt-after.js';
import { FALLEN } from '../data/danger.js';
import { trainingOf as trainingHuntOf } from '../data/training.js';
import { isEventRoom } from '../data/world-boss.js';
import { jobRecipes } from '../core/trades.js';
import { skillName } from './widgets/bits.js';

/* The server's job in words ("working on Cooked Shrimp", "mining the Copper Rock"), or null. */
const doingOf = (job) => (job ? townActivityWords({ active_kind: job.kind, active_id: job.id }) : null);

/* THE LAST TOWN JOB (1575-stamina-to-work.sql): the server names it by its recipe, { kind: 'trade_job', id }, and starts it again only when the
   stamina or the hunting hours ended the hunt. Its name ("Mine Copper Ore", src/core/trades.js jobRecipes), or null for any other job. */
let WORK_NAMES = null;
const workOf = (job) => {
  if (!job || job.kind !== 'trade_job') return null;
  if (!WORK_NAMES) WORK_NAMES = new Map(jobRecipes().map((j) => [j.id, j.name]));
  return WORK_NAMES.get(job.id) || null;
};

/** A control value: the choice, and for training its skill ("train:melee"). */
export const afterValue = (choice, skill) => (skill ? choice + ':' + skill : choice);
/** ...and back: { choice, skill } or null for a value the data has no row for. */
export function afterPick(value) {
  const [choice, skill] = String(value || '').split(':');
  const row = AFTER_INDEX[choice];
  if (!row || (row.runs === 'training') !== !!skill) return null;
  return { choice, skill: skill || null };
}

/* Is the hero under the yard's Level (the server's `training.rate`)? The yard would refuse it (`low_level`), so it is never offered (newcomer
   audit 2026-12-05: a Level 5 hero was offered four yard skills and only the line under the pick said "Yard from Level 10"). */
const underYard = (tr) => !!tr.rate && tr.rate.minLevel !== null && tr.rate.level !== null && tr.rate.level < tr.rate.minLevel;

/* The line under a training choice: what it costs and for how long, or why the hero would wait instead. */
function trainNote(tr, skill) {
  const q = tr.quotes.find((x) => x.skill === skill);
  if (!q) return '';
  /* no longest session (Tyler 2026-12-21): it runs until the player stops it or the gold runs out */
  if (!tr.maxHours) return t('away.train_cost_open', { fee: whole(q.feeH) });
  return t('away.train_cost', { fee: whole(q.feeH), hours: tr.maxHours });
}

/**
 * The control's rows, in the data's order, or null when the server has not sent the section.
 * @returns {{ options: {value, label}[], picked: string, note: string }|null}
 */
export function afterChoices(cs) {
  const a = huntAfterOf(cs);
  if (!a) return null;
  const tr = trainingOf(cs);
  const doing = doingOf(a.job), work = workOf(a.job);
  const options = [];
  const notes = {};
  for (const row of Object.values(AFTER_INDEX)) {
    if (row.runs === 'nothing') { options.push({ value: row.id, label: t('away.opt_wait') }); notes[row.id] = ''; }   // the select says it (no echo under it)
    else if (row.runs === 'job') {
      if (work) { options.push({ value: row.id, label: t('away.opt_work', { job: work }) }); notes[row.id] = t('away.note_work'); continue; }
      if (!doing) continue;
      options.push({ value: row.id, label: t('away.opt_job', { doing }) });
      notes[row.id] = a.job.left !== null ? t('away.note_job_left', { n: whole(a.job.left) }) : t('away.note_job');
    /* A PARTY'S HERO TOO: since 1687-job-then-train.sql the server trains a hero in a party on its own, so its yard choice is offered, priced and
       said like any other (played 2026-12-23: the page read "Wait in town" while the server sent it to the yard for gold) */
    } else if (row.runs === 'training' && tr && row.place === 'yard' && !underYard(tr)) {
      for (const skill of tr.skills) {
        const v = afterValue(row.id, skill);
        options.push({ value: v, label: t('away.opt_train', { skill: skillName(skill) }) });
        notes[v] = trainNote(tr, skill);
      }
    }
  }
  /* The server's choice; one the page cannot offer (no job to go back to, training not sent) reads as waiting in town. */
  const want = afterValue(a.choice, a.skill);
  const wait = options.find((o) => AFTER_INDEX[o.value] && AFTER_INDEX[o.value].runs === 'nothing');
  const picked = options.some((o) => o.value === want) ? want : (wait ? wait.value : '');
  const fell = picked !== want && AFTER_INDEX[a.choice] ? AFTER_INDEX[a.choice].runs : null;
  /* a yard choice the hero is under the Level of (a death took one) waits in town, and says from which Level the yard takes it */
  const note = fell === 'job' ? t('away.note_no_job') : fell === 'training' && tr && underYard(tr) ? t('away.train_level', { level: tr.rate.minLevel }) : notes[picked] || '';
  return { options, picked, note };
}

/* A plan as a label ("After this: wait in town"), from a choice, its skill and the job it would go back to. A hunt and a training session read
   the same: the label names no session, so a yard session never says "hunt" (lane/a-training-leftovers). */
function planWords(choice, skill, job, event) {
  const row = AFTER_INDEX[choice];
  const doing = doingOf(job), work = workOf(job);
  if (row && row.runs === 'job' && work) return t(event ? 'away.then_work_event' : 'away.then_work', { job: work });
  if (row && row.runs === 'training' && skill) return t('away.then_train', { skill: skillName(skill) });
  if (row && row.runs === 'job' && doing) return job.left !== null ? t('away.then_job_left', { doing, n: whole(job.left) }) : t('away.then_job', { doing });
  return t('away.then_wait');
}

/* The town job that starts after the running session. A training session spends no stamina, and only spent stamina, or Mossback's event closing
   (1801), starts the last one (1575). */
function jobAfter(cs, a) {
  const h = huntOf(cs);
  return a.job && a.job.kind === 'trade_job' && h && trainingHuntOf(h.huntId) ? null : a.job;
}

/** The running session's plan as a row's value ("Wait in town", "Train Melee at the yard"): the Hunts window's own option words, so one
    choice reads the same in both places. '' when none runs or the server has not said. Pure. */
export function thenValue(cs) {
  const a = huntAfterOf(cs);
  if (!a || !a.now) return '';
  const row = AFTER_INDEX[a.now.choice], job = jobAfter(cs, a), doing = doingOf(job), work = workOf(job);
  if (row && row.runs === 'training' && a.now.skill) return t('away.opt_train', { skill: skillName(a.now.skill) });
  if (row && row.runs === 'job' && work) return t('away.opt_work', { job: work });
  if (row && row.runs === 'job' && doing) return t('away.opt_job', { doing });
  return t('away.opt_wait');
}

/** The running session's own plan, or '' when none runs or the server has not said (played on v0.3.40: the yard said "When stamina runs out ..."). Pure. */
export function thenWords(cs) {
  const a = huntAfterOf(cs);
  return a && a.now ? planWords(a.now.choice, a.now.skill, jobAfter(cs, a), isEventRoom((huntOf(cs) || {}).huntId)) : '';
}

/* Why a town job did not start again, by the server's word; any other refusal reads as `done_work_no`. */
const WORK_WHYS = Object.freeze({ short_inputs: 'away.done_work_goods', insufficient_gold: 'away.done_work_gold', dearer: 'away.done_work_dearer', bench_locked: 'away.done_work_bench' });

/* What came of the last town job after a hunt, or '' when the player moved the hero first or the job left the game. */
function workDoneWords(d, name) {
  const job = workOf(d);
  if (!job || d.why === 'moved_on') return '';
  if (d.state === 'pending') return t('away.done_work_pending', { name, job });
  if (d.state === 'started') return t('away.done_work_started', { name, job });
  return t(WORK_WHYS[d.why] || 'away.done_work_no', { name, job });
}

/**
 * What came of the ended hunt `id`'s choice, in a sentence, or '' (not this hunt, nothing came of it yet, or the hero went
 * back to its job: after-hunt.js says that from the pointer). Pure.
 */
export function afterDoneWords(cs, id, name) {
  const a = huntAfterOf(cs);
  const d = a && a.last && a.last.session === id ? a.last.done : null;
  if (!d || d.state === 'resumed') return '';
  const skill = d.skill ? skillName(d.skill) : '';
  /* KEEP GOING (1186-keep-going.sql): the server's press given in advance, waiting or sent */
  if (d.state === 'keep') return t('away.done_keep', { name });
  if (d.state === 'kept') return d.hunt ? t('away.done_kept', { name, ground: huntName(d.hunt) }) : '';
  /* THE RETURN AFTER A DEATH ON BOLD (3579-hero-back.sql): still to come, done, or why it stayed */
  if (d.state === 'back') return d.hunt ? t('away.done_back', { name, ground: huntName(d.hunt), minutes: FALLEN.backS / 60 }) : '';
  if (d.state === 'returned') return d.hunt ? t('away.done_returned', { name, ground: huntName(d.hunt) }) : '';
  if (d.back && d.back !== 'stayed') return t('away.done_back_no', { name });
  /* the last town job (1575-stamina-to-work.sql): on the way, begun, or why it did not begin */
  if (d.kind === 'trade_job') return workDoneWords(d, name);
  if (d.state === 'pending') return t('away.done_pending', { name, skill });
  if (d.state === 'started') return t('away.done_started', { name, skill });
  if (d.why === 'chose_wait') return t('away.card_idle', { name });
  if (d.why === 'insufficient_gold' && d.fee !== null) return t(d.purse !== null ? 'away.done_gold_purse' : 'away.done_gold', { name, fee: whole(d.fee), purse: d.purse !== null ? gold(d.purse) : '' });
  if (d.why === 'low_level' && d.need !== null) return t('away.done_level', { name, level: d.need });
  if (d.why === 'in_party') return t('away.done_party', { name });
  if (d.skill && d.why !== 'moved_on') return t('away.done_no_train', { name, skill });
  return '';
}
