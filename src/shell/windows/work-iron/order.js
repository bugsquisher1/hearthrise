// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/order.js — THE BOARD: a job as a conversion and the order under it (the owner's approved Work prototype, 2026-12-22,
// https://claude.ai/artifact/GQRfuRN2kzfLRBh9UuQPVn):
//   the conversion   on the trade's work surface (wood, stone, slate, earth): what goes in (each ingredient with what the order takes and what the
//                    bag and Storage hold; a gathering job's tool), the workstation at the company's tier with this hero at it while it works,
//                    what comes out; the job's bar along the board's foot while it works
//   the order        BY AMOUNT (the owner 2026-12-22: "600 turnip juice instead of 2 hours of turnip juice"): 100, 500, 1,000 and Max, a typed
//                    amount, Fewer and More by a lot, food and drink opened on about two hunting days of it (openOnDays); a bar of the hours it covers (a supply: the party's hunting day; goods: the hero's work
//                    day), Work Duration, Skill XP with the Level it reaches, Party Hunting Supply, Shop Value (the Shop's bid), the tool, a Cost
//   short            only when the SERVER refuses the order for its ingredients: Owned and Missing on the ingredient, and the press to the job
//                    that makes it, or Move to Storage when another hero in town holds enough. An order the server quotes open is never drawn short
//   at another job   the order says which job the hero is at and its time left, with Stop Current Job in Start's place (Collect once due); the yes
//                    stops it and the order stays on the board, ready to start (Tyler 2026-12-23)
//   running          Time Remaining, Made So Far, Then (what the hero does after it), Stop (it asks first), Collect once due
//   the queue        Add to Queue beside Stop Current Job, and the jobs lined up along the board's foot (./queue.js, 3621-work-queue.sql)
//   train after      "Train After This Job" and the skill (1687-job-then-train.sql; Tyler 2026-12-21): the hero's standing choice, stored by
//                    the server (job-then-intents.js setJobThen). A job that finishes by itself opens that training at the server's price; one
//                    stopped early trains nothing
// Every number is the server's. An amount is the server's own order for it (job-quotes.js pickAmount, hr_trade_order_quote) and Start sends
// exactly that order (trade-intents.js startTradeOrder). On a server without orders the board orders by the whole quote and its count pick,
// and says "about" (today's server makes whole batches). Nothing here prices anything. Every length to come is closed up ("9h 34m").
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/bench.js';
import { text, cls, attr, prop, style, markup } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { TRADES, KINDS, WORK_BENCHES } from '../../../data/trades.js';
import { xpPm, tradeLevel } from '../../../core/trades.js';
import { serverNowOf } from '../../../session/hunt-sections.js';
import { askAgain, slotsShort, rowOrderOf, rowQuoteOf, pickAmount, pickCount, lotAmount } from '../../../session/job-quotes.js';
import { startTradeJob, startTradeOrder, endTradeJob } from '../../../session/trade-intents.js';
import { runIntent, sayOff } from '../../intent-words.js';
import { shutWords, feeShort } from '../../job-words.js';
import { holderAmong } from '../../held-by.js';
import { trainsNow } from '../../training-words.js';
import { stopTraining } from '../../../session/training-intents.js';
import { withNeed } from '../../gear-gate.js';
import { itemIconHtml, itemName, itemNameFor } from '../../widgets/bits.js';
import { faceHtml, askHtml, heroesOf, span } from '../shop-iron/parts.js';
import { nameOf, roleOf, goldOf } from '../../../session/item-sections.js';
import { workBlockOf, timeRuleOf } from '../../../session/time-sections.js';
import { STAMINA_MAX_MS } from '../../../data/hunt-sessions.js';
import { perTryOf, hourGoodsOf, startedSaid, lastLineOf, offWords, fetchHeld } from '../work-jobs.js';
import { TOOL_ITEMS, benchArt } from './benches.js';
import { toolTip, toolLeft } from '../work-bench.js';
import { queueHtml, queuePress, patchQueue, actQueue, firstOf } from './queue.js';
import { partyUse, runesFirst, kitHead, yieldOf, matsFor } from './supplies.js';
import { jobThenOf } from '../../../session/job-then-sections.js';
import { trainingOf as trainingQuotesOf, quoteFor } from '../../../session/training-sections.js';
import { setJobThen } from '../../../session/job-then-intents.js';
import { levelOf } from '../../../session/character-sections.js';
import { TRAINING_RULES, TRAINING_SKILLS } from '../../../data/training.js';
import { skillWord, trainingRefusal } from '../../training-words.js';
import { showHtml, hideTip } from '../item-tip.js';
import { tipAttrs } from './tips.js';
import { gainsHtml } from './who-gains.js';
import { FIRST_BATCH, mealNow } from '../first-batch.js'; import { mealHtml } from '../../step-panels.js';
import { isMade } from '../../made-better.js';

const PRESETS = Object.freeze([20, 100, 500]);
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
      lenMs: ord ? ord.lenMs : null, gold: w ? w.gold : 0, tools: w ? w.tools : 0, toolMade: w ? w.made : 0, toolGold: w ? w.toolGold : 0, ruleMs: ord ? ord.ruleMs : 0, asking: o.asking, why: o.why, order: ord, quote: null };
  }
  const q = rowQuoteOf(cs, r), per = perTryOf(r.id), qu = q.quote, w = qu && qu.ok ? qu.work : null;
  const amount = (q.count ?? 0) * per, made = qu && qu.ok ? (qu.made ?? amount) : amount;
  return { ok: !!(qu && qu.ok), lot: per, max: (q.whole ?? 0) * per, amount, made, about: !!(qu && qu.ok) && (made !== amount || per > 1),
    lenMs: qu && qu.ok ? qu.lenMs : null, gold: w ? w.gold : qu && qu.ok ? qu.fee : 0, tools: w ? w.tools : 0, toolMade: w ? w.made : 0, toolGold: w ? w.toolGold : 0, ruleMs: qu && qu.ok ? qu.ruleMs : 0,
    asking: q.asking, why: q.why, order: null, quote: qu && qu.ok ? qu : null };
}

