// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work.js — THE WORK WINDOW: THE JOBS LIST, THE WORK DAY AND THE TRADES (G).
//
// The bench cut (docs/design/redesign/09-crafting.md 4.17): the Work window's Jobs list IS the town work. There is no recipe to learn,
// no bench fee, no bench queue and no gathering node; a hero's trade Levels are its company's. Two tabs, so neither ledger needs a scroll
// bar (Tyler 10-18): Jobs, and the trades under Skills. The Great Hearth's fuel runs left with the old Inner Flame skill
// (lane/cloud-retire-flame-skill, 2026-12-05). Every number the server's:
//   the work day   today's town work left as the server counted it at its last settle (the `work_day` section)
//   the blocks     bought town work and its "buy daily" rule (./time-rule-pane.js; 1071-work-blocks.sql)
//   the Jobs list  every recipe the company may run, the server's whole-day quote, Start, Collect and Stop (./work-jobs.js)
//   the Hallmark   a crafted piece's step and reforge (./hallmark-pane.js), only while the server offers this hero one, and loaded then
//                  (lane/boot-doors2, the town's boot path, SITE-10)
//   the trades     the company's trade Levels, the server's `trade_jobs.trades` (./skills.js tradeLedger)
// Buttons are off while a press is in flight and wherever the server's numbers say no; the server re-checks all of it.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, attr } from '../../render/paint.js';
import { hoursWords, dayLeft } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { workDayOf, workDayLeftAt } from '../../session/trade-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { sayOff } from '../intent-words.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/wiki.js';
import { tradeLedger } from './skills.js';
import { workBlocksPaneHtml, patchWorkBlocksPane, actTimeRule } from './time-rule-pane.js';
import { jobsPaneHtml, patchJobsPane, actJobsPane, tradeNextLine, holdTyped, answerLine } from './work-jobs.js';
import { actBench, actFit } from './work-bench.js';
import { hallmarkOf } from '../../session/jewelry-sections.js';
import { paneDoor } from '../window-door.js';
import { JEWEL_STEP_BENCHES } from '../../data/jewelry.js';
import { holdAsks, leaveAsks } from '../armed-ask.js';
import { actPair } from '../pair-view.js';
import { uiIron } from '../../render/ui-skin.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';

/* THE NEW INTERFACE (?ui=iron): the Work screen as the owner approved it (./work-iron/body.js: the rack of trades, the board, the order by amount, the
   workstations), its words and its sheet fetched with it the first time it is drawn; players on today's look never load any of it. The body swaps
   the drawing and its own presses; the quotes, the intents and the work day above and below are one. */
const IRON = bodyLoader(new URL('./work-iron/body.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../styles/iron-work.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-work'));

const HALLMARK = paneDoor(new URL('./hallmark-pane.js', import.meta.url).href + new URL(import.meta.url).search);
const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) { s = holdAsks('skills-trade', { pending: false, msg: '', tab: 'jobs', cat: null, pick: null }, { hallmark: null, wblockConfirm: null, benchAsk: null }); SCRATCH.set(cs, s); } return s; };

