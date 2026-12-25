// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-steps.js — THE FIRST STEPS AFTER RECRUITING, ONE PRESS AT A TIME (?ui=iron; owner 2026-12-23).
//
// The owner's order: close the Hunt Report, see the talents explained and Auto-Allocate Points pointed out, close Talents, open Tasks, take the Rat
// King for the whole party, then The Sewer. The steps are the tutorial's own cards (src/data/hunt-tutorial.js talent_point, sewer_task, go_below), so
// the server says which is next and one the player has done, hid or read is passed by. This says where the card stands and what is pressed next: a
// window left open over it says to close it, so no step waits unseen behind one. Nothing is stored: every answer is the card's and the open windows'.
//
//   stepCard(ctx, card)   the held card as it stands now: its words, its place (`win`), its controls (`rings`, deepest first) and its press (`got`, `shuts`)
//   stepOn(ctx, card)     the explanation's Next: on to its second half
//   reportStep(ctx, card) { title, text } while the Hunt Report should be closed for a step, else null (windows/report-foot.js, report-next.js)
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import '../data/text/late/roads.js';
import '../data/text/late/ironhud.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { ROAD_RULES } from '../data/roads.js';
import { TALENT_RESET } from '../data/talent-reset.js';
import { t } from '../render/player-text.js';
import { groundsSeenOf } from '../session/hunt-sections.js';
import { recruitsOf } from '../session/recruit-sections.js';

const SEWER = 'millrace_sewer', REPORT = 'hunt-summary';
const inWin = (id, q) => '[data-hs-win="' + id + '"] ' + q;
/* Each step's own window, the windows a step before it left open, and what a line to close one says comes next. */
const STEPS = Object.freeze({
  talent_point: { win: 'talents', after: [REPORT], next: 'early.gs_next_talents', report: 'early.gs_report_talents' },
  cook_first: { win: 'skills-trade', after: [REPORT, 'talents'], next: 'coach.cook_first_title', report: 'early.gs_report_cook' },
  sewer_task: { win: 'tally', after: [REPORT, 'talents', 'skills-trade'], next: 'early.gs_next_tasks', report: 'early.gs_report_tasks' },
  go_below: { win: 'hunts', after: ['tally', 'talents', 'skills-trade'], next: 'early.gs_next_hunt' },
});
const CLOSE = Object.freeze({ talents: 'early.gs_close_talents', tally: 'early.gs_close_tally', 'skills-trade': 'early.gs_close_work' });
/* The fight settings a tip names: each stands under Combat Rules on the new bar, so the way starts at that button (owner 2026-12-23: "highlight the combat rules button"). */
const RULES = Object.freeze({ sewer_distance: 'move', sewer_aggro: 'move', sewer_target: 'target', fight_settings: 'stance' });
const SETTING = Object.freeze({ move: 'widgets.distance', target: 'widgets.target', stance: 'prep.stance' });
/* Tips that send the player to another hero (`who`): in a hunt the new UI's heroes stand in the Party list, where today's stand in tabs up top. */
const HEROES = Object.freeze({ sewer_challenge: 'early.gs_tank', sewer_bars: 'early.gs_bars' });
/* THE FIRST PRIZE IS PUT ON BEFORE THE REPORT IS SHUT (Tyler 2026-12-25; the Gnawler always drops helmets): the find's own Give or Equip, while one shows */
const PRIZE = [':is([data-hs-act="rare-give"], [data-hs-act="rare-don"]):not([hidden]):not([disabled])'].map((q) => inWin(REPORT, q));
const prizeWaits = (ctx) => !!(ctx.doc && PRIZE.some((q) => ctx.doc.querySelector(q)));
/* the way to Tamsin's board: the Tasks button, then the list's Task Board; the board's own Take is the coach's (launcher-coach.js ringPlan) */
const BOARD = Object.freeze(['.hk-tasks [data-hs-act="task-board"]', '.hk-tasks-go[aria-expanded="false"]']);
/* the heroes who pressed the explanation's Next, for this page: a reload explains it again */
const READ = new WeakSet();

/* The window on top, Chat and its like left out. */
function topOf(wm) {
  const beside = new Set(wm.rows().filter((r) => r.besideCoach === true).map((r) => r.id));
  return wm.openIds().filter((id) => !beside.has(id)).pop() || null;
}
/* The first steps are a new party's: the first ground for four is still ahead. */
const isFirst = (cs) => { const seen = groundsSeenOf(cs); return seen instanceof Set && !seen.has(SEWER); };

/* The talents, explained once and in two parts: what a point is, then the switch that spends them. */
function talentsCard(card, cs) {
  if (!READ.has(cs)) return { ...card, said: true, part: 'tree', win: 'talents', whole: true, title: t('early.gs_title'), text: t('early.gs_tree', { level: ROAD_RULES.opensAt, to: ROAD_RULES.steadyTo }), got: t('early.gs_on'), rings: [] };
  return { ...card, said: true, part: 'auto', win: 'talents', whole: true, title: t('roads.auto'), text: t('early.gs_auto', { level: TALENT_RESET.freeUntilLevel }),
    rings: [inWin('talents', '[data-hs-act="tl-auto-on"]'), inWin('talents', '.itl-auto[data-on="false"]:not([disabled])')] };
}

export function stepCard(ctx, card) {
  if (!card || card.spent) return card;
  const id = RULES[card.id], step = STEPS[card.id];
  if (id) {
    const pop = '.hi-pop.is-' + id;
    return { ...card, text: card.text + ' ' + t('early.gs_rules', { setting: t(SETTING[id]) }), rings: [pop + '.is-open .hi-pop-list', '.hi-bar.has-controls ' + pop + ' .hi-pop-go', '.hi-key[data-x="hb.controls"]'] };
  }
  if (HEROES[card.id] && card.who) {
    return { ...card, said: true, text: t(HEROES[card.id], { name: card.who }), rings: ['.hp-m:has(.hp-name[title="' + card.who + '"])', '[data-hs-widget="party"] [data-hs-wfold][aria-expanded="false"]'] };
  }
  if (card.id === 'last_room' && topOf(ctx.wm) === REPORT) return { ...card, win: null, rings: [inWin(REPORT, '[data-hs-act="again"]:not([disabled])')] };
  if (!step) return card.anchor === 'tally' && topOf(ctx.wm) !== 'tally' ? { ...card, rings: BOARD } : card;   // any other card for Tamsin's board
  const top = topOf(ctx.wm);
  if (step.after.includes(top) && isFirst(ctx.character)) {
    if (top === REPORT) return reportWaits(ctx) ? { ...card, win: null, rings: [...PRIZE, inWin(REPORT, '.rp-close')] } : card;
    return { ...card, said: true, part: 'close_' + top, win: top, whole: true, title: t(step.next, { ground: HUNT_INDEX[SEWER].name }), text: t(CLOSE[top]), shuts: top, rings: [inWin(top, '.hs-win-coach [data-hs-close]')] };
  }
  if (card.id === 'talent_point') return top === 'talents' ? talentsCard(card, ctx.character) : { ...card, said: true, title: t('early.gs_title'), text: t('early.gs_talents') };
  return card.id !== 'sewer_task' || top === 'tally' ? card : { ...card, said: true, text: t('early.gs_tasks'), rings: BOARD };
}

export function stepOn(ctx, card) {
  if (!card || card.part !== 'tree') return false;
  READ.add(ctx.character);
  return true;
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