/* an amount on whichever path: a whole number of lots at most the max (the server's order), or tries on the quote path. The amount already on the
   board is asked for again by nothing (a Start pressed over the typed box fires its change: QA pass 16 B's "the first Start only committed the number"). */
function pick(ctx, cs, r, f, n, repaint) {
  if (!(f.max > 0)) return true;   // a job that cannot start yet: the board alone shows what the amount would take (patchBoard `pv`)
  const orders = !!(f.order || (r.order && r.order.ok)), lot = Math.max(1, f.lot);
  const want = orders ? lotAmount({ lot: f.lot, max: f.max }, n) : Math.min(f.max, Math.max(1, Math.round(n / lot)) * lot);
  if (want === f.amount && f.ok && !f.asking) return true;
  if (orders) return pickAmount(ctx.account, cs, r.id, n, repaint);
  return pickCount(ctx.account, cs, r.id, Math.max(1, Math.round(n / lot)), repaint);
}

/** AN AMOUNT ASKED FROM OUTSIDE THE BOARD (./supplies.js): the row's order for `n`, held to what the server allows, as a preset asks it. */
export function pickFor(ctx, st, view, r, n, repaint) {
  const f = factsOf(st.cs, r);
  if (!(f.max > 0) || !(n > 0)) return;
  /* `n` counts goods: a job that can fail is asked for as many more tries as its own quote says fail */
  const y = yieldOf(r);
  view.asked = { id: r.id, n, tries: n / y };
  n /= y;
  pick(ctx, st.cs, r, f, Math.ceil(n / Math.max(1, f.lot)) * Math.max(1, f.lot), repaint);
}

/* FOOD AND DRINK OPEN ON ABOUT TWO HUNTING DAYS (played through 2026-12-24: Cook Shrimp opened on 20,878, enough for 1006 hours): the row's order is asked
   for that amount when it first stands on the board, once a version of the hero's record, and Max stays one press away. A row whose whole order is under
   two days opens on it, as every other job does; the tutorial's meal opens on one small batch (../first-batch.js); so does one the player put on Max, and one whose shorter order the server would not price.
   MAX IS THE CHOICE, NOT ITS NUMBER (`asked.max`; a player's report, 2026-12-28): Max on a hero with 2h of Work Time left was kept as 2,719, so the
   next hero, with a whole day left, opened on 1,138 and stood idle all night beside 37,000 raw fish.
   AN AMOUNT THE PLAYER ASKED STANDS, in every trade: a newer version of the record (materials put away in town) drops the priced pick, and the board
   went back to two days of food, or to all of it, under the player's own 2,100 (2027-01-02). It is priced again instead. */