/** The skeleton: the work day, the Jobs list, the bought work, the trades, the press's answer. */
export function renderWork(ctx) {
  if (ctx && ctx.doc && uiIron(ctx.doc)) return '<div class="hw-trade wk is-iron"></div>';
  const tab = (id, label) => '<button type="button" role="tab" class="hw-tab" data-hs-act="tab" data-tab="' + id + '">' + esc(label) + '</button>';
  /* the list scrolls, the press's answer stands under it in its own room (QA pass 10: stuck to the list's foot it lay over the rows) */
  return '<div class="hw-trade"><div class="hw-trade-list">'
    + '<div class="hw-tabs" role="tablist">' + tab('jobs', t('work.jobs_head')) + tab('skills', t('wiki.tab_skills')) + '</div>'
    + '<div class="hw-pane" data-pane="jobs">'
    /* the board (work-jobs.js): under the picked job's card, the bought work, the Hallmark, and the note that trade Levels are the
       company's (on this tab, where a trade's Level opens a job; the Skills tab fits a phone's sheet without it: AW-17) */
    + jobsPaneHtml('<section class="hw-hallmark" hidden>' + HALLMARK.html() + '</section>' + workBlocksPaneHtml(),
      '<p class="hs-note hw-work-company">' + esc(t('work.company_trades')) + '</p>',
      /* THE WORK DAY (1059-company-trades.sql): today's town work left, in the job's line while no job runs; the server stops the work */
      '<p class="hs-note hw-work-day" role="status"><span></span><span class="hw-work-resets"></span></p>')
    + '</div><div class="hw-pane hw-trade-ledger" data-pane="skills">' + tradeLedger() + '</div></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>';
}

