// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-steps.js — THE FIRST STEPS AFTER RECRUITING, ONE PRESS AT A TIME (?ui=iron; owner 2026-12-23).
//
// The owner's order: close the Hunt Report, see the talents explained and Auto-Allocate Points pointed out, close Talents, open Tasks, take the Rat
// King for the whole party, then The Sewer. The steps are the tutorial's own cards (src/data/hunt-tutorial.js talent_point, sewer_task, go_below), so
// the server says which is next and one the player has done, hid or read is passed by. This says where the card stands and what is pressed next: a
// window left open over it says to close it, so no step waits unseen behind one. Nothing is stored: every answer is the card's and the open windows'.
//
//   stepCard(ctx, card)   the held card as it stands now: its words, its place (`win`), its controls (`rings`, deepest first), its press (`shuts`), and `near`: inside its window it stands beside that control (iron-tip.js)
//   reportStep(ctx, card) { title, text } while the Hunt Report should be closed for a step, else null (windows/report-foot.js, report-next.js)
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import '../data/text/late/roads.js';
import '../data/text/late/ironhud.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { t } from '../render/player-text.js';
import { groundsSeenOf } from '../session/hunt-sections.js';
import { recruitsOf } from '../session/recruit-sections.js';
import { draftOf } from './bar-draft.js';
import { gotoKey, targetOf } from './goto.js';

const SEWER = 'millrace_sewer', REPORT = 'hunt-summary';
const inWin = (id, q) => '[data-hs-win="' + id + '"] ' + q;
/* Each step's own window, the windows a step before it left open, and what a line to close one says comes next. */
const STEPS = Object.freeze({
  talent_point: { win: 'talents', after: [REPORT], next: 'early.gs_next_talents', report: 'early.gs_report_talents' },
  cook_first: { win: 'skills-trade', after: [REPORT, 'talents'], next: 'coach.cook_first_title', report: 'early.gs_report_cook' },
  sewer_task: { win: 'tally', after: [REPORT, 'talents', 'skills-trade'], next: 'early.gs_next_tasks', report: 'early.gs_report_tasks' },
  roast_wait: { after: ['tally'], next: 'coach.cook_first_title' },
  first_roast: { after: ['tally', 'skills-trade'], next: 'coach.first_roast_title' },
  go_below: { win: 'hunts', after: ['tally', 'talents', 'skills-trade'], next: 'early.gs_next_hunt' },
});
const CLOSE = Object.freeze({ talents: 'early.gs_close_talents', tally: 'early.gs_close_tally', 'skills-trade': 'early.gs_close_work' });
/* The fight settings a tip names: each stands under Combat Rules on the new bar, so the way starts at that button (owner 2026-12-23: "highlight the combat rules button"). */
const RULES = Object.freeze({ sewer_distance: 'move', sewer_aggro: 'move', sewer_target: 'target', fight_settings: 'stance' });
const SETTING = Object.freeze({ move: 'widgets.distance', target: 'widgets.target', stance: 'prep.stance' });
/* Tips that send the player to another hero (`who`): in a hunt the new UI's heroes stand in the Party list, where today's stand in tabs up top. */
const HEROES = Object.freeze({ sewer_challenge: 'early.gs_tank', sewer_bars: 'early.gs_bars' });
/* THE FIRST PRIZE IS PUT ON BEFORE THE REPORT IS SHUT (Tyler 2026-12-25; the Gnawler always drops helmets): the find's own Equip, then Equip All, while one waits */
const PRIZE = Object.freeze({ up: inWin(REPORT, '.rp-shelf [data-up]'), one: inWin(REPORT, '[data-hs-act="rare-don"]:not([hidden]):not([disabled])'), all: inWin(REPORT, '[data-hs-act="rare-don-all"]:not([hidden]):not([disabled])'),
  busy: inWin(REPORT, ':is([data-hs-act="rare-don"], [data-hs-act="rare-don-all"]):not([hidden])[disabled]') });
const prizeWaits = (ctx) => !!(ctx.doc && ctx.doc.querySelector(PRIZE.up));
/* click the find, see what it changes, put it on; then the rest of the party in one press. A press is named only while it can be pressed (Tyler 2026-12-26:
   after Equip All the card read "Press ."): while the finds are going on the line stays, and one still waiting for its own press is pressed on the shelf first */
