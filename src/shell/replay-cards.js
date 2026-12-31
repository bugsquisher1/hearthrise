// ════════════════════════════════════════════════════════════════════════
// src/shell/replay-cards.js — REPLAY TUTORIAL'S CARDS, fetched as it starts (./coach-replay.js).
//
//   begin(ctx)                 the first card up
//   replayCard(ctx)            the one to read now, dressed as a tip card, or null (none running, or a window stands over the World)
//   replayPress(ctx, action)   Next turns to the next; anything else ends it
// Kept by this page alone and per hero: a reload ends it. Display only.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/quests.js';
import { AGAIN } from './coach-foot.js';
import { topOf } from './step-cards.js';
import { t } from '../render/player-text.js';

/** What First Steps teaches, step by step and in its own words (src/data/text/quests.js), so a line put right there is right here too. A line that names a hero, or a hunt this
    party can't start any more, is left out. The interrupt is said in First Steps with the hero's own ability, so here it has a line of its own. */
export const REPLAY = Object.freeze([
  ['mill_cellar', 'quests.watch'], ['interrupt', 'coach.replay_interrupt'],
  ['bar', 'quests.one_bar'], ['bar', 'quests.one_bar_in'],
  ['sewer', 'quests.out'],
  ['talents', 'quests.one_talents'], ['talents', 'quests.one_talents_auto'],
  ['task', 'quests.one_task'], ['task', 'quests.one_task_in'],
  ['meal', 'quests.one_meal'], ['meal', 'quests.one_meal_done'],
  ['gear', 'quests.one_gear'],
  ['again', 'quests.one_again'], ['again', 'quests.one_again_in'],
].map((r) => Object.freeze(r)));
const AT = new WeakMap();

export function begin(ctx) {
  AT.set(ctx.character, 0);
  AGAIN.set(ctx.character, replayCard);
}

export function replayCard(ctx) {
  const at = ctx.character ? AT.get(ctx.character) : undefined;
  if (at === undefined || !ctx.wm || topOf(ctx.wm)) return null;
  const [step, text] = REPLAY[at], id = text.split('.')[1], last = at === REPLAY.length - 1;
  return { id: 'again_' + id, anchor: 'world', done: { kind: 'none' }, replay: replayPress, part: id, said: true, whole: true, holdOpen: true, door: true, win: null, textIn: null, rings: [],
    title: t(step === 'interrupt' ? 'coach.replay_interrupt_t' : 'quests.one_' + step + '_t'), text: t(text), got: t(last ? 'coach.got_it' : 'coach.next_page') };
}

export function replayPress(ctx, action) {
  const at = AT.get(ctx.character);
  if (action === 'coach-got' && at < REPLAY.length - 1) AT.set(ctx.character, at + 1);
  else { AT.delete(ctx.character); AGAIN.delete(ctx.character); }
}
