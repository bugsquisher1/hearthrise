// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/body.js — THE WORK SCREEN UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Work prototype, 2026-12-22 19:58Z,
// https://claude.ai/artifact/GQRfuRN2kzfLRBh9UuQPVn, art/ui-concepts/2026-12-21/work on claude/project-thread-f5rq57):
//   the crew      the account's heroes in a row, each with its job, its time left and a bar; a press picks whose order the board shows
//   the rack      the nine trades hang on a rail, each with the company's Level
//   the left      the trade's jobs, the trade's Level and XP (what the order on the board adds), and its workstation with the next tier
//   the board     the job as a conversion on its work surface, the order under it, or the job the picked hero works (./order.js)
//   the foot      the purse, the picked hero's work time left with what 2 h more costs beside it, when the day turns
//   the supplies  what the party uses an hour of hunting and the job that makes it, over the main (./supplies.js)
//   the ready     over a hunt on the smallest laptop screen, the jobs the hero can start after it (./after.js)
//
// ../work.js fetches this body, its words (src/data/text/late/bench.js) and its sheet (src/styles/iron-work.css) the first time the window is
// drawn under the switch, and hands it every patch and press. The parts: ./order.js (the board), ./benches.js (the workstations). `sc` is the
// window's scratch (../work.js scratchOf), `sc.view` what only this drawing keeps: the hero, the trade, the job picked, the panel open. Every
// number is the server's: the quotes read (job-quotes.js), the trade_jobs and work_day sections, the shop's bids. Nothing here prices, counts
// or gates; the server re-checks every press.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/ironhud.js';
import '../../../data/text/late/bench.js';
import { FIRST_MEAL, cookOf, mealNow } from '../first-batch.js';
import { text, cls, attr, prop, rows, element, style, markup } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { toolTip, toolLeft } from '../work-bench.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import { KINDS, TRADES, WORK_BENCHES } from '../../../data/trades.js';
import { ITEMS } from '../../../data/items.js';
import { DRINK_ITEMS } from '../../../data/drinks.js';
import { perkLine } from '../../supply-says.js';
import { workCategoryOf } from '../../../data/work-categories.js';
import { tradeJobsOf, workDayOf, workDayLeftAt, daySpent, openJobOf } from '../../../session/trade-sections.js';
import { serverNowOf, huntOf } from '../../../session/hunt-sections.js';
import { trainingOf } from '../../../data/training.js';
import { jobListOf, askJobQuotes } from '../../../session/job-quotes.js';
import { goldOf, heldOf, nameOf, shopOf } from '../../../session/item-sections.js';
import { leaveAsks } from '../../armed-ask.js';
import { shutWords, opensNow, shortOf, holderOf, startJobBlock } from '../../job-words.js';
import { itemIconHtml, itemNameFor } from '../../widgets/bits.js';
import { tradeProgress } from '../skills.js';
import { leadRow, answerLine } from '../work-jobs.js';
import { workBlocksPaneHtml, askWorkBlock, workBuyLabel } from '../time-rule-pane.js';
import { paintFaces, faceHtml, heroesOf, span } from '../shop-iron/parts.js';
import { typeWords } from '../inventory/item-facts.js';
import { patchBoard, actBoard, orderXp, pickFor } from './order.js';
import { suppliesHtml, patchSupplies } from './supplies.js';
import { afterHtml, afterPress, patchAfter } from './after.js';
import { watchTips, tipAttrs } from './tips.js';
import { tiersHtml, tiersAskHtml, patchTiers, actTiers, benchOf, TOOL_ITEMS } from './benches.js';

/* THE RACK'S ORDER: the trades that ship, gathering first then making, as the prototype hung them */
export const RACK = Object.freeze(['mining', 'woodcutting', 'fishing', 'farming', 'cooking', 'smithing', 'woodcrafting', 'artificing', 'runecutting']);
const GATHER = Object.freeze(['mining', 'woodcutting', 'fishing', 'farming']);
const viewOf = (sc) => sc.view || (sc.view = { hero: null, trade: null, pick: null, tiers: false, kit: false, blocks: false, ask: null, typing: 0 });

