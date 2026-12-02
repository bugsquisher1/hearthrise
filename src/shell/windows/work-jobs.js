// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-jobs.js — THE JOBS LIST: THE TOWN WORK (lane/k1-job-slice, supabase/migrations/1073-k1-job-slice.sql;
//   docs/design/redesign/09-crafting.md sections 4.9, 6 and 4.17: the Work window's Jobs list is the town work).
//
// The Work window's body under the work day, shown while the server sends the `trade_jobs` section (src/session/trade-sections.js; the
// bench cut's last statement lights it). Every number is the SERVER's:
//   the line    the running job, its count and the time left to the server's own end (a display countdown: nothing spends it, and the
//               next envelope replaces it), with Collect (on once the server's end has come; the server still says not_due before its
//               own clock does) and Stop (now: the server lands what is done and returns the rest)
//   the why     (hw-jobs-why) why every Start is off: the hero hunts, trains or fuels the Hearth (job-words.js), or the last read was refused
//               or lost (then it is asked again on its own)
//   the rows    (src/session/job-quotes.js jobListOf, the one reader of a job's quote; "Loading…" until it has the list, and a row with no
//               quote yet says so with its Start off) each recipe the company may run, its inputs a set, and the server's whole-day quote (how many, the fee, the hours) or
//               why it is shut (the trade Level, the band's depth record, the day used, the materials). Start sends exactly that quote.
// Buttons are off while a press is in flight, while a job runs, and wherever the quote is a refusal; the server re-checks all of it.
// ════════════════════════════════════════════════════════════════════════
import { tradeJobsOf } from '../../session/trade-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { jobListOf, askJobQuotes } from '../../session/job-quotes.js';
import { goldOf, heldOf } from '../../session/item-sections.js';
import { startTradeJob, endTradeJob } from '../../session/trade-intents.js';
import { TRADES } from '../../data/trades.js';
import { jobRecipes } from '../../core/trades.js';
import { text, cls, prop, attr, rows, element } from '../../render/paint.js';
import { patchParts, placesParts } from '../goto.js';
import { shutWords, shortOf, feeShort, startJobBlock, shortfallWords, nothingMadeWords } from '../job-words.js';
import { whole, gold, hoursWords, listWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName, itemNameFor, itemIconHtml } from '../widgets/bits.js';
import { runIntent, refusalWords } from '../intent-words.js';
import { t } from '../../render/player-text.js';

/* the panes that have asked for their quotes since they were built: a new pane is a window just opened */
const OPENED = new WeakSet();
const tradeName = (id) => (TRADES[id] && TRADES[id].name) || id;
/* GOODS A TRY (lane/kit-sizes): the catalogue's `out` a recipe (core/trades.js setGoods, the one source the server's hr_trade_recipes is
   generated from). Display only: it names what a try is; every count and price on the row is the server's quote. */
let PER = null;
export const perTryOf = (id) => { if (!PER) PER = new Map(jobRecipes().map((r) => [r.id, r.out])); return PER.get(id) || 1; };

/** WHICH ROWS SHOW (QA pass 8: a Level 7 hero's list ran to Level 81): every row the server quotes open, and of the shut ones only each
    trade's NEXT unlock (its lowest shut Level), so the list says what comes next without the whole ladder. Answers { shown, hidden }. */
export function foldRows(rows, isOpen) {
  const next = {};
  for (const r of rows) if (!isOpen(r)) next[r.trade] = Math.min(next[r.trade] ?? Infinity, r.rLevel);
  const shown = rows.filter((r) => isOpen(r) || r.rLevel <= next[r.trade]);
  return { shown, hidden: rows.length - shown.length };
}

/** The pane's skeleton (inside the Work window, under the bought work). */
export function jobsPaneHtml() {
  return '<div class="hw-jobs" hidden>'
    + '<div class="hw-burying hw-jobs-now" role="status"><span class="hw-burying-q"></span>'
    + '<button type="button" class="hh-tool" data-hs-act="tjob-collect" title="' + esc(t('work.job_collect_tip')) + '">' + esc(t('work.job_collect')) + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="tjob-stop" title="' + esc(t('work.job_stop_tip')) + '">' + esc(t('work.job_stop')) + '</button></div>'
    + '<p class="hs-note hw-jobs-last" role="status"></p><p class="hh-empty hw-jobs-loading" role="status">' + esc(t('share.state_unread')) + '</p>'
    /* every Start off, said once over the rows: the hero is out or at the Hearth, or the last read was refused or lost */
    + '<p class="hw-why hw-jobs-why" role="status"></p><ul class="hw-ledger hw-work-rows hw-jobs-rows"></ul><p class="hs-note hw-jobs-more"></p></div>';
}

