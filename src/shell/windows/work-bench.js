// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-bench.js — A JOB'S TOOL AND ITS WORKSTATION, IN THE JOBS BOARD'S CARD (1502-work-benches.sql, 1523-work-tools.sql).
//
// Drawn only while the server's jobs read carries `work` (hr_flags work_benches lit); dark, the card is as it was. Every number is the server's:
//   the tool         how much work the trade's tool has left, or what the start takes to replace it (the quote's own `work`)
//   its fitting      the one the trade's tool takes, picked here, with the time left on it or what the start takes from Storage (1693-tool-fittings.sql).
//                    One the company has none of can't be picked. On a sheet it stands once one is owned
//   the workstation  the tier the account owns and the next one: the trade Level that opens it, or its price and Buy. Buy opens a question with
//                    that price; the yes sends ONE hr_bench_buy_shown, refused if the price or the materials moved. On a sheet it stands only once the tier can be bought
//   its goods        what the tier takes besides gold (1676-bench-goods.sql), from Storage and the bag: required, owned and missing. On a sheet they
//                    come with the question, so Buy opens it whatever is short, and the yes is off with the reason
// The new interface draws its own (work-iron/); this is today's window, which phones keep.
// ════════════════════════════════════════════════════════════════════════
import { TRADES, KINDS, WORK_BENCHES, toolItemOf } from '../../data/trades.js';
import { yieldPm } from '../../core/trades.js';
import { goldOf, heldOf } from '../../session/item-sections.js';
import { tradeJobsOf } from '../../session/trade-sections.js';
import { jobListOf, askAgain, keepPick } from '../../session/job-quotes.js';
import { buyBench, setFit } from '../../session/trade-intents.js';
import { text, cls, prop, attr, markup } from '../../render/paint.js';
import { whole, gold, hoursWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName, itemNameFor, itemIconHtml } from '../widgets/bits.js';
import { runIntent } from '../intent-words.js';
import { feeShort, benchName, usableWords } from '../job-words.js';
import { fitEffect } from '../item-lore.js';
import { t } from '../../render/player-text.js';

const benchOf = (work, trade) => (work && Object.hasOwn(WORK_BENCHES.trades, trade) ? work.benches.find((b) => b.trade === trade) || null : null);
/** What a tier takes besides gold, a row each: { id, need, have, missing }, over the bag and Storage as the server counts them. Pure. */
export function goodsRows(next, held) {
  return Object.entries(next.goods).map(([id, need]) => { const have = held[id] || 0; return { id, need, have, missing: Math.max(0, need - have) }; });
}

/** The goods as a table: Required, Owned, Missing; '' for a tier that takes gold alone. */
export function goodsHtml(rows) {
  if (!rows.length) return '';
  const cell = (n, off) => '<td' + (off ? ' class="is-off"' : '') + '>' + whole(n) + '</td>';
  return '<tr><th scope="col">' + ['work.bench_goods', 'work.bench_required', 'work.bench_owned', 'work.bench_missing'].map((k) => esc(t(k))).join('</th><th scope="col">') + '</th></tr>'
    + rows.map((r) => '<tr data-item="' + r.id + '"><th scope="row">' + esc(itemNameFor(r.id, r.need)) + '</th>' + cell(r.need) + cell(r.have) + cell(r.missing, r.missing > 0) + '</tr>').join('');
}

const askWords = (trade, next) => t(Object.keys(next.goods).length ? 'work.bench_ask_goods' : 'work.bench_ask', { name: benchName(trade, next.tier), gold: gold(next.price) });

/** The work left in a trade's tool, or null while its life is not known. One worn through is replaced by the next start, so that one's work is told, never
    "0m" beside a job that runs (week audit 103). Pure. */
export function toolLeft(work, trade) {
  const tr = work && work.trades ? work.trades[trade] : null, life = tr && tr.lifeMs ? tr.lifeMs : work && work.tool ? work.tool.lifeMs : null;
  return tr && life ? life - (tr.wornMs % life) : null;
}