const OPEN_DAYS = 2;
function openOnDays(ctx, st, view, r, running) {
  const cs = st.cs, o = rowOrderOf(cs, r), first = mealNow(cs), asked = view.asked && view.asked.id === r.id ? view.asked : null, own = asked ? asked.tries || asked.n : 0, key = cs.slot + '|' + r.id + '|' + (cs.record ? cs.record.version : '') + (first ? '|first' : '');
  if (running || (r.trade !== 'cooking' && !own) || o.picked || !o.order || view.opened === key) return;
  if (asked && (asked.max || own >= o.whole.max)) return;
  const sup = supplyOf(st, r, o.order.made), day = STAMINA_MAX_MS[st.day && st.day.premium ? 'premium' : 'free'];
  if (!sup && !first && !own) return;
  view.opened = key;
  const n = lotAmount(o.whole, own ? own : first ? FIRST_BATCH : (o.whole.max * OPEN_DAYS * day) / sup.ms);
  if (!n || n >= o.whole.max) return;
  const redraw = () => ctx.refresh('skills-trade');
  pickAmount(ctx.account, cs, r.id, n, () => { const g = rowOrderOf(cs, r); if (g.picked && g.amount === n && !g.order) pickAmount(ctx.account, cs, r.id, o.whole.max, redraw); else redraw(); });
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

/** WHAT AN ORDER ADDS TO ITS TRADE: { xp, from, to } over the server's order time, by the trades' one table; null without an open order. */
export function orderXp(st, r, ms = null) {
  /* below the job's Level the server prices it at the job's Level (1686 each): the same rate here, so the preview's XP is the server's */
  const f = factsOf(st.cs, r), tr = st.jobs && st.jobs.trades[r.trade], pm = tr ? xpPm(Math.max(tr.level, r.rLevel), r.rLevel) : null, len = ms ?? (f.ok ? f.lenMs : null);
  if (!Number.isFinite(len) || !pm) return null;
  const xp = Math.floor((len * pm) / 1000000);   // the server's own rounding (src/core/trades.js jobBound): down, so 10 shrimp promise 3, never 4
  return { xp, from: tr.level, to: tradeLevel(tr.xp + xp) };
}

/* THE BOARD: its heading (Work Order, At Work, Finished), the job's goods, the conversion on its trade's work surface, then the order or the job */
function boardHtml(cs) {
  const row = (k, label, o) => IK.row(t(label), '', Object.assign({ attrs: { 'data-f': k } }, o));
  return kitHead('', 'wk-state') + '<div class="wk-head"><h3 class="wk-name"></h3><p class="wk-perk"></p></div>'
    + '<div class="wk-conv"><div class="wk-ins"></div>'
    + '<div class="wk-mid"><div class="wk-station"><i class="wk-glow" aria-hidden="true"></i>' + '<i class="wk-ember"></i>'.repeat(4)
    + '<span class="wk-who">' + faceHtml(cs, 16) + '<b class="wk-who-n"></b></span></div>'
    + '<i class="wk-arrow" aria-hidden="true"></i><span class="wk-st-name"></span></div>'
    + '<div class="wk-out" tabindex="0"><span class="ik-sock wk-sock"></span><b class="wk-out-n"></b><span class="wk-out-name"></span></div>'
    + IK.bar('job', 0, ' ', 'mid').replace('class="ik-bar', 'class="wk-onboard ik-bar') + '</div>'
    + '<div class="wk-order">'
    + '<div class="wk-amt"><span class="wk-amt-l">' + esc(t('bench.amount')) + '</span><div class="ik-choices wk-presets" role="group">'
    + PRESETS.map((n) => IK.btn(whole(n), { act: 'wamt', attrs: { 'data-n': n } })).join('') + IK.btn(t('bench.amount_max'), { act: 'wamt', attrs: { 'data-n': 'max' } }) + '</div>'
    + '<div class="wk-typed">' + IK.btn('\u2212', { act: 'wamt-step', attrs: { 'data-d': '-1', 'aria-label': t('bench.amount_down') } })
    + '<input class="hh-num wk-num" type="text" inputmode="numeric" autocomplete="off" data-hs-act="wamt-typed" aria-label="' + esc(t('bench.amount')) + '">'
    + IK.btn('+', { act: 'wamt-step', attrs: { 'data-d': '1', 'aria-label': t('bench.amount_up') } }) + '</div></div>'
    + '<div class="wk-cover" aria-hidden="true"></div>'
    + '<p class="wk-supply"><span class="wk-supply-w"></span><span class="wk-go"></span></p>'
    + '<div class="wk-facts">' + row('takes', 'bench.takes') + row('xp', 'bench.skill_xp') + row('worth', 'bench.shop_value', { tone: 'gold' })
    + row('tool', 'bench.tool', { sub: true }) + row('cost', 'bench.cost', { tone: 'gold' })
    + row('bought', 'bench.time_bought', { tone: 'gold' }) + '</div>'
    + '<div class="wk-fits"></div>'
    + '<div class="wk-do"><div class="wk-busy" hidden><span class="wk-busy-l"></span><b class="wk-busy-n"></b><span class="wk-busy-t"></span></div>'
    + '<div class="wk-busy-ask" hidden></div>'
    + '<div class="wk-do-r">' + trainHtml() + '<small class="wk-why" hidden><span></span><button type="button" class="hh-tool is-link wk-free" data-hs-act="stop-training" hidden></button></small><button type="button" class="hw-primary is-on wk-start" data-hs-act="work-go">' + esc(t('work.job_start')) + '</button>' + queuePress() + IK.btn(t('bench.stop_current'), { act: 'tjob-stop', cls: 'wk-busy-end' }) + '</div></div>'
    + '</div>'
    + '<div class="wk-run" hidden><div class="wk-facts">' + row('left', 'bench.time_left') + row('sofar', 'bench.made_so_far') + row('sent', 'bench.sent_to') + row('gain', 'bench.skill_xp') + row('after', 'bench.after_job') + '</div>'
    + '<div class="wk-run-do"><small class="wk-run-note">' + esc(t('bench.stop_note')) + '</small>' + IK.btn(t('bench.stop_job'), { act: 'tjob-stop', cls: 'wk-end' }) + '</div>'
    + '<div class="wk-run-ask"></div></div>'
    + queueHtml() + '<p class="wk-last"></p><p class="wk-empty">' + esc(t('bench.pick_one')) + '</p>';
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
/* the skill a first switch-on picks: the one the hero's worn weapon fights with (the server's `role`), Melee for none (town review: a healer
   started on Melee) */
const ROLE_SKILL = Object.freeze({ healer: 'magic', mage: 'magic', ranger: 'ranged', tank: 'defense', skirmisher: 'ranged', melee_dps: 'melee' });
const roleSkill = (cs) => { const r = roleOf(cs), k = r && Object.hasOwn(ROLE_SKILL, r.id) ? ROLE_SKILL[r.id] : null; return k && TRAINING_SKILLS.includes(k) ? k : TRAINING_SKILLS[0]; };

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
  /* the hourly fee in view while it is on (town review: 2,900 gp an hour until the gold runs out, and only a hover said a fee) */
  const q = on ? quoteFor(trainingQuotesOf(cs), jt.train) : null, fee = q && q.feeH > 0 ? t('bench.train_fee', { gold: gold(q.feeH) }) : '';
  const note = locked ? t('bench.train_locked', { level: whole(TRAINING_RULES.minLevel) }) : waited ? t('bench.train_waited') + (why ? ' ' + why : '') : fee;
  text(box.querySelector('.wk-train-note'), note);
  prop(box.querySelector('.wk-train-note'), 'hidden', !note);
}

/* the workstation's picture and name: a making trade's bench at the company's tier (Rustic Kitchen), a gathering trade's place */
function stationOf(st, trade) {
  if (WORK_BENCHES.trades[trade]) {
    const b = st.list.work ? st.list.work.benches.find((x) => x.trade === trade) : null, tier = b ? b.tier : 1;
    return { art: benchArt(trade, tier), name: t('bench.board_station', { bench: t('bench.bench_' + trade), name: t('bench.tier_' + tier) }) };
  }
  return { art: GATHER.includes(trade) || trade === 'artificing' ? art('place-' + trade) : null, name: t('bench.place_' + trade) };
}
const SURFACE = Object.freeze({ smithing: 'stone', mining: 'stone', runecutting: 'slate', artificing: 'slate', farming: 'earth', fishing: 'earth', woodcutting: 'earth' });

/* THE INGREDIENTS on the board, each with what the order takes and what the bag and Storage hold. The server's order is the judge: an order it
   quotes open is never drawn short (its `needs` are the amounts it takes), and a job at work has taken its ingredients already. */
function insHtml(g, r, need, held, mode) {
  return Object.entries(r.inputs || {}).map(([id, n]) => {
    const want = need[id] ?? n, have = held[id] || 0, short = mode === 'short' && have < want;
    const line = mode === 'taken' ? esc(t('bench.taken')) : short ? '<span>' + esc(t('bench.owned_n', { n: whole(have) })) + '</span> <span>' + esc(t('bench.missing_n', { n: whole(want - have) })) + '</span>' : esc(t('bench.owned_n', { n: whole(have) }));
    return '<div class="wk-in' + (short ? ' is-short' : '') + '" data-item="' + esc(id) + '"' + tipAttrs(id) + '><span class="ik-sock wk-sock">' + itemIconHtml(g, id) + '</span>'
      + '<b>' + esc(mode === 'taken' ? itemNameFor(id, 2) : whole(want) + ' ' + itemNameFor(id, want)) + '</b><small>' + line + '</small></div>';
  }).join('');
}

/* a gathering job's input: the trade's tool, and the work left in it (its own life: a crafted tool lasts longer than the Shop's) */
function toolInHtml(g, st, trade, lenMs) {
  const item = TOOL_ITEMS[TRADES[trade] ? TRADES[trade].tool : ''], w = st.list.work;
  if (!item) return '';
  const left = toolLeft(w, trade);
  const safe = w && w.tool ? w.tool.wearsFrom : null;   // a new company's tools do not wear yet
  const line = safe ? t('bench.tool_safe', { level: whole(safe) }) : left === null ? '' : Number.isFinite(lenMs) && left < lenMs ? t('bench.tool_wears') : t('bench.tool_lasts', { time: span(left) });
  const tip = toolTip(w, trade);
  return '<div class="wk-in is-tool" data-item="' + esc(item) + '"' + tipAttrs(item) + '><span class="ik-sock wk-sock">' + itemIconHtml(g, item) + '</span><b>' + esc(itemNameFor(item, 1)) + '</b><small>' + (tip ? '<span class="wk-tool-tip" title="' + esc(tip) + '">' + esc(line) + '</span>' : esc(line)) + '</small></div>';
}

/* how long the goods keep the party hunting: the company's real use an hour when the read carries it, else the catalogue's one-hero estimate */
function supplyOf(st, r, made) {
  /* only what a party eats or loads itself (a meal, a drink, a charge): ore or a bar is no hunting supply, however far down the chain it feeds one (town review) */
  const used = partyUse(runesFirst(st.list).use, r.face);
  if (!(KINDS[r.kind] && ['meal', 'charge'].includes(KINDS[r.kind].line)) && !(used > 0)) return null;
  const est = hourGoodsOf(r.face);
  /* the store's version of a supply counts with it: a party on store drinks uses drinks */
  const real = used || null, per = real || est;
  if (!(per > 0) || !(made > 0)) return null;
  const ms = Math.max(60000, Math.round((made / per) * 3600000 / 60000) * 60000), hours = span(ms);
  return { ms, hours, words: t(real ? 'bench.supply_real' : 'bench.supply_est', { hours }), tip: t(real ? 'bench.supply_real_tip' : 'bench.supply_est_tip', { n: whole(Math.round(per)), item: itemNameFor(r.face, Math.round(per)) }) };
}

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
  if (w.tool && w.tool.wearsFrom) return t('work.tool_new', { name: itemName(item), level: whole(w.tool.wearsFrom) });
  const left = toolLeft(w, r.trade);
  return left === null ? '' : t('bench.tool_left', { name: itemName(item), time: span(left) });
}

