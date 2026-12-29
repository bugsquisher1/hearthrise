// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-replay.js — THE TUTORIAL AGAIN (Tyler 2026-12-25: the Mill Cellar "can stay on the map, but if someone picks it they just go back
// through the tutorial"). A party past the Cellar's Levels reads its pages again in order, one Next at a time; there is no hunt, so nothing is paid.
//
//   canReplay(ctx, row, grown) does this Hunts row offer it: the tutorial's own ground, with a hero past its Levels or the Gnawler's room done
//   replayEnter(btn, on)       Hunts' main press on that row
//   startReplay(ctx)           Hunts' press: the pages from the first, Hunts closed
//   replayCard(ctx)            the page to read now, dressed as a tip card, or null (none running, or a window stands over the World)
//   replayPress(ctx, action)   Next turns the page; anything else ends it
// Kept by this page alone and per hero: a reload ends it. Display only.
// ════════════════════════════════════════════════════════════════════════
import { topOf } from './step-cards.js';
import { groundsSeenOf } from '../session/hunt-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { questsOf } from '../session/quest-sections.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { t } from '../render/player-text.js';

/** The pages that need no room, bar or recruit in front of the player (src/data/tutorial-pages.js), in the order they were first read. */
export const REPLAY = Object.freeze(['welcome', 'your_part', 'levels', 'talents', 'roads', 'health', 'food', 'abilities', 'interrupt', 'roles', 'work', 'meals', 'tasks', 'grounds', 'depth', 'risk']);
/* said without the hero's own ability, which the first reading names */
const OWN = Object.freeze({ interrupt: 'coach.replay_interrupt' });
const AT = new WeakMap();

const SEWER = 'millrace_sewer';
/* the tutorial is behind this hero: The Sewer was hunted, or its last trip here was the party's own, played to its end */
function finished(ctx) {
  const cs = ctx.character, seen = groundsSeenOf(cs), quests = questsOf(cs);
  /* ...never while its quest is still to do (reviewed 2026-12-29: The Sewer was hunted alone first, and the quest's own ground could not be started) */
  if (quests && quests.open.some((q) => q.id === 'mill_cellar' && !q.done)) return false;
  if (seen instanceof Set && seen.has(SEWER)) return true;
  const cur = summariesOf(cs)[0], party = partyMembershipOf(cs);
  return !!cur && !cur.live && cur.hunt === 'mill_cellar' && cur.reason === 'outgrown' && !!party && party.seats.length > 1;
}
export const canReplay = (ctx, row, grown) => !!row && row.tutorial === true && (grown.length > 0 || finished(ctx));

/** Hunts' main press on that row: its words, and never off. */
export function replayEnter(btn, on) {
  if (on) { if (btn.textContent !== t('hunts.replay_tutorial')) btn.textContent = t('hunts.replay_tutorial'); btn.disabled = false; }
  btn.toggleAttribute('data-replay', on);
}

export function startReplay(ctx) {
  AT.set(ctx.character, 0);
  ctx.wm.close('hunts');
  return true;
}

export function replayCard(ctx) {
  const at = ctx.character ? AT.get(ctx.character) : undefined;
  if (at === undefined || !ctx.wm || topOf(ctx.wm)) return null;
  const id = REPLAY[at], last = at === REPLAY.length - 1;
  return { id: 'again_' + id, anchor: 'world', done: { kind: 'none' }, page: id, replay: true, part: 'pg_' + id, said: true, whole: true, holdOpen: true, door: true, win: null, textIn: null, rings: [],
    title: t('coach.pg_' + id + '_t'), text: t(OWN[id] || 'coach.pg_' + id), got: t(last ? 'coach.got_it' : 'coach.next_page') };
}

export function replayPress(ctx, action) {
  const at = AT.get(ctx.character);
  if (action === 'coach-got' && at < REPLAY.length - 1) AT.set(ctx.character, at + 1);
  else AT.delete(ctx.character);
}
