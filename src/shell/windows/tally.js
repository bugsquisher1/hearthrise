// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tally.js — TAMSIN'S TALLY: HER LEDGER, NOT A CARD GRID.
//
// Tamsin Reeve keeps the Common's tally (src/data/tally-tasks.js). Her window is her
// ledger (the mock lane 2026-11-11; Tyler: "the menu / ui itself sucks"): her name and the
// day's count on top with ONE line she says about where you stand (src/data/text/tally.js,
// first person, picked by keeperSay from the server's section), then YOUR tallies first,
// each an entry with her tally marks (ten strokes in two fives, each a tenth, the cut ones
// gold) beside the exact count, the piece she pays in a pocket, and what you'll get; then
// her board of the tasks you don't hold, two lines a row with the ground as a take-me-there
// link (src/shell/goto.js) and a real Take; then her pick folded to one line, Change opens it.
//   Take        ONE hr_tally_accept (in town only while the daily board is off, 1555-tally-daily-board.sql; a first Take names the weight that suits)
//   Abandon     ONE hr_tally_drop (the count is lost; said on the answer's line); a finished task asks first, for its pay goes with it
//   Keep        ONE hr_tally_set { task, keep }: taken again the moment it pays
//   Weight      ONE hr_tally_set { weight }; a slot chip ONE hr_tally_set { order } with it first
//   Being paid  automatic in the settle that brings the hero home; when the window opens in
//               town with a done task due, it asks her ONCE (hr_tally_collect); a new day under an open window brings her new board and her pay
// Every number is the server's: the tallies from the `tally` section (src/session/tally-sections.js),
// her board and her pick from her answer (hr_tally_view). The day's reset is display only, from
// the server's day_ends_at and clock; nothing can spend it (§6). Every control is off while an
// intent is in flight; the window changes only from the re-read envelope and her next answer.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_GROUNDS } from '../../data/hunt-grounds.js';
import { tallyOf, pickWords, storedWords, countsWords, resetWords, countsIn, labelOf } from '../../session/tally-sections.js';
import { tallyBoard, takeTask, dropTask, setTally, collectTally } from '../../session/tally-intents.js';
import { tallyPartyOf, setFollow } from '../../session/tally-party.js';
import { huntOf, partyOf, settingsOf, serverNowOf } from '../../session/hunt-sections.js';
import { huntName, partyMembershipOf } from '../../session/party-sections.js';
import { equipmentOf, bagRoomOf, depotOf } from '../../session/item-sections.js';
import { ROLE_WORDS } from '../../data/hunt-tutorial.js';
import { suitedWeight } from '../../data/hunt-roles.js';
import { ITEMS } from '../../data/items.js';
import { wornWeightOf } from '../hunt-ground-facts.js';
import { TALLY_KEEPER, TALLY_RULES, TALLY_TASKS, tallyTask } from '../../data/tally-tasks.js';
import { weightSentence, WEIGHT_ORDER } from '../../data/armour-weights.js';
import { rows, text, cls, attr, prop, element, keyedChild } from '../../render/paint.js';
import { uiIron } from '../../render/ui-skin.js';
import { whole, gold, listWords, sepHtml, SEP_PART, withSeps, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/tally.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemName, itemNameFor, itemIconHtml } from '../widgets/bits.js';
import { headPathFor } from '../../data/monster-art.js';
import { targetOf, patchParts } from '../goto.js';
import { FAR_UNDER_LEVELS } from '../hunt-list.js';
import { levelOf } from '../../session/character-sections.js';
import { runIntent, refusalText } from '../intent-words.js';
import { say } from '../../data/lang.js';
import { moreHtml, showMore } from '../more.js';
import { asksFirst, askStands, holdAsks } from '../armed-ask.js';

const SCRATCH = new WeakMap();
/* `board` is her last answer (null until it comes), `asking` the read in flight, `stale` asks again, `collected` the done
   set the window already asked her to pay (once per opening), `paidNow` whether that pay landed, `pickOpen` the picker. */
const scratchOf = (cs) => {
  let s = SCRATCH.get(cs);
  if (!s) { s = holdAsks('tally', { pending: false, msg: '', board: null, asking: false, stale: true, collected: null, paidNow: false, pickOpen: false, day: null }); SCRATCH.set(cs, s); }
  return s;
};
/** Her tally marks: ten strokes, two fives. */
export const MARKS = 10;
/** How long a pay she made stays "just paid" on her line (display only). */
export const PAID_FRESH_MS = 3600000;
const lower = (s) => s.toLowerCase();
const weightWord = (w) => t('tally.weight_' + w);
const slotWord = (s) => (TALLY_RULES.slotOrder.includes(s) ? t('tally.slot_' + s) : s);
const countWord = (n) => (n >= 1 && n <= 3 ? t('tally.count_' + n) : whole(n));
/* "120 Giant Rats"; one named creature reads "The Rat King, 5 times". */
const titleOf = (task, n) => { const row = tallyTask(task); return row && /^(the|[oa]s?) /.test(row.label) ? t('town.times', { task: labelOf(task), n: whole(n) }) : t('tally.task_count', { n: whole(n), task: labelOf(task) }); };
/* Her pay for a task, named: "a Bronze Platebody", "4 Slime Gel"; the piece alone for a board row's name line. */
const pieceName = (pick) => (pick.kind === 'piece' ? itemName(pick.item) : pickWords(pick, itemNameFor));
const groundLink = (hunt) => ({ words: huntName(hunt), target: targetOf({ kind: 'hunt', hunt }) });

/** The pieces more than one task on her board offers (she gives a piece once, so the first paid gets it and the other
    then shows her next pick): a Set of item ids. Her answer's rows carry `pick.kind` (tally-intents.js boardRow). Pure. */
