// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/queue.js — THE WORK QUEUE ALONG THE BOARD'S FOOT (?ui=iron): the jobs that follow this one, each with its press to take
// it off, and the last one that could not start with its reason (../../../session/job-queue.js, 3621-work-queue.sql).
//
//   queueHtml()                              the foot's line, hidden while there is nothing to say
//   queuePress()                             Add to Queue, in Start's place while the hero is at another job
//   firstOf(st)                              "40 Cooked Shrimp": the job that starts next, '' with none lined up
//   jobMs(st, j)                             how long a lined-up job takes, from the server's own time for that job; null when it has said none
//   patchQueue(board, ctx, st, job, amount)  `job` the running one or null, `amount` what the order on the board asks for (null: no order to queue)
//   shortJobs(jobs, rowOf, held, running)    the jobs the materials can't fill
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
import { workDayLeftAt } from '../../../session/trade-sections.js';
import { serverNowOf } from '../../../session/hunt-sections.js';
import { span } from '../shop-iron/parts.js';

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

const leftSpan = (ms) => span(Math.ceil(Math.max(0, ms) / 60000) * 60000);
const rowOf = (st, id) => st.list.rows.find((r) => r.id === id);
const namedOf = (st, j) => whole(j.amount) + ' ' + itemNameFor(rowOf(st, j.recipe).face, j.amount);

export function firstOf(st) {
  const q = queueOf(st.cs), j = q && q.jobs.find((x) => (rowOf(st, x.recipe) || {}).face);
  return j ? namedOf(st, j) : '';
}

export function jobMs(st, j) {
  const r = rowOf(st, j.recipe) || {}, { order: o, quote: q, each: e } = r;
  if (o && o.ok && o.amount > 0 && o.lenMs > 0) return Math.round((o.lenMs * j.amount) / o.amount);
  if (e && e.lot > 0 && e.ms > 0) return Math.round((e.ms * j.amount) / e.lot);
  return q && q.ok && q.made > 0 && q.lenMs > 0 ? Math.round((q.lenMs * j.amount) / q.made) : null;
}

/* The jobs lined up ask for more Work Time than the hero has left once this one ends (review 2026-12-30: 14 hours went onto 10 and nothing said so) */
function overWords(st, job, jobs) {
  const now = serverNowOf(st.cs), day = workDayLeftAt(st.cs, now), need = jobs.reduce((a, j) => a + (jobMs(st, j) || 0), 0);
  if (!job || day === null || !need) return '';
  const left = Math.max(0, day - Math.max(0, job.due ? 0 : job.endsAt - now));
  return need > left ? t('bench.queue_over', { need: leftSpan(need), left: leftSpan(left) }) : '';
}

export function patchQueue(board, ctx, st, job, amount) {
  const q = queueOf(st.cs), box = board.querySelector('.wk-q'), add = board.querySelector('.wk-q-add'), face = (id) => (st.list.rows.find((r) => r.id === id) || {}).face;
  const jobs = q ? q.jobs.filter((j) => face(j.recipe)) : [], lost = q && !jobs.length ? q.skipped.filter((j) => face(j.recipe)) : [], named = (j) => namedOf(st, j);
  const had = box.querySelectorAll('.wk-q-jobs > li').length;
  prop(box, 'hidden', !jobs.length && !lost.length);
  text(box.querySelector('.wk-q-l > b'), q ? t('bench.queue_of', { n: jobs.length, of: q.max }) : '');
  rows(box.querySelector('.wk-q-jobs'), jobs, { key: (j) => j.id,
    build: () => element(board.ownerDocument, '<li><span class="ik-sock"></span><b><i></i><span></span></b><small></small>' + IK.btn('\u00d7', { act: 'wqueue-off', cls: 'wk-q-x' }) + '</li>'),
    patch: (el, j) => { markup(el.firstElementChild, itemIconHtml(ctx.glyphs, face(j.recipe))); text(el.children[1].firstChild, whole(j.amount)); text(el.children[1].lastChild, ' ' + itemNameFor(face(j.recipe), j.amount)); attr(el, 'title', named(j)); { const ms = jobMs(st, j); text(el.children[2], ms === null ? '' : leftSpan(ms)); } const x = el.lastElementChild;
      attr(x, 'data-id', j.id); attr(x, 'aria-label', t('bench.queue_remove', { job: named(j) })); attr(x, 'title', t('bench.queue_remove', { job: named(j) })); prop(x, 'disabled', !!st.sc.pending); } });
  if (jobs.length > had) board.scrollTop = board.scrollHeight;   // on a short window the line is under the fold: the job just added is seen
  const said = jobs.length ? [] : lost.map((j) => t('bench.queue_missed', { job: named(j), why: whyWords(j.why) }));
  for (const s of shortJobs(jobs, (id) => rowOf(st, id), st.held, job && !job.due ? job.face : null)) said.push(t('bench.queue_short', { job: named(s.job), n: whole(s.n) }));
  if (jobs.length && !job) said.push(t('bench.queue_paused'));   // Stop starts nothing by itself: the line says what does (review 2026-12-31)
  if (jobs.length) said.push(overWords(st, job, jobs));
  text(box.querySelector('.wk-q-off'), said.filter(Boolean).join(' \u00b7 '));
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
