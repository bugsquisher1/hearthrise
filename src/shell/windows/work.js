// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work.js — THE WORK WINDOW: THE JOBS LIST, THE WORK DAY, THE HEARTH AND THE TRADES (G).
//
// The bench cut (docs/design/redesign/09-crafting.md 4.17): the Work window's Jobs list IS the town work. There is no recipe to learn,
// no bench fee, no bench queue and no gathering node; a hero's trade Levels are its company's. Two tabs, so neither ledger needs a scroll
// bar (Tyler 10-18): Jobs, and the trades under Skills. Every number the server's:
//   the hearth     a run of fuel into the Great Hearth the server's pointer holds (the bridge until the company flame lights, 4.13 row 3:
//                  started from the bag's Burn, windows/inventory/bury.js), its line and its Stop; hidden while none burns
//   the work day   today's town work left as the server counted it at its last settle (the `work_day` section)
//   the blocks     bought town work and its "buy daily" rule (./time-rule-pane.js; 1071-work-blocks.sql)
//   the Jobs list  every recipe the company may run, the server's whole-day quote, Start, Collect and Stop (./work-jobs.js)
//   the Hallmark   a crafted piece's step and reforge (./hallmark-pane.js), only while the server offers this hero one, and loaded then
//                  (lane/boot-doors2, the town's boot path, SITE-10)
//   the trades     the company's trade Levels, the server's `trade_jobs.trades` (./skills.js tradeLedger)
// Buttons are off while a press is in flight and wherever the server's numbers say no; the server re-checks all of it.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, attr } from '../../render/paint.js';
import { hoursWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { workDayOf, workDayLeftAt } from '../../session/trade-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { runIntent, sayOff } from '../intent-words.js';
import { t } from '../../render/player-text.js';
import { tradeLedger } from './skills.js';
import { workBlocksPaneHtml, patchWorkBlocksPane, actTimeRule } from './time-rule-pane.js';
import { jobsPaneHtml, patchJobsPane, actJobsPane, tradeNextLine, holdTyped } from './work-jobs.js';
import { hallmarkOf } from '../../session/jewelry-sections.js';
import { paneDoor } from '../window-door.js';
import { JEWEL_STEP_BENCHES } from '../../data/jewelry.js';
import { buryLine, buryingOf, stopBury } from './inventory/bury.js';
import { holdAsks, leaveAsks } from '../armed-ask.js';

const HALLMARK = paneDoor(new URL('./hallmark-pane.js', import.meta.url).href + new URL(import.meta.url).search);
const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('skills-trade', { pending: false, msg: '', tab: 'jobs' }, { hallmark: null, wblockConfirm: null }); SCRATCH.set(cs, s); } return s; };

