// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/havora/works.js — THE HAVORA WINDOW'S WORKS TAB: WHAT THE WHOLE SERVER IS BUILDING.
//
// ./index.js lists the tab, draws worksHtml() into its pane once per opening, calls patchWorks(pane, ctx) on every patch while the tab is on show, and offers every press to
// actWorks first (true: it was the Works'). Opening the window on this tab is the shell's: wm.openTab('havora', 'works'), from a tap on the plaque or the site.
// While it's on show the tab reads the server (hr_town_works_view: never in the envelope), on opening, after each gift and every ASK_MS. Every number here is the server's: the total,
// what's left today, the most this account can give, its place, the plaque. The gift is the one number the client names, and the server refuses it under its own clock before any
// charge. Every control is off while a gift is in flight. The field opens on the last gift, from the server (CLAUDE.md §1, §6). Display scratch per CharacterSession: nothing persists.
// What the day leaves and the answer to a press stand in the window's foot (.hv-count[data-of="works"], .hh-intent-msg), so a short window never cuts them off: patchWorks writes both.
// A GIFT OF MORE THAN HALF THE PURSE ASKS FIRST (QA pass 12: one press of "Give all 27,449 gp" left four heroes with 0 gp, and the next hunt ended at its gold reserve
// in 15 s): the foot says what it takes and what is left, the pressed button reads Confirm, and the next press gives. A smaller gift is its button's own words.
// A GIFT THE PURSE CAN'T PAY IS OFF BEFORE THE PRESS, AND SAYS WHY (the house style; v0.2.97 gate: a 500 gp purse saw three live buttons that only said "Not enough gold."
// after the press): the purse is the envelope's (goldOf), the room today the server's read, and the last button gives the smaller of the two. The server still judges.
// ════════════════════════════════════════════════════════════════════════
import { readWorks, giveToWorks } from '../../../session/town-intents.js';
import { goldOf } from '../../../session/item-sections.js';
import { serverNowOf } from '../../../session/hunt-sections.js';
import { TOWN_WORKS } from '../../../data/town-works.js';
import { text, cls, attr, prop, style, rows, element } from '../../../render/paint.js';
import { whole, gold, dayLeft } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { runIntent, refusalText, paysFirst, payWord } from '../../intent-words.js';
import { holdAsks } from '../../armed-ask.js';
import { t } from '../../../render/player-text.js';
import { nthMark } from '../../../data/lang.js';

const ASK_MS = 15000;
const RETRY_MS = 5000;
const SCRATCH = new WeakMap();
const scratchOf = (cs) => {
  let s = SCRATCH.get(cs);
  if (!s) { s = holdAsks('havora', { pane: null, works: null, asking: false, askedAt: -Infinity, stale: true, pending: false, msg: '', filled: false, given: null }); SCRATCH.set(cs, s); }
  return s;
};

/* The catalogue's own row for the one the server has on show: a label and the buttons. The server's answer names the project. The first row's the one on the map today. */
const FIRST = Object.keys(TOWN_WORKS)[0];
const rowOf = (w) => TOWN_WORKS[w ? w.project : FIRST] || TOWN_WORKS[FIRST];

/** "1st", "2nd", "23rd". Pure. */
export function placeWords(n) {
  const tens = n % 100, u = n % 10;
  return whole(n) + (nthMark() ?? (tens >= 11 && tens <= 13 ? 'th' : u === 1 ? 'st' : u === 2 ? 'nd' : u === 3 ? 'rd' : 'th'));
}

/** "Give 1,000 gp". Pure. */
export function giveWords(amount) { return t('work.works_give', { gold: gold(amount) }); }

/** Why a gift button over today's room is off: "Max today: 2,000 gp" (or what the project still needs). Pure. */
export function giftOffWords(w) {
  return t(w.left < w.leftToday ? 'work.works_still_needs' : 'work.works_max_today', { gold: gold(w.maxGift) });
}

/** The most one press can give: the server's room today, or the purse the envelope states when it holds less (null: not stated, the server's room). Pure. */
export function giftRoom(w, purse) {
  return Number.isSafeInteger(purse) ? Math.max(0, Math.min(w.maxGift, purse)) : w.maxGift;
}

/** The button for all that can go today: "Give the 18,000 gp left today", what the project still needs when that's less, or "Give all 500 gp". Pure. */
export function maxWords(w, purse = null) {
  const room = giftRoom(w, purse);
  if (room < w.maxGift) return t('work.works_give_all', { gold: gold(room) });
  return t(w.left < w.leftToday ? 'work.works_give_needed' : 'work.works_give_left_today', { gold: gold(w.maxGift) });
}