export function sharedPieces(board) {
  const seen = new Set(), both = new Set();
  for (const r of board) {
    if (!r.pick || r.pick.kind !== 'piece') continue;
    if (seen.has(r.pick.item)) both.add(r.pick.item);
    seen.add(r.pick.item);
  }
  return both;
}

/** ONE round time from thousandths of an hour, the middle of a span: "20m", "45m", "1h", "1h 30m", "2h". A span read "0.5–1.5 h", and six
    rows in a row read "1.5–2.5 h" (the plain-words pass 2026-12-19): a player plans "about 2 h". Minutes to the nearest five under an hour,
    half hours past it. Pure. */
const aboutWords = (pm) => {
  const mid = pm.reduce((a, x) => a + x, 0) / pm.length;
  if (mid < 875) { const m = mid * 0.06; return say('{m}m', { m: m < 10 ? Math.max(1, Math.round(m)) : Math.round(m / 5) * 5 }); }
  return shortTime(Math.round(mid / 500) * 1800000);
};

/** A board row's small line after its ground: its Level, and how long the count is to hunt (audit 2026-11-29 R-28: 25 rats
    beside 200 wolves read as random sizes). ONE time, the one for how this hero plays now (the declutter, 2026-12-19: two sat on every row):
    alone, the middle of the quickest way to fight and the slowest, or in a party (`party`; tally-tasks.js soloPm, fourPm; QA pass 12).
    As its pieces, with a dot between: in a narrow column the line wraps (windows.css .ht-row-lvl), never under the reward box (QA phone
    2026-12-11, 922x423). Pure. */
export function rowLevelParts(r, /** @type {{level?: number, party?: boolean}} */ o = {}) {
  const row = tallyTask(r.task);
  const both = !!row && Array.isArray(row.soloPm) && row.fourPm > 0;
  /* a count set for a four (soloPm null beside fourPm; tally-tasks.js): a hero alone reads no time rather than a wrong one */
  const four = !!row && !both && row.daily === true;
  const lvl = r.bandMin ? t('tally.board_level', { level: r.bandMin }) : '';
  const time = four ? (o.party ? t('tally.board_about', { time: aboutWords([row.fourPm]) }) : '') : !both && row && row.hoursPm > 0 ? t('tally.board_about', { time: aboutWords([row.timePm || row.hoursPm]) }) : '';
  const span = both ? t('tally.board_about', { time: aboutWords(o.party ? [row.fourPm] : row.soloPm) }) : time;
  return [[lvl, span].filter(Boolean).join(', '), farAbove(r, o.level) ? t('tally.board_far') : ''].filter(Boolean);
}

/** A task FAR above the hero's Level, by the server's Level and the row's floor (the Hunts list's own rule, hunt-list.js FAR_UNDER_LEVELS).
    The server takes it (hr_tally_blocker has no Level rule) and any hero may walk into any ground (Tyler 2026-11-04), so the row says so
    and its Take asks once (critic 1 F21, 2026-12-13: a live Take on Level 85 tasks for a Level 7 hero). False when either is unknown. Pure. */
export function farAbove(r, level) {
  return Number.isInteger(level) && Number.isInteger(r.bandMin) && r.bandMin - level >= FAR_UNDER_LEVELS;
}

/** Her board's open rows in two: the ones this hero can hunt, and the ones far above it, which wait behind one line. With nothing near, none
    fold (a board is never only a link). Pure. */
export function foldBoard(board, level) {
  /* the grounds nearest the hero's Level first: its own and the ones under it down, then the ones over it up */
  const at = (r) => (Number.isInteger(level) && Number.isInteger(r.bandMin) ? (r.bandMin <= level ? level - r.bandMin : 1000 + r.bandMin) : 0);
  /* the tutorial's own task (the Mill Cellar's) is held from the start, never offered again: that hunt is not one a player picks (Tyler 2026-12-25) */
  const open = board.filter((r) => !r.held && !(HUNT_GROUNDS[r.hunt] && HUNT_GROUNDS[r.hunt].rooms === true));
  open.sort((a, b) => at(a) - at(b));
  const far = open.filter((r) => farAbove(r, level));
  return far.length && far.length < open.length ? { near: open.filter((r) => !far.includes(r)), far } : { near: open, far: [] };
}

/* Abandon on a finished task, asked once: what is lost with it. */
const dropKey = (task) => 'drop:' + task;

/** Her day's pay is used up: a task done now is paid after the reset (the server's paid_today and per_day). Pure. */
export const cappedOf = (tally) => !!tally && tally.paidToday >= tally.perDay;

/** The once note under her board, naming the pieces two tasks share (R-28: "Shared piece" named none). '' when none. Pure. */
export function onceWords(shared) {
  const names = [...(shared || [])].map((id) => itemName(id));
  return names.length ? t('tally.once', { items: names.join(', ') }) : '';
}

/** How many of her ten strokes are cut for a count: a tenth each, all ten once done. `marks`: fewer strokes than ten (marksFor). Pure. */
export function cutMarks(kills, target, done, marks = MARKS) {
  return done ? marks : Math.max(0, Math.min(marks, Math.floor((kills / target) * marks)));
}

/** The strokes a task of `target` kills is drawn with: ten, but under the new interface one a kill for a count below ten (town review T124: ten
    marks beside "0 / 5"). Pure. */
export const marksFor = (target, iron) => (iron && target < MARKS ? target : MARKS);

/* "6 h" or "20 m" until the server's day ends (src/session/tally-sections.js, where the HUD reads it too) */
export { resetWords };

/** The weight that suits the hero, and why, from the server's worn set and role: { weight, words }, or null when it has said neither.
    Her window asks for it ONCE on a first visit (hr_tally_set), so the board she shows is the server's answer in that weight. Pure. */
export function suggestedWeight(worn, role) {
  const wears = wornWeightOf(worn);
  const weight = wears || suitedWeight(role, ITEMS[(worn || {}).weapon]);
  if (!weight) return null;
  const said = lower(weightWord(weight));   // the player's word for it, never the row's own ("medium" stood in the Polish line)
  return { weight, words: wears ? t('tally.suggest_worn', { weight: said }) : t('tally.suggest_role', { weight: said, role: ROLE_WORDS[role] }) };
}

