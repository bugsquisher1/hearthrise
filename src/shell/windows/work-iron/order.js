// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/order.js — THE BOARD: a job as a conversion and the order under it (the owner's approved Work screen, 2026-12-22).
//
//   the conversion   what goes in (each ingredient, how many the order needs over how many the bag and Storage hold), the workstation or the
//                    place with this hero at it, what comes out
//   the order        BY AMOUNT (the owner 2026-12-22: "600 turnip juice instead of 2 hours of turnip juice"): 100 · 500 · 1,000 · Max, a typed
//                    amount, Fewer and More by a lot; under it Expected Yield, Takes, Skill XP, Then (the trade's Level after it), the tool the
//                    start replaces, the Cost, and for a kit how long it keeps the party hunting (1458's real use, else the catalogue's estimate)
//   short            an ingredient the order lacks: Required · Owned · Missing, and the press to the job that makes it
//   running          the job this hero works: Time Remaining, Made So Far, Then (what the hero does after it), a bar of its time on the
//                    server's clock, Stop (Collect once due)
//   train after      "Train after this job" and the skill (1654-job-then-train.sql; Tyler 2026-12-21): the hero's standing choice, stored by
//                    the server (job-then-intents.js setJobThen). A job that finishes by itself opens that training at the server's price; one
//                    stopped early trains nothing
// Every number is the server's. An amount is the server's own order for it (job-quotes.js pickAmount, hr_trade_order_quote) and Start sends
// exactly that order (trade-intents.js startTradeOrder). On a server without orders the board orders by the whole quote and its count pick,
// and says "about" (today's server makes whole batches). Nothing here prices anything.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/bench.js';
import { text, cls, attr, prop, style, markup } from '../../../render/paint.js';
import { whole, gold, hoursWords } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { TRADES, WORK_BENCHES } from '../../../data/trades.js';
import { xpPm, tradeLevel } from '../../../core/trades.js';
import { serverNowOf } from '../../../session/hunt-sections.js';
import { rowOrderOf, rowQuoteOf, pickAmount, pickCount, lotAmount } from '../../../session/job-quotes.js';
import { startTradeJob, startTradeOrder, endTradeJob } from '../../../session/trade-intents.js';
import { runIntent, sayOff } from '../../intent-words.js';
import { shutWords, feeShort } from '../../job-words.js';
import { withNeed } from '../../gear-gate.js';
import { itemIconHtml, itemName, itemNameFor } from '../../widgets/bits.js';
import { faceHtml } from '../shop-iron/parts.js';
import { perTryOf, hourGoodsOf, startedSaid, lastLineOf, offWords } from '../work-jobs.js';
import { TOOL_ITEMS } from './benches.js';
import { jobThenOf } from '../../../session/job-then-sections.js';
import { setJobThen } from '../../../session/job-then-intents.js';
import { levelOf } from '../../../session/character-sections.js';
import { TRAINING_RULES, TRAINING_SKILLS } from '../../../data/training.js';
import { skillWord, trainingRefusal } from '../../training-words.js';
import { showHtml, hideTip } from '../item-tip.js';

const PRESETS = Object.freeze([100, 500, 1000]);
const TYPING_MS = 400;
const art = (file) => new URL('../../../../assets/ui/iron/work/' + file + '.png', import.meta.url).href;
const GATHER = Object.freeze(['mining', 'woodcutting', 'fishing', 'farming']);

/** THE FACTS OF A ROW'S ORDER, from whichever the server offers: { ok, lot, max, amount, made, about, lenMs, gold, tools, asking, why, order, quote }.
    `order` is the server's order the Start sends (null on the quote path), `quote` the quote it sends then. Pure over the session's reads. */
export function factsOf(cs, r) {
  const o = rowOrderOf(cs, r);
  if (o.whole) {
    const ord = o.order, w = ord && ord.work;
    return { ok: !!ord, lot: o.whole.lot, max: o.whole.max, amount: o.amount, made: ord ? ord.made : o.amount, about: !!ord && ord.made !== ord.amount,
      lenMs: ord ? ord.lenMs : null, gold: w ? w.gold : 0, tools: w ? w.tools : 0, toolMade: w ? w.made : 0, toolGold: w ? w.toolGold : 0, asking: o.asking, why: o.why, order: ord, quote: null };
  }
  const q = rowQuoteOf(cs, r), per = perTryOf(r.id), qu = q.quote, w = qu && qu.ok ? qu.work : null;
  const amount = (q.count ?? 0) * per, made = qu && qu.ok ? (qu.made ?? amount) : amount;
  return { ok: !!(qu && qu.ok), lot: per, max: (q.whole ?? 0) * per, amount, made, about: !!(qu && qu.ok) && (made !== amount || per > 1),
    lenMs: qu && qu.ok ? qu.lenMs : null, gold: w ? w.gold : qu && qu.ok ? qu.fee : 0, tools: w ? w.tools : 0, toolMade: w ? w.made : 0, toolGold: w ? w.toolGold : 0,
    asking: q.asking, why: q.why, order: null, quote: qu && qu.ok ? qu : null };
}