/** Does a gift of `amount` ask first: every gift does (live audit 2026-12-07: one press of "Give 1,000 gp" gave gold away). Pure. */
export const giftAsks = (amount) => Number.isSafeInteger(amount) && amount > 0;

/** Why a gift is off for gold, under the buttons, before any press; '' when the purse covers them, isn't stated, or the last button already says it ("Give the
    all 500 gp": a line more pushed the custom gift under a 1366x768 window's foot, v0.2.97 gate). Pure. */
export function purseWords(w, purse, gifts) {
  if (!Number.isSafeInteger(purse) || !w || w.maxGift === 0) return '';
  const least = w.minGift || 1;
  if (purse < least) return purse ? t('town.minimum_gift_have', { least: gold(least), purse: gold(purse) }) : t('town.not_enough_gold');
  if (purse < w.maxGift) return '';
  return gifts.some((g) => g > purse) ? t('town.max_gift', { purse: gold(purse) }) : '';
}

/** Where it stands: "Framed: 412,300 of 1,000,000 gp". Pure. */
export function stageWords(w, row) {
  const s = row.stages[w.stage];
  return t('town.of', { label: (s ? s.label + ': ' : '') + whole(w.total), goal: gold(w.goal) });
}

/** What the next stage asks: "187,700 gp more and it has its walls." Pure; '' at the finish. */
export function nextWords(w, row) {
  const next = w.stageAt[w.stage + 1];
  const s = row.stages[w.stage + 1];
  return Number.isInteger(next) ? gold(next - w.total) + (s && s.line ? ' ' + t('town.more_and_it', { line: s.line }) : ' ' + t('town.more_to_the_next_stage')) : '';
}

/** Today's line, in the designer's words where the day is done, at the server's `nowMs`. Pure. */
export function todayWords(w, nowMs) {
  if (w.finished) return '';
  if (w.maxGift === 0) return t('town.daily_limit_reached_resets_at_midnight', { perDay: gold(w.perDay), left: dayLeft(nowMs) });
  return t('town.left_today_resets_at_midnight_utc', { leftToday: gold(w.leftToday) });
}

/** This account's place and total, from the server. Pure. */
export function meWords(w) {
  if (!w.gold) return t('town.given_none_yet');
  return w.place === null ? t('town.given', { gold: gold(w.gold) }) : t('town.rank_given', { place: placeWords(w.place), gold: gold(w.gold) });
}

/** The tab as the Havora window lists it. */
export const WORKS_TAB = Object.freeze({ id: 'works', label: t('town.works'), shown: true });

/** The tab's contents, built once per opening. */
export function worksHtml() {
  const row = rowOf(null);
  return '<p class="hv-lead hv-works-lead">' + esc(row.about) + '</p>'
    + '<p class="hv-works-stage"></p>'
    + '<span class="hv-works-bar" aria-hidden="true"><span class="hv-works-fill"></span></span>'
    + '<p class="hw-cap hv-works-next"></p>'
    + '<div class="hv-works-give">'
    + '<div class="hv-works-gifts">' + row.gifts.map((g) => '<button type="button" class="hh-tool is-primary is-second hv-buy" data-hs-act="works-give" data-amount="' + g + '">' + esc(giveWords(g)) + '</button>').join('')
    /* why a gift is off stands right under the gifts, above the one the purse can pay (a line under the field was below a short window's fold) */
    + '<p class="hw-why hv-works-why"></p>'
    + '<button type="button" class="hh-tool is-primary is-second hv-buy hv-works-max" data-hs-act="works-max"></button></div>'
    + '<div class="hv-works-typed"><span class="hw-cap">' + t('town.or_give') + '</span><input type="number" inputmode="numeric" class="hv-works-amount" aria-label="' + t('town.gold_to_give') + '" min="1" step="100"><span class="hw-cap">' + t('town.gp') + '</span>'
    + '<button type="button" class="hh-tool" data-hs-act="works-typed"></button></div>'
    + '</div>'
    + '<p class="hw-cap hv-works-me"></p>'
    + '<h3 class="hv-works-head">' + t('town.the_plaque') + '</h3>'
    + '<ol class="hv-works-plaque"></ol>';
}

function plaqueRow(doc) {
  return element(doc, '<li class="hr-line"><span class="hr-place"></span><span class="hr-name"><b></b></span><span class="hr-val"><b></b></span></li>');
}
function patchPlaqueRow(el, r) {
  cls(el, 'is-mine', r.mine);
  text(el.querySelector('.hr-place'), whole(r.place));
  text(el.querySelector('.hr-name b'), r.name);
  text(el.querySelector('.hr-val b'), gold(r.gold));
}