/** The line over her board, or '': what holds every Take off. A weight that suits (`suggest`: suggestedWeight) is said once, on her pick line. Hunting has its own line. Pure. */
export function takeWhyOf(tally, hunting, suggest) {
  if (!tally || hunting) return '';
  /* her day's pay is used up: said once over the board, not on every row */
  if (tally.weight && cappedOf(tally) && tally.held.length < tally.heldMax) return t('tally.board_after_reset');
  if (!tally.weight) return suggest ? '' : t('tally.no_weight');
  if (tally.held.length >= tally.heldMax) return t('tally.board_full', { n: countWord(tally.heldMax) });
  /* WHAT A NEW TASK WOULD GET OF TODAY'S PAY (playtest loop 11: three carried tasks took the whole next day's pay unannounced). The first task
     takes none of it the first time (1420-tally-lesson-free.sql), so a held one is not counted */
  const left = tally.perDay - tally.paidToday - tally.held.filter((x) => x.task !== TALLY_TASKS[0].id).length;
  return left <= 0 ? t('tally.board_spent', { n: countWord(tally.perDay) }) : left === 1 && tally.held.length ? t('tally.board_last') : '';
}

/* The end of a paid row: what went to Storage, '' when the bag took it all. */
const storedNote = (x) => { const items = storedWords(x, itemNameFor); return items.length ? '. ' + t('tally.stored', { items: listWords(items, items.length) }) : ''; };

/* A pay the bag had no room for: what she handed over, if anything, and what she sent to Storage (2340-tally-to-storage.sql). */
function paidStoredSay(paid) {
  const items = storedWords(paid, itemNameFor), kept = [paid.item, paid.cache].filter((id) => id && !paid.stored.includes(id));
  return t(kept.length ? 'tally.say_paid_part' : 'tally.say_paid_stored', { gold: whole(paid.gold), items: listWords(items, items.length),
    kept: kept.length ? (kept[0] === paid.item ? pickWords(paid, itemNameFor) : cacheWords(paid.cache)) : '' });
}

/**
 * What Tamsin says, from the server's section alone: a done task first (the cap, too little room in the bag and Storage, the way home), then the held
 * task nearest done (counting, or just taken), then with nothing held a pay she just made (`justPaid`), the cap, her
 * story on a first visit, or her board. '' with no section. `firstMeet`: this opening began with no weight asked (her window
 * asks for one at once, so her story must outlive that answer); left out, no weight is a first visit. Pure.
 * A task let go with an outgrown ground goes unsaid: the Mill Cellar's is the only one there is, and the game takes it for every new hero
 * (app/first-entry.js), so no player knows it as theirs (2026-12-23: "You've outgrown Mill Cellar, so I took 9 Giant Rats off your tally").
 */
export function keeperSay(tally, hunting, justPaid, firstMeet) {
  if (!tally) return '';
  const capped = tally.paidToday >= tally.perDay;
  const done = tally.held.find((h) => h.done);
  if (done && capped) return t('tally.say_capped', { n: countWord(tally.perDay), label: labelOf(done.task).replace(/^The /, '') });
  if (done) return t(hunting ? 'tally.say_done_hunting' : done.wait === 'bag_full' ? 'tally.say_done_bag' : 'tally.say_done_town', { count: whole(done.target) });
  const open = tally.held.filter((h) => !h.done).sort((a, b) => b.kills / b.target - a.kills / a.target)[0];
  if (open && open.kills > 0) return t('tally.say_counting', { down: whole(open.kills), left: whole(open.target - open.kills) });
  if (open) return t('tally.say_taken', { task: titleOf(open.task, open.target), ground: huntName(open.hunt) });
  /* nothing held: a pay she just made invites the next take (played 11-12: once a task is taken, that task speaks) */
  const paid = tally.recent[0];
  if (justPaid && paid && (paid.stored || []).length) return paidStoredSay(paid);
  if (justPaid && paid) return t(paid.cache ? 'tally.say_paid_cache' : 'tally.say_paid', { gold: whole(paid.gold), pick: pickWords(paid, itemNameFor), cache: paid.cache ? cacheWords(paid.cache) : '' });
  if (capped) return t('tally.say_capped_none', { n: countWord(tally.perDay) });
  return t((firstMeet ?? !tally.weight) && !tally.recent.length ? 'tally.say_first' : 'tally.say_none');
}

/* this hero and the player's others in its party */
function ownSeats(ctx, cs) {
  const p = partyMembershipOf(cs);
  return p && typeof ctx.peers === 'function' ? [cs, ...ctx.peers().filter((o) => o !== cs && (partyMembershipOf(o) || {}).id === p.id)] : [cs];
}