/* THE JOB TIME DAILY BUYING PAYS FOR in this order (the server's rule_ms: what runs past the time left): whole blocks, each a price of its own. The
   server sends the next one's; those after it cost more, so past one block the words say From. On hover, the gold the rule waits for. */
function boughtWords(cs, ms) {
  const b = workBlockOf(cs), rule = timeRuleOf(cs, 'work');
  if (!b) return { words: span(ms), tip: null };
  const n = Math.ceil(ms / b.blockMs), time = span(n * b.blockMs), purse = goldOf(cs);
  const need = rule && rule.reserve !== null && b.price !== null ? { need: gold(b.price + rule.reserve), reserve: gold(rule.reserve) } : null;
  return { words: b.price === null ? time : t(n > 1 ? 'bench.time_bought_from' : 'bench.time_bought_for', { time, gold: gold(b.price) }),
    tip: need ? t(purse !== null && purse < b.price + rule.reserve ? 'work.rule_short' : 'work.rule_needs', need) : null };
}

/* THE COVER BAR: an hour a segment over the day it fills (a supply: the party's hunting day; goods: the hero's work day), lit where this order
   covers it, hatched where a preset asked for more than the ingredients make */
function coverHtml(hours, wantH, segs) {
  let h = '';
  for (let i = 0; i < segs; i++) {
    const f = Math.max(0, Math.min(1, hours - i));
    h += '<i style="--f:' + f.toFixed(3) + '"' + (wantH > i + 0.001 && f < 1 ? ' class="is-miss"' : '') + '></i>';
  }
  return h;
}

/* the job that makes what an order lacks: the first short ingredient's maker, in another trade where one exists */
/* The first material the hero lacks for row `r` (its id), or null: the short line and its Go button name the same one (town review T115:
   "Not enough Bones" with 240 Bones owned and the Stings missing). */
function lackOf(st, r, need) {
  const all = Object.entries(r.inputs || {}), short = (of) => all.find(([id, n]) => (st.held[id] || 0) < of(id, n));
  const lack = short((_, n) => n) || short((id, n) => need[id] ?? n);   // what stops even one first (played 2026-12-30: it named Incisors for 100, and the Magic Essence for one was with another hero)
  return lack ? lack[0] : null;
}
function makerOf(st, r, need) {
  const id = lackOf(st, r, need);
  if (!id) return null;
  return st.list.rows.find((x) => x.face === id && x.trade !== r.trade) || st.list.rows.find((x) => x.face === id) || null;
}

/* how many Masterworks what is held makes, 1 at the least: it is made one at a time, so "100 Masterwork Steel Swords, 83h" spoke of nobody's order (played 2026-12-27) */
const canFinish = (r, held) => Math.max(1, Math.min(...Object.entries(r.inputs || {}).map(([id, n]) => Math.floor((held[id] || 0) / n))));

/* the goods a job that cannot start yet is shown for: the amount pressed, else 100 (a Masterwork or an Imbuement, which a helmet takes one of: canFinish) */
const plannedOf = (view, r, held) => (view.asked && view.asked.id === r.id && view.asked.n > 0 ? view.asked.n : (KINDS[r.kind] || {}).sure || r.kind === 'imbuement' ? canFinish(r, held) : 100);

/* what Add to Queue asks for: the order on the board, or for one whose materials the job before it may still make, the amount it is shown for */
const queueAmount = (f, pv) => (f.asking ? null : f.ok ? (f.order ? f.order.amount : f.amount) : pv ? pv.amount : null);

