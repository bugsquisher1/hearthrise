// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-bench.js — A JOB'S TOOL AND ITS WORKSTATION, IN THE JOBS BOARD'S CARD (1502-work-benches.sql, 1523-work-tools.sql).
//
// Drawn only while the server's jobs read carries `work` (hr_flags work_benches lit); dark, the card is as it was. Every number is the server's:
//   the tool         how much work the trade's tool has left, or what the start takes to replace it (the quote's own `work`)
//   the workstation  the tier the account owns and the next one: the trade Level that opens it, or its price and Buy. Buy opens a question with
//                    that price; the yes sends ONE hr_bench_buy, refused if the price moved. On a sheet it stands only once the tier can be bought
//   its goods        what the tier takes besides gold (1676-bench-goods.sql), from Storage and the bag: required, owned and missing. On a sheet they
//                    come with the question, so Buy opens it whatever is short, and the yes is off with the reason
// The new interface draws its own (work-iron/); this is today's window, which phones keep.
// ════════════════════════════════════════════════════════════════════════
import { TRADES, WORK_BENCHES, toolItemOf } from '../../data/trades.js';
import { goldOf, heldOf } from '../../session/item-sections.js';
import { jobListOf, askAgain } from '../../session/job-quotes.js';
import { buyBench } from '../../session/trade-intents.js';
import { text, cls, prop, attr, markup } from '../../render/paint.js';
import { whole, gold, hoursWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName, itemNameFor } from '../widgets/bits.js';
import { runIntent } from '../intent-words.js';
import { feeShort, benchName, usableWords } from '../job-words.js';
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

/** THE TOOL'S LINE: what this start takes to replace it, by where each comes from, else the work it has left; '' while the benches are dark. Pure. */
export function toolWords(work, r) {
  const own = work && work.trades[r.trade], item = TRADES[r.trade] ? toolItemOf(r.trade) : null, w = r.quote && r.quote.work;
  if (!own || !item) return '';
  if ((!w || w.tools < 1) && work.tool && work.tool.wearsFrom) return t('work.tool_new', { name: itemName(item), level: whole(work.tool.wearsFrom) });
  if (!w || w.tools < 1) return own.lifeMs === null ? '' : t('work.tool_left', { name: itemName(item), time: hoursWords(Math.max(0, own.lifeMs - own.wornMs)) });
  const bought = w.tools - w.made, name = itemNameFor(item, w.tools), many = w.tools > 1 ? '_n' : '';
  if (bought < 1) return t('work.tool_stored' + many, { n: whole(w.tools), name });
  return w.made ? t('work.tool_mixed', { stored: whole(w.made), bought: whole(bought), name: itemNameFor(item, bought), gold: gold(w.toolGold) })
    : t('work.tool_replaced' + many, { n: whole(w.tools), name, gold: gold(w.toolGold) });
}

/** The two lines' markup, inside the card (work-jobs.js rowHtml). */
export const benchHtml = () => '<small class="hw-job-tool"></small><div class="hw-bench" hidden><p class="hw-bench-own"></p>'
  + '<p class="hw-bench-next"><span><b></b> <small></small></span><button type="button" class="hh-tool" data-hs-act="tjob-bench"></button></p><small class="hw-bench-now"></small><div class="hw-bench-pay"><table class="hw-bench-goods"></table>'
  + '<div class="hw-confirm" role="alertdialog" aria-label="' + esc(t('work.bench_confirm_label')) + '"><p class="hw-confirm-q"></p><div class="hw-confirm-do">'
  + '<button type="button" class="hw-primary" data-hs-act="tjob-bench-yes"></button>'
  + '<button type="button" class="hh-tool" data-hs-act="tjob-bench-no">' + esc(t('controls.cancel')) + '</button></div></div></div></div>';

/** Patch them in place. `r`: the row with the quote its Start would send; `job`: a job runs, so no start is quoted. */
export function patchBench(li, cs, r, sc, job) {
  const work = jobListOf(cs).work, b = benchOf(work, r.trade), next = b && b.next, purse = goldOf(cs);
  const tool = li.querySelector('.hw-job-tool'), box = li.querySelector('.hw-bench');
  text(tool, job ? '' : toolWords(work, r));
  cls(tool, 'is-due', !!r.quote && !!r.quote.work && r.quote.work.tools > 0);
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

/** A press on the workstation (the window routes `tjob-bench*` here); true when handled. */
export function actBench(ctx, action, el, sc, repaint) {
  const cs = ctx.character, trade = el.closest('.hw-bench').getAttribute('data-trade');
  const b = benchOf(jobListOf(cs).work, trade), next = b && b.next && b.next.open ? b.next : null, was = sc.benchAsk;
  sc.benchAsk = null;
  if (action === 'tjob-bench' && next) { sc.benchAsk = askWords(trade, next); sc.msg = ''; }
  if (action !== 'tjob-bench-yes' || !next || was !== askWords(trade, next)) { repaint(); return true; }
  runIntent(sc, repaint, async () => {
    const r = await buyBench(ctx.account, cs, trade, next.tier, next.price);
    askAgain(cs);   // the tier opens jobs and moves every pace; a refusal was made on an old list
    return r;
  }, t('work.bench_buying'), () => t('work.bench_bought', { name: benchName(trade, next.tier) }), cs);
  return true;
}