/* A JOB IS A GENRE ROW (the work row's layout, windows.css .hw-work-row): what it makes is the row's icon, its name with the trade Level
   that opens it ("Lv 11") on its first line, what one attempt uses under it, then the server's quote or why it is shut; Start at the right.
   data-hs-find: a link to this job (the bag's Cook, an item's "Made with", the coach: src/shell/goto.js) brings this row into view. */
function rowHtml(g, r) {
  return '<li class="hw-line hw-work-row hw-job" data-id="' + esc(r.id) + '" data-hs-find="' + esc(r.id) + '">'
    + '<span class="hw-ico" title="' + esc(itemName(r.face)) + '">' + itemIconHtml(g, r.face) + '</span>'
    + '<span class="hw-line-name"><span class="hw-work-top"><b class="hw-job-name"></b><small class="hw-work-lv">' + esc(t('work.row_level', { skill: tradeName(r.trade), level: r.rLevel })) + '</small></span>'
    + '<small class="hw-job-inputs"></small><small class="hw-job-quote hw-work-why"></small></span>'
    + '<button type="button" class="hh-tool hw-work-go" data-hs-act="work-go" data-id="' + esc(r.id) + '">' + esc(t('work.job_start')) + '</button></li>';
}

/** AN OPEN ROW'S QUOTE IN WORDS (QA pass 7): the server's count is the TRIES the time left fits (1109), and `made` the goods they should
    make (a miss makes nothing, a meal set makes an hour of them), so a row says "Makes about 15 from 20 tries" when the two differ and
    "Makes 20" when they agree; the time counts the standing work rule's blocks when the server says it does. Every number the server's. */
export function quoteWords(q, hours, per = 1) {
  const about = Number.isSafeInteger(q.made) && q.made !== q.count;
  const kit = about && per > 1;
  const key = kit ? (q.fee > 0 ? 'work.job_quote_kit' : 'work.job_quote_kit_free')
    : about ? (q.fee > 0 ? 'work.job_quote_about' : 'work.job_quote_about_free') : (q.fee > 0 ? 'work.job_quote' : 'work.job_quote_free');
  const words = t(key, { count: whole(q.count), made: whole(about ? q.made : q.count), per: whole(per), fee: gold(q.fee), hours });
  return q.ruleMs > 0 ? words + ' · ' + t('work.job_quote_rule') : words;
}

/* Why the list has no say now: the server's refusal in the trades' words (a Game Master's account, not open yet), or that it is asked again. */
const offWords = (why) => (why === 'rate_limited' ? t('work.jobs_fast') : why === 'lost' ? t('work.jobs_lost') : refusalWords(why, 'trade_job'));
const poorOf = (q, purse) => !!q && q.ok && q.fee > 0 && purse !== null && q.fee > purse;
/* May this row's Start be pressed? Its quote is open and paid for, the list is the server's last word, no job runs and the hero is free. The
   button's `disabled` and the press itself (actJobsPane) both ask this. */
const startable = (r, v) => !!(r.quote && r.quote.ok) && !poorOf(r.quote, v.purse) && !v.job && !v.off && !v.why;

function patchRow(cs, li, r, sc, v) {
  text(li.querySelector('.hw-job-name'), r.name);
  const ins = Object.entries(r.inputs).map(([id, n]) => whole(n) + ' ' + itemNameFor(id, n));
  text(li.querySelector('.hw-job-inputs'), ins.length ? t('work.job_inputs', { list: listWords(ins) }) : '');
  const q = r.quote;
  const hours = q && q.ok && q.lenMs !== null ? hoursWords(q.lenMs) : '';
  /* a purse under the fee on screen: no press, until the quotes are read again at the purse it has now (job-quotes.js) */
  const poor = poorOf(q, v.purse);
  const short = shortOf(r, v.held);
  const said = !q ? t('share.state_unread') : !q.ok ? shutWords(cs, r) : poor ? feeShort(cs, q.fee)
    : quoteWords(q, hours, perTryOf(r.id));
  patchParts(li.querySelector('.hw-job-quote'), short ? [short.head + (short.places.length ? ' · ' : '')].concat(short.places.length ? placesParts(short.places).slice(0, -1) : []) : [said]);
  prop(li.querySelector('[data-hs-act="work-go"]'), 'disabled', !startable(r, v) || sc.pending);
  cls(li, 'is-off', !(q && q.ok) || poor);
  cls(li, 'is-locked', !(q && q.ok) || poor);
  /* the running job's own row reads as on (the line above has its Stop) */
  cls(li, 'is-on', !!v.job && v.job.recipe === r.id);
  cls(li.querySelector('.hw-work-lv'), 'is-short', !!q && q.error === 'rung_locked');
}