/* an amount on whichever path: a whole number of lots at most the max (the server's order), or tries on the quote path. The amount already on the
   board is asked for again by nothing (a Start pressed over the typed box fires its change: QA pass 16 B's "the first Start only committed the number"). */
function pick(ctx, cs, r, f, n, repaint) {
  const orders = !!(f.order || (r.order && r.order.ok)), lot = Math.max(1, f.lot);
  const want = orders ? lotAmount({ lot: f.lot, max: f.max }, n) : Math.min(f.max, Math.max(1, Math.round(n / lot)) * lot);
  if (want === f.amount && f.ok && !f.asking) return true;
  if (orders) return pickAmount(ctx.account, cs, r.id, n, repaint);
  return pickCount(ctx.account, cs, r.id, Math.max(1, Math.round(n / lot)), repaint);
}

/* A START PRESSED OVER AN AMOUNT NOT YET IN: the press goes down first, the typed box's change then asks that amount, and the button is off while it is
   asked. The press is held here, at its pointerdown, and goes once the server's order is in (work-jobs.js holdTyped, for today's window). */
function holdStart(ctx, st, view, r, num, repaint) {
  const cs = st.cs, f = factsOf(cs, r), typed = Number((num.value || '').replace(/[^\d]/g, ''));
  if (!num.value.trim() || !Number.isFinite(typed)) return;
  const want = f.order || (r.order && r.order.ok) ? lotAmount({ lot: f.lot, max: f.max }, typed) : Math.min(f.max, Math.max(1, Math.round(typed / Math.max(1, f.lot))) * Math.max(1, f.lot));
  if (want === f.amount || !want) return;
  view.hold = r.id;
  pick(ctx, cs, r, f, typed, () => { repaint(); if (view.hold === r.id) { view.hold = null; const g = factsOf(cs, r); if (g.ok && !g.asking) startPicked(ctx, st, r, repaint); } });
}

function boardHtml(cs) {
  const row = (k, label, o) => IK.row(t(label), '', Object.assign({ attrs: { 'data-f': k } }, o));
  return '<div class="wk-conv"><div class="wk-ins"></div><i class="wk-arrow" aria-hidden="true"></i>'
    + '<div class="wk-station"><span class="wk-who">' + faceHtml(cs, 12) + '</span><b class="wk-st-name"></b></div>'
    + '<i class="wk-arrow" aria-hidden="true"></i><div class="wk-out"><span class="ik-sock wk-sock"></span><b class="wk-out-n"></b><span class="wk-out-name"></span></div></div>'
    + '<div class="wk-order">'
    + '<div class="wk-amt"><span class="wk-amt-l">' + esc(t('bench.amount')) + '</span><div class="ik-choices wk-presets" role="group">'
    + PRESETS.map((n) => IK.btn(whole(n), { act: 'wamt', attrs: { 'data-n': n } })).join('') + IK.btn(t('bench.amount_max'), { act: 'wamt', attrs: { 'data-n': 'max' } }) + '</div>'
    + '<div class="wk-typed">' + IK.btn('\u2212', { act: 'wamt-step', attrs: { 'data-d': '-1', 'aria-label': t('bench.amount_down') } })
    + '<input class="hh-num wk-num" type="text" inputmode="numeric" autocomplete="off" data-hs-act="wamt-typed" aria-label="' + esc(t('bench.amount')) + '">'
    + IK.btn('+', { act: 'wamt-step', attrs: { 'data-d': '1', 'aria-label': t('bench.amount_up') } }) + '</div><small class="wk-amt-hint"></small></div>'
    + '<div class="wk-facts">' + row('made', 'bench.makes') + row('takes', 'bench.takes') + row('xp', 'bench.skill_xp') + row('then', 'bench.level_after')
    + row('tool', 'bench.tool', { sub: true }) + row('cost', 'bench.cost', { tone: 'gold' }) + '</div>'
    + '<p class="wk-supply"><span class="wk-supply-w"></span></p>'
    + '<div class="wk-short"></div>'
    + '<div class="wk-run" hidden>' + IK.row(t('bench.time_left'), '', { attrs: { 'data-f': 'left' } }) + IK.row(t('bench.made_so_far'), '', { attrs: { 'data-f': 'sofar' } })
    + IK.row(t('bench.after_job'), '', { attrs: { 'data-f': 'after' } })
    + IK.bar('job', 0, '', 'mid') + IK.btn(t('work.job_stop'), { act: 'tjob-stop', cls: 'wk-end' }) + '</div>'
    + '<p class="wk-last"></p>'
    + '<div class="wk-do">' + trainHtml() + '<button type="button" class="hw-primary is-on wk-start" data-hs-act="work-go">' + esc(t('work.job_start')) + '</button></div>'
    + '</div><p class="wk-empty">' + esc(t('bench.pick_one')) + '</p>';
}