/** The skeleton (built once per opening): her board is asked for afresh. */
export function renderTally(ctx) {
  if (ctx && ctx.character) { const sc = scratchOf(ctx.character); sc.stale = true; sc.collected = null; sc.paidNow = false; sc.pickOpen = false; sc.msg = ''; sc.firstMeet = null; sc.weightAsked = false; sc.farAsk = null; sc.hold = null; }
  /* HER PICK at the foot of her board; the new interface says it over the board, so nothing lies on a task (critic 2026-12-23: a held foot had a cut row showing under it) */
  const iron = !!ctx && !!ctx.doc && uiIron(ctx.doc);
  const pick = '<div class="ht-pick"><span class="ht-pick-line"></span><button type="button" class="hh-tool is-link" data-hs-act="pick-toggle"></button></div>'
    + '<div class="ht-pick-open" hidden><div class="ht-weights" role="group">'
    + TALLY_RULES.weights.map((w) => '<button type="button" class="hh-seg" data-hs-act="weight" data-weight="' + w + '" aria-pressed="false" title="' + esc(weightSentence(w)) + '"></button>').join('')
    + '</div><p class="ht-weight-words"></p><p class="ht-order-how"></p><ol class="ht-slots"></ol><p class="ht-rule"></p></div>';
  return '<div class="hw-tally">'
    + '<header class="ht-say"><b class="ht-who"></b><span class="ht-day"><span class="ht-day-paid"></span>' + sepHtml('ht-day-sep', true) + '<span class="ht-day-new"></span>' + sepHtml('ht-day-cache-sep', true) + '<span class="ht-day-cache"></span></span><p class="ht-voice"></p></header>'
    /* A PRESS'S ANSWER STANDS OVER THE TALLIES IT CHANGED (QA pass 9: "Taken: Giant Rats" stuck to the foot over her board's rows): in the
       window's flow under her words, so it moves the rows down rather than lying on them, and stays in view at the top while she is scrolled */
    + '<p class="hh-intent-msg ht-msg" role="status" aria-live="polite"></p>'
    + '<h3 class="hw-ledger-head ht-head ht-mine-head"><span></span><small></small></h3><ul class="ht-mine"></ul>' + (iron ? pick : '')
    + '<h3 class="hw-ledger-head is-on ht-head ht-board-head"><span></span></h3>'
    + '<p class="ht-board-why"><span></span><button type="button" class="hh-tool is-link" data-hs-act="to-weight" hidden></button></p>'
    /* THE TASKS FAR ABOVE THE HERO WAIT BEHIND ONE LINE, as the far grounds do on the Hunts page (Tyler 2026-12-19: locked things don't fill the
       list; five rows in a row read "Far above your Level") */
    + '<p class="ht-board-once"></p><p class="hh-empty ht-wait"></p><ul class="ht-list"></ul>' + moreHtml('<ul class="ht-list ht-far"></ul>', 'ht-far-more', '') + (iron ? '' : pick)
    /* DETAILS (../more.js). IN A PARTY (1177-tally-party.sql): the leader's takes taken for this hero, a server column (it works with the browser closed).
       WHAT SHE PAID (Tyler 2026-12-07: four Rat King tallies paid and nothing said so): the server's pays of the last day, a task a row */
    + moreHtml('<label class="ht-keep ht-follow"><input type="checkbox" data-hs-act="follow"><span></span></label>'
      + '<h3 class="hw-ledger-head ht-head ht-paid-head"><span></span></h3><ul class="ht-paid"></ul>') + '</div>';
}

const marksHtml = () => '<span class="ht-marks" aria-hidden="true">' + ('<span class="ht-five">' + '<i></i>'.repeat(MARKS / 2) + '</span>').repeat(2) + '</span>';

function entryHtml(h) {
  const task = esc(h.task);
  return '<li class="ht-entry" data-task="' + task + '"><span class="ht-face"></span><span class="ht-entry-top"><b></b><span class="ht-count"><b></b> <small></small></span></span>'
    + marksHtml() + '<span class="ht-pocket"></span><p class="ht-get"></p>'
    + '<span class="ht-foot"><span class="ht-where"></span><span class="ht-acts"><label class="ht-keep"><input type="checkbox" data-hs-act="keep" data-task="' + task + '"><span></span></label>'
    + '<button type="button" class="hh-tool" data-hs-act="drop" data-task="' + task + '"></button></span></span></li>';
}

function rowHtml(r) {
  const task = esc(r.task);
  return '<li class="ht-row" data-task="' + task + '" data-hs-find="' + task + '"><span class="ht-face"></span><span class="ht-row-name"><b></b><small><span class="ht-row-go"></span>' + sepHtml('ht-row-sep', true) + '<span class="ht-row-lvl"></span></small></span>'
    + '<span class="ht-pocket"></span><span class="ht-pay"><b></b><small class="ht-pay-party"></small><small class="ht-pay-name"></small><small class="ht-pay-cache"></small></span>'
    + '<button type="button" class="hh-tool ht-take" data-hs-act="take" data-task="' + task + '"></button></li>';
}

/* The piece in its pocket: the icon node kept per item, so a repaint with the same pick writes nothing. */
function patchPocket(el, pick, st) {
  keyedChild(el, pick ? pick.item : '', () => element(st.doc, itemIconHtml(st.glyphs, pick.item)));
}

/* The creature's head in its well (art brief 15): a 32 px bust, kept per creature so a repaint with the same one writes nothing.
   A creature the head set has none for draws no well and the entry keeps its two columns. */
export function faceOf(monster) {
  const src = headPathFor(monster);
  return src ? { monster, src } : null;
}
function patchFace(li, monster, st) {
  const face = faceOf(monster);
  cls(li, 'has-face', !!face);
  keyedChild(li.querySelector('.ht-face'), face ? face.monster : '', () => element(st.doc, '<img class="hh-icon ht-head-img" src="' + esc(face.src) + '" alt="" width="32" height="32" decoding="async">'));
}

/* What she pays for a task, from her answer's row ('' until it comes). */
const cacheWords = (item) => pickWords({ kind: 'piece', item }, itemNameFor);
/** WHAT THE WHOLE PARTY GETS for one task (owner's playtest 2026-12-26: "4,600 gp" was one hero's, and nothing said the four got it each): { count, gold } over the
    player's own heroes of the party that hold it, or for a task on the board (`open`) those with a place for it, whom a take by one gives it to. Null
    for one hero or none. `tallies`: each hero's own section. Pure. */
export function partyPayOf(task, goldEach, tallies, open = false) {
  const count = tallies.filter((x) => !!x && (x.held.some((h) => h.task === task) || (open && x.held.length < x.heldMax))).length;
  return count > 1 ? { count, gold: count * goldEach } : null;
}
/** Her pick in words, said as the first finished task's alone where another held task offers the same piece (`once`, sharedPieces: tutorial play
    2026-12-28, three held tasks each read "and Bronze Platelegs" and the first took them). Pure. */