/** Draw the board for row `r` (null: no job to show). `v`: { job, trade, block, goods, what } from the body. */
export function patchBoard(board, ctx, st, view, r, v) {
  const cs = st.cs, sc = st.sc;
  if (!board.querySelector('.wk-conv')) board.innerHTML = boardHtml(cs);
  prop(board.querySelector('.wk-empty'), 'hidden', !!r);
  for (const part of board.querySelectorAll('.wk-name, .wk-conv, .wk-order')) prop(part, 'hidden', !r);
  text(board.querySelector('.wk-state'), t('bench.state_order'));
  if (!r) { prop(board.querySelector('.wk-run'), 'hidden', true); return; }
  const running = !!v.job && v.job.recipe === r.id, done = running && !!v.job.due;
  openOnDays(ctx, st, view, r, running);
  const f = factsOf(cs, r);
  attr(board, 'data-id', r.id);
  attr(board, 'data-state', done ? 'done' : running ? 'run' : 'order');
  text(board.querySelector('.wk-state'), t(done ? 'bench.state_done' : running ? 'bench.state_run' : 'bench.state_order'));
  text(board.querySelector('.wk-name'), v.goods);
  text(board.querySelector('.wk-perk'), v.perk);   // the goods' own effect in a hunt, which the Shop's version has none of (../../supply-says.js)
  /* the conversion on its surface: what goes in (the tool for a gathering trade), the workstation with this hero at it while it works, the goods */
  const conv = board.querySelector('.wk-conv');
  style(conv, 'background-image', 'url(' + art('surface-' + (SURFACE[r.trade] || 'wood')) + ')');
  const count = running ? v.job.count : f.order ? f.order.count : f.quote ? f.quote.count : Math.ceil(f.amount / Math.max(1, perTryOf(r.id)));
  /* a Masterwork's piece the hero has locked: that is the one reason, whatever else runs short */
  const lockedIn = !!r.quote && r.quote.error === 'item_locked';
  /* A JOB THAT CANNOT START YET (1686 `each`; the owner: keep its output, time and XP in view): what an amount of it would take and give, the
     amount pressed or 100 in whole lots (a Masterwork: the pieces in hand can become, or 1), its time the server's lot time scaled to it, its materials the lot's, against what is held */
  const ea = !running && !f.ok && !f.asking && r.each ? r.each : null;
  const pv = ea ? (() => { const n = lotAmount({ lot: ea.lot, max: Infinity }, plannedOf(view, r, st.held)) || ea.lot;
    return { amount: n, ms: Math.round((ea.ms * n) / ea.lot), times: n / ea.lot }; })() : null;
  const need = {};
  for (const [id, n] of Object.entries(r.inputs || {})) need[id] = pv && ea.needs && ea.needs[id] !== undefined ? Math.ceil(ea.needs[id] * pv.times) : f.order && f.order.needs && f.order.needs[id] !== undefined && !running ? f.order.needs[id] : n * Math.max(1, count);
  const shortNow = !running && !f.ok && !f.asking && !lockedIn && (((r.order && !r.order.ok && r.order.error === 'short_inputs') || (r.quote && !r.quote.ok && r.quote.error === 'short_inputs'))
    || (!!pv && Object.entries(need).some(([id, n]) => (st.held[id] || 0) < n)));
  const hasIns = Object.keys(r.inputs || {}).length > 0;
  markup(board.querySelector('.wk-ins'), hasIns ? insHtml(ctx.glyphs, r, need, st.held, running ? 'taken' : shortNow ? 'short' : 'held') : toolInHtml(ctx.glyphs, st, r.trade, running ? null : f.lenMs));
  const stn = stationOf(st, r.trade), station = board.querySelector('.wk-station');
  style(station, 'background-image', stn.art ? 'url(' + stn.art + ')' : '');
  text(board.querySelector('.wk-st-name'), stn.name);
  cls(station, 'is-live', running && !done);
  prop(board.querySelector('.wk-who'), 'hidden', !running);
  attr(board.querySelector('.wk-who canvas'), 'data-face', String(cs.slot));   // the hero picked now, not the one the board was first drawn for (town review T45)
  text(board.querySelector('.wk-who-n'), running ? nameWord(cs) : '');
  markup(board.querySelector('.wk-out > .wk-sock'), itemIconHtml(ctx.glyphs, r.face));
  attr(board.querySelector('.wk-out'), 'data-wk-item', r.face);
  const amount = running ? (v.job.amount ?? v.job.count * perTryOf(r.id)) : pv ? pv.amount : f.made, made = running && v.job.landed ? v.job.landed.made : 0;
  text(board.querySelector('.wk-out-n'), (running && !done ? whole(made) + ' / ' : !running && f.about ? '~' : '') + whole(amount) + ' ' + itemNameFor(r.face, amount));   // finished: the whole amount, as Made says (town review T68)
  text(board.querySelector('.wk-out-name'), withNeed(cs, r.face, v.what));   // ...and what it asks of this hero, before the order is paid for
  cls(conv, 'is-done', done);
  /* the order, or the running job in its place */
  const order = board.querySelector('.wk-order');
  prop(order, 'hidden', running);
  prop(board.querySelector('.wk-run'), 'hidden', !running);
  patchTrain(order, cs, sc);
  patchQueue(board, ctx, st, v.job, running ? null : queueAmount(f, pv));
  const bar = board.querySelector('.wk-onboard');
  prop(bar, 'hidden', !running);
  if (running) { patchRun(board, st, r, v.job, !!sc.pending, view); text(board.querySelector('.wk-last'), ''); prop(board.querySelector('.wk-last'), 'hidden', true); return; }
  /* THE AMOUNT: a preset lights only when the order's amount is exactly what it asks; one the ingredients cannot fill is marked short; Max lights
     only when no other preset gives the same amount. The typed box is the order's amount (never while the player types in it). */
  const lots = { lot: f.lot, max: f.max }, presets = PRESETS.map((n) => ({ n, at: lotAmount(lots, n) })), same = presets.some((p) => p.at === f.max && p.at === lotAmount({ lot: f.lot, max: Infinity }, p.n));
  for (const b of order.querySelectorAll('.wk-presets > button')) {
    const raw = b.getAttribute('data-n'), isMax = raw === 'max', n = Number(raw), at = isMax ? f.max : lotAmount(lots, n), full = isMax || lotAmount({ lot: f.lot, max: Infinity }, n) === at;
    attr(b, 'aria-pressed', String(pv ? !isMax && lotAmount({ lot: ea.lot, max: Infinity }, n) === pv.amount : f.max > 0 && f.ok && at === f.amount && full && !(isMax && same)));
    cls(b, 'is-part', !isMax && f.max > 0 && !full);
    attr(b, 'title', !isMax && f.max > 0 && !full ? t('bench.preset_short', { n: whole(at), item: itemNameFor(r.face, at) }) : null);
    prop(b, 'disabled', !f.max && (!pv || isMax));   // an order past the ingredients can be looked at before they are in (play review, 2026-12-28: Might I stood at 100, 53h)
  }
  const num = order.querySelector('.wk-num');
  if (board.ownerDocument.activeElement !== num) prop(num, 'value', f.max > 0 ? whole(f.amount) : pv ? whole(pv.amount) : '');
  prop(num, 'disabled', !f.max && !pv);
  attr(num, 'title', f.lot > 1 ? t('bench.amount_lots', { lot: whole(f.lot) }) : t('bench.amount_any'));
  for (const b of order.querySelectorAll('[data-hs-act="wamt-step"]')) prop(b, 'disabled', pv ? b.getAttribute('data-d') !== '1' && pv.amount <= ea.lot : !f.max || (b.getAttribute('data-d') === '1' ? f.amount >= f.max : f.amount <= f.lot));
  /* the facts, every one the server's order; XP and the Level after it are the trades' one table over the order's time */
  const set = (k, words, tip, html) => { const row = order.querySelector('[data-f="' + k + '"]'); if (html) markup(row.lastElementChild, words); else text(row.lastElementChild, words); attr(row.lastElementChild, 'title', tip || null); prop(row, 'hidden', words === ''); };
  set('takes', f.ok && Number.isFinite(f.lenMs) ? leftSpan(f.lenMs) : pv ? leftSpan(pv.ms) : f.asking ? t('controls.loading') : '');
  const gain = orderXp(st, r, pv ? pv.ms : null);
  set('xp', gain ? esc(whole(gain.xp) + ' ' + TRADES[r.trade].name) + (gain.to > gain.from ? ' <b class="is-up">' + esc(t('bench.then_rise', { from: whole(gain.from), to: whole(gain.to) })) + '</b>' : '') : '', null, true);
  const sup = f.ok ? supplyOf(st, r, f.made) : null, bid = st.shop && st.shop.bids ? st.shop.bids.get(r.face) : null;
  /* the supply's hours are said once, by the line over the cover bar (town review: a Party Hunting Supply row said 157h 34m again) */
  set('worth', f.ok && bid > 0 ? gold(bid * f.made) : '');
  set('tool', f.ok ? toolWords(st, r, f) : '', toolTip(st.list.work, r.trade));
  set('cost', f.ok && f.gold > 0 ? gold(f.gold) : '');
  const buys = f.ok && f.ruleMs > 0 ? boughtWords(cs, f.ruleMs) : null;
  set('bought', buys ? buys.words : '', buys ? buys.tip : null);
  cls(order, 'is-buying', !!buys);
  const slots = f.ok ? slotsShort(cs, [r.face, ...Object.keys(r.inputs || {})]) : null;
  const tight = slots ? t('bench.slots_short', { n: whole(slots.need), free: whole(slots.free) }) : '';
  /* the cover bar and its line: a supply over the party's hunting day, goods over the hero's work day */
  const day = st.day, dayMs = sup ? STAMINA_MAX_MS[day && day.premium ? 'premium' : 'free'] : day ? day.capMs : null;
  const coverMs = sup ? sup.ms : f.ok ? f.lenMs : 0, segs = dayMs ? Math.max(1, Math.round(dayMs / 3600000)) : 0;
  const pressed = view.asked && view.asked.id === r.id && !view.asked.max ? view.asked.n : null, wantMs = pressed && f.made > 0 && pressed > f.made ? coverMs * (pressed / f.made) : coverMs;
  markup(order.querySelector('.wk-cover'), segs && coverMs > 0 ? coverHtml(coverMs / 3600000, wantMs / 3600000, segs) : '');
  prop(order.querySelector('.wk-cover'), 'hidden', !(segs && coverMs > 0));
  /* a press past what the ingredients make (500 with 292): the order is cut to the most, and the line says so in view, not only on hover (town review) */
  const cut = !shortNow && f.ok && pressed && f.made > 0 && pressed > f.made && f.amount === f.made && matsFor(r, st.held) <= f.made;
  /* goods: the bar alone shows the work day, the Duration row its length ("Uses 9h 59m of the 10h Work Day" said Duration again: town review) */
  const supEl = order.querySelector('.wk-supply'), maker = shortNow ? makerOf(st, r, need) : null, hasLine = !!sup || shortNow || cut, lack = shortNow ? lackOf(st, r, need) : null;
  /* another hero in town holds enough of it for a lot: who, and the press that puts it in Storage, before the press that sends this hero to make more */
  const holder = lack ? holderAmong(ctx, cs, [{ item: lack, lack: Math.max(1, (r.inputs[lack] || 1) - (st.held[lack] || 0)) }], 'skills-trade') : null;
  text(supEl.firstElementChild, shortNow ? t('bench.short_one', { item: itemNameFor(lack || Object.keys(r.inputs || {})[0] || r.face, 2) }) + (holder ? ' ' + t('work.job_held_by', { name: holder.name, qty: whole(holder.qty) }) : '')
    : cut ? t('bench.preset_short', { n: whole(f.made), item: itemNameFor(r.face, f.made) }) : sup ? sup.words : '');
  attr(supEl.firstElementChild, 'title', sup && !shortNow && !cut ? sup.tip : null);
  cls(supEl, 'is-short', shortNow || cut);
  markup(supEl.querySelector('.wk-go'), holder ? IK.btn(t('work.job_fetch'), { act: 'tjob-fetch', off: !!sc.pending, attrs: { 'data-slot': holder.slot, 'data-item': holder.item } }) : maker ? IK.btn(t(GATHER.includes(maker.trade) ? 'bench.go_gather' : 'bench.go_open', { trade: TRADES[maker.trade].name }), { act: 'wgoto', attrs: { 'data-id': maker.id } }) : '');
  prop(supEl, 'hidden', !hasLine);
  /* the last job's result, on its own row */
  const last = st.list.last && st.list.last.recipe === r.id ? lastLineOf(v.job, st.list.last, st.list.rows) : '';
  text(board.querySelector('.wk-last'), last);
  prop(board.querySelector('.wk-last'), 'hidden', !last);
  /* a Masterwork against what each hero wears now, before it is paid for (who-gains.js); it is made a few at a time, so the presets give their room */
  const isOne = isMade(r.face), fits = order.querySelector('.wk-fits');
  cls(order, 'is-made', isOne);
  const gains = isOne ? gainsHtml(heroesOf(ctx), r.face) : mealHtml(ctx.glyphs, cs, r);
  prop(fits, 'hidden', !gains); markup(fits, gains);
  /* START: on only with the server's order in hand, this hero free, no job running and the purse holding what it takes; a press on it off says why */
  const poor = f.ok && f.gold > 0 && st.gold !== null && f.gold > st.gold;
  const why = v.block || (v.job ? t('work.jobs_one') : '') || (st.list.off && !st.list.loading ? offWords(st.list.why) : '') || (!f.ok && !f.asking ? shutWords(cs, r) || (f.why ? offWords(f.why) : '') : '') || (poor ? feeShort(cs, f.gold) : '') || (slots && slots.sure ? tight : '');
  const start = order.querySelector('.wk-start');
  prop(start, 'disabled', !f.ok || f.asking || !!why || !!sc.pending || !(f.amount > 0));
  attr(start, 'data-off-why', why || null);
  patchBusy(order, st, v.job, !!sc.pending, view);
  /* ...and says it over the button, not only on a press (town review T88: a gray Start in a hunt or while training, with no reason in view); the job
     running is the row over it already */
  const said = !!why && !sc.pending && !f.asking;
  const line = said && (!!v.block || !v.job);
  /* Storage that may be short (kinds kept for Market listings could cover it) is said there too, with Start left on: the server decides */
  const note = line ? why : why ? '' : tight;
  /* training ends right here, as the hunt's and the Tower's doors end it (../../stop-jobs.js) */
  const yard = line && !!v.block && trainsNow(cs), going = yard && typeof cs.leaveAt === 'function' && cs.leaveAt() !== null, free = order.querySelector('.wk-free');
  text(order.querySelector('.wk-why > span'), going ? t('training.busy_stop') : note);
  text(free, yard && !going ? t('training.press_stop') : '');
  prop(free, 'hidden', !yard || going);
  prop(order.querySelector('.wk-why'), 'hidden', !note);
  text(start, f.asking ? t('controls.loading') : t('bench.start_trade', { trade: TRADES[r.trade].name }));
}
const nameWord = (cs) => nameOf(cs) || '';

