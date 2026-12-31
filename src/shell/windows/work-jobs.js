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
import { tradeJobsOf, placesOf, tradeLevelOf } from '../../session/trade-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { firstBatch, firstPick } from './first-batch.js'; import { followedQuest } from '../quest-door.js'; import { partListOf as jobListOf, askJobQuotes, askAgain, pickCount, rowQuoteOf, startGold } from '../../session/job-quotes.js';
import { goldOf, heldOf } from '../../session/item-sections.js';
import { startTradeJob, startTradeOrder, endTradeJob } from '../../session/trade-intents.js';
import { moveStorageMany } from '../../session/storage-intents.js';
import { levelOf } from '../../session/character-sections.js';
import { TRADES, KINDS } from '../../data/trades.js';
import { TRADE_ABOUT } from '../../data/skill-guide.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { jobRecipes } from '../../core/trades.js';
import { text, cls, prop, attr, style, rows, element } from '../../render/paint.js';
import { patchParts, placesParts } from '../goto.js';
import { fitWords } from '../hunt-list.js';
import { withNeed } from '../gear-gate.js'; import { isMade, madeWords } from '../made-better.js';
import { spansHtml, patchSpans, spanCount } from './work-spans.js';
import { catsCue } from './work-cats-cue.js';
import { benchHtml, fitHtml, patchBench } from './work-bench.js';
import { rowLevelWords, shutWords, shortOf, holderOf, feeShort, startJobBlock, jobHoldWords, shortfallWords, nothingMadeWords, bandGround, tookWords, backWords, imbueJobLine } from '../job-words.js';
import { whole, gold, hoursWords, listWords, SEP_PART } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName, itemNameFor, itemIconHtml } from '../widgets/bits.js';
import { runIntent, refusalWords, sayOff } from '../intent-words.js';
import { t } from '../../render/player-text.js'; import { say } from '../../data/lang.js';
import { tradeUnlockLine, tradeLevelLine } from './skills.js';
import { WORK_CATEGORIES, workCategoryOf } from '../../data/work-categories.js';
import { whyHtml, whyOpen, patchWhy, countDone } from './work-why.js';

/* the panes that have asked for their quotes since they were built: a new pane is a window just opened */
const OPENED = new WeakSet();
const tradeName = (id) => (TRADES[id] && TRADES[id].name) || id;
/* GOODS A TRY (lane/kit-sizes): the catalogue's `out` a recipe (core/trades.js setGoods, the one source the server's hr_trade_recipes is
   generated from). Display only: it names what a try is; every count and price on the row is the server's quote. */
let PER = null;
export const perTryOf = (id) => { if (!PER) PER = new Map(jobRecipes().map((r) => [r.id, r.out])); return PER.get(id) || 1; };

/* GOODS A HUNTED HOUR BURNS (QA pass 14: Cut Blank Runes said 7,500 was 150 h, but 100 blanks cut 1,500 runes, one hour): a meal or a
   charge set is one hero's hunted hour (core/trades.js setGoods), and any other good is what its consumers spend for that hour, followed
   down the chain (50 Rune Essence cut 50 Blank Runes, 100 of those one hour of runes). The fewest any consumer spends; null for a good no
   hunted hour burns. Display only, from the catalogue the server's rows are generated from. */
let HOUR = null;
export function hourGoodsOf(face) {
  if (!HOUR) {
    HOUR = new Map();
    const all = jobRecipes();
    const walk = (f, seen) => {
      if (HOUR.has(f)) return HOUR.get(f);
      if (seen.has(f)) return null;
      seen.add(f);
      const kit = all.find((r) => r.face === f && ['meal', 'charge'].includes(KINDS[r.kind] && KINDS[r.kind].line));
      let n = kit ? kit.out : null;
      for (const c of kit ? [] : all.filter((r) => r.inputs[f] > 0 && r.early !== f)) {
        const h = walk(c.face, seen);
        if (h) n = Math.min(n ?? Infinity, (c.inputs[f] * h) / c.out);
      }
      HOUR.set(f, n);
      return n;
    };
    for (const r of all) walk(r.face, new Set());
  }
  return HOUR.get(face) ?? null;
}

/** WHICH ROWS SHOW: every row the server quotes open, and of the shut ones each trade's NEXT unlock (its lowest shut Level), so the list
    says what comes next without the whole ladder (QA pass 8). A shut row whose input sits on a ground out of reach (`isFar`, QA pass 9)
    folds too, except each trade's LEAD (leadRow), the one the Skills tab names (QA pass 14). Answers { shown, hidden }. */
export function foldRows(rows, isOpen, isFar = (_r) => false) {
  const next = {};
  const far = (r) => !isOpen(r) && isFar(r);
  for (const r of rows) if (!isOpen(r) && !far(r)) next[r.trade] = Math.min(next[r.trade] ?? Infinity, r.rLevel);
  const leads = new Set([...new Set(rows.map((r) => r.trade))].map((tr) => leadRow(rows, tr)).filter(Boolean));
  const shown = rows.filter((r) => isOpen(r) || leads.has(r) || (!far(r) && r.rLevel <= next[r.trade]));
  return { shown, hidden: rows.length - shown.length };
}

/** A TRADE'S NEXT UNLOCK (QA pass 14: at Woodcutting 15 the Skills tab promised "Lv 21: Chop Willow Logs" while Chop Oak Logs, Level 11,
    waited on Mosslight Glade): of the rows the server shuts by the trade Level or the band, the lowest Level, then the shallowest band,
    then the server's order; null when none is shut so. The Jobs list always shows it and the Skills tab names it in its words. Pure. */
export function leadRow(rows, trade) {
  let lead = null;
  for (const r of rows) {
    if (r.trade !== trade || !r.quote || r.quote.ok || !['rung_locked', 'band_locked', 'bench_locked'].includes(r.quote.error)) continue;
    if (!lead || r.rLevel < lead.rLevel || (r.rLevel === lead.rLevel && r.band < lead.band)) lead = r;
  }
  return lead;
}

