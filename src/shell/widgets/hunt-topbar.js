// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/hunt-topbar.js — THE HUNT'S TOP BAR (parity TB-01, TB-02).
//
// Hunt analyzer (shows or hides the analyzer panel, pressed while it shows), the session clock from the
// analyzer's server session_ms on the server's clock (sessionClockMs), and Leave hunt — an INTENT (hr_hunt_leave),
// the button off from the press until the hunt is over, and beside it, in
// gold, how long is left: "Leaving…" for the one round trip of the press,
// "Leaving in Ns" to the server's leave_at, "Leaving now…" past it while the
// close lands, and a plain "still processing" line if it is late.
// "Ready in" and the "»" buttons of the reference are NOT built (TB-03, TB-04: purpose unknown, Tyler 10-17).
// ════════════════════════════════════════════════════════════════════════
import { HUNT_INDEX } from '../../data/hunts.js';
import { roomOfHunt } from '../../data/boss-halls.js';
import { huntOf, analyzerOf, sessionClockMs, serverNowOf } from '../../session/hunt-sections.js';
import { text, prop, attr, cls } from '../../render/paint.js';
import { clock, whole, lengthWords, timeLeft } from '../../render/format.js';
import { track } from '../../net/observability.js';
import { noAnswer, refusalText } from '../intent-words.js';
import { pointerFor, actCoach, placeCoach } from '../launcher-coach.js';
import { connection } from '../../net/connection.js';
import { t } from '../../render/player-text.js';
import { trainingNowOf } from '../training-now.js';
import { patchTowerBar } from './tower-bar.js';
import { dangerOf, depthNow } from '../../session/danger-sections.js';
import { HOTKEYS } from '../../data/hunt-hud.js';
import { keylessOn } from '../key-words.js';
import { levelOf } from '../../session/character-sections.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { tipOf } from '../../render/gloss.js';
import { tallyOf, heldOn, labelOf } from '../../session/tally-sections.js';
import { tallyTask } from '../../data/tally-tasks.js';
import { HUNT_GROUNDS } from '../../data/hunt-grounds.js';
import { taskKills } from '../hud-predict.js';
import { leaveNow } from '../return-report.js';
import { leaveOwnWordOf } from './party-leave.js';
import { ironHud, drawnHud } from './iron-door.js';
import { huntReportOf } from '../../session/report-sections.js';
import { depthFacts } from '../../hunt-view/hunt-report.js';
import { causeLine } from '../hunt-report.js';
import { HUNT_REPORT } from '../../data/hunt-report.js';
import { hudSheet } from './iron-hud-sheet.js';
import { bossOf } from './boss-bar.js';
import { partyMembershipOf } from '../../session/party-sections.js';

/* Leave hunt's key (keys-2: it stood up to 69 Tabs away): window-focus.js presses this button for it; its tip names it where there are keys. */
const LEAVE_KEY = HOTKEYS.find((h) => h.widget === 'hunt-topbar' && h.act === 'leave');

/* LEAVE ASKS TWICE, as Backspace does (a leave can't be taken back): the first press arms the button for this long, its words "Press again to leave". */
const SURE_MS = 20000;   // two players in a row lost it at 4 s, looking for what changed (playtest loops 3 and 4), and a slow one three times at 10 s (2026-12-29)
const SURE = new WeakMap();   // the button -> the timer that lets an unanswered first press go
const KEPT_FROM = 80;   // narrower (a phone's "Leave"), the question has no room in the button's own width

/* The pending leave's line, per CharacterSession.leaveCountdown phase (null: the press is still out). */
const LEAVING = Object.freeze({ asked: 'hud.leaving', now: 'hud.leaving_now', late: 'hud.leaving_late' });
/* NEVER A SILENT WAIT (phone playtest 2026-10-31: 20-33 s on "Leaving…" on bad signal): past a moment with no countdown
   the line says what it is waiting for, and says so when the connection is gone. */
const WAIT_WORDS_MS = 4000;
const LEAVE_WAIT = Object.freeze({ lost: 'hud.leaving_lost', slow: 'hud.leaving_slow' });
const LEAVE_SINCE = new WeakMap();   // the bar -> when its pending leave was first drawn (display only)
/** The pending leave's words (the Training window says the same while a Stop pends: windows/training.js). */
export function leavingLine(cd, waitedMs, state) {
  if (cd && cd.phase === 'counting') return t('hud.leaving_in', { s: cd.s });
  if (state === 'lost') return t(LEAVE_WAIT.lost);
  if (cd && cd.phase === 'late') return t(LEAVING.late);
  return t(waitedMs >= WAIT_WORDS_MS ? LEAVE_WAIT.slow : LEAVING[cd ? cd.phase : 'asked'] || LEAVING.asked);
}