/** The hero whose work the screen shows: the one picked in the crew while it is open in this tab, else the one on screen. */
/** The window's ctx for the hero picked in the hero row: Buy Job Time and its pane act for that hero, never for the one on screen (town review T44). */
export function pickedCtx(ctx, sc) {
  const cs = heroOf(ctx, viewOf(sc));
  return !cs || cs === ctx.character ? ctx : Object.assign(Object.create(ctx), { character: cs });
}

export function heroOf(ctx, view) {
  const all = heroesOf(ctx), cook = view && view.hero === null ? cookOf(ctx.character, all) : null;
  if (cook) view.hero = cook.slot;   // picked once, so the window doesn't move on when the shrimp is in the pot
  return (view && view.hero !== null && all.find((h) => h.slot === view.hero)) || ctx.character;
}

/** What this drawing reads, once a patch: the sections and the quotes list. */
export const readOf = (cs, sc) => ({ cs, sc, jobs: tradeJobsOf(cs), list: jobListOf(cs), gold: goldOf(cs), held: heldOf(cs) || {}, day: workDayOf(cs), shop: shopOf(cs) });

/** A job's name in the list and on the board: the goods it makes ("Turnip Juice", "Bronze Bars"), else the server's name. Pure. */
export const goodsName = (face, name) => (face && (ITEMS[face] || DRINK_ITEMS[face]) ? itemNameFor(face, 2) : name || '');

/** What the goods are for, in a few words: what they restore, else their kind ("Raw Food", "Material"). Pure. */
export function whatOf(id) {
  const it = ITEMS[id];
  if (it && Number(it.heals) > 0) return t('bench.what_heals', { n: whole(it.heals) });
  if (DRINK_ITEMS[id] && Number(DRINK_ITEMS[id].mana) > 0) return t('bench.what_mana', { n: whole(DRINK_ITEMS[id].mana) });
  return id ? typeWords(id) : '';
}

function build(root) {
  const tool = (id) => '<button type="button" role="tab" class="wk-tool" data-hs-act="wtrade" data-trade="' + id + '" aria-selected="false">'
    + '<i class="wk-hook" aria-hidden="true"></i><span class="wk-sign" style="background-image:url(' + new URL('../../../../assets/ui/iron/work/trade-' + id + '.png', import.meta.url).href + ')"></span>'
    + '<b class="wk-lv"></b><span class="wk-tn">' + esc(TRADES[id].name) + '</span></button>';
  root.innerHTML = '<div class="wk-crew" role="group" aria-label="' + esc(t('bench.crew_label')) + '"></div>'
    + '<div class="wk-rack" role="tablist" aria-label="' + esc(t('bench.rack_label')) + '">' + RACK.map(tool).join('') + '</div>'
    + '<div class="wk-main"><div class="wk-left">'
    + IK.sec('', { cls: 'wk-jobs-h' }) + '<ul class="wk-jobs" role="listbox"></ul>'
    + IK.sec('', { cls: 'wk-prog-h' }) + '<div class="wk-prog"><p class="wk-prog-l"><b class="wk-prog-level"></b><span class="wk-prog-xp"></span></p>'
    + '<div class="ik-bar xp wk-prog-bar"><i></i><i class="wk-gain" aria-hidden="true"></i></div><p class="wk-prog-next"></p><p class="wk-prog-gain"></p></div>'
    + IK.sec(t('bench.station'), { cls: 'wk-bench-h' }) + '<div class="wk-bench-now"><p class="wk-bn-l"><b class="wk-bn-name"></b><span class="wk-bn-tier"></span></p>'
    + '<div class="wk-steps" aria-hidden="true"></div><p class="wk-bn-next"></p><p class="wk-bn-all">' + IK.btn(t('bench.all_stations'), { act: 'wtiers', link: true, cls: 'wk-link' }) + '</p></div>'
    + '</div><div class="wk-board"></div></div>' + afterHtml()
    + '<div class="wk-foot"><span class="wk-coin"><i class="wk-coin-i" aria-hidden="true"></i><b class="wk-purse"></b></span><i class="ik-vdiv" aria-hidden="true"></i>'
    + '<span class="wk-dayw"></span>' + IK.btn(t('bench.buy_time'), { act: 'wblocks', cls: 'wk-buytime' }) + '<i class="ik-vdiv" aria-hidden="true"></i><span class="wk-resets"></span><span class="wk-gap"></span>'
    + '<span class="wk-goes">' + esc(t('bench.goes_to_storage')) + '</span>' + afterPress() + '</div>'
    + '<div class="wk-blocks" hidden>' + workBlocksPaneHtml() + '</div>'
    + '<section class="hw-hallmark" hidden></section>'
    + tiersHtml() + tiersAskHtml() + suppliesHtml()
    + '<p class="wk-said hh-intent-msg" role="status" aria-live="polite"></p>';
}