/** THE SKILLS TAB'S NEXT LINE, AS THE JOBS LIST SHOWS IT (the Work window hands it to skills.js tradeLedger): the server's quotes' lead row,
    "Lv 21: Chop Willow Logs" for a trade Level short and "Chop Oak Logs · Hunt Mosslight Glade first" for a band's depth record; nothing
    once none is shut so; tradeUnlockLine's Level line only until the quotes are read. { one, more, all }. Pure over the session's sections. */
export function tradeNextLine(cs, trade, level, xp = null) {
  const rows = jobListOf(cs).rows;
  if (!rows.length) return tradeUnlockLine(trade, level, xp);
  const lead = leadRow(rows, trade);
  if (!lead) return { one: '', more: '', all: '' };
  if (lead.quote.error !== 'rung_locked') {
    const one = t('work.skill_next_gate', { name: lead.name, gate: shutWords(cs, lead) });
    return { one, more: '', all: one };
  }
  const at = rows.filter((r) => r.trade === trade && r.quote && r.quote.error === 'rung_locked' && r.rLevel === lead.rLevel);
  return tradeLevelLine(lead.rLevel, [lead.name].concat(at.filter((r) => r !== lead).map((r) => r.name)), xp);
}

/** THE COMPANY'S REACH: the highest Level among the account's heroes (a band opens on any hero's depth record, 1073 hr_trade_band_open),
    or null when none is known yet. Display only. */
export function reachLevel(ctx) {
  const peers = typeof ctx.peers === 'function' ? ctx.peers() : [];
  let top = null;
  for (const cs of [ctx.character].concat(peers || [])) {
    const lv = cs ? levelOf(cs) : null;
    if (lv && (top === null || lv.level > top)) top = lv.level;
  }
  return top;
}

/** IS THIS SHUT ROW OUT OF REACH? Its band is shut (or its trade Level is short, with the band behind it), and the ground that opens the
    band is one the Hunts list calls Far above level for `level` (hunt-list.js fitWords), or no ground opens it in this build. A short row
    is never far: the server checks the band before the materials, so its band is open. Display only: every Start is the server's. */
export function farRow(r, level) {
  const q = r.quote;
  if (!q || q.ok || !Number.isInteger(level) || !Number.isInteger(r.band) || r.band <= 0) return false;
  if (q.error !== 'band_locked' && q.error !== 'rung_locked') return false;
  const g = bandGround(r.band, Object.keys(r.inputs || {}));
  if (!g) return true;
  const fit = fitWords(HUNT_INDEX[g.hunt], level);
  return !!fit && fit.tone === 'far';
}

/** The pane's skeleton (inside the Work window). THE JOBS BOARD (lane/work-tab, Tyler 2026-12-06: "This scroll is terrible"): the
    categories (src/data/work-categories.js) as a rail, one compact line a job in the ONE list that scrolls, and the picked job's card
    beside it (its uses, the server's quote, the Amount and Start). `aside`: what stands under the card (the bought work, the Hallmark). */
export function jobsPaneHtml(aside = '', railFoot = '', dayHtml = '') {
  const cat = (c) => '<button type="button" class="hw-cat hw-jobs-cat" data-hs-act="tjob-cat" data-cat="' + esc(c.id) + '" aria-pressed="false">'
    + '<span class="hw-jobs-cat-name">' + esc(c.label) + '</span><small class="hw-jobs-cat-n"></small></button>';
  return '<div class="hw-jobs" hidden>'
    /* one box, always there: the running job's line, or the last one's result (QA pass 13: a Start pushed every row down by it) */
    + '<div class="hw-burying hw-jobs-now" role="status">' + dayHtml + '<span class="hw-burying-q"></span><span class="hw-burying-q hw-jobs-last"></span>'
    + '<button type="button" class="hh-tool" data-hs-act="tjob-collect" title="' + esc(t('work.job_collect_tip')) + '">' + esc(t('work.job_collect')) + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="tjob-stop" title="' + esc(t('work.job_stop_tip')) + '">' + esc(t('work.job_stop')) + '</button></div>'
    + '<p class="hh-empty hw-jobs-loading" role="status">' + esc(t('share.state_unread')) + '</p>'
    /* every Start off, said once over the rows: the hero is out, at the Hearth or at a job (QA pass 10), or the last read was refused or lost */
    + '<p class="hw-why hw-jobs-why" role="status"></p>'
    + '<div class="hw-jobs-board"><div class="hw-cats hw-jobs-cats" role="toolbar">' + WORK_CATEGORIES.map(cat).join('') + railFoot + '</div>'
    /* a sheet's strip runs past its edge (5 categories in 288 px at 667x375): this press at its end says there are more and shows them, and one at its start goes back (QA phone
       pass 2026-12-11: "Crafting" cut, "Runes" past the edge with no cue); off once the strip's end is in view, never on the desktop's rail */
    + '<button type="button" class="hh-tool hw-jobs-cats-more" data-hs-act="tjob-cats-more" aria-label="' + esc(t('work.cats_more')) + '" hidden>\u203a</button>'
    + '<button type="button" class="hh-tool hw-jobs-cats-more is-back" data-hs-act="tjob-cats-back" aria-label="' + esc(t('work.cats_back')) + '" hidden>\u2039</button>'
    + '<div class="hw-jobs-listcol"><ul class="hw-ledger hw-jobs-rows"></ul><p class="hs-note hw-jobs-more"></p></div>'
    + '<div class="hw-jobs-side"><div class="hw-jobs-detail"></div>' + aside + '</div></div></div>';
}

