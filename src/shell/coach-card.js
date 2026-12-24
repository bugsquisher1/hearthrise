// ════════════════════════════════════════════════════════════════════════
// src/shell/coach-card.js — THE SERVER'S TIP CARD, KEPT FOR ONE DISPLAY TICK (./launcher-coach.js).
//
// The ring, the icon row, the hunt bar and an open window each ask for the card in one pass, and it reads the whole hero (2026-12-24: a quarter
// of a phone's tick). It is asked again at once when the server's answer, the hunt, the Level or the shell's facts change.
// ════════════════════════════════════════════════════════════════════════
import { pointerCardOf } from '../session/tutorial-sections.js';

const CARD_MS = 200, CARDS = new WeakMap();

/** The card `cs` is on (pointerCardOf with the shell's facts `sh`), as it stood this tick. */
export function cardNow(ctx, cs, sh) {
  const at = cs && cs.record && typeof ctx.now === 'function' ? ctx.now() : null;
  if (at === null) return pointerCardOf(cs, sh);
  const had = CARDS.get(cs), hunt = cs.read('hunt'), state = cs.read('state');
  if (had && had.sh === sh && had.record === cs.record && had.hunt === hunt && had.state === state && at >= had.at && at - had.at < CARD_MS) return had.card;
  const card = pointerCardOf(cs, sh);
  CARDS.set(cs, { sh, record: cs.record, hunt, state, at, card });
  return card;
}
