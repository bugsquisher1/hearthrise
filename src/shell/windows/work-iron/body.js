// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/body.js — THE WORK SCREEN UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Work prototype, 2026-12-22 19:58Z):
// the nine trades hang on a rack, the picked trade's page and its jobs stand at the left, and the board at the right shows the job as a
// conversion (what goes in, the workstation or the place with the hero at it, what comes out) with the order under it.
//
// ../work.js fetches this body, its words (src/data/text/late/bench.js) and its sheet (src/styles/iron-work.css) the first time the window is
// drawn under the switch, and hands it every patch and press. The parts: ./order.js (the board: the conversion, the order by amount, the running
// job), ./benches.js (the workstation tiers). `sc` is the window's scratch (../work.js scratchOf), `sc.view` what only this drawing keeps: the
// trade, the job picked, the panel open. Every number is the server's: the quotes read (job-quotes.js), the trade_jobs and work_day sections.
// Nothing here prices, counts or gates; the server re-checks every press.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/bench.js';
import { text, cls, attr, prop, rows, element, style } from '../../../render/paint.js';
import { whole, hoursWords } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { TRADES } from '../../../data/trades.js';
import { workCategoryOf } from '../../../data/work-categories.js';
import { tradeJobsOf, workDayOf, workDayLeftAt } from '../../../session/trade-sections.js';
import { serverNowOf } from '../../../session/hunt-sections.js';
import { jobListOf, askJobQuotes } from '../../../session/job-quotes.js';
import { goldOf, heldOf } from '../../../session/item-sections.js';
import { leaveAsks } from '../../armed-ask.js';
import { shutWords, startJobBlock } from '../../job-words.js';
import { itemIconHtml } from '../../widgets/bits.js';
import { tradeProgress, tradeUnlockLine } from '../skills.js';
import { leadRow, answerLine } from '../work-jobs.js';
import { workBlocksPaneHtml } from '../time-rule-pane.js';
import { paintFaces } from '../shop-iron/parts.js';
import { patchBoard, actBoard } from './order.js';
import { tiersHtml, patchTiers, actTiers } from './benches.js';

/* THE RACK'S ORDER: the trades that ship, gathering first then making, as the prototype hung them */
export const RACK = Object.freeze(['mining', 'woodcutting', 'fishing', 'farming', 'cooking', 'smithing', 'woodcrafting', 'artificing', 'runecutting']);
const viewOf = (sc) => sc.view || (sc.view = { trade: null, pick: null, tiers: false, blocks: false, ask: null, typing: 0 });

/** What this drawing reads, once a patch: the sections and the quotes list. */
export const readOf = (cs, sc) => ({ cs, sc, jobs: tradeJobsOf(cs), list: jobListOf(cs), gold: goldOf(cs), held: heldOf(cs) || {}, day: workDayOf(cs) });

function build(root) {
  const tool = (id) => '<button type="button" role="tab" class="wk-tool" data-hs-act="wtrade" data-trade="' + id + '" aria-selected="false">'
    + '<i class="wk-hook" aria-hidden="true"></i><span class="wk-sign" style="background-image:url(' + new URL('../../../../assets/ui/iron/work/trade-' + id + '.png', import.meta.url).href + ')"></span>'
    + '<b class="wk-lv"></b><span class="wk-tn">' + esc(TRADES[id].name) + '</span></button>';
  root.innerHTML = '<div class="wk-rack" role="tablist" aria-label="' + esc(t('bench.rack_label')) + '">' + RACK.map(tool).join('') + '</div>'
    + '<div class="wk-main"><div class="wk-left">'
    + '<div class="wk-prog"><h3 class="wk-prog-name"></h3>' + IK.row(t('bench.level'), '', { cls: 'wk-prog-level' }) + IK.bar('xp', 0, '', 'mid') + IK.row(t('bench.next_unlock'), '', { sub: true, cls: 'wk-prog-next' }) + '</div>'
    + IK.sec(t('bench.jobs')) + '<ul class="wk-jobs" role="listbox"></ul></div>'
    + '<div class="wk-board"></div></div>'
    + '<div class="wk-foot">' + IK.row(t('bench.day_left'), '', { cls: 'wk-day' }) + '<span class="wk-resets"></span>'
    + IK.btn(t('bench.buy_time'), { act: 'wblocks', cls: 'wk-buytime' }) + IK.btn(t('bench.stations'), { act: 'wtiers', cls: 'wk-stations' }) + '</div>'
    + '<div class="wk-blocks" hidden>' + workBlocksPaneHtml() + '</div>'
    + '<section class="hw-hallmark" hidden></section>'
    + tiersHtml()
    + '<p class="wk-said hh-intent-msg" role="status" aria-live="polite"></p>';
}