/* A JOB'S LINE IN THE LIST: what it makes, its name, and the decision in one short line (the time and the fee the server quotes, or why it
   is shut); its trade Level at the right. A press picks it into the card. data-hs-find: a link to this job (the bag's Cook, an item's
   "Made with", the coach: src/shell/goto.js) brings this line into view, and the link picks it (patchJobsPane). */
function pickHtml(g, r) {
  return '<li class="hw-jobs-line" data-id="' + esc(r.id) + '" data-hs-find="' + esc(r.id) + '"><button type="button" class="hw-jpick" data-hs-act="tjob-pick" data-id="' + esc(r.id) + '">'
    + '<span class="hw-ico">' + itemIconHtml(g, r.face) + '</span>'
    + '<span class="hw-jpick-name"><b></b><small class="hw-jpick-sub"><span class="hw-jpick-lv"></span><span class="hw-jpick-why"></span></small></span></button></li>';
}

/** THE QUOTE'S LINE short of an input: "Needs 146 Turnips, have 0" and where it comes from as a link, the dot between them the line's own
    (format.js SEP_PART: never at a line's end, qa-mid-1211 b: "have 0 ·" stood alone when the link wrapped); else the server's words. Pure. */
export function quoteParts(short, said, holder = null) {
  if (!short) return [said];
  /* another hero's bag holds it: who, and the press under it fetches it (never the ground it drops on) */
  if (holder) return [short.head + '. ' + t('work.job_held_by', { name: holder.name, qty: whole(holder.qty) })];
  return [short.head].concat(short.places.length ? [SEP_PART].concat(placesParts(short.places)) : []);
}

/** A JOB'S LINE IN WORDS: the server's time and fee for an open job ("8 m · 226 gp"), the purse short, or why it is shut; nothing while
    a job runs (the line over the board has it). Display only. */
export function pickWords(cs, r, v) {
  if (v.job) return v.job.recipe === r.id ? t('work.jobs_working') : '';
  const q = r.quote;
  if (!q) return t('share.state_unread');
  if (!q.ok) return shutWords(cs, r);
  if (poorOf(q, v.purse)) return feeShort(cs, startGold(q));
  /* one short phrase, never two values on a dot: "8 m for 226 gp", "8 m, free" */
  const time = q.lenMs !== null && Number.isFinite(q.lenMs) ? keep(leftWords(q.lenMs)) : '';
  const cost = startGold(q), fee = keep(gold(cost));
  if (!time) return cost > 0 ? fee : t('work.jobs_free');
  return cost > 0 ? t('work.pick_time_fee', { time, fee }) : t('work.pick_time_free', { time });
}

function patchPick(cs, li, r, sc, v) {
  text(li.querySelector('.hw-jpick-name b'), r.name);
  /* a trade is explained where its name is first read: here on a hover, and in the picked job's card in plain sight */
  attr(li.querySelector('.hw-jpick'), 'title', [r.name, TRADE_ABOUT[r.trade]].filter(Boolean).join('\n'));
  /* the trade Level first ("Smithing 1", or "Needs Smithing 11" in bold while it is short), then the decision */
  const short = !!r.quote && r.quote.error === 'rung_locked';
  /* an open job says its time and fee alone: its trade Level is met, and the card names it (plain-words: "Cooking 1 · 8 m · 226 gp") */
  text(li.querySelector('.hw-jpick-lv'), short ? t('work.row_level', { skill: tradeName(r.trade), level: r.rLevel }) : '');
  const s = startRowOf(cs, r);   // an amount picked says its own time here too (review 2026-12-29: "8m, free" on the row, "Takes 4m" on its card)
  text(li.querySelector('.hw-jpick-why'), short && !v.job ? '' : pickWords(cs, s.quote ? s : r, v));
  const open = !!(r.quote && r.quote.ok) && !poorOf(r.quote, v.purse);
  cls(li, 'is-locked', !open);
  cls(li, 'is-on', !!v.job && v.job.recipe === r.id);
  cls(li, 'is-picked', sc.pick === r.id);
  attr(li.querySelector('.hw-jpick'), 'aria-pressed', String(sc.pick === r.id));
  cls(li.querySelector('.hw-jpick-lv'), 'is-short', short);
}

/** What the job's trade is and which jobs raise it, a line in the card (Tyler 2026-12-19, at "Needs Woodcrafting 11"). Pure. */
export const aboutHtml = (trade) => (TRADE_ABOUT[trade] ? '<small class="hw-job-about">' + esc(TRADE_ABOUT[trade]) + '</small>' : '');

/* THE PICKED JOB'S CARD (the work row's layout, windows.css .hw-work-row): what it makes, its name with the trade Level that opens it, what
   one attempt uses, then the server's quote or why it is shut; the Amount and Start under it. */
function rowHtml(g, r, open = false, doc = null) {
  return '<div class="hw-line hw-work-row hw-job" data-id="' + esc(r.id) + '">'
    + '<span class="hw-ico" title="' + esc(itemName(r.face)) + '">' + itemIconHtml(g, r.face) + '</span>'
    + '<span class="hw-line-name"><span class="hw-work-top"><b class="hw-job-name"></b><small class="hw-work-lv"></small></span>'
    + aboutHtml(r.trade)
    + '<small class="hw-job-inputs"></small><small class="hw-job-quote hw-work-why"></small>'
    + '<button type="button" class="hh-tool hw-job-fetch" data-hs-act="tjob-fetch" hidden></button></span>'
    + fitHtml() + spansHtml(r.id)
    /* THE AMOUNT (QA pass 15: Smelt took all 143 Copper Ore and stranded the House deed): the tries to start, the list's whole count until one is picked */
    /* ...with its unit under it (QA pass 16 A: "143" beside "Makes about 20,878" said 143 of what) */
    + '<span class="hw-job-amt"><input type="number" class="hh-num hw-job-count" inputmode="numeric" min="1" step="1" data-hs-act="tjob-count" data-id="' + esc(r.id)
    + '" aria-label="' + esc(amountWords(r.id)) + '" title="' + esc(amountWords(r.id)) + '"><small class="hw-job-unit">' + esc(unitWords(r.id)) + '</small></span>'
    + '<button type="button" class="hh-tool is-primary hw-work-go" data-hs-act="work-go" data-id="' + esc(r.id) + '">' + esc(t('work.job_start')) + '</button>'
    /* the line under Start: what a Start costs (the hero can't hunt), or while a job runs why it is off (Tyler 2026-12-20: it was printed over Start) */
    + '<small class="hw-job-one"></small>' + benchHtml() + whyHtml(open) + '</div>';
}