/* ── THE CREW: one card a hero, the picked one lit; a hero not open in this tab opens with its press ── */
const crewHtml = (doc, h) => element(doc, '<button type="button" class="wk-cw ik-panel" data-hs-act="whero" data-slot="' + h.slot + '">'
  + '<span class="ik-sock wk-cw-face">' + faceHtml(h, 16) + '</span><span class="wk-cw-w"><span class="wk-cw-ln"><b class="wk-cw-name"></b><small class="wk-cw-left"></small></span>'
  + '<span class="wk-cw-job"></span>' + IK.bar('job', 0, '', 'thin') + '</span></button>');
const shutCrewHtml = (doc) => element(doc, '<button type="button" class="wk-cw ik-panel is-shut" data-app="open-hero">'
  + '<span class="ik-sock wk-cw-face"></span><span class="wk-cw-w"><span class="wk-cw-ln"><b class="wk-cw-name"></b></span><span class="wk-cw-job"></span></span></button>');

/* A NAME STANDS WHOLE: past NAME_FITS letters it takes the narrower type, a job's time under it ("Bartholomew A…" at 1366) */
const NAME_FITS = 12;
function crewName(b, name) {
  const el = b.querySelector('.wk-cw-name');
  text(el, name);
  cls(el, 'is-long', name.length > NAME_FITS);
}

function patchCrew(root, ctx, view, picked) {
  const open = heroesOf(ctx), shut = ctx.account && typeof ctx.account.notOpen === 'function' ? ctx.account.notOpen() : [];
  const clocks = open.map(serverNowOf).filter(Number.isFinite), now = clocks.length ? Math.max(...clocks) : Date.now();
  const all = open.map((h) => ({ key: 'o' + h.slot, h, s: null })).concat(shut.map((s) => ({ key: 's' + s.slot, h: null, s }))).sort((a, b) => (a.h || a.s).slot - (b.h || b.s).slot);
  rows(root.querySelector('.wk-crew'), all, { key: (x) => x.key, build: (x) => (x.h ? crewHtml(ctx.doc, x.h) : shutCrewHtml(ctx.doc)), patch: (b, x) => {
    if (x.s) {
      attr(b, 'data-slot', String(x.s.slot));
      crewName(b, x.s.name || t('heroes.strip_no_name', { number: x.s.slot + 1 }));
      text(b.querySelector('.wk-cw-job'), t('bench.crew_open'));
      return;
    }
    const h = x.h, job = openJobOf(h), hunt = huntOf(h), left = job && !job.due ? Math.max(0, job.endsAt - now) : null;
    crewName(b, nameOf(h) || '');
    text(b.querySelector('.wk-cw-left'), left !== null ? span(Math.ceil(left / 60000) * 60000) : '');   // rounded up: the last minute reads 1m
    const words = job ? (job.due ? t('bench.crew_done') : goodsName(job.face, job.name)) : hunt && !hunt.ended ? t(trainingOf(hunt.huntId) ? 'bench.crew_training' : 'bench.crew_hunting') : daySpent(h, now) ? t('ironhud.work_time') + ' 0m' : t('bench.crew_free');
    const jw = b.querySelector('.wk-cw-job');
    text(jw, words);
    cls(jw, 'is-free', !job && !(hunt && !hunt.ended) && !daySpent(h, now));
    const frac = job ? (job.due ? 1 : Math.min(1, Math.max(0, (now - job.startedAt) / Math.max(1, job.endsAt - job.startedAt)))) : 0;
    style(b.querySelector('.ik-bar > i'), 'width', (frac * 100).toFixed(2) + '%');
    attr(b, 'aria-pressed', String(h === picked));
    cls(b, 'is-sel', h === picked);
  } });
  prop(root.querySelector('.wk-crew'), 'hidden', all.length < 2);
}