/* TRAIN AFTER THIS JOB: the switch, the skills it trains (shown while it is on), and a note (locked below the training Level, or why the last
   job's training did not start) */
function trainHtml() {
  return '<div class="wk-train" hidden><button type="button" class="wk-chk" role="switch" aria-checked="false" data-hs-act="wtrain"><i aria-hidden="true"></i>'
    + esc(t('bench.train_after')) + '</button>'
    + IK.choices(TRAINING_SKILLS.map((k) => ({ id: k, label: skillWord(k), act: 'wtrain-skill', attrs: { 'data-skill': k } })), null, { cls: 'wk-train-skills', attrs: { 'aria-label': t('bench.train_skills') } })
    + '<small class="wk-train-note"></small></div>';
}

const trainTip = () => IK.tip({ name: t('bench.train_after'), sub: t('bench.train_tip_sub') },
  [['bench.train_tip_starts', 'bench.train_tip_starts_v'], ['bench.train_tip_stops', 'bench.train_tip_stops_v'], ['bench.train_tip_long', 'bench.train_tip_long_v'], ['bench.train_tip_cost', 'bench.train_tip_cost_v']]
    .map(([k, v]) => IK.row(t(k), t(v))).join(''), '<p class="wk-tip-note">' + esc(t('bench.train_tip_early')) + '</p>');

/* the switch as the server holds it; hidden on a server without the setting */
function patchTrain(order, cs, sc) {
  const box = order.querySelector('.wk-train'), jt = jobThenOf(cs);
  prop(box, 'hidden', !jt);
  if (!jt) return;
  const lv = levelOf(cs), locked = !!lv && lv.level < TRAINING_RULES.minLevel, on = !!jt.train && !locked;
  const sw = box.querySelector('.wk-chk');
  attr(sw, 'aria-checked', String(on));
  cls(sw, 'is-on', on);
  prop(sw, 'disabled', locked || !!sc.pending);
  const skills = box.querySelector('.wk-train-skills');
  prop(skills, 'hidden', !on);
  for (const b of skills.querySelectorAll('button')) { attr(b, 'aria-pressed', String(b.getAttribute('data-skill') === jt.train)); prop(b, 'disabled', !!sc.pending); }
  const l = jt.last, waited = !locked && l && l.state === 'waited' && l.why !== 'moved_on';
  const why = waited ? trainingRefusal({ verb: 'training_start', error: l.why, fee: l.fee, purse: l.purse }) : null;
  const note = locked ? t('bench.train_locked', { level: whole(TRAINING_RULES.minLevel) }) : waited ? t('bench.train_waited') + (why ? ' ' + why : '') : '';
  text(box.querySelector('.wk-train-note'), note);
  prop(box.querySelector('.wk-train-note'), 'hidden', !note);
}

/* the workstation's picture and name: a making trade's bench at the company's tier, a gathering trade's place */
function stationOf(st, trade) {
  const bench = WORK_BENCHES.trades[trade];
  if (bench) {
    const b = st.list.work ? st.list.work.benches.find((x) => x.trade === trade) : null, tier = b ? b.tier : 1;
    return { art: art(bench.toLowerCase() + '-' + tier), name: t('bench.station_tier', { tier: t('bench.tier_' + tier), bench: t('bench.bench_' + trade) }) };
  }
  return { art: GATHER.includes(trade) || trade === 'artificing' ? art('place-' + trade) : null, name: TRADES[trade] ? TRADES[trade].name : '' };
}

