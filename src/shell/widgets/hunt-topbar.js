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
import { clock, whole } from '../../render/format.js';
import { track } from '../../net/observability.js';
import { noAnswer, refusalText } from '../intent-words.js';
import { pointerFor, actCoach, placeCoach } from '../launcher-coach.js';
import { connection } from '../../net/connection.js';
import { t } from '../../render/player-text.js';
import { trainingNowOf } from '../training-now.js';
import { patchTowerBar } from './tower-bar.js';
import { dangerOf, depthOf } from '../../session/danger-sections.js';
import { depthAt } from '../../core/bands.js';
import { RISKS, DANGER_GROUNDS } from '../../data/danger.js';
import { HOTKEYS } from '../../data/hunt-hud.js';
import { keylessOn } from '../key-words.js';
import { levelOf } from '../../session/character-sections.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { tipOf } from '../../render/gloss.js';
import { tallyOf } from '../../session/tally-sections.js';
import { tallyTask } from '../../data/tally-tasks.js';
import { HUNT_GROUNDS } from '../../data/hunt-grounds.js';
import { huntGains } from '../hud-predict.js';
import { ownPartyOut, leaveOwnParty } from '../../session/party-home.js';
import { leaveOwnWord } from './party-leave.js';

/* Leave hunt's key (keys-2: it stood up to 69 Tabs away): window-focus.js presses this button for it; its tip names it where there are keys. */
const LEAVE_KEY = HOTKEYS.find((h) => h.widget === 'hunt-topbar' && h.act === 'leave');

/* LEAVE ASKS TWICE, as Backspace does (a leave can't be taken back): the first press arms the button for this long, its words "Press again to leave". */
const SURE_MS = 10000;   // two blind players in a row lost it at 4 s, looking for what changed (playtest loops 3 and 4)
const SURE = new WeakMap();   // the button -> the timer that lets an unanswered first press go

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