/** WHAT THE AMOUNT COUNTS: a kit's batches (each lands perTryOf goods), any other row's times (one try a time, a miss makes nothing): the box's
    unit under it and its name. Pure. */
export const unitWords = (id) => t(perTryOf(id) > 1 ? 'work.job_unit_batches' : 'work.job_unit_times');
export const amountWords = (id) => t(perTryOf(id) > 1 ? 'work.job_amount_batches' : 'work.job_amount');

/** WHAT A ROW'S START SENDS (QA pass 15 item 2): the row with the quote its Start would send, the picked count's server quote (null while
    it is asked: nothing to send) or the list's whole quote. Pure over the session's state. */
export function startRowOf(cs, r) {
  const e = rowQuoteOf(cs, r);
  return e.picked ? { ...r, quote: e.quote, picked: e } : r;
}

/* a value never breaks across a line ("9 h 59" over a lone "m", QA pass 9): its own spaces are no-break; the · between values still wraps */
const keep = (s) => String(s).replace(/ /g, '\u00a0');
/* A KIT'S HUNTING HOURS (lane/kit-sizes: one made set lands about one hero's hunted hour of its line): the sets the goods make, as whole
   hours from one up, as minutes under one */
const huntWords = (made, per) => {
  const h = made / per;
  return hoursWords(h >= 1 ? Math.round(h) * 3600000 : Math.max(1, Math.round(h * 60)) * 60000);
};

/** AN OPEN ROW'S QUOTE IN WORDS: the goods it makes, "Makes about 15" when a miss can make fewer than the tries (QA passes 7, 9 and 15), a
    kit's hunting (`per` the goods a hunted hour burns), its time with the standing work rule's blocks, and all its gold (startGold). */
export function quoteWords(q, hours, per = 1, face = null) {
  const about = Number.isSafeInteger(q.made) && q.made !== q.count;
  const kit = about && per > 1;
  const cost = startGold(q);
  const key = kit ? (cost > 0 ? 'work.job_quote_kit' : 'work.job_quote_kit_free')
    : about ? (cost > 0 ? 'work.job_quote_about' : 'work.job_quote_about_free') : (cost > 0 ? 'work.job_quote' : 'work.job_quote_free');
  const n = about ? q.made : q.count;
  const words = t(key, { count: whole(q.count), made: whole(n), item: face ? itemNameFor(face, n) : '', hunt: kit ? keep(huntWords(q.made, per)) : '',
    fee: keep(gold(cost)), hours: keep(hours) }).replace(/ {2,}/g, ' ').replace(/ \./g, '.');
  return q.ruleMs > 0 ? words + ' ' + t('work.job_quote_rule') : words;
}

/* the time left on a countdown: seconds under a minute, never "0 m" while time is left (audit 2026-12-07: "Collect in 0 m" for a minute) */
export const leftWords = (ms) => (ms < 60000 ? say('{s}s', { s: Math.max(1, Math.ceil(ms / 1000)) }) : hoursWords(ms));

/** THE RUNNING JOB'S LINE (audit 2026-12-07 part 2: "Collect in 0 m" stood, then Collect did nothing): Collect is on only when the SERVER
    says the job is done (the section's `due`, read again past the end by town-poll.js settleDoneJob). This screen's clock only words the
    wait: the time left, then "finishing" until the server's read lands. `why` is what an off Collect says when pressed. `shown`: Collect
    stands only from the job's end (critic 2026-12-13 C1-F25: a grey Collect stood 7 h beside "Collect in 7 h" and read as live); before
    it the line's own "Collect in" says when. Pure. */
export function jobLineOf(job, now) {
  if (!job) return { words: '', collect: false, why: null, shown: false };
  if (job.due) return { words: t('work.job_due', { name: job.name }), collect: true, why: null, shown: true };
  const left = job.endsAt - now;
  /* what this job already put in Storage, the server's count (1365-job-landing.sql) */
  const made = job.landed && job.face ? job.landed.made : 0, time = keep(leftWords(Math.max(0, left)));
  if (left > 0) return { words: made > 0 ? t('work.job_now_landed', { name: job.name, left: time, n: whole(made), item: itemNameFor(job.face, made) })
    : t('work.job_now', { name: job.name, left: time }), collect: false, why: t('work.job_wait_left', { left: leftWords(left) }), shown: false };
  return { words: t('work.job_finishing', { name: job.name }), collect: false, why: t('work.job_wait_server'), shown: true };
}

/* Facts side by side are sentences, each with its own full stop, never strung on dots; one alone stands as it is. */
const sentences = (parts) => {
  const list = parts.filter(Boolean);
  return list.length < 2 ? list.join('') : list.map((p) => (/[.!?\u2026]$/.test(p) ? p : p + '.')).join(' ');
};

/** THE LAST JOB'S LINE: what it made, its XP, why it made fewer, then what it took and handed back by place (1190); '' while a job runs.
    Every number the server's result. Pure. */