/* A job's line in the list: its goods, their name, and one short line: what they are for, why the job is shut, or that it works */
const jobHtml = (doc, g, r) => element(doc, '<li class="wk-job-li"><button type="button" role="option" class="wk-job" data-hs-act="wjob" data-id="' + esc(r.id) + '" data-hs-find="' + esc(r.id) + '" data-wk-item="' + esc(r.face) + '">'
  + '<span class="ik-sock wk-job-ic">' + itemIconHtml(g, r.face) + '</span><span class="wk-job-w"><b class="wk-job-name"></b><small class="wk-job-line"></small></span></button></li>');

/* THE NEXT JOB THE TRADE OPENS: the quotes' own lead (a Level or a hunting ground's record), else, while the quotes refuse every row for another
   reason (the hero is at work), the first job above the trade's Level */
function leadOf(st, trade) {
  const lead = leadRow(st.list.rows, trade), tr = st.jobs && st.jobs.trades[trade];
  if (lead || !tr) return lead;
  return st.list.rows.filter((r) => r.trade === trade && r.rLevel > tr.level).sort((a, b) => a.rLevel - b.rLevel || a.band - b.band)[0] || null;
}

/* THE TRADE SHOWN: the view's, else the running job's trade, else the first with an open job, else the rack's first */
function tradeOf(st, view) {
  if (view.trade && TRADES[view.trade]) return view.trade;
  const job = st.jobs && st.jobs.job;
  if (job && job.trade && RACK.includes(job.trade)) return job.trade;
  const open = st.list.rows.find((r) => opensNow(r) && RACK.includes(r.trade));
  return open ? open.trade : RACK[0];
}

/** The jobs that can start first, the one running with them, each half in the server's order (2026-12-27, 28: the one job with its materials lay under 16
    without). Pure. */
export function startsFirst(list, running) {
  const on = (r) => !r.quote || opensNow(r) || r.id === running;
  return list.filter(on).concat(list.filter((r) => !on(r)));
}

/* THE JOB PICKED: the view's when it is this trade's, else the running job's, else the trade's first open job, else its lead */
export function pickOf(st, view, shown, held = (_r) => false) {
  const job = st.jobs && st.jobs.job;
  if (view.pick && shown.some((r) => r.id === view.pick)) return view.pick;
  if (job && shown.some((r) => r.id === job.recipe)) return job.recipe;
  if (mealNow(st.cs) && shown.some((r) => r.id === FIRST_MEAL && (opensNow(r) || held(r)))) return FIRST_MEAL;   // its shrimp in a mate's bag too: Move to Storage is on its board
  /* what the last hunt brought home comes first: the rats' meat before the shrimp of the start kit */
  const open = shown.find((r) => opensNow(r) && !!(KINDS[r.kind] && KINDS[r.kind].alt)) || shown.find(opensNow) || shown[0];
  return open ? open.id : null;
}

/* A new pick is in sight: the first open job of a long list stood under its foot (Fable review 2026-12-23: 3 of 9 jobs at 1366x768). `at`: the trade and the pick. */
function inSight(list, at) {
  const b = list.querySelector('[aria-selected="true"]');
  /* the window takes its height after its first drawing, so a list that got lower brings its pick back too */
  const now = at + '|' + list.clientHeight;
  if (!b || !list.clientHeight || list.getAttribute('data-at') === now) return;
  list.setAttribute('data-at', now);
  b.scrollIntoView({ block: 'nearest' });
}