/** The skeleton (built once). */
export function renderHuntTopbar() {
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
  const why = !train && h && !h.ended ? depthWhy(ctx.character, h.huntId) : null;
  text(el.querySelector('.ht-mark'), !train && h && !h.ended && marks.length ? ' ' + marks.join(', ') + (why && why.word ? ' · ' + why.word : '') : '');
  attr(el.querySelector('.ht-mark'), 'title', why ? tipOf('depth') + ' ' + why.line : tipOf('depth'));
  text(el.querySelector('.ht-at'), train ? ' ' + train.at : '');
  const ms = sessionClockMs(a, now);
  const left = !!train && train.leftMs !== null;
  const clk = el.querySelector('.ht-clock');
  text(clk, left ? t('training.bar_left', { time: clock(train.leftMs) }) : ms === null ? '' : clock(ms));
  attr(clk, 'title', left ? t('training.bar_left_title') : t('hud.top_clock'));
  const fee = el.querySelector('.ht-fee');
  text(fee, train && train.feeH !== null ? t('training.bar_fee', { gold: whole(train.feeH) }) : '');
  prop(fee, 'hidden', !(train && train.feeH !== null));
  prop(el.querySelector('.ht-hunt-word'), 'hidden', !!train);
  text(el.querySelector('.ht-det-word'), t(train ? 'training.bar_details' : 'hud.top_details_word'));
  patchTowerBar(el.querySelector('.ht-tower'), ctx.character, h);
  patchSteps(el, ctx.character, train || !h || h.ended ? null : h.huntId);
  /* "No connection, nothing sent" is over once the server answers again (audit 2026-12-18: it stood on the bar for good) */
  const msg = el.querySelector('.hh-intent-msg');
  if (msg.hasAttribute('data-lost') && connection.state() !== 'lost') { attr(msg, 'data-lost', null); text(msg, ''); }
  const leave = el.querySelector('.is-leave');
  const sure = leave.hasAttribute('data-sure') && !train;
  const own = train ? null : leaveOwnWord(ownPartyOut(ctx.account, ctx.character).length);
  prop(leave.querySelector('.ht-leave-hunt'), 'hidden', !!train || sure || !!own);
  text(leave.querySelector('.ht-leave-own'), own || '');
  prop(leave.querySelector('.ht-leave-own'), 'hidden', !own || sure);
  prop(leave.querySelector('.ht-leave-sure'), 'hidden', !sure);
  prop(leave.querySelector('.ht-leave-train'), 'hidden', !train);
  const says = train ? t('training.bar_stop') + ' ' + t('training.bar_stop_wide') : sure ? t('hud.leave_again') : own || t('hud.top_leave_aria'), keyed = !keylessOn(ctx);
  attr(leave, 'aria-label', says);
  attr(leave, 'title', keyed ? says + ' (' + LEAVE_KEY.key + ')' : null);
  attr(leave, 'aria-keyshortcuts', keyed ? LEAVE_KEY.code : null);
  /* LEAVING (the leave pends until the server's leave_at, 2026-10-31-live-horizon.sql): from the press
     until the hunt is over the button is off, and the line beside it says how long is left, counted
     to the SERVER's leave_at on the server's clock (CharacterSession.leaveCountdown), never a device
     guess. The leave's own answer starts it; a reload reads the same leave_at from the envelope. */
  const over = !h || h.ended;
  const asked = leave.hasAttribute('data-pending');
  const cd = over ? null : ctx.character.leaveCountdown(typeof ctx.passNow === 'function' ? ctx.passNow() : undefined);
  const leaving = asked || cd !== null;
  const line = el.querySelector('.ht-leaving');
  /* The wait is timed from the last moment the line had a countdown to show. */
  if (!leaving || over) LEAVE_SINCE.delete(el);
  else if (!LEAVE_SINCE.has(el) || (cd && cd.phase === 'counting')) LEAVE_SINCE.set(el, ctx.now());
  text(line, leaving && !over ? leavingLine(cd, ctx.now() - LEAVE_SINCE.get(el), connection.state()) : '');
  prop(line, 'hidden', !leaving || over);
  prop(el.querySelector('.ht-why'), 'hidden', over || !cd || cd.phase !== 'counting');
  attr(leave, 'data-leaving', leaving);
  prop(leave, 'disabled', over || leaving);
  /* A hunt that is over (the hero is back in town) keeps only the way back to its summary (Tyler 10-19):
     no Leave hunt, no Hunt analyzer, no clock. Follows the server's hunt section, replaced each envelope. */
  prop(leave, 'hidden', over && !leave.hasAttribute('data-pending'));
  const details = el.querySelector('[data-hs-act="details"]');
  attr(details, 'aria-label', t(train ? 'training.bar_details' : 'hud.top_details_aria'));
  prop(details, 'hidden', over);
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
  const at = p ? depthOf(hunt, p.step) : null;
  /* a death settles the Risk for this hunt only (`from` the one picked): the bar says so */
  return at ? t(p.from === p.risk ? 'hud.depth_now' : 'hud.depth_after', { stance: t('hunts.stance_' + p.risk), depth: at.depth, of: at.of }) : '';
}

/** WHY DEPTH HOLDS (playtests 2026-12-20: parties sat at Depth 1 for 7 to 13 minutes and the screen never said why): { word, line } or null
    off the scale. After a fall back the party steadies for the server's `cool` fights first (danger.js pullEnds), the one time the bar says a
    word; else the line says what moves it (two fights in a row with nobody under the Risk's clean line, RISKS cleanPm) and how far this
    Depth is climbed, from the server's step over the Depth's own steps (bands.js depthAt). Display only. */