export function pickOnce(pick, once) {
  const words = pick ? pickWords(pick, itemNameFor) : '';
  return pick && pick.kind === 'piece' && once && once.has(pick.item) ? t('tally.pick_once', { pick: words }) : words;
}
const partyWords = (pay) => (pay ? t('tally.get_party', { count: pay.count, gold: gold(pay.gold), n: whole(pay.count) }) : '');
const getWords = (offer, once) => (offer ? t(offer.cache ? 'tally.get_cache' : 'tally.get', { gold: gold(offer.gold), pick: pickOnce(offer.pick, once), cache: offer.cache ? cacheWords(offer.cache) : '' }) : '');

function patchEntry(li, h, st) {
  const tally = st.tally;
  text(li.querySelector('.ht-entry-top > b'), labelOf(h.task));
  text(li.querySelector('.ht-count b'), whole(h.kills));
  text(li.querySelector('.ht-count small'), '/ ' + whole(h.target));
  const marks = marksFor(h.target, uiIron(st.doc)), cut = cutMarks(h.kills, h.target, h.done, marks);
  li.querySelectorAll('.ht-five i').forEach((s, i) => { cls(s, 'is-cut', i < cut); prop(s, 'hidden', i >= marks); });
  cls(li, 'is-done', h.done);
  const offer = st.board.find((r) => r.task === h.task) || null;
  patchPocket(li.querySelector('.ht-pocket'), offer && offer.pick, st);
  patchFace(li, h.monster, st);
  const next = !h.done ? '' : cappedOf(tally) ? t('tally.done_tomorrow') : h.wait === 'bag_full' ? t('tally.done_bag') : st.hunting ? t('tally.done_hunting') : t('tally.done_town');
  text(li.querySelector('.ht-get'), [next, [getWords(offer, st.sharedHeld), partyWords(offer && partyPayOf(h.task, offer.gold, st.tallies)), offer && offer.pick && offer.pick.kind === 'piece' ? t('tally.get_swap') : ''].filter(Boolean).join('. ')].filter(Boolean).join(' '));
  const here = st.hunting && countsIn(h, st.huntId);
  patchParts(li.querySelector('.ht-where'), here ? [t('tally.counting_here', { ground: huntName(st.huntId) })] : st.hunting ? [groundLink(h.hunt), SEP_PART, t('tally.not_here')] : [groundLink(h.hunt)]);
  const keep = li.querySelector('[data-hs-act="keep"]');
  text(keep.nextElementSibling, t('tally.keep'));
  attr(keep.parentElement, 'title', t('tally.keep_why'));
  prop(keep, 'checked', h.keep);
  prop(keep, 'disabled', st.sc.pending);
  const drop = li.querySelector('[data-hs-act="drop"]');
  text(drop, t(askStands(st.sc, dropKey(h.task)) ? 'controls.sure' : 'controls.abandon'));
  prop(drop, 'disabled', st.sc.pending);
}

const oneLine = (s) => s.replace(/ /g, '\u00a0');   // an amount never breaks; the words round it may ("per Hero" lay under Take on a phone)
function patchRow(li, r, st, folded = false) {
  text(li.querySelector('.ht-row-name b'), titleOf(r.task, r.target)); patchFace(li, r.monster, st);
  patchParts(li.querySelector('.ht-row-go'), [groundLink(r.hunt)]);
  /* behind the fold its one line already says far above: the row doesn't say it again */
  const lvl = rowLevelParts(r, { level: folded ? null : st.level, party: st.party });
  patchParts(li.querySelector('.ht-row-lvl'), withSeps(lvl));
  prop(li.querySelector('.ht-row-sep'), 'hidden', !lvl.length);
  /* With no weight asked yet her answer names a material she never pays a first task in (the weight comes first): no pick until it is asked. */
  const pick = st.tally && st.tally.weight ? r.pick : null;
  patchPocket(li.querySelector('.ht-pocket'), pick, st);
  const all = r.held ? null : partyPayOf(r.task, r.gold, st.tallies, true);
  text(li.querySelector('.ht-pay b'), all ? t('tally.pay_each', { gold: oneLine(gold(r.gold)) }) : oneLine(gold(r.gold)));
  text(li.querySelector('.ht-pay-party'), all ? t('tally.pay_party', { gold: oneLine(gold(all.gold)) }) : '');
  text(li.querySelector('.ht-pay-name'), pick ? pieceName(pick) : '');
  attr(li.querySelector('.ht-pay-name'), 'title', pick && pick.kind === 'piece' ? t('tally.get_swap') : null);
  const cache = li.querySelector('.ht-pay-cache');
  text(cache, r.cache ? itemName(r.cache) : '');
  attr(cache, 'title', r.cache ? t('tally.cache_why') : null);
  const btn = li.querySelector('.ht-take');
  text(btn, t(st.sc.farAsk === r.task && farAbove(r, st.level) ? 'controls.take_anyway' : 'controls.take'));
  const tally = st.tally;
  const full = !!tally && tally.held.length >= tally.heldMax;
  prop(btn, 'disabled', r.held || full || st.sc.pending || st.away || !tally || (!tally.weight && !st.suggest));
  /* What a press on the grey button says (src/shell/off-why.js). */
  attr(btn, 'data-off-why', r.held ? t('tally.take_held_why') : st.away ? t('tally.board_hunting') : full ? t('tally.board_full', { n: countWord(tally.heldMax) })
    : tally && !tally.weight && !st.suggest ? t('tally.no_weight') : null);
}