/* THE TRADE'S LEVEL: its XP as the server holds it, what the order on the board adds (lit on the bar), and the next job it opens: at a Level,
   or behind a hunting ground's record (the quotes' own reason: Artificing opens by hunting, not by Level) */
function patchProg(root, ctx, st, trade, gain) {
  const prog = root.querySelector('.wk-prog'), tr = st.jobs && st.jobs.trades[trade], p = tr ? tradeProgress(tr) : null;
  text(root.querySelector('.wk-prog-h'), TRADES[trade].name);
  text(prog.querySelector('.wk-prog-level'), tr ? t('bench.level_n', { level: whole(tr.level) }) : '');
  text(prog.querySelector('.wk-prog-xp'), p ? (p.need ? t('bench.xp_of', { into: whole(p.into), need: whole(p.need) }) : t('bench.xp_top')) : '');
  const at = p && p.need ? p.into / p.need : p ? 1 : 0, bar = prog.querySelector('.wk-prog-bar');
  style(bar.firstElementChild, 'width', (at * 100).toFixed(2) + '%');
  const g = bar.querySelector('.wk-gain'), add = gain && p && p.need ? Math.min(1, (p.into + gain.xp) / p.need) - at : 0;
  style(g, 'left', (at * 100).toFixed(2) + '%');
  style(g, 'width', (Math.max(0, add) * 100).toFixed(2) + '%');
  prop(g, 'hidden', !(add > 0));
  const lead = leadOf(st, trade), next = prog.querySelector('.wk-prog-next');
  if (lead) {
    const name = goodsName(lead.face, lead.name);
    markup(next, esc(t('bench.next_unlock_n')) + ' <b' + tipAttrs(esc(lead.face)) + '>' + esc(name) + '</b>' + (lead.quote && ['band_locked', 'bench_locked'].includes(lead.quote.error) ? '<small class="wk-gate">' + esc(shutWords(st.cs, lead)) + '</small>'
      : ' ' + esc(t('bench.next_at_level', { level: whole(lead.rLevel) }))));
  } else markup(next, tr ? esc(t('bench.next_none')) : '');   // markup only: paint.js keeps text() and markup() apart, and a mix skips a redraw
  const gw = prog.querySelector('.wk-prog-gain');
  markup(gw, gain ? esc(t('bench.job_gain', { xp: whole(gain.xp) })) + (gain.to > gain.from ? ' <b class="is-up">' + esc(t('bench.then_rise', { from: whole(gain.from), to: whole(gain.to) })) + '</b>' : '') : '');
  prop(gw, 'hidden', !gain);
}

/* THE WORKSTATION: a making trade's bench, its tier of how many, the steps, and the next tier with its Level, the server's price and Upgrade;
   a gathering trade's place and the tool it works with */