/* the ingredients, each with the order's need over what the bag and Storage hold; a kit's recipe names its inputs a try */
function insHtml(g, r, count, held) {
  return Object.entries(r.inputs || {}).map(([id, n]) => {
    const need = n * Math.max(0, count), have = held[id] || 0;
    return '<div class="wk-in' + (have < need ? ' is-short' : '') + '" data-item="' + esc(id) + '"><span class="ik-sock wk-sock">' + itemIconHtml(g, id) + '</span>'
      + '<b>' + esc(whole(need)) + '</b><small>' + esc(itemNameFor(id, need)) + '</small><small class="wk-in-have">' + esc(t('bench.owned') + ' ' + whole(have)) + '</small></div>';
  }).join('');
}

/* Required · Owned · Missing for each ingredient short, and the press to the job that makes the first one */
function shortHtml(st, r, count) {
  const lacks = Object.entries(r.inputs || {}).map(([id, n]) => ({ id, need: n * count, have: st.held[id] || 0 })).filter((x) => x.have < x.need);
  if (!lacks.length) return '';
  const maker = st.list.rows.find((x) => x.face === lacks[0].id && x.trade !== r.trade) || st.list.rows.find((x) => x.face === lacks[0].id);
  return lacks.map((x) => '<div class="wk-lack"><b>' + esc(itemName(x.id)) + '</b>' + IK.row(t('bench.required'), whole(x.need)) + IK.row(t('bench.owned'), whole(x.have))
    + IK.row(t('bench.missing'), whole(x.need - x.have), { tone: 'loss' }) + '</div>').join('')
    + (maker ? IK.btn(t(GATHER.includes(maker.trade) ? 'bench.go_gather' : 'bench.go_open', { trade: TRADES[maker.trade].name }), { act: 'wgoto', attrs: { 'data-id': maker.id } }) : '');
}

/* how long the goods keep the party hunting: the company's real use an hour when the read carries it, else the catalogue's one-hero estimate */
function supplyOf(st, r, made) {
  const est = hourGoodsOf(r.face);
  if (!est && !st.list.use[r.face]) return null;
  const real = st.list.use[r.face] > 0 ? st.list.use[r.face] : null, per = real || est;
  if (!(per > 0) || !(made > 0)) return null;
  const hours = hoursWords(Math.max(60000, Math.round((made / per) * 3600000 / 60000) * 60000));
  return { words: t(real ? 'bench.supply_real' : 'bench.supply_est', { hours }), tip: t(real ? 'bench.supply_real_tip' : 'bench.supply_est_tip', { n: whole(Math.round(per)), item: itemNameFor(r.face, Math.round(per)) }) };
}

/* the tool the start replaces (1502, lit), else how much work the company's tool has left; '' while the benches are dark */
/* THE TOOL ROW: what the start does to the trade's tool. Tools it takes: from Storage first (`made`, a crafted tool the company holds), the rest
   bought at the Shop's price; none: the tool in hand and the work left in it, from ITS life (a crafted tool lasts longer than the Shop's:
   work.trades[trade].life_ms, the Shop tool's life only when the server sends none). */
function toolWords(st, r, f) {
  const item = TOOL_ITEMS[TRADES[r.trade] ? TRADES[r.trade].tool : ''], w = st.list.work;
  if (!item || !w) return '';
  if (f.tools > 0) {
    const stored = Math.min(f.tools, f.toolMade || 0), bought = f.tools - stored;
    if (!bought) return t(stored > 1 ? 'bench.tool_stored_n' : 'bench.tool_stored', { n: whole(stored), name: itemNameFor(item, stored) });
    if (stored) return t('bench.tool_mixed', { stored: whole(stored), bought: whole(bought), name: itemNameFor(item, f.tools), gold: gold(f.toolGold) });
    return t(f.tools > 1 ? 'bench.tool_replaced_n' : 'bench.tool_replaced', { n: whole(f.tools), name: itemNameFor(item, f.tools), gold: gold(f.toolGold) });
  }
  const tr = w.trades && w.trades[r.trade], life = tr && tr.lifeMs ? tr.lifeMs : w.tool ? w.tool.lifeMs : null;
  return tr && life ? t('bench.tool_left', { name: itemName(item), time: hoursWords(Math.max(0, life - tr.wornMs)) }) : '';
}

