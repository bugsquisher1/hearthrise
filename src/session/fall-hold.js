// ════════════════════════════════════════════════════════════════════════
// src/session/fall-hold.js — THE HERO'S FALL IS SEEN BEFORE THE TOWN AND THE DEFEATED CARD (lane/hunt-polish 12-06).
//
// The server ends a hunt `died` and the envelope says so a beat before the playback reaches the killing blow (the
// display runs behind the server, timeline.js delayMs). Switched at once, the World pane went to town and the Defeated
// card opened 250 ms after the hero's last standing frame, so his fall never played. Display only: the server's end is
// unchanged, nothing here is read by an intent, and nothing is held for a character the screen was not showing.
//   F1 A HOLD STARTS on the first look at a `died` end of a session whose hunt view drew the hero standing within WATCH_MS, and only then.
//   F2 IT LASTS until the viewed hero's fall has played (its kill played, its death clip's length, then BEAT_MS), and
//      never past MAX_MS from its start (a hero whose kill never plays, a fall with no clip).
//   F3 ONE HOLD A SESSION: a session already held (or not held) is never held again.
// PURE: the World pane (world-boot.js) notes the frames it draws and the fall the scene reports; the death popup
// (shell/death-popup.js) and the pane's route read the hold on the wall clock (Date.now()).
// ════════════════════════════════════════════════════════════════════════

export const FALL_HOLD = Object.freeze({ WATCH_MS: 1000, BEAT_MS: 600, MAX_MS: 3400 });   // MAX_MS: a fall (hunt-view/fight-feel.js FF-7) and a beat; the card a player waits for never comes later (tests/death-popup.mjs reads it within 4 s)

const STATE = new WeakMap();   // cs -> { seen, fall, session, start }
const of = (cs) => { let s = STATE.get(cs); if (!s) { s = { seen: null, fall: null, session: null, start: 0 }; STATE.set(cs, s); } return s; };

/**
 * The World pane drew this character's live hunt at wall time `at`; `fallEndsIn` is how many ms the viewed hero's
 * fall has left to play (scene.js frame().fall), or null when he stands.
 */
export function noteHuntFrame(cs, at, fallEndsIn) {
  if (!cs) return;
  const s = of(cs);
  if (!Number.isFinite(fallEndsIn)) s.seen = at;   // F1 counts a frame that drew the hero STANDING: a death found on load (away, a reload) holds nothing
  /* the fall's end is fixed by the first frame that drew it falling; a hero standing again clears it */
  if (!Number.isFinite(fallEndsIn)) s.fall = null;
  else if (s.fall === null) s.fall = at + Math.max(0, fallEndsIn) + FALL_HOLD.BEAT_MS;
}

/**
 * How many ms more the hunt view should stay on screen for the `died` end of `session` (0: none). Starts the hold (F1).
 * @param {object} cs  a CharacterSession
 * @param {string|null} session  the ended session's id
 * @param {number} at  wall clock ms
 */
export function fallHoldLeft(cs, session, at) {
  if (!cs || !session) return 0;
  const s = of(cs);
  if (s.session !== session) {
    s.session = session;
    s.start = s.seen !== null && at - s.seen <= FALL_HOLD.WATCH_MS ? at : null;
  }
  if (s.start === null) return 0;
  const cap = s.start + FALL_HOLD.MAX_MS;
  const until = s.fall !== null ? Math.min(cap, s.fall) : cap;
  return Math.max(0, until - at);
}