/** Does the bar only point back at an ended hunt (no training)? On a phone it folds to its Summary press (hunt.css .is-last). Pure. */
export const lastHuntOnly = (h, train) => !train && !!h && !!h.ended;

/* ══ IRON · hud: THE PLACE BANNER (?ui=iron, src/render/ui-skin.js; prototype docs/design/ui-overhaul/P/ .sh-place). The same parts under the
   same classes, so the one patch below fills both: the place's name over one row of label and value facts (Risk, Depth and its ladder, the
   held task, Session), and the hunt's three presses in a compartment of their own. Display only: every value is the patch's, the server's. ══ */
function ironTopbar(hud) {
  const fact = (cls, key, val) => '<span class="ht-fact ' + cls + '"><span class="ht-k">' + t(key) + '</span>' + val + '</span>';
  return '<div class="ht-bar is-iron hi-piece" role="group" aria-label="' + t('hud.top_aria') + '">'
    + '<b class="ht-ground"><span class="ht-name"></span><span class="ht-wide ht-at"></span></b><div class="hi-slat ik-panel">'
    + '<div class="ht-facts">'
    + '<span class="ht-tower" role="timer" hidden><b class="ht-floor"></b><span class="ht-floor-left"></span></span>'
    + hud.depthHtml()
    + '<span class="ht-steps" role="img" hidden><span class="ht-pips"></span><b class="ht-end"></b></span>'
    + '<button type="button" class="ht-fact is-risk" data-hs-act="risk" title="' + t('party.open_hunts') + '"><span class="ht-k">' + t('hud.risk') + '</span><b class="ht-mark"></b></button>'
    + fact('is-fell', 'hud.ir_retreats', '<b class="ht-fell"></b>')
    + fact('is-clock', 'hud.ir_duration', '<b class="ht-clock"></b>')
    + '<span class="ht-wide ht-fee" hidden></span></div>'   // no held task here: under ?ui=iron tasks stand in the Tasks list only (owner 2026-12-22)
    + '<div class="ht-tools">'
    + '<button type="button" class="hh-tool is-link" data-hs-act="details" aria-label="' + t('hud.top_details_aria') + '"><span class="ht-det-word">' + t('hud.top_details_aria') + '</span><span class="ht-hunt-word" hidden></span></button>'
    + '<button type="button" class="hh-tool is-link" data-hs-act="summary">' + t('hud.ir_report') + '</button>' + hud.wayBackHtml()
    + '<button type="button" class="hh-tool is-link is-leave" data-hs-act="leave" aria-label="' + t('hud.top_leave_aria') + '"><span class="ht-leave-hunt">' + t('hud.top_leave_aria') + '</span>'
    + '<span class="ht-leave-own" hidden></span>'
    + '<span class="ht-leave-train" hidden>' + t('training.bar_stop') + ' ' + t('training.bar_stop_wide') + '</span><i class="ht-leave-q" aria-hidden="true">?</i><span class="ht-leaving" hidden></span></button></div>'   // the wait stands in the press's own place, and says it all: "Leaving in 5s", with no line under it (owner 2026-12-23)
    + '</div><span class="hh-intent-msg" role="status" aria-live="polite"></span></div>' + hud.targetHtml();
}

/** The Danger scale's live Risk and Depth as the banner's two facts: { risk, after, depth } ('' each off the scale), every figure the server's
    `danger` section, as depthMark reads it. Pure. */
export function ironMarks(cs, hunt) {
  const d = dangerOf(cs), p = d && d.playing && d.playing.hunt === hunt ? d.playing : null;
  const at = depthNow(p);
  return at ? { risk: t('hunts.stance_' + p.risk), after: p.from !== p.risk, depth: t('hud.depth_value', { depth: at.depth, of: at.of }), at: at.depth } : { risk: '', after: false, depth: '', at: 0 };
}
/** THE PARTY FELL BACK (critic 2026-12-21 P2-13: Depth went from 8 / 20 to 1 / 20 with nothing on screen saying why): this hunt's fall backs as
    the server's report counts them (1057-danger-falls.sql; the report keeps the last HUNT_REPORT.fallsMax, so that many reads "12+") and the
    Hunt Report's own cause line for the fact's tooltip; null with none, or off the Danger scale. Pure. */