/* A job's line in the list: its goods, its name, and in one short line why it is shut or that it works */
const jobHtml = (doc, g, r) => element(doc, '<li class="wk-job-li"><button type="button" role="option" class="wk-job" data-hs-act="wjob" data-id="' + esc(r.id) + '" data-hs-find="job:' + esc(r.id) + '">'
  + '<span class="wk-job-ic">' + itemIconHtml(g, r.face) + '</span><span class="wk-job-w"><b class="wk-job-name"></b><small class="wk-job-line"></small></span></button></li>');

/* THE TRADE SHOWN: the view's, else the running job's trade, else the first with an open job, else the rack's first */
function tradeOf(st, view) {
  if (view.trade && TRADES[view.trade]) return view.trade;
  const job = st.jobs && st.jobs.job;
  if (job && job.trade && RACK.includes(job.trade)) return job.trade;
  const open = st.list.rows.find((r) => r.quote && r.quote.ok && RACK.includes(r.trade));
  return open ? open.trade : RACK[0];
}

/* THE JOB PICKED: the view's when it is this trade's, else the running job's, else the trade's first open job, else its lead */
function pickOf(st, view, trade, shown) {
  const job = st.jobs && st.jobs.job;
  if (view.pick && shown.some((r) => r.id === view.pick)) return view.pick;
  if (job && shown.some((r) => r.id === job.recipe)) return job.recipe;
  const open = shown.find((r) => r.quote && r.quote.ok) || shown[0];
  return open ? open.id : null;
}

function patchProg(root, st, trade) {
  const prog = root.querySelector('.wk-prog'), tr = st.jobs && st.jobs.trades[trade];
  text(prog.querySelector('.wk-prog-name'), TRADES[trade].name);
  text(prog.querySelector('.wk-prog-level > b'), tr ? whole(tr.level) : '');
  const p = tr ? tradeProgress(tr) : null, bar = prog.querySelector('.ik-bar');
  style(bar.firstElementChild, 'width', p && p.need ? ((100 * p.into) / p.need).toFixed(2) + '%' : p ? '100%' : '0%');
  text(bar.querySelector('span'), p ? (p.need ? t('bench.xp_of', { into: whole(p.into), need: whole(p.need) }) : t('bench.xp_top')) : '');
  prop(bar, 'hidden', !p);
  /* the next job this trade opens: the quotes' lead row, else the catalogue's Level line until the quotes are read */
  const lead = leadRow(st.list.rows, trade), line = lead ? t('bench.next_at', { name: lead.name, level: whole(lead.rLevel) }) : tr ? tradeUnlockLine(trade, tr.level, tr.xp).one : '';
  text(prog.querySelector('.wk-prog-next > b'), line || (tr ? t('bench.next_none') : ''));
}