export const prizeStep = (doc) => {
  const has = (q) => doc.querySelector(q), first = has(inWin(REPORT, '.rp-loot[data-first]')), go = has(PRIZE.one), press = go ? go.textContent.trim() : '';
  if (!first && has(PRIZE.all)) return { text: t('coach.first_gear_all'), rings: [PRIZE.all] };
  if (press) return { text: t('coach.first_gear_wear', { press }), rings: [PRIZE.one] };
  return !first && has(PRIZE.busy) ? { text: t('coach.first_gear_all'), rings: [] } : { text: t('coach.first_gear_give'), rings: [PRIZE.up] };
};
/* the way to Tamsin's board: the Tasks button, then the list's Task Board; the board's own Take is the coach's (launcher-coach.js ringPlan) */
const BOARD = Object.freeze(['.hk-tasks [data-hs-act="task-board"]', '.hk-tasks-go[aria-expanded="false"]']);

/* The window on top, Chat and its like left out. */
export function topOf(wm) {
  const beside = new Set(wm.rows().filter((r) => r.besideCoach === true).map((r) => r.id));
  return wm.openIds().filter((id) => !beside.has(id)).pop() || null;
}
/* The first steps are a new party's: the first ground for four is still ahead. */
export const isFirst = (cs) => { const seen = groundsSeenOf(cs); return seen instanceof Set && !seen.has(SEWER); };

/* The talents, on the choice itself: the Auto-Allocate panel says what each Road is for, so the card only says what the press does. */
export const talentsCard = (card) => ({ ...card, said: true, part: 'auto', win: 'talents', whole: true, near: true, title: t('early.gs_title'), text: t('early.gs_auto'),
  rings: [inWin('talents', '[data-hs-act="tl-auto-on"]'), inWin('talents', '.itl-auto[data-on="false"]:not([disabled])')] });

/* A Rare on the stage hides the report's recruit panel; its foot then holds the press, under its own name. */
const recruitPress = (doc) => {
  const panel = inWin(REPORT, '.rn-party:not([hidden]) .hh-tool');
  return doc.querySelector(panel) ? { text: t('coach.recruit_report'), rings: [panel] }
    : { text: t('coach.recruit_summary'), rings: [inWin(REPORT, '[data-hs-act="next-ground"][data-hs-goto="' + gotoKey(targetOf({ kind: 'recruits' })) + '"]')] };
};

/* AN ABILITY'S STEP WITH ANOTHER SLOT OPEN (a phone, 2026-12-26): "pick Stand Fast, then press Save" over the food's slot took the food off the bar, and
   the ring stood on a slot the window covers. The window shuts first. */
const CFG = 'configure-action', SLOT_STEPS = new Set(['cellar_crowd', 'cellar_interrupt']);
export function otherSlot(ctx, card) {
  if (!SLOT_STEPS.has(card.id) || !Number.isInteger(card.barSlot) || !ctx.wm.isOpen(CFG)) return null;
  const open = draftOf(ctx.character).open;
  return open === null || open === card.barSlot ? null
    : { ...card, said: true, part: 'other_slot', win: CFG, whole: true, holdOpen: true, text: t('coach.cellar_other_slot'), textIn: null, rings: [inWin(CFG, '.ca-close'), inWin(CFG, '.hs-win-head [data-hs-close]')] };
}