/* the XP a finished job earned: its length at the trade's rate for its recipe's Level (src/core xpPm), null when either is unknown */
function jobXp(st, job, r) {
  const tr = st.jobs && job.trade ? st.jobs.trades[job.trade] : null, pm = tr && r ? xpPm(Math.max(tr.level, r.rLevel), r.rLevel) : null;
  return pm ? Math.floor(((job.endsAt - job.startedAt) * pm) / 1000000) : null;
}

/* a length still to come, rounded UP to the minute: the last minute reads 1m, never 0m (town review: "0m left", 2m 52s read 2m) */
const leftSpan = (ms) => span(Math.ceil(Math.max(0, ms) / 60000) * 60000);

/* the ask Stop raises, on the running job's board and on another order's */
const stopAsk = (job) => askHtml({ q: t('bench.stop_ask', { item: itemNameFor(job.face, 2) }), note: t('bench.stop_note'), yes: t('bench.stop_job') });
const msLeft = (cs, job) => { const srv = serverNowOf(cs); return job.due ? 0 : Math.max(0, job.endsAt - (Number.isFinite(srv) ? srv : Date.now())); };

/* THE HERO IS AT ANOTHER JOB: its name, its time left, and the press that ends it where Start stands without a job; the ask takes the row's place */
function patchBusy(order, st, job, pending, view) {
  const row = order.querySelector('.wk-busy'), ask = order.querySelector('.wk-busy-ask'), asking = !!job && !job.due && !!view.ask && view.ask.kind === 'stop';
  prop(row, 'hidden', !job || asking);
  prop(ask, 'hidden', !asking);
  prop(order.querySelector('.wk-do-r'), 'hidden', asking);
  markup(ask, asking ? stopAsk(job) : '');
  const end = order.querySelector('.wk-busy-end');
  prop(end, 'hidden', !job);
  prop(order.querySelector('.wk-start'), 'hidden', !!job);
  if (!job) return;
  text(row.querySelector('.wk-busy-l'), t(job.due ? 'bench.state_done' : 'bench.state_run'));
  text(row.querySelector('.wk-busy-n'), itemNameFor(job.face, 2));
  text(row.querySelector('.wk-busy-t'), job.due ? '' : t('bench.left_n', { time: leftSpan(msLeft(st.cs, job)) }));
  attr(end, 'data-hs-act', job.due ? 'tjob-collect' : 'tjob-stop');
  text(end, t(job.due ? 'work.job_collect' : 'bench.stop_current'));
  prop(end, 'disabled', pending);
}