renderWork.patch = function patchWork(body, ctx) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const root = body.querySelector('.hw-trade');
  if (root.classList.contains('is-iron')) {
    if (ctx.wm && typeof ctx.wm.takeTab === 'function') ctx.wm.takeTab('skills-trade');
    if (!IRON.body) { text(root, IRON.words()); IRON.load(() => ctx.refresh('skills-trade')); return; }
    IRON.body.patchIron(root, ctx, IRON.body.readOf(cs, sc));
    patchWorkBlocksPane(root, IRON.body.pickedCtx(ctx, sc), sc);
    patchHallmark(root, ctx, sc, cs);
    return;
  }
  /* a link to a job (goto.js) opens Jobs; a link that names a trade, Skills */
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('skills-trade') : null;
  if (want) sc.tab = want === 'jobs' ? 'jobs' : 'skills';
  for (const b of root.querySelectorAll('.hw-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === sc.tab));
  for (const p of root.querySelectorAll('.hw-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === sc.tab);
  /* THE WORK DAY: the server's, run on from its watermark by the server's clock while a job works (B-06: it read the whole day until collect) */
  const day = workDayOf(cs);
  const srv = serverNowOf(cs);
  const leftMs = day ? workDayLeftAt(cs, Number.isFinite(srv) ? srv : Date.now()) : 0;
  const dayEl = root.querySelector('.hw-work-day');
  /* the day ends at the server's next UTC midnight (src/core/work-day.js), said as the time left */
  text(dayEl.firstElementChild, !day ? '' : leftMs > 0 ? t('work.day_left', { left: hoursWords(leftMs) }) : t('work.day_done'));
  text(dayEl.lastElementChild, day ? t('work.day_resets', { left: dayLeft(srv) }) : '');   // a phone has no room for it (work.css)
  cls(dayEl, 'is-off', !day);
  /* the bought work stands under the picked job's card, beside the Start it feeds (lane/work-tab) */
  cls(root.querySelector('.hw-jobs'), 'is-spent', !!day && leftMs <= 0);
  patchWorkBlocksPane(root, ctx, sc);
  patchJobsPane(root, ctx, sc);
  patchHallmark(root, ctx, sc, cs);
  /* the trades' next line is the Jobs list's own (work-jobs.js tradeNextLine), so the two never disagree (QA pass 14) */
  tradeLedger.patch(root, ctx, tradeNextLine);
  text(root.querySelector('.hh-intent-msg'), answerLine(sc));
  cls(root, 'is-pending', sc.pending);
};

/* a press on an off Start reaches act (below) */
/* a crafted piece's Hallmark or reforge, while the server offers this hero one at that bench (both drawings hold the pane's room) */
function patchHallmark(root, ctx, sc, cs) {
  const h = hallmarkOf(cs), bench = JEWEL_STEP_BENCHES.find((s) => !!h && h.offers.concat(h.reforges).some((o) => o.skill === s));
  const mark = root.querySelector('.hw-hallmark');
  if (!mark.firstChild) mark.innerHTML = HALLMARK.html();
  prop(mark, 'hidden', !bench);
  const pane = bench ? HALLMARK.show(mark, (m) => m.hallmarkPaneHtml(), () => ctx.refresh('skills-trade')) : null;
  if (pane) pane.patchHallmarkPane(root, ctx, sc, bench);
}

renderWork.events = Object.freeze(['pointerdown']);
/* ...and a job's Amount answers on change (work-jobs.js tjob-count; QA pass 15) */
/* `input`: a count being typed is quoted once the typing rests (playtest loops 6 and 7: 40 typed over "Makes 143 · 3 h 59 m") */
renderWork.events = Object.freeze([...(renderWork.events || []), 'change', 'input']);
/* ...and the new Work screen's "Train after this job" shows its tip on hover (work-iron/order.js) */
renderWork.events = Object.freeze([...renderWork.events, 'mouseover', 'mouseout']);
const TYPING_MS = 250;

renderWork.act = function actWork(ctx, body, action, ev, el) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const repaint = () => renderWork.patch(body, ctx);
  if (uiIron(ctx.doc)) {
    if (action.indexOf('wblock-') === 0 || action === 'time-rule') return ev.type === 'click' && !!IRON.body && actTimeRule(IRON.body.pickedCtx(ctx, sc), action, el, sc, repaint);
    const pane = action.indexOf('hallmark-') === 0 && ev.type === 'click' ? HALLMARK.shown(body.querySelector('.hw-hallmark')) : null;
    if (pane) return pane.actHallmarkPane(ctx, action, el, sc, repaint);
    if (actPair(ctx, action, ev, el)) return true;   // a Masterwork's Compare (./work-iron/who-gains.js)
    return !!IRON.body && IRON.body.actIron(ctx, body, sc, action, ev, el, repaint);
  }
  /* A PRESS ON A START THAT IS OFF (QA pass 14: "Job started" stood over a press that started nothing): its why replaces the window's line, as
     the Shop's Buy does (breaker BR3). Nothing is sent. */
  if (ev.type === 'pointerdown') {
    const why = ['work-go', 'tjob-collect', 'tjob-bench'].includes(action) && el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null;
    if (why) sayOff(sc, repaint, why);
    /* ...and a Start pressed over a count typed and not yet in is taken now (work-jobs.js holdTyped: the row moves under the press) */
    else if (action === 'work-go' && !el.disabled) holdTyped(ctx, el, sc);
    return false;
  }
  if (ev.type === 'input') {
    if (action !== 'tjob-count') return false;
    clearTimeout(sc.typing);
    sc.typing = setTimeout(() => { if (el.isConnected && el.value) actJobsPane(ctx, action, el, sc, repaint); }, TYPING_MS);
    return false;
  }
  if (ev.type === 'change') clearTimeout(sc.typing);
  if (ev.type === 'change' && action === 'tjob-fit') return actFit(ctx, el, sc, repaint);
  if (ev.type === 'change') return action === 'tjob-count' ? actJobsPane(ctx, action, el, sc, repaint) : false;
  if (ev.type !== 'click') return false;
  if (action === 'tab') { sc.tab = el.getAttribute('data-tab'); leaveAsks('skills-trade'); repaint(); return true; }
  if (action.indexOf('wblock-') === 0 || action === 'time-rule') return actTimeRule(ctx, action, el, sc, repaint);
  const pane = action.indexOf('hallmark-') === 0 ? HALLMARK.shown(body.querySelector('.hw-hallmark')) : null;
  if (pane) return pane.actHallmarkPane(ctx, action, el, sc, repaint);
  if (action === 'tjob-fit') return false;   // the picker opening: its change is the press
  if (action.indexOf('tjob-bench') === 0) return actBench(ctx, action, el, sc, repaint);
  if (action === 'work-go' || action.indexOf('tjob-') === 0) return actJobsPane(ctx, action, el, sc, repaint);
  return false;
};