function patchBench(root, ctx, st, view, trade) {
  const box = root.querySelector('.wk-bench-now'), b = benchOf(st, trade);
  if (b) {
    text(box.querySelector('.wk-bn-name'), t('bench.bench_' + trade));
    text(box.querySelector('.wk-bn-tier'), t('bench.tier_of', { tier: whole(b.tier), top: whole(b.top), name: t('bench.tier_' + b.tier) }));
    markup(box.querySelector('.wk-steps'), Array.from({ length: b.top }, (_, i) => '<i class="' + (i < b.tier ? 'is-own' : i === b.tier ? 'is-next' : '') + '"></i>').join(''));
    const n = b.tier < b.top ? b.tier + 1 : null, nx = b.next && b.next.tier === n ? b.next : null, lv = st.jobs && st.jobs.trades[trade];
    const opens = nx ? nx.opens : n ? 1 + (n - 1) * WORK_BENCHES.levelSpan : null, can = !!nx && nx.open && !!b.lit;
    markup(box.querySelector('.wk-bn-next'), !n ? esc(t('bench.tier_top'))
      /* two lines, never one run of words (town review: "Sturdy Smithing 21 150,000 gp"): the tier, then the Level it needs and its price */
      : '<span class="wk-bn-t">' + esc(t('bench.tier_next', { tier: whole(n), name: t('bench.tier_' + n) })) + '</span><span class="wk-bn-req">'
        + (lv && lv.level >= opens ? (nx ? '<em>' + esc(gold(nx.price)) + '</em>' : '')
          : nx ? esc(t('bench.tier_needs', { trade: TRADES[trade].name, level: whole(opens) })) + ' · <em>' + esc(gold(nx.price)) + '</em>' : esc(t('bench.tier_needs', { trade: TRADES[trade].name, level: whole(opens) })))
        + '</span> '
        + IK.btn(t('bench.upgrade'), { act: 'wtier', link: true, cls: 'wk-link', off: !can, attrs: can ? { 'data-trade': trade, 'data-tier': n, 'data-price': nx.price } : { 'data-off-why': b.lit ? t('bench.tier_needs_why', { trade: TRADES[trade].name, level: whole(opens) }) : t('bench.stations_dark') } }));
  } else {
    text(box.querySelector('.wk-bn-name'), t('bench.place_' + trade));
    text(box.querySelector('.wk-bn-tier'), t('bench.no_tiers'));
    markup(box.querySelector('.wk-steps'), '');
    const item = TOOL_ITEMS[TRADES[trade] ? TRADES[trade].tool : ''], w = st.list.work, left = toolLeft(w, trade);
    markup(box.querySelector('.wk-bn-next'), item && w && w.tool && w.tool.wearsFrom ? esc(t('work.tool_new', { name: itemNameFor(item, 1), level: whole(w.tool.wearsFrom) }))
      : item && left !== null ? esc(t('bench.tool_left', { name: itemNameFor(item, 1), time: span(left) })) : '');
  }
  attr(box.querySelector('.wk-bn-next'), 'title', b ? null : toolTip(st.list.work, trade));
  prop(box.querySelector('.wk-steps'), 'hidden', !b);
}