/* Her pick: one line, and the picker behind Change (the weights, the chosen weight's sentence, her slot order as chips). */
function patchPick(root, st) {
  const tally = st.tally, sc = st.sc;
  const order = tally ? tally.order : [];
  text(root.querySelector('.ht-pick-line'), !tally ? '' : tally.weight
    ? t('tally.pick_line', { weight: lower(weightWord(tally.weight)) })
    : st.suggest ? st.suggest.words : t('tally.pick_none'));
  const toggle = root.querySelector('[data-hs-act="pick-toggle"]');
  text(toggle, sc.pickOpen ? t('controls.close') : t('tally.change'));
  prop(toggle, 'disabled', !tally);
  attr(toggle, 'aria-expanded', String(sc.pickOpen));
  prop(root.querySelector('.ht-pick-open'), 'hidden', !sc.pickOpen);
  attr(root.querySelector('.ht-weights'), 'aria-label', t('tally.pick_label'));
  for (const b of root.querySelectorAll('[data-hs-act="weight"]')) {
    text(b, weightWord(b.getAttribute('data-weight')));
    attr(b, 'aria-pressed', String(!!tally && tally.weight === b.getAttribute('data-weight')));
    prop(b, 'disabled', sc.pending || !tally);
  }
  /* What each weight gives: the chosen one's sentence, or all three before a weight is picked. */
  text(root.querySelector('.ht-weight-words'), !tally ? '' : tally.weight ? weightSentence(tally.weight) : WEIGHT_ORDER.map(weightSentence).join(' '));
  text(root.querySelector('.ht-order-how'), t('tally.order_how'));
  attr(root.querySelector('.ht-slots'), 'aria-label', t('tally.order_label'));
  rows(root.querySelector('.ht-slots'), order, {
    key: String,
    build: (s) => element(st.doc, '<li><button type="button" class="hh-seg" data-hs-act="first" data-slot-name="' + esc(s) + '"><small></small><span></span></button></li>'),
    patch: (li, s) => {
      const b = li.querySelector('button');
      text(b.querySelector('small'), String(order.indexOf(s) + 1));
      text(b.querySelector('span'), slotWord(s));
      /* the first slot has nothing to go before (its chip says so on a press) */
      prop(b, 'disabled', sc.pending || order.indexOf(s) === 0);
      attr(b, 'data-off-why', order.indexOf(s) === 0 ? t('tally.slot_first_why') : null);
    },
  });
  text(root.querySelector('.ht-rule'), t('tally.rule_worn'));
}

/* Rows under the window's foot: an arrow says so until it is scrolled to its end (?ui=iron: some systems hide a scroll bar). */
function cueMore(body, root) {
  const cue = () => cls(root, 'is-more', body.scrollTop + body.clientHeight < body.scrollHeight - 2);
  if (!body.onscroll) body.onscroll = cue;
  cue();
}

