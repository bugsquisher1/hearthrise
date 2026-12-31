// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-summary-iron.js — THE HUNT REPORT UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; UI overhaul lane 3).
//
// The end card (./hunt-summary.js) keeps every row, press and rule it has; under the switch this module adds what the prototype draws
// and today's card lacks:
//   THE REPORT   its header, its left column and its foot (./report-side.js) and the stage at the right (./report-stage.js): the unopened
//                Rares under their seals and the heroes, each with this hunt's results or what the opened Rare changes on it.
//   THE RESULT   the three figures in genre words with their unit, their owner and their period (independent review B6: "every value
//                names owner, period and unit"): Experience in XP with XP/h, Gold Kept with its coins and supplies as two rows, Kills with
//                the Duration; a head over them names whose they are.
// With the switch off nothing here runs and the card is today's. Display only: every number is the stored summary's (the server's).
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop, attr, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { goldKeptOf, huntAgainOf } from '../../hunt-view/summary-model.js';
import { spanWords } from '../after-hunt.js';
import { ownPartyOf } from '../carry-on.js';
import { plannedHunt } from '../go-ask.js';
import { serverNowOf, staminaOf } from '../../session/hunt-sections.js';
import { unopenedOf } from '../../session/piece-sections.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';
import { roomFor } from '../window-fit.js';
import { kindOf } from './report-kind.js';
export { kindOf };
import '../../data/text/late/early.js';

export const ironOn = (ctx) => !!ctx && uiIron(ctx.doc);
/** THE REPORT KEEPS NO TOWN TASKS (owner 2026-12-22): they stand in the Tasks list (../widgets/iron-tasks.js), and here only the way on leads the
    foot, never a chore. `town` as the switch leaves it, and `list`, the rows the card draws. */
export function ironTown(ctx, town) {
  if (!ironOn(ctx)) return Object.assign({ list: town.steps }, town);
  /* EVERY HERO IS ABOVE THE GROUND'S LEVELS: the next one leads the foot, and Hunt Again stands beside it (outside audit 2026-12-25: a party
     back from its first night at Level 16 was led into the Sewer, Levels 5 to 9, again, the next ground hidden behind its unopened Rares) */
  const past = town.primary !== 'party' && town.steps.some((s) => s.id === 'ground' && !s.done && s.past);
  return { waits: town.waits === true, steps: town.steps, list: [], primary: past || town.primary === 'ground' ? 'ground' : town.primary === 'party' ? 'party' : 'again', beside: past && town.primary !== 'ground' };
}

/* a party that left its hunt lands in town a hero at a time, up to a flush apart */
const COMING_MS = 40000;
/* a Stamina bar under this reads 0m */
const SPENT_MS = 60000;
const partyComing = (ctx, cs, cur, route) => !!cur && cur.reason === 'left' && !!route && route.how === 'enter' && (serverNowOf(cs) ?? Date.now()) - cur.at < COMING_MS && !!ownPartyOf(ctx, cs);
/** WHY HUNT AGAIN WAITS under the switch, '' when it goes: the player left the hunt and the rest of its own party is not in town yet (the press read
    "Rejoin" for those seconds, then "Hunt again, all four (Steady)", and every button moved: review 2026-12-23 H26), or nobody going has Stamina. */
export function againWait(ctx, cs, cur, route, own) {
  if (!ironOn(ctx)) return '';
  if (!own && partyComing(ctx, cs, cur, route)) return t('summary.rp_coming');
  const going = own ? ctx.account.characters().filter((o) => own.includes(o.slot)) : [cs];
  return going.every((o) => { const s = staminaOf(o); return !!s && s.msLeft <= 0 && s.shownMs < SPENT_MS; }) ? t('summary.rp_tired') : '';
}
/** What Hunt Again sends: the hunt told, or, under the switch, the ground set as the next hunt (../go-ask.js plannedHunt).
    @returns {{ hunt: string, bag: any, preset: number, hours: number, next?: string } | null} */