export function depthWhy(cs, hunt) {
  const d = dangerOf(cs), p = d && d.playing && d.playing.hunt === hunt ? d.playing : null;
  const at = p ? depthOf(hunt, p.step) : null;
  if (!at) return null;
  if (p.cool > 0) return { word: t('hud.depth_steady'), line: t('hud.depth_why_cool', { count: p.cool, n: whole(p.cool) }) };
  if (at.depth >= at.of) return { word: '', line: t('hud.depth_why_top') };
  /* the Depth's own steps, found by halving (depthAt climbs with the step): its first, and its last under the next Depth's first */
  const first = (want, a, b) => { while (a < b) { const m = Math.floor((a + b) / 2); if ((depthAt(hunt, m) || 0) >= want) b = m; else a = m + 1; } return a; };
  const top = Math.max(p.step + 1, (DANGER_GROUNDS[hunt] && DANGER_GROUNDS[hunt].topStep) || p.step + 1);
  const lo = first(at.depth, 0, p.step), hi = first(at.depth + 1, p.step, top) - 1;
  const pct = Math.floor((100 * (p.step - lo)) / (hi - lo + 1));
  const rule = RISKS[p.risk] || RISKS[p.from];
  return { word: '', line: t('hud.depth_why', { pct: rule ? rule.cleanPm / 10 : 50, done: pct, next: at.depth + 1 }) };
}

/** THE HELD TASK ON THIS GROUND, one line ('Giant Rats 3 of 15'), or '' with none held here: the server's count (tally section) plus its monster's
    kills on screen since that save (hud-predict.js; it stood still 90 s beside a Kills line that rose), one short of done until the server says done. */
export function taskLine(cs, hunt) {
  const tl = hunt ? tallyOf(cs) : null;
  const x = tl ? tl.held.find((r) => r.hunt === hunt && !r.done) || tl.held.find((r) => r.hunt === hunt) : null;
  const row = x ? tallyTask(x.task) : null;
  if (!x || !row) return '';
  const since = x.done ? 0 : huntGains(cs)?.kinds[row.monster] || 0;
  return x.done ? t('hud.task_done', { label: row.label }) : t('hud.task_line', { label: row.label, n: Math.max(x.kills, Math.min(x.target - 1, x.kills + since)), of: x.target });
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
  const at = p ? depthOf(hunt, p.step) : null;
  if (!at) return null;
  return { pips: at.of, on: at.depth, end: String(at.of), words: t('hud.steps_depth_aria', { depth: at.depth, of: at.of }) };
}

function patchSteps(el, cs, hunt) {
  const task = el.querySelector('.ht-task'), steps = el.querySelector('.ht-steps');
  const line = taskLine(cs, hunt);
  text(task, line);
  prop(task, 'hidden', !line);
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
    if (fill >= 1) pip.className = 'is-on';
    else if (fill > 0) { const b = pip.appendChild(box.ownerDocument.createElement('b')); b.style.width = Math.round(fill * 100) + '%'; }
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
  attr(btn, 'data-sure', null);
  if (!asked && !trainingNowOf(ctx.character, serverNowOf(ctx.character))) {
    attr(btn, 'data-sure', true);
    SURE.set(btn, setTimeout(() => { attr(btn, 'data-sure', null); renderHuntTopbar.patch(el, ctx); }, SURE_MS));
    renderHuntTopbar.patch(el, ctx);
    return;
  }
  track('leave_hunt_clicked');
  attr(btn, 'data-pending', true);
  renderHuntTopbar.patch(el, ctx);
  const r = ownPartyOut(ctx.account, ctx.character).length > 1 ? await leaveOwnParty(ctx.account, ctx.character) : await ctx.character.leaveHunt();
  attr(btn, 'data-pending', null);
  attr(el.querySelector('.hh-intent-msg'), 'data-lost', !r.ok && connection.state() === 'lost' ? true : null);
  text(el.querySelector('.hh-intent-msg'), r.ok ? '' : noAnswer(r) ? refusalText(r) : t('hud.leave_failed', { why: refusalText(r) }));
  renderHuntTopbar.patch(el, ctx);
};
