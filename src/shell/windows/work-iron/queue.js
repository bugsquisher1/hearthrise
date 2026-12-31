// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/queue.js — THE WORK QUEUE ALONG THE BOARD'S FOOT (?ui=iron): the jobs that follow this one, each with its press to take
// it off, and the last one that could not start with its reason (../../../session/job-queue.js, 3621-work-queue.sql).
//
//   queueHtml()                              the foot's line, hidden while there is nothing to say
//   queuePress()                             Add to Queue, in Start's place while the hero is at another job
//   patchQueue(board, ctx, st, job, amount)  `job` the running one or null, `amount` what the order on the board asks for (null: no order to queue)
//   nextOf(st) · shortJobs(jobs, rowOf, held, running)   the first job in words · the jobs the materials can't fill
//   actQueue(ctx, st, action, el, r, amount, repaint)   true when it took the press
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/bench.js';
import { rows, text, prop, attr, element, markup } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { itemIconHtml, itemNameFor } from '../../widgets/bits.js';
import { runIntent } from '../../intent-words.js';
import { REFUSAL_WORDS } from '../../../data/refusal-words.js';
import { perTryOf } from '../work-jobs.js';
import { queueOf, queueAdd, queueDrop } from '../../../session/job-queue.js';

const WHY = Object.freeze({ short_inputs: 'work.job_short', storage_full: 'bench.queue_storage', insufficient_gold: 'bench.queue_gold' });
/* THE JOBS THE MATERIALS CAN'T FILL (review 2026-12-31: 100 Bronze Bars lined up, 44 made, without a word): what stock stands after the jobs before it. A
   material the running job or an earlier one makes is on its way, so nothing is said of it. Pure: [{ job, n }] */
export function shortJobs(jobs, rowOf, held, running) {
  const left = { ...held }, coming = new Set(running ? [running] : []), out = [];
  for (const j of jobs) {
    const r = rowOf(j.recipe), ins = r ? Object.entries(r.inputs || {}) : [], per = r ? Math.max(1, perTryOf(j.recipe)) : 1, tries = Math.ceil(j.amount / per);
    const can = Math.min(tries, ...ins.filter(([id]) => !coming.has(id)).map(([id, n]) => Math.floor((left[id] || 0) / n)));
    if (can < tries) out.push({ job: j, n: can * per });
    for (const [id, n] of ins) left[id] = Math.max(0, (left[id] || 0) - n * can);
    if (r) coming.add(r.face);
  }
  return out;
}
const whyWords = (why) => (Object.hasOwn(WHY, why) ? t(WHY[why]) : REFUSAL_WORDS[why] || t('work.job_shut'));

export const queueHtml = () => '<div class="wk-q" hidden><span class="wk-q-l">' + t('bench.queue') + ' <b></b></span><ul class="wk-q-jobs"></ul><small class="wk-q-off"></small></div>';
export const queuePress = () => IK.btn(t('bench.queue_add'), { act: 'wqueue', cls: 'wk-q-add' });

/** The first job of the queue in words, '' when none waits. */
export function nextOf(st) {
  const j = ((queueOf(st.cs) || { jobs: [] }).jobs || [])[0], r = j && st.list.rows.find((x) => x.id === j.recipe);
  return r ? whole(j.amount) + ' ' + itemNameFor(r.face, j.amount) : '';
}

export function patchQueue(board, ctx, st, job, amount) {
  const q = queueOf(st.cs), box = board.querySelector('.wk-q'), add = board.querySelector('.wk-q-add'), face = (id) => (st.list.rows.find((r) => r.id === id) || {}).face;
  const jobs = q ? q.jobs.filter((j) => face(j.recipe)) : [], lost = q && !jobs.length ? q.skipped.filter((j) => face(j.recipe)) : [], named = (j) => whole(j.amount) + ' ' + itemNameFor(face(j.recipe), j.amount);
  const had = box.querySelectorAll('.wk-q-jobs > li').length;
  prop(box, 'hidden', !jobs.length && !lost.length);
  text(box.querySelector('.wk-q-l > b'), q ? t('bench.queue_of', { n: jobs.length, of: q.max }) : '');
  rows(box.querySelector('.wk-q-jobs'), jobs, { key: (j) => j.id,
    build: () => element(board.ownerDocument, '<li><span class="ik-sock"></span><b><i></i><span></span></b>' + IK.btn('\u00d7', { act: 'wqueue-off', cls: 'wk-q-x' }) + '</li>'),
    patch: (el, j) => { markup(el.firstElementChild, itemIconHtml(ctx.glyphs, face(j.recipe))); text(el.children[1].firstChild, whole(j.amount)); text(el.children[1].lastChild, ' ' + itemNameFor(face(j.recipe), j.amount)); attr(el, 'title', named(j)); const x = el.lastElementChild;
      attr(x, 'data-id', j.id); attr(x, 'aria-label', t('bench.queue_remove', { job: named(j) })); attr(x, 'title', t('bench.queue_remove', { job: named(j) })); prop(x, 'disabled', !!st.sc.pending); } });
  if (jobs.length > had) board.scrollTop = board.scrollHeight;   // on a short window the line is under the fold: the job just added is seen
  const row = (id) => st.list.rows.find((r) => r.id === id), said = lost.map((j) => t('bench.queue_missed', { job: named(j), why: whyWords(j.why) }));
  if (jobs.length && !job) said.push(t('bench.queue_paused'));   // Stop starts nothing by itself: the line says what does (review 2026-12-31)
  for (const s of shortJobs(jobs, row, st.held, job && !job.due ? job.face : null)) said.push(t('bench.queue_short', { job: named(s.job), n: whole(s.n) }));
  text(box.querySelector('.wk-q-off'), said.join(' \u00b7 '));
  prop(add, 'hidden', !q || !job || !!job.due);
  const full = !!q && q.jobs.length >= q.max;
  prop(add, 'disabled', full || !(amount > 0) || !!st.sc.pending);
  attr(add, 'title', full ? t('bench.queue_full', { n: whole(q.max) }) : t('bench.queue_tip'));
}

export function actQueue(ctx, st, action, el, r, amount, repaint) {
  if (action === 'wqueue') { if (r && amount > 0) runIntent(st.sc, repaint, () => queueAdd(ctx.account, st.cs, r.id, amount), '', () => '', st.cs); return true; }
  if (action === 'wqueue-off') { runIntent(st.sc, repaint, () => queueDrop(ctx.account, st.cs, el.getAttribute('data-id')), '', () => '', st.cs); return true; }
  return false;
}