export function fellOf(cs, hunt) {
  const d = dangerOf(cs), p = d && d.playing && d.playing.hunt === hunt ? d.playing : null;
  const f = p ? depthFacts(huntReportOf(cs), { hunt, risk: p.risk, step: p.step, from: p.from }) : null;
  if (!f || !f.n) return null;
  const crew = partyMembershipOf(cs);
  return { count: f.n >= HUNT_REPORT.fallsMax ? t('hud.fell_back_more', { n: f.n }) : String(f.n), why: causeLine(f, !!crew && crew.seats.length > 1) };
}
function patchIron(el, cs, h, train) {
  const m = !train && h && !h.ended ? ironMarks(cs, h.huntId) : ironMarks(null, null);
  const fell = !train && h && !h.ended ? fellOf(cs, h.huntId) : null, fb = el.querySelector('.ht-fell');
  text(fb, fell ? fell.count : '');
  attr(fb.parentElement, 'title', fell ? fell.why : null);
  const name = el.querySelector('.ht-name');
  cls(name.parentElement, 'is-long', name.textContent.length > 20);   // on a laptop it starts at the plate's left, clear of the gold (iron-hud.css, town review T169)
  const mark = el.querySelector('.ht-mark'), depth = el.querySelector('.ht-depth');
  text(mark, m.risk);
  attr(mark, 'title', m.after ? t('hud.risk_after') : null);
  cls(mark, 'is-after', m.after);
  text(depth, m.depth);
  drawnHud().glowDepth(depth.parentElement, cs, m.at ? h.sessionId : null, m.at);
  /* a Danger-scale ground's ladder counts the Depth, so its end ("20") is the Depth fact's own; a Level-ended ground keeps "Ends at Level 5" */
  const s = !train && h && !h.ended ? groundSteps(cs, h.huntId) : null;
  cls(el.querySelector('.ht-steps'), 'is-depth', !!s && !(HUNT_GROUNDS[h.huntId] && Number.isInteger(HUNT_GROUNDS[h.huntId].endsAtLevel)));
}

/** The skeleton (built once). */
export function renderHuntTopbar(ctx) {
  const hud = ironHud(ctx && ctx.doc);
  if (hud) { hudSheet(ctx.doc); return ironTopbar(hud); }
  return '<div class="ht-bar" role="group" aria-label="' + t('hud.top_aria') + '">'
    /* A TRAINING SESSION (../training-now.js; lane/a-training-display) says what it does and where ("Training Melee", and on a wide bar
       "at the Training Yard"), its time left and the hour's fee, every figure the server's; Hunt analyzer reads Details and Leave hunt
       Stop training. */
    /* THE BURNING TOWER: the floor standing and its time left (./tower-bar.js), quiet off the Tower. It is the place's state, as a hunt's
       Risk and depth are, so it stands beside the name, and on a phone on the line under it (QA phone pass 2026-12-11 at 667x375: beside
       the clock "Floor 16" and "3:00 left" each broke onto two lines and the name kept "THE …") */
    + '<b class="ht-ground"><span class="ht-name"></span><span class="ht-mark" title="' + esc(tipOf('depth')) + '"></span>'
    + '<span class="ht-tower" role="timer" hidden><b class="ht-floor"></b><span class="ht-floor-left"></span></span><span class="ht-wide ht-at"></span></b>'
    /* THE FIRST MINUTE (lane/first-minute): the held task on this ground in one line, and the ground's steps to its end as pips, then the clock */
    + '<span class="ht-task" hidden></span><span class="ht-steps" role="img" hidden><span class="ht-pips"></span><b class="ht-end"></b></span>'
    + '<span class="ht-clock" title="' + t('hud.top_clock') + '"></span>'
    + '<span class="ht-wide ht-fee" hidden></span>'
    /* The phone's bar has the width beside the Party panel only: "Analyzer" and "Leave" there (hunt.css .ht-wide). */
    + '<button type="button" class="hh-tool" data-hs-act="details" aria-label="' + t('hud.top_details_aria') + '"><span class="ht-wide ht-hunt-word">' + t('hud.top_hunt_word') + ' </span><span class="ht-det-word">' + t('hud.top_details_word') + '</span></button>'
    + '<button type="button" class="hh-tool" data-hs-act="summary">' + t('hud.top_summary') + '</button>'
    + '<span class="ht-leaving" role="timer" hidden></span>'
    + '<button type="button" class="hh-tool is-leave" data-hs-act="leave" aria-label="' + t('hud.top_leave_aria') + '"><span class="ht-leave-hunt">' + t('hud.top_leave_word') + '<span class="ht-wide"> ' + t('hud.top_leave_wide') + '</span></span>'
    /* in a party of this account's heroes alone the press leaves with them all, and says so */
    + '<span class="ht-leave-own" hidden></span>'
    + '<span class="ht-leave-sure" hidden>' + t('hud.leave_again') + '</span>'
    + '<span class="ht-leave-train" hidden>' + t('training.bar_stop') + '<span class="ht-wide"> ' + t('training.bar_stop_wide') + '</span></span></button>'
    + '<span class="hh-intent-msg" role="status" aria-live="polite"></span></div>'
    /* The phone's one line under the bar while a leave counts down (hunt.css): what the wait is for. */
    + '<p class="ht-why" hidden>' + t('hud.leave_why') + '</p>';
}