/** Draw the Work screen into its root. `st0` is readOf's read for the hero on screen; the crew's pick replaces it. */
export function patchIron(root, ctx, st0) {
  const view = viewOf(st0.sc), cs = heroOf(ctx, view), st = cs === st0.cs ? st0 : readOf(cs, st0.sc), sc = st.sc, doc = root.ownerDocument;
  if (!root.querySelector('.wk-rack')) build(root);
  watchTips(root, cs);
  askJobQuotes(ctx.account, cs, root.getAttribute('data-asked') !== String(cs.slot), () => ctx.refresh('skills-trade'));
  attr(root, 'data-asked', String(cs.slot));
  patchCrew(root, ctx, view, cs);
  /* a link's job (goto.js: "Made with Woodcrafting 31") is the trade and the job shown, once; seekRow takes the wish when its row is drawn */
  const find = ctx.wm && typeof ctx.wm.wantsFind === 'function' ? ctx.wm.wantsFind('skills-trade') : null, found = find ? st.list.rows.find((r) => r.id === find) : null;
  if (found && view.found !== find) { view.trade = found.trade; view.pick = found.id; view.tiers = false; view.kit = false; }
  if (found || !find) view.found = find;
  const trade = tradeOf(st, view), job = st.jobs && st.jobs.job;
  /* THE RACK: each trade's Level, the picked one lit, the one the hero works marked */
  for (const b of root.querySelectorAll('.wk-tool')) {
    const id = b.getAttribute('data-trade'), tr = st.jobs && st.jobs.trades[id];
    text(b.querySelector('.wk-lv'), tr ? whole(tr.level) : '');
    attr(b, 'aria-selected', String(id === trade));
    cls(b, 'is-working', !!job && job.trade === id);
  }
  attr(root, 'data-trade', trade);
  attr(root, 'data-cat', workCategoryOf(trade));
  /* THE JOBS: this trade's rows in the server's order, every one it quotes (shut ones say why) */
  /* the trade's jobs a hero can take (open, or short of an ingredient) and the next one its Level or a hunting ground opens, greyed; one a link or Party
     Supplies asked for stands with them, shut or not, so the board never shows a different job */
  const all = st.list.rows.filter((r) => r.trade === trade), lead = leadOf(st, trade), lv = st.jobs && st.jobs.trades[trade] ? st.jobs.trades[trade].level : 0;
  const shown = startsFirst(all.filter((r) => r === lead || r.id === view.pick || (job && job.recipe === r.id) || (r.rLevel <= lv && !(r.quote && r.quote.error === 'band_locked'))), job ? job.recipe : null);
  text(root.querySelector('.wk-jobs-h'), t('bench.trade_jobs', { trade: TRADES[trade].name }));
  /* what a short job lacks, in another hero's bag in town: the row says whose, the board moves it (reviews 2026-12-28: "Missing Materials" beside a mate's 292 shrimp) */
  const peers = ctx.peers ? ctx.peers() : null, mate = (r) => holderOf(peers, cs, shortOf(r, st.held)), pick = pickOf(st, view, shown, (r) => !!mate(r)), shut = (r) => { const h = mate(r); return h && !opensNow(r) ? t('summary.rp_held', { name: h.name }) : shutWords(cs, r); };
  rows(root.querySelector('.wk-jobs'), shown, { key: (r) => r.id, build: (r) => jobHtml(doc, ctx.glyphs, r), patch: (li, r) => {
    const b = li.firstElementChild;
    text(b.querySelector('.wk-job-name'), goodsName(r.face, r.name));
    text(b.querySelector('.wk-job-line'), job && job.recipe === r.id ? t(job.due ? 'bench.crew_done' : 'bench.running') : shut(r) || (opensNow(r) ? whatOf(r.face) : r.quote ? '' : t('controls.loading')));
    cls(b, 'is-shut', !!r.quote && !opensNow(r));
    cls(b, 'is-working', !!job && job.recipe === r.id);
    attr(b, 'aria-selected', String(r.id === pick));
  } });
  prop(root.querySelector('.wk-jobs'), 'hidden', !shown.length);
  inSight(root.querySelector('.wk-jobs'), trade + '|' + pick);
  /* THE BOARD: the picked job as a conversion and its order (./order.js) */
  const r = shown.find((x) => x.id === pick) || null, running = !!job && !!r && job.recipe === r.id;
  patchBoard(root.querySelector('.wk-board'), ctx, st, view, r, { job, trade, block: startJobBlock(cs), goods: r ? goodsName(r.face, r.name) : '', what: r ? whatOf(r.face) : '', perk: r ? perkLine(r.face) : '' });
  patchProg(root, ctx, st, trade, r && !running ? orderXp(st, r) : null);
  patchBench(root, ctx, st, view, trade);
  paintFaces(root, ctx);
  /* THE FOOT: the purse, the picked hero's work day as the server counts it, run on by its clock while a job works; what is to come is a length */
  const srv = serverNowOf(cs), now = Number.isFinite(srv) ? srv : Date.now(), left = st.day ? workDayLeftAt(cs, now) : null;
  text(root.querySelector('.wk-purse'), st.gold !== null ? whole(st.gold) : '');
  markup(root.querySelector('.wk-dayw'), !st.day ? '' : esc(t('bench.day_hero', { name: nameOf(cs) || '' })) + ' <b>' + esc(left > 0 ? span(left) : t('bench.day_none')) + '</b>');
  markup(root.querySelector('.wk-resets'), st.day ? esc(t('bench.resets_in')) + ' <b>' + esc(span((Math.floor(now / 86400000) + 1) * 86400000 - now)) + '</b>' : '');
  prop(root.querySelector('.wk-blocks'), 'hidden', !view.blocks);
  attr(root.querySelector('.wk-buytime'), 'aria-pressed', String(!!view.blocks));
  text(root.querySelector('.wk-buytime'), workBuyLabel(cs));
  /* THE WORKSTATIONS panel over the main (./benches.js) */
  patchTiers(root.querySelector('.wk-tiers'), ctx, st, view, trade);
  patchSupplies(root.querySelector('.wk-kit'), ctx, st, view, { goods: (x) => goodsName(x.face, x.name) });
  cls(root, 'is-tiers', !!view.tiers || !!view.kit);
  patchAfter(root, ctx, st, view, { rack: RACK, goods: (x) => goodsName(x.face, x.name), what: (x) => whatOf(x.face) });
  cls(root, 'is-pending', !!sc.pending);
  text(root.querySelector('.wk-said'), answerLine(sc));
}

