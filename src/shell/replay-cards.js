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

/** What First Steps teaches, step by step: [the step's title, the line]. Lines that explain, never an order: what a quest asks for is done long ago here, and its "Press Take" had
    nothing to press (an outside checker, 2027-01-01). A line of a quest's own that orders nothing is read as it stands there. */
export const REPLAY = Object.freeze([
  ['quests.one_mill_cellar_t', 'quests.watch'], ['quests.replay_roles_t', 'quests.replay_roles'], ['coach.replay_interrupt_t', 'coach.replay_interrupt'],
  ['quests.replay_heroes_t', 'quests.replay_heroes'], ['quests.one_bar_t', 'quests.replay_bar'],
  ['quests.one_sewer_t', 'quests.out'],
  ['quests.one_talents_t', 'quests.replay_talents'], ['quests.one_talents_t', 'quests.replay_trees'],
  ['quests.one_task_t', 'quests.replay_task'],
  ['quests.one_meal_t', 'quests.replay_meal'],
  ['quests.one_gear_t', 'quests.replay_gear'],
  ['quests.one_again_t', 'quests.replay_again'], ['quests.one_again_t', 'quests.replay_deep'],
].map((r) => Object.freeze(r)));
const AT = new WeakMap();

export function begin(ctx) {
  AT.set(ctx.character, 0);
  AGAIN.set(ctx.character, replayCard);
}

export function replayCard(ctx) {
  const at = ctx.character ? AT.get(ctx.character) : undefined;
  if (at === undefined || !ctx.wm || topOf(ctx.wm)) return null;
  const [title, text] = REPLAY[at], id = text.split('.')[1], last = at === REPLAY.length - 1;
  return { id: 'again_' + id, anchor: 'world', done: { kind: 'none' }, replay: replayPress, part: id, said: true, whole: true, holdOpen: true, door: true, win: null, textIn: null, rings: [],
    title: t(title), text: t(text), got: t(last ? 'coach.got_it' : 'coach.next_page') };
}

export function replayPress(ctx, action) {
  const at = AT.get(ctx.character);
  if (action === 'coach-got' && at < REPLAY.length - 1) AT.set(ctx.character, at + 1);
  else { AT.delete(ctx.character); AGAIN.delete(ctx.character); }
}