renderTally.patch = function patchTally(body, ctx) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const root = body.querySelector('.hw-tally');
  const tally = tallyOf(cs);
  const h = huntOf(cs);
  const hunting = !!h && !h.ended;
  const board = sc.board ? sc.board.board : [];
  const suggest = tally && !tally.weight ? suggestedWeight(equipmentOf(cs), (settingsOf(cs) || {}).role) : null;
  const nowMs = serverNowOf(cs) ?? Date.now();
  const lv = levelOf(cs), crew = partyOf(cs);
  const st = { tally, sc, doc: ctx.doc, glyphs: ctx.glyphs, hunting, huntId: hunting ? h.huntId : null, board, sharedHeld: sharedPieces(board.filter((r) => r.held)), suggest, level: lv ? lv.level : null, party: !!crew && crew.members.length > 1,
    /* a hunt holds every Take only while the server's daily board is off (1555-tally-daily-board.sql) */
    /* the player's own heroes of this hero's party, each with its own section */
    tallies: ownSeats(ctx, cs).map(tallyOf),
    away: hunting && !(sc.board && sc.board.daily) };
  cls(root, 'is-pending', sc.pending);
  text(root.querySelector('.hh-intent-msg'), sc.msg);
  /* HER LINE: who she is, the day's count with its reset, and what she says about where you stand. */
  text(root.querySelector('.ht-who'), TALLY_KEEPER.name);
  text(root.querySelector('.ht-day-paid'), tally ? t('tally.day_paid', { paid: whole(tally.paidToday), perDay: whole(tally.perDay) }) : '');
  /* when it starts over matters only once it is used up */
  const left = cappedOf(tally) ? resetWords(tally.dayEndsAt, nowMs) : '';
  text(root.querySelector('.ht-day-new'), left ? t('tally.day_resets', { left }) : '');
  /* the dot between them is text, so a reader (and copied page text) gets "Paid today 0 of 3 · resets in 24 h", not "3resets" */
  prop(root.querySelector('.ht-day-sep'), 'hidden', !tally || !left);
  /* today's one sealed cache, from her answer; nothing while the daily board is off */
  const daily = tally && sc.board ? sc.board.daily : null;
  text(root.querySelector('.ht-day-cache'), daily ? t(daily.cachePaid ? 'tally.cache_claimed' : 'tally.cache_open') : '');
  attr(root.querySelector('.ht-day-cache'), 'title', daily ? t('tally.cache_why') : null);
  prop(root.querySelector('.ht-day-cache-sep'), 'hidden', !daily);
  cls(root.querySelector('.ht-day'), 'is-full', !!tally && tally.paidToday >= tally.perDay);
  const paid = tally && tally.recent[0];
  const justPaid = sc.paidNow || !!(paid && paid.at && nowMs - Date.parse(paid.at) < PAID_FRESH_MS);
  if (tally && sc.firstMeet == null) sc.firstMeet = !tally.weight;
  text(root.querySelector('.ht-voice'), keeperSay(tally, hunting, justPaid, !!sc.firstMeet));
  /* YOUR TALLIES first; the section goes when nothing is held (her line says so). */
  const held = tally ? tally.held : [];
  cls(root.querySelector('.ht-mine-head'), 'is-on', held.length > 0);
  text(root.querySelector('.ht-mine-head span'), t('tally.head_mine'));
  text(root.querySelector('.ht-mine-head small'), tally ? t('tally.head_mine_count', { held: whole(held.length), max: whole(tally.heldMax) }) : '');
  rows(root.querySelector('.ht-mine'), held, { key: (x) => x.task, build: (x) => element(ctx.doc, entryHtml(x)), patch: (li, x) => patchEntry(li, x, st) });
  const paidList = tally ? tally.recent : [];
  cls(root.querySelector('.ht-paid-head'), 'is-on', paidList.length > 0);
  text(root.querySelector('.ht-paid-head span'), t('tally.head_paid'));
  rows(root.querySelector('.ht-paid'), paidList, { key: (x) => x.claim, build: () => element(ctx.doc, '<li class="ht-paid-row"></li>'),
    patch: (li, x) => text(li, t(x.cache ? 'tally.paid_row_cache' : 'tally.paid_row', { task: (tallyTask(x.task) || { label: x.task }).label, gold: gold(x.gold), pick: pickWords(x, itemNameFor), cache: x.cache ? cacheWords(x.cache) : '' }) + storedNote(x)) });
  /* HER BOARD: the tasks you don't hold; one line says why every Take is off, or what a first Take asks for. */
  text(root.querySelector('.ht-board-head span'), t('tally.head_board'));
  const why = !sc.board ? '' : st.away ? t('tally.board_hunting') : takeWhyOf(tally, st.away, suggest);
  cls(root.querySelector('.ht-board-why'), 'is-on', !!why);
  text(root.querySelector('.ht-board-why span'), why);
  const toWeight = root.querySelector('[data-hs-act="to-weight"]');
  text(toWeight, t('controls.pick_weight'));
  prop(toWeight, 'hidden', !why || st.away || !tally || !!tally.weight);
  const { near, far } = foldBoard(board, st.level);
  rows(root.querySelector('.ht-list'), near, { key: (r) => r.task, build: (r) => element(ctx.doc, rowHtml(r)), patch: (li, r) => patchRow(li, r, st) });
  rows(root.querySelector('.ht-far'), far, { key: (r) => r.task, build: (r) => element(ctx.doc, rowHtml(r)), patch: (li, r) => patchRow(li, r, st, true) });
  const farMore = root.querySelector('.ht-far-more');
  showMore(farMore, far.length > 0);
  text(farMore.querySelector('summary'), far.length ? t('tally.far_more', { count: far.length, level: Math.min(...far.map((r) => r.bandMin)) }) : '');
  /* she gives a piece once: said ONCE over her board's rows when two tasks in sight show the same piece (the gate 11-13: it sat under 5 of 6 rows) */
  text(root.querySelector('.ht-board-once'), onceWords(sharedPieces(near.concat(board.filter((r) => r.held)))));
  cls(root.querySelector('.ht-wait'), 'is-on', !sc.board);
  text(root.querySelector('.ht-wait'), sc.board ? '' : t('tally.board_loading'));
  patchPick(root, st);
  /* the box reads the server's column only; off and still until the server has sent it (fail safe) */
  const party = tallyPartyOf(cs);
  const follow = root.querySelector('[data-hs-act="follow"]');
  text(follow.nextElementSibling, t('tally.follow'));
  prop(follow, 'checked', !!party && party.follow);
  prop(follow, 'disabled', !party || sc.pending);
  if (uiIron(ctx.doc)) cueMore(body, root);
  keepHeld(root, sc);
  const repaint = () => ctx.refresh('tally');
  /* A NEW DAY UNDER AN OPEN WINDOW (town-poll.js settleNewDay read the hero again): her board is another day's, so it is asked for again */
  if (tally && tally.dayEndsAt !== sc.day) { if (sc.day !== null) { sc.stale = true; sc.paidNow = false; } sc.day = tally.dayEndsAt; }
  /* HER ANSWER, once per opening and after every intent (a read, never the record). */
  if (sc.stale && !sc.asking && ctx.account) {
    sc.asking = true; sc.stale = false;   // cleared as the ask goes: a pay that lands while it is out asks again
    tallyBoard(ctx.account, cs).then((r) => {
      sc.asking = false;
      if (r.ok) sc.board = r; else if (!sc.pending) sc.msg = refusalText(r, cs);
      repaint();
    });
  }
  /* A FIRST VISIT: she asks for the weight that suits ONCE, after her first answer, so the board she then shows is what she pays
     (fresh-account play 11-13: the rat row said 4 Slime Gel and the first Take paid a Bronze Helm). Change picks another any time. */
  if (tally && !tally.weight && suggest && sc.board && !sc.asking && !sc.weightAsked && !sc.pending && ctx.account) {
    sc.weightAsked = true;
    /* a refusal says nothing: the player asked for nothing, and a Take still names the weight (the act below) */
    runIntent(sc, repaint, () => setTally(ctx.account, cs, { weight: suggest.weight }), '', () => { sc.stale = true; return ''; }, cs)
      .then((r) => { if (!r.ok && !sc.pending) { sc.msg = ''; repaint(); } });
  }
  /* VISITING HER IN TOWN: a done task due today is paid by her answer to ONE ask (the server decides what). One that found too little
     room is asked for again as the window opens and whenever the bag's or Storage's count of kinds moves. */
  const due = tally && !hunting && tally.paidToday < tally.perDay ? tally.held.filter((x) => x.done) : [];
  const bag = bagRoomOf(cs), depot = depotOf(cs);
  const key = due.map((x) => x.task + '@' + x.doneAt + (x.wait ? ':' + (bag && bag.used - bag.cap) + ':' + (depot && depot.used - depot.cap) : '')).join(',');
  if (due.length && sc.collected !== key && !sc.pending && ctx.account) {
    sc.collected = key;
    runIntent(sc, repaint, () => collectTally(ctx.account, cs), t('tally.checking'),
      (r) => { sc.stale = true; if (r.paid) sc.paidNow = true; return r.paid ? t('tally.paid_for', { count: r.paid }) : ''; }, cs);
  }
};

