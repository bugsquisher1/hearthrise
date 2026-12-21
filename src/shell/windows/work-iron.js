// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron.js — THE WORK ORDER UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; lane 6 of the UI overhaul build).
//
// The independent review's P1 (B6): the amount, the time, the cost, the yield and Start stand together, and every number in that block is the
// ONE quote Start sends (work-jobs.js startRowOf: the picked count's server quote, else the list's whole one), so the preview can never
// show what the press does not commit. Drawn into the picked job's card only while the switch is on; today's card is untouched with it off.
//   facts     Output · Duration · Cost · Hunting Supply (a kit: its goods over what an hour of the company's hunting burns; the company's
//             real 7-day use when the quote read carries it, 1458-kit-real-hours.sql, else the catalogue's estimate, and the hover says which)
//   terms     Fee Charged at Start · On Stop Unworked Fee Refunded (Tyler 2026-12-21: say plainly that a job costs gold and Stop refunds the
//             unused part) · Hunting Unavailable During Job
//   then      On Completion: Idle or a combat skill to train once the job finishes by itself (Tyler 2026-12-21, 1471-job-then-train.sql), drawn
//             only while the server sends the `job_then` section, so nothing is offered that the server cannot keep
// Display only, except the On Completion press (ONE hr_job_then_set). Every number is the server's quote; nothing here prices anything.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, attr, prop, rows, element } from '../../render/paint.js';
import { whole, gold, hoursWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { itemNameFor } from '../widgets/bits.js';
import { trainingOf } from '../../session/training-sections.js';
import { jobThenOf, setJobThen } from '../../session/job-then-intents.js';
import { skillWord } from '../training-words.js';
import { runIntent } from '../intent-words.js';

const fact = (k, label) => '<div class="hw-of" data-of="' + k + '"><dt>' + esc(t(label)) + '</dt><dd></dd></div>';
const term = (k, label, value) => '<div class="hw-ot" data-ot="' + k + '"><dt>' + esc(t(label)) + '</dt><dd>' + esc(t(value)) + '</dd></div>';

/** The order block's skeleton, built once with the picked job's card. */
export function orderHtml() {
  return '<div class="hw-order">'
    + '<dl class="hw-order-facts">' + fact('out', 'work.of_output') + fact('time', 'work.of_duration') + fact('cost', 'work.of_cost') + fact('hunt', 'work.of_supply') + '</dl>'
    + '<dl class="hw-order-terms">' + term('fee', 'work.ot_fee', 'work.ot_fee_v') + term('stop', 'work.ot_stop', 'work.ot_stop_v') + term('hunt', 'work.ot_hunt', 'work.ot_hunt_v') + '</dl>'
    + '<div class="hw-order-then" hidden><span class="hw-ot-label">' + esc(t('work.then_head')) + '</span><span class="hw-then-seg" role="radiogroup" aria-label="'
    + esc(t('work.then_head')) + '"></span></div></div>';
}

/* A kit's hunting hours: the goods over an hour's use, whole hours from one, a decimal under ten */
const supplyWords = (h) => (h >= 10 ? whole(Math.round(h)) : (Math.round(h * 10) / 10).toFixed(1)) + ' h';

/** Patch the block from `s` (the row with the quote Start sends), `v` (the pane's view: job, hold) and the quote read's `use` (the company's
    real goods an hour, {} before 1458) beside `est` (the catalogue's goods an hour, null for a good no hunt burns). */
export function patchOrder(cs, li, s, v, use, est, kit) {
  const box = li.querySelector('.hw-order');
  if (!box) return;
  const q = s.quote, open = !!(q && q.ok) && !v.job;
  prop(box.querySelector('.hw-order-facts'), 'hidden', !open);
  cls(li, 'has-order', open);
  if (open) {
    const about = Number.isSafeInteger(q.made) && q.made !== q.count, n = about ? q.made : q.count;
    const set = (k, words, tip) => { const dd = box.querySelector('[data-of="' + k + '"] dd'); text(dd, words); attr(dd, 'title', tip || null); };
    set('out', (about ? '~' : '') + whole(n), whole(n) + ' ' + itemNameFor(s.face, n));
    set('time', q.lenMs !== null && Number.isFinite(q.lenMs) ? hoursWords(q.lenMs) : '');
    set('cost', q.fee > 0 ? gold(q.fee) : t('work.of_none'));
    /* the hunting a kit's goods cover: the company's real use an hour when the read carries it, else the catalogue's one-hero hour */
    const real = use && Number.isFinite(use[s.face]) && use[s.face] > 0 ? use[s.face] : null, per = real || est;
    const hunt = box.querySelector('[data-of="hunt"]');
    prop(hunt, 'hidden', !(kit && per > 0));
    if (kit && per > 0) {
      set('hunt', supplyWords(n / per), real ? t('work.of_supply_real', { n: whole(Math.round(real)), item: itemNameFor(s.face, Math.round(real)) })
        : t('work.of_supply_est', { n: whole(Math.round(per)), item: itemNameFor(s.face, Math.round(per)) }));
      cls(hunt.querySelector('dd'), 'is-real', !!real);
    }
  }
  /* the terms: a fee's two rows only when the job has a fee; the hunting row while a Start would hold the hero (job-words.js jobHoldWords) */
  const fee = open && q.fee > 0;
  prop(box.querySelector('[data-ot="fee"]'), 'hidden', !fee);
  prop(box.querySelector('[data-ot="stop"]'), 'hidden', !fee);
  const holdRow = box.querySelector('[data-ot="hunt"]');
  prop(holdRow, 'hidden', !open || !v.holdWords);
  attr(holdRow, 'title', v.holdWords || null);
  prop(box.querySelector('.hw-order-terms'), 'hidden', !open);
  patchThen(cs, box, v);
}

/* ON COMPLETION: Idle, then each skill the server trains; the server's pick is the pressed one */
function patchThen(cs, box, v) {
  const then = jobThenOf(cs), tr = trainingOf(cs), row = box.querySelector('.hw-order-then');
  const on = !!then && !!tr && tr.skills.length > 0;
  prop(row, 'hidden', !on);
  if (!on) return;
  const opts = [{ k: '' }].concat(tr.skills.map((k) => ({ k })));
  rows(row.querySelector('.hw-then-seg'), opts, {
    key: (o) => o.k || '-',
    build: (o) => element(box.ownerDocument, '<button type="button" class="hh-seg hw-then-opt" role="radio" data-hs-act="tjob-then" data-skill="' + esc(o.k) + '"></button>'),
    patch: (b, o) => {
      text(b, o.k ? skillWord(o.k) : t('work.then_idle'));
      attr(b, 'title', o.k ? t('work.then_train_tip', { skill: skillWord(o.k) }) : null);
      attr(b, 'aria-checked', String((then.train || '') === o.k));
      prop(b, 'disabled', !!v.pending);
    },
  });
}

/** A press on an On Completion option: ONE hr_job_then_set, its answer on the window's line. */
export function actThen(ctx, el, sc, repaint) {
  const cs = ctx.character, then = jobThenOf(cs);
  const skill = el.getAttribute('data-skill') || null;
  if (!then || sc.pending || (then.train || null) === skill) return true;
  runIntent(sc, repaint, () => setJobThen(ctx.account, cs, skill), t('work.then_saving'), () => (skill ? t('work.then_set', { skill: skillWord(skill) }) : t('work.then_cleared')), cs);
  return true;
}