renderHuntTopbar.patch = function patchHuntTopbar(el, ctx) {
  /* (A freshly ended hunt opens its summary from the shell, src/shell/shell.js followSummary: this bar leaves town
     with the hunt.) */
  const h = huntOf(ctx.character);
  const a = analyzerOf(ctx.character);
  const ground = h && h.huntId && HUNT_INDEX[h.huntId];
  /* Over, the hero stands in town: the plaque names the hunt as the LAST one, never as where the hero is (core-loop
     play 2026-10-30: Corliss in Havora read "Wickstead · Summary"). */
  const gname = ground ? ground.name : h ? t('hud.hunting') : '';
  /* the Risk and the depth this hunt stands at on the Danger scale: "The Muster Barrows (Steady, Depth 1 of 20)" */
  const marks = [h && !h.ended ? depthMark(ctx.character, h.huntId) : ''].filter(Boolean);
  const now = serverNowOf(ctx.character);
  const train = trainingNowOf(ctx.character, now);
  cls(el.querySelector('.ht-bar'), 'is-last', lastHuntOnly(h, train));
  text(el.querySelector('.ht-name'), train ? train.doing : h && h.ended && ground ? t('hud.last_hunt', { ground: gname }) : gname);
  /* ...in the body face beside the name, never in the name's Cinzel capitals (R7 art pass: "THE MUSTER BARROWS (STEADY, DEPTH 1 OF 20)"
     read as one shouted title; ART_DIRECTION section 10, Cinzel is for names, never numbers) */
  const iron = ironHud(ctx.doc);
  if (iron) { patchIron(el, ctx.character, h, train); iron.patchWayBack(el, ctx); iron.patchTarget(el, ctx, !!train || !!bossOf(ctx.character, h)); }
  else text(el.querySelector('.ht-mark'), !train && h && !h.ended && marks.length ? ' ' + marks.join(', ') : '');
  text(el.querySelector('.ht-at'), train ? ' ' + train.at : '');
  const ms = sessionClockMs(a, now);
  const left = !!train && train.leftMs !== null;
  const clk = el.querySelector('.ht-clock');
  if (iron) text(clk.previousElementSibling, t(left ? 'work.ir_left' : 'hud.ir_duration'));
  text(clk, left ? (iron ? timeLeft(train.leftMs) : t('training.bar_left', { time: clock(train.leftMs) })) : ms === null ? '' : iron ? lengthWords(ms) : clock(ms));
  attr(clk, 'title', left ? t('training.bar_left_title') : t(iron ? 'hud.ir_duration' : 'hud.top_clock'));
  const fee = el.querySelector('.ht-fee');
  text(fee, train && train.feeH !== null ? t('training.bar_fee', { gold: whole(train.feeH) }) : '');
  prop(fee, 'hidden', !(train && train.feeH !== null));
  prop(el.querySelector('.ht-hunt-word'), 'hidden', !!train);
  text(el.querySelector('.ht-det-word'), t(train ? 'training.bar_details' : iron ? 'hud.top_details_aria' : 'hud.top_details_word'));
  patchTowerBar(el.querySelector('.ht-tower'), ctx.character, h);
  patchSteps(el, ctx.character, train || !h || h.ended ? null : h.huntId);
  /* "No connection, nothing sent" is over once the server answers again (audit 2026-12-18: it stood on the bar for good) */
  const msg = el.querySelector('.hh-intent-msg');
  if (msg.hasAttribute('data-lost') && connection.state() !== 'lost') { attr(msg, 'data-lost', null); text(msg, ''); }
  const leave = el.querySelector('.is-leave');
  const sure = leave.hasAttribute('data-sure') && (!train || !!iron);
  const own = train ? null : leaveOwnWordOf(ctx.account, ctx.character);
  /* ?ui=iron: a "?" lights after the words, so who leaves stays said and the plate keeps its width under the pointer (iron-hud.css) */
  const ask = leave.querySelector('.ht-leave-sure'), swap = sure && !!ask;
  /* the question stands in the button's own width, so the second tap lands where the first did: the bar grew under a tablet's finger and the tap opened the Report (2026-12-29) */
  if (swap !== leave.hasAttribute('data-kept')) { const w = swap ? leave.offsetWidth : 0; leave.style.width = w >= KEPT_FROM ? w + 'px' : ''; attr(leave, 'data-kept', swap ? (w >= KEPT_FROM ? 'on' : 'no') : null); }
  prop(leave.querySelector('.ht-leave-hunt'), 'hidden', !!train || swap || !!own);
  text(leave.querySelector('.ht-leave-own'), own || '');
  prop(leave.querySelector('.ht-leave-own'), 'hidden', !own || swap);
  if (ask) prop(ask, 'hidden', !sure);
  prop(leave.querySelector('.ht-leave-train'), 'hidden', !train);
  /* ...and the line under the plate says what the next press does: the "?" alone read as nothing at all (the third party audit, 2026-12-27) */
  if (iron) { const again = t('hud.leave_again'); if (sure && !train) { if (!msg.textContent) text(msg, again); } else if (msg.textContent === again) text(msg, ''); }
  /* LEAVING (the leave pends until the server's leave_at, 2026-10-31-live-horizon.sql): from the press
     until the hunt is over the button is off, and the line beside it says how long is left, counted
     to the SERVER's leave_at on the server's clock (CharacterSession.leaveCountdown), never a device
     guess. The leave's own answer starts it; a reload reads the same leave_at from the envelope. */
  const over = !h || h.ended;
  const asked = leave.hasAttribute('data-pending');
  const cd = over ? null : ctx.character.leaveCountdown(typeof ctx.passNow === 'function' ? ctx.passNow() : undefined);
  const leaving = asked || cd !== null, going = iron && leaving && !over;
  /* ?ui=iron: the line stands in the plate itself, at the plate's own width (it read Leave Hunt, gray, beside "Leaving in 5s") */
  if (iron && going !== !!leave.style.minWidth) leave.style.minWidth = going ? leave.offsetWidth + 'px' : '';
  if (going) for (const w of leave.querySelectorAll('span:not(.ht-leaving)')) prop(w, 'hidden', true);
  if (iron) prop(leave.querySelector('.ht-leave-q'), 'hidden', going);
  const says = train ? t('training.bar_stop') + ' ' + t('training.bar_stop_wide') + (sure ? '?' : '') : sure ? t('hud.leave_again') : own || t('hud.top_leave_aria'), keyed = !keylessOn(ctx);
  attr(leave, 'aria-label', going ? null : says);
  attr(leave, 'title', going ? null : keyed ? says + ' (' + LEAVE_KEY.key + ')' : null);
  attr(leave, 'aria-keyshortcuts', keyed ? LEAVE_KEY.code : null);
  const line = el.querySelector('.ht-leaving');
  /* The wait is timed from the last moment the line had a countdown to show. */
  if (!leaving || over) LEAVE_SINCE.delete(el);
  else if (!LEAVE_SINCE.has(el) || (cd && cd.phase === 'counting')) LEAVE_SINCE.set(el, ctx.now());
  text(line, leaving && !over ? leavingLine(cd, ctx.now() - LEAVE_SINCE.get(el), connection.state()) : '');
  prop(line, 'hidden', !leaving || over);
  const why = el.querySelector('.ht-why');
  if (why) prop(why, 'hidden', over || !!train || !cd || cd.phase !== 'counting');   // a training stops at the press: no hunt goes on
  attr(leave, 'data-leaving', leaving);
  prop(leave, 'disabled', over || leaving);
  /* A hunt that is over (the hero is back in town) keeps only the way back to its summary (Tyler 10-19):
     no Leave hunt, no Hunt analyzer, no clock. Follows the server's hunt section, replaced each envelope. */
  prop(leave, 'hidden', over && !leave.hasAttribute('data-pending'));
  const details = el.querySelector('[data-hs-act="details"]');
  attr(details, 'aria-label', t(train ? 'training.bar_details' : 'hud.top_details_aria'));
  /* ?ui=iron: the Analyzer made small still shows its headline, so its press is here only while the HUD layout hides it */
  prop(details, 'hidden', over || (iron && ctx.hud.layoutOf('analyzer').visible));
  attr(details, 'aria-pressed', String(analyzerOpen(ctx)));
  prop(el.querySelector('.ht-clock'), 'hidden', over);
  /* The tutorial card hangs UNDER this bar while a hunt is open (the launcher's would cover Leave hunt). */
  /* Nothing while the leave runs: "Cash in, leave the hunt" popped up during its countdown (the panel 2026-10-31). */
  const html = leaving && !over ? '' : pointerFor(ctx, !over);
  /* ...nor over a boss room's fight (a call or a hall): the card hung across his boss bar (played 2026-11-05). */
  placeCoach(el, roomOfHunt(h && h.huntId) && !over ? '' : html);
};