/** Every event ../work.js is asked about while the screen is drawn this way. `repaint` redraws the window. */
export function actIron(ctx, body, sc, action, ev, el, repaint) {
  const view = viewOf(sc), cs = heroOf(ctx, view), st = readOf(cs, sc);
  if (actBoard(ctx, body, st, view, action, ev, el, repaint)) return true;
  if (ev.type !== 'click') return false;
  if (action === 'whero') {
    const slot = Number(el.getAttribute('data-slot'));
    if (Number.isInteger(slot) && slot !== cs.slot) {
      const next = heroesOf(ctx).find((h) => h.slot === slot), job = st.jobs && st.jobs.job;
      /* THE JOB STAYS ON THE BOARD for a hero that works none (two heroes at one job was the trade and the job picked twice); one at work shows its own */
      if (!next || openJobOf(next)) Object.assign(view, { trade: null, pick: null });
      else if (!view.trade && job) Object.assign(view, { trade: job.trade, pick: job.recipe });
      view.hero = slot; view.ask = null; sc.msg = ''; sc.wblockConfirm = null; leaveAsks('skills-trade');
    }
    repaint();
    return true;
  }
  if (action === 'wtrade') { view.trade = el.getAttribute('data-trade'); view.pick = null; view.tiers = false; view.ask = null; sc.msg = ''; leaveAsks('skills-trade'); repaint(); return true; }
  /* the jobs ready for after the hunt, or every job (./after.js) */
  if (action === 'wafter') { view.trade = el.getAttribute('data-to') === 'all' ? tradeOf(st, view) : null; view.pick = null; view.ask = null; sc.msg = ''; leaveAsks('skills-trade'); repaint(); return true; }
  if (action === 'wjob') { view.trade = el.getAttribute('data-trade') || view.trade; view.pick = el.getAttribute('data-id'); view.ask = null; sc.msg = ''; leaveAsks('skills-trade'); repaint(); return true; }
  /* a short order's press to the job that makes what it lacks (./order.js): that job's trade and row */
  if (action === 'wgoto') {
    const r = st.list.rows.find((x) => x.id === el.getAttribute('data-id'));
    if (r) { view.trade = r.trade; view.pick = r.id; sc.msg = ''; }
    repaint();
    return true;
  }
  if (action === 'wkit' || action === 'wkit-close') { view.kit = action === 'wkit'; view.ask = null; sc.msg = ''; repaint(); return true; }
  /* a supply's job on the board, the amount the hunting day needs asked for: Start is the board's own (./supplies.js) */
  if (action === 'wkit-go') {
    const r = st.list.rows.find((x) => x.id === el.getAttribute('data-id'));
    view.kit = false;
    if (r) { view.trade = r.trade; view.pick = r.id; view.ask = null; sc.msg = ''; pickFor(ctx, st, view, r, Number(el.getAttribute('data-n')), repaint); }
    repaint();
    return true;
  }
  if (action === 'wtiers') { view.tiers = !view.tiers; view.ask = null; sc.msg = ''; repaint(); return true; }
  if (action === 'wtiers-close') { view.tiers = false; view.ask = null; repaint(); return true; }
  if (action === 'wblocks') {
    view.blocks = !view.blocks;
    sc.wblockConfirm = null;
    if (view.blocks) { sc.msg = ''; askWorkBlock(cs, sc); }
    repaint();
    return true;
  }
  if (action === 'wtier') view.tiers = true;
  return actTiers(ctx, st, view, action, el, repaint);
}