/* THE RUNNING JOB: its time left and what it has made, the bar on the board on the server's clock, Stop (it asks first), Collect once due */
function patchRun(board, st, r, job, pending, view) {
  const cs = st.cs;
  const run = board.querySelector('.wk-run'), len = Math.max(1, job.endsAt - job.startedAt), left = msLeft(cs, job);
  const amount = job.amount ?? job.count * perTryOf(job.recipe), made = job.landed ? job.landed.made : 0;
  const jt = jobThenOf(cs), after = run.querySelector('[data-f="after"]');
  const next = firstOf(st);   // a job lined up comes before the training or the rest (review 2026-12-30: "Then: Rests in town" over three waiting jobs)
  prop(after, 'hidden', !jt && !next);
  if (next || jt) text(after.lastElementChild, next || (jt.train ? t('bench.then_train', { skill: skillWord(jt.train) }) : t('bench.then_rest')));
  const leftRow = run.querySelector('[data-f="left"]');
  text(leftRow.lastElementChild, leftSpan(left));
  prop(leftRow, 'hidden', !!job.due);
  /* FINISHED (town review T46): the order's whole amount is made the moment it is due (its ingredients were taken at Start), so it reads Made, where
     it goes and the XP of its length on the trade's rate, as the prototype's Finished board does; Collect still hands it over */
  const sofar = run.querySelector('[data-f="sofar"]');
  text(sofar.firstElementChild, t(job.due ? 'bench.made' : 'bench.made_so_far'));
  text(sofar.lastElementChild, job.due ? whole(amount) + ' ' + itemNameFor(job.face, amount) : t('bench.made_of', { made: whole(made), amount: whole(amount), item: itemNameFor(job.face, amount > 1 ? 2 : 1) }));
  const sent = run.querySelector('[data-f="sent"]'), gain = run.querySelector('[data-f="gain"]'), xp = job.due ? jobXp(st, job, r) : null;
  prop(sent, 'hidden', !job.due);
  text(sent.lastElementChild, job.due ? t('bench.to_storage') : '');
  prop(gain, 'hidden', !xp);
  text(gain.lastElementChild, xp ? whole(xp) + ' ' + (TRADES[job.trade] ? TRADES[job.trade].name : '') : '');
  const pct = Math.min(100, Math.max(0, (100 * (len - left)) / len)), bar = board.querySelector('.wk-onboard');
  style(bar.querySelector('i'), 'width', pct.toFixed(2) + '%');
  text(bar.querySelector('span'), job.due ? t('bench.state_done') : t('bench.left_n', { time: leftSpan(left) }));
  const end = run.querySelector('.wk-end');
  attr(end, 'data-hs-act', job.due ? 'tjob-collect' : 'tjob-stop');
  text(end, t(job.due ? 'work.job_collect' : 'bench.stop_job'));
  prop(end, 'disabled', pending);
  prop(run.querySelector('.wk-run-note'), 'hidden', !!job.due);
  const asking = !!view.ask && view.ask.kind === 'stop' && !job.due;
  markup(run.querySelector('.wk-run-ask'), asking ? stopAsk(job) : '');
  prop(run.querySelector('.wk-run-do'), 'hidden', asking);
}