/** THE DANGER SCALE'S LIVE DEPTH (danger-sections.js): the Risk the hunt stands at now and its depth on the ground's band, every figure the
    server's `danger` section ("Steady, Depth 7 of 20"), never the raw step; '' off the scale. */
export function depthMark(cs, hunt) {
  const d = dangerOf(cs), p = d && d.playing && d.playing.hunt === hunt ? d.playing : null;
  const at = depthNow(p);
  /* a death settles the Risk for this hunt only (`from` the one picked): the bar says so */
  return at ? t(p.from === p.risk ? 'hud.depth_now' : 'hud.depth_after', { stance: t('hunts.stance_' + p.risk), depth: at.depth, of: at.of }) : '';
}

/** THE HELD TASK ON THIS GROUND, one line ('Giant Rats 3 of 15'), or '' with none held here: the server's count (tally section) plus its monster's
    kills on screen since that save (hud-predict.js; it stood still 90 s beside a Kills line that rose), one short of done until the server says done. */
export function taskLine(cs, hunt) {
  const on = heldOn(tallyOf(cs), hunt), x = on.find((r) => !r.done) || on[0];
  if (!x || !tallyTask(x.task)) return '';
  const label = labelOf(x.task);
  return x.done ? t('hud.task_done', { label }) : t('hud.task_line', { label, n: taskKills(cs, x), of: x.target });
}