export function lastLineOf(job, last, rows) {
  const made = last ? [whole(last.plain + last.fine + last.master)] : [];
  if (last && last.fine) made.push(t('work.job_last_fine', { n: whole(last.fine) }));
  if (last && last.master) made.push(t('work.job_last_master', { n: whole(last.master) }));
  const short = shortfallWords(last);
  const lastRecipe = last ? rows.find((r) => r.id === last.recipe) : null;
  const line = job ? '' : !last ? t('work.job_none') : nothingMadeWords(last) || t('work.job_last', { made: made.join(', '),
    name: last.face ? itemNameFor(last.face, last.plain + last.fine + last.master) : last.name,
    xp: whole(last.xp), trade: lastRecipe ? tradeName(lastRecipe.trade) : '' });
  return job || !last ? line : sentences([line, nothingMadeWords(last) ? '' : short, tookWords(last.took), backWords(last.back)]);
}

/** The start's done: its answer's own `job.took` held as words (sc.took) beside "Job started". */
export function startedSaid(sc, ans) {
  const job = ans && ans.body && typeof ans.body === 'object' ? ans.body.job : null;
  sc.took = tookWords(placesOf(job && typeof job === 'object' ? job.took : null));
  return t('work.job_started');
}

/** The window's answer line: "Job started · Used 146 Raw Shrimp from Storage" while Job started stands, else the answer. Pure. */
export const answerLine = (sc) => (sc.msg === t('work.job_started') && sc.took ? sentences([sc.msg, sc.took]) : sc.msg);

/** Why the list has no say now: the server's refusal in the trades' words, or that it is asked again (work-iron/order.js reads it too). */
export const offWords = (why) => (why === 'rate_limited' ? t('work.jobs_fast') : why === 'lost' ? t('work.jobs_lost') : refusalWords(why, 'trade_job'));
/* the list's own why while its last read was refused or lost (every Start off), else '' */
const listWhyOf = (list) => (list.off && !list.loading ? offWords(list.why) : '');
const poorOf = (q, purse) => !!q && q.ok && purse !== null && startGold(q) > purse;
/* May this row's Start be pressed? Its quote is open and paid for, the list is the server's last word, no job runs and the hero is free. The
   button's `disabled` and the press itself (actJobsPane) both ask this. */
const startable = (r, v) => !!(r.quote && r.quote.ok) && !poorOf(r.quote, v.purse) && !v.job && !v.off && !v.why;

/** What one try uses (QA pass 9 B: a kit's "Uses 1 Raw Shrimp each" beside "Makes about 1,095" had no unit): a kit names the goods a try
    lands, "Uses 1 Raw Shrimp per 146 Cooked Shrimp"; any other row "Uses 1 Copper Ore each". A kit that uses nothing says its batch, "A batch is 146 Turnips"; any other row that uses nothing, ''. */
export function inputWords(r) {
  const ins = Object.entries(r.inputs || {}).map(([id, n]) => whole(n) + ' ' + itemNameFor(id, n));
  const per = perTryOf(r.id);
  /* a kit that uses nothing still says its batch, the Amount's unit (QA pass 16 A: Pull Turnips' "143" read as nothing) */
  if (!ins.length) return per > 1 ? t('work.job_batch', { per: whole(per), item: itemNameFor(r.face, per) }) : '';
  return per > 1 ? t('work.job_inputs_kit', { list: listWords(ins), per: whole(per), item: itemNameFor(r.face, per) }) : t('work.job_inputs', { list: listWords(ins) });
}

/** The row's quote line, or null for none (QA pass 9 B: Cook Shrimp still said "Makes about 1,095" after its job took every Raw Shrimp).
    The quotes are read while the hero is free; a job's start spends the day's work and the inputs, so while THIS hero's job runs no row
    says a count (the line over the rows has the job), and the next read after it ends brings them back (job-quotes.js `ended`). */
export function quoteLine(cs, r, v) {
  if (v.job) return null;
  const q = r.quote;
  const hours = q && q.ok && q.lenMs !== null ? leftWords(q.lenMs) : '';
  /* a kit's hours are its goods over what a hunted hour burns of them (hourGoodsOf), never over a try's goods */
  const perHour = perTryOf(r.id) > 1 ? hourGoodsOf(r.face) || 1 : 1;
  return !q ? t('share.state_unread') : !q.ok ? shutWords(cs, r) : poorOf(q, v.purse) ? feeShort(cs, startGold(q)) : quoteWords(q, hours, perHour, r.face);
}

/* The row's own line: the picked count's server quote ("Loading…" while it is asked, the server's why if refused), else the list's. */
const saidOf = (cs, s, v) => (s.picked && !s.picked.asking && !s.quote ? offWords(s.picked.why || 'lost') : quoteLine(cs, s, v)) || '';
/* AN OFF START SAYS ITS OWN WHY (QA pass 14: a press on it read the row's quote, "Makes about 20,878", and left "Job started" standing): the hero's
   block, the running job, the list's refusal, else the row's own line; the press puts it on the window's line too (work.js), and so does a
   held press its count's quote turned off (startRow) */
const offWhyOf = (v, said) => v.why || (v.job ? t('work.jobs_one') : v.offWhy) || said || null;