function startPicked(ctx, st, r, repaint) {
  const cs = st.cs, sc = st.sc, f = factsOf(cs, r);
  if (!f.ok || f.asking) { repaint(); return; }
  const send = f.order ? () => startTradeOrder(ctx.account, cs, r.id, f.order.amount, f.order.work ? f.order.work.gold : 0)
    : () => startTradeJob(ctx.account, cs, r.id, f.quote.count, f.quote.fee);
  runIntent(sc, repaint, send, t('work.job_starting'), (a) => { askAgain(cs); return startedSaid(sc, a); }, cs);   // the start took its tools: they are read again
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
  if (action === 'wtrain') skill = jt.train ? null : (view.trainSkill || roleSkill(cs));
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
  if (ev.type === 'change') { clearTimeout(view.typing); if (action === 'wamt-typed') { view.asked = { id: r.id, n: Number(el.value.replace(/[^\d]/g, '')) }; pick(ctx, cs, r, f, Number(el.value.replace(/[^\d]/g, '')), repaint);
    /* the box the player typed in shows the whole lots ordered, also while it keeps the focus (Enter) */
    const now = factsOf(cs, r);
    if (now.max > 0) el.value = whole(now.amount);
    else if (view.asked.n > 0 && r.each) el.value = whole(lotAmount({ lot: r.each.lot, max: Infinity }, view.asked.n) || r.each.lot);
    repaint(); return true; } return false; }
  if (ev.type !== 'click') return false;
  if (action === 'wamt') { const n = el.getAttribute('data-n'); view.asked = { id: r.id, n: n === 'max' ? f.max : Number(n), max: n === 'max' }; pick(ctx, cs, r, f, n === 'max' ? f.max : Number(n), repaint); repaint(); return true; }
  if (action === 'wamt-step' && !(f.max > 0) && r.each) { const lot = r.each.lot; view.asked = { id: r.id, n: Math.max(lot, plannedOf(view, r, st.held) + Number(el.getAttribute('data-d')) * (lot > 1 ? lot : 10)) }; repaint(); return true; }
  if (action === 'wamt-step') { const to = f.amount + Number(el.getAttribute('data-d')) * (f.lot > 1 ? f.lot : 10); view.asked = to >= f.max ? { id: r.id, n: f.max, max: true } : { id: r.id, n: 0, tries: to }; pick(ctx, cs, r, f, to, repaint); repaint(); return true; }
  if (actQueue(ctx, st, action, el, r, queueAmount(f, !f.ok && r.each ? { amount: lotAmount({ lot: r.each.lot, max: Infinity }, plannedOf(view, r, st.held)) || r.each.lot } : null), repaint)) return true;
  if (action === 'stop-training') { runIntent(sc, repaint, () => stopTraining(cs), t('training.busy_stop'), () => '', cs); return true; }
  if (action === 'work-go') { if (view.hold === r.id) return true; startPicked(ctx, st, r, repaint); return true; }
  /* Stop asks first (the coordinator's 12-23 list: "Stop ends the job without asking"); its yes ends the job, Collect needs no ask */
  if (action === 'tjob-fetch') { fetchHeld(ctx, cs, sc, el, repaint); return true; }
  if (action === 'tjob-stop') { view.ask = { kind: 'stop' }; sc.msg = ''; repaint(); return true; }
  if (action === 'confirm-no' && view.ask && view.ask.kind === 'stop') { view.ask = null; repaint(); return true; }
  if ((action === 'confirm-yes' && view.ask && view.ask.kind === 'stop') || action === 'tjob-collect') {
    const early = action === 'confirm-yes';
    view.ask = null;
    /* the window stays on the job shown: the ended one (town review: it jumped to Farming once the job was gone), or the order it held back */
    view.trade = r.trade; view.pick = r.id;
    runIntent(sc, repaint, () => endTradeJob(ctx.account, cs, early), t(early ? 'work.job_stopping' : 'work.job_collecting'), () => t(early ? 'work.job_stopped' : 'work.job_collected'), cs);
    return true;
  }
  return false;
}