/** Patch the pane in place (the Work window's patch). */
export function patchJobsPane(root, ctx, sc) {
  const cs = ctx.character;
  const pane = root.querySelector('.hw-jobs');
  if (!pane) return;
  const s = tradeJobsOf(cs);
  attr(pane, 'hidden', s ? null : '');
  if (!s) return;
  askJobQuotes(ctx.account, cs, !OPENED.has(pane), () => { if (typeof ctx.refresh === 'function') ctx.refresh('skills-trade'); });
  OPENED.add(pane);
  /* the countdown runs on the server's clock (the session's offset), never this machine's: display only */
  const srv = serverNowOf(cs);
  const now = Number.isFinite(srv) ? srv : Date.now();
  const job = s.job;
  const line = pane.querySelector('.hw-jobs-now');
  cls(line, 'is-on', !!job);
  const done = !!job && (job.due || now >= job.endsAt);
  text(line.querySelector('.hw-burying-q'), !job ? '' : done ? t('work.job_due', { name: job.name })
    : t('work.job_now', { name: job.name, count: whole(job.count), left: hoursWords(Math.max(0, job.endsAt - now)) }));
  prop(line.querySelector('[data-hs-act="tjob-collect"]'), 'disabled', !done || sc.pending);
  prop(line.querySelector('[data-hs-act="tjob-stop"]'), 'disabled', !job || done || sc.pending);
  const list = jobListOf(cs);
  const last = list.last;
  const made = last ? [whole(last.plain + last.fine + last.master)] : [];
  if (last && last.fine) made.push(t('work.job_last_fine', { n: whole(last.fine) }));
  if (last && last.master) made.push(t('work.job_last_master', { n: whole(last.master) }));
  const short = shortfallWords(last);
  const lastRecipe = last ? list.rows.find((r) => r.id === last.recipe) : null;
  text(pane.querySelector('.hw-jobs-last'), !last || job ? '' : nothingMadeWords(last) || t('work.job_last', { made: made.join(', '),
    name: last.face ? itemNameFor(last.face, last.plain + last.fine + last.master) : last.name,
    xp: whole(last.xp), trade: lastRecipe ? tradeName(lastRecipe.trade) : '' }) + (short ? ' · ' + short : ''));
  /* WHAT THE HERO CAN START, FIRST (the bench's old Can make order; played on a local world: a new hero's list opened on five shut
     imbuements and its Cook Shrimp sat below the fold): the jobs the server quotes open, then the shut ones, each by the Level that
     opens it, the server's order kept between equals. Display order only: every row and number is the server's. */
  const purse = goldOf(cs);
  const open = (r) => (r.quote && r.quote.ok && !poorOf(r.quote, purse) ? 1 : 0);
  cls(pane.querySelector('.hw-jobs-loading'), 'is-on', list.loading);
  const v = { purse, job, off: list.off, why: startJobBlock(cs), held: heldOf(cs) || {} };
  text(pane.querySelector('.hw-jobs-why'), v.why || (list.off && !list.loading ? offWords(list.why) : ''));
  const fold = foldRows(list.rows, (r) => !!(r.quote && r.quote.ok));
  const order = fold.shown.slice().sort((a, b) => open(b) - open(a) || a.rLevel - b.rLevel);
  text(pane.querySelector('.hw-jobs-more'), fold.hidden > 0 ? t('work.jobs_more', { n: whole(fold.hidden) }) : '');
  rows(pane.querySelector('.hw-jobs-rows'), order, {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, rowHtml(ctx.glyphs, r)),
    patch: (li, r) => patchRow(cs, li, r, sc, v),
  });
}

/** A press in the pane (the window routes its `tjob-*` clicks here); true when handled. */
export function actJobsPane(ctx, action, el, sc, repaint) {
  const cs = ctx.character;
  const s = tradeJobsOf(cs);
  if (!s) return true;
  if (action === 'work-go') {
    const list = jobListOf(cs), r = list.rows.find((x) => x.id === el.getAttribute('data-id'));
    if (!r || !startable(r, { purse: goldOf(cs), job: s.job, off: list.off, why: startJobBlock(cs) })) { repaint(); return true; }
    runIntent(sc, repaint, () => startTradeJob(ctx.account, cs, r.id, r.quote.count, r.quote.fee), t('work.job_starting'), () => t('work.job_started'), cs);
    return true;
  }
  if (action === 'tjob-collect') {
    if (!s.job) return true;
    runIntent(sc, repaint, () => endTradeJob(ctx.account, cs, false), t('work.job_collecting'), () => t('work.job_collected'), cs);
    return true;
  }
  if (action === 'tjob-stop') {
    if (!s.job) return true;
    runIntent(sc, repaint, () => endTradeJob(ctx.account, cs, true), t('work.job_stopping'), () => t('work.job_stopped'), cs);
    return true;
  }
  return false;
}