/** What happens to a trade's tool once it wears, for its line's hover: from the server's life and price; null while the workstations are dark. Pure. */
export function toolTip(work, trade) {
  const tool = work && work.tool, own = (work && work.trades && work.trades[trade]) || {};
  if (!tool || !tool.lifeMs || tool.price === null) return null;
  return tool.wearsFrom ? t('work.tool_later', { level: whole(tool.wearsFrom), time: hoursWords(own.lifeMs || tool.lifeMs), gold: gold(tool.price) }) : t('work.tool_next', { gold: gold(tool.price) });
}

/** THE TOOL'S LINE: what this start takes to replace it, by where each comes from, else the work it has left; '' while the benches are dark. Pure. */
export function toolWords(work, r) {
  const own = work && work.trades[r.trade], item = TRADES[r.trade] ? toolItemOf(r.trade) : null, w = r.quote && r.quote.work;
  if (!own || !item) return '';
  if ((!w || w.tools < 1) && work.tool && work.tool.wearsFrom) return t('work.tool_new', { name: itemName(item), level: whole(work.tool.wearsFrom) });
  if (!w || w.tools < 1) return own.lifeMs === null ? '' : t('work.tool_left', { name: itemName(item), time: hoursWords(toolLeft(work, r.trade)) });
  const bought = w.tools - w.made, name = itemNameFor(item, w.tools), many = w.tools > 1 ? '_n' : '';
  if (bought < 1) return t('work.tool_stored' + many, { n: whole(w.tools), name });
  return w.made ? t('work.tool_mixed', { stored: whole(w.made), bought: whole(bought), name: itemNameFor(item, bought), gold: gold(w.toolGold) })
    : t('work.tool_replaced' + many, { n: whole(w.tools), name, gold: gold(w.toolGold) });
}

/** How many of 1,000 batches of row `r` succeed at its trade's Level with no fitting, by the trades' one curve; null for a job that never fails. */
export function rateOf(cs, r) {
  const jobs = tradeJobsOf(cs), tr = jobs && jobs.trades[r.trade], pm = tr && !(KINDS[r.kind] && KINDS[r.kind].sure) ? yieldPm(tr.level, r.rLevel) : null;
  return pm !== null && pm < 1000 ? pm : null;
}

/** A fitting and what it does, "Marking Brush: +20% trade XP". On a job that can fail (`rate`, rateOf's) the one for success says that job's own. Pure. */
export const fitSays = (f, rate) => t('work.fit_option', { name: itemName(f.item), effect: f.yieldPm < 1 || rate === null ? fitEffect(f)
  : t('work.fit_rate', { from: whole(Math.round(rate / 10)), to: whole(Math.round(Math.min(1000, rate + f.yieldPm) / 10)) }) });

/** The fitting's picker, an option each; `on`, the one picked, may always stand. A kind the company has none of is off. Pure. */
export const fitOptions = (fits, on, rate) => '<option value="">' + esc(t('work.fit_none')) + '</option>' + fits.map((f) => '<option value="' + esc(f.id) + '"'
  + (f.id !== on && f.leftMs < 1 && f.stock < 1 ? ' disabled' : '') + '>' + esc(fitSays(f, rate)) + '</option>').join('');

/** The line under it: the time left, what the start takes, or why it does nothing. `own`: the job's own (its quote's), else the trade's; `time` writes
    a length. Pure. */
export function fitWords(fits, own, time = hoursWords) {
  const f = own && fits.find((x) => x.id === own.id);
  if (!f) return fits.some((x) => x.leftMs > 0 || x.stock > 0) ? '' : t('work.fit_out', { name: t('work.fit_any') });
  if (own.idle) return t('work.fit_idle');
  if (!own.on) return t('work.fit_out', { name: itemNameFor(f.item, 2) });
  if (own.take > 0) return t('work.tool_stored' + (own.take > 1 ? '_n' : ''), { n: whole(own.take), name: itemNameFor(f.item, own.take) });
  return t(own.stock > 0 ? 'work.fit_left_n' : 'work.fit_left', { time: time(own.leftMs), n: whole(own.stock) });
}