/** Draw the board for row `r` (null: no job to show). `v`: { job, trade, block } from the body. */
export function patchBoard(board, ctx, st, view, r, v) {
  const cs = st.cs, sc = st.sc;
  if (!board.querySelector('.wk-conv')) board.innerHTML = boardHtml(cs);
  prop(board.querySelector('.wk-empty'), 'hidden', !!r);
  for (const part of board.querySelectorAll('.wk-conv, .wk-order')) prop(part, 'hidden', !r);
  if (!r) return;
  const f = factsOf(cs, r), running = !!v.job && v.job.recipe === r.id, tr = st.jobs && st.jobs.trades[r.trade];
  attr(board, 'data-id', r.id);
  /* the conversion */
  const count = running ? v.job.count : f.order ? f.order.count : f.quote ? f.quote.count : Math.ceil(f.amount / Math.max(1, perTryOf(r.id)));
  markup(board.querySelector('.wk-ins'), insHtml(ctx.glyphs, r, count, st.held));
  prop(board.querySelector('.wk-ins'), 'hidden', !Object.keys(r.inputs || {}).length);
  prop(board.querySelector('.wk-arrow'), 'hidden', !Object.keys(r.inputs || {}).length);
  const stn = stationOf(st, r.trade), station = board.querySelector('.wk-station');
  style(station, 'background-image', stn.art ? 'url(' + stn.art + ')' : '');
  text(station.querySelector('.wk-st-name'), stn.name);
  cls(station, 'is-working', running);
  markup(board.querySelector('.wk-out > .wk-sock'), itemIconHtml(ctx.glyphs, r.face));
  const shown = running ? (v.job.amount ?? v.job.count * perTryOf(r.id)) : f.made;
  text(board.querySelector('.wk-out-n'), (f.about && !running ? '~' : '') + whole(shown));
  text(board.querySelector('.wk-out-name'), withNeed(cs, r.face, itemNameFor(r.face, shown)));   // ...and what it asks of this hero, before the order is paid for
  /* the order, or the running job in its place */
  const order = board.querySelector('.wk-order');
  for (const part of order.querySelectorAll('.wk-amt, .wk-facts, .wk-supply, .wk-short, .wk-do')) prop(part, 'hidden', running);
  prop(order.querySelector('.wk-run'), 'hidden', !running);
  cls(order, 'is-running', running);
  patchTrain(order, cs, sc);
  if (running) { patchRun(board, cs, v.job, !!sc.pending); text(board.querySelector('.wk-last'), ''); prop(board.querySelector('.wk-last'), 'hidden', true); return; }
  /* THE AMOUNT: the presets lit by the amount they would give, the typed box the order's amount (never while the player types in it) */
  for (const b of order.querySelectorAll('.wk-presets > button')) {
    const n = b.getAttribute('data-n'), at = n === 'max' ? f.max : lotAmount({ lot: f.lot, max: f.max }, Number(n));
    attr(b, 'aria-pressed', String(f.max > 0 && at === f.amount));
    prop(b, 'disabled', !f.max || (n !== 'max' && Number(n) > f.max && f.max < f.lot));
  }
  const num = order.querySelector('.wk-num');
  if (board.ownerDocument.activeElement !== num) prop(num, 'value', f.max > 0 ? whole(f.amount) : '');
  prop(num, 'disabled', !f.max);
  for (const b of order.querySelectorAll('[data-hs-act="wamt-step"]')) prop(b, 'disabled', !f.max || (b.getAttribute('data-d') === '1' ? f.amount >= f.max : f.amount <= f.lot));
  text(order.querySelector('.wk-amt-hint'), f.lot > 1 ? t('bench.amount_lots', { lot: whole(f.lot) }) : t('bench.amount_any'));
  /* the facts, every one the server's order; XP and the Level after it are the trades' one table over the order's time */
  const set = (k, words, tip) => { const row = order.querySelector('[data-f="' + k + '"]'); text(row.lastElementChild, words); attr(row.lastElementChild, 'title', tip || null); prop(row, 'hidden', words === ''); };
  const madeWords = f.ok ? (f.about ? t('bench.yield_about', { n: whole(f.made) }) : whole(f.made)) + ' ' + itemNameFor(r.face, f.made) : f.asking ? t('controls.loading') : '';
  text(order.querySelector('[data-f="made"] > span'), t(f.about ? 'bench.yield' : 'bench.makes'));
  set('made', madeWords);
  set('takes', f.ok && Number.isFinite(f.lenMs) ? hoursWords(f.lenMs) : '');
  const pm = tr ? xpPm(tr.level, r.rLevel) : null, xp = f.ok && Number.isFinite(f.lenMs) && pm ? Math.round((f.lenMs / 1000) * (pm / 1000)) : null;
  set('xp', xp !== null ? t('bench.xp_about', { n: whole(xp) }) : '');
  const to = xp !== null && tr ? tradeLevel(tr.xp + xp) : null;
  set('then', to !== null ? (to > tr.level ? t('bench.then_rise', { from: whole(tr.level), to: whole(to) }) : t('bench.then_same', { level: whole(tr.level) })) : '');
  set('tool', f.ok ? toolWords(st, r, f) : '');
  set('cost', f.ok ? (f.gold > 0 ? gold(f.gold) : t('bench.cost_none')) : '');
  const sup = f.ok ? supplyOf(st, r, f.made) : null, supEl = order.querySelector('.wk-supply');
  prop(supEl, 'hidden', !sup);
  text(supEl.firstElementChild, sup ? sup.words : '');
  attr(supEl.firstElementChild, 'title', sup ? sup.tip : null);
  /* short of an ingredient: the rows and the way to it */
  const shortBox = order.querySelector('.wk-short'), shortNow = (r.quote && !r.quote.ok && r.quote.error === 'short_inputs') || (r.order && !r.order.ok && r.order.error === 'short_inputs');
  markup(shortBox, shortNow || Object.entries(r.inputs || {}).some(([id, n]) => (st.held[id] || 0) < n * count) ? shortHtml(st, r, Math.max(count, 1)) : '');
  prop(shortBox, 'hidden', !shortBox.firstChild);
  /* the last job's result, on its own row */
  const last = st.list.last && st.list.last.recipe === r.id ? lastLineOf(v.job, st.list.last, st.list.rows) : '';
  text(board.querySelector('.wk-last'), last);
  prop(board.querySelector('.wk-last'), 'hidden', !last);
  /* START: on only with the server's order in hand, this hero free, no job running and the purse holding what it takes; a press on it off says why */
  const poor = f.ok && f.gold > 0 && st.gold !== null && f.gold > st.gold;
  const why = v.block || (v.job ? t('work.jobs_one') : '') || (st.list.off && !st.list.loading ? offWords(st.list.why) : '') || (!f.ok && !f.asking ? shutWords(cs, r) || (f.why ? offWords(f.why) : '') : '') || (poor ? feeShort(cs, f.gold) : '');
  const start = order.querySelector('.wk-start');
  prop(start, 'disabled', !f.ok || f.asking || !!why || !!sc.pending || !(f.amount > 0));
  attr(start, 'data-off-why', why || null);
  text(start, f.asking ? t('controls.loading') : t('work.job_start'));
}