/** The tab's display scratch for `cs`, for the drawing under the new interface (../havora-iron.js). */
export const worksScratch = (cs) => scratchOf(cs);
/** The window opened again: the read is asked afresh, and the last answer is gone. */
export function reopenWorks(cs) { const sc = scratchOf(cs); sc.stale = true; sc.msg = ''; }
/** THE READ: once per opening, after a gift, and every ASK_MS while on show (a read, never the record). */
export function readWorksDue(ctx, sc) {
  const cs = ctx.character, due = sc.stale || ctx.now() - sc.askedAt >= ASK_MS;
  if (!due || sc.asking || !ctx.account) return;
  sc.asking = true; sc.stale = false; sc.askedAt = ctx.now();
  readWorks(ctx.account, cs).then((r) => {
    sc.asking = false;
    if (r.ok) sc.works = r.works;
    else { sc.askedAt = ctx.now() - ASK_MS + RETRY_MS; if (!sc.works) sc.msg = refusalText(r, cs); }
    ctx.refresh('havora');
  });
}

/** Patch the pane in place, from what the server said. */
export function patchWorks(pane, ctx) {
  const cs = ctx.character;
  if (!cs || !pane) return;
  const sc = scratchOf(cs);
  /* a new pane is a new opening: the read is asked afresh and the field fills from the server again */
  if (sc.pane !== pane) { sc.pane = pane; sc.stale = true; sc.msg = ''; sc.filled = false; }
  const w = sc.works;
  const row = rowOf(w);
  text(pane.querySelector('.hv-works-lead'), w && w.finished ? row.aboutDone : row.about);
  text(pane.querySelector('.hv-works-stage'), w ? stageWords(w, row) : '');
  style(pane.querySelector('.hv-works-fill'), 'width', w && w.goal > 0 ? Math.min(100, (w.total / w.goal) * 100).toFixed(1) + '%' : '0%');
  text(pane.querySelector('.hv-works-next'), w ? (w.finished ? t('town.finished_nothing_else_to_build', { name: row.name }) : nextWords(w, row)) : '');
  const give = pane.querySelector('.hv-works-give');
  prop(give, 'hidden', !!(w && w.finished));
  const off = sc.pending || !w || w.maxGift === 0;
  const purse = goldOf(cs);
  const room = w ? giftRoom(w, purse) : 0;
  /* the purse can't pay even the smallest gift: nothing to press, and the line under the buttons says so */
  const poor = !!w && room < (w.minGift || 1);
  let offLine = '';
  for (const b of pane.querySelectorAll('[data-hs-act="works-give"]')) {
    const amount = Number(b.getAttribute('data-amount'));
    const short = Number.isSafeInteger(purse) ? Math.max(0, amount - purse) : 0;
    /* QA pass 2: a gift over the server's room today (w.maxGift) is refused by hr_works_give, so it is off, with the reason, not a live plate */
    const over = !!w && w.maxGift > 0 && amount > w.maxGift;
    prop(b, 'disabled', off || short > 0 || over);
    text(b, payWord(sc, 'works-give', amount, giveWords(amount)));
    const why = w && w.maxGift === 0 && !w.finished ? t('town.max_today_0_gp') : off ? null : over ? giftOffWords(w) : short ? t('town.need_more', { short: gold(short) }) : null;
    attr(b, 'data-off-why', why);
    /* QA pass 4: the day's cap on a gift stands on screen too (the why line under the buttons), never only in an attribute */
    if (why && !offLine && (over || w.maxGift === 0)) offLine = why;
  }
  const typedGo = pane.querySelector('[data-hs-act="works-typed"]');
  prop(typedGo, 'disabled', off || poor);
  text(typedGo, payWord(sc, 'works-typed', sc.given, t('work.works_typed')));
  const max = pane.querySelector('.hv-works-max');
  prop(max, 'hidden', !w || w.maxGift === 0 || poor);
  text(max, w && w.maxGift && !poor ? payWord(sc, 'works-max', room, maxWords(w, purse)) : '');
  prop(max, 'disabled', off || poor);
  text(pane.querySelector('.hv-works-why'), purseWords(w, purse, row.gifts) || offLine);
  const field = pane.querySelector('.hv-works-amount');
  if (field) {
    prop(field, 'disabled', off || poor);
    if (w) attr(field, 'max', String(room));
    /* the field opens on the last gift, once per opening, and never over what the player is typing or the purse holds */
    if (w && !sc.filled) { sc.filled = true; if (!field.value && w.lastGift) field.value = String(Math.min(w.lastGift, room || w.lastGift)); }
  }
  /* THE WINDOW'S FOOT: the day's line and the answer stand whole wherever the pane is scrolled to */
  const root = pane.closest('.hw-havora');
  text(root.querySelector('.hv-count[data-of="works"]'), w ? todayWords(w, serverNowOf(cs)) : '');
  text(root.querySelector('.hh-intent-msg'), sc.msg);
  text(pane.querySelector('.hv-works-me'), w ? meWords(w) : '');
  /* no head over an empty plaque: it stood over the day's limit line as if that were the plaque (the plain-words pass 2026-12-19) */
  prop(pane.querySelector('.hv-works-head'), 'hidden', !(w && w.plaque.length));
  rows(pane.querySelector('.hv-works-plaque'), w ? w.plaque : [], { key: (r) => String(r.place), build: () => plaqueRow(pane.ownerDocument), patch: patchPlaqueRow });
  readWorksDue(ctx, sc);
}