/** The fitting's row, over the amount: it is picked before Start (work-jobs.js rowHtml). */
export const fitHtml = () => '<div class="hw-job-fit" hidden><label><span class="hw-job-fit-name">' + esc(t('work.fit_label')) + '</span>'
  + '<span class="hw-fit-pick"><span class="hw-fit-ico"></span><select class="hh-select" data-hs-act="tjob-fit" aria-label="' + esc(t('work.fit_label')) + '"></select></span></label><b class="hw-fit-on"></b><small></small></div>';

/** The tool's line and the workstation's, under Start. */
export const benchHtml = () => '<small class="hw-job-tool"></small><div class="hw-bench" hidden><p class="hw-bench-own"></p>'
  + '<p class="hw-bench-next"><span><b></b> <small></small></span><button type="button" class="hh-tool" data-hs-act="tjob-bench"></button></p><small class="hw-bench-now"></small><div class="hw-bench-pay"><table class="hw-bench-goods"></table>'
  + '<div class="hw-confirm" role="alertdialog" aria-label="' + esc(t('work.bench_confirm_label')) + '"><p class="hw-confirm-q"></p><div class="hw-confirm-do">'
  + '<button type="button" class="hw-primary" data-hs-act="tjob-bench-yes"></button>'
  + '<button type="button" class="hh-tool" data-hs-act="tjob-bench-no">' + esc(t('controls.cancel')) + '</button></div></div></div></div>';

/** Patch them in place. `r`: the row with the quote its Start would send; `job`: a job runs, so no start is quoted. */
export function patchBench(li, cs, r, sc, job, glyphs) {
  const work = jobListOf(cs).work, b = benchOf(work, r.trade), next = b && b.next, purse = goldOf(cs);
  const tool = li.querySelector('.hw-job-tool'), box = li.querySelector('.hw-bench');
  text(tool, job ? '' : toolWords(work, r));
  attr(tool, 'title', toolTip(work, r.trade));
  cls(tool, 'is-due', !!r.quote && !!r.quote.work && r.quote.work.tools > 0);
  patchFit(li.querySelector('.hw-job-fit'), work, r, sc, job, glyphs, rateOf(cs, r));
  attr(box, 'hidden', b ? null : '');
  attr(box, 'data-trade', b ? r.trade : null);
  if (!b) return;
  text(box.querySelector('.hw-bench-own'), benchName(r.trade, b.tier));
  attr(box.querySelector('.hw-bench-next'), 'hidden', next ? null : '');
  const goods = next ? goodsRows(next, heldOf(cs)) : [], lack = goods.find((g) => g.missing > 0);
  const lackWords = lack ? t('work.job_short_of', { need: whole(lack.need), item: itemNameFor(lack.id, lack.need), have: whole(lack.have) }) : null;
  markup(box.querySelector('.hw-bench-goods'), goodsHtml(goods));
  cls(box, 'is-open', !!next && next.open);
  /* the question is the one asked: another price, tier or trade takes it back */
  if (sc.benchAsk && (!next || !next.open || sc.benchAsk !== askWords(r.trade, next))) sc.benchAsk = null;
  const cf = box.querySelector('.hw-confirm'), yes = cf.querySelector('.hw-primary');
  cls(cf, 'is-on', !!sc.benchAsk);
  cls(box, 'is-asking', !!sc.benchAsk);
  cls(yes, 'is-on', !!sc.benchAsk);
  text(cf.querySelector('.hw-confirm-q'), sc.benchAsk || '');
  const now = usableWords(next);
  text(box.querySelector('.hw-bench-now'), now ? now.n + ' · ' + now.why : '');
  if (!next) return;
  const short = purse !== null && purse < next.price, buy = box.querySelector('[data-hs-act="tjob-bench"]');
  text(box.querySelector('.hw-bench-next b'), benchName(r.trade, next.tier));
  text(box.querySelector('.hw-bench-next small'), !next.open ? t('work.row_level', { skill: TRADES[r.trade].name, level: whole(next.opens) }) : short ? feeShort(cs, next.price) : lack ? t('work.job_short')
    : t('work.bench_speed', { pct: whole(Math.round((next.pacePm - 1000) / 10)) }));
  attr(buy, 'hidden', next.open ? null : '');
  text(buy, t('work.bench_buy', { gold: gold(next.price) }));
  text(yes, t('controls.buy'));
  prop(buy, 'disabled', !!sc.pending || !!sc.benchAsk);
  prop(yes, 'disabled', short || !!lack || !!sc.pending);
  attr(yes, 'data-off-why', short ? feeShort(cs, next.price) : lackWords);
}