function patchRow(cs, li, r, sc, v) {
  text(li.querySelector('.hw-job-name'), r.name); cls(li, 'takes-gear', (KINDS[r.kind] || {}).budget === 'finish');   // a Masterwork takes a worn piece: a phone says so too (work.css)
  text(li.querySelector('.hw-job-inputs'), withNeed(cs, r.face, [imbueJobLine(r.face, (levelOf(cs) || {}).level), inputWords(r), isMade(r.face) ? madeWords([cs, ...v.peers], r.face) : ''].filter(Boolean).join('. ')));
  const q = r.quote;
  /* a purse under the fee on screen: no press, until the quotes are read again at the purse it has now (job-quotes.js) */
  const poor = poorOf(q, v.purse);
  const short = v.job || (q && q.part) ? null : shortOf(r, v.held);
  /* THE AMOUNT: the row's words and its Start are the picked count's server quote ("Loading…" while it is asked, the server's why if refused) */
  const s = startRowOf(cs, r);
  const said = saidOf(cs, s, v);
  /* an open row only; while a job runs it is unsaid and its room kept, as the quote's (no row moves under the press). Never off: a pick
     only asks a quote, and Start is what the server judges */
  const amt = li.querySelector('.hw-job-count'), box = li.querySelector('.hw-job-amt');
  attr(box, 'hidden', q && q.ok && !q.part ? null : '');
  style(box, 'visibility', v.job ? 'hidden' : '');
  if (amt && q && q.ok && !q.part) {
    attr(amt, 'max', String(q.count));
    /* never over a number the player is typing */
    if (li.ownerDocument.activeElement !== amt) prop(amt, 'value', String(s.picked ? s.picked.count : q.count));
  }
  patchSpans(li, q, s.picked ? s.picked.count : null, !!v.job || !!v.why, !!sc.pending);
  /* while a job runs the quote is unsaid and its room kept, so no row moves under the press: that room says why Start is off */
  text(li.querySelector('.hw-job-one'), v.job ? t('work.jobs_one') : v.hold || '');
  const quote = li.querySelector('.hw-job-quote');
  style(quote, 'visibility', v.job ? 'hidden' : '');
  const holder = holderOf(v.peers, cs, short);
  if (!v.job) patchParts(quote, quoteParts(short, said, holder));
  const fetch = li.querySelector('.hw-job-fetch');
  if (fetch) {
    prop(fetch, 'hidden', !holder);
    prop(fetch, 'disabled', !!sc.pending); text(fetch, t('work.job_fetch'));
    attr(fetch, 'data-slot', holder ? String(holder.slot) : null);
    attr(fetch, 'data-item', holder ? holder.item : null);
  }
  const go = li.querySelector('[data-hs-act="work-go"]'), off = !startable(s, v);
  /* A COUNT BEING QUOTED KEEPS ITS START (QA pass 16 B: typing a count, then Start, only committed the number): the field's change lands as
     the press goes down and asks the count's quote, so an off Start here would eat the press. It stays on, and its press waits for that
     quote (actJobsPane heldStart) */
  const quoting = !v.job && !v.off && !v.why && !!(s.picked && s.picked.asking);
  prop(go, 'disabled', (off && !quoting) || sc.pending);
  attr(go, 'data-off-why', off ? offWhyOf(v, said) : null);
  cls(li, 'is-off', !(q && q.ok) || poor);
  cls(li, 'is-locked', !(q && q.ok) || poor);
  /* the running job's own row reads as on (the line above has its Stop) */
  cls(li, 'is-on', !!v.job && v.job.recipe === r.id);
  /* the trade and the Level that opens the job: "Cooking 1" once it is met, "Needs Cooking 11" in bold while it is short */
  const lvShort = !!q && q.error === 'rung_locked', lv = li.querySelector('.hw-work-lv');
  text(lv, rowLevelWords(r.trade, r.rLevel, tradeLevelOf(cs, r.trade), lvShort));
  cls(lv, 'is-short', lvShort);
  patchBench(li, cs, s, sc, !!v.job, v.glyphs);
}

/** The listed row of the job just run (the one running or waiting for Collect, else the last), or undefined when it can't start again. Pure. */
export const ranRow = (order, job, last, open) => order.find((r) => r.id === (job ? job.recipe : last && last.recipe) && open(r));