export function againOf(ctx, cs, cur) {
  const args = huntAgainOf(cur), next = args && ironOn(ctx) ? plannedHunt(cs, ctx.peers(), cur) : null;
  return next ? Object.assign({}, args, { hunt: next, next }) : args;
}
/** Hunt Again keeps one name under the switch, whoever goes (`next`: a planned ground, so "Start Next Hunt"); the Risk it plays stands in the foot (./report-foot.js). `words`: today's name for it. */
export const againName = (ctx, cs, cur, route, own, words, next = null) => (next ? t('summary.rp_start_next') : ironOn(ctx) && (own || words === t('controls.hunt_again') || partyComing(ctx, cs, cur, route)) ? t('summary.rp_again') : words);

/* the stage is only the new interface's: its code comes behind the town with the report's own (../body-loader.js `iron`). It came with the first report,
   which stood black on "Loading…" for seconds after the first Leave Hunt (final review 2026-12-23 B6). */
const STAGE = bodyLoader(new URL('./report-stage.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../styles/report.css', import.meta.url).href + new URL(import.meta.url).search, 'report'), true);

/** Hunt History's rows: every hunt but the one on show, under the switch one row a hunt (./report-cards.js historyOf). */
export const pastOf = (ctx, list, cur) => (ironOn(ctx) && STAGE.body ? STAGE.body.historyOf(ctx, list, cur) : list.filter((s) => s !== cur));

/**
 * THE FIGURES IN THE GENRE'S WORDS (pure): the same three the card leads with (./hunt-summary.js resultOf), each with its unit, Gold Kept's
 * coins and supplies as two parts (the block stacks them, ../result-block.js subParts) and the time as Duration. `r` is resultOf(cur).
 */
export function ironResultOf(r, cur) {
  const kept = goldKeptOf(cur);
  const figs = r.figs.filter(Boolean).map((f) => {
    if (f.key === 'xp') return { key: 'xp', label: t('summary.ir_fig_xp'), value: t('summary.ir_xp', { amount: f.value }),
      sub: Number.isFinite(cur.xpH) && cur.xpH > 0 ? t('summary.ir_xp_h', { amount: whole(cur.xpH) }) : '' };
    if (f.key === 'gold') return { key: 'gold', label: kept ? t('summary.ir_fig_gold') : f.label, value: f.value,
      sub: kept ? [t('summary.ir_coins', { gold: gold(kept.coins) }), kept.spent > 0 ? t('summary.ir_supplies', { gold: gold(kept.spent) }) : ''].filter(Boolean).join(', ') : '' };
    if (f.key === 'kills') return { key: 'kills', label: f.label, value: f.value, sub: '' };
    return f;
  });
  return Object.assign({}, r, { level: null, ups: r.ups, figs });
}

/* THE TWO COLUMNS, made once: the card's own blocks on the left, the stage on the right, the presses under both. The blocks are the card's
   nodes moved, never copies, so every row and press it had is where its own code finds it. */
function columns(root, ctx) {
  let cols = root.querySelector('.rr-cols');
  if (cols) return cols;
  const card = root.querySelector('.hsum-card'), foot = card.querySelector('.hsum-foot'), left = element(ctx.doc, '<section class="rr-left"></section>');
  cols = element(ctx.doc, '<section class="rr-cols"></section>');
  for (const el of [...card.children]) if (el !== foot) left.appendChild(el);
  /* HUNT HISTORY closes the column (critic iron-play P1-6: it sat under the foot, out of the card) */
  for (const el of [root.querySelector('.hsum-h-past'), root.querySelector('.hsum-past')]) if (el) left.appendChild(el);
  left.querySelector('.hres').before(element(ctx.doc, '<h4 class="hw-ledger-head is-on ir-res-head"><span></span><small></small></h4>'));
  cols.appendChild(left);
  cols.appendChild(element(ctx.doc, '<section class="rr" hidden><p class="hh-empty is-on" role="status"></p></section>'));
  card.insertBefore(cols, foot);
  return cols;
}

/** The two columns, the result's head and the stage, painted under the switch; nothing runs with it off.
 * @param {Element} root @param {any} ctx
 * @param {{ cur: any, climb?: any, name?: string, first?: boolean, rares?: any, mates?: any, loot?: any, newest?: boolean, town?: any, sc?: any, risk?: string|null, room?: any }} v  `cur` null: no card, and the stage
 *   then stands only while a Rare waits or was just opened. `climb`: what a climb came to (../tower-words.js climbEnd). @returns {boolean} whether the stage stands */