/* A job runs, or its trade, Level or workstation shuts this one: no start here takes a fitting, so none is asked for. */
const SHUT = new Set(['rung_locked', 'band_locked', 'bench_locked']);

/** The fitting of row `r`'s trade: { fits, on, own }, `on` the one picked ('' for none), `own` the job's own reading of it (its quote's), else the
    trade's; null where nothing is picked. The new interface's board draws the same (work-iron/order.js). Pure. */
export function fitState(work, r, job) {
  const own = work && work.trades[r.trade], fits = own ? work.fits : [];
  if (!fits.length || job || (r.quote && SHUT.has(r.quote.error))) return null;
  const on = own.fit ? own.fit.id : '', q = r.quote && r.quote.work && r.quote.work.fit;
  return { fits, on, own: q && q.id === on ? q : own.fit };
}

function patchFit(row, work, r, sc, job, glyphs, rate) {
  const st = fitState(work, r, job), pick = row.querySelector('select');
  attr(row, 'hidden', st ? null : '');
  if (!st) return;
  const { fits, on } = st;
  cls(row, 'is-owned', !!on || fits.some((f) => f.leftMs > 0 || f.stock > 0));
  attr(pick, 'data-trade', r.trade);
  prop(pick, 'disabled', !!sc.pending);
  if (sc.pending) return;   // the pick just made stands until the server's answer replaces it
  markup(pick, fitOptions(fits, on, rate));
  prop(pick, 'value', on);
  const set = fits.find((f) => f.id === on);
  markup(row.querySelector('.hw-fit-ico'), set ? itemIconHtml(glyphs, set.item) : '<b aria-hidden="true">+</b>');
  text(row.querySelector('.hw-fit-on'), set ? fitSays(set, rate) : t('work.fit_option', { name: t('work.fit_label'), effect: t('work.fit_none') }));   // (a sheet's: its picker is the slot alone)
  const note = row.querySelector('small');
  text(note, fitWords(fits, st.own));
  cls(note, 'is-due', !(st.own && st.own.on && st.own.take < 1 && st.own.stock > 0));   // a sheet says it only so
}

/** A fitting picked (work.js routes the `tjob-fit` change here): ONE hr_work_fit_set, and the server's answer is what stands. */
export function actFit(ctx, el, sc, repaint) { return sendFit(ctx, ctx.character, { trade: el.getAttribute('data-trade'), id: el.closest('[data-id]').getAttribute('data-id') }, el.value || null, sc, repaint); }

/** Send the pick made on row `r`; true: handled. The amount picked on that row stays picked. */
export function sendFit(ctx, cs, r, fit, sc, repaint) {
  runIntent(sc, repaint, async () => {
    const again = keepPick(ctx.account, cs, r.id), ans = await setFit(ctx.account, cs, r.trade, fit);
    if (ans.ok) again(repaint);
    return ans;
  }, t('work.fit_setting'), () => '', cs);
  return true;
}

/** A press on the workstation (the window routes `tjob-bench*` here); true when handled. */
export function actBench(ctx, action, el, sc, repaint) {
  const cs = ctx.character, trade = el.closest('.hw-bench').getAttribute('data-trade');
  const b = benchOf(jobListOf(cs).work, trade), next = b && b.next && b.next.open ? b.next : null, was = sc.benchAsk;
  sc.benchAsk = null;
  if (action === 'tjob-bench' && next) { sc.benchAsk = askWords(trade, next); sc.msg = ''; }
  if (action !== 'tjob-bench-yes' || !next || was !== askWords(trade, next)) { repaint(); return true; }
  runIntent(sc, repaint, async () => {
    const r = await buyBench(ctx.account, cs, trade, next.tier, next.price, next.goods);
    askAgain(cs);   // the tier opens jobs and moves every pace; a refusal was made on an old list
    return r;
  }, t('work.bench_buying'), () => t('work.bench_bought', { name: benchName(trade, next.tier) }), cs);
  return true;
}