/** Patch the pane in place (the Work window's patch). */
export function patchJobsPane(root, ctx, sc) {
  const cs = ctx.character;
  const pane = root.querySelector('.hw-jobs');
  if (!pane) return;
  const s = tradeJobsOf(cs);
  const list0 = jobListOf(cs);
  attr(pane, 'hidden', s ? null : '');
  if (!s) return;
  askJobQuotes(ctx.account, cs, !OPENED.has(pane), () => { if (typeof ctx.refresh === 'function') ctx.refresh('skills-trade'); });
  OPENED.add(pane); firstBatch(ctx.account, cs, list0.rows, perTryOf, () => { if (typeof ctx.refresh === 'function') ctx.refresh('skills-trade'); }, followedQuest());
  /* the countdown runs on the server's clock (the session's offset), never this machine's: display only */
  const srv = serverNowOf(cs);
  const now = Number.isFinite(srv) ? srv : Date.now();
  const job = s.job;
  const line = pane.querySelector('.hw-jobs-now');
  const jl = jobLineOf(job, now);
  const done = jl.collect;
  text(line.querySelector('.hw-burying-q'), jl.words);
  cls(line, 'is-on', !!job);
  cls(line, 'is-idle', !job && !list0.last);
  for (const b of line.querySelectorAll('button')) prop(b, 'hidden', !job);
  const collect = line.querySelector('[data-hs-act="tjob-collect"]');
  prop(collect, 'hidden', !jl.shown);
  prop(collect, 'disabled', !done || sc.pending);
  attr(collect, 'data-off-why', done ? null : jl.why);
  prop(line.querySelector('[data-hs-act="tjob-stop"]'), 'disabled', !job || done || sc.pending);
  /* an answer goes with the state it answered (QA pass 10: "Job started" stood beside the finished job's "Last job") */
  if ((job && !done ? [t('work.job_collected'), t('work.job_stopped')] : [t('work.job_started')]).includes(sc.msg)) sc.msg = '';
  const list = jobListOf(cs);
  const last = list.last;
  countDone(cs, last, list.rows);
  /* ...and Collect's and Stop's own answer is the job's result line: once it is up, theirs goes (QA pass 11: "Stopped" stood 30 s beside "Last job: Cook Shrimp stopped") */
  if (last && last.id === sc.ended && [t('work.job_collected'), t('work.job_stopped')].includes(sc.msg)) sc.msg = '';
  const lastEl = pane.querySelector('.hw-jobs-last'), lastLine = lastLineOf(job, last, list.rows);
  text(lastEl, lastLine); attr(lastEl, 'title', lastLine || null);
  /* WHAT THE HERO CAN START, FIRST (a new hero's Cook Shrimp sat below five shut imbuements): the jobs the server quotes open, then the shut ones by
     the Level that opens each, the server's order kept between equals. Display order only. */
  const purse = goldOf(cs);
  const open = (r) => (r.quote && r.quote.ok && !poorOf(r.quote, purse) ? 1 : 0);
  cls(pane.querySelector('.hw-jobs-loading'), 'is-on', list.loading);
  const v = { glyphs: ctx.glyphs, purse, job, off: list.off, why: startJobBlock(cs), hold: jobHoldWords(cs), held: heldOf(cs) || {}, peers: typeof ctx.peers === 'function' ? ctx.peers() : [], offWhy: listWhyOf(list), use: list.use || {} };
  /* nothing can start (the hero is out, or at other work) and no job runs: a sheet gives the card's room to the list (work.css) */
  cls(pane, 'is-out', !!v.why && !job);
  /* said only when there is a why: an empty line held a dead row over the lists (plain-words). A sheet keeps the why inside the day line's room (work.css) */
  if (v.why || v.offWhy) v.hold = '';
  text(pane.querySelector('.hw-jobs-why'), v.why || v.offWhy || v.hold); cls(pane.querySelector('.hw-jobs-why'), 'is-hold', !!v.hold);   // the hold is the card's line on a desktop, over the rows on a sheet (work.css)
  const reach = reachLevel(ctx);
  const fold = foldRows(list.rows, (r) => !!(r.quote && r.quote.ok), (r) => farRow(r, reach));
  /* ...and among equals the KITS first, the goods a hunt spends (QA pass 9: no kit showed for a Level 6 hero) */
  const kit = (r) => (perTryOf(r.id) > 1 ? 1 : 0);
  const order = fold.shown.slice().sort((a, b) => open(b) - open(a) || a.rLevel - b.rLevel || kit(b) - kit(a));
  /* THE CATEGORY: a link's job picks its own (goto.js; seekRow takes the wish after this repaint), else the one picked, else the first
     with a job to start now, else the first with any */
  const find = ctx.wm && typeof ctx.wm.wantsFind === 'function' ? ctx.wm.wantsFind('skills-trade') : null;
  const found = find ? list.rows.find((r) => r.id === find) : null;
  /* taken once the list has the job (the first paint may come before the quotes are read) */
  if (found && sc.found !== find) { sc.cat = workCategoryOf(found.trade); sc.pick = found.id; }
  if (found || !find) sc.found = find;
  const catOf = (r) => workCategoryOf(r.trade);
  /* ...and before that, THE JOB JUST RUN (the running one, else the last), while it can be started again: Collect, then Start */
  if (!sc.cat && order.length && !list.loading && order.some((r) => !!r.quote)) {
    const again = ranRow(order, job, last, open);
    if (again && !sc.pick) sc.pick = again.id;
    sc.cat = catOf(again || order.find((r) => open(r)) || order[0]);
  }
  const cat = sc.cat || WORK_CATEGORIES[0].id;   // until the quotes are read, the first category is shown and none is taken
  for (const b of pane.querySelectorAll('.hw-jobs-cat')) {
    const id = b.getAttribute('data-cat'), n = order.filter((r) => catOf(r) === id && open(r)).length;
    attr(b, 'aria-pressed', String(id === cat));
    /* the jobs it lists, so a coach card names the category its job sits in (launcher-coach.js) */
    attr(b, 'data-jobs', list.rows.filter((r) => catOf(r) === id).map((r) => r.id).join(' '));
    text(b.querySelector('.hw-jobs-cat-n'), n > 0 ? whole(n) : '');
    cls(b, 'is-empty', !order.some((r) => catOf(r) === id));
  }
  catsCue(pane);
  const shown = order.filter((r) => catOf(r) === cat);
  const folded = fold.hidden > 0 ? list.rows.filter((r) => catOf(r) === cat).length - shown.length : 0;
  text(pane.querySelector('.hw-jobs-more'), folded > 0 ? t('work.jobs_more', { n: whole(folded) }) : '');
  /* THE PICKED JOB: kept while its category shows it (or a link asked for it), else the category's first */
  const picked = list.rows.find((r) => r.id === sc.pick && catOf(r) === cat);
  if (!picked) { const at = firstPick(cs, shown); sc.pick = at ? at.id : null; }
  const listEl = pane.querySelector('.hw-jobs-rows');
  if (sc.listCat !== cat) { sc.listCat = cat; listEl.scrollTop = 0; }
  rows(listEl, shown, {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, pickHtml(ctx.glyphs, r)),
    patch: (li, r) => patchPick(cs, li, r, sc, v),
  });
  const card = pane.querySelector('.hw-jobs-detail'), r = sc.pick ? list.rows.find((x) => x.id === sc.pick) : null;
  let el = card.querySelector('.hw-job');
  if (!r) { if (el) el.remove(); return; }
  if (!el || el.getAttribute('data-id') !== r.id) { if (el) el.remove(); el = element(ctx.doc, rowHtml(ctx.glyphs, r, whyOpen(cs, r), ctx.doc)); card.appendChild(el); }
  /* THE FIRST AMOUNT IS THE WHOLE DAY (09-crafting 4.11: "the work day is planned whole"; fit bar C5, critic 2026-12-11: Chop Normal Logs
     started 1 batch and the hero idled 23 h): a row the player has not typed into offers the server's whole quote, the hours the list says.
     Stop gives back the fee of every set not yet tried, so a whole day costs nothing a shorter one would not. Typed, the player's number stands. */
  patchRow(cs, el, r, sc, v);
  /* WHY DO THIS? (work-why.js): open until this kind of job has finished three times */
  patchWhy(cs, el, r, list.rows, perTryOf(r.id) > 1 ? hourGoodsOf(r.face) : null);
}