/** Abandon `task` for this hero, then for every own hero that holds it too: one take reached them all (1203-tally-own-take.sql), so one Abandon does (playtest
    loop 18: three heroes kept "Glade Poachers 0/24 not here" and her chat sent one to the Glade). The first refusal, else the first's answer. */
export async function dropForAll(account, cs, peers, task) {
  const r = await dropTask(account, cs, task);
  const holds = (o) => !!o && o !== cs && (tallyOf(o) || { held: [] }).held.some((h) => h.task === task);
  if (!r || !r.ok) return r;
  for (const o of (peers || []).filter(holds)) {
    const more = await dropTask(account, o, task);
    if (!more || !more.ok) return more;
  }
  return r;
}

/* THE ROW UNDER THE POINTER STAYS PUT (playtest loop 23: a Take grew her tallies above the board, every row slid down, and the next press
   took the wrong task): the row after the pressed one is held where it stood while the answer and her new board repaint, for HOLD_MS. */
const HOLD_MS = 5000;
function holdNext(el) {
  const li = el.closest('.ht-row'), next = li && li.nextElementSibling;
  return next ? { task: next.getAttribute('data-task'), y: next.getBoundingClientRect().top, until: Date.now() + HOLD_MS } : null;
}
function scrollerOf(n) {
  const view = n.ownerDocument.defaultView;
  for (; n; n = n.parentElement) if (/auto|scroll/.test(view.getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight) return n;
  return null;
}
function keepHeld(root, sc) {
  const h = sc.hold;
  if (!h) return;
  if (Date.now() > h.until) { sc.hold = null; return; }
  const li = Array.from(root.querySelectorAll('.ht-row')).find((x) => x.getAttribute('data-task') === h.task), box = li ? scrollerOf(li.parentElement) : null;
  const d = li ? li.getBoundingClientRect().top - h.y : 0;
  if (box && Math.abs(d) >= 1) box.scrollTop += d;
}

renderTally.act = function actTally(ctx, body, action, ev, el) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const tally = tallyOf(cs);
  if (!tally || sc.pending || !ctx.account) return false;
  const repaint = () => ctx.refresh('tally');
  const run = (send, busy, done) => runIntent(sc, repaint, send, busy, (r) => { sc.stale = true; return done(r); }, cs);
  const task = el.getAttribute('data-task');
  if (action === 'keep' && ev.type === 'change') {
    const on = !!el.checked;
    run(() => setTally(ctx.account, cs, { task, keep: on }), t('tally.saving'), () => t(on ? 'tally.keep_on' : 'tally.keep_off'));
    return true;
  }
  if (action === 'follow' && ev.type === 'change') {
    const on = !!el.checked;
    /* the box shows the server's answer, never the press: put it back until the envelope says otherwise */
    el.checked = !on;
    run(() => setFollow(ctx.account, cs, on), t('tally.saving'), () => t(on ? 'tally.follow_on' : 'tally.follow_off'));
    return true;
  }
  if (ev.type !== 'click') return false;
  if (action === 'pick-toggle') { sc.pickOpen = !sc.pickOpen; repaint(); return true; }
  if (action === 'to-weight') {
    sc.pickOpen = true;
    prop(body.querySelector('.ht-pick-open'), 'hidden', false);
    body.querySelector('.ht-weights').scrollIntoView({ block: 'start' });
    repaint();
    return true;
  }
  if (action === 'take') {
    /* a task far above the hero's Level asks once: the first press says so and arms Take anyway (critic 1 F21) */
    const offer = sc.board ? sc.board.board.find((r) => r.task === task) : null;
    const lv = levelOf(cs);
    if (offer && farAbove(offer, lv ? lv.level : null) && sc.farAsk !== task) { sc.farAsk = task; sc.msg = t('tally.far_ask'); repaint(); return true; }
    sc.farAsk = null;
    sc.hold = el.hasAttribute('data-coach-ring') ? null : holdNext(el);   // the lesson's Take leads to its card, not to a second Take: the task it took stays in sight (played 2026-12-30 at 1280x720: its reward was scrolled under the answer)
    const row = tallyTask(task);
    const first = tally.weight ? null : suggestedWeight(equipmentOf(cs), (settingsOf(cs) || {}).role);
    const counts = countsWords(task, huntName(row ? row.hunt : null));
    run(() => takeTask(ctx.account, cs, task, first ? first.weight : null), t('tally.taking'),
      () => (first ? t('tally.taken_weight', { counts, weight: first.weight }) : t('tally.taken', { counts })));
    return true;
  }
  if (action === 'drop') {
    const own = tally.held.find((x) => x.task === task), offer = sc.board && sc.board.board.find((r) => r.task === task);
    if (asksFirst(sc, own && own.done ? { key: dropKey(task), words: offer ? t('tally.drop_ask', { gold: gold(offer.gold), pick: offer.pick ? pickWords(offer.pick, itemNameFor) : '' }) : t('tally.drop_ask_plain') } : null)) { repaint(); return true; }
    run(() => dropForAll(ctx.account, cs, ctx.peers(), task), t('tally.giving_up'), () => t('tally.given_up', { label: labelOf(task) }));
    return true;
  }
  if (action === 'weight') {
    const w = el.getAttribute('data-weight');
    run(() => setTally(ctx.account, cs, { weight: w }), t('tally.saving'), () => t('tally.weight_set', { weight: lower(weightWord(w)) }));
    return true;
  }
  if (action === 'first') {
    const s = el.getAttribute('data-slot-name');
    const order = tally.order.slice();
    const i = order.indexOf(s);
    if (i <= 0) return true;
    order.splice(i, 1);
    order.unshift(s);
    run(() => setTally(ctx.account, cs, { order }), t('tally.saving'), () => '');
    return true;
  }
  return false;
};