/**
 * THE GROUND'S STEPS TO ITS END (lane/first-minute): { pips, on, end, words } or null. A ground that ends at a Level (hunt-grounds.js
 * endsAtLevel: the Mill Cellar's Level 5) steps by Levels, from the server's Level and its progress; a Danger-scale ground steps by
 * Depth (depthMark's server step). `on` is how many pips are full, a fraction for the one filling. Display only. Pure.
 */
export function groundSteps(cs, hunt) {
  if (!hunt) return null;
  const g = HUNT_GROUNDS[hunt], ends = g && Number.isInteger(g.endsAtLevel) ? g.endsAtLevel : null;
  if (ends) {
    const lv = levelOf(cs);
    /* past its end (a hero hunting on at the Level, a party's higher seat) there is no line left to show */
    if (!lv || lv.level >= ends) return null;
    const pips = ends - 1, on = Math.max(0, Math.min(pips, lv.level - 1 + (lv.level < ends ? lv.into / lv.need : 0)));
    return { pips, on, end: t('hud.steps_level', { n: ends }), words: t('hud.steps_level_aria', { n: ends, at: lv.level }) };
  }
  const d = dangerOf(cs), p = d && d.playing && d.playing.hunt === hunt ? d.playing : null;
  const at = depthNow(p);
  if (!at) return null;
  return { pips: at.of, on: at.depth, end: String(at.of), words: t('hud.steps_depth_aria', { depth: at.depth, of: at.of }) };
}