/* THE RUNNING JOB: its time left and what it has made, a bar of its time on the server's clock, and its Stop (Collect once the server says due) */
function patchRun(board, cs, job, pending) {
  const run = board.querySelector('.wk-run'), srv = serverNowOf(cs), now = Number.isFinite(srv) ? srv : Date.now();
  const span = Math.max(1, job.endsAt - job.startedAt), left = job.due ? 0 : Math.max(0, job.endsAt - now);
  const amount = job.amount ?? job.count * perTryOf(job.recipe), made = job.landed ? job.landed.made : 0;
  const jt = jobThenOf(cs), after = run.querySelector('[data-f="after"]');
  prop(after, 'hidden', !jt);
  if (jt) text(after.lastElementChild, jt.train ? t('bench.then_train', { skill: skillWord(jt.train) }) : t('bench.then_rest'));
  text(run.querySelector('[data-f="left"] > b'), hoursWords(left));
  text(run.querySelector('[data-f="sofar"] > b'), t('bench.made_of', { made: whole(made), amount: whole(amount), item: itemNameFor(job.face, amount) }));
  const pct = Math.min(100, Math.max(0, (100 * (span - left)) / span));
  style(run.querySelector('.ik-bar > i'), 'width', pct.toFixed(2) + '%');
  text(run.querySelector('.ik-bar > span'), Math.round(pct) + '%');
  const end = run.querySelector('.wk-end');
  attr(end, 'data-hs-act', job.due ? 'tjob-collect' : 'tjob-stop');
  text(end, t(job.due ? 'work.job_collect' : 'work.job_stop'));
  attr(end, 'title', job.due ? null : t('work.job_stop_tip'));
  prop(end, 'disabled', pending);
}