export function stepCard(ctx, card) {
  if (!card) return card;
  /* a Sewer note about something else waits until the action being set is saved (played 2026-12-26: Challenge's stood cut in half over the interrupt) */
  if (card.id === 'sewer_challenge' && topOf(ctx.wm) === CFG) return null;
  const other = otherSlot(ctx, card);
  if (other) return other;
  /* the interrupt is picked and its condition is not set: the words name the list the ring stands on, no longer the pick */
  if (card.needs && ctx.wm.isOpen(CFG)) {
    const d = draftOf(ctx.character).draft, tests = ((d && d.conditions) || []).map((c) => c.metric);
    if (d && d.action && d.action.id === card.spell && !tests.includes(card.needs)) return { ...card, textIn: t('coach.cellar_interrupt_rule') };
  }
  const id = RULES[card.id], step = STEPS[card.id];
  if (id) {
    const pop = '.hi-pop.is-' + id;
    return { ...card, text: card.text + ' ' + t('early.gs_rules', { setting: t(SETTING[id]) }), rings: [pop + '.is-open .hi-pop-list', '.hi-bar.has-controls ' + pop + ' .hi-pop-go', '.hi-key[data-x="hb.controls"]'] };
  }
  if (HEROES[card.id] && card.who) {
    return { ...card, said: true, text: t(HEROES[card.id], { name: card.who }), rings: ['.hp-m:has(.hp-name[title="' + card.who + '"])', '[data-hs-widget="party"] [data-hs-wfold][aria-expanded="false"]'] };
  }
  if (card.id === 'last_room' && topOf(ctx.wm) === REPORT) return { ...card, said: true, whole: true, holdOpen: true, near: true, door: true, win: REPORT, text: t('coach.last_room_report'), textIn: null, rings: [inWin(REPORT, '[data-hs-act="again"]:not([disabled])')] };
  if (card.id === 'cellar_talents') return topOf(ctx.wm) === 'talents' ? { ...talentsCard(card), textIn: null } : card;
  /* under the title, never beside its button: there it hid the third hero's weapons (Tyler 2026-12-25) */
  if (card.id === 'recruit_town' && topOf(ctx.wm) === 'recruit') return { ...card, said: true, whole: true, holdOpen: true, near: false, door: true, win: 'recruit', part: 'pick', title: t('coach.recruit_pick_t'), text: t('coach.recruit_pick'), textIn: null,
    rings: [inWin('recruit', '[data-hs-act="recruit-send"]:not([disabled])')] };
  if (card.id === 'recruit_town' && topOf(ctx.wm) === REPORT) return { ...card, said: true, whole: true, holdOpen: true, near: true, door: true, win: REPORT, textIn: null, ...recruitPress(ctx.doc) };
  if (!step) return card.anchor === 'tally' && topOf(ctx.wm) !== 'tally' ? { ...card, rings: BOARD } : card;   // any other card for Tamsin's board
  const top = topOf(ctx.wm);
  if (step.after.includes(top) && isFirst(ctx.character)) {
    if (top === REPORT && !reportWaits(ctx)) return card;
    if (top === REPORT && prizeWaits(ctx)) return { ...card, said: true, part: 'gear', win: REPORT, whole: false, holdOpen: true, near: false, door: true, title: t('coach.first_gear_t'), textIn: null, ...prizeStep(ctx.doc) };
    if (top === REPORT) return { ...card, win: null, rings: [inWin(REPORT, '.rp-home:not([hidden])'), inWin(REPORT, '.rp-close')] };
    return { ...card, said: true, part: 'close_' + top.replace(/-/g, '_'), win: top, whole: true, title: t(step.next, { ground: HUNT_INDEX[SEWER].name }), text: t(CLOSE[top]), shuts: top, near: true, rings: [inWin(top, '.hs-win-head [data-hs-close]')] };
  }
  if (card.id === 'talent_point') return top === 'talents' ? talentsCard(card) : { ...card, said: true, title: t('early.gs_title'), text: t('early.gs_talents') };
  if (top === step.win) return { ...card, near: true, whole: true };
  return card.id !== 'sewer_task' ? card : { ...card, said: true, text: t('early.gs_tasks'), rings: BOARD };
}

/* The report leads to a step only once the recruits it offers are in the party. */
const reportWaits = (ctx) => { const offer = recruitsOf(ctx.character); return !(offer && offer.ready); };

/** `card`: the coach's held card (launcher-coach.js heldCard), null with none; `tips`: whether tips are on. A new party with no step of its own yet is still sent
    home before The Sewer: cooking, Talents and the first task all stand in Havora (blind newcomers, 2026-12-25: both pressed Travel and learned none of them). */
export function reportStep(ctx, card, tips = false) {
  const step = card && STEPS[card.id];
  if (!tips || !isFirst(ctx.character) || !reportWaits(ctx) || (card && card.id === 'last_room')) return null;
  if (prizeWaits(ctx)) return { title: t('early.gs_next_gear'), text: t('early.gs_report_gear') };
  return step && step.report ? { title: t(step.next), text: t(step.report) } : { title: t('early.gs_next_home'), text: t('early.gs_report_home') };
}
