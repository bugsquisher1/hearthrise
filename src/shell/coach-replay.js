// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-replay.js — THE TUTORIAL AGAIN (Tyler 2026-12-25: the Mill Cellar "can stay on the map, but if someone picks it they just go back
// through the tutorial"). A party past the Cellar's Levels reads First Steps again in order, one Next at a time; there is no hunt, so nothing is paid.
//
//   canReplay(ctx, row, grown) does this Hunts row offer it: the tutorial's own ground, with a hero past its Levels or the Gnawler's room done
//   replayEnter(btn, on)       Hunts' main press on that row
//   startReplay(ctx)           Hunts' press: Hunts closed, and the cards from the first (./replay-cards.js, fetched then: the town doesn't wait for its words)
// Display only.
// ════════════════════════════════════════════════════════════════════════
import { groundsSeenOf } from '../session/hunt-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { questsOf } from '../session/quest-sections.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { t } from '../render/player-text.js';
import { lateImport } from '../utils/late-import.js';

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

const CARDS_URL = new URL('./replay-cards.js', import.meta.url).href + new URL(import.meta.url).search;
export function startReplay(ctx) {
  ctx.wm.close('hunts');
  lateImport(CARDS_URL).then((m) => m.begin(ctx)).catch(() => {});   // no answer: Hunts still offers it
  return true;
}