function startPicked(ctx, st, r, repaint) {
  const cs = st.cs, sc = st.sc, f = factsOf(cs, r);
  if (!f.ok || f.asking) { repaint(); return; }
  const send = f.order ? () => startTradeOrder(ctx.account, cs, r.id, f.order.amount, f.order.work ? f.order.work.gold : 0)
    : () => startTradeJob(ctx.account, cs, r.id, f.quote.count, f.quote.fee);
  runIntent(sc, repaint, send, t('work.job_starting'), (a) => startedSaid(sc, a), cs);
}

/* the switch and its skills: a hover shows what it does; a press stores the choice on the server (off: null) */
function actTrain(ctx, st, view, action, ev, el, repaint) {
  const cs = st.cs, sc = st.sc, doc = el.ownerDocument;
  if (ev.type === 'mouseover') { if (action === 'wtrain') showHtml(doc, el, 'wtrain', trainTip); return true; }
  if (ev.type === 'mouseout') { if (!el.contains(ev.relatedTarget)) hideTip(doc); return true; }
  if (ev.type !== 'click') return false;
  const jt = jobThenOf(cs);
  if (!jt || sc.pending) return true;
  let skill;
  if (action === 'wtrain') skill = jt.train ? null : (view.trainSkill || TRAINING_SKILLS[0]);
  else { skill = el.getAttribute('data-skill'); if (!TRAINING_SKILLS.includes(skill) || skill === jt.train) return true; }
  if (jt.train) view.trainSkill = jt.train;
  if (skill) view.trainSkill = skill;
  runIntent(sc, repaint, () => setJobThen(ctx.account, cs, skill), '', () => '', cs);
  return true;
}

/** The board's own events; true when one was taken. */
export function actBoard(ctx, body, st, view, action, ev, el, repaint) {
  const cs = st.cs, sc = st.sc, board = body.querySelector('.wk-board'), r = board ? st.list.rows.find((x) => x.id === board.getAttribute('data-id')) : null;
  if (action === 'wtrain' || action === 'wtrain-skill') return actTrain(ctx, st, view, action, ev, el, repaint);
  if (ev.type === 'pointerdown') {
    const why = el.disabled && !sc.pending ? el.getAttribute('data-off-why') : null;
    if (why) sayOff(sc, repaint, why);
    else if (action === 'work-go' && r && board.querySelector('.wk-num')) holdStart(ctx, st, view, r, board.querySelector('.wk-num'), repaint);
    return false;
  }
  if (!r) return false;
  const f = factsOf(cs, r);
  if (ev.type === 'input') {
    if (action !== 'wamt-typed') return false;
    clearTimeout(view.typing);
    view.typing = setTimeout(() => { if (el.isConnected && el.value.trim()) { pick(ctx, cs, r, f, Number(el.value.replace(/[^\d]/g, '')), repaint); } }, TYPING_MS);
    return false;
  }
  if (ev.type === 'change') { clearTimeout(view.typing); if (action === 'wamt-typed') { pick(ctx, cs, r, f, Number(el.value.replace(/[^\d]/g, '')), repaint); repaint(); return true; } return false; }
  if (ev.type !== 'click') return false;
  if (action === 'wamt') { const n = el.getAttribute('data-n'); pick(ctx, cs, r, f, n === 'max' ? f.max : Number(n), repaint); repaint(); return true; }
  if (action === 'wamt-step') { pick(ctx, cs, r, f, f.amount + Number(el.getAttribute('data-d')) * (f.lot > 1 ? f.lot : 10), repaint); repaint(); return true; }
  if (action === 'work-go') { if (view.hold === r.id) return true; startPicked(ctx, st, r, repaint); return true; }
  if (action === 'tjob-stop' || action === 'tjob-collect') {
    const early = action === 'tjob-stop';
    runIntent(sc, repaint, () => endTradeJob(ctx.account, cs, early), t(early ? 'work.job_stopping' : 'work.job_collecting'), () => t(early ? 'work.job_stopped' : 'work.job_collected'), cs);
    return true;
  }
  return false;
}