/** The skeleton: the hearth's line, the work day, the Jobs list, the bought work, the trades, the press's answer. */
export function renderWork() {
  const tab = (id, label) => '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="' + id + '">' + esc(label) + '</button>';
  /* the list scrolls, the press's answer stands under it in its own room (QA pass 10: stuck to the list's foot it lay over the rows) */
  return '<div class="hw-trade"><div class="hw-trade-list">'
    + '<div class="hw-tabs" role="tablist">' + tab('jobs', t('work.jobs_head')) + tab('skills', t('wiki.tab_skills')) + '</div>'
    + '<div class="hw-pane" data-pane="jobs">'
    /* THE GREAT HEARTH'S FUEL RUN (the bag starts it; its Stop is here and under the bag) */
    + '<div class="hw-burying hw-work-now" role="status"><span class="hw-burying-q"></span><button type="button" class="hh-tool" data-hs-act="work-stop">' + t('controls.stop') + '</button></div>'
    /* THE WORK DAY (1059-company-trades.sql): today's town work left; nothing gates on it here, the server stops the work */
    + '<p class="hs-note hw-work-day" role="status"></p>'
    + jobsPaneHtml()
    + '<section class="hw-hallmark" hidden>' + HALLMARK.html() + '</section>'
    /* on this tab, where a trade's Level opens a job (the Skills tab fits a phone's sheet without it: AW-17), under the list it explains (QA pass 14:
       over it, it pushed the first job past a 667x375 sheet) */
    + '<p class="hs-note hw-work-company">' + esc(t('work.company_trades')) + '</p>'
    /* THE BOUGHT WORK AT THE LIST'S FOOT (QA pass 14: at 844x390 it stood over every job and no Start showed unscrolled); patch lifts it under the day once the day is spent */
    + workBlocksPaneHtml()
    + '</div><div class="hw-pane hw-trade-ledger" data-pane="skills">' + tradeLedger() + '</div></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

renderWork.patch = function patchWork(body, ctx) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const root = body.querySelector('.hw-trade');
  /* a link to a job (goto.js) opens Jobs; a link that names a trade, Skills */
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('skills-trade') : null;
  if (want) sc.tab = want === 'jobs' ? 'jobs' : 'skills';
  for (const b of root.querySelectorAll('.hw-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === sc.tab));
  for (const p of root.querySelectorAll('.hw-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === sc.tab);
  /* The hearth's line: the run of fuel the server's pointer burns, with its Stop. Nothing else is its to stop (a training session's Stop is
     the Training window's and the hunt bar's; a job's line is the Jobs list's own, below). */
  const line = buryingOf(cs) ? buryLine(cs) : '';
  const now = root.querySelector('.hw-work-now');
  cls(now, 'is-on', !!line);
  text(now.querySelector('.hw-burying-q'), line);
  prop(now.querySelector('button'), 'disabled', sc.pending || !line);
  /* THE WORK DAY: the server's, run on from its watermark by the server's clock while a job works (B-06: it read the whole day until collect) */
  const day = workDayOf(cs);
  const srv = serverNowOf(cs);
  const leftMs = day ? workDayLeftAt(cs, Number.isFinite(srv) ? srv : Date.now()) : 0;
  const dayEl = root.querySelector('.hw-work-day');
  text(dayEl, !day ? '' : leftMs > 0 ? t('work.day_left', { left: hoursWords(leftMs), cap: hoursWords(day.capMs) }) : t('work.day_done'));
  cls(dayEl, 'is-off', !day);
  /* a spent day's next press is a block, so the block stands under the day; with work left, the first job does */
  const blocks = root.querySelector('.hw-work-blocks'), above = day && leftMs <= 0 ? dayEl : root.querySelector('.hw-work-company');
  if (above.nextElementSibling !== blocks) above.after(blocks);
  patchWorkBlocksPane(root, ctx, sc);
  patchJobsPane(root, ctx, sc);
  /* a crafted piece's Hallmark or reforge, while the server offers this hero one at that bench */
  const h = hallmarkOf(cs), bench = JEWEL_STEP_BENCHES.find((s) => !!h && h.offers.concat(h.reforges).some((o) => o.skill === s));
  const mark = root.querySelector('.hw-hallmark');
  prop(mark, 'hidden', !bench);
  const pane = bench ? HALLMARK.show(mark, (m) => m.hallmarkPaneHtml(), () => ctx.refresh('skills-trade')) : null;
  if (pane) pane.patchHallmarkPane(root, ctx, sc, bench);
  /* the trades' next line is the Jobs list's own (work-jobs.js tradeNextLine), so the two never disagree (QA pass 14) */
  tradeLedger.patch(root, ctx, tradeNextLine);
  text(root.querySelector('.hh-intent-msg'), sc.msg);
  cls(root, 'is-pending', sc.pending);
};

/* a press on an off Start reaches act (below) */
renderWork.events = Object.freeze(['pointerdown']);
/* ...and a job's Amount answers on change (work-jobs.js tjob-count; QA pass 15) */
renderWork.events = Object.freeze([...(renderWork.events || []), 'change']);

renderWork.act = function actWork(ctx, body, action, ev, el) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => renderWork.patch(body, ctx);
  /* A PRESS ON A START THAT IS OFF (QA pass 14: "Job started" stood over a press that started nothing): its why replaces the window's line, as
     the Shop's Buy does (breaker BR3). Nothing is sent. */
  if (ev.type === 'pointerdown') {
    const why = action === 'work-go' && el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null;
    if (why) sayOff(sc, repaint, why);
    /* ...and a Start pressed over a count typed and not yet in is taken now (work-jobs.js holdTyped: the row moves under the press) */
    else if (action === 'work-go' && !el.disabled) holdTyped(ctx, el, sc);
    return false;
  }
  if (ev.type === 'change') return action === 'tjob-count' ? actJobsPane(ctx, action, el, sc, repaint) : false;
  if (ev.type !== 'click') return false;
  if (action === 'tab') { sc.tab = el.getAttribute('data-tab'); leaveAsks('skills-trade'); repaint(); return true; }
  if (action === 'work-stop') {
    if (buryingOf(cs)) stopBury(cs, sc, (fn, busy, done) => runIntent(sc, repaint, fn, busy, done, cs));
    return true;
  }
  if (action.indexOf('wblock-') === 0 || action === 'time-rule') return actTimeRule(ctx, action, el, sc, repaint);
  const pane = action.indexOf('hallmark-') === 0 ? HALLMARK.shown(body.querySelector('.hw-hallmark')) : null;
  if (pane) return pane.actHallmarkPane(ctx, action, el, sc, repaint);
  if (action === 'work-go' || action.indexOf('tjob-') === 0) return actJobsPane(ctx, action, el, sc, repaint);
  return false;
};