/* ONE ROW'S START, at exactly what the row says (the picked count's server quote, else the list's whole one: startRowOf); a Start that
   cannot go says why on the window's line (a press is never silent), and sends nothing. `sc.held`: a press its count's quote held, now spent. */
function startRow(ctx, id, sc, repaint) {
  const cs = ctx.character, s = tradeJobsOf(cs);
  sc.held = null;
  const list = jobListOf(cs), w = s ? list.rows.find((x) => x.id === id) : null;
  const r = w ? startRowOf(cs, w) : null;
  const v = { purse: goldOf(cs), job: s && s.job, off: list.off, why: startJobBlock(cs), offWhy: listWhyOf(list) };
  if (!r || !startable(r, v)) { if (sc.msg === t('work.job_starting')) sc.msg = ''; if (!(r && sayOff(sc, repaint, offWhyOf(v, saidOf(cs, r, v))))) repaint(); return; }
  runIntent(sc, repaint, () => (r.quote.part ? startTradeOrder(ctx.account, cs, r.id, r.quote.part, startGold(r.quote)) : startTradeJob(ctx.account, cs, r.id, r.quote.count, startGold(r.quote))), t('work.job_starting'), (a) => startedSaid(sc, a), cs);
}

/** A START PRESSED OVER A COUNT NOT YET IN (QA pass 16 B, played: the first Start after typing a count only committed the number). The press
    goes down first; the field's change then asks that count's quote and the row is drawn again under the pointer, so the button moves and
    the click lands on the row. The press is taken here, at its pointerdown, and goes when that quote is in (actJobsPane tjob-count). */
export function holdTyped(ctx, el, sc) {
  const li = el.closest('.hw-job'), field = li && li.querySelector('.hw-job-count');
  if (!field || field.ownerDocument.activeElement !== field || sc.pending) return;
  const id = el.getAttribute('data-id'), w = jobListOf(ctx.character).rows.find((x) => x.id === id);
  const n = Number.parseInt(field.value, 10);
  if (w && Number.isFinite(n) && n !== rowQuoteOf(ctx.character, w).count) { sc.held = id; sc.msg = t('work.job_starting'); }
}

/** The press on a stack another hero holds: that hero's own deposit, on their session; then this hero's record is read, so its quotes are asked on the new Storage. */
export function fetchHeld(ctx, cs, sc, el, repaint) {
  const from = ctx.peers().find((o) => String(o.slot) === el.getAttribute('data-slot')), item = el.getAttribute('data-item');
  if (from && item) runIntent(sc, repaint, async () => {
    const r = await moveStorageMany(ctx.account, from, [item], 'deposit');
    if (r && r.ok) { await cs.resync(); askAgain(cs); }
    return r;
  }, t('work.job_fetching'), () => t('work.job_fetched'), cs);
}

/** A press in the pane (the window routes its `tjob-*` clicks here); true when handled. */
export function actJobsPane(ctx, action, el, sc, repaint) {
  const cs = ctx.character;
  const s = tradeJobsOf(cs);
  if (!s) return true;
  /* a category or a job picked: display only, nothing sent */
  if (action === 'tjob-cat') { sc.cat = el.getAttribute('data-cat'); repaint(); return true; }
  if (action === 'tjob-cats-more' || action === 'tjob-cats-back') {
    const strip = el.parentElement.querySelector('.hw-jobs-cats');
    if (strip) strip.scrollBy({ left: Math.round(strip.clientWidth * 0.75) * (action === 'tjob-cats-back' ? -1 : 1), behavior: 'smooth' });
    return true;
  }
  if (action === 'tjob-pick') { sc.pick = el.getAttribute('data-id'); repaint(); return true; }
  if (action === 'work-go') {
    const id = el.getAttribute('data-id'), w = jobListOf(cs).rows.find((x) => x.id === id);
    /* its count's quote still out: the press waits for it, and says so */
    if (w && rowQuoteOf(cs, w).asking) { sc.held = id; sc.msg = t('work.job_starting'); repaint(); return true; }
    startRow(ctx, id, sc, repaint);
    return true;
  }
  if (action === 'tjob-span') {
    const id = el.getAttribute('data-id'), w = jobListOf(cs).rows.find((x) => x.id === id), n = w ? spanCount(w.quote, Number(el.getAttribute('data-hours'))) : null;
    if (n !== null && !sc.pending) pickCount(ctx.account, cs, id, n, repaint);
    repaint();
    return true;
  }
  if (action === 'tjob-count') {
    /* an Amount typed: the server's quote for it (one ask), the row Loading… until it answers; Start sends that (a Start pressed meanwhile, too) */
    const n = Number.parseInt(el.value, 10), id = el.getAttribute('data-id');
    sc.typed = Object.assign(sc.typed || {}, { [id]: true });
    if (!sc.pending) pickCount(ctx.account, cs, id, Number.isFinite(n) ? n : 1, () => { if (sc.held === id) startRow(ctx, id, sc, repaint); else repaint(); });
    repaint();
    return true;
  }
  if (action === 'tjob-fetch') { fetchHeld(ctx, cs, sc, el, repaint); return true; }
  if (action === 'tjob-collect') {
    if (!s.job) return true;
    sc.ended = s.job.id;
    runIntent(sc, repaint, () => endTradeJob(ctx.account, cs, false), t('work.job_collecting'), () => t('work.job_collected'), cs);
    return true;
  }
  if (action === 'tjob-stop') {
    if (!s.job) return true;
    sc.ended = s.job.id;
    runIntent(sc, repaint, () => endTradeJob(ctx.account, cs, true), t('work.job_stopping'), () => t('work.job_stopped'), cs);
    return true;
  }
  return false;
}