/** Draw the Work screen into its root. `st` is readOf's read. */
export function patchIron(root, ctx, st) {
  const cs = st.cs, sc = st.sc, view = viewOf(sc), doc = root.ownerDocument;
  if (!root.querySelector('.wk-rack')) build(root);
  askJobQuotes(ctx.account, cs, !root.hasAttribute('data-asked'), () => ctx.refresh('skills-trade'));
  attr(root, 'data-asked', '1');
  const trade = tradeOf(st, view), job = st.jobs && st.jobs.job;
  /* THE RACK: each trade's Level, the picked one lit, the one the hero works marked */
  for (const b of root.querySelectorAll('.wk-tool')) {
    const id = b.getAttribute('data-trade'), tr = st.jobs && st.jobs.trades[id];
    text(b.querySelector('.wk-lv'), tr ? t('bench.rack_level', { level: whole(tr.level) }) : '');
    attr(b, 'aria-selected', String(id === trade));
    cls(b, 'is-working', !!job && job.trade === id);
  }
  attr(root, 'data-trade', trade);
  attr(root, 'data-cat', workCategoryOf(trade));
  patchProg(root, st, trade);
  /* THE JOBS: this trade's rows in the server's order, every one it quotes (shut ones say why) */
  const shown = st.list.rows.filter((r) => r.trade === trade), pick = pickOf(st, view, trade, shown);
  rows(root.querySelector('.wk-jobs'), shown, { key: (r) => r.id, build: (r) => jobHtml(doc, ctx.glyphs, r), patch: (li, r) => {
    const b = li.firstElementChild;
    text(b.querySelector('.wk-job-name'), r.name);
    text(b.querySelector('.wk-job-line'), job && job.recipe === r.id ? t('bench.running') : shutWords(cs, r) || (r.quote && r.quote.ok ? '' : t('controls.loading')));
    cls(b, 'is-shut', !!(r.quote && !r.quote.ok));
    cls(b, 'is-working', !!job && job.recipe === r.id);
    attr(b, 'aria-selected', String(r.id === pick));
  } });
  prop(root.querySelector('.wk-jobs'), 'hidden', !shown.length);
  /* THE BOARD: the picked job as a conversion and its order (./order.js) */
  const r = shown.find((x) => x.id === pick) || null;
  patchBoard(root.querySelector('.wk-board'), ctx, st, view, r, { job, trade, block: startJobBlock(cs) });
  paintFaces(root, ctx);
  /* THE FOOT: the work day as the server counts it, run on by its clock while a job works; what is to come is a length (the owner, 2026-12-22) */
  const srv = serverNowOf(cs), now = Number.isFinite(srv) ? srv : Date.now(), left = st.day ? workDayLeftAt(cs, now) : null;
  text(root.querySelector('.wk-day > b'), !st.day ? '' : left > 0 ? hoursWords(left) : t('bench.day_none'));
  text(root.querySelector('.wk-resets'), st.day ? t('bench.day_resets', { left: hoursWords((Math.floor(now / 86400000) + 1) * 86400000 - now) }) : '');
  prop(root.querySelector('.wk-day'), 'hidden', !st.day);
  prop(root.querySelector('.wk-blocks'), 'hidden', !view.blocks);
  attr(root.querySelector('.wk-buytime'), 'aria-pressed', String(!!view.blocks));
  /* THE WORKSTATIONS panel over the board (./benches.js) */
  attr(root.querySelector('.wk-stations'), 'aria-pressed', String(!!view.tiers));
  patchTiers(root.querySelector('.wk-tiers'), ctx, st, view, trade);
  cls(root, 'is-tiers', !!view.tiers);
  cls(root, 'is-pending', !!sc.pending);
  text(root.querySelector('.wk-said'), answerLine(sc));
}

/** Every event ../work.js is asked about while the screen is drawn this way. `repaint` redraws the window. */
export function actIron(ctx, body, sc, action, ev, el, repaint) {
  const cs = ctx.character, view = viewOf(sc), st = readOf(cs, sc);
  if (actBoard(ctx, body, st, view, action, ev, el, repaint)) return true;
  if (ev.type !== 'click') return false;
  if (action === 'wtrade') { view.trade = el.getAttribute('data-trade'); view.pick = null; view.tiers = false; sc.msg = ''; leaveAsks('skills-trade'); repaint(); return true; }
  if (action === 'wjob') { view.pick = el.getAttribute('data-id'); sc.msg = ''; leaveAsks('skills-trade'); repaint(); return true; }
  /* a short order's press to the job that makes what it lacks (./order.js): that job's trade and row */
  if (action === 'wgoto') {
    const r = st.list.rows.find((x) => x.id === el.getAttribute('data-id'));
    if (r) { view.trade = r.trade; view.pick = r.id; sc.msg = ''; }
    repaint();
    return true;
  }
  if (action === 'wtiers') { view.tiers = !view.tiers; view.ask = null; sc.msg = ''; repaint(); return true; }
  if (action === 'wtiers-close') { view.tiers = false; view.ask = null; repaint(); return true; }
  if (action === 'wblocks') { view.blocks = !view.blocks; repaint(); return true; }
  return actTiers(ctx, st, view, action, el, repaint);
}