export function patchIronReport(root, ctx, { cur, climb, room = null, name, rares, mates, loot, newest, town, sc, risk, first }) {
  if (!ironOn(ctx)) return false;
  const cols = columns(root, ctx), stage = cols.querySelector('.rr'), told = !!cur, on = told || unopenedOf(ctx.character).length > 0 || (!!STAGE.body && STAGE.body.openedHere(ctx)), head = cols.querySelector('.ir-res-head');
  prop(stage, 'hidden', !on);
  cls(root, 'is-loading', on && !STAGE.body);   // today's card and its presses never show for the moment the stage takes to come (report.css)
  cls(cols, 'is-staged', on);
  /* the four hero columns are one row 140 px tall: ended on a whole row, a report 30 px too tall for a hunt's screen hid every verdict (played 2026-12-25) */
  const page = cols.closest('.hs-win-body');
  if (page) attr(page, 'data-hs-ends', on ? '' : null);
  prop(head, 'hidden', !told);
  /* the result's owner and period: the hero on screen, the hunt's length */
  text(head.querySelector('span'), t('summary.ir_result'));
  text(head.querySelector('small'), told ? [name, Number.isFinite(cur.ms) && cur.ms > 0 ? spanWords(cur.ms) : ''].filter(Boolean).join('  ·  ') : '');
  if (on && !STAGE.body) { text(stage.firstElementChild, STAGE.words()); STAGE.load(() => ctx.refresh('hunt-summary')); }
  else if (on) {
    if (!stage.hasAttribute('data-stage')) { stage.innerHTML = STAGE.body.stageHtml(); attr(stage, 'data-stage', ''); }
    STAGE.body.patchStage(root, stage, ctx, { cur, climb, room, rares: rares || [], mates, loot, newest, town, sc, risk, first });
    fitTitle(root.querySelector('.hsum-title'), ctx);   // once the figures beside it have taken their room
    growLeft(cols);
  }
  return on;
}

/** THE LEFT COLUMN SHOWS WHAT IT HOLDS WHILE THE WORLD HAS ROOM (final play-through 2026-12-22 f06: the Town Tasks sat under the fold of a
 *  column as tall as the stage): the row's height `row` grows to what its column's `rows` take, by no more than the World's `spare` px under the
 *  window, and shrinks back as the column needs less (the stage holds its own floor). Pure. */
export const leftRoom = (row, rows, spare) => Math.round(row + Math.min(Math.max(0, spare), rows - row));

/* What the column's rows take, whatever its box: a box's scrollHeight is never under its own height, so a column grown once read as full and
   never gave the room back (final walkthrough 2026-12-22 #9: the report body scrolled, its header cut, an empty band under the foot). The last
   row's margin counts: left out, the column scrolled by 6 px at the very height it had asked for. */
const rowsTall = (left, view) => Math.max(0, ...[...left.children].map((c) => c.offsetTop + c.offsetHeight + (parseFloat(view.getComputedStyle(c).marginBottom) || 0)));

/** The same on screen: the two columns' least height, written only when it changes. The window stands centred in the World, which leaves it
   16 px (shell.css .hs-win.is-modal max-height), or under a hunt's bar, which leaves it less (../window-fit.js liftModal, roomFor); what a window
   body already scrolls (`over`) is given back first, or its header scrolled away over an empty band (2026-12-23, Details open in a hunt).
   The row is measured, never the column in it: window-fit.js trimEnds cuts the column to a whole line, and asking for that cut again grew the row
   past what it holds, which the next pass gave back: the report shook 100 px, six times a second (review 2026-12-23 H93). */