function patchSteps(el, cs, hunt) {
  const task = el.querySelector('.ht-task'), steps = el.querySelector('.ht-steps');
  if (task) {
    const line = taskLine(cs, hunt);
    text(task, line);
    prop(task, 'hidden', !line);
  }
  const s = groundSteps(cs, hunt);
  prop(steps, 'hidden', !s);
  if (!s) return;
  attr(steps, 'aria-label', s.words);
  attr(steps, 'title', s.words);
  text(steps.querySelector('.ht-end'), s.end);
  const box = steps.querySelector('.ht-pips');
  const sig = s.pips + ':' + Math.round(s.on * 20);
  if (box.getAttribute('data-sig') === sig) return;
  attr(box, 'data-sig', sig);
  box.textContent = '';
  for (let i = 0; i < s.pips; i++) {
    const fill = Math.max(0, Math.min(1, s.on - i)), pip = box.ownerDocument.createElement('i');
    pip.className = fill >= 1 ? 'ht-pip is-on' : 'ht-pip';
    if (fill > 0 && fill < 1) { const b = pip.appendChild(box.ownerDocument.createElement('b')); b.style.width = Math.round(fill * 100) + '%'; }
    box.appendChild(pip);
  }
}

/** Hunt analyzer is pressed while the analyzer shows open: shown, and not folded to its title. */
function analyzerOpen(ctx) {
  return !!ctx.hud && ctx.hud.isShown('analyzer') && !ctx.hud.layoutOf('analyzer').folded;
}

renderHuntTopbar.act = async function actHuntTopbar(ctx, el, action, ev, btn) {
  if (actCoach(ctx, el, action, ev)) return;
  if (ev.type !== 'click') return;
  if (action === 'summary') { ctx.show('hunt-summary'); return; }
  if (action === 'depth') { drawnHud().openDepthGuide(ctx); return; }
  /* Risk is changed on this ground's page (2026-12-24: beside Depth, a press, it answered none) */
  if (action === 'risk') { ctx.show('hunts'); return; }
  if (action === 'way-back') { drawnHud().actWayBack(ctx, el, () => renderHuntTopbar.patch(el, ctx)); return; }
  /* A TOGGLE (QA phone playtest 10-24: one press showed the analyzer over the bar for good): shows it, or hides it.
     A folded analyzer (it starts so below --hud-fold-below) opens on the press: hiding its title would read as nothing happening. */
  if (action === 'details') {
    const hud = ctx.hud;
    if (analyzerOpen(ctx)) { hud.setVisible('analyzer', false); return; }
    /* a phone's sheet covers where it stands: the press answers on screen (QA pass 13) */
    if (ctx.isPhone()) for (const id of ctx.wm.openIds()) if (!(ctx.wm.row(id) || {}).home) ctx.wm.close(id);
    if (!hud.isShown('analyzer')) hud.setVisible('analyzer', true);
    if (hud.layoutOf('analyzer').folded) hud.setFolded('analyzer', false);
    return;
  }
  if (action !== 'leave' || btn.hasAttribute('data-pending') || btn.hasAttribute('data-leaving')) return;
  clearTimeout(SURE.get(btn));
  const asked = btn.hasAttribute('data-sure');
  const train = trainingNowOf(ctx.character, serverNowOf(ctx.character));   // a trainee is on no hunt, and is told so
  /* its Stop takes one press today; ?ui=iron asks as Leave Hunt does, for the hour paid ahead is not given back (town review 2026-12-23) */
  attr(btn, 'data-sure', null);
  /* Training stops at the first press; ?ui=iron asks there too when an hour is paid for, since it is not refunded (review T113's note, 2026-12-23) */
  if (!asked && (!train || (ironHud(ctx.doc) && train.feeH > 0))) {
    attr(btn, 'data-sure', true);
    SURE.set(btn, setTimeout(() => { attr(btn, 'data-sure', null); renderHuntTopbar.patch(el, ctx); }, SURE_MS));
    renderHuntTopbar.patch(el, ctx);
    return;
  }
  track('leave_hunt_clicked');
  attr(btn, 'data-pending', true);
  renderHuntTopbar.patch(el, ctx);
  const r = await leaveNow(ctx);
  attr(btn, 'data-pending', null);
  attr(el.querySelector('.hh-intent-msg'), 'data-lost', !r.ok && connection.state() === 'lost' ? true : null);
  text(el.querySelector('.hh-intent-msg'), r.ok ? '' : noAnswer(r) || train ? refusalText(r) : t('hud.leave_failed', { why: refusalText(r) }));
  renderHuntTopbar.patch(el, ctx);
};