/* The server's answer, in the giver's words. A gift that finishes it says so. */
export function thanks(r, row) {
  const name = row.name;
  if (r.total === null) return t('shop.works_gave', { gold: gold(r.amount) });   // a replayed gift's answer holds no totals
  if (r.total !== null && r.total === r.goal) return t('town.gave_that_finished', { amount: gold(r.amount), x: name.replace(/^The /, 'the ') });
  return t('town.gave_stands_at_of', { amount: gold(r.amount), name, total: whole(r.total), goal: gold(r.goal) });
}

/** THE GIFT'S ANSWER ON SCREEN AT ONCE (rule 11, QA pass 4: the old totals stood ~2 s after "Gave 75,000"): the works `w` with the server's
    numbers from the give's answer `r` (total, stage, today's given and left), the rest the view's own rule (hr_town_works_view max_gift). The
    next read replaces it. `w` unchanged when the answer is not the same project's or lacks a number. Pure. */
export function worksAfterGift(w, r) {
  const n = (v) => Number.isSafeInteger(v) && v >= 0;
  if (!w || !r || r.ok !== true || r.project !== w.project || !n(r.total) || !n(r.goal) || !n(r.stage) || !n(r.amount) || !n(r.givenToday) || !Number.isSafeInteger(r.leftToday)) return w;
  const left = Math.max(0, r.goal - r.total), leftToday = Math.max(0, r.leftToday), floor = w.minGift || 1;
  const room = Math.min(leftToday, left);
  return Object.freeze({ ...w, total: r.total, goal: r.goal, stage: r.stage, left, finished: left === 0, givenToday: r.givenToday, leftToday,
    maxGift: left > 0 && room >= floor ? room : 0, gold: w.gold + r.amount, lastGift: r.amount });
}

/** One press in the window: true when it was the Works'. `say`: the new interface's words for a gift on its way and given (../havora-iron.js). */
export function actWorks(ctx, body, action, ev, tgt, say = null) {
  if (action !== 'works-give' && action !== 'works-max' && action !== 'works-typed') return false;
  const cs = ctx.character;
  if (!cs || !ctx.account) return true;
  const sc = scratchOf(cs);
  const w = sc.works;
  if (sc.pending || !w) return true;
  const repaint = () => ctx.refresh('havora');
  const typed = action === 'works-typed' ? Number((body.querySelector('.hv-works-amount') || {}).value) : null;
  const purse = goldOf(cs);
  const amount = action === 'works-give' ? Number(tgt.getAttribute('data-amount')) : action === 'works-max' ? giftRoom(w, purse) : typed;
  /* a field holding no whole number never reaches the server: it says the rule it would have said */
  if (!Number.isSafeInteger(amount) || amount < 1) { sc.msg = refusalText({ ok: false, error: 'works_small', verb: 'town_works', project: w.project, min: w.minGift }, cs); repaint(); return true; }
  /* nor does a typed gift over the purse the envelope states: the line under the buttons, said at the press */
  if (Number.isSafeInteger(purse) && amount > purse) { sc.msg = t('town.max_gift', { purse: gold(purse) }); repaint(); return true; }
  /* nor one over what can go today: it asked "Pay 80,000 gp?" first and was refused after the yes */
  if (!w.finished && amount > w.maxGift) { sc.msg = giftOffWords(w); repaint(); return true; }
  const row = rowOf(w);
  sc.given = amount;
  if (giftAsks(amount) && paysFirst(sc, cs, action, amount)) { repaint(); return true; }
  runIntent(sc, repaint, () => giveToWorks(ctx.account, cs, w.project, amount).then((r) => { sc.works = worksAfterGift(sc.works, r); sc.stale = true; return r; }), say ? say.giving : t('town.giving_it'), say ? say.gave : (r) => thanks(r, row), cs);
  return true;
}