export function growLeft(cols) {
  const left = cols.querySelector(':scope > .rr-left'), frame = cols.closest('.hs-win'), world = frame && frame.parentElement, body = cols.closest('.hs-win-body');
  if (!left || !world || !cols.classList.contains('is-staged') || !left.clientHeight) return;
  const view = cols.ownerDocument.defaultView, stage = cols.querySelector(':scope > .rr'), px = (k) => parseFloat(frame.style.getPropertyValue(k));
  const row = cols.clientHeight - (body ? Math.max(0, body.scrollHeight - body.clientHeight) : 0), rows = rowsTall(left, view), rest = frame.offsetHeight - row;
  const whole = px('--hs-most') || world.clientHeight - 16, least = stage ? rest + rowsTall(stage, view) : 0, room = roomFor(rest + rows, px('--hs-above') || whole, whole, least);
  const v = Math.max(0, leftRoom(row, rows, Math.floor(room) - frame.offsetHeight)) + 'px';
  if (px('--hs-least') !== least) frame.style.setProperty('--hs-least', least + 'px');
  if (cols.style.minHeight === v) return;
  cols.style.minHeight = v;
  /* held above the action bar until now, it takes the room under the hunt's bar and no more: with no cap at all it was drawn over that bar until the shell's next pass */
  if (room === whole && frame.style.maxHeight) frame.style.maxHeight = px('--hs-most') ? whole + 'px' : '';
}

/** The px of the World left under the report once the window is as tall as its stage needs, under 0 for what stands below the fold: how many more
 *  lines the heroes' columns have, or how many too many (owner 2026-12-25: a Trait's line lay under the foot). Null before it is measured. */
export function roomUnder(stage) {
  const cols = stage.parentElement, frame = stage.closest('.hs-win'), world = frame && frame.parentElement, body = stage.closest('.hs-win-body');
  if (!cols || !world || !body || !cols.clientHeight) return null;
  const rest = frame.offsetHeight - (cols.clientHeight - Math.max(0, body.scrollHeight - body.clientHeight));
  return (parseFloat(frame.style.getPropertyValue('--hs-most')) || world.clientHeight - 16) - rest - rowsTall(stage, cols.ownerDocument.defaultView);
}

/** OPENED AFRESH THE REPORT STARTS ON THE NEWEST HUNT (review 2026-12-23 H92: an older hunt read once was the report of every hunt that ended after it).
 *  The older one read (`sc.pick`) stands while the window does, and as it comes back from the window that took its place. @returns {Element} `root` */
export function openedAfresh(ctx, sc, root) {
  if (sc.drawn !== root) {
    if (!ctx.wm.cameBack('hunt-summary')) sc.pick = null;
    sc.drawn = root;
  }
  return root;
}

/** The two items of a hero's column side by side; true when the event was theirs. */
export const hoverIronReport = (ctx, action, ev, el) => ironOn(ctx) && !!STAGE.body && STAGE.body.pairIn(ctx, action, ev, el);

/** A press on the stage; true when it was the stage's. */
export const actIronReport = (ctx, root, action, el, repaint, ev, sc) => ironOn(ctx) && !!STAGE.body && STAGE.body.actStage(ctx, root.querySelector('.rr'), action, el, repaint, ev && ev.clientX, sc);

/** The finder's row on the moment: "Found By" and the hero's name, or nothing. */
export function whoRow(el, who) {
  prop(el, 'hidden', !who);
  text(el.querySelector('.ir-who-k'), who ? t('summary.ir_found_by') : '');
  text(el.querySelector('b'), who || '');
}

const FITTED = new WeakMap();
/** A ground's name whole in its column: at its own size, else a size down (is-mid), else two (is-long). Measured once a name, width and set of faces
    ("Głogowy Labir..." at 2560 wide, the 50-party audit 2026-12-26: its length alone said it fits). */
function fitTitle(el, ctx) {
  const w = el.clientWidth, key = el.textContent + '|' + w + '|' + ctx.doc.fonts?.status;
  if (!w || FITTED.get(el) === key) return;
  FITTED.set(el, key);
  cls(el, 'is-mid', false); cls(el, 'is-long', false);
  for (const step of ['is-mid', 'is-long']) if (el.scrollWidth > w) cls(el, step, true);
}

const TITLES = Object.freeze({ train: 'early.re_title_train', climb: 'early.re_title_climb', descent: 'early.re_title_descent' });
/** The window's name under the switch, by what the card on screen tells (`card()`): Hunt Report, Training Report, Climb Report; null keeps the row's. */
export const ironReportTitle = (ctx, card) => (ironOn(ctx) ? t(TITLES[kindOf(card())] || 'summary.ir_title') : null);
